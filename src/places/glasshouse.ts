import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Ctx, PlaceModule, V3, View } from '../core/ctx';
import { PLACES } from '../core/map';
import { Batch, paintMat, shinyMat, softBox } from '../kit/build';
import { blotches, paint, plaster, sign, wood } from '../kit/paint';

const S = PLACES.glasshouse;
const TURN = 1.92, CT = Math.cos(TURN), ST = Math.sin(TURN);
const W = (x: number, y: number, z: number): V3 => [S.x + x * CT + z * ST, S.y + y, S.z - x * ST + z * CT];
const view = (pos: V3, look: V3, fov: number, pic?: string): View => ({ pos, look, fov, mood: S.mood, ...(pic ? { pic, size: [1080, 486] as [number, number] } : {}) });
const FL = .75, STEP_A = Math.PI / 8;
const PROF: [number, number][] = [[4.72, .95], [4.92, 1.75], [4.78, 2.52], [4.48, 3.12], [3.7, 4.05], [2.58, 4.82], [1.32, 5.38], [.56, 5.58]];
const dome = (r: number, a: number, y: number): V3 => [Math.sin(a) * r, y, Math.cos(a) * r];

class Frame {
  M = new THREE.Matrix4(); private T = new THREE.Matrix4(); private q = new THREE.Quaternion(); private e = new THREE.Euler(); private one = new THREE.Vector3(1, 1, 1);
  constructor(public b: Batch, p: V3, turn = 0, tilt: V3 = [0, 0, 0]) { this.M.compose(new THREE.Vector3(...p), this.q.setFromEuler(this.e.set(tilt[0], turn, tilt[2], 'YXZ')), this.one); this.e.order = 'XYZ'; }
  w(p: V3): V3 { const v = new THREE.Vector3(...p).applyMatrix4(this.M); return [v.x, v.y, v.z]; }
  add(m: THREE.Material, g: THREE.BufferGeometry, p: V3 = [0, 0, 0], r: V3 = [0, 0, 0], tint = 0xffffff, s: V3 = [1, 1, 1]) { this.T.compose(new THREE.Vector3(...p), this.q.setFromEuler(this.e.set(...r)), this.one.set(...s)).premultiply(this.M); this.b.put(m, g, this.T, tint); }
  box(m: THREE.Material, w: number, h: number, d: number, p: V3, r: V3 = [0, 0, 0], tint = 0xffffff, bev = .025) { this.add(m, this.b.uv(m, softBox(w, h, d, bev)), p, r, tint); }
  beam(m: THREE.Material, a: V3, c: V3, w: number, t = w, tint = 0xffffff) { this.b.beam(m, this.w(a), this.w(c), w, t, tint); }
  pole(m: THREE.Material, a: V3, c: V3, r0: number, r1 = r0, tint = 0xffffff, n = 8) { this.b.pole(m, this.w(a), this.w(c), r0, r1, tint, n); }
}

function pillow(w: number, h: number, d: number) { const g = new THREE.SphereGeometry(1, 18, 10), p = g.attributes.position, q = (v: number, k: number) => Math.sign(v) * Math.pow(Math.abs(v), k); for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), X = q(x, .5), Z = q(z, .5); p.setXYZ(i, X * w / 2, q(y, .9) * h / 2 * (1 - .45 * Math.max(X * X, Z * Z) ** 2), Z * d / 2); } g.computeVertexNormals(); return g; }
const lathe = (pts: [number, number][], n = 14) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), n);
function leafGeo(l: number, w: number, d = .03) { const s = new THREE.Shape(); s.moveTo(0, 0); s.quadraticCurveTo(w, l * .35, 0, l); s.quadraticCurveTo(-w, l * .35, 0, 0); const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: d * .35, bevelThickness: d * .35, bevelSegments: 1, curveSegments: 6 }); g.translate(0, 0, -d / 2); return g; }

const glassPaint = () => paint('glass house panes', 512, 512, (g, w, h, rnd) => {
  g.clearRect(0, 0, w, h); g.fillStyle = 'rgba(184,226,212,.3)'; g.fillRect(0, 0, w, h); blotches(g, w, h, rnd, 34, 40, 130, .1, '96,140,110', '240,252,246');
  g.lineCap = 'round';
  for (let i = 0; i < 12; i++) { const x = rnd() * w, y = rnd() * h, l = 90 + rnd() * 240; g.strokeStyle = `rgba(255,255,255,${.12 + rnd() * .32})`; g.lineWidth = 3 + rnd() * rnd() * 34; for (const ox of [-w, 0, w]) for (const oy of [-h, 0, h]) { g.beginPath(); g.moveTo(x + ox, y + oy); g.lineTo(x + ox - l * .55, y + oy + l); g.stroke(); } }
  for (let i = 0; i < 90; i++) { g.fillStyle = rnd() < .5 ? `rgba(255,255,255,${.2 + rnd() * .35})` : `rgba(90,120,80,${.14 + rnd() * .2})`; g.beginPath(); g.arc(rnd() * w, rnd() * h, 1 + rnd() * 3.5, 0, 7); g.fill(); }
}, { metres: 1 });

const boardSheet = () => sign('glass house papers', 1024, 512, g => {
  g.fillStyle = '#f4e8c8'; g.fillRect(0, 0, 512, 512); g.fillStyle = 'rgba(150,110,60,.14)'; for (let i = 0; i < 26; i++) { g.beginPath(); g.arc((i * 137) % 512, (i * 211) % 512, 12 + (i % 5) * 9, 0, 7); g.fill(); }
  g.strokeStyle = '#8a6a3a'; g.lineWidth = 6; g.strokeRect(20, 20, 472, 472);
  g.fillStyle = '#3f7a45'; for (const e of [-1, 1]) { g.save(); g.translate(256, 92); g.rotate(e * .75); g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(24, -30, 0, -62); g.quadraticCurveTo(-24, -30, 0, 0); g.fill(); g.restore(); } g.fillRect(252, 78, 8, 34);
  g.fillStyle = '#4a3320'; g.textAlign = 'center'; g.font = 'bold 44px Georgia'; g.fillText('GLASS HOUSE', 256, 168); g.font = 'bold 34px Georgia'; g.fillText('of Widad and Adnan', 256, 216);
  g.font = 'italic 32px Georgia'; g.fillText('Please say hello', 256, 286); g.fillText('to the tomatoes.', 256, 328);
  g.strokeStyle = 'rgba(74,51,32,.45)'; g.lineWidth = 4; for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(70, 374 + i * 30); g.lineTo(i === 2 ? 240 : 320, 374 + i * 30); g.stroke(); }
  g.fillStyle = '#b32a22'; g.beginPath(); for (let i = 0; i <= 32; i++) { const a = i / 32 * 6.283, r = i % 2 ? 56 : 64; g.lineTo(400 + Math.cos(a) * r, 420 + Math.sin(a) * r); } g.fill(); g.strokeStyle = '#e07a68'; g.lineWidth = 5; g.beginPath(); g.arc(400, 420, 40, 0, 7); g.stroke(); g.fillStyle = '#e8907c'; for (const e of [-1, 1]) { g.save(); g.translate(400, 436); g.rotate(e * .7); g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(12, -18, 0, -38); g.quadraticCurveTo(-12, -18, 0, 0); g.fill(); g.restore(); }
  g.fillStyle = '#e2b886'; g.fillRect(512, 0, 512, 512); g.strokeStyle = 'rgba(120,70,30,.22)'; g.lineWidth = 5; for (let i = 0; i < 9; i++) { g.beginPath(); g.moveTo(540 + i * 56, 0); g.bezierCurveTo(550 + i * 56, 170, 525 + i * 56, 340, 546 + i * 56, 512); g.stroke(); }
  g.strokeStyle = '#4a4650'; g.fillStyle = '#3e3a46'; g.textAlign = 'left';
  for (const [name, up] of [['KARAM  5', 1.1], ['KARAM  6', 1.18], ['KARAM  7', 1.26], ['NAGHAM  1', .76], ['NAGHAM  2', .88]] as const) { const y = 512 - (up - .55) / .9 * 512; g.lineWidth = 4; g.beginPath(); g.moveTo(540, y + 2); g.lineTo(995, y - 3); g.stroke(); g.font = 'bold 54px "Bradley Hand", "Comic Sans MS", cursive'; g.fillText(name, name[0] === 'K' ? 570 : 660, y - 8); }
});

const knit = () => paint('glass house knit', 256, 256, (g, w, h, rnd) => {
  g.fillStyle = '#8e2420'; g.fillRect(0, 0, w, h); const c = 16, r = 14;
  for (let y = -1; y < h / r + 1; y++) for (let x = 0; x < w / c; x++) { const px = x * c + 8, py = y * r + 6, stripe = Math.floor(y / 3) % 7 === 0; for (const e of [-1, 1]) { g.save(); g.translate(px + e * 3.6, py); g.rotate(e * -.5); g.fillStyle = stripe ? '#d89a70' : rnd() < .5 ? '#b02c26' : '#9c2420'; g.beginPath(); g.ellipse(0, 0, 3.6, 8, 0, 0, 7); g.fill(); g.fillStyle = 'rgba(255,200,180,.25)'; g.beginPath(); g.ellipse(-1, -2, 1.2, 4, 0, 0, 7); g.fill(); g.restore(); } }
}, { metres: .5 });

function discGeo(rx: number, rz: number, colour: number, a: number, n = 14) { const g = new THREE.CircleGeometry(1, n).rotateX(-Math.PI / 2).scale(rx, 1, rz), c = new THREE.Color(colour), C: number[] = []; for (let i = 0; i < g.attributes.position.count; i++) C.push(c.r, c.g, c.b, i === 0 ? a : 0); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 4)); return g; }

function mover(ctx: Ctx, m: THREE.Material, key: string, body: string) {
  m.onBeforeCompile = s => { s.uniforms.uTime = ctx.uTime; s.uniforms.uWind = ctx.uWind; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime, uWind;').replace('#include <begin_vertex>', `#include <begin_vertex>\n${body}`); }; m.customProgramCacheKey = () => key; return m;
}

const place: PlaceModule = {
  views: {
    main: view(W(-3.63, 2.4, 14.55), W(0, 2.62, 0), 32),
    door: view(W(-.5, 2.0, 9.2), W(0, 1.9, 0), 55),
    inside: view(W(.45, FL + 1.25, 4.1), W(-.8, FL + .9, -3), 68),
    foxes: view(W(-.5, FL + 1.25, -1.55), W(-2.6, FL + .1, -3.3), 62),
    post: view(W(.35, FL + 1.2, 2.5), W(-1.2, FL + .95, 4.6), 55),
    gloves: view(W(-2.2, FL + 1.3, .55), W(-4.6, FL + 1.1, .95), 56),
    back: view(W(-.6, FL + 1.3, -2.9), W(.5, FL + 1.5, 4), 72),
    beds: view(W(13.5, 2.4, 6.5), W(7, .6, -4), 55),
    side: view(W(-10, 2.2, 6), W(0, 2.6, 0), 50),
  },
  build(ctx) {
    const rnd = ctx.random(52), root = new THREE.Group(); root.name = 'glasshouse small'; ctx.scene.add(root);
    const b = new Batch(ctx.scene, 'glasshouse', [0, 0, 0]), inn = new Batch(root, 'glasshouse inside');
    const planks = wood(0xd9b08a, 3, 1.3), grit = plaster(0xe2ddd4, 1.5), glassT = glassPaint(), paper = boardSheet(), knitT = knit();
    const wd = paintMat({ map: planks }), stoneM = paintMat({ map: grit }), flat = paintMat({ side: THREE.DoubleSide }), gold = shinyMat({ metal: .55, rough: .32, glow: 0x5a3a08, glowPower: .7 }), paperM = paintMat({ map: paper }), knitM = paintMat({ map: knitT });
    const glass = shinyMat({ map: glassT, clear: .96, rough: .14, side: THREE.DoubleSide, glow: 0x6a9088, glowPower: .14 });
    const f = new Frame(b, W(0, 0, 0), TURN), fi = new Frame(inn, W(0, 0, 0), TURN);
    (wd as THREE.MeshLambertMaterial).color.setRGB(.60, .67, .90); const rib = 0xc4764a, dark = 0x7e4a30, green = 0x1d5c62, teal = 0x2f7a7c, gilt = 0xffc650;

    for (let s = 1; s < 16; s++) {
      const a = s * STEP_A;
      for (const e of [-.25, .25]) { const aa = a + e * STEP_A, h = .52 + rnd() * .04; f.box(stoneM, .94 + (Math.abs(a - Math.PI) > 2.6 ? -.06 : 0), h + .35, .46, dome(4.76 + rnd() * .04, aa, h / 2 - .2), [0, aa, 0], [0xa89e92, 0x8e8780, 0xb6ac9e, 0x9a8f80][Math.floor(rnd() * 4)], .075); }
      const chord = 2 * 4.76 * Math.sin(STEP_A / 2);
      f.box(wd, chord + .04, .4, .2, dome(4.69, a, .73), [0, a, 0], green, .04);
      f.box(wd, chord - .5, .17, .05, dome(4.79, a, .73), [0, a, 0], 0x1b5a62, .02);
      f.box(wd, chord + .1, .11, .34, dome(4.72, a, .52), [0, a, 0], dark, .04);
      f.box(wd, chord + .08, .13, .3, dome(4.73, a, .96), [0, a, 0], rib, .045);
    }
    f.add(wd, inn.uv(wd, new THREE.CircleGeometry(4.78, 32).rotateX(-Math.PI / 2).rotateY(.35)), [0, FL - .012, 0], [0, 0, 0], 0xd09a68);
    for (let x = -4.4; x <= 4.4; x += .42) { const half = Math.sqrt(Math.max(0, 4.68 ** 2 - x * x)); if (half < .3) continue; const cut = (rnd() - .5) * half; for (const [z0, z1] of [[-half, cut], [cut, half]]) fi.box(wd, .405, .05, z1 - z0 - .012, [x, FL - .02, (z0 + z1) / 2], [0, 0, 0], [0xd9a26e, 0xcc9260, 0xe2ae78, 0xc48a5a][Math.floor(rnd() * 4)], .012); }

    for (let s = 0; s < 16; s++) {
      const a = (s + .5) * STEP_A;
      for (let i = 0; i + 1 < PROF.length; i++) f.beam(wd, dome(PROF[i][0] + .02, a, PROF[i][1] - .03), dome(PROF[i + 1][0] + .02, a, PROF[i + 1][1] + .03), i < 3 ? .14 : .12, .15, rib);
      f.beam(wd, dome(4.76, a, .45), dome(4.74, a, 1.0), .2, .2, dark);
      for (const [r, y, k] of [[4.84, .74, .1], [4.8, 1.0, .07], [4.61, 3.12, .12], [3.82, 4.05, .085], [2.7, 4.82, .075]]) { f.add(gold, new THREE.SphereGeometry(k, 10, 8), dome(r, a, y), [0, a, 0], gilt, [1, 1, .62]); f.add(flat, new THREE.TorusGeometry(k * 1.05, k * .2, 5, 12), dome(r - .005, a, y), [0, a, 0], 0x4a3a2a); }
      const a1 = a + STEP_A, chordAt = (i: number) => [dome(PROF[i][0] + .01, a, PROF[i][1]), dome(PROF[i][0] + .01, a1, PROF[i][1])] as const, door = s === 15;
      for (const [i, w, t] of [[3, .21, .2], [4, .11, .13], [5, .1, .12], [6, .1, .12]] as const) { const [p, q] = chordAt(i); f.beam(wd, p, q, w, t, i === 3 ? dark : rib); }
      if (!door) { const [p, q] = chordAt(2); f.beam(wd, p, q, .07, .09, rib); }
      f.beam(wd, dome(4.55, a, 3.0), dome(4.55, a1, 3.0), .09, .09, teal);
    }
    for (const s of [13, 4, 9, 14]) { const a0 = (s - .5) * STEP_A, a1 = a0 + STEP_A, up = s % 2 === 1; f.beam(wd, dome(4.8, up ? a0 : a1, 1.0), dome(4.83, (a0 + a1) / 2, 1.95), .09, .1, rib); f.beam(wd, dome(4.83, (a0 + a1) / 2, 1.95), dome(4.6, up ? a1 : a0, 3.05), .09, .1, rib); }

    const broken = new Set(['14.3', '15.4', '2.3', '14.0', '15.1', '13.2', '3.0', '1.5', '12.1', '5.3', '6.0', '8.2', '10.4', '9.0', '4.4', '11.3', '7.1']);
    const panes: THREE.BufferGeometry[] = [], rim: number[] = [], tints = [0xffffff, 0xf2fff8, 0xfff4dc, 0xe2f6ee, 0xffffff, 0xeaf4ff];
    for (let s = 0; s < 16; s++) for (let i = 0; i + 1 < PROF.length; i++) {
      if (s === 0 && i < 2) continue;
      const a0 = (s - .5) * STEP_A, a1 = a0 + STEP_A, [r0, y0] = PROF[i], [r1, y1] = PROF[i + 1], A = new THREE.Vector3(...dome(r0, a0, y0)), B = new THREE.Vector3(...dome(r0, a1, y0)), C = new THREE.Vector3(...dome(r1, a1, y1)), D = new THREE.Vector3(...dome(r1, a0, y1));
      const at = (u: number, v: number, out = 0) => { const p = A.clone().lerp(B, u).lerp(D.clone().lerp(C, u), v); if (out) p.x *= 1 + out / 4.5, p.z *= 1 + out / 4.5; return p; };
      let g: THREE.BufferGeometry;
      if (broken.has(s + '.' + i)) {
        const cx = .3 + rnd() * .4, cy = .28 + rnd() * .42, n = 11, R = .2 + rnd() * .14, hole = Array.from({ length: n }, (_, k) => { const a = k / n * 6.283, r = R * (k % 2 ? .62 + rnd() * .3 : 1 + rnd() * .5); return new THREE.Vector2(Math.max(.05, Math.min(.95, cx + Math.cos(a) * r)), Math.max(.05, Math.min(.95, cy + Math.sin(a) * r))); });
        const sh = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(1, 0), new THREE.Vector2(1, 1), new THREE.Vector2(0, 1)]); sh.holes.push(new THREE.Path([...hole].reverse())); g = new THREE.ShapeGeometry(sh);
        for (let k = 0; k < n; k++) { const p = hole[k], q = hole[(k + 1) % n], o = (v: THREE.Vector2) => [v.x + (v.x - cx) * .045, v.y + (v.y - cy) * .045]; const P = [at(p.x, p.y, .012), at(q.x, q.y, .012), at(o(q)[0], o(q)[1], .012), at(o(p)[0], o(p)[1], .012)]; for (const j of [0, 1, 2, 0, 2, 3]) rim.push(P[j].x, P[j].y, P[j].z);
          if (k % 4 === 0) { const ex = p.x + (p.x - cx) * (.7 + rnd()), ey = p.y + (p.y - cy) * (.7 + rnd()), E = at(Math.max(0, Math.min(1, ex)), Math.max(0, Math.min(1, ey)), .012), P0 = at(p.x - .008, p.y, .012), P1 = at(p.x + .008, p.y + .006, .012); for (const v of [P0, P1, E]) rim.push(v.x, v.y, v.z); } }
      } else { g = new THREE.PlaneGeometry(1, 1).translate(.5, .5, 0); }
      const p = g.attributes.position, uv = g.attributes.uv, ou = rnd(), ov = rnd(), wid = A.distanceTo(B) / 2.2, hei = A.distanceTo(D) / 2.2;
      for (let k = 0; k < p.count; k++) { const u = p.getX(k), v = p.getY(k), q = at(u, v); uv.setXY(k, ou + u * wid, ov + v * hei); p.setXYZ(k, q.x, q.y, q.z); }
      g = g.index ? g.toNonIndexed() : g; g.computeVertexNormals();
      const c = new THREE.Color(tints[Math.floor(rnd() * tints.length)]), col: number[] = []; for (let k = 0; k < g.attributes.position.count; k++) col.push(c.r, c.g, c.b); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); panes.push(g);
    }
    { const g = mergeGeometries(panes)!; g.applyMatrix4(f.M); const o = new THREE.Mesh(g, glass); o.name = 'old windows'; o.renderOrder = 3; o.receiveShadow = false; ctx.scene.add(o); }
    { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(rim, 3)); g.computeVertexNormals(); f.add(flat, g, [0, 0, 0], [0, 0, 0], 0xcde8e0); }

    f.add(wd, lathe([[.78, 0], [.66, .14], [.42, .25], [.2, .3], [0, .31]], 16), [0, 5.52, 0], [0, 0, 0], green);
    f.add(gold, new THREE.TorusGeometry(.76, .045, 6, 24), [0, 5.56, 0], [Math.PI / 2, 0, 0], gilt); f.add(gold, new THREE.SphereGeometry(.13, 12, 8), [0, 5.9, 0], [0, 0, 0], gilt); f.pole(gold, [0, 5.86, 0], [0, 6.14, 0], .04, .035, gilt, 6);
    for (const e of [-1, 1]) { f.add(gold, leafGeo(.62, .26, .06), [e * .02, 6.08, 0], [0, 0, -e * .82], gilt); f.add(gold, leafGeo(.36, .14, .05), [0, 6.1, 0], [0, 0, -e * .25], 0xffd66a); }

    for (const e of [-1, 1]) { const a = e * STEP_A / 2; f.box(wd, .22, 2.05, .24, dome(4.74, a, FL + 1.0), [0, a, 0], rib, .05); f.box(wd, .28, .16, .3, dome(4.74, a, FL + .06), [0, a, 0], green, .04); f.box(wd, .28, .12, .3, dome(4.74, a, FL + 2.22), [0, a, 0], green, .03); }
    f.beam(wd, dome(4.74, -STEP_A / 2, 2.72), dome(4.74, STEP_A / 2, 2.72), .2, .22, dark);
    { const d = new Frame(b, W(.93, FL, 4.55), TURN + 1.72);
      for (const x of [.06, .82]) d.box(wd, .12, 1.94, .07, [x, .98, 0], [0, 0, 0], rib); for (const y of [.08, .66, 1.3, 1.92]) d.box(wd, .86, y === .66 ? .14 : .11, .07, [.44, y, 0], [0, 0, 0], rib);
      d.box(wd, .66, .56, .035, [.44, .4, 0], [0, 0, 0], green); d.box(wd, .05, 1.3, .05, [.44, 1.42, 0], [0, 0, 0], rib); d.add(glass, new THREE.PlaneGeometry(.66, 1.22), [.44, 1.3, 0]);
      d.add(gold, new THREE.SphereGeometry(.045, 10, 8), [.74, .95, .07], [0, 0, 0], gilt); for (const y of [.35, 1.65]) d.box(flat, .2, .05, .085, [.08, y, 0], [0, 0, 0], 0x3a3230); }

    for (const e of [-1, 1]) {
      f.box(wd, .2, 2.3, .2, [e * 1.02, FL + 1.11, 5.45], [0, 0, 0], 0xd28650, .05); f.box(wd, .3, .2, .3, [e * 1.02, FL + .1, 5.45], [0, 0, 0], green, .05); f.box(wd, .28, .16, .28, [e * 1.02, FL + 1.45, 5.45], [0, 0, 0], green, .04);
      for (const y of [FL + .1, FL + 1.45]) f.add(gold, new THREE.SphereGeometry(.075, 10, 8), [e * 1.02, y, 5.6], [0, 0, 0], gilt, [1, 1, .6]);
      f.beam(wd, [e * 1.02, FL + 1.75, 5.45], [e * .52, 3.0, 5.45], .1, .12, rib); f.beam(wd, [e * 1.02, 3.02, 5.72], [e * 1.02, 3.02, 3.9], .16, .18, dark);
      for (let k = 0; k < 8; k++) { const z = 3.98 + k * .25 + .1, dz = (rnd() - .5) * .03; f.beam(wd, [e * 1.46, 2.99 + dz, z], [e * .02, 3.79 + dz, z], .237, .075, k % 2 ? 0xa45a34 : 0xb4683e); }
      f.beam(wd, [e * 1.5, 2.97, 5.96], [0, 3.82, 5.96], .12, .19, dark); f.beam(wd, [e * 1.48, 3.01, 3.98], [e * 1.48, 3.01, 5.95], .1, .1, dark);
      f.add(gold, new THREE.SphereGeometry(.07, 10, 8), [e * 1.43, 3.02, 6.06], [0, 0, 0], gilt, [1, 1, .6]);
    }
    f.beam(wd, [-1.25, 3.0, 5.48], [1.25, 3.0, 5.48], .17, .2, rib); f.beam(wd, [0, 3.81, 3.9], [0, 3.81, 6.04], .13, .13, dark);
    for (let i = -5; i <= 5; i++) { const x = i * .22, h = .68 * (1 - Math.abs(x) / 1.3); if (h > .08) f.box(wd, .21, h, .06, [x, 3.04 + h / 2, 5.46], [0, 0, 0], i % 2 ? 0xd89a60 : 0xca8a54, .015); }
    const SY = 3.34; f.add(wd, new THREE.CylinderGeometry(.34, .34, .11, 24), [0, SY, 5.58], [Math.PI / 2, 0, 0], 0x1f5446); f.add(gold, new THREE.TorusGeometry(.34, .045, 8, 28), [0, SY, 5.64], [0, 0, 0], gilt); f.add(flat, new THREE.TorusGeometry(.27, .011, 5, 28), [0, SY, 5.65], [0, 0, 0], 0x7fc0a4);
    for (const e of [-1, 1]) f.add(gold, leafGeo(.26, .1, .03), [e * .01, SY - .085, 5.665], [0, 0, -e * .9], gilt); f.add(gold, leafGeo(.15, .06, .025), [0, SY - .03, 5.668], [0, 0, 0], 0xffd66a); f.box(gold, .03, .14, .03, [0, SY - .12, 5.665], [0, 0, 0], gilt, .008);

    for (let k = 0; k < 8; k++) f.box(wd, .3, .09, 1.2, [-1.05 + k * .3, FL - .045, 5.12], [0, 0, 0], k % 2 ? 0xd9a06a : 0xc98e5c, .02);
    f.box(wd, 2.5, .5, .1, [0, FL - .33, 5.68], [0, 0, 0], dark);
    for (let k = 1; k <= 5; k++) { const y = FL - k * .148, z = 5.55 + k * .33, w = 2.2 + k * .03; f.box(wd, w, .09, .42, [(rnd() - .5) * .03, y - .045 + .074, z], [0, (rnd() - .5) * .012, 0], k % 2 ? 0xdc9c60 : 0xcf9056, .03); f.box(wd, w - .14, .13, .07, [0, y - .03, z - .12], [0, 0, 0], dark); f.box(wd, w + .02, .035, .07, [0, y + .06, z + .19], [0, 0, 0], 0xf2c088, .012); }
    for (const e of [-1, 1]) f.beam(wd, [e * 1.22, FL - .1, 5.6], [e * 1.25, -.12, 7.3], .12, .26, dark);

    { const g = new Frame(b, W(2.15, 0, 5.95), TURN - .15);
      g.box(wd, .9, .48, .55, [0, .24, 0], [0, 0, 0], 0xc8844e, .05); for (const x of [-.45, .45]) for (const y of [.05, .44]) g.box(wd, .09, .09, .6, [x, y, 0], [0, 0, 0], dark, .02); g.box(wd, .98, .09, .63, [0, .52, 0], [0, 0, 0], dark, .03);
      for (const x of [-.36, .36]) g.box(wd, .1, .75, .1, [x, .9, 0], [0, 0, 0], dark);
      g.box(wd, 1.0, 1.04, .09, [0, 1.56, -.01], [0, 0, 0], 0x2c6e5c, .03); for (const y of [1.02, 2.1]) g.box(wd, 1.1, .1, .14, [0, y, 0], [0, 0, 0], rib, .03); for (const x of [-.52, .52]) g.box(wd, .1, 1.1, .14, [x, 1.56, 0], [0, 0, 0], rib, .03);
      const pg = new THREE.PlaneGeometry(.82, .86), u = pg.attributes.uv; for (let i = 0; i < u.count; i++) u.setX(i, u.getX(i) * .5); g.add(paperM, pg, [0, 1.56, .045]);
      for (const x of [-.52, .52]) for (const y of [1.02, 2.1]) g.add(gold, new THREE.SphereGeometry(.05, 8, 6), [x, y, .08], [0, 0, 0], gilt);
      g.add(flat, new THREE.SphereGeometry(.05, 10, 8), [.23, 1.27, .055], [0, 0, 0], 0xc0322a, [1, 1, .4]);
      const c = W(2.15, 0, 5.95); ctx.solid.box(c[0], c[2], 1.05, .65, TURN - .15); }

    { const g = new Frame(b, W(-1.2, FL, 4.44), TURN + Math.PI + .25);
      g.box(wd, .56, 1.55, .09, [0, .78, -.055], [0, 0, 0], rib, .03); const pg = new THREE.PlaneGeometry(.5, .9), u = pg.attributes.uv; for (let i = 0; i < u.count; i++) u.setX(i, .5 + u.getX(i) * .5); g.add(paperM, pg, [0, 1.0, .0]);
      g.box(wd, .6, .1, .12, [0, 1.52, -.05], [0, 0, 0], green); g.box(wd, .6, .12, .14, [0, .06, -.05], [0, 0, 0], green);
      g.beam(flat, [.27, .93, .05], [.27, 1.08, .05], .018, .018, 0xf0b428); g.add(flat, new THREE.ConeGeometry(.012, .035, 6), [.27, .912, .05], [Math.PI, 0, 0], 0x4a3a30); g.pole(flat, [.27, 1.09, .05], [.26, 1.4, .02], .003, .003, 0x8a6a4a, 3); g.add(flat, new THREE.SphereGeometry(.014, 6, 5), [.26, 1.4, .02], [0, 0, 0], 0x55453a); }

    const bench = (x: number, z: number, len: number, turn: number) => {
      const c = W(x, 0, z), g = new Frame(inn, W(x, FL, z), TURN + turn);
      g.add(wd, new THREE.CylinderGeometry(.19, .19, len, 12, 1, false, Math.PI, Math.PI).rotateZ(Math.PI / 2), [0, .37, 0], [0, 0, 0], 0x9a5c38);
      g.box(wd, len - .02, .055, .375, [0, .385, 0], [0, 0, 0], 0xf0b87c, .02);
      for (const e of [-1, 1]) { g.add(flat, new THREE.CircleGeometry(.155, 12, Math.PI, Math.PI), [e * (len / 2 + .002), .36, 0], [0, e * Math.PI / 2, 0], 0xd9a468); g.add(flat, new THREE.TorusGeometry(.085, .008, 4, 14, Math.PI), [e * (len / 2 + .006), .36, 0], [0, e * Math.PI / 2, Math.PI], 0x9a6a40);
        g.box(wd, .07, .09, .41, [e * (len / 2 - .14), .37, 0], [0, 0, 0], teal, .02); g.pole(wd, [e * (len / 2 - .28), 0, 0], [e * (len / 2 - .28), .25, 0], .12, .095, 0x8a5434, 9); for (const s of [-1, 1]) g.add(gold, new THREE.SphereGeometry(.022, 6, 5), [e * (len / 2 - .14), .38, s * .212], [0, 0, 0], gilt); }
      ctx.solid.box(c[0], c[2], len, .42, TURN + turn, S.y + FL - .1, S.y + FL + .5);
    };
    const ROWS = [2.45, 1.3, .15, -1.0, -2.15];
    for (const z of ROWS) for (const e of [-1, 1]) bench(e * (1.82 + (rnd() - .5) * .08), z + (rnd() - .5) * .08, z > 2 ? 1.9 : 2.15, (rnd() - .5) * .07);
    for (const [x, z, c] of [[-1.3, 2.45, 0xc8423a], [2.3, 1.3, 0x2f7f8a], [-2.2, .15, 0xe0a030], [1.2, -1.0, 0x8a3a6a], [-1.1, -2.15, 0x3f7a45]] as const) { const t = (rnd() - .5) * .5; fi.add(flat, pillow(.46, .15, .38), [x, FL + .48, z], [0, t, 0], c); fi.add(flat, pillow(.47, .153, .07), [x, FL + .48, z], [0, t, 0], 0xf0dcb0); for (const e of [-1, 1]) for (const e2 of [-1, 1]) fi.add(flat, new THREE.SphereGeometry(.022, 6, 5), [x + Math.cos(t) * e * .215 + Math.sin(t) * e2 * .175, FL + .48, z - Math.sin(t) * e * .215 + Math.cos(t) * e2 * .175], [0, 0, 0], 0xe8b040); }

    fi.box(flat, 2.1, .02, 1.25, [.25, FL + .012, -3.45], [0, .05, 0], 0xa8322c, .008); fi.box(flat, 1.85, .022, 1.02, [.25, FL + .016, -3.45], [0, .05, 0], 0xd8a24a, .008); fi.box(flat, 1.6, .025, .8, [.25, FL + .02, -3.45], [0, .05, 0], 0x8e2a2c, .008);
    for (let i = -3; i <= 3; i++) fi.add(flat, new THREE.OctahedronGeometry(.11), [.25 + i * .22, FL + .036, -3.45], [0, .05, 0], i % 2 ? 0xf0dcb0 : 0x2a6a6a, [1, .06, 1.6]); for (let i = 0; i < 26; i++) for (const e of [-1, 1]) fi.box(flat, .09, .01, .018, [.25 + e * 1.09, FL + .012, -4.04 + i * .047], [0, .05, 0], 0xf0dcb0, .003);
    for (let k = 0; k < 4; k++) { const a = k * 1.571 + .78; fi.pole(wd, [.1 + Math.cos(a) * .2, FL, -3.75 + Math.sin(a) * .2], [.1 + Math.cos(a) * .15, FL + .36, -3.75 + Math.sin(a) * .15], .035, .03, dark, 6); }
    fi.add(wd, new THREE.CylinderGeometry(.27, .27, .07, 16), [.1, FL + .39, -3.75], [0, 0, 0], 0xc07c48); fi.add(flat, lathe([[0, 0], [.2, 0], [.25, .05], [.2, .1], [0, .11]]), [.1, FL + .42, -3.75], [0, 0, 0], 0xb83a34);
    const tx = .95, tz = -3.45; fi.add(wd, new THREE.CylinderGeometry(.09, .15, .3, 10), [tx, FL + .15, tz], [0, 0, 0], dark); fi.add(gold, lathe([[0, 0], [.33, 0], [.35, .035], [.33, .035], [.31, .012], [0, .012]], 22), [tx, FL + .3, tz], [0, 0, 0], 0xe8b450);
    fi.add(gold, lathe([[0, 0], [.09, 0], [.11, .04], [.05, .12], [.065, .18], [.075, .2], [.03, .24], [.012, .3], [0, .31]], 14), [tx - .09, FL + .315, tz - .04], [0, 0, 0], 0xd87a4a); fi.add(gold, new THREE.TorusGeometry(.06, .009, 5, 12, Math.PI * 1.3), [tx - .18, FL + .44, tz - .04], [0, 0, .9], 0xd87a4a); fi.beam(gold, [tx - .04, FL + .46, tz - .04], [tx + .07, FL + .54, tz - .04], .022, .022, 0xd87a4a);
    for (const [dx, dz] of [[.14, .06], [.04, .17], [.2, -.1]]) { fi.add(flat, new THREE.CylinderGeometry(.033, .026, .055, 8), [tx + dx, FL + .343, tz + dz], [0, 0, 0], 0xb0481c); fi.add(glass, new THREE.CylinderGeometry(.036, .029, .1, 8, 1, true), [tx + dx, FL + .366, tz + dz]); fi.add(gold, new THREE.TorusGeometry(.036, .004, 4, 10), [tx + dx, FL + .416, tz + dz], [Math.PI / 2, 0, 0], gilt); }

    const nx = -2.5, nz = -3.2;
    fi.add(flat, pillow(.82, .17, .74), [nx, FL + .07, nz], [0, .4, 0], 0xe2bc70); fi.add(flat, pillow(.42, .09, .36), [nx - .03, FL + .13, nz + .02], [0, 1.1, 0], 0xf2e2bc);
    { const pts: THREE.Vector3[] = []; for (let i = 0; i <= 90; i++) { const t = i / 90, a = t * 6.283 * 1.85, r = .5 - t * .08 + Math.sin(a * 2.6) * .045 + Math.sin(a * 7) * .012; pts.push(new THREE.Vector3(Math.cos(a) * r, .08 + t * .14 + Math.sin(a * 3.3) * .035, Math.sin(a) * r * .84 + Math.sin(a * 1.7) * .03)); }
      pts.push(new THREE.Vector3(.5, .12, -.28), new THREE.Vector3(.72, .05, -.18), new THREE.Vector3(.95, .045, -.3));
      const curve = new THREE.CatmullRomCurve3(pts), tg = new THREE.TubeGeometry(curve, 150, .1, 9); { const q = tg.attributes.position, c0 = new THREE.Vector3(); for (let i = 0; i < q.count; i++) { const t = Math.floor(i / 10) / 150; curve.getPointAt(Math.min(1, t), c0); const k = 1 + Math.sin(t * 61) * .1 + Math.sin(t * 143) * .05; q.setXYZ(i, c0.x + (q.getX(i) - c0.x) * k, c0.y + (q.getY(i) - c0.y) * k * .78, c0.z + (q.getZ(i) - c0.z) * k); } tg.computeVertexNormals(); } const u = tg.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * curve.getLength() * 2, u.getY(i) * 1.2); fi.add(knitM, tg, [nx, FL, nz]);
      fi.add(knitM, new THREE.SphereGeometry(.096, 9, 7), [nx + pts[0].x, FL + pts[0].y, nz + pts[0].z]);
      for (let k = -3; k <= 3; k++) fi.beam(flat, [nx + .93, FL + .045 + k * .008, nz - .3 + k * .024], [nx + 1.11, FL + .012, nz - .36 + k * .045], .016, .016, k % 2 ? 0xe8b48a : 0xc43a30); }
    { const g = new Frame(inn, W(nx + 1.15, FL, nz + .22), TURN + .5);
      g.box(wd, .56, .03, .38, [0, .015, 0], [0, 0, 0], dark); for (const e of [-1, 1]) { g.box(wd, .56, .17, .03, [0, .095, e * .19], [0, 0, 0], 0xc8844e); g.box(wd, .03, .17, .38, [e * .28, .095, 0], [0, 0, 0], 0xc8844e); }
      g.box(wd, .58, .03, .4, [0, .34, -.29], [1.25, 0, 0], 0xd9965c); g.box(flat, .06, .05, .02, [0, .12, .21], [0, 0, 0], 0xc9a04a);
      for (const e of [-.12, .12]) { const x = e - .06, t = e * 1.1; g.add(flat, pillow(.19, .05, .42), [x, .11, .02], [0, t, 0], 0x6a4a34); g.add(flat, new THREE.SphereGeometry(1, 14, 8, 0, 6.283, 0, Math.PI / 2), [x + Math.sin(t) * .08, .12, .02 + Math.cos(t) * .08], [0, t, 0], 0x4a78b0, [.098, .1, .135]); g.add(flat, new THREE.TorusGeometry(.068, .026, 6, 14), [x - Math.sin(t) * .07, .14, .02 - Math.cos(t) * .07], [Math.PI / 2, 0, t], 0xf2e6cc, [1, 1.35, 1]); g.add(flat, new THREE.SphereGeometry(.035, 8, 6), [x + Math.sin(t) * .12, .22, .02 + Math.cos(t) * .12], [0, 0, 0], 0xf2e6cc); }
      g.box(gold, .17, .06, .11, [.18, .09, .06], [0, -.3, 0], 0xd8dce4); for (let i = 0; i < 3; i++) g.box(flat, .025, .015, .03, [.14 + i * .037, .127, .06], [0, -.3, 0], i ? 0x3a3a44 : 0xc0322a, .004);
      g.box(flat, .11, .012, .07, [.2, .2, -.1], [.2, .5, 0], 0xf6ecd2, .003); g.box(flat, .1, .02, .065, [.12, .05, -.09], [0, .2, 0], 0x33323c, .004);
      for (let i = 0; i < 9; i++) g.add(flat, new THREE.SphereGeometry(1, 6, 5), [-.45 - rnd() * .25, .012, -.1 + rnd() * .35], [0, rnd() * 3, 0], 0x6a3a1c, [.03, .012, .012]); }

    const pot = (fr: Frame, p: V3, s: number, tint = 0xc86a40) => { fr.add(flat, lathe([[0, 0], [.13, 0], [.19, .28], [.215, .28], [.215, .35], [.185, .35], [.175, .3], [0, .3]], 12), p, [0, 0, 0], tint, [s, s, s]); fr.add(flat, new THREE.CircleGeometry(.17 * s, 10).rotateX(-Math.PI / 2), [p[0], p[1] + .312 * s, p[2]], [0, 0, 0], 0x4a3020); };
    const posy = (fr: Frame, x: number, y: number, z: number, s: number) => { for (let k = 0; k < 9; k++) { const dx = (rnd() - .5) * .26 * s, dz = (rnd() - .5) * .26 * s, h = (.1 + rnd() * .2) * s, top: V3 = [x + dx * 1.5, y + h, z + dz * 1.5]; fr.pole(flat, [x + dx * .5, y - .06, z + dz * .5], top, .008, .006, 0x5f8a32, 4); for (let j = 0; j < 5; j++) fr.add(flat, new THREE.SphereGeometry(1, 6, 4), [top[0] + Math.cos(j * 1.257) * .03 * s, top[1], top[2] + Math.sin(j * 1.257) * .03 * s], [0, -j * 1.257, .15], k % 4 === 3 ? 0xfff6e0 : 0xffcc28, [.03 * s, .01 * s, .018 * s]); fr.add(flat, new THREE.SphereGeometry(.017 * s, 6, 4), [top[0], top[1] + .008, top[2]], [0, 0, 0], 0xc8701c); fr.add(flat, leafGeo(.11 * s, .035 * s, .004), [x + dx, y - .03, z + dz], [dz * 6, rnd() * 3, -dx * 6], 0x6c9c3a); } };
    const sticks = (fr: Frame, x: number, y: number, z: number, h: number) => { for (let k = 0; k < 2 + Math.floor(rnd() * 2); k++) { const dx = (rnd() - .5) * .14, dz = (rnd() - .5) * .14; fr.pole(wd, [x + dx, y, z + dz], [x + dx * 2.2, y + h * (.8 + rnd() * .3), z + dz * 2.2], .013, .009, 0xc09a68, 5); } fr.add(flat, new THREE.TorusGeometry(.055, .007, 4, 10), [x, y + h * .6, z], [Math.PI / 2, rnd(), 0], 0xc8b080); for (let k = 0; k < 4; k++) fr.add(flat, leafGeo(.09, .03, .004), [x + (rnd() - .5) * .14, y + rnd() * h * .7, z + (rnd() - .5) * .14], [rnd() * 3, rnd() * 3, rnd() * 3], rnd() < .5 ? 0x9a8a48 : 0x8a6a34); };
    for (let i = 0; i < 17; i++) { const a = Math.PI + (i - 8) * .135, r = 4.25 - (i % 3) * .14, p = dome(r, a, FL), s = .72 + rnd() * .42; if (Math.hypot(p[0] - nx, p[2] - nz) < .85) continue; if (i % 7 === 5) { pot(fi, [p[0], FL, p[2]], s); pot(fi, [p[0] + .02, FL + .28 * s, p[2]], s * .92, 0xb85c36); } else { pot(fi, p, s); if (i % 3 !== 1) sticks(fi, p[0], FL + .3 * s, p[2], .55 + rnd() * .4); } }
    for (const [x, z] of [[-4.1, 1.7], [-3.75, 2.45], [4.15, 1.4], [3.7, 2.55], [4.2, .2]]) { const s = .8 + rnd() * .35; pot(fi, [x, FL, z], s); sticks(fi, x, FL + .3 * s, z, .7); ctx.solid.circle(W(x, 0, z)[0], W(x, 0, z)[2], .2, S.y, S.y + 2); }
    { const g = new Frame(inn, W(3.45, FL, -1.55), TURN - 2.3), tin = 0x9ab4bc;
      g.add(gold, lathe([[0, 0], [.19, 0], [.2, .02], [.19, .05], [.18, .34], [.195, .36], [.16, .37], [0, .37]], 16), [0, 0, 0], [0, 0, 0], tin); g.pole(gold, [.15, .07, 0], [.52, .42, 0], .042, .024, tin, 8); g.add(gold, lathe([[.02, 0], [.075, .06], [.075, .075], [0, .08]], 12), [.5, .4, 0], [0, 0, -.82], 0xc8a050);
      g.add(gold, new THREE.TorusGeometry(.13, .016, 6, 16, Math.PI), [-.02, .37, 0], [0, 0, 0], tin); g.add(gold, new THREE.TorusGeometry(.11, .016, 6, 16, Math.PI), [-.18, .2, 0], [0, 0, Math.PI / 2], tin); for (const y of [.09, .29]) g.add(gold, new THREE.TorusGeometry(.19, .008, 4, 24), [0, y, 0], [Math.PI / 2, 0, 0], 0xc8a050);
      const c = W(3.45, 0, -1.55); ctx.solid.circle(c[0], c[2], .25, S.y, S.y + 1.5); }

    { const a = -1.3744, p = dome(4.48, a, FL + 1.38), g = new Frame(inn, W(p[0], p[1], p[2]), TURN + a + Math.PI); g.M.scale(new THREE.Vector3(1.3, 1.3, 1.3));
      g.box(wd, .34, .2, .07, [0, 0, -.1], [0, 0, 0], dark); g.beam(wd, dome(0, 0, -1.3), [0, -.05, -.12], .1, .06, rib); g.pole(gold, [0, .015, -.08], [0, .03, .03], .012, .012, 0x8a8a90, 5); g.add(gold, new THREE.SphereGeometry(.022, 8, 6), [0, .03, .035], [0, 0, 0], 0x9a9aa4);
      for (const e of [-1, 1]) { const gl = new Frame(inn, g.w([e * .055, -.02, .02 + e * .016]), TURN + a + Math.PI, [0, 0, e * .2]); gl.M.scale(new THREE.Vector3(1.3, 1.3, 1.3)); const col = e < 0 ? 0xb8915c : 0xc29c66, palm = e < 0 ? 0x6e7a4a : 0x7a8652;
        gl.box(flat, .1, .1, .056, [0, -.065, 0], [0, 0, 0], col, .026); gl.box(flat, .108, .022, .062, [0, -.022, 0], [0, 0, 0], 0x7a5434, .008); gl.box(flat, .14, .13, .062, [0, -.165, 0], [0, 0, 0], col, .03); gl.box(flat, .112, .085, .012, [0, -.175, .031], [0, 0, 0], palm, .005);
        for (let k = 0; k < 4; k++) { const x = -.049 + k * .0328, len = [.075, .095, .1, .082][e < 0 ? k : 3 - k], tip: V3 = [x, -.215 - len, .008 + (k % 2) * .006]; gl.pole(flat, [x, -.21, 0], tip, .0185, .0165, col, 7); gl.add(flat, new THREE.SphereGeometry(.0165, 7, 5), tip, [0, 0, 0], col); gl.add(flat, new THREE.TorusGeometry(.0175, .003, 4, 8), [x, -.245, .004], [Math.PI / 2, 0, 0], 0x7a5434); }
        const th: V3 = [e * .118, -.245, .02]; gl.pole(flat, [e * .055, -.15, .006], th, .025, .019, col, 7); gl.add(flat, new THREE.SphereGeometry(.019, 7, 5), th, [0, 0, 0], col); }
      g.beam(flat, [-.05, -.01, .02], [0, .03, .02], .008, .008, 0xc8a870); g.beam(flat, [.05, -.01, .02], [0, .03, .02], .008, .008, 0xc8a870); }

    { const P: number[] = [], C: number[] = [], c = new THREE.Color(), hues = [0x5c2a22, 0x6e3c28, 0x4e6c38, 0x6c7e40, 0x365c38, 0x4a5a30];
      const tri = (a: THREE.Vector3, d: THREE.Vector3, e: THREE.Vector3, col: number, k: number) => { for (const v of [a, d, e]) { P.push(v.x, v.y, v.z); c.set(col).multiplyScalar(k); C.push(c.r, c.g, c.b); } };
      const vine = (a: number, r: number, top: number, len: number, main: number) => { const n = Math.round(len / .11), side = new THREE.Vector3(Math.cos(a), 0, -Math.sin(a)), out = new THREE.Vector3(Math.sin(a), 0, Math.cos(a)); let prev = new THREE.Vector3(...dome(r, a, top));
        for (let i = 1; i <= n; i++) { const y = top - len * i / n, p = new THREE.Vector3(...dome(r, a, y)).addScaledVector(side, Math.sin(i * .9 + a * 5) * .035); tri(prev.clone().addScaledVector(side, .009), prev.clone().addScaledVector(side, -.009), p, 0x4a5a2c, 1);
          const e = i % 2 ? 1 : -1, L = .24 * (1.15 - i / n * .4) * (.85 + rnd() * .3), dir = side.clone().multiplyScalar(e * .7).add(new THREE.Vector3(0, -.75, 0)).addScaledVector(out, (rnd() - .5) * .5).normalize(), wv = new THREE.Vector3().crossVectors(dir, out).normalize().multiplyScalar(L * .34), mid = p.clone().addScaledVector(dir, L * .62).addScaledVector(out, .022), tip = p.clone().addScaledVector(dir, L), col = rnd() < .65 ? main : hues[Math.floor(rnd() * 6)];
          for (const [e2, k] of [[1, .92], [-1, 1.16]] as const) { const q1 = p.clone().addScaledVector(dir, L * .24).addScaledVector(wv, e2 * .85), q2 = p.clone().addScaledVector(dir, L * .56).addScaledVector(wv, e2 * .92).addScaledVector(out, .012), m1 = p.clone().addScaledVector(dir, L * .3).addScaledVector(out, .022); tri(p, q1, m1, col, k); tri(m1, q1, q2, col, k * 1.04); tri(m1, q2, mid, col, k); tri(mid, q2, tip, col, k * 1.08); } prev = p; } };
      for (let s = 1; s < 16; s++) for (let k = 0; k < 2; k++) { const a = s * STEP_A + (k - .5) * .2 + (rnd() - .5) * .07; vine(a, 4.36, 3.1, .45 + rnd() * (s > 4 && s < 12 ? .65 : .9), hues[(s * 2 + k) % 6]); }
      for (const [a, len] of [[-.4, 1.35], [-.5, .95], [-.64, 1.55], [-.72, .8], [-.98, 1.25], [-1.08, .85], [-1.22, .7], [-1.34, 1.4], [-1.46, .9], [.42, 1.1], [.54, 1.6], [.95, .9], [1.03, 1.3], [1.3, 1.2], [1.75, .8], [-1.9, .9], [-2.2, 1.1]] as const) vine(a, 4.97, 3.06, len, hues[Math.floor(rnd() * 6)]);
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.computeVertexNormals(); g.applyMatrix4(f.M);
      const m = mover(ctx, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, emissive: 0x14180a }), 'vines', `{ float hang = max( 0., ${(S.y + 3.1).toFixed(2)} - position.y ); float w = sin( uTime * 1.5 + position.x * 1.7 + position.z * 1.3 ) * .7 + sin( uTime * 2.7 + position.x * 4. ) * .3; transformed.x += w * hang * .032 * uWind; transformed.z += w * hang * .024 * uWind; }`);
      const o = new THREE.Mesh(g, m); o.name = 'vines'; o.receiveShadow = true; ctx.scene.add(o); }

    const addMat = () => new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false });
    const spotsM = addMat(), shaftM = addMat();
    { const list: THREE.BufferGeometry[] = [];
      for (let i = 0; i < 44; i++) { const a = rnd() * 6.283, d = Math.sqrt(rnd()) * 4.2, x = Math.cos(a) * d, z = Math.sin(a) * d, onBench = Math.abs(x) > .85 && Math.abs(x) < 2.7 && ROWS.some(r => Math.abs(z - r) < .16); const rr = .12 + rnd() * .3; list.push(discGeo(rr, rr * (.55 + rnd() * .5), 0xffd27a, .18 + rnd() * .22).rotateY(rnd() * 3).translate(x, onBench ? FL + .43 : FL + .02 + rnd() * .004, z)); }
      const g = mergeGeometries(list)!; g.applyMatrix4(f.M); const o = new THREE.Mesh(g, spotsM); o.name = 'sun spots'; o.renderOrder = 1; root.add(o); }
    const sun = new THREE.Vector3(-.475, .67, .572);
    { const P: number[] = [], C: number[] = [], c = new THREE.Color(0xffe2a0);
      for (const [x, z, w] of [[-.6, -.8, .55], [1.5, -.1, .4], [-2.2, -2.0, .45], [.5, -2.6, .3]]) { const foot = new THREE.Vector3(x, FL, z), head = foot.clone().addScaledVector(sun, 4.6), side = new THREE.Vector3(sun.z, 0, -sun.x).normalize().multiplyScalar(w / 2);
        const q = [head.clone().sub(side), head, head.clone().add(side), foot.clone().sub(side), foot, foot.clone().add(side)], al = [0, .0, 0, 0, .1, 0], mid = q.map(v => v.clone()); const M1 = head.clone().lerp(foot, .5);
        const pts = [mid[0], mid[1], mid[2], M1.clone().sub(side), M1, M1.clone().add(side), mid[3], mid[4], mid[5]], a9 = [0, 0, 0, 0, .12, 0, 0, al[4] * .3, 0];
        for (const i of [0, 3, 1, 1, 3, 4, 1, 4, 2, 2, 4, 5, 3, 6, 4, 4, 6, 7, 4, 7, 5, 5, 7, 8]) { P.push(pts[i].x, pts[i].y, pts[i].z); C.push(c.r, c.g, c.b, a9[i]); } }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 4)); g.applyMatrix4(f.M); const o = new THREE.Mesh(g, shaftM); o.name = 'light shafts'; o.renderOrder = 4; root.add(o); }
    { const g = new THREE.OctahedronGeometry(.008), m = new THREE.InstancedMesh(g, mover(ctx, new THREE.MeshBasicMaterial({ color: 0xfff0c0, transparent: true, opacity: .75, depthWrite: false }), 'dust', `{ vec3 o = instanceMatrix[3].xyz; float ph = o.x * 7. + o.z * 5. + o.y * 3.; transformed += vec3( sin( uTime * .31 + ph ) * .28, sin( uTime * .23 + ph * 2. ) * .22, cos( uTime * .27 + ph ) * .28 ); transformed *= 1.; }`), 90), T = new THREE.Matrix4();
      for (let i = 0; i < 90; i++) { const a = rnd() * 6.283, d = Math.sqrt(rnd()) * 3.6, p = W(Math.cos(a) * d, FL + .3 + rnd() * 2.8, Math.sin(a) * d); m.setMatrixAt(i, T.makeTranslation(...p)); }
      m.name = 'dust'; m.computeBoundingSphere(); m.boundingSphere!.radius += 1; root.add(m); }

    for (let s = 1; s < 16; s++) { const a = s * STEP_A, p = W(...dome(4.68, a, 0)); ctx.solid.box(p[0], p[2], 1.9, .34, TURN + a, S.y - 1, S.y + 5); }
    for (const e of [-1, 1]) { const j = W(...dome(4.74, e * STEP_A / 2, 0)), q = W(e * 1.05, 0, 5.45); ctx.solid.circle(j[0], j[2], .13); ctx.solid.circle(q[0], q[2], .15); }
    { const c = W(0, 0, 0); ctx.solid.floorFn({ x0: c[0] - 4.85, z0: c[2] - 4.85, x1: c[0] + 4.85, z1: c[2] + 4.85 }, (x, z) => Math.hypot(x - c[0], z - c[2]) < 4.82 ? S.y + FL : null);
      const p = W(0, 0, 5.1), r = W(0, 0, 6.5); ctx.solid.floor(p[0], p[2], 2.3, 1.25, TURN, S.y + FL); ctx.solid.floor(r[0], r[2], 2.35, 1.6, TURN, S.y + FL, S.y);
      for (const e of [-1, 1]) { const q = W(e * 1.38, 0, 6.1); ctx.solid.box(q[0], q[2], .2, 2.2, TURN, S.y - 1, S.y + .4); } }

    ctx.marks.circle(S.x, S.z, 7.6, 'short'); ctx.marks.circle(S.x, S.z, 5.35, 'none');
    const way = (pts: [number, number][]) => { for (let i = 0; i + 1 < pts.length; i++) { const [ax, az] = pts[i], [cx, cz] = pts[i + 1], n = Math.ceil(Math.hypot(cx - ax, cz - az) / .6); for (let k = 0; k <= n; k++) ctx.marks.circle(ax + (cx - ax) * k / n, az + (cz - az) * k / n, .85 + Math.sin(k * 1.7 + i) * .12, 'dirt'); } };
    const xz = (x: number, z: number): [number, number] => { const p = W(x, 0, z); return [p[0], p[2]]; };
    way([xz(0, 7.3), xz(0, 8.6), xz(3.4, 8.8), xz(10, 7.6), xz(18, 3), [-112, 160]]); way([xz(0, 8.6), xz(-5, 10.6), [-84, 178]]);
    { const r = W(0, 0, 6.6); ctx.marks.box(r[0], r[2], 2.7, 1.9, TURN, 'dirt'); }
    for (const [x, z, s] of [[-1.75, 6.55, 1.05], [-2.55, 5.6, .85], [1.55, 7.15, .8], [3.15, 5.25, 1], [-4.6, 3.3, 1.1]]) { const p = W(x, 0, z); pot(f, [x, 0, z], s * 1.15); posy(f, x, .35 * s * 1.15, z, s); ctx.solid.circle(p[0], p[2], .22 * s, S.y - 1, S.y + .6); }
    for (let i = 0; i < 64; i++) { const a = rnd() * 6.283, r = 5.35 + rnd() * .7, x = Math.sin(a) * r, z = Math.cos(a) * r; if (z > 3.8 && Math.abs(x) < 2.6) continue; const p = W(x, 0, z); i % 8 === 0 ? ctx.plants.flowers(p[0], p[2], { s: .1, kind: i % 16 === 0 ? 1 : 0 }) : i % 2 === 1 ? ctx.plants.tuft(p[0], p[2], { s: .3 + rnd() * .22 }) : i % 6 === 0 && ctx.plants.fern(p[0], p[2], { s: .4 + rnd() * .25, kind: 0 }); }

    for (let i = 0; i < 6; i++) {
      const x = 7.6 + i * 1.6, z = -.2 - i * .12, len = 5.6 - (i % 2) * .5, g = new Frame(b, W(x, 0, z), TURN + 2.08);
      for (const e of [-1, 1]) { g.box(wd, .18, .3, len, [e * .37, .12, 0], [0, 0, e * .05], i % 2 ? 0xd8925a : 0xe8a868, .04); g.box(wd, .86, .3, .12, [0, .12, e * len / 2], [0, 0, 0], 0xc8844e, .03); for (const s of [-1, 1]) g.box(wd, .13, .46, .13, [e * .42, .17, s * len / 2], [0, 0, 0], dark, .03); }
      g.box(flat, .62, .22, len - .06, [0, .09, 0], [0, 0, 0], 0x5a3a26, .05);
      for (let k = 0; k < 9; k++) { const zz = -len / 2 + .3 + k * (len - .6) / 8 + (rnd() - .5) * .1; if (rnd() < .42) sticks(g, (rnd() - .5) * .2, .17, zz, .55 + rnd() * .25); else if (rnd() < .6) for (let n = 0; n < 4; n++) g.add(flat, leafGeo(.13 + rnd() * .08, .05, .006), [(rnd() - .5) * .16, .18, zz + (rnd() - .5) * .1], [(rnd() - .5) * 1.2, rnd() * 6, (rnd() - .5) * 1.2], rnd() < .5 ? 0x6fae3c : 0x8cc44a); }
      const c = W(x, 0, z); ctx.solid.box(c[0], c[2], .82, len + .1, TURN + 2.08, S.y - 1, S.y + .45); ctx.marks.box(c[0], c[2], 1.05, len + .5, TURN + 2.08, 'short');
    }

    const cf = (fw: number, rt: number): [number, number] => xz(-3.2 + .242 * fw + .97 * rt, 12.8 - .97 * fw + .242 * rt);
    const tree = (fw: number, rt: number, s: number, kind: number, fir = false) => { const [x, z] = cf(fw, rt); if (Math.hypot(x - S.x, z - S.z) < 9) return; fir ? ctx.plants.fir(x, z, { s, kind }) : ctx.plants.tree(x, z, { s, kind }); };
    for (const [fw, rt, s, k] of [[34, 7.8, 11.5, 1], [30, 10.9, 13.5, 1], [43, 7.6, 9.5, 1], [60, 25.5, 11, 2], [66, 32, 12, 2], [72, 22, 10, 2], [52, 33, 12, 1], [80, 12, 11, 2]]) tree(fw, rt, s, k, true);
    for (const [fw, rt, s, k] of [[55, -28, 12, 3], [57, -23.5, 11, 3], [54, -19, 10, 3], [58, -14, 10, 3], [62, -34, 13, 3], [64, -26, 13, 3], [45, -2.4, 25, 3], [48, -5.2, 17, 3]]) tree(fw, rt, s, k);
    for (let i = 0; i < 16; i++) { const fw = 84 + rnd() * 30, rt = (rnd() - .5) * 120; rnd() < .65 ? tree(fw, rt, 8 + rnd() * 7, rnd() < .4 ? 2 : 1, true) : tree(fw, rt, 7 + rnd() * 5, 0); }
    for (let i = 0; i < 40; i++) { const a = rnd() * 6.283, d = 11 + rnd() * 14, x = S.x + Math.cos(a) * d, z = S.z + Math.sin(a) * d, lx = (x - S.x) * CT - (z - S.z) * ST, lz = (x - S.x) * ST + (z - S.z) * CT; if (lz > 3 && Math.abs(lx) < 11 || lx > 4 && lx < 19 && lz < 6 && lz > -10) continue; i % 4 === 0 ? ctx.plants.bush(x, z, { s: .8 + rnd() * .9, kind: i % 8 === 0 ? 3 : 0 }) : ctx.plants.flowers(x, z, { s: .5 + rnd() * 1.1, kind: [0, 1, 0, 3][i % 4] }); }

    { const list: THREE.BufferGeometry[] = [], face = Math.atan2(W(-3.6, 0, 14.5)[0] - S.x, W(-3.6, 0, 14.5)[2] - S.z), col = new THREE.Color(0xcfe4ea);
      for (const [fw, rt, y, w, h, a] of [[37, -12, 2.5, 22, 7, .5], [36, 14, 3, 20, 8, .42], [52, -30, 5, 30, 12, .55], [50, 6, 5, 34, 11, .5], [58, 34, 6, 30, 13, .55], [66, -8, 8, 46, 15, .5], [48, -22, 5, 30, 10, .6], [76, 22, 9, 52, 17, .7], [82, -28, 10, 56, 19, .75], [100, 0, 15, 95, 24, .8]]) {
        const g = new THREE.CircleGeometry(1, 24), C: number[] = []; for (let i = 0; i < g.attributes.position.count; i++) C.push(col.r, col.g, col.b, i === 0 ? a : 0); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 4)); const [x, z] = cf(fw, rt); g.scale(w, h, 1).rotateY(face).translate(x, S.y + y, z); list.push(g); }
      const o = new THREE.Mesh(mergeGeometries(list)!, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, fog: false })); o.name = 'mist among the trees'; o.renderOrder = 1; root.add(o); }

    b.finish(); inn.finish(); for (const o of root.children) if (o instanceof THREE.Group) o.traverse(m => { m.castShadow = false; });
    return {
      near: [root],
      update(t) { spotsM.opacity = .82 + Math.sin(t * .9) * .12 + Math.sin(t * 2.3) * .06; shaftM.opacity = .8 + Math.sin(t * .5) * .2; },
    };
  },
};
export default place;
