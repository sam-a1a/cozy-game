import * as THREE from 'three';
import type { Ctx, PlaceModule, V3 } from '../core/ctx';
import { PLACES, ROADS } from '../core/map';
import { noise, roadAt } from '../core/terrain';
import { Batch, paintMat, shinyMat, softBox } from '../kit/build';
import { blotches, paint, rgb, stone as masonry } from '../kit/paint';
import { At, detail, grain, lerpTable, loft, pillow, wheel, type Body } from './road';

const S = PLACES.arch, PI = Math.PI;
const ARCH = { x: -100.7, z: 20.7, ry: .96 };

function st(x: number, t: number) { const R = ROADS[0]; let i = 0; while (i < R.length - 2 && x > R[i + 1][0]) i++; const a = R[i], b = R[i + 1], k = (b[1] - a[1]) / (b[0] - a[0]), l = Math.hypot(1, k), z = a[1] + (x - a[0]) * k; return { x: x - k / l * t, z: z + t / l, ry: -Math.atan(k) }; }

const stoneTex = () => paint('arch stone', 512, 512, (g, w, h, rnd) => {
  g.fillStyle = '#e8e2d8'; g.fillRect(0, 0, w, h); blotches(g, w, h, rnd, 90, 14, 90, .11, '112,86,62', '255,252,244');
  for (let i = 0; i < 2400; i++) { const r = .6 + rnd() * rnd() * 3.4; g.fillStyle = rnd() < .62 ? `rgba(92,68,48,${.1 + rnd() * .22})` : `rgba(255,252,240,${.2 + rnd() * .4})`; g.beginPath(); g.ellipse(rnd() * w, rnd() * h, r, r * .7, rnd() * 3, 0, 7); g.fill(); }
  g.lineCap = 'round'; for (let i = 0; i < 26; i++) { let x = rnd() * w, y = rnd() * h, a = rnd() * 6.28; g.strokeStyle = `rgba(80,56,40,${.14 + rnd() * .2})`; g.lineWidth = 1 + rnd() * 2; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 4; k++) { a += (rnd() - .5) * 1.5; x += Math.cos(a) * 14; y += Math.sin(a) * 14; g.lineTo(x, y); } g.stroke(); }
}, { metres: 2 });
const carveTex = () => paint('arch carve', 512, 128, (g, w, h) => {
  g.fillStyle = '#cbb592'; g.fillRect(0, 0, w, h);
  const cut = (draw: () => void) => { for (const [dy, c] of [[3, 'rgba(255,248,228,.95)'], [-2.5, 'rgba(84,56,38,.8)'], [0, '#a8835e']] as const) { g.save(); g.translate(0, dy); g.fillStyle = g.strokeStyle = c; draw(); g.restore(); } };
  for (let i = 0; i < 4; i++) { const x = 64 + i * 128, y = 64; cut(() => { g.lineWidth = 7; g.beginPath(); for (let k = 0; k <= 16; k++) { const a = k / 16 * 6.283, r = k % 2 ? 24 : 40; const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r; k ? g.lineTo(px, py) : g.moveTo(px, py); } g.stroke(); g.beginPath(); g.arc(x, y, 9, 0, 7); g.fill(); }); cut(() => { g.lineWidth = 6; for (const [px, py] of [[x + 64, 40], [x + 64, 88]]) { g.beginPath(); g.moveTo(px, py - 16); g.quadraticCurveTo(px + 20, py, px, py + 16); g.quadraticCurveTo(px - 20, py, px, py - 16); g.stroke(); } }); }
  cut(() => { g.fillRect(0, 8, w, 6); g.fillRect(0, h - 14, w, 6); });
}, { metres: 1 });

interface Mats { stone: THREE.Material; wood: THREE.Material; flat: THREE.Material; metal: THREE.Material; paintM: THREE.Material; carve: THREE.Material; glow: THREE.Material; low?: boolean }
const LIGHT = 0xd8c29e, ROSE = 0xc09e7c, DARK = 0x63493c;
const tone = (c: number, k: number) => new THREE.Color(c).multiplyScalar(k).getHex();

function block(a: At, m: Mats, w: number, h: number, d: number, p: V3, tint: number, r: V3 = [0, 0, 0], bevel = .035) {
  const g = softBox(w, h, d, bevel), u = g.attributes.uv, k = 1 / 2, o = (p[0] * .73 + p[1] * .41 + p[2] * .19) % 1;
  for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * k + o, u.getY(i) * k + o * 1.3);
  a.add(m.stone, g, p, r, tint);
}

function buildArch(ctx: Ctx, m: Mats) {
  const rnd = ctx.random(23), b = new Batch(ctx.scene, 'stone arch'), y = ctx.height(ARCH.x, ARCH.z), a = At.of(b, [ARCH.x, y, ARCH.z], ARCH.ry);
  const OPEN = 1.18, PW = .92, HALF = OPEN + PW, D = 1.1, SPRING = 3.45, RI = OPEN, RO = 1.62, TOP = 6.35;
  const course = (i: number) => i % 2 ? ROSE : LIGHT, jit = () => .93 + rnd() * .12;
  for (const s of [-1, 1]) {
    const cx = s * (OPEN + PW / 2);
    block(a, m, PW + .34, .5, D + .34, [cx, .2, 0], tone(0xa89478, jit()), [0, 0, 0], .07);
    block(a, m, PW + .2, .24, D + .2, [cx, .56, 0], tone(LIGHT, jit()), [0, 0, 0], .08);
    const n = 7, h = (SPRING - .28 - .68) / n;
    for (let i = 0; i < n; i++) {
      const yy = .68 + h * (i + .5), split = i % 2 ? [.62, .38] : [1]; let x = -PW / 2;
      for (const q of s > 0 ? split : [...split].reverse()) { block(a, m, PW * q - .015, h - .015, D + (rnd() - .5) * .04, [cx + x + PW * q / 2, yy, (rnd() - .5) * .02], tone(course(i), jit()), [0, 0, (rnd() - .5) * .008]); x += PW * q; }
    }
    block(a, m, PW + .12, .12, D + .14, [cx, SPRING - .22, 0], tone(LIGHT, 1.02));
    block(a, m, PW + .28, .17, D + .3, [cx, SPRING - .07, 0], tone(0xcbb28e, 1), [0, 0, 0], .06);
    for (const z of [-1, 1]) { a.pole(m.stone, [cx, .68, z * (D / 2 + .02)], [cx, SPRING - .3, z * (D / 2 + .02)], .17, .15, tone(LIGHT, 1.04), 10); for (const yy of [.76, SPRING - .36]) a.add(m.stone, new THREE.TorusGeometry(.17, .05, 6, 14), [cx, yy, z * (D / 2 + .02)], [PI / 2, 0, 0], tone(ROSE, 1.1)); }
    const c = Math.cos(ARCH.ry), sn = Math.sin(ARCH.ry); ctx.solid.box(ARCH.x + cx * c, ARCH.z - cx * sn, PW + .3, D + .3, ARCH.ry, y - 1, y + 6);
  }
  const wedge = (a0: number, a1: number, r0: number, r1: number, depth: number, tint: number) => {
    const sh = new THREE.Shape(); sh.absarc(0, SPRING, r1, a0 + .008, a1 - .008, false); sh.absarc(0, SPRING, r0, a1 - .01, a0 + .01, true);
    const g = new THREE.ExtrudeGeometry(sh, { depth: depth - .07, bevelEnabled: true, bevelThickness: .035, bevelSize: .025, bevelOffset: -.025, bevelSegments: 1, curveSegments: 4 }); g.translate(0, 0, -(depth - .07) / 2);
    const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) / 2, u.getY(i) / 2);
    a.add(m.stone, g, [0, 0, 0], [0, 0, 0], tint);
  };
  const N = 13;
  for (let i = 0; i < N; i++) { const key = i === 6; wedge(i / N * PI, (i + 1) / N * PI, RI, key ? RO + .24 : RO, D + (key ? .28 : .12), tone(i % 2 ? 0x97705a : LIGHT, key ? 1.06 : jit())); }
  for (const z of [-1, 1]) { a.add(m.stone, new THREE.TorusGeometry(RO + .07, .075, m.low ? 4 : 6, m.low ? 22 : 40, PI), [0, SPRING, z * (D / 2 + .05)], [0, 0, 0], tone(ROSE, 1.08)); a.add(m.stone, new THREE.TorusGeometry(RI + .05, .045, m.low ? 4 : 6, m.low ? 20 : 36, PI), [0, SPRING, z * (D / 2 + .07)], [0, 0, 0], tone(LIGHT, 1.06)); }
  const ch = (TOP - SPRING) / 7, Rcut = RO + .02;
  for (let i = 0; i < 7; i++) {
    const y0 = SPRING + i * ch, y1 = y0 + ch, edge = (yy: number) => yy - SPRING < Rcut ? Math.sqrt(Rcut * Rcut - (yy - SPRING) ** 2) : 0;
    const spans: [number, number][] = edge(y0) > 0 ? [[-HALF, -1], [1, HALF]] : [[-HALF, HALF]];
    for (const [l, r] of spans) {
      if (edge(y0) > 0) {
        const s = l < 0 ? -1 : 1, sh = new THREE.Shape(); sh.moveTo(s * HALF, y0 + .008);
        for (let k = 0; k <= 4; k++) { const yy = y0 + .008 + (ch - .016) * k / 4; sh.lineTo(s * Math.max(.02, edge(yy)), yy); } sh.lineTo(s * HALF, y1 - .008);
        const g = new THREE.ExtrudeGeometry(sh, { depth: D - .1, bevelEnabled: true, bevelThickness: .03, bevelSize: .022, bevelOffset: -.022, bevelSegments: 1 }); g.translate(0, 0, -(D - .1) / 2);
        const u = g.attributes.uv; for (let k = 0; k < u.count; k++) u.setXY(k, u.getX(k) / 2 + i * .23, u.getY(k) / 2);
        a.add(m.stone, g, [0, 0, 0], [0, 0, 0], tone(course(i + 1), jit()));
      } else for (let x = l, k = 0; x < r - .05; k++) { const w = Math.min(r - x, (k === 0 && i % 2 ? .5 : 1) * (.85 + rnd() * .35)); const q = r - x - w < .3 ? r - x : w; block(a, m, q - .015, ch - .015, D + (rnd() - .5) * .03, [x + q / 2, y0 + ch / 2, 0], tone(course(i + 1), jit())); x += q; }
    }
  }
  block(a, m, HALF * 2 + .12, .12, D + .18, [0, TOP + .05, 0], tone(LIGHT, 1.05));
  block(a, m, HALF * 2 - .02, .56, D + .02, [0, TOP + .38, 0], tone(0xc4ab88, 1));
  for (const z of [-1, 1]) { const g = new THREE.PlaneGeometry(HALF * 2 - .06, .52), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setX(i, u.getX(i) * 4.6); a.add(m.carve, g, [0, TOP + .38, z * (D / 2 + .022)], [0, z > 0 ? 0 : PI, 0]); }
  block(a, m, HALF * 2 + .2, .14, D + .26, [0, TOP + .73, 0], tone(ROSE, 1.1));
  for (let i = 0; i < 15; i++) block(a, m, .16, .2, D + .42, [-HALF + .1 + i * (HALF * 2 - .2) / 14, TOP + .9, 0], tone(LIGHT, .98), [0, 0, 0], .03);
  block(a, m, HALF * 2 + .62, .26, D + .72, [0, TOP + 1.13, 0], tone(0xd4bc96, 1), [0, 0, 0], .07);
  block(a, m, HALF * 2 + .36, .2, D + .46, [0, TOP + 1.35, 0], tone(0xc2a884, 1), [0, 0, 0], .06);
  for (const s of [-1, 1]) { block(a, m, .34, .18, .34, [s * (HALF + .05), TOP + 1.53, 0], tone(ROSE, 1.1)); a.add(m.stone, new THREE.SphereGeometry(.2, 12, 9), [s * (HALF + .05), TOP + 1.8, 0], [0, 0, 0], tone(LIGHT, 1.03)); }
  for (let i = 0; i < 12; i++) for (let k = 0; k < 2; k++) { const w = k ? 1.05 : 1.35, x = HALF + (k ? w / 2 + 1.36 : w / 2 + .02); if (i < 11 || k === 0) block(a, m, w - .02, .41, .7, [x + (i % 2 && !k ? .02 : 0), .22 + i * .42, -.12], tone(i % 2 ? 0xa88a70 : 0xc9b290, jit())); }
  block(a, m, 2.7, .2, 1.0, [HALF + 1.25, 5.18, -.12], tone(0xd4bc96, 1), [0, 0, 0], .06);
  for (let zz = -2.3; zz <= 2.4; zz += .56) for (let xx = -1; xx <= 1.01; xx += .7) { const c = Math.cos(ARCH.ry), sn = Math.sin(ARCH.ry), lx = xx + (rnd() - .5) * .14, lz = zz + (rnd() - .5) * .12 + (xx ? .2 : 0), wy = ctx.height(ARCH.x + lx * c + lz * sn, ARCH.z - lx * sn + lz * c) - y; a.add(m.stone, pillow(.62 + rnd() * .06, .5, .07, .05), [lx, wy + .01, lz], [-PI / 2, 0, (rnd() - .5) * .12], tone(0xb8a48c, .84 + rnd() * .3)); }
  const ivy = new THREE.Shape(); ivy.moveTo(0, -1.2); ivy.quadraticCurveTo(1.3, -.5, .55, .7); ivy.quadraticCurveTo(.2, .4, 0, .8); ivy.quadraticCurveTo(-.2, .4, -.55, .7); ivy.quadraticCurveTo(-1.3, -.5, 0, -1.2); const ivyG = new THREE.ShapeGeometry(ivy, 3);
  const leafP = (cx: number, cy: number, cz: number, n: number, r: number, face: number) => { for (let i = 0; i < n; i++) { const k = .065 + rnd() * .045, g = ivyG; a.add(m.flat, g, [cx + (rnd() - .5) * r, cy + (rnd() - .5) * r * 1.4, cz + face * rnd() * .06], [(rnd() - .5) * .7, face > 0 ? (rnd() - .5) * .8 : PI, rnd() * 6], tone(rnd() < .3 ? 0x8aa83c : 0x55803a, .8 + rnd() * .4), [k, k, 1]); } };
  for (let i = 0; i < 11; i++) leafP(HALF - .18 + Math.sin(i * 1.7) * .22 + (i > 8 ? -(i - 8) * .3 : 0), .5 + i * .55, D / 2 + .09, 26 - i, .55, 1);
  for (let i = 0; i < 7; i++) { leafP(HALF - .2 - i * .34, TOP + 1.3 - Math.abs(Math.sin(i * 2.1)) * .2, D / 2 + .37, 14, .42, 1); leafP(-HALF + .3 + i * .1, 1.0 + i * .4, -D / 2 - .09, 12, .5, -1); }
  for (const [x, turn] of [[-1.5, .5], [-1.0, 2.6]]) { const d = a.sub([x, TOP + 1.45, D / 2], turn); d.add(m.flat, new THREE.SphereGeometry(.14, 10, 8), [0, .14, 0], [0, 0, .25], 0xd8d4dc, [1.25, .85, .8]); d.add(m.flat, new THREE.SphereGeometry(.075, 10, 8), [-.17, .27, 0], [0, 0, 0], 0xe8e6ee); d.add(m.flat, new THREE.ConeGeometry(.02, .07, 5), [-.26, .26, 0], [0, 0, PI / 2], 0xe89838); d.add(m.flat, new THREE.ConeGeometry(.07, .24, 5), [.22, .14, 0], [0, 0, -PI / 2 - .2], 0xa8a4b4, [1, 1, .4]); }
  b.finish();
  const hang = new THREE.Group(); hang.position.set(ARCH.x, y + SPRING + RI - .02, ARCH.z); hang.rotation.y = ARCH.ry; ctx.scene.add(hang);
  const lb = new Batch(hang, 'arch lantern'), la = At.of(lb, [0, 0, 0]);
  la.pole(m.metal, [0, 0, 0], [0, -.55, 0], .014, .014, 0x6a5030, 5); la.add(m.metal, new THREE.ConeGeometry(.2, .2, 8), [0, -.66, 0], [0, 0, 0], 0xc89038); la.add(m.glow, new THREE.CylinderGeometry(.14, .1, .3, 8), [0, -.91, 0], [0, 0, 0], 0xffd880);
  for (let k = 0; k < 8; k++) { const q = k / 8 * PI * 2; la.pole(m.metal, [Math.cos(q) * .15, -.76, Math.sin(q) * .15], [Math.cos(q) * .105, -1.06, Math.sin(q) * .105], .012, .012, 0x9a6c2c, 4); }
  la.add(m.metal, new THREE.CylinderGeometry(.11, .05, .1, 8), [0, -1.11, 0], [0, 0, 0], 0xc89038); la.add(m.metal, new THREE.SphereGeometry(.035, 8, 6), [0, -1.19, 0], [0, 0, 0], 0xc89038);
  lb.finish(false);
  return { near: [b.group, hang], hang, a, y };
}

function buildStreetThings(ctx: Ctx, m: Mats) {
  let flag: THREE.Mesh | undefined; const rnd = ctx.random(31), b = new Batch(ctx.scene, 'arch street'), a = At.of(b, [0, 0, 0]), Y = (x: number, z: number) => ctx.height(x, z), top = (x: number, z: number) => Math.max(Y(x, z), roadAt(x, z).y);

  {
    const p = st(-98.8, 4.35), y = top(p.x, p.z) + .05, f = At.of(b, [p.x, y, p.z], p.ry + .3), V = (q: number[][], n = 14) => new THREE.LatheGeometry(q.map(v => new THREE.Vector2(v[0], v[1])), n), red = 0xe0402c;
    f.add(m.paintM, V([[0, 0], [.26, 0], [.27, .07], [.2, .1], [.18, .16], [.17, .56], [.22, .58], [.22, .66], [.18, .68], [.17, .74], [.12, .85], [.05, .9], [.001, .91]]), [0, 0, 0], [0, 0, 0], red);
    f.add(m.paintM, new THREE.CylinderGeometry(.045, .055, .09, 6), [0, .94, 0], [0, 0, 0], 0xf0b838);
    for (const s of [-1, 1]) { f.add(m.paintM, new THREE.CylinderGeometry(.09, .1, .14, 12), [s * .21, .44, 0], [0, 0, PI / 2], red); f.add(m.paintM, new THREE.CylinderGeometry(.075, .075, .05, 6), [s * .3, .44, 0], [0, 0, PI / 2], 0xf0b838); f.tube(m.metal, [[s * .28, .38, .04], [s * .26, .22, .12], [s * .1, .3, .18], [0, .34, .2]], .009, 0xb8bcc4, 12, 4); }
    f.add(m.paintM, new THREE.CylinderGeometry(.12, .12, .1, 14), [0, .36, .18], [PI / 2, 0, 0], red); f.add(m.paintM, new THREE.CylinderGeometry(.06, .06, .05, 6), [0, .36, .25], [PI / 2, 0, 0], 0xf0b838);
    for (let k = 0; k < 8; k++) f.add(m.metal, new THREE.SphereGeometry(.018, 6, 5), [Math.cos(k * PI / 4) * .22, .62, Math.sin(k * PI / 4) * .22], [0, 0, 0], 0xc8ccd4);
    ctx.solid.circle(p.x, p.z, .3);
  }

  for (let x = -112.6; x < -99.2; x += 1.34) {
    const p = st(x + .67, 6.5), y = top(p.x, p.z), g = Math.min(y, Y(p.x, p.z)) - .25;
    a.box(m.flat, 1.33, y + .72 - g, .28, [p.x, (y + .72 + g) / 2, p.z], [0, p.ry, 0], tone(0xeee6d4, .9 + rnd() * .14), .05);
    a.box(m.flat, 1.38, .12, .42, [p.x, y + .77, p.z], [0, p.ry, (rnd() - .5) * .02], tone(0xc8a888, .92 + rnd() * .16), .04);
    ctx.solid.box(p.x, p.z, 1.36, .4, p.ry);
  }
  for (const x of [-112.8, -99.1]) { const p = st(x, 6.5), y = top(p.x, p.z); a.box(m.flat, .42, 1.1, .42, [p.x, y + .45, p.z], [0, p.ry, 0], 0xf2ead8, .06); a.box(m.flat, .54, .14, .54, [p.x, y + 1.06, p.z], [0, p.ry, 0], 0xc09a7c, .05); a.add(m.flat, new THREE.SphereGeometry(.16, 10, 8), [p.x, y + 1.24, p.z], [0, 0, 0], 0xc09a7c); }

  {
    const p = st(-110.4, 11), gy = Y(p.x, p.z), K = 1.36, keel = gy + 2.35, ry = 2.3, f = At.of(b, [p.x, keel, p.z], ry), L = 6.4 * K;
    const BEAM = [[-3.2, .03], [-2.7, .5], [-1.8, .93], [-.4, 1.12], [1.6, 1.1], [3.2, .9]], SHEER = [[-3.2, 1.95], [-2.4, 1.7], [-1, 1.45], [1, 1.38], [3.2, 1.5]], KEEL = [[-3.2, 1.6], [-2.8, .62], [-2, .14], [-.6, 0], [2.4, .02], [3.2, .34]];
    const bands: [number, number, number][] = [[0, .5, 0x9a3428], [.5, .62, 0xf4ecdc], [.62, 1, 0x3f7cc4]];
    const half = (x: number, v: number) => lerpTable(BEAM, x) * Math.pow(Math.sin(v * PI / 2), .55);
    const height = (x: number, v: number) => lerpTable(KEEL, x) + (lerpTable(SHEER, x) - lerpTable(KEEL, x)) * Math.pow(v, 1.25);
    const NX = 30, xs = Array.from({ length: NX + 1 }, (_, i) => -3.2 + 6.4 * i / NX);
    for (const [v0, v1, colour] of bands) {
      const P: number[] = [], I: number[] = [], n = 4;
      for (const s of [-1, 1]) { const o = P.length / 3; xs.forEach((x, i) => { for (let k = 0; k <= n; k++) { const v = v0 + (v1 - v0) * k / n; P.push(x * K, height(x, v) * K, s * half(x, v) * K); if (i && k) { const c = o + i * (n + 1) + k, q = c - n - 1; s > 0 ? I.push(q - 1, c - 1, c, q - 1, c, q) : I.push(q - 1, c, c - 1, q - 1, q, c); } } }); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); f.add(m.paintM, g, [0, 0, 0], [0, 0, 0], colour);
    }
    { const x = 3.2, P: number[] = [], ring: number[][] = []; for (let k = 0; k <= 6; k++) ring.push([x * K, height(x, k / 6) * K, half(x, k / 6) * K]); for (let k = 0; k < 6; k++) { const a0 = ring[k], a1 = ring[k + 1], m0 = [a0[0], a0[1], -a0[2]], m1 = [a1[0], a1[1], -a1[2]]; P.push(...m0, ...a1, ...a0, ...m0, ...m1, ...a1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); f.add(m.paintM, g, [0, 0, 0], [0, 0, 0], 0x356aa8); }
    { const P: number[] = [], I: number[] = []; xs.forEach((x, i) => { const yy = (lerpTable(SHEER, x) - .06) * K; P.push(x * K, yy, -lerpTable(BEAM, x) * K, x * K, yy, lerpTable(BEAM, x) * K); if (i) { const c = i * 2; I.push(c - 2, c - 1, c, c, c - 1, c + 1); } }); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); f.add(m.paintM, g, [0, 0, 0], [0, 0, 0], 0xc89868); }
    for (const s of [-1, 1]) {
      const edge = (v: number, lift: number, out: number): V3[] => Array.from({ length: 13 }, (_, i) => { const x = -3.2 + i * 6.4 / 12; return [x * K, (height(x, v) + lift) * K, s * (half(x, v) * K + out)]; });
      f.tube(m.paintM, edge(1, .02, .02), .07, 0xf4ecdc, m.low ? 16 : 30, m.low ? 4 : 6);
      f.tube(m.paintM, edge(.8, 0, .02), .03, 0xf4ecdc, m.low ? 14 : 30, 3);
      const rail = edge(1, .55, -.05).slice(0, 6); f.tube(m.metal, rail, .025, 0xe4e8f0, m.low ? 10 : 20, m.low ? 3 : 5); for (const q of rail) f.pole(m.metal, [q[0], q[1] - .55 * K, q[2]], q, .018, .018, 0xd0d4de, 4);
      for (const x of [-1.2, .2]) { f.add(m.glow, new THREE.CircleGeometry(.11, 12), [x * K, height(x, .84) * K, s * (half(x, .84) * K + .03)], [0, s > 0 ? 0 : PI, 0], 0x305078); f.add(m.metal, new THREE.TorusGeometry(.12, .026, m.low ? 3 : 6, m.low ? 9 : 16), [x * K, height(x, .84) * K, s * (half(x, .84) * K + .035)], [0, 0, 0], 0xd8b060); }
    }
    const dk = 1.34 * K;
    f.box(m.paintM, 2.7 * K, 1.05, 1.5 * K, [.55 * K, dk + .5, 0], [0, 0, 0], 0xf4ecdc, .14);
    f.box(m.paintM, 3.0 * K, .14, 1.72 * K, [.6 * K, dk + 1.08, 0], [0, 0, 0], 0x3f7cc4, .06);
    for (const s of [-1, 1]) for (const x of [-.45, .35, 1.15]) { f.box(m.metal, .72, .46, .05, [x * K, dk + .62, s * (.75 * K + .01)], [0, 0, 0], 0xe0e4ec, .02); f.box(m.glow, .62, .36, .05, [x * K, dk + .62, s * (.75 * K + .025)], [0, 0, 0], 0x2c4868, .02); }
    for (const z of [-.45, .45]) { f.box(m.metal, .05, .5, .58, [-.81 * K - .02, dk + .62, z * K], [0, 0, 0], 0xe0e4ec, .02); f.box(m.glow, .05, .4, .48, [-.81 * K - .04, dk + .62, z * K], [0, 0, 0], 0x2c4868, .02); }
    f.box(m.paintM, 1.5 * K, .56, 1.2 * K, [.8 * K, dk + 1.42, 0], [0, 0, 0], 0xf4ecdc, .12);
    for (const x of [.15, 1.55]) for (const z of [-.6, .6]) f.pole(m.metal, [x * K, dk + 1.6, z * K], [x * K, dk + 2.45, z * K], .03, .03, 0xe4e8f0, 6);
    f.box(m.paintM, 1.9 * K, .12, 1.55 * K, [.85 * K, dk + 2.5, 0], [0, 0, 0], 0x3f7cc4, .05);
    f.pole(m.wood, [1.5 * K, dk + 2.5, 0], [1.65 * K, dk + 4.3, 0], .05, .025, 0xb07a4a, 6); f.pole(m.wood, [1.57 * K, dk + 3.5, -.6], [1.57 * K, dk + 3.5, .6], .025, .025, 0xb07a4a, 5);
    f.rope(m.flat, [1.65 * K, dk + 4.3, 0], [-3.15 * K, 1.98 * K, 0], .12, .012, 0x4a4038, 12);
    for (const s of [-1, 1]) { const ring = f.sub([-.05 * K + 1.1, dk + .5, s * (.75 * K + .09)]); for (let k = 0; k < 8; k++) ring.add(m.paintM, new THREE.TorusGeometry(.24, .07, m.low ? 4 : 8, m.low ? 3 : 5, PI / 4), [0, 0, 0], [0, 0, k * PI / 4], k % 2 ? 0xf4ecdc : 0xe0402c); }
    for (const x of [-.9, 1.9]) { const s = 1, zz = s * (half(x, .9) * K + .15); f.add(m.paintM, new THREE.CapsuleGeometry(.14, .34, 3, 10), [x * K, height(x, .72) * K, zz], [0, 0, 0], 0xf0a030); f.pole(m.flat, [x * K, height(x, .72) * K + .3, zz], [x * K, (lerpTable(SHEER, x) + .06) * K, zz - .08], .012, .012, 0x4a4038, 4); }
    const yard = (x: number, z: number) => { const c = Math.cos(ry), s = Math.sin(ry); return Y(p.x + x * c + z * s, p.z - x * s + z * c) - keel; };
    for (const x of [-1.6, .3, 2.1]) {
      const g = yard(x * K, 0); for (let k = 0, yy = g; yy < lerpTable(KEEL, x) * K - .02; k++) { const h = Math.min(.24, lerpTable(KEEL, x) * K - yy); f.box(m.wood, k % 2 ? .34 : .9, h, k % 2 ? .9 : .34, [x * K, yy + h / 2, 0], [0, 0, 0], tone(0xa87448, .85 + rnd() * .3), .03); yy += h; }
      for (const s of [-1, 1]) { const end: V3 = [x * K, height(x, .55) * K, s * half(x, .55) * K], foot: V3 = [x * K, yard(x * K, s * 1.9), s * 1.9]; f.pole(m.wood, foot, end, .09, .08, 0xb8844e, 7); f.box(m.wood, .3, .09, .24, [end[0], end[1] + .02, end[2]], [s * -.6, 0, 0], 0x8a5a36); f.box(m.wood, .34, .08, .34, [foot[0], foot[1] + .03, foot[2]], [0, .3, 0], 0x8a5a36); }
    }
    const lz = half(.9, 1) * K + .1, ly = lerpTable(SHEER, .9) * K + .25, g = yard(.9 * K, lz + .9);
    for (const x of [-.24, .24]) f.pole(m.wood, [.9 * K + x, g, lz + .95], [.9 * K + x, ly, lz], .038, .038, 0xd8a868, 6);
    for (let k = 1; k < 8; k++) { const t = k / 8; f.box(m.wood, .52, .05, .1, [.9 * K, g + (ly - g) * t, lz + .95 * (1 - t)], [0, 0, 0], 0xd8a868); }
    ctx.solid.box(p.x, p.z, L * .9, 3.2, ry, -99, keel + 4); ctx.marks.box(p.x, p.z, L + 1, 4.4, ry, 'dirt');
    const cloth = new THREE.BufferGeometry(); cloth.setAttribute('position', new THREE.Float32BufferAttribute([0, .02, 0, 0, -.46, 0, .95, -.22, 0], 3)); cloth.computeVertexNormals();
    flag = new THREE.Mesh(cloth, new THREE.MeshLambertMaterial({ color: 0xe0402c, side: THREE.DoubleSide, emissive: 0x401008 })); flag.position.set(...f.at(1.65 * K, dk + 4.3, 0)); ctx.scene.add(flag);
  }

  const poles: { ends: V3[] }[] = [];
  const pole = (x: number, t: number, h: number, turn = 0) => {
    const p = st(x, t), y = top(p.x, p.z), f = At.of(b, [p.x, y + h, p.z], p.ry + turn), lean = (rnd() - .5) * .2;
    a.pole(m.wood, [p.x - lean, y - .3, p.z], [p.x, y + h + .3, p.z], .2, .12, 0x8a5c3c, 10);
    for (let k = 0; k < 3; k++) a.add(m.flat, new THREE.CylinderGeometry(.212 - k * .006, .216 - k * .006, .08, 10), [p.x - lean * (1 - .1 * k), y + .5 + k * .13, p.z], [0, 0, 0], 0x45414c);
    const ends: V3[] = [];
    for (const [dy, len] of [[0, 2.2], [-.55, 1.7]]) { f.box(m.wood, .12, .12, len, [.12, dy, 0], [0, 0, 0], DARK); for (const z of [-len / 2 + .12, -len / 5, len / 5, len / 2 - .12]) { f.add(m.glow, new THREE.CylinderGeometry(.035, .055, .13, 8), [.12, dy + .12, z], [0, 0, 0], 0x6cb8b0); if (dy === 0 || Math.abs(z) > .5) ends.push(f.at(.12, dy + .18, z)); } }
    for (const z of [-1, 1]) f.box(m.wood, .06, .8, .05, [.12, -.36, z * .32], [z * .72, 0, 0], DARK);
    f.add(m.flat, new THREE.CylinderGeometry(.22, .22, .6, 10), [-.28, -1.15, 0], [0, 0, 0], 0x8c929c); f.add(m.flat, new THREE.CylinderGeometry(.24, .24, .06, 10), [-.28, -.83, 0], [0, 0, 0], 0x5a606a);
    ctx.solid.circle(p.x, p.z, .24); poles.push({ ends }); return { ends };
  };
  const main = pole(-108.6, 4.45, 7.5, .25), near = pole(-80, -21.5, 9.4, .2), far = pole(-127, 4.5, 7.6), farther = pole(-149, 4.6, 7.4), back = pole(-70, 6.6, 7.4);
  const string = (p: { ends: V3[] }, q: { ends: V3[] }, n: number, sag: number) => { for (let k = 0; k < n; k++) a.rope(m.flat, p.ends[k % p.ends.length], q.ends[k % q.ends.length], sag + rnd() * .25, .016, 0x26222c, 16); };
  string(main, near, 6, .35); string(main, far, 4, .3); string(far, farther, 4, .3); string(near, back, 4, .2);

  const car = (x: number, t: number, turn: number, colour: number, roofColour: number) => {
    const p = st(x, t), y = top(p.x, p.z) + .03, f = At.of(b, [p.x, y, p.z], p.ry + turn);
    const body: Body = { top: [[-2.05, .78], [-1.95, .98], [-1.5, 1.08], [-.7, 1.1], [.9, 1.1], [1.6, 1.04], [2.0, .92], [2.05, .74]], bottom: [[-2.05, .56], [-1.9, .38], [1.9, .38], [2.05, .56]], half: [[-2.05, .62], [-1.85, .82], [-1.2, .88], [1.4, .88], [1.9, .8], [2.05, .62]], arches: [[-1.3, .35, .43], [1.3, .35, .43]], belt: .8, tumble: .04, roof: .24 };
    f.add(m.paintM, loft(body, .2), [0, 0, 0], [0, 0, 0], colour);
    const cabin: Body = { top: [[-.85, 1.12], [-.45, 1.56], [-.1, 1.68], [.6, 1.68], [1.0, 1.56], [1.4, 1.1]], bottom: [[-.85, 1.02], [1.4, 1.02]], half: [[-.85, .72], [-.3, .76], [1.0, .76], [1.4, .68]], belt: 1.1, tumble: .12, roof: .2 };
    f.add(m.glow, loft(cabin, .2), [0, 0, 0], [0, 0, 0], 0x35536f);
    f.box(m.paintM, 1.15, .09, 1.36, [.25, 1.68, 0], [0, 0, 0], roofColour, .04);
    for (const s of [-1, 1]) {
      for (const [x0, y0, x1, y1] of [[-.8, 1.1, -.38, 1.64], [.22, 1.1, .22, 1.64], [1.32, 1.1, .92, 1.64]]) f.pole(m.paintM, [x0, y0, s * .74], [x1, y1, s * .66], .045, .04, roofColour, 5);
      f.pole(m.metal, [-1.8, .8, s * .885], [1.8, .8, s * .885], .018, .018, 0xe0e4ee, 4);
      f.add(m.glow, new THREE.SphereGeometry(.1, 10, 7), [-2.02, .8, s * .5], [0, 0, 0], 0xfff0c0, [.45, 1, 1]); f.add(m.paintM, new THREE.SphereGeometry(.08, 8, 6), [2.02, .78, s * .56], [0, 0, 0], 0xe03428, [.5, 1, 1]);
      wheel(f, -1.3, .34, s * .78, .34, m.paintM, m.metal, 0xf0ead8); wheel(f, 1.3, .34, s * .78, .34, m.paintM, m.metal, 0xf0ead8);
    }
    for (const x of [-2.1, 2.1]) f.tube(m.metal, [[x * .93, .52, -.86], [x, .52, -.5], [x * 1.01, .52, 0], [x, .52, .5], [x * .93, .52, .86]], .06, 0xe4e8f0, 16, 7);
    ctx.solid.box(p.x, p.z, 4.3, 1.9, p.ry + turn, y - 1, y + 2);
  };
  car(-117.5, -2.3, .04, 0x5c92c8, 0xf2ead6); car(-127, 2.2, PI - .05, 0xe8c878, 0x9a3a30); car(-146, -2.4, 0, 0xc05444, 0xf2ead6);

  {
    const p = st(-108.5, -5.2), f = At.of(b, [p.x, top(p.x, p.z) + .05, p.z], p.ry);
    for (const [z, yy, r] of [[-.02, .42, 0], [.13, .42, 0], [-.17, .42, 0], [-.26, .66, 1.35], [-.29, .82, 1.35]]) f.box(m.wood, 1.7, .05, .13, [0, yy, z], [r, 0, 0], 0xb87c4c);
    for (const x of [-.72, .72]) { f.box(m.flat, .07, .42, .07, [x, .2, .14], [0, 0, 0], 0x3c3640); f.box(m.flat, .07, .9, .07, [x, .44, -.24], [-.1, 0, 0], 0x3c3640); f.box(m.flat, .07, .06, .46, [x, .38, -.03], [0, 0, 0], 0x3c3640); }
    f.box(m.flat, .55, .1, .32, [-.45, .5, -.02], [0, .1, 0], 0x2f7a80, .05);
    const jar = new THREE.LatheGeometry([[0, 0], [.14, 0], [.27, .2], [.29, .38], [.2, .56], [.1, .63], [.14, .7], [.11, .71]].map(v => new THREE.Vector2(v[0], v[1])), 14);
    f.add(m.flat, jar, [1.2, 0, -.05], [0, 0, 0], 0xc0724a); f.add(m.flat, new THREE.CylinderGeometry(.13, .13, .03, 14), [1.2, .72, -.05], [0, 0, 0], 0x9a6a44);
    ctx.solid.box(p.x, p.z, 1.9, .6, p.ry);
  }
  b.finish();
  return { group: b.group, flag: flag! };
}

const TUNNEL = (() => { const [a, b] = ROADS[0], x = -206.4, k = (x - a[0]) / (b[0] - a[0]); return { x, z: a[1] + (b[1] - a[1]) * k, ry: Math.atan2(b[0] - a[0], b[1] - a[1]) }; })();
function tunnel(ctx: Ctx) {
  const lo = ctx.quality === 0, { x, z, ry } = TUNNEL, y = ctx.height(x, z), b = new Batch(ctx.scene, 'road tunnel', [x, y, z], ry), wall = paintMat({ map: masonry(0xc4ab8a, 6, 3.4) }), block = paintMat({ map: stoneTex() }), flat = paintMat(), far = paintMat({ color: 0x20262e, glow: 0xdcebff, glowPower: .85 }), HW = 5.2, UP = 2.7, RISE = 3.5, tones = [0xd6bf9a, 0xc6ab84, 0xe0ccaa, 0xcdb48e];
  const round = (n: number, w = HW, h = RISE, y0 = UP): [number, number][] => Array.from({ length: n + 1 }, (_, i) => [-Math.cos(i / n * PI) * w, y0 + Math.sin(i / n * PI) * h]);
  { const f = new THREE.Shape(); f.moveTo(-10.5, -3); for (const [px, py] of [[-HW, -3], ...round(lo ? 12 : 20), [HW, -3], [10.5, -3], [10.5, 7.1], [7.3, 7.1], [7.3, 8.5], [-7.3, 8.5], [-7.3, 7.1], [-10.5, 7.1]]) f.lineTo(px, py); f.closePath(); const g = new THREE.ExtrudeGeometry(f, { depth: 1, bevelEnabled: false }); g.translate(0, 0, -1); b.add(wall, b.uv(wall, g)); }
  const n = 17; for (let i = 0; i < n; i++) { const q = (i + .5) / n * PI, px = -Math.cos(q) * HW, py = UP + Math.sin(q) * RISE, nx = -Math.cos(q) / HW, ny = Math.sin(q) / RISE, l = Math.hypot(nx, ny), key = i === (n - 1) / 2, len = PI / n * Math.hypot(Math.sin(q) * HW, Math.cos(q) * RISE), r = key ? 1.25 : .92; b.box(block, len - .05, r, key ? .62 : .46, [px + nx / l * r * .42, py + ny / l * r * .42, .06], [0, 0, Math.atan2(ny, nx) - PI / 2], tones[i % 4], .06); }
  for (const e of [-1, 1]) { for (let i = 0; i < 4; i++) b.box(block, i % 2 ? .86 : 1.12, .7, .5, [e * (HW + (i % 2 ? .4 : .53)), -.05 + i * .74 + .3, .06], [0, 0, 0], tones[(i + 1) % 4], .06); b.box(block, 3.5, .34, 1.5, [e * 8.95, 7.25, -.45], [0, 0, 0], 0xdac6a2, .06); }
  b.box(block, 15.2, .42, 1.6, [0, 8.68, -.45], [0, 0, 0], 0xdac6a2, .07);
  { const deep = 2.5, pts: [number, number][] = [[-HW, -1], ...round(lo ? 12 : 20), [HW, -1]], P: number[] = [], C: number[] = []; for (let i = 0; i + 1 < pts.length; i++) { const [ax, ay] = pts[i], [bx, by] = pts[i + 1]; for (const [px, py, pz] of [[ax, ay, -1], [bx, by, -deep], [bx, by, -1], [ax, ay, -1], [ax, ay, -deep], [bx, by, -deep]]) { P.push(px, py, pz); const c = pz === -1 ? .16 : .006; C.push(c, c * .9, c * .85); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.computeVertexNormals(); b.add(flat, g);
    const sheet = (list: [number, number][]) => { const f = new THREE.Shape(); list.forEach(([px, py], i) => i ? f.lineTo(px, py) : f.moveTo(px, py)); return new THREE.ShapeGeometry(f); };
    b.add(flat, sheet(pts), [0, 0, -deep], [0, 0, 0], 0x0a090c); b.add(flat, sheet([[-.95, 1.3], ...round(10, .95, .8, 1.9), [.95, 1.3]]), [0, 0, -deep + .02], [0, 0, 0], 0x1a1e26); b.add(flat, sheet([[-2.4, 0], [-.42, 1.5], [.42, 1.5], [2.4, 0]]), [0, 0, -deep + .03], [0, 0, 0], 0x14161c);
    b.add(far, sheet([[-.42, 1.5], ...round(10, .42, .36, 1.85), [.42, 1.5]]), [0, 0, -deep + .04]); }
  for (let i = 0; i < 10; i++) b.pole(flat, [-4.9 + i * .98, 1.02, 1.7], [-4.9 + (i + 1) * .98, 1.02, 1.7], .075, .075, i % 2 ? 0xf2ece0 : 0xd23c2a, 8);
  for (const e of [-1, 1]) { b.pole(flat, [e * 4.95, -.3, 1.7], [e * 4.95, 1.25, 1.7], .11, .1, 0x5a4a44, 8); b.box(flat, .34, .3, .34, [e * 4.95, 1.3, 1.7], [0, 0, 0], 0x3f7a84, .05); }
  b.finish();
  const at = (px: number, pz: number): [number, number] => [x + Math.cos(ry) * px + Math.sin(ry) * pz, z - Math.sin(ry) * px + Math.cos(ry) * pz];
  ctx.solid.box(...at(0, -.5), 21, 1.2, ry, -99, y + 9); ctx.solid.box(...at(0, 1.7), 10.4, .3, ry, y - 1, y + 1.6);
  return b.group;
}
function buildHill(ctx: Ctx) {
  const rnd = ctx.random(47), b = new Batch(ctx.scene, 'dome hill'), cx = -240, cz = 53, base = ctx.height(cx, cz) - 3, a = At.of(b, [cx, base, cz]);
  a.m.scale(new THREE.Vector3(1.26, 1.3, 1.26));
  const stone = paintMat({ map: stoneTex() }), flat = paintMat();
  const boulder = (detail: number, k: number) => {
    const g = new THREE.IcosahedronGeometry(1, detail), p = g.attributes.position, v = new THREE.Vector3(), C: number[] = [], U: number[] = [];
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const q = 1 + (noise(v.x * 2.3 + k * 7, v.y * 2.3 + v.z * 1.7) - .5) * .6; v.multiplyScalar(q); v.y = Math.max(-.7, Math.min(.72, v.y * 1.1)); v.x = Math.max(-.86, Math.min(.86, v.x)); v.z = Math.max(-.86, Math.min(.86, v.z)); p.setXYZ(i, v.x, v.y, v.z); const c = .78 + v.y * .3 + noise(v.x * 4 + k, v.z * 4) * .12; C.push(c, c, c * 1.02); U.push((v.x + v.z) * 3, v.y * 4); }
    g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.computeVertexNormals(); return g;
  };
  const rocks = [boulder(1, 1), boulder(1, 2), boulder(1, 3), boulder(1, 4)];
  const lo = ctx.quality === 0, heap: THREE.Mesh[] = [];
  const T = TUNNEL, ty = ctx.height(T.x, T.z), out = new THREE.Matrix4().makeRotationY(T.ry).setPosition(T.x, ty, T.z), free: THREE.Vector3[] = []; for (let x = -5.6; x <= 5.7; x += 1.4) for (let y = 0; y < 7.2; y += 1.4) for (let z = -2.4; z < 16; z += 1.5) free.push(new THREE.Vector3(x, y, z).applyMatrix4(out));
  const back = new THREE.Matrix4(), v0 = new THREE.Vector3(), blocks = (m: THREE.Mesh) => { back.copy(m.matrixWorld).invert(); return free.some(f => v0.copy(f).applyMatrix4(back).length() < .97); };
  const rockAt = (g: THREE.BufferGeometry, at: V3, turn: V3, tint: number, size: V3) => { const m0 = new THREE.Mesh(g); m0.matrixWorld.compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)), new THREE.Vector3(...size)).premultiply(a.m); if (blocks(m0)) return; a.add(stone, g, at, turn, tint, size); const m = new THREE.Mesh(g); m.matrixWorld.compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)), new THREE.Vector3(...size)).premultiply(a.m); heap.push(m); };
  const rings = [[23, 2, 16, 8], [20.5, 9, 14, 8.5], [17, 17, 11, 8], [13.5, 24.5, 9, 7.5], [10.5, 30.5, 8, 6]];
  rockAt(boulder(lo ? 1 : 2, 5), [0, 7, 0], [0, 0, 0], 0x9c8a7c, [22, 26, 22]); rockAt(boulder(lo ? 1 : 2, 6), [0, 27, 0], [0, 1, 0], 0xa89684, [13, 11, 13]);
  for (const [r, y, n, s] of rings) for (let i = 0; i < n; i++) {
    const q = i / n * PI * 2 + rnd() * .35 + r, d = r * (.78 + rnd() * .2);
    const low = (ctx.height(cx + Math.cos(q) * d * 1.26, cz + Math.sin(q) * d * 1.26) - base) / 1.3, yy = y + (rnd() - .5) * 3;
    if (y < 14 && low < yy - s * .5) rockAt(rocks[(i + 1) % 4], [Math.cos(q) * d * .9, (low + yy) / 2 - 1, Math.sin(q) * d * .9], [0, rnd() * 6, 0], tone(0x93847a, .9 + rnd() * .2), [s * .62, (yy - low) * .72 + 1.5, s * .62]);
    rockAt(rocks[Math.floor(rnd() * 4)], [Math.cos(q) * d, yy, Math.sin(q) * d], [(rnd() - .5) * .25, rnd() * 6, (rnd() - .5) * .25], tone(rnd() < .3 ? 0xb49a82 : 0xa9998c, .9 + rnd() * .22), [s * (.55 + rnd() * .35), s * (.6 + rnd() * .55), s * (.55 + rnd() * .35)]);
  }
  for (const [x, y, z, r, k] of [[-11, 1.2, -5.8, 5.4, 0], [-6.4, 7, -7, 6.2, 1], [-14, -1, -10, 6.4, 2], [.5, 9.4, -7.8, 6.8, 3], [7, 9, -6.6, 6, 0], [-4, 3, -12, 8.4, 1], [11.6, 5.2, -5.2, 5, 2], [-9, 2, -15, 7, 3]]) { const w = new THREE.Vector3(x, y, z).applyMatrix4(out); rockAt(rocks[k], [(w.x - cx) / 1.26, (w.y - base) / 1.3, (w.z - cz) / 1.26], [0, k * 1.9 + x, 0], tone(k % 2 ? 0xa9998c : 0xb09c88, 1), [r / 1.26, r / 1.3, r / 1.26]); }
  { const ray = new THREE.Raycaster(), down = new THREE.Vector3(0, -1, 0), from = new THREE.Vector3(), set: number[][] = [];
    for (let i = 0; i < 260 && set.length < (lo ? 40 : 60); i++) { const w = i * 2.399963, r = 11 + 21 * Math.sqrt(rnd()), k = rnd(), e = rnd(), x = cx + Math.cos(w) * r, z = cz + Math.sin(w) * r; ray.set(from.set(x, base + 80, z), down); const hit = ray.intersectObjects(heap, false)[0]; if (!hit || !hit.face) continue;
      const ny = hit.face.normal.clone().transformDirection(hit.object.matrixWorld).y, y = hit.point.y; if (ny < .55 || y > base + 45 || y < ctx.height(x, z) + 1 || set.some(q => Math.hypot(q[0] - x, q[1] - z, q[2] - y) < 3.4)) continue; set.push([x, z, y]);
      if (k < .5) ctx.plants.tree(x, z, { s: 3.6 + e * 2.6, kind: 1, y: y - .35 }); else if (k < .68) ctx.plants.tree(x, z, { s: 3 + e * 1.8, kind: 0, y: y - .35 }); else ctx.plants.bush(x, z, { s: 1.6 + e * 1.6, kind: k > .92 ? 2 : 0, y: y - .3 }); } }
  const Y = 36, wall = 0xe4d2b0, domeC = 0x86b4ac;
  a.add(stone, new THREE.CylinderGeometry(11, 12.5, 3, 24), [0, Y - 1.5, 0], [0, 0, 0], 0xb8a48c);
  a.add(stone, new THREE.CylinderGeometry(8.4, 8.6, 7, 24), [0, Y + 3.5, 0], [0, 0, 0], wall);
  const archShape = (w: number, h: number) => { const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, h - w / 2); s.absarc(0, h - w / 2, w / 2, 0, PI, false); s.lineTo(-w / 2, 0); return new THREE.ShapeGeometry(s, 6); };
  for (let k = 0; k < 16; k++) { const q = k / 16 * PI * 2; a.add(flat, archShape(1.9, 3.8), [Math.sin(q) * 8.56, Y + 1.4, Math.cos(q) * 8.56], [0, q, 0], 0xc09070); a.add(flat, archShape(1.3, 3.3), [Math.sin(q) * 8.62, Y + 1.6, Math.cos(q) * 8.62], [0, q, 0], 0x3a4a66); a.add(stone, new THREE.BoxGeometry(.7, 7, .7), [Math.sin(q + PI / 16) * 8.6, Y + 3.5, Math.cos(q + PI / 16) * 8.6], [0, q + PI / 16, 0], 0xcbb493); }
  a.add(stone, new THREE.CylinderGeometry(9.5, 9, .9, 24), [0, Y + 7.3, 0], [0, 0, 0], 0xcbb493);
  a.add(stone, new THREE.CylinderGeometry(7.6, 8, 2.2, 24), [0, Y + 8.8, 0], [0, 0, 0], wall);
  a.add(flat, new THREE.SphereGeometry(8.1, lo ? 18 : 28, lo ? 8 : 12, 0, PI * 2, 0, PI / 2), [0, Y + 9.8, 0], [0, 0, 0], domeC, [1, 1.08, 1]);
  for (let k = 0; k < 10; k++) a.add(flat, new THREE.TorusGeometry(8.14, .2, lo ? 3 : 4, lo ? 14 : 24, PI), [0, Y + 9.8, 0], [0, k / 10 * PI, 0], tone(domeC, 1.3), [1, 1.08, 1]);
  a.add(stone, new THREE.CylinderGeometry(1.5, 1.8, 2.2, 12), [0, Y + 19.4, 0], [0, 0, 0], wall); a.add(flat, new THREE.SphereGeometry(1.7, 14, 8, 0, PI * 2, 0, PI / 2), [0, Y + 20.5, 0], [0, 0, 0], domeC, [1, 1.3, 1]); a.pole(flat, [0, Y + 22.4, 0], [0, Y + 25.4, 0], .22, .06, 0xf0c050, 6); a.add(flat, new THREE.SphereGeometry(.55, 10, 8), [0, Y + 23.5, 0], [0, 0, 0], 0xf0c050);
  for (const [x, z, s] of [[5, 11.5, 1], [9, -9, .82]]) {
    a.add(stone, new THREE.CylinderGeometry(4.2 * s, 4.4 * s, 9, 16), [x, Y - .5, z], [0, 0, 0], wall); a.add(stone, new THREE.CylinderGeometry(4.7 * s, 4.5 * s, .7, 16), [x, Y + 4.2, z], [0, 0, 0], 0xcbb493); a.add(flat, new THREE.SphereGeometry(4.1 * s, 18, 8, 0, PI * 2, 0, PI / 2), [x, Y + 4.5, z], [0, 0, 0], tone(domeC, .92), [1, 1.15, 1]); a.pole(flat, [x, Y + 4.5 + 4.6 * s, z], [x, Y + 6.8 + 4.6 * s, z], .14, .04, 0xf0c050, 5);
    for (let k = 0; k < 7; k++) { const q = k / 7 * PI * 2 + .3; a.add(flat, archShape(1, 2.4), [x + Math.sin(q) * 4.34 * s, Y + .6, z + Math.cos(q) * 4.34 * s], [0, q, 0], 0x3a4a66); }
  }
  const mx = -6, mz = 14, mh = 24;
  for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) a.pole(flat, [mx + sx * 2.4, Y - 6, mz + sz * 2.4], [mx + sx * .4, Y + mh, mz + sz * .4], .18, .12, 0x6a7080, 4);
  for (let k = 0; k < 6; k++) { const y0 = Y - 6 + k * (mh + 6) / 6, y1 = y0 + (mh + 6) / 6, r0 = 2.4 - 2 * k / 6, r1 = 2.4 - 2 * (k + 1) / 6, c = [[-1, -1], [1, -1], [1, 1], [-1, 1]]; for (let i = 0; i < 4; i++) { const [px, pz] = c[i], [qx, qz] = c[(i + 1) % 4]; a.pole(flat, [mx + px * r0, y0, mz + pz * r0], [mx + qx * r1, y1, mz + qz * r1], .09, .09, 0x6a7080, 3); a.pole(flat, [mx + px * r1, y1, mz + pz * r1], [mx + qx * r1, y1, mz + qz * r1], .09, .09, 0x6a7080, 3); } }
  b.finish(false);
  ctx.solid.circle(cx, cz, 26, -99, base + 52);
  const foot = [[-229, 26], [-215.4, 28.8], [-213.9, 32], [-213.6, 36], [-215.3, 40.5], [-213.2, 45], [-212, 50], [-208.2, 52], [-207.4, 59.5], [-213, 66.3], [-219, 71], [-227.5, 77], [-229, 87]]; for (let i = 0; i + 1 < foot.length; i++) { const [ax, az] = foot[i], [bx, bz] = foot[i + 1]; ctx.solid.box((ax + bx) / 2, (az + bz) / 2, Math.hypot(bx - ax, bz - az) + .5, .8, Math.atan2(-(bz - az), bx - ax), -99, base + 52); } ctx.marks.circle(cx, cz, 31, 'none');
}

const place: PlaceModule = {
  views: {
    main: { pos: [-88, S.y + 1.05, 23.3], look: [-97.78, S.y + 1.87, 25.38], fov: 55, mood: 'day' },
    through: { pos: [-95.9, S.y + 1.2, 25.5], look: [-102.6, S.y + 2.2, 18.2], fov: 62, mood: 'day' },
    boat: { pos: [-97.8, S.y + 1.3, 31.2], look: [-106, S.y + 2.2, 40], fov: 60, mood: 'day' },
    park: { pos: [-104.2, S.y + 1.2, 14.2], look: [-98.4, S.y + 2.4, 24], fov: 60, mood: 'day' },
    road: { pos: [-105, S.y + 1.3, 32.6], look: [-128, S.y + 3, 37], fov: 58, mood: 'day' },
    bench: { pos: [-103.6, S.y + 1.2, 28.4], look: [-110.5, S.y + .8, 27], fov: 60, mood: 'day' },
  },
  build(ctx) {
    const m: Mats = { stone: paintMat({ map: stoneTex() }), wood: paintMat({ map: grain() }), flat: paintMat(), metal: shinyMat({ metal: .65, rough: .32 }), paintM: shinyMat({ rough: .36 }), carve: paintMat({ map: carveTex() }), glow: shinyMat({ rough: .1, metal: .2 }) };
    detail(ctx.quality);
    m.low = ctx.quality === 0;
    buildHill(ctx); tunnel(ctx);
    const arch = buildArch(ctx, m), street = buildStreetThings(ctx, m);

    const T = ctx.plants, c = Math.cos(ARCH.ry), s = Math.sin(ARCH.ry), W = (x: number, z: number): [number, number] => [ARCH.x + x * c + z * s, ARCH.z - x * s + z * c];
    const hedge = (x: number, z: number, w: number, h: number, d: number, r: number) => { T.hedge(x, z, w, h, d, r, undefined, 1); ctx.marks.box(x, z, w, d, r); };
    hedge(...W(4.45, .42), 4.2, 4.45, 1.45, ARCH.ry); hedge(...W(8.2, .9), 3.8, 3.9, 1.7, ARCH.ry - .2);
    for (let i = 0; i < 9; i++) { const [fx, fz] = W(2.75 + i * .62 + (i % 3) * .2, .75 + (i % 2) * .25); T.flowers(fx, fz, { s: .36, kind: 1, y: ctx.height(fx, fz) + (i < 6 ? 4.3 : 3.75) }); }
    for (const [x, w, h] of [[-106.6, 5.6, 2.5], [-112.6, 5.6, 2.1], [-119.6, 6.4, 2.4]]) { const p = st(x, -6.9); hedge(p.x, p.z, w, h, 1.25, p.ry); }
    hedge(-110.5, 14.5, 7, 2.2, 1.2, 1.1);
    const fir = (x: number, z: number, h: number, kind: number) => { T.fir(x, z, { s: h, kind }); ctx.marks.circle(x, z, h * .08, 'short'); }, tree = (x: number, z: number, h: number, kind: number) => { T.tree(x, z, { s: h, kind }); ctx.marks.circle(x, z, h * .09, 'short'); };
    fir(-115.4, 41.2, 11.5, 1); fir(-117.4, 44, 8.5, 1);
    for (const [x, t, h, k] of [[-99, 14.5, 6.5, 1], [-116, 9, 5.5, 1], [-124, 12, 8, 0], [-135, -10, 8, 1], [-148, 10, 9, 0], [-133, 13, 6, 1], [-160, -11, 10, 3]]) { const p = st(x, t); tree(p.x, p.z, h, k); }
    tree(-111.5, 8, 7, 0); tree(-117, 17, 8, 3); tree(-92.5, 9, 6.5, 0); fir(-94, 6, 11, 0);
    for (const [x, t, h, k] of [[-98.6, 7.3, .8, 3], [-101.5, 7.2, .7, 1], [-112, 7.4, 1, 0], [-114.5, 6.6, .8, 2], [-103, -8.7, .9, 0], [-124, -7, 1.1, 1], [-94.5, 7, 1, 0], [-122, 7, 1.2, 0]]) { const p = st(x, t); T.bush(p.x, p.z, { s: h, kind: k }); }
    for (const [x, t, r, k] of [[-96, 6.6, .8, 0], [-108, 7.3, .7, 1], [-105, 7.4, .5, 5], [-102, -7.4, .6, 1], [-116, -6.4, .7, 4], [-95, -6.8, 1, 0], [-88, 7, 1.1, 2], [-90, -7.4, 1.2, 1]]) { const p = st(x, t); T.flowers(p.x, p.z, { s: r, kind: k }); }
    const rnd = ctx.random(9); for (let i = 0; i < 40; i++) { const p = st(-86 - rnd() * 40, (rnd() < .5 ? -1 : 1) * (5.95 + rnd() * .5)); T.tuft(p.x, p.z, { s: .25 + rnd() * .25 }); }
    { const [fx, fz] = W(-3.3, .7); T.flowers(fx, fz, { s: .7, kind: 4 }); T.bush(...W(-3.4, -.4), { s: 1, kind: 3 }); }

    return { near: [...arch.near, street.group, street.flag], update(t) { arch.hang.rotation.z = Math.sin(t * 1.3) * .06; arch.hang.rotation.x = Math.sin(t * .9 + 1) * .04; street.flag.rotation.y = .9 + Math.sin(t * 2.6) * .35 + Math.sin(t * 6.3) * .08; } };
  },
};
export default place;
