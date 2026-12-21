import { timingSafeEqual } from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { fetchAllRows } from '@/lib/fetchAllRows';
import { calculateMistakeCost } from '@/lib/mistakeCost';
import { OPENAI_MODEL } from '@/lib/openaiModel';
import { hasFeature, resolvePlan } from '@/lib/plans';
import { getAdminClient } from '@/lib/planServer';
import type { ProfileSettings } from '@/lib/profileSettings';
import { buildDigest, type DigestTrade } from '@/lib/weeklyDigest';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;

const DAY = 86_400_000;

function authorised(req: NextRequest): boolean {
  const secret = process.env.CRON_SECRET;
  const given = req.headers.get('authorization')?.replace(/^Bearer /, '') ?? '';
  if (!secret || given.length !== secret.length) return false;
  return timingSafeEqual(Buffer.from(given), Buffer.from(secret));
}

/** Two plain sentences, or nothing: the email reads fine without them. */
async function coachNote(trades: DigestTrade[]): Promise<string | undefined> {
  const key = process.env.OPENAI_API_KEY;
  if (!key) return undefined;
  const cost = calculateMistakeCost(trades);
  try {
    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
      body: JSON.stringify({
        model: OPENAI_MODEL,
        max_tokens: 160,
        temperature: 0.4,
        messages: [
          {
            role: 'system',
            content:
              'You coach traders on discipline. Reply with at most two short, plain sentences: what stood out in the week, and one thing to do next week. Use only the figures given. No greeting, no markdown, no market predictions.',
          },
          {
            role: 'user',
            content: JSON.stringify({
              trades: trades.length,
              net: Math.round(cost.net),
              netWithoutMistakes: Math.round(cost.cleanNet),
              mistakes: cost.lines.slice(0, 5).map(l => ({ name: l.mistake, trades: l.trades, net: Math.round(l.net) })),
            }),
          },
        ],
      }),
    });
    if (!res.ok) {
      console.error('Weekly digest: OpenAI answered', res.status);
      return undefined;
    }
    const data: { choices?: { message?: { content?: string } }[] } = await res.json();
    return data.choices?.[0]?.message?.content?.trim() || undefined;
  } catch (error) {
    console.error('Weekly digest: coach note failed', error);
    return undefined;
  }
}

async function run(req: NextRequest) {
  if (!authorised(req)) return NextResponse.json({ error: 'Not allowed.' }, { status: 401 });

  const supabase = getAdminClient();
  const resendKey = process.env.RESEND_API_KEY;
  if (!supabase) return NextResponse.json({ error: 'SUPABASE_SERVICE_ROLE_KEY is not set.' }, { status: 503 });
  if (!resendKey) return NextResponse.json({ error: 'RESEND_API_KEY is not set, so no email can be sent.' }, { status: 503 });

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || req.nextUrl.origin;
  const now = Date.now();
  const since = new Date(now - 7 * DAY);
  const day = (d: Date) => d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
  const period = `${day(since)} to ${day(new Date(now - DAY))}`;

  try {
    const [profiles, trades] = await Promise.all([
      fetchAllRows((from, to) =>
        supabase.from('profiles').select('id, email, full_name, settings, subscription_tier, subscription_status').order('id').range(from, to)
      ),
      fetchAllRows((from, to) =>
        supabase
          .from('trades')
          .select('id, user_id, profit_loss, mistakes')
          .or(`exit_time.gte.${since.toISOString()},and(exit_time.is.null,entry_time.gte.${since.toISOString()})`)
          .order('id')
          .range(from, to)
      ),
    ]);

    const byUser = new Map<string, DigestTrade[]>();
    for (const t of trades) {
      const list = byUser.get(t.user_id) ?? [];
      list.push({ profit_loss: Number(t.profit_loss) || 0, mistakes: t.mistakes });
      byUser.set(t.user_id, list);
    }

    let sent = 0;
    let failed = 0;
    let skipped = 0;
    for (const profile of profiles) {
      const own = byUser.get(profile.id);
      const settings = (profile.settings ?? {}) as ProfileSettings;
      if (!own || !profile.email || settings.weeklyReport === false) {
        skipped += 1;
        continue;
      }
      const plan = resolvePlan(profile.subscription_tier, profile.subscription_status);
      const digest = buildDigest({
        name: profile.full_name,
        trades: own,
        period,
        siteUrl,
        coachNote: hasFeature(plan, 'aiCoach') ? await coachNote(own) : undefined,
      });
      try {
        const res = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${resendKey}` },
          body: JSON.stringify({ from: process.env.EMAIL_FROM || 'TradeTrackr <onboarding@resend.dev>', to: profile.email, ...digest }),
        });
        if (!res.ok) throw new Error(`Resend answered ${res.status}`);
        sent += 1;
      } catch (error) {
        failed += 1;
        // The user id is enough to look into it; keep addresses out of the logs.
        console.error('Weekly digest: could not send to user', profile.id, error);
      }
    }
    return NextResponse.json({ success: failed === 0, sent, failed, skipped });
  } catch (error) {
    console.error('Weekly digest failed', error);
    return NextResponse.json({ error: 'The weekly digest failed. See the server log.' }, { status: 500 });
  }
}

export { run as GET, run as POST };
