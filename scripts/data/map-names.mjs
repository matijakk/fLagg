// RUČNO ODRŽAVANO — mapiranje značajki Natural Earth (world-atlas 50m) na naše kodove
// kad ISO numerički kod nedostaje ili kad dio treba pripojiti državi.
// Ključ je `properties.name` iz world-atlas; vrijednost je alpha-2 kod iz countries.json.
//
// Odluke:
// - Kosovo: Natural Earth nema ISO kod → xk.
// - Sjeverni Cipar i Somaliland: pripojeni Cipru i Somaliji (granice prema UN-u, kao i
//   skup država u igri).
// - Ostalo bez koda (Indian Ocean Ter., Siachen Glacier) ostaje sivo, izvan igre.

/** @type {Record<string, string>} */
export const MAP_NAME_TO_CODE = {
  Kosovo: 'xk',
  'N. Cyprus': 'cy',
  Somaliland: 'so',
};

/** ISO numerički kodovi koji se izbacuju s karte (Antarktika). */
export const MAP_EXCLUDE_IDS = ['010'];
