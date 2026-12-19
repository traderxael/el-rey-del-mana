// Núcleo del juego: bucle, cámara orbital de título, input (+ montura V + planeador + arrastre clic der.),
// interacción (PNJ, santuarios, cofres, recursos), forja, viaje rápido, oleadas, jefe, coronación y API de depuración.
import * as THREE from 'three';
import {World,heightAt,VILLAGE,PORTAL,LAKE,SAKURA,RUINS,WINDMILL,WAYSTONES,HALF} from './world.js';
import {Player,EnemyManager,NPCManager,WildlifeManager,Projectiles,Particles,Drops} from './entities.js';
import {QuestSystem,Builder,SaveSystem,RECIPES,STRUCTURES,ITEMS,STORY,UPGRADES} from './systems.js';
import {UI} from './ui.js';
import {AudioSys} from './audio.js';

window.__errors=[];
window.addEventListener('error',e=>window.__errors.push(String(e.message||e.error)));

class Game{
 constructor(){
  const q=new URLSearchParams(location.search).get('q')||'alta';
  this.quality=q;
  this.state='title';
  this.scene=new THREE.Scene();
  this.camera=new THREE.PerspectiveCamera(60,innerWidth/innerHeight,.1,2200);
  this.renderer=new THREE.WebGLRenderer({canvas:document.getElementById('c'),antialias:q!=='baja',powerPreference:'high-performance'});
  this.renderer.setPixelRatio(Math.min(devicePixelRatio,q==='alta'?2:q==='media'?1.5:1));
  this.renderer.setSize(innerWidth,innerHeight);
  this.renderer.shadowMap.enabled=q!=='baja';
  this.renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  this.renderer.toneMapping=THREE.ACESFilmicToneMapping;
  this.renderer.toneMappingExposure=1.08;
  this.audio=new AudioSys();
  this.saveSys=new SaveSystem(this);
  this.ui=new UI(this);
  this.world=new World(this.scene,q);
  this.particles=new Particles(this.scene);
  this.player=new Player(this);
  this.enemies=new EnemyManager(this);
  this.npcs=new NPCManager(this);
  this.wildlife=new WildlifeManager(this);
  this.projectiles=new Projectiles(this);
  this.drops=new Drops(this);
  this.builder=new Builder(this);
  this.qsys=new QuestSystem(this);
  this.input={f:0,b:0,l:0,r:0,jump:0,dash:0,attack:0,sprint:0};
  this.shakeT=0;this.locked=false;this.rmbDown=false;this._autosave=0;this._waveT=16;this._waveNum=0;
  this._interact=null;this._fwT=0;this._fpsT=0;this._fpsN=0;this._downgraded=false;this._titleT=0;
  this.clock=new THREE.Clock();
  this._bind();
  addEventListener('resize',()=>{
   this.camera.aspect=innerWidth/innerHeight;this.camera.updateProjectionMatrix();
   this.renderer.setSize(innerWidth,innerHeight);
  });
  this.renderer.setAnimationLoop(()=>this.loop());
  window.__game=this;window.__ready=false;
 }
 // ---------- entrada ----------
 _bind(){
  const frozen=()=>this.ui.panelOpen||this.ui._dlg||this.ui._notify;
  addEventListener('keydown',e=>{
   if(e.repeat)return;
   const c=e.code;
   if(c==='Escape'){
    if(this.ui._dlg)this.ui._advDlg();
    else if(this.ui._notify)this.ui._advNotify();
    else if(this.ui.opened)this.ui.close();
    else if(this.state==='play')this.ui.open('pause');
    return;
   }
   if(this.state!=='play')return;
   if(c==='KeyE'){
    if(this.ui._dlg){this.ui._advDlg();return}
    if(this.ui._notify){this.ui._advNotify();return}
    if(!frozen())this.interact();
    return;
   }
   if(frozen())return;
   if(c==='KeyW'||c==='ArrowUp')this.input.f=1;
   if(c==='KeyS'||c==='ArrowDown')this.input.b=1;
   if(c==='KeyA'||c==='ArrowLeft')this.input.l=1;
   if(c==='KeyD'||c==='ArrowRight')this.input.r=1;
   if(c==='ShiftLeft'||c==='ShiftRight')this.input.sprint=1;
   if(c==='Space'){this.input.jump=1;e.preventDefault()}
   if(c==='KeyQ')this.input.dash=1;
   if(c==='KeyV')this.player.toggleMount();
   if(c==='KeyI')this.ui.open('inv');
   if(c==='KeyC'){if(this.builder.active)this.builder.exit();else this.ui.open('craft')}
   if(c==='KeyJ')this.ui.open('journal');
   if(c==='KeyM')this.ui.open('map');
   if(c==='KeyG')this.throwBomb();
   if(c==='Digit0'){this.audio.setMute(!this.audio.muted);this.ui.toast(this.audio.muted?'Silencio':'Sonido activado')}
   if(c==='Digit1')this.useHotbar(0);
   if(c==='Digit2')this.useHotbar(1);
   if(c==='Digit3')this.useHotbar(2);
   if(c==='Digit4')this.useHotbar(3);
  });
  addEventListener('keyup',e=>{
   const c=e.code;
   if(c==='KeyW'||c==='ArrowUp')this.input.f=0;
   if(c==='KeyS'||c==='ArrowDown')this.input.b=0;
   if(c==='KeyA'||c==='ArrowLeft')this.input.l=0;
   if(c==='KeyD'||c==='ArrowRight')this.input.r=0;
   if(c==='ShiftLeft'||c==='ShiftRight')this.input.sprint=0;
  });
  const cv=this.renderer.domElement;
  cv.addEventListener('click',()=>{
   this.audio.init();this.audio.resume();
   if(this.state==='play'&&!this.ui.panelOpen&&!this.locked)cv.requestPointerLock&&cv.requestPointerLock();
  });
  document.addEventListener('pointerlockchange',()=>{this.locked=document.pointerLockElement===cv});
  addEventListener('mousemove',e=>{
   if((!this.locked&&!this.rmbDown)||this.state!=='play'||this.ui.panelOpen)return;
   const mx=Math.max(-80,Math.min(80,e.movementX)),my=Math.max(-80,Math.min(80,e.movementY));
   this.player.yaw-=mx*.0026;
   this.player.pitch=Math.max(.03,Math.min(1.22,this.player.pitch+my*.0022));
  });
  cv.addEventListener('mousedown',e=>{
   if(this.state!=='play'||this.ui.panelOpen)return;
   if(e.button===2){this.rmbDown=true;return}
   if(e.button===0&&this.locked)this.input.attack=1;
  });
  addEventListener('mouseup',e=>{
   if(e.button===0)this.input.attack=0;
   if(e.button===2)this.rmbDown=false;
  });
  cv.addEventListener('contextmenu',e=>e.preventDefault());
  addEventListener('wheel',e=>{
   if(this.state!=='play')return;
   this.player.camDist=Math.max(2.8,Math.min(12.5,this.player.camDist+Math.sign(e.deltaY)*.65));
  },{passive:true});
 }
 // ---------- flujo ----------
 startNew(){
  this.audio.init();this.audio.resume();
  this.resetWorld();
  this.state='play';this.ui.showTitle(false);
  this.qsys=new QuestSystem(this);this.ui.questTracker();this.ui.hotbar();
  setTimeout(()=>this.qsys.start(),600);
 }
 startContinue(){
  this.audio.init();this.audio.resume();
  if(!this.saveSys.load()){this.startNew();return}
  this.state='play';this.ui.showTitle(false);
  this.ui.questTracker();this.ui.hotbar();
  this.ui.toast('Partida cargada. Bienvenido de vuelta'+(this.player.title?', '+this.player.title:''),'good');
  if(this.qsys.state==='active'&&this.qsys.current)this.ui.toast('Misión en curso: '+this.qsys.current.title,'quest');
  if(this.qsys.state==='done'||this.qsys.state==='idle')this.npcs.setIcon('anciano',true);
 }
 toTitle(){
  this.save();this.state='title';
  document.exitPointerLock&&document.exitPointerLock();
  this.ui.showTitle(true);this.ui.refreshTitle();
 }
 resetWorld(){
  this.builder.exit();
  for(const p of this.builder.placed)this.builder.group.remove(p.group);
  this.builder.placed=[];
  for(const e of this.enemies.list){this.scene.remove(e.rig.group);this.scene.remove(e.bar)}
  this.enemies.list=[];this.enemies.boss=null;this.enemies.wave=null;
  if(this.waveRing){this.scene.remove(this.waveRing.mesh);this.waveRing=null}
  const w=this.world;
  for(const t of w.trees){t.alive=true;w._setTree(t)}
  for(const t of w.rockPts){t.alive=true;w._setRock(t)}
  for(const t of w.crystalPts){t.alive=true;w._setCrystal(t)}
  for(const t of w.bushPts){t.alive=true;w._setBush(t)}
  for(const t of w.sandPts){t.alive=true;w._setSand(t)}
  w.waystones.forEach(ws=>ws.unlocked=!!ws.def.defaultOpen);
  w.chests.forEach(ch=>w.setChestOpened(ch.def.id,false));
  w.castle.visible=false;w.castleT=0;w.time=.34;w.setSettleLevel(1);
  w.portalOpen=true;w.portalDisc.material.opacity=.6;
  const p=this.player;
  p.pos.set(VILLAGE.x,heightAt(VILLAGE.x,VILLAGE.z+16),VILLAGE.z+16);
  p.vel.set(0,0,0);p.dead=false;p.riding=false;p.gliding=false;p.mountRig.group.visible=false;
  p.hp=p.maxHp=100;p.mp=p.maxMp=60;p.st=p.maxSt=100;
  p.xp=0;p.lvl=1;p.gold=25;p.title='';p.weaponLvl=0;p.armorLvl=0;p.inv={poc_vida:2,poc_mana:1};
  p.yaw=0;p.pitch=.25;p.applyGear();
  p.hotbar=[{id:'poc_vida',n:2},{id:'poc_mana',n:1},{id:'bomba',n:0},{id:'filtro',n:0}];
  p.rig.group.rotation.x=0;p.rig.deadT=-1;
  this.qsys=new QuestSystem(this);
  this.ui.waveBox(null);this.ui.bossBar(null);this.ui.showDeath(false);
 }
 respawnPlayer(){
  const p=this.player;
  p.pos.set(VILLAGE.x,heightAt(VILLAGE.x,VILLAGE.z+8),VILLAGE.z+8);
  p.vel.set(0,0,0);p.dead=false;p.hp=Math.round(p.maxHp*.65);p.mp=Math.round(p.maxMp*.55);
  p.rig.group.rotation.x=0;p.rig.deadT=-1;
  this.ui.showDeath(false);
  this.ui.toast('El sistema te ha devuelto a la aldea','sys');
 }
 fastTravel(ws){
  const p=this.player;
  p.pos.set(ws.x+3,heightAt(ws.x+3,ws.z+3),ws.z+3);
  p.vel.set(0,0,0);p.gliding=false;
  this.particles.burst(p.pos.clone().add(new THREE.Vector3(0,1.4,0)),30,0x66f0ff,6,.75,2);
  this.audio.waystone();
  this.ui.toast(`Viaje rápido: ${ws.name}`,'good');
 }
 buyUpgrade(id){
  const u=UPGRADES.find(x=>x.id===id);if(!u)return false;
  const p=this.player,cur=id==='weapon'?p.weaponLvl:p.armorLvl;
  if(cur>=u.max)return false;
  const goldCost=Math.round(u.goldBase*(1+cur*.65)),matCost=u.matBase+cur*2;
  if(p.gold<goldCost||(p.inv[u.mat]||0)<matCost)return false;
  p.gold-=goldCost;p.removeItem(u.mat,matCost);
  if(id==='weapon')p.weaponLvl++;
  else{p.armorLvl++;p.maxHp+=20;p.hp=p.maxHp}
  p.applyGear();
  this.audio.upgrade();
  this.particles.burst(p.pos.clone().add(new THREE.Vector3(0,1.5,0)),24,0xffd24a,5,.65,3);
  this.ui.toast(`${u.name} mejorado a +${cur+1}`,'good');
  this.save();
  return true;
 }
 onLevelUp(l){
  this.ui.levelUp(l);this.audio.levelup();
  this.particles.burst(this.player.pos.clone().add(new THREE.Vector3(0,1.4,0)),30,0xffd24a,5,.9,3);
  this.save();
 }
 onPlayerDeath(){this.ui.showDeath(true)}
 onKill(e){
  this.qsys.event('kill',e.kind);
  if(e.kind==='boss'){
   this.qsys.bossDown();
   this.ui.toast('La Sombra del Abismo se desvanece…','quest');
  }
 }
 onWaveCleared(n){
  this.ui.waveBox(null);
  this.ui.toast(`Oleada ${n} rechazada. La aldea resiste.`,'good');
  this.particles.burst(new THREE.Vector3(VILLAGE.x,heightAt(VILLAGE.x,VILLAGE.z)+3,VILLAGE.z),26,0xffd24a,6,1,3);
  this.audio.quest();
  this.qsys.waveDone(n);
 }
 collectDrop(d){
  if(d.kind==='gold'){
   this.player.gold+=d.n;
   this.ui.floatText(d.pos,`+${d.n} oro`,'#ffd24a');
  }else{
   this.player.addItem(d.item,d.n);
   this.ui.floatText(d.pos,`+${d.n} ${ITEMS[d.item]?ITEMS[d.item].name:d.item}`,'#9ff4ff');
   this.qsys.event('collect',d.item);
  }
  this.audio.pickup();
 }
 craft(id){
  const r=RECIPES.find(x=>x.id===id);if(!r)return;
  const p=this.player;
  for(const k in r.inp)if(!p.hasItem(k,r.inp[k]))return;
  for(const k in r.inp)p.removeItem(k,r.inp[k]);
  for(const k in r.out)p.addItem(k,r.out[k]);
  this.audio.pickup();
  this.ui.toast(`Fabricado: ${ITEMS[Object.keys(r.out)[0]].name}`,'good');
  this.qsys.event('craft',id);
  if(this.ui.opened==='craft')this.ui.openCraft();
 }
 useHotbar(i){
  const s=this.player.hotbar[i];if(!s||!s.id)return;
  const p=this.player;
  if((p.inv[s.id]||0)<=0){this.ui.toast('No te quedan: '+ITEMS[s.id].name,'sys');return}
  if(s.id==='poc_vida'){p.heal(45);p.removeItem(s.id);this.audio.pickup();this.ui.toast('+45 vida','good')}
  else if(s.id==='poc_mana'){p.mp=Math.min(p.maxMp,p.mp+40);p.removeItem(s.id);this.audio.pickup();this.ui.toast('+40 maná','good')}
  else if(s.id==='bomba')this.throwBomb();
  else this.ui.toast(ITEMS[s.id].name+': '+(ITEMS[s.id].desc||''),'sys');
  this.ui.hotbar();
 }
 throwBomb(){
  const p=this.player;
  if((p.inv.bomba||0)<=0){this.ui.toast('Sin bombas de maná (fabrica con cristal + carbón)','sys');return}
  p.removeItem('bomba');
  this.projectiles.fire(p.pos.clone().add(new THREE.Vector3(0,1.5,0)),this.aimDir(),20,true);
  this.audio.cast();
 }
 aimDir(){
  const p=this.player;
  const from=p.pos.clone().add(new THREE.Vector3(0,p.riding?2.1:1.4,0));
  const camDir=new THREE.Vector3();this.camera.getWorldDirection(camDir);
  const flat=camDir.clone();flat.y=0;
  if(flat.lengthSq()<1e-6)flat.set(-Math.sin(p.yaw),0,-Math.cos(p.yaw));
  flat.normalize();
  let best=null,bd=38;
  for(const e of this.enemies.list){
   if(e.dead)continue;
   const to=e.pos.clone().sub(from);const dist=to.length();
   if(dist>bd)continue;
   to.y=0;if(to.lengthSq()<1e-6)continue;to.normalize();
   if(to.dot(flat)<0.45)continue;
   bd=dist;best=e;
  }
  if(best){
   const c=best.pos.clone().add(new THREE.Vector3(0,best.radius,0));
   return c.sub(from).normalize();
  }
  return flat;
 }
 shake(a){this.shakeT=Math.max(this.shakeT,a)}
 // ---------- interacción ----------
 findInteract(){
  const p=this.player.pos;let best=null,bd=3.8;
  const w=this.world;
  const n=this.npcs.nearest(p,3.8);
  if(n)best={label:`E — Hablar con ${n.def.name}`,do:()=>this.talkNPC(n)};
  // santuarios de teletransporte
  for(const ws of w.waystones){
   if(ws.unlocked)continue;
   const d=Math.hypot(ws.x-p.x,ws.z-p.z);
   if(d<4.6&&d<bd+.8){
    bd=d;best={label:`E — Activar Santuario: ${ws.def.name}`,do:()=>{
     if(this.qsys.unlockWaystone(ws.def.id)){
      this.particles.burst(new THREE.Vector3(ws.x,ws.y+3,ws.z),36,0x66f0ff,6,.9,2);
      this.ui.showRegion(ws.def.name,'Santuario activado · Viaje rápido desbloqueado');
     }
    }};
   }
  }
  // cofres del tesoro
  for(const ch of w.chests){
   if(ch.opened)continue;
   const d=Math.hypot(ch.x-p.x,ch.z-p.z);
   if(d<3.4&&d<bd){
    bd=d;best={label:'E — Abrir cofre del tesoro',do:()=>{
     const got=this.qsys.openChest(ch.def.id);
     if(got){
      this.particles.burst(new THREE.Vector3(ch.x,ch.y+1.2,ch.z),30,0xffd24a,6,.8,4);
      const list=Object.entries(got.items||{}).map(([k,v])=>`${v}× ${ITEMS[k]?.name||k}`).join(', ');
      this.ui.toast(`Cofre abierto: +${got.gold} oro${list?' · '+list:''}`,'quest');
     }
    }};
   }
  }
  const cand=(arr,type,item,label,fn)=>{
   for(const o of arr){
    if(!o.alive)continue;
    const d=Math.hypot(o.x-p.x,o.z-p.z);
    if(d<bd&&Math.abs((o.h??heightAt(o.x,o.z))-p.y)<4){bd=d;best={label,do:()=>{fn(o);this.qsys.event('collect',item);this.player.addItem(item,type==='tree'?2:1);this.particles.burst(new THREE.Vector3(o.x,(o.h??0)+1.4,o.z),10,type==='crystal'?0x66e8ff:0xb09060,3,.5,6);this.audio.chop();this.ui.floatText(new THREE.Vector3(o.x,(o.h??0)+2,o.z),`+${type==='tree'?2:1} ${ITEMS[item].name}`,'#9ff4ff')}}}
   }
  };
  cand(w.trees,'tree','madera','E — Talar árbol (+2 madera)',o=>w.hideTree(o));
  cand(w.bushPts||[],'bush','bayas','E — Recoger bayas',o=>w.hideBush(o));
  cand(w.rockPts,'rock','piedra','E — Picar piedra (+1)',o=>w.hideRock(o));
  cand(w.crystalPts,'crystal','cristal','E — Extraer cristal de maná',o=>w.hideCrystal(o));
  cand(w.sandPts,'sand','arena','E — Recoger arena',o=>w.hideSand(o));
  return best;
 }
 interact(){
  if(this.builder.active){this.builder.place();return}
  const t=this.findInteract();
  if(t)t.do();
 }
 talkNPC(n){
  const id=n.def.id,q=this.qsys;
  if(id==='anciano'){
   if(q.state==='idle'||q.state==='done'){
    const m=q.offerEndless();
    if(m)this.ui.dialogue('Anciano Miran',[`«El tablero del rey vibra, ${this.player.title||'forastero'}…»`,`«Rango ${m.tier}. ${m.obj[0].label}. Que el sistema te acompañe.»`]);
    return;
   }
   if(q.talkTo('anciano')){
    const cu=q.current;
    this.ui.dialogue('Anciano Miran',[
     '«El sistema te ha marcado, forastero. Confío en tu conocimiento extraño.»',
     cu&&cu.hint?`«${cu.hint}»`:''
    ].filter(Boolean));
    return;
   }
   this.ui.dialogue('Anciano Miran',[this.player.title?`«La aldea canta tu nombre, ${this.player.title}.»`:'«Bienvenido a Liria, forastero.»','«Explora los santuarios del valle: con M puedes viajar rápido.»']);
   return;
  }
  if(id==='herrero'){
   this.ui.open('forge');return;
  }
  if(id==='arquitecta'){
   const st=q.side.sq_molino;
   if(st&&st.status==='available'){
    this.ui.dialogue('Arquitecta Lena',[
     '«¡Oh! ¿Eres el ingeniero del otro mundo? Diseñé estas aspas mirando tus planos.»',
     '«Si me traes 6 de madera puedo reforzar el eje. ¿Me echas una mano?»'
    ],()=>q.acceptSide('sq_molino'));
   }else{
    this.ui.dialogue('Arquitecta Lena',[st?.status==='done'?'«El molino gira como un reloj. ¡Tu conocimiento es oro puro!»':'«Con 6 de madera terminamos el eje del molino.»']);
   }
   return;
  }
  if(id==='erudita'){
   const st=q.side.sq_ruinas;
   if(st&&st.status==='available'){
    this.ui.dialogue('Erudita Sol',[
     '«Estas ruinas son más antiguas que el reino… y los Caballeros de hierro aún vigilan.»',
     '«Si derrotas a 3 de ellos, te recompenso con cristales puros y oro.»'
    ],()=>q.acceptSide('sq_ruinas'));
   }else{
    this.ui.dialogue('Erudita Sol',[st?.status==='done'?'«Gracias. Ahora puedo traducir las inscripciones del Portal Abisal.»':'«Los Caballeros rondan el anfiteatro de piedra.»']);
   }
   return;
  }
  if(id==='guardia_norte'){
   this.ui.dialogue('Guardia Mei',[
    '«Más allá del Puente Real están la Cordillera Nevada y el Círculo de Cristales.»',
    '«Si ves un Golem de Piedra… esquiva su golpe sísmico saltando.»'
   ]);
   return;
  }
  if(id==='comerciante'){
   const loot={gel:6,pelo:9,carne:12,bayas:3,cristal:18};
   let total=0,sold=[];
   for(const k in loot){const n2=this.player.inv[k]||0;if(n2>0){total+=n2*loot[k];sold.push(`${n2}× ${ITEMS[k].name}`);this.player.removeItem(k,n2)}}
   if(total>0){
    this.player.gold+=total;
    this.ui.dialogue('Comerciante Sora',[`«Compro todo: ${sold.join(', ')}.»`,`«Ahí tienes: ${total} de oro. ¡Un placer!»`]);
   }else this.ui.dialogue('Comerciante Sora',['«Tráeme gel, pelo, carne, bayas o cristales y te pago bien.»','«Usa tu oro en la fragua de Kael para mejorar el báculo.»']);
   return;
  }
  if(id==='curandera'){
   if(this.player.hp<this.player.maxHp&&this.player.gold>=15){
    this.player.gold-=15;this.player.hp=this.player.maxHp;this.player.mp=this.player.maxMp;
    this.ui.dialogue('Curandera Yuki',['«Déjame curarte… son 15 de oro.»','«Listo. Que el maná te proteja.»']);
   }else this.ui.dialogue('Curandera Yuki',['«Si caes herido y tienes 15 de oro, vuelvo a dejarte nuevo.»']);
   return;
  }
  if(id==='vigia'){
   this.ui.dialogue('Vigia Dohan',[
    '«Limos al este, Caballeros en las Ruinas al oeste y Golems en la Cordillera.»',
    '«Pulsa V para invocar al Corcel de Maná y Espacio en el aire para planear.»'
   ]);
   return;
  }
  if(id==='constructor'){
   this.ui.dialogue('Constructor Han',['«Con C abres crafteo y construcción. Acueductos, farolas, muros y tu generador.»']);
   return;
  }
  const flavor={
   granjero:'«Con el molino y el acueducto, las cosechas se han duplicado.»',
   nia:'«¡Dicen que el Árbol del Maná deja caer pétalos mágicos al este!»',
   nia2:'«¡Algún día quiero montar un Corcel de Maná como tú!»',
  };
  this.ui.dialogue(n.def.name,[flavor[id]||'«Buen día, forastero.»']);
 }
 // ---------- cámara ----------
 updateCamera(dt){
  const p=this.player;
  const d=p.camDist+(p.riding?1.6:0)+(p.gliding?1.2:0);
  const cp=Math.cos(p.pitch),sp=Math.sin(p.pitch);
  const cx=p.pos.x+Math.sin(p.yaw)*d*cp;
  const cz=p.pos.z+Math.cos(p.yaw)*d*cp;
  let cy=p.pos.y+(p.riding?2.1:1.65)+d*sp;
  const gh=heightAt(cx,cz)+.7;
  if(cy<gh)cy=gh;
  this.camera.position.set(cx,cy,cz);
  if(this.shakeT>0){
   this.shakeT-=dt;
   const s=this.shakeT*.35;
   this.camera.position.x+=(Math.random()-.5)*s;
   this.camera.position.y+=(Math.random()-.5)*s;
  }
  this.camera.lookAt(p.pos.x,p.pos.y+(p.riding?1.95:1.4),p.pos.z);
 }
 // ---------- oleadas y jefe ----------
 updateWaves(dt){
  const q=this.qsys.current,arr=this.qsys.arr;
  if(q&&arr&&!this.ui.panelOpen){
   const i=q.obj.findIndex(o=>o.type==='wave');
   if(i>=0&&arr[i]<q.obj[i].n&&!this.enemies.wave){
    this._waveT-=dt;
    if(this._waveT<=0){
     this._waveT=30;this._waveNum++;
     this.enemies.startWave(this._waveNum);
     this.qsys.waveStart(this._waveNum);
    }
   }
  }
  if(this.enemies.wave){
   const wv=this.enemies.wave;
   this.ui.waveBox(`Oleada ${wv.n} · hostiles restantes: ${wv.left}`);
  }
 }
 updateBoss(){
  const q=this.qsys.current;
  if(!q||this.qsys.state==='done'||this.enemies.boss)return;
  if(!q.obj.some(o=>o.type==='boss'))return;
  const d=Math.hypot(this.player.pos.x-PORTAL.x,this.player.pos.z-PORTAL.y);
  if(d<16&&this.world.portalOpen){
   this.enemies.spawnBoss();
   this.ui.toast('⚠ LA SOMBRA DEL ABISMO DESPIERTA','quest');
   this.shake(.6);
  }
 }
 coronate(){
  this.world.castle.visible=true;
  this.player.title='Rey de Liria';
  this.player.applyGear();
  this.ui.showCrown();
  this.audio.coronation();
  this._fwT=10;
  this.npcs.setIcon('anciano',true);
  this.save();
 }
 save(){if(this.state==='play')this.saveSys.save()}
 // ---------- bucle ----------
 loop(){
  const dt=Math.min(.05,this.clock.getDelta());
  if(this.state==='play')this.update(dt);
  else{
   // cámara escénica panorámica en la pantalla de título
   this._titleT+=dt;
   const a=this._titleT*.12+.35;
   const cx=Math.sin(a)*58,cz=55+Math.cos(a)*52;
   this.camera.position.set(cx,heightAt(cx,cz)+19,cz);
   this.camera.lookAt(18,8,20);
   this.player.rig.update(dt,{speed:0,grounded:true,t:this._titleT});
   this.world.update(dt*.25,this.camera.position,this.player.pos);
   this.wildlife.update(dt,this.player.pos);
   this.particles.update(dt);
  }
  this.renderer.render(this.scene,this.camera);
  this.ui.tick(dt);
  if(!window.__ready&&this.renderer.info.render.calls>0)window.__ready=true;
  this._fpsT+=dt;this._fpsN++;
  if(this._fpsT>4&&!this._downgraded&&this.state==='play'){
   const fps=this._fpsN/this._fpsT;this._fpsT=0;this._fpsN=0;this._downgraded=true;
   if(fps<26&&this.quality!=='baja'){
    this.renderer.setPixelRatio(1);
    this.renderer.shadowMap.enabled=false;
    this.world.sun.castShadow=false;
    window.__errors.push('auto-quality: downgraded (fps '+fps.toFixed(1)+')');
   }
  }
 }
 update(dt){
  const p=this.player,frozen=!!(this.ui.panelOpen||this.ui._dlg||this.ui._notify);
  const inp=frozen?{f:0,b:0,l:0,r:0,jump:0,dash:0,attack:0,sprint:0}:this.input;
  p.update(dt,inp);
  this.world.update(dt,this.camera.position,p.pos);
  this.enemies.update(dt,p.pos);
  this.npcs.update(dt,p.pos);
  this.wildlife.update(dt,p.pos);
  this.projectiles.update(dt);
  this.drops.update(dt,p.pos);
  this.particles.update(dt);
  this.builder.update(p.pos,p.yaw);
  this.builder.updateAll(dt,this.world.night,this.world.lampsOn);
  this.audio.update(dt,this.world.night);
  this.audio.setWind(this.world.rain+(p.gliding?.45:0));
  this.updateCamera(dt);
  this.updateWaves(dt);
  this.updateBoss();
  this.npcs.setIcon('anciano',['active','idle','done'].includes(this.qsys.state)&&!this.ui._dlg);
  this.npcs.setIcon('arquitecta',this.qsys.side.sq_molino?.status==='available');
  this.npcs.setIcon('erudita',this.qsys.side.sq_ruinas?.status==='available');
  this.npcs.setIcon('herrero',true);
  if(!frozen&&!this.builder.active){
   const t=this.findInteract();
   this._interact=t;
   this.ui.prompt(t?t.label:'');
  }else if(this.builder.active)this.ui.prompt('E / clic — Colocar · C — cancelar');
  else this.ui.prompt('');
  if(this._fwT>0){
   this._fwT-=dt;
   if(Math.random()<dt*6){
    const c=this.world.castlePos;
    this.particles.burst(c.clone().add(new THREE.Vector3((Math.random()-.5)*16,12+Math.random()*12,(Math.random()-.5)*12)),24,[0xffd24a,0x66e8ff,0xff6a8a,0x8aff8a][Math.floor(Math.random()*4)],6,1.1,4);
    this.audio.noise(.4,.12,1800);
   }
  }
  this.ui.hud(dt);
  this._autosave+=dt;
  if(this._autosave>30){this._autosave=0;this.save()}
 }
}

const game=new Game();
Object.assign(window.__game,{
 tp(x,z){const g=game;g.player.pos.set(x,heightAt(x,z),z);g.player.vel.set(0,0,0)},
 give(id,n=1){game.player.addItem(id,n)},
 xp(n){game.player.addXp(n)},
 gold(n){game.player.gold+=n},
 setTime(t){game.world.time=t},
 completeQuest(){const q=game.qsys,arr=game.qsys.arr;if(q&&arr){arr.fill(99);game.qsys._check()}},
 gotoQuest(i){const g=game,q=g.qsys;g.ui._notify&&g.ui._advNotify();q.state='active';q.endless=null;q._ep=null;q.idx=i;q.progress[i]=q.progress[i].map(()=>0);q._setBeacons();g.ui.questTracker()},
 killAll(){for(const e of [...game.enemies.list])game.enemies.damage(e,99999,null)},
 spawnBoss(){game.enemies.spawnBoss()},
 startWave(n=1){game.enemies.startWave(n)},
 snap(){const g=game;return {state:g.state,pos:[+g.player.pos.x.toFixed(1),+g.player.pos.y.toFixed(1),+g.player.pos.z.toFixed(1)],hp:Math.round(g.player.hp),mp:Math.round(g.player.mp),lvl:g.player.lvl,gold:g.player.gold,weaponLvl:g.player.weaponLvl,armorLvl:g.player.armorLvl,quest:g.qsys.current?g.qsys.current.title:null,qstate:g.qsys.state,idx:g.qsys.idx,waystones:g.qsys.unlockedWaystones.length,chests:g.qsys.openedChests.length,biomes:g.qsys.discoveredBiomes.length,enemies:g.enemies.list.length,npcs:g.npcs.list.length,night:+g.world.night.toFixed(2),errors:window.__errors.length}},
 errors:window.__errors,
});
