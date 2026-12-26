// node tools/seekcheck.mjs : effects 4 and 9 (stateful): every picture of the effect played in order at 70.086/s, then 60 jumps to random times (fixed seed), alternating a fresh module (first seek of a
// page) and one that has played: picture and palette must equal the played ones. Prints ms per picture and the time of a first jump to the end.
import fs from 'fs';
const A=new URL('../web/assets/',import.meta.url).pathname,assets={};for(const f of fs.readdirSync(A))assets[/^\d/.test(f)?parseInt(f):f.replace('.bin','')]=Uint8Array.from(fs.readFileSync(A+f)).buffer;
const {at}=await import('../web/fx/timeline.js'),{VSYNC}=await import('../web/fx/common.js');
const hash=c=>{let h=0;for(const a of [c.idx,c.pal])for(let i=0;i<a.length;i++)h=Math.imul(h^a[i],16777619);return h};
for(const [n,t0,t1] of [['04',at(15,0)+1.2,at(17,0)],['09',at(26,32),at(31,0)]]){
  const load=async q=>{const m=await import(`../web/fx/fx${n}.js?${q}`);await m.init(assets);return m},m=await load(0),c={idx:new Uint8Array(128000),pal:new Uint8Array(768),h:200};
  const H=[];let ms=0,mx=0,diff=0;for(let k=0;t0+(k+.5)/VSYNC<t1;k++){const a=performance.now();m.render(t0+(k+.5)/VSYNC,c);const d=performance.now()-a;ms+=d;if(k)mx=Math.max(mx,d);H.push(hash(c));if(k&&H[k]!==H[k-1])diff++}
  let x=1,bad=0;for(let j=0;j<60;j++){x=Math.imul(x,1103515245)+12345>>>0;const k=(x>>>8)%H.length,q=j%6?m:await load(j);q.render(t0+(k+.5)/VSYNC,c);if(hash(c)!==H[k])bad++}
  const f=await load('end'),a=performance.now();f.render(t1-.01,c);const e=performance.now()-a;
  console.log(`fx${n}: ${H.length} pictures, ${diff} differ from the one before, ${(ms/H.length).toFixed(2)} ms/picture (worst ${mx.toFixed(1)}), first jump to the end ${e.toFixed(0)} ms, jumps that differ ${bad}/60`);if(bad)process.exitCode=1}
