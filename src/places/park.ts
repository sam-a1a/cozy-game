import * as THREE from 'three';
import type { PlaceModule, V3, Ctx } from '../core/ctx';
import { PLACES } from '../core/map';
import { Batch, paintMat, shinyMat, softBox } from '../kit/build';
import { blotches, paint, rgb, wood } from '../kit/paint';
import { crag, rockMat } from '../kit/rock';

const S = PLACES.park, TAU = Math.PI * 2;
const at = (x: number, y: number, z: number): V3 => [S.x + x, S.y + y, S.z + z];
const CAM = at(-.6, 1.75, 8.5), LOOK = at(-.6 + Math.sin(.14) * 10, 1.22, 8.5 - Math.cos(.14) * 10);

const rockTex = () => paint('park rock', 512, 512, (g, w, h, rnd) => {
  g.fillStyle = '#d5cbbb'; g.fillRect(0, 0, w, h); blotches(g, w, h, rnd, 90, 20, 110, .13, '110,92,78', '255,248,232'); g.lineCap = 'round';
  for (let i = 0; i < 46; i++) { let x = rnd() * w, y = rnd() * h; const d = rnd() < .65; g.strokeStyle = d ? `rgba(92,70,58,${.18 + rnd() * .24})` : `rgba(255,250,236,${.2 + rnd() * .2})`; g.lineWidth = 1.5 + rnd() * 4; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 4; k++) { x += (rnd() - .5) * 26; y += 10 + rnd() * 34; g.lineTo(x, y); } g.stroke(); }
}, { metres: 3 });
const turfTex = () => paint('park turf', 512, 512, (g, w, h, rnd) => {
  g.fillStyle = '#5d7c31'; g.fillRect(0, 0, w, h); blotches(g, w, h, rnd, 80, 24, 100, .24, '38,66,24', '162,166,70'); g.lineCap = 'round';
  for (let i = 0; i < 3200; i++) { const x = rnd() * w, y = rnd() * h, l = 6 + rnd() * 16, a = -1.57 + (rnd() - .5) * 1.4; g.strokeStyle = rnd() < .5 ? `rgba(52,90,28,${.25 + rnd() * .35})` : `rgba(172,190,82,${.2 + rnd() * .35})`; g.lineWidth = 1.5 + rnd() * 2.5; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
}, { metres: 4 });
const atlasTex = () => paint('park atlas', 512, 512, (g, _w, _h, rnd) => {
  g.fillStyle = '#b9402f'; g.fillRect(0, 0, 320, 512); blotches(g, 320, 512, rnd, 30, 20, 80, .07);
  g.save(); g.beginPath(); g.rect(0, 0, 320, 512); g.clip(); g.strokeStyle = '#f0c873'; g.lineWidth = 8; g.strokeRect(20, 20, 280, 452); g.setLineDash([14, 12]); g.lineWidth = 4; g.strokeRect(36, 36, 248, 420);
  g.setLineDash([]); g.fillStyle = '#f7efdc'; g.beginPath(); g.moveTo(40, 392); g.quadraticCurveTo(100, 330, 135, 250); g.quadraticCurveTo(148, 226, 160, 222); g.quadraticCurveTo(174, 228, 188, 256); g.lineTo(206, 292); g.lineTo(226, 270); g.quadraticCurveTo(252, 330, 282, 392); g.closePath(); g.fill();
  g.fillStyle = '#b9402f'; g.beginPath(); g.moveTo(124, 280); g.lineTo(142, 292); g.lineTo(156, 272); g.lineTo(170, 296); g.lineTo(196, 280); g.lineTo(188, 256); g.quadraticCurveTo(174, 228, 160, 222); g.quadraticCurveTo(148, 226, 135, 250); g.closePath(); g.globalAlpha = .28; g.fill(); g.globalAlpha = 1;
  g.fillStyle = '#f7efdc'; g.beginPath(); g.moveTo(108, 168); g.quadraticCurveTo(112, 70, 160, 66); g.quadraticCurveTo(208, 70, 212, 168); g.closePath(); g.fill(); g.beginPath(); g.roundRect(92, 162, 136, 30, 15); g.fill(); g.fillStyle = '#e2a53c'; g.fillRect(110, 140, 100, 16);
  g.fillStyle = '#f0c873'; for (let i = 0; i < 5; i++) { g.beginPath(); g.arc(80 + i * 40, 430, 8, 0, TAU); g.fill(); } g.restore();
  g.fillStyle = '#e9dcb8'; g.fillRect(320, 0, 192, 192); blotches(g, 512, 192, rnd, 0, 1, 2, 0); for (let i = 0; i < 14; i++) { g.fillStyle = `rgba(150,110,60,${rnd() * .14})`; g.beginPath(); g.arc(330 + rnd() * 170, 10 + rnd() * 170, 6 + rnd() * 22, 0, TAU); g.fill(); }
  g.strokeStyle = 'rgba(70,52,40,.6)'; g.lineWidth = 5; g.lineCap = 'round'; for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(348, 82 + i * 26); for (let x = 348; x < 470 - i * 14; x += 14) g.lineTo(x + 8, 82 + i * 26 + (rnd() - .5) * 8); g.stroke(); }
  g.fillStyle = '#a8483a'; g.fillRect(448, 14, 48, 56); g.fillStyle = '#e9dcb8'; g.beginPath(); g.arc(472, 42, 13, 0, TAU); g.fill(); g.strokeStyle = '#c9b88e'; g.lineWidth = 6; g.strokeRect(323, 3, 186, 186);
  const q = g.createRadialGradient(416, 352, 6, 416, 352, 92); q.addColorStop(0, 'rgba(255,255,255,.9)'); q.addColorStop(.45, 'rgba(255,255,255,.45)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.clearRect(320, 256, 192, 192); g.fillStyle = q; g.fillRect(320, 256, 192, 192);
}, { repeat: false });
const region = (g: THREE.BufferGeometry, x: number, y: number, w: number, h: number) => { const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, (x + u.getX(i) * w) / 512, 1 - (y + (1 - u.getY(i)) * h) / 512); return g; };
const damTex = () => paint('park dam', 512, 512, (g, w, h, rnd) => {
  g.fillStyle = '#eae5d8'; g.fillRect(0, 0, w, h); blotches(g, w, h, rnd, 50, 30, 130, .07, '130,120,100', '255,253,244');
  for (let i = 0; i < 4; i++) { g.fillStyle = 'rgba(120,108,92,.3)'; g.fillRect(0, i * 128, w, 4); g.fillStyle = 'rgba(255,255,248,.5)'; g.fillRect(0, i * 128 + 4, w, 4); for (let k = 0; k < 4; k++) { g.fillStyle = 'rgba(120,108,92,.18)'; g.fillRect((k * 128 + (i % 2) * 64) % w, i * 128, 3, 128); } }
  for (let i = 0; i < 40; i++) { const x = rnd() * w, y = rnd() * h, l = 40 + rnd() * 200, q = g.createLinearGradient(0, y, 0, y + l); q.addColorStop(0, `rgba(112,104,84,${.12 + rnd() * .18})`); q.addColorStop(1, 'rgba(112,104,84,0)'); g.fillStyle = q; const W = 3 + rnd() * 12; g.fillRect(x, y, W, l); g.fillRect(x, y - h, W, l); }
}, { metres: 12 });
const veilTex = () => paint('park veil', 256, 512, (g, w, h, rnd) => {
  g.clearRect(0, 0, w, h); for (let i = 0; i < 300; i++) { const x = 14 + rnd() * (w - 28), y = rnd() * h, l = 60 + rnd() * 190, edge = Math.min(1, Math.min(x, w - x) / 60), W = 3 + rnd() * 13; for (const o of [-h, 0]) { const q = g.createLinearGradient(0, y + o, 0, y + o + l); q.addColorStop(0, 'rgba(255,255,255,0)'); q.addColorStop(.6, `rgba(255,255,255,${(.45 + rnd() * .4) * edge})`); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(x - W / 2, y + o, W, l); } }
});

const M = new THREE.Matrix4(), N = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler();
function thing(b: Batch, x: number, y: number, z: number, ry = 0) {
  const base = new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z);
  const o = {
    add(m: THREE.Material, g: THREE.BufferGeometry, p: V3 = [0, 0, 0], r: V3 = [0, 0, 0], tint = 0xffffff, s: V3 = [1, 1, 1]) { N.compose(new THREE.Vector3(...p), Q.setFromEuler(E.set(...r)), new THREE.Vector3(...s)); b.put(m, g, M.multiplyMatrices(base, N), tint); return o; },
    box(m: THREE.Material, w: number, h: number, d: number, p: V3, r: V3 = [0, 0, 0], tint = 0xffffff, bev = .02) { return o.add(m, b.uv(m, softBox(w, h, d, bev)), p, r, tint); },
    pole(m: THREE.Material, A: V3, B: V3, r0: number, r1 = r0, tint = 0xffffff, n = 8) { const a = new THREE.Vector3(...A), d = new THREE.Vector3(...B).sub(a), L = d.length(); N.compose(a.addScaledVector(d, .5), Q.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()), new THREE.Vector3(1, 1, 1)); b.put(m, new THREE.CylinderGeometry(r1, r0, L, n, 1), M.multiplyMatrices(base, N), tint); return o; },
    curve(m: THREE.Material, pts: V3[], r: number, tint = 0xffffff, n = 12) { b.put(m, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), n, r, 5), base, tint); return o; },
  };
  return o;
}
const lathe = (pts: [number, number][], n = 16) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), n);
const ball = (r: number, d = 1) => new THREE.IcosahedronGeometry(r, d);
function lump(rnd: () => number, w: number, h: number, d: number) { const g = softBox(w, h, d, Math.min(w, h, d) * .28), p = g.attributes.position, k = rnd() * 9; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), n = Math.sin(x * 7 + k) * Math.sin(y * 9 + k * 2) * Math.sin(z * 8 + k * 3); p.setXYZ(i, x * (1 + n * .22), y * (1 + n * .25), z * (1 + n * .22)); } g.computeVertexNormals(); return g; }

function boulder(rnd: () => number, w: number, h: number, d: number) {
  const g = new THREE.IcosahedronGeometry(.62, 1), p = g.attributes.position, cuts = Array.from({ length: 7 }, () => ({ n: new THREE.Vector3(rnd() - .5, rnd() - .5, rnd() - .5).normalize(), d: .4 + rnd() * .14 })), q = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { q.fromBufferAttribute(p, i); for (const c of cuts) { const e = q.dot(c.n) - c.d; if (e > 0) q.addScaledVector(c.n, -e * .9); } p.setXYZ(i, q.x * w, q.y * h, q.z * d); }
  g.computeVertexNormals(); return g;
}

const place: PlaceModule = {
  views: {
    main: { pos: CAM, look: LOOK, fov: 50, mood: 'day' },
    bench: { pos: at(-1.8, 1.2, .8), look: at(-4.8, .8, -4), fov: 55, mood: 'day' },
    chest: { pos: at(2.6, 1.2, 2.4), look: at(4.6, .45, -1.2), fov: 55, mood: 'day' },
    lamp: { pos: at(-.4, 1.2, 1), look: at(-2.6, 3.9, -2.9), fov: 55, mood: 'day' },
    dam: { pos: at(1, 1.3, -4.5), look: at(30, 9, -100), fov: 55, mood: 'day' },
    gate: { pos: at(-.5, 1.3, 4.5), look: at(3.2, .9, 13), fov: 60, mood: 'day' },
    hill: { pos: at(2, 1.3, 1), look: at(-16, 2.6, -15), fov: 60, mood: 'day' },
  },
  build(ctx) {
    const near = new Batch(ctx.scene, 'park', [S.x, S.y, S.z]);
    const mats = {
      wood: paintMat({ map: wood(0x86624c, 4) }), rock: paintMat({ map: rockTex() }), turf: paintMat({ map: turfTex() }), paint: paintMat(),
      sheet: paintMat({ map: atlasTex() }),
      lamp: paintMat({ color: 0xfff0c4, glow: 0xffc766, glowPower: .45 }),
      gold: shinyMat({ color: 0xf2c04c, metal: .75, rough: .3, glow: 0x6a4a10, glowPower: .5 }), glass: shinyMat({ color: 0xd89a50, clear: .7, rough: .12 }),
    };
    const update: ((t: number, dt: number) => void)[] = [];
    lampPost(ctx, near, mats, update); furniture(ctx, near, mats); walls(ctx, near, mats); hillside(ctx, near, mats); garden(ctx, near, mats);
    near.finish();
    const far = new Batch(ctx.scene, 'park-dam'); dam(ctx, far, mats, update); village(ctx, far, mats); far.finish(false);
    return { near: [near.group], update(t, dt) { for (const f of update) f(t, dt); } };
  },
};
export default place;
type Mats = Record<'wood' | 'rock' | 'turf' | 'paint' | 'sheet' | 'lamp' | 'gold' | 'glass', THREE.Material>;
const IRON = 0x3f7358, IRON2 = 0x5b9474, IRON0 = 0x2c5140;

function lampPost(ctx: Ctx, b: Batch, m: Mats, update: ((t: number, dt: number) => void)[]) {
  const x = -2.4, z = -2.9, o = thing(b, x, 0, z, -.13), rnd = ctx.random(11);
  ctx.solid.circle(S.x + x, S.z + z, .42); ctx.marks.circle(S.x + x, S.z + z, .55);
  o.add(m.rock, lathe([[0, 0], [.58, 0], [.56, .12], [.44, .16], [.42, .2], [0, .2]], 8), [0, 0, 0], [0, 0, 0], 0xc9bda8);
  o.add(m.paint, lathe([[0, .18], [.36, .18], [.37, .28], [.27, .34], [.22, .72], [.27, .78], [.27, .86], [.17, .94], [.135, 1.1], [0, 1.1]], 8), [0, 0, 0], [0, 0, 0], IRON);
  o.add(m.paint, lathe([[.13, 1.05], [.11, 3], [.09, 5.05], [0, 5.05]], 10), [0, 0, 0], [0, 0, 0], IRON);
  for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; o.pole(m.paint, [Math.cos(a) * .128, 1.15, Math.sin(a) * .128], [Math.cos(a) * .092, 4.9, Math.sin(a) * .092], .014, .012, IRON2, 4); }
  for (const [y, r] of [[1.14, .17], [1.7, .15], [3, .14], [4.45, .125], [5.05, .13]]) { o.add(m.paint, new THREE.TorusGeometry(r, .032, 6, 14), [0, y, 0], [Math.PI / 2, 0, 0], IRON2); }
  o.box(m.paint, 1.56, .085, .085, [0, 4.8, 0], [0, 0, 0], IRON);
  for (const s of [-1, 1]) {
    o.curve(m.paint, [[s * .09, 4.25, 0], [s * .34, 4.46, 0], [s * .62, 4.72, 0], [s * .74, 4.8, 0]], .028, IRON);
    o.add(m.paint, new THREE.TorusGeometry(.13, .022, 5, 14, 5), [s * .3, 4.66, 0], [0, 0, s > 0 ? 1.2 : 3.6], IRON2);
    const X = s * .76, Y = 4.84;
    o.add(m.paint, lathe([[0, 0], [.06, 0], [.08, .09], [.2, .14], [.21, .18], [0, .18]], 6), [X, Y, 0], [0, 0, 0], IRON);
    o.add(m.lamp, new THREE.CylinderGeometry(.25, .17, .42, 6, 1), [X, Y + .39, 0], [0, 0, 0], 0xffffff);
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; o.pole(m.paint, [X + Math.sin(a) * .18, Y + .18, Math.cos(a) * .18], [X + Math.sin(a) * .262, Y + .61, Math.cos(a) * .262], .018, .018, IRON0, 4); }
    o.add(m.paint, lathe([[0, 0], [.33, 0], [.34, .04], [.17, .17], [.12, .2], [.1, .27], [.03, .3], [0, .3]], 6), [X, Y + .6, 0], [0, 0, 0], IRON);
    o.add(m.paint, ball(.055), [X, Y + .95, 0], [0, 0, 0], IRON2); o.pole(m.paint, [X, Y + .97, 0], [X, Y + 1.12, 0], .018, .004, IRON2, 4);
    for (const y of [4.34, 2.9]) { o.pole(m.paint, [s * .08, y, 0], [s * 1.14, y, 0], .026, .026, IRON0, 6); o.add(m.paint, ball(.05), [s * 1.16, y, 0], [0, 0, 0], 0xd8b25a); }
  }
  const flags: THREE.BufferGeometry[] = [];
  for (const s of [-1, 1]) { const g = region(new THREE.PlaneGeometry(.93, 1.42, 8, 10), 0, 0, 320, 484), p = g.attributes.position, w = new Float32Array(p.count); for (let i = 0; i < p.count; i++) { const k = .5 - p.getY(i) / 1.42; w[i] = Math.sin(Math.PI * Math.min(1, k * .93)) * .7 + k * .3; if (k > .99) p.setY(i, p.getY(i) + (Math.abs(p.getX(i)) < .06 ? .1 : 0)); } g.setAttribute('aSway', new THREE.BufferAttribute(w, 1)); g.translate(s * .61, 3.62, 0); flags.push(g); }
  const clothMat = new THREE.MeshLambertMaterial({ map: atlasTex(), side: THREE.DoubleSide, emissive: 0x1a0a08, color: 0xc09a94 });
  clothMat.onBeforeCompile = sh => { sh.uniforms.uTime = ctx.uTime; sh.uniforms.uWind = ctx.uWind; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aSway; uniform float uTime, uWind;').replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat fw = sin( uTime * 2.3 - position.y * 3.2 + position.x * 2.4 ) + .4 * sin( uTime * 4.1 + position.y * 7. + position.x * 5. ); transformed.z += fw * .085 * aSway * uWind; transformed.x += sin( uTime * 1.6 + position.y * 2. ) * .025 * aSway * uWind;'); };
  for (const g of flags) { const c = new THREE.Mesh(g, clothMat); c.position.set(x, 0, z); c.rotation.y = -.13; c.castShadow = true; c.name = 'park flags'; b.group.add(c); }
  o.pole(m.paint, [0, 5.05, 0], [0, 5.36, 0], .045, .045, IRON);
  o.add(m.paint, lathe([[0, 0], [.1, .0], [.27, .08], [.31, .17], [.25, .18], [.14, .1], [0, .08]], 12), [0, 5.32, 0], [0, 0, 0], 0x8b6a42);
  for (let i = 0; i < 34; i++) { const a = rnd() * TAU, r = .24 + rnd() * .1, y = 5.36 + rnd() * .14, d = a + 1.3 + rnd() * .5; o.pole(m.paint, [Math.cos(a) * r, y, Math.sin(a) * r], [Math.cos(a) * r + Math.cos(d) * .2, y + (rnd() - .4) * .1, Math.sin(a) * r + Math.sin(d) * .2], .011, .007, [0x8a6238, 0xb08a55, 0x6e4e30][i % 3], 4); }
  for (let i = 0; i < 12; i++) { const a = i / 12 * TAU + rnd() * .4, down = i % 2, r = down ? .34 + rnd() * .05 : .23 + rnd() * .06; o.add(m.sheet, region(new THREE.BoxGeometry(.27, .2, .008), 320, 0, 192, 192), [Math.cos(a) * r, (down ? 5.4 : 5.53) + rnd() * .05, Math.sin(a) * r], [down ? .2 + rnd() * .4 : -.3 - rnd() * .4, Math.PI / 2 - a, (rnd() - .5) * 1.1], [0xffffff, 0xf6e8c4, 0xe2cc9e][i % 3]); }
  o.add(m.paint, ball(.05), [.06, 5.45, -.03], [0, 0, 0], 0xcfe4ea, [1, 1.3, 1]); o.add(m.paint, ball(.05), [-.07, 5.45, .05], [0, 0, 0], 0xcfe4ea, [1, 1.3, 1]);
  const bird = new Batch(b.group, 'park bird'), k = thing(bird, 0, 0, 0);
  k.add(m.paint, ball(.1), [0, .11, 0], [.3, 0, 0], 0x3f8fe0, [.85, .9, 1.2]).add(m.paint, ball(.07), [0, .22, .09], [0, 0, 0], 0x55a8f0).add(m.paint, ball(.07), [0, .085, .05], [0, 0, 0], 0xf4e2b8, [.9, .9, 1.1]);
  k.add(m.paint, new THREE.ConeGeometry(.025, .08, 6), [0, .215, .18], [1.5, 0, 0], 0xf2a330).add(m.paint, ball(.012), [.045, .245, .135], [0, 0, 0], 0x14141c).add(m.paint, ball(.012), [-.045, .245, .135], [0, 0, 0], 0x14141c);
  k.box(m.paint, .07, .018, .18, [0, .1, -.18], [-.45, 0, 0], 0x2a66b8, .006); for (const s of [-1, 1]) { k.box(m.paint, .025, .08, .17, [s * .09, .13, -.02], [.35, 0, s * .25], 0x2a70c8, .008); k.pole(m.paint, [s * .035, .03, .0], [s * .035, -.04, .02], .007, .007, 0xc07830, 4); }
  bird.finish(); bird.group.position.set(x + .24, 5.53, z + .2); bird.group.scale.setScalar(1.35);
  update.push(t => { const h = Math.max(0, Math.sin(t * 3.4)) * (Math.sin(t * .9) > -.2 ? 1 : 0); bird.group.position.y = 5.53 + h * h * .16; bird.group.rotation.y = .5 + Math.sin(t * .9) * .9; bird.group.rotation.x = Math.sin(t * 6.8) * .12; });
}

function furniture(ctx: Ctx, b: Batch, m: Mats) {
  const rnd = ctx.random(23);
  { const x = -4.55, z = -3.4, ry = .28, o = thing(b, x, 0, z, ry), W = 2.5;
    for (let i = 0; i < 4; i++) o.box(m.wood, W, .065, .145, [0, .47 + Math.sin(i * 1.05) * .012, .28 - i * .165], [0, (rnd() - .5) * .012, (rnd() - .5) * .008], [0xf0d2b0, 0xe2bc94, 0xffe0bc, 0xd8ae86][i], .02);
    for (let i = 0; i < 3; i++) o.box(m.wood, W, .155, .055, [0, .68 + i * .19, -.32 - i * .045], [-.22, 0, (rnd() - .5) * .012], [0xffe0bc, 0xe6c29a, 0xf2d4ae][i], .022);
    for (const s of [-1, 1]) { const X = s * (W / 2 - .17), C = 0x36453f;
      o.curve(m.paint, [[X, .02, .42], [X, .1, .3], [X, .3, .27], [X, .46, .31]], .034, C).curve(m.paint, [[X, .02, -.46], [X, .24, -.3], [X, .46, -.28], [X, .75, -.36], [X, 1.12, -.46]], .036, C).curve(m.paint, [[X, .43, .33], [X, .42, 0], [X, .43, -.28]], .032, C).curve(m.paint, [[X, .22, .28], [X, .34, 0], [X, .22, -.33]], .022, C);
      o.curve(m.paint, [[X, .47, .33], [X, .66, .37], [X, .73, .18], [X, .72, -.34]], .033, C).add(m.paint, new THREE.TorusGeometry(.055, .022, 5, 12, 5), [X, .675, .34], [0, Math.PI / 2, 0], C);
      for (const [y, zz] of [[.51, .28], [.51, -.21], [.68, -.29], [1.06, -.375]]) o.add(m.paint, ball(.022, 0), [X, y, zz], [0, 0, 0], 0x8f9a92);
    }
    o.box(m.paint, .52, .1, .42, [-.62, .57, .02], [0, .2, 0], 0xb8433a, .05).box(m.paint, .535, .03, .1, [-.62, .578, .02], [0, .2, 0], 0xefd9a4, .012).box(m.paint, .535, .032, .03, [-.62, .582, .02], [0, .2, 0], 0x2f6f78, .01);
    o.add(m.paint, lathe([[0, .3], [.09, .29], [.15, .22], [.17, .05], [.175, 0], [0, 0]], 14), [.55, .5, -.04], [0, 0, -.06], 0xc7a57a).add(m.paint, lathe([[.175, 0], [.2, .015], [.195, .075], [.17, .08]], 14), [.55, .5, -.04], [0, 0, -.06], 0x8a5a3a);
    ctx.solid.box(S.x + x, S.z + z, 2.35, .85, ry); ctx.marks.box(S.x + x, S.z + z + .05, 2.5, .9, ry, 'short'); }
  { const x = -2.95, z = -2.3, o = thing(b, x, 0, z, .5); ctx.solid.circle(S.x + x, S.z + z, .34);
    o.add(m.wood, lathe([[0, .36], [.32, .36], [.33, .41], [.3, .43], [0, .43]], 14), [0, 0, 0], [0, 0, 0], 0xd8a274); for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + .4; o.pole(m.wood, [Math.cos(a) * .27, 0, Math.sin(a) * .27], [Math.cos(a) * .18, .38, Math.sin(a) * .18], .03, .04, 0xc08a5c, 6); }
    o.add(m.gold, lathe([[0, .0], [.28, 0], [.31, .035], [.29, .03], [.27, .014], [0, .014]], 18), [0, .43, 0], [0, 0, 0], 0xd8a860);
    for (const [gx, gz] of [[.13, .06], [.04, .17]]) { o.add(m.glass, lathe([[0, 0], [.035, 0], [.028, .045], [.043, .11]], 10), [gx, .447, gz], [0, 0, 0], 0xffffff).add(m.paint, new THREE.CircleGeometry(.033, 10).rotateX(-Math.PI / 2), [gx, .53, gz], [0, 0, 0], 0x8a3a10); }
    o.add(m.gold, lathe([[0, 0], [.09, 0], [.13, .06], [.12, .13], [.06, .18], [.055, .2], [.075, .21], [.02, .25], [0, .25]], 14), [-.1, .447, -.06], [0, 0, 0], 0xd8784a).curve(m.gold, [[-.02, .5, -.06], [.04, .53, -.06], [.07, .62, -.06]], .016, 0xd8784a).curve(m.gold, [[-.2, .48, -.06], [-.27, .57, -.06], [-.18, .63, -.06]], .012, 0xd8784a); }
  { const x = -1.25, z = -3.95, o = thing(b, x, 0, z); ctx.solid.circle(S.x + x, S.z + z, .66); ctx.marks.circle(S.x + x, S.z + z, .62);
    o.add(m.rock, lathe([[0, 0], [.4, 0], [.43, .08], [.4, .13], [.5, .34], [.6, .72], [.62, .88], [.7, .9], [.72, 1.04], [.63, 1.07], [.58, .99], [0, .97]], 20), [0, 0, 0], [0, 0, 0], 0xd27a4c);
    for (const [y, r] of [[.52, .555], [.6, .582]]) o.add(m.rock, new THREE.TorusGeometry(r, .018, 5, 22), [0, y, 0], [Math.PI / 2, 0, 0], 0xe9a06c);
    o.add(m.paint, new THREE.CircleGeometry(.58, 18).rotateX(-Math.PI / 2), [0, 1, 0], [0, 0, 0], 0x54382a); o.pole(m.paint, [0, .98, 0], [0, 1.3, 0], .06, .05, 0x6e4a30);
    ctx.plants.bush(S.x + x, S.z + z, { s: 2.5, kind: 4, y: S.y + .96 });
    for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; o.add(m.paint, ball(.07 + rnd() * .04), [Math.cos(a) * .48, 1.02 + rnd() * .04, Math.sin(a) * .48], [0, 0, 0], [0x5d8c3a, 0x7ca446][i % 2], [1, .6, 1]); if (i % 3 === 0) o.add(m.paint, ball(.045), [Math.cos(a + .2) * .52, 1.09, Math.sin(a + .2) * .52], [0, 0, 0], 0x9a5fc8); } }
  chest(ctx, b, m);
}

function chest(ctx: Ctx, b: Batch, m: Mats) {
  const x = 4.3, z = -.9, ry = .24, o = thing(b, x, 0, z, ry), W = 1.62, D = .84, H = .5, R = D / 2, IR = 0x4a4550, IRl = 0x77717a;
  ctx.solid.box(S.x + x, S.z + z, W + .12, D + .12, ry); ctx.marks.box(S.x + x, S.z + z, W + .2, D + .2, ry);
  for (let i = 0; i < 3; i++) o.box(m.wood, W, H / 3 - .006, D, [0, .08 + H / 6 + i * H / 3, 0], [0, 0, 0], [0xe8a878, 0xd29468, 0xf0b280][i], .022);
  for (let i = 0; i < 7; i++) { const a = (i + .5) / 7 * Math.PI; o.box(m.wood, W - .03, .07, R * Math.PI / 7 + .012, [0, .585 + Math.sin(a) * (R - .035), Math.cos(a) * (R - .035)], [-a + Math.PI / 2, 0, 0], [0xf4b888, 0xdea070, 0xeaac7a][i % 3], .02); }
  for (const s of [-1, 1]) { o.add(m.wood, new THREE.CircleGeometry(R - .04, 14, 0, Math.PI), [s * (W / 2 - .025), .585, 0], [0, s * Math.PI / 2, 0], 0xb87e56);
    o.add(m.paint, new THREE.TorusGeometry(R - .02, .045, 6, 18, Math.PI), [s * (W / 2 - .03), .585, 0], [0, Math.PI / 2, 0], IR); o.box(m.paint, .09, .07, D + .03, [s * (W / 2 - .03), .585, 0], [0, 0, 0], IR);
    o.add(m.paint, new THREE.TorusGeometry(.11, .022, 6, 14), [s * (W / 2 + .045), .38, 0], [.25, Math.PI / 2, 0], IRl);
    for (const q of [-1, 1]) { o.box(m.paint, .12, H + .03, .12, [s * (W / 2 - .045), .08 + H / 2, q * (D / 2 - .045)], [0, 0, 0], IR, .025); o.box(m.paint, .17, .1, .17, [s * (W / 2 - .09), .05, q * (D / 2 - .09)], [0, 0, 0], IRl, .035); } }
  for (const X of [-W / 2 + .03, -.36, .36, W / 2 - .03]) { for (let i = 0; i < 12; i++) { const a = (i + .5) / 12 * Math.PI; o.box(m.paint, .085, .03, R * Math.PI / 12 + .014, [X, .585 + Math.sin(a) * (R + .004), Math.cos(a) * (R + .004)], [-a + Math.PI / 2, 0, 0], IR, .008); if (i % 2) o.add(m.paint, ball(.018, 0), [X, .585 + Math.sin(a) * (R + .024), Math.cos(a) * (R + .024)], [0, 0, 0], IRl); }
    for (const q of [-1, 1]) { o.box(m.paint, .085, H, .03, [X, .08 + H / 2, q * (D / 2 + .006)], [0, 0, 0], IR, .008); for (let i = 0; i < 3; i++) o.add(m.paint, ball(.018, 0), [X, .16 + i * .17, q * (D / 2 + .024)], [0, 0, 0], IRl); } }
  o.box(m.paint, W + .02, .055, D + .02, [0, .585, 0], [0, 0, 0], IR, .012);
  o.box(m.paint, .27, .31, .05, [0, .43, D / 2 + .022], [0, 0, 0], IRl, .03).box(m.paint, .1, .17, .045, [0, .63, D / 2 + .02], [-.12, 0, 0], IR, .014);
  const leaf = new THREE.Shape(); leaf.moveTo(0, -.09); leaf.quadraticCurveTo(.1, -.02, 0, .11); leaf.quadraticCurveTo(-.1, -.02, 0, -.09);
  o.add(m.gold, new THREE.ExtrudeGeometry(leaf, { depth: .018, bevelEnabled: true, bevelSize: .008, bevelThickness: .008, bevelSegments: 1, curveSegments: 7 }), [0, .43, D / 2 + .05], [0, 0, -.5]).box(m.gold, .012, .17, .012, [0, .43, D / 2 + .075], [0, 0, -.5], 0x9a7420, .003);
}

function walls(ctx: Ctx, b: Batch, m: Mats) {
  const rnd = ctx.random(31), o = thing(b, 0, 0, 0);
  const wall = (A: [number, number], B: [number, number], h = .5) => {
    const dx = B[0] - A[0], dz = B[1] - A[1], L = Math.hypot(dx, dz), a = Math.atan2(-dz, dx), ux = dx / L, uz = dz / L;
    for (let row = 0; row < 2; row++) for (let s = row ? .25 : 0; s < L - .05;) { const l = Math.min(L - s, .45 + rnd() * .4), mid = s + l / 2; b.add(m.rock, b.uv(m.rock, lump(rnd, l - .025, h / 2 - .02, .34 + rnd() * .05)), [A[0] + ux * mid, h / 4 + row * h / 2, A[1] + uz * mid], [0, a + (rnd() - .5) * .05, (rnd() - .5) * .04], [0xb8a78e, 0xcab89c, 0xa89880, 0xd6c6aa][Math.floor(rnd() * 4)]); s += l; }
    for (let s = 0; s < L - .05;) { const l = Math.min(L - s, .9 + rnd() * .4), mid = s + l / 2; o.box(m.rock, l - .03, .13, .52, [A[0] + ux * mid, h + .06, A[1] + uz * mid], [0, a + (rnd() - .5) * .025, 0], [0xede0c4, 0xe0d2b6, 0xf4e8ce][Math.floor(rnd() * 3)], .045); s += l; }
    ctx.solid.box(S.x + (A[0] + B[0]) / 2, S.z + (A[1] + B[1]) / 2, L, .5, a); ctx.marks.box(S.x + (A[0] + B[0]) / 2, S.z + (A[1] + B[1]) / 2, L + .1, .55, a);
  };
  const post = (x: number, z: number) => { const p = thing(b, x, 0, z, .4);
    p.box(m.rock, .46, .66, .46, [0, .33, 0], [0, 0, 0], 0xd2c2a6, .06).box(m.rock, .56, .12, .56, [0, .72, 0], [0, 0, 0], 0xeee1c6, .045);
    p.add(m.paint, lathe([[0, 0], [.19, 0], [.2, .08], [.11, .14], [.09, .56], [.16, .62], [.17, .72], [.1, .76], [.15, .84], [.16, .96], [.09, 1.04], [.035, 1.08], [.07, 1.14], [.05, 1.2], [0, 1.22]], 10), [0, .77, 0], [0, 0, 0], IRON);
    p.add(m.paint, new THREE.TorusGeometry(.155, .022, 5, 12), [0, 1.49, 0], [Math.PI / 2, 0, 0], IRON2).add(m.paint, new THREE.TorusGeometry(.13, .02, 5, 12), [0, 1.72, 0], [Math.PI / 2, 0, 0], IRON2);
    ctx.solid.circle(S.x + x, S.z + z, .34); ctx.marks.circle(S.x + x, S.z + z, .4); };
  const line: [number, number][] = [[-4.4, -5.5], [-.3, -6.3], [2.9, -6.3], [6.2, -3.35], [8.5, -1.2], [10.6, 3.2], [10.4, 8], [8, 12]];
  for (let i = 0; i + 1 < line.length; i++) wall(line[i], line[i + 1]);
  for (const i of [0, 2, 3, 4, 6]) post(...line[i]);
  const gx = 2.35, gz = 12.2, turn = Math.atan2(.6, .8), ex = Math.cos(turn), ez = -Math.sin(turn);
  wall([line[line.length - 1][0], line[line.length - 1][1]], [gx + ex * 1.95, gz + ez * 1.95]); wall([gx - ex * 1.95, gz - ez * 1.95], [gx - ex * 5.5, gz - ez * 5.5]);
  for (const s of [-1, 1]) { post(gx + ex * s * 1.7, gz + ez * s * 1.7);
    const hx = gx + ex * s * 1.42, hz = gz + ez * s * 1.42, open = s < 0 ? turn - 1.9 : turn + Math.PI + .75, g = thing(b, hx, 0, hz, open);
    for (let i = 0; i < 7; i++) { const X = .08 + i * .2, h = .9 + Math.sin((i + .5) / 7 * Math.PI) * .22; g.pole(m.paint, [X, .12, 0], [X, h, 0], .017, .017, IRON, 5).add(m.paint, new THREE.ConeGeometry(.035, .1, 5), [X, h + .05, 0], [0, 0, 0], 0xd8b25a); }
    g.box(m.paint, 1.34, .05, .04, [.67, .24, 0], [0, 0, 0], IRON0).box(m.paint, 1.34, .05, .04, [.67, .78, 0], [0, 0, 0], IRON0).add(m.paint, new THREE.TorusGeometry(.13, .016, 5, 14), [.68, .51, 0], [0, 0, 0], IRON2).pole(m.paint, [.02, .02, 0], [.02, 1.06, 0], .03, .03, IRON0, 6); }
}

const HILL = { x: -19.5, z: -19, rx: 15, rz: 13 }, LEDGES: [number, number][] = [[.9, 1.15], [.66, 1.35], [.42, 1.3]];
function hillside(ctx: Ctx, b: Batch, m: Mats) {
  const rnd = ctx.random(41), wob = (a: number) => 1 + Math.sin(a * 3 + 1) * .07 + Math.sin(a * 5 + 2.6) * .045;
  const H = (r: number, a: number) => { let h = r >= 1.05 ? -.35 : 3.6 * Math.max(0, 1 - r * r / 1.05); for (const [l, s] of LEDGES) if (r < l) h += s * (1 + Math.sin(a * 2 + l * 9) * .14); return r > 1 ? -.35 : h; };
  const pt = (r: number, a: number, y = H(r, a)): V3 => [HILL.x + Math.cos(a) * HILL.rx * r * wob(a), y, HILL.z + Math.sin(a) * HILL.rz * r * wob(a)];
  const radii = [0, .1, .2, .3, .41, .421, .5, .58, .65, .661, .74, .82, .89, .901, .95, 1.0, 1.04], A = 56, P: number[] = [], U: number[] = [], C: number[] = [], I: number[] = [];
  for (const r of radii) for (let i = 0; i <= A; i++) { const a = i / A * TAU, p = pt(r, a); P.push(...p); U.push(p[0] / 4, p[2] / 4); const k = .9 + Math.sin(p[0] * .7) * Math.sin(p[2] * .9) * .16 + p[1] * .025; C.push(k * 1.02, k, k * .86); }
  for (let j = 0; j + 1 < radii.length; j++) for (let i = 0; i < A; i++) { const q = j * (A + 1) + i; I.push(q, q + 1, q + A + 1, q + 1, q + A + 2, q + A + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals(); b.add(m.turf, g);
  const stoneMat = rockMat('warm'), tint = (): [number, number, number] => { const k = .8 + rnd() * .34; return [k * .78, k * .71, k * .6]; };
  LEDGES.forEach(([l], li) => { for (let a = -.9; a < 3.3;) {
    const big = li === 0, R = (HILL.rx + HILL.rz) / 2 * l, len = big ? 1.6 + rnd() * 2.2 : .8 + rnd() * .9, da = len / R, am = a + da / 2, y0 = H(l + .006, am), y1 = H(l - .006, am), h = y1 - y0;
    const n = Math.atan2(HILL.rx * Math.sin(am), HILL.rz * Math.cos(am)), turn = Math.PI / 2 - n + (rnd() - .5) * .3;
    const stone = (p: V3, w: number, foot: number, top: number, d: number) => { const k = crag({ x: p[0] + Math.sin(turn) * .25, z: p[2] + Math.cos(turn) * .25, w, d, y0: foot, top, turn, seed: 200 + Math.floor(rnd() * 997), crown: 'flat', rise: Math.min(.3, (top - foot) * .25), chamfer: w * .14, facet: w * .45, rough: .28 + w * .06, grooves: big ? 1 : 0, taper: .1, lean: [(rnd() - .5) * .25, .2], tint: tint() }); b.add(stoneMat, k.g); };
    if (big) stone(pt(l + .008, am, 0), len * 1.12, y0 - .4, y1 + rnd() * .55 - .1, 1.6);
    else { const split = y0 + h * (.4 + rnd() * .25); stone(pt(l + .016, am, 0), len * 1.1, y0 - .25, split, 1); if (rnd() < .55) { stone(pt(l + .004, am - da * .22, 0), len * .55, split - .04, y1 + rnd() * .3, .9); stone(pt(l + .004, am + da * .24, 0), len * .52, split - .04, y1 + rnd() * .2 - .1, .9); } else stone(pt(l + .006, am + (rnd() - .5) * da * .2, 0), len * .9, split - .04, y1 + rnd() * .4 - .05, .9); }
    for (let k = 0; k < 2; k++) { const q = pt(l - .02 - rnd() * .02, am + (rnd() - .5) * da); ctx.plants.tuft(S.x + q[0], S.z + q[2], { s: .45 + rnd() * .4, y: S.y + q[1] - .08 }); }
    a += da;
  } });
  const W = (p: V3) => [S.x + p[0], S.z + p[2]] as const, yy = (p: V3) => S.y + p[1];
  for (let i = 0; i < 17; i++) { const a = -.55 + i * .2 + (rnd() - .5) * .1, p = pt(.97 + rnd() * .07, a, 0), s = .7 + rnd() * (i % 4 === 0 ? 1.5 : .8); ctx.plants.rock(...W(p), { s, y: S.y - .12, kind: 0, tint: [0xc0b098, 0xac9c86, 0xcdbb9c][i % 3] }); }
  for (const [r, n] of [[.78, 16], [.54, 11], [.28, 6]] as const) for (let i = 0; i < n; i++) { const a = -.7 + (i + rnd() * .7) / n * 3.9, p = pt(r + (rnd() - .5) * .1, a), gorse = rnd() < .42; ctx.plants.bush(...W(p), { s: .6 + rnd() * .8, kind: gorse ? 2 : 0, y: yy(p) - .1, tint: gorse ? 0xfff2a0 : 0xd8f0a0 }); }
  for (const [r, a, s] of [[.1, .6, 4.2], [.33, 2.1, 3.2], [.53, .2, 2.8], [.56, 2.7, 3.4], [.75, 1.2, 2.3], [.3, -.3, 3], [.78, -.2, 2.6]] as const) { const p = pt(r, a); ctx.plants.tree(...W(p), { s, kind: rnd() < .6 ? 1 : 0, y: yy(p) - .15, tint: 0xe4f5a8 }); }
  for (let i = 0; i < (ctx.quality ? 640 : 260); i++) { const a = -.8 + rnd() * 4.1, r = [.93, .97, .7, .8, .86, .48, .58, .2, .36, .72, .5][Math.floor(rnd() * 11)] + rnd() * .03, p = pt(r, a); ctx.plants.tuft(...W(p), { s: .42 + rnd() * .42, y: yy(p) - .05, tint: 0xb6c890 }); }
  for (let i = 0; i < 26; i++) { const a = -.7 + (i + rnd() * .6) / 26 * 3.9, r = [.86, .61, .37][i % 3] + rnd() * .03, p = pt(r, a); ctx.plants.bush(...W(p), { s: .55 + rnd() * .7, kind: 2, y: yy(p) - .1, tint: 0xfff29a }); }
  for (let i = 0; i < 14; i++) { const a = -.6 + rnd() * 3.6, r = [.72, .84, .5, .95][i % 4], p = pt(r, a); ctx.plants.flowers(...W(p), { s: .7, kind: [0, 1, 4][i % 3], y: yy(p) - .05 }); }
  for (const [dx, dz, r] of [[0, 0, 12.2], [7.6, -.6, 7], [-7.6, .6, 7]]) ctx.solid.circle(S.x + HILL.x + dx, S.z + HILL.z + dz, r);
  ctx.marks.circle(S.x + HILL.x, S.z + HILL.z, 12.4); for (const s of [-1, 1]) ctx.marks.circle(S.x + HILL.x + s * 7, S.z + HILL.z, 7.4);
  const poles: V3[] = [pt(.5, -.35), pt(.12, 1.7), pt(.55, 2.75)]; poles.forEach(p => { const o = thing(b, p[0], p[1] - .2, p[2], .5); o.pole(m.wood, [0, 0, 0], [0, 4.6, 0], .11, .07, 0xa87858, 7).box(m.wood, 1.2, .1, .1, [0, 4.35, 0], [0, 0, 0], 0x8a6248); for (const s of [-1, 1]) o.add(m.paint, ball(.06), [s * .5, 4.47, 0], [0, 0, 0], 0x6fa8a0); });
  for (let i = 0; i + 1 < poles.length; i++) for (const s of [-.5, .5]) b.rope(m.paint, [poles[i][0] + s * .88, poles[i][1] + 4.26, poles[i][2] - s * .48], [poles[i + 1][0] + s * .88, poles[i + 1][1] + 4.26, poles[i + 1][2] - s * .48], .5, .016, 0x2c2a30, 10);
}

function garden(ctx: Ctx, b: Batch, m: Mats) {
  const rnd = ctx.random(53), P = ctx.plants, X = (x: number) => S.x + x, Z = (z: number) => S.z + z;
  for (const [x, z, r] of [[1.6, -1.6, 2.1], [2.6, .2, 1.9], [.4, -2.4, 1.3], [3, 2.2, 1.6], [2.9, 4.4, 1.25], [2.6, 6.6, 1.2], [2.4, 9, 1.2], [2.3, 11.4, 1.3], [2, 13, 1.3], [.4, 13, 1.1], [-1.4, 13.4, 1.05], [-3.4, 14, 1.05], [-5.4, 14.6, 1.05], [-7.4, 15.2, 1.05], [-9.4, 15.8, 1.1]]) ctx.marks.circle(X(x), Z(z), r, 'dirt');
  for (let i = 0; i < 90; i++) { const a = rnd() * TAU, d = Math.sqrt(rnd()) * 2.6, big = rnd() < .08; b.add(m.rock, b.uv(m.rock, lump(rnd, big ? .34 : .07 + rnd() * .08, big ? .06 : .045, big ? .26 : .07 + rnd() * .06)), [1.9 + Math.cos(a) * d, .008, -.5 + Math.sin(a) * d * 1.5], [0, rnd() * 6, 0], [0xb09a80, 0x948068, 0xbfae90][i % 3]); }
  for (const [x, z] of [[-.5, -2.1], [-2, -1.2], [-3.6, -.6], [-5.3, .2], [-6.9, 1.2], [-8.4, 2.4], [-9.8, 3.8], [-11.2, 5.4], [-12.4, 7.2]]) { b.add(m.paint, ball(.04), [x + .1, .035, z], [0, rnd() * 6, 0], 0x6a3a1c, [1.9, .75, .9]); b.add(m.paint, ball(.012, 0), [x + .1, .065, z], [0, 0, 0], 0xd8a868); }
  const bed = (x: number, z: number, w: number, d: number, kinds: number[]) => {
    ctx.marks.box(X(x), Z(z), w, d, 0, 'dirt');
    for (let i = 0, n = Math.round(w / .3); i <= n; i++) b.add(m.rock, b.uv(m.rock, lump(rnd, .3, .17, .2)), [x - w / 2 + i / n * w, .07, z + d / 2 + (rnd() - .5) * .08], [0, (rnd() - .5) * .5, 0], [0xcdbda0, 0xb3a288][i % 2]);
    for (const s of [-1, 1]) for (let i = 0; i < d / .3; i++) b.add(m.rock, b.uv(m.rock, lump(rnd, .2, .15, .3)), [x + s * w / 2, .06, z - d / 2 + i * .3], [0, (rnd() - .5) * .5, 0], 0xc2b196);
    for (let i = 0; i < w * d * 3.4; i++) { const px = x + (rnd() - .5) * (w - .3), pz = z + (rnd() - .5) * (d - .25); P.flowers(X(px), Z(pz), { s: .28, kind: kinds[i % kinds.length] }); if (i % 3 === 0) P.fern(X(px), Z(pz), { kind: 0, s: .4 + rnd() * .25 }); }
  };
  bed(.9, -5.45, 3, 1.15, [4, 5, 4]); bed(-3.2, -4.95, 2, .8, [4, 3]); bed(-6.9, -2.2, 1.5, 1.7, [4, 4, 3]); bed(7.3, -.75, .9, 1, [4, 1]); bed(9, 6, 1.2, 3, [0, 4, 5]);
  for (const [x, z, s] of [[-6.2, -.9, 1], [-5.9, -4.6, .9], [-.2, -5.2, .7], [3.4, -5.3, .7], [5.4, -2.6, .55]] as const) P.flowers(X(x), Z(z), { s, kind: 4 });
  for (let i = 0; i < 48; i++) { const t = rnd(), x = 3.6 + t * 7.6, z = -6.6 + t * 6.4 - .9 - rnd() * 2.2 + (t > .8 ? (t - .8) * 22 : 0); if (i % 3) P.fern(X(x + .5), Z(z), { kind: 2, s: .9 + rnd() * .7 }); else P.tuft(X(x + .3), Z(z), { s: .7 + rnd() * .5 }); }
  for (const [x, z, s] of [[12.5, -2, 1], [9.5, -6, 1.2], [4.8, -8, .9], [-2, -8.4, 1.1], [12, 2, 1.3], [12.3, 9, 1.1], [1.6, -8.2, .7]] as const) P.bush(X(x), Z(z), { s, kind: rnd() < .5 ? 2 : 0, tint: 0xf0f6a8 });
  const trod = (x: number, z: number) => Math.hypot(x - 1.9, z + .6) < 2.8 || (z > 1 && z < 14 && Math.abs(x - 2.6) < 1.5) || Math.hypot(x - 4.35, z + .85) < 1.3;
  for (let i = 0; i < (ctx.quality ? 620 : 260); i++) { const x = -9 + rnd() * 19, z = -5 + rnd() * 17; if (trod(x, z) || (x < -3.4 && z < -2.4 && x > -5.9)) continue; const front = z > 2; P.tuft(X(x), Z(z), { s: (front ? .18 : .16) + rnd() * rnd() * (front ? .22 : .17) }); }
  for (const [x, z] of [[-7, 1.5], [6.5, 2.8], [-6.4, 4], [7.4, 5]]) P.flowers(X(x), Z(z), { s: .14, kind: 0 });
  for (const [x, z, s, k] of [[-9, -20, 4.2, 0], [-5, -33, 4.5, 1], [2, -27, 3.4, 1], [13, -30, 4, 0], [20, -22, 4.6, 1], [27, -12, 6, 0], [28, 6, 7, 3], [-27, 6, 8, 3], [-30, -6, 7, 0], [24, 19, 8, 0], [-22, 20, 7, 1], [10, 25, 9, 0], [-13, 27, 8, 3], [17, -40, 4, 0]] as const) P.tree(X(x), Z(z), { s, kind: k, tint: k === 3 ? undefined : 0xeaf2a4 });
  for (let i = 0; i < 40; i++) { const a = -2.5 + rnd() * 2.6, d = 17 + rnd() * 13, x = Math.cos(a) * d, z = Math.sin(a) * d; P.bush(X(x), Z(z), { s: .7 + rnd() * 1.1, kind: rnd() < .55 ? 2 : 0, tint: 0xf2f4a0 }); if (i % 3 === 0) P.rock(X(x + 1), Z(z + .6), { s: .5 + rnd() * 1.4 }); }
  for (const [x, z, c] of [[-.2, 13.4, 0x3f8f7a], [4.9, 10.6, 0xc8973a]] as const) { const o = thing(b, x, 0, z, rnd()); o.box(m.paint, .36, .48, .28, [0, .24, 0], [0, 0, 0], c, .025).box(m.paint, .365, .15, .285, [0, .24, 0], [0, 0, 0], 0xf0e2b8, .012).box(m.paint, .39, .035, .31, [0, .485, 0], [0, 0, 0], 0x9a9a98, .012);
    for (let i = 0; i < 16; i++) o.add(m.paint, ball(.075 + rnd() * .03, 0), [(rnd() - .5) * .34, .55 + rnd() * .2, (rnd() - .5) * .26], [rnd(), rnd(), 0], [0x4f8a3a, 0x6aa244][i % 2], [1, .7, 1]); for (let i = 0; i < 6; i++) o.add(m.paint, ball(.045), [(rnd() - .5) * .3, .72 + rnd() * .14, (rnd() - .5) * .24], [0, 0, 0], 0xd8362f); ctx.solid.circle(S.x + x, S.z + z, .28); }
}

const DA = [-89, -215], DB = [-49, -187], MID = [(DA[0] + DB[0]) / 2, (DA[1] + DB[1]) / 2], T = [(DB[0] - DA[0]) / 2, (DB[1] - DA[1]) / 2], HALFW = Math.hypot(T[0], T[1]), NV = [-T[1] / HALFW, T[0] / HALFW];
const BASE = 0, CREST = 45, SAG = 15;
function clear<T extends THREE.Material>(m: T) { m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <fog_fragment>', THREE.ShaderChunk.fog_fragment.replace('fogColor, fogA )', 'fogColor, fogA * .55 )')); }; m.customProgramCacheKey = () => 'clear far'; return m; }
const dp = (s: number, off: number, y: number): V3 => [MID[0] + T[0] * s - NV[0] * SAG * (1 - s * s) + NV[0] * off, y, MID[1] + T[1] * s - NV[1] * SAG * (1 - s * s) + NV[1] * off];
const batter = (y: number) => 10 * Math.pow(1 - Math.min(1, Math.max(0, (y - BASE) / (CREST - BASE))), 2);
const face = (s: number) => { const a = dp(s - .01, 0, 0), c = dp(s + .01, 0, 0); return Math.atan2(-(c[2] - a[2]), c[0] - a[0]); };
function sheet(nu: number, nv: number, f: (u: number, v: number) => V3, uv: (u: number, v: number, p: V3) => [number, number], shade: (p: V3, u: number) => [number, number, number]) {
  const P: number[] = [], U: number[] = [], C: number[] = [], I: number[] = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = i / nu, v = j / nv, p = f(u, v); P.push(...p); U.push(...uv(u, v, p)); C.push(...shade(p, u)); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i; I.push(a, a + 1, a + nu + 1, a + 1, a + nu + 2, a + nu + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
}
function dam(ctx: Ctx, b: Batch, m: Mats, update: ((t: number, dt: number) => void)[]) {
  const wall = clear(paintMat({ map: damTex(), glow: 0x52401c })), plain = clear(paintMat({ glow: 0x44361a })), cliff = rockMat('warm'), rnd = ctx.random(61), L = HALFW * 2 + 5;
  const shade = (y: number): [number, number, number] => { const h = Math.min(1, Math.max(0, (y - 4) / 26)); return [.98 + h * .5, .77 + h * .36, .5 + h * .25]; };
  b.add(wall, sheet(48, 16, (u, v) => { const y = BASE + v * (CREST - BASE); return dp(u * 2 - 1, batter(y), y); }, (u, _v, p) => [u * L / 12, p[1] / 12], p => shade(p[1])));
  const band = (off0: number, y0: number, off1: number, y1: number, c: [number, number, number]) => b.add(wall, sheet(40, 1, (u, v) => dp(u * 2.06 - 1.03, off0 + (off1 - off0) * v, y0 + (y1 - y0) * v), (u, v) => [u * L / 12, v * .1], () => c));
  band(.12, CREST - 3.1, .12, CREST - 1.6, [.55, .53, .52]); band(0, CREST - 1.6, 1.5, CREST - .6, [.66, .63, .6]); band(1.5, CREST - .6, 1.5, CREST + .5, [1.1, 1.08, 1.04]); band(1.5, CREST + .5, -6, CREST + .5, [.72, .7, .68]); band(1.2, CREST + .5, 1.2, CREST + 1.7, [1.05, 1.03, .99]); band(1.2, CREST + 1.7, .7, CREST + 1.7, [1.15, 1.13, 1.08]); band(.7, CREST + 1.7, .7, CREST + .5, [.8, .78, .74]); band(-6, CREST + 1.6, -6, CREST - 6, [.9, .88, .84]);
  for (let i = 0; i <= 52; i++) { const s = i / 26 - 1, o = thing(b, ...dp(s, .25, 0), face(s)); o.box(plain, .42, .7, .9, [0, CREST - 1.3, .1], [0, 0, 0], 0xf2e8d2, .12); if (i % 4 === 0) o.box(plain, .5, .5, .7, [0, CREST + 2, .7], [0, 0, 0], 0xfff4dc, .12); }
  const ribs = [-1, -.62, -.2, .2, .62, 1];
  ribs.forEach((s, i) => {
    const up = [6.5, 3, 11, 3, 8.5, 6.5][i], top = CREST + up, w = i === 2 || i === 4 ? 2.5 : 1.9, ds = w / HALFW;
    const side = (q: number) => (u: number, v: number): V3 => { const y = BASE + v * (top - BASE), k = 1 + .3 * (1 - v); return dp(s + q * ds * k, batter(y) - .6 + u * (5.8 + 1.4 * (1 - v)), y); };
    b.add(wall, sheet(1, 12, side(1), (u, _v, p) => [u * .25, p[1] / 12], p => { const c = shade(p[1] - 8); return [c[0] * .6, c[1] * .59, c[2] * .62]; })); b.add(wall, sheet(1, 12, (u, v) => side(-1)(1 - u, v), (u, _v, p) => [u * .25, p[1] / 12], p => { const c = shade(p[1] - 8); return [c[0] * .82, c[1] * .81, c[2] * .82]; }));
    b.add(wall, sheet(1, 12, (u, v) => { const y = BASE + v * (top - BASE), k = 1 + .3 * (1 - v); return dp(s + (u - .5) * 2 * ds * k, batter(y) + 5.2 + 1.4 * (1 - v), y); }, (u, _v, p) => [u * .3, p[1] / 12], p => { const c = shade(p[1]); return [c[0] * 1.13, c[1] * 1.11, c[2] * 1.06]; }));
    const o = thing(b, ...dp(s, batter(top) + 2.4, 0), face(s));
    o.box(plain, w * 2 + .7, 1, 6.8, [0, top + .3, 0], [0, 0, 0], 0xf6f1e4, .25).box(plain, w * 2 - 1, .8, 3.4, [0, top + 1.1, 0], [0, 0, 0], 0xe6e0d2, .2);
    if (up > 7) for (const x of [-.75, .75]) o.box(plain, .6, 1.9, .2, [x, top - 2.6, 3.1], [0, 0, 0], 0x7c7064, .25);
  });
  for (let i = 0; i < 5; i++) { const mid = (ribs[i] + ribs[i + 1]) / 2;
    for (const k of i === 1 || i === 3 ? [0] : []) { const s = mid + k, y = CREST - 10, o = thing(b, ...dp(s, batter(y) + .2, y), face(s)), r = 2.5;
      o.add(plain, new THREE.CircleGeometry(r, 18), [0, 0, .05], [0, 0, 0], 0x8f8272).add(plain, new THREE.CircleGeometry(r * .72, 14), [0, -r * .2, .09], [0, 0, 0], 0x5c5450).add(plain, new THREE.TorusGeometry(r + .1, .5, 6, 22), [0, 0, .1], [0, 0, 0], 0xf6f1e4).box(plain, r * 2.4, .55, 1.1, [0, -r - .5, .3], [0, 0, 0], 0xd8d0c0, .15); }
    for (const k of [-.11, .11]) { const s = mid + k; b.add(wall, sheet(1, 8, (u, v) => { const y = 8 + v * (CREST - 21); return dp(s + (u - .5) * .9 / HALFW, batter(y) + .14, y); }, (u, _v, p) => [u * .1, p[1] / 12], p => { const c = shade(p[1]); return [c[0] * .8, c[1] * .81, c[2] * .85]; })); }
  }
  const gates = [-.41, 0, .41], gy = 21;
  for (const s of gates) { const o = thing(b, ...dp(s, batter(gy) + .7, gy), face(s)); o.add(plain, new THREE.CircleGeometry(2.6, 14, 0, Math.PI), [0, 1.2, .1], [0, 0, 0], 0x5c5450).box(plain, 5.2, 2.6, .5, [0, -.1, -.1], [0, 0, 0], 0x5c5450, .08).add(plain, new THREE.TorusGeometry(2.75, .42, 5, 18, Math.PI), [0, 1.2, .2], [0, 0, 0], 0xf2eee2).box(plain, 6.4, .7, 1.6, [0, -1.6, .4], [0, 0, 0], 0xdcd4c2, .15); for (const x of [-2.75, 2.75]) o.box(plain, .8, 3.3, .9, [x, -.2, .1], [0, 0, 0], 0xf2eee2, .15); }
  const veil = veilTex().clone(); veil.needsUpdate = true; veil.wrapS = veil.wrapT = THREE.RepeatWrapping;
  const water = new Batch(ctx.scene, 'park veil'), wm = new THREE.MeshBasicMaterial({ map: veil, transparent: true, depthWrite: false, vertexColors: true, side: THREE.DoubleSide, toneMapped: false, color: 0xffffff, fog: false, opacity: .92 });
  for (const s of gates) water.add(wm, sheet(6, 10, (u, v) => { const y = gy - 1.6 - (1 - v) * 20; return dp(s + (u - .5) * (5.6 + (1 - v) * 5) / HALFW, batter(y) + 1.6 + Math.sqrt(1 - v) * 4.5, y); }, (u, v) => [u, v * 1.3], () => [1, 1, 1]));
  water.add(wm, sheet(60, 3, (u, v) => dp(u * 2 - 1, batter(8) + 4.5 + (1 - v) * 3, 3 + v * 12 + Math.sin(u * 37) * 2 * v), (u, v) => [u * 9, v * .5], () => [1, 1, 1]));
  water.finish(false); update.push(t => { veil.offset.y = t * .42; });
  cliffs(ctx, b, cliff, plain, rnd); farHill(ctx, b, m.turf, cliff, rnd);
  spray(ctx, rnd); birds(ctx, rnd);
}

function farHill(ctx: Ctx, b: Batch, turf: THREE.Material, rock: THREE.Material, rnd: () => number) {
  const x0 = -236, x1 = -116, z0 = -196, z1 = -116;
  b.add(turf, sheet(48, 34, (u, v) => { const x = x0 + u * (x1 - x0), z = z1 + v * (z0 - z1), e = Math.min(u, 1 - u, v, 1 - v); return [x, ctx.height(x, z) + (e < .04 ? -.4 : .35), z]; }, (_u, _v, p) => [p[0] / 7, p[2] / 7], p => { const k = .86 + Math.sin(p[0] * .13 + p[2] * .07) * .16 + Math.sin(p[2] * .23) * .08; return [k * 1.05, k, k * .82]; }));
  for (const level of [14, 23, 31]) { let run = 0; for (let x = x0 + 8; x < x1 - 4;) {
    const w = 4.5 + rnd() * 4; x += w * .8; if (run-- <= 0) { run = 2 + Math.floor(rnd() * 4); x += 6 + rnd() * 9; continue; }
    let z = z0; while (z < z1 && ctx.height(x, z) > level) z += .8; if (z >= z1 - 1 || z <= z0 + 1) continue;
    const y = ctx.height(x, z), turn = Math.atan2(CAM[0] - x, CAM[2] - z) + (rnd() - .5) * .5, k = .8 + rnd() * .3;
    b.add(rock, crag({ x, z: z + 1.2, w, d: 3, y0: Math.min(y, ctx.height(x - w / 2, z + 2), ctx.height(x + w / 2, z + 2)) - 2, top: y + .9 + rnd() * 1.4, turn, seed: 400 + Math.floor(rnd() * 997), crown: 'flat', rise: .5, chamfer: w * .14, facet: w * .45, rough: .8, taper: .12, tint: [k * .9, k * .82, k * .68] }).g);
  } }
}
function cliffs(ctx: Ctx, b: Batch, cliff: THREE.Material, plain: THREE.Material, rnd: () => number) {
  const sheets: [number, number, number, number, number][] = [
    [-136, -218, 16, 22, 4], [-123, -226, 17, 31, 4], [-112, -230, 14, 38, 5], [-101, -232, 14, 47, 5], [-93, -228, 11, 50, 4], [-86, -225, 11, 57, 3], [-79, -231, 12, 46, -3], [-68, -240, 16, 40, -4],
    [-126, -204, 15, 18, 3], [-113, -207, 12, 27, 3], [-103, -212, 10, 31, 3], [-95, -214, 9, 38, 2],
    [-50, -181, 9, 27, -2], [-43, -193, 12, 46, -4], [-34, -200, 14, 66, -4], [-38, -183, 10, 49, -6], [-25, -190, 14, 60, -3], [-28, -176, 11, 46, -5], [-12, -185, 17, 57, -5], [-18, -172, 10, 37, -3], [-4, -172, 15, 43, -6],
    [-57, -172, 10, 20, -1], [-51, -162, 11, 16, -2], [-44, -168, 9, 27, -3], [-34, -163, 11, 31, -4], [8, -166, 16, 36, -5], [-22, -158, 9, 18, -3],
    [-88, -264, 32, 40, 0], [-52, -256, 30, 36, 0], [-20, -230, 26, 54, -3], [0, -208, 26, 46, -4], [-112, -256, 26, 30, 2],
  ];
  sheets.forEach(([x, z, w, top, lean], i) => {
    const turn = Math.atan2(CAM[0] - x, CAM[2] - z) + (rnd() - .5) * .9, H = top + 3, warm = .92 + rnd() * .2;
    const k = crag({ x, z, w: w * 1.18, d: w * .6, y0: -3, top, turn, seed: 100 + i, lean: [lean * 1.3, H * .12], taper: .16 + rnd() * .18, crown: 'crag', rise: H * (.14 + rnd() * .12), chamfer: w * .18, facet: w * .3, grooves: 2, rough: 1.9, ledges: H > 34 ? [H * .35 + rnd() * 5, H * .62 + rnd() * 5] : [H * .5], step: .8, tint: [warm * 1.5, warm * 1.24, warm * .97] });
    b.add(cliff, k.g);
    if (i % 3 === 0 && k.shelves) { const p = k.shelf(0, .2 + rnd() * .6); ctx.plants.fir(p[0], p[2], { s: 3 + rnd() * 3, y: p[1] - .5, kind: 2 }); }
  });
  for (let i = 0; i < 130; i++) { const x = -222 + rnd() * 94, z = -122 - rnd() * 66, y = ctx.height(x, z); if (y < 10) continue; if (i % 2 === 0) ctx.plants.tree(x, z, { s: 3.5 + rnd() * 3, kind: i % 4 ? 1 : 0, tint: 0xeef2a0 }); else if (y > 30) ctx.plants.fir(x, z, { s: 5 + rnd() * 5, kind: i % 3 === 0 ? 2 : 0 }); else ctx.plants.bush(x, z, { s: 2 + rnd() * 1.6, kind: 2, tint: 0xfff0a0 }); }
  for (let i = 0; i < 70; i++) { const x = -150 + rnd() * 90, z = -115 - rnd() * 85; if (i % 3) ctx.plants.tree(x, z, { s: 3 + rnd() * 2.5, kind: i % 2, tint: 0xf4f0a0 }); else ctx.plants.rock(x, z, { s: 2 + rnd() * 3.5, tint: 0xc4b49c }); }
  const mx = -101, mz = -246, my = 33;
  for (const s of [-1, 1]) for (const q of [-1, 1]) b.beam(plain, [mx + s * 3, my, mz + q * 3], [mx + s * .6, my + 26, mz + q * .6], .42, .42, 0x6a6470);
  for (let i = 0; i < 5; i++) { const k = i / 5, w = 3 - k * 2.4, w2 = 3 - (k + .2) * 2.4, y = my + k * 26; b.beam(plain, [mx - w, y, mz + w], [mx + w2, y + 5.2, mz + w2], .25, .25, 0x6a6470); b.beam(plain, [mx + w, y, mz + w], [mx - w2, y + 5.2, mz + w2], .25, .25, 0x6a6470); }
  b.beam(plain, [mx - 4.5, my + 24, mz], [mx + 4.5, my + 24, mz], .45, .45, 0x8a5048);
}
function spray(ctx: Ctx, rnd: () => number) {
  const n = 46, P: number[] = [], C: number[] = [], U: number[] = [], I: number[] = [], S0: number[] = [];
  for (let i = 0; i < n; i++) { const big = i < 18, s = big ? [-.41, 0, .41][i % 3] + (rnd() - .5) * .14 : rnd() * 2.1 - 1.05, p = dp(s, batter(3) + 6 + rnd() * 4, big ? 3 + rnd() * 9 : 2 + rnd() * 6), size = big ? 9 + rnd() * 7 : 7 + rnd() * 8;
    for (const [a, c] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { P.push((a - .5) * size, (c - .5) * size * .72, 0); C.push(...p); U.push((320 + a * 192) / 512, 1 - (448 - c * 192) / 512); S0.push(rnd() * 6.28 * 0 + i * 1.7); }
    const o = i * 4; I.push(o, o + 1, o + 2, o, o + 2, o + 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aMid', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('aOff', new THREE.Float32BufferAttribute(S0, 1)); g.setIndex(I);
  const m = new THREE.MeshBasicMaterial({ map: atlasTex(), transparent: true, depthWrite: false, opacity: .75, color: 0xf4faff, toneMapped: false });
  m.onBeforeCompile = s => { s.uniforms.uTime = ctx.uTime; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aMid; attribute float aOff; uniform float uTime;').replace('#include <project_vertex>', 'float k = sin( uTime * .7 + aOff ); vec4 mvPosition = viewMatrix * vec4( aMid + vec3( k * .9, k * .6, cos( uTime * .5 + aOff ) * .7 ), 1. ); mvPosition.xy += position.xy * ( 1. + .14 * sin( uTime * 1.1 + aOff * 2. ) ); gl_Position = projectionMatrix * mvPosition;'); };
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 3; o.name = 'park spray'; ctx.scene.add(o);
}
function birds(ctx: Ctx, rnd: () => number) {
  const P: number[] = [], A: number[] = [], B: number[] = [];
  for (let i = 0; i < 18; i++) { const c = dp(rnd() * 1.6 - .8, 16 + rnd() * 22, 26 + rnd() * 30), r = 5 + rnd() * 13, ph = rnd() * 6.28, sp = (rnd() < .5 ? 1 : -1) * (.16 + rnd() * .18);
    for (const v of [[0, 0, .45], [-1.15, .0, -.12], [0, 0, -.12], [0, 0, .45], [0, 0, -.12], [1.15, 0, -.12], [0, 0, -.1], [-.2, 0, -.55], [.2, 0, -.55]]) { P.push(...v as V3); A.push(c[0], c[1], c[2]); B.push(r, ph, sp); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aMid', new THREE.Float32BufferAttribute(A, 3)); g.setAttribute('aFly', new THREE.Float32BufferAttribute(B, 3));
  const m = new THREE.MeshBasicMaterial({ color: 0x3d4a5c, side: THREE.DoubleSide });
  m.onBeforeCompile = s => { s.uniforms.uTime = ctx.uTime; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aMid, aFly; uniform float uTime;').replace('#include <begin_vertex>', 'float an = aFly.y + uTime * aFly.z; vec3 fwd = vec3( - sin( an ), 0., cos( an ) ) * sign( aFly.z ), sd = vec3( fwd.z, 0., - fwd.x ); vec3 transformed = aMid + vec3( cos( an ), 0., sin( an ) ) * aFly.x + sd * position.x + fwd * position.z; transformed.y += abs( position.x ) * sin( uTime * 6. + aFly.y * 7. ) * .45 + sin( uTime * .7 + aFly.y ) * 1.5;'); };
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.name = 'park birds'; ctx.scene.add(o);
}

function village(ctx: Ctx, b: Batch, m: Mats) {
  const rnd = ctx.random(71);
  for (const [x, z, ry, c, roof] of [[-126, -140, .3, 0xf2d488, 0xb4573c], [-117, -146, -.2, 0xefe6d2, 0xa84e38], [-101, -152, .5, 0xe8d8b8, 0x6f7f8a], [-133, -154, -.4, 0xdfe6e2, 0xb4573c]] as const) {
    const up = 3.6 + rnd() * 1.6, y = ctx.height(x, z) + up, w = 5 + rnd() * 2, o = thing(b, x, y - .3, z, ry);
    b.add(m.turf, new THREE.LatheGeometry([[0, up], [w * .75, up - .1], [w * .9, up * .55], [w * 1.25, -.8]].reverse().map(p => new THREE.Vector2(p[0], p[1])), 11), [x, y - up, z], [0, rnd() * 3, 0], 0xe6e4c0);
    for (let i = 0; i < 6; i++) { const a = -1 + i * .7 + rnd() * .3, s = 1.3 + rnd() * 1.3; b.add(m.rock, b.uv(m.rock, boulder(rnd, s * 1.4, s, s)), [x + Math.sin(a) * w * .95, y - up * (.4 + rnd() * .5), z + Math.cos(a) * w * .95], [rnd() * .3, rnd() * 6, rnd() * .3], 0xc6b496); }
    o.box(m.paint, w, 3.2, 4, [0, 1.6, 0], [0, 0, 0], c, .1).add(m.paint, new THREE.CylinderGeometry(2.7, 2.7, w + .5, 3, 1), [0, 3.85, 0], [0, 0, Math.PI / 2], roof, [.48, 1, 1]).box(m.paint, .5, 1.1, .5, [w * .25, 4.6, 0], [0, 0, 0], 0x9a8a7a, .08);
    for (let i = -1; i <= 1; i++) o.box(m.paint, .75, .95, .1, [i * w * .3, i ? 1.9 : 1.1, 2.02], [0, 0, 0], i ? 0x3d5a6e : 0x6a4432, .05);
    ctx.solid.box(x, z, w, 4, ry); ctx.plants.tree(x + w * .72, z + 1.5, { s: 4, kind: 1, y: y - .6, tint: 0xf0f2a0 });
  }
  const line: [number, number][] = [[-142, -112], [-133, -132], [-120, -150], [-106, -163]];
  const tops = line.map(([x, z]) => { const y = ctx.height(x, z); b.pole(m.wood, [x, y - .3, z], [x, y + 8, z], .17, .1, 0x8a6248, 6); b.box(m.wood, 1.5, .14, .14, [x, y + 7.6, z], [0, .5, 0], 0x6e4e3a); return [x, y + 7.7, z] as V3; });
  for (let i = 0; i + 1 < tops.length; i++) for (const s of [-.6, .6]) b.rope(m.paint, [tops[i][0] + s * .88, tops[i][1], tops[i][2] - s * .48], [tops[i + 1][0] + s * .88, tops[i + 1][1], tops[i + 1][2] - s * .48], .8, .03, 0x2c2a30, 8);
}
