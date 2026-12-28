import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Ctx, PlantOpt, Plants, V3 } from '../core/ctx';
import { random } from '../core/terrain';
import { blotches, rgb } from './paint';

type G2 = CanvasRenderingContext2D;
type Rnd = () => number;
const v = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const TAU = Math.PI * 2, UP = v(0, 1, 0);

export function cutout(w: number, h: number, draw: (g: G2, rnd: Rnd) => void, seed = 5) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true })!; draw(g, random(seed));
  const p = g.getImageData(0, 0, w, h).data; let r = 0, gg = 0, b = 0, n = 0; for (let i = 0; i < p.length; i += 4) if (p[i + 3] > 200 && (i / 4) % w < w * .8) { r += p[i]; gg += p[i + 1]; b += p[i + 2]; n++; } r /= n || 1; gg /= n || 1; b /= n || 1;
  let cur = new Uint8Array(w * h * 4), cov = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4, o = ((h - 1 - y) * w + x) * 4, a = p[i + 3]; cur[o] = a > 24 ? p[i] : r; cur[o + 1] = a > 24 ? p[i + 1] : gg; cur[o + 2] = a > 24 ? p[i + 2] : b; cur[o + 3] = a; if (a > 127) cov++; }
  cov /= w * h;
  const mips: { data: Uint8Array; width: number; height: number }[] = [{ data: cur, width: w, height: h }];
  for (let W = w, H = h, level = 1; W > 1 || H > 1; level++) {
    const nw = Math.max(1, W >> 1), nh = Math.max(1, H >> 1), next = new Uint8Array(nw * nh * 4);
    for (let y = 0; y < nh; y++) for (let x = 0; x < nw; x++) {
      const o = (y * nw + x) * 4; let R = 0, G = 0, B = 0, A = 0, S = 0;
      for (const dy of [0, 1]) for (const dx of [0, 1]) { const i = (Math.min(H - 1, y * 2 + dy) * W + Math.min(W - 1, x * 2 + dx)) * 4, a = cur[i + 3] / 255 + .01; R += cur[i] * a; G += cur[i + 1] * a; B += cur[i + 2] * a; S += a; A += cur[i + 3]; }
      next[o] = R / S; next[o + 1] = G / S; next[o + 2] = B / S; next[o + 3] = A / 4;
    }
    cur = next; W = nw; H = nh;
    const hist = new Array(256).fill(0); for (let i = 3; i < cur.length; i += 4) hist[cur[i]]++;
    const want = Math.min(.97, cov * (1 + level * .07)) * W * H; let t = 255, have = 0; while (t > 8 && have + hist[t] < want) have += hist[t--];
    const k = 128 / Math.max(8, t), out = cur.slice(); for (let i = 3; i < out.length; i += 4) out[i] = Math.min(255, out[i] * k);
    mips.push({ data: out, width: W, height: H });
  }
  const t = new THREE.DataTexture(mips[0].data, w, h, THREE.RGBAFormat); t.mipmaps = mips as any; t.generateMipmaps = false; t.colorSpace = THREE.SRGBColorSpace; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; t.needsUpdate = true;
  t.userData.avg = new THREE.Color().setRGB(r / 255, gg / 255, b / 255, THREE.SRGBColorSpace);
  return t;
}
const leaf = (g: G2, x: number, y: number, a: number, l: number, w: number, c: string) => { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = c; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(l * .45, -w, l, 0); g.quadraticCurveTo(l * .45, w, 0, 0); g.fill(); g.restore(); };
const line = (g: G2, x: number, y: number, x2: number, y2: number, w: number, c: string) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.lineTo(x2, y2); g.stroke(); };
const mixc = (a: number, b: number, t: number) => { const f = (s: number) => Math.round(((a >> s) & 255) * (1 - t) + ((b >> s) & 255) * t); return (f(16) << 16) | (f(8) << 8) | f(0); };
const bark = (g: G2, rnd: Rnd, base: number, H = 512) => { g.fillStyle = rgb(base); g.fillRect(420, 0, 92, H); for (let i = 0; i < 80; i++) { const x = 420 + rnd() * 92, y = rnd() * H, c = rnd() < .62 ? 'rgba(45,18,12,.4)' : 'rgba(255,190,140,.22)'; line(g, x, y, x + (rnd() - .5) * 8, y + 30 + rnd() * 90, 2 + rnd() * 5, c); } };

const firPaint = (deep: number, dark: number, mid: number, light: number, tip: number, wood: number) => (g: G2, rnd: Rnd) => {
  g.lineCap = 'round';
  const tone = (q: number) => q < .34 ? mixc(deep, dark, Math.max(0, q) / .34) : q < .6 ? mixc(dark, mid, (q - .34) / .26) : q < .84 ? mixc(mid, light, (q - .6) / .24) : mixc(light, tip, Math.min(1, (q - .84) / .2));
  const stroke = (x: number, y: number, a: number, l: number, w: number, c: number, k = 1) => line(g, x, y, x + Math.cos(a) * l, y + Math.sin(a) * l, w, rgb(c, k));
  const spray = (x: number, y: number, a: number, len: number, q0: number, w = 1) => {
    stroke(x, y, a, len, 6 * w, mixc(deep, wood, .3));
    for (let d = 3; d < len; d += 6.5) for (const s of [-1, 1]) { const px = x + Math.cos(a) * d, py = y + Math.sin(a) * d, q = q0 + d / len * .42 + (rnd() - .5) * .22; stroke(px, py, a + s * (.5 + rnd() * .5), (13 + rnd() * 13) * (1.12 - d / len * .45) * w, (4.4 + rnd() * 2.6) * w, tone(q), .9 + rnd() * .2); }
    for (let k = -2; k <= 2; k++) stroke(x + Math.cos(a) * len, y + Math.sin(a) * len, a + k * .32 + (rnd() - .5) * .2, (11 + rnd() * 11) * w, 4 * w, tone(q0 + .5 + rnd() * .12), .94 + rnd() * .14);
  };
  const X = 256, Y = (t: number) => 500 - t * 468, half = (t: number) => 232 * Math.pow(Math.sin(Math.PI * (.11 + .84 * t)), .7) * (1 - .3 * t) + 8;
  const sides: [number, number, number, number][] = [];
  for (let i = 0; i < 11; i++) { const t = i / 11.6; for (const s of [-1, 1]) { const tt = t + rnd() * .04, al = 1.2 - tt * .55 + (rnd() - .5) * .24, L = Math.min(half(Math.min(1, tt + .12)) / Math.sin(al), 270) * (.8 + rnd() * .24); sides.push([Y(tt), -Math.PI / 2 + s * al, L, tt]); } }
  for (const [y, a, L] of sides) { stroke(X, y, a, L * .78, 30, deep); stroke(X, y, a, L * .5, 46, deep); }
  stroke(X, 500, -Math.PI / 2, 420, 46, deep);
  for (const [y, a, L, t] of sides) spray(X, y, a, L - 14, t * .28 + rnd() * .12);
  spray(X, 190, -Math.PI / 2, 158, .42, 1.05);
  for (let i = 0; i < 84; i++) { const t = rnd() * .94, s = rnd() < .5 ? -1 : 1, o = Math.sqrt(rnd()) * half(t) * .7, x = X + s * o, y = Y(t) - rnd() * 14, a = -Math.PI / 2 + s * (.2 + o / 232 * 1.1) + (rnd() - .5) * .6; spray(x, y, a, 24 + rnd() * 34, .1 + o / half(t) * .28 + t * .26 + rnd() * .2, .85); }
  const cx = 640;
  line(g, cx, 510, cx, 120, 11, rgb(mixc(wood, deep, .25)));
  g.fillStyle = rgb(mixc(deep, dark, .4)); g.beginPath(); g.moveTo(cx, 34); for (let i = 1; i <= 9; i++) { const t = i / 9; g.lineTo(cx + 70 * t * (i % 2 ? 1 : .62), 34 + t * 395); } for (let i = 9; i >= 1; i--) { const t = i / 9; g.lineTo(cx - 70 * t * (i % 2 ? .66 : 1), 34 + t * 395); } g.fill();
  for (let i = 0; i < 17; i++) {
    const t = i / 16, y = 446 - t * 420, hw = 112 * Math.pow(1 - t, .82) + 9;
    for (const s of [-1, 1]) {
      const L = hw * (.8 + rnd() * .3), drop = L * (.2 + (1 - t) * .14), mx = cx + s * L * .62, my = y + drop * .8, ex = cx + s * L, ey = y + drop * (.7 + rnd() * .3);
      g.strokeStyle = rgb(mixc(deep, dark, .7)); g.lineWidth = 13 * (1 - t * .6); g.beginPath(); g.moveTo(cx, y - 8); g.quadraticCurveTo(mx, my - 6, ex, ey); g.stroke();
      for (let k = 0; k < 30 - t * 16; k++) { const u = rnd(), px = cx + (mx - cx) * 2 * u * (1 - u) + (ex - cx) * u * u, py = y - 8 + (my - 6 - y + 8) * 2 * u * (1 - u) + (ey - y + 8) * u * u, down = rnd() < .66; stroke(px, py, down ? Math.PI / 2 - s * (.35 + rnd() * .7) : -Math.PI / 2 + s * (.5 + rnd() * .7), 7 + rnd() * 13 * (1 - t * .5), 4.2, tone((down ? .26 : .6) + u * .26 + rnd() * .14), .9 + rnd() * .2); }
    }
    for (let k = 0; k < 7 * (1 - t) + 2; k++) stroke(cx + (rnd() - .5) * hw, y - rnd() * 14, Math.PI / 2 + (rnd() - .5) * 1.1, 9 + rnd() * 10, 4.5, tone(.4 + rnd() * .36));
  }
  spray(cx, 46, -Math.PI / 2, 30, .5, .7);
  g.fillStyle = rgb(wood); g.fillRect(768, 0, 256, 512); for (let i = 0; i < 200; i++) { const x = 772 + rnd() * 248, y = rnd() * 512; line(g, x, y, x + (rnd() - .5) * 8, y + 30 + rnd() * 90, 2 + rnd() * 5, rnd() < .62 ? 'rgba(45,18,12,.4)' : 'rgba(255,190,140,.22)'); }
  g.save(); g.beginPath(); g.rect(768, 0, 256, 256); g.clip(); g.fillStyle = rgb(mixc(deep, dark, .5)); g.fillRect(768, 0, 256, 256); for (let i = 0; i < 260; i++) spray(768 + rnd() * 256, rnd() * 256, Math.PI / 2 + (rnd() - .5) * 1.8, 16 + rnd() * 22, rnd() * .46, .8); g.restore();
};
const mass = (g: G2, rnd: Rnd, deep: number, dark: number, mid: number, light: number, l: number, wide: number) => { g.save(); g.beginPath(); g.rect(420, 0, 92, 256); g.clip(); g.fillStyle = rgb(mixc(deep, dark, .55)); g.fillRect(420, 0, 92, 256); for (let i = 0; i < 230; i++) { const x = 420 + rnd() * 92, y = rnd() * 256, c = i < 70 ? dark : i < 190 ? mid : light; leaf(g, x, y, rnd() * TAU, l * (.7 + rnd() * .5), l * wide, rgb(c, .85 + rnd() * .3)); } g.restore(); };
const leavesPaint = (deep: number, dark: number, mid: number, light: number, wood: number, l0: number, wide: number, n: number) => (g: G2, rnd: Rnd) => {
  g.lineCap = 'round';
  const tips: [number, number][] = [[200, 256]]; for (let i = 0; i < 10; i++) { const a = i / 10 * TAU + rnd() * .5, k = .52 + rnd() * .34; tips.push([200 + Math.cos(a) * 170 * k, 256 + Math.sin(a) * 215 * k]); }
  for (const [x, y] of tips) line(g, 200, 290, x, y, 6, rgb(mixc(deep, wood, .5)));
  for (let pass = 0; pass < 3; pass++) for (let i = 0; i < tips.length; i++) {
    const [tx, ty] = tips[i], cnt = Math.round(n / tips.length * (pass === 2 ? .8 : 1.1)), r = (i ? 56 : 90) * (pass === 2 ? .8 : 1);
    for (let k = 0; k < cnt; k++) { const a = rnd() * TAU, d = Math.sqrt(rnd()) * r, x = tx + Math.cos(a) * d, y = ty + Math.sin(a) * d - pass * 9, l = l0 * (.65 + rnd() * .55), c = pass === 0 ? mixc(deep, dark, .7) : pass === 1 ? (ty > 300 ? mixc(dark, mid, .6) : mid) : (ty > 330 ? mixc(mid, light, .4) : light), la = a + (rnd() - .5) * 1.4; leaf(g, x - Math.cos(la) * l * .4, y - Math.sin(la) * l * .4, la, l, l * wide, rgb(c, .84 + rnd() * .32)); if (pass === 2 && rnd() < .4) leaf(g, x - Math.cos(la) * l * .3, y - Math.sin(la) * l * .3, la, l * .65, l * wide * .35, rgb(light, 1.14)); }
  }
  bark(g, rnd, wood); mass(g, rnd, deep, dark, mid, light, l0 * .55, wide);
};

export class Mesh {
  P: number[] = []; N: number[] = []; U: number[] = []; C: number[] = []; S: number[] = []; I: number[] = [];
  get tris() { return this.I.length / 3; }
  point(p: THREE.Vector3, n: THREE.Vector3, u: number, w: number, c: number | THREE.Color, s: number) { this.P.push(p.x, p.y, p.z); this.N.push(n.x, n.y, n.z); this.U.push(u, w); if (typeof c === 'number') this.C.push(c, c, c); else this.C.push(c.r, c.g, c.b); this.S.push(s); return this.P.length / 3 - 1; }
  tri(a: number, b: number, c: number) { this.I.push(a, b, c); }
  quad(a: number, b: number, c: number, d: number) { this.I.push(a, b, c, a, c, d); }
  flat(m: THREE.Vector3, x: THREE.Vector3, y: THREE.Vector3, w: number, h: number, n: THREE.Vector3, shade: number, sway: number) { const o = this.P.length / 3, p = v(); for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { p.copy(m).addScaledVector(x, (a - .5) * w).addScaledVector(y, (b - .5) * h); this.point(p, n, .01 + a * .76, .01 + b * .98, shade * (.84 + b * .26), sway); } this.quad(o, o + 1, o + 2, o + 3); }
  pole(a: THREE.Vector3, b: THREE.Vector3, r0: number, r1: number, n = 6, c: number | THREE.Color = 1, s0 = 0, s1 = 0, wrap = 0) { const o = this.P.length / 3, d = b.clone().sub(a), len = d.length(); d.normalize(); const x = v(1, 0, .013).cross(d).normalize(), y = d.clone().cross(x), p = v(), q = v(), rep = Math.min(1, len * 2.2); for (let i = 0; i <= n; i++) { const t = i / n * TAU; q.copy(x).multiplyScalar(Math.cos(t)).addScaledVector(y, Math.sin(t)); for (const e of [0, 1]) { p.copy(e ? b : a).addScaledVector(q, e ? r1 : r0); if (wrap) this.point(p, q, i / n * 2, (a.y + e * len) * wrap, c, e ? s1 : s0); else this.point(p, q, .83 + .16 * Math.abs((i / n) * 2 % 2 - 1), .01 + e * .48 * rep, c, e ? s1 : s0); } if (i) { const k = o + i * 2; this.quad(k - 2, k, k + 1, k - 1); } } }
  done(sway = true) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.U, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.C, 3)); if (sway) g.setAttribute('aSway', new THREE.Float32BufferAttribute(this.S, 1)); g.setIndex(this.I); return g; }
}
function lump(M: Mesh, rnd: Rnd, c: THREE.Vector3, rx: number, ry: number, rz: number, col: (u: number) => number | THREE.Color, detail = 0, rough = .28, sway = .3, out?: THREE.Vector3) {
  const g = new THREE.IcosahedronGeometry(1, detail), p = g.attributes.position, seen = new Map<string, number>(), q = v(), ids: number[] = [];
  for (let i = 0; i < p.count; i++) { q.fromBufferAttribute(p, i); const key = q.x.toFixed(3) + q.y.toFixed(3) + q.z.toFixed(3); let id = seen.get(key); if (id === undefined) { const k = 1 + (rnd() - .5) * rough * 2, P = v(c.x + q.x * rx * k, c.y + q.y * ry * k, c.z + q.z * rz * k), n = v(q.x / rx, q.y / ry, q.z / rz).normalize(); if (out) n.lerp(P.clone().sub(out).normalize(), .4).normalize(); id = M.point(P, n, .84 + (q.x * .5 + .5) * .14, .53 + (q.y * .5 + .5) * .44, col(q.y), sway); seen.set(key, id); } ids.push(id); }
  for (let i = 0; i < ids.length; i += 3) M.tri(ids[i], ids[i + 1], ids[i + 2]);
  g.dispose();
}

interface FirForm { seed: number; from: number; wide: number; tiers: number; per: number; trunk: number; stubs?: number }
interface Shape { g: THREE.BufferGeometry; proxy?: number }
interface Bough { a: number; y: number; len: number; wid: number; lift: number; droop: number; shade: number }
function boughs(f: FirForm, rnd: Rnd, tiers: number, per: number, grow: number) {
  const out: Bough[] = []; let turn = rnd() * TAU;
  for (let i = 0; i < tiers; i++) {
    const t = i / (tiers - 1), y = f.from + (.9 - f.from) * Math.pow(t, .93), R = (f.wide * Math.pow(1 - t, .82) + .032) * (i % 2 ? .84 : 1.09), count = Math.max(4, Math.round(per * (1 - t * .4))); turn += 2.4;
    for (let k = 0; k < count; k++) { const len = R * (.78 + rnd() * .44) * grow; out.push({ a: turn + k / count * TAU + (rnd() - .5) * .5, y: y + (rnd() - .5) * .03, len, wid: len * (.86 + t * .36), lift: .16 + t * t * 1.25 + (rnd() - .5) * .14, droop: .62 - t * .34 + rnd() * .1, shade: .86 + t * .22 + (rnd() - .5) * .18 }); }
  }
  return out;
}
function bough(M: Mesh, b: Bough, rows: number[], curtain: boolean, roof = true) {
  const ca = Math.cos(b.a), sa = Math.sin(b.a), n = v(), at = (u: number) => b.y + b.len * (b.lift * u - b.droop * u * u + .17 * u * u * u), o = M.P.length / 3;
  if (roof) rows.forEach((u, j) => {
    const W = b.wid * (u === 0 ? .42 : u === 1 ? .66 : 1);
    for (let s = -1; s <= 1; s++) { const d = .006 + b.len * u, p = v(ca * d - sa * s * W * .5, at(u) + (s === 0 ? b.wid * .09 : -b.wid * (.1 + .2 * u)), sa * d + ca * s * W * .5); n.set(ca * .5 - sa * s * .42, .76, sa * .5 + ca * s * .42).normalize(); M.point(p, n, .25 + s * .245, .015 + u * .97, b.shade * (.72 + u * .56) * (s === 0 ? 1.08 : .93), .25 + u * .75); }
    if (j) { const q = o + j * 3; M.quad(q - 3, q, q + 1, q - 2); M.quad(q - 2, q + 1, q + 2, q - 1); }
  });
  if (curtain) {
    const c = M.P.length / 3, us = [.16, .66, 1.04];
    us.forEach((u, j) => { const d = .006 + b.len * u, y = at(Math.min(1, u)) + b.wid * .06, drop = b.wid * (j === 1 ? .5 : j === 0 ? .34 : .16); n.set(ca * .7, .5, sa * .7).normalize(); M.point(v(ca * d, y, sa * d), n, .25, .015 + u * .93, b.shade * (.7 + u * .4), .25 + u * .7); M.point(v(ca * d, y - drop, sa * d), n, .47, .015 + u * .93, b.shade * (.62 + u * .4), .25 + u * .8); if (j) { const q = c + j * 2; M.quad(q - 2, q, q + 1, q - 1); } });
  }
}
function firHeart(M: Mesh, f: FirForm, turns: number, k: number) {
  for (let i = 0; i < turns; i++) { const a = i * Math.PI / turns + .4, ca = Math.cos(a), sa = Math.sin(a), w = f.wide * k, o = M.P.length / 3; for (const [x, t] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) M.point(v(ca * x * w, t ? .99 : f.from - .02, sa * x * w), v(ca * x * .6 - sa * .3, .55, sa * x * .6 + ca * .3).normalize(), .625 + x * .12, t ? .99 : .09, t ? .86 : .56, t * .4); M.quad(o, o + 1, o + 2, o + 3); }
}
function firTip(M: Mesh, f: FirForm) {
  for (let i = 0; i < 3; i++) { const a = i * Math.PI / 3 + f.seed, ca = Math.cos(a), sa = Math.sin(a), y0 = .835, y1 = 1.02, w = .05, o = M.P.length / 3; for (const [x, y] of [[-1, y0], [1, y0], [.55, y1], [-.55, y1]]) M.point(v(ca * x * w, y, sa * x * w), v(-sa * .5 + ca * x * .4, .7, ca * .5 + sa * x * .4).normalize(), .25 + x * .22, y === y0 ? .06 : .99, y === y0 ? 1.0 : 1.3, y === y0 ? .5 : 1); M.quad(o, o + 1, o + 2, o + 3); }
}
function firNear(f: FirForm): Shape {
  const M = new Mesh(), rnd = random(f.seed);
  M.pole(v(0, -.02, 0), v(0, .5, 0), f.trunk, f.trunk * .7, 7); M.pole(v(0, .5, 0), v(0, .88, 0), f.trunk * .7, .004, 5);
  firHeart(M, f, 4, .74);
  const B = boughs(f, rnd, f.tiers, f.per, 1), rows = [0, .52, 1];
  B.forEach((b, i) => { if (i % 4 === 0) bough(M, b, rows, false); });
  const proxy = M.I.length;
  B.forEach((b, i) => bough(M, b, rows, true, i % 4 !== 0));
  for (let i = 0; i < (f.stubs ?? 0); i++) { const a = rnd() * TAU, y = .12 + rnd() * (f.from - .1), l = .04 + rnd() * .05; M.pole(v(0, y, 0), v(Math.cos(a) * l, y + .008 - rnd() * .02, Math.sin(a) * l), .006, .002, 3, .9); }
  firTip(M, f);
  return { g: M.done(), proxy };
}
function firMid(f: FirForm): Shape {
  const M = new Mesh(), rnd = random(f.seed + 50);
  M.pole(v(0, -.02, 0), v(0, f.from + .2, 0), f.trunk, f.trunk * .7, 4, .9);
  firHeart(M, f, 3, .8);
  const proxy = M.I.length;
  for (const b of boughs(f, rnd, Math.round(f.tiers * .7), f.per - 1, 1.02)) { b.wid *= 1.5; bough(M, b, [0, 1], false); }
  firTip(M, f);
  return { g: M.done(), proxy };
}
function firFar(from = .14, wide = .27): Shape {
  const M = new Mesh(), bare = from > .3, y0 = bare ? from - .06 : 0, v0 = bare ? .1 : .01;
  if (bare) M.pole(v(0, -.02, 0), v(0, from + .1, 0), .03, .022, 4, .9);
  for (let i = 0; i < 3; i++) { const a = i * Math.PI / 3, ca = Math.cos(a), sa = Math.sin(a), o = M.P.length / 3; for (const [x, t] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) M.point(v(ca * x * wide, t ? 1.02 : y0, sa * x * wide), v(ca * x * .66 - sa * .3, .62, sa * x * .66 + ca * .3).normalize(), .625 + x * .12, t ? .99 : v0, (t ? 1.2 : .8) * (x * ca > 0 ? 1.06 : .94), t * .5); M.quad(o, o + 1, o + 2, o + 3); }
  return { g: M.done() };
}

interface Crown { seed: number; clumps: number[][]; size: number; cards: number; trunk: number; heart?: number; lean?: number; under?: number[]; top?: number[] }
const PLAIN_UNDER = [.46, .56, .6], PLAIN_TOP = [1.34, 1.3, 1.04];
const shadeOf = (f: Crown) => { const a = f.under ?? PLAIN_UNDER, b = f.top ?? PLAIN_TOP; return (k: number, all = 1) => { const t = THREE.MathUtils.smoothstep(k, .06, .94); return new THREE.Color((a[0] + (b[0] - a[0]) * t) * all, (a[1] + (b[1] - a[1]) * t) * all, (a[2] + (b[2] - a[2]) * t) * all); }; };
function bent(M: Mesh, pts: THREE.Vector3[], r0: number, r1: number, sides: number, c = 1) { for (let i = 0; i + 1 < pts.length; i++) { const t = i / (pts.length - 1), u = (i + 1) / (pts.length - 1); M.pole(pts[i], pts[i + 1], r0 + (r1 - r0) * t, r0 + (r1 - r0) * u, sides, c * (i % 2 ? .93 : 1)); } }
function trunkOf(M: Mesh, f: Crown, rnd: Rnd, sides: number, limbs: boolean) {
  const low = Math.min(...f.clumps.map(c => c[1])), lean = f.lean ?? .05, ax = rnd() * TAU, side = v(Math.cos(ax), 0, Math.sin(ax));
  const pts = [v(0, -.02, 0), side.clone().multiplyScalar(lean * .9).setY(low * .34), side.clone().multiplyScalar(lean * .6).setY(low * .68), side.clone().multiplyScalar(-lean * .35).setY(low * .97)];
  if (limbs) M.pole(v(0, -.02, 0), v(0, .05, 0), f.trunk * 1.75, f.trunk * 1.06, sides, .66);
  bent(M, pts, f.trunk * 1.08, f.trunk * .62, sides);
  if (!limbs) return;
  f.clumps.forEach((c, i) => { if (i % 4 === 3) return; const from = pts[2].clone().lerp(pts[3], rnd()), to = v(c[0] * .86, c[1] - c[3] * (c[4] ?? 1) * .3, c[2] * .86), el = from.clone().lerp(to, .46).add(v(0, -.04, 0)); M.pole(from, el, f.trunk * .42, f.trunk * .25, 5, .86, 0, .1); M.pole(el, to, f.trunk * .25, f.trunk * .07, 4, .82, .1, .3); });
}
function crownNear(f: Crown): Shape {
  const M = new Mesh(), rnd = random(f.seed), mid = v(0, .62, 0), low = Math.min(...f.clumps.map(c => c[1])), high = Math.max(...f.clumps.map(c => c[1])), shade = shadeOf(f);
  for (const [cx, cy, cz, r, fl = 1] of f.clumps) lump(M, rnd, v(cx, cy - r * fl * .1, cz), r * (f.heart ?? .56), r * fl * (f.heart ?? .56), r * (f.heart ?? .56), u => shade(.1 + u * .34), 0, .3, .3);
  const proxy = M.I.length;
  if (f.trunk) trunkOf(M, f, rnd, 7, true);
  for (const [cx, cy, cz, r, fl = 1] of f.clumps) {
    const c = v(cx, cy, cz), n = Math.round(f.cards * r * r), all = .9 + .22 * (cy - low) / Math.max(.05, high - low);
    for (let i = 0; i < n; i++) {
      const u = 1 - (i + .5) / n * 2, a = i * 2.39996 + rnd() * .4, q = Math.sqrt(1 - u * u), d = v(q * Math.cos(a), u, q * Math.sin(a)); if (d.y < -.66 && rnd() < .4) continue;
      const out = .8 + rnd() * .26 + (i % 11 === 0 ? .14 : 0), p = c.clone().add(v(d.x * r, d.y * r * fl, d.z * r).multiplyScalar(out));
      const z = d.clone().add(v((rnd() - .5) * .8, .5 + (rnd() - .5) * .7, (rnd() - .5) * .8)).normalize(), x = v(rnd() - .5, rnd() - .5, rnd() - .5).cross(z).normalize(), y = z.clone().cross(x);
      const nn = d.clone().multiplyScalar(.6).add(p.clone().sub(mid).multiplyScalar(.6)).add(v(0, .55, 0)).normalize(), s = f.size * (.8 + rnd() * .45);
      const o = M.P.length / 3, k = d.y * .62 + .5 + (rnd() - .5) * .26, P = v();
      for (const [a0, b0] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { P.copy(p).addScaledVector(x, (a0 - .5) * s).addScaledVector(y, (b0 - .5) * s); M.point(P, nn, .01 + a0 * .76, .01 + b0 * .98, shade(k * .45 + .55 * ((P.y - cy) / Math.max(.02, r * fl) * .6 + .52), all), .5 + rnd() * .4); }
      M.quad(o, o + 1, o + 2, o + 3);
    }
  }
  return { g: M.done(), proxy };
}
function crownMid(f: Crown): Shape {
  const M = new Mesh(), rnd = random(f.seed + 7), mid = v(0, .62, 0), shade = shadeOf(f);
  for (const [cx, cy, cz, r, fl = 1] of f.clumps) lump(M, rnd, v(cx, cy, cz), r * .78, r * fl * .8, r * .78, u => shade(u * .46 + .46 + (rnd() - .5) * .2), 0, .24, .35, mid);
  const proxy = M.I.length;
  if (f.trunk) trunkOf(M, f, rnd, 4, false);
  for (const [cx, cy, cz, r, fl = 1] of f.clumps) {
    const c = v(cx, cy, cz), n = r > .17 ? 14 : 9;
    for (let i = 0; i < n; i++) {
      const u = 1 - (i + .5) / n * 1.8, a = i * 2.39996 + rnd(), q = Math.sqrt(Math.max(0, 1 - u * u)), d = v(q * Math.cos(a), u, q * Math.sin(a)), p = c.clone().add(v(d.x * r, d.y * r * fl, d.z * r).multiplyScalar(.9 + rnd() * .16)), z = d.clone().add(v(0, .5, 0)).normalize(), x = v(rnd() - .5, rnd() - .5, rnd() - .5).cross(z).normalize(), y = z.clone().cross(x), s = r * (.72 + rnd() * .3), col = shade(d.y * .6 + .54 + (rnd() - .5) * .3), o = M.P.length / 3, nn = d.clone().add(v(0, .5, 0)).normalize(), P = v();
      for (const [a0, b0] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { P.copy(p).addScaledVector(x, (a0 - .5) * s).addScaledVector(y, (b0 - .5) * s * Math.max(.7, fl)); M.point(P, nn, .01 + a0 * .76, .01 + b0 * .98, col, .4); }
      M.quad(o, o + 1, o + 2, o + 3);
    }
  }
  return { g: M.done(), proxy };
}
function blobFar(bush = false): Shape {
  const M = new Mesh(), rnd = random(bush ? 9 : 8), mid = v(0, bush ? .3 : .66, 0), shade = (u: number) => { const t = THREE.MathUtils.smoothstep(u * .5 + .5, .05, .95), k = .5 + rnd() * .16; return new THREE.Color(k + t * .84, k + t * .8, k + .06 + t * .42); };
  if (!bush) M.pole(v(0, -.02, 0), v(0, .5, 0), .035, .024, 3, .4);
  for (const [x, y, z, r, fl] of bush ? [[0, .46, 0, .42, .92], [.34, .3, .14, .28, .9], [-.32, .32, -.14, .3, .9]] : [[0, .84, 0, .19, .66], [-.25, .66, .08, .18, .62], [.26, .69, -.06, .18, .62], [.03, .59, .25, .14, .68], [-.04, .71, -.26, .15, .68]]) {
    lump(M, rnd, v(x, y, z), r, r * fl, r, shade, 0, .4, .3, mid);
    for (let i = 0; i < 4; i++) { const a = i * 1.62 + rnd(), up = i === 0 ? .85 : .05 - rnd() * .3, q = Math.sqrt(1 - up * up), d = v(q * Math.cos(a), up, q * Math.sin(a)), c = v(x + d.x * r * .9, y + d.y * r * fl * .9, z + d.z * r * .9), n = d.clone().add(v(0, .5, 0)).normalize(), side = v(rnd() - .5, rnd() - .5, rnd() - .5).cross(d).normalize(), top = d.clone().cross(side), w = r * (1.35 + rnd() * .4), h = w * Math.max(.6, fl), col = shade(d.y * .8 + .15), o = M.P.length / 3, P = v(); for (const [s0, t0] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { P.copy(c).addScaledVector(side, (s0 - .5) * w).addScaledVector(top, (t0 - .5) * h); M.point(P, n, .01 + s0 * .76, .01 + t0 * .98, col, .3); } M.quad(o, o + 1, o + 2, o + 3); }
  }
  return { g: M.done() };
}
function cloud(seed: number, n: number, r: number, h: number, flat: number) { const rnd = random(seed), o: number[][] = [[0, h + r * .2, 0, r, flat]]; for (let i = 0; i < n; i++) { const a = i / n * TAU + rnd() * .7, d = r * (.8 + rnd() * .55), k = .5 + rnd() * .34; o.push([Math.cos(a) * d, h - r * .55 + (i % 3) * r * .42 + rnd() * r * .2, Math.sin(a) * d, r * k, flat]); } return o; }

function cypress(seed: number, wide: number, n: number, cardSize: number) {
  const M = new Mesh(), rnd = random(seed), prof = (t: number) => wide * Math.pow(Math.sin(Math.PI * (.12 + .86 * t)), .75) * (1 - t * .45);
  M.pole(v(0, -.02, 0), v(0, .2, 0), wide * .2, wide * .14, 5, .8);
  const sides = 7, rows = [.04, .2, .42, .64, .84, 1], rings = rows.map((t, j) => Array.from({ length: sides }, (_, s) => { const a = s / sides * TAU + j * .3, r = j === rows.length - 1 ? .005 : prof(t) * (.7 + rnd() * .16); return M.point(v(Math.cos(a) * r, t * .97, Math.sin(a) * r), v(Math.cos(a), .35, Math.sin(a)).normalize(), .84 + (s % 2) * .13, .54 + (j % 2) * .42, .6 + t * .4, t * .6); }));
  for (let j = 1; j < rows.length; j++) for (let s = 0; s < sides; s++) M.quad(rings[j - 1][s], rings[j][s], rings[j][(s + 1) % sides], rings[j - 1][(s + 1) % sides]);
  for (let i = 0; i < n; i++) { const t = .05 + (i + .5) / n * .9, a = i * 2.39996, r = prof(t) * (.88 + rnd() * .2), out = v(Math.cos(a), 0, Math.sin(a)), p = v(out.x * r, t + (rnd() - .5) * .03, out.z * r), x = v(-out.z, (rnd() - .5) * .5, out.x).normalize(), y = v(out.x * .45, 1, out.z * .45).normalize(), s = cardSize * (1.1 - t * .4) * (.85 + rnd() * .35); M.flat(p, x, y, s, s * 1.45, out.clone().add(v(0, .55, 0)).normalize(), .68 + t * .45 + (rnd() - .5) * .14, .3 + t * .5); }
  M.flat(v(0, .97, 0), v(1, 0, 0), UP, .06, .11, v(0, .6, .8), 1.2, .9); M.flat(v(0, .97, 0), v(0, 0, 1), UP, .06, .11, v(-.8, .6, 0), 1.2, .9);
  return M.done();
}

function sheaf(seed: number, n: number, w: number, spread: number, lean = .16) { const M = new Mesh(), rnd = random(seed); for (let i = 0; i < n; i++) { const a = i / n * Math.PI + rnd() * .4, x = v(Math.cos(a), 0, Math.sin(a)), o = v((rnd() - .5) * spread, 0, (rnd() - .5) * spread), top = v(-x.z, 0, x.x).multiplyScalar((rnd() - .5) * 2 * lean), h = .85 + rnd() * .3, k = M.P.length / 3; for (const [s, t] of [[0, 0], [1, 0], [1, 1], [0, 1]]) M.point(o.clone().addScaledVector(x, (s - .5) * w * (.75 + t * .35)).addScaledVector(top, t).add(v(0, t * h - .02, 0)), UP, .01 + s * .76, .01 + t * .98, .58 + t * .52, t); M.quad(k, k + 1, k + 2, k + 3); } return M; }
function rosette(seed: number, n: number, lift: number, w: number, droop: number, seg = 3, len = .6) { const M = new Mesh(), rnd = random(seed); for (let i = 0; i < n; i++) { const a = i / n * TAU + rnd() * .5, k = lift * (.65 + rnd() * .7), d = v(Math.cos(a), k, Math.sin(a)).normalize(), side = v(-Math.sin(a), 0, Math.cos(a)), l = len * (.75 + rnd() * .5), dr = droop * (.7 + rnd() * .6), o = M.P.length / 3, nn = v(Math.cos(a) * .3, 1, Math.sin(a) * .3).normalize(); for (let j = 0; j <= seg; j++) { const t = j / seg; for (const s of [-.5, .5]) { const p = d.clone().multiplyScalar(l * t).addScaledVector(side, s * w); p.y += .02 - dr * t * t - Math.abs(s) * w * .2; M.point(p, nn, .01 + (s + .5) * .76, .01 + t * .98, .5 + t * .62, t); } if (j) { const q = o + j * 2; M.quad(q - 2, q, q + 1, q - 1); } } } return M; }

function boulder(seed: number, moss: boolean, detail: number) {
  const raw = new THREE.IcosahedronGeometry(.5, detail); raw.deleteAttribute('uv'); raw.deleteAttribute('normal'); const g = mergeVertices(raw, 1e-4), p = g.attributes.position, rnd = random(seed), q = v(); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(p.count * 2), 2));
  const cuts = [{ n: v((rnd() - .5) * .3, 1, (rnd() - .5) * .3).normalize(), d: .25 + rnd() * .08 }, ...Array.from({ length: 11 }, (_, i) => { const a = i / 11 * TAU + rnd() * .5, y = rnd() * 1.1 - .4; return { n: v(Math.cos(a), y, Math.sin(a)).normalize(), d: .31 + rnd() * .13 }; })];
  for (let i = 0; i < p.count; i++) { q.fromBufferAttribute(p, i); for (const c of cuts) { const e = q.dot(c.n) - c.d; if (e > 0) q.addScaledVector(c.n, -e * .94); } const w = Math.sin(q.x * 17 + seed) * Math.sin(q.z * 13 + q.y * 11) * .016 + Math.sin(q.y * 29 + q.x * 7) * .008; q.multiplyScalar(1 + w); q.y = q.y * .92 + .17; p.setXYZ(i, q.x, q.y, q.z); }
  g.computeVertexNormals(); const nr = g.attributes.normal, C = new Float32Array(p.count * 3), S = new Float32Array(p.count), col = new THREE.Color(), green = new THREE.Color(0x6f8a2c), pale = new THREE.Color(0xfff2d8);
  for (let i = 0; i < p.count; i++) { const up = Math.max(0, nr.getY(i)), y = p.getY(i), x = p.getX(i), z = p.getZ(i); let k = .66 + .4 * up + THREE.MathUtils.clamp(y, -.1, .5) * .3; if (y < .04) k *= .68; const crack = Math.abs(Math.sin(x * 11 + Math.sin(y * 9 + seed) * 2 + z * 3)); if (crack < .09) k *= .62; col.setScalar(k); if (up > .75) col.lerp(pale, (up - .75) * .9); if (moss && up > .45 && Math.sin(x * 13 + seed) + Math.sin(z * 11) + up * 2 > 1.7) col.copy(green).multiplyScalar(.7 + up * .5 + Math.sin(x * 31 + z * 27) * .12); C.set([col.r, col.g, col.b], i * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setAttribute('aSway', new THREE.BufferAttribute(S, 1));
  const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) { const n0 = Math.abs(nr.getX(i)), n1 = Math.abs(nr.getY(i)), n2 = Math.abs(nr.getZ(i)); if (n1 > n0 && n1 > n2) uv.setXY(i, p.getX(i), p.getZ(i)); else if (n0 > n2) uv.setXY(i, p.getZ(i), p.getY(i)); else uv.setXY(i, p.getX(i), p.getY(i)); }
  return g;
}

function fallen(seed: number) {
  const M = new Mesh(), rnd = random(seed), sides = 9, pts = [[-.5, .055, .072], [-.25, .066, .064], [.02, .062, .06], [.27, .056, .055], [.5, .052, .046]];
  const rings = pts.map(([x, y, r], j) => Array.from({ length: sides + 1 }, (_, s) => { const a = s / sides * TAU, k = 1 + Math.sin(a * 3 + j) * .09 + (s % sides === 0 ? 0 : (rnd() - .5) * .08), n = v(0, Math.cos(a), Math.sin(a)); return M.point(v(x + (j === 0 || j === 4 ? (s % 2 ? .035 : -.02) * (s % sides ? 1 : 0) : 0), y + n.y * r * k, n.z * r * k + Math.sin(x * 4) * .02), n, .83 + .16 * Math.abs((s / sides) * 4 % 2 - 1), .02 + j * .115, new THREE.Color(.5 + Math.max(0, n.y) * .46, .56 + Math.max(0, n.y) * .6, .68 + Math.max(0, n.y) * .7), 0); }));
  for (let j = 1; j < pts.length; j++) for (let s = 0; s < sides; s++) M.quad(rings[j - 1][s], rings[j - 1][s + 1], rings[j][s + 1], rings[j][s]);
  const wood = new THREE.Color(1.9, 1.7, 1.15);
  for (const j of [0, 4]) { const [x, y] = pts[j], c = M.point(v(x + (j ? -.02 : .02), y, Math.sin(x * 4) * .02), v(j ? 1 : -1, .2, 0).normalize(), .9, .25, wood.clone().multiplyScalar(.6), 0); for (let s = 0; s < sides; s++) if (j) M.tri(c, rings[j][s], rings[j][s + 1]); else M.tri(c, rings[j][s + 1], rings[j][s]); }
  for (let i = 0; i < 6; i++) { const x = -.36 + i * .14 + rnd() * .06, a = (rnd() - .5) * 2.4, l = .05 + rnd() * .14, from = v(x, .065, Math.sin(x * 4) * .02), to = from.clone().add(v((rnd() - .3) * l, Math.cos(a) * l, Math.sin(a) * l)); M.pole(from, to, .017, .007, 5, .9); if (l > .12) M.pole(from.clone().lerp(to, .6), to.clone().add(v(.05, .01, (rnd() - .5) * .07)), .008, .003, 4, .9); }
  return M.done();
}

interface Part { g: THREE.BufferGeometry; m: THREE.Material; depth?: THREE.Material; proxy?: number }
interface Level { parts: Part[][]; from: number; to: number; tint?: THREE.Color }
interface Kind { levels: Level[]; solid?: number }
interface Lot { kind: Kind; variant: number; list: number[][]; mats: Float32Array; cols: Float32Array[]; at: Float32Array; x0: number; x1: number; z0: number; z1: number; x: number; y: number; z: number; rad: number; bits: number; whole: number }
interface Herd { mesh: THREE.InstancedMesh; members: { lot: Lot; level: number }[]; dirty: boolean }

const BAND = .5, STEP = 2.5;

export function makePlants(ctx: Ctx): Plants {
  const q = ctx.quality, eye = { value: new THREE.Vector3() };
  const patch = <T extends THREE.Material>(m: T, fade: THREE.Vector4, o: { power?: number; under?: number; petal?: boolean; haze?: number; depth?: boolean; key?: string } = {}) => {
    const { power = 0, under = 1, petal = false, haze = 0, depth = false, key = '' } = o;
    m.onBeforeCompile = s => {
      s.uniforms.uTime = ctx.uTime; s.uniforms.uWind = ctx.uWind; s.uniforms.uFade = { value: fade }; s.uniforms.uEye = eye;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aSway; uniform float uTime, uWind; uniform vec4 uFade; uniform vec3 uEye; varying vec2 vFade;').replace('#include <begin_vertex>', `#include <begin_vertex>
      { float dd = distance( position.xz, uEye.xz ); vFade = vec2( 1.0, smoothstep( uFade.z, uFade.w, dd ) ); }
      #ifdef USE_INSTANCING
      { vec2 o = instanceMatrix[3].xz; float dd = distance( o, uEye.xz ); vFade = vec2( smoothstep( uFade.x, uFade.y, dd ), smoothstep( uFade.z, uFade.w, dd ) );
        if ( vFade.x <= 0.0 || vFade.y >= 1.0 ) transformed = vec3( 0.0 );
        ${power ? `float w = sin( uTime * 1.3 + o.x * .3 + o.y * .23 + position.y * 2. ) * .65 + sin( uTime * 2.9 + o.x + position.x * 9. + position.z * 7. ) * .35; transformed.xz += vec2( .8, .45 ) * w * aSway * ${power.toFixed(4)} * uWind; transformed.y += sin( uTime * 2.2 + position.x * 13. + position.z * 11. + o.x ) * aSway * ${(power * .4).toFixed(4)} * uWind;` : ''} }
      #endif`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vFade;').replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
      { float nz = fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( .06711056, .00583715 ) ) ) ); if ( nz >= vFade.x || nz < vFade.y ) discard; }`);
      if (depth) return;
      s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace(/gl_FrontFacing \? 1\.0 : - ?1\.0/, '1.0'));
      const colour = petal ? `{ float mx = max( diffuseColor.r, max( diffuseColor.g, diffuseColor.b ) ), mn = min( diffuseColor.r, min( diffuseColor.g, diffuseColor.b ) ); float grey = 1.0 - smoothstep( .16, .34, ( mx - mn ) / max( mx, .001 ) ); diffuseColor.rgb *= mix( vec3( 1.0 ), vColor.rgb, grey ); diffuseColor.rgb *= 1.0 + grey * .12; }` : '#include <color_fragment>';
      s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', `${colour}\n if ( ! gl_FrontFacing ) diffuseColor.rgb *= ${under.toFixed(3)};`);
      if (haze) s.fragmentShader = s.fragmentShader.replace('#include <fog_fragment>', `#ifdef USE_FOG\n gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, ${haze.toFixed(3)} * smoothstep( 70., 330., distance( vFogWorld, cameraPosition ) ) );\n#endif\n#include <fog_fragment>`);
    };
    m.customProgramCacheKey = () => 'plant' + [power, under, petal, haze, depth, key].join('|'); return m;
  };
  type Recipe = (from: number, to: number) => { m: THREE.Material; depth?: THREE.Material };
  const recipe = (make: () => THREE.MeshLambertMaterial, o: Parameters<typeof patch>[2] = {}, shadows = true): Recipe => {
    const made = new Map<string, { m: THREE.Material; depth?: THREE.Material }>();
    return (from, to) => {
      const k = from + '|' + to; let r = made.get(k); if (r) return r;
      const reach = to < 0, far = Math.abs(to), fade = new THREE.Vector4(from ? from - BAND : -2, from ? from + BAND : -1, reach ? far * .84 : far - BAND, reach ? far : far + BAND), m = patch(make(), fade, o);
      made.set(k, r = { m, depth: shadows ? patch(new THREE.MeshDepthMaterial({ side: THREE.DoubleSide }), fade, { depth: true }) : undefined }); return r;
    };
  };
  const leafRec = (t: THREE.Texture, power = .012, under = .72, o: Parameters<typeof patch>[2] = {}) => recipe(() => new THREE.MeshLambertMaterial({ map: t, alphaTest: .5, alphaToCoverage: true, side: THREE.DoubleSide, vertexColors: true }), { power, under, ...o });
  const solidRec = (p: THREE.MeshLambertMaterialParameters = {}, power = 0, o: Parameters<typeof patch>[2] = {}) => recipe(() => new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, ...p }), { power, under: .8, ...o });
  const level = (shapes: [Shape, Recipe, boolean?][][], from: number, to: number, tint?: THREE.Color): Level => ({ from, to: Math.abs(to), tint, parts: shapes.map(v => v.map(([sh, rec, shadow]) => { const r = rec(from, to); return { g: sh.g, m: r.m, depth: shadow ? r.depth : undefined, proxy: shadow ? sh.proxy ?? sh.g.index!.count : undefined }; })) });
  const D = (phone: number, computer: number) => q ? computer : phone;

  const firT = cutout(1024, 512, firPaint(0x1f3f30, 0x325b3b, 0x477642, 0x5f8a4c, 0x80a05a, 0x93472c), 3);
  const leafT = cutout(512, 512, leavesPaint(0x27472f, 0x3d6136, 0x5d843c, 0x90a94e, 0x6b4a35, 36, .36, 260), 6);
  const clipT = cutout(512, 512, leavesPaint(0x4c5a2c, 0x6c7a38, 0x929c4a, 0xc2c46e, 0x75503a, 27, .42, 420), 7);
  const blossomT = cutout(512, 512, leavesPaint(0x8a3f68, 0xc2668c, 0xea9cba, 0xffdbe6, 0x5c4038, 30, .5, 210), 8);
  const darkT = cutout(512, 512, leavesPaint(0x12302f, 0x22473f, 0x39665a, 0x659683, 0x4a3a34, 40, .34, 220), 9);
  const gorseT = cutout(512, 512, leavesPaint(0x55641c, 0x868c28, 0xc2b634, 0xf6e25c, 0x6a5038, 30, .34, 220), 10);
  const cypT = cutout(512, 512, leavesPaint(0x1c3f22, 0x2e5c2c, 0x4f8038, 0x8bab4a, 0x6b4a35, 44, .2, 190), 11);

  const firR = leafRec(firT, .011, .78), firFarR = leafRec(firT, .006, .94, { haze: .18 });
  const leafR = leafRec(leafT), clipR = leafRec(clipT, .008), blossomR = leafRec(blossomT), darkR = leafRec(darkT, .012, .66), gorseR = leafRec(gorseT, .02), cypR = leafRec(cypT, .012, .78);
  const greyT = cutout(256, 256, (g, rnd) => { g.scale(.5, .5); leavesPaint(0x6e6e6e, 0x8c8c8c, 0xb0b0b0, 0xd8d8d8, 0x707070, 52, .38, 230)(g, rnd); }, 12);
  const farR = leafRec(greyT, 0, .92, { haze: .2 });
  const barkMoss = (() => { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d')!, rnd = random(21); g.fillStyle = '#6a5040'; g.fillRect(0, 0, 256, 256); g.lineCap = 'round'; for (let i = 0; i < 150; i++) { const x = rnd() * 256, y = rnd() * 256, col = rnd() < .65 ? 'rgba(30,18,14,.45)' : 'rgba(215,180,140,.25)'; for (const o of [0, -256]) line(g, x, y + o, x + (rnd() - .5) * 10, y + o + 30 + rnd() * 70, 2 + rnd() * 6, col); } for (let i = 0; i < 26; i++) { const x = rnd() * 256, y = rnd() * 256, rx = 8 + rnd() * 20; for (let k = 0; k < 90; k++) { const px = x + (rnd() - .5) * (rnd() + .3) * rx * 2, py = y + (rnd() - .5) * (rnd() + .3) * rx * 3.4; g.fillStyle = rgb([0x4c6626, 0x66842e, 0x86a23a][Math.floor(rnd() * 3)], .85 + rnd() * .3); g.globalAlpha = .75; for (const o of [0, -256]) { g.beginPath(); g.ellipse(px, (py % 256) + o, 1.5 + rnd() * 2.6, 2 + rnd() * 3, 0, 0, TAU); g.fill(); } } } g.globalAlpha = 1; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; })();
  const stoneT = (() => { const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d')!, rnd = random(3); g.fillStyle = '#dcd6cc'; g.fillRect(0, 0, 512, 512); blotches(g, 512, 512, rnd, 130, 16, 120, .17); g.lineCap = 'round'; for (let i = 0; i < 34; i++) { let x = rnd() * 512, y = rnd() * 512; for (let k = 0; k < 5; k++) { const nx = x + (rnd() - .3) * 46, ny = y + (rnd() - .5) * 40; line(g, x, y, nx, ny, 3.5 - k * .5, 'rgba(70,56,52,.42)'); line(g, x + 2, y + 3, nx + 2, ny + 3, 1.6, 'rgba(255,250,235,.55)'); x = nx; y = ny; } } for (let i = 0; i < 900; i++) { g.fillStyle = rnd() < .5 ? 'rgba(90,80,70,.25)' : 'rgba(255,255,250,.4)'; g.beginPath(); g.arc(rnd() * 512, rnd() * 512, .8 + rnd() * 2.6, 0, TAU); g.fill(); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t; })();
  const plainR = solidRec(), stoneR = solidRec({ map: stoneT }), mossR = solidRec({ map: barkMoss }, 0, { under: 1 });

  const firA = { seed: 1, from: .12, wide: .26, tiers: 13, per: 6.4, trunk: .025 }, firA2 = { seed: 2, from: .17, wide: .27, tiers: 12, per: 6.4, trunk: .025 };
  const firB = { seed: 3, from: .3, wide: .19, tiers: 12, per: 6, trunk: .021, stubs: 4 }, firC = { seed: 61, from: .46, wide: .18, tiers: 11, per: 6, trunk: .03, stubs: 7 };
  const N1 = D(21, 34), N2 = D(44, 84), farFir = firFar(.14, .28), farHigh = firFar(.46, .24);
  const once = (make: (f: FirForm) => Shape) => { const made = new Map<FirForm, Shape>(); return (f: FirForm) => made.get(f) ?? made.set(f, make(f)).get(f)!; }, nearOf = once(firNear), midOf = once(firMid);
  const firKind = (forms: FirForm[], far: Shape, tint: number, solid = .022): Kind => ({ solid, levels: [
    level((q ? forms : forms.slice(0, 1)).map(f => [[nearOf(f), firR, true]]), 0, N1),
    level([[[midOf(forms[0]), firR, !!q]]], N1, N2),
    level([[[far, firFarR]]], N2, -D(350, 520), new THREE.Color(tint)),
  ] });
  const umbrella = [[0, .91, 0, .22, .34], [-.36, .72, .07, .25, .3], [.38, .78, -.06, .24, .3], [.05, .66, .35, .2, .3], [-.07, .76, -.34, .22, .3], [.23, .53, .19, .15, .32], [-.24, .56, -.18, .15, .32]];
  const umbrella2 = [[.04, .92, .02, .24, .32], [-.39, .66, -.03, .23, .32], [.35, .7, .12, .26, .3], [-.09, .79, .29, .2, .32], [.14, .76, -.31, .22, .3], [-.2, .52, .22, .14, .32]];
  const round = (seed: number): Crown => ({ seed: 10 + seed, clumps: cloud(seed, 9, .18, .69, .72), size: .09, cards: 2000, heart: .5, trunk: .032 });
  const umb = (seed: number, clumps: number[][]): Crown => ({ seed, clumps, size: .07, cards: 2500, trunk: .032, heart: .56, lean: .11, under: [.34, .41, .56], top: [2.15, 1.92, 1.3] });
  const bigTree = (seed: number): Crown => ({ seed, clumps: cloud(seed, 9, .19, .74, .7), size: .14, heart: .56, cards: 1100, trunk: .062, lean: .07 });
  const T1 = D(30, 42), T2 = D(52, 92), farTree = blobFar(), tintOf = (t: THREE.Texture, k: number) => { const a = t.userData.avg as THREE.Color, g = greyT.userData.avg as THREE.Color; return new THREE.Color(a.r / g.r * k, a.g / g.g * k, a.b / g.b * k); };
  const light = (f: Crown): Crown => q ? f : { ...f, cards: Math.round(f.cards * .6), size: f.size * 1.24 };
  const leafKind = (forms: Crown[], rec: Recipe, tex: THREE.Texture, far: number, solid = .04): Kind => ({ solid, levels: [
    level((q ? forms : forms.slice(0, 1)).map(f => [[crownNear(light(f)), rec, true]]), 0, T1),
    level([[[crownMid(forms[0]), rec, !!q]]], T1, T2),
    level([[[farTree, farR]]], T2, -D(330, 440), tintOf(tex, far)),
  ] });
  const roots = (f: Crown) => { const M = new Mesh(), rnd = random(f.seed + 3); for (let i = 0; i < 7; i++) { const a = i / 7 * TAU + rnd() * .5, d = f.trunk * (3 + rnd() * 2); M.pole(v(0, .09, 0), v(Math.cos(a) * f.trunk * 1.5, .02, Math.sin(a) * f.trunk * 1.5), f.trunk * .75, f.trunk * .45, 5, 1, 0, 0, 5); M.pole(v(Math.cos(a) * f.trunk * 1.5, .02, Math.sin(a) * f.trunk * 1.5), v(Math.cos(a + .2) * d, -.015, Math.sin(a + .2) * d), f.trunk * .45, .006, 5, .9, 0, 0, 5); } return M; };
  const bigTrunk = (f: Crown): Shape => { const M = roots(f), rnd = random(f.seed), knee = v((rnd() - .5) * .12, .3, (rnd() - .5) * .12), top = v(0, .62, 0); M.pole(v(0, -.02, 0), knee, f.trunk * 1.15, f.trunk * .82, 9, 1.15, 0, 0, 5); M.pole(knee, top, f.trunk * .82, f.trunk * .5, 9, 1.15, 0, 0, 5); for (const c of f.clumps.slice(1)) if (rnd() < .75) { const from = knee.clone().lerp(top, rnd()), to = v(c[0] * .85, c[1] - .05, c[2] * .85), el = from.clone().lerp(to, .5).add(v(0, -.05, 0)); M.pole(from, el, f.trunk * .4, f.trunk * .24, 5, 1, 0, 0, 5); M.pole(el, to, f.trunk * .24, .006, 5, 1, 0, .3, 5); } return { g: M.done() }; };
  const darkKind = ((): Kind => { const f = bigTree(15), bare = { ...f, trunk: 0 }, trunk = bigTrunk(f); return { solid: .065, levels: [
    level([[[crownNear(light(bare)), darkR, true], [trunk, mossR, true]]], 0, D(28, 48)),
    level([[[crownMid(bare), darkR, !!q], [trunk, mossR]]], D(28, 48), D(54, 96)),
    level([[[farTree, farR]]], D(54, 96), -D(330, 420), tintOf(darkT, 1.0)),
  ] }; })();
  const cypressFar = (wide: number): Shape => { const M = new Mesh(), rnd = random(5); for (const [y, r, h] of [[.3, wide, .3], [.62, wide * .78, .26], [.86, wide * .45, .15]]) lump(M, rnd, v(0, y, 0), r, h, r, u => .72 + u * .4, 0, .15, .5); return { g: M.done() }; };
  const bush = (seed: number, n = 150, size = .27): Crown => ({ seed, clumps: [[0, .5, 0, .44, .9], [.4, .34, .12, .33, .9], [-.38, .36, -.12, .35, .9], [.02, .32, .4, .3, .9], [-.05, .3, -.4, .3, .9]], size, cards: n, trunk: 0, heart: .62 });
  const farBush = blobFar(true), B1 = D(19, 32);
  const bushKind = (forms: Crown[], rec: Recipe, tex: THREE.Texture, far = .95, to = B1): Kind => ({ levels: [
    level((q ? forms : forms.slice(0, 1)).map(f => [[crownNear(light(f)), rec, !!q]]), 0, to),
    level([[[farBush, farR]]], to, -D(95, 150), tintOf(tex, far)),
  ] });

  const daisyT = cutout(512, 256, (g, rnd) => {
    g.lineCap = 'round';
    for (const [n, r, w, k, turn] of [[13, 90, 15, .84, 0], [13, 84, 14, 1, .24]]) for (let i = 0; i < n; i++) { const a = i / n * TAU + turn + (rnd() - .5) * .14, l = r * (.9 + rnd() * .14); g.fillStyle = rgb(0xf4f4f4, k * (.95 + rnd() * .08)); g.beginPath(); g.ellipse(96 + Math.cos(a) * l * .55, 96 + Math.sin(a) * l * .55, l * .45, w, a, 0, TAU); g.fill(); line(g, 96 + Math.cos(a) * 30, 96 + Math.sin(a) * 30, 96 + Math.cos(a) * l * .84, 96 + Math.sin(a) * l * .84, 2.5, 'rgba(150,150,150,.5)'); }
    g.fillStyle = '#c4861c'; g.beginPath(); g.arc(96, 96, 31, 0, TAU); g.fill(); g.fillStyle = '#f2bc2a'; g.beginPath(); g.arc(93, 92, 26, 0, TAU); g.fill(); for (let i = 0; i < 60; i++) { const a = rnd() * TAU, d = Math.sqrt(rnd()) * 25; g.fillStyle = rnd() < .5 ? '#ffd95a' : '#d99a1e'; g.beginPath(); g.arc(94 + Math.cos(a) * d, 93 + Math.sin(a) * d, 3.4, 0, TAU); g.fill(); }
    for (let i = 0; i < 7; i++) { const x = 240 + (i - 3) * 8; leaf(g, 240 + (i - 3) * 6, 168, -Math.PI / 2 + (x - 240) * .006, 126 - Math.abs(i - 3) * 14, 13, rgb(0xf0f0f0, .82 + (i % 2) * .16)); }
    for (const s of [-1, 0, 1]) leaf(g, 240, 186, -Math.PI / 2 + s * .55, 58, 17, rgb(0x5c8638, .9 + rnd() * .2)); line(g, 240, 186, 240, 254, 9, '#628a3c');
    line(g, 304, 2, 304, 254, 11, '#5e8a38'); line(g, 301, 2, 301, 254, 4, '#8fb456');
    for (let i = 0; i < 26; i++) { const x = 416 + (rnd() - .5) * 110, lean = (x - 416) * .5 + (rnd() - .5) * 60, h = 90 + rnd() * 150; g.strokeStyle = rgb([0x44702c, 0x5a8834, 0x76a042][i % 3], .9 + rnd() * .2); g.lineWidth = 7 + rnd() * 5; g.beginPath(); g.moveTo(416 + (x - 416) * .4, 258); g.quadraticCurveTo(x, 256 - h * .8, x + lean * .6, 256 - h); g.stroke(); }
    for (let i = 0; i < 12; i++) leaf(g, 372 + rnd() * 90, 214 + rnd() * 36, -Math.PI / 2 + (rnd() - .5) * 2.4, 28 + rnd() * 26, 12, rgb(0x5a8a36, .85 + rnd() * .3));
  }, 31);
  const daisyR = leafRec(daisyT, .06, 1, { petal: true });
  const piece = (M: Mesh, pts: [THREE.Vector3, number, number][], n: THREE.Vector3, col: number, sway: number[]) => { const o = M.P.length / 3; pts.forEach(([p, x, y], i) => M.point(p, n, x / 512, 1 - y / 256, col, sway[i])); M.quad(o, o + 1, o + 2, o + 3); };
  const bunch = (seed: number, stems = true): Shape => {
    const M = new Mesh(), rnd = random(seed);
    for (let i = 0; i < 2; i++) { const a = i * 1.6 + rnd(), x = v(Math.cos(a) * .42, 0, Math.sin(a) * .42), h = .34 + rnd() * .14; piece(M, [[x.clone().negate(), 322, 254], [x, 510, 254], [x.clone().setY(h), 510, 40], [x.clone().negate().setY(h), 322, 40]], UP, .95, [0, 0, .8, .8]); }
    for (let i = 0; i < 9; i++) {
      const a = i * 2.39996 + rnd(), d = Math.sqrt((i + .4) / 9) * .46, foot = v(Math.cos(a) * d * .7, -.02, Math.sin(a) * d * .7), h = .42 + rnd() * .56, closed = i % 5 === 4, lean = v((rnd() - .5) * .22, 0, (rnd() - .5) * .22), top = v(Math.cos(a) * d, h * (closed ? .84 : 1), Math.sin(a) * d).add(lean), t = rnd() * TAU, sx = v(Math.cos(t), 0, Math.sin(t));
      const w = sx.clone().multiplyScalar(.02); if (stems) piece(M, [[foot.clone().sub(w), 292, 254], [foot.clone().add(w), 316, 254], [top.clone().add(w), 316, 4], [top.clone().sub(w), 292, 4]], UP, .9, [0, 0, .75, .75]);
      if (closed) { const bw = .06, bh = .15; for (const e of [sx, v(-sx.z, 0, sx.x)]) piece(M, [[top.clone().addScaledVector(e, -bw).add(v(0, -.02, 0)), 196, 196], [top.clone().addScaledVector(e, bw).add(v(0, -.02, 0)), 284, 196], [top.clone().addScaledVector(e, bw).add(v(0, bh, 0)), 284, 40], [top.clone().addScaledVector(e, -bw).add(v(0, bh, 0)), 196, 40]], UP, 1.05, [.75, .75, .85, .85]); continue; }
      const r = .1 + rnd() * .045, tip = .2 + rnd() * .75, n = v(Math.cos(a + (rnd() - .5) * 2) * tip, 1, Math.sin(a + (rnd() - .5) * 2) * tip).normalize(), x = v(0, 0, 1).cross(n).normalize().multiplyScalar(r), z = x.clone().cross(n), spin = rnd() * TAU, X = x.clone().multiplyScalar(Math.cos(spin)).addScaledVector(z, Math.sin(spin)), Z = z.clone().multiplyScalar(Math.cos(spin)).addScaledVector(x, -Math.sin(spin));
      piece(M, [[top.clone().sub(X).sub(Z), 2, 2], [top.clone().add(X).sub(Z), 190, 2], [top.clone().add(X).add(Z), 190, 190], [top.clone().sub(X).add(Z), 2, 190]], n.lerp(UP, .6).normalize(), 1.02 + rnd() * .14, [.8, .8, .8, .8]);
    }
    return { g: M.done() };
  };
  const daisies = [bunch(31), bunch(32)], bare = [bunch(31, false), bunch(32, false)];
  const flowerKind = (petal: number): Kind => ({ levels: [level((q ? daisies : daisies.slice(0, 1)).map(g => [[g, daisyR]]), 0, D(19, 40), new THREE.Color(petal)), level((q ? bare : bare.slice(0, 1)).map(g => [[g, daisyR]]), D(19, 40), -D(48, 90), new THREE.Color(petal))] });

  const fernT = cutout(512, 512, (g, rnd) => { for (let i = 0; i < 22; i++) { const t = i / 22, y = 500 - t * 460, l = 195 * Math.pow(Math.sin(Math.PI * (.14 + t * .84)), .8) + 8; for (const s of [-1, 1]) { leaf(g, 200, y, -1.57 + s * (1.2 - t * .3), l, 17, rgb(0x2a5a32, .85 + rnd() * .3)); leaf(g, 200, y - 3, -1.57 + s * (1.2 - t * .3), l * .93, 9, rgb(t > .6 ? 0x80a44c : 0x598a40, .85 + rnd() * .35)); } } leaf(g, 200, 70, -1.57, 60, 10, rgb(0x8aac54)); line(g, 200, 512, 200, 30, 8, '#4f6a30'); bark(g, rnd, 0x5a4632); }, 12);
  const bladeT = cutout(512, 512, (g, rnd) => { leaf(g, 200, 512, -1.57, 505, 190, rgb(0x4c7432)); leaf(g, 200, 512, -1.57, 495, 120, rgb(0x628a3a)); line(g, 200, 510, 200, 20, 14, rgb(0x8cac58)); for (let i = 0; i < 40; i++) { const y = rnd() * 440 + 30; line(g, 200, y + 40, 200 + (rnd() - .5) * 240, y - 20, 3, 'rgba(160,190,100,.3)'); } bark(g, rnd, 0x5a4632); }, 14);
  const grassT = cutout(512, 512, (g, rnd) => { g.lineCap = 'round'; for (let i = 0; i < 120; i++) { const x = 200 + (rnd() - .5) * 150, lean = (x - 200) * 1.5 + (rnd() - .5) * 170, h = 190 + rnd() * 290 * (1 - Math.abs(x - 200) / 190), col = [0x35562a, 0x456b2e, 0x577d34, 0x6c8e3c, 0x829c48][Math.floor(rnd() * 5)], tx = Math.max(14, Math.min(386, 200 + lean)), ty = 512 - h + Math.abs(lean) * .34, w = 7 + rnd() * 7; g.fillStyle = rgb(col, .9 + rnd() * .2); g.beginPath(); g.moveTo(x - w, 516); g.quadraticCurveTo(x - w * .5 + (tx - x) * .2, 512 - h * 1.06, tx, ty); g.quadraticCurveTo(x + w * .5 + (tx - x) * .2, 512 - h * .9, x + w, 516); g.fill(); } }, 15);
  const plumeT = cutout(512, 512, (g, rnd) => { g.lineCap = 'round'; for (let i = 0; i < 60; i++) { const x = 200 + (rnd() - .5) * 180; leaf(g, x, 516, -1.57 + (x - 200) / 200 + (rnd() - .5) * .5, 150 + rnd() * 180, 6 + rnd() * 4, rgb(rnd() < .5 ? 0x6e8c40 : 0x92a052, .85 + rnd() * .3)); } for (let i = 0; i < 17; i++) { const x = 200 + (rnd() - .5) * 300, y = 60 + rnd() * 190, lean = (x - 200) * .25; g.strokeStyle = rgb(0xaaa468, .9 + rnd() * .2); g.lineWidth = 4; g.beginPath(); g.moveTo(200 + (x - 200) * .3, 512); g.quadraticCurveTo(200 + (x - 200) * .6, y + 140, x, y + 50); g.stroke(); for (let k = 0; k < 40; k++) { const t = rnd(), px = x + lean * (t - .5) * -1, py = y + 60 - t * 110; line(g, px, py, px + (rnd() - .5) * 24, py - 10 - rnd() * 18, 4.5, rgb(rnd() < .4 ? 0xf4ecd2 : 0xdcd2a8, .92 + rnd() * .14)); } } }, 16);
  const padT = cutout(256, 256, (g, rnd) => { g.fillStyle = '#4f8a50'; g.beginPath(); g.moveTo(128, 128); g.arc(128, 128, 124, .28, TAU - .22); g.fill(); g.fillStyle = '#6aa45c'; g.beginPath(); g.moveTo(128, 128); g.arc(128, 128, 104, .34, TAU - .3); g.fill(); for (let i = 0; i < 13; i++) { const a = .4 + i / 13 * 5.6; line(g, 128, 128, 128 + Math.cos(a) * 114, 128 + Math.sin(a) * 114, 3.5, 'rgba(190,225,150,.55)'); } blotches(g, 256, 256, rnd, 0, 1, 2, 0); }, 17);
  const fernR = leafRec(fernT, .035, .8), bladeR = leafRec(bladeT, .012, .8), grassR = leafRec(grassT, .08, .9), plumeR = leafRec(plumeT, .12, .95), padR = leafRec(padT, 0, .9);
  const small = (shapes: [Shape, Recipe][][], phone: number, computer: number): Kind => ({ levels: [level(shapes, 0, -D(phone, computer))] });
  const S = (M: Mesh): Shape => ({ g: M.done() });
  const pads = (seed: number): [Shape, Recipe][] => { const M = new Mesh(), F = new Mesh(), rnd = random(seed); for (let i = 0; i < 5; i++) { const a = i * 2.4, d = i ? .28 + rnd() * .2 : 0, c = v(Math.cos(a) * d, .012 + i * .003, Math.sin(a) * d), r = .14 + rnd() * .11, turn = rnd() * TAU, k = M.P.length / 3; for (const [x0, y0] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const x = (x0 * Math.cos(turn) - y0 * Math.sin(turn)) * r, z = (x0 * Math.sin(turn) + y0 * Math.cos(turn)) * r; M.point(c.clone().add(v(x, 0, z)), UP, (x0 + 1) / 2, (y0 + 1) / 2, .85 + rnd() * .3, 0); } M.quad(k, k + 3, k + 2, k + 1); } for (let i = 0; i < 9; i++) { const a = i / 9 * TAU, x = v(Math.cos(a), .75, Math.sin(a)).normalize(), side = v(-Math.sin(a), 0, Math.cos(a)).multiplyScalar(.035), base = v(.05, .02, .03), k = F.P.length / 3; F.point(base, UP, 0, 0, new THREE.Color(1, .85, .9), 0); F.point(base.clone().addScaledVector(x, .07).add(side), UP, 0, 0, new THREE.Color(1, .6, .75), 0); F.point(base.clone().addScaledVector(x, .13), UP, 0, 0, new THREE.Color(1, .92, .95), 0); F.point(base.clone().addScaledVector(x, .07).sub(side), UP, 0, 0, new THREE.Color(1, .6, .75), 0); F.quad(k, k + 1, k + 2, k + 3); } return [[S(M), padR], [S(F), plainR]]; };

  const palmT = cutout(512, 512, (g, rnd) => { g.lineCap = 'round'; const X = 200; for (let i = 0; i < 27; i++) { const t = i / 27, y = 488 - t * 446, l = 200 * Math.pow(Math.sin(Math.PI * (.17 + t * .76)), .6); for (const s of [-1, 1]) { const a = -1.57 + s * (1.12 - t * .5 + (rnd() - .5) * .1), c = [0x76889e, 0x8c9eb0, 0xa2b0bc, 0xac9cb4, 0xc4a4bc][Math.floor(rnd() * 5)], yy = y + rnd() * 6, L = l * (.86 + rnd() * .2); leaf(g, X, yy, a, L, 11 + rnd() * 3, rgb(c, .86 + rnd() * .26)); line(g, X, yy, X + Math.cos(a) * L * .8, yy + Math.sin(a) * L * .8, 2.5, 'rgba(205,220,245,.55)'); } } leaf(g, X, 70, -1.57, 68, 12, rgb(0x9ab0cc)); line(g, X, 512, X, 24, 11, '#9a7496'); bark(g, rnd, 0x8a4a62); for (let y = 8; y < 512; y += 34) { line(g, 420, y, 512, y + 5, 11, 'rgba(50,16,34,.6)'); line(g, 420, y + 10, 512, y + 15, 5, 'rgba(255,190,200,.35)'); } }, 13);
  const palmR = recipe(() => new THREE.MeshLambertMaterial({ map: palmT, emissiveMap: palmT, emissive: 0x30304a, alphaTest: .5, alphaToCoverage: true, side: THREE.DoubleSide, vertexColors: true }), { power: .02, under: .74 });
  const beadRec: Recipe = (() => {
    const made = new Map<string, { m: THREE.Material }>();
    return (from, to) => { const k = from + '|' + to; let r = made.get(k); if (r) return r;
      const m = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }), far = Math.abs(to);
      m.onBeforeCompile = s => { s.uniforms.uTime = ctx.uTime; s.uniforms.uWind = ctx.uWind; s.uniforms.uFar = { value: far };
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aSway; uniform float uTime, uWind, uFar; varying vec2 vDot; varying float vShow;').replace('#include <project_vertex>', `vec3 base = transformed; vec4 mvPosition = vec4( base, 1.0 ); float grow = 1.0; vShow = 1.0;
          #ifdef USE_INSTANCING
          { vec2 o = instanceMatrix[3].xz; float w = sin( uTime * 1.3 + o.x * .3 + o.y * .23 + position.y * 2. ) * .65 + sin( uTime * 2.9 + o.x + position.x * 9. + position.z * 7. ) * .35; mvPosition.xz += vec2( .8, .45 ) * w * aSway * .02 * uWind; grow = length( instanceMatrix[0].xyz ); mvPosition = instanceMatrix * mvPosition; vShow = 1.0 - smoothstep( uFar * .8, uFar, distance( o, cameraPosition.xz ) ); }
          #endif
          mvPosition = modelViewMatrix * mvPosition; vDot = uv; mvPosition.xy += uv * normal.x * grow * vShow; gl_Position = projectionMatrix * mvPosition;`);
        s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vDot; varying float vShow;').replace('#include <color_fragment>', '#include <color_fragment>\n { float d = length( vDot ); diffuseColor.rgb *= 1.25 + 1.1 * smoothstep( .5, .0, d ); diffuseColor.a = ( smoothstep( .46, .3, d ) + .42 * smoothstep( 1.0, .2, d ) ) * vShow; }'); };
      m.customProgramCacheKey = () => 'beads'; made.set(k, r = { m }); return r; };
  })();
  const bead = (M: Mesh, p: THREE.Vector3, r: number, col: THREE.Color, sway: number) => { const o = M.P.length / 3, n = v(r, 0, 0); for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) M.point(p, n, x, y, col, sway); M.quad(o, o + 1, o + 2, o + 3); };
  const palm = (seed: number): [Shape, Recipe, boolean?][] => {
    const M = new Mesh(), B = new Mesh(), rnd = random(seed), lean = .1 + rnd() * .08; let a = v(0, -.02, 0);
    for (let i = 1; i <= 7; i++) { const t = i / 7, b = v(Math.sin(t * 2.1) * lean, t * .76, 0); M.pole(a, b, .056 - i * .0042 + (i === 1 ? .018 : .006), .052 - i * .0042, 7, .9 + (i % 2) * .34); a = b; }
    const top = a;
    lump(M, rnd, top, .06, .07, .06, u => .8 + u * .3, 0, .2, 0);
    for (let i = 0; i < 19; i++) {
      const t = i * 2.39996 + rnd() * .3, up = 1.3 - i * .082, d = v(Math.cos(t), up, Math.sin(t)).normalize(), side = v(-Math.sin(t), 0, Math.cos(t)), l = .42 + rnd() * .1, droop = .27 + rnd() * .12, o = M.P.length / 3, at = (k: number) => top.clone().addScaledVector(d, l * k).add(v(0, -droop * k * k, 0)), shade = .84 + (1 - i / 19) * .5;
      for (let j = 0; j <= 4; j++) { const k = j / 4, W = .15 * Math.sin(Math.PI * (.14 + k * .78)); for (const s of [-1, 0, 1]) { const p = at(k).addScaledVector(side, s * W * .8); if (s) p.y -= W * (.34 + k * .45); M.point(p, v(Math.cos(t) * .45 - Math.sin(t) * s * .4, 1, Math.sin(t) * .45 + Math.cos(t) * s * .4).normalize(), .01 + (s + 1) * .38, .01 + k * .98, shade * (.72 + k * .5) * (s ? .86 : 1.14), k * .8); } if (j) { const m = o + j * 3; M.quad(m - 3, m, m + 1, m - 2); M.quad(m - 2, m + 1, m + 2, m - 1); } }
      if (i > 5 && i % 2) { const from = at(.55 + rnd() * .4), len = .12 + rnd() * .2, count = 5 + Math.floor(rnd() * 4); M.pole(from, from.clone().add(v(0, -len, 0)), .0008, .0008, 3, new THREE.Color(.5, .7, .8), .5, 1); const col = i % 4 === 1 ? new THREE.Color(1, .76, .38) : new THREE.Color(.45, .9, .86); for (let k = 0; k < count; k++) bead(B, from.clone().add(v(0, -len * (k + 1) / count, 0)), k === count - 1 ? .02 : .0125, col, .4 + (k + 1) / count * .6); }
    }
    return [[S(M), palmR, true], [S(B), beadRec]];
  };

  const boulderOf = (() => { const made = new Map<string, Shape>(); return (seed: number, moss: boolean, detail: number): Shape => { const k = seed + '|' + moss + '|' + detail; return made.get(k) ?? made.set(k, { g: boulder(seed, moss, detail) }).get(k)!; }; })();
  const rockKind = (seed: number, moss: boolean, seed2?: number): Kind => q ? { levels: [
    level((seed2 ? [seed, seed2] : [seed]).map(s => [[boulderOf(s, moss, 3), stoneR, true]]), 0, 30),
    level([[[boulderOf(seed, moss, 1), stoneR]]], 30, 84),
    level([[[boulderOf(seed, moss, 0), stoneR]]], 84, -300),
  ] } : { levels: [level([[[boulderOf(seed, moss, 3), stoneR]]], 0, 18), level([[[boulderOf(seed, moss, 1), stoneR]]], 18, -150)] };
  const cyp = (seed: number, wide: number, n: number, size: number): Shape => ({ g: cypress(seed, wide, n, size) });
  const K: Record<string, Kind> = {
    fir0: firKind([firA, firA2], farFir, 0xffffff), fir1: firKind([firB], farFir, 0xf2f6ee), fir2: firKind(q ? [firA2, firA] : [firA], farFir, 0xd8f0ff), fir3: firKind([firC], farHigh, 0xffffff, .032),
    tree0: leafKind([round(1), round(2)], leafR, leafT, 1.05),
    tree1: leafKind([umb(13, umbrella), umb(17, umbrella2)], clipR, clipT, 1.1),
    tree2: leafKind([{ seed: 14, clumps: cloud(5, 7, .21, .66, .8), size: .1, cards: 1400, trunk: .032 }], blossomR, blossomT, 1),
    tree3: darkKind,
    tree4: { solid: .08, levels: [level([[[cyp(41, .15, 190, .085), cypR, true]]], 0, D(34, 46)), level([[[cypressFar(.14), cypR]]], D(34, 46), -D(290, 420), new THREE.Color(1, 1, 1))] },
    bush0: bushKind([bush(21), bush(25)], leafR, leafT),
    bush1: bushKind([{ seed: 22, clumps: [[0, .48, 0, .48, 1]], size: .15, cards: 800, trunk: 0, heart: .86, under: [.45, .52, .55], top: [1.5, 1.42, 1] }], clipR, clipT, 1.05, D(22, 40)),
    bush2: bushKind([{ seed: 23, clumps: [[0, .5, 0, .4, .9], [.34, .36, .1, .3, .9], [-.32, .38, -.1, .32, .9], [0, .3, .36, .28, .9], [.08, .66, -.14, .24, 1]], size: .25, cards: 160, trunk: 0 }], gorseR, gorseT),
    bush3: bushKind([bush(24, 120)], blossomR, blossomT),
    bush4: { levels: [level([[[cyp(43, .2, 120, .13), cypR, !!q]]], 0, D(24, 40)), level([[[cypressFar(.2), cypR]]], D(24, 40), -D(110, 170))] },
    palm: { solid: .04, levels: [level((q ? [31, 32] : [31]).map(palm), 0, -D(180, 260))] },
    fern0: small([[[S(rosette(1, 11, 1.35, .28, .46, 4, .7)), fernR]], [[S(rosette(8, 9, 1.7, .26, .5, 4, .72)), fernR]]], 46, 70),
    fern1: small([[[S(sheaf(2, 3, .7, .25, .2)), grassR]], [[S(rosette(2, 14, 3.4, .055, .1, 3, .95)), fernR]]], 55, 80),
    fern2: small([[[S(rosette(3, 14, 1.3, .3, .14, 3, .72)), bladeR]]], 60, 90),
    fern3: small([pads(1), pads(2)], 60, 90),
    tuft: small([[[S(sheaf(4, 4, .95, .25, .2)), grassR]]], 46, 75),
    plume: small([[[S(sheaf(5, 3, .95, .2, .16)), plumeR]]], 55, 90),
    f0: flowerKind(0xffce2c), f1: flowerKind(0xfffdf6), f2: flowerKind(0xff9038), f3: flowerKind(0x98a8f8), f4: flowerKind(0xae5cd8), f5: flowerKind(0xf884b4),
    rock0: rockKind(1, false, 2), rock1: rockKind(q ? 3 : 1, false), rock2: rockKind(4, true),
    log: { levels: [level([[[{ g: fallen(1) }, solidRec({ map: barkMoss }), true]], [[{ g: fallen(2) }, solidRec({ map: barkMoss }), true]]], 0, -D(95, 140))] },
  };

  const all = new Map<string, Lot>(), CELL = 34;
  let drawn = 0, turn = 0, stream = random(77);
  const rnd = () => { drawn++; return stream(); };
  const seek = (n: number) => { stream = random(77); for (let i = 0; i < n; i++) stream(); drawn = n; };
  const Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), AX = v(), MM = new THREE.Matrix4(), CC = new THREE.Color();
  const put = (k: string, x: number, z: number, o: PlantOpt, s: V3 | number, c = 0xffffff, lean = 0) => {
    const kind = K[k]; if (!kind) return;
    const y = o.y ?? ctx.height(x, z), sc: V3 = typeof s === 'number' ? [s, s, s] : s; if (kind.solid) ctx.solid.circle(x, z, kind.solid * sc[1] + .05, y - 1, y + 3);
    const variants = kind.levels[0].parts.length, va = variants > 1 ? Math.floor(Math.abs(x * 7.31 + z * 3.17)) % variants : 0, key = k + '|' + va + '|' + Math.floor(x / CELL) + '|' + Math.floor(z / CELL);
    let lot = all.get(key); if (!lot) all.set(key, lot = { kind, variant: va, list: [], mats: null!, cols: [], at: null!, x0: 0, x1: 0, z0: 0, z1: 0, x: 0, y: 0, z: 0, rad: 0, bits: 0, whole: 0 });
    lot.list.push([x, y, z, sc[0], sc[1], sc[2], o.r ?? rnd() * TAU, lean, o.tint ?? c]);
  };
  const vary = (a: number, b: number) => { const k = a + rnd() * (b - a); return new THREE.Color(k * (.93 + rnd() * .16), k, k * (.9 + rnd() * .18)).getHex(); };
  const stand = (x: number, z: number) => Math.sin(x * .061 + Math.sin(z * .047) * 2.2) * Math.sin(z * .053 - x * .019);

  const hedges: { x: number; z: number; w: number; h: number; d: number; r: number; y: number; kind: number; turn: number }[] = [];
  let clones: THREE.BufferGeometry[] = [];
  const hedgeT = (() => {
    const t = cutout(512, 256, (g, rnd) => {
      for (let i = 0; i < 80; i++) { const a = rnd() * TAU, d = Math.sqrt(rnd()) * 92 * (.62 + .38 * Math.abs(Math.sin(a * 3.5 + 1))), x = 128 + Math.cos(a) * d, y = 128 + Math.sin(a) * d, l = 28 + rnd() * 20; leaf(g, x - Math.cos(a) * l * .4, y - Math.sin(a) * l * .4, a + (rnd() - .5) * 1.6, l, l * .46, rgb([0x5a7430, 0x7e9840, 0x9cb04c, 0xbcc866][Math.min(3, Math.floor(rnd() * 3 + (y < 100 ? 1 : 0)))], .88 + rnd() * .24)); }
      g.fillStyle = rgb(0x4a5c2a); g.fillRect(256, 0, 256, 256);
      for (let i = 0; i < 1500; i++) { const x = 256 + rnd() * 256, y = rnd() * 256, a = rnd() * TAU, l = 9 + rnd() * 8, col = rgb(i < 500 ? 0x627c32 : i < 1150 ? 0x879e42 : 0xb0c05c, .86 + rnd() * .28); for (const oy of [0, y > 232 ? -256 : y < 24 ? 256 : 0]) leaf(g, x, y + oy, a, l, l * .46, col); }
    }, 23);
    t.wrapT = THREE.RepeatWrapping; return t;
  })();
  const HEDGE_END = D(130, 230), hedgeR = recipe(() => new THREE.MeshLambertMaterial({ map: hedgeT, alphaTest: .5, alphaToCoverage: true, side: THREE.DoubleSide, vertexColors: true }), { under: .75 })(0, -HEDGE_END);
  const column = (M: Mesh, hr: Rnd, at: (x: number, y: number, z: number) => THREE.Vector3, turn: (n: THREE.Vector3) => THREE.Vector3, cx: number, cz: number, rx: number, rz: number, H: number, dark: boolean) => {
    const sides = q ? 8 : 6, rows = q ? [[0, .9], [.3, 1.02], [.66, 1.0], [.88, .86], [1, .46]] : [[0, .92], [.5, 1.03], [.86, .88], [1, .48]], first = M.P.length / 3, ph = hr() * TAU, k = .9 + hr() * .2;
    const col = (t: number, u: number) => { const light = (dark ? .16 + Math.max(0, t - .55) * 1.1 : .62 + t * .7) * u * k; return dark ? new THREE.Color(light * .9, light * .96, light * 1.3) : new THREE.Color(light * 1.16, light * 1.1, light * 1.0); };
    rows.forEach(([t, r]) => { for (let s = 0; s <= sides; s++) { const a = s / sides * TAU + ph, ca = Math.cos(a), sa = Math.sin(a), joint = 1 - .3 * Math.pow(Math.abs(ca), 3), bump = 1 + Math.sin(a * 3 + t * 9 + ph) * .05; M.point(at(cx + ca * rx * r * bump, t * H, cz + sa * rz * r * bump), turn(v(ca, t > .8 ? 1.2 : .3, sa).normalize()), .52 + .46 * Math.abs((s / sides * 2 + ph) % 2 - 1), t * H / 1.1, col(t, t > .9 ? 1.1 : joint), 0); } });
    for (let j = 1; j < rows.length; j++) for (let s = 0; s < sides; s++) { const a = first + (j - 1) * (sides + 1) + s, b = a + sides + 1; M.quad(a, b, b + 1, a + 1); }
    const top = M.point(at(cx, H * 1.04, cz), turn(v(0, 1, 0)), .75, H / 1.1, col(1, 1.12), 0), last = first + (rows.length - 1) * (sides + 1); for (let s = 0; s < sides; s++) M.tri(top, last + s + 1, last + s);
    const n = Math.round((rx + rz) * (H + .5) * D(17, 36));
    for (let i = 0; i < n; i++) {
      const crown = i < n * .22, a = hr() * TAU, t = crown ? .92 + hr() * .12 : hr(), ca = Math.cos(a), sa = Math.sin(a), r = crown ? Math.sqrt(hr()) * .9 : 1.02 + (hr() - .5) * .12, p = at(cx + ca * rx * r, Math.max(.06, t * H + (crown ? (hr() - .5) * .08 : 0)), cz + sa * rz * r), nn = v(ca + (hr() - .5) * .8, (crown ? 1 : .15) + (hr() - .5) * .6, sa + (hr() - .5) * .8).normalize(), x = v(hr() - .5, hr() - .5, hr() - .5).cross(nn).normalize(), y = nn.clone().cross(x), size = (.2 + hr() * .12) * D(1.3, 1), X = turn(x), Y = turn(y), o = M.P.length / 3, c = col(Math.min(1, t), (crown ? 1.18 : 1.08 - .3 * Math.pow(Math.abs(ca), 3)) * (.86 + hr() * .28)), N = turn(v(ca * .8, crown ? 1.1 : .45, sa * .8).normalize()), P = v();
      for (const [u, w] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { P.copy(p).addScaledVector(X, (u - .5) * size).addScaledVector(Y, (w - .5) * size); M.point(P, N, .01 + u * .48, .02 + w * .96, c, 0); }
      M.quad(o, o + 1, o + 2, o + 3);
    }
  };
  const wall = (M: Mesh, hr: Rnd, h: (typeof hedges)[number]) => {
    const c = Math.cos(h.r), s = Math.sin(h.r), turn = (p: THREE.Vector3) => v(p.x * c + p.z * s, p.y, -p.x * s + p.z * c), at = (x: number, y: number, z: number) => turn(v(x, y, z)).add(v(h.x, h.y, h.z));
    const nx = Math.max(1, Math.round(h.w / .62)), nz = Math.max(1, Math.round(h.d / .62)), sx = h.w / nx, sz = h.d / nz;
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
      if (i > 0 && i < nx - 1 && j > 0 && j < nz - 1) continue;
      column(M, hr, at, turn, -h.w / 2 + sx * (i + .5) + (hr() - .5) * .06, -h.d / 2 + sz * (j + .5) + (hr() - .5) * .06, sx * .66, sz * .66, h.h * (.94 + hr() * .1), h.kind === 1);
    }
    if (nx > 2 && nz > 2) { const y = h.h * .93, ix = h.w / 2 - sx * .6, iz = h.d / 2 - sz * .6, o = M.P.length / 3; for (const [x, z] of [[-ix, iz], [ix, iz], [ix, -iz], [-ix, -iz]]) M.point(at(x, y, z), UP, .52 + (x > 0 ? .46 : 0), z > 0 ? 0 : 1, h.kind === 1 ? .5 : 1.1, 0); M.quad(o, o + 1, o + 2, o + 3); }
  };
  let herds: Herd[] = [], lots: Lot[] = [], hedgeMeshes: THREE.Mesh<THREE.BufferGeometry>[] = [], lotUses: Herd[][][] = [];
  const frustum = new THREE.Frustum(), PV = new THREE.Matrix4(), ball = new THREE.Sphere(), last = v(1e9, 0, 0);
  const api: Plants & { readonly drawn: number; seek(n: number, order: number): void } = {
    fir(x, z, o = {}) {
      const own = o.s === undefined, far = stand(x, z), s = (o.s ?? 9 + rnd() * 6), w = s * (.82 + rnd() * .38), k = .84 + rnd() * .3 + far * .12, warm = (rnd() - .5) * .26 + stand(z * .7, x * 1.3) * .2;
      put('fir' + (o.kind ?? 0), x, z, o, [w, s * (own ? .9 + rnd() * .3 : 1), w], new THREE.Color(k * (1 + warm), k, k * (1 - warm * .9)).getHex(), (rnd() - .5) * (rnd() < .08 ? .16 : .06));
    },
    tree(x, z, o = {}) { const s = o.s ?? 7 + rnd() * 4; put('tree' + (o.kind ?? 0), x, z, o, s, vary(.9, 1.1)); },
    bush(x, z, o = {}) { put('bush' + (o.kind ?? 0), x, z, o, o.s ?? 1, vary(.88, 1.1)); },
    hedge(x, z, w, h, d, r = 0, y, kind = 0) { hedges.push({ x, z, w, h, d, r, y: y ?? ctx.height(x, z), kind, turn }); ctx.solid.box(x, z, w, d, r); },
    palm(x, z, o = {}) { put('palm', x, z, o, o.s ?? 8, vary(.88, 1.1)); },
    fern(x, z, o = {}) { const k = o.kind ?? 0; put('fern' + k, x, z, o, (o.s ?? .8) * (k === 3 ? 1 : 1.35), vary(.86, 1.14)); },
    tuft(x, z, o = {}) { put(o.kind === 1 ? 'plume' : 'tuft', x, z, o, o.s ?? .8, vary(.88, 1.12)); },
    flowers(x, z, o = {}) {
      const r = o.s ?? 1.5, k = o.kind ?? 0, n = Math.max(2, Math.round(r * r * 3.2));
      for (let i = 0; i < n; i++) { const a = rnd() * TAU, d = Math.sqrt(rnd()) * r, size = (.46 + rnd() * .3) * (1.15 - d / r * .3); put('f' + k, x + Math.cos(a) * d, z + Math.sin(a) * d, { y: o.y }, [size, size * (.8 + rnd() * .4), size], vary(.94, 1.06)); }
    },
    rock(x, z, o = {}) { const s = o.s ?? 1, k = o.kind ?? 0; put('rock' + k, x, z, o, [s * (.85 + rnd() * .35), s * (.7 + rnd() * .4), s * (.85 + rnd() * .35)], k === 1 ? 0xbf6a4c : k === 2 ? 0xa6a694 : 0xb4aa9c); if (s > .7) ctx.solid.circle(x, z, s * .42, -99, ctx.height(x, z) + s * .5); },
    log(x, z, o = {}) { const s = o.s ?? 4; put('log', x, z, o, s); ctx.solid.box(x, z, s, s * .16, o.r ?? 0); },
    get drawn() { return drawn; }, seek(n: number, order: number) { seek(n); turn = order; },
    finish() {
      for (const h of herds) { ctx.scene.remove(h.mesh); h.mesh.dispose(); }
      for (const m of hedgeMeshes) { ctx.scene.remove(m); m.geometry.dispose(); }
      for (const g of clones) g.dispose();
      herds = []; lots = []; hedgeMeshes = []; clones = []; last.set(1e9, 0, 0); for (const l of all.values()) l.bits = l.whole = 0;
      const parts = new Map<string, Herd>(), geos = new Set<THREE.BufferGeometry>();
      const herd = (p: Part, name: string) => {
        const key = p.g.uuid + '|' + p.m.uuid; let h = parts.get(key); if (h) return h;
        const g = geos.has(p.g) ? p.g.clone() : p.g; if (g !== p.g) clones.push(g); geos.add(p.g);
        const mesh = new THREE.InstancedMesh(g, p.m, 1); mesh.name = name; mesh.frustumCulled = false; mesh.visible = false;
        if (p.depth) { const proxy = p.proxy!; mesh.castShadow = mesh.receiveShadow = true; mesh.customDepthMaterial = p.depth; mesh.userData.proxy = proxy; mesh.onBeforeShadow = () => g.setDrawRange(0, proxy); mesh.onAfterShadow = () => g.setDrawRange(0, Infinity); }
        parts.set(key, h = { mesh, members: [], dirty: true }); herds.push(h); ctx.scene.add(mesh); return h;
      };
      const uses = new Map<Lot, Herd[][]>();
      for (const [key, lot] of all) {
        const n = lot.list.length, name = key.split('|')[0]; lot.mats = new Float32Array(n * 16); lot.at = new Float32Array(n * 2);
        const tints = lot.kind.levels.map(l => l.tint ?? null); lot.cols = [];
        const plain = new Float32Array(n * 3);
        let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, z0 = 1e9, z1 = -1e9, big = 0;
        lot.list.forEach(([x, y, z, sx, sy, sz, r, lean, c], j) => {
          Q.setFromAxisAngle(UP, r); if (lean) Q.premultiply(Q2.setFromAxisAngle(AX.set(Math.cos(r * 3.1), 0, Math.sin(r * 3.1)), lean));
          MM.compose(v(x, y, z), Q, v(sx, sy, sz)); MM.toArray(lot.mats, j * 16); CC.set(c).toArray(plain, j * 3); lot.at[j * 2] = x; lot.at[j * 2 + 1] = z;
          x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); y0 = Math.min(y0, y); y1 = Math.max(y1, y + sy); big = Math.max(big, sx, sz);
        });
        for (const t of tints) { if (!t) { lot.cols.push(plain); continue; } const a = plain.slice(); for (let i = 0; i < a.length; i += 3) { a[i] *= t.r; a[i + 1] *= t.g; a[i + 2] *= t.b; } lot.cols.push(a); }
        lot.x0 = x0; lot.x1 = x1; lot.z0 = z0; lot.z1 = z1; lot.x = (x0 + x1) / 2; lot.y = (y0 + y1) / 2; lot.z = (z0 + z1) / 2; lot.rad = Math.hypot(x1 - x0, y1 - y0, z1 - z0) / 2 + big * .45;
        uses.set(lot, lot.kind.levels.map((l, i) => (l.parts[lot.variant] ?? l.parts[0]).map(p => { const h = herd(p, name); h.members.push({ lot, level: i }); return h; }))); lots.push(lot);
      }
      for (const h of herds) { const n = h.members.reduce((s, m) => s + m.lot.list.length, 0); h.mesh.instanceMatrix = new THREE.InstancedBufferAttribute(new Float32Array(n * 16), 16); h.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3); h.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); h.mesh.count = 0; }
      lotUses = lots.map(l => uses.get(l)!);
      if (hedges.length) {
        const by = new Map<string, typeof hedges>(); for (const h of [...hedges].sort((a, b) => a.turn - b.turn)) { const k = Math.floor(h.x / 60) + '|' + Math.floor(h.z / 60); (by.get(k) ?? by.set(k, []).get(k)!).push(h); }
        const hr = random(5);
        for (const l of by.values()) { const M = new Mesh(); for (const h of l) wall(M, hr, h); const g = M.done(); g.computeBoundingSphere(); const m = new THREE.Mesh(g, hedgeR.m); m.customDepthMaterial = hedgeR.depth; m.receiveShadow = true; m.name = 'hedges'; ctx.scene.add(m); hedgeMeshes.push(m); }
      }
    },
    update() {
      const cam = ctx.camera; cam.updateMatrixWorld(); frustum.setFromProjectionMatrix(PV.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
      const p = cam.position; eye.value.copy(p);
      const moved = Math.hypot(p.x - last.x, p.z - last.z) > STEP; if (moved) last.copy(p);
      for (const m of hedgeMeshes) { const b = m.geometry.boundingSphere!, d = Math.hypot(b.center.x - p.x, b.center.z - p.z) - b.radius; m.visible = d < HEDGE_END; m.castShadow = d < D(34, 70); }
      for (let i = 0; i < lots.length; i++) {
        const l = lots[i], L = l.kind.levels, reach = L[L.length - 1].to;
        const dmin = Math.hypot(Math.max(l.x0 - p.x, 0, p.x - l.x1), Math.max(l.z0 - p.z, 0, p.z - l.z1));
        let bits = 0, whole = 0;
        if (dmin < reach) {
          ball.center.set(l.x, l.y, l.z); ball.radius = l.rad + 3;
          if (dmin < 14 || frustum.intersectsSphere(ball)) {
            const dmax = Math.hypot(Math.max(Math.abs(p.x - l.x0), Math.abs(p.x - l.x1)), Math.max(Math.abs(p.z - l.z0), Math.abs(p.z - l.z1)));
            for (let k = 0; k < L.length; k++) {
              const from = L[k].from ? L[k].from - BAND - STEP : -1, to = L[k].to + (k < L.length - 1 ? BAND : 0) + STEP;
              if (dmax >= from && dmin <= to) { bits |= 1 << k; if (dmin >= from && dmax <= to) whole |= 1 << k; }
            }
          }
        }
        const change = (bits ^ l.bits) | (whole ^ l.whole) | (moved ? (bits & ~whole) | (l.bits & ~l.whole) : 0);
        if (change) { const u = lotUses[i]; for (let k = 0; k < L.length; k++) if (change & (1 << k)) for (const h of u[k]) h.dirty = true; l.bits = bits; l.whole = whole; }
      }
      for (const h of herds) if (h.dirty) {
        h.dirty = false; let n = 0; const M = h.mesh.instanceMatrix, C = h.mesh.instanceColor!, MA = M.array as Float32Array, CA = C.array as Float32Array;
        for (const { lot: l, level: k } of h.members) {
          if (!(l.bits & (1 << k))) continue;
          const cols = l.cols[k];
          if (l.whole & (1 << k)) { MA.set(l.mats, n * 16); CA.set(cols, n * 3); n += l.list.length; continue; }
          const L = l.kind.levels, from = L[k].from ? L[k].from - BAND - STEP : -1, to = L[k].to + (k < L.length - 1 ? BAND : 0) + STEP;
          for (let j = 0; j < l.list.length; j++) {
            const d = Math.hypot(l.at[j * 2] - last.x, l.at[j * 2 + 1] - last.z); if (d < from || d > to) continue;
            for (let e = 0; e < 16; e++) MA[n * 16 + e] = l.mats[j * 16 + e]; CA[n * 3] = cols[j * 3]; CA[n * 3 + 1] = cols[j * 3 + 1]; CA[n * 3 + 2] = cols[j * 3 + 2]; n++;
          }
        }
        h.mesh.count = n; h.mesh.visible = n > 0; if (n) { M.clearUpdateRanges(); M.addUpdateRange(0, n * 16); C.clearUpdateRanges(); C.addUpdateRange(0, n * 3); M.needsUpdate = C.needsUpdate = true; }
      }
    },
  };
  return api;
}
