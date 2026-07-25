import { useState, useEffect, useCallback } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import type { HistoryItem } from '../types';
import { fetchHistory } from '../api';

export default function HistoryPage() {
  const navigate = useNavigate();
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    setLoading(true);
    fetchHistory()
      .then((data) => {
        setHistory(data);
        setLoading(false);
      })
      .catch((err: unknown) => {
        const msg = err instanceof Error ? err.message : String(err);
        setError(`Failed to load history: ${msg}`);
        setLoading(false);
      });
  }, []);

  useEffect(() => { load(); }, [load]);

  return (
    <div style={{ maxWidth: 1200, margin: '0 auto', padding: '0 32px' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 32 }}>
        <div>
          <span className="minimal-badge" style={{ marginBottom: 8 }}>Archive</span>
          <h1 style={{ fontSize: 32, fontWeight: 800, color: 'var(--color-text-primary)', margin: 0, letterSpacing: '-0.8px' }}>
            📋 Research History
          </h1>
        </div>
        <Link to="/" className="comic-button" style={{ padding: '8px 20px', fontSize: 14 }}>
          + New Research
        </Link>
      </div>

      {loading && (
        <p style={{ fontSize: 15, color: 'var(--color-text-secondary)', fontStyle: 'italic' }}>
          ⏳ Loading history…
        </p>
      )}

      {error && (
        <div style={{
          padding: '14px 18px', background: '#fff5f5', border: '1.5px solid #fc8181',
          borderRadius: 'var(--radius-md)', color: '#c53030', marginBottom: 20,
          display: 'flex', justifyContent: 'space-between', alignItems: 'center',
        }}>
          <span style={{ fontSize: 14, fontWeight: 600 }}>{error}</span>
          <button onClick={load} className="comic-button" style={{ padding: '6px 16px', fontSize: 13 }}>
            Retry
          </button>
        </div>
      )}

      {!loading && !error && history.length === 0 && (
        <div className="minimal-card" style={{ textAlign: 'center', padding: '60px 24px' }}>
          <p style={{ fontSize: 16, color: 'var(--color-text-secondary)', marginBottom: 24, fontWeight: 500 }}>
            No research reports recorded yet.
          </p>
          <Link to="/" className="comic-button">
            Start Your First Research
          </Link>
        </div>
      )}

      {!loading && history.length > 0 && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))', gap: 16 }}>
          {history.map((item) => (
            <div
              key={item.id}
              id={`history-item-${item.id}`}
              onClick={() => navigate(`/report/${item.id}`)}
              className="minimal-card"
              style={{
                cursor: 'pointer',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                gap: 16,
              }}
            >
              <div>
                <p style={{ margin: 0, fontWeight: 800, fontSize: 16, color: 'var(--color-text-primary)', lineHeight: 1.4 }}>
                  {item.topic}
                </p>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px solid var(--color-border)', paddingTop: 12 }}>
                <span style={{ fontSize: 12, color: 'var(--color-text-secondary)', fontWeight: 500 }}>
                  {new Date(item.created_at).toLocaleDateString()}
                </span>
                <span style={{ color: 'var(--color-accent)', fontWeight: 800, fontSize: 14 }}>
                  View Report →
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
