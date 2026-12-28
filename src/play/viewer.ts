import * as THREE from 'three';
import type { Ctx } from '../core/ctx';
import type { Hero } from './karam';
import type { Walk } from './walk';

export interface Viewer {  update(dt: number): void; close(atOnce?: boolean): void }

const MOVES: Record<string, string[]> = {
  'Walk and run': ['Idle', 'Walk', 'Walk happily', 'Walk, holding his hat', 'Walk, carrying', 'Walk backwards', 'Sneak', 'Run', 'Run fast', 'Jump', 'Jump while running', 'Roll', 'Turn left', 'Turn right', 'Turn round'],
  'Talk and feel': ['Wave', 'Greet with his hat', 'Shake hands', 'Hug', 'Talk 1', 'Talk 2', 'Listen', 'Whisper a secret', 'Think', 'Point', 'Nod yes', 'Shake the head no', 'Shrug', 'Shout', 'Laugh', 'Excited', 'Surprised', 'Sad', 'Sigh', 'Yawn'],
  'Look': ['Look around', 'Look around calmly', 'Look up', 'Look over the shoulder', 'Look at his hands', 'Look at his shirt'],
  'Hands and things': ['Open a door', 'Open a lid', 'Press a button', 'Take from a table', 'Take from above', 'Pick up from the ground', 'Put down', 'Put in the backpack', 'Search his pockets', 'Give something', 'Hold in both arms', 'Hold up the silver ear', 'Read a letter', 'Write on the door', 'Rub with his hand', "Turn the radio's handle", 'Pull leaves away', 'Shake a tree', 'Throw'],
  'Climb': ['Climb a ladder', 'Climb over the top', 'Hold the ladder'],
  'On a chair': ['Sit down', 'Sit on a chair', 'Talk, sitting', 'Drink tea', 'Work with his hands', 'Clap', 'Stand up'],
  'On the ground': ['Kneel down', 'Kneel', 'Stand up from kneeling', 'Sit down on the ground', 'Sit on the floor', 'Sit with his arms round his knees', 'Sit with his hand on his mouth', 'Eat the bread', 'Tie his shoes', 'Reach out and stop', 'Get up from the floor'],
  'Bed': ['Lie down', 'Sleep', 'Wake up', 'Get up from bed'],
};
const FACES: Record<string, string[]> = {
  'Happy': ['calm', 'kind', 'happy', 'joy', 'laugh', 'love', 'proud', 'touched', 'cheeky', 'sneaky'],
  'Sad and afraid': ['sad', 'lonely', 'sigh', 'worried', 'scared', 'stubborn', 'angry', 'no'],
  'Curious': ['surprised', 'wonder', 'curious', 'listen', 'thinking', 'shrug'],
  'Busy': ['focus', 'careful', 'effort', 'shout', 'sip', 'chew', 'down'],
  'Tired': ['sleepy', 'yawn', 'sleep'],
};
const WORDS: Record<string, string> = { no: 'refusing', effort: 'working hard', focus: 'busy with something', sip: 'drinking', chew: 'chewing', down: 'looking down', sleep: 'asleep', yawn: 'yawning', shout: 'shouting', shrug: 'no idea', sigh: 'sighing', listen: 'listening', laugh: 'laughing', love: 'hugging', joy: 'full of joy' };

const CSS = `
#show { position: fixed; z-index: 3; left: max(16px, env(safe-area-inset-left)); top: calc(max(16px, env(safe-area-inset-top)) + 54px); bottom: max(16px, env(safe-area-inset-bottom)); width: min(290px, 42vw); display: flex; flex-direction: column; gap: 10px; padding: 12px; border-radius: 22px; background: #12332de6; color: #fff3d6; opacity: 0; transform: translateX(-16px); transition: opacity .25s, transform .25s; }
#show.in { opacity: 1; transform: none; }
#show button { font: 600 15px/1.2 ui-rounded, "SF Pro Rounded", system-ui, sans-serif; color: inherit; border: 0; border-radius: 14px; background: none; min-height: 44px; padding: 0 14px; text-align: left; cursor: pointer; flex: none; }
#show .two { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; } #show .two button { text-align: center; padding: 0 6px; background: #ffffff1c; }
#show .two button[aria-selected=true] { background: #fff3d6; color: #12332d; } #show small { font-size: 13px; opacity: .7; margin-left: 4px; }
#show .rows { flex: 1; min-height: 0; overflow: auto; overscroll-behavior: contain; touch-action: pan-y; display: flex; flex-direction: column; scrollbar-width: thin; scrollbar-color: #fff3d655 transparent; }
#show h3 { margin: 16px 14px 4px; font-size: 13px; font-weight: 600; opacity: .75; } #show h3:first-child { margin-top: 4px; }
#show .rows button:hover, #show .two button:not([aria-selected=true]):hover { background: #ffffff30; } #show .rows button[aria-current=true] { background: #f0b43c; color: #2c1a08; }
#show button:focus-visible { outline: 3px solid #f0b43c; outline-offset: -3px; } #show .rows button[aria-current=true]:focus-visible { outline-color: #fff3d6; }
.show #help, .show #list { display: none; }
@media (orientation: portrait) and (max-width: 700px) { #show { left: 12px; right: 12px; top: auto; bottom: max(12px, env(safe-area-inset-bottom)); width: auto; height: 42dvh; transform: translateY(16px); } }
@media (prefers-reduced-motion: reduce) { #show { transition: none; } }`;

export function openViewer(ctx: Ctx, walk: Walk, hero: Hero, closed: () => void): Viewer {
  const cam = ctx.camera, root = document.documentElement, was = { dist: walk.dist, pitch: walk.pitch, fov: cam.fov };
  let hips!: THREE.Object3D, eyes: THREE.Object3D[] = []; hero.model.traverse(o => { if (o.name.endsWith('Hips')) hips = o; if (o.name.endsWith('LeftEye') || o.name.endsWith('RightEye')) eyes.push(o); });
  const known = new Set(Object.values(MOVES).flat()), rest = hero.names.filter(n => !known.has(n)), moves = rest.length ? { ...MOVES, More: rest } : MOVES;

  const page = document.createElement('aside'); page.id = 'show'; page.setAttribute('aria-label', 'Karam: his moves and his faces'); const style = document.createElement('style'); style.textContent = CSS;
  const make = (word: string, press: () => void, more = '') => { const b = document.createElement('button'); b.type = 'button'; b.textContent = word; if (more) { const s = document.createElement('small'); s.textContent = more; b.append(s); } b.onclick = press; return b; };
  const div = (c: string, ...kids: HTMLElement[]) => { const d = document.createElement('div'); d.className = c; d.append(...kids); return d; };
  const count = (g: Record<string, string[]>) => String(Object.values(g).flat().length), big = (s: string) => s[0].toUpperCase() + s.slice(1);
  let tab: 'moves' | 'faces' = 'moves', playing: Promise<unknown> = Promise.resolve(), run = 0;
  const tabs = { moves: make('Moves', () => open('moves'), count(moves)), faces: make('Faces', () => open('faces'), count(FACES)) }, list = div('rows'), all = make('Play all', () => run ? stop() : playAll()), top = div('two', tabs.moves, tabs.faces);
  top.setAttribute('role', 'tablist'); for (const b of Object.values(tabs)) b.setAttribute('role', 'tab'); page.append(top, list, div('two', all, make('Close', () => close()))); document.head.append(style); document.body.append(page); root.classList.add('show'); page.offsetWidth; page.classList.add('in');

  const button = document.getElementById('karam'); button?.setAttribute('aria-expanded', 'true');
  const mark = (b: HTMLElement | null) => { for (const o of list.querySelectorAll('[aria-current]')) o.removeAttribute('aria-current'); b?.setAttribute('aria-current', 'true'); };
  const wait = (s: number) => new Promise(r => setTimeout(r, s * 1000));
  const show = (b: HTMLButtonElement, once = false) => {
    mark(b); const n = b.dataset.n!; if (tab === 'moves') { playing = once ? hero.play(n, false) : hero.play(n); return; }
    hero.face.hush(); if (n === '*talk') { hero.face.feel(''); playing = hero.face.say('Hello! My name is Karam. Come, I want to show you my village!'); } else if (n === '*blink' || n === '*wink') { hero.face.feel(''); n === '*wink' ? hero.face.wink() : hero.face.blink(); playing = wait(1); } else { hero.face.feel(n); playing = wait(1.7); }
  };
  const stop = () => { run = 0; all.textContent = 'Play all'; };
  const playAll = async () => {
    const me = run = Math.random(), rows = [...list.querySelectorAll('button')] as HTMLButtonElement[], at = rows.findIndex(b => b.hasAttribute('aria-current')); all.textContent = 'Stop';
    for (const b of rows.slice(at < 0 || at === rows.length - 1 ? 0 : at)) { b.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); show(b, true); await Promise.race([playing, wait(12)]); await wait(tab === 'moves' ? .5 : .1); if (run !== me) return; }
    stop();
  };
  const open = (t: 'moves' | 'faces') => {
    stop(); tab = t; for (const [k, b] of Object.entries(tabs)) b.setAttribute('aria-selected', String(k === t)); hero.face.hush(); hero.face.feel(''); if (hero.now() !== 'Idle') hero.play('Idle', t === 'faces'); list.replaceChildren(); list.scrollTop = 0;
    const line = (word: string, n: string) => { const b = make(word, () => { stop(); show(b); }); b.dataset.n = n; list.append(b); };
    for (const [g, names] of Object.entries(t === 'moves' ? moves : FACES)) { const h = document.createElement('h3'); h.textContent = g; list.append(h); for (const n of names) line(t === 'moves' ? (n === 'Idle' ? 'Stand' : n) : big(WORDS[n] ?? n), n); }
    if (t === 'faces') { const h = document.createElement('h3'); h.textContent = 'Eyes and mouth'; list.append(h); line('Talk', '*talk'); line('Blink', '*blink'); line('Wink', '*wink'); }
  };

  const key = (e: KeyboardEvent) => {
    if (e.code === 'Escape' || ['KeyW', 'KeyA', 'KeyS', 'KeyD'].includes(e.code)) { close(); return; }
    const step = e.code === 'ArrowDown' ? 1 : e.code === 'ArrowUp' ? -1 : 0; if (step) { const rows = [...list.querySelectorAll('button')], i = rows.findIndex(b => b.hasAttribute('aria-current')), b = rows[Math.min(rows.length - 1, Math.max(0, i + step))]; b.focus({ preventScroll: true }); b.scrollIntoView({ block: 'nearest' }); b.click(); }
    else if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') open(e.code === 'ArrowLeft' ? 'moves' : 'faces');
    else if (!page.contains(e.target as Node) || !['Space', 'Enter', 'Tab'].includes(e.code)) return;
    e.stopPropagation(); if (e.code.startsWith('Arrow')) e.preventDefault();
  };
  addEventListener('keydown', key, true);

  walk.on = false; walk.speed = 0; walk.dist = 3.3; walk.pitch = .07;
  const ray = new THREE.Raycaster(), others = ctx.scene.children.filter(o => o.visible && !hero.model.getObjectById(o.id)); ray.near = .35; ray.camera = cam; ray.layers.mask = cam.layers.mask;
  const clear = (yaw: number) => { const sx = Math.cos(yaw), sz = -Math.sin(yaw), { x, y, z } = walk.pos, eye = new THREE.Vector3(x + Math.sin(yaw) * walk.dist, y + .9, z + Math.cos(yaw) * walk.dist), from = new THREE.Vector3(), to = new THREE.Vector3();
    return ([[0, 1.2], [0, .7], [0, .3], [.3, .85], [-.3, .85]] as const).every(([side, up]) => { from.set(x + sx * side, y + up, z + sz * side); to.subVectors(eye, from); ray.far = to.length(); ray.set(from, to.normalize()); return !ray.intersectObjects(others, true).some(h => !(h.object as THREE.Points).isPoints); }); };
  try { walk.yaw += [0, .5, -.5, 1, -1, 1.5, -1.5, 2.1, -2.1, Math.PI].find(a => clear(walk.yaw + a)) ?? 0; } catch {  }
  const want = walk.yaw + Math.PI - .3;
  let k = 0, mix = 0, turn = 1.6, leaving = false, over = false, fresh = true; const aim = new THREE.Vector3(), goal = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), p0 = new THREE.Vector3(), q0 = new THREE.Quaternion();
  const finish = () => { if (over) return; over = true; page.remove(); style.remove(); cam.fov = was.fov; cam.updateProjectionMatrix(); closed(); };
  const close = (atOnce = false) => {
    if (!leaving) { leaving = true; stop(); button?.setAttribute('aria-expanded', 'false'); removeEventListener('keydown', key, true); root.classList.remove('show'); page.classList.remove('in'); hero.face.hush(); hero.face.feel(''); if (hero.now() !== 'Idle') hero.play('Idle', false); walk.dist = was.dist; walk.pitch = was.pitch; walk.yaw = walk.face; walk.on = true; }
    if (atOnce) finish();
  };
  open('moves');
  return {
    close,
    update(dt) {
      if (over) return; k = Math.min(1, Math.max(0, k + (leaving ? -dt : dt) / .8)); if (leaving && k <= 0) return finish(); const s = k * k * (3 - 2 * k);
      if (turn > 0 && !leaving) { turn -= dt; const d = want - walk.face; walk.face += Math.atan2(Math.sin(d), Math.cos(d)) * Math.min(1, dt * 6); }
      mix += ((tab === 'faces' ? 1 : 0) - mix) * Math.min(1, dt * 5); const tall = innerHeight > innerWidth, fov = 42 - 14 * mix, dist = walk.dist * (1 - .54 * mix) * (tall ? 1.9 - .5 * mix : 1);
      if (!leaving) {
        hips.getWorldPosition(a); a.y = walk.pos.y + .68; b.set(0, 0, 0); for (const e of eyes) b.add(e.getWorldPosition(goal)); b.multiplyScalar(1 / Math.max(1, eyes.length)); b.y -= .01;
        goal.lerpVectors(a, b, mix); fresh ? aim.copy(goal) : aim.lerp(goal, Math.min(1, dt * 7)); fresh = false;
      }
      p0.copy(cam.position); q0.copy(cam.quaternion); const c = Math.cos(walk.pitch), far = leaving ? dist : walk.room(aim.x, aim.y, aim.z, walk.pitch, dist);
      if (!leaving) { goal.set(aim.x + Math.sin(walk.yaw) * c * far, aim.y + Math.sin(walk.pitch) * far, aim.z + Math.cos(walk.yaw) * c * far); last.p.copy(goal); cam.position.copy(goal); cam.lookAt(aim);
        const r = page.getBoundingClientRect(), t = Math.tan(fov * Math.PI / 360) / (innerHeight / 2); if (tall && r.width > innerWidth * .6) cam.rotateX(-Math.atan((innerHeight - r.top - 60) / 2 * t)); else cam.rotateY(Math.atan(r.right / 2 * t)); last.q.copy(cam.quaternion); last.f = fov; }
      cam.position.lerpVectors(p0, last.p, s); cam.quaternion.slerpQuaternions(q0, last.q, s); cam.fov = was.fov + (last.f - was.fov) * s; cam.updateProjectionMatrix();
    },
  };
}
const last = { p: new THREE.Vector3(), q: new THREE.Quaternion(), f: 42 };
