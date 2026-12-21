import { supabase } from '@/lib/supabaseClient';
import type { Json } from '@/lib/database.types';

/** What a person can choose about the app. Kept as one JSON value on their profile. */
export interface ProfileSettings {
  timezone?: string;
  startingBalance?: number;
  colorblindMode?: boolean;
  weeklyReport?: boolean;
  propFirmId?: string | null;
  propFirmTier?: string | null;
  challengeStartDate?: string | null;
  challengeStartBalance?: number | null;
}

export async function loadProfileSettings(userId: string): Promise<ProfileSettings> {
  const { data, error } = await supabase.from('profiles').select('settings').eq('id', userId).maybeSingle();
  if (error) throw error;
  return (data?.settings ?? {}) as ProfileSettings;
}

/** Changes only the given settings and leaves the rest as they are. */
export async function saveProfileSettings(userId: string, email: string, changes: ProfileSettings): Promise<void> {
  const current = await loadProfileSettings(userId);
  const { error } = await supabase.from('profiles').upsert({
    id: userId,
    email,
    settings: { ...current, ...changes } as unknown as Json,
    updated_at: new Date().toISOString(),
  });
  if (error) throw error;
}
