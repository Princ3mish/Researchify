export interface NormalizedContentItem {
  source: "wikipedia" | "arxiv" | "openalex" | "reddit" | "tavily";
  title: string;
  url: string;
  snippet: string;
  publishedDate: string | null;
  type: "article" | "paper" | "discussion" | "webpage";
  metadata?: Record<string, unknown>;
}
