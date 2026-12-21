import type { MetadataRoute } from 'next'
import { getSiteUrl } from '@/lib/site'

export default function sitemap(): MetadataRoute.Sitemap {
  const site = getSiteUrl()
  const now = new Date()
  return [
    { url: `${site}/`, lastModified: now, changeFrequency: 'weekly', priority: 1 },
    { url: `${site}/pricing`, lastModified: now, changeFrequency: 'monthly', priority: 0.9 },
    { url: `${site}/signup`, lastModified: now, changeFrequency: 'monthly', priority: 0.7 },
    { url: `${site}/login`, lastModified: now, changeFrequency: 'yearly', priority: 0.3 },
    { url: `${site}/terms`, lastModified: now, changeFrequency: 'yearly', priority: 0.2 },
    { url: `${site}/privacy`, lastModified: now, changeFrequency: 'yearly', priority: 0.2 },
    { url: `${site}/refunds`, lastModified: now, changeFrequency: 'yearly', priority: 0.2 },
  ]
}
