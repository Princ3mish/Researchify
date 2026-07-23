import axios from "axios";
import { NormalizedContentItem } from "./types";

const SEARCH_API = "https://en.wikipedia.org/w/api.php";
const SUMMARY_API = "https://en.wikipedia.org/api/rest_v1/page/summary";
const MAX_RESULTS = 5;
const SNIPPET_MAX_LENGTH = 500;

// Wikipedia requires a descriptive User-Agent per https://w.wiki/4wJS
const HEADERS = {
  "User-Agent": "Researchify/2.0 (multi-agent research tool; contact: researchify-app) axios",
};

export async function fetchFromWikipedia(
  topic: string
): Promise<NormalizedContentItem[]> {
  try {
    // Phase 1: Search for matching page titles
    const searchResponse = await axios.get(SEARCH_API, {
      params: {
        action: "query",
        list: "search",
        srsearch: topic,
        format: "json",
        srlimit: MAX_RESULTS,
      },
      headers: HEADERS,
    });

    const searchResults: Array<{ title: string }> =
      searchResponse.data?.query?.search ?? [];

    if (searchResults.length === 0) {
      return [];
    }

    // Phase 2: Fetch a summary for each result title, skipping failures
    const items: NormalizedContentItem[] = [];

    for (const result of searchResults) {
      try {
        const encodedTitle = encodeURIComponent(result.title);
        const summaryResponse = await axios.get(
          `${SUMMARY_API}/${encodedTitle}`,
          { headers: HEADERS }
        );

        const data = summaryResponse.data;
        const extract: string = data?.extract ?? "";
        const pageUrl: string = data?.content_urls?.desktop?.page ?? "";
        const title: string = data?.title ?? result.title;

        if (!pageUrl) continue;

        const snippet =
          extract.length > SNIPPET_MAX_LENGTH
            ? extract.slice(0, SNIPPET_MAX_LENGTH)
            : extract;

        items.push({
          source: "wikipedia",
          title,
          url: pageUrl,
          snippet,
          publishedDate: null,
          type: "article",
        });
      } catch (pageError) {
        // Skip disambiguation pages, 404s, etc. silently
        continue;
      }
    }

    return items;
  } catch (error) {
    console.error("[Wikipedia Connector Error]", error);
    return [];
  }
}
