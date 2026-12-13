# fLagg

Igra pogađanja zastava (**f**lag guessing game). Statička web aplikacija — Vite + vanilla
TypeScript, bez frameworka i bez backenda — objavljena na GitHub Pages.

- **Dnevni izazov**: isti za sve igrače (datum u zoni Europe/Zagreb), dva dijela po 60 s:
  država → zastava, pa zastava → država. Boduje se prvi pokušaj dana; ponavljanje je trening.
  Rezultat se može podijeliti (Web Share API / međuspremnik).
- **Slobodna igra**: beskonačna, oba moda, 30 / 60 / 100 / 120 s, lokalni rekordi.
- Svijetla i tamna tema, rad na mobitelu i desktopu (tipke 1–4), offline (service worker).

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
- Hrvatski nazivi: ručno u [scripts/data/names-hr.mjs](scripts/data/names-hr.mjs);
  nazivi za provjeru u [docs/TODO-nazivi.md](docs/TODO-nazivi.md).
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
