/* Copie hors ligne de la vitrine TV : si internet est coupé au démarrage, la dernière
   version connue de la page s'ouvre quand même. En ligne, la page vient toujours du
   réseau (les mises à jour ne sont donc jamais retardées). Rien d'autre n'est gardé ici. */
const CACHE = 'rosa-tv-page';
const DELAI = 10000;   // réseau trop lent : on ouvre la copie

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.mode !== 'navigate' || e.request.method !== 'GET' || url.origin !== self.location.origin) return;
  const cle = url.origin + url.pathname;   // sans « ?tv »
  let copie = null;
  const reseau = fetch(e.request).then((res) => {
    if (!res.ok) throw new Error('HTTP ' + res.status);
    copie = res.clone();
    return res;
  });
  // on ne garde que la vitrine elle-même (pas une page d'erreur ou de connexion du réseau)
  e.waitUntil(reseau.then(() => copie.text()).then(async (t) => {
    if (!t.slice(0, 2000).includes('name="vitrine-version"')) return;
    await (await caches.open(CACHE)).put(cle, new Response(t, { headers: { 'content-type': 'text/html; charset=utf-8' } }));
  }).catch(() => {}));
  e.respondWith((async () => {
    const garde = await (await caches.open(CACHE)).match(cle);
    if (!garde) return reseau.catch(() => fetch(e.request));
    const attente = new Promise((r) => setTimeout(() => r(null), DELAI));
    return (await Promise.race([reseau.catch(() => null), attente])) || garde;
  })());
});
