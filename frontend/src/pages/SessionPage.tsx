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

const card: React.CSSProperties = {
  padding: '16px 20px',
  background: '#ffffff',
  border: '1px solid #cbd5e1',
  borderRadius: 8,
  marginBottom: 16,
  textAlign: 'left',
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

  const thinkingMessage =
    elapsedSeconds > 60
      ? `This is taking longer than usual (${elapsedSeconds}s) — still waiting...`
      : `Agent is thinking... (${elapsedSeconds}s)`;

  // Guard: if navigated here directly without state, show fallback
  if (!state) {
    return (
      <div style={{ maxWidth: 600, margin: '80px auto', padding: '0 24px', textAlign: 'center' }}>
        <p style={{ fontSize: 18, color: '#374151', marginBottom: 20 }}>
          Session not found — please start a new research from the home page.
        </p>
        <Link
          to="/"
          style={{
            display: 'inline-block', padding: '10px 24px', fontSize: 15, fontWeight: 600,
            background: 'linear-gradient(135deg,#7c3aed,#5b21b6)', color: '#fff',
            borderRadius: 8, textDecoration: 'none',
          }}
        >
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
    setCurrentQuestion(null); // hide active question — it's now in the log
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
          // Fallback: navigate with inline result in state
          navigate(`/report/_inline`, { state: { inlineResult: res } });
        }
      }
    } catch (err: unknown) {
      // Rollback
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
    <div style={{ maxWidth: 1400, margin: '0 auto', padding: '0 32px' }}>
      {/* Topic banner */}
      <div style={{
        padding: '14px 20px', background: '#f5f3ff', border: '1px solid #ddd6fe',
        borderRadius: 8, marginBottom: 24,
      }}>
        <p style={{ margin: 0, fontSize: 13, color: '#6d28d9', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.07em', marginBottom: 4 }}>
          Researching
        </p>
        <p style={{ margin: 0, fontSize: 16, color: '#1a1a1a', fontWeight: 600 }}>
          {state.topic}
        </p>
      </div>

      {/* Error banner */}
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

      {/* Conversation log */}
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

      {/* Current question */}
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
            rows={3}
            style={{
              width: '100%', boxSizing: 'border-box',
              padding: '10px 14px', fontSize: 14,
              border: '1px solid #ccc', borderRadius: 6,
              fontFamily: 'sans-serif', resize: 'vertical', marginBottom: 10,
            }}
          />
          <button
            id="submit-answer-btn"
            onClick={() => handleAnswer()}
            disabled={loading || !answer.trim()}
            style={{
              padding: '10px 28px', fontSize: 15, fontWeight: 600,
              background: loading || !answer.trim() ? '#a0aec0' : 'linear-gradient(135deg,#7c3aed,#5b21b6)',
              color: '#fff', border: 'none', borderRadius: 6,
              cursor: loading || !answer.trim() ? 'not-allowed' : 'pointer',
            }}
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
