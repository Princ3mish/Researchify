import { runResearcherAgent } from './researcherAgent';
import { runAnalystAgent } from './analystAgent';
import { runWriterAgent } from './writerAgent';

export async function runManagerAgent(
  topic: string,
  onProgress?: (step: string) => void
): Promise<{
  topic: string;
  report: string;
  sources: Array<{ title: string; url: string }>;
  trends: string[];
  contradictions: string[];
}> {
  // Step (a) — Researcher Agent
  let researcherResult: Awaited<ReturnType<typeof runResearcherAgent>>;
  try {
    onProgress?.('Researcher agent: searching the web...');
    researcherResult = await runResearcherAgent(topic);
    console.log('[Manager] Step 1/3: Researcher agent completed');
    onProgress?.('Researcher agent: done. Found sources.');
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    throw new Error(`Researcher agent failed: ${msg}`);
  }

  // Step (b) — Analyst Agent
  let analystResult: Awaited<ReturnType<typeof runAnalystAgent>>;
  try {
    onProgress?.('Analyst agent: identifying trends...');
    analystResult = await runAnalystAgent(topic, researcherResult.findings);
    console.log('[Manager] Step 2/3: Analyst agent completed');
    onProgress?.('Analyst agent: done.');
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    throw new Error(`Analyst agent failed: ${msg}`);
  }

  // Step (c) — Writer Agent
  let report: string;
  try {
    onProgress?.('Writer agent: composing report...');
    report = await runWriterAgent(topic, researcherResult.findings, analystResult);
    console.log('[Manager] Step 3/3: Writer agent completed');
    onProgress?.('Writer agent: done.');
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    throw new Error(`Writer agent failed: ${msg}`);
  }

  // Step (d) — Return combined result
  return {
    topic,
    report,
    sources: researcherResult.rawSources,
    trends: analystResult.trends,
    contradictions: analystResult.contradictions,
  };
}
