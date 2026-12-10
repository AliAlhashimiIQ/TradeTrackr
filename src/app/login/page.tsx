'use client'

import React, { useState, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { useAuth } from "@/hooks/useAuth";
import Logo from "@/components/ui/Logo";
import { AuthShell, Field, PasswordInput, FormAlert, SubmitButton, Divider, GoogleButton } from "@/components/auth/AuthShell";

import { Suspense } from 'react';

function LoginContent() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [forgotPasswordMode, setForgotPasswordMode] = useState(false);
  const router = useRouter();
  const searchParams = useSearchParams();
  const { 
    user, 
    signIn,
    signInWithGoogle, 
    resetPassword, 
    loading: authLoading 
  } = useAuth();

  // Load remembered email
  useEffect(() => {
    const rememberedEmail = localStorage.getItem('rememberedEmail');
    if (rememberedEmail) {
      setEmail(rememberedEmail);
      setRememberMe(true);
    }
  }, []);

  const validateEmail = (email: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  const validatePassword = (password: string) => password.length >= 6;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    if (!validateEmail(email)) {
      setError('Enter a valid email address, like name@example.com.');
      setLoading(false);
      return;
    }

    if (forgotPasswordMode) {
      try {
        await resetPassword(email);
        setSuccessMessage(`Reset link sent to ${email}. Check your inbox and spam folder.`);
      } catch {
        setError('We could not send the reset link. Check the address and try again.');
      }
      setLoading(false);
      return;
    }

    if (!validatePassword(password)) {
      setError('Your password has at least 6 characters. Check it and try again.');
      setLoading(false);
      return;
    }

    try {
      await signIn(email, password);
      if (rememberMe) {
        localStorage.setItem('rememberedEmail', email);
      } else {
        localStorage.removeItem('rememberedEmail');
      }
      router.push('/dashboard');
    } catch (err: unknown) {
      const errorMessage = err instanceof Error ? err.message : 'Invalid email or password';
      if (errorMessage.includes('Invalid login')) {
        setError('That email and password do not match. Try again or reset your password.');
      } else if (errorMessage.includes('Email not confirmed')) {
        setError('Confirm your email first. We sent you a link when you signed up.');
      } else {
        setError(errorMessage);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    try {
      setError(null);
      await signInWithGoogle();
    } catch {
      setError('Google sign-in did not complete. Try again.');
    }
  };

  useEffect(() => {
    // Only auto-redirect if logged in AND we weren't just bounced from the dashboard.
    // If redirectedFrom is present it means the server kicked us out (cookie mismatch).
    // In that case, show the login form so the user can re-authenticate and sync cookies.
    const redirectedFrom = searchParams?.get('redirectedFrom');
    if (user && !redirectedFrom) {
      router.push('/dashboard');
    }
  }, [user, router, searchParams]);

  useEffect(() => {
    const authError = searchParams?.get('error');
    if (authError) {
      setError('Sign-in did not complete. Try again.');
    }
  }, [searchParams]);

  if (authLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-[var(--background)]" role="status">
        <Logo size={36} />
        <span className="sr-only">Checking your session</span>
      </div>
    );
  }

  if (user) return null;

  const resetToSignIn = () => { setForgotPasswordMode(false); setError(null); setSuccessMessage(null); };

  return (
    <AuthShell
      title={forgotPasswordMode ? 'Reset your password' : 'Sign in to TradeTrackr'}
      subtitle={forgotPasswordMode ? 'Enter the email you signed up with and we will send you a reset link.' : 'Welcome back. Pick up your review where you left off.'}
      footer={
        forgotPasswordMode ? (
          <button type="button" onClick={resetToSignIn} className="font-medium text-[var(--foreground)] hover:underline underline-offset-4">
            Back to sign in
          </button>
        ) : (
          <>
            New to TradeTrackr?{' '}
            <Link href="/signup" className="font-medium text-brand-600 dark:text-brand-400 hover:underline underline-offset-4">
              Create a free account
            </Link>
          </>
        )
      }
    >
      <form onSubmit={handleSubmit} className="space-y-5" noValidate>
        {error && <FormAlert tone="error">{error}</FormAlert>}
        {successMessage && <FormAlert tone="success">{successMessage}</FormAlert>}

        {!forgotPasswordMode && (
          <>
            <GoogleButton onClick={handleGoogleSignIn} label="Continue with Google" />
            <Divider label="or with email" />
          </>
        )}

        <Field id="email" label="Email">
          <input
            id="email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="name@example.com"
            className="input h-11"
            required
          />
        </Field>

        {!forgotPasswordMode && (
          <>
            <Field
              id="password"
              label="Password"
              action={
                <button
                  type="button"
                  onClick={() => { setForgotPasswordMode(true); setError(null); setSuccessMessage(null); }}
                  className="text-[13px] font-medium text-brand-600 dark:text-brand-400 hover:underline underline-offset-4"
                >
                  Forgot password?
                </button>
              }
            >
              <PasswordInput id="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" />
            </Field>

            <label htmlFor="remember-me" className="flex items-center gap-2 text-sm !text-[var(--fg-muted)] cursor-pointer select-none w-fit">
              <input
                id="remember-me"
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                className="w-4 h-4 rounded border-[var(--border)] text-brand-600 focus:ring-brand-500/40 focus:ring-offset-0"
              />
              Remember my email
            </label>
          </>
        )}

        <SubmitButton loading={loading} loadingLabel={forgotPasswordMode ? 'Sending link…' : 'Signing in…'}>
          {forgotPasswordMode ? 'Send reset link' : 'Sign in'}
        </SubmitButton>
      </form>
    </AuthShell>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[var(--background)]" aria-busy="true" />}>
      <LoginContent />
    </Suspense>
  );
}
