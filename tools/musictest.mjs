// node tools/musictest.mjs [URL] [--short] [--pictures] : music against picture (musiclib.mjs says how).
//   URL: a live page instead of web/; WEB=DIR: serve another copy of web/ (e.g. an older version)
//   --short: start, jumps and pause only; --pictures: only print a fingerprint of the paused picture at each jump time
import { fileURLToPath } from 'url';
import { chiptuneRender, musicTest } from './musiclib.mjs';
const web = fileURLToPath(new URL('../web', import.meta.url));
await musicTest({
  web, root: process.env.WEB, canvas: '#c', ready: 'window.stv && stv.ready',
  render: await chiptuneRender(web, 'vendor/chiptune3.worklet.js', { interpolationFilter: 8 }),
  modules: [{ file: 'makako.s3m', from: 0, secs: 253 }],
  play: 'stv.play()', pause: 'stv.pause()', jump: t => `stv.seek(${t})`, time: 'stv.cur()',
  playing: "document.querySelector('#pp').textContent === 'Pause'",
  jumps: [5.33, 23.1, 47.7, 80.05, 121.3, 150.6, 177.7, 200.2, 233.3], long: 130,
  end: { near: 247, is: 'stv.cur() === 252' },
});
