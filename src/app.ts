import type { PenaltySec } from './game/scoring';
import type { Mode } from './game/types';
import { LocalResultsStore } from './storage/localResultsStore';
import type { DailyResult, FreeGameResult, ResultsStore } from './storage/ResultsStore';

/** Jedina instanca spremišta — kasnije se ovdje zamjenjuje Supabase implementacijom. */
export const store: ResultsStore = new LocalResultsStore();

export type GameConfig =
  | { kind: 'free'; mode: Mode; durationSec: number; penaltySec: PenaltySec }
  | { kind: 'daily'; date: string; practice: boolean };

export type LastResult =
  | { kind: 'free'; result: FreeGameResult; isRecord: boolean; best: number }
  | { kind: 'daily'; result: DailyResult; counted: boolean };

/** Stanje u memoriji između ekrana (igra → rezultati). */
export const session: { config: GameConfig | null; last: LastResult | null } = {
  config: null,
  last: null,
};
