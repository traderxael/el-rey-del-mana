// Interfaz: HUD, minimapa con brújula, banner de regiones, mapa mundial con viaje rápido,
// forja (mejoras de equipo), inventario, crafteo, construcción, diario, diálogos y Sistema.
import {ITEMS,RECIPES,STRUCTURES,STORY,SIDE_QUESTS,UPGRADES} from './systems.js';
import {ITEM_COLORS} from './entities.js';
import {HALF,WORLD,LANDMARKS,BIOMES,WAYSTONES,CHEST_DEFS,biomeAt} from './world.js';

const $=id=>document.getElementById(id);
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));

export class UI{
 constructor(game){
  this.g=game;this.panelOpen=false;this.opened=null;
  this.floats=[];this._invDirty=true;this._dlg=null;this._notify=null;
  this._lastBiome='aldea';this._regionT=null;
  this._build();
 }
 _build(){
  const app=$('ui');
  app.innerHTML=`
  <div id="hud" class="hidden">
   <div id="stats">
    <div id="pname"><span id="ptitle"></span><span id="plvl">Nv 1</span></div>
    <div class="bar hp"><i id="bhp"></i><s id="s-hp"></s></div>
    <div class="bar mp"><i id="bmp"></i><s id="s-mp"></s></div>
    <div class="bar st"><i id="bst"></i></div>
    <div class="bar xp"><i id="bxp"></i></div>
   </div>
   <div id="meta">
    <div id="gold">◈ <b id="sgold">0</b></div>
    <div id="gearbadge">ATQ +0 · DEF +0</div>
   </div>
   <div id="mapwrap">
    <canvas id="minimap" width="162" height="162" title="Abrir Mapa (M)"></canvas>
    <div id="mapring"><span class="cN">N</span><span class="cS">S</span><span class="cE">E</span><span class="cO">O</span></div>
    <div id="clock"></div>
   </div>
   <div id="biometag">Aldea de Liria</div>
   <div id="tracker"></div>
   <div id="quickkeys"><b>V</b> Montura · <b>Espacio</b> Planear · <b>M</b> Mapa / Viaje rápido<br><b>C</b> Construir · <b>I</b> Inventario · <b>J</b> Diario · <b>Q</b> Esquiva</div>
   <div id="hotbar"></div>
   <div id="reticle" class="hidden"></div>
   <div id="prompt"></div>
   <div id="wavebox"></div>
  </div>
  <div id="region"><h4 id="rtitle"></h4><div class="rline"></div><p id="rsub"></p></div>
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
   Explora seis biomas, activa santuarios, aplica tu ingeniería moderna<br>
   y convierte el valle de Liria en tu reino.</p>
   <div id="tbtns">
    <button id="bnew" class="big primary">Nueva partida</button>
    <button id="bcont" class="big hidden">Continuar</button>
    <button id="bhelp" class="big">Controles</button>
   </div>
   <p id="tfoot">WASD mover · Ratón cámara · Clic atacar · Q esquiva · V montura · Espacio planear · E interactuar · M mapa · C construir</p>
  </div>
  <div id="death" class="screen hidden"><h1>Has caído</h1><p>El sistema te devuelve a la aldea…</p></div>
  <div id="crown" class="screen hidden"><h1>REY DE LIRIA</h1>
   <p>De ingeniero a soberano. Las misiones del rey no tienen fin.</p>
   <button id="bcrown" class="big primary">Seguir reinando</button></div>
  <div id="help" class="screen hidden"><h1>Controles</h1>
   <div class="keys">
    <p><b>WASD / flechas</b> moverse · <b>Ratón</b> cámara (clic para capturar o mantén clic der. para girar)</p>
    <p><b>Shift</b> correr · <b>Espacio</b> saltar / <b>en el aire: planeador</b> · <b>V</b> Corcel de Maná</p>
    <p><b>Q</b> esquiva mágica (8 maná) · <b>Clic izq.</b> pulso de maná · <b>G</b> bomba · <b>1-4</b> rápidos</p>
    <p><b>E</b> interactuar / recolectar / cofres / santuarios / colocar · <b>C</b> fabricar y construir</p>
    <p><b>I</b> inventario · <b>J</b> diario (misiones, reino, exploración) · <b>M</b> mapa y <b>viaje rápido</b></p>
    <p><b>Rueda</b> zoom · <b>Esc</b> pausa / cerrar paneles · <b>0</b> silenciar</p>
   </div>
   <button id="bclosehelp" class="big primary">Volver</button></div>
  `;
  $('bnew').onclick=()=>this.g.startNew();
  $('bcont').onclick=()=>this.g.startContinue();
  $('bhelp').onclick=()=>{ $('help').classList.remove('hidden');this.g.audio.ui() };
  $('bclosehelp').onclick=()=>{ $('help').classList.add('hidden') };
  $('bcrown').onclick=()=>{ $('crown').classList.add('hidden');this.g.audio.ui() };
  $('notify').onclick=()=>this._advNotify();
  $('dlg').onclick=()=>this._advDlg();
  $('minimap').onclick=()=>this.g.state==='play'&&this.open('map');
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
  $('ptitle').textContent=p.title?p.title+' · ':'Han Jiho · ';
  $('sgold').textContent=p.gold;
  $('gearbadge').textContent=`ATQ +${p.weaponLvl||0} · DEF +${p.armorLvl||0}`;
  $('reticle').classList.toggle('hidden',!this.g.locked||this.panelOpen||this.g.state!=='play');
  const h=Math.floor(w.time*24),m=Math.floor((w.time*24%1)*60);
  $('clock').textContent=`${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}${w.night>.5?' ☾':' ☀'}`;
  // detectar región/bioma actual
  const bio=biomeAt(p.pos.x,p.pos.z);
  const bDef=BIOMES.find(b=>b.id===bio);
  if(bDef){
   $('biometag').textContent=bDef.name;
   if(bio!==this._lastBiome){
    this._lastBiome=bio;
    const isNew=this.g.qsys.discoverBiome(bio);
    this.showRegion(bDef.name,isNew?`Nueva región descubierta · +35 XP`:bDef.sub);
   }
  }
  this._drawMinimap();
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
 showRegion(title,sub){
  const el=$('region');
  $('rtitle').textContent=title;$('rsub').textContent=sub;
  el.classList.add('show');
  clearTimeout(this._regionT);
  this._regionT=setTimeout(()=>el.classList.remove('show'),3200);
 }
 _drawMinimap(){
  const c=this.mm,p=this.g.player.pos,S=162,R=S/2;
  const src=this.g.world.mini.image; // 256px = WORLD
  const view=210;
  const px=view/WORLD*src.width;
  const sx=(p.x+HALF)/WORLD*src.width-px/2,sy=(p.z+HALF)/WORLD*src.height-px/2;
  c.save();
  c.beginPath();c.arc(R,R,R-2,0,7);c.clip();
  c.fillStyle='#0a1428';c.fillRect(0,0,S,S);
  c.imageSmoothingEnabled=true;
  c.drawImage(src,sx,sy,px,px,0,0,S,S);
  const toM=(x,z)=>[(x-(p.x-view/2))/view*S,(z-(p.z-view/2))/view*S];
  const dot=(x,z,col,r=3)=>{const [a,b]=toM(x,z);if(a<-6||a>S+6||b<-6||b>S+6)return;c.fillStyle=col;c.beginPath();c.arc(a,b,r,0,7);c.fill()};
  // cofres sin abrir
  for(const ch of CHEST_DEFS)if(!this.g.qsys.openedChests.includes(ch.id))dot(ch.x,ch.z,'#ffe066',2.4);
  // santuarios (rombos)
  for(const w of WAYSTONES){
   const [a,b]=toM(w.x,w.z);if(a<-8||a>S+8||b<-8||b>S+8)continue;
   const on=this.g.qsys.unlockedWaystones.includes(w.id);
   c.save();c.translate(a,b);c.rotate(Math.PI/4);
   c.fillStyle=on?'#66f0ff':'#6a7c96';c.fillRect(-3.4,-3.4,6.8,6.8);c.restore();
  }
  for(const e of this.g.enemies.list)if(e.pos.distanceTo(this.g.player.pos)<100)dot(e.pos.x,e.pos.z,e.kind==='boss'?'#c464ff':e.kind==='golem'?'#4ac8f0':'#ff5a5a',e.kind==='boss'||e.kind==='golem'?4.2:2.4);
  for(const n of this.g.npcs.list)dot(n.pos.x,n.pos.z,'#ffd24a',2.4);
  for(const b of this.g.world.beacons)if(b.active)dot(b.g.position.x,b.g.position.z,'#66f0ff',4.2);
  dot(this.g.world.castlePos.x,this.g.world.castlePos.z,this.g.world.castle.visible?'#ffd76a':'#999',3.8);
  // flecha jugador
  c.translate(R,R);c.rotate(-this.g.player.yaw+Math.PI);
  c.fillStyle='#fff';c.strokeStyle='#0a1428';c.lineWidth=1.5;
  c.beginPath();c.moveTo(0,-7.5);c.lineTo(5.5,6.5);c.lineTo(0,3.2);c.lineTo(-5.5,6.5);c.closePath();c.fill();c.stroke();
  c.restore();
 }
 questTracker(){
  const q=this.g.qsys.current,arr=this.g.qsys.arr;
  const el=$('tracker');
  let h='';
  if(q&&arr){
   h+=`<b>▍${esc(q.title)}</b>`;
   q.obj.forEach((o,i)=>{
    const done=arr[i]>=o.n;
    h+=`<p class="${done?'done':''}">${done?'✔':'◇'} ${esc(o.label)} <s>${arr[i]}/${o.n}</s></p>`;
   });
   if(q.hint&&!q.obj.every((o,i)=>arr[i]>=o.n))h+=`<em>💡 ${esc(q.hint)}</em>`;
  }
  const activeSide=SIDE_QUESTS.filter(sq=>this.g.qsys.side[sq.id]?.status==='active');
  activeSide.forEach(sq=>{
   const st=this.g.qsys.side[sq.id];
   h+=`<div class="sqline">◈ ${esc(sq.title)} <span style="float:right">${st.prog}/${sq.n}</span></div>`;
  });
  el.innerHTML=h;
 }
 hotbar(){
  const p=this.g.player,el=$('hotbar');
  const short={poc_vida:'Vida',poc_mana:'Maná',bomba:'Bomba',filtro:'Filtro'};
  el.innerHTML=p.hotbar.map((s,i)=>{
   const it=s.id?ITEMS[s.id]:null;
   const col=ITEM_COLORS[s.id]||0x555566;
   const lbl=short[s.id]||(it?it.name:'');
   return `<div class="slot ${s.id&&p.inv[s.id]>0?'has':''}" data-i="${i}"><kbd>${i+1}</kbd><i style="background:#${col.toString(16).padStart(6,'0')}"></i><s>${s.id?(p.inv[s.id]||0):''}</s><em>${esc(lbl)}</em></div>`;
  }).join('');
  el.querySelectorAll('.slot').forEach(sl=>sl.onclick=()=>this.g.useHotbar(+sl.dataset.i));
 }
 invalidateInv(){this._invDirty=true;this.hotbar();if(this.opened==='inv')this.openInv()}
 prompt(t){$('prompt').textContent=t||''}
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
  if(!e){el.classList.add('hidden');this._boss=null;return}
  el.classList.remove('hidden');
  const up=()=>{ if(this._boss!==e||e.dead){el.classList.add('hidden');return} $('bhpboss').style.width=(100*e.hp/e.maxHp)+'%'; requestAnimationFrame(up) };
  this._boss=e;up();
 }
 waveBox(text){
  const el=$('wavebox');
  el.innerHTML=text?`<b>⚔ ${esc(text)}</b>`:'';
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
   n.done=true;clearTimeout(this._nt);
   this._nt=setTimeout(()=>this._advNotify(),2800);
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
  if(name==='forge')this.openForge();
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
  if(!ids.length)h+=`<p class="empty">Vacío. Recolecta con E: árboles, rocas, cristales, arena, cofres y bayas.</p>`;
  h+=`</div><div id="invdetail"><p>Pulsa sobre una poción, bayas o carne para usarla.</p></div>`;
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
  let h=`<h2>Fabricación y Construcción <button data-close>✕</button></h2><h3>Objetos</h3><div class="recipes">`;
  for(const r of RECIPES){
   const can=Object.entries(r.inp).every(([id,n])=>p.inv[id]>=n);
   const out=ITEMS[Object.keys(r.out)[0]];
   h+=`<div class="recipe ${can?'can':''}"><b>${esc(out.name)}</b><p>${esc(r.desc)}</p><s>${Object.entries(r.inp).map(([id,n])=>`<span class="${p.inv[id]>=n?'ok':'no'}">${esc(ITEMS[id].name)} ${p.inv[id]||0}/${n}</span>`).join(' ')}</s><button data-craft="${r.id}" ${can?'':'disabled'}>Fabricar</button></div>`;
  }
  h+=`</div><h3>Construir <em>(se coloca frente a ti)</em></h3><div class="recipes">`;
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
 openForge(){
  const p=this.g.player;
  let h=`<h2>Forja de Kael <button data-close>✕</button></h2><p class="empty">Oro disponible: <b style="color:#ffd24a">${p.gold}</b> · Ataque actual: <b>${Math.round(p.atkDmg)}</b> · Vida máx: <b>${p.maxHp}</b></p><div class="recipes">`;
  for(const u of UPGRADES){
   const cur=u.id==='weapon'?p.weaponLvl:p.armorLvl;
   const max=cur>=u.max;
   const goldCost=Math.round(u.goldBase*(1+cur*.65));
   const matCost=u.matBase+cur*2;
   const can=!max&&p.gold>=goldCost&&(p.inv[u.mat]||0)>=matCost;
   h+=`<div class="recipe ${can?'can':''}"><b>${esc(u.name)} (Nv ${cur}/${u.max})</b><p>${esc(u.desc)}</p>${max?'<s class="ok">Nivel máximo</s>':`<s><span class="${p.gold>=goldCost?'ok':'no'}">Oro ${p.gold}/${goldCost}</span> <span class="${(p.inv[u.mat]||0)>=matCost?'ok':'no'}">${ITEMS[u.mat].name} ${p.inv[u.mat]||0}/${matCost}</span></s><button data-upg="${u.id}" ${can?'':'disabled'}>Forjar mejora</button>`}</div>`;
  }
  const sq=this.g.qsys.side.sq_golem;
  if(sq&&sq.status==='available'){
   h+=`<h3>Encargo del herrero</h3><div class="recipe can"><b>Corazón de Granito</b><p>Derrota un Golem de Piedra en el Círculo de Cristales (norte).</p><button data-sq="sq_golem">Aceptar encargo</button></div>`;
  }
  h+=`</div>`;
  const el=this._panel(h);
  el.querySelector('[data-close]').onclick=()=>this.close();
  el.querySelectorAll('[data-upg]').forEach(b=>b.onclick=()=>{this.g.buyUpgrade(b.dataset.upg);this.openForge()});
  const sqBtn=el.querySelector('[data-sq]');
  if(sqBtn)sqBtn.onclick=()=>{this.g.qsys.acceptSide('sq_golem');this.openForge()};
 }
 openJournal(){
  const q=this.g.qsys,k=q.kingdom;
  let h=`<h2>Diario <button data-close>✕</button></h2><div class="tabs"><button data-tab="m" class="on">Misiones</button><button data-tab="s">Secundarias</button><button data-tab="r">Reino y Exploración</button><button data-tab="c">Controles</button></div><div id="jbody">`;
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
   <p class="jline">🏰 Población: <b>${k.pob}</b> · Felicidad: <b>${k.fel}%</b> · Defensa: <b>${k.def}</b> · Casas: <b>${k.houses}</b></p>
   <p class="jline">🗺 Regiones descubiertas: <b>${q.discoveredBiomes.length}/${BIOMES.length}</b></p>
   <p class="jline">💠 Santuarios activados: <b>${q.unlockedWaystones.length}/${WAYSTONES.length}</b></p>
   <p class="jline">🎁 Cofres abiertos: <b>${q.openedChests.length}/${CHEST_DEFS.length}</b></p>
   <p class="jline">⚔ Equipo: Báculo <b>+${this.g.player.weaponLvl||0}</b> · Armadura <b>+${this.g.player.armorLvl||0}</b></p>
   <p class="jline">♾ Misiones del rey completadas: <b>${q.endlessTier-1}</b></p>`;
  }
  if(t==='s'){
   return SIDE_QUESTS.map(sq=>{
    const st=q.side[sq.id]||{status:'available',prog:0};
    const cls=st.status==='done'?'done':st.status==='active'?'cur':'';
    const ic=st.status==='done'?'✔':st.status==='active'?'▸':'◇';
    return `<div class="jquest ${cls}"><b>${ic} ${esc(sq.title)}</b><p>${esc(sq.desc)} — (${st.prog}/${sq.n}) · +${sq.reward.gold} oro</p></div>`;
   }).join('');
  }
  if(t==='c'){
   return `<p class="jline"><b>Movimiento:</b> WASD · Shift corre · Espacio salta / en el aire: planeador · <b>V</b> Corcel de Maná</p>
   <p class="jline"><b>Combate:</b> clic izq. pulso de maná · Q esquiva · G bomba · 1-4 objetos rápidos</p>
   <p class="jline"><b>Exploración:</b> E interactuar/cofres/santuarios · <b>M</b> mapa y viaje rápido clicando santuarios</p>
   <p class="jline"><b>Construcción:</b> C fabricar y colocar · I inventario · J diario · Esc pausa · 0 silenciar</p>`;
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
  const un=this.g.qsys.unlockedWaystones;
  let h=`<h2>Mapa de Liria <button data-close>✕</button></h2>
  <p class="empty" style="margin-top:-6px;margin-bottom:8px;text-align:center">Haz clic en cualquier <b style="color:#66f0ff">santuario activado (◆)</b> para viajar rápido · ${un.length}/${WAYSTONES.length} desbloqueados</p>
  <div class="mapwrap"><canvas id="bigmap" width="540" height="540"></canvas></div>
  <p class="legend"><i style="background:#66f0ff"></i> Santuario (clic: viajar) <i style="background:#ffe066"></i> Cofre <i style="background:#ffd24a"></i> PNJ <i style="background:#ff5a5a"></i> Hostiles <i style="background:#c464ff"></i> Portal</p>`;
  const el=this._panel(h);
  el.querySelector('[data-close]').onclick=()=>this.close();
  const canvas=$('bigmap'),c=canvas.getContext('2d'),S=540;
  const toM=(x,z)=>[(x+HALF)/WORLD*S,(z+HALF)/WORLD*S];
  c.imageSmoothingEnabled=true;
  c.drawImage(src,0,0,S,S);
  const label=(x,z,text,col,dx=0,dy=-12)=>{
   const [a,b]=toM(x,z);
   c.font='bold 10.5px "Segoe UI",sans-serif';c.textAlign='center';
   c.lineWidth=3.5;c.strokeStyle='rgba(8,14,30,.92)';c.strokeText(text,a+dx,b+dy);
   c.fillStyle=col;c.fillText(text,a+dx,b+dy);
  };
  // cofres
  for(const ch of CHEST_DEFS){
   if(this.g.qsys.openedChests.includes(ch.id))continue;
   const [a,b]=toM(ch.x,ch.z);
   c.fillStyle='#ffe066';c.fillRect(a-3.5,b-3.5,7,7);
  }
  // enemigos
  for(const e of this.g.enemies.list){
   const [a,b]=toM(e.pos.x,e.pos.z);
   c.fillStyle=e.kind==='boss'?'#c464ff':e.kind==='golem'?'#4ac8f0':'#ff5a5a';
   c.beginPath();c.arc(a,b,e.kind==='boss'?5.5:3,0,7);c.fill();
  }
  // PNJ
  for(const n of this.g.npcs.list){
   const [a,b]=toM(n.pos.x,n.pos.z);
   c.fillStyle='#ffd24a';c.beginPath();c.arc(a,b,2.8,0,7);c.fill();
  }
  // landmarks (desplazamientos x/y para evitar cualquier solapamiento)
  const offsets={
   'Aldea de Liria':[-18,-18],
   'Molino del Valle':[22,22],
   'Árbol del Maná':[0,-16],
   'Lago Espejo':[0,18],
   'Puente Real':[-6,16],
   'Círculo de Cristales':[-26,18],
   'Portal Abisal':[12,-14],
   'Ruinas del Sol':[0,-14],
  };
  for(const l of LANDMARKS){const [dx,dy]=offsets[l.name]||[0,-12];label(l.x,l.z,l.name,l.col,dx,dy)}
  // santuarios (rombos clicables)
  for(const w of WAYSTONES){
   const [a,b]=toM(w.x,w.z),open=un.includes(w.id);
   c.save();c.translate(a,b);c.rotate(Math.PI/4);
   c.fillStyle=open?'#66f0ff':'#5a687e';
   c.strokeStyle='#0a1428';c.lineWidth=2;
   c.fillRect(-6,-6,12,12);c.strokeRect(-6,-6,12,12);c.restore();
  }
  // jugador
  const P=this.g.player.pos,[px,pz]=toM(P.x,P.z);
  c.save();c.translate(px,pz);c.rotate(-this.g.player.yaw+Math.PI);
  c.fillStyle='#fff';c.strokeStyle='#0a1428';c.lineWidth=2;
  c.beginPath();c.moveTo(0,-10);c.lineTo(7,7);c.lineTo(0,4);c.lineTo(-7,7);c.closePath();c.fill();c.stroke();c.restore();

  canvas.onclick=ev=>{
   const rect=canvas.getBoundingClientRect();
   const mx=(ev.clientX-rect.left)/rect.width*S,my=(ev.clientY-rect.top)/rect.height*S;
   let hit=null,bd=18;
   for(const w of WAYSTONES){
    const [a,b]=toM(w.x,w.z);const d=Math.hypot(mx-a,my-b);
    if(d<bd){bd=d;hit=w}
   }
   if(!hit)return;
   if(!un.includes(hit.id)){
    this.toast(`Santuario bloqueado: ve a ${hit.name} y actívalo con E`,'sys');return;
   }
   this.close();
   this.g.fastTravel(hit);
  };
 }
 openPause(){
  const h=`<h2>Pausa <button data-close>✕</button></h2><div class="pausebtns">
   <button data-act="close" class="big primary">Continuar</button>
   <button data-act="save" class="big">Guardar partida</button>
   <button data-act="title" class="big">Volver al título</button>
   <button data-act="mute" class="big">${this.g.audio.muted?'🔇 Activar sonido':'🔊 Silenciar'}</button>
   <button data-act="wipe" class="big danger">Borrar partida guardada</button>
  </div>`;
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
 showTitle(show){
  $('title').classList.toggle('hidden',!show);
  $('hud').classList.toggle('hidden',show);
 }
 tick(dt){if(this._notify)this._typeNotify()}
}
