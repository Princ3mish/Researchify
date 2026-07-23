import { NormalizedContentItem } from "../connectors/types";
import { fetchFromWikipedia } from "../connectors/wikipediaConnector";
import { fetchFromArxiv } from "../connectors/arxivConnector";
import { fetchFromOpenAlex } from "../connectors/openAlexConnector";
import { fetchFromReddit } from "../connectors/redditConnector";
import { fetchFromTavily } from "../connectors/tavilyConnector";
import { getEmbedding, cosineSimilarity } from "./embeddingService";

const SOURCES = [
  "wikipedia",
  "arxiv",
  "openalex",
  "reddit",
  "tavily",
] as const;

type SourceName = (typeof SOURCES)[number];

export async function aggregateContent(
  topic: string
): Promise<NormalizedContentItem[]> {
  // ── Phase 1: Fan-out to all 5 connectors in parallel ────────────────────
  const [
    wikipediaResult,
    arxivResult,
    openAlexResult,
    redditResult,
    tavilyResult,
  ] = await Promise.allSettled([
    fetchFromWikipedia(topic),
    fetchFromArxiv(topic),
    fetchFromOpenAlex(topic),
    fetchFromReddit(topic),
    fetchFromTavily(topic),
  ]);

  const settled = [
    { name: "wikipedia" as SourceName, result: wikipediaResult },
    { name: "arxiv" as SourceName, result: arxivResult },
    { name: "openalex" as SourceName, result: openAlexResult },
    { name: "reddit" as SourceName, result: redditResult },
    { name: "tavily" as SourceName, result: tavilyResult },
  ];

  const allItems: NormalizedContentItem[] = [];

  for (const { name, result } of settled) {
    if (result.status === "fulfilled") {
      allItems.push(...result.value);
    } else {
      console.error(
        `[Aggregator] ${name} connector failed entirely:`,
        result.reason
      );
    }
  }

  // Per-source counts for the collection summary log
  const counts: Record<SourceName, number> = {
    wikipedia: 0,
    arxiv: 0,
    openalex: 0,
    reddit: 0,
    tavily: 0,
  };
  for (const item of allItems) {
    if (item.source in counts) {
      counts[item.source as SourceName]++;
    }
  }

  console.log(
    `[Aggregator] Collected: ${counts.wikipedia} wikipedia, ${counts.arxiv} arxiv, ` +
      `${counts.openalex} openalex, ${counts.reddit} reddit, ${counts.tavily} tavily` +
      ` = ${allItems.length} items`
  );

  // ── Phase 2: Semantic ranking & deduplication ───────────────────────────
  const beforeCount = allItems.length;

  // 2a: Embed the topic
  const topicEmbedding = await getEmbedding(topic);

  // 2b/2c: Embed each item and compute its relevance score
  type ScoredItem = NormalizedContentItem & { _embedding: number[] };

  const scoredItems: ScoredItem[] = await Promise.all(
    allItems.map(async (item) => {
      const text = `${item.title} ${item.snippet}`;
      const embedding = await getEmbedding(text);
      const relevanceScore = cosineSimilarity(topicEmbedding, embedding);

      return {
        ...item,
        metadata: {
          ...(item.metadata ?? {}),
          relevanceScore,
        },
        _embedding: embedding,
      };
    })
  );

  // 2d: Deduplicate — for each pair with cosine similarity > 0.92,
  // keep only the one with the higher relevanceScore
  const DEDUP_THRESHOLD = 0.92;
  const discarded = new Set<number>();

  for (let i = 0; i < scoredItems.length; i++) {
    if (discarded.has(i)) continue;
    for (let j = i + 1; j < scoredItems.length; j++) {
      if (discarded.has(j)) continue;
      const sim = cosineSimilarity(
        scoredItems[i]._embedding,
        scoredItems[j]._embedding
      );
      if (sim > DEDUP_THRESHOLD) {
        const iScore =
          (scoredItems[i].metadata?.relevanceScore as number) ?? 0;
        const jScore =
          (scoredItems[j].metadata?.relevanceScore as number) ?? 0;
        // Discard the lower-scoring duplicate
        discarded.add(iScore >= jScore ? j : i);
      }
    }
  }

  const deduplicated = scoredItems
    .filter((_, idx) => !discarded.has(idx))
    // Strip the internal _embedding property before returning
    .map(({ _embedding: _emb, ...item }) => item as NormalizedContentItem);

  // 2e: Sort by relevanceScore descending
  deduplicated.sort(
    (a, b) =>
      ((b.metadata?.relevanceScore as number) ?? 0) -
      ((a.metadata?.relevanceScore as number) ?? 0)
  );

  // 2f: Summary log
  const topScore =
    deduplicated.length > 0
      ? ((deduplicated[0].metadata?.relevanceScore as number) ?? 0).toFixed(4)
      : "N/A";

  console.log(
    `[Aggregator] After semantic ranking: ${beforeCount} items -> ` +
      `${deduplicated.length} items after dedup, top score: ${topScore}`
  );

  // 2g: Return the final ranked, deduplicated array
  return deduplicated;
}
