import { describe, expect, it } from 'vitest';
import ambiguousJson from '../data/ambiguous.json';
import countriesJson from '../data/countries.json';
import {
  buildMatchIndex,
  editDistance,
  keysFor,
  matchAnswer,
  normalize,
  toleranceFor,
  type MatchResult,
} from './matching';
import type { Country } from './types';

const countries = countriesJson as Country[];
const ambiguous = ambiguousJson as Record<string, string[]>;
const index = buildMatchIndex(countries, ambiguous);
const m = (input: string): MatchResult => matchAnswer(input, index);
/** kod pogođene države, 'ambiguous' ili 'none' */
const r = (input: string): string => {
  const res = m(input);
  return res.kind === 'match' ? res.code : res.kind;
};

/** Očekivanja kao tablica: upis → kod | 'ambiguous' | 'none' */
function expectAll(table: Record<string, string>) {
  const got = Object.fromEntries(Object.keys(table).map((k) => [k, r(k)]));
  expect(got).toEqual(table);
}

describe('normalize', () => {
  it('mala slova, bez dijakritika, interpunkcije i viška razmaka', () => {
    expect(normalize('  Bosna   I  Hercegovina!! ')).toBe('bosna i hercegovina');
    expect(normalize('ČĆŠŽ čćšž')).toBe('ccsz ccsz');
    expect(normalize('Gvineja-Bisau')).toBe('gvineja bisau');
    expect(normalize('Côte d’Ivoire')).toBe('cote divoire');
    expect(normalize("Côte d'Ivoire")).toBe('cote divoire');
    expect(normalize('!!!')).toBe('');
  });

  it('đ → dj (ili d)', () => {
    expect(normalize('Fiđi')).toBe('fidji');
    expect(normalize('Fiđi', 'd')).toBe('fidi');
    expect(normalize('ĐIBUTI')).toBe('djibuti');
  });

  it('ključevi uključuju obje varijante za đ i sortirani redoslijed riječi', () => {
    expect(keysFor('Fiđi').sort()).toEqual(['fidi', 'fidji']);
    expect(keysFor('Sudan Južni').sort()).toEqual(['juzni sudan', 'sudan juzni']);
  });
});

describe('editDistance (Damerau–Levenshtein, OSA)', () => {
  it.each([
    ['', '', 0],
    ['abc', '', 3],
    ['kitten', 'sitting', 3],
    ['irak', 'iran', 1],
    ['mlai', 'mali', 1], // zamjena susjednih = 1
    ['austrija', 'australija', 2],
  ])('%s ↔ %s = %i', (a, b, d) => {
    expect(editDistance(a, b)).toBe(d);
    expect(editDistance(b, a)).toBe(d);
  });

  it('tolerancija ovisi o duljini (bez razmaka)', () => {
    expect(toleranceFor('iran')).toBe(0);
    expect(toleranceFor('malta')).toBe(1);
    expect(toleranceFor('slovacka')).toBe(1);
    expect(toleranceFor('slovenija')).toBe(2);
    expect(toleranceFor('bih')).toBe(0);
    expect(toleranceFor('ab cd')).toBe(0);
  });
});

describe('podaci', () => {
  it('svaki naziv, engleski naziv i alias vodi na svoju državu', () => {
    for (const c of countries) {
      for (const name of [c.nameHr, c.nameEn, ...c.aliases]) {
        expect([name, r(name)]).toEqual([name, c.code]);
      }
    }
  });

  it('dvije države ne dijele normalizirani naziv osim ako je upis u ambiguous.json', () => {
    const allowed = new Set(Object.keys(ambiguous).flatMap(keysFor));
    const clashes = [...index.exact]
      .filter(([key, codes]) => codes.size > 1 && !allowed.has(key))
      .map(([key, codes]) => `${key}: ${[...codes].join(', ')}`);
    expect(clashes).toEqual([]);
  });
});

describe('matchAnswer', () => {
  it('točan pogodak je označen kao exact, tipfeler nije', () => {
    expect(m('Hrvatska')).toEqual({ kind: 'match', code: 'hr', exact: true });
    expect(m('Hrvatksa')).toEqual({ kind: 'match', code: 'hr', exact: false });
  });

  it('prazno, interpunkcija i nepoznato → none', () => {
    expectAll({ '': 'none', '   ': 'none', '!!!': 'none', Atlantida: 'none', Jugoslavija: 'none' });
  });

  it('traženi aliasi', () => {
    expectAll({
      SAD: 'us',
      Amerika: 'us',
      USA: 'us',
      BiH: 'ba',
      Bosna: 'ba',
      'Bjelokosna Obala': 'ci',
      "Côte d'Ivoire": 'ci',
      'Cote dIvoire': 'ci',
      'cote d ivoire': 'ci',
      UK: 'gb',
      'Velika Britanija': 'gb',
      Češka: 'cz',
      Čehija: 'cz',
      'Istočni Timor': 'tl',
      'Timor-Leste': 'tl',
      'Timor Leste': 'tl',
      Mjanmar: 'mm',
      Mijanmar: 'mm',
      Burma: 'mm',
      Esvatini: 'sz',
      Svazi: 'sz',
    });
  });

  it('bez dijakritika i s đ na oba načina', () => {
    expectAll({ Cile: 'cl', 'juzna afrika': 'za', Fiđi: 'fj', Fidji: 'fj', Fidi: 'fj', Fidzi: 'fj' });
  });

  it('redoslijed riječi se ignorira', () => {
    expectAll({
      'Gvineja Ekvatorijalna': 'gq',
      'Koreja Južna': 'kr',
      'Sudan Južni': 'ss',
      'Republika Dominikanska': 'do',
      'Hercegovina i Bosna': 'ba',
    });
  });

  it('Austrija / Australija', () => {
    expectAll({
      Austrija: 'at',
      Austria: 'at',
      Australija: 'au',
      Australia: 'au',
      Austrja: 'at',
      Australja: 'au',
      Austrlija: 'ambiguous', // jednako blizu objema
    });
  });

  it('Niger / Nigerija', () => {
    expectAll({ Niger: 'ne', Nigerija: 'ng', Nigeria: 'ng', Nigerja: 'ng', Nigr: 'ne' });
  });

  it('Mali / Malta / Malavi', () => {
    expectAll({
      Mali: 'ml',
      Malta: 'mt',
      Malavi: 'mw',
      Malawi: 'mw',
      Malavii: 'mw',
      Mlai: 'none', // 4 slova → bez tolerancije
      Malti: 'ambiguous', // Malta i Mali jednako blizu
      Malvi: 'ambiguous', // Malavi i Mali jednako blizu
    });
  });

  it('Gvineja / Gvineja Bisau / Ekvatorska Gvineja / Papua Nova Gvineja', () => {
    expectAll({
      Gvineja: 'gn',
      Guinea: 'gn',
      Gvinea: 'gn',
      'Gvineja Bisau': 'gw',
      'Gvineja-Bissau': 'gw',
      'Gvineja Bisao': 'gw',
      'Ekvatorska Gvineja': 'gq',
      'Ekvatorijalna Gvineja': 'gq',
      'Papua Nova Gvineja': 'pg',
      PNG: 'pg',
      'Nova Gvineja': 'none',
    });
  });

  it('Dominika / Dominikanska Republika', () => {
    expectAll({
      Dominika: 'dm',
      Dominica: 'dm',
      Dominka: 'dm',
      'Dominikanska Republika': 'do',
      Dominikana: 'do',
      'Dominican Republic': 'do',
    });
  });

  it('Slovačka / Slovenija', () => {
    expectAll({
      Slovačka: 'sk',
      Slovacka: 'sk',
      Slovakia: 'sk',
      Slovaka: 'sk',
      Slovenija: 'si',
      Slovenia: 'si',
      Slovenjia: 'si',
    });
  });

  it('Iran / Irak — kratki nazivi bez tolerancije', () => {
    expectAll({ Iran: 'ir', Irak: 'iq', Iraq: 'iq', Irn: 'none', Iram: 'none' });
  });

  it('Sudan / Južni Sudan', () => {
    expectAll({ Sudan: 'sd', 'Južni Sudan': 'ss', 'Juzni Sudan': 'ss', 'South Sudan': 'ss', 'Juzni Sudn': 'ss' });
  });

  it('Koreje: samo "Koreja" je dvosmislena', () => {
    expectAll({
      Koreja: 'ambiguous',
      Korea: 'ambiguous',
      Koreya: 'ambiguous',
      'Sjeverna Koreja': 'kp',
      'North Korea': 'kp',
      DNRK: 'kp',
      'Južna Koreja': 'kr',
      'South Korea': 'kr',
      'Republika Koreja': 'kr',
      Sjeverna: 'ambiguous',
      Južna: 'ambiguous',
    });
  });

  it('Konga: "Kongo" je Republika Kongo, DR Kongo traži DR/Demokratska', () => {
    expectAll({
      Kongo: 'cg',
      Congo: 'cg',
      'Republika Kongo': 'cg',
      'Kongo-Brazzaville': 'cg',
      'DR Kongo': 'cd',
      DRK: 'cd',
      'Demokratska Republika Kongo': 'cd',
      'Kongo Demokratska Republika': 'cd',
      'Kongo-Kinshasa': 'cd',
      Zair: 'cd',
    });
  });

  it('točan naziv druge države nikad nije tipfeler', () => {
    // svaki naziv neke države vodi točno na nju, iako je na udaljenosti 1–2 od druge
    for (const [typed, code] of [
      ['Austrija', 'at'],
      ['Niger', 'ne'],
      ['Mali', 'ml'],
      ['Malta', 'mt'],
      ['Iran', 'ir'],
      ['Sudan', 'sd'],
      ['Gvineja', 'gn'],
      ['Dominika', 'dm'],
    ] as const) {
      expect(m(typed)).toEqual({ kind: 'match', code, exact: true });
    }
  });
});
