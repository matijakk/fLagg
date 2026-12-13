import { describe, expect, it } from 'vitest';
import { LocalResultsStore, type KeyValue } from './localResultsStore';
import { buildDailyResult, type PartResult } from './ResultsStore';

function memoryKv(): KeyValue {
  const m = new Map<string, string>();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v) };
}

const part = (mode: PartResult['mode'], codes: [string, boolean][]): PartResult => ({
  mode,
  durationSec: 60,
  penaltySec: 3,
  score: codes.filter(([, ok]) => ok).length * 100,
  correct: codes.filter(([, ok]) => ok).length,
  wrong: codes.filter(([, ok]) => !ok).length,
  answers: codes.map(([code, correct]) => ({
    code,
    correct,
    pickedCode: correct ? code : 'zz',
    points: correct ? 100 : 0,
  })),
});

const daily = (date: string) =>
  buildDailyResult(date, [
    part('nameToFlag', [['hr', true], ['fr', false], ['de', true]]),
    part('flagToName', [['hr', true], ['it', true]]),
  ]);

describe('buildDailyResult', () => {
  it('zbraja bodove i skuplja jedinstvene točne kodove', () => {
    const r = daily('2026-12-13');
    expect(r.totalScore).toBe(400);
    expect(r.correctCodes).toEqual(['de', 'hr', 'it']);
  });
});

describe('LocalResultsStore', () => {
  it('broji se samo prvi pokušaj dana, drugi je trening', async () => {
    const store = new LocalResultsStore(memoryKv());
    const first = await store.saveDaily(daily('2026-12-13'));
    expect(first.counted).toBe(true);
    expect(first.saved.practice).toBe(false);

    const second = await store.saveDaily({ ...daily('2026-12-13'), totalScore: 9999 });
    expect(second.counted).toBe(false);
    expect(second.saved.practice).toBe(true);
    expect((await store.getDaily('2026-12-13'))?.totalScore).toBe(400);
  });

  it('rekordi po modu, timeru i kazni', async () => {
    const store = new LocalResultsStore(memoryKv());
    const base = { ...part('nameToFlag', [['hr', true]]), finishedAt: '' };
    expect((await store.saveFreeGame({ ...base, score: 500 })).isRecord).toBe(true);
    expect((await store.saveFreeGame({ ...base, score: 300 })).isRecord).toBe(false);
    expect(await store.getBest('nameToFlag', 60, 3)).toBe(500);
    expect(await store.getBest('nameToFlag', 30, 3)).toBeNull();
    expect(await store.getBest('flagToName', 60, 3)).toBeNull();

    // bez kazne je lakše — zaseban rekord, ne ruši onaj s −3 s
    expect((await store.saveFreeGame({ ...base, penaltySec: 0, score: 300 })).isRecord).toBe(true);
    expect(await store.getBest('nameToFlag', 60, 0)).toBe(300);
    expect(await store.getBest('nameToFlag', 60, 3)).toBe(500);
    const { records } = await store.getStats('2026-12-13');
    expect(records).toEqual(
      expect.arrayContaining([
        { mode: 'nameToFlag', durationSec: 60, penaltySec: 3, score: 500 },
        { mode: 'nameToFlag', durationSec: 60, penaltySec: 0, score: 300 },
      ]),
    );
  });

  it('statistika: niz dana i najčešće promašene', async () => {
    const store = new LocalResultsStore(memoryKv());
    await store.saveDaily(daily('2026-12-11'));
    await store.saveDaily(daily('2026-12-12'));
    await store.saveDaily(daily('2026-12-13'));
    const stats = await store.getStats('2026-12-13');
    expect(stats.dailyStreak).toBe(3);
    expect(stats.mostMissed[0]).toEqual({ code: 'fr', count: 3 });
    // niz vrijedi i ako danas još nije odigran
    expect((await store.getStats('2026-12-14')).dailyStreak).toBe(3);
    expect((await store.getStats('2026-12-15')).dailyStreak).toBe(0);
  });
});
