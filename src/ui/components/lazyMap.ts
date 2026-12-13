/**
 * Mali omotač u početnom bundleu: učitava panel karte (i world-map.json) tek kad ekran
 * zatraži kartu. Vraća cleanup za router.
 */
import { h } from '../dom';
import type { MapPanelOptions } from './mapPanel';

export function lazyMapPanel(host: HTMLElement, opts: MapPanelOptions): () => void {
  let alive = true;
  let cleanup: (() => void) | null = null;
  const loading = h('p', { class: 'note map-loading' }, 'Učitavam kartu…');
  host.append(loading);
  import('./mapPanel')
    .then((m) => {
      if (!alive) return;
      loading.remove();
      return m.mountMapPanel(host, opts);
    })
    .then((c) => {
      if (!c) return;
      if (alive) cleanup = c;
      else c();
    })
    .catch(() => {
      loading.textContent = 'Karta se nije učitala — provjeri vezu.';
    });
  return () => {
    alive = false;
    cleanup?.();
  };
}
