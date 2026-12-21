'use client'

import React, { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { saveCheckoutIntent } from "@/components/billing/CheckoutIntent";
import { PLANS, TRIAL_DAYS, isPaidPlanId } from "@/lib/plans";
import Link from "next/link";
import { useAuth } from "@/hooks/useAuth";
import { AuthShell, Field, PasswordInput, FormAlert, SubmitButton, Divider, GoogleButton } from "@/components/auth/AuthShell";

function SignupForm() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const router = useRouter();
  const { signUp, signInWithGoogle } = useAuth();
  const searchParams = useSearchParams();
  const chosenPlan = searchParams?.get('plan');
  const paidPlan = isPaidPlanId(chosenPlan) ? PLANS[chosenPlan] : null;

  // Remember the plan picked on the pricing page; checkout opens after sign-in.
  useEffect(() => {
    if (paidPlan) saveCheckoutIntent(paidPlan.id, searchParams?.get('interval'));
  }, [paidPlan, searchParams]);

  // Password strength state
  const [passwordStrength, setPasswordStrength] = useState({
    score: 0,
    feedback: '',
  });

  const validateEmail = (email: string) => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  };

  const checkPasswordStrength = (password: string) => {
    let score = 0;
    let feedback = '';

    // Length check
    if (password.length < 8) {
      feedback = 'Use at least 8 characters';
    } else {
      score += 1;
    }

    // Uppercase check
    if (/[A-Z]/.test(password)) score += 1;
    // Lowercase check
    if (/[a-z]/.test(password)) score += 1;
    // Numbers check
    if (/[0-9]/.test(password)) score += 1;
    // Special characters check
    if (/[^A-Za-z0-9]/.test(password)) score += 1;

    if (password.length >= 8) {
      if (score >= 4) {
        feedback = 'Strong password';
      } else if (score >= 3) {
        feedback = 'Good password';
      } else {
        feedback = 'Add uppercase letters, numbers or symbols';
      }
    }

    return { score, feedback };
  };

  const handlePasswordChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newPassword = e.target.value;
    setPassword(newPassword);
    setPasswordStrength(checkPasswordStrength(newPassword));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    
    if (!validateEmail(email)) {
      setError('Enter a valid email address, like name@example.com.');
      setLoading(false);
      return;
    }

    if (passwordStrength.score < 3) {
      setError('Choose a stronger password: at least 8 characters with a mix of letters, numbers or symbols.');
      setLoading(false);
      return;
    }
    
    if (password !== confirmPassword) {
      setError("The two passwords do not match.");
      setLoading(false);
      return;
    }

    if (!acceptedTerms) {
      setError('Accept the Terms of Service and Privacy Policy to create your account.');
      setLoading(false);
      return;
    }
    
    try {
      await signUp(email, password);
      setSuccessMessage(`Account created. We sent a confirmation link to ${email}. Open it to sign in.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'We could not create your account. Try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setError(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google sign-up did not complete. Try again.');
    }
  };

  const strengthColor = ['bg-rose-500', 'bg-rose-500', 'bg-amber-500', 'bg-brand-500', 'bg-emerald-500', 'bg-emerald-500'][passwordStrength.score];

  return (
    <AuthShell
      aside="signup"
      title={paidPlan ? `Start your ${paidPlan.name} trial` : "Create your free account"}
      subtitle={paidPlan
        ? `Create your account, then add a card for your ${TRIAL_DAYS}-day free trial. You won't be charged if you cancel before it ends.`
        : "Start with the free plan. No credit card needed."}
      footer={
        <>
          Already have an account?{' '}
          <Link href="/login" className="font-medium text-brand-600 dark:text-brand-400 hover:underline underline-offset-4">Sign in</Link>
        </>
      }
    >
      {successMessage ? (
        <FormAlert tone="success">{successMessage}</FormAlert>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-5" noValidate>
          {error && <FormAlert tone="error">{error}</FormAlert>}

          <GoogleButton onClick={handleGoogleSignIn} label="Sign up with Google" />
          <Divider label="or with email" />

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

          <Field
            id="password"
            label="Password"
            hint={
              password ? (
                <div className="space-y-1.5" aria-live="polite">
                  <div className="flex gap-1" aria-hidden="true">
                    {[1, 2, 3, 4].map((level) => (
                      <div key={level} className={`h-1 flex-1 rounded-full ${level <= passwordStrength.score ? strengthColor : 'bg-[var(--surface-3)]'}`} />
                    ))}
                  </div>
                  <p className="text-xs !text-[var(--fg-subtle)]">{passwordStrength.feedback}</p>
                </div>
              ) : (
                <p className="text-xs !text-[var(--fg-subtle)]">At least 8 characters, with a mix of letters, numbers or symbols.</p>
              )
            }
          >
            <PasswordInput id="password" value={password} onChange={handlePasswordChange} autoComplete="new-password" />
          </Field>

          <Field id="confirmPassword" label="Confirm password">
            <PasswordInput id="confirmPassword" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} autoComplete="new-password" />
          </Field>

          <label htmlFor="terms" className="flex items-start gap-2.5 text-sm !text-[var(--fg-muted)] cursor-pointer">
            <input
              id="terms"
              type="checkbox"
              checked={acceptedTerms}
              onChange={(e) => setAcceptedTerms(e.target.checked)}
              className="mt-0.5 w-4 h-4 rounded border-[var(--border)] text-brand-600 focus:ring-brand-500/40 focus:ring-offset-0"
            />
            <span>
              I agree to the{' '}
              <Link href="/terms" className="text-[var(--foreground)] underline underline-offset-2">Terms of Service</Link>
              {' '}and{' '}
              <Link href="/privacy" className="text-[var(--foreground)] underline underline-offset-2">Privacy policy</Link>
            </span>
          </label>

          <SubmitButton loading={loading} loadingLabel="Creating account…">Create account</SubmitButton>
        </form>
      )}
    </AuthShell>
  );
}

export default function SignupPage() {
  return (
    <Suspense fallback={null}>
      <SignupForm />
    </Suspense>
  );
}
