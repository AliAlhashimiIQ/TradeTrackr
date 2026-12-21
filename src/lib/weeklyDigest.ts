import { money, percent, plural, pnl } from './format';
import { calculateMistakeCost } from './mistakeCost';

export interface DigestTrade {
  profit_loss: number;
  mistakes: string[] | null;
}

export interface DigestInput {
  name: string | null;
  trades: DigestTrade[];
  /** e.g. "Dec 14 to Dec 20" */
  period: string;
  siteUrl: string;
  /** One or two plain sentences from the AI coach, for plans that include it. */
  coachNote?: string;
}

export interface Digest {
  subject: string;
  html: string;
  text: string;
}

const INK = '#0a0d12';
const MUTED = '#4f565f';
const LINE = '#d9dce1';
const GAIN = '#08774c';
const LOSS = '#c01f30';

const escapeHtml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const tone = (n: number) => (n > 0 ? GAIN : n < 0 ? LOSS : INK);

/** The weekly email: last week's result and the same receipt the dashboard shows. */
export function buildDigest({ name, trades, period, siteUrl, coachNote }: DigestInput): Digest {
  const cost = calculateMistakeCost(trades);
  const wins = trades.filter(t => Number(t.profit_loss) > 0).length;
  const winRate = trades.length ? (wins / trades.length) * 100 : 0;
  const lines = cost.lines.slice(0, 5);
  const costly = cost.mistakeNet < 0;

  const subject = costly
    ? `Your mistakes cost ${money(Math.abs(cost.mistakeNet))} last week`
    : `Your week: ${pnl(cost.net)} from ${plural(trades.length, 'trade')}`;

  const verdict = cost.lines.length === 0
    ? 'You marked no mistakes last week. If that is not the whole story, open the trades and mark them while you still remember.'
    : costly
      ? `Without those trades you would have finished at ${pnl(cost.cleanNet)}.`
      : `They made ${money(cost.mistakeNet)} this time. A broken rule that pays is still a broken rule.`;

  const greeting = name?.trim() ? `Hi ${name.trim()},` : 'Hi,';
  const row = (label: string, value: string, color: string, strong = false) =>
    `<tr><td style="padding:7px 0;color:${strong ? INK : MUTED};font-size:15px;${strong ? 'font-weight:600;' : ''}">${escapeHtml(label)}</td>` +
    `<td align="right" style="padding:7px 0;color:${color};font-size:15px;font-weight:600;white-space:nowrap;">${escapeHtml(value)}</td></tr>`;

  const receipt = lines.length
    ? `<h2 style="margin:28px 0 8px;font-size:16px;color:${INK};">Cost of mistakes</h2>
       <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-top:1px dashed ${LINE};border-bottom:1px dashed ${LINE};">
         ${lines.map(l => row(`${l.mistake} ×${l.trades}`, pnl(l.net), tone(l.net))).join('')}
         ${row(`${plural(cost.mistakeTrades, 'trade')} with a mistake`, pnl(cost.mistakeNet), tone(cost.mistakeNet), true)}
       </table>`
    : '';

  const html = `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${escapeHtml(subject)}</title></head>
<body style="margin:0;padding:0;background:#f3f4f6;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f3f4f6;"><tr><td align="center" style="padding:32px 16px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#ffffff;border:1px solid ${LINE};border-radius:10px;"><tr><td style="padding:28px;">
  <p style="margin:0;font-size:15px;font-weight:700;color:${INK};">TradeTrackr</p>
  <p style="margin:24px 0 0;font-size:15px;color:${INK};">${escapeHtml(greeting)}</p>
  <p style="margin:6px 0 0;font-size:15px;line-height:1.5;color:${MUTED};">Your result for ${escapeHtml(period)}, after costs:</p>
  <p style="margin:10px 0 0;font-size:36px;line-height:1.1;font-weight:700;color:${tone(cost.net)};">${pnl(cost.net)}</p>
  <p style="margin:8px 0 0;font-size:15px;color:${MUTED};">${plural(trades.length, 'trade')}, ${percent(winRate)} won</p>
  ${receipt}
  <p style="margin:16px 0 0;font-size:15px;line-height:1.55;color:${INK};">${escapeHtml(verdict)}</p>
  ${coachNote ? `<h2 style="margin:28px 0 6px;font-size:16px;color:${INK};">From the AI coach</h2><p style="margin:0;font-size:15px;line-height:1.55;color:${MUTED};">${escapeHtml(coachNote)}</p>` : ''}
  <p style="margin:28px 0 0;"><a href="${siteUrl}/trades" style="display:inline-block;padding:12px 20px;background:#0070db;color:#ffffff;font-size:15px;font-weight:600;text-decoration:none;border-radius:8px;">Review the week</a></p>
</td></tr></table>
<p style="max-width:520px;margin:16px auto 0;font-size:13px;line-height:1.5;color:${MUTED};">You get this every Monday after a week with trades. <a href="${siteUrl}/settings?tab=preferences" style="color:${MUTED};">Turn it off</a></p>
</td></tr></table>
</body></html>`;

  const text = [
    greeting,
    '',
    `Your result for ${period}, after costs: ${pnl(cost.net)}`,
    `${plural(trades.length, 'trade')}, ${percent(winRate)} won`,
    ...(lines.length ? ['', 'Cost of mistakes', ...lines.map(l => `${l.mistake} x${l.trades}: ${pnl(l.net)}`)] : []),
    '',
    verdict,
    ...(coachNote ? ['', `From the AI coach: ${coachNote}`] : []),
    '',
    `Review the week: ${siteUrl}/trades`,
    `Turn this email off: ${siteUrl}/settings?tab=preferences`,
  ].join('\n');

  return { subject, html, text };
}
