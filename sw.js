// Garde l'appli sur le téléphone pour qu'elle s'ouvre sans réseau.
// Avec du réseau, elle prend la version en ligne. Sans réseau, ou s'il est trop lent
// (plus de 3 secondes), elle prend la version gardée sur le téléphone.
const CACHE = 'suivi-veaux-3';
const FICHIERS = ['./', 'noir/', 'vert/', 'jaune/', 'bleu/', 'violet/', 'orange/', 'rose/', 'turquoise/', 'marron/', 'bordeaux/', 'bleu-ciel/', 'app.css', 'app.js', 'config.js'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE)
    .then(c => Promise.all(FICHIERS.map(f => fetch(f, { cache: 'no-cache' }).then(r => {
      if (!r.ok) throw new Error(f);
      return c.put(new URL(f, self.registration.scope).href, r);
    }))))
    .then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => e.waitUntil(caches.keys()
  .then(l => Promise.all(l.filter(n => n.startsWith('suivi-veaux') && n !== CACHE).map(n => caches.delete(n))))
  .then(() => self.clients.claim())));

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  if (url.pathname.endsWith('.png')) return; // les icônes viennent toujours directement du site
  const cle = url.origin + url.pathname; // le code secret (?e=...) n'est jamais écrit dans ce cache
  const reseau = fetch(cle, { cache: 'no-cache' }).then(async r => {
    if (r.ok) await (await caches.open(CACHE)).put(cle, r.clone());
    return r;
  });
  e.waitUntil(reseau.catch(() => {}));
  const garde = () => caches.match(cle);
  const lent = new Promise(ok => setTimeout(ok, 3000)).then(garde).then(r => r || reseau);
  e.respondWith(Promise.race([reseau, lent]).then(r => r.ok ? r : garde().then(g => g || r)).catch(() => garde().then(r => r || Response.error())));
});

// Rappel des pesées, envoyé chaque matin par le classeur. Le message ne contient aucune donnée.
self.addEventListener('push', e => {
  e.waitUntil(self.registration.showNotification('⚖️ Pesées à faire aujourd\'hui', {
    body: 'Touchez pour voir les veaux à peser.', tag: 'pesees', icon: 'icone-39433d.png'
  }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(l => {
    for (const c of l) if ('focus' in c) return c.focus();
    return self.clients.openWindow('./');
  }));
});
