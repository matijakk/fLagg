/**
 * SVG karta svijeta iz world-map.json (generirano: scripts/build-map.mjs).
 * Dio lazy chunka karte — ne importati iz početnog bundlea.
 */
import worldMapJson from '../../data/world-map.json';
import { flagUrl, nameOf } from '../../data';

export type Box = [number, number, number, number];

/** Odvojeni dio kopna; box = okvir na koji se rasteže cijela zastava (null = okvir glavnog dijela). */
export interface MapPart {
  d: string;
  box: Box | null;
}

export interface MapCountry {
  /** parts[0] je glavni (najveći) dio */
  parts: MapPart[];
  /** premala ili bez poligona → kružić */
  dot?: [number, number];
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

/**
 * Okvir na koji se rasteže zastava: vlastiti okvir dijela kopna; sitni ostaci (box null)
 * dijele okvir glavnog dijela; kružić ima svoj. Cijela zastava je uvijek vidljiva
 * (rastegne se na okvir, ništa se ne reže) — tako se svaka država odmah prepoznaje.
 */
export function partBox(c: MapCountry, part: number | 'dot'): Box {
  const dotBox = (d: [number, number]): Box => [d[0] - DOT_R, d[1] - DOT_R, DOT_R * 2, DOT_R * 2];
  if (part === 'dot' && c.dot) return dotBox(c.dot);
  const own = part === 'dot' ? null : c.parts[part]?.box;
  return own ?? c.parts[0]?.box ?? (c.dot ? dotBox(c.dot) : [0, 0, 1, 1]);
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
    c.parts.forEach((p, i) => list.push(svg('path', { d: p.d, class: 'wmap__c', 'data-code': code, 'data-part': i })));
    shapes.append(...list);
    if (c.dot) {
      const dot = svg('circle', { cx: c.dot[0], cy: c.dot[1], r: DOT_R, class: 'wmap__c wmap__dot', 'data-code': code, 'data-part': 'dot' });
      // veća nevidljiva meta za dodir
      const hit = svg('circle', { cx: c.dot[0], cy: c.dot[1], r: HIT_R, class: 'wmap__hit', 'data-code': code });
      dots.append(dot, hit);
      list.push(dot, hit);
    }
    nodes.set(code, list);
  }

  const patterns = new Set<string>();
  const ensurePattern = (code: string, part: number | 'dot') => {
    const [x, y, w, hgt] = partBox(worldMap.countries[code], part);
    const pid = `${id}-${code}-${part}`;
    if (patterns.has(pid)) return pid;
    const p = svg('pattern', { id: pid, patternUnits: 'userSpaceOnUse', x, y, width: w, height: hgt });
    p.append(svg('image', { href: flagUrl(code), width: w, height: hgt, preserveAspectRatio: 'none' }));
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
      const raw = n.getAttribute('data-part');
      const part = raw === 'dot' ? 'dot' : Number(raw);
      if (fill === 'flag') n.setAttribute('style', `fill:url(#${ensurePattern(code, part)})`);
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
