import * as THREE from 'three';
import type { Ctx, PlaceModule, V3 } from '../core/ctx';
import { PLACES } from '../core/map';
import { Batch, paintMat, shinyMat, softBox } from '../kit/build';
import { blotches, paint, sign, wood } from '../kit/paint';
import { noise, smooth, toLine } from '../core/terrain';

const S = PLACES.giants, TAU = Math.PI * 2;
const CAM: V3 = [270, 54.6, 71.6], PITCH = .14, BEAR = 232 * Math.PI / 180, FOV = 55;
const LOOK: V3 = [CAM[0] + Math.sin(BEAR) * 10, CAM[1] + Math.tan(PITCH) * 10, CAM[2] - Math.cos(BEAR) * 10];
function seen(px: number, py: number, d: number): V3 {
  const f = 304 / Math.tan(FOV * Math.PI / 360), x = (px - 540) / f, y = (304 - py) / f, c = Math.cos(PITCH), s = Math.sin(PITCH), fw = c - y * s, up = s + y * c, fx = Math.sin(BEAR), fz = -Math.cos(BEAR), k = d / Math.hypot(fw, x);
  return [CAM[0] + (fx * fw - fz * x) * k, CAM[1] + up * k, CAM[2] + (fz * fw + fx * x) * k];
}

const BIG = { x: 231, z: 101 }, HUB = 45, ARM = 26.5, FRONT = 3.7;
const OTHERS: [number, number, number, number][] = [[297, 132, .85, -.9], [303, 52, .9, -1.35], [292, -38, .84, -1.2], [272, -118, .78, -1.0], [214, -262, .8, -.45], [98, -296, .85, -.15], [28, -300, .72, .1], [-128, 262, .9, 2.1], [-236, 214, .8, 1.9]];

const paintTex = () => paint('giants paint', 512, 512, (g, w, h, rnd) => {
  g.fillStyle = '#f3eddd'; g.fillRect(0, 0, w, h); blotches(g, w, h, rnd, 44, 30, 120, .09, '150,136,112', '255,255,250');
  for (let i = 0; i < 70; i++) { const x = rnd() * w, y = rnd() * h, l = 30 + rnd() * 180, q = g.createLinearGradient(0, y, 0, y + l); q.addColorStop(0, `rgba(128,108,82,${.1 + rnd() * .2})`); q.addColorStop(1, 'rgba(128,108,82,0)'); g.fillStyle = q; const W = 2 + rnd() * 8; g.fillRect(x, y, W, l); g.fillRect(x, y - h, W, l); }
  for (let i = 0; i < 90; i++) { const x = rnd() * w, y = rnd() * h; g.fillStyle = rnd() < .6 ? `rgba(120,98,76,${.25 + rnd() * .3})` : 'rgba(255,255,250,.7)'; g.beginPath(); g.ellipse(x, y, 1 + rnd() * 5, 1 + rnd() * 3, rnd() * 3, 0, TAU); g.fill(); }
  for (let y = 0; y < h; y += 171) { g.fillStyle = 'rgba(110,100,86,.28)'; g.fillRect(0, y, w, 3); g.fillStyle = 'rgba(255,255,250,.55)'; g.fillRect(0, y + 3, w, 3); for (let x = 12; x < w; x += 46) { g.fillStyle = 'rgba(100,90,76,.3)'; g.beginPath(); g.arc(x, y + 11, 3, 0, TAU); g.fill(); } }
}, { metres: 8 });

const WHITE = new THREE.Color(0xfdf6e4), RED = new THREE.Color(0xc4432f), DARK = new THREE.Color(0x3d4658), SOFT = new THREE.Color(0xc9c4b6);
function loft(rings: { pts: V3[]; c: THREE.Color; v: number }[], around: number, cap = false) {
  const n = rings[0].pts.length, P: number[] = [], C: number[] = [], U: number[] = [], I: number[] = [];
  for (const r of rings) for (let i = 0; i <= n; i++) { P.push(...r.pts[i % n]); C.push(r.c.r, r.c.g, r.c.b); U.push(i / n * around, r.v); }
  for (let j = 0; j + 1 < rings.length; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i; I.push(a, a + 1, a + n + 1, a + 1, a + n + 2, a + n + 1); }
  if (cap) { const last = rings[rings.length - 1], o = P.length / 3, m = last.pts.reduce((s, p) => [s[0] + p[0] / n, s[1] + p[1] / n, s[2] + p[2] / n] as V3, [0, 0, 0] as V3); P.push(...m); C.push(last.c.r, last.c.g, last.c.b); U.push(0, last.v); const base = (rings.length - 1) * (n + 1); for (let i = 0; i < n; i++) I.push(base + i, base + i + 1, o); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); return g;
}
const circle = (r: number, y: number, n = 18): V3[] => Array.from({ length: n }, (_, i) => [Math.cos(-i / n * TAU) * r, y, Math.sin(-i / n * TAU) * r]);
function towerShape() {
  const r = (y: number) => 2.75 - 1.35 * Math.pow(Math.max(0, y) / HUB, .9);
  const rows: [number, THREE.Color, number?][] = [[-9, SOFT], [1.4, SOFT], [1.4, WHITE], [8, WHITE], [15, WHITE], [23, WHITE], [30, WHITE], [34.6, WHITE], [34.6, RED], [37.4, RED], [37.4, WHITE], [39.4, WHITE], [39.4, DARK], [40.5, DARK], [40.5, DARK, .18], [41, DARK, .18], [41, WHITE], [HUB - 1.6, WHITE]];
  return loft(rows.map(([y, c, more]) => ({ pts: circle(r(y) + (more || 0), y), c, v: y / 8 })), 2, true);
}
function houseShape() {
  const ring = (z: number, r: number, c: THREE.Color, sq = 1) => ({ pts: circle(r, 0, 16).map(([x, , y]) => [x, y * sq, z] as V3).reverse(), c, v: z / 8 });
  return loft([ring(-6.4, .01, DARK), ring(-6.35, .95, DARK), ring(-6.6, 1.0, RED), ring(-6.62, 1.55, RED), ring(-6.05, 1.62, RED), ring(-5.9, 1.56, WHITE), ring(-4.4, 1.95, WHITE), ring(-1.5, 2.12, WHITE), ring(1.2, 2.05, WHITE), ring(1.9, 1.85, WHITE), ring(1.9, 1.5, DARK), ring(2.55, 1.5, DARK), ring(2.55, 1.2, DARK)], 2);
}
function rotorShape() {
  const parts: THREE.BufferGeometry[] = [];
  const ring = (z: number, r: number, c: THREE.Color) => ({ pts: circle(r, 0, 16).map(([x, , y]) => [x, y, z] as V3).reverse(), c, v: z / 8 });
  parts.push(loft([ring(-1.2, 1.3, DARK), ring(-.95, 1.55, DARK), ring(-.95, 1.6, WHITE), ring(.5, 1.6, WHITE), ring(1.35, 1.25, WHITE), ring(1.95, .65, WHITE), ring(2.15, .02, WHITE)], 2));
  const secs: [number, number, number, number, THREE.Color][] = [[0, 1.5, 1.5, .5, WHITE], [.07, 1.5, 1.4, .5, WHITE], [.07, 1.8, 1.45, .5, DARK], [.1, 2.3, 1.2, .46, DARK], [.1, 2.3, 1.2, .46, WHITE], [.22, 3.5, .75, .34, WHITE], [.4, 2.9, .5, .22, WHITE], [.6, 2.25, .36, .13, WHITE], [.78, 1.7, .26, .08, WHITE], [.78, 1.7, .26, .08, RED], [.85, 1.47, .22, .06, RED], [.85, 1.47, .22, .06, WHITE], [.92, 1.2, .17, .04, WHITE], [.92, 1.2, .17, .04, RED], [.985, .8, .1, .02, RED], [1, .25, .04, .02, RED]];
  const blade = loft(secs.map(([t, c, th, tw, col]) => ({ pts: ([[-.32, 0], [-.18, .5], [.12, .48], [.68, .04], [.12, -.3], [-.2, -.42]] as const).map(([a, b]) => { const x = a * c, z = b * th; return [x * Math.cos(tw) - z * Math.sin(tw), 1 + t * (ARM - 1), x * Math.sin(tw) + z * Math.cos(tw)] as V3; }), c: col, v: t * ARM / 8 })), 1, true);
  for (let k = 0; k < 3; k++) parts.push(blade.clone().rotateZ(k * TAU / 3));
  const P: number[] = [], C: number[] = [], U: number[] = [], N: number[] = [];
  for (const g of parts) { const q = g.toNonIndexed(); P.push(...q.attributes.position.array); C.push(...q.attributes.color.array); U.push(...q.attributes.uv.array); N.push(...q.attributes.normal.array); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); return g;
}

const M = new THREE.Matrix4(), N = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), Y = new THREE.Vector3(0, 1, 0);
function thing(b: Batch, x: number, y: number, z: number, ry = 0) {
  const base = new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z);
  const o = {
    add(m: THREE.Material, g: THREE.BufferGeometry, p: V3 = [0, 0, 0], r: V3 = [0, 0, 0], tint = 0xffffff, s: V3 = [1, 1, 1]) { N.compose(new THREE.Vector3(...p), Q.setFromEuler(E.set(...r)), new THREE.Vector3(...s)); b.put(m, g, M.multiplyMatrices(base, N), tint); return o; },
    box(m: THREE.Material, w: number, h: number, d: number, p: V3, r: V3 = [0, 0, 0], tint = 0xffffff, bev = .02) { return o.add(m, b.uv(m, softBox(w, h, d, bev)), p, r, tint); },
    pole(m: THREE.Material, A: V3, B: V3, r0: number, r1 = r0, tint = 0xffffff, n = 7) { const a = new THREE.Vector3(...A), d = new THREE.Vector3(...B).sub(a), L = d.length(); N.compose(a.addScaledVector(d, .5), Q.setFromUnitVectors(Y, d.normalize()), new THREE.Vector3(1, 1, 1)); b.put(m, new THREE.CylinderGeometry(r1, r0, L, n, 1), M.multiplyMatrices(base, N), tint); return o; },
    curve(m: THREE.Material, pts: V3[], r: number, tint = 0xffffff, n = 16) { b.put(m, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), n, r, 5), base, tint); return o; },
  };
  return o;
}
const lathe = (pts: [number, number][], n = 16) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), n);

const place: PlaceModule = {
  views: {
    main: { pos: CAM, look: LOOK, fov: FOV, mood: 'soft' },
    door: { pos: [238.6, 36.6, 89.5], look: [231.5, 37.3, 100], fov: 60, mood: 'soft' },
    foot: { pos: [243, 39.4, 84], look: [230, 66, 104], fov: 70, mood: 'soft' },
    path: { pos: [236, 32.8, 68], look: [236, 50, 100], fov: 62, mood: 'soft' },
    valley: { pos: [258, 46.8, 80], look: [180, 34, 96], fov: 60, mood: 'soft' },
    lookout: { pos: [268.9, 50.45, 72.6], look: [246, 57, 90], fov: 62, mood: 'soft' },
  },
  build(ctx) {
    const worn = paintMat({ map: paintTex(), glow: 0x2a2822 });
    const far = new Batch(ctx.scene, 'giants'), near = new Batch(ctx.scene, 'giants near'), rnd = ctx.random(90);
    const tower = towerShape(), house = houseShape(), all: { p: THREE.Vector3; yaw: number; s: number; a: number; w: number }[] = [];
    let bigBase = -99; for (let i = 0; i < 12; i++) bigBase = Math.max(bigBase, ctx.height(BIG.x + Math.cos(i / 12 * TAU) * 2.6, BIG.z + Math.sin(i / 12 * TAU) * 2.6)); bigBase -= .5;
    const stand = (x: number, y: number, z: number, s: number, yaw: number, tint: number, a: number, w: number) => {
      const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), Q.setFromAxisAngle(Y, yaw), new THREE.Vector3(s, s, s)); far.put(worn, tower, m, tint); far.put(worn, house, m.clone().multiply(new THREE.Matrix4().makeTranslation(0, HUB, 0)), tint);
      all.push({ p: new THREE.Vector3(0, HUB, FRONT).applyMatrix4(m), yaw, s, a, w });
    };
    stand(BIG.x, bigBase, BIG.z, 1, -.1, 0xffffff, -1.67, .4);
    for (const [x, z, s, yaw] of OTHERS) { const y = ctx.height(x, z) - .5; stand(x, y, z, s, yaw, 0xe4ecf2, rnd() * TAU, .3 + rnd() * .18); ctx.solid.circle(x, z, 3 * s); far.add(worn, new THREE.CylinderGeometry(4 * s, 4.6 * s, 3, 10), [x, y - .9, z], [0, 0, 0], 0xb4aea2); }
    const rotors = new THREE.InstancedMesh(rotorShape(), worn, all.length); rotors.name = 'giants rotors'; rotors.castShadow = true; ctx.scene.add(rotors);
    all.forEach((t, i) => rotors.setColorAt(i, new THREE.Color(i ? 0xe4ecf2 : 0xffffff)));
    const roll = new THREE.Quaternion(), Z = new THREE.Vector3(0, 0, 1);
    const turn = (t: number) => { all.forEach((r, i) => { Q.setFromAxisAngle(Y, r.yaw).multiply(roll.setFromAxisAngle(Z, r.a - (t - 12.3) * r.w)); rotors.setMatrixAt(i, M.compose(r.p, Q, new THREE.Vector3(r.s, r.s, r.s))); }); rotors.instanceMatrix.needsUpdate = true; };
    turn(12); rotors.computeBoundingSphere(); rotors.frustumCulled = false;
    far.finish(false).forEach(o => o.castShadow = true);
    foot(ctx, near, bigBase); land(ctx, near); near.finish();
    const view = new Batch(ctx.scene, 'giants view'); mountain(view, rnd); ridge(view, rnd, [[770, 468], [860, 420], [940, 396], [1030, 330], [1130, 282], [1260, 290]], 250, 0x5f8a70); ridge(view, rnd, [[560, 420], [700, 398], [820, 368], [930, 372], [1080, 350]], 440, 0x55809a);
    const hubs = [seen(716, 172, 330), seen(797, 250, 420)], pale = new THREE.InstancedMesh(rotors.geometry, worn, hubs.length); pale.name = 'giants far rotors'; pale.frustumCulled = false;
    for (const [x, y, z] of hubs) view.put(worn, tower, new THREE.Matrix4().compose(new THREE.Vector3(x, -5, z - FRONT), Q.identity(), new THREE.Vector3(1.1, (y + 5) / HUB, 1.1)), 0xc4d8ea).put(worn, house, new THREE.Matrix4().makeTranslation(x, y, z - FRONT), 0xc4d8ea);
    view.finish(false).forEach(o => o.receiveShadow = false); view.group.add(pale); hubs.forEach((_, i) => pale.setColorAt(i, new THREE.Color(0xc4d8ea)));
    const turnFar = (t: number) => { hubs.forEach(([x, y, z], i) => { Q.setFromAxisAngle(Z, i * 2 + 1 - (t - 12.3) * .33); pale.setMatrixAt(i, M.compose(new THREE.Vector3(x, y, z), Q, new THREE.Vector3(1.05, 1.05, 1.05))); }); pale.instanceMatrix.needsUpdate = true; }; turnFar(12);
    const mist = valleyMist(ctx);
    return { near: [near.group, view.group, mist], update(t) { turn(t); turnFar(t); } };
  },
};
export default place;

function foot(ctx: Ctx, b: Batch, base: number) {
  const stone = paintMat({ map: paintTex() }), planks = paintMat({ map: wood(0x9a5a34, 4) }), plain = paintMat(), lamp = paintMat({ color: 0xfff0c4, glow: 0xffc766, glowPower: .6 }), glass = shinyMat({ color: 0x6f94a8, rough: .12, metal: .4 }), gold = shinyMat({ color: 0xc88a50, metal: .7, rough: .32 });
  const ry = 150 * Math.PI / 180, ox = Math.sin(ry), oz = Math.cos(ry), top = base + 1.75, o = thing(b, BIG.x, top, BIG.z, ry), rnd = ctx.random(93);
  b.add(stone, lathe([[5.1, -12], [4.6, -1.3], [4.35, -.35], [4.5, -.3], [4.5, -.03], [4.3, 0], [2.4, 0]], 24), [BIG.x, top, BIG.z], [0, 0, 0], 0xb9b0a0);
  for (let i = 0; i < 18; i++) { const a = i / 18 * TAU; o.add(plain, new THREE.CylinderGeometry(.13, .13, .12, 6), [Math.cos(a) * 3.35, .05, Math.sin(a) * 3.35], [0, 0, 0], 0x6a6a72); }
  ctx.solid.circle(BIG.x, BIG.z, 2.75);
  ctx.solid.floorFn({ x0: BIG.x - 4.5, z0: BIG.z - 4.5, x1: BIG.x + 4.5, z1: BIG.z + 4.5 }, (x, z) => Math.hypot(x - BIG.x, z - BIG.z) < 4.45 ? top : null);
  let n = 0; while (n < 40 && top - (n + 1) * .19 > ctx.height(BIG.x + ox * (4.4 + (n + 1) * .32), BIG.z + oz * (4.4 + (n + 1) * .32))) n++; n = Math.max(3, n);
  for (let i = 0; i < n; i++) { const d = 4.4 + i * .32 + .16; o.box(planks, 2, .11, .36, [0, -(i + 1) * .19 + .06, d], [0, (rnd() - .5) * .025, (rnd() - .5) * .012], [0xf0c8a0, 0xd8a880, 0xe6bc94][i % 3], .02); o.box(stone, 1.86, .7, .3, [0, -(i + 1) * .19 - .34, d], [0, 0, 0], 0x9a9284, .03); }
  const len = n * .32, low = -n * .19, mid = 4.4 + len / 2;
  ctx.solid.floor(BIG.x + ox * mid, BIG.z + oz * mid, 2, len, ry, top, top + low);
  for (const s of [-1, 1]) {
    for (let i = 0; i <= 3; i++) { const k = i / 3, z = 4.4 + len * k, y = low * k; o.pole(planks, [s * 1.07, y - .6, z], [s * 1.07, y + 1.02, z], .065, .055, 0xc89068).add(plain, new THREE.SphereGeometry(.075, 8, 6), [s * 1.07, y + 1.05, z], [0, 0, 0], 0xc4432f); }
    o.curve(planks, [[s * 1.07, .92, 4.4], [s * 1.07, low / 2 + .86, mid], [s * 1.07, low + .92, 4.4 + len]], .045, 0xb47c56).curve(plain, [[s * 1.07, .5, 4.4], [s * 1.07, low / 2 + .4, mid], [s * 1.07, low + .5, 4.4 + len]], .022, 0x8a7a60);
    ctx.solid.box(BIG.x + ox * mid + oz * s * 1.12, BIG.z + oz * mid - ox * s * 1.12, .14, len, ry, base - 6, base + 3);
  }
  for (let i = 0; i <= 22; i++) { const a = .36 + i / 22 * (TAU - .72); o.pole(plain, [Math.sin(a) * 4.25, 0, Math.cos(a) * 4.25], [Math.sin(a) * 4.25, 1, Math.cos(a) * 4.25], .035, .035, 0x4a5264, 5).add(plain, new THREE.SphereGeometry(.055, 6, 5), [Math.sin(a) * 4.25, 1.02, Math.cos(a) * 4.25], [0, 0, 0], 0xc4432f); }
  for (const y of [.55, .97]) o.curve(plain, Array.from({ length: 23 }, (_, i) => { const a = .36 + i / 22 * (TAU - .72); return [Math.sin(a) * 4.25, y, Math.cos(a) * 4.25] as V3; }), .028, 0x4a5264, 66);
  const Z = 2.72;
  o.box(plain, 1.55, 2.45, .5, [0, 1.18, Z - .2], [0, 0, 0], 0x55606e, .07).box(plain, 1.14, 2.12, .14, [0, 1.08, Z + .07], [0, 0, 0], 0x3f7a70, .05);
  for (const y of [.42, 1.02]) o.box(plain, .9, .42, .05, [0, y, Z + .16], [0, 0, 0], 0x4a8c80, .03);
  o.add(plain, new THREE.TorusGeometry(.23, .055, 6, 18), [0, 1.66, Z + .16], [0, 0, 0], 0xd8c79a).add(glass, new THREE.CircleGeometry(.21, 16), [0, 1.66, Z + .155]);
  for (const y of [.35, 1.75]) o.box(plain, .34, .09, .05, [-.42, y, Z + .17], [0, 0, 0], 0x3a3f48, .015);
  o.add(gold, new THREE.TorusGeometry(.09, .022, 5, 12), [.38, 1.08, Z + .19]).add(plain, new THREE.SphereGeometry(.05, 8, 6), [.38, 1.17, Z + .17], [0, 0, 0], 0x3a3f48);
  for (let i = -1; i <= 1; i += 2) for (let k = 0; k < 6; k++) o.add(plain, new THREE.SphereGeometry(.028, 5, 4), [i * .69, .15 + k * .42, Z + .06], [0, 0, 0], 0xaab0b8);
  o.box(plain, 2, .1, .85, [0, 2.56, Z + .18], [.2, 0, 0], 0xc4432f, .03); for (let i = 0; i < 7; i++) o.box(plain, .2, .05, .87, [-.84 + i * .28, 2.62, Z + .18], [.2, 0, 0], 0xd8624a, .02);
  for (const s of [-1, 1]) o.pole(plain, [s * .86, 2.05, Z - .12], [s * .86, 2.5, Z + .5], .03, .03, 0x4a5264);
  o.pole(plain, [0, 2.52, Z + .1], [0, 2.36, Z + .42], .02, .02, 0x3a3f48).add(plain, new THREE.ConeGeometry(.19, .15, 10), [0, 2.34, Z + .44], [0, 0, 0], 0x3a3f48).add(lamp, new THREE.SphereGeometry(.1, 10, 8), [0, 2.23, Z + .44]);
  const plate = paintMat({ map: sign('giants plate', 256, 128, g => { g.fillStyle = '#f2ead0'; g.fillRect(0, 0, 256, 128); g.strokeStyle = '#a8382c'; g.lineWidth = 10; g.strokeRect(10, 10, 236, 108); g.fillStyle = '#35404f'; g.textAlign = 'center'; g.font = 'bold 52px Georgia'; g.fillText('GIANT 1', 128, 72); g.font = '22px Georgia'; g.fillText('please knock softly', 128, 103); }) });
  o.add(plate, new THREE.PlaneGeometry(.72, .36), [1.16, 1.62, Z - .05], [0, .42, 0]);
  const x = -1.9, z = 3.35;
  o.add(planks, lathe([[0, .34], [.34, .34], [.35, .4], [0, .41]], 14), [x, 0, z], [0, 0, 0], 0xe0ac80); for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + .5; o.pole(planks, [x + Math.cos(a) * .27, 0, z + Math.sin(a) * .27], [x + Math.cos(a) * .18, .36, z + Math.sin(a) * .18], .03, .04, 0xc08a5c, 6); }
  o.add(gold, lathe([[0, 0], [.11, 0], [.16, .07], [.14, .15], [.07, .2], [.08, .22], [.02, .27], [0, .27]], 14), [x - .08, .41, z - .05]).curve(gold, [[x + .02, .48, z - .05], [x + .11, .52, z - .05], [x + .15, .62, z - .05]], .018).curve(gold, [[x - .2, .46, z - .05], [x - .27, .56, z - .05], [x - .16, .64, z - .05]], .013);
  for (const [a, c] of [[.16, .14], [.02, .22]]) o.add(glass, new THREE.CylinderGeometry(.043, .03, .11, 9), [x + a, .465, z + c], [0, 0, 0], 0xffd8a0);
  o.box(plain, .62, .16, .52, [x - .85, .09, z - .5], [0, .5, 0], 0xb8433a, .07).box(plain, .64, .05, .12, [x - .85, .1, z - .5], [0, .5, 0], 0xefd9a4, .02).box(plain, .56, .14, .48, [x - .82, .23, z - .52], [0, .9, 0], 0x2f6f78, .065);
  o.box(planks, .62, .5, .5, [2.1, .25, 3.05], [0, -.3, 0], 0xd8a878, .03); for (const y of [.06, .44]) o.box(planks, .66, .08, .54, [2.1, y, 3.05], [0, -.3, 0], 0x9a6a48, .015);
  o.add(plain, lathe([[0, .3], [.09, .29], [.15, .22], [.17, .05], [.175, 0], [0, 0]], 14), [2.1, .5, 3.05], [0, 0, -.05], 0xc7a57a).add(plain, lathe([[.175, 0], [.2, .015], [.195, .075], [.17, .08]], 14), [2.1, .5, 3.05], [0, 0, -.05], 0x8a5a3a);
  for (const [px, pz, c] of [[2.75, 2.45, 0x3f8f7a], [-3.1, 2.3, 0xc8973a]] as const) { o.box(plain, .36, .48, .28, [px, .24, pz], [0, .7, 0], c, .025).box(plain, .365, .15, .285, [px, .24, pz], [0, .7, 0], 0xf0e2b8, .012);
    for (let i = 0; i < 18; i++) o.add(plain, new THREE.IcosahedronGeometry(.07 + rnd() * .03, 0), [px + (rnd() - .5) * .32, .54 + rnd() * .22, pz + (rnd() - .5) * .26], [rnd(), rnd(), 0], [0x4f8a3a, 0x6aa244][i % 2], [1, .7, 1]); for (let i = 0; i < 6; i++) o.add(plain, new THREE.IcosahedronGeometry(.045, 1), [px + (rnd() - .5) * .3, .72 + rnd() * .14, pz + (rnd() - .5) * .24], [0, 0, 0], 0xd8362f); }
  o.curve(plain, [[-2.6, 1.6, .8], [-2.9, .2, .97], [-3.5, .04, 1.2], [-4.45, .04, 1.5], [-5.1, -1.2, 1.7], [-5.6, -3.2, 1.9]], .07, 0x3a3a44, 30);
  { const W = (x: number, z: number) => [BIG.x + x * Math.cos(ry) + z * ox, BIG.z - x * ox + z * Math.cos(ry)] as const, wall = (ax: number, az: number, bx: number, bz: number) => { const [p, q] = W(ax, az), [r, t] = W(bx, bz); ctx.solid.box((p + r) / 2, (q + t) / 2, Math.hypot(r - p, t - q) + .1, .1, Math.atan2(-(t - q), r - p), top - 1, top + 1.5); }, on = (a: number) => [Math.sin(a) * 4.3, Math.cos(a) * 4.3] as const;
    for (let i = 0; i < 14; i++) { const [ax, az] = on(.36 + i / 14 * (TAU - .72)), [bx, bz] = on(.36 + (i + 1) / 14 * (TAU - .72)); wall(ax, az, bx, bz); }
    for (const s of [-1, 1]) { const [ax, az] = on(.36 * s); wall(ax, az, s * 1.12, 4.5); }
    ctx.solid.circle(BIG.x, BIG.z, 4.55, -99, top - .7);
    for (const [px, pz, r] of [[-1.9, 3.35, .26], [-2.75, 2.85, .22], [2.1, 3.05, .24], [2.75, 2.45, .16], [-3.1, 2.3, .16]]) { const [a, c] = W(px, pz); ctx.solid.circle(a, c, r, top - 1, top + .6); } }
  const fx = BIG.x + ox * (4.4 + len + .5), fz = BIG.z + oz * (4.4 + len + .5);
  for (let i = 0; i <= 8; i++) ctx.marks.circle(fx + (243.6 - fx) * i / 8, fz + (91.6 - fz) * i / 8, 1.15, 'dirt');
  ctx.marks.circle(BIG.x, BIG.z, 4.6);
}

const WAYS: [number, number][][] = [[[224, 34], [238, 74], [244, 92]], [[244, 92], [251, 87], [257, 82], [266, 75], [270, 71.8], [272, 69]], [[244, 92], [238, 93], [234.6, 94.6], [231, 101]]];
const offWay = (x: number, z: number) => { let d = 1e9; for (const w of WAYS) d = Math.min(d, toLine(w, x, z).d); return d; };

function land(ctx: Ctx, b: Batch) {
  const P = ctx.plants, rnd = ctx.random(95), rock = paintMat({ map: paintTex() }), planks = paintMat({ map: wood(0x9a5a34, 4) }), plain = paintMat();
  const firs: [number, number, number, number][] = [
    [350, 100, 28, 1], [300, 228, 26, 1], [422, 190, 33, 1], [458, 240, 30, 1], [512, 262, 27, 1], [550, 278, 33, 1], [592, 292, 36, 1], [648, 196, 29, 1], [692, 134, 31, 1], [736, 226, 27, 1], [756, 300, 38, 1],
    [8, 140, 40, 1], [66, 162, 48, 1], [116, 250, 44, 1], [163, 212, 56, 1], [236, 372, 52, 1],
    [1064, 366, 36, 1], [1034, 420, 62, 1],
  ];
  for (const [px, py, d, kind] of firs) { let best: [number, number, number, number] | undefined, score = -1e9;
    for (let k = Math.max(14, d - 10); k <= d + 26; k += 1) { const [x, y, z] = seen(px, py, k), h = y - ctx.height(x, z) + .2; if (h < 4 || h > 27) continue; const room = Math.min(offWay(x, z) - (2 + h * .19), 0), v = room * 100 - Math.abs(k - d) - Math.max(0, h - 22) * 3; if (v > score) { score = v; best = [x, y, z, h]; } }
    if (!best) continue; const [x, y, z, h] = best; if (offWay(x, z) < 1.2 + h * .19) continue; P.fir(x, z, { s: h, kind, y: y - h, tint: d > 75 ? 0xc8dcea : 0xd2d8f0 }); }
  for (let i = 0; i < 90; i++) { const d = 90 + rnd() * 150, [x, , z] = seen(40 + rnd() * 1040, 380, d); if (i % 5 < 3 && x > -250) for (let k = 0; k < 2; k++) P.fir(x + k * 5, z + k * 3, { s: 6 + rnd() * 6, kind: rnd() < .5 ? 1 : 0, tint: 0xc8dcea }); }
  const clear = (x: number, z: number) => { const dx = x - CAM[0], dz = z - CAM[2], f = dx * Math.sin(BEAR) - dz * Math.cos(BEAR), s = dx * Math.cos(BEAR) + dz * Math.sin(BEAR); return (f < -4 || f > 80 || Math.abs(s) > f * .9 + 7) && Math.hypot(x - BIG.x, z - BIG.z) > 17 && offWay(x, z) > 6; };
  for (let i = 0; i < 210; i++) { const a = rnd() * TAU, d = 18 + rnd() * 66, x = 248 + Math.cos(a) * d, z = 92 + Math.sin(a) * d; if (clear(x, z)) P.fir(x, z, { s: 5 + rnd() * 9, kind: i % 5 === 0 ? 2 : i % 3 === 0 ? 1 : 0 }); }
  for (let i = 0; i < (ctx.quality ? 460 : 200); i++) { const a = rnd() * TAU, d = Math.sqrt(rnd()) * 34, x = 250 + Math.cos(a) * d, z = 84 + Math.sin(a) * d; if (Math.hypot(x - BIG.x, z - BIG.z) < 5.5 || offWay(x, z) < 1.4 || Math.hypot(x - 270.4, z - 71.4) < 4.5) continue; P.tuft(x, z, { s: .3 + rnd() * .45, tint: 0xc8e0a0 }); if (i % 5 === 0 && offWay(x, z) > 3) P.fern(x + 1, z + .6, { kind: 0, s: .7 + rnd() * .7 }); if (i % 13 === 0) P.flowers(x - .8, z, { s: .7, kind: i % 2 ? 1 : 0 }); if (i % 17 === 0 && offWay(x, z) > 3.5) P.rock(x, z + 1.4, { s: .5 + rnd() * rnd() * 2, kind: 2 }); if (i % 29 === 0 && offWay(x, z) > 3.5) P.bush(x + 2, z, { s: .7 + rnd() * .8, kind: rnd() < .5 ? 2 : 0 }); }
  for (const [x, z, r] of [[270, 72, 3], [267.5, 73.6, 2.2], [266, 74.8, 1.7], [263, 77, 1.4], [260, 79.5, 1.3], [257, 82, 1.3], [254, 84.5, 1.3], [251, 87, 1.3], [248, 89, 1.3], [245.5, 91, 1.4]]) ctx.marks.circle(x, z, r, 'dirt');
  const bx = 270.4, bz = 71.4, yaw = Math.PI - BEAR, deck = 48.95, o = thing(b, bx, deck, bz, yaw);
  for (let i = 0; i < 13; i++) o.box(planks, .36, .09, 3.6, [-2.28 + i * .38, -.05 + (rnd() - .5) * .012, .4], [0, (rnd() - .5) * .015, 0], [0xf0c8a0, 0xd8a880, 0xe6bc94, 0xc8986e][Math.floor(rnd() * 4)], .022);
  for (const x of [-2.3, 0, 2.3]) for (const z of [-1.3, .6, 2.1]) o.pole(planks, [x, -8, z], [x, -.08, z], .14, .12, 0x9a6a48, 7);
  for (const x of [-2.3, 2.3]) o.pole(planks, [x, -3.2, 2.1], [x, -.2, .6], .08, .08, 0x8a5c40, 6).pole(planks, [x, -3.2, .6], [x, -.2, -1.3], .08, .08, 0x8a5c40, 6);
  o.box(planks, 5, .16, .14, [0, -.14, 2.18], [0, 0, 0], 0x9a6a48, .03);
  ctx.solid.floor(bx, bz, 4.9, 4.4, yaw, deck);
  const rail: V3[] = [[-2.35, 0, -.6], [-2.35, 0, .75], [-2.35, 0, 2.1]];
  for (const [x, , z] of rail) for (const sx of [1, -1]) o.pole(planks, [x * sx, -.1, z], [x * sx, .95, z], .075, .065, 0xc89068).add(plain, new THREE.ConeGeometry(.1, .12, 7), [x * sx, 1.01, z], [0, 0, 0], 0xc4432f);
  for (const s of [-1, 1]) { o.box(planks, .09, .1, 2.85, [s * 2.35, .88, .75], [0, 0, 0], 0xd8a878, .03).box(planks, .06, .08, 2.8, [s * 2.35, .45, .75], [0, 0, 0], 0xb88860, .025); const c = Math.cos(yaw), sn = Math.sin(yaw); ctx.solid.box(bx + s * 2.35 * c + .75 * sn, bz - s * 2.35 * sn + .75 * c, .14, 2.9, yaw, deck - 1, deck + 2); }
  o.add(planks, new THREE.CylinderGeometry(.23, .25, 1.7, 10), [-1.25, .22, -.55], [0, 0, Math.PI / 2], 0xa87048).add(plain, new THREE.CylinderGeometry(.262, .262, .6, 14, 1, true, .27, 2.6), [-1.1, .22, -.55], [0, 0, Math.PI / 2], 0xb8433a).add(plain, new THREE.CylinderGeometry(.266, .266, .09, 14, 1, true, .27, 2.6), [-1.1, .22, -.55], [0, 0, Math.PI / 2], 0xefd9a4);
  const way = paintMat({ map: sign('giants way', 256, 96, g => { g.fillStyle = '#c99a63'; g.fillRect(0, 0, 256, 96); g.strokeStyle = 'rgba(70,36,14,.35)'; g.lineWidth = 3; for (let y = 16; y < 96; y += 22) { g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(80, y + 8, 180, y - 8, 256, y); g.stroke(); } g.fillStyle = '#3c2214'; g.textAlign = 'center'; g.font = 'bold 40px Georgia'; g.fillText('THE GIANTS', 128, 62); }) });
  const s = thing(b, 264.6, ctx.height(264.6, 73), 73, Math.atan2(272 - 264.6, 67 - 73));
  s.pole(planks, [0, -.4, 0], [0, 1.55, 0], .08, .065, 0xa87048).box(planks, 1.25, .46, .07, [0, 1.32, .05], [0, 0, -.04], 0xd8a878, .025).add(way, new THREE.PlaneGeometry(1.15, .38), [0, 1.32, .09], [0, 0, -.04]);
  ctx.solid.circle(264.6, 73, .14);
  for (let i = 0; i < 9; i++) { const a = -1.4 + i * .36, p: V3 = [Math.sin(a) * 3.2, -2.6 - rnd() * 1.6, .6 + Math.cos(a) * 2.2], c = Math.cos(yaw), sn = Math.sin(yaw), g = new THREE.IcosahedronGeometry(1.1 + rnd() * .6, 1), q = g.attributes.position; for (let k = 0; k < q.count; k++) { const e = 1 + Math.sin(q.getX(k) * 5 + i) * Math.sin(q.getY(k) * 6) * .2; q.setXYZ(k, q.getX(k) * e, q.getY(k) * e * .8, q.getZ(k) * e); } g.computeVertexNormals(); b.add(rock, g, [bx + p[0] * c + p[2] * sn, deck + p[1], bz - p[0] * sn + p[2] * c], [rnd(), rnd() * 6, 0], [0x8f8a72, 0x7d7a66, 0x9a947c][i % 3]); }
}

function mountain(b: Batch, rnd: () => number) {
  const m = new THREE.MeshBasicMaterial({ vertexColors: true }), body = new THREE.Color(), snow = new THREE.Color(0xdbe9f6), c = new THREE.Color();
  const peak = (px: number, py: number, d: number, r: number, tint: number, cap: number) => {
    const [x, y, z] = seen(px, py, d), base = -10, n = 64, rows = 18, seed = rnd() * 40, toward = Math.atan2(CAM[2] - z, CAM[0] - x), P: number[] = [], C: number[] = [], I: number[] = [];
    body.set(tint);
    for (let j = 0; j <= rows; j++) for (let i = 0; i <= n; i++) {
      const t = j / rows, a = (i % n) / n * TAU, rib = noise((i % n) * .19 + seed, seed) - .5, fine = noise((i % n) * .55 + seed * 2, t * 5 + seed) - .5;
      const k = r * (Math.pow(1 - t, 1.22) * (1 + rib * .5 + fine * .12) + .045 * (1 - t * t * t * t * .4) * (1 - smooth(.95, 1, t)));
      const lift = Math.sin(t * Math.PI) * (noise((i % n) * .12 + seed * 3, t * 2.4) - .5) * (y - base) * .09;
      P.push(x + Math.cos(a) * k, base + (y - base) * t + lift, z + Math.sin(a) * k);
      const side = Math.sin(a - toward), ridge = noise((i % n) * .34 + seed * 5 - t * 3.5, seed) - .5;
      c.copy(body).multiplyScalar(1 - side * .09 + rib * .16 + ridge * .2);
      const line = cap + (noise((i % n) * .42 + seed * 7, 3) - .5) * .26 + rib * .1;
      c.lerp(snow, smooth(line - .015, line + .05, t) * (.62 - side * .16));
      C.push(c.r, c.g, c.b);
    }
    for (let j = 0; j < rows; j++) for (let i = 0; i < n; i++) { const q = j * (n + 1) + i; I.push(q, q + n + 1, q + 1, q + 1, q + n + 1, q + n + 2); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); b.add(m, g);
  };
  peak(862, 232, 760, 225, 0x56759a, .76); peak(960, 312, 700, 170, 0x4a6c8a, .86); peak(765, 330, 720, 150, 0x52739a, .9); peak(1100, 268, 800, 220, 0x5a7aa0, .78); peak(620, 340, 780, 180, 0x5a7a9e, .88); peak(300, 318, 820, 240, 0x5e7ea2, .8); peak(40, 300, 760, 200, 0x54749a, .82);
}

function ridge(b: Batch, rnd: () => number, crest: [number, number][], d: number, tint: number) {
  const m = paintMat({ side: THREE.DoubleSide }), top: V3[] = [];
  for (let i = 0; i + 1 < crest.length; i++) for (let k = 0; k < 6; k++) { const t = k / 6, p = seen(crest[i][0] + (crest[i + 1][0] - crest[i][0]) * t, crest[i][1] + (crest[i + 1][1] - crest[i][1]) * t, d); p[1] += (rnd() - .5) * 3; top.push(p); }
  const toward = (p: V3, k: number): V3 => [p[0] + (CAM[0] - p[0]) * k, p[1], p[2] + (CAM[2] - p[2]) * k], foot = (p: V3): V3 => { const q = toward(p, .19); return [q[0], -14, q[2]]; }, mid = (p: V3): V3 => { const q = toward(p, .11); return [q[0], p[1] * .5 - 2, q[2]]; };
  const P: number[] = [], C: number[] = [], add = (p: V3, k: number) => { P.push(...p); C.push(k, k, k); };
  for (let i = 0; i + 1 < top.length; i++) for (const [f, g, ka, kb] of [[(p: V3) => p, mid, 1.08, .9], [mid, foot, .9, .7]] as const) { const a = f(top[i]), c = f(top[i + 1]), e = g(top[i]), h = g(top[i + 1]); add(a, ka); add(e, kb); add(c, ka); add(c, ka); add(e, kb); add(h, kb); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.computeVertexNormals(); b.add(m, g, [0, 0, 0], [0, 0, 0], tint);
  const cone = new THREE.ConeGeometry(1, 1, 6, 1, true);
  for (let i = 0; i < 90; i++) { const j = Math.floor(rnd() * (top.length - 1)), t = rnd(), a = top[j], c = top[j + 1], on: V3 = [a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t, a[2] + (c[2] - a[2]) * t], k = rnd() * rnd(), low = mid(on), y = on[1] + (low[1] - on[1]) * k, q = toward(on, .11 * k + .004), h = 7 + rnd() * 9;
    for (let n = 0; n < 3; n++) b.add(m, cone, [q[0], y + h * (.22 + n * .24), q[2]], [0, rnd(), 0], rnd() < .5 ? 0x3c6a58 : 0x2f5a50, [h * (.24 - n * .055), h * .44, h * (.24 - n * .055)]); }
}

function valleyMist(ctx: Ctx) {
  const tex = paint('giants puff', 128, 128, g => { const q = g.createRadialGradient(64, 64, 4, 64, 64, 63); q.addColorStop(0, 'rgba(255,255,255,.85)'); q.addColorStop(.5, 'rgba(255,255,255,.4)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 128, 128); }, { repeat: false });
  const rnd = ctx.random(97), P: number[] = [], C: number[] = [], U: number[] = [], O: number[] = [], I: number[] = [];
  for (let i = 0; i < 34; i++) { const px = 620 + rnd() * 640 - (i % 4 === 0 ? 600 : 0), d = 70 + rnd() * 190, [x, , z] = seen(px, 380, d), y = ctx.height(x, z) + 9 + rnd() * 14, w = 45 + rnd() * 60;
    for (const [a, c] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { P.push((a - .5) * w, (c - .5) * w * .3, 0); C.push(x, y, z); U.push(a, c); O.push(i * 2.3); } const o = i * 4; I.push(o, o + 1, o + 2, o, o + 2, o + 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aMid', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('aOff', new THREE.Float32BufferAttribute(O, 1)); g.setIndex(I);
  const m = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, opacity: .36, color: 0xcfe3ee, toneMapped: false });
  m.onBeforeCompile = s => { s.uniforms.uTime = ctx.uTime; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aMid; attribute float aOff; uniform float uTime;').replace('#include <project_vertex>', 'vec4 mvPosition = viewMatrix * vec4( aMid + vec3( sin( uTime * .09 + aOff ) * 7., 0., cos( uTime * .07 + aOff ) * 7. ), 1. ); mvPosition.xy += position.xy; gl_Position = projectionMatrix * mvPosition;'); };
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 3; o.name = 'giants mist'; ctx.scene.add(o); return o;
}
