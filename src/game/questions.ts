import { shuffle, type Rng } from './rng';
import type { Country, Mode, Question, QuestionSource, Region } from './types';

export const OPTIONS_PER_QUESTION = 4;

export interface QuestionPool {
  /** sortirano po kodu (determinizam ne ovisi o redoslijedu ulaza) */
  countries: readonly Country[];
  byCode: ReadonlyMap<string, Country>;
  byRegion: ReadonlyMap<Region, readonly Country[]>;
}

export function createPool(countries: readonly Country[]): QuestionPool {
  const sorted = countries.slice().sort((a, b) => (a.code < b.code ? -1 : a.code > b.code ? 1 : 0));
  const byCode = new Map(sorted.map((c) => [c.code, c]));
  const byRegion = new Map<Region, Country[]>();
  for (const c of sorted) {
    const list = byRegion.get(c.region) ?? [];
    list.push(c);
    byRegion.set(c.region, list);
  }
  return { countries: sorted, byCode, byRegion };
}

/**
 * Pitanje s 3 distraktora: 1 ili 2 iz iste regije (nasumično, prosjek pola), ostatak iz
 * svih država. Nikad dvije države iz iste twins grupe ni duplikat.
 */
export function makeQuestion(pool: QuestionPool, answerCode: string, mode: Mode, rng: Rng): Question {
  const answer = pool.byCode.get(answerCode);
  if (!answer) throw new Error(`Nepoznat kod: ${answerCode}`);

  const chosen: Country[] = [answer];
  const conflicts = (c: Country) => chosen.some((x) => x.code === c.code || x.twins.includes(c.code));

  const sameRegion = rng() < 0.5 ? 1 : 2;
  for (const c of shuffle(pool.byRegion.get(answer.region) ?? [], rng)) {
    if (chosen.length >= 1 + sameRegion) break;
    if (!conflicts(c)) chosen.push(c);
  }
  for (const c of shuffle(pool.countries, rng)) {
    if (chosen.length >= OPTIONS_PER_QUESTION) break;
    if (!conflicts(c)) chosen.push(c);
  }

  return { mode, answer: answerCode, options: shuffle(chosen.map((c) => c.code), rng) };
}

/** Konačan izvor iz gotovog niza pitanja (dnevni izazov). */
export function createArraySource(questions: readonly Question[]): QuestionSource {
  let i = 0;
  return {
    next: () => (i < questions.length ? questions[i++] : null),
    peek: (n) => questions.slice(i, i + n),
  };
}

/**
 * Beskonačan izvor: promiješani špil svih država; kad se potroši, novi špil u kojem
 * zadnjih `avoidRecent` država ide na kraj (da se ne ponove odmah).
 */
export function createEndlessSource(
  pool: QuestionPool,
  mode: Mode,
  rng: Rng,
  avoidRecent = 20,
): QuestionSource {
  const codes = pool.countries.map((c) => c.code);
  const buffer: Question[] = [];
  const recent: string[] = [];
  let deck: string[] = [];

  const refill = () => {
    const fresh = shuffle(codes, rng);
    const tail = fresh.filter((c) => recent.includes(c));
    deck = fresh.filter((c) => !recent.includes(c)).concat(tail);
  };

  const generate = (): Question => {
    if (deck.length === 0) refill();
    const code = deck.shift()!;
    recent.push(code);
    if (recent.length > avoidRecent) recent.shift();
    // typeName nema ponuđenih odgovora — zasebna grana, rng tijek ostalih modova je nepromijenjen
    return mode === 'typeName' ? { mode, answer: code, options: [] } : makeQuestion(pool, code, mode, rng);
  };

  return {
    next: () => buffer.shift() ?? generate(),
    peek: (n) => {
      while (buffer.length < n) buffer.push(generate());
      return buffer.slice(0, n);
    },
  };
}
