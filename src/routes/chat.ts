import { Router, Response, Request } from 'express';
import { z } from 'zod';
import { db } from '../db/index.js';
import { conversations, messages } from '../db/schema.js';
import { eq, asc, desc } from 'drizzle-orm';
import { streamChat, buildExperimentContext } from '../services/ai.js';
import { chatSchema } from '../schema/chat.js';

const router = Router();

// POST /api/chat - Send a message and stream AI response
router.post('/', async (req: Request, res: Response) => {
  const userId = req.userId!;
  const parsed = chatSchema.safeParse(req.body);

  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.flatten() });
  }

  const { message, conversationId } = parsed.data;

  try {
    // Get or create conversation
    let convId = conversationId;
    if (!convId) {
      const [newConv] = await db
        .insert(conversations)
        .values({
          userId,
          title: message.slice(0, 100),
        })
        .returning();
      convId = newConv.id;
    } else {
      // Verify conversation belongs to user
      const [conv] = await db
        .select()
        .from(conversations)
        .where(eq(conversations.id, convId));

      if (!conv || conv.userId !== userId) {
        return res.status(404).json({ error: 'Conversation not found' });
      }
    }

    // Save user message
    await db.insert(messages).values({
      conversationId: convId,
      role: 'user',
      content: message,
    });

    // Load conversation history (excluding the message we just saved)
    const history = await db
      .select()
      .from(messages)
      .where(eq(messages.conversationId, convId))
      .orderBy(asc(messages.createdAt));

    const conversationHistory = history.slice(0, -1).map((m) => ({
      role: m.role as 'user' | 'assistant',
      content: m.content,
    }));

    // Build experiment context from user's lab data
    const experimentContext = await buildExperimentContext(userId, message);

    // Set SSE headers for streaming
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');

    // Stream response from Groq
    const stream = await streamChat(message, experimentContext, conversationHistory);

    let fullResponse = '';

    for await (const chunk of stream) {
      const content = chunk.choices[0]?.delta?.content || '';
      if (content) {
        fullResponse += content;
        res.write(`data: ${JSON.stringify({ content })}\n\n`);
      }
    }

    // Save complete assistant response
    await db.insert(messages).values({
      conversationId: convId,
      role: 'assistant',
      content: fullResponse,
    });

    // Send done event with conversation ID
    res.write(`data: ${JSON.stringify({ done: true, conversationId: convId })}\n\n`);
    res.end();
  } catch (error) {
    console.error('Chat error:', error);
    if (!res.headersSent) {
      res.status(500).json({ error: 'Failed to process chat message' });
    } else {
      res.write(`data: ${JSON.stringify({ error: 'Stream interrupted' })}\n\n`);
      res.end();
    }
  }
});

export default router;