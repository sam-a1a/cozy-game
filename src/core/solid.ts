export type FloorFn = (x: number, z: number) => number | null;
interface Bounds { x0: number; z0: number; x1: number; z1: number }
type Near = { circles: Solid['circles']; boxes: Solid['boxes'] };
const NOTHING: Near = { circles: [], boxes: [] };
export class Solid {
  circles: { x: number; z: number; r: number; y0: number; y1: number }[] = []; boxes: { x: number; z: number; w: number; d: number; c: number; s: number; y0: number; y1: number }[] = []; floors: (Bounds & { fn: FloorFn; only: boolean })[] = [];
  private grid = new Map<number, Near>(); private sorted = -1;
  near(x: number, z: number) {
    if (this.sorted !== this.circles.length + this.boxes.length) {
      this.sorted = this.circles.length + this.boxes.length; this.grid.clear();
      const into = (x: number, z: number, r: number, add: (n: Near) => void) => { for (let i = Math.floor((x - r) / 8); i <= Math.floor((x + r) / 8); i++) for (let j = Math.floor((z - r) / 8); j <= Math.floor((z + r) / 8); j++) { const k = i * 4096 + j; let n = this.grid.get(k); if (!n) this.grid.set(k, n = { circles: [], boxes: [] }); add(n); } };
      for (const c of this.circles) into(c.x, c.z, c.r + 1, n => n.circles.push(c));
      for (const b of this.boxes) into(b.x, b.z, Math.hypot(b.w, b.d) / 2 + 1, n => n.boxes.push(b));
    }
    return this.grid.get(Math.floor(x / 8) * 4096 + Math.floor(z / 8)) ?? NOTHING;
  }
  circle(x: number, z: number, r: number, y0 = -99, y1 = 999) { this.circles.push({ x, z, r, y0, y1 }); }
  box(x: number, z: number, w: number, d: number, r = 0, y0 = -99, y1 = 999) { this.boxes.push({ x, z, w, d, c: Math.cos(r), s: Math.sin(r), y0, y1 }); }
  floor(x: number, z: number, w: number, d: number, r: number, y: number, yB = y) { const c = Math.cos(r), s = Math.sin(r), R = Math.hypot(w, d) / 2; this.floorFn({ x0: x - R, z0: z - R, x1: x + R, z1: z + R }, (px, pz) => { const dx = px - x, dz = pz - z, u = dx * c - dz * s, v = dx * s + dz * c; return Math.abs(u) <= w / 2 && Math.abs(v) <= d / 2 ? y + (yB - y) * (v / d + .5) : null; }); }
  floorFn(b: Bounds, fn: FloorFn, only = false) { this.floors.push({ ...b, fn, only }); }
  stand(x: number, z: number, y: number, ground: (x: number, z: number) => number) { let best = -1e9, g = true; for (const f of this.floors) if (x >= f.x0 && x <= f.x1 && z >= f.z0 && z <= f.z1) { const h = f.fn(x, z); if (h !== null) { if (f.only && Math.abs(y - h) < 30) g = false; if (h <= y + .55 && h > best) best = h; } } return g ? Math.max(best, ground(x, z)) : best > -1e8 ? best : y; }
  base(x: number, z: number, y: number, ground: (x: number, z: number) => number) { for (const f of this.floors) if (f.only && x >= f.x0 && x <= f.x1 && z >= f.z0 && z <= f.z1) { const h = f.fn(x, z); if (h !== null && Math.abs(y - h) < 30) return h; } return ground(x, z); }
  push(p: { x: number; z: number }, y: number, r = .28) {
    const n = this.near(p.x, p.z);
    for (let k = 0; k < 2; k++) {
      for (const c of n.circles) { if (y > c.y1 || y + 1.2 < c.y0) continue; const dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz), q = c.r + r; if (d < q && d > 1e-5) { p.x = c.x + dx / d * q; p.z = c.z + dz / d * q; } }
      for (const b of n.boxes) { if (y > b.y1 || y + 1.2 < b.y0) continue; const dx = p.x - b.x, dz = p.z - b.z, u = dx * b.c - dz * b.s, v = dx * b.s + dz * b.c, hu = b.w / 2 + r, hv = b.d / 2 + r; if (Math.abs(u) < hu && Math.abs(v) < hv) { const a = hu - Math.abs(u), e = hv - Math.abs(v); let nu = u, nv = v; if (a < e) nu = Math.sign(u || 1) * hu; else nv = Math.sign(v || 1) * hv; p.x = b.x + nu * b.c + nv * b.s; p.z = b.z - nu * b.s + nv * b.c; } }
    }
  }
}
