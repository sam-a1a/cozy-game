import * as THREE from 'three';
import type { Ctx } from './ctx';

const CELL = .2, TILE = 40;
export function standOnStreets(ctx: Ctx, from: THREE.Object3D[] = ctx.scene.children, which = /^(road|square-ground|stone arch)/) {
  const tiles = new Map<number, Float32Array>(), key = (i: number, j: number) => (i + 2048) * 4096 + j + 2048, box = { x0: 1e9, z0: 1e9, x1: -1e9, z1: -1e9 }, v = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()], h = [0, 0, 0]; let n = 0;
  const put = (i: number, j: number, up: number) => { const a = Math.floor(i / TILE), b = Math.floor(j / TILE), k = key(a, b); let t = tiles.get(k); if (!t) { tiles.set(k, t = new Float32Array(TILE * TILE)); box.x0 = Math.min(box.x0, a * TILE * CELL); box.x1 = Math.max(box.x1, (a + 1) * TILE * CELL); box.z0 = Math.min(box.z0, b * TILE * CELL); box.z1 = Math.max(box.z1, (b + 1) * TILE * CELL); } const q = (i - a * TILE) * TILE + j - b * TILE; if (up > t[q]) { t[q] = up; n++; } };
  for (const o of from) o.updateMatrixWorld();
  for (const top of from) top.traverse(o => {
    const m = o as THREE.Mesh; if (!m.isMesh || (m as any).isInstancedMesh || (m as any).isSkinnedMesh || !which.test(m.name || m.parent?.name || '')) return;
    const mat = m.material as THREE.Material, p = m.geometry.attributes.position, ix = m.geometry.index; if (!p || Array.isArray(mat) || (mat.transparent && !mat.polygonOffset)) return;
    for (let f = 0, c = ix ? ix.count : p.count; f + 2 < c; f += 3) {
      for (let k = 0; k < 3; k++) v[k].fromBufferAttribute(p, ix ? ix.getX(f + k) : f + k).applyMatrix4(m.matrixWorld);
      const [a, b, d] = v, ux = b.x - a.x, uz = b.z - a.z, wx = d.x - a.x, wz = d.z - a.z, area = wx * uz - wz * ux; if (Math.abs(area) < 1e-5) continue;
      const uy = b.y - a.y, wy = d.y - a.y, nx = uy * wz - uz * wy, nz = ux * wy - uy * wx; if (Math.hypot(nx, nz) > Math.abs(area) * .5) continue;
      let far = false; for (let k = 0; k < 3; k++) { h[k] = v[k].y - ctx.height(v[k].x, v[k].z); if (h[k] < -.03 || h[k] > .3) far = true; } if (far) continue;
      const i0 = Math.ceil(Math.min(a.x, b.x, d.x) / CELL - .5), i1 = Math.floor(Math.max(a.x, b.x, d.x) / CELL - .5), j0 = Math.ceil(Math.min(a.z, b.z, d.z) / CELL - .5), j1 = Math.floor(Math.max(a.z, b.z, d.z) / CELL - .5);
      for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const x = (i + .5) * CELL, z = (j + .5) * CELL, dx = x - a.x, dz = z - a.z, s = (wx * dz - wz * dx) / area, t = (uz * dx - ux * dz) / area; if (s < -.001 || t < -.001 || s + t > 1.001) continue; const up = a.y + s * uy + t * wy - ctx.height(x, z); if (up > .004 && up < .3) put(i, j, up); }
    }
  });
  if (n) ctx.solid.floorFn(box, (x, z) => { const i = Math.floor(x / CELL), j = Math.floor(z / CELL), a = Math.floor(i / TILE), b = Math.floor(j / TILE), t = tiles.get(key(a, b)); if (!t) return null; const up = t[(i - a * TILE) * TILE + j - b * TILE]; return up ? ctx.height(x, z) + up : null; });
  return { cells: n, tiles: tiles.size, box };
}
