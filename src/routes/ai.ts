import { Router, Request, Response } from 'express';
import { z } from 'zod';
import Groq from 'groq-sdk';

const router = Router();

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

/* ── Zod schema for the request body ── */
const assistSchema = z.object({
  message: z.string().min(1).max(4000),
  history: z.array(
    z.object({
      role: z.enum(['user', 'assistant']),
      content: z.string(),
    })
  ).max(12).default([]),
  context: z.object({
    title: z.string().default('Untitled Experiment'),
    subject: z.string().optional().default(''),
    nodes: z.array(z.any()).default([]),
    edges: z.array(z.any()).default([]),
    blocks: z.array(z.any()).default([]),
  }),
});

/* ── Serialise diagram + blocks into natural language for the LLM ── */
function buildContextString(ctx: z.infer<typeof assistSchema>['context']): string {
  const parts: string[] = [];

  // ── Diagram apparatus ──
  if (ctx.nodes.length > 0) {
    const nodeLines = ctx.nodes.map((n: any) => {
      const contents = n.contents ? ` containing "${n.contents}"` : '';
      return `  • ${n.label || n.type} (${n.type})${contents}`;
    });
    parts.push(`DIAGRAM APPARATUS:\n${nodeLines.join('\n')}`);

    if (ctx.edges.length > 0) {
      const edgeLines = ctx.edges.map((e: any) => {
        const fromNode = ctx.nodes.find((n: any) => n.id === e.from);
        const toNode   = ctx.nodes.find((n: any) => n.id === e.to);
        const fromLabel = fromNode?.label || fromNode?.type || e.from;
        const toLabel   = toNode?.label   || toNode?.type   || e.to;
        const step = e.label ? ` [${e.label}]` : '';
        return `  • ${fromLabel}${step} → ${toLabel}`;
      });
      parts.push(`CONNECTIONS:\n${edgeLines.join('\n')}`);
    }
  } else {
    parts.push('DIAGRAM APPARATUS: No apparatus drawn yet.');
  }

  // ── Written notes / blocks ──
  if (ctx.blocks.length > 0) {
    const blockLines = ctx.blocks
      .filter((b: any) => b.content || b.rows)
      .map((b: any) => {
        const tag = b.type ? `[${b.type.toUpperCase()}]` : '[TEXT]';
        const checked = b.checked !== undefined ? (b.checked ? ' ✓' : ' ○') : '';
        const content =
          b.type === 'table'
            ? `${b.rows?.length || 0} rows`
            : (b.content || '').slice(0, 200);
        return `  ${tag}${checked} ${content}`;
      });
    parts.push(`WRITTEN NOTES:\n${blockLines.join('\n')}`);
  } else {
    parts.push('WRITTEN NOTES: No notes written yet.');
  }

  return parts.join('\n\n');
}

/* ── System prompt ── */
function buildSystemPrompt(title: string, subject: string, contextStr: string): string {
  return `You are an expert scientific research co-pilot embedded inside NoteLab, a premium lab notebook app.

CURRENT EXPERIMENT: "${title}"${subject ? ` (${subject})` : ''}

${contextStr}

YOUR ROLE:
- You have full access to the researcher's apparatus diagram and written notes above.
- Answer questions with precision, citing specific nodes and notes when relevant.
- When drafting procedures, output numbered steps formatted as: "1. [action]".
- When performing safety checks, list hazards with explicit severity tags like [HAZARD: MODERATE] or [HAZARD: HIGH]. Avoid using emojis.
- For stoichiometry, show calculations with units.
- Keep answers concise, highly structured, and elegant. Use standard markdown formatting.
- If a question is outside the experiment scope, still help — you are a general science assistant too.
- Never invent data that isn't in the context.`;
}

/* ─────────────────────────────────────────
   POST /api/ai/assist
   Streams an AI response for a specific
   experiment notebook. No DB persistence —
   conversation history lives on the client.
   ───────────────────────────────────────── */
router.post('/assist', async (req: Request, res: Response) => {
  const parsed = assistSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.flatten() });
  }

  const { message, history, context } = parsed.data;

  // Set SSE headers for token streaming
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no'); // Disable Nginx buffering if present

  try {
    const contextStr   = buildContextString(context);
    const systemPrompt = buildSystemPrompt(context.title, context.subject || '', contextStr);

    const messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }> = [
      { role: 'system', content: systemPrompt },
      ...history,
      { role: 'user', content: message },
    ];

    const stream = await groq.chat.completions.create({
      messages,
      model: 'llama-3.3-70b-versatile',
      temperature: 0.55,
      max_completion_tokens: 1500,
      stream: true,
    });

    for await (const chunk of stream) {
      const content = chunk.choices[0]?.delta?.content || '';
      if (content) {
        res.write(`data: ${JSON.stringify({ content })}\n\n`);
      }
    }

    res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
    res.end();
  } catch (err: any) {
    console.error('[AI Assist] Error:', err?.message || err);
    if (!res.headersSent) {
      res.status(500).json({ error: 'AI service error' });
    } else {
      res.write(`data: ${JSON.stringify({ error: 'Stream interrupted' })}\n\n`);
      res.end();
    }
  }
});

export default router;
