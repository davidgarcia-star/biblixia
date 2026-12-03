/* Caché inteligente: hace que el sitio y los juegos abran mucho más rápido desde la segunda visita
   y que funcionen aunque la conexión sea mala.
   - Páginas (HTML): siempre se busca la versión nueva en internet; si no hay conexión o tarda mucho, se usa la guardada.
   - Código, estilos, imágenes y demás archivos propios: se muestran al instante desde la caché y se actualizan
     por detrás (la próxima visita ya trae lo nuevo). Al cambiar el número ?v= se descarga el nuevo de una vez.
   - Música y sonidos: se buscan en internet; si no hay conexión, se usan los guardados por el botón «Descargar».
   - Sin internet: todo lo que el botón «📥 Descargar» (descargar.js) guardó se entrega desde el teléfono,
     aunque el número ?v= haya cambiado, para poder jugar sin conexión.
   - Pedidos con «?nocache=» (descargar.js revisando si hay actualización): directo a internet.
   - Nada de otros sitios (Firebase, contadores, YouTube, PayPal…) pasa por aquí: va directo a internet. */
const VERSION = '2';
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

// busca primero en el caché normal y luego en las descargas de los juegos (cachés «descarga…»)
async function buscar(req, opts) {
  const propio = await (await caches.open(CACHE)).match(req, opts);
  return propio || caches.match(req, opts);
}

async function pagina(e) {
  const req = e.request;
  const red = (async () => {
    const pre = e.preloadResponse ? await e.preloadResponse.catch(() => null) : null;
    const res = pre || await fetch(req);
    if (res && res.ok) e.waitUntil(guardar(req, res.clone()));
    return res;
  })();
  const guardada = await buscar(req, { ignoreSearch: true });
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
  try { return await red; } catch (err) { // sin internet: otra versión (?v=) del mismo archivo guardada
    const otra = await buscar(e.request, { ignoreSearch: true });
    if (otra) return otra;
    throw err;
  }
}

// Música: directo a internet (como antes); sin conexión, desde la descarga, también cuando se pide por partes
async function audio(e) {
  const req = e.request;
  try { return await fetch(req); } catch (err) {
    const hit = await buscar(req, { ignoreSearch: true });
    if (!hit) throw err;
    const rango = req.headers.get('range');
    if (!rango) return hit;
    const buf = await hit.arrayBuffer(), n = buf.byteLength;
    const m = /bytes=(\d*)-(\d*)/.exec(rango) || [];
    let ini = m[1] ? +m[1] : 0, fin = m[2] ? +m[2] : n - 1;
    if (!m[1] && m[2]) { ini = Math.max(0, n - +m[2]); fin = n - 1; }
    fin = Math.min(fin, n - 1);
    if (ini > fin) return new Response(null, { status: 416, headers: { 'Content-Range': 'bytes */' + n } });
    return new Response(buf.slice(ini, fin + 1), { status: 206, headers: {
      'Content-Type': hit.headers.get('Content-Type') || 'audio/mpeg', 'Accept-Ranges': 'bytes',
      'Content-Range': 'bytes ' + ini + '-' + fin + '/' + n, 'Content-Length': String(fin - ini + 1) } });
  }
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const u = new URL(req.url);
  if (u.origin !== location.origin || !u.pathname.startsWith(SCOPE)) return;
  if (/\/sw\.js$/.test(u.pathname)) return;
  if (u.searchParams.has('nocache')) return; // revisión de actualizaciones de descargar.js: directo a internet
  if (/\.(mp3|m4a|ogg|wav)$/i.test(u.pathname)) { e.respondWith(audio(e)); return; }
  if (req.headers.has('range') || /\.(mp4|webm)$/i.test(u.pathname)) return; // video por partes: directo
  if (req.mode === 'navigate' || req.destination === 'document') { e.respondWith(pagina(e)); return; }
  e.respondWith(alInstante(e));
});
