interface AgentThinkingProps {
  answeredCount: number;
  elapsedSeconds: number;
}

export default function AgentThinking({ answeredCount, elapsedSeconds }: AgentThinkingProps) {
  let agentMessage = 'Researcher is analyzing sources...';
  if (answeredCount === 1) {
    agentMessage = 'Analyst is identifying patterns...';
  } else if (answeredCount >= 2) {
    agentMessage = 'Writer is composing your report...';
  }

  const isSlow = elapsedSeconds > 60;

  return (
    <div className="minimal-card" style={{ marginTop: 16, marginBottom: 16 }}>
      {/* Top row with pulse circle, agent message, and 3 bouncing dots */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 16 }}>
        <div className="agent-pulse-circle" style={{ flexShrink: 0 }} />

        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
            <span style={{ fontSize: 15, fontWeight: 800, color: 'var(--color-text-primary)' }}>
              {agentMessage}
            </span>
            <div style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
              <span className="dot-bounce" />
              <span className="dot-bounce" />
              <span className="dot-bounce" />
            </div>
          </div>

          <p style={{
            margin: 0,
            fontSize: 13,
            fontWeight: isSlow ? 700 : 500,
            color: isSlow ? '#b45309' : 'var(--color-text-secondary)',
          }}>
            {isSlow
              ? `This is taking longer than usual (${elapsedSeconds}s) — still waiting...`
              : `Elapsed time: ${elapsedSeconds}s`}
          </p>
        </div>
      </div>

      {/* Skeleton placeholder bars */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div className="skeleton-bar" style={{ width: '85%' }} />
        <div className="skeleton-bar" style={{ width: '65%' }} />
        <div className="skeleton-bar" style={{ width: '40%' }} />
      </div>
    </div>
  );
}
