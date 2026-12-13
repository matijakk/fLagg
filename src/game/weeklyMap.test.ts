import { describe, expect, it } from 'vitest';
import worldMap from '../data/world-map.json';
import countriesJson from '../data/countries.json';
import { formatRangeHr } from '../dates';
import { dailyOutcome, sameWeek, weekdayIndex, weeklyDiscovery, weekRange, weekStart, type DailyLike } from './weeklyMap';

const day = (date: string, correctCodes: string[], practice = false): DailyLike => ({ date, correctCodes, practice });

describe('granice tjedna (pon–ned, kalendar Europe/Zagreb)', () => {
  it('ponedjeljak je početak, nedjelja kraj', () => {
    // 7. 12. 2026. je ponedjeljak, 13. 12. nedjelja
    expect(weekdayIndex('2026-12-07')).toBe(0);
    expect(weekdayIndex('2026-12-13')).toBe(6);
    expect(weekRange('2026-12-07')).toEqual(['2026-12-07', '2026-12-13']);
    expect(weekRange('2026-12-13')).toEqual(['2026-12-07', '2026-12-13']);
    expect(weekStart('2026-12-10')).toBe('2026-12-07');
  });

  it('nedjelja i sljedeći ponedjeljak su u različitim tjednima', () => {
    expect(sameWeek('2026-12-13', '2026-12-14')).toBe(false);
    expect(sameWeek('2026-12-06', '2026-12-07')).toBe(false);
    expect(sameWeek('2026-12-07', '2026-12-13')).toBe(true);
  });

  it('prijelaz godine: tjedan 28. 12. 2026. – 3. 1. 2027.', () => {
    expect(weekRange('2026-12-31')).toEqual(['2026-12-28', '2027-01-03']);
    expect(weekRange('2027-01-03')).toEqual(['2026-12-28', '2027-01-03']);
    expect(sameWeek('2026-12-28', '2027-01-03')).toBe(true);
    expect(sameWeek('2027-01-03', '2027-01-04')).toBe(false);
  });

  it('prijestupna godina i prijelaz mjeseca', () => {
    expect(weekRange('2028-02-29')).toEqual(['2028-02-28', '2028-03-05']);
    expect(weekRange('2026-12-01')).toEqual(['2026-11-30', '2026-12-06']);
  });

  it('oznaka raspona', () => {
    expect(formatRangeHr('2026-12-07', '2026-12-13')).toBe('7.–13. 12. 2026.');
    expect(formatRangeHr('2026-11-30', '2026-12-06')).toBe('30. 11. – 6. 12. 2026.');
    expect(formatRangeHr('2026-12-28', '2027-01-03')).toBe('28. 12. 2026. – 3. 1. 2027.');
  });
});

describe('weeklyDiscovery', () => {
  const results = [
    day('2026-12-06', ['ru']), // nedjelja prošlog tjedna — ne broji se
    day('2026-12-07', ['hr', 'fr']),
    day('2026-12-09', ['fr', 'de']), // fr ponovljena
    day('2026-12-10', ['it', 'hr', 'es']), // danas
    day('2026-12-14', ['jp']), // sljedeći tjedan — ne broji se
  ];

  it('unija ovog tjedna, ponavljanje se broji jednom', () => {
    const w = weeklyDiscovery(results, '2026-12-10');
    expect(w.codes).toEqual(['de', 'es', 'fr', 'hr', 'it']);
    expect(w.todayNew).toEqual(['it', 'es']); // hr je otkrivena već u ponedjeljak
    expect(w.todayPlayed).toBe(true);
  });

  it('bez današnjih (dijeljenje bez spoilera)', () => {
    const w = weeklyDiscovery(results, '2026-12-10', { includeToday: false });
    expect(w.codes).toEqual(['de', 'fr', 'hr']);
    expect(w.todayNew).toEqual(['it', 'es']);
  });

  it('novi tjedan kreće od nule', () => {
    const w = weeklyDiscovery(results, '2026-12-14');
    expect(w.codes).toEqual(['jp']);
    expect(w.todayNew).toEqual(['jp']);
  });

  it('trening (ponovljeni dnevni) i budući datumi se ne broje', () => {
    const w = weeklyDiscovery(
      [day('2026-12-07', ['hr']), day('2026-12-08', ['ru'], true), day('2026-12-12', ['us'])],
      '2026-12-08',
    );
    expect(w.codes).toEqual(['hr']);
    expect(w.todayPlayed).toBe(false);
    expect(w.todayNew).toEqual([]);
  });

  it('preko nove godine', () => {
    const w = weeklyDiscovery(
      [day('2026-12-27', ['ru']), day('2026-12-30', ['hr']), day('2027-01-02', ['fr', 'hr'])],
      '2027-01-02',
    );
    expect(w.codes).toEqual(['fr', 'hr']);
    expect(w.todayNew).toEqual(['fr']);
  });
});

describe('dailyOutcome', () => {
  it('pogođena u bilo kojem dijelu; promašena samo ako nijednom nije pogođena', () => {
    const out = dailyOutcome([
      { answers: [{ code: 'hr', correct: true }, { code: 'fr', correct: false }, { code: 'de', correct: false }] },
      { answers: [{ code: 'fr', correct: true }, { code: 'it', correct: false }] },
    ]);
    expect(out).toEqual({ correct: ['fr', 'hr'], missed: ['de', 'it'] });
  });
});

describe('world-map.json', () => {
  const map = worldMap as unknown as {
    width: number;
    height: number;
    countries: Record<string, { parts: { d: string; box: number[] | null }[]; dot?: number[] }>;
  };

  it('svaka država iz igre ima path ili kružić, i ništa više', () => {
    const codes = (countriesJson as { code: string }[]).map((c) => c.code).sort();
    expect(Object.keys(map.countries).sort()).toEqual(codes);
    for (const [code, c] of Object.entries(map.countries)) {
      expect([code, c.parts.length > 0 || !!c.dot]).toEqual([code, true]);
      // glavni dio uvijek ima vlastiti okvir
      if (c.parts.length) expect([code, Array.isArray(c.parts[0].box)]).toEqual([code, true]);
    }
  });

  it('okviri zastava su unutar karte (ništa preko antimeridijana)', () => {
    for (const [code, c] of Object.entries(map.countries)) {
      for (const p of c.parts) {
        if (!p.box) continue;
        const [x, y, w, h] = p.box;
        expect([code, x >= 0 && y >= 0 && x + w <= map.width + 1 && y + h <= map.height + 1]).toEqual([code, true]);
        expect([code, w < map.width / 2]).toEqual([code, true]);
      }
    }
  });
});
