import * as THREE from 'three';
import { toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { V3 } from '../core/ctx';
import { noise, smooth } from '../core/terrain';
import { paintMat } from './build';
import { paint, rgb, blotches } from './paint';

export type RockKind = 'grey' | 'red' | 'warm';
export const ROCK_METRES = 22;

const triple = (hex: number) => `${hex >> 16},${hex >> 8 & 255},${hex & 255}`;

export const rockPaint = (kind: RockKind) => paint('great rock ' + kind, 1024, 1024, (g, w, h, rnd) => {
  const [base, dark, light] = kind === 'grey' ? [0x7d7e84, 0x3a3a46, 0xa9aab0] : kind === 'red' ? [0x8e5c46, 0x4a2822, 0xbe8a66] : [0xaaa396, 0x5a504c, 0xdcd6c8];
  g.fillStyle = rgb(base); g.fillRect(0, 0, w, h);
  blotches(g, w, h, rnd, 70, 60, 230, .2, triple(dark), triple(light));
  g.lineCap = 'round'; g.lineJoin = 'round';
  const wrap = (x: number, y: number, rx: number, ry: number, draw: (x: number, y: number) => void) => { for (const ox of [-w, 0, w]) for (const oy of [-h, 0, h]) if (x + ox > -rx && x + ox < w + rx && y + oy > -ry && y + oy < h + ry) draw(x + ox, y + oy); };
  const n = kind === 'red' ? 900 : 900;
  for (let i = 0; i < n; i++) { const x = rnd() * w, y = rnd() * h, l = kind !== 'warm' ? 14 + rnd() * (kind === 'red' ? 62 : 46) : 30 + rnd() * 120, d = rnd() < .55, a = kind !== 'warm' ? .05 + rnd() * .1 : .07 + rnd() * .15, lw = (kind !== 'warm' ? 5 : 3) + rnd() * 8, bend = (rnd() - .5) * 14; g.strokeStyle = rgb(d ? dark : light, .9 + rnd() * .2, a); g.lineWidth = lw; wrap(x, y, 30, 260, (X, Y) => { g.beginPath(); g.moveTo(X, Y); g.quadraticCurveTo(X + bend, Y + l * .5, X + bend * .4, Y + l); g.stroke(); }); }
  const lines = kind === 'red' ? 6 : 5;
  for (let i = 0; i < lines; i++) {
    const y0 = (i + .25 + rnd() * .5) * h / lines, q = rnd() * 6.28, q2 = rnd() * 6.28, f = 1 + Math.floor(rnd() * 3), gap = rnd() * 6.28;
    const at = (x: number) => y0 + Math.sin(x / w * 6.283 * f + q) * 17 + Math.sin(x / w * 6.283 * 7 + q2) * 6 + Math.sin(x / w * 6.283 * 17 + q) * 2.5;
    const line = (off: number, col: string, lw: number, keep: number) => { g.strokeStyle = col; g.lineWidth = lw; for (const oy of [-h, 0, h]) { g.beginPath(); let pen = false; for (let x = 0; x <= w; x += 16) { const on = Math.sin(x / w * 6.283 * 2 + gap) > keep; if (on) { pen ? g.lineTo(x, at(x) + off + oy) : g.moveTo(x, at(x) + off + oy); } pen = on; } g.stroke(); } };
    const k = kind === 'red' ? .85 : 1;
    line(-14, rgb(dark, .9, .18 * k), 24, -.8);
    line(0, rgb(dark, .7, .66 * k), 7, kind === 'red' ? -.55 : -.82);
    line(11, rgb(light, 1.08, .55 * k), 8, -.55);
  }
  const cracks = kind === 'red' ? 26 : 22;
  for (let i = 0; i < cracks; i++) {
    const x = (i + rnd()) / cracks * w, y = rnd() * h, pts: number[][] = [[0, 0]]; let X = 0, Y = 0; const long = kind === 'red' ? 3 + rnd() * 5 : i % 3 ? 3 + rnd() * 4 : 9 + rnd() * 9;
    for (let k = 0; k < long; k++) { X += (rnd() - .5) * 24; Y += 20 + rnd() * 24; pts.push([X, Y]); }
    const lw = 2.5 + rnd() * (kind === 'red' ? 5 : 4);
    wrap(x, y, 120, 700, (ox, oy) => { for (const [dx, col, k] of [[lw + 1, rgb(light, 1.08, .34), .8], [0, rgb(dark, .7, .55), 1]] as [number, string, number][]) { g.strokeStyle = col; for (let p = 1; p < pts.length; p++) { g.lineWidth = lw * k * (1.1 - p / pts.length * .8); g.beginPath(); g.moveTo(ox + pts[p - 1][0] + dx, oy + pts[p - 1][1]); g.lineTo(ox + pts[p][0] + dx, oy + pts[p][1]); g.stroke(); } } });
  }
  for (let i = 0; i < (kind === 'red' ? 260 : 90); i++) { const x = rnd() * w, y = rnd() * h, r = 12 + rnd() * (kind === 'red' ? 44 : 30), q = rnd() * .9 - .45, pts = [0, 1, 2, 3, 4].map(k => { const a = k / 5 * 6.283 + q, m = r * (.6 + rnd() * .7); return [Math.cos(a) * m * .8, Math.sin(a) * m]; }); wrap(x, y, 60, 60, (ox, oy) => { const f = g.createLinearGradient(ox, oy - r, ox, oy + r); f.addColorStop(0, rgb(light, 1.05, .3)); f.addColorStop(.55, rgb(base, 1, 0)); f.addColorStop(1, rgb(dark, .8, .3)); g.fillStyle = f; g.beginPath(); pts.forEach((p, k) => k ? g.lineTo(ox + p[0], oy + p[1]) : g.moveTo(ox + p[0], oy + p[1])); g.fill(); }); }
  for (let i = 0; i < (kind !== 'warm' ? 7000 : 2600); i++) { const f = kind !== 'warm'; g.fillStyle = rnd() < .5 ? rgb(dark, .8, .07 + rnd() * (f ? .2 : .13)) : rgb(light, 1.1, .07 + rnd() * (f ? .2 : .12)); g.beginPath(); g.ellipse(rnd() * w, rnd() * h, 1.2 + rnd() * (f ? 2.4 : 3), f ? 1.4 + rnd() * 4 : 3 + rnd() * 7, 0, 0, 7); g.fill(); }
}, { metres: ROCK_METRES });

function grain(m: THREE.Material) {
  m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
    { float avg = texture2D( map, vMapUv, 12. ).g; diffuseColor.rgb *= mix( 1., clamp( texture2D( map, vMapUv * 5.3 + .37 ).g / avg, .6, 1.4 ), .3 ); }`)
    .replace('#include <fog_fragment>', THREE.ShaderChunk.fog_fragment.replace('fogColor, fogA )', 'fogColor, fogA * .55 )')); };
  m.customProgramCacheKey = () => 'rock grain'; return m;
}
export const rockMat = (kind: RockKind = 'grey') => grain(paintMat({ map: rockPaint(kind) }));

const mottle = () => paint('rock cover', 256, 256, (g, w, h, rnd) => {
  g.fillStyle = '#e6e6e6'; g.fillRect(0, 0, w, h); blotches(g, w, h, rnd, 40, 10, 50, .2); g.lineCap = 'round';
  for (let i = 0; i < 800; i++) { const x = rnd() * w, y = rnd() * h, l = 4 + rnd() * 10, a = -1.57 + (rnd() - .5) * 1.6; g.strokeStyle = rnd() < .5 ? `rgba(80,90,100,${.1 + rnd() * .22})` : `rgba(255,255,255,${.3 + rnd() * .5})`; g.lineWidth = 1.5 + rnd() * 2; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
}, { metres: 5 });
export const coverMat = () => paintMat({ map: mottle() });
export const snowMat = () => paintMat();

export interface Crag {
  x: number; z: number;
  w: number; d: number; top: number; y0?: number;
  turn?: number;
  lean?: [number, number];
  taper?: number;
  ledges?: number[]; step?: number;
  crown?: 'round' | 'flat' | 'crag'; rise?: number;
  chamfer?: number; rough?: number; facet?: number;
  grooves?: number;
  seed: number;
  tint?: [number, number, number];
  stain?: { y: number; tint: [number, number, number] };
  closed?: boolean;
}
export interface Block {
  g: THREE.BufferGeometry;
  rim: V3[];
  lip(t: number, back?: number): V3;
  shelf(i: number, t: number): V3;
  shelves: number;
  o: Crag; F: [number, number]; R: [number, number]; cx: number; cz: number;
}

export function crag(o: Crag): Block {
  const { x, z, w: W, d: D, top, seed } = o, y0 = o.y0 ?? -3, H = top - y0, turn = o.turn ?? 0, rough = o.rough ?? 1, taper = o.taper ?? .08, lean = o.lean ?? [0, 0], step = o.step ?? 1.1, crown = o.crown ?? 'round';
  const F: [number, number] = [Math.sin(turn), Math.cos(turn)], R: [number, number] = [Math.cos(turn), -Math.sin(turn)];
  let k = 0; const rnd = () => (noise(seed * 13.7 + (k += 7.31), seed * 3.1 + k * .37) * 7.13) % 1;
  const ch = Math.min(o.chamfer ?? Math.min(1.5, W * .1), W * .22, D * .3);
  const P: [number, number, number][] = [[-W / 2 + .3, -D, 0], [-W / 2 - rnd() * ch * .8, -D * (.4 + rnd() * .2), .25], [-W / 2, -ch * (1.1 + rnd() * .7), .8], [-W / 2 + ch * (.8 + rnd() * .5), -rnd() * .5, 1]];
  const inner = W - ch * 2, n = Math.max(1, Math.round(inner / (o.facet ?? 6))), cuts = new Set<number>(), grooved: boolean[] = [];
  for (let i = 0, want = Math.min(o.grooves ?? 1, n - 1); i < want; i++) cuts.add(1 + Math.floor((i + rnd()) / want * (n - 1)));
  for (let i = 1; i < n; i++) {
    const u = -W / 2 + ch + inner * (i + (rnd() - .5) * .5) / n, b = (rnd() - .35) * Math.min(2.4, D * .2) * rough;
    if (cuts.has(i)) { const gw = .35 + rnd() * .35, gd = .9 + rnd() * .9; P.push([u - gw, b, 1]); grooved[P.length] = true; P.push([u, b - Math.min(gd, D * .25), 1], [u + gw, b - rnd() * .7, 1]); } else P.push([u, b, 1]);
  }
  P.push([W / 2 - ch * (.8 + rnd() * .5), -rnd() * .5, 1], [W / 2, -ch * (1.1 + rnd() * .7), .8], [W / 2 + rnd() * ch * .8, -D * (.4 + rnd() * .2), .25], [W / 2 - .3, -D, 0]);
  if (o.closed) P.push([rnd() * W * .2 - W * .1, -D - rnd() * D * .15, 0], [...P[0]] as [number, number, number]);
  const N = P.length, arc = [0]; for (let i = 1; i < N; i++) arc.push(arc[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
  const worldOf = (u: number, wf: number): [number, number] => [x + R[0] * u + F[0] * wf, z + R[1] * u + F[1] * wf];
  const rise = Math.min(o.rise ?? (crown === 'flat' ? .5 : Math.min(W * .22, H * .2)), H * .4), shoulder = top - rise;
  const ledges = (o.ledges ?? []).filter(y => y > y0 + 2.5 && y < shoulder - 2);
  interface Level { y: number; inset: number; tone: number; ledge: number; wave: number; jit: number }
  const L: Level[] = [{ y: y0, inset: -.6, tone: .8, ledge: -1, wave: 0, jit: .5 }], shelfAt: number[] = [];
  let inset = 0, prev = y0;
  ledges.forEach((y, li) => {
    const st = rnd() < .18 ? .15 : step * (.35 + rnd() * 1.3);
    if (y - prev > 7) L.push({ y: (prev + y) / 2 + (rnd() - .5) * 2, inset: inset - .25 * rnd() + .1, tone: .96, ledge: -1, wave: .6, jit: 1.2 });
    L.push({ y: y - .75, inset, tone: 1.02, ledge: li, wave: 1, jit: .7 });
    L.push({ y, inset: inset + .3, tone: 1.3, ledge: li, wave: 1, jit: .7 });
    inset += st; shelfAt.push(inset - st * .55);
    L.push({ y: y + .12, inset, tone: 1.14, ledge: li, wave: 1, jit: .7 });
    L.push({ y: y + 1.1, inset: inset - .06, tone: .84, ledge: li, wave: 1, jit: .7 });
    prev = y + 1.1;
  });
  if (shoulder - prev > 7) L.push({ y: (prev + shoulder) / 2 + (rnd() - .5) * 2, inset: inset - .2 * rnd() + .1, tone: .97, ledge: -1, wave: .5, jit: 1.2 });
  L.push({ y: shoulder, inset, tone: 1.06, ledge: -1, wave: 0, jit: 1 });
  const crownFrom = L.length - 1;
  if (crown === 'flat') L.push({ y: top - .06, inset: inset + rise * .7, tone: 1.3, ledge: -1, wave: 0, jit: .5 });
  else if (crown === 'round') for (const t of [.45, .78, 1]) L.push({ y: shoulder + rise * Math.sin(t * Math.PI / 2), inset: inset + rise * .9 * (1 - Math.cos(t * Math.PI / 2)), tone: 1.1 + t * .14, ledge: -1, wave: 0, jit: 1 });
  else L.push({ y: shoulder + rise * .55, inset: inset + rise * .45, tone: 1.16, ledge: -1, wave: 0, jit: 1.5 });
  const at = (i: number, l: Level): V3 => {
    let [u, wf, front] = P[i]; const [wx, wz] = worldOf(u, wf), hh = Math.max(0, l.y - y0) / H;
    if (l.inset > 0) u -= Math.sign(u) * Math.min(Math.abs(u) * .5, l.inset * .28 * smooth(W * .15, W * .5, Math.abs(u)));
    if (front > 0) wf = Math.max(-D * .8, wf - l.inset * front);
    u *= 1 - taper * hh;
    const jx = (noise(i * 1.71 + seed * 3, l.y * .12 + seed) - .5) * 1.5 * rough * l.jit, jz = (noise(i * 1.13 + seed * 7 + 9, l.y * .1) - .5) * 2.1 * rough * l.jit;
    u += jx * (P[i][2] > 0 ? 1 : .3) + lean[0] * hh; if (front > 0) wf += jz * front; wf -= lean[1] * hh;
    let y = l.y + (noise(wx * .075 + wz * .06, l.ledge * 3.1 + 5) - .5) * 2.6 * l.wave;
    if (l.y >= shoulder - .01) y += (noise(i * .9 + seed * 11, l.y * .3) - .5) * (crown === 'crag' ? rise * 1.3 : crown === 'round' ? rise * .5 : .25);
    const [px, pz] = worldOf(u, wf); return [px, y, pz];
  };
  const rings = L.map(l => P.map((_, i) => at(i, l)));
  const pos: number[] = [], uv: number[] = [], tone: number[] = [], tint = o.tint ?? [1, 1, 1], u0 = rnd();
  const tri = (a: V3, b: V3, c: V3, ua: number, ub: number, uc: number, ta: number, tb: number, tc: number) => { pos.push(...a, ...b, ...c); uv.push(ua / ROCK_METRES + u0, a[1] / ROCK_METRES, ub / ROCK_METRES + u0, b[1] / ROCK_METRES, uc / ROCK_METRES + u0, c[1] / ROCK_METRES); tone.push(ta, tb, tc); };
  const flute = (i: number) => (grooved[i] ? .66 : 1) * (.9 + noise(i * 2.3 + seed, seed * 5) * .2);
  for (let j = 0; j + 1 < L.length; j++) for (let i = 0; i + 1 < N; i++) {
    const a = rings[j][i], b = rings[j][i + 1], c = rings[j + 1][i + 1], d = rings[j + 1][i], t0 = L[j].tone, t1 = L[j + 1].tone, f0 = flute(i), f1 = flute(i + 1), edge = i === 2 ? 1.18 : i === N - (o.closed ? 6 : 4) ? 1.08 : i < 2 ? .9 : 1;
    const zig = (i + j) % 2;
    if (zig) { tri(a, b, c, arc[i], arc[i + 1], arc[i + 1], t0 * f0 * edge, t0 * f1 * edge, t1 * f1 * edge); tri(a, c, d, arc[i], arc[i + 1], arc[i], t0 * f0 * edge, t1 * f1 * edge, t1 * f0 * edge); }
    else { tri(a, b, d, arc[i], arc[i + 1], arc[i], t0 * f0 * edge, t0 * f1 * edge, t1 * f0 * edge); tri(b, c, d, arc[i + 1], arc[i + 1], arc[i], t0 * f1 * edge, t1 * f1 * edge, t1 * f0 * edge); }
  }
  const last = rings[rings.length - 1], mid = last.reduce((s, p) => [s[0] + p[0] / N, s[1] + p[1] / N, s[2] + p[2] / N], [0, 0, 0]);
  const apex: V3 = [mid[0], (crown === 'flat' ? top : crown === 'crag' ? top + rise * .25 : mid[1] + rise * .12), mid[2]];
  for (let i = 0; i < N; i++) { const a = last[i], b = last[(i + 1) % N]; tri(a, b, apex, arc[i], arc[(i + 1) % N], arc[i] + 2, 1.2, 1.2, 1.24); }
  let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g = toCreasedNormals(g, .34);
  const nn = g.attributes.normal, C = new Float32Array(pos.length);
  for (let i = 0; i < pos.length / 3; i++) {
    const px = pos[i * 3], py = pos[i * 3 + 1], pz = pos[i * 3 + 2], ny = nn.getY(i);
    const ao = .6 + .4 * smooth(y0 + 1, y0 + Math.min(17, H * .6), py), slow = .86 + noise(px * .085 + py * .05 + seed, pz * .085 - py * .07) * .3, q = tone[i] * ao * slow * (ny > .55 ? 1.16 : ny < -.3 ? .72 : 1);
    let c = tint; const s = o.stain; if (s) { const m = smooth(s.y + 7, s.y - 5, py + (noise(px * .13, pz * .13 + py * .1) - .5) * 9); c = [tint[0] + (s.tint[0] - tint[0]) * m, tint[1] + (s.tint[1] - tint[1]) * m, tint[2] + (s.tint[2] - tint[2]) * m]; }
    C[i * 3] = c[0] * q; C[i * 3 + 1] = c[1] * q; C[i * 3 + 2] = c[2] * q;
  }
  g.setAttribute('color', new THREE.BufferAttribute(C, 3));
  const rim = rings[crownFrom];
  const along = (ring: V3[], t: number): V3 => { const i0 = 2, i1 = N - (o.closed ? 5 : 3), f = i0 + Math.max(0, Math.min(.999, t)) * (i1 - i0), i = Math.floor(f), q = f - i, a = ring[i], b = ring[i + 1]; return [a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q, a[2] + (b[2] - a[2]) * q]; };
  const lip = (t: number, back = 0): V3 => { const a = along(rim, t), b = back * .85; return [a[0] + (apex[0] - a[0]) * b, a[1] + (apex[1] - a[1]) * Math.min(1, b ** (crown === 'round' ? .32 : .5)), a[2] + (apex[2] - a[2]) * b]; };
  const shelf = (li: number, t: number): V3 => { const j = L.findIndex(l => l.ledge === li && l.tone === 1.3), a = along(rings[j], t), b = along(rings[j + 1], t); return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2]; };
  return { g, rim, lip, shelf, shelves: ledges.length, o, F, R, cx: x - F[0] * D / 2, cz: z - F[1] * D / 2 };
}

const cover = (pos: number[], colour: number[], m = 5) => {
  const g = new THREE.BufferGeometry(), uv = new Float32Array(pos.length / 3 * 2); for (let i = 0; i < pos.length / 3; i++) { uv[i * 2] = pos[i * 3] / m; uv[i * 2 + 1] = (pos[i * 3 + 2] + pos[i * 3 + 1]) / m; }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(colour, 3)); g.computeVertexNormals(); return g;
};
function ragged(k: Block, piece = 1.4) {
  const out: { p: V3; n: [number, number] }[] = [];
  for (let i = 0; i + 1 < k.rim.length; i++) { const a = k.rim[i], b = k.rim[i + 1], m = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[2] - a[2]) / piece)); for (let q = 0; q < m || (i + 2 === k.rim.length && q === m); q++) { const t = q / m, p: V3 = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t], dx = p[0] - k.cx, dz = p[2] - k.cz, l = Math.hypot(dx, dz) || 1; out.push({ p, n: [dx / l, dz / l] }); } }
  return out;
}

export interface CoverOpt {  piece?: number; seed: number;  hang?: number;  grow?: number; colour?: number; edge?: number; thick?: number }
export function grassCap(k: Block, o: CoverOpt) {
  const hang = o.hang ?? 1, grow = o.grow ?? .4, thick = o.thick ?? .35, top = new THREE.Color(o.colour ?? 0x7a9c3e), low = new THREE.Color(o.edge ?? 0x4c702c), c = new THREE.Color(), P: number[] = [], C: number[] = [], r = ragged(k, o.piece);
  const put = (p: V3, col: THREE.Color, s = 1) => { P.push(...p); const v = (.82 + noise(p[0] * .5 + o.seed, p[2] * .5 + p[1]) * .36) * s; C.push(col.r * v, col.g * v, col.b * v); };
  const ring = r.map(({ p, n }, i) => { const q = noise(i * .83 + o.seed * 3, o.seed), drip = hang * (.1 + q * q * q * 2.6), g = grow * (.6 + noise(i * .5, o.seed * 2.7) * .9); return { hem: [p[0] + n[0] * g * .75, p[1] - drip, p[2] + n[1] * g * .75] as V3, out: [p[0] + n[0] * g, p[1] + .06, p[2] + n[1] * g] as V3, up: [p[0] + n[0] * g * .5, p[1] + thick, p[2] + n[1] * g * .5] as V3, in: [p[0] + (k.cx - p[0]) * .3, p[1] + thick * 1.25 + (noise(i * .7, o.seed * 9) - .5) * .5, p[2] + (k.cz - p[2]) * .3] as V3 }; });
  const apex = k.lip(.5, 1); const mid: V3 = [apex[0], apex[1] + thick + .15, apex[2]];
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length];
    const quad = (p: V3, q: V3, s: V3, t: V3, c0: THREE.Color, c1: THREE.Color, k0 = 1, k1 = 1) => { put(p, c0, k0); put(q, c0, k0); put(s, c1, k1); put(p, c0, k0); put(s, c1, k1); put(t, c1, k1); };
    quad(a.hem, b.hem, b.out, a.out, low, c.copy(low).lerp(top, .55), .9); quad(a.out, b.out, b.up, a.up, c, top, 1, 1.15); quad(a.up, b.up, b.in, a.in, top, top, 1.1, 1.05); put(a.in, top); put(b.in, top); put(mid, top, 1.08);
  }
  return cover(P, C);
}

export interface SnowOpt { piece?: number; seed: number;  rise?: number; hang?: number; rock?: number;  soft?: number }
export function snowCrag(k: Block, o: SnowOpt) {
  const rise = o.rise ?? 5, hang = o.hang ?? 1.6, r = ragged(k, o.piece ?? 2.6), n = r.length, seed = o.seed, P: number[] = [], C: number[] = [];
  const lit = new THREE.Color(0xf1efec), shade = new THREE.Color(0xb3b9c8), stone = new THREE.Color(o.rock ?? 0x6c6d74);
  const at = .25 + noise(seed * 5, 1) * .5, to = at > .5 ? at - .42 : at + .42, second = .5 + noise(seed * 2, 7) * .35;
  const crest = (t: number) => .46 + .54 * Math.max(Math.exp(-((t - at) ** 2) / .07), second * Math.exp(-((t - to) ** 2) / .04)) + (noise(t * 9 + seed, seed * 3) - .5) * .5 + (noise(t * 23 + seed, seed * 5) - .5) * .3;
  const rows = r.map(({ p, n: nn }, i) => {
    const t = i / (n - 1), tong = noise(i * 1.1 + seed * 3, seed), drip = hang * (-.2 + tong * tong * 2.3), H = rise * crest(t), j = (s: number) => (noise(i * 1.3 + seed, s) - .5);
    const to_ = (f: number, up: number): V3 => [p[0] + (k.cx - p[0]) * f + j(f * 7) * .9 + nn[0] * .2, p[1] + up, p[2] + (k.cz - p[2]) * f + j(f * 11 + 3) * .9 + nn[1] * .2];
    return [[p[0] + nn[0] * .8, p[1] - drip, p[2] + nn[1] * .8] as V3, to_(-.05, .35 + j(1) * .4), to_(.04, H * (.5 + j(5) * .2)), to_(.17 + j(9) * .1, H * (.86 + j(13) * .6)), to_(.45, H * (1 + j(17) * .8)), to_(.76, H * (.66 + j(19) * .7))];
  });
  const apex = k.lip(.5, 1), mid: V3 = [apex[0], apex[1] + rise * .5, apex[2]];
  const col: THREE.Color[][] = rows.map((row, i) => row.map((_, j) => { const bare = j >= 1 && j <= 3 && noise(i * .55 + seed * 7, j * .8) > .62 ? .75 : 0; return lit.clone().lerp(stone, bare); }));
  const face = (p: V3, q: V3, s: V3, a: THREE.Color, b: THREE.Color, c: THREE.Color) => { P.push(...p, ...q, ...s); C.push(a.r, a.g, a.b, b.r, b.g, b.b, c.r, c.g, c.b); };
  for (let i = 0; i + 1 < n; i++) {
    const A = rows[i], B = rows[i + 1], ca = col[i], cb = col[i + 1];
    for (let j = 0; j < 5; j++) { face(A[j], B[j], B[j + 1], ca[j], cb[j], cb[j + 1]); face(A[j], B[j + 1], A[j + 1], ca[j], cb[j + 1], ca[j + 1]); }
    face(A[5], B[5], mid, ca[5], cb[5], lit);
  }
  face(rows[n - 1][5], rows[0][5], mid, lit, lit, lit);
  let g = cover(P, C, 26); g = toCreasedNormals(g, o.soft ?? .62);
  const sun = new THREE.Vector3(.54, .6, .59).normalize(), nm = g.attributes.normal, cl = g.attributes.color, v = new THREE.Vector3(), c = new THREE.Color(), pos = g.attributes.position;
  for (let i = 0; i < nm.count; i++) { v.fromBufferAttribute(nm, i); c.copy(shade).lerp(lit, smooth(.25, .78, v.dot(sun))); const q = .93 + noise(pos.getX(i) * .3 + seed, pos.getZ(i) * .3 + pos.getY(i) * .3) * .14; const steep = smooth(.40, .16, nm.getY(i) + (noise(pos.getX(i) * .16 + seed * 3, pos.getY(i) * .22 + pos.getZ(i) * .16) - .5) * .8) * .85; cl.setXYZ(i, (cl.getX(i) / lit.r * c.r * (1 - steep) + stone.r * steep) * q, (cl.getY(i) / lit.g * c.g * (1 - steep) + stone.g * steep) * q, (cl.getZ(i) / lit.b * c.b * (1 - steep) + stone.b * steep) * q); }
  return g;
}

export function boulder(x: number, y: number, z: number, w: number, h: number, seed: number, tint: [number, number, number] = [1, 1, 1], turn = 0) {
  return crag({ x: x + Math.sin(turn) * w * .42, z: z + Math.cos(turn) * w * .42, w, d: w * .85, y0: y - h * .25, top: y + h, turn, seed, tint, crown: 'round', rise: h * .5, chamfer: w * .2, facet: w * .45, rough: Math.min(1, w * .14), taper: .22, closed: true });
}
