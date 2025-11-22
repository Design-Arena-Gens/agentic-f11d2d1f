import { NextRequest, NextResponse } from 'next/server';
import { extractFirstUrl, inferTypeFromText, detectLocation, detectLevel, detectDeadline, toOpportunityId, postProcess } from '@/lib/parse';
import { Opportunity, TelegramUpdate } from '@/lib/types';
import { storage } from '@/lib/storage';

export async function GET() {
  const hasSecret = !!process.env.TELEGRAM_WEBHOOK_SECRET;
  return NextResponse.json({
    ok: true,
    message: 'Telegram webhook endpoint is ready.',
    requireSecret: true,
    hasSecretConfigured: hasSecret,
    howTo:
      'Set TELEGRAM_WEBHOOK_SECRET env. Then set Telegram webhook URL to https://<your-domain>/api/telegram?secret=YOUR_SECRET using Bot API setWebhook.',
  });
}

export async function POST(req: NextRequest) {
  const secret = req.nextUrl.searchParams.get('secret');
  const configured = process.env.TELEGRAM_WEBHOOK_SECRET;
  if (!configured || !secret || secret !== configured) {
    return NextResponse.json({ ok: false, error: 'Unauthorized' }, { status: 401 });
  }
  const update = (await req.json().catch(() => null)) as TelegramUpdate | null;
  if (!update) return NextResponse.json({ ok: false }, { status: 400 });
  const msg = update.channel_post || update.message;
  const text = msg?.text || msg?.caption || '';
  if (!text) return NextResponse.json({ ok: true });

  // Ignore LinkedIn content to respect ToS
  if (text.toLowerCase().includes('linkedin.com')) {
    return NextResponse.json({ ok: true, ignored: 'linkedin' });
  }

  const firstUrl = extractFirstUrl(text);
  const type = inferTypeFromText(text) || 'internship';
  const { location, remote } = detectLocation(text);
  const level = type === 'scholarship' ? detectLevel(text) : undefined;
  const deadline = type === 'scholarship' ? detectDeadline(text) : undefined;

  const title = text.split('\n')[0]?.slice(0, 140) || 'Telegram Opportunity';
  const source = msg?.chat?.title || msg?.chat?.username || 'Telegram';
  const publishedAt = new Date((msg?.date || Math.floor(Date.now() / 1000)) * 1000).toISOString();

  const opp: Opportunity = postProcess({
    id: toOpportunityId({ source, link: firstUrl, title, publishedAt }),
    title,
    link: firstUrl || '',
    source,
    publishedAt,
    type,
    location,
    remote,
    level,
    deadline,
    description: text.slice(0, 2000),
  });

  await storage.add([opp]);
  return NextResponse.json({ ok: true });
}

