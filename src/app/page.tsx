/* eslint-disable @next/next/no-img-element */
'use client';

import { useEffect, useMemo, useState } from 'react';
import { clsx } from 'clsx';
import { Filter } from 'lucide-react';
import type { Opportunity, OpportunityType, FeedConfig } from '@/lib/types';

type TabKey = 'scholarships' | 'internships' | 'sources' | 'submit' | 'telegram';

export default function Home() {
  const [tab, setTab] = useState<TabKey>('scholarships');
  const [items, setItems] = useState<Opportunity[]>([]);
  const [loading, setLoading] = useState(false);
  const [query, setQuery] = useState('');
  const [typesFilter, setTypesFilter] = useState<OpportunityType[]>([]);
  const [onlyAlgeria, setOnlyAlgeria] = useState(true);
  const [onlyRemote, setOnlyRemote] = useState(false);

  // Client-persisted sources and manual items
  const customFeeds: FeedConfig[] = useMemo(() => {
    try {
      const raw = localStorage.getItem('customFeeds');
      return raw ? (JSON.parse(raw) as FeedConfig[]) : [];
    } catch {
      return [];
    }
  }, []);
  const manualItems: Opportunity[] = useMemo(() => {
    try {
      const raw = localStorage.getItem('submittedItems');
      return raw ? (JSON.parse(raw) as Opportunity[]) : [];
    } catch {
      return [];
    }
  }, []);

  async function load() {
    setLoading(true);
    try {
      const res = await fetch('/api/aggregate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ feeds: customFeeds, query, types: typesFilter }),
      });
      const data = (await res.json()) as { items: Opportunity[] };
      setItems([...manualItems, ...data.items]);
    } catch {
      setItems([...manualItems]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const visible = items.filter((it) => {
    if (tab === 'scholarships' && it.type !== 'scholarship') return false;
    if (tab === 'internships' && it.type !== 'internship') return false;
    if (onlyAlgeria && !(it.location === 'Algeria' || it.description?.toLowerCase().includes('algeria'))) return false;
    if (onlyRemote && !it.remote) return false;
    if (query) {
      const hay = `${it.title} ${it.description || ''} ${it.location || ''} ${it.tags?.join(' ') || ''}`.toLowerCase();
      if (!hay.includes(query.toLowerCase())) return false;
    }
    return true;
  });

  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-950">
      <header className="sticky top-0 z-10 border-b bg-white/80 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
          <div className="flex items-center gap-3">
            <img src="/vercel.svg" alt="" className="h-5 w-5 opacity-70" />
            <h1 className="text-lg font-semibold">DZ Opportunities</h1>
          </div>
          <nav className="flex gap-1 rounded-full bg-zinc-100 p-1">
            {(
              [
                ['scholarships', 'Scholarships'],
                ['internships', 'Internships'],
                ['sources', 'Sources'],
                ['submit', 'Submit'],
                ['telegram', 'Telegram'],
              ] as Array<[TabKey, string]>
            ).map(([key, label]) => (
              <button
                key={key}
                onClick={() => setTab(key)}
                className={clsx(
                  'rounded-full px-3 py-1 text-sm transition-colors',
                  tab === key ? 'bg-white shadow-sm' : 'text-zinc-600 hover:text-zinc-900',
                )}
              >
                {label}
              </button>
            ))}
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-6">
        {tab === 'scholarships' || tab === 'internships' ? (
          <section>
            <div className="mb-4 flex flex-wrap items-center gap-2">
              <div className="relative flex-1 min-w-[220px]">
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') load();
                  }}
                  placeholder="Search keywords..."
                  className="w-full rounded-md border border-zinc-200 bg-white px-3 py-2 text-sm outline-none ring-0 placeholder:text-zinc-400 focus:border-zinc-300"
                />
                <button
                  onClick={() => load()}
                  className="absolute right-1 top-1 rounded-md bg-zinc-900 px-3 py-1.5 text-xs font-medium text-white"
                >
                  Search
                </button>
              </div>
              <label className="flex items-center gap-2 rounded-md border border-zinc-200 bg-white px-3 py-2 text-sm">
                <input type="checkbox" checked={onlyAlgeria} onChange={(e) => setOnlyAlgeria(e.target.checked)} />
                Only Algeria-related
              </label>
              <label className="flex items-center gap-2 rounded-md border border-zinc-200 bg-white px-3 py-2 text-sm">
                <input type="checkbox" checked={onlyRemote} onChange={(e) => setOnlyRemote(e.target.checked)} />
                Remote only
              </label>
              <button
                onClick={() => load()}
                className="ml-auto inline-flex items-center gap-2 rounded-md border border-zinc-200 bg-white px-3 py-2 text-sm hover:bg-zinc-50"
              >
                <Filter className="h-4 w-4" />
                Refresh
              </button>
            </div>
            {loading ? (
              <div className="grid gap-3 md:grid-cols-2">
                {Array.from({ length: 6 }).map((_, i) => (
                  <div key={i} className="h-28 animate-pulse rounded-md border border-zinc-200 bg-zinc-100" />
                ))}
              </div>
            ) : (
              <div className="grid gap-4 md:grid-cols-2">
                {visible.map((it) => (
                  <article key={it.id} className="group rounded-lg border border-zinc-200 bg-white p-4 transition-shadow hover:shadow-sm">
                    <div className="mb-1 flex items-center justify-between gap-3">
                      <span
                        className={clsx(
                          'inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase',
                          it.type === 'scholarship' ? 'bg-emerald-50 text-emerald-700' : 'bg-indigo-50 text-indigo-700',
                        )}
                      >
                        {it.type}
                      </span>
                      <span className="text-xs text-zinc-500">{it.publishedAt ? new Date(it.publishedAt).toLocaleDateString() : ''}</span>
                    </div>
                    <h3 className="mb-1 line-clamp-2 font-medium leading-snug">{it.title}</h3>
                    <p className="mb-2 line-clamp-3 text-sm text-zinc-600">{it.description}</p>
                    <div className="mb-3 flex flex-wrap items-center gap-2 text-xs text-zinc-600">
                      {it.location && <span className="rounded bg-zinc-100 px-2 py-0.5">?? {it.location}</span>}
                      {it.remote && <span className="rounded bg-zinc-100 px-2 py-0.5">?? Remote</span>}
                      {it.level && <span className="rounded bg-zinc-100 px-2 py-0.5">?? {it.level}</span>}
                      {it.deadline && <span className="rounded bg-zinc-100 px-2 py-0.5">? {it.deadline}</span>}
                    </div>
                    <div className="flex items-center gap-2">
                      {it.link && (
                        <a
                          href={it.link}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex rounded-md bg-zinc-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-zinc-800"
                        >
                          Open
                        </a>
                      )}
                      <button
                        onClick={() => {
                          const savedRaw = localStorage.getItem('savedIds') || '[]';
                          const saved = new Set<string>(JSON.parse(savedRaw));
                          saved.add(it.id);
                          localStorage.setItem('savedIds', JSON.stringify(Array.from(saved)));
                        }}
                        className="rounded-md border border-zinc-200 bg-white px-3 py-1.5 text-xs hover:bg-zinc-50"
                      >
                        Save
                      </button>
                    </div>
                  </article>
                ))}
                {visible.length === 0 && !loading && <div className="text-sm text-zinc-600">No results yet. Try Refresh.</div>}
              </div>
            )}
          </section>
        ) : null}

        {tab === 'sources' ? <Sources /> : null}
        {tab === 'submit' ? <Submit /> : null}
        {tab === 'telegram' ? <TelegramHelp /> : null}
      </main>
      <footer className="border-t py-6 text-center text-xs text-zinc-500">
        Built for Algerian students and CS juniors. No LinkedIn scraping. RSS, Telegram, and manual submissions only.
      </footer>
    </div>
  );
}

function Sources() {
  const [feeds, setFeeds] = useState<FeedConfig[]>(() => {
    try {
      const raw = localStorage.getItem('customFeeds');
      return raw ? (JSON.parse(raw) as FeedConfig[]) : [];
    } catch {
      return [];
    }
  });
  const [url, setUrl] = useState('');
  const [category, setCategory] = useState<OpportunityType>('internship');
  return (
    <section className="max-w-2xl">
      <h2 className="mb-3 text-lg font-semibold">Custom Sources (RSS)</h2>
      <div className="mb-3 flex flex-wrap gap-2">
        <input
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="https://example.com/feed"
          className="min-w-[240px] flex-1 rounded-md border border-zinc-200 bg-white px-3 py-2 text-sm"
        />
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value as OpportunityType)}
          className="rounded-md border border-zinc-200 bg-white px-3 py-2 text-sm"
        >
          <option value="internship">Internship</option>
          <option value="scholarship">Scholarship</option>
        </select>
        <button
          onClick={() => {
            if (!url) return;
            const next = [...feeds, { url, category }];
            setFeeds(next);
            localStorage.setItem('customFeeds', JSON.stringify(next));
            setUrl('');
          }}
          className="rounded-md bg-zinc-900 px-3 py-2 text-sm font-medium text-white"
        >
          Add
        </button>
      </div>
      <ul className="space-y-2">
        {feeds.map((f, idx) => (
          <li key={`${f.url}-${idx}`} className="flex items-center justify-between rounded-md border border-zinc-200 bg-white p-3 text-sm">
            <div className="truncate">
              <span className="mr-2 rounded bg-zinc-100 px-2 py-0.5 text-[10px] uppercase">{f.category}</span>
              <span className="text-zinc-700">{f.url}</span>
            </div>
            <button
              onClick={() => {
                const next = feeds.filter((_, i) => i !== idx);
                setFeeds(next);
                localStorage.setItem('customFeeds', JSON.stringify(next));
              }}
              className="rounded-md border border-zinc-200 bg-white px-2 py-1 text-xs hover:bg-zinc-50"
            >
              Remove
            </button>
          </li>
        ))}
        {feeds.length === 0 && <div className="text-sm text-zinc-600">No custom sources yet.</div>}
      </ul>
    </section>
  );
}

function Submit() {
  const [title, setTitle] = useState('');
  const [link, setLink] = useState('');
  const [type, setType] = useState<OpportunityType>('internship');
  const [desc, setDesc] = useState('');
  const [loc, setLoc] = useState('Algeria');

  return (
    <section className="max-w-2xl">
      <h2 className="mb-3 text-lg font-semibold">Submit Opportunity (Manual)</h2>
      <div className="space-y-3">
        <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Title" className="w-full rounded-md border border-zinc-200 bg-white px-3 py-2 text-sm" />
        <input value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://..." className="w-full rounded-md border border-zinc-200 bg-white px-3 py-2 text-sm" />
        <select value={type} onChange={(e) => setType(e.target.value as OpportunityType)} className="w-full rounded-md border border-zinc-200 bg-white px-3 py-2 text-sm">
          <option value="internship">Internship (CS)</option>
          <option value="scholarship">Scholarship</option>
        </select>
        <input value={loc} onChange={(e) => setLoc(e.target.value)} placeholder="Location (e.g., Algeria, Europe, Remote)" className="w-full rounded-md border border-zinc-200 bg-white px-3 py-2 text-sm" />
        <textarea value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="Short description" className="h-24 w-full rounded-md border border-zinc-200 bg-white px-3 py-2 text-sm" />
        <button
          onClick={() => {
            if (!title) return;
            const now = new Date().toISOString();
            const opp: Opportunity = {
              id: `manual_${Date.now()}`,
              title,
              link,
              source: 'Manual',
              publishedAt: now,
              type,
              location: loc,
              description: desc,
              remote: /remote/i.test(loc),
            };
            const raw = localStorage.getItem('submittedItems') || '[]';
            const arr = JSON.parse(raw) as Opportunity[];
            arr.unshift(opp);
            localStorage.setItem('submittedItems', JSON.stringify(arr));
            setTitle('');
            setLink('');
            setDesc('');
          }}
          className="rounded-md bg-emerald-600 px-3 py-2 text-sm font-medium text-white hover:bg-emerald-500"
        >
          Submit
        </button>
      </div>
    </section>
  );
}

function TelegramHelp() {
  const secretConfigured = typeof window !== 'undefined' ? Boolean(process.env.NEXT_PUBLIC_TELEGRAM_SECRET_SET) : false;
  const webhookUrl = 'https://agentic-f11d2d1f.vercel.app/api/telegram?secret=YOUR_SECRET';
  return (
    <section className="max-w-2xl text-sm leading-relaxed text-zinc-700">
      <h2 className="mb-2 text-lg font-semibold">Telegram Integration</h2>
      <p className="mb-2">
        Add your bot to channels you control and set the webhook to this endpoint. Messages will be parsed (no LinkedIn links) and inserted into the feed.
      </p>
      <ul className="mb-3 list-disc pl-5">
        <li>Create a bot via <span className="font-medium">BotFather</span> and get the token.</li>
        <li>Set Vercel environment variable <code>TELEGRAM_WEBHOOK_SECRET</code> to a strong string.</li>
        <li>Set webhook URL to: <code>{webhookUrl}</code></li>
        <li>Then post opportunities in your channel; they will appear here automatically.</li>
      </ul>
      <p className="text-xs text-zinc-500">Note: Persistence uses Upstash Redis if configured, otherwise in-memory cache.</p>
    </section>
  );
}
