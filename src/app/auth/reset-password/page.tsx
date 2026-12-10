'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useAuth } from '@/hooks/useAuth';
import { AuthShell, Field, PasswordInput, FormAlert, SubmitButton } from '@/components/auth/AuthShell';

export default function ResetPassword() {
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const router = useRouter();
  const { updatePassword } = useAuth();

  const validatePassword = (password: string) => {
    if (password.length < 8) return false;
    if (!/[A-Z]/.test(password)) return false;
    if (!/[a-z]/.test(password)) return false;
    if (!/[0-9]/.test(password)) return false;
    return true;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    // Validate password strength
    if (!validatePassword(newPassword)) {
      setError('Use at least 8 characters, including an uppercase letter, a lowercase letter and a number.');
      setLoading(false);
      return;
    }

    // Validate passwords match
    if (newPassword !== confirmPassword) {
      setError("The two passwords do not match.");
      setLoading(false);
      return;
    }

    try {
      await updatePassword(newPassword);
      setSuccess(true);
      setTimeout(() => {
        router.push('/login');
      }, 2500);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'We could not update your password. Request a new link and try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      title="Choose a new password"
      subtitle="Use at least 8 characters, including an uppercase letter, a lowercase letter and a number."
      footer={<Link href="/login" className="font-medium text-[var(--foreground)] hover:underline underline-offset-4">Back to sign in</Link>}
    >
      {success ? (
        <FormAlert tone="success">Password updated. Taking you to sign in…</FormAlert>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-5" noValidate>
          {error && <FormAlert tone="error">{error}</FormAlert>}
          <Field id="newPassword" label="New password">
            <PasswordInput id="newPassword" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} autoComplete="new-password" />
          </Field>
          <Field id="confirmPassword" label="Confirm new password">
            <PasswordInput id="confirmPassword" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} autoComplete="new-password" />
          </Field>
          <SubmitButton loading={loading} loadingLabel="Updating password…">Update password</SubmitButton>
        </form>
      )}
    </AuthShell>
  );
}
