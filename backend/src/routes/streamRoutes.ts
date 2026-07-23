import { Router, Request, Response } from 'express';
import { runManagerAgent } from '../agents/managerAgent';
import { saveReport } from '../db/reportsRepository';

const router = Router();

const TOPIC_MAX_LENGTH = 300;
const PIPELINE_TIMEOUT_MS = 180000; // 3 minutes

// GET /api/agents/research-stream
router.get('/research-stream', async (req: Request, res: Response) => {
  const raw = req.query.topic as string | undefined;
  const topic = raw?.trim() ?? '';

  // Validate before opening SSE stream
  if (!topic) {
    res.status(400).json({ error: 'topic query parameter is required' });
    return;
  }
  if (topic.length > TOPIC_MAX_LENGTH) {
    res.status(400).json({
      error: `topic must be ${TOPIC_MAX_LENGTH} characters or fewer (received ${topic.length})`,
    });
    return;
  }

  // Set SSE headers
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();

  const sendEvent = (eventName: string, data: object) => {
    res.write(`event: ${eventName}\ndata: ${JSON.stringify(data)}\n\n`);
  };

  // Timeout promise
  const timeoutPromise = new Promise<never>((_, reject) =>
    setTimeout(
      () => reject(new Error('Request timed out after 3 minutes. Please try a more specific topic.')),
      PIPELINE_TIMEOUT_MS
    )
  );

  try {
    const result = await Promise.race([
      runManagerAgent(topic, (step) => sendEvent('progress', { step })),
      timeoutPromise,
    ]);

    // Save to database — non-fatal if it fails
    let savedId: number | undefined;
    try {
      savedId = await saveReport(result);
    } catch (dbErr: unknown) {
      const dbMsg = dbErr instanceof Error ? dbErr.message : String(dbErr);
      console.error('[Warning] Failed to save report to database:', dbMsg);
    }

    sendEvent('complete', { ...result, id: savedId });
    res.end();
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    sendEvent('error', { message });
    res.end();
  }
});

export default router;
