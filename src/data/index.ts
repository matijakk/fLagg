import countriesJson from './countries.json';
import tiersJson from './tiers.json';
import { createPool } from '../game/questions';
import type { Country, Tier } from '../game/types';

export const countries = countriesJson as Country[];
const tiers = tiersJson as Record<string, number>;

export const pool = createPool(countries);

export function country(code: string): Country {
  const c = pool.byCode.get(code);
  if (!c) throw new Error(`Nepoznat kod: ${code}`);
  return c;
}

export const nameOf = (code: string): string => country(code).nameHr;

export function tierOf(code: string): Tier {
  const t = tiers[code];
  return t === 1 || t === 2 || t === 3 ? t : 3;
}

export const flagUrl = (code: string): string => `${import.meta.env.BASE_URL}flags/${code}.svg`;
