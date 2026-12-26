// effect 9 (0x4a186) "TV static": 320x360 of 160x120 RGB-triplet pixels (3 scanlines = 3 palette banks R/G/B, doubled horizontally), 320x400 mode, ctx.h=400.
// Per frame (49fce): a 3-state LCG fills 19200 random bytes; each byte picks one of 5 offsets {0,+-3,+-480} into the 57600-byte source image
// (160x120x3; chunk 18 >>2); dst[i]=src[i+off] (the image diffuses, buffers swap each frame) and the VRAM value (in place, single page) becomes
// B[old - 0x40*line] + A[img] + 0x40*line (A = floor(j/8), B = ~0.9*k ramp, both static tables).
// Pace: the loop (0x4a186) waits for one retrace per pass, so the original draws at 70.086 pictures/s if its CPU is fast enough, and then ends after 350 passes (5 s) or at order 31.
// This port draws one pass per refresh, but the picture only DISSOLVES at 13 steps/s (OUR CHOICE, the speed this port always had: 5.4 times slower than a fast PC, so that the effect fills orders 26.5-31):
// every pass makes new noise and blends it into the VRAM; the shifted image replaces the source image (the diffusion) only when a new step is due. With a step in every pass it is the original's loop (ctx.frame, tools).
// STATEFUL: pass k depends on pass k-1 (image + VRAM + LCG); render(t) replays from the last checkpoint (one every 128 passes); playing forward continues.
import {pos,at} from './timeline.js';
import {to8,VSYNC} from './common.js';
export const STEPS=13, FRAMES=350, ENTER=[26,32];   // STEPS = diffusion steps per second
const stepsAt=k=>Math.min(FRAMES,Math.floor(k*STEPS/VSYNC)), CK=128; let chk=[];   // diffusion steps done after k passes
// effect 9 starts at order 26 row 32 (golden log); the original leaves at order 31 or after 350 frames
const BL=new Uint16Array(768);   // BL[256*line+old] = B[(old-0x40*line)&255] + 0x40*line
let A,B,OFF,PAL,SEED,IMG0;
const PAD=1024, W=160, H=120, N=57600;
let S;   // {k passes done, a = source image, b = shifted image (both padded), vram (160*360), lcg}
export async function init(assets){
  const get=async(n,u)=>assets?assets[n]:await (await fetch('assets/'+u)).arrayBuffer();
  const d=new Uint8Array(await get('fx09','fx09.bin')); const dv=new DataView(d.buffer,d.byteOffset);
  A=d.subarray(0,256); B=d.subarray(256,512); for(let l=0;l<3;l++)for(let v=0;v<256;v++)BL[l<<8|v]=B[v-0x40*l&255]+0x40*l; OFF=Int32Array.from({length:256},(_,i)=>dv.getInt32(512+4*i,true)); PAL=d.subarray(1536,2304);
  SEED=[dv.getUint32(2304,true),dv.getUint32(2308,true),dv.getUint32(2312,true)];
  IMG0=new Uint8Array(await get(18,'18.bin')).subarray(0,N);
}
function reset(){
  const a=new Uint8Array(N+2*PAD), b=new Uint8Array(N+2*PAD);
  for(let i=0;i<N;i++)a[PAD+i]=IMG0[i]>>2;
  const vram=new Uint8Array(W*360); for(let y=0;y<360;y++)vram.fill((y%3)*0x40,y*W,y*W+W);
  S={k:0,a,b,vram,lcg:SEED.slice(),rnd:new Uint8Array(19200)};
}
const rol=(v,n)=>(v<<n)|(v>>>(32-n));
const copy=s=>({...s,a:s.a.slice(),b:s.b.slice(),vram:s.vram.slice(),lcg:s.lcg.slice(),rnd:new Uint8Array(19200)});
function pass(diffuse){   // one loop pass; diffuse: the shifted image becomes the source of the next pass (always, in the original)
  const {a,b,vram,rnd}=S; let [x,y,z]=S.lcg; const R=new Uint32Array(rnd.buffer);
  for(let i=0;i<4800;i++){R[i]=x; x=(x+y)|0; y=(y+z)|0; z=rol(z,2); y=rol(y,1); x^=z; z^=x}
  S.lcg=[(S.lcg[0]+x)>>>0,(S.lcg[1]+y)>>>0,(S.lcg[2]+z)>>>0];
  const first=S.k===0;   // the offset table is copied in at the END of each frame: frame 0 runs with zeros
  for(let g=0,i=0,p=0;g<H;g++){
    let r=g*3*W, gr=r+W, bl=gr+W;   // the 3 scanlines (R, G, B ramps) of source row g
    for(let c=0;c<W;c++,i++,p+=3,r++,gr++,bl++){
      const o=PAD+p+(first?0:OFF[rnd[i]]), u=a[o], v=a[o+1], w=a[o+2];
      b[PAD+p]=u; b[PAD+p+1]=v; b[PAD+p+2]=w;
      vram[r]=BL[vram[r]]+A[u]; vram[gr]=BL[256+vram[gr]]+A[v]; vram[bl]=BL[512+vram[bl]]+A[w];   // B[old-0x40*line] + A[img] + 0x40*line, byte arithmetic
    }
  }
  if(diffuse){S.a=b; S.b=a} S.k++;
}
export function render(t,ctx){
  const t0=at(...ENTER), t1=at(31,0); if(t<t0||t>=t1)return false;
  if(ctx.frame!==undefined){if(!S||ctx.frame<S.k||!S.orig){reset();S.orig=true} while(S.k<ctx.frame)pass(true)}   // tools: the original's pass number ctx.frame
  else{
    const k=Math.floor((t-t0)*VSYNC), c=Math.floor(k/CK);
    if(!S||S.orig||k<S.k||k-S.k>CK){let i=Math.min(c,chk.length-1); if(!S||S.orig||k<S.k||i*CK>S.k){if(i>0)S=copy(chk[i]);else reset()}}
    while(S.k<k){if(S.k%CK===0&&!chk[S.k/CK])chk[S.k/CK]=copy(S); pass(stepsAt(S.k+1)>stepsAt(S.k))}
  }
  ctx.h=400; const idx=ctx.idx; idx.fill(0,0,128000);
  for(let y=0;y<360;y++){const r=y*W, o=y*320; for(let x=0;x<320;x++)idx[o+x]=S.vram[r+(x>>1)]}
  const q=pos(t); let fade=256; if(q.order===30&&q.row>=0x30)fade=256-(q.row-0x30)*16;
  for(let i=0;i<768;i++)ctx.pal[i]=to8((PAL[i]*fade>>8)&255);
  return true}
