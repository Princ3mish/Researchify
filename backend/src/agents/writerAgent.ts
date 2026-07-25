import { getNvidiaClient } from '../services/nvidiaClient';

export async function runWriterAgent(
  topic: string,
  findings: Array<{ point: string; sourceUrl: string }>,
  analysis: { trends: string[]; contradictions: string[] }
): Promise<string> {
  // ── Build structured input strings ────────────────────────────────────────

  // Findings list with source domain labeling for inline citation
  const findingsList = findings
    .map((f, i) => {
      let sourceDomain = '';
      try {
        sourceDomain = new URL(f.sourceUrl).hostname.replace('www.', '');
      } catch {
        sourceDomain = f.sourceUrl;
      }
      return `${i + 1}. ${f.point}\n   Source URL: ${f.sourceUrl}\n   Source Domain: ${sourceDomain}`;
    })
    .join('\n\n');

  const trendsList = analysis.trends.map((t, i) => `${i + 1}. ${t}`).join('\n');

  const contradictionsList =
    analysis.contradictions.length > 0
      ? analysis.contradictions.map((c, i) => `${i + 1}. ${c}`).join('\n')
      : '(none identified — findings were largely consistent across sources)';

  // All unique source URLs for the References section
  const uniqueSources = [...new Map(findings.map((f) => [f.sourceUrl, f])).values()];
  const referencesList = uniqueSources
    .map((f, i) => {
      const title = f.point.split('.')[0].trim().slice(0, 80);
      return `[${i + 1}] ${title}. Retrieved from ${f.sourceUrl}`;
    })
    .join('\n');

  // ── LLM call ──────────────────────────────────────────────────────────────
  try {
    const client = getNvidiaClient();
    const completion = await client.chat.completions.create({
      model: 'meta/llama-3.1-8b-instruct',
      messages: [
        {
          role: 'system',
          content: `You are an expert academic research writer. Your task is to write a complete, formal academic-style research paper in Markdown based on the topic, findings, trends, and contradictions provided by the user.

You MUST produce the paper in EXACTLY this structure and order — do not skip, reorder, rename, or merge any section:

1. **Title (H1)** — Craft a formal, descriptive academic paper title based on the topic. Do NOT just repeat the raw topic string — make it read like a published paper title.

2. **Metadata line** — On the very next line after the title, output exactly this line (do not change the wording):
   *Generated Research Report — [current date] — Agentic Research System*

3. **## Abstract** — Write a dense, 4–6 sentence paragraph summarizing the paper's scope, principal findings, and overall conclusions. Use formal academic prose throughout.

4. **## 1. Introduction** — Write 2–3 paragraphs introducing the topic, explaining why it is significant and timely, and outlining what this report covers.

5. **## 2. Background and Theoretical Context** — Write 3–4 paragraphs covering the foundational concepts, historical development, and relevant theory needed to contextualize the findings. Draw on your general knowledge to add depth and accuracy beyond just the raw findings provided — but remain factually careful and do not invent specific statistics or dates.

6. **## 3. Methodology** — Include the following paragraph close to verbatim (minor grammatical adjustments are acceptable, but the key sources must all be mentioned):
   "Findings were aggregated from multiple sources including academic databases (arXiv, OpenAlex), encyclopedic references (Wikipedia), community discussions (Reddit), and web sources, then semantically ranked and synthesized using AI-assisted analysis."

7. **## 4. Findings** — Present the provided findings as detailed prose paragraphs — NOT a bullet list. Group related findings logically. For each finding, write 1–2 full sentences of analysis, and cite the source inline using the domain name like (Source: wikipedia.org) or (Source: arxiv.org). Cover every finding provided.

8. **## 5. Trends and Patterns** — Write the provided trends as connected, explanatory prose paragraphs. Do not just list them — explain their significance and how they relate to each other.

9. **## 6. Discussion and Points of Uncertainty** — If contradictions were provided, discuss them critically in prose — what causes the tension, what it implies, how a reader should weigh the conflicting evidence. If none were identified, write a short paragraph noting the findings were largely consistent across sources and what confidence that lends to the conclusions.

10. **## 7. Conclusion** — Write 2–3 sentences summarizing the main takeaway from the entire paper.

11. **## References** — List every unique source URL provided, formatted exactly as:
    [1] Title excerpt. Retrieved from URL
    Use the full list provided in the input — do not invent or omit any.
    - Only include a URL in the References section if it was explicitly provided to you in the findings or sources data. Do NOT invent, guess, or add any URL that was not given to you.
    - If the same URL appears multiple times in the provided data, list it only ONCE in the References section.
    - Ensure any inline citation (Source: ...) in the Findings section uses the same reference number that matches that URL's single entry in the References list.
    - Number the References list sequentially starting from [1], with no gaps and no duplicate numbers.

CRITICAL RULES:
- Return ONLY the Markdown paper itself — no preamble, no "Here is the report:", no trailing commentary.
- Do not wrap the output in a code block.
- Keep all section headings exactly as specified (H1 for title, H2 for all section headings, numbered 1–7 where specified).
- The metadata line must contain the literal text "[current date]" exactly — it will be replaced programmatically.
- NEVER fabricate a URL. Every URL in the References section MUST come verbatim from the REFERENCES list provided in the user message. Do not paraphrase, shorten, or modify any URL.`,
        },
        {
          role: 'user',
          content:
            `TOPIC: ${topic}\n\n` +
            `FINDINGS (each with source URL and domain):\n${findingsList}\n\n` +
            `TRENDS:\n${trendsList}\n\n` +
            `CONTRADICTIONS / UNCERTAINTIES:\n${contradictionsList}\n\n` +
            `REFERENCES (use all of these in the References section):\n${referencesList}`,
        },
      ],
      temperature: 0.4,
      max_tokens: 4000,
      stream: false,
    });

    const rawMarkdown = completion.choices[0].message.content ?? '';

    // Replace the literal placeholder with the actual current date
    const currentDate = new Date().toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
    return rawMarkdown.replace('[current date]', currentDate);

  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    throw new Error(`Writer Agent — report generation failed: ${msg}`);
  }
}
