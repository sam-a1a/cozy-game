import * as THREE from 'three';
import type { Ctx, PlaceModule, V3 } from '../core/ctx';
import { PLACES } from '../core/map';
import { pathAt, random, toLine } from '../core/terrain';
import { Batch, paintMat, shinyMat, softBox } from '../kit/build';
import { bark, blotches, paint, rgb, wood } from '../kit/paint';

const S = PLACES.plane, Y = S.y, PI = Math.PI, TAU = PI * 2;
const PX = 151.55, PZ = 138.7, TURN = -.93, C = Math.cos(TURN), SN = Math.sin(TURN);
const toW = (lx: number, lz: number): [number, number] => [PX + lx * C + lz * SN, PZ - lx * SN + lz * C];
const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

const X0 = -3.75, X1 = 3.1, FX0 = -4.1, FX1 = -1.45, FY0 = .9, FY1 = 4.25;
const skinTex = () => paint('flight72 skin', 1024, 1024, (g, w, _h, rnd) => {
  const H = 512, deg = (a: number) => a / 180 * H, ux = (x: number) => (x - X0) / (X1 - X0) * w;
  const band = (a: number, b: number, c: string) => { g.fillStyle = c; g.fillRect(0, deg(a), w, deg(b) - deg(a) + 1); };
  band(0, 97, '#eadfc2'); band(97, 104.5, '#f2b733'); band(104.5, 112, '#e8782b'); band(112, 120, '#c63d2c'); band(120, 122, '#173a48'); band(122, 180, '#1f6878');
  const q = g.createLinearGradient(0, 0, 0, H); q.addColorStop(0, 'rgba(255,250,230,.16)'); q.addColorStop(.3, 'rgba(255,240,210,0)'); q.addColorStop(.5, 'rgba(90,60,30,.07)'); q.addColorStop(.72, 'rgba(10,30,40,0)'); q.addColorStop(1, 'rgba(8,20,30,.38)'); g.fillStyle = q; g.fillRect(0, 0, w, H);
  g.save(); g.beginPath(); g.rect(0, 0, w, H); g.clip();
  for (let x = X0; x < X1; x += .62) for (const [a, b] of [[0, 38], [38, 80], [80, 97], [122, 150], [150, 180]]) { g.fillStyle = rnd() < .5 ? `rgba(255,250,235,${rnd() * .11})` : `rgba(70,50,35,${rnd() * .08})`; g.fillRect(ux(x), deg(a), ux(x + .62) - ux(x), deg(b) - deg(a)); }
  for (let i = 0; i < 90; i++) { const x = rnd() * w, y = rnd() * H, r = 14 + rnd() * 60, k = g.createRadialGradient(x, y, 0, x, y, r); const c = rnd() < .55 ? '255,248,230' : '120,92,60'; k.addColorStop(0, `rgba(${c},${.06 + rnd() * .1})`); k.addColorStop(1, `rgba(${c},0)`); g.fillStyle = k; g.fillRect(x - r, y - r, r * 2, r * 2); }
  const seam = (x0: number, y0: number, x1: number, y1: number) => { g.lineWidth = 2.4; g.strokeStyle = 'rgba(40,28,22,.5)'; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); const nx = y1 !== y0 ? 2.4 : 0, ny = y1 !== y0 ? 0 : 2.4; g.strokeStyle = 'rgba(255,248,225,.38)'; g.beginPath(); g.moveTo(x0 + nx, y0 + ny); g.lineTo(x1 + nx, y1 + ny); g.stroke(); const L = Math.hypot(x1 - x0, y1 - y0); for (let d = 6; d < L; d += 13) for (const s of [-1, 1]) { const x = x0 + (x1 - x0) * d / L + nx * 3.2 * s, y = y0 + (y1 - y0) * d / L + ny * 3.2 * s; g.fillStyle = 'rgba(40,26,20,.42)'; g.beginPath(); g.arc(x + .8, y + 1, 2.1, 0, 7); g.fill(); g.fillStyle = 'rgba(255,246,222,.6)'; g.beginPath(); g.arc(x - .4, y - .5, 1.2, 0, 7); g.fill(); } };
  for (let x = X0 + .35; x < X1; x += .62) seam(ux(x), 0, ux(x), H);
  for (const a of [36, 82, 146]) seam(0, deg(a), w, deg(a));
  for (const [x, a, r] of [[.9, 126, 60], [-.9, 50, 44], [-2.2, 75, 40], [1.8, 20, 56], [2.2, 138, 44], [-.2, 154, 40]]) { const X = ux(x), y = deg(a); for (const [dy, c] of [[-.22, '30,20,20'], [.3, '255,245,220']] as const) { const k = g.createRadialGradient(X, y + dy * r, 0, X, y + dy * r, r * .72); k.addColorStop(0, `rgba(${c},.3)`); k.addColorStop(1, `rgba(${c},0)`); g.fillStyle = k; g.fillRect(X - r, y - r, r * 2, r * 2); } }
  for (let i = 0; i < 70; i++) { const x = rnd() * w, y = rnd() * H, a = (rnd() - .5) * 1.2, l = 8 + rnd() * 34; g.strokeStyle = rnd() < .6 ? 'rgba(255,250,235,.4)' : 'rgba(60,40,30,.3)'; g.lineWidth = 1 + rnd() * 1.4; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
  for (let i = 0; i < 40; i++) { const x = rnd() < .5 ? ux(2.2 + rnd() * .8) : rnd() * w, y = rnd() * H, r = 3 + rnd() * rnd() * 13; g.fillStyle = 'rgba(255,240,210,.55)'; g.beginPath(); for (let k = 0; k < 9; k++) { const a = k / 9 * 6.28, d = r * (.5 + rnd() * .8); g.lineTo(x + Math.cos(a) * d + .8, y + Math.sin(a) * d * .7 - 1.2); } g.fill(); g.fillStyle = '#8a8f8c'; g.beginPath(); for (let k = 0; k < 9; k++) { const a = k / 9 * 6.28, d = r * (.4 + rnd() * .7); g.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d * .7); } g.fill(); }
  for (let i = 0; i < 60; i++) { const x = rnd() * w, y = deg(20 + rnd() * 110), l = 20 + rnd() * 80, k = g.createLinearGradient(0, y, 0, y + l); k.addColorStop(0, 'rgba(70,52,30,.22)'); k.addColorStop(1, 'rgba(70,52,30,0)'); g.fillStyle = k; g.fillRect(x, y, 2 + rnd() * 5, l); }
  for (let i = 0; i < 2400; i++) { const top = rnd() < .5, x = rnd() * w, a = top ? Math.pow(rnd(), 2.6) * 34 : 180 - Math.pow(rnd(), 2.2) * 30; if (Math.sin(x * .021) + Math.sin(x * .0067 + 2) < (top ? .1 : -.7)) continue; g.fillStyle = rgb([0x4d6b28, 0x6f8c32, 0x93a843][i % 3], .8 + rnd() * .4, .55 + rnd() * .4); g.beginPath(); g.ellipse(x, deg(a), 2 + rnd() * 6, 1.5 + rnd() * 4, rnd() * 3, 0, 7); g.fill(); }
  g.restore();
  const W = FX1 - FX0, HH = FY1 - FY0, sx = 512 / W, sy = 512 / HH;
  for (const side of [0, 1]) {
    const P = (x: number, y: number): [number, number] => [side * 512 + (side ? FX1 - x : x - FX0) * sx, 512 + (FY1 - y) * sy];
    g.save(); g.beginPath(); g.rect(side * 512, 512, 512, 512); g.clip();
    const k = g.createLinearGradient(0, 512, 0, 1024); k.addColorStop(0, '#2a7694'); k.addColorStop(.6, '#1f5f80'); k.addColorStop(1, '#17455e'); g.fillStyle = k; g.fillRect(side * 512, 512, 512, 512);
    g.fillStyle = '#f4b136'; g.beginPath(); g.ellipse(...P(-3.3, 3.55), .34 * sx, .34 * sy, 0, 0, 7); g.fill(); g.fillStyle = '#ffd469'; g.beginPath(); g.ellipse(...P(-3.33, 3.6), .2 * sx, .2 * sy, 0, 0, 7); g.fill();
    const poly = (c: string, ...pts: [number, number][]) => { g.fillStyle = c; g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(...P(...p)) : g.moveTo(...P(...p))); g.fill(); };
    poly('#f6f1e2', [-3.82, 2.88], [-3.36, 3.52], [-3.18, 3.24], [-3.02, 3.4], [-2.6, 2.88]);
    poly('#a9c6d6', [-3.36, 3.52], [-3.18, 3.24], [-3.3, 3.08], [-3.22, 2.88], [-3.02, 2.88], [-3.1, 3.05]);
    poly('#a9c6d6', [-3.02, 3.4], [-2.6, 2.88], [-2.92, 2.88], [-2.9, 3.1]);
    poly('#f6f1e2', [-3.86, 2.74], [-2.55, 2.74], [-2.62, 2.8], [-3.86, 2.8]);
    const [tx, ty] = P(-3.17, 2.24); g.save(); g.translate(tx, ty); g.scale(sx / 200, sy / 200); g.font = '900 italic 170px "Trebuchet MS", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = 'rgba(8,30,44,.5)'; g.fillText('72', 7, 9); g.fillStyle = '#f7f0dc'; g.fillText('72', 0, 0); g.restore();
    for (const [y, c, t] of [[1.72, '#f2b733', .09], [1.62, '#e8782b', .09], [1.52, '#c63d2c', .1]] as const) poly(c, [FX0, y + .1], [FX1, y - .1], [FX1, y - .1 - t], [FX0, y + .1 - t]);
    for (let i = 0; i < 34; i++) { const x = side * 512 + rnd() * 512, y = 512 + rnd() * 512, r = 10 + rnd() * 50, q = g.createRadialGradient(x, y, 0, x, y, r), c = rnd() < .5 ? '240,240,225' : '10,30,30'; q.addColorStop(0, `rgba(${c},.13)`); q.addColorStop(1, `rgba(${c},0)`); g.fillStyle = q; g.fillRect(x - r, y - r, 2 * r, 2 * r); }
    for (let i = 0; i < 5; i++) { const [x] = P(-3.8 + i * .4, 0); g.fillStyle = 'rgba(10,25,30,.4)'; g.fillRect(x, 512, 2, 512); g.fillStyle = 'rgba(230,240,230,.22)'; g.fillRect(x + 2, 512, 2, 512); for (let y = 520; y < 1024; y += 14) { g.fillStyle = 'rgba(230,240,235,.45)'; g.beginPath(); g.arc(x + 7, y, 1.6, 0, 7); g.fill(); } }
    g.restore();
  }
}, { repeat: false });

const grainTex = () => paint('flight72 grain', 256, 256, (g, w, h, rnd) => { g.fillStyle = '#e6e4df'; g.fillRect(0, 0, w, h); blotches(g, w, h, rnd, 40, 14, 60, .13); for (let i = 0; i < 700; i++) { g.fillStyle = rnd() < .5 ? `rgba(60,44,30,${rnd() * .16})` : `rgba(255,255,255,${rnd() * .28})`; g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 3, 1 + rnd() * 2); } for (let i = 0; i < 40; i++) { g.strokeStyle = 'rgba(70,52,36,.12)'; g.lineWidth = 1; const x = rnd() * w, y = rnd() * h; g.beginPath(); g.moveTo(x, y); g.lineTo(x + rnd() * 30 - 15, y + rnd() * 14 - 7); g.stroke(); } });

type Cell = [number, number, number, number];
const CELL = { letter: [[0, 0, 256, 192], [256, 0, 256, 192], [0, 192, 256, 192], [256, 192, 256, 192]] as Cell[], hasna: [512, 0, 320, 208] as Cell, chute: [512, 224, 256, 80] as Cell, dial: [768, 224, 256, 96] as Cell, camp: [0, 400, 640, 352] as Cell, cake: [640, 400, 384, 384] as Cell };
const artTex = () => paint('flight72 art', 1024, 1024, (g, _w, _h, rnd) => {
  const scribble = (x: number, y: number, len: number, s = 1) => { g.strokeStyle = 'rgba(58,62,110,.8)'; g.lineWidth = 2.6 * s; g.lineCap = 'round'; let X = x; while (X < x + len) { const word = 14 + rnd() * 30; g.beginPath(); g.moveTo(X, y); for (let k = 0; k < word; k += 5) g.quadraticCurveTo(X + k + 1, y - (rnd() * 11 + 1) * s, X + k + 5, y + (rnd() - .5) * 3); g.stroke(); X += word + 11; } };
  CELL.letter.forEach(([x, y, w, h], i) => { g.fillStyle = ['#fbf6e6', '#f4ead0', '#fffdf4', '#eee3c6'][i]; g.fillRect(x, y, w, h); g.strokeStyle = 'rgba(150,120,80,.45)'; g.lineWidth = 7; g.strokeRect(x + 3, y + 3, w - 6, h - 6);
    if (i === 1) { g.strokeStyle = 'rgba(150,120,80,.7)'; g.lineWidth = 3; g.beginPath(); g.moveTo(x + 4, y + 4); g.lineTo(x + w / 2, y + h * .55); g.lineTo(x + w - 4, y + 4); g.stroke(); g.fillStyle = '#b8402e'; g.beginPath(); g.arc(x + w / 2, y + h * .55, 17, 0, 7); g.fill(); g.fillStyle = '#d96a4e'; g.beginPath(); g.arc(x + w / 2 - 4, y + h * .55 - 4, 8, 0, 7); g.fill(); scribble(x + 70, y + h - 34, 110); }
    else { for (let k = 0; k < 5; k++) scribble(x + 24, y + 46 + k * 27, k === 4 ? 90 : 190); if (i !== 2) { g.fillStyle = i ? '#3c7aa0' : '#c2503a'; g.fillRect(x + w - 58, y + 14, 40, 34); g.strokeStyle = '#fff'; g.lineWidth = 3; g.setLineDash([4, 3]); g.strokeRect(x + w - 58, y + 14, 40, 34); g.setLineDash([]); g.strokeStyle = 'rgba(60,50,60,.55)'; g.beginPath(); g.arc(x + w - 62, y + 42, 17, 0, 7); g.stroke(); } } });
  { const [x, y, w, h] = CELL.hasna; g.fillStyle = '#fbf5e2'; g.fillRect(x, y, w, h); g.strokeStyle = '#c9b488'; g.lineWidth = 8; g.strokeRect(x + 4, y + 4, w - 8, h - 8); g.fillStyle = '#2c3a78'; g.font = 'italic 700 54px "Snell Roundhand", "Marker Felt", cursive'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('TO HASNA', x + w / 2, y + h / 2 + 12); g.fillStyle = '#c2503a'; g.fillRect(x + w - 66, y + 18, 44, 40); g.fillStyle = '#f4c95a'; g.beginPath(); g.arc(x + w - 44, y + 38, 12, 0, 7); g.fill(); }
  { const [x, y, w, h] = CELL.chute; g.fillStyle = '#e8b23a'; g.fillRect(x, y, w, h); g.fillStyle = '#2a2420'; g.font = '900 34px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('PARACHUTE', x + w / 2, y + h / 2 + 2); }
  { const [x, y, w, h] = CELL.dial; g.fillStyle = '#f0e2b4'; g.fillRect(x, y, w, h); g.strokeStyle = '#4a3a2a'; g.lineWidth = 3; for (let i = 0; i <= 20; i++) { g.beginPath(); g.moveTo(x + 18 + i * 11, y + 46); g.lineTo(x + 18 + i * 11, y + (i % 5 ? 62 : 74)); g.stroke(); } g.fillStyle = '#4a3a2a'; g.font = '700 26px Arial, sans-serif'; g.textAlign = 'center'; g.fillText('88  92  96  100  104', x + w / 2, y + 32); g.fillStyle = '#c0392b'; g.fillRect(x + 148, y + 38, 6, 52); }
  { const [x, y, w, h] = CELL.camp; g.fillStyle = '#24463a'; g.fillRect(x, y, w, h); for (let i = 0; i < 4; i++) { g.fillStyle = `rgba(0,0,0,.22)`; g.fillRect(x, y + i * h / 4, w, 5); g.fillStyle = 'rgba(190,230,200,.12)'; g.fillRect(x, y + i * h / 4 + 5, w, 4); } for (let i = 0; i < 60; i++) { g.strokeStyle = `rgba(200,230,200,${rnd() * .12})`; g.lineWidth = 2; const X = x + rnd() * w, Yy = y + rnd() * h; g.beginPath(); g.moveTo(X, Yy); g.lineTo(X + 20 + rnd() * 60, Yy + rnd() * 4 - 2); g.stroke(); }
    g.strokeStyle = '#e9dcae'; g.lineWidth = 9; g.strokeRect(x + 18, y + 18, w - 36, h - 36); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = 'rgba(0,0,0,.35)'; g.font = '900 148px "Trebuchet MS", Arial, sans-serif'; g.fillText('CAMP 24', x + w / 2 + 6, y + 148, w - 70); g.fillStyle = '#f8efd0'; g.fillText('CAMP 24', x + w / 2, y + 142, w - 70);
    g.font = '700 56px "Trebuchet MS", Arial, sans-serif'; g.fillText('▲  P24  ·  105 m  →', x + w / 2, y + 266, w - 80); for (const [a, b] of [[44, 44], [w - 44, 44], [44, h - 44], [w - 44, h - 44]]) { g.fillStyle = '#b9b3a2'; g.beginPath(); g.arc(x + a, y + b, 11, 0, 7); g.fill(); g.fillStyle = '#6d675a'; g.beginPath(); g.arc(x + a + 2, y + b + 2, 5, 0, 7); g.fill(); } }
  { const [x, y, w, h] = CELL.cake, cx = x + w / 2, cy = y + h / 2; g.fillStyle = '#fffaf2'; g.fillRect(x, y, w, h); g.strokeStyle = '#f4a9bd'; g.lineWidth = 11; g.beginPath(); for (let i = 0; i <= 90; i++) { const a = i / 90 * TAU, r = w * .43 + Math.sin(a * 18) * 7; g.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); } g.stroke(); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#c23c68'; g.font = 'italic 900 52px "Marker Felt", "Trebuchet MS", cursive'; g.fillText('HAPPY', cx, cy - 74, w * .7); g.fillText('BIRTHDAY', cx, cy - 18, w * .78); g.fillStyle = '#2f6a9a'; g.fillText('MR MAYOR', cx, cy + 52, w * .74); }
}, { repeat: false });

function leafTex() {
  const c = document.createElement('canvas'); c.width = c.height = 1024; const g = c.getContext('2d', { willReadFrequently: true })!, rnd = random(724);
  const leaf = (x: number, y: number, a: number, l: number, w: number, col: string) => { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = col; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(l * .45, -w, l, 0); g.quadraticCurveTo(l * .45, w, 0, 0); g.fill(); g.restore(); };
  for (const [pass, col] of [[0, 0x1f4c34], [1, 0x3b7442], [2, 0x7ea850]]) for (let i = 0; i < 15; i++) { const t = i / 14, y = 490 - t * 440, reach = 236 * Math.pow(1 - t * .8, .8); for (const s of [-1, 1]) { const a = -PI / 2 + s * (1.15 - t * .55), n = Math.round(reach / 13); for (let k = 0; k < n; k++) { const q = k / n, x = 256 + Math.cos(a) * reach * q, yy = y + Math.sin(a) * reach * q * .85 + q * q * 26; for (const f of [-1, 1]) if (pass < 2 || rnd() < .55) leaf(x, yy + (2 - pass) * 5, a + f * (.55 + rnd() * .3), (30 + rnd() * 18) * (1 - t * .3), 5.5, rgb(col, .82 + rnd() * .36)); } } }
  g.strokeStyle = '#5c3a26'; g.lineWidth = 9; g.beginPath(); g.moveTo(256, 510); g.lineTo(256, 70); g.stroke();
  for (const [pass, col] of [[0, 0x32602c], [1, 0x5a8c34], [2, 0x96b94a]]) for (let i = 0; i < 74; i++) { const a = rnd() * TAU, d = Math.sqrt(rnd()) * (200 - pass * 22); leaf(768 + Math.cos(a) * d, 256 + Math.sin(a) * d - pass * 8, a + rnd() - .5, 46 + rnd() * 30, 17, rgb(col, .82 + rnd() * .38)); }
  for (let i = 0; i < 1700; i++) { const a = rnd() * TAU, d = Math.sqrt(rnd()) * (200 + Math.sin(a * 5) * 24 + Math.sin(a * 11) * 14), x = 256 + Math.cos(a) * d, y = 768 + Math.sin(a) * d; g.fillStyle = rgb([0x45621f, 0x668429, 0x89a238, 0xaabc4c][Math.min(3, Math.floor(rnd() * 3 + (y < 740 ? 1 : 0)))], .8 + rnd() * .35); g.beginPath(); g.arc(x, y, 5 + rnd() * 12, 0, 7); g.fill(); }
  for (let s = 0; s < 3; s++) { let x = 660 + s * 105, y = 516; g.strokeStyle = '#4f6b2a'; g.lineWidth = 6; while (y < 990 - s * 60) { const nx = x + (rnd() - .5) * 40, ny = y + 26; g.beginPath(); g.moveTo(x, y); g.lineTo(nx, ny); g.stroke(); x = nx; y = ny; for (const f of [-1, 1]) if (rnd() < .85) leaf(x, y, PI / 2 + f * (.9 + rnd() * .6), 56 + rnd() * 34, 30, rgb(rnd() < .5 ? 0x4f8436 : 0x86ad45, .85 + rnd() * .3)); } }
  const p = g.getImageData(0, 0, 1024, 1024).data, out = new Uint8Array(1024 * 1024 * 4);
  for (let y = 0; y < 1024; y++) for (let x = 0; x < 1024; x++) { const i = (y * 1024 + x) * 4, o = ((1023 - y) * 1024 + x) * 4, a = p[i + 3]; out[o] = a > 8 ? p[i] : 62; out[o + 1] = a > 8 ? p[i + 1] : 98; out[o + 2] = a > 8 ? p[i + 2] : 40; out[o + 3] = a; }
  const t = new THREE.DataTexture(out, 1024, 1024, THREE.RGBAFormat); t.colorSpace = THREE.SRGBColorSpace; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}

function sheet(nu: number, nv: number, fn: (i: number, j: number) => { p: [number, number, number]; uv?: [number, number]; k?: number | [number, number, number] }, flip = false) {
  const P: number[] = [], U: number[] = [], K: number[] = [], I: number[] = [];
  for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const q = fn(i, j); P.push(...q.p); U.push(...(q.uv ?? [i / nu, j / nv])); const k = q.k ?? 1; typeof k === 'number' ? K.push(k, k, k) : K.push(...k); }
  const at = (i: number, j: number) => i * (nv + 1) + j;
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = at(i, j), b = at(i + 1, j), c = at(i, j + 1), d = at(i + 1, j + 1); flip ? I.push(a, b, c, b, d, c) : I.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(K, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
}
function card(w: number, h: number, c: Cell) { const g = new THREE.PlaneGeometry(w, h), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, (c[0] + u.getX(i) * c[2]) / 1024, 1 - (c[1] + (1 - u.getY(i)) * c[3]) / 1024); return g; }
const sphere = (r: number, w = 12, h = 9) => new THREE.SphereGeometry(r, w, h);
const cyl = (r0: number, r1: number, h: number, n = 14, open = false) => new THREE.CylinderGeometry(r1, r0, h, n, 1, open);
function painted(g: THREE.BufferGeometry, lo = .62, hi = 1.12) { g.computeBoundingBox(); const b = g.boundingBox!, p = g.attributes.position, K = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const k = lo + (hi - lo) * (p.getY(i) - b.min.y) / Math.max(1e-4, b.max.y - b.min.y); K[i * 3] = K[i * 3 + 1] = K[i * 3 + 2] = k; } g.setAttribute('color', new THREE.BufferAttribute(K, 3)); return g; }
function lumpy(g: THREE.BufferGeometry, amt: number, seed: number) { const p = g.attributes.position, q = v3(); for (let i = 0; i < p.count; i++) { q.fromBufferAttribute(p, i); const k = 1 + amt * (Math.sin(q.x * 9.1 + seed) * Math.sin(q.y * 7.7 + seed * 2) + Math.sin(q.z * 8.3 + q.x * 4 + seed * 3) * .6); p.setXYZ(i, q.x * k, q.y * k, q.z * k); } g.computeVertexNormals(); return g; }

const PROF = [[-3.75, .14, 1.25], [-3.45, .32, 1.19], [-2.9, .55, 1.11], [-2.1, .86, 1.08], [-1.2, 1.12, 1.1], [-.3, 1.27, 1.14], [.6, 1.31, 1.15], [3.4, 1.29, 1.15]];
function prof(x: number) { let i = 0; while (i < PROF.length - 2 && x > PROF[i + 1][0]) i++; const a = PROF[i], b = PROF[i + 1], t = Math.min(1, Math.max(0, (x - a[0]) / (b[0] - a[0]))); return { r: a[1] + (b[1] - a[1]) * t, cy: a[2] + (b[2] - a[2]) * t }; }
const DENTS = [[.9, 2.2, .09, .42], [-.9, .9, .06, .34], [-2.2, 4.9, .07, .3], [1.8, .35, .08, .46], [2.2, 3.9, .08, .4]];
const NJ = 168;
const JAG = (() => { const rnd = random(23), K: [number, number][] = [];
  for (let a = 0, i = 0; a < TAU - .1; i++) { K.push([a, i % 2 ? -.04 - rnd() * rnd() * .42 : .06 + rnd() * rnd() * .46]); a += i % 2 ? .06 + rnd() * .3 : .09 + rnd() * .36; }
  return (x: number) => { const a = ((x % TAU) + TAU) % TAU; let i = K.length - 1; while (i > 0 && K[i][0] > a) i--; const [a0, v0] = K[i], [a1, v1] = i + 1 < K.length ? K[i + 1] : [TAU, K[0][1]], f = (a - a0) / (a1 - a0), t = f * f * (3 - 2 * f) * .3 + f * .7;
    const low = 1 - Math.max(0, -Math.cos(a) - .55) * 1.8; return (v0 + (v1 - v0) * t + Math.sin(a * 23) * .025) * Math.max(.15, low); }; })();
const edge = (a: number) => 2.42 + Math.cos(a) * .3 + JAG(a);
function skinPoint(x: number, a: number, inset = 0, flare = true): [number, number, number] {
  const { r, cy } = prof(x); let R = r - inset;
  for (const [dx, da, amp, s] of DENTS) { let d = Math.abs(a - da); d = Math.min(d, TAU - d) * r; const q = ((x - dx) ** 2 + d * d) / (s * s); if (q < 4) R -= amp * Math.exp(-q * 1.6); }
  if (flare) { const near = Math.max(0, 1 - (edge(a) - x) / .45); R += near * near * Math.max(0, JAG(a)) * .2; }
  return [x, cy + Math.cos(a) * R, Math.sin(a) * R];
}

const place: PlaceModule = {
  views: {
    main: { pos: [151, Y + 2.25, 150], look: [151, Y + .25, 140], fov: 46, mood: 'forest' },
    stairs: { pos: [...toWorld3(7.1, 1.55, .35)], look: [...toWorld3(1.5, .95, -.1)], fov: 56, mood: 'forest' },
    inside: { pos: [...toWorld3(2.45, 1.72, .28)], look: [...toWorld3(-.6, 1.05, -.2)], fov: 68, mood: 'forest' },
    chickens: { pos: [147.9, Y + 1.25, 145.9], look: [146.75, Y + 1.6, 142.6], fov: 52, mood: 'forest' },
    camp: { pos: [153.8, Y + 1.3, 145.2], look: [156.8, Y + .95, 141.3], fov: 52, mood: 'forest' },
    west: { pos: [139.7, Y + 1.45, 140.6], look: [150, Y + 1.5, 139.6], fov: 54, mood: 'forest' },
    south: { pos: [151.8, Y + 1.3, 156], look: [150.8, Y + 1.5, 139], fov: 52, mood: 'forest' },
    door: { pos: [154.6, Y + 1.25, 148.0], look: [155.8, Y + .55, 145.2], fov: 52, mood: 'forest' },
    cake: { pos: [149.2, Y + 1.45, 144.8], look: [149.4, Y + .55, 142.7], fov: 50, mood: 'forest' },
  },
  build(ctx) { return build(ctx); },
};
export default place;
function toWorld3(lx: number, y: number, lz: number): [number, number, number] { const [x, z] = toW(lx, lz); return [x, Y + y, z]; }

function build(ctx: Ctx) {
  const rnd = ctx.random(72), ground = (x: number, z: number) => ctx.height(x, z) - Y;
  const skinM = paintMat({ map: skinTex() }), grain = paintMat({ map: grainTex() }), grain2 = paintMat({ map: grainTex(), side: THREE.DoubleSide });
  const art = paintMat({ map: artTex(), side: THREE.DoubleSide }), barkM = paintMat({ map: bark(0x8c4a30, 2) }), woodM = paintMat({ map: wood(0x8a5532, 4) });
  const glass = shinyMat({ rough: .12, metal: .35, glow: 0x0a2a4a }), metal = shinyMat({ rough: .34, metal: .65 });
  const lamp = paintMat({ color: 0xff5a40, glow: 0xff2a10, glowPower: 1.6 });
  const leafM = new THREE.MeshLambertMaterial({ map: leafTex(), alphaTest: .45, side: THREE.DoubleSide, vertexColors: true, alphaToCoverage: true });
  leafM.onBeforeCompile = s => { s.uniforms.uTime = ctx.uTime; s.uniforms.uWind = ctx.uWind; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime, uWind;').replace('#include <begin_vertex>', `#include <begin_vertex>
    { float hang = smoothstep( 1.6, 4., position.y ) * .05; float ph = position.x * 1.7 + position.z * 2.3; transformed.x += sin( uTime * 1.2 + ph ) * hang * uWind; transformed.y += sin( uTime * 1.9 + ph * 1.3 ) * hang * .6 * uWind; }`);
    s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace(/gl_FrontFacing \? 1\.0 : - ?1\.0/, '1.0')); };

  const b = new Batch(ctx.scene, 'flight72-site', [0, Y, 0]);
  const p = new Batch(ctx.scene, 'flight72', [PX, Y, PZ], TURN);
  const extra: THREE.Object3D[] = [];
  const shades: number[][] = [];

  const CELLS = { bough: [0, .5], sprig: [.5, .5], moss: [0, 0], vine: [.5, 0] } as const;
  function leafCard(bb: Batch, cell: keyof typeof CELLS, m: THREE.Vector3, rx: THREE.Vector3, up: THREE.Vector3, tint = 0xffffff, n = v3(0, 1, 0), bend = 0) {
    const [u0, v0] = CELLS[cell];
    const g = sheet(1, bend ? 3 : 1, (i, j) => { const t = j / (bend ? 3 : 1), s = i - .5; const q = m.clone().addScaledVector(rx, s * 2).addScaledVector(up, t * 2 - 1); q.y -= bend * t * t; return { p: [q.x, q.y, q.z], uv: [u0 + .004 + i * .492, v0 + .004 + t * .492], k: .72 + t * .4 }; });
    const nn = g.attributes.normal; for (let i = 0; i < nn.count; i++) nn.setXYZ(i, n.x, n.y, n.z);
    bb.put(leafM, g, new THREE.Matrix4(), tint);
  }
  function mossOn(bb: Batch, at: THREE.Vector3, n: THREE.Vector3, r: number, tint = 0xffffff) { const x = v3(1, 0, 0).cross(n).lengthSq() < .01 ? v3(0, 0, 1) : v3(1, 0, 0); x.addScaledVector(n, -x.dot(n)).normalize(); const u = n.clone().cross(x); x.applyAxisAngle(n, rnd() * 6); u.applyAxisAngle(n, rnd() * 6); u.copy(n).cross(x); leafCard(bb, 'moss', at.clone().addScaledVector(n, .02), x.multiplyScalar(r), u.multiplyScalar(r), tint, n.clone().add(v3(0, .6, 0)).normalize()); }
  function sprig(bb: Batch, at: THREE.Vector3, r: number, tint = 0xffffff) { for (let k = 0; k < 2; k++) { const a = rnd() * PI; leafCard(bb, 'sprig', at.clone().add(v3(0, r * .5, 0)), v3(Math.cos(a) * r, 0, Math.sin(a) * r), v3(-Math.sin(a) * r * .5, r * .8, Math.cos(a) * r * .5), tint); } }

  const uvSkin = (x: number, a: number): [number, number] => { const q = a > PI ? TAU - a : a; return [(x - X0) / (X1 - X0), 1 - q / PI * .5 - .0008]; };
  const NX = 34, BACK = -3.75;
  p.put(skinM, sheet(NX, NJ, (i, j) => { const a = j / NJ * TAU, t = i / NX, x = BACK + (edge(a) - BACK) * (1 - (1 - t) ** 1.25); return { p: skinPoint(x, a), uv: uvSkin(x, a) }; }), new THREE.Matrix4());
  p.add(grain, painted(sphere(.16, 10, 8)), [-3.75, 1.25, 0], [0, 0, 0], 0x1f6878, [1.4, 1, 1]);
  p.add(lamp, sphere(.055, 8, 6), [-3.98, 1.27, 0]);
  const IN0 = -1.75, lining = (x: number, a: number) => { const deep = Math.min(1, Math.max(0, (x - IN0) / 3.6)), low = Math.cos(a) < -.3 ? .8 : 1; return (.42 + deep * .62) * low; };
  const cabin = paintMat({ map: grainTex(), glow: 0x231c12 });
  p.put(cabin, sheet(20, NJ, (i, j) => { const a = j / NJ * TAU, x = IN0 + (edge(a) - .012 - IN0) * i / 20; const q = skinPoint(x, a, .075), up = Math.cos(a), k = lining(x, a); const c = up > .12 ? [.88, .78, .57] : up > .02 ? [.82, .42, .09] : [.13, .32, .4]; return { p: q, uv: [x, a * 1.3], k: [c[0] * k, c[1] * k, c[2] * k] }; }, true), new THREE.Matrix4());
  p.put(grain, sheet(1, NJ, (i, j) => { const a = j / NJ * TAU, x = edge(a) - i * .012; return { p: skinPoint(x, a, i * .075), k: i ? .72 : 1.08 }; }), new THREE.Matrix4(), 0xe4dcc4);
  p.put(grain, sheet(1, NJ, (i, j) => { const a = j / NJ * TAU, x = edge(a) - i * .09; return { p: skinPoint(x, a, -.008), k: i ? .86 : 1.1 }; }, true), new THREE.Matrix4(), 0xd9d3bf);
  { const { r, cy } = prof(IN0); p.add(grain, painted(new THREE.CircleGeometry(r - .07, 28), .35, .62), [IN0 + .01, cy, 0], [0, PI / 2, 0], 0xc9bc9a);
    p.box(grain, .05, 1.35, .62, [IN0 + .05, 1.12, 0], [0, 0, 0], 0x3f7488, .025); p.add(glass, new THREE.CircleGeometry(.13, 18), [IN0 + .08, 1.45, 0], [0, PI / 2, 0], 0x9fd4f2); p.add(grain, new THREE.TorusGeometry(.13, .025, 6, 20), [IN0 + .085, 1.45, 0], [0, PI / 2, 0], 0xe8dfc4); p.add(metal, sphere(.035), [IN0 + .1, 1.1, .2], [0, 0, 0], 0xd9b45a); }
  const arc = (x: number, a0: number, a1: number, inset: number, r: number, tint: number, wob = 0) => { const pts = Array.from({ length: 25 }, (_, i) => { const a = a0 + (a1 - a0) * i / 24; return v3(...skinPoint(x + Math.sin(a * 5) * wob, a, inset, false)); }); p.put(grain, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 48, r, 6), new THREE.Matrix4(), tint); };
  const half = (x: number, inset: number) => { const { r, cy } = prof(x); return Math.acos(Math.max(-1, (.42 - cy) / (r - inset))); };
  for (const x of [-1.15, -.3, .55, 1.4]) { const h = half(x, .1); arc(x, -h, h, .1, .034, 0xb8553a); }
  { const h = half(2.05, .1); arc(2.02, -h, h, .11, .05, 0xc4603c, .02); arc(2.42, -1.9, -.5, .09, .032, 0xa84a32, .06); arc(2.38, .35, 1.5, .09, .032, 0xa84a32, .07); }
  for (const a of [-2.0, -1.25, -.45, .45, 1.25, 2.0]) { const end = edge((a + TAU) % TAU) + .06 + rnd() * .2, pts = [IN0, -.3, 1, 2, end].map((x, i) => { const q = v3(...skinPoint(Math.min(x, 3), a, .11, false)); if (i === 4) { q.y += (rnd() - .6) * .12; q.z *= .93; } return q; }); p.put(grain, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, .022, 5), new THREE.Matrix4(), 0xa84c34); }
  const cab = [0x2a2a30, 0xc0412f, 0xe0ab32, 0x2f5f9a];
  const at = (x: number, a: number, inset = .14) => skinPoint(x, a, inset, false);
  for (let i = 0; i < 5; i++) { const a = -.6 + i * .3; p.rope(grain, at(-.3, a), at(1.4, a + .15), .08 + rnd() * .14, .014, cab[i % 4], 14); p.rope(grain, at(1.4, a + .15), at(2.25, a - .1), .1 + rnd() * .2, .014, cab[i % 4], 12); }
  for (let i = 0; i < 6; i++) { const a = i < 3 ? -.75 + i * .22 : .28 + (i - 3) * .2, s = at(edge((a + TAU) % TAU) - .12, a, .1), L = .35 + rnd() * .5; const e: V3 = [s[0] + .12 + rnd() * .16, s[1] - L, s[2] + (rnd() - .5) * .2]; p.rope(grain, s, e, -.04, .015, cab[i % 4], 12); p.add(metal, cyl(.028, .02, .09, 7), e, [rnd() * .5, 0, rnd() * .5], 0xd8a648); }

  const frameAt = (x: number, a: number, out: number) => { const q = v3(...skinPoint(x, a, -out, false)), n = q.clone().sub(v3(x, prof(x).cy, 0)).setX(0).normalize(); const ax = v3(1, 0, 0), up = n.clone().cross(ax).normalize(); if (up.y < 0) up.negate(); const xx = up.clone().cross(n); return { q, m: new THREE.Matrix4().makeBasis(xx, up, n).setPosition(q), n }; };
  const put = (bb: Batch, mat: THREE.Material, g: THREE.BufferGeometry, m: THREE.Matrix4, tint: number, off: V3 = [0, 0, 0], sc: V3 = [1, 1, 1], rz = 0) => bb.put(mat, g, m.clone().multiply(new THREE.Matrix4().compose(v3(...off), new THREE.Quaternion().setFromAxisAngle(v3(0, 0, 1), rz), v3(...sc))), tint);
  for (const side of [1, -1]) for (const [x, r] of [[-1.5, .18], [-.62, .232], [.34, .272], [1.4, .31]] as const) {
    const a = side * 1.1, f = frameAt(x, a, .012);
    put(p, grain, new THREE.TorusGeometry(r, r * .2, 8, 28), f.m, 0x27506a, [0, 0, .006], [.88, 1.08, .8]);
    put(p, metal, new THREE.TorusGeometry(r * .83, r * .07, 6, 24), f.m, 0xd9d6c6, [0, 0, .045], [.88, 1.08, 1]);
    put(p, glass, painted(sphere(r * .86, 18, 10), .55, 1.5), f.m, 0x2f6fb4, [0, 0, -.02], [.88, 1.08, .36]);
    put(p, grain, new THREE.TorusGeometry(r * .52, r * .075, 4, 10, 1.3), f.m, 0xeaf6ff, [0, 0, .075], [.88, 1.08, .3], 1.7);
    put(p, grain, sphere(r * .085, 6, 5), f.m, 0xffffff, [r * .28, -r * .34, .085], [1, 1, .4]);
    for (let k = 0; k < 10; k++) { const t = k / 10 * TAU; put(p, metal, sphere(.015, 5, 4), f.m, 0xcfcab8, [Math.cos(t) * r * .9 * 1.06, Math.sin(t) * r * 1.08 * 1.06, r * .15]); }
    const i = frameAt(x, a, -.125);
    put(p, grain, new THREE.TorusGeometry(r * .9, r * .16, 6, 20), i.m, 0x9fb4b8, [0, 0, 0], [.88, 1.08, .6]);
    put(p, glass, new THREE.CircleGeometry(r * .9, 20), i.m.clone().multiply(new THREE.Matrix4().makeRotationY(PI)), 0xbfe6fa, [0, 0, -.004], [.88, 1.08, 1]);
    put(p, grain, new THREE.TorusGeometry(r * .5, r * .07, 4, 10, 1.3), i.m.clone().multiply(new THREE.Matrix4().makeRotationY(PI)), 0xffffff, [0, 0, .006], [.88, 1.08, .3], 1.7);
  }
  for (const [x, a, s] of [[-.2, -.1, 1], [.9, -2.35, .8]]) { const f = frameAt(x, a, .015); put(p, grain, new THREE.TorusGeometry(.2 * s, .018, 5, 4), f.m, 0xb8ae92, [0, 0, 0], [1.2, 1, .7], PI / 4); }
  p.pole(metal, [.3, 2.42, 0], [.22, 2.78, 0], .02, .012, 0x555a60, 6); p.rope(grain, [.22, 2.78, 0], [-3.1, 3.3, 0], .12, .007, 0x2a2a30, 16);

  for (const s of [-1, 1]) { const z = s * .93, yy = 1.86;
    p.beam(woodM, [-1.6, yy, z], [1.15, yy, z], .05, .04, 0xd8a870); p.beam(woodM, [-1.6, yy, z * .76], [1.15, yy, z * .76], .045, .045, 0xd8a870);
    for (let x = -1.55; x < 1.15; x += .27) p.pole(grain, [x, yy - .02, z * .76], [x + .1, yy, z], .008, .008, 0xe8d8b0, 4);
    for (const [x, w, c] of s > 0 ? [[-1.2, .42, 0x8e4420], [-.15, .3, 0x4a6a34], [.65, .34, 0xb8862e]] : [[-.8, .36, 0x2f62ae], [.25, .44, 0x8e4420]]) { p.box(grain, w, .17, .2, [x, yy + .11, z * .88], [s * .1, 0, .03], c, .06); p.box(grain, .035, .18, .21, [x + w * .2, yy + .11, z * .88], [s * .1, 0, .03], 0x3a2414, .008); }
    for (const x of [-.75, .15, 1.0]) { const q = v3(...skinPoint(x, s * .42, .14, false)); p.add(paintMat({ map: grainTex(), glow: 0xffc060, glowPower: .9 }), sphere(.05, 10, 8), [q.x, q.y, q.z], [0, 0, 0], 0xfff0c0, [1, .55, 1]); }
  }

  { const sh = new THREE.Shape(); sh.moveTo(-1.5, 1.7); sh.bezierCurveTo(-2.25, 2.12, -2.55, 2.55, -2.84, 3.2); sh.bezierCurveTo(-3.02, 3.66, -3.14, 4.06, -3.42, 4.12); sh.lineTo(-3.8, 4.14); sh.quadraticCurveTo(-4.03, 4.12, -4.01, 3.86); sh.bezierCurveTo(-3.95, 3, -3.87, 2, -3.72, 1.28); sh.lineTo(-3.0, 1.0); sh.lineTo(-1.5, 1.7);
    const g = new THREE.ExtrudeGeometry(sh, { depth: .07, bevelEnabled: true, bevelThickness: .035, bevelSize: .035, bevelSegments: 2, curveSegments: 10 }); g.translate(0, 0, -.035); g.computeVertexNormals();
    const P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv;
    for (let i = 0; i < P.count; i++) { const back = N.getZ(i) < -.01, x = P.getX(i), y = P.getY(i), u = back ? (FX1 - x) / (FX1 - FX0) : (x - FX0) / (FX1 - FX0); U.setXY(i, Math.min(.999, Math.max(.001, u)) * .5 + (back ? .5 : 0), Math.min(.999, Math.max(.001, (y - FY0) / (FY1 - FY0))) * .5); }
    p.put(skinM, g, new THREE.Matrix4());
    const lead = [[-1.5, 1.74], [-2.08, 2.1], [-2.5, 2.6], [-2.84, 3.22], [-3.12, 3.92], [-3.4, 4.14], [-3.82, 4.16]].map(([x, y]) => v3(x, y, 0));
    p.put(grain, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(lead), 40, .085, 8), new THREE.Matrix4(), 0xeeb037);
    p.pole(grain, [-4.02, 3.85, 0], [-3.75, 1.3, 0], .045, .06, 0x194b63, 8);
    for (let k = 0; k < 6; k++) p.box(metal, .1, .14, .15, [-3.99 + k * .048, 3.6 - k * .42, 0], [0, 0, .1], 0x9aa4a6, .02);
  }
  { const L = .4, E = 2.75, mid = (z: number) => { const t = (z - L) / (E - L); return { c: -2.85 - t * 1.7, w: .92 - t * .34, y: 1.42 + t * .6 }; };
    const lift = (x: number, z: number) => { const m = mid(Math.min(E, Math.max(L, z))); return m.y - (x - m.c) * .62; };
    const wing = (z0: number, z1: number, tint: number, round: boolean) => { const a = mid(z0), c = mid(z1), sh = new THREE.Shape(); sh.moveTo(a.c + a.w / 2, z0); sh.lineTo(c.c + c.w / 2, z1); if (round) sh.bezierCurveTo(c.c + c.w / 2 - .1, z1 + .3, c.c - c.w / 2, z1 + .3, c.c - c.w / 2, z1); else sh.lineTo(c.c - c.w / 2, z1); sh.lineTo(a.c - a.w / 2, z0); sh.lineTo(a.c + a.w / 2, z0);
      const g = new THREE.ExtrudeGeometry(sh, { depth: .07, bevelEnabled: true, bevelThickness: .05, bevelSize: .03, bevelSegments: 2, curveSegments: 8 }); g.rotateX(PI / 2); g.translate(0, .035, 0); const P = g.attributes.position; for (let i = 0; i < P.count; i++) P.setY(i, P.getY(i) + lift(P.getX(i), P.getZ(i))); g.computeVertexNormals(); p.put(grain, g, new THREE.Matrix4(), tint); };
    wing(L, 2.0, 0x5590ae, false); wing(2.0, 2.16, 0xf0b43a, false); wing(2.16, E, 0xd2432c, true);
    for (const [k, tint] of [[.36, 0xf0e6cc], [-.3, 0x2f5a70]]) { const pts = [L, 1.2, 2.0].map(z => { const m = mid(z), x = m.c + m.w * k; return v3(x, lift(x, z) + .05, z); }); p.put(grain, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 12, .022, 5), new THREE.Matrix4(), tint); }
    for (let i = 0; i < 10; i++) { const z = L + .15 + i * .17, m = mid(z), x = m.c + m.w * .2; p.add(metal, sphere(.018, 5, 4), [x, lift(x, z) + .055, z], [0, 0, 0], 0xc8d4d8); }
    p.box(grain, .75, .07, .4, [-3.0, 1.2, -.72], [-.3, .15, 0], 0x4f87a4, .02); p.pole(grain, [-2.8, 1.2, -.9], [-2.72, 1.05, -1.15], .025, .02, 0xa84c34);
  }

  { const F = .42; for (let i = 0; i < 9; i++) { const x = -1.72 + i * .47; p.box(grain, .455, .07, 1.98 - (i === 0 ? .25 : 0), [x + .23, F - .035, 0], [0, 0, 0], i % 2 ? 0x7d8a8c : 0x8b9798, .012); }
    for (const z of [-.3, .3]) p.box(metal, 4.2, .014, .035, [.38, F + .004, z], [0, 0, 0], 0x9aa2a2, .004);
    p.box(grain, 4.2, .006, .5, [.38, F + .003, 0], [0, 0, 0], 0xa04a3a, .002);
    p.box(metal, .06, .09, 2.0, [2.52, F - .03, 0], [0, 0, 0], 0xd8a440, .015);
    const sh = new THREE.Shape(); const { r, cy } = prof(2.3); const h = Math.asin((F - .07 - cy) / (r - .08)); sh.absarc(0, cy, r - .08, PI - h, TAU + h, false);
    p.add(grain, painted(new THREE.ShapeGeometry(sh, 16), .4, .8), [2.12, 0, 0], [0, PI / 2, 0], 0x31505e);
    for (let i = 0; i < 4; i++) p.rope(grain, [2.15, .25 - i * .05, -.7 + i * .4], [2.4, .02, -.55 + i * .42], .08, .022, cab[(i + 1) % 4], 8);
  }

  const seat = (x: number, z: number, turn: number, cloth: number, lean = 0) => {
    const g = new Batch(p.group, 'seat', [x, .42, z], turn); g.group.rotation.z = lean;
    for (const [a, c] of [[-.17, -.17], [.17, -.17], [-.17, .17], [.17, .17]]) g.pole(metal, [a, 0, c], [a * .85, .2, c * .85], .022, .022, 0x8a9090, 6);
    g.box(grain, .46, .13, .46, [0, .26, 0], [0, 0, 0], cloth, .05); g.box(grain, .13, .68, .46, [-.24, .62, 0], [0, 0, .14], cloth, .055);
    g.box(grain, .145, .2, .34, [-.28, .85, 0], [0, 0, .14], 0xece2c8, .05);
    for (const s of [-1, 1]) { g.box(woodM, .38, .045, .055, [-.02, .47, s * .265], [0, 0, 0], 0xffffff, .015); g.pole(metal, [-.18, .3, s * .265], [-.18, .46, s * .265], .016, .016, 0x8a9090, 5); g.pole(metal, [.13, .3, s * .265], [.13, .46, s * .265], .016, .016, 0x8a9090, 5); }
    merge(g);
  };
  function merge(g: Batch) { g.group.updateMatrix(); const out = g.finish(); for (const m of out) { p.put(m.material as THREE.Material, m.geometry, g.group.matrix); m.geometry.dispose(); } p.group.remove(g.group); }
  seat(-1.05, -.62, 0, 0x3a6f86); seat(-1.05, .62, .08, 0x3a6f86); seat(-.15, -.62, -.06, 0x3a6f86); seat(-.2, .64, .22, 0xb45a3c, -.05);

  { const g = new Batch(p.group, 'pilot', [1.42, .42, -.55], -.62);
    g.pole(metal, [0, 0, 0], [0, .24, 0], .07, .055, 0x5a6064, 10); g.add(metal, cyl(.2, .18, .04, 16), [0, .02, 0], [0, 0, 0], 0x5a6064);
    g.box(grain, .5, .14, .52, [0, .3, 0], [0, 0, 0], 0x8a4a28, .055); g.box(grain, .15, .82, .5, [-.27, .74, 0], [0, 0, .1], 0x8a4a28, .06);
    for (const z of [-.11, .11]) g.box(grain, .03, .6, .09, [-.19, .72, z], [0, 0, .1], 0xa85e34, .012);
    g.box(grain, .17, .16, .34, [-.32, 1.18, 0], [0, 0, .1], 0x6e3a20, .06);
    for (const s of [-1, 1]) { g.box(woodM, .42, .055, .085, [-.02, .55, s * .3], [0, 0, 0], 0xffffff, .02); g.pole(metal, [-.14, .3, s * .3], [-.14, .54, s * .3], .02, .02, 0x8a9090, 6); g.pole(metal, [.15, .3, s * .3], [.15, .54, s * .3], .02, .02, 0x8a9090, 6); }
    g.add(grain, new THREE.TorusGeometry(.19, .022, 6, 18, PI), [-.27, 1.22, 0], [0, PI / 2, 0], 0x2c2e34);
    for (const s of [-1, 1]) { g.add(grain, cyl(.078, .078, .065, 14), [-.27, 1.19, s * .2], [PI / 2, 0, 0], 0x33363e); g.add(grain, new THREE.TorusGeometry(.055, .026, 6, 14), [-.27, 1.19, s * .24], [0, 0, 0], 0xd97a35); }
    g.rope(grain, [-.27, 1.12, .2], [.05, .62, .32], .12, .008, 0x2c2e34, 12);
    g.add(metal, new THREE.TorusGeometry(.062, .012, 6, 16), [.14, .6, .37], [PI / 2, 0, 0], 0xb8bcc0);
    g.add(grain2, cyl(.046, .056, .12, 14, true), [.14, .63, .37], [0, 0, 0], 0xf4efe2); g.add(grain, new THREE.CircleGeometry(.05, 14), [.14, .645, .37], [-PI / 2, 0, 0], 0x4a2412);
    g.add(grain, cyl(.05, .051, .022, 14, true), [.14, .65, .37], [0, 0, 0], 0x2f6a8a); g.add(grain, new THREE.TorusGeometry(.028, .01, 5, 10, PI), [.19, .63, .37], [0, 0, -PI / 2], 0xf4efe2);
    merge(g);
  }
  { const q = frameAt(.82, -1.0, -.14); const m = q.m.clone().multiply(new THREE.Matrix4().makeRotationY(PI));
    put(p, art, card(.42, .13, CELL.chute), m, 0xffffff, [0, .2, .02]); put(p, metal, new THREE.TorusGeometry(.055, .014, 6, 12, 4.2), m, 0xe0b654, [0, 0, .05], [1, 1, 1], -2.6);
    for (const s of [-1, 1]) put(p, grain, softBox(.05, .42, .012, .005), m, 0x4a5a34, [s * .09, -.19, .04], [1, 1, 1], s * .2);
    put(p, metal, softBox(.07, .06, .03, .01), m, 0xc9ced2, [.13, -.4, .04]); }

  const sack = (bb: Batch, x: number, y: number, z: number, s: number, lean: number, seed: number) => {
    const prof2 = [[0, 0], [.22, .02], [.29, .12], [.27, .3], [.19, .43], [.07, .5], [.06, .55], [.13, .63]].map(([r, h]) => new THREE.Vector2(r, h));
    const m = new THREE.Matrix4().compose(v3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(lean, seed, lean * .5)), v3(s, s, s));
    bb.put(grain2, painted(lumpy(new THREE.LatheGeometry(prof2, 14), .07, seed), .55, 1.12), m, seed % 2 ? 0xc9b287 : 0xb89c70);
    bb.put(grain, new THREE.TorusGeometry(.068, .018, 5, 12), m.clone().multiply(new THREE.Matrix4().makeRotationX(PI / 2).setPosition(0, .52, 0)), 0x8a5a30);
    bb.put(grain, softBox(.2, .1, .012, .004), m.clone().multiply(new THREE.Matrix4().makeTranslation(0, .24, .285)), 0x2f5f86);
    for (let k = 0; k < 3; k++) bb.put(art, card(.17, .12, CELL.letter[k]), m.clone().multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0, k * 1.4 - 1, (k - 1) * .35)).setPosition((k - 1) * .05, .62, .02)), 0xffffff);
  };
  sack(p, -1.45, .4, -.14, 1.05, 0, 1); sack(p, -1.42, .4, .28, .9, .12, 2); sack(p, .55, .4, .7, .85, -.16, 3); sack(p, 1.9, .4, .68, .7, .25, 4);

  const ST = { x0: 2.55, y0: .42, x1: 4.5, y1: .05, w: 1.3 };
  { const slope = Math.atan2(ST.y1 - ST.y0, ST.x1 - ST.x0), at = (t: number, z: number, up = 0): V3 => [ST.x0 + (ST.x1 - ST.x0) * t, ST.y0 + (ST.y1 - ST.y0) * t + up, z];
    for (const s of [-1, 1]) { p.beam(grain, at(-.02, s * .68, -.02), at(1.03, s * .68, -.02), .1, .075, 0x245a70); p.beam(grain, at(0, s * .68, .045), at(1.0, s * .68, .045), .022, .09, 0xe0a83a);
      for (let k = 0; k < 8; k++) p.add(metal, sphere(.018, 5, 4), at(.06 + k * .125, s * .725), [0, 0, 0], 0xcdd6da); }
    for (let k = 0; k < 7; k++) { const t = .07 + k * .143; p.box(grain, .245, .05, 1.28, at(t, 0, .0), [0, 0, slope * .45], k % 2 ? 0x8fa3b0 : 0x9db0bc, .014); p.box(metal, .03, .028, 1.24, at(t + .052, 0, .024), [0, 0, slope * .45], 0xd9dee0, .008); for (const z of [-.3, 0, .3]) p.box(grain, .16, .012, .035, at(t - .012, z, .028), [0, 0, slope * .45], 0x5f7480, .004); }
    for (const s of [-1, 1]) { p.rope(grain, skinPoint(2.45, s * 1.5, .02, false), at(.66, s * .7, .05), .05, .012, 0x30323a, 12); p.add(grain, sphere(.06, 8, 6), at(1.05, s * .68, -.03), [0, 0, 0], 0x2a2c30); p.add(metal, cyl(.04, .04, .16, 10), at(0, s * .68), [PI / 2, 0, 0], 0x8a9090); }
    p.add(art, card(.34, .22, CELL.hasna), at(.5, .16, .05), [-PI / 2, -slope * .0, PI / 2 + .25], 0xffffff);
  }
  const scrap = (x: number, z: number, s: number, tint: number, turn: number) => { const g = new THREE.BufferGeometry().setFromPoints([v3(-.3, 0, -.12), v3(.34, .02, -.2), v3(.02, .09, .26), v3(.34, .02, -.2), v3(.26, .0, .16), v3(.02, .09, .26)].map(q => q.multiplyScalar(s))); g.computeVertexNormals(); b.add(grain2, g, [x, ground(x, z) + .03, z], [0, turn, 0], tint); };
  [[154.3, 141.9, .9, 0xe6dcc0], [154.9, 139.6, .6, 0x2f7080], [152.6, 142.6, .45, 0xc9432e], [148.2, 140.1, .7, 0x2f7080], [156.2, 145.3, .35, 0xe6dcc0]].forEach(([x, z, s, t], i) => scrap(x, z, s, t, i * 2.1));

  for (const [x, a, r] of [[-.9, .05, .42], [.3, -.28, .34], [1.3, .12, .3], [-1.9, -.1, .36], [-.2, .5, .2], [-2.7, .3, .22], [.9, -.8, .3], [-1.4, -1.0, .34]]) { const q = v3(...skinPoint(x, a, -.005, false)), n = q.clone().sub(v3(x, prof(x).cy, 0)).normalize(); mossOn(p, q, n, r); }
  for (const [x, a, r] of [[-1.15, -.12, .2], [-.6, -.3, .16], [1.0, -.1, .15], [-2.35, .1, .17]]) sprig(p, v3(...skinPoint(x, a, .02, false)), r);
  for (const [x, a, h] of [[-2.55, .75, .55], [-1.2, .42, .34], [.72, .28, .3], [-1.85, -1.0, .8]]) { const q = v3(...skinPoint(x, a, -.02, false)), n = q.clone().sub(v3(x, prof(x).cy, 0)).normalize(), down = v3(0, -1, 0).addScaledVector(n, n.y).normalize(); leafCard(p, 'vine', q.clone().addScaledVector(down, h * .8).addScaledVector(n, .08), v3(h * .45, 0, 0), down.multiplyScalar(-h), 0xffffff, n); }
  for (let x = -2.6; x < 2.2; x += .36) for (const s of [-1, 1]) { if (s > 0 && x > -.4 && x < 1.5 && rnd() < .6) continue; const { r, cy } = prof(x), z = s * Math.sqrt(Math.max(.04, r * r - (cy - .12) ** 2)); if (rnd() < .65) sprig(p, v3(x + rnd() * .2, -.03, z * 1.02), .1 + rnd() * .14, rnd() < .15 ? 0xd9b060 : 0xffffff); const [wx, wz] = toW(x, z * 1.32 + s * .18); if (rnd() < .55 && x < 1.9) ctx.plants.tuft(wx, wz, { s: .3 + rnd() * .22, tint: 0xc4d4b0 }); }

  { const sx = 151.62, sz = 143.75, g = new Batch(b.group, 'case', [sx, .0, sz], .22);
    const leather = 0x8e4420, dark = 0x4a2412, brass = 0xe0b04a;
    g.box(grain, .84, .04, .54, [0, .045, 0], [0, 0, 0], leather, .015);
    for (const s of [-1, 1]) { g.box(grain, .84, .17, .045, [0, .12, s * .25], [0, 0, 0], leather, .02); g.box(grain, .045, .17, .5, [s * .4, .12, 0], [0, 0, 0], leather, .02); g.box(grain, .86, .022, .03, [0, .205, s * .262], [0, 0, 0], 0xb86a34, .008); }
    g.box(grain, .76, .03, .46, [0, .14, 0], [0, 0, 0], 0x2f62ae, .012);
    for (let i = 0; i < 7; i++) g.box(grain, .33, .013, .38, [-.19 + (rnd() - .5) * .012, .158 + i * .012, (rnd() - .5) * .012], [0, (rnd() - .5) * .04, 0], i % 2 ? 0xf4f6fa : 0xffffff, .005);
    for (const s of [-1, 1]) g.box(grain, .1, .012, .05, [-.19 + s * .045, .247, -.12], [0, s * .6, 0], 0xffffff, .004);
    for (let i = 0; i < 3; i++) g.add(metal, sphere(.01, 6, 4), [-.19, .246, -.04 + i * .08], [0, 0, 0], 0x9fb0c8);
    g.box(grain, .36, .05, .28, [.18, .17, 0], [0, 0, 0], 0x27508f, .015);
    g.box(grain, .3, .075, .21, [.18, .205, 0], [0, 0, 0], 0x3a3d45, .02); g.box(metal, .27, .008, .1, [.18, .246, -.035], [0, 0, 0], 0xb8bec4, .003);
    for (const s of [-1, 1]) { g.add(grain, cyl(.032, .032, .006, 12), [.18 + s * .062, .252, -.035], [0, 0, 0], 0x222228); g.add(grain, cyl(.01, .01, .008, 8), [.18 + s * .062, .255, -.035], [0, 0, 0], 0xf0e8d8); }
    for (let i = 0; i < 4; i++) g.box(metal, .045, .016, .038, [.1 + i * .053, .248, .068], [0, 0, 0], i ? 0xd8dce0 : 0xd84a38, .006);
    g.box(grain, .09, .012, .035, [.3, .247, -.085], [0, -.75, 0], 0xff8a24, .003); g.box(grain, .012, .06, .045, [.332, .22, -.088], [0, -.75, 0], 0xff8a24, .003);
    const lid = new THREE.Matrix4().makeRotationX(-1.88).setPosition(0, .205, -.27);
    const onLid = (mat: THREE.Material, geo: THREE.BufferGeometry, at: V3, tint: number) => g.put(mat, geo, lid.clone().multiply(new THREE.Matrix4().makeTranslation(...at)), tint);
    onLid(grain, softBox(.84, .085, .54, .035), [0, .03, .27], leather); onLid(grain, softBox(.74, .012, .44, .004), [0, -.016, .27], 0x2f62ae);
    for (const s of [-1, 1]) { onLid(grain, softBox(.075, .018, .56, .006), [s * .23, .078, .27], dark); for (const e of [0, 1]) onLid(metal, softBox(.09, .1, .09, .02), [s * .385, .03, .045 + e * .45], brass);
      g.box(grain, .072, .2, .016, [s * .23, .11, .282], [.08, 0, 0], dark, .005); g.box(metal, .095, .06, .022, [s * .23, .14, .296], [.08, 0, 0], brass, .008); g.box(grain, .05, .022, .026, [s * .23, .14, .3], [.08, 0, 0], dark, .004);
      for (const e of [-1, 1]) g.box(metal, .085, .07, .085, [s * .39, .06, e * .24], [0, 0, 0], brass, .02); }
    g.add(grain, new THREE.TorusGeometry(.085, .022, 7, 16, PI), [0, .13, .29], [.9, 0, PI], dark);
    g.box(grain, .12, .07, .006, [-.02, .105, .276], [0, 0, .12], 0xf0e2b8, .002);
    finishInto(g, b); shades.push([sx, sz, .62, .45, .22, .5]); ctx.solid.box(sx, sz, .85, .6, .22, -99, Y + .3); ctx.marks.circle(sx, sz, .55, 'dirt'); }
  function finishInto(g: Batch, into: Batch) { g.group.updateMatrix(); const out = g.finish(); for (const m of out) { into.put(m.material as THREE.Material, m.geometry, g.group.matrix); m.geometry.dispose(); } g.group.removeFromParent(); }

  { const x = 154.95, z = 143.15; const g = softBox(.98, .42, .56, .09), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const X = P.getX(i), yy = P.getY(i), Z = P.getZ(i); P.setXYZ(i, X * (1 + Math.sin(yy * 17 + Z * 9) * .025), yy * (1 + Math.sin(X * 6) * .07), Z * (1 + Math.sin(X * 8 + yy * 11) * .05)); } g.computeVertexNormals();
    b.add(grain, painted(g, .72, 1.12), [x, .18, z], [.02, -.35, .03], 0xc9d4da);
    for (const [dx, dz, r] of [[.5, .28, .1], [-.55, .2, .07], [-.3, -.38, .13]]) b.add(grain, painted(lumpy(sphere(r, 8, 6), .2, dx * 9), .6, 1.1), [x + dx, r * .5, z + dz], [0, dx * 4, 0], 0xb4bec0);
    mossOn(b, v3(x - .2, .39, z - .05), v3(0, 1, 0), .14);
    shades.push([x, z, .75, .5, -.35, .5]); ctx.solid.box(x, z, .98, .56, -.35, -99, Y + .5); ctx.marks.circle(x, z, .7, 'dirt'); }

  { const sx = 157.15, sz = 141.15, g = new Batch(b.group, 'sign', [sx, 0, sz], -.42);
    for (const s of [-1, 1]) { g.pole(barkM, [s * .74, -.1, 0], [s * .72, 2.28, 0], .085, .07, 0xc49a7a, 9); g.beam(woodM, [s * .72, .06, .0], [s * .98, -.03, .28], .07, .07, 0xb08a66); g.beam(woodM, [s * .72, 1.55, 0], [s * .5, 1.82, 0], .06, .05, 0xc8a074); }
    g.box(woodM, 1.34, .72, .07, [0, 1.3, .0], [0, 0, 0], 0xa8805a, .02); g.add(art, card(1.22, .67, CELL.camp), [0, 1.3, .042]);
    g.add(art, card(1.22, .67, CELL.camp), [0, 1.3, -.042], [0, PI, 0]);
    for (const y of [.91, 1.69]) g.box(woodM, 1.5, .08, .11, [0, y, 0], [0, 0, (y - 1.3) * .012], 0xc89a6a, .022);
    g.box(woodM, 1.66, .09, .09, [0, 1.93, 0], [0, 0, 0], 0xb88a5c, .022);
    for (const s of [-1, 1]) { for (let i = 0; i < 8; i++) g.box(woodM, .215, .035, .5, [-.79 + i * .226 + (rnd() - .5) * .02, 2.22 + (rnd() - .5) * .015, s * .2], [s * .52, (rnd() - .5) * .04, 0], i % 2 ? 0x9a6a48 : 0xb07c54, .01);
      g.box(woodM, 1.84, .06, .06, [0, 2.09, s * .42], [s * .52, 0, 0], 0x7a5036, .015);
      for (const e of [-1, 1]) g.beam(woodM, [e * .9, 2.34, 0], [e * .9, 2.07, s * .45], .05, .06, 0x8a5c3c); }
    g.box(woodM, 1.9, .07, .11, [0, 2.37, 0], [0, 0, 0], 0x8a5c3c, .022);
    for (const s of [-1, 1]) g.add(metal, sphere(.025, 6, 5), [s * .72, 1.93, .06], [0, 0, 0], 0x6a6a70);
    mossOn(g, v3(-.5, 2.3, .17), v3(0, .87, .5), .24); mossOn(g, v3(.55, 2.27, .22), v3(0, .87, .5), .17);
    sprig(g, v3(-.82, 0, .06), .22); sprig(g, v3(.8, 0, -.05), .18);
    finishInto(g, b); shades.push([sx, sz, 1.0, .38, -.42, .5]); ctx.solid.box(sx, sz, 1.6, .3, -.42); ctx.marks.circle(sx, sz, 1.2, 'dirt'); }

  const RX = 156.3, RZ = 141.75, RT = -.48;
  { const g = new Batch(b.group, 'box', [RX, 0, RZ], RT), O = 0xe8792a;
    for (let i = 0; i < 3; i++) g.box(woodM, 1.0, .05, .17, [0, .09, -.2 + i * .2], [0, 0, 0], 0xb89068, .012); for (const s of [-1, 1]) g.box(woodM, .09, .08, .62, [s * .4, .03, 0], [0, 0, 0], 0x8a6444, .012);
    g.box(grain, .8, .4, .48, [0, .315, 0], [0, 0, 0], O, .05); g.box(grain, .83, .09, .51, [0, .49, 0], [0, 0, 0], 0xf08c34, .03);
    g.box(grain, .2, .065, .012, [0, .29, .246], [0, 0, 0], 0xfdf8ee, .004); g.box(grain, .065, .2, .014, [0, .29, .247], [0, 0, 0], 0xfdf8ee, .004);
    for (const s of [-1, 1]) { for (const e of [-1, 1]) g.box(metal, .09, .42, .09, [s * .375, .315, e * .215], [0, 0, 0], 0x6a7076, .025); g.box(metal, .07, .08, .03, [s * .22, .45, .256], [0, 0, 0], 0xb8bec2, .008); g.add(grain, new THREE.TorusGeometry(.075, .016, 6, 14, PI), [s * .41, .34, 0], [0, PI / 2, PI], 0x3a3a40); }
    g.box(grain, .5, .31, .19, [-.02, .692, -.02], [0, 0, 0], 0x77828a, .045);
    g.box(grain, .2, .2, .012, [-.14, .68, .078], [0, 0, 0], 0x33383e, .02); for (let i = 0; i < 6; i++) g.box(metal, .17, .012, .012, [-.14, .605 + i * .03, .088], [0, 0, 0], 0xbcc4c8, .004);
    g.add(art, card(.2, .075, CELL.dial), [.105, .775, .078]); g.add(metal, new THREE.TorusGeometry(.046, .01, 6, 16), [.075, .66, .08], [0, 0, 0], 0xd8dce0);
    g.add(grain, painted(cyl(.048, .044, .045, 18), .8, 1.2), [.075, .66, .095], [PI / 2, 0, 0], 0xe23c2c);
    for (let i = 0; i < 2; i++) g.add(metal, cyl(.022, .022, .03, 10), [.165, .69 - i * .075, .083], [PI / 2, 0, 0], 0xcfd4d8);
    g.add(metal, new THREE.TorusGeometry(.028, .009, 6, 12), [.16, .852, -.02], [PI / 2, 0, 0], 0xd8dce0);
    g.add(lamp, sphere(.026, 10, 8), [.16, .862, -.02]);
    g.pole(metal, [-.2, .84, -.05], [-.36, 1.32, -.08], .008, .005, 0xc8ced2, 6); g.add(metal, sphere(.018, 6, 5), [-.36, 1.32, -.08], [0, 0, 0], 0xd84a38);
    g.add(grain, new THREE.TorusGeometry(.13, .018, 6, 18, PI), [-.02, .845, -.04], [0, 0, 0], 0x3a3e44);
    g.pole(metal, [.23, .68, -.02], [.31, .68, -.02], .022, .022, 0x9aa2a8, 8); g.pole(metal, [.31, .68, -.02], [.31, .59, .04], .014, .014, 0x9aa2a8, 6); g.pole(woodM, [.31, .59, .04], [.39, .59, .04], .028, .028, 0xc8905c, 8);
    finishInto(g, b); shades.push([RX, RZ, .7, .48, RT, .55]); ctx.solid.box(RX, RZ, 1.0, .65, RT); ctx.marks.circle(RX, RZ, .8, 'dirt'); }

  { const x = 155.7, z = 145.35, g = new Batch(b.group, 'door', [x, 0, z], -.75);
    const sh = new THREE.Shape(), rr = (w: number, h: number, r: number) => { sh.moveTo(-w + r, -h); sh.lineTo(w - r, -h); sh.quadraticCurveTo(w, -h, w, -h + r); sh.lineTo(w, h - r); sh.quadraticCurveTo(w, h, w - r, h); sh.lineTo(-w + r, h); sh.quadraticCurveTo(-w, h, -w, h - r); sh.lineTo(-w, -h + r); sh.quadraticCurveTo(-w, -h, -w + r, -h); };
    rr(.4, .66, .24); const geo = new THREE.ExtrudeGeometry(sh, { depth: .055, bevelEnabled: true, bevelThickness: .018, bevelSize: .018, bevelSegments: 2, curveSegments: 6 });
    const lie = new THREE.Matrix4().makeRotationX(-.42).setPosition(0, .63, 0);
    const on = (mat: THREE.Material, q: THREE.BufferGeometry, at: V3, tint: number, rz = 0) => g.put(mat, q, lie.clone().multiply(new THREE.Matrix4().makeRotationZ(rz).setPosition(...at)), tint);
    on(grain, geo, [0, 0, 0], 0xe6dbbd);
    for (const [y, h, c] of [[-.56, .1, 0x1f6878], [-.49, .035, 0xc63d2c], [.04, .04, 0xc63d2c], [.075, .035, 0xe8782b], [.108, .035, 0xf2b733]] as const) on(grain, softBox(.79, h, .008, .002), [0, y, .074], c);
    on(grain, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(sh.getSpacedPoints(36).slice(0, 36).map(q => v3(q.x * .94, q.y * .955, 0)), true), 72, .022, 5), [0, 0, .082], 0x8fa6ae);
    for (const q of sh.getSpacedPoints(30)) on(metal, sphere(.011, 5, 4), [q.x * .87, q.y * .91, .078], 0x8a9296);
    on(grain, softBox(.58, .48, .02, .008), [0, -.23, .082], 0xc9d3d6);
    for (const s of [-1, 1]) for (const t of [-1, 1]) on(metal, sphere(.018, 6, 5), [s * .26, -.23 + t * .2, .095], 0x8a9296);
    on(grain, new THREE.TorusGeometry(.14, .034, 8, 22), [0, .33, .08], 0xc9d2d2); on(glass, new THREE.CircleGeometry(.14, 20), [0, .33, .079], 0x1c4470); on(grain, new THREE.TorusGeometry(.085, .011, 4, 10, 1.3), [0, .33, .085], 0xeaf6ff, 1.7);
    on(metal, softBox(.14, .045, .05, .015), [.27, .12, .095], 0xd0b060); for (const y of [-.4, .28]) on(metal, cyl(.028, .028, .14, 8), [-.42, y, .03], 0x6a7074);
    g.add(grain, painted(lumpy(sphere(.3, 12, 9), .16, 5), .6, 1.1), [.04, .22, -.45], [0, 1, 0], 0xa8b0ac, [1.35, 1, .9]); mossOn(g, v3(.04, .53, -.48), v3(0, 1, 0), .2);
    g.pole(metal, [.5, .025, .34], [.7, .025, .24], .013, .013, 0xd8d4c8, 7); g.add(metal, cyl(.032, .032, .016, 10), [.495, .027, .343], [0, -.45, PI / 2], 0xe8e2d2); g.add(metal, cyl(.013, 0, .04, 7), [.715, .025, .232], [0, -.45 + PI, PI / 2], 0xd8d4c8);
    finishInto(g, b); shades.push([x, z, .6, .75, -.55, .4]); ctx.solid.box(x, z, .85, 1.1, -.55, -99, Y + .4); ctx.marks.circle(x, z, .9, 'dirt'); }

  const stump = (x: number, z: number, r: number, h: number) => {
    b.put(barkM, painted(sheet(3, 18, (i, j) => { const a = j / 18 * TAU, t = i / 3, R = r * (1 + Math.pow(1 - t, 3) * (.35 + .25 * Math.sin(a * 5 + x))); return { p: [x + Math.cos(a) * R, t * h - .02, z - Math.sin(a) * R], uv: [j / 18 * 3, t * h] }; }), .5, 1.05), new THREE.Matrix4(), 0xd8b8a8);
    b.add(grain, new THREE.CircleGeometry(r, 18), [x, h - .02, z], [-PI / 2, 0, 0], 0xd9ae78); for (let k = 1; k < 4; k++) b.add(grain, new THREE.RingGeometry(r * k * .24, r * k * .24 + .014, 20), [x, h - .017 + k * .0005, z], [-PI / 2, 0, 0], 0xa87848);
    shades.push([x, z, r * 1.9, r * 1.9, 0, .5]); ctx.solid.circle(x, z, r + .05, -99, Y + h + .4); ctx.marks.circle(x, z, r * 2.2, 'dirt'); };
  { const x = 149.4, z = 142.7, h = .42; stump(x, z, .34, h);
    const g = new Batch(b.group, 'cake', [x, h - .02, z], -.2);
    g.box(grain, .72, .02, .72, [0, .012, 0], [0, 0, 0], 0xf2ece0, .006);
    for (const s of [-1, 1]) g.box(grain, .016, .075, .72, [s * .355, .055, 0], [0, 0, s * -.12], 0xfbf7ee, .005); g.box(grain, .72, .075, .016, [0, .055, .355], [.12, 0, 0], 0xfbf7ee, .005); g.box(grain, .72, .075, .016, [0, .055, -.355], [-.12, 0, 0], 0xfbf7ee, .005);
    g.box(grain, .72, .014, .56, [0, .2, -.57], [.62, 0, 0], 0xfbf7ee, .005); g.box(grain, .6, .012, .03, [0, .215, -.555], [.62, 0, 0], 0xe87a9a, .004);
    const gap = .8, a0 = .25 + gap / 2, len = TAU - gap, R = .27, H = .17;
    g.add(grain2, new THREE.CylinderGeometry(R, R, H, 40, 1, true, a0, len), [0, .025 + H / 2, 0], [0, 0, 0], 0xfff8f0);
    const top = new THREE.CircleGeometry(R, 40, a0 - PI / 2, len); { const u = top.attributes.uv, c = CELL.cake; for (let i = 0; i < u.count; i++) u.setXY(i, (c[0] + u.getX(i) * c[2]) / 1024, 1 - (c[1] + (1 - u.getY(i)) * c[3]) / 1024); }
    g.add(art, top, [0, .025 + H, 0], [-PI / 2, 0, 0]);
    for (const [a, s] of [[a0, 1], [a0 + len, -1]] as const) for (const [y, th, c] of [[.02, .045, 0xf2c56a], [.065, .02, 0xfff6ee], [.085, .045, 0xf2c56a], [.13, .012, 0xd8506a], [.142, .028, 0xfff6ee]] as const)
      g.box(grain, .01, th, R - .008, [Math.sin(a) * R / 2 + Math.cos(a) * s * .001, .025 + y + th / 2, Math.cos(a) * R / 2], [0, a, 0], c, .002);
    for (let i = 0; i < 30; i++) { const a = a0 + i / 29 * len; g.add(grain, sphere(.022, 8, 6), [Math.sin(a) * R, .025 + H, Math.cos(a) * R], [0, 0, 0], 0xfffcf8); if (i % 3 === 0) g.add(grain, sphere(.014, 6, 5), [Math.sin(a) * (R + .004), .025 + H - .035 - (i % 2) * .015, Math.cos(a) * (R + .004)], [0, 0, 0], 0xfff4ea, [1, 2.2, 1]); g.add(grain, sphere(.018, 6, 5), [Math.sin(a) * (R + .004), .04, Math.cos(a) * (R + .004)], [0, 0, 0], 0xf4a0b8); }
    const flower = (a: number, d: number, c: number) => { const fx = Math.sin(a) * d, fz = Math.cos(a) * d; for (let k = 0; k < 5; k++) { const t = k / 5 * TAU; g.add(grain, sphere(.02, 7, 5), [fx + Math.cos(t) * .022, .03 + H, fz + Math.sin(t) * .022], [0, 0, 0], c, [1, .5, 1]); } g.add(grain, sphere(.013, 6, 5), [fx, .04 + H, fz], [0, 0, 0], 0xffd34a); };
    flower(PI * .75, .2, 0xf47ca0); flower(PI * 1.25, .2, 0xb890e0); flower(PI * .5, .21, 0xf47ca0); flower(PI * 1.55, .21, 0xf9a04a);
    for (let i = 0; i < 7; i++) { const a = PI * .62 + i * .46, fx = Math.sin(a) * .165, fz = Math.cos(a) * .165; g.pole(grain, [fx, .025 + H, fz], [fx, .025 + H + .095, fz], .0085, .0085, i % 2 ? 0x5ab8e8 : 0xf47ca0, 7); g.add(grain, cyl(.0092, .0092, .012, 7), [fx, .07 + H, fz], [0, 0, 0], 0xffffff); g.pole(grain, [fx, .12 + H, fz], [fx, .137 + H, fz], .002, .002, 0x2a2420, 4); }
    g.add(metal, softBox(.035, .008, .26, .003), [.24, .03, .24], [0, -.7, 0], 0xdfe3e6); g.box(woodM, .04, .018, .1, [.33, .035, .35], [0, -.7, 0], 0x9a5a34, .006);
    finishInto(g, b); ctx.plants.fern(x - .5, z - .25, { s: .55 }); ctx.plants.tuft(x + .42, z - .28, { s: .42 }); }

  const logAt = (ax: number, az: number, bx: number, bz: number, r0: number, r1: number, up = 0) => {
    const A = v3(ax, r0 * .72 + up, az), B = v3(bx, r1 * .8 + up * .5, bz), d = B.clone().sub(A), L = d.length(); d.normalize(); const x = v3(0, 1, 0).cross(d).normalize(), y = d.clone().cross(x);
    const mid = (t: number) => A.clone().addScaledVector(d, L * t).addScaledVector(x, Math.sin(t * PI * 1.6) * .12).addScaledVector(y, Math.sin(t * PI) * .06);
    const R = (t: number, a: number) => (r0 + (r1 - r0) * t) * (1 + .1 * Math.sin(a * 5 + t * 9) + .06 * Math.sin(a * 11 + t * 23));
    const jag = (a: number, e: number) => Math.sin(a * 3 + e * 4) * .09 + Math.sin(a * 7 + e) * .06;
    b.put(barkM, sheet(14, 16, (i, j) => { const t = i / 14, a = j / 16 * TAU, q = mid(t).addScaledVector(x, Math.cos(a) * R(t, a)).addScaledVector(y, Math.sin(a) * R(t, a)); if (i === 0) q.addScaledVector(d, jag(a, 1)); if (i === 14) q.addScaledVector(d, jag(a, 2) * 1.6); const up = Math.sin(a); return { p: [q.x, q.y, q.z], uv: [j / 16 * 2, t * L], k: .68 + .4 * up }; }), new THREE.Matrix4(), 0xf0b098);
    for (const [t, e, s] of [[0, 1, -1], [1, 2, 1]]) { const c = mid(t).addScaledVector(d, -s * .05), ring = (a: number, k: number) => { const q = mid(t).addScaledVector(x, Math.cos(a) * R(t, a) * k).addScaledVector(y, Math.sin(a) * R(t, a) * k); if (k > .9) q.addScaledVector(d, jag(a, e) * (e === 2 ? 1.6 : 1)); else q.addScaledVector(d, -s * .04); return q; };
      b.put(grain, sheet(2, 16, (i, j) => { const a = j / 16 * TAU, q = i === 0 ? c.clone() : ring(a, i === 1 ? .6 : 1); return { p: [q.x, q.y, q.z], k: i === 2 ? .8 : i === 1 ? 1.1 : .9 }; }, s > 0), new THREE.Matrix4(), 0xd8945e); }
    for (let k = 0; k < 6; k++) { const t = .12 + k * .15 + rnd() * .05, side = k % 2 ? 1 : -1, from = mid(t).addScaledVector(y, r0 * .4), to = from.clone().addScaledVector(x, side * (.25 + rnd() * .4)).addScaledVector(y, .2 + rnd() * .45).addScaledVector(d, (rnd() - .5) * .4); b.pole(barkM, [from.x, from.y, from.z], [to.x, to.y, to.z], .06, .012, 0xe8a890, 7); if (k % 3 === 0) b.pole(barkM, [(from.x + to.x) / 2, (from.y + to.y) / 2, (from.z + to.z) / 2], [to.x + .15, to.y + .08, to.z - .12], .025, .006, 0xe8a890, 5); }
    for (const t of [.18, .46, .74]) mossOn(b, mid(t).addScaledVector(y, R(t, PI / 2)), v3(0, 1, 0), r0 * 1.05);
    for (let k = 0; k < 5; k++) { const t = .1 + rnd() * .8, q = mid(t).addScaledVector(x, (k % 2 ? 1 : -1) * (r0 + .25)); const zz = up ? Math.min(q.z, mid(t).z - r0 - .2) : q.z; if (k < 3) ctx.plants.fern(q.x, zz, { s: .5 + rnd() * .35 }); else ctx.plants.tuft(q.x, zz, { s: .45 + rnd() * .3, tint: 0xc4d4b0 }); }
    const turn = Math.atan2(-d.z, d.x), m = mid(.5); shades.push([m.x, m.z, L * .55, r0 * 2.4, turn, .45]); ctx.solid.box(m.x, m.z, L, r0 * 1.7, turn, -99, Y + r0 * 2); ctx.marks.box(m.x, m.z, L, r0 * 1.6, turn, 'short');
  };
  logAt(143.5, 141.3, 148.4, 141.5, .4, .24, .24); ctx.plants.rock(144.7, 141.3, { s: .7, kind: 2 }); logAt(157.4, 137.3, 160.9, 138.9, .27, .2); logAt(144.9, 144.9, 146.1, 147.6, .34, .26);
  const shroom = (x: number, z: number, s: number) => { const y = ground(x, z); b.pole(grain, [x, y, z], [x + .01 * s, y + .1 * s, z], .03 * s, .022 * s, 0xf2e8d0, 8); b.add(grain, painted(new THREE.SphereGeometry(.07 * s, 12, 6, 0, TAU, 0, PI / 2), .75, 1.15), [x, y + .09 * s, z], [0, 0, 0], 0xd8452e, [1, .8, 1]); for (let k = 0; k < 4; k++) b.add(grain, sphere(.01 * s, 5, 4), [x + Math.cos(k * 1.7) * .042 * s, y + .128 * s, z + Math.sin(k * 1.7) * .042 * s], [0, 0, 0], 0xfff6e8); };
  for (const [x, z] of [[147.9, 141.7], [146.9, 139.6], [157.9, 138.6], [149.0, 143.35], [155.4, 135.3], [142.8, 141.5]]) { shroom(x, z, 1.2); shroom(x + .14, z + .08, .75); shroom(x - .05, z + .16, .55); }

  const trunks: [number, number, number][] = [];
  const bough = (from: THREE.Vector3, a: number, len: number, tint: number) => { const out = v3(Math.cos(a), .12, -Math.sin(a)).normalize(), side = v3(Math.sin(a), 0, Math.cos(a)), m = from.clone().addScaledVector(out, len * .5); leafCard(b, 'bough', m, side.clone().multiplyScalar(len * .38), out.clone().multiplyScalar(len * .52), tint, v3(out.x * .4, 1, out.z * .4).normalize(), len * .34); };
  function trunk(x: number, z: number, r: number, h: number, boughs = 9, low = 4) {
    const y0 = ground(x, z), lx = (rnd() - .5) * .5, lz = (rnd() - .5) * .5, ph = rnd() * 6, H = [-.25, .08, .32, .75, 1.6, 3.6, 6.5, 10, h], tone = .86 + rnd() * .26;
    const g = sheet(H.length - 1, 12, (i, j) => { const y = H[i], t = Math.max(0, y) / h, a = j / 12 * TAU, flare = Math.max(0, 1 - Math.max(0, y) / .85), lobe = Math.pow(Math.max(0, Math.sin(a * 5 + ph)), 2); const R = r * (1 - t * .5) * (1 + flare * flare * (.35 + .75 * lobe)) * (1 + .05 * Math.sin(a * 7 + i * 2));
      const light = (.5 + Math.min(1, Math.max(0, y) / 2.4) * .55) * tone, moss = Math.max(0, 1 - y / (1.1 + Math.sin(a * 3 + ph) * .6)) * Math.max(0, -Math.sin(a - ph * .2) * .5 + .5);
      return { p: [x + lx * t * t * 2 + Math.cos(a) * R, y0 + y, z + lz * t * t * 2 - Math.sin(a) * R], uv: [j / 12 * Math.max(1, Math.round(r * 5)), y / 2], k: [light * (1 - moss * .45), light * (1 + moss * .12), light * (1 - moss * .5)] }; });
    b.put(barkM, g, new THREE.Matrix4(), 0xecd4cc);
    for (let k = 0; k < boughs; k++) { const yy = low + (k / boughs) * (h * .72 - low) + rnd() * .7, t = yy / h, from = v3(x + lx * t * t * 2, y0 + yy, z + lz * t * t * 2), a = k * 2.4 + rnd(); bough(from, a, (1.5 + rnd() * 1.3) * (1 - t * .4) + r, rnd() < .3 ? 0xd8f0c0 : 0xffffff); }
    for (let k = 0; k < 11; k++) { const q = k / 11, yy = h * (.7 + q * .3), t = yy / h, from = v3(x + lx * t * t * 2, y0 + yy, z + lz * t * t * 2); bough(from, k * 2.4 + ph, 3.4 - q * 2.2, k % 3 ? 0xffffff : 0xd8f0c0); }
    for (let k = 0; k < 2; k++) leafCard(b, 'bough', v3(x + lx * 2, y0 + h + .5, z + lz * 2), v3(Math.cos(k * 1.57) * .55, 0, Math.sin(k * 1.57) * .55), v3(0, .9, 0), 0xffffff);
    for (let k = 0; k < 2; k++) { const a = rnd() * 6, yy = 1.7 + rnd() * 2.5; b.pole(barkM, [x + Math.cos(a) * r * .8, y0 + yy, z - Math.sin(a) * r * .8], [x + Math.cos(a) * (r + .25 + rnd() * .3), y0 + yy + .1, z - Math.sin(a) * (r + .25 + rnd() * .3)], .05, .01, 0xc89880, 6); }
    trunks.push([x, z, r]); ctx.solid.circle(x, z, r * 1.12, -99, Y + 5); ctx.marks.circle(x, z, r * 2, 'short'); shades.push([x, z, r * 2.6, r * 2.6, 0, .45]);
  }
  trunk(141.3, 144.9, .46, 17, 8, 3.4); trunk(145.4, 133.4, .36, 16); trunk(141.8, 133.0, .3, 15); trunk(148.6, 129.6, .34, 17); trunk(152.4, 130.8, .3, 16, 8); trunk(155.0, 132.6, .42, 18); trunk(158.6, 134.6, .3, 15); trunk(160.6, 141.0, .38, 17, 8, 3.2); trunk(162.0, 135.2, .34, 16);
  trunk(145.7, 141.9, .27, 14, 6, 3.8);
  trunk(150.4, 126.2, .4, 18); trunk(143.4, 127.0, .42, 17); trunk(157.6, 127.4, .36, 17); trunk(138.6, 144.0, .34, 15); trunk(159.4, 146.8, .42, 17, 8, 3.2); trunk(143.2, 149.6, .44, 17, 8, 3.2); trunk(156.4, 154.4, .34, 16); trunk(146.2, 154.8, .36, 15); trunk(162.8, 151.0, .3, 14);
  const PATHS_HERE = [[[112, 62], [134, 136], [143, 143], [149, 146.5], [151.6, 150], [152, 158], [146, 172]], [[134, 100], [144, 124], [146.5, 133], [144.5, 141]]];
  const nearPath = (x: number, z: number) => Math.min(pathAt(x, z), ...PATHS_HERE.map(l => toLine(l, x, z).d));
  const clear = (x: number, z: number, m: number) => nearPath(x, z) > m && !(x > 141 && x < 162 && z > 133 && z < 152) && !(x > 147 && x < 156 && z > 145 && z < 162) && !(x > 136 && x < 142 && z > 136.5 && z < 141.5) && trunks.every(([a, c, r]) => Math.hypot(a - x, c - z) > r + m + .7);
  let n = 0; for (let i = 0; i < 700 && n < 36; i++) { const a = rnd() * TAU, d = 11 + rnd() * 15, x = 151 + Math.cos(a) * d, z = 139 + Math.sin(a) * d; if (!clear(x, z, 1.9)) continue; n++; trunk(x, z, .22 + rnd() * .2, 13 + rnd() * 6, d < 18 ? 8 : 6, 3.4 + rnd() * 2.5); }
  const firs: [number, number][] = [];
  const firOk = (x: number, z: number, m: number) => clear(x, z, m) && firs.every(([a, c]) => Math.hypot(a - x, c - z) > 2.4);
  const Q = ctx.quality ? 1 : .65;
  for (let i = 0; i < 1600 && firs.length < 120 * Q; i++) { const a = rnd() * TAU, d = 13 + Math.sqrt(rnd()) * 29, x = 151 + Math.cos(a) * d, z = 139 + Math.sin(a) * d; if (!firOk(x, z, 2.2) || Math.hypot(x - PLACES.swamp.x, z - PLACES.swamp.z) < 62) continue; firs.push([x, z]); ctx.plants.fir(x, z, { s: 11 + rnd() * 8, kind: rnd() < .68 ? 1 : rnd() < .6 ? 0 : 2 }); }
  for (let i = 0; i < 16; i++) { const x = 118 + rnd() * 18, z = 108 + rnd() * 20; ctx.plants.fir(x, z, { s: 9 + rnd() * 8, kind: i % 2 ? 2 : 0 }); }
  for (let i = 0; i < 26; i++) { const x = 130 + rnd() * 24 + (i % 3) * 9, z = 108 + rnd() * 18; if (clear(x, z, 1.9)) ctx.plants.fir(x, z, { s: 6 + rnd() * 7, kind: i % 3 ? 2 : 0 }); }
  for (let i = 0, m = 0; i < 900 && m < 55 * Q; i++) { const a = rnd() * TAU, d = 12.5 + rnd() * 20, x = 151 + Math.cos(a) * d, z = 139 + Math.sin(a) * d; if (!clear(x, z, 1.7)) continue; m++; ctx.plants.fir(x, z, { s: 2.2 + rnd() * 3.2, kind: 0 }); }

  for (const [x, z, r] of [[134, 136, 1.5], [137, 137.6, 1.4], [139.8, 139.5, 1.3], [142.4, 141.6, 1.2], [145, 143.3, 1.1], [147.4, 144.5, 1.1], [149.4, 145.2, 1.25], [151, 146.6, 1.3], [151.5, 148.6, 1.0], [151.7, 150.4, 1.0], [151.9, 151.7, 1.0], [152.1, 153, 1.1], [152.1, 154.3, 1.0], [152, 155.6, 1.2], [152, 158, 1.2], [152.4, 144.3, 2.1], [153.8, 142.6, 1.9], [155.3, 141.0, 1.2], [146.6, 134.6, 1.3], [145.6, 130, 1.2]]) ctx.marks.circle(x, z, r, 'dirt');
  ctx.marks.box(PX, PZ, 7, 2.9, TURN, 'dirt');
  { const [fx, fz] = toW(3.6, 0); ctx.marks.circle(fx, fz, 1.8, 'dirt'); }
  for (const [x, z, s] of [[153.9, 147.2, .7], [154.6, 146.2, .55], [150.2, 143.4, .35], [153.2, 143.5, .3], [156.6, 144.2, .7], [155.6, 149.2, .9], [156.9, 147.8, .7]]) ctx.plants.tuft(x, z, { s, tint: 0xc4d4ac });
  for (const [cx, cz, r, c] of [[148.4, 147.3, 1.5, 26], [147.0, 145.8, 1.2, 14], [154.2, 147.0, 1.3, 22], [153.3, 149.2, .9, 10], [148.9, 149.6, 1.0, 10], [157.4, 143.2, 1.0, 9]]) for (let i = 0; i < c; i++) { const a = rnd() * TAU, d = Math.sqrt(rnd()) * r; ctx.plants.tuft(cx + Math.cos(a) * d, cz + Math.sin(a) * d, { s: .3 + rnd() * .32, tint: i % 3 ? 0xbcd0a8 : 0xd8e0b0 }); }
  for (let i = 0; i < 34; i++) { const x = 147.5 + rnd() * 8.5, z = 141.5 + rnd() * 7, k = .035 + rnd() * rnd() * .09; b.add(grain, painted(lumpy(sphere(k, 6, 5), .2, i), .6, 1.15), [x, k * .25, z], [0, rnd() * 6, 0], i % 3 ? 0xa89c8c : 0x8a8478, [1.2, .6, 1]); }
  for (let i = 0; i < 320; i++) { const a = rnd() * TAU, d = 4 + rnd() * 15, x = 151 + Math.cos(a) * d, z = 141 + Math.sin(a) * d; if (nearPath(x, z) < 1.7 || Math.hypot(x - PX, z - PZ) < 3.8 || (x > 148.6 && x < 156 && z > 139 && z < 149)) continue; if (i % 3) ctx.plants.tuft(x, z, { s: .45 + rnd() * .5, tint: 0xb8cca8 }); else ctx.plants.fern(x, z, { s: .55 + rnd() * .7 }); }
  for (const [x, z] of trunks) if (rnd() < .75) { const a = rnd() * 6; ctx.plants.fern(x + Math.cos(a) * .75, z + Math.sin(a) * .75, { s: .6 + rnd() * .55 }); }
  for (const [x, z, s, k] of [[145.6, 143.6, .7, 1], [158.3, 143.9, .9, 0], [147.3, 136.5, .8, 1], [156.6, 136.2, .9, 3], [142.0, 137.5, 1, 1], [150.2, 133.4, 1.1, 0]]) ctx.plants.flowers(x, z, { s, kind: k });
  for (const [x, z, s] of [[146.3, 137.7, 1.0], [156.2, 135.4, 1.2], [142.3, 145.6, .9], [159.6, 144.2, .8]]) ctx.plants.rock(x, z, { s, kind: 2 });
  for (let i = 0; i < 260; i++) { const a = rnd() * TAU, d = Math.sqrt(rnd()) * 6.5, x = 151.5 + Math.cos(a) * d, z = 144.5 + Math.sin(a) * d * 1.2, s = .035 + rnd() * .05; const g = new THREE.CircleGeometry(s, 5); b.add(grain, g, [x, .012 + rnd() * .006, z], [-PI / 2, 0, rnd() * 6], [0xb4783a, 0x8a5a30, 0x6f8a36, 0xc89a4a, 0x7a4a2c][i % 5], [1.6, .6, 1]); }

  const lP: number[] = [], lU: number[] = [], lPiv: number[] = [], lPh: number[] = [], lN: number[] = [];
  const letter = (at: THREE.Vector3, turn: number, k: number, ph: number, size = 1) => { const g = card(.3 * size, .22 * size, CELL.letter[k]).toNonIndexed(); g.translate(0, -.115 * size, 0); g.rotateY(turn); g.translate(at.x, at.y, at.z); const P = g.attributes.position, U = g.attributes.uv, N = g.attributes.normal; for (let i = 0; i < P.count; i++) { lP.push(P.getX(i), P.getY(i), P.getZ(i)); lU.push(U.getX(i), U.getY(i)); lN.push(N.getX(i), N.getY(i), N.getZ(i)); lPiv.push(at.x, at.y, at.z); lPh.push(ph); } b.box(woodM, .025, .07, .025, [at.x, at.y + .004, at.z], [0, turn, 0], 0xe8c088, .006); g.dispose(); };
  const line = (a: V3, c: V3, sag: number, count: number) => { b.rope(grain, a, c, sag, .008, 0x8a6a48, 24); const A = v3(...a), B = v3(...c), M = A.clone().add(B).multiplyScalar(.5); M.y -= sag * 2; const curve = new THREE.QuadraticBezierCurve3(A, M, B), turn = Math.atan2(-(c[2] - a[2]), c[0] - a[0]); for (let i = 0; i < count; i++) { const t = (i + .6 + (rnd() - .5) * .4) / (count + .2); letter(curve.getPoint(t), turn + (rnd() - .5) * .3, Math.floor(rnd() * 4), rnd() * 9, 1.1 + rnd() * .35); } };
  line([141.3, 3.1, 144.9], [145.7, 2.75, 141.9], .34, 6);
  line([145.7, 2.55, 141.9], [145.4, 2.6, 133.4], .5, 9);
  line([155.0, 3.05, 132.6], [160.6, 2.8, 141.0], .55, 10);
  line([148.6, 3.3, 129.6], [155.0, 3.15, 132.6], .42, 7);
  line([160.6, 2.55, 141.0], [159.4, 2.6, 146.8], .34, 6);
  line([143.2, 2.7, 149.6], [141.3, 2.6, 144.9], .4, 5);
  for (const [tx, tz, a, y] of [[141.3, 144.9, -.4, 2.5], [145.4, 133.4, .5, 2.2], [155.0, 132.6, 3.6, 2.6], [160.6, 141.0, 2.8, 2.2], [159.4, 146.8, 3.0, 2.4]]) { const s = v3(tx, y, tz), e = v3(tx + Math.cos(a) * 1.25, y + .18, tz - Math.sin(a) * 1.25); b.pole(barkM, [s.x, s.y, s.z], [e.x, e.y, e.z], .05, .012, 0xd8a890, 7); for (let k = 0; k < 3; k++) letter(s.clone().lerp(e, .45 + k * .24), a + (rnd() - .5), k, rnd() * 9); bough(e.clone().add(v3(-Math.cos(a) * .3, .12, Math.sin(a) * .3)), a + .5, .8, 0xffffff); }
  for (const [x, z] of [[149.0, 145.2], [153.6, 145.9], [150.7, 142.2], [147.3, 142.6], [154.6, 148.2], [148.4, 139.9], [156.7, 138.9], [146.2, 145.9], [152.6, 152.2], [144.7, 137.8], [157.9, 143.3], [141.6, 140.5]]) { b.add(art, card(.3, .22, CELL.letter[Math.floor(rnd() * 4)]), [x, ground(x, z) + .03 + rnd() * .02, z], [-PI / 2 + (rnd() - .5) * .12, (rnd() - .5) * .12, rnd() * 6]); }
  sack(b, 148.55, .06, 139.9, 1.0, 1.25, 7); for (let k = 0; k < 6; k++) b.add(art, card(.26, .19, CELL.letter[k % 4]), [148.8 + rnd() * .8, .025 + k * .004, 140.3 + rnd() * .6], [-PI / 2, 0, rnd() * 6]);
  const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(lP, 3)); lg.setAttribute('normal', new THREE.Float32BufferAttribute(lN, 3)); lg.setAttribute('uv', new THREE.Float32BufferAttribute(lU, 2)); lg.setAttribute('aPivot', new THREE.Float32BufferAttribute(lPiv, 3)); lg.setAttribute('aPhase', new THREE.Float32BufferAttribute(lPh, 1));
  const lm = new THREE.MeshLambertMaterial({ map: artTex(), side: THREE.DoubleSide, emissive: 0x4a463c, emissiveMap: artTex() });
  lm.onBeforeCompile = s => { s.uniforms.uTime = ctx.uTime; s.uniforms.uWind = ctx.uWind; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aPivot; attribute float aPhase; uniform float uTime, uWind;').replace('#include <begin_vertex>', `#include <begin_vertex>
    { vec3 d = position - aPivot; float tw = ( sin( uTime * .9 + aPhase ) * .55 + sin( uTime * 2.3 + aPhase * 3. ) * .18 ) * uWind; float c = cos( tw ), s = sin( tw ); d.xz = mat2( c, -s, s, c ) * d.xz; d.z -= d.y * ( sin( uTime * 1.7 + aPhase * 2. ) * .22 + .08 ) * uWind; d.x -= d.y * sin( uTime * 1.3 + aPhase ) * .08; transformed = aPivot + d; }`); };
  const letters = new THREE.Mesh(lg, lm); letters.name = 'letters'; letters.position.y = Y; letters.receiveShadow = true; ctx.scene.add(letters); extra.push(letters);

  const HANG = v3(146.85, 2.84, 142.75);
  b.pole(barkM, [145.75, 2.95, 141.9], [146.45, 3.04, 142.45], .1, .07, 0xd8a890, 9); b.pole(barkM, [146.45, 3.04, 142.45], [147.2, 2.86, 142.95], .07, .028, 0xd8a890, 8); b.pole(barkM, [146.7, 2.98, 142.63], [147.15, 3.34, 142.55], .03, .008, 0xd8a890, 6);
  bough(v3(147.1, 3.32, 142.55), .4, .8, 0xffffff); bough(v3(147.15, 2.9, 142.95), -.9, .6, 0xd8f0c0);
  const cage = new THREE.Group(); cage.position.set(HANG.x, Y + HANG.y, HANG.z); cage.rotation.y = .12; ctx.scene.add(cage); extra.push(cage);
  const hens: { g: THREE.Group; wings: THREE.Group[]; head: THREE.Group; ph: number }[] = [];
  { const g = new Batch(cage, 'cage'), TOP = -.46, BOT = -1.5, gold = 0xe4b458;
    g.rope(grain, [0, 0, 0], [0, TOP + .16, 0], 0, .016, 0x9a7448, 6); g.add(grain, new THREE.TorusGeometry(.05, .016, 6, 12), [0, -.01, 0], [0, PI / 2, 0], 0x9a7448);
    for (const [x, z] of [[-.47, -.3], [.47, -.3], [-.47, .3], [.47, .3]]) g.rope(grain, [0, TOP + .16, 0], [x, TOP + .03, z], .006, .012, 0x9a7448, 5);
    for (let i = 0; i < 4; i++) g.box(woodM, .25, .055, .7, [-.375 + i * .25, TOP, 0], [0, 0, 0], i % 2 ? 0xc89868 : 0xb88456, .014);
    const oval = (y: number, k: number, r: number) => g.put(metal, new THREE.TorusGeometry(1, r, 5, 36), new THREE.Matrix4().compose(v3(0, y, 0), new THREE.Quaternion().setFromAxisAngle(v3(1, 0, 0), PI / 2), v3(.5 * k, .34 * k, 1)), gold);
    oval(TOP - .05, 1, .022); oval(BOT + .24, 1, .016);
    for (let i = 0; i < 13; i++) { const a = i / 13 * TAU + .12, x = Math.cos(a) * .5, z = Math.sin(a) * .34; const pts = [v3(x, TOP, z), v3(x, BOT + .24, z), v3(x * .82, BOT + .06, z * .82), v3(x * .45, BOT - .05, z * .45), v3(0, BOT - .09, 0)]; g.put(metal, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, .007, 4), new THREE.Matrix4(), gold); }
    g.add(metal, sphere(.045), [0, BOT - .1, 0], [0, 0, 0], gold); g.add(metal, new THREE.TorusGeometry(.055, .012, 6, 14), [0, BOT - .19, 0], [0, 0, 0], gold);
    g.finish(false);
    for (let k = 0; k < 2; k++) {
      const hen = new THREE.Group(); hen.position.set(k ? .215 : -.215, TOP - .02, k ? -.02 : .03); hen.rotation.y = k ? -.3 : .42; hen.scale.setScalar(1.14); cage.add(hen);
      const q = new Batch(hen, 'hen'), body = k ? 0xc9763a : 0xfaf4ea, shade = k ? 0xa85a2a : 0xe8dcc8;
      for (const s of [-1, 1]) { q.pole(grain, [s * .06, 0, 0], [s * .065, -.14, 0], .014, .016, 0xf2a030, 6); for (const t of [-.6, 0, .6]) q.pole(grain, [s * .06, -.015, 0], [s * .06 + Math.sin(t) * .06, -.01, Math.cos(t) * .065], .012, .008, 0xf2a030, 5); }
      q.add(grain, painted(sphere(.165, 18, 14), .78, 1.12), [0, -.27, 0], [0, 0, 0], body, [1, 1.05, 1.08]);
      for (let i = 0; i < 3; i++) q.add(grain, sphere(.05, 8, 6), [(i - 1) * .05, -.16, -.17], [.7, 0, (i - 1) * -.4], shade, [.6, 1.8, .7]);
      q.finish(false);
      const head = new THREE.Group(); head.position.set(0, -.45, .06); hen.add(head);
      const h = new Batch(head, 'head');
      h.add(grain, painted(sphere(.112, 16, 12), .82, 1.1), [0, 0, 0], [0, 0, 0], body);
      for (let i = 0; i < 3; i++) h.add(grain, sphere(.034, 8, 6), [0, -.115 + Math.abs(i - 1) * .012, .045 - i * .045], [0, 0, 0], 0xe0362c, [.6, 1, 1]);
      h.add(grain, cyl(.038, 0, .085, 10), [0, .005, .135], [PI / 2, 0, 0], 0xf6a82c);
      h.add(grain, sphere(.022, 8, 6), [0, .065, .095], [0, 0, 0], 0xe0362c, [.8, 1.4, .8]);
      for (const s of [-1, 1]) { h.add(grain, sphere(.036, 10, 8), [s * .048, -.02, .09], [0, 0, 0], 0xffffff, [1, 1, .6]); h.add(grain, sphere(.018, 8, 6), [s * .042, -.018, .115], [0, 0, 0], 0x1c1a1e, [1, 1, .6]); h.add(grain, sphere(.005, 4, 3), [s * .042 - .006, -.01, .128], [0, 0, 0], 0xffffff);
        h.beam(grain, [s * .095, -.085, .09], [s * .012, -.046, .122], .02, .016, 0x4a2a1c); }
      h.finish(false);
      const wings: THREE.Group[] = [];
      for (const s of [-1, 1]) { const w = new THREE.Group(); w.position.set(s * .15, -.23, -.01); hen.add(w); const q2 = new Batch(w, 'wing'); q2.add(grain, painted(sphere(.1, 10, 8), .8, 1.1), [s * .012, -.07, -.01], [.25, 0, 0], shade, [.35, 1.15, .85]); for (let i = 0; i < 3; i++) q2.add(grain, sphere(.035, 7, 5), [s * .022, -.16 - (1 - Math.abs(i - 1)) * .025, -.045 + i * .04], [0, 0, 0], shade, [.35, 1.4, .7]); q2.finish(false); wings.push(w); }
      hens.push({ g: hen, wings, head, ph: k * 2.7 });
    }
  }
  ctx.plants.tuft(147.2, 142.9, { s: .42, tint: 0xc4d4b0 }); ctx.plants.fern(146.2, 142.9, { s: .7 });
  for (let i = 0; i < 7; i++) b.add(grain, new THREE.CircleGeometry(.05, 8), [146.5 + rnd() * .9, .02 + i * .002, 142.6 + rnd() * .7], [-PI / 2, 0, rnd() * 6], 0xfaf6ee, [1.7, .45, 1]);

  const bird = new THREE.Group(); bird.position.set(156.65, Y + 2.41, 140.93); bird.rotation.y = -.8; ctx.scene.add(bird); extra.push(bird);
  { const g = new Batch(bird, 'bird'); g.add(grain, painted(sphere(.085, 14, 10), .85, 1.15), [0, .1, 0], [0, 0, 0], 0x3f8fd8, [1, .95, 1.25]); g.add(grain, sphere(.06, 12, 9), [0, .085, .055], [0, 0, 0], 0xf4e6c8); g.add(grain, sphere(.065, 12, 9), [0, .2, .065], [0, 0, 0], 0x4aa0e8); g.add(grain, cyl(.022, 0, .05, 8), [0, .195, .145], [PI / 2, 0, 0], 0xf6a82c);
    for (const s of [-1, 1]) { g.add(grain, sphere(.014, 6, 5), [s * .04, .215, .11], [0, 0, 0], 0x16161c); g.add(grain, sphere(.06, 8, 6), [s * .075, .11, -.02], [.25, 0, 0], 0x2a6ab0, [.3, .75, 1.3]); g.pole(grain, [s * .03, .04, 0], [s * .03, 0, .01], .006, .006, 0x8a5a30, 4); }
    g.box(grain, .07, .016, .14, [0, .13, -.16], [.45, 0, 0], 0x2a6ab0, .006); g.finish(false); }

  const loose = new THREE.Group(); { const s = skinPoint(2.28, -.18, .1, false); loose.position.set(...s); b.group.add(loose); loose.position.set(...toWorld3(s[0], s[1], s[2])); loose.position.y -= Y; loose.rotation.order = 'YXZ'; loose.rotation.y = TURN; const g = new Batch(loose, 'cable'); g.rope(grain, [0, 0, 0], [.14, -.72, .05], -.05, .018, 0xc0412f, 14); g.add(metal, cyl(.04, .03, .11, 8), [.14, -.76, .05], [0, 0, .2], 0xe0ab32); g.finish(false); }

  { const [x, z] = toW(-.2, 0); shades.push([x, z, 3.7, 1.75, TURN, .6]); const [sx, sz] = toW(3.6, 0); shades.push([sx, sz, 1.4, 1.0, TURN, .35]); }
  { const P: number[] = [], D: number[] = [];
    for (const [x, z, rx, rz, t, a] of shades) { const c = Math.cos(t), s = Math.sin(t), y = ground(x, z) + .008 + (P.length % 7) * .0004; const q = (u: number, v: number) => { P.push(x + u * rx * c + v * rz * s, y, z - u * rx * s + v * rz * c); D.push(u, v, a); }; q(-1, -1); q(-1, 1); q(1, 1); q(-1, -1); q(1, 1); q(1, -1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aD', new THREE.Float32BufferAttribute(D, 3));
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, vertexShader: `attribute vec3 aD; varying vec3 vD; void main(){ vD = aD; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1. ); }`, fragmentShader: `varying vec3 vD; void main(){ float a = vD.z * ( 1. - smoothstep( .15, 1., length( vD.xy ) ) ); gl_FragColor = vec4( .03, .035, .02, a ); }` });
    const o = new THREE.Mesh(g, m); o.position.y = Y; o.name = 'shade'; ctx.scene.add(o); extra.push(o); }

  const BEAMS: [V3, V3, number, number][] = [
    [[149.4, 8.6, 135.5], [142.8, 0, 143], 1.9, 1], [[150.2, 9.0, 134], [146.2, 0, 143.6], .65, .9], [[150.6, 8.0, 134.5], [149.0, 0, 140.5], 1.0, .6],
    [[151.5, 9, 134], [156.2, 0, 139.5], 1.3, .7], [[154.6, 9.6, 131], [159.6, 0, 141.2], 1.0, .85], [[157.5, 9.4, 133], [163, 0, 145], 1.6, .6],
    [[143, 10, 126], [136, 0, 134], 2.0, .8], [[146, 11, 147], [141.5, 0, 151], 1.0, .55], [[160, 11, 150], [157.5, 0, 156], 1.2, .55], [[151.5, 10, 124], [147, 0, 130], 1.8, .7],
  ];
  const additive = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false } as const;
  { const A: number[] = [], B: number[] = [], Qd: number[] = [], P: number[] = [];
    BEAMS.forEach(([a, c, w, k], i) => { for (const [u, v] of [[-1, 0], [1, 0], [1, 1], [-1, 0], [1, 1], [-1, 1]]) { P.push(0, 0, 0); A.push(a[0], a[1] + Y, a[2]); B.push(c[0], c[1] + Y, c[2]); Qd.push(u, v, w, k + i * 10); } });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aA', new THREE.Float32BufferAttribute(A, 3)); g.setAttribute('aB', new THREE.Float32BufferAttribute(B, 3)); g.setAttribute('aQ', new THREE.Float32BufferAttribute(Qd, 4));
    const m = new THREE.ShaderMaterial({ ...additive, uniforms: { uTime: ctx.uTime }, vertexShader: `attribute vec3 aA, aB; attribute vec4 aQ; varying vec2 vQ; varying float vK, vN;
        void main(){ vec3 axis = aB - aA; vec3 p = aA + axis * aQ.y; vec3 eye = p - cameraPosition; vec3 side = normalize( cross( axis, eye ) );
          float w = aQ.z * mix( .45, 1.15, aQ.y ); p += side * aQ.x * w; vQ = aQ.xy; vN = floor( aQ.w / 10. ); float k = aQ.w - vN * 10.;
          float along = abs( dot( normalize( eye ), normalize( axis ) ) ); float d = length( eye );
          vK = k * ( 1. - smoothstep( .72, .96, along ) ) * smoothstep( 1.5, 7., d ) * ( 1. - smoothstep( 55., 90., d ) );
          gl_Position = projectionMatrix * viewMatrix * vec4( p, 1. ); }`,
      fragmentShader: `uniform float uTime; varying vec2 vQ; varying float vK, vN;
        void main(){ float x = vQ.x; float soft = pow( max( 0., 1. - x * x ), 2.2 );
          float rays = .72 + .28 * sin( x * 9. + vN * 3.1 + sin( x * 4. + uTime * .21 + vN ) * 1.6 );
          float ends = smoothstep( 0., .22, vQ.y ) * ( 1. - smoothstep( .62, 1., vQ.y ) );
          float breathe = .86 + .14 * sin( uTime * .45 + vN * 1.7 );
          gl_FragColor = vec4( vec3( 1., .9, .7 ) * soft * rays * ends * breathe * vK * .62, 1. ); }` });
    const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 8; o.name = 'beams'; ctx.scene.add(o); extra.push(o); }
  { const P: number[] = [], Sd: number[] = [], N = ctx.quality ? 520 : 300;
    for (let i = 0; i < N; i++) { const [a, c, w] = BEAMS[i % BEAMS.length], t = .3 + rnd() * .68, inBeam = i % 4 !== 0; const q = inBeam ? v3(...a).lerp(v3(...c), t).add(v3((rnd() - .5) * w * 1.4, (rnd() - .5) * w, (rnd() - .5) * w * 1.4)) : v3(142 + rnd() * 19, .3 + rnd() * 3.6, 133 + rnd() * 18); P.push(q.x, Math.max(.2, q.y) + Y, q.z); Sd.push(rnd() * 100); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aS', new THREE.Float32BufferAttribute(Sd, 1));
    const m = new THREE.ShaderMaterial({ ...additive, uniforms: { uTime: ctx.uTime }, vertexShader: `attribute float aS; uniform float uTime; varying float vA;
        void main(){ float t = uTime * .12 + aS; vec3 p = position + vec3( sin( t * 1.3 ) * .5 + sin( t * 3.1 ) * .12, sin( t * .9 + aS ) * .35, cos( t * 1.1 ) * .5 );
          vec4 mv = viewMatrix * vec4( p, 1. ); gl_Position = projectionMatrix * mv; float d = -mv.z; gl_PointSize = clamp( ( 14. + mod( aS, 9. ) ) / d, 1., 6. );
          vA = ( .45 + .55 * sin( uTime * ( .8 + mod( aS, 1. ) ) + aS * 7. ) ) * smoothstep( 1., 3., d ) * ( 1. - smoothstep( 22., 38., d ) ); }`,
      fragmentShader: `varying float vA; void main(){ float r = length( gl_PointCoord - .5 ) * 2.; gl_FragColor = vec4( vec3( 1., .9, .66 ) * max( 0., 1. - r * r ) * max( 0., vA ) * .75, 1. ); }` });
    const o = new THREE.Points(g, m); o.frustumCulled = false; o.renderOrder = 9; o.name = 'dust'; ctx.scene.add(o); extra.push(o); }
  const glowM = new THREE.ShaderMaterial({ ...additive, uniforms: { uK: { value: 1 } },
    vertexShader: `varying vec2 vU; void main(){ vU = uv * 2. - 1.; vec4 mv = modelViewMatrix * vec4( 0., 0., 0., 1. ); mv.xy += position.xy; mv.z += .14; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform float uK; varying vec2 vU; void main(){ float a = pow( max( 0., 1. - length( vU ) ), 2. ); gl_FragColor = vec4( vec3( 1., .28, .14 ) * a * uK, 1. ); }` });
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(.42, .42), glowM);
  { const c = Math.cos(RT), s = Math.sin(RT), lx = .16, lz = -.02; glow.position.set(RX + lx * c + lz * s, Y + .87, RZ - lx * s + lz * c); } glow.name = 'glow'; glow.renderOrder = 10; ctx.scene.add(glow); extra.push(glow);

  p.group.position.y = 0; finishInto(p, b); b.finish();

  const box = (lx: number, lz: number, w: number, d: number, y1 = 999) => { const [x, z] = toW(lx, lz); ctx.solid.box(x, z, w, d, TURN, -99, Y + y1); };
  box(.35, 1.2, 4.3, .24, 2.6); box(.35, -1.2, 4.3, .24, 2.6); box(-2.65, 0, 1.9, 1.9, 2.6); box(-1.72, 0, .18, 2.4, 2.6);
  { const [x, z] = toW(.35, 0); ctx.solid.box(x, z, 4.3, 2.2, TURN, Y + 2.25, Y + 2.6); }
  box(-1.05, -.7, .55, .52); box(-1.05, .7, .55, .52); box(-.15, -.7, .55, .52); box(-.2, .72, .55, .52); box(1.42, -.66, .55, .55); box(.6, .8, .45, .35); box(1.9, .78, .4, .3);
  { const [x, z] = toW(.4, 0); ctx.solid.floor(x, z, 4.3, 2.3, TURN, Y + .42); }
  { const [x, z] = toW((ST.x0 + ST.x1) / 2, 0); ctx.solid.floor(x, z, ST.w + .1, ST.x1 - ST.x0, TURN + PI / 2, Y + ST.y0, Y + ST.y1); }

  return {
    near: [b.group, ...extra],
    update(t: number) {
      cage.rotation.z = Math.sin(t * 1.15) * .045; cage.rotation.x = Math.sin(t * .83 + 1) * .03; cage.rotation.y = .12 + Math.sin(t * .37) * .22;
      for (const h of hens) {
        const fit = Math.max(0, Math.sin(t * .9 + h.ph * 2.2) - .55) * 2.2;
        for (let i = 0; i < 2; i++) h.wings[i].rotation.z = (i ? 1 : -1) * (.12 + fit * (.7 + .6 * Math.sin(t * 22 + h.ph)));
        h.g.rotation.z = Math.sin(t * 2.1 + h.ph) * .06 + fit * Math.sin(t * 17) * .08;
        h.head.rotation.y = Math.sin(t * .7 + h.ph) * .5 + (Math.sin(t * 3 + h.ph) > .92 ? .2 : 0); h.head.rotation.x = Math.sin(t * 1.9 + h.ph) * .12;
      }
      const hop = (t % 4.2) / 4.2, up = hop < .08 ? Math.sin(hop / .08 * PI) : 0;
      bird.position.y = Y + 2.41 + up * .09; bird.rotation.y = -.8 + Math.floor(t / 4.2) % 3 * .7; bird.rotation.x = Math.sin(t * 5) > .9 ? .25 : 0;
      loose.rotation.x = Math.sin(t * 1.4) * .14; loose.rotation.z = Math.sin(t * .9 + 2) * .1;
      const on = Math.sin(t * 3.4) > -.2 ? 1 : .15; glowM.uniforms.uK.value = on * .8;
    },
  };
}
