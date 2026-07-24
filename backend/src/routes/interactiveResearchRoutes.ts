import { Router, Request, Response } from "express";
import { Command } from "@langchain/langgraph";
import { researchGraph } from "../graph/graph";
import { saveReport } from "../db/reportsRepository";

// LangGraph adds __interrupt__ to the invoke() return at runtime when a node
// pauses, but it's not reflected in the compiled StateType. This helper type
// lets us access it without silencing the compiler entirely.
type GraphResult = Awaited<ReturnType<typeof researchGraph.invoke>> & {
  __interrupt__?: Array<{ value: Record<string, unknown> }>;
};

const router = Router();

const TOPIC_MAX = 300;

// ── POST /api/agents/interactive/start ────────────────────────────────────────
//
// Kick off a new interactive research run. The graph will run the Researcher
// node and then pause at its interrupt() checkpoint, returning a question for
// the user. The client must save the threadId and submit answers via /answer.

router.post("/interactive/start", async (req: Request, res: Response) => {
  try {
    const rawTopic = req.body?.topic;

    // Validate topic
    if (!rawTopic || typeof rawTopic !== "string") {
      res.status(400).json({ error: "topic is required and must be a string" });
      return;
    }
    const topic = rawTopic.trim();
    if (!topic) {
      res.status(400).json({ error: "topic cannot be empty" });
      return;
    }
    if (topic.length > TOPIC_MAX) {
      res.status(400).json({
        error: `topic must be under ${TOPIC_MAX} characters (got ${topic.length})`,
      });
      return;
    }

    // Generate a stable unique thread id for this run
    const threadId = `thread-${Date.now()}-${Math.random()
      .toString(36)
      .slice(2, 9)}`;

    const config = { configurable: { thread_id: threadId } };

    const timeoutPromise = new Promise<never>((_, reject) =>
      setTimeout(
        () => reject(new Error("The AI model took too long to respond. Please try again.")),
        90000
      )
    );

    const result = (await Promise.race([
      researchGraph.invoke(
        {
          topic,
          findings: null,
          rawSources: null,
          trends: null,
          contradictions: null,
          report: null,
          pendingQuestion: null,
          userAnswers: {},
        },
        config
      ),
      timeoutPromise,
    ])) as GraphResult;

    // Graph paused at an interrupt checkpoint — surface the question
    const interrupts = result.__interrupt__ ?? [];
    if (interrupts.length > 0) {
      res.status(200).json({
        threadId,
        status: "waiting_for_input",
        question: interrupts[0].value,
      });
      return;
    }

    // Defensive: graph completed without interrupting (unlikely on first call)
    res.status(200).json({ threadId, status: "complete", result });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    console.error("[Interactive /start Error]", message);
    if (message === "The AI model took too long to respond. Please try again.") {
      res.status(504).json({ error: "The AI model took too long to respond. Please try again in a moment." });
    } else {
      res.status(500).json({ error: `Research start failed: ${message}` });
    }
  }
});

// ── POST /api/agents/interactive/:threadId/answer ─────────────────────────────
//
// Resume a paused run by supplying the user's answer. Returns either another
// question (if the graph hits a second interrupt) or the final completed report.

router.post(
  "/interactive/:threadId/answer",
  async (req: Request, res: Response) => {
    try {
      const { threadId } = req.params;
      const rawAnswer = req.body?.answer;

      // Validate answer
      if (!rawAnswer || typeof rawAnswer !== "string" || !rawAnswer.trim()) {
        res
          .status(400)
          .json({ error: "answer is required and must be a non-empty string" });
        return;
      }
      const answer = rawAnswer.trim();

      const config = { configurable: { thread_id: threadId } };

      // Resume the graph with the user's answer
      const answerTimeoutPromise = new Promise<never>((_, reject) =>
        setTimeout(
          () => reject(new Error("The AI model took too long to respond. Please try again.")),
          90000
        )
      );

      const result = (await Promise.race([
        researchGraph.invoke(new Command({ resume: answer }), config),
        answerTimeoutPromise,
      ])) as GraphResult;

      // Graph hit another interrupt — surface the next question
      const interrupts = result.__interrupt__ ?? [];
      if (interrupts.length > 0) {
        res.status(200).json({
          threadId,
          status: "waiting_for_input",
          question: interrupts[0].value,
        });
        return;
      }

      // Graph completed — persist to Supabase (non-blocking failure)
      try {
        await saveReport({
          topic: result.topic,
          report: result.report ?? "",
          trends: result.trends ?? [],
          contradictions: result.contradictions ?? [],
          sources: result.rawSources ?? [], // rawSources matches { title, url }[]
        });
      } catch (dbErr: unknown) {
        const dbMsg = dbErr instanceof Error ? dbErr.message : String(dbErr);
        console.warn("[Interactive /answer] Report save failed (non-fatal):", dbMsg);
      }

      // Return the completed research result in the same shape as the existing
      // non-interactive endpoint so the frontend can reuse the same display logic
      res.status(200).json({
        threadId,
        status: "complete",
        result: {
          topic: result.topic,
          report: result.report,
          trends: result.trends,
          contradictions: result.contradictions,
          sources: result.rawSources,
        },
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      console.error("[Interactive /answer Error]", message);
      if (message === "The AI model took too long to respond. Please try again.") {
        res.status(504).json({ error: "The AI model took too long to respond. Please try again in a moment." });
      } else {
        res.status(500).json({ error: `Research resume failed: ${message}` });
      }
    }
  }
);

export default router;
