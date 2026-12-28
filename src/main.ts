import * as THREE from 'three';
import type { Ctx, Marks, Mood, Place, PlaceModule, V3, View } from './core/ctx';
import { PLACES, type PlaceName } from './core/map';
import { random } from './core/terrain';
import { Solid } from './core/solid';
import { standOnStreets } from './core/drawn';
import { figureFewer, figureShadow, makeLean, ready } from './kit/lean';
import { Walk } from './play/walk';
import type { Hero } from './play/karam';
import type { Start } from './play/start';
import type { Viewer } from './play/viewer';

const P = new URLSearchParams(location.search), pic = P.has('pic'), q = (P.has('q') ? +P.get('q')! : matchMedia('(pointer: coarse)').matches ? 0 : 1) as 0 | 1, el = (id: string) => document.getElementById(id)!;
if (pic) document.documentElement.classList.add('pic');
const KIT: Record<string, () => Promise<any>> = { sky: () => import('./kit/sky'), ground: () => import('./kit/ground'), plants: () => import('./kit/plants'), water: () => import('./kit/water') };
const MOD: Record<string, () => Promise<{ default: PlaceModule }>> = { wild: () => import('./places/wild'), square: () => import('./places/square'), road: () => import('./places/road'), arch: () => import('./places/arch'), park: () => import('./places/park'), meadow: () => import('./places/meadow'), glasshouse: () => import('./places/glasshouse'), giants: () => import('./places/giants'), plane: () => import('./places/plane'), swamp: () => import('./places/swamp'), waterfall: () => import('./places/waterfall'), cave: () => import('./places/cave') };
const say = (t: string, k: number) => { el('step').textContent = t; (el('bar').firstElementChild as HTMLElement).style.width = k * 100 + '%'; return new Promise(r => setTimeout(r)); };
const W = window as any; W.__errors = []; const wrong = (where: string, e: any) => { console.error('[' + where + ']', e?.stack || e); W.__errors.push(where + ': ' + (e?.message || e)); };

const DRAWS: Record<string, [number, number]> = { wild: [52430, 80198], square: [524, 524], road: [760, 744], arch: [750, 830], park: [5284, 8008], meadow: [24208, 34100], glasshouse: [932, 932], giants: [2554, 4062], plane: [2576, 2962], swamp: [1985, 1985], waterfall: [1812, 2156], cave: [0, 0] };
const apart = (n: string) => { const s = PLACES[n as PlaceName], m = PLACES.meadow; return s ? Math.hypot(s.x - m.x, s.z - m.z) : 1e9; };
let hurry = false;
const pause = () => new Promise(r => setTimeout(r, hurry ? 0 : 60));
async function start() {
  const T0 = performance.now(); await say('Shaping the hills', .1);
  const [S, Gr, Pl, Wa] = await Promise.all([KIT.sky(), KIT.ground(), KIT.plants(), KIT.water()]);
  const canvas = el('view') as HTMLCanvasElement, gl = canvas.getContext('webgl2', { alpha: false, antialias: true, powerPreference: 'high-performance', stencil: false, preserveDrawingBuffer: pic }) as WebGL2RenderingContext;
  const renderer = new THREE.WebGLRenderer({ canvas, context: gl, antialias: true, powerPreference: 'high-performance' }); renderer.setPixelRatio(pic ? 1 : Math.min(devicePixelRatio, q ? 2 : 1.5)); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.toneMapping = THREE.CustomToneMapping; renderer.info.autoReset = false;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(56, 1, .1, 1500), uTime = { value: 0 }, uWind = { value: 1 }, marks: Marks = { list: [], circle(x, z, r, what = 'none') { this.list.push({ shape: 'circle', x, z, r, w: 0, d: 0, what }); }, box(x, z, w, d, r = 0, what = 'none') { this.list.push({ shape: 'box', x, z, r, w, d, what }); }, holes: [], hole(x, z, w, d) { this.holes.push([x, z, w, d]); } };
  Gr.makeGrid(); const ctx = { scene, camera, renderer, quality: q, random, height: Gr.groundHeight, uTime, uWind, solid: new Solid(), marks } as Ctx; ctx.sky = S.makeSky(scene, renderer, q, uTime); ctx.plants = Pl.makePlants(ctx); ctx.water = Wa.makeWater(ctx);
  await ready; const lean = makeLean(ctx), caveOnly: THREE.Object3D[] = [];
  const only = P.get('only')?.split(','), names = Object.keys(MOD).filter(n => !only || only.includes(n)), built: { name: string; place: Place; views: Record<string, View> }[] = [], views: Record<string, View> = {}; let i = 0;
  const hash = location.hash.slice(1), wish = (hash in PLACES && names.includes(hash) ? hash : '') as PlaceName | '', plants = ctx.plants as typeof ctx.plants & { drawn: number; seek?(n: number, order: number): void };
  const early = !pic && !wish && !only, order = early ? ['wild', 'meadow', ...names.filter(n => n !== 'wild' && n !== 'meadow').sort((a, b) => apart(a) - apart(b))] : names, soon = early ? 2 : order.length;
  const build = async (n: string) => {
    try { const t = performance.now(), m = (await MOD[n]()).default, before = new Set(scene.children), k = names.indexOf(n);
      if (early) plants.seek?.(names.slice(0, k).reduce((s, o) => s + (DRAWS[o]?.[q] ?? 0), 0), k);
      else plants.seek?.(plants.drawn, k);
      const from = plants.drawn, place = (await m.build(ctx)) || {}, added = scene.children.filter(o => !before.has(o)), spot = PLACES[n as PlaceName];
      if (n === 'cave') caveOnly.push(...added);
      try { standOnStreets(ctx, added); } catch (e) { wrong('streets', e); }
      lean.add(added, place, spot ? new THREE.Vector3(spot.x, spot.y, spot.z) : new THREE.Vector3()); built.push({ name: n, place, views: m.views }); for (const key in m.views) views[n + '.' + key] = m.views[key];
      (W.__draws ||= {})[n] = plants.drawn - from; (W.__time ||= {})[n] = Math.round(performance.now() - t); return added;
    } catch (e) { wrong(n, e); return []; }
  };
  for (const n of order.slice(0, soon)) { await say('Building: ' + (PLACES[n as PlaceName]?.title || 'the woods'), .2 + .6 * i++ / soon); await build(n); }
  await say('Planting', .85); try { ctx.plants.finish(); } catch (e) { wrong('plants', e); } const ground = Gr.makeGround(ctx) as ReturnType<typeof Gr.makeGround> & { remask(): void }; await say('Lighting the lamps', .95);
  const size = () => { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }; size(); addEventListener('resize', size);
  const walk = new Walk(ctx, renderer.domElement, el('knob'), el('stick')), here = new THREE.Vector3(); let t = 0;
  const lamp = (o: THREE.Object3D) => o.traverse(c => c.layers.enable(2)), lamps = () => { for (const o of caveOnly) lamp(o); for (const o of scene.children) if ((o as THREE.Light).isLight) lamp(o); }; lamps(); let deep = false;
  const far = new Map<string, number>(); let beat = 0;
  const step = (dt: number, at: THREE.Vector3) => {
    t += dt; uTime.value = t; beat++; ctx.sky.update(t, dt, at); const c = camera.position, inside = c.z < -258 && c.z > -345 && Math.abs(c.x - PLACES.cave.x) < 45 && at.y < ctx.height(at.x, at.z) - 5 && c.y < ctx.height(c.x, c.z) - 1;
    if (inside !== deep) { deep = inside; camera.layers.set(deep ? 2 : 0); }
    if (!deep) { ctx.plants.update?.(t, dt, at); ctx.water.update?.(t, dt, at); ground.update(t, at, camera); }
    built.forEach((b, i) => {
      try {
        const s = PLACES[b.name as PlaceName], d = s ? Math.hypot(at.x - s.x, at.z - s.z) - s.r : 0, wait = (far.get(b.name) ?? 0) + dt;
        if (!pic && ((deep && b.name !== 'cave') || (d > 90 && (beat + i) % (d > 220 ? 8 : 3)))) far.set(b.name, wait); else { b.place.update?.(t, pic ? dt : wait, at); far.set(b.name, 0); }
        for (const o of b.place.near ?? []) if (s) o.visible = d < 110;
      } catch (e) { wrong(b.name, e); b.place.update = undefined; }
    });
    if (!deep) lean.update(dt, camera, at, pic); renderer.info.reset(); renderer.render(scene, camera); };
  const stats = () => ({ calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, geometries: renderer.info.memory.geometries, textures: renderer.info.memory.textures, build: Math.round(performance.now() - T0), time: W.__time, errors: W.__errors });
  Object.assign(W, { ctx, THREE, views, walk, lean, __stats: stats });
  const look = (v: View) => { camera.fov = v.fov ?? 56; camera.position.set(...v.pos); camera.lookAt(...v.look); camera.updateProjectionMatrix(); ctx.sky.set(v.mood ?? 'day', 0); };
  if (pic) { const nums = (k: string) => P.get(k)!.split(',').map(Number) as V3, v: View | undefined = P.has('pos') ? { pos: nums('pos'), look: nums('look'), fov: +(P.get('fov') || 50), mood: (P.get('mood') || 'day') as Mood } : views[P.get('view')!]; if (!v) { wrong('view', 'there is no view called ' + P.get('view') + ', only: ' + Object.keys(views).join(' ')); W.__ready = true; return; } look(v); W.__pic = v.pic; const f = new THREE.Vector3(...v.look).sub(camera.position).setLength(14); here.copy(camera.position).add(f); here.y = ctx.height(here.x, here.z); t = +(P.get('t') || 12); for (let i = 0; i < 5; i++) step(.033, here); const a = performance.now(); for (let i = 0; i < 10; i++) { step(.016, here); renderer.getContext().readPixels(0, 0, 1, 1, 6408, 5121, new Uint8Array(4)); } W.__ms = (performance.now() - a) / 10; W.__ready = true; return; }
  const nav = el('list'), go = (n: PlaceName) => { const s = PLACES[n], b = built.find(b => b.name === n), v = b?.views.main; let x = s.x, z = s.z + 8, f = 0; if (v) { const dx = v.look[0] - v.pos[0], dz = v.look[2] - v.pos[2], l = Math.hypot(dx, dz) || 1; x = v.pos[0] + dx / l * 3.2; z = v.pos[2] + dz / l * 3.2; f = Math.atan2(-dx, -dz); } walk.place(x, z, f, v ? ctx.solid.stand(x, z, v.pos[1] + .3, ctx.height) : undefined); history.replaceState(null, '', '#' + n); for (const k of nav.children) k.setAttribute('aria-current', String((k as HTMLElement).dataset.n === n)); ctx.sky.set(s.mood, 0); };
  let rest_: Promise<void> | null = null;
  const all = async () => { if (W.__done) return; hurry = true; el('step').textContent = 'Building the world'; el('load').classList.remove('gone'); await rest_; el('load').classList.add('gone'); };
  for (const [n, s] of Object.entries(PLACES)) if (names.includes(n)) { const b = document.createElement('button'); b.textContent = s.title; b.dataset.n = n; b.onclick = async () => { await all(); if (home) { home.close(); home = null; walk.on = true; camera.fov = 56; camera.updateProjectionMatrix(); document.documentElement.classList.remove('home'); } glide = 0; viewer?.close(true); go(n as PlaceName); show(false); (document.activeElement as HTMLElement)?.blur(); }; nav.append(b); }
  const show = (v: boolean) => { if (v) viewer?.close(); nav.hidden = !v; el('places').setAttribute('aria-expanded', String(v)); }; el('places').onclick = () => { show(!!nav.hidden); (document.activeElement as HTMLElement)?.blur(); };
  let hero: Hero | undefined, home: Start | null = null, viewer: Viewer | null = null, glide = 0; const eye0 = new THREE.Vector3(), turn0 = new THREE.Quaternion();
  el('karam').onclick = async () => { (document.activeElement as HTMLElement)?.blur(); if (viewer) return viewer.close(); if (!hero || home) return; show(false); glide = 0; const m = await import('./play/viewer'); if (viewer) return; viewer = m.openViewer(ctx, walk, hero, () => viewer = null); };
  if (!wish && names.includes('meadow')) try { home = (await import('./play/start')).startScreen(ctx, { play() { if (!home) return; eye0.copy(camera.position); turn0.copy(camera.quaternion); home.close(); home = null; glide = 1; walk.on = true; document.documentElement.classList.remove('home'); }, places: () => show(true), quality: q => { const u = new URL(location.href); u.searchParams.set('q', String(q)); location.href = u.href; } }); } catch (e) { wrong('start screen', e); }
  if (home) { walk.on = false; walk.place(...home.hero); camera.fov = home.view.fov ?? 50; camera.updateProjectionMatrix(); document.documentElement.classList.add('home'); } else go(wish || (names.includes('square') ? 'square' : names.find(n => n in PLACES) ?? 'square') as PlaceName);
  import('./play/karam').then(m => m.loadKaram(ctx)).then(h => { hero = h; W.hero = h; if (!q) { smaller(h.model); if (!P.has('full')) figureFewer(h.model, .0015); } figureShadow(h.model); lamp(h.model); }).catch(e => wrong('karam', e));
  const sharpest = renderer.getPixelRatio(); let ratio = sharpest, grass = 1, slow = 0, quick = 0, rest = 6, ceiling = sharpest, raised = 0;
  const guard = (fps: number) => {
    if (rest > 0) { rest--; return; }
    slow = fps < 45 ? slow + 1 : 0; quick = fps > 56 ? quick + 1 : 0; if (raised > 0) raised--;
    if (slow >= 3) { slow = 0; if (raised > 0) ceiling = ratio - .1; raised = 0; if (ratio > 1) { ratio = Math.max(1, ratio - .12); renderer.setPixelRatio(ratio); size(); } else grass = Math.max(.55, grass - .15); }
    else if (quick >= 8) { quick = 0; if (grass < 1) grass = Math.min(1, grass + .15); else if (ratio < ceiling - .01) { ratio = Math.min(ceiling, ratio + .1); renderer.setPixelRatio(ratio); size(); raised = 10; } }
  };
  let last = performance.now(), mood: Mood = 'day', wait = 0, frames = 0, sum = 0; renderer.setAnimationLoop(now => { const gap = now - last, dt = Math.min(.05, gap / 1000); if (gap < 500) { frames++; sum += gap; } last = now; if (sum > 1000) { W.__fps = Math.round(frames * 1000 / sum); W.__guard = { ratio, grass }; frames = sum = 0; if (!document.hidden) guard(W.__fps); } ground.short += (grass - ground.short) * Math.min(1, dt * .8); walk.update(dt); hero?.update(dt, walk);
    if (home) { camera.position.set(...home.view.pos); camera.lookAt(...home.view.look); try { home.update?.(t, dt, hero); } catch (e) { wrong('start screen', e); home = null; walk.on = true; } }
    else if (glide > 0) { glide = Math.max(0, glide - dt / 2.4); const k = glide * glide * (3 - 2 * glide), fov = 56 + ((views['meadow.main']?.fov ?? 52) - 56) * k; camera.position.lerp(eye0, k); camera.quaternion.slerp(turn0, k); if (Math.abs(camera.fov - fov) > .01) { camera.fov = fov; camera.updateProjectionMatrix(); } }
    if (!home && viewer) try { viewer.update(dt); } catch (e) { wrong('viewer', e); viewer.close(true); }
    if ((wait -= dt) < 0) { wait = .4; let m: Mood = 'day', best = 1e9; for (const s of Object.values(PLACES)) { const d = Math.hypot(walk.pos.x - s.x, walk.pos.z - s.z) / s.r; if (d < 1.05 && d < best) { best = d; m = s.mood; } } if (walk.pos.y < ctx.height(walk.pos.x, walk.pos.z) - 5) m = 'cave';
 if (m !== mood || ctx.sky.mood !== m) { mood = m; ctx.sky.set(m, 3.2); } } step(dt, walk.pos); });
  el('load').classList.add('gone'); setTimeout(() => el('help').style.opacity = '0', 9000); W.__done = soon === order.length; W.__ready = true;
  if (soon < order.length) rest_ = (async () => {
    for (const n of order.slice(soon)) {
      await pause(); const added = await build(n); lamps();
      for (const o of added) await renderer.compileAsync(o, camera, scene).catch(() => {});
    }
    await pause(); try { ctx.plants.finish(); ground.remask(); } catch (e) { wrong('plants', e); }
    W.__done = true;
  })();
}
function smaller(model: THREE.Object3D) {
  const done = new Set<THREE.Texture>();
  model.traverse(o => { for (const m of ([] as any[]).concat((o as THREE.Mesh).material || [])) for (const t of [m.normalMap, m.aoMap, m.roughnessMap] as (THREE.Texture | null)[]) { const i = t?.image as HTMLImageElement | undefined; if (!t || !i || done.has(t) || !(i.width > 512)) continue; done.add(t); const c = document.createElement('canvas'); c.width = i.width / 2; c.height = i.height / 2; c.getContext('2d')!.drawImage(i, 0, 0, c.width, c.height); t.dispose(); t.image = c; t.needsUpdate = true; } });
}
start().catch(e => { wrong('start', e); el('step').textContent = 'Something broke: ' + (e?.message || e); W.__ready = true; });
