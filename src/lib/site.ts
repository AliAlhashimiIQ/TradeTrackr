/**
 * Public site settings. Set these in your hosting environment before launch:
 *   NEXT_PUBLIC_SITE_URL       e.g. https://tradetrackr.com
 *   NEXT_PUBLIC_COMPANY_NAME   the legal name that sells the subscription
 *   NEXT_PUBLIC_SUPPORT_EMAIL  where customers reach you (shown on legal pages and in the footer)
 */

export const SITE_NAME = 'TradeTrackr';

export function getSiteUrl(): string {
  const explicit = process.env.NEXT_PUBLIC_SITE_URL;
  if (explicit) return explicit.replace(/\/+$/, '');
  if (process.env.VERCEL_URL) return `https://${process.env.VERCEL_URL}`;
  return 'http://localhost:3000';
}

export const COMPANY_NAME = process.env.NEXT_PUBLIC_COMPANY_NAME || 'TradeTrackr';
export const SUPPORT_EMAIL = process.env.NEXT_PUBLIC_SUPPORT_EMAIL || 'support@tradetrackr.com';

/** Date the legal pages were last changed. Update it whenever you edit them. */
export const LEGAL_UPDATED = 'December 21, 2026';
