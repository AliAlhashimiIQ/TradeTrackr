import { chunk, fetchAllRows } from '@/lib/fetchAllRows';
import { NextRequest, NextResponse } from 'next/server';
import type { SupabaseClient } from '@supabase/supabase-js';
import { authenticateRequest, checkRateLimit, rateLimitExceeded } from '@/lib/apiAuth';
import { getAdminClient } from '@/lib/planServer';
import { getStripe } from '@/lib/stripe';

const BUCKETS = ['avatars', 'trade-screenshots', 'trade-videos'];

const USER_TABLES = [
  'backtest_trades',
  'backtest_sessions',
  'trade_notes',
  'open_positions',
  'import_history',
  'trades',
  'tags',
  'strategies',
  'trading_accounts',
  'feature_waitlist',
  'daily_journals',
];

/** Every file path under a folder, walking sub-folders. */
async function listFiles(admin: SupabaseClient, bucket: string, prefix: string, depth = 0): Promise<string[]> {
  if (depth > 6) return [];
  const { data, error } = await admin.storage.from(bucket).list(prefix, { limit: 1000 });
  if (error || !data) return [];
  const paths: string[] = [];
  for (const item of data) {
    const path = `${prefix}/${item.name}`;
    // Folders come back without an id.
    if (item.id === null || item.id === undefined) paths.push(...(await listFiles(admin, bucket, path, depth + 1)));
    else paths.push(path);
  }
  return paths;
}

/**
 * DELETE /api/account   body: { confirm: "DELETE" }
 * Cancels any subscription, deletes the user's files and rows, then the login itself.
 */
export async function DELETE(req: NextRequest) {
  const auth = await authenticateRequest(req);
  if ('error' in auth && auth.error) return auth.error;
  const user = auth.user!;

  const { allowed, resetIn } = checkRateLimit(`delete:${user.id}`, 3, 60_000);
  if (!allowed) return rateLimitExceeded(resetIn);

  let body: { confirm?: unknown } = {};
  try {
    body = await req.json();
  } catch {
    /* handled below */
  }
  if (body.confirm !== 'DELETE') {
    return NextResponse.json({ error: 'Type DELETE to confirm.' }, { status: 400 });
  }

  const admin = getAdminClient();
  if (!admin) return NextResponse.json({ error: 'Account deletion is not available right now.' }, { status: 503 });

  // 1. Stop billing first so a deleted account is never charged again.
  const { data: profile } = await admin
    .from('profiles')
    .select('stripe_customer_id, stripe_subscription_id, subscription_status')
    .eq('id', user.id)
    .maybeSingle();

  const stripe = getStripe();
  if (profile?.stripe_customer_id && stripe) {
    try {
      const subs = await stripe.subscriptions.list({ customer: profile.stripe_customer_id, status: 'all', limit: 20 });
      for (const sub of subs.data) {
        if (!['canceled', 'incomplete_expired'].includes(sub.status)) await stripe.subscriptions.cancel(sub.id);
      }
      await stripe.customers.del(profile.stripe_customer_id);
    } catch (error) {
      console.error('[account/delete] Stripe cleanup failed', error instanceof Error ? error.message : error);
      return NextResponse.json(
        { error: 'We could not cancel your subscription automatically. Please contact support and we will delete your account.' },
        { status: 502 }
      );
    }
  }

  // 2. Files.
  for (const bucket of BUCKETS) {
    const paths = await listFiles(admin, bucket, user.id);
    for (let i = 0; i < paths.length; i += 100) {
      await admin.storage.from(bucket).remove(paths.slice(i, i + 100));
    }
  }

  // 3. Rows. Most tables cascade from auth.users, but delete explicitly in case one doesn't.
  const trades = await fetchAllRows<{ id: string }>((from, to) =>
    admin.from('trades').select('id').eq('user_id', user.id).order('id').range(from, to)
  );
  for (const ids of chunk(trades.map((t) => t.id))) {
    await admin.from('trade_tags').delete().in('trade_id', ids);
  }
  for (const table of USER_TABLES) {
    await admin.from(table).delete().eq('user_id', user.id);
  }
  await admin.from('profiles').delete().eq('id', user.id);

  // 4. The login.
  const { error } = await admin.auth.admin.deleteUser(user.id);
  if (error) {
    console.error('[account/delete] auth user deletion failed', error.message);
    return NextResponse.json({ error: 'Your data was deleted but your login could not be removed. Please contact support.' }, { status: 500 });
  }

  return NextResponse.json({ deleted: true });
}
