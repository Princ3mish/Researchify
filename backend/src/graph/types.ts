/**
 * Shared state shape for the LangGraph research workflow.
 *
 * Every node in the graph reads from and writes to this state object.
 * Fields that haven't been populated yet by a node are null — downstream
 * nodes should treat null as "not yet computed" and upstream nodes should
 * not produce null unless they genuinely have no output.
 */
export interface ResearchGraphState {
  /** The user-supplied research topic, set at graph entry and never mutated. */
  topic: string;

  /**
   * Structured findings extracted by the Researcher node.
   * null until the researcher has run.
   */
  findings: Array<{ point: string; sourceUrl: string }> | null;

  /**
   * Raw source list returned alongside findings.
   * null until the researcher has run.
   */
  rawSources: Array<{ title: string; url: string }> | null;

  /**
   * Trend bullets produced by the Analyst node.
   * null until the analyst has run.
   */
  trends: string[] | null;

  /**
   * Contradiction/uncertainty bullets produced by the Analyst node.
   * null until the analyst has run.
   */
  contradictions: string[] | null;

  /**
   * Final markdown report body produced by the Writer node.
   * null until the writer has run.
   */
  report: string | null;

  /**
   * When non-null, the graph is paused waiting for human input.
   * A node sets this before the graph reaches an __interrupt__ checkpoint,
   * and clears it (back to null) once the answer arrives via userAnswers.
   */
  pendingQuestion: PendingQuestion | null;

  /**
   * Accumulates all human answers keyed by the question id.
   * Persists across multiple interrupt/resume cycles within one run.
   */
  userAnswers: Record<string, string>;
}

/**
 * Describes a clarifying question that an agent node wants to ask the user
 * before it can proceed with its work.
 */
export interface PendingQuestion {
  /** Unique identifier for this question — used as the key in userAnswers. */
  id: string;

  /** Which agent node is pausing to ask this question. */
  askedBy: "researcher" | "analyst" | "writer";

  /** The question text to display to the user in the UI. */
  question: string;

  /**
   * Additional context that explains WHY the agent is asking,
   * shown alongside the question to help the user give a useful answer.
   */
  context: string;
}
