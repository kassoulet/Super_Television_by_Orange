// node tools/fx0seek.mjs [OTHER/web] : effect 0. Every pass drawn in order; then 300 jumps to random passes (fixed seed), a third of them in a fresh module (first jump of a page): picture and palette
// must equal the played ones. OTHER: another copy of web/, whose played pictures must be the same too. Prints ms per pass and the longest jumps.
import fs from 'fs';
const A=new URL('../web/assets/',import.meta.url).pathname,assets={};for(const f of fs.readdirSync(A))assets[/^\d/.test(f)?parseInt(f):f.replace('.bin','')]=Uint8Array.from(fs.readFileSync(A+f)).buffer;
const {at}=await import('../web/fx/timeline.js'),W=new URL('../web/',import.meta.url).href,hash=c=>{let h=0;for(const a of [c.idx,c.pal])for(let i=0;i<a.length;i++)h=Math.imul(h^a[i],16777619);return h};
const load=async(q,web=W)=>{const m=await import(`${web}fx/fx00.js?${q}`);await m.init(assets);return m},c={idx:new Uint8Array(64000),pal:new Uint8Array(768)},END=60,time=(m,k)=>m.NINIT/m.TICK_HZ+(k+.5)/m.VSYNC;
const played=async web=>{const m=await load('all',web),H=[],a=performance.now();for(let k=0;time(m,k)<END;k++){m.render(time(m,k),c);H.push(hash(c))}console.log(`${H.length} passes played, ${((performance.now()-a)/H.length).toFixed(2)} ms each, hash included; the loop ends after pass ${m.doneK()}`);return H};
const H=await played(W);let bad=0;
if(process.argv[2]){const O=await played(new URL(process.argv[2].replace(/\/?$/,'/'),`file://${process.cwd()}/`).href);const n=H.filter((h,k)=>h!==O[k]).length;bad+=n+Math.abs(H.length-O.length);console.log(`${H.length} pictures against the other copy, ${n} differing`)}
let m=await load('j'),x=1,n=0,first=0,later=0;for(let j=0;j<300;j++){x=Math.imul(x,1103515245)+12345>>>0;const k=(x>>>8)%H.length,fresh=j%3===0;if(fresh)m=await load('f'+j);const a=performance.now();m.render(time(m,k),c);const ms=performance.now()-a;if(fresh)first=Math.max(first,ms);else later=Math.max(later,ms);if(hash(c)!==H[k])n++}
console.log(`300 jumps, ${n} differing, longest ${first.toFixed(0)} ms in a fresh module, ${later.toFixed(0)} ms later`);process.exitCode=bad+n?1:0;
