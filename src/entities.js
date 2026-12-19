// Entidades: jugador (montura + planeador + equipo), enemigos por bioma (limos, lobos, caballeros, golem, jefe),
// 12 PNJ estilizados, fauna salvaje (ciervos + aves), proyectiles, partículas y botín.
import * as THREE from 'three';
import {buildHumanoid,buildSlime,buildWolf,buildGolem,buildRuinsKnight,buildBoss,buildMount,buildDeer,buildBird,nameTag,questIcon} from './character.js';
import {heightAt,slopeAt,inWater,WATER_Y,VILLAGE,WINDMILL,SAKURA,RUINS,PORTAL,CRYSTAL_GROVE,LAKE,HALF} from './world.js';
import {clamp,lerp,mulberry32} from './noise.js';
import {getSparkTex} from './style.js';

const V3=THREE.Vector3;

export class Particles{
 constructor(scene,max=1000){
  this.max=max;this.cur=0;
  this.pos=new Float32Array(max*3);this.col=new Float32Array(max*3);
  this.vel=new Float32Array(max*3);this.life=new Float32Array(max);this.maxLife=new Float32Array(max);
  this.grav=new Float32Array(max);this.base=new Float32Array(max*3);
  this.pos.fill(-9999);
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.BufferAttribute(this.pos,3));
  g.setAttribute('color',new THREE.BufferAttribute(this.col,3));
  this.points=new THREE.Points(g,new THREE.PointsMaterial({map:getSparkTex(),size:.46,vertexColors:true,transparent:true,opacity:.95,depthWrite:false,blending:THREE.AdditiveBlending}));
  this.points.frustumCulled=false;scene.add(this.points);this.geo=g;
 }
 burst(p,n,color,speed=4,life=.7,grav=9){
  const c=new THREE.Color(color);
  for(let k=0;k<n;k++){
   const i=this.cur;this.cur=(this.cur+1)%this.max;
   this.pos[i*3]=p.x;this.pos[i*3+1]=p.y;this.pos[i*3+2]=p.z;
   const a=Math.random()*6.283,b=Math.acos(Math.random()*2-1),s=speed*(.4+Math.random()*.8);
   this.vel[i*3]=Math.sin(b)*Math.cos(a)*s;this.vel[i*3+1]=Math.abs(Math.cos(b))*s*1.1;this.vel[i*3+2]=Math.sin(b)*Math.sin(a)*s;
   this.life[i]=this.maxLife[i]=life*(.6+Math.random()*.7);this.grav[i]=grav;
   this.base[i*3]=c.r;this.base[i*3+1]=c.g;this.base[i*3+2]=c.b;
  }
 }
 update(dt){
  for(let i=0;i<this.max;i++){
   if(this.life[i]<=0)continue;
   this.life[i]-=dt;
   if(this.life[i]<=0){this.pos[i*3+1]=-9999;this.col[i*3]=this.col[i*3+1]=this.col[i*3+2]=0;continue}
   this.vel[i*3+1]-=this.grav[i]*dt;
   this.pos[i*3]+=this.vel[i*3]*dt;this.pos[i*3+1]+=this.vel[i*3+1]*dt;this.pos[i*3+2]+=this.vel[i*3+2]*dt;
   const f=this.life[i]/this.maxLife[i];
   this.col[i*3]=this.base[i*3]*f;this.col[i*3+1]=this.base[i*3+1]*f;this.col[i*3+2]=this.base[i*3+2]*f;
  }
  this.geo.attributes.position.needsUpdate=true;this.geo.attributes.color.needsUpdate=true;
 }
}

export class Player{
 constructor(game){
  this.g=game;
  this.rig=buildHumanoid({
   role:'hero',weapon:'mana_staff',hairStyle:'hero',eyeCol:'#3a98ea',
   coat:0x1b3054,trim:0xffd24a,scarf:0xd93832,pants:0x192032,shoes:0x221b24,blush:false
  });
  game.scene.add(this.rig.group);game.scene.add(this.rig.scarf);
  this.mountRig=buildMount();
  this.mountRig.group.visible=false;
  game.scene.add(this.mountRig.group);
  this.riding=false;this.gliding=false;
  this.pos=new V3(VILLAGE.x,heightAt(VILLAGE.x,VILLAGE.z+16),VILLAGE.z+16);
  this.rig.group.position.copy(this.pos);
  this.rig.group.rotation.y=Math.PI;
  this.vel=new V3();this.yaw=0;this.pitch=.25;this.camDist=6.2;
  this.hp=100;this.maxHp=100;this.mp=60;this.maxMp=60;this.st=100;this.maxSt=100;
  this.xp=0;this.lvl=1;this.gold=25;this.title='';
  this.weaponLvl=0;this.armorLvl=0;
  this.grounded=true;this.coyote=0;this.dashT=0;this.dashCd=0;this.iframes=0;this.castT=0;this.attackCd=0;
  this.dead=false;this.respawnT=0;this.stRegenDelay=0;this.speed=0;this.animT=0;
  this.inv={};this.hotbar=[{id:'poc_vida',n:2},{id:'poc_mana',n:1},{id:'bomba',n:0},{id:'filtro',n:0}];
  this.walkPhase=Math.PI;
 }
 get xpNext(){return Math.round(80*Math.pow(this.lvl,1.55))}
 get atkDmg(){return 18+this.lvl*3.5+this.weaponLvl*11}
 applyGear(){
  this.rig.setWeaponGlow(this.weaponLvl);
  this.rig.setCrown(this.title==='Rey de Liria');
 }
 toggleMount(){
  if(this.dead)return;
  this.riding=!this.riding;
  if(this.riding)this.gliding=false;
  this.mountRig.group.visible=this.riding;
  this.g.audio.mount();
  this.g.particles.burst(this.pos.clone().add(new V3(0,.9,0)),22,0x7af0ff,5,.6,2);
  this.g.ui.toast(this.riding?'Corcel de Maná invocado (V para bajar)':'Corcel guardado','sys');
 }
 addItem(id,n=1){this.inv[id]=(this.inv[id]||0)+n;this.g.ui.invalidateInv()}
 removeItem(id,n=1){this.inv[id]=(this.inv[id]||0)-n;if(this.inv[id]<=0)delete this.inv[id];this.g.ui.invalidateInv()}
 hasItem(id,n=1){return (this.inv[id]||0)>=n}
 addXp(n){
  this.xp+=n;this.g.ui.floatText(this.pos.clone().add(new V3(0,2.6,0)),`+${n} XP`,'#ffd24a');
  while(this.xp>=this.xpNext){
   this.xp-=this.xpNext;this.lvl++;
   this.maxHp+=14;this.maxMp+=8;this.maxSt+=6;this.hp=this.maxHp;this.mp=this.maxMp;this.st=this.maxSt;
   this.g.onLevelUp(this.lvl);
  }
  this.g.ui.invalidateInv();
 }
 damage(n,srcPos){
  if(this.dead||this.iframes>0)return;
  const dmg=Math.max(1,Math.round(n-this.armorLvl*3));
  this.hp-=dmg;this.iframes=.75;
  this.g.ui.hurtFlash();this.g.audio.hurt();this.g.shake(.45);
  this.g.particles.burst(this.pos.clone().add(new V3(0,1.2,0)),10,0xe5484d,5,.5,6);
  if(srcPos){const d=this.pos.clone().sub(srcPos).setY(0).normalize();this.vel.addScaledVector(d,6)}
  if(this.hp<=0){this.hp=0;this.dead=true;this.riding=false;this.gliding=false;this.mountRig.group.visible=false;this.respawnT=3.2;this.rig.die();this.g.onPlayerDeath()}
 }
 heal(n){this.hp=Math.min(this.maxHp,this.hp+n)}
 update(dt,input){
  this.animT+=dt;
  if(this.dead){
   this.respawnT-=dt;this.rig.update(dt,{speed:0,grounded:true,t:this.animT});
   this.rig.group.position.copy(this.pos);
   if(this.respawnT<=0)this.g.respawnPlayer();
   return;
  }
  // entrada de movimiento relativa a cámara
  const fx=Math.sin(this.yaw),fz=Math.cos(this.yaw);
  let dx=0,dz=0;
  if(input.f){dx-=fx;dz-=fz}if(input.b){dx+=fx;dz+=fz}
  if(input.l){dx-=fz;dz+=fx}if(input.r){dx+=fz;dz-=fx}
  const mvLen=Math.hypot(dx,dz);
  if(mvLen>0){dx/=mvLen;dz/=mvLen}
  const inW=inWater(this.pos.x,this.pos.z);
  const sl=slopeAt(this.pos.x,this.pos.z);
  let baseSp=this.riding?10.4:5.8;
  let sprintSp=this.riding?14.6:9.4;
  let maxSp=(input.sprint&&this.st>1&&mvLen>0?sprintSp:baseSp)*(inW?.55:1)/(1+sl*(this.riding?.25:.42));
  if(this.gliding)maxSp=8.8;
  if(this.dashT>0){this.dashT-=dt;maxSp=17}
  const acc=this.grounded?34:this.gliding?18:12;
  this.vel.x=lerp(this.vel.x,dx*maxSp,Math.min(1,acc*dt/Math.max(2,maxSp)));
  this.vel.z=lerp(this.vel.z,dz*maxSp,Math.min(1,acc*dt/Math.max(2,maxSp)));
  this.speed=Math.hypot(this.vel.x,this.vel.z);
  // stamina
  if((input.sprint&&this.speed>2&&this.grounded&&!this.riding)||this.gliding){
   this.st-=(this.gliding?5:15)*dt;this.stRegenDelay=1.0;
   if(this.gliding&&this.st<=0)this.gliding=false;
  }else{this.stRegenDelay-=dt;if(this.stRegenDelay<=0)this.st+=18*dt}
  this.st=clamp(this.st,0,this.maxSt);
  // salto y planeador (estilo BotW / Genshin)
  this.vel.y-=(this.gliding?5.5:23)*dt;
  if(this.gliding&&this.vel.y<-2.4)this.vel.y=-2.4;
  if(input.jump){
   if(this.grounded||this.coyote>0){
    this.vel.y=this.riding?10.8:9.5;this.grounded=false;this.coyote=0;this.gliding=false;
    this.g.particles.burst(this.pos.clone(),6,0xdfe8f0,2.2,.4,4);
   }else if(!this.riding&&this.st>4){
    this.gliding=!this.gliding;
    if(this.gliding)this.g.audio.glide();
   }
  }
  input.jump=false;
  // dash
  this.dashCd-=dt;
  if(input.dash&&this.dashCd<=0&&this.mp>=8){
   this.mp-=8;this.dashT=.22;this.dashCd=1.0;this.iframes=Math.max(this.iframes,.3);
   const d=mvLen>0?new V3(dx,0,dz):new V3(-Math.sin(this.yaw),0,-Math.cos(this.yaw));
   this.vel.x=d.x*17;this.vel.z=d.z*17;
   this.g.particles.burst(this.pos.clone().add(new V3(0,1,0)),14,0x66e8ff,4,.45,2);
   this.g.audio.cast();
  }
  input.dash=false;
  // integrar
  this.pos.x+=this.vel.x*dt;this.pos.z+=this.vel.z*dt;this.pos.y+=this.vel.y*dt;
  const lim=HALF-18;
  this.pos.x=clamp(this.pos.x,-lim,lim);this.pos.z=clamp(this.pos.z,-lim,lim);
  const gh=heightAt(this.pos.x,this.pos.z);
  if(this.pos.y<=gh){
   if(!this.grounded&&this.vel.y<-9){this.g.particles.burst(this.pos.clone(),8,inWater(this.pos.x,this.pos.z)?0x88ccee:0xc8b896,2.5,.4,6);if(inWater(this.pos.x,this.pos.z))this.g.audio.splash()}
   this.pos.y=gh;this.vel.y=0;this.grounded=true;this.coyote=.14;this.gliding=false;
  }else{this.grounded=false;this.coyote-=dt}
  // chispas en la montura
  if(this.riding&&this.speed>3&&Math.random()<dt*16){
   this.g.particles.burst(this.pos.clone().add(new V3(0,.15,0)),1,0x7af0ff,1.2,.4,2);
  }
  // recursos
  this.mp=clamp(this.mp+(2.6+this.lvl*.3)*dt,0,this.maxMp);
  this.iframes-=dt;this.attackCd-=dt;this.castT-=dt;
  // ataque
  if(input.attack&&this.attackCd<=0&&this.mp>=6&&!this.g.ui.panelOpen){
   input.attack=false;this.attackCd=.34;this.castT=.38;this.mp-=6;
   const from=this.pos.clone().add(new V3(0,this.riding?2.1:1.5,0));
   const dir=this.g.aimDir();
   this.g.projectiles.fire(from,dir,this.atkDmg);
   this.g.audio.cast();
   this.g.qsys.event('cast');
  }
  input.attack=false;
  // orientación y animación
  if(mvLen>0)this.walkPhase=Math.atan2(this.vel.x,this.vel.z);
  let dyaw=this.walkPhase-this.rig.group.rotation.y;
  while(dyaw>Math.PI)dyaw-=6.283;while(dyaw<-Math.PI)dyaw+=6.283;
  this.rig.group.rotation.y+=dyaw*Math.min(1,dt*12);
  const yOff=this.riding?.94:0;
  this.rig.group.position.set(this.pos.x,this.pos.y+yOff,this.pos.z);
  this.rig.group.userData.airOffset=Math.max(0,this.pos.y-gh)+yOff;
  this.rig.update(dt,{speed:this.speed,grounded:this.grounded,cast:Math.max(0,this.castT*2.5),t:this.animT,gliding:this.gliding,riding:this.riding});
  if(this.riding){
   this.mountRig.group.position.copy(this.pos);
   this.mountRig.group.rotation.y=this.rig.group.rotation.y;
   this.mountRig.update(dt,this.speed);
  }
  this.rig.group.visible=this.iframes<=0||Math.floor(this.animT*14)%2===0;
  if(this.iframes>.4)this.rig.flash(1);else this.rig.flash(0);
 }
}

const SLIME={r:.78,hp:t=>Math.round(30*Math.pow(t,1.18)),dmg:t=>5+3*t,xp:t=>12*t,sp:t=>3.1+t*.3,gold:t=>4+3*t};
const WOLF={r:.82,hp:t=>Math.round(54*Math.pow(t,1.16)),dmg:t=>8+3.4*t,xp:t=>20*t,sp:t=>5.0+t*.34,gold:t=>7+5*t};
const KNIGHT={r:.9,hp:t=>Math.round(115*Math.pow(t,1.18)),dmg:t=>12+4*t,xp:t=>42*t,sp:t=>3.8+t*.25,gold:t=>16+8*t};
const GOLEM={r:1.55,hp:t=>Math.round(280*Math.pow(t,1.18)),dmg:t=>20+5*t,xp:t=>110*t,sp:t=>2.6+t*.15,gold:t=>45+15*t};
const BOSS={r:1.8,hp:()=>1600,dmg:()=>28,xp:()=>1800,gold:()=>380};

function statsOf(kind){
 if(kind==='slime')return SLIME;
 if(kind==='wolf')return WOLF;
 if(kind==='ruins_knight')return KNIGHT;
 if(kind==='golem')return GOLEM;
 return BOSS;
}

export class EnemyManager{
 constructor(game){
  this.g=game;this.list=[];this.rng=mulberry32(4242);
  this.zones=[
   {kind:'slime',tMin:1,tMax:2,cx:85,cz:110,r:55,cap:6},
   {kind:'slime',tMin:2,tMax:3,cx:-68,cz:155,r:48,cap:5},
   {kind:'wolf',tMin:3,tMax:4,cx:-32,cz:-145,r:55,cap:5},
   {kind:'wolf',tMin:4,tMax:5,cx:78,cz:-190,r:52,cap:4},
   {kind:'ruins_knight',tMin:2,tMax:3,cx:RUINS.x,cz:RUINS.y,r:42,cap:4},
   {kind:'golem',tMin:1,tMax:2,cx:CRYSTAL_GROVE.x,cz:CRYSTAL_GROVE.y,r:34,cap:2},
  ];
  this.spawnT=4;this.wave=null;this.boss=null;
 }
 spawn(kind,tier,pos){
  const rig=kind==='slime'?buildSlime(tier):kind==='wolf'?buildWolf(tier):kind==='ruins_knight'?buildRuinsKnight(tier):kind==='golem'?buildGolem(tier):buildBoss();
  const st=statsOf(kind);
  const e={kind,tier,rig,pos:pos.clone(),vel:new V3(),hp:st.hp(tier),maxHp:st.hp(tier),
   state:'idle',t:this.rng()*2,home:pos.clone(),hopT:0,atkCd:0,lungeT:0,level:tier,
   radius:st.r,flash:0,dead:false,dropTable:kind};
  // barra de vida flotante
  const bar=new THREE.Group();
  const w=kind==='golem'?1.6:1.05;
  const bg=new THREE.Mesh(new THREE.PlaneGeometry(w,.1),new THREE.MeshBasicMaterial({color:0x101420,transparent:true,opacity:.85,depthWrite:false}));
  const fg=new THREE.Mesh(new THREE.PlaneGeometry(w,.075),new THREE.MeshBasicMaterial({color:kind==='boss'?0xb85aff:kind==='golem'?0x4ac8f0:0xe5484d,depthWrite:false}));
  fg.position.z=.01;bar.add(bg,fg);bar.visible=false;this.g.scene.add(bar);
  e.bar=bar;e.barFg=fg;
  rig.group.position.copy(pos);this.g.scene.add(rig.group);
  if(kind==='boss'){rig.group.userData.baseY=pos.y;this.boss=e;this.g.ui.bossBar(e);this.g.audio.roar()}
  this.list.push(e);return e;
 }
 spawnBoss(){
  const p=new V3(PORTAL.x,heightAt(PORTAL.x,PORTAL.y)+.2,PORTAL.y+10);
  return this.spawn('boss',1,p);
 }
 startWave(n){
  this.wave={n,left:0,total:0};
  const r=this.rng,count=4+2*n;
  for(let i=0;i<count;i++){
   const a=r()*6.283,d=36+r()*10;
   const x=VILLAGE.x+Math.cos(a)*d,z=VILLAGE.z+Math.sin(a)*d;
   const e=this.spawn('slime',2+Math.floor(n/2),new V3(x,heightAt(x,z),z));
   e.waveEnemy=true;this.wave.left++;this.wave.total++;
  }
  if(n>=2)for(let i=0;i<n-1;i++){
   const a=r()*6.283,d=40+r()*8;
   const x=VILLAGE.x+Math.cos(a)*d,z=VILLAGE.z+Math.sin(a)*d;
   const e=this.spawn(n>=3&&i===0?'ruins_knight':'wolf',2+Math.floor(n/2),new V3(x,heightAt(x,z),z));
   e.waveEnemy=true;this.wave.left++;this.wave.total++;
  }
  this.g.audio.horn();
 }
 damage(e,n,kbDir){
  if(e.dead)return;
  e.hp-=n;e.flash=.18;
  this.g.particles.burst(e.pos.clone().add(new V3(0,e.radius,0)),8,e.kind==='boss'?0xb85aff:e.kind==='golem'?0x66f0ff:0xffe8a0,5,.45,7);
  this.g.ui.floatText(e.pos.clone().add(new V3(0,e.radius*2+.6,0)),`${Math.round(n)}`,'#ffe8a0');
  this.g.audio.hit();
  if(kbDir&&e.kind!=='boss'&&e.kind!=='golem'){e.vel.addScaledVector(kbDir,7);e.vel.y=3.5}
  if(e.hp<=0)this.kill(e);
 }
 kill(e){
  e.dead=true;
  if(e.waveEnemy&&this.wave)this.wave.left--;
  this.g.scene.remove(e.rig.group);this.g.scene.remove(e.bar);
  const col=e.kind==='slime'?0x7fd48a:e.kind==='wolf'?0x9a9aa8:e.kind==='golem'?0x66f0ff:e.kind==='ruins_knight'?0xff8844:0xb85aff;
  this.g.particles.burst(e.pos.clone().add(new V3(0,e.radius,0)),e.kind==='boss'?64:22,col,7,.85,6);
  const st=statsOf(e.kind);
  this.g.player.addXp(st.xp(e.tier));
  this.g.drops.spawn(e.pos.clone().add(new V3(0,.6,0)),'gold',null,st.gold(e.tier));
  if(e.kind==='slime')this.g.drops.spawn(e.pos,'item','gel',1+(this.rng()<.4?1:0));
  if(e.kind==='wolf'){this.g.drops.spawn(e.pos,'item','pelo',1);if(this.rng()<.5)this.g.drops.spawn(e.pos,'item','carne',1)}
  if(e.kind==='ruins_knight'){this.g.drops.spawn(e.pos,'item','piedra',2);if(this.rng()<.65)this.g.drops.spawn(e.pos,'item','cristal',1)}
  if(e.kind==='golem'){for(let i=0;i<3;i++)this.g.drops.spawn(e.pos,'item','cristal',1);this.g.drops.spawn(e.pos,'item','piedra',4)}
  if(e.kind==='boss'){
   for(let i=0;i<6;i++)this.g.drops.spawn(e.pos.clone().add(new V3((this.rng()-.5)*3,0,(this.rng()-.5)*3)),'item','cristal',1);
   this.g.world.closePortal();
   this.g.ui.bossBar(null);
  }
  this.g.onKill(e);
 }
 update(dt,playerPos){
  this.spawnT-=dt;
  if(this.spawnT<=0){
   this.spawnT=6;
   for(const z of this.zones){
    const present=this.list.filter(e=>!e.dead&&e.zone===z).length;
    if(present>=z.cap)continue;
    if(playerPos.distanceTo(new V3(z.cx,0,z.cz))>160)continue;
    for(let t=0;t<8;t++){
     const a=this.rng()*6.283,d=this.rng()*z.r;
     const x=z.cx+Math.cos(a)*d,zz=z.cz+Math.sin(a)*d;
     const h=heightAt(x,zz);
     if(h<WATER_Y+1||slopeAt(x,zz)>.6)continue;
     if(Math.hypot(x-playerPos.x,zz-playerPos.z)<20)continue;
     const tier=z.tMin+Math.floor(this.rng()*(z.tMax-z.tMin+1));
     const e=this.spawn(z.kind,tier,new V3(x,h,zz));e.zone=z;break;
    }
   }
  }
  for(const e of this.list){
   if(e.dead)continue;
   const dPos=e.pos.distanceTo(playerPos);
   const st=statsOf(e.kind);
   e.atkCd-=dt;e.flash-=dt;
   if(dPos<150){
    e.rig.update(dt,{speed:Math.hypot(e.vel.x,e.vel.z),land:e.state==='land',hop:e.state==='hop',slam:e.state==='slam'||e.state==='telegraph',enraged:e.hp<e.maxHp*.25});
    e.bar.visible=dPos<46&&e.hp<e.maxHp;
    if(e.bar.visible){
     e.bar.position.copy(e.pos).add(new V3(0,e.radius*2+(e.kind==='golem'?1.6:1.0),0));
     e.bar.lookAt(this.g.camera.position);
     e.barFg.scale.x=Math.max(.01,e.hp/e.maxHp);
    }
   }
   if(dPos>170&&!e.waveEnemy)continue;
   const toP=playerPos.clone().sub(e.pos);toP.y=0;const dist=toP.length();
   const gh=heightAt(e.pos.x,e.pos.z);
   if(e.kind==='slime'){
    e.t-=dt;
    if(e.state==='idle'){
     e.vel.x*=.9;e.vel.z*=.9;
     if(e.t<=0){
      if(dist<28){e.state='crouch';e.t=.3;e.dir=toP.clone().normalize()}
      else{e.t=.8+this.rng()*1.4;const a=this.rng()*6.283;e.dir=new V3(Math.cos(a),0,Math.sin(a));if(this.rng()<.4)e.dir.set(0,0,0)}
     }
    }else if(e.state==='crouch'){
     if(e.t<=0){e.state='hop';e.hopT=0;e.vel.y=6.2;const s=st.sp(e.tier)*(e.dir?1:0);e.vel.x=(e.dir?e.dir.x:0)*s;e.vel.z=(e.dir?e.dir.z:0)*s}
    }else if(e.state==='hop'){
     e.hopT+=dt;
     if(e.pos.y<=gh+.02&&e.hopT>.25){e.state='land';e.t=.35+this.rng()*.5;e.vel.set(0,0,0);
      this.g.particles.burst(e.pos.clone(),5,0x9adf9a,2,.3,5)}
    }else if(e.state==='land'){
     if(e.t<=0){e.state='idle';e.t=.4+this.rng()}
    }
    if(dist<e.radius+.9&&e.atkCd<=0&&!this.g.player.dead){
     e.atkCd=.9;this.g.player.damage(st.dmg(e.tier),e.pos);
    }
   }else if(e.kind==='wolf'||e.kind==='ruins_knight'){
    const aggro=e.kind==='ruins_knight'?22:18;
    const chase=dist<aggro&&!this.g.player.dead;
    if(chase){
     const dir=toP.clone().normalize();
     if(e.lungeT>0)e.lungeT-=dt;
     else if(dist<(e.kind==='ruins_knight'?3.0:2.6)&&e.atkCd<=0){
      e.atkCd=e.kind==='ruins_knight'?1.35:1.1;e.lungeT=.45;e.state='slam';
      this.g.player.damage(st.dmg(e.tier),e.pos);
      setTimeout(()=>{if(!e.dead)e.state='idle'},350);
     }else{
      const s=st.sp(e.tier);
      e.vel.x=lerp(e.vel.x,dir.x*s,dt*4);e.vel.z=lerp(e.vel.z,dir.z*s,dt*4);
     }
    }else{
     e.t-=dt;
     if(e.t<=0){e.t=1.5+this.rng()*2.5;const a=this.rng()*6.283;e.wdir=this.rng()<.6?new V3(Math.cos(a),0,Math.sin(a)):new V3();e.homeDist=e.pos.distanceTo(e.home)}
     if(e.wdir&&e.homeDist<16){e.vel.x=lerp(e.vel.x,e.wdir.x*2,dt*3);e.vel.z=lerp(e.vel.z,e.wdir.z*2,dt*3)}
     else{e.vel.x*=.92;e.vel.z*=.92}
    }
   }else if(e.kind==='golem'){
    e.t-=dt;
    if(dist<26&&!this.g.player.dead){
     const dir=toP.clone().normalize();
     if(e.state==='idle'){
      if(dist>3.5){e.vel.x=lerp(e.vel.x,dir.x*st.sp(e.tier),dt*2.5);e.vel.z=lerp(e.vel.z,dir.z*st.sp(e.tier),dt*2.5)}
      else{e.vel.x*=.85;e.vel.z*=.85}
      if(dist<4.4&&e.atkCd<=0){e.atkCd=2.2;e.state='telegraph';e.t=.85}
     }else if(e.state==='telegraph'){
      e.vel.x*=.85;e.vel.z*=.85;
      if(e.t<=0){
       e.state='slam';e.t=.5;this.g.shake(.55);this.g.audio.roar();
       this.g.particles.burst(e.pos.clone(),26,0x66f0ff,7,.65,5);
       if(dist<6.5&&this.g.player.grounded)this.g.player.damage(st.dmg(e.tier),e.pos);
      }
     }else if(e.state==='slam'){if(e.t<=0)e.state='idle'}
    }else{e.vel.x*=.9;e.vel.z*=.9}
   }else if(e.kind==='boss'){
    const enraged=e.hp<e.maxHp*.25;
    e.t-=dt;
    if(e.state==='idle'){
     const dir=toP.clone().normalize(),s=enraged?4.6:3.4;
     if(dist>2.5){e.vel.x=lerp(e.vel.x,dir.x*s,dt*3);e.vel.z=lerp(e.vel.z,dir.z*s,dt*3)}
     else{e.vel.x*=.9;e.vel.z*=.9}
     if(dist<3.6&&e.atkCd<=0){e.atkCd=1.3;e.state='swipe';e.t=.5;this.g.player.damage(st.dmg(),e.pos)}
     else if(e.t<=0&&dist<18){e.state='telegraph';e.t=.9}
     if(e.hp<e.maxHp*.66&&!e.sum1){e.sum1=true;this._summon(e,3)}
     if(e.hp<e.maxHp*.33&&!e.sum2){e.sum2=true;this._summon(e,4)}
    }else if(e.state==='swipe'){if(e.t<=0){e.state='idle';e.t=1.4}}
    else if(e.state==='telegraph'){
     e.vel.x*=.9;e.vel.z*=.9;
     if(e.t<=0){
      e.state='slam';e.t=.6;this.g.audio.roar();this.g.shake(.85);
      this.g.particles.burst(e.pos.clone(),32,0xb85aff,8,.7,5);
      this.g.waveRing={pos:e.pos.clone(),r:1,max:17,hit:false};
     }
    }else if(e.state==='slam'){if(e.t<=0){e.state='idle';e.t=1.6}}
   }
   e.vel.y-=23*dt;
   e.pos.x+=e.vel.x*dt;e.pos.z+=e.vel.z*dt;e.pos.y+=e.vel.y*dt;
   const g2=heightAt(e.pos.x,e.pos.z);
   if(e.pos.y<=g2){e.pos.y=g2;e.vel.y=0}
   e.rig.group.position.copy(e.pos);
   if(e.kind!=='slime'||e.state==='hop'){
    const hv=Math.hypot(e.vel.x,e.vel.z);
    if(hv>.3)e.rig.group.rotation.y=Math.atan2(e.vel.x,e.vel.z);
   }
  }
  if(this.g.waveRing){
   const w=this.g.waveRing;w.r+=dt*14;
   if(!w.mesh){
    w.mesh=new THREE.Mesh(new THREE.TorusGeometry(1,.24,6,40),new THREE.MeshBasicMaterial({color:0xd44aff,transparent:true,opacity:.85,depthWrite:false}));
    w.mesh.rotation.x=Math.PI/2;this.g.scene.add(w.mesh);
   }
   w.mesh.position.copy(w.pos).add(new V3(0,.5,0));w.mesh.scale.setScalar(w.r);
   w.mesh.material.opacity=.85*(1-w.r/w.max);
   const d=Math.hypot(playerPos.x-w.pos.x,playerPos.z-w.pos.z);
   if(!w.hit&&Math.abs(d-w.r)<1.6&&this.g.player.grounded&&!this.g.player.dead){
    w.hit=true;this.g.player.damage(30,w.pos);
   }
   if(w.r>=w.max){this.g.scene.remove(w.mesh);this.g.waveRing=null}
  }
  this.list=this.list.filter(e=>!e.dead);
  if(this.wave&&this.wave.left<=0){const n=this.wave.n;this.wave=null;this.g.onWaveCleared(n)}
 }
 _summon(e,n){
  for(let i=0;i<n;i++){
   const a=this.rng()*6.283,d=6+this.rng()*5;
   const x=e.pos.x+Math.cos(a)*d,z=e.pos.z+Math.sin(a)*d;
   const s=this.spawn('slime',3,new V3(x,heightAt(x,z),z));s.waveEnemy=!!this.wave;
  }
  this.g.audio.roar();
 }
 countWaveLeft(){return this.wave?this.wave.left:0}
}

export const NPC_DEFS=[
 {id:'anciano',name:'Anciano Miran',sub:'Consejo',role:'quest',x:VILLAGE.x-4,z:VILLAGE.z-7,fixed:true,
  pal:{coat:0x523b7a,trim:0xffd24a,hair:0xededf5,beard:0xe6e6f0,scarf:0xd4af37,hairStyle:'long',weapon:'elder_staff',cape:true,old:true,eyeCol:'#6a72a8'}},
 {id:'comerciante',name:'Comerciante Sora',sub:'Mercado',role:'shop',x:VILLAGE.x+10,z:VILLAGE.z+5,fixed:true,
  pal:{coat:0x2e7d54,trim:0xeec46a,hair:0x3e261a,scarf:0xd97a32,hat:'straw',weapon:'lantern',eyeCol:'#3a9868'}},
 {id:'vigia',name:'Vigia Dohan',sub:'Guardia',role:'guard',x:VILLAGE.x+2,z:VILLAGE.z+19,fixed:true,
  pal:{coat:0x284b7a,trim:0xd8dde8,scarf:0xd43a2f,armor:true,hat:'helm',weapon:'halberd',stern:true,eyeCol:'#4872a8'}},
 {id:'curandera',name:'Curandera Yuki',sub:'Sanadora',role:'heal',x:VILLAGE.x-11,z:VILLAGE.z+8,fixed:true,
  pal:{coat:0xf2e4ec,trim:0xff88b8,hair:0x4a2a24,scarf:0xe86492,hairStyle:'ponytail',weapon:'heal_staff',female:true,blush:true,eyeCol:'#d85a98'}},
 {id:'herrero',name:'Herrero Kael',sub:'Forja',role:'smith',x:VILLAGE.x-13,z:VILLAGE.z+1,fixed:true,
  pal:{coat:0x5c3424,trim:0xd49a3a,hair:0x2a1a14,beard:0x2a1a14,scarf:0xc85228,hat:'bandana',armor:true,weapon:'hammer',stern:true,eyeCol:'#d47a28'}},
 {id:'arquitecta',name:'Arquitecta Lena',sub:'Molino',role:'engineer',x:WINDMILL.x-6,z:WINDMILL.y+7,fixed:true,
  pal:{coat:0x2a5a78,trim:0xffd24a,hair:0x6a4428,scarf:0x4ac8e8,hat:'goggles',hairStyle:'bob',weapon:'blueprint',female:true,eyeCol:'#38a8c8'}},
 {id:'guardia_norte',name:'Guardia Mei',sub:'Puente Real',role:'guard',x:-4,z:-108,fixed:true,
  pal:{coat:0x2c4268,trim:0xffd24a,hair:0x1b1d2b,scarf:0xd93832,armor:true,hat:'helm',weapon:'halberd',female:true,stern:true,eyeCol:'#5a78c8'}},
 {id:'erudita',name:'Erudita Sol',sub:'Ruinas',role:'scholar',x:RUINS.x+10,z:RUINS.y+8,fixed:true,
  pal:{coat:0x482a6e,trim:0xffc85a,hair:0xe8c47a,scarf:0xb46aff,hat:'wizard',hairStyle:'long',weapon:'book',female:true,eyeCol:'#a864ff'}},
 {id:'granjero',name:'Granjero Bo',sub:'Aldeano',role:'villager',x:VILLAGE.x+18,z:VILLAGE.z-14,
  pal:{coat:0x7e6836,trim:0xd2a856,hair:0x2c2018,hat:'straw',weapon:'hoe'}},
 {id:'constructor',name:'Constructor Han',sub:'Obras',role:'villager',x:VILLAGE.x-19,z:VILLAGE.z-12,
  pal:{coat:0x6e4a38,trim:0xe0b85a,hair:0x1b1c26,hat:'bandana',weapon:'hammer'}},
 {id:'nia',name:'Na-yu',sub:'Aldeana',role:'villager',x:VILLAGE.x+6,z:VILLAGE.z-21,
  pal:{coat:0xe06892,trim:0xffe4ec,hair:0x321e18,hairStyle:'ponytail',female:true,blush:true,s:.86}},
 {id:'nia2',name:'Jin-woo',sub:'Aprendiz',role:'villager',x:VILLAGE.x-8,z:VILLAGE.z+21,
  pal:{coat:0x3a7ec8,trim:0x9ff0ff,hair:0x181a28,hairStyle:'spiky',s:.92}},
];

export class NPCManager{
 constructor(game){
  this.g=game;this.list=[];
  for(const d of NPC_DEFS){
   const rig=buildHumanoid(Object.assign({s:1,role:d.role},d.pal));
   const pos=new V3(d.x,heightAt(d.x,d.z),d.z);
   rig.group.position.copy(pos);
   game.scene.add(rig.group);game.scene.add(rig.scarf);
   const tag=nameTag(d.name,1,d.sub);tag.position.y=2.62*(d.pal.s||1);rig.group.add(tag);
   const n={def:d,rig,pos,home:pos.clone(),t:0,dir:null,animT:Math.random()*9};
   if(['anciano','herrero','arquitecta','erudita'].includes(d.id)){
    const icon=questIcon(d.id==='anciano'?'#ffd24a':'#66e8ff',d.id==='herrero'?'⚒':'!');
    icon.position.y=3.15;icon.visible=d.id!=='anciano';rig.group.add(icon);n.icon=icon;
   }
   this.list.push(n);
  }
 }
 get(id){return this.list.find(n=>n.def.id===id)}
 setIcon(id,show){const n=this.get(id);if(n&&n.icon)n.icon.visible=show}
 update(dt,playerPos){
  for(const n of this.list){
   n.animT+=dt;
   const d=playerPos.distanceTo(n.pos);
   if(d>150)continue;
   if(!n.def.fixed){
    n.t-=dt;
    if(n.t<=0){n.t=2+Math.random()*4;n.dir=Math.random()<.5?null:new V3(Math.random()-.5,0,Math.random()-.5).normalize()}
    if(n.dir){
     n.pos.x+=n.dir.x*1.6*dt;n.pos.z+=n.dir.z*1.6*dt;
     if(n.pos.distanceTo(n.home)>14)n.dir=n.dir.clone().negate();
     n.rig.group.rotation.y=Math.atan2(n.dir.x,n.dir.z);
    }
    n.pos.y=heightAt(n.pos.x,n.pos.z);
    n.rig.group.position.copy(n.pos);
    n.rig.update(dt,{speed:n.dir?1.6:0,grounded:true,t:n.animT});
   }else{
    n.rig.update(dt,{speed:0,grounded:true,t:n.animT});
    if(d<8){n.rig.group.rotation.y=Math.atan2(playerPos.x-n.pos.x,playerPos.z-n.pos.z)}
   }
   if(n.icon)n.icon.position.y=3.15+Math.sin(n.animT*3)*.08;
  }
 }
 nearest(playerPos,r=3.6){
  let best=null,bd=r;
  for(const n of this.list){const d=n.pos.distanceTo(playerPos);if(d<bd){bd=d;best=n}}
  return best;
 }
}

// Fauna pacífica: ciervos en los prados y bandadas de aves en el cielo
export class WildlifeManager{
 constructor(game){
  this.g=game;this.deer=[];this.birds=[];
  const r=mulberry32(777);
  const spots=[
   [45,110],[-45,35],[125,85],[140,145],[55,15],[-80,15]
  ];
  spots.forEach(([sx,sz])=>{
   for(let i=0;i<2;i++){
    const x=sx+(r()-.5)*18,z=sz+(r()-.5)*18;
    const h=heightAt(x,z);if(h<WATER_Y+1)continue;
    const rig=buildDeer();const pos=new V3(x,h,z);
    rig.group.position.copy(pos);game.scene.add(rig.group);
    this.deer.push({rig,pos,home:pos.clone(),dir:new V3(),t:r()*3,speed:0});
   }
  });
  for(let i=0;i<12;i++){
   const rig=buildBird();
   const center=i<5?VILLAGE:i<9?SAKURA:LAKE;
   const rOrb=24+r()*36,ang=r()*6.283,alt=32+r()*24;
   game.scene.add(rig.group);
   this.birds.push({rig,cx:center.x,cz:center.y??center.z,rOrb,ang,alt,sp:.25+r()*.22});
  }
 }
 update(dt,playerPos){
  for(const d of this.deer){
   const dist=d.pos.distanceTo(playerPos);
   if(dist>150)continue;
   if(dist<12){
    const away=d.pos.clone().sub(playerPos).setY(0).normalize();
    d.dir.copy(away);d.speed=5.2;d.t=1.2;
   }else{
    d.t-=dt;
    if(d.t<=0){
     d.t=2+Math.random()*4;
     if(Math.random()<.5){d.speed=0}
     else{
      const toH=d.home.clone().sub(d.pos).setY(0);
      d.dir=toH.length()>25?toH.normalize():new V3(Math.random()-.5,0,Math.random()-.5).normalize();
      d.speed=1.7;
     }
    }
   }
   if(d.speed>0){
    d.pos.x+=d.dir.x*d.speed*dt;d.pos.z+=d.dir.z*d.speed*dt;
    d.pos.y=heightAt(d.pos.x,d.pos.z);
    if(d.pos.y<WATER_Y+.6){d.dir.negate()}
    d.rig.group.position.copy(d.pos);
    d.rig.group.rotation.y=Math.atan2(d.dir.x,d.dir.z);
   }
   d.rig.update(dt,d.speed);
  }
  for(const b of this.birds){
   b.ang+=b.sp*dt;
   const x=b.cx+Math.cos(b.ang)*b.rOrb,z=b.cz+Math.sin(b.ang)*b.rOrb;
   b.rig.group.position.set(x,b.alt+Math.sin(b.ang*2)*2,z);
   b.rig.group.rotation.y=-b.ang;
   b.rig.update(dt);
  }
 }
}

export class Drops{
 constructor(game){this.g=game;this.list=[];
  this.goldGeo=new THREE.CylinderGeometry(.18,.18,.06,10);
  this.goldMat=new THREE.MeshLambertMaterial({color:0xffd24a,emissive:0xaa7a10,emissiveIntensity:.75});
  this.itemGeo=new THREE.IcosahedronGeometry(.2,0);
 }
 spawn(pos,kind,item,n){
  const mesh=new THREE.Mesh(kind==='gold'?this.goldGeo:this.itemGeo,kind==='gold'?this.goldMat:new THREE.MeshLambertMaterial({color:ITEM_COLORS[item]||0xffffff,emissive:ITEM_COLORS[item]||0xffffff,emissiveIntensity:.45}));
  mesh.position.copy(pos).add(new V3((Math.random()-.5),.35,(Math.random()-.5)));
  this.g.scene.add(mesh);
  this.list.push({mesh,pos:mesh.position,vel:new V3((Math.random()-.5)*3,4+Math.random()*2,(Math.random()-.5)*3),kind,item,n,t:0});
 }
 update(dt,playerPos){
  for(const d of this.list){
   d.t+=dt;d.vel.y-=14*dt;
   d.pos.addScaledVector(d.vel,dt);
   const gh=heightAt(d.pos.x,d.pos.z);
   if(d.pos.y<gh+.18){d.pos.y=gh+.18;d.vel.y*=-.35;d.vel.x*=.7;d.vel.z*=.7}
   d.mesh.rotation.y+=dt*3;
   const toP=playerPos.clone().add(new V3(0,1,0)).sub(d.pos);
   const dist=toP.length();
   if(dist<3.5){d.pos.addScaledVector(toP.normalize(),dt*(10-dist)*2.5)}
   if(dist<.95){d.got=true;this.g.collectDrop(d)}
  }
  this.list=this.list.filter(d=>{if(d.got){this.g.scene.remove(d.mesh)}return !d.got});
 }
}
export const ITEM_COLORS={madera:0x8a6a48,piedra:0x8f8f96,arena:0xd8c491,carbon:0x3a3a42,cristal:0x66e8ff,gel:0x7fd48a,pelo:0x9a9aa8,carne:0xd47a6a,bayas:0xc44a8a,poc_vida:0xe5484d,poc_mana:0x4d9fff,bomba:0xb44cff,filtro:0x9ad8b8};

export class Projectiles{
 constructor(game){this.g=game;this.list=[];
  this.geo=new THREE.SphereGeometry(.2,10,8);
  this.mat=new THREE.MeshBasicMaterial({color:0xa8f8ff});
 }
 fire(from,dir,dmg,bomb=false){
  const m=new THREE.Mesh(this.geo,bomb?new THREE.MeshBasicMaterial({color:0xd89aff}):this.mat);
  if(bomb)m.scale.setScalar(1.35);
  m.position.copy(from);this.g.scene.add(m);
  this.list.push({mesh:m,vel:dir.clone().normalize().multiplyScalar(bomb?18:29),dmg,t:0,bomb});
  this.g.particles.burst(from,6,bomb?0xd89aff:0x9ff4ff,2.4,.3,0);
 }
 _boom(pos){
  this.g.particles.burst(pos,38,0xd49aff,8.5,.85,5);
  this.g.shake(.55);this.g.audio.hit();
  for(const e of this.g.enemies.list){
   if(e.dead)continue;
   const c=e.pos.clone().add(new V3(0,e.radius,0));
   if(c.distanceTo(pos)<5.8)this.g.enemies.damage(e,46+this.g.player.weaponLvl*8,c.clone().sub(pos).setY(0).normalize());
  }
 }
 update(dt){
  for(const p of this.list){
   p.t+=dt;
   if(p.bomb)p.vel.y-=14*dt;
   this.g.particles.burst(p.mesh.position,1,p.bomb?0xd49aff:0x66ddee,.45,.25,0);
   const steps=Math.max(1,Math.ceil(p.vel.length()*dt/.4));
   const sdt=dt/steps;
   for(let s=0;s<steps&&!p.hit;s++){
    p.mesh.position.addScaledVector(p.vel,sdt);
    const pos=p.mesh.position;
    const gh=heightAt(pos.x,pos.z);
    if(pos.y<gh){p.hit=true;if(p.bomb)this._boom(pos.clone().setY(gh+.3));else this.g.particles.burst(pos,8,0x9ff4ff,3,.4,4);break}
    for(const e of this.g.enemies.list){
     if(e.dead)continue;
     const c=e.pos.clone().add(new V3(0,e.radius,0));
     if(pos.distanceTo(c)<e.radius+.45){
      p.hit=true;
      if(p.bomb)this._boom(pos.clone());
      else this.g.enemies.damage(e,p.dmg,p.vel.clone().setY(0).normalize());
      break;
     }
    }
   }
   if(!p.hit&&p.t>1.7){p.hit=true;if(p.bomb)this._boom(p.mesh.position.clone())}
  }
  this.list=this.list.filter(p=>{if(p.hit)this.g.scene.remove(p.mesh);return !p.hit});
 }
}
