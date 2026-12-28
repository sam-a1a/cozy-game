import { LAKE, PATHS, PLACES, ROADS, ROAD_W, SWAMP, WALK_W } from './map';
export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const smooth = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export function random(seed: number) { let s = (seed * 2654435761) >>> 0 || 1; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const H = (x: number, z: number) => { let n = Math.imul(x, 374761393) + Math.imul(z, 668265263); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967295; };
export function noise(x: number, z: number) { const i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return mix(mix(H(i, j), H(i + 1, j), a), mix(H(i, j + 1), H(i + 1, j + 1), a), b); }
export function fbm(x: number, z: number, n = 4) { let s = 0, k = .5, w = 0; for (let i = 0; i < n; i++) { s += noise(x, z) * k; w += k; k *= .5; x = x * 2.03 + 17.1; z = z * 2.03 - 9.7; } return s / w; }

export function toLine(L: number[][], x: number, z: number) { let best = 1e9, bi = 0, bt = 0; for (let i = 0; i + 1 < L.length; i++) { const ax = L[i][0], az = L[i][1], dx = L[i + 1][0] - ax, dz = L[i + 1][1] - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)), d = Math.hypot(x - ax - dx * t, z - az - dz * t); if (d < best) { best = d; bi = i; bt = t; } } return { d: best, i: bi, t: bt }; }
export function roadAt(x: number, z: number) { let d = 1e9, y = 0; for (const R of ROADS) { const q = toLine(R, x, z); if (q.d < d) { d = q.d; const e = q.t * q.t * (3 - 2 * q.t); y = mix(R[q.i][2], R[q.i + 1][2], e); } } return { d, y }; }
export function pathAt(x: number, z: number) { let d = 1e9; for (const P of PATHS) d = Math.min(d, toLine(P, x, z).d); return d; }

const hill = (x: number, z: number, cx: number, cz: number, r: number, h: number) => { const d = Math.hypot(x - cx, z - cz) / r; return d < 1 ? h * (1 - d * d) * (1 - d * d) : 0; };
export function height(x: number, z: number) {
  let h = 5 + (fbm(x * .012 + 3, z * .012 + 8) - .5) * 13 + (fbm(x * .05, z * .05, 3) - .5) * 1.6;
  const far = Math.hypot(x * .98, z); h += smooth(215, 340, far) * 46 * (.65 + .7 * fbm(x * .015, z * .015, 3));
  h += hill(x, z, -206, 14, 92, 25) + hill(x, z, -188, 78, 70, 8) + hill(x, z, 250, 100, 96, 23) + hill(x, z, 215, 34, 60, 8) + hill(x, z, 20, -92, 60, 9);
  h = mix(h, 50 + 10 * fbm(x * .03, z * .03, 3), smooth(-206, -226, z) * smooth(8, 40, x) * smooth(312, 280, x));
  h = mix(h, 40 + 8 * fbm(x * .03, z * .03, 3), smooth(-128, -158, z) * smooth(-128, -160, x) * smooth(-330, -300, x));
  for (const s of Object.values(PLACES)) if (s.pad) h = mix(h, s.y, 1 - smooth(s.pad, s.pad + s.soft, Math.hypot(x - s.x, z - s.z)));
  { const q = Math.hypot((x - LAKE.x) / LAKE.rx, (z - LAKE.z) / LAKE.rz) + (noise(x * .05, z * .05) - .5) * .16; h = mix(h, Math.min(h, LAKE.y + 1.1), 1 - smooth(1.0, 1.32, q)); h = mix(h, LAKE.y - 5.5, 1 - smooth(.62, 1.02, q)); }
  { const q = Math.hypot(x - SWAMP.x, z - SWAMP.z) / SWAMP.r + (noise(x * .07 + 5, z * .07) - .5) * .3; h = mix(h, SWAMP.y + .9, 1 - smooth(1.0, 1.5, q)); h = mix(h, SWAMP.y - 1.6 + 2.1 * smooth(.62, .74, noise(x * .085, z * .085 + 40)), 1 - smooth(.78, 1.04, q)); }
  const r = roadAt(x, z), w = ROAD_W / 2 + WALK_W; h = mix(h, r.y, 1 - smooth(w + .6, w + 9, r.d)); return h;
}
