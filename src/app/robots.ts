import type { MetadataRoute } from 'next'
import { getSiteUrl } from '@/lib/site'

export default function robots(): MetadataRoute.Robots {
  const site = getSiteUrl()
  return {
    rules: {
      userAgent: '*',
      allow: ['/', '/pricing', '/terms', '/privacy', '/refunds'],
      disallow: [
        '/api/', '/auth/', '/dashboard', '/trades', '/journal', '/calendar', '/analytics', '/playbook',
        '/backtesting', '/accounts', '/import', '/settings', '/profile', '/welcome', '/uploads/',
      ],
    },
    sitemap: `${site}/sitemap.xml`,
    host: site,
  }
}
