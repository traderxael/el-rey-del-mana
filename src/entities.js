// Entidades: jugador, enemigos (limos, lobos, jefe), PNJ, proyectiles, partículas y botín.
import * as THREE from 'three';
import {buildHumanoid,buildSlime,buildWolf,buildBoss,nameTag,questIcon} from './character.js';
import {heightAt,slopeAt,inWater,WATER_Y,VILLAGE,PORTAL,HALF} from './world.js';
import {clamp,lerp,mulberry32} from './noise.js';

const V3=THREE.Vector3;

export class Particles{
 constructor(scene,max=800){
  this.max=max;this.cur=0;
  this.pos=new Float32Array(max*3);this.col=new Float32Array(max*3);
  this.vel=new Float32Array(max*3);this.life=new Float32Array(max);this.maxLife=new Float32Array(max);
  this.grav=new Float32Array(max);this.base=new Float32Array(max*3);
  this.pos.fill(-9999);
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.BufferAttribute(this.pos,3));
  g.setAttribute('color',new THREE.BufferAttribute(this.col,3));
  this.points=new THREE.Points(g,new THREE.PointsMaterial({size:.22,vertexColors:true,transparent:true,opacity:.95,depthWrite:false,blending:THREE.AdditiveBlending}));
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
  this.rig=buildHumanoid({});
  game.scene.add(this.rig.group);game.scene.add(this.rig.scarf);
  this.pos=new V3(VILLAGE.x,heightAt(VILLAGE.x,VILLAGE.z+16),VILLAGE.z+16);
  this.vel=new V3();this.yaw=Math.PI;this.pitch=.3;this.camDist=5.4;
  this.hp=100;this.maxHp=100;this.mp=60;this.maxMp=60;this.st=100;this.maxSt=100;
  this.xp=0;this.lvl=1;this.gold=25;this.title='';
  this.grounded=true;this.coyote=0;this.dashT=0;this.dashCd=0;this.iframes=0;this.castT=0;this.attackCd=0;
  this.dead=false;this.respawnT=0;this.stRegenDelay=0;this.speed=0;this.animT=0;
  this.inv={};this.hotbar=[{id:'poc_vida',n:2},{id:'poc_mana',n:1},{id:'bomba',n:0},{id:'filtro',n:0}];
  this.walkPhase=0;
 }
 get xpNext(){return Math.round(80*Math.pow(this.lvl,1.55))}
 addItem(id,n=1){this.inv[id]=(this.inv[id]||0)+n;this.g.ui.invalidateInv()}
 removeItem(id,n=1){this.inv[id]=(this.inv[id]||0)-n;if(this.inv[id]<=0)delete this.inv[id];this.g.ui.invalidateInv()}
 hasItem(id,n=1){return (this.inv[id]||0)>=n}
 addXp(n){
  this.xp+=n;this.g.ui.floatText(this.pos.clone().add(new V3(0,2.4,0)),`+${n} XP`,'#ffd24a');
  while(this.xp>=this.xpNext){
   this.xp-=this.xpNext;this.lvl++;
   this.maxHp+=12;this.maxMp+=7;this.maxSt+=5;this.hp=this.maxHp;this.mp=this.maxMp;this.st=this.maxSt;
   this.g.onLevelUp(this.lvl);
  }
  this.g.ui.invalidateInv();
 }
 damage(n,srcPos){
  if(this.dead||this.iframes>0)return;
  this.hp-=n;this.iframes=.75;
  this.g.ui.hurtFlash();this.g.audio.hurt();this.g.shake(.45);
  this.g.particles.burst(this.pos.clone().add(new V3(0,1.2,0)),10,0xe5484d,5,.5,6);
  if(srcPos){const d=this.pos.clone().sub(srcPos).setY(0).normalize();this.vel.addScaledVector(d,6)}
  if(this.hp<=0){this.hp=0;this.dead=true;this.respawnT=3.2;this.rig.die();this.g.onPlayerDeath()}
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
  const h=this.pos.y;
  const inW=inWater(this.pos.x,this.pos.z);
  const sl=slopeAt(this.pos.x,this.pos.z);
  let maxSp=(input.sprint&&this.st>1&&mvLen>0?8.6:5.4)*(inW?.55:1)/(1+sl*.45);
  if(this.dashT>0){this.dashT-=dt;maxSp=16}
  const acc=this.grounded?34:12;
  this.vel.x=lerp(this.vel.x,dx*maxSp,Math.min(1,acc*dt/Math.max(2,maxSp)));
  this.vel.z=lerp(this.vel.z,dz*maxSp,Math.min(1,acc*dt/Math.max(2,maxSp)));
  this.speed=Math.hypot(this.vel.x,this.vel.z);
  if(mvLen>0&&!input.sprint)this.yawTarget=Math.atan2(-dx,-dz);
  // stamina
  if(input.sprint&&this.speed>2&&this.grounded){this.st-=17*dt;this.stRegenDelay=1.1}
  else{this.stRegenDelay-=dt;if(this.stRegenDelay<=0)this.st+=15*dt}
  this.st=clamp(this.st,0,this.maxSt);
  // salto y gravedad
  this.vel.y-=23*dt;
  if(input.jump&&(this.grounded||this.coyote>0)){
   this.vel.y=8.8;this.grounded=false;this.coyote=0;this.g.audio.splash?0:0;
   this.g.particles.burst(this.pos.clone(),6,0xcccccc,2,.4,4);
  }
  input.jump=false;
  // dash
  this.dashCd-=dt;
  if(input.dash&&this.dashCd<=0&&this.mp>=8){
   this.mp-=8;this.dashT=.22;this.dashCd=1.05;this.iframes=Math.max(this.iframes,.28);
   const d=mvLen>0?new V3(dx,0,dz):new V3(-Math.sin(this.yaw),0,-Math.cos(this.yaw));
   this.vel.x=d.x*16;this.vel.z=d.z*16;
   this.g.particles.burst(this.pos.clone().add(new V3(0,1,0)),14,0x66e8ff,4,.45,2);
   this.g.audio.cast();
  }
  input.dash=false;
  //integrar
  this.pos.x+=this.vel.x*dt;this.pos.z+=this.vel.z*dt;this.pos.y+=this.vel.y*dt;
  const lim=HALF-14;
  this.pos.x=clamp(this.pos.x,-lim,lim);this.pos.z=clamp(this.pos.z,-lim,lim);
  const gh=heightAt(this.pos.x,this.pos.z);
  if(this.pos.y<=gh){
   if(!this.grounded&&this.vel.y<-9){this.g.particles.burst(this.pos.clone(),8,inWater(this.pos.x,this.pos.z)?0x88ccee:0xb0a890,2.5,.4,6);if(inWater(this.pos.x,this.pos.z))this.g.audio.splash()}
   this.pos.y=gh;this.vel.y=0;this.grounded=true;this.coyote=.12;
  }else{this.grounded=false;this.coyote-=dt}
  // recursos
  this.mp=clamp(this.mp+ (2.2+this.lvl*.25)*dt,0,this.maxMp);
  this.iframes-=dt;this.attackCd-=dt;this.castT-=dt;
  // ataque
  if(input.attack&&this.attackCd<=0&&this.mp>=6&&!this.g.ui.panelOpen){
   input.attack=false;this.attackCd=.36;this.castT=.4;this.mp-=6;
   const from=this.pos.clone().add(new V3(0,1.5,0));
   const dir=this.g.aimDir();
   this.g.projectiles.fire(from,dir,16+this.lvl*3.5);
   this.g.audio.cast();
   this.g.qsys.event('cast');
  }
  input.attack=false;
  // animación
  if(mvLen>0)this.walkPhase=Math.atan2(this.vel.x,this.vel.z);
  let dyaw=this.walkPhase-this.rig.group.rotation.y;
  while(dyaw>Math.PI)dyaw-=6.283;while(dyaw<-Math.PI)dyaw+=6.283;
  this.rig.group.rotation.y+=dyaw*Math.min(1,dt*12);
  this.rig.group.position.copy(this.pos);
  this.rig.group.position.y+=this.grounded?0:.05;
  this.rig.update(dt,{speed:this.speed,grounded:this.grounded,cast:Math.max(0,this.castT*2.5),t:this.animT});
  this.rig.group.visible=this.iframes<=0||Math.floor(this.animT*14)%2===0;
  if(this.iframes>.4)this.rig.flash(1);else this.rig.flash(0);
 }
}

const SLIME={r:.75,hp:t=>Math.round(30*Math.pow(t,1.18)),dmg:t=>5+3*t,xp:t=>11*t,sp:t=>3.1+t*.3,gold:t=>3+3*t};
const WOLF={r:.8,hp:t=>Math.round(52*Math.pow(t,1.16)),dmg:t=>8+3.4*t,xp:t=>19*t,sp:t=>4.9+t*.34,gold:t=>6+5*t};
const BOSS={r:1.6,hp:()=>1500,dmg:()=>26,xp:()=>1600,gold:()=>320};

export class EnemyManager{
 constructor(game){
  this.g=game;this.list=[];this.rng=mulberry32(4242);
  this.zones=[
   {kind:'slime',tMin:1,tMax:2,cx:85,cz:95,r:55,cap:6},
   {kind:'slime',tMin:2,tMax:3,cx:-95,cz:-30,r:55,cap:5},
   {kind:'wolf',tMin:3,tMax:4,cx:-40,cz:-120,r:65,cap:6},
   {kind:'wolf',tMin:4,tMax:5,cx:70,cz:-200,r:55,cap:4},
  ];
  this.spawnT=4;this.wave=null;this.boss=null;
 }
 spawn(kind,tier,pos){
  const rig=kind==='slime'?buildSlime(tier):kind==='wolf'?buildWolf(tier):buildBoss();
  const st=kind==='slime'?SLIME:kind==='wolf'?WOLF:BOSS;
  const e={kind,tier,rig,pos:pos.clone(),vel:new V3(),hp:st.hp(tier),maxHp:st.hp(tier),
   state:'idle',t:this.rng()*2,home:pos.clone(),hopT:0,atkCd:0,lungeT:0,level:tier,
   radius:st.r,flash:0,dead:false,dropTable:kind};
  // barra de vida
  const bar=new THREE.Group();
  const bg=new THREE.Mesh(new THREE.PlaneGeometry(1,.09),new THREE.MeshBasicMaterial({color:0x101418,transparent:true,opacity:.8,depthWrite:false}));
  const fg=new THREE.Mesh(new THREE.PlaneGeometry(1,.07),new THREE.MeshBasicMaterial({color:kind==='boss'?0xb44cff:0xe5484d,depthWrite:false}));
  fg.position.z=.01;bar.add(bg,fg);bar.visible=false;this.g.scene.add(bar);
  e.bar=bar;e.barFg=fg;
  rig.group.position.copy(pos);this.g.scene.add(rig.group);
  if(kind==='boss'){rig.group.userData.baseY=pos.y;this.boss=e;this.g.ui.bossBar(e);this.g.audio.roar()}
  this.list.push(e);return e;
 }
 spawnBoss(){
  const p=new V3(PORTAL.x,heightAt(PORTAL.x,PORTAL.y)+.2,PORTAL.y+9);
  return this.spawn('boss',1,p);
 }
 startWave(n){
  this.wave={n,left:0,total:0};
  const r=this.rng;
  const count=4+2*n;
  for(let i=0;i<count;i++){
   const a=r()*6.283,d=36+r()*10;
   const x=VILLAGE.x+Math.cos(a)*d,z=VILLAGE.z+Math.sin(a)*d;
   const e=this.spawn('slime',2+Math.floor(n/2),new V3(x,heightAt(x,z),z));
   e.waveEnemy=true;this.wave.left++;this.wave.total++;
  }
  if(n>=2)for(let i=0;i<n-1;i++){
   const a=r()*6.283,d=40+r()*8;
   const x=VILLAGE.x+Math.cos(a)*d,z=VILLAGE.z+Math.sin(a)*d;
   const e=this.spawn('wolf',3+Math.floor(n/2),new V3(x,heightAt(x,z),z));
   e.waveEnemy=true;this.wave.left++;this.wave.total++;
  }
  this.g.audio.horn();
 }
 damage(e,n,kbDir){
  if(e.dead)return;
  e.hp-=n;e.flash=.18;
  this.g.particles.burst(e.pos.clone().add(new V3(0,e.radius,0)),8,e.kind==='boss'?0xb44cff:0xffe8a0,5,.45,7);
  this.g.ui.floatText(e.pos.clone().add(new V3(0,e.radius*2+.6,0)),`${Math.round(n)}`,'#ffe8a0');
  this.g.audio.hit();
  if(kbDir&&e.kind!=='boss'){e.vel.addScaledVector(kbDir,7);e.vel.y=3.5}
  if(e.hp<=0)this.kill(e);
 }
 kill(e){
  e.dead=true;
  if(e.waveEnemy&&this.wave)this.wave.left--;
  this.g.scene.remove(e.rig.group);this.g.scene.remove(e.bar);
  this.g.particles.burst(e.pos.clone().add(new V3(0,e.radius,0)),e.kind==='boss'?60:18,e.kind==='slime'?0x7fd48a:e.kind==='wolf'?0x9a9aa8:0xb44cff,7,.8,6);
  const st=e.kind==='slime'?SLIME:e.kind==='wolf'?WOLF:BOSS;
  this.g.player.addXp(st.xp(e.tier));
  // botín
  const gold=st.gold(e.tier);
  this.g.drops.spawn(e.pos.clone().add(new V3(0,.6,0)),'gold',null,gold);
  if(e.kind==='slime')this.g.drops.spawn(e.pos,'item','gel',1+(this.rng()<.4?1:0));
  if(e.kind==='wolf'){this.g.drops.spawn(e.pos,'item','pelo',1);if(this.rng()<.5)this.g.drops.spawn(e.pos,'item','carne',1)}
  if(e.kind==='boss'){
   for(let i=0;i<5;i++)this.g.drops.spawn(e.pos.clone().add(new V3((this.rng()-.5)*3,0,(this.rng()-.5)*3)),'item','cristal',1);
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
    if(playerPos.distanceTo(new V3(z.cx,0,z.cz))>130)continue;
    for(let t=0;t<8;t++){
     const a=this.rng()*6.283,d=this.rng()*z.r;
     const x=z.cx+Math.cos(a)*d,zz=z.cz+Math.sin(a)*d;
     const h=heightAt(x,zz);
     if(h<WATER_Y+1||slopeAt(x,zz)>.6)continue;
     if(Math.hypot(x-playerPos.x,zz-playerPos.z)<18)continue;
     const tier=z.tMin+Math.floor(this.rng()*(z.tMax-z.tMin+1));
     const e=this.spawn(z.kind,tier,new V3(x,h,zz));e.zone=z;
     break;
    }
   }
  }
  for(const e of this.list){
   if(e.dead)continue;
   const dPos=e.pos.distanceTo(playerPos);
   const st=e.kind==='slime'?SLIME:e.kind==='wolf'?WOLF:BOSS;
   e.atkCd-=dt;e.flash-=dt;
   e.rig.flash?0:0;
   // animación + barra
   if(dPos<130){
    e.rig.update(dt,{speed:e.kind==='wolf'?Math.hypot(e.vel.x,e.vel.z):0,land:e.state==='land',hop:e.state==='hop',slam:e.state==='slam',enraged:e.hp<e.maxHp*.25});
    e.bar.visible=dPos<42&&e.hp<e.maxHp;
    if(e.bar.visible){
     e.bar.position.copy(e.pos).add(new V3(0,e.radius*2+.9,0));
     e.bar.lookAt(this.g.camera.position);
     e.barFg.scale.x=Math.max(.01,e.hp/e.maxHp);
    }
   }
   if(e.flash>0&&e.rig.mats)e.rig.flash(1);
   if(dPos>150&&!e.waveEnemy)continue; // hibernación lejana
   const toP=playerPos.clone().sub(e.pos);toP.y=0;const dist=toP.length();
   const gh=heightAt(e.pos.x,e.pos.z);
   if(e.kind==='slime'){
    e.t-=dt;
    if(e.state==='idle'){
     e.vel.x*=.9;e.vel.z*=.9;
     if(e.t<=0){
      if(dist<26){e.state='crouch';e.t=.3;e.dir=toP.clone().normalize()}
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
   }else if(e.kind==='wolf'){
    const chase=dist<16&&!this.g.player.dead;
    if(chase){
     const dir=toP.clone().normalize();
     if(e.lungeT>0){e.lungeT-=dt}
     else if(dist<2.6&&e.atkCd<=0){
      e.atkCd=1.1;e.lungeT=.4;
      this.g.player.damage(st.dmg(e.tier),e.pos);
     }else{
      const s=st.sp(e.tier);
      e.vel.x=lerp(e.vel.x,dir.x*s,dt*4);e.vel.z=lerp(e.vel.z,dir.z*s,dt*4);
      if(dist<6&&dist>2.6&&e.atkCd<=0&&this.rng()<.01){e.vel.y=4;e.vel.x*=1.8;e.vel.z*=1.8}
     }
    }else{
     e.t-=dt;
     if(e.t<=0){e.t=1.5+this.rng()*2.5;const a=this.rng()*6.283;e.wdir=this.rng()<.6?new V3(Math.cos(a),0,Math.sin(a)):new V3();e.homeDist=e.pos.distanceTo(e.home)}
     if(e.wdir&&e.homeDist<14){e.vel.x=lerp(e.vel.x,e.wdir.x*2,dt*3);e.vel.z=lerp(e.vel.z,e.wdir.z*2,dt*3)}
     else{e.vel.x*=.92;e.vel.z*=.92}
    }
   }else if(e.kind==='boss'){
    const enraged=e.hp<e.maxHp*.25;
    e.t-=dt;
    if(e.state==='idle'){
     const dir=toP.clone().normalize();
     const s=(enraged?4.4:3.2);
     if(dist>2.4){e.vel.x=lerp(e.vel.x,dir.x*s,dt*3);e.vel.z=lerp(e.vel.z,dir.z*s,dt*3)}
     else{e.vel.x*=.9;e.vel.z*=.9}
     if(dist<3.4&&e.atkCd<=0){e.atkCd=1.3;e.state='swipe';e.t=.5;this.g.player.damage(st.dmg(),e.pos)}
     else if(e.t<=0&&dist<16){e.state='telegraph';e.t=.9;e.rig.group.userData.slam=true}
     if(e.hp<e.maxHp*.66&&!e.sum1){e.sum1=true;this._summon(e,3)}
     if(e.hp<e.maxHp*.33&&!e.sum2){e.sum2=true;this._summon(e,4)}
    }else if(e.state==='swipe'){
     if(e.t<=0){e.state='idle';e.t=1.4;e.rig.group.userData.slam=false}
    }else if(e.state==='telegraph'){
     e.vel.x*=.9;e.vel.z*=.9;
     if(e.t<=0){
      e.state='slam';e.t=.6;e.rig.group.userData.slam=false;
      this.g.audio.roar();this.g.shake(.8);
      this.g.particles.burst(e.pos.clone(),30,0xb44cff,8,.7,5);
      this.g.waveRing={pos:e.pos.clone(),r:1,max:16,hit:false};
     }
    }else if(e.state==='slam'){
     if(e.t<=0){e.state='idle';e.t=1.6}
    }
   }
   // física
   e.vel.y-=23*dt;
   e.pos.x+=e.vel.x*dt;e.pos.z+=e.vel.z*dt;e.pos.y+=e.vel.y*dt;
   const g2=heightAt(e.pos.x,e.pos.z);
   if(e.pos.y<=g2){e.pos.y=g2;e.vel.y=0}
   e.rig.group.position.copy(e.pos);
   if(e.kind!=='slime'||e.state==='hop'){
    const hv=Math.hypot(e.vel.x,e.vel.z);
    if(hv>.3){const ty=Math.atan2(e.vel.x,e.vel.z);e.rig.group.rotation.y=ty}
   }
  }
  // onda de choque del jefe
  if(this.g.waveRing){
   const w=this.g.waveRing;w.r+=dt*14;
   if(!w.mesh){
    w.mesh=new THREE.Mesh(new THREE.TorusGeometry(1,.22,6,40),new THREE.MeshBasicMaterial({color:0xd44aff,transparent:true,opacity:.8,depthWrite:false}));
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
  // limpieza + fin de oleada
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
 {id:'anciano',name:'Anciano Miran',role:'quest',x:VILLAGE.x-4,z:VILLAGE.z-6,pal:{coat:0x5a4a7a,hair:0xe8e8e8,beard:0xe8e8e8,scarf:0xd4af37},fixed:true},
 {id:'comerciante',name:'Comerciante Sora',role:'shop',x:VILLAGE.x+10,z:VILLAGE.z+4,pal:{coat:0x8a5a2a,scarf:0x2a8a5a},fixed:true},
 {id:'vigia',name:'Vigia Dohan',role:'guard',x:VILLAGE.x+2,z:VILLAGE.z+18,pal:{coat:0x3a4a6a,scarf:0x8a8a9a},fixed:true},
 {id:'curandera',name:'Curandera Yuki',role:'heal',x:VILLAGE.x-11,z:VILLAGE.z+7,pal:{coat:0xd8e8f0,hair:0x3a2a1a,scarf:0xd46a8a},fixed:true},
 {id:'granjero',name:'Granjero Bo',role:'villager',x:VILLAGE.x+16,z:VILLAGE.z-14,pal:{coat:0x7a6a3a,hair:0x2a2018}},
 {id:'constructor',name:'Constructor Han',role:'villager',x:VILLAGE.x-18,z:VILLAGE.z-12,pal:{coat:0x6a4a3a,hair:0x181820}},
 {id:'nia',name:'Na-yu',role:'villager',x:VILLAGE.x+6,z:VILLAGE.z-20,pal:{coat:0xd46a8a,hair:0x2a1a12,s:.85}},
 {id:'nia2',name:'Jin-woo',role:'villager',x:VILLAGE.x-8,z:VILLAGE.z+20,pal:{coat:0x4a8ad4,hair:0x14141c,s:.9}},
];

export class NPCManager{
 constructor(game){
  this.g=game;this.list=[];
  for(const d of NPC_DEFS){
   const rig=buildHumanoid(Object.assign({s:1},d.pal));
   const pos=new V3(d.x,heightAt(d.x,d.z),d.z);
   rig.group.position.copy(pos);
   game.scene.add(rig.group);game.scene.add(rig.scarf);
   const tag=nameTag(d.name);tag.position.y=2.45;rig.group.add(tag);
   const n={def:d,rig,pos,home:pos.clone(),t:0,dir:null,animT:Math.random()*9};
   if(!d.fixed){const icon=questIcon();icon.position.y=2.9;icon.visible=false;rig.group.add(icon);n.icon=icon}
   this.list.push(n);
  }
 }
 get(id){return this.list.find(n=>n.def.id===id)}
 setIcon(id,show){const n=this.get(id);if(n&&n.icon)n.icon.visible=show}
 update(dt,playerPos){
  for(const n of this.list){
   n.animT+=dt;
   const d=playerPos.distanceTo(n.pos);
   if(!n.def.fixed){
    n.t-=dt;
    if(n.t<=0){n.t=2+Math.random()*4;n.dir=Math.random()<.5?null:new V3(Math.random()-.5,0,Math.random()-.5).normalize()}
    if(n.dir){
     n.pos.x+=n.dir.x*1.6*dt;n.pos.z+=n.dir.z*1.6*dt;
     if(n.pos.distanceTo(n.home)>13)n.dir=n.dir.clone().negate();
     n.rig.group.rotation.y=Math.atan2(n.dir.x,n.dir.z);
    }
    n.pos.y=heightAt(n.pos.x,n.pos.z);
    n.rig.group.position.copy(n.pos);
    n.rig.update(dt,{speed:n.dir?1.6:0,grounded:true,t:n.animT});
   }else{
    n.rig.update(dt,{speed:0,grounded:true,t:n.animT});
    if(d<7){const ty=Math.atan2(playerPos.x-n.pos.x,playerPos.z-n.pos.z);n.rig.group.rotation.y=ty}
   }
   if(n.icon)n.icon.position.y=2.9+Math.sin(n.animT*3)*.08;
  }
 }
 nearest(playerPos,r=3){
  let best=null,bd=r;
  for(const n of this.list){const d=n.pos.distanceTo(playerPos);if(d<bd){bd=d;best=n}}
  return best;
 }
}

export class Drops{
 constructor(game){this.g=game;this.list=[];
  this.goldGeo=new THREE.CylinderGeometry(.16,.16,.05,10);
  this.goldMat=new THREE.MeshLambertMaterial({color:0xffd24a,emissive:0x8a6a10,emissiveIntensity:.6});
  this.itemGeo=new THREE.IcosahedronGeometry(.18,0);
 }
 spawn(pos,kind,item,n){
  const mesh=new THREE.Mesh(kind==='gold'?this.goldGeo:this.itemGeo,kind==='gold'?this.goldMat:new THREE.MeshLambertMaterial({color:ITEM_COLORS[item]||0xffffff,emissive:ITEM_COLORS[item]||0xffffff,emissiveIntensity:.35}));
  mesh.position.copy(pos).add(new V3((Math.random()-.5),.3,(Math.random()-.5)));
  this.g.scene.add(mesh);
  this.list.push({mesh,pos:mesh.position,vel:new V3((Math.random()-.5)*3,4+Math.random()*2,(Math.random()-.5)*3),kind,item,n,t:0});
 }
 update(dt,playerPos){
  for(const d of this.list){
   d.t+=dt;d.vel.y-=14*dt;
   d.pos.addScaledVector(d.vel,dt);
   const gh=heightAt(d.pos.x,d.pos.z);
   if(d.pos.y<gh+.15){d.pos.y=gh+.15;d.vel.y*=-.35;d.vel.x*=.7;d.vel.z*=.7}
   d.mesh.rotation.y+=dt*3;
   const toP=playerPos.clone().add(new V3(0,1,0)).sub(d.pos);
   const dist=toP.length();
   if(dist<3){d.pos.addScaledVector(toP.normalize(),dt*(9-dist)*2.4)}
   if(dist<.9){d.got=true;this.g.collectDrop(d)}
  }
  this.list=this.list.filter(d=>{if(d.got){this.g.scene.remove(d.mesh)}return !d.got});
 }
}
export const ITEM_COLORS={madera:0x8a6a48,piedra:0x8f8f96,arena:0xd8c491,carbon:0x3a3a42,cristal:0x66e8ff,gel:0x7fd48a,pelo:0x9a9aa8,carne:0xd47a6a,bayas:0xc44a8a,poc_vida:0xe5484d,poc_mana:0x4d9fff,bomba:0xb44cff,filtro:0x9ad8b8};

export class Projectiles{
 constructor(game){this.g=game;this.list=[];
  this.geo=new THREE.SphereGeometry(.16,8,6);
  this.mat=new THREE.MeshBasicMaterial({color:0x9ff4ff});
  this.glowTex=null;
 }
 fire(from,dir,dmg,bomb=false){
  const m=new THREE.Mesh(this.geo,bomb?new THREE.MeshBasicMaterial({color:0xd49aff}):this.mat);
  m.position.copy(from);this.g.scene.add(m);
  this.list.push({mesh:m,vel:dir.clone().normalize().multiplyScalar(bomb?17:27),dmg,t:0,bomb});
  this.g.particles.burst(from,5,0x9ff4ff,2,.3,0);
 }
 _boom(pos){
  this.g.particles.burst(pos,34,0xd49aff,8,.8,5);
  this.g.shake(.5);this.g.audio.hit();
  for(const e of this.g.enemies.list){
   if(e.dead)continue;
   const c=e.pos.clone().add(new V3(0,e.radius,0));
   if(c.distanceTo(pos)<5)this.g.enemies.damage(e,42,c.clone().sub(pos).setY(0).normalize());
  }
 }
 update(dt){
  for(const p of this.list){
   p.t+=dt;
   if(p.bomb)p.vel.y-=14*dt;
   this.g.particles.burst(p.mesh.position,1,p.bomb?0xd49aff:0x66ddee,.4,.25,0);
   // subpasos: evita que el proyectil atraviese enemigos a FPS bajos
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
     if(pos.distanceTo(c)<e.radius+.4){
      p.hit=true;
      if(p.bomb)this._boom(pos.clone());
      else this.g.enemies.damage(e,p.dmg,p.vel.clone().setY(0).normalize());
      break;
     }
    }
   }
   if(!p.hit&&p.t>1.6){p.hit=true;if(p.bomb)this._boom(p.mesh.position.clone())}
  }
  this.list=this.list.filter(p=>{if(p.hit)this.g.scene.remove(p.mesh);return !p.hit});
 }
}