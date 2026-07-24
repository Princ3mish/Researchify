import { useState, useEffect } from 'react';
import ReactMarkdown from 'react-markdown';
import { streamResearch, fetchHistory, fetchReportById } from './api';
import type { ResearchResult, HistoryItem } from './types';
import type { Components } from 'react-markdown';

// Custom renderers for ReactMarkdown — ensures links are clickable,
// open in new tab, and are visually styled. Also locks list text to left.
const markdownComponents: Components = {
  a: ({ href, children }) => (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      style={{
        color: '#2563eb',
        textDecoration: 'underline',
        cursor: 'pointer',
      }}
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

const TOPIC_MAX = 300;

function sanitizeFilename(topic: string): string {
  return topic
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9-]/g, '')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

function App() {
  const [topic, setTopic] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ResearchResult | null>(null);
  const [progressSteps, setProgressSteps] = useState<string[]>([]);
  const [history, setHistory] = useState<HistoryItem[]>([]);

  useEffect(() => {
    fetchHistory().then(setHistory).catch(console.error);
  }, []);

  const refreshHistory = () => {
    fetchHistory().then(setHistory).catch(console.error);
  };

  const handleSubmit = () => {
    const trimmed = topic.trim();

    // Client-side validation
    if (!trimmed) {
      setError('Please enter a topic');
      return;
    }
    if (trimmed.length > TOPIC_MAX) {
      setError(`Topic must be under ${TOPIC_MAX} characters`);
      return;
    }

    setLoading(true);
    setError(null);
    setResult(null);
    setProgressSteps([]);

    streamResearch(
      trimmed,
      (step) => setProgressSteps((prev) => [...prev, step]),
      (data) => {
        setResult(data);
        setLoading(false);
        refreshHistory();
      },
      (message) => {
        setError(message);
        setLoading(false);
      }
    );
  };

  const handleHistoryClick = async (id: number) => {
    try {
      const report = await fetchReportById(id);
      setResult(report);
      setError(null);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      setError(msg);
    }
  };

  const handleDownload = () => {
    if (!result) return;
    const blob = new Blob([result.report], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${sanitizeFilename(result.topic)}.md`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const charCount = topic.length;
  const charOverLimit = charCount > TOPIC_MAX;

  return (
    <div style={{ maxWidth: 860, margin: '40px auto', padding: '0 24px', fontFamily: 'sans-serif' }}>
      <h1 style={{ fontSize: 28, fontWeight: 700, marginBottom: 24 }}>
        Agentic Research System
      </h1>

      {/* Input + Button */}
      <div style={{ display: 'flex', gap: 12, marginBottom: 4 }}>
        <input
          type="text"
          value={topic}
          onChange={(e) => setTopic(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && !loading && handleSubmit()}
          placeholder="Enter a research topic..."
          disabled={loading}
          style={{
            flex: 1,
            padding: '10px 14px',
            fontSize: 16,
            border: `1px solid ${charOverLimit ? '#fc8181' : '#ccc'}`,
            borderRadius: 6,
            outline: charOverLimit ? '2px solid #fc8181' : undefined,
          }}
        />
        <button
          onClick={handleSubmit}
          disabled={loading || !topic.trim()}
          style={{
            padding: '10px 24px',
            fontSize: 16,
            fontWeight: 600,
            background: loading || !topic.trim() ? '#a0aec0' : '#3b82f6',
            color: '#fff',
            border: 'none',
            borderRadius: 6,
            cursor: loading || !topic.trim() ? 'not-allowed' : 'pointer',
          }}
        >
          Run Research
        </button>
      </div>

      {/* Character counter */}
      <p style={{
        margin: '4px 0 12px',
        fontSize: 12,
        color: charOverLimit ? '#c53030' : '#888',
        textAlign: 'right',
      }}>
        {charCount} / {TOPIC_MAX} characters
      </p>

      {/* Live progress steps */}
      {loading && (
        <div
          style={{
            marginTop: 8,
            padding: '12px 16px',
            background: '#f0f7ff',
            border: '1px solid #bfdbfe',
            borderRadius: 6,
            fontFamily: 'monospace',
            fontSize: 14,
          }}
        >
          {progressSteps.length === 0 ? (
            <p style={{ margin: 0, color: '#555' }}>Starting agents...</p>
          ) : (
            progressSteps.map((step, i) => (
              <p key={i} style={{ margin: '2px 0', color: i === progressSteps.length - 1 ? '#1d4ed8' : '#555' }}>
                {i === progressSteps.length - 1 ? '▶ ' : '✓ '}{step}
              </p>
            ))
          )}
        </div>
      )}

      {/* Error state with Try Again */}
      {error && (
        <div
          style={{
            marginTop: 16,
            padding: '12px 16px',
            background: '#fff5f5',
            border: '1px solid #fc8181',
            borderRadius: 6,
            color: '#c53030',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
          }}
        >
          <span style={{ fontWeight: 500 }}>{error}</span>
          <button
            onClick={() => setError(null)}
            style={{
              padding: '4px 14px',
              fontSize: 13,
              fontWeight: 600,
              background: 'transparent',
              color: '#c53030',
              border: '1px solid #fc8181',
              borderRadius: 4,
              cursor: 'pointer',
              whiteSpace: 'nowrap',
            }}
          >
            Try Again
          </button>
        </div>
      )}

      {/* Result */}
      {result && (
        <div style={{ marginTop: 32 }}>
          {/* Download button */}
          <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 16 }}>
            <button
              onClick={handleDownload}
              style={{
                padding: '8px 20px',
                fontSize: 14,
                fontWeight: 600,
                background: '#10b981',
                color: '#fff',
                border: 'none',
                borderRadius: 6,
                cursor: 'pointer',
              }}
            >
              ⬇ Download Report (.md)
            </button>
          </div>

          <h2 style={{ fontSize: 20, fontWeight: 700, marginBottom: 8, textAlign: 'left' }}>Trends</h2>
          <ul style={{ paddingLeft: 24, marginBottom: 24, textAlign: 'left' }}>
            {result.trends.map((t, i) => <li key={i} style={{ marginBottom: 6, textAlign: 'left' }}>{t}</li>)}
          </ul>

          {result.contradictions.length > 0 && (
            <>
              <h2 style={{ fontSize: 20, fontWeight: 700, marginBottom: 8, textAlign: 'left' }}>Contradictions</h2>
              <ul style={{ paddingLeft: 24, marginBottom: 24, textAlign: 'left' }}>
                {result.contradictions.map((c, i) => <li key={i} style={{ marginBottom: 6, textAlign: 'left' }}>{c}</li>)}
              </ul>
            </>
          )}

          <div
            style={{
              padding: '20px 24px',
              background: '#f8fafc',
              border: '1px solid #e2e8f0',
              borderRadius: 8,
              marginBottom: 24,
              lineHeight: 1.7,
              // Explicit overrides — prevent global --text (#6b6375 faded gray) from
              // washing out report text, ensure text is selectable, and lock alignment.
              color: '#1a1a1a',
              userSelect: 'text',
              textAlign: 'left',
              position: 'relative',
              zIndex: 0,
            }}
          >
            <ReactMarkdown components={markdownComponents}>{result.report}</ReactMarkdown>
          </div>

          <h2 style={{ fontSize: 20, fontWeight: 700, marginBottom: 8, textAlign: 'left' }}>Sources</h2>
          <ul style={{ paddingLeft: 24, textAlign: 'left' }}>
            {result.sources.map((s, i) => (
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
        </div>
      )}

      {/* History */}
      {history.length > 0 && (
        <div style={{ marginTop: 48, borderTop: '1px solid #e2e8f0', paddingTop: 24 }}>
          <h2 style={{ fontSize: 20, fontWeight: 700, marginBottom: 12 }}>History</h2>
          <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
            {history.map((item) => (
              <li
                key={item.id}
                onClick={() => handleHistoryClick(item.id)}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  padding: '10px 14px',
                  marginBottom: 8,
                  background: '#f8fafc',
                  border: '1px solid #e2e8f0',
                  borderRadius: 6,
                  cursor: 'pointer',
                }}
                onMouseEnter={(e) => (e.currentTarget.style.background = '#eff6ff')}
                onMouseLeave={(e) => (e.currentTarget.style.background = '#f8fafc')}
              >
                <span style={{ fontWeight: 500, color: '#1e3a5f' }}>{item.topic}</span>
                <span style={{ fontSize: 12, color: '#888' }}>
                  {new Date(item.created_at).toLocaleString()}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

export default App;
