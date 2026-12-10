import React from 'react'

interface LogoProps {
  className?: string
  size?: number | string
  /** Kept for backwards compatibility; the mark is always the solid brand tile. */
  useGradient?: boolean
  /** Render only the tick glyph in currentColor (for use on coloured backgrounds). */
  glyphOnly?: boolean
}

/**
 * The TradeTrackr mark: a "T" whose stem is a candlestick hanging from a
 * price level. The letter for the name, the candle for the trade.
 * Source of truth: public/logo.svg (keep the geometry in sync).
 */
export const Logo: React.FC<LogoProps> = ({ className = '', size = 24, glyphOnly = false }) => {
  const ink = glyphOnly ? 'currentColor' : '#ffffff'
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      {!glyphOnly && <rect width="24" height="24" rx="6" fill="#0070db" />}
      <rect x="4.8" y="4.6" width="14.4" height="2.4" rx="1.2" fill={ink} />
      <path d="M12 7V9.4M12 15.6V19.4" stroke={ink} strokeWidth="1.7" strokeLinecap="round" />
      <rect x="8.8" y="9.2" width="6.4" height="6.6" rx="1.5" fill={ink} />
    </svg>
  )
}

/** Mark + wordmark lockup used in navigation and auth screens. */
export const Wordmark: React.FC<{ className?: string; size?: number }> = ({ className = '', size = 24 }) => (
  <span className={`inline-flex items-center gap-2 ${className}`}>
    <Logo size={size} />
    <span className="font-display text-[17px] font-semibold tracking-[-0.02em] text-[var(--foreground)]">
      TradeTrackr
    </span>
  </span>
)

export default Logo
