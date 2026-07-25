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
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 28 }}>
        <h1 style={{ fontSize: 26, fontWeight: 800, color: '#1a1a1a', margin: 0 }}>
          📋 Research History
        </h1>
        <Link
          to="/"
          style={{
            fontSize: 14, fontWeight: 600, color: '#7c3aed',
            textDecoration: 'none', borderBottom: '2px solid #7c3aed',
            paddingBottom: 1,
          }}
        >
          ← New Research
        </Link>
      </div>

      {loading && (
        <p style={{ fontSize: 15, color: '#374151', fontStyle: 'italic' }}>
          ⏳ Loading history…
        </p>
      )}

      {error && (
        <div style={{
          padding: '12px 16px', background: '#fff5f5', border: '1px solid #fc8181',
          borderRadius: 6, color: '#c53030', marginBottom: 16,
          display: 'flex', justifyContent: 'space-between', alignItems: 'center',
        }}>
          <span style={{ fontSize: 14, fontWeight: 500 }}>{error}</span>
          <button
            onClick={load}
            style={{
              padding: '5px 14px', fontSize: 13, fontWeight: 600,
              background: '#c53030', color: '#fff',
              border: 'none', borderRadius: 4, cursor: 'pointer',
            }}
          >
            Retry
          </button>
        </div>
      )}

      {!loading && !error && history.length === 0 && (
        <div style={{ textAlign: 'center', padding: '60px 0' }}>
          <p style={{ fontSize: 16, color: '#94a3b8', marginBottom: 20 }}>
            No research reports yet.
          </p>
          <Link
            to="/"
            style={{
              display: 'inline-block', padding: '10px 24px', fontSize: 15, fontWeight: 600,
              background: 'linear-gradient(135deg,#7c3aed,#5b21b6)', color: '#fff',
              borderRadius: 8, textDecoration: 'none',
            }}
          >
            Start Your First Research
          </Link>
        </div>
      )}

      {!loading && history.length > 0 && (
        <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
          {history.map((item) => (
            <li
              key={item.id}
              id={`history-item-${item.id}`}
              onClick={() => navigate(`/report/${item.id}`)}
              style={{
                padding: '16px 20px',
                marginBottom: 10,
                background: '#ffffff',
                border: '1px solid #e2e8f0',
                borderRadius: 8,
                cursor: 'pointer',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                boxShadow: '0 1px 3px rgba(0,0,0,0.04)',
                transition: 'all 0.15s',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = '#f5f3ff';
                e.currentTarget.style.borderColor = '#c4b5fd';
                e.currentTarget.style.boxShadow = '0 4px 12px rgba(124,58,237,0.12)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = '#ffffff';
                e.currentTarget.style.borderColor = '#e2e8f0';
                e.currentTarget.style.boxShadow = '0 1px 3px rgba(0,0,0,0.04)';
              }}
            >
              <div style={{ minWidth: 0 }}>
                <p style={{ margin: 0, fontWeight: 700, fontSize: 15, color: '#111827', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '520px' }}>
                  {item.topic}
                </p>
                <p style={{ margin: '4px 0 0', fontSize: 12, color: '#64748b' }}>
                  {new Date(item.created_at).toLocaleString()}
                </p>
              </div>
              <span style={{ color: '#7c3aed', fontSize: 18, flexShrink: 0, marginLeft: 16 }}>→</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
