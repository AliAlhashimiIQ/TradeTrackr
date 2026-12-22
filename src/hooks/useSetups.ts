import useSWR from 'swr';
import { supabase } from '@/lib/supabaseClient';
import { parseRules } from '@/lib/tradeVocab';
import { useAuth } from './useAuth';

export interface SetupOption {
  id: string;
  name: string;
  rules: string[];
}

/** The setups from the playbook, for choosing one on a trade. */
export function useSetups() {
  const { user } = useAuth();
  const { data, mutate } = useSWR(user?.id ? ['setups', user.id] : null, async ([, userId]: [string, string]) => {
    const { data: rows, error } = await supabase.from('strategies').select('id, name, rules').eq('user_id', userId).order('name');
    if (error) throw error;
    return (rows || []).map((row): SetupOption => ({ id: row.id, name: row.name, rules: parseRules(row.rules) }));
  });

  const createSetup = async (name: string): Promise<void> => {
    if (!user?.id) return;
    const { error } = await supabase.from('strategies').insert({ name, user_id: user.id });
    if (error) throw error;
    await mutate();
  };

  return { setups: data ?? [], createSetup };
}
