#!/usr/bin/env node
// Jednokratna skripta: gradi src/data/world-map.json (SVG path-ovi po državi) i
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
import { MAP_EXCLUDE_IDS, MAP_NAME_TO_CODE } from './data/map-names.mjs';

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
/** komadi kopna bliži od ovoga (px) dijele jednu zastavu */
const MERGE_GAP = 1.5;
/** komad manji od ovoga (px) nema svoju zastavu */
const MIN_PART_PX = 3;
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

/** Okvir i površina jednog prstena iz projiciranog path-a ("x,yLx,y…"). */
function ringStats(ring) {
  const pts = ring.replace(/[MZ]/g, '').split('L').map((p) => p.split(',').map(Number));
  let area = 0;
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  pts.forEach(([x, y], i) => {
    const [bx, by] = pts[(i + 1) % pts.length];
    area += x * by - bx * y;
    x0 = Math.min(x0, x);
    y0 = Math.min(y0, y);
    x1 = Math.max(x1, x);
    y1 = Math.max(y1, y);
  });
  return { x0, y0, x1, y1, area: Math.abs(area) / 2 };
}

const unionBox = (a, b) => ({
  x0: Math.min(a.x0, b.x0),
  y0: Math.min(a.y0, b.y0),
  x1: Math.max(a.x1, b.x1),
  y1: Math.max(a.y1, b.y1),
});
const gap = (a, b) =>
  Math.hypot(Math.max(0, a.x0 - b.x1, b.x0 - a.x1), Math.max(0, a.y0 - b.y1, b.y0 - a.y1));
/** Okvir svih prstenova (za kružić kad pojednostavljeni path nestane). */
const ringStatsAll = (d) => d.split('M').filter(Boolean).map(ringStats).reduce(unionBox);
const boxArr = (b) => [round(b.x0), round(b.y0), round(b.x1 - b.x0), round(b.y1 - b.y0)];

/**
 * Dijelovi države za zastave: svaki odvojeni komad kopna dobiva vlastitu cijelu zastavu
 * (kao na klasičnim "kartama zastava"). Poligon s rupama ostaje zajedno (Lesoto u JAR-u,
 * Vatikan i San Marino u Italiji). Vrlo bliski komadi (≤ MERGE_GAP px — Danska, Japan,
 * Indonezijski otoci uz obalu) spajaju se u jedan dio; premali ostaci (< MIN_PART_PX)
 * nemaju svoj okvir nego dobivaju komad zastave glavnog dijela (box: null).
 */
function flagParts(polys, path) {
  const pieces = [];
  for (const poly of polys) {
    const d = compactPath(path({ type: 'Polygon', coordinates: poly }));
    if (!d) continue;
    const rings = d.split('M').filter(Boolean).map((r) => `M${r}`);
    const stats = rings.map(ringStats);
    const all = stats.reduce(unionBox);
    if (all.x1 - all.x0 > WIDTH / 2) {
      // poligon presječen antimeridijanom (Čukotka, Fidži): svaki komad zasebno
      rings.forEach((r, i) => pieces.push({ d: r, box: stats[i], area: stats[i].area }));
    } else {
      pieces.push({ d, box: all, area: Math.max(...stats.map((x) => x.area)) });
    }
  }
  // spoji vrlo bliske komade
  let merged = true;
  while (merged) {
    merged = false;
    outer: for (let i = 0; i < pieces.length; i++) {
      for (let j = i + 1; j < pieces.length; j++) {
        if (gap(pieces[i].box, pieces[j].box) <= MERGE_GAP) {
          const a = pieces[i];
          const b = pieces.splice(j, 1)[0];
          pieces[i] = { d: a.d + b.d, box: unionBox(a.box, b.box), area: a.area + b.area };
          merged = true;
          break outer;
        }
      }
    }
  }
  pieces.sort((a, b) => b.area - a.area);
  const big = pieces.filter((p, i) => i === 0 || Math.max(p.box.x1 - p.box.x0, p.box.y1 - p.box.y0) >= MIN_PART_PX);
  const small = pieces.filter((p) => !big.includes(p));
  const parts = big.map((p) => ({ d: p.d, box: boxArr(p.box) }));
  if (small.length) parts.push({ d: small.map((p) => p.d).join(''), box: null });
  return parts;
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
  const multiPart = [];
  for (const c of countries) {
    const g = groups.get(c.code);
    if (!g) {
      const ll = latlng.get(c.code);
      if (!ll) fail(`Nema poligona ni koordinata za ${c.code}`);
      const [x, y] = projection([ll[1], ll[0]]);
      out[c.code] = { parts: [], dot: [round(x), round(y)] };
      noPolygon.push(c);
      continue;
    }
    const parts = flagParts(g.simple, path);
    const main = parts[0]?.box ?? boxArr(ringStatsAll(path(multi(g.detailed)) ?? ''));
    const entry = { parts };
    if (!parts.length || Math.max(main[2], main[3]) < DOT_BELOW_PX) {
      // premala: kružić u središtu glavnog dijela
      entry.dot = [round(main[0] + main[2] / 2), round(main[1] + main[3] / 2)];
      dots.push(c);
    }
    if (parts.filter((p) => p.box).length > 1) multiPart.push(`${c.code}:${parts.filter((p) => p.box).length}`);
    out[c.code] = entry;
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
    `## Države s više zastava (odvojeni dijelovi kopna: ${multiPart.length})`,
    '',
    multiPart.join(', '),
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
