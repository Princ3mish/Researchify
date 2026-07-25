import { useState, useEffect } from 'react';
import type { TrendingStory } from '../types';
import { fetchTrendingStories } from '../api';

export default function TrendingFeed() {
  const [stories, setStories] = useState<TrendingStory[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchTrendingStories()
      .then((data) => {
        setStories(data);
        setLoading(false);
      })
      .catch((err: unknown) => {
        const msg = err instanceof Error ? err.message : String(err);
        console.warn('Failed to fetch trending stories:', msg);
        setError('Unable to load trending topics right now.');
        setLoading(false);
      });
  }, []);

  return (
    <div className="minimal-card" style={{ padding: '20px' }}>
      <h3 style={{
        fontSize: 12,
        fontWeight: 800,
        color: 'var(--color-text-secondary)',
        letterSpacing: '0.08em',
        textTransform: 'uppercase',
        marginTop: 0,
        marginBottom: 16,
        display: 'flex',
        alignItems: 'center',
        gap: 6,
      }}>
        🔥 Trending on Hacker News
      </h3>

      {loading && (
        <p style={{ fontSize: 13, color: 'var(--color-text-secondary)', fontStyle: 'italic', margin: 0 }}>
          ⏳ Loading trending stories…
        </p>
      )}

      {error && (
        <p style={{ fontSize: 12, color: 'var(--color-text-secondary)', fontStyle: 'italic', margin: 0 }}>
          {error}
        </p>
      )}

      {!loading && !error && stories.length === 0 && (
        <p style={{ fontSize: 13, color: 'var(--color-text-secondary)', margin: 0 }}>
          No trending stories found.
        </p>
      )}

      {!loading && !error && stories.length > 0 && (
        <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
          {stories.map((story) => (
            <li
              key={story.id}
              style={{
                marginBottom: 12,
                paddingBottom: 10,
                borderBottom: '1px solid var(--color-border)',
              }}
            >
              <a
                href={story.url}
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  display: 'block',
                  fontSize: 13,
                  fontWeight: 700,
                  color: 'var(--color-text-primary)',
                  textDecoration: 'none',
                  lineHeight: 1.4,
                  marginBottom: 6,
                  transition: 'color 0.15s ease',
                }}
                onMouseEnter={(e) => ((e.currentTarget as HTMLAnchorElement).style.color = 'var(--color-accent)')}
                onMouseLeave={(e) => ((e.currentTarget as HTMLAnchorElement).style.color = 'var(--color-text-primary)')}
              >
                {story.title}
              </a>

              <div style={{ display: 'flex', alignItems: 'center', gap: 12, fontSize: 11, color: 'var(--color-text-secondary)' }}>
                <span style={{ fontWeight: 800, color: 'var(--color-accent)' }}>
                  ▲ {story.score}
                </span>
                <span>
                  💬 {story.commentCount}
                </span>
                <a
                  href={story.hnDiscussionUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{
                    color: 'var(--color-text-secondary)',
                    textDecoration: 'underline',
                    marginLeft: 'auto',
                    fontWeight: 600,
                  }}
                >
                  discussion ↗
                </a>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
