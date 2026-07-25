import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import type { HistoryItem } from '../types';
import { startInteractiveResearch, fetchHistory } from '../api';

import AgentThinking from '../components/AgentThinking';
import TrendingFeed from '../components/TrendingFeed';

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
    <div style={{ display: 'flex', gap: 32, alignItems: 'flex-start', maxWidth: 1600, margin: '0 auto', padding: '0 32px' }}>

      {/* ── History sidebar (LEFT) ────────────────────────────────────────── */}
      {history.length > 0 && (
        <aside style={{
          width: 260, flexShrink: 0,
        }}>
          <h3 style={{
            fontSize: 12,
            fontWeight: 800,
            color: 'var(--color-text-secondary)',
            letterSpacing: '0.08em',
            textTransform: 'uppercase',
            marginTop: 0,
            marginBottom: 16
          }}>
            📋 Recent History
          </h3>
          <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: 10 }}>
            {history.map((item) => (
              <li
                key={item.id}
                onClick={() => navigate(`/report/${item.id}`)}
                className="minimal-card"
                style={{
                  padding: '12px 16px',
                  cursor: 'pointer',
                }}
              >
                <p style={{ margin: 0, fontWeight: 700, fontSize: 13, color: 'var(--color-text-primary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {item.topic}
                </p>
                <p style={{ margin: '4px 0 0', fontSize: 11, color: 'var(--color-text-secondary)' }}>
                  {new Date(item.created_at).toLocaleDateString()}
                </p>
              </li>
            ))}
          </ul>
        </aside>
      )}

      {/* ── Main content (CENTER) ────────────────────────────────────────── */}
      <div style={{ flex: 1, minWidth: 0 }}>
        {/* Hero */}
        <div style={{ marginBottom: 36 }}>
          <h1 style={{
            fontSize: 48,
            fontWeight: 800,
            color: 'var(--color-text-primary)',
            marginBottom: 12,
            letterSpacing: '-1.2px',
            lineHeight: 1.1
          }}>
            Agentic Research System
          </h1>
          <p style={{ fontSize: 17, color: 'var(--color-text-secondary)', marginBottom: 0, lineHeight: 1.5 }}>
            Agents pause to ask clarifying questions — your answers guide the research.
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
            <button
              onClick={() => setError(null)}
              style={{
                padding: '4px 12px', fontSize: 13, fontWeight: 600,
                background: 'transparent', color: '#c53030',
                border: '1px solid #fc8181', borderRadius: 6, cursor: 'pointer',
              }}
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Topic input */}
        <div className="minimal-card" style={{ padding: 24, marginBottom: 28 }}>
          <div style={{ display: 'flex', gap: 14, marginBottom: 8, alignItems: 'center' }}>
            <input
              id="topic-input"
              type="text"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && !loading && handleStart()}
              placeholder="Enter a research topic…"
              disabled={loading}
              style={{
                flex: 1,
                padding: '14px 18px',
                fontSize: 16,
                fontWeight: 500,
                color: 'var(--color-text-primary)',
                background: '#ffffff',
                border: `1.5px solid ${topic.length > TOPIC_MAX ? '#fc8181' : 'var(--color-border)'}`,
                borderRadius: 'var(--radius-md)',
                outline: 'none',
                transition: 'border-color 0.15s ease',
              }}
            />
            <button
              id="start-research-btn"
              onClick={handleStart}
              disabled={loading || !topic.trim()}
              className="comic-button"
              style={{ whiteSpace: 'nowrap', flexShrink: 0 }}
            >
              {loading ? 'Starting…' : '🚀 Start Research'}
            </button>
          </div>
          <p style={{ fontSize: 12, color: topic.length > TOPIC_MAX ? '#c53030' : 'var(--color-text-secondary)', textAlign: 'right', margin: 0 }}>
            {topic.length} / {TOPIC_MAX} characters
          </p>

          {loading && (
            <AgentThinking answeredCount={0} elapsedSeconds={elapsedSeconds} />
          )}
        </div>

        {/* Quick-start suggestions */}
        {!loading && !topic && (
          <div>
            <p style={{ fontSize: 12, color: 'var(--color-text-secondary)', marginBottom: 12, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.07em' }}>
              Suggested Research Topics
            </p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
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
                    padding: '8px 16px',
                    fontSize: 13,
                    fontWeight: 600,
                    color: 'var(--color-text-primary)',
                    background: '#ffffff',
                    border: '1.5px solid var(--color-border)',
                    borderRadius: 100,
                    cursor: 'pointer',
                    transition: 'all 0.15s ease',
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.borderColor = '#0A0A0A';
                    e.currentTarget.style.background = '#f4f4f5';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.borderColor = 'var(--color-border)';
                    e.currentTarget.style.background = '#ffffff';
                  }}
                >
                  {suggestion}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* ── Trending Feed sidebar (RIGHT) ─────────────────────────────────── */}
      <aside style={{ width: 350, flexShrink: 0 }}>
        <TrendingFeed />
      </aside>

    </div>
  );
}
