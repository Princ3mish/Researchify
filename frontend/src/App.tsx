import { BrowserRouter, Routes, Route, NavLink, useLocation } from 'react-router-dom';
import HomePage from './pages/HomePage';
import SessionPage from './pages/SessionPage';
import ReportPage from './pages/ReportPage';
import HistoryPage from './pages/HistoryPage';

// ── Persistent top nav ───────────────────────────────────────────────────────
function TopNav() {
  const location = useLocation();
  // Don't show the "Agentic Research System" header on session/report pages to reduce clutter
  const isHome = location.pathname === '/';

  const navLinkStyle = (isActive: boolean): React.CSSProperties => ({
    display: 'inline-block',
    padding: '6px 16px',
    fontSize: 14,
    fontWeight: 600,
    color: isActive ? '#7c3aed' : '#374151',
    textDecoration: 'none',
    borderRadius: 6,
    background: isActive ? '#ede9fe' : 'transparent',
    transition: 'all 0.15s',
  });

  return (
    <header style={{
      borderBottom: '1px solid #e2e8f0',
      background: '#ffffff',
      position: 'sticky',
      top: 0,
      zIndex: 100,
      boxShadow: '0 1px 4px rgba(0,0,0,0.06)',
    }}>
      <div style={{
        maxWidth: 1200,
        margin: '0 auto',
        padding: '0 24px',
        height: 56,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
      }}>
        {/* Brand */}
        <NavLink
          to="/"
          style={{ textDecoration: 'none', display: 'flex', alignItems: 'center', gap: 8 }}
        >
          <span style={{ fontSize: 20 }}>🔬</span>
          <span style={{ fontSize: 15, fontWeight: 800, color: '#1a1a1a', letterSpacing: '-0.3px' }}>
            Researchify
          </span>
        </NavLink>

        {/* Nav links */}
        <nav style={{ display: 'flex', gap: 4 }}>
          <NavLink
            to="/"
            end
            style={({ isActive }) => navLinkStyle(isActive)}
          >
            Home
          </NavLink>
          <NavLink
            to="/history"
            style={({ isActive }) => navLinkStyle(isActive)}
          >
            History
          </NavLink>
        </nav>
      </div>

      {/* Page title bar — only on home */}
      {isHome && (
        <div style={{
          maxWidth: 1200, margin: '0 auto', padding: '20px 24px 24px',
        }}>
          {/* Title rendered inside HomePage itself */}
        </div>
      )}
    </header>
  );
}

// ── Page layout wrapper ──────────────────────────────────────────────────────
function PageLayout({ children }: { children: React.ReactNode }) {
  return (
    <div style={{ minHeight: '100vh', background: '#f9fafb', fontFamily: 'system-ui, -apple-system, sans-serif' }}>
      <TopNav />
      <main style={{ padding: '32px 0 64px' }}>
        {children}
      </main>
    </div>
  );
}

// ── Root App with BrowserRouter ──────────────────────────────────────────────
function AppRoutes() {
  return (
    <PageLayout>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/session/:threadId" element={<SessionPage />} />
        <Route path="/report/:reportId" element={<ReportPage />} />
        <Route path="/history" element={<HistoryPage />} />
        {/* 404 fallback */}
        <Route
          path="*"
          element={
            <div style={{ textAlign: 'center', padding: '80px 24px' }}>
              <p style={{ fontSize: 18, color: '#374151', marginBottom: 20 }}>Page not found.</p>
              <NavLink
                to="/"
                style={{
                  display: 'inline-block', padding: '10px 24px', fontSize: 15, fontWeight: 600,
                  background: 'linear-gradient(135deg,#7c3aed,#5b21b6)', color: '#fff',
                  borderRadius: 8, textDecoration: 'none',
                }}
              >
                ← Back to Home
              </NavLink>
            </div>
          }
        />
      </Routes>
    </PageLayout>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  );
}
