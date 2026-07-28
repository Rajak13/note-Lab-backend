import Groq from "groq-sdk";
import { db } from "../db/index.js";
import { experiments } from "../db/schema.js";
import { eq, desc , or, ilike} from "drizzle-orm";


const STOP_WORDS = new Set([
  'the', 'a', 'an', 'is', 'are', 'was', 'were', 'be', 'been', 'being',
  'have', 'has', 'had', 'do', 'does', 'did', 'will', 'would', 'could',
  'should', 'may', 'might', 'shall', 'can', 'need', 'dare', 'ought',
  'used', 'to', 'of', 'in', 'for', 'on', 'with', 'at', 'by', 'from',
  'as', 'into', 'through', 'during', 'before', 'after', 'above', 'below',
  'between', 'out', 'off', 'over', 'under', 'again', 'further', 'then',
  'once', 'here', 'there', 'when', 'where', 'why', 'how', 'all', 'each',
  'every', 'both', 'few', 'more', 'most', 'other', 'some', 'such', 'no',
  'not', 'only', 'own', 'same', 'so', 'than', 'too', 'very', 'just',
  'because', 'but', 'and', 'or', 'if', 'while', 'about', 'what', 'which',
  'who', 'whom', 'this', 'that', 'these', 'those', 'i', 'me', 'my',
  'myself', 'we', 'our', 'you', 'your', 'he', 'him', 'his', 'she', 'her',
  'it', 'its', 'they', 'them', 'their',
]);

function extractKeywords(question: string): string[] {
  return question
    .toLowerCase()
    .replace(/[^\w\s]/g, '')
    .split(/\s+/)
    .filter((word) => word.length > 2 && !STOP_WORDS.has(word));
}
//Initialize the groq-client with the API key
const groq = new Groq({
    apiKey: process.env.GROQ_API_KEY,
});

//Query the user's recent experiments and format them for the LLM
export async function buildExperimentContext(
  userId: number,
  question?: string
): Promise<string> {
  let entries;

  if (question) {
    const keywords = extractKeywords(question);

    if (keywords.length > 0) {
      // Take the top 5 keywords to keep search focused
      const topKeywords = keywords.slice(0, 5);
      const searchConditions = topKeywords.flatMap((keyword) => [
        ilike(experiments.title, `%${keyword}%`),
        ilike(experiments.hypothesis, `%${keyword}%`),
        ilike(experiments.observations, `%${keyword}%`),
        ilike(experiments.results, `%${keyword}%`),
      ]);

      // Fetch all user experiments for scoring
      const matchedEntries = await db
        .select()
        .from(experiments)
        .where(eq(experiments.userId, userId))
        .orderBy(desc(experiments.createdAt));

      // Score each experiment by keyword frequency
      const scored = matchedEntries.map((entry) => {
        let score = 0;
        const searchableText = [
          entry.title,
          entry.hypothesis,
          entry.observations,
          entry.results,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();

        for (const keyword of keywords) {
          const matches = (searchableText.match(new RegExp(keyword, 'g')) || []).length;
          score += matches;
        }
        return { entry, score };
      });

      // Top 5 by relevance score
      const relevant = scored
        .filter((s) => s.score > 0)
        .sort((a, b) => b.score - a.score)
        .slice(0, 5)
        .map((s) => s.entry);

      // Top 5 most recent
      const recent = matchedEntries.slice(0, 5);

      // Deduplicate: merge relevant + recent without repeats
      const seen = new Set(relevant.map((e) => e.id));
      const combined = [...relevant];
      for (const entry of recent) {
        if (!seen.has(entry.id)) {
          combined.push(entry);
          seen.add(entry.id);
        }
      }

      entries = combined.slice(0, 10);
    } else {
      // No meaningful keywords extracted, fall back to recency
      entries = await db
        .select()
        .from(experiments)
        .where(eq(experiments.userId, userId))
        .orderBy(desc(experiments.createdAt))
        .limit(10);
    }
  } else {
    // No question provided, use the original recency-only logic
    entries = await db
      .select()
      .from(experiments)
      .where(eq(experiments.userId, userId))
      .orderBy(desc(experiments.createdAt))
      .limit(10);
  }

  if (entries.length === 0) {
    return 'No experiments logged yet.';
  }

  const context = entries
    .map(
      (e) => `Experiment: ${e.title}
Date: ${e.createdAt.toISOString().split('T')[0]}
Hypothesis: ${e.hypothesis || 'Not recorded'}
Protocol: ${e.protocol || 'Not recorded'}
Observations: ${e.observations || 'Not recorded'}
Results: ${e.results || 'Not recorded'}
Status: ${e.status || 'draft'}`
    )
    .join('\n---\n');

  return context;
}

//System prompt that instructs the AI on perosona and behavior
const SYSTEM_PROMPT_TEMPLATE = `You are a bioengineering lab assistant. You help researchers analyze their experiments, troubleshoot protocols, and identify patterns in their data. 
Here is the researcher's experiment history: 
{EXPERIMENT_CONTEXT} Instructions: 
- Use this context to answer their questions. Reference specific experiments by title and date when relevant.
- If the answer is not in their experiment data, say so clearly rather than guessing. 
- Be concise and scientifically precise. 
- When identifying trends, cite the specific data points you are comparing.`;

// Assembing the full message array and showing the GROQ response
export async function streamChat(userMessage: string, experimentContext: string, conversationHistory: Array<{role: 'user' | 'assistant', content: string}>){
    //Inject experiment data into the system prompt
    const systemPrompt = SYSTEM_PROMPT_TEMPLATE.replace('EXPERIMENT_CONTEXT', experimentContext);

    const messages: Array<{role: 'system'|'user'|'assistant'; content: string}> =[
    {role: 'system', content: systemPrompt},
    ...conversationHistory,
    {role: 'user', content: userMessage},
]

return groq.chat.completions.create({
    messages,
    model: 'llama-3.3-70b-versatile',
    temperature: 0.7,
    max_completion_tokens: 1024,
    stream: true,
})
};
