const $=s=>document.querySelector(s);
const sv=(p,c)=>'<svg class="i'+(c?' '+c:'')+'" viewBox="0 0 24 24">'+p+'</svg>';
const IC={play:sv('<path d="M7 4l13 8-13 8z"/>'),pause:sv('<rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/>'),
  music:sv('<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>'),
  heart:sv('<path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>'),
  trash:sv('<path d="M3 6h18"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>'),
  rep:sv('<path d="M17 1l4 4-4 4"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><path d="M7 23l-4-4 4-4"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/>'),
  rep1:sv('<path d="M17 1l4 4-4 4"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><path d="M7 23l-4-4 4-4"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/><path d="M11 10h1v4"/>')};
const KEY='musica_v1',rq=r=>new Promise((res,rej)=>{r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)});
const msg=t=>{$('#msg').textContent=t||'';clearTimeout(msg.t);if(t)msg.t=setTimeout(()=>{$('#msg').textContent=''},4000)};
const fmt=s=>{if(!isFinite(s)||s<0)s=0;s=Math.floor(s);return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')};
let db,lib=[],tab='all',queue=[],qi=-1,curId=null,shuffle=false,repeat=0,hist=[],covers={},objUrl=null,dragging=false,lastSave=0,pendingSeek=0;
const audio=new Audio();audio.preload='metadata';
/* >>> Cambia aquí el nombre que aparece en los créditos (Ajustes > Acerca de) <<< */
const CREATOR={nombre:'Tu nombre aquí',web:''},VERSION='1.2';
const CK='musica_cfg_v1',clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
let cfg={theme:'marino',mini:'bar',bsize:64,rate:1,sort:'title',bx:null,by:null};
try{Object.assign(cfg,JSON.parse(localStorage.getItem(CK)||'{}'))}catch(e){}
const saveCfg=()=>{try{localStorage.setItem(CK,JSON.stringify(cfg))}catch(e){}};
let sleepT=0,sleepI=0,sleepAt=0,sleepEnd=false,nextPlan=null,nextPre=null;

/* Base de datos (IndexedDB): metadatos y archivos por separado */
const open=()=>new Promise((res,rej)=>{const r=indexedDB.open('musica_v1',1);
  r.onupgradeneeded=()=>{r.result.createObjectStore('songs',{keyPath:'id',autoIncrement:true});r.result.createObjectStore('blobs')};
  r.onsuccess=()=>{db=r.result;res()};r.onerror=()=>rej(r.error)});
const allSongs=()=>rq(db.transaction('songs').objectStore('songs').getAll());
const getBlob=id=>rq(db.transaction('blobs').objectStore('blobs').get(id));
function addSong(meta,blob){return new Promise((res,rej)=>{
  const t=db.transaction(['songs','blobs'],'readwrite'),r=t.objectStore('songs').add(meta);
  r.onsuccess=()=>{meta.id=r.result;t.objectStore('blobs').put(blob,r.result)};
  t.oncomplete=()=>res(meta);t.onerror=t.onabort=()=>rej(t.error)})}
const putMeta=m=>rq(db.transaction('songs','readwrite').objectStore('songs').put(m));
function delSong(id){return new Promise((res,rej)=>{const t=db.transaction(['songs','blobs'],'readwrite');t.objectStore('songs').delete(id);t.objectStore('blobs').delete(id);t.oncomplete=res;t.onerror=t.onabort=()=>rej(t.error)})}

/* Etiquetas ID3 (título, artista, álbum y carátula de MP3) */
function dec(d){
  const e=d[0],b=d.subarray(1);let s;
  try{if(e===0)s=new TextDecoder('iso-8859-1').decode(b);else if(e===3)s=new TextDecoder('utf-8').decode(b);
    else if(e===2)s=new TextDecoder('utf-16be').decode(b);
    else{const le=!(b[0]===0xFE&&b[1]===0xFF);s=new TextDecoder(le?'utf-16le':'utf-16be').decode(b)}}catch(x){return ''}
  return s.replace(/^\uFEFF/,'').replace(/\0+$/,'').trim()}
async function readTags(file){
  const o={};
  try{
    const h=new Uint8Array(await file.slice(0,10).arrayBuffer());
    if(h[0]!==73||h[1]!==68||h[2]!==51)return o;
    const ver=h[3],size=((h[6]&127)<<21)|((h[7]&127)<<14)|((h[8]&127)<<7)|(h[9]&127);
    if(ver<3)return o;
    const buf=new Uint8Array(await file.slice(0,Math.min(size+10,10*1048576)).arrayBuffer());let p=10;
    while(p+10<=buf.length){
      const id=String.fromCharCode(buf[p],buf[p+1],buf[p+2],buf[p+3]);if(!/^[A-Z0-9]{4}$/.test(id))break;
      const sz=ver===4?((buf[p+4]&127)<<21)|((buf[p+5]&127)<<14)|((buf[p+6]&127)<<7)|(buf[p+7]&127):((buf[p+4]<<24)|(buf[p+5]<<16)|(buf[p+6]<<8)|buf[p+7])>>>0;
      const d=buf.subarray(p+10,p+10+sz);p+=10+sz;if(!d.length)continue;
      if(id==='TIT2')o.title=dec(d);else if(id==='TPE1')o.artist=dec(d);else if(id==='TALB')o.album=dec(d);
      else if(id==='APIC'&&!o.pic){
        const e=d[0];let i=1;while(i<d.length&&d[i]!==0)i++;i+=2;
        if(e===0||e===3){while(i<d.length&&d[i]!==0)i++;i++}else{while(i+1<d.length&&!(d[i]===0&&d[i+1]===0))i+=2;i+=2}
        if(i<d.length)o.pic=d.subarray(i)}}
  }catch(x){}
  return o}
async function makeCover(pic){
  if(!pic||pic.length<100)return null;
  const type=pic[0]===0x89?'image/png':'image/jpeg';
  try{const bm=await createImageBitmap(new Blob([pic],{type})),s=Math.min(1,320/Math.max(bm.width,bm.height)),c=document.createElement('canvas');
    c.width=Math.round(bm.width*s);c.height=Math.round(bm.height*s);c.getContext('2d').drawImage(bm,0,0,c.width,c.height);if(bm.close)bm.close();
    return await new Promise(r=>c.toBlob(r,'image/jpeg',.82))}catch(x){return null}}
function duration(file){return new Promise(res=>{
  const a=new Audio(),u=URL.createObjectURL(file),done=d=>{URL.revokeObjectURL(u);res(d)};
  a.preload='metadata';a.onloadedmetadata=()=>done(isFinite(a.duration)?a.duration:0);a.onerror=()=>done(0);setTimeout(()=>done(0),6000);a.src=u})}

/* Importar */
$('#f').onchange=async e=>{
  const files=[...e.target.files];e.target.value='';if(!files.length)return;let ok=0,dup=0,bad=0;
  for(let i=0;i<files.length;i++){
    const f=files[i];msg('Agregando '+(i+1)+' de '+files.length+': '+f.name);
    if(lib.some(s=>s.file===f.name&&s.size===f.size)){dup++;continue}
    try{
      const t=await readTags(f),dur=await duration(f);
      if(!dur&&!t.title&&!/\.(mp3|m4a|aac|wav|ogg|flac|opus)$/i.test(f.name)){bad++;continue}
      const m=await addSong({title:t.title||f.name.replace(/\.[^.]+$/,''),artist:t.artist||'Artista desconocido',album:t.album||'',file:f.name,size:f.size,dur,cover:await makeCover(t.pic),fav:false,ts:Date.now()},f);
      lib.push(m);ok++;sortLib();render()
    }catch(x){bad++}}
  if(navigator.storage&&navigator.storage.persist)navigator.storage.persist().catch(()=>{});
  msg(ok+' agregada(s)'+(dup?' · '+dup+' ya estaban':'')+(bad?' · '+bad+' no se pudieron leer':''));storage()};
const sortLib=()=>lib.sort((a,b)=>cfg.sort==='recent'?b.ts-a.ts:cfg.sort==='artist'?a.artist.localeCompare(b.artist,'es')||a.title.localeCompare(b.title,'es'):a.title.localeCompare(b.title,'es'));

/* Lista */
const cover=s=>s.cover?(covers[s.id]||(covers[s.id]=URL.createObjectURL(s.cover))):'';
function coverHTML(s){const u=s&&cover(s);return u?'<img src="'+u+'" alt="">':IC.music}
const esc=s=>String(s||'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
function visible(){const q=$('#q').value.trim().toLowerCase();return lib.filter(s=>(tab==='all'||s.fav)&&(!q||(s.title+' '+s.artist+' '+s.album).toLowerCase().includes(q)))}
function render(){
  const v=visible();
  $('#list').innerHTML=v.map(s=>'<div class="sg'+(s.id===curId?' cur':'')+'" data-id="'+s.id+'"><div class="cv">'+coverHTML(s)+'</div><div class="tx"><b>'+esc(s.title)+'</b><span>'+esc(s.artist)+(s.dur?' · '+fmt(s.dur):'')+'</span></div>'+
    '<button class="ib fv'+(s.fav?' on':'')+'" aria-label="Favorita">'+IC.heart+'</button><button class="ib dl" aria-label="Borrar">'+IC.trash+'</button></div>').join('');
  $('#empty').hidden=lib.length>0;$('#empty').querySelector('p').textContent=lib.length?'':'Aún no tienes canciones';
  if(lib.length&&!v.length){$('#list').innerHTML='<p style="text-align:center;color:#a78bba;padding:30px 10px;font-size:14px">'+(tab==='fav'&&!$('#q').value?'Aún no tienes favoritas. Toca el corazón de una canción.':'No se encontraron canciones.')+'</p>'}
  $('#cnt').textContent=lib.length?lib.length+(lib.length==1?' canción':' canciones'):'Tu biblioteca, sin anuncios'}
async function storage(){try{const e=await navigator.storage.estimate(),used=lib.reduce((a,s)=>a+s.size,0);
  $('#st').textContent=lib.length?'Ocupan '+(used/1048576).toFixed(1)+' MB en este dispositivo':''}catch(x){}}
$('#q').oninput=render;
document.querySelectorAll('#tabs button').forEach(b=>b.onclick=()=>{tab=b.dataset.t;document.querySelectorAll('#tabs button').forEach(x=>x.classList.toggle('on',x===b));render()});
$('#list').onclick=async e=>{
  const row=e.target.closest('.sg');if(!row)return;const id=+row.dataset.id,s=lib.find(x=>x.id===id);if(!s)return;
  if(e.target.closest('.fv')){s.fav=!s.fav;await putMeta(s);render();ui();return}
  if(e.target.closest('.dl')){if(!confirm('¿Borrar "'+s.title+'" de tu biblioteca?'))return;
    if(id===curId){audio.pause();audio.removeAttribute('src');curId=null;$('#mini').hidden=true;$('#full').hidden=true}
    await delSong(id);lib=lib.filter(x=>x.id!==id);delete covers[id];render();storage();ui();planNext();return}
  queue=visible().map(x=>x.id);hist=[];play(id)};

/* Reproducción */
async function load(id,autoplay){
  const s=lib.find(x=>x.id===id);if(!s)return;
  const blob=await getBlob(id);if(!blob){msg('No se encontró el archivo de esta canción');return}
  if(objUrl)URL.revokeObjectURL(objUrl);objUrl=URL.createObjectURL(blob);
  curId=id;audio.src=objUrl;audio.playbackRate=cfg.rate;qi=queue.indexOf(id);ui();meta(s);saveState();planNext();
  if(autoplay){try{await audio.play()}catch(x){msg('Toca reproducir para continuar')}}}
const play=id=>load(id,true);
function pick(auto){
  if(!queue.length)return null;
  if(auto&&repeat===2)return curId;
  if(shuffle){if(queue.length===1)return queue[0];let n;do{n=queue[Math.floor(Math.random()*queue.length)]}while(n===curId);return n}
  const i=queue.indexOf(curId)+1;if(i<queue.length)return queue[i];return (repeat===1||!auto)?queue[0]:null}
/* La siguiente canción se carga en memoria mientras suena la actual. Al terminar se cambia
   al instante y de forma síncrona, así sigue sonando con la pantalla apagada o en segundo plano. */
function planNext(){
  nextPlan=null;nextPre=null;
  if(curId==null||!queue.length)return;
  const n=pick(true);if(n==null||n===curId)return;
  nextPlan=n;getBlob(n).then(b=>{if(b&&nextPlan===n)nextPre={id:n,blob:b}}).catch(()=>{})}
function switchTo(id,blob){
  const s=lib.find(x=>x.id===id);if(!s)return false;
  const old=objUrl;objUrl=URL.createObjectURL(blob);curId=id;
  audio.src=objUrl;audio.playbackRate=cfg.rate;if(old)URL.revokeObjectURL(old);
  qi=queue.indexOf(id);ui();meta(s);saveState();
  const p=audio.play();if(p&&p.catch)p.catch(()=>msg('Toca reproducir para continuar'));
  planNext();return true}
function next(auto){
  if(auto&&repeat===2){audio.currentTime=0;const p=audio.play();if(p&&p.catch)p.catch(()=>{});return}
  const n=nextPlan!=null?nextPlan:pick(auto);
  if(n==null){audio.pause();audio.currentTime=0;ui();return}
  hist.push(curId);
  if(nextPre&&nextPre.id===n&&switchTo(n,nextPre.blob))return;
  play(n)}
function prev(){
  if(audio.currentTime>3){audio.currentTime=0;return}
  if(hist.length){play(hist.pop());return}
  const i=queue.indexOf(curId)-1;play(queue[i<0?queue.length-1:i])}
const toggle=()=>{if(!audio.src)return;audio.paused?audio.play().catch(()=>{}):audio.pause()};
audio.onended=()=>{if(sleepEnd){sleepStop();ui();return}next(true)};
audio.onerror=()=>{if(audio.src)msg('No se pudo reproducir esta canción')};
audio.onplay=audio.onpause=()=>{audio.playbackRate=cfg.rate;if('mediaSession' in navigator)navigator.mediaSession.playbackState=audio.paused?'paused':'playing';ui();saveState()};
audio.onloadedmetadata=()=>{if(pendingSeek){audio.currentTime=Math.min(pendingSeek,audio.duration||pendingSeek);pendingSeek=0}$('#t2').textContent=fmt(audio.duration)};
audio.ontimeupdate=()=>{
  const d=audio.duration||0,p=d?audio.currentTime/d:0;$('#mpb').style.width=p*100+'%';
  if(!dragging){$('#sk').value=p*1000;$('#t1').textContent=fmt(audio.currentTime)}
  if('mediaSession' in navigator&&d&&isFinite(d)){try{navigator.mediaSession.setPositionState({duration:d,position:Math.min(audio.currentTime,d),playbackRate:audio.playbackRate||1})}catch(x){}}
  if(Date.now()-lastSave>4000){lastSave=Date.now();saveState()}};

/* Interfaz del reproductor */
function ui(){
  const s=lib.find(x=>x.id===curId),pl=!audio.paused&&!audio.ended;
  const bar=!!s&&cfg.mini==='bar',bb=!!s&&cfg.mini==='bubble'&&$('#full').hidden&&$('#set').hidden;
  $('#mini').hidden=!bar;$('#bub').hidden=!bb;
  document.querySelectorAll('.sg').forEach(r=>r.classList.toggle('cur',+r.dataset.id===curId));
  if(!s)return;
  $('#mtt').textContent=s.title;$('#mar').textContent=s.artist;$('#mcv').innerHTML=coverHTML(s);
  $('#ftt').textContent=s.title;$('#far').textContent=s.artist+(s.album?' · '+s.album:'');$('#fcv').innerHTML=coverHTML(s);
  $('#blb').innerHTML=coverHTML(s);$('#bub').classList.toggle('spin',pl);$('#mpp').innerHTML=pl?IC.pause:IC.play;$('#fpp').innerHTML=pl?IC.pause:IC.play;
  $('#ffv').classList.toggle('on',!!s.fav);$('#fsh').classList.toggle('on',shuffle);
  $('#frp').classList.toggle('on',repeat>0);$('#frp').innerHTML=repeat===2?IC.rep1:IC.rep;$('#t2').textContent=fmt(s.dur||audio.duration)}
$('#mpp').onclick=e=>{e.stopPropagation();toggle()};$('#fpp').onclick=toggle;
$('#fpv').onclick=prev;$('#fnx').onclick=()=>next(false);
$('#fsh').onclick=()=>{shuffle=!shuffle;saveState();ui();planNext()};
$('#frp').onclick=()=>{repeat=(repeat+1)%3;saveState();ui();planNext()};
$('#ffv').onclick=async()=>{const s=lib.find(x=>x.id===curId);if(!s)return;s.fav=!s.fav;await putMeta(s);ui();render()};
document.querySelector('.mr').onclick=()=>{$('#full').hidden=false;ui()};$('#fc').onclick=()=>{$('#full').hidden=true;ui()};
$('#sk').oninput=()=>{dragging=true;$('#t1').textContent=fmt($('#sk').value/1000*(audio.duration||0))};
$('#sk').onchange=()=>{if(audio.duration)audio.currentTime=$('#sk').value/1000*audio.duration;dragging=false};

/* Controles del teléfono y pantalla bloqueada (Media Session) */
function meta(s){
  if(!('mediaSession' in navigator))return;
  const u=cover(s);navigator.mediaSession.metadata=new MediaMetadata({title:s.title,artist:s.artist,album:s.album||'Música',artwork:u?[{src:u,sizes:'320x320',type:'image/jpeg'}]:[]})}
if('mediaSession' in navigator){
  const h=(a,f)=>{try{navigator.mediaSession.setActionHandler(a,f)}catch(x){}};
  h('play',()=>audio.play().catch(()=>{}));h('pause',()=>audio.pause());h('previoustrack',prev);h('nexttrack',()=>next(false));
  h('seekto',d=>{if(d.seekTime!=null)audio.currentTime=d.seekTime});
  h('seekbackward',d=>{audio.currentTime=Math.max(0,audio.currentTime-(d.seekOffset||10))});
  h('seekforward',d=>{audio.currentTime=Math.min(audio.duration||0,audio.currentTime+(d.seekOffset||10))})}

/* Recordar estado */
function saveState(){try{localStorage.setItem(KEY,JSON.stringify({shuffle,repeat,last:curId,pos:audio.currentTime||0,tab}))}catch(x){}}
function restore(){try{const o=JSON.parse(localStorage.getItem(KEY)||'null');if(!o)return;shuffle=!!o.shuffle;repeat=o.repeat|0;
  if(o.last&&lib.some(s=>s.id===o.last)){queue=lib.map(s=>s.id);pendingSeek=o.pos||0;load(o.last,false)}}catch(x){}}


/* ===== Ajustes: temas, burbuja, velocidad, temporizador, orden, almacenamiento y créditos ===== */
const TH={
 marino:{n:'Azul marino',bg1:'#12265a',bg2:'#070d22',surf:'#14234a',surf2:'#1b3068',line:'#25407a',txt:'#e8f0ff',mut:'#8aa0cc',mut2:'#6f86b3',acc:'#3b82f6',acc2:'#93c5fd',g1:'#3b82f6',g2:'#1e3a8a',btnbg:'#e8f0ff',btnfg:'#070d22',full1:'#1d3f8f',ov:'rgba(255,255,255,.09)',accfg:'#ffffff'},
 fucsia:{n:'Fucsia',bg1:'#1d1030',bg2:'#120b16',surf:'#241633',surf2:'#2a1a3d',line:'#3a2550',txt:'#f3e8ff',mut:'#a78bba',mut2:'#6f5a82',acc:'#d946ef',acc2:'#f0abfc',g1:'#d946ef',g2:'#6d28d9',btnbg:'#f3e8ff',btnfg:'#120b16',full1:'#3b1a56',ov:'rgba(255,255,255,.08)',accfg:'#ffffff'},
 esmeralda:{n:'Esmeralda',bg1:'#0b2a22',bg2:'#06130f',surf:'#0f2e26',surf2:'#14392f',line:'#1f5446',txt:'#e6fff6',mut:'#86b8a8',mut2:'#5f8f80',acc:'#10b981',acc2:'#6ee7b7',g1:'#10b981',g2:'#047857',btnbg:'#e6fff6',btnfg:'#06130f',full1:'#0e5a44',ov:'rgba(255,255,255,.09)',accfg:'#04241b'},
 cereza:{n:'Cereza',bg1:'#2a0f19',bg2:'#13060b',surf:'#2a111b',surf2:'#341724',line:'#512637',txt:'#ffe9ee',mut:'#c29aa6',mut2:'#8f6a76',acc:'#f43f5e',acc2:'#fda4af',g1:'#f43f5e',g2:'#9f1239',btnbg:'#ffe9ee',btnfg:'#13060b',full1:'#6b1a30',ov:'rgba(255,255,255,.09)',accfg:'#ffffff'},
 dorado:{n:'Dorado',bg1:'#241d0c',bg2:'#0e0b05',surf:'#221b0b',surf2:'#2c2310',line:'#463819',txt:'#fbf3dc',mut:'#b8a878',mut2:'#85784f',acc:'#d4af37',acc2:'#f0d878',g1:'#d4af37',g2:'#8a6d12',btnbg:'#fbf3dc',btnfg:'#0e0b05',full1:'#5a4710',ov:'rgba(255,255,255,.09)',accfg:'#1c1604'},
 claro:{n:'Claro',bg1:'#e9efff',bg2:'#f7f9ff',surf:'#ffffff',surf2:'#e8eefc',line:'#d3ddf5',txt:'#0f172a',mut:'#5b6b8c',mut2:'#8a97b3',acc:'#2563eb',acc2:'#1d4ed8',g1:'#3b82f6',g2:'#1e3a8a',btnbg:'#0f172a',btnfg:'#ffffff',full1:'#c9d8ff',ov:'rgba(15,23,42,.08)',accfg:'#ffffff'}};
function applyTheme(){
  const t=TH[cfg.theme]||TH.marino,r=document.documentElement.style;
  Object.keys(t).forEach(k=>{if(k!=='n')r.setProperty('--'+k,t[k])});$('#tc').content=t.bg2;r.colorScheme=cfg.theme==='claro'?'light':'dark'}
function buildThemes(){
  const g=$('#thg');g.innerHTML='';
  Object.keys(TH).forEach(k=>{const t=TH[k],b=document.createElement('button'),i=document.createElement('i'),s=document.createElement('span');
    i.style.background='linear-gradient(135deg,'+t.g1+','+t.g2+')';s.textContent=t.n;b.append(i,s);if(k===cfg.theme)b.classList.add('on');
    b.onclick=()=>{cfg.theme=k;saveCfg();applyTheme();buildThemes()};g.append(b)})}

/* Burbuja flotante: se arrastra, 1 toque abre el reproductor, 2 toques pausan o reanudan */
const bub=$('#bub');let bd=null,lastTap=0,tapT=0;
function bubPos(){
  const s=cfg.bsize,w=innerWidth,h=innerHeight;let x=cfg.bx,y=cfg.by;
  if(x==null){x=w-s-10;y=h-s-120}
  bub.style.left=clamp(x,6,w-s-6)+'px';bub.style.top=clamp(y,6,h-s-6)+'px'}
bub.addEventListener('pointerdown',e=>{bd={sx:e.clientX,sy:e.clientY,ox:bub.offsetLeft,oy:bub.offsetTop,moved:false};bub.setPointerCapture(e.pointerId);bub.classList.remove('snap')});
bub.addEventListener('pointermove',e=>{
  if(!bd)return;const dx=e.clientX-bd.sx,dy=e.clientY-bd.sy;if(Math.hypot(dx,dy)>6)bd.moved=true;if(!bd.moved)return;
  const s=cfg.bsize;bub.style.left=clamp(bd.ox+dx,6,innerWidth-s-6)+'px';bub.style.top=clamp(bd.oy+dy,6,innerHeight-s-6)+'px'});
const bubEnd=e=>{
  if(!bd)return;const m=bd.moved;bd=null;
  if(m){const s=cfg.bsize;bub.classList.add('snap');cfg.bx=bub.offsetLeft+s/2<innerWidth/2?8:innerWidth-s-8;cfg.by=bub.offsetTop;bubPos();saveCfg();return}
  if(e.type==='pointercancel')return;
  if(Date.now()-lastTap<320){clearTimeout(tapT);lastTap=0;toggle()}
  else{lastTap=Date.now();tapT=setTimeout(()=>{lastTap=0;$('#full').hidden=false;ui()},330)}};
bub.addEventListener('pointerup',bubEnd);bub.addEventListener('pointercancel',bubEnd);
window.addEventListener('resize',bubPos);
function applyMini(){document.documentElement.style.setProperty('--bs',cfg.bsize+'px');bubPos();ui()}

/* Temporizador de apagado */
function sleepStop(){clearTimeout(sleepT);clearInterval(sleepI);sleepAt=0;sleepEnd=false;$('#slp').value='0';sleepHint()}
function fadeStop(){
  const v=audio.volume;let i=0;
  const f=setInterval(()=>{i++;try{audio.volume=Math.max(0,v*(1-i/10))}catch(x){}
    if(i>=10){clearInterval(f);audio.pause();try{audio.volume=v}catch(x){}sleepStop();ui();msg('Temporizador: música detenida')}},200)}
function sleepSet(v){
  clearTimeout(sleepT);clearInterval(sleepI);sleepAt=0;sleepEnd=false;
  if(v==='end')sleepEnd=true;
  else if(+v>0){sleepAt=Date.now()+v*60000;sleepT=setTimeout(fadeStop,v*60000);sleepI=setInterval(sleepHint,1000)}
  sleepHint()}
function sleepHint(){
  const h=$('#slh');if(sleepEnd)h.textContent='La música se detendrá al terminar la canción actual.';
  else if(sleepAt)h.textContent='Se detendrá en '+fmt((sleepAt-Date.now())/1000)+'.';else h.textContent=''}
$('#slp').onchange=e=>sleepSet(e.target.value);

/* Panel de ajustes */
const segOn=(id,attr,val)=>document.querySelectorAll(id+' button').forEach(b=>b.classList.toggle('on',b.dataset[attr]===String(val)));
function sti(){
  const used=lib.reduce((a,s)=>a+s.size,0);let t=lib.length+(lib.length==1?' canción':' canciones')+' · '+(used/1048576).toFixed(1)+' MB';
  $('#sti').textContent=t;
  if(navigator.storage&&navigator.storage.estimate)navigator.storage.estimate().then(e=>{if(e.quota)$('#sti').textContent=t+' · Espacio disponible en el navegador: '+((e.quota-e.usage)/1073741824).toFixed(1)+' GB'}).catch(()=>{})}
function syncSet(){
  segOn('#sgm','m',cfg.mini);segOn('#sgb','s',cfg.bsize);segOn('#sgr','r',cfg.rate);$('#srt').value=cfg.sort;$('#bsz').hidden=cfg.mini!=='bubble';
  buildThemes();sti();sleepHint();
  $('#ver').textContent='Versión '+VERSION;
  const c=$('#cr');c.textContent='';c.append('Creado por ');
  if(CREATOR.web){const a=document.createElement('a');a.href=CREATOR.web;a.target='_blank';a.rel='noopener noreferrer';a.textContent=CREATOR.nombre;c.append(a)}else c.append(CREATOR.nombre)}
$('#gear').onclick=()=>{syncSet();$('#set').hidden=false;ui()};
$('#sx').onclick=()=>{$('#set').hidden=true;ui()};
document.querySelectorAll('#sgm button').forEach(b=>b.onclick=()=>{cfg.mini=b.dataset.m;saveCfg();segOn('#sgm','m',cfg.mini);$('#bsz').hidden=cfg.mini!=='bubble';applyMini()});
document.querySelectorAll('#sgb button').forEach(b=>b.onclick=()=>{cfg.bsize=+b.dataset.s;saveCfg();segOn('#sgb','s',cfg.bsize);applyMini()});
document.querySelectorAll('#sgr button').forEach(b=>b.onclick=()=>{cfg.rate=+b.dataset.r;audio.playbackRate=cfg.rate;saveCfg();segOn('#sgr','r',cfg.rate)});
$('#srt').onchange=e=>{cfg.sort=e.target.value;saveCfg();sortLib();render()};
$('#wipe').onclick=async()=>{
  if(!lib.length)return msg('La biblioteca ya está vacía');
  if(!confirm('¿Borrar las '+lib.length+' canciones de este dispositivo? Esta acción no se puede deshacer.'))return;
  try{audio.pause();audio.removeAttribute('src');curId=null;queue=[];sleepStop();
    await new Promise((res,rej)=>{const t=db.transaction(['songs','blobs'],'readwrite');t.objectStore('songs').clear();t.objectStore('blobs').clear();t.oncomplete=res;t.onerror=t.onabort=()=>rej(t.error)});
    lib=[];covers={};render();ui();planNext();saveState();sti();msg('Biblioteca borrada')}catch(x){msg('No se pudo borrar la biblioteca')}};

applyTheme();applyMini();

(async()=>{
  try{await open();lib=await allSongs();sortLib();render();restore();ui();storage()}
  catch(e){msg('Tu navegador no permite guardar música aquí (modo privado o sin almacenamiento)')}})();
document.addEventListener('gesturestart',e=>e.preventDefault());
const isField=t=>{const el=t&&t.nodeType===3?t.parentElement:t;return !!(el&&el.closest&&el.closest('input,textarea,select'))};
let lt={t:0,x:0,y:0};
document.addEventListener('touchend',e=>{const c=e.changedTouches&&e.changedTouches[0];if(!c||isField(e.target))return;const n=Date.now();
  if(n-lt.t<350&&Math.hypot(c.clientX-lt.x,c.clientY-lt.y)<40)e.preventDefault();lt={t:n,x:c.clientX,y:c.clientY}},{passive:false});
document.addEventListener('dblclick',e=>{if(!isField(e.target))e.preventDefault()});
document.addEventListener('selectstart',e=>{if(!isField(e.target))e.preventDefault()});
document.addEventListener('contextmenu',e=>{if(!isField(e.target))e.preventDefault()});
document.addEventListener('touchmove',e=>{if(e.touches.length>1)e.preventDefault()},{passive:false});
window.addEventListener('pagehide',saveState);
if('serviceWorker' in navigator&&location.protocol.startsWith('http'))navigator.serviceWorker.register('sw.js').catch(()=>{});
