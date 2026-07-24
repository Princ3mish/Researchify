import { Annotation, END, MemorySaver, START, StateGraph } from "@langchain/langgraph";
import { ResearchGraphState } from "./types";
import { researcherNode } from "./nodes/researcherNode";
import { analystNode } from "./nodes/analystNode";
import { writerNode } from "./nodes/writerNode";

// ── State schema ────────────────────────────────────────────────────────────
//
// Each field uses a simple overwrite reducer: if the incoming update supplies
// a non-undefined value, use it; otherwise keep the existing value.
//
// For `userAnswers` we merge rather than replace, so answers accumulate
// across all interrupt/resume cycles (researcher + analyst).

const overwrite = <T>(existing: T, incoming: T): T =>
  incoming !== undefined ? incoming : existing;

const ResearchStateAnnotation = Annotation.Root({
  topic: Annotation<ResearchGraphState["topic"]>({
    reducer: overwrite,
    default: () => "",
  }),
  findings: Annotation<ResearchGraphState["findings"]>({
    reducer: overwrite,
    default: () => null,
  }),
  rawSources: Annotation<ResearchGraphState["rawSources"]>({
    reducer: overwrite,
    default: () => null,
  }),
  trends: Annotation<ResearchGraphState["trends"]>({
    reducer: overwrite,
    default: () => null,
  }),
  contradictions: Annotation<ResearchGraphState["contradictions"]>({
    reducer: overwrite,
    default: () => null,
  }),
  report: Annotation<ResearchGraphState["report"]>({
    reducer: overwrite,
    default: () => null,
  }),
  pendingQuestion: Annotation<ResearchGraphState["pendingQuestion"]>({
    reducer: overwrite,
    default: () => null,
  }),
  userAnswers: Annotation<ResearchGraphState["userAnswers"]>({
    // Merge incoming answers into existing record (accumulate across interrupts)
    reducer: (existing, incoming) =>
      incoming !== undefined ? { ...existing, ...incoming } : existing,
    default: () => ({}),
  }),
});

// ── Checkpointer ────────────────────────────────────────────────────────────
//
// MemorySaver stores graph checkpoints in-process, enabling interrupt()
// pause/resume via Command({ resume }) with a stable thread_id.

const checkpointer = new MemorySaver();

// ── Graph definition ─────────────────────────────────────────────────────────

const workflow = new StateGraph(ResearchStateAnnotation)
  // Nodes
  .addNode("researcher", researcherNode)  // interrupt #1 — clarifying focus
  .addNode("analyst", analystNode)        // interrupt #2 — confirm analysis
  .addNode("writer", writerNode)          // terminal — no interrupt
  // Linear chain: START → researcher → analyst → writer → END
  .addEdge(START, "researcher")
  .addEdge("researcher", "analyst")
  .addEdge("analyst", "writer")
  .addEdge("writer", END);

/**
 * Compiled LangGraph instance with MemorySaver checkpointer.
 *
 * Graph shape:
 *   START → researcher (interrupt) → analyst (interrupt) → writer → END
 *
 * Callers MUST pass a config with a unique thread_id per research run:
 *   researchGraph.invoke(initialState, { configurable: { thread_id: "..." } })
 *
 * The two-interrupt flow:
 *   1. First invoke  → returns with __interrupt__ from researcher
 *   2. Second invoke → Command({ resume: answer }) → returns with __interrupt__ from analyst
 *   3. Third invoke  → Command({ resume: answer }) → returns final state with report
 */
export const researchGraph = workflow.compile({ checkpointer });
