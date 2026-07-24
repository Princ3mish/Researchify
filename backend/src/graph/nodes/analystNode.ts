import { interrupt } from "@langchain/langgraph";
import { ResearchGraphState } from "../types";
import { runAnalystAgent } from "../../agents/analystAgent";

/**
 * LangGraph node that wraps runAnalystAgent, then pauses with an
 * interrupt() to confirm the user is happy with the analysis before
 * the Writer node runs.
 *
 * Execution flow:
 *  1. Call runAnalystAgent(topic, findings) → get trends + contradictions
 *  2. Call interrupt() → graph pauses, surfaces the analyst's question
 *  3. (User answers via Command({ resume: "..." }))
 *  4. interrupt() returns the user's answer string
 *  5. Return partial state update including the stored answer
 */
export async function analystNode(
  state: ResearchGraphState
): Promise<Partial<ResearchGraphState>> {
  // ── Phase 1: Run the analyst agent ───────────────────────────────────────
  let result: Awaited<ReturnType<typeof runAnalystAgent>>;
  try {
    result = await runAnalystAgent(state.topic, state.findings ?? []);
  } catch (err: unknown) {
    console.error(
      "[Analyst Node Error]",
      err instanceof Error ? err.message : err
    );
    throw err;
  }

  // ── Phase 2: Interrupt — confirm or redirect before writing ──────────────
  const trendCount = result.trends.length;
  const contradictionCount = result.contradictions.length;

  const question =
    `I identified ${trendCount} key trend${trendCount !== 1 ? "s" : ""}` +
    (contradictionCount > 0
      ? ` and ${contradictionCount} contradiction${contradictionCount !== 1 ? "s" : ""}`
      : "") +
    ` in the research. Should I proceed to write the full report with this analysis, ` +
    `or would you like me to dig deeper into any specific trend first? ` +
    `Reply 'proceed' or name a trend to explore further.`;

  const context = `Trends found: ${result.trends.join("; ")}`;

  const userClarification = interrupt({ askedBy: "analyst", question, context });

  // ── Phase 3: Return partial state update with stored answer ───────────────
  return {
    trends: result.trends,
    contradictions: result.contradictions,
    userAnswers: {
      ...state.userAnswers,
      analystClarification: userClarification as string,
    },
  };
}
