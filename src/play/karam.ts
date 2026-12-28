import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { Ctx } from '../core/ctx';
import type { Walk } from './walk';
import { loadFace, type Face } from './face';

interface Note { frames: number; loop: boolean; speed: number;  goes?: number[] }
export interface Hero { model: THREE.Object3D; update(dt: number, w: Walk): void;  play(name: string, loop?: boolean): Promise<void>; names: string[];  now(): string;  face: Face }

async function motions(url: string): Promise<THREE.AnimationClip[]> {
  const b = await fetch(url).then(r => r.arrayBuffer()), n = new DataView(b).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))) as { bones: string[]; list: { n: string; d: number; t: number[] }[] }, base = 4 + n;
  return h.list.map(m => { const tracks: THREE.KeyframeTrack[] = []; for (let i = 0; i < m.t.length; i += 4) { const [bone, place, k, at] = m.t.slice(i, i + 4), name = THREE.PropertyBinding.sanitizeNodeName(h.bones[bone]), time = (o: number) => Float32Array.from(new Uint16Array(b.slice(o, o + k * 2)), f => f / 30);
    if (place) tracks.push(new THREE.VectorKeyframeTrack(name + '.position', time(base + at + k * 12), new Float32Array(b.slice(base + at, base + at + k * 12)))); else { const q = Float32Array.from(new Int16Array(b.slice(base + at + k * 2, base + at + k * 10)), v => v / 32767); for (let j = 0; j < q.length; j += 4) { const l = 1 / Math.hypot(q[j], q[j + 1], q[j + 2], q[j + 3]); q[j] *= l; q[j + 1] *= l; q[j + 2] *= l; q[j + 3] *= l; } tracks.push(new THREE.QuaternionKeyframeTrack(name + '.quaternion', time(base + at), q)); } } return new THREE.AnimationClip(m.n, m.d, tracks); });
}

export async function loadKaram(ctx: Ctx): Promise<Hero> {
  const at = '/karam/', half = ctx.quality ? '' : '_half', tl = new THREE.TextureLoader(), tex = async (n: string, colour = false) => { const t = await tl.loadAsync(at + n + '.webp'); t.flipY = false; t.anisotropy = 4; t.colorSpace = colour ? THREE.SRGBColorSpace : THREE.NoColorSpace; return t; };
  const [gltf, moves, notes, Ac, An, Ao, Bc, Bn, Bo, Sc, So] = await Promise.all([new GLTFLoader().loadAsync(at + 'karam.glb'), motions(at + 'moves.bin'), fetch(at + 'motions.json').then(r => r.json()) as Promise<Record<string, Note>>, tex('A_colour' + half, true), tex('A_normal' + half), tex('A_orm'), tex('B_colour' + half, true), tex('B_normal' + half), tex('B_orm'), tex('skin_colour' + half, true), tex('skin_orm')]);
  const M: Record<string, THREE.Material> = {
    A: new THREE.MeshStandardMaterial({ map: Ac, normalMap: An, aoMap: Ao, roughnessMap: Ao, metalnessMap: Ao, roughness: 1, metalness: 1, vertexColors: true }),
    B: new THREE.MeshStandardMaterial({ map: Bc, normalMap: Bn, aoMap: Bo, roughnessMap: Bo, metalnessMap: Bo, roughness: 1, metalness: 1, vertexColors: true, side: THREE.DoubleSide }),
    skin: new THREE.MeshStandardMaterial({ map: Sc, roughnessMap: So, roughness: 1, side: THREE.DoubleSide }),
  };
  for (const m of [M.A, M.B]) m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= vColor.rgb;');
    if (m === M.A) { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float eye; varying float vEye;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvEye = eye;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vEye;').replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nif ( vEye > .5 ) normal = nonPerturbedNormal;').replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
if ( vEye > .5 ) { vec3 en = normalize( vNormal ), ev = normalize( vViewPosition ); float es = 1.;
  #if NUM_DIR_LIGHTS > 0
  es = clamp( directionalLights[ 0 ].direction.x * 4., -1., 1. );
  #endif
  float g1 = dot( en, normalize( ev + vec3( .17 * es, .135, 0. ) ) ), g2 = dot( en, normalize( ev + vec3( -.12 * es, -.14, 0. ) ) );
  totalEmissiveRadiance += vec3( 1., .98, .95 ) * dot( irradiance, vec3( .3, .55, .15 ) ) * RECIPROCAL_PI * ( 2.6 * smoothstep( .9948, .9966, g1 ) + .55 * smoothstep( .9974, .9992, g2 ) ); }`); } };
  (M.skin as THREE.MeshStandardMaterial).onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nfloat lit = 0.;\n#if NUM_DIR_LIGHTS > 0\n{ float nl = dot( normal, directionalLights[ 0 ].direction ); float w = smoothstep( - .45, .15, nl ) * ( 1. - smoothstep( .1, .6, nl ) ); lit = clamp( directLight.color.r / max( directionalLights[ 0 ].color.r, .001 ), 0., 1. ); reflectedLight.directDiffuse += diffuseColor.rgb * directionalLights[ 0 ].color * vec3( .07, .026, .014 ) * w * mix( .2, 1., lit ); }\n#endif\n{ float deep = smoothstep( .16, .05, diffuseColor.g ); reflectedLight.directSpecular *= 1. - deep; reflectedLight.indirectSpecular *= 1. - deep; }\n// warm blood under the skin: the light of the sky does not turn it olive\n{ vec3 around = reflectedLight.indirectDiffuse / max( diffuseColor.rgb, vec3( .004 ) ); float nv = smoothstep( .0, .32, dot( normal, normalize( vViewPosition ) ) ); reflectedLight.directSpecular *= nv; reflectedLight.indirectSpecular *= nv; reflectedLight.indirectDiffuse = diffuseColor.rgb * mix( around, vec3( dot( around, vec3( .30, .55, .15 ) ) ), .45 ) * vec3( 1.09, .99, .95 ) * ( 1. + .8 * pow( clamp( dot( normal, normalize( vViewPosition ) ), 0., 1. ), 1.6 ) * ( 1. - .75 * lit ) ); }'); };
  const model = gltf.scene, group = new THREE.Group(); group.name = 'Karam'; group.add(model); ctx.scene.add(group);
  model.traverse(o => { const m = o as THREE.SkinnedMesh; if (!m.isMesh) return; const k = Object.keys(M).find(k => m.name === k || m.parent?.name === k || (m.material as THREE.Material)?.name === 'karam ' + k); if (k) m.material = M[k]; if (k === 'A') { const g = m.geometry, J = g.attributes.skinIndex, W = g.attributes.skinWeight, e = new Float32Array(J.count), B = m.skeleton.bones.map(b => b.name.endsWith('Eye')); for (let i = 0; i < J.count; i++) e[i] = B[J.getX(i)] && W.getX(i) > .5 ? 1 : 0; g.setAttribute('eye', new THREE.BufferAttribute(e, 1)); } m.castShadow = m.receiveShadow = true; m.frustumCulled = false; });
  const small = (M.A as THREE.MeshStandardMaterial).clone(); small.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= vColor.rgb;').replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n{ float deep = smoothstep( .30, .10, diffuseColor.g ); reflectedLight.directSpecular *= 1. - deep; reflectedLight.indirectSpecular *= 1. - deep; }'); }; let skin!: THREE.SkinnedMesh; model.traverse(o => { if ((o as THREE.Mesh).material === M.skin) skin = o as THREE.SkinnedMesh; }); const face = await loadFace(at + 'face.bin', skin, small);
  const mixer = new THREE.AnimationMixer(model), acts: Record<string, THREE.AnimationAction> = {};
  const learn = (clips: THREE.AnimationClip[]) => { for (const c of clips) {
    if (notes[c.name]?.loop) { const t = c.tracks.find(t => t.name.endsWith('Hips.position')), n = t ? t.values.length : 0; if (t && n > 3) { const d = [0, 1, 2].map(i => t.values[n - 3 + i] - t.values[i]); if (Math.hypot(...d) > .05) { for (let i = 0; i < n; i++) t.values[i] -= d[i % 3] * t.times[(i / 3) | 0] / c.duration; notes[c.name].goes = d; } } }
    const a = mixer.clipAction(c); if (!notes[c.name]?.loop) a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; acts[c.name] = a; } }; learn(moves);
   const JUMP: Record<string, [number, number]> = { 'Jump': [.78, 1.27], 'Jump while running': [.06, .63] };
  let now = '', still = 0, fly = 0, high = .7, own: { name: string; done: () => void } | null = null;
  let hips!: THREE.Object3D; model.traverse(o => { if (o.name.endsWith('Hips')) hips = o; });
  const key = (name: string, track: string, last = false) => { const t = acts[name].getClip().tracks.find(t => t.name === track); if (!t) return null; const n = t.getValueSize(); return Array.from(last ? t.values.slice(-n) : t.values.slice(0, n)); };
  const way = { x: 0, z: 0, turn: 0, t: 0, d: 0 }, q0 = new THREE.Quaternion(), q1 = new THREE.Quaternion();
  const carry = (next: string, fade: number) => {
    const p = key(next, hips.name + '.position'), q = key(next, hips.name + '.quaternion'); if (!p || !q || !(fade > 0)) return;
    let dx = hips.position.x - p[0], dz = hips.position.z - p[2]; if (Math.hypot(dx, dz) < .12) dx = dz = 0;
    let turn = 0; if (/^Turn (left|right|round)$/.test(now)) { q1.copy(hips.quaternion).multiply(q0.fromArray(q).invert()); turn = 2 * Math.atan2(q1.y, q1.w); turn = Math.atan2(Math.sin(turn), Math.cos(turn)); }
    const r = group.rotation.y, c = Math.cos(r), s = Math.sin(r); Object.assign(way, { x: dx * c + dz * s, z: dz * c - dx * s, turn, t: 0, d: dx || dz || turn ? fade : 0 });
  };
  const CALM = ['Idle', 'Sit on a chair', 'Sit on the floor', 'Sit with his arms round his knees', 'Kneel', 'Sleep'], after: Record<string, string> = {};
  const calmAfter = (name: string) => after[name] ??= (() => {
    const low = (key(name, hips.name + '.position', true)?.[1] ?? 0) - (key('Idle', hips.name + '.position')?.[1] ?? 0); if (low > -.2) return 'Idle';
    let best = 'Idle', least = 1e9; for (const c of CALM.slice(1)) { if (!acts[c]) continue; let far = 0;
      for (const b of ['Hips', 'LeftUpLeg', 'RightUpLeg', 'LeftLeg', 'RightLeg']) { const t = hips.name.replace('Hips', b) + '.quaternion', x = key(name, t, true), y = key(c, t); if (x && y) far += 2 * Math.acos(Math.min(1, Math.abs(x[0] * y[0] + x[1] * y[1] + x[2] * y[2] + x[3] * y[3]))); }
      const x = key(name, hips.name + '.position', true), y = key(c, hips.name + '.position'); if (x && y) far += Math.abs(x[1] - y[1]) * 12; if (far < least) { least = far; best = c; } }
    return best; })();
  const to = (name: string, fade = .22, start = 0) => { const a = acts[name]; if (!a || now === name) return a; const old = acts[now]; if (old) carry(name, fade); a.reset(); a.time = start; a.setEffectiveWeight(1).setEffectiveTimeScale(1).play(); if (old) old.crossFadeTo(a, fade, false); now = name; return a; };
  let ended = ''; to('Idle', 0); mixer.addEventListener('finished', e => { if (e.action !== acts[now]) return; if (own) { const done = own.done; own = null; ended = now; done(); } else if (now !== 'Idle' && !now.startsWith('Jump')) to('Idle', .35); });
  let more: Promise<void> | null = null; const all = () => more ??= motions(at + 'motions.bin').then(learn);
  return { model: group, face, names: Object.keys(notes), now: () => now, async play(name, loop = notes[name]?.loop) { if (!acts[name]) await all(); const a = acts[name]; if (!a) return; const n = loop ? Infinity : notes[name].loop ? Math.max(1, Math.round(2.2 / a.getClip().duration)) : 1; a.setLoop(n > 1 ? THREE.LoopRepeat : THREE.LoopOnce, n);  own?.done(); still = 0; return new Promise(done => { own = { name, done }; now = now === name ? '' : now; to(name, .3); if (loop) own.done = done; }); },
    update(dt, w) {
      if (ended) { if (!own && ended === now && !w.air) to(calmAfter(now), .45); ended = ''; }
      if (way.d) { const k = Math.min(way.d - way.t, dt) / way.d; way.t += dt; w.pos.x += way.x * k; w.pos.z += way.z * k; w.face += way.turn * k; if (way.t >= way.d) way.d = 0; }
      group.position.copy(w.pos); group.rotation.y = w.face + Math.PI; const v = w.speed;
      if (w.air) { if (!now.startsWith('Jump') || acts[now].getEffectiveTimeScale() !== 0) { fly = 0; high = Math.max(.35, w.vy > 0 ? 2 * w.vy / 12.5 : .5); own?.done(); own = null; const n = v > 2 ? 'Jump while running' : 'Jump'; now === n ? acts[n].reset() : to(n, .09); } fly += dt; const [t0, t1] = JUMP[now], a = acts[now]; a.setEffectiveTimeScale(0); a.time = t0 + (t1 - t0) * Math.min(1, fly / high); still = 0; }
      else { if (now.startsWith('Jump') && !own) { const a = acts[now]; if (a.getEffectiveTimeScale() === 0) { a.setEffectiveTimeScale(1.35); a.time = JUMP[now][1]; } if (v < .25 && a.time > JUMP[now][1] + .42) to('Idle', .3); }
        if (v > .25) { own?.done(); own = null; still = 0; const n = v < 1.75 ? 'Walk' : v < 3.8 ? 'Run' : 'Run fast', a = to(n, now.startsWith('Jump') ? .13 : .2); a?.setEffectiveTimeScale(Math.min(1.9, Math.max(.55, v / (notes[n].speed || 1)))); }
        else if (!own && !now.startsWith('Jump')) { if (now.startsWith('Walk') || now.startsWith('Run')) to('Idle', .28); still += dt; if (still > 11 && now === 'Idle') { still = 0; to(Math.random() < .5 ? 'Look around' : 'Look around calmly', .5)?.setLoop(THREE.LoopOnce, 1); } } }
      mixer.update(dt); const a = acts[now], d = a?.getClip().duration || 1; face.update(dt, now, !a || a.loop === THREE.LoopRepeat || now.startsWith('Jump') ? -1 : a.time / d, ctx.camera.position); } };
}
