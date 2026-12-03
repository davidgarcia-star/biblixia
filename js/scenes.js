import * as THREE from 'three';
import { createHuman, bakeStatic, animateHuman } from './human.js';
import { pace } from './pace.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { nameSprite } from './characters.js';

/* =========================================================
   ESCENAS BÍBLICAS: El arca de Noé (Génesis 6–9) y David y Goliat (1 Samuel 17)
   Escala: 1 codo = 0,5 m
   ========================================================= */
const C = .5;
function tex(w, h, draw, rep = [1, 1]) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep); t.anisotropy = 8; return t;
}
const std = (o) => new THREE.MeshStandardMaterial(o);

/* ---------------- Animales ---------------- */
const stripes = (base, line, vertical = true, n = 14) => tex(128, 128, (g, W, H) => { g.fillStyle = base; g.fillRect(0, 0, W, H); g.fillStyle = line; for (let i = 0; i < n; i++) { g.beginPath(); const p = i * W / n; if (vertical) { g.moveTo(p, 0); g.bezierCurveTo(p + 6, H * .3, p - 6, H * .7, p + 3, H); g.lineTo(p + 5, H); g.bezierCurveTo(p - 2, H * .7, p + 10, H * .3, p + 4, 0); } g.fill(); } });
const patches = (base, spot) => tex(128, 128, (g, W, H) => { g.fillStyle = spot; g.fillRect(0, 0, W, H); g.fillStyle = base; for (let y = 0; y < H; y += 26) for (let x = 0; x < W; x += 26) { g.beginPath(); g.moveTo(x + 3 + Math.random() * 4, y + 3); g.lineTo(x + 22, y + 2 + Math.random() * 4); g.lineTo(x + 23, y + 22); g.lineTo(x + 2, y + 23); g.fill(); } });

/* Especies: medidas aproximadas reales (m). legs: largo de pata; body: [largo, alto, ancho] */
const SPECIES = {
  elefante: { body: [2.9, 1.9, 1.7], leg: 1.5, legR: .26, neck: .5, head: [.95, .95, .8], color: '#86868a', snout: 'trunk', ears: 'elephant', tail: .9, feet: 'pad' },
  jirafa: { body: [1.9, 1.15, .8], leg: 2.0, legR: .09, neck: 2.3, neckUp: 1.25, head: [.55, .3, .25], pattern: 'giraffe', color: '#e9c27a', ears: 'small', horns: 'ossicone', tail: .9, mane: '#6a3a1a' },
  leon: { body: [1.75, .85, .6], leg: .75, legR: .1, neck: .35, head: [.45, .42, .4], color: '#c9964a', mane: '#6a3a12', maneBig: true, ears: 'round', tail: .95, tuft: '#3a2410', feet: 'paw' },
  leona: { body: [1.6, .78, .55], leg: .72, legR: .09, neck: .35, head: [.42, .36, .34], color: '#cfa05a', ears: 'round', tail: .9, tuft: '#4a3018', feet: 'paw' },
  cebra: { body: [1.6, .85, .58], leg: 1.0, legR: .07, neck: .75, neckUp: .9, head: [.6, .32, .25], pattern: 'zebra', color: '#f2f2ee', mane: '#111', ears: 'horse', tail: .6, tuft: '#111' },
  camello: { body: [2.0, 1.0, .75], leg: 1.45, legR: .08, neck: 1.0, neckUp: .7, neckCurve: true, head: [.55, .3, .26], color: '#c7a06a', hump: 1, ears: 'small', tail: .5 },
  caballo: { body: [1.85, .95, .62], leg: 1.05, legR: .08, neck: .85, neckUp: .95, head: [.62, .34, .26], color: '#7a4422', mane: '#1a0e06', ears: 'horse', tail: .8, tuft: '#1a0e06' },
  burro: { body: [1.3, .78, .5], leg: .78, legR: .06, neck: .55, neckUp: .85, head: [.58, .32, .24], color: '#8c857c', mane: '#3a332c', ears: 'horse', earLong: 1.7, tail: .55, tuft: '#2a241e' },
  oveja: { body: [1.05, .62, .6], leg: .45, legR: .045, neck: .2, head: [.32, .24, .2], color: '#efe9dc', headColor: '#2a2420', wool: true, ears: 'sheep', tail: .15 },
  oso: { body: [1.7, 1.05, .9], leg: .65, legR: .14, neck: .3, head: [.5, .42, .42], color: '#4a2e1a', ears: 'round', tail: .1, feet: 'paw' },
  ciervo: { body: [1.35, .7, .45], leg: .95, legR: .055, neck: .55, neckUp: 1, head: [.4, .24, .2], color: '#9a6a3a', ears: 'horse', horns: 'antler', tail: .18 },
  mono: { body: [.55, .42, .35], leg: .42, legR: .045, neck: .12, head: [.24, .22, .22], color: '#5a3a20', headColor: '#c89a70', ears: 'monkey', tail: .9, monkey: true },
};
const furCache = {};
function furTex(sp) {
  const key = sp.color + (sp.pattern || '') + (sp.wool ? 'w' : '');
  if (furCache[key]) return furCache[key];
  return furCache[key] = tex(256, 256, (g, W, H) => {
    g.fillStyle = sp.color; g.fillRect(0, 0, W, H);
    if (sp.pattern === 'zebra') { g.fillStyle = '#111'; for (let i = 0; i < 22; i++) { const x = i * W / 22; g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + 8, H * .3, x - 8, H * .7, x + 4, H); g.lineTo(x + 7, H); g.bezierCurveTo(x - 1, H * .7, x + 14, H * .3, x + 5, 0); g.fill(); } }
    if (sp.pattern === 'giraffe') { g.fillStyle = '#9a5a24'; for (let y = 0; y < H; y += 30) for (let x = (y / 30 % 2) * 15; x < W; x += 30) { g.beginPath(); const r = 11 + Math.random() * 3; for (let k = 0; k < 7; k++) { const a = k / 7 * 6.283, rr = r * (.8 + Math.random() * .3); k ? g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr) : g.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } g.fill(); } }
    // pelaje fino
    for (let i = 0; i < (sp.wool ? 9000 : 6000); i++) { const x = Math.random() * W, y = Math.random() * H; g.strokeStyle = Math.random() < .5 ? 'rgba(255,255,255,.07)' : 'rgba(0,0,0,.09)'; g.lineWidth = sp.wool ? 2 : 1; g.beginPath(); g.moveTo(x, y); sp.wool ? g.arc(x, y, 2, 0, 6) : g.lineTo(x + 1, y + 4); g.stroke(); }
    const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, 'rgba(0,0,0,.12)'); gr.addColorStop(.5, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(255,255,255,.08)'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
  });
}
// Tubo que se adelgaza a lo largo de una curva (cuellos, colas, trompa)
function taperTube(pts, r0, r1, seg = 14, rad = 10) {
  const curve = new THREE.CatmullRomCurve3(pts), g = new THREE.TubeGeometry(curve, seg, 1, rad, false), p = g.attributes.position;
  const frames = curve.computeFrenetFrames(seg, false);
  for (let i = 0; i <= seg; i++) {
    const t = i / seg, c = curve.getPointAt(t), r = THREE.MathUtils.lerp(r0, r1, t);
    for (let j = 0; j <= rad; j++) { const k = i * (rad + 1) + j; const v = new THREE.Vector3(p.getX(k), p.getY(k), p.getZ(k)).sub(c); p.setXYZ(k, c.x + v.x * r, c.y + v.y * r, c.z + v.z * r); }
  }
  g.computeVertexNormals(); return g;
}
// Torso con forma (lomo, pecho más hondo, grupa)
function torsoGeo(L, Hh, Wd) {
  const prof = [[0, -L / 2], [.35, -L / 2 + .05 * L], [.72, -L * .38], [.88, -L * .2], [.92, 0], [.98, L * .18], [1, L * .32], [.85, L * .44], [.4, L / 2], [0, L / 2 + .02]];
  const g = new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), 22); g.rotateX(Math.PI / 2);
  const p = g.attributes.position; for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i); y = y > 0 ? y * .92 : y * 1.08; p.setXYZ(i, x * Wd / 2, y * Hh / 2, p.getZ(i)); }
  g.computeVertexNormals(); return g;
}
export function makeAnimal(kind, scaleK = 1) {
  const s = SPECIES[kind];
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  const furM = std({ map: furTex(s), roughness: .9 });
  const dark = std({ color: 0x15110e, roughness: .5 }), hoofM = std({ color: 0x2a2018, roughness: .6 });
  const headM = s.headColor ? std({ color: s.headColor, roughness: .8 }) : furM;
  const [L, Hh, Wd] = s.body, y0 = s.leg + Hh * .35, add = (geo, m, x, y, z, parent = body) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); parent.add(o); return o; };
  // cuerpo
  if (s.wool) { for (let i = 0; i < 26; i++) { const a = Math.random() * 6.28, b2 = Math.random() * 3.14; add(new THREE.SphereGeometry(Wd * .32, 10, 8), furM, Math.cos(a) * Math.sin(b2) * Wd * .32, y0 + Math.cos(b2) * Hh * .3, (Math.random() - .5) * L * .75); } add(new THREE.SphereGeometry(Wd * .45, 14, 10), furM, 0, y0, 0).scale.set(1, .95, L / Wd * 1.05); }
  else add(torsoGeo(L, Hh, Wd), furM, 0, y0, 0);
  if (s.hump) { const h = add(new THREE.SphereGeometry(Wd * .45, 16, 12), furM, 0, y0 + Hh * .5, -.05); h.scale.set(1, 1.05, 1.4); }
  // cuello y cabeza
  const nb = new THREE.Vector3(0, y0 + Hh * .2, L * .4), up = s.neckUp ?? .5;
  const nt = new THREE.Vector3(0, nb.y + s.neck * up, nb.z + s.neck * (1 - up * .5) * .6);
  const mid = s.neckCurve ? new THREE.Vector3(0, nb.y - .1, nb.z + s.neck * .55) : nb.clone().lerp(nt, .5);
  add(taperTube([nb, mid, nt], Hh * .32, s.head[1] * .42, 10, 10), furM, 0, 0, 0);
  const head = new THREE.Group(); head.position.copy(nt); head.rotation.x = s.neck > 1 ? .35 : .55; body.add(head);
  const [hl, hh, hw] = s.head;
  const skull = add(new THREE.SphereGeometry(.5, 18, 14), headM, 0, 0, 0, head); skull.scale.set(hw, hh, hh * 1.05);
  const muzzle = add(new THREE.CylinderGeometry(hw * .32, hw * .42, hl * .75, 14), headM, 0, -hh * .12, hl * .42, head); muzzle.rotation.x = Math.PI / 2 + .1;
  add(new THREE.SphereGeometry(hw * .33, 12, 10), headM, 0, -hh * .16, hl * .8, head).scale.set(1, .85, .8);
  for (const sx of [-1, 1]) {
    add(new THREE.SphereGeometry(Math.max(.018, hh * .07), 10, 8), dark, sx * hw * .42, hh * .12, hl * .12, head);
    add(new THREE.SphereGeometry(Math.max(.01, hh * .035), 8, 6), dark, sx * hw * .14, -hh * .14, hl * .97, head);
    if (s.ears === 'horse' || s.ears === 'small') { const e = add(new THREE.ConeGeometry(hw * .14, hh * (s.ears === 'horse' ? .55 : .35) * (s.earLong || 1), 8), furM, sx * hw * .3, hh * .48, -hl * .05, head); e.rotation.z = -sx * .25; }
    if (s.ears === 'round' || s.ears === 'monkey') { const e = add(new THREE.SphereGeometry(hw * .16, 10, 8), headM, sx * hw * (s.ears === 'monkey' ? .52 : .36), hh * (s.ears === 'monkey' ? .05 : .42), -hl * .05, head); e.scale.set(.6, 1, .5); }
    if (s.ears === 'sheep') { const e = add(new THREE.SphereGeometry(hw * .2, 10, 8), headM, sx * hw * .55, hh * .1, 0, head); e.scale.set(1.4, .45, .7); }
    if (s.ears === 'elephant') { const e = add(new THREE.SphereGeometry(.55, 16, 12, 0, Math.PI), std({ color: 0x7a7a7e, roughness: .9, side: THREE.DoubleSide }), sx * hw * .48, 0, -hl * .15, head); e.scale.set(.12, 1.1, .9); e.rotation.y = sx * .5; }
    if (s.horns === 'ossicone') add(new THREE.CylinderGeometry(.025, .035, .16, 8), dark, sx * hw * .18, hh * .55, -hl * .1, head);
    if (s.horns === 'antler') { const a = add(taperTube([new THREE.Vector3(0, 0, 0), new THREE.Vector3(sx * .12, .25, -.05), new THREE.Vector3(sx * .28, .45, .05)], .025, .012, 8, 6), std({ color: 0xd8c8a0, roughness: .7 }), sx * hw * .2, hh * .4, -hl * .05, head); add(taperTube([new THREE.Vector3(0, 0, 0), new THREE.Vector3(sx * .05, .15, .12)], .014, .008, 5, 5), std({ color: 0xd8c8a0 }), sx * hw * .2 + sx * .14, hh * .4 + .26, -hl * .08, head); }
  }
  if (s.snout === 'trunk') {
    add(taperTube([new THREE.Vector3(0, -hh * .1, hl * .5), new THREE.Vector3(0, -hh * .6, hl * .75), new THREE.Vector3(0, -hh * 1.3, hl * .7), new THREE.Vector3(0, -hh * 1.75, hl * .9)], .19, .07, 16, 10), headM, 0, 0, 0, head);
    for (const sx of [-1, 1]) add(taperTube([new THREE.Vector3(sx * hw * .25, -hh * .3, hl * .45), new THREE.Vector3(sx * hw * .28, -hh * .75, hl * .75), new THREE.Vector3(sx * hw * .22, -hh * .8, hl * 1.05)], .055, .02, 8, 8), std({ color: 0xf3ecdc, roughness: .4 }), 0, 0, 0, head);
  }
  if (s.mane) {
    const mm = std({ color: s.mane, roughness: 1 });
    if (s.maneBig) { for (let i = 0; i < 40; i++) { const a = i / 40 * Math.PI * 2, r = .32 + Math.random() * .06; const c = add(new THREE.ConeGeometry(.07, .26, 6), mm, Math.cos(a) * r * .9, Math.sin(a) * r, -hl * .25, head); c.rotation.set(Math.PI / 2 - .4, 0, a - Math.PI / 2); } add(new THREE.SphereGeometry(.36, 14, 10), mm, 0, 0, -hl * .32, head).scale.set(1, 1.05, .8); }
    else { const crest = add(taperTube([nb.clone().add(new THREE.Vector3(0, Hh * .25, -.05)), mid.clone().add(new THREE.Vector3(0, Hh * .25, -.1)), nt.clone().add(new THREE.Vector3(0, hh * .45, -.15))], .05, .035, 10, 6), mm, 0, 0, 0); crest.scale.x = .5; }
  }
  // cola
  if (s.tail) { const tb = new THREE.Vector3(0, y0 + Hh * .3, -L / 2); const tl = add(taperTube([tb, tb.clone().add(new THREE.Vector3(0, -s.tail * .3, -.12)), tb.clone().add(new THREE.Vector3(0, -s.tail * (s.monkey ? .2 : .9), s.monkey ? -.35 : -.16))].concat(s.monkey ? [tb.clone().add(new THREE.Vector3(0, s.tail * .2, -.5))] : []), .035 * Wd * 2, .012 * Wd * 2, 10, 6), furM, 0, 0, 0); if (s.tuft) add(new THREE.SphereGeometry(.06, 8, 6), std({ color: s.tuft }), 0, y0 + Hh * .3 - s.tail * .9, -L / 2 - .16).scale.y = 1.8; }
  // patas con rodilla (animadas)
  const legs = [];
  for (const [lx, lz, hind] of [[-1, 1, 0], [1, 1, 0], [-1, -1, 1], [1, -1, 1]]) {
    const pivot = new THREE.Group(); pivot.position.set(lx * Wd * .3, y0 - Hh * .05, lz * L * .36);
    const up2 = s.leg * .5, lo = s.leg * .55;
    const thigh = new THREE.Mesh(taperTube([new THREE.Vector3(0, .05, 0), new THREE.Vector3(0, -up2 * .5, hind ? -.05 : .02), new THREE.Vector3(0, -up2, hind ? .06 : 0)], s.legR * (hind ? 1.9 : 1.6), s.legR, 8, 8), furM); pivot.add(thigh);
    const knee = new THREE.Group(); knee.position.set(0, -up2, hind ? .06 : 0); pivot.add(knee);
    const shin = new THREE.Mesh(taperTube([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, -lo * .5, hind ? -.03 : 0), new THREE.Vector3(0, -lo + .04, 0)], s.legR * .9, s.legR * .75, 6, 8), furM); knee.add(shin);
    const foot = new THREE.Mesh(s.feet === 'paw' ? new THREE.SphereGeometry(s.legR * 1.2, 10, 8) : new THREE.CylinderGeometry(s.legR * .8, s.legR * 1.05, .08, 10), s.feet ? furM : hoofM); foot.position.y = -lo + .04; if (s.feet === 'paw') foot.scale.set(1, .6, 1.4); knee.add(foot);
    g.add(pivot); legs.push(pivot); pivot.userData.knee = knee; pivot.userData.hind = hind;
  }
  if (s.monkey) { for (const sx of [-1, 1]) add(taperTube([new THREE.Vector3(sx * Wd * .4, y0 + Hh * .2, L * .3), new THREE.Vector3(sx * Wd * .5, y0 - .1, L * .4), new THREE.Vector3(sx * Wd * .45, .05, L * .45)], .05, .035, 8, 6), furM, 0, 0, 0); }
  g.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
  const baked = bakeStatic(body); g.remove(body); g.add(baked);
  g.scale.setScalar(scaleK);
  g.userData = { legs, kind };
  return g;
}

/* ---------------- Gallo y gallina (caminan en dos patas) ---------------- */
export function makeBird(kind) {
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  const rooster = kind === 'gallo';
  const feathers = std({ color: rooster ? 0x8a3a1a : 0xd8c4a0, roughness: .9 });
  const red = std({ color: 0xd42020, roughness: .6 }), yellow = std({ color: 0xf0b020, roughness: .6 }), dark = std({ color: 0x111111 });
  const b = new THREE.Mesh(new THREE.SphereGeometry(.2, 14, 10), feathers); b.scale.set(.85, .9, 1.2); b.position.y = .42; body.add(b);
  const nk = new THREE.Mesh(new THREE.CylinderGeometry(.06, .09, .2, 10), feathers); nk.position.set(0, .58, .16); nk.rotation.x = .4; body.add(nk);
  const hd = new THREE.Mesh(new THREE.SphereGeometry(.08, 12, 10), feathers); hd.position.set(0, .7, .22); body.add(hd);
  const bk = new THREE.Mesh(new THREE.ConeGeometry(.025, .07, 6), yellow); bk.position.set(0, .69, .31); bk.rotation.x = Math.PI / 2; body.add(bk);
  const cm = new THREE.Mesh(new THREE.BoxGeometry(.02, rooster ? .09 : .05, .12), red); cm.position.set(0, .79, .22); body.add(cm);
  const wt = new THREE.Mesh(new THREE.SphereGeometry(.025, 8, 6), red); wt.position.set(0, .63, .29); wt.scale.y = 1.6; body.add(wt);
  for (const sx of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(.012, 6, 4), dark); e.position.set(sx * .06, .72, .27); body.add(e); }
  const tailM = rooster ? std({ color: 0x1a3a2a, metalness: .4, roughness: .4, side: THREE.DoubleSide }) : feathers;
  for (let i = 0; i < (rooster ? 5 : 3); i++) { const t = new THREE.Mesh(new THREE.SphereGeometry(.12, 10, 8), tailM); t.scale.set(.15, rooster ? 1.4 : .8, .6); t.position.set((i - (rooster ? 2 : 1)) * .03, .55 + (rooster ? .12 : 0), -.24); t.rotation.x = -.6 - i * .08; body.add(t); }
  const legs = [];
  const lg = new THREE.CylinderGeometry(.012, .012, .25, 6); lg.translate(0, -.125, 0);
  for (const sx of [-1, 1]) { const pv = new THREE.Group(); pv.position.set(sx * .07, .28, 0); const l = new THREE.Mesh(lg, yellow); pv.add(l); const f = new THREE.Mesh(new THREE.BoxGeometry(.06, .015, .09), yellow); f.position.set(0, -.25, .03); pv.add(f); g.add(pv); legs.push(pv); }
  g.traverse(m => { if (m.isMesh) m.castShadow = true; });
  const baked = bakeStatic(body); g.remove(body); g.add(baked);
  g.userData = { legs, kind };
  return g;
}
function makeFlyer(color, size = 1) {
  const m = std({ color, roughness: .7, side: THREE.DoubleSide });
  const d = new THREE.Group(); const b = new THREE.Mesh(new THREE.SphereGeometry(.18, 10, 8), m); b.scale.set(.8, .8, 1.7); d.add(b);
  const hd = new THREE.Mesh(new THREE.SphereGeometry(.1, 8, 6), m); hd.position.set(0, .05, .3); d.add(hd);
  const wl = new THREE.Mesh(new THREE.PlaneGeometry(.8, .32), m); wl.geometry.translate(-.4, 0, 0); wl.rotation.x = -Math.PI / 2;
  const wr = new THREE.Mesh(new THREE.PlaneGeometry(.8, .32), m); wr.geometry.translate(.4, 0, 0); wr.rotation.x = -Math.PI / 2;
  const tl = new THREE.Mesh(new THREE.PlaneGeometry(.22, .4), m); tl.rotation.x = -Math.PI / 2; tl.position.z = -.4; d.add(wl, wr, tl);
  d.scale.setScalar(size);
  return { d, wl, wr };
}

/* ---------------- EL ARCA DE NOÉ ---------------- */
export async function buildArk({ group, addBox, addRamp, blockers, x, z, rnd }) {
  const L = 300 * C, Wd = 50 * C, H = 30 * C;           // 150 × 25 × 15 m
  const planks = tex(512, 256, (g, W, Hh) => {
    g.fillStyle = '#6a4526'; g.fillRect(0, 0, W, Hh);
    for (let y = 0; y < Hh; y += 16) { g.fillStyle = `rgba(${40 + Math.random() * 30},${25 + Math.random() * 15},10,.5)`; g.fillRect(0, y, W, 2); for (let x = (y / 16 % 2) * 60; x < W; x += 120) g.fillRect(x, y, 2, 16); }
    for (let i = 0; i < 4000; i++) { g.fillStyle = Math.random() < .5 ? 'rgba(255,220,170,.05)' : 'rgba(0,0,0,.08)'; g.fillRect(Math.random() * W, Math.random() * Hh, 6, 1); }
  }, [12, 3]);
  // "la calafatearás con brea por dentro y por fuera" (Génesis 6:14): la madera se ve oscura y brillante de brea
  const wood = std({ map: planks, color: 0x6a5644, roughness: .55 });
  const pitch = std({ color: 0x2a1e14, roughness: .6 });
  const A = new THREE.Group(); group.add(A);
  // Casco en forma de caja rectangular, como lo describe Génesis 6:15 (300 × 50 × 30 codos), sin proa ni quilla
  const sh = new THREE.Shape();
  sh.moveTo(-Wd / 2, 0); sh.lineTo(Wd / 2, 0); sh.lineTo(Wd / 2, H * .55); sh.lineTo(-Wd / 2, H * .55); sh.lineTo(-Wd / 2, 0);
  const hullG = new THREE.ExtrudeGeometry(sh, { depth: L, bevelEnabled: false }); hullG.translate(0, 0, -L / 2); hullG.rotateY(Math.PI / 2);
  const hull = new THREE.Mesh(hullG, pitch); hull.position.set(x, 0, z); A.add(hull);
  // Cuerpo superior de madera (tres pisos)
  const hide = new THREE.MeshBasicMaterial({ visible: false });
  const upH = H * .45 - C, upY = H * .55 + upH / 2; // las paredes llegan hasta un codo debajo del techo
  const up = new THREE.Mesh(new THREE.BoxGeometry(L - 2, upH, Wd - .6), [wood, wood, wood, wood, wood, hide]); up.position.set(x, upY, z); A.add(up);
  // cara norte con el hueco de la puerta (Génesis 6:16)
  const doorW = 6, doorH = 5;
  const nf = new THREE.Shape(); nf.moveTo(-(L - 2) / 2, -upH / 2); nf.lineTo((L - 2) / 2, -upH / 2); nf.lineTo((L - 2) / 2, upH / 2); nf.lineTo(-(L - 2) / 2, upH / 2); nf.lineTo(-(L - 2) / 2, -upH / 2);
  const hole = new THREE.Path(); const hb = -upH / 2 + .2; hole.moveTo(-doorW / 2, hb); hole.lineTo(-doorW / 2, hb + doorH); hole.lineTo(doorW / 2, hb + doorH); hole.lineTo(doorW / 2, hb); hole.lineTo(-doorW / 2, hb); nf.holes.push(hole);
  const nTex = planks.clone(); nTex.repeat.set(1 / 12.3, 1 / 2.25); nTex.needsUpdate = true;
  const north = new THREE.Mesh(new THREE.ShapeGeometry(nf), std({ map: nTex, color: 0x6a5644, roughness: .55 })); north.position.set(x, upY, z - (Wd - .6) / 2); north.rotation.y = Math.PI; A.add(north);
  // marco de la puerta
  for (const sx of [-1, 1]) { const jamb = new THREE.Mesh(new THREE.BoxGeometry(.4, doorH + .4, .6), pitch); jamb.position.set(x + sx * (doorW / 2 + .2), H * .55 + .2 + doorH / 2, z - Wd / 2 + .3); A.add(jamb); }
  const lint = new THREE.Mesh(new THREE.BoxGeometry(doorW + .8, .4, .6), pitch); lint.position.set(x, H * .55 + .4 + doorH, z - Wd / 2 + .3); A.add(lint);
  // Ventana de un codo de alto, alrededor, justo debajo del techo: "la acabarás a un codo de lo alto" (Génesis 6:16)
  const winY = H - C * 1.5;
  for (const sz of [-1, 1]) { const wv = new THREE.Mesh(new THREE.BoxGeometry(L - 6, C, .3), std({ color: 0x0d0906 })); wv.position.set(x, winY, z + sz * ((Wd - .6) / 2 + .02)); A.add(wv); }
  for (const sx of [-1, 1]) { const wv = new THREE.Mesh(new THREE.BoxGeometry(.3, C, Wd - 4), std({ color: 0x0d0906 })); wv.position.set(x + sx * ((L - 2) / 2 + .02), winY, z); A.add(wv); }
  // postes que sostienen el techo sobre la ventana
  for (let i = -15; i <= 15; i++) for (const sz of [-1, 1]) { const pst = new THREE.Mesh(new THREE.BoxGeometry(.3, C, .4), wood); pst.position.set(x + i * 4.9, winY, z + sz * ((Wd - .6) / 2)); A.add(pst); }
  // Techo con caída suave: la altura total del arca es exactamente 30 codos
  const roofSh = new THREE.Shape(); roofSh.moveTo(-Wd / 2 - .3, 0); roofSh.lineTo(-Wd / 2 - .3, .15); roofSh.lineTo(0, C); roofSh.lineTo(Wd / 2 + .3, .15); roofSh.lineTo(Wd / 2 + .3, 0); roofSh.lineTo(-Wd / 2 - .3, 0);
  const roofG = new THREE.ExtrudeGeometry(roofSh, { depth: L, bevelEnabled: false }); roofG.translate(0, 0, -L / 2); roofG.rotateY(Math.PI / 2);
  const roof = new THREE.Mesh(roofG, wood); roof.position.set(x, H - C, z); A.add(roof);
  // franjas de los tres pisos
  for (const k of [1, 2]) {
    const by = H * .55 + k * H * .15;
    const strip = (w, d, px, pz) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, .35, d), pitch); b.position.set(px, by, pz); A.add(b); };
    strip(L - 1.8, .25, x, z + (Wd - .4) / 2); strip(.25, Wd - .4, x - (L - 1.8) / 2, z); strip(.25, Wd - .4, x + (L - 1.8) / 2, z);
    if (by < H * .55 + .2 + doorH + .4) { strip((L - 1.8) / 2 - 3.6, .25, x - 3.6 - ((L - 1.8) / 2 - 3.6) / 2, z - (Wd - .4) / 2); strip((L - 1.8) / 2 - 3.6, .25, x + 3.6 + ((L - 1.8) / 2 - 3.6) / 2, z - (Wd - .4) / 2); }
    else strip(L - 1.8, .25, x, z - (Wd - .4) / 2);
  }
  // Puerta al costado (Génesis 6:16) con rampa
  const doorY = H * .55 + .2, doorZ = z - Wd / 2;
  // Rampa con una sola inclinación que sube hasta la puerta, y plataforma (la hoja de la puerta bajada)
  const leafLen = 5, rampLen = 30, rampEnd = doorZ - leafLen, rampZ0 = rampEnd - rampLen;
  const doorLeaf = new THREE.Mesh(new THREE.BoxGeometry(doorW, .4, leafLen), wood); doorLeaf.position.set(x, doorY, doorZ - leafLen / 2); A.add(doorLeaf);
  const slope = Math.atan2(doorY, rampLen), rl = Math.hypot(rampLen, doorY);
  const ramp = new THREE.Mesh(new THREE.BoxGeometry(doorW, .4, rl), wood); ramp.position.set(x, doorY / 2, (rampZ0 + rampEnd) / 2); ramp.rotation.x = -slope; A.add(ramp);
  for (const sx of [-1, 1]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(.15, .15, rl), pitch); rail.position.set(x + sx * (doorW / 2 - .1), doorY / 2 + 1, (rampZ0 + rampEnd) / 2); rail.rotation.x = -slope; A.add(rail);
    for (let i = 0; i <= 6; i++) { const t = i / 6, py = doorY * t; const post = new THREE.Mesh(new THREE.BoxGeometry(.15, 1, .15), pitch); post.position.set(x + sx * (doorW / 2 - .1), py + .5, rampZ0 + rampLen * t); A.add(post); }
    const prop = new THREE.Mesh(new THREE.BoxGeometry(.3, doorY, .3), wood); prop.position.set(x + sx * (doorW / 2 - .3), doorY / 2, rampEnd - .3); A.add(prop);
  }
  // INTERIOR del arca (cubierta del medio): se puede entrar
  const inW = L - 4, inD = Wd - 1.6, inH = doorH + .1, inZ = z + .3;
  const inTex = planks.clone(); inTex.repeat.set(30, 2); inTex.needsUpdate = true;
  const inMat = std({ map: inTex, color: 0xa88866, roughness: .6, side: THREE.BackSide }); // brea también por dentro
  const room = new THREE.Mesh(new THREE.BoxGeometry(inW, inH, inD), inMat); room.position.set(x, doorY + inH / 2, inZ); room.receiveShadow = false; room.castShadow = false; A.add(room);
  const hay = std({ color: 0xd8b04a, roughness: 1 }), lampM = std({ color: 0xffe0a0, emissive: 0xffb050, emissiveIntensity: 2.5 }), beam = std({ color: 0x5a3a1e, roughness: .8 });
  for (let i = -6; i <= 6; i++) {
    const bx = x + i * 10;
    const bm = new THREE.Mesh(new THREE.BoxGeometry(.35, .35, inD - .06), beam); bm.position.set(bx, doorY + inH - .2, inZ); A.add(bm);
    for (const sz of [-1, 1]) { const pst = new THREE.Mesh(new THREE.BoxGeometry(.3, inH - .06, .3), beam); pst.position.set(bx, doorY + inH / 2, inZ + sz * (inD / 2 - 4.5)); A.add(pst); }
    const lp = new THREE.Mesh(new THREE.SphereGeometry(.18, 10, 8), lampM); lp.position.set(bx + 5, doorY + inH - .9, inZ); A.add(lp);
  }
  // establos a ambos lados con cercas y heno
  for (const sz of [-1, 1]) {
    const fz = inZ + sz * (inD / 2 - 4.5);
    const fence = new THREE.Mesh(new THREE.BoxGeometry(inW - 1, .12, .12), beam); fence.position.set(x, doorY + 1.1, fz); A.add(fence);
    const fence2 = fence.clone(); fence2.position.y = doorY + .6; A.add(fence2);
    for (let i = -14; i <= 14; i++) { if (sz < 0 && Math.abs(i) < 1) continue; const h2 = new THREE.Mesh(new THREE.BoxGeometry(1.4, .7, .9), hay); h2.position.set(x + i * 5 + 2, doorY + .35, inZ + sz * (inD / 2 - 1.5)); h2.rotation.y = (i * 37 % 10) * .05; A.add(h2); }
  }
  A.traverse(m => { if (m.isMesh && m !== room) { m.castShadow = true; m.receiveShadow = true; } });
  blockers.push(hull, room);
  // colisiones: casco bajo la cubierta, paredes con el hueco de la puerta, rampa y plataforma
  addBox(x - L / 2, x + L / 2, doorZ + .4, z + Wd / 2, doorY);
  addBox(x - L / 2, x + L / 2, z + Wd / 2 - .6, z + Wd / 2, H + 3);
  addBox(x - L / 2, x - L / 2 + 2.2, doorZ, z + Wd / 2, H + 3); addBox(x + L / 2 - 2.2, x + L / 2, doorZ, z + Wd / 2, H + 3);
  addBox(x - L / 2, x - doorW / 2, doorZ - .1, doorZ + .9, H + 3); addBox(x + doorW / 2, x + L / 2, doorZ - .1, doorZ + .9, H + 3);
  addBox(x - doorW / 2, x + doorW / 2, doorZ - .1, doorZ + .9, doorY);   // umbral
  for (const sz of [-1, 1]) { const fz = inZ + sz * (inD / 2 - 4.5); if (sz < 0) { addBox(x - inW / 2, x - 3, fz - .15, fz + .15, doorY + 1.2); addBox(x + 3, x + inW / 2, fz - .15, fz + .15, doorY + 1.2); } else addBox(x - inW / 2, x + inW / 2, fz - .15, fz + .15, doorY + 1.2); }
  addRamp(x - doorW / 2, x + doorW / 2, rampZ0, rampEnd, 0, doorY + .2);
  addBox(x - doorW / 2, x + doorW / 2, rampEnd, doorZ + .9, doorY + .2);
  // Arcoíris (Génesis 9:13)
  const cols = [0xff3b30, 0xff9500, 0xffcc00, 0x34c759, 0x007aff, 0x3f37c9, 0x9b59b6];
  const rainbow = new THREE.Group(); A.add(rainbow);
  cols.forEach((c, i) => { const r = new THREE.Mesh(new THREE.TorusGeometry(150 - i * 3.2, 1.6, 6, 80, Math.PI), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: .32, depthWrite: false, fog: false })); r.position.set(x, -10, z + 120); rainbow.add(r); });

  // Animales que entran de dos en dos (Génesis 7:8-9)
  const pairs = [['elefante', 'elefante'], ['jirafa', 'jirafa'], ['leon', 'leona'], ['cebra', 'cebra'], ['gallo', 'gallina'], ['camello', 'camello'], ['mono', 'mono'], ['caballo', 'caballo'], ['oveja', 'oveja'], ['oso', 'oso'], ['ciervo', 'ciervo']];
  const yA = doorY + .2;
  const path = [new THREE.Vector3(x - 70, 0, rampZ0 - 6), new THREE.Vector3(x - 4, 0, rampZ0 - 6), new THREE.Vector3(x, 0, rampZ0 - 1), new THREE.Vector3(x, 0, rampZ0), new THREE.Vector3(x, yA, rampEnd), new THREE.Vector3(x, yA, doorZ), new THREE.Vector3(x, yA, doorZ + 6), new THREE.Vector3(x + 9, yA, doorZ + 6)];
  const seg = []; let total = 0; for (let i = 1; i < path.length; i++) { const l = path[i].distanceTo(path[i - 1]); seg.push(l); total += l; }
  const at = (d, out) => { d = ((d % total) + total) % total; for (let i = 0; i < seg.length; i++) { if (d <= seg[i]) return out.lerpVectors(path[i], path[i + 1], d / seg[i]); d -= seg[i]; } return out.copy(path[path.length - 1]); };
  const animals = [];
  for (const [i, pr] of pairs.entries()) for (const [j, k] of pr.entries()) { await pace();
    const a = (k === 'gallo' || k === 'gallina') ? makeBird(k) : makeAnimal(k); A.add(a);
    animals.push({ a, d: i * (total / pairs.length), side: j ? 1 : -1, kind: k, small: k === 'gallo' || k === 'gallina' || k === 'mono' || k === 'oveja' });
  }
  // animales ya acomodados dentro del arca
  const inside = [];
  for (const [i, [k, ox]] of [['oveja', -30], ['caballo', -40], ['camello', -52], ['cebra', 30], ['jirafa', 42], ['elefante', 55], ['mono', -20], ['oso', 20]].entries()) { await pace();
    for (const sd of [0, 1]) { const a = makeAnimal(k); const ax2 = x + ox + sd * 2.6, az2 = inZ + (i % 2 ? 1 : -1) * (inD / 2 - 2.2); a.position.set(ax2, yA - .2, az2); a.rotation.y = (i % 2 ? Math.PI : 0) + (sd ? .4 : -.3); A.add(a); inside.push(a); const rr = { elefante: 1.6, jirafa: 1, camello: 1.2, caballo: 1, oso: 1, cebra: .9, oveja: .6, mono: .4 }[k] || .8; addBox(ax2 - rr, ax2 + rr, az2 - rr, az2 + rr, yA + 2); }
  }
  // De los animales limpios, siete parejas (Génesis 7:2): más ovejas y ciervos ya acomodados en sus compartimientos
  for (let k = 0; k < 12; k++) { if (k % 4 === 0) await pace();
    const kind = k < 6 ? 'oveja' : 'ciervo';
    for (const sd of [0, 1]) { const a = makeAnimal(kind); const ax2 = x - 64 + k * 10.5 + sd * 2.2 + (k < 6 ? 0 : 6), az2 = inZ + (k % 2 ? 1 : -1) * (inD / 2 - 2.2); if (Math.abs(ax2 - x) < 5) continue;
      a.position.set(ax2, yA - .2, az2); a.rotation.y = (k % 2 ? Math.PI : 0) + (sd ? .35 : -.25); A.add(a); inside.push(a); }
  }
  // "toma contigo de todo alimento que se come y guárdalo" (Génesis 6:21): sacos de grano y tinajas
  const sackM = std({ color: 0xcdb48a, roughness: 1 }), jarM = std({ color: 0xa8603a, roughness: .8 });
  for (let i = 0; i < 10; i++) {
    const sx2 = x + 8 + (i % 5) * 1.3, sz2 = inZ - inD / 2 + 7.5 + ((i / 5) | 0) * 1.4;
    if (i % 2) { const jar = new THREE.Mesh(new THREE.CylinderGeometry(.28, .2, .9, 12), jarM); jar.position.set(sx2, yA + .25, sz2); A.add(jar); }
    else { const sk = new THREE.Mesh(new THREE.SphereGeometry(.45, 10, 8), sackM); sk.scale.set(1, .8, .8); sk.position.set(sx2, yA + .15, sz2); A.add(sk); }
  }
  addBox(x + 7.4, x + 14.4, inZ - inD / 2 + 7, inZ - inD / 2 + 10.4, yA + 1);
  // "Hazte un arca de madera de ciprés... y la calafatearás con brea por dentro y por fuera" (Génesis 6:14):
  // tablas de ciprés sobrantes apiladas junto al arca, con un balde de brea y su brocha
  { const px = x + 21, pz = rampZ0 - 2;
    const cyp = std({ color: 0xb08a5a, roughness: .85 }), cyp2 = std({ color: 0x9a7448, roughness: .85 });
    const pile = new THREE.Group(); pile.position.set(px, .06, pz); pile.rotation.y = .35; A.add(pile);
    for (const [ly, n] of [[.12, 5], [.24, 4], [.36, 3]]) for (let i = 0; i < n; i++) {
      const pl = new THREE.Mesh(new THREE.BoxGeometry(3.6 - ly * 2, .12, .3), i % 2 ? cyp : cyp2);
      pl.position.set((i % 2 ? .05 : -.05), ly, (i - (n - 1) / 2) * .32); pl.rotation.y = (i - 2) * .015; pile.add(pl); }
    for (const sx of [-1.3, 1.3]) { const sl = new THREE.Mesh(new THREE.BoxGeometry(.14, .1, 1.7), pitch); sl.position.set(sx, .01, 0); pile.add(sl); }
    const bucketM = std({ color: 0x6a4a2a, roughness: .8, side: THREE.DoubleSide });
    const bucket = new THREE.Mesh(new THREE.CylinderGeometry(.24, .2, .42, 14, 1, true), bucketM); bucket.position.set(2.4, .21, .4); pile.add(bucket);
    const tar = new THREE.Mesh(new THREE.CircleGeometry(.22, 14), std({ color: 0x120c08, roughness: .25, metalness: .1 })); tar.rotation.x = -Math.PI / 2; tar.position.set(2.4, .34, .4); pile.add(tar);
    for (const sx of [-1, 1]) { const hoop = new THREE.Mesh(new THREE.TorusGeometry(.225, .012, 5, 16), pitch); hoop.rotation.x = Math.PI / 2; hoop.position.set(2.4, .08 + (sx + 1) * .13, .4); pile.add(hoop); }
    const brush = new THREE.Group(); brush.position.set(2.4, .44, .4); brush.rotation.z = .55; pile.add(brush);
    const hnd = new THREE.Mesh(new THREE.CylinderGeometry(.02, .025, .5, 6), cyp2); hnd.position.y = .1; brush.add(hnd);
    const bristle = new THREE.Mesh(new THREE.BoxGeometry(.1, .1, .05), pitch); bristle.position.y = -.17; brush.add(bristle);
    pile.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
    addBox(px - 2.1, px + 2.8, pz - 1.4, pz + 1.4, .5); }
  // "Y edificó Noé un altar al SEÑOR... y ofreció holocaustos en el altar" (Génesis 8:20):
  // altar de piedras sin labrar con leña ardiendo y humo que sube al cielo
  const altarFx = { flames: [], puffs: [] };
  { const ax = x + 28, az = rampZ0 - 6;
    const Al = new THREE.Group(); Al.position.set(ax, 0, az); A.add(Al);
    const stoneMs = [0x8a8378, 0x9c958a, 0x7a7368].map(c => std({ color: c, roughness: .95 }));
    for (let ly = 0; ly < 4; ly++) for (let i = 0; i < 10; i++) {
      const a = i / 10 * Math.PI * 2 + ly * .3, r = 1.05 - ly * .06;
      const st = new THREE.Mesh(new THREE.DodecahedronGeometry(.3 + rnd() * .08, 0), stoneMs[(i + ly) % 3]);
      st.scale.set(1.15, .75, 1); st.position.set(Math.cos(a) * r, .2 + ly * .36, Math.sin(a) * r); st.rotation.set(rnd() * 3, rnd() * 3, rnd() * 3);
      st.castShadow = true; st.receiveShadow = true; Al.add(st); }
    const fill = new THREE.Mesh(new THREE.CylinderGeometry(.92, 1, 1.4, 12), stoneMs[2]); fill.position.y = .7; Al.add(fill);
    const logM = std({ color: 0x4a3018, roughness: .9 }), emberM = new THREE.MeshBasicMaterial({ color: 0xff5a1a });
    for (let i = 0; i < 5; i++) { const lg = new THREE.Mesh(new THREE.CylinderGeometry(.07, .08, 1.3, 7), logM);
      lg.rotation.z = Math.PI / 2; lg.rotation.y = i / 5 * Math.PI; lg.position.y = 1.48 + (i % 2) * .1; lg.castShadow = true; Al.add(lg); }
    const embers = new THREE.Mesh(new THREE.CircleGeometry(.5, 14), emberM); embers.rotation.x = -Math.PI / 2; embers.position.y = 1.415; Al.add(embers);
    const flameMs = [0xff8a1e, 0xffc24a, 0xffe08a].map(c => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: .9, depthWrite: false }));
    for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2, r = i ? .28 : 0;
      const f = new THREE.Mesh(new THREE.ConeGeometry(i ? .13 : .2, i ? .55 : .85, 8), flameMs[i % 3]);
      f.position.set(Math.cos(a) * r, 1.6 + (i ? .25 : .4), Math.sin(a) * r); Al.add(f); altarFx.flames.push({ m: f, k: i, y: f.position.y }); }
    const softT = tex(64, 64, (g, W, Hh) => { const gr = g.createRadialGradient(W / 2, Hh / 2, 0, W / 2, Hh / 2, W / 2);
      gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.45, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, W, Hh); });
    softT.wrapS = softT.wrapT = THREE.ClampToEdgeWrapping;
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: softT, color: 0xffa040, transparent: true, opacity: .35, depthWrite: false, blending: THREE.AdditiveBlending }));
    glow.scale.set(2.6, 2.6, 1); glow.position.y = 1.9; Al.add(glow); altarFx.glow = glow;
    const smokeM = new THREE.SpriteMaterial({ map: softT, color: 0x8a8580, transparent: true, opacity: .35, depthWrite: false });
    for (let i = 0; i < 8; i++) { const s = new THREE.Sprite(smokeM.clone()); Al.add(s); altarFx.puffs.push({ s, k: i / 8 }); }
    const lb = nameSprite('Altar de Noé', 'Génesis 8:20'); lb.position.set(0, 3.1, 0); lb.scale.multiplyScalar(.7); Al.add(lb);
    addBox(ax - 1.3, ax + 1.3, az - 1.3, az + 1.3, 1.6);
    altarFx.zone = { id: 'altar-noe', name: 'El altar de Noé', minX: ax - 5, maxX: ax + 5, minZ: az - 5, maxZ: az + 5, pri: 5,
      text: 'Al salir del arca, Noé edificó un altar al SEÑOR y ofreció holocaustos; y Dios prometió no volver a destruir la tierra con un diluvio.',
      ref: 'Génesis 8:20-22' }; }

  // La familia de Noé: ocho personas en total (Génesis 7:13; 1 Pedro 3:20). Noé es el personaje con quien se habla.
  const family = [
    ['Esposa de Noé', 'f', 0x8a6a8a, 0x5a4a5a, 0xc8c2b8, 'cloth'], ['Sem', 'm', 0x7a6a4a, 0x4a3a2a, 0x3a2414, 'short'], ['Esposa de Sem', 'f', 0xa85a4a, 0x6a3a2a, 0x2a1a10, 'cloth'],
    ['Cam', 'm', 0x5a6a7a, 0x3a4a5a, 0x1a100a, 'short'], ['Esposa de Cam', 'f', 0x4a7a5a, 0x2a4a3a, 0x1a100a, 'cloth'], ['Jafet', 'm', 0x9a7a4a, 0x6a4a2a, 0x5a3a1e, 'short'], ['Esposa de Jafet', 'f', 0x6a5aa0, 0x4a3a7a, 0x4a2a14, 'cloth']];
  for (const [i, [nm, gd, robe, mantle, hairColor, hair]] of family.entries()) { await pace();
    const fx = x + 11 + (i % 4) * 2.1, fz = rampZ0 - 3.5 - ((i / 4) | 0) * 2.2;
    const h = createHuman({ detail: .45, gender: gd, outfit: 'robe', robe, mantle, sash: 0x5a3a1e, hair, hairColor, beard: gd === 'm' ? { color: hairColor, len: .08 } : null, age: i === 0 ? 1 : 0, skin: [0xc68e6a, 0xa8714f, 0xb98260][i % 3] });
    const b = bakeStatic(h.root); b.position.set(fx, 0, fz); b.rotation.y = Math.PI + (i % 2 ? .25 : -.2); A.add(b);
    const lb = nameSprite(nm, 'Familia de Noé'); lb.position.set(fx, 2.2, fz); lb.scale.multiplyScalar(.7); A.add(lb);
    addBox(fx - .3, fx + .3, fz - .3, fz + .3, 1.8);
  }
  // estiércol en los establos (de ahí el olor)
  const dung = std({ color: 0x4a3418, roughness: .9 });
  for (let i = 0; i < 22; i++) { const d = new THREE.Mesh(new THREE.SphereGeometry(.22 + Math.random() * .15, 8, 6), dung); d.scale.y = .35; d.position.set(x - 60 + i * 5.6 + Math.random() * 2, yA - .17, inZ + (i % 2 ? 1 : -1) * (inD / 2 - 3.2 + Math.random())); A.add(d); }
  for (const k of ['gallo', 'gallina', 'gallina']) { const b = makeBird(k); b.position.set(x - 8 + inside.length * .5, yA - .2, inZ + 4); b.rotation.y = inside.length; A.add(b); inside.push(b); }
  // palomas volando
  // aves: palomas, guacamayos y águilas volando en parejas alrededor del arca
  const doves = [];
  const flock = [...Array(14)].map(() => [0xf6f6f2, 1]).concat([[0xd82a2a, 1.2], [0xd82a2a, 1.2], [0x1e6ad8, 1.2], [0x1e6ad8, 1.2], [0x2aa84a, 1.1], [0x2aa84a, 1.1], [0x6a4a2a, 2.2], [0x6a4a2a, 2.2], [0xf2c230, 1], [0xf2c230, 1]]); // siete parejas de palomas (Génesis 7:3) y otras aves en parejas
  flock.forEach(([c, sz], i) => { const f = makeFlyer(c, sz); A.add(f.d); doves.push({ ...f, k: i, r: 20 + (i % 9) * 3.2, h: H + 5 + (i % 5) * 2.2, sp: .22 + (i % 4) * .05 }); });
  // la paloma que volvió al arca con una hoja de olivo recién arrancada en el pico (Génesis 8:11)
  { const oliveM = std({ color: 0x6f8a3a, roughness: .8, side: THREE.DoubleSide }), stemM = std({ color: 0x5a4a2a, roughness: .9 });
    const sprig = new THREE.Group(); sprig.position.set(0, .02, .42);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(.008, .008, .26, 5), stemM); stem.rotation.z = Math.PI / 2; sprig.add(stem);
    for (const [lx, ry] of [[-.1, .5], [.02, -.6], [.12, .4]]) { const lf = new THREE.Mesh(new THREE.SphereGeometry(.05, 8, 6), oliveM); lf.scale.set(1.9, .18, .7); lf.position.set(lx, 0, .03 * Math.sign(ry)); lf.rotation.y = ry; sprig.add(lf); }
    doves[0].d.add(sprig); }
  const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3();
  return {
    indoor: [{ name: 'el arca', msg: '⏸ En el arca el tiempo se detiene', rects: [[x - L / 2, x + L / 2, doorZ, z + Wd / 2], [x - doorW / 2 - 1, x + doorW / 2 + 1, doorZ - leafLen - 1, doorZ]], minY: doorY - 1.5 }],
    zones: [{ id: 'arca-noe', name: 'El arca de Noé', minX: x - L / 2 - 6, maxX: x + L / 2 + 6, minZ: rampZ0 - 10, maxZ: doorZ, pri: 3,
      text: 'Noé construyó el arca como Dios le mandó y se salvó del diluvio con su familia y los animales.',
      ref: 'Génesis 6:14-22; 7:1-16; 9:12-16' },
      { id: 'arca-dentro', name: 'Dentro del arca', minX: x - L / 2, maxX: x + L / 2, minZ: doorZ + .5, maxZ: z + Wd / 2, pri: 4,
        text: 'En el arca de tres pisos se salvaron ocho personas: Noé y su familia.',
        ref: 'Génesis 6:14-16, 21-22; 7:13; 1 Pedro 3:20' }, altarFx.zone],
    noahSpot: [x + 6, rampZ0 - 2], rainbow,
    // pasillo de la rampa y la puerta: ahí los animales de la fila no empujan al jugador (si no, no se podía salir)
    passage: { minX: x - doorW / 2 - 1.5, maxX: x + doorW / 2 + 1.5, minZ: rampZ0 - 3, maxZ: doorZ + 10 },
    exitPos: [x - 7, rampZ0 - 1], lodItems: animals.map(o => o.a).concat(doves.map(d => d.d)), insideItems: inside, doorPos: [x, doorZ],
    update(t, dt) {
      for (const o of animals) {
        if (o.skip) continue;
        o.d += dt * 1.6;
        at(o.d, tmp); at(o.d + .5, tmp2);
        const dir = tmp2.clone().sub(tmp); dir.y = 0;
        const offset = new THREE.Vector3(-dir.z, 0, dir.x).normalize().multiplyScalar(o.side * (o.small ? .8 : 1.4));
        o.a.position.copy(tmp).add(offset);
        if (dir.lengthSq() > 1e-6) o.a.rotation.y = Math.atan2(dir.x, dir.z);
        const dd = ((o.d % total) + total) % total;
        o.a.userData.inPath = dd < total - 3.2; o.a.visible = o.a.userData.inPath && !o.a.userData.far;
        o.a.userData.legs.forEach((l, i) => { const ph = t * (o.small ? 11 : 5.5) + (i === 0 || i === 3 ? 0 : Math.PI); l.rotation.x = Math.sin(ph) * .4; if (l.userData.knee) l.userData.knee.rotation.x = (l.userData.hind ? -1 : 1) * Math.max(0, Math.cos(ph)) * .6; });
      }
      for (const d of doves) {
        const a = t * d.sp + Math.floor(d.k / 2) * 1.05 + (d.k % 2) * .08;
        d.d.position.set(x + Math.cos(a) * d.r * 1.6, d.h + Math.sin(a * 2) * 2 + (d.k % 2) * .6, z + Math.sin(a) * d.r);
        d.d.rotation.y = -a; const f = Math.sin(t * (d.r > 25 ? 9 : 14) + d.k) * .6; d.wl.rotation.z = f; d.wr.rotation.z = -f;
      }
      // fuego del altar que titila y humo que sube despacio y se deshace (Génesis 8:20-21)
      for (const fl of altarFx.flames) { const s = .8 + Math.sin(t * 9 + fl.k * 1.7) * .14 + Math.sin(t * 15.3 + fl.k) * .08;
        fl.m.scale.set(1 - (s - .8) * .5, s, 1 - (s - .8) * .5); fl.m.position.y = fl.y + (s - .8) * .2; fl.m.rotation.y = t * .6 + fl.k; }
      altarFx.glow.material.opacity = .28 + Math.sin(t * 11) * .05 + Math.sin(t * 6.7) * .04;
      for (const p of altarFx.puffs) { const u = (t * .12 + p.k) % 1;
        p.s.position.set(Math.sin(u * 5 + p.k * 9) * .3 + u * .8, 2.2 + u * 6, Math.cos(u * 4 + p.k * 7) * .3);
        const sc = .5 + u * 2.2; p.s.scale.set(sc, sc, 1); p.s.material.opacity = .4 * Math.sin(u * Math.PI); }
    },
  };
}

/* ---------------- DAVID Y GOLIAT ---------------- */
export async function buildValley({ group, addBox, blockers, x, z, rnd }) {
  const bronze = std({ color: 0xb87333, metalness: .85, roughness: .35 });
  const iron = std({ color: 0x55585e, metalness: .8, roughness: .4 });
  const wood = std({ color: 0x6b4a2a, roughness: .8 });
  const V = new THREE.Group(); group.add(V);
  // Arroyo con piedras lisas (1 Samuel 17:40)
  const brook = new THREE.Mesh(new THREE.PlaneGeometry(3, 46), std({ color: 0x4f9ac4, metalness: .6, roughness: .1 })); brook.rotation.x = -Math.PI / 2; brook.position.set(x, .12, z); V.add(brook);
  for (let i = 0; i < 40; i++) { const st = new THREE.Mesh(new THREE.SphereGeometry(.12 + rnd() * .18, 8, 6), std({ color: 0x9a948a, roughness: .9 })); st.position.set(x + (rnd() - .5) * 4, .05, z + (rnd() - .5) * 44); st.scale.y = .5; V.add(st); }
  // GOLIAT: seis codos y un palmo (≈ 2,9 m), casco de bronce, cota de malla, lanza y escudero (1 Samuel 17:4-7)
  const gx = x + 9, gz = z;
  const gol = createHuman({ detail: .6, outfit: 'robe', robe: 0x8a6a3a, mantle: 0x5a2a1a, sash: 0x3a2a1a, beard: { color: 0x2a1a10, len: .1 }, hairColor: 0x1a100a, hair: 'long', skin: 0xa06a48, eye: 0x2a1a10, age: 1 });
  gol.arms[1].shoulder.rotation.set(-.35, 0, .2); gol.arms[1].elbow.rotation.x = -.6;
  gol.arms[0].shoulder.rotation.set(-.4, 0, -.25); gol.arms[0].elbow.rotation.x = -1.2;
  const helm = new THREE.Mesh(new THREE.SphereGeometry(.125, 20, 12, 0, Math.PI * 2, 0, Math.PI * .55), bronze); helm.position.set(0, .04, -.005); helm.scale.set(.98, 1.1, 1.08); gol.head.add(helm);
  const crest = new THREE.Mesh(new THREE.BoxGeometry(.02, .1, .2), std({ color: 0x9a1a1a })); crest.position.set(0, .17, -.02); gol.head.add(crest);
  const mail = new THREE.Mesh(new THREE.CylinderGeometry(.23, .27, .62, 24), std({ map: tex(64, 64, (g) => { g.fillStyle = '#9a6a2a'; g.fillRect(0, 0, 64, 64); for (let y = 0; y < 64; y += 8) for (let x2 = (y / 8 % 2) * 4; x2 < 64; x2 += 8) { g.fillStyle = '#d0954a'; g.beginPath(); g.arc(x2 + 4, y + 4, 4, 0, Math.PI); g.fill(); } }, [6, 4]), metalness: .7, roughness: .4 }));
  mail.position.y = 1.18; mail.scale.z = .78; gol.root.add(mail);
  for (const s of [-1, 1]) { const gr = new THREE.Mesh(new THREE.CylinderGeometry(.06, .05, .38, 12), bronze); gr.position.set(s * .09, .3, .06); gol.root.add(gr); } // grebas de bronce
  const spear = new THREE.Group();
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(.04, .05, 3.2, 10), wood); shaft.position.y = 1.6; spear.add(shaft);
  const tip = new THREE.Mesh(new THREE.ConeGeometry(.07, .45, 8), iron); tip.position.y = 3.4; spear.add(tip);
  spear.position.set(.34, 0, .25); gol.root.add(spear);
  const sword = new THREE.Mesh(new THREE.BoxGeometry(.05, .7, .02), iron); sword.position.set(-.25, .85, .05); sword.rotation.z = .2; gol.root.add(sword);
  const golBaked = bakeStatic(gol.root); golBaked.scale.setScalar(1.66); golBaked.position.set(gx, 0, gz); golBaked.rotation.y = -Math.PI / 2; V.add(golBaked);
  addBox(gx - .7, gx + .7, gz - .7, gz + .7, 3);
  // Escudero con un gran escudo (1 Samuel 17:7)
  const shield = (r) => { const s = new THREE.Mesh(new THREE.CylinderGeometry(r, r, .06, 24), bronze); s.rotation.x = Math.PI / 2; return s; };
  const makeSoldier = (opt = {}) => {
    const h = createHuman({ detail: .55, outfit: 'robe', robe: opt.robe ?? 0xb8a070, mantle: 0x6a2a1a, sash: 0x2a1a10, beard: { len: .04 }, hairColor: 0x1a120a, skin: [0xa8714f, 0x9a6444, 0xb98260][(rnd() * 3) | 0] });
    h.arms[1].shoulder.rotation.set(-.3, 0, .2); h.arms[1].elbow.rotation.x = -.7;
    h.arms[0].shoulder.rotation.set(-.6, 0, -.2); h.arms[0].elbow.rotation.x = -1.1;
    // casco filisteo con penacho
    const band = new THREE.Mesh(new THREE.CylinderGeometry(.11, .115, .05, 18), bronze); band.position.y = .07; h.head.add(band);
    for (let i = 0; i < 12; i++) { const f = new THREE.Mesh(new THREE.BoxGeometry(.015, .12, .015), std({ color: 0xe8dcc0 })); const a = i / 12 * Math.PI * 2; f.position.set(Math.cos(a) * .1, .15, Math.sin(a) * .1); h.head.add(f); }
    const sp = new THREE.Mesh(new THREE.CylinderGeometry(.02, .025, 2.2, 6), wood); sp.position.set(.34, 1.1, .2); h.root.add(sp);
    const sh = shield(opt.big ? .55 : .32); sh.position.set(-.3, 1.0, .3); if (opt.big) sh.scale.set(1, 1, 1); h.root.add(sh);
    return bakeStatic(h.root);
  };
  const placeOne = (bk, px, pz) => { bk.position.set(px, 0, pz); bk.rotation.y = -Math.PI / 2; V.add(bk); addBox(px - .4, px + .4, pz - .4, pz + .4, 1.8); };
  placeOne(makeSoldier({ big: true }), gx - 1.6, gz + 1.8);   // el escudero
  // Ejército filisteo en formación (1 Samuel 17:1-3): una sola malla instanciada para que sea liviano
  const ranks = [];
  for (let row = 0; row < 4; row++) for (let i = 0; i < 9; i++) ranks.push([gx + 6 + row * 2.1 + (i % 2) * .3, gz - 12 + i * 3 + (row % 2) * 1.5, row]);
  // soldado sencillo (pocas caras) para el ejército del fondo
  const tpl = (() => {
    const g = new THREE.Group(); const skinM = std({ color: 0xa8714f, roughness: .6 }), robeM = std({ color: 0xa89060, roughness: .95 }), red = std({ color: 0x7a2a1a, roughness: .9 }), feather = std({ color: 0xe8dcc0 });
    const add = (geo, mat, x, y, z, rx = 0, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, 0, rz); g.add(m); return m; };
    add(new THREE.CylinderGeometry(.17, .27, 1.3, 10), robeM, 0, .68, 0);
    add(new THREE.CylinderGeometry(.19, .17, .35, 10), red, 0, 1.38, 0);
    add(new THREE.CylinderGeometry(.05, .06, .12, 8), skinM, 0, 1.58, 0);
    add(new THREE.SphereGeometry(.11, 10, 8), skinM, 0, 1.7, .01);
    add(new THREE.SphereGeometry(.085, 8, 6, 0, Math.PI * 2, Math.PI * .5, Math.PI * .5), std({ color: 0x2a1a10 }), 0, 1.65, .03);
    add(new THREE.CylinderGeometry(.115, .115, .05, 12), bronze, 0, 1.78, 0);
    add(new THREE.CylinderGeometry(.12, .1, .13, 12, 1, true), feather, 0, 1.87, 0);
    for (const sx of [-1, 1]) { add(new THREE.CylinderGeometry(.045, .04, .55, 6), robeM, sx * .22, 1.2, .08, -.5, sx * .15); add(new THREE.SphereGeometry(.04, 6, 4), skinM, sx * .24, .98, .22); }
    add(new THREE.CylinderGeometry(.02, .025, 2.2, 5), wood, .3, 1.1, .2);
    add(new THREE.ConeGeometry(.04, .2, 5), iron, .3, 2.25, .2);
    add(new THREE.CylinderGeometry(.32, .32, .05, 14), bronze, -.27, 1.0, .3, Math.PI / 2);
    g.traverse(m => { if (m.isMesh) { m.castShadow = true; } });
    return bakeStatic(g);
  })();
  const o = new THREE.Object3D();
  tpl.children.forEach(m => {
    const im = new THREE.InstancedMesh(m.geometry, m.material, ranks.length);
    ranks.forEach(([px, pz, row], k) => { o.position.set(px, Math.max(0, (row - 1) * .35), pz); o.rotation.set(0, -Math.PI / 2 + (Math.sin(k * 7.3) * .15), 0); o.scale.setScalar(.96 + (k % 5) * .02); o.updateMatrix(); im.setMatrixAt(k, o.matrix); });
    im.castShadow = true; im.receiveShadow = true; V.add(im);
  });
  ranks.forEach(([px, pz]) => addBox(px - .35, px + .35, pz - .35, pz + .35, 1.8));
  // Nombre de Goliat
  const gl = nameSprite('GOLIAT', 'Gigante de Gat · filisteo'); gl.position.set(gx, 3.55, gz); gl.scale.set(2.2, .55, 1); V.add(gl);
  const fl = nameSprite('Los filisteos', 'Ejército enemigo'); fl.position.set(gx + 9, 3.2, gz); fl.scale.set(2.2, .55, 1); V.add(fl);
  const hill = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), std({ color: 0x7a8a4a, roughness: 1 })); hill.scale.set(16, 3, 30); hill.position.set(gx + 30, -.5, gz); V.add(hill);
  // Tiendas filisteas
  for (let i = 0; i < 5; i++) { const tnt = new THREE.Mesh(new THREE.ConeGeometry(1.8, 2.6, 6), std({ color: 0x8a3a2a, roughness: 1 })); tnt.position.set(gx + 19, 1.3, gz - 12 + i * 6); tnt.castShadow = true; V.add(tnt); addBox(gx + 17.5, gx + 20.5, gz - 13.5 + i * 6, gz - 10.5 + i * 6, 2.6); }

  // DAVID con su honda girando (animado)
  const dv = createHuman({ detail: .85, outfit: 'robe', robe: 0xd8c6a0, mantle: 0x8a5a2a, sash: 0x6a3a1a, hairColor: 0x8a4a22, hair: 'short', skin: 0xc68e6a, eye: 0x5a3a1a });
  dv.root.scale.setScalar(.95);
  const bag = new THREE.Mesh(new THREE.SphereGeometry(.09, 10, 8), std({ color: 0x7a5a3a })); bag.position.set(-.2, .95, .06); bag.scale.set(1, 1.2, .7); dv.root.add(bag); // bolsa de pastor
  const staff = new THREE.Mesh(new THREE.CylinderGeometry(.018, .022, 1.6, 8), wood); staff.position.set(-.3, .8, .1); staff.rotation.z = .08; dv.root.add(staff);
  const dx = x - 9, dz = z;
  dv.root.position.set(dx, 0, dz); dv.root.rotation.y = Math.PI / 2; V.add(dv.root);
  addBox(dx - .4, dx + .4, dz - .4, dz + .4, 1.8);
  dv.arms[1].shoulder.rotation.set(-2.9, 0, .25); dv.arms[1].elbow.rotation.x = -.25;
  dv.arms[0].shoulder.rotation.set(.25, 0, -.12); dv.arms[0].elbow.rotation.x = -.5;
  const stone = new THREE.Mesh(new THREE.SphereGeometry(.05, 10, 8), std({ color: 0x8a8478 })); V.add(stone);
  const pouch = new THREE.Mesh(new THREE.SphereGeometry(.06, 8, 6), std({ color: 0x5a3a1e })); pouch.scale.y = .5; V.add(pouch);
  const ropeGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]);
  const rope = new THREE.Line(ropeGeo, new THREE.LineBasicMaterial({ color: 0x3a2a1a })); V.add(rope);
  const hp = new THREE.Vector3(), sp = new THREE.Vector3();
  // La armadura de Saúl que David se quitó: «No puedo caminar con esto, porque no tengo experiencia» (1 Samuel 17:38-39)
  {
    const ar = new THREE.Group();
    const helmS = new THREE.Mesh(new THREE.SphereGeometry(.15, 16, 10, 0, Math.PI * 2, 0, Math.PI * .55), bronze);
    helmS.position.set(.32, .02, -.18); helmS.rotation.set(.35, .6, .5); ar.add(helmS); // casco de bronce volcado de lado
    const plume = new THREE.Mesh(new THREE.BoxGeometry(.025, .08, .22), std({ color: 0x9a1a1a, roughness: .9 })); plume.position.set(.4, .12, -.16); plume.rotation.set(.35, .6, .5); ar.add(plume);
    const mailM = std({ map: tex(64, 64, (g) => { g.fillStyle = '#5a5d62'; g.fillRect(0, 0, 64, 64); for (let y = 0; y < 64; y += 8) for (let x2 = (y / 8 % 2) * 4; x2 < 64; x2 += 8) { g.fillStyle = '#a9adb4'; g.beginPath(); g.arc(x2 + 4, y + 4, 3.5, 0, Math.PI); g.fill(); } }, [3, 2]), metalness: .45, roughness: .6 });
    const coat = new THREE.Mesh(new THREE.BoxGeometry(.62, .09, .48), mailM); coat.position.set(-.12, .045, .05); coat.rotation.y = .25; ar.add(coat); // cota de malla doblada
    const fold = new THREE.Mesh(new THREE.BoxGeometry(.5, .07, .3), mailM); fold.position.set(-.1, .12, .02); fold.rotation.y = .1; ar.add(fold);
    const blade = new THREE.Mesh(new THREE.BoxGeometry(.75, .015, .055), iron); blade.position.set(.12, .02, .38); blade.rotation.y = -.35; ar.add(blade); // espada de Saúl
    const guard = new THREE.Mesh(new THREE.BoxGeometry(.04, .03, .2), bronze); guard.position.set(-.24, .03, .51); guard.rotation.y = -.35; ar.add(guard);
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(.018, .018, .16, 8), wood); grip.rotation.set(0, -.35, Math.PI / 2); grip.position.set(-.34, .03, .55); ar.add(grip);
    ar.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
    const arB = bakeStatic(ar); arB.position.set(dx - 2.2, 0, dz + 1.3); V.add(arB);
    addBox(dx - 2.75, dx - 1.65, dz + .8, dz + 1.9, .35);
  }
  // terebintos (encinas) del valle de Ela, que le dan su nombre: «acamparon en el valle de Ela» (1 Samuel 17:2).
  // Tronco corto y torcido con copa ancha y achatada; piezas fijas en un solo grupo horneado, lejos del arroyo, de David y de las monedas
  {
    const tg = new THREE.Group();
    const barkM = std({ color: 0x5b4632, roughness: 1 }), leafM = std({ color: 0x4f6a34, roughness: .95 }), leafM2 = std({ color: 0x5d7a3c, roughness: .95 });
    const trunkG = new THREE.CylinderGeometry(.22, .36, 2.2, 9), limbG = new THREE.CylinderGeometry(.1, .16, 1.6, 7), crownG = new THREE.IcosahedronGeometry(1, 1);
    for (const [tx, tz, s, ry] of [[x - 5, z - 17, 1, .4], [x - 6, z + 18, 1.15, 2.1], [x + 4.5, z + 15, .9, 4]]) {
      const t = new THREE.Group(); t.position.set(tx, 0, tz); t.rotation.y = ry; t.scale.setScalar(s); tg.add(t);
      const tr = new THREE.Mesh(trunkG, barkM); tr.position.y = 1.1; tr.rotation.z = .08; t.add(tr);
      for (const [a, tilt] of [[0, .6], [2.2, .55], [4.2, .7]]) { const l = new THREE.Mesh(limbG, barkM); l.position.set(Math.cos(a) * .35, 2.5, Math.sin(a) * .35); l.rotation.set(Math.sin(a) * tilt, 0, -Math.cos(a) * tilt); t.add(l); }
      for (const [cx, cy, cz, cs, m] of [[0, 3.5, 0, 1.9, leafM], [1.3, 3.2, .4, 1.3, leafM2], [-1.2, 3.25, -.3, 1.35, leafM2], [.2, 3.3, -1.25, 1.2, leafM], [-.3, 3.15, 1.2, 1.25, leafM]]) {
        const c = new THREE.Mesh(crownG, m); c.position.set(cx, cy, cz); c.scale.set(cs, cs * .62, cs); t.add(c);
      }
      addBox(tx - .4 * s, tx + .4 * s, tz - .4 * s, tz + .4 * s, 2.2 * s);
    }
    tg.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
    V.add(bakeStatic(tg));
  }
  V.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
  {
    const arm = dv.arms[1].shoulder;
    const bakedDv = bakeStatic(dv.root, [arm]);
    const armSet = new Set(); arm.traverse(o => armSet.add(o));
    dv.root.traverse(o => { if (o.isMesh && !armSet.has(o)) o.visible = false; });
    dv.root.add(bakedDv);
  }
  blockers.push(hill);

  return {
    zones: [
      { id: 'goliat', name: 'David y Goliat', minX: x - 16, maxX: x + 24, minZ: z - 22, maxZ: z + 22, pri: 3,
        text: 'En el valle de Ela, el joven David venció al gigante Goliat en el nombre del SEÑOR.',
        ref: '1 Samuel 17:4-7, 40-50' },
    ],
    davidSpot: [dx, dz], davidNPC: dv, goliathPos: [gx, gz], group: V,
    update(t, dt) {
      // honda girando sobre la cabeza
      dv.arms[1].shoulder.rotation.y = Math.sin(t * 9) * .25;
      dv.root.updateMatrixWorld(true);
      dv.arms[1].hand.getWorldPosition(hp);
      const a = t * 9;
      sp.set(hp.x + Math.cos(a) * .7, hp.y + .12, hp.z + Math.sin(a) * .7);
      stone.position.copy(sp); pouch.position.copy(sp);
      const pos = rope.geometry.attributes.position; pos.setXYZ(0, hp.x, hp.y, hp.z); pos.setXYZ(1, sp.x, sp.y, sp.z); pos.needsUpdate = true;
      dv.head.rotation.y = Math.sin(t * .8) * .08;
      // Goliat respira hondo y mira despacio de un lado a otro las filas de Israel, desafiándolas (1 Samuel 17:8-10)
      golBaked.scale.y = 1.66 * (1 + Math.sin(t * 1.5) * .006);
      golBaked.rotation.y = -Math.PI / 2 + Math.sin(t * .45) * .07;
    },
  };
}

/* ---------------- EL RÍO JORDÁN: Juan el Bautista bautizando (Mateo 3:1-6; Marcos 1:4-5) ---------------- */
function bubbleSprite(text) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 128; const g = c.getContext('2d');
  g.fillStyle = 'rgba(255,255,255,.93)'; g.beginPath(); g.roundRect(12, 10, 488, 92, 40); g.fill();
  g.beginPath(); g.moveTo(236, 100); g.lineTo(256, 124); g.lineTo(276, 100); g.fill();
  g.fillStyle = '#7a4a00'; g.textAlign = 'center'; g.font = '800 48px system-ui, sans-serif'; g.fillText(text, 256, 74);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, opacity: 0 }));
  s.scale.set(4.2, 1.05, 1); s.renderOrder = 20; return s;
}

export async function buildJordan({ group, addBox, x, z0, z1, rnd }) {
  const J = new THREE.Group(); group.add(J);
  const HW = 4.2, len = z1 - z0, zc = (z0 + z1) / 2;
  const mx = zz => x + Math.sin((zz - z0) * .055) * 2.2;           // el río serpentea un poco
  // agua: una cinta que sigue el cauce
  const segs = Math.ceil(len / 2), pos = [], idx = [];
  for (let i = 0; i <= segs; i++) { const zz = z0 + len * i / segs, cx = mx(zz); pos.push(cx - HW, 0, zz, cx + HW, 0, zz); if (i) { const a = (i - 1) * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } }
  const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); wg.setIndex(idx); wg.computeVertexNormals();
  const waterM = new THREE.MeshStandardMaterial({ color: 0x3f8fa8, roughness: .12, metalness: .25, transparent: true, opacity: .9, emissive: 0x0a2a3a, emissiveIntensity: .3 });
  const water = new THREE.Mesh(wg, waterM); water.position.y = .16; water.receiveShadow = true; J.add(water);
  // orillas de arena y juncos (Mateo 11:7)
  const bankM = new THREE.MeshStandardMaterial({ color: 0xbfa77a, roughness: 1 }), reedM = new THREE.MeshStandardMaterial({ color: 0x6a8a3a, roughness: .9 });
  for (const sd of [-1, 1]) {
    const bp = []; for (let i = 0; i <= segs; i++) { const zz = z0 + len * i / segs, cx = mx(zz) + sd * HW; bp.push(cx, 0, zz, cx + sd * 1.6, 0, zz); }
    const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(bp, 3)); bg.setIndex(idx); bg.computeVertexNormals();
    const bank = new THREE.Mesh(bg, bankM); bank.position.y = .1; bank.material.side = THREE.DoubleSide; bank.receiveShadow = true; J.add(bank);
  }
  const reedG = new THREE.CylinderGeometry(.025, .035, 1.6, 4); reedG.translate(0, .8, 0);
  const reeds = new THREE.InstancedMesh(reedG, reedM, 260), o3 = new THREE.Object3D(); let nr = 0;
  for (let i = 0; i < 52; i++) {
    const zz = z0 + 4 + rnd() * (len - 8); if (Math.abs(zz - zc) < 9 || zz < z0 + 16) continue; const sd = rnd() < .5 ? -1 : 1, bx = mx(zz) + sd * (HW + .3 + rnd() * .9);
    for (let k = 0; k < 5 && nr < 260; k++) { o3.position.set(bx + (rnd() - .5) * .6, 0, zz + (rnd() - .5) * .6); o3.rotation.set((rnd() - .5) * .3, 0, (rnd() - .5) * .3); o3.scale.setScalar(.7 + rnd() * .6); o3.updateMatrix(); reeds.setMatrixAt(nr++, o3.matrix); }
  }
  reeds.count = nr; J.add(reeds);
  // no se puede caminar por el agua honda; solo se cruza por el vado de piedras (Josué 2:7)
  const fordZ = z0 + 9;
  for (let zz = z0; zz < z1; zz += 2) { if (Math.abs(zz + 1 - fordZ) < 3) continue; const cx = mx(zz + 1); addBox(cx - HW + .4, cx + HW - .4, zz, zz + 2, 1.2); }
  const stoneM = new THREE.MeshStandardMaterial({ color: 0x9a948a, roughness: .95 });
  for (let k = 0; k < 6; k++) { const st = new THREE.Mesh(new THREE.CylinderGeometry(.55, .65, .3, 9), stoneM); st.position.set(mx(fordZ) - HW + .9 + k * 1.3, .2, fordZ + (k % 2 ? .4 : -.4)); st.receiveShadow = st.castShadow = true; J.add(st); }
  // las doce piedras que Israel sacó del Jordán y levantó como memorial (Josué 4:20-22): 7 abajo, 4 en medio y 1 arriba
  {
    const mzc = fordZ + 5, mxc = mx(mzc) - HW - 4.2, rockG = new THREE.DodecahedronGeometry(.36, 0);
    const rockM = new THREE.MeshStandardMaterial({ color: 0x8e877b, roughness: 1, flatShading: true });
    const put = (px, py, pz, s) => { const m = new THREE.Mesh(rockG, rockM); m.position.set(px, py, pz); m.scale.set(s, s * .8, s); m.rotation.set(rnd() * 3, rnd() * 3, rnd() * 3); J.add(m); };
    for (let k = 0; k < 7; k++) { const a = k / 7 * Math.PI * 2; put(mxc + Math.cos(a) * .62, .26, mzc + Math.sin(a) * .62, 1.05); }
    for (let k = 0; k < 4; k++) { const a = k / 4 * Math.PI * 2 + .4; put(mxc + Math.cos(a) * .3, .7, mzc + Math.sin(a) * .3, .9); }
    put(mxc, 1.08, mzc, .8);
    addBox(mxc - .95, mxc + .95, mzc - .95, mzc + .95, 1.3); addBox(mxc + 1.3, mxc + 1.5, mzc + .5, mzc + 1.3, 1.3);
    // tablilla de madera con la cita
    const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d');
    g.fillStyle = '#7a5a36'; g.fillRect(0, 0, 256, 128); g.strokeStyle = '#4a3220'; g.lineWidth = 8; g.strokeRect(4, 4, 248, 120);
    g.fillStyle = '#fff3d6'; g.textAlign = 'center'; g.font = '800 30px system-ui, sans-serif'; g.fillText('Doce piedras', 128, 56); g.font = '600 24px system-ui, sans-serif'; g.fillText('Josué 4:20-22', 128, 94);
    const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace;
    const woodM = new THREE.MeshStandardMaterial({ color: 0x5a3e24, roughness: .9 });
    const post = new THREE.Mesh(new THREE.BoxGeometry(.08, 1.1, .08), woodM); post.position.set(mxc + 1.4, .55, mzc + .9); J.add(post);
    const board = new THREE.Mesh(new THREE.BoxGeometry(.7, .35, .04), [woodM, woodM, woodM, woodM, new THREE.MeshStandardMaterial({ map: tx, roughness: .9 }), woodM]);
    board.position.set(mxc + 1.43, 1.1, mzc + .9); board.rotation.y = Math.PI / 2; J.add(board);
  }

  // Juan el Bautista: vestido de pelo de camello y un cinto de cuero (Mateo 3:4), metido en el río
  const cx0 = mx(zc), wy = -.82;                                   // el agua le llega a la cintura
  // «su comida era langostas y miel silvestre» (Mateo 3:4): en la orilla occidental, una vasija de barro con miel,
  // un trozo de panal sobre una piedra plana y unas langostas secas en una hoja; dos abejas revolotean (sin luces nuevas)
  const bees = [];
  {
    const fx = cx0 - HW - 2.5, fz = zc + 2.2, gy = .06;
    const clayM = new THREE.MeshStandardMaterial({ color: 0xa0603a, roughness: .9 });
    const pts = [[0, 0], [.13, 0], [.19, .1], [.2, .2], [.15, .32], [.1, .36], [.12, .4]].map(([a, b]) => new THREE.Vector2(a, b));
    const pot = new THREE.Mesh(new THREE.LatheGeometry(pts, 14), clayM); pot.position.set(fx, gy, fz); J.add(pot);
    const honeyM = new THREE.MeshStandardMaterial({ color: 0xd99a1e, roughness: .2, metalness: .1, emissive: 0x4a2a00, emissiveIntensity: .35 });
    const hs = new THREE.Mesh(new THREE.CircleGeometry(.095, 14).rotateX(-Math.PI / 2), honeyM); hs.position.set(fx, gy + .35, fz); J.add(hs);
    // piedra plana con el panal (celdas hexagonales dibujadas en una textura pequeña)
    const st = new THREE.Mesh(new THREE.CylinderGeometry(.34, .4, .12, 9), new THREE.MeshStandardMaterial({ color: 0x8e877b, roughness: 1, flatShading: true }));
    st.position.set(fx + .6, gy + .06, fz - .15); J.add(st);
    const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
    g.fillStyle = '#c9861a'; g.fillRect(0, 0, 64, 64); g.strokeStyle = '#f2c45a'; g.lineWidth = 2;
    for (let row = 0; row < 6; row++) for (let col = 0; col < 6; col++) {
      const hx = col * 12 + (row % 2) * 6 + 4, hy = row * 10.5 + 5; g.beginPath();
      for (let i = 0; i < 6; i++) { const a = Math.PI / 6 + i * Math.PI / 3; g[i ? 'lineTo' : 'moveTo'](hx + Math.cos(a) * 6, hy + Math.sin(a) * 6); }
      g.closePath(); g.stroke();
    }
    const ct = new THREE.CanvasTexture(c); ct.colorSpace = THREE.SRGBColorSpace;
    const combSide = new THREE.MeshStandardMaterial({ color: 0xb87818, roughness: .4 }), combTop = new THREE.MeshStandardMaterial({ map: ct, roughness: .3, emissive: 0x3a2000, emissiveIntensity: .3 });
    const comb = new THREE.Mesh(new THREE.BoxGeometry(.32, .06, .22), [combSide, combSide, combTop, combSide, combSide, combSide]);
    comb.position.set(fx + .6, gy + .12 + .03, fz - .15); comb.rotation.y = .35; J.add(comb);
    // hoja ancha con tres langostas secas
    const leaf = new THREE.Mesh(new THREE.CircleGeometry(.2, 10).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x6f8a3a, roughness: .9, side: THREE.DoubleSide }));
    leaf.scale.set(1, 1, .55); leaf.position.set(fx + .25, gy + .012, fz + .45); J.add(leaf);
    const locG = new THREE.CapsuleGeometry(.018, .09, 3, 6).rotateZ(Math.PI / 2), locM = new THREE.MeshStandardMaterial({ color: 0x7a5a2a, roughness: .8 });
    for (let k = 0; k < 3; k++) { const l = new THREE.Mesh(locG, locM); l.position.set(fx + .17 + k * .08, gy + .035, fz + .42 + (k % 2 ? .05 : -.04)); l.rotation.y = .3 - k * .25; J.add(l); }
    addBox(fx - .22, fx + .22, fz - .22, fz + .22, .4); addBox(fx + .22, fx + 1, fz - .55, fz + .25, .18);
    // dos abejas que revolotean sobre la miel
    const beeBodyG = new THREE.SphereGeometry(.022, 6, 5); beeBodyG.scale(1, 1, 1.5);
    const beeM = new THREE.MeshStandardMaterial({ color: 0xe0a81c, roughness: .6 }), wingM = new THREE.MeshBasicMaterial({ color: 0xeef6ff, transparent: true, opacity: .45, depthWrite: false, side: THREE.DoubleSide });
    const stripeM = new THREE.MeshStandardMaterial({ color: 0x1a140c, roughness: .8 }), stripeG = new THREE.TorusGeometry(.021, .006, 4, 10);
    const wingG = new THREE.PlaneGeometry(.04, .02); wingG.translate(.02, 0, 0); wingG.rotateX(-Math.PI / 2);
    for (let k = 0; k < 2; k++) {
      const b = new THREE.Group(); b.add(new THREE.Mesh(beeBodyG, beeM));
      const s = new THREE.Mesh(stripeG, stripeM); s.position.z = -.01; b.add(s);
      const ws = [-1, 1].map(sd => { const w = new THREE.Mesh(wingG, wingM); w.scale.x = sd; w.position.y = .018; b.add(w); return [w, sd]; });
      b.traverse(o => { o.raycast = () => {}; }); J.add(b);
      bees.push({ b, ws, cx: k ? fx + .6 : fx, cz: k ? fz - .15 : fz, cy: gy + (k ? .35 : .55), ph: k * 2.1 });
    }
  }
  const updBees = t => {
    for (const e of bees) {
      const a = t * 1.7 + e.ph, r = .22 + Math.sin(t * .9 + e.ph) * .08;
      const x = e.cx + Math.cos(a) * r, z = e.cz + Math.sin(a * 1.3) * r;
      e.b.rotation.y = Math.atan2(x - e.b.position.x, z - e.b.position.z) || 0;
      e.b.position.set(x, e.cy + Math.sin(t * 3.1 + e.ph) * .06, z);
      for (const [w, sd] of e.ws) w.rotation.z = sd * Math.sin(t * 70 + e.ph) * .6;
    }
  };
  const john = createHuman({ detail: .6, outfit: 'robe', robe: 0x9a7a4a, mantle: 0x7a5a32, sash: 0x3a2412, hair: 'long', hairColor: 0x2a1c12, beard: { color: 0x2a1c12, len: .13 }, skin: 0xa8714f });
  john.root.position.set(cx0 + .55, wy, zc); john.root.rotation.y = -Math.PI / 2; J.add(john.root);
  // cartel con su nombre sobre la cabeza, para identificarlo (en todos los niveles)
  const johnTag = nameSprite('Juan el Bautista', 'Profeta'); johnTag.scale.set(2.4, .6, 1); johnTag.position.set(cx0 + .55, 1.6, zc); johnTag.renderOrder = 15; J.add(johnTag);
  // la persona que está siendo bautizada
  const conv = createHuman({ detail: .55, outfit: 'robe', robe: 0xe6dcc6, mantle: null, sash: 0x6a4a2a, hair: 'short', hairColor: 0x1a100a, beard: { color: 0x1a100a, len: .05 }, skin: 0xc68e6a });
  conv.root.position.set(cx0 - .45, wy, zc); conv.root.rotation.y = Math.PI / 2; J.add(conv.root);
  // los que esperan en el agua y en la orilla, confesando sus pecados (Mateo 3:6)
  const SK = [0xc68e6a, 0xa8714f, 0xb98260, 0x9a6444], ROB = [0xd8c9a8, 0x8a5a3a, 0x5a6a8a, 0xa85a4a, 0x6a7a4a, 0xcbb994];
  const still = (look, px, py, pz, ry, pose) => {
    const h = createHuman({ detail: .45, outfit: 'robe', sash: 0x5a3a1e, ...look });
    if (pose === 'pray') for (const a of h.arms) { a.shoulder.rotation.x = -1.1; a.shoulder.rotation.z = a === h.arms[0] ? .35 : -.35; a.elbow.rotation.x = -1.2; }
    const b = bakeStatic(h.root); b.position.set(px, py, pz); b.rotation.y = ry; J.add(b); return b;
  };
  for (let k = 0; k < 2; k++) { await pace(); still({ gender: k ? 'f' : 'm', robe: ROB[k], mantle: null, hair: k ? 'cloth' : 'short', skin: SK[k], beard: k ? null : { len: .06 } }, cx0 - .2 + k * .2, wy, zc + 1.9 + k * 1.6, Math.PI, 'pray'); }
  const eastX = mx(zc) + HW + 2.2;
  for (let k = 0; k < 5; k++) { await pace();
    const f = k % 2 === 1, px = eastX + (k % 2) * .7, pz = zc + 4.5 + k * 1.3;
    still({ gender: f ? 'f' : 'm', robe: ROB[(k + 2) % 6], mantle: k % 3 ? 0x5a4a3a : null, hair: f ? 'cloth' : 'short', skin: SK[(k + 1) % 4], beard: f ? null : { len: .07 } }, px, 0, pz, -Math.PI / 2 - .3, k % 2 ? 'pray' : null);
    addBox(px - .3, px + .3, pz - .3, pz + .3, 1.8);
  }
  // los hombres que alaban: al acercarte dicen "¡Santo, Santo, Santo!" (Isaías 6:3; Apocalipsis 4:8)
  const men = [];
  for (let k = 0; k < 5; k++) { await pace();
    const px = eastX + 1.2 + (k % 3) * 1.15, pz = zc - 3.5 - (k > 2 ? 1.5 : 0) - (k % 3) * .35;
    const h = createHuman({ detail: .5, outfit: 'robe', robe: ROB[k], mantle: [0x6a3d24, 0x4a5a3a, 0x3e4f6b, null, 0x5a4a3a][k], sash: 0x5a3a1e, hair: k % 2 ? 'cloth' : 'short', hairColor: [0x2a1a10, 0x3a2a1c, 0x1a100a][k % 3], beard: { color: 0x2a1a10, len: .07 + (k % 3) * .02 }, skin: SK[k % 4] });
    h.root.position.set(px, 0, pz); h.root.rotation.y = -Math.PI / 2 + (k - 2) * .15; J.add(h.root); men.push({ h, ph: k * .9 });
    addBox(px - .3, px + .3, pz - .3, pz + .3, 1.8);
  }
  const bubble = bubbleSprite('¡Santo, Santo, Santo!'); bubble.position.set(eastX + 2.3, 3.2, zc - 4.2); J.add(bubble);
  const menC = [eastX + 2.3, zc - 4.2];
  // ondas en el agua cuando el bautizado sale del río (se expanden y se desvanecen)
  const ripM = new THREE.MeshBasicMaterial({ color: 0xe8f6ff, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
  const ripples = [0, 1, 2].map(() => { const r = new THREE.Mesh(new THREE.RingGeometry(.42, .5, 28), ripM.clone()); r.rotation.x = -Math.PI / 2; r.position.set(cx0, .2, zc); r.renderOrder = 6; r.visible = false; J.add(r); return r; });
  J.traverse(m => { if (m.isMesh && m !== water && !ripples.includes(m)) m.castShadow = true; });
  for (const e of bees) e.b.traverse(o => { o.castShadow = false; }); // las abejas no proyectan sombra

  // pececitos que de vez en cuando saltan fuera del agua del Jordán y caen con una onda (sin sombras ni luces nuevas)
  const fishM = new THREE.MeshStandardMaterial({ color: 0x9aa6ae, roughness: .35, metalness: .45 }), finM = new THREE.MeshStandardMaterial({ color: 0x6e7a82, roughness: .5, metalness: .3 });
  const fishBodyG = new THREE.SphereGeometry(.07, 8, 6); fishBodyG.scale(.55, .7, 1.9);
  const fishTailG = new THREE.ConeGeometry(.06, .1, 4); fishTailG.rotateX(-Math.PI / 2); fishTailG.translate(0, 0, -.17); fishTailG.scale(.35, 1, 1);
  const fishSplM = new THREE.MeshBasicMaterial({ color: 0xe8f6ff, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
  const fish = [0, 1].map(k => {
    const yaw = new THREE.Group(), body = new THREE.Group(); yaw.name = 'pezJordan'; yaw.add(body); yaw.visible = false; J.add(yaw);
    body.add(new THREE.Mesh(fishBodyG, fishM)); const tail = new THREE.Mesh(fishTailG, finM); body.add(tail);
    const spl = new THREE.Mesh(new THREE.RingGeometry(.12, .17, 20), fishSplM.clone()); spl.rotation.x = -Math.PI / 2; spl.renderOrder = 6; spl.visible = false; J.add(spl);
    yaw.traverse(o => { o.raycast = () => {}; }); spl.raycast = () => {};
    return { yaw, body, tail, spl, wait: 2 + k * 3.5 + Math.random() * 3, u: -1, x: 0, z: 0, dir: 1, sx: 0, sz: 0, st: -1 };
  });
  const FJ = .85, FL = 1.1;                                       // duración y largo del salto
  const updFish = (dt, t, wy0) => {
    for (const f of fish) {
      if (f.u < 0) {
        f.wait -= dt; if (f.wait > 0) continue;
        // lejos de Juan y del que se bautiza, dentro del cauce
        let zz = zc + (Math.random() < .5 ? -1 : 1) * (5 + Math.random() * 22); zz = Math.max(z0 + 3, Math.min(z1 - 3, zz));
        f.dir = Math.random() < .5 ? -1 : 1; f.x = mx(zz) + (Math.random() - .5) * HW * 1.2; f.z = zz - f.dir * FL / 2; f.u = 0;
        f.yaw.rotation.y = f.dir > 0 ? 0 : Math.PI; f.yaw.visible = true;
        f.sx = f.x; f.sz = f.z; f.st = 0;                          // onda al salir
      }
      if (f.u >= 0) {
        f.u += dt / FJ; const u = Math.min(1, f.u);
        f.yaw.position.set(f.x, wy0 + Math.sin(Math.PI * u) * .55 - .05, f.z + f.dir * FL * u);
        f.body.rotation.x = -Math.atan2(Math.cos(Math.PI * u) * .55 * Math.PI, FL);   // la nariz sigue la curva del salto
        f.tail.rotation.y = Math.sin(t * 28) * .5;                // colea en el aire
        if (f.u >= 1) { f.u = -1; f.yaw.visible = false; f.wait = 4 + Math.random() * 7; f.sx = f.x; f.sz = f.z + f.dir * FL; f.st = 0; }
      }
      if (f.st >= 0) {
        f.st += dt; const on = f.st < 1.4; f.spl.visible = on;
        if (on) { f.spl.position.set(f.sx, wy0 + .02, f.sz); f.spl.scale.setScalar(1 + f.st * 2.4); f.spl.material.opacity = .6 * (1 - f.st / 1.4); } else f.st = -1;
      }
    }
  };
  // libélulas que revolotean sobre los juncos de las orillas: se quedan quietas en el aire, dan un salto rápido y vuelven a flotar
  const dfBodyM = new THREE.MeshStandardMaterial({ color: 0x1f7a8c, roughness: .3, metalness: .5, emissive: 0x062a30, emissiveIntensity: .4 });
  const dfWingM = new THREE.MeshBasicMaterial({ color: 0xdff4ff, transparent: true, opacity: .38, depthWrite: false, side: THREE.DoubleSide });
  const dfBodyG = new THREE.CylinderGeometry(.006, .01, .16, 5); dfBodyG.rotateX(Math.PI / 2); dfBodyG.translate(0, 0, -.04);
  const dfHeadG = new THREE.SphereGeometry(.016, 6, 5), dfWingG = new THREE.PlaneGeometry(.12, .025); dfWingG.translate(.06, 0, 0); dfWingG.rotateX(-Math.PI / 2);
  const dflies = [0, 1, 2].map(k => {
    const d = new THREE.Group(); d.name = 'libelulaJordan';
    d.add(new THREE.Mesh(dfBodyG, dfBodyM)); const hd = new THREE.Mesh(dfHeadG, dfBodyM); hd.position.z = .045; d.add(hd);
    const wings = [];
    for (const sd of [-1, 1]) for (const oz of [.02, -.012]) { const w = new THREE.Mesh(dfWingG, dfWingM); w.scale.x = sd; w.position.z = oz; d.add(w); wings.push([w, sd]); }
    d.traverse(o => { o.raycast = () => {}; }); J.add(d);
    const zz = zc + [-12, 7, 15][k], sd = k % 2 ? 1 : -1, hx = mx(zz) + sd * (HW + .5);
    d.position.set(hx, 1.1, zz); d.scale.setScalar(1.6);
    return { d, wings, hx, hz: zz, tx: hx, ty: 1.1, tz: zz, wait: 1 + k * .7 };
  });
  const updDrag = (dt, t) => {
    for (const f of dflies) {
      f.wait -= dt;
      if (f.wait <= 0) { f.wait = .8 + Math.random() * 2.2; f.tx = f.hx + (Math.random() - .5) * 2.4; f.ty = .7 + Math.random() * .8; f.tz = f.hz + (Math.random() - .5) * 3; }
      const p = f.d.position, dx = f.tx - p.x, dz = f.tz - p.z, k = Math.min(1, dt * 5);
      if (Math.hypot(dx, dz) > .05) f.d.rotation.y = Math.atan2(dx, dz);
      p.x += dx * k; p.z += dz * k; p.y += (f.ty - p.y) * k + Math.sin(t * 7 + f.hz) * .002;
      for (const [w, sd] of f.wings) w.rotation.z = sd * Math.sin(t * 60 + f.hz) * .5;   // aleteo muy rápido
    }
  };
  let cyc = 0, praiseT = -1, cool = 0;
  const tmp = new THREE.Vector3();
  return {
    zones: [{ id: 'jordan', name: 'El río Jordán', minX: x - HW - 10, maxX: x + HW + 12, minZ: z0, maxZ: z1, pri: 3,
      text: 'Juan el Bautista predicaba el arrepentimiento y bautizaba en el río Jordán.',
      ref: 'Mateo 3:1-6; Marcos 1:4-6' }],
    // se le habla desde la orilla oriental, frente a él (el agua es honda); el regalo flota sobre Juan en el río
    johnSpot: [cx0 + HW - .15, zc], johnPos: [cx0 + .55, zc],
    menPos: menC,
    // onSanto: se llama cuando el jugador se acerca a los hombres (para la voz)
    update(t, dt, pp, onSanto) {
      const near = Math.hypot(cx0 - pp.x, zc - pp.z) < 130; J.visible = near; if (!near) return;
      water.position.y = .16 + Math.sin(t * 1.4) * .01;
      updFish(dt, t, water.position.y);
      updDrag(dt, t);
      updBees(t);
      // ciclo del bautismo: de pie, lo sumerge hacia atrás en el agua y lo levanta
      cyc = (cyc + dt) % 7;
      const dip = cyc < 2 ? 0 : cyc < 3 ? (cyc - 2) : cyc < 4 ? 1 : cyc < 5 ? 1 - (cyc - 4) : 0, e = dip * dip * (3 - 2 * dip);
      animateHuman(john, dt, { speed: 0, onGround: true, vy: 0, land: 0, t });
      animateHuman(conv, dt, { speed: 0, onGround: true, vy: 0, land: 0, t });
      const [jl, jr] = john.arms;
      jr.shoulder.rotation.x = -2.6 + e * 1.4; jr.shoulder.rotation.z = .25; jr.elbow.rotation.x = -.2 - e * .8;   // una mano al cielo, luego sobre el pecho del que se bautiza
      jl.shoulder.rotation.x = -1.1 + e * .3; jl.shoulder.rotation.z = -.2; jl.elbow.rotation.x = -.9;              // la otra le sostiene la espalda
      john.spine.rotation.x = e * .35;
      conv.root.rotation.z = 0; conv.root.rotation.x = 0;
      conv.root.position.set(cx0 - .45 + e * .35, wy - e * .55, zc);
      conv.spine.rotation.x = -e * 1.25; conv.head.rotation.x = -e * .3;
      for (const a of conv.arms) { a.shoulder.rotation.x = -1.2; a.shoulder.rotation.z = a === conv.arms[0] ? .5 : -.5; a.elbow.rotation.x = -1.4; } // manos cruzadas al pecho
      for (let i = 0; i < 3; i++) {
        const age = cyc - 4.3 - i * .45, on = age >= 0 && age < 2.2, r = ripples[i]; r.visible = on;
        if (on) { r.scale.setScalar(1 + age * 1.6); r.material.opacity = .55 * (1 - age / 2.2); r.position.y = water.position.y + .02; }
      }
      // los hombres alaban
      const d = Math.hypot(menC[0] - pp.x, menC[1] - pp.z);
      cool -= dt;
      if (d < 16 && cool <= 0 && onSanto) { cool = 14; praiseT = 0; onSanto(); }
      if (praiseT >= 0) { praiseT += dt; if (praiseT > 5) praiseT = -1; }
      bubble.material.opacity = praiseT >= 0 ? Math.min(1, praiseT * 3, (5 - praiseT) * 2) : 0;
      bubble.position.y = 3.2 + Math.sin(t * 2) * .05;
      for (const m of men) {
        animateHuman(m.h, dt, { speed: 0, onGround: true, vy: 0, land: 0, t: t + m.ph, praise: praiseT >= 0 ? Math.min(praiseT, 2) : -1 });
        if (praiseT >= 0) { m.h.head.rotation.x = -.35; }
      }
    },
  };
}
