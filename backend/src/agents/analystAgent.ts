import { getNvidiaClient } from '../services/nvidiaClient';

export async function runAnalystAgent(
  topic: string,
  findings: Array<{ point: string; sourceUrl: string }>
): Promise<{ trends: string[]; contradictions: string[] }> {
  // Step (a) — Build numbered findings list
  const findingsList = findings
    .map((f, i) => `${i + 1}. ${f.point} (Source: ${f.sourceUrl})`)
    .join('\n');

  // Step (b), (c), (d) — Send to NVIDIA NIM, parse JSON
  try {
    const client = getNvidiaClient();
    const completion = await client.chat.completions.create({
      model: 'meta/llama-3.1-8b-instruct',
      messages: [
        {
          role: 'system',
          content:
            'You are a data analyst. Given a list of research findings, identify 2-4 overarching trends or patterns connecting multiple findings, and flag any contradictions or uncertainties if present. Return ONLY valid JSON in this exact format: { "trends": [string], "contradictions": [string] }. If there are no contradictions, return an empty array for contradictions. Do not include any text outside the JSON.',
        },
        {
          role: 'user',
          content: `Topic: ${topic}\n\nFindings:\n${findingsList}`,
        },
      ],
      temperature: 0.3,
      max_tokens: 800,
      stream: false,
    });

    let raw = completion.choices[0].message.content ?? '';
    // Strip markdown code fences if present
    raw = raw.replace(/^```(?:json)?\s*/i, '').replace(/\s*```\s*$/i, '').trim();
    const parsed = JSON.parse(raw);
    return {
      trends: parsed.trends ?? [],
      contradictions: parsed.contradictions ?? [],
    };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    throw new Error(`Analyst Agent — trend analysis failed: ${msg}`);
  }
}
