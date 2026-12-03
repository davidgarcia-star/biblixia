/* Botón «📥 Descargar» para los juegos de Luis David Esteban García (MIPROAA)
 * El MISMO archivo va en BIBLIXIA 1, BIBLIXIA 2, BIBLIXIA 3, Desafío Bíblico RD y Desafío Bíblico RD 2.
 * Al tocarlo:
 *   1) Guarda en el teléfono/computadora TODOS los archivos del juego (código, imágenes, música),
 *      para poder jugar aunque no haya internet (el archivo sw.js los entrega sin conexión).
 *   2) Ofrece instalar el juego como app (ícono en la pantalla de inicio). En iPhone explica cómo.
 * Si ya se descargó, cada vez que hay internet revisa si salió una versión nueva del juego y, si la hay,
 * muestra el aviso «🔄 Hay una actualización» con el botón para descargarla (también al volver la conexión).
 * Uso:
 *   <script src="descargar.js" data-titulo="BIBLIXIA 2" data-sw="sw.js" data-extra="img/logo.png img/icon-512.png"
 *           data-clase="chip" data-clase-texto="chip-txt"></script>
 *   data-sw:      ruta del sw.js que usa el juego (el mismo que ya registra la página)
 *   data-extra:   archivos que el juego carga por su cuenta y no aparecen en el index.html (música, imágenes)
 *   data-omitir:  partes de rutas que NO hace falta bajar (ej.: "js/vendor/" si el juego ya va empaquetado en .min.js)
 *   data-despues: el botón se pone después de ese elemento (por defecto, después del botón «Compartir»)
 *   data-en:      o se agrega dentro de ese elemento (botón flotante)
 *   data-clase:   clases del botón para que se vea igual que los demás de la barra
 * Lo que necesita internet (registro de cuenta, Combate de la Fe, sugerencias, donación) sigue necesitándolo;
 * sin conexión se juega como invitado y el avance queda guardado en el equipo.
 */
(function () {
  'use strict';
  var me = document.currentScript; if (!me) return;
  var at = function (k, d) { var v = me.getAttribute('data-' + k); return v == null ? d : v; };
  var TITULO = at('titulo', document.title);
  var SW = new URL(at('sw', 'sw.js'), location.href);
  var BASE = SW.pathname.replace(/[^/]*$/, '');               // carpeta que cubre el sw.js
  var PAGINA = location.pathname.replace(/[^/]*$/, '');       // carpeta del juego
  var CACHE = 'descarga' + PAGINA.replace(/[^a-z0-9]+/gi, '-');
  var MARCA = 'miproaa-descarga:' + PAGINA;
  var OMITIR = at('omitir', '').split(/\s+/).filter(Boolean).map(function (x) { return new URL(x, new URL(PAGINA, location.href)).pathname; });
  var EXT = /\.(js|mjs|css|png|jpe?g|webp|gif|ico|svg|mp3|ogg|m4a|wav|json|webmanifest|woff2?)$/i;
  var esIOS = /iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  var instalada = function () { return (window.matchMedia && matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches) || navigator.standalone === true; };
  var leer = function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } };
  var escribir = function (k, v) { try { localStorage.setItem(k, v); } catch (e) {} };
  // pide el archivo directo a internet (el sw.js deja pasar «?nocache=») para comparar con lo guardado
  var fresco = function (u) { return fetch(u + (u.indexOf('?') < 0 ? '?' : '&') + 'nocache=' + Date.now(), { cache: 'no-store' }); };
  var esc = function (s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;'); };

  var aviso = null; // instalación que ofrece Chrome/Edge en Android y computadora
  addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); aviso = e; pintarInstalar(); });
  addEventListener('appinstalled', function () { aviso = null; pintarInstalar(); });

  var css = '' +
    '.dsc-ov{position:fixed;inset:0;z-index:99996;background:rgba(5,8,20,.65);display:none;align-items:flex-start;justify-content:center;padding:60px 14px 14px;overflow:auto}' +
    '.dsc-ov.on{display:flex}.dsc-box{width:100%;max-width:360px;background:#141a33;color:#eef1ff;border:1px solid rgba(255,215,120,.45);border-radius:18px;padding:18px;box-shadow:0 18px 50px rgba(0,0,0,.55);font:15px/1.45 system-ui,sans-serif}' +
    '.dsc-box h3{margin:0 0 6px;font-size:18px;color:#ffd778}.dsc-box p{margin:0 0 10px;font-size:14px;color:#d3d8f3}' +
    '.dsc-bar{height:12px;border-radius:99px;background:#232b55;overflow:hidden;margin:10px 0 4px}.dsc-bar i{display:block;height:100%;width:0;background:linear-gradient(90deg,#f2b93b,#ffe08a);transition:width .2s}' +
    '.dsc-pct{font-size:13px;color:#aab2dd;text-align:center;min-height:18px}' +
    '.dsc-b{display:block;width:100%;margin-top:10px;padding:12px;border-radius:12px;border:0;font:inherit;font-weight:800;cursor:pointer;background:linear-gradient(180deg,#ffe08a,#f2b93b);color:#1a1a2e}' +
    '.dsc-b[hidden]{display:none}.dsc-ios{background:#1b2350;border:1px solid #3a4475;border-radius:12px;padding:10px;font-size:14px;margin-top:10px}' +
    '.dsc-x{display:block;width:100%;margin-top:8px;padding:8px;background:none;border:0;color:#aab2dd;font:inherit;text-decoration:underline;cursor:pointer}' +
    '.dsc-flot{position:absolute;top:10px;right:138px;z-index:5;padding:8px 13px;border-radius:999px;border:1px solid rgba(255,215,120,.6);background:rgba(18,22,40,.82);color:#fff;font:700 14px system-ui,sans-serif;cursor:pointer}' +
    '.dsc-upd{position:fixed;left:50%;bottom:14px;transform:translate(-50%,140%);z-index:99995;width:calc(100% - 24px);max-width:420px;background:#141a33;color:#eef1ff;border:1px solid rgba(255,215,120,.6);border-radius:16px;padding:12px 14px;box-shadow:0 12px 36px rgba(0,0,0,.55);font:14px/1.4 system-ui,sans-serif;transition:transform .35s ease;display:flex;flex-wrap:wrap;gap:8px;align-items:center}' +
    '.dsc-upd.on{transform:translate(-50%,0)}.dsc-upd p{margin:0;flex:1 1 100%}.dsc-upd b{color:#ffd778}' +
    '.dsc-upd button{flex:1;padding:10px;border-radius:11px;border:0;font:inherit;font-weight:800;cursor:pointer}.dsc-upd .si{background:linear-gradient(180deg,#ffe08a,#f2b93b);color:#1a1a2e}.dsc-upd .no{flex:0 0 auto;background:#232b55;color:#d3d8f3}' +
    '@media (max-width:600px){.dsc-flot{top:6px;right:54px;padding:7px 10px;font-size:16px}.dsc-flot span{display:none}}';
  var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  var b = document.createElement('button'); b.type = 'button';
  b.className = at('clase', 'dsc-flot'); b.title = 'Descargar el juego para jugar sin internet';
  b.setAttribute('aria-label', 'Descargar el juego para jugar sin internet');
  var TXT = at('clase-texto', 'chip-lbl');
  function pintarBoton() { b.innerHTML = (leer(MARCA) ? '✅' : '📥') + ' <span class="' + TXT + '">' + (leer(MARCA) ? 'Descargado' : 'Descargar') + '</span>'; }
  pintarBoton();

  var ov = document.createElement('div'); ov.className = 'dsc-ov'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-label', 'Descargar el juego');
  ov.innerHTML = '<div class="dsc-box"><h3>📥 Descargar ' + esc(TITULO) + '</h3>' +
    '<p class="dsc-msg">Guarda el juego en este equipo para jugarlo aunque no tengas internet, o instálalo como app.</p>' +
    '<div class="dsc-bar"><i></i></div><div class="dsc-pct"></div>' +
    '<button type="button" class="dsc-b dsc-ir">📥 Descargar ahora</button>' +
    '<button type="button" class="dsc-b dsc-inst" hidden>📲 Instalar como app</button>' +
    '<div class="dsc-ios" hidden>📲 <b>Para tenerlo como app en iPhone/iPad:</b> toca el botón <b>Compartir</b> ⬆️ de Safari y luego <b>«Agregar a pantalla de inicio»</b>.</div>' +
    '<button type="button" class="dsc-x">Cerrar</button></div>';
  var $ = function (s) { return ov.querySelector(s); };
  var cerrar = function () { if (!ocupado) ov.classList.remove('on'); };
  ov.addEventListener('click', function (e) { if (e.target === ov || e.target.classList.contains('dsc-x')) cerrar(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && ov.classList.contains('on')) cerrar(); });

  function pintarInstalar() {
    // igual que en la Biblia: la opción de instalar como app se ve siempre que el navegador la permita
    var ya = instalada();
    $('.dsc-inst').hidden = !(aviso && !ya);
    $('.dsc-ios').hidden = !(esIOS && !ya);
  }
  function progreso(p, txt) { $('.dsc-bar i').style.width = Math.round(p * 100) + '%'; $('.dsc-pct').textContent = txt || ''; }

  /* Lista de archivos: todo lo que el index.html del juego carga (con su ?v= exacto) + data-extra + íconos */
  function lista() {
    var urls = {}, base = new URL(PAGINA, location.href);
    var add = function (r) {
      try {
        var u = new URL(r.replace(/&amp;/g, '&'), base); u.hash = '';
        if (u.origin !== location.origin || u.pathname.indexOf(BASE) !== 0) return;
        if (u.pathname === SW.pathname || !EXT.test(u.pathname)) return;
        if (OMITIR.some(function (o) { return u.pathname.indexOf(o) === 0; })) return;
        urls[u.href] = 1;
      } catch (e) {}
    };
    urls[base.href] = 1;
    return fresco(base.href).then(function (r) { if (!r.ok) throw new Error('sin página'); return r.text(); }).then(function (html) {
      ultimaPagina = html;
      var re = /(?:src|href|content)\s*=\s*["']([^"'<>\s]+)["']|["'`]((?:\.\.?\/)*[\w\-/.]+\.(?:js|mjs|css|png|jpe?g|webp|gif|ico|svg|mp3|ogg|m4a|wav|json|webmanifest)(?:\?[\w=.&-]*)?)["'`]/gi, m;
      while ((m = re.exec(html))) add(m[1] || m[2]);
      at('extra', '').split(/\s+/).forEach(function (x) { if (x) add(x); });
      var man = document.querySelector('link[rel="manifest"]');
      if (!man) return;
      return fetch(man.href).then(function (r) { return r.json(); }).then(function (j) {
        (j.icons || []).forEach(function (ic) { if (ic.src) add(new URL(ic.src, man.href).href); });
      }).catch(function () {});
    }).then(function () { return Object.keys(urls); });
  }
  var ultimaPagina = null;

  /* ¿Salió una versión nueva? Compara la página y los archivos (con su ?v=) de internet con los descargados */
  function hayNueva() {
    if (!('caches' in window)) return Promise.resolve(false);
    return Promise.all([lista(), caches.open(CACHE)]).then(function (r) {
      var urls = r[0], c = r[1], html = ultimaPagina;
      return c.keys().then(function (ks) {
        var hay = {}; ks.forEach(function (k) { hay[k.url] = 1; });
        if (urls.some(function (u) { return !hay[u]; })) return true;
        return c.match(urls[0]).then(function (g) { return g ? g.text().then(function (t) { return t !== html; }) : true; });
      });
    }).catch(function () { return false; });
  }

  var ocupado = false;
  function descargar(silencio) {
    if (ocupado) return Promise.resolve(false);
    if (!('caches' in window) || !('serviceWorker' in navigator) || !window.isSecureContext) {
      if (!silencio) $('.dsc-msg').textContent = 'Este navegador no permite guardar el juego. Prueba con Chrome, Edge o Safari actualizados.';
      return Promise.resolve(false);
    }
    ocupado = true;
    if (!silencio) { $('.dsc-ir').disabled = true; $('.dsc-ir').textContent = '⏳ Descargando…'; progreso(0.02, 'Preparando…'); }
    try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) {}
    var reg = navigator.serviceWorker.register(SW.href).catch(function () {});
    return Promise.all([lista(), caches.open(CACHE), reg]).then(function (r) {
      var urls = r[0], c = r[1], hechos = 0, fallos = 0, cola = urls.slice();
      function uno() {
        var u = cola.shift(); if (!u) return Promise.resolve();
        return fresco(u).then(function (res) {
          if (!res.ok || res.type !== 'basic') throw new Error(res.status);
          return c.put(u, res);
        }).catch(function () { fallos++; }).then(function () {
          hechos++; if (!silencio) progreso(hechos / urls.length, hechos + ' de ' + urls.length + ' archivos');
          return uno();
        });
      }
      return Promise.all([uno(), uno(), uno(), uno()]).then(function () {
        // borrar de la descarga lo que ya no usa el juego (versiones viejas), para no llenar el teléfono
        return c.keys().then(function (ks) { return Promise.all(ks.map(function (k) { if (urls.indexOf(k.url) < 0) return c.delete(k); })); });
      }).then(function () { return fallos; });
    }).then(function (fallos) {
      ocupado = false;
      if (fallos) throw new Error('faltaron ' + fallos);
      escribir(MARCA, String(Date.now())); pintarBoton(); pintarInstalar();
      if (!silencio) {
        progreso(1, '¡Listo!');
        $('.dsc-msg').innerHTML = '✅ <b>¡Juego descargado!</b> Ya puedes jugarlo sin internet desde este mismo navegador' + (instalada() ? '.' : ' o instalándolo como app.') +
          ' <small>(Sin internet se juega como invitado; la cuenta, el Combate de la Fe y las sugerencias se usan al volver a conectarte.)</small>';
        $('.dsc-ir').disabled = false; $('.dsc-ir').textContent = '🔄 Volver a descargar (actualizar)';
        if (actualizando) {
          $('.dsc-msg').innerHTML = '✅ <b>¡Actualización descargada!</b> Reinicia el juego para usar la versión nueva (tu avance no se pierde).';
          $('.dsc-ir').textContent = '🔄 Reiniciar con la versión nueva';
        }
      }
      return true;
    }).catch(function () {
      ocupado = false;
      if (!silencio) {
        $('.dsc-msg').textContent = '⚠️ No se pudo descargar completo. Revisa tu conexión a internet y vuelve a intentarlo.';
        $('.dsc-ir').disabled = false; $('.dsc-ir').textContent = '🔁 Intentar otra vez'; progreso(0, '');
      }
      return false;
    });
  }

  var actualizando = false;
  $('.dsc-ir').onclick = function () {
    if (actualizando && $('.dsc-ir').textContent.indexOf('Reiniciar') >= 0) { location.reload(); return; }
    descargar(false);
  };

  /* Aviso «Hay una actualización» (solo si el juego ya está descargado y hay internet) */
  var upd = document.createElement('div'); upd.className = 'dsc-upd'; upd.setAttribute('role', 'status');
  upd.innerHTML = '<p>🔄 <b>¡Hay una actualización de ' + esc(TITULO) + '!</b> Descárgala para tener lo nuevo también sin internet.</p>' +
    '<button type="button" class="si">📥 Descargar actualización</button><button type="button" class="no">Después</button>';
  var avisado = false, revisando = false;
  upd.querySelector('.no').onclick = function () { upd.classList.remove('on'); };
  upd.querySelector('.si').onclick = function () {
    upd.classList.remove('on'); actualizando = true;
    $('.dsc-msg').textContent = 'Descargando la versión nueva del juego…';
    pintarInstalar(); ov.classList.add('on'); descargar(false);
  };
  function revisar() {
    if (avisado || revisando || ocupado || !leer(MARCA) || navigator.onLine === false) return;
    revisando = true;
    hayNueva().then(function (si) {
      revisando = false;
      if (!si || avisado) return;
      avisado = true; b.innerHTML = '🔄 <span class="' + TXT + '">Actualizar</span>';
      upd.classList.add('on');
      try { if (window.Sound && Sound.click) Sound.click(); } catch (er) {}
    });
  }
  $('.dsc-inst').onclick = function () {
    if (!aviso) return;
    if (!leer(MARCA) && !ocupado) descargar(false); // al instalarlo, también se guarda para jugar sin internet
    aviso.prompt(); aviso.userChoice.then(function () { aviso = null; pintarInstalar(); }, function () {});
  };
  b.addEventListener('click', function (e) {
    e.stopPropagation();
    try { if (window.Sound && Sound.click) Sound.click(); } catch (er) {}
    if (avisado && !ocupado) { upd.querySelector('.si').onclick(); return; }
    if (leer(MARCA)) {
      $('.dsc-msg').innerHTML = '✅ <b>Este juego ya está descargado</b> en este equipo: puedes jugarlo sin internet.' + (instalada() ? '' : ' También puedes instalarlo como app.');
      $('.dsc-ir').textContent = '🔄 Volver a descargar (actualizar)'; progreso(1, '');
    }
    pintarInstalar(); ov.classList.add('on'); $('.dsc-ir').focus();
  });

  function poner() {
    var ref = at('despues', '[aria-label="Compartir el juego"]'), dentro = at('en', '');
    var r = ref && document.querySelector(ref), d = dentro && document.querySelector(dentro);
    if (r && r.parentNode) r.parentNode.insertBefore(b, r.nextSibling);
    else if (d) d.appendChild(b);
    else { b.className = 'dsc-flot'; b.style.position = 'fixed'; document.body.appendChild(b); }
  }
  function iniciar() {
    setTimeout(poner, 0); // después del botón «Compartir», que se coloca en este mismo momento
    document.body.appendChild(ov); document.body.appendChild(upd);
    // ya descargado: con internet revisa si hay versión nueva y ofrece descargarla (también al volver la conexión)
    if (leer(MARCA)) setTimeout(revisar, 8000);
    addEventListener('online', function () { setTimeout(revisar, 3000); });
    setInterval(revisar, 30 * 60000);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();
})();
