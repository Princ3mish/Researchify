import { aggregateContent } from '../services/contentAggregator';
import { NormalizedContentItem } from '../connectors/types';
import { getNvidiaClient } from '../services/nvidiaClient';

const TOP_K = 18; // Use the best N items from the aggregator for LLM context

/** Capitalizes the source label for display in the context block. */
function formatSourceLabel(source: NormalizedContentItem['source']): string {
  const labels: Record<NormalizedContentItem['source'], string> = {
    wikipedia:       '[Wikipedia]',
    arxiv:           '[arXiv]',
    openalex:        '[OpenAlex]',
    reddit:          '[Reddit]',
    tavily:          '[Tavily]',
  };
  return labels[source] ?? `[${source}]`;
}

export async function runResearcherAgent(topic: string): Promise<{
  topic: string;
  findings: Array<{ point: string; sourceUrl: string }>;
  rawSources: Array<{ title: string; url: string }>;
}> {
  // Step (a) — Gather cross-source content via the aggregator
  let items: NormalizedContentItem[];
  try {
    const allItems = await aggregateContent(topic);
    items = allItems.slice(0, TOP_K); // Already ranked by relevanceScore descending
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    throw new Error(`Researcher Agent — content aggregation failed: ${msg}`);
  }

  // Step (b) — Guard: no results
  if (!items || items.length === 0) {
    throw new Error(
      'No content found for this topic. Try a different or more specific topic.'
    );
  }

  // Build plain-text context block from top-K items
  const contextBlock = items
    .map((item, i) =>
      `[${i + 1}] ${formatSourceLabel(item.source)} ${item.title}\nURL: ${item.url}\nSnippet: ${item.snippet}`
    )
    .join('\n\n');

  // Step (c) & (d) — Send to NVIDIA NIM and parse JSON
  let findings: Array<{ point: string; sourceUrl: string }>;
  try {
    const client = getNvidiaClient();
    const completion = await client.chat.completions.create({
      model: 'meta/llama-3.1-8b-instruct',
      messages: [
        {
          role: 'system',
          content: 'You are a research analyst. Respond only with valid JSON — no prose, no markdown fences.',
        },
        {
          role: 'user',
          content:
            `From the search results below, extract the 10-14 most important factual findings.\n` +
            `Ensure good topical diversity — cover different aspects and angles of the subject, not just the most prominent single angle.\n` +
            `Return ONLY valid JSON in this exact format, with no extra text:\n` +
            `{ "findings": [ { "point": "<finding>", "sourceUrl": "<url>" } ] }\n\n` +
            `Search results:\n${contextBlock}`,
        },
      ],
      temperature: 0.3,
      max_tokens: 2500,
      stream: false,
    });

    let raw = completion.choices[0].message.content ?? '';
    // Strip markdown code fences if present
    raw = raw.replace(/^```(?:json)?\s*/i, '').replace(/\s*```\s*$/i, '').trim();
    const parsed = JSON.parse(raw);
    findings = parsed.findings;
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    throw new Error(`Researcher Agent — LLM summarization failed: ${msg}`);
  }

  // Step (e) — Return structured result (same shape as before)
  return {
    topic,
    findings,
    rawSources: items.map((item) => ({ title: item.title, url: item.url })),
  };
}
