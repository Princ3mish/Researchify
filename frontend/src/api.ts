import axios from 'axios';
import type { ResearchResult, HistoryItem, InteractiveStartResponse, TrendingStory } from './types';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000';
const BASE = `${API_BASE_URL}/api/agents`;
const NEWS_BASE = `${API_BASE_URL}/api/news`;



export async function submitResearch(topic: string): Promise<ResearchResult> {
  const response = await axios.post<ResearchResult>(
    `${BASE}/research`,
    { topic },
    { timeout: 240000 }
  );
  return response.data;
}

export function streamResearch(
  topic: string,
  onProgress: (step: string) => void,
  onComplete: (result: ResearchResult) => void,
  onError: (message: string) => void
): () => void {
  const url = `${BASE}/research-stream?topic=${encodeURIComponent(topic)}`;
  const es = new EventSource(url);
  let intentionallyClosed = false;

  es.addEventListener('progress', (e: MessageEvent) => {
    try {
      const parsed = JSON.parse(e.data);
      onProgress(parsed.step);
    } catch {
      // ignore malformed events
    }
  });

  es.addEventListener('complete', (e: MessageEvent) => {
    intentionallyClosed = true;
    es.close();
    try {
      const parsed = JSON.parse(e.data);
      onComplete(parsed);
    } catch {
      onError('Failed to parse completion data');
    }
  });

  es.addEventListener('error', (e: MessageEvent) => {
    intentionallyClosed = true;
    es.close();
    try {
      const parsed = JSON.parse(e.data);
      onError(parsed.message);
    } catch {
      onError('Unknown error from server');
    }
  });

  // Connection-level failure — only fires if no named event already handled it
  es.onerror = () => {
    if (!intentionallyClosed) {
      onError('Connection to server lost');
      es.close();
    }
  };

  return () => {
    intentionallyClosed = true;
    es.close();
  };
}

export async function fetchHistory(): Promise<HistoryItem[]> {
  const response = await axios.get<HistoryItem[]>(`${BASE}/history`);
  return response.data;
}

export async function fetchReportById(id: number): Promise<ResearchResult> {
  const response = await axios.get<ResearchResult>(`${BASE}/history/${id}`);
  return response.data;
}

export async function startInteractiveResearch(
  topic: string
): Promise<InteractiveStartResponse> {
  const response = await axios.post<InteractiveStartResponse>(
    `${BASE}/interactive/start`,
    { topic },
    { timeout: 100000 }
  );
  return response.data;
}

export async function submitInteractiveAnswer(
  threadId: string,
  answer: string
): Promise<InteractiveStartResponse> {
  const response = await axios.post<InteractiveStartResponse>(
    `${BASE}/interactive/${threadId}/answer`,
    { answer },
    { timeout: 100000 }
  );
  return response.data;
}

export async function fetchTrendingStories(): Promise<TrendingStory[]> {
  const response = await axios.get<TrendingStory[]>(`${NEWS_BASE}/trending`);
  return response.data;
}

