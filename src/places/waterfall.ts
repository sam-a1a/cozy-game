import * as THREE from 'three';
import type { Ctx, PlaceModule, V3 } from '../core/ctx';
import { LAKE, PLACES } from '../core/map';
import { noise, smooth } from '../core/terrain';
import { Batch, paintMat } from '../kit/build';
import { wood } from '../kit/paint';
import { ROCK_METRES, boulder, coverMat, crag, grassCap, rockMat, snowCrag, snowMat, type Block, type Crag } from '../kit/rock';

const S = PLACES.waterfall, WATER = LAKE.y, TILE = ROCK_METRES;

function slab(a: V3, b: V3, rough: number, seed: number, tint: number, keep?: (p: THREE.Vector3) => void) {
  const w = b[0] - a[0], h = b[1] - a[1], d = b[2] - a[2], g = new THREE.BoxGeometry(w, h, d, Math.max(2, Math.round(w / 1.4)), Math.max(2, Math.round(h / 1.6)), Math.max(1, Math.round(d / 2))).toNonIndexed(), p = g.attributes.position, u = g.attributes.uv, C = new Float32Array(p.count * 3), v = new THREE.Vector3(), col = new THREE.Color(tint), n = g.attributes.normal;
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i); const edge = (Math.abs(v.x) > w / 2 - .05 ? 1 : 0) + (Math.abs(v.y) > h / 2 - .05 ? 1 : 0) + (Math.abs(v.z) > d / 2 - .05 ? 1 : 0); if (edge > 1) v.multiply(new THREE.Vector3(1 - Math.min(.25, rough / w), 1 - Math.min(.25, rough / h), 1 - Math.min(.25, rough / d)));
    v.add(new THREE.Vector3(a[0] + w / 2, a[1] + h / 2, a[2] + d / 2)); v.x += (noise(v.y * .8 + seed, v.z * .8) - .5) * rough; v.y += (noise(v.x * .8, v.z * .8 + seed) - .5) * rough * .7; v.z += (noise(v.x * .9 + seed, v.y * .5) - .5) * rough * 1.6; keep?.(v); p.setXYZ(i, v.x, v.y, v.z);
    u.setXY(i, (Math.abs(n.getX(i)) > .5 ? v.z : v.x) / TILE, (Math.abs(n.getY(i)) > .5 ? v.z : v.y) / TILE); const k = (.66 + .34 * smooth(0, 11, v.y)) * (.86 + noise(v.x * .4, v.y * .4 + v.z * .4) * .28) * (n.getY(i) > .5 ? 1.22 : 1); C.set([col.r * k, col.g * k, col.b * k], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.computeVertexNormals(); return g;
}

type Row = [x: number, z: number, w: number, d: number, top: number, turn?: number, lean?: number];
const LEDGES = [13, 26, 38, 48], RED_LEDGES = [7.5, 14];
const FRONT: Row[] = [
  [24, -209.5, 17, 10, 18, 0, 1], [41, -208, 18, 10, 23, 0, -1.2], [58, -204, 17, 11, 27, 0, 1.5], [74, -201, 18, 11, 33, .1, -1], [88, -203, 13, 10, 29, -.08, 1],
  [101, -200.6, 17, 11, 37, .08, 2], [117.5, -202.4, 19, 12, 41.5, -.06, -1.8], [132.5, -200.2, 14, 11, 33.5, .05, 2.2],
  [167.5, -200.4, 14, 11, 40, -.04, -2], [182, -197.6, 17, 12, 31, -.2, 1.6], [195.5, -190.6, 15, 12, 39, -.45, -1.5], [207, -181, 18, 11, 38, -.62, 1.2],
  [216.5, -169, 17, 11, 33, -.85, -1], [225, -154, 18, 11, 34, -1.05, 1.5], [231, -137, 19, 11, 30, -1.3, -1], [232.5, -118, 20, 11, 21, -1.5, 1], [230, -99, 19, 11, 23, -1.65, -1], [224, -83, 14, 10, 12, -1.9, .5],
];
const BACK: Row[] = [
  [14, -219, 22, 13, 30, 0, -1], [33, -218, 20, 13, 36, 0, 1], [52, -214, 21, 13, 42], [72, -211, 22, 13, 44, .05, 1.4],
  [92, -209, 21, 13, 49, -.05, -1.2], [110, -211.5, 20, 13, 52, .06, 1.5], [128.5, -209, 21, 13, 46, -.04, -1.5],
  [171, -209.5, 20, 13, 49, .03, 1.5], [188.5, -205.5, 19, 13, 53, -.22, -1.2], [204, -196.5, 19, 13, 46, -.5, 1], [218, -184.5, 20, 13, 50, -.7, -1.5],
  [231, -167, 23, 13, 40, -.95, 1.2], [240.5, -145, 23, 13, 43, -1.25, -1], [243.5, -121, 24, 13, 32, -1.5, 1], [241, -98, 21, 12, 28, -1.75], [233, -79, 16, 11, 17, -2.1],
];
const FAR: Row[] = [[42, -221, 42, 14, 42], [80, -220, 42, 14, 51], [114, -221, 38, 14, 47], [138, -224, 30, 14, 50], [162, -224, 30, 14, 50], [188, -219, 40, 14, 52], [218, -206, 40, 16, 50, -.45], [234, -190, 46, 18, 52, -.75], [262, -148, 38, 18, 46, -1.25]];
const FILL: Row[] = [[63, -209, 24, 10, 36], [98, -207, 24, 10, 40], [124, -207, 22, 10, 42], [176, -205, 22, 10, 42, -.12], [190, -199.5, 22, 10, 40, -.35], [202.5, -190, 22, 10, 41, -.52], [214, -178, 22, 10, 40, -.74], [223, -163, 22, 10, 36, -.95], [230, -146, 22, 10, 34, -1.15], [193, -190, 14, 9, 28, -.42], [202, -183.4, 14, 9, 26, -.62], [209.5, -174.5, 13, 9, 23.5, -.82], [215.5, -164, 13, 9, 21, -1]];
const RED: Row[] = [
  [17, -205.5, 13, 10, 6], [30, -205, 14, 10, 9.5], [44, -201.5, 13, 10, 12], [57, -198.5, 12, 9, 10], [69, -195, 12, 10, 15], [82, -196.5, 14, 10, 13], [95, -193.6, 12, 10, 17.5], [107, -195, 12, 10, 21], [119, -194, 11, 10, 18.5, .12], [129.5, -195, 10, 10, 21.5],
  [167, -193, 8.5, 11, 22.5], [175.5, -191, 9, 11, 19.5], [184.5, -187, 8.5, 10, 18, -.32], [193, -180.5, 9.5, 10, 16, -.55], [203, -174.6, 10, 10, 14.5, -.75], [209.5, -161.5, 11, 10, 13.5, -.95], [216.5, -149, 11, 10, 12, -1.1], [222, -136, 12, 10, 11, -1.25], [225.5, -122, 12, 10, 10, -1.4], [226, -108, 12, 10, 9, -1.55], [223.5, -95, 12, 10, 8, -1.7], [218, -84, 10, 9, 5.5, -1.9],
];
const STEPS: Row[] = [
  [63, -191, 8, 7, 6], [79, -190, 9, 8, 8.5], [96, -190, 7, 7, 6.5], [111, -189.6, 10, 8, 12], [122.5, -189.4, 6, 6, 6.5], [132.5, -190, 8, 8, 13.5],
  [165.5, -188, 6, 7, 14.5], [172, -186.2, 6.5, 7, 8.5], [180.5, -183.5, 8, 7, 12, -.3], [188.5, -178, 6.5, 7, 7, -.5], [198.4, -174.6, 8, 7, 9, -.75], [205, -156, 8, 7, 6, -1], [213.5, -131, 9, 8, 6.5, -1.3], [216, -105, 8, 8, 4.5, -1.55],
];
const BANK: Row[] = [[174, -198, 13, 8, 15], [190, -192, 14, 8, 13, -.4], [204, -181, 15, 8, 11, -.7], [216, -167, 15, 8, 10, -.95]];

const redWood = () => wood(0x843823, 2, 1.3), tanWood = () => wood(0xb0743c, 3, 1.2);

const BX0 = 95, BX1 = 203, BW = 2.5;
const bridgeZ = (x: number) => -170 + Math.sin((x - BX0) / (BX1 - BX0) * Math.PI) * 4.6 + Math.sin((x - BX0) * .085) * .5;
const bridgeY = (x: number) => x < 131 ? 3.25 + 5.35 * smooth(BX0, 131, x) : x < 157 ? 8.6 : 3.25 + 5.35 * (1 - smooth(153, BX1 + 3, x)) * 1.012;

function bridge(ctx: Ctx, b: Batch) {
  const red = paintMat({ map: redWood() }), deck = paintMat({ map: tanWood() }), flat = paintMat();
  const xs: number[] = [BX0]; while (xs[xs.length - 1] < BX1 - 1.6) { const x = xs[xs.length - 1], dz = bridgeZ(x + 1) - bridgeZ(x); xs.push(x + 3.05 / Math.hypot(1, dz)); } xs[xs.length - 1] = BX1;
  const thin = new THREE.BoxGeometry(1, 1, 1), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0);
  const stick = (a: V3, c: V3, t: number, tint: number) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...c), d = B.clone().sub(A), L = d.length(); Q.setFromUnitVectors(UP, d.normalize()); M.compose(A.add(B).multiplyScalar(.5), Q, new THREE.Vector3(t, L, t)); b.put(red, thin, M, tint); };
  const frame = (x: number) => { const z = bridgeZ(x), tx = 1, tz = (bridgeZ(x + .5) - bridgeZ(x - .5)), l = Math.hypot(tx, tz), nx = -tz / l, nz = tx / l; return { x, z, y: bridgeY(x), at: (side: number, y: number, along = 0): V3 => [x + nx * side + tx / l * along, y, z + nz * side + tz / l * along] }; };
  const F = xs.map(frame), rnd = ctx.random(31);
  const beam: Batch['beam'] = (m, a, c, w, t = w, tint = 0xffffff, roll = 0, e = .015) => { if (ctx.quality) return b.beam(m, a, c, w, t, tint, roll, e); stick(a, c, (w + t) / 2, tint); return b; };
  F.forEach((f, i) => {
    const y = f.y, foot = Math.min(ctx.height(f.x, f.z), WATER) - 1.6, deep = y - foot, spread = 1.45 + Math.max(0, y - 3) * .14;
    for (const s of [-1, 1]) beam(red, f.at(s * spread, foot), f.at(s * 1.12, y - .2), .32, .32, 0xd9d0cc, 0, .05);
    beam(red, f.at(-1.6, y - .28), f.at(1.6, y - .28), .24, .3, 0xffffff, 0, .04);
    if (y > 4.6) { const lo = WATER + .35, hi = y - .5, w = (yy: number) => 1.12 + (spread - 1.12) * (y - yy) / deep; stick(f.at(-w(lo), lo), f.at(w(hi), hi), .15, 0xe8dcd4); stick(f.at(w(lo), lo, .1), f.at(-w(hi), hi, .1), .15, 0xe8dcd4); }
    for (const s of [-1, 1]) {
      beam(red, f.at(s * 1.3, y - .5), f.at(s * 1.34, y + 1.02), .2, .2, 0xffffff, 0, .035);
      b.box(flat, .27, .17, .27, f.at(s * 1.342, y + 1.09), [0, rnd() * .3, 0], 0x2fa59a, .05); b.box(flat, .2, .08, .2, f.at(s * 1.342, y + 1.21), [0, rnd() * .3, 0], 0xf2cf4a, .03);
    }
    const n = F[i + 1]; if (!n) return;
    for (const s of [-1, 1]) {
      beam(red, f.at(s * 1.05, y - .14), n.at(s * 1.05, n.y - .14), .2, .2, 0xd8cac4);
      beam(red, f.at(s * 1.32, y + .9), n.at(s * 1.32, n.y + .9), .15, .12, 0xffffff, 0, .03);
      stick(f.at(s * 1.32, y + .45), n.at(s * 1.32, n.y + .45), .08, 0xd8cac4);
      const lo = WATER + .3, a = Math.min(y, n.y); if (a > 4.8) { const w = (g: typeof f, yy: number) => s * (1.12 + (1.45 + Math.max(0, g.y - 3) * .14 - 1.12) * (g.y - yy) / (g.y - (Math.min(ctx.height(g.x, g.z), WATER) - 1.6))); stick(f.at(w(f, lo), lo), n.at(w(n, a - .6), a - .6), .13, 0xd4c4bc); stick(f.at(w(f, a - .6), a - .6), n.at(w(n, lo), lo), .13, 0xd4c4bc); }
    }
    const dx = n.x - f.x, dz = n.z - f.z, len = Math.hypot(dx, dz), turn = Math.atan2(dx, dz), slope = Math.atan2(n.y - y, len), boards = Math.round(len / (ctx.quality ? .52 : .8));
    for (let k = 0; k < boards; k++) { const t = (k + .5) / boards, t2 = .86 + rnd() * .28; b.add(deck, b.uv(deck, new THREE.BoxGeometry(2.55 + rnd() * .12, .1, len / boards - .05)), [f.x + dx * t, y + (n.y - y) * t + rnd() * .02, f.z + dz * t], [-slope, turn + (rnd() - .5) * .04, 0], new THREE.Color(t2 * .8, t2 * .66, t2 * .62).getHex()); }
    ctx.solid.floor((f.x + n.x) / 2, (f.z + n.z) / 2, BW, len + .15, turn, y + .06, n.y + .06);
    for (const s of [-1, 1]) { const p = f.at(s * 1.42, 0), q = n.at(s * 1.42, 0); ctx.solid.box((p[0] + q[0]) / 2, (p[2] + q[2]) / 2, .14, len, turn, Math.min(y, n.y) - .3, Math.max(y, n.y) + 1.2); }
  });
}

function boat(b: Batch) {
  const planks = paintMat({ map: tanWood(), side: THREE.DoubleSide }), flat = paintMat(), L = 4.2, n = 14, m = 7;
  const half = (t: number) => .78 * Math.pow(Math.sin(Math.PI * (.14 + t * .86)), .7) + .02, sheer = (t: number) => .5 + .22 * Math.pow(Math.abs(t - .45) * 2, 2.4);
  const hull = (inner: number, tint: (j: number) => number) => { for (let j = 0; j < m; j++) { const P: number[] = [], U: number[] = []; for (let i = 0; i < n; i++) { const q = (i2: number, j2: number) => { const t = i2 / n, a = -1 + 2 * j2 / m; return [Math.sin(a * Math.PI / 2) * half(t) * inner, sheer(t) - Math.cos(a * Math.PI / 2) * (sheer(t) - .02 - .04) * inner - (1 - inner) * .1, (t - .5) * L * inner] as V3; }; const A = q(i, j), B = q(i + 1, j), C = q(i + 1, j + 1), D = q(i, j + 1); for (const [p, u, v] of [[A, j, i], [B, j, i + 1], [C, j + 1, i + 1], [A, j, i], [C, j + 1, i + 1], [D, j + 1, i]] as [V3, number, number][]) { P.push(...p); U.push(u * .2, v * .3); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.computeVertexNormals(); b.add(planks, g, [0, 0, 0], [0, 0, 0], tint(j)); } };
  hull(1, j => j === 0 || j === m - 1 ? 0x7fd0c4 : j % 2 ? 0xffffff : 0xd8c8c0); hull(.9, () => 0x8a7468);
  for (let i = 0; i < n; i++) for (const s of [-1, 1]) { const a = i / n, c = (i + 1) / n; b.beam(planks, [s * half(a) * .97, sheer(a), (a - .5) * L * .97], [s * half(c) * .97, sheer(c), (c - .5) * L * .97], .14, .09, 0xf4d9b8); }
  b.box(planks, .16, .26, .16, [0, sheer(0) - .02, -L / 2 + .02], [0, 0, 0], 0xf4d9b8, .04); b.box(planks, .12, .3, .14, [0, sheer(1) - .02, L / 2 - .08], [0, 0, 0], 0xf4d9b8, .04);
  b.box(planks, 1.5 * half(.34) * 1.2, .06, .28, [0, .34, -.7], [0, 0, 0], 0xffe6c8); b.box(planks, 1.5 * half(.66) * 1.2, .06, .28, [0, .34, .65], [0, 0, 0], 0xffe6c8);
  for (const s of [-1, 1]) { b.pole(planks, [s * .18, .42, -1.35], [s * .66, .5, .95], .032, .032, 0xe8c9a0, 6); b.box(planks, .16, .03, .55, [s * .71, .51, 1.16], [-.03, s * .2, 0], 0x7fd0c4); b.box(flat, .09, .12, .09, [s * half(.5) * .95, sheer(.5) + .07, 0], [0, 0, 0], 0x4a4248, .02); }
  b.box(flat, .42, .14, .5, [.06, .13, 1.2], [0, .3, 0], 0xc9493a, .06);
}

function landing(ctx: Ctx, b: Batch) {
  const deck = paintMat({ map: tanWood() }), dark = paintMat({ map: redWood() }), flat = paintMat(), rnd = ctx.random(8);
  const A: [number, number] = [155.5, -69.5], B: [number, number] = [158.6, -92], dx = B[0] - A[0], dz = B[1] - A[1], len = Math.hypot(dx, dz), turn = Math.atan2(dx, dz), Y = 3.05, at = (s: number, along: number, y: number): V3 => [A[0] + dx / len * along + dz / len * s, y, A[1] + dz / len * along - dx / len * s];
  const boards = Math.round(len / .42); for (let i = 0; i < boards; i++) { const k = .84 + rnd() * .32, p = at((rnd() - .5) * .1, (i + .5) * len / boards, Math.max(Y, ctx.height(...[at(0, (i + .5) * len / boards, 0)[0], at(0, (i + .5) * len / boards, 0)[2]] as [number, number]) + .05) - .05 + rnd() * .025); b.box(deck, 2.9 + rnd() * .25, .11, len / boards - .05, p, [0, turn + (rnd() - .5) * .05, (rnd() - .5) * .02], new THREE.Color(k, k * .96, k * .9).getHex(), .03); }
  for (const s of [-1, 1]) { b.beam(dark, at(s * 1.25, 0, Y - .2), at(s * 1.25, len, Y - .2), .22, .22); for (let q = 3; q <= len; q += 4.6) { const tall = q > len - 3 ? 1.15 : .55; b.pole(dark, at(s * 1.52, q, -1.5), at(s * 1.52, q, Y + tall), .17, .14, 0xffffff, 9); b.pole(flat, at(s * 1.52, q, Y + tall - .2), at(s * 1.52, q, Y + tall - .06), .165, .165, 0x2fa59a, 9); b.pole(flat, at(s * 1.52, q, Y + tall), at(s * 1.52, q, Y + tall + .09), .1, .05, 0xf2cf4a, 8); ctx.solid.circle(...[at(s * 1.52, q, 0)[0], at(s * 1.52, q, 0)[2]] as [number, number], .18, Y - 1, Y + 1.4); } }
  for (let q = 3; q <= len; q += 4.6) b.beam(dark, at(-1.5, q, Y - .34), at(1.5, q, Y - .34), .18, .2);
  ctx.solid.floor((A[0] + B[0]) / 2, (A[1] + B[1]) / 2, 2.9, len, turn, Y + .03);
  const posts = [3, 7.6, 12.2, 16.8, len - .2], rope = (a: V3, c: V3, sag: number) => b.rope(flat, a, c, sag, .035, 0xc9ac78, 8);
  for (const s of [-1, 1]) { b.pole(dark, at(s * 1.52, len - .2, -1.5), at(s * 1.52, len - .2, Y + .62), .15, .12, 0xffffff, 9); for (let i = 0; i + 1 < posts.length; i++) rope(at(s * 1.52, posts[i], Y + (posts[i] > len - 3 ? .7 : .48)), at(s * 1.52, posts[i + 1], Y + .48), .1); const m = at(s * 1.5, len / 2 + 2, 0); ctx.solid.box(m[0], m[2], .16, len - 4, turn, Y - .8, Y + 1.5); }
  rope(at(-1.52, len - .2, Y + .5), at(1.52, len - .2, Y + .5), .12); { const m = at(0, len + .05, 0); ctx.solid.box(m[0], m[2], 3.2, .2, turn, Y - .8, Y + 1.5); }
  for (let i = 0; i < 4; i++) b.add(flat, new THREE.TorusGeometry(.26 - i * .012, .045, 5, 14), at(-.85, len - 2.2, Y + .06 + i * .07), [Math.PI / 2, 0, 0], i % 2 ? 0xc9ac78 : 0xb8975f);
  b.pole(deck, at(.85, len - 1.4, Y), at(.85, len - 1.4, Y + .36), .24, .31, 0xe2b878, 10); b.add(flat, new THREE.TorusGeometry(.3, .035, 5, 14), at(.85, len - 1.4, Y + .36), [Math.PI / 2, 0, 0], 0x8a5a34); b.add(flat, new THREE.SphereGeometry(.26, 10, 6, 0, 7, 0, 1.4), at(.85, len - 1.4, Y + .24), [0, 0, 0], 0xc9493a, [1, .8, 1]);
  b.pole(flat, at(.95, len - 3.4, Y), at(.95, len - 3.4, Y + .42), .17, .17, 0x6c8f9a, 10); for (let i = 0; i < 9; i++) { const a = i * 2.4; b.add(flat, new THREE.SphereGeometry(.09, 6, 4), at(.95 + Math.cos(a) * .13, len - 3.4 + Math.sin(a) * .13, Y + .46 + rnd() * .14), [rnd(), a, rnd()], i % 4 ? 0x5f9a3a : 0x7fbf4a, [1, .55, 1.5]); }
  const px = 148.9, pz = -70.3, g = ctx.height(px, pz), top = 5.62;
  b.box(dark, .26, top - g + .4, .26, [px, (top + g - .4) / 2, pz], [0, .5, .02], 0xa88074, .04); b.box(flat, .3, .15, .3, [px, top + .07, pz], [0, .5, .02], 0x1f9a92, .03); b.box(flat, .27, .07, .27, [px, top + .18, pz], [0, .5, .02], 0xf2cf4a, .025); b.box(flat, .29, .04, .29, [px, top - .1, pz], [0, .5, .02], 0xf2e6c8, .012);
  ctx.solid.circle(px, pz, .25, g - 1, g + 3);
}

function way(ctx: Ctx, b: Batch, stoneMat: THREE.Material) {
  const P: [number, number][] = [[103, -176.5], [111, -181.5], [121, -185.6], [132, -188], [141, -188.3], [146.6, -188.8], [149.3, -191.5], [150, -195], [150, -200.4]], rnd = ctx.random(12), flatG = (r: number, seed: number) => { const g = new THREE.CylinderGeometry(r, r * 1.12, .9, 9, 1).toNonIndexed(), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), q = Math.hypot(x, z) > .1 ? 1 + (noise(Math.atan2(z, x) * 2.2 + seed, seed) - .5) * .42 : 1; p.setXYZ(i, x * q, p.getY(i), z * q); } g.computeVertexNormals(); const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, p.getX(i) / 3, (p.getZ(i) + p.getY(i)) / 3); return g; };
  let left = 0;
  for (let k = 0; k + 1 < P.length; k++) {
    const [ax, az] = P[k], [bx, bz] = P[k + 1], dx = bx - ax, dz = bz - az, len = Math.hypot(dx, dz);
    for (let q = left; q < len; q += 1.35) { const x = ax + dx * q / len + (rnd() - .5) * .35, z = az + dz * q / len + (rnd() - .5) * .35, inSlot = z < -188 && x > 145.5 && x < 154.5, y = inSlot ? 3 : Math.max(3, ctx.height(x, z) + .1), r = .86 + rnd() * .3; b.add(stoneMat, flatG(r, k * 7 + q), [x, y - .45 + rnd() * .02 - .01, z], [0, rnd() * 6, 0], new THREE.Color(.27, .235, .215).multiplyScalar(.8 + rnd() * .5).getHex()); left = q + 1.35 - len; }
    ctx.solid.floor((ax + bx) / 2, (az + bz) / 2, 2.4, len + 1.6, Math.atan2(dx, dz), 3.02);
    ctx.marks.box((ax + bx) / 2, (az + bz) / 2, 2.6, len + 1, Math.atan2(dx, dz), 'gravel');
  }
}

function pool(ctx: Ctx) {
  const g = new THREE.PlaneGeometry(30, 22, 1, 1).rotateX(-Math.PI / 2).translate(150, WATER + .04, -191);
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: true, uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {}]),
    vertexShader: `varying vec3 vW; \n${THREE.ShaderChunk.fog_pars_vertex}\n void main(){ vW = position; vec4 mvPosition = modelViewMatrix * vec4( position, 1. ); gl_Position = projectionMatrix * mvPosition; \n${THREE.ShaderChunk.fog_vertex}\n }`,
    fragmentShader: `uniform float uTime; varying vec3 vW; \n${THREE.ShaderChunk.fog_pars_fragment}\n
      float h( vec2 p ){ return fract( sin( dot( p, vec2( 41.3, 289.1 ) ) ) * 4375.5 ); }
      float n( vec2 p ){ vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3. - 2. * f ); return mix( mix( h( i ), h( i + vec2( 1, 0 ) ), f.x ), mix( h( i + vec2( 0, 1 ) ), h( i + 1. ), f.x ), f.y ); }
      void main(){ vec2 q = vW.xz - vec2( 150., -195. ); float d = length( q * vec2( .85, 1.15 ) ); float a = n( vW.xz * 1.1 + vec2( uTime * .9, uTime * .4 ) ), b = n( vW.xz * 2.6 - vec2( uTime * .5, -uTime * 1.3 ) );
        float ring = .5 + .5 * sin( d * 2.1 - uTime * 3.2 + a * 3. ); float foam = smoothstep( .42, .9, 1.15 - d / 9. + ( a * .6 + b * .4 - .5 ) * .9 + ring * .16 );
        float slot = step( abs( vW.x - 150. ), 4.7 ) * step( vW.z, -187.2 );
        vec3 water = mix( vec3( .16, .37, .45 ), vec3( .34, .58, .62 ), a * b * 1.6 ); vec3 col = mix( water, vec3( .9, .96, .96 ), foam );
        float al = max( slot * .97, foam * .9 ); if ( al < .02 ) discard; gl_FragColor = vec4( col, al ); \n${THREE.ShaderChunk.fog_fragment}\n }` });
  m.uniforms.uTime = ctx.uTime; const o = new THREE.Mesh(g, m); o.renderOrder = 2.5; o.name = 'foam'; return o;
}

function part(fall: THREE.Object3D) {
  fall.traverse(o => { const m = (o as THREE.Mesh).material as THREE.ShaderMaterial; if (o.name !== 'waterfall' || !m?.fragmentShader) return;
    m.fragmentShader = m.fragmentShader.replace('mix( .72, .98, k ) );', 'mix( .72, .98, k ) * ( 1. - .9 * smoothstep( .55, .72, vU.y ) * ( 1. - smoothstep( .1, .16, abs( vU.x - .5 + sin( vU.y * 37. - uTime * 2.3 ) * .012 + sin( vU.y * 13. ) * .014 ) * ( 1.6 - vU.y * .7 ) ) ) ) );'); m.needsUpdate = true; });
}

function glow() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const q = c.getContext('2d')!, r = q.createRadialGradient(64, 76, 2, 64, 70, 62); r.addColorStop(0, 'rgba(255,214,140,1)'); r.addColorStop(.45, 'rgba(255,176,96,.55)'); r.addColorStop(1, 'rgba(255,160,90,0)'); q.fillStyle = r; q.fillRect(0, 0, 128, 128);
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace;
  const o = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 4.9), new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: .8 })); o.position.set(150, 5.3, -200.7); o.renderOrder = 1; o.name = 'door light'; return o;
}

function shade(ctx: Ctx) {
  const g = new THREE.PlaneGeometry(132, 34, 66, 1).rotateX(-Math.PI / 2).translate(152, WATER + .03, -176);
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: true, uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {}]),
    vertexShader: `varying vec3 vW; \n${THREE.ShaderChunk.fog_pars_vertex}\n void main(){ vW = position; vec4 mvPosition = modelViewMatrix * vec4( position, 1. ); gl_Position = projectionMatrix * mvPosition; \n${THREE.ShaderChunk.fog_vertex}\n }`,
    fragmentShader: `uniform float uTime; varying vec3 vW; \n${THREE.ShaderChunk.fog_pars_fragment}\n
      void main(){ float x = vW.x - 152., edge = -188. + pow( abs( x ) / 66., 2. ) * 22.; float far = clamp( ( vW.z - edge ) / 17., 0., 1. );
        float wave = .5 + .5 * sin( vW.z * 2.3 + sin( vW.x * .33 + uTime * .7 ) * 2.4 + uTime * 1.3 ); float streak = .5 + .5 * sin( vW.x * .9 + sin( vW.x * .27 ) * 3. + sin( vW.z * .6 + uTime ) );
        float al = ( 1. - far ) * ( .34 + .2 * streak + .16 * wave ) * smoothstep( 66., 50., abs( x ) ) * smoothstep( 4., 9., abs( x + 2. ) );
        gl_FragColor = vec4( mix( vec3( .12, .2, .22 ), vec3( .24, .2, .18 ), streak * .7 ), al ); \n${THREE.ShaderChunk.fog_fragment}\n }` });
  m.uniforms.uTime = ctx.uTime; const o = new THREE.Mesh(g, m); o.renderOrder = 2.3; o.name = 'cliff mirror'; return o;
}

function streams(ctx: Ctx, list: [top: V3, foot: V3, w: number][]) {
  const P: number[] = [], U: number[] = [], I: number[] = [], nx = 4, ny = 18;
  list.forEach(([a, b, w], k) => { const o = P.length / 3; for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const t = j / ny, u = i / nx - .5, q = 1 - (1 - t) * (1 - t); P.push(a[0] + (b[0] - a[0]) * t + u * w * (.55 + t * .7) + Math.sin(t * 7 + k * 2) * .18, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * q + (.25 - u * u) * .6); U.push(i / nx + k * 2, t); if (i < nx && j < ny) { const c = o + j * (nx + 1) + i; I.push(c, c + nx + 1, c + 1, c + 1, c + nx + 1, c + nx + 2); } } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I);
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: true, uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {}]),
    vertexShader: `varying vec2 vU; \n${THREE.ShaderChunk.fog_pars_vertex}\n void main(){ vU = uv; vec4 mvPosition = modelViewMatrix * vec4( position, 1. ); gl_Position = projectionMatrix * mvPosition; \n${THREE.ShaderChunk.fog_vertex}\n }`,
    fragmentShader: `uniform float uTime; varying vec2 vU; \n${THREE.ShaderChunk.fog_pars_fragment}\n
      float h( vec2 p ){ return fract( sin( dot( p, vec2( 41.3, 289.1 ) ) ) * 4375.5 ); }
      float n( vec2 p ){ vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3. - 2. * f ); return mix( mix( h( i ), h( i + vec2( 1, 0 ) ), f.x ), mix( h( i + vec2( 0, 1 ) ), h( i + 1. ), f.x ), f.y ); }
      void main(){ float s = n( vec2( vU.x * 9., vU.y * 7. - uTime * 3.4 ) ) * .6 + n( vec2( vU.x * 21., vU.y * 16. - uTime * 6. ) ) * .4; float e = 1. - abs( fract( vU.x ) * 2. - 1. ); if ( vU.x - floor( vU.x ) > .999 ) e = 0.;
        float al = smoothstep( .0, .45, e + s - .55 ) * ( .45 + .55 * smoothstep( .3, .7, s ) ) * smoothstep( 0., .08, vU.y ); gl_FragColor = vec4( mix( vec3( .62, .8, .84 ), vec3( 1. ), smoothstep( .45, .75, s ) ), al ); \n${THREE.ShaderChunk.fog_fragment}\n }` });
  m.uniforms.uTime = ctx.uTime; const o = new THREE.Mesh(g, m); o.renderOrder = 3.5; o.name = 'streams'; return o;
}

function mist(ctx: Ctx) {
  const rnd = ctx.random(19), at: number[] = [], move: number[] = [], look: number[] = [];
  const cloud = (n: number, c: V3, spread: V3, drift: V3, size: number, grow: number, alpha: number, speed: number) => { for (let i = 0; i < n; i++) { at.push(c[0] + (rnd() - .5) * spread[0], c[1] + (rnd() - .5) * spread[1], c[2] + (rnd() - .5) * spread[2]); move.push(drift[0] * (rnd() - .5) * 2, drift[1] * (.5 + rnd()), drift[2] * (.4 + rnd()), rnd()); look.push(size * (.7 + rnd() * .6), grow, alpha, speed * (.7 + rnd() * .6)); } };
  cloud(30, [150, 3.4, -192.5], [13, 2.5, 3], [5.5, 6, 4], 5.4, 2.8, .46, .17);
  cloud(14, [150, 2.6, -189.8], [22, .8, 4], [3, 1.6, 3], 5.5, 2, .34, .08);
  cloud(8, [150, 8, -196], [13, 6, 2], [3, 3, 2], 4.5, 2, .2, .09);
  cloud(16, [150, 18.6, -197.2], [9, 1, 1.5], [4, 4.2, 2.5], 4, 2.4, .5, .2);
  cloud(5, [150, 46.8, -203.5], [4, 1, 1], [2, 1.2, 1.5], 1.8, 2, .3, .16);
  cloud(7, [150, 30, -201], [5, 14, 1], [2.4, -3, 2], 3, 1.6, .2, .12);
  cloud(26, [150, 9, -193.5], [13, 12, 3], [1.6, 2.4, 3], .28, .4, .9, .5);
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-.5, -.5, 0, .5, -.5, 0, .5, .5, 0, -.5, -.5, 0, .5, .5, 0, -.5, .5, 0], 3)); g.setAttribute('aAt', new THREE.InstancedBufferAttribute(new Float32Array(at), 3)); g.setAttribute('aMove', new THREE.InstancedBufferAttribute(new Float32Array(move), 4)); g.setAttribute('aLook', new THREE.InstancedBufferAttribute(new Float32Array(look), 4)); g.instanceCount = at.length / 3;
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: true, uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {}]),
    vertexShader: `attribute vec3 aAt; attribute vec4 aMove, aLook; uniform float uTime; varying vec2 vU; varying float vA; \n${THREE.ShaderChunk.fog_pars_vertex}\n
      void main(){ float k = fract( aMove.w + uTime * aLook.w ); vec3 p = aAt + aMove.xyz * k; vec4 mvPosition = viewMatrix * vec4( p, 1. ); mvPosition.xy += position.xy * aLook.x * ( .4 + aLook.y * k ); vU = position.xy * 2.; vA = aLook.z * sin( 3.14159 * k ) * smoothstep( 3., 22., -mvPosition.z ) * ( aLook.x < 1. ? 1. : .45 + .55 * smoothstep( 20., 60., -mvPosition.z ) ); gl_Position = projectionMatrix * mvPosition; \n${THREE.ShaderChunk.fog_vertex}\n }`,
    fragmentShader: `varying vec2 vU; varying float vA; \n${THREE.ShaderChunk.fog_pars_fragment}\n void main(){ float d = 1. - dot( vU, vU ); if ( d <= 0. ) discard; gl_FragColor = vec4( .95, .98, 1., d * d * vA ); \n${THREE.ShaderChunk.fog_fragment}\n }` });
  m.uniforms.uTime = ctx.uTime; const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 4; o.name = 'spray'; return o;
}

const eye = (x: number, z: number, y: number): V3 => [x, y, z];
const place: PlaceModule = {
  views: {
    main: { pos: [146, 6.1, -62], look: [158, 26.3, -198], fov: 28.6, mood: 'soft' },
    shore: { pos: eye(152.5, -73, 4.6), look: [146, 14, -190], fov: 56 },
    bridge: { pos: eye(127, bridgeZ(127) + .2, bridgeY(127) + 1.25), look: [160, 12, -186], fov: 60 },
    middle: { pos: eye(146, bridgeZ(146) + .5, 9.8), look: [152, 16, -199], fov: 62 },
    door: { pos: eye(141.6, -186.2, 4.45), look: [152, 8.6, -198], fov: 66 },
    east: { pos: eye(207, -141, 5.6), look: [140, 16, -188], fov: 56 },
    west: { pos: eye(91, -164, 4.6), look: [170, 14, -180], fov: 56 },
  },
  build(ctx) {
    const grey = rockMat('grey'), red = rockMat('red'), soft = coverMat(), snow = snowMat(), rnd = ctx.random(5), { plants, quality } = ctx;
    const cliffs = new Batch(ctx.scene, 'waterfall cliffs'), far = new Batch(ctx.scene, 'waterfall bridge'), near = new Batch(ctx.scene, 'waterfall shore');
    const tone = (r: number, g: number, b: number, k: number) => new THREE.Color(r * k, g * k, b * k).getHex(THREE.LinearSRGBColorSpace);
    let seed = 1, wide = 1.16;
    const piece = quality ? undefined : 2.8;
    const block = (q: Row, extra: Partial<Crag>, stops = true) => {
      const [x, z, w, d, top, turn = 0, lean = 0] = q, o: Crag = { x, z, w: w * (stops ? wide : 1), d, top, turn, seed: seed++, lean: [lean, 1], ...extra };
      if (!quality) { o.facet = (o.facet ?? 6) * 1.8; o.grooves = 0; }
      const k = crag(o);
      if (stops) { ctx.solid.box(x - Math.sin(turn) * d * .52, z - Math.cos(turn) * d * .52, w * .92, d * .96, turn, -9, top); ctx.marks.box(k.cx, k.cz, w + 1, d + 2, turn); }
      return k;
    };
    const firs = (k: Block, n: number, s0: number, s1: number, back = .1, a = .08, b = .92) => { for (let i = 0; i < n; i++) { const p = k.lip(a + (i + rnd() * .8) / n * (b - a), back + rnd() * .25); plants.fir(p[0], p[2], { y: p[1] - .35, s: s0 + rnd() * (s1 - s0), kind: rnd() < .2 ? 2 : 0 }); } };
    const onLedge = (k: Block, li: number, t: number, n: number, s: number) => {
      const p = k.shelf(Math.min(li, k.shelves - 1), t); cliffs.add(soft, new THREE.SphereGeometry(1, 7, 3, 0, 7, 0, 1.6), [p[0], p[1] - .25, p[2]], [0, k.o.turn ?? 0, 0], rnd() < .5 ? 0x6f8a3c : 0x80994a, [1.4 + rnd() * 1.6, .55, .9]);
      for (let i = 0; i < n; i++) plants.fir(p[0] + k.R[0] * (i - n / 2) * 1.2, p[2] + k.R[1] * (i - n / 2) * 1.2, { y: p[1] - .4, s: s * (.7 + rnd() * .6), kind: rnd() < .2 ? 2 : 0 });
    };
    const stain = { y: 22, tint: [1.08, .74, .58] as [number, number, number] };
    const shades: [number, number, number][] = [[1.02, 1., 1.1], [.92, .9, 1.], [1.12, 1.1, 1.2], [.97, .95, 1.06]];
    FRONT.forEach((q, i) => {
      const k = block(q, { ledges: LEDGES, step: 1.15, tint: shades[i % 4], stain, facet: 8.5, rough: 1.15, chamfer: 1.8, rise: 4 + rnd() * 3, taper: .06 + rnd() * .1, y0: -3 });
      cliffs.add(grey, k.g);
      if (i % 3 !== 1) { cliffs.add(soft, grassCap(k, { seed, hang: .7, grow: .1, thick: .2, piece, colour: 0x74884a, edge: 0x596c3c })); firs(k, Math.abs(q[0] - 150) < 55 ? 5 + Math.floor(rnd() * 3) : 3, 3.2, 5.2, .05); }
      if (i % 2 === 0 && k.shelves > 1) onLedge(k, 1 + Math.floor(rnd() * 2), .2 + rnd() * .6, 1 + Math.floor(rnd() * 3), 2.6);
    });
    BACK.forEach((q, i) => {
      const k = block(q, { ledges: LEDGES, step: 1.1, tint: shades[(i + 2) % 4], stain, facet: 9, rough: 1.3, chamfer: 1.6, crown: 'flat', rise: .5, taper: .08 + rnd() * .1, y0: -3 });
      cliffs.add(grey, k.g); cliffs.add(snow, snowCrag(k, { piece: piece && 4.6, seed: seed * 1.7, rise: 6 + rnd() * 4, hang: 1.5 + rnd() * 1.4 }));
      if (i % 3 === 0 && k.shelves > 3) onLedge(k, 3, .25 + rnd() * .5, 2, 2.8);
    });
    FILL.forEach((q, i) => cliffs.add(grey, block(q, { ledges: LEDGES, step: .9, tint: shades[(i + 1) % 4], stain, facet: 9, rough: 1.1, crown: 'round', rise: 4, y0: -3 }, false).g));
    FAR.forEach(q => { const k = block(q, { ledges: [38, 47], step: 1.6, tint: [.95, .99, 1.1], facet: 9, rough: 1.8, y0: 22, crown: 'flat', rise: .5, taper: .14 }, false); cliffs.add(grey, k.g); cliffs.add(snow, snowCrag(k, { piece: piece && 5.5, seed: seed * 1.3, rise: 8 + rnd() * 5, hang: 4.5 })); });

    for (const [x, z, w, top, lean] of [[141.6, -198.8, 8.6, 56.5, .8], [158.7, -199.2, 9, 55, -.6]]) {
      const k = block([x, z, w, 11, top, 0, lean], { ledges: LEDGES, step: .55, y0: 14, facet: 4, rough: .7, chamfer: 1.3, rise: 3, taper: .14, tint: [1.02, 1.01, 1] }, false);
      cliffs.add(grey, k.g); cliffs.add(snow, snowCrag(k, { seed: seed * 2.1, rise: 2, hang: 1 }));
      const low = block([x + (x < 150 ? -4.4 : 4.4), z + 1.2, 6.5, 8, top - 17, 0, -lean], { ledges: LEDGES, step: .6, y0: 14, facet: 3, rough: .6, rise: 2.5, taper: .18, tint: [.93, .93, .95] }, false);
      cliffs.add(grey, low.g); cliffs.add(soft, grassCap(low, { seed, piece, hang: .7, grow: .15, colour: 0x74884a, edge: 0x596c3c })); firs(low, 2, 2.2, 3.4);
    }

    wide = 1.34;
    const reds: [number, number, number][] = [[1.1, .86, .74], [1.18, .94, .8], [.99, .78, .69], [1.12, .82, .71]];
    const terrace = (q: Row, i: number, low: boolean) => {
      const k = block(q, { ledges: RED_LEDGES, step: .7, tint: reds[i % 4], facet: 2.4, rough: 1.5, chamfer: 1.3, grooves: 3, crown: 'flat', rise: .6, taper: .03 + rnd() * .05, lean: [(rnd() - .5) * .8, .5], y0: -3 });
      cliffs.add(red, k.g); cliffs.add(soft, grassCap(k, { seed, hang: .8, grow: .5, thick: .3, piece }));
      if (quality || i % 2) { if (rnd() < (low ? .5 : .85)) firs(k, 1 + Math.floor(rnd() * (low ? 2 : 3)), low ? 2.2 : 3, low ? 3.6 : 5.4, .12); }
      if (rnd() < .5) { const p = k.lip(rnd(), .02); plants.bush(p[0], p[2], { y: p[1], s: .7 + rnd() * .8, kind: rnd() < .45 ? 1 : 0 }); }
      if (!low && rnd() < .45 && k.shelves) onLedge(k, Math.floor(rnd() * 2), .25 + rnd() * .5, 1, 2.4);
    };
    RED.forEach((q, i) => terrace(q, i, false)); STEPS.forEach((q, i) => terrace(q, i + 1, true)); BANK.forEach((q, i) => terrace(q, i + 2, true));
    wide = .98;
    for (const q of [[141.4, -190.6, 9.6, 16, 19.5], [158.9, -190.6, 9.6, 16, 22]] as Row[]) terrace(q, 0, false);

    wide = 1;
    cliffs.add(grey, block([150, -207, 17, 8, 47, 0], { ledges: LEDGES, step: .5, y0: 12, facet: 5.5, rough: .25, crown: 'flat', rise: .5, taper: 0, lean: [0, 0], tint: [.8, .82, .9] }, false).g);
    for (const s of [-1, 1]) { const k = block([150 + s * 4.9, -204.6, 3.8, 5, 50.6 - s * .5, 0], { y0: 43, facet: 3, rough: .4, rise: 1.4, lean: [-s * .4, 0], tint: [.96, .96, .98] }, false); cliffs.add(grey, k.g); }
    cliffs.add(red, slab([143.5, 14.6, -207], [156.5, 17.6, -198.6], 1.1, 14, tone(.9, .86, .86, 1)));
    cliffs.add(red, slab([145.4, 8.3, -202], [154.6, 15.4, -200.4], .9, 21, tone(.74, .7, .72, 1), p => { p.y = Math.max(p.y, 7.75); p.z = Math.min(p.z, -199.9); }));
    for (const s of [-1, 1]) cliffs.add(red, slab(s < 0 ? [144.8, .5, -201.6] : [152.5, .5, -201.6], s < 0 ? [147.45, 9, -199.3] : [155.2, 9, -199.3], .75, 30 + s, tone(.9, .84, .82, 1), p => { p.x = s < 0 ? Math.min(p.x, 147.55) : Math.max(p.x, 152.45); }));
    cliffs.add(red, slab([146.8, 7.75, -201.4], [153.2, 9.6, -199.1], .6, 40, tone(1.04, .98, .94, 1), p => { if (p.x > 147.4 && p.x < 152.6) p.y = Math.max(p.y, 7.62); }));
    cliffs.add(red, slab([145, -1.5, -201], [155, 1.2, -186.6], .5, 44, tone(.7, .66, .66, 1)));
    cliffs.add(red, slab([145.2, .8, -201], [147.45, 2.85, -200], .2, 45, 0xbbaaaa)); cliffs.add(red, slab([152.55, .8, -201], [154.8, 2.85, -200], .2, 46, 0xbbaaaa));
    for (const [x, fz, w, top] of [[143.6, -191.2, 3, 4.4], [154.8, -189.4, 4, 5.2], [156.8, -187.6, 2.4, 3.4], [140.6, -190.4, 2.2, 3.4], [154, -193.6, 2.2, 3.7], [145.9, -194, 1.8, 3.6], [163.5, -188, 3, 3.3], [136, -189.8, 2.6, 4]])
      cliffs.add(soft, boulder(x, .4, fz - w * .42, w, top - .4, seed++, [.2, .185, .18], (rnd() - .5) * .7).g);
    ctx.marks.hole(150, -193.6, 9.4, 12.8); ctx.marks.box(150, -194, 11, 15);
    ctx.solid.floorFn({ x0: 145.4, z0: -201.6, x1: 154.6, z1: -189.5 }, () => 3, true);
    ctx.solid.box(146.4, -196, 2, 9, 0, -9, 12); ctx.solid.box(153.6, -196, 2, 9, 0, -9, 12);
    ctx.solid.box(146.4, -201, 2.4, 2, 0, -9, 12); ctx.solid.box(153.6, -201, 2.4, 2, 0, -9, 12);

    let spray!: THREE.Mesh;
    const round = (a: number, q: number): [number, number] => [LAKE.x + Math.cos(a) * LAKE.rx * q, LAKE.z + Math.sin(a) * LAKE.rz * q], low = (a: number, q: number, y: number) => ctx.height(...round(a, q)) < y;
    const shore = (a: number) => { let q = .8; while (q < 1.7 && low(a, q, WATER + .2)) q += .01; return q; };
    const ring: [number, number][] = []; for (let i = 0; i < 120; i++) { const a = i / 120 * 6.2832; ring.push(round(a, shore(a) + .05)); }
    const lake = ctx.water.surface(ring, WATER, 'lake') as THREE.Mesh, lu = (lake.material as THREE.ShaderMaterial).uniforms; lu?.uDeep?.value.set(0x40606a); lu?.uThin?.value.set(0x739592);
    { const wm = lake.material as THREE.ShaderMaterial; wm.fragmentShader = wm.fragmentShader.replaceAll(') * 0.39', ') * 0.22').replace('band * .055', 'band * .03'); }
    const thin = (o: THREE.Object3D, keep: number) => { o.children.filter(c => (c as THREE.Sprite).isSprite).slice(keep).forEach(c => o.remove(c)); };
    thin(ctx.water.fall([150, 47.6, -206.2], [150, 17.4, -199.2], 6.2), 3);
    const curtain = ctx.water.fall([150, 18.1, -198.9], [150, 1.6, -195], 9); thin(curtain, 3); part(curtain);
    ctx.scene.add(pool(ctx)); ctx.scene.add(shade(ctx)); ctx.scene.add(glow());
    ctx.scene.add(streams(ctx, [
      [[146.9, 47.2, -205.6], [145.7, 17.6, -198.1], 1.1], [[153.1, 47, -205.6], [154.3, 17.8, -198.1], .9], [[148.2, 39, -203.2], [146.9, 17.8, -197.9], .7], [[152.2, 33, -202], [153.4, 18, -197.8], .6],
      [[146.6, 17.8, -197.6], [144.9, 1.8, -193], 1.8], [[153.6, 17.9, -197.4], [155.2, 1.8, -192.6], 1.6], [[147.8, 12.5, -195.6], [146.8, 1.8, -192.4], 1.1],
    ])); ctx.scene.add(spray = mist(ctx));

    const wade = (a: number) => { let q = shore(a); while (q > .5 && !low(a, q, WATER - .55)) q -= .005; return round(a, q); };
    for (let i = 0, p = wade(0); i < 360; i++) { const n = wade((i + 1) / 360 * 6.2832), many = Math.max(1, Math.ceil(Math.hypot(n[0] - p[0], n[1] - p[1]) / .9)); for (let k = 0; k < many; k++) ctx.solid.circle(p[0] + (n[0] - p[0]) * k / many, p[1] + (n[1] - p[1]) * k / many, .85, -9, WATER + .75); p = n; }

    bridge(ctx, far);
    way(ctx, near, soft);
    landing(ctx, near);
    const rowing = new THREE.Group(); rowing.position.set(161.3, WATER - .12, -86.5); rowing.rotation.y = .28; ctx.scene.add(rowing); const hull = new Batch(rowing, 'rowing boat'); boat(hull); hull.finish();
    near.rope(soft, [160.9, 2.6, -88.4], [159.3, 3.5, -89.3], .3, .035, 0xc9ac78, 12);

    for (let i = 0; i < 150; i++) {
      const a = i / 150 * 6.2832 + rnd() * .03; if (Math.abs(a - 4.712) < .7) continue;
      let q = .8; while (q < 1.3 && ctx.height(LAKE.x + Math.cos(a) * LAKE.rx * q, LAKE.z + Math.sin(a) * LAKE.rz * q) < WATER + .05) q += .01;
      const at = (dq: number): [number, number] => [LAKE.x + Math.cos(a) * LAKE.rx * (q + dq), LAKE.z + Math.sin(a) * LAKE.rz * (q + dq)];
      const [x, z] = at((rnd() - .6) * .025); if (z > -76 && x > 141 && x < 164) continue;
      if (x > BX0 - 8 && x < BX1 + 8 && Math.abs(z - bridgeZ(Math.min(BX1, Math.max(BX0, x)))) < 7) continue;
      if (i % 2) plants.rock(x, z, { s: .3 + rnd() * rnd() * 1.6, y: ctx.height(x, z) - .1, kind: rnd() < .2 ? 2 : 0 });
      else if (i % 6 === 0) { const p = at(.004); plants.fern(p[0], p[1], { kind: 1, s: .8 + rnd() * .7 }); }
      else if (i % 6 === 2) { const p = at(.05 + rnd() * .05); plants.flowers(p[0], p[1], { s: .9 + rnd(), kind: rnd() < .5 ? 1 : rnd() < .5 ? 0 : 3 }); }
      else { const p = at(.03 + rnd() * .06); plants.bush(p[0], p[1], { s: .6 + rnd() * .9 }); }
    }
    for (const [x, z, s, kind] of [[141.8, -75, 6.2, 0], [144.3, -76, 6.8, 0], [139, -73.5, 7.6, 2], [143.2, -73.4, 3.4, 0], [136.5, -76, 8, 0], [132, -79, 8.5, 0], [134.5, -70, 9.5, 0], [127, -73, 7, 1], [123, -80, 9, 0], [170, -68, 8, 0], [178, -71, 10, 2]] as number[][]) plants.fir(x, z, { s, kind });
    for (const [x, z, s] of [[88, -176, 9], [83, -168, 11], [90, -183, 8], [78, -186, 10], [70, -180, 12], [94, -187, 6.5], [212, -150, 8], [219, -138, 10], [215, -128, 7], [226, -122, 9], [206, -163, 6]]) plants.fir(x, z, { s, kind: rnd() < .3 ? 2 : 0 });

    cliffs.finish(false); far.finish(); near.finish();
    return {
      near: [near.group, rowing, spray],
      update(t) { rowing.position.y = WATER - .12 + Math.sin(t * 1.3) * .045; rowing.rotation.z = Math.sin(t * .9) * .035; rowing.rotation.x = Math.sin(t * 1.1 + 1) * .018; },
    };
  },
};
export default place;
