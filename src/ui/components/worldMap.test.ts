import { describe, expect, it } from 'vitest';
import { partBox, type MapCountry } from './worldMap';

describe('partBox (cijela zastava rastegnuta na okvir dijela kopna)', () => {
  const c: MapCountry = {
    parts: [
      { d: 'M0,0Z', box: [10, 20, 300, 100] }, // glavni dio
      { d: 'M0,0Z', box: [500, 30, 40, 20] }, // npr. Aljaska — vlastita zastava
      { d: 'M0,0Z', box: null }, // sitni otočići — zastava glavnog dijela
    ],
  };

  it('svaki veći dio ima svoj okvir', () => {
    expect(partBox(c, 0)).toEqual([10, 20, 300, 100]);
    expect(partBox(c, 1)).toEqual([500, 30, 40, 20]);
  });

  it('sitni ostaci dijele okvir glavnog dijela', () => {
    expect(partBox(c, 2)).toEqual([10, 20, 300, 100]);
  });

  it('kružić ima vlastiti kvadratni okvir', () => {
    const [, , w, h] = partBox({ parts: [], dot: [100, 50] }, 'dot');
    expect(w).toBeCloseTo(h);
    expect(w).toBeGreaterThan(0);
  });
});
