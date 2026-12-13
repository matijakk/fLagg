#!/usr/bin/env node
// Jednokratna skripta: gradi src/data/countries.json, src/data/tiers.json,
// public/flags/*.svg i docs/TODO-nazivi.md. Rezultat se commita.
//
//   node scripts/build-data.mjs [--src svg_zastave] [--reset-tiers]
//
// Izvori:
//   - mledoze/countries (ODbL): engleski naziv, regija, podregija, UN članstvo, hrv prijevod
//   - World Bank SP.POP.TOTL (CC BY 4.0): populacija
//   - flagcdn.com / Flagpedia (javna domena): SVG zastave
import { mkdir, readFile, writeFile, copyFile, access } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { NAMES_HR, UNSURE } from './data/names-hr.mjs';
import { TWIN_GROUPS, TWIN_CANDIDATES } from './data/twins.mjs';
import { EXTRA_CODES, POPULATION_OVERRIDES, REGION_OVERRIDES } from './data/overrides.mjs';
import { AMBIGUOUS } from './data/ambiguous.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OUT_COUNTRIES = join(ROOT, 'src/data/countries.json');
const OUT_TIERS = join(ROOT, 'src/data/tiers.json');
const OUT_AMBIGUOUS = join(ROOT, 'src/data/ambiguous.json');
const OUT_FLAGS = join(ROOT, 'public/flags');
const OUT_TODO = join(ROOT, 'docs/TODO-nazivi.md');

const MLEDOZE_URL = 'https://raw.githubusercontent.com/mledoze/countries/master/countries.json';
const WB_URL =
  'https://api.worldbank.org/v2/country/all/indicator/SP.POP.TOTL?format=json&mrnev=1&per_page=500';
const FLAG_URL = (code) => `https://flagcdn.com/${code}.svg`;

// Pragovi za početne razine poznatosti (po populaciji).
const TIER1_MIN_POP = 30_000_000;
const TIER2_MIN_POP = 5_000_000;
const EXPECTED_COUNT = 197;

const args = process.argv.slice(2);
const srcIdx = args.indexOf('--src');
const flagSrcDir = srcIdx >= 0 ? resolve(ROOT, args[srcIdx + 1]) : null;
const resetTiers = args.includes('--reset-tiers');

async function fetchJson(url) {
  const res = await fetch(url, { headers: { 'User-Agent': 'flagg-build-data' } });
  if (!res.ok) throw new Error(`${url} → HTTP ${res.status}`);
  return res.json();
}

async function exists(p) {
  try {
    await access(p);
    return true;
  } catch {
    return false;
  }
}

function fail(msg) {
  console.error(`\n✖ ${msg}`);
  process.exit(1);
}

async function main() {
  console.log('→ mledoze/countries …');
  const mledoze = await fetchJson(MLEDOZE_URL);
  console.log('→ World Bank populacija …');
  const [, wbRows] = await fetchJson(WB_URL);
  const population = new Map();
  for (const row of wbRows ?? []) {
    if (row.value != null && row.country?.id) population.set(row.country.id.toLowerCase(), row.value);
  }

  const selected = mledoze.filter(
    (c) => c.unMember === true || EXTRA_CODES.includes(c.cca2.toLowerCase()),
  );
  if (selected.length !== EXPECTED_COUNT) {
    fail(`Očekivano ${EXPECTED_COUNT} država, izvor daje ${selected.length}.`);
  }

  // twins: simetrično, iz grupa
  const twins = new Map();
  for (const group of TWIN_GROUPS) {
    for (const a of group) {
      for (const b of group) {
        if (a === b) continue;
        if (!twins.has(a)) twins.set(a, new Set());
        twins.get(a).add(b);
      }
    }
  }

  const errors = [];
  const mismatches = [];
  const countries = selected
    .map((c) => {
      const code = c.cca2.toLowerCase();
      const hr = NAMES_HR[code];
      if (!hr) errors.push(`Nema HR naziva za ${code} (${c.name.common})`);
      const pop = POPULATION_OVERRIDES[code] ?? population.get(code);
      if (pop == null) errors.push(`Nema populacije za ${code} (${c.name.common})`);
      const ov = REGION_OVERRIDES[code] ?? {};
      const region = (ov.region ?? c.region).toLowerCase();
      const subregion = ov.subregion ?? c.subregion ?? '';
      const hrv = c.translations?.hrv;
      const nameHr = hr?.nameHr ?? '';
      if (hrv?.common && hrv.common !== nameHr) {
        mismatches.push({ code, mine: nameHr, theirs: hrv.common, official: hrv.official });
      }
      const aliases = [...new Set([...(hr?.aliases ?? []), hrv?.official, hrv?.common])].filter(
        (a) => a && a !== nameHr,
      );
      return {
        code,
        nameHr,
        nameEn: c.name.common,
        aliases,
        region,
        subregion,
        population: pop ?? 0,
        twins: [...(twins.get(code) ?? [])].sort(),
      };
    })
    .sort((a, b) => a.code.localeCompare(b.code));

  const codes = new Set(countries.map((c) => c.code));
  for (const code of Object.keys(NAMES_HR)) {
    if (!codes.has(code)) errors.push(`HR naziv za ${code} nije u skupu država`);
  }
  for (const [code] of twins) {
    if (!codes.has(code)) errors.push(`twins kod ${code} nije u skupu država`);
  }
  for (const [term, list] of Object.entries(AMBIGUOUS)) {
    if (list.length < 2) errors.push(`Dvosmislen upis "${term}" mora imati barem 2 države`);
    for (const code of list) {
      if (!codes.has(code)) errors.push(`Dvosmislen upis "${term}": kod ${code} nije u skupu država`);
    }
  }
  const regions = new Set(['africa', 'americas', 'asia', 'europe', 'oceania']);
  for (const c of countries) {
    if (!regions.has(c.region)) errors.push(`Nepoznata regija ${c.region} za ${c.code}`);
  }
  if (errors.length) fail(errors.join('\n  '));

  // zastave
  await mkdir(OUT_FLAGS, { recursive: true });
  let copied = 0;
  let downloaded = 0;
  for (const { code } of countries) {
    const dest = join(OUT_FLAGS, `${code}.svg`);
    const local = flagSrcDir ? join(flagSrcDir, `${code}.svg`) : null;
    if (local && (await exists(local))) {
      await copyFile(local, dest);
      copied++;
    } else {
      const res = await fetch(FLAG_URL(code));
      if (!res.ok) fail(`Zastava ${code}: HTTP ${res.status}`);
      await writeFile(dest, Buffer.from(await res.arrayBuffer()));
      downloaded++;
    }
  }

  // tiers — postojeće vrijednosti se čuvaju
  let tiers = {};
  if (!resetTiers && (await exists(OUT_TIERS))) {
    tiers = JSON.parse(await readFile(OUT_TIERS, 'utf8'));
  }
  const nextTiers = {};
  for (const c of countries) {
    nextTiers[c.code] =
      tiers[c.code] ??
      (c.population >= TIER1_MIN_POP ? 1 : c.population >= TIER2_MIN_POP ? 2 : 3);
  }

  await mkdir(dirname(OUT_COUNTRIES), { recursive: true });
  await writeFile(OUT_COUNTRIES, JSON.stringify(countries, null, 2) + '\n');
  await writeFile(OUT_TIERS, JSON.stringify(nextTiers, null, 2) + '\n');
  await writeFile(OUT_AMBIGUOUS, JSON.stringify(AMBIGUOUS, null, 2) + '\n');

  // TODO dokument
  const name = (code) => countries.find((c) => c.code === code)?.nameHr ?? code;
  const lines = [
    '# TODO: ručna provjera naziva i twins grupa',
    '',
    'Generirano skriptom `scripts/build-data.mjs` — ne uređuj ručno, nego ispravi',
    '`scripts/data/names-hr.mjs` / `scripts/data/twins.mjs` i ponovno pokreni skriptu.',
    '',
    '## 1. Nazivi u kojima nisam siguran',
    '',
    '| Kod | Trenutni naziv | Dvojba |',
    '|---|---|---|',
    ...Object.entries(UNSURE).map(([code, why]) => `| ${code} | ${name(code)} | ${why} |`),
    '',
    '## 2. Razlike prema prijevodu iz mledoze/countries (`translations.hrv`)',
    '',
    'Izvor nije autoritativan, ali razlika je signal za provjeru.',
    '',
    '| Kod | Moj naziv | mledoze (common) | mledoze (official) |',
    '|---|---|---|---|',
    ...mismatches.map((m) => `| ${m.code} | ${m.mine} | ${m.theirs} | ${m.official ?? ''} |`),
    '',
    '## 3. Granični kandidati za twins (nisu uključeni)',
    '',
    ...TWIN_CANDIDATES.map(([a, b, note]) => `- [ ] \`${a}\`–\`${b}\`: ${note}`),
    '',
    '## 4. Ručne populacije',
    '',
    ...Object.entries(POPULATION_OVERRIDES).map(
      ([code, pop]) => `- ${name(code)} (\`${code}\`): ${pop.toLocaleString('hr-HR')} (procjena)`,
    ),
    '',
  ];
  await mkdir(dirname(OUT_TODO), { recursive: true });
  await writeFile(OUT_TODO, lines.join('\n'));

  const tierCount = [1, 2, 3].map((t) => Object.values(nextTiers).filter((v) => v === t).length);
  console.log(`✔ ${countries.length} država`);
  console.log(`✔ zastave: ${copied} kopirano, ${downloaded} preuzeto`);
  console.log(`✔ tiers: ${tierCount.join(' / ')} (1/2/3)`);
  console.log(`✔ TODO: ${Object.keys(UNSURE).length} nesigurnih, ${mismatches.length} razlika`);
}

main().catch((e) => fail(e.stack ?? String(e)));
