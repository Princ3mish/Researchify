import { useState, useEffect, useRef } from 'react';
import { useParams, useLocation, Link } from 'react-router-dom';
import ReactMarkdown from 'react-markdown';
import type { Components } from 'react-markdown';
import type { ResearchResult } from '../types';
import { fetchReportById } from '../api';
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';

function sanitizeFilename(topic: string): string {
  return topic
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9-]/g, '')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

const markdownComponents: Components = {
  h1: ({ children }) => (
    <h1 style={{ fontSize: 32, fontWeight: 800, color: 'var(--color-text-primary)', marginTop: 24, marginBottom: 16, letterSpacing: '-0.8px' }}>
      {children}
    </h1>
  ),
  h2: ({ children }) => (
    <h2 style={{ fontSize: 24, fontWeight: 800, color: 'var(--color-text-primary)', marginTop: 24, marginBottom: 12, letterSpacing: '-0.5px' }}>
      {children}
    </h2>
  ),
  h3: ({ children }) => (
    <h3 style={{ fontSize: 18, fontWeight: 700, color: 'var(--color-text-primary)', marginTop: 20, marginBottom: 10 }}>
      {children}
    </h3>
  ),
  a: ({ href, children }) => (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      style={{ color: 'var(--color-accent)', textDecoration: 'underline', fontWeight: 600, cursor: 'pointer' }}
    >
      {children}
    </a>
  ),
  ul: ({ children }) => (
    <ul style={{ paddingLeft: 24, margin: '12px 0', textAlign: 'left' }}>{children}</ul>
  ),
  ol: ({ children }) => (
    <ol style={{ paddingLeft: 24, margin: '12px 0', textAlign: 'left' }}>{children}</ol>
  ),
  li: ({ children }) => (
    <li style={{ marginBottom: 8, textAlign: 'left', color: 'var(--color-text-primary)' }}>{children}</li>
  ),
  p: ({ children }) => (
    <p style={{ margin: '12px 0', textAlign: 'left', color: 'var(--color-text-primary)', lineHeight: 1.7 }}>{children}</p>
  ),
};

interface LocationState {
  inlineResult?: ResearchResult;
}

export default function ReportPage() {
  const { reportId } = useParams<{ reportId: string }>();
  const location = useLocation();
  const locationState = location.state as LocationState | null;

  const reportContentRef = useRef<HTMLDivElement>(null);

  const [result, setResult] = useState<ResearchResult | null>(
    locationState?.inlineResult ?? null
  );
  const [loading, setLoading] = useState(!locationState?.inlineResult);
  const [error, setError] = useState<string | null>(null);
  const [pdfLoading, setPdfLoading] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);

  useEffect(() => {
    if (locationState?.inlineResult) return;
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
  }, [reportId]);

  const handleDownloadMd = () => {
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

  const handleDownloadPdf = async () => {
    if (!result || !reportContentRef.current) return;
    setPdfLoading(true);
    setPdfError(null);

    try {
      const element = reportContentRef.current;

      // Render to canvas at 2x scale for crisp output
      const canvas = await html2canvas(element, {
        scale: 2,
        backgroundColor: '#ffffff',
        useCORS: true,
        logging: false,
      });

      const imgData = canvas.toDataURL('image/png');

      // A4 dimensions in mm
      const A4_WIDTH_MM = 210;
      const A4_HEIGHT_MM = 297;

      const doc = new jsPDF({ orientation: 'p', unit: 'mm', format: 'a4' });

      // Calculate image dimensions to fit A4 width
      const imgWidthMm = A4_WIDTH_MM;
      const imgHeightMm = (canvas.height * A4_WIDTH_MM) / canvas.width;

      // Split across multiple pages if taller than one A4 page
      let remainingHeightMm = imgHeightMm;
      let yOffsetMm = 0;
      let isFirstPage = true;

      while (remainingHeightMm > 0) {
        if (!isFirstPage) {
          doc.addPage();
        }

        // How much of the image fits on this page (in canvas pixels)
        const pageHeightPx = (A4_HEIGHT_MM / imgHeightMm) * canvas.height;
        const srcY = (yOffsetMm / imgHeightMm) * canvas.height;

        // Slice the canvas for this page
        const pageCanvas = document.createElement('canvas');
        pageCanvas.width = canvas.width;
        pageCanvas.height = Math.min(pageHeightPx, canvas.height - srcY);
        const ctx = pageCanvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(canvas, 0, srcY, canvas.width, pageCanvas.height, 0, 0, canvas.width, pageCanvas.height);
        }
        const pageImgData = pageCanvas.toDataURL('image/png');
        const pageImgHeightMm = (pageCanvas.height * A4_WIDTH_MM) / canvas.width;

        doc.addImage(pageImgData, 'PNG', 0, 0, imgWidthMm, pageImgHeightMm);

        yOffsetMm += A4_HEIGHT_MM;
        remainingHeightMm -= A4_HEIGHT_MM;
        isFirstPage = false;
      }

      doc.save(`${sanitizeFilename(result.topic)}.pdf`);
    } catch (err: unknown) {
      console.error('PDF generation failed:', err);
      setPdfError('PDF generation failed, please try again.');
    } finally {
      setPdfLoading(false);
    }
  };

  if (loading) {
    return (
      <div style={{ maxWidth: 1000, margin: '60px auto', padding: '0 32px', textAlign: 'center' }}>
        <p style={{ fontSize: 16, color: 'var(--color-text-secondary)', fontStyle: 'italic' }}>
          ⏳ Loading report…
        </p>
      </div>
    );
  }

  if (error || !result) {
    return (
      <div className="minimal-card" style={{ maxWidth: 600, margin: '80px auto', textAlign: 'center' }}>
        <p style={{ fontSize: 16, color: '#c53030', marginBottom: 20, fontWeight: 600 }}>
          {error ?? 'Report not found.'}
        </p>
        <Link to="/" className="comic-button">
          ← Back to Home
        </Link>
      </div>
    );
  }

  return (
    <div style={{ maxWidth: 1400, margin: '0 auto', padding: '0 32px' }}>

      {/* ── Action buttons row (OUTSIDE the ref — won't appear in PDF) ─── */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 28, gap: 20 }}>
        <div>
          <span className="minimal-badge" style={{ marginBottom: 10 }}>Research Report</span>
          <h2 style={{ fontSize: 32, fontWeight: 800, color: 'var(--color-text-primary)', margin: 0, letterSpacing: '-0.8px' }}>
            {result.topic}
          </h2>
        </div>

        <div style={{ display: 'flex', gap: 12, flexShrink: 0, alignItems: 'center', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
          {/* PDF error message */}
          {pdfError && (
            <span style={{ fontSize: 13, color: '#c53030', fontWeight: 600 }}>{pdfError}</span>
          )}

          {/* Download as PDF */}
          <button
            id="download-pdf-btn"
            onClick={handleDownloadPdf}
            disabled={pdfLoading}
            className="comic-button"
            style={{
              padding: '10px 22px',
              fontSize: 14,
              background: pdfLoading ? '#6b7280' : undefined,
              borderColor: pdfLoading ? '#6b7280' : undefined,
              boxShadow: pdfLoading ? '5px 5px 0px #374151' : undefined,
              cursor: pdfLoading ? 'not-allowed' : undefined,
            }}
          >
            {pdfLoading ? '⏳ Generating PDF…' : '📄 Download as PDF'}
          </button>

          {/* Download as Markdown */}
          <button
            id="download-report-btn"
            onClick={handleDownloadMd}
            className="comic-button"
            style={{
              padding: '10px 22px',
              fontSize: 14,
              background: '#ffffff',
              color: 'var(--color-accent)',
              border: '2px solid var(--color-accent)',
              boxShadow: '5px 5px 0px var(--color-accent)',
            }}
          >
            ⬇ Download (.md)
          </button>
        </div>
      </div>

      {/* ── Report content (attached to ref — this is what gets captured for PDF) ── */}
      <div ref={reportContentRef} style={{ background: '#ffffff', padding: '8px 0' }}>

        {/* Report title inside PDF content */}
        <div style={{ marginBottom: 24 }}>
          <p style={{ fontSize: 12, fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.1em', color: 'var(--color-text-secondary)', marginBottom: 6 }}>
            Research Report
          </p>
          <h1 style={{ fontSize: 28, fontWeight: 800, color: 'var(--color-text-primary)', margin: 0, letterSpacing: '-0.6px' }}>
            {result.topic}
          </h1>
        </div>

        {/* Grid for Trends and Contradictions */}
        <div style={{ display: 'grid', gridTemplateColumns: result.contradictions.length > 0 ? '1fr 1fr' : '1fr', gap: 20, marginBottom: 28 }}>
          {/* Trends */}
          <div className="minimal-card">
            <h3 style={{ fontSize: 14, fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--color-text-secondary)', marginTop: 0, marginBottom: 14 }}>
              📊 Key Trends
            </h3>
            <ul style={{ paddingLeft: 20, margin: 0 }}>
              {result.trends.map((t, i) => (
                <li key={i} style={{ marginBottom: 8, color: 'var(--color-text-primary)', fontSize: 14, lineHeight: 1.5 }}>{t}</li>
              ))}
            </ul>
          </div>

          {/* Contradictions */}
          {result.contradictions.length > 0 && (
            <div className="minimal-card">
              <h3 style={{ fontSize: 14, fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--color-text-secondary)', marginTop: 0, marginBottom: 14 }}>
                ⚠️ Contradictions & Nuances
              </h3>
              <ul style={{ paddingLeft: 20, margin: 0 }}>
                {result.contradictions.map((c, i) => (
                  <li key={i} style={{ marginBottom: 8, color: 'var(--color-text-primary)', fontSize: 14, lineHeight: 1.5 }}>{c}</li>
                ))}
              </ul>
            </div>
          )}
        </div>

        {/* Main Report Body */}
        <div className="minimal-card" style={{ padding: '32px 40px', marginBottom: 28, userSelect: 'text' }}>
          <ReactMarkdown components={markdownComponents}>{result.report}</ReactMarkdown>
        </div>

        {/* Sources */}
        <div className="minimal-card" style={{ marginBottom: 16 }}>
          <h3 style={{ fontSize: 14, fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--color-text-secondary)', marginTop: 0, marginBottom: 14 }}>
            🔗 References & Sources
          </h3>
          <ul style={{ paddingLeft: 20, margin: 0 }}>
            {result.sources.map((s, i) => (
              <li key={i} style={{ marginBottom: 8 }}>
                <a
                  href={s.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{ color: 'var(--color-accent)', textDecoration: 'underline', fontWeight: 600, fontSize: 14 }}
                >
                  {s.title}
                </a>
              </li>
            ))}
          </ul>
        </div>

      </div>
      {/* END reportContentRef */}

      {/* Back link */}
      <div style={{ marginTop: 24 }}>
        <Link to="/" style={{ color: 'var(--color-text-secondary)', fontWeight: 700, fontSize: 14, textDecoration: 'none' }}>
          ← Start a New Research Run
        </Link>
      </div>
    </div>
  );
}
