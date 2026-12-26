// node tools/fx9check.mjs STATES.bin : effect 9, every pass of the original against pass n of fx09.js with a diffusion step in every pass (ctx.frame), pixels and palette. Capture (complete passes, no mid-draw):
// FX=9 IPSFX=9:2e8 HOOK1=4a2c4 HOOK2=4a371 STATE=662da:4,65272:4,662d6:4 NFR=3000 SNAPOUT=X.npy re/fx_oracle.py OUT 3e6 50 260; tools/oracle2bin.py X.npy STATES.bin order,row,a662da,a662d6
// 662da = passes done, 662d6 = fade. The palette is compared through the fade the original used.
import fs from 'fs'; import {init,render} from '../web/fx/fx09.js'; import {to8} from '../web/fx/common.js';
const A=new URL('../web/assets/',import.meta.url).pathname, rd=n=>Uint8Array.from(fs.readFileSync(A+n)).buffer;
await init({fx09:rd('fx09.bin'),18:rd('18.bin')}); const PAL=fs.readFileSync(A+'fx09.bin').subarray(1536,2304);
const F=4,R=F*4+128000+768,d=fs.readFileSync(process.argv[2]),N=d.length/R; let bad=0,px=0,badpal=0;
const c={idx:new Uint8Array(128000),pal:new Uint8Array(768)};
for(let i=0;i<N;i++){const o=i*R,n=d.readInt32LE(o+8),fade=d.readInt32LE(o+12); c.frame=n+1; render(180,c);
  let e=0;for(let j=0;j<128000;j++)if(c.idx[j]!==d[o+16+j])e++; if(e){bad++;px+=e;if(bad<4)console.log('pass',n,'differing px',e)}
  for(let j=0;j<768;j++)if(d[o+16+128000+j]!==((PAL[j]*fade>>8)&63)){badpal++;break}}
console.log('passes',N,'(',d.readInt32LE(8),'..',d.readInt32LE((N-1)*R+8),') differing',bad,'px',px,'palettes differing',badpal); if(bad||badpal)process.exitCode=1;
