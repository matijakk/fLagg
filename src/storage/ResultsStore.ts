import type { PenaltySec } from '../game/scoring';
import type { AnswerRecord, Mode } from '../game/types';

/**
 * Sloj za rezultate. Faza 1: localStorage (LocalResultsStore).
 * Kasnije: Supabase implementacija istog interfejsa (lige, dnevne ljestvice) —
 * zato su sve metode asinkrone.
 */

export interface PartResult {
  mode: Mode;
  durationSec: number;
  /** kazna za netočan odgovor (s) s kojom je dio odigran */
  penaltySec: PenaltySec;
  score: number;
  correct: number;
  wrong: number;
  answers: AnswerRecord[];
}

export interface DailyResult {
  version: 1;
  /** YYYY-MM-DD u Europe/Zagreb */
  date: string;
  parts: PartResult[];
  totalScore: number;
  /** jedinstveni kodovi točno pogođenih država (oba dijela) — za tjednu kartu svijeta */
  correctCodes: string[];
  /** true = ponovljeno igranje istog dana, ne broji se */
  practice: boolean;
  finishedAt: string;
}

export interface FreeGameResult extends PartResult {
  finishedAt: string;
}

/** Rekordi se vode posebno za svaku kombinaciju moda, vremena i kazne. */
export interface RecordEntry {
  mode: Mode;
  durationSec: number;
  penaltySec: PenaltySec;
  score: number;
}

export interface Stats {
  gamesPlayed: number;
  totalCorrect: number;
  totalWrong: number;
  records: RecordEntry[];
  /** uzastopni dani (do danas ili jučer) sa službenim dnevnim rezultatom */
  dailyStreak: number;
  dailyPlayed: number;
  bestDaily: number | null;
  mostMissed: { code: string; count: number }[];
}

export interface ResultsStore {
  /** Službeni (prvi) rezultat za datum, ili null. */
  getDaily(date: string): Promise<DailyResult | null>;
  /** Sprema dnevni rezultat; ako za datum već postoji službeni, novi se tretira kao trening. */
  saveDaily(result: Omit<DailyResult, 'practice'>): Promise<{ counted: boolean; saved: DailyResult }>;
  listDaily(fromDate?: string, toDate?: string): Promise<DailyResult[]>;
  saveFreeGame(result: FreeGameResult): Promise<{ isRecord: boolean; best: number }>;
  getBest(mode: Mode, durationSec: number, penaltySec: PenaltySec): Promise<number | null>;
  getStats(today: string): Promise<Stats>;
}

/** Spoji rezultate dijelova u dnevni rezultat. */
export function buildDailyResult(
  date: string,
  parts: PartResult[],
  finishedAt = new Date().toISOString(),
): Omit<DailyResult, 'practice'> {
  const correctCodes = [
    ...new Set(parts.flatMap((p) => p.answers.filter((a) => a.correct).map((a) => a.code))),
  ].sort();
  return {
    version: 1,
    date,
    parts,
    totalScore: parts.reduce((s, p) => s + p.score, 0),
    correctCodes,
    finishedAt,
  };
}
