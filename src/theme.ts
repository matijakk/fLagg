import { loadPrefs, savePrefs, type ThemePref } from './storage/prefs';

const media = () => window.matchMedia('(prefers-color-scheme: dark)');

export function currentTheme(): ThemePref {
  return document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
}

function apply(theme: ThemePref): void {
  document.documentElement.dataset.theme = theme;
  const color = getComputedStyle(document.documentElement).getPropertyValue('--paper').trim();
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', color);
}

/** Default prema sustavu dok korisnik ne odabere ručno. */
export function initTheme(): void {
  const pref = loadPrefs().theme;
  apply(pref ?? (media().matches ? 'dark' : 'light'));
  media().addEventListener('change', (e) => {
    if (!loadPrefs().theme) apply(e.matches ? 'dark' : 'light');
  });
}

export function toggleTheme(): ThemePref {
  const next: ThemePref = currentTheme() === 'dark' ? 'light' : 'dark';
  apply(next);
  savePrefs({ theme: next });
  return next;
}
