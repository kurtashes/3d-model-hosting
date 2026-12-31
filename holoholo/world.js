// The island: terrain, roads, sea, sky, plants, towns and landmarks.
import * as T from 'three';
import { kit, Kit, toon, toonDS, glow, lamp, sway, plantGeo, house, critters } from './models.js';
import { TOWNS, PLACES, LIFTS } from './places.js';

export const S = 24, C = 8, X0 = -1760, Z0 = -1960;
const LON0 = -155.45, LAT0 = 19.59, KX = 111.32 * Math.cos(LAT0 * Math.PI / 180) * S, KZ = 110.6 * S;
export const proj = (lon, lat) => [(lon - LON0) * KX, -(lat - LAT0) * KZ];
export let NX = 0, NZ = 0, H, RD;           // heights, distance to nearest road
export const roads = [], colliders = new Map(), scene = new T.Scene(), anim = [];
const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, mix = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { v = clamp((v - a) / (b - a)); return v * v * (3 - 2 * v); };

let seed = 7; export const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const hash = (x, z) => { let n = Math.imul(x, 374761393) + Math.imul(z, 668265263) | 0; n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967296; };
export function noise(x, z) { const i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return mix(mix(hash(i, j), hash(i + 1, j), a), mix(hash(i, j + 1), hash(i + 1, j + 1), a), b); }

/* ---------- ground height, matching the mesh triangles exactly ---------- */
export function hAt(x, z) {
  const u = clamp((x - X0) / C, 0, NX - 1.001), v = clamp((z - Z0) / C, 0, NZ - 1.001), i = u | 0, j = v | 0, fx = u - i, fz = v - j, k = j * NX + i;
  const a = H[k], b = H[k + 1], c = H[k + NX], d = H[k + NX + 1];
  return fx + fz < 1 ? a + (b - a) * fx + (c - a) * fz : d + (c - d) * (1 - fx) + (b - d) * (1 - fz);
}
export const rdAt = (x, z) => { const i = clamp(Math.round((x - X0) / C), 0, NX - 1), j = clamp(Math.round((z - Z0) / C), 0, NZ - 1); return RD[j * NX + i]; };
export const decks = [], ramps = [];
export function ground(x, z, y = 1e9) {
  let h = hAt(x, z);
  for (const d of decks) if (y > d.y - 4 && (x - d.x) ** 2 + (z - d.z) ** 2 < d.r * d.r) h = Math.max(h, d.y);
  for (const r of ramps) { const dx = x - r.x, dz = z - r.z; if (Math.abs(dx) < 9 && Math.abs(dz) < 9) { const f = dx * r.s + dz * r.c, l = dx * r.c - dz * r.s; if (Math.abs(l) < 3.6 && f > -6 && f < 4) h = Math.max(h, r.y + (f + 6) * .36); } }
  return h;
}
export function addCollider(x, z, r, h = 4) { const k = (Math.floor(x / 16) << 16) ^ (Math.floor(z / 16) & 65535); let a = colliders.get(k); if (!a) colliders.set(k, a = []); const o = { x, z, r, h, y: hAt(x, z), b: 0 }; a.push(o); return o; }
export function near(x, z, f) { const i = Math.floor(x / 16), j = Math.floor(z / 16); for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) { const c = colliders.get(((i + a) << 16) ^ ((j + b) & 65535)); if (c) for (const o of c) f(o); } }

/* ---------- climate ---------- */
const spot = (x, z, lon, lat, rx, rz = rx) => { const [a, b] = proj(lon, lat); return Math.exp(-(((x - a) / rx) ** 2 + ((z - b) / rz) ** 2)); };
export function climate(x, z, h) {
  const n = noise(x / 90, z / 90), n2 = noise(x / 28 + 50, z / 28);
  let wet = Math.max(spot(x, z, -155.05, 19.75, 620, 520), spot(x, z, -155.25, 20.0, 520, 260), spot(x, z, -155.2, 19.5, 400, 260), spot(x, z, -155.7, 20.15, 250, 190), .85 * spot(x, z, -155.93, 19.5, 150, 560), .7 * spot(x, z, -155.47, 19.23, 200, 160), .75 * spot(x, z, -154.95, 19.45, 360, 260));
  wet *= 1 - smooth(110, 165, h);
  const pasture = Math.max(spot(x, z, -155.72, 20.08, 300, 260), .8 * spot(x, z, -155.62, 19.02, 280, 160));
  let lava = Math.max(spot(x, z, -155.56, 19.58, 560, 330), 1.1 * spot(x, z, -155.95, 19.82, 190, 300), spot(x, z, -155.77, 19.1, 190, 230), 1.1 * spot(x, z, -155.32, 19.33, 300, 150), 1.05 * spot(x, z, -155.06, 19.34, 280, 90), .95 * spot(x, z, -154.86, 19.49, 90, 90), .9 * spot(x, z, -155.84, 19.9, 110, 110));
  lava = smooth(.36, .5, lava * (.55 + .75 * noise(x / 60 + 9, z / 60 + 3)) * (1 + .25 * (n2 - .5)));
  return { wet, pasture, lava, n, n2, alpine: smooth(135, 185, h + n * 20) };
}
const col = (s => Object.fromEntries(Object.entries(s).map(([k, v]) => [k, new T.Color(v)])))({ wet: '#4fbf4e', wet2: '#2f9c52', past: '#a5d952', dry: '#e8c661', dry2: '#cfa04e', lava: '#4b4157', lava2: '#6a5560', cinder: '#b5644c', cinder2: '#8d4a4a', snow: '#f6f7ff', sand: '#ffe6ab', black: '#3a3346', green: '#8fc93a', white: '#ffffff', cliff: '#7d5a48', bed: '#e9d59d' });
const SPOTS = [[-155.5045, 19.1365, 'black', 26], [-154.842, 19.4585, 'black', 26], [-155.6475, 18.938, 'green', 52], [-155.590, 20.128, 'black', 34], [-155.825, 19.991, 'sand', 30], [-155.8874, 19.9247, 'sand', 26], [-155.733, 20.21, 'black', 20], [-155.0, 19.345, 'black', 40]].map(([a, b, c, r]) => [...proj(a, b), col[c], r]);
const tc = new T.Color();
function groundColor(x, z, h, slope) {
  const c = climate(x, z, h);
  tc.copy(col.dry).lerp(col.dry2, c.n2 * .7).lerp(col.past, clamp(c.pasture * 1.3)).lerp(tc2.copy(col.wet).lerp(col.wet2, c.n), clamp(c.wet * 1.7 - .25));
  if (slope > .75) tc.lerp(c.wet > .5 ? col.wet2 : col.cliff, clamp((slope - .75) * 1.6));
  tc.lerp(tc2.copy(col.cinder).lerp(col.cinder2, c.n2), c.alpine);
  tc.lerp(tc2.copy(col.lava).lerp(col.lava2, c.n2), c.lava * (1 - c.alpine * .4));
  tc.lerp(col.snow, smooth(222, 238, h + c.n2 * 14));
  if (h < 2.6) tc.lerp(c.lava > .5 || (x > 700 && z > -300) ? col.black : col.sand, smooth(2.6, 1.7, h));
  if (h < 30) for (const [a, b, k, r] of SPOTS) { const d = Math.hypot(x - a, z - b); if (d < r) tc.lerp(k, smooth(r, r * .7, d) * smooth(28, 14, h)); }
  if (h < 0) tc.lerp(col.bed, .8);
  return tc;
}
const tc2 = new T.Color();

/* ---------- pixel textures ---------- */
export function pix(w, h, f, rep = true) { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.magFilter = T.NearestFilter; t.minFilter = T.NearestMipmapLinearFilter; t.colorSpace = T.SRGBColorSpace; if (rep) t.wrapS = t.wrapT = T.RepeatWrapping; return t; }
const speckle = pix(32, 32, (g, w, h) => { for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const r = rnd(), v = r < .1 ? 222 : r > .9 ? 255 : 243; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x, y, 1, 1); } });

/* ---------- build steps ---------- */
export async function load(progress) {
  const get = async u => { const r = await fetch(u); if (!r.ok) throw new Error(u + ' ' + r.status); return r.json(); };
  const [hs, rs] = await Promise.all([get('data/heights.json'), get('data/roads.json')]); progress(.3);
  NZ = hs.length; NX = hs[0].length; H = new Float32Array(NX * NZ); hs.forEach((r, j) => { for (let i = 0; i < NX; i++) H[j * NX + i] = r[i] / 10; });
  RD = new Float32Array(NX * NZ).fill(99);
  rs.forEach((r, id) => {
    const p = []; for (let i = 0; i < r.pts.length; i += 2) p.push([r.pts[i], r.pts[i + 1]]);
    const w = r.ref === 'dirt' ? 3.6 : r.ref ? 5.6 : 4.6, o = { id, ref: r.ref === 'dirt' ? '' : r.ref, dirt: r.ref === 'dirt', name: r.name.replace(/[ʻ']/g, '‘'), p, w: w + .9 }; roads.push(o);
    for (let i = 0; i < p.length; i++) for (const t of i + 1 < p.length ? [0, .5] : [0]) {
      const x = t ? (p[i][0] + p[i + 1][0]) / 2 : p[i][0], z = t ? (p[i][1] + p[i + 1][1]) / 2 : p[i][1], a = Math.round((x - X0) / C), b = Math.round((z - Z0) / C);
      for (let j = b - 6; j <= b + 6; j++) for (let q = a - 6; q <= a + 6; q++) if (q >= 0 && j >= 0 && q < NX && j < NZ) { const d = Math.hypot(X0 + q * C - x, Z0 + j * C - z), k = j * NX + q; if (d < RD[k]) RD[k] = d; }
    }
  });
  const wait = () => new Promise(r => setTimeout(r));
  await wait(); terrain(); progress(.5); await wait(); roadMeshes(); sea(); sky(); progress(.62); await wait(); landmarks(); towns(); progress(.78); await wait(); flora(); progress(.92); await wait(); creatures(); cloudsAndRain(); progress(1);
}

const groundMat = new T.MeshToonMaterial({ vertexColors: true, map: speckle, gradientMap: toon.gradientMap }); groundMat.flatShading = true;
function terrain() {
  const N = 48;
  for (let J = 0; J < NZ - 1; J += N) for (let I = 0; I < NX - 1; I += N) {
    const w = Math.min(N, NX - 1 - I), h = Math.min(N, NZ - 1 - J), P = [], Cc = [], U = [], ix = []; let top = -99;
    for (let j = 0; j <= h; j++) for (let i = 0; i <= w; i++) top = Math.max(top, H[(J + j) * NX + I + i]);
    if (top < -9) continue;
    for (let j = 0; j <= h; j++) for (let i = 0; i <= w; i++) {
      const a = I + i, b = J + j, k = b * NX + a, y = H[k], x = X0 + a * C, z = Z0 + b * C;
      const sx = (H[b * NX + Math.min(a + 1, NX - 1)] - H[b * NX + Math.max(a - 1, 0)]) / 16, sz = (H[Math.min(b + 1, NZ - 1) * NX + a] - H[Math.max(b - 1, 0) * NX + a]) / 16;
      const c = groundColor(x, z, y, Math.hypot(sx, sz)); P.push(x, y, z); Cc.push(c.r, c.g, c.b); U.push(x / 20, z / 20);
      if (i < w && j < h) { const q = j * (w + 1) + i, d = q + w + 1; ix.push(q, d, q + 1, q + 1, d, d + 1); }
    }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('color', new T.Float32BufferAttribute(Cc, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.setIndex(ix); g.computeVertexNormals();
    const m = new T.Mesh(g, groundMat); m.receiveShadow = true; scene.add(m);
  }
}

function roadMeshes() {
  const tex = (line, base, edge) => pix(24, 32, (g, w, h) => {
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { g.fillStyle = base[rnd() * base.length | 0]; g.fillRect(x, y, 1, 1); }
    if (edge) { g.fillStyle = '#e8c98a'; g.fillRect(0, 0, 2, h); g.fillRect(w - 2, 0, 2, h); g.fillStyle = '#fff'; g.fillRect(3, 0, 1, h); g.fillRect(w - 4, 0, 1, h); }
    if (line) { g.fillStyle = '#ffd23f'; g.fillRect(11, 0, 2, 18); }
  });
  const mk = (t, o) => new T.MeshToonMaterial({ map: t, gradientMap: toon.gradientMap, polygonOffset: true, polygonOffsetFactor: -o, polygonOffsetUnits: -o * 2 });
  const M = [mk(tex(1, ['#6f6684', '#6a617f', '#746b89'], 1), 3), mk(tex(1, ['#7d7488', '#786f84', '#82798e'], 1), 2), mk(tex(0, ['#c98f5e', '#c08655', '#d29a68'], 0), 1)];
  for (const r of roads) {
    const P = [], U = [], ix = [], n = r.p.length; let L = 0, row = 0;
    r.len = 0; r.cum = [0];
    for (let i = 1; i < n; i++) r.cum.push(r.len += Math.hypot(r.p[i][0] - r.p[i - 1][0], r.p[i][1] - r.p[i - 1][1]));
    const steps = Math.max(1, Math.ceil(r.len / 2.5)), lift = .3 - (r.ref ? 0 : r.dirt ? .1 : .05) + r.id * .0007;
    for (let s = 0; s <= steps; s++) {
      const o = at(r, r.len * s / steps);
      for (let a = 0; a < 7; a++) { const f = (a / 3 - 1) * r.w, x = o.x + o.dz * f, z = o.z - o.dx * f; P.push(x, hAt(x, z) + lift, z); U.push(a / 6, r.len * s / steps / 12); }
      if (s) for (let a = 0; a < 6; a++) { const p = (s - 1) * 7 + a, q = p + 7; ix.push(p, p + 1, q, p + 1, q + 1, q); }
    }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.setIndex(ix); g.computeVertexNormals();
    if (g.attributes.normal.getY(3) < 0) { for (let i = 0; i < ix.length; i += 3) [ix[i], ix[i + 1]] = [ix[i + 1], ix[i]]; g.setIndex(ix); g.computeVertexNormals(); }
    const m = new T.Mesh(g, M[r.ref ? 0 : r.dirt ? 2 : 1]); m.receiveShadow = true; scene.add(m);
  }
}
export function at(r, d) { // point + direction at distance d along a road
  d = clamp(d, 0, r.len); let a = 0, b = r.cum.length - 1; while (b - a > 1) { const m = a + b >> 1; r.cum[m] <= d ? a = m : b = m; }
  const p = r.p[a], q = r.p[b], l = r.cum[b] - r.cum[a] || 1, t = (d - r.cum[a]) / l, dx = (q[0] - p[0]) / l, dz = (q[1] - p[1]) / l;
  let ex = dx, ez = dz; if (a > 0 && t < .5) { const o = r.p[a - 1], m = Math.hypot(p[0] - o[0], p[1] - o[1]) || 1, k = .5 + t; ex = mix((p[0] - o[0]) / m, dx, k); ez = mix((p[1] - o[1]) / m, dz, k); } else if (b < r.p.length - 1 && t >= .5) { const o = r.p[b + 1], m = Math.hypot(o[0] - q[0], o[1] - q[1]) || 1, k = t - .5; ex = mix(dx, (o[0] - q[0]) / m, k); ez = mix(dz, (o[1] - q[1]) / m, k); }
  const m = Math.hypot(ex, ez) || 1; return { x: p[0] + (q[0] - p[0]) * t, z: p[1] + (q[1] - p[1]) * t, dx: ex / m, dz: ez / m };
}
export function nearestRoad(x, z) { let best = { d: 1e9 }; for (const r of roads) for (let i = 0; i < r.p.length; i++) { const d = (r.p[i][0] - x) ** 2 + (r.p[i][1] - z) ** 2; if (d < best.d) best = { d, r, i }; } best.d = Math.sqrt(best.d); return best; }

/* ---------- sea & sky share these uniforms ---------- */
export const U = { t: { value: 0 }, sun: { value: new T.Vector3(0, 1, 0) }, top: { value: new T.Color() }, mid: { value: new T.Color() }, hor: { value: new T.Color() }, sunC: { value: new T.Color() }, night: { value: 0 }, fog: { value: new T.Vector2(500, 3200) }, lit: { value: new T.Color() }, hmap: { value: null } };
const SKYFN = `uniform vec3 sun,top,mid,hor,sunC; uniform float night,t;
float hh(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float nn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hh(i),hh(i+vec2(1,0)),f.x),mix(hh(i+vec2(0,1)),hh(i+vec2(1,1)),f.x),f.y);}
vec3 skyc(vec3 d){float y=max(d.y,0.);vec3 c=mix(hor,mid,smoothstep(0.,.22,y));c=mix(c,top,smoothstep(.15,.75,y));
float s=max(dot(d,sun),0.);c+=sunC*(pow(s,5.)*.22+pow(s,40.)*.35)*(1.-night);return c;}`;
function sky() {
  const m = new T.Mesh(new T.SphereGeometry(5000, 32, 20), new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false, uniforms: U, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: SKYFN + `varying vec3 d;void main(){vec3 v=normalize(d);vec3 c=skyc(v);float s=dot(v,sun);
    c=mix(c,vec3(1.5,1.25,.85)*mix(vec3(1),sunC,.5),smoothstep(.9945,.9955,s)*(1.-night));
    if(v.y>.0){vec2 q=v.xz/(v.y+.12);float k=nn(q*1.3+t*.006)*.6+nn(q*3.1-t*.004)*.4;float b=smoothstep(.56,.62,k)*smoothstep(.02,.16,v.y);
      vec3 cl=mix(mix(vec3(1.),hor,.45),sunC*1.15,.45*pow(max(s,0.),2.))*(1.-night*.82);c=mix(c,cl,b*.7);
      vec3 g=floor(v*170.);float st=step(.9965,hh(g.xy+g.z*7.3));c+=st*night*(.6+.4*sin(t*2.+g.x))*(1.-b);
      float mw=smoothstep(.22,0.,abs(dot(v,normalize(vec3(.6,.3,.75)))))*nn(v.xy*9.)*night;c+=vec3(.16,.13,.3)*mw;
      float mo=dot(v,normalize(vec3(-sun.x*.8,.55,-.5)));c=mix(c,vec3(1.,.97,.86),smoothstep(.9975,.998,mo)*night);}
    gl_FragColor=vec4(c,1.);}` }));
  m.frustumCulled = false; m.renderOrder = -10; m.name = 'sky'; scene.add(m); scene.sky = m;
}
function sea() {
  const d = new Uint8Array(NX * NZ); for (let i = 0; i < d.length; i++) d[i] = clamp((H[i] + 27) / 30) * 255;
  const tx = new T.DataTexture(d, NX, NZ, T.RedFormat); tx.magFilter = tx.minFilter = T.LinearFilter; tx.unpackAlignment = 1; tx.needsUpdate = true; U.hmap.value = tx;
  const m = new T.Mesh(new T.PlaneGeometry(12000, 12000).rotateX(-Math.PI / 2), new T.ShaderMaterial({
    uniforms: U, vertexShader: 'varying vec3 w;void main(){w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}',
    fragmentShader: SKYFN + `uniform sampler2D hmap;uniform vec2 fog;uniform vec3 lit;varying vec3 w;void main(){
    vec2 uv=(w.xz-vec2(${X0}.,${Z0}.))/${C}./vec2(${NX}.,${NZ}.);uv+=.5/vec2(${NX}.,${NZ}.);float in1=step(0.,uv.x)*step(uv.x,1.)*step(0.,uv.y)*step(uv.y,1.);
    float dep=in1>.5?max(0.,27.-texture2D(hmap,uv).r*30.):26.;vec3 V=w-cameraPosition;float D=length(V);V/=D;
    vec2 p=floor(w.xz*1.1)/1.1;float wob=nn(p*.06+t*.12)*2.;
    vec3 c=mix(vec3(.42,.93,.82),vec3(.06,.66,.76),smoothstep(.6,5.,dep+wob));c=mix(c,vec3(.03,.36,.66),smoothstep(5.,18.,dep+wob*2.));
    float reef=step(.62,nn(p*.09))*smoothstep(1.5,3.,dep)*smoothstep(11.,7.,dep);c=mix(c,c*vec3(.55,.78,.85),reef*.6);c*=lit;
    float fr=pow(1.-max(-V.y,0.),4.);vec3 R=vec3(V.x,-V.y,V.z);c=mix(c,skyc(normalize(R+vec3(0,.03,0))),fr*.72);
    float gl=nn(p*vec2(.32,.32)+vec2(t*.9,t*.5))*nn(p*.45-vec2(t*.6,-t*.8));float sp=pow(max(dot(normalize(vec3(R.x,abs(R.y)*.55,R.z)),normalize(vec3(sun.x,max(sun.y,.02),sun.z))),0.),24.);
    c+=sunC*sp*(.25+step(.42,gl)*1.3)*(1.-night*.8)*exp(-D*.00025);
    c+=step(.74,gl)*.22*lit*exp(-D*.006);
    float f=sin(dep*2.1-t*1.25+nn(p*.12)*5.);float foam=smoothstep(3.4,.9,dep)*step(.55,f)+step(dep+nn(p*.35+t*.3)*.5,1.35);c=mix(c,lit*1.05,clamp(foam,0.,1.)*.85*exp(-D*.0016));
    vec3 fc=hor+sunC*pow(max(dot(V,sun),0.),5.)*.2*(1.-night);c=mix(c,fc,smoothstep(fog.x,fog.y*1.35,D));gl_FragColor=vec4(c,1.);}` }));
  m.name = 'sea'; scene.add(m); scene.sea = m;
}

/* ---------- plants ---------- */
export const chunks = [];
function flora() {
  const B = {}, G = 240, put = (type, x, z, s) => { const k = type + '|' + Math.floor(x / G) + '|' + Math.floor(z / G); (B[k] || (B[k] = [])).push(x, z, s); };
  const solid = { palm: .9, jungle: .9, ohia: .8, euca: .8, monkeypod: 1, kiawe: .6, rock: 1 };
  for (let z = Z0; z < Z0 + NZ * C; z += 11) for (let x = X0; x < X0 + NX * C; x += 11) {
    const px = x + rnd() * 10, pz = z + rnd() * 10, h = hAt(px, pz); if (h < 1.1) { rnd(); continue; }
    const rd = rdAt(px, pz); if (rd < 15) continue;
    if (LP.some(q => Math.hypot(q[0] - px, q[1] - pz) < q[2] * .75)) continue;
    const c = climate(px, pz, h), r = rnd(), edge = rd < 38 ? 1 : .62, open = hAt(px + 9, pz) < .4 || hAt(px - 9, pz) < .4 || hAt(px, pz + 9) < .4 || hAt(px, pz - 9) < .4;
    const slope = Math.abs(hAt(px + 4, pz) - h) + Math.abs(hAt(px, pz + 4) - h); let t = null, s = .8 + rnd() * .5;
    if (c.alpine > .45) { if (r < .05) t = 'rock'; }
    else if (h < 9 && open && r < .5) t = 'palm';
    else if (h < 12 && c.lava < .5 && r < .22 * edge) t = 'palm';
    else if (c.lava > .5) { if (r < .13) t = 'rock'; else if (c.wet > .3 && r < .3) t = 'ohia'; else if (r < .17) t = 'fern'; }
    else if (slope > 9) { if (r < .2) t = 'fern'; }
    else if (px < -900 && h > 14 && h < 75 && c.wet > .42) { t = r < .4 * edge ? 'coffee' : r < .55 ? 'jungle' : r < .62 ? 'flower' : null; }
    else if (c.wet > .45) { const pun = px > 500 && pz > 150; t = r < .3 * edge ? (pun ? 'ohia' : 'jungle') : r < .42 * edge ? 'fern' : r < .5 ? (pun ? 'jungle' : 'euca') : r < .57 ? 'flower' : r < .6 ? 'palm' : null; }
    else if (c.pasture > .4) { if (r < .05) t = 'monkeypod'; else if (r < .1) t = 'grass'; else if (r < .12) t = 'euca'; }
    else if (r < .1 * edge) t = 'kiawe'; else if (r < .27) t = 'grass'; else if (r < .29) t = 'rock'; else if (r < .31 && rd < 30) t = 'flower';
    if (!t) continue; if (t === 'palm') s *= 1.05; let bad = false; near(px, pz, o => { if (o.b && Math.hypot(o.x - px, o.z - pz) < o.r + 3) bad = true; }); if (bad) continue;
    put(t, px, pz, s); if (solid[t]) addCollider(px, pz, solid[t] * s, 5);
  }
  const M = new T.Matrix4(), Q = new T.Quaternion(), up = new T.Vector3(0, 1, 0), P = new T.Vector3(), Sc = new T.Vector3();
  for (const k in B) {
    const [type, a, b] = k.split('|'), L = B[k], n = L.length / 3, small = type === 'grass' || type === 'fern' || type === 'flower' || type === 'rock' || type === 'coffee';
    const m = new T.InstancedMesh(plantGeo[type], small ? toonDS : sway, n);
    for (let i = 0; i < n; i++) { const x = L[i * 3], z = L[i * 3 + 1], s = L[i * 3 + 2]; m.setMatrixAt(i, M.compose(P.set(x, hAt(x, z) - .25, z), Q.setFromAxisAngle(up, rnd() * 6.28), Sc.set(s, s * (.9 + rnd() * .25), s))); }
    m.castShadow = !small; m.computeBoundingSphere(); scene.add(m); chunks.push({ m, x: (+a + .5) * G, z: (+b + .5) * G, small });
  }
}

/* ---------- towns ---------- */
function towns() {
  const walls = ['#ff9f8a', '#ffe08a', '#8fe0d0', '#a8cfff', '#ffb8d2', '#fff1d6', '#b9e08f', '#d3b6ff'], roofs = ['#d9534f', '#3f8f86', '#c4683f', '#4e6fa8', '#8f4a62'], sets = {};
  for (const [, lon, lat, n, R] of TOWNS) {
    const [cx, cz] = proj(lon, lat), sp = []; let made = 0;
    for (const r of roads) if (!r.dirt) for (let d = 4; d < r.len; d += 8.6) { const o = at(r, d), q = Math.hypot(o.x - cx, o.z - cz); if (q < R) sp.push([q + rnd() * 25, o, r]); }
    sp.sort((a, b) => a[0] - b[0]);
    for (const [, o, r] of sp) for (const side of rnd() < .5 ? [1, -1] : [-1, 1]) {
      if (made >= n) break; const off = r.w + 8.5 + rnd() * 3, x = o.x + o.dz * off * side, z = o.z - o.dx * off * side, h = hAt(x, z);
      if (h < 1.3 || rdAt(x, z) < 6.5 || nearestRoadCheap(x, z) < 8.5 || LP.some(q => Math.hypot(q[0] - x, q[1] - z) < q[2])) continue;
      let ok = true; near(x, z, c => { if (Math.hypot(c.x - x, c.z - z) < c.r + 4.6) ok = false; }); if (!ok) continue;
      const kind = rnd() < .4 ? 1 : 0, w = rnd() * walls.length | 0, f = rnd() * roofs.length | 0, k = kind + '|' + w + '|' + f;
      (sets[k] || (sets[k] = [])).push([x, h, z, Math.atan2(-o.dz * side, o.dx * side)]); addCollider(x, z, 3.7, 7).b = 1; made++;
    }
  }
  const M = new T.Matrix4();
  for (const k in sets) { const [kind, w, f] = k.split('|'), [g, l] = house(walls[w], roofs[f], +kind), L = sets[k]; const a = new T.InstancedMesh(g, toon, L.length), b = new T.InstancedMesh(l, lamp, L.length); L.forEach(([x, y, z, r], i) => { M.makeRotationY(r).setPosition(x, y - .2, z); a.setMatrixAt(i, M); b.setMatrixAt(i, M); }); a.castShadow = a.receiveShadow = true; scene.add(a, b); }
}
function nearestRoadCheap(x, z) { let b = 1e9; for (const r of roads) for (let i = 0; i < r.p.length; i++) { const dx = r.p[i][0] - x, dz = r.p[i][1] - z; if (dx > -20 && dx < 20 && dz > -20 && dz < 20) b = Math.min(b, Math.hypot(dx, dz)); } return b; }

/* ---------- landmarks ---------- */
const LP = [];                 // keep-out circles [x, z, r]
export const places = [], lifts = [], holes = [];
export const lavaMat = new T.ShaderMaterial({ uniforms: U, vertexShader: 'varying vec3 w;void main(){w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}', fragmentShader: SKYFN + 'varying vec3 w;void main(){vec2 p=floor(w.xz*1.4+w.y)/1.4;float a=nn(p*.16+t*.1),b=nn(p*.35-t*.16);float k=smoothstep(.03,.16,abs(a-b));vec3 c=mix(vec3(1.7,1.05,.25),vec3(1.05,.2,.06),k);c=mix(c,vec3(.24,.07,.1),step(.36,abs(a-b)));gl_FragColor=vec4(c,1.);}' });
const fallMat = new T.ShaderMaterial({ side: T.DoubleSide, uniforms: U, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: SKYFN + 'uniform vec3 lit;varying vec2 u;void main(){vec2 p=floor(u*vec2(14.,40.))/vec2(14.,40.);float a=nn(vec2(p.x*9.,p.y*7.+t*4.));gl_FragColor=vec4(mix(vec3(.55,.85,.95),vec3(1.),step(.45,a))*lit,1.);}' });
const bowMat = new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: U, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform float night;varying vec2 u;void main(){float k=floor(u.y*6.);vec3 c=k<1.?vec3(.62,.35,.95):k<2.?vec3(.25,.55,1.):k<3.?vec3(.3,.85,.45):k<4.?vec3(1.,.9,.3):k<5.?vec3(1.,.6,.25):vec3(1.,.32,.36);gl_FragColor=vec4(c,.5*(1.-night)*smoothstep(0.,.12,u.x)*smoothstep(1.,.88,u.x));}' });
function bow(R, w) { const g = new T.PlaneGeometry(1, 1, 40, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = (p.getX(i) + .5) * Math.PI, r = R + p.getY(i) * w; p.setXYZ(i, Math.cos(a) * r, Math.sin(a) * r, 0); } return new T.Mesh(g, bowMat); }
export function sign(text, sub) {
  const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = 256; c.height = 80; const F = '"Nunito","Trebuchet MS",sans-serif';
  g.fillStyle = '#fff6e2'; g.fillRect(0, 0, 256, 80); g.fillStyle = '#8a4f35'; g.fillRect(5, 5, 246, 70); g.fillStyle = '#fff6e2'; g.textAlign = 'center'; g.textBaseline = 'middle';
  let s = 40; do g.font = `900 ${s--}px ${F}`; while (g.measureText(text).width > 230); g.fillText(text, 128, 43);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; const o = new T.Group(), k = kit().box('#6b3f2c', -2.6, 1.6, 0, .35, 3.4, .35).box('#6b3f2c', 2.6, 1.6, 0, .35, 3.4, .35).box('#8a4f35', 0, 3.4, 0, 7.4, 2.4, .3).mesh();
  const f = new T.Mesh(new T.PlaneGeometry(7.2, 2.25), new T.MeshToonMaterial({ map: t, gradientMap: toon.gradientMap })); f.position.set(0, 3.4, .17); const f2 = f.clone(); f2.rotation.y = Math.PI; f2.position.z = -.17; o.add(k, f, f2); return o;
}
const MODELS = {
  none() { return new T.Group(); },
  kona() { const k = kit(), l = kit(); // stone church with a white steeple, and a palace on the water
    k.box('#6d6474', 0, 3, 0, 7, 6, 11).add(new T.ConeGeometry(6.2, 3.4, 4), '#c4524a', 0, 7.6, 0, 0, Math.PI / 4, 0, 1, 1, 1.4).box('#6d6474', 0, 4.5, 6.5, 3.6, 9, 3.4).box('#fff', 0, 10.6, 6.5, 3, 3.6, 3).cone('#fff', 0, 15.2, 6.5, 2, 6.2, 4, .785).box('#6b3f2c', 0, 1.5, 8.3, 1.7, 3, .2);
    k.box('#f7dfb4', -14, 3, 1, 10, 6, 7).box('#fff', -14, 3.2, 5.4, 10.4, .3, 2.2).box('#fff', -14, 6.2, 1.5, 11, .4, 9).add(new T.ConeGeometry(7, 2.4, 4), '#5f8f82', -14, 7.5, 1, 0, .785, 0); for (let i = 0; i < 5; i++) k.box('#fff', -18.6 + i * 2.3, 3, 6.2, .35, 6, .35);
    for (let i = 0; i < 4; i++) l.box('#ffe49a', -17.5 + i * 2.3, 1.7, 4.55, 1.1, 1.8, .1).box('#ffe49a', -17.5 + i * 2.3, 4.7, 4.55, 1.1, 1.6, .1); const g = new T.Group(); g.add(k.mesh(), l.mesh(lamp, false)); g.R = 13; return g; },
  airport() { const k = kit(); for (let i = 0; i < 3; i++) k.box('#fff1d6', i * 9 - 9, 1.5, 0, 6, 3, 6).cone('#c99a55', i * 9 - 9, 5, 0, 6, 4.2, 6); k.box('#5e566e', 0, .15, 20, 60, .3, 9); for (let i = 0; i < 7; i++) k.box('#fff', i * 8 - 24, .35, 20, 4, .06, .6); const g = new T.Group(); g.add(k.mesh()); g.R = 16;
    const p = kit().ball('#fff', 0, 0, 0, 1.5, 1, 4.6, 2).box('#fff', 0, -.2, 0, 13, .3, 2.4).box('#ff5d8f', 0, 1.9, -5.4, .3, 3.2, 2).box('#ff5d8f', 0, .6, -5.8, 5, .25, 1.4).cyl('#8f6fd6', -3.4, -.8, .6, .6, 2, .6, 8, Math.PI / 2).cyl('#8f6fd6', 3.4, -.8, .6, .6, 2, .6, 8, Math.PI / 2).mesh(); g.add(p);
    anim.push(t => { const a = t * .09; p.position.set(Math.cos(a) * 210 - 60, 62 + Math.sin(a * 2) * 26, Math.sin(a) * 170); p.rotation.set(0, -a, -.28); }); return g; },
  hilton() { const k = kit(), l = kit(), g = new T.Group(); [[-15, 11], [0, 15], [15, 11]].forEach(([x, h], i) => { k.box('#f3dcc0', x, h / 2, -6, 11, h, 7).box('#fff', x, h + .3, -6, 12, .7, 8).add(new T.ConeGeometry(7, 2.6, 4), '#3f8f86', x, h + 1.8, -6, 0, .785, 0); for (let a = 0; a < 4; a++) for (let b = 1; b < h / 3; b++) l.box('#ffe49a', x - 3.9 + a * 2.6, b * 3, -2.45, 1.4, 1.5, .1).box('#ffe49a', x - 3.9 + a * 2.6, b * 3, -9.55, 1.4, 1.5, .1), k.box('#fff', x - 3.9 + a * 2.6, b * 3 - 1, -2.3, 2, .3, .7); });
    k.cyl('#e8d3a0', 0, .2, 10, 11, .5, 11, 18).cyl('#39c6d6', 0, .45, 10, 9.6, .2, 9.6, 18); g.add(k.mesh(), l.mesh(lamp, false)); const d = critters.dolphin(), d2 = critters.dolphin(); g.add(d, d2); g.R = 20;
    const tram = kit().box('#ff6f61', 0, 1.3, 0, 7, 2, 2.2).box('#9fe3f0', 0, 1.7, 0, 6, .8, 2.3).box('#fff', 0, 2.5, 0, 7.2, .3, 2.5).mesh(); g.add(tram); anim.push(t => { tram.position.set(Math.sin(t * .35) * 17, .2, 1); [d, d2].forEach((o, i) => { const a = t * 1.1 + i * 3.1, r = 6; o.position.set(Math.cos(a) * r, Math.sin(a * 2) * 2.6, 10 + Math.sin(a) * r); o.rotation.set(-Math.cos(a * 2) * .8, -a, 0); }); }); return g; },
  market() { const k = kit(), l = kit(), c = ['#ff8a72', '#ffd86b', '#7fdccb', '#ffb3d1']; for (let i = 0; i < 4; i++) { const x = i * 6 - 9; k.box(c[i], x, 2, -2, 5.6, 4, 6).box('#fff', x, 4.3, -2, 6, .5, 6.4).add(new T.ConeGeometry(4.3, 2, 4), '#8f4a62', x, 5.5, -2, 0, .785, 0); for (let j = 0; j < 4; j++) k.box(j % 2 ? '#fff' : c[i], x - 2.1 + j * 1.4, 3, 2, 1.4, .2, 2.4, 0, .3); l.box('#ffe49a', x, 1.8, 1.05, 3.6, 1.8, .1); }
    k.cyl('#fff', 9, 1.2, 7, 1.5, 2.4, 1.7, 8).ball('#ff5d6c', 8.4, 3.3, 7, 1.5, .9).ball('#ffd23f', 9.5, 3.5, 7, 1.4, .9).ball('#3fb8ff', 9, 4.4, 7, 1.2, .9); const g = new T.Group(); g.add(k.mesh(), l.mesh(lamp, false)); g.R = 13; return g; },
  beach() { const k = kit(), c = ['#ff5d6c', '#ffd23f', '#3fb8ff', '#ff8ad0', '#7be07a']; for (let i = 0; i < 9; i++) { const x = (i % 5) * 7 - 14 + rnd() * 3, z = (i / 5 | 0) * 8 - 4 + rnd() * 3; k.cyl('#fff', x, 1.6, z, .1, 3.4, .1, 5).add(new T.ConeGeometry(2.6, 1.1, 8), c[i % 5], x, 3.6, z).box(c[(i + 2) % 5], x + 2, .25, z + 1, 1.3, .12, 3); } k.box('#fff', 8, 3, -9, 3, 2.4, 3).box('#ff5d6c', 8, 4.5, -9, 3.6, .5, 3.6); for (const a of [-1, 1]) for (const b of [-1, 1]) k.box('#fff', 8 + a * 1.2, 1, -9 + b * 1.2, .25, 2.4, .25); const g = new T.Group(); g.add(k.mesh()); return g; },
  heiau() { const k = kit(); k.box('#5a4d58', 0, 1.6, 0, 22, 3.4, 13).box('#6b5c66', 0, 4, -1.5, 18, 1.8, 9).box('#78687a', 0, 5.3, -2, 15, .9, 6); for (let i = 0; i < 16; i++) k.ball(i % 2 ? '#6b5c66' : '#4d4250', -10 + (i % 8) * 2.8, .8, i < 8 ? 6.8 : -6.8, 1.3, .8, 1, 0); const g = new T.Group(); g.add(k.mesh()); g.R = 11; return g; },
  wind() { const g = new T.Group(); for (let i = 0; i < 5; i++) { const x = (i - 2) * 13, z = (i % 2) * 9; const p = kit().cyl('#fff', 0, 8, 0, .7, 17, .4, 7).box('#fff', 0, 16.6, .2, 1.1, 1.1, 2.4).mesh(), b = kit().box('#fff', 0, 3.6, 0, .8, 7, .2).box('#fff', 3.1, -1.8, 0, .8, 7, .2, 0, 0, -2.094).box('#fff', -3.1, -1.8, 0, .8, 7, .2, 0, 0, 2.094).ball('#ff5d8f', 0, 0, .2, .7).mesh(); p.position.set(x, 0, z); b.position.set(x, 16.6, z + 1.6); g.add(p, b); anim.push(t => { b.rotation.z = -t * 2.2 - i; }); (g.C || (g.C = [])).push([x, z, 1]); } g.sink = 1; return g; },
  lookout() { const g = new T.Group(); g.add(kit().box('#a9794f', 0, .4, 0, 12, .6, 7).box('#8a5f3d', 0, 1.7, 3.3, 12, .25, .25).box('#8a5f3d', 0, 1.1, 3.3, 12, .2, .2).box('#8a5f3d', -5.8, 1.1, 3.3, .3, 1.6, .3).box('#8a5f3d', 0, 1.1, 3.3, .3, 1.6, .3).box('#8a5f3d', 5.8, 1.1, 3.3, .3, 1.6, .3).cyl('#4e6fa8', 3, 1.4, 1.8, .2, 2, .2, 6).cyl('#ffc233', 3, 2.6, 1.9, .4, 1.3, .5, 7, 1.4).mesh()); return g; },
  boot() { const g = new T.Group(); g.add(kit().box('#b8683a', 0, 5.6, -1, 4.6, 8, 4.6).box('#b8683a', 0, 1.9, 1.4, 4.4, 2.8, 8.6).ball('#b8683a', 0, 2, 5.6, 2.2, .75, 1.3).box('#5a3325', 0, .5, 1.6, 4.8, .8, 9.8).box('#5a3325', 0, 1.2, -2, 4.8, 2, 2.6).box('#ffd23f', 0, 8.8, -1, 4.9, .7, 4.9).add(new T.TorusGeometry(1, .28, 5, 10), '#ffd23f', 2.4, 5.8, -1, 0, Math.PI / 2, 0).add(new T.TorusGeometry(1, .28, 5, 10), '#ffd23f', -2.4, 5.8, -1, 0, Math.PI / 2, 0).box('#8a5f3d', -12, 1.2, 2, 14, .25, .25).box('#8a5f3d', -12, 2, 2, 14, .25, .25).box('#8a5f3d', -18, 1.2, 2, .4, 2.5, .4).box('#8a5f3d', -12, 1.2, 2, .4, 2.5, .4).box('#8a5f3d', -6, 1.2, 2, .4, 2.5, .4).mesh()); g.R = 5; return g; },
  waipio() { const g = MODELS.lookout(); return g; },
  malasada() { const g = new T.Group(), k = kit().box('#ffd1dc', 0, 2.2, 0, 10, 4.4, 7).box('#fff', 0, 4.7, 0, 11, .6, 8).box('#ff5d8f', 0, 3.2, 4.4, 10, .25, 2.4, 0, .25).add(new T.TorusGeometry(2.5, 1.1, 8, 14), '#d9964f', 0, 8.4, 0).add(new T.TorusGeometry(2.55, .95, 6, 14), '#ff9ec4', 0, 8.4, .35); for (let i = 0; i < 12; i++) k.box(['#fff', '#ffd23f', '#5fd0ff'][i % 3], Math.cos(i * .52) * 2.5, 8.4 + Math.sin(i * .52) * 2.5, 1.35, .22, .6, .15, 0, 0, i); g.add(k.mesh(), kit().box('#ffe49a', -2.6, 2, 3.55, 3.2, 1.9, .1).box('#ffe49a', 2.6, 2, 3.55, 3.2, 1.9, .1).mesh(lamp, false)); g.R = 7; return g; },
  lighthouse() { const g = new T.Group(), l = kit().ball('#ffe98a', 0, 11.6, 0, 1).mesh(glow, false); g.add(kit().cyl('#fff', 0, 5, 0, 2, 10, 1.4, 9).cyl('#ff5d6c', 0, 4, 0, 1.92, 2, 1.76, 9).cyl('#ff5d6c', 0, 8, 0, 1.65, 1.8, 1.52, 9).cyl('#40305e', 0, 10.3, 0, 2, .5, 2, 9).cone('#ff5d6c', 0, 13.4, 0, 1.9, 1.9, 9).mesh(), l); g.R = 3; return g; },
  falls(p) { const g = new T.Group(), h = p.big ? 30 : 15, k = kit(); for (const [a, b, q, w] of [[-9, -4, 8.5, 5.6], [9, -4, 8.5, 5.6], [-15, -6, 7, 4], [15, -6, 7, 4]]) { const H2 = Math.abs(a) > 10 ? h * .62 : h; k.cyl('#5b6152', a, H2 * .25, b, q, H2 * .5 + 2, q * .88, 7).cyl('#6d7560', a * .97, H2 * .72, b, q * .84, H2 * .55, w, 7).ball('#46b552', a, H2, b, w * 1.15, .4); } k.box('#3d4b44', 0, h / 2 - .6, -5, 8, h, 8).ball('#46b552', -9, h + .6, -3, 6, .4).ball('#3aa04a', 9, h + .6, -3, 6, .4).ball('#46b552', 0, h + .3, -8, 6, .3); for (let i = 0; i < 9; i++) k.ball(i % 2 ? '#2f9a4c' : '#5fc25a', (i % 2 ? -1 : 1) * (5.5 + (i % 3) * 3), 2 + i * h / 11, .6, 1.8, .8, .7); k.cyl('#2bb4c9', 0, .25, 5, 8, .5, 8, 12).cyl('#6b5c66', 0, .1, 5, 9, .5, 9, 12); g.add(k.mesh());
    const f = new T.Mesh(new T.PlaneGeometry(5, h), fallMat); f.position.set(0, h / 2, -.6); g.add(f); if (p.bow) { const b = bow(17, 5); b.position.set(0, -1, 4); g.add(b); } g.C = [[-8, -4, 7], [8, -4, 7], [0, -5, 6]]; g.off = 24; return g; },
  banyan() { const g = new T.Group(), k = kit(); for (let i = 0; i < 9; i++) k.cyl(i % 2 ? '#8b6f5a' : '#7a604d', Math.cos(i * .7) * 2.1 * (i % 3 ? 1 : .4), 3, Math.sin(i * .7) * 2.1 * (i % 3 ? 1 : .4), .9, 6.4, .55, 6); for (let i = 0; i < 12; i++) k.cyl('#a08871', Math.cos(i * 2.4) * (4 + i % 3 * 1.4), 2.9, Math.sin(i * 2.4) * (4 + i % 3 * 1.4), .16, 6, .16, 4); k.ball('#2f9a4c', 0, 8, 0, 8, .42).ball('#46b552', 3, 9.8, 2, 5, .42).ball('#3aa04a', -4, 9.4, -2, 4.6, .42); g.add(k.mesh()); g.R = 4; return g; },
  cave() { const g = new T.Group(), k = kit(); for (let i = 0; i < 9; i++) { const a = i / 8 * Math.PI; k.ball(i % 2 ? '#5a4d58' : '#6b5c66', Math.cos(a) * 6.4, Math.sin(a) * 6.2, 0, 2.5, 1, 1.5, 0); } k.cyl('#17101f', 0, 0, -.4, 5.6, .6, 5.6, 14, Math.PI / 2); for (let i = 0; i < 9; i++) k.ball('#3aa04a', Math.cos(i / 8 * Math.PI) * 7.6, Math.sin(i / 8 * Math.PI) * 8, -.6, 1.7, .7, 1, 0); g.add(k.mesh(), kit().ball('#ffb347', -4, 1, 1.6, .4).ball('#ffb347', 4, 1, 1.6, .4).mesh(glow, false)); g.C = [[-5, 0, 2.4], [5, 0, 2.4], [0, -1, 3]]; return g; },
  lavatree() { const g = new T.Group(), k = kit(); for (let i = 0; i < 9; i++) { const a = i * 2.4, r = 3 + i * 1.1, h = 3 + (i * 37 % 5); k.cyl('#51465a', Math.cos(a) * r, h / 2, Math.sin(a) * r, 1.1, h, .7, 6).cyl('#231b2c', Math.cos(a) * r, h + .02, Math.sin(a) * r, .45, .1, .45, 6).ball('#5fae52', Math.cos(a) * r + .8, .5, Math.sin(a) * r, .8, .6, 1, 0); } g.add(k.mesh()); g.R = 8; return g; },
  pohoiki() { const g = new T.Group(); g.add(kit().cyl('#5a4d58', -9, .2, 0, 6, .7, 6, 10).cyl('#5fd6cf', -9, .45, 0, 5, .3, 5, 10).cyl('#5a4d58', 2, .2, -5, 4, .7, 4, 9).cyl('#5fd6cf', 2, .45, -5, 3.2, .3, 3.2, 9).box('#a9794f', 11, 1.6, -3, 6, .3, 6).cone('#c99a55', 11, 4.6, -3, 5, 2.6, 4, .785).box('#8a5f3d', 8.5, 1.8, -.5, .3, 3.6, .3).box('#8a5f3d', 13.5, 1.8, -.5, .3, 3.6, .3).box('#8a5f3d', 8.5, 1.8, -5.5, .3, 3.6, .3).box('#8a5f3d', 13.5, 1.8, -5.5, .3, 3.6, .3).mesh()); g.steam = [[-9, 1, 0], [2, 1, -5]]; return g; },
  flame() { const g = new T.Group(), k = kit(); for (let i = 0; i < 11; i++) k.ball(i % 2 ? '#51465a' : '#6b5c66', Math.cos(i * .571) * 3.4, .6, Math.sin(i * .571) * 3.4, 1.3, .9, 1, 0); const f = kit().cone('#ff6a2b', 0, 2.8, 0, 1.9, 5.6, 6).cone('#ffb52e', .1, 2.2, .5, 1.3, 4, 6).cone('#fff2a8', 0, 1.6, .9, .7, 2.6, 5).mesh(glow, false); g.add(k.mesh(), f); anim.push(t => { f.scale.set(1 + Math.sin(t * 9) * .08, 1 + Math.sin(t * 7.3) * .16 + Math.sin(t * 13) * .07, 1); f.rotation.y = Math.sin(t * 3) * .3; }); g.R = 4; g.scale.setScalar(1.6); return g; },
  winery() { const g = new T.Group(), k = kit().box('#f7e3bd', 0, 2.4, 0, 11, 4.8, 7).add(new T.ConeGeometry(8, 3, 4), '#8e3b5c', 0, 6.3, 0, 0, .785, 0, 1.05, 1, .8).box('#6b3f2c', 0, 1.6, 3.55, 2, 3.2, .1); for (const [x, y] of [[-7.5, 1], [-9.8, 1], [-8.6, 2.9]]) k.cyl('#a9694a', x, y, 3, 1, 2.2, 1, 9, Math.PI / 2); for (let r = 0; r < 4; r++) for (let i = 0; i < 6; i++) k.box('#4a9a4a', i * 3.2 - 8, 1, -8 - r * 3, 2.6, 1.6, .8).ball('#7a3aa8', i * 3.2 - 8, 1, -7.5 - r * 3, .45, 1.2, 1, 0); g.add(k.mesh(), kit().box('#ffe49a', -3.4, 2.6, 3.55, 1.8, 1.6, .1).box('#ffe49a', 3.4, 2.6, 3.55, 1.8, 1.6, .1).mesh(lamp, false)); g.R = 7; return g; },
  arch() { const g = new T.Group(), k = kit(); for (let i = 0; i < 11; i++) { const a = i / 10 * Math.PI; k.box(i % 2 ? '#4b4157' : '#5a4d58', Math.cos(a) * 10, Math.sin(a) * 10 - 2, 0, 5, 5, 7, 0, 0, a); } k.box('#4b4157', -13, 3, 0, 8, 15, 8); g.add(k.mesh()); g.sea = 1; g.rotation.y = 1; return g; },
  temple() { const g = new T.Group(), k = kit().box('#e2574c', 0, 2.4, 0, 11, 4.8, 8).box('#ffd23f', 0, 4.9, 0, 12.4, .5, 9.4).add(new T.ConeGeometry(9.4, 2.4, 4), '#3f8f86', 0, 6.3, 0, 0, .785, 0, 1.05, 1, .8).box('#e2574c', 0, 7.9, 0, 5, 2, 4).add(new T.ConeGeometry(4.8, 2.4, 4), '#ffd23f', 0, 10, 0, 0, .785, 0).ball('#ffd23f', 0, 11.6, 0, .6).box('#fff1d6', 0, .5, 5.5, 5, 1, 3).box('#5a3325', 0, 1.9, 4.05, 2.4, 3.4, .1); for (const x of [-4.8, -2.4, 2.4, 4.8]) k.box('#ffd23f', x, 2.5, 4.6, .45, 4.6, .45); const fl = ['#3fa0ff', '#fff', '#ff5d5d', '#5fd070', '#ffd23f']; for (let i = 0; i < 15; i++) k.box(fl[i % 5], i * 1.5 - 10.5, 8.2 - Math.sin(i / 14 * Math.PI) * 2, 9, 1, 1.1, .08); k.cyl('#8a5f3d', -11, 4.2, 9, .2, 8.6, .15, 5).cyl('#8a5f3d', 11, 4.2, 9, .2, 8.6, .15, 5); g.add(k.mesh()); g.R = 7; return g; },
  blacksand() { const g = MODELS.beach(); return g; },
  greensand() { const g = new T.Group(), k = kit(); for (let i = 0; i < 26; i++) k.add(new T.OctahedronGeometry(.5 + rnd() * .5), i % 3 ? '#8fd14a' : '#c7f06a', rnd() * 30 - 15, .4, rnd() * 18 - 9, rnd() * 3, rnd() * 3); for (let i = 0; i < 9; i++) { const a = Math.PI + i / 8 * Math.PI; k.ball(i % 2 ? '#c9a06a' : '#b58a5a', Math.cos(a) * 20, .5, Math.sin(a) * 14 - 2, 5 + (i % 3) * .9, .85, 1, 0); } g.add(k.mesh()); return g; },
  hale() { const g = new T.Group(), k = kit(); [[-7, 0, 1.2], [4, -4, 1], [11, 3, .8]].forEach(([x, z, s]) => { k.box('#8a5f3d', x, 1 * s, z, 5.6 * s, 2 * s, 7 * s).add(new T.CylinderGeometry(.1, 5 * s, 6 * s, 4), '#d1a860', x, 5 * s, z, 0, .785, 0, .9, 1, 1.15); }); for (let i = 0; i < 14; i++) k.box('#5a4d58', i * 2.4 - 16, 1.1, -11, 2.5, 2.4 + (i % 3) * .3, 2.6); for (let i = 0; i < 10; i++) k.cyl('#a9794f', i * 1.2 - 6, 1.3, 8, .2, 2.6, .16, 5); g.add(k.mesh()); g.R = 10; return g; },
  monument() { const g = new T.Group(); g.add(kit().box('#e9e4f0', 0, .5, 0, 6, 1, 6).box('#fff', 0, 1.6, 0, 3.4, 1.4, 3.4).add(new T.CylinderGeometry(.8, 1.4, 9, 4), '#fff', 0, 6.6, 0, 0, .785, 0).add(new T.ConeGeometry(.82, 1.5, 4), '#fff', 0, 11.8, 0, 0, .785, 0).mesh()); g.R = 3; return g; },
  seahole() { // a puka in the lava, with sea water at the bottom
    const g = new T.Group(), k = kit(), disc = (r, y, c) => { const m = new T.Mesh(new T.CircleGeometry(r, 24).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: c })); m.position.y = y; g.add(m); return m; };
    disc(6.2, .3, '#1c1230'); const m = disc(5.1, .36, '#0c49b8'), n = disc(3.1, .42, '#23b6e6');
    for (let i = 0; i < 18; i++) { const a = i / 18 * 6.283; k.ball(i % 2 ? '#51465a' : '#6b5c66', Math.cos(a) * 6.9, .1, Math.sin(a) * 6.9, 1.3 + (i % 3) * .25, .62, 1, 0); }
    g.add(k.mesh()); g.R = 8; g.C = []; g.hole = 1; anim.push((t, d, q) => { const l = 1.15 - q * .75; m.material.color.setRGB(.01 * l, .1 * l, .5 * l); n.material.color.setRGB(.03 * l, .45 * l, .8 * l); n.scale.setScalar(1 + Math.sin(t * 2) * .12); }); return g; },
  coffee() { const g = new T.Group(); g.add(kit().box('#7a4a34', 0, 2.2, 0, 9, 4.4, 6.4).box('#c4524a', 0, 5, -1.7, 9.6, .35, 4.2, 0, -.42).box('#c4524a', 0, 5, 1.7, 9.6, .35, 4.2, 0, .42).cyl('#fff', 9, 2, 1, 2.1, 3.6, 2.5, 12).cyl('#5a3325', 9, 3.82, 1, 2.2, .1, 2.2, 12).add(new T.TorusGeometry(1.1, .32, 6, 12), '#fff', 11.6, 2.1, 1).mesh(), kit().box('#ffe49a', -2, 2.4, 3.25, 2.2, 1.7, .1).box('#ffe49a', 2.2, 2.4, 3.25, 2.2, 1.7, .1).mesh(lamp, false)); g.steam = [[9, 5, 1]]; g.R = 6; g.C = [[9, 1, 2.6]]; return g; },
  manta() { const g = new T.Group(); g.sea = 1; g.noOff = 1; const L = new T.Mesh(new T.CircleGeometry(24, 24).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: '#7ff5ff', transparent: true, opacity: 0, depthWrite: false })); L.position.y = .3; g.add(L); const ms = []; for (let i = 0; i < 6; i++) { const m = critters.manta(); m.scale.setScalar(.85 + (i % 3) * .3); g.add(m); ms.push(m); } const b = kit().box('#fff', 0, 1.1, 0, 4, 1.8, 10).box('#ff8a3c', 0, .5, 0, 4.2, .6, 10.2).box('#9fe3f0', 0, 2.9, 1, 3, 1.8, 4).box('#fff', 0, 4, 1, 3.6, .3, 5).mesh(); b.position.set(28, 0, -6); g.add(b);
    anim.push((t, d, n) => { L.material.opacity = n * .5; ms.forEach((m, i) => { m.visible = n > .35; const a = t * .5 * (i % 2 ? 1 : -1) + i * 1.05, r = 9 + (i % 3) * 5, y = Math.sin(t * 1.1 + i * 1.7); m.position.set(Math.cos(a) * r, .5 + Math.max(0, y) * 5, Math.sin(a) * r); m.rotation.set(-Math.cos(t * 1.1 + i * 1.7) * .5, -a + (i % 2 ? 0 : Math.PI), Math.sin(t * 2.5 + i) * .25); }); b.position.y = Math.sin(t) * .25; }); return g; },
  summit() { const g = MODELS.domes(5); return g; },
  domes(n = 2) { n = typeof n === 'number' ? n : 2; const g = new T.Group(), k = kit(); for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * 11, z = (i % 2) * 6 - 14, r = 3.2 + (i * 7 % 3) * .7; k.cyl('#e9e4f0', x, 1.6, z, r, 3.4, r, 12).ball(i % 2 ? '#fff' : '#d8dcec', x, 3.2, z, r, 1, 1, 2).box('#40305e', x, 4.6, z + r * .78, 1.1, 3, 1, 0, -.7); (g.C || (g.C = [])).push([x, z, r + .5]); } g.add(k.mesh()); return g; },
  theatre() { const g = new T.Group(), k = kit().box('#f3e2c0', 0, 4, 0, 13, 8, 12).box('#e9c9a0', 0, 9, 5.8, 13.4, 3, .8).box('#e9c9a0', 0, 11, 5.8, 7, 1.6, .8).box('#d9534f', 0, 4.5, 7.6, 11, 1.6, 3.6).box('#fff', 0, 4.5, 9.45, 10, 1.1, .1).box('#6b3f2c', 0, 1.7, 6.05, 5, 3.4, .1).box('#3f8f86', -4.7, 2, 6.05, 1.8, 2.6, .1).box('#3f8f86', 4.7, 2, 6.05, 1.8, 2.6, .1), l = kit(); for (let i = 0; i < 11; i++) l.ball('#ffe98a', i - 5, 3.55, 9.3, .2, 1, 1, 0); for (let i = 0; i < 6; i++) k.box('#40305e', i * 1.5 - 3.8, 4.5, 9.52, .8, .5, .06); g.add(k.mesh(), l.mesh(glow, false)); g.R = 9; return g; },
  canoes() { const g = new T.Group(), k = kit(), c = ['#ff5d6c', '#ffd23f', '#3fa0d8', '#fff']; for (let i = 0; i < 4; i++) { const x = i * 5 - 9; k.ball(c[i], x, .9, 3, .8, .8, 6.4, 1).ball(c[i], x + 2.2, .6, 3, .28, .8, 6, 0).box('#8a5f3d', x + 1.1, 1.3, 1.4, 2.6, .16, .2).box('#8a5f3d', x + 1.1, 1.3, 4.6, 2.6, .16, .2); } for (const x of [-6, 6]) for (const z of [-9, -4]) k.box('#8a5f3d', x, 1.8, z, .35, 3.6, .35); k.add(new T.ConeGeometry(10, 3, 4), '#c99a55', 0, 5, -6.5, 0, .785, 0, 1, 1, .6); g.add(k.mesh()); g.R = 9; g.C = [[0, -6.5, 5]]; return g; },
  pavilion() { const g = new T.Group(), k = kit().box('#d8d0c4', 0, .25, 0, 13, .5, 9).add(new T.ConeGeometry(9.8, 2.8, 4), '#3f8f86', 0, 5.4, 0, 0, .785, 0, 1, 1, .74); for (const x of [-5.4, 5.4]) for (const z of [-3.5, 3.5]) k.box('#8b7a6c', x, 2.2, z, .7, 4, .7); for (const x of [-3, 3]) k.box('#a9794f', x, 1.4, 0, 4, .25, 1.6).box('#a9794f', x, .9, 1.5, 4, .2, .6).box('#a9794f', x, .9, -1.5, 4, .2, .6); k.box('#40305e', 9, 1.2, 2, 1.8, 1, 1.2).cyl('#40305e', 9, .5, 2, .15, 1, .15, 5).box('#ff5d6c', -9, .9, 3, 2, 1.3, 1.3).box('#fff', -9, 1.65, 3, 2.1, .25, 1.4); g.add(k.mesh()); g.steam = [[9, 1.8, 2]]; g.R = 8; return g; },
  surfspot() { const g = new T.Group(), k = kit(), c = ['#ff5d6c', '#ffd23f', '#3fb8ff', '#7be07a', '#ff8ad0', '#fff']; k.box('#8a5f3d', 0, 1.1, 0, 12, .25, .3).box('#8a5f3d', 0, 2.1, 0, 12, .25, .3); for (let i = 0; i < 6; i++) k.add(new T.IcosahedronGeometry(1, 2), c[i], i * 2 - 5, 2.6, .5, -.12, 0, 0, .62, 2.6, .12).box('#40305e', i * 2 - 5, 2.6, .66, .1, 4.4, .06, 0, -.12); k.box('#a9794f', -8, .8, 4, 4, .25, 1.2).box('#ffd23f', 8, 1.2, 4, 3.6, 1.2, 1.8).box('#fff', 8, 2.1, 3.7, 2, .8, 1.6); g.add(k.mesh()); g.R = 6; return g; },
  imiloa() { const g = new T.Group(), k = kit(); [[-8, 9], [0, 13], [8, 10]].forEach(([x, h], i) => { k.cone(i % 2 ? '#cfd6e6' : '#b9c2d8', x, h / 2, 0, 5, h, 12).add(new T.ConeGeometry(5.06, .6, 12), '#8f9abb', x, .4, 0); }); k.box('#e8dcc8', 0, 1.4, 4.5, 20, 2.8, 5).box('#9fe3f0', 0, 1.5, 7.05, 9, 1.8, .1); g.add(k.mesh()); g.R = 11; return g; },
  macnut() { const g = new T.Group(), k = kit().box('#fff1d6', -8, 2.2, 0, 9, 4.4, 7).box('#8a4f35', -8, 4.7, 0, 10, .6, 8).ball('#8a5230', 5, 3.6, 0, 3.6, 1, 1, 2).box('#5a3325', 5, 3.6, 3.45, .5, 4.6, .4).ball('#fff1cf', 11, 2.1, 2, 2.1, 1, 1, 2).cyl('#5a3325', 5, .4, 0, 2.6, .8, 2, 10); for (let i = 0; i < 12; i++) k.cyl('#7b5a40', i % 6 * 4 - 10, 1, -9 - (i / 6 | 0) * 5, .3, 2, .25, 5).ball('#3a9450', i % 6 * 4 - 10, 3, -9 - (i / 6 | 0) * 5, 1.8, .95); g.add(k.mesh()); g.R = 9; return g; },
  ballpark() { const g = new T.Group(), k = kit(); k.add(new T.CircleGeometry(15, 4).rotateX(-Math.PI / 2), '#c98f5e', 0, .5, 0).add(new T.CircleGeometry(10, 4).rotateX(-Math.PI / 2), '#6cc552', 0, .58, 0); for (const [a, b] of [[0, 13], [13, 0], [0, -13], [-13, 0]]) k.box('#fff', a, .7, b, 1.1, .2, 1.1); k.cyl('#c98f5e', 0, .6, 0, 1.6, .4, 1.1, 8); for (let i = 0; i < 5; i++) k.box('#b9c2d8', i * 2.4 - 4.8, 3, 17.5, .2, 5.6, .2); for (let i = 0; i < 4; i++) k.box('#b9c2d8', 0, 1.4 + i * 1.3, 17.5, 9.8, .1, .1); for (let i = 0; i < 3; i++) k.box('#a9b6c9', -16, .8 + i * .8, 9 + 0, 2.2, .25, 8).box('#a9b6c9', -17 - i, .8 + i * .8, 9, 1.4, .25, 8); k.box('#1d5a46', 15, 4.4, -13, 7, 3.6, .4, .7).box('#fff', 15, 1.4, -13, .4, 3, .4); g.add(k.mesh()); g.R = 17; g.C = [[-17, 9, 3]]; return g; },
  statue() { const g = new T.Group(); g.add(kit().box('#d8d0c4', 0, 1, 0, 5, 2, 5).box('#efe8da', 0, 2.4, 0, 3.4, 1, 3.4).box('#3a2c30', 0, 4.4, 0, .9, 3, .8).ball('#3a2c30', 0, 6.4, 0, .8, 1.3, .7).add(new T.ConeGeometry(1.9, 4.4, 7), '#e9b93a', 0, 4.9, -.35).box('#d9534f', 0, 5.2, .75, .5, 3.4, .12).ball('#3a2c30', 0, 7.8, 0, .6, 1.1).ball('#e9b93a', 0, 8.4, -.1, .6, .7, 1.3).cyl('#3a2c30', -1.5, 6, .5, .2, 1.8, .2, 5, .9, .5).cyl('#8a5f3d', 1.8, 5.8, .5, .1, 7, .1, 5).add(new T.TorusGeometry(.9, .22, 5, 12), '#ff7ab0', 0, 6.6, .45, 1).mesh()); g.R = 3; return g; },
  coral() { const g = new T.Group(), k = kit(), W = ['ALOHA', 'HILO <3', 'HAPPY BDAY'], c = document.createElement('canvas'), q = c.getContext('2d', { willReadFrequently: true }); W.forEach((s, n) => { const L = s.length * 6, x0 = (n - 1) * 0 - L * .19, z0 = n * 5.2 - 9; c.width = L + 4; c.height = 9; q.font = '8px monospace'; q.fillStyle = '#fff'; q.fillText(s, 1, 7); const d = q.getImageData(0, 0, c.width, 9).data; for (let y = 0; y < 9; y++) for (let x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3] > 110) k.ball(rnd() < .3 ? '#ffe9e2' : '#fff', x0 + x * .46, 2.2 - (z0 + y * .5) * .16, z0 + y * .5, .3, .7, 1, 0); }); k.box('#40364c', 0, .6, -.5, 34, 2.2, 19, 0, .16); for (let i = 0; i < 16; i++) k.ball(i % 2 ? '#51465a' : '#393043', Math.cos(i * .39) * 17, .4, Math.sin(i * .39) * 10, 1.9, .7, 1, 0); g.add(k.mesh()); g.R = 11; g.C = [[0, -2, 7]]; return g; },
  bluechurch() { const g = new T.Group(); g.add(kit().box('#9fd3ee', 0, 2, 0, 5, 4, 8).add(new T.CylinderGeometry(.1, 3.8, 2.6, 4), '#d6dde8', 0, 5.2, 0, 0, .785, 0, 1, 1, 1.45).box('#9fd3ee', 0, 5.4, 3.4, 1.8, 3.4, 1.8).cone('#d6dde8', 0, 8, 3.4, 1.4, 2.2, 4, .785).box('#fff', 0, 9.7, 3.4, .16, 1.3, .16).box('#fff', 0, 9.9, 3.4, .7, .16, .16).box('#fff', 0, 1.5, 4.05, 1.5, 2.8, .1).box('#3f7fb0', 0, 1.4, 4.12, 1.1, 2.4, .1).box('#fff', 0, .3, 0, 5.6, .6, 9).mesh(), kit().box('#ffe49a', -2.53, 2.2, 1.6, .1, 1.7, .9).box('#ffe49a', -2.53, 2.2, -1.4, .1, 1.7, .9).box('#ffe49a', 2.53, 2.2, 1.6, .1, 1.7, .9).box('#ffe49a', 2.53, 2.2, -1.4, .1, 1.7, .9).mesh(lamp, false)); g.R = 6; return g; },
  painted() { const g = MODELS.bluechurch(); g.clear(); const k = kit().box('#fff', 0, 2.4, 0, 6.4, 4.8, 9).add(new T.CylinderGeometry(.1, 4.8, 3, 4), '#b5503f', 0, 6.2, 0, 0, .785, 0, 1, 1, 1.35).box('#fff', 0, 6.4, 4, 2.2, 4, 2.2).cone('#b5503f', 0, 9.6, 4, 1.8, 2.8, 4, .785).box('#3f9bd8', 0, 2.2, 4.55, 2.8, 4, .1), c = ['#ff5d6c', '#ffd23f', '#5fd070', '#ff8ad0', '#fff']; for (let i = 0; i < 20; i++) k.box(c[i % 5], (i % 4) * .6 - .9, .8 + (i / 4 | 0) * .7, 4.62, .3, .3, .05); g.add(k.mesh()); return g; },
  mill() { const g = new T.Group(), k = kit().cyl('#c9a58f', 8, 9, -3, 1.7, 18, 1.1, 9).cyl('#b5503f', 8, 17, -3, 1.3, 1.6, 1.25, 9).box('#a9b0a8', -3, 3.4, 0, 14, 6.8, 9).box('#b0765a', -3, 7.4, -2.2, 14.6, .4, 5.4, 0, -.35).box('#b0765a', -3, 7.4, 2.2, 14.6, .4, 5.4, 0, .35).box('#5a4638', -3, 2.2, 4.55, 4, 4.4, .1).box('#ffc233', 8, 1.7, 6, 3, 2, 2.6).box('#8a5f3d', 12, 1.6, 6, 5.4, 1.4, 2.6); for (let i = 0; i < 7; i++) k.cyl('#8fbf5a', 10 + i * .6, 3, 6 + (i % 3 - 1) * .7, .3, 2.6, .3, 4, 0, 1.4); g.add(k.mesh()); g.R = 11; g.steam = [[8, 18, -3]]; return g; },
  saddle() { const g = new T.Group(); // a giant musubi and, after dark, a visitor
    const m = kit().box('#fffaf0', 0, 2.2, 0, 8, 3.4, 5).box('#ff8fa0', 0, 4.6, 0, 8, 1.5, 5).box('#2b3d36', 0, 3, 0, 2.8, 5.2, 5.3).mesh(); m.position.set(0, 0, -6); g.add(m); const u = new T.Group(); u.add(kit().ball('#b7a9e8', 0, 0, 0, 5, .28, 1, 2).ball('#8ff5e0', 0, 1.2, 0, 2.2, .8, 1, 2).mesh(), kit().ball('#ffe14d', 4, -.6, 0, .5).ball('#ff5dc0', -4, -.6, 0, .5).ball('#5dffb0', 0, -.6, 4, .5).ball('#5db8ff', 0, -.6, -4, .5).mesh(glow, false)); const bm = new T.Mesh(new T.ConeGeometry(5, 22, 12, 1, true), new T.MeshBasicMaterial({ color: '#a8ffe0', transparent: true, opacity: .25, side: T.DoubleSide, depthWrite: false })); bm.position.y = -11.6; u.add(bm); g.add(u); anim.push((t, d, n) => { u.visible = n > .4; u.position.set(Math.sin(t * .3) * 45, 23 + Math.sin(t * 1.3) * 2, Math.cos(t * .23) * 40); u.rotation.y = t * 1.5; }); g.C = [[0, -6, 4.5]]; return g; },
};
const seaSpot = (x, z, dir, max = 90) => { for (let d = 0; d < max; d += 3) { const a = x + dir[0] * d, b = z + dir[1] * d; if (hAt(a, b) < -1.5) return [a, b]; } return [x, z]; };
export const steamers = [];
function landmarks() {
  for (const p of PLACES) {
    let [x, z] = proj(p.lon, p.lat); const nr = nearestRoad(x, z), rp = nr.r.p[nr.i], g = MODELS[p.m](p), o = at(nr.r, nr.r.cum[nr.i]);
    const side = ((x - o.x) * o.dz - (z - o.z) * o.dx) >= 0 ? 1 : -1, nx = o.dz * side, nz = -o.dx * side;
    let face = Math.atan2(-nx, -nz), sx = o.x, sz = o.z, stamp;
    if (g.sea) { if (p.id === 'holei') [x, z] = seaSpot(x, z, [.3, .95]); else [x, z] = seaSpot(x, z, [-1, .1]); g.rotation.y = Math.atan2(o.x - x, o.z - z); if (g.noOff) { x -= 24; stamp = [x, z]; } g.position.set(x, 0, z); }
    else {
      const beach = ['beach', 'blacksand', 'greensand', 'pohoiki'].includes(p.m), off = p.m === 'none' ? 0 : (g.off || (g.R ? g.R + 9 : 14)) + (beach ? 6 : 0);
      if (nr.d < 60 && p.m !== 'none') { // pull the model next to its road, on the correct side
        const want = Math.max(off, Math.min(nr.d, 60)); let best = null;
        for (const q of [1, -1]) for (const dd of [want, off + 3, off + 9]) for (const a of [0, 9, -9, 18, -18, 27, -27]) { const X = o.x + nx * q * dd + o.dx * a, Z = o.z + nz * q * dd + o.dz * a, h = hAt(X, Z), cl = nearestRoadCheap(X, Z), fl = Math.max(...[[8, 0], [-8, 0], [0, 8], [0, -8]].map(([i, j]) => Math.abs(hAt(X + i, Z + j) - h))); const cost = (q < 0 ? 6 : 0) + Math.abs(a) * .25 + fl * 1.6 + (beach ? h * 2.5 : 0) + (h < 1.2 ? 80 : 0) + (cl < off - 3 ? (off - cl) * 6 : 0) + Math.abs(dd - want) * .3 + (LP.some(v => Math.hypot(v[0] - X, v[1] - Z) < v[2] + (g.R || 9)) ? 50 : 0); if (!best || cost < best[0]) best = [cost, X, Z, q]; }
        [, x, z] = best; face = Math.atan2(-nx * best[3], -nz * best[3]);
      }
      const f = [[0, 0], [7, 0], [-7, 0], [0, 7], [0, -7]].map(([a, b]) => hAt(x + a, z + b)); g.position.set(x, g.sink ? Math.min(...f) - .5 : f[0] * .6 + Math.max(...f) * .4 - .3, z); g.rotation.y = face;
    }
    if (g.hole) { g.position.y = Math.max(...[[0, 0], [6, 0], [-6, 0], [0, 6], [0, -6]].map(([a, b]) => hAt(x + a, z + b))) + .05; stamp = [x, z]; let out = null; for (let d = 6; d < 200 && !out; d += 4) for (let a = 0; a < 24 && !out; a++) { const X = x + Math.cos(a * .2618) * d, Z = z + Math.sin(a * .2618) * d; if (hAt(X, Z) < -2.2) out = [X + Math.cos(a * .2618) * 12, Z + Math.sin(a * .2618) * 12, Math.atan2(Math.cos(a * .2618), Math.sin(a * .2618))]; } holes.push({ x, z, y: g.position.y, out }); }
    stamp = stamp || (nr.d < 60 ? [sx, sz] : [x, z]); if (p.m !== 'none') scene.add(g);
    const c = Math.cos(g.rotation.y), s = Math.sin(g.rotation.y); for (const [a, b, r] of g.C || (g.R && !g.C ? [[0, 0, g.R * .62]] : [])) { addCollider(x + a * c + b * s, z - a * s + b * c, r, 12).b = 1; }
    if (p.m !== 'none') LP.push([x, z, (g.R || 12) + 5]);
    for (const [a, b, d] of g.steam || []) steamers.push([x + a * c + d * s, g.position.y + b, z - a * s + d * c]);
    if (p.scenery) continue;
    if (!g.sea || !g.noOff) { const sg = sign(p.n); let sp = null, sc = 1e9; for (const q of [-1, 1]) for (const al of [10, -10, 16, -16, 24, -24]) for (const w of [5.5, 7.5]) { const X = o.x + nx * q * (nr.r.w + w) + o.dx * al, Z = o.z + nz * q * (nr.r.w + w) + o.dz * al, c = Math.max(0, nr.r.w + 4.5 - nearestRoadCheap(X, Z)) * 9 + Math.abs(hAt(X, Z) - hAt(o.x, o.z)) + (LP.some(v => Math.hypot(v[0] - X, v[1] - Z) < v[2]) ? 20 : 0) + Math.abs(al) * .1 + w * .1; if (c < sc) { sc = c; sp = [X, Z]; } }
      sg.position.set(sp[0], hAt(...sp) - .2, sp[1]); sg.rotation.y = Math.atan2(o.dx, o.dz) + .25; scene.add(sg); LP.push([sp[0], sp[1], 6]); }
    places.push({ ...p, x: stamp[0], z: stamp[1], y: Math.max(.4, hAt(...stamp)), mx: x, mz: z, road: nr });
  }
  // everyday roadside things, a bit of home on the smaller roads
  const bits = [
    () => { const k = kit().box('#a9794f', 0, 1.3, 0, 4.6, .25, 2).box('#d9534f', 0, 3.6, 0, 5.2, .25, 2.8, 0, .16).box('#fff6e2', 0, 2.1, 1.05, 3.4, .9, .1); for (const x of [-2.1, 2.1]) k.box('#8a5f3d', x, 1.8, -.8, .2, 3.6, .2).box('#8a5f3d', x, 1.8, .8, .2, 3.6, .2); ['#ffb52e', '#ff7a45', '#7bc043', '#ffd23f', '#e8563f'].forEach((c, i) => k.ball(c, i * .85 - 1.7, 1.75, -.1, .42, 1, 1, 1).ball(c, i * .85 - 1.7, 1.75, .5, .38, 1, 1, 0)); return k.geo(); }, // fruit stand
    () => { const k = kit(); ['#ff5d6c', '#3fa0d8', '#fff6e2', '#ffd23f', '#5fae52'].forEach((c, i) => k.box('#8a5f3d', i * 1.1 - 2.2, .8, 0, .16, 1.6, .16).box(c, i * 1.1 - 2.2, 1.8, .1, .75, .7, 1.2)); return k.geo(); }, // mailboxes
    () => { const k = kit().box('#8a5f3d', -3.6, 1.7, 0, .2, 3.4, .2).box('#8a5f3d', 3.6, 1.7, 0, .2, 3.4, .2).box('#fff', 0, 3.2, 0, 7.2, .06, .06); ['#ff9ec4', '#ffd86b', '#8fe0d0', '#fff', '#a8cfff'].forEach((c, i) => k.box(c, i * 1.3 - 2.6, 2.4, 0, 1, 1.5, .08)); return k.geo(); }, // laundry line
    () => { const k = kit().box('#c4b9a8', 0, .2, 0, 5, .4, 3).box('#a9794f', 0, 1.1, -.5, 4, .25, 1).box('#6aa87a', 0, 2.2, -1.3, 5, 3.6, .25).box('#3f8f86', 0, 4.1, 0, 5.8, .3, 3.8); return k.geo(); }, // school bus stop
    () => kit().box('#b0705a', 0, 1.3, 0, 2.6, .8, 5.4).box('#b0705a', 0, 2.2, .3, 2.4, 1.1, 1.8).box('#7a4a3c', 0, 1.8, -1.8, 2.2, .3, 1.8).ball('#46b552', 0, 2.2, -1.8, 1.1, .7).ball('#ff5d8f', .4, 2.8, -1.6, .35, 1, 1, 0).cyl('#2c2540', -1.2, .5, 1.7, .5, .4, .5, 8, 0, 1.57).cyl('#2c2540', 1.2, .5, 1.7, .5, .4, .5, 8, 0, 1.57).geo(), // the old truck in the yard
  ].map(f => [f(), []]); let bi = 0;
  for (const r of roads) for (let d = 60; d < r.len - 20; d += r.ref ? 230 : 120) { const o = at(r, d + rnd() * 40), s = rnd() < .5 ? 1 : -1, w = r.w + 4.6, x = o.x + o.dz * w * s, z = o.z - o.dx * w * s, y = hAt(x, z); if (y < 1.5 || y > 130 || climate(x, z, y).lava > .5 || nearestRoadCheap(x, z) < r.w + 3.4 || LP.some(q => Math.hypot(q[0] - x, q[1] - z) < q[2] + 3)) continue; bits[bi++ % 5][1].push([x, y - .15, z, Math.atan2(-o.dz * s, o.dx * s)]); LP.push([x, z, 5]); addCollider(x, z, 1.5, 4).b = 0; }
  for (const [g, L] of bits) { const m = new T.InstancedMesh(g, toonDS, L.length), M = new T.Matrix4(); L.forEach(([x, y, z, a], i) => m.setMatrixAt(i, M.makeRotationY(a).setPosition(x, y, z))); m.castShadow = true; scene.add(m); }
  // Kilauea: lava lake, fountain and glow
  const [kx, kz] = proj(-155.283, 19.408), fl = hAt(kx, kz), lake = new T.Mesh(new T.CircleGeometry(25, 30).rotateX(-Math.PI / 2), lavaMat); lake.position.set(kx, fl + .7, kz); scene.add(lake); scene.lava = [kx, fl, kz];
  const flow = new T.Mesh(ribbon([[-155.092, 19.312], [-155.088, 19.304], [-155.0845, 19.297], [-155.083, 19.289]].map(a => proj(...a)), 5), lavaMat); scene.add(flow); steamers.push([...(([x, z]) => [x, 1, z])(proj(-155.0835, 19.2905)), 2]);
  for (let i = 0; i < 5; i++) { const a = i * 1.7; steamers.push([kx + Math.cos(a) * 46, hAt(kx + Math.cos(a) * 46, kz + Math.sin(a) * 46), kz + Math.sin(a) * 46]); }
  // secret elevators and their cloud decks
  LIFTS.forEach((l, i) => {
    let [x, z] = proj(l.lon, l.lat); const n = nearestRoad(x, z), o = at(n.r, n.r.cum[n.i]), sd = ((x - o.x) * o.dz - (z - o.z) * o.dx) >= 0 ? 1 : -1; x = o.x + o.dz * 15 * sd; z = o.z - o.dx * 15 * sd;
    const y = hAt(x, z), top = y + 230, pad = kit().cyl('#40305e', 0, .1, 0, 5.6, .5, 5.6, 16).mesh(), ring = new T.Mesh(new T.TorusGeometry(5, .35, 6, 20).rotateX(Math.PI / 2), new T.MeshBasicMaterial({ color: '#ff8ae0' })), arr = kit().cone('#fff27a', 0, 5, 0, 1.6, 2.4, 4).box('#fff27a', 0, 3.2, 0, 1.1, 2, 1.1).mesh(glow, false);
    ring.position.y = .5; const g = new T.Group(); g.add(pad, ring, arr); g.position.set(x, y + .15, z); scene.add(g); anim.push(t => { ring.scale.setScalar(1 + Math.sin(t * 4) * .05); arr.position.y = Math.sin(t * 3) * .6; arr.rotation.y = t * 2; });
    const dx = x + 34, k = kit(); k.cyl('#fff', 0, -1.6, 0, 42, 3, 45, 22); for (let a = 0; a < 26; a++) k.ball(a % 2 ? '#fff' : '#ffe9f3', Math.cos(a / 26 * 6.283) * 44, -2.6, Math.sin(a / 26 * 6.283) * 44, 7 + a % 3 * 1.6, .62); const cl = k.mesh(); cl.position.set(dx, top, z); scene.add(cl); const b = bow(38, 9); b.position.set(dx, top - 3, z); b.rotation.y = Math.PI / 2; scene.add(b);
    decks.push({ x: dx, z, r: 44, y: top }); lifts.push({ ...l, x, z, y, top, deck: decks[i] }); LP.push([x, z, 11]);
  });
  // jump ramps scattered along the highways
  const rk = kit().add((() => { const g = new T.BufferGeometry(), a = [-3.6, 0, -6], b = [3.6, 0, -6], c = [-3.6, 3.6, 4], d = [3.6, 3.6, 4], e = [-3.6, 0, 4], f = [3.6, 0, 4]; g.setAttribute('position', new T.Float32BufferAttribute([a, c, b, b, c, d, a, e, c, b, d, f, c, e, d, d, e, f].flat(), 3)); return g; })(), '#ffa63d').box('#fff', -1.7, 1.5, -1.9, .8, .12, 8, 0, -.345).box('#fff', 1.7, 1.5, -1.9, .8, .12, 8, 0, -.345).geo(), rl = [];
  for (const r of roads) if (r.ref && r.len > 200) for (let d = 150; d < r.len - 80; d += 420) { const o = at(r, d), s = rl.length % 2 ? 1 : -1, x = o.x + o.dz * (r.w + 5) * s, z = o.z - o.dx * (r.w + 5) * s, a = Math.atan2(-o.dx * s, -o.dz * s); if (hAt(x, z) > 1.5 && nearestRoadCheap(x, z) > 8 && !LP.some(q => Math.hypot(q[0] - x, q[1] - z) < q[2] + 6)) { rl.push([x, z, a]); LP.push([x, z, 9]); } }
  const ri = new T.InstancedMesh(rk, toonDS, rl.length), M = new T.Matrix4(); rl.forEach(([x, z, a], i) => { const y = hAt(x, z); ramps.push({ x, z, y, s: Math.sin(a), c: Math.cos(a) }); ri.setMatrixAt(i, M.makeRotationY(a).setPosition(x, y - .05, z)); }); ri.castShadow = true; scene.add(ri);
}
function ribbon(p, w) { const P = [], ix = []; const n = 30; for (let i = 0; i <= n; i++) { const f = i / n * (p.length - 1), a = Math.min(f | 0, p.length - 2), t = f - a, x = mix(p[a][0], p[a + 1][0], t), z = mix(p[a][1], p[a + 1][1], t), dx = p[a + 1][0] - p[a][0], dz = p[a + 1][1] - p[a][1], l = Math.hypot(dx, dz); for (const s of [-1, 0, 1]) { const X = x + dz / l * w * s, Z = z - dx / l * w * s; P.push(X, Math.max(.3, hAt(X, Z) + .5), Z); } if (i) { const q = i * 3; ix.push(q - 3, q - 2, q, q - 2, q + 1, q, q - 2, q - 1, q + 1, q - 1, q + 2, q + 1); } } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setIndex(ix); lavaMat.side = T.DoubleSide; return g; }

/* ---------- animals ---------- */
export const herd = [], swimmers = [];
function creatures() {
  const add = (type, lon, lat, n, r, s = 1.15) => { const [cx, cz] = proj(lon, lat); for (let i = 0, k = 0; i < n && k < 300; k++) { const a = rnd() * 6.28, q = Math.sqrt(rnd()) * r, x = cx + Math.cos(a) * q, z = cz + Math.sin(a) * q, h = hAt(x, z); if (h < 1.2 || (type === 'honu' && h > 8) || nearestRoadCheap(x, z) < 8) continue; const m = critters[type](); m.scale.setScalar(s); m.position.set(x, h, z); m.rotation.y = rnd() * 6.28; scene.add(m); herd.push({ m, type, x, z, hx: x, hz: z, a: m.rotation.y, t: rnd() * 5, v: 0, hop: 0 }); i++; } };
  add('cow', -155.70, 20.07, 16, 150); add('cow', -155.67, 20.03, 8, 60); add('cow', -155.62, 19.04, 10, 100); add('cow', -155.56, 19.93, 8, 130); add('honu', -155.5045, 19.1365, 8, 34, 1.2); add('honu', -154.842, 19.4585, 3, 26); add('honu', -155.9675, 19.578, 3, 30); add('nene', -155.26, 19.425, 12, 60); add('nene', -155.45, 19.69, 8, 60); add('nene', -155.10, 19.72, 3, 50); add('goat', -155.86, 19.86, 12, 90); add('goat', -155.83, 20.0, 6, 60); add('goat', -155.71, 19.68, 8, 120); add('nene', -155.23, 19.33, 6, 60);
  const sw = (type, lon, lat, r, h, s, per) => { const [x, z] = proj(lon, lat), m = critters[type](); m.scale.setScalar(s); scene.add(m); swimmers.push({ m, x, z, r, h, per, t: rnd() * per, a: rnd() * 6 }); };
  sw('whale', -155.90, 20.08, 40, 17, 1.7, 11); sw('whale', -155.93, 19.98, 50, 15, 1.5, 13); sw('whale', -156.07, 19.66, 40, 16, 1.6, 12); sw('whale', -155.02, 19.80, 40, 15, 1.5, 14); sw('whale', -155.72, 18.88, 40, 16, 1.6, 12);
  for (let i = 0; i < 5; i++) sw('dolphin', -155.944 - i * .001, 19.489 + i * .0012, 12, 7, 1.3, 4); for (let i = 0; i < 4; i++) sw('dolphin', -156.012, 19.632 + i * .0012, 12, 7, 1.3, 4.5);
}
export const cloudMat = new T.MeshToonMaterial({ color: '#fff', gradientMap: toon.gradientMap, emissive: '#fff', emissiveIntensity: .25, fog: true });
function cloudsAndRain() {
  const k = new Kit(); [[0, 0, 0, 9], [9, -1, 2, 7], [-9, -1, 1, 7], [4, 4, -1, 7], [-4, 3, 2, 6], [16, -2, 0, 5], [-15, -2, 1, 5]].forEach(([x, y, z, r]) => k.ball('#fff', x, y, z, r, .7)); const g = k.geo(), n = 90, m = new T.InstancedMesh(g, cloudMat, n), L = [], M = new T.Matrix4(), Q = new T.Quaternion(), up = new T.Vector3(0, 1, 0);
  const pk = [[-155.468, 19.82, 150, 250], [-155.605, 19.475, 150, 330], [-155.87, 19.69, 95, 130], [-155.72, 20.09, 85, 140], [-155.08, 19.75, 110, 260]];
  for (let i = 0; i < n; i++) { let x, y, z; if (i < 62) { const p = pk[i % 5], a = rnd() * 6.28, [cx, cz] = proj(p[0], p[1]); x = cx + Math.cos(a) * p[3] * (.85 + rnd() * .5); z = cz + Math.sin(a) * p[3] * (.85 + rnd() * .5); y = Math.max(p[2], hAt(x, z) + 34) + rnd() * 18; } else { x = rnd() * 6000 - 3000; z = rnd() * 6000 - 3000; y = 150 + rnd() * 90; if (hAt(x, z) > 60) y += 100; } L.push([x, y, z, rnd() * 6.28, 1 + rnd() * 1.6]); }
  m.frustumCulled = false; scene.add(m); anim.push(t => { for (let i = 0; i < n; i++) { const [x, y, z, r, s] = L[i]; M.compose(new T.Vector3(x + Math.sin(t * .02 + i) * 40, y, z), Q.setFromAxisAngle(up, r), new T.Vector3(s, s * .8, s)); m.setMatrixAt(i, M); } m.instanceMatrix.needsUpdate = true; });
  const b = bow(230, 26), [x, z] = proj(-155.02, 19.76); b.position.set(x, -20, z); b.rotation.y = Math.PI * .62; scene.add(b); // the big Hilo rainbow
}
