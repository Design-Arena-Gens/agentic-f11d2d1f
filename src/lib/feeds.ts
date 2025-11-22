import { FeedConfig } from './types';

// Default, safe, public RSS sources. Users can add more via UI or env.
export const DEFAULT_FEEDS: FeedConfig[] = [
  {
    url: 'https://www.reddit.com/r/Scholarships/.rss',
    category: 'scholarship',
    region: 'global',
    name: 'r/Scholarships',
  },
  {
    url: 'https://www.reddit.com/r/cscareerquestionsEU/.rss',
    category: 'internship',
    region: 'europe',
    name: 'r/cscareerquestionsEU',
  },
  {
    url: 'https://hnrss.org/jobs',
    category: 'internship',
    region: 'global',
    name: 'HN Jobs',
  },
];

export function getEnvFeeds(): FeedConfig[] {
  try {
    const raw = process.env.DEFAULT_FEEDS;
    if (!raw) return [];
    const parsed = JSON.parse(raw) as FeedConfig[];
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((f) => typeof f?.url === 'string' && typeof f?.category === 'string');
  } catch {
    return [];
  }
}

