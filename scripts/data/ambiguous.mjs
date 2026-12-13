// RUČNO ODRŽAVANO — upisi koji odgovaraju VIŠE država (mod "Upiši državu").
// Takav upis se ne kažnjava: igra traži "Preciziraj" i čeka novi upis.
// Ključ je upis kako ga igrač piše (normalizacija se radi u src/game/matching.ts),
// vrijednost su kodovi svih država na koje može misliti.
//
// Odluka — "Kongo": u hrvatskom je to kratki naziv Republike Kongo (cg), pa NIJE
// dvosmislen (alias je od cg, kao i engleski "Congo"). Za DR Kongo (cd) treba
// "DR Kongo", "DRK", "Demokratska Republika Kongo", "Kongo-Kinshasa" ili "Zair".
//
// Test u src/game/matching.test.ts pada ako dvije države dijele isti normalizirani
// naziv/alias, a taj upis nije naveden ovdje.

/** @type {Record<string, string[]>} */
export const AMBIGUOUS = {
  Koreja: ['kp', 'kr'],
  Korea: ['kp', 'kr'],
  Sjeverna: ['kp', 'mk'],
  Južna: ['kr', 'ss', 'za'],
};
