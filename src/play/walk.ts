import * as THREE from 'three';
import type { Ctx } from '../core/ctx';
import { HALF, LAKE, SWAMP } from '../core/map';
export class Walk {
  pos = new THREE.Vector3(); face = 0; speed = 0; vy = 0; air = false; yaw = 0; pitch = .16; dist = 3.3; fast = false; jumped = 0; landed = 0; private keys = new Set<string>(); private stick = { x: 0, y: 0 }; private eye = new THREE.Vector3(); private near = 3.3; private fresh = true; private raise = 0; private hold = 0; private camY = 0; on = true;
  constructor(private ctx: Ctx, private dom: HTMLElement, knob: HTMLElement, base: HTMLElement) {
    addEventListener('keydown', e => { if ((e.target as HTMLElement).tagName === 'INPUT') return; this.keys.add(e.code); if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault(); if (e.code === 'Space' && !e.repeat) this.jump(); }); addEventListener('keyup', e => this.keys.delete(e.code)); addEventListener('blur', () => this.keys.clear());
    let look = -1, move = -1, lx = 0, ly = 0, ox = 0, oy = 0; dom.addEventListener('contextmenu', e => e.preventDefault());
    dom.addEventListener('pointerdown', e => { dom.setPointerCapture(e.pointerId); if (e.pointerType === 'touch' && this.on && e.clientX < innerWidth * .5 && move < 0) { move = e.pointerId; ox = e.clientX; oy = e.clientY; base.style.left = ox + 'px'; base.style.top = oy + 'px'; base.classList.add('on'); } else if (look < 0) { look = e.pointerId; lx = e.clientX; ly = e.clientY; } });
    dom.addEventListener('pointermove', e => { if (e.pointerId === move) { const dx = e.clientX - ox, dy = e.clientY - oy, d = Math.hypot(dx, dy), m = Math.min(1, d / 52) / (d || 1); this.stick.x = dx * m; this.stick.y = dy * m; knob.style.transform = `translate(${dx * m * 44}px, ${dy * m * 44}px)`; } else if (e.pointerId === look) { this.yaw -= (e.clientX - lx) * .0052; this.pitch = Math.min(1.1, Math.max(-.5, this.pitch + (e.clientY - ly) * .004)); lx = e.clientX; ly = e.clientY; } });
    const up = (e: PointerEvent) => { if (e.pointerId === move) { move = -1; this.stick.x = this.stick.y = 0; base.classList.remove('on'); knob.style.transform = ''; } if (e.pointerId === look) look = -1; }; dom.addEventListener('pointerup', up); dom.addEventListener('pointercancel', up); dom.addEventListener('wheel', e => { this.dist = Math.min(9, Math.max(1.6, this.dist + e.deltaY * .003)); }, { passive: true });
  }
  drive(x: number, y: number, yaw = this.yaw) { this.stick.x = x; this.stick.y = y; this.yaw = yaw; }
  barred(ax: number, az: number, x: number, z: number, y: number, g: number) {
    const H = this.ctx.height, h = H(x, z); if (Math.abs(g - h) > .02) return false; const h0 = H(ax, az);
    const wet = Math.hypot((x - LAKE.x) / LAKE.rx, (z - LAKE.z) / LAKE.rz) < 1.55 ? LAKE.y : Math.hypot(x - SWAMP.x, z - SWAMP.z) < SWAMP.r * 1.35 ? SWAMP.y : -99; if (h < wet - .1 && h <= h0 + 1e-4) return true;
    if (Math.hypot(x * .98, z) > 292 && Math.hypot(x * .98, z) > Math.hypot(ax * .98, az)) return true;
    const l = Math.hypot(x - ax, z - az); if (l < 1e-5 || Math.abs(this.ctx.solid.stand(ax, az, y, H) - h0) > .05) return false;
    const rise = H(ax + (x - ax) / l * .45, az + (z - az) / l * .45) - h0; return Math.abs(rise) > .5;
  }
  jump() { if (!this.air && this.on) { this.vy = 4.5; this.air = true; this.jumped = performance.now(); } }
  place(x: number, z: number, face = 0, y?: number) { this.pos.set(x, y ?? this.ctx.solid.stand(x, z, 999, this.ctx.height), z); this.face = face; this.yaw = face; this.vy = 0; this.air = false; this.fresh = true; }
  private step(st: number) {
    for (const o of [0, .6, -.6, 1.15, -1.15]) {
      const a = this.face + o, l = st * Math.cos(o), p = { x: this.pos.x - Math.sin(a) * l, z: this.pos.z - Math.cos(a) * l }; this.ctx.solid.push(p, this.pos.y);
      p.x = Math.max(-HALF + 12, Math.min(HALF - 12, p.x)); p.z = Math.max(-HALF + 12, Math.min(HALF - 12, p.z));
      const g = this.ctx.solid.stand(p.x, p.z, this.pos.y, this.ctx.height); if (g - this.pos.y > (this.air ? .4 : .62) || this.barred(this.pos.x, this.pos.z, p.x, p.z, this.pos.y, g)) continue;
      this.pos.x = p.x; this.pos.z = p.z; if (!this.air && g - this.pos.y > .3) this.pos.y = g - .3; return true;
    }
    return false;
  }
  update(dt: number) {
    const k = this.keys, s = this.stick; let x = s.x, y = s.y; if (k.has('KeyW') || k.has('ArrowUp')) y -= 1; if (k.has('KeyS') || k.has('ArrowDown')) y += 1; if (k.has('KeyA') || k.has('ArrowLeft')) x -= 1; if (k.has('KeyD') || k.has('ArrowRight')) x += 1; let m = Math.min(1, Math.hypot(x, y)); this.fast = k.has('ShiftLeft') || k.has('ShiftRight');
    const want = !this.on ? 0 : m < .08 ? 0 : this.fast ? 5 : m < .55 ? 1.2 : 2.8; this.speed += (want - this.speed) * Math.min(1, dt * (want > this.speed ? 7 : 11)); if (m > .08 && this.on) { const a = this.yaw + Math.atan2(-x, -y); let d = a - this.face; d = Math.atan2(Math.sin(d), Math.cos(d)); this.face += d * Math.min(1, dt * 11); if (!s.x && !s.y) this.yaw += -x * dt * .55; }
    if (this.speed > .02) { const n = Math.ceil(this.speed * dt / .12), st = this.speed * dt / n; for (let i = 0; i < n; i++) if (!this.step(st)) break; }
    const g = this.ctx.solid.stand(this.pos.x, this.pos.z, this.pos.y, this.ctx.height); if (this.air) { this.vy -= 12.5 * dt; this.pos.y += this.vy * dt; if (this.pos.y <= g && this.vy < 0) { this.pos.y = g; this.air = false; this.landed = performance.now(); } } else if (this.pos.y - g > .5) { this.air = true; this.vy = 0; } else this.pos.y += (g - this.pos.y) * Math.min(1, dt * 22);
    this.look(dt);
  }
  private look(dt: number) {
    const c = this.ctx.camera; this.camY = this.fresh ? this.pos.y : this.camY + (this.pos.y - this.camY) * Math.min(1, dt * 10);
    const tx = this.pos.x, ty = this.camY + 1.12, tz = this.pos.z, enough = Math.min(this.dist, 1.9); let up = 0, free = this.room(tx, ty, tz, this.pitch);
    for (const p of [.5, .8, 1.1]) { if (free >= enough) break; if (p <= this.pitch) continue; const f = this.room(tx, ty, tz, p); if (f > free + .2) { free = f; up = p - this.pitch; } }
    if (this.fresh) { this.near = free; this.raise = up; this.hold = 0; } else {
      this.hold = free < this.near - .1 || up > this.raise + .05 ? .5 : Math.max(0, this.hold - dt);
      if (free < this.near) this.near += (free - this.near) * Math.min(1, dt * 12); else if (!this.hold) this.near += (free - this.near) * Math.min(1, dt * 2.5);
      if (up > this.raise) this.raise += (up - this.raise) * Math.min(1, dt * 6); else if (!this.hold) this.raise += (up - this.raise) * Math.min(1, dt * 2);
    }
    const p = Math.min(1.15, this.pitch + this.raise), ce = Math.cos(p), e = new THREE.Vector3(tx + Math.sin(this.yaw) * ce * this.near, ty + Math.sin(p) * this.near, tz + Math.cos(this.yaw) * ce * this.near);
    this.fresh ? this.eye.copy(e) : this.eye.lerp(e, Math.min(1, dt * 13)); this.fresh = false; c.position.copy(this.eye); c.lookAt(tx, ty + .12, tz);
  }
  room(tx: number, ty: number, tz: number, pitch: number, reach = this.dist) {
    const ce = Math.cos(pitch), dx = Math.sin(this.yaw) * ce, dy = Math.sin(pitch), dz = Math.cos(this.yaw) * ce; let free = reach;
    for (let d = .4; d < reach + .2; d += .2) { const q = Math.min(d, reach), px = tx + dx * q, py = ty + dy * q, pz = tz + dz * q; if (py < this.ctx.solid.base(px, pz, ty, this.ctx.height) + .28 || this.inside(px, py, pz, false)) { free = Math.max(.6, q - .25); break; } }
    while (free > .8 && this.inside(tx + dx * free, ty + dy * free, tz + dz * free, true)) free -= .2;
    return free;
  }
  private inside(x: number, y: number, z: number, all: boolean) {
    const n = this.ctx.solid.near(x, z);
    for (const b of n.boxes) { if (y < b.y0 || y > Math.min(b.y1, 60) || !all && b.w < .6 && b.d < .6) continue; const dx = x - b.x, dz = z - b.z; if (Math.abs(dx * b.c - dz * b.s) < b.w / 2 + .15 && Math.abs(dx * b.s + dz * b.c) < b.d / 2 + .15) return true; }
    for (const c of n.circles) if ((all || c.r >= .9) && y >= c.y0 && y <= c.y1 && (x - c.x) ** 2 + (z - c.z) ** 2 < (c.r + .15) ** 2) return true;
    return false;
  }
}
