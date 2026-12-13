import { describe, expect, it } from 'vitest';
import { flagPlacement, type MapCountry } from './worldMap';

const country = (box: [number, number, number, number], aspect: number): MapCountry => ({ d: 'M0,0Z', box, aspect });

describe('flagPlacement (zastava pokriva okvir bez rastezanja)', () => {
  it('širok okvir: zastava široka kao okvir, viša od njega, centrirana okomito', () => {
    // Rusija-oblik: okvir 300×100, zastava 3:2 → 300×200, pomak −50
    expect(flagPlacement(country([10, 20, 300, 100], 1.5), false)).toEqual({
      tile: [10, 20, 300, 100],
      image: [0, -50, 300, 200],
    });
  });

  it('visok okvir: zastava visoka kao okvir, šira od njega, centrirana vodoravno', () => {
    // Čile-oblik: okvir 20×200, zastava 3:2 → 300×200, pomak −140
    expect(flagPlacement(country([0, 0, 20, 200], 1.5), false).image).toEqual([-140, 0, 300, 200]);
  });

  it('kružić koristi vlastiti okvir', () => {
    const c: MapCountry = { d: '', box: null, dot: [100, 50], aspect: 1 };
    const { tile, image } = flagPlacement(c, true);
    expect(tile[2]).toBeCloseTo(tile[3]);
    expect(image).toEqual([0, 0, tile[2], tile[3]].map((n) => Math.round(n * 100) / 100));
  });
});
