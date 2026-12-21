import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

export async function middleware(req: NextRequest) {
  let supabaseResponse = NextResponse.next({ request: req })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return req.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => req.cookies.set(name, value))
          supabaseResponse = NextResponse.next({ request: req })
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          )
        },
      },
    }
  )

  // IMPORTANT: use getUser() not getSession() — getUser() validates the JWT with the server.
  // Cap the wait so a slow or paused Supabase project cannot hang every request until the
  // platform kills the middleware (504 MIDDLEWARE_INVOCATION_TIMEOUT). On timeout the request
  // continues without a server-side redirect; pages still check auth on the client and
  // Row Level Security still protects every query.
  const AUTH_TIMEOUT_MS = 5000
  let authTimer: ReturnType<typeof setTimeout> | undefined
  const timedOut = new Promise<'timeout'>(resolve => {
    authTimer = setTimeout(() => resolve('timeout'), AUTH_TIMEOUT_MS)
  })
  const authResult = await Promise.race([supabase.auth.getUser(), timedOut]).catch(() => 'timeout' as const)
  clearTimeout(authTimer)

  if (authResult === 'timeout') {
    console.error('[middleware] Supabase auth check timed out; continuing without redirect')
    return supabaseResponse
  }

  const user = authResult.data.user

  const path = req.nextUrl.pathname

  // Protected paths
  const isProtectedPath = [
    '/dashboard',
    '/trades',
    '/calendar',
    '/analytics',
    '/settings',
    '/profile',
    '/accounts',
    '/playbook',
    '/import',
    '/journal',
    '/backtesting',
    '/welcome',
  ].some(prefix => path.startsWith(prefix) || path === prefix)

  if (isProtectedPath && !user) {
    const redirectUrl = req.nextUrl.clone()
    redirectUrl.pathname = '/login'
    redirectUrl.searchParams.set('redirectedFrom', path)
    return NextResponse.redirect(redirectUrl)
  }

  // Redirect to dashboard if logged-in user visits auth pages or the landing page
  const isAuthPath = path === '/' || ['/login', '/signup'].some(prefix => path.startsWith(prefix) || path === prefix)
  if (isAuthPath && user) {
    const redirectUrl = req.nextUrl.clone()
    redirectUrl.pathname = '/dashboard'
    // A signed-in user who picked a paid plan on the pricing page goes on to checkout.
    const plan = req.nextUrl.searchParams.get('plan')
    const interval = req.nextUrl.searchParams.get('interval')
    redirectUrl.search = ''
    if (plan === 'pro' || plan === 'prop') {
      redirectUrl.searchParams.set('checkout', plan)
      if (interval === 'yearly' || interval === 'monthly') redirectUrl.searchParams.set('interval', interval)
    }
    return NextResponse.redirect(redirectUrl)
  }

  return supabaseResponse
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
}
