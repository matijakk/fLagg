/**
 * SVG karta svijeta iz world-map.json (generirano: scripts/build-map.mjs).
 * Dio lazy chunka karte — ne importati iz početnog bundlea.
 */
import worldMapJson from '../../data/world-map.json';
import { flagUrl, nameOf } from '../../data';

export interface MapCountry {
  d: string;
  /** okvir glavnog kopna [x, y, w, h] — tu se smješta zastava */
  box: [number, number, number, number] | null;
  /** premala ili bez poligona → kružić */
  dot?: [number, number];
  /** omjer zastave širina/visina */
  aspect: number;
}

export interface WorldMapData {
  width: number;
  height: number;
  sphere: string;
  other: string;
  countries: Record<string, MapCountry>;
}

export const worldMap = worldMapJson as unknown as WorldMapData;
export const MAP_CODES = Object.keys(worldMap.countries);

/** 'flag' = ispunjena zastavom, 'missed' = promašena (dnevna karta) */
export type Fill = 'flag' | 'missed';

export const DOT_R = 3.2;
const HIT_R = 9;
const SVG_NS = 'http://www.w3.org/2000/svg';

let uid = 0;

function svg<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number>): SVGElementTagNameMap[K] {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
  return el;
}

/** Okvir u koji se smješta zastava za path, odnosno za kružić. */
export function flagBox(c: MapCountry, forDot: boolean): [number, number, number, number] {
  if (forDot && c.dot) return [c.dot[0] - DOT_R, c.dot[1] - DOT_R, DOT_R * 2, DOT_R * 2];
  return c.box ?? (c.dot ? [c.dot[0] - DOT_R, c.dot[1] - DOT_R, DOT_R * 2, DOT_R * 2] : [0, 0, 1, 1]);
}

/**
 * Smještaj zastave u pattern: pločica = okvir države, slika pokriva pločicu bez
 * rastezanja (višak se reže, centrirano). Računa se ručno jer preglednici ignoriraju
 * preserveAspectRatio="slice" na <image> koji pokazuje na SVG.
 */
export function flagPlacement(
  c: MapCountry,
  forDot: boolean,
): { tile: [number, number, number, number]; image: [number, number, number, number] } {
  const tile = flagBox(c, forDot);
  const [, , w, hgt] = tile;
  const a = c.aspect || 1.5;
  const image: [number, number, number, number] =
    w / hgt > a ? [0, (hgt - w / a) / 2, w, w / a] : [(w - hgt * a) / 2, 0, hgt * a, hgt];
  return { tile, image: image.map((n) => Math.round(n * 100) / 100) as [number, number, number, number] };
}

export interface WorldMapView {
  /** element za umetanje (wrapper sa skrolom i tooltipom) */
  el: HTMLElement;
  set(code: string, fill: Fill | null): void;
  /** postavi stanje svih država odjednom */
  setAll(fills: ReadonlyMap<string, Fill>): void;
  setLabel(text: string): void;
  /** centriraj horizontalni skrol (uski ekrani) */
  center(): void;
}

export function createWorldMap(): WorldMapView {
  const id = `wm${++uid}`;
  const root = svg('svg', {
    viewBox: `0 0 ${worldMap.width} ${worldMap.height}`,
    class: 'wmap',
    role: 'img',
  });
  const defs = svg('defs', {});
  root.append(defs, svg('path', { d: worldMap.sphere, class: 'wmap__sphere' }), svg('path', { d: worldMap.other, class: 'wmap__other' }));

  const shapes = svg('g', { class: 'wmap__countries' });
  const dots = svg('g', { class: 'wmap__dots' });
  root.append(shapes, dots);

  const nodes = new Map<string, SVGElement[]>();
  for (const [code, c] of Object.entries(worldMap.countries)) {
    const list: SVGElement[] = [];
    if (c.d) list.push(svg('path', { d: c.d, class: 'wmap__c', 'data-code': code }));
    if (c.dot) {
      list.push(svg('circle', { cx: c.dot[0], cy: c.dot[1], r: DOT_R, class: 'wmap__c wmap__dot', 'data-code': code }));
      // veća nevidljiva meta za dodir
      list.push(svg('circle', { cx: c.dot[0], cy: c.dot[1], r: HIT_R, class: 'wmap__hit', 'data-code': code }));
    }
    for (const n of list) (n.classList.contains('wmap__c') && !n.classList.contains('wmap__dot') ? shapes : dots).append(n);
    nodes.set(code, list);
  }

  const patterns = new Set<string>();
  const patternId = (code: string, dot: boolean) => `${id}-${code}${dot ? '-d' : ''}`;
  const ensurePattern = (code: string, dot: boolean) => {
    const pid = patternId(code, dot);
    if (patterns.has(pid)) return pid;
    const { tile, image } = flagPlacement(worldMap.countries[code], dot);
    const [x, y, w, hgt] = tile;
    const p = svg('pattern', { id: pid, patternUnits: 'userSpaceOnUse', x, y, width: w, height: hgt });
    // zastava pokriva okvir bez rastezanja (višak se reže)
    p.append(
      svg('image', {
        href: flagUrl(code),
        x: image[0],
        y: image[1],
        width: image[2],
        height: image[3],
        preserveAspectRatio: 'none',
      }),
    );
    defs.append(p);
    patterns.add(pid);
    return pid;
  };

  const state = new Map<string, Fill>();
  const set = (code: string, fill: Fill | null) => {
    const list = nodes.get(code);
    if (!list) return;
    if (fill) state.set(code, fill);
    else state.delete(code);
    for (const n of list) {
      if (n.classList.contains('wmap__hit')) {
        n.classList.toggle('is-on', !!fill);
        continue;
      }
      n.classList.toggle('is-flag', fill === 'flag');
      n.classList.toggle('is-missed', fill === 'missed');
      const isDot = n.classList.contains('wmap__dot');
      if (fill === 'flag') n.setAttribute('style', `fill:url(#${ensurePattern(code, isDot)})`);
      else n.removeAttribute('style');
    }
  };

  // --- tooltip: naziv obojene države (tap / hover); neobojene ne reagiraju ---
  const tip = document.createElement('div');
  tip.className = 'wmap-tip';
  tip.setAttribute('aria-hidden', 'true');
  const inner = document.createElement('div');
  inner.className = 'wmap-inner';
  inner.append(root, tip);
  const wrap = document.createElement('div');
  wrap.className = 'wmap-wrap';
  wrap.append(inner);

  let hideTimer = 0;
  const show = (e: PointerEvent) => {
    const code = (e.target as Element).getAttribute?.('data-code');
    if (!code || !state.has(code)) {
      tip.classList.remove('is-shown');
      return;
    }
    const r = inner.getBoundingClientRect();
    tip.textContent = nameOf(code);
    const y = e.clientY - r.top;
    tip.style.left = `${e.clientX - r.left}px`;
    tip.style.top = `${y}px`;
    // pri vrhu karte oznaka ide ispod prsta (inače je odreže skrol-okvir)
    tip.classList.toggle('is-below', y < 40);
    tip.classList.add('is-shown');
    clearTimeout(hideTimer);
    if (e.pointerType !== 'mouse') hideTimer = window.setTimeout(() => tip.classList.remove('is-shown'), 1800);
  };
  root.addEventListener('pointermove', (e) => e.pointerType === 'mouse' && show(e));
  root.addEventListener('pointerdown', show);
  root.addEventListener('pointerleave', (e) => e.pointerType === 'mouse' && tip.classList.remove('is-shown'));

  return {
    el: wrap,
    set,
    setAll(fills) {
      for (const code of MAP_CODES) set(code, fills.get(code) ?? null);
    },
    setLabel(text) {
      root.setAttribute('aria-label', text);
    },
    center() {
      wrap.scrollLeft = (wrap.scrollWidth - wrap.clientWidth) / 2;
    },
  };
}
