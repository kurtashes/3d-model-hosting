// Holoholo: driving, camera, light, rules and HUD.
import * as T from 'three';
import * as W from './world.js';
import { makeCar, CARS, toon, lamp, glow, wind, kit } from './models.js';
import { TOWNS } from './places.js';
import * as A from './audio.js';

const $ = id => document.getElementById(id), { scene, U } = W, clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t;
const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt)), PI = Math.PI, wrap = a => ((a + PI) % (2 * PI) + 2 * PI) % (2 * PI) - PI;
const touch = matchMedia('(pointer:coarse)').matches; document.body.classList.toggle('touch', touch);

/* ---------- save ---------- */
const KEY = 'holoholo-v1'; let save = { got: [], flowers: 0, car: 'bug', secrets: [], px: 1, mute: false, help: true };
try { Object.assign(save, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch { }
const hot = self.claude?.hot; const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); return true; } catch { return false; } };
if (!Array.isArray(save.mem)) save.mem = [];

/* ---------- renderer: draw small, outline, dither, scale up crisp ---------- */
const gl = new T.WebGLRenderer({ canvas: $('c'), antialias: false, powerPreference: 'high-performance' });
gl.outputColorSpace = T.LinearSRGBColorSpace; gl.shadowMap.enabled = true; gl.shadowMap.type = T.BasicShadowMap; gl.shadowMap.autoUpdate = true;
const cam = new T.PerspectiveCamera(62, 1, .5, 7000), rt = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, minFilter: T.NearestFilter, magFilter: T.NearestFilter });
rt.depthTexture = new T.DepthTexture(4, 4); rt.depthTexture.type = T.UnsignedIntType;
const PX = [220, 340, 560], post = new T.ShaderMaterial({
  depthTest: false, uniforms: { a: { value: rt.texture }, z: { value: rt.depthTexture }, r: { value: new T.Vector2() }, boost: { value: 0 }, warm: { value: 0 } },
  vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader: `varying vec2 u;uniform sampler2D a,z;uniform vec2 r;uniform float boost,warm;
  float d(vec2 p){float q=texture2D(z,p).r*2.-1.;return 7000./(7000.5-q*6999.5);}
  float bay(vec2 p){p=mod(p,4.);float x=p.x,y=p.y;float q=mod(x+y,2.)<.5?0.:.5;float w=mod(floor(x*.5)+floor(y*.5),2.)<.5?0.:.25;return q+w+(mod(x,2.)<.5?0.:.125)-.44;}
  void main(){vec2 p=(floor(u*r)+.5)/r,e=1./r;vec2 c0=p-.5;vec3 c=texture2D(a,p).rgb;
  c=mix(c,vec3(texture2D(a,p-c0*.012*boost).r,c.g,texture2D(a,p+c0*.012*boost).b),step(.01,boost));
  float D=d(p),m=max(max(D-d(p+vec2(e.x,0)),D-d(p-vec2(e.x,0))),max(D-d(p+vec2(0,e.y)),D-d(p-vec2(0,e.y))));
  float o=step(D*.045+.55,m)*smoothstep(420.,60.,D);
  vec3 b=vec3(0);for(int i=0;i<12;i++){float f=float(i)*.5236;float q=i-(i/2)*2==0?3.:6.5;b+=max(texture2D(a,p+vec2(cos(f),sin(f))*e*q).rgb-.95,0.);}
  c=mix(c,c*vec3(.34,.26,.48),o*.62);c+=b*.085;
  c=c/(1.+max(c-.85,0.)*.55);c=pow(max(c,0.),vec3(.4545));float l=dot(c,vec3(.3,.59,.11));c=mix(vec3(l),c,1.14);
  c+=bay(floor(u*r))*.034;c=floor(c*26.+.5)/26.;gl_FragColor=vec4(c,1.);}` });
const quad = new T.Mesh(new T.PlaneGeometry(2, 2), post), qs = new T.Scene(), qc = new T.Camera(); quad.frustumCulled = false; qs.add(quad);
function size() { const w = innerWidth, h = innerHeight, k = Math.max(1, Math.min(w, h) / (PX[save.px] * (touch ? .8 : 1))); const a = Math.round(w / k), b = Math.round(h / k); gl.setPixelRatio(Math.min(devicePixelRatio, 2)); gl.setSize(w, h, false); rt.setSize(a, b); post.uniforms.r.value.set(a, b); cam.aspect = w / h; cam.updateProjectionMatrix(); }
addEventListener('resize', size);

/* ---------- light & time ---------- */
const sun = new T.DirectionalLight('#fff', 2.6), hemi = new T.HemisphereLight('#bfe4ff', '#c79f7f', 1.5), head = new T.SpotLight('#ffe9b0', 0, 95, .6, .7, .6); sun.castShadow = true; sun.shadow.mapSize.set(1536, 1536); sun.shadow.bias = -.0006; sun.shadow.normalBias = .35;
{ const c = sun.shadow.camera; c.left = c.bottom = -85; c.right = c.top = 85; c.near = 1; c.far = 420; }
const lavaL = new T.PointLight('#ff6a24', 0, 150, .8); scene.add(lavaL); scene.add(sun, sun.target, hemi, head, head.target); scene.fog = new T.Fog('#fff', 350, 3300);
// hour: [top, mid, horizon, sun colour, sun power, sky light, night]
const SKY = [
  [0, '#0d1140', '#1d2468', '#3a3f8f', '#8fa8ff', .75, '#6a74d8', .95, 1], [5, '#141a55', '#4a3a8a', '#b0608f', '#ffa0a0', .7, '#7a78d0', .95, .8], [6.2, '#4a78cf', '#f0a0b0', '#ffc890', '#ffb070', 1.9, '#b8b0e8', 1.2, .1],
  [8, '#2b8de8', '#7ccaf5', '#d8f0ee', '#fff0c8', 2.7, '#c4e6ff', 1.5, 0], [13, '#1d86ea', '#67c2f7', '#c9eff5', '#fff6de', 2.9, '#c8ebff', 1.6, 0], [16.2, '#2f86e0', '#8acbee', '#ffe6b8', '#ffe0a0', 2.7, '#d3dcf5', 1.4, 0],
  [17.4, '#4470cc', '#f5a88f', '#ffcf7a', '#ffb055', 2.5, '#e0b8d8', 1.25, 0], [18.3, '#4b4bb0', '#f0708f', '#ffa04f', '#ff8440', 2.2, '#d79ad8', 1.15, .12], [19, '#2f2f8a', '#a0509f', '#ff6f5f', '#ff6a4a', 1.3, '#a884dc', 1.1, .42], [20, '#141a58', '#3a3488', '#7a4a98', '#8f9cff', .8, '#7a80e0', 1, .88], [24, '#0d1140', '#1d2468', '#3a3f8f', '#8fa8ff', .75, '#6a74d8', .95, 1]
].map(r => r.map((v, i) => typeof v === 'string' ? new T.Color(v) : v));
let hour = 17.1, night = 0; const cc = new T.Color(), sd = new T.Vector3(), white = new T.Color('#fff');
function light(dt, p) {
  const sp = hour > 16.8 && hour < 19.4 ? .016 : hour > 20.5 || hour < 4.5 ? .055 : .04; hour = (hour + dt * sp) % 24;
  let i = 0; while (SKY[i + 1][0] <= hour) i++; const a = SKY[i], b = SKY[i + 1], t = (hour - a[0]) / (b[0] - a[0]);
  U.top.value.lerpColors(a[1], b[1], t); U.mid.value.lerpColors(a[2], b[2], t); U.hor.value.lerpColors(a[3], b[3], t); cc.lerpColors(a[4], b[4], t); U.sunC.value.copy(cc); night = lerp(a[8], b[8], t); U.night.value = night;
  const g = (hour - 6) / 12.75 * PI, e = Math.sin(g); sd.set(Math.cos(g), e * .85, .32 + .2 * e).normalize(); U.sun.value.copy(sd);
  const moon = e < .02; const L = moon ? cc3.set(-sd.x * .8, .6, -.5).normalize() : cc3.set(sd.x, Math.max(sd.y, .16), sd.z).normalize();
  sun.color.copy(cc); sun.intensity = lerp(a[5], b[5], t) * (moon ? 1 : clamp(e * 9 + .25)); hemi.color.lerpColors(a[6], b[6], t); hemi.groundColor.copy(U.hor.value).lerp(white, .15); hemi.intensity = lerp(a[7], b[7], t);
  U.lit.value.copy(hemi.color).multiplyScalar(hemi.intensity * .42).add(cc.multiplyScalar(sun.intensity * .17));
  const q = 85 / 768 * 2; sun.target.position.set(Math.round(p.x / q) * q, p.y, Math.round(p.z / q) * q); sun.position.copy(sun.target.position).addScaledVector(L, 200);
  scene.fog.color.copy(U.hor.value).lerp(U.mid.value, .25); lamp.color.setScalar(lerp(.62, 1.5, night)); W.cloudMat.color.copy(white).lerp(U.hor.value, .35); W.cloudMat.emissive.copy(U.mid.value); W.cloudMat.emissiveIntensity = lerp(.35, .12, night);
  head.intensity = night > .3 ? 60 * night : 0; if (scene.lava) { lavaL.position.set(scene.lava[0], scene.lava[1] + 16, scene.lava[2]); lavaL.intensity = (6 + 46 * night) * (1 + Math.sin(time * 7) * .08); }
}
const cc3 = new T.Vector3();

/* ---------- player ---------- */
const P = { x: 0, y: 0, z: 0, a: 0, v: 0, slip: 0, vy: 0, air: 0, on: true, drift: 0, charge: 0, boost: 0, vis: 0, pitch: 0, roll: 0, sq: 1, sqv: 0, water: false, glide: false, steer: 0, hopped: 0, lift: null, bonk: 0, road: null };
let car; function setCar(id) { if (car) scene.remove(car); const c = CARS.find(q => q.id === id) || CARS[0]; save.car = c.id; car = makeCar(c.id, c.color); scene.add(car); document.querySelectorAll('[data-car]').forEach(b => b.setAttribute('aria-pressed', b.dataset.car === c.id)); }
function place(x, z, a) { Object.assign(P, { x, z, a, v: 0, vy: 0, slip: 0, drift: 0, charge: 0, boost: 0, lift: null, hole: null, glide: false }); P.y = Math.max(W.hAt(x, z), 0) + .3; camA = a; camP.set(x - Math.sin(a) * 14, P.y + 8, z - Math.cos(a) * 14); }
function toRoad(x, z, a) { const n = W.nearestRoad(x, z), o = W.at(n.r, n.r.cum[n.i]); let h = Math.atan2(o.dx, o.dz); if (a !== undefined && Math.cos(h - a) < 0) h += PI; place(o.x - Math.cos(h) * 2, o.z + Math.sin(h) * 2, h); }

/* ---------- input ---------- */
const K = {}, M = { x: 0, gas: 0, brake: 0, drift: 0 }; let look = 0, lookY = 0, lookT = 0, camMode = 0, pad = {}, padB = [];
const map = { ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd', ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', Space: 's', ShiftLeft: 's', ShiftRight: 's' };
addEventListener('keydown', e => {
  if (e.metaKey || e.ctrlKey || e.altKey) return; if (/INPUT|TEXTAREA/.test(e.target.tagName)) { if (e.code === 'Escape') close(); return; } const k = map[e.code]; if (mode === 'title') { if (e.code === 'Enter' && ready) go(); return; }
  if (e.code === 'Escape') { close(); return; } if (e.code === 'KeyM') { toggle('map'); return; } if (e.code === 'KeyP') { toggle('book'); return; } if (e.code === 'KeyB') { e.preventDefault(); toggle('memo'); return; } if (panel) return;
  if (k) { K[k] = 1; e.preventDefault(); } if (e.repeat) return;
  if (e.code === 'KeyT') skipTime(); if (e.code === 'KeyR') { toRoad(P.x, P.z, P.a); } if (e.code === 'KeyC') camMode = (camMode + 1) % 3; if (e.code === 'KeyH') A.sfx.horn(); if (e.code === 'KeyV') document.body.classList.toggle('photo'); if (e.code === 'KeyN') setMute(!save.mute);
});
addEventListener('keyup', e => { const k = map[e.code]; if (k) K[k] = 0; }); addEventListener('blur', () => { for (const k in K) K[k] = 0; });
const cv = $('c'); let drag = null, stick = null;
cv.addEventListener('pointerdown', e => { if (mode !== 'play') return; cv.setPointerCapture(e.pointerId); if (touch && e.clientX < innerWidth * .5) { stick = { id: e.pointerId, x: e.clientX, y: e.clientY }; const s = $('stick'); s.style.left = e.clientX + 'px'; s.style.top = e.clientY + 'px'; s.hidden = false; } else drag = { id: e.pointerId, x: e.clientX, y: e.clientY }; });
cv.addEventListener('pointermove', e => { if (stick?.id === e.pointerId) { const d = clamp((e.clientX - stick.x) / 64, -1, 1); M.x = -Math.sign(d) * Math.abs(d) ** 1.5; $('knob').style.transform = `translate(${d * 34}px)`; } if (drag?.id === e.pointerId) { look -= (e.clientX - drag.x) * .007; lookY = clamp(lookY + (e.clientY - drag.y) * .005, -.35, .9); drag.x = e.clientX; drag.y = e.clientY; lookT = 1.6; } });
const up = e => { if (stick?.id === e.pointerId) { stick = null; M.x = 0; $('stick').hidden = true; $('knob').style.transform = ''; } if (drag?.id === e.pointerId) drag = null; }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
for (const [id, k] of [['bDrift', 'drift'], ['bBrake', 'brake']]) { const b = $(id); b.onpointerdown = e => { M[k] = 1; b.setPointerCapture(e.pointerId); }; b.onpointerup = b.onpointercancel = () => { M[k] = 0; }; b.oncontextmenu = e => e.preventDefault(); }
function readPad() { const g = [...(navigator.getGamepads?.() || [])].find(Boolean); pad = {}; if (!g) return; const b = i => g.buttons[i]?.value || 0; pad = { x: Math.abs(g.axes[0]) > .15 ? -g.axes[0] : b(14) - b(15), gas: Math.max(b(7), b(0)), brake: Math.max(b(6), b(1)), drift: b(5) || b(4) }; const hit = i => b(i) > .5 && !padB[i]; if (hit(3)) toRoad(P.x, P.z, P.a); if (hit(2)) A.sfx.horn(); if (hit(8)) toggle('map'); if (hit(9)) toggle('book'); padB = g.buttons.map(q => q.value > .5); if (Math.abs(g.axes[2]) > .2) { look -= g.axes[2] * .045; lookT = .5; } }

/* ---------- physics ---------- */
let lastS = 0;
// Driving help: hold the road when you let go of the wheel, lean away from obstacles, ease off for sharp bends.
const guide = { r: null, turn: 0, slow: 0 };
function help(dt, steerIn) {
  guide.slow = 0; if (!save.help || P.v < 5 || P.water || P.lift || !P.on) { guide.turn = damp(guide.turn, 0, 8, dt); return; }
  const sa = Math.sin(P.a), ca = Math.cos(P.a), free = 1 - clamp(Math.abs(steerIn) * 1.4); let want = 0, best = null, bc = 11;
  if (!P.drift) for (const r of W.roads) for (let i = 0; i < r.p.length; i++) {
    const dx = P.x - r.p[i][0], dz = P.z - r.p[i][1]; if (dx > 13 || dx < -13 || dz > 13 || dz < -13) continue;
    const o = W.at(r, r.cum[i]), al = o.dx * sa + o.dz * ca, off = Math.abs(dx * o.dz - dz * o.dx), dir0 = al < 0 ? -1 : 1, left = dir0 > 0 ? r.len - r.cum[i] : r.cum[i], c = off + (1 - Math.abs(al)) * 9 - (r === guide.r ? 2.5 : 0) + (left < 16 ? 16 - left : 0) * .4; if (c < bc) { bc = c; best = { r, d: r.cum[i] + dx * o.dx + dz * o.dz, dir: Math.sign(al) || 1 }; }
  }
  guide.r = best && best.r; if (best) {
    const { r, d, dir } = best, aim = q => { const e = d + dir * q; if (dir > 0 ? r.len - d < 5 : d < 5) return null; const o = W.at(r, e); return wrap(Math.atan2(o.x - P.x, o.z - P.z) - P.a); }, a = aim(7 + P.v * .24), b = aim(16 + P.v * .5);
    if (a !== null && Math.abs(a) < 1.7) want += clamp(a * 3.6, -1.7, 1.7) * free; if (b !== null) guide.slow = clamp((Math.abs(b) - .3) * 1.6);
  }
  const R = 7 + P.v * .42; let dodge = 0; const see = (x, z, r) => { const dx = x - P.x, dz = z - P.z, f = dx * sa + dz * ca, l = dx * ca - dz * sa; if (f < 0 || f > R) return; const w = r + 2.5 - Math.abs(l); if (w > 0) dodge -= (l >= 0 ? 1 : -1) * clamp(w / 1.6) * (1.15 - f / R) * 1.9; };
  W.near(P.x, P.z, o => { if (P.y < o.y + o.h) see(o.x, o.z, o.r); }); for (const n of npcs) if (Math.abs(n.x - P.x) + Math.abs(n.z - P.z) < 60) see(n.x, n.z, 1.4);
  dodge = clamp(dodge, -1.5, 1.5); want += dodge * (steerIn * dodge < 0 ? .45 : 1); guide.turn = damp(guide.turn, want, 10, dt);
}
function drive(dt) {
  const steerIn = clamp((K.l ? 1 : 0) - (K.r ? 1 : 0) + M.x + (pad.x || 0), -1, 1), br = K.d || M.brake || pad.brake || 0, gas = touch && !br ? 1 : Math.max(K.u ? 1 : 0, pad.gas || 0), s = !!(K.s || M.drift || pad.drift); P.gas = gas;
  if (P.lift) return ride(dt); if (P.hole) return plunge(dt);
  for (const o of W.holes) if (o.out && Math.hypot(o.x - P.x, o.z - P.z) < 4.6 && P.y < o.y + 1.2) { P.hole = { o, t: 0, y: P.y }; P.drift = P.boost = 0; P.glide = false; A.sfx.hop(); return; }
  P.steer = damp(P.steer, steerIn, steerIn ? 6.5 : 11, dt); help(dt, steerIn);
  const rd = W.rdAt(P.x, P.z), onRoad = P.on && rd < 11 && !P.water; const top = P.water ? 24 : P.glide ? 58 : onRoad ? 46 - guide.slow * 18 : 41, mx = P.boost > 0 ? (P.water ? 38 : 70 - guide.slow * 24) : top;
  if (P.boost > 0) { P.boost -= dt; P.v = damp(P.v, mx, 5, dt); }
  else { const acc = P.v < 0 ? 60 : 34 * (1 - clamp(P.v / mx)) + 5; if (gas) P.v += acc * gas * dt; if (br) P.v -= (P.v > 0 ? 62 : 24) * br * dt; if (!gas && !br) P.v -= Math.sign(P.v) * Math.min(Math.abs(P.v), 11 * dt); if (P.v > mx) P.v = damp(P.v, mx, 1.6, dt); }
  P.v = Math.max(P.v, -16); if (P.glide) P.v = Math.max(P.v, 34);
  // hop + drift
  if (s && !lastS && P.on && !P.water) { P.vy = 11; P.on = false; P.hopped = .5; P.sqv = 5; A.sfx.hop(); } lastS = s;
  if (s && !P.drift && P.on && P.v > 20 && Math.abs(steerIn) > .25 && !P.water) { P.drift = Math.sign(steerIn); P.charge = 0; }
  if (P.drift) {
    const was = lvl(P.charge); if (P.on) P.charge += dt * (steerIn * P.drift > .2 ? 1.25 : .7); if (lvl(P.charge) > was) A.sfx.level(lvl(P.charge));
    if (!s || P.v < 14) { const n = lvl(P.charge); if (n && !s) { P.boost = [0, .7, 1.3, 2.1][n]; A.sfx.boost(); } P.drift = 0; P.charge = 0; }
  }
  const f = clamp(Math.abs(P.v) / 14) * Math.sign(P.v || 1), rate = P.drift ? P.drift * (1 + .7 * steerIn * P.drift) : P.steer * lerp(1.7, 1.05, clamp((P.v - 12) / 40)) * (P.on || P.glide ? 1 : .55) * (P.water ? .8 : 1);
  P.a += (rate + guide.turn) * f * dt; P.vis = damp(P.vis, P.drift * .5, 7, dt); P.slip = damp(P.slip, P.drift * -9, 4, dt);
  const sa = Math.sin(P.a), ca = Math.cos(P.a), g0 = W.ground(P.x, P.z, P.y); let dx = (sa * P.v + ca * P.slip) * dt, dz = (ca * P.v - sa * P.slip) * dt;
  const l = Math.hypot(dx, dz) || 1, gA = W.ground(P.x + dx / l * 2.5, P.z + dz / l * 2.5, P.y), sl = (gA - g0) / 2.5;
  if (P.on && sl > 1.8 && P.boost <= 0) { P.v *= 1 - clamp((sl - 1.8) * 4) * dt * 5; if (sl > 3) { dx *= .1; dz *= .1; } }
  if (P.on && !P.water) P.v -= clamp(sl, -.4, .4) * 6 * dt;
  P.x = clamp(P.x + dx, -2900, 2900); P.z = clamp(P.z + dz, -3000, 3000);
  // vertical
  const land = W.ground(P.x, P.z, P.y), g = Math.max(land, -.35), wasWater = P.water; P.water = land < -.35 && P.y < .6;
  P.hopped = Math.max(0, P.hopped - dt); const oy = P.y; P.vy -= (P.glide ? 0 : P.vy > 0 ? 34 : 46) * dt; if (P.glide) P.vy = damp(P.vy, -6.2 + clamp(P.steer * P.steer * -1.5, -2, 0), 2.2, dt);
  let ny = P.y + P.vy * dt;
  if (P.on && !P.hopped && ny > g && ny - g < .35 + Math.abs(P.v) * .012 && (g - g0) / dt > -26) ny = g;
  if (ny <= g) { if (!P.on) { const hit = -P.vy; if (P.air > .25) { P.sqv = -clamp(hit * .22, 2, 8); if (g > -.3) { A.sfx.land(); puff(10, '#fff1d6', 5); } if (P.air > 1.1 && P.v > 10) { P.boost = Math.max(P.boost, .8); A.sfx.boost(); } } } P.vy = clamp((g - oy) / dt, -40, 30); P.y = g; P.on = true; P.air = 0; P.glide = false; }
  else { P.y = ny; if (P.on && P.vy > 14 && !P.hopped) P.sqv = 4; P.on = false; P.air += dt; if (!P.glide && P.air > .5 && P.vy < 0 && P.y - g > 7) { P.glide = true; A.sfx.pick(); } }
  if (P.water && !wasWater) { A.sfx.splash(); puff(22, '#ffffff', 9); P.v *= .6; say('Floaty on!', 'Cruise the reef, then head back to shore.', 1800); }
  // bumps
  P.bonk = Math.max(0, P.bonk - dt); W.near(P.x, P.z, o => { if (P.y > o.y + o.h) return; const ex = P.x - o.x, ez = P.z - o.z, d = Math.hypot(ex, ez), r = o.r * (o.b ? 1 : .7) + 1.1; if (d < r && d > .01) { bounce(ex / d, ez / d, r - d); } });
  for (const n of npcs) { const ex = P.x - n.x, ez = P.z - n.z, d = Math.hypot(ex, ez); if (d < 3 && Math.abs(P.y - n.y) < 3 && d > .01) { bounce(ex / d, ez / d, 3 - d); n.hit = 1; } }
  // tilt with the ground
  const wh = (f, s) => W.ground(P.x + sa * f + ca * s, P.z + ca * f - sa * s, P.y + 1); let tp = 0, tr = 0; if (P.on && !P.water) { tp = -Math.atan2(wh(2, 0) - wh(-2, 0), 4); tr = Math.atan2(wh(0, 1.5) - wh(0, -1.5), 3); } else if (P.glide) { tp = .08; tr = P.steer * -.5; } else if (!P.on) tp = clamp(-P.vy * .018, -.4, .4); else { tp = Math.sin(time * 2.2) * .06; tr = Math.sin(time * 1.7) * .08; }
  P.pitch = damp(P.pitch, tp, 12, dt); P.roll = damp(P.roll, tr + (P.on ? -P.steer * clamp(P.v / 60) * .1 : 0), 12, dt);
}
const lvl = c => c > 2.3 ? 3 : c > 1.3 ? 2 : c > .6 ? 1 : 0;
function bounce(nx, nz, pen) { P.x += nx * pen; P.z += nz * pen; const into = -(Math.sin(P.a) * nx + Math.cos(P.a) * nz) * Math.sign(P.v || 1); if (into > .25 && Math.abs(P.v) > 8 && !P.bonk) { P.bonk = .35; P.drift = 0; const s = Math.sin(P.a) * nz - Math.cos(P.a) * nx > 0 ? 1 : -1, tan = Math.atan2(-nz * s, nx * s) + 0; let e = wrap(tan - P.a); if (Math.abs(e) > PI / 2) e = wrap(e + PI); if (P.v > 0) P.a += e * (into > .85 ? .8 : .9) + Math.sign(e || 1) * .12; if (into > .6) { A.sfx.bonk(); P.sqv = 4; P.boost = 0; puff(7, '#ffe14d', 7); P.v *= .55; } else P.v *= .9; } }
function plunge(dt) { // down the hole, out of the sea
  const h = P.hole, o = h.o; h.t += dt; P.v = 0; P.vis = 0;
  if (h.t < .8) { P.x = damp(P.x, o.x, 9, dt); P.z = damp(P.z, o.z, 9, dt); P.a += dt * 9; P.y = h.y + 9 * h.t - 34 * h.t * h.t; if (!h.s && P.y < o.y - 1) { h.s = 1; A.sfx.splash(); for (let i = 0; i < 26; i++) spark(o.x + Math.random() * 6 - 3, o.y + .6, o.z + Math.random() * 6 - 3, Math.random() * 10 - 5, 9 + Math.random() * 11, Math.random() * 10 - 5, i % 2 ? '#ffffff' : '#7fe6ff', .9, .8, 20); } return; }
  const [x, z, a] = o.out; P.hole = null; place(x, z, a); P.vy = 21; P.y = .6; P.on = false; P.hopped = .3; P.v = 14; P.water = true; A.sfx.splash(); puff(26, '#ffffff', 10); say('Cannonball!', 'You popped out in the ocean.', 2600);
}
function ride(dt) { // secret elevator
  const L = P.lift; L.t += dt; P.v = 0; const k = clamp(L.t / 4.2), e = k * k * (3 - 2 * k); P.x = damp(P.x, L.x, 6, dt); P.z = damp(P.z, L.z, 6, dt); P.y = lerp(L.y, L.top + 1, e) + .4; P.a += dt * 1.1; P.on = true; P.pitch = P.roll = 0;
  L.fx -= dt; if (L.fx < 0) { L.fx = .05; spark(P.x + Math.sin(L.t * 9) * 4, P.y - 1, P.z + Math.cos(L.t * 9) * 4, 0, 3, 0, ['#ff8ae0', '#fff27a', '#8ff5e0'][L.t * 20 % 3 | 0], .9, .6); }
  if (k >= 1) { P.lift = null; P.x = L.x + 8; P.y = L.top + .2; P.a = PI / 2; P.vy = 0; A.sfx.ding(); say('Cloud deck', 'Drive off the edge to glide across the island.', 5200); if (!save.secrets.includes(L.n)) { save.secrets.push(L.n); store(); hud(); } L.cool = 6; }
}

/* ---------- particles ---------- */
const NP = 260, pm = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), new T.MeshBasicMaterial(), NP), parts = Array.from({ length: NP }, () => ({ l: 0 })); let pi = 0; pm.frustumCulled = false; const m4 = new T.Matrix4(), c1 = new T.Color(), v1 = new T.Vector3(), v2 = new T.Vector3(); for (let i = 0; i < NP; i++) pm.setColorAt(i, white);
function spark(x, y, z, vx, vy, vz, c, l, s, g = 9) { const p = parts[pi]; Object.assign(p, { x, y, z, vx, vy, vz, l, L: l, s, g }); pm.setColorAt(pi, c1.set(c).multiply(tint)); pm.instanceColor.needsUpdate = true; pi = (pi + 1) % NP; } const tint = new T.Color(1, 1, 1);
function puff(n, c, s) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28; spark(P.x + Math.cos(a) * 1.5, P.y + .4, P.z + Math.sin(a) * 1.5, Math.cos(a) * s, 2 + Math.random() * s, Math.sin(a) * s, c, .6, .5); } }
function particles(dt) { for (let i = 0; i < NP; i++) { const p = parts[i]; if (p.l > 0) { p.l -= dt; p.vy -= p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; const s = p.s * Math.max(0, p.l / p.L) ** .6; m4.makeScale(s, s, s).setPosition(p.x, p.y, p.z); } else m4.makeScale(0, 0, 0); pm.setMatrixAt(i, m4); } pm.instanceMatrix.needsUpdate = true; }
let fxT = 0; const R = Math.random;
function carFx(dt) {
  fxT -= dt; if (fxT > 0) return; fxT = .03; const sa = Math.sin(P.a), ca = Math.cos(P.a), bx = P.x - sa * 2.4, bz = P.z - ca * 2.4;
  if (P.drift && P.on) { const c = ['#fff1d6', '#4fd8ff', '#ffb02e', '#ff6ad5'][lvl(P.charge)]; for (const s of [-1.4, 1.4]) spark(bx + ca * s, P.y + .3, bz - sa * s, R() * 6 - 3, 3 + R() * 4, R() * 6 - 3, c, .35, .42); }
  if (P.boost > 0) for (const s of [-.7, .7]) spark(bx + ca * s, P.y + 1, bz - sa * s, -sa * 14 + R() * 3, 1, -ca * 14 + R() * 3, ['#ff8a3c', '#ffe14d', '#ff5dc0'][R() * 3 | 0], .4, .85, 0);
  if (P.water && Math.abs(P.v) > 6) spark(bx + R() * 3 - 1.5, .2, bz + R() * 3 - 1.5, R() * 4 - 2, 3, R() * 4 - 2, '#ffffff', .5, .6);
  else if (P.on && P.v > 18 && W.rdAt(P.x, P.z) > 8 && !P.drift && P.y < 300) spark(bx + R() * 2 - 1, P.y + .3, bz + R() * 2 - 1, R() * 2 - 1, 2, R() * 2 - 1, '#dcb98a', .6, .7, 1);
  for (const [x, y, z] of W.steamers) if (Math.abs(x - P.x) + Math.abs(z - P.z) < 380 && R() < .12) spark(x + R() * 3, y + 1, z + R() * 3, .8, 4, .4, night > .4 ? '#6a62a8' : '#f4f1ff', 2.4, 1.7, -.4);
  const [lx, ly, lz] = scene.lava; if (Math.hypot(lx - P.x, lz - P.z) < 700) for (let i = 0; i < 2; i++) { const a = R() * 6.28, s = R() * 6; spark(lx - 6, ly + 1, lz + 4, Math.cos(a) * s, 24 + R() * 16, Math.sin(a) * s, ['#ff5a1f', '#ffa62e', '#ffe08a'][R() * 3 | 0], 2.1, 1.9, 24); }
}

/* ---------- plumeria, shave ice, traffic ---------- */
const flowers = [], ices = [], NF = 150, NI = 14; let fm, im; const npcs = [];
function goodies() {
  const g = kit(); for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283; g.ball(i % 2 ? '#fff' : '#fff3f7', Math.cos(a) * .72, Math.sin(a) * .72, 0, .55, 1, .35, 1); } g.ball('#ffc928', 0, 0, .1, .42, 1, .7, 1);
  fm = new T.InstancedMesh(g.geo(), new T.MeshToonMaterial({ vertexColors: true, gradientMap: toon.gradientMap, emissive: '#ffd0a0', emissiveIntensity: .35 }), NF); fm.frustumCulled = false; fm.castShadow = true; scene.add(fm);
  const s = kit().cone('#fff', 0, 1, 0, 1.1, 2.4, 9); s.p.forEach((v, i) => { if (i % 3 === 1) s.p[i] = 2 - v; }); s.ball('#ff5d6c', -.45, 2.7, 0, 1.05).ball('#ffe14d', .45, 2.8, 0, 1.05).ball('#3fb8ff', 0, 3.4, 0, .95);
  im = new T.InstancedMesh(s.geo(), new T.MeshToonMaterial({ vertexColors: true, gradientMap: toon.gradientMap, side: T.DoubleSide, emissive: '#ff9ad0', emissiveIntensity: .25 }), NI); im.frustumCulled = false; im.castShadow = true; scene.add(im);
  for (const r of W.roads) { const n = Math.floor(r.len / 78); for (let i = 0; i < n; i++) { const d0 = 26 + i * 78 + W.rnd() * 20, sd = [-2.4, 0, 2.4][W.rnd() * 3 | 0]; for (let j = 0; j < 4; j++) { const o = W.at(r, d0 + j * 6), x = o.x + o.dz * sd, z = o.z - o.dx * sd; flowers.push({ x, z, y: W.hAt(x, z) + 1.5, t: 0 }); } if (i % 7 === 3 && r.w > 4) { const o = W.at(r, d0 + 44), x = o.x + o.dz * 2, z = o.z - o.dx * 2; ices.push({ x, z, y: W.hAt(x, z) + 1, t: 0 }); } } }
  for (const d of W.decks) for (let i = 0; i < 24; i++) flowers.push({ x: d.x + Math.cos(i / 24 * 6.283) * 26, z: d.z + Math.sin(i / 24 * 6.283) * 26, y: d.y + 1.5, t: 0 });
  for (let i = 0, n = 0; i < 4000 && n < 190; i++) { const x = W.X0 + W.rnd() * 3560, z = W.Z0 + W.rnd() * 3920, a = W.rnd() * 6.28; if (W.hAt(x, z) < 3 || W.rdAt(x, z) < 45) continue; n++; for (let j = 0; j < 5; j++) { const X = x + Math.sin(a + j * .16) * j * 7, Z = z + Math.cos(a + j * .16) * j * 7; if (W.hAt(X, Z) > 1) flowers.push({ x: X, z: Z, y: W.hAt(X, Z) + 1.5, t: 0 }); } } // trails out in the wild
  const cols = ['#5fd0ff', '#ff9ec4', '#b9e08f', '#ffd86b', '#fff6e2', '#c39bff', '#ff8a72'], long = W.roads.filter(r => r.len > 150);
  for (let i = 0; i < 34; i++) { const r = long[i % long.length], m = makeCar(CARS[i % 3].id, cols[i % 7], true); scene.add(m); npcs.push({ m, r, d: W.rnd() * r.len, dir: i % 2 ? 1 : -1, s: 15 + W.rnd() * 10, x: 0, y: 0, z: 0, hop: 0, hit: 0, v: 0 }); }
}
let nf = [], ni = [], poolT = 0;
function pickups(dt) {
  poolT -= dt; if (poolT < 0) { poolT = .4; const f = (L, n, R) => { const o = []; for (const p of L) { if (time < p.t) continue; const d = Math.abs(p.x - P.x) + Math.abs(p.z - P.z); if (d < R) o.push([d, p]); } o.sort((a, b) => a[0] - b[0]); return o.slice(0, n).map(q => q[1]); }; nf = f(flowers, NF, 420); ni = f(ices, NI, 700); }
  const run = (L, me, n, r, sc, fn) => { for (let i = 0; i < n; i++) { const p = L[i]; if (!p || time < p.t) { me.setMatrixAt(i, m4.makeScale(0, 0, 0)); continue; } if (Math.hypot(p.x - P.x, p.z - P.z) < r && Math.abs(p.y - P.y - 1) < 4) { p.t = time + 75; fn(p); } me.setMatrixAt(i, m4.makeRotationY(time * 2.4 + i * .3).scale(v1.setScalar(sc)).setPosition(p.x, p.y + Math.sin(time * 3 + i) * .25, p.z)); } me.instanceMatrix.needsUpdate = true; };
  run(nf, fm, NF, 3.1, 1.05, p => { save.flowers++; A.sfx.pick(); hud(); for (let i = 0; i < 5; i++) spark(p.x, p.y, p.z, R() * 8 - 4, 4 + R() * 4, R() * 8 - 4, i % 2 ? '#fff' : '#ffc928', .45, .4); if (save.flowers % 50 === 0) { P.boost = 2; A.sfx.boost(); say(save.flowers + ' plumeria!', 'Your lei is getting long.', 2200); } });
  run(ni, im, NI, 3.4, 1.05, () => { P.boost = 2.6; A.sfx.boost(); say('Shave ice!', '', 900); });
}
function traffic(dt) {
  for (const n of npcs) {
    const dP = Math.hypot(n.x - P.x, n.z - P.z), o = W.at(n.r, n.d), ahead = (P.x - n.x) * o.dx * n.dir + (P.z - n.z) * o.dz * n.dir; let want = n.s; n.off = damp(n.off || 2.6, dP < 45 ? n.r.w - 1 : 2.6, 3, dt); if (dP < 13 && ahead > 2) want = 3; if (n.hit) { n.hit = 0; n.hop = 7; n.v = -5; } n.v = damp(n.v, want, 2, dt); n.d += n.v * n.dir * dt; if (n.d > n.r.len - 1) n.dir = -1; if (n.d < 1) n.dir = 1;
    const x = o.x - o.dz * n.off * n.dir, z = o.z + o.dx * n.off * n.dir; n.x = n.x ? damp(n.x, x, 8, dt) : x; n.z = n.z ? damp(n.z, z, 8, dt) : z; n.jy = Math.max(0, (n.jy || 0) + n.hop * dt); n.hop -= 30 * dt; if (n.jy === 0) n.hop = Math.max(0, n.hop); n.y = W.hAt(n.x, n.z) + .3 + n.jy;
    n.m.visible = dP < 520; if (!n.m.visible) continue; n.a = n.a === undefined ? 0 : n.a + wrap(Math.atan2(o.dx * n.dir, o.dz * n.dir) - n.a) * (1 - Math.exp(-6 * dt)); n.m.position.set(n.x, n.y, n.z); const s = W.hAt(n.x + Math.sin(n.a) * 2, n.z + Math.cos(n.a) * 2) - W.hAt(n.x - Math.sin(n.a) * 2, n.z - Math.cos(n.a) * 2); n.m.rotation.set(-Math.atan2(s, 4), n.a, 0, 'YXZ'); n.m.body.position.y = Math.abs(Math.sin(time * 9 + n.s)) * .09; for (const w of n.m.wheels) w.w.rotation.x += n.v * dt;
  }
}
function animals(dt) {
  for (const h of W.herd) { const dx = h.x - P.x, dz = h.z - P.z, d = Math.hypot(dx, dz); h.m.visible = d < 330; if (!h.m.visible) continue; h.t -= dt; const slow = h.type === 'honu';
    if (d < (slow ? 5 : 13) && Math.abs(P.v) > 3) { h.a = Math.atan2(dx, dz); h.v = slow ? 3 : 15; h.t = 1.2; if (h.hop <= 0 && !slow) h.hy = 6; } else if (h.t < 0) { h.t = 2 + R() * 5; if (R() < .5) { h.v = slow ? .5 : 1.6; h.a = Math.hypot(h.x - h.hx, h.z - h.hz) > 14 ? Math.atan2(h.hx - h.x, h.hz - h.z) : R() * 6.28; } else h.v = 0; }
    const nx = h.x + Math.sin(h.a) * h.v * dt, nz = h.z + Math.cos(h.a) * h.v * dt; if (W.hAt(nx, nz) > .9) { h.x = nx; h.z = nz; } h.hy = (h.hy || 0) - 26 * dt; h.hop = Math.max(0, h.hop + h.hy * dt); if (h.hop === 0) h.hy = h.v > 1 && !slow ? 3.2 : 0;
    h.m.position.set(h.x, W.hAt(h.x, h.z) + h.hop, h.z); h.m.rotation.y += wrap(h.a - h.m.rotation.y) * Math.min(1, dt * 7); h.m.rotation.x = Math.sin(time * 1.5 + h.hx) * .04;
  }
  for (const s of W.swimmers) { s.t += dt; if (s.t > s.per) { s.t = 0; s.a = R() * 6.28; s.ox = s.x + R() * s.r - s.r / 2; s.oz = s.z + R() * s.r - s.r / 2; } const D = s.m.scale.x > 1.4 ? 3.4 : 1.7, k = s.t / D; s.m.visible = k < 1 && Math.hypot(s.x - P.x, s.z - P.z) < 1000; if (!s.m.visible) continue; const y = Math.sin(k * PI) * (s.h + 6) - 7, f = (k - .5) * s.h * 2.4; s.m.position.set((s.ox || s.x) + Math.sin(s.a) * f, y, (s.oz || s.z) + Math.cos(s.a) * f); s.m.rotation.set(-Math.cos(k * PI) * 1.05, s.a, 0, 'YXZ'); if (y > -1.6 && y < .8 && R() < .7) for (let i = 0; i < 3; i++) spark(s.m.position.x + R() * 7 - 3.5, .3, s.m.position.z + R() * 7 - 3.5, R() * 9 - 4.5, 7 + R() * 7, R() * 9 - 4.5, '#ffffff', 1, 1.3, 14); }
}

/* ---------- stamps ---------- */
const beacons = []; let near = null, regionT = 0, region = '';
function makeBeacons() { const g = new T.CylinderGeometry(3.4, 3.4, 60, 12, 1, true).translate(0, 30, 0), rg = new T.TorusGeometry(4, .4, 6, 20).rotateX(PI / 2); for (const p of W.places) { const o = new T.Group(), a = new T.Mesh(g, new T.MeshBasicMaterial({ color: '#ff9ad5', transparent: true, opacity: .15, side: T.DoubleSide, depthWrite: false, fog: false })), b = new T.Mesh(rg, new T.MeshBasicMaterial({ color: '#ffe14d' })); b.position.y = 1; o.add(a, b); o.position.set(p.x, p.y, p.z); scene.add(o); beacons.push({ p, o, a, b }); } }
function stamps() {
  for (const q of beacons) { const p = q.p, got = save.got.includes(p.id), d = Math.hypot(p.x - P.x, p.z - P.z); q.o.visible = !got && d < 900; if (q.o.visible) { q.b.position.y = 1.4 + Math.sin(time * 3) * .5; q.b.scale.setScalar(1 + Math.sin(time * 4) * .08); }
    const r = p.m === 'manta' ? 24 : 9; if (!got && d < r && P.y - p.y < 14 && !P.lift) { if (p.night && night < .35) { if (near !== p.id) { near = p.id; say(p.n, 'They come out after dark. ' + (touch ? 'Tap the sun to skip ahead.' : 'Press T to skip ahead.'), 4200); } } else { save.got.push(p.id); store(); A.sfx.stamp(); puff(24, '#ffe14d', 11); hud(); stampCard(p); if (save.got.length === W.places.length) setTimeout(() => say('You drove the whole island!', 'Every stamp collected. Mahalo nui loa.', 8000), 6500); } } else if (near === p.id && d > 45) near = null; }
  for (const L of W.lifts) { L.cool = Math.max(0, (L.cool || 0) - .016); if (!P.lift && !L.cool && Math.hypot(L.x - P.x, L.z - P.z) < 4.6 && Math.abs(P.y - L.y) < 4) { P.lift = L; L.t = 0; L.fx = 0; A.sfx.lift(); say('Going up', 'You found ' + L.n + '.', 3000); } }
}

/* ---------- rain near Hilo ---------- */
const rain = new T.LineSegments(new T.BufferGeometry(), new T.LineBasicMaterial({ color: '#cfeaff', transparent: true, opacity: 0 })), rp = new Float32Array(420 * 6); { for (let i = 0; i < 420; i++) { const x = R() * 80 - 40, y = R() * 40, z = R() * 80 - 40; rp.set([x, y, z, x + .2, y + 1.7, z], i * 6); } rain.geometry.setAttribute('position', new T.BufferAttribute(rp, 3)); rain.frustumCulled = false; }
let wetness = 0; function weather(dt) { const c = W.climate(P.x, P.z, P.y), shower = P.x > 500 && c.wet > .55 && P.y < 160 && Math.sin(time * .045 + 1) > .1; wetness = damp(wetness, shower ? 1 : 0, .7, dt); rain.visible = wetness > .02; rain.material.opacity = wetness * .5; if (rain.visible) { for (let i = 0; i < 420; i++) { let y = rp[i * 6 + 1] - 44 * dt; if (y < -4) y += 40; rp[i * 6 + 1] = y; rp[i * 6 + 4] = y + 1.7; } rain.geometry.attributes.position.needsUpdate = true; rain.position.set(Math.round(cam.position.x), cam.position.y - 14, Math.round(cam.position.z)); } }

/* ---------- camera ---------- */
let camA = 0; const camP = new T.Vector3(), camL = new T.Vector3();
function camera(dt) {
  if (mode === 'title') { const a = time * .05 + 2.2; const k = W.places[0], h = 40; cam.position.set(k.x - 30 + Math.sin(a) * 95, h, k.z + Math.cos(a) * 95); if (cam.position.x > k.x - 20) cam.position.y = Math.max(h, W.hAt(cam.position.x, cam.position.z) + 26); cam.lookAt(k.x - 10, 9, k.z); return; }
  lookT -= dt; if (lookT < 0 && !drag) { look = damp(look, 0, 4, dt); lookY = damp(lookY, 0, 4, dt); }
  camA += wrap(P.a + (P.v < -4 ? 0 : 0) - camA) * (1 - Math.exp(-(P.drift ? 2.6 : 4.2) * dt)); const [D, H] = [[16, 8], [23, 12], [8.5, 4.2]][camMode], a = camA + look, d = D + (P.boost > 0 ? 2.5 : 0) + (P.glide ? 6 : 0) + (P.lift ? 10 : 0), h = H + (P.glide ? 3 : 0) + lookY * D;
  const tx = P.x - Math.sin(a) * d, tz = P.z - Math.cos(a) * d; camP.x = damp(camP.x, tx, 16, dt); camP.z = damp(camP.z, tz, 16, dt); camP.y = damp(camP.y, Math.max(P.y + h, W.ground(tx, tz, P.y + 3) + 2.6, 2), 7, dt); camP.y = Math.max(camP.y, W.hAt(camP.x, camP.z) + 1.6); let roof = 0; W.near(camP.x, camP.z, o => { if (o.b && Math.hypot(o.x - camP.x, o.z - camP.z) < o.r + 2.6 && camP.y < o.y + o.h + 1.5) roof = Math.max(roof, o.y + Math.min(o.h, 9) + 1.5); }); if (roof) camP.y = damp(camP.y, roof, 14, dt);
  cam.position.copy(camP); camL.set(P.x + Math.sin(camA) * 5 * Math.cos(look), P.y + 2.4, P.z + Math.cos(camA) * 5 * Math.cos(look)); cam.lookAt(camL); const base = innerWidth < innerHeight ? 74 : 60, fv = damp(cam.fov, base + clamp(P.v / 60) * 7 + (P.boost > 0 ? 12 : 0), 5, dt); if (Math.abs(fv - cam.fov) > .01) { cam.fov = fv; cam.updateProjectionMatrix(); }
}
function pose(dt) {
  P.sqv += (1 - P.sq) * 190 * dt; P.sqv *= Math.exp(-9 * dt); P.sq = clamp(P.sq + P.sqv * dt, .6, 1.4); const s = P.sq, w = 1 / Math.sqrt(s);
  car.position.set(P.x, P.y + .3 + (P.water ? Math.sin(time * 2.4) * .18 : 0), P.z); car.rotation.set(P.pitch, P.a + P.vis, P.roll, 'YXZ'); car.scale.set(w, s, w); car.body.position.y = P.on && Math.abs(P.v) > 3 ? Math.abs(Math.sin(time * 15)) * .07 : Math.sin(time * 9) * .025; car.body.rotation.z = P.steer * clamp(P.v / 50) * .13; car.body.rotation.x = P.gas ? -.03 : 0;
  for (const q of car.wheels) { q.w.rotation.x += P.v * dt * 1.1; if (q.front) q.p.rotation.y = P.steer * .45; } car.floaty.visible = P.water; car.glider.visible = P.glide; if (P.glide) car.glider.rotation.z = Math.sin(time * 3) * .04;
  const sa = Math.sin(P.a), ca = Math.cos(P.a); head.position.set(P.x + sa * 2.5, P.y + 3, P.z + ca * 2.5); head.target.position.set(P.x + sa * 30, P.y - 5, P.z + ca * 30);
}

/* ---------- HUD ---------- */
let sayT = 0; function say(a, b = '', ms = 2600) { $('say1').textContent = a; $('say2').textContent = b; const s = $('say'); s.classList.remove('on'); void s.offsetWidth; s.classList.add('on'); clearTimeout(sayT); sayT = setTimeout(() => s.classList.remove('on'), ms); }
let cardT = 0; function stampCard(p, img) { $('cardI').hidden = !img; if (img) $('cardI').src = img; $('cardN').textContent = p.n; $('cardT').textContent = p.t; $('cardC').textContent = p.mem ? 'Your memory' : `${save.got.length} of ${W.places.length}`; $('card').classList.add('on'); clearTimeout(cardT); cardT = setTimeout(() => $('card').classList.remove('on'), 6200); }
function hud() { $('nF').textContent = save.flowers; $('nS').textContent = `${save.got.length}/${W.places.length}`; if (Math.random() < .1) store(); }
let roadT = 0; function roadSign() {
  roadT -= 1; if (roadT > 0) return; roadT = 18; let best = null, bd = 9 ** 2; for (const r of W.roads) for (let i = 0; i < r.p.length; i++) { const d = (r.p[i][0] - P.x) ** 2 + (r.p[i][1] - P.z) ** 2; if (d < bd) { bd = d; best = r; } }
  if (P.water && W.rdAt(P.x, P.z) > 90 && !roadSign.h && W.nearestRoad(P.x, P.z).d > 420) { roadSign.h = 1; say('Long way from shore', touch ? 'Open the map and tap Back to road.' : 'Press R to pop back to the nearest road.', 4000); } if (!P.water) roadSign.h = 0;
  const s = $('road'), t = P.y > 300 && P.on === true && W.decks.some(d => Math.hypot(d.x - P.x, d.z - P.z) < d.r) ? 'Cloud deck' : P.glide ? 'Gliding' : P.water ? 'Pacific Ocean' : best ? best.name : ''; s.classList.toggle('on', !!t); if (t) { $('roadN').textContent = t; const sh = best && !P.glide && !P.water ? best.ref : ''; $('roadR').textContent = sh; $('roadR').hidden = !sh; }
  $('kmh').textContent = Math.round(Math.abs(P.v) * 1.15); $('clock').textContent = `${(Math.floor(hour) + 11) % 12 + 1}:${String(Math.floor(hour % 1 * 6) * 10).padStart(2, '0')} ${hour < 12 ? 'am' : 'pm'}`; $('sunI').classList.toggle('moon', night > .5);
  let tn = ''; for (const [n, lon, lat, , r] of TOWNS) { const [x, z] = W.proj(lon, lat); if (Math.hypot(x - P.x, z - P.z) < r * .6) { tn = n; break; } } if (tn && tn !== region && P.y < 260 && !$('card').classList.contains('on')) say(tn, '', 2200); if (tn) region = tn;
}
// maps
const mc = document.createElement('canvas'), MS = .5, mW = 3560, mH = 3920;
function drawMap() {
  mc.width = mW * MS; mc.height = mH * MS; const g = mc.getContext('2d'), im = g.createImageData(W.NX, W.NZ), t = document.createElement('canvas'); t.width = W.NX; t.height = W.NZ;
  const at = (i, j) => W.H[Math.min(j, W.NZ - 1) * W.NX + Math.min(i, W.NX - 1)]; for (let j = 0; j < W.NZ; j++) for (let i = 0; i < W.NX; i++) { const h = at(i, j), k = (j * W.NX + i) * 4; let c; if (h < 0) c = h > -4 ? [94, 214, 210] : [36, 160, 196]; else { const x = W.X0 + i * W.C, z = W.Z0 + j * W.C, q = W.climate(x, z, h), s = clamp(.92 + (h - at(i + 1, j + 1)) * .05, .72, 1.12); c = h > 226 ? [250, 250, 255] : q.alpine > .5 ? [190, 120, 100] : q.lava > .5 ? [112, 98, 120] : q.wet > .45 ? [92, 196, 100] : q.pasture > .4 ? [160, 214, 96] : [232, 204, 120]; c = c.map(v => v * s); } im.data.set([...c, 255], k); }
  t.getContext('2d').putImageData(im, 0, 0); g.imageSmoothingEnabled = false; g.drawImage(t, 0, 0, W.NX * W.C * MS, W.NZ * W.C * MS); g.lineJoin = g.lineCap = 'round';
  for (const [w, c] of [[13, '#2b1b4d'], [8, '#fff']]) for (const r of W.roads) { g.lineWidth = r.ref ? w : w - 4; g.strokeStyle = c === '#fff' && r.ref ? '#ffd23f' : c; g.beginPath(); r.p.forEach(([x, z], i) => g[i ? 'lineTo' : 'moveTo']((x - W.X0) * MS, (z - W.Z0) * MS)); g.stroke(); }
}
const mm = $('mini'), mg = mm.getContext('2d'); let miniT = 0;
function mini() { if (miniT++ % 3) return; const s = mm.width, k = .62; mg.save(); mg.fillStyle = '#24a0c4'; mg.fillRect(0, 0, s, s); mg.translate(s / 2, s / 2); mg.rotate(camA + PI); mg.scale(k, k); mg.imageSmoothingEnabled = false; mg.drawImage(mc, -(P.x - W.X0) * MS, -(P.z - W.Z0) * MS); for (const p of W.places) if (!save.got.includes(p.id)) { mg.beginPath(); mg.arc((p.x - P.x) * MS, (p.z - P.z) * MS, 13, 0, 7); mg.fillStyle = '#ff4f8b'; mg.fill(); mg.lineWidth = 5; mg.strokeStyle = '#fff'; mg.stroke(); } mg.restore(); mg.save(); mg.translate(s / 2, s / 2); mg.beginPath(); mg.moveTo(0, -15); mg.lineTo(11, 12); mg.lineTo(0, 6); mg.lineTo(-11, 12); mg.closePath(); mg.fillStyle = '#ff5a5f'; mg.fill(); mg.lineWidth = 4; mg.strokeStyle = '#2b1b4d'; mg.stroke(); mg.restore(); }
const mapEl = $('mapIn'); function openMap() {
  mapEl.style.aspectRatio = mW / mH; if (!mapEl.firstChild) mapEl.append(mc); mapEl.querySelectorAll('button,i').forEach(b => b.remove());
  for (const p of W.places) { const b = document.createElement('button'); b.style.left = (p.x - W.X0) / mW * 100 + '%'; b.style.top = (p.z - W.Z0) / mH * 100 + '%'; b.className = save.got.includes(p.id) ? 'got' : ''; b.setAttribute('aria-label', 'Go to ' + p.n); const s = document.createElement('span'); s.textContent = p.n; b.append(s); b.onclick = () => pickPlace(p, b); mapEl.append(b); }
  for (const p of save.mem) { const b = document.createElement('button'), s = document.createElement('span'); b.className = 'mem'; b.style.left = clamp((p.x - W.X0) / mW) * 100 + '%'; b.style.top = clamp((p.z - W.Z0) / mH) * 100 + '%'; b.setAttribute('aria-label', 'Go to your memory: ' + p.n); s.textContent = p.n; b.append(s); b.onclick = () => pickPlace({ ...p, mem: true }, b); mapEl.append(b); }
  const me = document.createElement('i'); me.style.left = clamp((P.x - W.X0) / mW, 0, 1) * 100 + '%'; me.style.top = clamp((P.z - W.Z0) / mH, 0, 1) * 100 + '%'; mapEl.append(me);
}
let chosen = null; function pickPlace(p, b) { chosen = p; mapEl.querySelectorAll('button').forEach(q => q.classList.toggle('sel', q === b)); $('goN').textContent = p.n; $('goT').textContent = p.t; $('go').hidden = false; }
$('go').onclick = () => { if (!chosen) return; const p = chosen, n = p.road; close(); if (p.mem) { visit(p); return; } const back = Math.min(n.r.len, 40), c = n.r.cum[n.i], d = c > back ? c - back : Math.min(n.r.len, c + back), o = W.at(n.r, d), s = c > d ? 1 : -1, a = Math.atan2(o.dx * s, o.dz * s); place(o.x, o.z, a); say(p.n, 'Just up ahead.', 2200); };
function openBook() { memList(); const L = $('list'); L.replaceChildren(...W.places.map(p => { const g = save.got.includes(p.id), li = document.createElement('li'), b = document.createElement('b'), s = document.createElement('span'); li.className = g ? 'got' : ''; b.textContent = p.n; s.textContent = g ? p.t : p.night ? 'Not visited yet. Go at night.' : 'Not visited yet.'; li.append(b, s); return li; })); $('bookC').textContent = `${save.got.length} of ${W.places.length} stamps, ${save.flowers} plumeria, ${save.secrets.length} of ${W.lifts.length} secret elevators`; }
/* ---------- your own memories: a lantern sign anywhere on the island ---------- */
const lanterns = new Map(); let photo = '', memNear = null;
function lantern(p) {
  const g = W.sign(p.n), l = kit().ball('#ffd98a', -2.6, 4, .1, .62, 1.25).ball('#ffd98a', 2.6, 4, .1, .62, 1.25).mesh(glow, false); g.add(l);
  if (p.img) { const f = kit().box('#fff6e2', 0, 7.3, 0, 7.2, 5.5, .3).mesh(); g.add(f); const im = new Image(); im.onload = () => { const t = W.pix(128, 96, c => c.drawImage(im, 0, 0, 128, 96), false), m = new T.MeshBasicMaterial({ map: t }), a = new T.Mesh(new T.PlaneGeometry(6.6, 4.95), m), b = a.clone(); a.position.set(0, 7.3, .17); b.position.set(0, 7.3, -.17); b.rotation.y = PI; g.add(a, b); }; im.src = p.img; }
  const h = new T.Mesh(new T.TorusGeometry(2.2, .28, 6, 18).rotateX(PI / 2), new T.MeshBasicMaterial({ color: '#ffd98a' })); h.position.y = p.img ? 11.4 : 6.4; g.add(h);
  g.position.set(p.x, p.y - .2, p.z); g.rotation.y = p.a; scene.add(g); lanterns.set(p.id, g);
}
function visit(p) { const a = p.a + PI; place(p.x - Math.sin(a) * 17, p.z - Math.cos(a) * 17, a); memNear = null; }
function memories() { let hit = null; for (const p of save.mem) { const d = Math.hypot(p.x - P.x, p.z - P.z), g = lanterns.get(p.id); if (g) g.visible = d < 1000; if (d < 20) hit = p; } if (hit && memNear !== hit.id) { memNear = hit.id; A.sfx.ding(); stampCard({ ...hit, mem: true }, hit.img); } else if (!hit) memNear = null; }
function openMemo() { $('mErr').textContent = ''; }
$('mPhoto').onchange = async e => { const f = e.target.files[0]; if (!f) return; try { const b = await createImageBitmap(f), c = document.createElement('canvas'); c.width = 320; c.height = 240; const k = Math.max(320 / b.width, 240 / b.height); c.getContext('2d').drawImage(b, 160 - b.width * k / 2, 120 - b.height * k / 2, b.width * k, b.height * k); photo = c.toDataURL('image/jpeg', .72); $('mPrev').src = photo; $('mPrev').hidden = false; $('mErr').textContent = ''; } catch { $('mErr').textContent = 'That photo could not be opened. Try a JPEG or PNG.'; } };
$('mForm').onsubmit = e => {
  e.preventDefault(); const n = $('mName').value.trim(); if (!n) { $('mErr').textContent = 'Give this place a name first.'; return; }
  const x = P.x + Math.sin(P.a) * 11 + Math.cos(P.a) * 3.5, z = P.z + Math.cos(P.a) * 11 - Math.sin(P.a) * 3.5, p = { id: 'm' + Date.now().toString(36), n: n.replace(/ʻ/g, '‘'), t: $('mText').value.trim(), x, z, y: Math.max(W.ground(x, z, P.y + 2), .3), a: P.a + PI, img: photo };
  save.mem.push(p); if (!store()) { save.mem.pop(); $('mErr').textContent = 'There is no room to save this on your device. Try it without the photo, or remove an older memory.'; return; }
  lantern(p); memNear = p.id; $('mForm').reset(); photo = ''; $('mPrev').hidden = true; close(); A.sfx.stamp(); puff(24, '#ffd98a', 9); say(p.n, 'Your lantern is lit. It is on the map now.', 3200);
};
function memList() { $('mems').replaceChildren(...save.mem.map(p => { const li = document.createElement('li'), b = document.createElement('b'), s = document.createElement('span'), r = document.createElement('div'), go = document.createElement('button'), del = document.createElement('button'); li.className = 'got'; b.textContent = p.n; s.textContent = p.t; go.textContent = 'Visit'; del.textContent = 'Remove'; go.onclick = () => { close(); visit(p); }; del.onclick = () => { if (del.dataset.sure) { save.mem = save.mem.filter(q => q !== p); const g = lanterns.get(p.id); if (g) scene.remove(g); lanterns.delete(p.id); store(); memList(); } else { del.dataset.sure = 1; del.textContent = 'Tap again to remove'; } }; r.append(go, del); if (p.img) { const i = document.createElement('img'); i.src = p.img; i.alt = ''; li.append(i); } li.append(b, s, r); return li; })); $('memH').hidden = !save.mem.length; }
$('bMemo').onclick = () => toggle('memo');
let panel = null; function toggle(id) { if (panel === id) return close(); close(); panel = id; id === 'map' ? openMap() : id === 'book' ? openBook() : openMemo(); $(id).hidden = false; for (const k in K) K[k] = 0; $(id).querySelector(id === 'memo' ? '#mName' : '.x').focus(); }
function close() { if (panel) { $(panel).hidden = true; panel = null; store(); cv.focus?.(); } }
document.querySelectorAll('.x').forEach(b => b.onclick = close); $('bMap').onclick = () => toggle('map'); mm.onclick = () => toggle('map'); $('bBook').onclick = () => toggle('book');
function skipTime() { const n = [5.9, 12, 17.1, 20.4].find(h => h > hour + .3) ?? 5.9; hour = n; say(n < 7 ? 'Sunrise' : n < 13 ? 'Midday' : n < 18 ? 'Golden hour' : 'Night', '', 1300); } $('bTime').onclick = skipTime;
function setMute(m) { save.mute = m; A.mute(m); store(); $('bMute').setAttribute('aria-pressed', m); $('bMute').textContent = m ? 'Sound off' : 'Sound on'; } $('bMute').onclick = () => setMute(!save.mute);
const helpLabel = () => { $('bHelp').textContent = 'Driving help: ' + (save.help ? 'on' : 'off'); $('bHelp').setAttribute('aria-pressed', save.help); }; $('bHelp').onclick = () => { save.help = !save.help; helpLabel(); store(); };
$('bPx').onclick = () => { save.px = (save.px + 1) % 3; pxLabel(); size(); store(); }; const pxLabel = () => { $('bPx').textContent = 'Pixels: ' + ['chunky', 'classic', 'fine'][save.px]; };
$('bHome').onclick = () => { close(); toRoad(P.x, P.z, P.a); };
document.querySelectorAll('[data-car]').forEach(b => b.onclick = () => setCar(b.dataset.car));

/* ---------- run ---------- */
let mode = 'title', time = 0, last = 0, ready = false, slow = 0, frames = 0;
function go() { if (mode === 'play') return; mode = 'play'; document.body.classList.add('playing'); A.start(); setMute(save.mute); say('Kailua-Kona', touch ? 'Steer with your left thumb.' : 'Follow the pink dots on the map.', 4200); } $('start').onclick = go;
function tick(dt) {
  time += dt; U.t.value = wind.value = time; readPad(); if (mode === 'play' && !panel) { drive(dt); carFx(dt); pickups(dt); stamps(); memories(); roadSign(); } if (!panel) { traffic(dt); animals(dt); } light(panel ? 0 : dt, mode === 'title' ? v1.set(W.places[0].x, 5, W.places[0].z) : P); for (const f of W.anim) f(time, dt, night); pose(dt); particles(dt); weather(dt); camera(dt); A.engine(Math.abs(P.v), P.gas || 0, mode === 'play' && !panel);
  scene.sky.position.copy(cam.position); scene.sea.position.set(cam.position.x, 0, cam.position.z); U.fog.value.set(scene.fog.near, scene.fog.far); if (mode === 'play') mini();
  const far = touch ? 520 : 900, sm = touch ? 200 : 320; for (const c of W.chunks) { const d = Math.max(Math.abs(c.x - cam.position.x), Math.abs(c.z - cam.position.z)); c.m.visible = d < (c.small ? sm : far) + 120; c.m.castShadow = !c.small && d < 260; }
}
function render() { gl.setRenderTarget(rt); gl.render(scene, cam); gl.setRenderTarget(null); gl.shadowMap.autoUpdate = false; post.uniforms.boost.value = P.boost > 0 ? 1 : 0; gl.render(qs, qc); gl.shadowMap.autoUpdate = true; }
function loop(t) { requestAnimationFrame(loop); const dt = Math.min(.05, (t - last) / 1000 || .016); last = t; const n = dt > .026 ? 2 : 1; if (n === 2) { const h = dt / 2; if (mode === 'play' && !panel) { time += h; drive(h); tick(h); } else tick(dt); } else tick(dt); render(); }
async function boot(st) {
  try {
    pxLabel(); helpLabel(); if (document.fonts) await Promise.race([document.fonts.load('900 40px "Nunito"', 'Hāʻ'), new Promise(r => setTimeout(r, 2500))]).catch(() => { });
    await W.load(p => { $('bar').style.width = p * 100 + '%'; }); save.got = save.got.filter(id => W.places.some(p => p.id === id)); scene.add(pm, rain); goodies(); makeBeacons(); save.mem.forEach(lantern); if (st?.draft) [$('mName').value, $('mText').value] = st.draft; setCar(save.car); drawMap(); hud();
    const k = W.places[0]; toRoad(k.x, k.z + 40, PI); if (st?.x !== undefined) { place(st.x, st.z, st.a); hour = st.hour; }
    size(); tick(.016); gl.compile(scene, cam); ready = true; $('load').hidden = true; $('start').hidden = false; $('start').focus(); if (st?.play) go(); requestAnimationFrame(loop);
    self.game = { P, W, place, toRoad, tick, render, cam, go, save, set hour(h) { hour = h; }, get hour() { return hour; }, gl, K, drive };
  } catch (e) { console.error(e); $('loadT').textContent = 'The island could not load. Refresh to try again.'; }
}
hot?.snapshot?.(() => ({ x: P.x, z: P.z, a: P.a, hour, play: mode === 'play', draft: [$('mName').value, $('mText').value] })); addEventListener('pagehide', store);
if (hot?.ready) hot.ready(boot); else boot(hot?.data);
