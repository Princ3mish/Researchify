import { useState, useEffect } from 'react';
import { useParams, useLocation, Link } from 'react-router-dom';
import ReactMarkdown from 'react-markdown';
import type { Components } from 'react-markdown';
import type { ResearchResult } from '../types';
import { fetchReportById } from '../api';

function sanitizeFilename(topic: string): string {
  return topic
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9-]/g, '')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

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

interface LocationState {
  inlineResult?: ResearchResult;
}

export default function ReportPage() {
  const { reportId } = useParams<{ reportId: string }>();
  const location = useLocation();
  const locationState = location.state as LocationState | null;

  const [result, setResult] = useState<ResearchResult | null>(
    locationState?.inlineResult ?? null
  );
  const [loading, setLoading] = useState(!locationState?.inlineResult);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // If we already have an inline result (fallback from SessionPage), skip fetch
    if (locationState?.inlineResult) return;
    // If reportId is _inline but no state, something is wrong
    if (!reportId || reportId === '_inline') {
      setError('Report not found.');
      setLoading(false);
      return;
    }

    const id = parseInt(reportId, 10);
    if (isNaN(id)) {
      setError('Invalid report ID.');
      setLoading(false);
      return;
    }

    setLoading(true);
    fetchReportById(id)
      .then((data) => {
        setResult(data);
        setLoading(false);
      })
      .catch((err: unknown) => {
        const msg = err instanceof Error ? err.message : String(err);
        setError(`Failed to load report: ${msg}`);
        setLoading(false);
      });
  }, [reportId]); // eslint-disable-line react-hooks/exhaustive-deps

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

  if (loading) {
    return (
      <div style={{ maxWidth: 900, margin: '60px auto', padding: '0 24px', textAlign: 'center' }}>
        <p style={{ fontSize: 16, color: '#374151', fontStyle: 'italic' }}>
          ⏳ Loading report…
        </p>
      </div>
    );
  }

  if (error || !result) {
    return (
      <div style={{ maxWidth: 600, margin: '80px auto', padding: '0 24px', textAlign: 'center' }}>
        <p style={{ fontSize: 16, color: '#c53030', marginBottom: 20 }}>
          {error ?? 'Report not found.'}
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

  return (
    <div style={{ maxWidth: 1400, margin: '0 auto', padding: '0 32px' }}>
      {/* Topic heading */}
      <h2 style={{ fontSize: 24, fontWeight: 800, color: '#1a1a1a', marginBottom: 24, letterSpacing: '-0.3px' }}>
        {result.topic}
      </h2>

      {/* Download button */}
      <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 20 }}>
        <button
          id="download-report-btn"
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
        {result.trends.map((t, i) => (
          <li key={i} style={{ marginBottom: 6, textAlign: 'left', color: '#1a1a1a' }}>{t}</li>
        ))}
      </ul>

      {/* Contradictions */}
      {result.contradictions.length > 0 && (
        <>
          <h2 style={{ fontSize: 20, fontWeight: 700, marginBottom: 8, textAlign: 'left', color: '#1a1a1a' }}>
            Contradictions
          </h2>
          <ul style={{ paddingLeft: 24, marginBottom: 24, textAlign: 'left' }}>
            {result.contradictions.map((c, i) => (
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
        <ReactMarkdown components={markdownComponents}>{result.report}</ReactMarkdown>
      </div>

      {/* Sources */}
      <h2 style={{ fontSize: 20, fontWeight: 700, marginBottom: 8, textAlign: 'left', color: '#1a1a1a' }}>
        Sources
      </h2>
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

      {/* Back link */}
      <div style={{ marginTop: 32 }}>
        <Link
          to="/"
          style={{
            display: 'inline-block', padding: '10px 24px', fontSize: 14, fontWeight: 600,
            background: 'transparent', color: '#7c3aed',
            border: '2px solid #7c3aed', borderRadius: 6, textDecoration: 'none',
          }}
        >
          ← Start a New Research
        </Link>
      </div>
    </div>
  );
}
