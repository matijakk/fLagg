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

/**
 * nameToFlag: prikazan naziv, biraju se zastave. flagToName: prikazana zastava, biraju se nazivi.
 * typeName: prikazana zastava, naziv se upisuje (samo slobodna igra, ne dnevni izazov).
 */
export type Mode = 'nameToFlag' | 'flagToName' | 'typeName';
/** Modovi slobodne igre. */
export const MODES: readonly Mode[] = ['nameToFlag', 'flagToName', 'typeName'];

export const DURATIONS = [30, 60, 100, 120] as const;
export type DurationSec = (typeof DURATIONS)[number];

export interface Question {
  mode: Mode;
  /** kod točne države */
  answer: string;
  /** 4 koda, uključuje točni, nasumičnim redom; prazno za typeName */
  options: string[];
}

export interface AnswerRecord {
  code: string;
  /** odabrana/prepoznata država; '' ako upis nije prepoznat ili je pitanje preskočeno */
  pickedCode: string;
  correct: boolean;
  points: number;
  /** typeName: što je igrač upisao */
  typed?: string;
  /** typeName: pitanje preskočeno */
  skipped?: boolean;
}

/** Izvor pitanja: konačan (dnevni) ili beskonačan (slobodna igra). */
export interface QuestionSource {
  next(): Question | null;
  /** sljedećih n pitanja bez trošenja (za preload) */
  peek(n: number): Question[];
}
