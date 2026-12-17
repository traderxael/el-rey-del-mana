// Interfaz: HUD, minimapa, paneles (inventario, crafteo, construcción, diario, mapa, pausa), diálogos y notificaciones del Sistema.
import {ITEMS,RECIPES,STRUCTURES,STORY} from './systems.js';
import {ITEM_COLORS} from './entities.js';
import {HALF,WORLD,VILLAGE,PORTAL,LAKE} from './world.js';

const $=id=>document.getElementById(id);
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));

export class UI{
 constructor(game){
  this.g=game;this.panelOpen=false;this.opened=null;
  this.floats=[];this.toasts=[];this._invDirty=true;this._dlg=null;this._notify=null;
  this._build();
 }
 _build(){
  const app=$('ui');
  app.innerHTML=`
  <div id="hud">
   <div id="stats">
    <div id="pname"><span id="ptitle"></span><span id="plvl">Nv 1</span></div>
    <div class="bar hp"><i id="bhp"></i><s id="s-hp"></s></div>
    <div class="bar mp"><i id="bmp"></i><s id="s-mp"></s></div>
    <div class="bar st"><i id="bst"></i></div>
    <div class="bar xp"><i id="bxp"></i></div>
   </div>
   <div id="gold">◈ <b id="sgold">0</b></div>
   <div id="mapwrap"><canvas id="minimap" width="150" height="150"></canvas><div id="clock"></div></div>
   <div id="tracker"></div>
   <div id="hotbar"></div>
   <div id="prompt"></div>
   <div id="wavebox"></div>
  </div>
  <div id="toasts"></div>
  <div id="floats"></div>
  <div id="notify" class="hidden"><h3></h3><p></p><em>— pulsa E para continuar —</em></div>
  <div id="dlg" class="hidden"><b id="dname"></b><p id="dtext"></p><em>E / clic — continuar</em></div>
  <div id="bossbar" class="hidden"><b>LA SOMBRA DEL ABISMO</b><div class="bar"><i id="bhpboss"></i></div></div>
  <div id="levelup" class="hidden"></div>
  <div id="vignette"></div>
  <div id="panel" class="hidden"><div id="panelinner"></div></div>
  <div id="title" class="screen">
   <div id="tcircle"></div>
   <h1>EL REY DEL MANÁ</h1>
   <h2>Mundo abierto · Three.js</h2>
   <p class="story">Han Jiho, ingeniero de Seúl, cruzó un portal una noche de lluvia.<br>
   El sistema lo esperaba con misiones cada vez más difíciles.<br>
   Su conocimiento moderno —y un poco de magia— convertirán este valle en un reino.</p>
   <div id="tbtns">
    <button id="bnew" class="big">Nueva partida</button>
    <button id="bcont" class="big hidden">Continuar</button>
    <button id="bhelp">Controles</button>
   </div>
   <p id="tfoot">WASD moverse · Ratón cámara · Clic atacar · Q esquiva · E interactuar · C construir · I inventario · J diario · M mapa · Esc pausa</p>
  </div>
  <div id="death" class="screen hidden"><h1>Has caído</h1><p>El sistema te devuelve a la aldea…</p></div>
  <div id="crown" class="screen hidden"><h1>REY DE LIRIA</h1>
   <p>De ingeniero a soberano. Las misiones del rey no tienen fin.</p>
   <button id="bcrown" class="big">Seguir reinando</button></div>
  <div id="help" class="screen hidden"><h1>Controles</h1>
   <div class="keys">
    <p><b>WASD / flechas</b> moverse · <b>Ratón</b> cámara (clic en el mundo para capturar)</p>
    <p><b>Shift</b> correr · <b>Espacio</b> saltar · <b>Q</b> esquiva mágica (8 maná)</p>
    <p><b>Clic izq.</b> dedo de maná · <b>G</b> bomba de maná · <b>1-4</b> objetos rápidos</p>
    <p><b>E</b> interactuar / recolectar / colocar · <b>C</b> crafteo y construcción</p>
    <p><b>I</b> inventario · <b>J</b> diario (misiones, reino, controles) · <b>M</b> mapa</p>
    <p><b>Rueda</b> zoom · <b>Esc</b> pausa / cerrar paneles · <b>0</b> silenciar</p>
   </div>
   <button id="bclosehelp" class="big">Volver</button></div>
  `;
  $('bnew').onclick=()=>this.g.startNew();
  $('bcont').onclick=()=>this.g.startContinue();
  $('bhelp').onclick=()=>{ $('help').classList.remove('hidden');this.g.audio.ui() };
  $('bclosehelp').onclick=()=>{ $('help').classList.add('hidden') };
  $('bcrown').onclick=()=>{ $('crown').classList.add('hidden');this.g.audio.ui() };
  $('notify').onclick=()=>this._advNotify();
  $('dlg').onclick=()=>this._advDlg();
  this.mm=$('minimap').getContext('2d');
  this.refreshTitle();
 }
 refreshTitle(){ if($('bcont')) $('bcont').classList.toggle('hidden',!this.g.saveSys.has()) }
 // ---------- HUD ----------
 hud(dt){
  const p=this.g.player,w=this.g.world;
  $('bhp').style.width=(100*p.hp/p.maxHp)+'%';
  $('s-hp').textContent=`${Math.ceil(p.hp)}/${p.maxHp}`;
  $('bmp').style.width=(100*p.mp/p.maxMp)+'%';
  $('s-mp').textContent=`${Math.floor(p.mp)}/${p.maxMp}`;
  $('bst').style.width=(100*p.st/p.maxSt)+'%';
  $('bxp').style.width=(100*p.xp/p.xpNext)+'%';
  $('plvl').textContent='Nv '+p.lvl;
  $('ptitle').textContent=p.title?p.title+' · ':'';
  $('sgold').textContent=p.gold;
  const h=Math.floor(w.time*24),m=Math.floor((w.time*24%1)*60);
  $('clock').textContent=`${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}${w.night>.5?' ☾':' ☀'}`;
  this._drawMinimap();
  // flotantes
  for(const f of this.floats){
   f.t+=dt;
   const v=f.pos.clone();v.y+=f.t*1.4;
   v.project(this.g.camera);
   const x=(v.x+1)/2*innerWidth,y=(1-v.y)/2*innerHeight;
   f.el.style.transform=`translate(-50%,-50%) translate(${x}px,${y}px)`;
   f.el.style.opacity=Math.max(0,1-f.t/1.1);
  }
  this.floats=this.floats.filter(f=>{if(f.t>1.1){f.el.remove();return false}return true});
 }
 _drawMinimap(){
  const c=this.mm,p=this.g.player.pos;
  const src=this.g.world.mini.image; // canvas 128px = WORLD
  const view=170; // metros visibles
  const px=view/WORLD*128;
  const sx=(p.x+HALF)/WORLD*128-px/2, sy=(p.z+HALF)/WORLD*128-px/2;
  c.save();
  c.beginPath();c.arc(75,75,74,0,7);c.clip();
  c.fillStyle='#0a1428';c.fillRect(0,0,150,150);
  c.imageSmoothingEnabled=false;
  c.drawImage(src,sx,sy,px,px,0,0,150,150);
  const toM=(x,z)=>[(x-(p.x-view/2))/view*150,(z-(p.z-view/2))/view*150];
  const dot=(x,z,col,r=3)=>{const [a,b]=toM(x,z);if(a<-5||a>155||b<-5||b>155)return;c.fillStyle=col;c.beginPath();c.arc(a,b,r,0,7);c.fill()};
  for(const e of this.g.enemies.list)if(e.pos.distanceTo(this.g.player.pos)<90)dot(e.pos.x,e.pos.z,e.kind==='boss'?'#b44cff':'#ff5a5a',e.kind==='boss'?5:2.6);
  for(const n of this.g.npcs.list)dot(n.pos.x,n.pos.z,'#ffd24a',2.6);
  for(const b of this.g.world.beacons)if(b.active)dot(b.g.position.x,b.g.position.z,'#66e8ff',4);
  dot(this.g.world.castlePos.x,this.g.world.castlePos.z,this.g.world.castle.visible?'#ffd76a':'#888',4);
  // jugador (flecha)
  c.translate(75,75);c.rotate(-this.g.player.yaw+Math.PI);
  c.fillStyle='#fff';c.beginPath();c.moveTo(0,-7);c.lineTo(5,6);c.lineTo(0,3);c.lineTo(-5,6);c.closePath();c.fill();
  c.restore();
 }
 questTracker(){
  const q=this.g.qsys.current,arr=this.g.qsys.arr;
  const el=$('tracker');
  if(!q||!arr){el.innerHTML='';return}
  let h=`<b>▍${esc(q.title)}</b>`;
  q.obj.forEach((o,i)=>{
   const done=arr[i]>=o.n;
   h+=`<p class="${done?'done':''}">${done?'✔':'◇'} ${esc(o.label)} <s>${arr[i]}/${o.n}</s></p>`;
  });
  if(q.hint&&!q.obj.every((o,i)=>arr[i]>=o.n))h+=`<em>💡 ${esc(q.hint)}</em>`;
  el.innerHTML=h;
 }
 hotbar(){
  const p=this.g.player,el=$('hotbar');
  el.innerHTML=p.hotbar.map((s,i)=>{
   const it=s.id?ITEMS[s.id]:null;
   const col=ITEM_COLORS[s.id]||0x555566;
   return `<div class="slot ${s.id&&p.inv[s.id]>0?'has':''}" data-i="${i}"><kbd>${i+1}</kbd><i style="background:#${col.toString(16).padStart(6,'0')}"></i><s>${s.id?(p.inv[s.id]||0):''}</s><em>${it?esc(it.name):''}</em></div>`;
  }).join('');
  el.querySelectorAll('.slot').forEach(sl=>sl.onclick=()=>this.g.useHotbar(+sl.dataset.i));
 }
 invalidateInv(){this._invDirty=true;this.hotbar();if(this.opened==='inv')this.openInv()}
 prompt(t){$('prompt').innerHTML=t?esc(t):''}
 toast(text,cls='sys'){
  const d=document.createElement('div');d.className='toast '+cls;d.textContent=text;
  $('toasts').appendChild(d);
  setTimeout(()=>{d.classList.add('out');setTimeout(()=>d.remove(),400)},3600);
 }
 floatText(pos,text,color='#fff'){
  const el=document.createElement('div');el.className='float';el.textContent=text;el.style.color=color;
  $('floats').appendChild(el);
  this.floats.push({pos,el,t:0});
 }
 hurtFlash(){
  const v=$('vignette');v.classList.add('on');
  setTimeout(()=>v.classList.remove('on'),220);
 }
 levelUp(lvl){
  const el=$('levelup');el.textContent=`¡NIVEL ${lvl}!`;
  el.classList.remove('hidden');el.classList.remove('pop');void el.offsetWidth;el.classList.add('pop');
  setTimeout(()=>el.classList.add('hidden'),1800);
 }
 bossBar(e){
  const el=$('bossbar');
  if(!e){el.classList.add('hidden');return}
  el.classList.remove('hidden');
  const up=()=>{ if(this._boss!==e){return} $('bhpboss').style.width=(100*e.hp/e.maxHp)+'%'; requestAnimationFrame(up) };
  this._boss=e;up();
 }
 waveBox(text){
  const el=$('wavebox');
  if(!text){el.innerHTML='';return}
  el.innerHTML=`<b>⚔ ${esc(text)}</b>`;
 }
 // ---------- notificaciones del sistema ----------
 systemNotify(title,text,cb){
  if(this._notify&&this._notify.cb)this._notify.cb();
  this._notify={text,cb,i:0,t:0};
  const el=$('notify');el.classList.remove('hidden');
  el.querySelector('h3').textContent=title;
  el.querySelector('p').textContent='';
  this._typeNotify();
 }
 _typeNotify(){
  const n=this._notify;if(!n)return;
  n.t+=1;
  if(n.t%2===0||n.i>=n.text.length){
   n.i=Math.min(n.text.length,n.i+2);
   $('notify').querySelector('p').textContent=n.text.slice(0,n.i);
  }
  if(n.i>=n.text.length&&!n.done){
   n.done=true;
   clearTimeout(this._nt);
   this._nt=setTimeout(()=>this._advNotify(),2600);
  }
 }
 _advNotify(){
  const n=this._notify;if(!n)return;
  this._notify=null;clearTimeout(this._nt);
  $('notify').classList.add('hidden');
  if(n.cb)n.cb();
 }
 // ---------- diálogos ----------
 dialogue(name,lines,cb){
  this._dlg={lines,cb,i:0,ch:0};
  $('dlg').classList.remove('hidden');
  $('dname').textContent=name;
  this._typeDlg();
 }
 _typeDlg(){
  const d=this._dlg;if(!d)return;
  const line=d.lines[d.i]||'';
  d.ch+=2;
  $('dtext').textContent=line.slice(0,d.ch);
  if(d.ch<line.length){this._dt=setTimeout(()=>this._typeDlg(),16);return}
 }
 _advDlg(){
  const d=this._dlg;if(!d)return;
  clearTimeout(this._dt);
  const line=d.lines[d.i]||'';
  if(d.ch<line.length){d.ch=line.length;$('dtext').textContent=line;return}
  d.i++;d.ch=0;
  if(d.i>=d.lines.length){
   this._dlg=null;$('dlg').classList.add('hidden');
   if(d.cb)d.cb();
  }else this._typeDlg();
 }
 // ---------- paneles ----------
 open(name){
  if(this.opened===name){this.close();return}
  this.close();
  this.opened=name;this.panelOpen=true;
  document.exitPointerLock&&document.exitPointerLock();
  $('panel').classList.remove('hidden');
  if(name==='inv')this.openInv();
  if(name==='craft')this.openCraft();
  if(name==='journal')this.openJournal();
  if(name==='map')this.openMap();
  if(name==='pause')this.openPause();
  this.g.audio.ui();
 }
 close(){
  if(!this.opened)return;
  this.opened=null;this.panelOpen=false;
  $('panel').classList.add('hidden');
  this.g.audio.ui();
 }
 _panel(html){$('panelinner').innerHTML=html;return $('panelinner')}
 openInv(){
  const p=this.g.player;
  const ids=Object.keys(p.inv).filter(k=>p.inv[k]>0);
  let h=`<h2>Inventario <button data-close>✕</button></h2><div class="grid">`;
  for(const id of ids){
   const it=ITEMS[id];if(!it)continue;
   const col=(ITEM_COLORS[id]||0x888899).toString(16).padStart(6,'0');
   h+=`<div class="cell" data-id="${id}"><i style="background:#${col}"></i><b>${esc(it.name)}</b><s>×${p.inv[id]}</s></div>`;
  }
  if(!ids.length)h+=`<p class="empty">Vacío. Recolecta con E: árboles, rocas, cristales, arena y bayas.</p>`;
  h+=`</div><div id="invdetail"><p>Pulsa sobre una poción para usarla.</p></div>`;
  const el=this._panel(h);
  el.querySelector('[data-close]').onclick=()=>this.close();
  el.querySelectorAll('.cell').forEach(c=>c.onclick=()=>{
   const id=c.dataset.id;
   if(id==='poc_vida'){p.heal(45);p.removeItem(id);this.toast('+45 vida','good');this.g.audio.pickup();this.openInv()}
   else if(id==='poc_mana'){p.mp=Math.min(p.maxMp,p.mp+40);p.removeItem(id);this.toast('+40 maná','good');this.g.audio.pickup();this.openInv()}
   else if(id==='bayas'&&p.inv[id]>0){p.heal(8);p.removeItem(id);this.g.audio.pickup();this.openInv()}
   else if(id==='carne'&&p.inv[id]>0){p.heal(20);p.removeItem(id);this.g.audio.pickup();this.openInv()}
  });
 }
 openCraft(){
  const p=this.g.player;
  let h=`<h2>Fabricación <button data-close>✕</button></h2><h3>Objetos</h3><div class="recipes">`;
  for(const r of RECIPES){
   const can=Object.entries(r.inp).every(([id,n])=>p.inv[id]>=n);
   const out=ITEMS[Object.keys(r.out)[0]];
   h+=`<div class="recipe ${can?'can':''}"><b>${esc(out.name)}</b><p>${esc(r.desc)}</p><s>${Object.entries(r.inp).map(([id,n])=>`<span class="${p.inv[id]>=n?'ok':'no'}">${esc(ITEMS[id].name)} ${p.inv[id]||0}/${n}</span>`).join(' ')}</s><button data-craft="${r.id}" ${can?'':'disabled'}>Fabricar</button></div>`;
  }
  h+=`</div><h3>Construir <em>(se coloca frente a ti; piedra y madera de tu inventario)</em></h3><div class="recipes">`;
  for(const id in STRUCTURES){
   const s=STRUCTURES[id];
   const can=Object.entries(s.cost).every(([k,n])=>p.inv[k]>=n);
   h+=`<div class="recipe ${can?'can':''}"><b>${esc(s.name)}</b><p>${esc(s.desc)}</p><s>${Object.entries(s.cost).map(([k,n])=>`<span class="${p.inv[k]>=n?'ok':'no'}">${esc(ITEMS[k].name)} ${p.inv[k]||0}/${n}</span>`).join(' ')}</s><button data-build="${id}" ${can?'':'disabled'}>Colocar</button></div>`;
  }
  h+=`</div>`;
  const el=this._panel(h);
  el.querySelector('[data-close]').onclick=()=>this.close();
  el.querySelectorAll('[data-craft]').forEach(b=>b.onclick=()=>this.g.craft(b.dataset.craft));
  el.querySelectorAll('[data-build]').forEach(b=>b.onclick=()=>{this.g.builder.enter(b.dataset.build);this.close()});
 }
 openJournal(){
  const q=this.g.qsys,k=q.kingdom;
  let h=`<h2>Diario <button data-close>✕</button></h2><div class="tabs"><button data-tab="m" class="on">Misiones</button><button data-tab="r">Reino</button><button data-tab="c">Controles</button></div><div id="jbody">`;
  h+=this._journalTab('m',q,k);
  h+=`</div>`;
  const el=this._panel(h);
  el.querySelector('[data-close]').onclick=()=>this.close();
  el.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{
   el.querySelectorAll('[data-tab]').forEach(x=>x.classList.remove('on'));b.classList.add('on');
   $('jbody').innerHTML=this._journalTab(b.dataset.tab,q,k);
  });
 }
 _journalTab(t,q,k){
  if(t==='r'){
   return `<p class="jline">👑 Título: <b>${esc(this.g.player.title||'Forastero')}</b></p>
   <p class="jline">🏰 Población: <b>${k.pob}</b> · Felicidad: <b>${k.fel}%</b> · Defensa: <b>${k.def}</b></p>
   <p class="jline">🏘 Casas del reino: <b>${k.houses}</b> · Aldea: nivel <b>${this.g.world.settleLevel}</b></p>
   <p class="jline">⚔ Misiones del rey completadas: <b>${q.endlessTier-1}</b></p>
   <p class="empty">El castillo se alza tras la coronación. Las misiones infinitas llegan del Anciano Miran.</p>`;
  }
  if(t==='c'){
   return `<p class="jline"><b>Movimiento:</b> WASD · Shift corre · Espacio salta · Q esquiva</p>
   <p class="jline"><b>Combate:</b> clic izq. dedo de maná · G bomba · 1-4 objetos rápidos</p>
   <p class="jline"><b>Interacción:</b> E recolectar/hablar/colocar · C fabricar y construir</p>
   <p class="jline"><b>Paneles:</b> I inventario · J diario · M mapa · Esc pausa · 0 silenciar</p>
   <p class="empty">Consejo: el filtro de arena (misión 2) es la prueba de que tu mundo moderno vale aquí. El generador de maná, la séptima.</p>`;
  }
  let h='';
  STORY.forEach((s,i)=>{
   const done=i<q.idx||(q.state==='done');
   const cur=i===q.idx&&q.state==='active';
   h+=`<div class="jquest ${done?'done':cur?'cur':''}"><b>${done?'✔':cur?'▸':'🔒'} ${esc(s.title)}</b>`;
   if(cur&&q.arr)h+=`<p>${q.obj.map((o,j)=>`${esc(o.label)} (${q.arr[j]}/${o.n})`).join(' · ')}</p>`;
   h+=`</div>`;
  });
  if(q.state==='done')h+=`<p class="jline">♾ Misiones del Rey: habla con el Anciano Miran (rango ${q.endlessTier}).</p>`;
  return h;
 }
 openMap(){
  const src=this.g.world.mini.image;
  let h=`<h2>Mapa de Liria <button data-close>✕</button></h2><div class="mapwrap"><canvas id="bigmap" width="512" height="512"></canvas></div>
  <p class="legend"><i style="background:#ffd24a"></i> Aldea/PNJ <i style="background:#66e8ff"></i> Misión <i style="background:#b44cff"></i> Portal <i style="background:#ff5a5a"></i> Hostiles</p>`;
  const el=this._panel(h);
  el.querySelector('[data-close]').onclick=()=>this.close();
  const c=$('bigmap').getContext('2d');
  const P=this.g.player.pos;
  c.imageSmoothingEnabled=false;
  c.drawImage(src,0,0,512,512);
  const toM=(x,z)=>[(x+HALF)/WORLD*512,(z+HALF)/WORLD*512];
  const mark=(x,z,col,r,label)=>{
   const [a,b]=toM(x,z);
   c.fillStyle=col;c.beginPath();c.arc(a,b,r,0,7);c.fill();
   if(label){c.font='bold 13px sans-serif';c.fillStyle='#fff';c.strokeStyle='#000';c.lineWidth=3;c.strokeText(label,a+7,b+4);c.fillText(label,a+7,b+4)}
  };
  mark(VILLAGE.x,VILLAGE.z,'#ffd24a',6,'Aldea de Liria');
  mark(PORTAL.x,PORTAL.y,'#b44cff',6,'Portal');
  mark(LAKE.x,LAKE.y,'#4ac8e8',5,'Lago Espejo');
  mark(0,-200,'#dfe8f0',5,'Cordillera');
  for(const b of this.g.world.beacons)if(b.active)mark(b.g.position.x,b.g.position.z,'#66e8ff',5);
  for(const e of this.g.enemies.list)mark(e.pos.x,e.pos.z,e.kind==='boss'?'#b44cff':'#ff5a5a',e.kind==='boss'?5:3);
  for(const n of this.g.npcs.list)mark(n.pos.x,n.pos.z,'#ffd24a',3);
  const [px,pz]=toM(P.x,P.z);
  c.save();c.translate(px,pz);c.rotate(-this.g.player.yaw+Math.PI);
  c.fillStyle='#fff';c.beginPath();c.moveTo(0,-9);c.lineTo(6,7);c.lineTo(0,4);c.lineTo(-6,7);c.closePath();c.fill();c.restore();
 }
 openPause(){
  const h=`<h2>Pausa <button data-close>✕</button></h2><div class="pausebtns">
   <button data-act="close" class="big">Continuar</button>
   <button data-act="save" class="big">Guardar partida</button>
   <button data-act="title" class="big">Volver al título</button>
   <button data-act="mute" class="big">${this.g.audio.muted?'🔇 Activar sonido':'🔊 Silenciar'}</button>
   <button data-act="wipe" class="big danger">Borrar partida guardada</button>
  </div><p class="empty">El mundo sigue girando… no, en verdad: está en pausa.</p>`;
  const el=this._panel(h);
  el.querySelector('[data-close]').onclick=()=>this.close();
  el.querySelectorAll('[data-act]').forEach(b=>b.onclick=()=>{
   const a=b.dataset.act;
   if(a==='close')this.close();
   if(a==='save'){this.g.save();this.toast('Partida guardada','good')}
   if(a==='mute'){this.g.audio.setMute(!this.g.audio.muted);this.openPause()}
   if(a==='wipe'){this.g.saveSys.wipe();this.toast('Partida borrada','sys');this.refreshTitle()}
   if(a==='title'){this.close();this.g.toTitle()}
  });
 }
 showDeath(show){$('death').classList.toggle('hidden',!show)}
 showCrown(){ $('crown').classList.remove('hidden');document.exitPointerLock&&document.exitPointerLock() }
 showTitle(show){$('title').classList.toggle('hidden',!show)}
 tick(dt){
  if(this._notify)this._typeNotify();
 }
}