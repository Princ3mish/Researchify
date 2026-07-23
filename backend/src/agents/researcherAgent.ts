import { tavilyClient } from '../services/tavilyClient';
import { getNvidiaClient } from '../services/nvidiaClient';

export async function runResearcherAgent(topic: string): Promise<{
  topic: string;
  findings: Array<{ point: string; sourceUrl: string }>;
  rawSources: Array<{ title: string; url: string }>;
}> {
  // Step (a) — Search the web
  let searchResults;
  try {
    searchResults = await tavilyClient.search(topic, {
      maxResults: 5,
      searchDepth: 'advanced',
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    throw new Error(`Researcher Agent — Tavily search failed: ${msg}`);
  }

  // Step (b) — Guard: no results
  if (!searchResults.results || searchResults.results.length === 0) {
    throw new Error(
      'No search results found for this topic. Try a different or more specific topic.'
    );
  }

  // Build plain-text context block from results
  const contextBlock = searchResults.results
    .map((r, i) =>
      `[${i + 1}] Title: ${r.title}\nURL: ${r.url}\nSnippet: ${r.content}`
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
            `From the search results below, extract the 5-7 most important factual findings.\n` +
            `Return ONLY valid JSON in this exact format, with no extra text:\n` +
            `{ "findings": [ { "point": "<finding>", "sourceUrl": "<url>" } ] }\n\n` +
            `Search results:\n${contextBlock}`,
        },
      ],
      temperature: 0.3,
      max_tokens: 1500,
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

  // Step (e) — Return structured result
  return {
    topic,
    findings,
    rawSources: searchResults.results.map((r) => ({ title: r.title, url: r.url })),
  };
}
