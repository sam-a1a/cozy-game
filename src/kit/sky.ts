import * as THREE from 'three';
import type { Mood, Sky } from '../core/ctx';
import { noise, random } from '../core/terrain';

const GRAIN = /vec2 texelSize = vec2\( 1\.0 \) \/ shadowMapSize;[\s\S]*?\) \* 0\.2;/, TAP = (x: string, y: string) => `uw.${x} * vw.${y} * texture( shadowMap, vec3( base + vec2( u.${x}, v.${y} ), shadowCoord.z ) )`;
if (GRAIN.test(THREE.ShaderChunk.shadowmap_pars_fragment)) THREE.ShaderChunk.shadowmap_pars_fragment = THREE.ShaderChunk.shadowmap_pars_fragment.replace(GRAIN, `vec2 at = shadowCoord.xy * shadowMapSize, inv = 1. / shadowMapSize, base = floor( at + .5 ), st = at + .5 - base; base = ( base - .5 ) * inv;
				vec3 uw = vec3( 4. - 3. * st.x, 7., 1. + 3. * st.x ), vw = vec3( 4. - 3. * st.y, 7., 1. + 3. * st.y );
				vec3 u = vec3( ( 3. - 2. * st.x ) / uw.x - 2., ( 3. + st.x ) / 7., st.x / uw.z + 2. ) * inv.x, v = vec3( ( 3. - 2. * st.y ) / vw.x - 2., ( 3. + st.y ) / 7., st.y / vw.z + 2. ) * inv.y;
				shadow = ( ${['x', 'y', 'z'].flatMap(y => ['x', 'y', 'z'].map(x => TAP(x, y))).join('\n\t\t\t\t\t+ ')} ) / 144.;`);
else console.warn('the shadows are grainy: three.js has changed its way of softening them (kit/sky.ts)');

THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace(/vec3 CustomToneMapping\( vec3 color \)\s*\{[^}]*\}/, `vec3 CustomToneMapping( vec3 color ) {
	vec3 c = pow( clamp( NeutralToneMapping( color ), 0., 1. ), vec3( .4545 ) ); float l = dot( c, vec3( .3, .59, .11 ) ), g = max( 0., c.g - max( c.r, c.b ) );
	c.r += g * .46; c.b += max( 0., l - c.b ) * .38 * ( 1. - smoothstep( .14, .4, c.r - c.g ) ); c.g -= g * .06;
	return pow( c, vec3( 2.2 ) );
}`);

THREE.ShaderChunk.fog_pars_vertex = `
#ifdef USE_FOG
varying vec3 vFogWorld; varying float vCloudy; uniform float fogNear;
float cloudy( vec2 p ) { p += vec2( 190., 361. ); p += 11. * vec2( sin( p.y * .021 + 1.3 ), sin( p.x * .017 + .4 ) ); float n = sin( p.x * .046 + sin( p.y * .031 ) * 1.6 ) * sin( p.y * .052 + sin( p.x * .027 ) * 1.4 ) + .35 * sin( p.x * .113 + p.y * .071 ) * sin( p.y * .127 - p.x * .043 ); return n; }
#endif
`;
THREE.ShaderChunk.fog_vertex = `
#ifdef USE_FOG
vFogWorld = cameraPosition + mvPosition.xyz * mat3( viewMatrix );
vCloudy = mix( 1., mix( 1.10, .36, smoothstep( .06, .52, cloudy( vFogWorld.xz + vFogWorld.y * .8 ) ) ), 1. - smoothstep( .0062, .0085, fogNear ) );
#endif
`;
THREE.ShaderChunk.fog_pars_fragment = `
#ifdef USE_FOG
uniform vec3 fogColor; uniform float fogNear; uniform float fogFar; varying vec3 vFogWorld; varying float vCloudy;
#endif
`;
THREE.ShaderChunk.fog_fragment = `
#ifdef USE_FOG
{ float fogD = distance( vFogWorld, cameraPosition ); float fogA = 1. - exp( - pow( fogD * fogNear, 1.45 ) );
  float fogL = exp( - max( 0., vFogWorld.y - fogFar ) * .035 ); fogA = clamp( fogA * mix( .62, 1.12, fogL ), 0., .97 );
  gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogA ); }
#endif
`;

THREE.ShaderChunk.lights_fragment_begin = THREE.ShaderChunk.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );', 'getDirectionalLightInfo( directionalLight, directLight );\n#ifdef USE_FOG\ndirectLight.color *= vCloudy;\n#endif\n');

export interface Light { top: number; mid: number; low: number; fog: number; thick: number; mistY: number; sun: number; power: number; az: number; el: number; up: number; down: number; amb: number; clouds: number; cloud: number; shade: number; expo: number; stars: number; env: number }
export const MOODS: Record<Mood, Light> = {
  day:    { top: 0x2a86d8, mid: 0x6fc0ee, low: 0xdcebee, fog: 0xb4d3e2, thick: .0044, mistY: 3, sun: 0xffe2ad, power: 5.0, az: 52, el: 39, up: 0xb2c4ff, down: 0x8c8f68, amb: .78, clouds: .53, cloud: 0xffffff, shade: 0xa8c6de, expo: 1.07, stars: 0, env: .45 },
  soft:   { top: 0x5fb2e8, mid: 0xa6d6ec, low: 0xe2ebea, fog: 0xb9cfd4, thick: .0064, mistY: 6, sun: 0xffeed0, power: 3.7, az: 52, el: 43, up: 0xc8def0, down: 0x8f9c66, amb: 1.2, clouds: .66, cloud: 0xfdfdfb, shade: 0xb4cad8, expo: .9, stars: 0, env: .5 },
  meadow: { top: 0x1f74d2, mid: 0x5fb2ee, low: 0xd8ecf4, fog: 0xb5d6ea, thick: .0036, mistY: 6, sun: 0xffe4b0, power: 4.9, az: 70, el: 38, up: 0xacd2ff, down: 0x93a552, amb: .80, clouds: .5, cloud: 0xffffff, shade: 0x9fbedb, expo: 1.05, stars: 0, env: .5 },
  forest: { top: 0x86b4c0, mid: 0xb2cdb8, low: 0xc9d8ba, fog: 0xa4bd9f, thick: .0105, mistY: 6, sun: 0xffe9b4, power: 3.0, az: 292, el: 40, up: 0xbfe0cf, down: 0x7c7a4c, amb: 1.2, clouds: .45, cloud: 0xf4f6ea, shade: 0xb4c8bc, expo: 1, stars: 0, env: .55 },
  swamp:  { top: 0x57465e, mid: 0xa8939c, low: 0xa09a84, fog: 0x66786d, thick: .0155, mistY: .5, sun: 0xffc9a0, power: .85, az: 180, el: 24, up: 0x8f9fb0, down: 0x334446, amb: .95, clouds: .35, cloud: 0xc9a9b0, shade: 0x7b6a80, expo: 1, stars: .25, env: .35 },
  cave:   { top: 0x0a1230, mid: 0x101c44, low: 0x172654, fog: 0x16244e, thick: .0125, mistY: 0, sun: 0xffd98a, power: 1.1, az: 20, el: 70, up: 0x5f7fd8, down: 0x2a2150, amb: .95, clouds: 0, cloud: 0x223366, shade: 0x101c44, expo: 1.05, stars: 0, env: .3 },
  night:  { top: 0x070d22, mid: 0x14224a, low: 0x25365e, fog: 0x1b2a4e, thick: .006, mistY: 4, sun: 0x9db8ff, power: .7, az: 200, el: 50, up: 0x4a64a8, down: 0x1c2436, amb: .8, clouds: .6, cloud: 0x3a4a78, shade: 0x141d3c, expo: 1, stars: 1, env: .3 },
};
const COL = ['top', 'mid', 'low', 'fog', 'sun', 'up', 'down', 'cloud', 'shade'] as const, NUM = ['thick', 'mistY', 'power', 'az', 'el', 'amb', 'clouds', 'expo', 'stars', 'env'] as const;
type Now = Record<(typeof COL)[number], THREE.Color> & Record<(typeof NUM)[number], number>;
const read = (l: Light) => { const o: any = {}; for (const k of COL) o[k] = new THREE.Color(l[k]); for (const k of NUM) o[k] = l[k]; return o as Now; };

function cloudMap(W: number) {
  const H = W / 4, A = new Float32Array(W * H), S = new Float32Array(W * H), rnd = random(31), k = W / 4096, step = (a: number, b: number, v: number) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
  const over = (x: number, y: number, a: number, s: number) => { if (y < 0 || y >= H || a <= 0) return; const i = y * W + ((x % W) + W) % W, n = a + A[i] * (1 - a); S[i] = (s * a + S[i] * A[i] * (1 - a)) / n; A[i] = n; };
  const heap = (cx: number, base: number, w: number, h: number, far: number) => {
    const x0 = Math.floor(cx - w * .72), y0 = Math.floor(base - h * 1.3), bw = Math.ceil(w * 1.44), bh = Math.ceil(h * 1.45), E = new Float32Array(bw * bh), In = new Float32Array(bw * bh), K = 11 / h, seed = rnd() * 99, n = Math.round(26 + w / h * 11), lean = (rnd() - .5) * .7;
    const tall = (t: number) => Math.pow(1 - Math.pow(Math.min(1, Math.abs(t)), 2.3), .8) * (.35 + .95 * noise(t * 2.2 + seed, seed)) * (1 + lean * t);
    const ball = (X: number, Y: number, r: number, front: number) => { const e0 = Math.exp(front * K); for (let y = Math.max(0, Math.floor(Y - r)); y <= Math.min(bh - 1, Y + r); y++) for (let x = Math.max(0, Math.floor(X - r)); x <= Math.min(bw - 1, X + r); x++) { const d2 = (x - X) ** 2 + (y - Y) ** 2; if (d2 >= r * r) continue; const o = y * bw + x; E[o] += Math.exp((Math.sqrt(r * r - d2) + front) * K) - e0; const q = r - Math.sqrt(d2); if (q > In[o]) In[o] = q; } };
    const m = Math.ceil(w / h * 7); for (let i = 0; i <= m; i++) { const t = (i / m * 2 - 1) * .93, r = Math.max(h * .1, tall(t) * h * .47); ball(cx + t * w * .5 - x0, base - r * .8 - y0, r, -h * .25); }
    for (let i = 0; i < n; i++) { const t = rnd() * 2 - 1, e = tall(t), big = i < n * .3, r = h * (big ? .2 + .13 * rnd() : .07 + .1 * rnd()) * (.55 + Math.min(1, e) * .7), up = big ? rnd() * .75 : Math.pow(rnd(), .45); ball(cx + t * w * .5 - x0, base - up * Math.max(0, e * h - r) - r * .35 - y0, r, (1 - up) * r * .8); }
    const Z = new Float32Array(bw * bh); for (let i = 0; i < Z.length; i++) if (In[i] > 0) Z[i] = Math.log(E[i] + Math.exp(-h * .3 * K)) / K + (noise((i % bw) / h * 9 + seed, Math.floor(i / bw) / h * 9) - .5) * h * .035;
    for (let y = 1; y < bh - 1; y++) for (let x = 1; x < bw - 1; x++) { const o = y * bw + x; if (!In[o]) continue; const z = Z[o], dx = ((In[o + 1] ? Z[o + 1] : z) - (In[o - 1] ? Z[o - 1] : z)) * .5, dy = ((In[o + bw] ? Z[o + bw] : z) - (In[o - bw] ? Z[o - bw] : z)) * .5, l = Math.hypot(dx, dy, 1), t = (base - y - y0) / h; let s = (-dx * .4 + dy * .66 + .64) / l; s = .5 + .5 * step(-.15, .8, s); s -= (1 - step(-.02, .62, t)) * .3 + far * .06; const a = Math.min(1, In[o] / (1.6 + far)) * step(-.03, .1, t + (noise(x / h * 7, seed) - .5) * .09); over(x + x0, y + y0, a, s); } };
  for (let i = 0; i < 16; i++) { let x = rnd() * W, y = H * (.05 + rnd() * .5), a = (rnd() - .5) * .2; const L = (260 + rnd() * 620) * k, r0 = (12 + rnd() * 26) * k, bend = (rnd() - .5) * .0011 / k; for (let q = 0; q < L;) { const r = 2 + r0 * Math.sin(Math.PI * q / L), go = Math.max(1, r * .22); x += Math.cos(a) * go; y += Math.sin(a) * go; a += bend * go; q += go; for (let v = -Math.ceil(r); v <= r; v++) for (let u = -Math.ceil(r); u <= r; u++) { const d = Math.hypot(u, v) / r; if (d < 1) over(Math.round(x + u), Math.round(y + v), (1 - d) * (1 - d) * .075 * Math.sin(Math.PI * q / L), .97); } } }
  for (let i = 0; i < 20; i++) heap((i + rnd() * .8) / 20 * W, H * (.965 - rnd() * .05), (150 + rnd() * 260) * k, (44 + rnd() * 56) * k, 1);
  for (let i = 0; i < 9; i++) heap((i + .1 + rnd() * .8) / 9 * W, H * (.83 - rnd() * .15), (260 + rnd() * 330) * k, (100 + rnd() * 110) * k, .4);
  for (let i = 0; i < 7; i++) heap((i + .1 + rnd() * .8) / 7 * W, H * (.56 - rnd() * .2), (380 + rnd() * 420) * k, (150 + rnd() * 130) * k, 0);
  const o = new Uint8Array(W * H * 2); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x, j = ((H - 1 - y) * W + x) * 2; o[j] = Math.max(0, Math.min(1, S[i])) * 255; o[j + 1] = Math.min(1, A[i]) * 255; } const t = new THREE.DataTexture(o, W, H, THREE.RGFormat); t.wrapS = THREE.RepeatWrapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; return t;
}
function mountainMap(W: number) {
  const H = W / 16, o = new Uint8Array(W * H * 4), loop = (x: number, n: number, s: number) => { const u = x / W * n, a = u % n, f = a / n; return noise(a, s) * (1 - f) + noise(a - n, s) * f; }, ridge = (x: number, n: number, s: number) => { let v = 0, a = .55, m = n; for (let i = 0; i < 5; i++) { v += a * (1 - Math.abs(loop(x, m, s + i * 7) * 2 - 1)); a *= .48; m *= 2; } return v; };
  const L = [{ s: 3, n: 11, top: .92, low: .2 }, { s: 61, n: 17, top: .6, low: .06 }]; L.forEach((l, li) => { for (let x = 0; x < W; x++) { const r = ridge(x, l.n, l.s), h = H * (l.low + (l.top - l.low) * Math.pow(Math.max(0, (r - .42) / .62), 1.55)); for (let y = 0; y < Math.min(H, h + 1); y++) { const dn = (h - y) / H, i = (y * W + x) * 4, lean = dn * W * .035, a = ridge(x + lean, l.n * 2, l.s + 3) - ridge(x + lean + W / 700, l.n * 2, l.s + 3), rough = loop(x + y * 1.7, 260, l.s + y * .09); const lit = Math.max(0, Math.min(1, .5 + a * 5.5 + (rough - .5) * .35)), snow = Math.max(0, Math.min(1, (y / H - (li ? .5 : .46) + (rough - .5) * .22 - dn * .55) * 9)), cover = Math.min(1, h - y); if (cover <= 0) continue; o[i] = lit * 255; o[i + 1] = snow * 255; o[i + 2] = li * 255; o[i + 3] = Math.max(o[i + 3], cover * 255); } } });
  const t = new THREE.DataTexture(o, W, H, THREE.RGBAFormat); t.wrapS = THREE.RepeatWrapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}

export function makeSky(scene: THREE.Scene, renderer: THREE.WebGLRenderer, quality: 0 | 1, uTime: { value: number }): Sky {
  const U = { uTop: { value: new THREE.Color() }, uMid: { value: new THREE.Color() }, uLow: { value: new THREE.Color() }, uFog: { value: new THREE.Color() }, uSunCol: { value: new THREE.Color() }, uCloud: { value: new THREE.Color() }, uShade: { value: new THREE.Color() }, uSun: { value: new THREE.Vector3() }, uAmount: { value: .5 }, uStars: { value: 0 }, uTime, uClouds: { value: cloudMap(quality ? 4096 : 2048) }, uMounts: { value: mountainMap(quality ? 4096 : 2048) } };
  const dome = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false, uniforms: U,
    vertexShader: `varying vec3 vDir; void main(){ vDir = position; gl_Position = ( projectionMatrix * mat4( mat3( viewMatrix ) ) * vec4( position, 1. ) ).xyww; }`,
    fragmentShader: `varying vec3 vDir; uniform vec3 uTop, uMid, uLow, uFog, uSunCol, uCloud, uShade, uSun; uniform float uAmount, uStars, uTime; uniform sampler2D uClouds, uMounts;
      float h( vec2 p ){ p = fract( p * vec2( 123.34, 456.21 ) ); p += dot( p, p + 45.32 ); return fract( p.x * p.y ); }
      void main(){ vec3 d = normalize( vDir ); float y = d.y, az = atan( d.z, d.x ) * .15915494 + .5, el = asin( clamp( y, - 1., 1. ) );
        vec3 c = mix( uLow, uMid, smoothstep( - .02, .3, y ) ); c = mix( c, uTop, smoothstep( .2, .85, y ) );
        float s = max( dot( d, uSun ), 0. ); c += uSunCol * ( pow( s, 9. ) * .08 + pow( s, 90. ) * .14 );
        c = mix( c, vec3( 1. ), smoothstep( .9992, .9996, s ) * .9 * step( .01, uAmount ) );
        if ( uStars > 0. ) { vec2 q = d.xz / ( abs( y ) + .4 ) * 60.; float r = h( floor( q ) ); c += step( .985, r ) * smoothstep( .32, .0, length( fract( q ) - .5 ) ) * uStars * smoothstep( .05, .3, y ) * ( .6 + .4 * sin( uTime * 2. + r * 90. ) ); }
        if ( uAmount > 0. ) {
          float v = ( el - .035 ) / 1.117; if ( v > 0. && v < 1. ) { vec2 k = texture2D( uClouds, vec2( az + uTime * .00016, v ) ).rg; vec3 col = mix( uShade, uCloud, smoothstep( .34, .98, k.r ) ); col = mix( col, uLow, ( 1. - smoothstep( .0, .22, v ) ) * .55 ); c = mix( c, col, k.g * smoothstep( 1., .82, v ) * min( 1., uAmount * 1.9 ) ); }
          float w = ( el + .012 ) / .262; if ( w > 0. && w < 1. ) { vec4 m = texture2D( uMounts, vec2( az, w ) ); vec3 rock = mix( uShade * .74, uLow * .93, m.r * .62 ); rock = mix( rock, mix( uShade, vec3( 1. ), .35 + m.r * .5 ), m.g * .8 ); rock = mix( uFog, rock, ( m.b > .5 ? .62 : .46 ) * smoothstep( - .1, .62, w ) ); c = mix( c, rock, m.a * min( 1., uAmount * 2. ) ); } }
        c = mix( uFog, c, smoothstep( - .02, .035, y ) );
        gl_FragColor = vec4( c, 1. ); }` }));
  dome.frustumCulled = false; dome.renderOrder = 5; dome.name = 'sky'; scene.add(dome);
  const sun = new THREE.DirectionalLight(0xffffff, 3), hemi = new THREE.HemisphereLight(0xffffff, 0xffffff, 1); scene.add(sun, sun.target, hemi);
  const S = quality ? 84 : 56, size = quality ? 2048 : 1024; sun.castShadow = true; sun.shadow.mapSize.set(size, size); const sc = sun.shadow.camera; sc.left = -S / 2; sc.right = S / 2; sc.top = S / 2; sc.bottom = -S / 2; sc.near = 10; sc.far = 330; sun.shadow.bias = -.0005; sun.shadow.normalBias = .045; sun.shadow.radius = 2.2;
  const fog = new THREE.Fog(0xffffff, .004, 4); scene.fog = fog;
  let from = read(MOODS.day), to = read(MOODS.day), now = read(MOODS.day), k = 1, len = 1, envDone = '';
  const dir = new THREE.Vector3(), right = new THREE.Vector3(), up = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), srgb = (c: THREE.Color, o: THREE.Color) => { o.copy(c).convertLinearToSRGB(); };
  const apply = () => { srgb(now.top, U.uTop.value); srgb(now.mid, U.uMid.value); srgb(now.low, U.uLow.value); srgb(now.fog, U.uFog.value); srgb(now.sun, U.uSunCol.value); srgb(now.cloud, U.uCloud.value); srgb(now.shade, U.uShade.value); U.uAmount.value = now.clouds; U.uStars.value = now.stars; fog.color.copy(now.fog); fog.near = now.thick; fog.far = now.mistY; sun.color.copy(now.sun); sun.intensity = now.power; hemi.color.copy(now.up); hemi.groundColor.copy(now.down); hemi.intensity = now.amb; const a = now.az * Math.PI / 180, e = now.el * Math.PI / 180; dir.set(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)); U.uSun.value.copy(dir); renderer.toneMappingExposure = now.expo; scene.environmentIntensity = now.env; };
  const mirror = (m: string) => { if (envDone === m) return; envDone = m; const s = new THREE.Scene(), d = dome.clone(); s.add(d); const g = new THREE.Mesh(new THREE.CircleGeometry(9, 24).rotateX(-Math.PI / 2).translate(0, -1.2, 0), new THREE.MeshBasicMaterial({ color: now.down })); s.add(g); const p = new THREE.PMREMGenerator(renderer), old = scene.environment; scene.environment = p.fromScene(s, .03, .1, 50).texture; old?.dispose(); p.dispose(); };
  const sky: Sky = { mood: 'day', sun,
    set(m, seconds = 2.5) { if (m === sky.mood && seconds > 0) return; sky.mood = m; from = read(MOODS.day); for (const c of COL) from[c].copy(now[c]); for (const c of NUM) from[c] = now[c]; to = read(MOODS[m]); while (to.az - from.az > 180) to.az -= 360; while (to.az - from.az < -180) to.az += 360; k = 0; len = seconds; if (seconds <= 0) { k = 1; now = read(MOODS[m]); apply(); mirror(m); } },
    update(t, dt, at) { if (k < 1) { k = Math.min(1, k + dt / len); const e = k * k * (3 - 2 * k); for (const c of COL) now[c].copy(from[c]).lerp(to[c], e); for (const c of NUM) now[c] = from[c] + (to[c] - from[c]) * e; apply(); if (k === 1) mirror(sky.mood); }
      right.crossVectors(Y, dir).normalize(); up.crossVectors(dir, right); const q = S / size, a = Math.round(at.dot(right) / q) * q - at.dot(right), b = Math.round(at.dot(up) / q) * q - at.dot(up); sun.target.position.copy(at).addScaledVector(right, a).addScaledVector(up, b); sun.position.copy(sun.target.position).addScaledVector(dir, 170); } };
  apply(); mirror('day'); return sky;
}
