// Garde l'appli sur le téléphone pour qu'elle s'ouvre sans réseau.
// Avec du réseau, elle prend la version en ligne. Sans réseau, ou s'il est trop lent
// (plus de 3 secondes), elle prend la version gardée sur le téléphone.
const CACHE = 'suivi-veaux';
const FICHIERS = ['./', 'config.js'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE)
    .then(c => Promise.all(FICHIERS.map(f => fetch(f, { cache: 'no-cache' }).then(r => {
      if (!r.ok) throw new Error(f);
      return c.put(new URL(f, self.registration.scope).href, r);
    }))))
    .then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  // Le code secret (?e=...) n'est jamais écrit dans ce cache.
  const cle = e.request.mode === 'navigate' ? self.registration.scope : url.origin + url.pathname;
  const reseau = fetch(cle, { cache: 'no-cache' }).then(async r => {
    if (r.ok) await (await caches.open(CACHE)).put(cle, r.clone());
    return r;
  });
  e.waitUntil(reseau.catch(() => {}));
  const garde = () => caches.match(cle);
  const lent = new Promise(ok => setTimeout(ok, 3000)).then(garde).then(r => r || reseau);
  e.respondWith(Promise.race([reseau, lent]).then(r => r.ok ? r : garde().then(g => g || r)).catch(() => garde().then(r => r || Response.error())));
});
