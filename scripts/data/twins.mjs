// RUČNO ODRŽAVANO — grupe gotovo identičnih (ili lako zamjenjivih) zastava.
// Unutar grupe svaka država postaje "twin" svake druge. U istom pitanju nikad se
// ne pojave dvije države koje su međusobno twins.
export const TWIN_GROUPS = [
  ['td', 'ro', 'ad', 'md'], // Čad, Rumunjska, Andora, Moldavija
  ['id', 'mc'], // Indonezija, Monako
  ['ie', 'ci'], // Irska, Obala Bjelokosti
  ['au', 'nz'], // Australija, Novi Zeland
  ['sn', 'ml', 'gn'], // Senegal, Mali, Gvineja
  ['nl', 'lu'], // Nizozemska, Luksemburg
  ['si', 'sk', 'ru'], // Slovenija, Slovačka, Rusija
  ['co', 'ec'], // Kolumbija, Ekvador
  ['sv', 'ni', 'hn'], // Salvador, Nikaragva, Honduras
  ['jo', 'ps'], // Jordan, Palestina
  ['eg', 'iq', 'sy', 'ye'], // Egipat, Irak, Sirija, Jemen
  ['bh', 'qa'], // Bahrein, Katar
  ['ht', 'li'], // Haiti, Lihtenštajn
  ['bo', 'gh'], // Bolivija, Gana
  ['ne', 'in'], // Niger, Indija
  ['at', 'lv'], // Austrija, Latvija
  ['ws', 'tw'], // Samoa, Tajvan
  ['it', 'mx'], // Italija, Meksiko
];

/** Granični kandidati — NISU uključeni, samo za ručnu odluku (idu u TODO). */
export const TWIN_CANDIDATES = [
  ['us', 'lr', 'SAD – Liberija (pruge, jedna zvijezda)'],
  ['tr', 'tn', 'Turska – Tunis (polumjesec i zvijezda na crvenom)'],
  ['it', 'ie', 'Italija – Irska (zeleno-bijela trobojnica)'],
  ['nl', 'py', 'Nizozemska – Paragvaj'],
  ['my', 'us', 'Malezija – SAD'],
  ['ro', 'be', 'Rumunjska – Belgija'],
  ['pl', 'id', 'Poljska – Indonezija (obrnute boje)'],
];
