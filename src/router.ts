/**
 * Minimalni hash router (GitHub Pages nema SPA fallback, pa #/putanja).
 * Ekran = funkcija koja puni root i po želji vraća cleanup.
 */
export type Screen = (root: HTMLElement, params: URLSearchParams) => void | (() => void);

const routes = new Map<string, Screen>();
let cleanup: (() => void) | undefined;
let rootEl: HTMLElement;

export function route(path: string, screen: Screen): void {
  routes.set(path, screen);
}

export function navigate(path: string): void {
  if (location.hash === `#${path}`) render();
  else location.hash = path;
}

function render(): void {
  cleanup?.();
  cleanup = undefined;
  const raw = location.hash.replace(/^#/, '') || '/';
  const [path, query = ''] = raw.split('?');
  const screen = routes.get(path) ?? routes.get('/')!;
  rootEl.replaceChildren();
  window.scrollTo(0, 0);
  cleanup = screen(rootEl, new URLSearchParams(query)) || undefined;
  // fokus na glavni naslov radi čitača zaslona
  rootEl.querySelector<HTMLElement>('[data-autofocus]')?.focus();
}

export function startRouter(root: HTMLElement): void {
  rootEl = root;
  window.addEventListener('hashchange', render);
  render();
}
