import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Ctx, PlaceModule, V3, View } from '../core/ctx';
import { PLACES } from '../core/map';
import { height, noise, pathAt, random, roadAt } from '../core/terrain';
import { Batch, paintMat, softBox } from '../kit/build';
import { blotches, paint, rgb, sign as signPaint, stone, tiles, wood } from '../kit/paint';
import { noiseMap } from '../kit/ground';

const S = PLACES.meadow;
const HEAD = 295 * Math.PI / 180, CX = -192, CZ = 40, FX = -Math.cos(HEAD), FZ = Math.sin(HEAD), RX = -FZ, RZ = FX;
const at = (f: number, r: number): [number, number] => [CX + FX * f + RX * r, CZ + FZ * f + RZ * r];
const FACE = Math.atan2(-FX, -FZ);
const HF = 2.4, HR = .49, G0 = height(...at(HF, HR)), EYE = G0 + 1.08;
const P = (f: number, r: number, y: number): V3 => { const [x, z] = at(f, r); return [x, y, z]; };
const G = (f: number, r: number, up: number): V3 => { const [x, z] = at(f, r); return [x, height(x, z) + up, z]; };
const PX = 714.5, side = (sx: number, d: number) => (sx - 540) / PX * d, up = (sy: number, d: number) => EYE + (330 - sy) / PX * d;
const scr = (sx: number, sy: number, d: number): V3 => P(d, side(sx, d), up(sy, d));
const view = (pos: V3, look: V3, fov: number, pic?: string): View => ({ pos, look, fov, mood: S.mood, ...(pic ? { pic, size: [1080, 697] as [number, number] } : {}) });

const BROOK: [number, number][] = [at(2.6, -5.2), at(3.6, -3.5), at(4.6, -2.0), at(6, -1.25), at(8, -1.5), at(10.5, -2.9), at(14, -5.6), at(19, -8.6), at(26, -13), at(34, -18)];
const brookDist = (x: number, z: number) => { let d = 1e9; for (let i = 0; i + 1 < BROOK.length; i++) { const [ax, az] = BROOK[i], dx = BROOK[i + 1][0] - ax, dz = BROOK[i + 1][1] - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz))); d = Math.min(d, Math.hypot(x - ax - dx * t, z - az - dz * t)); } return d; };
const MILLS = [{ sx: 372, top: 46, d: 26, turn: 1.08 }, { sx: 548, top: 130, d: 38, turn: 1.0 }, { sx: 655, top: 188, d: 52, turn: .9 }];

function plainBox(w: number, h: number, d: number) { const g = new THREE.BoxGeometry(w, h, d), u = g.attributes.uv, size = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]]; for (let i = 0; i < u.count; i++) { const [a, b] = size[i >> 2]; u.setXY(i, u.getX(i) * a, u.getY(i) * b); } return g; }
class Frame {
  soft = true;
  M = new THREE.Matrix4(); private T = new THREE.Matrix4(); private q = new THREE.Quaternion(); private e = new THREE.Euler(); private one = new THREE.Vector3(1, 1, 1);
  constructor(public b: Batch, x: number, y: number, z: number, turn = 0, s = 1) { this.M.compose(new THREE.Vector3(x, y, z), this.q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), turn), new THREE.Vector3(s, s, s)); }
  w(p: V3): V3 { const v = new THREE.Vector3(...p).applyMatrix4(this.M); return [v.x, v.y, v.z]; }
  add(m: THREE.Material, g: THREE.BufferGeometry, p: V3 = [0, 0, 0], r: V3 = [0, 0, 0], tint = 0xffffff, s: V3 = [1, 1, 1]) { this.T.compose(new THREE.Vector3(...p), this.q.setFromEuler(this.e.set(...r)), this.one.set(...s)).premultiply(this.M); this.b.put(m, g, this.T, tint); }
  box(m: THREE.Material, w: number, h: number, d: number, p: V3, r: V3 = [0, 0, 0], tint = 0xffffff, bev = .03) { this.add(m, this.b.uv(m, this.soft ? softBox(w, h, d, bev) : plainBox(w, h, d)), p, r, tint); }
  beam(m: THREE.Material, a: V3, c: V3, w: number, t = w, tint = 0xffffff) { const k = this.M.getMaxScaleOnAxis(); if (this.soft) { this.b.beam(m, this.w(a), this.w(c), w * k, t * k, tint); return; }
    const A = new THREE.Vector3(...this.w(a)), B = new THREE.Vector3(...this.w(c)), d = B.clone().sub(A), L = d.length(); this.T.compose(A.add(B).multiplyScalar(.5), this.q.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()), this.one.set(1, 1, 1)); this.b.put(m, this.b.uv(m, plainBox(w * k, L, t * k)), this.T, tint); }
  pole(m: THREE.Material, a: V3, c: V3, r0: number, r1 = r0, tint = 0xffffff, n = 8) { const s = this.M.getMaxScaleOnAxis(); this.b.pole(m, this.w(a), this.w(c), r0 * s, r1 * s, tint, n); }
}

function lump(seed: number, rough = .28, wn = 9, hn = 7) {
  const g = new THREE.SphereGeometry(1, wn, hn), p = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const k = 1 + (noise(v.x * 2.1 + seed * 7, v.y * 2.1 + v.z * 1.7 + seed) - .5) * rough * 2; p.setXYZ(i, v.x * k, v.y * k, v.z * k); }
  g.computeVertexNormals(); return g;
}

function crag(b: Batch, rockM: THREE.Material, grassM: THREE.Material, cx: number, cz: number, prof: [number, number][], seed: number, o: { sx?: number; sz?: number; turn?: number; seg?: number; dome?: number; fringe?: number; rough?: number; tint?: number; grass?: number } = {}) {
  const n = Math.round((o.seg ?? 34) * 1.6), rnd = random(seed), sx = o.sx ?? 1, sz = o.sz ?? 1, c = Math.cos(o.turn ?? 0), s = Math.sin(o.turn ?? 0), rough = o.rough ?? .34, R = prof[0][1];
  const rows: [number, number][] = [prof[0]];
  for (let j = 1; j < prof.length; j++) { const [y0, r0] = prof[j - 1], [y1, r1] = prof[j], k = Math.max(1, Math.round((y0 - y1) / 1.7)); for (let i = 1; i <= k; i++) rows.push([y0 + (y1 - y0) * i / k, r0 + (r1 - r0) * i / k]); }
  const ring: V3[][] = rows.map(([y, r], j) => Array.from({ length: n }, (_, i) => {
    const a = i / n * 6.283, column = Math.abs(noise(i * .42 + seed, j * .12) - .5) * 2, k = 1 + (noise(i * .2 + seed, j * .35) - .5) * rough * 1.5 + (column - .45) * rough * .8 + (noise(i * .9 + seed * 3, j * .8) - .5) * rough * .35 - (j % 3 === 2 ? .045 : 0);
    const lx = Math.cos(a) * r * k * sx, lz = Math.sin(a) * r * k * sz; return [cx + lx * c + lz * s, y + (j ? (noise(i * .35, j * 2.1 + seed) - .5) * 1.3 : (noise(i * .4, seed) - .5) * .7), cz - lx * s + lz * c] as V3; }));
  const Pn: number[] = [], U: number[] = [], C: number[] = [], I: number[] = [], col = new THREE.Color(), base = new THREE.Color(o.tint ?? 0xffffff), uw = Math.max(1, Math.round(6.283 * R * Math.max(sx, sz) / 8));
  rows.forEach((_, j) => { for (let i = 0; i <= n; i++) { const p = ring[j][i % n], column = Math.abs(noise((i % n) * .42 + seed, j * .12) - .5) * 2; Pn.push(...p); U.push(i / n * uw, p[1] / 8); const q = j / rows.length, dk = (1.14 - q * .46) * (.78 + column * .42) * (.9 + noise(i * .25, j * .9 + seed) * .22) * (j === 0 ? .8 : 1); col.copy(base).multiplyScalar(dk); C.push(col.r, col.g * (1 - q * .04), col.b); } });
  for (let j = 0; j + 1 < rows.length; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, d = a + n + 1; I.push(a, a + 1, d, a + 1, d + 1, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(Pn, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals(); b.add(rockM, g);
  const T: number[] = [], TC: number[] = [], TN: number[] = [], top = prof[0][0] + (o.dome ?? .8), gr = new THREE.Color(o.grass ?? 0x6c9c38);
  const mid: V3[] = ring[0].map(p => [cx + (p[0] - cx) * .6, top - .1 + (rnd() - .5) * .3, cz + (p[2] - cz) * .6]);
  const tri = (list: V3[], k = 1) => { for (const p of list) { T.push(...p); TN.push((p[0] - cx) / R * .3, 1, (p[2] - cz) / R * .3); col.copy(gr).multiplyScalar((.82 + noise(p[0] * .4, p[2] * .4) * .4) * k); TC.push(col.r, col.g, col.b); } };
  const out = (p: V3, q: number, dy = 0): V3 => [cx + (p[0] - cx) * q, p[1] + dy, cz + (p[2] - cz) * q];
  for (let i = 0; i < n; i++) { const k = (i + 1) % n, a = ring[0][i], d = ring[0][k]; tri([a, mid[i], d]); tri([d, mid[i], mid[k]]); tri([mid[i], [cx, top, cz], mid[k]]); }
  const L = o.fringe ?? 1.4, low = Array.from({ length: n * 2 }, (_, i) => .12 + Math.pow(noise(i * .55 + seed, 4), 2) * L * 2.2 + rnd() * L * .25);
  for (let i = 0; i < n; i++) { const a = ring[0][i], d = ring[0][(i + 1) % n], m: V3 = [(a[0] + d[0]) / 2, (a[1] + d[1]) / 2, (a[2] + d[2]) / 2];
    for (const [p, q, h0, h1] of [[a, m, low[i * 2], low[i * 2 + 1]], [m, d, low[i * 2 + 1], low[(i * 2 + 2) % (n * 2)]]] as [V3, V3, number, number][]) { const p0 = out(p, 1.025, .12), q0 = out(q, 1.025, .12), p1 = out(p, 1.07, -h0), q1 = out(q, 1.07, -h1); tri([p0, q0, p1], .86); tri([q0, q1, p1], .86); } }
  const h = new THREE.BufferGeometry(); h.setAttribute('position', new THREE.Float32BufferAttribute(T, 3)); h.setAttribute('normal', new THREE.Float32BufferAttribute(TN, 3)); h.setAttribute('color', new THREE.Float32BufferAttribute(TC, 3)); b.add(grassM, h);
}

const rockPaint = () => paint('meadow rock', 512, 512, (g, w, h, rnd) => {
  g.fillStyle = '#c9b7a0'; g.fillRect(0, 0, w, h); blotches(g, w, h, rnd, 70, 30, 120, .2, '96,76,66', '238,222,196');
  for (let i = 0; i < 9; i++) { const y = i / 9 * h + rnd() * 22; g.fillStyle = `rgba(110,82,66,${.1 + rnd() * .2})`; g.beginPath(); g.moveTo(0, y); for (let x = 0; x <= w; x += 32) g.lineTo(x, y + Math.sin(x / w * 12.566 + i) * 7); for (let x = w; x >= 0; x -= 32) g.lineTo(x, y + 14 + Math.sin(x / w * 6.283 + i) * 6); g.fill(); }
  g.lineCap = 'round'; for (let i = 0; i < 46; i++) { let x = rnd() * w, y = rnd() * h; g.strokeStyle = `rgba(62,44,42,${.25 + rnd() * .35})`; g.lineWidth = 2 + rnd() * 5; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 4; k++) { x += (rnd() - .5) * 22; y += 16 + rnd() * 26; g.lineTo(x, y); } g.stroke(); g.strokeStyle = 'rgba(255,240,214,.22)'; g.lineWidth = 3; g.stroke(); }
}, { metres: 1 });

function falls(ctx: Ctx, list: { top: V3; bottom: V3; w: number; ride?: number }[], bob: { value: number }) {
  const Pn: number[] = [], U: number[] = [], E: number[] = [], I: number[] = [];
  list.forEach((f, k) => {
    const A = new THREE.Vector3(...f.top), B = new THREE.Vector3(...f.bottom), out = new THREE.Vector3(B.x - A.x, 0, B.z - A.z), side = new THREE.Vector3(FZ, 0, -FX), nx = 6, ny = 20, o = Pn.length / 3;
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const t = j / ny, u = i / nx - .5, p = A.clone().addScaledVector(out, 1 - (1 - Math.min(1, t * 1.7)) ** 2).addScaledVector(side, u * f.w * (1 + t * .5) + Math.sin(t * 7 + k) * f.w * .04); p.y = A.y + (B.y - A.y) * t; Pn.push(p.x, p.y, p.z); U.push(i / nx, t); E.push((f.ride ?? 0) * (1 - t * t), k * .37 + .1, f.w, A.y - B.y); if (i < nx && j < ny) { const a = o + j * (nx + 1) + i; I.push(a, a + nx + 1, a + 1, a + 1, a + nx + 1, a + nx + 2); } }
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(Pn, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('aE', new THREE.Float32BufferAttribute(E, 4)); g.setIndex(I);
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: true, uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {}]),
    vertexShader: `attribute vec4 aE; uniform float uBob; varying vec2 vU; varying vec3 vE; \n${THREE.ShaderChunk.fog_pars_vertex}\n void main(){ vU = uv; vE = aE.yzw; vec4 mvPosition = viewMatrix * vec4( position + vec3( 0., aE.x * uBob, 0. ), 1. ); gl_Position = projectionMatrix * mvPosition; \n${THREE.ShaderChunk.fog_vertex}\n }`,
    fragmentShader: `uniform sampler2D uNoise; uniform float uTime; varying vec2 vU; varying vec3 vE; \n${THREE.ShaderChunk.fog_pars_fragment}\n
      void main(){ float x = vU.x * vE.y * .12 + vE.x, y = vU.y * vE.z * .03 - uTime * .34; float a = texture2D( uNoise, vec2( x * 1.7, y * .5 ) ).g, b = texture2D( uNoise, vec2( x * 3.3, y * .9 ) ).r, c = texture2D( uNoise, vec2( x * .9, y * 1.6 ) ).b; float s = smoothstep( .4, .62, a * .45 + b * .35 + c * .3 );
        vec3 col = mix( vec3( .58, .78, .86 ), vec3( 1. ), max( s, smoothstep( .8, 1., vU.y ) ) ); float e = min( vU.x, 1. - vU.x ) * 2. + ( b - .5 ) * .5; float al = smoothstep( .02, .35, e ) * mix( .62, .97, s ) * ( 1. - smoothstep( .9, 1., vU.y ) * .5 ) * smoothstep( 0., .04, vU.y ); gl_FragColor = vec4( col, al ); \n${THREE.ShaderChunk.fog_fragment}\n }` });
  m.uniforms.uNoise = { value: noiseMap() }; m.uniforms.uTime = ctx.uTime; m.uniforms.uBob = bob;
  const o = new THREE.Mesh(g, m); o.name = 'falls'; o.renderOrder = 3; o.frustumCulled = false; ctx.scene.add(o); return o;
}

function discGeo(r: number, colour: number, a: number, n = 20) {
  const g = new THREE.CircleGeometry(r, n), c = new THREE.Color(colour), C: number[] = []; for (let i = 0; i < g.attributes.position.count; i++) C.push(c.r, c.g, c.b, i === 0 ? a : 0); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 4)); return g;
}
const soft = (add = false) => new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, fog: !add, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending, side: THREE.DoubleSide });

function windmill(b: Batch, M: { wood: THREE.Material; tile: THREE.Material; stone: THREE.Material; flat: THREE.Material }, scene: THREE.Object3D, x: number, y: number, z: number, turn: number, s: number, seed: number, soft: boolean) {
  const f = new Frame(b, x, y, z, turn, s), rnd = random(seed), w = M.wood, W = 5.0, D = 4.4, H = 5.6, y0 = 1.1;
  const tone = (list: number[]) => list[Math.floor(rnd() * list.length)], plank = [0xc08a58, 0xb07848, 0xcf9a66, 0x9c6a42, 0xbb8250], dark = 0x6e442c, pale = 0xe6bd86;
  f.soft = soft;
  f.box(M.stone, W + .2, 2.6, D + .2, [0, -.2, 0], [0, 0, 0], 0xd2c8ba, .18);
  const rock = lump(seed, .22, 7, 5);
  for (let i = 0; i < 20; i++) { const a = i / 20 * 6.283, cx = Math.cos(a), cz = Math.sin(a), k = 1 / Math.max(Math.abs(cx) / (W / 2 + .25), Math.abs(cz) / (D / 2 + .25)); f.add(M.stone, rock, [cx * k, .25 + rnd() * .3, cz * k], [rnd(), rnd() * 3, 0], 0xbdb3a6, [.55, .34 + rnd() * .15, .5]); }
  const rows = 12, rh = H / rows;
  for (let j = 0; j < rows; j++) { const yy = y0 + rh * (j + .5), k = 1 - j / rows * .08, shade = j > rows - 3 ? .72 : 1; for (const s2 of [1, -1]) { const t1 = new THREE.Color(tone(plank)).multiplyScalar(shade).getHex(), t2 = new THREE.Color(tone(plank)).multiplyScalar(shade).getHex(); f.box(w, rh * .98, W * k, .2, [(rnd() - .5) * .07, yy, s2 * D / 2 * k], [0, 0, Math.PI / 2 + (rnd() - .5) * .016], t1, .04); f.box(w, .2, rh * .98, D * k, [s2 * W / 2 * k, yy, (rnd() - .5) * .07], [Math.PI / 2 + (rnd() - .5) * .016, 0, 0], t2, .04); } }
  for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) f.beam(w, [sx * (W / 2 + .06), y0 - .2, sz * (D / 2 + .06)], [sx * (W / 2 - .14), y0 + H + .15, sz * (D / 2 - .14)], .42, .42, dark);
  for (const [yy, k] of [[y0 + .08, 1], [y0 + H * .52, .96], [y0 + H, .92]]) for (const s2 of [1, -1]) { f.beam(w, [-W / 2 * k - .25, yy, s2 * (D / 2 * k + .08)], [W / 2 * k + .25, yy, s2 * (D / 2 * k + .08)], .3, .26, dark); f.beam(w, [s2 * (W / 2 * k + .08), yy, -D / 2 * k - .25], [s2 * (W / 2 * k + .08), yy, D / 2 * k + .25], .3, .26, dark); }
  for (const e of [-1, 1]) { f.beam(w, [e * (W / 2 - .15), y0 + .2, D / 2 + .1], [e * .6, y0 + H * .5, D / 2 + .08], .2, .14, 0x84533a); f.beam(w, [-W / 2 - .1, y0 + .2, e * (D / 2 - .15)], [-W / 2 - .06, y0 + H * .5, e * .4], .2, .14, 0x84533a); }
  const window = (px: number, py: number, pz: number, ry: number, k = 1) => { const g = new Frame(b, ...f.w([px, py, pz]), turn + ry, s * k); g.soft = soft; g.box(M.flat, .72, .86, .08, [0, 0, 0], [0, 0, 0], 0x2a3f58); for (const e of [-1, 1]) { g.box(w, .14, 1.08, .18, [e * .43, 0, .03], [0, 0, 0], pale); g.box(w, 1.0, .14, .18, [0, e * .48, .03], [0, 0, 0], pale); } g.box(w, .07, .86, .1, [0, 0, .06], [0, 0, 0], pale); g.box(w, .72, .07, .1, [0, 0, .06], [0, 0, 0], pale); g.box(w, 1.2, .14, .36, [0, -.58, .1], [0, 0, 0], 0xa8734a); };
  window(-1.2, y0 + 4.0, D / 2 + .05, 0); window(1.2, y0 + 4.0, D / 2 + .05, 0); window(-W / 2 - .06, y0 + 4.1, -.6, -Math.PI / 2); window(-W / 2 - .06, y0 + 1.5, .7, -Math.PI / 2, .9);
  { const g = new Frame(b, ...f.w([.1, y0, D / 2 + .12]), turn, s); g.soft = soft; for (let i = 0; i < 4; i++) g.box(w, .3, 2.0 + (i === 1 || i === 2 ? .16 : 0), .1, [-.46 + i * .31, 1.04, 0], [0, 0, 0], 0x8a5c3c); for (const e of [.45, 1.6]) g.box(M.flat, 1.22, .09, .05, [0, e, .08], [0, 0, 0], 0x3a3434); g.add(M.flat, new THREE.SphereGeometry(.08, 7, 5), [.38, 1.0, .12], [0, 0, 0], 0xe0a83a); for (const e of [-1, 1]) g.box(w, .2, 2.4, .22, [e * .74, 1.2, 0], [0, 0, 0], pale); g.box(w, 1.75, .22, .28, [0, 2.4, 0], [0, 0, 0], pale); }
  const apex = 4.3, eaveY = y0 + H + .1, half = W / 2 + 1.0, gw = W * .92;
  for (let i = -7; i <= 7; i++) { const px = i * .33, hh = apex * (1 - Math.abs(px) / half) - .05; if (hh <= .15 || Math.abs(px) > gw / 2) continue; for (const s2 of [1, -1]) f.box(w, .315, hh, .12, [px, eaveY + hh / 2, s2 * (D / 2 * .92)], [0, 0, 0], tone(plank), .025); }
  for (const s2 of [1, -1]) { f.add(M.flat, new THREE.CircleGeometry(.4, 10), [0, eaveY + 1.2, s2 * (D / 2 * .92 + .07)], [0, s2 < 0 ? Math.PI : 0, 0], 0x2b4058); f.add(w, new THREE.TorusGeometry(.43, .09, 5, 12), [0, eaveY + 1.2, s2 * (D / 2 * .92 + .09)], [0, 0, 0], pale); }
  const nRow = 7, Z = D / 2 + 1.0, over = .8, topY = eaveY + apex + .25, lowY = eaveY - over * (apex / half) * .55, lowX = half + over;
  for (const s2 of [1, -1]) for (let r = 0; r < nRow; r++) {
    const t0 = r / nRow, t1 = (r + 1) / nRow + .045, nz = 7, Pn: number[] = [], U: number[] = [], I: number[] = [];
    const flare = (t: number) => Math.pow(1 - t, 2.4) * .35, roofY = (t: number, sag: number) => lowY + (topY - lowY) * t - sag * (.4 + t * .6) - Math.sin(t * Math.PI) * .2;
    for (let k = 0; k <= nz; k++) { const q = k / nz, zz = -Z + q * Z * 2, sag = Math.sin(q * Math.PI) * .26; for (const [t, lift] of [[t0, .15], [Math.min(1, t1), 0]]) { Pn.push(s2 * (lowX * (1 - t) + flare(t)), roofY(t, sag) + lift, zz); U.push(zz + r * .11, t * 4.6); } Pn.push(s2 * (lowX * (1 - t0) + flare(t0)), roofY(t0, sag) - .03, zz); U.push(zz + r * .11, t0 * 4.6); if (k) { const a = (k - 1) * 3, c = k * 3; if (s2 > 0) I.push(a, a + 1, c, c, a + 1, c + 1, a + 2, a, c + 2, c + 2, a, c); else I.push(a, c, a + 1, c, c + 1, a + 1, a + 2, c + 2, a, c + 2, c, a); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(Pn, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(b.uv(M.tile, new THREE.BufferGeometry().setAttribute('uv', new THREE.Float32BufferAttribute(U, 2))).attributes.uv.array as Float32Array, 2)); g.setIndex(I); g.computeVertexNormals();
    f.add(M.tile, g, [0, 0, 0], [0, 0, 0], r % 2 ? 0xffb084 : 0xff9a70);
  }
  for (let k = 0; k <= 9; k++) { const q = k / 9, zz = -Z + .12 + q * (Z * 2 - .24), sag = Math.sin(q * Math.PI) * .26; f.add(M.tile, new THREE.CylinderGeometry(.2, .2, Z * 2 / 9 + .12, 7), [0, topY - sag + .03, zz], [Math.PI / 2, 0, 0], 0xc8644a); }
  for (const s2 of [1, -1]) for (const e of [1, -1]) { f.beam(w, [s2 * (lowX + .32), lowY - .04, e * Z], [s2 * half * .5, eaveY + apex * .42, e * Z], .24, .18, 0x8a5838); f.beam(w, [s2 * half * .5, eaveY + apex * .42, e * Z], [0, topY - .06, e * Z], .24, .18, 0x8a5838); }
  for (const s2 of [1, -1]) for (let k = 0; k < 5; k++) f.beam(w, [s2 * (W / 2 - .2), eaveY + .1, -D / 2 + .1 + k * (D - .2) / 4], [s2 * (lowX - .05), lowY - .02, -D / 2 + .1 + k * (D - .2) / 4], .14, .14, dark);
  f.beam(w, [0, topY - .3, -Z - .3], [0, topY - .3, Z + .3], .24, .24, dark); f.pole(w, [0, topY - .15, Z + .15], [0, topY + .75, Z + .15], .07, .02, dark, 5);
  const hy = y0 + H + .7, hz0 = D / 2 + 1.6; f.pole(w, [0, hy, D / 2 - .2], [0, hy, hz0], .26, .22, dark);
  const g = new THREE.Group(), [hx, hyy, hz] = f.w([0, hy, hz0]); g.position.set(hx, hyy, hz); g.rotation.set(0, turn, 0, 'YXZ'); g.scale.setScalar(s); scene.add(g);
  const rb = new Batch(g, 'wings'), R = 6.4, wf = new Frame(rb, 0, 0, 0); wf.soft = soft;
  rb.add(M.flat, new THREE.CylinderGeometry(.5, .6, .55, 10), [0, 0, 0], [Math.PI / 2, 0, 0], 0xb07c4c); rb.add(M.flat, new THREE.ConeGeometry(.3, .5, 8), [0, 0, .5], [Math.PI / 2, 0, 0], 0x8a5a3a);
  for (let k = 0; k < 4; k++) {
    const a = k * Math.PI / 2, ux = Math.cos(a), uy = Math.sin(a), vx = -uy, vy = ux, p = (l: number, o: number, zz = .1): V3 => [ux * l + vx * o, uy * l + vy * o, zz + Math.sin(l / R * 2.4) * .1];
    wf.beam(M.flat, p(.35, 0), p(R, 0, .06), .24, .18, 0xc8966a); wf.beam(M.flat, p(1.2, 1.35), p(R - .05, 1.35), .13, .1, 0xf6dcae); wf.beam(M.flat, p(1.25, .7), p(R - .1, .7), .08, .07, 0xeccd9c);
    for (let l = 1.2; l <= R; l += .57) wf.beam(M.flat, p(l, -.3), p(l, 1.42), .1, .07, 0xf2d6a6);
    { const cg = new THREE.PlaneGeometry(R - 2.6, .56, 4, 1), pp = cg.attributes.position; for (let i = 0; i < pp.count; i++) pp.setZ(i, Math.sin(pp.getX(i) * 2.3) * .06); cg.computeVertexNormals(); rb.add(M.flat, cg, p((R + 1.6) / 2, 1.02, .02), [0, 0, a], 0xfff0d4); }
  }
  rb.finish();
  return { g, speed: .24 + rnd() * .1 };
}

function castle(b: Batch, M: { wall: THREE.Material; tile: THREE.Material; flat: THREE.Material }, x: number, y: number, z: number, turn: number, s: number) {
  const f = new Frame(b, x, y, z, turn, s); f.soft = false; const white = 0xfbf4ea, shade = 0xe3dce0, blue = 0x4a86d6, deep = 0x35619f;
  const windows = (px: number, pz: number, r: number, ys: number[], n = 3) => { for (const yy of ys) for (let i = 0; i < n; i++) { const a = (i - (n - 1) / 2) * .75, sx = Math.sin(a), cz = Math.cos(a); f.box(M.flat, .5, 1.15, .2, [px + sx * r, yy, pz + cz * r], [0, a, 0], 0x3a4a78, .09); f.box(M.wall, .75, .22, .34, [px + sx * r, yy - .7, pz + cz * r], [0, a, 0], shade, .05); } };
  const cone = (px: number, py: number, pz: number, r: number, h: number, flag = true) => { const pr = [[r * 1.42, 0], [r * 1.12, h * .07], [r * .72, h * .28], [r * .38, h * .56], [r * .1, h * .9], [0, h]].map(p => new THREE.Vector2(p[0], p[1])), g = new THREE.LatheGeometry(pr, 12); const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * r * 4, u.getY(i) * h / 1.8); f.add(M.tile, g, [px, py, pz], [0, 0, 0], blue); f.add(M.wall, new THREE.CylinderGeometry(r * 1.22, r * 1.05, .7, 12), [px, py - .25, pz], [0, 0, 0], shade); f.add(M.flat, new THREE.SphereGeometry(.28, 8, 6), [px, py + h + .15, pz], [0, 0, 0], 0xf0c050); if (flag) { f.pole(M.flat, [px, py + h, pz], [px, py + h + 2.4, pz], .07, .05, 0x6a5a48, 4); const g2 = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, .75, 0, 0, 0, 0, 1.9, .28, 0, 0, 0, 0, 0, .75, 0, 1.9, .28, 0], 3)); g2.computeVertexNormals(); f.add(M.flat, g2, [px, py + h + 1.6, pz], [0, -.5, 0], 0xd8584a); } };
  const tower = (px: number, pz: number, r: number, h: number, ch: number, wins: number[]) => { const g = new THREE.CylinderGeometry(r * .93, r * 1.08, h + 4, 12), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * r * 6.283 / 2.6, u.getY(i) * (h + 4) / 2.6); f.add(M.wall, g, [px, h / 2 - 2, pz], [0, 0, 0], white); f.add(M.wall, new THREE.CylinderGeometry(r * 1.05, r * .98, .45, 12), [px, h * .62, pz], [0, 0, 0], shade); cone(px, h + .2, pz, r, ch); windows(px, pz, r * .97, wins, r > 2 ? 3 : 2); };
  const merlons = (x0: number, x1: number, yy: number, zz: number) => { for (let xx = x0; xx <= x1; xx += 1.5) f.box(M.wall, .8, .85, .9, [xx, yy + .4, zz], [0, 0, 0], white, .1); };
  for (const [x0, x1] of [[-13, -3], [3, 13]]) { f.box(M.wall, x1 - x0, 9, 1.6, [(x0 + x1) / 2, 1.2, 6], [0, 0, 0], white, .1); merlons(x0 + .6, x1 - .4, 5.7, 6); windows((x0 + x1) / 2 - 2, 6.1, .75, [3], 1); windows((x0 + x1) / 2 + 2, 6.1, .75, [3], 1); }
  f.box(M.wall, 7, 10.5, 2.2, [0, 1.8, 6.2], [0, 0, 0], white, .12); merlons(-3, 3, 7.05, 6.9);
  f.box(M.flat, 2.6, 3.6, .3, [0, 1.5, 7.3], [0, 0, 0], 0x54424e); f.add(M.flat, new THREE.CircleGeometry(1.3, 14, 0, Math.PI), [0, 3.3, 7.47], [0, 0, 0], 0x54424e); f.add(M.wall, new THREE.TorusGeometry(1.45, .25, 5, 14, Math.PI), [0, 3.3, 7.4], [0, 0, 0], shade);
  tower(-3.8, 6.8, 1.5, 11.5, 5.6, [8]); tower(3.8, 6.8, 1.5, 11.5, 5.6, [8]); tower(-13.6, 5.5, 2.3, 10, 6, [3, 7]); tower(13.6, 5.5, 2.1, 9, 5.6, [3, 6.5]);
  f.box(M.wall, 13, 15, 7, [-.5, 5.5, -1.5], [0, 0, 0], white, .15);
  for (let i = -2; i <= 2; i++) { windows(-.5 + i * 2.4, -1.4, 3.5, [8.8, 11.2], 1); f.box(M.wall, .55, 13.4, .5, [-.5 + i * 2.4 + 1.2, 5.6, 2.1], [0, 0, 0], shade, .08); }
  { const sh = new THREE.Shape([new THREE.Vector2(-4.3, 0), new THREE.Vector2(4.3, 0), new THREE.Vector2(0, 6.2)]), g = new THREE.ExtrudeGeometry(sh, { depth: 13.8, bevelEnabled: false }); const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) / 1.8, u.getY(i) / 1.8); f.add(M.tile, g, [-7.4, 13, -1.5], [0, Math.PI / 2, 0], deep); }
  for (const e of [-3.6, .2, 4]) { f.box(M.wall, 1.4, 2.2, 1.4, [e, 15.1, 1.6], [0, 0, 0], white, .08); cone(e, 16.2, 1.6, .8, 2.4, false); f.box(M.flat, .5, .9, .2, [e, 15.2, 2.35], [0, 0, 0], 0x3a4a78, .08); }
  tower(-8, -3.5, 2.5, 20, 8.5, [8, 13.5, 17.5]); tower(6.8, -4, 2.8, 24, 10.5, [10, 16, 21]); tower(11, -1, 1.5, 17, 6.5, [13]); tower(-12, -1.5, 1.4, 14, 6, [11]); tower(1.5, -6, 1.7, 22, 7.5, [18.5]);
  tower(8.9, -1.6, .75, 27.5, 4.5, [25.5]);
}

function bird(scene: THREE.Object3D, m: THREE.Material) {
  const root = new THREE.Group(), b = new Batch(root, 'bird'), ball = new THREE.SphereGeometry(1, 10, 8);
  b.add(m, ball, [0, 0, 0], [0, 0, 0], 0x3f8fe0, [.09, .085, .14]); b.add(m, ball, [0, -.025, .02], [0, 0, 0], 0xfff0d0, [.075, .06, .11]); b.add(m, ball, [0, .07, .11], [0, 0, 0], 0x4aa2ee, [.065, .065, .065]);
  b.add(m, new THREE.ConeGeometry(.022, .07, 6), [0, .06, .2], [Math.PI / 2, 0, 0], 0xf0a030); for (const e of [-1, 1]) b.add(m, ball, [e * .05, .085, .14], [0, 0, 0], 0x18202c, [.014, .014, .014]);
  b.add(m, softBox(.07, .012, .2, .004), [0, .02, -.19], [.25, 0, 0], 0x2a66b8); b.finish(false);
  const wings = [-1, 1].map(e => { const g = new THREE.Group(); g.position.set(e * .065, .025, 0); root.add(g); const wb = new Batch(g, 'wing'); const sh = new THREE.Shape(); sh.moveTo(0, -.06); sh.quadraticCurveTo(.16, -.09, .27, -.02); sh.quadraticCurveTo(.16, .07, 0, .07); const gg = new THREE.ShapeGeometry(sh, 6).rotateX(Math.PI / 2); wb.add(m.clone(), gg, [0, 0, 0], [0, e < 0 ? Math.PI : 0, 0], 0x3578cc); (wb.finish(false)[0].material as THREE.Material).side = THREE.DoubleSide; return g; });
  root.scale.setScalar(1.35); scene.add(root); return { root, wings };
}

function star(r: number, d: number) { const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283 + Math.PI / 2, q = i % 2 ? r * .46 : r; i ? s.lineTo(Math.cos(a) * q, Math.sin(a) * q) : s.moveTo(Math.cos(a) * q, Math.sin(a) * q); } const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: r * .1, bevelThickness: d * .5, bevelSegments: 1 }); g.translate(0, 0, -d / 2); return g; }

function mover(ctx: Ctx, m: THREE.Material, key: string, head: string, body: string, flatNormal = true) {
  m.onBeforeCompile = s => { s.uniforms.uTime = ctx.uTime; s.uniforms.uWind = ctx.uWind; s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nuniform float uTime, uWind;\n${head}`).replace('#include <begin_vertex>', `#include <begin_vertex>\n${body}`); if (flatNormal) s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace(/gl_FrontFacing \? 1\.0 : - ?1\.0/, '1.0')); };
  m.customProgramCacheKey = () => key; return m;
}

const tris = (list: [V3, V3, V3, number, number, number][]) => { const Pn: number[] = [], C: number[] = [], N: number[] = [], c = new THREE.Color(); for (const [a, b, d, ca, cb, cd] of list) { for (const [p, k] of [[a, ca], [b, cb], [d, cd]] as [V3, number][]) { Pn.push(...p); N.push(0, 1, 0); c.set(k); C.push(c.r, c.g, c.b); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(Pn, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); return g; };

function plumeGrass(seed: number, blades = 12, heads = 4) {
  const rnd = random(seed), L: [V3, V3, V3, number, number, number][] = [];
  const blade = (x: number, z: number, h: number, yaw: number, lean: number, wd: number, c0: number, c1: number) => { const dx = Math.cos(yaw), dz = Math.sin(yaw), sx = -dz * wd, sz = dx * wd, m: V3 = [x + dx * lean * .3, h * .6, z + dz * lean * .3], t: V3 = [x + dx * lean, h, z + dz * lean]; L.push([[x - sx, 0, z - sz], [x + sx, 0, z + sz], [m[0] - sx * .7, m[1], m[2] - sz * .7], c0, c0, c1], [[x + sx, 0, z + sz], [m[0] + sx * .7, m[1], m[2] + sz * .7], [m[0] - sx * .7, m[1], m[2] - sz * .7], c0, c1, c1], [[m[0] - sx * .7, m[1], m[2] - sz * .7], [m[0] + sx * .7, m[1], m[2] + sz * .7], t, c1, c1, c1]); return t; };
  for (let i = 0; i < blades; i++) blade((rnd() - .5) * .34, (rnd() - .5) * .34, .26 + rnd() * .4, rnd() * 6.28, .1 + rnd() * .3, .011 + rnd() * .007, 0x4d7a24, rnd() < .4 ? 0xd2e08a : 0x97bc4a);
  for (let i = 0; i < heads; i++) { const t = blade((rnd() - .5) * .22, (rnd() - .5) * .22, .55 + rnd() * .34, rnd() * 6.28, .06 + rnd() * .2, .0045, 0x7a9a40, 0xd8d8a0); for (let k = 0; k < 3; k++) { const a = rnd() * 6.28, sx = Math.cos(a) * .022, sz = Math.sin(a) * .022, y = t[1] - k * .022; L.push([[t[0] - sx, y, t[2] - sz], [t[0], y + .11, t[2]], [t[0] + sx, y, t[2] + sz], 0xf2ecd0, 0xffffff, 0xf2ecd0], [[t[0] - sx, y, t[2] - sz], [t[0] + sx, y, t[2] + sz], [t[0], y - .05, t[2]], 0xf2ecd0, 0xf2ecd0, 0xd9d2a8]); } }
  return tris(L);
}

const DS = 2.45, K = DS / PX;
const GLYPH: Record<string, [number, string]> = {
  N: [.6, 'M0 1L0 0L.6 1L.6 0'], o: [.5, 'O.25 .67 .25 .33'], t: [.36, 'M.13 .12L.13 .82Q.13 1.02 .36 .97M0 .36L.34 .36'], h: [.44, 'M0 0L0 1M0 .6Q.04 .34 .23 .34Q.44 .34 .44 .6L.44 1'],
  i: [.06, 'M.03 .4L.03 1M.03 .08L.03 .1'], n: [.44, 'M0 .36L0 1M0 .6Q.04 .34 .23 .34Q.44 .34 .44 .6L.44 1'], g: [.46, 'O.23 .66 .23 .31M.46 .36L.46 1.06C.46 1.34 .12 1.36 .05 1.2'],
  M: [.78, 'M0 1L.06 0L.39 .66L.72 0L.78 1'], s: [.42, 'M.39 .44C.33 .32 .03 .3 .03 .5C.03 .68 .42 .62 .42 .83C.42 1.05 .08 1.04 0 .9'], B: [.5, 'M0 0L0 1L.27 1C.57 1 .57 .49 .27 .49L0 .49M0 0L.25 0C.52 0 .52 .49 .25 .49'],
  u: [.42, 'M0 .36L0 .76C0 1.08 .42 1.08 .42 .76M.42 .36L.42 1'], Y: [.6, 'M0 0L.3 .48L.6 0M.3 .48L.3 1'], P: [.5, 'M0 1L0 0L.27 0C.58 0 .58 .56 .27 .56L0 .56'], L: [.4, 'M0 0L0 1L.4 1'], A: [.64, 'M0 1L.32 0L.64 1M.13 .68L.51 .68'],
  C: [.52, 'M.52 .15C.4 -.04 0 -.02 0 .5C0 1.02 .4 1.04 .52 .85'], E: [.4, 'M.4 0L0 0L0 1L.4 1M0 .49L.33 .49'], S: [.48, 'M.45 .14C.36 -.04 .03 -.03 .03 .25C.03 .5 .48 .46 .48 .74C.48 1.04 .1 1.07 0 .86'], T: [.52, 'M0 0L.52 0M.26 0L.26 1'], I: [.02, 'M.01 0L.01 1'], G: [.52, 'M.5 .14C.38 -.04 0 -.02 0 .5C0 1.04 .42 1.04 .52 .84L.52 .55L.3 .55'],
};
function glyph(g: CanvasRenderingContext2D, d: string) {
  for (const [, c, a] of d.matchAll(/([MLQCO])([^MLQCO]*)/g)) { const n = a.trim().split(/\s+/).map(Number); if (c === 'M') g.moveTo(n[0], n[1]); else if (c === 'L') g.lineTo(n[0], n[1]); else if (c === 'Q') g.quadraticCurveTo(n[0], n[1], n[2], n[3]); else if (c === 'C') g.bezierCurveTo(n[0], n[1], n[2], n[3], n[4], n[5]); else { g.moveTo(n[0] + n[2], n[1]); g.ellipse(n[0], n[1], n[2], n[3], 0, 0, Math.PI * 2); } }
}
function words(g: CanvasRenderingContext2D, text: string, cx: number, y: number, h: number, max: number, fill: [string, string], edge = '#4a1c0c') {
  const W = h * .235, gap = W + h * .11, list = [...text], wide = list.reduce((s, c) => s + (GLYPH[c]?.[0] ?? .25) * h + gap, -gap), k = Math.min(1, (max - W) / wide);
  const draw = (dx: number, dy: number, width: number, style: string | CanvasGradient) => { let x = -wide / 2; list.forEach((c, i) => { const q = GLYPH[c]; if (q) { g.save(); g.translate(cx + (x + q[0] * h / 2) * k + dx, y + h / 2 + dy + Math.sin(i * 2.3) * h * .022); g.rotate(Math.sin(i * 1.7 + text.length) * .045); g.scale(k, 1); g.translate(-q[0] * h / 2, -h / 2); g.scale(h, h); g.beginPath(); glyph(g, q[1]); g.lineWidth = width / h; g.strokeStyle = style; g.stroke(); g.restore(); } x += (q?.[0] ?? .25) * h + gap; }); };
  g.lineCap = 'round'; g.lineJoin = 'round';
  draw(0, h * .1, W * 1.75, 'rgba(50,14,4,.55)'); draw(0, 0, W * 1.7, edge); draw(0, h * .025, W, fill[1]); draw(0, -h * .015, W * .86, fill[0]); draw(-h * .02, -h * .06, W * .24, 'rgba(255,255,255,.75)');
}
type Pt = [number, number];
interface Plank { pts: Pt[]; x: number; y: number; z: number; tilt: number; box: [number, number, number, number]; region: [number, number, number, number] }
const bbox = (pts: Pt[]): [number, number, number, number] => [Math.min(...pts.map(p => p[0])) - .03, Math.min(...pts.map(p => p[1])) - .03, Math.max(...pts.map(p => p[0])) + .03, Math.max(...pts.map(p => p[1])) + .03];
function arrowPts(w: number, h: number, tip: number, seed: number): Pt[] {
  const rnd = random(seed), j = () => (rnd() - .5) * .012, X = w / 2, Y = h / 2;
  return ([[-X, -Y + .03], [-X * .55, -Y - .008], [-X * .1, -Y + .006], [X * .4, -Y - .004], [X - tip, -Y], [X - tip - .012, -Y - .03], [X - tip * .45, -Y * .5], [X, .006], [X - tip * .45, Y * .55], [X - tip - .01, Y + .03], [X - tip, Y], [X * .35, Y + .008], [-X * .15, Y - .006], [-X * .6, Y + .01], [-X + .015, Y - .012], [-X - .012, Y * .35], [-X + .045, .01], [-X - .008, -Y * .28]] as Pt[]).map(([x, y]) => [x + j(), y + j() * .6]);
}
function roundPts(w: number, h: number, c: number, seed: number): Pt[] {
  const rnd = random(seed), out: Pt[] = [];
  for (const [sx, sy, a0] of [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]]) for (let i = 0; i <= 4; i++) { const a = (a0 + i / 4) * Math.PI / 2; out.push([sx * (w / 2 - c) + Math.cos(a) * c + (rnd() - .5) * .012, sy * (h / 2 - c) + Math.sin(a) * c + (rnd() - .5) * .012]); }
  return out;
}
const local = (sx: number, sy: number): Pt => [(sx - 230) * K, (400 - sy) * K];
function planks(): Record<'title' | 'play' | 'places' | 'settings' | 'deco', Plank> {
  const make = (pts: Pt[], sx: number, sy: number, z: number, tilt: number, region: Plank['region']): Plank => { const [x, y] = local(sx, sy); return { pts, x, y, z, tilt, box: bbox(pts), region }; };
  return {
    title: make(roundPts(1.02, .73, .1, 3), 252, 174, .17, .028, [0, 0, 900, 620]),
    play: make(arrowPts(1.39, .365, .2, 4), 233, 330, .16, .028, [0, 630, 1280, 340]),
    places: make(arrowPts(1.3, .262, .15, 5), 232, 426, .145, -.016, [0, 980, 1200, 250]),
    settings: make(arrowPts(1.22, .248, .14, 6), 228, 514, .14, .022, [0, 1240, 1150, 240]),
    deco: make(arrowPts(1.14, .218, .13, 7), 231, 600, .135, -.028, [0, 1490, 1040, 200]),
  };
}
const SW = 1280, SH = 1700;
function signSheet(P0: ReturnType<typeof planks>) {
  const t = signPaint('start', SW, SH, (g, _w, _h, rnd) => {
    const grain = (x: number, y: number, w: number, h: number, base: number, lines: number) => {
      const q = g.createLinearGradient(0, y, 0, y + h); q.addColorStop(0, rgb(base, 1.16)); q.addColorStop(.55, rgb(base)); q.addColorStop(1, rgb(base, .74)); g.fillStyle = q; g.fillRect(x, y, w, h); g.lineCap = 'round';
      for (let i = 0; i < lines; i++) { const yy = y + rnd() * h, x0 = x + rnd() * w * .8 - w * .1, len = w * (.15 + rnd() * .55), a = 3 + rnd() * 9, ph = rnd() * 6.28, dark = rnd() < .62, path = (dy: number) => { g.beginPath(); for (let k = 0; k <= 12; k++) { const xx = Math.max(x, Math.min(x + w, x0 + len * k / 12)), Y = yy + dy + Math.sin(k / 12 * 4 + ph) * a; k ? g.lineTo(xx, Y) : g.moveTo(xx, Y); } g.stroke(); };
        g.strokeStyle = dark ? `rgba(74,28,6,${.3 + rnd() * .4})` : `rgba(255,218,130,${.2 + rnd() * .3})`; g.lineWidth = dark ? 2 + rnd() * 4.5 : 3 + rnd() * 7; path(0); if (dark) { g.strokeStyle = 'rgba(255,214,140,.28)'; g.lineWidth = 2.5; path(5); } }
      for (let i = 0; i < 3; i++) { const kx = x + rnd() * w, ky = y + rnd() * h; for (let r = 24; r > 3; r -= 6) { g.strokeStyle = `rgba(74,28,8,${.55 - r * .012})`; g.lineWidth = 3; g.beginPath(); g.ellipse(kx, ky, r * 1.6, r * .6, 0, 0, 7); g.stroke(); } }
    };
    const map = (p: Plank) => { const [x0, y0, x1, y1] = p.box, [rx, ry, rw, rh] = p.region, sx = rw / (x1 - x0), sy = rh / (y1 - y0); return { sx, sy, X: (x: number) => rx + (x - x0) * sx, Y: (y: number) => ry + (y1 - y) * sy }; };
    const outline = (p: Plank, k = 1) => { const m = map(p); g.beginPath(); p.pts.forEach(([x, y], i) => i ? g.lineTo(m.X(x * k), m.Y(y * k)) : g.moveTo(m.X(x * k), m.Y(y * k))); g.closePath(); };
    const face = (p: Plank, base: number) => { const [rx, ry, rw, rh] = p.region; g.save(); g.beginPath(); g.rect(rx, ry, rw, rh); g.clip(); grain(rx, ry, rw, rh, base, 90);
      g.lineJoin = 'round'; outline(p); g.strokeStyle = 'rgba(70,24,4,.9)'; g.lineWidth = 16; g.stroke(); outline(p); g.strokeStyle = 'rgba(255,224,150,.6)'; g.lineWidth = 5; g.save(); g.translate(0, 13); g.stroke(); g.restore(); g.restore(); };
    g.fillStyle = '#8a4f28'; g.fillRect(0, 0, SW, SH);
    grain(920, 0, 360, 610, 0x9a5c30, 60);
    { const q = g.createRadialGradient(1130, 1530, 4, 1150, 1560, 80); q.addColorStop(0, '#e8d2a8'); q.addColorStop(.3, '#8a7258'); q.addColorStop(1, '#2c1e18'); g.fillStyle = q; g.fillRect(1060, 1490, 220, 200); }
    face(P0.title, 0xb4682e);
    { const p = P0.title, m = map(p), x0 = m.X(-.437), y0 = m.Y(.293), w = .874 * m.sx, h = .586 * m.sy; const q = g.createLinearGradient(0, y0, 0, y0 + h); q.addColorStop(0, '#d8402a'); q.addColorStop(.5, '#b92b1c'); q.addColorStop(1, '#8c1c14'); g.fillStyle = q; g.beginPath(); g.roundRect(x0, y0, w, h, 60); g.fill(); g.save(); g.clip(); blotches(g, SW, 640, rnd, 40, 30, 110, .1); g.strokeStyle = 'rgba(60,6,2,.55)'; g.lineWidth = 26; g.beginPath(); g.roundRect(x0, y0, w, h, 60); g.stroke(); g.restore(); g.strokeStyle = '#ffd27a'; g.lineWidth = 6; g.beginPath(); g.roundRect(x0 + 26, y0 + 26, w - 52, h - 52, 40); g.stroke();
      const cx = m.X(0), cream: [string, string] = ['#fff6d8', '#f4cf8a']; words(g, 'Nothing', cx, y0 + 40, 114, w - 90, cream); words(g, 'Missing', cx, y0 + 186, 114, w - 90, cream); words(g, 'But You', cx, y0 + 344, 92, w - 100, cream); }
    face(P0.play, 0xf7ac24);
    { const m = map(P0.play), cy = m.Y(0); g.lineJoin = 'round'; const tri = (dx: number, dy: number) => { const x = m.X(-.47) + dx; g.beginPath(); g.moveTo(x, cy - 100 + dy); g.lineTo(x + 176, cy + dy); g.lineTo(x, cy + 100 + dy); g.closePath(); };
      tri(0, 12); g.strokeStyle = g.fillStyle = 'rgba(70,20,0,.45)'; g.lineWidth = 46; g.stroke(); g.fill(); tri(0, 0); g.strokeStyle = '#5c1608'; g.lineWidth = 50; g.stroke(); tri(0, 0); g.strokeStyle = '#fff2d0'; g.lineWidth = 32; g.stroke(); const q = g.createLinearGradient(0, cy - 100, 0, cy + 100); q.addColorStop(0, '#ff5a3c'); q.addColorStop(1, '#b81810'); g.fillStyle = q; tri(0, 0); g.fill();
      words(g, 'PLAY', m.X(.14), cy - 84, 164, .76 * m.sx, ['#fffbe6', '#ffdf9a'], '#6a2606'); }
    face(P0.places, 0xbc6a2c);
    { const m = map(P0.places), cy = m.Y(0), x = m.X(-.46); g.lineJoin = 'round';
      const sheet = (i: number) => { const a = x + i * 46, up = i % 2 ? 10 : -10; g.beginPath(); g.moveTo(a, cy - 66 + up); g.lineTo(a + 46, cy - 66 - up); g.lineTo(a + 46, cy + 66 - up); g.lineTo(a, cy + 66 + up); g.closePath(); };
      for (let i = 0; i < 3; i++) { sheet(i); g.strokeStyle = '#4a1c0c'; g.lineWidth = 18; g.stroke(); } for (let i = 0; i < 3; i++) { sheet(i); g.fillStyle = i % 2 ? '#dcc591' : '#fbeabb'; g.fill(); }
      g.strokeStyle = '#5c9a3a'; g.lineWidth = 16; g.beginPath(); g.moveTo(x + 8, cy + 38); g.quadraticCurveTo(x + 50, cy + 6, x + 130, cy + 34); g.stroke(); g.strokeStyle = '#c4301c'; g.lineWidth = 9; g.setLineDash([14, 14]); g.beginPath(); g.moveTo(x + 18, cy + 10); g.quadraticCurveTo(x + 60, cy - 60, x + 98, cy - 16); g.stroke(); g.setLineDash([]); g.lineWidth = 12; g.beginPath(); g.moveTo(x + 92, cy - 34); g.lineTo(x + 120, cy - 6); g.moveTo(x + 120, cy - 34); g.lineTo(x + 92, cy - 6); g.stroke();
      words(g, 'PLACES', m.X(.13), cy - 54, 108, .8 * m.sx, ['#fff6d8', '#f2cd8a']); }
    face(P0.settings, 0xac5c28);
    { const m = map(P0.settings), cy = m.Y(0), x = m.X(-.385); const gear = () => { g.beginPath(); for (let i = 0; i < 32; i++) { const a = i / 32 * 6.2832, r = i % 4 < 2 ? 82 : 60; i ? g.lineTo(x + Math.cos(a) * r, cy + Math.sin(a) * r) : g.moveTo(x + r, cy); } g.closePath(); g.moveTo(x + 27, cy); g.arc(x, cy, 27, 0, 6.2832, true); };
      g.lineJoin = 'round'; gear(); g.strokeStyle = '#4a1c0c'; g.lineWidth = 20; g.stroke(); const q = g.createLinearGradient(0, cy - 80, 0, cy + 80); q.addColorStop(0, '#fffdf2'); q.addColorStop(1, '#d8c6a0'); g.fillStyle = q; gear(); g.fill('evenodd');
      words(g, 'SETTINGS', m.X(.12), cy - 48, 96, .8 * m.sx, ['#fff6d8', '#f2cd8a']); }
    face(P0.deco, 0xa65a2a);
    { const m = map(P0.deco), cy = m.Y(0); g.lineJoin = 'round';
      const hat = (x: number, k: number, col: string, band: string) => { g.strokeStyle = '#4a1c0c'; g.lineWidth = 12; g.fillStyle = col; g.beginPath(); if (k === 0) { g.moveTo(x - 34, cy + 36); g.lineTo(x - 26, cy - 40); g.quadraticCurveTo(x, cy - 52, x + 26, cy - 40); g.lineTo(x + 34, cy + 36); } else if (k === 1) { g.ellipse(x, cy, 58, 34, -.12, 0, 6.29); } else if (k === 2) { g.moveTo(x - 58, cy + 34); g.quadraticCurveTo(x - 34, cy + 24, x - 34, cy); g.bezierCurveTo(x - 30, cy - 52, x + 30, cy - 52, x + 34, cy); g.quadraticCurveTo(x + 34, cy + 24, x + 58, cy + 34); } else { g.moveTo(x - 40, cy + 34); g.bezierCurveTo(x - 44, cy - 50, x + 44, cy - 50, x + 40, cy + 34); } g.closePath(); g.stroke(); g.fill(); g.fillStyle = band; g.fillRect(x - 32, cy + 12, 64, 13); if (k === 0 || k === 3) { g.strokeStyle = band; g.lineWidth = 8; g.beginPath(); g.moveTo(x, cy - 42); g.quadraticCurveTo(x + 36, cy - 40, x + 40, cy - 4); g.stroke(); } };
      hat(m.X(-.36), 0, '#c4301c', '#3a2018'); hat(m.X(-.18), 1, '#4f8a3c', '#e8c060'); hat(m.X(0), 2, '#7a4a30', '#e8c060'); hat(m.X(.18), 3, '#3a6ab4', '#f4e2b0'); hat(m.X(.36), 2, '#e8c058', '#a8341c'); }
  });
  t.anisotropy = 8; return t;
}
function plankGeo(p: Plank) {
  const s = new THREE.Shape(p.pts.map(([x, y]) => new THREE.Vector2(x, y))), g = new THREE.ExtrudeGeometry(s, { depth: .075, bevelEnabled: true, bevelSize: .018, bevelThickness: .028, bevelSegments: 2, curveSegments: 1 }); g.translate(0, 0, -.0375);
  const q = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv, [x0, y0, x1, y1] = p.box, [rx, ry, rw, rh] = p.region;
  for (let i = 0; i < q.count; i++) { const x = q.getX(i), y = q.getY(i), z = q.getZ(i);
    if (z > .03 && n.getZ(i) > .2) uv.setXY(i, (rx + (x - x0) / (x1 - x0) * rw) / SW, 1 - (ry + (y1 - y) / (y1 - y0) * rh) / SH);
    else uv.setXY(i, (940 + ((z + .07) * 1500) % 330) / SW, 1 - (300 + (x + y) * 190) / SH); }
  return g;
}
const onSheet = (g: THREE.BufferGeometry, x: number, y: number, w: number, h: number) => { const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, (x + u.getX(i) * w) / SW, 1 - (y + u.getY(i) * h) / SH); return g; };
function leafGeo() {
  const P0: V3[] = [[0, 0, 0], [.3, .24, .06], [.72, .19, .05], [1, 0, 0], [.72, -.19, .05], [.3, -.24, .06], [.34, 0, 0], [.72, 0, -.01]], I = [0, 6, 1, 1, 6, 7, 1, 7, 2, 2, 7, 3, 0, 5, 6, 5, 7, 6, 5, 4, 7, 4, 3, 7], p: number[] = [], c: number[] = [];
  I.forEach((i, k) => { p.push(...P0[i]); const v = k < 12 ? 1.18 : .82; c.push(v, v, v); });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.computeVertexNormals(); return g;
}
export interface SignBoard { name: 'play' | 'places' | 'settings'; mesh: THREE.Mesh; material: THREE.MeshLambertMaterial; home: THREE.Vector3; tilt: number }
export interface SignPost {
  group: THREE.Group; boards: SignBoard[]; rack: THREE.Group; lamp: THREE.Group; arm: THREE.Object3D; foot: THREE.Object3D;
  at: THREE.Vector3; rackAt: THREE.Vector3; lampAt: THREE.Vector3;
}
function makeSign(ctx: Ctx, parent: THREE.Object3D, yaw: number) {
  const PK = planks(), sheet = signSheet(PK), rnd = random(12);
  const skin = () => new THREE.MeshLambertMaterial({ map: sheet, vertexColors: true, emissive: 0xffffff, emissiveMap: sheet, emissiveIntensity: .2 });
  const [gx, gz] = at(DS, side(230, DS)), group = new THREE.Group(); group.name = 'sign'; group.position.set(gx, up(400, DS), gz); group.rotation.y = yaw; group.scale.setScalar(.96); parent.add(group);
  const white = (g: THREE.BufferGeometry, k = 1) => { g = g.index ? g.toNonIndexed() : g; const n = g.attributes.position.count; g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(n * 3).fill(k), 3)); return g; };
  const bolt = (x: number, y: number, z: number, r = .021) => white(onSheet(new THREE.SphereGeometry(r, 7, 4, 0, 6.283, 0, 1.75).rotateX(Math.PI / 2).scale(1, 1, .75).translate(x, y, z), 1070, 1500, 200, 180));
  const boards: SignBoard[] = [], meshes: Record<string, THREE.Mesh> = {};
  for (const [name, p] of Object.entries(PK)) {
    const g = white(plankGeo(p)), hw = (p.box[2] - p.box[0]) / 2, hh = (p.box[3] - p.box[1]) / 2, front = .066, bits = [g];
    if (name === 'title') {
      for (const [sx, sy] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) bits.push(bolt(sx * (hw - .11), sy * (hh - .09), front, .024));
      const rim: THREE.Vector3[] = []; for (const [x, y] of roundPts(.9, .61, .075, 8)) rim.push(new THREE.Vector3(x, y, front));
      bits.push(white(onSheet(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rim, true, 'catmullrom', .3), 64, .022, 6, true), 940, 40, 320, 540), 1.08));
    } else { const a = -hw + .095, b = hw - (name === 'play' ? .17 : .15); for (const [x, y] of [[a, hh * .42], [a, -hh * .42], [b, name === 'play' ? .085 : .058], [b, name === 'play' ? -.085 : -.058]]) if (name !== 'deco' || y > 0) bits.push(bolt(x, y, front, name === 'play' ? .022 : .017)); }
    const geo = mergeGeometries(bits.map(b => b.index ? b.toNonIndexed() : b))!, material = skin(), mesh = new THREE.Mesh(geo, material); mesh.name = 'sign ' + name; { const d = DS - p.z, sx = 230 + p.x / K, sy = 400 - p.y / K; mesh.position.set(side(sx, d) - side(230, DS), up(sy, d) - up(400, DS), p.z); mesh.scale.setScalar(d / DS); } mesh.rotation.z = p.tilt; mesh.castShadow = true; mesh.receiveShadow = false; group.add(mesh); meshes[name] = mesh;
    if (name === 'play' || name === 'places' || name === 'settings') boards.push({ name, mesh, material, home: mesh.position.clone(), tilt: p.tilt });
  }
  const wood: THREE.BufferGeometry[] = [], stick = (a: V3, b: V3, r0: number, r1: number, n = 10, k = 1) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), L = d.length(), g = onSheet(new THREE.CylinderGeometry(r1, r0, L, n, 1), 940, 30, 330, Math.min(560, L * 200)); g.applyMatrix4(new THREE.Matrix4().compose(A.add(B).multiplyScalar(.5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()), new THREE.Vector3(1, 1, 1))); wood.push(white(g, k)); };
  const post = local(214, 400)[0];
  stick([post - .02, -2.6, -.05], [post + .012, -.35, -.045], .178, .158, 12, .82); stick([post + .012, -.35, -.045], [post - .02, .55, -.04], .158, .15, 12, .9); stick([post - .02, .55, -.04], [post + .014, 1.18, -.03], .15, .162, 12, 1);
  wood.push(white(onSheet(new THREE.CircleGeometry(.162, 12).rotateX(-Math.PI / 2).translate(post + .014, 1.181, -.03), 930, 40, 340, 300), 1.6));
  for (let i = 0; i < 3; i++) wood.push(white(onSheet(new THREE.TorusGeometry(.158, .022, 5, 14).rotateX(Math.PI / 2 + .08).translate(post, -.9 + i * .042, -.045), 930, 100, 340, 80), 1.45));
  const postMesh = new THREE.Mesh(mergeGeometries(wood)!, skin()); postMesh.name = 'sign post'; postMesh.castShadow = true; group.add(postMesh);
  const flat = paintMat({ side: THREE.DoubleSide, glow: 0x2a3a10, glowPower: .5 }); let green = new Batch(group, 'sign leaves'); const leaf = leafGeo(), greens = [0x56912a, 0x74ae34, 0x417622, 0x8cbc3c];
  const sprig = (sx: number, sy: number, z: number, n: number, len: number, from: number, to: number) => { const [x, y] = local(sx, sy); for (let i = 0; i < n; i++) { const a = from + (to - from) * (n > 1 ? i / (n - 1) : .5) + (rnd() - .5) * .25, k = len * (.75 + rnd() * .45); green.add(flat, leaf, [x, y, z + rnd() * .04], [(rnd() - .5) * .7, (rnd() - .5) * .7, a], greens[(i + Math.floor(sx)) % 4], [k, k * 1.05, k]); } };
  sprig(128, 205, .26, 7, .11, 1.8, 4.4); sprig(382, 222, .26, 6, .1, -1.2, 1.2); sprig(168, 92, .12, 5, .09, .9, 2.8); sprig(332, 80, .08, 5, .085, .2, 2.0);
  sprig(60, 372, .2, 4, .08, 2.2, 4.0); sprig(402, 588, .2, 6, .08, -.8, 1.6); green.finish(false);
  const foot = new THREE.Group(); foot.name = 'sign foot'; group.add(foot); green = new Batch(foot, 'sign foot');
  sprig(176, 668, .14, 6, .2, -.3, 3.4); sprig(268, 678, .13, 5, .18, -.2, 3.2); sprig(150, 700, .2, 7, .22, .2, 2.9); sprig(300, 708, .18, 7, .2, .2, 2.9);
  green.finish(false);
  const rack = new THREE.Group(); rack.name = 'ring rack'; const rackAt = new THREE.Vector3(...local(522, 300), .02); rack.position.copy(rackAt); group.add(rack);
  const R = (sx: number, sy: number, z = 0): V3 => [(sx - 522) * K, (300 - sy) * K, z];
  const bent = (pts: V3[], r: number, tint: number) => white(onSheet(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), pts.length * 6, r, 6), 940, 60, 320, 520), tint);
  const frame: THREE.BufferGeometry[] = [bent([R(486, 210), R(505, 205), R(532, 205), R(551, 217), R(549, 233), R(537, 236), R(531, 228), R(537, 222)], .019, .85)];
  const rod = (a: V3, b: V3, r: number, k = .85) => frame.push(bent([a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - .004, a[2]], b], r, k));
  rod(R(522, 207), R(522, 478), .014); rod(R(456, 264), R(588, 261), .016); rod(R(456, 377), R(588, 380), .016);
  for (const [sx, sy] of [[456, 264], [588, 261], [456, 377], [588, 380], [522, 264], [522, 377], [522, 207]]) frame.push(white(onSheet(new THREE.SphereGeometry(.028, 8, 6).translate(...R(sx, sy)), 1090, 1510, 110, 90), 2.2));
  const rackMesh = new THREE.Mesh(mergeGeometries(frame.map(g => g.index ? g.toNonIndexed() : g))!, skin()); rackMesh.name = 'ring rack'; rackMesh.castShadow = true; rack.add(rackMesh);
  const arm = new THREE.Mesh(bent([R(352, 180, -.06), R(420, 212, -.02), R(460, 216), R(488, 210)], .024, .8), rackMesh.material); arm.castShadow = true; rack.add(arm);
  const ring: THREE.BufferGeometry[] = [], tinted = (g: THREE.BufferGeometry, c: number) => { g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); const n = g.attributes.position.count, k = new THREE.Color(c), C: number[] = []; for (let i = 0; i < n; i++) C.push(k.r, k.g, k.b); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); return g; };
  ring.push(tinted(new THREE.CylinderGeometry(.006, .006, .14, 4).translate(0, -.07, 0), 0x6a4a30), tinted(new THREE.TorusGeometry(.074, .019, 7, 20).translate(0, -.21, 0), 0x7c4a26), tinted(new THREE.TorusGeometry(.053, .005, 4, 20).translate(0, -.21, .006), 0xeab850), tinted(star(.044, .016).translate(0, -.21, 0), 0xd29a48), tinted(new THREE.SphereGeometry(.015, 6, 4).translate(0, -.135, 0), 0xf0c050));
  const rings = new THREE.InstancedMesh(mergeGeometries(ring)!, paintMat({ side: THREE.DoubleSide, glow: 0x3a2008, glowPower: .6 }), 5); rings.name = 'rings'; rings.castShadow = true; rings.frustumCulled = false; rack.add(rings);
  const hooks = [[468, 263, 1], [576, 262, 1], [468, 377, 1], [577, 379, 1], [522, 454, 1.04]].map(([sx, sy, s]) => ({ p: R(sx, sy, sy > 440 ? .03 : 0), s }));
  const M4 = new THREE.Matrix4(), E = new THREE.Euler(), Q = new THREE.Quaternion(), one = new THREE.Vector3(), v = new THREE.Vector3();
  const swing = (t: number) => { hooks.forEach((h, i) => { E.set(Math.sin(t * 1.05 + i) * .07, 0, Math.sin(t * 1.4 + i * 1.7) * .11); rings.setMatrixAt(i, M4.compose(v.set(...h.p), Q.setFromEuler(E), one.setScalar(h.s))); }); rings.instanceMatrix.needsUpdate = true; };
  swing(0);
  const lamp = new THREE.Group(), lampAt = new THREE.Vector3(...local(397, 281), .27); lamp.name = 'golden light'; lamp.position.copy(lampAt); group.add(lamp);
  const halo = new THREE.Mesh(discGeo(.22, 0xffa818, 1), soft(true)); lamp.add(halo);
  const body = mergeGeometries([tinted(new THREE.SphereGeometry(.033, 10, 8), 0xffc410), tinted(new THREE.SphereGeometry(.024, 8, 6).translate(.004, .034, .006), 0xffd83a), ...[-1, 1].map(e => tinted(new THREE.SphereGeometry(.0048, 5, 4).translate(.004 + e * .009, .038, .029), 0x3a2410))])!;
  body.scale(1.35, 1.35, 1.35); lamp.add(new THREE.Mesh(body, new THREE.MeshBasicMaterial({ vertexColors: true })));
  const wings = [-1, 1].map(e => { const w = new THREE.Mesh(tinted(new THREE.CircleGeometry(1, 10).scale(.025, .068, 1).translate(0, .062, 0).rotateZ(-e * .5), 0xfffdf2), new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: .92, side: THREE.DoubleSide })); w.position.set(e * .02, .02, -.005); lamp.add(w); return w; });
  const post0: SignPost = { group, boards, rack, lamp, arm, foot, at: group.position.clone(), rackAt: rackAt.clone(), lampAt: lampAt.clone() };
  return { ...post0, swing, halo, wings };
}

function lightFir(b: Batch, m: THREE.Material, x: number, y: number, z: number, h: number, seed: number) {
  const rnd = random(seed), tiers = 9, P0: number[] = [], C: number[] = [], N: number[] = [], c = new THREE.Color();
  const put = (p: V3, k: number, lift = .5) => { P0.push(...p); c.set(k); C.push(c.r, c.g, c.b); const dx = p[0] - x, dz = p[2] - z, l = Math.hypot(dx, dz) || 1; N.push(dx / l * (1 - lift), lift + .2, dz / l * (1 - lift)); };
  for (let t = 0; t < tiers; t++) {
    const q = t / tiers, base = y + h * (.1 + q * .78), top = base + h * (.2 - q * .07), R = h * (.23 - q * .17), turn = rnd() * 6.28, at3 = (a: number, k: number, yy: number): V3 => [x + Math.cos(a) * k, yy, z + Math.sin(a) * k];
    for (let i = 0; i < 9; i++) { const a = turn + i * .698, d = turn + (i + 1) * .698; put([x, top, z], 0x2c5c26); put(at3(d, R * .66, base), 0x1e4020, .1); put(at3(a, R * .66, base), 0x1e4020, .1); }
    const n = 15 - Math.floor(t / 2);
    for (let i = 0; i < n; i++) { const a = turn + i / n * 6.283 + (rnd() - .5) * .25, w = 3.6 / n, k = R * (.86 + rnd() * .34), drop = h * (.018 + rnd() * .03), tip = at3(a, k, base - drop), root = at3(a, R * .16, top - h * .035), l = at3(a - w, k * .66, base + h * .022), r = at3(a + w, k * .66, base + h * .022), light = [0x8cb838, 0x78a832, 0x9cc440][Math.floor(rnd() * 3)];
      put(root, 0x376c28); put(tip, light, .7); put(l, 0x558c2e); put(root, 0x376c28); put(r, 0x4a7e2a); put(tip, light, .7); }
  }
  put([x, y + h * 1.02, z], 0x9cc440, .9); put([x + h * .02, y + h * .9, z], 0x558c2e); put([x - h * .02, y + h * .9, z], 0x558c2e);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P0, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  b.add(m, g); b.pole(m, [x, y - .6, z], [x, y + h * .2, z], h * .025, h * .02, 0x7a5038, 6);
}

function bigFlower(petal: number, inner: number, heart: number, petals: number) {
  const L: [V3, V3, V3, number, number, number][] = [], at2 = (a: number, r: number, y: number): V3 => [Math.cos(a) * r, y, Math.sin(a) * r];
  L.push([[-.012, 0, 0], [.012, 0, 0], [0, .98, 0], 0x4c7a24, 0x4c7a24, 0x7aaa38], [[0, 0, -.012], [0, 0, .012], [0, .98, 0], 0x4c7a24, 0x4c7a24, 0x7aaa38]);
  for (const a of [.4, 3.3]) L.push([[0, .12, 0], at2(a - .35, .16, .42), at2(a, .34, .5), 0x5a8a28, 0x86b63c, 0xaacc50], [[0, .12, 0], at2(a, .34, .5), at2(a + .35, .16, .42), 0x5a8a28, 0xaacc50, 0x86b63c]);
  for (let i = 0; i < petals; i++) { const a = i / petals * 6.283, w = 3.14 / petals, l = at2(a - w * .9, .19, 1.06), t1 = at2(a - w * .45, .3, 1.11), t2 = at2(a + w * .45, .3, 1.11), r = at2(a + w * .9, .19, 1.06), o: V3 = [0, .96, 0]; L.push([o, l, t1, inner, petal, petal], [o, t1, t2, inner, petal, petal], [o, t2, r, inner, petal, petal]); }
  for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; L.push([[0, 1.06, 0], at2(a + 1.05, .085, 1.0), at2(a, .085, 1.0), heart, heart, heart]); }
  return tris(L);
}

export const START: { pos: V3; look: V3; fov: number; hero: [number, number, number]; heroY: number; yaw: number; sign?: ReturnType<typeof makeSign>; at: (f: number, r: number) => [number, number]; point: (sx: number, sy: number, d: number) => V3 } = (() => {
  const [hx, hz] = at(HF, HR), dx = CX - hx, dz = CZ - hz;
  return { pos: P(0, 0, EYE), look: P(10, 0, EYE - .258), fov: 52, hero: [hx, hz, Math.atan2(-dx, -dz)], heroY: G0, yaw: FACE, at, point: scr };
})();

const place: PlaceModule = {
  views: {
    main: view(START.pos, START.look, START.fov),
    signs: view(G(.5, .5, 1.3), G(3, -1.6, 1.1), 56),
    brook: view(G(2.2, .8, 1.5), G(8, -2.4, .2), 56),
    mills: view(G(14, 3, 1.3), P(34, -1, EYE + 4), 58),
    valley: view(G(12, 6, 3), P(90, 30, EYE + 12), 56),
    down: view([-190, height(-190, 80) + 1.6, 80], [-150, height(-150, 140) + 4, 140], 60),
    path: view([-180, 27, 80], [-194, 27, 56], 56),
  },
  build(ctx) {
    const rnd = ctx.random(31), h = ctx.height, q1 = ctx.quality === 1, root = new THREE.Group(); root.name = 'meadow small'; ctx.scene.add(root);
    const far = new Batch(ctx.scene, 'meadow far'), near = new Batch(root, 'meadow near');
    const planks = wood(0xd9b08a, 3, 1.3), tileT = tiles(0xf0e6de, 6, 1.8), stoneT = stone(0xe6e0da, 5, 2.6), rockT = rockPaint();
    const M = { wood: paintMat({ map: planks }), tile: paintMat({ map: tileT, side: THREE.DoubleSide, glow: 0x8a3418, glowPower: .32 }), stone: paintMat({ map: stoneT }), flat: paintMat({ side: THREE.DoubleSide }) };
    const rockM = paintMat({ map: rockT }), turf = paintMat({ side: THREE.DoubleSide }), wall = paintMat({ map: stoneT, glow: 0x7a86a0, glowPower: .3 });
    const fx: [number, number][] = [];

    const mills = MILLS.map((m, i) => {
      const [x, z] = at(m.d, side(m.sx, m.d)), g = h(x, z), s = (up(m.top, m.d) - g) / 11.2;
      ctx.solid.box(x, z, 6.1 * s, 5.5 * s, FACE + m.turn, g - 6 * s, g + 12 * s);
      ctx.marks.circle(x, z, 4.2 * s, 'dirt'); fx.push([x, z]);
      for (let k = 0; k < 12; k++) { const a = k * .52 + i, d = (4 + rnd() * 2.2) * s, bx = x + Math.cos(a) * d, bz = z + Math.sin(a) * d; if (pathAt(bx, bz) < 2 || brookDist(bx, bz) < 1.5) continue; k % 4 === 0 ? ctx.plants.bush(bx, bz, { s: .7 + rnd() * .7, kind: k % 8 ? 3 : 0 }) : k % 4 === 2 ? ctx.plants.tuft(bx, bz, { s: .8 }) : ctx.plants.flowers(bx, bz, { s: .7 + rnd() * .6, kind: [1, 2, 1, 0][k % 4] }); }
      const wings = windmill(far, M, ctx.scene, x, g - .1, z, FACE + m.turn, s, 7 + i * 3, q1 && i === 0); wings.g.rotation.z = [.5, .25, .85][i];
      return wings;
    });

    const cliff = (sx: number, sy: number, d: number, R: number, seed: number, o: { sx?: number; sz?: number; seg?: number; dome?: number }) => {
      const [x, z] = at(d, side(sx, d)), top = up(sy, d); let low = 1e9; for (let i = 0; i < 8; i++) low = Math.min(low, h(x + Math.cos(i * .785) * R * 1.3, z + Math.sin(i * .785) * R * 1.1)); const bot = Math.min(low - 4, top - 12), H = top - bot;
      crag(far, rockM, turf, x, z, [[top, R], [top - 2, R * 1.06], [top - 3.6, R * .9], [top - 5.4, R * 1.1], [top - H * .55, R * 1.04], [top - H * .6, R * 1.24], [bot, R * 1.55]], seed, { turn: FACE, fringe: 1.7, tint: 0xd8906c, grass: 0x6a9c34, ...o });
      ctx.solid.circle(x, z, R * 1.3); ctx.marks.circle(x, z, R * 1.3);
      return [x, z, top] as const;
    };
    const [kx, kz, ktop] = cliff(838, 238, 135, 14.5, 3, { sx: 1.18, sz: .8, seg: 44, dome: .5 });
    castle(far, { wall, tile: M.tile, flat: M.flat }, kx, ktop + .3, kz, FACE - .12, .78);
    const [lx, lz, ltop] = cliff(728, 278, 128, 8, 9, { sx: 1.5, sz: .7, seg: 28, dome: 1.2 });
    const [mx, mz, mtop] = cliff(948, 258, 126, 9, 12, { sx: 1.3, sz: .8, seg: 28, dome: 1 });

    const RD = 105, [sx, sz] = at(RD, side(1032, RD)), skyY = up(122, RD), sky = new THREE.Group(); sky.name = 'sky rock'; sky.position.set(sx, skyY, sz); sky.scale.set(1.42, 1.1, 1.2); sky.rotation.y = FACE; ctx.scene.add(sky);
    const rb = new Batch(sky, 'sky rock');
    crag(rb, rockM, turf, 0, 0, [[0, 9], [-1.3, 9.7], [-3.4, 8.4], [-6, 8.8], [-9, 7.4], [-12, 6.2], [-15, 3.2], [-19, .25]], 21, { seg: 32, dome: 1.4, fringe: 2.2, rough: .46, tint: 0xc98c6a, grass: 0x6fa83a });
    const blob = lump(3, .35, 9, 7);
    for (const [px, pz, th, kind] of [[-5.5, -1, 6.5, 0], [-2.6, 2.6, 4.5, 1], [4.6, -2, 7, 0], [6.2, 2.4, 4.5, 0], [1, -4.5, 5.5, 1], [-6.6, 3, 3.5, 0], [2.6, 3.6, 3, 1]] as const) {
      rb.pole(M.flat, [px, .6, pz], [px, th * .45, pz], .32, .2, 0x7a5240, 6);
      if (kind === 0) for (let k = 0; k < 4; k++) rb.add(turf, new THREE.ConeGeometry(th * (.27 - k * .045), th * .34, 9), [px, 1 + th * (.28 + k * .2), pz], [0, k, 0], [0x3a7c3c, 0x4c8c40, 0x60a046, 0x78b44c][k]);
      else for (const [a, b, c, r] of [[0, .72, 0, .32], [-.24, .6, .1, .22], [.24, .58, -.08, .23], [.05, .9, .05, .2]]) rb.add(turf, blob, [px + a * th, b * th + .5, pz + c * th], [a * 3, b * 5, 0], b > .8 ? 0x9cc84a : 0x6aa63e, [r * th, r * th * .85, r * th]);
    }
    for (let i = 0; i < 9; i++) { const a = rnd() * 6.283; rb.add(rockM, lump(50 + i, .4, 7, 5), [Math.cos(a) * (5 + rnd() * 6), -10 - rnd() * 9, Math.sin(a) * (4 + rnd() * 5)], [rnd() * 3, rnd() * 3, 0], 0xb4805f, [.4 + rnd() * 1.1, .5 + rnd(), .4 + rnd()]); }
    rb.finish(false);

    const toward = (x: number, z: number, d: number, s = 0): [number, number] => [x - FX * d + RX * s, z - FZ * d + RZ * s];
    const f3 = (cx: number, cz: number, d0: number, s: number, y0: number, y1: number, w: number, ride = 0) => { const [ax, az] = toward(cx, cz, d0, s), [bx, bz] = toward(cx, cz, d0 + 2.6, s * 1.04); return { top: [ax, y0, az] as V3, bottom: [bx, y1, bz] as V3, w, ride }; };
    const water = [
      f3(sx, sz, 9.6, -4.5, skyY - .5, up(300, RD), 2.6, 1), f3(sx, sz, 8.6, 3.2, skyY - 1, up(215, RD), 1.1, 1),
      f3(kx, kz, 14.2, -8, ktop - .4, up(345, 122), 3.4), f3(kx, kz, 14, 8.5, ktop - .6, up(345, 122), 5), f3(lx, lz, 7.4, 3, ltop - .4, up(345, 118), 2.6), f3(mx, mz, 9, -1.5, mtop - .4, up(345, 116), 3),
    ];
    const bob = { value: 0 }; falls(ctx, water, bob);
    const mist: THREE.BufferGeometry[] = [], puff = (x: number, y: number, z: number, r: number, c: number, a: number, wide = 1, flat = 1) => mist.push(discGeo(r, c, a).scale(wide, flat, 1).rotateY(FACE).translate(x, y, z));
    for (const w of water) for (let i = 0; i < 3; i++) { const [x, y, z] = w.bottom; puff(x + (rnd() - .5) * w.w - FX * (1 + i * .5), y + 1 + i * .6, z + (rnd() - .5) * w.w - FZ * (1 + i * .5), w.w * (.8 + rnd() * .7), 0xf4fbff, .45); }
    for (const [d, c, sy, s] of [[165, 830, 190, 30], [168, 660, 265, 24], [160, 990, 240, 24]]) { const [x, z] = at(d, side(c, d)); puff(x, up(sy, d), z, s, 0xcfe4f8, .55, 1.6, .7); }
    { const o = new THREE.Mesh(mergeGeometries(mist)!, soft()); o.name = 'mist'; o.renderOrder = 4; ctx.scene.add(o); }

    const firM = mover(ctx, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, emissive: 0x14200a }), 'fir', '', '');
    [[962, 222, 60], [1012, 186, 52], [1070, 232, 40], [935, 282, 72], [1120, 160, 46], [1055, 300, 30]].forEach(([c, sy, d], i) => { const [x, z] = at(d, side(c, d)), g = h(x, z); lightFir(far, firM, x, g, z, up(sy, d) - g, 40 + i); ctx.solid.circle(x, z, .5); ctx.marks.circle(x, z, 1.4); fx.push([x, z]); });
    for (const [c, sy, d] of [[1085, 190, 75], [1150, 170, 60], [1190, 220, 44], [1000, 250, 90]]) { const [x, z] = at(d, side(c, d)); ctx.plants.fir(x, z, { s: up(sy, d) - h(x, z), kind: 0 }); }

    for (const [c, sy, d, k] of [[-15, -10, 32, 3], [-120, 30, 26, 0], [70, 215, 48, 0]]) { const [x, z] = at(d, side(c, d)); ctx.plants.tree(x, z, { s: up(sy, d) - h(x, z), kind: k }); ctx.marks.circle(x, z, 1.2); }

    const clear = (f: number, r: number) => { const k = r / f * PX + 540; return !(k > 330 && k < 960 && f < 150) && !(Math.hypot(f - 135, r - side(838, 135)) < 30) && !(Math.hypot(f - RD, r - side(1032, RD)) < 14); };
    for (let i = 0; i < 150; i++) { const f = 55 + rnd() * 90, r = (rnd() - .5) * 230; if (!clear(f, r)) continue; const [x, z] = at(f, r); if (Math.abs(x) > 322 || Math.abs(z) > 322 || roadAt(x, z).d < 9 || Object.values(PLACES).some(o => o !== S && Math.hypot(x - o.x, z - o.z) < o.r + 14) || noise(x * .06, z * .06) < .42) continue; rnd() < .7 ? ctx.plants.fir(x, z, { s: 6 + rnd() * 6, kind: rnd() < .3 ? 2 : 0 }) : ctx.plants.tree(x, z, { s: 4 + rnd() * 3, kind: rnd() < .3 ? 1 : 0 }); }
    for (const [x, z, s] of [[-163, 66, 7.5], [-160, 77, 9]]) if (pathAt(x, z) > 2.5 && roadAt(x, z).d > 7) ctx.plants.tree(x, z, { s, kind: 0 });
    for (let i = 0; i < 40; i++) { const f = 16 + rnd() * 60, r = (rnd() - .5) * 90, k = r / f * PX + 540; const [x, z] = at(f, r); if (k > 280 && k < 920 || pathAt(x, z) < 2 || roadAt(x, z).d < 7 || brookDist(x, z) < 1.5) continue; ctx.plants.bush(x, z, { s: .7 + rnd() * 1.1, kind: rnd() < .06 ? 3 : 0 }); }

    { const N = [-199.6, 45], E = [-185.1, 72.4], L = Math.hypot(E[0] - N[0], E[1] - N[1]), ux = (E[0] - N[0]) / L, uz = (E[1] - N[1]) / L, rx = uz, rz = -ux, HW = .85;
      const y0 = h(N[0], N[1]) + .06, y1 = h(E[0], E[1]) + .08, deck = (s: number) => { const t = Math.min(1, Math.max(0, s / L)); return y0 + (y1 - y0) * t - 3.6 * t * (1 - t); };
      const P = (s: number, q: number, up = 0): V3 => [N[0] + ux * s + rx * q, deck(s) + up, N[1] + uz * s + rz * q];
      ctx.solid.floorFn({ x0: Math.min(N[0], E[0]) - 1.2, z0: Math.min(N[1], E[1]) - 1.2, x1: Math.max(N[0], E[0]) + 1.2, z1: Math.max(N[1], E[1]) + 1.2 }, (x, z) => { const s = (x - N[0]) * ux + (z - N[1]) * uz, q = (x - N[0]) * rx + (z - N[1]) * rz; return s > -.3 && s < L + .3 && Math.abs(q) < HW + .05 ? deck(s) : null; });
      const plank = softBox(1.78, .09, .37, .025), Mx = new THREE.Matrix4(), side = new THREE.Vector3(rx, 0, rz), fwd = new THREE.Vector3(), up = new THREE.Vector3();
      for (let s = 0, i = 0; s <= L; s += .42, i++) { fwd.set(ux, (deck(s + .2) - deck(s - .2)) / .4, uz).normalize(); up.crossVectors(fwd, side).normalize(); Mx.makeBasis(side, up, fwd).setPosition(...P(s, (rnd() - .5) * .04, -.045)); near.put(M.wood, near.uv(M.wood, plank.clone()), Mx, [0xd9a878, 0xc4915f, 0xb8855a, 0xe0b888][i % 4]); }
      const n = 10, step = L / n;
      for (let i = 0; i < n; i++) { const s = i * step, t = s + step;
        ctx.solid.box(N[0] + ux * (s + t) / 2 + rx * (HW + .08), N[1] + uz * (s + t) / 2 + rz * (HW + .08), step + .1, .16, Math.atan2(-uz, ux), deck(t) - 1, deck(s) + 1.4);
        ctx.solid.box(N[0] + ux * (s + t) / 2 - rx * (HW + .08), N[1] + uz * (s + t) / 2 - rz * (HW + .08), step + .1, .16, Math.atan2(-uz, ux), deck(t) - 1, deck(s) + 1.4);
        for (const e of [-1, 1]) { const q = e * (HW + .1);
          near.beam(M.wood, P(s, e * .7, -.16), P(t, e * .7, -.16), .12, .14, 0x7a5238);
          near.pole(M.wood, P(s, q, -.3), P(s, q, 1.02), .065, .05, 0x8a5c3a, 7);
          near.rope(M.flat, P(s, q, 1), P(t, q, 1), .09, .032, 0xc9a56c, 8);
          near.rope(M.flat, P(s, q, .52), P(t, q, .52), .05, .022, 0xb8945c, 6);
          for (const k of [1 / 3, 2 / 3]) near.beam(M.flat, P(s + step * k, q, -.06), P(s + step * k, q, 1 - .36 * k * (1 - k)), .022, .022, 0xb8945c);
          near.rope(M.flat, P(s, q, -.25), P(t, q, -.25), .1, .05, 0x8a6a44, 8);
        }
      }
      for (const s of [0, L]) for (const e of [-1, 1]) { const q = e * (HW + .16), p = P(s, q, 0), g = h(p[0], p[2]);
        near.pole(M.wood, [p[0], Math.min(g, p[1]) - 1.1, p[2]], [p[0], p[1] + 1.45, p[2]], .14, .12, 0x7a5030, 9);
        near.add(M.flat, new THREE.CylinderGeometry(.21, .22, .03, 14), [p[0], p[1] + 1.46, p[2]], [0, 0, e * .05], e > 0 ? 0xb8402c : 0x3f7a84);
        near.add(M.flat, new THREE.CylinderGeometry(.085, .13, .19, 14), [p[0], p[1] + 1.56, p[2]], [0, 0, e * .05], e > 0 ? 0xc85038 : 0x4f8a94);
        near.add(M.flat, new THREE.CylinderGeometry(.134, .134, .04, 14), [p[0], p[1] + 1.5, p[2]], [0, 0, e * .05], 0x5a3a26);
        ctx.solid.circle(p[0], p[2], .15, p[1] - 1, p[1] + 1.5);
      }
      for (const s of [-1.2, L + 1.2]) ctx.marks.circle(N[0] + ux * s, N[1] + uz * s, 1.5, 'dirt');
      for (let i = 0; i < (q1 ? 900 : 500); i++) { const x = -222 + rnd() * 60, z = 55 + rnd() * 20, slope = Math.abs(h(x, z + .6) - h(x, z - .6)) / 1.2; if (slope < .45 || roadAt(x, z).d < 6.2 || pathAt(x, z) < 1.7 || Math.hypot(x + 185.1, z - 72.4) < 3.2) continue; const q = rnd();
        if (q < .46) ctx.plants.bush(x, z, { s: 1 + rnd() * 1.4, kind: rnd() < .25 ? 3 : rnd() < .2 ? 2 : 0, y: h(x, z) - .35 }); else if (q < .58) ctx.plants.rock(x, z, { s: .5 + rnd() * .7, kind: 2, y: h(x, z) - .3 }); else if (q < .76) ctx.plants.fern(x, z, { s: .9 + rnd() * .8, kind: rnd() < .5 ? 0 : 2 }); else ctx.plants.flowers(x, z, { s: .5 + rnd() * .8, kind: [1, 3, 2, 5, 0][Math.floor(rnd() * 5)] }); }
      const rb = ctx.random(917); for (let i = 0; i < (q1 ? 1500 : 900); i++) { const x = -218 + rb() * 82, z = 38 + rb() * 26, k = rb(), a = rb(), slope = Math.hypot(h(x + .6, z) - h(x - .6, z), h(x, z + .6) - h(x, z - .6)) / 1.2, s = (x - N[0]) * ux + (z - N[1]) * uz, q = Math.abs((x - N[0]) * rx + (z - N[1]) * rz), g = h(x, z); if (slope < .5 || roadAt(x, z).d < 5.6 || (q < 2.4 && (s < 3 || g + 2 > deck(s)))) continue;
        if (k < .5) ctx.plants.bush(x, z, { s: .9 + a * 1.5, kind: a < .14 ? 3 : a < .26 ? 2 : 0, y: g - .3 }); else if (k < .78) ctx.plants.fern(x, z, { s: .9 + a * .9, kind: a < .5 ? 0 : 2 }); else if (k < .86) ctx.plants.rock(x, z, { s: .5 + a * .8, kind: 2, y: g - .3 }); else ctx.plants.flowers(x, z, { s: .6 + a * .8, kind: [1, 3, 2, 5, 0][Math.floor(a * 5)] }); }
    }
    for (let i = 0; i <= 26; i++) { const t = i / 26, x = -176 + 36 * t + (t > .5 ? 0 : -1), z = 92 + 48 * t; for (const e of [-1, 1]) { const q = 2.2 + rnd() * 3.5, px = x + e * q * .8, pz = z - e * q * .6; if (pathAt(px, pz) < 1.7) continue; ctx.plants.flowers(px, pz, { s: .6 + rnd() * 1.2, kind: [1, 3, 2, 5, 0, 1][Math.floor(rnd() * 6)] }); if (rnd() < .3) ctx.plants.bush(px + e * 2, pz - e, { s: .8 + rnd() * .8, kind: rnd() < .4 ? 3 : 0 }); if (rnd() < .2) ctx.plants.rock(px + e * 1.2, pz, { s: .5 + rnd() * .8, kind: 2 }); if (rnd() < .12) ctx.plants.tree(px + e * 7, pz - e * 5, { s: 5 + rnd() * 3 }); } }

    const curve = new THREE.CatmullRomCurve3(BROOK.map(p => new THREE.Vector3(p[0], 0, p[1]))), len = curve.getLength(), N = Math.round(len / .42);
    { const Pn: number[] = [], U: number[] = [], I: number[] = [];
      for (let i = 0; i <= N; i++) { const t = i / N, p = curve.getPointAt(t), d = curve.getTangentAt(t), wd = 1.0 + noise(i * .12, 3) * .9; for (let k = 0; k < 5; k++) { const q = k / 4 - .5, x = p.x - d.z * q * wd, z = p.z + d.x * q * wd; Pn.push(x, h(x, z) + .085, z); U.push(k / 4, t * len); } if (i) for (let k = 0; k < 4; k++) { const a = (i - 1) * 5 + k; I.push(a, a + 1, a + 5, a + 5, a + 1, a + 6); } }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(Pn, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I);
      const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: true, polygonOffset: true, polygonOffsetFactor: -2, uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {}]),
        vertexShader: `varying vec2 vU; \n${THREE.ShaderChunk.fog_pars_vertex}\n void main(){ vU = uv; vec4 mvPosition = viewMatrix * vec4( position, 1. ); gl_Position = projectionMatrix * mvPosition; \n${THREE.ShaderChunk.fog_vertex}\n }`,
        fragmentShader: `uniform sampler2D uNoise; uniform float uTime; varying vec2 vU; \n${THREE.ShaderChunk.fog_pars_fragment}\n
          void main(){ vec2 p = vec2( vU.x * .55, vU.y * .09 ); float a = texture2D( uNoise, p * vec2( 1., 2.2 ) - vec2( 0., uTime * .16 ) ).g, b = texture2D( uNoise, p * vec2( 2.1, 3.4 ) - vec2( uTime * .01, uTime * .29 ) ).r, e = min( vU.x, 1. - vU.x ) * 2.;
            vec3 col = mix( vec3( .50, .78, .78 ), vec3( .17, .47, .66 ), smoothstep( .1, .8, e ) ); col = mix( col, vec3( .72, .9, 1. ), smoothstep( .52, .72, b ) * .5 ); float foam = smoothstep( .66, .76, a ) + ( 1. - smoothstep( .14, .3, e + ( b - .5 ) * .5 ) ); col = mix( col, vec3( .97, 1., 1. ), clamp( foam, 0., 1. ) * .85 );
            gl_FragColor = vec4( col, smoothstep( 0., .2, e + ( a - .5 ) * .3 ) * .92 ); \n${THREE.ShaderChunk.fog_fragment}\n }` });
      m.uniforms.uNoise = { value: noiseMap() }; m.uniforms.uTime = ctx.uTime; const o = new THREE.Mesh(g, m); o.name = 'brook'; o.renderOrder = 1; root.add(o); }
    const stoneA = q1 ? lump(1, .2, 8, 6) : lump(1, .2, 6, 4), stoneB = q1 ? lump(2, .26, 7, 5) : lump(2, .26, 5, 4), greys = [0xd6cfc4, 0xbdb8b6, 0xe6ded0, 0xa9a5a8, 0xcdc2b4];
    const pebble = (x: number, z: number, s: number, flat = .62) => near.add(rockM, rnd() < .5 ? stoneA : stoneB, [x, h(x, z) + s * flat * .35, z], [(rnd() - .5) * .5, rnd() * 6.28, (rnd() - .5) * .5], greys[Math.floor(rnd() * 5)], [s * (.85 + rnd() * .4), s * flat, s * (.85 + rnd() * .4)]);
    for (let i = 0; i <= N; i++) { const t = i / N, p = curve.getPointAt(t), d = curve.getTangentAt(t), wd = 1.0 + noise(i * .12, 3) * .9; ctx.marks.circle(p.x, p.z, wd * .5 + .34); if (t > .62 && i % 2) continue;
      for (const e of [-1, 1]) { const q = e * (wd / 2 + .08 + rnd() * .2), x = p.x - d.z * q, z = p.z + d.x * q; if (pathAt(x, z) < 1) continue; pebble(x, z, .15 + rnd() * rnd() * .3); if (rnd() < .6) { const q2 = q + e * (.25 + rnd() * .55); pebble(p.x - d.z * q2, p.z + d.x * q2, .08 + rnd() * .15); } if (rnd() < .1) ctx.plants.fern(p.x - d.z * q * 1.6, p.z + d.x * q * 1.6, { s: .4 + rnd() * .3, kind: rnd() < .5 ? 1 : 0 }); }
      if (rnd() < .18) pebble(p.x + (rnd() - .5) * wd * .6, p.z + (rnd() - .5) * wd * .6, .1 + rnd() * .12, .5); }
    for (let i = 0; i <= N; i++) { const p = curve.getPointAt(i / N); if (pathAt(p.x, p.z) < 1.3 && i % 2 === 0) near.add(rockM, stoneA, [p.x + (rnd() - .5) * .3, h(p.x, p.z) + .05, p.z + (rnd() - .5) * .3], [0, rnd() * 6, 0], 0xd9ccb8, [.38, .13, .34]); }

    { const [x, z] = at(HF, HR); ctx.marks.circle(x, z, .5); const Pn: number[] = [], C: number[] = [], U: number[] = [], I: number[] = [], n = 26, c = new THREE.Color();
      const rings2: [number, number, number, number][] = [[0, 0x9c7c50, 1, .016], [.2, 0x8e7048, 1, .016], [.4, 0x94764a, 1, .016], [.6, 0x74643a, .97, .014], [.82, 0x5e6a2e, .72, .012], [1.05, 0x486228, 0, .01]];
      rings2.forEach(([k, col, al, lift], j) => { for (let i = 0; i < n; i++) { const a = i / n * 6.283, w = 1 + (noise(i * .9, j * .3) - .5) * .62, r = Math.cos(a) * .8 * k * w, f = Math.sin(a) * .66 * k * w, [px, pz] = at(HF + f, HR + r); Pn.push(px, h(px, pz) + lift, pz); c.set(col).multiplyScalar(.64 + noise(px * 6.3, pz * 6.3) * .5 + noise(px * 2.1 + 9, pz * 2.1) * .3); C.push(c.r, c.g, c.b, al); U.push(px / .9, pz / .9); if (j) { const b = j * n, a2 = b - n, i2 = (i + 1) % n; I.push(a2 + i, b + i, a2 + i2, a2 + i2, b + i, b + i2); } } });
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(Pn, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 4)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); if (g.attributes.normal.getY(0) < 0) { for (let i = 0; i < I.length; i += 3) [I[i + 1], I[i + 2]] = [I[i + 2], I[i + 1]]; g.setIndex(I); g.computeVertexNormals(); }
      const o = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })); o.receiveShadow = true; o.name = 'earth patch'; o.renderOrder = 1; root.add(o);
      for (let i = 0; i < 9; i++) { const a = i * .7 + .2, d = .66 + rnd() * .16, px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d, s = .07 + rnd() * .09; near.add(rockM, stoneA, [px, h(px, pz) + .008, pz], [(rnd() - .5) * .3, rnd() * 6, (rnd() - .5) * .3], greys[i % 5], [s * 1.3, s * .48, s]); near.add(turf, stoneB, [px + s * .3, h(px, pz) + .012, pz - s * .2], [0, rnd() * 6, 0], 0x6c9c38, [s * .9, s * .3, s * .7]); }
      for (let i = 0; i < 46; i++) { const a = rnd() * 6.28, d = i < 14 ? .5 + rnd() * .45 : rnd() * .65, px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d, s = i < 14 ? .03 + rnd() * .06 : .012 + rnd() * .03; near.add(rockM, stoneB, [px, h(px, pz) + s * .14 + .012, pz], [0, rnd() * 6, 0], greys[i % 5], [s * 1.35, s * .4, s]); }
      for (let i = 0; i < 22; i++) { const a = i * .29 + rnd() * .2; ctx.plants.tuft(x + Math.cos(a) * (.84 + rnd() * .3), z + Math.sin(a) * (.84 + rnd() * .3), { s: .14 + rnd() * .14 }); } }

    const fenceRun = (pts: [number, number][]) => { let prev: V3 | undefined; pts.forEach(([f, r]) => { const [x, z] = at(f, r), y = h(x, z), lean: [number, number] = [(rnd() - .5) * .1, (rnd() - .5) * .1], top: V3 = [x + lean[0], y + .78 + rnd() * .1, z + lean[1]];
      near.beam(M.wood, [x, y - .3, z], top, .15, .15, 0x6e4a34); near.add(M.wood, softBox(.19, .06, .19, .03), [top[0], top[1] + .02, top[2]], [(rnd() - .5) * .2, rnd(), 0], 0x9a6e4c);
      if (prev && pathAt((prev[0] + x) / 2, (prev[2] + z) / 2) > 1.3) { for (const [hh, wd] of [[.64, .11], [.34, .1]]) { const a: V3 = [prev[0], prev[1] - .8 + hh, prev[2]], c: V3 = [x, y + hh, z], m: V3 = [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2 - .04 - rnd() * .04, (a[2] + c[2]) / 2]; near.beam(M.wood, a, m, wd, .06, 0x7a5238); near.beam(M.wood, m, c, wd, .06, 0x7a5238); } ctx.solid.box((prev[0] + x) / 2, (prev[2] + z) / 2, Math.hypot(x - prev[0], z - prev[2]), .24, Math.atan2(-(z - prev[2]), x - prev[0]), -99, Math.max(prev[1], y + 1.1)); }
      prev = [x, y + .8, z]; }); };
    fenceRun([[5.2, -4.6], [6.4, -4.8], [7.8, -5.2], [9.4, -5.8]]); fenceRun([[10.2, .2], [10.6, 1.9], [10.8, 3.7], [10.6, 5.5], [10, 7.2]]); fenceRun([[6.4, 6.6], [4.8, 7.4], [3, 7.8]]);

    const sign = makeSign(ctx, root, FACE + .07); START.sign = sign;
    { const [x, z] = at(DS, side(214, DS)); ctx.solid.circle(x, z, .26); ctx.marks.circle(x, z, .5, 'short'); for (let i = 0; i < 10; i++) { const a = i * .66; if (i % 2) ctx.plants.tuft(x + Math.cos(a) * .42, z + Math.sin(a) * .42, { s: .2 + rnd() * .12 }); else pebble(x + Math.cos(a) * .34, z + Math.sin(a) * .34, .06 + rnd() * .09); } }

    ctx.marks.box(...at(5, .2), 4.2, 7, Math.atan2(FX, FZ), 'short');
    const free = (x: number, z: number, m: number) => pathAt(x, z) > 1.0 + m && brookDist(x, z) > .8 + m && roadAt(x, z).d > 7 && !fx.some(([a, b]) => Math.hypot(x - a, z - b) < 3 + m);
    const bare = (f: number, r: number) => f < 7 && r > -1.9 - f * .1 && r < 1.7 + f * .05;
    const band = (f: number, r: number) => { const [x, z] = at(f, r); return ((Math.floor((f + r * .42 + noise(x * .11, z * .11) * 6) / 3.1) % 4) + 4) % 4; };
    const KIND = [[1, 1, 1], [1, 2, 0], [2, 2, 0], [1, 3, 1]];
    for (let i = 0; i < (q1 ? 520 : 300); i++) { const f = 3.4 + Math.pow(rnd(), 1.35) * 62, r = (rnd() - .5) * (9 + f * 1.45), b = band(f, r); if (bare(f, r) || b === 1 && rnd() < .85) continue; const s = f < 9 ? .35 + rnd() * .35 : f < 24 ? .6 + rnd() * .8 : 1 + rnd() * 1.3, [x, z] = at(f, r); if (!free(x, z, Math.min(.6, s * .4))) continue; ctx.plants.flowers(x, z, { s, kind: KIND[b][Math.floor(rnd() * 3)], y: h(x, z) - (f < 8 ? .3 : f < 16 ? .2 : .06) }); }
    for (let i = 0; i < 240; i++) { const a = rnd() * 6.283, d = 8 + rnd() * 44, x = S.x + Math.cos(a) * d, z = S.z + Math.sin(a) * d, f = (x - CX) * FX + (z - CZ) * FZ, r = (x - CX) * RX + (z - CZ) * RZ; if (!free(x, z, .4) || f > -3 && f < 66 && Math.abs(r) < 6 + f * .75) continue; ctx.plants.flowers(x, z, { s: .5 + rnd() * 1.3, kind: [0, 1, 2, 3, 5, 1, 4][Math.floor(noise(x * .08, z * .08) * 6.99)] }); }
    for (let i = 0; i < 90; i++) { const f = 6 + rnd() * 30, r = (rnd() - .5) * (9 + f * 1.3), [x, z] = at(f, r); if (!bare(f, r) && free(x, z, .2)) ctx.plants.tuft(x, z, { s: .3 + rnd() * .35, kind: i % 3 ? 0 : 1 }); }

    { const count = q1 ? 1800 : 700, L: [V3, V3, V3, number, number, number][] = [];
      const r2 = random(8); for (let k = 0; k < 3; k++) { const x = (r2() - .5) * .7, z = (r2() - .5) * .7, y = .14 + r2() * .16, s = .046 + r2() * .024, ring = (a: number): V3 => [x + Math.cos(a) * s, y + Math.sin(a) * s * .6, z - Math.sin(a) * s * .8]; for (let i = 0; i < 5; i++) { const a = i * 1.2566 + k; L.push([[x, y + .006, z], ring(a - .44), ring(a + .44), 0xc89a30, 0xffffff, 0xffffff]); } }
      const m = new THREE.InstancedMesh(tris(L), mover(ctx, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), 'drift', '', ''), count), T = new THREE.Matrix4(), c = new THREE.Color();
      const hues = [[0xffffff, 0xffffff, 0xfff6d8], [0xffffff, 0xffd93c, 0xc9a8ff], [0xff9a3c, 0xffb046, 0xff8a34], [0xffffff, 0xc9d8ff, 0xff9ec4]]; let n = 0;
      for (let i = 0; i < 2600 && n < count; i++) { const f = 6 + Math.pow(rnd(), 1.5) * 82, r = (rnd() - .5) * (8 + f * 1.45), [x, z] = at(f, r), b = band(f, r); if (bare(f, r) || !free(x, z, .2) || b === 1 && rnd() < .9) continue; const grow = f < 14 ? 1 : 1.6;
        for (let k = 0; k < 5 && n < count; k++) { const px = x + (rnd() - .5) * 2.2 * grow, pz = z + (rnd() - .5) * 2.2 * grow; if (!free(px, pz, .1)) continue; const s = (.7 + rnd() * .7) * grow; T.makeRotationY(rnd() * 6.28).scale(new THREE.Vector3(s, s, s)).setPosition(px, h(px, pz) - .02, pz); m.setMatrixAt(n, T); m.setColorAt(n++, c.set(hues[b][Math.floor(rnd() * 3)])); } }
      m.count = n; m.name = 'flower drifts'; m.computeBoundingSphere(); root.add(m); }

    { const sway = `{ vec2 o = instanceMatrix[3].xz; float w = sin( uTime * 1.5 + o.x * 2.3 + o.y * 1.7 ) * .6 + .3; transformed.xz += vec2( .07, .04 ) * w * uWind * position.y * position.y; }`;
      const kinds = [{ g: bigFlower(0xffffff, 0xf2f4dc, 0xffc030, 9), m: 'white' }, { g: bigFlower(0xffa030, 0xff6a20, 0x8a3a14, 8), m: 'orange' }, { g: bigFlower(0xc4ccff, 0x9aa4f0, 0xffe47a, 6), m: 'blue' }];
      const spots: [number, number, number, number, number, number[]][] = [[1000, 2.3, 130, 26, .34, [0, 0, 1]], [905, 3.4, 120, 30, .3, [1, 1, 0]], [1055, 3.0, 90, 20, .42, [1, 0, 0]], [990, 1.9, 120, 10, .2, [0, 2, 0]], [800, 4.4, 130, 24, .26, [0, 0, 2]], [15, 3.0, 90, 14, .34, [0, 0, 2]], [60, 2.1, 100, 10, .16, [0, 1, 0]], [520, 3.9, 150, 20, .22, [0, 0, 2]], [430, 5.6, 160, 18, .24, [1, 1, 0]], [690, 6.2, 200, 26, .26, [0, 1, 0]], [380, 2.0, 130, 8, .14, [0, 0, 0]]];
      const lists: THREE.Matrix4[][] = [[], [], []];
      for (const [c, d, wide, count, tall, cols] of spots) for (let i = 0; i < (q1 ? count : Math.ceil(count * .6)); i++) { const f = d + (rnd() - .5) * .7, r = side(c + (rnd() - .5) * wide * 1.3, f), [x, z] = at(f, r); if (Math.hypot(f - HF, r - HR) < .75 || brookDist(x, z) < .6) continue; const k = tall * (.55 + rnd() * .75); lists[cols[Math.floor(rnd() * cols.length)]].push(new THREE.Matrix4().compose(new THREE.Vector3(x, h(x, z) - .02, z), new THREE.Quaternion().setFromEuler(new THREE.Euler((rnd() - .5) * .3, rnd() * 6.28, (rnd() - .5) * .3)), new THREE.Vector3(.2 + k * .14, k, .2 + k * .14))); }
      const bm = mover(ctx, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, emissive: 0x262620 }), 'big flower', '', sway);
      kinds.forEach((k, i) => { const m = new THREE.InstancedMesh(k.g, bm, lists[i].length); lists[i].forEach((T, j) => m.setMatrixAt(j, T)); m.name = 'big flowers ' + k.m; m.receiveShadow = true; m.computeBoundingSphere(); root.add(m); }); }

    { const count = q1 ? 300 : 130, frame = q1 ? 74 : 45, m = new THREE.InstancedMesh(plumeGrass(5, q1 ? 12 : 7, q1 ? 4 : 2), mover(ctx, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, emissive: 0x0e1404 }), 'plume', '', `
        { vec2 o = instanceMatrix[3].xz; float w = sin( uTime * 1.6 + o.x * .35 + o.y * .24 ) * .6 + sin( uTime * 3.3 + o.x * 1.3 ) * .25 + .3; transformed.xz += vec2( .09, .05 ) * w * uWind * position.y * position.y * 1.6; }`), count + frame), T = new THREE.Matrix4(), q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0);
      let n = 0; const stand = (x: number, z: number, k: number, tall = 1) => m.setMatrixAt(n++, T.compose(new THREE.Vector3(x, h(x, z) - .03, z), q.setFromAxisAngle(Y, rnd() * 6.28), new THREE.Vector3(k, k * tall, k)));
      const spots: [number, number, number, number, number][] = [[1055, 2.1, 70, 9, .72], [975, 2.7, 90, 7, .55], [1095, 3, 60, 4, .9], [20, 2.7, 80, 6, .44], [-20, 3.6, 80, 5, .7], [470, 3.3, 120, 10, .5], [590, 4.2, 120, 7, .46], [330, 2.2, 160, 5, .2], [800, 3.0, 90, 6, .36]];
      for (const [c, d, wide, num, k] of spots) for (let i = 0; i < (q1 ? num : Math.ceil(num * .7)) && n < frame; i++) { const f = d + (rnd() - .5) * .6, r = side(c + (rnd() - .5) * wide, f), [x, z] = at(f, r); if (Math.hypot(f - HF, r - HR) < .7 || brookDist(x, z) < .55) continue; stand(x, z, k * (.8 + rnd() * .4)); }
      const most = n + count; for (let i = 0; i < 4000 && n < most; i++) {
        const f = 3.5 + Math.pow(rnd(), 1.6) * 34, r = (rnd() < .5 ? 1 : -1) * (.8 + Math.pow(rnd(), .8) * (3 + f * .75)), [x, z] = at(f, r);
        if (bare(f, r) || !free(x, z, .1) || noise(x * .5, z * .5) < .38) continue;
        stand(x, z, (f < 8 ? .34 : .55) + rnd() * .35, .8 + rnd() * .35);
      }
      m.count = n; m.receiveShadow = true; m.name = 'pale grass'; m.computeBoundingSphere(); root.add(m); }

    { const L: [V3, V3, V3, number, number, number][] = [];
      for (const e of [-1, 1]) L.push([[0, 0, .02], [e * .085, 0, .075], [e * .1, 0, .005], 0xbbbbbb, 0xffffff, 0xffffff], [[0, 0, .02], [e * .1, 0, .005], [0, 0, -.02], 0xbbbbbb, 0xffffff, 0xbbbbbb], [[0, 0, -.015], [e * .072, 0, -.02], [e * .045, 0, -.075], 0xbbbbbb, 0xffffff, 0xeeeeee]);
      const m = new THREE.InstancedMesh(tris(L), mover(ctx, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }), 'flutter', '', `
        { float ph = instanceMatrix[3].x * 7.3 + instanceMatrix[3].z * 3.1; float a = sin( uTime * 15. + ph ) * 1.0 + .25; transformed.y += abs( transformed.x ) * sin( a ); transformed.x *= cos( a );
          float t = uTime * .45 + ph; float ya = sin( t * .7 ) * 2.5; transformed.xz = mat2( cos( ya ), -sin( ya ), sin( ya ), cos( ya ) ) * transformed.xz;
          transformed += vec3( sin( t ) * 1.3 + sin( t * 2.3 ) * .4, sin( t * 1.9 ) * .28 + sin( uTime * 7. + ph ) * .04, cos( t * .8 ) * 1.2 ); }`, false), 18), T = new THREE.Matrix4(), c = new THREE.Color(), hues = [0xffd23f, 0xffffff, 0xff8a3d, 0x8fc4ff, 0xff9ec4];
      for (let i = 0; i < 18; i++) { const f = i < 6 ? 5 + rnd() * 6 : 9 + rnd() * 20, r = (rnd() - .4) * (4 + f * .8), [x, z] = at(f, r), s = .9 + rnd() * .5; m.setMatrixAt(i, T.makeScale(s, s, s).setPosition(x, h(x, z) + .6 + rnd() * 1.0, z)); m.setColorAt(i, c.set(hues[i % 5])); }
      m.name = 'butterflies'; m.computeBoundingSphere(); m.boundingSphere!.radius += 3; root.add(m); }

    { const L: [V3, V3, V3, number, number, number][] = [];
      for (let k = 0; k < 7; k++) { const a = k / 7 * 6.283, x = Math.cos(a), y = Math.sin(a); L.push([[0, -.012, 0], [x * .03 - y * .004, .012 + y * .022, x * .004], [x * .03 + y * .004, .012 + y * .022, -x * .004], 0xfff6da, 0xffffff, 0xffffff]); }
      L.push([[-.003, -.012, 0], [.003, -.012, 0], [0, -.045, 0], 0xb59a6a, 0xb59a6a, 0x8a7048]);
      const count = q1 ? 220 : 110, m = new THREE.InstancedMesh(tris(L), mover(ctx, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, color: 0xffffff }), 'seeds', '', `
        { vec3 o = instanceMatrix[3].xyz; float ph = o.x * 1.7 + o.z * 2.3; float run = mod( uTime * ( .45 + .2 * sin( ph ) ) * uWind + ph * 3., 26. ); float fade = smoothstep( 0., 2., run ) * ( 1. - smoothstep( 23., 26., run ) );
          transformed *= fade; transformed += vec3( .86, 0., .5 ) * ( run - 13. ) + vec3( sin( uTime * .9 + ph ) * .4, sin( uTime * .6 + ph * 2. ) * .35 + run * .018, cos( uTime * .7 + ph ) * .4 ); }`, false), count), T = new THREE.Matrix4();
      for (let i = 0; i < count; i++) { const f = 9 + Math.pow(rnd(), 1.4) * 24, r = (rnd() - .5) * (8 + f), [x, z] = at(f, r), s = .7 + rnd() * .7; m.setMatrixAt(i, T.makeRotationY(rnd() * 6.28).scale(new THREE.Vector3(s, s, s)).setPosition(x, h(x, z) + .4 + rnd() * 3.4, z)); }
      m.name = 'seeds'; m.computeBoundingSphere(); m.boundingSphere!.radius += 16; root.add(m); }

    const birdM = paintMat({ glow: 0x1a3a70, glowPower: .25 }), tweety = bird(root, birdM), [bx, by, bz] = scr(985, 272, 8);

    far.finish(false); for (const o of near.finish()) o.name = 'meadow';
    let bt = 0;
    return {
      near: [root],
      update(t, dt) {
        for (const m of mills) m.g.rotation.z += dt * m.speed;
        const lift = Math.sin(t * .45) * .55; sky.position.y = skyY + lift; bob.value = lift; sky.rotation.y = FACE + Math.sin(t * .11) * .04;
        sign.swing(t);
        bt += dt; const a = bt * .7 + 1.2, px = bx + Math.cos(a) * .9, pz = bz + Math.sin(a) * .7; tweety.root.position.set(px, by + Math.sin(bt * 1.9) * .2, pz); tweety.root.rotation.y = Math.atan2(-Math.sin(a) * .9, Math.cos(a) * .7); const beat = Math.sin(t * 17) * .8; tweety.wings[0].rotation.z = -beat; tweety.wings[1].rotation.z = beat;
        sign.boards.forEach((b, i) => { b.mesh.rotation.z = b.tilt + Math.sin(t * 1.3 + i * 2.1) * .006 * ctx.uWind.value; });
        sign.halo.quaternion.copy(ctx.camera.quaternion).premultiply(sign.lamp.getWorldQuaternion(Q).invert()); sign.halo.scale.setScalar(1 + Math.sin(t * 5) * .09); sign.wings.forEach((w, i) => { w.rotation.y = (i ? -1 : 1) * (.5 + Math.sin(t * 19) * .5); });
      },
    };
  },
};
const Q = new THREE.Quaternion();

export default place;
