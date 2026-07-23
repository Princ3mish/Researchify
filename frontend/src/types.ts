export interface ResearchResult {
  id?: number;
  topic: string;
  report: string;
  trends: string[];
  contradictions: string[];
  sources: { title: string; url: string }[];
}

export interface HistoryItem {
  id: number;
  topic: string;
  created_at: string;
}
