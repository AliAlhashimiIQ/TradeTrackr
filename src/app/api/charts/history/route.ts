import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '@supabase/ssr';
import { checkRateLimit, rateLimitExceeded } from '@/lib/apiAuth';
import { baseSymbol } from '@/lib/forexUtils';

export const dynamic = 'force-dynamic';

interface Candle { time: number; open: number; high: number; low: number; close: number }

interface Feed {
  symbol: string;
  /** Set when the prices belong to a related market, e.g. "gold futures". */
  proxy?: string;
  /** Brings a fund's price to the level of its index. */
  scale?: number;
}

const INTERVALS: Record<string, string> = { '1m': '1min', '5m': '5min', '15m': '15min', '1h': '1h', '4h': '4h', '1d': '1day' };

type Index = 'dow' | 'nasdaq' | 'sp500' | 'dax' | 'ftse';
const INDEX_NAMES: [RegExp, Index][] = [
  [/^(US30|DJ30|DOW30|YMF?$)/, 'dow'],
  [/^(NAS100|NDX|USTEC|US100|NASDAQ|NQF?$)/, 'nasdaq'],
  [/^(SPX|US500|ESF?$)/, 'sp500'],
  [/^(GER|DE)(30|40)|^DAX/, 'dax'],
  [/^UK100/, 'ftse'],
];

const YAHOO_INDEX: Record<Index, Feed> = {
  dow: { symbol: 'YM=F', proxy: 'Dow futures' },
  nasdaq: { symbol: 'NQ=F', proxy: 'Nasdaq 100 futures' },
  sp500: { symbol: 'ES=F', proxy: 'S&P 500 futures' },
  dax: { symbol: '^GDAXI' },
  ftse: { symbol: '^FTSE' },
};

const TWELVE_INDEX: Record<Index, Feed[]> = {
  dow: [{ symbol: 'DJI' }, { symbol: 'DIA', proxy: 'the DIA fund, scaled up', scale: 100 }],
  nasdaq: [{ symbol: 'NDX' }, { symbol: 'QQQ', proxy: 'the QQQ fund, scaled up', scale: 40 }],
  sp500: [{ symbol: 'SPX' }, { symbol: 'SPY', proxy: 'the SPY fund, scaled up', scale: 10 }],
  dax: [{ symbol: 'DAX' }],
  ftse: [{ symbol: 'FTSE' }],
};

const findIndex = (base: string) => INDEX_NAMES.find(([pattern]) => pattern.test(base))?.[1];
const cryptoBase = (base: string) => base.match(/^(BTC|ETH|SOL|ADA|DOT|DOGE|XRP|LTC|LINK|BNB|AVAX)(USD|USDT)$/)?.[1];

function yahooFeeds(base: string): Feed[] {
  const index = findIndex(base);
  if (index) return [YAHOO_INDEX[index]];
  if (/^(XAUUSD|XAU|GOLD)$/.test(base)) return [{ symbol: 'GC=F', proxy: 'gold futures' }];
  if (/^(XAGUSD|XAG|SILVER)$/.test(base)) return [{ symbol: 'SI=F', proxy: 'silver futures' }];
  const coin = cryptoBase(base);
  if (coin) return [{ symbol: `${coin}-USD` }];
  if (/^[A-Z]{6}$/.test(base)) return [{ symbol: `${base}=X` }];
  return [{ symbol: base }];
}

function twelveFeeds(base: string): Feed[] {
  const index = findIndex(base);
  if (index) return TWELVE_INDEX[index];
  if (/^(XAUUSD|XAU|GOLD)$/.test(base)) return [{ symbol: 'XAU/USD' }];
  if (/^(XAGUSD|XAG|SILVER)$/.test(base)) return [{ symbol: 'XAG/USD' }];
  const coin = cryptoBase(base);
  if (coin) return [{ symbol: `${coin}/USD` }];
  if (/^[A-Z]{6}$/.test(base)) return [{ symbol: `${base.slice(0, 3)}/${base.slice(3)}` }];
  return [{ symbol: base }];
}

const usable = (c: Candle) => [c.time, c.open, c.high, c.low, c.close].every(Number.isFinite) && c.close > 0;
const ascending = (a: Candle, b: Candle) => a.time - b.time;
const utc = (seconds: number) => new Date(seconds * 1000).toISOString().slice(0, 19).replace('T', ' ');

interface TwelveReply { status?: string; message?: string; values?: Record<'datetime' | 'open' | 'high' | 'low' | 'close', string>[] }

async function fromTwelve(feed: Feed, interval: string, start: number | null, end: number | null, key: string): Promise<Candle[]> {
  const query = new URLSearchParams({ symbol: feed.symbol, interval: INTERVALS[interval], outputsize: '5000', timezone: 'UTC' });
  if (start) query.set('start_date', utc(start));
  if (end) query.set('end_date', utc(end));
  const res = await fetch(`https://api.twelvedata.com/time_series?${query}`, { headers: { Authorization: `apikey ${key}` }, next: { revalidate: 60 } });
  if (!res.ok) return [];
  const body: TwelveReply = await res.json();
  if (body.status !== 'ok' || !body.values) {
    console.warn(`Twelve Data has no ${feed.symbol} ${interval}:`, body.message);
    return [];
  }
  const scale = feed.scale ?? 1;
  return body.values
    .map(v => ({
      time: Date.parse(`${v.datetime.includes(' ') ? v.datetime.replace(' ', 'T') : `${v.datetime}T00:00:00`}Z`) / 1000,
      open: Number(v.open) * scale,
      high: Number(v.high) * scale,
      low: Number(v.low) * scale,
      close: Number(v.close) * scale,
    }))
    .filter(usable)
    .sort(ascending);
}

interface YahooReply {
  chart?: { result?: { timestamp?: number[]; indicators?: { quote?: Partial<Record<'open' | 'high' | 'low' | 'close', (number | null)[]>>[] } }[] };
}

async function fromYahoo(feed: Feed, interval: string, start: number | null, end: number | null): Promise<Candle[]> {
  const query = new URLSearchParams({ interval: interval === '4h' ? '1h' : interval });
  if (start) query.set('period1', String(start));
  if (end) query.set('period2', String(end));
  const res = await fetch(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(feed.symbol)}?${query}`, {
    headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)', Accept: 'application/json' },
    next: { revalidate: 60 },
  });
  if (!res.ok) {
    console.warn(`Yahoo has no ${feed.symbol} ${interval}: status ${res.status}`);
    return [];
  }
  const result = ((await res.json()) as YahooReply).chart?.result?.[0];
  const quote = result?.indicators?.quote?.[0];
  if (!result?.timestamp || !quote) return [];
  const read = (values: (number | null)[] | undefined, i: number) => values?.[i] ?? NaN;
  const candles = result.timestamp
    .map((time, i) => ({ time, open: read(quote.open, i), high: read(quote.high, i), low: read(quote.low, i), close: read(quote.close, i) }))
    .filter(usable)
    .sort(ascending);
  return interval === '4h' ? joinHours(candles) : candles;
}

function joinHours(hours: Candle[]): Candle[] {
  const joined: Candle[] = [];
  for (const h of hours) {
    const time = h.time - (h.time % 14_400);
    const last = joined[joined.length - 1];
    if (last?.time === time) {
      last.high = Math.max(last.high, h.high);
      last.low = Math.min(last.low, h.low);
      last.close = h.close;
    } else {
      joined.push({ ...h, time });
    }
  }
  return joined;
}

const seconds = (value: string | null) => {
  const n = Number(value);
  return value && Number.isFinite(n) && n > 0 ? Math.floor(n) : null;
};

/** Past prices for one market. Twelve Data when a key is set, otherwise Yahoo. */
export async function GET(req: NextRequest) {
  try {
    const store = cookies();
    const supabase = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
      cookies: { getAll: () => store.getAll(), setAll: () => undefined },
    });
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: 'Sign in to see prices.' }, { status: 401 });

    const { allowed, resetIn } = checkRateLimit(user.id, 40, 60_000);
    if (!allowed) return rateLimitExceeded(resetIn);

    const { searchParams } = req.nextUrl;
    const symbol = searchParams.get('symbol') ?? '';
    const interval = searchParams.get('interval') ?? '15m';
    const start = seconds(searchParams.get('start'));
    const end = seconds(searchParams.get('end'));
    const base = baseSymbol(symbol);
    if (!base) return NextResponse.json({ error: 'A symbol is needed.' }, { status: 400 });
    if (!INTERVALS[interval]) return NextResponse.json({ error: 'This candle length is not supported.' }, { status: 400 });

    const key = process.env.TWELVE_DATA_API_KEY;
    const attempts: { feed: Feed; load: () => Promise<Candle[]> }[] = [
      ...(key && key !== 'your_api_key_here' ? twelveFeeds(base).map(feed => ({ feed, load: () => fromTwelve(feed, interval, start, end, key) })) : []),
      ...yahooFeeds(base).map(feed => ({ feed, load: () => fromYahoo(feed, interval, start, end) })),
    ];

    let failures = 0;
    for (const { feed, load } of attempts) {
      try {
        const data = await load();
        if (data.length) return NextResponse.json({ symbol, data, proxy: feed.proxy ?? null });
      } catch (error) {
        failures += 1;
        console.error(`Price history for ${feed.symbol} failed:`, error);
      }
    }
    if (failures === attempts.length) return NextResponse.json({ error: 'Price data is not reachable right now.' }, { status: 502 });
    return NextResponse.json({ symbol, data: [], proxy: null });
  } catch (error) {
    console.error('Price history failed:', error);
    return NextResponse.json({ error: 'Could not load prices.' }, { status: 500 });
  }
}
