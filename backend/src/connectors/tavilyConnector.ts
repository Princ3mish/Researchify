import { tavilyClient } from "../services/tavilyClient";
import { NormalizedContentItem } from "./types";

const SNIPPET_MAX_LENGTH = 500;

export async function fetchFromTavily(
  topic: string
): Promise<NormalizedContentItem[]> {
  try {
    const searchResults = await tavilyClient.search(topic, {
      maxResults: 5,
      searchDepth: "advanced",
    });

    const results = searchResults?.results ?? [];
    if (results.length === 0) return [];

    return results.map((r) => {
      const content = r.content ?? "";
      const snippet =
        content.length > SNIPPET_MAX_LENGTH
          ? content.slice(0, SNIPPET_MAX_LENGTH)
          : content;

      return {
        source: "tavily",
        title: r.title ?? "",
        url: r.url ?? "",
        snippet,
        publishedDate: null,
        type: "webpage",
      };
    });
  } catch (error) {
    console.error(
      "[Tavily Connector Error]",
      error instanceof Error ? error.message : error
    );
    return [];
  }
}
