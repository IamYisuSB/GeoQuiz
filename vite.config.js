import { defineConfig } from 'vite';
import { readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

/**
 * Genera dist/sw.js al compilar, con la lista real de archivos del build (JS, CSS, banderas…).
 * Así el juego funciona entero sin conexión tras la primera visita, y cada build nuevo
 * cambia el nombre de la caché para que los jugadores reciban la versión actualizada.
 */
function serviceWorker() {
  return {
    name: 'mundo-vivo-sw',
    apply: 'build',
    closeBundle() {
      const dist = 'dist';
      const files = [];
      const walk = (dir) => {
        for (const name of readdirSync(dir)) {
          const path = join(dir, name);
          if (statSync(path).isDirectory()) walk(path);
          else if (name !== 'sw.js') files.push(relative(dist, path).split(sep).join('/'));
        }
      };
      walk(dist);
      const version = Date.now().toString(36);
      const sw = `// Generado por vite.config.js — no editar a mano.
const CACHE = 'mundovivo-${version}';
const FONTS = 'mundovivo-fonts';
const FILES = ${JSON.stringify(['./', ...files])};

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE && k !== FONTS).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Fuentes de Google: se sirven de la caché y se refrescan por detrás.
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    e.respondWith(
      caches.open(FONTS).then(async (cache) => {
        const hit = await cache.match(req);
        const fresh = fetch(req).then((res) => { cache.put(req, res.clone()); return res; }).catch(() => hit);
        return hit || fresh;
      })
    );
    return;
  }

  if (url.origin !== self.location.origin) return;

  // Archivos del juego: primero la caché; si no está, la red; y sin red, la página principal.
  e.respondWith(
    // ignoreVary: algunos servidores responden con "Vary: Origin" y los scripts de tipo módulo
    // llevan cabecera Origin; sin esto la copia guardada no coincidiría y sin red no cargaría nada.
    caches.match(req, { ignoreSearch: req.mode === 'navigate', ignoreVary: true }).then(
      (hit) => hit || fetch(req).catch(() => (req.mode === 'navigate' ? caches.match('./') : Response.error()))
    )
  );
});
`;
      writeFileSync(join(dist, 'sw.js'), sw);
      console.log(`\nsw.js generado: ${files.length} archivos para jugar sin conexión.`);
    },
  };
}

export default defineConfig({
  base: './', // rutas relativas: se puede publicar en cualquier carpeta (GitHub Pages, Netlify…)
  plugins: [serviceWorker()],
});
