# fLagg

Igra pogađanja zastava (**f**lag guessing game). Statička web aplikacija — Vite + vanilla
TypeScript, bez frameworka i bez backenda — objavljena na GitHub Pages.

- **Dnevni izazov**: isti za sve igrače (datum u zoni Europe/Zagreb), dva dijela po 60 s:
  država → zastava, pa zastava → država. Boduje se prvi pokušaj dana; ponavljanje je trening.
  Rezultat se može podijeliti (Web Share API / međuspremnik).
- **Slobodna igra**: beskonačna, 30 / 60 / 100 / 120 s, kazna za netočan odgovor
  −3 / −1 / 0 s, lokalni rekordi po kombinaciji. Tri moda:
  država → zastava, zastava → država i **Upiši državu** (vidi dolje).
- **Tjedna karta svijeta**: države pogođene u dnevnim izazovima ovog tjedna obojane su
  svojom zastavom (vidi dolje).
- Svijetla i tamna tema, rad na mobitelu i desktopu (tipke 1–4), offline (service worker).

## Tjedna karta

Ekran **Karta** (`#/map`) i sekcija na ekranu rezultata dnevnog izazova.

- Otkrivene države = unija točno pogođenih država iz **službenih dnevnih izazova** ovog
  tjedna (ponedjeljak 00:00 – nedjelja 23:59, Europe/Zagreb). Slobodna igra i ponovljeni
  dnevni (trening) se ne broje. Logika: [src/game/weeklyMap.ts](src/game/weeklyMap.ts).
- Neotkrivene države su sive, otkrivene ispunjene svojom zastavom; teritoriji koji nisu u
  igri (Grenland, Zapadna Sahara…) svjetlije sivi i bez interakcije. Premale države su
  kružić. Tap/hover na obojanu državu prikaže naziv.
- Nakon službenog dnevnog izazova današnje nove države se bojaju jedna po jedna
  (~150 ms po državi, najviše 3 s; bez animacije uz `prefers-reduced-motion`).
- Prekidač **Danas / Ovaj tjedan**. Dnevna karta: pogođene zastavom, promašene crveno.
- **Podijeli kartu** stvara PNG 1080×1080 (uvijek svijetla tema) — Web Share API s
  datotekom na mobitelu, inače preuzimanje. Dnevna karta je uvijek spoiler (upozorenje uz
  gumb); kod tjedne je "Uključi današnje (spoiler)" po defaultu isključeno.
  Tekstualno dijeljenje (Wordle-stil) ne sadrži kartu.
- Karta (~57 KB gzip) i izrada slike učitavaju se lazy, tek na ekranu koji ih treba.

### Podaci karte

```bash
npm run map        # = node scripts/build-map.mjs [--keep 0.12]
```

Natural Earth 1:50m (paket `world-atlas`) → projekcija Equal Earth (d3-geo, samo
devDependency) → `src/data/world-map.json` (ključ = alpha-2 kod iz `countries.json`).
Antarktika je izbačena; premale države su kružić.

**Kako se država ispunjava zastavom:** svaki odvojeni dio kopna (Aljaska, Havaji,
Kalinjingrad, Sardinija…) ima svoj okvir i na njega se rasteže **cijela** zastava —
ništa se ne reže, pa se svaka država odmah prepozna (po cijenu izobličenja kod vrlo
dugih država poput Čilea). Dijelovi bliži od 1,5 px dijele jednu zastavu (Danska, Japan);
sitni otočići dobivaju komad zastave glavnog dijela.

Mapiranje po imenu (Kosovo; Sjeverni Cipar → Cipar, Somaliland → Somalija, prema UN-u):
[scripts/data/map-names.mjs](scripts/data/map-names.mjs). Izvještaj (države bez poligona,
kružići, države s više dijelova, sivi teritoriji): [docs/karta-izvjestaj.md](docs/karta-izvjestaj.md).

## Mod "Upiši državu"

Prikazana je zastava, igrač upisuje naziv bez ponuđenih odgovora (samo slobodna igra, ne
ulazi u dnevni izazov). Enter potvrđuje, **Preskoči** / Esc preskače (kao netočno, ista
kazna), igra se prekida gumbom ✕. Bodovi: osnovni bodovi ×1.5 (150 / 180 / 225 po razini),
combo bonus se ne množi.

Usklađivanje upisa ([src/game/matching.ts](src/game/matching.ts)):

- Normalizacija: mala slova, bez dijakritika (č, ć → c, š → s, ž → z, đ → dj ili d), bez
  interpunkcije, jedan razmak. Redoslijed riječi se ignorira ("Gvineja Ekvatorijalna").
- Prihvaća se hrvatski naziv, engleski naziv i svi aliasi (npr. SAD, BiH, UK, Čehija,
  Bjelokosna Obala, Mjanmar/Burma, Esvatini/Svazi…).
- Tipfeleri (Damerau–Levenshtein): dopuštena udaljenost ovisi o duljini naziva — do 4 slova
  0, 5–8 slova 1, više od 8 slova 2. Prihvaća se samo ako je najbliža država jedinstvena;
  točan naziv druge države nikad nije tipfeler (Austrija ≠ Australija, Iran ≠ Irak).
- Dvosmislen upis ("Koreja", ili tipfeler jednako blizu dvjema državama, npr. "Malvi")
  ne kažnjava se — igra traži **Preciziraj**.
- **"Kongo" = Republika Kongo** (hrvatski kratki naziv). DR Kongo traži "DR Kongo", "DRK",
  "Demokratska Republika Kongo", "Kongo-Kinshasa" ili "Zair".

Usklađivač se učitava lazy (zaseban chunk) tek kad počne ovaj mod.

## Pokretanje

Potreban je Node.js 20+.

```bash
npm install
npm run dev        # razvojni server na http://localhost:5173
npm test           # Vitest
npm run build      # produkcijski build u dist/
npm run preview    # pregled builda
```

Build za podputanju (kao na Pages): `BASE_PATH=/fLagg/ npm run build`
(PowerShell: `$env:BASE_PATH="/fLagg/"; npm run build`).

## Podaci

`src/data/countries.json`, `src/data/tiers.json` i `public/flags/*.svg` su generirani
jednokratno i commitani — igra u runtimeu ne dohvaća ništa izvana.

```bash
npm run data                         # = node scripts/build-data.mjs --src svg_zastave
node scripts/build-data.mjs          # zastave skida s flagcdn.com
node scripts/build-data.mjs --reset-tiers
```

- Skup: 193 članice UN-a + Vatikan, Palestina, Kosovo, Tajvan (197).
- Hrvatski nazivi i aliasi: ručno u [scripts/data/names-hr.mjs](scripts/data/names-hr.mjs);
  nazivi za provjeru u [docs/TODO-nazivi.md](docs/TODO-nazivi.md).
- Dvosmisleni upisi (→ "Preciziraj"): [scripts/data/ambiguous.mjs](scripts/data/ambiguous.mjs)
  → `src/data/ambiguous.json`. Test pada ako dvije države dijele normalizirani naziv koji
  tamo nije naveden.
- Gotovo identične zastave (twins): [scripts/data/twins.mjs](scripts/data/twins.mjs).
- Razine poznatosti (tier 1/2/3 → ×1.0 / ×1.2 / ×1.5): uređuj izravno
  `src/data/tiers.json`. Ponovno pokretanje skripte **ne prebrisuje** postojeće vrijednosti.

## Deploy

`.github/workflows/deploy.yml` na svaki push na `main` pokreće testove, builda s
`BASE_PATH=/<ime-repoa>/` i objavljuje `dist/` na GitHub Pages. U postavkama repozitorija
treba jednom uključiti **Settings → Pages → Source: GitHub Actions**.

## Atribucija

- Zastave: [Flagpedia.net](https://flagpedia.net) / flagcdn.com — javna domena.
- Regije, engleski nazivi: [mledoze/countries](https://github.com/mledoze/countries) — ODbL.
- Populacija: [World Bank Open Data](https://data.worldbank.org) (SP.POP.TOTL) — CC BY 4.0.
- Granice država: [Natural Earth](https://www.naturalearthdata.com) 1:50m preko
  [world-atlas](https://github.com/topojson/world-atlas) — javna domena.
