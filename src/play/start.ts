import * as THREE from 'three';
import type { Ctx, V3, View } from '../core/ctx';
import type { Hero } from './karam';
import meadow, { START } from '../places/meadow';

export interface Start {
  view: View;
  hero: [number, number, number];
  update?(t: number, dt: number, hero?: Hero): void;
  close(): void;
}
export interface StartDo { play(): void; places(): void; quality(q: 0 | 1): void }

type Name = 'play' | 'places' | 'settings';
const CSS = `
.sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
.wood, .home #list { position: fixed; left: 50%; top: 50%; transform: translate(-50%, -50%); z-index: 5; box-sizing: border-box; width: min(320px, calc(100vw - 32px)); max-height: calc(100dvh - 24px); overflow: auto; padding: 16px 16px 18px; border: 4px solid #4a2210; border-radius: 22px; color: #fff3d6; text-align: center;
  background: repeating-linear-gradient(176deg, #0000 0 11px, #00000022 11px 13px, #0000 13px 29px, #ffd88a1f 29px 33px), linear-gradient(#c47b36, #96521f); box-shadow: inset 0 3px 0 #ffd99a80, inset 0 -6px 0 #0000002e, 0 12px 34px #0007; }
.wood h2 { margin: 0 0 12px; font-size: 26px; text-shadow: 0 3px 0 #4a2210; } .wood p { margin: 0 0 8px; font-weight: 700; text-shadow: 0 2px 0 #4a2210; }
.wood .two { display: flex; gap: 10px; margin-bottom: 16px; } .wood .two button { flex: 1; }
.wood button, .home #ui #list button { min-height: 44px; padding: 0 18px; border: 3px solid #4a2210; border-radius: 14px; font: 800 17px/1 ui-rounded, "SF Pro Rounded", system-ui, sans-serif; color: #fff3d6; background: linear-gradient(#8a4a20, #6c3614); box-shadow: inset 0 2px 0 #ffd99a55; cursor: pointer; }
.wood button[aria-pressed=true], .home #ui #list button[aria-current=true], .home #ui #list button:hover, .wood button:hover { background: linear-gradient(#ffd25a, #f09a1e); color: #4a1c06; }
.wood button:focus-visible, .home #ui #list button:focus-visible { outline: 3px solid #fff6d8; outline-offset: 2px; }
.home #list { display: grid; gap: 7px; } .home #list[hidden] { display: none; }`;

export function startScreen(ctx: Ctx, todo: StartDo): Start | null {
  const sign = START.sign; if (!sign) return null;
  const cam = ctx.camera, canvas = ctx.renderer.domElement, [hx, hz] = START.hero, hy = START.heroY, at = START.at;
  const view: View = { pos: [...START.pos], look: [...START.look], fov: START.fov, mood: 'meadow' };

  const page = document.createElement('div'); page.id = 'start'; document.body.append(page);
  const style = document.createElement('style'); style.textContent = CSS; page.append(style);
  const hidden = document.createElement('nav'); hidden.className = 'sr'; hidden.setAttribute('aria-label', 'Nothing Missing But You'); page.append(hidden);
  let keyboard = false, over: Name | '' = '', playing = false, open: HTMLElement | null = null;
  const list = () => document.getElementById('list'), buttons = {} as Record<Name, HTMLButtonElement>;
  const shut = () => { if (open) { open.remove(); open = null; buttons.settings.focus({ preventScroll: true }); } const l = list(); if (l && !l.hidden) l.hidden = true; };
  const settings = () => {
    if (open) return shut(); const l = list(); if (l) l.hidden = true;
    const q = new URLSearchParams(location.search).get('q'), now = q === null ? (matchMedia('(pointer: coarse)').matches ? 0 : 1) : +q ? 1 : 0;
    const panel = open = document.createElement('div'); panel.className = 'wood'; panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-label', 'Settings');
    panel.innerHTML = '<h2>Settings</h2><p id="pics">Pictures</p><div class="two" role="group" aria-labelledby="pics"></div>';
    for (const [word, value] of [['Fine', 1], ['Fast', 0]] as const) { const b = document.createElement('button'); b.textContent = word; b.setAttribute('aria-pressed', String(now === value)); b.onclick = () => now === value ? shut() : todo.quality(value); panel.lastElementChild!.append(b); }
    const close = document.createElement('button'); close.textContent = 'Close'; close.onclick = shut; panel.append(close); page.append(panel);
    if (keyboard) (panel.querySelector('[aria-pressed=true]') as HTMLElement).focus();
  };
  const back = document.createElement('button'); back.textContent = 'Back'; back.onclick = () => { shut(); buttons.places.focus({ preventScroll: true }); };
  const act = (n: Name) => {
    if (n === 'play') { playing = true; shut(); todo.play(); return; }
    if (n === 'settings') return settings();
    const l = list(); if (l && !l.hidden) return shut(); if (open) shut(); todo.places(); const nav = list(); if (nav) { nav.append(back); if (keyboard) (nav.firstElementChild as HTMLElement)?.focus(); }
  };
  for (const [n, word] of [['play', 'Play'], ['places', 'Places'], ['settings', 'Settings']] as const) { const b = buttons[n] = document.createElement('button'); b.textContent = word; b.onclick = () => act(n); hidden.append(b); }
  buttons.play.focus({ preventScroll: true });

  const key = (e: KeyboardEvent) => {
    if (e.code === 'Escape') { shut(); return; }
    if (['Tab', 'ArrowUp', 'ArrowDown', 'Enter', 'Space'].includes(e.code)) keyboard = true;
    if (e.code === 'Space') e.stopPropagation();
    if (e.code === 'Enter' && document.activeElement === document.body && !open) act('play');
    if ((e.code === 'ArrowUp' || e.code === 'ArrowDown') && !open && list()?.hidden !== false) { e.preventDefault(); e.stopPropagation(); const all = [buttons.play, buttons.places, buttons.settings], i = all.indexOf(document.activeElement as HTMLButtonElement); all[i < 0 ? 0 : (i + (e.code === 'ArrowDown' ? 1 : 2)) % 3].focus({ preventScroll: true }); }
  };
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), mouse = { x: -1e4, y: -1e4, seen: 0 }, meshes = sign.boards.map(b => b.mesh);
  const hit = (e: PointerEvent): Name | '' => { const r = canvas.getBoundingClientRect(); ndc.set((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2); cam.updateMatrixWorld(); sign.group.updateMatrixWorld(true); ray.setFromCamera(ndc, cam); const h = ray.intersectObjects(meshes, false)[0]; return h ? sign.boards.find(b => b.mesh === h.object)!.name : ''; };
  let down: { n: Name | ''; x: number; y: number } | null = null, release = 0;
  const point = (e: PointerEvent) => {
    if (e.target !== canvas) return; e.stopPropagation();
    mouse.x = e.clientX; mouse.y = e.clientY; mouse.seen = 1.2; keyboard = false; clearTimeout(release);
    if (e.type === 'pointerdown') { over = hit(e); down = { n: over, x: e.clientX, y: e.clientY }; }
    else if (e.type === 'pointermove') { over = hit(e); canvas.style.cursor = over ? 'pointer' : ''; }
    else { const n = hit(e), was = down; down = null; if (e.pointerType !== 'mouse') release = window.setTimeout(() => over = '', 260);
      if (e.type === 'pointerup' && was && Math.hypot(e.clientX - was.x, e.clientY - was.y) < 16) { if (n && n === was.n) act(n); else if (!n) shut(); } }
  };
  const kinds = ['pointerdown', 'pointermove', 'pointerup', 'pointercancel'] as const;
  addEventListener('keydown', key, true); for (const k of kinds) addEventListener(k, point, true);

  let aspect = 0, upright = false, face = START.hero[2];
  const sg = sign.group, scale0 = sg.scale.x, turn0 = sg.rotation.y;
  const home = () => { sg.position.copy(sign.at); sg.rotation.y = turn0; sign.rack.position.copy(sign.rackAt); sign.rack.scale.setScalar(1); sign.arm.visible = true; sign.foot.position.y = 0; };
  const fit = () => {
    aspect = cam.aspect; upright = aspect < 1.15; let fov = START.fov; home();
    if (!upright) {
      const shift = Math.min(.21, Math.max(0, .75 - aspect * .4877)), [fx, fz] = [START.look[0] - START.pos[0], START.look[2] - START.pos[2]];
      view.pos = [...START.pos]; view.look = [START.look[0] + fz * shift, START.look[1], START.look[2] - fx * shift];
    } else {
      fov = 64; const tan = Math.tan(fov * Math.PI / 360), d = Math.max(3, .76 / (tan * aspect) - .12), eye = hy + 1.65 + (d - 3) * .1;
      const [px, pz] = at(2.4 - d, .49), [lx, lz] = at(2.4 - d + 10, .49), [sx, sz] = at(2.52, .49);
      view.pos = [px, eye, pz]; view.look = [lx, eye, lz];
      sg.position.set(sx, hy + 2.27, sz); sg.rotation.y = START.yaw; sign.foot.position.y = -(sg.position.y - sign.at.y) / scale0;
      sign.rack.position.set(-.55 / scale0, -1.02 / scale0, .12); sign.rack.scale.setScalar(.62); sign.arm.visible = false;
    }
    view.fov = fov; meadow.views.main.fov = fov; if (cam.fov !== fov) { cam.fov = fov; cam.updateProjectionMatrix(); }
    face = Math.atan2(hx - view.pos[0], hz - view.pos[2]);
    cam.position.set(...view.pos); cam.lookAt(...view.look);
  };
  fit();

  const lift = sign.boards.map(() => 0), base = sign.boards.map(b => b.mesh.scale.x), v = new THREE.Vector3();
  let met = 0, next = 9, turn = 0, flee = 0, closed = false;
  return {
    view, hero: START.hero,
    update(t, dt, hero) {
      if (cam.aspect !== aspect) fit();
      if (hero) {
        hero.model.rotation.y = face + Math.PI;
        if (met >= 0) { met += dt; if (met > .5) { met = -1; next = 6; hero.play('Wave', false); } }
        else if ((next -= dt) < 0) { next = 8 + Math.random() * 4; hero.play(['Look around calmly', 'Look around', 'Look around calmly', 'Wave'][turn++ % 4], false); }
      }
      const focus = keyboard ? (Object.keys(buttons) as Name[]).find(n => buttons[n] === document.activeElement) : undefined;
      sign.boards.forEach((b, i) => {
        const on = b.name === over || b.name === focus ? 1 : 0; lift[i] += (on - lift[i]) * Math.min(1, dt * 12); const k = lift[i];
        b.mesh.position.set(b.home.x, b.home.y + .012 * k, b.home.z + .055 * k); b.mesh.scale.setScalar(base[i] * (1 + .045 * k)); b.material.emissiveIntensity = .2 + k * (.2 + Math.sin(t * 5) * .03);
      });
      sg.updateMatrixWorld(); v.copy(sign.lampAt).applyMatrix4(sg.matrixWorld).project(cam);
      mouse.seen -= dt; const near = mouse.seen > 0 && Math.hypot((v.x + 1) / 2 * canvas.clientWidth - mouse.x, (1 - v.y) / 2 * canvas.clientHeight - mouse.y) < 90;
      flee += ((near ? 1 : 0) - flee) * Math.min(1, dt * (near ? 3.5 : 1.2));
      sign.lamp.position.set(sign.lampAt.x + flee * (.07 + Math.cos(t * 2.7) * .12), sign.lampAt.y + Math.sin(t * 2.3) * .014 + flee * (.2 + Math.sin(t * 3.9) * .06), sign.lampAt.z + flee * .1);
    },
    close() {
      if (closed) return; closed = true; clearTimeout(release);
      removeEventListener('keydown', key, true); for (const k of kinds) removeEventListener(k, point, true);
      canvas.style.cursor = ''; back.remove(); page.remove();
      sign.boards.forEach((b, i) => { b.mesh.position.copy(b.home); b.mesh.scale.setScalar(base[i]); b.material.emissiveIntensity = .2; });
      const from = sg.position.clone(); home(); const to = sg.position.clone(); if (upright) sg.position.copy(from);
      const walk = (window as any).walk, was = walk?.face ?? 0, away = START.yaw, turnBy = Math.atan2(Math.sin(away - face), Math.cos(away - face));
      if (playing && walk) { walk.place(walk.pos.x, walk.pos.z, away, walk.pos.y); walk.face = face; } else if (walk) walk.face = was;
      let s = 0, then = performance.now();
      const step = (now: number) => {
        s = Math.min(1, s + Math.min(.05, (now - then) / 1000) / .7); then = now; const k = s * s * (3 - 2 * s);
        if (upright) { sg.position.lerpVectors(from, to, k); sign.foot.position.y = (to.y - sg.position.y) / scale0; }
        if (playing && walk && walk.speed < .05) walk.face = face + turnBy * k;
        if (s < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    },
  };
}
