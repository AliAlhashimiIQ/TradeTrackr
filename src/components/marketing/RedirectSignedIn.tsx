'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/hooks/useAuth';

/**
 * The middleware normally sends signed-in visitors to the dashboard. This covers the
 * rest, without holding back the page for search engines and link previews.
 */
export default function RedirectSignedIn() {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && user) router.replace('/dashboard');
  }, [user, loading, router]);

  return null;
}
