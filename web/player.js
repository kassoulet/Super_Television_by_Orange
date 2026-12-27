// player.js - stv shell: 320x200 indexed canvas shown 4:3, music via libopenmpt (chiptune3), pause + seek, effect jump.
// FX module API (web/fx/fxNN.js, NN=00..12):  export async function init(assets)  /  export function render(t, ctx)
//   ctx = {fb: Uint8Array(128000) palette indices (first 320*ctx.h used; ctx.h = 200 unless the effect sets 400), pal: Uint8Array(768) RGB 8-bit (0..255; scale 6-bit VGA values *255/63 yourself),
//          order, row (S3M position, from libopenmpt), t (music seconds, absolute)}. render fills ctx.fb and ctx.pal in place.
import { FX, DUR, fxAt, fmt, displaySize } from './timetable.js';
import { PlayClock } from './playclock.js';
const $ = id => document.getElementById(id);
const cvs = $('c'), g = cvs.getContext('2d');
let img = g.createImageData(320, 200), px = new Uint32Array(img.data.buffer);
const fbuf = new Uint8Array(128000);   // 320x200, or 320x400 for effects that set ctx.h = 400 (always shown 4:3)   // effects write ctx.idx (the ported fx modules' name); ctx.fb is the same array
const ctx = { fb: fbuf, idx: fbuf, pal: new Uint8Array(768), order: 0, row: 0, t: 0, h: 200 };
const mods = [];   // per effect: module | null (missing) | undefined (not tried)
let playing = false, started = false, cp = null, ac = null, muted = false, drag = false;
const now = () => performance.now() / 1000;
const clock = new PlayClock();         // tied to the audio clock; the module is put where the picture is, to the sample
const cur = () => Math.min(DUR, clock.read());

const loading = [];   // per effect: in-flight load promise (one import+init per effect, shared by all callers)
function load(i) {
  return loading[i] ??= (async () => {
    try { const m = await import(`./fx/fx${String(i).padStart(2, '0')}.js`); await m.init(); mods[i] = m; }
    catch (e) { mods[i] = null; }   // broken: nothing drawn
  })();
}
function draw(t) {
  const i = fxAt(t), m = mods[i];
  if (m === undefined) load(i).then(() => { if (fxAt(cur()) === i) draw(cur()); }); // loads async, redrawn once loaded
  if (!m) return;   // module still loading (or failed: see console)
  if (cp) { ctx.order = cp.order | 0; ctx.row = cp.row | 0; }
  ctx.t = t; ctx.h = 200;
  try { m.render(t, ctx); } catch (e) { console.error('fx' + i, e); mods[i] = null; return; }
  if (cvs.height !== ctx.h) { cvs.height = ctx.h; img = g.createImageData(320, ctx.h); px = new Uint32Array(img.data.buffer); }
  const p = ctx.pal;
  for (let k = 0; k < 320 * ctx.h; k++) { const j = ctx.fb[k] * 3; px[k] = 0xff000000 | p[j + 2] << 16 | p[j + 1] << 8 | p[j]; }
  g.putImageData(img, 0, 0);
  if (crtOn) crtDraw();
}
async function initAudio() {
  const { ChiptuneJsPlayer } = await import('./vendor/chiptune3.js');
  ac = new AudioContext(); cp = new ChiptuneJsPlayer({ context: ac, repeatCount: 0, interpolationFilter: 8 });
  cp.gain.connect(ac.destination);
  await new Promise(r => cp.onInitialized(r));
  const buf = await (await fetch('makako.s3m')).arrayBuffer();
  cp.onEnded(() => { if (!playing) return; playing = false; clock.stop(); clock.seek(DUR); sync(); });
  cp.play(buf); cp.pause();              // silent until clock.start()
  clock.attach(ac, cp); await clock.wake();
}
function layout() {
  const fs = !!document.fullscreenElement, W = innerWidth, H = innerHeight;
  const { w, h } = displaySize(fs ? W : W * .96, fs ? H : H - 220, devicePixelRatio);
  $('stage').style.width = w + 'px'; $('stage').style.height = h + 'px';
}
addEventListener('resize', layout); document.addEventListener('fullscreenchange', layout); layout();
// Optional CRT shader (@kassoulet/cathode, WebGL2) drawn from the 2D canvas into #crt; off by default (the plain canvas is the exact pixels).
let crt = null, crtOn = false, crtLines = 0;
function crtDraw() { if (crtLines !== cvs.height) crt.setOptions({ lines: crtLines = cvs.height }); crt.render(cvs, now()); }
async function setCrt(on) {
  if (on && !crt) {
    try { crt = await (await import('./vendor/cathode/src/index.js')).createCRT($('crt'), { dataUrl: 'vendor/cathode/assets/crt/', aspect: 4 / 3, lines: crtLines = cvs.height }); }
    catch (e) { console.error('CRT shader unavailable', e); $('crtb').textContent = 'CRT n/a'; $('crtb').title = 'CRT shader unavailable: ' + e.message; return; }
  }
  $('crt').hidden = !on; cvs.hidden = on; $('crtb').classList.toggle('on', on);
  crtOn = on; if (on) draw(cur());
}
$('crtb').onclick = () => setCrt($('crt').hidden);
if (new URLSearchParams(location.search).has('crt')) setCrt(true);
const sync = () => { $('pp').textContent = playing ? 'Pause' : 'Play'; };
async function play() {
  if (!ready || playing) return;
  if (!started) { started = true; $('go').remove(); await initAudio().catch(e => console.error(e)); }   // keeps a seek made before the first Play
  if (playing) return clock.start();     // pressed twice while the sound was starting
  if (cur() >= DUR - 0.05) seek(0);
  playing = true; clock.start(); ac && ac.resume(); sync();
}
function pause() { if (!playing) return; playing = false; clock.stop(); clock.seek(cur()); sync(); }
function seek(t) { t = Math.max(0, Math.min(DUR - 0.01, t)); clock.seek(t); draw(t); }
const toggle = () => playing ? pause() : play();
$('pp').onclick = toggle; $('go').onclick = () => play();
$('b10').onclick = () => seek(cur() - 10); $('f10').onclick = () => seek(cur() + 10);
$('fs').onclick = () => document.fullscreenElement ? document.exitFullscreen() : $('stage').requestFullscreen();
const sk = $('seek'); sk.oninput = () => { drag = true; seek(sk.value / 10); }; sk.onchange = () => { drag = false; };
$('fxl').append(...FX.map(e => { const b = document.createElement('button'); b.textContent = `${e.i} ${e.name}`; b.title = fmt(e.t0); b.onclick = () => seek(e.t0 + 0.01); return b; }));
addEventListener('keydown', e => {
  const k = e.key, big = e.shiftKey ? 10 : 5;
  if (k === ' ') { e.preventDefault(); toggle(); } else if (k === 'ArrowLeft') seek(cur() - big); else if (k === 'ArrowRight') seek(cur() + big);
  else if (k === 'ArrowUp') seek(FX[Math.max(0, fxAt(cur()) - 1)].t0 + 0.01);
  else if (k === 'ArrowDown') seek(FX[Math.min(FX.length - 1, fxAt(cur()) + 1)].t0 + 0.01);
  else if (k === 'f' || k === 'F') $('fs').click(); else if (k === 'c' || k === 'C') $('crtb').click(); else if (k === 'm' || k === 'M') { muted = !muted; cp && cp.setVol(muted ? 0 : 1); }
});
function loop() {
  const t = cur(), i = fxAt(t);
  if (!drag) sk.value = Math.round(t * 10);
  $('tm').textContent = fmt(t) + ' / ' + fmt(DUR);
  [...$('fxl').children].forEach((b, j) => b.classList.toggle('on', j === i));
  if (playing) draw(t);
  requestAnimationFrame(loop);
}
window.stv = { seek, play, pause, cur };
// preload every effect (import + init) before playback can start, so no effect loads while the demo runs
let ready = false, nl = 0; $('go').textContent = 'Loading 0/' + FX.length + '...';
Promise.all(FX.map(e => load(e.i).then(() => { $('go').textContent = 'Loading ' + (++nl) + '/' + FX.length + '...'; })))
  .then(() => { ready = true; window.stv.ready = true; $('go').textContent = 'Click or press Space to start (sound on)'; });
draw(0); loop();
