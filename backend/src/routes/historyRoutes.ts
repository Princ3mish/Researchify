import { Router, Request, Response } from 'express';
import { listReports, getReportById } from '../db/reportsRepository';

const router = Router();

// GET /api/agents/history
router.get('/history', async (_req: Request, res: Response) => {
  try {
    const data = await listReports();
    res.status(200).json(data);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    res.status(500).json({ error: message });
  }
});

// GET /api/agents/history/:id
router.get('/history/:id', async (req: Request, res: Response) => {
  const id = Number(req.params.id);
  try {
    const report = await getReportById(id);
    if (!report) {
      res.status(404).json({ error: 'report not found' });
      return;
    }
    res.status(200).json(report);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    res.status(500).json({ error: message });
  }
});

export default router;
