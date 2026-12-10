/** @type {import('tailwindcss').Config} */
// Scales authored in OKLCH (see DESIGN.md) and exported to hex.
const INK = { 50: '#f9fafb', 100: '#f2f3f6', 200: '#e3e6eb', 300: '#d0d5dc', 400: '#9aa0aa', 500: '#6d747e', 600: '#4f565f', 700: '#3a4049', 800: '#242930', 900: '#14171d', 950: '#0a0d12' }
const BRAND = { 50: '#eff7ff', 100: '#deeeff', 200: '#bfdeff', 300: '#93c7ff', 400: '#59a7fa', 500: '#1489ef', 600: '#0070db', 700: '#005bb7', 800: '#00458e', 900: '#00346a', 950: '#001e40' }
const GAIN = { 50: '#ebfcf1', 100: '#d6f8e3', 200: '#aef0c9', 300: '#78e3a8', 400: '#41ce8a', 500: '#15b472', 600: '#08935c', 700: '#077649', 800: '#125b3a', 900: '#13482e', 950: '#0a2b1a' }
const LOSS = { 50: '#fff2f1', 100: '#fee3e1', 200: '#ffcac7', 300: '#fea6a2', 400: '#f77172', 500: '#eb4750', 600: '#d22c3c', 700: '#ae212f', 800: '#8b1d26', 900: '#6d1b20', 950: '#410d10' }

module.exports = {
  darkMode: 'class',
  content: [
    './src/**/*.{js,ts,jsx,tsx,mdx}',
    './node_modules/@tremor/**/*.{js,ts,jsx,tsx}', // Add Tremor components
  ],
  theme: {
    extend: {
      colors: {
        // ── TradeTrackr design tokens (see DESIGN.md) ──────────────────
        // Legacy palette names are remapped onto the four product scales so
        // every existing utility class inherits the system automatically.
        ink: INK,
        brand: BRAND,
        gain: GAIN,
        loss: LOSS,
        slate: INK,
        gray: INK,
        zinc: INK,
        neutral: INK,
        indigo: BRAND,
        blue: BRAND,
        violet: BRAND,
        purple: BRAND,
        sky: BRAND,
        emerald: GAIN,
        green: GAIN,
        rose: LOSS,
        red: LOSS,
        tremor: {
          brand: {
            faint: BRAND[50],
            muted: BRAND[200],
            subtle: BRAND[400],
            DEFAULT: BRAND[600],
            emphasis: BRAND[700],
            inverted: '#ffffff',
          },
          background: {
            muted: INK[50],
            subtle: INK[100],
            DEFAULT: '#ffffff',
            emphasis: INK[700],
          },
          border: { DEFAULT: INK[200] },
          ring: { DEFAULT: INK[200] },
          content: {
            subtle: INK[400],
            DEFAULT: INK[500],
            emphasis: INK[700],
            strong: INK[900],
            inverted: '#ffffff',
          },
        },
      },
      boxShadow: {
        // One elevation approach: a hairline border does the work, shadows stay quiet.
        sm: '0 1px 2px 0 rgb(10 13 18 / 0.04)',
        DEFAULT: '0 1px 2px 0 rgb(10 13 18 / 0.05), 0 1px 3px 0 rgb(10 13 18 / 0.04)',
        md: '0 2px 6px -1px rgb(10 13 18 / 0.06), 0 1px 2px 0 rgb(10 13 18 / 0.04)',
        lg: '0 8px 20px -6px rgb(10 13 18 / 0.10), 0 2px 4px -1px rgb(10 13 18 / 0.04)',
        xl: '0 16px 32px -12px rgb(10 13 18 / 0.16), 0 2px 6px -2px rgb(10 13 18 / 0.05)',
        '2xl': '0 24px 48px -16px rgb(10 13 18 / 0.22)',
        'tremor-input': '0 1px 2px 0 rgb(10 13 18 / 0.04)',
        'tremor-card': '0 1px 2px 0 rgb(10 13 18 / 0.04)',
        'tremor-dropdown': '0 8px 20px -6px rgb(10 13 18 / 0.12)',
        'dark-tremor-input': '0 1px 2px 0 rgb(0 0 0 / 0.2)',
        'dark-tremor-card': '0 1px 2px 0 rgb(0 0 0 / 0.2)',
        'dark-tremor-dropdown': '0 8px 20px -6px rgb(0 0 0 / 0.5)',
      },
      borderRadius: {
        // Two working radii: 6px controls, 10px surfaces. Larger keys are capped.
        md: '0.375rem',
        lg: '0.5rem',
        xl: '0.625rem',
        '2xl': '0.75rem',
        '3xl': '1rem',
        'tremor-small': '0.375rem',
        'tremor-default': '0.5rem',
        'tremor-full': '9999px',
      },
      fontWeight: {
        // Plex tops out at 700; heavier weights read as shouting in a data UI.
        extrabold: '700',
        black: '700',
      },
      fontSize: {
        'tremor-label': ['0.75rem', { lineHeight: '1rem' }],
        'tremor-default': ['0.875rem', { lineHeight: '1.25rem' }],
        'tremor-title': ['1.125rem', { lineHeight: '1.75rem' }],
        'tremor-metric': ['1.875rem', { lineHeight: '2.25rem' }],
      },
      fontFamily: {
        sans: ['var(--font-ui)', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        // Figures use the UI face with tabular numerals, not a terminal font.
        mono: ['var(--font-ui)', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        code: ['ui-monospace', 'SFMono-Regular', 'Menlo', 'Consolas', 'monospace'],
        display: ['var(--font-display)', 'var(--font-ui)', 'ui-sans-serif', 'sans-serif'],
      },
      transitionTimingFunction: {
        out: 'cubic-bezier(0.22, 1, 0.36, 1)',
      },
    },
  },
  safelist: [
    {
      pattern:
        /^(bg-(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-(?:50|100|200|300|400|500|600|700|800|900|950))$/,
      variants: ['hover', 'ui-selected'],
    },
    {
      pattern:
        /^(text-(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-(?:50|100|200|300|400|500|600|700|800|900|950))$/,
      variants: ['hover', 'ui-selected'],
    },
    {
      pattern:
        /^(border-(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-(?:50|100|200|300|400|500|600|700|800|900|950))$/,
      variants: ['hover', 'ui-selected'],
    },
    {
      pattern:
        /^(ring-(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-(?:50|100|200|300|400|500|600|700|800|900|950))$/,
    },
    {
      pattern:
        /^(stroke-(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-(?:50|100|200|300|400|500|600|700|800|900|950))$/,
    },
    {
      pattern:
        /^(fill-(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-(?:50|100|200|300|400|500|600|700|800|900|950))$/,
    },
    'bg-red-900/20',
    'bg-green-900/20',
    'bg-red-200',
    'bg-green-200',
    'border-red-400',
    'border-green-400',
    'bg-red-100',
    'bg-green-100',
    'hover:bg-red-200',
    'hover:bg-green-200',
    'border-red-300',
    'border-green-300',
    'text-red-600',
    'text-green-600',
    'ring-2',
    'ring-blue-400',
    'bg-blue-50',
    'px-2',
    'py-0.5',
    'rounded-full',
    'text-xs',
    'text-gray-700',
    'font-semibold',
    'hover:scale-[1.03]',
  ],
  plugins: [require('@tailwindcss/forms')],
}

