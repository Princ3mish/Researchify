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

export interface InteractiveQuestion {
  askedBy: string;
  question: string;
  context: string;
}

export interface InteractiveStartResponse {
  threadId: string;
  status: 'waiting_for_input' | 'complete';
  question?: InteractiveQuestion;
  result?: ResearchResult;
}

export interface TrendingStory {
  id: number;
  title: string;
  url: string;
  score: number;
  commentCount: number;
  hnDiscussionUrl: string;
}

