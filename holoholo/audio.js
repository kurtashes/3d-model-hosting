// All sound is synthesised: plucked ukulele, engine, and little effects.
let ac, out, music, eng, engF, engG, plucks = {}, next = 0, step = 0, muted = false;
function pluck(freq) { // Karplus-Strong string
  const sr = ac.sampleRate, n = Math.round(sr / freq), len = sr * 1.1 | 0, b = ac.createBuffer(1, len, sr), d = b.getChannelData(0);
  let last = 0; for (let i = 0; i < n; i++) { const r = Math.random() * 2 - 1; last = last * .45 + r * .55; d[i] = last; }
  for (let i = n; i < len; i++) d[i] = (d[i - n] + d[i - n + 1]) * .4965;
  return b;
}
const hz = m => 440 * 2 ** ((m - 69) / 12);
function play(m, t, g = .3) { const b = plucks[m] || (plucks[m] = pluck(hz(m))), s = ac.createBufferSource(), v = ac.createGain(); s.buffer = b; v.gain.value = g; s.connect(v).connect(music); s.start(t); }
const CH = { C: [67, 60, 64, 72], Am: [69, 60, 64, 69], F: [69, 60, 65, 69], G: [67, 62, 67, 71], G7: [67, 62, 65, 71], D7: [69, 62, 66, 72], Em: [67, 64, 67, 71] };
const SONG = ['C', 'C', 'F', 'C', 'C', 'Am', 'D7', 'G7', 'F', 'G', 'Em', 'Am', 'F', 'G7', 'C', 'G7'];
const TUNE = [[0, 76], [3, 79], [4, 81], [6, 79], 0, [0, 84], [2, 81], [4, 79], 0, [0, 76], [3, 74], [4, 72], [6, 74], 0, [0, 78], [3, 76], [4, 74], 0, [0, 81], [2, 84], [4, 83], [6, 79], 0, [0, 76], [3, 72], [4, 74], [6, 76], 0, [0, 77], [2, 76], [4, 74], [6, 71], 0, [0, 72], [4, 79], 0];
const BARS = []; { let b = []; for (const n of TUNE) n ? b.push(n) : (BARS.push(b), b = []); }
function sched() {
  if (!ac || ac.state !== 'running') return;
  if (next < ac.currentTime) next = ac.currentTime + .1;
  while (next < ac.currentTime + .5) {
    const sw = .19, bar = (step >> 3) % 16, i = step % 8, c = CH[SONG[bar]], pass = Math.floor(step / 128) % 3;
    const sg = [.17, 0, .13, .1, 0, .1, .14, .09][i];
    if (sg) (i % 2 ? [...c].reverse() : c).forEach((m, j) => play(m, next + j * .014, sg));
    if (i === 0 || i === 4) play(c[1] - (i ? 5 : 12), next, .34);
    if (pass < 2) for (const [k, m] of BARS[bar % BARS.length] || []) if (k === i) play(m, next, .3);
    next += i % 2 ? sw * .85 : sw * 1.15; step++;
  }
}
export function start() {
  if (ac) { ac.resume(); return; }
  try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; }
  out = ac.createGain(); out.gain.value = muted ? 0 : .7; out.connect(ac.destination);
  music = ac.createGain(); music.gain.value = .75; music.connect(out);
  const dl = ac.createDelay(); dl.delayTime.value = .19; const fb = ac.createGain(); fb.gain.value = .22; music.connect(dl); dl.connect(fb).connect(out);
  eng = [ac.createOscillator(), ac.createOscillator()]; engF = ac.createBiquadFilter(); engG = ac.createGain(); engG.gain.value = 0; engF.frequency.value = 300;
  eng.forEach((o, i) => { o.type = i ? 'square' : 'sawtooth'; o.connect(engF); o.start(); }); engF.connect(engG).connect(out);
  setInterval(sched, 120);
}
export function mute(m) { muted = m; if (out) out.gain.setTargetAtTime(m ? 0 : .7, ac.currentTime, .05); }
export function engine(speed, gas, on) { if (!ac) return; const t = ac.currentTime, g = speed % 24 / 24, f = 42 + g * 26 + speed * .7; eng[0].frequency.setTargetAtTime(f, t, .06); eng[1].frequency.setTargetAtTime(f * .5, t, .06); engF.frequency.setTargetAtTime(220 + speed * 9 + gas * 200, t, .1); engG.gain.setTargetAtTime(on ? .035 + gas * .025 : 0, t, .1); }
function tone(f0, f1, d, type = 'square', g = .12, dl = 0) { if (!ac) return; const o = ac.createOscillator(), v = ac.createGain(), t = ac.currentTime + dl; o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + d); v.gain.setValueAtTime(g, t); v.gain.exponentialRampToValueAtTime(.001, t + d); o.connect(v).connect(out); o.start(t); o.stop(t + d); }
function noise(d, f, g = .2) { if (!ac) return; const b = ac.createBuffer(1, ac.sampleRate * d, ac.sampleRate), a = b.getChannelData(0); for (let i = 0; i < a.length; i++) a[i] = (Math.random() * 2 - 1) * (1 - i / a.length); const s = ac.createBufferSource(), q = ac.createBiquadFilter(), v = ac.createGain(); s.buffer = b; q.type = 'bandpass'; q.frequency.value = f; v.gain.value = g; s.connect(q).connect(v).connect(out); s.start(); }
let pk = 0, pt = 0;
export const sfx = {
  pick() { const n = performance.now(); pk = n - pt < 900 ? Math.min(pk + 1, 9) : 0; pt = n; const s = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21][pk]; tone(hz(76 + s), hz(76 + s), .12, 'triangle', .2); tone(hz(83 + s), hz(83 + s), .16, 'triangle', .14, .05); },
  hop() { tone(260, 520, .13, 'triangle', .22); }, land() { noise(.18, 180, .5); }, bonk() { tone(190, 70, .18, 'square', .13); noise(.1, 500, .25); },
  boost() { tone(220, 1100, .4, 'sawtooth', .07); noise(.5, 1500, .16); }, splash() { noise(.55, 900, .4); }, horn() { tone(520, 510, .22, 'square', .08); tone(415, 410, .22, 'square', .08); },
  stamp() { [72, 76, 79, 84, 88].forEach((m, i) => tone(hz(m), hz(m), .3, 'triangle', .2, i * .09)); }, lift() { tone(180, 760, 3.8, 'sine', .15); }, ding() { tone(988, 988, .5, 'sine', .2); tone(784, 784, .7, 'sine', .2, .25); }, level(n) { tone(400 + n * 220, 500 + n * 260, .1, 'square', .06); },
};
