/* Caché inteligente: hace que el sitio y los juegos abran mucho más rápido desde la segunda visita
   y que funcionen aunque la conexión sea mala.
   - Páginas (HTML): siempre se busca la versión nueva en internet; si no hay conexión o tarda mucho, se usa la guardada.
   - Código, estilos, imágenes y demás archivos propios: se muestran al instante desde la caché y se actualizan
     por detrás (la próxima visita ya trae lo nuevo). Al cambiar el número ?v= se descarga el nuevo de una vez.
   - Nada de otros sitios (Firebase, contadores, YouTube, PayPal…) pasa por aquí: va directo a internet. */
const VERSION = '1';
const SCOPE = new URL(self.registration.scope).pathname;
const CACHE = 'miproaa' + SCOPE.replace(/[^a-z0-9]+/gi, '-') + 'v' + VERSION;
const ESPERA_HTML = 4000; // ms antes de usar la página guardada si internet está lento

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    const prefijo = 'miproaa' + SCOPE.replace(/[^a-z0-9]+/gi, '-');
    for (const k of await caches.keys()) if (k.startsWith(prefijo) && k !== CACHE) await caches.delete(k);
    if (self.registration.navigationPreload) { try { await self.registration.navigationPreload.enable(); } catch (_) {} }
    await self.clients.claim();
  })());
});

async function guardar(req, res) {
  if (!res || res.status !== 200 || res.type !== 'basic') return;
  const c = await caches.open(CACHE);
  const u = new URL(req.url);
  if (u.searchParams.has('v')) { // borrar versiones viejas del mismo archivo para no llenar el teléfono
    for (const k of await c.keys()) { const ku = new URL(k.url); if (ku.pathname === u.pathname && ku.search !== u.search) c.delete(k); }
  }
  await c.put(req, res);
}

async function pagina(e) {
  const req = e.request;
  const red = (async () => {
    const pre = e.preloadResponse ? await e.preloadResponse.catch(() => null) : null;
    const res = pre || await fetch(req);
    if (res && res.ok) e.waitUntil(guardar(req, res.clone()));
    return res;
  })();
  const guardada = await caches.match(req, { ignoreSearch: true });
  if (!guardada) return red;
  e.waitUntil(red.catch(() => {}));
  return Promise.race([
    red.catch(() => guardada),
    new Promise(r => setTimeout(() => r(guardada), ESPERA_HTML)),
  ]);
}

async function alInstante(e) {
  const hit = await caches.match(e.request);
  const red = fetch(e.request).then(res => { e.waitUntil(guardar(e.request, res.clone())); return res; });
  if (hit) { e.waitUntil(red.catch(() => {})); return hit; }
  return red;
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || req.headers.has('range')) return; // audio/video por partes: directo
  const u = new URL(req.url);
  if (u.origin !== location.origin || !u.pathname.startsWith(SCOPE)) return;
  if (/\/sw\.js$/.test(u.pathname) || /\.(mp3|mp4|m4a|ogg|wav|webm)$/i.test(u.pathname)) return;
  if (req.mode === 'navigate' || req.destination === 'document') { e.respondWith(pagina(e)); return; }
  e.respondWith(alInstante(e));
});
