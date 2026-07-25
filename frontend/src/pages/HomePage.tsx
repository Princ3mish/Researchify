import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import type { HistoryItem } from '../types';
import { startInteractiveResearch, fetchHistory } from '../api';

import AgentThinking from '../components/AgentThinking';

const TOPIC_MAX = 300;


export default function HomePage() {
  const navigate = useNavigate();

  const [topic, setTopic] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [history, setHistory] = useState<HistoryItem[]>([]);

  const refreshHistory = useCallback(() => {
    fetchHistory().then(setHistory).catch(console.error);
  }, []);

  useEffect(() => {
    refreshHistory();
  }, [refreshHistory]);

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

  const handleStart = async () => {
    const trimmed = topic.trim();
    if (!trimmed) { setError('Please enter a topic.'); return; }
    if (trimmed.length > TOPIC_MAX) {
      setError(`Topic must be under ${TOPIC_MAX} characters.`); return;
    }

    setLoading(true);
    setError(null);

    try {
      const data = await startInteractiveResearch(trimmed);
      if (data.status === 'waiting_for_input' && data.question) {
        navigate(`/session/${data.threadId}`, {
          state: { question: data.question, topic: trimmed },
        });
      } else if (data.status === 'complete' && data.result?.id) {
        navigate(`/report/${data.result.id}`);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      setError(`Failed to start research: ${msg}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ display: 'flex', gap: 0, alignItems: 'flex-start', maxWidth: 1200, margin: '0 auto', padding: '0 24px' }}>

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
                onClick={() => navigate(`/report/${item.id}`)}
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

      {/* ── Main content ─────────────────────────────────────────────────── */}
      <div style={{ flex: 1, minWidth: 0 }}>
        {/* Hero */}
        <div style={{ marginBottom: 32 }}>
          <h1 style={{ fontSize: 32, fontWeight: 800, color: '#1a1a1a', marginBottom: 8, letterSpacing: '-0.5px' }}>
            Agentic Research System
          </h1>
          <p style={{ fontSize: 15, color: '#64748b', marginBottom: 0 }}>
            Agents pause to ask clarifying questions — your answers guide the research.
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
        )}

        {/* Topic input */}
        <div>
          <div style={{ display: 'flex', gap: 12, marginBottom: 4 }}>
            <input
              id="topic-input"
              type="text"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && !loading && handleStart()}
              placeholder="Enter a research topic…"
              disabled={loading}
              style={{
                flex: 1, padding: '12px 16px', fontSize: 16,
                border: `1px solid ${topic.length > TOPIC_MAX ? '#fc8181' : '#cbd5e1'}`,
                borderRadius: 8, outline: 'none',
                boxShadow: '0 1px 3px rgba(0,0,0,0.06)',
              }}
            />
            <button
              id="start-research-btn"
              onClick={handleStart}
              disabled={loading || !topic.trim()}
              style={{
                padding: '12px 28px', fontSize: 15, fontWeight: 700,
                background: loading || !topic.trim() ? '#a0aec0' : 'linear-gradient(135deg,#7c3aed,#5b21b6)',
                color: '#fff', border: 'none', borderRadius: 8,
                cursor: loading || !topic.trim() ? 'not-allowed' : 'pointer',
                boxShadow: loading || !topic.trim() ? 'none' : '0 4px 14px rgba(124,58,237,0.35)',
                transition: 'all 0.2s',
                whiteSpace: 'nowrap',
              }}
            >
              {loading ? 'Starting…' : '🚀 Start Research'}
            </button>
          </div>
          <p style={{ fontSize: 12, color: topic.length > TOPIC_MAX ? '#c53030' : '#52525b', textAlign: 'right', margin: '4px 0 0' }}>
            {topic.length} / {TOPIC_MAX} characters
          </p>

          {loading && (
            <AgentThinking answeredCount={0} elapsedSeconds={elapsedSeconds} />
          )}
        </div>

        {/* Quick-start suggestions */}
        {!loading && !topic && (
          <div style={{ marginTop: 32 }}>
            <p style={{ fontSize: 13, color: '#94a3b8', marginBottom: 12, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.07em' }}>
              Try a topic:
            </p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {[
                'The future of quantum computing',
                'CRISPR gene editing in medicine',
                'Large language model alignment',
                'Climate change mitigation strategies',
                'Neuroplasticity and learning',
              ].map((suggestion) => (
                <button
                  key={suggestion}
                  onClick={() => setTopic(suggestion)}
                  style={{
                    padding: '7px 14px', fontSize: 13,
                    background: '#f1f5f9', border: '1px solid #e2e8f0',
                    borderRadius: 20, cursor: 'pointer', color: '#334155',
                    transition: 'all 0.15s',
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.background = '#ede9fe';
                    e.currentTarget.style.borderColor = '#a78bfa';
                    e.currentTarget.style.color = '#5b21b6';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = '#f1f5f9';
                    e.currentTarget.style.borderColor = '#e2e8f0';
                    e.currentTarget.style.color = '#334155';
                  }}
                >
                  {suggestion}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
