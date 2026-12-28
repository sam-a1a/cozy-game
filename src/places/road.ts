import * as THREE from 'three';
import type { Ctx, PlaceModule, V3 } from '../core/ctx';
import { PLACES, ROADS, ROAD_W, WALK_W } from '../core/map';
import { noise, roadAt } from '../core/terrain';
import { Batch, paintMat, shinyMat, softBox } from '../kit/build';
import { blotches, paint, rgb, sign, tiles } from '../kit/paint';

const S = PLACES.road, PI = Math.PI;
type Rnd = () => number;

export const grain = () => paint('road grain', 512, 512, (g, w, h, rnd) => {
  g.fillStyle = '#ece7de'; g.fillRect(0, 0, w, h); blotches(g, w, h, rnd, 40, 30, 130, .06, '90,60,40', '255,255,255');
  for (let i = 0; i < 150; i++) { const x = rnd() * w, d = rnd() < .68; g.strokeStyle = d ? `rgba(70,40,20,${.05 + rnd() * .14})` : `rgba(255,250,235,${.1 + rnd() * .25})`; g.lineWidth = 1 + rnd() * 3.5; const f = 1 + Math.floor(rnd() * 2), a = 1 + rnd() * 5, q = rnd() * 6.28; for (const o of [-w, 0, w]) { g.beginPath(); for (let y = 0; y <= h; y += 16) { const X = o + x + Math.sin(y / h * 6.283 * f + q) * a; y ? g.lineTo(X, y) : g.moveTo(X, y); } g.stroke(); } }
  for (let k = 0; k < 7; k++) { const x = 20 + rnd() * (w - 40), y = 30 + rnd() * (h - 60); for (let r = 9; r > 1; r -= 2.4) { g.strokeStyle = `rgba(80,42,20,${.34 - r * .022})`; g.lineWidth = 2; g.beginPath(); g.ellipse(x, y, r * .6, r * 1.5, 0, 0, 7); g.stroke(); } }
}, { metres: 1.3 });

let low = false;
export function detail(quality: number) { low = quality === 0; }
export function grainBox(w: number, h: number, d: number, bevel = .018, metres = 1.3, shift = 0) {
  const soft = bevel > 0 && Math.min(w, h, d) >= .07 && Math.max(w, h, d) >= (low ? 4 : 1.2), g = soft ? softBox(w, h, d, bevel) : new THREE.BoxGeometry(w, h, d).toNonIndexed(); if (!soft) { const q = g.attributes.position, n2 = g.attributes.normal, t = g.attributes.uv; for (let i = 0; i < t.count; i++) Math.abs(n2.getX(i)) > .5 ? t.setXY(i, q.getZ(i), q.getY(i)) : Math.abs(n2.getY(i)) > .5 ? t.setXY(i, q.getX(i), q.getZ(i)) : t.setXY(i, q.getX(i), q.getY(i)); }
  const u = g.attributes.uv, n = g.attributes.normal, L = w >= h && w >= d ? 0 : h >= d ? 1 : 2;
  for (let i = 0; i < u.count; i++) { const x = Math.abs(n.getX(i)), y = Math.abs(n.getY(i)), z = Math.abs(n.getZ(i)), face = x > y && x > z ? 0 : y > z ? 1 : 2, swap = (L === 0 && face > 0) || (L === 2 && face === 0); const a = u.getX(i), b = u.getY(i); u.setXY(i, (swap ? b : a) / metres + shift, (swap ? a : b) / metres + shift * 1.7); }
  return g;
}
const M4 = new THREE.Matrix4(), Q4 = new THREE.Quaternion(), E4 = new THREE.Euler();
const mtx = (p: V3, r: V3 = [0, 0, 0], s: V3 = [1, 1, 1]) => new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), new THREE.Vector3(...s));

export function pillow(w: number, h: number, d: number, b = .045) {
  const X = w / 2, Y = h / 2, x = X - b, y = Y - b, f = d / 2, k = -d / 2, m = f - b * .8, P: number[] = [], q = (a: number[], c: number[], e: number[], g: number[]) => P.push(...a, ...c, ...e, ...a, ...e, ...g);
  q([-x, -y, f], [x, -y, f], [x, y, f], [-x, y, f]); q([-X, Y, m], [-x, y, f], [x, y, f], [X, Y, m]); q([-X, -Y, m], [X, -Y, m], [x, -y, f], [-x, -y, f]); q([X, -Y, m], [X, Y, m], [x, y, f], [x, -y, f]); q([-X, -Y, m], [-x, -y, f], [-x, y, f], [-X, Y, m]); q([-X, Y, k], [-X, Y, m], [X, Y, m], [X, Y, k]);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); return g;
}
export class At {
  constructor(public b: Batch, public m: THREE.Matrix4) {}
  static of(b: Batch, p: V3, ry = 0) { return new At(b, mtx(p, [0, ry, 0])); }
  sub(p: V3, ry = 0, rx = 0, rz = 0) { return new At(this.b, this.m.clone().multiply(mtx(p, [rx, ry, rz]))); }
  add(m: THREE.Material, g: THREE.BufferGeometry, p: V3 = [0, 0, 0], r: V3 = [0, 0, 0], tint = 0xffffff, s: V3 = [1, 1, 1]) { this.b.put(m, g, this.m.clone().multiply(mtx(p, r, s)), tint); return this; }
  box(m: THREE.Material, w: number, h: number, d: number, p: V3, r: V3 = [0, 0, 0], tint = 0xffffff, bevel = .018) { return this.add(m, grainBox(w, h, d, bevel, (m as any).map?.userData.metres || 1, (p[0] * .37 + p[1] * .71 + p[2] * .53) % 1), p, r, tint); }
  pole(m: THREE.Material, a: V3, b: V3, r0: number, r1 = r0, tint = 0xffffff, n = 8) { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), L = d.length(); Q4.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); M4.compose(A.add(B).multiplyScalar(.5), Q4, new THREE.Vector3(1, 1, 1)); const g = new THREE.CylinderGeometry(r1, r0, L, n, 1); this.b.put(m, g, this.m.clone().multiply(M4), tint); return this; }
  tube(m: THREE.Material, pts: V3[], r: number, tint = 0xffffff, seg = 12, sides = 6, closed = false) { this.b.put(m, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)), closed, 'catmullrom', .2), seg, r, sides, closed), this.m, tint); return this; }
  rope(m: THREE.Material, a: V3, b: V3, sag: number, r: number, tint = 0xffffff, n = 10) { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), C = A.clone().add(B).multiplyScalar(.5); C.y -= sag * 2; this.b.put(m, new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(A, C, B), n, r, 4), this.m, tint); return this; }
  at(x: number, y: number, z: number): V3 { const v = new THREE.Vector3(x, y, z).applyMatrix4(this.m); return [v.x, v.y, v.z]; }
}

export const lerpTable = (t: number[][], x: number) => { if (x <= t[0][0]) return t[0][1]; for (let i = 1; i < t.length; i++) if (x <= t[i][0]) return t[i - 1][1] + (t[i][1] - t[i - 1][1]) * (x - t[i - 1][0]) / (t[i][0] - t[i - 1][0]); return t[t.length - 1][1]; };
export interface Body { top: number[][]; bottom: number[][]; half: number[][]; arches?: [number, number, number][]; belt: number; tumble: number; roof: number }
export function loft(o: Body, step = .1, uvBox: [number, number, number, number] = [-2.6, .3, 5.2, 2.1]) {
  const x0 = o.top[0][0], x1 = o.top[o.top.length - 1][0], xs = new Set<number>([x0, x1]); for (const t of [o.top, o.bottom, o.half]) for (const p of t) xs.add(p[0]); for (let x = x0 + step; x < x1; x += step) xs.add(+x.toFixed(3));
  for (const [ax, , r] of o.arches ?? []) for (let k = 0; k <= 12; k++) xs.add(+(ax - r * Math.cos(k / 12 * PI)).toFixed(3));
  const list = [...xs].filter(x => x >= x0 && x <= x1).sort((a, b) => a - b).filter((x, i, a) => !i || x - a[i - 1] > .012);
  const section = (x: number) => {
    let lo = lerpTable(o.bottom, x); const hi = lerpTable(o.top, x), w = lerpTable(o.half, x); for (const [ax, ay, r] of o.arches ?? []) if (Math.abs(x - ax) < r) lo = Math.max(lo, ay + Math.sqrt(r * r - (x - ax) ** 2));
    const rt = Math.min(o.roof, (hi - lo) * .34), rb = Math.min(.13, (hi - lo) * .2), side = (y: number) => w - o.tumble * Math.max(0, Math.min(1, (y - o.belt) / .9));
    const half: [number, number][] = [[0, lo]]; for (let k = 0; k <= 3; k++) { const a = k / 3 * PI / 2; half.push([w - rb + Math.sin(a) * rb, lo + rb - Math.cos(a) * rb]); }
    const b = Math.max(lo + rb, Math.min(hi - rt, o.belt)); half.push([side(b), b]); half.push([side((b + hi - rt) / 2), (b + hi - rt) / 2]);
    for (let k = 0; k <= 5; k++) { const a = k / 5 * PI / 2; half.push([side(hi - rt) - rt + Math.cos(a) * rt, hi - rt + Math.sin(a) * rt]); }
    half.push([0, hi + .025]);
    return [...half, ...half.slice(1, -1).reverse().map(([z, y]) => [-z, y] as [number, number])];
  };
  const P: number[] = [], U: number[] = [], I: number[] = []; const put = (x: number, y: number, z: number) => { P.push(x, y, z); U.push((x - uvBox[0]) / uvBox[2], (y - uvBox[1]) / uvBox[3]); return P.length / 3 - 1; };
  let prev: number[] = []; for (const x of list) { const ring = section(x).map(([z, y]) => put(x, y, z)); if (prev.length) for (let j = 0; j < ring.length; j++) { const k = (j + 1) % ring.length; I.push(prev[j], ring[k], prev[k], prev[j], ring[j], ring[k]); } prev = ring; }
  for (const [x, s] of [[x0, -1], [x1, 1]]) { const sec = section(x), mid = sec.reduce((a, p) => a + p[1], 0) / sec.length, c = put(x, mid, 0), ring = sec.map(([z, y]) => put(x, y, z)); for (let j = 0; j < ring.length; j++) { const k = (j + 1) % ring.length; s < 0 ? I.push(c, ring[j], ring[k]) : I.push(c, ring[k], ring[j]); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); return g;
}
export function wheel(a: At, x: number, y: number, z: number, r: number, rubber: THREE.Material, chrome: THREE.Material, white: number) {
  const s = Math.sign(z), f = a.sub([x, y, z], s > 0 ? 0 : PI), V = (p: number[][], n = low ? 11 : 18) => new THREE.LatheGeometry(p.map(q => new THREE.Vector2(q[0], q[1])), n).rotateX(PI / 2);
  f.add(rubber, V([[r * .52, -.13], [r * .9, -.14], [r, -.08], [r, .08], [r * .9, .14], [r * .62, .12], [r * .52, .08]]), [0, 0, 0], [0, 0, 0], 0x2a2830);
  f.add(rubber, V([[r * .72, .128], [r * .6, .14], [r * .5, .125]]), [0, 0, 0], [0, 0, 0], white);
  f.add(chrome, V([[r * .52, .08], [r * .5, .15], [r * .38, .13], [r * .24, .19], [r * .1, .21], [.001, .215]]), [0, 0, 0], [0, 0, 0], 0xe4e8ee);
  for (let k = 0; k < (low ? 0 : 6); k++) f.add(rubber, new THREE.SphereGeometry(r * .05, 6, 5), [Math.cos(k / 6 * 6.283) * r * .31, Math.sin(k / 6 * 6.283) * r * .31, .165], [0, 0, 0], 0x50505a);
}

export const STREET = { tar: 0x9c8b80, pave: 0xa99086, kerb: 0xbfa899, yellow: 0xf0b032, white: 0xeae2d2 };
export const rough = () => paint('street rough', 512, 512, (g, w, h, rnd) => {
  g.fillStyle = '#efedea'; g.fillRect(0, 0, w, h); blotches(g, w, h, rnd, 70, 30, 150, .055, '90,70,64', '255,255,255');
  for (let i = 0; i < 5200; i++) { g.fillStyle = rnd() < .55 ? `rgba(70,52,48,${rnd() * .17})` : `rgba(255,252,246,${rnd() * .5})`; g.beginPath(); g.ellipse(rnd() * w, rnd() * h, .6 + rnd() * 1.7, .5 + rnd() * 1.2, rnd() * 3, 0, 7); g.fill(); }
}, { metres: 4 });
export const streetMat = () => paintMat({ map: rough() });

const MARKS = { crack0: [0, 0, 256, 256], crack1: [256, 0, 256, 256], crack2: [512, 0, 256, 256], crack3: [768, 0, 256, 256], patch0: [0, 256, 384, 256], patch1: [384, 256, 384, 256], oil: [768, 256, 256, 256], tyre: [0, 512, 1024, 128], line: [0, 640, 1024, 128], joint: [0, 768, 1024, 64], shade: [0, 832, 448, 192], gutter: [448, 832, 576, 64], words: [448, 896, 576, 64], dust: [448, 960, 256, 64] } as const;
export type Mark = keyof typeof MARKS;
const marksTex = () => paint('street marks', 1024, 1024, (g, _w, _h, rnd) => {
  g.lineCap = g.lineJoin = 'round';
  const at = (k: Mark, fn: (w: number, h: number) => void) => { const [x, y, w, h] = MARKS[k]; g.save(); g.beginPath(); g.rect(x + 1, y + 1, w - 2, h - 2); g.clip(); g.translate(x, y); fn(w, h); g.restore(); };
  for (let n = 0; n < 4; n++) at(`crack${n}` as Mark, (w, h) => {
    const run = (x: number, y: number, a: number, steps: number, thick: number) => {
      const P = [[x, y]]; for (let i = 0; i < steps; i++) { a += (rnd() - .5) * 1.25; x += Math.cos(a) * 17; y += Math.sin(a) * 17; P.push([x, y]); }
      for (const [dx, dy, col, k] of [[2.5, 3.5, 'rgba(255,232,214,.55)', .9], [0, 0, 'rgba(56,38,40,.24)', 2.6], [0, 0, 'rgba(48,32,36,.64)', 1]] as const) for (let i = 0; i < steps; i++) { if ((i * 7 + n * 3) % 6 === 4) continue; const t = (i + .5) / steps; g.strokeStyle = col; g.lineWidth = Math.max(.8, thick * Math.pow(Math.sin(t * PI), .8) * (.45 + ((i * 13 + n) % 5) / 5) * k); g.beginPath(); g.moveTo(P[i][0] + dx, P[i][1] + dy); g.lineTo(P[i + 1][0] + dx, P[i + 1][1] + dy); g.stroke(); }
      return P; };
    const P = run(26 + rnd() * 20, h * (.3 + rnd() * .4), (rnd() - .5) * .7, 11 + n % 2 * 2, 7.5);
    for (const k of [3, 7]) run(P[k][0], P[k][1], (rnd() < .5 ? -1 : 1) + (rnd() - .5) * .6, 3, 3);
    for (let i = 0; i < 26; i++) { const q = P[Math.floor(rnd() * P.length)]; g.fillStyle = `rgba(40,26,28,${.2 + rnd() * .5})`; g.beginPath(); g.ellipse(q[0] + (rnd() - .5) * 26, q[1] + (rnd() - .5) * 26, 1 + rnd() * 3, 1 + rnd() * 2, rnd() * 3, 0, 7); g.fill(); }
  });
  for (let n = 0; n < 2; n++) at(`patch${n}` as Mark, (w, h) => {
    const P: number[][] = [], N = 26; for (let i = 0; i < N; i++) { const a = i / N * 6.283, c = Math.cos(a), s = Math.sin(a), e = n ? 7 : 12, k = (.9 + rnd() * .1) * Math.pow(Math.pow(Math.abs(c), e) + Math.pow(Math.abs(s), e), -1 / e); P.push([w / 2 + c * k * (w / 2 - 22), h / 2 + s * k * (h / 2 - 22)]); }
    const path = () => { g.beginPath(); P.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); };
    path(); g.strokeStyle = 'rgba(255,232,214,.22)'; g.lineWidth = 14; g.stroke(); g.fillStyle = n ? 'rgba(52,38,42,.46)' : 'rgba(62,46,46,.38)'; g.fill(); g.strokeStyle = 'rgba(36,24,28,.55)'; g.lineWidth = 6; g.stroke();
    g.save(); path(); g.clip(); for (let i = 0; i < 900; i++) { g.fillStyle = rnd() < .6 ? `rgba(30,20,24,${rnd() * .3})` : `rgba(255,236,220,${rnd() * .24})`; g.fillRect(rnd() * w, rnd() * h, 2 + rnd() * 3, 2 + rnd() * 2); } g.restore();
  });
  const spot = (x: number, y: number, r: number, col: string, a: number) => { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(${col},${a})`); q.addColorStop(.6, `rgba(${col},${a * .7})`); q.addColorStop(1, `rgba(${col},0)`); g.fillStyle = q; g.fillRect(x - r, y - r, 2 * r, 2 * r); };
  at('oil', (w, h) => { for (let i = 0; i < 16; i++) spot(w / 2 + (rnd() - .5) * w * .42, h / 2 + (rnd() - .5) * h * .34, 14 + rnd() * 44, '30,20,26', .2); for (let i = 0; i < 26; i++) spot(w / 2 + (rnd() - .5) * w * .86, h / 2 + (rnd() - .5) * h * .86, 3 + rnd() * 8, '26,18,24', .42); spot(w * .42, h * .46, 34, '80,90,140', .1); });
  at('tyre', (w) => { for (const y0 of [34, 94]) for (let x = 0; x < w; x += 9) { const t = x / w, a = .2 * Math.pow(Math.sin(t * PI), .7) * (.4 + rnd() * .6), y = y0 + Math.sin(t * 7) * 3; g.strokeStyle = `rgba(30,20,26,${a})`; g.lineWidth = 5; g.beginPath(); g.moveTo(x, y - 12); g.lineTo(x + 7, y); g.lineTo(x, y + 12); g.stroke(); g.fillStyle = `rgba(30,20,26,${a * .9})`; g.fillRect(x, y - 14, 10, 28); } });
  at('line', (w, h) => {
    g.fillStyle = '#fff'; g.beginPath(); g.moveTo(0, 32); for (let x = 0; x <= w; x += 7) g.lineTo(x, 29 + rnd() * 9 + (rnd() < .08 ? 10 : 0)); for (let x = w; x >= 0; x -= 7) g.lineTo(x, h - 29 - rnd() * 9 - (rnd() < .08 ? 10 : 0)); g.closePath(); g.fill();
    g.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(0,0,0,${.2 + rnd() * .65})`; g.fillRect(rnd() * w, 26 + rnd() * (h - 52), 1 + rnd() * rnd() * 7, 1 + rnd() * 3); }
    for (let i = 0; i < 22; i++) spot(rnd() * w, h / 2 + (rnd() - .5) * 46, 16 + rnd() * 40, '0,0,0', .5);
    g.strokeStyle = 'rgba(0,0,0,.7)'; for (let i = 0; i < 9; i++) { let x = rnd() * w, y = 28; g.lineWidth = 1 + rnd() * 2; g.beginPath(); g.moveTo(x, y); while (y < h - 28) { x += (rnd() - .5) * 26; y += 14; g.lineTo(x, y); } g.stroke(); }
    g.globalCompositeOperation = 'source-over';
  });
  at('joint', (w) => { for (let x = 0; x < w; x += 16) { const k = .75 + rnd() * .25; g.fillStyle = `rgba(62,42,40,${.62 * k})`; g.fillRect(x, 24 + rnd() * 3, 17, 12 + rnd() * 3); g.fillStyle = `rgba(255,240,228,${.42 * k})`; g.fillRect(x, 40 + rnd() * 2, 17, 7); g.fillStyle = 'rgba(62,42,40,.16)'; g.fillRect(x, 17, 17, 8); } for (let i = 0; i < 40; i++) spot(rnd() * w, 30 + rnd() * 6, 4 + rnd() * 9, '62,42,40', .4); });
  at('dust', (w, h) => { for (let i = 0; i < 22; i++) spot(w / 2 + (rnd() - .5) * w * .5, h / 2 + (rnd() - .5) * h * .5, 18 + rnd() * 34, '128,96,66', .22); for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(92,70,52,${.25 + rnd() * .45})`; g.beginPath(); g.ellipse(w / 2 + (rnd() - .5) * w * .7, h / 2 + (rnd() - .5) * h * .65, 1 + rnd() * 3.5, 1 + rnd() * 2.5, rnd() * 3, 0, 7); g.fill(); } });
  at('shade', (w, h) => {
    g.fillStyle = g.strokeStyle = '#25242e';
    for (const [x, y, rx, ry, n] of [[.34, .5, .29, .33, 520], [.66, .46, .27, .36, 470], [.5, .56, .4, .2, 320]]) { const q = g.createRadialGradient(w * x, h * y, 4, w * x, h * y, w * rx * .8); q.addColorStop(0, 'rgba(37,36,46,1)'); q.addColorStop(.7, 'rgba(37,36,46,.9)'); q.addColorStop(1, 'rgba(37,36,46,0)'); g.fillStyle = q; g.beginPath(); g.ellipse(w * x, h * y, w * rx * .8, h * ry * .9, 0, 0, 7); g.fill(); g.fillStyle = 'rgba(37,36,46,.8)'; for (let i = 0; i < n; i++) { const a = rnd() * 6.283, k = Math.pow(rnd(), .3); g.beginPath(); g.ellipse(w * x + Math.cos(a) * k * w * rx, h * y + Math.sin(a) * k * h * ry, 3 + rnd() * 8, 2 + rnd() * 5, rnd() * 3, 0, 7); g.fill(); } }
    g.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 40; i++) { const a = rnd() * 6.283, q = .2 + rnd() * .75; spot(w * .5 + Math.cos(a) * q * w * .4, h * .5 + Math.sin(a) * q * h * .38, 4 + rnd() * 12, '0,0,0', 1); }
    for (let i = 0; i < 160; i++) { g.fillStyle = `rgba(0,0,0,${.45 + rnd() * .55})`; g.beginPath(); g.ellipse(rnd() * w, rnd() * h, 2 + rnd() * 5, 1.5 + rnd() * 3, rnd() * 3, 0, 7); g.fill(); }
    g.globalCompositeOperation = 'destination-in'; g.fillStyle = 'rgba(0,0,0,.54)'; g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'source-over';
  });
  at('words', (w, h) => {
    g.fillStyle = g.strokeStyle = '#f6e4bc'; g.lineWidth = 5; g.beginPath(); g.arc(34, h / 2, 13, 0, 7); g.fill(); for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283; g.beginPath(); g.moveTo(34 + Math.cos(a) * 18, h / 2 + Math.sin(a) * 18); g.lineTo(34 + Math.cos(a) * 27, h / 2 + Math.sin(a) * 27); g.stroke(); }
    g.font = 'italic bold 46px "Trebuchet MS", sans-serif'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.lineWidth = 8; g.strokeStyle = '#5a2416'; g.strokeText('SUNNY LEMONADE', 76, h / 2 + 2, w - 90); g.fillText('SUNNY LEMONADE', 76, h / 2 + 2, w - 90);
    g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(0,0,0,${.2 + rnd() * .7})`; g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 6, 1 + rnd() * 3); } g.globalCompositeOperation = 'source-over';
  });
  at('gutter', (w, h) => { const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, 'rgba(58,40,38,.55)'); q.addColorStop(.4, 'rgba(70,50,44,.22)'); q.addColorStop(1, 'rgba(70,50,44,0)'); g.fillStyle = q; g.fillRect(0, 0, w, h); for (let i = 0; i < 260; i++) { g.fillStyle = rnd() < .7 ? `rgba(70,50,38,${.25 + rnd() * .5})` : `rgba(230,206,180,${.2 + rnd() * .4})`; g.beginPath(); g.ellipse(rnd() * w, Math.pow(rnd(), 2) * h * .7, 1 + rnd() * 3.5, 1 + rnd() * 2, rnd() * 3, 0, 7); g.fill(); } });
}, { repeat: false });
export function markMat() { const m = paintMat({ map: marksTex(), clear: 1 }) as THREE.MeshLambertMaterial; m.polygonOffset = true; m.polygonOffsetFactor = -2; m.polygonOffsetUnits = -4; return m; }

type Ground = (x: number, z: number) => number;
const flatGeo = (P: number[], U: number[], I: number[]) => { const g = new THREE.BufferGeometry(), N = new Float32Array(P.length); for (let i = 1; i < N.length; i += 3) N[i] = 1; g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setIndex(I); return g; };
const uvOf = (k: Mark, u: number, v: number): [number, number] => { const [x, y, w, h] = MARKS[k]; return [(x + 1.5 + u * (w - 3)) / 1024, 1 - (y + 1.5 + v * (h - 3)) / 1024]; };
export function markPlane(k: Mark, w: number, h: number) { const g = new THREE.PlaneGeometry(w, h), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, ...uvOf(k, u.getX(i), 1 - u.getY(i))); return g; }
export function markGeo(k: Mark, x: number, z: number, w: number, d: number, a: number, y: Ground, n = 2) {
  const P: number[] = [], U: number[] = [], I: number[] = [], c = Math.cos(a), s = Math.sin(a);
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const u = (i / n - .5) * w, v = (j / n - .5) * d, X = x + u * c + v * s, Z = z - u * s + v * c; P.push(X, y(X, Z), Z); U.push(...uvOf(k, i / n, j / n)); if (i && j) { const q = j * (n + 1) + i; I.push(q - n - 2, q - 1, q - n - 1, q - n - 1, q - 1, q); } }
  return flatGeo(P, U, I);
}
export function bandGeo(k: Mark, pts: number[][], w: number, y: Ground, s0 = 0, metres = 4) {
  const P: number[] = [], U: number[] = [], I: number[] = [], f = w < 0; w = Math.abs(w); let s = s0;
  for (let i = 0; i + 1 < pts.length; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1], l = Math.hypot(bx - ax, bz - az); if (l < .005) continue;
    const nx = -(bz - az) / l * w / 2, nz = (bx - ax) / l * w / 2, tri = (t: number) => { const q = ((t / metres) % 2 + 2) % 2; return q > 1 ? 2 - q : q; };
    const u0 = tri(s), u1 = tri(s + l), o = P.length / 3;
    for (const [X, Z, u, v] of [[ax + nx, az + nz, u0, f ? 0 : 1], [ax - nx, az - nz, u0, f ? 1 : 0], [bx + nx, bz + nz, u1, f ? 0 : 1], [bx - nx, bz - nz, u1, f ? 1 : 0]] as const) { P.push(X, y(X, Z), Z); U.push(...uvOf(k, u, v)); }
    I.push(o, o + 2, o + 1, o + 1, o + 2, o + 3); s += l;
  }
  return flatGeo(P, U, I);
}

interface Line { pts: [number, number][]; tan: [number, number][]; s: number[] }
function smoothLine(R: [number, number, number][], step = 1.25): Line {
  const raw: [number, number][] = [];
  for (let i = 0; i < R.length; i++) {
    const [x, z] = R[i];
    if (!i || i === R.length - 1) { raw.push([x, z]); continue; }
    const [ax, az] = R[i - 1], [bx, bz] = R[i + 1], la = Math.hypot(x - ax, z - az), lb = Math.hypot(bx - x, bz - z), k = Math.min(7, la * .4, lb * .4), p0 = [x + (ax - x) * k / la, z + (az - z) * k / la], p1 = [x + (bx - x) * k / lb, z + (bz - z) * k / lb];
    for (let j = 0; j <= 8; j++) { const t = j / 8, u = 1 - t; raw.push([u * u * p0[0] + 2 * u * t * x + t * t * p1[0], u * u * p0[1] + 2 * u * t * z + t * t * p1[1]]); }
  }
  const pts: [number, number][] = [raw[0]];
  for (let i = 1; i < raw.length; i++) { const [ax, az] = raw[i - 1], [bx, bz] = raw[i], l = Math.hypot(bx - ax, bz - az), n = Math.ceil(l / step); for (let j = 1; j <= n; j++) pts.push([ax + (bx - ax) * j / n, az + (bz - az) * j / n]); }
  const tan = pts.map((_, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[0] - a[0]) / l, (b[1] - a[1]) / l] as [number, number]; });
  const s = [0]; for (let i = 1; i < pts.length; i++) s.push(s[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  return { pts, tan, s };
}
function along(L: Line, d: number, t: number) {
  let i = 1; while (i < L.s.length - 1 && L.s[i] < d) i++; const k = (d - L.s[i - 1]) / (L.s[i] - L.s[i - 1] || 1), x = L.pts[i - 1][0] + (L.pts[i][0] - L.pts[i - 1][0]) * k, z = L.pts[i - 1][1] + (L.pts[i][1] - L.pts[i - 1][1]) * k, [tx, tz] = L.tan[i];
  return { x: x - tz * t, z: z + tx * t, ry: Math.atan2(-tz, tx) };
}
const gy = (ctx: Ctx, x: number, z: number) => Math.max(ctx.height(x, z), roadAt(x, z).y);

function strip(ctx: Ctx, L: Line, i0: number, i1: number, ts: number[], lift: (j: number) => number, uv: (s: number, t: number, x: number, z: number) => [number, number], shade: (j: number, s: number) => number, ys?: (y: number, j: number) => number) {
  const P: number[] = [], U: number[] = [], C: number[] = [], I: number[] = [], n = ts.length;
  for (let i = i0; i <= i1; i++) for (let j = 0; j < n; j++) { const [tx, tz] = L.tan[i], x = L.pts[i][0] - tz * ts[j], z = L.pts[i][1] + tx * ts[j];
    const o = Math.abs(ts[j]) > ROAD_W / 2 + .4 ? Math.sign(ts[j]) * 1.1 : 0, rise = o ? Math.max(0, ctx.height(x - tz * o, z + tx * o) - roadAt(x, z).y) : 0, y = gy(ctx, x, z) + lift(j) + Math.min(.2, rise * .6); P.push(x, ys ? ys(y, j) : y, z); U.push(...uv(L.s[i], ts[j], x, z)); const k = shade(j, L.s[i]); C.push(k, k, k); if (i > i0 && j < n - 1) { const a = (i - i0 - 1) * n + j, b = a + n; I.push(a, a + 1, b, b, a + 1, b + 1); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
}
function kerbStone(len: number) {
  const q = [[-.11, -.2], [-.11, .035], [-.075, .068], [.075, .068], [.11, .035], [.11, -.2]], P: number[] = [], h = len / 2;
  const tri = (a: number[], b: number[], c: number[]) => P.push(...a, ...c, ...b);
  for (let i = 0; i + 1 < q.length; i++) { const [z0, y0] = q[i], [z1, y1] = q[i + 1]; tri([-h, y0, z0], [h, y0, z0], [h, y1, z1]); tri([-h, y0, z0], [h, y1, z1], [-h, y1, z1]); }
  for (let i = 1; i + 1 < q.length; i++) { tri([h, q[0][1], q[0][0]], [h, q[i + 1][1], q[i + 1][0]], [h, q[i][1], q[i][0]]); tri([-h, q[0][1], q[0][0]], [-h, q[i][1], q[i][0]], [-h, q[i + 1][1], q[i + 1][0]]); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); return g;
}
export function weed(rnd: Rnd, blades: number, size: number) {
  const P: number[] = [], C: number[] = [], N: number[] = [];
  for (let i = 0; i < blades; i++) { const a = rnd() * 6.28, d = rnd() * size * .5, x = Math.cos(a) * d, z = Math.sin(a) * d, lean = (.3 + rnd() * .9) * size, h = size * (.55 + rnd() * .8), w = size * .11, dx = Math.cos(a + 1.57) * w, dz = Math.sin(a + 1.57) * w, k = .75 + rnd() * .5; P.push(x - dx, 0, z - dz, x + dx, 0, z + dz, x + Math.cos(a) * lean, h, z + Math.sin(a) * lean); for (let j = 0; j < 3; j++) { const s = j < 2 ? .6 : 1.25; C.push(k * s, k * s, k * s); N.push(0, 1, 0); }
    const n = P.length; P.push(...P.slice(n - 9, n - 6), ...P.slice(n - 3, n), ...P.slice(n - 6, n - 3)); C.push(k * .6, k * .6, k * .6, k * 1.25, k * 1.25, k * 1.25, k * .6, k * .6, k * .6); N.push(0, 1, 0, 0, 1, 0, 0, 1, 0); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); return g;
}

function buildRoads(ctx: Ctx) {
  const rnd = ctx.random(61), flat = paintMat(), tar = streetMat(), mark = markMat();
  const out: THREE.Object3D[] = [], W = ROAD_W / 2, E = W + WALK_W, chunks = 2;
  const hex = (c: number, k = 1) => new THREE.Color(c).multiplyScalar(k).getHex();
  const away = (x: number, z: number) => Math.min(1, Math.max(0, (Math.min(Math.hypot(x + 44, z - 4), Math.hypot(x - 44, z - 2)) - 2) / 8));
  ROADS.forEach((R, line) => {
    const L = smoothLine(R), n = L.pts.length - 1;
    for (let c = 0; c < chunks; c++) {
      const i0 = Math.round(n * c / chunks), i1 = Math.round(n * (c + 1) / chunks), b = new Batch(ctx.scene, 'road ' + line + '.' + c);
      const up = (h: number) => (x: number, z: number) => gy(ctx, x, z) + h;
      const tarG = strip(ctx, L, i0, i1, [-W + .05, -2.2, -1, 0, 1, 2.2, W - .05], () => .034, (s, t, x, z) => [x / 4, z / 4], () => 1);
      { const p = tarG.attributes.position, k = tarG.attributes.color; for (let i = 0; i < p.count; i++) { const j = i % 7, q = 1 + away(p.getX(i), p.getZ(i)) * ([-.05, .07, -.02, -.03, -.02, .07, -.05][j] + (noise(p.getX(i) * .11, p.getZ(i) * .11) - .5) * .12); k.setXYZ(i, q, q, q); } }
      b.add(tar, tarG, [0, 0, 0], [0, 0, 0], STREET.tar);
      for (const side of [-1, 1]) {
        const P: number[] = [], U: number[] = [], C: number[] = [], I: number[] = [], cols = [W + .1, W + 1.15, E];
        const pt = (i: number, t: number) => { const [tx, tz] = L.tan[i], x = L.pts[i][0] - tz * t * side, z = L.pts[i][1] + tx * t * side, o = t > W + .4 ? side * 1.1 : 0, rise = o ? Math.max(0, ctx.height(x - tz * o, z + tx * o) - roadAt(x, z).y) : 0; return [x, gy(ctx, x, z) + .055 + Math.min(.2, rise * .6), z]; };
        for (let i = i0; i < i1; i++) for (let j = 0; j < 2; j++) { const q = [pt(i, cols[j]), pt(i, cols[j + 1]), pt(i + 1, cols[j]), pt(i + 1, cols[j + 1])], o = P.length / 3, k = .93 + noise(i * 1.7 + line * 9, j * 3.1 + side) * .15; for (const p of q) { P.push(...p); U.push(p[0] / 4, p[2] / 4); C.push(k, k, k); } side > 0 ? I.push(o, o + 1, o + 2, o + 1, o + 3, o + 2) : I.push(o, o + 2, o + 1, o + 1, o + 2, o + 3); }
        const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); pg.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); pg.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); pg.setIndex(I); pg.computeVertexNormals(); b.add(tar, pg, [0, 0, 0], [0, 0, 0], STREET.pave);
        const onSlab = (x: number, z: number) => gy(ctx, x, z) + .063;
        for (let i = i0; i < i1; i++) { const p = pt(i, W + .15), m = pt(i, W + 1.15), q = pt(i, E - .02), j = Math.min(i + 2, i1), m2 = pt(j, W + 1.15); if (!low || (i - i0) % 2 === 0) b.add(mark, bandGeo('joint', [[p[0], p[2]], [m[0], m[2]], [q[0], q[2]]], .09, onSlab, i * 1.7)); if (!low && (i - i0) % 2 === 0) b.add(mark, bandGeo('joint', [[m[0], m[2]], [pt(i + 1, W + 1.15)[0], pt(i + 1, W + 1.15)[2]], [m2[0], m2[2]]].filter((_, k) => k !== 1 || j === i + 1), .08, onSlab, i * .9)); }
        const e = side > 0 ? [E, E + .04] : [-E - .04, -E];
        const eg = strip(ctx, L, i0, i1, e, () => .055, (s, t) => [(Math.abs(t) - W) * 3, s / 4], j => (side > 0 ? j : 1 - j) ? .55 : .85, (y, j) => (side > 0 ? j : 1 - j) ? y - .3 : y); b.add(tar, eg, [0, 0, 0], [0, 0, 0], STREET.pave);
        for (let q = 0, len = L.s[i1] - L.s[i0], m = Math.ceil(len / (low ? 2.3 : 1.15)); q < m; q++) { const p = along(L, L.s[i0] + (q + .5) * len / m, side * (W + .02)), k = .9 + rnd() * .18; b.add(flat, kerbStone(len / m - .03), [p.x, gy(ctx, p.x, p.z) + .012 + rnd() * .012, p.z], [0, p.ry + (rnd() - .5) * .025, 0], hex(STREET.kerb, k)); }
        const gut: number[][] = []; for (let d = L.s[i0]; d < L.s[i1] + 1; d += 1.5) { const p = along(L, Math.min(d, L.s[i1]), side * (W - .34)); gut.push([p.x, p.z]); }
        b.add(mark, bandGeo('gutter', gut, -side * .56, up(.04)));
        for (let d = L.s[i0]; d < L.s[i1]; d += (low ? 7 : 2.4) + rnd() * 3.4) { const gutter = rnd() < .55, p = along(L, d, side * (gutter ? W - .08 : E - .05 - rnd() * .5)); b.add(flat, weed(rnd, 6, .09 + rnd() * .1), [p.x, gy(ctx, p.x, p.z) + (gutter ? .03 : .05), p.z], [0, rnd() * 6, 0], 0x5e8a34); }
      }
      for (let d = Math.ceil(L.s[i0] / 5.4) * 5.4 + 1; d < L.s[i1] - 2.4; d += 5.4) { const pts: number[][] = []; for (let k = 0; k <= 3; k++) { const p = along(L, d + k * .74, (rnd() - .5) * .035); pts.push([p.x, p.z]); } b.add(mark, bandGeo('line', pts, .27, up(.046), rnd() * 8), [0, 0, 0], [0, 0, 0], STREET.yellow); }
      const lay = (k: Mark, d: number, t: number, w: number, depth: number, a: number, h = .043) => { const p = along(L, d, t); b.add(mark, markGeo(k, p.x, p.z, w, depth, p.ry + a, up(h), 3)); return p; };
      for (let d = L.s[i0] + 4; d < L.s[i1] - 4; d += 7 + rnd() * 8) {
        const t = (rnd() - .5) * 4.4, p = lay(`crack${Math.floor(rnd() * 4)}` as Mark, d, t, 1.9 + rnd() * 1.4, 1.7 + rnd() * 1.1, rnd() * 6, .045);
        if (rnd() < .5) b.add(flat, weed(rnd, 14, .16 + rnd() * .14), [p.x + rnd() * .2, gy(ctx, p.x, p.z) + .03, p.z], [0, rnd() * 6, 0], rnd() < .4 ? 0x6c7a30 : 0x44682a);
      }
      for (let d = L.s[i0] + 7 + rnd() * 9; d < L.s[i1] - 6; d += 15 + rnd() * 14) lay(rnd() < .5 ? 'patch0' : 'patch1', d, (rnd() < .5 ? -1 : 1) * (1.4 + rnd() * .7), 1.8 + rnd() * 1.6, 1 + rnd() * .7, (rnd() - .5) * .12, .039);
      for (let d = L.s[i0] + 12 + rnd() * 9; d < L.s[i1] - 4; d += 23 + rnd() * 20) lay('oil', d, (rnd() < .5 ? -1 : 1) * (1 + rnd() * 1.4), .9 + rnd() * .5, .7 + rnd() * .4, rnd() * 3, .041);
      for (let d = L.s[i0] + 9 + rnd() * 9; d < L.s[i1] - 12; d += 37 + rnd() * 30) { const t = (rnd() - .5) * 3, bend = (rnd() - .5) * 1.6, pts: number[][] = []; for (let k = 0; k <= 8; k++) { const p = along(L, d + k, t + bend * (k / 8) ** 2); pts.push([p.x, p.z]); } b.add(mark, bandGeo('tyre', pts, 1.7, up(.044), 0, 8)); }
      if (line === 1) for (let t = -2.9; t <= 2.95; t += .78) {
        const d0 = 21.5; if (d0 < L.s[i0] || d0 >= L.s[i1]) continue; const pts: number[][] = []; for (let k = 0; k <= 3; k++) { const p = along(L, d0 + k * .87, t); pts.push([p.x, p.z]); }
        b.add(mark, bandGeo('line', pts, .66, up(.047), rnd() * 9), [0, 0, 0], [0, 0, 0], STREET.white);
      }
      b.finish(false); out.push(b.group);
    }
  });
  return out;
}

const roof = () => paintMat({ map: tiles(0xb0503a, 6, 1.8) });
const atlas = () => sign('road street', 1024, 1024, (g, w, h, rnd) => {
  g.fillStyle = '#fff'; g.fillRect(0, 0, w, h);
  const board = (x: number, y: number, W: number, H: number, bg: string, fg: string, text: string, size: number, font = 'Georgia, serif') => { g.fillStyle = bg; g.fillRect(x, y, W, H); g.strokeStyle = fg; g.lineWidth = 7; g.strokeRect(x + 12, y + 12, W - 24, H - 24); g.fillStyle = 'rgba(0,0,0,.28)'; g.font = `bold ${size}px ${font}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, x + W / 2 + 5, y + H / 2 + 8); g.fillStyle = fg; g.fillText(text, x + W / 2, y + H / 2 + 3); for (let i = 0; i < 240; i++) { g.fillStyle = `rgba(${rnd() < .5 ? '255,255,255' : '0,0,0'},${rnd() * .09})`; g.fillRect(x + rnd() * W, y + rnd() * H, 2 + rnd() * 22, 1 + rnd() * 3); } };
  board(0, 0, 512, 160, '#2f9494', '#fdf0c8', 'C A F E', 92);
  board(512, 0, 512, 96, '#8a4a2c', '#fdf0c8', 'TEA · COFFEE · SWEETS', 34);
  g.fillStyle = '#4a2b8c'; g.fillRect(0, 160, 512, 192); g.fillStyle = '#ffd23a'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = 'bold 49px "Trebuchet MS", sans-serif'; g.fillText("DON'T SPEED, BABA.", 256, 218); g.font = 'bold 35px "Trebuchet MS", sans-serif'; g.fillText('WE ARE WAITING FOR YOU.', 256, 290);
  g.fillStyle = '#e9c53c'; g.fillRect(512, 96, 192, 256); g.fillStyle = '#2f6a3c'; g.fillRect(512, 120, 192, 62); g.fillStyle = '#fdf0c8'; g.font = 'bold 30px Georgia'; g.fillText('OLIVE OIL', 608, 152); g.strokeStyle = '#4a6a28'; g.lineWidth = 6; g.beginPath(); g.moveTo(550, 320); g.quadraticCurveTo(600, 240, 670, 215); g.stroke(); for (let i = 0; i < 9; i++) { const k = i / 9, x = 556 + k * 108, y = 310 - k * 90; g.fillStyle = i % 2 ? '#5f8a34' : '#7aa042'; g.beginPath(); g.ellipse(x + (i % 2 ? 14 : -8), y + (i % 2 ? 6 : -16), 20, 7, -.6, 0, 7); g.fill(); } for (const [x, y] of [[596, 292], [628, 264], [662, 248]]) { g.fillStyle = '#3c3a24'; g.beginPath(); g.ellipse(x, y, 9, 12, 0, 0, 7); g.fill(); }
  g.fillStyle = '#8a4a28'; g.fillRect(704, 96, 320, 256); g.fillStyle = '#e8cfa0'; g.fillRect(718, 110, 138, 228); g.fillRect(872, 110, 138, 228); for (const bx of [718, 872]) for (let i = 0; i < 6; i++) for (const top of [0, 1]) { g.fillStyle = (i + top) % 2 ? '#a8362c' : '#3c2a22'; g.beginPath(); g.moveTo(bx + i * 23, top ? 110 : 338); g.lineTo(bx + i * 23 + 23, top ? 110 : 338); g.lineTo(bx + i * 23 + 11.5, top ? 210 : 238); g.fill(); }
  for (let i = 0; i < 14; i++) { g.fillStyle = i < 7 ? '#f8f0e0' : '#2a2020'; g.beginPath(); g.arc(i < 7 ? 730 + (i % 2) * 140 : 752 + (i % 2) * 180, 128 + (i % 7) * 30, 11, 0, 7); g.fill(); }
  board(0, 352, 320, 160, '#f4e7c4', '#8a3a28', 'FRESH BREAD', 40);
  SIGNS.forEach((t, i) => board((i % 2) * 512, 512 + Math.floor(i / 2) * 96, 512, 96, '#f2e2bc', '#6a3420', t, 52));
  const cols = ['#a8362c', '#e0a030', '#2f6f78', '#f0e2c0', '#6a3a6a']; for (let i = 0; i < 16; i++) { g.fillStyle = cols[i % 5]; g.fillRect(320, 352 + i * 10, 384, 10); if (i % 3 === 1) for (let k = 0; k < 16; k++) { g.fillStyle = cols[(i + 2) % 5]; g.beginPath(); g.moveTo(320 + k * 24, 357 + i * 10); g.lineTo(332 + k * 24, 351 + i * 10); g.lineTo(344 + k * 24, 357 + i * 10); g.lineTo(332 + k * 24, 363 + i * 10); g.fill(); } }
});
const SIGNS = ['THE SQUARE', 'THE OLD ARCH', 'THE PARK', 'FLOWER MEADOW', 'GLASS HOUSE', 'FLIGHT 72', 'THE GIANTS', 'WATERFALL', 'CRYSTAL CAVE', 'GREEN HOUSES'];
function card(w: number, h: number, x: number, y: number, W: number, H: number) { const g = new THREE.PlaneGeometry(w, h), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, (x + u.getX(i) * W) / 1024, 1 - (y + (1 - u.getY(i)) * H) / 1024); return g; }

interface Mats { wood: THREE.Material; flat: THREE.Material; leaf: THREE.Material; tile: THREE.Material; glass: THREE.Material; metal: THREE.Material; signs: THREE.Material; cloth: THREE.Material }
const WHITE = 0xf4eee0, TRIM = 0xc07a3e, DARK = 0x6a3c24;

function sprig(rnd: Rnd, n: number, r: number, h: number) {
  const P: number[] = [], C: number[] = [], N: number[] = [];
  for (let i = 0; i < n; i++) { const a = rnd() * 6.28, q = rnd(), x = Math.cos(a) * r * q, z = Math.sin(a) * r * q, y = h * (.2 + rnd() * .8) * (1 - q * .4), l = r * (.35 + rnd() * .3), dx = Math.cos(a) * l, dz = Math.sin(a) * l, ex = -Math.sin(a) * l * .42, ez = Math.cos(a) * l * .42, up = l * (rnd() - .2), k = .7 + rnd() * .55; const p0 = [x, y, z], p1 = [x + dx * .5 + ex, y + up * .5, z + dz * .5 + ez], p2 = [x + dx, y + up, z + dz], p3 = [x + dx * .5 - ex, y + up * .5, z + dz * .5 - ez]; for (const p of [p0, p1, p2, p0, p2, p3]) { P.push(...p); C.push(k, k, k); N.push(0, 1, 0); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); return g;
}
const bloom = new THREE.IcosahedronGeometry(1, 0);

function windowAt(a: At, m: Mats, rnd: Rnd, x: number, y: number, w: number, h: number, o: { shutters?: number; flowers?: boolean; curtain?: number } = {}) {
  const f = a.sub([x, y, 0]);
  f.box(m.flat, w + .04, h + .04, .05, [0, 0, .045], [0, 0, 0], 0x3a3038, .005);
  f.add(m.glass, new THREE.PlaneGeometry(w, h), [0, 0, .078], [0, 0, 0], 0x7c9cb4);
  const c = o.curtain ?? 0xf0d8a8;
  for (const s of [-1, 1]) { const g = new THREE.Shape(); g.moveTo(0, h / 2); g.lineTo(s * w * .42, h / 2); g.quadraticCurveTo(s * w * .36, 0, s * w * .46, -h * .16); g.lineTo(s * w * .4, -h / 2); g.lineTo(s * w * .5, -h / 2); g.lineTo(s * w * .5, h / 2); f.add(m.leaf, new THREE.ShapeGeometry(g, 6), [0, 0, .082], [0, 0, 0], c); }
  f.box(m.wood, w + .18, .09, .1, [0, h / 2 + .045, .085], [0, 0, 0], WHITE);
  f.box(m.wood, w + .24, .09, .2, [0, -h / 2 - .05, .13], [0, 0, 0], WHITE, .025);
  for (const s of [-1, 1]) f.box(m.wood, .09, h, .1, [s * (w / 2 + .045), 0, .085], [0, 0, (rnd() - .5) * .02], WHITE);
  f.box(m.wood, .045, h, .04, [0, 0, .095], [0, 0, 0], WHITE, .008); f.box(m.wood, w, .045, .04, [0, h * .12, .096], [0, 0, 0], WHITE, .008);
  f.box(m.wood, w + .34, .07, .2, [0, h / 2 + .15, .12], [.22, 0, 0], TRIM);
  if (o.shutters !== undefined) for (const s of [-1, 1]) { const q = f.sub([s * (w / 2 + .32), 0, .09], -s * .07); q.box(m.wood, .4, h + .06, .05, [0, 0, 0], [0, 0, 0], o.shutters); for (let k = -3; k <= 3; k++) q.box(m.wood, .3, .05, .03, [0, k * h / 8, .035], [.5, 0, 0], new THREE.Color(o.shutters).multiplyScalar(1.18).getHex(), .006); for (const u of [-.3, .3]) q.box(m.flat, .12, .03, .02, [-s * .14, u * h, .035], [0, 0, 0], 0x3a302c, .006); }
  if (o.flowers) {
    f.box(m.wood, w + .1, .17, .2, [0, -h / 2 - .23, .24], [0, 0, 0], 0x9a4a2c, .03);
    for (let k = 0; k < 5; k++) { const px = (k / 4 - .5) * w * .9; f.add(m.leaf, sprig(rnd, low ? 7 : 16, .15, .17), [px, -h / 2 - .17, .27], [0, rnd() * 6, 0], 0x5c9038); for (let j = 0; j < 4; j++) f.add(m.flat, bloom, [px + (rnd() - .5) * .22, -h / 2 - .1 + rnd() * .11, .28 + rnd() * .09], [rnd(), rnd(), 0], rnd() < .5 ? 0xe8503c : rnd() < .5 ? 0xf6a02c : 0xf08ab0, [.038, .03, .038]); }
  }
}

function doorAt(a: At, m: Mats, x: number, y: number, tint: number) {
  const f = a.sub([x, y, 0]);
  f.box(m.flat, 1.0, 2.14, .05, [0, 1.07, .045], [0, 0, 0], 0x2c2024, .005);
  for (let i = 0; i < 5; i++) f.box(m.wood, .186, 2.08, .06, [-.376 + i * .188, 1.05, .09], [0, 0, 0], new THREE.Color(tint).multiplyScalar(i % 2 ? 1.08 : .94).getHex(), .014);
  for (const h of [.32, 1.12]) f.box(m.wood, .92, .14, .05, [0, h, .135], [0, 0, 0], tint);
  f.box(m.flat, .36, .36, .04, [0, 1.66, .12], [0, 0, 0], WHITE, .1); f.add(m.glass, new THREE.CircleGeometry(.14, 14), [0, 1.66, .143], [0, 0, 0], 0x86a8bc);
  f.box(m.wood, .025, .28, .02, [0, 1.66, .15], [0, 0, 0], WHITE, .006); f.box(m.wood, .28, .025, .02, [0, 1.66, .15], [0, 0, 0], WHITE, .006);
  f.add(m.metal, new THREE.SphereGeometry(.045, 10, 8), [.33, 1.0, .18], [0, 0, 0], 0xe0b048);
  for (const s of [-1, 1]) f.box(m.wood, .12, 2.24, .12, [s * .61, 1.1, .1], [0, 0, 0], WHITE, .025);
  f.box(m.wood, 1.4, .13, .15, [0, 2.26, .11], [0, 0, 0], WHITE, .03);
}

function hat(a: At, m: Mats, p: V3, colour: number, band: number) {
  const L = (q: number[][]) => new THREE.LatheGeometry(q.map(v => new THREE.Vector2(v[0], v[1])), 14);
  const f = a.sub(p, 0, PI / 2 - .25);
  f.add(m.leaf, L([[.19, -.005], [.205, .012], [.13, .022], [.115, .03]]), [0, 0, 0], [0, 0, 0], colour);
  f.add(m.flat, L([[.117, .028], [.108, .12], [.075, .165], [.001, .172]]), [0, 0, 0], [0, 0, 0], colour);
  f.add(m.flat, new THREE.CylinderGeometry(.116, .12, .034, 14, 1, true), [0, .05, 0], [0, 0, 0], band);
}

function tin(a: At, m: Mats, rnd: Rnd, p: V3, ry: number) {
  const f = a.sub(p, ry);
  f.box(m.flat, .26, .34, .26, [0, .17, 0], [0, 0, 0], 0xd8b438, .025); f.add(m.signs, card(.23, .3, 512, 96, 192, 256), [0, .17, .132]);
  f.box(m.flat, .275, .025, .275, [0, .34, 0], [0, 0, 0], 0xb8bcc4, .008);
  f.add(m.leaf, sprig(rnd, low ? 18 : 46, .24, .28), [0, .32, 0], [0, rnd() * 6, 0], rnd() < .5 ? 0x6a9a3c : 0x4c8a4a);
  if (rnd() < .5) for (let i = 0; i < 6; i++) f.add(m.flat, bloom, [(rnd() - .5) * .3, .46 + rnd() * .14, (rnd() - .5) * .3], [rnd(), rnd(), 0], 0xe8503c, [.035, .028, .035]);
}

interface HouseOpt { w?: number; d?: number; H?: number; rise?: number; wall?: number; door?: number; doorX?: number; porch?: boolean; chimney?: number; shutters?: number; flowers?: boolean; windows?: number[] }
function house(ctx: Ctx, b: Batch, m: Mats, rnd: Rnd, x: number, z: number, ry: number, o: HouseOpt = {}) {
  const w = o.w ?? 7.4, d = o.d ?? 5.6, H = o.H ?? 2.85, rise = o.rise ?? 1.75, wall = o.wall ?? 0x93a84c, c = Math.cos(ry), s = Math.sin(ry), W = (lx: number, lz: number): [number, number] => [x + lx * c + lz * s, z - lx * s + lz * c];
  let lo = 1e9, hi = -1e9; for (const lx of [-w / 2, 0, w / 2]) for (const lz of [-d / 2, d / 2, d / 2 + (o.porch ? 1.7 : .3)]) { const h = ctx.height(...W(lx, lz)); lo = Math.min(lo, h); hi = Math.max(hi, h); }
  const y0 = Math.min(hi, lo + .7) + .14, f = At.of(b, [x, y0, z], ry), shade = (t: number, k: number) => new THREE.Color(t).multiplyScalar(k).getHex();
  const foot = y0 - lo + .25; f.box(m.flat, w - .1, foot, d - .1, [0, -foot / 2, 0], [0, 0, 0], 0x6c6058, .02);
  for (const [n, len, q] of [[0, w, d / 2], [PI, w, d / 2], [PI / 2, d, w / 2], [-PI / 2, d, w / 2]]) { const side = f.sub([0, 0, 0], n); for (let row = 0; row * .24 < foot - .05; row++) for (let u = -len / 2 + (row % 2) * .2; u < len / 2 - .1;) { const l = Math.min((.45 + rnd() * .35) * (low ? 2.2 : n ? 1.7 : 1), len / 2 - u); side.add(m.flat, pillow(l - .025, .215, .12, .05), [u + l / 2, -.12 - row * .235, q - .025 + rnd() * .025], [0, 0, (rnd() - .5) * .03], shade(rnd() < .5 ? 0xa89a8a : 0x948a86, .85 + rnd() * .3)); u += l; } }
  f.box(m.flat, w - .08, H, d - .08, [0, H / 2, 0], [0, 0, 0], shade(wall, .5), .02);
  for (const [n, len, q] of [[0, w, d / 2], [PI, w, d / 2], [PI / 2, d, w / 2], [-PI / 2, d, w / 2]]) {
    const side = f.sub([0, 0, 0], n), rows = Math.round(H / .22), bh = H / rows;
    for (let i = 0; i < rows; i++) side.box(m.wood, len, bh + .012, .055, [0, (i + .5) * bh, q - .012], [-.075, 0, (rnd() - .5) * .006], shade(wall, (.8 + .28 * Math.min(1, i / rows * 1.8)) * (.95 + rnd() * .1)), .012);
    side.box(m.wood, len + .14, .2, .11, [0, .08, q], [0, 0, 0], shade(TRIM, .72)); side.box(m.wood, len + .1, .16, .1, [0, H - .06, q], [0, 0, 0], TRIM);
  }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) f.box(m.wood, .17, H, .17, [sx * w / 2, H / 2, sz * d / 2], [0, 0, 0], shade(TRIM, .92), .035);
  const pitch = Math.atan2(rise, d / 2), over = .42, rows = Math.floor(rise / .2);
  for (const sx of [-1, 1]) {
    const side = f.sub([0, 0, 0], sx * PI / 2);
    for (let i = 0; i < rows; i++) { const y = H + (i + .5) * rise / rows, half = d / 2 * (1 - (i + .3) / rows); side.box(m.wood, half * 2, rise / rows + .012, .055, [0, y, w / 2 - .012], [-.075, 0, 0], shade(wall, 1.04 * (.95 + rnd() * .1)), .012); }
    side.add(m.flat, new THREE.TorusGeometry(.26, .06, 6, 18), [0, H + rise * .4, w / 2 + .06], [0, 0, 0], WHITE); side.add(m.glass, new THREE.CircleGeometry(.25, 18), [0, H + rise * .4, w / 2 + .045], [0, 0, 0], 0x6c8ca4);
    side.box(m.wood, .5, .04, .03, [0, H + rise * .4, w / 2 + .07], [0, 0, 0], WHITE, .006); side.box(m.wood, .04, .5, .03, [0, H + rise * .4, w / 2 + .07], [0, 0, 0], WHITE, .006);
    const L = Math.hypot(d / 2 + over, rise * (1 + over * 2 / d));
    for (const sz of [-1, 1]) side.box(m.wood, L + .08, .19, .09, [sz * (d / 2 + over) / 2, H + rise - (rise / (d / 2)) * (d / 2 + over) / 2 - .02, w / 2 + .32], [0, 0, -sz * pitch], WHITE, .02);
    side.add(m.wood, grainBox(.12, .42, .11), [0, H + rise + .08, w / 2 + .34], [0, 0, 0], TRIM);
  }
  const run = d / 2 + over, L = run / Math.cos(pitch), n = Math.round(L / .3), step = L / n, rw = w + .66;
  for (const sz of [-1, 1]) {
    const slope = f.sub([0, H + rise + .09, 0], sz > 0 ? 0 : PI);
    for (let i = 0; i < n; i++) {
      const q = L - step * (i + .5), g = new THREE.BoxGeometry(rw + (rnd() - .5) * .04, .055, step * 1.2).toNonIndexed(), u = g.attributes.uv, p = g.attributes.position, nn = g.attributes.normal;
      for (let k = 0; k < u.count; k++) u.setXY(k, p.getX(k) / 1.8, (Math.abs(nn.getY(k)) > .5 ? i * .3 + (step * .6 - p.getZ(k)) * .82 : i * .3 + .04) / 1.8);
      const y = -Math.sin(pitch) * q + .012, zz = Math.cos(pitch) * q;
      slope.add(m.tile, g, [(rnd() - .5) * .02, y, zz], [pitch - .085, 0, (rnd() - .5) * .006], shade(0xffffff, .92 + rnd() * .16 - (i < 2 ? .06 : 0)));
    }
    slope.box(m.wood, rw - .1, .08, L - .05, [0, -Math.sin(pitch) * L / 2 - .06, Math.cos(pitch) * L / 2], [pitch, 0, 0], DARK, .01);
    for (let u = -w / 2 + .25; u <= w / 2 - .2; u += (w - .5) / 8) slope.box(m.wood, .1, .12, .6, [u, -Math.sin(pitch) * (L - .3) - .13, Math.cos(pitch) * (L - .3)], [pitch, 0, 0], shade(TRIM, .8));
    const ey = -Math.sin(pitch) * L - .09, ez = Math.cos(pitch) * L + .03;
    slope.add(m.metal, new THREE.CylinderGeometry(.075, .075, rw, 10, 1, true, PI, PI), [0, ey, ez], [0, 0, PI / 2], 0xa8a8b4);
    slope.box(m.flat, rw, .03, .03, [0, ey + .005, ez + .07], [0, 0, 0], 0x8c8c98, .008);
  }
  for (let u = -rw / 2 + .2; u < rw / 2 - .1; u += .36) f.add(m.flat, new THREE.CylinderGeometry(.11, .13, .4, 8, 1, false, -PI / 2, PI), [u, H + rise + .09, 0], [0, 0, PI / 2], shade(0xa8482e, .9 + rnd() * .28));
  { const px = w / 2 + .03, ez = d / 2 + over - .02, ey = H + rise - Math.sin(pitch) * L; f.tube(m.metal, [[px, ey, ez], [px + .06, ey - .2, ez - .12], [px + .05, ey - .45, d / 2 + .12], [px + .05, .3, d / 2 + .12], [px + .1, .1, d / 2 + .28]], .045, 0xa8a8b4, 16, 6); }
  if (o.chimney !== undefined) {
    const cx = o.chimney, cz = -d * .18, base = H + rise * .45, top = H + rise + .65;
    f.box(m.flat, .52, top - base, .52, [cx, (top + base) / 2, cz], [0, 0, 0], 0x9a7462, .03);
    for (let y = base + .08; y < top - .08; y += .17) for (let k = 0; k < 4; k++) { const q = f.sub([cx, y, cz], k * PI / 2); q.add(m.flat, pillow(.24 + rnd() * .04, .14, .05, .02), [-.14, 0, .265], [0, 0, 0], shade(0xc08a70, .8 + rnd() * .35)); q.add(m.flat, pillow(.22 + rnd() * .04, .14, .05, .02), [.14, 0, .265], [0, 0, 0], shade(0xb47a62, .8 + rnd() * .35)); }
    f.box(m.flat, .7, .12, .7, [cx, top + .05, cz], [0, 0, 0], 0xb8aea6, .04); f.add(m.flat, new THREE.CylinderGeometry(.11, .14, .3, 10), [cx, top + .25, cz], [0, 0, 0], 0xb86a48);
  }
  const front = f.sub([0, 0, d / 2]), dx = o.doorX ?? -w * .2;
  doorAt(front, m, dx, .02, o.door ?? 0xa8603a);
  const spots = o.windows ?? [-w / 2 + 1.05, 0, w * .2, w / 2 - 1.1].filter(u => Math.abs(u - dx) > 1.55);
  let last = -99; for (const u of spots) { if (u - last < 1.9) continue; last = u; windowAt(front, m, rnd, u, 1.55, .92, 1.0, { shutters: o.shutters, flowers: o.flowers }); }
  for (const s2 of [-1, 1]) { const end = f.sub([s2 * w / 2, 0, 0], s2 * PI / 2); windowAt(end, m, rnd, -s2 * .9, 1.55, .85, 1.0, { shutters: o.shutters, curtain: 0xe8b0a0 }); windowAt(end, m, rnd, s2 * 1.35, 1.55, .6, .8); }
  windowAt(f.sub([0, 0, -d / 2], PI), m, rnd, 1.2, 1.55, 1, 1);
  ctx.solid.box(x, z, w + .2, d + .2, ry, y0 - 3, y0 + 4);
  if (o.porch) {
    const P = 1.6, ph = H - .2;
    for (let u = -w / 2 + .1; u < w / 2 - .1; u += .26) f.box(m.wood, .245, .09, P, [u + .13, -.045, d / 2 + P / 2 + .02], [0, 0, 0], shade(0xb08058, .85 + rnd() * .3), .014);
    f.box(m.wood, w, .18, .08, [0, -.13, d / 2 + P + .02], [0, 0, 0], DARK);
    const posts = [-w / 2 + .15, dx - .95, dx + .95, w / 2 - .15];
    for (const u of posts) { f.box(m.wood, .14, ph, .14, [u, ph / 2, d / 2 + P - .08], [0, 0, (rnd() - .5) * .014], TRIM, .035); f.box(m.wood, .2, .12, .2, [u, .06, d / 2 + P - .08], [0, 0, 0], DARK, .03); for (const q of [-1, 1]) if (Math.abs(u + q * .4) < w / 2) f.box(m.wood, .06, .5, .08, [u + q * .2, ph - .24, d / 2 + P - .08], [0, 0, q * .72], TRIM); }
    f.box(m.wood, w + .1, .15, .16, [0, ph + .05, d / 2 + P - .08], [0, 0, 0], shade(TRIM, .85));
    const a = .24, pl = (P + .3) / Math.cos(a), N = 6;
    for (let i = 0; i < N; i++) { const q = pl - pl / N * (i + .5), g = softBox(w + .3, .05, pl / N * 1.18, .015), u = g.attributes.uv, p = g.attributes.position, nn = g.attributes.normal; for (let k = 0; k < u.count; k++) u.setXY(k, p.getX(k) / 1.8, (Math.abs(nn.getY(k)) > .5 ? i * .3 + (pl / N * .59 - p.getZ(k)) * .9 : i * .3 + .05) / 1.8); f.add(m.tile, g, [0, ph + .12 + Math.sin(a) * (pl - q) - .02, d / 2 - .02 + Math.cos(a) * q], [a - .07, 0, 0], shade(0xffffff, .9 + rnd() * .16)); }
    f.box(m.wood, w + .24, .05, pl - .05, [0, ph + .06 + Math.sin(a) * pl / 2, d / 2 + Math.cos(a) * pl / 2], [a, 0, 0], DARK, .008);
    for (let i = 0; i + 1 < posts.length; i++) { const u0 = posts[i], u1 = posts[i + 1]; if (Math.abs((u0 + u1) / 2 - dx) < 1) continue; const len = u1 - u0 - .14, mid = (u0 + u1) / 2, [rx, rz] = W(mid, d / 2 + P - .08); ctx.solid.box(rx, rz, len, .14, ry, y0 - .5, y0 + 1); f.box(m.wood, len, .09, .1, [mid, .78, d / 2 + P - .08], [0, 0, 0], WHITE); f.box(m.wood, len, .07, .07, [mid, .18, d / 2 + P - .08], [0, 0, 0], WHITE); for (let u = u0 + .26; u < u1 - .15; u += .24) f.box(m.wood, .07, .58, .05, [u, .48, d / 2 + P - .08], [0, 0, 0], WHITE, .012); }
    const [sx, sz] = W(dx, d / 2 + P + .35), gh = ctx.height(sx, sz), count = Math.max(1, Math.round((y0 - gh) / .18));
    for (let i = 0; i < count; i++) f.box(m.wood, 1.5, .09, .34, [dx, -.06 - (i + .5) * (y0 - gh) / count, d / 2 + P + .18 + i * .3], [0, 0, 0], shade(0xa87448, 1 - i * .06), .02);
    const [fx, fz] = W(0, d / 2 + P / 2); ctx.solid.floor(fx, fz, w, P + .1, ry, y0 + .01);
    const [rx, rz] = W(dx, d / 2 + P + .1 + count * .15); ctx.solid.floor(rx, rz, 1.5, count * .3 + .2, ry, y0, gh);
    for (const u of posts) { const [a2, b2] = W(u, d / 2 + P - .08); ctx.solid.circle(a2, b2, .12, y0 - 1, y0 + 3); }
  } else {
    front.box(m.wood, 1.9, .07, .8, [dx, 2.62, .36], [.3, 0, 0], TRIM); for (let u = -.86; u <= .87; u += .215) front.box(m.tile, .2, .05, .86, [dx + u, 2.68, .38], [.3, 0, 0]);
    for (const q of [-1, 1]) front.box(m.wood, .08, .7, .08, [dx + q * .82, 2.35, .24], [.72, 0, 0], DARK);
    const [sx, sz] = W(dx, d / 2 + .45), drop = y0 - ctx.height(sx, sz); front.box(m.flat, 1.5, Math.max(.16, drop), .6, [dx, -Math.max(.16, drop) / 2, .42], [0, 0, 0], 0x9c9088, .06);
  }
  const [mx, mz] = W(0, o.porch ? .8 : .2); ctx.marks.box(mx, mz, w + .5, d + (o.porch ? 2.1 : .8), ry, 'none');
  return { f, y0, W, w, d, H, dx };
}

const vanTex = () => paint('road van', 1024, 512, (g, w, h, rnd) => {
  const X = (x: number) => (x + 2.6) / 5.2 * w, Y = (y: number) => h - (y - .3) / 2.1 * h;
  const base = g.createLinearGradient(0, 0, 0, h); base.addColorStop(0, '#6a48b4'); base.addColorStop(.4, '#54329c'); base.addColorStop(.75, '#452686'); base.addColorStop(1, '#2e1a5c'); g.fillStyle = base; g.fillRect(0, 0, w, h);
  blotches(g, w, h, rnd, 24, 30, 120, .05, '20,6,50', '190,160,255');
  const cols = ['#e8382c', '#f6801e', '#fcc62c'];
  cols.forEach((c, i) => { const y = 1.03 + i * .135, turn = .36 + i * .2; g.strokeStyle = c; g.lineWidth = .125 / 2.1 * h; g.lineJoin = 'round'; g.lineCap = 'butt'; g.beginPath(); g.moveTo(X(-2.3 + i * .1), Y(y)); g.lineTo(X(turn - .3), Y(y)); g.quadraticCurveTo(X(turn), Y(y), X(turn + .16), Y(y + .17)); g.lineTo(X(turn + 1.05 - i * .03), Y(2.45)); g.stroke(); });
  g.strokeStyle = 'rgba(255,255,255,.2)'; g.lineWidth = 7; g.beginPath(); g.moveTo(X(-2.3), Y(1.42)); g.lineTo(X(2.4), Y(1.42)); g.stroke();
  const low = g.createLinearGradient(0, Y(.85), 0, Y(.45)); low.addColorStop(0, 'rgba(20,8,40,0)'); low.addColorStop(1, 'rgba(20,8,40,.55)'); g.fillStyle = low; g.fillRect(0, Y(.85), w, h);
});

function canoe(a: At, mat: THREE.Material, wood: THREE.Material, len: number, colour: number) {
  const N = 26, K = 9, shade = new THREE.Color(colour).multiplyScalar(.6).getHex();
  const shell = (inner: boolean) => {
    const P: number[] = [], I: number[] = [];
    for (let i = 0; i <= N; i++) { const u = i / N * 2 - 1, e = Math.pow(Math.max(0, 1 - u * u), .62), half = (.41 - (inner ? .035 : 0)) * e + .006, sheer = .34 + .2 * Math.pow(Math.abs(u), 3), keel = .12 * Math.pow(Math.abs(u), 4) + (inner ? .04 : 0); for (let k = 0; k <= K; k++) { const q = k / K * PI; P.push(u * len / 2, sheer - (sheer - keel) * Math.pow(Math.sin(q), .7), -Math.cos(q) * half); if (i && k) { const c = i * (K + 1) + k, p = c - K - 1; inner ? I.push(p - 1, c - 1, c, p - 1, c, p) : I.push(p - 1, c, c - 1, p - 1, p, c); } } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
  };
  a.add(mat, shell(false), [0, 0, 0], [0, 0, 0], colour); a.add(mat, shell(true), [0, 0, 0], [0, 0, 0], shade);
  for (const s of [-1, 1]) { const pts: V3[] = []; for (let i = 0; i <= 8; i++) { const u = i / 4 - 1; pts.push([u * len / 2, .34 + .2 * Math.pow(Math.abs(u), 3), s * (.4 * Math.pow(Math.max(0, 1 - u * u), .62) + .004)]); } a.tube(wood, pts, .033, 0xe8b870, 22, 6); }
  for (const u of [-.42, 0, .42]) a.box(wood, .12, .04, .74 * Math.pow(1 - u * u, .62), [u * len / 2, .3, 0], [0, 0, 0], 0xd89a58, .012);
}

function buildVan(ctx: Ctx, m: Mats, p: V3, ry: number) {
  const b = new Batch(ctx.scene, 'road van', p, ry), a = At.of(b, [0, 0, 0]);
  const car = shinyMat({ map: vanTex(), rough: .3, metal: .05 }), paintM = shinyMat({ rough: .34 }), chrome = shinyMat({ metal: .85, rough: .22 }), glass = m.glass;
  const body: Body = {
    top: [[-2.5, 1.06], [-2.47, 1.18], [-2.39, 1.28], [-2.23, 1.35], [-1.98, 1.42], [-1.45, 2.12], [-1.25, 2.23], [-.9, 2.28], [1.9, 2.28], [2.3, 2.23], [2.43, 2.14], [2.5, 1.98]],
    bottom: [[-2.5, .74], [-2.46, .6], [-2.34, .5], [2.34, .5], [2.46, .6], [2.5, .74]],
    half: [[-2.5, .8], [-2.46, .9], [-2.34, .97], [-2.0, 1.02], [2.2, 1.02], [2.4, .99], [2.5, .92]],
    arches: [[-1.55, .42, .53], [1.5, .42, .53]], belt: 1.36, tumble: .1, roof: .3,
  };
  a.add(car, loft(body, .12));
  const zAt = (y: number) => 1.02 - .1 * Math.max(0, Math.min(1, (y - 1.36) / .9));
  const win = (s: number, q: [number, number][], curtain: number, tied: boolean) => {
    const cx = q.reduce((v, p) => v + p[0], 0) / q.length, cy = q.reduce((v, p) => v + p[1], 0) / q.length;
    const onSide = (x: number, y: number, off: number): V3 => [x, y, s * (zAt(y) + off)];
    const flatShape = (pts: [number, number][], off: number, mat: THREE.Material, tint: number) => { const sh = new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], p[1]))), g = new THREE.ShapeGeometry(sh, 6), P = g.attributes.position; for (let i = 0; i < P.count; i++) P.setXYZ(i, P.getX(i), P.getY(i), s * (zAt(P.getY(i)) + off)); if (s < 0) { const I = g.index!; for (let i = 0; i < I.count; i += 3) { const t = I.getX(i); I.setX(i, I.getX(i + 1)); I.setX(i + 1, t); } } g.computeVertexNormals(); a.add(mat, g, [0, 0, 0], [0, 0, 0], tint); };
    flatShape(q, .012, glass, 0x5a7c9c);
    const round: V3[] = []; q.forEach((p, i) => { const n = q[(i + 1) % q.length], pr = q[(i + q.length - 1) % q.length]; const lerp = (o: [number, number], k: number): V3 => onSide(p[0] + (o[0] - p[0]) * k, p[1] + (o[1] - p[1]) * k, .022); round.push(lerp(pr, .16), onSide(p[0] + (cx - p[0]) * .04, p[1] + (cy - p[1]) * .04, .022), lerp(n, .16)); });
    a.tube(chrome, round, .026, 0xe8ecf4, 56, 6, true);
    if (curtain) {
      const xs = q.map(p => p[0]), ys = q.map(p => p[1]), x0 = Math.min(...xs) + .07, x1 = Math.max(...xs) - .07, y0 = Math.min(...ys) + .05, y1 = Math.max(...ys) - .05, w = x1 - x0, h = y1 - y0;
      for (const [e, d] of tied ? [[x0, 1], [x1, -1]] : [[x1, -1]]) flatShape([[e, y1], [e + d * w * .3, y1], [e + d * w * .2, y0 + h * .66], [e + d * w * .07, y0 + h * .36], [e + d * w * .17, y0], [e, y0]], .02, m.flat, curtain);
      flatShape([[x0, y1], [x1, y1], [x1, y1 - .08], [x0 + w * .75, y1 - .13], [x0 + w * .5, y1 - .08], [x0 + w * .25, y1 - .13], [x0, y1 - .08]], .024, m.flat, new THREE.Color(curtain).multiplyScalar(.82).getHex());
    }
  };
  for (const s of [-1, 1]) {
    win(s, [[-1.78, 1.5], [-.82, 1.5], [-.82, 2.05], [-1.38, 2.05]], 0, false);
    win(s, [[-.62, 1.54], [.34, 1.54], [.34, 2.05], [-.62, 2.05]], 0xf6c45c, true);
    win(s, [[1.3, 1.54], [2.18, 1.54], [2.12, 2.04], [1.3, 2.04]], 0xf6c45c, true);
    for (const x of [-1.86, -.72]) a.box(m.flat, .022, x < -1 ? .72 : 1.4, .012, [x, x < -1 ? 1.12 : 1.34, s * zAt(x < -1 ? 1.12 : 1.34) * 1.0 + s * .001], [s * -.045 * (x < -1 ? 0 : 1), 0, 0], 0x1e1038, .003);
    for (const x of [-.9, .5]) { a.box(chrome, .2, .05, .05, [x, 1.33, s * 1.05], [0, 0, 0], 0xe8ecf4, .02); }
    a.pole(chrome, [-2.05, .985, s * 1.028], [2.32, .985, s * 1.028], .016, .016, 0xdfe4ee, 6);
    for (const [ax] of body.arches!) { const pts: V3[] = []; for (let k = 0; k <= 10; k++) { const q = k / 10 * PI; pts.push([ax - Math.cos(q) * .55, .42 + Math.sin(q) * .55, s * 1.03]); } a.tube(paintM, pts, .042, 0x351e6c, 20, 6); }
    a.box(chrome, 1.9, .08, .2, [0, .47, s * .98], [0, 0, 0], 0xc8ccd8, .03);
    for (let k = -4; k <= 4; k++) a.box(m.flat, .05, .015, .16, [k * .2, .515, s * .99], [0, 0, 0], 0x50505c, .004);
    a.tube(chrome, [[-1.8, 1.45, s * 1.0], [-1.9, 1.55, s * 1.16], [-1.9, 1.66, s * 1.2]], .02, 0xd0d4e0, 10, 5);
    a.add(paintM, new THREE.SphereGeometry(.1, 12, 9), [-1.9, 1.72, s * 1.22], [0, s * .3, 0], 0x54329c, [.55, 1.25, 1]); a.add(glass, new THREE.CircleGeometry(.082, 12), [-1.835, 1.72, s * 1.22], [0, PI / 2, 0], 0xb0c8d8, [1, 1.2, 1]);
    wheel(a, -1.55, .43, s * .9, .43, paintM, chrome, 0xe8e2d0); wheel(a, 1.5, .43, s * .9, .43, paintM, chrome, 0xe8e2d0);
  }
  const scr = (k: number, z: number, off = .016): V3 => [-1.98 + .53 * k - .797 * off, 1.42 + .70 * k + .604 * off, z];
  for (const s of [-1, 1]) {
    const q = [scr(.1, s * .05), scr(.1, s * .83), scr(.87, s * .76), scr(.87, s * .05)], P: number[] = []; for (const i of s > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]) P.push(...q[i]);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); a.add(glass, g, [0, 0, 0], [0, 0, 0], 0x7094b0);
    a.tube(chrome, q.map(p => [p[0] - .008, p[1] + .006, p[2]] as V3), .024, 0xe8ecf4, 40, 6, true);
    a.tube(m.flat, [scr(.1, s * .2, .04), scr(.4, s * .55, .05)], .012, 0x202028, 4, 4);
  }
  for (let k = 0; k < 5; k++) a.box(chrome, .04, .034, .86, [-2.505, .74 + k * .062, 0], [0, 0, 0], 0xdfe4ee, .012);
  for (const s of [-1, 1]) {
    a.add(chrome, new THREE.TorusGeometry(.13, .032, 8, 20), [-2.5, .93, s * .66], [0, PI / 2, 0], 0xeef2f8);
    a.add(chrome, new THREE.SphereGeometry(.12, 14, 8), [-2.49, .93, s * .66], [0, 0, 0], 0xfff4c8, [.42, 1, 1]);
    a.add(paintM, new THREE.SphereGeometry(.055, 10, 8), [-2.45, 1.16, s * .68], [0, 0, 0], 0xf6901e, [.6, 1, 1.4]);
    a.box(chrome, .04, .36, .14, [2.5, 1.12, s * .82], [0, 0, 0], 0xe0e4ee, .02); a.box(paintM, .05, .2, .1, [2.515, 1.18, s * .82], [0, 0, 0], 0xe82c24, .025); a.box(paintM, .05, .09, .1, [2.515, 1.01, s * .82], [0, 0, 0], 0xf8a020, .025);
    a.box(chrome, .03, .46, .66, [2.497, 1.67, s * .4], [0, 0, 0], 0xdfe4ee, .12); a.box(glass, .035, .38, .58, [2.503, 1.67, s * .4], [0, 0, 0], 0x5a7c9c, .1);
    a.add(m.flat, new THREE.PlaneGeometry(.56, .09), [2.525, 1.815, s * .4], [0, PI / 2, 0], 0xf6b23c);
  }
  a.add(m.signs, card(1.36, .48, 0, 160, 512, 192), [2.508, 1.14, 0], [0, PI / 2, 0]);
  for (const x of [-2.55, 2.56]) { const s = Math.sign(x); a.tube(chrome, [[x - s * .34, .6, -1.03], [x - s * .04, .6, -.96], [x + s * .03, .6, -.6], [x + s * .04, .6, 0], [x + s * .03, .6, .6], [x - s * .04, .6, .96], [x - s * .34, .6, 1.03]], .085, 0xe4e8f2, 36, 10); for (const z of [-.55, .55]) a.box(chrome, .08, .26, .09, [x + s * .08, .63, z], [0, 0, 0], 0xf0f2f8, .035); }
  a.box(m.flat, .03, .16, .44, [2.6, .5, 0], [0, 0, 0], 0xf4eee0, .02); a.pole(chrome, [2.3, .4, .5], [2.68, .4, .5], .05, .055, 0xa0a4b0, 10);
  for (const x of [-.95, .5, 1.75]) { a.pole(chrome, [x, 2.42, -.95], [x, 2.42, .95], .032, .032, 0xc8ccd8); for (const s of [-1, 1]) a.box(m.flat, .1, .16, .08, [x, 2.33, s * .82], [0, 0, 0], 0x383440, .02); }
  for (const z of [-.95, .95]) a.pole(chrome, [-1.05, 2.45, z], [1.85, 2.45, z], .025, .025, 0xc8ccd8);
  canoe(a.sub([.25, 2.45, .43], 0, .02), paintM, paintM, 4.2, 0xd8362c);
  canoe(a.sub([.75, 2.49, -.45], -.03), paintM, paintM, 4.1, 0x2f9a4c);
  for (const x of [-.95, 1.75]) a.tube(m.flat, [[x, 2.42, -.95], [x + .03, 2.86, -.52], [x, 2.8, 0], [x - .03, 2.86, .5], [x, 2.42, .95]], .016, 0x3a2c24, 20, 4);
  a.pole(chrome, [-1.7, 1.95, -.95], [-1.82, 2.95, -.98], .012, .008, 0xc0c4d0, 5);
  b.finish();
  const flag = new THREE.BufferGeometry(); flag.setAttribute('position', new THREE.Float32BufferAttribute([0, .11, 0, 0, -.11, 0, .42, 0, 0], 3)); flag.computeVertexNormals();
  const fm = new THREE.Mesh(flag, new THREE.MeshLambertMaterial({ color: 0xfcc62c, side: THREE.DoubleSide })); fm.position.set(-1.815, 2.82, -.977); b.group.add(fm);
  return { group: b.group, flag: fm };
}

function mid(x: number) { const [a, b] = x < 66 ? [ROADS[1][0], ROADS[1][1]] : x < 92 ? [ROADS[1][1], ROADS[1][2]] : [ROADS[1][2], ROADS[1][3]]; const k = (b[1] - a[1]) / (b[0] - a[0]), l = Math.hypot(1, k); return { z: a[1] + (x - a[0]) * k, tx: 1 / l, tz: k / l, ry: -Math.atan(k) }; }
const st = (x: number, t: number) => { const q = mid(x); return { x: x - q.tz * t, z: q.z + q.tx * t, ry: q.ry }; };

function buildFar(ctx: Ctx) {
  const rnd = ctx.random(907), N = 120, R = 470, mid = Math.atan2(-.75, -.66), span = 2.5, P: number[] = [], C: number[] = [], I: number[] = [];
  const haze = new THREE.Color(0xbcd7e6), foot = new THREE.Color(0x9fbdd3), shadeC = new THREE.Color(0x8aa6c4), lightC = new THREE.Color(0xa9c1d6), snow = new THREE.Color(0xf6f8fb), snowS = new THREE.Color(0xc3d6ee);
  const peaks = [[-.95, 90, .3], [-.6, 126, .27], [-.27, 108, .22], [.02, 150, .3], [.34, 118, .24], [.62, 136, .28], [.98, 98, .3]];
  const top = (a: number) => { let h = 34; for (const [c, v, w] of peaks) h = Math.max(h, v * (1 - Math.pow(Math.abs(a - c) / (w * 1.9), .82))); return h; };
  const H = Array.from({ length: N + 1 }, (_, i) => top((i / N - .5) * span) + (rnd() - .5) * 7 + Math.sin(i * 1.7) * 1.6);
  for (let i = 0; i <= N; i++) {
    const a = mid + (i / N - .5) * span, h = H[i], lit = H[Math.min(N, i + 2)] < H[Math.max(0, i - 2)], line = h - Math.max(0, h - 66) * (.5 + rnd() * .42) - 1;
    const rows: [number, THREE.Color][] = [[-12, haze], [30, haze], [Math.min(line, h) * .82, foot], [line, lit ? lightC : shadeC], [line + .1, h > 68 ? (lit ? snow : snowS) : lit ? lightC : shadeC], [h, h > 68 ? (lit ? snow : snowS) : lit ? lightC : shadeC]];
    for (const [y, c] of rows) { const r = R + (h - y) * -.2; P.push(80 + Math.cos(a) * r, y, 6 + Math.sin(a) * r); C.push(c.r, c.g, c.b); }
    if (i) for (let k = 0; k < 5; k++) { const o = (i - 1) * 6 + k, q = i * 6 + k; I.push(o, q, o + 1, o + 1, q, q + 1); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I);
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, toneMapped: false, transparent: true, side: THREE.DoubleSide })); m.name = 'far mountains'; m.renderOrder = -1; ctx.scene.add(m); return m;
}

function beside(line: number, x: number, t: number) {
  const R = ROADS[line]; let i = 0; while (i < R.length - 2 && x > R[i + 1][0]) i++;
  const a = R[i], b = R[i + 1], k = (b[1] - a[1]) / (b[0] - a[0]), l = Math.hypot(1, k), z = a[1] + (x - a[0]) * k;
  return { x: x - k / l * t, z: z + t / l, ry: Math.atan2(-k, 1) + (t > 0 ? PI : 0) };
}
function buildRoadside(ctx: Ctx) {
  const rnd = ctx.random(5311), R = (a: number, b: number) => a + rnd() * (b - a), flat = streetMat(), signs = paintMat({ map: atlas() }), lo = ctx.quality === 0;
  const T = ctx.plants, groups: { g: THREE.Object3D; x: number; z: number }[] = [];
  const box = new THREE.BoxGeometry(1, 1, 1), ball = new THREE.IcosahedronGeometry(1, 0);
  let a!: At;
  const spot = (line: number, x: number, t: number) => { const p = beside(line, x, t), y = ctx.height(p.x, p.z); return { p, y, f: a.sub([p.x, y, p.z], p.ry) }; };
  const bx = (f: At, w: number, h: number, d: number, pos: V3, tint: number, r: V3 = [0, 0, 0]) => f.add(flat, box, pos, r, tint, [w, h, d]);
  const stones = [0xb8a896, 0xcabaa4, 0xa39486, 0xd6c6ac, 0x968a82];
  const wall = (line: number, x: number, t: number, len: number) => {
    const { p } = spot(line, x, t), c = Math.cos(p.ry), s = Math.sin(p.ry), step = lo ? 1.15 : .6;
    for (let u = -len / 2; u < len / 2; u += step) { const wx = p.x + u * c, wz = p.z - u * s, f = a.sub([wx, ctx.height(wx, wz), wz], p.ry);
      for (let row = 0; row < 3; row++) bx(f, step * R(.86, 1.06), R(.2, .25), R(.34, .42), [row % 2 ? step * .45 : 0, .08 + row * .21, R(-.03, .03)], stones[Math.floor(rnd() * 5)], [R(-.05, .05), R(-.08, .08), R(-.05, .05)]);
      bx(f, step * .98, .1, .5, [0, .72, 0], 0xdccdb0, [R(-.03, .03), R(-.04, .04), R(-.03, .03)]); }
    for (let u = -len / 2; u <= len / 2; u += 1.4) ctx.solid.circle(p.x + u * c, p.z - u * s, .5);
    ctx.marks.box(p.x, p.z, len, 1.1, p.ry, 'short');
  };
  const olive = (line: number, x: number, t: number) => { const p = beside(line, x, t); T.tree(p.x, p.z, { s: R(3.6, 4.8), kind: 0, tint: 0xd6f4ea }); ctx.solid.circle(p.x, p.z, .35); ctx.marks.circle(p.x, p.z, .7, 'short'); T.tuft(p.x + .7, p.z + .3, { s: .35 }); };
  const jar = new THREE.LatheGeometry([[0, 0], [.13, 0], [.22, .16], [.21, .3], [.11, .42], [.1, .47], [.15, .52], [.12, .52], [.08, .46]].map(v => new THREE.Vector2(v[0], v[1])), lo ? 6 : 8);
  const pots = (line: number, x: number, t: number, n: number) => { const { p, f } = spot(line, x, t); for (let i = 0; i < n; i++) { const u = (i - (n - 1) / 2) * .52 + R(-.1, .1), v = R(-.2, .2), k = R(.7, 1.35); f.add(flat, jar, [u, 0, v], [0, R(0, 6), 0], [0xc0683a, 0xb8562e, 0xd08048, 0xa85a3c][Math.floor(rnd() * 4)], [k, k, k]); if (i % 2 === 0) for (let j = 0; j < 4; j++) f.add(flat, ball, [u + R(-.08, .08), .54 * k + R(0, .1), v + R(-.08, .08)], [R(0, 3), R(0, 3), 0], j ? 0x5c8a34 : 0xe8607a, [.09, .08, .09]); } ctx.solid.box(p.x, p.z, n * .55, .6, p.ry); };
  const bench = (line: number, x: number, t: number) => {
    const { p, f, y } = spot(line, x, t), wood = 0xa86a40;
    for (let k = 0; k < 3; k++) { bx(f, 1.7, .05, .13, [0, .44, -.15 + k * .15], wood + (k % 2) * 0x080604); bx(f, 1.7, .12, .045, [0, .62 + k * .15, -.26 - k * .035], wood + (k % 2) * 0x080604, [-.22, 0, 0]); }
    for (const u of [-.75, .75]) { bx(f, .07, .44, .46, [u, .22, -.02], 0x3c4a44); bx(f, .07, .66, .06, [u, .7, -.3], 0x3c4a44, [-.22, 0, 0]); bx(f, .09, .05, .5, [u, .62, -.04], 0x3c4a44); }
    ctx.solid.box(p.x, p.z, 1.8, .6, p.ry, y - 1, y + 1);
  };
  const fountain = (line: number, x: number, t: number) => {
    const { p, f } = spot(line, x, t), cream = 0xe8d8b6, trim = 0xcdb48c, teal = 0x3f8a86, copper = 0xc87840;
    bx(f, 1.7, .18, 1.2, [0, .06, .15], trim); bx(f, 1.34, 1.7, .5, [0, .98, -.25], cream); for (const u of [-.66, .66]) { bx(f, .2, 1.8, .6, [u, 1.0, -.23], trim); bx(f, .28, .12, .68, [u, 1.94, -.23], cream); }
    f.add(flat, new THREE.CircleGeometry(.42, lo ? 8 : 14, 0, PI), [0, 1.34, .006], [0, 0, 0], 0x8a7258); bx(f, .84, .66, .012, [0, 1.01, .0], 0x8a7258);
    f.add(flat, new THREE.TorusGeometry(.46, .065, 4, lo ? 8 : 14, PI), [0, 1.34, .02], [0, 0, 0], trim);
    for (let k = 0; k < 7; k++) for (let j = 0; j < 2; j++) bx(f, .11, .11, .02, [-.36 + k * .12, .78 + j * .12, .012], (k + j) % 2 ? teal : 0xf2ead2);
    bx(f, 1.6, .14, .7, [0, 1.98, -.22], cream); f.add(flat, new THREE.SphereGeometry(.46, lo ? 8 : 14, 5, 0, PI * 2, 0, PI / 2), [0, 2.04, -.22], [0, 0, 0], teal); f.add(flat, ball, [0, 2.56, -.22], [0, 0, 0], copper, [.08, .14, .08]);
    f.add(flat, new THREE.CylinderGeometry(.035, .035, .2, 6), [0, 1.14, .1], [PI / 2, 0, 0], copper); f.add(flat, ball, [0, 1.14, .01], [0, 0, 0], copper, [.09, .09, .05]);
    for (const [w, d, u, v] of [[1.1, .1, 0, .62], [.1, .62, -.52, .32], [.1, .62, .52, .32]]) bx(f, w, .34, d, [u, .32, v], trim);
    bx(f, .96, .04, .56, [0, .4, .31], 0x5cb0c0); bx(f, .022, .72, .022, [0, .77, .2], 0xbfe8ee);
    f.add(flat, new THREE.CylinderGeometry(.075, .055, .1, 8, 1), [.43, .92, .07], [0, 0, .12], copper); f.add(flat, new THREE.TorusGeometry(.04, .01, 4, 7), [.51, .93, .07], [0, 0, 0], copper);
    f.tube(flat, [[.43, .98, .07], [.46, 1.12, .05], [.5, 1.3, .02]], .008, 0x6a5a48, 4, 3);
    ctx.solid.box(p.x, p.z, 1.7, 1.3, p.ry); ctx.marks.circle(p.x, p.z, 1.6, 'gravel');
    for (const s2 of [-1, 1]) T.flowers(p.x + Math.cos(p.ry) * s2 * 1.5, p.z - Math.sin(p.ry) * s2 * 1.5, { s: .5, kind: s2 > 0 ? 1 : 5 });
  };
  const laundry = (line: number, x: number, t: number) => {
    const { p, f } = spot(line, x, t);
    for (const u of [-2.1, 2.1]) { f.pole(flat, [u, 0, 0], [u, 1.85, 0], .06, .045, 0x8a5a3a, 5); bx(f, .34, .06, .06, [u, 1.82, 0], 0x8a5a3a); ctx.solid.circle(...((q: V3) => [q[0], q[2], .15] as const)(f.at(u, 0, 0))); }
    f.rope(flat, [-2.1, 1.8, 0], [2.1, 1.8, 0], .12, .01, 0xe8e0cc, 10);
    let u = -1.8;
    for (const [w, h, tint] of [[.7, .8, 0xf4eee0], [.45, .55, 0x3f7cc4], [.55, .7, 0xe0a030], [.9, .9, 0xd85a4a], [.4, .5, 0x5c8a5a]]) {
      const g = new THREE.PlaneGeometry(w, h, 3, 2), q = g.attributes.position; for (let i = 0; i < q.count; i++) q.setZ(i, Math.sin(q.getX(i) * 11 + u * 3) * .05 * (.5 - q.getY(i) / h)); g.computeVertexNormals();
      const y = 1.8 - .24 * Math.max(0, 1 - ((u + w / 2) / 2.1) ** 2) - h / 2;
      f.add(flat, g, [u + w / 2, y, 0], [0, 0, 0], tint); f.add(flat, g, [u + w / 2, y, 0], [0, PI, 0], tint);
      for (const v of [.1, w - .1]) bx(f, .035, .1, .05, [u + v, y + h / 2, 0], 0xc89058); u += w + .14;
    }
    ctx.marks.box(p.x, p.z, 5.4, 3, p.ry, 'short');
  };
  const bicycle = (line: number, x: number, t: number) => {
    const { p, f } = spot(line, x, t), b2 = f.sub([0, 0, 0], 0, -.12), red = 0x2f8a7a, dk = 0x2c2a30;
    for (const u of [-.55, .55]) { b2.add(flat, new THREE.TorusGeometry(.32, .035, 4, lo ? 10 : 16), [u, .355, 0], [0, 0, 0], dk); for (let k = 0; k < 4; k++) bx(b2, .6, .012, .012, [u, .355, 0], 0xc8ccd0, [0, 0, k * PI / 4]); }
    for (const [p0, p1] of [[[-.55, .355], [-.08, .34]], [[-.08, .34], [-.2, .78]], [[-.55, .355], [-.2, .72]], [[-.2, .72], [.38, .76]], [[-.08, .34], [.38, .72]], [[.55, .355], [.34, .92]]]) b2.pole(flat, [p0[0], p0[1], 0], [p1[0], p1[1], 0], .022, .022, red, 5);
    bx(b2, .24, .06, .1, [-.22, .84, 0], dk); b2.pole(flat, [.34, .92, -.24], [.34, .92, .24], .018, .018, dk, 4); bx(b2, .26, .2, .24, [.55, .82, 0], 0xc89058); for (let j = 0; j < 3; j++) b2.add(flat, ball, [.5 + j * .06, .95, R(-.05, .05)], [0, j, 0], j ? 0x6fa044 : 0xe8c040, [.07, .07, .07]);
    ctx.solid.box(p.x, p.z, 1.6, .4, p.ry);
  };
  const post = (line: number, x: number, t: number, to: [number, number, number][]) => {
    const { p, f, y } = spot(line, x, t), sb = At.of(signB, [p.x, y, p.z]);
    f.pole(flat, [0, -.2, 0], [0, 2.75, 0], .085, .07, 0x8a5a3a, 7); f.add(flat, ball, [0, 2.8, 0], [0, 0, 0], 0x6a3c24, [.12, .12, .12]);
    for (let k = 0; k < 3; k++) f.add(flat, ball, [Math.cos(k * 2.2) * .22, .06, Math.sin(k * 2.2) * .22], [R(0, 3), R(0, 3), 0], stones[k], [.18, .13, .17]);
    const s2 = new THREE.Shape(); s2.moveTo(-.12, -.17); s2.lineTo(1.3, -.17); s2.lineTo(1.55, 0); s2.lineTo(1.3, .17); s2.lineTo(-.12, .17); const g = new THREE.ExtrudeGeometry(s2, { depth: .06, bevelEnabled: false }); g.translate(0, 0, -.03);
    to.forEach(([name, tx, tz], i) => {
      const ry = Math.atan2(-(tz - p.z), tx - p.x), h = a.sub([p.x, y + 2.5 - i * .4, p.z], ry), words = sb.sub([0, 2.5 - i * .4, 0], ry);
      h.add(flat, g, [0, 0, 0], [0, 0, 0], 0x9a5c34);
      for (const side of [1, -1]) words.add(signs, card(1.34, .28, (name % 2) * 512, 512 + Math.floor(name / 2) * 96, 512, 96), [.62, 0, side * .037], [0, side > 0 ? 0 : PI, 0]);
    });
    ctx.solid.circle(p.x, p.z, .25); ctx.marks.circle(p.x, p.z, .8, 'gravel');
  };
  const signB = new Batch(ctx.scene, 'signposts');
  const set = (name: string, x: number, z: number, make: () => void) => { const b = new Batch(ctx.scene, name); a = At.of(b, [0, 0, 0]); make(); b.finish(); groups.push({ g: b.group, x, z }); };
  const to = (name: string, x: number, z: number): [number, number, number] => [SIGNS.indexOf(name), x, z];
  const P = (n: keyof typeof PLACES, label: string) => to(label, PLACES[n].x, PLACES[n].z);

  set('roadside west', -165, 50, () => {
    post(0, -119, 6.6, [P('park', 'THE PARK'), P('arch', 'THE OLD ARCH'), P('meadow', 'FLOWER MEADOW')]);
    wall(0, -131, 7.6, 11); olive(0, -127, 9.6); olive(0, -136, 10); bench(0, -131, 6.5); pots(0, -138.6, 6.6, 3);
    wall(0, -146, -7.5, 9); fountain(0, -156, -7.1); bench(0, -161, -6.6); olive(0, -163.5, -8.4); olive(0, -141, -10); pots(0, -152.6, -6.6, 2);
    laundry(0, -171, 7); wall(0, -184, 7.6, 9); pots(0, -165.6, 6.6, 3); bicycle(0, -176.6, 6.2); olive(0, -181, 8.6);
    post(0, -190, -6.6, [P('meadow', 'FLOWER MEADOW'), P('glasshouse', 'GLASS HOUSE'), P('square', 'THE SQUARE')]);
    wall(0, -207, -7.4, 8); olive(0, -212, -8.2); bench(0, -205, -6.5);
  });
  set('roadside east', 165, 8, () => {
    post(1, 112, 6.8, [P('plane', 'FLIGHT 72'), P('square', 'THE SQUARE'), P('giants', 'THE GIANTS')]);
    wall(1, 126, -7.6, 12); olive(1, 122, -9.4); olive(1, 131, -9.8); fountain(1, 137, -7); bench(1, 128, -6.5); pots(1, 141.5, -6.6, 3);
    laundry(1, 133, 7.2); wall(1, 134, 8.6, 9); pots(1, 127.5, 6.6, 2); bicycle(1, 139.4, 6.2);
    post(1, 154, -6.6, [P('waterfall', 'WATERFALL'), P('cave', 'CRYSTAL CAVE'), P('road', 'GREEN HOUSES')]);
    wall(1, 166, 7.6, 11); olive(1, 163, 9.4); olive(1, 171, 9.2); bench(1, 167, 6.5); pots(1, 174, 6.6, 3);
    wall(1, 189, -7.6, 10); olive(1, 193, -9.4); bench(1, 187, -6.5); pots(1, 196, -6.6, 2);
    post(1, 204, 6.6, [P('giants', 'THE GIANTS'), P('square', 'THE SQUARE')]);
    wall(1, 222, 7.6, 9); olive(1, 219, 9.4); pots(1, 228, 6.6, 3); wall(1, 232, -7.6, 8); olive(1, 236, -9);
  });
  signB.finish(false); groups.push({ g: signB.group, x: 40, z: 20 });
  return (at: THREE.Vector3) => { for (const q of groups) q.g.visible = q.g === signB.group || Math.hypot(at.x - q.x, at.z - q.z) < 150; };
}

function buildStreet(ctx: Ctx) {
  const rnd = ctx.random(17), b = new Batch(ctx.scene, 'green houses'), a = At.of(b, [0, 0, 0]);
  const cloth = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  cloth.onBeforeCompile = s => { s.uniforms.uTime = ctx.uTime; s.uniforms.uWind = ctx.uWind; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime, uWind;').replace('#include <begin_vertex>', `#include <begin_vertex>
    float wv = sin( uTime * 2.1 + position.x * 1.7 + position.z * 1.3 ) * .6 + sin( uTime * 4.3 + position.x * 5. + position.y * 4. ) * .25 + .35; transformed.z += wv * uv.x * .2 * uWind; transformed.x += wv * uv.x * .05 * uWind; transformed.y += abs( wv ) * uv.x * .03;`); };
  const m: Mats = { wood: paintMat({ map: grain() }), flat: paintMat(), leaf: paintMat({ side: THREE.DoubleSide }), tile: roof(), glass: shinyMat({ rough: .08, metal: .25 }), metal: shinyMat({ metal: .6, rough: .34 }), signs: paintMat({ map: atlas() }), cloth };
  const shade = (t: number, k: number) => new THREE.Color(t).multiplyScalar(k).getHex();
  const Y = (x: number, z: number) => ctx.height(x, z);
  const put = (x: number, t: number) => st(x, t);
  const H = (x: number, front: number, o: HouseOpt, turn = 0) => { const d = o.d ?? 5.6, south = front > 0, p = put(x, front + (south ? 1 : -1) * d / 2); return house(ctx, b, m, rnd, p.x, p.z, p.ry + (south ? PI : 0) + turn, o); };

  const home = H(77, -11.2, { w: 7.6, porch: true, chimney: 2.2, doorX: -.45, windows: [-2.7, 2.45], flowers: true, door: 0xc0683a, wall: 0x98ac4e });
  H(49.5, -23.5, { w: 6.8, d: 5.4, H: 2.75, chimney: -2, doorX: 1.5, shutters: 0x4a7a50, wall: 0x8aa050, door: 0x3f7a78 });
  H(78.5, -24, { w: 8.2, d: 6, H: 3, porch: true, chimney: 2.6, shutters: 0xb86a3c, wall: 0xa2ae54 }, .06);
  H(90, -19.5, { w: 7, d: 5.4, chimney: -2.2, shutters: 0x4a7a50, flowers: true, wall: 0x8ea448 }, -.12);
  H(61, -23, { w: 7, d: 5.4, H: 2.7, doorX: 1.4, wall: 0x9aa858 }, .1);
  H(65, 11, { w: 7, d: 5.4, H: 2.75, chimney: 2, shutters: 0xb86a3c, flowers: true, wall: 0x93a84c });

  const front = home.f.sub([0, 0, home.d / 2]);
  { const hooks = front.sub([home.dx + 1.5, 1.55, .05]); hooks.box(m.wood, 1.15, .14, .05, [0, 0, 0], [0, 0, 0], DARK); const cols = [[0x9a6a42, 0x4a2c20], [0xc8a878, 0x8a3a2c], [0x5c7a5c, 0xe0b048]]; cols.forEach(([c, band], i) => { hooks.add(m.metal, new THREE.SphereGeometry(.028, 8, 6), [(i - 1) * .4, .02, .09], [0, 0, 0], 0xd8a850); hat(hooks, m, [(i - 1) * .4, -.02, .08], c, band); }); }
  { const deck = home.f.sub([0, 0, home.d / 2]); tin(deck, m, rnd, [home.dx - .95, 0, .35], .1); tin(deck, m, rnd, [home.dx - 1.35, 0, .55], -.3); tin(deck, m, rnd, [2.9, 0, 1.15], -.15); tin(deck, m, rnd, [3.35, 0, .85], .2);
    const s2 = deck.sub([-2.6, 0, .75], .3); s2.box(m.wood, .5, .06, .4, [0, .36, 0], [0, 0, 0], 0xb0784c); for (const x of [-.19, .19]) for (const z of [-.14, .14]) s2.box(m.wood, .06, .34, .06, [x, .17, z], [x * .3, 0, -z * .4], DARK); s2.box(m.flat, .42, .09, .34, [0, .43, 0], [0, .1, 0], 0xb8402e, .04); }
  const [doorx, doorz] = home.W(home.dx, home.d / 2 + 2.2);
  for (let k = 0; k < 9; k++) { const p = put(77 - .2 + (rnd() - .5) * .3, -9 + k * .42); a.add(m.flat, new THREE.CylinderGeometry(.23 + rnd() * .08, .27 + rnd() * .08, .06, 7), [p.x, Y(p.x, p.z) + .015, p.z], [0, rnd() * 6, 0], shade(0x9c8a7c, .85 + rnd() * .3), [1, 1, .7]); }
  ctx.marks.circle(doorx, doorz, .6, 'gravel');
  const picket = () => { const s = new THREE.Shape(); s.moveTo(-.055, 0); s.lineTo(.055, 0); s.lineTo(.055, .62); s.lineTo(0, .72); s.lineTo(-.055, .62); return new THREE.ExtrudeGeometry(s, { depth: .03, bevelEnabled: false }); };
  const fence = (x0: number, t0: number, x1: number, t1: number) => { const A = put(x0, t0), B = put(x1, t1), len = Math.hypot(B.x - A.x, B.z - A.z), n = Math.round(len / .2), ang = Math.atan2(-(B.z - A.z), B.x - A.x), pk = picket(); for (let i = 0; i <= n; i++) { const k = i / n, x = A.x + (B.x - A.x) * k, z = A.z + (B.z - A.z) * k; a.add(m.wood, pk, [x, Y(x, z) + .03 + (rnd() - .5) * .02, z], [0, ang, (rnd() - .5) * .07], shade(0xf0e2c4, .86 + rnd() * .22)); } for (const h of [.2, .5]) a.pole(m.wood, [A.x, Y(A.x, A.z) + h, A.z], [B.x, Y(B.x, B.z) + h, B.z], .03, .03, 0xcaa070, 4); for (const P of [A, B]) a.box(m.wood, .12, .9, .12, [P.x, Y(P.x, P.z) + .42, P.z], [0, ang, 0], TRIM, .03); ctx.solid.box((A.x + B.x) / 2, (A.z + B.z) / 2, len, .14, ang); };
  fence(72.6, -6.5, 75.9, -6.5); fence(77.9, -6.5, 82.2, -6.5); fence(82.2, -6.5, 82.2, -10.6); fence(72.6, -6.5, 72.6, -9.4);
  for (let r = 0; r < 3; r++) { const p = put(80.2, -7.2 - r * .75), y = Y(p.x, p.z); a.box(m.flat, 2.8, .12, .46, [p.x, y + .02, p.z], [0, p.ry, 0], 0x7a5234, .05); for (let i = 0; i < 9; i++) { const q = put(78.95 + i * .31, -7.2 - r * .75); if (r === 1) { a.add(m.flat, new THREE.IcosahedronGeometry(.11, 1), [q.x, Y(q.x, q.z) + .13, q.z], [rnd(), rnd(), 0], shade(0x86b048, .9 + rnd() * .2), [1, .8, 1]); a.add(m.leaf, sprig(rnd, 10, .18, .08), [q.x, Y(q.x, q.z) + .08, q.z], [0, rnd() * 6, 0], 0x5a8a38); } else { a.add(m.leaf, sprig(rnd, 20, .15, .26 + r * .06), [q.x, Y(q.x, q.z) + .07, q.z], [0, rnd() * 6, 0], r ? 0x4f8a3a : 0x6a9a40); if (r === 2 && rnd() < .7) a.add(m.flat, bloom, [q.x, Y(q.x, q.z) + .26, q.z + .05], [rnd(), rnd(), 0], 0xe84430, [.05, .05, .05]); } } }
  { const p = put(77.4, -9.3); ctx.marks.box(p.x, p.z, 9.6, 6.4, p.ry, 'short'); }
  {
    const A = put(69.4, -6.9), B = put(72.3, -9.6), ya = Y(A.x, A.z), yb = Y(B.x, B.z), top = Math.max(ya, yb) + 1.62;
    for (const [P, y] of [[A, ya], [B, yb]] as const) { a.pole(m.wood, [P.x, y - .1, P.z], [P.x, top + .12, P.z], .06, .045, 0xb0784c); a.box(m.wood, .4, .06, .06, [P.x, top + .06, P.z], [0, Math.atan2(-(B.z - A.z), B.x - A.x) + PI / 2, 0], DARK); ctx.solid.circle(P.x, P.z, .09); }
    a.rope(m.flat, [A.x, top, A.z], [B.x, top, B.z], .09, .012, 0x584838, 14);
    const ang = Math.atan2(-(B.z - A.z), B.x - A.x), len = Math.hypot(B.x - A.x, B.z - A.z);
    const piece = (k: number, pts: number[][], tint: number) => {
      const g = new THREE.ShapeGeometry(new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], p[1])))).toNonIndexed(), src = g.attributes.position, out: number[] = [], uv: number[] = [];
      const cut = (A2: number[], B2: number[], C2: number[], n: number) => { if (!n) { for (const v of [A2, B2, C2]) { out.push(v[0], v[1], 0); uv.push(Math.min(1, -v[1] / .7), 0); } return; } const ab = [(A2[0] + B2[0]) / 2, (A2[1] + B2[1]) / 2], bc = [(B2[0] + C2[0]) / 2, (B2[1] + C2[1]) / 2], ca = [(C2[0] + A2[0]) / 2, (C2[1] + A2[1]) / 2]; cut(A2, ab, ca, n - 1); cut(ab, B2, bc, n - 1); cut(ca, bc, C2, n - 1); cut(ab, bc, ca, n - 1); };
      for (let i = 0; i < src.count; i += 3) cut([src.getX(i), src.getY(i)], [src.getX(i + 1), src.getY(i + 1)], [src.getX(i + 2), src.getY(i + 2)], 2);
      const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(out, 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); q.computeVertexNormals();
      const y = top - .09 * 4 * k * (1 - k) - .005; a.add(m.cloth, q, [A.x + (B.x - A.x) * k, y, A.z + (B.z - A.z) * k], [0, ang, 0], tint);
      for (const x of [pts[0][0] + .05, -pts[0][0] - .05]) a.box(m.wood, .035, .11, .04, [A.x + (B.x - A.x) * (k + x / len), y - .01, A.z + (B.z - A.z) * (k + x / len)], [0, ang, 0], 0xd8a868, .008);
    };
    piece(.16, [[-.22, 0], [-.42, -.16], [-.33, -.3], [-.23, -.23], [-.23, -.68], [.23, -.68], [.23, -.23], [.33, -.3], [.42, -.16], [.22, 0]], 0xd8443c);
    piece(.42, [[-.2, 0], [-.25, -.78], [-.05, -.78], [0, -.28], [.05, -.78], [.25, -.78], [.2, 0]], 0x3f6a9a);
    piece(.66, [[-.26, 0], [-.27, -.6], [-.13, -.64], [0, -.6], [.13, -.64], [.27, -.6], [.26, 0]], 0xf2e6c8);
    piece(.86, [[-.14, 0], [-.3, -.14], [-.22, -.24], [-.16, -.18], [-.17, -.46], [.17, -.46], [.16, -.18], [.22, -.24], [.3, -.14], [.14, 0]], 0xf0b030);
  }
  {
    const p = put(84.2, -8.4), y = Y(p.x, p.z), f = At.of(b, [p.x, y, p.z], p.ry - .25);
    for (const x of [-.55, .55]) for (const z of [-.42, .42]) f.box(m.wood, .1, .5, .1, [x, .2, z], [0, 0, 0], DARK);
    f.box(m.wood, 1.3, .08, 1.0, [0, .46, 0], [0, 0, 0], 0xa87448);
    for (let i = 0; i < 8; i++) { const x = -.56 + i * .16; f.box(m.wood, .155, .72, .9, [x, .86, 0], [0, 0, 0], shade(0xc89058, .86 + rnd() * .28), .014); }
    f.box(m.flat, .34, .42, .03, [-.18, .71, .455], [0, 0, 0], 0x2c1c14, .12);
    for (const s of [-1, 1]) { f.box(m.tile, 1.5, .07, .72, [0, 1.36, s * .29], [s * .56, 0, 0]); f.box(m.wood, 1.56, .05, .08, [0, 1.17, s * .59], [s * .56, 0, 0], TRIM); }
    f.box(m.wood, 1.56, .08, .1, [0, 1.56, 0], [0, 0, 0], TRIM);
    f.box(m.wood, .34, .04, .9, [-.18, .25, .82], [.56, 0, 0], 0xb08050); for (let i = 0; i < 5; i++) f.box(m.wood, .34, .03, .045, [-.18, .08 + i * .095, 1.14 - i * .15], [0, 0, 0], DARK, .006);
    f.add(m.leaf, weed(rnd, 60, .22), [.5, .05, .7], [0, 1, 0], 0xd8b858);
    ctx.solid.box(p.x, p.z, 1.3, 1.0, p.ry - .25); ctx.marks.circle(p.x, p.z + .6, 1.4, 'dirt');
  }

  {
    const w = 7.6, d = 4.6, S = 1.38, p = put(54.2, -9.2 - d * S / 2), ry = p.ry, c = Math.cos(ry), s = Math.sin(ry), W = (lx: number, lz: number): [number, number] => [p.x + (lx * c + lz * s) * S, p.z - (lx * s - lz * c) * S];
    let lo = 1e9, hi = -1e9; for (const x of [-w / 2, 0, w / 2]) for (const z of [-d / 2, d / 2, d / 2 + 3]) { const h = Y(...W(x, z)); lo = Math.min(lo, h); hi = Math.max(hi, h); }
    const y0 = Math.min(hi, lo + .6) + .12, f = At.of(b, [p.x, y0, p.z], ry), H = 3.2, wall = 0xd8a868;
    f.m.scale(new THREE.Vector3(S, S, S));
    f.box(m.flat, w - .05, (y0 - lo + .25) / S, d - .05, [0, -(y0 - lo + .25) / S / 2, 0], [0, 0, 0], 0x8c8078, .05);
    f.box(m.flat, w - .1, H, d - .1, [0, H / 2, 0], [0, 0, 0], shade(wall, .5));
    for (const [n, len, q] of [[0, w, d / 2], [PI, w, d / 2], [PI / 2, d, w / 2], [-PI / 2, d, w / 2]]) { const side = f.sub([0, 0, 0], n); for (let u = -len / 2; u < len / 2 - .1; u += .3) side.box(m.wood, Math.min(.3, len / 2 - u) - .006, H, .06, [u + Math.min(.3, len / 2 - u) / 2, H / 2, q - .015], [0, 0, 0], shade(wall, .86 + rnd() * .24), .016); side.box(m.wood, len + .15, .22, .12, [0, .1, q], [0, 0, 0], shade(DARK, 1.1)); }
    for (const x of [-1, 1]) for (const z of [-1, 1]) f.box(m.wood, .2, H + .1, .2, [x * w / 2, H / 2, z * d / 2], [0, 0, 0], DARK, .04);
    f.box(m.flat, w + .1, .16, d + .1, [0, H + .06, 0], [0, 0, 0], 0x9a7a66, .05);
    f.box(m.wood, w + .3, .2, .3, [0, H + .16, d / 2], [0, 0, 0], DARK, .06);
    for (let u = -w / 2; u < w / 2 - .1; u += .34) { const top = Math.abs(u + .17) < 2.1 ? 1.15 : .62; f.box(m.wood, .325, top, .08, [u + .17, H + .2 + top / 2, d / 2 - .02], [0, 0, 0], shade(wall, .9 + rnd() * .2), .02); }
    f.box(m.wood, 4.4, .14, .18, [0, H + 1.4, d / 2 - .02], [0, 0, 0], TRIM, .04); for (const x of [-1, 1]) { f.box(m.wood, 1.8, .14, .18, [x * 3, H + .87, d / 2 - .02], [0, 0, 0], TRIM, .04); f.box(m.wood, .14, .66, .18, [x * 2.17, H + 1.12, d / 2 - .02], [0, 0, 0], TRIM, .04); }
    f.add(m.signs, card(3.5, 1.09, 0, 0, 512, 160), [0, H + .78, d / 2 + .05]);
    f.box(m.wood, 3.66, 1.24, .06, [0, H + .78, d / 2 + .0], [0, 0, 0], DARK);
    f.add(m.metal, new THREE.CylinderGeometry(.5, .5, .9, 14), [-2.4, H + .75, -1], [0, 0, 0], 0x9aa0a8); f.add(m.metal, new THREE.ConeGeometry(.54, .25, 14), [-2.4, H + 1.32, -1], [0, 0, 0], 0x7c828c);
    const fr = f.sub([0, 0, d / 2]); doorAt(fr, m, 0, .02, 0x3f7a78); windowAt(fr, m, rnd, -2.35, 1.6, 1.7, 1.25, { curtain: 0xd85a3c, flowers: true }); windowAt(fr, m, rnd, 2.35, 1.6, 1.7, 1.25, { curtain: 0xd85a3c, flowers: true });
    for (const s2 of [-1, 1]) windowAt(f.sub([s2 * w / 2, 0, 0], s2 * PI / 2), m, rnd, 0, 1.6, 1.1, 1.1, { shutters: 0x3f7a78 });
    const P = 2.6, ph = 2.55;
    for (let u = -w / 2; u < w / 2 - .1; u += .3) f.box(m.wood, .29, .1, P, [u + .15, -.05, d / 2 + P / 2], [0, 0, 0], shade(0xa87450, .84 + rnd() * .3), .016);
    f.box(m.wood, w, .2, .1, [0, -.15, d / 2 + P], [0, 0, 0], DARK);
    for (const x of [-w / 2 + .12, -1.3, 1.3, w / 2 - .12]) { f.box(m.wood, .17, ph, .17, [x, ph / 2, d / 2 + P - .12], [0, 0, (rnd() - .5) * .02], 0x9a5c34, .05); f.box(m.wood, .28, .1, .28, [x, .05, d / 2 + P - .12], [0, 0, 0], DARK, .04); for (const q of [-1, 1]) if (Math.abs(x + q * .4) < w / 2) f.box(m.wood, .07, .6, .09, [x + q * .23, ph - .28, d / 2 + P - .12], [0, 0, q * .75], 0x9a5c34); const [a2, b2] = W(x, d / 2 + P - .12); ctx.solid.circle(a2, b2, .14, y0 - 1, y0 + 3); }
    f.box(m.wood, w + .2, .17, .18, [0, ph + .06, d / 2 + P - .12], [0, 0, 0], DARK, .04);
    const slope = .24, pl = P / Math.cos(slope);
    for (let i = 0; i < 20; i++) { const x = -w / 2 - .1 + (i + .5) * (w + .2) / 20, tint = i % 2 ? 0xf2e2bc : 0x2f9494, sw = (w + .2) / 20; f.box(m.flat, sw + .004, .045, pl, [x, ph + .14 + Math.sin(slope) * pl / 2, d / 2 + Math.cos(slope) * pl / 2], [slope, 0, 0], tint, .012); const scallop = new THREE.CircleGeometry(sw / 2, 8, PI, PI); f.add(m.leaf, scallop, [x, ph + .08, d / 2 + P + .03], [0, 0, 0], tint, [1, .9, 1]); f.add(m.leaf, new THREE.PlaneGeometry(sw, .08), [x, ph + .12, d / 2 + P + .03], [0, 0, 0], tint); }
    { const [sx, sz] = W(0, d / 2 + P + .4), gh = Y(sx, sz), n = Math.max(1, Math.round((y0 - gh) / .18)); for (let i = 0; i < n; i++) f.box(m.wood, 2.2, .1, .34, [0, -.06 - (i + .5) * (y0 - gh) / S / n, d / 2 + P + .18 + i * .3], [0, 0, 0], shade(0xa87448, 1 - i * .06), .025); const [fx, fz] = W(0, d / 2 + P / 2); ctx.solid.floor(fx, fz, w * S, (P + .1) * S, ry, y0 + .01); const [rx, rz] = W(0, d / 2 + P + .1 + n * .15); ctx.solid.floor(rx, rz, 2.2 * S, (n * .3 + .2) * S, ry, y0, gh); }
    const glassTea = new THREE.LatheGeometry([[0, 0], [.026, .004], [.02, .045], [.031, .1]].map(v => new THREE.Vector2(v[0], v[1])), 9);
    const tea = (f2: At, x: number, y: number, z: number) => { f2.add(m.flat, new THREE.CylinderGeometry(.048, .04, .008, 10), [x, y + .004, z], [0, 0, 0], 0xf4eee0); f2.add(m.leaf, glassTea, [x, y + .008, z], [0, 0, 0], 0xc8641c); f2.add(m.flat, new THREE.TorusGeometry(.031, .004, 4, 12), [x, y + .108, z], [PI / 2, 0, 0], 0xe8c060); };
    [[-2.3, 1.35], [2.2, 1.2]].forEach(([x, z], i) => {
      const t = f.sub([x, 0, d / 2 + z], rnd() * .4);
      t.add(m.wood, new THREE.CylinderGeometry(.46, .46, .06, 16), [0, .72, 0], [0, 0, 0], 0xc08050); t.add(m.metal, new THREE.TorusGeometry(.46, .022, 5, 24), [0, .72, 0], [PI / 2, 0, 0], 0xd09048); t.pole(m.wood, [0, 0, 0], [0, .7, 0], .07, .05, DARK); for (let k = 0; k < 3; k++) t.sub([0, 0, 0], k * 2.09).box(m.wood, .36, .06, .08, [.17, .04, 0], [0, 0, -.1], DARK);
      for (const a2 of [.2, 3.4]) { const st2 = t.sub([Math.cos(a2) * .78, 0, Math.sin(a2) * .5], -a2); st2.add(m.wood, new THREE.CylinderGeometry(.21, .23, .08, 12), [0, .4, 0], [0, 0, 0], 0xb07448); for (let k = 0; k < 3; k++) { const q = k * 2.09; st2.pole(m.wood, [Math.cos(q) * .2, 0, Math.sin(q) * .2], [Math.cos(q) * .11, .38, Math.sin(q) * .11], .032, .028, DARK, 6); } st2.add(m.flat, new THREE.SphereGeometry(.21, 12, 7), [0, .47, 0], [0, 0, 0], i ? 0x2f7a80 : 0xb8402e, [1, .34, 1]); st2.add(m.flat, new THREE.SphereGeometry(.028, 6, 5), [0, .545, 0], [0, 0, 0], 0xf0b840); }
      tea(t, .24, .75, .1); tea(t, -.2, .75, -.18);
      if (i === 0) { t.box(m.wood, .5, .05, .42, [-.02, .775, .04], [0, .2, 0], DARK); t.add(m.signs, card(.46, .38, 704, 96, 320, 256), [-.02, .804, .04], [-PI / 2, 0, .2]); for (const q of [-.05, .06]) t.box(m.flat, .03, .03, .03, [q, .82, .07 - q], [0, q * 20, 0], 0xffffff, .007); }
      else {
        const pot = new THREE.LatheGeometry([[0, 0], [.09, .005], [.13, .07], [.12, .14], [.06, .19], [.045, .23], [.07, .245], [.001, .265]].map(v => new THREE.Vector2(v[0], v[1])), 14);
        t.add(m.metal, pot, [-.05, .75, .12], [0, 0, 0], 0xd87840); t.tube(m.metal, [[.06, .83, .12], [.16, .9, .12], [.19, .98, .12]], .017, 0xd87840, 8, 6); t.add(m.metal, new THREE.TorusGeometry(.085, .013, 6, 14, PI * 1.3), [-.14, .88, .12], [0, 0, .9], 0xc06a38);
      }
      const [a2, b2] = W(x, d / 2 + z); ctx.solid.circle(a2, b2, .55 * S, y0 - 1, y0 + 1.8);
    });
    f.add(m.signs, card(1.5, .66, 320, 352, 384, 160), [0, .008, d / 2 + .85], [-PI / 2, 0, 0]);
    { const bn = f.sub([1.45, 0, d / 2 + .3]); bn.box(m.wood, 1.2, .07, .42, [0, .42, 0], [0, 0, 0], 0xb0784c); for (const x of [-.52, .52]) bn.box(m.wood, .08, .4, .38, [x, .2, 0], [0, 0, 0], DARK); bn.box(m.flat, .5, .12, .38, [-.3, .51, 0], [0, .08, 0], 0xb8402e, .05); bn.box(m.flat, .5, .12, .38, [.28, .51, 0], [0, -.06, 0], 0xe0a030, .05); }
    for (const x of [-3.45, -.85, .85, 3.45]) tin(f, m, rnd, [x, 0, d / 2 + P - .35], rnd() - .5);
    { const bd = f.sub([-3.0, 0, d / 2 + P + .5], .25); for (const s2 of [-1, 1]) bd.box(m.wood, .7, .9, .04, [0, .4, s2 * .16], [s2 * -.33, 0, 0], DARK); bd.add(m.signs, card(.62, .34, 0, 352, 320, 160), [0, .52, .15], [-.33, 0, 0]); }
    for (const [x, z, r] of [[-3.0, d / 2 + P + .5, .36], [1.15, d / 2 + .3, .28], [1.75, d / 2 + .3, .28]]) { const [sx, sz] = W(x, z); ctx.solid.circle(sx, sz, r * S, y0 - 1, y0 + 1.2); }
    ctx.solid.box(p.x, p.z, (w + .2) * S, (d + .2) * S, ry, y0 - 3, y0 + 6);
    const [mx, mz] = W(0, 1.4); ctx.marks.box(mx, mz, (w + .8) * S, (d + 3.6) * S, ry, 'gravel');
    f.pole(m.wood, [3.75, 2.37, d / 2 + P - .1], [4.61, 2.37, d / 2 + P - .1], .028, .028, DARK, 6);
    { const u = f.sub([.92, 0, d / 2 + .34], 0, 0, -.09); u.add(m.flat, new THREE.CylinderGeometry(.17, .13, .34, 12), [0, .17, 0], [0, 0, 0], 0xb86040); u.pole(m.wood, [0, .1, 0], [0, 2.05, 0], .025, .02, DARK, 6); for (let k = 0; k < 8; k++) u.add(m.flat, new THREE.ConeGeometry(.17, 1.15, 4, 1, true, k * PI / 4, PI / 4), [0, 1.2, 0], [PI, 0, 0], k % 2 ? 0xf2e2bc : 0xc8442e); u.add(m.flat, new THREE.TorusGeometry(.085, .016, 5, 14), [0, 1.3, 0], [PI / 2, 0, 0], 0xf0b840); u.tube(m.wood, [[0, 2.0, 0], [0, 2.14, 0], [.08, 2.17, 0], [.13, 2.09, 0]], .022, 0x8a5030, 10, 6); }
    cafeSpot = { sign: f.at(3.95, 2.35, d / 2 + P - .1), pot: f.sub([2.2, 0, d / 2 + 1.2]).at(.14, 1.0, .12), ry };
  }

  { const p = put(62.2, -6.5), y = Y(p.x, p.z), f = At.of(b, [p.x, y, p.z], p.ry + .5);
    for (const x of [-1.05, 1.05]) { f.box(m.wood, .17, 4.6, .17, [x, 2.2, 0], [0, 0, x * .012], 0x9a5c34, .04); f.box(m.wood, .3, .14, .3, [x, .07, 0], [0, 0, 0], DARK, .04); }
    f.box(m.wood, 2.9, 1.05, .09, [0, 3.85, 0], [0, 0, -.02], DARK, .03); f.add(m.signs, card(2.75, .86, 0, 0, 512, 160), [0, 3.85, .052], [0, 0, -.02]); f.add(m.signs, card(2.75, .86, 0, 0, 512, 160), [0, 3.85, -.052], [0, PI, .02]);
    f.box(m.wood, 2.3, .42, .07, [.05, 2.95, 0], [0, 0, .03], DARK, .02); f.add(m.signs, card(2.16, .405, 512, 0, 512, 96), [.05, 2.95, .042], [0, 0, .03]);
    f.box(m.wood, 3.2, .1, .34, [0, 4.46, 0], [0, 0, -.02], TRIM, .03); ctx.solid.box(p.x, p.z, 2.4, .25, p.ry + .5); }

  const poles: V3[][] = [];
  for (const x of [47, 68.3, 102.5, 126, 148]) {
    const p = put(x, -6.35), y = Y(p.x, p.z), lean = (rnd() - .5) * .25, top: V3 = [p.x + lean, y + 7.4, p.z], f = At.of(b, [top[0], top[1], top[2]], p.ry);
    a.pole(m.wood, [p.x, y - .3, p.z], [top[0], top[1] + .25, top[2]], .17, .1, 0x8a5a3a, 9);
    for (let k = 0; k < 3; k++) a.add(m.flat, new THREE.CylinderGeometry(.176 - k * .006, .18 - k * .006, .07, 9), [p.x, y + .5 + k * .12, p.z], [0, 0, 0], 0x4a4650);
    const ends: V3[] = [];
    for (const [h, len] of [[0, 1.7], [-.45, 1.3]]) { f.box(m.wood, .1, .1, len, [.1, h, 0], [0, 0, 0], DARK); for (const z of [-len / 2 + .1, -len / 4, len / 4, len / 2 - .1]) { f.add(m.glass, new THREE.CylinderGeometry(.028, .045, .11, 8), [.1, h + .1, z], [0, 0, 0], 0x7ec8c0); if (h === 0) ends.push(f.at(.1, h + .15, z)); } }
    for (const z of [-.45, .45]) f.box(m.wood, .05, .62, .04, [.1, -.28, z / 2], [z > 0 ? .78 : -.78, 0, 0], DARK, .008);
    poles.push(ends); ctx.solid.circle(p.x, p.z, .2);
  }
  for (let i = 0; i + 1 < poles.length; i++) for (let k = 0; k < 4; k++) a.rope(m.flat, poles[i][k], poles[i + 1][k], .3 + rnd() * .18, .011, 0x2a2630, 14);
  a.rope(m.flat, poles[1][2], home.f.at(-3.4, home.H + .25, home.d / 2), .28, .01, 0x2a2630, 10);
  { const q = put(49.5, -21); a.rope(m.flat, poles[0][1], [q.x - .5, Y(q.x, q.z) + 3.1, q.z], .2, .01, 0x2a2630, 8); }

  { const p = put(72.3, -6.15), y = Y(p.x, p.z); a.box(m.wood, .09, 1.0, .09, [p.x, y + .5, p.z], [0, p.ry, 0], DARK); a.add(m.metal, new THREE.CylinderGeometry(.14, .14, .42, 12, 1, false, -PI / 2, PI), [p.x, y + 1.06, p.z], [-PI / 2, p.ry, 0], 0xc8503c); a.box(m.flat, .28, .14, .42, [p.x, y + 1.0, p.z], [0, p.ry, 0], 0xb84430, .02); a.box(m.flat, .03, .2, .1, [p.x + .16, y + 1.12, p.z], [0, p.ry, 0], 0xf4c030, .006); ctx.solid.circle(p.x, p.z, .15); }
  { const stripe = (x0: number, x1: number, t0: number, t1: number, tint: number) => { const P: number[] = [], U: number[] = [], I: number[] = [], n = Math.ceil((x1 - x0) / .7); for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / n, soft = i === 0 || i === n ? .3 : 1; for (const t of [t0, (t0 + t1) / 2 + (t1 - t0) / 2 * ((rnd() - .5) * .9 + 1) * soft]) { const p = put(x, t); P.push(p.x, gy(ctx, p.x, p.z) + .045, p.z); U.push(p.x / 2.2, p.z / 2.2); } if (i) { const o = (i - 1) * 2; if (t1 > t0) I.push(o, o + 1, o + 2, o + 2, o + 1, o + 3); else I.push(o, o + 2, o + 1, o + 2, o + 3, o + 1); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); a.add(streetMat(), g, [0, 0, 0], [0, 0, 0], tint); for (let x = x0 + 1; x < x1; x += (low ? 4 : 1.1) + rnd() * 1.6) { const p = put(x, t1 + (rnd() - .5) * .3); a.add(m.leaf, weed(rnd, 9, .14 + rnd() * .1), [p.x, gy(ctx, p.x, p.z) + .03, p.z], [0, rnd() * 6, 0], rnd() < .5 ? 0x5c8a34 : 0x6f9a3c); } };
    const mown = (x: number, t: number, w: number, d: number) => { const p = put(x, t); ctx.marks.box(p.x, p.z, w, d, p.ry, 'short'); };
    stripe(62, 116, 5.75, 6.95, 0x4a7630); mown(89, 6.35, 54, 1.2); stripe(68, 110, 7.55, 7.95, 0x567f34);
    stripe(84, 116, -6.9, -8.1, 0x4d7c30); stripe(84, 116, -9.2, -10.2, 0x55862f); mown(100, -8, 32, 4.5); }

  b.finish();

  const T = ctx.plants;
  const tree = (x: number, t: number, s: number, kind = 0, fir = true) => { const p = put(x, t); if (fir) T.fir(p.x, p.z, { s, kind }); else T.tree(p.x, p.z, { s, kind }); ctx.marks.circle(p.x, p.z, s * .1, 'short'); };
  tree(80.3, 8.7, 13.5, 2); tree(74.5, 9.6, 11, 2); tree(83.6, 13.2, 10, 2); tree(70.6, -15.4, 12, 2); tree(85.5, -36, 16); tree(44.5, -17, 14, 2); tree(96, -30, 11); tree(56.5, -31, 15); tree(72, -36, 12, 1); tree(56, 15, 12); tree(73, 17, 9, 0, false); tree(97, -17, 7, 0, false); tree(46, 13, 8, 0, false); tree(103, -9.5, 11, 1); tree(66, -34, 9, 0, false); tree(108, 12, 12);
  const hedge = (x: number, t: number, w: number, h: number, d: number, turn = 0) => { const p = put(x, t); T.hedge(p.x, p.z, w, h, d, p.ry + turn); ctx.marks.box(p.x, p.z, w, d, p.ry + turn); };
  hedge(96, -7.2, 7, .9, .8); hedge(105.5, -7.3, 8, 1, .8); hedge(46.6, -12.5, 5, 1.1, .7, PI / 2); hedge(95.5, -13.5, 6, 1, .7, PI / 2);
  const bush = (x: number, t: number, s: number, kind = 0) => { const p = put(x, t); T.bush(p.x, p.z, { s, kind }); };
  for (const [x, t, s, k] of [[73.2, -12.4, 1, 3], [81.6, -13, 1.2, 0], [66, -10.5, 1.1, 3], [69.2, -12, .8, 1], [43.5, -10, .9, 3], [47.2, -8.3, .8, 1], [86.2, -10, 1.1, 0], [93.6, -9.6, .7, 1], [68.8, 9.5, .9, 0], [61.2, 9.8, .8, 3], [85, -16, 1.4, 0], [70, -26, 1.6, 0], [95, -8.6, .9, 3]]) bush(x, t, s, k);
  for (const [x, t, s, k] of [[75.1, -7, .5, 1], [78.6, -6.9, .55, 5], [73.2, -8, .7, 0], [82.6, -12, .8, 3], [64, -7.5, .9, 2], [67.8, -7.4, .7, 1], [87, -7.9, .9, 0], [47.6, -7.4, .7, 5], [90, -10.4, 1.3, 1], [78, 9.5, 1.4, 1], [71, 8, .9, 2], [56, -7.2, .6, 3]]) { const p = put(x, t); T.flowers(p.x, p.z, { s, kind: k }); }
  for (let i = 0; i < 46; i++) { const x = 46 + rnd() * 64, t = (rnd() < .5 ? -1 : 1) * (6.2 + rnd() * 1.2); if (x > 71.8 && x < 83 && t < 0) continue; const p = put(x, t); T.tuft(p.x, p.z, { s: .25 + rnd() * .25 }); }
  return { group: b.group, chimneys: [home.f.at(2.2, home.H + 2.75, -home.d * .18)] };
}
let cafeSpot: { sign: V3; pot: V3; ry: number };

function hen(ctx: Ctx, x: number, z: number, colour: number) {
  const b = new Batch(ctx.scene, 'hen', [x, ctx.height(x, z), z]), a = At.of(b, [0, 0, 0]), m = paintMat(), shade = new THREE.Color(colour).multiplyScalar(.7).getHex();
  const ball = new THREE.SphereGeometry(1, 12, 9);
  a.add(m, ball, [0, .22, 0], [0, 0, .12], colour, [.17, .145, .125]);
  for (let k = -2; k <= 2; k++) a.add(m, new THREE.ConeGeometry(.04, .2, 5), [.16, .3 - Math.abs(k) * .012, k * .028], [k * .2, 0, -.9], k % 2 ? shade : colour);
  for (const s of [-1, 1]) { a.add(m, ball, [.02, .23, s * .11], [0, 0, .25], shade, [.11, .075, .035]); a.pole(m, [0, .11, s * .05], [-.01, 0, s * .05], .011, .011, 0xe8a030, 5); for (const q of [-.6, 0, .6]) a.pole(m, [-.01, .008, s * .05], [-.01 - Math.cos(q) * .06, .006, s * .05 + Math.sin(q) * .06], .008, .005, 0xe8a030, 4); }
  b.finish();
  const head = new Batch(b.group, 'hen head', [-.1, .25, 0]), h = At.of(head, [0, 0, 0]);
  h.add(m, ball, [-.04, .07, 0], [0, 0, .5], colour, [.075, .095, .065]); h.add(m, ball, [-.07, .15, 0], [0, 0, 0], colour, [.062, .058, .055]);
  h.add(m, new THREE.ConeGeometry(.022, .06, 6), [-.145, .145, 0], [0, 0, PI / 2], 0xf2b030);
  for (let k = 0; k < 3; k++) h.add(m, ball, [-.095 + k * .028, .212 - Math.abs(k - 1) * .008, 0], [0, 0, 0], 0xd83828, [.018, .024, .012]);
  h.add(m, ball, [-.125, .11, 0], [0, 0, 0], 0xd83828, [.014, .025, .012]);
  for (const s of [-1, 1]) h.add(m, ball, [-.098, .165, s * .044], [0, 0, 0], 0x1a1010, [.01, .01, .01]);
  head.finish();
  return { group: b.group, head: head.group };
}

function buildLife(ctx: Ctx, chimneys: V3[]) {
  const group = new THREE.Group(); group.name = 'street life'; ctx.scene.add(group); const rnd = ctx.random(5);
  const hens = [[82.9, -7.4, 0xa86430], [83.4, -10.1, 0x8a4a28]].map(([x, t, c], i) => { const p = st(x, t), h = hen(ctx, p.x, p.z, c); h.group.rotation.y = i * 2.3 + .4; group.add(h.group); return { ...h, seed: i * 1.9 }; });
  const puffGeo = new THREE.IcosahedronGeometry(1, 2), puff = (n: number, opacity: number, color: number) => { const m = new THREE.InstancedMesh(puffGeo, new THREE.MeshLambertMaterial({ color, transparent: true, opacity, depthWrite: false, emissive: 0x666068 }), n); m.frustumCulled = false; group.add(m); return m; };
  const smoke = puff(9, .24, 0xf4f0ea), steam = puff(5, .22, 0xffffff);
  const sb = new Batch(group, 'cafe sign', cafeSpot.sign, cafeSpot.ry);
  const swing = new THREE.Group(); swing.position.set(.32, 0, 0); sb.group.add(swing);
  const wood = paintMat({ map: grain() }), signs = paintMat({ map: atlas() });
  const wb = new Batch(swing, 'cafe board'), wa = At.of(wb, [0, 0, 0]);
  for (const x of [-.26, .26]) wa.pole(wood, [x, 0, 0], [x, -.18, 0], .009, .009, 0x302830, 4);
  wa.box(wood, .72, .26, .045, [0, -.3, 0], [0, 0, 0], DARK);
  for (const s of [-1, 1]) wa.add(signs, card(.68, .128, 512, 0, 512, 96), [0, -.3, s * .026], [0, s > 0 ? 0 : PI, 0], 0xffffff, [1, 1.6, 1]);
  wb.finish(false);
  const wing = new THREE.BufferGeometry(); wing.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -.1, 0, 0, .12, .5, .1, .06, 0, 0, .12, 0, 0, -.1, -.5, .1, .06], 3)); wing.computeVertexNormals();
  const birds = new THREE.InstancedMesh(wing, new THREE.MeshBasicMaterial({ color: 0x2c2c44, side: THREE.DoubleSide }), 5); birds.frustumCulled = false; group.add(birds);
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), K = new THREE.Vector3(), seeds = Array.from({ length: 12 }, () => rnd());
  const update = (t: number) => {
    for (const h of hens) { const u = (t * .7 + h.seed) % 4, peck = u < 1.6 ? Math.max(0, Math.sin(u * 7.8)) : 0; h.head.rotation.z = peck * 1.25; h.group.rotation.z = peck * .12; }
    for (let i = 0; i < 9; i++) { const k = (t * .11 + i / 9) % 1, c = chimneys[0], s = .12 + k * .5; P.set(c[0] + k * k * 2.2 + Math.sin(t + i * 2) * .12 * k, c[1] + k * 2.6, c[2] + k * .9 + Math.cos(t * .8 + i) * .12 * k); K.setScalar(s * Math.min(1, k * 7) * (1 - Math.max(0, k - .65) / .35)); smoke.setMatrixAt(i, M.compose(P, Q.identity(), K)); }
    for (let i = 0; i < 5; i++) { const k = (t * .35 + i / 5) % 1, c = cafeSpot.pot; P.set(c[0] + Math.sin(t * 2 + i * 1.3) * .04 * k, c[1] + k * .45, c[2]); K.setScalar(.012 + Math.sin(k * PI) * .045); steam.setMatrixAt(i, M.compose(P, Q.identity(), K)); }
    smoke.instanceMatrix.needsUpdate = steam.instanceMatrix.needsUpdate = true;
    swing.rotation.x = Math.sin(t * 1.4) * .16 + Math.sin(t * 3.1) * .04;
    for (let i = 0; i < 5; i++) { const a = t * (.22 + seeds[i] * .08) + i * 1.4, r = 9 + seeds[i + 5] * 9; P.set(70 + Math.cos(a) * r, 15.5 + seeds[i] * 4 + Math.sin(t * .7 + i) * .8, -6 + Math.sin(a) * r); Q.setFromEuler(E.set(0, -a + PI, Math.sin(a * 2) * .3)); K.set(.8, Math.sin(t * 9 + i * 2) * 2.4, .8); birds.setMatrixAt(i, M.compose(P, Q, K)); }
    birds.instanceMatrix.needsUpdate = true;
  };
  update(0);
  return { group, update };
}

const place: PlaceModule = {
  views: {
    main: { pos: [96.3, S.y + 2.2, 20.7], look: [82.9, S.y - 1.7, 5.6], fov: 53, mood: 'soft' },
    home: { pos: [80.2, S.y + .9, 3.6], look: [76, S.y + .7, -6], fov: 58, mood: 'soft' },
    van: { pos: [89.8, S.y + .9, 16.2], look: [85, S.y + .9, 10.4], fov: 55, mood: 'soft' },
    cafe: { pos: [59.5, S.y + 1.0, 3.6], look: [53, S.y + 1.0, -9], fov: 58, mood: 'soft' },
    street: { pos: [60, S.y + 1.2, 10.6], look: [80, S.y + 1.1, 7], fov: 60, mood: 'soft' },
    garden: { pos: [68.6, S.y + 1.3, 1.8], look: [75, S.y + .5, -5], fov: 60, mood: 'soft' },
  },
  build(ctx) {
    detail(ctx.quality);
    buildRoads(ctx);
    const street = buildStreet(ctx);
    const m: Mats = { wood: paintMat({ map: grain() }), flat: paintMat(), leaf: paintMat({ side: THREE.DoubleSide }), tile: roof(), glass: shinyMat({ rough: .08, metal: .25 }), metal: shinyMat({ metal: .6, rough: .34 }), signs: paintMat({ map: atlas() }), cloth: paintMat() };
    const at = st(85.4, 1.7), y = gy(ctx, at.x, at.z) + .03;
    const van = buildVan(ctx, m, [at.x, y, at.z], at.ry + .26);
    ctx.solid.box(at.x, at.z, 5.3, 2.3, at.ry + .26, y - 1, y + 3);
    const life = buildLife(ctx, street.chimneys);
    const far = buildFar(ctx), roadside = buildRoadside(ctx);
    return { near: [street.group, van.group, life.group], update(t, _dt, at) { roadside(at); const k = Math.min(1, Math.max(0, (62 - Math.hypot(at.x - 80, at.z - 6)) / 16)); far.visible = k > 0; (far.material as THREE.MeshBasicMaterial).opacity = k; if (!street.group.visible) return; life.update(t); van.flag.rotation.y = Math.sin(t * 3.4) * .35 + .3; van.flag.scale.x = .9 + Math.sin(t * 7.1) * .1; } };
  },
};
export default place;
