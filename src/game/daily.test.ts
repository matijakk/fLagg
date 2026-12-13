import { describe, expect, it } from 'vitest';
import countriesJson from '../data/countries.json';
import { DAILY_QUESTIONS_PER_PART, generateDaily, zagrebDate } from './daily';
import { createPool } from './questions';
import { hashString } from './rng';
import type { Country } from './types';

const countries = countriesJson as Country[];
const pool = createPool(countries);

describe('generateDaily', () => {
  it('zaključan izazov za fiksne datume (promjena = svjesna odluka, vidi CLAUDE.md)', () => {
    const fingerprint = (date: string) =>
      hashString(JSON.stringify(generateDaily(date, pool).parts.map((p) => p.questions)));
    expect([fingerprint('2026-12-13'), fingerprint('2027-01-01')]).toEqual([4176908226, 2176620262]);
  });

  it('isti datum uvijek daje isti izazov', () => {
    const a = generateDaily('2026-12-13', pool);
    const b = generateDaily('2026-12-13', pool);
    expect(a).toEqual(b);
  });

  it('ne ovisi o redoslijedu ulaznih država', () => {
    const reversed = createPool(countries.slice().reverse());
    expect(generateDaily('2026-12-13', reversed)).toEqual(generateDaily('2026-12-13', pool));
  });

  it('različiti datumi daju različit izazov', () => {
    const days = ['2026-12-13', '2026-12-14', '2027-01-01', '2026-12-12'];
    const firsts = days.map((d) =>
      generateDaily(d, pool).parts[0].questions.map((q) => q.answer).join(','),
    );
    expect(new Set(firsts).size).toBe(days.length);
  });

  it('dva dijela: mod 1 pa mod 2, po 60 s, kazna 1 s i 80 različitih pitanja', () => {
    const { parts } = generateDaily('2026-12-13', pool);
    expect(parts.map((p) => [p.mode, p.durationSec, p.penaltySec])).toEqual([
      ['nameToFlag', 60, 1],
      ['flagToName', 60, 1],
    ]);
    for (const p of parts) {
      expect(p.questions).toHaveLength(DAILY_QUESTIONS_PER_PART);
      expect(new Set(p.questions.map((q) => q.answer)).size).toBe(DAILY_QUESTIONS_PER_PART);
      expect(p.questions.every((q) => q.mode === p.mode)).toBe(true);
    }
  });
});

describe('zagrebDate', () => {
  it('koristi vrijeme u Zagrebu, ne UTC', () => {
    // 23:30 UTC 13.12. = 00:30 CET 14.12.
    expect(zagrebDate(new Date('2026-12-13T23:30:00Z'))).toBe('2026-12-14');
    expect(zagrebDate(new Date('2026-12-13T22:59:00Z'))).toBe('2026-12-13');
    // ljetno računanje vremena (CEST, UTC+2)
    expect(zagrebDate(new Date('2026-07-01T22:30:00Z'))).toBe('2026-07-02');
    expect(zagrebDate(new Date('2026-07-01T21:30:00Z'))).toBe('2026-07-01');
  });
});
