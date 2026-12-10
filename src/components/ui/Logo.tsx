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
 * The TradeTrackr mark: a "T" whose stem is a candlestick. The bar is the
 * rule line (a drawdown limit, a plan); the candle tests it and holds.
 * Built on a 48-unit grid. Source of truth: public/logo.svg and
 * marketing/brand/ (keep the geometry identical).
 */
export const Logo: React.FC<LogoProps> = ({ className = '', size = 24, glyphOnly = false }) => {
  const ink = glyphOnly ? 'currentColor' : '#ffffff'
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      {!glyphOnly && <rect width="48" height="48" rx="12" fill="#0070db" />}
      <g fill={ink}>
        <rect x="10" y="8.25" width="28" height="4.5" rx="2.25" />
        <rect x="22.25" y="11.25" width="3.5" height="28.5" rx="1.75" />
        <rect x="18" y="16.25" width="12" height="16.5" rx="2.5" />
      </g>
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
