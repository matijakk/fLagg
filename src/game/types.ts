export type Region = 'africa' | 'americas' | 'asia' | 'europe' | 'oceania';
export type Tier = 1 | 2 | 3;

export interface Country {
  code: string;
  nameHr: string;
  nameEn: string;
  aliases: string[];
  region: Region;
  subregion: string;
  population: number;
  twins: string[];
}

/** nameToFlag: prikazan naziv, biraju se zastave. flagToName: prikazana zastava, biraju se nazivi. */
export type Mode = 'nameToFlag' | 'flagToName';
export const MODES: readonly Mode[] = ['nameToFlag', 'flagToName'];

export const DURATIONS = [30, 60, 100, 120] as const;
export type DurationSec = (typeof DURATIONS)[number];

export interface Question {
  mode: Mode;
  /** kod točne države */
  answer: string;
  /** 4 koda, uključuje točni, nasumičnim redom */
  options: string[];
}

export interface AnswerRecord {
  code: string;
  pickedCode: string;
  correct: boolean;
  points: number;
}

/** Izvor pitanja: konačan (dnevni) ili beskonačan (slobodna igra). */
export interface QuestionSource {
  next(): Question | null;
  /** sljedećih n pitanja bez trošenja (za preload) */
  peek(n: number): Question[];
}
