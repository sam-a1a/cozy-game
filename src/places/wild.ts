import * as THREE from 'three';
import type { PlaceModule } from '../core/ctx';
import { Batch, paintMat } from '../kit/build';
import { HALF, LAKE, PATHS, PLACES, ROADS, SWAMP } from '../core/map';
import { fbm, noise, pathAt, roadAt, toLine } from '../core/terrain';
import { stone } from '../kit/paint';

const KEEP: Record<string, number> = { square: 58, arch: 24, park: 40, meadow: 44, glasshouse: 34, giants: 34, plane: 36, swamp: 52, cave: 40 };
const SIGHT: [number, number, number, number, number][] = [
  [0, 0, -190, 60, 17], [0, 0, -150, -96, 16], [0, 0, 118, -112, 18], [0, 0, 236, 90, 14], [-188, 74, -20, 0, 30], [-188, 74, -90, 168, 20], [150, -76, 150, -132, 22], [-85, 170, -236, 176, 42],
];
const BIG: [number, number, number, number][] = [
  [-76, 58, 0, 15], [58, 46, 0, 13], [-58, -66, 3, 17], [78, -48, 0, 14], [-122, 52, 0, 12], [30, 96, 3, 15], [-34, 112, 0, 13], [120, 52, 0, 11], [-176, -18, 0, 13], [-52, 146, 2, 9],
  [208, 58, 0, 12], [-128, 112, 2, 8], [46, -84, 0, 13], [190, -40, 0, 12], [-222, 120, 0, 14], [6, 178, 3, 16],
  [-16, 98, 3, 15], [58, 92, 0, 13], [-72, 108, 0, 11], [-58, 40, 0, 10], [26, -86, 3, 14], [-72, -44, 0, 11],
];
const MIXED: [number, number, number, number][] = [
  [-48, 98, 12, 9], [22, 82, 9, 6], [-8, 72, 8, 5], [48, 72, 8, 5], [44, 108, 14, 11], [-8, 122, 11, 8], [-84, 76, 9, 6], [-30, 66, 7, 4], [38, 62, 7, 4], [-94, 106, 12, 9], [-44, -60, 11, 8], [36, -64, 12, 9], [72, 40, 9, 6], [-124, 66, 9, 5], [88, -34, 9, 6], [-12, 160, 11, 7], [-70, -6, 8, 4],
];
const OLIVES: [number, number, number, number, number][] = [[-28, 86, .35, 3, 4], [22, 104, -.25, 3, 4], [-62, 56, .9, 2, 4], [60, -52, .5, 2, 5]];
const WALLS: [number, number][][] = [
  [[-42, 74], [-14, 76], [-8, 88]], [[-46, 80], [-40, 96], [-22, 104]], [[8, 94], [30, 92], [38, 100]], [[10, 114], [26, 118], [34, 112]], [[-68, 46], [-58, 62], [-64, 70]],
  [[46, -42], [62, -40], [76, -46]], [[-30, -54], [-48, -48], [-60, -56]], [[46, 76], [66, 72], [78, 58]], [[-100, 58], [-88, 68], [-84, 84]], [[-28, 134], [-6, 138], [14, 132]],
];

const GROVES: [number, number, number, number][] = [
  [-62, 82, 15, 9], [62, 72, 17, 13], [-26, -70, 14, 9], [82, -76, 15, 11], [-92, -38, 14, 9], [-34, 146, 15, 10], [38, 140, 13, 8], [192, 46, 18, 14], [124, -46, 14, 10],
  [28, 66, 9, 5], [-108, 74, 12, 8], [-58, 108, 13, 9], [66, -40, 9, 5], [-132, -26, 12, 8], [96, 66, 13, 9], [-10, 108, 11, 7], [182, -64, 15, 11], [-216, -48, 16, 12],
];

const wild: PlaceModule = {
  views: {
    over: { pos: [-40, 46, 120], look: [10, 8, 0], fov: 55 },
    wood: { pos: [40, 12, 84], look: [70, 10, 60], fov: 55 },
    landmark: { pos: [-62, 7.6, 84], look: [-82, 10, 48], fov: 58 },
    deep: { pos: [118, 10.5, 118], look: [175, 13, 160], fov: 58, mood: 'forest' },
    valley: { pos: [-176, 34, 78], look: [-60, 10, 30], fov: 55, mood: 'meadow' },
    path: { pos: [-64, 8, 172], look: [-20, 7, 150], fov: 55 },
  },
  build(ctx) {
    const rnd = ctx.random(4), { plants, height } = ctx, q = ctx.quality;
    const slope = (x: number, z: number) => Math.hypot(height(x + 1.5, z) - height(x - 1.5, z), height(x, z + 1.5) - height(x, z - 1.5)) / 3;
    const free = (x: number, z: number, m: number) => {
      if (Math.abs(x) > HALF - 8 || Math.abs(z) > HALF - 8) return false;
      for (const k in KEEP) { const s = PLACES[k as keyof typeof PLACES]; if (Math.hypot(x - s.x, z - s.z) < KEEP[k] + m) return false; }
      if (Math.hypot((x - LAKE.x) / LAKE.rx, (z - LAKE.z) / LAKE.rz) < 1.16 || Math.hypot(x - SWAMP.x, z - SWAMP.z) < SWAMP.r + 2) return false;
      if (Math.hypot(x - 252, z - 86) < 30 + m) return false;
      if (x > 20 && x < 300 && z > -250 && z < -186) return false;
      return roadAt(x, z).d > 8 + m && pathAt(x, z) > 2.4 + m * .6;
    };
    const open = (x: number, z: number) => SIGHT.some(([ax, az, bx, bz, w]) => toLine([[ax, az], [bx, bz]], x, z).d < w * (.6 + .8 * Math.hypot(x - ax, z - az) / Math.hypot(bx - ax, bz - az))) ? 0 : 1;

    const taken = new Map<string, [number, number, number][]>(), CELL = 8;
    const claim = (x: number, z: number, r: number) => {
      const i = Math.floor(x / CELL), j = Math.floor(z / CELL);
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const [px, pz, pr] of taken.get((i + a) + '|' + (j + b)) ?? []) if (Math.hypot(x - px, z - pz) < r + pr) return false;
      const k = i + '|' + j; (taken.get(k) ?? taken.set(k, []).get(k)!).push([x, z, r]); return true;
    };
    const ring = (x: number, z: number, r0: number, r1: number): [number, number] => { const a = rnd() * 6.283, d = r0 + rnd() * (r1 - r0); return [x + Math.cos(a) * d, z + Math.sin(a) * d]; };

    const outcrop = (x: number, z: number, s: number, kind = 0) => {
      if (!free(x, z, s) || !claim(x, z, s * .6)) return;
      plants.rock(x, z, { s, kind, y: height(x, z) - s * .12 });
      for (let i = 0; i < 3; i++) { const [px, pz] = ring(x, z, s * .55, s * 1.1); if (free(px, pz, .5)) plants.rock(px, pz, { s: s * (.2 + rnd() * .3), kind: kind === 0 && rnd() < .3 ? 2 : kind }); }
      for (let i = 0; i < 2; i++) { const [px, pz] = ring(x, z, s * .6, s * 1.2); if (free(px, pz, .3)) { if (rnd() < .5) plants.bush(px, pz, { s: .5 + rnd() * .6, kind: rnd() < .5 ? 2 : 0 }); else plants.tuft(px, pz, { s: .7 + rnd() * .5 }); } }
    };
    const edge = (x: number, z: number) => {
      if (!free(x, z, .6)) return; const k = rnd();
      if (k < .26) plants.bush(x, z, { s: .6 + rnd() * 1.1, kind: rnd() < .14 ? 3 : rnd() < .2 ? 2 : 0 });
      else if (k < .5) plants.flowers(x, z, { s: .9 + rnd() * 1.3, kind: Math.floor(noise(x * .035, z * .035) * 5.99) });
      else if (k < .72) plants.fern(x, z, { s: .7 + rnd() * .7, kind: 0 });
      else if (k < .86) plants.tuft(x, z, { s: .6 + rnd() * .6, kind: rnd() < .2 ? 1 : 0 });
      else if (k < .9) plants.rock(x, z, { s: .3 + rnd() * .8, kind: rnd() < .5 ? 2 : 0 });
      else if (claim(x, z, 1)) plants.fir(x, z, { s: 2.2 + rnd() * 2.5 });
    };

    for (const view of Object.values(wild.views)) claim(view.pos[0], view.pos[2], 5.5);

    for (const [x, z, kind, s] of BIG) {
      if (!free(x, z, 2)) continue; claim(x, z, s * .5); plants.tree(x, z, { s, kind });
      for (let i = 0; i < 9; i++) { const [px, pz] = ring(x, z, s * .2, s * .62); if (!free(px, pz, .3)) continue; if (i < 3) plants.bush(px, pz, { s: .6 + rnd() * .9, kind: i === 0 ? 3 : 0 }); else if (i < 7) plants.flowers(px, pz, { s: .9 + rnd(), kind: i < 5 ? 1 : (x + z + 600) % 5 | 0 }); else plants.rock(px, pz, { s: .5 + rnd(), kind: i === 7 ? 2 : 0 }); }
    }

    const STEP = q ? 7.4 : 9.6;
    for (let gz = -HALF; gz < HALF; gz += STEP) for (let gx = -HALF; gx < HALF; gx += STEP) {
      const x = gx + (rnd() - .5) * STEP * .9, z = gz + (rnd() - .5) * STEP * .9;
      const plane = Math.hypot(x - PLACES.plane.x, z - PLACES.plane.z), swamp = Math.hypot(x - SWAMP.x, z - SWAMP.z), meadow = Math.hypot(x - PLACES.meadow.x, z - PLACES.meadow.z), far = Math.hypot(x, z);
      const thick = Math.max(0, 1 - Math.max(0, plane - 55) / 55), wet = Math.max(0, 1 - Math.max(0, swamp - 62) / 45), rim = Math.min(1, Math.max(0, (far - 165) / 90));
      let need = .56 - rim * .1 - thick * .27 - wet * .19; if (meadow < 82) need = .9;
      const w = fbm(x * .017 + 50, z * .017 + 9, 3) + (noise(x * .09, z * .09) - .5) * .09;
      if (w < need - .045 || !free(x, z, 1.5)) continue;
      if (w < need) { if (rnd() < .5) edge(x, z); continue; }
      if (!open(x, z)) { if (rnd() < .12) edge(x, z); continue; }
      if (slope(x, z) > .95) { if (rnd() < .3) outcrop(x, z, 1 + rnd() * 2.4); continue; }
      const deep = Math.min(1, (w - need) * 9);
      if (!claim(x, z, 1.7)) continue;
      const tall = .72 + noise(x * .034 + 5, z * .034) * .62, s = (6.5 + deep * 6.5 + rnd() * 4.5 + rim * 2.5) * (rnd() < .05 ? 1.38 : tall), k = rnd();
      if (thick > .55) { plants.fir(x, z, { s: s + 3, kind: k < .55 ? 3 : k < .75 ? 1 : 0 }); if (rnd() < .5) edge(x + 2 + rnd() * 2, z + rnd() * 2); if (rnd() < .6) plants.fern(x - 2 - rnd() * 2, z + 1.5, { s: .9 + rnd() * .9, kind: 0 }); if (rnd() < .2) plants.bush(x + 1, z - 3, { s: .7 + rnd() * .8 }); if (rnd() < .025 && free(x + 4, z + 3, 3)) plants.log(x + 4, z + 3, { s: 4 + rnd() * 3, r: rnd() * 3 }); }
      else if (wet > .55) { if (k < .34) plants.tree(x, z, { s: 9 + rnd() * 6, kind: 3 }); else plants.fir(x, z, { s, kind: k < .72 ? 2 : 1 }); if (rnd() < .3) plants.fern(x + 2, z + 1, { s: 1 + rnd(), kind: rnd() < .7 ? 0 : 2 }); }
      else if (noise(x * .021 + 31, z * .021 + 5) > (Math.hypot(x - PLACES.glasshouse.x, z - PLACES.glasshouse.z) < 120 ? .36 : .68)) plants.tree(x, z, { s: s * .9, kind: k < .2 ? 3 : 0, tint: k > .6 ? 0xdcecf0 : undefined });
      else if (deep < .25 && k < .2) plants.tree(x, z, { s: 6.5 + rnd() * 5, kind: noise(x * .03, z * .03) > .72 ? 2 : 0 });
      else plants.fir(x, z, { s, kind: noise(x * .025 + 7, z * .025) > .62 ? 2 : k < .16 ? 1 : 0 });
      if (deep < .35 && rnd() < .55) edge(x + (rnd() - .5) * 8, z + (rnd() - .5) * 8);
      if (deep > .5 && rnd() < .07) plants.fern(x + 2.2, z - 1.4, { s: 1 + rnd() * .6, kind: 0 });
    }

    for (const [cx, cz, r, n] of GROVES) {
      for (let i = 0; i < n * 2; i++) { const [x, z] = ring(cx, cz, 0, r); if (!free(x, z, 1.5) || !open(x, z) || !claim(x, z, 1.8)) continue; const d = Math.hypot(x - cx, z - cz) / r, k = rnd(); if (k < .14) plants.tree(x, z, { s: 6 + rnd() * 5, kind: rnd() < .12 ? 2 : 0 }); else plants.fir(x, z, { s: 6 + (1 - d) * 7 + rnd() * 3, kind: k < .26 ? 1 : noise(cx, cz) > .62 ? 2 : 0 }); }
      for (let i = 0; i < n; i++) edge(...ring(cx, cz, r * .75, r * 1.25));
    }

    MIXED.forEach(([cx, cz, r, n], gi) => {
      for (let i = 0, done = 0; i < n * 4 && done < n; i++) {
        const [x, z] = ring(cx, cz, 0, r); if (!free(x, z, 1.2) || !claim(x, z, 2.1)) continue; done++;
        const d = Math.hypot(x - cx, z - cz) / r, k = rnd();
        if (gi % 3 === 1 ? k < .75 : k < .34) plants.fir(x, z, { s: 6 + (1 - d) * 6 + rnd() * 3, kind: k < .12 ? 1 : gi % 2 ? 2 : 0 });
        else if (gi % 4 === 2 && k < .55) plants.tree(x, z, { s: 5 + rnd() * 5, kind: 4 });
        else plants.tree(x, z, { s: 6 + (1 - d) * 5 + rnd() * 3, kind: k > .97 ? 2 : k > .86 ? 3 : 0, tint: k < .55 ? 0xf2f8d8 : undefined });
      }
      for (let i = 0; i < n; i++) { const [x, z] = ring(cx, cz, r * .5, r * 1.15); if (!free(x, z, .5)) continue; const k = rnd(); if (k < .5) plants.bush(x, z, { s: .7 + rnd() * 1.2, kind: k < .06 ? 3 : k < .12 ? 2 : 0 }); else if (k < .72) plants.fern(x, z, { s: .7 + rnd() * .6 }); else if (k < .92) plants.flowers(x, z, { s: 1 + rnd() * 1.2, kind: (gi + (rnd() < .3 ? 1 : 0)) % 6 }); else plants.tuft(x, z, { s: .7 + rnd() * .5, kind: 1 }); }
      outcrop(...ring(cx, cz, r, r * 1.4), 1 + rnd() * 1.6, gi % 3 === 0 ? 2 : 0);
    });
    for (const [ox, oz, turn, rows, each] of OLIVES) for (let i = 0; i < rows; i++) for (let j = 0; j < each; j++) {
      const u = (j - (each - 1) / 2) * 6.2 + (rnd() - .5) * 1.6, w = (i - (rows - 1) / 2) * 6.6 + (rnd() - .5) * 1.4, x = ox + u * Math.cos(turn) - w * Math.sin(turn), z = oz + u * Math.sin(turn) + w * Math.cos(turn);
      if (!free(x, z, .4) || !claim(x, z, 1.6)) continue; plants.tree(x, z, { s: 3.4 + rnd() * 1.3, kind: 0, tint: 0xd8e4ec }); ctx.marks.circle(x, z, 1.1, 'short');
      if (rnd() < .3) plants.tuft(x + 1, z + .6, { s: .5 + rnd() * .4 });
    }
    for (const [x, z, sz, k] of [[-2, 82, 2.4, 0], [34, 76, 1.8, 2], [-54, 122, 2.8, 2], [12, 70, 1.3, 0], [-86, 56, 2, 0], [58, 66, 1.6, 0], [-18, -68, 2.6, 0], [-38, 112, 1.5, 2], [64, 118, 2.2, 0]]) outcrop(x, z, sz, k);
    {
      const mat = paintMat({ map: stone(0xb4a994, 3, 2.2) }), shapes = [0, 1, 2, 3].map(n => { const g = new THREE.IcosahedronGeometry(1, 0), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + Math.sin(x * 7 + n * 3) * Math.sin(y * 5 + z * 9 + n) * .22; p.setXYZ(i, x * k, Math.max(-.72, Math.min(.72, y * k)), z * k); } g.computeVertexNormals(); return g; });
      const tints = [0xf0e4cc, 0xd4c4a8, 0xbcae98, 0xf4ead0, 0xaab098];
      WALLS.forEach((line, wi) => {
        const b = new Batch(ctx.scene, 'field wall ' + wi); let stones = 0;
        for (let i = 0; i + 1 < line.length; i++) {
          const [ax, az] = line[i], [bx, bz] = line[i + 1], l = Math.hypot(bx - ax, bz - az), r = -Math.atan2(bz - az, bx - ax);
          for (let d = 0; d < l; d += .62) {
            const x = ax + (bx - ax) * d / l, z = az + (bz - az) * d / l; if (!free(x, z, .2) || noise(x * .23, z * .23) > .78) continue;
            const y = height(x, z), put = (dx: number, dy: number, sx: number, sy: number, sz: number) => { b.add(mat, shapes[Math.floor(rnd() * 4)], [x + Math.cos(r) * dx + (rnd() - .5) * .08, y + dy, z - Math.sin(r) * dx + (rnd() - .5) * .08], [(rnd() - .5) * .24, r + (rnd() - .5) * .4, (rnd() - .5) * .2], tints[Math.floor(rnd() * 5)], [sx, sy, sz]); stones++; };
            put(0, .16, .4 + rnd() * .12, .27 + rnd() * .07, .3 + rnd() * .08); put(.3, .46, .34 + rnd() * .1, .2 + rnd() * .07, .25 + rnd() * .07); if (rnd() < .22) put(.1, .68, .3, .12, .28);
            ctx.solid.box(x, z, .66, .55, r, y - 1, y + .75); ctx.marks.circle(x, z, .38, 'short');
            if (rnd() < .09) plants.tuft(x + (rnd() - .5), z + (rnd() - .5) * 1.4, { s: .5 + rnd() * .5 }); else if (rnd() < .06) plants.flowers(x + 1, z + 1, { s: .7, kind: wi % 6 });
          }
        }
        if (stones) b.finish();
      });
    }

    for (let i = 0; i < (q ? 900 : 500); i++) {
      const x = (rnd() * 2 - 1) * (HALF - 20), z = (rnd() * 2 - 1) * (HALF - 20), sl = slope(x, z);
      if (sl > .42) outcrop(x, z, .8 + rnd() * rnd() * 4, noise(x * .02, z * .02) > .78 ? 1 : 0);
      else if (rnd() < .07) outcrop(x, z, .7 + rnd() * 1.4);
    }

    for (let i = 0; i < (q ? 1300 : 650); i++) {
      const x = (rnd() * 2 - 1) * 235, z = (rnd() * 2 - 1) * 235, drift = noise(x * .045 + 3, z * .045 + 11);
      if (!free(x, z, .5)) continue;
      if (drift > .6) { plants.flowers(x, z, { s: 1 + rnd() * 1.7, kind: Math.floor(noise(x * .022, z * .022) * 5.99) }); if (rnd() < .3) plants.tuft(x + 1.5, z, { s: .6 + rnd() * .5, kind: rnd() < .4 ? 1 : 0 }); }
      else if (rnd() < .2) plants.bush(x, z, { s: .5 + rnd() * .9, kind: rnd() < .3 ? 2 : 0 });
      else if (rnd() < .25) plants.tuft(x, z, { s: .6 + rnd() * .6 });
    }
    for (let i = 0; i < (q ? 170 : 90); i++) {
      const [x, z] = ring(PLACES.meadow.x, PLACES.meadow.z, 45, 82); if (!free(x, z, .3)) continue; const k = rnd();
      if (k < .62) plants.flowers(x, z, { s: 1.2 + rnd() * 1.8, kind: [1, 1, 2, 3, 5, 0][Math.floor(noise(x * .05, z * .05) * 5.99)] }); else if (k < .86) plants.tuft(x, z, { s: .8 + rnd() * .6, kind: 1 }); else if (k < .95) plants.bush(x, z, { s: .7 + rnd() * 1.2, kind: rnd() < .3 ? 3 : 0 }); else outcrop(x, z, .8 + rnd());
    }

    const along = (line: number[][], every: number, from: number, to: number, make: (x: number, z: number) => void) => {
      for (let i = 0; i + 1 < line.length; i++) { const [ax, az] = line[i], [bx, bz] = line[i + 1], dx = bx - ax, dz = bz - az, l = Math.hypot(dx, dz); for (let d = rnd() * every; d < l; d += every * (.6 + rnd() * .8)) { const side = rnd() < .5 ? -1 : 1, o = from + rnd() * (to - from), x = ax + dx * d / l - dz / l * o * side, z = az + dz * d / l + dx / l * o * side; make(x, z); } }
    };
    for (const P of PATHS) along(P, q ? 3.2 : 5, 2.2, 5.5, (x, z) => { if (!free(x, z, -.2)) return; const k = rnd(); if (k < .34) plants.tuft(x, z, { s: .45 + rnd() * .5 }); else if (k < .58) plants.flowers(x, z, { s: .6 + rnd() * .8, kind: Math.floor(noise(x * .04, z * .04) * 5.99) }); else if (k < .72) plants.rock(x, z, { s: .25 + rnd() * .5, kind: rnd() < .4 ? 2 : 0 }); else if (k < .86) plants.fern(x, z, { s: .6 + rnd() * .5 }); else if (free(x, z, 1)) plants.bush(x, z, { s: .6 + rnd() * .8, kind: rnd() < .2 ? 2 : 0 }); });
    for (const R of ROADS) along(R, 15, 11, 19, (x, z) => { if (!free(x, z, 1) || !open(x, z)) return; const k = rnd(); if (k < .34) { if (claim(x, z, 3)) plants.tree(x, z, { s: 6 + rnd() * 3, kind: rnd() < .12 ? 2 : 0 }); } else if (k < .5) { if (claim(x, z, 1)) plants.tree(x, z, { s: 6 + rnd() * 4, kind: 4 }); } else edge(x, z); });
  },
};
export default wild;
