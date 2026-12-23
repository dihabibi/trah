import * as K from '../src/data/kin.js';
let s=K.emptyState();s.people.me={id:'me',n:'Danu',g:'L',b:{y:1993},dead:false,d:null,pl:'',ph:null,pu:null,s:[],at:1};s.me='me';
let i=0;const add=(id,to,k,n,g,y,o)=>{let r;[s,r]=K.addPerson(s,to,k,{n,g,b:y?{y}:null,at:++i+10},{id,...o});};
add('ayu','me','Pasangan','Ayu','P',1994,{wed:2018});add('naya','me','Anak','Naya','P',2021);
add('hadi','me','Orang tua','Hadi','L',1966);add('les','me','Orang tua','Lestari','P',1968);add('dim','me','Saudara','Dimas','L',1998);
add('sas','hadi','Orang tua','H. Sastro Wiryo','L',1938);add('sum','hadi','Orang tua','Sumarni','P',1943);
add('bam','hadi','Saudara','Bambang','L',1962);add('ret','bam','Pasangan','Retno','P',1965);add('rian','bam','Anak','Rian','L',1990);
add('wul','hadi','Saudara','Wulan','P',1971);add('agu','wul','Pasangan','Agus','L',1969);add('sek','wul','Anak','Sekar','P',1999);
add('kar','les','Orang tua','Karto','L',1940);add('tin','les','Orang tua','Tini','P',1945);add('joko','les','Saudara','Joko','L',1960);
add('mer','ayu','Orang tua','Slamet','L',1960);add('ip','ayu','Saudara','Bayu','L',1999);add('kep','dim','Anak','Kiki','P',2022);
const exp={me:'Kamu',ayu:'Istri',naya:'Anak',hadi:'Bapak',les:'Ibu',dim:'Adik',sas:'Kakek',sum:'Nenek',bam:'Pakde',ret:'Bude',rian:'Sepupu',wul:'Bulik',agu:'Paklik',sek:'Sepupu',kar:'Kakek',tin:'Nenek',joko:'Pakde',mer:'Bapak mertua',ip:'Ipar',kep:'Keponakan'};
const ID={...exp,hadi:'Ayah',bam:'Paman',ret:'Bibi',wul:'Bibi',agu:'Paman',joko:'Paman',mer:'Ayah mertua'};let b0=0;for(const k in ID){const r=K.rel(s,k);if(r!==ID[k]){b0++;console.log('BEDA id',k,r,ID[k])}}console.log('baku',Object.keys(ID).length-b0,'/',Object.keys(ID).length);
s={...s,set:{...s.set,sebut:'jawa'}};Object.assign(exp,{sas:'Mbah Kakung',sum:'Mbah Putri',kar:'Mbah Kakung',tin:'Mbah Putri'});let bad=0;for(const k in exp){const r=K.rel(s,k);if(r!==exp[k]){bad++;console.log('BEDA',k,r,exp[k])}}
{const c={...s,set:{sebut:'sendiri',kata:{pamanTua:'Om',ayah:''}}};console.log('sendiri',K.rel(c,'bam'),K.rel(c,'hadi'),'| ayah dilihat dari Naya:',K.relTo(c,'naya','me'))}
console.log('sebutan',Object.keys(exp).length-bad,'/',Object.keys(exp).length);
const from=(o,id)=>K.rel({...s,me:id},o);console.log('dari Rian: Hadi',from('hadi','rian'),'| Danu',from('me','rian'),'| Bambang',from('bam','rian'));
console.log('trah',K.roots(s).map(r=>K.trahName(s,r)),'| tampil',K.trahName(s,K.rootOf(s)));
const U=K.units(s,K.rootOf(s));console.log('unit',U.order.join(' '));
console.log('hapus: sastro',!!K.removePerson(s,'sas'),'sumarni+sastro',(()=>{const a=K.removePerson(s,'sas');return a?!!K.removePerson(a,'sum'):null})(),'naya',!!K.removePerson(s,'naya'),'bambang',!!K.removePerson(s,'bam'),'hadi',!!K.removePerson(s,'hadi'),'me',!!K.removePerson(s,'me'),'karto',!!K.removePerson(s,'kar'));
console.log(K.history(s).map(e=>e.y+' '+e.t).join(' | '));
const b=K.parseBackup(JSON.stringify({app:'trah',data:s}));console.log('cadangan sama',JSON.stringify(b.people)===JSON.stringify(s.people),K.parseBackup('{}'),K.parseBackup('x'),K.shortName('H. Ahmad Dahlan'));
