import { getNvidiaClient } from '../services/nvidiaClient';

export async function runWriterAgent(
  topic: string,
  findings: Array<{ point: string; sourceUrl: string }>,
  analysis: { trends: string[]; contradictions: string[] }
): Promise<string> {
  // Step (a) — Build numbered findings list
  const findingsList = findings
    .map((f, i) => `${i + 1}. ${f.point}\n   Source: ${f.sourceUrl}`)
    .join('\n');

  const trendsList = analysis.trends.map((t) => `- ${t}`).join('\n');
  const contradictionsList =
    analysis.contradictions.length > 0
      ? analysis.contradictions.map((c) => `- ${c}`).join('\n')
      : '(none identified)';

  // Step (b) & (c) — Send to NVIDIA NIM, return markdown string
  try {
    const client = getNvidiaClient();
    const completion = await client.chat.completions.create({
      model: 'meta/llama-3.1-8b-instruct',
      messages: [
        {
          role: 'system',
          content:
            "You are a professional research report writer. Given a topic, a list of factual findings with sources, identified trends, and any contradictions, write a well-structured markdown report. Include: a title (H1), a 2-3 sentence executive summary, a 'Key Findings' section (H2) with each finding as a bullet point, a 'Trends & Patterns' section (H2) listing the provided trends as bullets, and if contradictions exist, include a 'Points of Uncertainty' section (H2) listing them as bullets, and a 'Sources' section (H2) listing all unique source URLs. Use proper markdown formatting. Return ONLY the markdown report, no extra commentary before or after.",
        },
        {
          role: 'user',
          content:
            `Topic: ${topic}\n\n` +
            `Findings:\n${findingsList}\n\n` +
            `Trends & Patterns:\n${trendsList}\n\n` +
            `Points of Uncertainty / Contradictions:\n${contradictionsList}`,
        },
      ],
      temperature: 0.4,
      max_tokens: 2000,
      stream: false,
    });

    return completion.choices[0].message.content ?? '';
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    throw new Error(`Writer Agent — report generation failed: ${msg}`);
  }
}
