# stv - "Super Television" (Orange, Aug 1996)

<!-- screenshots -->
<p align="center">
<a href="https://kassoulet.github.io/Super_Television_by_Orange/"><img src="figures/screenshots/1.webp" width="24%" alt="Screenshot 1"></a>
<a href="https://kassoulet.github.io/Super_Television_by_Orange/"><img src="figures/screenshots/2.webp" width="24%" alt="Screenshot 2"></a>
<a href="https://kassoulet.github.io/Super_Television_by_Orange/"><img src="figures/screenshots/3.webp" width="24%" alt="Screenshot 3"></a>
<a href="https://kassoulet.github.io/Super_Television_by_Orange/"><img src="figures/screenshots/4.webp" width="24%" alt="Screenshot 4"></a>
</p>

Pictures of the web port. [Play it in the browser](https://kassoulet.github.io/Super_Television_by_Orange/).
<!-- /screenshots -->

Port status: **done: all 13 effects (0-12) ported to JS (web/fx/); fx0 (web/fx/fx00.js, 8 scenes, orders 0-9): pixels 0 differing in 2822 of 2824 oracle frames, 0 in all 1922 frames without an ISR tick between passes (palette too); the 2 other frames are a music row/order change inside one render (the render reads the live row, the harness updates it per 20000-instruction chunk; frame 1453 unexplained); palette +-1 on 389 frames with a tick between passes UNRESOLVED (re/NOTES.md 'fx0 session 9'); the others bit-exact on the indexed frame against the Unicorn run (0 differing pixels; fx9 all 350 passes, with a dissolve step in every pass; fx2 checked per frame given its state (A,B,C,off,fade), fx10 (1400 frames) and fx11 (76 frames) checked per frame given their tick counts from the oracle: 0 differing pixels; the t->tick mapping of fx2/10/11 is NOT derived, see UNRESOLVED), palette fades within one fade step (emulator vsync phase unknown).  All 13 effects are ported (UI test: every effect renders, seek is deterministic). fx5 (bump ball, 0x495c1): 0 differing pixels and 0 palette frames wrong on all 1135 oracle frames (879 ball + 256 fade; the setup tables are checked through every pixel; the bytes after the 64K blur blocks are 0 in the harness, UNRESOLVED on real hardware), ISR counters exact; its tick-per-pass count (2, first pass at tick 12, drift -1 tick per ~400 passes) is a harness measurement, so about 60% of frames are exact end to end. fx3, fx4, fx8 checked against the oracle: 0 differing pixels (fx3 875 frames, fx8 852, fx4 223 clean frames), palette and ISR counters exact; entry/pace/carried tick counts (fx3 NINIT 8, fx8 EXIT 8; fx4: 0 start-up ticks at a virtual 200 MIPS) are harness measurements, UNRESOLVED on real hardware (see re/NOTES.md).** Own `.git` here; originals untouched.
Files: demo.exe (PMODE/W 1.20 + Watcom C), data.dat (29 chunks, extracted to re/assets), makako.s3m (251 s). Original wants GUS/SB.
Done: entry/main loop, S3M sync mechanism (effects key on the module ORDER/row), Unicorn harness that runs the whole demo (13 effects) without a sound card and produces reference frames (re/golden/, contact.png), effect list with timings + order/row in re/NOTES.md.
UNRESOLVED (not derived from the code, do not read as measured): (a) the music clock: the timeline is libopenmpt's row start times; the original's own player (0x3d980) was never run. (b) The entry time and PIT phase of effects 2, 10, 11: each effect installs its own ISR at entry (master 0x1c2c8), the PIT is programmed with divisor 0x4295 (70.0027 Hz, derived), but the entry equals the previous effect's exit, which is machine dependent (frame latency of the previous loop). The port uses the music row of the effect start; real entry is a few ticks later. (c) fx9 speed: see 'Picture rate' below, the dissolve speed is our choice. (d) fx10 frame rate on a given PC (port: one frame per 70 Hz refresh, the native rate, as fx5; its counters go per tick, so the speed is the same at any rate) and entry (port: order 31 row 0; the golden run entered at 189.8 s because fx9 hit its 350 frame cap). (e) the vsync phase of palette fades (+-1 step, +0..5 ticks on fx10 fade-in). The earlier 0.02 s tick-lead fit of fx2 was removed. The golden frames depend on the virtual CPU speed.
Seek: fx1 pure function of (t, entry) (page = background + half of frames n and n-3, ISR state replayed from the entry); fx2, fx11 pure functions of t (closed form of the tick count since entry); fx10 depends only on frames k-1 and k (checkerboard), so a seek renders 2 frames; fx6, 7, 12 pure; fx9 stateful (image diffusion + LCG, replayed from the last checkpoint). fx3 and fx8 (0x485b0) pure functions of t (ISR state replayed from the entry; fx8 also from fx3's end state); fx4 stateful (feedback buffer, replayed from the last checkpoint). fx5 pure function of t (ISR replayed from the entry). Effect 0 is stateful (run again from pass 0, but only the wanted pass is drawn, see re/NOTES.md "Jumps in effect 0"). fx1 (re/NOTES.md): 0 bad pixels on the 240 oracle frames with a clean snapshot, palette exact on 434, ISR counters exact; the entry is derived from fx0's ISR (exit of fx0 = at(8,0)+115 ticks, see re/NOTES.md; sub-tick PIT phase and fx0's loop latency UNRESOLVED), the pace (1 vsync/frame) is assumed. fx0 (0x45a30: 8 scenes, big render 0x4507a + ISR) is ported too (see above). (player: a paused seek into a not yet loaded effect now redraws when the load resolves; uitest passes 5 runs in a row) fx0 stateful (noise buffer + LFSR, textures cleared at the b78 wrap; pages fully rewritten each pass): replay from pass 0 with a checkpoint every 64 passes, deterministic. fx0 UNRESOLVED (machine dependent): NINIT=15, pace (port: one pass per 70.0866 Hz vsync), palette +-1 on ticked frames.
Show 4:3 (effect 9 is a 320x400 mode, `ctx.h = 400`; the canvas box stays 4:3), player needs pause + seek (tested headless: `node tools/uitest.mjs`). See `re/NOTES.md`.

## Picture rate

Every effect draws one picture per screen refresh, the original's rate on a PC that finishes a pass within one refresh. There is no other rate and no option.

- **fx4 (orange TV)**: since 2026-12-26 one pass per refresh (before: 3 ticks per pass, the emulator's speed at 20 MIPS). The motion follows the 70 Hz ticks, so its speed is unchanged; the feedback goes per pass, as in the original. Reference: the original at a virtual 200 MIPS makes 885 passes at 70.09/s, and the port's pass, fed with its counters, equals it: 804 of 804 compared passes, palettes on 821, counters and fade on all 3540 snapshots (`tools/fx4check.mjs`). It gives 1 tick in 864 passes, 0 in 11 and 2 in 9; the player spreads the ticks evenly, so its pictures can be one tick off that run.
- **fx9 (TV static), our choice**: the original's loop also waits for one retrace per pass, dissolves the picture a little in each pass and ends after 350 passes: at 70/s it is over in 5 s (measured at a virtual 200 MIPS: 350 passes, 174.82 to 179.79 s). The player keeps the dissolve at 13 steps/s, the speed this port always had, so that the effect fills orders 26.5 to 31 (26.7 s). Only the noise and its blend into the screen run at 70/s; this blend fades 5.4 times faster than before. So **no picture sequence of fx9 equals the original's**; its pass function does (every pass dissolving: 350 of 350 pictures and palettes, `tools/fx9check.mjs`).
- Seeks: `node tools/seekcheck.mjs`, 60 jumps per effect, 0 pictures differ from the played ones; about 1 ms per picture in node. The first jump to the end of fx9 replays the effect: about 1.4 s in node, later ones use checkpoints.
- Jumps in effect 0 (0:00 to 1:00), 2026-12-28: the first jump to its end drew all 4000 passes before it and took 2.0 s in node; in Firefox, on a page just loaded, 2.6 s to 0:50 and 3.1 s to 0:59, with the page standing still (one run, load 1.7). Now the passes on the way are only counted: at most 21 ms in node, 57 and 57 ms in Firefox (load 1.8), and the 29 MB of checkpoints are gone. `node tools/fx0seek.mjs`: 4190 pictures equal to the version before, 300 jumps, 0 differing.

Optional CRT shader (button or `C`, off by default so the plain canvas stays the exact pixels): [`@kassoulet/cathode`](https://www.npmjs.com/package/@kassoulet/cathode) 0.1.0 (WebGL2, vendored in `web/vendor/cathode/`) renders the 2D canvas into an overlay canvas.


Harness clock: with the exact per-tick music row (re/fx_oracle.py IRQLOG, tools/irqlog2bin.py) the flash/fade values of fx3, fx5, fx8 match the oracle on every snapshot (0 wrong); the earlier 'music-driven mismatches' were a checker artifact. Original music clock (derived from 0x3d980/0x3dde9, re/NOTES.md 'Original player clock'): the original is sound-card driven, tick = ((rate<<8)*5/tempo)>>1 samples with 8.8 carry, i.e. 2.5/tempo s; this equals the S3M walker model within 0.7 ms on all 2400 rows at any mixing rate. libopenmpt truncates samples per tick and runs up to 0.1375 s ahead at the end (0.55 per mille, <= 22 ms inside a 40 s effect); the timeline stays on libopenmpt times so visuals stay locked to the rows of the audio actually played. The phase between the 70 Hz PIT (effect ISRs) and the sound-card clock is machine dependent: fx3 NINIT, fx8 EXIT, fx4 NINIT and the entries stay harness measurements (UNRESOLVED, not derivable).

## Music and picture

libopenmpt goes to the next row when it is sent to a time, so after a jump the music was ahead of the picture by up to a row, and the player only corrected more than 250 ms. Now the picture's time comes from the audio clock without its steps (`web/playclock.js`), and the module starts at the picture's time to the sample (`setPosAt`, added to `web/vendor/chiptune3.worklet.js`).

| music minus picture, ms (Firefox, 48 kHz, 2026-12-27) | before | now |
|---|---|---|
| played from the start | -160.6 | +3.9 |
| after 9 jumps | +5.0 to +193.0 | -0.4 to +2.6 |
| after a pause | +7.6 | +6.1 |
| after 20 s of playing | +38.6 | +3.3 |

Measured with `node tools/musictest.mjs` (headless, muted): the samples the player really puts out are recorded in the page, found again in an uninterrupted rendering of the module, and compared with the picture's time at every refresh; one run each. It fails on the old player (`WEB=DIR` serves another copy). The pictures at the 9 jump times are the same as before (`--pictures`). Not checked: the delay of the sound card and the screen, 44.1 kHz, Chrome, the sound by ear.

New pictures per second in Firefox at 60 refreshes per second: 51.0 before, 51.4 now.

## Write-ups on the site

The write-ups are published as HTML next to the player (`web/writeups/`, generated from `WRITEUP-*.md` and the referenced `figures/`; needs pandoc). After editing a write-up, regenerate with:

```
../tools/mkwriteups.sh . web    # shared script: demoports/tools/mkwriteups.sh REPO_DIR PUBLISH_SUBDIR
```
