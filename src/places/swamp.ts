import * as THREE from 'three';
import type { Ctx, PlaceModule, V3 } from '../core/ctx';
import { PLACES, SWAMP } from '../core/map';
import { Batch } from '../kit/build';
import { bark, blotches, paint, sign, tiles } from '../kit/paint';

const S = PLACES.swamp, WY = SWAMP.y, DECK = 1.15, TAU = Math.PI * 2;
const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v: number) => Math.min(1, Math.max(0, v)), sm = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };

const CAM = [99, 208], F = [-.9976, -.0698], R = [.0698, -.9976];
const at = (r: number, f: number): [number, number] => [CAM[0] + R[0] * r + F[0] * f, CAM[1] + R[1] * r + F[1] * f];
const W = (r: number, f: number, y: number): V3 => { const p = at(r, f); return [p[0], y, p[1]]; };
const WAY: [number, number][] = [[0, -8], [0, -3], [0, 2], [.12, 5], [.55, 7.2], [.35, 9.2], [-.6, 11.2], [-2, 13.2], [-3.6, 15.6], [-5.1, 18.2], [-5.7, 21], [-5, 24.2], [-4, 27.6], [-4.4, 30.8], [-5.8, 34], [-7, 36.4], [-7.3, 38.4]];
const HOUSE = [-7.45, 44.45], GIANT = [-.2, 51];

const views: PlaceModule['views'] = {
  main: { pos: W(0, 0, DECK + 2.3), look: W(0, 10, DECK + .55), fov: 50, mood: S.mood },
  walk: { pos: W(-2.25, 13.6, DECK + 1.25), look: W(-5.6, 24, DECK + 1.2), fov: 58, mood: S.mood },
  house: { pos: W(-5.6, 33.4, DECK + 1.25), look: W(-5, 46, DECK + 3.1), fov: 60, mood: S.mood },
  mushrooms: { pos: W(-1.2, 12.5, DECK + 1.2), look: W(5, 21, DECK + 2.4), fov: 62, mood: S.mood },
  back: { pos: W(-7, 35.5, DECK + 1.4), look: W(-2, 14, DECK + 1.2), fov: 58, mood: S.mood },
  shore: { pos: W(1.2, -10.5, 3), look: W(-1.5, 10, DECK + 1), fov: 58, mood: S.mood },
  over: { pos: W(-16, -16, 38), look: W(-4, 27, 0), fov: 55, mood: S.mood },
};

const plankTex = () => paint('swamp plank', 512, 512, (g, w, h, rnd) => {
  g.fillStyle = '#ad7250'; g.fillRect(0, 0, w, h); blotches(g, w, h, rnd, 36, 40, 130, .11);
  for (let k = 0; k < 60; k++) { const x = rnd() * w, d = rnd() < .66, q = rnd() * 6.28, a = 2 + rnd() * 6; g.strokeStyle = d ? `rgba(52,18,8,${.05 + rnd() * .1})` : `rgba(255,206,150,${.03 + rnd() * .08})`; g.lineWidth = 2 + rnd() * 5; for (const o of [-w, 0, w]) { g.beginPath(); for (let y = 0; y <= h; y += 16) { const X = x + o + Math.sin(y / h * TAU + q) * a; y ? g.lineTo(X, y) : g.moveTo(X, y); } g.stroke(); } }
  for (let i = 0; i < 4; i++) { const x = 40 + rnd() * (w - 80), y = 40 + rnd() * (h - 80); for (let r = 15; r > 2; r -= 3) { g.strokeStyle = `rgba(50,18,8,${.4 - r * .018})`; g.lineWidth = 2.5; g.beginPath(); g.ellipse(x, y, r * .7, r * 1.7, 0, 0, 7); g.stroke(); } }
}, { metres: 1.3 });
const mossTex = () => paint('swamp moss', 512, 512, (g, w, h, rnd) => {
  g.fillStyle = '#27564a'; g.fillRect(0, 0, w, h); blotches(g, w, h, rnd, 70, 30, 100, .22, '10,30,40', '96,150,92');
  for (let i = 0; i < 1500; i++) { const x = rnd() * w, y = rnd() * h, r = 3 + rnd() * rnd() * 11, q = rnd(); g.fillStyle = q < .45 ? `rgba(18,52,48,${.3 + rnd() * .4})` : q < .9 ? `rgba(84,138,86,${.25 + rnd() * .45})` : `rgba(160,200,120,${.3 + rnd() * .4})`; for (const ox of [-w, 0, w]) for (const oy of [-h, 0, h]) { g.beginPath(); g.ellipse(x + ox, y + oy, r, r * .55, q * 9, 0, 7); g.fill(); } }
  for (let i = 0; i < 26; i++) { let x = rnd() * w, y = rnd() * h; g.strokeStyle = `rgba(12,32,30,${.25 + rnd() * .3})`; g.lineWidth = 3 + rnd() * 5; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 4; k++) { x += (rnd() - .5) * 80; y += rnd() * 50; g.lineTo(x, y); } g.stroke(); }
}, { metres: 2.4 });
const capTex = () => paint('swamp cap', 512, 512, (g, w, h, rnd) => {
  const q = g.createLinearGradient(0, h, 0, 0); q.addColorStop(0, '#39408c'); q.addColorStop(.35, '#4a56aa'); q.addColorStop(.72, '#6470c8'); q.addColorStop(.93, '#8f8ade'); q.addColorStop(1, '#c8aef4'); g.fillStyle = q; g.fillRect(0, 0, w, h); blotches(g, w, h, rnd, 34, 30, 100, .14, '50,30,110', '190,200,255');
  for (let i = 0; i < 90; i++) { const x = rnd() * w, y = rnd() * h * .7; g.strokeStyle = rnd() < .5 ? `rgba(50,32,120,${.1 + rnd() * .22})` : `rgba(206,200,255,${.1 + rnd() * .24})`; g.lineWidth = 1.5 + rnd() * 4; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rnd() - .5) * 14, y + 60 + rnd() * 160); g.stroke(); }
  for (let i = 0; i < 46; i++) { const x = rnd() * w, y = 60 + rnd() * h * .75, r = 3 + rnd() * rnd() * 14; g.fillStyle = `rgba(214,226,255,${.35 + rnd() * .35})`; for (const ox of [-w, 0, w]) { g.beginPath(); g.ellipse(x + ox, y, r, r * .8, 0, 0, 7); g.fill(); } }
});
const signTex = () => sign('old ferry', 512, 320, (g, w, H, rnd) => { for (const [i, words] of ['THE OLD FERRY', 'FOLLOW THE BLUE HATS'].entries()) { const h = H / 2; g.save(); g.translate(0, i * h); g.beginPath(); g.rect(0, 0, w, h); g.clip();
  g.fillStyle = '#6a3d27'; g.fillRect(0, 0, w, h); blotches(g, w, h, rnd, 20, 20, 90, .18); for (let i = 0; i < 40; i++) { g.strokeStyle = `rgba(30,12,6,${.1 + rnd() * .2})`; g.lineWidth = 1 + rnd() * 3; const y = rnd() * h; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(w * .3, y + (rnd() - .5) * 14, w * .7, y + (rnd() - .5) * 14, w, y); g.stroke(); }
  g.strokeStyle = '#e8c27a'; g.lineWidth = 7; g.strokeRect(14, 14, w - 28, h - 28); g.fillStyle = '#ffe9b0'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = 'bold 56px Georgia, serif'; g.fillText(words, w / 2, h / 2 + 3, w - 60); g.restore(); } });
const half = (i: number) => { const g = new THREE.PlaneGeometry(1, 1), u = g.attributes.uv; for (let k = 0; k < u.count; k++) u.setY(k, (u.getY(k) + 1 - i) / 2); return g; };

function self(map: THREE.Texture | null, k: V3, side: THREE.Side = THREE.FrontSide) {
  const m = new THREE.MeshLambertMaterial({ map, vertexColors: true, side }); if (map) m.userData.metres = map.userData.metres;
  m.onBeforeCompile = s => { s.uniforms.uSelf = { value: v3(...k) }; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uSelf;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * uSelf;'); };
  return m;
}
const rgbOf = (hex: number): V3 => [(hex >> 16 & 255) / 255, (hex >> 8 & 255) / 255, (hex & 255) / 255];
const lin = (hex: number) => new THREE.Color(hex);

function tube(pts: THREE.Vector3[], rad: (t: number) => number, seg: number, n: number, col?: (t: number, j: number) => THREE.Color, lumps = 0) {
  const c = new THREE.CatmullRomCurve3(pts), fr = c.computeFrenetFrames(seg, false), len = c.getLength(), P: number[] = [], U: number[] = [], C: number[] = [], I: number[] = [], p = v3(), q = v3(), white = lin(0xffffff), around = Math.max(1, Math.round(rad(.2) * TAU / 1.4));
  for (let i = 0; i <= seg; i++) { const t = i / seg; c.getPointAt(t, p); for (let j = 0; j <= n; j++) { const a = j / n * TAU, k = rad(t) * (1 + lumps * Math.sin(a * 3 + t * 17) * Math.sin(a * 2 - t * 29 + 1)); q.copy(p).addScaledVector(fr.normals[i], Math.cos(a) * k).addScaledVector(fr.binormals[i], Math.sin(a) * k); P.push(q.x, q.y, q.z); U.push(j / n * around, t * len / 1.4); const cc = col ? col(t, j) : white; C.push(cc.r, cc.g, cc.b); if (i < seg && j < n) { const o = i * (n + 1) + j; I.push(o, o + 1, o + n + 1, o + 1, o + n + 2, o + n + 1); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
}
function sheet(nu: number, nv: number, fn: (u: number, v: number, out: THREE.Vector3) => [number, number, THREE.Color]) {
  const P: number[] = [], U: number[] = [], C: number[] = [], I: number[] = [], p = v3();
  for (let i = 0; i <= nv; i++) for (let j = 0; j <= nu; j++) { const [a, b, c] = fn(j / nu, i / nv, p); P.push(p.x, p.y, p.z); U.push(a, b); C.push(c.r, c.g, c.b); if (i < nv && j < nu) { const o = i * (nu + 1) + j; I.push(o, o + 1, o + nu + 1, o + 1, o + nu + 2, o + nu + 1); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
}
const lathe = (pts: [number, number][], n = 10) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), n);
const capTop = (R: number, H: number, t: number, a: number, phase: number) => H * (1 - Math.pow(t, 2.1)) + R * .1 * Math.exp(-t * t * 55) - R * .1 * sm(.78, 1, t) + Math.sin(a * 5 + phase) * R * .045 * t * t * t;

interface Glow { p: V3; s: number; c: number; k?: number; sway?: number }
const quad = () => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-.5, -.5, 0, .5, -.5, 0, .5, .5, 0, -.5, .5, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); return g; };
const inst = (n: number, lists: Record<string, [number, number[]]>) => { const g = quad(); for (const [k, [size, a]] of Object.entries(lists)) g.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(a), size)); g.instanceCount = n; return g; };
const effect = (scene: THREE.Object3D, name: string, g: THREE.BufferGeometry, uniforms: Record<string, any>, vertexShader: string, fragmentShader: string, order: number, add = true) => {
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms, vertexShader, fragmentShader }), o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = order; o.name = name; scene.add(o); return o;
};

function build(ctx: Ctx) {
  const rnd = ctx.random(625), rr = (a: number, b: number) => a + rnd() * (b - a), ground = ctx.height, uTime = ctx.uTime;
  const all = new THREE.Group(); all.name = 'swamp small'; ctx.scene.add(all);
  const tall = new THREE.Group(); tall.name = 'swamp landmarks'; ctx.scene.add(tall);
  const plank = plankTex(), moss = mossTex(), barkT = bark(0x6e4a40, 1.4), shingle = tiles(0x5a4156, 5, 1.6);
  const wood = self(plank, [.22, .16, .15]), flat = self(null, [.22, .2, .24], THREE.DoubleSide), mossM = self(moss, [.2, .23, .26]), barkM = self(barkT, [.14, .13, .17]), capM = self(capTex(), [.28, .28, .45]), stemM = self(null, [.3, .24, .42]), shingleM = self(shingle, [.18, .15, .2]), signM = self(signTex(), [.55, .45, .35]);
  const glow = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const glows: Glow[] = [], pools: { p: V3; r: number; c: number }[] = [], mirrors: { x: number; z: number; w: number; l: number; c: number }[] = [];

  const lake = ctx.water.surface(Array.from({ length: 48 }, (_, i) => [S.x + Math.cos(i / 48 * TAU) * 57, S.z + Math.sin(i / 48 * TAU) * 57] as [number, number]), WY, 'swamp') as THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  for (const k of ['vertexShader', 'fragmentShader'] as const) lake.material[k] = lake.material[k].replace(/#ifdef USE_FOG/g, '\n#ifdef USE_FOG').replace(/#endif/g, '#endif\n');
  ctx.marks.circle(S.x, S.z, 56, 'short'); ctx.marks.circle(S.x, S.z, 50, 'none');

  const way = new Batch(all, 'walkway');
  const curve = new THREE.CatmullRomCurve3(WAY.map(([r, f]) => { const p = at(r, f); return v3(p[0], 0, p[1]); })), L = curve.getLength();
  const startY = Math.max(DECK, ground(...at(0, -8)) + .07);
  const deckY = (s: number) => THREE.MathUtils.lerp(startY, DECK, sm(0, 6.5, s)) + .12 * sm(L - 3, L, s);
  const frame = (s: number) => { const u = clamp(s / L), p = curve.getPointAt(u), t = curve.getTangentAt(u).normalize(); return { p, t, n: v3(-t.z, 0, t.x), y: deckY(s), turn: Math.atan2(-t.z, t.x) }; };
  const side = (s: number, off: number, dy = 0): V3 => { const q = frame(s); return [q.p.x + q.n.x * off, q.y + dy, q.p.z + q.n.z * off]; };
  const sOf = (f: number) => { let best = 0, d = 1e9; const p = at(0, 0); for (let s = 0; s <= L; s += .2) { const q = curve.getPointAt(s / L), e = Math.abs((q.x - p[0]) * F[0] + (q.z - p[1]) * F[1] - f); if (e < d) { d = e; best = s; } } return best; };
  const bolt = lathe([[0, .022], [.034, .012], [.04, -.01]], 6);
  let i = 0; for (let s = .2; s < L - .1; i++) {
    const beam = i % 5 === 3, wide = beam ? .34 : rr(.56, .7), q = frame(s + wide / 2), len = beam ? 2.86 : rr(2.46, 2.66), off = rr(-.05, .05), turn = q.turn + rr(-.03, .03), y = q.y + rr(-.012, .012) + (beam ? .018 : 0);
    const k = rr(.8, 1.18), tint = beam ? new THREE.Color(.46 * k, .26 * k, .24 * k).getHex() : new THREE.Color(k, k * rr(.92, 1), k * rr(.88, 1)).getHex();
    way.box(wood, wide, beam ? .13 : .09, len, [q.p.x + q.n.x * off, y - (beam ? .065 : .045), q.p.z + q.n.z * off], [rr(-.012, .012), turn, rr(-.015, .015)], tint, .022);
    for (const e of [-1, 1]) { const d = e * (len / 2 - .16) + off; way.add(flat, bolt, [q.p.x + q.n.x * d, y + .006, q.p.z + q.n.z * d], [0, rr(0, 3), 0], beam ? 0x8a6a58 : 0x3b2a2c); }
    s += wide + .055;
  }
  for (let s = 0; s < L - .1; s += 1.5) { const e = Math.min(L, s + 1.55); for (const o of [-.95, .95]) way.beam(wood, side(s, o, -.18), side(e, o, -.18), .16, .2, 0x6a3c34); }
  for (let s = 1; s < L; s += 2.6) { way.beam(wood, side(s, -1.42, -.3), side(s, 1.42, -.3), .17, .17, 0x5a302c); for (const o of [-1.08, 1.08]) { const a = side(s, o, -.25); way.pole(wood, [a[0] + rr(-.12, .12), -1.4, a[2] + rr(-.12, .12)], a, .14, .11, 0x54342f, 7); } if (deckY(s) - WY < 1) way.beam(wood, side(s, -1.05, -.9), side(s, 1.05, -.35), .08, .08, 0x4a2c2a); }
  const hat = lathe([[0, .25], [.07, .245], [.13, .2], [.158, .13], [.162, .055], [.225, .03], [.235, .005], [.19, -.012], [.12, 0]], 10), band = lathe([[.164, -.022], [.172, 0], [.164, .022]], 9);
  const ringG = new THREE.TorusGeometry(.142, .026, 3, 8);
  const postAt = (p: V3, h: number, lamp: boolean) => {
    const lean: V3 = [p[0] + rr(-.03, .03), p[1] + h, p[2] + rr(-.03, .03)], dir = v3(...lean).sub(v3(...p)), on = (t: number): V3 => [p[0] + dir.x * t / h, p[1] + t, p[2] + dir.z * t / h];
    way.pole(wood, [p[0], p[1] - .4, p[2]], lean, .165, .138, 0xb0604e, 8);
    for (const t of [h - .2, h - .29]) way.add(flat, ringG, on(t), [Math.PI / 2 + rr(-.08, .08), 0, 0], 0xc98a52);
    way.add(flat, lathe([[.182, -.09], [.188, .06], [.15, .11]], 8), on(.12), [0, 0, 0], 0x2a6a70);
    way.add(flat, band, on(h - .07), [0, 0, 0], 0x256a74, [1, 2.2, 1]);
    if (!lamp) { way.add(flat, hat, on(h - .015), [rr(-.1, .1), 0, rr(-.1, .1)], 0x22737e, [.88, .9, .88]); way.add(flat, band, on(h + .03), [0, 0, 0], 0xf0c468, [.89, .7, .89]); way.add(flat, new THREE.OctahedronGeometry(.045, 0), on(h + .222), [0, 0, 0], 0x7ad6d8); return; }
    const [x, , z] = on(h), y = p[1] + h;
    way.box(flat, .32, .05, .32, [x, y + .02, z], [0, 0, 0], 0x2b2630);
    way.box(glow, .19, .24, .19, [x, y + .17, z], [0, 0, 0], 0xffdc92, .035);
    for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) way.box(flat, .035, .3, .035, [x + dx * .11, y + .18, z + dz * .11], [0, 0, 0], 0x2b2630, .006);
    way.add(flat, new THREE.ConeGeometry(.24, .16, 4), [x, y + .41, z], [0, Math.PI / 4, 0], 0x2f98a2);
    way.add(flat, new THREE.TorusGeometry(.045, .012, 4, 8), [x, y + .52, z], [0, 0, 0], 0x2b2630);
    glows.push({ p: [x, y + .17, z], s: 1.5, c: 0xffb24a, k: .75 }, { p: [x, y + .17, z], s: .42, c: 0xfff0c0, k: .9 });
  };
  const s5 = sOf(5.3); let n = 0;
  for (let s = s5 - 3.1 * Math.floor((s5 - .6) / 3.1); s < L - .5; s += 3.1, n++) {
    const k = Math.round((s - s5) / 3.1);
    for (const e of [-1, 1]) {
      if (k === -1) { way.rope(flat, side(s - 3.1, e * 1.36, .83), side(s + 3.1, e * 1.36, .83), .2, .032, 0xc07548, 14); continue; }
      const lamp = k > 0 && ((k % 3 === 2 && e === 1) || (k % 3 === 0 && e === -1)), h = lamp ? 1.32 : rr(1.02, 1.12), p = side(s, e * 1.36);
      postAt(p, h, lamp);
      if (lamp) { const q = side(s, e * .55, .03); pools.push({ p: q, r: 1.5, c: 0x9a5c22 }); const m = side(s, e * 2.3); mirrors.push({ x: m[0], z: m[2], w: .7, l: 5, c: 0xc98a3a }); }
      if (k !== -2 && s + 3.1 < L - .5) { const a = side(s, e * 1.36, .83), b = side(s + 3.1, e * 1.36, .83); way.rope(flat, a, b, .13, .032, 0xd1804a, 9); }
    }
  }
  for (let s = 3; s < L - 3; s += rr(1.8, 3.4)) { const e = rnd() < .5 ? -1 : 1, p = side(s, e * 1.34, -.06); for (let k = 0; k < 7; k++) { const a = rr(0, TAU), l = rr(.14, .34); way.add(flat, new THREE.ConeGeometry(.035, l, 4), [p[0] + Math.cos(a) * .08, p[1] + rr(-.04, .08), p[2] + Math.sin(a) * .08], [Math.sin(a) * rr(.6, 1.9), 0, -Math.cos(a) * rr(.6, 1.9)], rnd() < .5 ? 0x4f9a62 : 0x2f7458); } }
  for (const e of [-1, 1]) { const p = side(.25, e * 1.42); postAt(p, 1.45, true); pools.push({ p: side(.5, e * .8, .03), r: 1.3, c: 0x8a5220 }); }
  { const p = side(.5, -1.95), y = ground(p[0], p[2]); way.pole(wood, [p[0], y - .3, p[2]], [p[0], y + 1.15, p[2]], .07, .06, 0x8a5240, 7); way.add(flat, hat, [p[0], y + 1.15, p[2]], [0, 0, 0], 0x22737e, [.6, .6, .6]); const turn = Math.atan2(F[0], F[1]) + Math.PI + .25; way.box(wood, 1.04, .4, .07, [p[0], y + .86, p[2]], [0, turn, .03], 0x8a5240, .02); way.add(signM, half(1), [p[0] + Math.sin(turn) * .045, y + .86, p[2] + Math.cos(turn) * .045], [0, turn, .03], 0xffffff, [.98, .34, 1]); ctx.solid.circle(p[0], p[2], .2); }
  way.finish(false);
  const jettyS = L;
  for (let s = 0; s < jettyS - .01; s += 1.1) {
    const e = Math.min(jettyS, s + 1.1), a = frame(s), b = frame(e), mx = (a.p.x + b.p.x) / 2, mz = (a.p.z + b.p.z) / 2, dx = b.p.x - a.p.x, dz = b.p.z - a.p.z, l = Math.hypot(dx, dz);
    ctx.solid.floor(mx, mz, 2.9, l + .6, Math.atan2(dx, dz), a.y, b.y);
  }
  for (let s = .9; s < L - .2; s += .42) for (const o of [-1.47, 1.47]) { const q = frame(s); ctx.solid.circle(q.p.x + q.n.x * o, q.p.z + q.n.z * o, .22, q.y - .8, q.y + 1.3); }
  const nearWay = (x: number, z: number) => { let d = 1e9; for (let s = 0; s <= L; s += 1) { const p = curve.getPointAt(s / L); d = Math.min(d, Math.hypot(p.x - x, p.z - z)); } return d; };
  const rim: [number, number][] = [];
  for (let k = 0; k < 72; k++) { const a = k / 72 * TAU; let r = 62; while (r > 24 && ground(S.x + Math.cos(a) * r, S.z + Math.sin(a) * r) > WY - .02) r -= .4; rim.push([S.x + Math.cos(a) * (r + .5), S.z + Math.sin(a) * (r + .5)]); }
  rim.forEach((a, k) => { const b = rim[(k + 1) % 72], mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2; if (nearWay(mx, mz) > 3.4) ctx.solid.box(mx, mz, Math.hypot(b[0] - a[0], b[1] - a[1]) + .3, .3, Math.atan2(-(b[1] - a[1]), b[0] - a[0]), -3, WY + 1.6); });

  const feet: [number, number, number][] = [], caps = new Batch(tall, 'mushrooms'), stems = new THREE.Color(), pale = lin(0xd9c4f0), dusk = lin(0x6a4a78), pink = lin(0xffc8ff), violet = lin(0x8a58d0);
  const stemCol = (t: number, j: number) => stems.copy(dusk).lerp(pale, sm(.05, 1, t)).multiplyScalar(j % 2 ? 1 : .76);
  const cap = (p: THREE.Vector3, r: number, tiltX: number, tiltZ: number, hue = 0xffffff, detail = 40) => {
    const H = r * rr(.4, .55), ph = rr(0, TAU), tint = lin(hue), M = new THREE.Matrix4().compose(p, new THREE.Quaternion().setFromEuler(new THREE.Euler(tiltX, 0, tiltZ)), v3(1, 1, 1)), wavy = (a: number, t: number) => r * t * (1 + .045 * Math.sin(a * 4 + ph) * t);
    const top = sheet(detail, detail > 28 ? 8 : 5, (u, t, out) => { const a = u * TAU; out.set(Math.cos(a) * wavy(a, t), capTop(r, H, t, a, ph), Math.sin(a) * wavy(a, t)); return [u * 3, t, tint.clone().multiplyScalar(.82 + .34 * sm(.55, 1, t) + .1 * Math.sin(a + 2) * t)]; });
    caps.put(capM, top, M);
    caps.put(glow, sheet(detail, 1, (u, t, out) => { const a = u * TAU, k = 1 - t * .035; out.set(Math.cos(a) * wavy(a, 1) * k, capTop(r, H, 1, a, ph) - t * r * .075, Math.sin(a) * wavy(a, 1) * k); return [u, t, lin(t ? 0x9a6ad8 : 0xc9b0ff).multiply(tint)]; }), M);
    const g = detail > 28 ? 80 : 28;
    caps.put(glow, sheet(g, detail > 28 ? 4 : 3, (u, t, out) => { const j = Math.round(u * g), a = u * TAU, rim = capTop(r, H, 1, a, ph) - r * .075, rad = THREE.MathUtils.lerp(wavy(a, 1) * .965, r * .12, t), pleat = j % 2 ? 1 : 0; out.set(Math.cos(a) * rad, THREE.MathUtils.lerp(rim, H * .14, t) + Math.sin(t * Math.PI) * r * .12 - pleat * r * .05 * Math.sin((t * .85 + .08) * Math.PI), Math.sin(a) * rad); const c = violet.clone().lerp(pink, Math.pow(t, .8)); if (pleat) c.multiplyScalar(.55); return [u, t, c.multiply(tint)]; }), M);
    glows.push({ p: [p.x, p.y - r * .12, p.z], s: r * 2.1, c: 0xa25ae0, k: .3 });
    if (detail > 28) for (let k = 0; k < 7; k++) { const a = rr(0, TAU), d = r * rr(.6, .93), len = rr(.2, .55) * Math.min(1.6, r); const q = v3(Math.cos(a) * d, capTop(r, H, 1, a, ph) - r * .08, Math.sin(a) * d).applyMatrix4(M); caps.pole(glow, [q.x, q.y, q.z], [q.x, q.y - len, q.z], .006, .004, 0x9a78d0, 3); caps.add(glow, new THREE.OctahedronGeometry(.045, 0), [q.x, q.y - len, q.z], [0, 0, 0], 0xe8d0ff); }
  };
  const clump = (foot: [number, number], list: [number, number, number, number][], detail = 40, hue = 0xffffff, mirror = true) => {
    const [bx, bz] = at(...foot), by = Math.min(ground(bx, bz), WY) - .5, low = Math.min(...list.map(c => c[2])) + DECK, fork = v3(bx, by + Math.max(.6, (low - by) * .42), bz), big = Math.max(...list.map(c => c[3]));
    caps.put(stemM, tube([v3(bx, by, bz), v3(bx + rr(-.2, .2), (by + fork.y) / 2, bz + rr(-.2, .2)), fork], t => big * (.34 - .16 * t) + .28 * big * Math.pow(1 - t, 4), 8, 12, (t, j) => stemCol(t * .4, j)), new THREE.Matrix4());
    for (const [r, f, h, rad] of list) {
      const [x, z] = at(r, f), end = v3(x, DECK + h, z), dx = x - bx, dz = z - bz, mid = v3(bx + dx * .78 + rr(-.3, .3), THREE.MathUtils.lerp(fork.y, end.y, .42), bz + dz * .78 + rr(-.3, .3)), neck = v3(x - dx * .07, end.y - rad * .45, z - dz * .07);
      caps.put(stemM, tube([fork.clone().add(v3(0, -.4, 0)), mid, neck, end.clone().add(v3(0, rad * .2, 0))], t => rad * (.16 - .075 * Math.sin(t * Math.PI * .8)) + rad * .09 * sm(.86, 1, t), detail > 28 ? 16 : 9, detail > 28 ? 10 : 7, stemCol), new THREE.Matrix4());
      caps.add(glow, new THREE.TorusGeometry(rad * .15, rad * .028, 4, 10), [neck.x, neck.y - rad * .1, neck.z], [Math.PI / 2, 0, 0], 0xd9a8ff);
      cap(end, rad, rr(-.09, .09) + THREE.MathUtils.clamp(dz * .04, -.12, .12), rr(-.09, .09) - THREE.MathUtils.clamp(dx * .04, -.12, .12), hue, detail);
      if (mirror && ground(x, z) < WY) mirrors.push({ x, z, w: rad * 1.2, l: rad * 5, c: 0x55389a });
    }
    pools.push({ p: [bx, WY + .03, bz], r: big * 2.3, c: 0x2c1a58 }); feet.push([bx, bz, big]);
    if (ground(bx, bz) > WY - .2) ctx.solid.circle(bx, bz, big * .4);
  };
  clump([4.6, 21], [[3.2, 20, 4.1, 1.72], [5.7, 22.5, 5, 1.45], [1.5, 19.5, 2.35, .95], [6.2, 18.2, 3.3, 1.3], [5.6, 17.6, 1.8, .92], [3.6, 23, 2.3, .85]]);
  clump([-11.6, 14], [[-9.8, 13, 3, 1.5], [-10.4, 12.2, 1.65, .85], [-9.6, 15.5, .85, .95], [-13, 16, 4.4, 1.6]]);
  clump([1, 25], [[.1, 23.5, .85, .75], [1.6, 26, 1.7, 1]], 32);
  clump([-15.5, 29], [[-13, 29, .7, 1], [-16, 27, 2.2, 1.2]], 32);
  clump([10, 31], [[9, 30, 3.4, 1.7], [11.5, 34, 5.2, 2], [8.2, 33, 2, 1]], 32);
  clump([13, 12], [[12, 12, 3.6, 1.6], [14, 15, 5, 1.8]], 32, 0xf4c8ff);
  clump([-19, 40], [[-17, 40, 3.8, 2.2], [-20, 37, 2, 1.3]], 24);
  clump([8, 46], [[7, 45, 4.5, 2.1], [10, 49, 2.6, 1.5]], 24);
  clump([-20, 8], [[-18, 9, 3, 1.7], [-21, 12, 5, 2]], 24);
  clump([-4, 62], [[-6, 62, 5, 2.4], [-1, 64, 3, 1.6]], 24);
  clump([18, 24], [[17, 24, 4, 2], [19, 28, 2.4, 1.2]], 24);
  clump([-26, 24], [[-24, 24, 4, 2.2]], 24);

  const [gx, gz] = at(...GIANT as [number, number]), GR = 6.4, GY = 8.5, GH = GR * .5;
  caps.put(stemM, tube([v3(gx - .9, -1.4, gz + .4), v3(gx + .5, 2.6, gz - .2), v3(gx + .3, 6.4, gz), v3(gx, GY + .5, gz)], t => 1.35 - .7 * Math.sin(t * Math.PI * .7) + 1.1 * Math.pow(1 - t, 4) + .45 * sm(.85, 1, t), 24, 18, stemCol), new THREE.Matrix4());
  for (let k = 0; k < 7; k++) { const a = k / 7 * TAU + .3; caps.put(stemM, tube([v3(gx - .4 + Math.cos(a) * .6, 2.2, gz + Math.sin(a) * .6), v3(gx - .6 + Math.cos(a) * 1.9, .9, gz + Math.sin(a) * 1.9), v3(gx - .7 + Math.cos(a) * 3.4, -.3, gz + Math.sin(a) * 3.4)], t => .42 * (1 - t) + .07, 8, 8, (t, j) => stemCol(.45 - t * .4, j)), new THREE.Matrix4()); }
  cap(v3(gx, GY, gz), GR, .02, -.03, 0xffeaff, 56);
  ctx.solid.circle(gx, gz, 2.2); pools.push({ p: [gx, WY + .04, gz], r: 12, c: 0x3a2070 }); mirrors.push({ x: gx - F[0] * 4, z: gz - F[1] * 4, w: 6, l: 17, c: 0x30205c });
  for (let k = 0; k < 3; k++) { const a = k * 2.1 + 1, rad = rr(.7, 1), p = v3(gx + Math.cos(a) * 1.7, 2 + k * 1.5, gz + Math.sin(a) * 1.7); caps.put(stemM, tube([v3(gx + Math.cos(a) * .5, p.y - 1, gz + Math.sin(a) * .5), v3(p.x, p.y - .5, p.z), p], t => rad * .2 - .06 * t, 8, 8, stemCol), new THREE.Matrix4()); cap(p, rad, rr(-.1, .1), rr(-.1, .1), 0xffffff, 24); }
  caps.finish(false);
  const toView = Math.atan2(-F[1] + R[1] * .8, -F[0] + R[0] * .8), chute = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, emissive: 0x6c687c });
  chute.onBeforeCompile = s => { s.uniforms.uTime = uTime; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;').replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat loose = uv.y * uv.y; transformed.y += sin( uTime * 1.5 + uv.x * 25. ) * .14 * loose; transformed.x += sin( uTime * 1.1 + uv.x * 13. ) * .09 * loose;'); };
  const CR = 3.7, px = gx + Math.cos(toView) * 1.7, pz = gz + Math.sin(toView) * 1.7, PY = GY + GH + .85;
  const lean = new THREE.Matrix4().compose(v3(px, PY, pz), new THREE.Quaternion().setFromAxisAngle(v3(F[0], 0, F[1]), .22), v3(1, 1, 1));
  const cloth = (u: number, t: number, out: THREE.Vector3) => {
    const a = u * TAU, puff = Math.abs(Math.sin(a * 6)), e = t * 1.42, rad = CR * Math.sin(e) * (1 + .07 * puff * t);
    return out.set(Math.cos(a) * rad, CR * .72 * (Math.cos(e) - .15) + puff * .5 * t * t * t * t + puff * .12 * Math.sin(e), Math.sin(a) * rad).applyMatrix4(lean);
  };
  const chuteG = sheet(120, 12, (u, t, out) => { cloth(u, .05 + t * .95, out); const g = Math.floor(u * 12 + .001) % 2, seam = Math.abs(Math.sin(u * TAU * 6)) < .12; return [u, t, lin(seam ? 0x9a7088 : t > .86 ? 0xe0603c : g ? 0xfffaf0 : 0xc4d0f4).multiplyScalar(.74 + .26 * Math.pow(Math.abs(Math.sin(u * TAU * 6)), .5))]; });
  const chuteM = new THREE.Mesh(chuteG, chute); chuteM.name = 'parachute'; tall.add(chuteM);
  const lines = new Batch(tall, 'chute lines'), knot: V3 = [gx + Math.cos(toView) * 2.6, GY + GH - .1, gz + Math.sin(toView) * 2.6], hang = v3();
  for (let k = 0; k < 12; k++) { cloth(k / 12, 1, hang); lines.pole(flat, [hang.x, hang.y, hang.z], knot, .022, .022, 0xe8e0d8, 3); }
  lines.add(flat, new THREE.TorusGeometry(.2, .07, 5, 9), knot, [0, -toView, 0], 0x8a5a3a);
  { const over: V3 = [gx + Math.cos(toView) * GR * 1.02, GY + .35, gz + Math.sin(toView) * GR * 1.02]; lines.rope(flat, knot, over, -.55, .035, 0xd8c8b0, 12); lines.rope(flat, over, [over[0] + .5, 2.6, over[2] + .3], .05, .03, 0xd8c8b0); }
  lines.finish(false);

  const [hx, hz] = at(...HOUSE as [number, number]), end = frame(L).p, turn = Math.atan2(end.x - hx, end.z - hz), FY = deckY(L) - .01, c = Math.cos(turn), sn = Math.sin(turn);
  const H = new Batch(tall, 'ferry house', [hx, FY, hz], turn);
  const world = (x: number, y: number, z: number): V3 => [hx + x * c + z * sn, FY + y, hz - x * sn + z * c];
  const HW = 6.6, HD = 4.8, WH = 2.85, RH = 2.75, fz = HD / 2;
  const timber = (w: number, h: number, d: number, p: V3, tint: number, r: V3 = [0, 0, 0]) => H.box(wood, w, h, d, p, r, tint, .03);
  for (const x of [-3.1, -1, 1, 3.1]) for (const z of [-2.2, 0, 2.2]) H.pole(wood, [x + rr(-.15, .15), -2.8, z], [x, 0, z], .18, .14, 0x4a2e2e, 7);
  timber(HW + .4, .28, HD + .4, [0, -.14, 0], 0x5a342c);
  for (let k = 0; k < 17; k++) { const x = -HW / 2 + .2 + k * (HW - .4) / 16, top = WH + RH * (1 - Math.abs(x) / (HW / 2)) - .05, t = new THREE.Color().setScalar(rr(.56, .78)).multiply(new THREE.Color(1, .9, .95)).getHex(); timber(.385, top, .16, [x, top / 2, fz - .1], t, [0, 0, rr(-.006, .006)]); timber(.385, top, .16, [x, top / 2, -fz + .1], t); }
  for (const s of [-1, 1]) for (let k = 0; k < 11; k++) { const z = -fz + .3 + k * (HD - .6) / 10; timber(.16, WH, .41, [s * (HW / 2 - .08), WH / 2, z], new THREE.Color().setScalar(rr(.52, .72)).getHex()); }
  for (const s of [-1, 1]) { for (const z of [-fz, fz]) timber(.3, WH + .15, .3, [s * HW / 2, WH / 2, z], 0x8a5240); timber(.2, .2, HD + .3, [s * HW / 2, WH, 0], 0x7a4638); }
  for (const z of [fz + .02, -fz - .02]) { timber(HW + .35, .2, .18, [0, WH, z], 0x8a5240); timber(HW + .2, .18, .14, [0, .1, z], 0x6a3c30); }
  for (const s of [-1, 1]) for (const z of [fz + .02, -fz - .02]) H.beam(wood, [s * HW / 2, WH - .02, z], [0, WH + RH - .02, z], .42, .1, 0x8a5240);
  const slope = Math.atan2(RH, HW / 2), run = Math.hypot(RH, HW / 2) + .55, rows = 8;
  for (const s of [-1, 1]) {
    for (let j = 0; j < rows; j++) { const d = run - (j + .5) * run / rows, x = s * Math.cos(slope) * d, y = WH + RH - Math.sin(slope) * d + .16 + j * .004; for (let k = 0; k < 6; k++) { const z = -fz - .45 + (k + .5) * (HD + .9) / 6; H.box(shingleM, run / rows + .14, .1, (HD + .9) / 6 - .015, [x + rr(-.025, .025), y + rr(-.02, .02), z], [rr(-.02, .02), 0, -s * (slope - .06) + rr(-.015, .015)], new THREE.Color().setScalar(rr(.82, 1.15)).getHex(), .025); } }
    for (const z of [fz + .5, -fz - .5]) H.beam(wood, [0, WH + RH + .2, z], [s * Math.cos(slope) * (run + .05), WH + RH + .2 - Math.sin(slope) * (run + .05), z], .24, .1, 0xb06a48);
    for (let z = -2; z <= 2; z += 1) timber(.55, .13, .13, [s * (HW / 2 + .2), WH - .1, z], 0x9a5a42);
  }
  timber(.22, .24, HD + 1.2, [0, WH + RH + .24, 0], 0x8a5240);
  H.add(flat, new THREE.SphereGeometry(.16, 8, 6), [0, WH + RH + .46, fz + .5], [0, 0, 0], 0x2f98a2);
  H.add(flat, new THREE.ConeGeometry(.06, .4, 6), [0, WH + RH + .72, fz + .5], [0, 0, 0], 0xd9a650);
  H.box(flat, .55, 1.3, .55, [1.9, WH + 1.7, -.8], [0, 0, .02], 0x6a5660, .08); H.box(flat, .72, .16, .72, [1.9, WH + 2.4, -.8], [0, 0, 0], 0x8a707a, .05);
  const wy = WH + 1.02, wz = fz + .04;
  H.add(glow, new THREE.CircleGeometry(.72, 28), [0, wy, wz], [0, 0, 0], 0xd9ffd8); H.add(glow, new THREE.CircleGeometry(.36, 20), [0, wy, wz + .005], [0, 0, 0], 0xfffbe0);
  H.add(wood, new THREE.TorusGeometry(.76, .12, 8, 28), [0, wy, wz + .05], [0, 0, 0], 0xc07a50); H.add(flat, new THREE.TorusGeometry(.91, .035, 5, 28), [0, wy, wz + .04], [0, 0, 0], 0x2f98a2);
  for (let k = 0; k < 4; k++) timber(k % 2 ? .055 : .075, 1.48, .06, [0, wy, wz + .06], 0x4a2a26, [0, 0, k * Math.PI / 4]);
  H.add(wood, new THREE.TorusGeometry(.2, .045, 6, 16), [0, wy, wz + .09], [0, 0, 0], 0x6a3c30);
  glows.push({ p: world(0, wy, fz + .5), s: 4.2, c: 0xa8e878, k: .5 }, { p: world(0, wy, fz + .3), s: 1.5, c: 0xf4ffc8, k: .55 });
  for (let k = 0; k < 4; k++) timber(.27, 2.1, .1, [-.41 + k * .275, 1.05, fz + .02], new THREE.Color().setScalar(k % 2 ? .9 : 1.05).multiply(new THREE.Color(1, .72, .6)).getHex());
  for (const y of [.5, 1.6]) timber(1.14, .1, .05, [0, y, fz + .1], 0x3a2628);
  for (const s of [-1, 1]) timber(.16, 2.25, .2, [s * .66, 1.12, fz + .04], 0xc07a50); timber(1.6, .2, .24, [0, 2.3, fz + .05], 0xc07a50);
  H.add(flat, new THREE.TorusGeometry(.07, .018, 6, 10), [.36, 1.05, fz + .13], [0, 0, 0], 0xf0c060); timber(1.5, .12, .5, [0, .06, fz + .3], 0x8a5a44);
  for (const s of [-1, 1]) {
    const x = s * 2.05, y = 1.45;
    H.box(glow, .9, .95, .04, [x, y, fz + .02], [0, 0, 0], 0xffc468, .01); H.box(glow, .5, .55, .04, [x, y - .08, fz + .03], [0, 0, 0], 0xffe6a0, .2);
    for (const dx of [-.5, 0, .5]) timber(dx ? .1 : .05, 1.08, .1, [x + dx, y, fz + .07], 0xb06a48);
    for (const dy of [-.52, 0, .52]) timber(1.1, dy ? .1 : .05, .1, [x, y + dy, fz + .07], 0xb06a48);
    timber(1.3, .09, .24, [x, y - .62, fz + .13], 0xc98458);
    for (const e of [-1, 1]) { const sx = x + e * .83; H.box(flat, .46, 1.02, .07, [sx, y, fz + .09], [0, -e * .3, rr(-.02, .02)], 0x2a7a82, .02); for (let k = -3; k <= 3; k++) H.box(flat, .36, .05, .04, [sx, y + k * .13, fz + .14], [0, -e * .3, 0], 0x3f9aa0, .008); }
    for (const dx of [-.32, .26]) { H.add(flat, new THREE.CylinderGeometry(.11, .1, .2, 9), [x + dx, y - .47, fz + .17], [0, 0, 0], dx < 0 ? 0x9a9aa8 : 0xc9743e); for (let k = 0; k < 7; k++) H.add(flat, new THREE.SphereGeometry(.055, 5, 4), [x + dx + rr(-.11, .11), y - .3 + rr(-.05, .09), fz + .17 + rr(-.06, .07)], [0, 0, 0], k < 5 ? 0x4f9a5a : 0xf48ab0); }
    glows.push({ p: world(x, y, fz + .35), s: 2.1, c: 0xd9822c, k: .5 });
    const m = world(x, 0, fz + 4.5); mirrors.push({ x: m[0], z: m[2], w: 1, l: 7, c: 0xb87428 });
  }
  { const m = world(0, 0, fz + 5); mirrors.push({ x: m[0], z: m[2], w: 2.2, l: 12, c: 0x5c8a3a }); }
  for (const s of [-1, 1]) { H.box(glow, .04, .7, .8, [s * (HW / 2 + .01), 1.5, 0], [0, 0, 0], 0xffb458, .01); for (const d of [-.43, 0, .43]) timber(.1, .84, .07, [s * (HW / 2 + .04), 1.5, d], 0xb06a48); for (const d of [-.4, .4]) timber(.1, .07, .94, [s * (HW / 2 + .04), 1.5 + d, 0], 0xb06a48); }
  const JD = 3.5, jz = fz + JD / 2 + .1;
  for (let z = fz + .2; z < fz + JD; z += .46) timber(HW + rr(.3, .7), .1, .42, [rr(-.08, .08), -.05, z + .2], new THREE.Color().setScalar(rr(.8, 1.12)).getHex(), [0, rr(-.015, .015), 0]);
  for (const s of [-1, 1]) for (const z of [fz + .5, fz + JD - .15]) { const x = s * 3.35; H.pole(wood, [x, -2.6, z], [x, 1.05, z], .17, .14, 0x8a5240, 9); H.add(flat, hat, [x, 1.05, z], [0, 0, 0], 0x2f98a2); H.add(flat, band, [x, 1.1, z], [0, 0, 0], 0xf0c468, [1.01, .7, 1.01]); }
  for (const s of [-1, 1]) H.rope(flat, [s * 3.35, .85, fz + .5], [s * 3.35, .85, fz + JD - .15], .14, .032, 0xd1804a);
  for (const s of [-1, 1]) H.rope(flat, [s * 3.35, .85, fz + JD - .15], [s * 1.5, .85, fz + JD - .05], .12, .032, 0xd1804a);
  timber(1.5, .09, .5, [-2.3, .42, fz + .45], 0xc98458); for (const x of [-2.95, -1.65]) for (const z of [fz + .28, fz + .62]) timber(.09, .4, .09, [x, .2, z], 0x6a3c30);
  H.box(flat, .62, .14, .44, [-2.62, .53, fz + .45], [0, .08, 0], 0xc4485a, .06); H.box(flat, .6, .14, .44, [-1.95, .53, fz + .45], [0, -.1, 0], 0x2f98a2, .06);
  H.add(wood, new THREE.CylinderGeometry(.34, .3, .07, 14), [-1.7, .34, fz + 1.35], [0, 0, 0], 0xc98458); for (const x of [-.2, .2]) timber(.06, .32, .06, [-1.7 + x, .16, fz + 1.35], 0x6a3c30);
  for (const [x, z] of [[-1.82, 1.25], [-1.62, 1.48]]) { H.add(glow, new THREE.CylinderGeometry(.038, .03, .1, 8), [x, .43, fz + z], [0, 0, 0], 0xc46a20); H.add(flat, new THREE.TorusGeometry(.04, .006, 4, 10), [x, .485, fz + z], [Math.PI / 2, 0, 0], 0xf0d8a0); }
  H.add(flat, lathe([[0, 0], [.11, .01], [.13, .09], [.07, .17], [.035, .19], [.045, .22], [0, .25]], 10), [-1.52, .375, fz + 1.22], [0, 0, 0], 0xe08048);
  H.add(wood, lathe([[0, 0], [.3, 0], [.39, .4], [.3, .82], [0, .82]], 14), [2.75, 0, fz + .55], [0, 0, 0], 0xa06048); for (const [y, r] of [[.14, .34], [.68, .34]]) H.add(flat, new THREE.TorusGeometry(r, .025, 4, 16), [2.75, y, fz + .55], [Math.PI / 2, 0, 0], 0x4a4450);
  for (let k = 0; k < 4; k++) H.add(flat, new THREE.TorusGeometry(.3 - k * .045, .045, 5, 14), [2.3, .04 + k * .025, fz + 1.5], [Math.PI / 2, 0, k], 0xd1a060);
  for (let k = 0; k < 8; k++) H.put(flat, new THREE.TorusGeometry(.32, .085, 6, 4, TAU / 8), new THREE.Matrix4().makeTranslation(HW / 2 + .1, 1.55, 1.3).multiply(new THREE.Matrix4().makeRotationY(Math.PI / 2)).multiply(new THREE.Matrix4().makeRotationZ(k * TAU / 8)), k % 2 ? 0xf4ecdc : 0xd8503e);
  H.beam(wood, [3.12, 0, fz + .2], [2.95, 2.4, fz + .1], .07, .07, 0xc98458); H.box(wood, .26, .6, .04, [3.14, .3, fz + .21], [0, 0, .07], 0x2f8a90);
  for (const [x, y] of [[-1.05, 2.15], [1.75, 2.45]]) { H.box(glow, .15, .2, .15, [x, y, fz + .26], [0, 0, 0], 0xffdc92, .04); H.add(flat, new THREE.ConeGeometry(.16, .11, 4), [x, y + .16, fz + .26], [0, Math.PI / 4, 0], 0x2b2630); H.box(flat, .14, .03, .14, [x, y - .12, fz + .26], [0, 0, 0], 0x2b2630); H.beam(flat, [x, y + .22, fz], [x, y + .22, fz + .28], .025, .025, 0x2b2630); glows.push({ p: world(x, y, fz + .36), s: 1.2, c: 0xffaa40, k: .7 }); pools.push({ p: world(x, .03, fz + .8), r: 1.4, c: 0x8a5220 }); }
  H.finish(false);
  const board = new THREE.Group(); board.position.set(0, 2.98, fz + .34); H.group.add(board);
  const sb = new Batch(board, 'ferry sign'); sb.box(wood, 2.06, .66, .07, [0, -.4, 0], [0, 0, 0], 0x8a5240, .03); sb.add(signM, half(0), [0, -.4, .042], [0, 0, 0], 0xffffff, [1.96, .58, 1]); for (const x of [-.8, .8]) sb.pole(flat, [x, 0, 0], [x, -.1, 0], .012, .012, 0x2b2630, 4); sb.finish(false);
  const boat = new THREE.Group(), bp = world(-4.6, 0, fz + 1.7); boat.position.set(bp[0], WY, bp[2]); boat.rotation.y = turn + .12; tall.add(boat);
  const bb = new Batch(boat, 'boat'), hull = (inside: number, hue: number) => sheet(20, 6, (u, t, out) => { const z = (u - .5) * 3.2, w = .68 * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(z) / 1.62, 2.4)), .7) + .02, a = (t - .5) * Math.PI; out.set(Math.sin(a) * w * inside, .36 - Math.cos(a) * (.5 * inside) + .16 * Math.pow(Math.abs(z) / 1.6, 3), z); return [u * 3, t, lin(hue).multiplyScalar(.75 + .35 * Math.abs(t - .5) * 2)]; });
  bb.add(flat, hull(1, 0x2a7a84)); bb.add(wood, hull(.9, 0xc98458));
  for (const s of [-1, 1]) bb.put(flat, tube(Array.from({ length: 9 }, (_, k) => { const z = (k / 8 - .5) * 3.2, w = .68 * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(z) / 1.62, 2.4)), .7) + .02; return v3(s * w, .37 + .16 * Math.pow(Math.abs(z) / 1.6, 3), z); }), () => .045, 20, 6), new THREE.Matrix4(), 0xf0c468);
  for (const z of [-.6, .35]) bb.box(wood, 1.24, .06, .24, [0, .22, z], [0, 0, 0], 0xb06a48); bb.beam(wood, [-.9, .46, .5], [.85, .4, -.5], .06, .06, 0xc98458); bb.box(wood, .42, .03, .2, [-1.02, .47, .57], [0, .52, 0], 0xc98458);
  bb.finish(false);
  { const p = world(0, 0, jz + .05); ctx.solid.floor(p[0], p[2], HW + .3, JD + .55, turn, FY + .01); const q = world(0, 0, 0); ctx.solid.box(q[0], q[2], HW + .2, HD + .1, turn);
    for (const s of [-1.55, 1.55]) { const k = world(s, 0, fz + JD + .12); ctx.solid.circle(k[0], k[2], .26, FY - .8, FY + 1.4); }
    for (const s of [-1, 1]) { const a = world(s * 3.42, 0, jz); ctx.solid.box(a[0], a[2], .14, JD, turn, FY - .8, FY + 1.4); const b = world(s * 2.45, 0, fz + JD + .1); ctx.solid.box(b[0], b[2], 2.1, .14, turn, FY - .8, FY + 1.4); } }

  const wild = new Batch(all, 'swamp wild'), one = new THREE.Matrix4();
  const beadG = new THREE.OctahedronGeometry(.05, 0), bead = (p: V3, c = 0x6affe8, s = 1) => wild.add(glow, beadG, p, [0, 0, 0], c, [s, s, s]);
  const vine = (pts: THREE.Vector3[], r: number, seg = 26) => {
    const hue = lin(0x7fc890), dim = lin(0x46806a); wild.put(mossM, tube(pts, t => r * (1 - .4 * t), Math.round(seg * .7), 5, t => dim.clone().lerp(hue, .5 + .5 * Math.sin(t * 19))), one);
    const c = new THREE.CatmullRomCurve3(pts), p = v3(); for (let k = 0; k < seg * .4; k++) { const t = rnd(); c.getPointAt(t, p); const a = rr(0, TAU), q: V3 = [p.x + Math.cos(a) * r * .9, p.y + rr(.1, .9) * r, p.z + Math.sin(a) * r * .9]; bead(q, rnd() < .8 ? 0x5affe0 : 0xb8ffd0, rr(.45, 1)); if (rnd() < .12) glows.push({ p: q, s: .45, c: 0x2ae0c0, k: .6 }); }
  };
  const giant = (r: number, f: number, rad: number, h: number, crown = true) => {
    const [x, z] = at(r, f), y = Math.min(ground(x, z), WY) - .6, lx = rr(-.8, .8), lz = rr(-.8, .8), top = v3(x + lx, y + h, z + lz);
    wild.put(barkM, tube([v3(x, y, z), v3(x + lx * .1, y + h * .3, z + lz * .1), v3(x + lx * .7, y + h * .65, z + lz * .5), top], t => rad * (1 - .45 * t) + rad * .9 * Math.pow(1 - t, 6), 14, 11, t => lin(0x8a8a9a).lerp(lin(0x5f9a86), sm(.3, 0, t) + sm(.6, 1, t) * .4), .09), one);
    for (let k = 0; k < 4; k++) { const a = rr(0, TAU), s = v3(x + lx * .6, y + h * rr(.55, .8), z + lz * .6); wild.put(barkM, tube([s, s.clone().add(v3(Math.cos(a) * h * .16, h * .06, Math.sin(a) * h * .16)), s.clone().add(v3(Math.cos(a) * h * .3, h * .2, Math.sin(a) * h * .3))], t => rad * .32 * (1 - t) + .05, 6, 6, () => lin(0x76768a)), one); }
    for (let k = 0; k < 7; k++) { const a = k / 7 * TAU + rr(-.3, .3), l = rad * rr(2.4, 3.6); wild.put(barkM, tube([v3(x + Math.cos(a) * rad * .4, y + rr(1.2, 2.4), z + Math.sin(a) * rad * .4), v3(x + Math.cos(a) * rad * 1.5, y + rr(.9, 1.5), z + Math.sin(a) * rad * 1.5), v3(x + Math.cos(a + .2) * l, y + .2, z + Math.sin(a + .2) * l)], t => rad * .38 * (1 - t) + .07, 7, 6, t => lin(0x86808e).lerp(lin(0x4f8a70), t), .12), one); }
    for (let k = 0; k < (f < 25 ? 3 : 2); k++) { const a0 = k * 2.1 + rr(0, 1), turns = rr(.8, 1.6) * (k % 2 ? 1 : -1), lo = rr(0, .1), hi = rr(.55, .85); vine(Array.from({ length: 14 }, (_, j) => { const t = lo + (hi - lo) * j / 13, a = a0 + j / 13 * turns * TAU, d = rad * (1 - .45 * t) + rad * .9 * Math.pow(1 - t, 6) + .08; return v3(x + lx * sm(0, 1, t) * .8 + Math.cos(a) * d, y + h * t, z + lz * sm(0, 1, t) * .6 + Math.sin(a) * d); }), .13 * Math.min(1.3, rad), 30); }
    if (crown) ctx.plants.tree(x + lx, z + lz, { kind: 3, s: h * 1.25, y: y + h * .2, tint: 0x8fb8c4 });
    if (nearWay(x, z) < rad + 2 || ground(x, z) > WY) ctx.solid.circle(x, z, rad * 1.1);
  };
  giant(8.8, 16.5, 1.05, 13); giant(9.6, 7.5, 1.2, 12); giant(-10.4, 8.5, 1.15, 12); giant(-21, 33, 1.3, 14); giant(14, 38, 1.4, 14); giant(-27, 52, 1.5, 15); giant(16, 58, 1.5, 15); giant(-16, -1, 1.1, 11); giant(15, 1, 1.2, 12);
  const mound = (cx: number, cy: number, cz: number, rx: number, ry: number, rz: number, detail: number, tint = 0xffffff, lump = .12) => {
    const ph = rr(0, TAU), surf = (u: number, t: number, out: THREE.Vector3, grow = 1) => { const a = u * TAU, e = t * Math.PI * .66, k = (1 + lump * Math.sin(a * 3 + ph + e * 2) * Math.sin(e * 4 + a * 2) + lump * .5 * Math.sin(a * 7 - e * 9)) * grow; return out.set(cx + Math.sin(e) * Math.cos(a) * rx * k, cy + Math.cos(e) * ry * k, cz + Math.sin(e) * Math.sin(a) * rz * k); };
    wild.put(mossM, sheet(detail, Math.ceil(detail * .55), (u, t, out) => { surf(u, t, out); return [u * Math.max(1, Math.round((rx + rz) * 1.3)), t * Math.max(1, ry * .8), lin(tint).multiplyScalar(1.15 - .6 * sm(.25, 1, t))]; }).rotateY(0), one);
    return surf;
  };
  {
    const [x, z] = at(5.15, 6.7), surf = mound(x, DECK - .75, z, 3.15, 3.05, 3.15, 40, 0xd8f0ec);
    for (let k = 0; k < 8; k++) { const u0 = k / 8 + rr(-.03, .03), du = rr(-.3, .3), from = rr(.02, .25); vine(Array.from({ length: 9 }, (_, j) => surf(u0 + du * j / 8 + Math.sin(j * .9 + k) * .025, from + (.95 - from) * j / 8, v3(), 1.04)), rr(.07, .17), 22); }
    for (const [u0, du] of [[.36, .22], [.52, -.2], [.6, .12]]) vine(Array.from({ length: 10 }, (_, j) => surf(u0 + du * j / 9 + Math.sin(j * .7 + u0 * 9) * .035, .04 + .9 * j / 9, v3(), 1.07)), .25, 24);
    for (let k = 0; k < 110; k++) { const p = surf(rnd(), rr(.05, .85), v3(), 1.03); bead([p.x, p.y, p.z], rnd() < .75 ? 0x55f0da : 0xd0ffc8, rr(.3, .8)); if (rnd() < .07) glows.push({ p: [p.x, p.y, p.z], s: .5, c: 0x20d0b8, k: .55 }); }
    ctx.solid.circle(x, z, 2.9);
  }
  {
    const P = (r: number, f: number, h: number) => v3(...W(r, f, DECK + h));
    const pts = [P(-9.6, 8.6, 2.9), P(-6.6, 8.2, 1.45), P(-5, 7.6, .35), P(-4.1, 7.4, -.6), P(-3.6, 7.6, -2)];
    wild.put(mossM, tube(pts, t => .95 - .55 * t + .06 * Math.sin(t * 23), 30, 14, t => lin(0xa8d0c8).multiplyScalar(1 - .3 * t), .12), one);
    for (let k = 0; k < 4; k++) vine(pts.map((p, j) => p.clone().add(v3(Math.cos(k * 1.7 + j * 1.6) * (.85 - j * .12), Math.sin(k * 1.7 + j * 1.6) * (.85 - j * .12), 0))), .09, 24);
    vine([P(-9, 9.5, 4), P(-7.6, 9, 1.4), P(-6.4, 9.6, -.5), P(-5.8, 10.6, -1.6)], .17);
  }
  for (const [r, f, h] of [[8, 14, 6], [7.4, 9, 5.4], [-9, 10, 6.5], [-13, 24, 6], [11, 27, 7]]) for (let k = 0; k < 3; k++) { const [x, z] = at(r + rr(-1.5, 1.5), f + rr(-1.5, 1.5)), y = DECK + h + rr(-.5, 1), l = rr(1.6, 3.6); wild.put(mossM, tube([v3(x, y + 1, z), v3(x + rr(-.2, .2), y - l * .4, z + rr(-.2, .2)), v3(x + rr(-.3, .3), y - l, z + rr(-.3, .3))], () => .035, 9, 4, () => lin(0x78b898)), one); for (let j = 0; j < 4; j++) { const q = y - l * rr(.2, 1); bead([x, q, z], 0x7affe0, .7); if (j === 0) glows.push({ p: [x, q, z], s: .4, c: 0x30d8c0, k: .6, sway: .1 }); } }

  for (const [x, z, r] of feet) if (nearWay(x, z) > r + 1.6) mound(x, WY - .28, z, r * .9, .62, r * .85, 12, 0x8ab0b8, .22);
  const bank = (x: number, z: number, r: number, h: number) => {
    const g = ground(x, z), top = Math.max(WY + h, g + .12); mound(x, top - r * .34, z, r, r * .34 + .02, r * rr(.75, 1.15), r > 1.6 ? 15 : 11, rnd() < .5 ? 0xe4ffe8 : 0xc8e8f4, .16);
    mound(x, WY - .1, z, r * 1.18, .2, r * 1.05, 10, 0x78a0a0, .2);
    const k = Math.round(r * 2.4); for (let i = 0; i < k; i++) { const a = rr(0, TAU), d = rr(.2, .8) * r, px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d; ctx.plants.fern(px, pz, { kind: rnd() < .6 ? 0 : rnd() < .5 ? 1 : 2, s: rr(.45, .95), y: top - d * d / r * .25 - .06, tint: rnd() < .5 ? 0x9fd8d0 : 0xb8e8b0 }); }
  };
  const taken: [number, number][] = [];
  for (let z = S.z - 40; z <= S.z + 40; z += 3) for (let x = S.x - 42; x <= S.x + 42; x += 3) { if (ground(x, z) < WY + .15 || Math.hypot(x - S.x, z - S.z) > 41 || nearWay(x, z) < 4.5 || Math.hypot(x - hx, z - hz) < 8 || taken.some(t => Math.hypot(t[0] - x, t[1] - z) < 6.2)) continue; taken.push([x, z]); bank(x, z, rr(2, 3), .55); }
  { const [x, z] = at(-2.9, 4.9); bank(x, z, 1.35, .28); ctx.plants.fern(...at(-2.45, 5.5), { kind: 2, s: 1.05, y: WY + .2, tint: 0xc0f0c8 }); ctx.plants.fern(...at(-3.3, 5.9), { kind: 0, s: .9, y: WY + .15, tint: 0x90d0c8 }); }
  for (const [r, f, s] of [[-13, 19, 2.6], [-9.5, 24, 1.8], [-15, 9, 2.2], [3.8, 12.6, 1.7], [4.6, 29, 2.2], [1.5, 37, 2.4], [-14.5, 40, 2.6], [-1.5, 44, 2], [7.5, 2, 2], [-6.5, 1, 1.5], [-12, 33, 1.9]] as const) { const [x, z] = at(r, f); if (nearWay(x, z) > s + 1.5) bank(x, z, s, rr(.3, .7)); }
  rim.forEach(([x, z], k) => { if (nearWay(x, z) < 3.5) return; const dx = S.x - x, dz = S.z - z, d = Math.hypot(dx, dz); for (let i = 0; i < 2; i++) { const t = rr(-.5, 2.2); ctx.plants.fern(x + dx / d * t + rr(-1.5, 1.5), z + dz / d * t + rr(-1.5, 1.5), { kind: rnd() < .5 ? 1 : rnd() < .7 ? 0 : 2, s: rr(.7, 1.5), tint: rnd() < .5 ? 0x8fc8c0 : 0xa8d8a0 }); } if (k % 6 === 3) ctx.plants.rock(x - dx / d, z - dz / d, { kind: 2, s: rr(.8, 2.2), tint: 0x5f8078 }); });
  const palm = (r: number, f: number, s: number, tint = 0x96a8ee) => {
    const [x, z] = at(r, f), y = Math.min(ground(x, z), WY) - .1; ctx.plants.palm(x, z, { s, y, r: 0, tint });
    for (let k = 0; k < 9; k++) { const a = k / 9 * TAU + rr(-.2, .2), d = s * rr(.1, .24); glows.push({ p: [x + Math.cos(a) * d, y + s * rr(.45, .72), z + Math.sin(a) * d], s: rr(.5, 1), c: k % 3 ? 0x3a6aff : 0x9050ff, k: .5, sway: .12 }); }
  };
  palm(-11.6, 23, 11.5); palm(-15, 25, 8.5); palm(-22, 46, 11); palm(12, 9, 9.5); palm(-19, 19, 9); palm(6, 57, 10); palm(12.6, 16, 8.6, 0xffa8d8);
  for (const [r, f, s] of [[-15.5, 56, 11], [-20, 60, 9]] as const) { const [x, z] = at(r, f); ctx.plants.tree(x, z, { kind: 2, s, y: WY - .3, tint: 0xff4a50 }); glows.push({ p: [x, WY + s * .65, z], s: s * .9, c: 0x702030, k: .35 }); }
  for (let k = 0; k < 66; k++) {
    const a = k / 66 * TAU + rr(-.04, .04), d = rr(50, 66), x = S.x + Math.cos(a) * d, z = S.z + Math.sin(a) * d, f = (x - CAM[0]) * F[0] + (z - CAM[1]) * F[1], r = (x - CAM[0]) * R[0] + (z - CAM[1]) * R[1];
    if (nearWay(x, z) < 9 || Math.hypot(x - 110, z - 208) < 10 || (f > 30 && r / f > -.36 && r / f < -.09)) continue;
    if (k % 3) ctx.plants.tree(x, z, { kind: 3, s: rr(11, 17), tint: k % 2 ? 0x8fb0c0 : 0xa0b8a8 }); else ctx.plants.fir(x, z, { kind: 2, s: rr(12, 19) });
  }
  for (const [r, f, s] of [[2, 70, 17], [9, 66, 15], [22, 44, 15], [-30, 30, 14], [24, 18, 13], [-24, 6, 12], [-33, 66, 16], [20, 70, 18], [1, 80, 24], [10, 84, 26], [-2, 98, 27], [-34, 88, 27], [-42, 72, 25], [18, 92, 28], [-26, 100, 24], [30, 62, 22], [-44, 46, 20], [6, 60, 14], [17, 34, 17], [-27, 16, 17], [27, 8, 16], [13, 50, 19], [-30, 52, 19]] as const) { const [x, z] = at(r, f); ctx.plants.tree(x, z, { kind: 3, s, tint: f > 55 ? 0x86a4c0 : 0x84acb6 }); }

  for (let k = 0; k < 40; k++) {
    const a = k / 40 * TAU + rr(-.06, .06), d = rr(68, 84), x = S.x + Math.cos(a) * d, z = S.z + Math.sin(a) * d, f = (x - CAM[0]) * F[0] + (z - CAM[1]) * F[1], r = (x - CAM[0]) * R[0] + (z - CAM[1]) * R[1];
    if (Math.hypot(x - 116, z - 204) < 12 || (f > 30 && r / f > -.36 && r / f < -.09)) continue;
    ctx.plants.tree(x, z, { kind: 3, s: rr(13, 19), tint: 0x88a4b4 });
  }

  const toad = (x: number, y: number, z: number, s: number) => {
    const tx = rr(-.2, .2), tz = rr(-.2, .2), top = v3(x - tz * s, y + s * 1.3, z + tx * s), q = new THREE.Quaternion().setFromEuler(new THREE.Euler(tx, 0, tz));
    wild.put(stemM, tube([v3(x, y - .3, z), v3(x + rr(-.05, .05) * s, y + s * .7, z), top], t => s * (.26 - .1 * t), 7, 8, () => lin(0xd8c0e8)), one);
    wild.put(flat, lathe([[s * .14, -.16 * s], [s * .72, -.06 * s], [s * .84, .06 * s], [s * .74, .32 * s], [s * .46, .54 * s], [0, .64 * s]], 10), new THREE.Matrix4().compose(top, q, v3(1, 1, 1)), 0x9a3c9c);
    wild.put(glow, new THREE.CircleGeometry(s * .72, 10).rotateX(Math.PI / 2), new THREE.Matrix4().compose(top.clone().add(v3(0, -.065 * s, 0)), q, v3(1, 1, 1)), 0xc484e8);
    for (let k = 0; k < 7; k++) { const a = k * 2.4, e = .2 + (k % 5) * .24, rad = Math.sin(e) * .8 * s, d = v3(Math.cos(a) * rad, Math.cos(e) * .6 * s + .05 * s, Math.sin(a) * rad).applyQuaternion(q).add(top); wild.add(glow, new THREE.OctahedronGeometry(s * (.1 + .05 * (k % 2)), 0), [d.x, d.y, d.z], [0, 0, 0], 0xffd860, [1, .6, 1]); }
    glows.push({ p: [top.x, top.y, top.z], s: s * 2.6, c: 0x8030a0, k: .4 });
  };
  for (const [r, f, h, s] of [[-3.3, 4.35, -.12, .34], [-2.95, 4.05, -.5, .22], [-3.7, 4.9, -.42, .28], [-2.8, 4.6, -.62, .15]] as const) { const [x, z] = at(r, f); toad(x, DECK + h - s * 1.3, z, s); }
  taken.forEach(([x, z], k) => { if (k % 3) return; for (let i = 0; i < 2; i++) toad(x + rr(-1, 1), Math.max(WY + .35, ground(x, z)) - .05, z + rr(-1, 1), rr(.18, .42)); });

  const petal = sheet(2, 2, (u, t, out) => { const w = Math.sin(Math.PI * (t * .86 + .07)) * .42; out.set((u - .5) * w, t * t * .72 + (Math.abs(u - .5) < .1 ? -.04 : 0), t * .85); return [u, t, lin(0x1ab8c0).lerp(lin(0xe8fff4), t * t * .9 + .1)]; });
  const flower = (x: number, y: number, z: number, s: number) => {
    for (let k = 0; k < 5; k++) { const a = k / 5 * TAU + rr(-.2, .2); wild.add(glow, petal, [x, y, z], [rr(-.2, .1), a, 0], 0xffffff, [s * .22, s * .22, s * .22]); }
    wild.add(glow, new THREE.OctahedronGeometry(s * .055, 0), [x, y + s * .06, z], [0, 0, 0], 0xfff6a0);
    if (y > WY + .12) { wild.pole(flat, [x, WY - .2, z], [x, y, z], .03, .02, 0x3f9a78, 4); wild.add(flat, petal, [x, WY + (y - WY) * .35, z], [.5, rr(0, TAU), 0], 0x2a8a70, [s * .5, s * .2, s * .34]); }
    glows.push({ p: [x, y + s * .12, z], s: s * 1.7, c: 0x1ac8c0, k: .45 }); pools.push({ p: [x, WY + .035, z], r: s * 1.3, c: 0x0c5a58 });
  };
  const bunch = (r: number, f: number, n: number, y = WY + .06, s = 1) => { const [x, z] = at(r, f); for (let k = 0; k < n; k++) flower(x + rr(-.5, .5), y + rnd() * .08 * (k % 3), z + rr(-.5, .5), s * rr(.6, 1.15)); };
  bunch(-4.6, 13, 4, WY + .2); bunch(-1.45, 7.6, 3, WY + .14); bunch(3, 10.4, 4, WY + .24, .9); bunch(1.85, 3.9, 3, WY + .1, .8); bunch(-8, 18, 4); bunch(1.6, 16, 3); bunch(-2, 27, 4); bunch(-9, 31, 4); bunch(-11, 38, 3); bunch(2.2, 33, 3); bunch(6, 15, 3); bunch(-6, 5, 3); bunch(-3, 36.5, 3);
  for (let k = 0; k < 40; k++) { const [x, z] = rim[Math.floor(rnd() * 72)], dx = S.x - x, dz = S.z - z, d = Math.hypot(dx, dz), t = rr(1.5, 7), px = x + dx / d * t, pz = z + dz / d * t; if (nearWay(px, pz) > 2.5 && ground(px, pz) < WY) flower(px, WY + .07, pz, rr(.5, .9)); }

  const pad = sheet(11, 1, (u, t, out) => { const a = .22 + u * (TAU - .44), r = t; out.set(Math.cos(a) * r, t ? .045 : .012, Math.sin(a) * r); return [u, t, lin(0x2f7a62).lerp(lin(0x74b47a), t * (.7 + .3 * Math.cos(a * 7)))]; });
  const padAt = (x: number, z: number, s: number) => { if (ground(x, z) > WY - .25 || nearWay(x, z) < 1.9 + s) return false; wild.add(flat, pad, [x, WY + .012 + rnd() * .012, z], [0, rr(0, TAU), 0], new THREE.Color().setScalar(rr(.75, 1.15)).getHex(), [s, 1, s]); return true; };
  const patch = (r: number, f: number, n: number, spread: number) => { const [x, z] = at(r, f); for (let k = 0; k < n; k++) { const px = x + rr(-spread, spread), pz = z + rr(-spread, spread); if (padAt(px, pz, rr(.18, .5)) && rnd() < .12) { wild.add(flat, new THREE.ConeGeometry(.09, .18, 7), [px, WY + .12, pz], [0, 0, 0], 0xff9ac4); glows.push({ p: [px, WY + .15, pz], s: .5, c: 0xc04080, k: .4 }); } } };
  patch(-8, 14, 20, 2.6); patch(-6, 9, 9, 1.4); patch(-10, 21, 18, 2.5); patch(-3, 24, 10, 1.8); patch(2.5, 14, 8, 1.6); patch(-11, 34, 14, 2.5); patch(2, 30, 12, 2.4);
  for (let k = 0; k < 60; k++) { const a = rr(0, TAU), d = Math.sqrt(rnd()) * 40; padAt(S.x + Math.cos(a) * d, S.z + Math.sin(a) * d, rr(.2, .55)); }

  const sits = ([[-3.1, 9.6, .7], [-7.2, 15.4, 2], [-2.4, 22, -.5], [-2.9, 6.6, -1.4]] as const).map(([r, f, a]) => { const [x, z] = at(r, f); wild.add(flat, pad, [x, WY + .03, z], [0, a, 0], 0xffffff, [.45, 1, .45]); return { x, z, turn: Math.atan2(CAM[0] - x, CAM[1] - z) + a * .4 }; });
  const fb = new Batch(all, 'frog'), ball = new THREE.SphereGeometry(1, 8, 5), P = (p: V3, s: V3, c: number) => fb.add(flat, ball, p, [0, 0, 0], c, s);
  P([0, .11, 0], [.13, .1, .15], 0x6cc050); P([0, .16, .09], [.11, .075, .09], 0x78cc58); P([0, .09, .12], [.085, .065, .06], 0xf4f0b0);
  for (const [x, y, z] of [[.05, .2, -.02], [-.06, .19, -.06], [.01, .2, -.09]]) P([x, y, z], [.028, .014, .032], 0x3f8c38);
  for (const s of [-1, 1]) { P([s * .065, .235, .11], [.045, .045, .045], 0x8ad860); P([s * .07, .245, .148], [.026, .028, .016], 0xfffce0); P([s * .072, .247, .163], [.012, .016, .006], 0x14201c); P([s * .12, .05, -.04], [.06, .04, .1], 0x58a844); P([s * .085, .03, .12], [.025, .03, .05], 0x58a844); }
  const [one0] = fb.finish(false), frogs = new THREE.InstancedMesh(one0.geometry, flat, sits.length); fb.group.removeFromParent(); frogs.name = 'frogs'; frogs.frustumCulled = false; all.add(frogs);
  const M4 = new THREE.Matrix4(), Q4 = new THREE.Quaternion(), P4 = v3(), S4 = v3(), UP = v3(0, 1, 0);
  const hop = (t: number) => { sits.forEach((f, i) => { const k = Math.max(0, Math.sin(t * 1.3 + i * 2.1)); frogs.setMatrixAt(i, M4.compose(P4.set(f.x, WY + .03, f.z), Q4.setFromAxisAngle(UP, f.turn), S4.set(1 + k * .06, 1 + k * .12, 1))); }); frogs.instanceMatrix.needsUpdate = true; }; hop(0);
  wild.finish(false);

  glows.push({ p: W(2.35, 5.7, DECK + 1.45), s: .85, c: 0xffb830, k: .8, sway: .08 }, { p: W(2.35, 5.7, DECK + 1.45), s: .2, c: 0xfff6c0, k: 1, sway: .08 });
  const col = (hex: number, k = 1) => rgbOf(hex).map(v => v * k);
  const fade = 'float haze = exp( - distance( cameraPosition, W ) * .006 );';
  { const C: number[] = [], Sz: number[] = [], K: number[] = [], Ph: number[] = [];
    for (const g of glows) { C.push(...g.p); Sz.push(g.s, g.sway ?? (g.s < .7 && g.p[1] > 2.5 ? .05 : 0)); K.push(...col(g.c, g.k ?? .6)); Ph.push(rr(0, TAU)); }
    effect(all, 'glows', inst(glows.length, { aC: [3, C], aS: [2, Sz], aK: [3, K], aP: [1, Ph] }), { uTime },
      `attribute vec3 aC, aK; attribute vec2 aS; attribute float aP; uniform float uTime; varying vec2 vU; varying vec3 vK;
      void main(){ vec3 W = aC; W.x += sin( uTime * 1.1 + aP ) * aS.y; ${fade} vec4 mv = viewMatrix * vec4( W, 1. ); float near = min( aS.x * .3, -mv.z * .3 ); mv.xyz *= 1. - near / max( length( mv.xyz ), .01 );
        float pulse = 1. + .07 * sin( uTime * 1.9 + aP * 3. ); mv.xy += position.xy * aS.x * pulse * ( 1. - near / max( -mv.z + near, .01 ) ); vU = position.xy * 2.; vK = aK * haze * pulse; gl_Position = projectionMatrix * mv; }`,
      `varying vec2 vU; varying vec3 vK; void main(){ float d = dot( vU, vU ); float a = max( 0., exp( - d * 4.5 ) - .011 ); gl_FragColor = vec4( vK * a, 1. ); }`, 6); }
  { const C: number[] = [], Sz: number[] = [], K: number[] = [], Ph: number[] = [];
    for (const g of pools) { C.push(...g.p); Sz.push(g.r); K.push(...col(g.c)); Ph.push(rr(0, TAU)); }
    effect(all, 'light pools', inst(pools.length, { aC: [3, C], aS: [1, Sz], aK: [3, K], aP: [1, Ph] }), { uTime },
      `attribute vec3 aC, aK; attribute float aS, aP; uniform float uTime; varying vec2 vU; varying vec3 vK;
      void main(){ vec3 W = aC + vec3( position.x, 0., -position.y ) * aS * 2.; ${fade} vU = position.xy * 2.; vK = aK * haze * ( .93 + .07 * sin( uTime * 2.3 + aP ) ); gl_Position = projectionMatrix * viewMatrix * vec4( W, 1. ); }`,
      `varying vec2 vU; varying vec3 vK; void main(){ float a = max( 0., 1. - length( vU ) ); gl_FragColor = vec4( vK * a * a * ( 3. - 2. * a ), 1. ); }`, 3); }
  { const C: number[] = [], Sz: number[] = [], K: number[] = [];
    for (const m of mirrors) { C.push(m.x, WY + .025, m.z); Sz.push(m.w, m.l); K.push(...col(m.c, .8)); }
    effect(all, 'reflections', inst(mirrors.length, { aC: [3, C], aS: [2, Sz], aK: [3, K] }), {},
      `attribute vec3 aC, aK; attribute vec2 aS; varying vec2 vU; varying vec3 vK, vW; varying float vL;
      void main(){ vec2 to = normalize( cameraPosition.xz - aC.xz ); vec3 W = aC; W.xz += to * ( position.y + .15 ) * aS.y + vec2( -to.y, to.x ) * position.x * aS.x * 1.3; vW = W; vU = position.xy * 2.; vK = aK; vL = aS.y; gl_Position = projectionMatrix * viewMatrix * vec4( W, 1. ); }`,
      `uniform float uTime; varying vec2 vU; varying vec3 vK, vW; varying float vL; void main(){ float v = vU.y * vL * .5; float x = vU.x + sin( v * 5.3 + uTime * 1.3 ) * .2 + sin( v * 11.7 - uTime * 2. ) * .09; float a = max( 0., 1. - x * x ) * max( 0., 1. - vU.y * vU.y );
        float lines = .65 + .35 * smoothstep( -.4, .8, sin( v * 9. + sin( vU.x * 2.6 + vW.x * .7 ) * 1.3 - uTime * 1.6 ) + .35 * sin( v * 3.7 + vW.z * 1.1 + uTime ) ); gl_FragColor = vec4( vK * a * a * lines * exp( - distance( cameraPosition, vW ) * .008 ), 1. ); }`, 4);
    (all.children[all.children.length - 1] as THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>).material.uniforms.uTime = uTime; }
  { const C: number[] = [], Sz: number[] = [], K: number[] = [], A: number[] = []; let count = 0;
    const mist = (p: V3, w: number, h: number, c: number, a: number, up = 0) => { C.push(...p); Sz.push(w, h, up); K.push(...col(c)); A.push(a, rr(0, 90)); count++; };
    for (let k = 0; k < 46; k++) { const a = rr(0, TAU), d = Math.sqrt(rnd()) * 42, x = S.x + Math.cos(a) * d, z = S.z + Math.sin(a) * d; mist([x, WY + rr(.08, .42), z], rr(9, 17), rr(9, 17), Math.hypot(x - hx, z - hz) < 17 ? 0xb4cc58 : rnd() < .7 ? 0x72b496 : 0x8a9ac0, rr(.16, .32)); }
    for (const [r, f, y, w, h, c, a] of [[-7, 34, .5, 18, 3.4, 0xc4d850, .6], [-3, 41, 1.6, 19, 7, 0xbcd44e, .56], [-13, 46, 2, 22, 9, 0xc8d45a, .6], [-11, 30, .6, 12, 2.6, 0xb8d460, .45], [-6, 54, 3, 30, 12, 0xa8c468, .34], [4, 36, .9, 14, 4, 0x8ab480, .28], [-22, 34, 1.5, 18, 6, 0x6aa89a, .28], [12, 24, .7, 14, 3.6, 0x70a498, .26], [-16, 15, .5, 12, 2.6, 0x68a894, .26], [-20, 70, 5, 40, 18, 0xa0a890, .34], [10, 56, 3, 26, 10, 0x6a98a0, .34]] as const) mist(W(r, f, WY + y), w, h, c, a, 1);
    for (const [x, y, z] of [world(0, .4, fz + 7), world(-5, .5, 2)]) mist([x, y, z], 12, 3, 0xd0e060, .3, 1);
    const m = effect(all, 'mist', inst(count, { aC: [3, C], aS: [3, Sz], aK: [3, K], aA: [2, A] }), { uTime },
      `attribute vec3 aC, aS, aK; attribute vec2 aA; uniform float uTime; varying vec2 vU, vN; varying vec3 vK; varying float vA;
      void main(){ vec3 W = aC; W.x += sin( uTime * .06 + aA.y ) * 2.2; W.z += cos( uTime * .05 + aA.y * 2. ) * 2.2;
        if ( aS.z > .5 ) { vec2 to = normalize( cameraPosition.xz - W.xz ); W.xz += vec2( to.y, -to.x ) * position.x * aS.x; W.y += position.y * aS.y; } else { W.x += position.x * aS.x; W.z -= position.y * aS.y; }
        float d = distance( cameraPosition, W ); vA = aA.x * smoothstep( 2., 11., d ); vK = aK; vU = position.xy * 2.; vN = position.xy * vec2( aS.x, aS.y * ( aS.z > .5 ? 2.2 : 1. ) ) * .28 + aA.y + vec2( uTime * .07, uTime * .025 ); gl_Position = projectionMatrix * viewMatrix * vec4( W, 1. ); }`,
      `varying vec2 vU, vN; varying vec3 vK; varying float vA;
      float h( vec2 p ){ p = fract( p * vec2( 123.34, 456.21 ) ); p += dot( p, p + 45.32 ); return fract( p.x * p.y ); }
      float n( vec2 p ){ vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3. - 2. * f ); return mix( mix( h( i ), h( i + vec2( 1, 0 ) ), f.x ), mix( h( i + vec2( 0, 1 ) ), h( i + vec2( 1, 1 ) ), f.x ), f.y ); }
      void main(){ float e = max( 0., 1. - dot( vU, vU ) ); float k = n( vN ) * .65 + n( vN * 2.7 - vN.yx * .4 ) * .35; gl_FragColor = vec4( vK, vA * e * e * smoothstep( .18, .82, k ) * 1.5 ); }`, 5, false); m.name = 'mist'; }
  const uH = { value: 600 };
  { const N = ctx.quality ? 520 : 320, P: number[] = [], Ph: number[] = [], K: number[] = [];
    for (let k = 0; k < N; k++) {
      let x: number, y: number, z: number;
      if (k < N * .42) { const s = rr(1, L), p = curve.getPointAt(s / L), a = rr(0, TAU), d = rr(1.8, 9); x = p.x + Math.cos(a) * d; z = p.z + Math.sin(a) * d; y = WY + rr(.25, 3.6) * (rnd() < .2 ? 1.8 : 1); }
      else { const a = rr(0, TAU), d = Math.sqrt(rnd()) * 48; x = S.x + Math.cos(a) * d; z = S.z + Math.sin(a) * d; y = WY + .3 + rnd() * rnd() * 8; }
      P.push(x, y, z); Ph.push(rr(0, TAU), rr(0, TAU), rr(0, TAU)); K.push(...col(rnd() < .74 ? 0xffd860 : rnd() < .6 ? 0x80ffd8 : 0xd8ff80));
    }
    for (const [r, f, h] of [[2.3, 5.6, 1.5], [-5.4, 10, .5], [-7, 16, 3.2], [1.6, 12, 1], [-2.6, 9, 1.8], [-4, 19, 2.6]]) { P.push(...W(r, f, DECK + h)); Ph.push(rr(0, TAU), rr(0, TAU), rr(0, TAU)); K.push(1, .85, .4); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aP', new THREE.Float32BufferAttribute(Ph, 3)); g.setAttribute('aK', new THREE.Float32BufferAttribute(K, 3));
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime, uH },
      vertexShader: `attribute vec3 aP, aK; uniform float uTime, uH; varying vec3 vK;
      void main(){ vec3 W = position + vec3( sin( uTime * .31 + aP.x ) + .4 * sin( uTime * .9 + aP.y ), .55 * sin( uTime * .47 + aP.y ) + .15 * sin( uTime * 1.7 + aP.z ), cos( uTime * .27 + aP.z ) + .4 * cos( uTime * .8 + aP.x ) ) * .8;
        vec4 mv = viewMatrix * vec4( W, 1. ); float blink = .55 + .45 * smoothstep( -.4, .6, sin( uTime * ( .9 + aP.x * .2 ) + aP.z * 3. ) ); float big = step( 5.6, aP.y ) * 1.2 + 1.;
        gl_PointSize = min( 90., .2 * big * uH * projectionMatrix[1][1] * .5 / max( -mv.z, .1 ) ); vK = aK * blink * exp( - length( mv.xyz ) * .007 ) * smoothstep( .6, 2.5, -mv.z ); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `varying vec3 vK; void main(){ vec2 p = gl_PointCoord * 2. - 1.; float d = dot( p, p ); float core = smoothstep( .09, .0, d ), halo = max( 0., exp( - d * 4. ) - .018 ); gl_FragColor = vec4( vK * ( halo * .75 + core ) + vec3( core * .35 ) * vK.r, 1. ); }` });
    const pts = new THREE.Points(g, m); pts.frustumCulled = false; pts.renderOrder = 7; pts.name = 'fireflies'; all.add(pts); }

  const size = new THREE.Vector2();
  return {
    near: [all],
    update(t: number) {
      ctx.renderer.getDrawingBufferSize(size); uH.value = size.y;
      board.rotation.x = Math.sin(t * 1.1) * .06; boat.position.y = WY + Math.sin(t * .9) * .035; boat.rotation.z = Math.sin(t * .7) * .035;
      hop(t);
    },
  };
}

const place: PlaceModule = { views, build };
export default place;
