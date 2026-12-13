/**
 * Osobna tjedna karta. Čisti modul bez DOM-a.
 *
 * Tjedan = ponedjeljak–nedjelja po kalendaru Europe/Zagreb. Dnevni rezultati su već
 * ključani datumom u Zagrebu (zagrebDate), pa je granica tjedna (pon 00:00 – ned 23:59
 * po Zagrebu) čista aritmetika nad datumima YYYY-MM-DD.
 *
 * Otkrivene države = unija točno pogođenih država iz SLUŽBENIH dnevnih izazova ovog
 * tjedna. Trening (ponovljeni dnevni) i slobodna igra se ne broje.
 */
import { addDays } from '../dates';

/** Ono što karta treba od dnevnog rezultata (podskup DailyResult). */
export interface DailyLike {
  date: string;
  correctCodes: readonly string[];
  practice?: boolean;
}

export interface PartLike {
  answers: readonly { code: string; correct: boolean }[];
}

/** 0 = ponedjeljak … 6 = nedjelja */
export function weekdayIndex(date: string): number {
  return (new Date(`${date}T12:00:00Z`).getUTCDay() + 6) % 7;
}

/** Ponedjeljak tjedna kojem datum pripada. */
export const weekStart = (date: string): string => addDays(date, -weekdayIndex(date));

/** [ponedjeljak, nedjelja] tjedna kojem datum pripada. */
export function weekRange(date: string): [string, string] {
  const start = weekStart(date);
  return [start, addDays(start, 6)];
}

export const sameWeek = (a: string, b: string): boolean => weekStart(a) === weekStart(b);

export interface WeeklyDiscovery {
  /** otkrivene države (sortirano) */
  codes: string[];
  /** današnje države koje ranije ovog tjedna nisu bile otkrivene (redom kako su pogođene) */
  todayNew: string[];
  /** je li današnji službeni izazov odigran */
  todayPlayed: boolean;
}

/**
 * @param includeToday false → karta kao da današnji izazov još nije odigran (za dijeljenje
 *   bez spoilera); `todayNew` se i dalje računa.
 */
export function weeklyDiscovery(
  results: readonly DailyLike[],
  today: string,
  { includeToday = true }: { includeToday?: boolean } = {},
): WeeklyDiscovery {
  const week = results.filter((r) => !r.practice && sameWeek(r.date, today) && r.date <= today);
  const before = new Set(week.filter((r) => r.date < today).flatMap((r) => r.correctCodes));
  const todayResult = week.find((r) => r.date === today);
  const todayNew = [...new Set(todayResult?.correctCodes ?? [])].filter((c) => !before.has(c));
  const codes = new Set(before);
  if (includeToday) for (const c of todayNew) codes.add(c);
  return { codes: [...codes].sort(), todayNew, todayPlayed: !!todayResult };
}

/**
 * Ishod jednog dnevnog izazova po državama (oba dijela). Pogođena = točna u bilo kojem
 * dijelu; promašena = netočna u nekom dijelu i nijednom točna. Neodgovorene se ne broje.
 */
export function dailyOutcome(parts: readonly PartLike[]): { correct: string[]; missed: string[] } {
  const correct = new Set<string>();
  const wrong = new Set<string>();
  for (const p of parts) {
    for (const a of p.answers) (a.correct ? correct : wrong).add(a.code);
  }
  return {
    correct: [...correct].sort(),
    missed: [...wrong].filter((c) => !correct.has(c)).sort(),
  };
}
