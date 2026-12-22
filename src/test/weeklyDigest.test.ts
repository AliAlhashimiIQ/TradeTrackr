import { describe, expect, it } from 'vitest';
import { buildDigest } from '../lib/weeklyDigest';

const base = { name: 'Sam', period: 'Dec 14 to Dec 20', siteUrl: 'https://example.com' };

describe('buildDigest', () => {
  it('leads with what mistakes cost', () => {
    const d = buildDigest({ ...base, trades: [
      { profit_loss: 500, mistakes: [] },
      { profit_loss: -200, mistakes: ['FOMO', 'Moved stop'] },
    ] });
    expect(d.subject).toBe('Your mistakes cost $200.00 last week');
    expect(d.text).toContain('after costs: +$300.00');
    expect(d.text).toContain('you would have finished at +$500.00');
  });

  it('does not claim a cost when nothing was marked or the mistakes paid', () => {
    expect(buildDigest({ ...base, trades: [{ profit_loss: -50, mistakes: null }] }).subject).toBe('Your week: -$50.00 from 1 trade');
    expect(buildDigest({ ...base, trades: [{ profit_loss: 80, mistakes: ['FOMO'] }] }).text).toContain('They made $80.00 this time');
  });

  it('escapes text that people typed', () => {
    const d = buildDigest({ ...base, name: '<b>x</b>', trades: [{ profit_loss: -1, mistakes: ['<img src=x>'] }], coachNote: '<script>' });
    expect(d.html).not.toMatch(/<b>x|<img|<script>/);
  });
});
