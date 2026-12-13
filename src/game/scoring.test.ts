import { describe, expect, it } from 'vitest';
import { accuracy, applyAnswer, basePoints, comboBonus, initialScore } from './scoring';

describe('basePoints', () => {
  it('množi 100 s multiplikatorom tiera', () => {
    expect(basePoints(1)).toBe(100);
    expect(basePoints(2)).toBe(120);
    expect(basePoints(3)).toBe(150);
  });
});

describe('comboBonus', () => {
  it('nema bonusa do uključivo 3. uzastopnog', () => {
    expect([0, 1, 2, 3].map(comboBonus)).toEqual([0, 0, 0, 0]);
  });
  it('+10 za svaki iznad 3., najviše +50', () => {
    expect([4, 5, 6, 7, 8, 9, 50].map(comboBonus)).toEqual([10, 20, 30, 40, 50, 50, 50]);
  });
});

describe('applyAnswer', () => {
  it('točan odgovor dodaje bodove i povećava niz', () => {
    const { state, points } = applyAnswer(initialScore(), true, 2);
    expect(points).toBe(120);
    expect(state).toEqual({ score: 120, streak: 1, correct: 1, wrong: 0 });
  });

  it('niz od 5 tier-1 odgovora: 100+100+100+110+120', () => {
    let s = initialScore();
    const pts: number[] = [];
    for (let i = 0; i < 5; i++) {
      const r = applyAnswer(s, true, 1);
      s = r.state;
      pts.push(r.points);
    }
    expect(pts).toEqual([100, 100, 100, 110, 120]);
    expect(s.score).toBe(530);
  });

  it('netočan odgovor resetira niz, ne mijenja bodove', () => {
    let s = initialScore();
    for (let i = 0; i < 4; i++) s = applyAnswer(s, true, 3).state;
    const { state, points } = applyAnswer(s, false, 3);
    expect(points).toBe(0);
    expect(state.score).toBe(s.score);
    expect(state.streak).toBe(0);
    expect(state.wrong).toBe(1);
    // nakon reseta bonus kreće ispočetka
    expect(applyAnswer(state, true, 3).points).toBe(150);
  });

  it('bonus se ne množi tierom', () => {
    let s = initialScore();
    for (let i = 0; i < 3; i++) s = applyAnswer(s, true, 3).state;
    expect(applyAnswer(s, true, 3).points).toBe(160);
  });
});

describe('accuracy', () => {
  it('postotak zaokružen; 0 bez odgovora', () => {
    expect(accuracy(0, 0)).toBe(0);
    expect(accuracy(3, 1)).toBe(75);
    expect(accuracy(2, 1)).toBe(67);
  });
});
