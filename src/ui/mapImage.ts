/**
 * Karta kao PNG (1080×1080) za dijeljenje. Učitava se lazy, tek na "Podijeli kartu".
 *
 * SVG se crta na canvas preko <img>: u tom načinu SVG ne smije učitavati vanjske
 * resurse, pa se zastave ugrađuju kao data: URI, a boje su upisane izravno (CSS
 * varijable ne vrijede). Slika je uvijek u svijetloj temi.
 */
import { flagUrl } from '../data';
import { DOT_R, partBox, worldMap, type Fill } from './components/worldMap';

const SIZE = 1080;
const PAD = 40;

/** Svijetla paleta — iste vrijednosti kao u tokens.css (:root). */
const C = {
  paper: '#f5f2ea',
  ink: '#1b1a17',
  ink2: '#5f5a50',
  ink3: '#8c8579',
  rule: '#dcd6c8',
  accent: '#c8401c',
  bad: '#b3261e',
  sea: '#ebe6da',
  land: '#c9c2b3',
  other: '#dcd6c9',
  border: '#f5f2ea',
};
const SERIF = "'Iowan Old Style', 'Palatino Linotype', Palatino, 'Book Antiqua', Georgia, serif";
const SANS = "system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif";

export interface MapImageSpec {
  /** gore lijevo, malim slovima (datum ili raspon tjedna) */
  eyebrow: string;
  title: string;
  subtitle: string;
  fills: ReadonlyMap<string, Fill>;
  fileName: string;
}

export type MapShareOutcome = 'shared' | 'downloaded' | 'cancelled' | 'failed';

function toBase64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

async function flagDataUri(code: string): Promise<string> {
  const res = await fetch(flagUrl(code));
  if (!res.ok) throw new Error(`zastava ${code}: HTTP ${res.status}`);
  return `data:image/svg+xml;base64,${toBase64(await res.text())}`;
}

/** Samostalan SVG karte (bez vanjskih resursa). */
export async function buildMapSvg(fills: ReadonlyMap<string, Fill>): Promise<string> {
  const flagged = [...fills].filter(([, f]) => f === 'flag').map(([c]) => c);
  const uris = new Map(await Promise.all(flagged.map(async (c) => [c, await flagDataUri(c)] as const)));
  const { width: W, height: H } = worldMap;
  const defs: string[] = [];
  const shapes: string[] = [];
  const dots: string[] = [];

  // svaka zastava je ugrađena jednom (1×1, bez omjera), a pattern je skalira na okvir dijela
  for (const [code, uri] of uris) {
    defs.push(`<image id="i-${code}" href="${uri}" width="1" height="1" preserveAspectRatio="none"/>`);
  }

  const fillFor = (code: string, part: number | 'dot'): string => {
    const f = fills.get(code);
    if (f === 'missed') return `fill="${C.bad}" fill-opacity="0.5"`;
    if (f !== 'flag') return `fill="${C.land}"`;
    const id = `f-${code}-${part}`;
    const [x, y, w, h] = partBox(worldMap.countries[code], part);
    defs.push(
      `<pattern id="${id}" patternUnits="userSpaceOnUse" x="${x}" y="${y}" width="${w}" height="${h}">` +
        `<use href="#i-${code}" transform="scale(${w} ${h})"/></pattern>`,
    );
    return `fill="url(#${id})"`;
  };

  for (const [code, c] of Object.entries(worldMap.countries)) {
    c.parts.forEach((p, i) => shapes.push(`<path d="${p.d}" ${fillFor(code, i)}/>`));
    if (c.dot) {
      const on = fills.has(code);
      dots.push(
        `<circle cx="${c.dot[0]}" cy="${c.dot[1]}" r="${DOT_R}" ${fillFor(code, 'dot')} stroke="${on ? C.ink : C.border}" stroke-width="${on ? 0.6 : 0.4}"/>`,
      );
    }
  }

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">` +
    `<defs>${defs.join('')}</defs>` +
    `<path d="${worldMap.sphere}" fill="${C.sea}"/>` +
    `<path d="${worldMap.other}" fill="${C.other}"/>` +
    `<g stroke="${C.border}" stroke-width="0.35" stroke-linejoin="round">${shapes.join('')}</g>` +
    `<g>${dots.join('')}</g></svg>`
  );
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('SVG se nije učitao'));
    img.src = src;
  });
}

/** Iscrtaj karticu 1080×1080 i vrati PNG. */
export async function renderMapPng(spec: MapImageSpec): Promise<Blob> {
  const svgText = await buildMapSvg(spec.fills);
  const url = URL.createObjectURL(new Blob([svgText], { type: 'image/svg+xml' }));
  try {
    const img = await loadImage(url);
    await document.fonts?.ready;
    const canvas = document.createElement('canvas');
    canvas.width = SIZE;
    canvas.height = SIZE;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = C.paper;
    ctx.fillRect(0, 0, SIZE, SIZE);

    // zaglavlje: wordmark lijevo, datum desno, tanka linija
    ctx.textBaseline = 'alphabetic';
    ctx.font = `800 46px ${SANS}`;
    ctx.fillStyle = C.ink;
    let x = PAD + 8;
    for (const [ch, color] of [['f', C.ink], ['L', C.accent], ['agg', C.ink]] as const) {
      ctx.fillStyle = color;
      ctx.fillText(ch, x, 104);
      x += ctx.measureText(ch).width;
    }
    ctx.font = `600 24px ${SANS}`;
    ctx.fillStyle = C.ink2;
    ctx.textAlign = 'right';
    ctx.fillText(spec.eyebrow.toUpperCase(), SIZE - PAD - 8, 100);
    ctx.textAlign = 'left';
    ctx.fillStyle = C.ink;
    ctx.fillRect(PAD + 8, 136, SIZE - 2 * (PAD + 8), 2);

    ctx.font = `600 76px ${SERIF}`;
    ctx.fillText(spec.title, PAD + 8, 250);
    ctx.font = `500 34px ${SANS}`;
    ctx.fillStyle = C.ink2;
    ctx.fillText(spec.subtitle, PAD + 8, 306);

    // karta
    const mapW = SIZE - 2 * PAD;
    const mapH = (mapW * worldMap.height) / worldMap.width;
    const mapY = 360 + (SIZE - 120 - 360 - mapH) / 2;
    ctx.drawImage(img, PAD, mapY, mapW, mapH);

    // podnožje
    ctx.fillStyle = C.rule;
    ctx.fillRect(PAD + 8, SIZE - 112, SIZE - 2 * (PAD + 8), 1);
    ctx.font = `500 26px ${SANS}`;
    ctx.fillStyle = C.ink3;
    ctx.fillText(`${location.host}${import.meta.env.BASE_URL}`.replace(/\/$/, ''), PAD + 8, SIZE - 60);

    return await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('toBlob'))), 'image/png'),
    );
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Web Share API s datotekom na mobitelu; inače preuzimanje PNG-a. */
export async function shareMapImage(spec: MapImageSpec): Promise<MapShareOutcome> {
  let blob: Blob;
  try {
    blob = await renderMapPng(spec);
  } catch {
    return 'failed';
  }
  const file = new File([blob], spec.fileName, { type: 'image/png' });
  const touch = window.matchMedia('(pointer: coarse)').matches;
  if (touch && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: 'fLagg' });
      return 'shared';
    } catch (e) {
      if ((e as DOMException)?.name === 'AbortError') return 'cancelled';
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = spec.fileName;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return 'downloaded';
}
