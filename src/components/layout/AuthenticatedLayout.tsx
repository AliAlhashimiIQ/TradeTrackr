'use client'

import { Suspense } from 'react'
import { CheckoutIntent } from '@/components/billing/CheckoutIntent'
import React, { ReactNode, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useAuth } from '@/hooks/useAuth'

interface AuthenticatedLayoutProps {
  children: ReactNode;
}

import { useState } from 'react';
import { supabase } from '@/lib/supabaseClient';
import { usePathname } from 'next/navigation';
import Logo from '@/components/ui/Logo';

import CommandPalette from '@/components/layout/CommandPalette';

export default function AuthenticatedLayout({ children }: AuthenticatedLayoutProps) {
  const { user, loading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const [checkingOnboard, setCheckingOnboard] = useState(() => {
    if (typeof window !== 'undefined') {
      return window.sessionStorage.getItem('onboarded') !== 'true';
    }
    return true;
  });

  const userId = user?.id;
  useEffect(() => {
    let isMounted = true;
    
    if (!loading && !userId) {
      if (typeof window !== 'undefined') {
        window.sessionStorage.removeItem('onboarded');
      }
      router.push('/login');
    } else if (!loading && userId) {
      const checkOnboarding = async () => {
        if (typeof window !== 'undefined' && window.sessionStorage.getItem('onboarded') === 'true') {
          if (isMounted) setCheckingOnboard(false);
          return;
        }
        try {
          const { data, error } = await supabase.from('profiles').select('settings').eq('id', userId).single();
          
          if (isMounted) {
            const isNewUser = error?.code === 'PGRST116';
            const hasNotOnboarded = isNewUser || !(data?.settings as any)?.onboarded;

            if (hasNotOnboarded && pathname !== '/welcome') {
              router.push('/welcome');
            } else {
              if (typeof window !== 'undefined') {
                window.sessionStorage.setItem('onboarded', 'true');
              }
              setCheckingOnboard(false);
            }
          }
        } catch (error) {
          console.error('Error checking onboarding status:', error);
          if (isMounted) setCheckingOnboard(false);
        }
      };
      checkOnboarding();
    }
    
    return () => { isMounted = false; };
  }, [userId, loading, router, pathname]);

  if (loading || (user && checkingOnboard)) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-[var(--background)]" role="status" aria-live="polite">
        <div className="flex flex-col items-center gap-4">
          <Logo size={36} />
          <div className="w-24 h-0.5 rounded-full bg-[var(--surface-3)] overflow-hidden">
            <div className="h-full w-1/3 bg-brand-600 animate-shimmer" />
          </div>
          <span className="sr-only">Loading your journal</span>
        </div>
      </div>
    );
  }

  if (!user) {
    return null;
  }

  return (
    <div className="flex-1 flex flex-col relative bg-[var(--background)]">
      <main id="main-content" className="flex-1 py-4 relative w-full min-w-0 overflow-x-clip">
        <Suspense fallback={null}>
          <CheckoutIntent />
        </Suspense>
        {children}
      </main>
    </div>
  );
}
