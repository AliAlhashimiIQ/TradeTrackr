import { NextRequest, NextResponse } from 'next/server';
import { authenticateRequest, checkRateLimit, rateLimitExceeded } from '@/lib/apiAuth';
import { checkAccountQuota } from '@/lib/planServer';
import { encryptPassword } from '@/lib/crypto';

const ACCOUNT_COLUMNS =
  'id, user_id, name, account_number, server_name, type, platform, balance, initial_balance, connection_status, connection_type, last_sync, created_at, updated_at';

const TYPES = ['LIVE', 'DEMO', 'PROP'];

const text = (value: unknown, max: number) => (typeof value === 'string' ? value.trim().slice(0, max) : '');

/** null for "not given", so an empty box is stored as empty and not as zero. */
function readBalance(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null;
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 && n < 1e12 ? Number(n.toFixed(2)) : null;
}

export async function POST(request: NextRequest) {
  const auth = await authenticateRequest(request);
  if ('error' in auth && auth.error) return auth.error;

  const { allowed, resetIn } = checkRateLimit(auth.user!.id, 20, 60_000);
  if (!allowed) return rateLimitExceeded(resetIn);
  
  const userId = auth.user!.id;
  const supabase = auth.supabase!;

  const quotaBlock = await checkAccountQuota(userId);
  if (quotaBlock) return quotaBlock;

  try {
    const body = await request.json();
    const name = text(body.name, 120);
    const isSynced = body.connection_type === 'API';
    const accountNumber = text(body.account_number, 100);
    const serverName = text(body.server_name, 255);
    const platform = text(body.platform, 50) || 'MT5';
    const type = TYPES.includes(body.type) ? body.type : 'LIVE';
    const initialBalance = readBalance(body.initial_balance);

    if (!name) return NextResponse.json({ error: 'Give the account a name.' }, { status: 400 });
    if (isSynced && (!accountNumber || !serverName || !body.password)) {
      return NextResponse.json({ error: 'Broker sync needs the server, login number and password.' }, { status: 400 });
    }

    // The password is only kept for synced accounts, and only encrypted.
    const encPassword = isSynced ? await encryptPassword(String(body.password)) : '';

    const { data, error } = await supabase
      .from('trading_accounts')
      .insert([
        {
          user_id: userId,
          name,
          account_number: accountNumber,
          server_name: serverName,
          password: encPassword,
          type,
          platform,
          balance: initialBalance ?? 0,
          initial_balance: initialBalance,
          connection_status: 'DISCONNECTED',
          connection_type: isSynced ? 'API' : 'MANUAL',
          last_sync: null,
        },
      ])
      .select(ACCOUNT_COLUMNS)
      .single();

    if (error) {
      console.error('Create account database error:', error);
      return NextResponse.json({ error: 'Could not save. Please try again.' }, { status: 500 });
    }

    return NextResponse.json(data);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    console.error('Create account API error:', message);
    return NextResponse.json(
      { error: message.includes('DB_ENCRYPTION_KEY') ? 'Broker sync is not set up on this server yet: the encryption key is missing.' : 'Could not add the account. Please try again.' },
      { status: 500 }
    );
  }
}

export async function PUT(request: NextRequest) {
  const auth = await authenticateRequest(request);
  if ('error' in auth && auth.error) return auth.error;

  const { allowed, resetIn } = checkRateLimit(auth.user!.id, 20, 60_000);
  if (!allowed) return rateLimitExceeded(resetIn);
  
  const userId = auth.user!.id;
  const supabase = auth.supabase!;

  const { searchParams } = new URL(request.url);
  const id = searchParams.get('id');

  if (!id) {
    return NextResponse.json({ error: 'Account ID is required' }, { status: 400 });
  }

  try {
    const body = await request.json();
    // Only what the owner may edit. Balance and connection status of a synced account come from the broker.
    const accountUpdates: {
      name?: string; type?: string; platform?: string; account_number?: string; server_name?: string;
      initial_balance?: number | null; password?: string;
    } = {};
    if ('name' in body) {
      accountUpdates.name = text(body.name, 120);
      if (!accountUpdates.name) return NextResponse.json({ error: 'Give the account a name.' }, { status: 400 });
    }
    if (TYPES.includes(body.type)) accountUpdates.type = body.type;
    if (text(body.platform, 50)) accountUpdates.platform = text(body.platform, 50);
    if ('account_number' in body) accountUpdates.account_number = text(body.account_number, 100);
    if ('server_name' in body) accountUpdates.server_name = text(body.server_name, 255);
    if ('initial_balance' in body) accountUpdates.initial_balance = readBalance(body.initial_balance);
    if (typeof body.password === 'string' && body.password) accountUpdates.password = await encryptPassword(body.password);

    const { data, error } = await supabase
      .from('trading_accounts')
      .update({
        ...accountUpdates,
        updated_at: new Date().toISOString(),
      })
      .eq('id', id)
      .eq('user_id', userId)
      .select(ACCOUNT_COLUMNS)
      .single();

    if (error) {
      console.error('Update account database error:', error);
      return NextResponse.json({ error: 'Could not save. Please try again.' }, { status: 500 });
    }

    if (!data) {
      return NextResponse.json({ error: 'Account not found or unauthorized' }, { status: 404 });
    }

    return NextResponse.json(data);
  } catch (err: unknown) {
    console.error('Update account API error:', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function GET(request: NextRequest) {
  const auth = await authenticateRequest(request);
  if ('error' in auth && auth.error) return auth.error;

  const userId = auth.user!.id;
  const supabase = auth.supabase!;

  try {
    const { data, error } = await supabase
      .from('trading_accounts')
      .select(ACCOUNT_COLUMNS)
      .eq('user_id', userId)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Fetch accounts database error:', error);
      return NextResponse.json({ error: 'Could not load your accounts.' }, { status: 500 });
    }

    return NextResponse.json(data || []);
  } catch (err: unknown) {
    console.error('Fetch accounts API error:', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
