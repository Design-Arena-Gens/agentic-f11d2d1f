import { NextRequest, NextResponse } from 'next/server';
import Parser from 'rss-parser';
import { z } from 'zod';
import { DEFAULT_FEEDS, getEnvFeeds } from '@/lib/feeds';
import { AggregateRequestBody, AggregateResponseBody, FeedConfig, Opportunity } from '@/lib/types';
import { detectDeadline, detectLevel, detectLocation, inferTypeFromText, postProcess, toOpportunityId } from '@/lib/parse';
import { storage } from '@/lib/storage';

const parser = new Parser({
  timeout: 15000,
  headers: {
    'User-Agent': 'Agentic-Aggregator/1.0 (+https://agentic-f11d2d1f.vercel.app)',
  },
});

const BodySchema = z.object({
  feeds: z
    .array(z.object({ url: z.string().url(), category: z.enum(['scholarship', 'internship']), region: z.optional(z.enum(['europe', 'algeria', 'global'])), name: z.optional(z.string()) }))
    .optional(),
  query: z.string().optional(),
  types: z.array(z.enum(['scholarship', 'internship'])).optional(),
});

function filterByQuery(item: Opportunity, query?: string, types?: Array<'scholarship' | 'internship'>) {
  const q = (query || '').trim().toLowerCase();
  if (types && types.length > 0 && !types.includes(item.type)) return false;
  if (!q) return true;
  const hay = `${item.title} ${item.description || ''} ${item.location || ''} ${item.tags?.join(' ') || ''}`.toLowerCase();
  return hay.includes(q);
}

async function parseFeed(feed: FeedConfig): Promise<Opportunity[]> {
  try {
    const res = await parser.parseURL(feed.url);
    const items = (res.items || []).map((entry): Opportunity | null => {
      const title = entry.title || 'Untitled';
      const summary = [entry.contentSnippet, entry['content:encodedSnippet'] as string, entry.content].filter(Boolean).join('\n').slice(0, 2000);
      const publishedAt = entry.isoDate || entry.pubDate;
      const link = entry.link || '';
      const source = res.title || new URL(feed.url).hostname;
      const combined = `${title}\n${summary}\n${link}`;
      const inferredType = feed.category || inferTypeFromText(combined) || 'internship';
      const { location, remote } = detectLocation(combined);
      const level = inferredType === 'scholarship' ? detectLevel(combined) : undefined;
      const deadline = inferredType === 'scholarship' ? detectDeadline(combined) : undefined;
      const id = toOpportunityId({ source, link, title, publishedAt });
      const opp: Opportunity = postProcess({
        id,
        title,
        link,
        source,
        publishedAt,
        type: inferredType,
        location,
        remote,
        level,
        deadline,
        description: summary,
      });
      return opp;
    }).filter(Boolean) as Opportunity[];
    return items;
  } catch {
    return [];
  }
}

export async function POST(req: NextRequest) {
  const json = (await req.json().catch(() => ({}))) as AggregateRequestBody;
  const parse = BodySchema.safeParse(json);
  if (!parse.success) {
    return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
  }
  const userFeeds = parse.data.feeds || [];
  const feeds = [...DEFAULT_FEEDS, ...getEnvFeeds(), ...userFeeds];
  const batches = await Promise.allSettled(feeds.map((f) => parseFeed(f)));
  const allItems = batches.flatMap((b) => (b.status === 'fulfilled' ? b.value : []));

  // Heuristic filters for our target segments
  const segmented = allItems.filter((it) => {
    if (it.type === 'scholarship') {
      // Prefer Europe scholarships relevant to Algerian students
      const text = `${it.title} ${it.description || ''}`.toLowerCase();
      const mentionsScholarship = /scholarship|bourse|fellowship|grant|erasmus|daad/.test(text);
      const mentionsTarget = /algeria|algerian|maghreb|mena|north africa|africa|eu|europe|germany|france|italy|spain|netherlands|belgium|sweden|finland|denmark|norway|switzerland|austria|ireland|portugal|poland/.test(
        text,
      );
      return mentionsScholarship && mentionsTarget;
    }
    if (it.type === 'internship') {
      // Prefer CS internships in Algeria or remote-friendly
      const text = `${it.title} ${it.description || ''}`.toLowerCase();
      const mentionsIntern = /intern|stage|apprentice|trainee/.test(text);
      const mentionsCS = /computer|software|data|ai|ml|web|mobile|cloud|devops|cyber|security|backend|frontend|full[- ]stack/.test(text);
      const mentionsDZ = /algeria|algiers|oran|constantine|dz|alg?rie/.test(text);
      return mentionsIntern && mentionsCS && (mentionsDZ || it.remote === true);
    }
    return false;
  });

  // Save into storage for optional retrieval elsewhere (ephemeral if no Upstash)
  await storage.add(segmented);

  const filtered = segmented.filter((it) => filterByQuery(it, parse.data.query, parse.data.types));
  const response: AggregateResponseBody = {
    items: filtered,
    meta: { total: filtered.length, sources: feeds.length },
  };
  return NextResponse.json(response, { headers: { 'Cache-Control': 's-maxage=300, stale-while-revalidate=600' } });
}

export async function GET() {
  // Quick access to last cached/persisted items
  const items = await storage.list(200);
  const response: AggregateResponseBody = {
    items,
    meta: { total: items.length, sources: DEFAULT_FEEDS.length + getEnvFeeds().length },
  };
  return NextResponse.json(response, { headers: { 'Cache-Control': 's-maxage=120, stale-while-revalidate=600' } });
}

