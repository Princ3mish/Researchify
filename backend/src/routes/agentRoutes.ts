import { Router, Request, Response } from 'express';
import { runManagerAgent } from '../agents/managerAgent';

const router = Router();

// POST /api/agents/research
router.post('/research', async (req: Request, res: Response) => {
  const { topic } = req.body;

  if (!topic || typeof topic !== 'string' || topic.trim() === '') {
    res.status(400).json({ error: 'topic is required and must be a non-empty string' });
    return;
  }

  try {
    const result = await runManagerAgent(topic.trim());
    res.status(200).json(result);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    res.status(500).json({ error: message });
  }
});

export default router;
