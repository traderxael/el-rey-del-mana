// Personajes 3D procedurales (riges con animación) — sin modelos externos.
import * as THREE from 'three';
import {clamp,lerp} from './noise.js';

function lam(c,opts){return new THREE.MeshLambertMaterial(Object.assign({color:c},opts||{}))}

export function buildHumanoid(o={}){
 const P=Object.assign({skin:0xe8b48c,hair:0x17171f,coat:0x2a3350,pants:0x1c2233,scarf:0xd43a2f,shoes:0x20202a,s:1,beard:0},o);
 const g=new THREE.Group();const s=P.s;
 const mSkin=lam(P.skin),mHair=lam(P.hair),mCoat=lam(P.coat),mPants=lam(P.pants),mScarf=lam(P.scarf),mShoe=lam(P.shoes);
 const mats=[mSkin,mHair,mCoat,mPants,mScarf,mShoe];
 const add=(mesh,x,y,z)=>{mesh.position.set(x,y,z);g.add(mesh);return mesh};
 const torso=add(new THREE.Mesh(new THREE.BoxGeometry(.5*s,.66*s,.28*s),mCoat),0,1.28*s,0);
 add(new THREE.Mesh(new THREE.BoxGeometry(.52*s,.3*s,.3*s),mCoat),0,.92*s,0); // falda del abrigo
 const head=add(new THREE.Mesh(new THREE.BoxGeometry(.34*s,.36*s,.32*s),mSkin),0,1.82*s,0);
 add(new THREE.Mesh(new THREE.BoxGeometry(.38*s,.2*s,.36*s),mHair),0,1.99*s,0);
 add(new THREE.Mesh(new THREE.BoxGeometry(.36*s,.3*s,.12*s),mHair),0,1.8*s,-.16*s);
 if(P.beard){add(new THREE.Mesh(new THREE.BoxGeometry(.3*s,.22*s,.1*s),lam(P.beard)),0,1.68*s,.15*s)}
 const eyeG=new THREE.BoxGeometry(.05*s,.06*s,.02*s),eyeM=lam(0x14141c);
 add(new THREE.Mesh(eyeG,eyeM),-.08*s,1.84*s,.165*s);add(new THREE.Mesh(eyeG,eyeM),.08*s,1.84*s,.165*s);
 // brazos con pivote en el hombro
 const armG=new THREE.BoxGeometry(.14*s,.58*s,.16*s);armG.translate(0,-.26*s,0);
 const armL=new THREE.Mesh(armG,mCoat);armL.position.set(-.33*s,1.52*s,0);g.add(armL);
 const armR=new THREE.Mesh(armG,mCoat);armR.position.set(.33*s,1.52*s,0);g.add(armR);
 // piernas con pivote en la cadera
 const legG=new THREE.BoxGeometry(.16*s,.62*s,.18*s);legG.translate(0,-.31*s,0);
 const legL=new THREE.Mesh(legG,mPants);legL.position.set(-.13*s,.94*s,0);g.add(legL);
 const legR=new THREE.Mesh(legG,mPants);legR.position.set(.13*s,.94*s,0);g.add(legR);
 add(new THREE.Mesh(new THREE.BoxGeometry(.17*s,.12*s,.26*s),mShoe),-.13*s,.06*s,.03*s);
 add(new THREE.Mesh(new THREE.BoxGeometry(.17*s,.12*s,.26*s),mShoe),.13*s,.06*s,.03*s);
 // bufanda: cuello + estela que ondea
 add(new THREE.Mesh(new THREE.BoxGeometry(.4*s,.12*s,.34*s),mScarf),0,1.6*s,0);
 const scarf=new THREE.Group();const segs=[];
 for(let i=0;i<7;i++){const m=new THREE.Mesh(new THREE.BoxGeometry(.15*s,.09*s,.05*s),mScarf);segs.push(m);scarf.add(m)}
 const rig={group:g,head,armL,armR,legL,legR,torso,scarf,segs,mats,hist:[],phase:0,deadT:-1,castT:0};
 const neck=new THREE.Vector3();
 rig.update=(dt,anim={})=>{
  const speed=anim.speed||0,mv=clamp(speed/5.2,0,1.5);
  rig.phase+=dt*(4.2+speed*1.7);
  const t=rig.phase;
  if(rig.deadT>=0){ // muerte: cae hacia atrás
   rig.deadT=Math.min(1,rig.deadT+dt*2.2);
   g.rotation.x=lerp(g.rotation.x,-Math.PI/2,rig.deadT*.2+.06);
   g.position.y=lerp(g.position.y,g.userData.baseY||g.position.y,-.02);
   return;
  }
  const sw=Math.sin(t)*.78*mv;
  legL.rotation.x=sw;legR.rotation.x=-sw;
  armL.rotation.x=-sw*.8;armR.rotation.x=sw*.8;
  armL.rotation.z=.06;armR.rotation.z=-.06;
  if(!anim.grounded){legL.rotation.x=-.55;legR.rotation.x=.3;armL.rotation.x=-.4;armR.rotation.x=-.4}
  if(anim.cast>0){armR.rotation.x=lerp(armR.rotation.x,-2.25,.4);armR.rotation.z=-.35;armL.rotation.x=lerp(armL.rotation.x,.5,.2)}
  if(mv<.05){torso.scale.y=1+Math.sin(anim.t*2.1)*.02;head.position.y=1.82*s+Math.sin(anim.t*2.1)*.008}
  // estela de la bufanda
  neck.set(0,1.6*s,-.14*s);g.localToWorld(neck);rig.hist.push(neck.clone());
  if(rig.hist.length>44)rig.hist.shift();
  for(let i=0;i<segs.length;i++){
   const h=rig.hist[Math.max(0,rig.hist.length-1-i*5)]||neck;
   segs[i].position.copy(h);
   segs[i].position.x+=Math.sin(anim.t*5+i*.9)*.028*mv;
   segs[i].position.y-=.02+i*.012;
   segs[i].rotation.z=Math.sin(anim.t*4+i)*.3*mv;
  }
 };
 rig.flash=(v)=>{for(const m of mats){m.emissive.setRGB(v*.5,v*.06,v*.06)}};
 rig.die=()=>{rig.deadT=0;g.userData.baseY=g.position.y};
 return rig;
}

export function buildSlime(tier=1){
 const colors=[0x6fd48a,0x5ab8e8,0xe86a5a,0xb46ae8,0xe8c45a];
 const g=new THREE.Group();
 const body=new THREE.Mesh(new THREE.SphereGeometry(.62,14,11),new THREE.MeshPhongMaterial({color:colors[(tier-1)%colors.length],transparent:true,opacity:.88,shininess:90}));
 body.position.y=.55;body.scale.y=.82;g.add(body);
 const core=new THREE.Mesh(new THREE.SphereGeometry(.26,10,8),lam(0x113322,{emissive:colors[(tier-1)%colors.length],emissiveIntensity:.5}));
 core.position.y=.5;g.add(core);
 const eyeM=lam(0xffffff),pupM=lam(0x101018);
 for(const sx of [-1,1]){
  const e=new THREE.Mesh(new THREE.SphereGeometry(.09,8,6),eyeM);e.position.set(.2*sx,.72,.48);g.add(e);
  const p=new THREE.Mesh(new THREE.SphereGeometry(.045,6,5),pupM);p.position.set(.2*sx,.72,.55);g.add(p);
 }
 const rig={group:g,body,core,phase:Math.random()*9,
  update(dt,a={}){
   rig.phase+=dt*3;
   const sq=a.land?1:0;
   body.scale.y=lerp(body.scale.y,.82+(a.hop?.18*Math.sin(rig.phase*2):0)-sq*.25,.25);
   body.scale.x=body.scale.z=lerp(body.scale.x,1+sq*.22,.25);
   core.position.y=.5+Math.sin(rig.phase)*0.04;
  }};
 return rig;
}

export function buildWolf(tier=1){
 const g=new THREE.Group();
 const col=[0x8a8a96,0x6a6a78,0x9a8a7a,0x4a4a58,0xb0b0bc][(tier-1)%5];
 const m=lam(col),md=lam(0x2a2a32);
 const body=new THREE.Mesh(new THREE.BoxGeometry(.5,.42,.95),m);body.position.y=.62;g.add(body);
 const head=new THREE.Mesh(new THREE.BoxGeometry(.34,.3,.4),m);head.position.set(0,.78,.6);g.add(head);
 const snout=new THREE.Mesh(new THREE.BoxGeometry(.18,.16,.2),md);snout.position.set(0,.7,.86);g.add(snout);
 const eyeM=lam(0xffd24a,{emissive:0xff9a1a,emissiveIntensity:.8});
 for(const sx of [-1,1]){const e=new THREE.Mesh(new THREE.BoxGeometry(.06,.05,.02),eyeM);e.position.set(.1*sx,.84,.8);g.add(e);
  const ear=new THREE.Mesh(new THREE.ConeGeometry(.08,.2,4),m);ear.position.set(.11*sx,.98,.5);g.add(ear)}
 const tail=new THREE.Mesh(new THREE.BoxGeometry(.1,.1,.4),m);tail.position.set(0,.7,-.6);tail.rotation.x=.5;g.add(tail);
 const legG=new THREE.BoxGeometry(.12,.42,.12);legG.translate(0,-.21,0);
 const legs=[];
 for(const [lx,lz] of [[-.17,.32],[.17,.32],[-.17,-.32],[.17,-.32]]){
  const l=new THREE.Mesh(legG,m);l.position.set(lx,.44,lz);g.add(l);legs.push(l);
 }
 const rig={group:g,legs,phase:0,
  update(dt,a={}){
   rig.phase+=dt*(2+(a.speed||0)*2.2);
   const sw=Math.sin(rig.phase)*.6*clamp((a.speed||0)/4,0,1);
   legs[0].rotation.x=sw;legs[3].rotation.x=sw;legs[1].rotation.x=-sw;legs[2].rotation.x=-sw;
   tail.rotation.y=Math.sin(rig.phase*1.4)*.3;
  }};
 return rig;
}

export function buildBoss(){
 const g=new THREE.Group();
 const mRobe=lam(0x161022,{emissive:0x2a0a4a,emissiveIntensity:.35});
 const robe=new THREE.Mesh(new THREE.CylinderGeometry(.5,1.5,2.8,9),mRobe);robe.position.y=1.4;g.add(robe);
 const head=new THREE.Mesh(new THREE.SphereGeometry(.52,12,10),lam(0x0d0a16));head.position.y=3.1;g.add(head);
 const eyeM=lam(0xb44cff,{emissive:0xb44cff,emissiveIntensity:2});
 const eyes=[];
 for(const sx of [-1,1]){const e=new THREE.Mesh(new THREE.SphereGeometry(.09,8,6),eyeM);e.position.set(.18*sx,3.18,.42);g.add(e);eyes.push(e)}
 const armG=new THREE.BoxGeometry(.26,1.5,.26);armG.translate(0,-.75,0);
 const armL=new THREE.Mesh(armG,mRobe);armL.position.set(-.72,2.6,0);g.add(armL);
 const armR=new THREE.Mesh(armG,mRobe);armR.position.set(.72,2.6,0);g.add(armR);
 for(const sx of [-1,1]){const sp=new THREE.Mesh(new THREE.ConeGeometry(.22,.7,5),lam(0x2a1a4a,{emissive:0x6a2aaa,emissiveIntensity:.6}));sp.position.set(.55*sx,2.85,0);sp.rotation.z=-.5*sx;g.add(sp)}
 const aura=new THREE.Mesh(new THREE.TorusGeometry(1.7,.06,6,32),new THREE.MeshBasicMaterial({color:0x9a4aff,transparent:true,opacity:.55}));
 aura.rotation.x=Math.PI/2;aura.position.y=.2;g.add(aura);
 const rig={group:g,armL,armR,eyes,aura,eyeM,phase:0,
  update(dt,a={}){
   rig.phase+=dt*(a.enraged?5:2.4);
   armL.rotation.x=Math.sin(rig.phase)*.3-(a.slam?1.9:0);
   armR.rotation.x=-Math.sin(rig.phase)*.3-(a.slam?1.9:0);
   if(a.slam){armL.rotation.x=-2.4;armR.rotation.x=-2.4}
   aura.rotation.z+=dt*.8;aura.scale.setScalar(1+Math.sin(rig.phase*2)*.06);
   eyeM.emissiveIntensity=1.6+Math.sin(rig.phase*3)*.7+(a.enraged?1.4:0);
   g.position.y=(g.userData.baseY||0)+Math.sin(rig.phase*.8)*.12;
  }};
 return rig;
}

export function nameTag(text,scale=1){
 const c=document.createElement('canvas');c.width=256;c.height=64;
 const x=c.getContext('2d');x.font='bold 30px "Segoe UI",sans-serif';x.textAlign='center';x.textBaseline='middle';
 x.lineWidth=5;x.strokeStyle='rgba(0,0,0,.85)';x.strokeText(text,128,32);x.fillStyle='#fff';x.fillText(text,128,32);
 const tex=new THREE.CanvasTexture(c);
 const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:tex,transparent:true,depthWrite:false}));
 sp.scale.set(1.9*scale,.48*scale,1);return sp;
}

export function questIcon(){
 const c=document.createElement('canvas');c.width=64;c.height=64;const x=c.getContext('2d');
 x.fillStyle='#ffd24a';x.strokeStyle='#7a5a00';x.lineWidth=4;
 x.beginPath();x.arc(32,32,26,0,7);x.fill();x.stroke();
 x.fillStyle='#5a3a00';x.font='bold 40px serif';x.textAlign='center';x.fillText('!',32,46);
 const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(c),transparent:true,depthWrite:false}));
 sp.scale.set(.55,.55,1);return sp;
}