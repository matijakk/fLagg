// Ručne dopune za države kojih nema (ili su nepotpune) u izvorima.
// World Bank nema Vatikan ni Tajvan.
export const EXTRA_CODES = ['va', 'ps', 'xk', 'tw'];

/** Populacija tamo gdje je World Bank nema (približne vrijednosti, ručno). */
export const POPULATION_OVERRIDES = {
  va: 800, // Vatikan, procjena
  tw: 23_400_000, // Tajvan, procjena
};

/** Korekcije regije/podregije (ako izvor ima nešto neočekivano). */
export const REGION_OVERRIDES = {
  // primjer: xk: { region: 'europe', subregion: 'Southeast Europe' },
};
