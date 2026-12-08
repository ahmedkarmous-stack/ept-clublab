/* Service worker ClubLab : rend le site installable et l'interface disponible hors ligne.
 * - Pages : réseau d'abord (toujours la dernière version), copie locale si hors ligne.
 * - CSS/JS/images du site et polices Google : copie locale d'abord (les CSS/JS sont versionnés ?v=).
 * - L'API Apps Script (script.google.com) n'est jamais interceptée : les données restent en direct.
 */
const CACHE = 'clublab-v1';
const SHELL = ['./', './index.html', './manifest.webmanifest', './assets/img/clublab-mark.png', './assets/img/icon-192.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});

async function networkFirst(req) {
  const c = await caches.open(CACHE);
  try {
    const res = await fetch(req);
    if (res.ok) { c.put('./index.html', res.clone()); prune(c, res.clone()); }
    return res;
  } catch (err) {
    return (await c.match('./index.html')) || (await c.match('./')) || Response.error();
  }
}

// Supprime les anciennes versions des CSS/JS (?v=…) qui ne sont plus référencées par la page.
async function prune(c, res) {
  try {
    const html = await res.text();
    const live = new Set((html.match(/assets\/(?:css|js)\/[\w.-]+\?v=[0-9a-f]+/g) || []));
    for (const k of await c.keys()) {
      const m = k.url.match(/assets\/(?:css|js)\/[\w.-]+\?v=[0-9a-f]+/);
      if (m && !live.has(m[0])) await c.delete(k);
    }
  } catch (e) { /* sans importance */ }
}

async function cacheFirst(req) {
  const c = await caches.open(CACHE);
  const hit = await c.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok || res.type === 'opaque') c.put(req, res.clone());
  return res;
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (req.mode === 'navigate' && url.origin === location.origin) { e.respondWith(networkFirst(req)); return; }
  const sameAsset = url.origin === location.origin && url.pathname.includes('/assets/');
  const font = url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com';
  if (sameAsset || font) e.respondWith(cacheFirst(req));
});
