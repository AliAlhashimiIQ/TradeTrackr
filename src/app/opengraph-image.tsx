import { ImageResponse } from 'next/og'
import { EXAMPLE_RECEIPT } from '@/lib/exampleReceipt'
import { pnl } from '@/lib/format'

export const runtime = 'edge'
export const alt = 'TradeTrackr: the trading journal for funded and prop firm traders'
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'

/** Link preview image, drawn on request so it never goes stale or 404s. */
export default function OpenGraphImage() {
  const rows = EXAMPLE_RECEIPT.lines.map(line => ({ label: line.mistake, value: pnl(line.net) }))
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', background: '#0a0d12', color: '#f9fafb', padding: 72, fontFamily: 'sans-serif' }}>
        <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', width: 620 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            <svg width="48" height="48" viewBox="0 0 24 24" fill="none">
              <rect width="24" height="24" rx="6" fill="#0070db" />
              <path d="M5.75 12.5 L9.5 16.25 L13.25 11 L15 12.75 L18.25 7" stroke="#ffffff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
              <circle cx="18.25" cy="7" r="1.5" fill="#ffffff" />
            </svg>
            <div style={{ fontSize: 34, fontWeight: 700, letterSpacing: -1 }}>TradeTrackr</div>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <div style={{ fontSize: 64, fontWeight: 700, lineHeight: 1.05, letterSpacing: -2 }}>Stop paying for the same mistake twice.</div>
            <div style={{ marginTop: 24, fontSize: 28, color: '#9aa0aa' }}>The trading journal for funded and prop firm traders.</div>
          </div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', marginLeft: 'auto', marginTop: 40, width: 400, padding: 32, borderRadius: 20, background: '#14171d', border: '1px solid #242930' }}>
          <div style={{ fontSize: 20, color: '#9aa0aa' }}>Cost of mistakes, example</div>
          {rows.map((r) => (
            <div key={r.label} style={{ display: 'flex', justifyContent: 'space-between', marginTop: 22, fontSize: 24 }}>
              <span>{r.label}</span>
              <span style={{ color: '#f77172' }}>{r.value}</span>
            </div>
          ))}
          <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 32, paddingTop: 24, borderTop: '1px solid #3a4049', fontSize: 28, fontWeight: 700 }}>
            <span>Total</span>
            <span style={{ color: '#f77172' }}>{pnl(EXAMPLE_RECEIPT.mistakeNet)}</span>
          </div>
        </div>
      </div>
    ),
    size
  )
}
