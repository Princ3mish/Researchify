import { ResearchGraphState } from "../types";
import { runWriterAgent } from "../../agents/writerAgent";

/**
 * LangGraph node that wraps runWriterAgent.
 * This is the terminal node — no interrupt() here since there is
 * no further node downstream to redirect to.
 *
 * Reads findings, trends, and contradictions from state (using safe
 * fallbacks via ?? [] for null fields that should not be null at this
 * point in the graph), calls the writer, and returns the markdown report.
 */
export async function writerNode(
  state: ResearchGraphState
): Promise<Partial<ResearchGraphState>> {
  try {
    const report = await runWriterAgent(
      state.topic,
      state.findings ?? [],
      {
        trends: state.trends ?? [],
        contradictions: state.contradictions ?? [],
      }
    );

    return { report };
  } catch (err: unknown) {
    console.error(
      "[Writer Node Error]",
      err instanceof Error ? err.message : err
    );
    throw err;
  }
}
