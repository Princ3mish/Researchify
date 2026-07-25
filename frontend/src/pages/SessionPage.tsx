import { useState, useEffect } from 'react';
import { useParams, useLocation, useNavigate, Link } from 'react-router-dom';
import type { InteractiveQuestion, ResearchResult } from '../types';
import { submitInteractiveAnswer } from '../api';
import AgentThinking from '../components/AgentThinking';

interface LogEntry {
  question: InteractiveQuestion;
  answer: string;
}

type LastAttemptedAction =
  | { type: 'answer'; threadId: string; answer: string }
  | null;

const AGENT_LABELS: Record<string, string> = {
  researcher: '🔍 Researcher',
  analyst: '📊 Analyst',
  writer: '✍️ Writer',
};

export default function SessionPage() {
  const { threadId } = useParams<{ threadId: string }>();
  const location = useLocation();
  const navigate = useNavigate();

  // State passed from HomePage via navigate(state)
  const state = location.state as { question: InteractiveQuestion; topic: string } | null;

  const [currentQuestion, setCurrentQuestion] = useState<InteractiveQuestion | null>(
    state?.question ?? null
  );
  const [answer, setAnswer] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [conversationLog, setConversationLog] = useState<LogEntry[]>([]);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [lastAttemptedAction, setLastAttemptedAction] = useState<LastAttemptedAction>(null);

  // Elapsed-time counter while loading
  useEffect(() => {
    if (!loading) { setElapsedSeconds(0); return; }
    const interval = setInterval(() => setElapsedSeconds((s) => s + 1), 1000);
    return () => clearInterval(interval);
  }, [loading]);

  // Guard: if navigated here directly without state, show fallback
  if (!state) {
    return (
      <div className="minimal-card" style={{ maxWidth: 600, margin: '60px auto', textAlign: 'center' }}>
        <p style={{ fontSize: 18, color: 'var(--color-text-primary)', marginBottom: 24, fontWeight: 600 }}>
          Session not found — please start a new research from the home page.
        </p>
        <Link to="/" className="comic-button">
          ← Back to Home
        </Link>
      </div>
    );
  }

  const handleAnswer = async (overrideAnswer?: string) => {
    const effectiveAnswer = (overrideAnswer ?? answer).trim();
    if (!effectiveAnswer || !threadId || !currentQuestion) return;

    setLastAttemptedAction({ type: 'answer', threadId, answer: effectiveAnswer });
    setLoading(true);
    setError(null);

    const logEntry: LogEntry = { question: currentQuestion, answer: effectiveAnswer };
    setConversationLog((prev) => [...prev, logEntry]);
    setCurrentQuestion(null);
    setAnswer('');

    try {
      const data = await submitInteractiveAnswer(threadId, effectiveAnswer);
      if (data.status === 'waiting_for_input' && data.question) {
        setCurrentQuestion(data.question);
      } else if (data.status === 'complete') {
        const res = (data as unknown as { result: ResearchResult }).result ?? data.result;
        if (res?.id) {
          navigate(`/report/${res.id}`);
        } else {
          navigate(`/report/_inline`, { state: { inlineResult: res } });
        }
      }
    } catch (err: unknown) {
      setConversationLog((prev) => prev.slice(0, -1));
      setCurrentQuestion(logEntry.question);
      setAnswer(effectiveAnswer);
      const msg = err instanceof Error ? err.message : String(err);
      setError(`Failed to submit answer: ${msg}`);
    } finally {
      setLoading(false);
    }
  };

  const handleRetry = () => {
    if (!lastAttemptedAction) return;
    setError(null);
    handleAnswer(lastAttemptedAction.answer);
  };

  return (
    <div style={{ maxWidth: 1200, margin: '0 auto', padding: '0 32px' }}>
      {/* Topic banner */}
      <div className="minimal-card" style={{ padding: '16px 20px', marginBottom: 28 }}>
        <p style={{ margin: 0, fontSize: 11, color: 'var(--color-text-secondary)', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 4 }}>
          Researching Topic
        </p>
        <p style={{ margin: 0, fontSize: 18, color: 'var(--color-text-primary)', fontWeight: 800 }}>
          {state.topic}
        </p>
      </div>

      {/* Error banner */}
      {error && (
        <div style={{
          padding: '14px 18px', background: '#fff5f5', border: '1.5px solid #fc8181',
          borderRadius: 'var(--radius-md)', color: '#c53030', display: 'flex',
          justifyContent: 'space-between', alignItems: 'center',
          marginBottom: 20, gap: 12,
        }}>
          <span style={{ fontWeight: 600, fontSize: 14 }}>{error}</span>
          <div style={{ display: 'flex', gap: 8, flexShrink: 0 }}>
            {lastAttemptedAction && (
              <button onClick={handleRetry} className="comic-button" style={{ padding: '6px 16px', fontSize: 13 }}>
                Retry
              </button>
            )}
            <button
              onClick={() => setError(null)}
              style={{
                padding: '6px 14px', fontSize: 13, fontWeight: 600,
                background: 'transparent', color: '#c53030',
                border: '1px solid #fc8181', borderRadius: 6, cursor: 'pointer',
              }}
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* Conversation log */}
      {conversationLog.length > 0 && (
        <div style={{ marginBottom: 28 }}>
          <h3 style={{ fontSize: 14, fontWeight: 800, color: 'var(--color-text-secondary)', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 14 }}>
            Conversation Log
          </h3>
          {conversationLog.map((entry, i) => (
            <div key={i} style={{ marginBottom: 20 }}>
              <div className="minimal-card" style={{ borderLeft: '4px solid var(--color-text-primary)', marginBottom: 12 }}>
                <span className="minimal-badge" style={{ marginBottom: 10 }}>
                  {AGENT_LABELS[entry.question.askedBy] ?? entry.question.askedBy}
                </span>
                <p style={{ margin: 0, fontSize: 15, color: 'var(--color-text-primary)', fontWeight: 500, whiteSpace: 'pre-wrap' }}>
                  {entry.question.question}
                </p>
                {entry.question.context && (
                  <p style={{ margin: '8px 0 0', fontSize: 13, color: 'var(--color-text-secondary)', fontStyle: 'italic' }}>
                    {entry.question.context}
                  </p>
                )}
              </div>
              <div className="minimal-card" style={{ background: '#f4f4f5', borderLeft: '4px solid #16a34a' }}>
                <span style={{ fontSize: 11, fontWeight: 800, color: '#166534', display: 'block', marginBottom: 6, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  👤 Your Answer
                </span>
                <p style={{ margin: 0, fontSize: 15, color: 'var(--color-text-primary)' }}>{entry.answer}</p>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Current question */}
      {currentQuestion && (
        <div className="minimal-card" style={{ padding: 28 }}>
          <div style={{ marginBottom: 20 }}>
            <span className="minimal-badge" style={{ marginBottom: 12 }}>
              {AGENT_LABELS[currentQuestion.askedBy] ?? currentQuestion.askedBy} is asking…
            </span>
            <p style={{ margin: 0, fontSize: 17, color: 'var(--color-text-primary)', fontWeight: 700, whiteSpace: 'pre-wrap', lineHeight: 1.5 }}>
              {currentQuestion.question}
            </p>
            {currentQuestion.context && (
              <p style={{ margin: '10px 0 0', fontSize: 14, color: 'var(--color-text-secondary)', fontStyle: 'italic' }}>
                {currentQuestion.context}
              </p>
            )}
          </div>

          <textarea
            id="answer-input"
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
            rows={4}
            style={{
              width: '100%', boxSizing: 'border-box',
              padding: '14px 18px', fontSize: 15,
              fontWeight: 500,
              color: 'var(--color-text-primary)',
              background: '#ffffff',
              border: '1.5px solid var(--color-border)',
              borderRadius: 'var(--radius-md)',
              fontFamily: 'var(--font-family)',
              resize: 'vertical',
              marginBottom: 16,
              outline: 'none',
            }}
          />
          <button
            id="submit-answer-btn"
            onClick={() => handleAnswer()}
            disabled={loading || !answer.trim()}
            className="comic-button"
          >
            {loading ? 'Agent is thinking…' : 'Submit Answer'}
          </button>

          {loading && (
            <AgentThinking answeredCount={conversationLog.length} elapsedSeconds={elapsedSeconds} />
          )}
        </div>
      )}

      {/* Waiting state (between answer submit and next question) */}
      {!currentQuestion && loading && (
        <AgentThinking answeredCount={conversationLog.length} elapsedSeconds={elapsedSeconds} />
      )}
    </div>
  );
}
