/**
 * Plays a prop firm challenge many times with the trader's own odds and counts
 * how often the profit target is reached before the loss limit.
 */

export interface ChallengeInput {
  accountSize: number;
  targetPercent: number;
  maxLossPercent: number;
  /** 0-100 */
  winRate: number;
  /** Average win divided by average loss. */
  rewardRisk: number;
  riskPercent: number;
  tradesPerDay: number;
}

export interface ChallengeDay {
  day: number;
  low: number;
  mid: number;
  high: number;
}

export interface ChallengeResult {
  passRate: number;
  failRate: number;
  /** Middle run among those that passed; null when none did. */
  medianDays: number | null;
  /** Average result of one trade, in account currency. */
  expectancy: number;
  /** 10th, 50th and 90th percentile balance per day. */
  days: ChallengeDay[];
}

export const CHALLENGE_RUNS = 1000;
const MAX_DAYS = 120;

/** Small seeded generator, so the same settings always give the same answer. */
function random(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function simulateChallenge(input: ChallengeInput): ChallengeResult {
  const { accountSize, targetPercent, maxLossPercent, winRate, rewardRisk, riskPercent, tradesPerDay } = input;
  const next = random(20240501);
  const risk = accountSize * (riskPercent / 100);
  const target = accountSize * (1 + targetPercent / 100);
  const floor = accountSize * (1 - maxLossPercent / 100);
  const chance = winRate / 100;

  const balances: number[][] = Array.from({ length: MAX_DAYS + 1 }, () => []);
  const passDays: number[] = [];
  let failed = 0;

  for (let run = 0; run < CHALLENGE_RUNS; run += 1) {
    let balance = accountSize;
    let done = false;
    let owed = 0;
    balances[0].push(balance);
    for (let day = 1; day <= MAX_DAYS; day += 1) {
      owed += tradesPerDay;
      while (!done && owed >= 1) {
        owed -= 1;
        balance += next() < chance ? risk * rewardRisk : -risk;
        if (balance >= target) {
          balance = target;
          done = true;
          passDays.push(day);
        } else if (balance <= floor) {
          balance = floor;
          done = true;
          failed += 1;
        }
      }
      balances[day].push(balance);
    }
  }

  const at = (sorted: number[], share: number) => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * share))];
  passDays.sort((a, b) => a - b);
  const medianDays = passDays.length ? at(passDays, 0.5) : null;
  const horizon = Math.min(MAX_DAYS, Math.max(20, medianDays ? Math.ceil(medianDays * 2) : 60));

  return {
    passRate: (passDays.length / CHALLENGE_RUNS) * 100,
    failRate: (failed / CHALLENGE_RUNS) * 100,
    medianDays,
    expectancy: chance * risk * rewardRisk - (1 - chance) * risk,
    days: balances.slice(0, horizon + 1).map((list, day) => {
      const sorted = [...list].sort((a, b) => a - b);
      return { day, low: at(sorted, 0.1), mid: at(sorted, 0.5), high: at(sorted, 0.9) };
    }),
  };
}
