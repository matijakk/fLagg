/**
 * Usklađivač za mod "Upiši državu" nad stvarnim podacima. Učitava se lazy
 * (dinamički import iz ekrana igre), pa indeks i ambiguous.json nisu u početnom bundleu.
 */
import ambiguousJson from './ambiguous.json';
import { countries } from './index';
import { buildMatchIndex, matchAnswer, type MatchResult } from '../game/matching';

const index = buildMatchIndex(countries, ambiguousJson as Record<string, string[]>);

export const matchCountry = (input: string): MatchResult => matchAnswer(input, index);
