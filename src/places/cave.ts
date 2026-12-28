import * as THREE from 'three';
import type { Ctx, PlaceModule, V3 } from '../core/ctx';
import { PLACES } from '../core/map';
import { noise, random, smooth, mix } from '../core/terrain';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Batch } from '../kit/build';
import { paint, rgb, blotches } from '../kit/paint';
import { noiseMap } from '../kit/ground';

const S = PLACES.cave;
type P2 = [number, number];
const at = (x: number, y: number, z: number): V3 => [S.x + x, S.y + y, S.z + z];

const PLAN: P2[] = [[2.4, 96], [2.5, 84], [4.4, 73], [2.2, 66], [.35, 60.5], [.5, 57], [2.2, 52], [5.2, 45], [3.5, 38], [2.8, 32], [7, 30], [10.5, 26], [12.4, 20], [12.8, 13], [11.4, 7], [10.9, 1], [10, -4], [7.5, -8], [3, -10.5], [0, -13], [-1.2, -17], [-1.8, -20], [-2.8, -23.4], [-8, -23.4], [-9, -18], [-10.5, -14], [-16, -12], [-19.5, -6], [-21, 2], [-19, 10], [-14, 17], [-9, 23], [-6, 29], [-2.8, 32], [-2.1, 38], [-.1, 45], [-2.6, 52], [-1.9, 57], [-1.95, 60.5], [-2.5, 66], [-1.4, 73], [-2.5, 84], [-2.4, 96]];
const LEDGE: P2[] = [[-17, 14.5], [-10, 13.8], [-6.5, 12.6], [-3.6, 10.8], [-1.4, 9.4], [1.6, 8], [2.8, 4], [1.5, 0], [-2, -3.5], [-8, -6], [-15, -6], [-19, 0], [-19.5, 9]];
const POOL: P2[] = [[3.1, 17.4], [4.6, 19.2], [8, 20], [12.4, 18.5], [13.6, 12], [12, 5], [9, 3.2], [6, 5], [4.6, 8.5], [3.2, 12], [2.7, 15]];
const WATER = -.12;

function sd(P: P2[], x: number, z: number) {
  let d = 1e9, c = false;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
    const [ax, az] = P[j], [bx, bz] = P[i], dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    d = Math.min(d, Math.hypot(x - ax - dx * t, z - az - dz * t));
    if (bz > z !== az > z && x < (ax - bx) * (z - bz) / (az - bz) + bx) c = !c;
  }
  return c ? d : -d;
}
function mid(z: number) { let a = 0, n = 0; for (let x = -6; x <= 7; x += .1) if (sd(PLAN, x, z) > 0) { a += x; n++; } return n ? a / n : 0; }
function side(z: number, way: number, inset: number) { let x = mid(z); for (let i = 0; i < 60 && sd(PLAN, x + way * .1, z) > inset; i++) x += way * .1; return x; }
function H(x: number, z: number) {
  if (z > 33) return (noise(x * .5, z * .5) - .5) * .07 * smooth(94, 88, z);
  let h = (noise(x * .45, z * .45) - .5) * .1;
  h += .85 * smooth(-.45, .4, sd(LEDGE, x, z));
  h -= .55 * smooth(-.15, .8, sd(POOL, x, z));
  return h;
}
function C(x: number, z: number) {
  let c = 20 + 6 * Math.exp(-((x + 9) ** 2 + (z - 2) ** 2) / 170);
  c = mix(c, 9.7, Math.exp(-(((x - .5) / 7.5) ** 4 + ((z - 1) / 7) ** 4)));
  c = mix(c, 10.6, smooth(8, 19, z));
  c = mix(c, 9.8, smooth(5, 12, x));
  c = mix(c, 13, smooth(-4, -10, z));
  c = mix(c, 7.6, smooth(-11, -17, z));
  c += (noise(x * .28 + 7, z * .28) - .5) * 3.2 + (noise(x * .8, z * .8 + 3) - .5) * 1.1;
  c = c * .45 + Math.round(c / 1.3) * 1.3 * .55;
  return mix(c, 4.7 + (noise(x * .6, z * .6) - .5) * .5 - 1.45 * Math.exp(-(((z - 59) / 4.5) ** 4)) + .8 * Math.exp(-(((z - 44) / 5) ** 2)), smooth(23, 32, z));
}

interface Lamp { p: V3; c: V3; r: number }
const lamp = (x: number, y: number, z: number, c: V3, k: number, r: number): Lamp => ({ p: [x, y, z], c: [c[0] * k, c[1] * k, c[2] * k], r });
const VIOLET: V3 = [.42, .1, 1], PINK: V3 = [1, .16, .72], AQUA: V3 = [.04, .62, .95], GOLD: V3 = [1, .7, .34], GREEN: V3 = [.45, 1, .55];
const LAMP_LIST: Lamp[] = [
  lamp(-12, 3.5, 3, VIOLET, .8, 9), lamp(-9, 7, 0, VIOLET, .34, 10), lamp(-16, 3, 8, VIOLET, .55, 7), lamp(-5, 2.2, 9, [.6, .25, 1], .5, 4.5),
  lamp(2, 3, -2.5, PINK, .22, 5), lamp(-2, 2.5, -5, VIOLET, .38, 5), lamp(4.8, 1.6, 6.5, PINK, .42, 4), lamp(7.5, .5, 12, AQUA, .62, 7), lamp(5, .4, 16, AQUA, .34, 4.5),
  lamp(9, 3.5, 6, [.16, .45, 1], .48, 8),
  lamp(1.5, 5, -6.5, GOLD, 1.15, 9.5), lamp(5.5, 4.2, -5, [.85, .76, .55], .65, 7), lamp(-3.2, 5.2, -6.4, [.66, .66, .62], .75, 8), lamp(-6.5, 6.5, -13, [.62, .64, .62], .75, 10), lamp(-1, 5, -10.5, [.7, .66, .52], .6, 8), lamp(6.5, 6.5, -2, [.5, .6, .7], .5, 8), lamp(-4.2, 2.2, 17.6, [1, .78, .36], .7, 2.6), lamp(-1.5, 2.2, -7, GOLD, .3, 6), lamp(4, 8.5, -1, GOLD, .7, 8), lamp(2, 9.5, 5, GOLD, .36, 8),
  lamp(-13, 1.5, 17, PINK, .25, 5), lamp(10, 2, 25, VIOLET, .34, 6), lamp(-6, 3, 26, [.2, .35, 1], .3, 8),
  lamp(-18, 6, -6, VIOLET, .45, 8), lamp(-5.5, 2.5, -19, [.55, .75, 1], .55, 7), lamp(-5.5, 2.5, -26, GREEN, 1.4, 12),
  lamp(0, 3, 98, [.55, .8, 1], 1.3, 16), lamp(-1.5, 2.5, 84, [.3, .75, .8], .3, 8), lamp(1.8, 1, 74, [.15, .5, .8], .28, 6),
  lamp(.1, .9, 62.5, VIOLET, .34, 3.5), lamp(-.6, 2.6, 61, [.3, .3, .8], .3, 6), lamp(-1.3, 1.3, 58.5, PINK, .55, 3.6), lamp(.1, 1.6, 55.5, VIOLET, .7, 4), lamp(-1, 1, 51.5, VIOLET, .55, 4.5),
  lamp(4, 1.8, 46, VIOLET, 1.15, 7.5), lamp(3.6, 3.4, 42, PINK, .65, 6), lamp(1.4, .6, 39, [.6, .2, 1], .6, 5), lamp(-1.4, 2.4, 34.5, [.45, .2, 1], .55, 5),
];
const LAMPS = LAMP_LIST;
const BEAM_A = new THREE.Vector3(5.6, 10.2, 5.8), BEAM_B = new THREE.Vector3(-.2, 1.6, -9.5);
const bv = new THREE.Vector3(), bd = BEAM_B.clone().sub(BEAM_A), bl = bd.length(); bd.normalize();
function light(x: number, y: number, z: number, nx: number, ny: number, nz: number, calm = 0): V3 {
  const u = ny * .5 + .5; let r = 0, g = 0, b = 0;
  for (const l of LAMPS) {
    const dx = l.p[0] - x, dy = l.p[1] - y, dz = l.p[2] - z, q = (dx * dx + dy * dy + dz * dz) / (l.r * l.r); if (q >= 1) continue;
    const d = Math.sqrt(q) * l.r + .001, w = Math.max(0, ((dx * nx + dy * ny + dz * nz) / d + .35) / 1.35), k = (1 - q) * (1 - q) * w;
    r += l.c[0] * k; g += l.c[1] * k; b += l.c[2] * k;
  }
  const t = Math.max(0, Math.min(bl, bv.set(x, y, z).sub(BEAM_A).dot(bd))), e = bv.addScaledVector(bd, -t).length();
  if (e < 3.4) { const k = (1 - e / 3.4) ** 1.6 * (.35 + .65 * smooth(0, bl, t)); r += .95 * k; g += .72 * k; b += .34 * k; }
  if (calm) { const l = r * .34 + g * .5 + b * .24; r = mix(r, l * 1.12, calm); g = mix(g, l, calm); b = mix(b, l * .92, calm); }
  return [r + mix(.014, .046, u), g + mix(.022, .07, u), b + mix(.056, .15, u)];
}
function bake(g: THREE.BufferGeometry, tint: V3, shade?: (i: number, y: number, ny: number) => number, glow: V3 = [0, 0, 0], moss = 0, calm = .62) {
  const p = g.attributes.position, n = g.attributes.normal, c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), ny = n.getY(i), L = light(x, y, z, n.getX(i), ny, n.getZ(i), calm), k = shade ? shade(i, y, ny) : 1;
    const m = moss ? moss * smooth(.55, .95, ny + (noise(x * 2.6, z * 2.6 + y * 2) - .5) * 1.5 + (noise(x * 7, z * 7) - .5) * .5) : 0;
    c[i * 3] = (L[0] * mix(tint[0], .95, m) + glow[0] + .012 * m) * k; c[i * 3 + 1] = (L[1] * mix(tint[1], 1.35, m) + glow[1] + .026 * m) * k; c[i * 3 + 2] = (L[2] * mix(tint[2], .22, m) + glow[2]) * k;
  }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g;
}
function boxUV(g0: THREE.BufferGeometry, m: number) {
  const g = g0.index ? g0.toNonIndexed() : g0, p = g.attributes.position, u = new Float32Array(p.count * 2), A = new THREE.Vector3(), B = new THREE.Vector3(), Cc = new THREE.Vector3();
  for (let i = 0; i < p.count; i += 3) {
    A.fromBufferAttribute(p, i); B.fromBufferAttribute(p, i + 1).sub(A); Cc.fromBufferAttribute(p, i + 2).sub(A); B.cross(Cc);
    const ax = Math.abs(B.x), ay = Math.abs(B.y), az = Math.abs(B.z);
    for (let k = i; k < i + 3; k++) { u[k * 2] = (ay > ax && ay > az ? p.getX(k) : ax > az ? p.getZ(k) : p.getX(k)) / m; u[k * 2 + 1] = (ay > ax && ay > az ? p.getZ(k) : p.getY(k)) / m; }
  }
  g.setAttribute('uv', new THREE.BufferAttribute(u, 2)); return g;
}
const geo = (P: number[], I?: number[]) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); if (I) g.setIndex(I); g.computeVertexNormals(); return g; };

const rockTex = () => paint('cave rock', 512, 512, (g, w, h, rnd) => {
  g.fillStyle = '#b9b7bd'; g.fillRect(0, 0, w, h); blotches(g, w, h, rnd, 90, 24, 110, .2, '60,62,90', '245,238,225');
  g.lineCap = 'round';
  const stroke = (x: number, y: number, pts: P2[], col: string, lw: number) => { g.strokeStyle = col; g.lineWidth = lw; for (const ox of [-w, 0, w]) for (const oy of [-h, 0, h]) { g.beginPath(); g.moveTo(x + ox, y + oy); for (const [a, b] of pts) g.lineTo(x + ox + a, y + oy + b); g.stroke(); } };
  for (let i = 0; i < 150; i++) { const x = rnd() * w, y = rnd() * h, r = 9 + rnd() * rnd() * 46, q = rnd(), pts: P2[] = []; for (let k = 0; k < 6; k++) { const an = k / 6 * 6.283 + rnd() * .6; pts.push([Math.cos(an) * r * (.7 + rnd() * .6), Math.sin(an) * r * (.45 + rnd() * .3)]); }
    for (const ox of [-w, 0, w]) for (const oy of [-h, 0, h]) { if (x + ox < -80 || x + ox > w + 80 || y + oy < -60 || y + oy > h + 60) continue; g.beginPath(); pts.forEach(([a, b], k) => k ? g.lineTo(x + ox + a, y + oy + b) : g.moveTo(x + ox + a, y + oy + b)); g.closePath(); g.fillStyle = q < .5 ? `rgba(255,250,240,${.04 + q * .2})` : `rgba(38,36,62,${.04 + (q - .5) * .2})`; g.fill();
      g.strokeStyle = 'rgba(255,250,238,.2)'; g.lineWidth = 2; g.beginPath(); g.moveTo(x + ox + pts[3][0], y + oy + pts[3][1]); g.lineTo(x + ox + pts[4][0], y + oy + pts[4][1]); g.lineTo(x + ox + pts[5][0], y + oy + pts[5][1]); g.stroke(); } }
  for (let i = 0; i < 24; i++) { const x = rnd() * w, y = rnd() * h, pts: P2[] = []; let a = 0, b = 0; const down = rnd() < .35; for (let k = 0; k < 4; k++) { a += down ? (rnd() - .5) * 18 : 8 + rnd() * 16; b += down ? 8 + rnd() * 14 : (rnd() - .5) * 14; pts.push([a, b]); } const lw = 1.2 + rnd() * 2.2; stroke(x, y, pts, `rgba(34,30,52,${.16 + rnd() * .26})`, lw); stroke(x, y + lw, pts, 'rgba(255,248,236,.22)', lw * .7); }
}, { metres: 3.2 });
const slabTex = () => paint('cave slab', 512, 512, (g, w, h, rnd) => {
  g.fillStyle = '#a89f98'; g.fillRect(0, 0, w, h); blotches(g, w, h, rnd, 70, 30, 120, .3, '58,48,56', '232,214,190'); blotches(g, w, h, rnd, 150, 6, 26, .24, '50,44,54', '226,210,188');
  for (let i = 0; i < 2200; i++) { g.fillStyle = rnd() < .55 ? `rgba(40,32,40,${.1 + rnd() * .2})` : `rgba(255,240,218,${.08 + rnd() * .18})`; const r = 1 + rnd() * rnd() * 4; g.beginPath(); g.ellipse(rnd() * w, rnd() * h, r, r * .7, rnd() * 3.14, 0, 7); g.fill(); }
  g.lineCap = 'round'; g.lineJoin = 'round';
  for (let i = 0; i < 16; i++) { let x = rnd() * w, y = rnd() * h, a = rnd() * 6.28; const pts: P2[] = [[x, y]]; for (let k = 0; k < 6; k++) { a += (rnd() - .5) * 1.3; const l = 10 + rnd() * 20; x += Math.cos(a) * l; y += Math.sin(a) * l; pts.push([x, y]); }
    for (const [col, lw, dy] of [[`rgba(30,22,30,${.35 + rnd() * .3})`, 1.5 + rnd() * 2, 0], ['rgba(255,236,210,.3)', 1.4, 2.5]] as const) { g.strokeStyle = col; g.lineWidth = lw; for (const ox of [-w, 0, w]) for (const oy of [-h, 0, h]) { g.beginPath(); pts.forEach(([px, py], k) => k ? g.lineTo(px + ox, py + oy + dy) : g.moveTo(px + ox, py + oy + dy)); g.stroke(); } } }
}, { metres: 2.6 });
const mossTex = () => paint('cave moss', 512, 512, (g, w, h, rnd) => {
  g.fillStyle = '#70764e'; g.fillRect(0, 0, w, h); blotches(g, w, h, rnd, 70, 30, 100, .3, '34,40,34', '186,196,96'); blotches(g, w, h, rnd, 130, 10, 34, .5, '24,32,28', '208,214,112');
  for (let i = 0; i < 2600; i++) { const x = rnd() * w, y = rnd() * h, r = 2 + rnd() * 6; g.fillStyle = rnd() < .5 ? rgb(0xa4ac4c, .5 + rnd() * .9, .6) : rgb(0x39462c, .6 + rnd() * .7, .6); g.beginPath(); g.ellipse(x, y, r, r * .6, rnd() * 3.14, 0, 7); g.fill(); }
}, { metres: 2.4 });

const WET = `{ float w = 1. - smoothstep( 3.5, 7.5, length( ( vL.xz - vec2( 6.5, 13.5 ) ) * vec2( .9, 1. ) ) );
        float n = texture2D( uNoise, vL.xz * .09 ).r, n2 = texture2D( uNoise, vL.xz * .31 + uTime * .004 ).g; w = max( w, 1. - smoothstep( 1., 3.6, length( ( vL.xz - vec2( - 3.8, 18.6 ) ) * vec2( 1., 1.4 ) ) ) );
        if ( w > 0. ) { float f = pow( 1. - clamp( normalize( vE ).y, 0., 1. ), 3. ), patchy = smoothstep( .42, .66, n + ( n2 - .5 ) * .4 );
          outgoingLight *= 1. - w * patchy * .3;
          outgoingLight += mix( vec3( .04, .15, .28 ), vec3( .1, .06, .2 ), smoothstep( .3, .7, texture2D( uNoise, vL.xz * .17 + .4 ).b ) ) * w * f * ( patchy * .8 + smoothstep( .72, .9, n2 ) * .35 ); } }`;
function rockMat(map: THREE.Texture, ctx: Ctx, wet = false) {
  const m = new THREE.MeshBasicMaterial({ map, vertexColors: true }), noiseT = noiseMap();
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uTime: ctx.uTime, uNoise: { value: noiseT } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vL;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvL = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vL; uniform float uTime; uniform sampler2D uNoise;').replace('#include <opaque_fragment>', `
      { float near = 1. - smoothstep( 2., 8.5, length( ( vL.xz - vec2( 8., 11. ) ) * vec2( 1., .75 ) ) ); near *= 1. - smoothstep( .3, 4.5, vL.y );
        if ( near > 0. ) { vec2 p = vL.xz + vec2( vL.y * .7, vL.y * .4 ); float a = texture2D( uNoise, p * .11 + vec2( uTime * .016, uTime * .01 ) ).g, b = texture2D( uNoise, p * .13 - vec2( uTime * .012, - uTime * .015 ) ).g;
          float c = pow( max( 0., 1. - abs( a - b ) * 5. ), 5. ); outgoingLight += vec3( .03, .42, .55 ) * c * near * .28; } }
      ${wet ? WET : ''}
      #include <opaque_fragment>`);
    if (wet) s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vE;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvE = cameraPosition - ( modelMatrix * vec4( position, 1. ) ).xyz;'), s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vE;');
  };
  m.customProgramCacheKey = () => wet ? 'cave wet' : 'cave rock';
  return m;
}

class Crystals {
  private P: number[] = []; private N: number[] = []; private E: number[] = []; private T: number[] = []; private K: number[] = []; private W: number[] = [];
  private face(v: THREE.Vector3[], tint: V3, h: number[], phase: number, glass: number, bw: number, tone: number, tilt?: THREE.Vector3) {
    const n = v[1].clone().sub(v[0]).cross(v[2].clone().sub(v[0])).normalize(); if (tilt) n.add(tilt).normalize();
    const dist = (p: THREE.Vector3, a: THREE.Vector3, b: THREE.Vector3) => { const d = b.clone().sub(a), l = d.length(); return l < 1e-4 ? 9 : p.clone().sub(a).cross(d).length() / l; };
    const E = v.map(p => [0, 1, 2, 3].map(k => k < v.length ? dist(p, v[k], v[(k + 1) % v.length]) : 9));
    for (const i of v.length === 4 ? [0, 1, 2, 0, 2, 3] : [0, 1, 2]) { this.P.push(v[i].x, v[i].y, v[i].z); this.N.push(n.x, n.y, n.z); this.E.push(...E[i]); this.T.push(...tint); this.K.push(phase, h[i], glass, tone); this.W.push(bw); }
  }
  add(foot: V3, dir: V3, len: number, r: number, tint: V3, rnd: () => number, big = false, glass = 0) {
    const sides = big ? 6 : 5 + (rnd() < .5 ? 1 : 0), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...dir).normalize()), base = new THREE.Vector3(...foot), phase = rnd() * 6.28, turn = rnd() * 6.28;
    const side = Array.from({ length: sides }, () => .8 + rnd() * .36), bend = Array.from({ length: sides }, () => (rnd() - .5) * .35), bw = Math.min(.075, r * (big ? .07 : .15));
    const at = (i: number, y: number, k: number) => { const a = turn + (i + bend[i % sides]) / sides * 6.283, R = r * k * side[i % sides]; return new THREE.Vector3(Math.cos(a) * R, y * len, Math.sin(a) * R).applyQuaternion(q).add(base); };
    const tone = () => rnd(), tilt = (k: number) => new THREE.Vector3(rnd() - .5, rnd() - .5, rnd() - .5).multiplyScalar(k);
    const neck = Array.from({ length: sides }, () => big ? .64 + rnd() * .14 : .68 + rnd() * .1);
    const tip = new THREE.Vector3((rnd() - .5) * r * .9, len, (rnd() - .5) * r * .9).applyQuaternion(q).add(base);
    const low = big ? .74 : .72;
    for (let i = 0; i < sides; i++) {
      const j = (i + 1) % sides, a = at(i, 0, low), b = at(j, 0, low), c = at(j, neck[j], 1), d = at(i, neck[i], 1);
      if (big) {
        const cut = (lo: number, hi: number): [number, number] => { const t0 = lo + rnd() * (hi - lo), t1 = lo + rnd() * (hi - lo); return [t0, t1]; };
        const cuts: [number, number][] = [[0, 0], ...(len > 4 ? [cut(.14, .46), cut(.52, .86)] : [cut(.25, .75)]), [1, 1]];
        for (let k = 0; k + 1 < cuts.length; k++) {
          const [l0, l1] = cuts[k], [u0, u1] = cuts[k + 1], e = a.clone().lerp(d, l0), f = b.clone().lerp(c, l1), g = a.clone().lerp(d, u0), h = b.clone().lerp(c, u1), H = [l0 * neck[i], u0 * neck[i], u1 * neck[j], l1 * neck[j]];
          if (rnd() < .5) { const left = rnd() < .5; if (left) { this.face([e, g, h], tint, [H[0], H[1], H[2]], phase, glass, bw, tone(), tilt(.55)); this.face([e, h, f], tint, [H[0], H[2], H[3]], phase, glass, bw, tone(), tilt(.55)); } else { this.face([e, g, f], tint, [H[0], H[1], H[3]], phase, glass, bw, tone(), tilt(.55)); this.face([f, g, h], tint, [H[3], H[1], H[2]], phase, glass, bw, tone(), tilt(.55)); } }
          else this.face([e, g, h, f], tint, H, phase, glass, bw, tone(), tilt(.55));
        }
      } else this.face([a, d, c, b], tint, [0, neck[i], neck[j], 0], phase, glass, bw, tone(), tilt(.15));
      if (big && rnd() < .5) { const m = d.clone().lerp(c, .3 + rnd() * .4).lerp(tip, .3 + rnd() * .3), hm = mix(.72, 1, .45); this.face([d, tip, m], tint, [neck[i], 1, hm], phase, glass, bw, tone()); this.face([d, m, c], tint, [neck[i], hm, neck[j]], phase, glass, bw, tone()); this.face([m, tip, c], tint, [hm, 1, neck[j]], phase, glass, bw, tone()); }
      else this.face([d, tip, c], tint, [neck[i], 1, neck[j]], phase, glass, bw, tone(), tilt(.2));
    }
  }
  pillow(c: V3, s: V3, tint: V3, rnd: () => number) {
    const g = new THREE.IcosahedronGeometry(1, 1), p = g.attributes.position, V = (i: number) => new THREE.Vector3(p.getX(i) * s[0] + c[0], p.getY(i) * s[1] + c[1], p.getZ(i) * s[2] + c[2]), phase = rnd() * 6.28;
    for (let i = 0; i < p.count; i += 3) this.face([V(i), V(i + 1), V(i + 2)], tint, [.5, .9, .7], phase, .5, .06, rnd());
  }
  mesh(ctx: Ctx) {
    const g = new THREE.BufferGeometry(); for (const [k, a, n] of [['position', this.P, 3], ['normal', this.N, 3], ['aE', this.E, 4], ['aC', this.T, 3], ['aK', this.K, 4], ['aW', this.W, 1]] as const) g.setAttribute(k, new THREE.Float32BufferAttribute(a, n));
    const m = new THREE.ShaderMaterial({ fog: true, uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog]),
      vertexShader: `attribute vec4 aE, aK; attribute vec3 aC; attribute float aW; varying vec4 vE, vK; varying vec3 vC, vN, vW, vL; varying float vB;
${THREE.ShaderChunk.fog_pars_vertex}
        void main(){ vE = aE; vC = aC; vK = aK; vB = aW; vL = position; vN = normalize( mat3( modelMatrix ) * normal ); vW = ( modelMatrix * vec4( position, 1. ) ).xyz; vec4 mvPosition = modelViewMatrix * vec4( position, 1. ); gl_Position = projectionMatrix * mvPosition; 
${THREE.ShaderChunk.fog_vertex}
 }`,
      fragmentShader: `uniform float uTime; uniform sampler2D uNoise; varying vec4 vE, vK; varying vec3 vC, vN, vW, vL; varying float vB;
${THREE.ShaderChunk.fog_pars_fragment}
        void main(){ vec3 N = normalize( vN ), V = normalize( cameraPosition - vW ); float nv = abs( dot( N, V ) ), h = vK.y, tone = vK.w;
          float d1 = max( dot( N, normalize( vec3( .45, .65, .6 ) ) ), 0. ), d2 = max( dot( N, normalize( vec3( - .75, .2, .45 ) ) ), 0. );
          vec3 pale = mix( vC, vec3( .72, .56, 1. ), .6 ), deep = vC * vec3( .28, .18, .55 );

          vec3 col = mix( deep, vC, smoothstep( .1, .9, tone * .9 + h * .25 - .04 ) );
          col = mix( col, pale, smoothstep( .7, 1., tone ) * .55 );
          col *= .24 + .42 * d1 + .22 * d2 + .85 * tone * tone;

          vec3 q = vL - ( V + N * .5 ) * .5; 
          float cl = texture2D( uNoise, q.xy * .11 + q.z * .07 ).r * .65 + texture2D( uNoise, q.zy * .27 ).b * .35;
          col = mix( col, pale * .8, smoothstep( .48, .72, cl ) * .32 ); col *= 1. - smoothstep( .5, .3, cl ) * .28;
          float g1 = smoothstep( .46, .54, abs( fract( dot( q, vec3( .62, .5, .2 ) ) * .62 ) - .5 ) * 2. ), g2 = smoothstep( .44, .56, abs( fract( dot( q, vec3( - .45, .36, .55 ) ) * .48 ) - .5 ) * 2. );
          col *= .8 + .27 * g1 + .18 * g2;
          col = mix( col, col * vec3( 1.7, .8, 1.05 ) + vec3( .03, 0., .015 ), smoothstep( .52, .76, texture2D( uNoise, q.yx * .07 + .31 ).r ) * .5 );

          float foot = exp( - h * 4.2 ); col += mix( vC, vec3( .9, .45, 1. ), .55 ) * foot * ( .22 + .4 * nv * cl );
          col += pale * pow( 1. - nv, 3. ) * .22;

          float e = min( min( vE.x, vE.y ), min( vE.z, vE.w ) ), bw = max( vB, fwidth( e ) * 1.3 ); float bev = 1. - smoothstep( 0., bw, e );
          col = mix( col, pale * ( .35 + .45 * d1 + .25 * d2 + .25 * tone ), bev * bev * .42 * min( 1., vB / bw + .2 ) ); col += pale * ( 1. - smoothstep( 0., bw * 5., e ) ) * .07 * tone;
          vec3 R = reflect( - V, N ); col += vec3( .9, .82, 1. ) * pow( max( dot( R, normalize( vec3( .3, .6, .7 ) ) ), 0. ), 22. ) * .42;
          col *= 1. + .09 * sin( uTime * 1.15 + vK.x - vL.y * .35 ) + .03 * sin( uTime * 2.7 + vK.x * 3. + vL.y );
          col = mix( col, col * .7 + vec3( .14, .26, .34 ) * ( .5 + tone ), vK.z );
          gl_FragColor = vec4( col, 1. );
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
${THREE.ShaderChunk.fog_fragment}
 }` });
    m.uniforms.uTime = ctx.uTime; m.uniforms.uNoise = { value: noiseMap() }; const o = new THREE.Mesh(g, m); o.name = 'cave crystals'; return o;
  }
}

class Glows {
  private P: number[] = []; private C: number[] = []; private A: number[] = [];
  add(p: V3, c: V3, size: number, kind = 0, phase = 0, pull = 0) { const k = kind === 0 ? .26 : .8; this.P.push(...p); this.C.push(c[0] * k, c[1] * k, c[2] * k); this.A.push(size, kind, phase, pull); }
  mesh(ctx: Ctx) {
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-.5, -.5, 0, .5, -.5, 0, .5, .5, 0, -.5, .5, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    g.setAttribute('iP', new THREE.InstancedBufferAttribute(new Float32Array(this.P), 3)); g.setAttribute('iC', new THREE.InstancedBufferAttribute(new Float32Array(this.C), 3)); g.setAttribute('iA', new THREE.InstancedBufferAttribute(new Float32Array(this.A), 4)); g.instanceCount = this.P.length / 3;
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime: ctx.uTime },
      vertexShader: `attribute vec3 iP, iC; attribute vec4 iA; uniform float uTime; varying vec2 vU; varying vec3 vC; varying float vKind;
        void main(){ vec3 p = iP; float kind = iA.y, ph = iA.z, s = iA.x, k = 1., tall = 1.;
          if ( kind > 3.5 ) { float t = fract( uTime * .55 + ph ); p.y -= iA.w * min( 1., t * t * 2.6 ); k = step( t, .62 ); tall = 2.6; }
          else if ( kind > 1.5 ) { float t = uTime * .05 + ph; p.y += ( fract( t ) - .5 ) * 2.4; p.x += sin( uTime * .23 + ph * 9. ) * .5; p.z += cos( uTime * .19 + ph * 7. ) * .5; k = sin( fract( t ) * 3.14159 ) * ( .65 + .35 * sin( uTime * 2.1 + ph * 20. ) ); }
          else if ( kind > .5 ) { k = pow( .5 + .5 * sin( uTime * 1.5 + ph * 6.28 ), 2. ) * .85 + .15; s *= .7 + .3 * k; }
          else k = 1. + .14 * sin( uTime * 1.1 + ph );
          vec4 mv = modelViewMatrix * vec4( p, 1. ); float d = length( mv.xyz ), pull = kind > 3.5 ? 0. : min( iA.w, d * .7 ); mv.xyz *= 1. - pull / d; s *= 1. - pull / d;
          mv.xy += position.xy * vec2( s, s * tall ); vU = position.xy * 2.; vKind = kind; vC = iC * k * ( 1. - smoothstep( 45., 80., d ) ) * smoothstep( .6, 2.5, d ); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `varying vec2 vU; varying vec3 vC; varying float vKind;
        void main(){ float r = length( vU ), a;
          if ( vKind < .5 ) a = pow( max( 0., 1. - r ), 2.2 );
          else if ( vKind < 1.5 ) { vec2 u = abs( vU ); a = max( 0., 1. - ( sqrt( u.x ) + sqrt( u.y ) ) ) * 2.2 + pow( max( 0., 1. - r ), 4. ) * .5; }
          else a = pow( max( 0., 1. - r ), vKind > 3.5 ? .8 : 1.6 );
          gl_FragColor = vec4( vC * a, 1. );
          #include <colorspace_fragment>
        }` });
    const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 6; o.name = 'cave glows'; return o;
  }
}

function build(ctx: Ctx) {
  const rnd = random(4471), R = (a: number, b: number) => a + rnd() * (b - a);
  const room = new Batch(ctx.scene, 'cave room', [S.x, S.y, S.z]), tun = new Batch(ctx.scene, 'cave tunnel', [S.x, S.y, S.z]);
  const stoneM = rockMat(rockTex(), ctx), slabM = rockMat(slabTex(), ctx, true), mossM = rockMat(mossTex(), ctx), flat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const cry = new Crystals(), glow = new Glows(), I4 = new THREE.Matrix4();
  const put = (b: Batch, m: THREE.Material, g: THREE.BufferGeometry) => b.put(m, g, I4);
  const lit = (g: THREE.BufferGeometry, col: (x: number, y: number, z: number) => V3) => { const n = g.index ? g.toNonIndexed() : g, p = n.attributes.position, c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) c.set(col(p.getX(i), p.getY(i), p.getZ(i)), i * 3); n.setAttribute('color', new THREE.BufferAttribute(c, 3)); put(room, flat, n); };
  const stand = (x: number, z: number, r: number) => ctx.solid.circle(S.x + x, S.z + z, r, S.y - 2, S.y + 4);

  ctx.marks.hole(S.x, -213.5, 7, 27);
  ctx.marks.box(S.x, -209, 9, 22, 0, 'none'); ctx.marks.circle(S.x, S.z, 26, 'none');
  ctx.solid.floorFn({ x0: S.x - 22, z0: S.z - 24, x1: S.x + 14, z1: S.z + 97 }, (px, pz) => { const x = px - S.x, z = pz - S.z; return sd(PLAN, x, z) >= 0 || (Math.abs(x) < 2.4 && z > 95 && z < 96.6) ? S.y + H(x, z) + .045 : null; }, true);

  const pts: P2[] = [];
  for (let i = 0; i + 1 < PLAN.length; i++) { const [ax, az] = PLAN[i], [bx, bz] = PLAN[i + 1], n = Math.ceil(Math.hypot(bx - ax, bz - az) / .5); for (let k = 0; k < n; k++) pts.push([mix(ax, bx, k / n), mix(az, bz, k / n)]); }
  pts.push(PLAN[PLAN.length - 1]);
  for (let it = 0; it < 7; it++) for (let i = 1; i + 1 < pts.length; i++) pts[i] = [(pts[i - 1][0] + pts[i][0] * 2 + pts[i + 1][0]) / 4, (pts[i - 1][1] + pts[i][1] * 2 + pts[i + 1][1]) / 4];
  const len = [0]; for (let i = 1; i < pts.length; i++) len.push(len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const total = len[len.length - 1];
  let area = 0; for (let i = 0; i < PLAN.length; i++) { const [ax, az] = PLAN[i], [bx, bz] = PLAN[(i + 1) % PLAN.length]; area += ax * bz - bx * az; }
  const way = area > 0 ? 1 : -1;
  const along = (s: number): P2 => { s = Math.max(0, Math.min(total - .001, s)); let a = 0, b = len.length - 1; while (b - a > 1) { const m = (a + b) >> 1; len[m] <= s ? a = m : b = m; } const t = (s - len[a]) / Math.max(1e-5, len[b] - len[a]); return [mix(pts[a][0], pts[b][0], t), mix(pts[a][1], pts[b][1], t)]; };
  const out = (s: number): P2 => { const a = along(s - 1.1), b = along(s + 1.1), dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1; return [dz / l * way, -dx / l * way]; };
  const wall = (s: number, y: number, o: number): V3 => { const p = along(s), n = out(s); return [p[0] + n[0] * o, y, p[1] + n[1] * o]; };
  const ceilAt = (s: number) => { const p = along(s); return C(p[0], p[1]); };
  for (let s = 0; s < total - 1; s += 2.2) { const a = along(s), b = along(Math.min(total, s + 2.2)), dx = b[0] - a[0], dz = b[1] - a[1], n = out(s + 1.1); ctx.solid.box(S.x + (a[0] + b[0]) / 2 + n[0] * .5, S.z + (a[1] + b[1]) / 2 + n[1] * .5, Math.hypot(dx, dz) + .15, 1, Math.atan2(-dz, dx), S.y - 3, S.y + 14); }

  const rows = [-.8]; while (rows[rows.length - 1] < 27) rows.push(rows[rows.length - 1] + (rows.length < 3 ? R(.75, 1.2) : rnd() < .35 ? R(.35, .7) : R(1.1, 2.6)));
  const bound = (k: number, s: number) => rows[k] + (noise(s * .12, k * 7.3) - .5) * 1.25 + (noise(s * .55, k * 3.1) - .5) * .35;
  const depth = (s: number, y: number) => .42 + (noise(s * .3, y * .35) - .5) * .5;
  const fronts: number[][] = [];
  const U = [0, .09, .5, .91, 1], V = [0, .11, .89, 1];
  for (let k = 0; k + 1 < rows.length; k++) {
    let s = -R(0, 2);
    while (s < total) {
      const s0 = Math.max(0, s), w = R(1.1, 4.6) * (along(s0)[1] > 33 ? .85 : 1) * (rnd() < .18 ? 1.9 : 1), s1 = Math.min(total, s + w); s += w; if (s1 - s0 < .2) continue;
      const sm = (s0 + s1) / 2, ceil = ceilAt(sm) + .9, y0 = bound(k, sm); if (y0 > ceil) continue;
      const mid = along(sm); if (mid[1] < -22.2 && mid[0] > -8.6 && mid[0] < -2 && y0 < 6) continue; const Uw: number[] = []; const inTunnel = mid[1] > 33, p = R(-.2, .55) + (rnd() < .18 ? .55 : 0), P: number[] = [], Ix: number[] = [], edge: number[] = [], hue = R(.82, 1.2), warm = rnd();
      const tilt = R(-.28, .28);
      const Uc = y0 > 9 ? [0, .14, .86, 1] : U;
      for (let j = 0; j < V.length; j++) for (let i = 0; i < Uc.length; i++) {
        const su = mix(s0, s1, Uc[i]), a = bound(k, su), b = Math.min(bound(k + 1, su), ceilAt(su) + 1.2), y = mix(a, Math.max(a + .05, b), V[j]), rim = i === 0 || i === Uc.length - 1 || j === 0 || j === V.length - 1;
        const butt = Math.max(0, noise(su * .13, y * .06 + 11) - .45) * 2.6, back = depth(su, y);
        let o = rim ? back + (j === V.length - 1 ? .06 : 0) : back - (.24 + p + butt + (j === 2 ? .12 : 0) + tilt * (Uc[i] - .5) * 2 + (noise(su * 1.3, y * 1.7) - .5) * .7) * smooth(.12, .85, b - a);
        o = Math.max(o, y < 4.5 || inTunnel ? -.14 : mid[0] > 8 && mid[1] > 0 && mid[1] < 14 ? (y < 8 ? -.05 : -.6) : -1.5);
        const sw = su + (noise(su * .45, y * .8) - .5) * 1.1; P.push(...wall(sw, y + (rim ? 0 : (rnd() - .5) * .1), o)); Uw.push(sw / 3.2, (y + o * .8) / 3.2); edge.push(rim ? .38 : j === V.length - 2 ? 1.34 : j === 1 ? .84 : 1);
      }
      for (let j = 0; j + 1 < V.length; j++) for (let i = 0; i + 1 < Uc.length; i++) { const a = j * Uc.length + i, b = a + Uc.length; way > 0 ? Ix.push(a, a + 1, b, a + 1, b + 1, b) : Ix.push(a, b, a + 1, a + 1, b, b + 1); }
      const g = geo(P, Ix); g.setAttribute('uv', new THREE.Float32BufferAttribute(Uw, 2)); fronts.push([s0, s1, y0, bound(k + 1, sm), depth(sm, y0) - .24 - p - Math.max(0, noise(sm * .13, y0 * .06 + 11) - .45) * 2.6]);
      const tint: V3 = [hue * (warm > .7 ? 1.3 : 1.08), hue * 1.02, hue * (warm > .7 ? .68 : .84)];
      const under = mid[1] < 3 && mid[0] > -2.2, dim = inTunnel ? .72 : 1; bake(g, tint, (i, y) => edge[i] * (.55 + .45 * smooth(-.3, 1.8, y)) * (1 - .4 * smooth(10, 24, y)) * dim * (under && y < 3 ? 1 - .45 * smooth(1.2, 2.7, y) : 1));
      put(inTunnel ? tun : room, stoneM, g);
    }
  }
  for (let i = 0; i <= 16; i++) { const t = i / 16, side = t < .28 ? -1 : t > .72 ? 1 : 0, x = side ? side * R(2.75, 3) : mix(-2.8, 2.8, (t - .28) / .44), y = side ? (side < 0 ? t / .28 : (1 - t) / .28) * 4.4 : 4.95 + R(0, .3); boulder(tun, [x, y, 95.5], [R(.55, .8), R(.6, .9), .5], [.9, .95, 1.1]); }

  function boulder(b: Batch, p: V3, s: V3, tint: V3 = [1, 1, 1], moss = 0, detail = 1, glowC: V3 = [0, 0, 0]) {
    const size = Math.max(s[0], s[1], s[2]), base = mergeVertices(new THREE.IcosahedronGeometry(1, detail === 0 ? 0 : detail === 1 ? (size > 1.25 ? 2 : 1) : size > 1.2 ? 3 : 2).deleteAttribute('normal').deleteAttribute('uv')), a = base.attributes.position, seed = R(0, 90), turn = R(0, 6.28), c = Math.cos(turn), sn = Math.sin(turn), sq = (v: number) => Math.sign(v) * Math.abs(v) ** .72;
    for (let i = 0; i < a.count; i++) {
      let x = sq(a.getX(i)), y = sq(a.getY(i)), z = sq(a.getZ(i)); const bed = Math.sin((y + noise(x * 1.3 + seed, z * 1.3) * .5) * 8.5 + seed), k = .68 + noise(x * 1.5 + seed, y * 1.5 + z * 1.1) * .45 + (noise(x * 3.6 + y * 2, z * 3.6 + seed) - .5) * .16 + (detail ? bed * bed * bed * .035 : 0);
      x *= k; y *= .9 * k; z *= k; y = Math.max(y, -.55); a.setXYZ(i, p[0] + (x * c + z * sn) * s[0], p[1] + y * s[1], p[2] + (z * c - x * sn) * s[2]);
    }
    base.computeVertexNormals(); const g = boxUV(base, size > .7 ? 2.6 : 1.6); bake(g, tint, (_i, y, ny) => (.55 + .45 * smooth(p[1] - s[1] * .6, p[1] + s[1] * .5, y)) * (1 + .22 * Math.max(0, ny)) * (.9 + .2 * noise(y * 5.5 + seed, seed)), glowC, moss); put(b, stoneM, g);
  }
  function pillar(b: Batch, p: V3, w: number, h: number, d: number, tint: V3, moss: number, glowC: V3) {
    const base = mergeVertices(new THREE.BoxGeometry(2, 2, 2, 7, 14, 7).deleteAttribute('normal').deleteAttribute('uv')), a = base.attributes.position, seed = R(0, 90);
    for (let i = 0; i < a.count; i++) {
      let x = a.getX(i), y = a.getY(i), z = a.getZ(i); const l = (Math.abs(x) ** 5 + Math.abs(y) ** 7 + Math.abs(z) ** 5) ** (1 / 5.4) || 1; x /= l; y /= l; z /= l;
      const t = y * .5 + .5, layer = Math.floor(t * 6 + noise(x * 1.2 + seed, z * 1.2) * 1.1), k = 1 + (noise(layer * 3.7, seed) - .5) * .2 + (noise(x * 2.2 + seed, y * 2.6 + z * 2.2) - .5) * .24 + (noise(x * 6 + y * 5, z * 6 + seed) - .5) * .08 - .2 * Math.exp(-(((t * 6 + noise(x * 1.2 + seed, z * 1.2) * 1.1) % 1) ** 2) * 40) - .12 * Math.exp(-((noise(x * 2.4 + z * 2.4, y * .7 + seed) - .5) ** 2) * 500) - t * .1;
      a.setXYZ(i, p[0] + x * w / 2 * k, p[1] + t * h * (1 + (noise(x * 1.7, z * 1.7 + seed) - .5) * .12), p[2] + z * d / 2 * k);
    }
    base.computeVertexNormals(); const g = boxUV(base, 1.7), q = g.attributes.position; bake(g, tint, (i, y, ny) => (.42 + .62 * smooth(p[1], p[1] + h, y)) * (1 + .25 * Math.max(0, ny)) * (.55 + .9 * noise(q.getX(i) * 3.3 + seed, y * 4.6 + q.getZ(i) * 3.3)), glowC, moss, .8); put(b, stoneM, g);
  }

  const shelf = (b: Batch, pick: (p: P2) => boolean, yb: number, wide: number, thick: number, crystals: boolean) => {
    let run: number[] = [];
    const make = () => {
      if (run.length < 4) return; const P: number[] = [], Ix: number[] = [];
      const prof: P2[] = [[-.4, -.35], [.35, -.2], [.82, .12], [1, .42], [1.02, .72], [.94, .93], [.7, 1], [.25, 1.04], [-.4, 1.1]], m = prof.length;
      run.forEach((sv, i) => {
        const end = Math.min(1, Math.min(i, run.length - 1 - i) / 3), seg = Math.floor(sv / 2.3 + noise(sv * .3, yb) * 1.2), notch = Math.abs((sv / 2.3 + noise(sv * .3, yb) * 1.2) % 1 - .5) > .43 ? .6 : 1;
        const w = wide * (.75 + noise(seg * 5.1, yb) * .55) * notch * (.25 + .75 * end), step = (noise(seg * 3.3, yb + 4) - .5) * .5, n = out(sv), q = along(sv);
        prof.forEach(([o, h], j) => { const inw = o < 0 ? o : o * w + (noise(sv * 1.9, j * 1.7 + yb) - .5) * .22, y = yb + step + h * thick * (.45 + .55 * end) + (noise(sv * 1.3 + 9, j * 2.3) - .5) * .12; P.push(q[0] - n[0] * inw, y, q[1] - n[1] * inw); });
        if (i) { const c = (i - 1) * m, d = i * m; for (let j = 0; j + 1 < m; j++) way > 0 ? Ix.push(c + j, d + j, c + j + 1, c + j + 1, d + j, d + j + 1) : Ix.push(c + j, c + j + 1, d + j, c + j + 1, d + j + 1, d + j); }
      });
      let g = geo(P, Ix); const mid = Math.floor(run.length / 2) * m + 6; if (g.attributes.normal.getY(mid) < 0) { for (let i = 0; i < Ix.length; i += 3) [Ix[i + 1], Ix[i + 2]] = [Ix[i + 2], Ix[i + 1]]; g = geo(P, Ix); }
      g = boxUV(g, 2.8); bake(g, [1.2, 1.06, .8], (_i, y, ny) => (ny < -.15 ? .42 : ny > .6 ? 1.35 : .85) * (.82 + .36 * noise(y * 4.2, 7)), [0, 0, 0], crystals ? .28 : 0, .72); put(b, stoneM, g);
      if (crystals) for (let i = 3; i + 3 < run.length; i += 6) { if (rnd() < .25) continue; const sv = run[i] + R(-.3, .3), q = along(sv), n = out(sv), seg = Math.floor(sv / 2.3 + noise(sv * .3, yb) * 1.2), o = R(.55, .85) * wide; group([q[0] - n[0] * o, yb + (noise(seg * 3.3, yb + 4) - .5) * .5 + thick * .96, q[1] - n[1] * o], 3 + Math.floor(rnd() * 3), R(.45, 1.05), R(.25, .5), undefined, .4, .35); }
    };
    for (let sv = 0; sv < total; sv += .34) { if (pick(along(sv))) run.push(sv); else { make(); run = []; } }
    make();
  };
  const backWall = (p: P2) => p[1] < 3 && p[1] > -21 && p[0] > -2.2, leftWall = (p: P2) => (p[0] < -9.5 && p[1] < 6 && p[1] > -16);

  const HOLE: V3 = [BEAM_A.x, C(BEAM_A.x, BEAM_A.z), BEAM_A.z];
  const roof = (b: Batch, x0: number, x1: number, z0: number, z1: number, step: number, keep: (x: number, z: number) => boolean) => {
    const nx = Math.ceil((x1 - x0) / step), nz = Math.ceil((z1 - z0) / step), P: number[] = [], V3s: V3[] = [];
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const x = x0 + i * step + (noise(i * 3.7, j * 1.3) - .5) * step * .7, z = z0 + j * step + (noise(i * 1.9, j * 4.1) - .5) * step * .7; V3s.push([x, C(x, z) + (noise(i * 2.3 + 5, j * 2.9) - .5) * .9, z]); }
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, q = [V3s[a], V3s[a + 1], V3s[a + nx + 1], V3s[a + nx + 2]], mx = (q[0][0] + q[3][0]) / 2, mz = (q[0][2] + q[3][2]) / 2; if (!keep(mx, mz)) continue; for (const n of [a, a + 1, a + nx + 1, a + 1, a + nx + 2, a + nx + 1]) P.push(n); }
    const g = boxUV(geo(V3s.flat(), P), 3.6), at3 = g.attributes.position; bake(g, [.86, .86, .9], (i, y) => (.6 + .65 * noise(at3.getX(i) * .55, at3.getZ(i) * .55 + y * .4)) * (1 - .4 * smooth(9, 22, y)), [0, 0, 0], 0, .8); put(b, stoneM, g);
  };
  roof(room, -23, 16, -26, 32.5, 1.35, (x, z) => sd(PLAN, x, z) > -2.4 && Math.hypot(x - HOLE[0], z - HOLE[2]) > 1.7);
  roof(tun, -7, 8, 32.5, 97, 1.1, (x, z) => sd(PLAN, x, z) > -1.6);
  for (let i = 0; i < 16; i++) { const x = -8 + i * 1.05 + R(-.5, .5), z = 3.4 + Math.sin(i * .9) * 1.1; boulder(room, [x, C(x, z) - .1, z], [R(1, 1.9), R(.55, 1.1), R(1, 1.7)], [.95, .95, 1.05], 0, 1, [.012, .009, .006]); }
  for (let i = 0; i < 56; i++) { const x = R(-19, 11), z = R(-17, 28); if (sd(PLAN, x, z) < 0 || Math.hypot(x - 4, z - 2) < 4) continue; boulder(room, [x, C(x, z) + .1, z], [R(.7, 2), R(.4, 1.1), R(.7, 2)], [.85, .88, 1]); }
  for (let z = 35; z < 95; z += 1.5) { let x = R(-6, 7); for (let n = 0; n < 12 && sd(PLAN, x, z) < .2; n++) x = R(-6, 7); if (sd(PLAN, x, z) < .2) continue; boulder(tun, [x, C(x, z) + .25, z], [R(.6, 1.5), R(.35, .8), R(.6, 1.5)], [.85, .88, 1.05]); }
  { const P: number[] = [], Ix: number[] = [], n = 14; for (let j = 0; j < 2; j++) for (let i = 0; i <= n; i++) { const a = i / n * 6.283, r = (j ? 1.25 : 2.15) * (1 + (noise(i % n * 1.7, j) - .5) * .5); P.push(HOLE[0] + Math.cos(a) * r, HOLE[1] - .4 + j * 3, HOLE[2] + Math.sin(a) * r); } for (let i = 0; i < n; i++) Ix.push(i, i + n + 1, i + 1, i + 1, i + n + 1, i + n + 2);
    const g = boxUV(geo(P, Ix), 3); bake(g, [1.2, 1, .8], (_i, y) => 1 + smooth(HOLE[1] - .5, HOLE[1] + 2.5, y) * 1.6, [.18, .1, .03]); put(room, stoneM, g);
    lit(new THREE.CircleGeometry(1.7, 14).rotateX(Math.PI / 2).translate(HOLE[0], HOLE[1] + 2.45, HOLE[2]), (x, _y, z) => { const k = Math.hypot(x - HOLE[0], z - HOLE[2]) / 1.7; return [2.4 - k, 2 - k * 1.1, 1.3 - k]; });
    glow.add([4.5, 7.9, 4.6], [.75, .5, .16], 5.5, 0, 1, 2.5); glow.add([4.7, 8.2, 4.8], [.8, .62, .28], 2.4, 0, 3, 2.8);
    glow.add([HOLE[0], HOLE[1] - .3, HOLE[2]], [.8, .55, .2], 8.5, 0, 0, 3); glow.add([HOLE[0], HOLE[1] + .4, HOLE[2]], [.8, .55, .2], 3, 0, 2, 2); }

  const stal = (x: number, z: number, l: number, r: number, top = C(x, z) + .35) => {
    if (z < 33) { r *= 1.18; l *= 1.16; }
    const n = 10, m = r > .3 ? 5 : 3, P: number[] = [], U: number[] = [], Ix: number[] = [], bx = R(-.14, .14), bz = R(-.14, .14), seed = R(0, 50), ph = R(0, 6.28);
    const rib = Array.from({ length: n }, (_, i) => (i % 2 ? .66 : 1.1) + noise(i * 2.7 + seed, seed) * .34 - .12);
    for (let j = 0; j <= m; j++) { const t = j / m, lump = 1 + .2 * Math.sin(t * 11 + ph) * (1 - t) + (j === 0 ? .25 : 0), rr = r * .92 * Math.pow(1 - t, .6) * lump + .022; for (let i = 0; i <= n; i++) { const a = i % n / n * 6.283 + t * .25 + ph, k = rib[i % n] * (.9 + noise(i % n * 1.3 + seed, j * .9) * .2); P.push(x + bx * t * t + Math.cos(a) * rr * k, top - l * t, z + bz * t * t + Math.sin(a) * rr * k); U.push(i / n * Math.max(1, Math.round(r * 5)) + seed, (top - l * t) / 7); } }
    for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i; Ix.push(a, a + 1, a + n + 1, a + 1, a + n + 2, a + n + 1); }
    const g = geo(P, Ix); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
    const near = Math.max(0, 1 - Math.hypot(x - 4, z - 3) / 13), warm = smooth(19, 8, Math.hypot(x - 1, z - 3));
    bake(g, [mix(.95, 1.85, warm), mix(.9, 1.15, warm), mix(.9, .5, warm)], (v, y) => { const i = v % (n + 1) % n; return (i % 2 ? .42 : 1.08) * (.55 + .7 * smooth(top, top - l, y)) * (.78 + .44 * noise(y * 3.1 + seed, i * 1.9)); }, [.014 + warm * .04 + near * .2, .01 + warm * .026 + near * .125, .016 + warm * .004 + near * .045], 0, .5); put(z > 33 ? tun : room, stoneM, g);
  };
  const bunch = (x: number, z: number, n: number, l: number, r: number) => { stal(x, z, l, r); for (let i = 1; i < n; i++) { const a = R(0, 6.28), d = R(.45, 1.35); stal(x + Math.cos(a) * d, z + Math.sin(a) * d, l * R(.3, .72), r * R(.45, .75)); } };
  for (const [x, z, n, l, r] of [[-5.6, 5, 5, 4.4, .55], [-3.6, 6.4, 6, 6, .66], [-2.1, 4.2, 4, 3.8, .5], [-.4, 5.6, 5, 4.6, .55], [1.4, 3.6, 4, 3.2, .46], [-7.4, 3, 3, 3.4, .45], [-4.6, .6, 4, 3.6, .46], [.2, .2, 5, 3, .44], [3, 1.2, 3, 4.2, .5],
    [6.6, 1.8, 6, 7.2, .7], [8.4, .6, 4, 5.6, .55], [8.7, 9.6, 5, 3.9, .5], [8.4, 14.6, 5, 3.6, .46], [6.6, 16.8, 3, 2.4, .34], [-2.6, -4.6, 5, 2.8, .42], [5.4, -4.4, 4, 3.4, .45], [-4.4, 4.6, 6, 5.2, .6], [-2.9, 3.4, 5, 4.4, .55], [-.9, 2.6, 4, 3.6, .5], [2.2, 5.2, 4, 3.4, .5], [7.6, 12.4, 5, 4.2, .55], [7.2, 8.6, 4, 3.6, .5], [4.6, -.6, 5, 4.8, .55], [-10, 12, 4, 2.6, .4], [-12, 20, 4, 3, .45], [8, 24, 4, 2.6, .4], [-3, 25, 3, 1.9, .3], [-13, -8, 4, 4, .5], [-4.5, -13, 3, 2, .34]] as const) bunch(x, z, n, l, r);
  for (let i = 0; i < 46; i++) { const x = R(-18, 11), z = R(-15, 29); if (sd(PLAN, x, z) < .4 || Math.hypot(x + 11, z - 2) < 6 || Math.hypot(x - 6, z - 6) < 3) continue; stal(x, z, R(.5, 1.6), R(.14, .3)); }
  for (let z = 37; z < 94; z += 3.2) for (let i = 0; i < 2; i++) { const zz = z + R(-1.4, 1.4), x = mid(zz) + R(-1.5, 1.5), tight = zz > 54 && zz < 63; if (sd(PLAN, x, zz) > .4) stal(x, zz, tight ? R(.3, .7) : R(.5, 1.5), tight ? R(.1, .2) : R(.2, .38)); }

  const cushion = (x: number, z: number, r: number, up = 0) => {
    const base = mergeVertices(new THREE.IcosahedronGeometry(1, r > .42 ? 1 : 0).deleteAttribute('normal').deleteAttribute('uv')), a = base.attributes.position, seed = R(0, 90), hi = r * R(.34, .55), y = H(x, z) + up;
    for (let i = 0; i < a.count; i++) { const px = a.getX(i), py = a.getY(i), pz = a.getZ(i), k = .7 + noise(px * 2.2 + seed, pz * 2.2 + py) * .7; a.setXYZ(i, x + px * r * k, y + Math.max(-.2, py) * hi * k, z + pz * r * k); }
    base.computeVertexNormals(); const g = boxUV(base, 1.1), gold = R(.8, 1.4); const lip = up === .02 && sd(LEDGE, x, z) < .8 && sd(LEDGE, x, z) > -.3 ? 1.9 : 1; bake(g, [1.35 * gold, 1.5, .55], (_i, py) => (.5 + 1.25 * smooth(y, y + hi, py)) * lip, [.006 * lip, .014 * lip, .003], 0, .55); put(z > 33 ? tun : room, mossM, g);
  };

  const tuft = (x: number, z: number, s: number) => { const y = H(x, z), P: number[] = [], L = light(x, y + .2, z, 0, 1, 0); for (let i = 0; i < 7; i++) { const a = R(0, 6.28), d = R(0, s * .7), bx = x + Math.cos(a) * d, bz = z + Math.sin(a) * d, lx = Math.cos(a) * s * R(.3, .9), lz = Math.sin(a) * s * R(.3, .9), h = s * R(.5, 1.2), w = s * .16; P.push(bx - Math.sin(a) * w, y, bz + Math.cos(a) * w, bx + Math.sin(a) * w, y, bz - Math.cos(a) * w, bx + lx, y + h, bz + lz); } const k = R(.7, 1.15); lit(geo(P), (_x, py) => { const t = smooth(y, y + s, py); return [(.008 + L[0] * .16) * k * (.5 + t), (.035 + L[1] * .42) * k * (.45 + t * 1.2), (.012 + L[2] * .08) * k * (.6 + t)]; }); };
  const flower = (x: number, z: number, y = H(x, z)) => { for (let n = 0; n < 2 + rnd() * 4; n++) { const fx = x + R(-.22, .22), fz = z + R(-.22, .22), fy = y + R(.09, .17), s = R(.03, .055), P: number[] = [], turn = R(0, 6.28); for (let i = 0; i < 5; i++) { const a = turn + i / 5 * 6.283; P.push(fx, fy, fz, fx + Math.cos(a - .42) * s, fy + .012, fz + Math.sin(a - .42) * s, fx + Math.cos(a + .42) * s, fy + .012, fz + Math.sin(a + .42) * s); } lit(geo(P), (px, _y, pz) => Math.hypot(px - fx, pz - fz) < .001 ? [.9, .62, .12] : [.56, .6, .78]); } };
  { const step = .9, x0 = -22.5, z0 = -25, nx = Math.ceil(37 / step), nz = Math.ceil(58 / step);
    const ground = (b: Batch, xa: number, za: number, nx: number, nz: number, step: number) => {
      const P: number[] = [], Ix: number[] = [], id = new Map<number, number>();
      const v = (i: number, j: number) => { const k = j * (nx + 1) + i; let n = id.get(k); if (n === undefined) { const x = xa + i * step, z = za + j * step; n = P.length / 3; P.push(x, H(x, z) - .015, z); id.set(k, n); } return n; };
      for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { if (sd(PLAN, xa + (i + .5) * step, za + (j + .5) * step) < -.9) continue; const a = v(i, j), c = v(i + 1, j), d = v(i, j + 1), e = v(i + 1, j + 1); Ix.push(a, d, c, c, d, e); }
      const g = geo(P, Ix); boxUV(g, 2.4); const p = g.attributes.position;
      bake(g, [.95, .9, .5], i => { const x = p.getX(i), z = p.getZ(i), wet = smooth(-.2, .5, sd(POOL, x, z)); return (.45 + .55 * smooth(0, 2, sd(PLAN, x, z))) * (.16 + .5 * noise(x * .7, z * .7) + .45 * noise(x * 1.9 + 9, z * 1.9)) * (1 + wet * .5); }, [.002, .0035, .0015], 0, .5);
      const c = g.attributes.color; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), wet = smooth(-.3, .5, sd(POOL, x, z)), top = smooth(.0, .5, sd(LEDGE, x, z)); if (z > 33) c.setXYZ(i, c.getX(i) * .7, c.getY(i) * .55, c.getZ(i) * .75); if (wet > 0) c.setXYZ(i, c.getX(i) * (1 - .6 * wet), c.getY(i) * (1 + .5 * wet) + .05 * wet, c.getZ(i) * (1 + .4 * wet) + .1 * wet); if (top > 0) { const q = noise(x * .55 + 3, z * .55), r = smooth(.42, .7, noise(x * 1.3 + 5, z * 1.3)); const d = 1 - top * .55 * smooth(.35, .65, noise(x * .9 + 11, z * .9)); c.setXYZ(i, (c.getX(i) * (1 + top * (.2 + r * .9)) + .014 * top * r) * d, (c.getY(i) * (1 + top * (.2 + q * .9)) + .018 * top * q) * d, c.getZ(i) * (1 - .25 * top * q) * d + .004 * top); } }
      put(b, mossM, g);
    };
    ground(room, x0, z0, nx, nz, step); ground(tun, -7, 32.5, 16, 72, .9);
    const seeds: P2[] = [], G = 2.05; for (let j = -13; j < 49; j++) for (let i = -12; i < 9; i++) { const x = i * G + (j % 2) * G * .5 + R(-.85, .85), z = j * G + R(-.85, .85); if (z < 98 && rnd() > .08) seeds.push([x, z]); }
    for (const [cx, cz] of seeds) {
      const onLedge = sd(LEDGE, cx, cz); if (sd(PLAN, cx, cz) < .15 || Math.abs(onLedge) < .55 || (onLedge > 0 && rnd() < .06)) continue;
      let poly: P2[] = [[cx - G, cz - G], [cx + G, cz - G], [cx + G, cz + G], [cx - G, cz + G]];
      for (const [ox, oz] of seeds) {
        const dx = ox - cx, dz = oz - cz, d2 = dx * dx + dz * dz; if (d2 < .01 || d2 > G * G * 8) continue;
        const next: P2[] = [], f = (p: P2) => (p[0] - cx - dx / 2) * dx + (p[1] - cz - dz / 2) * dz;
        for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length], fa = f(a), fb = f(b); if (fa <= 0) next.push(a); if (fa * fb < 0) { const t = fa / (fa - fb); next.push([mix(a[0], b[0], t), mix(a[1], b[1], t)]); } }
        poly = next; if (poly.length < 3) break;
      }
      if (poly.length < 3) continue;
      const gap = R(.04, .14), lift = R(.045, .085), tx = R(-.035, .035), tz = R(-.035, .035), pool = sd(POOL, cx, cz) > 0;
      const inward = ([x, z]: P2, d: number): P2 => { const l = Math.hypot(x - cx, z - cz) || 1, q = Math.max(0, l - d) / l; return [cx + (x - cx) * q, cz + (z - cz) * q]; };
      for (const c of poly) { if (sd(PLAN, c[0], c[1]) < .2 || sd(POOL, c[0], c[1]) > -.2 || c[1] > 96) continue; const r = rnd(); if (r < .17) { cushion(c[0], c[1], R(.16, .42), .02); if (rnd() < .5) cushion(c[0] + R(-.35, .35), c[1] + R(-.35, .35), R(.09, .2), .02); if (rnd() < .55) flower(c[0] + R(-.25, .25), c[1] + R(-.25, .25), H(c[0], c[1]) + .07); } else if (r < .24) tuft(c[0], c[1], R(.08, .18)); }
      const soft: P2[] = [];
      for (let i = 0; i < poly.length; i++) {
        const p = poly[i], a = poly[(i + poly.length - 1) % poly.length], b = poly[(i + 1) % poly.length], cut = (q: P2) => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, t = Math.min(.45, R(.14, .34) / l); return [mix(p[0], q[0], t), mix(p[1], q[1], t)] as P2; };
        const u = cut(a), v = cut(b), n = cut(b), L = Math.hypot(b[0] - p[0], b[1] - p[1]); soft.push(inward(u, gap), inward(v, gap));
        if (L > 1.9) { const t = R(.35, .65); soft.push(inward([mix(n[0], b[0], t * .8), mix(n[1], b[1], t * .8)], gap + R(-.03, .14))); }
      }
      const n = soft.length, P: number[] = [], Ix: number[] = [], mid = H(cx, cz) + lift;
      for (const [d, up, rel] of [[0, -.05, 1], [.05, lift * .8, 1], [.2, lift + .004, 1]] as const) for (const q of soft) { const [x, z] = inward(q, d); P.push(x, up < 0 ? H(x, z) + up : H(x, z) + (up + tx * (x - cx) + tz * (z - cz)) * rel + (noise(x * 3.1, z * 3.1) - .5) * .014, z); }
      P.push(cx, mid + R(-.008, .018), cz);
      for (let i = 0; i < n; i++) { const j = (i + 1) % n; for (let k = 0; k < 2; k++) { const a = k * n + i, b = k * n + j; Ix.push(a, a + n, b, b, a + n, b + n); } Ix.push(2 * n + i, 3 * n, 2 * n + j); }
      let g = geo(P, Ix); if (g.attributes.normal.getY(3 * n) < 0) { Ix.reverse(); g = geo(P, Ix); }
      g = boxUV(g, 2.6); const k = R(.72, 1.18), warm = rnd(), edge = smooth(0, 2.2, sd(PLAN, cx, cz)), y0 = H(cx, cz), inCave = cz < 33 ? 1 : .22;
      bake(g, pool ? [.55, .95, 1] : [k * (warm > .6 ? 1.3 : 1.12), k * (warm > .6 ? 1.06 : 1.0), k * (warm > .6 ? .8 : .9)], (_i, y) => (.5 + .5 * edge) * (.62 + .75 * smooth(y0 - .03, y0 + lift, y)) * 1.55, pool ? [0, 0, 0] : [.033 * k * inCave, .025 * k * inCave, .016 * k * inCave], pool ? 0 : onLedge > 0 ? .25 + rnd() * .65 : rnd() < .24 ? .28 + rnd() * .3 : 0, .93);
      put(cz > 33 ? tun : room, slabM, g);
    }
  }

  for (let i = 0; i < LEDGE.length; i++) { const [ax, az] = LEDGE[i], [bx, bz] = LEDGE[(i + 1) % LEDGE.length], n = Math.ceil(Math.hypot(bx - ax, bz - az) / 1.25); for (let k = 0; k < n; k++) { const x = mix(ax, bx, (k + .5) / n) + R(-.2, .2), z = mix(az, bz, (k + .5) / n) + R(-.2, .2); if (sd(PLAN, x, z) < .3) continue; const way = Math.hypot(x + 8.2, z - 13.1) < 1.5; boulder(room, [x, R(.15, .34) - (way ? 3 : 0), z], [R(.55, .95), R(.42, .6), R(.5, .8)], [1.1, .96, .72], .14); if (!way) stand(x, z, .42); } }
  for (let i = 0; i < 9; i++) { const [ax, az] = LEDGE[i], [bx, bz] = LEDGE[i + 1], l = Math.hypot(bx - ax, bz - az), n = Math.ceil(l / .42); for (let k = 0; k < n; k++) { const x = mix(ax, bx, (k + .5) / n) + R(-.15, .15) + (bz - az) / l * .1, z = mix(az, bz, (k + .5) / n) + R(-.15, .15) - (bx - ax) / l * .35; if (sd(PLAN, x, z) < .3) continue; cushion(x, z, R(.25, .5), .02); if (rnd() < .16) flower(x + R(-.3, .3), z - R(0, .3), H(x, z) + .16); } }
  for (let i = 0; i < 60; i++) { const x = R(-17, 2), z = R(-6, 13); if (sd(LEDGE, x, z) < .5 || sd(PLAN, x, z) < .4) continue; cushion(x, z, R(.12, .55) * (rnd() < .3 ? 1 : .6), -.02); }
  pillar(room, [-5.45, -.1, 16.9], 1.55, 2.15, 1.75, [2.3, 1.55, .38], .6, [.03, .019, .001]); pillar(room, [-4.75, -.1, 16.05], .75, 1.05, .8, [1.9, 1.35, .42], .75, [.024, .016, .001]); pillar(room, [-6.5, -.1, 17.7], 1.1, 1.5, 1.2, [1.2, 1.15, .65], .6, [.014, .012, .003]);
  boulder(room, [-4.55, .15, 18.05], [.55, .4, .5], [1.3, 1.1, .6], .7); boulder(room, [-5.9, .25, 19.4], [1.1, .8, 1.1], [.85, .85, .75], .9); stand(-5.2, 17.2, 1.1);
  for (const [x, y, z, r] of [[-5.5, 2.02, 17, .42], [-5.05, 1.95, 16.5, .28], [-5.9, 1.98, 17.4, .3], [-4.75, .92, 16.1, .24], [-4.7, .02, 17.7, .32]] as const) cushion(x, z, r, y - H(x, z));
  for (const [x, y, z, a, b, c] of [[1.6, .2, -2.6, 2.1, 1.25, 1.5], [3.4, -.1, -1.4, 1.5, .95, 1.3], [.4, 1.5, -4, 1.6, 1.3, 1.3], [3.2, 1.1, -4.6, 1.7, 1.7, 1.4], [-2.4, 1, -5.6, 1.9, 1.5, 1.6], [5.6, .5, -5.8, 1.9, 1.6, 1.6], [7.6, .3, -2.4, 1.6, 1.3, 1.6]] as const) { boulder(room, [x, y, z], [a, b, c], [.95, .95, 1], .35, 2); if (y - b * .5 > .3 && x < 9) boulder(room, [x + R(-.3, .3), y * .38, z - .1], [a * .8, y * .66, c * .8], [.8, .82, .95], .25, 1); }
  for (const [x, y, z, a, b, c] of [[.4, 3.1, -7.6, 2, .65, 1.6], [2.8, 2.7, -7.4, 1.7, .55, 1.4], [-1.8, 3.5, -8, 1.7, .7, 1.5], [4.8, 4.2, -7.8, 1.6, .7, 1.3]] as const) { boulder(room, [x, y, z], [a, b, c], [.95, .95, 1], .3, 2); boulder(room, [x, y * .42, z - .2], [a * .85, y * .7, c * .85], [.8, .82, .95], .2, 1); stand(x, z, a * .8); }
  ctx.solid.box(S.x + 1.7, S.z - 7.6, 7.6, 4.4, 0, S.y - 2, S.y + 4.5);
  stand(1.6, -2.6, 2); stand(3.4, -1.4, 1.3); stand(5.6, -5.8, 1.8); stand(7.6, -2.4, 1.4); stand(-2.4, -5.6, 1.7);
  for (let i = 0; i < POOL.length; i++) { const [ax, az] = POOL[i], [bx, bz] = POOL[(i + 1) % POOL.length], n = Math.ceil(Math.hypot(bx - ax, bz - az) / .8); for (let k = 0; k < n; k++) { if (rnd() < .3) continue; const x = mix(ax, bx, k / n) + R(-.25, .25), z = mix(az, bz, k / n) + R(-.25, .25); if (sd(PLAN, x, z) < .2) continue; boulder(room, [x, -.08, z], [R(.22, .5), R(.14, .3), R(.22, .5)], [.62, .68, .8], .55); } }
  for (let i = 0; i < POOL.length; i++) { const [ax, az] = POOL[i], [bx, bz] = POOL[(i + 1) % POOL.length], n = Math.ceil(Math.hypot(bx - ax, bz - az) / .5); for (let k = 0; k < n; k++) stand(mix(ax, bx, k / n), mix(az, bz, k / n), .3); }
  for (let s = 0; s < total; s += R(1.9, 3.9)) { const [x, y, z] = wall(s, 0, R(-.1, .2)); if (z > 92) continue; boulder(z > 33 ? tun : room, [x, y + .1, z], [R(.3, .75), R(.25, .7), R(.3, .75)], [.8, .84, .95], rnd() < .5 ? .7 : 0); }
  for (let i = 0; i < 130; i++) { const x = R(-18, 12), z = R(-20, 28); if (sd(PLAN, x, z) < .3 || sd(POOL, x, z) > 0) continue; boulder(room, [x, H(x, z) + .03, z], [R(.05, .16), R(.04, .11), R(.05, .16)], [.85, .85, .95], 0, 0); }

  for (const [x, z, a, b, c, m] of [[-3.6, 4.6, 1, .5, .8, .9], [-5.2, -1.6, 1.3, .75, 1, .6], [-12.6, 9.6, 1.5, .9, 1.2, .7], [-16.2, 4.6, 1.2, 1.5, 1.4, .5], [-7.6, 4, .7, .3, .9, 1], [-2.2, 1.6, .9, .65, 1, .7], [-15.6, -5, 1.6, 1.3, 1.3, .5]] as const) { boulder(room, [x, H(x, z) + .1, z], [a, b * .9, c], [1.35, 1.15, .72], m, 2, [.012, .01, .006]); stand(x, z, Math.min(a, c) * .85); for (let i = 0; i < 3; i++) { const q = R(0, 6.28); cushion(x + Math.cos(q) * a * .8, z + Math.sin(q) * c * .8, R(.2, .36), .02); } stand(x, z, a * .75); }

  const VI: V3 = [.13, .025, .52], LV: V3 = [.34, .12, .76], PK: V3 = [.62, .1, .55], PP: V3 = [.34, .05, .62];
  const tints = [VI, LV, PP, PK, PP, LV];
  const group = (p: V3, n: number, l: number, spread: number, tint?: V3, lean = .45, halo = 1) => {
    const main = tint ?? tints[Math.floor(rnd() * tints.length)];
    if (l >= .7 && p[1] < H(p[0], p[2]) + .8) stand(p[0], p[2], Math.max(.3, spread * .7));
    for (let i = 0; i < n; i++) {
      const a = R(0, 6.28), d = i ? R(.25, 1) * spread : 0, k = i ? R(.22, .82) : 1, x = p[0] + Math.cos(a) * d, z = p[2] + Math.sin(a) * d;
      cry.add([x, p[1] - .06, z], [Math.cos(a) * lean * (d / spread + .1), 1, Math.sin(a) * lean * (d / spread + .1)], l * k, l * k * R(.13, .2), rnd() < .2 ? tints[Math.floor(rnd() * tints.length)] : main, rnd);
      if (i < 4 && l > .7 && rnd() < .8) if (i < 2) glow.add([x + R(-.2, .2), p[1] + l * k * R(.4, 1), z + R(-.2, .2)], [.7, .55, .8], R(.1, .22), 1, rnd(), .3);
    }
    if (halo) glow.add([p[0], p[1] + l * .4, p[2]], [main[0] * .14 * halo, main[1] * .14 * halo, main[2] * .14 * halo], l * 2 + spread, 0, R(0, 6), l * .5 + .5);
  };
  const giant = (foot: V3, tip: V3, r: number, tint: V3) => { const d: V3 = [tip[0] - foot[0], tip[1] - foot[1], tip[2] - foot[2]]; cry.add(foot, d, Math.hypot(...d), r, tint, rnd, true); };
  giant([-11.6, .4, -.2], [-15.6, 11.2, .6], 1.55, [.2, .035, .66]); giant([-10.7, .5, -1], [-9, 10.1, -2.2], 1.3, [.27, .05, .72]);
  giant([-8.7, .5, .6], [-4.9, 4.6, 1.4], .7, [.44, .14, .8]); giant([-13.9, .5, 3.2], [-15.8, 5.4, 5], .8, [.42, .1, .72]); giant([-12.8, .5, -2.8], [-12.1, 6.4, -4.6], .85, [.16, .05, .6]);
  group([-10.8, .7, 1.6], 9, 2.6, 2.4, LV, .7, .6); group([-8, .7, -1.8], 7, 2, 1.6, PP, .6, .6); group([-14.6, .7, 1], 7, 2.4, 1.7, VI, .6, .4);
  glow.add([-10.5, 2.2, -.2], [.22, .06, .5], 9, 0, 1, 3); glow.add([-11, 1.4, 1], [.5, .2, .6], 4.5, 0, 3, 2.5);
  for (const [x, y, z] of [[-14.9, 9.7, 1], [-8.4, 8.4, -1], [-11.3, 5.6, 1.4], [-6, 4, 1.8], [-13.6, 3.4, 4]] as const) glow.add([x, y, z], [.7, .6, .85], R(.45, .8), 1, rnd(), 2);
  stand(-11.6, -.2, 1.7); stand(-9.8, -1, 1.5); stand(-13.9, 3.2, .9); stand(-12.8, -2.8, .9); stand(-8.7, .6, .8);
  for (const [gx, gz, gr] of [[-11.6, -.2, 1.7], [-9.8, -1, 1.5], [-13.9, 3.2, .9], [-8.7, .6, .8], [-12.8, -2.8, .9]] as const) for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283 + R(-.3, .3), x = gx + Math.cos(a) * gr * .95, z = gz + Math.sin(a) * gr * .95; boulder(room, [x, H(x, z) + .08, z], [R(.3, .65), R(.2, .45), R(.3, .65)], [.75, .72, .9], .45, 1); if (i % 2) group([x + Math.cos(a) * .45, H(x, z), z + Math.sin(a) * .45], 4, R(.45, .9), .3, undefined, .8, 0); }
  group([.6, 3.55, -6.6], 8, 2.1, 1, LV, .45, .7); group([3, 3.1, -6.4], 5, 1.1, .7, PK, .6, .5); group([-1.6, 3.95, -7], 4, .9, .6, PP, .6, .5); group([4.9, 4.7, -6.9], 4, 1, .5, PK, .5, .5);
  group([4.9, -.1, 6.4], 8, 2.9, 1.1, PP, .35, 1); stand(4.9, 6.4, 1);
  group([1.2, 1.4, -2.3], 7, 2.8, 1.1, LV, .35, .8); group([2.8, 1, -1.6], 9, 1.3, 1.1, PK, .6, .5); group([3.6, 2.7, -4.3], 6, 1.5, .8, PP, .5, .6); group([-2.3, 2.4, -5.3], 7, 1.8, 1, VI, .5, .6); group([5.6, 2, -5.6], 5, 1.4, .9, PK, .5, .5); group([.2, 2.7, -3.9], 4, .9, .6, PK, .6, .4);
  group([-.6, H(-.6, 1), 1], 6, 1.3, .8, PP, .5, .6); group([2.3, H(2.3, 3), 3], 7, 1, .8, PK, .6, .5);
  for (const [x, z, n, l] of [[5.2, 6.6, 7, 1.1], [6.6, 8.4, 6, .8], [8.8, 6.2, 8, 1.4], [10.4, 9, 9, 1.7], [11.4, 13, 8, 1.2], [9.2, 12.6, 5, .65], [6.2, 12, 4, .5], [10.8, 16.4, 7, .9], [7.6, 17.4, 4, .45], [4.6, 10.4, 5, .55], [12, 7, 6, 1.6], [4.2, 17.8, 5, .5], [7.8, 4.6, 6, .9]] as const) group([x, H(x, z), z], n, l, .75, rnd() < .6 ? PK : PP, .6, .55);
  for (let s = 3; s < total - 3; s += R(2.6, 4.6)) { const p = wall(s, 0, R(-.55, -.2)); if (p[2] > 92 || (p[0] > 8.5 && p[2] > -2 && p[2] < 8)) continue; group([p[0], H(p[0], p[2]), p[2]], 3 + Math.floor(rnd() * 5), R(.35, p[2] > 33 ? .9 : 1.5), R(.3, .7), undefined, .5, p[2] > 33 ? .8 : .45); }
  for (let s = 2; s < total - 2; s += R(1.8, 3.8)) {
    const want = R(1.6, along(s)[1] > 33 ? 3.2 : 10), f = fronts.find(f => s >= f[0] + .2 && s <= f[1] - .2 && want >= f[2] && want < f[3]); if (!f) continue;
    const y = f[3] - .12, front = Math.max(f[4], want < 4.5 ? -.14 : -1.5), p = wall(s, y, front + .22), o = out(s); if (y > ceilAt(s) - 1.5 || (p[2] < -21 && y < 6)) continue;
    const l = R(.4, 1.3), tint = tints[Math.floor(rnd() * tints.length)];
    for (let i = 0; i < 3 + Math.floor(rnd() * 3); i++) cry.add([p[0] + R(-.3, .3), y - R(0, .12), p[2] + R(-.3, .3)], [-o[0] * .35 + R(-.5, .5), R(.7, 1.3), -o[1] * .35 + R(-.5, .5)], l * (i ? R(.35, .7) : 1), l * .15 * (i ? .7 : 1), tint, rnd);
    glow.add([p[0] - o[0] * .4, y + l * .3, p[2] - o[1] * .4], [tint[0] * .2, tint[1] * .2, tint[2] * .2], l * 3, 0, R(0, 6), 1);
  }
  shelf(room, backWall, 2.75, 1.55, 1.05, true); shelf(room, leftWall, 3.1, 1.25, .95, true);
  shelf(room, p => p[1] < -3 && p[1] > -16 && p[0] > -1.6, 6.3, 1.15, .9, false); shelf(room, p => p[0] > 8 && p[1] < 2 && p[1] > -7, 5.2, 1, .8, true);
  for (let sv = 0; sv < total; sv += .75) { const q = along(sv); if (!(q[1] < -3 && q[1] > -16 && q[0] > -1.6) || noise(sv * .5, 3) < .5) continue; const n = out(sv), o = R(.45, 1.15), k = R(.4, 1); stal(q[0] - n[0] * o, q[1] - n[1] * o, .35 + k * k * 2.1, .1 + k * .24, 6.35); }
  for (const [z, inw, l, r] of [[-6.6, 1.1, 1.5, .26], [-5.9, 1.4, 2.6, .36], [-5.2, 1.2, 1.9, .3], [-4.6, 1.6, 2.9, .4], [-3.8, 1.3, 1.3, .24], [-3.1, 1.5, 2.2, .32], [-2.3, 1.1, 1.1, .2]] as const) { const x = side(z, 1, inw); stal(x, z, l, r, 5.35); if (rnd() < .7) stal(x + R(-.4, .1), z + R(-.4, .4), l * R(.3, .6), r * .55, 5.3); boulder(room, [x + .5, 5.45, z], [R(.8, 1.1), R(.35, .5), R(.7, .9)], [1.1, 1, .85], 0, 1); }
  stal(9.8, 7.4, 3.2, .42, 10); stal(9.5, 8.3, 2.1, .3, 10); stal(10.1, 6.4, 1.6, .26, 10);
  const SHARD: V3[] = [[.95, .24, .56], [.74, .2, .66], [1, .52, .74], [.58, .14, .66], [1, .34, .64]];
  const loose = (x: number, z: number, k: number) => {
    if (sd(PLAN, x, z) < .3) return; const a = R(0, 6.28), flat = rnd() < .74, big = rnd() < .12, l = (big ? R(.44, .66) : R(.1, .42)) * k, fat = R(.14, .34), tint = SHARD[Math.floor(rnd() * SHARD.length)];
    const dir: V3 = flat ? [Math.cos(a), R(-.08, .3), Math.sin(a)] : [Math.cos(a) * R(.1, .7), 1, Math.sin(a) * R(.1, .7)];
    cry.add([x, H(x, z) + (flat ? l * fat * .5 + .045 : .03), z], dir, flat ? l : l * .85, l * fat, tint, rnd);
    if (rnd() < .16) cry.add([x + R(-.16, .16), H(x, z) + .06, z + R(-.16, .16)], [R(-1, 1), R(.1, .5), R(-1, 1)], l * .45, l * .12, tint, rnd);
    if (rnd() < .2) glow.add([x, H(x, z) + .14, z], [.16, .04, .15], l * 2.2, 0, a, .3);
  };
  for (let i = 0; i < 80; i++) { const z = R(11, 21), x = R(-3.6, 2.9) + (z - 16) * -.12; loose(x, z, 1.2); }
  for (let i = 0; i < 55; i++) loose(R(-9, 8), R(-14, 27), .95);
  cry.add([1.55, H(1.55, 19.2) - .04, 19.2], [.12, 1, -.1], .68, .13, [.8, .2, .72], rnd, false, .08); cry.add([1.78, H(1.78, 19.3) - .04, 19.3], [.6, 1, .2], .34, .07, PK, rnd);
  cry.add([-3.4, H(-3.4, -5.4) - .1, -3.2], [.08, 1, .05], 3.6, .5, [.2, .14, 1], rnd, true, .08); stand(-3.4, -3.2, .6); glow.add([-3.4, 2.8, -3.2], [.12, .08, .42], 5, 0, 2, 1.5);
  cry.pillow([-8.6, H(-8.6, 19) + .28, 19], [.85, .42, .62], [.3, .42, 1], rnd); stand(-8.6, 19, .7); glow.add([-8.6, .8, 19], [.08, .14, .4], 2.6, 0, 1, .8);
  for (let i = 0; i < 4; i++) cry.add([-3.5 + R(-.14, .14), H(-3.5, 17) - .03, 17 + R(-.12, .12)], [R(-.5, .5), 1, R(-.5, .5)], i ? R(.22, .36) : .62, i ? .07 : .12, [1, .5, .06], rnd, false, .1);
  glow.add([-3.5, .45, 17], [.5, .28, .05], 2, 0, 0, .7); glow.add([-3.5, .75, 17], [1, .85, .5], .4, 1, .3, .5);
  cry.add([-5.6, -.2, -20.4], [.04, 1, .06], 5.4, 1.15, [.34, .55, .72], rnd, true, .8); stand(-5.6, -20.4, 1.25);
  for (const [x, z, l, dx] of [[-7, -19.6, 2.2, -.45], [-4.2, -20, 1.8, .5], [-6.4, -18.9, 1, -.2], [-4.8, -19, .7, .3]] as const) cry.add([x, -.1, z], [dx, 1, .15], l, l * .17, [.34, .55, .76], rnd, false, .7);
  glow.add([-5.6, 3, -20.4], [.07, .16, .24], 6, 0, 4, 2); glow.add([-5.3, 4.9, -20], [.7, .9, 1], 1.1, 1, .1, 2);
  const fromWall = (z: number, way: number, y: number, l: number, tint: V3, n: number, halo: number) => { const x = side(z, way, .02); for (let i = 0; i < n; i++) { const k = i ? R(.35, .7) : 1; cry.add([x + way * .12, y + R(-.18, .18) * (i ? 1 : 0), z + (i ? R(-.3, .3) : 0)], [-way * R(.25, .6), R(.6, 1.2), R(-.5, .5)], l * k, l * k * R(.13, .19), tint, rnd); } if (halo) glow.add([x - way * .35, y + l * .4, z], [tint[0] * halo, tint[1] * halo, tint[2] * halo], l * 3.4 + .5, 0, R(0, 6), .5); };
  for (const [z, way, y, l, halo] of [[70, -1, 1.1, .2, .12], [66.5, 1, .5, .24, .16], [64, -1, 1.7, .3, .2], [62, 1, 1.15, .34, .24], [60.5, -1, .7, .42, .28], [59, 1, 2, .4, .3], [57.8, -1, 1.5, .55, .34], [56.6, 1, .9, .6, .34], [55.4, -1, 2.2, .5, .36], [54.4, 1, 1.8, .66, .36], [53, -1, .8, .7, .36]] as const) fromWall(z, way, y, l * .75, z > 60 ? LV : rnd() < .5 ? PK : PP, z > 63 ? 2 : 4, halo);
  for (const z of [65, 61.5, 58, 54.5]) for (const way of [-1, 1]) group([side(z + way * .9, way, .2), -.04, z + way * .9], 3, mix(.62, .22, (z - 54) / 11), .2, undefined, .6, .35);
  for (const [z, l, n] of [[48, 1.3, 6], [45.4, 2.3, 8], [43, 1.7, 7], [40.6, 1, 5]] as const) { group([side(z, 1, .45), -.05, z], n, l, .55, rnd() < .5 ? LV : PP, .5, .9); fromWall(z + 1, 1, R(1.8, 3), l * .5, PK, 4, .28); }
  for (const [z, l] of [[47, .8], [42, .7], [36.5, 1.1], [34, .8]] as const) group([side(z, -1, .35), -.05, z], 6, l, .4, undefined, .6, .7);
  glow.add([3.4, 1.9, 44], [.14, .03, .34], 6.5, 0, 2, 1.2);

  const shroom = (x: number, z: number, h: number, r: number, pink = 0, y = H(x, z)) => {
    const lean = R(-.14, .14), lz = R(-.08, .12), top = y + h;
    const stem = new THREE.CylinderGeometry(r * .18, r * .3, h, 7, 3).translate(0, h / 2, 0), p = stem.attributes.position;
    for (let i = 0; i < p.count; i++) { const t = p.getY(i) / h; p.setXYZ(i, x + p.getX(i) * (1 - .25 * Math.sin(t * 3.14)) + lean * t * t * h, y + p.getY(i), z + p.getZ(i) + lz * t * t * h); }
    lit(stem, (px, py) => { const t = (py - y) / h, k = .8 + .3 * smooth(-r, r, px - x); return [mix(.28, .95, t) * k, mix(.18, .72, t) * k, mix(.22, .34, t) * k]; });
    const cx = x + lean * h, cz = z + lz * h, prof = [[.16, -.42], [.7, -.5], [1, -.34], [.96, -.2], [.76, .08], [.46, .26], [.001, .32]].map(([a, b]) => new THREE.Vector2(a * r, b * r));
    const cap = new THREE.LatheGeometry(prof, 12).rotateZ(-lean * .9).rotateX(lz * .9).translate(cx, top, cz);
    lit(cap, (px, py, pz) => { const u = (py - top) / r, side = .72 + .45 * smooth(-r, r, (px - cx) + (pz - cz) * .6); const gill = Math.round(Math.atan2(pz - cz, px - cx) * 7) % 2 ? .62 : 1; const rib = 1 + .2 * noise(Math.atan2(pz - cz, px - cx) * 5, u * 4); return u < -.36 ? [.8 * gill, .52 * gill, .55 * gill] : u < -.26 ? [.38 * gill, .12 * gill, .72 * gill] : [(mix(.2, .44, pink) * side + u * .09) * rib, (mix(.04, .035, pink) * side + u * .045) * rib, (mix(.6, .42, pink) * side + u * .15) * rib]; });
    for (let i = 0; i < 6; i++) { const a = R(0, 6.28), d = R(.12, .8), dy = d < .46 ? mix(.32, .25, d / .46) : d < .76 ? mix(.25, .08, (d - .46) / .3) : .05; lit(new THREE.OctahedronGeometry(r * R(.08, .14), 0).scale(1, .35, 1).translate(cx + Math.cos(a) * d * r, top + dy * r + .005, cz + Math.sin(a) * d * r), () => [.85, .6, 1.1]); }
    for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283 + R(-.2, .2), d = R(.86, .98), dy = R(-.17, -.04) - (d - .9) * .9; lit(new THREE.OctahedronGeometry(r * R(.045, .09), 0).scale(1, .6, 1).translate(cx + Math.cos(a) * d * r, top + dy * r, cz + Math.sin(a) * d * r), () => [1, .66, 1.15]); }
    if (h > .45) lit(new THREE.CylinderGeometry(r * .19, r * .27, h * .07, 12, 1, true).translate(x + lean * h * .4, y + h * .64, z + lz * h * .4), () => [.9, .62, .5]);
    glow.add([cx, top - r * .4, cz], [.11, .07, .17], r * 3.4, 0, R(0, 6), r * 1.2); if (h > .5) stand(x, z, r * .3);
  };
  for (const [x, z, h, r, pk] of [[-5.1, 9.4, 1.75, .85, 0], [-4.2, 10.1, 1.1, .52, 1], [-6.2, 9.9, .82, .4, 0], [-3.9, 8.9, .56, .26, 0], [-5.9, 10.9, .44, .24, 1], [-2.25, 10.4, .72, .5, 0], [-1.55, 10.5, .36, .24, 0], [-2.9, 10.2, .34, .2, 1], [-7.4, 8, .9, .42, 1], [-15.5, 11, 1.3, .7, 0], [-14.6, 12, .7, .36, 1], [-12, -8, 1.5, .8, 1], [-11, -8.6, .8, .4, 0], [-9.8, 19.6, .5, .3, 0], [-9.3, 20.3, .3, .18, 1], [10.6, 22, .8, .45, 1], [9.9, 22.7, .42, .25, 0], [-3.2, -15, .6, .34, 0], [-9, -16, .9, .46, 1], [6.8, -6.5, .6, .34, 1]] as const) shroom(x, z, h, r, pk);
  for (const [way, z] of [[1, 37], [-1, 49], [-1, 72], [1, 71], [-1, 80]] as const) { const px = side(z, way, .38); shroom(px, z, R(.35, .7), R(.22, .36), rnd() < .5 ? 1 : 0); shroom(px + R(-.4, .4), z + .5, R(.18, .3), R(.11, .18), 0); }

  for (let i = 0; i < 340; i++) { const x = R(-18, 12), z = R(-19, 29); if (sd(PLAN, x, z) < .2 || sd(POOL, x, z) > -.1) continue; tuft(x, z, R(.1, .22)); if (rnd() < .2) flower(x + R(-.3, .3), z + R(-.3, .3)); }
  for (let i = 0; i < 130; i++) { const x = R(-9, 2.6), z = R(9, 22); if (sd(PLAN, x, z) < .2) continue; tuft(x, z, R(.08, .17)); }
  for (let i = 0; i < 140; i++) { const x = R(-17, 1.5), z = R(-6, 12.5); if (sd(LEDGE, x, z) < .3 || sd(PLAN, x, z) < .3) continue; if (rnd() < .16) flower(x, z); else if (rnd() < .2) boulder(room, [x, H(x, z) + .03, z], [R(.12, .34), R(.08, .2), R(.12, .34)], [.8, .85, .9], .8, 0); else tuft(x, z, R(.1, .24)); }
  for (const [x, z] of [[-4.4, 15.4], [-3.9, 17.9], [2.2, 20.6], [2.6, 19.8], [-2.2, 12], [-.4, 10.3], [1.9, 12.6], [-4.8, 13], [-3, 20.8], [.6, 7], [-1.4, 14]] as const) { flower(x, z); tuft(x + .2, z, .16); }
  for (let i = 0; i < 22; i++) { const x = R(-4.4, -1.9) + (rnd() < .3 ? R(3.5, 6) : 0), z = R(13, 20.5); if (sd(POOL, x, z) > -.2) continue; flower(x, z); }
  for (let i = 0; i < 8; i++) { const [ax, az] = LEDGE[i], [bx, bz] = LEDGE[i + 1], n = Math.ceil(Math.hypot(bx - ax, bz - az) / .35); for (let k = 0; k < n; k++) { const x = mix(ax, bx, k / n) + R(-.3, .3), z = mix(az, bz, k / n) + R(-.3, .3); if (sd(PLAN, x, z) < .2) continue; tuft(x + R(-.2, .2), z - R(.2, .7), R(.13, .26)); if (rnd() < .14) flower(x, z - .4); } }
  const fern = (x: number, z: number, s: number) => { const y = H(x, z), L = light(x, y + .4, z, 0, 1, 0), P: number[] = [], Cl: number[] = [], n = 7 + Math.floor(rnd() * 4);
    for (let f = 0; f < n; f++) { const a = f / n * 6.283 + R(-.3, .3), l = s * R(.7, 1.15), up = R(.7, 1.3), dx = Math.cos(a), dz = Math.sin(a), k = R(.75, 1.2), at3 = (t: number): V3 => [x + dx * l * t, y + l * up * (t * 1.5 - t * t * 1.15), z + dz * l * t];
      for (let i = 1; i < 9; i++) { const t = i / 9, p = at3(t), q = at3(t + .12), w = l * .24 * Math.sin(Math.PI * (.12 + t * .82)); for (const side of [-1, 1]) { P.push(...p, p[0] - dz * w * side + dx * w * .5, p[1] - w * .25, p[2] + dx * w * side + dz * w * .5, ...q); const c: V3 = [(.02 + L[0] * .2) * k, (.075 + L[1] * .55) * k * (.55 + t * .8), (.018 + L[2] * .1) * k]; Cl.push(...c.map(v => v * .6), ...c, ...c); } } }
    const g = geo(P); g.setAttribute('color', new THREE.Float32BufferAttribute(Cl, 3)); put(room, flat, g); };
  for (const [x, z, s] of [[-3.45, 17.9, 1.15], [-3.95, 16.6, .85], [-4, 15.6, .6], [-3.9, 18.3, .7], [-7.6, 15.8, 1.1], [-8.2, 12.6, .9], [-3, 9.6, .5], [-6.6, 11.5, .7], [2.6, 7.4, .6], [-16, 9, 1.4], [-18, 3, 1.2], [8, 27, 1.1], [-8, 22, 1], [10, 19.6, .7], [-9.5, -13, 1.2], [-2, -17.5, 1], [-7.6, -22, 1.4], [-3.4, -22, 1.2]] as const) fern(x, z, s * .85);

  { const g = new THREE.PlaneGeometry(12, 11, 16, 16).translate(-5.4, 4.6, -24.2);
    lit(g, (x, y) => { const d = Math.hypot((x + 5.4) / 3.3, (y - 2) / 4.2), k = Math.max(0, 1 - d), n = noise(x * 2.3, y * 2.3); return d > 1 ? [.008, .03 + .02 * n, .03] : [.03 + k * 1.5 + n * .05, .14 + k * 1.75 + n * .14, .07 + k * 1.05]; });
    for (let i = 0; i < 26; i++) { const a = i / 26 * 3.3 - .08, x = -5.4 + Math.cos(a) * R(3.2, 3.8), y = 2 + Math.sin(a) * R(3.9, 4.4); boulder(room, [x, y, -23.5], [R(.55, .9), R(.55, .9), .5], [.75, .9, .85], .5, 1); }
    const leaf = (x: number, y: number, z: number, s: number, c: V3) => { const a = R(-.9, .9); lit(geo([x, y, z, x + Math.sin(a - .7) * s * .7, y - Math.cos(a - .7) * s * .7, z + .03, x + Math.sin(a) * s * 1.5, y - Math.cos(a) * s * 1.5, z, x, y, z, x + Math.sin(a) * s * 1.5, y - Math.cos(a) * s * 1.5, z, x + Math.sin(a + .7) * s * .7, y - Math.cos(a + .7) * s * .7, z + .03]), () => c); };
    for (let i = 0; i < 22; i++) { const x = -8 + R(0, 5.2), top = 5.4 - ((x + 5.4) / 3) ** 2 * 1.8, l = R(.5, 2.4) * (Math.abs(x + 5.4) < 1 ? .55 : 1), z = -23.2 + R(-.2, .2); for (let y = 0; y < l; y += .16) leaf(x + Math.sin(y * 3 + i) * .1, top - y, z, R(.08, .15), [.03, .12 + rnd() * .14, .04]); }
    for (let i = 0; i < 90; i++) { const x = -8 + R(0, 5.2); leaf(x, R(.3, .9) + Math.abs(x + 5.4) * .1, -23.1 + R(-.2, .3), R(.16, .34), [.015, .09 + rnd() * .13, .03]); }
    glow.add([-5.4, 2.3, -22.6], [.1, .24, .1], 8, 0, 1, 1); glow.add([-5.4, 1.9, -23], [.22, .38, .2], 3.2, 0, 2, .5); }

  const vine = (x: number, y: number, z: number, l: number) => { const L = light(x, y - l * .5, z, 0, 0, z > 80 ? 1 : -1), P: number[] = [], sway = (d: number) => x + Math.sin(d * 2.6 + z) * .1;
    for (let d = 0; d < l; d += .2) { const p = sway(d), q = sway(d + .2); P.push(p - .012, y - d, z, p + .012, y - d, z, q, y - d - .2, z); for (const side of [-1, 1]) { const a = side * R(.5, 1.3), k = R(.07, .12), bx = p + R(-.02, .02), by = y - d - R(0, .15), tx = bx + Math.sin(a) * k * 1.5, ty = by - Math.cos(a) * k * 1.5, zz = z + R(-.05, .05); P.push(bx, by, z, bx + Math.sin(a - .65) * k, by - Math.cos(a - .65) * k, zz, tx, ty, zz, bx, by, z, tx, ty, zz, bx + Math.sin(a + .65) * k, by - Math.cos(a + .65) * k, zz); } }
    lit(geo(P), (_x, py) => { const t = .65 + .6 * smooth(y, y - l, py); return [(.004 + L[0] * .1) * t, (.016 + L[1] * .3) * t, (.014 + L[2] * .075) * t]; }); };
  for (let i = 0; i < 40; i++) { const z = i < 30 ? R(84, 95.5) : R(64, 84), way = rnd() < .5 ? -1 : 1; vine(side(z, way, .25) - way * R(-.1, .25), R(3.9, 4.7), z, R(.4, z > 84 ? 2 : 1.2)); }
  for (const [z, way] of [[44, -1], [50, 1], [87, -1], [90, 1]] as const) { const x = side(z, way, .45); shroom(x, z, R(.55, .95), R(.34, .5), rnd() < .5 ? 1 : 0); shroom(x - way * .15, z + .7, R(.25, .45), R(.16, .26), 0); }
  for (let i = 0; i < 90; i++) { const z = R(35, 95), way = rnd() < .5 ? -1 : 1, x = side(z, way, .25); if (rnd() < (z > 74 ? .36 : .12)) fern(x, z, R(.45, .75)); else tuft(x, z, R(.12, .26)); }

  { const root = (pts: V3[], r: number) => { const C3 = new THREE.CatmullRomCurve3(pts.map(q => new THREE.Vector3(...q))), n = 14, m = 5, F = C3.computeFrenetFrames(n), P: number[] = [], Ix: number[] = [];
      for (let j = 0; j <= n; j++) { const c = C3.getPointAt(j / n), k = r * (1 - .82 * j / n) * (.85 + .3 * noise(j * 1.7, r * 40)); for (let i = 0; i <= m; i++) { const a = i / m * 6.283; P.push(c.x + (F.normals[j].x * Math.cos(a) + F.binormals[j].x * Math.sin(a)) * k, c.y + (F.normals[j].y * Math.cos(a) + F.binormals[j].y * Math.sin(a)) * k, c.z + (F.normals[j].z * Math.cos(a) + F.binormals[j].z * Math.sin(a)) * k); } }
      for (let j = 0; j < n; j++) for (let i = 0; i < m; i++) { const a = j * (m + 1) + i; Ix.push(a, a + 1, a + m + 1, a + 1, a + m + 2, a + m + 1); }
      const g = boxUV(geo(P, Ix), 1.2); bake(g, [1.7, .9, .46], (_i, y) => .62 + .34 * noise(y * 6, r * 9), [.012, .006, .003], 0, .6); put(tun, stoneM, g); };
    for (let i = 0; i < 20; i++) {
      const z = 74.5 + i * .92 + R(-.4, .4), way = i % 2 ? 1 : -1, x = side(z, way, .03), top = C(x, z) + .2, low = rnd() < .5 ? R(0, .4) : R(1.6, 3), r = R(.07, .17) * (low < 1 ? 1.2 : 1);
      root([[x - way * R(.7, 1.6), top, z + R(-.8, .8)], [x - way * R(.1, .4), top - R(.5, 1), z + R(-.5, .5)], [x - way * R(0, .25), mix(low, top, .45), z + R(-.4, .4)], [x - way * R(.05, .4), low, z + R(-.6, .6)]], r);
      for (let k = 0; k < 2; k++) { const y = mix(low, top, R(.25, .7)), xx = x - way * .2; root([[xx, y, z + R(-.3, .3)], [xx - way * R(.1, .5), y - R(.3, .6), z + R(-.5, .5)], [xx - way * R(.1, .6), y - R(.8, 1.3), z + R(-.7, .7)]], r * .35); }
    }
    for (let i = 0; i < 22; i++) { const z = R(75, 93), x = mid(z) + R(-1.7, 1.7), y = C(x, z) - R(0, .2); root([[x, y + .2, z], [x + R(-.2, .2), y - R(.2, .6), z + R(-.2, .2)], [x + R(-.3, .3), y - R(.7, 1.3), z + R(-.3, .3)]], R(.018, .035)); }
    const P: number[] = [], U: number[] = [], Ph: number[] = [], Ix: number[] = [];
    for (const [z, dx, r] of [[91, -.5, .55], [86.5, .8, .7], [83.5, -.9, .45], [81, .2, .85], [77.5, -.4, .6], [75, .9, .5]] as const) {
      const x = mid(z) + dx, y = H(x, z) + .1, ph = rnd(), o = P.length / 3; P.push(x - r, y, z - r, x + r, y, z - r, x + r, y, z + r, x - r, y, z + r); U.push(-1, -1, 1, -1, 1, 1, -1, 1); Ph.push(ph, ph, ph, ph); Ix.push(o, o + 2, o + 1, o, o + 3, o + 2);
      for (let k = 0; k < 2; k++) glow.add([x, C(x, z) - .25, z], [.45, .8, 1], .075, 4, ph + k * .5, C(x, z) - .25 - y);
    }
    const g = geo(P, Ix); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('aP', new THREE.Float32BufferAttribute(Ph, 1));
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uTime: ctx.uTime, uNoise: { value: noiseMap() } },
      vertexShader: `attribute float aP; varying vec2 vU; varying float vP; void main(){ vU = uv; vP = aP; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1. ); }`,
      fragmentShader: `uniform float uTime; uniform sampler2D uNoise; varying vec2 vU; varying float vP;
        void main(){ float n = texture2D( uNoise, vU * .11 + vP ).r, r = length( vU ) + ( n - .5 ) * .6; if ( r > 1. ) discard; float k = fract( uTime * 1.1 + vP * 2. ), ring = smoothstep( .09, 0., abs( length( vU ) - k * .85 ) ) * ( 1. - k );
          float mirror = smoothstep( .35, .7, texture2D( uNoise, vU * .09 + vP * 3. ).r );
          vec3 col = mix( vec3( .012, .03, .07 ), vec3( .07, .2, .28 ), mirror * .8 ) + vec3( .35, .65, .8 ) * ( ring * .8 + smoothstep( .86, .98, r ) * .12 );
          gl_FragColor = vec4( col, .82 * smoothstep( 1., .82, r ) );
          #include <colorspace_fragment>
        }` });
    m.uniforms.uTime = ctx.uTime; const o = new THREE.Mesh(g, m); o.renderOrder = 2; o.name = 'cave puddles'; tun.group.add(o); }

  for (let i = 0; i < 22; i++) { const x = R(-17, 10), z = R(-12, 26); if (sd(PLAN, x, z) < .6) continue; glow.add([x, R(.5, 9), z], rnd() < .5 ? [.6, .45, .8] : [.8, .72, .45], R(.08, .18), 1, rnd()); }
  for (const [x, y, z, s] of [[-3.3, 1.5, 9.6, .34], [-2.7, 2.2, 8.4, .2], [-1.2, 1.55, 9, .26], [-.6, 1.3, 11.4, .16]] as const) glow.add([x, y, z], [1, .86, .35], s, 1, rnd());
  for (let i = 0; i < 70; i++) { const x = R(-15, 10), z = R(-12, 27); if (sd(PLAN, x, z) < .5) continue; glow.add([x, R(.6, 7), z], rnd() < .5 ? [.3, .18, .55] : [.15, .32, .55], R(.035, .07), 2, rnd()); }
  for (let i = 0; i < 70; i++) { const t = rnd(), p = BEAM_A.clone().lerp(BEAM_B, t); glow.add([p.x + R(-1.4, 1.4), p.y + R(-1.2, 1.2), p.z + R(-1.4, 1.4)], [1, .74, .3], R(.04, .11), 3, rnd()); }
  for (let i = 0; i < 60; i++) { const z = R(36, 92); glow.add([mid(z) + R(-1.4, 1.4), R(.4, 3), z], [.34, .28, .7], R(.04, .08), 2, rnd()); }
  for (let i = 0; i < 30; i++) { const x = R(3, 11), z = R(5, 19); if (sd(POOL, x, z) > .2) glow.add([x, WATER + .05, z], [.45, .9, 1], R(.08, .2), 1, rnd()); }

  { const step = .42, x0 = 2, z0 = 2.5, nx = 29, nz = 44, P: number[] = [], D: number[] = [], Ix: number[] = [];
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const x = x0 + i * step, z = z0 + j * step; P.push(x, WATER, z); D.push(sd(POOL, x, z) > -.6 && sd(PLAN, x, z) > -.6 ? WATER - H(x, z) : -1); }
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i; if (Math.max(D[a], D[a + 1], D[a + nx + 1], D[a + nx + 2]) > 0) Ix.push(a, a + nx + 1, a + 1, a + 1, a + nx + 1, a + nx + 2); }
    const g = geo(P, Ix); g.setAttribute('aD', new THREE.Float32BufferAttribute(D, 1));
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: true, uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog]),
      vertexShader: `attribute float aD; varying float vD; varying vec3 vL, vW; 
${THREE.ShaderChunk.fog_pars_vertex}
 void main(){ vD = aD; vL = position; vW = ( modelMatrix * vec4( position, 1. ) ).xyz; vec4 mvPosition = modelViewMatrix * vec4( position, 1. ); gl_Position = projectionMatrix * mvPosition; 
${THREE.ShaderChunk.fog_vertex}
 }`,
      fragmentShader: `uniform sampler2D uNoise; uniform float uTime; varying float vD; varying vec3 vL, vW; 
${THREE.ShaderChunk.fog_pars_fragment}

        void main(){ if ( vD < 0. ) discard; vec2 p = vL.xz; float t = uTime;
          float fz = clamp( p.y, 3.4, 11. ), r = length( p - vec2( 9.1 + max( 0., fz - 5. ) * .2, fz ) ); float a = texture2D( uNoise, p * .14 + vec2( t * .014, t * .009 ) ).g, b = texture2D( uNoise, p * .17 - vec2( t * .011, - t * .016 ) ).g;
          float ring = smoothstep( .72, 1., sin( r * 5.5 - t * 3.2 + a * 3. ) ) * ( 1. - smoothstep( .8, 6., r ) );
          float lines = pow( max( 0., 1. - abs( a - b ) * 4.5 ), 7. );
          float f = pow( 1. - clamp( normalize( cameraPosition - vW ).y, 0., 1. ), 3. );
          vec3 col = mix( vec3( .02, .46, .5 ), vec3( .005, .09, .3 ), smoothstep( .05, .42, vD ) ); col = mix( col, vec3( .12, .07, .42 ), f * .65 );
          col += vec3( .2, .85, .9 ) * lines * .4 + vec3( .5, .9, 1. ) * ring * .5;
          float foam = smoothstep( .45, .72, ( 1. - smoothstep( .3, 2.3, r ) ) * .9 + a * .45 - .1 ); foam = max( foam, ( 1. - smoothstep( .02, .09, vD + ( b - .5 ) * .09 ) ) * .55 );
          col = mix( col, vec3( .38, .6, .76 ), foam );
          gl_FragColor = vec4( col, mix( .5, .8, smoothstep( 0., .4, vD ) ) + foam * .2 + lines * .15 );
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          
${THREE.ShaderChunk.fog_fragment}
 }` });
    m.uniforms.uTime = ctx.uTime; m.uniforms.uNoise = { value: noiseMap() };
    const o = new THREE.Mesh(g, m); o.renderOrder = 2; o.name = 'cave pool'; room.group.add(o); }

  (() => {
    const P: number[] = [], Uv: number[] = [], Ix: number[] = [], wallX = (z: number) => z < 1 ? 10.9 : z < 7 ? mix(10.9, 11.4, (z - 1) / 6) : mix(11.4, 12.8, (z - 7) / 6);
    const TIERS = [[4, 9.2, 7.5, 4.7, .55, .45], [3, 10.6, 4.95, 2.45, 1.05, .5], [2.8, 11.6, 2.6, WATER, 1.65, .6]] as const;
    TIERS.forEach(([z0, z1, top, bot, stick, leap], t) => {
      const nz = Math.ceil((z1 - z0) / .22), ny = 12, lipY = (z: number) => top + (Math.floor(noise(z * 1.3 + t * 9, 2.5) * 4) - 1.5) * .17 + (noise(z * 3, t) - .5) * .1, lipX = (z: number) => wallX(z) - stick - (noise(z * .8 + t * 5, 7) - .5) * .7;
      const o = P.length / 3;
      for (let j = 0; j <= ny; j++) for (let i = 0; i <= nz; i++) { const z = mix(z0, z1, i / nz), v = j / ny, y = j === 0 ? lipY(z) - .06 : mix(lipY(z), bot, v * v * .55 + v * .45), x = j === 0 ? lipX(z) + .4 : lipX(z) - leap * Math.sqrt(v) - .03; P.push(x, y, z); Uv.push(z + t * 3.7, v, Math.min(z - z0, z1 - z), top - bot); if (i < nz && j < ny) { const a = o + j * (nz + 1) + i; Ix.push(a, a + nz + 1, a + 1, a + 1, a + nz + 1, a + nz + 2); } }
      for (let z = z0 - .5; z < z1 + .6; z += R(.75, 1.15)) { const y = lipY(z), x = lipX(z); boulder(room, [x + .75, y - .42, z], [R(.62, .85), R(.34, .46), R(.55, .8)], [.7, .84, 1.05], t === 2 && rnd() < .3 ? .3 : 0, 2); boulder(room, [x + 1.3, y - R(.9, 1.4), z + R(-.4, .4)], [R(.7, 1), R(.6, .95), R(.6, .9)], [.62, .76, 1], 0, 2); }
      for (let z = z0 + .5; z < z1; z += 1.5) glow.add([lipX(z) - leap - .2, bot + .15, z + R(-.4, .4)], [.05, .1, .17], R(.8, 1.4), 0, R(0, 6), .5);
    });
    for (let z = 3.4; z < 11.4; z += 1.1) glow.add([wallX(z) - 2.5, .3, z + R(-.3, .3)], [.07, .14, .2], R(1, 1.7), 0, R(0, 6), .4);
    const g = geo(P, Ix); g.setAttribute('aU', new THREE.Float32BufferAttribute(Uv, 4));
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uTime: ctx.uTime, uNoise: { value: noiseMap() } },
      vertexShader: `attribute vec4 aU; varying vec4 vU; void main(){ vU = aU; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1. ); }`,
      fragmentShader: `uniform float uTime; uniform sampler2D uNoise; varying vec4 vU;
        void main(){ float z = vU.x, v = vU.y, drop = ( v * .45 + v * v * .55 ) * vU.w - uTime * 2.1;
          float body = texture2D( uNoise, vec2( z * .17, drop * .025 ) ).b, streak = texture2D( uNoise, vec2( z * .19, drop * .018 ) ).g, fine = texture2D( uNoise, vec2( z * .47 + .3, drop * .045 ) ).g, clot = texture2D( uNoise, vec2( z * .4, drop * .2 ) ).r;
          float k = smoothstep( .42, .72, streak * .62 + fine * .38 + ( clot - .5 ) * .4 ), b = smoothstep( .34, .66, body );
          vec3 col = mix( vec3( .035, .1, .27 ), vec3( .13, .36, .6 ), b ); col = mix( col, vec3( .46, .68, .88 ), k * ( .45 + .55 * b ) );
          float lip = 1. - smoothstep( .03, .17, v + ( fine - .5 ) * .09 ), foot = smoothstep( .72, 1., v + ( clot - .5 ) * .25 );
          col = mix( col, vec3( .7, .86, .98 ), max( lip * .8, foot * .55 ) );
          float al = ( .14 + .3 * b + .4 * k ) + lip * .25 + foot * .2;
          al *= smoothstep( 0., .75, vU.z + ( body - .5 ) * .7 ) * ( 1. - smoothstep( .9, 1., v ) * .6 );
          gl_FragColor = vec4( col, al );
          #include <colorspace_fragment>
        }` });
    const o = new THREE.Mesh(g, m); o.renderOrder = 3; o.name = 'cave fall'; room.group.add(o);
  })();
  stand(9.6, 6.6, 1);
  glow.add([9, .5, 7], [.03, .08, .16], 4, 0, 1, 1.5); glow.add([1.2, 4.2, -7], [.2, .13, .045], 11, 0, 5, 3);

  room.finish(false); tun.finish(false);
  room.group.add(cry.mesh(ctx), glow.mesh(ctx));

  { const dir = BEAM_B.clone().sub(BEAM_A), L = dir.length() * .93, cone = new THREE.CylinderGeometry(2.9, 1.15, L, 20, 1, true).translate(0, L / 2, 0);
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime: ctx.uTime, uNoise: { value: noiseMap() } },
      vertexShader: `varying vec2 vU; varying vec3 vN, vV; void main(){ vU = uv; vN = normalize( normalMatrix * normal ); vec4 mv = modelViewMatrix * vec4( position, 1. ); vV = - mv.xyz; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `uniform float uTime; uniform sampler2D uNoise; varying vec2 vU; varying vec3 vN, vV;
        void main(){ float c = pow( abs( dot( normalize( vN ), normalize( vV ) ) ), 2.2 ); float s = texture2D( uNoise, vec2( vU.x * 3., vU.y * .12 - uTime * .006 ) ).g * .6 + texture2D( uNoise, vec2( vU.x * 7. + uTime * .008, .3 ) ).r * .5;
          float a = c * smoothstep( 1., .55, vU.y ) * mix( 1.25, .5, vU.y ) * smoothstep( .3, .8, s ); gl_FragColor = vec4( vec3( 1., .66, .24 ) * a * .34, 1. );
          #include <colorspace_fragment>
        }` });
    const o = new THREE.Mesh(cone, m); o.position.copy(BEAM_A); o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize()); o.renderOrder = 5; o.name = 'sunbeam'; room.group.add(o); }

  const fairy = new THREE.Group(); room.group.add(fairy);
  {
    const bit = (g0: THREE.BufferGeometry, col: (x: number, y: number) => V3) => { const g = g0.index ? g0.toNonIndexed() : g0, p = g.attributes.position, c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) c.set(col(p.getX(i), p.getY(i)), i * 3); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g; };
    const parts = [bit(new THREE.SphereGeometry(.13, 18, 14), (x, y) => { const k = smooth(-.13, .13, y * .7 - x * .3); return [mix(.95, 1.35, k), mix(.42, .92, k), mix(.012, .12, k)]; })];
    for (const e of [-1, 1]) parts.push(bit(new THREE.SphereGeometry(.021, 8, 6).scale(1, 1.3, .6).translate(e * .044, .022, .123), () => [.03, .012, .006]), bit(new THREE.SphereGeometry(.006, 6, 4).translate(e * .044 + .007, .034, .138), () => [1.4, 1.4, 1.4]), bit(new THREE.CircleGeometry(.019, 10).translate(0, 0, .127).rotateY(e * .6).rotateX(.18), () => [1, .2, .12]));
    parts.push(bit(new THREE.TorusGeometry(.042, .0075, 5, 12, Math.PI * .8).rotateZ(Math.PI * 1.1).translate(0, -.012, .123), () => [.12, .02, .01]));
    fairy.add(new THREE.Mesh(mergeGeometries(parts, false)!, new THREE.MeshBasicMaterial({ vertexColors: true })));
  }
  const flight = new THREE.CatmullRomCurve3(([[3.05, .95, 16.6], [3.8, 1.9, 12], [5.2, 3.9, 7.6], [3, 3.4, 1.5], [1, 4.6, -3.2], [-3.4, 4.6, -1.6], [-7, 5.2, 3], [-10.4, 6.6, 3.6], [-13.6, 4.8, 8], [-8, 3, 11], [-4, 1.8, 14.5], [0, 1.3, 18]] as V3[]).map(q => new THREE.Vector3(...q)), true);
  const wingT = paint('cave wing', 128, 256, (g) => { const q = g.createLinearGradient(0, 256, 0, 0); q.addColorStop(0, 'rgba(255,214,120,1)'); q.addColorStop(1, 'rgba(255,250,220,.55)'); g.fillStyle = q; g.beginPath(); g.moveTo(64, 250); g.bezierCurveTo(8, 190, 2, 40, 62, 8); g.bezierCurveTo(124, 30, 124, 190, 64, 250); g.fill(); g.strokeStyle = 'rgba(255,255,255,.95)'; g.lineWidth = 4; g.stroke(); g.lineWidth = 2; for (const [x, y] of [[30, 70], [64, 30], [98, 76], [24, 140]]) { g.beginPath(); g.moveTo(64, 246); g.quadraticCurveTo(64, 140, x, y); g.stroke(); } }, { repeat: false });
  const wingM = new THREE.MeshBasicMaterial({ map: wingT, transparent: true, depthWrite: false, side: THREE.DoubleSide, opacity: .85 }), wings: THREE.Mesh[] = [];
  for (const [side, up, size] of [[-1, .55, .42], [1, .55, .42], [-1, 1.75, .28], [1, 1.75, .28]] as const) { const w = new THREE.Mesh(new THREE.PlaneGeometry(size * .48, size).translate(0, size / 2 + .05, 0), wingM); w.rotation.z = -side * up; w.userData = { side, up }; fairy.add(w); wings.push(w); }
  const halo = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const q = c.getContext('2d')!, g = q.createRadialGradient(64, 64, 2, 64, 64, 63); g.addColorStop(0, 'rgba(255,236,170,1)'); g.addColorStop(.25, 'rgba(255,190,60,.45)'); g.addColorStop(1, 'rgba(255,170,40,0)'); q.fillStyle = g; q.fillRect(0, 0, 128, 128); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); })(); halo.scale.setScalar(1.3); fairy.add(halo);

  const shade = new THREE.Mesh(new THREE.CircleGeometry(.42, 20).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x050518, transparent: true, opacity: .42, depthWrite: false })); shade.visible = false; shade.renderOrder = 1; room.group.add(shade);
  const poolT = paint('cave his light', 64, 64, (g) => { const q = g.createRadialGradient(32, 32, 3, 32, 32, 31); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(.4, 'rgba(255,255,255,.55)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); }, { repeat: false });
  const his = new THREE.Mesh(new THREE.CircleGeometry(1.9, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: poolT, color: 0x8a7a66, transparent: true, opacity: .2, depthWrite: false, blending: THREE.AdditiveBlending })); his.visible = false; his.renderOrder = 1; room.group.add(his);

  return {
    near: [room.group, tun.group],
    update(t: number, _dt: number, who: THREE.Vector3) {
      flight.getPointAt((((t - 12) / 75) % 1 + 1) % 1, fairy.position); fairy.position.x += Math.sin(t * .9) * .22; fairy.position.y += Math.sin(t * 1.9) * .11; fairy.position.z += Math.cos(t * .73) * .22; fairy.lookAt(ctx.camera.position);
      for (const w of wings) { const f = Math.sin(t * 17 + w.userData.up) * .55; w.rotation.y = w.userData.side * (.25 + f); }
      const x = who.x - S.x, z = who.z - S.z; shade.visible = Math.abs(who.y - S.y) < 4 && sd(PLAN, x, z) > 0; his.visible = shade.visible; if (shade.visible) { shade.position.set(x, H(x, z) + .11, z); his.position.set(x, H(x, z) + .125, z); }
    },
  };
}

const place: PlaceModule = {
  views: {
    main: { pos: at(0, 1.72, 24), look: at(0, 1.09, 14), fov: 44.5, mood: 'cave' },
    crystals: { pos: at(-.6, 2.1, 9.6), look: at(-11, 4.6, -.5), fov: 62, mood: 'cave' },
    pool: { pos: at(0, 1.3, 14), look: at(10, 1.6, 6), fov: 62, mood: 'cave' },
    wall: { pos: at(-1, 2.1, 8), look: at(2, 3.2, -5), fov: 62, mood: 'cave' },
    exit: { pos: at(-4.5, 1.25, -9), look: at(-5.6, 2.2, -21), fov: 60, mood: 'cave' },
    back: { pos: at(-6, 2.2, -5), look: at(3, 2.4, 18), fov: 65, mood: 'cave' },
    tunnel: { pos: at(2.3, 1.45, 49), look: at(1, 1.3, 36), fov: 62, mood: 'cave' },
    narrow: { pos: at(-.9, 1.5, 68), look: at(-.5, 1.3, 55), fov: 60, mood: 'cave' },
    door: { pos: at(.4, 1.5, 106), look: at(0, 2, 90), fov: 58, mood: 'day' },
    mouth: { pos: at(0, 1.5, 92), look: at(.6, 1.3, 72), fov: 60, mood: 'cave' },
  },
  build,
};
export default place;
