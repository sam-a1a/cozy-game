import * as THREE from 'three';
import { toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Ctx, PlaceModule, V3 } from '../core/ctx';
import { PLACES } from '../core/map';
import { noise } from '../core/terrain';
import { Batch, paintMat, shinyMat, softBox } from '../kit/build';
import { paint, rgb, sign, tiles, wood } from '../kit/paint';
import { STREET, bandGeo, loft, markGeo, markMat, markPlane, rough, streetMat, weed, type Body, type Mark } from './road';

const S = PLACES.square, Y = S.y;
const IX = -1, IZ = -5, R0 = 8.5, R1 = 15.2;
const PX = -1.3, PZ = -2.7, PF = .6, CX = -2.6, CZ = -23.6;
const PI = Math.PI, clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

const segD = (x: number, z: number, L: number[][]) => { let d = 1e9; for (let i = 0; i + 1 < L.length; i++) { const [ax, az] = L[i], dx = L[i + 1][0] - ax, dz = L[i + 1][1] - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)); d = Math.min(d, Math.hypot(x - ax - dx * t, z - az - dz * t)); } return d; };
const boxD = (x: number, z: number, x0: number, z0: number, x1: number, z1: number) => { const dx = Math.max(x0 - x, x - x1), dz = Math.max(z0 - z, z - z1); return Math.hypot(Math.max(dx, 0), Math.max(dz, 0)) + Math.min(Math.max(dx, dz), 0); };
const smin = (a: number, b: number, k: number) => { const h = clamp(.5 + .5 * (b - a) / k); return b + (a - b) * h - k * h * (1 - h); };
const WEST = [[-52, 7.64], [-44, 4], [-37, .8], [-29, -.1], [-13, -.6]], EAST = [[52, 3.1], [44, 2], [38, 1.25], [30, 2.7], [18, 3.3], [11, .8]];
const beyond = (x: number, z: number) => Math.max((x + 44) * -.91 + (z - 4) * .414, (x - 44) * .991 + (z - 2) * .135);
const PLAZAS: [number, number, number, number][] = [[10, -17.5, 17.4, -3], [-10.5, -24, 5.5, -17], [-20, 8.5, -6, 23], [6, 9, 11, 23], [-20.4, -26, -9, -13.5], [17, -5, 26.5, -.5]];
const road = (x: number, z: number) => { const r = Math.hypot(x - IX, z - IZ); let d = Math.max(R0 - r, r - R1); d = smin(d, boxD(x, z, -5.5, 6.5, 5.5, 37), 3); d = smin(d, segD(x, z, WEST) - 3.5, 3); d = smin(d, segD(x, z, EAST) - 3.5, 3); return Math.max(d, R0 - r); };
const walkway = (x: number, z: number) => { const d = road(x, z); let p = d - 2.2; for (const q of PLAZAS) p = Math.min(p, boxD(x, z, ...q)); return Math.max(-d, p, R0 + .01 - Math.hypot(x - IX, z - IZ), beyond(x, z)); };

const blocks = () => paint('square blocks', 512, 512, (g, w, h, rnd) => {
  g.fillStyle = '#b9ab98'; g.fillRect(0, 0, w, h); const rows = 8, rh = h / rows;
  for (let r = 0; r < rows; r++) { const n = 3 + Math.floor(rnd() * 2), off = r % 2 ? w / n / 2 : 0, ks = Array.from({ length: n }, () => .9 + rnd() * .14); for (let i = -1; i <= n; i++) { const x = i * w / n + off, W = w / n, k = ks[(i + n) % n]; g.fillStyle = rgb(0xeae3d6, k); g.beginPath(); g.roundRect(x + 2.5, r * rh + 2.5, W - 5, rh - 5, 9); g.fill(); g.fillStyle = 'rgba(255,250,235,.45)'; g.fillRect(x + 7, r * rh + 4, W - 14, 5); g.fillStyle = 'rgba(90,60,40,.14)'; g.fillRect(x + 7, r * rh + rh - 10, W - 14, 5); } }
  blot(g, w, h, rnd);
}, { metres: 1.6 });

type G = CanvasRenderingContext2D;
type Reg = [number, number, number, number];
const REG: Record<string, Reg> = { names: [0, 0, 1024, 512], shop: [0, 512, 640, 160], cafe: [0, 672, 640, 128], advert: [640, 512, 384, 288], radio: [0, 800, 256, 96], ready: [256, 800, 256, 96], cloth: [512, 800, 512, 224], clock: [0, 896, 128, 128], post: [128, 896, 128, 64], flour: [256, 896, 128, 128], game: [384, 896, 128, 128] };
const NAMES = 'Mahmoud Rima Adnan NADER Salma Hasan Layla Omar Yara Khalil Dima Sami Nour Fares Huda Tariq Amal Ziad Maha Bassel Rana Walid Lina Ghassan Sahar Majd Abeer Issa Reem Karim Wafa Jamil Dalal Anas Suha Marwan Hanan Qusai Nawal Ramzi Ola'.split(' ');
const atlas = () => sign('square', 1024, 1024, (g, _w, _h, rnd) => {
  const text = (s: string, x: number, y: number, size: number, col: string, max = 2000, font = 'bold', face = 'Georgia, serif') => { g.font = `${font} ${size}px ${face}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = col; g.fillText(s, x, y, max); };
  const at = (k: string, fn: (w: number, h: number) => void) => { const [x, y, w, h] = REG[k]; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x, y); fn(w, h); g.restore(); };
  const planks = (w: number, h: number, c: number, n: number) => { for (let i = 0; i < n; i++) { g.fillStyle = rgb(c, .86 + rnd() * .26); g.fillRect(0, i * h / n, w, h / n + 1); g.fillStyle = 'rgba(30,12,4,.55)'; g.fillRect(0, i * h / n, w, 3); for (let k = 0; k < 14; k++) { g.strokeStyle = `rgba(40,18,6,${.08 + rnd() * .14})`; g.lineWidth = 1 + rnd() * 2; const y = i * h / n + rnd() * h / n, a = rnd() * w; g.beginPath(); g.moveTo(a, y); g.bezierCurveTo(a + 60, y + 4, a + 130, y - 4, a + 190, y); g.stroke(); } } };
  const frame = (w: number, h: number, c: string, t = 8) => { g.strokeStyle = c; g.lineWidth = t; g.strokeRect(t, t, w - 2 * t, h - 2 * t); };
  at('names', (w, h) => { planks(w, h, 0x8a5530, 7); frame(w, h, '#e0b860', 7); text('OUR PEOPLE WHO WORK FAR AWAY', w / 2, 42, 40, '#ffe9bd', w - 80);
    for (let i = 0; i < 41; i++) { const x = 26 + (i % 7) * 139, y = 80 + Math.floor(i / 7) * 71, n = NAMES[i], gold = n === 'NADER'; if (gold) { const q = g.createRadialGradient(x + 66, y + 20, 4, x + 66, y + 20, 90); q.addColorStop(0, 'rgba(255,244,170,.95)'); q.addColorStop(1, 'rgba(255,220,120,0)'); g.fillStyle = q; g.fillRect(x - 24, y - 56, 180, 150); }
      g.fillStyle = gold ? '#ffe27a' : '#f0e0bc'; g.beginPath(); g.roundRect(x, y, 132, 38, 8); g.fill(); g.fillStyle = 'rgba(90,55,20,.25)'; g.fillRect(x + 3, y + 30, 126, 6); text(n, x + 66, y + 20, 25, gold ? '#8a4a00' : '#4a2c16', 120);
      g.strokeStyle = '#e8b648'; g.lineWidth = 4; g.beginPath(); g.arc(x + 66, y + 48, 6, -1.6, 2.4); g.stroke();
      if (!gold && rnd() < .85) { g.strokeStyle = ['#c8402c', '#2e6ea8', '#3f8a4a', '#d98e1c', '#8a4a9a'][i % 5]; g.lineWidth = 3; g.beginPath(); g.moveTo(x + 66, y + 53); g.quadraticCurveTo(x + 60 + rnd() * 14, y + 61, x + 62 + rnd() * 10, y + 68); g.stroke(); } } });
  at('shop', (w, h) => { planks(w, h, 0x2f6f7a, 3); frame(w, h, '#f3dfae'); text('UMM FADI', w / 2, 62, 76, '#fff0c8'); text('flour  -  pillows  -  pots  -  thread  -  everything', w / 2, 122, 28, '#ffd27a', w - 50, 'italic bold'); });
  at('cafe', (w, h) => { planks(w, h, 0x7a3a2a, 3); frame(w, h, '#e8c47c'); text("YUSUF'S  COFFEE & TEA", w / 2, h / 2 + 4, 52, '#ffe9c0', w - 70); });
  at('advert', (w, h) => { g.fillStyle = '#2f6a50'; g.fillRect(0, 0, w, h); blot(g, w, h, rnd); frame(w, h, '#e9dcae', 10); text('HATS WASHED', w / 2, 48, 44, '#fff2c4'); text('& PRESSED', w / 2, 92, 40, '#fff2c4');
    for (const [x, c, k] of [[90, 0xc8503a, 1], [200, 0xe0a63c, 1.25], [300, 0x3f78a8, .95]] as const) { const y = 185; g.fillStyle = rgb(c); g.beginPath(); g.ellipse(x, y + 12, 52 * k, 16 * k, 0, 0, 7); g.fill(); g.beginPath(); g.roundRect(x - 30 * k, y - 36 * k, 60 * k, 48 * k, [28 * k, 28 * k, 6, 6]); g.fill(); g.fillStyle = 'rgba(30,20,20,.5)'; g.fillRect(x - 30 * k, y - 4, 60 * k, 9); g.fillStyle = 'rgba(255,255,255,.25)'; g.beginPath(); g.ellipse(x - 10 * k, y - 22 * k, 9 * k, 5 * k, -.6, 0, 7); g.fill(); }
    text('ask inside, by the flour', w / 2, 250, 27, '#ffd98c', w - 40, 'italic bold'); for (let i = 0; i < 300; i++) { g.fillStyle = `rgba(210,190,160,${rnd() * .3})`; g.fillRect(rnd() * w, rnd() * h, 2 + rnd() * 7, 2 + rnd() * 3); } });
  at('radio', (w, h) => { planks(w, h, 0xc89a5c, 3); text('RADIO HIND', w / 2, h / 2 + 2, 37, '#7a1f16', w - 20, 'bold', 'Courier New, monospace'); });
  at('ready', (w, h) => { g.fillStyle = '#c9a06a'; g.fillRect(0, 0, w, h); blot(g, w, h, rnd); g.save(); g.translate(w / 2, h / 2); g.rotate(-.04); text('ALMOST', 0, -18, 36, '#2c2420', w - 30, 'bold', 'Marker Felt, Comic Sans MS, cursive'); text('REPAIRED', 0, 22, 36, '#2c2420', w - 30, 'bold', 'Marker Felt, Comic Sans MS, cursive'); g.restore(); });
  at('cloth', (w, h) => { const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#4f9ad8'); q.addColorStop(1, '#cfe9ee'); g.fillStyle = q; g.fillRect(0, 0, w, h);
    g.fillStyle = '#ffd23c'; g.beginPath(); g.arc(98, 66, 38, 0, 7); g.fill(); g.strokeStyle = '#ffd23c'; g.lineWidth = 8; g.lineCap = 'round'; for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; g.beginPath(); g.moveTo(98 + Math.cos(a) * 46, 66 + Math.sin(a) * 46); g.lineTo(98 + Math.cos(a) * 60, 66 + Math.sin(a) * 60); g.stroke(); } g.fillStyle = '#7a3c10'; for (const x of [86, 110]) { g.beginPath(); g.arc(x, 60, 4, 0, 7); g.fill(); } g.strokeStyle = '#7a3c10'; g.lineWidth = 4; g.beginPath(); g.arc(98, 72, 14, .3, 2.8); g.stroke();
    for (const [x, y, r] of [[220, 50, 24], [252, 42, 30], [286, 52, 22]]) { g.fillStyle = '#fff'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
    for (const [c, y, a] of [['#7fae4c', 150, 0], ['#5d9440', 178, 2]] as const) { g.fillStyle = c; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 16) g.lineTo(x, y + Math.sin(x / 70 + a) * 22); g.lineTo(w, h); g.fill(); }
    g.fillStyle = g.strokeStyle = '#f4f0e6'; for (const [x, y] of [[350, 118], [430, 92]]) { g.lineWidth = 8; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 62); g.stroke(); g.lineWidth = 7; for (let i = 0; i < 3; i++) { const a = i * 2.094 - 1.3; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * 36, y + Math.sin(a) * 36); g.stroke(); } }
    g.fillStyle = '#c8402c'; g.beginPath(); g.ellipse(180, 178, 34, 24, 0, PI, 0); g.fill(); g.fillStyle = '#f4ead0'; g.fillRect(170, 178, 20, 28); for (const [x, y] of [[166, 166], [188, 160], [200, 172]]) { g.beginPath(); g.arc(x, y, 4, 0, 7); g.fill(); } text('THE SUN AND THE MUSHROOM', w / 2, h - 16, 24, '#fff6d8', w - 30); });
  at('clock', (w, h) => { g.fillStyle = '#c9a868'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff6e0'; g.beginPath(); g.arc(64, 64, 57, 0, 7); g.fill(); g.strokeStyle = '#5a3c20'; g.lineWidth = 3; g.beginPath(); g.arc(64, 64, 57, 0, 7); g.stroke(); const R = ['XII', 'III', 'III', 'VII', 'VI', 'VI', 'IX', 'X', 'II', 'XI', 'I', 'V']; for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283 - PI / 2; text(R[i], 64 + Math.cos(a) * 44, 64 + Math.sin(a) * 44, 13, '#3a2414'); } });
  at('post', (w, h) => { g.fillStyle = '#f2e6c4'; g.fillRect(0, 0, w, h); frame(w, h, '#1f4f8a', 4); text('LETTERS', w / 2, h / 2 + 2, 27, '#1f4f8a', w - 14); });
  at('flour', (w, h) => { g.fillStyle = '#e9ddc0'; g.fillRect(0, 0, w, h); blot(g, w, h, rnd); g.strokeStyle = '#b0502c'; g.lineWidth = 5; g.beginPath(); g.arc(64, 64, 48, 0, 7); g.stroke(); text('FLOUR', 64, 66, 27, '#b0502c', 90); text('the good one', 64, 90, 13, '#7a3a20', 80, 'italic'); });
  at('game', (w, h) => { g.fillStyle = '#c28b52'; g.fillRect(0, 0, w, h); for (let i = 0; i < 6; i++) for (const s of [0, 1]) { g.fillStyle = (i + s) % 2 ? '#7a2e1c' : '#f2deb4'; g.beginPath(); const x = 8 + i * 19; g.moveTo(x, s ? h - 6 : 6); g.lineTo(x + 8, s ? 78 : 50); g.lineTo(x + 16, s ? h - 6 : 6); g.fill(); } g.fillStyle = '#5a321a'; g.fillRect(61, 0, 6, h); frame(w, h, '#5a321a', 3); });
});
function blot(g: G, w: number, h: number, rnd: () => number) { for (let i = 0; i < 24; i++) { const x = rnd() * w, y = rnd() * h, r = 20 + rnd() * 60, q = g.createRadialGradient(x, y, 0, x, y, r), c = rnd() < .5 ? '40,20,0' : '255,250,230'; q.addColorStop(0, `rgba(${c},.14)`); q.addColorStop(1, `rgba(${c},0)`); g.fillStyle = q; g.fillRect(x - r, y - r, 2 * r, 2 * r); } }

let low = false;
class Frame {
  M: THREE.Matrix4;
  constructor(public b: Batch, p: V3 = [0, 0, 0], r: V3 | number = 0, parent?: THREE.Matrix4) { this.M = new THREE.Matrix4().compose(v3(...p), new THREE.Quaternion().setFromEuler(typeof r === 'number' ? new THREE.Euler(0, r, 0) : new THREE.Euler(...r)), v3(1, 1, 1)); if (parent) this.M.premultiply(parent); }
  sub(p: V3, r: V3 | number = 0) { return new Frame(this.b, p, r, this.M); }
  geo(m: THREE.Material, g: THREE.BufferGeometry, p: V3 = [0, 0, 0], r: V3 = [0, 0, 0], tint = 0xffffff, s: V3 = [1, 1, 1]) { const q = new THREE.Matrix4().compose(v3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), v3(...s)).premultiply(this.M); this.b.put(m, g, q, tint); return this; }
  box(m: THREE.Material, w: number, h: number, d: number, p: V3, r: V3 = [0, 0, 0], tint = 0xffffff, bev = .02, metres?: number) { const k = 1 / (metres ?? (m as any).map?.userData.metres ?? 1), thin = bev <= .015 || Math.min(w, h, d) < .07 || Math.max(w, h, d) < (low ? 3 : 1.75) || Math.max(w, t2(w, h, d)) < .075; return this.geo(m, scaleUv(thin ? new THREE.BoxGeometry(w, h, d) : softBox(w, h, d, bev), k), p, r, tint); }
  bit(m: THREE.Material, w: number, h: number, d: number, p: V3, r: V3 = [0, 0, 0], tint = 0xffffff) { return this.geo(m, new THREE.BoxGeometry(w, h, d), p, r, tint); }
  cyl(m: THREE.Material, r0: number, r1: number, h: number, p: V3, r: V3 = [0, 0, 0], tint = 0xffffff, n = 8) { return this.geo(m, new THREE.CylinderGeometry(r1, r0, h, low ? Math.min(n, 6) : n), p, r, tint); }
  lathe(m: THREE.Material, pts: number[][], p: V3, tint = 0xffffff, n = 14, r: V3 = [0, 0, 0], s: V3 = [1, 1, 1]) { return this.geo(m, new THREE.LatheGeometry(pts.map(q => new THREE.Vector2(q[0], q[1])), low ? Math.max(5, Math.round(n * .6)) : n), p, r, tint, s); }
  ball(m: THREE.Material, rad: number, p: V3, tint = 0xffffff, s: V3 = [1, 1, 1], det = 1, r: V3 = [0, 0, 0]) { return this.geo(m, round(rad, rad < .12 ? 0 : low ? Math.min(det, rad < .5 ? 0 : 1) : det), p, r, tint, s); }
  tube(m: THREE.Material, pts: V3[], rad: number, tint = 0xffffff, seg = 10, n = 4, closed = false) { return this.geo(m, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(q => v3(...q)), closed, 'catmullrom', .4), low ? Math.ceil(seg * .6) : seg, rad, low ? 3 : n, closed), [0, 0, 0], [0, 0, 0], tint); }
  torus(m: THREE.Material, R: number, r: number, p: V3, rot: V3 = [0, 0, 0], tint = 0xffffff, n = 12, arc = PI * 2, k = 4) { return this.geo(m, new THREE.TorusGeometry(R, r, low ? 3 : k, low ? Math.ceil(n * .65) : n, arc), p, rot, tint); }
  bar(m: THREE.Material, a: V3, b: V3, w: number, t = w, tint = 0xffffff, bev = .01) { const A = v3(...a), d = v3(...b).sub(A), L = d.length(), q = new THREE.Quaternion().setFromUnitVectors(v3(0, 1, 0), d.normalize()), e = new THREE.Euler().setFromQuaternion(q), c = A.addScaledVector(d, L / 2); return this.box(m, w, L, t, [c.x, c.y, c.z], [e.x, e.y, e.z], tint, bev); }
  pic(m: THREE.Material, k: string, w: number, h: number, p: V3, r: V3 = [0, 0, 0], g: THREE.BufferGeometry = new THREE.PlaneGeometry(w, h), tint = 0xffffff) { const [x, y, W, H] = REG[k], u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, (x + u.getX(i) * W) / 1024, 1 - (y + (1 - u.getY(i)) * H) / 1024); return this.geo(m, g, p, r, tint); }
  at(x: number, z: number, y = 0): V3 { const q = v3(x, y, z).applyMatrix4(this.M); return [q.x, q.y, q.z]; }
}
const t2 = (a: number, b: number, c: number) => a + b + c - Math.max(a, b, c) - Math.min(a, b, c);
const scaleUv = (g: THREE.BufferGeometry, k: number) => { const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * k, u.getY(i) * k); return g; };
const rounds = new Map<string, THREE.BufferGeometry>();
function round(r: number, det: number) { const k = r + ' ' + det; let g = rounds.get(k); if (!g) { g = det === 0 ? smoothIco(r, r < .1) : det === 1 ? new THREE.SphereGeometry(r, 8, 6) : new THREE.SphereGeometry(r, 18, 12); rounds.set(k, g); } return g; }
function smoothIco(r: number, tiny = false) { const g = tiny ? new THREE.OctahedronGeometry(r, 0) : new THREE.IcosahedronGeometry(r, 0), p = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < p.count; i++) n.setXYZ(i, p.getX(i) / r, p.getY(i) / r, p.getZ(i) / r); return g; }
function kerbStone(w: number) { const s = new THREE.Shape(), x = w / 2; [[-x, -.1], [x, -.1], [x, .05], [x - .05, .1], [-x + .05, .1], [-x, .05]].forEach((p, i) => i ? s.lineTo(p[0], p[1]) : s.moveTo(p[0], p[1])); const g = new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false }); g.translate(0, 0, -.5); g.rotateY(Math.PI / 2); return g; }
function shade(g: THREE.BufferGeometry, k0 = .7, k1 = 1.08) { const p = g.attributes.position; g.computeBoundingBox(); const a = g.boundingBox!.min.y, b = g.boundingBox!.max.y, C = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const k = k0 + (k1 - k0) * ((p.getY(i) - a) / (b - a || 1)); C[i * 3] = C[i * 3 + 1] = C[i * 3 + 2] = k; } g.setAttribute('color', new THREE.BufferAttribute(C, 3)); return g; }
function bone(pts: V3[], rad: (t: number) => number, seg = 14, n = 7) {
  const c = new THREE.CatmullRomCurve3(pts.map(q => v3(...q))), f = c.computeFrenetFrames(seg, false), P: number[] = [], U: number[] = [], I: number[] = [], p = v3();
  for (let i = 0; i <= seg; i++) { const t = i / seg, m = c.getPointAt(t), r = rad(t); for (let j = 0; j <= n; j++) { const a = j / n * PI * 2; p.copy(m).addScaledVector(f.normals[i], Math.cos(a) * r).addScaledVector(f.binormals[i], Math.sin(a) * r); P.push(p.x, p.y, p.z); U.push(j / n, t); if (i && j) { const q = i * (n + 1) + j; I.push(q - n - 2, q - 1, q - n - 1, q - n - 1, q - 1, q); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); return g;
}
function sculpt(f: (x: number, y: number, z: number) => number, lo: V3, hi: V3, h: number) {
  const nx = Math.ceil((hi[0] - lo[0]) / h), ny = Math.ceil((hi[1] - lo[1]) / h), nz = Math.ceil((hi[2] - lo[2]) / h), W = nx + 1, H = ny + 1, V = new Float32Array(W * H * (nz + 1)), cell = new Int32Array(nx * ny * nz).fill(-1), P: number[] = [], N: number[] = [], I: number[] = [];
  for (let k = 0; k <= nz; k++) for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) V[(k * H + j) * W + i] = f(lo[0] + i * h, lo[1] + j * h, lo[2] + k * h);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    let sx = 0, sy = 0, sz = 0, n = 0;
    for (let c = 0; c < 8; c++) for (const bit of [1, 2, 4]) { if (c & bit) continue; const d = c | bit, a = V[((k + (c >> 2 & 1)) * H + j + (c >> 1 & 1)) * W + i + (c & 1)], b = V[((k + (d >> 2 & 1)) * H + j + (d >> 1 & 1)) * W + i + (d & 1)]; if ((a < 0) === (b < 0)) continue; const t = a / (a - b); sx += (c & 1) + (bit === 1 ? t : 0); sy += (c >> 1 & 1) + (bit === 2 ? t : 0); sz += (c >> 2 & 1) + (bit === 4 ? t : 0); n++; }
    if (!n) continue; const x = lo[0] + (i + sx / n) * h, y = lo[1] + (j + sy / n) * h, z = lo[2] + (k + sz / n) * h, e = h * .5;
    cell[(k * ny + j) * nx + i] = P.length / 3; P.push(x, y, z); const g = v3(f(x + e, y, z) - f(x - e, y, z), f(x, y + e, z) - f(x, y - e, z), f(x, y, z + e) - f(x, y, z - e)).normalize(); N.push(g.x, g.y, g.z);
  }
  const C = (i: number, j: number, k: number) => cell[(k * ny + j) * nx + i], quad = (a: number, b: number, c: number, d: number, flip: boolean) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; flip ? I.push(a, c, b, a, d, c) : I.push(a, b, c, a, c, d); };
  for (let k = 0; k <= nz; k++) for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const a = V[(k * H + j) * W + i] < 0;
    if (i < nx && j && k && j < ny && k < nz && a !== V[(k * H + j) * W + i + 1] < 0) quad(C(i, j - 1, k - 1), C(i, j, k - 1), C(i, j, k), C(i, j - 1, k), !a);
    if (j < ny && i && k && i < nx && k < nz && a !== V[(k * H + j + 1) * W + i] < 0) quad(C(i - 1, j, k - 1), C(i - 1, j, k), C(i, j, k), C(i, j, k - 1), !a);
    if (k < nz && i && j && i < nx && j < ny && a !== V[((k + 1) * H + j) * W + i] < 0) quad(C(i - 1, j - 1, k), C(i, j - 1, k), C(i, j, k), C(i - 1, j, k), !a); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3 * 2), 2)); g.setIndex(I); return g;
}
function hull(s: THREE.Shape, w: number, bev: number) { const g = new THREE.ExtrudeGeometry(s, { depth: w - 2 * bev, bevelThickness: bev, bevelSize: bev, bevelOffset: -bev, bevelSegments: 3, curveSegments: 10 }); g.translate(0, 0, -(w - 2 * bev) / 2); return toCreasedNormals(g, PI / 4); }
const poly = (pts: number[][]) => { const s = new THREE.Shape(); pts.forEach((p, i) => i ? s.lineTo(p[0], p[1]) : s.moveTo(p[0], p[1])); s.closePath(); return s; };

function build(ctx: Ctx) {
  low = ctx.quality === 0;
  const rnd = ctx.random(4211), pick = <T>(a: T[]) => a[Math.floor(rnd() * a.length)], R = (a: number, b: number) => a + rnd() * (b - a), solid = ctx.solid, marks = ctx.marks;
  const near = new Batch(ctx.scene, 'square', [S.x, Y, S.z]), far = new Batch(ctx.scene, 'square-far', [S.x, Y, S.z]), flat = new Batch(ctx.scene, 'square-ground', [S.x, Y, S.z]);
  const tStone = blocks(), tPlas = rough(), tWood = wood(0xe6d5ba, 5, 1), tTile = tiles(0xe2dcd8, 8, 1.6), tPic = atlas();
  const AS = streetMat(), MK = markMat(), ST = paintMat({ map: tStone }), PL = paintMat({ map: tPlas }), WD = paintMat({ map: tWood }), TL = paintMat({ map: tTile, side: THREE.DoubleSide }), PIC = paintMat({ map: tPic }), C = paintMat({}), C2 = paintMat({ side: THREE.DoubleSide });
  const CAR = shinyMat({ rough: .34, metal: .12 }), GLASS = shinyMat({ rough: .08, metal: .55 }), METAL = shinyMat({ rough: .3, metal: .7 });
  const LAMP = paintMat({ glow: 0xffd48a, glowPower: .45 });
  const CLOTH = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  CLOTH.onBeforeCompile = s => { s.uniforms.uTime = ctx.uTime; s.uniforms.uWind = ctx.uWind; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime, uWind;').replace('#include <begin_vertex>', `#include <begin_vertex>
    { float w = sin( uTime * 2.3 + position.x * 2.1 + position.z * 1.7 ) * .65 + sin( uTime * 4.1 + position.x * 5.3 - position.z * 4.1 ) * .35; transformed += vec3( .05, .025, .07 ) * w * uv.x * uWind; }`); };
  const F = new Frame(near), L = new Frame(far), Q = new Frame(flat);
  const cloth = (f: Frame, pts: V3[], loose: number[], tint: number) => { const P: number[] = [], U: number[] = []; for (let i = 1; i + 1 < pts.length; i++) for (const k of [0, i, i + 1]) { P.push(...pts[k]); U.push(loose[k], 0); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.computeVertexNormals(); f.geo(CLOTH, g, [0, 0, 0], [0, 0, 0], tint); };
  const bunting = (a: V3, b: V3, sag: number, n = 0) => { const A = v3(...a), B = v3(...b), M = A.clone().add(B).multiplyScalar(.5); M.y -= sag * 2; const c = new THREE.QuadraticBezierCurve3(A, M, B), count = n || Math.round(A.distanceTo(B) / .42); F.geo(C, new THREE.TubeGeometry(c, 14, .012, 4), [0, 0, 0], [0, 0, 0], 0x4a3628); for (let i = 0; i < count; i++) { const p = c.getPoint((i + .2) / count), q = c.getPoint((i + .82) / count), m = p.clone().add(q).multiplyScalar(.5); cloth(F, [[p.x, p.y, p.z], [m.x, m.y - .34, m.z], [q.x, q.y, q.z]], [0, 1, 0], [0xd8452f, 0xf2b531, 0x2f86c4, 0xf4ecd6, 0x4f9c58][i % 5]); } };

  const kerbLines: number[][][] = [];
  const ramp = (x: number, z: number) => clamp(-beyond(x, z) / 7), lift = (x: number, z: number) => .052 + .088 * ramp(x, z);
  const onArm = (x: number, z: number) => Math.abs(x) > 28 && Math.min(segD(x, z, WEST), segD(x, z, EAST)) < 6;
  const surface = (f: (x: number, z: number) => number, y: (x: number, z: number) => number, tint: (x: number, z: number) => number, edge: (a: number[], b: number[]) => void) => {
    const s = .75, x0 = -47, z0 = -26, nx = 126, nz = 87, P: number[] = [], U: number[] = [], C: number[] = [], vals: number[] = [];
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) vals.push(f(x0 + i * s, z0 + j * s));
    const tri = (pts: number[][]) => { const k = tint(pts.reduce((a, p) => a + p[0], 0) / pts.length, pts.reduce((a, p) => a + p[1], 0) / pts.length); for (let q = 1; q + 1 < pts.length; q++) for (const p of [pts[0], pts[q], pts[q + 1]]) { P.push(p[0], y(p[0], p[1]), p[1]); U.push(p[0] / 4, p[1] / 4); C.push(k, k, k); } };
    for (let j = 0; j < nz; j++) { let run = -1; for (let i = 0; i <= nx; i++) { const x = x0 + i * s, z = z0 + j * s, o = j * (nx + 1) + i, c = i < nx ? [vals[o], vals[o + nx + 1], vals[o + nx + 2], vals[o + 1]] : [1, 1, 1, 1], inside = c.every(v => v <= 0);
      if (run >= 0 && (!inside || i % 2 === 0)) { tri([[x0 + run * s, z], [x0 + run * s, z + s], [x, z + s], [x, z]]); run = -1; }
      if (inside && run < 0) run = i; if (inside || c.every(v => v > 0)) continue; const K = [[x, z], [x, z + s], [x + s, z + s], [x + s, z]], out: number[][] = [], cut: number[][] = [];
      for (let k = 0; k < 4; k++) { const a = c[k], b = c[(k + 1) % 4]; if (a <= 0) out.push(K[k]); if ((a <= 0) !== (b <= 0)) { const t = a / (a - b), p = K[k], q = K[(k + 1) % 4], e = [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]; out.push(e); cut.push(e); } }
      tri(out); for (let k = 0; k + 1 < cut.length; k += 2) edge(cut[k], cut[k + 1]); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(P.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); return g;
  };
  const segs: number[][][] = [];
  Q.geo(AS, surface((x, z) => Math.max(road(x, z), beyond(x, z) - .25), () => .032, () => 1, (a, b) => { if (beyond((a[0] + b[0]) / 2, (a[1] + b[1]) / 2) < -.05) segs.push([a, b]); }), [0, 0, 0], [0, 0, 0], STREET.tar);
  Q.geo(AS, surface((x, z) => { const d = road(x, z); let p = d - 2.2; for (const q of PLAZAS) p = Math.min(p, boxD(x, z, ...q)); return Math.max(-d, p, R0 + .01 - Math.hypot(x - IX, z - IZ), beyond(x, z) - .3); }, lift, (x, z) => onArm(x, z) ? 1 : .93 + noise(Math.floor((x + 47) / 1.5) * 1.7, Math.floor((z + 26) / 1.5) * 3.1) * .15, (a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz), x = (a[0] + b[0]) / 2, z = (a[1] + b[1]) / 2; if (l < .02 || road(x, z) < .15) return; Q.geo(C2, new THREE.PlaneGeometry(l + .02, .15), [x, lift(x, z) - .074, z], [0, Math.atan2(-dz, dx), 0], 0xa8948a); }), [0, 0, 0], [0, 0, 0], STREET.pave);
  solid.floorFn({ x0: -47, z0: -26, x1: 47, z1: 38 }, (x, z) => walkway(x, z) <= 0 ? Y + lift(x, z) : null);
  const slab = (x: number, z: number) => lift(x, z) + .008;
  const joint = (pts: number[][], w = .09) => Q.geo(MK, bandGeo('joint', pts, w, slab, R(0, 8)));
  for (const along of [0, 1]) for (let k = 0; k < (along ? 44 : 63); k++) { const fixed = (along ? -26 : -47) + k * 1.5, end = along ? 47 : 39; let run: number[][] = []; const flush = () => { if (run.length > 1) joint(run); run = []; };
    for (let t = along ? -47 : -26; t <= end; t += .5) { const x = along ? t : fixed, z = along ? fixed : t; if (walkway(x, z) < -.06 && !onArm(x, z)) { if (run.length > 1 && Math.hypot(run[run.length - 1][0] - run[run.length - 2][0], run[run.length - 1][1] - run[run.length - 2][1]) < .9) run[run.length - 1] = [x, z]; else run.push([x, z]); } else flush(); } flush(); }
  for (const arm of [WEST, EAST]) for (let i = 0; i + 1 < arm.length; i++) { const [ax, az] = arm[i], [bx, bz] = arm[i + 1], l = Math.hypot(bx - ax, bz - az), tx = (bx - ax) / l, tz = (bz - az) / l; for (let d = 0; d < l; d += 1.25) for (const side of [-1, 1]) { const at = (u: number, t: number) => [ax + tx * u - tz * t * side, az + tz * u + tx * t * side], m = at(d, 4.6); if (!onArm(m[0], m[1]) || walkway(m[0], m[1]) > -.3) continue; joint([at(d, 3.6), at(d, 4.65), at(d, 5.66)]); joint([at(d, 4.65), at(Math.min(l, d + 1.25), 4.65)], .08); } }
  { const key = (p: number[]) => Math.round(p[0] * 200) + ',' + Math.round(p[1] * 200), ends = new Map<string, number[]>(), used = new Set<number>(); segs.forEach((s, i) => s.forEach(p => { const k = key(p); (ends.get(k) ?? ends.set(k, []).get(k)!).push(i); }));
    const follow = (line: number[][]) => { for (;;) { const p = line[line.length - 1], n = ends.get(key(p))?.find(i => !used.has(i)); if (n === undefined) return; used.add(n); const [a, b] = segs[n]; line.push(key(a) === key(p) ? b : a); } };
    segs.forEach((s, i) => { if (used.has(i)) return; used.add(i); const line = [s[0], s[1]]; follow(line); line.reverse(); follow(line); kerbLines.push(line); });
    for (const line of kerbLines) { const len = [0]; for (let i = 1; i < line.length; i++) len.push(len[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1])); const total = len[len.length - 1], n = Math.max(1, Math.round(total / 1.25)), at = (d: number) => { let i = 1; while (i < len.length - 1 && len[i] < d) i++; const t = clamp((d - len[i - 1]) / (len[i] - len[i - 1] || 1)); return [line[i - 1][0] + (line[i][0] - line[i - 1][0]) * t, line[i - 1][1] + (line[i][1] - line[i - 1][1]) * t]; };
      for (let k = 0; k < n; k++) { const a = at(total * k / n + .015), b = at(total * (k + 1) / n - .015), dx = b[0] - a[0], dz = b[1] - a[1], x = (a[0] + b[0]) / 2, z = (a[1] + b[1]) / 2, isl = Math.hypot(x - IX, z - IZ) < R0 + .5; Q.geo(PL, kerbStone(isl ? .34 : .28), [x, -.02 + .11 * ramp(x, z) + R(-.008, .008), z], [0, Math.atan2(-dz, dx), 0], isl ? pick([0xf6e6c2, 0xefdcb6, 0xfaecce]) : new THREE.Color(STREET.kerb).multiplyScalar(R(.92, 1.07)).getHex(), [Math.hypot(dx, dz), 1, 1]); }
      const pts: number[][] = []; for (let d = 0; d < total; d += 1.1) pts.push(at(d)); pts.push(at(total));
      let side = 0; for (let i = 0; i + 1 < pts.length && !side; i++) { const [ax, az] = pts[i], [bx, bz] = pts[i + 1], l = Math.hypot(bx - ax, bz - az), nx = -(bz - az) / l, nz = (bx - ax) / l, p = road((ax + bx) / 2 + nx * .4, (az + bz) / 2 + nz * .4), m = road((ax + bx) / 2 - nx * .4, (az + bz) / 2 - nz * .4); if (Math.abs(p - m) > .3) side = p < m ? 1 : -1; }
      if (!side) continue; const off = pts.map((p, i) => { const a = pts[Math.max(0, i - 1)], c = pts[Math.min(pts.length - 1, i + 1)], l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1; return [p[0] - (c[1] - a[1]) / l * .4 * side, p[1] + (c[0] - a[0]) / l * .4 * side]; });
      Q.geo(MK, bandGeo('gutter', off, -side * .56, () => .041)); } }
  const curve = (pts: number[][], n: number) => new THREE.CatmullRomCurve3(pts.map(p => v3(p[0], 0, p[1]))).getPoints(n).map(p => [p.x, p.z]);
  const paintLine = (pts: number[][], w: number, tint: number, y = .046) => Q.geo(MK, bandGeo('line', pts, w, () => y, R(0, 8)), [0, 0, 0], [0, 0, 0], tint);
  paintLine(curve([[.35, 11.2], [.45, 13.6], [.8, 16], [1.35, 17.8], [1.5, 21], [.9, 26], [.2, 31], [0, 36]], 34), .42, STREET.yellow);
  for (const L2 of [[[-44, 4], [-37, .8], [-29, -.1], [-19, -.5]], [[44, 2], [38, 1.25], [30, 2.7], [20, 3.3]]]) { const pts = curve(L2, 48); for (let i = 1; i + 4 < pts.length; i += 9) paintLine(pts.slice(i, i + 5), .27, STREET.yellow); }
  for (let a = 1.9; a <= 4.4; a += .24) paintLine([0, .06, .12].map(d => [IX + Math.cos(a + d) * 11.9, IZ + Math.sin(a + d) * 11.9]), .22, STREET.white);
  paintLine([[7.6, 3.4], [8.9, 2.3], [10.2, 1.2]], .34, STREET.white); paintLine([[8.6, 5.4], [10, 4.2], [11.4, 3]], .34, STREET.white); paintLine([[5.2, -14.2], [6.4, -15.6], [7.6, -17]], .34, STREET.white);
  const lay = (k: Mark, x: number, z: number, w: number, d: number, a: number, y = .043) => Q.geo(MK, markGeo(k, x, z, w, d, a, () => y));
  lay('patch0', -4.6, 14.4, 3.4, 2.1, .12, .037); lay('patch1', 6.2, 7.8, 2.2, 1.6, -.5, .037); lay('patch1', -10.8, -9.4, 2.4, 1.4, .8, .037); lay('patch0', 9.8, -10.6, 2.6, 1.7, -.9, .037); lay('patch1', 3.6, 27.5, 1.9, 2.4, .05, .037);
  [[-2.6, 10.4, 2.4, .4], [3.4, 13.2, 2.1, 2.2], [-4.2, 18.6, 2.9, 4.0], [2.8, 23.4, 2.2, 1.1], [7.4, -.6, 2.3, 5.2], [-9.2, 1.4, 1.9, 2.9], [-6, -16.4, 2.5, .9], [3.8, -18.2, 2.0, 3.6], [-23, -1.4, 2.6, 1.7], [24, 3.6, 2.4, .2], [-1.8, 31, 2.6, 5.6]].forEach(([x, z, w, a], i) => lay(`crack${i % 4}` as Mark, x, z, w, w * .85, a, .045));
  lay('oil', -6.8, 7.6, 1.8, 1.3, .2, .041); lay('oil', -9.6, 5.4, 1.1, .9, 1.2, .041); lay('oil', 13.2, .6, 1.3, 1.1, 2, .041); lay('oil', -3, 21.5, .9, .7, .4, .041); lay('oil', 4.4, 17, .6, .6, 2.2, .041);
  lay('dust', -12, 2.5, 3.4, 2.4, .3, .0405); lay('dust', 10.5, 7.2, 3, 2.2, 1, .0405); lay('dust', -6, 30, 3.4, 2.6, 2, .0405); lay('dust', 12.4, -13.4, 2.8, 2.2, .5, .0405);
  for (const [pts, w] of [[[[-5.2, 30], [-4.6, 22], [-4.4, 17], [-5.6, 12], [-8.6, 9], [-11.5, 7.8]], 1.8], [[[2.8, 36], [3.2, 27], [3.6, 19], [3.4, 12], [1.6, 7], [-3, 3.6]], 1.75], [[[20, 3], [14, 3.6], [9.8, 1], [8.2, -3.4], [9.6, -9]], 1.8]] as [number[][], number][]) Q.geo(MK, bandGeo('tyre', curve(pts, 30), w, () => .044, R(0, 9), 9));
  for (const [x, z] of [[-3.2, 9.6], [9.5, -12]]) { Q.cyl(METAL, .5, .5, .02, [x, .03, z], [0, 0, 0], 0x5c564e, 22).torus(METAL, .34, .022, [x, .042, z], [PI / 2, 0, 0], 0x8d867a, 22).torus(METAL, .48, .03, [x, .04, z], [PI / 2, 0, 0], 0x77706a, 22); for (let i = -2; i <= 2; i++) Q.bit(METAL, .34 - Math.abs(i) * .05, .012, .035, [x, .045, z + i * .09], [0, 0, 0], 0x8d867a); }
  lay('shade', -.4, 10.2, 14.5, 6.4, .07, .052);
  const leafShape = () => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -.09, -.055, .018, 0, 0, 0, .09, 0, 0, -.09, 0, 0, .09, .055, .018, 0], 3)); g.computeVertexNormals(); return g; };
  const leaf = leafShape(), autumn = [0xe8a024, 0xd9701c, 0xc4481c, 0xf0c33c, 0xa8702c, 0x9a9a30], scatter = (x: number, z: number, s = 1) => Q.geo(C2, leaf, [x, road(x, z) < 0 ? .05 : walkway(x, z) <= 0 ? lift(x, z) + .012 : .02, z], [R(-.15, .15), R(0, 6.28), R(-.15, .15)], pick(autumn), [s * R(.7, 1.4), 1, s * R(.7, 1.3)]);
  for (const line of kerbLines) for (let i = 0; i < line.length; i += 2) if (rnd() < .3) for (let k = 0; k < 4; k++) scatter(line[i][0] + R(-.45, .45), line[i][1] + R(-.45, .45));
  for (let i = 0; i < 90; i++) scatter(R(-13, 12), R(-18, 27)); for (let i = 0; i < 90; i++) scatter(-4 + R(-1.4, 1.4), 12.5 + R(-1.2, 1.2), R(.8, 1.3));

  { const stoneG = new THREE.IcosahedronGeometry(1, 0), tufts = [weed(rnd, 7, .1), weed(rnd, 10, .15), weed(rnd, 5, .08)];
    kerbLines.forEach(line => { for (let i = 0; i + 1 < line.length; i++) { const [x, z] = line[i], [bx, bz] = line[i + 1], l = Math.hypot(bx - x, bz - z) || 1, nx = -(bz - z) / l, nz = (bx - x) / l, onRoad = road(x + nx * .4, z + nz * .4) < road(x - nx * .4, z - nz * .4) ? 1 : -1;
      if (rnd() < (low ? .03 : .08)) { const u = R(.18, .5) * onRoad; for (let k = 0; k < 4; k++) Q.geo(PL, stoneG, [x + nx * u + R(-.22, .22), .05, z + nz * u + R(-.22, .22)], [R(0, 3), R(0, 3), 0], pick([0xcdb9a6, 0x9c8a7c, 0xe4d8c4, 0x7c6c62]), [R(.018, .05), R(.012, .028), R(.018, .045)]); }
      if (rnd() < (low ? .05 : .08)) { const u = (rnd() < .55 ? .18 : -.2) * onRoad, px = x + nx * u, pz = z + nz * u; Q.geo(C2, pick(tufts), [px, road(px, pz) < 0 ? .035 : lift(px, pz), pz], [0, R(0, 6), 0], pick([0x5e8a34, 0x6c8a30, 0x4f7a2c, 0x9a9440])); } } });
    for (const [x, z] of [[-4.9, 15.2], [5.3, 24.5], [-7.2, -16.7], [6.4, 4.9]]) { let a = 0; for (const line of kerbLines) for (let i = 0; i + 1 < line.length; i++) if (Math.hypot(line[i][0] - x, line[i][1] - z) < .8) a = Math.atan2(-(line[i + 1][1] - line[i][1]), line[i + 1][0] - line[i][0]); const g = new Frame(flat, [x, .037, z], a); g.bit(C, .74, .014, .36, [0, 0, 0], [0, 0, 0], 0x2a2224); for (let k = -4; k <= 4; k++) g.bit(METAL, .032, .02, .32, [k * .078, .006, 0], [0, 0, 0], 0x8a8078); for (const s of [-.18, .18]) g.bit(METAL, .76, .022, .032, [0, .006, s], [0, 0, 0], 0x9a9088); }
    for (let i = 0; i < 26; i++) { const line = kerbLines[Math.floor(R(0, kerbLines.length))], [x, z] = line[Math.floor(R(0, line.length))], px = x + R(-.5, .5), pz = z + R(-.5, .5), y = road(px, pz) < 0 ? .052 : lift(px, pz) + .014;
      if (i < 9) Q.bit(C2, R(.12, .2), .006, R(.1, .16), [px, y, pz], [R(-.1, .1), R(0, 3), R(-.1, .1)], pick([0xf6eed8, 0xfffaf0, 0xf0dca8, 0xd8e8f0])); else Q.cyl(METAL, .028, .028, .012, [px, y, pz], [0, 0, 0], pick([0xd8342a, 0x2f86c4, 0xe6c04a, 0xc8ccd0]), 8); }
    Q.ball(CAR, .17, [-5.9, .2, 14.2], 0xd8382c).torus(C, .165, .022, [-5.9, .2, 14.2], [.6, .4, 0], 0xf6ead0, 16);
  }
  for (let a = 0; a < PI * 2; a += 2.2 / 13) marks.circle(IX + Math.cos(a) * 13, IZ + Math.sin(a) * 13, 4.4);
  for (const line of [WEST, EAST]) for (let i = 0; i + 1 < line.length; i++) { const [ax, az] = line[i], [bx, bz] = line[i + 1]; marks.box((ax + bx) / 2, (az + bz) / 2, Math.hypot(bx - ax, bz - az) + 1.4, 11.6, Math.atan2(-(bz - az), bx - ax)); }
  marks.box(0, 23, 15.6, 30, 0); for (const [x0, z0, x1, z1] of PLAZAS) marks.box((x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0, 0);
  marks.circle(IX, IZ, R0 + .2, 'short'); marks.circle(PX, PZ, 3.4, 'gravel'); marks.box(PX, PZ + 4.6, 1.7, 3.4, 0, 'gravel');

  { const f = new Frame(near, [PX, 0, PZ]), l = new Frame(far, [PX, 0, PZ]), A = 2.35, rv = 2.42, V = (k: number, r = rv): [number, number] => { const a = PI / 8 + k * PI / 4; return [Math.sin(a) * r, Math.cos(a) * r]; };
    l.geo(ST, shade(scaleUv(new THREE.CylinderGeometry(rv + .14, rv + .24, PF - .07, 8, 1), 3), .75, 1.05), [0, (PF - .07) / 2, 0], [0, PI / 8, 0], 0xe8dcc4);
    for (let z = -2.24; z <= 2.25; z += .28) { const hw = Math.min(A + .03, A * 1.4142 - Math.abs(z)); l.box(WD, hw * 2, .09, .268, [0, PF - .045, z], [0, 0, 0], pick([0xc99a6a, 0xbd8c5e, 0xd4a676]), .012); }
    for (let i = 0; i < 4; i++) { const h = PF - .15 * (i + 1) + .15, z = A + .2 + i * .32; f.box(ST, 1.9 + i * .14, h, .34, [0, h / 2 - .005, z], [0, 0, 0], 0xe4d7bd, .03, 1.2).box(WD, 1.96 + i * .14, .05, .37, [0, h, z + .01], [0, 0, 0], 0xc4946a, .015); }
    solid.floorFn({ x0: PX - 2.7, z0: PZ - 2.7, x1: PX + 2.7, z1: PZ + 2.7 }, (x, z) => { const u = Math.abs(x - PX), v = Math.abs(z - PZ); return u <= A + .1 && v <= A + .1 && u + v <= A * 1.4142 + .1 ? Y + PF : null; });
    solid.floor(PX, PZ + A + .65, 2.3, 1.32, 0, Y + PF, Y);
    for (let k = 0; k < 8; k++) { const [x, z] = V(k), a = PI / 8 + k * PI / 4;
      const p = f.sub([x, PF, z], a); p.box(WD, .34, .34, .34, [0, .17, 0], [0, 0, 0], 0xd9d2c2, .05).box(WD, .19, 2.3, .19, [0, 1.45, 0], [0, 0, 0], 0xf2ecdc, .04).box(WD, .3, .1, .3, [0, .4, 0], [0, 0, 0], 0xfaf5e8).box(WD, .3, .12, .3, [0, 2.45, 0], [0, 0, 0], 0xfaf5e8).box(WD, .38, .1, .38, [0, 2.57, 0], [0, 0, 0], 0xe6decc);
      solid.circle(PX + x, PZ + z, .17, Y - 1, Y + 4);
      const [x2, z2] = V(k + 1), mx = (x + x2) / 2, mz = (z + z2) / 2, len = Math.hypot(x2 - x, z2 - z), ry = Math.atan2(-(z2 - z), x2 - x), s = f.sub([mx, PF, mz], ry);
      l.sub([mx, PF, mz], ry).box(WD, len + .14, .24, .22, [0, 2.66, 0], [0, 0, 0], 0xf4eee0).box(WD, len + .24, .1, .32, [0, 2.82, 0], [0, 0, 0], 0xe2d8c4);
      for (const q of [-1, 1]) s.tube(WD, [[q * (len / 2 - .08), 1.95, 0], [q * (len / 2 - .16), 2.34, 0], [q * (len / 2 - .48), 2.54, 0]], .04, 0xe8e0ce, 8);
      for (let i = 0; i < 9; i++) s.bit(WD, .05, .16 + (i % 2) * .05, .03, [-len / 2 + .14 + i * (len - .28) / 8, 2.47 - (i % 2) * .025, 0], [0, 0, 0], 0xfaf5e8);
      if (k !== 7) { s.box(WD, len - .2, .09, .11, [0, .86, 0], [0, 0, 0], 0xb98a5c).box(WD, len - .2, .07, .08, [0, .16, 0], [0, 0, 0], 0xa87a50); for (let i = 1; i < 7; i++) s.lathe(WD, [[.035, 0], [.03, .1], [.055, .22], [.025, .46], [.035, .66]], [-len / 2 + i * len / 7, .18, 0], 0xf0e8d6, 5); solid.box(PX + mx, PZ + mz, len, .14, ry, Y - 1, Y + 2); } }
    const rings = [[3.16, 3.33], [2.66, 3.62], [1.82, 4.2], [.98, 4.86], [.4, 5.42]];
    for (let k = 0; k < 8; k++) { const P: number[] = [], U: number[] = [], Cc: number[] = []; let v = 0;
      for (let i = 0; i + 1 < rings.length; i++) { const [r0, y0] = rings[i], [r1, y1] = rings[i + 1], a = V(k, r0), b = V(k + 1, r0), c = V(k + 1, r1), d = V(k, r1), v1 = v + Math.hypot(r0 - r1, y1 - y0) / 1.25, w0 = r0 * .766 / 2.5, w1 = r1 * .766 / 2.5, q = [[a[0], y0, a[1], -w0, v], [b[0], y0, b[1], w0, v], [c[0], y1, c[1], w1, v1], [d[0], y1, d[1], -w1, v1]];
        for (const j of [0, 1, 2, 0, 2, 3]) { const p = q[j]; P.push(p[0], p[1], p[2]); U.push(p[3] * 2, p[4]); const s = .86 + .06 * i + (j < 2 ? 0 : .05); Cc.push(s, s, s); } v = v1; }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(Cc, 3)); g.computeVertexNormals(); l.geo(TL, g, [0, 0, 0], [0, 0, 0], k % 2 ? 0xa89c9c : 0x9c9193);
      for (let i = 0; i + 1 < rings.length; i++) { const a = V(k, rings[i][0]), b = V(k, rings[i + 1][0]); l.bar(WD, [a[0], rings[i][1] + .03, a[1]], [b[0], rings[i + 1][1] + .03, b[1]], .13, .09, 0xb8aca6, .03); }
      const a = V(k, 3.14), b = V(k + 1, 3.14); l.bar(WD, [a[0], 3.3, a[1]], [b[0], 3.3, b[1]], .14, .14, 0xf6efe0, .02); l.bar(WD, [0, 3.2, 0], [V(k, 2.9)[0], 3.3, V(k, 2.9)[1]], .09, .11, 0x9a6c46); }
    l.cyl(WD, 3.05, 3.05, .04, [0, 3.33, 0], [0, PI / 8, 0], 0x8a6446, 8).cyl(WD, .5, .46, .34, [0, 5.56, 0], [0, PI / 8, 0], 0xf2ecdc, 8).cyl(WD, .56, .56, .08, [0, 5.74, 0], [0, PI / 8, 0], 0xe4dcc8, 8).cyl(TL, .66, .05, .42, [0, 5.99, 0], [0, PI / 8, 0], 0x948a8c, 8).ball(METAL, .1, [0, 6.26, 0], 0xd9b25c).cyl(METAL, .025, .006, .36, [0, 6.48, 0], [0, 0, 0], 0xd9b25c, 6);
    const b = f.sub([0, PF, -1.66]);
    for (const x of [-1.28, 1.28]) { b.box(WD, .14, 2.3, .14, [x, 1.15, -.06], [0, 0, 0], 0x8a5c3a).box(WD, .22, .1, .6, [x, .05, -.05], [0, 0, 0], 0x7a5032).ball(WD, .09, [x, 2.36, -.06], 0xa87a50); }
    b.box(WD, 2.72, 1.42, .08, [0, 1.3, -.05], [0, 0, 0], 0x8f6038).pic(PIC, 'names', 2.6, 1.3, [0, 1.3, .0]).box(WD, 2.84, .1, .14, [0, 2.04, -.02], [0, 0, 0], 0xb4835a).box(WD, 2.84, .09, .16, [0, .57, -.01], [0, 0, 0], 0xb4835a);
    b.pic(PIC, 'cloth', 1.9, .84, [0, 1.36, -.094], [0, PI, 0]).bit(WD, 2.02, .06, .03, [0, 1.81, -.1], [0, 0, 0], 0xf0dcae).bit(WD, 2.02, .06, .03, [0, .91, -.1], [0, 0, 0], 0xf0dcae);
    for (let i = 0; i < 41; i++) { const x = -1.3 + (26 + (i % 7) * 139 + 66) / 1024 * 2.6, y = 1.95 - (80 + Math.floor(i / 7) * 71 + 48) / 512 * 1.3; b.torus(METAL, .017, .0055, [x, y, .016], [0, 0, -1.9], 0xf0c55c, 6, 4.6, 3); }
    for (const i of [2, 9, 17, 30, 33]) { const x = -1.3 + (26 + (i % 7) * 139 + 66) / 1024 * 2.6, y = 1.95 - (80 + Math.floor(i / 7) * 71 + 48) / 512 * 1.3 - .03; b.box(C, .085, .05, .018, [x, y, .034], [0, 0, R(-.15, .15)], pick([0x2c2a30, 0xe8e0cc, 0x8a3a2c, 0x2f5a70]), .008).bit(C, .056, .018, .004, [x, y + .004, .046], [0, 0, 0], 0xf4ecd8); }
    solid.box(PX, PZ - 1.7, 2.8, .25, 0, Y - 1, Y + 3);
    { const d = f.sub([1.5, PF, -1.05], [-.22, -.3, 0]); for (const x of [-.22, .22]) d.box(WD, .06, 1.75, .08, [x, .86, 0], [0, 0, 0], 0xc4925c); for (let i = 1; i < 7; i++) d.box(WD, .44, .045, .07, [0, i * .25, 0], [0, 0, 0], 0xb07e4c); d.box(C, .2, .03, .14, [0, 1.52, .04], [0, .2, 0], 0xf0e8da); }
    solid.circle(PX + 1.5, PZ - 1.1, .3, Y, Y + 2);
    for (const [x, z, c] of [[-1.55, .5, 0xb8402c], [-1.7, -.35, 0x2f6e8a]]) f.box(C, .5, .16, .5, [x, PF + .08, z], [0, R(0, 1), 0], c, .07).box(C, .36, .02, .36, [x, PF + .165, z], [0, .4, 0], 0xe8b64c);
    f.lathe(C, [[0, 0], [.09, 0], [.13, .17], [.15, .18], [.15, .21], [.12, .21], [.11, .18], [0, .18]], [.74, .3, A + .84], 0xc0603a, 12).cyl(C, .115, .115, .02, [.74, .49, A + .84], [0, 0, 0], 0x4a3020);
    for (let i = 0; i < 9; i++) f.ball(C, .028, [.74 + R(-.09, .09), .505, A + .84 + R(-.09, .09)], pick([0x5f8a32, 0x78a244]), [1, .5, 1], 0);
    for (const k of [6, 7, 0]) { const a = V(k, 3.1), c = V(k + 1, 3.1); bunting([PX + a[0], 3.26, PZ + a[1]], [PX + c[0], 3.26, PZ + c[1]], .14, 5); }
    for (const [x, z, k] of [[-1.6, 2.75, 5], [-2.3, 2.2, 1], [1.55, 2.75, 3], [2.25, 2.25, 5], [-1.35, 3.5, 1], [1.35, 3.5, 3]]) ctx.plants.flowers(PX + x, PZ + z, { kind: k, s: .34 });
  }

  const lamps: V3[] = [[-4.55, 0, 1.75], [1.75, 0, 2.55], [-14.2, .14, -15.4], [12.2, .14, -16.4], [-6.6, .14, 24], [6.6, .14, 24], [-19, .14, -5.5], [15.6, .14, -18.6]];
  for (const [x, y, z] of lamps) { const f = new Frame(near, [x, y, z]), green = 0x527a5a;
    f.lathe(CAR, [[0, 0], [.27, 0], [.27, .1], [.2, .14], [.19, .32], [.1, .46], [.095, .52], [.075, .6], [.055, 2.3], [.09, 2.36], [.09, .0 + 2.42], [.05, 2.46], [.045, 2.62], [.13, 2.68], [0, 2.7]], [0, 0, 0], green, 8);
    f.torus(CAR, .09, .022, [0, .62, 0], [PI / 2, 0, 0], 0x6c9672, 8);
    f.cyl(LAMP, .13, .2, .36, [0, 2.88, 0], [0, 0, 0], 0xfff0c8, 6); for (let k = 0; k < 6; k++) { const a = k / 6 * PI * 2; f.bar(CAR, [Math.sin(a) * .135, 2.7, Math.cos(a) * .135], [Math.sin(a) * .205, 3.06, Math.cos(a) * .205], .025, .025, green); }
    f.cyl(CAR, .29, .06, .2, [0, 3.16, 0], [0, 0, 0], green, 6).cyl(CAR, .3, .3, .03, [0, 3.06, 0], [0, 0, 0], 0x6c9672, 6).ball(CAR, .055, [0, 3.29, 0], 0x6c9672);
    solid.circle(x, z, .22, Y - 1, Y + 3.2); }
  bunting([-4.55, 3.0, 1.75], [-11.2, 4.6, -2.4], .35); bunting([1.75, 3.0, 2.55], [6.6, 3.9, -2.4], .3); bunting([-4.55, 3.0, 1.75], [-3.55, 3.3, -.5], .12);

  const P = ctx.plants;
  P.hedge(-6.2, -.85, 3.4, 2.55, 1.0, .06); P.hedge(3.85, -.45, 4.4, 2.6, 1.05, -.03); P.hedge(6.3, -3.2, .95, 2.3, 4.2, .08); P.hedge(-8.6, -4.6, 1, 2.2, 3.4, -.1); P.hedge(-4.6, -9.6, 3.6, 1.6, .9, .25); P.hedge(2.2, -10, 3.6, 1.6, .9, -.3);
  P.tree(-9.3, -4.4, { kind: 1, s: 11.3, r: .9, tint: 0xc6ca94 }); P.tree(5.7, -4.6, { kind: 1, s: 9.3, r: 2.2, tint: 0xd0d096 }); P.tree(-9.5, -4.9, { kind: 1, s: 9.7, r: 3.6, tint: 0xb4bc86 }); P.tree(6.0, -5.0, { kind: 1, s: 8.0, r: .4, tint: 0xbcc086 });
  P.bush(-8.2, -.3, { s: 1.7, kind: 1, tint: 0xf2ffd8 }); P.bush(-7.4, .9, { s: 1.1, kind: 1 }); P.bush(6.2, .9, { s: .7, kind: 1 }); P.bush(-.8, -12.2, { s: 1, kind: 3 }); P.bush(-6.4, -8.2, { s: 1.5, kind: 0 }); P.bush(4.4, -8.4, { s: 1.4, kind: 0 });
  for (const [x, z, k, s] of [[-5.4, .6, 1, .9], [-3, 2.6, 5, .6], [.4, 2.7, 3, .6], [3.4, 1.1, 0, .9], [4.8, .5, 2, .7], [-6.8, -6.5, 4, 1], [3.6, -7.4, 5, 1], [-1.4, -9.8, 1, 1.2], [-4.4, -7.4, 0, .8]]) P.flowers(x, z, { kind: k, s });

  const win = (f: Frame, x: number, y: number, w: number, h: number, o: { shutter?: number; frame?: number; box?: boolean; arch?: boolean; plain?: boolean } = {}) => {
    const fr = o.frame ?? 0xfaf2df;
    if (o.plain) { f.bit(GLASS, w, h, .04, [x, y, .02], [0, 0, 0], 0x41606e); f.bit(WD, w, .055, .07, [x, y, .06], [0, 0, 0], fr).bit(WD, .05, h, .06, [x, y, .055], [0, 0, 0], fr).bit(PL, w + .3, .11, .2, [x, y - h / 2 - .06, .08], [0, 0, 0], 0xf6e9cc).bit(PL, w + .3, .13, .14, [x, y + h / 2 + .07, .06], [0, 0, 0], 0xf6e9cc); if (o.shutter !== undefined) for (const s of [-1, 1]) f.bit(WD, w * .5, h, .05, [x + s * (w * .75 + .03), y, .04], [0, 0, 0], o.shutter); return; }
    f.bit(GLASS, w, h, .04, [x, y, .02], [0, 0, 0], pick([0x41606e, 0x4a6876, 0x384f60]));
    for (const s of [-1, 1]) f.bit(WD, .09, h + .08, .12, [x + s * (w / 2 + .03), y, .05], [0, 0, 0], fr);
    f.bit(WD, w + .15, .09, .12, [x, y - h / 2 - .02, .05], [0, 0, 0], fr).bit(WD, w, .055, .07, [x, y + h * .04, .06], [0, 0, 0], fr).bit(WD, .045, h, .06, [x, y, .055], [0, 0, 0], fr);
    f.bit(PL, w + .42, .11, .26, [x, y - h / 2 - .11, .11], [0, 0, 0], 0xf6e9cc);
    if (o.arch) { f.geo(GLASS, new THREE.CircleGeometry(w / 2, 14, 0, PI), [x, y + h / 2, .035], [0, 0, 0], 0x4a6876).torus(PL, w / 2 + .09, .09, [x, y + h / 2, .07], [0, 0, 0], 0xfff0d2, 14, PI); f.bit(WD, w, .06, .08, [x, y + h / 2, .06], [0, 0, 0], fr); for (const a of [.8, PI / 2, 2.34]) f.bar(WD, [x, y + h / 2, .06], [x + Math.cos(a) * w / 2, y + h / 2 + Math.sin(a) * w / 2, .06], .035, .04, fr); f.box(PL, .18, .3, .2, [x, y + h / 2 + w / 2 + .1, .1], [0, 0, 0], 0xfff0d2); }
    else { f.bit(WD, w + .15, .1, .12, [x, y + h / 2 + .03, .05], [0, 0, 0], fr).bit(PL, w + .4, .17, .18, [x, y + h / 2 + .17, .09], [0, 0, 0], 0xf6e9cc); }
    if (o.shutter !== undefined) for (const s of [-1, 1]) { const g = f.sub([x + s * (w / 2 + .12), y, .08], s * .22); g.bit(WD, w * .5, h + .04, .05, [s * w * .25, 0, 0], [0, 0, 0], o.shutter); for (let i = 0; i < 2; i++) g.geo(WD, new THREE.PlaneGeometry(w * .38, .14), [s * w * .25, -h / 4 + i * h / 2, .05], [.5, 0, 0], o.shutter); }
    if (o.box) { f.box(WD, w + .2, .16, .22, [x, y - h / 2 - .26, .18], [0, 0, 0], 0xa8623c); for (let i = 0; i < 2; i++) f.ball(C, .17, [x - w / 4 + i * w / 2, y - h / 2 - .14 + R(-.02, .03), .18 + R(-.04, .04)], pick([0x5f8f3a, 0x6fa044, 0x4f7c32]), [1, .8, 1], 0); for (let i = 0; i < 3; i++) f.ball(C, .055, [x + R(-w / 2, w / 2), y - h / 2 - .07 + R(0, .05), .24], pick([0xe8503c, 0xf6c244, 0xf08ab0, 0xffffff]), [1, 1, 1], 0); }
  };
  const door = (f: Frame, x: number, w: number, tint: number, h = 2.1) => {
    f.box(PL, w + .36, h + .2, .14, [x, (h + .2) / 2, .0], [0, 0, 0], 0xf6e9cc).box(WD, w, h, .1, [x, h / 2 + .02, .06], [0, 0, 0], tint);
    for (const s of [-1, 1]) for (const y of [.52, 1.45]) f.box(WD, w * .32, .68, .03, [x + s * w * .22, y, .115], [0, 0, 0], tint, .015);
    f.ball(METAL, .045, [x + w * .32, 1.0, .15], 0xe2b85a).box(PL, w + .56, .14, .5, [x, .07, .22], [0, 0, 0], 0xd9ccb2, .03).box(PL, w + .56, .16, .3, [x, h + .28, .08], [0, 0, 0], 0xfff0d2, .04);
  };
  const house = (x0: number, z0: number, x1: number, z1: number, h: number, tint: number, faces: string, o: { shutter?: number; door?: string } = {}) => {
    const w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    L.geo(PL, shade(scaleUv(softBox(w, h, d, .09), 1 / 3), .82, 1.06), [cx, h / 2, cz], [0, 0, 0], tint);
    L.box(ST, w + .14, .5, d + .14, [cx, .25, cz], [0, 0, 0], 0xcbb99a, .04, 1.3);
    L.box(PL, w + .5, .2, d + .5, [cx, h - .02, cz], [0, 0, 0], 0xfff2d8, .07).box(PL, w + .3, .1, d + .3, [cx, h - .18, cz], [0, 0, 0], 0xe4d2b0).box(PL, w + .2, .09, d + .2, [cx, 3.05, cz], [0, 0, 0], 0xf6e8c8);
    for (const [px, pz, pw, pd] of [[cx, z0 + .12, w, .22], [cx, z1 - .12, w, .22], [x0 + .12, cz, .22, d], [x1 - .12, cz, .22, d]]) L.bit(PL, pw, .5, pd, [px, h + .3, pz], [0, 0, 0], tint).bit(PL, pw + .12, .09, pd + .12, [px, h + .58, pz], [0, 0, 0], 0xfff2d8);
    for (let i = 0; i < 2; i++) { const tx = R(x0 + 1.2, x1 - 1.2), tz = R(z0 + 1.2, z1 - 1.2); if (i) L.cyl(C, .55, .55, .95, [tx, h + .95, tz], [0, 0, 0], 0xcfc6b4, 12).cyl(C, .62, .1, .28, [tx, h + 1.56, tz], [0, 0, 0], 0xa49a8c, 12).cyl(METAL, .57, .57, .06, [tx, h + .68, tz], [0, 0, 0], 0x8a847a, 12).cyl(METAL, .57, .57, .06, [tx, h + 1.2, tz], [0, 0, 0], 0x8a847a, 12).bit(WD, .9, .5, .9, [tx, h + .25, tz], [0, 0, 0], 0x7a5a40); else L.box(PL, .5, .9, .5, [tx, h + .45, tz], [0, 0, 0], tint, .06).box(PL, .66, .12, .66, [tx, h + .94, tz], [0, 0, 0], 0xfff2d8); }
    for (let side of faces) { const plain = side !== side.toLowerCase(); side = side.toLowerCase(); const ry = side === 's' ? 0 : side === 'e' ? PI / 2 : side === 'n' ? PI : -PI / 2, len = side === 's' || side === 'n' ? w : d, f = new Frame(near, side === 's' ? [cx, 0, z1] : side === 'n' ? [cx, 0, z0] : side === 'e' ? [x1, 0, cz] : [x0, 0, cz], ry), n = Math.max(2, Math.floor(len / 2.5));
      for (let i = 0; i < n; i++) { const u = -len / 2 + (i + .5) * len / n; win(f, u, 4.45, .95, 1.35, { plain, shutter: o.shutter, box: rnd() < .3 }); if (o.door === side && i === Math.floor(n / 2)) door(f, u, 1.05, pick([0x8a5a36, 0x3f6e72, 0x9a4a32])); else win(f, u, 1.75, .95, 1.2, { plain, shutter: o.shutter, box: rnd() < .45 }); }
      f.cyl(METAL, .05, .05, h - .3, [len / 2 - .25, h / 2 - .1, .1], [0, 0, 0], 0x9a8a78, 7).cyl(METAL, .08, .08, .1, [len / 2 - .25, 2.2, .1], [0, 0, 0], 0x776a5c, 7);
      for (let i = 0; i < 2; i++) { const u = R(-len / 2 + .5, len / 2 - .5), y = pick([.75, 2.6, h - .7]); for (let k = 0; k < 3; k++) f.bit(ST, R(.2, .42), .11, .02, [u + R(-.25, .25), y + (k - 2) * .1, .008], [0, 0, 0], 0xd5a67e); } }
    solid.box(cx, cz, w + .1, d + .1, 0, Y - 1, Y + h + 1); marks.box(cx, cz, w + .6, d + .6);
  };
  house(-30, -15.5, -18.6, -7.6, 6.1, 0xf6ddb0, 'se', { shutter: 0x4f8a86, door: 's' });
  house(-28.5, -28, -19.8, -16.8, 6.8, 0xfbe9c6, 'eS', { shutter: 0x7a8a4a, door: 'e' });
  house(-20, -34.5, -11, -26, 5.9, 0xf2d3a4, 's', { shutter: 0x8a5a3a, door: 's' });
  house(6.6, -33, 15, -25, 6.9, 0xfae6c0, 'sW', { shutter: 0x4f7a96, door: 's' });
  house(18, -29, 27, -17.6, 6.0, 0xf4d8b4, 'wS', { shutter: 0x6a8a5a, door: 'w' });
  house(-31, 9.6, -22, 21, 6.2, 0xfbe8c4, 'eN', { shutter: 0x4f8a86, door: 'e' });
  house(20, 10.6, 29, 19, 5.8, 0xf6dcae, 'nW', { shutter: 0x9a6a3a, door: 'n' });
  house(-19, 26, -9, 35, 6.3, 0xf8e2ba, 'nE', { shutter: 0x7a5a8a, door: 'e' });
  house(9, 26, 18, 35, 5.6, 0xf4d6a8, 'nW', { shutter: 0x4f8a70, door: 'w' });
  for (let x = -7.6; x <= 7.7; x += 1.9) { F.box(ST, 1.88, .9 + R(-.05, .1), .45, [x, .45, 38.4], [0, 0, 0], pick([0xd9c4a2, 0xcdb593]), .06, 1.4).box(PL, 1.96, .14, .6, [x, .97, 38.4], [0, 0, 0], 0xf0e0bc, .04); }
  solid.box(0, 38.4, 17, .6, 0, Y - 1, Y + 1.4); for (const x of [-6, -2, 3, 6.5]) { P.bush(x, 40, { s: 1.6, kind: x > 0 ? 3 : 0 }); } P.tree(-10, 42, { kind: 1, s: 8 }); P.tree(10.4, 24.8, { kind: 0, s: 15, tint: 0xdde6b0 }); P.tree(11, 41, { kind: 0, s: 9 });
  for (const [x, z, s, k] of [[-33, -22, 8, 0], [30, -30, 9, 0], [-9, -37, 10, 3], [2, -38, 9, 0], [-34, 26, 8, 0], [31, 24, 9, 1], [-25, -36, 9, 0], [22, -36, 8, 2]]) P.tree(x, z, { s, kind: k });

  const wall = (ax: number, az: number, bx: number, bz: number) => { const l = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(l / 2.4)), ry = Math.atan2(-(bz - az), bx - ax); for (let i = 0; i < n; i++) { const t = (i + .5) / n; F.box(ST, l / n - .03, .72 + R(-.05, .08), .36, [ax + (bx - ax) * t, .36, az + (bz - az) * t], [0, ry, 0], pick([0xd9c4a2, 0xcdb593, 0xe0ccaa]), .05, 1.4).bit(PL, l / n + .02, .11, .48, [ax + (bx - ax) * t, .79, az + (bz - az) * t], [0, ry, 0], 0xf0e0bc); } solid.box((ax + bx) / 2, (az + bz) / 2, l, .5, ry, Y - 1, Y + 1.2); };
  wall(-44, -2.5, -33, -7.2); wall(-41, 11.3, -33, 7.6); wall(31, -4.2, 43.5, -5); wall(31, 10, 43, 9);
  for (const [x, z, k, sz] of [[-41, -7.5, 0, 8], [-34, -11, 1, 7], [-39, 13, 1, 8], [-35, 12, 0, 6.5], [35, -8, 1, 7.5], [41, -9, 0, 8], [34, 14, 0, 7], [42, 13, 1, 7]]) P.tree(x, z, { s: sz, kind: k });
  for (const [x, z, k] of [[-37, -6.6, 0], [-33.5, -8.4, 3], [-41, 12.4, 2], [-34.5, 9.6, 0], [33, -5.2, 3], [39, -5.8, 0], [34, 11.4, 2], [40, 10.6, 3]]) P.bush(x, z, { s: 1.3, kind: k });
  for (const [x, z, k] of [[-30, -7.4, 1], [-38, 10.8, 0], [37, -5, 5], [32, 11, 4]]) P.flowers(x, z, { kind: k, s: .8 });
  { const f = new Frame(near, [-15.6, .14, -20.5]);
    f.cyl(ST, 1.15, 1.05, .46, [0, .23, 0], [0, 0, 0], 0xd9c4a2, 12).torus(PL, 1.08, .11, [0, .47, 0], [PI / 2, 0, 0], 0xf0e0bc, 18).cyl(C, 1.0, 1.0, .04, [0, .45, 0], [0, 0, 0], 0x6a4a30, 12); solid.circle(-15.6, -20.5, 1.2, Y - 1, Y + 1);
    P.tree(-15.6, -20.5, { s: 4.6, kind: 0, y: Y + .5, tint: 0xd4e0c0 }); for (let i = 0; i < 9; i++) f.ball(C, .12, [R(-.8, .8), .52, R(-.8, .8)], pick([0x5f8a32, 0x78a244, 0xd8a838]), [1, .6, 1], 0);
    for (const x of [-19.2, -11.4]) { F.box(WD, .09, 2.3, .09, [x, 1.29, -16.2], [0, 0, 0], 0x8a5c3a); solid.circle(x, -16.2, .1, Y - 1, Y + 2.4); }
    for (let i = 0; i < 6; i++) { const x = [-18.3, -17.1, -16.1, -14.7, -13.5, -12.4][i], w = [.9, .55, .95, .7, .5, .8][i], h = [.95, .7, .6, 1.0, .55, .85][i], top = 2.35 - .23 * (1 - Math.pow((x + 15.3) / 3.9, 2)), y = top - h * .72; cloth(F, [[x - w / 2 - .02, y, -16.188], [x - w / 2 - .022, y - .09, -16.188], [x + w / 2 + .022, y - .09, -16.188], [x + w / 2 + .02, y, -16.188]], [.6, .66, .66, .6], i % 2 ? 0xf4ecd8 : 0xc8502c); }
    F.tube(C, [[-19.2, 2.35, -16.2], [-15.3, 2.12, -16.2], [-11.4, 2.35, -16.2]], .012, 0x4a3628, 12, 3);
    [[-18.3, .9, .95, 0xf4ecd8], [-17.1, .55, .7, 0xc8502c], [-16.1, .95, .6, 0x3f8a9a], [-14.7, .7, 1.0, 0xe8b84c], [-13.5, .5, .55, 0x8a5a8a], [-12.4, .8, .85, 0xf4ecd8]].forEach(([x, w, h, c]) => { const top = 2.35 - .23 * (1 - Math.pow((x + 15.3) / 3.9, 2)); cloth(F, [[x - w / 2, top, -16.2], [x - w / 2 - .03, top - h, -16.2], [x, top - h - .04, -16.2], [x + w / 2 + .03, top - h, -16.2], [x + w / 2, top, -16.2]], [0, .8, 1, .8, 0], c); for (const k of [-1, 1]) F.bit(WD, .03, .1, .05, [x + k * (w / 2 - .06), top, -16.2], [0, 0, 0], 0xd9a86c); });
  }

  { const f = new Frame(far, [CX, 0, CZ]), d = new Frame(near, [CX, 0, CZ]), W = 14, H = 9.3, sand = 0xf3d9a6, trim = 0xfff0cf;
    f.geo(ST, shade(scaleUv(softBox(W, H, 7, .1), 1 / 3.2), .84, 1.08), [0, H / 2, -3.5], [0, 0, 0], sand);
    f.box(ST, W + .4, .7, 7.4, [0, .35, -3.5], [0, 0, 0], 0xd2b283, .08, 2).box(PL, W + .5, .24, 7.5, [0, 5.0, -3.5], [0, 0, 0], trim, .08);
    f.box(PL, W + .5, .2, 7.5, [0, H - .5, -3.5], [0, 0, 0], 0xe9d0a2).box(PL, W + 1.1, .34, 8.1, [0, H, -3.5], [0, 0, 0], trim, .12).box(PL, W + .7, .16, 7.7, [0, H - .25, -3.5], [0, 0, 0], trim, .05);
    for (let i = -13; i <= 13; i++) f.box(PL, .2, .2, .2, [i * .53, H - .42, .28], [0, 0, 0], trim, .03);
    for (const s of [-1, 1]) { f.box(ST, 3.4, .85, .4, [s * 5.1, H + .57, -.1], [0, 0, 0], sand, .05, 2.4).box(PL, 3.6, .2, .56, [s * 5.1, H + 1.08, -.1], [0, 0, 0], trim, .06);
      f.box(ST, 1.1, 1.9, 1.1, [s * 6.6, H + 1.05, -.35], [0, 0, 0], sand, .1, 2.4).box(PL, 1.36, .24, 1.36, [s * 6.6, H + 2.1, -.35], [0, 0, 0], trim, .08).box(PL, 1.12, .18, 1.12, [s * 6.6, H + 2.3, -.35], [0, 0, 0], trim, .06);
      f.box(ST, .4, .85, 6.4, [s * (W / 2 - .1), H + .57, -3.8], [0, 0, 0], sand, .05, 2.4).box(PL, .56, .2, 6.6, [s * (W / 2 - .1), H + 1.08, -3.8], [0, 0, 0], trim, .06);
      for (const x of [3.4, 6.72]) { f.box(PL, .56, H - 1.2, .3, [s * x, (H - 1.2) / 2 + .7, .05], [0, 0, 0], 0xfae3b6, .06).box(PL, .76, .3, .4, [s * x, .82, .07], [0, 0, 0], trim, .05).box(PL, .76, .28, .4, [s * x, H - .72, .07], [0, 0, 0], trim, .07).box(PL, .7, .16, .36, [s * x, 4.76, .07], [0, 0, 0], trim); } }
    const gable = new THREE.Shape(); gable.moveTo(-3.7, 0); gable.lineTo(3.7, 0); gable.lineTo(0, 4.0); gable.closePath();
    const gg = new THREE.ExtrudeGeometry(gable, { depth: .55, bevelEnabled: false }); scaleUv(gg, 1 / 3); f.geo(ST, gg, [0, H + .15, -.42], [0, 0, 0], 0xf7e0ae);
    for (const s of [-1, 1]) { f.bar(PL, [s * 4.0, H + .2, .2], [0, H + 4.45, .2], .34, .6, trim, .08); f.bar(PL, [s * 3.3, H + .4, .17], [0, H + 3.9, .17], .12, .3, 0xe6cb98, .03); f.torus(PL, .34, .13, [s * 3.85, H + .55, .25], [0, 0, 0], trim, 14, PI * 2, 7).ball(PL, .16, [s * 3.85, H + .55, .25], trim); }
    f.box(PL, .7, .5, .8, [0, H + 4.45, .1], [0, 0, 0], trim, .14);
    const cy = H + 1.75;
    f.torus(PL, 1.3, .17, [0, cy, .2], [0, 0, 0], trim, 28).torus(METAL, 1.14, .06, [0, cy, .24], [0, 0, 0], 0xcfa452, 28).pic(PIC, 'clock', 0, 0, [0, cy, .19], [0, 0, 0], new THREE.CircleGeometry(1.14, 28));
    for (const a of [0, PI / 2, PI, -PI / 2]) f.box(PL, .24, .34, .3, [Math.sin(a) * 1.42, cy + Math.cos(a) * 1.42, .2], [0, 0, -a], trim, .06);
    for (const s of [-1, 1]) for (const x of [2.15, 5.05]) { win(f.sub([0, 0, .02]), s * x, 2.45, 1.3, 2.3, { arch: true }); win(d, s * x, 6.45, 1.15, 1.5, { arch: true }); }
    door(d, 0, 1.9, 0x8a5434, 2.9); d.torus(PL, 1.2, .16, [0, 3.2, .1], [0, 0, 0], trim, 18, PI).geo(GLASS, new THREE.CircleGeometry(1.1, 16, 0, PI), [0, 3.2, .06], [0, 0, 0], 0x4a6876);
    for (const x of [-.95, 0, .95]) win(d, x, 6.45, .62, 1.55, {});
    d.box(PL, 3.6, .2, .9, [0, 5.25, .45], [0, 0, 0], trim, .05); for (let x = -1.65; x <= 1.7; x += .33) d.lathe(PL, [[.05, 0], [.09, .14], [.04, .34], [.06, .42]], [x, 5.35, .82], trim, 7); d.box(PL, 3.6, .1, .16, [0, 5.82, .82], [0, 0, 0], trim, .03); for (const x of [-1.4, 1.4]) d.box(PL, .22, .42, .6, [x, 4.98, .3], [0, 0, 0], trim, .08);
    d.box(PL, 2.9, .14, 1.1, [0, .07, .55], [0, 0, 0], 0xe0d0ac, .03);
    solid.box(CX, CZ - 3.5, W + .2, 7.2, 0, Y - 1, Y + 14); marks.box(CX, CZ - 3.5, W + 1, 8);
  }

  { const f = new Frame(far), big = 1.16; f.M.makeTranslation(CX, 9.35, CZ).scale(v3(big, big, big)).multiply(new THREE.Matrix4().makeTranslation(-CX, -9.35, -CZ));
    const B = 0xefdcae, B2 = 0xd9bd8a, roof = 9.35;
    const tube = (pts: V3[], r0: number, r1: number, tint = B, seg = 14, n = 7, caps = true) => { f.geo(PL, shade(bone(pts, t => r0 + (r1 - r0) * t, seg, n), .8, 1.12), [0, 0, 0], [0, 0, 0], tint); if (caps) { f.ball(PL, r0, pts[0], tint, [1, 1, 1], 0); f.ball(PL, r1, pts[pts.length - 1], tint, [1, 1, 1], 0); } };
    const limb = (a: V3, b: V3, r: number, tint = B) => { const m: V3 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + r * .3, (a[2] + b[2]) / 2]; f.geo(PL, shade(bone([a, m, b], t => r * (1.2 - Math.sin(t * PI) * .45), 10, 8), .78, 1.14), [0, 0, 0], [0, 0, 0], tint); f.ball(PL, r * 1.18, a, tint, [1, .86, 1]); f.ball(PL, r * 1.14, b, tint, [1, .86, 1]); };
    const claw = (a: V3, m: V3, e: V3, r: number) => { const g = bone([a, m, e], t => r * (1 - t * .96), 10, 7), P = g.attributes.position, C = new Float32Array(P.count * 3), ivory = new THREE.Color(B), tip = new THREE.Color(0x8a6c48), c = new THREE.Color(); for (let i = 0; i < P.count; i++) { c.copy(ivory).lerp(tip, clamp((Math.floor(i / 8) / 10 - .55) * 2.4)); C.set([c.r, c.g, c.b], i * 3); } g.setAttribute('color', new THREE.BufferAttribute(C, 3)); f.geo(PL, g); };
    const spine = new THREE.CatmullRomCurve3([v3(CX - .3, 14.9, CZ - 1.8), v3(CX - 1.6, 17.4, CZ - 3.0), v3(CX - 3.5, 18.3, CZ - 3.8), v3(CX - 5.6, 16.2, CZ - 3.9), v3(CX - 6.8, 13.0, CZ - 2.8), v3(CX - 6.6, 11.0, CZ - .8), v3(CX - 6.9, 10.7, CZ + .5), v3(CX - 5.4, 10.5, CZ + .9), v3(CX - 3.8, 10.7, CZ + .9), v3(CX - 3.3, 11.3, CZ + .8)]);
    const N = 36; for (let i = 0; i < N; i++) { const t = i / (N - 1), p = spine.getPointAt(t), tg = spine.getTangentAt(t), k = t < .5 ? .92 : .92 - (t - .5) / .5 * .62, q = new THREE.Quaternion().setFromUnitVectors(v3(0, 1, 0), tg), e = new THREE.Euler().setFromQuaternion(q), rot: V3 = [e.x, e.y, e.z];
      f.geo(PL, shade(new THREE.LatheGeometry([[0, -.22], [.3, -.2], [.44, -.11], [.3, 0], [.44, .11], [.3, .2], [0, .22]].map(([a, b]) => new THREE.Vector2(a, b)), 6), .85, 1.1), [p.x, p.y, p.z], rot, i % 2 ? B : B2, [k, k * 1.1, k]);
      if (i % 2 === 0 && t < .72) { const up = v3(0, 1, 0).addScaledVector(tg, -tg.y).normalize(), a = p.clone().addScaledVector(up, .3 * k), b = p.clone().addScaledVector(up, 1.05 * k).addScaledVector(tg, .3); tube([[a.x, a.y, a.z], [b.x, b.y, b.z]], .2 * k, .06 * k, B, 3, 6); } }
    f.geo(PL, shade(bone(spine.getSpacedPoints(30).map(q => [q.x, q.y, q.z] as V3), t => .26 - t * .2, 26, 4), .85, 1.05), [0, 0, 0], [0, 0, 0], B2);
    for (let i = 0; i < 8; i++) { const t = .07 + i * .058, p = spine.getPointAt(t), tg = spine.getTangentAt(t), side = v3(tg.z, 0, -tg.x).normalize(), reach = .9 + Math.sin((i + .6) / 8 * PI) * .85, fall = p.y - roof - Math.sin(i / 7 * PI) * .1;
      for (const s of [-1, 1]) { const a = p.clone().addScaledVector(side, s * .2), m = p.clone().addScaledVector(side, s * reach); m.y = p.y - fall * .24; const n = p.clone().addScaledVector(side, s * reach * 1.05); n.y = p.y - fall * .66; const e = p.clone().addScaledVector(side, s * reach * .52); e.y = p.y - fall * (.92 - .1 * Math.sin(i * 2)); tube([a, m, n, e].map(q => [q.x, q.y, q.z] as V3), .21, .05, s > 0 ? B : B2, 11, 5); } }
    limb([CX + 2.4, 11.6, CZ - 3.6], [CX + 4.7, 13.0, CZ - 2.8], .3, B2); limb([CX + 4.7, 13.0, CZ - 2.8], [CX + 5.9, 10.7, CZ - 1.4], .24, B2);
    for (let k = 0; k < 3; k++) claw([CX + 5.9, 10.7, CZ - 1.4], [CX + 6.2 + k * .42, 11.0, CZ - .6], [CX + 6.3 + k * .5, 10.0, CZ - .2], .17);
    limb([CX - 2.2, 12.0, CZ - 2.8], [CX - 3.6, 12.9, CZ - 1.3], .34); limb([CX - 3.6, 12.9, CZ - 1.3], [CX - 1.6, 12.6, CZ - .1], .26);
    for (let k = 0; k < 3; k++) { const x = CX - 1.45 + k * .55; claw([x - .12, 12.62, CZ - .05], [x + .12, 12.75 - k * .1, CZ + .72], [x + .14, 11.95 - k * .12, CZ + .9], .2); }
    f.ball(PL, .7, [CX + 1.7, 13.7, CZ - 2.1], B2, [1, 1.2, .8]);
    limb([CX + 1.9, 13.5, CZ - 1.8], [CX + 4.5, 14.3, CZ - .7], .4); limb([CX + 4.5, 14.3, CZ - .7], [CX + 6.9, 13.75, CZ + .5], .27); limb([CX + 4.6, 13.9, CZ - .8], [CX + 6.9, 13.45, CZ + .35], .16, B2);
    f.ball(PL, .46, [CX + 7.05, 13.65, CZ + .6], B, [1.1, .9, .8]);
    for (const [kx, ky, tx, ty, r] of [[8.3, 15.0, 9.9, 14.75, .27], [8.65, 13.85, 10.5, 13.0, .3], [8.25, 12.75, 9.5, 11.4, .26], [7.0, 12.6, 6.9, 11.5, .19]]) { const kn: V3 = [CX + kx, ky, CZ + .85]; limb([CX + 7.15, 13.65, CZ + .65], kn, r * .62); claw(kn, [CX + (kx + tx) / 2 + .35, (ky + ty) / 2 + .75, CZ + 1.1], [CX + tx, ty, CZ + 1.15], r); }
    { const k = f.sub([CX - .2, 15.95, CZ - .5], [.2, -.2, .13]); k.M.scale(v3(1.36, 1.36, 1.36));
      const sm = (a: number, b: number, r: number) => { const h = clamp(.5 + .5 * (b - a) / r); return b + (a - b) * h - r * h * (1 - h); }, sx = (a: number, b: number, r: number) => -sm(-a, -b, r);
      const ell = (x: number, y: number, z: number, rx: number, ry: number, rz: number) => { const k0 = Math.hypot(x / rx, y / ry, z / rz), k1 = Math.hypot(x / rx / rx, y / ry / ry, z / rz / rz); return k1 ? k0 * (k0 - 1) / k1 : -Math.min(rx, ry, rz); };
      const cap = (x: number, y: number, z: number, a: number[], b: number[], r0: number, r1: number) => { const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], t = clamp(((x - a[0]) * dx + (y - a[1]) * dy + (z - a[2]) * dz) / (dx * dx + dy * dy + dz * dz)); return Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t, z - a[2] - dz * t) - r0 - (r1 - r0) * t; };
      const solid0 = (x: number, y: number, z: number) => { const u = Math.abs(x);
        let d = ell(x, y - .55, z + .75, 1.42, 1.24, 1.36);
        d = sm(d, ell(u - .8, y - 1.0, z - .06, .72, .5, .66), .3);
        d = sm(d, cap(x, (y - .1) / .84 + .1, z, [0, .22, -.1], [0, -.2, 2.35], .86, .42), .34);
        d = sm(d, ell(x, y + .26, z - 2.5, .52, .41, .5), .22);
        d = sm(d, cap(u, y, z, [1.3, -.16, -.6], [.7, -.46, 1.15], .36, .24), .26);
        d = sm(d, cap(x, y, z, [0, 1.72, -.35], [0, 1.3, -1.75], .14, .26), .3);
        return d; };
      const holes = (x: number, y: number, z: number) => { const u = Math.abs(x);
        const eye = ell(u - .8, y - .52, z - .66, .58, .6, .8), nose = ell(u - .2, y - .0, z - 2.9, .11, .15, .34), temple = ell(u - 1.45, y - .42, z + .86, .4, .46, .54);
        return Math.min(eye, nose, temple); };
      const sdf = (x: number, y: number, z: number) => sx(sx(solid0(x, y, z), -holes(x, y, z), .1), -.64 - z * .03 - y, .12);
      { const g = sculpt(sdf, [-1.85, -.95, -2.2], [1.85, 2.15, 3.25], low ? .17 : .135), P = g.attributes.position, C = new Float32Array(P.count * 3), ivory = new THREE.Color(0xf2e0b4), old = new THREE.Color(0xc9a870), dim = new THREE.Color(0x9a7a50), deep = new THREE.Color(0x1c120e), c = new THREE.Color();
        for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), h = holes(x, y, z), in0 = solid0(x, y, z);
          c.copy(ivory).lerp(old, clamp((noise(x * 2.3 + z, y * 2.3 - z * 1.4) - .42) * 2.6) * .75 + clamp((.1 - y) / .8) * .45);
          if (h < .26) c.lerp(dim, clamp((.26 - h) / .22) * .6); if (h < .07) c.lerp(deep, clamp(-in0 / .16));
          C.set([c.r, c.g, c.b], i * 3); }
        g.setAttribute('color', new THREE.BufferAttribute(C, 3)); k.geo(PL, g); }
      const onSurface = (p: THREE.Vector3) => { for (let j = 0; j < 4; j++) { const e = .02, d = sdf(p.x, p.y, p.z), n = v3(sdf(p.x + e, p.y, p.z) - d, sdf(p.x, p.y + e, p.z) - d, sdf(p.x, p.y, p.z + e) - d).normalize(); p.addScaledVector(n, -d + (j === 3 ? .012 : 0)); } return p; };
      const crack = (from: V3, dir: V3, n: number, r: number) => { const p = v3(...from), d = v3(...dir).normalize(), pts: V3[] = []; for (let i = 0; i < n; i++) { onSurface(p); if (holes(p.x, p.y, p.z) < .09) break; pts.push([p.x, p.y, p.z]); p.addScaledVector(d, .14).add(v3(R(-.07, .07), R(-.07, .07), R(-.07, .07))); } if (pts.length > 2) { const path = new THREE.CatmullRomCurve3(pts.map(q => v3(...q)), false, 'catmullrom', 0), g = new THREE.TubeGeometry(path, pts.length * 2, r, 3), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const t = Math.floor(i / 4) / (pts.length * 2), q = path.getPointAt(Math.min(1, t)); P.setXYZ(i, q.x + (P.getX(i) - q.x) * (1 - t * .8), q.y + (P.getY(i) - q.y) * (1 - t * .8), q.z + (P.getZ(i) - q.z) * (1 - t * .8)); } k.geo(C, g, [0, 0, 0], [0, 0, 0], 0x6a5234); } };
      crack([-.3, 1.9, -.4], [.1, -.3, 1], 10, .028); crack([-.2, 1.5, .3], [-.8, -.2, .5], 5, .018); crack([.95, 1.45, -.35], [.3, .4, -1], 6, .022); crack([-1.0, -.1, .7], [0, .5, 1], 5, .018); crack([.45, .5, 1.3], [-.2, -.6, 1], 6, .022); crack([-1.3, .9, -.9], [-.2, -1, .1], 5, .018);
      const tooth = (x: number, y: number, z: number, h: number, down: boolean, broken: boolean) => { const r = h * .34; k.geo(PL, new THREE.LatheGeometry((broken ? [[r, 0], [r * .8, h * .34], [r * .45, h * .44], [0, h * .36]] : [[r, 0], [r * .66, h * .5], [r * .24, h * .86], [0, h]]).map(q => new THREE.Vector2(q[0], q[1])), 5), [x, y, z], [(down ? PI : 0) + R(-.14, .14), R(0, 3), R(-.14, .14)], pick([0xfff6dc, 0xf2e2b8, 0xe6d0a0])); };
      for (const s of [-1, 1]) for (let i = 0; i < 9; i++) { if (rnd() < .14) continue; const z = .25 + i * .29, y = -.62 - z * .03 + .1; let x = 1.7; while (x > 0 && sdf(s * x, y, z) > 0) x -= .03; if (x > .1) tooth(s * (x - .1), y - .04, z, i === 6 ? .42 : R(.18, .32), true, rnd() < .25); }
      for (const x of [-.24, -.08, .1, .25]) { const y = -.62; let z = 3.4; while (z > 1 && sdf(x, y, z) > 0) z -= .03; tooth(x, y - .02, z - .1, R(.13, .24), true, x === .11); }
      k.ball(C, 1.0, [0, -.82, .45], 0x2c1e16, [.82, .26, 1.45], 2, [.04, 0, 0]);
      for (const s of [-1, 1]) { k.geo(PL, shade(bone([[s * 1.28, -.2, -.55], [s * 1.22, -.98, .1], [s * .78, -1.22, 1.0], [s * .36, -1.31, 2.15], [0, -1.31, 2.55]], t => .26 - t * .09, 20, 9), .78, 1.12), [0, 0, 0], [0, 0, 0], B);
        k.ball(PL, .34, [s * 1.27, -.3, -.55], B2, [.8, 1, 1]);
        for (let i = 0; i < 5; i++) { const z = .55 + i * .34; if (rnd() < .2) continue; tooth(s * (.92 - i * .14), -1.09 - i * .012, z, R(.12, .22), false, rnd() < .3); }
        const horn: V3[] = [[s * .82, 1.42, -.95], [s * 1.3, 2.0, -1.35], [s * 1.5, 2.12, -2.0]];
        k.geo(PL, shade(bone(horn, t => .34 * (1 - t * .72) * (1 - .1 * Math.abs(Math.sin(t * 14))), 18, 9), .8, 1.14), [0, 0, 0], [0, 0, 0], B2); k.ball(PL, .1, horn[2], 0xb8986a, [1, 1, 1], 0);
      } }
    f.torus(C, .34, .13, [CX - 3.5, 18.84, CZ - 3.8], [PI / 2 - .1, 0, 0], 0x8a6a3c, 12, PI * 2, 5).cyl(C, .3, .2, .14, [CX - 3.5, 18.74, CZ - 3.8], [0, 0, 0], 0x7a5a30, 9).ball(C, .09, [CX - 3.6, 18.86, CZ - 3.75], 0xbfe0e8, [1, 1.3, 1], 0).ball(C, .09, [CX - 3.4, 18.85, CZ - 3.85], 0xd2ecf0, [1, 1.3, 1], 0);
  }

  { const x0 = 16.6, x1 = 25.6, z0 = -15.8, z1 = -4.4, w = x1 - x0, d = z1 - z0, cz = (z0 + z1) / 2, H = 10.0, brick = 0xb8686a, cream = 0xf2e2c0, stone = 0xead8b8;
    L.geo(ST, shade(scaleUv(softBox(w, H - 3.35, d, .07), 1 / 1.25), .9, 1.08), [(x0 + x1) / 2, 3.35 + (H - 3.35) / 2, cz], [0, 0, 0], brick);
    L.geo(PL, shade(scaleUv(softBox(w - 1.1, 3.4, d - .2, .05), 1 / 3), .8, 1.05), [x0 + 1.1 + (w - 1.1) / 2, 1.7, cz], [0, 0, 0], cream);
    L.box(PL, w + .3, .34, d + .3, [(x0 + x1) / 2, 3.42, cz], [0, 0, 0], 0xfff4da, .08).box(PL, w + .5, .24, d + .5, [(x0 + x1) / 2, H - .34, cz], [0, 0, 0], 0xf4e4c0, .06).box(PL, w + 1.0, .36, d + 1.0, [(x0 + x1) / 2, H - .02, cz], [0, 0, 0], 0xfff4da, .13).box(PL, w + .7, .2, d + .7, [(x0 + x1) / 2, H + .26, cz], [0, 0, 0], 0xfff4da, .07);
    L.box(PL, w - .3, .3, d - .3, [(x0 + x1) / 2, H + .42, cz], [0, 0, 0], 0x9a8a7a);
    for (let z = z0 + .35; z < z1; z += .48) L.box(PL, .22, .2, .2, [x0 - .24, H - .52, z], [0, 0, 0], 0xf4e4c0, .04);
    for (let x = x0 + .35; x < x1; x += .48) L.box(PL, .2, .2, .22, [x, H - .52, z1 + .24], [0, 0, 0], 0xf4e4c0, .04);
    for (const [x, z] of [[x0, z1], [x0, z0], [x1, z1]]) L.box(PL, .72, H - 3.9, .72, [x, 3.5 + (H - 3.9) / 2, z], [0, 0, 0], cream, .1).box(PL, .9, .24, .9, [x, H - .62, z], [0, 0, 0], 0xfff4da, .07);
    const west = new Frame(near, [x0, 0, cz], -PI / 2), south = new Frame(near, [x0, 0, z1], 0);
    for (const [x, z, sx, sz] of [[x0, z1, -1, 1], [x0, z0, -1, -1], [x1, z1, 1, 1]]) for (let i = 0; i < 12; i++) { const y = 3.75 + i * .49, long = i % 2 ? .5 : .8; L.box(PL, long + .3, .36, .1, [x - sx * (long - .3) / 2, y, z + sz * .38], [0, 0, 0], i % 3 ? stone : 0xf6e8cc, .03).box(PL, .1, .36, 1.1 - long, [x + sx * .38, y, z - sz * (.8 - long) / 2], [0, 0, 0], i % 3 ? stone : 0xf6e8cc, .03); }
    for (const y of [4.12, 6.76]) west.box(PL, d - .8, .16, .16, [0, y, .04], [0, 0, 0], stone, .03);
    for (let i = 0; i < 4; i++) { const u = -d / 2 + 1.55 + i * (d - 3.1) / 3; for (const y of [5.15, 7.8]) { win(west, u, y, 1.0, 1.65, {}); west.box(PL, .24, .34, .22, [u, y + 1.05, .1], [0, 0, 0], 0xfaecd0, .04); for (const q of [-.62, .62]) west.box(PL, .16, .24, .16, [u + q, y + .98, .08], [0, 0, 0], stone, .03); } }
    south.box(WD, 4.9, 3.7, .08, [4.7, 6.8, .03], [0, 0, 0], 0xf0dcae).pic(PIC, 'advert', 4.65, 3.48, [4.7, 6.8, .08]);
    for (const x of [1.9, 7.6]) south.tube(METAL, [[x, 9.3, .08], [x, 4.4, .08], [x + .3, 4.2, .08]], .035, 0xcfc4b0, 12, 5);
    win(south, 7.3, 1.8, 1.0, 1.3, { shutter: 0x2f6f7a }); door(south, 2.6, 1.05, 0x2f6f7a);
    west.box(WD, d - .2, 3.1, .12, [0, 1.6, -1.04], [0, 0, 0], 0x6a4a38);
    for (const u of [-d / 2 + .25, -d / 2 + 4.0, -d / 2 + 6.0, d / 2 - .25]) west.box(PL, .5, 3.3, .55, [u, 1.65, -.22], [0, 0, 0], cream, .07).box(PL, .66, .5, .68, [u, .25, -.22], [0, 0, 0], 0xd8c29a, .07);
    const goods = [0xc8503a, 0xe8b23c, 0x4f8a5a, 0x3f6e9a, 0xf2e2c0, 0x9a5a8a, 0xd97830];
    for (const [u0, u1] of [[-d / 2 + .5, -d / 2 + 3.75], [-d / 2 + 6.25, d / 2 - .5]]) { const m = (u0 + u1) / 2, len = u1 - u0;
      west.box(WD, len, .62, .34, [m, .31, -.2], [0, 0, 0], 0x2f6f7a, .03); for (let i = 0; i < 4; i++) west.box(WD, len / 4 - .14, .38, .03, [u0 + (i + .5) * len / 4, .31, -.02], [0, 0, 0], 0x4a8f98, .012);
      for (const y of [.64, 1.34, 2.04]) { west.box(WD, len, .06, .55, [m, y, -.7], [0, 0, 0], 0xb98a5c);
        for (let u = u0 + .18; u < u1 - .15; u += R(.26, .44)) { const k = Math.floor(R(0, 4)), c = pick(goods), z = -.65 + R(-.1, .1);
          if (k === 0) west.cyl(CAR, .11, .11, .3, [u, y + .18, z], [0, 0, 0], c, 9).cyl(C, .07, .07, .05, [u, y + .35, z], [0, 0, 0], 0x7a5a3a, 8);
          else if (k === 1) west.box(C, .26, .36 + R(-.08, .1), .2, [u, y + .22, z], [0, R(-.3, .3), 0], c, .03).bit(C, .18, .1, .01, [u, y + .24, z + .11], [0, 0, 0], 0xf6eed8);
          else if (k === 2) west.lathe(METAL, [[0, 0], [.1, .0], [.17, .1], [.15, .22], [.08, .24], [.1, .28], [0, .28]], [u, y + .03, z], 0xd8864a, 7);
          else west.cyl(C, .09, .09, .46, [u, y + .13, z], [PI / 2, 0, 0], c, 9); } }
      for (let i = 0; i <= 3; i++) west.box(WD, .08, 2.25, .08, [u0 + i * len / 3, 1.78, -.02], [0, 0, 0], 0xfaf2df);
      west.box(WD, len, .09, .1, [m, .66, -.02], [0, 0, 0], 0xfaf2df).box(WD, len, .06, .07, [m, 2.45, -.02], [0, 0, 0], 0xfaf2df).box(WD, len, .12, .14, [m, 2.9, -.02], [0, 0, 0], 0xfaf2df);
      for (let i = 0; i < 3; i++) west.box(C, .44, .3, .16, [u0 + .4 + i * .52, .82, -.3], [-.25, R(-.3, .3), R(-.12, .12)], [0xf6eedc, 0x8fb4c8, 0xe8c87c][i], .08); }
    { const u = -d / 2 + 5; west.box(C, 1.45, 2.3, .06, [u, 1.15, -.92], [0, 0, 0], 0x2c1e18).box(WD, 1.6, .16, .2, [u, 2.38, -.1], [0, 0, 0], 0x2f6f7a).box(ST, 1.6, .1, .9, [u, .19, -.25], [0, 0, 0], 0xd5c4a2, .02);
      for (const s of [-1, 1]) west.box(WD, .14, 2.3, .2, [u + s * .73, 1.18, -.1], [0, 0, 0], 0x2f6f7a);
      for (let i = 0; i < 17; i++) { const x = u - .62 + i * .078; cloth(west, [[x, 2.3, -.1], [x + .022, 2.3, -.1], [x + .022, .5 + (i % 3) * .16, -.1], [x, .5 + (i % 3) * .16, -.1]], [0, 0, 1, 1], [0xc8503a, 0xf2c14c, 0x3f8a9a, 0xf4ead0][i % 4]); } }
    { const n = 26, len = d + .5, sec: [number, number][] = [[-.05, 3.3], [.55, 3.24], [1.2, 3.0], [1.75, 2.62]];
      for (let i = 0; i < n; i++) { const a = -len / 2 + i * len / n, b = a + len / n, c = i % 2 ? 0x3f97d6 : 0x5cb0e6;
        for (let k = 0; k + 1 < sec.length; k++) { const [z1a, y1a] = sec[k], [z2a, y2a] = sec[k + 1]; cloth(west, [[a, y1a, z1a], [a, y2a, z2a], [b, y2a, z2a], [b, y1a, z1a]], [0, k === 2 ? .12 : 0, k === 2 ? .12 : 0, 0], c); }
        cloth(west, [[a, 2.62, 1.75], [a, 2.42, 1.8], [(a + b) / 2, 2.32, 1.81], [b, 2.42, 1.8], [b, 2.62, 1.75]], [.12, .6, .8, .6, .12], c); }
      for (const u of [-len / 2 + .05, 0, len / 2 - .05]) west.tube(METAL, [[u, 2.1, .02], [u, 2.55, 1.0], [u, 2.65, 1.72]], .028, 0x55606a, 8).bar(METAL, [u, 3.3, .02], [u, 2.63, 1.72], .03, .03, 0x55606a); }
    west.box(WD, 4.5, 1.02, .08, [1.2, 3.92, .3], [-.08, 0, 0], 0x2a5a66).pic(PIC, 'shop', 4.3, .92, [1.2, 3.92, .36], [-.08, 0, 0]);
    const sack = (f: Frame, x: number, y: number, z: number, s: number, label = false) => { f.lathe(C, [[0, 0], [.22, .01], [.3, .14], [.28, .4], [.2, .56], [.09, .62], [.13, .72], [0, .7]], [x, y, z], pick([0xe4d4ac, 0xd8c498, 0xeaddb8]), 11, [R(-.05, .05), R(0, 6), R(-.05, .05)], [s, s, s]); f.torus(C, .1 * s, .018 * s, [x, y + .62 * s, z], [PI / 2, 0, 0], 0x8a5a34, 10); if (label) f.pic(PIC, 'flour', .3 * s, .3 * s, [x, y + .3 * s, z + .305 * s]); };
    const crate = (f: Frame, x: number, z: number, y: number, fruit: number) => { for (const [a, b, c, e] of [[0, .24, .64, .03], [0, -.24, .64, .03], [.31, 0, .03, .48], [-.31, 0, .03, .48]]) f.box(WD, c, .09, e, [x + a, y + .1, z + b], [0, 0, 0], 0xd6a86c, .01).box(WD, c, .09, e, [x + a, y + .23, z + b], [0, 0, 0], 0xc8985c, .01); f.box(WD, .62, .03, .48, [x, y + .05, z], [0, 0, 0], 0xa87a48); for (let i = 0; i < 17; i++) f.ball(C, .075, [x - .23 + (i % 5) * .115 + R(-.02, .02), y + .22 + R(0, .05) + (i > 9 ? .08 : 0), z - .15 + (Math.floor(i / 5) % 3) * .14 + R(-.02, .02)], fruit, [1, .95, 1], 0); };
    sack(west, -d / 2 + 4.35, .14, .5, 1.1, true); sack(west, -d / 2 + 3.7, .14, .35, .95); sack(west, -d / 2 + 3.95, .14, .9, .85);
    [0xf08a24, 0xd8342a, 0xe8c83c].forEach((c, i) => { west.box(WD, .7, .4, .55, [-d / 2 + 6.55 + i * .75, .34, .52], [0, 0, 0], 0x9a6c42); crate(west, -d / 2 + 6.55 + i * .75, .52, .54, c); });
    const tin = (f: Frame, x: number, y: number, z: number, c: number) => { f.box(CAR, .3, .38, .3, [x, y + .19, z], [0, R(-.4, .4), 0], c, .03).bit(C, .31, .14, .31, [x, y + .2, z], [0, 0, 0], 0xf2e2b0); for (let i = 0; i < 9; i++) f.ball(C, R(.07, .12), [x + R(-.12, .12), y + .45 + R(0, .16), z + R(-.12, .12)], pick([0x4f8a34, 0x6fa044, 0x3f7030]), [1, .85, 1], 0); for (let i = 0; i < 4; i++) f.ball(C, .035, [x + R(-.14, .14), y + .52 + R(0, .16), z + R(-.14, .14)], pick([0xe8503c, 0xf6c244, 0xffffff]), [1, 1, 1], 0); };
    tin(west, -d / 2 + .55, .14, .42, 0x4f8a70); tin(west, -d / 2 + 1.0, .14, .5, 0xc8a23c); tin(south, .55, .14, .45, 0x8a3a2c); tin(south, 3.7, .14, .35, 0x4f8a70);
    for (const u of [d / 2 - .65, d / 2 - .95]) { west.bar(WD, [u, .14, .55], [u + .12, 1.55, .08], .035, .035, 0xc89a5c); west.lathe(C, [[0, 0], [.19, .02], [.1, .3], [.04, .36], [0, .36]], [u, .14, .55], 0xd9b25c, 8, [-.3, 0, -.08]); }
    for (let i = 0; i < 5; i++) { const u = -d / 2 + 1 + i * .55; west.bar(C, [u, 2.82, .35], [u, 2.55, .35], .012, .012, 0x4a3a2c); west.lathe(METAL, [[0, 0], [.1, .01], [.14, .1], [.13, .15], [.11, .14]], [u, 2.4, .35], pick([0xd8864a, 0xc8743c, 0xe6c07a]), 10); }
    for (const [x, z] of [[5, .45], [5.6, .5], [5.3, .95]]) sack(south, x, .14, z, .9, x === 5);
    { const t = new Frame(far, [19.0, H + .55, -7.0], 0); t.M.scale(v3(1.1, 1.1, 1.1)); for (const [x, z] of [[-.95, -.95], [.95, -.95], [-.95, .95], [.95, .95]]) t.bar(METAL, [x * 1.12, 0, z * 1.12], [x * .92, 1.0, z * .92], .14, .14, 0x55504c);
      for (const s of [-1, 1]) { t.bar(METAL, [s * 1.05, .1, -1.05], [s * .95, .9, .95], .05, .05, 0x55504c); t.bar(METAL, [-1.05, .1, s * 1.05], [.95, .9, s * .95], .05, .05, 0x55504c); } t.box(WD, 2.5, .14, 2.5, [0, 1.06, 0], [0, 0, 0], 0x8a6444);
      const g = new THREE.CylinderGeometry(1.42, 1.24, 2.1, 24, 1, true); scaleUv(g, 1); const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * 7, u.getY(i) * 2.1); t.geo(WD, shade(g, .8, 1.1), [0, 2.18, 0], [0, 0, 0], 0xb48058);
      for (const [y, r] of [[1.35, 1.27], [1.82, 1.31], [2.3, 1.35], [2.78, 1.39], [3.15, 1.43]]) t.torus(METAL, r, .035, [0, y, 0], [PI / 2, 0, 0], 0xd6ccb8, 20, PI * 2, 3);
      t.cyl(TL, 1.66, .12, .72, [0, 3.58, 0], [0, 0, 0], 0x8a8894, 18).torus(METAL, 1.66, .045, [0, 3.23, 0], [PI / 2, 0, 0], 0x77746e, 26, PI * 2, 4).ball(METAL, .12, [0, 3.98, 0], 0x8a847a);
      for (const s of [-.2, .2]) t.bar(METAL, [-1.5, .1, s], [-1.5, 3.2, s], .04, .04, 0x55504c); for (let y = .3; y < 3.2; y += .3) t.bit(METAL, .04, .03, .4, [-1.5, y, 0], [0, 0, 0], 0x55504c); }
    solid.box((x0 + .6 + x1) / 2, cz, w - .5, d, 0, Y - 1, Y + H); solid.box(x0 + .1, z0 + 2.3, .9, 3.4, 0, Y - 1, Y + 2.5); solid.box(x0 + .1, z1 - 2.8, .9, 4.6, 0, Y - 1, Y + 2.5); marks.box((x0 + x1) / 2, cz, w + 1, d + 1);
  }

  const wheel = (f: Frame, x: number, y: number, z: number, r = .42) => { const s = Math.sign(z) || 1; f.torus(C, r - .13, .135, [x, y, z], [0, 0, 0], 0x2e2a2c, 14, PI * 2, 6).cyl(C, r - .14, r - .14, .2, [x, y, z], [PI / 2, 0, 0], 0x262224, 16).cyl(METAL, r - .2, r - .2, .06, [x, y, z + s * .1], [PI / 2, 0, 0], 0xb9b2a6, 16).torus(METAL, r - .2, .022, [x, y, z + s * .13], [0, 0, 0], 0xdcd6c8, 18, PI * 2, 4).ball(METAL, .09, [x, y, z + s * .13], 0xeae4d6, [1, 1, .55]); for (let i = 0; i < 5; i++) { const a = i / 5 * PI * 2; f.bit(METAL, .032, .032, .03, [x + Math.cos(a) * (r - .28), y + Math.sin(a) * (r - .28), z + s * .14], [0, 0, a], 0x5a544c); } };
  const pane = (f: Frame, pts: number[][], z: number, frame: number) => { const s = Math.sign(z), g = new THREE.ShapeGeometry(poly(pts)); if (s < 0) { const i = g.index!; for (let k = 0; k < i.count; k += 3) { const a = i.getX(k + 1); i.setX(k + 1, i.getX(k + 2)); i.setX(k + 2, a); } const n = g.attributes.normal; for (let k = 0; k < n.count; k++) n.setZ(k, -1); } f.geo(GLASS, g, [0, 0, z], [0, 0, 0], 0x7a9aaa); pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length]; f.bar(CAR, [p[0], p[1], z], [q[0], q[1], z], .06, .045, frame); }); const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), a = Math.min(...xs), b = Math.max(...xs), c = Math.min(...ys), d = Math.max(...ys); f.bar(C, [a + (b - a) * .2, c + .1, z + s * .006], [a + (b - a) * .45, d - .12, z + s * .006], .045, .004, 0xcfe6ee); };
  const rust = (f: Frame, x: number, y: number, z: number, r: number) => { const g = new THREE.CircleGeometry(r, 9), p = g.attributes.position; for (let i = 1; i < p.count; i++) { const k = R(.45, 1.2); p.setXY(i, p.getX(i) * k, p.getY(i) * k * .65); } f.geo(C2, g, [x, y, z], [0, 0, R(-.4, .4)], pick([0x8a4420, 0x6e3418, 0x9a5428])); for (let i = 0; i < 4; i++) f.geo(C2, new THREE.CircleGeometry(R(.015, .035), 6), [x + R(-r, r) * 1.3, y + R(-r, r), z + Math.sign(z) * .001], [0, 0, 0], 0x7a3a1a); };
  { const f = new Frame(near, [-8.85, 0, 6.7], -.1), dk = 0xa83c22, dark = 0x3a2420; f.M.scale(v3(1.06, 1.06, 1.06));
    const v = f.sub([0, 0, 0], PI);
    const body: Body = {
      top: [[-2.68, .95], [-2.64, 1.16], [-2.5, 1.33], [-2.2, 1.43], [-1.95, 1.48], [-1.45, 2.24], [-1.22, 2.47], [-.9, 2.62], [-.3, 2.7], [1.5, 2.7], [2.15, 2.62], [2.45, 2.45], [2.62, 2.15], [2.68, 1.7]],
      bottom: [[-2.68, .82], [-2.6, .62], [-2.45, .52], [2.45, .52], [2.6, .62], [2.68, .85]],
      half: [[-2.68, .7], [-2.6, .86], [-2.42, .97], [-2.0, 1.04], [2.2, 1.05], [2.48, 1.0], [2.62, .93], [2.68, .84]],
      arches: [[-1.68, .44, .57], [1.68, .44, .57]], belt: 1.45, tumble: .13, roof: .46,
    };
    { const g = loft(body, .11), P = g.attributes.position, C = new Float32Array(P.count * 3), base = new THREE.Color(0xc4482a), pale = new THREE.Color(0xdc7a52), dirt = new THREE.Color(0x74523e), c = new THREE.Color();
      for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), n = noise(x * 2.1 + z, y * 2.6 + z * 1.9), m = noise(x * .9 + 9, y * 1.1 + z * .7); c.copy(base).lerp(pale, clamp((y - 1.75) / .8 * .75 + (m - .5) * 1.3)).lerp(dirt, clamp((1.12 - y) / .6 * (.35 + n * 1.1))); C.set([c.r, c.g, c.b], i * 3); }
      g.setAttribute('color', new THREE.BufferAttribute(C, 3)); v.geo(CAR, g); }
    v.box(C, 4.9, .2, 1.7, [0, .55, 0], [0, 0, 0], 0x2c2628, .05);
    const zAt = (y: number) => 1.045 - .13 * clamp((y - 1.45) / .9);
    const side = (m: THREE.Material, s: number, pts: number[][], off: number, tint: number) => { const g = new THREE.ShapeGeometry(poly(pts), 6), P = g.attributes.position; for (let i = 0; i < P.count; i++) P.setZ(i, s * (zAt(P.getY(i)) + off)); if (s < 0) { const I = g.index!; for (let i = 0; i < I.count; i += 3) { const t = I.getX(i); I.setX(i, I.getX(i + 1)); I.setX(i + 1, t); } } g.computeVertexNormals(); v.geo(m, g, [0, 0, 0], [0, 0, 0], tint); };
    for (const q of [-1, 1]) {
      for (const x of [-1.68, 1.68]) { v.torus(CAR, .59, .085, [x, .44, q * 1.0], [0, 0, 0], dk, 18, PI, 7); wheel(v, x, .43, q * .9, .43); }
      for (const [k, W] of [[[-1.8, 1.62], [-.86, 1.62], [-.86, 2.3], [-1.28, 2.3], [-1.42, 2.22]], [[-.66, 1.66], [.28, 1.66], [.34, 1.74], [.34, 2.22], [.26, 2.3], [-.66, 2.3]], [[1.36, 1.8], [1.48, 1.72], [2.02, 1.72], [2.14, 1.82], [2.14, 2.16], [2.02, 2.26], [1.48, 2.26], [1.36, 2.16]]].entries()) {
        side(GLASS, q, W, .012, 0x6f93a8); v.tube(CAR, [...W, W[0]].map(p => [p[0], p[1], q * (zAt(p[1]) + .02)] as V3), .033, dark, W.length * 5, 4);
        if (k < 2) v.bar(C, [W[0][0] + .18, 1.74, q * (zAt(1.74) + .022)], [W[0][0] + .42, 2.12, q * (zAt(2.12) + .022)], .045, .004, 0xd4eaf2);
        else for (const e of [[1.4, 1.6], [2.1, 1.9]]) side(C, q, [[e[0], 2.23], [e[1], 2.23], [(e[0] + e[1]) / 2, 1.98], [e[0] === 1.4 ? e[0] : e[1], 1.76]], .02, 0xf2d9a0); }
      for (const [x, y0, y1] of [[-1.92, .9, 2.0], [-.76, .62, 2.36], [.46, .62, 2.36]]) v.tube(C, [y0, (y0 + y1) / 2, y1].map(y => [x, y, q * (zAt(y) + .006)] as V3), .012, 0x6a2414, 8, 3);
      v.box(METAL, .2, .055, .05, [-1.02, 1.46, q * 1.07], [0, 0, 0], 0xd8d0c4, .018);
      v.bar(CAR, [-2.3, 1.05, q * 1.05], [2.5, 1.05, q * 1.035], .056, .03, 0xf0d6a4);
      v.geo(MK, markPlane('words', 3.05, .5), [.56, 1.34, q * (zAt(1.34) + .03)], [0, q > 0 ? 0 : PI, 0]);
      v.geo(MK, markPlane('dust', 1.6, .46), [-.1, .74, q * 1.062], [0, q > 0 ? 0 : PI, 0], 0x8a6a50); v.geo(MK, markPlane('dust', 1.1, .7), [2.2, .9, q * 1.056], [0, q > 0 ? 0 : PI, 0], 0x8a6a50);
      v.tube(METAL, [[-1.82, 1.55, q * 1.02], [-1.98, 1.66, q * 1.2], [-2.0, 1.76, q * 1.26]], .025, 0x55504c, 8).box(CAR, .12, .4, .24, [-2.01, 1.82, q * 1.3], [0, q * .25, 0], dk, .055).bit(GLASS, .02, .3, .17, [-1.94, 1.82, q * 1.29], [0, q * .25, 0], 0xaaccdd);
      rust(v, .95, .8, q * 1.064, .36); rust(v, -.55, .7, q * 1.064, .24); rust(v, .1, .66, q * 1.066, .18); rust(v, -1.6, 1.34, q * 1.062, .14); rust(v, 2.36, 1.5, q * (zAt(1.5) + .01), .16); rust(v, -2.2, 1.1, q * 1.05, .12); rust(v, 1.7, 2.45, q * (zAt(2.3) - .02), .1);
      v.cyl(METAL, .18, .18, .09, [-2.67, 1.02, q * .66], [0, 0, PI / 2], 0xe6e0d4, 14).cyl(GLASS, .13, .125, .04, [-2.73, 1.02, q * .66], [0, 0, PI / 2], 0xfff2c8, 14).ball(C, .035, [-2.755, 1.05, q * .7], 0xffffff, [.4, 1, 1], 0).box(CAR, .05, .09, .2, [-2.69, .77, q * .62], [0, 0, 0], 0xffa030, .02);
      v.box(CAR, .08, .38, .15, [2.68, 1.25, q * .7], [0, 0, 0], 0xc82a1c, .035).box(CAR, .08, .11, .15, [2.68, .99, q * .7], [0, 0, 0], 0xf0a030, .025);
    }
    rust(v.sub([0, 0, 0], PI / 2), .5, 1.0, 2.69, .14);
    { const g = v.sub([-1.7, 1.86, 0], [0, 0, -.575]); g.bit(GLASS, .03, .86, 1.6, [-.045, 0, 0], [0, 0, 0], 0x86a8b8); g.tube(CAR, [[-.06, -.45, -.8], [-.06, -.45, .8], [-.06, .45, .76], [-.06, .45, -.76], [-.06, -.45, -.8]], .035, dark, 32, 4).bit(CAR, .05, .9, .06, [-.07, 0, 0], [0, 0, 0], dark);
      for (const q of [-.55, .25]) g.bar(C, [-.085, -.42, q], [-.085, .02, q + .34], .016, .03, 0x221c1e); g.tube(C, [[-.064, .3, .55], [-.064, .1, .35], [-.064, .16, .14], [-.064, -.06, -.02]], .006, 0xeef6fa, 8, 3).tube(C, [[-.064, .1, .35], [-.064, -.12, .46]], .005, 0xeef6fa, 4, 3); }
    v.box(C, .06, .32, .72, [-2.68, .88, 0], [0, 0, 0], 0x2a2426, .02); for (let i = 0; i < 4; i++) v.box(METAL, .03, .032, .68, [-2.715, .77 + i * .075, 0], [0, 0, 0], 0xc8c0b0, .01);
    for (const [x, t] of [[-2.7, .05], [2.7, -.02]]) { const s = Math.sign(x); v.tube(METAL, [[x - s * .3, .6, -1.02], [x, .58 + t, -.8], [x + s * .06, .58, 0], [x, .58 - t, .8], [x - s * .3, .6, 1.02]], .085, 0xaaa294, 20, 7); for (const q of [-.6, .6]) v.box(C, .1, .24, .1, [x + s * .1, .58, q], [0, 0, 0], 0x3c3438, .035); }
    v.box(C, .03, .14, .42, [-2.86, .55, 0], [0, 0, 0], 0xf4ecd8, .008);
    v.box(C, .52, .07, 1.5, [-2.22, 1.42, 0], [0, 0, .15], 0x231c1e, .02).box(METAL, .34, .22, .6, [-2.22, 1.5, .1], [0, 0, .12], 0x77706a, .07).cyl(METAL, .17, .17, .12, [-2.22, 1.66, .1], [0, 0, .12], 0x4a4644, 14).cyl(CAR, .08, .08, .2, [-2.28, 1.52, -.48], [0, 0, 0], 0x3f7a9a, 10).box(C, .26, .2, .3, [-2.18, 1.52, .55], [0, 0, 0], 0x2c2a30, .03);
    v.tube(C, [[-2.18, 1.64, .55], [-2.45, 1.76, .35], [-2.3, 1.66, .12]], .03, 0xc8301c, 10).tube(C, [[-2.3, 1.6, -.48], [-2.5, 1.72, -.25], [-2.3, 1.62, .0]], .045, 0x2a2628, 10).tube(METAL, [[-2.4, 1.46, -.68], [-2.55, 1.56, -.5], [-2.45, 1.44, -.25]], .025, 0xc8c0b0, 8);
    { const g = v.sub([-1.96, 1.5, 0], [0, 0, -.95]); g.box(CAR, .66, .07, 1.66, [-.33, 0, 0], [0, 0, 0], 0xc4482a, .03).box(C, .5, .02, 1.4, [-.33, -.04, 0], [0, 0, 0], 0x6a2c10, .008); rust(g.sub([0, 0, 0], [-PI / 2, 0, 0]), -.4, .3, .045, .14); }
    v.bar(METAL, [-2.48, 1.36, -.66], [-2.37, 2.0, -.7], .025, .025, 0x55504c);
    for (const q of [-.68, .68]) { v.tube(METAL, [[-.6, 2.82, q], [.8, 2.86, q], [1.9, 2.82, q]], .028, 0x55504c, 12); for (const x of [-.6, .2, 1.1, 1.9]) v.bit(METAL, .04, .17, .04, [x, 2.73, q], [0, 0, 0], 0x55504c); v.bar(METAL, [2.76, .9, q * .5], [2.56, 2.8, q * .5], .035, .035, 0x8d867a); }
    for (const x of [-.45, .6, 1.75]) v.bit(METAL, .04, .04, 1.36, [x, 2.84, 0], [0, 0, 0], 0x55504c); for (let y = 1.1; y < 2.6; y += .3) v.bit(METAL, .03, .03, .68, [2.76 - (y - .9) / 1.9 * .2, y, 0], [0, 0, 0], 0x8d867a);
    v.cyl(C, .2, .2, 1.25, [1.25, 3.06, 0], [PI / 2, 0, 0], 0x8a4a3a, 12).torus(C, .21, .018, [1.25, 3.06, .35], [0, 0, 0], 0xe8d8a8, 14, PI * 2, 4).torus(C, .21, .018, [1.25, 3.06, -.35], [0, 0, 0], 0xe8d8a8, 14, PI * 2, 4).box(WD, .72, .4, .62, [.05, 3.06, -.08], [0, -.2, 0], 0xc89058, .04).cyl(C, .14, .18, .3, [-.5, 3.0, .3], [0, 0, 0], 0x4f7a6a, 10);
    const t = f.sub([0, .03, 0]); t.box(CAR, .62, .26, .28, [1.0, .13, 1.62], [0, .3, 0], 0xc8301c, .04).tube(METAL, [[.82, .27, 1.57], [.86, .4, 1.57], [1.14, .4, 1.66], [1.18, .27, 1.66]], .018, 0xaaa294, 10).bar(METAL, [1.55, .02, 1.5], [1.95, .02, 1.72], .05, .02, 0xc8c0b0).torus(METAL, .055, .022, [1.99, .03, 1.74], [PI / 2, 0, 0], 0xc8c0b0, 10, 4.6, 5).cyl(CAR, .1, .1, .22, [2.35, .11, 1.45], [0, 0, 0], 0x3f6e8a, 10).cyl(METAL, .012, .02, .24, [2.43, .29, 1.45], [0, 0, -.8], 0xc8c0b0, 6);
    t.box(METAL, .3, .05, .2, [2.95, .03, .35], [0, 0, 0], 0x55504c).bar(METAL, [2.95, .05, .35], [2.84, .42, .3], .07, .07, 0x77706a);
    { const g = f.sub([-2.45, .42, 1.34], [-.22, -.15, 0]); wheel(g, 0, 0, 0, .42); }
    f.sub([.2, .33, 1.42], [-.2, .06, .02]).box(C, .86, .5, .03, [0, 0, 0], [0, 0, 0], 0xb88a54, .008).pic(PIC, 'ready', .82, .38, [0, .03, .018]);
    for (let i = 0; i < 3; i++) f.box(ST, .3, .1, .18, [-1.2 + (i % 2) * .03, .05 + i * .1, 1.2], [0, R(-.2, .2), 0], 0xd9735a, .012, 1);
    solid.box(-8.75, 6.7, 5.8, 2.4, -.1, Y - 1, Y + 2.8); }
  { const f = new Frame(near, [14.0, 0, 0], PI - .08), red = 0xd63a2c, white = 0xf6efdc, W = 2.06, z = W / 2;
    const s = new THREE.Shape(); s.moveTo(-2.45, .6); s.lineTo(-2.45, 1.36); s.lineTo(.02, 1.36); s.lineTo(.04, 1.98); s.quadraticCurveTo(.08, 2.12, .3, 2.13); s.lineTo(1.1, 2.12); s.quadraticCurveTo(1.3, 2.1, 1.4, 1.95); s.lineTo(1.72, 1.45); s.quadraticCurveTo(2.2, 1.45, 2.55, 1.35); s.quadraticCurveTo(2.68, 1.28, 2.68, 1.05); s.lineTo(2.66, .62); s.lineTo(2.32, .55); s.absarc(1.75, .46, .57, .1, PI - .1, false); s.lineTo(-.95, .56); s.absarc(-1.52, .46, .57, .1, PI - .1, false); s.closePath();
    f.geo(CAR, shade(hull(s, W, .13), .72, 1.14), [0, 0, 0], [0, 0, 0], red);
    f.box(C, 4.8, .22, 1.6, [0, .58, 0], [0, 0, 0], 0x2c2628, .05);
    for (const x of [-1.52, 1.75]) for (const q of [-1, 1]) { f.torus(CAR, .59, .08, [x, .46, q * (z - .02)], [0, 0, 0], 0xa82a20, 16, PI, 7); wheel(f, x, .44, q * (z - .1), .45); }
    for (const q of [-1, 1]) { const zz = q * (z + .006);
      pane(f, [[.2, 1.5], [1.56, 1.5], [1.24, 1.98], [.22, 1.99]], zz, 0x3a2024); f.bit(C, .018, .92, .012, [.14, 1.05, zz], [0, 0, 0], 0x6a1c12).bit(C, .018, .76, .012, [1.68, 1.05, zz], [0, 0, 0], 0x6a1c12).box(METAL, .18, .05, .05, [.38, 1.32, zz + q * .02], [0, 0, 0], 0xe6e0d4, .016);
      f.box(CAR, 4.9, .07, .035, [0, 1.12, zz], [0, 0, 0], white, .012).box(CAR, 1.5, .05, .035, [1.9, .98, zz], [0, 0, 0], white, .012).box(METAL, 1.7, .1, .24, [.12, .5, q * (z - .02)], [0, 0, 0], 0x8d867a, .04);
      f.tube(METAL, [[1.56, 1.52, q * z], [1.74, 1.58, q * (z + .18)], [1.76, 1.66, q * (z + .22)]], .022, 0x8d867a, 8).box(CAR, .1, .3, .2, [1.77, 1.72, q * (z + .26)], [0, 0, 0], 0xd8d0c0, .04);
      f.cyl(METAL, .14, .14, .08, [2.66, .98, q * .76], [0, 0, PI / 2], 0xe6e0d4, 12).cyl(GLASS, .1, .095, .04, [2.71, .98, q * .76], [0, 0, PI / 2], 0xfff2c8, 12).box(CAR, .07, .3, .14, [-2.46, 1.05, q * .88], [0, 0, 0], 0xb81c14, .025);
      rust(f, -.5, .85, q * (z + .009), .14); rust(f, 2.3, .82, q * (z + .009), .12); }
    { const g = f.sub([1.57, 1.73, 0], [0, 0, .57]); g.bit(GLASS, .03, .54, W - .26, [.035, 0, 0], [0, 0, 0], 0x86a8b8).bit(CAR, .05, .58, .05, [.04, 0, 0], [0, 0, 0], 0x3a2024); for (const q of [-.45, .3]) g.bar(C, [.07, -.24, q], [.07, .06, q - .28], .015, .028, 0x221c1e); }
    f.box(C, .06, .4, 1.1, [2.66, .98, 0], [0, 0, 0], 0x2a2426, .02); for (let i = 0; i < 5; i++) f.box(METAL, .03, .03, 1.06, [2.7, .83 + i * .075, 0], [0, 0, 0], 0xd4ccbc, .008);
    for (const x of [2.76, -2.56]) f.box(METAL, .22, .2, W + .1, [x, .63, 0], [0, 0, 0], 0xb8b0a2, .08);
    const h = new THREE.Shape(); h.moveTo(-2.62, 1.36); h.lineTo(-2.62, 2.85); h.quadraticCurveTo(-2.6, 3.08, -2.3, 3.1); h.quadraticCurveTo(-.5, 3.22, 1.25, 3.08); h.quadraticCurveTo(1.72, 2.98, 1.74, 2.62); h.quadraticCurveTo(1.72, 2.24, 1.3, 2.18); h.lineTo(-.02, 2.16); h.lineTo(-.04, 1.36); h.closePath();
    f.geo(CAR, shade(hull(h, W + .22, .12), .84, 1.08), [0, 0, 0], [0, 0, 0], white);
    const hz = (W + .22) / 2;
    f.box(CAR, 4.2, .1, W + .32, [-.45, 3.12, 0], [0, 0, 0], 0x6c9a7a, .045);
    for (const q of [-1, 1]) { const zz = q * (hz + .008);
      f.box(CAR, 2.62, .14, .025, [-1.31, 1.74, zz], [0, 0, 0], 0x6c9a7a, .01).box(CAR, 4.1, .06, .025, [-.5, 2.2, zz], [0, 0, 0], 0xe8a83c, .008);
      for (const [x, y, w2, h2] of [[-1.95, 2.56, .8, .5], [-.72, 2.56, .95, .5], [.92, 2.66, .66, .36]]) { pane(f, [[x - w2 / 2, y - h2 / 2], [x + w2 / 2, y - h2 / 2], [x + w2 / 2, y + h2 / 2], [x - w2 / 2, y + h2 / 2]], zz + q * .006, 0x8a8478); for (const k of [-1, 1]) cloth(f, [[x + k * w2 * .46, y + h2 * .42, zz + q * .03], [x + k * w2 * .08, y + h2 * .42, zz + q * .03], [x + k * w2 * .32, y - h2 * .05, zz + q * .03], [x + k * w2 * .46, y - h2 * .4, zz + q * .03]], [0, 0, .1, .15], 0xf0a0a0); }
      f.box(WD, 1.05, .1, .16, [-.72, 2.24, q * (hz + .08)], [0, 0, 0], 0xa8703c, .02); for (let i = 0; i < 8; i++) f.ball(C, .065, [-1.16 + i * .126, 2.33 + R(-.02, .02), q * (hz + .08)], i % 3 ? 0x5f9a3c : 0xe8503c, [1, .85, 1], 0); }
    f.box(WD, .08, 1.35, .72, [-2.63, 2.1, -.25], [0, 0, 0], 0x6c9a7a).bit(GLASS, .03, .36, .36, [-2.68, 2.44, -.25], [0, 0, 0], 0x5a7a8a).ball(METAL, .04, [-2.69, 2.02, -.04], 0xe2b85a).box(METAL, .34, .05, .7, [-2.82, 1.3, -.25], [0, 0, 0], 0x8d867a);
    for (const q of [.45, .82]) f.bar(METAL, [-2.7, 1.2, q], [-2.7, 3.35, q], .035, .035, 0xaaa294); for (let y = 1.45; y < 3.2; y += .28) f.bit(METAL, .035, .03, .38, [-2.7, y, .635], [0, 0, 0], 0xaaa294);
    for (const q of [-.9, .9]) { f.tube(METAL, [[-2.4, 3.3, q], [-.8, 3.34, q], [.4, 3.3, q]], .025, 0x8d867a, 8); for (const x of [-2.4, -.8, .4]) f.bit(METAL, .035, .14, .035, [x, 3.23, q], [0, 0, 0], 0x8d867a); }
    f.cyl(C, .17, .17, 1.6, [-1.5, 3.42, -.2], [PI / 2, 0, PI / 2], 0x9a3a4a, 10).box(WD, .7, .34, .6, [.0, 3.42, .15], [0, .1, 0], 0xc89058, .04).cyl(METAL, .08, .08, .34, [-2.05, 3.4, .55], [0, 0, 0], 0x55504c, 8).cyl(METAL, .14, .04, .08, [-2.05, 3.6, .55], [0, 0, 0], 0x55504c, 8);
    solid.box(14, 0, 5.5, 2.45, -.08, Y - 1, Y + 3.3); }

  const chair = (x: number, z: number, ry: number, kind: number, tint: number, y = .14, s = 1) => {
    const f = new Frame(near, [x, y, z], ry), leg = (lx: number, lz: number, h: number, c: number, w = .05) => f.bar(WD, [lx * 1.08, 0, lz * 1.08], [lx, h, lz], w, w, c);
    if (kind === 0) { for (const a of [-.17, .17]) { leg(a, .17, .44, tint); f.bar(WD, [a * 1.08, 0, -.19], [a, .46, -.17], .052, .052, tint).bar(WD, [a, .46, -.17], [a * 1.04, .92, -.23], .048, .048, tint); } f.box(WD, .42, .05, .42, [0, .45, 0], [0, 0, 0], tint, .015); for (const q of [.62, .74, .86]) f.box(WD, .34, .07, .025, [0, q, -.195 - (q - .46) * .1], [-.1, 0, 0], tint, .01); f.bit(WD, .34, .025, .025, [0, .18, .17], [0, 0, 0], tint).bit(WD, .34, .025, .025, [0, .18, -.18], [0, 0, 0], tint); }
    else if (kind === 1) { f.cyl(C, .2, .21, .07, [0, .36, 0], [0, 0, 0], 0xc9a462, 12).torus(WD, .205, .028, [0, .36, 0], [PI / 2, 0, 0], tint, 14); for (let k = 0; k < 3; k++) { const a = k * 2.094; f.bar(WD, [Math.sin(a) * .2, 0, Math.cos(a) * .2], [Math.sin(a) * .12, .34, Math.cos(a) * .12], .045, .045, tint); } f.torus(WD, .14, .012, [0, .13, 0], [PI / 2, 0, 0], tint, 12); }
    else if (kind === 2) { for (const a of [-.26, .26]) for (const b of [-.24, .24]) leg(a, b, .24, 0x6a442c, .07); f.box(C, .66, .2, .62, [0, .31, 0], [0, 0, 0], tint, .08).box(C, .46, .1, .46, [0, .45, .05], [0, 0, 0], 0xf0e2c4, .05).box(C, .66, .58, .18, [0, .66, -.27], [-.14, 0, 0], tint, .09); for (const a of [-.3, .3]) f.box(C, .14, .24, .58, [a, .48, .02], [0, 0, 0], tint, .065); f.box(C, .3, .26, .1, [.05, .63, -.14], [-.25, .2, .1], 0xf2b531, .05); }
    else if (kind === 3) { for (const a of [-.2, .2]) { f.bar(METAL, [a, .02, .2], [a, .72, -.2], .028, .028, tint).bar(METAL, [a, .02, -.2], [a, .46, .17], .028, .028, tint); } f.box(WD, .42, .035, .36, [0, .45, .02], [0, 0, 0], 0xd9a86c, .012).box(WD, .44, .13, .025, [0, .73, -.2], [-.12, 0, 0], 0xd9a86c, .01); }
    else { for (const a of [-.19, .19]) { leg(a, .18, .42, tint); leg(a, -.18, .42, tint); f.bar(WD, [a, .42, -.18], [a, .84, -.24], .045, .045, tint); } f.box(C, .46, .08, .46, [0, .45, 0], [0, 0, 0], 0xd7b56a, .035); for (let i = -2; i <= 2; i++) f.bit(C, .46, .006, .025, [0, .492, i * .085], [0, 0, 0], 0xb08c48); f.box(WD, .46, .09, .035, [0, .84, -.24], [-.12, 0, 0], tint, .015).bar(WD, [0, .46, -.19], [0, .8, -.235], .06, .02, tint); }
    solid.circle(x, z, .24 * s, Y - 1, Y + .9);
  };
  const woods = [0xa8683c, 0xc48a54, 0x7a5034, 0x3f7a84, 0xb8503c, 0x6a8a4a, 0xd9a23c, 0xe8dcc0];
  const hat = (f: Frame, x: number, y: number, z: number, c: number, s = 1, tilt = 0) => { const g = f.sub([x, y, z], [tilt, 0, tilt * .6]); g.lathe(C2, [[.125 * s, .02 * s], [.205 * s, -.005 * s], [.215 * s, .02 * s], [.135 * s, .045 * s], [.122 * s, .15 * s], [.09 * s, .19 * s], [0, .2 * s]], [0, 0, 0], c, 8); g.torus(C, .132 * s, .019 * s, [0, .062 * s, 0], [PI / 2, 0, 0], c === 0x3a3438 ? 0xd9a23c : 0x3a2a28, 9, PI * 2, 3); };
  const felts = [0xb8402c, 0x2f6488, 0xe0a63c, 0x5b8a4a, 0x8a4a7a, 0xece2c8, 0x3a3438, 0xc86a3a, 0x3f8a8a, 0xd87890];
  const glass = (f: Frame, x: number, y: number, z: number) => { f.lathe(CAR, [[0, 0], [.028, 0], [.022, .028], [.033, .072]], [x, y, z], 0xc8661c, 8).torus(METAL, .033, .004, [x, y + .074, z], [PI / 2, 0, 0], 0xf0c860, 10, PI * 2, 3).cyl(C, .05, .05, .006, [x, y + .001, z], [0, 0, 0], 0xf4ecdc, 10); };
  const pot = (f: Frame, x: number, y: number, z: number, s = 1) => { f.lathe(METAL, [[0, 0], [.09, 0], [.11, .03], [.06, .12], [.075, .2], [.085, .23], [.05, .27], [.02, .31], [0, .32]], [x, y, z], 0xd8884c, 12, [0, 0, 0], [s, s, s]).ball(METAL, .022 * s, [x, y + .33 * s, z], 0xf0c860); f.tube(METAL, [[x + .07 * s, y + .12 * s, z], [x + .16 * s, y + .19 * s, z], [x + .2 * s, y + .27 * s, z]], .016 * s, 0xd8884c, 8).tube(METAL, [[x - .07 * s, y + .22 * s, z], [x - .16 * s, y + .17 * s, z], [x - .08 * s, y + .07 * s, z]], .012 * s, 0xb86c38, 8); };
  const table = (x: number, z: number, c: number, y = .14) => { const f = new Frame(near, [x, y, z], R(0, .5)); f.cyl(WD, .42, .42, .06, [0, .72, 0], [0, 0, 0], c, 16).torus(WD, .42, .032, [0, .72, 0], [PI / 2, 0, 0], 0xd9a86c, 20).lathe(WD, [[0, 0], [.05, 0], [.075, .1], [.035, .2], [.055, .42], [.03, .6], [.09, .69]], [0, 0, 0], c, 9); for (let k = 0; k < 4; k++) { const a = k * PI / 2; f.bar(WD, [Math.sin(a) * .3, .02, Math.cos(a) * .3], [Math.sin(a) * .03, .16, Math.cos(a) * .03], .05, .05, c); } solid.circle(x, z, .44, Y - 1, Y + 1); return f; };

  { house(11.4, 10.6, 18.6, 22.4, 6.6, 0xf2cc98, 'nS', { shutter: 0x8a3a2c });
    const w = new Frame(near, [11.4, 0, 16.5], -PI / 2);
    for (const u of [-4.2, 4.2]) win(w, u, 1.7, 1.5, 1.4, { shutter: 0x8a3a2c }); for (const u of [-3.6, 0, 3.6]) win(w, u, 4.6, .95, 1.35, { shutter: 0x8a3a2c, box: true }); door(w, 0, 1.3, 0x8a3a2c);
    w.box(WD, 4.2, .92, .1, [0, 3.0, .14], [0, 0, 0], 0x5a2c20).pic(PIC, 'cafe', 4.0, .8, [0, 3.0, .2]);
    for (const u of [-4.2, 4.2]) for (let i = 0; i < 8; i++) { const a = u - 1.2 + i * .3, b = a + .3, c = i % 2 ? 0xf4ead0 : 0xc8402c; cloth(w, [[a, 2.82, .06], [a, 2.42, 1.0], [b, 2.42, 1.0], [b, 2.82, .06]], [0, .15, .15, 0], c); cloth(w, [[a, 2.42, 1.0], [a, 2.26, 1.03], [(a + b) / 2, 2.19, 1.04], [b, 2.26, 1.03], [b, 2.42, 1.0]], [.15, .7, .9, .7, .15], c); }
    for (const u of [-4.2, 4.2]) for (const q of [-1.18, 1.18]) w.bar(METAL, [u + q, 2.2, .02], [u + q, 2.42, 1.0], .03, .03, 0x55504c);
    w.box(WD, 2.0, .08, .45, [-4.1, .5, .4], [0, 0, 0], 0x8a5634); for (const q of [-.9, .9]) w.bit(WD, .08, .46, .4, [-4.1 + q, .23, .4], [0, 0, 0], 0x6a4028); for (let i = 0; i < 3; i++) w.box(C, .56, .13, .4, [-4.75 + i * .64, .6, .4], [0, 0, 0], [0x2f6e8a, 0xc8502c, 0xd9a23c][i], .06);
    w.box(METAL, .7, .62, .5, [1.75, .45, .45], [0, 0, 0], 0x55504c, .06).bit(C, .3, .18, .02, [1.75, .4, .71], [0, 0, 0], 0xff8a30); for (const q of [-.28, .28]) w.bit(METAL, .06, .16, .06, [1.75 + q, .08, .45], [0, 0, 0], 0x3a3634);
    pot(w, 1.62, .76, .45, 1.5); w.cyl(METAL, .06, .06, 2.2, [2.0, 1.8, .2], [0, 0, 0], 0x55504c, 8);
    w.box(WD, 1.3, .05, .24, [-1.75, 1.55, .12], [0, 0, 0], 0xa8703c); for (let i = 0; i < 6; i++) glass(w, -2.25 + i * .2, 1.58, .13); pot(w, -1.2, 1.58, .13, .8);
    const t1 = table(8.3, 11.8, 0x2f6e8a); t1.box(C, .26, .03, .2, [-.08, .77, .06], [0, .3, 0], 0xf6eed8).box(C, .25, .02, .19, [-.06, .795, .07], [0, -.1, 0], 0xf0e4c4).cyl(CAR, .012, .012, .19, [.12, .77, .12], [PI / 2, 0, .7], 0xd8201c, 6); glass(t1, .18, .76, -.1); pot(t1, -.14, .76, -.19, .7);
    const t2 = table(8.3, 18.2, 0x8a5634); t2.box(WD, .5, .05, .4, [0, .775, 0], [0, .15, 0], 0x7a4a2c).pic(PIC, 'game', .44, .34, [0, .802, 0], [-PI / 2, 0, .15]); for (let i = 0; i < 12; i++) t2.cyl(C, .022, .022, .014, [-.17 + (i % 6) * .068, .812, (i < 6 ? -.12 : .11) + R(-.02, .02)], [0, 0, 0], i % 3 ? 0xf6eed8 : 0x7a2e1c, 8); t2.bit(C, .03, .03, .03, [.04, .822, 0], [.0, .5, 0], 0xffffff).bit(C, .03, .03, .03, [-.05, .822, .02], [0, .9, 0], 0xffffff); glass(t2, -.28, .76, .18); glass(t2, .28, .76, -.16); pot(w, -1.9, .54, 1.8, 1.1);
    for (const [x, z, a, k, c] of [[8.3, 11.0, 0, 0, 0x3f7a84], [9.15, 11.9, -1.6, 1, 0xa8683c], [7.5, 12.3, 2.1, 1, 0x7a5034], [8.3, 19.0, PI, 0, 0xb8503c], [9.15, 18.0, -1.4, 4, 0xc48a54], [7.45, 17.8, 1.6, 1, 0xa8683c], [9.6, 14.6, -1.8, 1, 0x3f7a84]]) chair(x, z, a, k, c);
    const o = new Frame(near, [10.6, .14, 13.2]); for (const [x, z, s] of [[0, 0, 1], [0, 6.6, 1]]) { o.box(CAR, .34, .44, .34, [x, .22, z], [0, .2, 0], s ? 0x3f6e9a : 0, .03); for (let i = 0; i < 12; i++) o.ball(C, R(.09, .16), [x + R(-.15, .15), .55 + R(0, .3), z + R(-.15, .15)], pick([0x4f8a34, 0x6fa044, 0x3f7030]), [1, .85, 1], 0); }
  }

  { const f = new Frame(near, [-17.2, .14, 15.6], PI / 2), W = 4.8, D = 2.4, H = .42;
    for (let i = 0; i < 16; i++) f.box(WD, W / 16 - .012, .07, D, [-W / 2 + (i + .5) * W / 16, H - .035, 0], [0, 0, 0], pick([0xd0a070, 0xc29060, 0xdcae7c]), .012);
    f.box(WD, W - .06, H - .1, .06, [0, (H - .1) / 2 + .02, D / 2 - .05], [0, 0, 0], 0x8a5c3c); for (let i = 0; i <= 6; i++) f.box(WD, .09, H - .07, .09, [-W / 2 + .06 + i * (W - .12) / 6, (H - .07) / 2, D / 2], [0, 0, 0], 0x6a4430);
    for (const s of [-1, 1]) f.box(WD, .06, H - .1, D - .1, [s * (W / 2 - .05), (H - .1) / 2, 0], [0, 0, 0], 0x8a5c3c);
    f.box(WD, .9, .2, .34, [0, .1, D / 2 + .22], [0, 0, 0], 0xb98a5c);
    for (const s of [-1, 1]) f.box(WD, .14, 2.7, .14, [s * 2.3, H + 1.35, -D / 2 + .1], [0, 0, 0], 0x8a5c3a).ball(WD, .11, [s * 2.3, H + 2.78, -D / 2 + .1], 0xc4925c);
    f.box(WD, 4.9, .1, .1, [0, H + 2.55, -D / 2 + .1], [0, 0, 0], 0x8a5c3a).pic(PIC, 'cloth', 4.3, 1.9, [0, H + 1.5, -D / 2 + .14]).pic(PIC, 'cloth', 4.3, 1.9, [0, H + 1.5, -D / 2 + .12], [0, PI, 0]);
    for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { const a = s * (2.22 - i * .11), b = s * (2.22 - (i + 1) * .11), za = -D / 2 + .2 + (i % 2) * .07, zb = -D / 2 + .2 + ((i + 1) % 2) * .07; cloth(f, [[a, H + 2.52, za], [a + s * .03, H + .2, za], [b + s * .03, H + .2, zb], [b, H + 2.52, zb]], [0, .8, .8, 0], i % 2 ? 0xa8281c : 0xc8402c); }
    bunting([-18.25, 3.3, 18.0], [-18.25, 3.3, 13.2], .2); bunting([-18.25, 3.3, 13.2], [-13.6, 2.3, 9.6], .25); bunting([-18.25, 3.3, 18.0], [-13.2, 2.4, 22.2], .25);
    for (const [x, z] of [[-13.6, 9.6], [-13.2, 22.2]]) { F.box(WD, .1, 2.2, .1, [x, 1.25, z], [0, 0, 0], 0x8a5c3a).box(ST, .34, .2, .34, [x, .24, z], [0, 0, 0], 0xd9c4a2); solid.circle(x, z, .14); }
    { const q = f.sub([-1.4, H, .3]); q.cyl(C, .17, .19, .42, [0, .21, 0], [0, 0, 0], 0x6a4430, 10); for (let i = 0; i < 14; i++) { const a = i / 14 * PI * 2; q.ball(C, .1, [Math.cos(a) * .24, .7 + Math.sin(a) * .24, 0], i % 2 ? 0xf6b81c : 0xffd23c, [1.5, .6, .3], 0, [0, 0, a]); } q.cyl(C, .17, .17, .08, [0, .7, 0], [PI / 2, 0, 0], 0x7a4a20, 14);
      const m = f.sub([.1, H, .5]); m.cyl(C, .12, .14, .4, [0, .2, 0], [0, 0, 0], 0xf2e4c4, 10).lathe(C2, [[.36, 0], [.33, .1], [.2, .22], [0, .27]], [0, .4, 0], 0xd83424, 16); for (let i = 0; i < 9; i++) { const a = i * 2.4, r = .08 + (i % 3) * .08; m.ball(C, .045, [Math.cos(a) * r, .66 - r * .65, Math.sin(a) * r], 0xfff8ea, [1, .45, 1], 0); }
      const n = f.sub([1.45, H, .2]); n.ball(C, .27, [0, .3, 0], 0xe8862a, [1, 1.12, 1], 2).ball(C, .29, [0, .46, 0], 0x8a5a2c, [1.02, .55, 1.02], 1).cyl(C, .03, .02, .16, [.02, .66, 0], [0, 0, -.3], 0x6a4420, 6); }
    solid.floor(-17.2, 15.6, W, D, PI / 2, Y + H + .14); solid.box(-18.2, 15.6, .3, W, 0, Y - 1, Y + 3);
    for (let row = 0; row < 4; row++) for (let i = 0; i < 7; i++) { if (rnd() < .16 || (i === 3 && row < 3)) continue; const x = -14.1 + row * 1.55 + R(-.22, .22), z = 11.7 + i * 1.22 + R(-.2, .2), k = pick([0, 0, 1, 3, 4, 4, 2]); chair(x, z, -PI / 2 + R(-.3, .3), k, k === 2 ? pick([0x8a3a4a, 0x3f6e6a, 0xa8682c]) : k === 3 ? 0x77808a : pick(woods)); if (rnd() < .14) hat(F, x, .14 + (k === 1 ? .4 : .5), z, pick(felts), 1, R(-.1, .1)); }
  }
  { chair(2.7, 2.2, .1, 2, 0x8a3a5a, 0); const t = new Frame(near, [2.7, 0, 2.2], .1); t.box(C, .5, .06, .2, [0, .97, -.3], [-.14, 0, 0], 0x2f6e8a, .025); for (let i = 0; i < 10; i++) t.bit(C, .03, .12, .012, [-.22 + i * .049, .9, -.215], [-.1, 0, 0], 0xe8d8a8);
    chair(3.6, 1.75, -.5, 1, 0xa8683c, 0); glass(new Frame(near, [3.6, .4, 1.75]), 0, 0, 0);
    for (const [x, z, a, k, c, y] of [[-3.4, 2.65, .15, 0, 0x3f7a84, 0], [-6.05, 1.25, .5, 4, 0xc48a54, 0], [4.55, 1.2, -.35, 0, 0xb8503c, 0], [-7.6, -9.5, 2.3, 0, 0x6a8a4a, 0], [9.6, -13.6, -1.2, 3, 0x77808a, .14], [-8.5, -21.6, .7, 2, 0x3f6e6a, .14], [-6.8, -21.9, .2, 0, 0xa8683c, .14], [3.6, -21.6, -.6, 4, 0xd9a23c, .14], [12.6, -13.2, -1.9, 0, 0xc48a54, .14]]) chair(x, z, a, k, c, y); }

  { const f = new Frame(near, [-5.1, 0, 1.65], .28);
    f.box(WD, .66, .4, .5, [0, .2, 0], [0, 0, 0], 0xc89458, .02); for (const x of [-.31, .31]) for (const z of [-.23, .23]) f.box(WD, .07, .44, .07, [x, .22, z], [0, 0, 0], 0x8a5c34); f.pic(PIC, 'radio', .52, .2, [0, .22, .256]);
    f.bar(WD, [-.1, .42, .05], [.14, .43, .12], .025, .02, 0xd9a86c).ball(WD, .05, [.17, .43, .13], 0xd9a86c, [1.3, .4, 1], 1, [0, -.3, 0]);
    f.tube(METAL, [[-.24, .4, -.16], [-.27, 1.0, -.2], [-.14, 1.28, -.2], [-.34, 1.36, -.2]], .009, 0xc8c0b0, 14, 4).ball(C, .035, [-.34, 1.36, -.2], 0xd83424).cyl(CAR, .08, .08, .14, [.2, .47, -.12], [0, 0, 0], 0x3f6e9a, 10);
    solid.box(-5.1, 1.65, .7, .55, .28, Y - 1, Y + .42); solid.floor(-5.1, 1.65, .66, .5, .28, Y + .42); }

  { const f = new Frame(near, [6.75, .14, 7.5], -.55), blue = 0x2f6cb4;
    for (const x of [-.2, .2]) f.box(CAR, .08, .42, .08, [x, .21, 0], [0, 0, 0], 0x24486e, .015).box(CAR, .14, .05, .3, [x, .025, 0], [0, 0, 0], 0x24486e, .015);
    f.box(CAR, .62, .82, .46, [0, .82, 0], [0, 0, .015], blue, .06).cyl(CAR, .31, .31, .46, [0, 1.23, 0], [PI / 2, 0, 0], blue, 20).torus(CAR, .315, .022, [0, 1.23, .23], [0, 0, 0], 0x5f94d0, 18, PI).box(CAR, .68, .06, .5, [0, .43, 0], [0, 0, 0], 0x24486e).box(CAR, .66, .05, .48, [0, 1.22, 0], [0, 0, 0], 0x5f94d0);
    f.box(C, .46, .075, .03, [0, 1.09, .232], [0, 0, 0], 0x14202c, .012).box(METAL, .5, .035, .07, [0, 1.15, .25], [.3, 0, 0], 0xc8c0b0, .012).pic(PIC, 'post', .34, .17, [0, .9, .236]).box(CAR, .4, .34, .02, [0, .62, .232], [0, 0, 0], 0x3f7cc4).ball(METAL, .025, [.14, .62, .25], 0xe2b85a);
    f.box(CAR, .44, .5, .02, [0, .74, -.232], [0, 0, 0], 0x3f7cc4).pic(PIC, 'post', .34, .17, [0, 1.12, -.234], [0, PI, 0]);
    const envelope = (g: Frame) => { g.bit(C, .26, .17, .012, [0, 0, 0], [0, 0, 0], 0xf6eed8).bit(C, .15, .012, .004, [-.06, .035, .008], [0, 0, -.52], 0xc8a870).bit(C, .15, .012, .004, [.06, .035, .008], [0, 0, .52], 0xc8a870).ball(C, .028, [0, .0, .008], 0xd8342a, [1, 1, .4]); };
    envelope(f.sub([0, .72, -.25], PI)); envelope(f.sub([.318, .82, 0], PI / 2)); envelope(f.sub([-.318, .82, 0], -PI / 2));
    for (const x of [-.25, .25]) for (const y of [.5, 1.14]) f.ball(METAL, .016, [x, y, -.235], 0xc8c0b0);
    for (let i = 0; i < 6; i++) f.bit(C2, .12, .09, .006, [-.22 + i * .09, 1.5 + Math.sin(i * 2.3) * .02 - Math.abs(i - 2.5) * .02, R(-.12, .12)], [R(-.3, .3), R(0, 3), R(-.3, .3)], pick([0xfffaf0, 0xf6eed8, 0xfff0b0, 0xd8ecf8]));
    for (let i = 0; i < 9; i++) { const x = -.2 + i * .05, a = R(-.35, .35), h = R(.09, .19); f.bit(C2, .1, h, .006, [x + R(-.02, .02), 1.08 + R(-.015, .015), .25 + h * .2 + i * .002], [1.15 + R(-.2, .2), a, 0], pick([0xfffaf0, 0xf6eed8, 0xfff0b0, 0xd8ecf8])).bit(C, .04, .004, .03, [x, 1.1, .29], [-.4, a, 0], pick([0xd8342a, 0x2f86c4, 0x4f9c58, 0xf2a020])); }
    for (let i = 0; i < 7; i++) { const x = R(-.6, .6), z = R(.35, .8), a = R(0, 3), m = f.sub([x, .008 + i * .002, z], a); m.bit(C2, .19, .004, .24, [0, 0, 0], [0, 0, 0], pick([0xfffaf0, 0xf6eed8, 0xfff4cc])).bit(C2, .07, .002, .07, [-.02, .004, -.03], [0, .7, 0], pick([0xf6b81c, 0x3f8ad0, 0x5aa04a, 0xd84a3a])).bit(C2, .11, .002, .012, [.0, .004, .05], [0, .1, 0], pick([0x5aa04a, 0x3a3438])); }
    solid.circle(6.75, 7.5, .42, Y - 1, Y + 1.6); }

  { const f = new Frame(near, [-9.4, .14, 21.3], PI - .12);
    for (const x of [-1.6, 1.6]) for (const z of [-.75, .6]) f.box(WD, .09, z < 0 ? 2.45 : 2.15, .09, [x, z < 0 ? 1.22 : 1.07, z], [0, 0, 0], 0x8a5c3a);
    for (let i = 0; i < 10; i++) { const a = -1.75 + i * .35, b = a + .35, c = i % 2 ? 0xf2e4c4 : 0xb8503c; cloth(f, [[a, 2.5, -.85], [a, 2.16, .9], [b, 2.16, .9], [b, 2.5, -.85]], [0, .12, .12, 0], c); cloth(f, [[a, 2.16, .9], [a, 1.98, .92], [(a + b) / 2, 1.9, .93], [b, 1.98, .92], [b, 2.16, .9]], [.12, .7, .9, .7, .12], c); }
    f.box(WD, 3.0, .07, .9, [0, .74, 0], [0, 0, 0], 0xc4925c); for (const x of [-1.4, 1.4]) for (const z of [-.36, .36]) f.box(WD, .08, .72, .08, [x, .36, z], [0, 0, 0], 0x8a5c3a);
    for (let i = 0; i < 12; i++) { const a = -1.5 + i * .25, b = a + .25; cloth(f, [[a, .77, .47], [a, .34, .5], [(a + b) / 2, .28, .5], [b, .34, .5], [b, .77, .47]], [0, .25, .3, .25, 0], i % 2 ? 0x2f6e8a : 0x3f8aa0); }
    for (let i = 0; i < 6; i++) { const x = -1.2 + i * .48, h = .16 + (i % 3) * .13; f.cyl(WD, .02, .02, h, [x, .77 + h / 2, -.12], [0, 0, 0], 0x7a5032, 6).cyl(WD, .09, .09, .03, [x, .79, -.12], [0, 0, 0], 0x7a5032, 10); hat(f, x, .76 + h, -.12, felts[i], 1.05, R(-.1, .1)); }
    for (let i = 0; i < 4; i++) hat(f, -1.05, .775 + i * .055, .22, felts[(i + 6) % 10]); hat(f, .2, .79, .24, felts[7]); hat(f, .72, .79, .2, felts[8], .85);
    for (const x of [-.45, 1.2]) f.lathe(WD, [[0, 0], [.14, 0], [.135, .11], [.11, .17], [.06, .2], [0, .21]], [x, .775, .2], 0xd9a86c, 14).cyl(WD, .04, .04, .07, [x + .0, .99, .2], [0, 0, 0], 0x8a5c3a, 8);
    for (let i = 0; i < 9; i++) f.torus(C, .1, .013, [0, 1.9 + 0 * i, -.74], [0, 0, 0], 0x6a4a30, 6, 1, 3); f.box(WD, 3.2, .07, .07, [0, 1.95, -.74], [0, 0, 0], 0x8a5c3a); for (let i = 0; i < 7; i++) hat(f, -1.35 + i * .45, 1.7, -.67, felts[(i + 3) % 10], 1.0, .85);
    const basket = (x: number, z: number, c: number) => { f.lathe(C2, [[.2, 0], [.3, .3], [.32, .32]], [x, 0, z], 0xb4824c, 14).torus(C, .31, .025, [x, .32, z], [PI / 2, 0, 0], 0x8a5c34, 16).torus(C, .25, .014, [x, .15, z], [PI / 2, 0, 0], 0x8a5c34, 14); for (let i = 0; i < 8; i++) { const a = i * 2.4, r = i < 6 ? .19 : .07, px = x + Math.cos(a) * r, py = i < 6 ? .34 : .47, pz = z + Math.sin(a) * r, col = [c, 0xd8745a, 0x6a9ab8, c, 0xe8b84c][i % 5]; f.ball(C, .122, [px, py, pz], col, [1, .92, 1], 1); f.torus(C, .112, .016, [px, py, pz], [R(0, 3), R(0, 3), 0], col, 9, PI * 2, 3); } };
    basket(-1.2, .85, 0xefe6d0); basket(1.25, .9, 0xb89a78);
    f.lathe(METAL, [[0, 0], [.26, 0], [.38, .22], [.4, .23]], [.2, .02, .95], 0xc88a50, 16).cyl(CAR, .34, .34, .02, [.2, .18, .95], [0, 0, 0], 0xbfe2ea, 16); for (let i = 0; i < 9; i++) f.ball(C, R(.025, .06), [.2 + R(-.25, .25), .2, .95 + R(-.25, .25)], 0xffffff, [1, .7, 1], 0);
    solid.box(-9.4, 21.3, 3.2, 1.0, -.12, Y - 1, Y + 2); }
  for (const [x, z, k] of [[-6.4, 11.3, 0], [-6.3, 14.6, 2], [-6.3, 18, 1], [6.25, 10.2, 4], [6.25, 15.5, 8], [-6.3, 27, 7], [6.3, 29, 3]]) { F.lathe(WD, [[0, 0], [.11, 0], [.09, .08], [.075, .72], [.095, .76], [.08, .84], [0, .85]], [x, .14, z], 0xa8743c, 9).torus(C, .085, .018, [x, .74, z], [PI / 2, 0, 0], 0x6a4a30, 10); hat(F, x, .97, z, felts[k], 1.05, R(-.08, .08)); solid.circle(x, z, .14, Y - 1, Y + 1); }
  for (const [x, z, a] of [[-18.0, -11.5, PI / 2], [-6.5, -23.1, 0], [1.4, -23.1, 0], [-19.3, -22, PI / 2]]) { const f = new Frame(near, [x, .14, z], a); for (let i = 0; i < 3; i++) f.box(WD, 1.7, .05, .13, [0, .44, -.14 + i * .14], [0, 0, 0], 0xc48a54); for (const q of [.62, .76]) f.box(WD, 1.7, .1, .035, [0, q, -.25], [-.14, 0, 0], 0xc48a54); for (const q of [-.7, .7]) f.tube(METAL, [[q, 0, .18], [q, .4, .14], [q, .42, -.18], [q, .86, -.27]], .032, 0x3c4a44, 12).bar(METAL, [q, 0, -.22], [q, .42, -.18], .06, .06, 0x3c4a44); solid.box(x, z, 1.8, .55, a, Y - 1, Y + .9); }
  for (const [x, z] of [[-18.1, -8.4], [-18.1, -13.8], [-9.6, -23], [4.6, -23.1], [-4.6, -23], [-.6, -23], [15.7, -16.6], [-21.3, 12], [10.9, 22.9], [-19.2, -18]]) { const f = new Frame(near, [x, .14, z]); f.lathe(C, [[0, 0], [.17, 0], [.3, .22], [.26, .46], [.32, .52], [.3, .56], [0, .5]], [0, 0, 0], pick([0xc86a40, 0xb85a34, 0xd98050]), 12); for (let i = 0; i < 8; i++) f.ball(C, R(.13, .22), [R(-.18, .18), .62 + R(0, .3), R(-.18, .18)], pick([0x4f8a34, 0x6fa044, 0x3f7030, 0x7fb050]), [1, .85, 1], 0); for (let i = 0; i < 6; i++) f.ball(C, .05, [R(-.3, .3), .75 + R(0, .3), R(-.3, .3)], pick([0xe8503c, 0xf6c244, 0xf08ab0, 0xfff4ea]), [1, 1, 1], 0); solid.circle(x, z, .34, Y - 1, Y + 1); }

  { const poles: [number, number, number][] = [[-20.4, -6.0, 7.6], [-37, -4.8, 7.6], [-21.5, 8.6, 7.4], [13.4, -20.2, 7.8], [29, -3.0, 7.6], [30.5, 10, 7.4]], tops: V3[][] = [];
    for (const [x, z, h] of poles) { const f = new Frame(near, [x, 0, z], Math.abs(z) < 7 ? PI / 2 : .2); f.cyl(WD, .17, .11, h, [0, h / 2, 0], [0, 0, .012], 0x8a5c40, 9).box(WD, 1.7, .11, .11, [0, h - .35, 0], [0, 0, .03], 0x6a4430).box(WD, 1.25, .09, .09, [0, h - .85, 0], [0, 0, -.02], 0x6a4430).bar(WD, [-.45, h - .8, .02], [0, h - 1.25, .08], .05, .05, 0x6a4430).bar(WD, [.45, h - .8, .02], [0, h - 1.25, .08], .05, .05, 0x6a4430);
      const t: V3[] = []; for (const [u, y] of [[-.75, h - .3], [.75, h - .28], [-.52, h - .8], [.52, h - .8]]) { f.lathe(CAR, [[0, 0], [.05, 0], [.055, .08], [.03, .1], [.045, .15], [0, .17]], [u, y, 0], 0x8fd0c0, 8); t.push(f.at(u, 0, y + .11)); } tops.push(t); solid.circle(x, z, .2); }
    const wire = (a: V3, b: V3, sag: number) => F.geo(C, new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(v3(...a), v3((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - sag * 2, (a[2] + b[2]) / 2), v3(...b)), 12, .016, 3), [0, 0, 0], [0, 0, 0], 0x2e2830);
    for (const [i, j] of [[0, 1], [2, 0], [4, 5]]) for (let k = 0; k < 2; k++) wire(tops[i][k], tops[j][k], .28 + k * .06);
    wire(tops[0][0], [-18.6, 5.9, -8], .2); wire(tops[0][2], [-13.9, 9.4, -24.2], .5); wire(tops[3][0], [16.4, 8.6, -15.2], .25); wire(tops[3][1], [4.2, 9.2, -24], .2); wire(tops[4][0], [25.4, 8.9, -5], .35); wire(tops[4][1], [25.4, 8.4, -6], .3);
  }

  const moving = new THREE.Group(); moving.name = 'square-moving'; moving.position.set(S.x, Y, S.z); ctx.scene.add(moving);
  const inst = (g: THREE.BufferGeometry, m: THREE.Material, n: number, name: string) => { const o = new THREE.InstancedMesh(g, m, n); o.name = name; o.frustumCulled = false; o.castShadow = false; moving.add(o); return o; };
  const M = new THREE.Matrix4(), Qt = new THREE.Quaternion(), E = new THREE.Euler(), p = v3(), sc = v3(), col = new THREE.Color();
  const place = (o: THREE.InstancedMesh, i: number, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) => { M.compose(p.set(x, y, z), Qt.setFromEuler(E.set(rx, ry, rz)), sc.set(sx, sy, sz)); o.setMatrixAt(i, M); };
  const bunches: [number, number, number, number, number][] = [[-4.85, 3.9, -5.6, 7, 1.1], [2.35, 3.7, -6.2, 6, 1.0], [-18.3, 3.2, 12.9, 3, 1.0], [15.4, 2.6, -16.2, 3, .9], [-12.6, 3.4, -13.6, 4, .8]];
  const nb = bunches.reduce((s, b) => s + b[3], 0);
  const bg = new THREE.SphereGeometry(.47, 10, 8); { const q = bg.attributes.position; for (let i = 0; i < q.count; i++) { const y = q.getY(i); q.setXYZ(i, q.getX(i) * (1 + Math.min(0, y) * .25), y * 1.18, q.getZ(i) * (1 + Math.min(0, y) * .25)); } bg.computeVertexNormals(); }
  const balloons = inst(bg, new THREE.MeshStandardMaterial({ roughness: .22, metalness: .05, emissive: 0x241008 }), nb, 'balloons'), knots = inst(new THREE.ConeGeometry(.08, .12, 6).translate(0, -.61, 0), balloons.material as THREE.Material, nb, 'knots'), strings = inst(new THREE.CylinderGeometry(.008, .008, 1, 3).translate(0, .5, 0), new THREE.MeshLambertMaterial({ color: 0x6a5a50 }), nb, 'strings');
  const bal: { a: V3; o: V3; f: number; s: number }[] = [];
  for (const [x, y, z, n, spread] of bunches) { F.cyl(WD, .06, .05, 1.6, [x, .8, z], [0, 0, 0], 0x8a5c3a, 7).ball(WD, .09, [x, 1.62, z], 0xc4925c); for (let i = 0; i < n; i++) { const a = i / n * 6.283 + R(-.4, .4), r = i ? spread * R(.45, 1) : 0, k = bal.length; bal.push({ a: [x, 1.55, z], o: [Math.cos(a) * r, y - 1.55 + (i % 3 - 1) * .55 + R(-.2, .3) + (i ? 0 : .9), Math.sin(a) * r * .8], f: R(0, 6), s: R(.92, 1.12) }); col.set([0xe8301c, 0x2f9ae0, 0xf8b41c][k % 3]); balloons.setColorAt(k, col); knots.setColorAt(k, col); } }
  const dirQ = new THREE.Quaternion(), up = v3(0, 1, 0), dv = v3();
  const floatBalloons = (t: number) => bal.forEach((b, i) => { const sx = Math.sin(t * .9 + b.f) * .14 + Math.sin(t * 2.1 + b.f * 2) * .04, sz = Math.cos(t * .7 + b.f) * .1, x = b.a[0] + b.o[0] + sx, y = b.a[1] + b.o[1] + Math.sin(t * 1.3 + b.f) * .05, z = b.a[2] + b.o[2] + sz; place(balloons, i, x, y, z, sz * .5, b.f, -sx * .6, b.s); place(knots, i, x, y, z, sz * .5, b.f, -sx * .6, b.s);
    dv.set(x - b.a[0], y - .5 * b.s - b.a[1], z - b.a[2]); const len = dv.length(); M.compose(p.set(...b.a), dirQ.setFromUnitVectors(up, dv.normalize()), sc.set(1, len, 1)); strings.setMatrixAt(i, M); });
  floatBalloons(0); balloons.instanceMatrix.needsUpdate = knots.instanceMatrix.needsUpdate = strings.instanceMatrix.needsUpdate = true;
  const puffs: { x: number; y: number; z: number; h: number; s: number; v: number; o: number }[] = [];
  for (let i = 0; i < 9; i++) puffs.push({ x: -6.5, y: 1.6, z: 6.93, h: 2.0, s: .28, v: .2, o: i / 9 });
  for (let i = 0; i < 5; i++) puffs.push({ x: 10.95, y: 1.4, z: 18.12, h: .8, s: .09, v: .34, o: i / 5 });
  for (const [x, y, z] of [[8.46, .99, 11.66], [8.03, .99, 18.4], [8.58, .99, 18.06]]) for (let i = 0; i < 3; i++) puffs.push({ x, y, z, h: .26, s: .025, v: .4, o: i / 3 });
  const smoke = inst(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshLambertMaterial({ color: 0xf2eee8, transparent: true, opacity: .3, depthWrite: false, emissive: 0x6a6662 }), puffs.length, 'smoke');
  const smoking = (t: number) => puffs.forEach((q, i) => { const a = (t * q.v + q.o) % 1, s = q.s * (.35 + a * 1.1) * Math.min(1, (1 - a) * 2.4); place(smoke, i, q.x + Math.sin(a * 5 + q.o * 9) * q.s * .7 + a * a * q.h * .3, q.y + a * q.h, q.z + Math.cos(a * 4 + q.o * 7) * q.s * .5, a, a * 2, 0, s, s * .86, s); });
  smoking(3); smoke.instanceMatrix.needsUpdate = true;
  const fly = inst(leafShape(), new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), 34, 'leaves');
  const lf = Array.from({ length: 34 }, (_, i) => { fly.setColorAt(i, col.set(pick(autumn))); return { x: R(-12, 12), z: R(-4, 22), o: R(0, 1), v: R(.05, .1), h: R(.4, 2.6) }; });
  const leaves = (t: number) => lf.forEach((q, i) => { const a = (t * q.v + q.o) % 1, x = q.x + (a - .5) * 7 + Math.sin(a * 17 + i) * .3, z = q.z + (a - .5) * 2.4 + Math.cos(a * 13 + i) * .3; place(fly, i, x, .06 + Math.sin(a * PI) * q.h * (.7 + .3 * Math.sin(a * 23 + i)), z, t * 2 + i, t + i * 2, Math.sin(t * 3 + i), .7); });
  leaves(12); fly.instanceMatrix.needsUpdate = true;
  const wing = new THREE.BufferGeometry(); wing.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, .16, -.46, .2, -.05, 0, 0, -.1, 0, 0, .16, 0, 0, -.1, .46, .2, -.05, 0, -.05, .26, -.06, -.04, -.16, .06, -.04, -.16], 3)); wing.computeVertexNormals();
  const birds = inst(wing, new THREE.MeshLambertMaterial({ color: 0xf2f0ee, side: THREE.DoubleSide, emissive: 0x333338 }), 7, 'pigeons');
  const flock = (t: number) => { for (let i = 0; i < 7; i++) { const a = t * .22 + i * .34 + Math.sin(t * .3 + i) * .2, r = 11 + (i % 3) * 1.6, x = CX + Math.cos(a) * r, z = CZ - 2 + Math.sin(a) * r * .65, y = 17.5 + (i % 4) * .8 + Math.sin(t * .8 + i * 2) * .7; place(birds, i, x, y, z, 0, Math.atan2(-Math.sin(a), Math.cos(a) * .65), .25, .85, .85 * Math.sin(t * 9 + i * 1.7) * 2, .85); } };
  flock(12); birds.instanceMatrix.needsUpdate = true;
  const hands = inst(new THREE.BoxGeometry(.11, 1, .035).translate(0, .38, 0), new THREE.MeshLambertMaterial({ color: 0x33241c }), 2, 'clock-hands');
  const clockY = 9.3 + 1.75, tick = (t: number) => { const jump = Math.floor(t * .8), min = -jump * .52 + Math.sin(Math.min(1, (t * .8 - jump) * 5) * PI) * .12; place(hands, 0, CX, clockY, CZ + .24, 0, 0, 1.05 + t * .035, 1.15, .68, 1); place(hands, 1, CX, clockY, CZ + .28, 0, 0, min, .75, .98, 1); };
  tick(12); hands.instanceMatrix.needsUpdate = true;
  const shroomMat = new THREE.MeshLambertMaterial({ color: 0xd9c4a0, emissive: 0x3fb8ff, emissiveIntensity: 0 }), haloMat = new THREE.MeshBasicMaterial({ color: 0x3fb8ff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
  const shroom = new THREE.Mesh(new THREE.LatheGeometry([[0, 0], [.022, 0], [.016, .06], [.055, .06], [.045, .095], [.02, .115], [0, .12]].map(([a, b]) => new THREE.Vector2(a, b)), 12), shroomMat), halo = new THREE.Mesh(new THREE.SphereGeometry(.17, 12, 8), haloMat);
  shroom.position.set(PX + .76, .5, PZ + 3.19); halo.position.set(PX + .76, .58, PZ + 3.19); shroom.name = 'mushroom'; moving.add(shroom, halo);
  const lantern = new Batch(moving, 'square-lantern', [PX, 3.3, PZ]); { const f = new Frame(lantern); f.bit(C, .02, .5, .02, [0, -.25, 0], [0, 0, 0], 0x3a2c24).cyl(METAL, .17, .05, .1, [0, -.52, 0], [0, 0, 0], 0xc89a4c, 8).cyl(LAMP, .09, .13, .24, [0, -.69, 0], [0, 0, 0], 0xffdc8c, 8).cyl(METAL, .07, .1, .06, [0, -.84, 0], [0, 0, 0], 0xc89a4c, 8); for (let k = 0; k < 4; k++) { const a = k * PI / 2; f.bit(METAL, .016, .27, .016, [Math.sin(a) * .115, -.69, Math.cos(a) * .115], [0, 0, 0], 0xc89a4c); } } lantern.finish(false);

  for (const o of [...near.finish(), ...far.finish()]) if (o.material === GLASS || o.material === LAMP || o.material === METAL) o.castShadow = false;
  flat.finish(false);
  return {
    near: [near.group, moving],
    update(t: number) {
      if (!moving.visible) return;
      floatBalloons(t); balloons.instanceMatrix.needsUpdate = knots.instanceMatrix.needsUpdate = strings.instanceMatrix.needsUpdate = true;
      smoking(t); smoke.instanceMatrix.needsUpdate = true; leaves(t); fly.instanceMatrix.needsUpdate = true; flock(t); birds.instanceMatrix.needsUpdate = true; tick(t); hands.instanceMatrix.needsUpdate = true;
      const glow = Math.max(0, 1 - Math.abs((t % 13) - 11) / 1.1); shroomMat.emissiveIntensity = glow * 1.6; haloMat.opacity = glow * .45;
      lantern.group.rotation.set(Math.sin(t * 1.3) * .05, 0, Math.cos(t * 1.1) * .06);
    },
  };
}

const place: PlaceModule = {
  views: {
    main: { pos: [S.x, Y + 2.05, 21], look: [S.x, Y + 2.05, 0], fov: 49, mood: 'day' },
    pavilion: { pos: [-.4, Y + 1.5, 3.4], look: [-1.5, Y + 1.6, -4], fov: 52, mood: 'day' },
    shop: { pos: [8.4, Y + 1.2, -4.4], look: [16.6, Y + 2.3, -10.6], fov: 62, mood: 'day' },
    cafe: { pos: [3.4, Y + 1.6, 9.2], look: [10, Y + .9, 15.6], fov: 58, mood: 'day' },
    stage: { pos: [-7.4, Y + 1.9, 10.4], look: [-15, Y + .9, 17], fov: 60, mood: 'day' },
    van: { pos: [-4.3, Y + 1.35, 10.6], look: [-9.6, Y + 1.2, 6.4], fov: 55, mood: 'day' },
    hats: { pos: [-7.2, Y + 1.35, 17.8], look: [-9.8, Y + 1.0, 21.4], fov: 56, mood: 'day' },
    bones: { pos: [8.6, Y + 1.2, -15.2], look: [-2.6, Y + 11, -25], fov: 60, mood: 'day' },
  },
  build,
};
export default place;
