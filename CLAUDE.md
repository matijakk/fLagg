# fLagg — bilješke za buduće sesije

Igra pogađanja zastava. Vite + vanilla TypeScript, čisti CSS, Vitest, GitHub Pages.
UI tekstovi su na hrvatskom (`src/strings.ts`). Node se na ovom računalu nalazi u
`C:\Program Files\nodejs` (možda nije u PATH-u starih shellova).

## Faze
- **Faza 1 (gotova):** dnevni izazov, slobodna igra, statistika, PWA — sve lokalno.
- **Gotovo poslije:** mod "Upiši državu", osobna tjedna karta svijeta (lokalno).
- **Kasnije (NE implementirati bez zahtjeva):** lige i dnevne ljestvice (Supabase),
  kviz s činjenicama o državama (grb, glavni grad…).

## Arhitektura
- `src/game/` — **čisti moduli bez DOM-a**, svi testirani:
  - `rng.ts` mulberry32 + FNV-1a hash; `questions.ts` pitanja i distraktori
    (1–2 iz iste regije, nikad twins par); `scoring.ts` bodovanje;
    `daily.ts` dnevni izazov (seed = `fLagg:<YYYY-MM-DD Zagreb>:<dio>`);
    `engine.ts` stanje igre s injektiranim satom (`answer(picked, typed?)`, `skip()`);
    `matching.ts` usklađivanje upisanog naziva (normalizacija, OSA Damerau–Levenshtein,
    tolerancija po duljini kandidata, redoslijed riječi ignoriran, 'ambiguous' → Preciziraj).
- Modovi: `nameToFlag`, `flagToName`, `typeName` ("Upiši državu" — samo slobodna igra,
  NE dnevni izazov; ×1.5 na osnovne bodove preko `MODE_MULTIPLIER`, combo se ne množi).
  U `typeName` Esc = preskoči (igra se prekida s ✕), tipke 1–4 se ne presreću; input je
  jedan element kroz cijelu igru (fokus/tipkovnica ne skaču).
- `src/data/` — `countries.json` (generirano), `tiers.json` (ručno uređivo),
  `ambiguous.json` (generirano iz `scripts/data/ambiguous.mjs`),
  `index.ts` tipizirani pristup (`pool`, `tierOf`, `nameOf`, `flagUrl`),
  `matcher.ts` usklađivač nad stvarnim podacima — **učitava se lazy** (`import()` iz
  `game.ts`). Nove veće podatke (karta, činjenice) također učitavati lazy.
- `src/storage/` — `ResultsStore` je **async interfejs** (budući Supabase);
  `LocalResultsStore` nad localStorage (ključevi `flagg:v1:*`); `prefs.ts` sinkrone
  postavke (tema, zadnji mod/timer). Instanca je u `src/app.ts`.
- `DailyResult.correctCodes` = jedinstveni točno pogođeni kodovi (za tjednu kartu).
- Tjedna karta:
  - `src/game/weeklyMap.ts` (čisto, testirano): tjedan = pon–ned nad Zagreb datumima
    (`weekStart`, `weekRange`), `weeklyDiscovery` (samo službeni dnevni, `includeToday`
    za dijeljenje bez spoilera), `dailyOutcome` (pogođena = točna u bilo kojem dijelu).
  - `src/data/world-map.json` generira `scripts/build-map.mjs` (`npm run map`; d3-geo,
    world-atlas, topojson-* samo devDependencies). Po državi: `parts: [{ d, box }]`
    (parts[0] = glavni dio; `box: null` = sitni ostaci koji dijele okvir glavnog dijela)
    i `dot` (kružić). Mapiranje po imenu: `scripts/data/map-names.mjs`; izvještaj:
    `docs/karta-izvjestaj.md`.
  - Lazy chunk: `ui/components/lazyMap.ts` (u početnom bundleu, sitan) → `import()`
    `mapPanel.ts` (+ `worldMap.ts`, world-map.json); PNG: `ui/mapImage.ts` (zaseban
    `import()` na klik). Ne importati `worldMap`/`mapPanel` statički iz ekrana.
  - Zastave na karti (odluka korisnika, po uzoru na klasične "karte zastava"): svaki
    odvojeni dio kopna ima `<pattern userSpaceOnUse>` = svoj okvir, a **cijela** zastava
    se na njega rasteže (`preserveAspectRatio="none"`, `partBox`). NE vraćati "cover"
    rezanje — Rusija je tada bila samo plava, Australija bez Union Jacka. PNG: zastave
    kao data: URI (jednom po zastavi, `<use>` + scale), boje upisane (svijetla paleta u
    `mapImage.ts` mora pratiti `tokens.css`).
- `src/router.ts` — hash router (`#/`, `#/setup`, `#/play`, `#/results`, `#/stats`, `#/map`);
  ekran = `(root) => cleanup?`. `session` u `src/app.ts` prenosi config/rezultat.
- `src/ui/dom.ts` — `h()` helper; komponente u `ui/components`, ekrani u `ui/screens`.
- Service worker generira inline plugin u `vite.config.ts` (bez ovisnosti).

## Konvencije
- Determinizam dnevnog izazova: ne mijenjati `rng.ts`, `makeQuestion` ni redoslijed
  poziva rng-a bez svjesne odluke — to mijenja izazov za sve datume.
  Dnevni izazov ne ovisi o `tiers.json` ni aliasima. `daily.test.ts` zaključava otisak
  izazova za fiksne datume — ako padne, promjena izazova mora biti svjesna odluka.
- Aliasi: `scripts/data/names-hr.mjs`; dvosmisleni upisi: `scripts/data/ambiguous.mjs`.
  "Kongo" = Republika Kongo (cg); DR Kongo traži "DR"/"Demokratska". `matching.test.ts`
  pada ako dvije države dijele normalizirani naziv koji nije u `ambiguous.mjs`.
- Bodovanje samo u `scoring.ts`; svaka promjena → ažuriraj `scoring.test.ts`.
- Kazna za netočan odgovor: dnevni izazov `DAILY_PENALTY_SEC` = 1 s (`daily.ts`);
  slobodna igra bira iz `PENALTIES` (3/1/0 s). Rekordi su po (mod, vrijeme, kazna),
  ključ `mode:dur:pen`.
- Podaci se mijenjaju kroz `scripts/data/*.mjs` + `npm run data`, ne ručno u JSON-u
  (osim `tiers.json`).
- Dizajn: "atlas/tisak" — papir/tinta, jedna naglasna boja (`--accent`), tanke linije,
  serif za naslove i brojeve, bez gradijenata i velikih sjena. Animacije ≤ 200 ms.
  Tokeni u `src/styles/tokens.css`.
- Zastave: `<img>` u okviru 3:2, `object-fit: contain`, rub kao `drop-shadow`.
- Budžet: JS+CSS < 300 KB gzip (trenutno ~25 KB početno; lazy: matcher ~1 KB,
  karta ~57 KB, mapImage ~2 KB). Service worker precachea i lazy chunkove.

## Naredbe
`npm run dev` · `npm test` · `npm run build` · `npm run data` · `npm run map`
(nakon `npm run data` ponovno pokreni `npm run map` ako su se promijenile države/zastave)
