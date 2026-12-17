// Núcleo del juego: bucle, input, cámara, interacción, oleadas, jefe, coronación y API de depuración.
import * as THREE from 'three';
import {World,heightAt,VILLAGE,PORTAL,LAKE,HALF} from './world.js';
import {Player,EnemyManager,NPCManager,Projectiles,Particles,Drops} from './entities.js';
import {QuestSystem,Builder,SaveSystem,RECIPES,STRUCTURES,ITEMS,STORY} from './systems.js';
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
  this.camera=new THREE.PerspectiveCamera(62,innerWidth/innerHeight,.1,1800);
  this.renderer=new THREE.WebGLRenderer({canvas:document.getElementById('c'),antialias:q!=='baja',powerPreference:'high-performance'});
  this.renderer.setPixelRatio(Math.min(devicePixelRatio,q==='alta'?2:q==='media'?1.5:1));
  this.renderer.setSize(innerWidth,innerHeight);
  this.renderer.shadowMap.enabled=q!=='baja';
  this.renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  this.audio=new AudioSys();
  this.saveSys=new SaveSystem(this);
  this.ui=new UI(this);
  this.world=new World(this.scene,q);
  this.particles=new Particles(this.scene);
  this.player=new Player(this);
  this.enemies=new EnemyManager(this);
  this.npcs=new NPCManager(this);
  this.projectiles=new Projectiles(this);
  this.drops=new Drops(this);
  this.builder=new Builder(this);
  this.qsys=new QuestSystem(this);
  this.input={f:0,b:0,l:0,r:0,jump:0,dash:0,attack:0,sprint:0};
  this.shakeT=0;this.locked=false;this._autosave=0;this._waveT=16;this._waveNum=0;
  this._interact=null;this._fwT=0;this._fpsT=0;this._fpsN=0;this._downgraded=false;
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
   if(!this.locked||this.state!=='play')return;
   // clampeo: evita giros teleportales con deltas anómalos (transiciones de pointer lock)
   const mx=Math.max(-80,Math.min(80,e.movementX)),my=Math.max(-80,Math.min(80,e.movementY));
   this.player.yaw-=mx*.0026;
   this.player.pitch=Math.max(.02,Math.min(1.25,this.player.pitch+my*.0022));
  });
  cv.addEventListener('mousedown',e=>{
   if(this.state!=='play'||this.ui.panelOpen)return;
   if(!this.locked)return;
   if(e.button===0)this.input.attack=1;
   if(e.button===2)this.input.dash=1;
  });
  addEventListener('mouseup',e=>{if(e.button===0)this.input.attack=0});
  cv.addEventListener('contextmenu',e=>e.preventDefault());
  addEventListener('wheel',e=>{
   if(this.state!=='play')return;
   this.player.camDist=Math.max(2.6,Math.min(10,this.player.camDist+Math.sign(e.deltaY)*.6));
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
  if(this.qsys.state==='active')this.ui.toast('Misión en curso: '+this.qsys.current.title,'quest');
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
  w.castle.visible=false;w.castleT=0;w.time=.3;w.setSettleLevel(1);
  w.portalOpen=true;w.portalDisc.material.opacity=.55;
  const p=this.player;
  p.pos.set(VILLAGE.x,heightAt(VILLAGE.x,VILLAGE.z+16),VILLAGE.z+16);
  p.vel.set(0,0,0);p.dead=false;p.hp=p.maxHp;p.mp=p.maxMp;p.st=p.maxSt;
  p.xp=0;p.lvl=1;p.gold=25;p.title='';p.inv={};p.yaw=Math.PI;p.pitch=.3;
  p.hotbar=[{id:'poc_vida',n:2},{id:'poc_mana',n:1},{id:'bomba',n:0},{id:'filtro',n:0}];
  p.rig.group.rotation.x=0;p.rig.deadT=-1;
  this.qsys=new QuestSystem(this);
  this.ui.waveBox(null);this.ui.bossBar(null);this.ui.showDeath(false);
 }
 respawnPlayer(){
  const p=this.player;
  p.pos.set(VILLAGE.x,heightAt(VILLAGE.x,VILLAGE.z+8),VILLAGE.z+8);
  p.vel.set(0,0,0);p.dead=false;p.hp=Math.round(p.maxHp*.6);p.mp=Math.round(p.maxMp*.5);
  p.rig.group.rotation.x=0;p.rig.deadT=-1;
  this.ui.showDeath(false);
  this.ui.toast('El sistema te ha devuelto a la aldea','sys');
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
  // apuntado asistido: enemigo más cercano dentro del cono de la cámara; si no, forward aplanado
  const p=this.player;
  const from=p.pos.clone().add(new THREE.Vector3(0,1.4,0));
  const camDir=new THREE.Vector3();this.camera.getWorldDirection(camDir);
  const flat=camDir.clone();flat.y=0;
  if(flat.lengthSq()<1e-6)flat.set(-Math.sin(p.yaw),0,-Math.cos(p.yaw));
  flat.normalize();
  let best=null,bd=36;
  for(const e of this.enemies.list){
   if(e.dead)continue;
   const to=e.pos.clone().sub(from);const dist=to.length();
   if(dist>bd)continue;
   to.y=0;
   if(to.lengthSq()<1e-6)continue;
   to.normalize();
   if(to.dot(flat)<0.5)continue; // cono de ~120°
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
  const p=this.player.pos;let best=null,bd=3.4;
  const w=this.world;
  const n=this.npcs.nearest(p,3.4);
  if(n)best={label:`E — Hablar con ${n.def.name}`,do:()=>this.talkNPC(n)};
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
  const at=n.pos.clone().add(new THREE.Vector3(0,2.2,0));
  if(id==='anciano'){
   if(q.state==='idle'||q.state==='done'){
    const m=q.offerEndless();
    if(m)this.ui.dialogue('Anciano Miran',[`«El tablero del rey vibra, ${this.player.title||'forastero'}…»`,`«Rango ${m.tier}. ${m.obj[0].label}. Que el sistema —y la suerte— te acompañen.»`]);
    return;
   }
   if(q.talkTo('anciano')){
    const cu=q.current;
    this.ui.dialogue('Anciano Miran',[
     cu&&cu.endless?`«Otra vez tú, ${this.player.title||'rey'}… el reino exige más.»`:'«El sistema te ha marcado, forastero. Confío en tu conocimiento extraño.»',
     cu&&cu.hint?`«${cu.hint}»`:''
    ].filter(Boolean));
    return;
   }
   this.ui.dialogue('Anciano Miran',[this.player.title?`«La aldea canta tu nombre, ${this.player.title}.»`:'«Bienvenido a Liria, forastero.»','«Cuando el tablero tiemble, vuelve a mí.»']);
   return;
  }
  if(id==='comerciante'){
   const loot={gel:6,pelo:9,carne:12,bayas:3,cristal:18};
   let total=0,sold=[];
   for(const k in loot){const n2=this.player.inv[k]||0;if(n2>0){total+=n2*loot[k];sold.push(`${n2}× ${ITEMS[k].name}`);this.player.removeItem(k,n2)}}
   if(total>0){
    this.player.gold+=total;
    this.ui.dialogue('Comerciante Sora',[`«Compro todo: ${sold.join(', ')}.»`,`«Ahí tienes: ${total} de oro. Un placer.»`]);
   }else this.ui.dialogue('Comerciante Sora',['«Tráeme gel, pelo, carne, bayas o cristales y te pago bien.»','«Las pociones siempre tienen precio… mira mi puesto.»']);
   return;
  }
  if(id==='curandera'){
   if(this.player.hp<this.player.maxHp&&this.player.gold>=15){
    this.player.gold-=15;this.player.hp=this.player.maxHp;this.player.mp=this.player.maxMp;
    this.ui.dialogue('Curandera Yuki',['«Te veo hecho un desastre… son 15 de oro.»','«Hecho. Que la magia fluya.»']);
   }else this.ui.dialogue('Curandera Yuki',['«Vuelve cuando tengas 15 de oro y te curo por completo.»','«Descansa junto a la fogata si caes.»']);
   return;
  }
  if(id==='vigia'){
   this.ui.dialogue('Vigia Dohan',[
    '«Los limos del este son débiles… los lobos del norte, no tanto.»',
    '«El portal del norte late. Cuando la misión lo pida, allí irá.»',
    '«Salta cuando veas la onda del jefe. El sistema lo advierte… yo lo confirmo.»'
   ]);
   return;
  }
  if(id==='constructor'){
   this.ui.dialogue('Constructor Han',['«¿Tú conocimiento? ¿De otro mundo?»','«Con C abres crafteo y construcción. Fabrica y coloca: acueductos, farolas, muros…»','«Cuando levantes el generador, esta aldea brillará de noche.»']);
   return;
  }
  const flavor={
   granjero:'«El acueducto cambió la cosecha. Sea lo que sea lo que hiciste… gracias.»',
   nia:'«¡Cuéntame historias de tu mundo! ¿Hay carros sin caballos?»',
   nia2:'«¿Verdad que el rey traerá luces eternas? ¡Quiero verlas!»',
  };
  this.ui.dialogue(n.def.name,[flavor[id]||'«Buen día, forastero.»']);
 }
 // ---------- cámara ----------
 updateCamera(dt){
  const p=this.player;
  const d=p.camDist,cp=Math.cos(p.pitch),sp=Math.sin(p.pitch);
  const cx=p.pos.x+Math.sin(p.yaw)*d*cp;
  const cz=p.pos.z+Math.cos(p.yaw)*d*cp;
  let cy=p.pos.y+1.55+d*sp;
  const gh=heightAt(cx,cz)+.7;
  if(cy<gh)cy=gh;
  this.camera.position.set(cx,cy,cz);
  if(this.shakeT>0){
   this.shakeT-=dt;
   const s=this.shakeT*.35;
   this.camera.position.x+=(Math.random()-.5)*s;
   this.camera.position.y+=(Math.random()-.5)*s;
  }
  this.camera.lookAt(p.pos.x,p.pos.y+1.35,p.pos.z);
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
  if(d<15&&this.world.portalOpen){
   this.enemies.spawnBoss();
   this.ui.toast('⚠ LA SOMBRA DEL ABISMO DESPIERTA','quest');
   this.shake(.6);
  }
 }
 coronate(){
  this.world.castle.visible=true;
  this.ui.showCrown();
  this.audio.coronation();
  this._fwT=9;
  this.npcs.setIcon('anciano',true);
  this.save();
 }
 save(){if(this.state==='play')this.saveSys.save()}
 // ---------- bucle ----------
 loop(){
  const dt=Math.min(.05,this.clock.getDelta());
  if(this.state==='play')this.update(dt);
  else{
   this.world.update(dt*.25,this.camera.position,this.player.pos);
   this.particles.update(dt);
  }
  this.renderer.render(this.scene,this.camera);
  this.ui.tick(dt);
  if(!window.__ready&&this.renderer.info.render.calls>0)window.__ready=true;
  // calidad automática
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
  this.projectiles.update(dt);
  this.drops.update(dt,p.pos);
  this.particles.update(dt);
  this.builder.update(p.pos,p.yaw);
  this.builder.updateAll(dt,this.world.night,this.world.lampsOn);
  this.audio.update(dt,this.world.night);
  this.audio.setWind(this.world.rain);
  this.updateCamera(dt);
  this.updateWaves(dt);
  this.updateBoss();
  // icono de misión del anciano
  this.npcs.setIcon('anciano',['active','idle','done'].includes(this.qsys.state)&&!this.ui._dlg);
  // prompt de interacción
  if(!frozen&&!this.builder.active){
   const t=this.findInteract();
   this._interact=t;
   this.ui.prompt(t?t.label:(this.builder.active?'E — Colocar':''));
  }else if(this.builder.active)this.ui.prompt('E / clic — Colocar · C — cancelar');
  else this.ui.prompt('');
  // fuegos de la coronación
  if(this._fwT>0){
   this._fwT-=dt;
   if(Math.random()<dt*6){
    const c=this.world.castlePos;
    this.particles.burst(c.clone().add(new THREE.Vector3((Math.random()-.5)*14,10+Math.random()*10,(Math.random()-.5)*10)),24,[0xffd24a,0x66e8ff,0xff6a8a,0x8aff8a][Math.floor(Math.random()*4)],6,1.1,4);
    this.audio.noise(.4,.12,1800);
   }
  }
  this.ui.hud(dt);
  this._autosave+=dt;
  if(this._autosave>30){this._autosave=0;this.save()}
 }
}

const game=new Game();
// API de depuración / pruebas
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
 snap(){const g=game;return {state:g.state,pos:[+g.player.pos.x.toFixed(1),+g.player.pos.y.toFixed(1),+g.player.pos.z.toFixed(1)],hp:Math.round(g.player.hp),mp:Math.round(g.player.mp),lvl:g.player.lvl,gold:g.player.gold,quest:g.qsys.current?g.qsys.current.title:null,qstate:g.qsys.state,idx:g.qsys.idx,enemies:g.enemies.list.length,night:+g.world.night.toFixed(2),errors:window.__errors.length}},
 errors:window.__errors,
});