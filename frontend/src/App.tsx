import InteractiveResearch from './InteractiveResearch';

function App() {
  return (
    <div style={{ maxWidth: 1200, margin: '40px auto', padding: '0 24px', fontFamily: 'sans-serif' }}>
      <h1 style={{ fontSize: 28, fontWeight: 700, marginBottom: 6, color: '#1a1a1a' }}>
        Agentic Research System
      </h1>
      <p style={{ fontSize: 14, color: '#64748b', marginBottom: 28 }}>
        Agents pause to ask clarifying questions — your answers guide the research.
      </p>
      <InteractiveResearch />
    </div>
  );
}

export default App;
