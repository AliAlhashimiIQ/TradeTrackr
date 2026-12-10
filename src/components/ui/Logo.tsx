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
 * The TradeTrackr mark: a tick whose long stroke rises like a price move,
 * with one pullback on the way up (a higher low). Discipline, then growth.
 */
export const Logo: React.FC<LogoProps> = ({ className = '', size = 24, glyphOnly = false }) => {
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
      <path
        d="M5.75 12.5 L9.5 16.25 L13.25 11 L15 12.75 L18.25 7"
        stroke={glyphOnly ? 'currentColor' : '#ffffff'}
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="18.25" cy="7" r="1.5" fill={glyphOnly ? 'currentColor' : '#ffffff'} />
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
