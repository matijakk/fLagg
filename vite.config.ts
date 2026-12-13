import { createHash } from 'node:crypto';
import { readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin } from 'vitest/config';

/**
 * GitHub Pages servira projekt na /<ime-repoa>/. Workflow postavlja BASE_PATH;
 * lokalno je '/'.
 */
const base = process.env.BASE_PATH ?? '/';

/**
 * Generira sw.js nakon builda: precache aplikacijske ljuske (hashirani asseti),
 * zastave se cacheiraju pri prvom dohvatu (cache-first). Bez vanjskih ovisnosti.
 */
function serviceWorker(): Plugin {
  return {
    name: 'flagg-service-worker',
    apply: 'build',
    generateBundle(_options, bundle) {
      const assets = Object.keys(bundle).filter((f) => !f.endsWith('.map'));
      const shell = [...new Set(['./', 'index.html', 'manifest.webmanifest', 'icon.svg', ...assets])];
      const flagsDir = fileURLToPath(new URL('./public/flags', import.meta.url));
      const flagsSig = readdirSync(flagsDir)
        .map((f) => `${f}:${statSync(join(flagsDir, f)).size}`)
        .join('|');
      const hash = (s: string) => createHash('sha256').update(s).digest('hex').slice(0, 10);
      this.emitFile({
        type: 'asset',
        fileName: 'sw.js',
        source: swSource(shell, hash(shell.join('|')), hash(flagsSig)),
      });
    },
  };
}

function swSource(shell: string[], shellVersion: string, flagsVersion: string): string {
  return `// generirano u buildu (vite.config.ts) — ne uređivati
const SHELL_CACHE = 'flagg-shell-${shellVersion}';
const FLAGS_CACHE = 'flagg-flags-${flagsVersion}';
const SHELL = ${JSON.stringify(shell)};
const scoped = (p) => new URL(p, self.registration.scope).href;

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(SHELL_CACHE).then((c) => c.addAll(SHELL.map(scoped))).then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k.startsWith('flagg-') && k !== SHELL_CACHE && k !== FLAGS_CACHE)
            .map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

const cacheFirst = async (cacheName, request) => {
  const cache = await caches.open(cacheName);
  const hit = await cache.match(request);
  if (hit) return hit;
  const res = await fetch(request);
  if (res.ok) cache.put(request, res.clone());
  return res;
};

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).catch(() => caches.match(scoped('index.html'))),
    );
    return;
  }
  if (url.pathname.includes('/flags/')) {
    event.respondWith(cacheFirst(FLAGS_CACHE, request));
    return;
  }
  event.respondWith(caches.match(request).then((hit) => hit || fetch(request)));
});
`;
}

export default defineConfig({
  base,
  plugins: [serviceWorker()],
  build: {
    target: 'es2022',
    // zastave su u public/flags; JSON s državama ide u bundle
    assetsInlineLimit: 0,
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});
