/**
 * Usklađivanje upisanog naziva države (mod "Upiši državu"). Čisti modul, bez DOM-a.
 *
 * Pravila (redom):
 *  1. Upis i svi nazivi se normaliziraju (normalize) — mala slova, bez dijakritika,
 *     bez interpunkcije; redoslijed riječi se ignorira (uspoređuje se i sortirani oblik).
 *  2. Točan pogodak naziva/aliasa jedne države → ta država (čak i ako je to krivi odgovor:
 *     točan naziv druge države nikad nije "tipfeler").
 *     Točan pogodak dvosmislenog upisa (ambiguous.json, npr. "Koreja") → 'ambiguous'.
 *  3. Inače Damerau–Levenshtein (OSA). Tolerancija ovisi o duljini kandidatskog naziva
 *     (bez razmaka): ≤4 → 0, 5–8 → 1, >8 → 2. Prihvaća se samo ako SVI najbliži oblici
 *     (minimalna udaljenost, bez obzira na njihovu toleranciju) pripadaju jednoj državi.
 *     Ako su najbliži oblici više država, a barem jedan je unutar tolerancije → 'ambiguous'.
 *  4. Sve ostalo → 'none'.
 */

export interface MatchCountry {
  code: string;
  nameHr: string;
  nameEn: string;
  aliases: readonly string[];
}

export type MatchResult =
  | { kind: 'match'; code: string; exact: boolean }
  | { kind: 'ambiguous' }
  | { kind: 'none' };

interface Entry {
  key: string;
  codes: ReadonlySet<string>;
  /** dopuštena udaljenost za ovaj oblik */
  tolerance: number;
}

export interface MatchIndex {
  exact: ReadonlyMap<string, ReadonlySet<string>>;
  entries: readonly Entry[];
}

const APOSTROPHES = /['’ʼ`´]/g;

/** Normalizacija: đ→dj (ili zadano), bez dijakritika i interpunkcije, jedan razmak. */
export function normalize(text: string, dj = 'dj'): string {
  return text
    .toLowerCase()
    .replace(/đ/g, dj)
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(APOSTROPHES, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

/** Riječi abecednim redom — za usporedbu bez obzira na redoslijed riječi. */
export const sortWords = (normalized: string): string => normalized.split(' ').sort().join(' ');

export function toleranceFor(normalized: string): number {
  const len = normalized.replace(/ /g, '').length;
  return len <= 4 ? 0 : len <= 8 ? 1 : 2;
}

/** Svi ključevi pod kojima se naziv traži: obje varijante za đ, izvorni i sortirani redoslijed. */
export function keysFor(name: string): string[] {
  const forms = new Set([normalize(name, 'dj'), normalize(name, 'd')]);
  for (const f of [...forms]) forms.add(sortWords(f));
  forms.delete('');
  return [...forms];
}

/**
 * Optimal string alignment (Damerau–Levenshtein bez višestrukog uređivanja istog
 * podniza): umetanje, brisanje, zamjena i zamjena susjednih znakova koštaju 1.
 */
export function editDistance(a: string, b: string): number {
  if (a === b) return 0;
  const n = a.length;
  const m = b.length;
  if (!n) return m;
  if (!m) return n;
  let prev2 = new Array<number>(m + 1).fill(0);
  let prev = Array.from({ length: m + 1 }, (_, j) => j);
  let cur = new Array<number>(m + 1).fill(0);
  for (let i = 1; i <= n; i++) {
    cur[0] = i;
    for (let j = 1; j <= m; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        v = Math.min(v, prev2[j - 2] + 1);
      }
      cur[j] = v;
    }
    [prev2, prev, cur] = [prev, cur, prev2];
  }
  return prev[m];
}

export function buildMatchIndex(
  countries: readonly MatchCountry[],
  ambiguous: Readonly<Record<string, readonly string[]>> = {},
): MatchIndex {
  const exact = new Map<string, Set<string>>();
  const add = (name: string, codes: readonly string[]) => {
    for (const key of keysFor(name)) {
      const set = exact.get(key) ?? new Set<string>();
      for (const c of codes) set.add(c);
      exact.set(key, set);
    }
  };
  for (const c of countries) {
    for (const name of [c.nameHr, c.nameEn, ...c.aliases]) add(name, [c.code]);
  }
  for (const [term, codes] of Object.entries(ambiguous)) add(term, codes);

  const entries = [...exact].map(([key, codes]) => ({ key, codes, tolerance: toleranceFor(key) }));
  return { exact, entries };
}

/** Najveća tolerancija — oblici čija se duljina razlikuje više od ovoga ne mogu pobijediti. */
const MAX_TOLERANCE = 2;

export function matchAnswer(input: string, index: MatchIndex): MatchResult {
  const q = normalize(input);
  if (!q) return { kind: 'none' };
  const qs = sortWords(q);

  const hit = index.exact.get(q) ?? index.exact.get(qs);
  if (hit) {
    return hit.size === 1 ? { kind: 'match', code: [...hit][0], exact: true } : { kind: 'ambiguous' };
  }

  let best = Infinity;
  let nearest: Entry[] = [];
  for (const e of index.entries) {
    if (Math.abs(e.key.length - q.length) > MAX_TOLERANCE) continue;
    const d = Math.min(editDistance(q, e.key), qs === q ? Infinity : editDistance(qs, e.key));
    if (d < best) {
      best = d;
      nearest = [e];
    } else if (d === best) {
      nearest.push(e);
    }
  }
  if (!nearest.some((e) => best <= e.tolerance)) return { kind: 'none' };

  const codes = new Set(nearest.flatMap((e) => [...e.codes]));
  return codes.size === 1 ? { kind: 'match', code: [...codes][0], exact: false } : { kind: 'ambiguous' };
}
