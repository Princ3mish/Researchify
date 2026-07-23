import axios from "axios";
import { NormalizedContentItem } from "./types";

// Pullpush.io is a community-maintained Reddit archive API (no OAuth needed)
// It replaced Pushshift after Reddit's 2023 API changes
const PULLPUSH_API = "https://api.pullpush.io/reddit/search/submission";
const SNIPPET_MAX_LENGTH = 500;
const FETCH_CANDIDATES = 25; // Fetch more than needed so filtering has headroom
const MIN_SCORE = 3;         // Filter out low-quality noise
const MAX_RESULTS = 5;

const HEADERS = {
  "User-Agent": "ResearchifyApp/1.0 by ResearchifyDev",
};

interface RedditPost {
  title?: string;
  selftext?: string;
  permalink?: string;
  created_utc?: number | string;
  subreddit?: string;
  score?: number;
  num_comments?: number;
  url?: string;
  id?: string;
}

function unixToIso(utc: number | string | undefined): string | null {
  if (!utc) return null;
  const ms = typeof utc === "string" ? parseInt(utc, 10) * 1000 : utc * 1000;
  return isNaN(ms) ? null : new Date(ms).toISOString();
}

function buildRedditUrl(post: RedditPost): string {
  if (post.url && post.url.includes("reddit.com")) return post.url;
  if (post.permalink) return `https://www.reddit.com${post.permalink}`;
  if (post.id && post.subreddit) {
    return `https://www.reddit.com/r/${post.subreddit}/comments/${post.id}/`;
  }
  return post.url ?? "";
}

/**
 * Relevance check: at least 2 topic words (or all of them for short topics)
 * must appear in the post title (case-insensitive).
 * Stricter than a single-word match to avoid false positives, but more
 * forgiving than requiring all words so "language models" matches even if
 * "large" is absent from the title.
 */
function isTopicRelevant(post: RedditPost, topicWords: string[]): boolean {
  const titleLower = (post.title ?? "").toLowerCase();
  const requiredMatches = Math.min(2, topicWords.length);
  const matchCount = topicWords.filter((word) => titleLower.includes(word)).length;
  return matchCount >= requiredMatches;
}

export async function fetchFromReddit(
  topic: string
): Promise<NormalizedContentItem[]> {
  try {
    const response = await axios.get(PULLPUSH_API, {
      params: {
        q: topic,
        size: FETCH_CANDIDATES,
        sort: "score",
        sort_type: "desc",
      },
      headers: HEADERS,
      timeout: 10000,
    });

    const rawPosts: RedditPost[] = response.data?.data ?? [];
    if (!rawPosts || rawPosts.length === 0) return [];

    // Derive topic words for relevance check (ignore single-char words)
    const topicWords = topic
      .toLowerCase()
      .split(/\s+/)
      .filter((w) => w.length > 1);

    // Step 1: Filter — score >= MIN_SCORE AND topic-relevant
    const filtered = rawPosts.filter(
      (post) =>
        (post.score ?? 0) >= MIN_SCORE && isTopicRelevant(post, topicWords)
    );

    // Step 2: Sort by score descending (API may already do this, but ensure it)
    filtered.sort((a, b) => (b.score ?? 0) - (a.score ?? 0));

    // Step 3: Take only the top MAX_RESULTS
    const top = filtered.slice(0, MAX_RESULTS);

    const items: NormalizedContentItem[] = [];

    for (const post of top) {
      if (!post.title) continue;

      const selftext = post.selftext?.trim();
      const rawSnippet =
        selftext &&
        selftext.length > 0 &&
        selftext !== "[removed]" &&
        selftext !== "[deleted]"
          ? selftext
          : "No description - see discussion thread";

      const snippet =
        rawSnippet.length > SNIPPET_MAX_LENGTH
          ? rawSnippet.slice(0, SNIPPET_MAX_LENGTH)
          : rawSnippet;

      items.push({
        source: "reddit",
        title: post.title,
        url: buildRedditUrl(post),
        snippet,
        publishedDate: unixToIso(post.created_utc),
        type: "discussion",
        metadata: {
          subreddit: post.subreddit ?? "",
          upvotes: post.score ?? 0,
          commentCount: post.num_comments ?? 0,
        },
      });
    }

    return items;
  } catch (error) {
    console.error(
      "[Reddit Connector Error]",
      error instanceof Error ? error.message : error
    );
    return [];
  }
}
