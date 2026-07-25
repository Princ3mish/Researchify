import axios from 'axios';

export interface HNStory {
  id: number;
  title: string;
  url: string;
  score: number;
  commentCount: number;
  hnDiscussionUrl: string;
}

interface HNApiItem {
  id: number;
  deleted?: boolean;
  type?: string;
  by?: string;
  time?: number;
  text?: string;
  dead?: boolean;
  parent?: number;
  poll?: number;
  kids?: number[];
  url?: string;
  score?: number;
  title?: string;
  parts?: number[];
  descendants?: number;
}

export async function fetchTopHNStories(limit: number = 10): Promise<HNStory[]> {
  try {
    const topStoriesRes = await axios.get<number[]>(
      'https://hacker-news.firebaseio.com/v0/topstories.json',
      { timeout: 10000 }
    );

    const ids = (topStoriesRes.data || []).slice(0, limit);

    const itemPromises = ids.map((id) =>
      axios
        .get<HNApiItem>(`https://hacker-news.firebaseio.com/v0/item/${id}.json`, {
          timeout: 8000,
        })
        .then((res) => res.data)
        .catch(() => null)
    );

    const rawItems = await Promise.all(itemPromises);

    const stories: HNStory[] = [];

    for (const item of rawItems) {
      if (!item || item.deleted || item.dead || !item.title) {
        continue;
      }

      const hnDiscussionUrl = `https://news.ycombinator.com/item?id=${item.id}`;
      const storyUrl = item.url && item.url.trim() ? item.url : hnDiscussionUrl;

      stories.push({
        id: item.id,
        title: item.title,
        url: storyUrl,
        score: item.score ?? 0,
        commentCount: item.descendants ?? 0,
        hnDiscussionUrl,
      });
    }

    return stories;
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    console.error('[HackerNews Service Error]', message);
    return [];
  }
}
