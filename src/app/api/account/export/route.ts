import { NextRequest, NextResponse } from 'next/server';
import { authenticateRequest, checkRateLimit, rateLimitExceeded } from '@/lib/apiAuth';
import { getAdminClient } from '@/lib/planServer';

/** Tables that belong to a user through a user_id column. */
const USER_TABLES = [
  'trades',
  'trade_notes',
  'tags',
  'strategies',
  'trading_accounts',
  'open_positions',
  'import_history',
  'backtest_sessions',
  'backtest_trades',
  'feature_waitlist',
  'daily_journals',
] as const;

/** Columns never included in an export. */
const SECRET_COLUMNS: Record<string, string[]> = {
  trading_accounts: ['password'],
};

/**
 * GET /api/account/export
 * Downloads everything stored for the signed-in user as one JSON file.
 * Available on every plan: people can always take their data with them.
 */
export async function GET(req: NextRequest) {
  const auth = await authenticateRequest(req);
  if ('error' in auth && auth.error) return auth.error;
  const user = auth.user!;

  const { allowed, resetIn } = checkRateLimit(`export:${user.id}`, 3, 60_000);
  if (!allowed) return rateLimitExceeded(resetIn);

  const admin = getAdminClient();
  if (!admin) return NextResponse.json({ error: 'Export is not available right now.' }, { status: 503 });

  const result: Record<string, unknown> = {
    exported_at: new Date().toISOString(),
    account: { id: user.id, email: user.email, created_at: user.created_at },
  };

  const { data: profile } = await admin
    .from('profiles')
    .select('username, full_name, email, avatar_url, subscription_tier, subscription_status, settings, created_at, updated_at')
    .eq('id', user.id)
    .maybeSingle();
  result.profile = profile ?? null;

  for (const table of USER_TABLES) {
    const rows: Record<string, unknown>[] = [];
    // Page through large tables.
    for (let from = 0; ; from += 1000) {
      const { data, error } = await admin.from(table).select('*').eq('user_id', user.id).range(from, from + 999);
      if (error) break; // table may not exist in every installation
      rows.push(...((data as Record<string, unknown>[]) ?? []));
      if (!data || data.length < 1000) break;
    }
    const hidden = SECRET_COLUMNS[table] ?? [];
    result[table] = rows.map((row) => {
      const copy = { ...row };
      hidden.forEach((col) => delete copy[col]);
      return copy;
    });
  }

  // trade_tags has no user_id; keep the links for this user's trades only.
  const tradeIds = (result.trades as { id: string }[]).map((t) => t.id);
  const tradeTags: unknown[] = [];
  for (let i = 0; i < tradeIds.length; i += 500) {
    const { data } = await admin.from('trade_tags').select('*').in('trade_id', tradeIds.slice(i, i + 500));
    if (data) tradeTags.push(...data);
  }
  result.trade_tags = tradeTags;

  const date = new Date().toISOString().slice(0, 10);
  return new NextResponse(JSON.stringify(result, null, 2), {
    status: 200,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Disposition': `attachment; filename="tradetrackr-export-${date}.json"`,
      'Cache-Control': 'no-store',
    },
  });
}
