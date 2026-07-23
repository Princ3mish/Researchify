import axios from "axios";
import { NormalizedContentItem } from "./types";

const OPENALEX_API = "https://api.openalex.org/works";
const SNIPPET_MAX_LENGTH = 500;

// OpenAlex asks for a contact email in the User-Agent as a courtesy
const HEADERS = {
  "User-Agent": "ResearchifyApp/1.0 (mailto:contact@example.com)",
};

/**
 * Reconstructs plain-text abstract from OpenAlex's inverted-index format.
 * The inverted index is a map of { word: [position, position, ...] }.
 * We create an array of the right length, place each word at its positions,
 * then join with spaces.
 */
function reconstructAbstract(
  invertedIndex: Record<string, number[]> | null | undefined
): string {
  if (!invertedIndex) return "No abstract available";

  // Find the total length needed (max position + 1 across all words)
  let maxPos = 0;
  for (const positions of Object.values(invertedIndex)) {
    for (const pos of positions) {
      if (pos > maxPos) maxPos = pos;
    }
  }

  const words: string[] = new Array(maxPos + 1).fill("");

  for (const [word, positions] of Object.entries(invertedIndex)) {
    for (const pos of positions) {
      words[pos] = word;
    }
  }

  return words.join(" ").trim();
}

interface OpenAlexWork {
  title?: string | null;
  abstract_inverted_index?: Record<string, number[]> | null;
  id?: string | null;
  primary_location?: { landing_page_url?: string | null } | null;
  publication_date?: string | null;
  cited_by_count?: number | null;
}

export async function fetchFromOpenAlex(
  topic: string
): Promise<NormalizedContentItem[]> {
  try {
    const response = await axios.get(OPENALEX_API, {
      params: {
        search: topic,
        per_page: 5,
        sort: "relevance_score:desc",
      },
      headers: HEADERS,
    });

    const results: OpenAlexWork[] = response.data?.results ?? [];
    if (!results || results.length === 0) return [];

    const items: NormalizedContentItem[] = [];

    for (const work of results) {
      // Skip items with no title
      if (!work.title) continue;

      const abstract = reconstructAbstract(work.abstract_inverted_index);
      const snippet =
        abstract.length > SNIPPET_MAX_LENGTH
          ? abstract.slice(0, SNIPPET_MAX_LENGTH)
          : abstract;

      // Prefer publisher landing page, fall back to OpenAlex work ID URL
      const url =
        work.primary_location?.landing_page_url ?? work.id ?? "";

      items.push({
        source: "openalex",
        title: work.title,
        url,
        snippet,
        publishedDate: work.publication_date ?? null,
        type: "paper",
        metadata: {
          citationCount: work.cited_by_count ?? 0,
        },
      });
    }

    return items;
  } catch (error) {
    console.error(
      "[OpenAlex Connector Error]",
      error instanceof Error ? error.message : error
    );
    return [];
  }
}
