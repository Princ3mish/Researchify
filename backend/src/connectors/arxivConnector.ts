import axios from "axios";
import { XMLParser } from "fast-xml-parser";
import { NormalizedContentItem } from "./types";

const ARXIV_API = "http://export.arxiv.org/api/query";
const MAX_RESULTS = 5;
const SNIPPET_MAX_LENGTH = 500;

// Identify the app clearly, matching the same pattern as the Wikipedia connector
const HEADERS = {
  "User-Agent":
    "Researchify/2.0 (multi-agent research tool; contact: researchify-app) axios",
};

function cleanText(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}

export async function fetchFromArxiv(
  topic: string
): Promise<NormalizedContentItem[]> {
  try {
    const response = await axios.get(ARXIV_API, {
      params: {
        search_query: `all:${topic}`,
        start: 0,
        max_results: MAX_RESULTS,
        sortBy: "relevance",
        sortOrder: "descending",
      },
      headers: HEADERS,
      // Receive raw XML as text
      responseType: "text",
    });

    const parser = new XMLParser({ ignoreAttributes: false });
    const parsed = parser.parse(response.data as string);

    // Navigate to feed.entry — may be a single object or an array
    const rawEntries = parsed?.feed?.entry;
    if (!rawEntries) return [];

    // Normalize to array regardless of single vs. multiple result shape
    const entries: Array<Record<string, unknown>> = Array.isArray(rawEntries)
      ? rawEntries
      : [rawEntries];

    if (entries.length === 0) return [];

    const items: NormalizedContentItem[] = entries.map((entry) => {
      const title = cleanText(String(entry.title ?? ""));
      const summary = cleanText(String(entry.summary ?? ""));
      const snippet =
        summary.length > SNIPPET_MAX_LENGTH
          ? summary.slice(0, SNIPPET_MAX_LENGTH)
          : summary;
      const url = String(entry.id ?? "").trim();
      const publishedDate = String(entry.published ?? "").trim() || null;

      return {
        source: "arxiv",
        title,
        url,
        snippet,
        publishedDate,
        type: "paper",
      };
    });

    return items;
  } catch (error) {
    console.error(
      "[arXiv Connector Error]",
      error instanceof Error ? error.message : error
    );
    return [];
  }
}
