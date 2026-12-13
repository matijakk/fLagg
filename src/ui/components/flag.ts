import { flagUrl } from '../../data';
import type { Question } from '../../game/types';
import { h } from '../dom';

/**
 * Zastava u fiksnom okviru (3:2), slika u stvarnom omjeru (object-fit: contain).
 * Rub/sjena je drop-shadow na samoj slici pa prati stvarni oblik zastave.
 */
export function flagImg(code: string, alt: string, extraClass = ''): HTMLElement {
  return h(
    'span',
    { class: `flag ${extraClass}`.trim() },
    h('img', { src: flagUrl(code), alt, draggable: 'false', decoding: 'async' }),
  );
}

const preloaded = new Map<string, HTMLImageElement>();

export function preloadFlags(codes: Iterable<string>): void {
  for (const code of codes) {
    if (preloaded.has(code)) continue;
    const img = new Image();
    img.decoding = 'async';
    img.src = flagUrl(code);
    img.decode?.().catch(() => {});
    preloaded.set(code, img);
  }
}

/** Zastave potrebne za prikaz pitanja. */
export function flagsFor(q: Question): string[] {
  return q.mode === 'nameToFlag' ? q.options : [q.answer];
}
