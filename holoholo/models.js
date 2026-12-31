// Little toy models, all built from primitives. Everything is vertex-coloured so it shares two materials.
import * as T from 'three';

const ramp = new T.DataTexture(new Uint8Array([95, 150, 205, 255]), 4, 1, T.RedFormat);
ramp.minFilter = ramp.magFilter = T.NearestFilter; ramp.needsUpdate = true;
export const wind = { value: 0 };
export const toon = new T.MeshToonMaterial({ vertexColors: true, gradientMap: ramp });
export const toonDS = new T.MeshToonMaterial({ vertexColors: true, gradientMap: ramp, side: T.DoubleSide });
export const glow = new T.MeshBasicMaterial({ vertexColors: true });       // always bright (lava, lamps)
export const lamp = new T.MeshBasicMaterial({ vertexColors: true });       // windows: dim by day, bright by night
export const sway = new T.MeshToonMaterial({ vertexColors: true, gradientMap: ramp, side: T.DoubleSide });
sway.onBeforeCompile = s => {
  s.uniforms.uT = wind;
  s.vertexShader = 'uniform float uT;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
  #ifdef USE_INSTANCING
  float k=instanceMatrix[3].x*.13+instanceMatrix[3].z*.17; float b=position.y*position.y*.0035;
  transformed.x+=sin(uT*1.6+k)*b; transformed.z+=cos(uT*1.2+k)*b*.6;
  #endif`);
};

const m4 = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), v = new T.Vector3(), s3 = new T.Vector3(), col = new T.Color();
export class Kit {
  constructor() { this.p = []; this.n = []; this.c = []; }
  add(g, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) {
    const o = g.index ? g.toNonIndexed() : g.clone();
    m4.compose(v.set(x, y, z), q.setFromEuler(e.set(rx, ry, rz)), s3.set(sx, sy, sz));
    o.applyMatrix4(m4); o.computeVertexNormals();
    col.set(color); const a = o.attributes.position.array, b = o.attributes.normal.array;
    for (let i = 0; i < a.length; i += 3) { this.p.push(a[i], a[i + 1], a[i + 2]); this.n.push(b[i], b[i + 1], b[i + 2]); this.c.push(col.r, col.g, col.b); }
    return this;
  }
  box(c, x, y, z, w, h, d, ry = 0, rx = 0, rz = 0) { return this.add(BOX, c, x, y, z, rx, ry, rz, w, h, d); }
  cyl(c, x, y, z, r, h, rt = r, n = 8, rx = 0, rz = 0) { return this.add(new T.CylinderGeometry(rt, r, h, n), c, x, y, z, rx, 0, rz); }
  cone(c, x, y, z, r, h, n = 7, ry = 0) { return this.add(new T.ConeGeometry(r, h, n), c, x, y, z, 0, ry, 0); }
  ball(c, x, y, z, r, sy = 1, sz = 1, d = 1) { return this.add(new T.IcosahedronGeometry(r, d), c, x, y, z, 0, 0, 0, 1, sy, sz); }
  geo() {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3));
    return g;
  }
  mesh(mat = toon, shadow = true) { const m = new T.Mesh(this.geo(), mat); m.castShadow = shadow; m.receiveShadow = mat === toon; return m; }
}
const BOX = new T.BoxGeometry(1, 1, 1);
export const kit = () => new Kit();
const TAU = Math.PI * 2;

/* ---------- plants ---------- */
function palm() {
  const k = kit(); let x = 0, y = 0;
  for (let i = 0; i < 5; i++) { const nx = Math.pow((i + 1) / 5, 2) * 2.2; k.cyl(i % 2 ? '#a9794f' : '#8f6441', (x + nx) / 2, y + 1.05, 0, .52 - i * .05, 2.25, .44 - i * .05, 6, 0, -Math.atan2(nx - x, 2.1)); x = nx; y += 2.1; }
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * TAU, c = Math.cos(a), s = Math.sin(a), g = i % 2 ? '#3fae4e' : '#63c952';
    const pts = [[0, .2, 0], [1.9, .9, .75], [3.9, -.1, .65], [5.1, -2, 0]], P = [];
    for (let j = 0; j < 3; j++) {
      const [r0, y0, w0] = pts[j], [r1, y1, w1] = pts[j + 1];
      const A = (r, h, w) => [x + c * r - s * w, y + h, s * r + c * w];
      const a0 = A(r0, y0 - .25, w0), a1 = A(r0, y0, 0), a2 = A(r0, y0 - .25, -w0), b0 = A(r1, y1 - .25, w1), b1 = A(r1, y1, 0), b2 = A(r1, y1 - .25, -w1);
      P.push(...a0, ...b0, ...a1, ...a1, ...b0, ...b1, ...a1, ...b1, ...a2, ...a2, ...b1, ...b2);
    }
    const g3 = new T.BufferGeometry(); g3.setAttribute('position', new T.Float32BufferAttribute(P, 3)); k.add(g3, g);
  }
  k.ball('#7a4a2a', x + .5, y - .3, .3, .45, 1, 1, 0).ball('#8a5a30', x - .4, y - .35, -.3, .45, 1, 1, 0);
  return k.geo();
}
const plants = {
  palm,
  jungle() { return kit().cyl('#6b4a33', 0, 1.6, 0, .5, 3.4, .35, 6).ball('#2f9a4c', 0, 4.6, 0, 2.7, .85).ball('#46b552', 1.3, 5.9, .6, 1.8, .85).ball('#23823f', -1.5, 4.2, -.8, 1.7, .85).geo(); },
  ohia() { const k = kit().cyl('#8b7a6c', 0, 1.7, 0, .4, 3.6, .25, 5).ball('#4a8f4f', 0, 4.3, 0, 2, .8).ball('#5da158', .9, 5.3, -.4, 1.2, .8); for (let i = 0; i < 9; i++) k.ball('#f0383f', Math.cos(i * 2.4) * 1.75, 4.2 + (i % 4) * .55, Math.sin(i * 2.4) * 1.75, .36, 1, 1, 0); return k.geo(); },
  euca() { return kit().cyl('#d9c3ae', 0, 4, 0, .45, 8.2, .25, 6).ball('#5ba36a', 0, 9, 0, 1.9, 1.5).ball('#74b877', .7, 11.2, .2, 1.3, 1.4).geo(); },
  monkeypod() { return kit().cyl('#7b5a40', 0, 1.8, 0, .7, 3.8, .45, 6).ball('#5bb04c', 0, 4.8, 0, 4.2, .34).ball('#78c653', .8, 5.6, .5, 2.7, .32).geo(); },
  kiawe() { return kit().cyl('#7d6248', 0, .9, 0, .25, 1.9, .18, 5, 0, .25).ball('#a3a84f', -.3, 2.4, 0, 1.6, .5).ball('#b9b957', .7, 2.8, .3, 1.1, .5, 1, 0).geo(); },
  coffee() { const k = kit().ball('#2f7d3f', 0, 1.1, 0, 1.15, 1.1); for (let i = 0; i < 7; i++) k.ball('#e8343a', Math.cos(i * 2.1) * 1, .6 + (i % 3) * .5, Math.sin(i * 2.1) * 1, .2, 1, 1, 0); return k.geo(); },
  fern() { const k = kit().cyl('#5e4632', 0, .8, 0, .28, 1.7, .22, 5); for (let i = 0; i < 7; i++) { const a = i / 7 * TAU; k.box(i % 2 ? '#4fbb58' : '#3aa04a', Math.cos(a) * 1.15, 1.75, Math.sin(a) * 1.15, 2.3, .12, .65, -a, 0, 0); } return k.geo(); },
  flower() { const k = kit().ball('#3f9e4a', 0, .7, 0, 1.05, .8); ['#ff5d8f', '#ffd23f', '#ff7a45', '#ff5d8f', '#fff', '#ff4f6d'].forEach((c, i) => k.ball(c, Math.cos(i * 1.05) * .85, .75 + (i % 2) * .4, Math.sin(i * 1.05) * .85, .27, 1, 1, 0)); return k.geo(); },
  rock() { return kit().ball('#453d4e', 0, .3, 0, 1.2, .7, .9, 0).ball('#574c5e', .9, .1, .5, .7, .8, 1, 0).geo(); },
  grass() { const k = kit(); for (let i = 0; i < 5; i++) k.cone(i % 2 ? '#e3c765' : '#cfae4e', Math.cos(i * 1.3) * .45, .55, Math.sin(i * 1.3) * .45, .17, 1.3 + (i % 3) * .3, 3); return k.geo(); },
};
export const plantGeo = Object.fromEntries(Object.entries(plants).map(([k, f]) => [k, f()]));

/* ---------- houses ---------- */
export function house(wall, roof, kind) {
  const k = kit(), g = kit();
  if (kind === 0) { // plantation cottage
    k.box('#7a5a46', 0, .5, 0, 6.4, 1, 6).box(wall, 0, 2.4, 0, 6, 3, 5.4).add(new T.ConeGeometry(5.6, 2.3, 4), roof, 0, 5, 0, 0, Math.PI / 4, 0)
      .box('#fff6e2', 0, .8, 3.7, 6, .3, 2).box(roof, 0, 3.6, 3.7, 6.4, .25, 2.4, 0, .18).box('#fff6e2', -2.7, 2.1, 4.5, .25, 2.8, .25).box('#fff6e2', 2.7, 2.1, 4.5, .25, 2.8, .25).box('#6b3f2c', 0, 1.9, 2.75, 1.2, 2.1, .1);
    g.box('#ffe49a', -1.9, 2.5, 2.74, 1.2, 1.1, .1).box('#ffe49a', 1.9, 2.5, 2.74, 1.2, 1.1, .1).box('#ffe49a', 3.03, 2.5, 0, .1, 1.1, 2);
  } else { // false-front shop
    k.box(wall, 0, 2, 0, 7, 4, 6).box(wall, 0, 4.6, 2.9, 7.2, 2.2, .4).box(roof, 0, 4.1, -.2, 7.4, .4, 6).box('#fff6e2', 0, 5, 3.15, 5.4, 1.1, .1).box(roof, 0, 3.2, 4, 7.2, .25, 2.2, 0, .2)
      .box('#6b3f2c', 0, 1.3, 3.05, 1.3, 2.5, .1).box('#fff6e2', -3.4, 1.6, 4.8, .22, 3, .22).box('#fff6e2', 3.4, 1.6, 4.8, .22, 3, .22);
    g.box('#ffe49a', -2.2, 1.7, 3.05, 1.8, 1.5, .1).box('#ffe49a', 2.2, 1.7, 3.05, 1.8, 1.5, .1);
  }
  return [k.geo(), g.geo()];
}

/* ---------- cars ---------- */
export const CARS = [
  { id: 'bug', name: 'Beach Bug', color: '#ff5a5f' },
  { id: 'van', name: 'Surf Van', color: '#22b8b0' },
  { id: 'truck', name: 'Lifted Truck', color: '#ffc233' },
];
function wheel(r, w) { return kit().cyl('#2c2540', 0, 0, 0, r, w, r, 10, 0, Math.PI / 2).cyl('#fff3d6', 0, 0, 0, r * .55, w + .08, r * .55, 8, 0, Math.PI / 2).box('#ff8fab', 0, 0, 0, w + .12, r * .8, r * .22).mesh(); }
function gecko(k, x, y, z, s = 1) { // your driver, a gold-dust day gecko
  k.ball('#6fd24a', x, y, z, .62 * s, 1, 1).ball('#7fe055', x, y + .75 * s, z + .1 * s, .62 * s, .85, 1.1).ball('#ff6b57', x, y + 1.12 * s, z - .05 * s, .3 * s, .4, 1.4, 0)
    .ball('#fff', x - .33 * s, y + 1.08 * s, z + .42 * s, .25 * s).ball('#fff', x + .33 * s, y + 1.08 * s, z + .42 * s, .25 * s)
    .ball('#22183a', x - .35 * s, y + 1.1 * s, z + .62 * s, .13 * s).ball('#22183a', x + .35 * s, y + 1.1 * s, z + .62 * s, .13 * s);
  return k;
}
function surfboard(k, x, y, z, c) { return k.add(new T.IcosahedronGeometry(1, 2), c, x, y, z, 0, 0, 0, .55, .1, 2.7).box('#fff', x, y + .1, z, .1, .04, 4.6); }
export function makeCar(id, color, npc) {
  const g = new T.Group(), body = new T.Group(), k = kit(), l = kit(); g.add(body); g.body = body;
  let r = .72, wx = 1.35, wz = 1.55;
  if (id === 'bug') {
    k.ball(color, 0, 1.05, 0, 1.55, .5, 1.75, 2).ball(color, 0, 1.2, 1.7, 1.05, .62, 1, 2).ball(color, 0, 1.25, -1.75, 1.05, .7, .95, 2);
    for (const [a, b] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) k.ball(color, a * 1.25, .95, b * 1.55, .85, .75, 1.1, 1);
    k.box('#fff3d6', 0, .62, 2.72, 2.3, .3, .3).box('#fff3d6', 0, .62, -2.72, 2.3, .3, .3).box('#40305e', 0, 1.62, -.1, 1.9, .5, 1.9);
    if (npc) k.ball('#bfeaf5', 0, 2, 0, 1.15, .75, 1.15, 1); else { k.box('#d5f4fb', 0, 2.15, .95, 2, .75, .1, 0, -.35); gecko(k, 0, 2, -.25, .95); surfboard(k, .95, 2.15, -1.2, '#ffd84d'); }
    l.ball('#fff2b0', -.72, 1.35, 2.5, .33).ball('#fff2b0', .72, 1.35, 2.5, .33); l.ball('#ff3b4e', -.8, 1.2, -2.65, .22).ball('#ff3b4e', .8, 1.2, -2.65, .22);
  } else if (id === 'van') {
    k.box(color, 0, 1.25, 0, 2.7, 1.2, 5.2).box('#fff6e2', 0, 2.45, -.1, 2.55, 1.3, 4.9).box('#fff6e2', 0, 3.2, -.1, 2.3, .3, 4.5).box(color, 0, 1.35, 2.65, 2.3, .9, .2).box('#fff', 0, 1.4, 2.78, .8, .8, .06, 0, 0, .785)
      .box('#fff3d6', 0, .7, 2.75, 2.8, .3, .3).box('#fff3d6', 0, .7, -2.75, 2.8, .3, .3).box('#9fe3f0', 0, 2.5, 2.38, 2.2, .85, .1);
    for (const x of [-1.3, 1.3]) for (let i = 0; i < 3; i++) k.box('#9fe3f0', x, 2.5, 1.5 - i * 1.5, .08, .8, 1.15);
    if (!npc) { gecko(k, -.4, 1.95, 2, .62); } surfboard(k, -.55, 3.5, 0, '#ff7ab0'); surfboard(k, .6, 3.5, .1, '#ffe14d');
    l.ball('#fff2b0', -.9, 1.35, 2.75, .32).ball('#fff2b0', .9, 1.35, 2.75, .32); l.box('#ff3b4e', -1, 1.4, -2.65, .3, .5, .1).box('#ff3b4e', 1, 1.4, -2.65, .3, .5, .1);
  } else {
    r = .98; wx = 1.5; wz = 1.75;
    k.box('#40305e', 0, 1.2, 0, 2.1, .4, 5).box(color, 0, 1.85, 1.75, 2.7, .95, 1.9).box(color, 0, 1.95, .2, 2.7, 1.1, 1.8).box(color, 0, 1.75, -1.7, 2.7, .75, 2.3).box('#40305e', 0, 2.14, -1.7, 2.2, .06, 1.9)
      .box(color, 0, 3.35, .05, 2.3, .22, 1.7).box('#9fe3f0', 0, 2.85, .88, 2.1, .85, .1, 0, -.2).box('#40305e', 0, 2.9, -.75, 2.3, .9, .12).box('#fff3d6', 0, 1.35, 2.8, 2.9, .4, .3).box('#40305e', 0, 1.95, 2.72, 1.6, .5, .1);
    for (const x of [-1.05, 1.05]) k.box(color, x, 2.85, .8, .16, .9, .16).box(color, x, 2.85, -.7, .16, .9, .16);
    if (!npc) gecko(k, -.35, 2.45, .15, .68); surfboard(k, .5, 2.65, -1.7, '#58d7e8');
    l.ball('#fff2b0', -1, 1.95, 2.72, .3).ball('#fff2b0', 1, 1.95, 2.72, .3); l.box('#ff3b4e', -1.1, 1.8, -2.87, .3, .45, .1).box('#ff3b4e', 1.1, 1.8, -2.87, .3, .45, .1);
  }
  body.add(k.mesh(), l.mesh(glow, false)); g.wheels = [];
  for (const [a, b] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) { const p = new T.Group(), w = wheel(r, .62); p.position.set(a * wx, r, b * wz); p.add(w); g.add(p); g.wheels.push({ p, w, front: b > 0 }); }
  if (!npc) {
    const f = kit().add(new T.TorusGeometry(2.9, .75, 6, 14), '#ffd23f', 0, .7, 0, Math.PI / 2, 0, 0, 1, 1.15, 1).ball('#ffd23f', 0, 2, 4, .95).ball('#ff8a3c', 0, 1.9, 4.95, .4, .5, 1.2, 0).ball('#22183a', -.5, 2.3, 4.7, .16).ball('#22183a', .5, 2.3, 4.7, .16).mesh();
    g.add(f); g.floaty = f; f.visible = false;
    const gl = kit(); const cols = ['#ff5d8f', '#ffd23f', '#ff8a3c', '#fff6e2', '#ff5d8f', '#ffd23f', '#ff8a3c'];
    for (let i = 0; i < 7; i++) { const t = (i - 3) / 3; gl.box(cols[i], t * 4.4, 6.4 - t * t * 1.9, 0, 1.62, .16, 3.2 - Math.abs(t) * 1, 0, .1, -t * .75); }
    gl.box('#40305e', -1.4, 4.3, 0, .1, 3.4, .1, 0, 0, .32).box('#40305e', 1.4, 4.3, 0, .1, 3.4, .1, 0, 0, -.32);
    const gm = gl.mesh(); g.add(gm); g.glider = gm; gm.visible = false;
  }
  return g;
}

/* ---------- animals ---------- */
export const critters = {
  nene() { return kit().ball('#8d745c', 0, .9, 0, .7, .8, 1.3).cyl('#d9c39a', 0, 1.6, .75, .22, 1.1, .18, 6).ball('#2c2436', 0, 2.2, .85, .32).cone('#2c2436', 0, 2.15, 1.25, .12, .4, 4).box('#2c2436', -.25, .25, 0, .1, .5, .1).box('#2c2436', .25, .25, 0, .1, .5, .1).mesh(); },
  cow() { return kit().box('#fff6ea', 0, 1.5, 0, 1.4, 1.3, 2.4).box('#5a3a2c', .1, 1.7, .3, 1.45, .95, .9).box('#fff6ea', 0, 2.1, 1.55, .9, .9, .9).box('#ffb3b8', 0, 1.85, 2.05, .75, .45, .2).box('#5a3a2c', -.65, 2.45, 1.45, .45, .2, .3).box('#5a3a2c', .65, 2.45, 1.45, .45, .2, .3).box('#fff6ea', -.45, .45, .85, .3, .9, .3).box('#fff6ea', .45, .45, .85, .3, .9, .3).box('#fff6ea', -.45, .45, -.85, .3, .9, .3).box('#fff6ea', .45, .45, -.85, .3, .9, .3).mesh(); },
  goat() { return kit().box('#efe2cf', 0, 1.1, 0, .8, .8, 1.5).box('#efe2cf', 0, 1.75, .95, .55, .6, .6).cone('#7d6a58', -.2, 2.25, .8, .1, .6, 4).cone('#7d6a58', .2, 2.25, .8, .1, .6, 4).box('#d8c5aa', -.25, .35, .5, .2, .7, .2).box('#d8c5aa', .25, .35, .5, .2, .7, .2).box('#d8c5aa', -.25, .35, -.5, .2, .7, .2).box('#d8c5aa', .25, .35, -.5, .2, .7, .2).mesh(); },
  honu() { return kit().ball('#4f7d45', 0, .75, 0, 1.35, .5, 1.25).ball('#6d9c55', 0, 1.05, 0, .9, .45, 1.2).ball('#a9c27a', 0, .7, 1.95, .5, .8, 1.1).ball('#22183a', -.3, .85, 2.3, .1).ball('#22183a', .3, .85, 2.3, .1).box('#a9c27a', -1.4, .35, 1, 1.2, .16, .6, .6).box('#a9c27a', 1.4, .35, 1, 1.2, .16, .6, -.6).box('#a9c27a', -1.1, .3, -1.2, .7, .16, .45, -.6).box('#a9c27a', 1.1, .3, -1.2, .7, .16, .45, .6).mesh(); },
  whale() { return kit().ball('#3f5f8f', 0, 0, 0, 3, .85, 2.4, 2).ball('#dfeaf2', 0, -.9, 1.4, 2.4, .7, 2, 1).box('#3f5f8f', 0, .2, -8, 4.6, .4, 1.8).box('#dfeaf2', -3.6, -.5, 1.6, 3.4, .3, 1.3, .5).box('#dfeaf2', 3.6, -.5, 1.6, 3.4, .3, 1.3, -.5).ball('#22183a', -2.1, .5, 4.6, .3).ball('#22183a', 2.1, .5, 4.6, .3).mesh(); },
  dolphin() { return kit().ball('#7fa6c4', 0, 0, 0, .8, .85, 2.4, 1).ball('#e8f2f6', 0, -.25, .3, .65, .7, 2.2, 1).cone('#7fa6c4', 0, .95, -.2, .35, .9, 4).box('#7fa6c4', 0, 0, -2.1, 1.7, .15, .6).ball('#7fa6c4', 0, 0, 2, .28, .8, 1.8, 0).mesh(); },
  manta() {
    const k = kit(), P = [0, .5, 2.2, -6, .2, -.6, 0, -.1, -2.4, 0, .5, 2.2, 0, -.1, -2.4, 6, .2, -.6];
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3));
    k.add(g, '#39508f').ball('#39508f', 0, .1, .3, 1.3, .4, 2, 1).box('#cfe6ff', -.8, .1, 2.8, .3, .2, 1.1).box('#cfe6ff', .8, .1, 2.8, .3, .2, 1.1).box('#39508f', 0, 0, -4, .14, .14, 3.6).box('#cfe6ff', -1.8, .55, .4, 1.4, .06, .5, .5).box('#cfe6ff', 1.8, .55, .4, 1.4, .06, .5, -.5);
    return k.mesh(toonDS);
  },
};
