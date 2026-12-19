// Personajes y criaturas 3D procedurales estilo anime cel-shaded (sin modelos externos).
// Riges articulados con hombros/codos/caderas/rodillas, contornos inverted-hull, sombra de contacto,
// rostros procedurales, cabello en capas, armas/props de oficio, montura y planeador.
import * as THREE from 'three';
import {clamp,lerp} from './noise.js';
import {toon,addOutline,contactShadow,faceTex} from './style.js';

function part(geo,mat,ol=.022){
 const m=new THREE.Mesh(geo,mat);
 m.castShadow=true;
 if(ol>0)addOutline(m,ol,0x1a152a);
 return m;
}

export function buildHumanoid(o={}){
 const P=Object.assign({
  skin:0xf3c8a6,hair:0x1b1c2a,coat:0x1f314d,trim:0xd4af37,pants:0x1b2232,
  scarf:0xd93832,shoes:0x241d26,s:1,beard:0,role:'villager',
  eyeCol:'#2e77b8',hairStyle:'hero',armor:false,hat:'',weapon:'',cape:false,
  blush:false,stern:false,old:false,female:false
 },o);
 const g=new THREE.Group();const s=P.s;
 const mSkin=toon(P.skin),mHair=toon(P.hair),mCoat=toon(P.coat),mTrim=toon(P.trim),
       mPants=toon(P.pants),mScarf=toon(P.scarf),mShoe=toon(P.shoes),
       mMetal=toon(0xaab6cc,{emissive:0x182236,emissiveIntensity:.2}),
       mDark=toon(0x2a2434),
       mGlow=toon(0x7af0ff,{emissive:0x32c8ee,emissiveIntensity:1.1}),
       mGold=toon(0xffd24a,{emissive:0x8a5a08,emissiveIntensity:.35});
 const mats=[mSkin,mHair,mCoat,mPants,mScarf,mShoe];
 const baseEm=mats.map(m=>m.emissive.clone());

 // sombra de contacto en el suelo
 const shadow=contactShadow(.58*s);g.add(shadow);

 // cuerpo con pivote para inclinación al correr/lanzar
 const body=new THREE.Group();g.add(body);

 // --- piernas con cadera y rodilla ---
 const buildLeg=(side)=>{
  const hip=new THREE.Group();hip.position.set(side*.13*s,.94*s,0);body.add(hip);
  const thigh=part(new THREE.CapsuleGeometry(.082*s,.28*s,5,10),mPants,.016);
  thigh.position.y=-.21*s;hip.add(thigh);
  const knee=new THREE.Group();knee.position.set(0,-.42*s,0);hip.add(knee);
  const shin=part(new THREE.CapsuleGeometry(.068*s,.24*s,5,10),P.armor?mMetal:mPants,.015);
  shin.position.y=-.18*s;knee.add(shin);
  // bota estilizada con puño
  const cuff=part(new THREE.CylinderGeometry(.088*s,.078*s,.11*s,10),mShoe,.014);
  cuff.position.y=-.29*s;knee.add(cuff);
  const boot=part(new THREE.BoxGeometry(.14*s,.11*s,.25*s),mShoe,.014);
  boot.position.set(0,-.44*s,.045*s);knee.add(boot);
  const tip=part(new THREE.SphereGeometry(.07*s,8,6),mShoe,.012);
  tip.scale.set(1,.72,1.2);tip.position.set(0,-.45*s,.155*s);knee.add(tip);
  return {hip,knee};
 };
 const legL=buildLeg(-1),legR=buildLeg(1);

 // --- pelvis + cinturón + bolsita ---
 const pelvis=part(new THREE.CylinderGeometry((P.female?.19:.21)*s,(P.female?.21:.2)*s,.22*s,12),mPants,.018);
 pelvis.position.y=.96*s;body.add(pelvis);
 const belt=part(new THREE.CylinderGeometry(.228*s,.228*s,.075*s,12),mDark,.012);
 belt.position.y=1.03*s;body.add(belt);
 const buckle=part(new THREE.BoxGeometry(.09*s,.08*s,.04*s),mGold,.008);
 buckle.position.set(0,1.03*s,.225*s);body.add(buckle);
 const pouch=part(new THREE.BoxGeometry(.11*s,.12*s,.08*s),toon(0x6b4528),.01);
 pouch.position.set(.21*s,.99*s,.06*s);pouch.rotation.z=-.12;body.add(pouch);

 // faldones divididos del abrigo (se mueven al correr)
 const skirtF=new THREE.Group();skirtF.position.set(0,1.02*s,.14*s);body.add(skirtF);
 const sfMesh=part(new THREE.BoxGeometry(.36*s,.38*s,.055*s),mCoat,.014);sfMesh.position.y=-.19*s;
 if(P.female)sfMesh.scale.set(1.18,1.1,1.3);
 skirtF.add(sfMesh);
 const skirtB=new THREE.Group();skirtB.position.set(0,1.02*s,-.14*s);body.add(skirtB);
 const sbMesh=part(new THREE.BoxGeometry(.42*s,.46*s,.055*s),mCoat,.015);sbMesh.position.y=-.23*s;skirtB.add(sbMesh);
 const trimB=part(new THREE.BoxGeometry(.43*s,.05*s,.065*s),mTrim,.008);trimB.position.y=-.43*s;skirtB.add(trimB);

 // --- torso esculpido + cuello ---
 const torso=new THREE.Group();torso.position.set(0,1.04*s,0);body.add(torso);
 const chest=part(new THREE.CylinderGeometry((P.female?.21:.245)*s,(P.female?.16:.195)*s,.52*s,12),mCoat,.02);
 chest.scale.set(1.06,1,.74);chest.position.y=.26*s;torso.add(chest);
 // detalle frontal / chaleco / coraza
 if(P.armor){
  const plate=part(new THREE.BoxGeometry(.38*s,.34*s,.22*s),mMetal,.016);
  plate.position.set(0,.34*s,.06*s);torso.add(plate);
  const crest=part(new THREE.OctahedronGeometry(.065*s,0),mGold,.008);
  crest.position.set(0,.36*s,.19*s);torso.add(crest);
 }else{
  const vest=part(new THREE.BoxGeometry(.14*s,.46*s,.05*s),mTrim,.008);
  vest.position.set(0,.28*s,.18*s);torso.add(vest);
  const shirt=part(new THREE.BoxGeometry(.2*s,.16*s,.06*s),toon(0xecf2ff),.006);
  shirt.position.set(0,.44*s,.16*s);torso.add(shirt);
 }
 // cuello + bufanda
 const neckM=part(new THREE.CylinderGeometry(.075*s,.085*s,.16*s,10),mSkin,.012);
 neckM.position.y=.56*s;torso.add(neckM);
 const scarfCollar=part(new THREE.TorusGeometry(.165*s,.058*s,8,16),mScarf,.014);
 scarfCollar.rotation.x=Math.PI/2;scarfCollar.position.y=.55*s;torso.add(scarfCollar);

 // --- brazos con hombro, codo y mano ---
 const buildArm=(side)=>{
  const sh=new THREE.Group();sh.position.set(side*(P.female?.26:.295)*s,.47*s,0);torso.add(sh);
  if(P.armor||P.role==='hero'||P.role==='guard'){
   const pauld=part(new THREE.SphereGeometry(.125*s,10,8,0,Math.PI*2,0,Math.PI*.6),P.armor?mMetal:mCoat,.016);
   pauld.position.set(side*.02*s,.03*s,0);pauld.rotation.z=-side*.35;sh.add(pauld);
   const r=part(new THREE.TorusGeometry(.115*s,.018*s,6,12),mTrim,.008);
   r.position.set(side*.02*s,.015*s,0);r.rotation.x=Math.PI/2;r.rotation.y=side*.3;sh.add(r);
  }
  const upper=part(new THREE.CapsuleGeometry(.066*s,.22*s,5,10),mCoat,.015);
  upper.position.y=-.16*s;sh.add(upper);
  const elbow=new THREE.Group();elbow.position.set(0,-.29*s,0);sh.add(elbow);
  const fore=part(new THREE.CapsuleGeometry(.056*s,.2*s,5,10),P.armor?mMetal:mCoat,.014);
  fore.position.y=-.13*s;elbow.add(fore);
  const cuff=part(new THREE.CylinderGeometry(.065*s,.06*s,.075*s,8),mTrim,.008);
  cuff.position.y=-.24*s;elbow.add(cuff);
  const hand=part(new THREE.SphereGeometry(.055*s,8,6),mSkin,.01);
  hand.position.y=-.29*s;elbow.add(hand);
  const hold=new THREE.Group();hold.position.set(0,-.29*s,.05*s);elbow.add(hold);
  return {sh,elbow,hold};
 };
 const armL=buildArm(-1),armR=buildArm(1);

 // --- cabeza anime + rostro + cabello en capas ---
 const head=new THREE.Group();head.position.set(0,.77*s,0);torso.add(head);
 const skull=part(new THREE.SphereGeometry(.205*s,16,14),mSkin,.02);
 skull.scale.set(.96,1.02,.96);head.add(skull);
 // orejas
 for(const sx of [-1,1]){
  const ear=part(new THREE.SphereGeometry(.042*s,6,6),mSkin,.008);
  ear.position.set(sx*.195*s,-.01*s,-.01*s);ear.scale.set(.55,1,.75);head.add(ear);
 }
 // rostro procedural curvado sobre el frente (+Z)
 const fTex=faceTex({eyeCol:P.eyeCol,browCol:P.old?'#dcdce4':'#191626',blush:P.blush,stern:P.stern,old:P.old});
 const faceGeo=new THREE.SphereGeometry(.209*s,16,12,-Math.PI*.3+Math.PI/2,Math.PI*.6,Math.PI*.24,Math.PI*.56);
 const faceMesh=new THREE.Mesh(faceGeo,new THREE.MeshBasicMaterial({map:fTex,transparent:true,depthWrite:false}));
 faceMesh.scale.set(.96,1.02,.97);
 faceMesh.position.z=.004*s;
 head.add(faceMesh);

 // cabello estilizado
 const hairGroup=new THREE.Group();head.add(hairGroup);
 const cap=part(new THREE.SphereGeometry(.216*s,14,12,0,Math.PI*2,0,Math.PI*.62),mHair,.018);
 cap.rotation.x=-.12;cap.position.y=.015*s;hairGroup.add(cap);
 // mechones traseros
 for(let i=-2;i<=2;i++){
  const sp=part(new THREE.ConeGeometry(.075*s,.26*s,6),mHair,.012);
  sp.position.set(i*.072*s,-.04*s,-.165*s);
  sp.rotation.x=Math.PI*.78;sp.rotation.z=i*.14;
  hairGroup.add(sp);
 }
 // flequillo anime
 for(let i=-2;i<=2;i++){
  const bk=part(new THREE.ConeGeometry(.052*s,.17*s,5),mHair,.009);
  bk.position.set(i*.062*s,.1*s,.175*s);
  bk.rotation.x=Math.PI*.78;bk.rotation.z=-i*.18+(P.hairStyle==='hero'?-.15:0);
  hairGroup.add(bk);
 }
 if(P.hairStyle==='hero'||P.hairStyle==='spiky'){
  for(const [x,y,z,rx,rz] of [[0,.23,.05,-.55,.15],[-.12,.21,.02,-.35,.6],[.12,.2,.0,-.45,-.55],[0,.21,-.1,-.85,0]]){
   const spike=part(new THREE.ConeGeometry(.065*s,.22*s,5),mHair,.01);
   spike.position.set(x*s,y*s,z*s);spike.rotation.set(rx,0,rz);hairGroup.add(spike);
  }
 }else if(P.hairStyle==='ponytail'){
  const tail=part(new THREE.ConeGeometry(.075*s,.38*s,7),mHair,.012);
  tail.position.set(0,.02*s,-.24*s);tail.rotation.x=Math.PI*.82;hairGroup.add(tail);
  const ribbon=part(new THREE.TorusGeometry(.055*s,.018*s,6,10),mScarf,.007);
  ribbon.position.set(0,.1*s,-.2*s);hairGroup.add(ribbon);
 }else if(P.hairStyle==='long'){
  const back=part(new THREE.BoxGeometry(.34*s,.38*s,.1*s),mHair,.014);
  back.position.set(0,-.12*s,-.16*s);hairGroup.add(back);
 }else if(P.hairStyle==='bob'){
  for(const sx of [-1,1]){
   const lock=part(new THREE.CapsuleGeometry(.055*s,.2*s,4,8),mHair,.01);
   lock.position.set(sx*.19*s,-.07*s,.02*s);lock.rotation.z=-sx*.12;hairGroup.add(lock);
  }
 }
 // barba
 if(P.beard){
  const bm=toon(P.beard);
  const bd=part(new THREE.ConeGeometry(.14*s,.28*s,7),bm,.012);
  bd.rotation.x=Math.PI;bd.position.set(0,-.2*s,.11*s);head.add(bd);
 }
 // corona real (oculta hasta coronarse para el héroe)
 const crown=new THREE.Group();
 const cBand=part(new THREE.CylinderGeometry(.195*s,.185*s,.08*s,12),mGold,.01);
 crown.add(cBand);
 for(let i=0;i<6;i++){
  const a=i/6*Math.PI*2;
  const pt=part(new THREE.ConeGeometry(.04*s,.11*s,4),mGold,.006);
  pt.position.set(Math.cos(a)*.185*s,.08*s,Math.sin(a)*.185*s);crown.add(pt);
 }
 const cGem=new THREE.Mesh(new THREE.OctahedronGeometry(.042*s,0),mGlow);
 cGem.position.set(0,.03*s,.2*s);crown.add(cGem);
 crown.position.y=.17*s;crown.visible=false;head.add(crown);

 // --- sombreros / accesorios ---
 if(P.hat==='straw'){
  const brim=part(new THREE.CylinderGeometry(.38*s,.4*s,.035*s,16),toon(0xdfbe72),.012);
  brim.position.y=.15*s;head.add(brim);
  const top=part(new THREE.CylinderGeometry(.18*s,.23*s,.14*s,12),toon(0xd2aa58),.012);
  top.position.y=.22*s;head.add(top);
  const band=part(new THREE.CylinderGeometry(.22*s,.225*s,.035*s,12),mScarf,.006);
  band.position.y=.175*s;head.add(band);
 }else if(P.hat==='helm'){
  const dome=part(new THREE.SphereGeometry(.23*s,12,10,0,Math.PI*2,0,Math.PI*.56),mMetal,.016);
  dome.position.y=.04*s;head.add(dome);
  const crest=part(new THREE.BoxGeometry(.05*s,.12*s,.28*s),mScarf,.01);
  crest.position.set(0,.26*s,-.02*s);head.add(crest);
 }else if(P.hat==='goggles'){
  const strap=part(new THREE.TorusGeometry(.21*s,.022*s,6,18),toon(0x4e3222),.006);
  strap.rotation.x=Math.PI/2;strap.position.set(0,.12*s,0);head.add(strap);
  for(const sx of [-1,1]){
   const lens=part(new THREE.CylinderGeometry(.065*s,.065*s,.05*s,10),mGold,.008);
   lens.rotation.x=Math.PI/2;lens.position.set(sx*.095*s,.135*s,.2*s);head.add(lens);
   const gl=new THREE.Mesh(new THREE.CylinderGeometry(.045*s,.045*s,.055*s,10),mGlow);
   gl.rotation.x=Math.PI/2;gl.position.set(sx*.095*s,.135*s,.205*s);head.add(gl);
  }
 }else if(P.hat==='wizard'){
  const brim=part(new THREE.CylinderGeometry(.32*s,.34*s,.035*s,16),mCoat,.012);
  brim.position.y=.16*s;head.add(brim);
  const cone=part(new THREE.ConeGeometry(.2*s,.45*s,10),mCoat,.014);
  cone.position.set(0,.37*s,-.03*s);cone.rotation.x=-.15;head.add(cone);
 }else if(P.hat==='bandana'){
  const band=part(new THREE.TorusGeometry(.212*s,.032*s,6,16),mScarf,.008);
  band.rotation.x=Math.PI/2;band.position.y=.1*s;head.add(band);
 }

 // --- mochila del comerciante ---
 if(P.role==='shop'){
  const pack=part(new THREE.BoxGeometry(.42*s,.48*s,.28*s),toon(0x6e4726),.016);
  pack.position.set(0,.32*s,-.24*s);torso.add(pack);
  const roll=part(new THREE.CylinderGeometry(.09*s,.09*s,.46*s,10),toon(0x3a6a4a),.01);
  roll.rotation.z=Math.PI/2;roll.position.set(0,.58*s,-.24*s);torso.add(roll);
 }

 // --- arma / accesorio de mano derecha ---
 let weaponRing=null,weaponOrb=null;
 if(P.weapon==='mana_staff'){
  // Báculo-Llave de ingeniería mágica de Han Jiho
  const st=new THREE.Group();
  const shaft=part(new THREE.CylinderGeometry(.026*s,.032*s,1.55*s,8),mDark,.01);
  shaft.position.y=.1*s;st.add(shaft);
  const ring=new THREE.Mesh(new THREE.TorusGeometry(.16*s,.024*s,6,16),mGold);
  ring.position.y=.92*s;st.add(ring);weaponRing=ring;
  const orb=new THREE.Mesh(new THREE.OctahedronGeometry(.11*s,0),mGlow);
  orb.position.y=.92*s;st.add(orb);weaponOrb=orb;
  st.rotation.x=Math.PI*.48;st.position.set(0,0,.04*s);
  armR.hold.add(st);
 }else if(P.weapon==='elder_staff'){
  const shaft=part(new THREE.CylinderGeometry(.03*s,.036*s,1.85*s,7),toon(0x5c3c22),.01);
  shaft.position.y=.22*s;armR.hold.add(shaft);
  const orb=new THREE.Mesh(new THREE.SphereGeometry(.12*s,10,8),mGold);
  orb.position.y=1.18*s;armR.hold.add(orb);weaponOrb=orb;
 }else if(P.weapon==='halberd'){
  const pole=part(new THREE.CylinderGeometry(.025*s,.025*s,2.1*s,7),toon(0x5a3a22),.01);
  pole.position.y=.35*s;armR.hold.add(pole);
  const blade=part(new THREE.BoxGeometry(.04*s,.38*s,.22*s),mMetal,.01);
  blade.position.set(0,1.28*s,.08*s);armR.hold.add(blade);
  const shd=part(new THREE.BoxGeometry(.42*s,.62*s,.07*s),toon(0x284b7a),.014);
  const shRim=part(new THREE.BoxGeometry(.46*s,.07*s,.09*s),mGold,.006);shRim.position.y=.28*s;shd.add(shRim);
  shd.rotation.y=Math.PI/2;shd.position.set(-.08*s,0,.06*s);armL.hold.add(shd);
 }else if(P.weapon==='heal_staff'){
  const shaft=part(new THREE.CylinderGeometry(.024*s,.028*s,1.65*s,7),toon(0xf2dce4),.008);
  shaft.position.y=.18*s;armR.hold.add(shaft);
  const fl=new THREE.Mesh(new THREE.OctahedronGeometry(.11*s,0),toon(0xff84b8,{emissive:0xff4488,emissiveIntensity:.8}));
  fl.position.y=1.05*s;armR.hold.add(fl);weaponOrb=fl;
 }else if(P.weapon==='hammer'){
  const handle=part(new THREE.CylinderGeometry(.032*s,.036*s,.9*s,7),toon(0x5a3820),.01);
  handle.position.y=.15*s;armR.hold.add(handle);
  const headM=part(new THREE.BoxGeometry(.22*s,.24*s,.44*s),mMetal,.014);
  headM.position.y=.55*s;armR.hold.add(headM);
  armR.hold.rotation.x=Math.PI*.35;
 }else if(P.weapon==='lantern'){
  const lan=new THREE.Mesh(new THREE.OctahedronGeometry(.12*s,0),toon(0xffde7a,{emissive:0xffaa2a,emissiveIntensity:1.1}));
  lan.position.y=-.14*s;armL.hold.add(lan);
 }else if(P.weapon==='blueprint'){
  const board=part(new THREE.BoxGeometry(.26*s,.34*s,.03*s),toon(0x9a6d3a),.008);
  const paper=new THREE.Mesh(new THREE.PlaneGeometry(.22*s,.28*s),new THREE.MeshBasicMaterial({color:0xd8f0ff,side:THREE.DoubleSide}));
  paper.position.z=.02*s;board.add(paper);
  board.rotation.x=-.6;board.position.set(0,.04*s,.08*s);armL.hold.add(board);
 }else if(P.weapon==='hoe'){
  const h=part(new THREE.CylinderGeometry(.024*s,.024*s,1.5*s,6),toon(0x6e4a2a),.008);
  h.position.y=.15*s;armR.hold.add(h);
  const bl=part(new THREE.BoxGeometry(.22*s,.04*s,.12*s),mMetal,.008);
  bl.position.set(0,.88*s,.06*s);armR.hold.add(bl);
 }else if(P.weapon==='book'){
  const bk=part(new THREE.BoxGeometry(.22*s,.28*s,.07*s),toon(0x4b2a78),.01);
  bk.position.set(0,.06*s,.1*s);bk.rotation.x=-.7;armL.hold.add(bk);
 }

 // --- bufanda / capa ondeante en espacio de mundo ---
 const scarf=new THREE.Group();const segs=[];
 const segCount=P.cape?8:9;
 for(let i=0;i<segCount;i++){
  const w=(P.cape?(.42+i*.055):(.18-i*.009))*s;
  const m=new THREE.Mesh(new THREE.BoxGeometry(w,(P.cape?.13:.1)*s,.04*s),P.cape?mCoat:mScarf);
  if(i===0||i===segCount-1)addOutline(m,.012,0x1a152a);
  segs.push(m);scarf.add(m);
 }

 // planeador acoplable para el héroe
 const glider=P.role==='hero'?buildGlider(s):null;
 if(glider){glider.visible=false;glider.position.set(0,2.2*s,0);body.add(glider)}

 const rig={
  group:g,body,torso,head,armL:armL.sh,armR:armR.sh,
  elbowL:armL.elbow,elbowR:armR.elbow,
  legL:legL.hip,legR:legR.hip,kneeL:legL.knee,kneeR:legR.knee,
  scarf,segs,mats,hist:[],phase:0,deadT:-1,castT:0,crown,glider,weaponRing,weaponOrb,
  setCrown(v){crown.visible=!!v},
  setWeaponGlow(lvl){
   if(weaponOrb){
    const c=lvl>=3?0xffd24a:lvl>=2?0x66ffcc:0x7af0ff;
    weaponOrb.material.color.setHex(c);
    weaponOrb.material.emissive.setHex(c);
    weaponOrb.material.emissiveIntensity=1+.4*lvl;
   }
  }
 };
 const neck=new THREE.Vector3();
 rig.update=(dt,anim={})=>{
  const speed=anim.speed||0,mv=clamp(speed/5.2,0,1.7);
  const t0=anim.t||0;
  rig.phase+=dt*(4.2+speed*1.85);
  const ph=rig.phase;
  if(rig.deadT>=0){
   rig.deadT=Math.min(1,rig.deadT+dt*2.2);
   g.rotation.x=lerp(g.rotation.x,-Math.PI/2,rig.deadT*.2+.06);
   return;
  }
  const gliding=!!anim.gliding;
  const riding=!!anim.riding;
  if(glider)glider.visible=gliding;
  // inclinación dinámica del torso
  const targetLean=gliding?.32:riding?.16:mv*.14;
  body.rotation.x=lerp(body.rotation.x,targetLean,Math.min(1,dt*8));
  if(gliding){
   legL.hip.rotation.x=lerp(legL.hip.rotation.x,.25,.2);
   legR.hip.rotation.x=lerp(legR.hip.rotation.x,.12,.2);
   legL.knee.rotation.x=lerp(legL.knee.rotation.x,.3,.2);
   legR.knee.rotation.x=lerp(legR.knee.rotation.x,.55,.2);
   armL.sh.rotation.x=lerp(armL.sh.rotation.x,-2.6,.25);armR.sh.rotation.x=lerp(armR.sh.rotation.x,-2.6,.25);
   armL.sh.rotation.z=.22;armR.sh.rotation.z=-.22;
   armL.elbow.rotation.x=-.3;armR.elbow.rotation.x=-.3;
  }else if(riding){
   legL.hip.rotation.x=-1.05;legR.hip.rotation.x=-1.05;
   legL.knee.rotation.x=1.2;legR.knee.rotation.x=1.2;
   legL.hip.rotation.z=-.38;legR.hip.rotation.z=.38;
   armL.sh.rotation.x=-.75+Math.sin(ph*.6)*.06;armR.sh.rotation.x=-.55;
   armL.elbow.rotation.x=-.6;armR.elbow.rotation.x=-.4;
   body.position.y=Math.sin(ph*1.8)*.045;
  }else{
   legL.hip.rotation.z=0;legR.hip.rotation.z=0;
   const sw=Math.sin(ph)*.76*mv;
   legL.hip.rotation.x=sw;legR.hip.rotation.x=-sw;
   legL.knee.rotation.x=Math.max(0,-sw)*.75+.06*mv;
   legR.knee.rotation.x=Math.max(0,sw)*.75+.06*mv;
   armL.sh.rotation.x=-sw*.78;armR.sh.rotation.x=sw*.78;
   armL.elbow.rotation.x=-.15-Math.max(0,sw)*.35;
   armR.elbow.rotation.x=-.15-Math.max(0,-sw)*.35;
   armL.sh.rotation.z=.08;armR.sh.rotation.z=-.08;
   body.position.y=Math.abs(Math.cos(ph))*.055*mv;
   skirtF.rotation.x=-Math.max(0,Math.abs(sw))*.28-.04;
   skirtB.rotation.x=Math.max(0,Math.abs(sw))*.38+.08;
  }
  if(!anim.grounded&&!gliding&&!riding){
   legL.hip.rotation.x=-.62;legL.knee.rotation.x=.65;
   legR.hip.rotation.x=.28;legR.knee.rotation.x=.45;
   armL.sh.rotation.x=-.45;armR.sh.rotation.x=-.45;
  }
  if(anim.cast>0){
   armR.sh.rotation.x=lerp(armR.sh.rotation.x,-1.65,.55);
   armR.elbow.rotation.x=lerp(armR.elbow.rotation.x,-.2,.5);
   armR.sh.rotation.z=-.2;
   torso.rotation.y=lerp(torso.rotation.y,.28,.35);
  }else{
   torso.rotation.y=lerp(torso.rotation.y,0,.2);
  }
  if(mv<.05&&!riding&&!gliding){
   torso.position.y=1.04*s+Math.sin(t0*2.1)*.012;
   head.position.y=.77*s+Math.sin(t0*2.1-.4)*.008;
  }
  if(weaponRing){weaponRing.rotation.z+=dt*(anim.cast>0?10:2.2);weaponRing.rotation.y+=dt*1.4}
  if(weaponOrb){weaponOrb.rotation.y+=dt*(anim.cast>0?8:2)}
  // estela de la bufanda / capa
  neck.set(0,1.58*s,-.16*s);g.localToWorld(neck);
  rig.hist.push(neck.clone());
  if(rig.hist.length>56)rig.hist.shift();
  for(let i=0;i<segs.length;i++){
   const h=rig.hist[Math.max(0,rig.hist.length-1-i*(P.cape?3:4))]||neck;
   segs[i].position.copy(h);
   const wind=(.4+mv*.9);
   segs[i].position.x+=Math.sin(t0*5.2+i*.8)*.035*wind;
   segs[i].position.y-=i*(P.cape?.1:.026)*s+(gliding?.06*i:0);
   segs[i].rotation.y=g.rotation.y;
   segs[i].rotation.x=P.cape?(.25+mv*.35):(.15+Math.sin(t0*4+i)*.12);
   segs[i].rotation.z=Math.sin(t0*4.2+i*.9)*.22*wind;
  }
  shadow.position.y=.04-(g.userData.airOffset||0);
 };
 rig.flash=(v)=>{mats.forEach((m,i)=>{
  if(v>0)m.emissive.setRGB(.55,.08,.08);
  else m.emissive.copy(baseEm[i]);
 })};
 rig.die=()=>{rig.deadT=0;g.userData.baseY=g.position.y};
 return rig;
}

// Planeador de ingeniería estilo Zelda BotW / Genshin Impact
export function buildGlider(s=1){
 const g=new THREE.Group();
 const wood=toon(0x6e4728),cloth=toon(0x3ab8e8,{side:THREE.DoubleSide,emissive:0x105588,emissiveIntensity:.35}),gold=toon(0xffd24a);
 const bar=part(new THREE.CylinderGeometry(.03*s,.03*s,2.8*s,8),wood,.008);
 bar.rotation.z=Math.PI/2;g.add(bar);
 for(const sx of [-1,1]){
  const wing=new THREE.Mesh(new THREE.PlaneGeometry(1.45*s,.95*s),cloth);
  wing.position.set(sx*.75*s,.05*s,-.25*s);wing.rotation.x=-Math.PI/2+.16;wing.rotation.z=sx*.12;
  g.add(wing);
  const rib=part(new THREE.BoxGeometry(1.4*s,.035*s,.05*s),gold,.006);
  rib.position.set(sx*.72*s,.06*s,.12*s);rib.rotation.z=sx*.1;g.add(rib);
 }
 const core=new THREE.Mesh(new THREE.OctahedronGeometry(.14*s,0),toon(0x88f4ff,{emissive:0x32c8ee,emissiveIntensity:1.2}));
 core.position.set(0,.12*s,0);g.add(core);
 return g;
}

// Corcel de Maná (montura invocable con V)
export function buildMount(){
 const g=new THREE.Group();
 const mBody=toon(0x284b7a,{emissive:0x12305a,emissiveIntensity:.25});
 const mGlow=toon(0x7af0ff,{emissive:0x44d2ff,emissiveIntensity:1.1});
 const mGold=toon(0xffd24a);
 const mSaddle=toon(0xd43832);
 const shadow=contactShadow(1.1);g.add(shadow);
 const body=part(new THREE.CapsuleGeometry(.42,1.15,7,12),mBody,.016);
 body.rotation.x=Math.PI/2;body.position.y=1.18;g.add(body);
 // manta/montura real
 const blanket=part(new THREE.BoxGeometry(.82,.3,.78),mSaddle,.013);
 blanket.position.set(0,1.42,-.05);g.add(blanket);
 const trim=part(new THREE.BoxGeometry(.86,.06,.82),mGold,.006);
 trim.position.set(0,1.3,-.05);g.add(trim);
 // cuello y cabeza estilizada
 const neck=new THREE.Group();neck.position.set(0,1.38,.66);g.add(neck);
 const nMesh=part(new THREE.CapsuleGeometry(.22,.56,6,10),mBody,.015);
 nMesh.position.set(0,.28,.16);nMesh.rotation.x=.5;neck.add(nMesh);
 const head=part(new THREE.BoxGeometry(.26,.28,.54),mBody,.014);
 head.position.set(0,.58,.46);head.rotation.x=.22;neck.add(head);
 // crin luminosa + astas de cristal
 const mane=part(new THREE.BoxGeometry(.09,.55,.22),mGlow,.006);
 mane.position.set(0,.38,-.06);mane.rotation.x=.5;neck.add(mane);
 for(const sx of [-1,1]){
  const eye=new THREE.Mesh(new THREE.SphereGeometry(.045,8,6),mGlow);
  eye.position.set(sx*.13,.62,.54);neck.add(eye);
  const antler=part(new THREE.ConeGeometry(.045,.56,5),mGlow,.006);
  antler.position.set(sx*.18,.88,.34);antler.rotation.set(-.35,0,-sx*.38);neck.add(antler);
  const br=part(new THREE.ConeGeometry(.03,.28,4),mGlow,.004);
  br.position.set(sx*.26,.94,.42);br.rotation.set(.4,0,-sx*.65);neck.add(br);
 }
 // cola brillante
 const tail=part(new THREE.ConeGeometry(.14,.8,6),mGlow,.009);
 tail.position.set(0,1.15,-.95);tail.rotation.x=-Math.PI*.65;g.add(tail);
 // patas articuladas
 const legs=[];
 for(const [lx,lz] of [[-.28,.56],[.28,.56],[-.28,-.54],[.28,-.54]]){
  const hip=new THREE.Group();hip.position.set(lx,1.0,lz);g.add(hip);
  const up=part(new THREE.CapsuleGeometry(.095,.36,5,8),mBody,.012);up.position.y=-.25;hip.add(up);
  const lo=part(new THREE.CapsuleGeometry(.075,.34,5,8),mGlow,.009);lo.position.y=-.65;hip.add(lo);
  legs.push(hip);
 }
 return {
  group:g,legs,neck,tail,phase:0,
  update(dt,speed){
   this.phase+=dt*(3+speed*1.65);
   const mv=clamp(speed/6,0,1.5);
   const a=Math.sin(this.phase)*.68*mv;
   const b=Math.sin(this.phase+.55)*.68*mv;
   legs[0].rotation.x=a;legs[1].rotation.x=-a;
   legs[2].rotation.x=-b;legs[3].rotation.x=b;
   neck.rotation.x=Math.sin(this.phase*.9)*.08*mv;
   tail.rotation.y=Math.sin(this.phase*1.3)*.28;
   body.position.y=1.18+Math.abs(Math.sin(this.phase))*.07*mv;
  }
 };
}

export function buildSlime(tier=1){
 const colors=[0x58d888,0x48b8f0,0xf06858,0xb46aff,0xffca48];
 const col=colors[(tier-1)%colors.length];
 const g=new THREE.Group();
 g.add(contactShadow(.68));
 const body=new THREE.Mesh(
  new THREE.SphereGeometry(.62,16,12),
  new THREE.MeshToonMaterial({color:col,gradientMap:toon(col).gradientMap,transparent:true,opacity:.9})
 );
 body.position.y=.52;body.scale.y=.84;addOutline(body,.03,0x142228);g.add(body);
 const core=new THREE.Mesh(new THREE.OctahedronGeometry(.22,0),toon(0xffffff,{emissive:col,emissiveIntensity:1.1}));
 core.position.y=.48;g.add(core);
 const shine=new THREE.Mesh(new THREE.SphereGeometry(.12,8,6),new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.75}));
 shine.position.set(-.22,.82,.28);shine.scale.set(1.3,.6,.8);g.add(shine);
 // ojos anime expresivos
 for(const sx of [-1,1]){
  const e=new THREE.Mesh(new THREE.SphereGeometry(.1,8,6),new THREE.MeshBasicMaterial({color:0x141422}));
  e.position.set(.2*sx,.64,.5);e.scale.set(.85,1.25,.5);g.add(e);
  const hl=new THREE.Mesh(new THREE.SphereGeometry(.035,6,5),new THREE.MeshBasicMaterial({color:0xffffff}));
  hl.position.set(.18*sx,.69,.55);g.add(hl);
 }
 // corona dorada para tiers altos
 if(tier>=3){
  const cr=part(new THREE.CylinderGeometry(.22,.2,.14,6),toon(0xffd24a),.01);
  cr.position.y=1.06;g.add(cr);
 }
 const rig={group:g,body,core,phase:Math.random()*9,
  update(dt,a={}){
   rig.phase+=dt*3.2;
   const sq=a.land?1:0;
   body.scale.y=lerp(body.scale.y,.84+(a.hop?.22*Math.sin(rig.phase*2):Math.sin(rig.phase)*.04)-sq*.26,.25);
   body.scale.x=body.scale.z=lerp(body.scale.x,1+sq*.24-Math.sin(rig.phase)*.02,.25);
   core.rotation.y+=dt*2;core.position.y=.48+Math.sin(rig.phase)*.05;
  }};
 return rig;
}

export function buildWolf(tier=1){
 const g=new THREE.Group();
 g.add(contactShadow(.82));
 const col=[0x9aa0b4,0x6e7488,0xa68c78,0x484a5e,0xd2dae8][(tier-1)%5];
 const m=toon(col),md=toon(0x282834),mFur=toon(0xeef2ff);
 const body=part(new THREE.CapsuleGeometry(.28,.62,6,10),m,.022);
 body.rotation.x=Math.PI/2;body.position.y=.66;g.add(body);
 // melena en el pecho
 const ruff=part(new THREE.SphereGeometry(.33,10,8),mFur,.018);
 ruff.scale.set(1,.95,.8);ruff.position.set(0,.72,.38);g.add(ruff);
 const head=part(new THREE.SphereGeometry(.23,10,8),m,.018);
 head.scale.set(.96,.88,1.15);head.position.set(0,.82,.62);g.add(head);
 const snout=part(new THREE.BoxGeometry(.16,.13,.24),md,.012);snout.position.set(0,.75,.86);g.add(snout);
 const eyeM=new THREE.MeshBasicMaterial({color:tier>=4?0x66e8ff:0xffc83a});
 for(const sx of [-1,1]){
  const e=new THREE.Mesh(new THREE.SphereGeometry(.042,6,5),eyeM);e.position.set(.11*sx,.86,.78);g.add(e);
  const ear=part(new THREE.ConeGeometry(.078,.22,5),m,.01);ear.position.set(.12*sx,1.02,.52);ear.rotation.z=-sx*.2;g.add(ear);
 }
 const tail=part(new THREE.ConeGeometry(.12,.5,6),mFur,.012);
 tail.position.set(0,.72,-.68);tail.rotation.x=-Math.PI*.62;g.add(tail);
 const legs=[];
 for(const [lx,lz] of [[-.18,.34],[.18,.34],[-.18,-.34],[.18,-.34]]){
  const hip=new THREE.Group();hip.position.set(lx,.52,lz);g.add(hip);
  const leg=part(new THREE.CapsuleGeometry(.065,.34,4,8),m,.012);leg.position.y=-.24;hip.add(leg);
  legs.push(hip);
 }
 const rig={group:g,legs,phase:0,
  update(dt,a={}){
   rig.phase+=dt*(2+(a.speed||0)*2.3);
   const sw=Math.sin(rig.phase)*.65*clamp((a.speed||0)/4,0,1);
   legs[0].rotation.x=sw;legs[3].rotation.x=sw;legs[1].rotation.x=-sw;legs[2].rotation.x=-sw;
   tail.rotation.y=Math.sin(rig.phase*1.5)*.38;
  }};
 return rig;
}

// NUEVO: Golem de Piedra y Maná (guardián de la Cordillera Nevada)
export function buildGolem(tier=1){
 const g=new THREE.Group();
 g.add(contactShadow(1.35));
 const mRock=toon(0x6d7484),mDark=toon(0x414858),
       mRune=toon(0x66f0ff,{emissive:0x22c8f0,emissiveIntensity:1.4});
 const torso=part(new THREE.DodecahedronGeometry(1.05,0),mRock,.04);
 torso.scale.set(1.15,1.05,.88);torso.position.y=1.95;g.add(torso);
 const core=new THREE.Mesh(new THREE.OctahedronGeometry(.32,0),mRune);
 core.position.set(0,1.95,.82);g.add(core);
 const head=part(new THREE.BoxGeometry(.72,.58,.68),mDark,.03);
 head.position.set(0,2.95,.18);g.add(head);
 const eye=new THREE.Mesh(new THREE.BoxGeometry(.44,.12,.08),mRune);
 eye.position.set(0,2.98,.52);g.add(eye);
 const shoulders=[];
 for(const sx of [-1,1]){
  const sh=new THREE.Group();sh.position.set(sx*1.38,2.35,0);g.add(sh);
  const boulder=part(new THREE.DodecahedronGeometry(.52,0),mRock,.032);sh.add(boulder);
  const fist=part(new THREE.BoxGeometry(.62,.95,.62),mDark,.03);fist.position.set(sx*.12,-.95,.15);sh.add(fist);
  const rg=new THREE.Mesh(new THREE.TorusGeometry(.36,.06,5,12),mRune);rg.rotation.x=Math.PI/2;rg.position.y=-.5;sh.add(rg);
  shoulders.push(sh);
 }
 const legs=[];
 for(const sx of [-1,1]){
  const lg=part(new THREE.BoxGeometry(.58,.95,.62),mDark,.028);
  lg.position.set(sx*.52,.52,0);g.add(lg);legs.push(lg);
 }
 return {group:g,core,shoulders,legs,phase:0,
  update(dt,a={}){
   this.phase+=dt*(1.8+(a.speed||0)*.6);
   const sw=Math.sin(this.phase)*.5*clamp((a.speed||0)/3,0,1);
   legs[0].rotation.x=sw;legs[1].rotation.x=-sw;
   if(a.slam){shoulders[0].rotation.x=-2.2;shoulders[1].rotation.x=-2.2}
   else{shoulders[0].rotation.x=-sw*.8;shoulders[1].rotation.x=sw*.8}
   core.rotation.y+=dt*2.4;
   mRune.emissiveIntensity=1.2+Math.sin(this.phase*2.5)*.45;
  }};
}

// NUEVO: Caballero de las Ruinas (guardián de las Ruinas del Sol)
export function buildRuinsKnight(tier=1){
 const g=new THREE.Group();
 g.add(contactShadow(.72));
 const mSteel=toon(0x525264),mGold=toon(0xc89e3c),mSoul=toon(0xff6a3a,{emissive:0xff4418,emissiveIntensity:1.5}),
       mCape=toon(0x6e1f2e);
 const torso=part(new THREE.CylinderGeometry(.32,.24,.82,8),mSteel,.025);torso.position.y=1.3;g.add(torso);
 const chestTrim=part(new THREE.BoxGeometry(.5,.12,.38),mGold,.012);chestTrim.position.y=1.42;g.add(chestTrim);
 const head=part(new THREE.CylinderGeometry(.18,.22,.34,8),mSteel,.022);head.position.y=1.96;g.add(head);
 const visor=new THREE.Mesh(new THREE.BoxGeometry(.26,.06,.06),mSoul);visor.position.set(0,1.97,.2);g.add(visor);
 for(const sx of [-1,1]){
  const horn=part(new THREE.ConeGeometry(.055,.32,5),mGold,.01);
  horn.position.set(sx*.2,2.14,0);horn.rotation.z=-sx*.5;g.add(horn);
 }
 const cape=part(new THREE.BoxGeometry(.54,1.1,.05),mCape,.016);cape.position.set(0,1.15,-.26);cape.rotation.x=.14;g.add(cape);
 // brazo espada
 const armR=new THREE.Group();armR.position.set(.42,1.58,0);g.add(armR);
 const arM=part(new THREE.CapsuleGeometry(.09,.38,4,8),mSteel,.018);arM.position.y=-.26;armR.add(arM);
 const sword=part(new THREE.BoxGeometry(.09,1.45,.18),toon(0xb8c4d8),.015);sword.position.set(0,-.4,.45);sword.rotation.x=Math.PI*.35;armR.add(sword);
 const guard=part(new THREE.BoxGeometry(.34,.08,.12),mGold,.01);guard.position.set(0,-.42,.1);armR.add(guard);
 // brazo escudo
 const armL=new THREE.Group();armL.position.set(-.42,1.58,0);g.add(armL);
 const alM=part(new THREE.CapsuleGeometry(.09,.38,4,8),mSteel,.018);alM.position.y=-.26;armL.add(alM);
 const shield=part(new THREE.BoxGeometry(.54,.86,.09),mSteel,.02);shield.position.set(-.12,-.28,.22);armL.add(shield);
 const sGem=new THREE.Mesh(new THREE.OctahedronGeometry(.1,0),mSoul);sGem.position.set(-.12,-.28,.28);armL.add(sGem);
 const legs=[];
 for(const sx of [-1,1]){
  const l=part(new THREE.CapsuleGeometry(.1,.55,4,8),mSteel,.018);l.position.set(sx*.17,.52,0);g.add(l);legs.push(l);
 }
 return {group:g,armR,armL,legs,cape,phase:0,
  update(dt,a={}){
   this.phase+=dt*(2.6+(a.speed||0)*1.3);
   const sw=Math.sin(this.phase)*.55*clamp((a.speed||0)/3.5,0,1);
   legs[0].rotation.x=sw;legs[1].rotation.x=-sw;
   armR.rotation.x=a.slam?-2.1:-sw*.6;
   armL.rotation.x=sw*.4;
   cape.rotation.x=.14+clamp((a.speed||0)/4,0,1)*.32+Math.sin(this.phase*1.5)*.05;
  }};
}

export function buildBoss(){
 const g=new THREE.Group();
 g.add(contactShadow(2.2));
 const mRobe=toon(0x1b122b,{emissive:0x320e5e,emissiveIntensity:.45});
 const mArmor=toon(0x3a2a54);
 const eyeM=toon(0xc864ff,{emissive:0xc044ff,emissiveIntensity:2.2});
 const robe=part(new THREE.CylinderGeometry(.68,1.75,2.9,10),mRobe,.045);robe.position.y=1.45;g.add(robe);
 const chest=part(new THREE.BoxGeometry(1.45,1.0,1.05),mArmor,.035);chest.position.y=2.55;g.add(chest);
 const core=new THREE.Mesh(new THREE.OctahedronGeometry(.42,0),eyeM);core.position.set(0,2.55,.55);g.add(core);
 const head=part(new THREE.SphereGeometry(.56,14,12),toon(0x110b1c),.035);head.position.y=3.45;g.add(head);
 // corona cornuda
 for(const sx of [-1,1]){
  const h=part(new THREE.ConeGeometry(.14,1.1,6),mArmor,.022);
  h.position.set(sx*.55,3.95,0);h.rotation.z=-sx*.45;g.add(h);
  const e=new THREE.Mesh(new THREE.SphereGeometry(.11,8,6),eyeM);e.position.set(.2*sx,3.5,.45);g.add(e);
  const sp=part(new THREE.ConeGeometry(.34,.95,5),mArmor,.026);
  sp.position.set(.95*sx,3.0,0);sp.rotation.z=-.65*sx;g.add(sp);
 }
 // brazos espectrales
 const armL=new THREE.Group();armL.position.set(-.98,2.9,0);g.add(armL);
 const armR=new THREE.Group();armR.position.set(.98,2.9,0);g.add(armR);
 for(const [grp,sx] of [[armL,-1],[armR,1]]){
  const limb=part(new THREE.CapsuleGeometry(.2,1.25,5,10),mRobe,.03);limb.position.y=-.75;grp.add(limb);
  const claw=part(new THREE.ConeGeometry(.24,.52,5),eyeM,.018);claw.position.set(0,-1.55,.15);claw.rotation.x=Math.PI*.7;grp.add(claw);
 }
 // fragmentos de runa flotando en órbita
 const shards=[];
 for(let i=0;i<6;i++){
  const sh=new THREE.Mesh(new THREE.OctahedronGeometry(.22,0),eyeM);
  g.add(sh);shards.push(sh);
 }
 const aura=new THREE.Mesh(new THREE.TorusGeometry(2.15,.08,6,36),new THREE.MeshBasicMaterial({color:0xb85aff,transparent:true,opacity:.65}));
 aura.rotation.x=Math.PI/2;aura.position.y=.22;g.add(aura);
 const rig={group:g,armL,armR,aura,eyeM,core,shards,phase:0,
  update(dt,a={}){
   rig.phase+=dt*(a.enraged?5.2:2.5);
   armL.rotation.x=Math.sin(rig.phase)*.32-(a.slam?2.3:0);
   armR.rotation.x=-Math.sin(rig.phase)*.32-(a.slam?2.3:0);
   aura.rotation.z+=dt*(a.enraged?1.8:.9);
   aura.scale.setScalar(1+Math.sin(rig.phase*2)*.07);
   eyeM.emissiveIntensity=1.6+Math.sin(rig.phase*3)*.7+(a.enraged?1.5:0);
   core.rotation.y+=dt*3;
   shards.forEach((sh,i)=>{
    const ang=rig.phase*.7+i*Math.PI*2/shards.length;
    sh.position.set(Math.cos(ang)*2.35,2.4+Math.sin(rig.phase*1.6+i)*.45,Math.sin(ang)*2.35);
    sh.rotation.y+=dt*3;
   });
   g.position.y=(g.userData.baseY||0)+Math.sin(rig.phase*.85)*.14;
  }};
 return rig;
}

// Fauna pacífica: Ciervo de Liria
export function buildDeer(){
 const g=new THREE.Group();
 g.add(contactShadow(.55));
 const mFur=toon(0xc88e52),mCream=toon(0xf8edd8),mAnt=toon(0x5a4028);
 const body=part(new THREE.CapsuleGeometry(.22,.62,5,8),mFur,.016);
 body.rotation.x=Math.PI/2;body.position.y=.9;g.add(body);
 const spot=new THREE.Mesh(new THREE.SphereGeometry(.05,5,5),mCream);spot.position.set(.18,.98,0);g.add(spot);
 const neck=part(new THREE.CapsuleGeometry(.11,.36,4,8),mFur,.012);neck.position.set(0,1.22,.38);neck.rotation.x=.42;g.add(neck);
 const head=part(new THREE.BoxGeometry(.18,.18,.34),mFur,.012);head.position.set(0,1.46,.54);g.add(head);
 for(const sx of [-1,1]){
  const ant=part(new THREE.ConeGeometry(.028,.34,4),mAnt,.006);ant.position.set(sx*.08,1.66,.46);ant.rotation.z=-sx*.38;g.add(ant);
 }
 const legs=[];
 for(const [lx,lz] of [[-.14,.3],[.14,.3],[-.14,-.3],[.14,-.3]]){
  const l=part(new THREE.CapsuleGeometry(.045,.56,4,6),mFur,.01);l.position.set(lx,.42,lz);g.add(l);legs.push(l);
 }
 return {group:g,legs,phase:Math.random()*9,
  update(dt,speed){
   this.phase+=dt*(2.2+speed*2.4);
   const sw=Math.sin(this.phase)*.6*clamp(speed/4,0,1);
   legs[0].rotation.x=sw;legs[3].rotation.x=sw;legs[1].rotation.x=-sw;legs[2].rotation.x=-sw;
  }};
}

// Fauna aérea: Ave estilizada
export function buildBird(){
 const g=new THREE.Group();
 const m=toon(0xf4f8ff);
 const body=new THREE.Mesh(new THREE.ConeGeometry(.12,.45,5),m);body.rotation.x=Math.PI/2;g.add(body);
 const wingGeo=new THREE.PlaneGeometry(.55,.22);wingGeo.translate(.27,0,0);
 const wl=new THREE.Mesh(wingGeo,toon(0xe0ecff,{side:THREE.DoubleSide}));wl.rotation.x=-Math.PI/2;g.add(wl);
 const wr=new THREE.Mesh(wingGeo,toon(0xe0ecff,{side:THREE.DoubleSide}));wr.rotation.x=-Math.PI/2;wr.scale.x=-1;g.add(wr);
 return {group:g,wl,wr,phase:Math.random()*9,
  update(dt){
   this.phase+=dt*8.5;
   const flap=Math.sin(this.phase)*.7;
   wl.rotation.y=flap;wr.rotation.y=-flap;
  }};
}

export function nameTag(text,scale=1,sub=''){
 const c=document.createElement('canvas');c.width=320;c.height=80;
 const x=c.getContext('2d');x.textAlign='center';x.textBaseline='middle';
 x.font='bold 28px "Segoe UI",sans-serif';
 x.lineWidth=6;x.strokeStyle='rgba(8,12,26,.9)';x.strokeText(text,160,sub?28:40);
 x.fillStyle='#ffffff';x.fillText(text,160,sub?28:40);
 if(sub){
  x.font='bold 18px "Segoe UI",sans-serif';
  x.lineWidth=4;x.strokeStyle='rgba(8,12,26,.9)';x.strokeText(sub,160,56);
  x.fillStyle='#ffd86a';x.fillText(sub,160,56);
 }
 const tex=new THREE.CanvasTexture(c);
 const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:tex,transparent:true,depthWrite:false}));
 sp.scale.set(2.25*scale,.56*scale,1);return sp;
}

export function questIcon(col='#ffd24a',sym='!'){
 const c=document.createElement('canvas');c.width=64;c.height=64;const x=c.getContext('2d');
 x.fillStyle=col;x.strokeStyle='#3a2400';x.lineWidth=5;
 x.beginPath();x.arc(32,32,26,0,7);x.fill();x.stroke();
 x.fillStyle='#2a1a00';x.font='bold 40px serif';x.textAlign='center';x.fillText(sym,32,46);
 const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(c),transparent:true,depthWrite:false}));
 sp.scale.set(.56,.56,1);return sp;
}
