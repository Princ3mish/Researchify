import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import agentRoutes from './routes/agentRoutes';
import streamRoutes from './routes/streamRoutes';
import historyRoutes from './routes/historyRoutes';
import interactiveResearchRoutes from './routes/interactiveResearchRoutes';
import newsRoutes from './routes/newsRoutes';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors({
  origin: [
    'https://researchify-zeta.vercel.app',
    'http://localhost:5173',
    'http://localhost:5174',
  ],
}));
app.use(express.json());

// Routes
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.use('/api/agents', agentRoutes);
app.use('/api/agents', streamRoutes);
app.use('/api/agents', historyRoutes);
app.use('/api/agents', interactiveResearchRoutes);
app.use('/api/news', newsRoutes);


// 404 handler — must come after all routes
app.use((_req: Request, res: Response) => {
  res.status(404).json({ error: 'Route not found' });
});

// Global error handler — must be last, 4-arg signature required by Express
// eslint-disable-next-line @typescript-eslint/no-unused-vars
app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  console.error('[Unhandled error]', err);
  if (!res.headersSent) {
    res.status(500).json({ error: 'An unexpected server error occurred' });
  }
});

// Start server
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
