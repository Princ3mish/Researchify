import { BrowserRouter, Routes, Route, NavLink } from 'react-router-dom';
import HomePage from './pages/HomePage';
import SessionPage from './pages/SessionPage';
import ReportPage from './pages/ReportPage';
import HistoryPage from './pages/HistoryPage';

// ── Persistent top nav ───────────────────────────────────────────────────────
function TopNav() {
  const navLinkStyle = (isActive: boolean): React.CSSProperties => ({
    display: 'inline-block',
    padding: '6px 16px',
    fontSize: 14,
    fontWeight: 600,
    color: isActive ? 'var(--color-text-primary)' : 'var(--color-text-secondary)',
    textDecoration: 'none',
    borderRadius: 6,
    background: isActive ? '#f3f4f6' : 'transparent',
    borderBottom: isActive ? '2px solid var(--color-accent)' : '2px solid transparent',
    transition: 'all 0.15s ease',
  });

  return (
    <header style={{
      borderBottom: '1px solid var(--color-border)',
      background: '#ffffff',
      position: 'sticky',
      top: 0,
      zIndex: 100,
    }}>
      <div style={{
        maxWidth: 1600,
        margin: '0 auto',
        padding: '0 32px',
        height: 60,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
      }}>
        {/* Brand */}
        <NavLink
          to="/"
          style={{ textDecoration: 'none', display: 'flex', alignItems: 'center', gap: 10 }}
        >
          <span style={{ fontSize: 22 }}>🔬</span>
          <span style={{ fontSize: 18, fontWeight: 800, color: 'var(--color-text-primary)', letterSpacing: '-0.4px' }}>
            Researchify
          </span>
        </NavLink>

        {/* Nav links */}
        <nav style={{ display: 'flex', gap: 6 }}>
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
    </header>
  );
}

// ── Page layout wrapper ──────────────────────────────────────────────────────
function PageLayout({ children }: { children: React.ReactNode }) {
  return (
    <div style={{ minHeight: '100vh', background: 'var(--color-bg)', fontFamily: 'var(--font-family)' }}>
      <TopNav />
      <main style={{ padding: '40px 0 80px' }}>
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
              <p style={{ fontSize: 18, color: 'var(--color-text-secondary)', marginBottom: 24 }}>Page not found.</p>
              <NavLink
                to="/"
                className="comic-button"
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
