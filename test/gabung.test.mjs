// Semua trah dalam satu pohon: ratusan keluarga acak, dicek tidak ada yang hilang, bertumpuk, atau putus
import * as K from '../src/data/kin.js';
import { layoutAll, unitsAll } from '../src/tree/gabung.js';
let seed=7;const R=()=>(seed=(seed*1103515245+12345)&0x7fffffff)/0x7fffffff,pick=a=>a[Math.floor(R()*a.length)];const N=['Ari','Beni Santoso','Cici','Dewi Lestari','Eko','Fajar','Gita Maharani','Hadi','Indah','Joko Susilo','Kartika','Lina'];
let g=0;const D=(x={})=>({n:pick(N)+' '+(++g),k:'',g:pick(['L','P']),b:null,dead:false,d:null,pl:'',ph:null,s:[],...x});
const box={l:22,t:70,r:368,b:680};let bad=0,runs=0,maxB=0,far=0,links=0,secs=0;const fail=(m,s)=>{bad++;if(bad<8)console.log('GAGAL',m,Object.keys(s.people).length)};
for(let t=0;t<400;t++){let s={...K.emptyState(),me:'a',people:{a:{id:'a',...D(),pu:null,at:1}}};const n=3+Math.floor(R()*70);
 for(let i=0;i<n*2&&Object.keys(s.people).length<n;i++){const id=pick(Object.keys(s.people)),kd=pick(['Orang tua','Pasangan','Anak','Anak','Saudara','Orang tua']);if(K.whyNot(s,id,kd))continue;if(kd==='Pasangan'&&K.partners(s,id).length>1)continue;[s]=K.addPerson(s,id,kd,D())}
 if(t%5===0){const f=Object.values(s.people).filter(p=>!K.partners(s,p.id).length);if(f.length>3){const a=f[0],b=f[f.length-1];s={...s,unions:{...s.unions,zz:{id:'zz',a:a.id,b:b.id,y:null}}}}} // dua orang yang sudah ada menikah
 for(const base of K.roots(s)){runs++;const c0=performance.now(),U=unitsAll(s,base),fold=t%3?new Set():new Set([pick(U.order)]),L=layoutAll(s,U,{box,fold});secs=Math.max(secs,performance.now()-c0);
  const all=U.order.flatMap(i=>[i,...U.map[i].sp]);const uq=new Set(all);if(uq.size!==Object.keys(s.people).length)fail('hilang',s);for(const x of uq){const c=all.filter(y=>y===x).length;if(c>1){far++;if(c>K.partners(s,x).length||U.map[x])fail('dobel tanpa alasan',s)}}if(U.order[0]!==base&&!K.partners(s,base).includes(U.order[0]))fail('pangkal salah',s);
  if(Object.values(L.T).some(o=>![o.x,o.y,o.s,o.w].every(Number.isFinite)))fail('angka rusak',s);maxB=Math.max(maxB,U.blocks.length);links+=U.links.length;
  // setiap orang yang punya orang tua harus tersambung lewat garis biasa atau garis sambungan
  for(const p of Object.values(s.people)){const ps=K.parents(s,p.id);if(!ps.length)continue;const ok=(U.map[p.id]&&U.map[p.id].p)||U.links.some(k=>k.x===p.id);if(!ok){const u=U.map[p.id];fail('tidak tersambung ke orang tua'+(u?' (unit)':' (pasangan)'),s)}}
  const v=Object.values(L.T).filter(o=>o.op).map(o=>{const c=o.x-o.s/2+o.p/2,h=Math.max(o.p,o.w)/2;return{id:o.id,l:c-h,r:c+h,t:o.y-o.s/2,b:o.y+o.s/2+8+o.th}});for(let i=0;i<v.length;i++)for(let j=i+1;j<v.length;j++)if(v[i].l<v[j].r-1&&v[j].l<v[i].r-1&&v[i].t<v[j].b&&v[j].t<v[i].b)fail('bertumpuk',s);
  for(const o of v)if(o.l<L.ext.l-1||o.r>L.ext.r+1||o.t<L.ext.t-1||o.b>L.ext.b+1){fail('keluar batas',s);break}
  for(const o of Object.values(L.T))if(o.op&&U.map[o.id].p&&L.T[U.map[o.id].p].op&&L.T[U.map[o.id].p].y>=o.y)fail('anak di atas orang tua',s);
 }}
console.log(runs,'pohon diuji | keluarga terbanyak',maxB,'| sambungan',links,'| paling lama',secs.toFixed(1),'ms | gagal',bad);
