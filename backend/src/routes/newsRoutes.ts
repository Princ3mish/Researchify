import { Router, Request, Response } from 'express';
import { fetchTopHNStories } from '../services/hackerNewsService';

const router = Router();

// GET /api/news/trending
router.get('/trending', async (_req: Request, res: Response) => {
  try {
    const stories = await fetchTopHNStories(15);
    res.status(200).json(stories);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    console.error('[News Routes Error]', message);
    res.status(500).json({ error: message });
  }
});

export default router;
