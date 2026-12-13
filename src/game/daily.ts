import { makeQuestion, type QuestionPool } from './questions';
import { hashString, mulberry32, shuffle } from './rng';
import type { PenaltySec } from './scoring';
import type { Mode, Question } from './types';

export const DAILY_TIMEZONE = 'Europe/Zagreb';
export const DAILY_QUESTIONS_PER_PART = 80;
/** Blaža kazna nego u slobodnoj igri (zadano 3 s). Ne utječe na odabir pitanja. */
export const DAILY_PENALTY_SEC: PenaltySec = 1;
export const DAILY_PARTS: readonly { mode: Mode; durationSec: number; penaltySec: PenaltySec }[] = [
  { mode: 'nameToFlag', durationSec: 60, penaltySec: DAILY_PENALTY_SEC },
  { mode: 'flagToName', durationSec: 60, penaltySec: DAILY_PENALTY_SEC },
];

export interface DailyPart {
  mode: Mode;
  durationSec: number;
  penaltySec: PenaltySec;
  questions: Question[];
}

export interface DailyChallenge {
  date: string;
  parts: DailyPart[];
}

/** Datum (YYYY-MM-DD) u zoni Europe/Zagreb za zadani trenutak. */
export function zagrebDate(at: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: DAILY_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(at);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '';
  return `${get('year')}-${get('month')}-${get('day')}`;
}

export function dailySeed(date: string, partIndex: number): number {
  return hashString(`fLagg:${date}:${partIndex}`);
}

/**
 * Isti datum → isti izazov za sve. Ovisi samo o datumu i skupu država (ne o tiers.json).
 */
export function generateDaily(date: string, pool: QuestionPool): DailyChallenge {
  const codes = pool.countries.map((c) => c.code);
  const parts = DAILY_PARTS.map((p, i) => {
    const rng = mulberry32(dailySeed(date, i));
    const order = shuffle(codes, rng).slice(0, DAILY_QUESTIONS_PER_PART);
    return {
      mode: p.mode,
      durationSec: p.durationSec,
      penaltySec: p.penaltySec,
      questions: order.map((code) => makeQuestion(pool, code, p.mode, rng)),
    };
  });
  return { date, parts };
}
