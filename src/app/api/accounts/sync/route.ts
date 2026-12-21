import { NextRequest, NextResponse } from 'next/server';
import { authenticateRequest, checkRateLimit, rateLimitExceeded } from '@/lib/apiAuth';
import { requireFeature } from '@/lib/planServer';
import { createClient } from '@supabase/supabase-js';
import { performAccountSync } from './syncHelper';

// Initialize Supabase service role client to insert/update across constraints if needed
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://placeholder.supabase.co';
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || 'placeholder';
const supabase = createClient(supabaseUrl, supabaseServiceKey);

/** Lets the accounts page say up front whether broker sync can work on this server. */
export async function GET(request: NextRequest) {
  const auth = await authenticateRequest(request);
  if ('error' in auth && auth.error) return auth.error;
  return NextResponse.json({ available: Boolean(process.env.META_API_TOKEN?.trim() && process.env.DB_ENCRYPTION_KEY) });
}

export async function POST(request: NextRequest) {
  const auth = await authenticateRequest(request);
  if ('error' in auth && auth.error) return auth.error;

  const userId = auth.user!.id;

  // Rate Limit: 3 syncs per minute
  const limit = checkRateLimit(userId, 3, 60_000);
  if (!limit.allowed) {
    return rateLimitExceeded(limit.resetIn);
  }

  const planBlock = await requireFeature(userId, 'brokerSync');
  if (planBlock) return planBlock;

  const metaApiToken = process.env.META_API_TOKEN?.trim();
  if (!metaApiToken) {
    return NextResponse.json({ 
      error: 'Broker sync is not set up on this server yet. Import a statement instead.'
    }, { status: 500 });
  }

  try {
    const body = await request.json();
    const { accountId, all } = body;

    let accountsToSync = [];

    if (all) {
      const { data, error } = await supabase
        .from('trading_accounts')
        .select('*')
        .eq('user_id', userId)
        .eq('connection_type', 'API');

      if (error) throw error;
      accountsToSync = data || [];
    } else {
      if (!accountId) {
        return NextResponse.json({ error: 'accountId is required' }, { status: 400 });
      }
      const { data, error } = await supabase
        .from('trading_accounts')
        .select('*')
        .eq('id', accountId)
        .eq('user_id', userId)
        .single();

      if (error) throw error;
      if (!data) {
        return NextResponse.json({ error: 'Trading account not found' }, { status: 404 });
      }
      if (data.connection_type !== 'API') {
        return NextResponse.json({ error: 'This account is tracked by hand, so there is no broker to sync with.' }, { status: 400 });
      }
      accountsToSync = [data];
    }

    if (accountsToSync.length === 0) {
      return NextResponse.json({
        success: true,
        message: 'No accounts to sync',
        results: [],
      });
    }

    const syncResults = [];

    for (const account of accountsToSync) {
      const syncRes = await performAccountSync(account, userId);
      syncResults.push({
        accountId: account.id,
        name: account.name,
        status: syncRes.status,
        imported: syncRes.imported,
        skipped: syncRes.skipped,
        balance: syncRes.balance,
        errors: syncRes.errors,
      });
    }

    return NextResponse.json({
      success: true,
      message: 'Sync completed',
      results: syncResults,
    });

  } catch (error: any) {
    console.error('API error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
