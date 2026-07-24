import { interrupt } from "@langchain/langgraph";
import { ResearchGraphState } from "../types";
import { runResearcherAgent } from "../../agents/researcherAgent";

const CLARIFYING_QUESTION =
  "I found several angles on this topic. Should I focus more on:\n" +
  "(a) recent technical developments,\n" +
  "(b) real-world applications, or\n" +
  "(c) broader trends and future outlook?\n\n" +
  "Reply with a, b, or c — or describe your own focus.";

/**
 * LangGraph node that wraps runResearcherAgent, then pauses with an
 * interrupt() to ask the user a clarifying question before the graph
 * continues to the Analyst node.
 *
 * Execution flow:
 *  1. Call runResearcherAgent → get findings + rawSources
 *  2. Call interrupt() → LangGraph serialises state and pauses here
 *  3. (User answers via Command({ resume: "..." }))
 *  4. interrupt() returns the user's answer string
 *  5. Return partial state update including the stored answer
 */
export async function researcherNode(
  state: ResearchGraphState
): Promise<Partial<ResearchGraphState>> {
  // ── Phase 1: Run the researcher agent ────────────────────────────────────
  let result: Awaited<ReturnType<typeof runResearcherAgent>>;
  try {
    result = await runResearcherAgent(state.topic);
  } catch (err: unknown) {
    console.error(
      "[Researcher Node Error]",
      err instanceof Error ? err.message : err
    );
    throw err; // LangGraph propagates node failures to the caller
  }

  // ── Phase 2: Interrupt — ask user a clarifying question ──────────────────
  // interrupt() pauses the graph here. LangGraph checkpoints the current
  // state and returns control to the caller of .invoke(). When the caller
  // resumes with Command({ resume: <answer> }), execution picks up HERE
  // and userClarification receives the answer string.
  const context =
    `Found ${result.findings.length} initial findings from ` +
    `${result.rawSources.length} sources`;

  const userClarification = interrupt({
    askedBy: "researcher",
    question: CLARIFYING_QUESTION,
    context,
  });

  // ── Phase 3: Return partial state update with stored answer ───────────────
  return {
    findings: result.findings,
    rawSources: result.rawSources,
    userAnswers: {
      ...state.userAnswers,
      researcherClarification: userClarification as string,
    },
  };
}
