import { useState, useEffect, useCallback } from 'react';
import ReactMarkdown from 'react-markdown';
import type { Components } from 'react-markdown';
import type { InteractiveQuestion, ResearchResult, HistoryItem } from './types';
import { startInteractiveResearch, submitInteractiveAnswer, fetchHistory, fetchReportById } from './api';

interface LogEntry {
  question: InteractiveQuestion;
  answer: string;
}

type LastAttemptedAction =
  | { type: 'start'; topic: string }
  | { type: 'answer'; threadId: string; answer: string }
  | null;

// Re-use the same markdownComponents pattern from App.tsx for visual consistency
const markdownComponents: Components = {
  a: ({ href, children }) => (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      style={{ color: '#2563eb', textDecoration: 'underline', cursor: 'pointer' }}
      onMouseEnter={(e) => ((e.currentTarget as HTMLAnchorElement).style.color = '#1d4ed8')}
      onMouseLeave={(e) => ((e.currentTarget as HTMLAnchorElement).style.color = '#2563eb')}
    >
      {children}
    </a>
  ),
  ul: ({ children }) => (
    <ul style={{ paddingLeft: 24, margin: '8px 0', textAlign: 'left' }}>{children}</ul>
  ),
  ol: ({ children }) => (
    <ol style={{ paddingLeft: 24, margin: '8px 0', textAlign: 'left' }}>{children}</ol>
  ),
  li: ({ children }) => (
    <li style={{ marginBottom: 6, textAlign: 'left' }}>{children}</li>
  ),
  p: ({ children }) => (
    <p style={{ margin: '8px 0', textAlign: 'left' }}>{children}</p>
  ),
};

const AGENT_LABELS: Record<string, string> = {
  researcher: '🔍 Researcher',
  analyst: '📊 Analyst',
  writer: '✍️ Writer',
};

const TOPIC_MAX = 300;

function sanitizeFilename(topic: string): string {
  return topic
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9-]/g, '')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

export default function InteractiveResearch() {
  const [topic, setTopic] = useState('');
  const [threadId, setThreadId] = useState<string | null>(null);
  const [currentQuestion, setCurrentQuestion] = useState<InteractiveQuestion | null>(null);
  const [answer, setAnswer] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [finalResult, setFinalResult] = useState<ResearchResult | null>(null);
  const [conversationLog, setConversationLog] = useState<LogEntry[]>([]);

  // ── Elapsed-time state ────────────────────────────────────────────────────
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [lastAttemptedAction, setLastAttemptedAction] = useState<LastAttemptedAction>(null);

  // ── History state ─────────────────────────────────────────────────────────
  const [history, setHistory] = useState<HistoryItem[]>([]);

  const refreshHistory = useCallback(() => {
    fetchHistory().then(setHistory).catch(console.error);
  }, []);

  // Fetch history on mount
  useEffect(() => {
    refreshHistory();
  }, [refreshHistory]);

  // Re-fetch history after a new report is saved
  useEffect(() => {
    if (finalResult !== null) {
      refreshHistory();
    }
  }, [finalResult, refreshHistory]);

  // ── Drive the elapsed-time counter while loading ──────────────────────────
  useEffect(() => {
    if (!loading) {
      setElapsedSeconds(0);
      return;
    }
    const interval = setInterval(() => {
      setElapsedSeconds((s) => s + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [loading]);

  // ── "Agent is thinking…" message (live) ──────────────────────────────────
  const thinkingMessage =
    elapsedSeconds > 60
      ? `This is taking longer than usual (${elapsedSeconds}s) — the AI model may be under load. Still waiting...`
      : `Agent is thinking... (${elapsedSeconds}s)`;

  // ── Start a new interactive run ───────────────────────────────────────────
  const handleStart = async (overrideTopic?: string) => {
    const trimmed = (overrideTopic ?? topic).trim();
    if (!trimmed) { setError('Please enter a topic.'); return; }
    if (trimmed.length > TOPIC_MAX) {
      setError(`Topic must be under ${TOPIC_MAX} characters.`); return;
    }

    setLastAttemptedAction({ type: 'start', topic: trimmed });
    setLoading(true);
    setError(null);

    try {
      const data = await startInteractiveResearch(trimmed);
      if (data.status === 'waiting_for_input' && data.question) {
        setThreadId(data.threadId);
        setCurrentQuestion(data.question);
      } else if (data.status === 'complete' && data.result) {
        setThreadId(data.threadId);
        setFinalResult(data.result);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      setError(`Failed to start research: ${msg}`);
    } finally {
      setLoading(false);
    }
  };

  // ── Submit an answer and advance the graph ────────────────────────────────
  const handleAnswer = async (overrideThreadId?: string, overrideAnswer?: string) => {
    const effectiveAnswer = (overrideAnswer ?? answer).trim();
    const effectiveThreadId = overrideThreadId ?? threadId;
    if (!effectiveAnswer || !effectiveThreadId || !currentQuestion) return;

    setLastAttemptedAction({ type: 'answer', threadId: effectiveThreadId, answer: effectiveAnswer });
    setLoading(true);
    setError(null);

    const logEntry: LogEntry = { question: currentQuestion, answer: effectiveAnswer };
    setConversationLog((prev) => [...prev, logEntry]);
    setCurrentQuestion(null); // hide the active question card immediately — it's now in the log
    setAnswer('');

    try {
      const data = await submitInteractiveAnswer(effectiveThreadId, effectiveAnswer);
      if (data.status === 'waiting_for_input' && data.question) {
        setCurrentQuestion(data.question);
      } else if (data.status === 'complete') {
        const res = (data as unknown as { result: ResearchResult }).result ?? data.result;
        setFinalResult(res ?? null);
      }
    } catch (err: unknown) {
      // Rollback: remove the optimistic log entry and restore the question + answer
      setConversationLog((prev) => prev.slice(0, -1));
      setCurrentQuestion(logEntry.question);
      setAnswer(effectiveAnswer);
      const msg = err instanceof Error ? err.message : String(err);
      setError(`Failed to submit answer: ${msg}`);
    } finally {
      setLoading(false);
    }
  };


  // ── Retry the last attempted action ──────────────────────────────────────
  const handleRetry = () => {
    if (!lastAttemptedAction) return;
    setError(null);
    if (lastAttemptedAction.type === 'start') {
      handleStart(lastAttemptedAction.topic);
    } else {
      handleAnswer(lastAttemptedAction.threadId, lastAttemptedAction.answer);
    }
  };

  // ── History click — load a saved report directly ──────────────────────────
  const handleHistoryClick = async (id: number) => {
    try {
      const report = await fetchReportById(id);
      // Show the report in the results pane; bypass Q&A since old conversations aren't stored
      setFinalResult(report);
      setThreadId('history'); // non-null so Phase 3 renders
      setCurrentQuestion(null);
      setConversationLog([]);
      setError(null);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      setError(`Failed to load report: ${msg}`);
    }
  };

  // ── Download the current report as a .md file ─────────────────────────────
  const handleDownload = () => {
    if (!finalResult) return;
    const blob = new Blob([finalResult.report], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${sanitizeFilename(finalResult.topic)}.md`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  // ── Shared inline styles ──────────────────────────────────────────────────────
  const card: React.CSSProperties = {
    padding: '16px 20px',
    background: '#ffffff',
    border: '1px solid #cbd5e1',
    borderRadius: 8,
    marginBottom: 16,
    textAlign: 'left',
  };

  const agentBadge = (askedBy: string): React.CSSProperties => ({
    display: 'inline-block',
    padding: '3px 10px',
    borderRadius: 99,
    fontSize: 12,
    fontWeight: 700,
    marginBottom: 8,
    background: askedBy === 'researcher' ? '#1e40af' : '#6d28d9',
    color: '#ffffff',
  });

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <div style={{ display: 'flex', gap: 0, alignItems: 'flex-start', maxWidth: 1200, margin: '0 auto', padding: '0 24px', fontFamily: 'sans-serif' }}>

      {/* ── History sidebar (LEFT) ────────────────────────────────────────── */}
      {history.length > 0 && (
        <aside style={{
          width: 240, flexShrink: 0,
          borderRight: '1px solid #e2e8f0',
          paddingRight: 20,
          paddingTop: 0,
          marginRight: 28,
        }}>
          <h3 style={{ fontSize: 13, fontWeight: 700, color: '#475569', letterSpacing: '0.08em', textTransform: 'uppercase', marginTop: 0, marginBottom: 12 }}>
            📋 History
          </h3>
          <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
            {history.map((item) => (
              <li
                key={item.id}
                onClick={() => handleHistoryClick(item.id)}
                style={{
                  padding: '9px 12px',
                  marginBottom: 6,
                  background: '#f8fafc',
                  border: '1px solid #e2e8f0',
                  borderRadius: 6,
                  cursor: 'pointer',
                }}
                onMouseEnter={(e) => (e.currentTarget.style.background = '#eff6ff')}
                onMouseLeave={(e) => (e.currentTarget.style.background = '#f8fafc')}
              >
                <p style={{ margin: 0, fontWeight: 600, fontSize: 13, color: '#111827', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {item.topic}
                </p>
                <p style={{ margin: '3px 0 0', fontSize: 11, color: '#374151' }}>
                  {new Date(item.created_at).toLocaleString()}
                </p>
              </li>
            ))}
          </ul>
        </aside>
      )}

      {/* ── Main content area ─────────────────────────────────────────────── */}
      <div style={{ flex: 1, minWidth: 0 }}>

        {/* ── Error banner ─────────────────────────────────────────────────── */}
        {error && (
          <div style={{
            padding: '12px 16px', background: '#fff5f5', border: '1px solid #fc8181',
            borderRadius: 6, color: '#c53030', display: 'flex',
            justifyContent: 'space-between', alignItems: 'center',
            marginBottom: 16, gap: 12,
          }}>
            <span style={{ fontWeight: 500, fontSize: 14 }}>{error}</span>
            <div style={{ display: 'flex', gap: 8, flexShrink: 0 }}>
              {lastAttemptedAction && (
                <button
                  onClick={handleRetry}
                  style={{
                    padding: '4px 12px', fontSize: 13, fontWeight: 600,
                    background: '#c53030', color: '#fff',
                    border: 'none', borderRadius: 4, cursor: 'pointer',
                  }}
                >
                  Retry
                </button>
              )}
              <button
                onClick={() => setError(null)}
                style={{
                  padding: '4px 12px', fontSize: 13, fontWeight: 600,
                  background: 'transparent', color: '#c53030',
                  border: '1px solid #fc8181', borderRadius: 4, cursor: 'pointer',
                }}
              >
                Dismiss
              </button>
            </div>
          </div>
        )}

        {/* ── Phase 1: Topic input (not yet started) ────────────────────────── */}
        {threadId === null && (
          <div>
            <div style={{ display: 'flex', gap: 12, marginBottom: 4 }}>
              <input
                type="text"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && !loading && handleStart()}
                placeholder="Enter a research topic..."
                disabled={loading}
                style={{
                  flex: 1, padding: '10px 14px', fontSize: 16,
                  border: `1px solid ${topic.length > TOPIC_MAX ? '#fc8181' : '#ccc'}`,
                  borderRadius: 6,
                }}
              />
              <button
                onClick={() => handleStart()}
                disabled={loading || !topic.trim()}
                style={{
                  padding: '10px 24px', fontSize: 16, fontWeight: 600,
                  background: loading || !topic.trim() ? '#a0aec0' : '#7c3aed',
                  color: '#fff', border: 'none', borderRadius: 6,
                  cursor: loading || !topic.trim() ? 'not-allowed' : 'pointer',
                }}
              >
                {loading ? 'Starting…' : 'Start Research'}
              </button>
            </div>
            <p style={{ fontSize: 12, color: topic.length > TOPIC_MAX ? '#c53030' : '#52525b', textAlign: 'right', margin: '4px 0 0' }}>
              {topic.length} / {TOPIC_MAX} characters
            </p>

            {loading && (
              <p style={{
                marginTop: 14, fontSize: 14, fontStyle: 'italic',
                color: elapsedSeconds > 60 ? '#b45309' : '#374151',
              }}>
                ⏳ {thinkingMessage}
              </p>
            )}
          </div>
        )}

        {/* ── Phase 2: Q&A conversation ─────────────────────────────────────── */}
        {threadId !== null && finalResult === null && (
          <div>
            {conversationLog.length > 0 && (
              <div style={{ marginBottom: 24 }}>
                <h3 style={{ fontSize: 15, fontWeight: 700, color: '#374151', marginBottom: 12 }}>
                  Conversation so far
                </h3>
                {conversationLog.map((entry, i) => (
                  <div key={i} style={{ marginBottom: 16 }}>
                    <div style={{ ...card, borderLeft: '3px solid #7c3aed' }}>
                      <span style={agentBadge(entry.question.askedBy)}>
                        {AGENT_LABELS[entry.question.askedBy] ?? entry.question.askedBy}
                      </span>
                      <p style={{ margin: 0, fontSize: 14, color: '#1a1a1a', whiteSpace: 'pre-wrap' }}>
                        {entry.question.question}
                      </p>
                      {entry.question.context && (
                        <p style={{ margin: '6px 0 0', fontSize: 12, color: '#374151', fontStyle: 'italic' }}>
                          {entry.question.context}
                        </p>
                      )}
                    </div>
                    <div style={{ ...card, background: '#f0fdf4', border: '1px solid #bbf7d0', borderLeft: '3px solid #16a34a', marginTop: -8 }}>
                      <span style={{ fontSize: 12, fontWeight: 700, color: '#166534', display: 'block', marginBottom: 4 }}>
                        👤 You
                      </span>
                      <p style={{ margin: 0, fontSize: 14, color: '#1a1a1a' }}>{entry.answer}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {currentQuestion && (
              <div>
                <div style={{ ...card, borderLeft: '3px solid #7c3aed', marginBottom: 12 }}>
                  <span style={agentBadge(currentQuestion.askedBy)}>
                    {AGENT_LABELS[currentQuestion.askedBy] ?? currentQuestion.askedBy} is asking…
                  </span>
                  <p style={{ margin: 0, fontSize: 15, color: '#1a1a1a', fontWeight: 500, whiteSpace: 'pre-wrap', lineHeight: 1.6 }}>
                    {currentQuestion.question}
                  </p>
                  {currentQuestion.context && (
                    <p style={{ margin: '8px 0 0', fontSize: 13, color: '#374151', fontStyle: 'italic' }}>
                      {currentQuestion.context}
                    </p>
                  )}
                </div>

                <textarea
                  value={answer}
                  onChange={(e) => setAnswer(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey && !loading) {
                      e.preventDefault();
                      handleAnswer();
                    }
                  }}
                  placeholder="Type your answer… (Enter to submit, Shift+Enter for new line)"
                  disabled={loading}
                  rows={3}
                  style={{
                    width: '100%', boxSizing: 'border-box',
                    padding: '10px 14px', fontSize: 14,
                    border: '1px solid #ccc', borderRadius: 6,
                    fontFamily: 'sans-serif', resize: 'vertical', marginBottom: 10,
                  }}
                />
                <button
                  onClick={() => handleAnswer()}
                  disabled={loading || !answer.trim()}
                  style={{
                    padding: '10px 28px', fontSize: 15, fontWeight: 600,
                    background: loading || !answer.trim() ? '#a0aec0' : '#7c3aed',
                    color: '#fff', border: 'none', borderRadius: 6,
                    cursor: loading || !answer.trim() ? 'not-allowed' : 'pointer',
                  }}
                >
                  {loading ? 'Agent is thinking…' : 'Submit Answer'}
                </button>

                {loading && (
                  <p style={{
                    marginTop: 12, fontSize: 14, fontStyle: 'italic',
                    color: elapsedSeconds > 60 ? '#b45309' : '#374151',
                  }}>
                    ⏳ {thinkingMessage}
                  </p>
                )}
              </div>
            )}
          </div>
        )}

        {/* ── Phase 3: Final result ─────────────────────────────────────────── */}
        {finalResult !== null && (
          <div>
            {/* Conversation log above the report (only for live runs, not history loads) */}
            {conversationLog.length > 0 && (
              <div style={{ marginBottom: 32 }}>
                <h3 style={{ fontSize: 15, fontWeight: 700, color: '#374151', marginBottom: 12 }}>
                  Research conversation
                </h3>
                {conversationLog.map((entry, i) => (
                  <div key={i} style={{ marginBottom: 16 }}>
                    <div style={{ ...card, borderLeft: '3px solid #7c3aed' }}>
                      <span style={agentBadge(entry.question.askedBy)}>
                        {AGENT_LABELS[entry.question.askedBy] ?? entry.question.askedBy}
                      </span>
                      <p style={{ margin: 0, fontSize: 14, color: '#1a1a1a', whiteSpace: 'pre-wrap' }}>
                        {entry.question.question}
                      </p>
                      {entry.question.context && (
                        <p style={{ margin: '6px 0 0', fontSize: 12, color: '#374151', fontStyle: 'italic' }}>
                          {entry.question.context}
                        </p>
                      )}
                    </div>
                    <div style={{ ...card, background: '#f0fdf4', border: '1px solid #bbf7d0', borderLeft: '3px solid #16a34a', marginTop: -8 }}>
                      <span style={{ fontSize: 12, fontWeight: 700, color: '#166534', display: 'block', marginBottom: 4 }}>
                        👤 You
                      </span>
                      <p style={{ margin: 0, fontSize: 14, color: '#1a1a1a' }}>{entry.answer}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <hr style={{ border: 'none', borderTop: '1px solid #e2e8f0', marginBottom: 20 }} />

            {/* Download button */}
            <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 20 }}>
              <button
                onClick={handleDownload}
                style={{
                  padding: '8px 20px', fontSize: 14, fontWeight: 600,
                  background: '#10b981', color: '#fff',
                  border: 'none', borderRadius: 6, cursor: 'pointer',
                }}
              >
                ⬇ Download Report (.md)
              </button>
            </div>

            {/* Trends */}
            <h2 style={{ fontSize: 20, fontWeight: 700, marginBottom: 8, textAlign: 'left', color: '#1a1a1a' }}>
              Trends
            </h2>
            <ul style={{ paddingLeft: 24, marginBottom: 24, textAlign: 'left' }}>
              {finalResult.trends.map((t, i) => (
                <li key={i} style={{ marginBottom: 6, textAlign: 'left', color: '#1a1a1a' }}>{t}</li>
              ))}
            </ul>

            {/* Contradictions */}
            {finalResult.contradictions.length > 0 && (
              <>
                <h2 style={{ fontSize: 20, fontWeight: 700, marginBottom: 8, textAlign: 'left', color: '#1a1a1a' }}>
                  Contradictions
                </h2>
                <ul style={{ paddingLeft: 24, marginBottom: 24, textAlign: 'left' }}>
                  {finalResult.contradictions.map((c, i) => (
                    <li key={i} style={{ marginBottom: 6, textAlign: 'left', color: '#1a1a1a' }}>{c}</li>
                  ))}
                </ul>
              </>
            )}

            {/* Report (markdown) */}
            <div style={{
              padding: '20px 24px', background: '#f8fafc',
              border: '1px solid #e2e8f0', borderRadius: 8,
              marginBottom: 24, lineHeight: 1.7,
              color: '#1a1a1a', userSelect: 'text', textAlign: 'left',
            }}>
              <ReactMarkdown components={markdownComponents}>{finalResult.report}</ReactMarkdown>
            </div>

            {/* Sources */}
            <h2 style={{ fontSize: 20, fontWeight: 700, marginBottom: 8, textAlign: 'left', color: '#1a1a1a' }}>
              Sources
            </h2>
            <ul style={{ paddingLeft: 24, textAlign: 'left' }}>
              {finalResult.sources.map((s, i) => (
                <li key={i} style={{ marginBottom: 6, textAlign: 'left' }}>
                  <a
                    href={s.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{ color: '#2563eb', textDecoration: 'underline', cursor: 'pointer' }}
                    onMouseEnter={(e) => ((e.currentTarget as HTMLAnchorElement).style.color = '#1d4ed8')}
                    onMouseLeave={(e) => ((e.currentTarget as HTMLAnchorElement).style.color = '#2563eb')}
                  >
                    {s.title}
                  </a>
                </li>
              ))}
            </ul>

            {/* Reset for another run */}
            <button
              onClick={() => {
                setTopic('');
                setThreadId(null);
                setCurrentQuestion(null);
                setAnswer('');
                setFinalResult(null);
                setConversationLog([]);
                setError(null);
                setLastAttemptedAction(null);
              }}
              style={{
                marginTop: 32, padding: '10px 24px', fontSize: 14, fontWeight: 600,
                background: 'transparent', color: '#7c3aed',
                border: '2px solid #7c3aed', borderRadius: 6, cursor: 'pointer',
              }}
            >
              ← Start a New Interactive Run
            </button>
          </div>
        )}
      </div>

    </div>
  );
}
