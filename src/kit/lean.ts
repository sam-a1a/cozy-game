import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { MeshoptSimplifier as S } from 'three/examples/jsm/libs/meshopt_simplifier.module.js';
import type { Ctx, Place } from '../core/ctx';

interface Unit { mine: THREE.Mesh[]; box: THREE.Box3; near: THREE.Object3D | null; far: { id: number; narrow: boolean }[] | null; cast: { b: THREE.BatchedMesh; id: number }[]; isFar: boolean }
interface Small { o: THREE.Object3D; r: number; c: THREE.Vector3; k: number; off: boolean; spread: number }
interface Still { o: THREE.Mesh; box: THREE.Box3; high: number; ranges: [number, number, number] | null; cast: boolean }
const LEAST = .085, BIG = .22;
const PLAIN = THREE.Material.prototype.onBeforeCompile, DRAW = THREE.Object3D.prototype.onBeforeRender, CAST = THREE.Object3D.prototype.onBeforeShadow;

export const ready = S.ready;
function fewer(o: THREE.Mesh, off: number) {
  const g = o.geometry as THREE.BufferGeometry, tris = (g.index ? g.index.count : g.attributes.position?.count ?? 0) / 3;
  if (tris < 1000 || g.groups.length || g.drawRange.start !== 0 || g.drawRange.count !== Infinity || Object.keys(g.morphAttributes).length) return;
  const m = o.material as any; if (Array.isArray(m) || m.isShaderMaterial || m.onBeforeCompile !== PLAIN || m.transparent) return;
  for (const k in g.attributes) if (!['position', 'normal', 'uv', 'color'].includes(k) || (g.attributes[k] as any).isInterleavedBufferAttribute) return;
  const w = mergeVertices(g, 1e-4), p = w.attributes.position, n = w.attributes.normal, uv = w.attributes.uv, col = w.attributes.color, pos = new Float32Array(p.count * 3), extra = new Float32Array(p.count * 8);
  for (let i = 0; i < p.count; i++) { pos.set([p.getX(i), p.getY(i), p.getZ(i)], i * 3); extra.set([n ? n.getX(i) : 0, n ? n.getY(i) : 0, n ? n.getZ(i) : 0, uv ? uv.getX(i) : 0, uv ? uv.getY(i) : 0, col ? col.getX(i) : 0, col ? col.getY(i) : 0, col ? col.getZ(i) : 0], i * 8); }
  const [left] = S.simplifyWithAttributes(new Uint32Array(w.index!.array), pos, 3, extra, 8, [.3, .3, .3, .3, .3, .5, .5, .5], null, 0, off / (o.matrixWorld.getMaxScaleOnAxis() || 1), ['ErrorAbsolute', 'LockBorder']);
  if (left.length > tris * 3 * .9) return;
  w.setIndex(new THREE.BufferAttribute(left, 1)); w.boundingSphere = g.boundingSphere; w.userData = g.userData; o.geometry = w;
}

export function figureFewer(root: THREE.Object3D, off: number) {
  root.traverse(node => {
    const o = node as THREE.SkinnedMesh, g = o.geometry as THREE.BufferGeometry | undefined;
    if (!o.isSkinnedMesh || !g?.index || g.groups.length || g.index.count < 30000 || Object.keys(g.morphAttributes).length) return;
    const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv, pos = new Float32Array(p.count * 3), extra = new Float32Array(p.count * 5);
    for (let i = 0; i < p.count; i++) { pos.set([p.getX(i), p.getY(i), p.getZ(i)], i * 3); extra.set([n.getX(i), n.getY(i), n.getZ(i), uv ? uv.getX(i) : 0, uv ? uv.getY(i) : 0], i * 5); }
    const eye = g.attributes.eye, all = g.index.array, whole: number[] = [], rest: number[] = []; for (let i = 0; i < all.length; i += 3) (eye && eye.getX(all[i]) > .5 ? whole : rest).push(all[i], all[i + 1], all[i + 2]);
    const [less] = S.simplifyWithAttributes(new Uint32Array(rest), pos, 3, extra, 5, [.5, .5, .5, 1, 1], null, 0, off / (o.getWorldScale(new THREE.Vector3()).x || 1), ['ErrorAbsolute', 'LockBorder']);
    const left = new Uint32Array(less.length + whole.length); left.set(less); left.set(whole, less.length); g.setIndex(new THREE.BufferAttribute(p.count > 65535 ? left : new Uint16Array(left), 1));
  });
}

function rough(g: THREE.BufferGeometry, off: number) {
  const w = mergeVertices(g, .002), p = w.attributes.position.array as Float32Array, n = w.attributes.normal, col = w.attributes.color, extra = new Float32Array(n.count * 6);
  for (let i = 0; i < n.count; i++) extra.set([n.getX(i), n.getY(i), n.getZ(i), col.getX(i), col.getY(i), col.getZ(i)], i * 6);
  const [left] = S.simplifyWithAttributes(new Uint32Array(w.index!.array), p, 3, extra, 6, [.15, .15, .15, .25, .25, .25], null, 0, off, ['ErrorAbsolute', 'Prune']);
  w.setIndex(new THREE.BufferAttribute(left, 1)); g.dispose(); return w.toNonIndexed();
}

function wide(g: THREE.BufferGeometry, m: THREE.Matrix4) {
  const p = g.attributes.position, idx = g.index, n = (idx ? idx.count : p.count) / 3, out = new Float32Array(n), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), u = new THREE.Vector3(), v = new THREE.Vector3(), w = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    const i0 = idx ? idx.getX(i * 3) : i * 3, i1 = idx ? idx.getX(i * 3 + 1) : i * 3 + 1, i2 = idx ? idx.getX(i * 3 + 2) : i * 3 + 2;
    a.fromBufferAttribute(p, i0).applyMatrix4(m); b.fromBufferAttribute(p, i1).applyMatrix4(m); c.fromBufferAttribute(p, i2).applyMatrix4(m);
    u.subVectors(b, a); v.subVectors(c, a); w.subVectors(c, b); const L = Math.max(u.lengthSq(), v.lengthSq(), w.lengthSq());
    out[i] = L > 0 ? Math.sqrt(u.cross(v).lengthSq() / L) : 0;
  }
  return out;
}
function wideFirst(o: THREE.Mesh) {
  const g = o.geometry as THREE.BufferGeometry;
  if (o.onBeforeShadow !== CAST || g.userData.ranges !== undefined || g.groups.length || g.drawRange.start !== 0 || g.drawRange.count !== Infinity) return null;
  const total = g.index ? g.index.count : g.attributes.position.count; if (total < 900) return null;
  for (const k in g.attributes) if ((g.attributes[k] as any).isInterleavedBufferAttribute) return null;
  const size = wide(g, o.matrixWorld), n = size.length, order = new Uint32Array(n), ends: number[] = []; let a = 0, low = Infinity;
  for (const least of [.1, .045, .032, -1]) { for (let i = 0; i < n; i++) if (size[i] > least && size[i] <= low) order[a++] = i; ends.push(a * 3); low = least; }
  if (ends[2] > total * .85) return null;
  const move = (attr: THREE.BufferAttribute, size: number) => { const src = attr.array.slice() as any, dst = attr.array as any; for (let i = 0; i < n; i++) dst.set(src.subarray(order[i] * size, order[i] * size + size), i * size); };
  if (g.index) move(g.index, 3); else for (const k in g.attributes) { const t = g.attributes[k] as THREE.BufferAttribute; move(t, t.itemSize * 3); }
  const shadow = ends[1]; g.userData.ranges = [ends[0], shadow, ends[2]]; g.userData.show = Infinity; o.onBeforeShadow = () => g.setDrawRange(0, shadow); o.onAfterShadow = () => g.setDrawRange(0, g.userData.show);
  return g.userData.ranges as [number, number, number];
}

export function figureShadow(root: THREE.Object3D, cell = .045) {
  root.traverse(node => {
    const o = node as THREE.SkinnedMesh, g = o.geometry as THREE.BufferGeometry | undefined; if (!o.isMesh || !g?.index || !o.castShadow || g.groups.length || g.userData.proxy || g.index.count < 3000) return;
    const p = g.attributes.position, J = g.attributes.skinIndex, W = g.attributes.skinWeight, unit = cell / (o.getWorldScale(new THREE.Vector3()).x || 1), first = new Map<string, number>(), to = new Uint32Array(p.count);
    for (let i = 0; i < p.count; i++) { let bone = 0; if (J && W) { let best = -1; for (let k = 0; k < 4; k++) if (W.getComponent(i, k) > best) { best = W.getComponent(i, k); bone = J.getComponent(i, k); } } const key = Math.round(p.getX(i) / unit) + ',' + Math.round(p.getY(i) / unit) + ',' + Math.round(p.getZ(i) / unit) + ',' + bone; let j = first.get(key); if (j === undefined) first.set(key, j = i); to[i] = j; }
    const src = g.index.array, all = Array.from(src), seen = new Set<string>(); for (let i = 0; i < src.length; i += 3) { const a = to[src[i]], b = to[src[i + 1]], c = to[src[i + 2]]; if (a === b || b === c || a === c) continue; const key = [a, b, c].sort((x, y) => x - y).join(); if (seen.has(key)) continue; seen.add(key); all.push(a, b, c); }
    const full = src.length, extra = all.length - full; if (extra > full * .7) return;
    g.setIndex(new THREE.BufferAttribute(p.count > 65535 ? new Uint32Array(all) : new Uint16Array(all), 1)); g.setDrawRange(0, full); g.userData.proxy = true;
    o.onBeforeShadow = () => g.setDrawRange(full, extra); o.onAfterShadow = () => g.setDrawRange(0, full);
  });
}

const small = new Map<THREE.Texture, { px: Float32Array; avg: number[] } | null>(), lin = (v: number) => v <= .04045 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4);
function colours(t: THREE.Texture) {
  let r = small.get(t); if (r !== undefined) return r;
  try {
    const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d', { willReadFrequently: true })!; g.drawImage(t.image as CanvasImageSource, 0, 0, 64, 64);
    const d = g.getImageData(0, 0, 64, 64).data, px = new Float32Array(64 * 64 * 3), avg = [0, 0, 0], srgb = t.colorSpace === THREE.SRGBColorSpace;
    for (let i = 0; i < 4096; i++) for (let k = 0; k < 3; k++) { const v = d[i * 4 + k] / 255; px[i * 3 + k] = srgb ? lin(v) : v; avg[k] += px[i * 3 + k] / 4096; }
    r = { px, avg };
  } catch { r = null; }
  small.set(t, r); return r;
}

let farM: THREE.MeshLambertMaterial | null = null;
function farMat() {
  if (farM) return farM; const m = farM = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aGlow; varying vec3 vGlow;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = aGlow;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vGlow;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vGlow;'); };
  m.customProgramCacheKey = () => 'far'; return m;
}
const area = (o: THREE.Mesh) => { o.geometry.computeBoundingBox(); const s = o.geometry.boundingBox!.getSize(new THREE.Vector3()); return s.x * s.z + s.x * s.y + s.y * s.z; };

export function makeLean(ctx: Ctx) {
  const q = ctx.quality, MID = q ? 70 : 32, full = new URLSearchParams(location.search).has('full'), LOD = full ? 1e9 : q ? 120 : 46, PIXEL = q ? .001 : .0014, scene = ctx.scene;
  const units: Unit[] = [], smalls: Small[] = [], stills: Still[] = [], taken = new WeakSet<THREE.Object3D>(), busy: Unit[] = [];
  let clock = 0, texClock = 0;

  const plain = (o: THREE.Mesh) => {
    const m = o.material as any;
    if (Array.isArray(m) || (o as any).isInstancedMesh || (o as any).isSkinnedMesh || o.renderOrder !== 0 || o.onBeforeRender !== DRAW) return false;
    if (!(m.isMeshLambertMaterial || m.isMeshStandardMaterial) || m.onBeforeCompile !== PLAIN || m.transparent || m.alphaTest > 0 || m.polygonOffset || !m.visible || !m.depthWrite) return false;
    if (Object.keys(o.geometry.morphAttributes).length || !o.geometry.attributes.position) return false;
    if (m.map && (!colours(m.map) || m.map.isDataTexture)) return false;
    return !(m.isMeshStandardMaterial && m.metalness > .3 && area(o) > 150);
  };

  const batchOf = (name: string, m: THREE.Material) => {
    const batch = new THREE.BatchedMesh(64, 3000, 0, m); batch.name = name; batch.matrixAutoUpdate = false; batch.frustumCulled = false; batch.sortObjects = false; scene.add(batch);
    let used = 0, room = 3000, count = 0, slots = 64;
    return { batch, give(g: THREE.BufferGeometry) {
      const n = g.attributes.position.count; if (used + n > room) batch.setGeometrySize(room = Math.round((used + n) * 1.4), 0); if (count + 1 > slots) batch.setInstanceCount(slots *= 2);
      used += n; count++; const id = batch.addInstance(batch.addGeometry(g)); batch.setVisibleAt(id, false); g.dispose(); return id;
    } };
  };
  const copies = batchOf('far copies', farMat()), batch = copies.batch;
  const shades = [THREE.FrontSide, THREE.DoubleSide].map(side => { const s = batchOf('place shadows', new THREE.MeshBasicMaterial({ side })); s.batch.userData.shadowOnly = true; s.batch.castShadow = true; return s; });
  const square = <T>(map: Map<string, T>, x: number, z: number, size: number, make: () => T) => { const k = Math.floor(x / size) + ',' + Math.floor(z / size); let v = map.get(k); if (!v) map.set(k, v = make()); return v; };
  function build(u: Unit) {
    const v = new THREE.Vector3(), nm = new THREE.Matrix3(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), up = new THREE.Vector3();
    const groups = [new Map<string, { P: number[]; N: number[]; C: number[]; G: number[] }>(), new Map<string, { P: number[]; N: number[]; C: number[]; G: number[] }>()], shade = [new Map<string, number[]>(), new Map<string, number[]>()], casters: THREE.Mesh[] = [];
    for (const o of u.mine) {
      const m = o.material as any, g = o.geometry as THREE.BufferGeometry, p = g.attributes.position, no = g.attributes.normal, uv = g.attributes.uv, col = m.vertexColors ? g.attributes.color : null, idx = g.index;
      const size = wide(g, o.matrixWorld), tex = m.map ? colours(m.map)! : null, atlas = m.map && m.map.wrapS !== THREE.RepeatWrapping, e = m.emissive, ei = m.emissiveIntensity ?? 1, glow = e ? [e.r * ei, e.g * ei, e.b * ei] : [0, 0, 0];
      const cast = o.userData.casts ? shade[m.side === THREE.FrontSide ? 0 : 1] : null; if (cast) casters.push(o);
      nm.getNormalMatrix(o.matrixWorld);
      for (let i = 0; i < size.length; i++) {
        const at = [0, 1, 2].map(k => idx ? idx.getX(i * 3 + k) : i * 3 + k);
        a.fromBufferAttribute(p, at[0]).applyMatrix4(o.matrixWorld); b.fromBufferAttribute(p, at[1]).applyMatrix4(o.matrixWorld); c.fromBufferAttribute(p, at[2]).applyMatrix4(o.matrixWorld);
        if (cast && size[i] > .05 && !(up.subVectors(c, b).cross(v.subVectors(a, b)).normalize().y > .9 && Math.max(a.y, b.y, c.y) < ctx.height(a.x, a.z) + .3)) square(cast, a.x, a.z, 16, () => [] as number[]).push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
        if (size[i] <= LEAST) continue;
        const { P, N, C, G } = square(groups[size[i] > BIG ? 0 : 1], a.x, a.z, 48, () => ({ P: [] as number[], N: [] as number[], C: [] as number[], G: [] as number[] }));
        let t = [1, 1, 1];
        if (tex && atlas && uv) { const x = (uv.getX(at[0]) + uv.getX(at[1]) + uv.getX(at[2])) / 3, y = (uv.getY(at[0]) + uv.getY(at[1]) + uv.getY(at[2])) / 3, px = Math.min(63, Math.max(0, x * 64 | 0)), py = Math.min(63, Math.max(0, (m.map.flipY ? 1 - y : y) * 64 | 0)), j = (py * 64 + px) * 3; t = [tex.px[j], tex.px[j + 1], tex.px[j + 2]]; }
        else if (tex) t = tex.avg;
        for (const k of at) {
          v.fromBufferAttribute(p, k).applyMatrix4(o.matrixWorld); P.push(v.x, v.y, v.z);
          if (no) v.fromBufferAttribute(no, k).applyMatrix3(nm).normalize(); else v.set(0, 1, 0); N.push(v.x, v.y, v.z);
          C.push(m.color.r * t[0] * (col ? col.getX(k) : 1), m.color.g * t[1] * (col ? col.getY(k) : 1), m.color.b * t[2] * (col ? col.getZ(k) : 1)); G.push(glow[0] * (tex && m.emissiveMap ? t[0] : 1), glow[1] * (tex && m.emissiveMap ? t[1] : 1), glow[2] * (tex && m.emissiveMap ? t[2] : 1));
        }
      }
    }
    u.far = groups.flatMap((cells, narrow) => [...cells.values()].map(x => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(x.P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(x.N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(x.C, 3)); g.setAttribute('aGlow', new THREE.Float32BufferAttribute(x.G, 3)); return { id: copies.give(q ? g : rough(g, .09)), narrow: narrow > 0 }; }));
    shade.forEach((cells, two) => { for (const list of cells.values()) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(list, 3)); u.cast.push({ b: shades[two].batch, id: shades[two].give(g) }); } });
    for (const o of casters) { o.userData.cast = true; o.castShadow = false; }
  }
  const draw = ctx.renderer.renderBufferDirect;
  ctx.renderer.renderBufferDirect = function (cam, sc, geo, mat, obj, group) { if (cam !== ctx.camera || !obj.userData.shadowOnly) draw.call(this, cam, sc, geo, mat, obj, group); };

  const hide = (o: THREE.Object3D, off: boolean) => { if (off) { if (o.layers.mask) { o.userData.layers = o.layers.mask; o.layers.mask = 0; } } else if (!o.layers.mask) o.layers.mask = o.userData.layers ?? 1; };
  const sphere = new THREE.Sphere(), size = new THREE.Vector3();

  function add(roots: THREE.Object3D[], place: Place, at: THREE.Vector3) {
    for (const r of roots) r.updateMatrixWorld(true);
    const all: THREE.Object3D[] = []; for (const r of roots) r.traverse(o => { if ((o as any).isMesh || (o as any).isSprite) all.push(o); });
    const sign = () => all.map(o => { const g = (o as THREE.Mesh).geometry, e = o.matrixWorld.elements; let s = (o.visible ? 1 : 0) + ':' + (g?.attributes.position as any)?.version + ':' + g?.drawRange.count; for (let i = 0; i < 16; i++) s += ',' + e[i].toFixed(3); return s; });
    const moving = new Set<THREE.Object3D>(); let was: string[] = [];
    for (const t of [1, 3.37, 9.13]) { try { place.update?.(t, .05, at); } catch {  } for (const r of roots) r.updateMatrixWorld(true); const now = sign(); if (was.length) all.forEach((o, i) => { if (now[i] !== was[i]) moving.add(o); }); was = now; }
    const nearOf = (o: THREE.Object3D | null) => { for (; o; o = o.parent) if (place.near?.includes(o)) return o; return null; };
    const seen = (o: THREE.Object3D | null) => { for (; o; o = o.parent) if (!o.visible) return false; return true; };
    const groups = new Map<string, { mine: THREE.Mesh[]; box: THREE.Box3; near: THREE.Object3D | null }>();
    const rest: THREE.Mesh[] = [], put: { o: THREE.Mesh; near: THREE.Object3D | null; box: THREE.Box3 }[] = [], whole = new Map<THREE.Object3D | null, THREE.Box3>();
    for (const o of all as THREE.Mesh[]) {
      if (taken.has(o)) continue; taken.add(o);
      const still = !moving.has(o);
      if (!full && o.isMesh && still && !(o as any).isInstancedMesh && !(o as any).isSkinnedMesh && o.geometry.attributes.position) { o.userData.casts = o.castShadow; fewer(o, q ? .003 : .006); const ranges = wideFirst(o), box = new THREE.Box3().setFromObject(o); if (ranges || o.castShadow) stills.push({ o, box, high: box.max.y - box.min.y, ranges, cast: o.castShadow }); }
      if (o.isMesh && still && seen(o) && plain(o)) { const b = new THREE.Box3().setFromObject(o), near = nearOf(o); put.push({ o, near, box: b }); (whole.get(near) ?? whole.set(near, new THREE.Box3()).get(near)!).union(b); }
      else rest.push(o);
    }
    for (const { o, near, box: b } of put) {
      const w = whole.get(near)!.getSize(size), big = Math.max(w.x, w.z) > 130; b.getCenter(size); const key = (near?.uuid ?? '-') + (big ? '|' + Math.floor(size.x / 64) + '|' + Math.floor(size.z / 64) : '');
      let g = groups.get(key); if (!g) groups.set(key, g = { mine: [], box: new THREE.Box3(), near }); g.mine.push(o); g.box.union(b);
    }
    for (const g of groups.values()) { const u: Unit = { ...g, far: null, cast: [], isFar: false }; units.push(u); busy.push(u); }
    for (const o of rest as THREE.Object3D[]) {
      const m = o as THREE.Mesh; let r = 0, spread = 0; const c = new THREE.Vector3(), mat = ([] as THREE.Material[]).concat(m.material)[0] as any;
      if (!mat || mat.isShaderMaterial || (mat.onBeforeCompile !== PLAIN && !(o as any).isInstancedMesh)) continue;
      if ((o as any).isSprite) { r = Math.max(o.scale.x, o.scale.y) * .5; }
      else if ((o as any).isInstancedMesh) { const i = o as THREE.InstancedMesh, m4 = new THREE.Matrix4(); if (!i.count) continue; i.computeBoundingSphere(); sphere.copy(i.boundingSphere!); c.copy(sphere.center); spread = sphere.radius; i.geometry.computeBoundingSphere(); let big = 0; for (let k = 0; k < i.count; k++) { i.getMatrixAt(k, m4); big = Math.max(big, m4.getMaxScaleOnAxis()); } r = i.geometry.boundingSphere!.radius * big; }
      else if (m.isMesh && m.geometry.attributes.position) { m.geometry.computeBoundingSphere(); sphere.copy(m.geometry.boundingSphere!); r = sphere.radius; c.copy(sphere.center); }
      if (!(r > 0) || !isFinite(r)) continue;
      smalls.push({ o, r: r * o.matrixWorld.getMaxScaleOnAxis(), c, k: mat.blending === THREE.AdditiveBlending ? .35 : mat.transparent ? 1.4 : 1, off: false, spread: spread * o.matrixWorld.getMaxScaleOnAxis() });
    }
  }

  const centre = new THREE.Vector3();
  function update(dt: number, camera: THREE.PerspectiveCamera, at: THREE.Vector3, hurry = false) {
    const p = camera.position, zoom = Math.tan(camera.fov * Math.PI / 360) / Math.tan(28 * Math.PI / 180);
    if (hurry) { for (const u of busy.splice(0)) build(u); } else if (busy.length) build(busy.shift()!);
    for (const u of units) {
      if (!u.far) continue;
      const d = u.box.distanceToPoint(p) * zoom, far = d > (u.isFar ? LOD - 4 : LOD + 4);
      if (far !== u.isFar) { u.isFar = far; for (const o of u.mine) hide(o, far); }
      const shown = !u.near || u.near.visible, on = far && shown;
      for (const x of u.far) batch.setVisibleAt(x.id, on && (!x.narrow || d * PIXEL < BIG));
      for (const x of u.cast) x.b.setVisibleAt(x.id, !far && shown);
    }
    if ((clock -= dt) <= 0 || hurry) {
      clock = .2; const least = (q ? .0022 : .005) / zoom;
      for (const s of smalls) { centre.copy(s.c).applyMatrix4(s.o.matrixWorld); const d = Math.max(1, centre.distanceTo(p) - s.spread), off = !full && s.r / d < least * s.k * (s.off ? 1.15 : 1); if (off !== s.off) { s.off = off; hide(s.o, off); } }
      for (const s of stills) {
        const g = s.o.geometry;
        if (s.ranges) { const d = s.box.distanceToPoint(p) * zoom, show = d > MID * 2.4 ? s.ranges[0] : d > MID ? s.ranges[2] : Infinity; if (show !== g.userData.show) { g.userData.show = show; g.setDrawRange(0, show); } }
        if (s.cast && !s.o.userData.cast) s.o.castShadow = s.box.distanceToPoint(at) < (s.high < 1 ? 22 : 30 + s.high * .7);
      }
    }
    if (!q && !hurry && (texClock -= dt) <= 0) {
      texClock = 3; const used = new Set<THREE.Texture>(), maps = (o: THREE.Object3D, f: (t: THREE.Texture) => void) => { for (const m of ([] as any[]).concat((o as THREE.Mesh).material || [])) { if (m.map) f(m.map); if (m.emissiveMap) f(m.emissiveMap); } };
      scene.traverseVisible(o => { if (o.layers.mask) maps(o, t => used.add(t)); });
      for (const u of units) if (u.isFar && u.box.distanceToPoint(p) > LOD * 1.5) for (const o of u.mine) maps(o, t => { if (!used.has(t) && !(t as any).isRenderTargetTexture) t.dispose(); });
    }
  }
  return { add, update, units };
}
export type Lean = ReturnType<typeof makeLean>;
