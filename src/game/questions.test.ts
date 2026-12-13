import { describe, expect, it } from 'vitest';
import countriesJson from '../data/countries.json';
import { createEndlessSource, createPool, makeQuestion } from './questions';
import { mulberry32 } from './rng';
import type { Country } from './types';

const countries = countriesJson as Country[];
const pool = createPool(countries);

describe('podaci', () => {
  it('197 država, twins simetrični i postojeći', () => {
    expect(countries).toHaveLength(197);
    for (const c of countries) {
      for (const t of c.twins) {
        expect(pool.byCode.get(t)?.twins).toContain(c.code);
      }
    }
  });
});

describe('makeQuestion', () => {
  const rng = mulberry32(12345);
  const questions = Array.from({ length: 10_000 }, (_, i) =>
    makeQuestion(pool, countries[i % countries.length].code, 'nameToFlag', rng),
  );

  it('4 jedinstvene opcije, točna uključena', () => {
    for (const q of questions) {
      expect(q.options).toHaveLength(4);
      expect(new Set(q.options).size).toBe(4);
      expect(q.options).toContain(q.answer);
    }
  });

  it('nikad dvije države iz iste twins grupe', () => {
    for (const q of questions) {
      for (const a of q.options) {
        const twins = pool.byCode.get(a)!.twins;
        for (const b of q.options) expect(twins).not.toContain(b);
      }
    }
  });

  it('pitanje s državom iz twins grupe ne sadrži njen par (Čad)', () => {
    const r = mulberry32(7);
    for (let i = 0; i < 500; i++) {
      const q = makeQuestion(pool, 'td', 'flagToName', r);
      expect(q.options).not.toContain('ro');
      expect(q.options).not.toContain('ad');
      expect(q.options).not.toContain('md');
    }
  });

  it('otprilike pola distraktora iz iste regije', () => {
    let same = 0;
    let total = 0;
    for (const q of questions) {
      const region = pool.byCode.get(q.answer)!.region;
      for (const o of q.options) {
        if (o === q.answer) continue;
        total++;
        if (pool.byCode.get(o)!.region === region) same++;
      }
    }
    // 1.5/3 iz regije + dio nasumičnih koji slučajno padnu u istu regiju
    const ratio = same / total;
    expect(ratio).toBeGreaterThan(0.5);
    expect(ratio).toBeLessThan(0.75);
  });

  it('točan odgovor podjednako raspoređen po pozicijama', () => {
    const counts = [0, 0, 0, 0];
    for (const q of questions) counts[q.options.indexOf(q.answer)]++;
    for (const c of counts) expect(c / questions.length).toBeGreaterThan(0.2);
  });
});

describe('createEndlessSource', () => {
  it('prolazi kroz sve države prije ponavljanja', () => {
    const src = createEndlessSource(pool, 'flagToName', mulberry32(1));
    const seen = new Set<string>();
    for (let i = 0; i < countries.length; i++) seen.add(src.next()!.answer);
    expect(seen.size).toBe(countries.length);
  });

  it('peek ne troši pitanja', () => {
    const src = createEndlessSource(pool, 'nameToFlag', mulberry32(2));
    const peeked = src.peek(3);
    expect(src.next()).toEqual(peeked[0]);
    expect(src.next()).toEqual(peeked[1]);
  });

  it('nema ponavljanja na prijelazu špila', () => {
    const src = createEndlessSource(pool, 'nameToFlag', mulberry32(3));
    const seq = Array.from({ length: countries.length * 3 }, () => src.next()!.answer);
    for (let i = 0; i < seq.length; i++) {
      const window = seq.slice(Math.max(0, i - 20), i);
      expect(window).not.toContain(seq[i]);
    }
  });

  it('typeName: bez ponuđenih odgovora, svi kroz špil', () => {
    const src = createEndlessSource(pool, 'typeName', mulberry32(4));
    const qs = Array.from({ length: countries.length }, () => src.next()!);
    expect(qs.every((q) => q.mode === 'typeName' && q.options.length === 0)).toBe(true);
    expect(new Set(qs.map((q) => q.answer)).size).toBe(countries.length);
  });
});
