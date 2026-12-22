'use client';

import React, { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { FormRow } from '@/components/ui/FormRow';
import { Panel } from '@/components/ui/Page';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/lib/supabaseClient';

const MIN_PASSWORD = 8;

export default function ProfilePanel() {
  const { user, updatePassword, signOut } = useAuth();
  const [name, setName] = useState('');
  const [savedName, setSavedName] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState<'name' | 'password' | null>(null);

  const userId = user?.id;
  const metaName = (user?.user_metadata as { full_name?: string } | undefined)?.full_name ?? '';
  useEffect(() => {
    if (!userId) return;
    let active = true;
    supabase.from('profiles').select('full_name').eq('id', userId).maybeSingle().then(({ data }) => {
      if (!active) return;
      const current = data?.full_name || metaName;
      setName(current);
      setSavedName(current);
    });
    return () => { active = false; };
  }, [userId, metaName]);

  const saveName = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    const full_name = name.trim();
    setBusy('name');
    try {
      const { error } = await supabase.from('profiles').upsert({ id: user.id, email: user.email ?? '', full_name, updated_at: new Date().toISOString() });
      if (error) throw error;
      // The menu reads the name from the login, so keep the two the same.
      const { error: authError } = await supabase.auth.updateUser({ data: { full_name } });
      if (authError) throw authError;
      setSavedName(full_name);
      toast.success('Name saved');
    } catch (error) {
      console.error('Could not save the name', error);
      toast.error('Could not save your name. Please try again.');
    } finally {
      setBusy(null);
    }
  };

  const savePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < MIN_PASSWORD) {
      toast.error(`Use at least ${MIN_PASSWORD} characters.`);
      return;
    }
    setBusy('password');
    try {
      await updatePassword(password);
      setPassword('');
      toast.success('Password changed');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not change your password.');
    } finally {
      setBusy(null);
    }
  };

  return (
    <Panel title="Profile">
      <FormRow label="Name" htmlFor="profile-name">
        <form onSubmit={saveName} className="flex gap-2">
          <input id="profile-name" value={name} onChange={e => setName(e.target.value)} className="input" autoComplete="name" maxLength={80} />
          <button type="submit" disabled={busy !== null || name.trim() === savedName} className="btn-secondary shrink-0">{busy === 'name' ? 'Saving…' : 'Save'}</button>
        </form>
      </FormRow>
      <FormRow label="Email" hint="You sign in with this address, and the weekly report goes here.">
        <p className="break-all pt-2 text-sm text-[var(--foreground)]">{user?.email}</p>
      </FormRow>
      <FormRow label="New password" htmlFor="profile-password" hint={`At least ${MIN_PASSWORD} characters.`}>
        <form onSubmit={savePassword} className="flex gap-2">
          <input type="email" name="username" autoComplete="username" value={user?.email ?? ''} readOnly hidden />
          <input id="profile-password" type="password" value={password} onChange={e => setPassword(e.target.value)} className="input" autoComplete="new-password" />
          <button type="submit" disabled={busy !== null || !password} className="btn-secondary shrink-0">{busy === 'password' ? 'Saving…' : 'Change'}</button>
        </form>
      </FormRow>
      <FormRow label="This device">
        <button type="button" onClick={() => signOut()} className="btn-secondary">Sign out</button>
      </FormRow>
    </Panel>
  );
}
