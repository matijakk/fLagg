import type { Mode, Tier } from './types';

export const TIER_MULTIPLIER: Readonly<Record<Tier, number>> = { 1: 1.0, 2: 1.2, 3: 1.5 };
export const BASE_POINTS = 100;
/** Kazna (s) za netočan odgovor koju igrač bira u slobodnoj igri. Dnevni izazov: vidi daily.ts. */
export const PENALTIES = [3, 1, 0] as const;
export type PenaltySec = (typeof PENALTIES)[number];
export const DEFAULT_PENALTY_SEC: PenaltySec = 3;
/** combo bonus kreće od (COMBO_THRESHOLD + 1). uzastopnog točnog */
export const COMBO_THRESHOLD = 3;
export const COMBO_STEP = 10;
export const COMBO_MAX = 50;

/** Množi osnovne bodove (ne combo). Upisivanje je teže jer nema ponuđenih odgovora. */
export const MODE_MULTIPLIER: Readonly<Record<Mode, number>> = {
  nameToFlag: 1,
  flagToName: 1,
  typeName: 1.5,
};

export function basePoints(tier: Tier, modeMultiplier = 1): number {
  return Math.round(BASE_POINTS * TIER_MULTIPLIER[tier] * modeMultiplier);
}

/** streak = broj uzastopnih točnih uključujući trenutni. */
export function comboBonus(streak: number): number {
  return Math.min(COMBO_MAX, Math.max(0, (streak - COMBO_THRESHOLD) * COMBO_STEP));
}

export interface ScoreState {
  score: number;
  streak: number;
  correct: number;
  wrong: number;
}

export const initialScore = (): ScoreState => ({ score: 0, streak: 0, correct: 0, wrong: 0 });

export function applyAnswer(
  state: ScoreState,
  correct: boolean,
  tier: Tier,
  modeMultiplier = 1,
): { state: ScoreState; points: number } {
  if (!correct) {
    return { state: { ...state, streak: 0, wrong: state.wrong + 1 }, points: 0 };
  }
  const streak = state.streak + 1;
  const points = basePoints(tier, modeMultiplier) + comboBonus(streak);
  return {
    state: { score: state.score + points, streak, correct: state.correct + 1, wrong: state.wrong },
    points,
  };
}

/** Točnost u postocima (cijeli broj); 0 ako nema odgovora. */
export function accuracy(correct: number, wrong: number): number {
  const total = correct + wrong;
  return total === 0 ? 0 : Math.round((correct / total) * 100);
}
