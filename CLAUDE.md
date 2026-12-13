# fLagg — bilješke za buduće sesije

Igra pogađanja zastava. Vite + vanilla TypeScript, čisti CSS, Vitest, GitHub Pages.
UI tekstovi su na hrvatskom (`src/strings.ts`). Node se na ovom računalu nalazi u
`C:\Program Files\nodejs` (možda nije u PATH-u starih shellova).

## Faze
- **Faza 1 (gotova):** dnevni izazov, slobodna igra, statistika, PWA — sve lokalno.
- **Kasnije (NE implementirati bez zahtjeva):** lige i dnevne ljestvice (Supabase),
  tjedna karta svijeta, kviz s činjenicama o državama (grb, glavni grad…).

## Arhitektura
- `src/game/` — **čisti moduli bez DOM-a**, svi testirani:
  - `rng.ts` mulberry32 + FNV-1a hash; `questions.ts` pitanja i distraktori
    (1–2 iz iste regije, nikad twins par); `scoring.ts` bodovanje;
    `daily.ts` dnevni izazov (seed = `fLagg:<YYYY-MM-DD Zagreb>:<dio>`);
    `engine.ts` stanje igre s injektiranim satom.
- `src/data/` — `countries.json` (generirano), `tiers.json` (ručno uređivo),
  `index.ts` tipizirani pristup (`pool`, `tierOf`, `nameOf`, `flagUrl`).
- `src/storage/` — `ResultsStore` je **async interfejs** (budući Supabase);
  `LocalResultsStore` nad localStorage (ključevi `flagg:v1:*`); `prefs.ts` sinkrone
  postavke (tema, zadnji mod/timer). Instanca je u `src/app.ts`.
- `DailyResult.correctCodes` = jedinstveni točno pogođeni kodovi (za tjednu kartu).
- `src/router.ts` — hash router (`#/`, `#/setup`, `#/play`, `#/results`, `#/stats`);
  ekran = `(root) => cleanup?`. `session` u `src/app.ts` prenosi config/rezultat.
- `src/ui/dom.ts` — `h()` helper; komponente u `ui/components`, ekrani u `ui/screens`.
- Service worker generira inline plugin u `vite.config.ts` (bez ovisnosti).

## Konvencije
- Determinizam dnevnog izazova: ne mijenjati `rng.ts`, `makeQuestion` ni redoslijed
  poziva rng-a bez svjesne odluke — to mijenja izazov za sve datume.
  Dnevni izazov ne ovisi o `tiers.json`.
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
- Budžet: JS+CSS < 300 KB gzip (trenutno ~21 KB).

## Naredbe
`npm run dev` · `npm test` · `npm run build` · `npm run data`
