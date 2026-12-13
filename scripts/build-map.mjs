#!/usr/bin/env node
// Jednokratna skripta: gradi src/data/world-map.json (SVG path po državi) i
// docs/karta-izvjestaj.md. Rezultat se commita; runtime ne treba d3.
//
//   node scripts/build-map.mjs [--keep 0.12]
//
// Izvori:
//   - world-atlas (Natural Earth 1:50m, javna domena): geometrija, ISO numerički kodovi
//   - mledoze/countries (ODbL): ISO numerički → alpha-2, koordinate za države bez poligona
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { geoEqualEarth, geoPath } from 'd3-geo';
import { feature } from 'topojson-client';
import { presimplify, quantile, simplify } from 'topojson-simplify';
import { FLAG_BOX_LONLAT, MAP_EXCLUDE_IDS, MAP_NAME_TO_CODE } from './data/map-names.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const ATLAS = require.resolve('world-atlas/countries-50m.json');
const COUNTRIES = join(ROOT, 'src/data/countries.json');
const OUT_MAP = join(ROOT, 'src/data/world-map.json');
const OUT_REPORT = join(ROOT, 'docs/karta-izvjestaj.md');
const MLEDOZE_URL = 'https://raw.githubusercontent.com/mledoze/countries/master/countries.json';

const WIDTH = 1000;
/** država manja od ovoga (px, dulja stranica okvira) prikazuje se kao kružić */
const DOT_BELOW_PX = 4;
/** udio točaka koji ostaje nakon pojednostavljenja */
const args = process.argv.slice(2);
const keepIdx = args.indexOf('--keep');
const KEEP = keepIdx >= 0 ? Number(args[keepIdx + 1]) : 0.12;

const round = (n) => Math.round(n * 10) / 10;

function fail(msg) {
  console.error(`\n✖ ${msg}`);
  process.exit(1);
}

/** Rastavi (Multi)Polygon na niz Polygon geometrija. */
function polygonsOf(geometry) {
  if (!geometry) return [];
  if (geometry.type === 'Polygon') return [geometry.coordinates];
  if (geometry.type === 'MultiPolygon') return geometry.coordinates;
  return [];
}

const multi = (polys) => ({ type: 'MultiPolygon', coordinates: polys });

/**
 * Nakon zaokruživanja na 0.1 px: makni uzastopne iste točke i prstenove koji su
 * se sveli na manje od 3 različite točke.
 */
function compactPath(d) {
  if (!d) return '';
  return d
    .split('M')
    .filter(Boolean)
    .map((ring) => {
      const closed = ring.endsWith('Z');
      const pts = (closed ? ring.slice(0, -1) : ring).split('L');
      const kept = pts.filter((p, i) => i === 0 || p !== pts[i - 1]);
      if (kept.length > 1 && kept[kept.length - 1] === kept[0]) kept.pop();
      return kept.length >= 3 ? `M${kept.join('L')}${closed ? 'Z' : ''}` : '';
    })
    .join('');
}

/**
 * Okvir "glavnog kopna" za zastavu: kreće od najvećeg poligona i dodaje poligone čiji je
 * okvir blizu (lanac otoka ostaje zajedno; Aljaska, Gvajana, Čukotka otpadaju).
 */
function mainBox(projectedPath) {
  // prstenovi su već projicirani i odrezani na antimeridijanu (Rusija, Fidži se dijele)
  const parts = projectedPath
    .split('M')
    .filter(Boolean)
    .map((ring) => {
      const pts = ring.replace('Z', '').split('L').map((p) => p.split(',').map(Number));
      const xs = pts.map((p) => p[0]);
      const ys = pts.map((p) => p[1]);
      let area = 0;
      for (let i = 0; i < pts.length; i++) {
        const [ax, ay] = pts[i];
        const [bx, by] = pts[(i + 1) % pts.length];
        area += ax * by - bx * ay;
      }
      return {
        x0: Math.min(...xs),
        y0: Math.min(...ys),
        x1: Math.max(...xs),
        y1: Math.max(...ys),
        area: Math.abs(area) / 2,
      };
    })
    .filter((b) => Number.isFinite(b.x0))
    .sort((a, b) => b.area - a.area);
  if (!parts.length) return null;
  const box = { ...parts[0] };
  const used = new Set([0]);
  let grew = true;
  while (grew) {
    grew = false;
    const side = Math.max(box.x1 - box.x0, box.y1 - box.y0);
    const reach = Math.min(30, Math.max(6, 0.15 * side));
    parts.forEach((b, i) => {
      if (used.has(i)) return;
      const dx = Math.max(0, box.x0 - b.x1, b.x0 - box.x1);
      const dy = Math.max(0, box.y0 - b.y1, b.y0 - box.y1);
      if (Math.hypot(dx, dy) <= reach) {
        box.x0 = Math.min(box.x0, b.x0);
        box.y0 = Math.min(box.y0, b.y0);
        box.x1 = Math.max(box.x1, b.x1);
        box.y1 = Math.max(box.y1, b.y1);
        used.add(i);
        grew = true;
      }
    });
  }
  return [round(box.x0), round(box.y0), round(box.x1 - box.x0), round(box.y1 - box.y0)];
}

/** Okvir projiciranog pravokutnika u dužini/širini (meridijani su zakrivljeni → uzorkuj rub). */
function lonLatBox([w, s, e, n], projection) {
  const pts = [];
  for (let i = 0; i <= 20; i++) {
    const lon = w + ((e - w) * i) / 20;
    const lat = s + ((n - s) * i) / 20;
    pts.push([lon, s], [lon, n], [w, lat], [e, lat]);
  }
  const xy = pts.map((p) => projection(p));
  const xs = xy.map((p) => p[0]);
  const ys = xy.map((p) => p[1]);
  const x0 = Math.min(...xs);
  const y0 = Math.min(...ys);
  return [round(x0), round(y0), round(Math.max(...xs) - x0), round(Math.max(...ys) - y0)];
}

async function main() {
  const topology = JSON.parse(await readFile(ATLAS, 'utf8'));
  const countries = JSON.parse(await readFile(COUNTRIES, 'utf8'));
  const gameCodes = new Set(countries.map((c) => c.code));

  console.log('→ mledoze/countries (ISO numerički → alpha-2) …');
  const res = await fetch(MLEDOZE_URL, { headers: { 'User-Agent': 'flagg-build-map' } });
  if (!res.ok) fail(`mledoze → HTTP ${res.status}`);
  const mledoze = await res.json();
  const byNumeric = new Map(mledoze.filter((c) => c.ccn3).map((c) => [c.ccn3, c.cca2.toLowerCase()]));
  const latlng = new Map(mledoze.map((c) => [c.cca2.toLowerCase(), c.latlng]));

  // izvorna (detaljna) geometrija za okvire i centroide; pojednostavljena za path-ove
  const detailed = feature(topology, topology.objects.countries).features;
  const pre = presimplify(JSON.parse(JSON.stringify(topology)));
  // quantile sortira težine silazno: quantile(t, p) = prag iznad kojeg ostaje udio p točaka
  const simple = simplify(pre, quantile(pre, KEEP));
  const simplified = feature(simple, simple.objects.countries).features;

  const projection = geoEqualEarth().fitWidth(WIDTH, { type: 'Sphere' });
  const path = geoPath(projection).digits(1);
  const [[, sy0], [, sy1]] = path.bounds({ type: 'Sphere' });
  const height = Math.ceil(sy1 - sy0);

  // grupiraj po našem kodu
  const groups = new Map(); // code → { detailed: polys[], simple: polys[], names: [] }
  const other = [];
  const grey = [];
  detailed.forEach((f, i) => {
    if (MAP_EXCLUDE_IDS.includes(f.id)) return;
    const name = f.properties?.name ?? '?';
    const code = MAP_NAME_TO_CODE[name] ?? (f.id ? byNumeric.get(f.id) : undefined);
    const s = simplified[i];
    if (code && gameCodes.has(code)) {
      const g = groups.get(code) ?? { detailed: [], simple: [], names: [] };
      g.detailed.push(...polygonsOf(f.geometry));
      g.simple.push(...polygonsOf(s.geometry));
      g.names.push(name);
      groups.set(code, g);
    } else {
      other.push(...polygonsOf(s.geometry));
      grey.push(name);
    }
  });

  const out = {};
  const noPolygon = [];
  const dots = [];
  for (const c of countries) {
    const g = groups.get(c.code);
    if (!g) {
      const ll = latlng.get(c.code);
      if (!ll) fail(`Nema poligona ni koordinata za ${c.code}`);
      const [x, y] = projection([ll[1], ll[0]]);
      out[c.code] = { d: '', box: null, dot: [round(x), round(y)] };
      noPolygon.push(c);
      continue;
    }
    const d = compactPath(path(multi(g.simple)));
    const manual = FLAG_BOX_LONLAT[c.code];
    const box = manual ? lonLatBox(manual, projection) : mainBox(path(multi(g.detailed)) ?? '');
    const entry = { d, box };
    const tiny = !box || !d || Math.max(box[2], box[3]) < DOT_BELOW_PX;
    if (tiny) {
      // središte glavnog dijela (okvira) — kružić je ondje gdje je država
      entry.dot = [round(box[0] + box[2] / 2), round(box[1] + box[3] / 2)];
      dots.push(c);
    }
    out[c.code] = entry;
  }

  // omjer svake zastave (širina/visina) — karta sama računa "slice" smještaj, jer
  // preglednici ne poštuju preserveAspectRatio na <image> koji pokazuje na SVG
  for (const c of countries) {
    const svgText = await readFile(join(ROOT, 'public/flags', `${c.code}.svg`), 'utf8');
    const head = svgText.slice(0, svgText.indexOf('>'));
    const vb = head.match(/viewBox="([^"]+)"/)?.[1].trim().split(/[\s,]+/).map(Number);
    const w = vb ? vb[2] : Number(head.match(/width="([\d.]+)/)?.[1]);
    const hgt = vb ? vb[3] : Number(head.match(/height="([\d.]+)/)?.[1]);
    if (!(w > 0 && hgt > 0)) fail(`Ne mogu pročitati omjer zastave ${c.code}`);
    out[c.code].aspect = Math.round((w / hgt) * 1000) / 1000;
  }

  const map = {
    width: WIDTH,
    height,
    sphere: path({ type: 'Sphere' }),
    other: compactPath(path(multi(other))),
    countries: out,
  };
  const json = JSON.stringify(map);
  await mkdir(dirname(OUT_MAP), { recursive: true });
  await writeFile(OUT_MAP, json + '\n');

  const label = (c) => `${c.nameHr} (\`${c.code}\`)`;
  const lines = [
    '# Izvještaj: tjedna karta',
    '',
    'Generirano skriptom `scripts/build-map.mjs` (world-atlas / Natural Earth 1:50m,',
    `projekcija Equal Earth, širina ${WIDTH} px, zadržano ${Math.round(KEEP * 100)} % točaka).`,
    'Mapiranje po imenu: `scripts/data/map-names.mjs`.',
    '',
    `## Države bez poligona (${noPolygon.length}) — kružić na koordinatama iz mledoze`,
    '',
    ...(noPolygon.length ? noPolygon.map((c) => `- ${label(c)}`) : ['- nema']),
    '',
    `## Premale za vidjeti (${dots.length}) — kružić na centroidu (okvir < ${DOT_BELOW_PX} px)`,
    '',
    ...(dots.length ? dots.map((c) => `- ${label(c)}`) : ['- nema']),
    '',
    `## Pripojeno po imenu`,
    '',
    ...Object.entries(MAP_NAME_TO_CODE).map(([n, code]) => `- ${n} → \`${code}\``),
    '',
    `## Sivo, izvan igre (${grey.length})`,
    '',
    grey.sort().join(', '),
    '',
  ];
  await mkdir(dirname(OUT_REPORT), { recursive: true });
  await writeFile(OUT_REPORT, lines.join('\n'));

  console.log(`✔ ${Object.keys(out).length} država, karta ${WIDTH}×${height}`);
  console.log(`✔ bez poligona: ${noPolygon.map((c) => c.code).join(', ') || '—'}`);
  console.log(`✔ kružić: ${dots.map((c) => c.code).join(', ') || '—'}`);
  console.log(`✔ sivo: ${grey.length} značajki`);
  console.log(`✔ world-map.json: ${(json.length / 1024).toFixed(0)} KB`);
}

main().catch((e) => fail(e.stack ?? String(e)));
