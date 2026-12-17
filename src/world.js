// Mundo abierto: terreno procedural, cielo día/noche, agua, vegetación, aldea, castillo, portal, islas flotantes, lluvia y balizas de misión.
import * as THREE from 'three';
import {fbm,noise2,mulberry32,clamp,lerp,smooth} from './noise.js';

export const WORLD=640, HALF=WORLD/2, WATER_Y=-1.2, VILLAGE=new THREE.Vector3(0,0,60);
export const LAKE=new THREE.Vector2(-120,150), PORTAL=new THREE.Vector2(90,-170);

export function heightAt(x,z){
 let h=fbm(x*.008+11.7,z*.008-3.2,4)*26+fbm(x*.03,z*.03,2)*3;
 const dv=Math.hypot(x-VILLAGE.x,z-VILLAGE.z);
 h=lerp(h,2.2,smooth(90,26,dv)*.96); // plaza llana de la aldea
 const dl=Math.hypot(x-LAKE.x,z-LAKE.y);
 h-=smooth(95,18,dl)*22; // cuenca del lago
 const mtn=smooth(-60,-220,z)*34+smooth(-40,-180,x)*10;
 h+=mtn*(1+fbm(x*.012+5,z*.012,3)*.9); // cordillera al norte
 h+=smooth(HALF*.82,HALF*.99,Math.max(Math.abs(x),Math.abs(z)))*46; // anillo de montañas
 return h;
}
export function slopeAt(x,z){const e=2;const hx=heightAt(x+e,z)-heightAt(x-e,z),hz=heightAt(x,z+e)-heightAt(x,z-e);return Math.hypot(hx,hz)/(2*e)}
export function inWater(x,z){return heightAt(x,z)<WATER_Y+.15}

export class World{
 constructor(scene,quality='alta'){
  this.scene=scene;this.q=quality;this.rng=mulberry32(90210);
  this.time=.3;this.dayLen=420;this.rain=0;this.rainTarget=0;this._rainT=25;
  this.night=0;this.npcs=[];this.buildings=[];this.lampsOn=false;
  this._terrain();this._water();this._sky();this._lights();this._flora();this._rocks();
  this._village();this._castle();this._portal();this._islands();this._beacons();this._rainSys();
  this.mini=this._minimapTex();
 }
 _terrain(){
  const N=this.q==='baja'?96:150;
  const geo=new THREE.PlaneGeometry(WORLD,WORLD,N,N);geo.rotateX(-Math.PI/2);
  const pos=geo.attributes.position,col=new Float32Array(pos.count*3);
  const c=new THREE.Color();
  for(let i=0;i<pos.count;i++){
   const x=pos.getX(i),z=pos.getZ(i),h=heightAt(x,z);
   pos.setY(i,h);
   const s=slopeAt(x,z),v=noise2(x*.06+3,z*.06-7)*.5+.5;
   if(h<WATER_Y+.5)c.setHSL(.11,.45,.62); // playa
   else if(h>34+v*6)c.setHSL(.6,.08,.9); // nieve
   else if(s>.62)c.setHSL(.09,.12,.42+v*.1); // peña
   else if(h>16)c.setHSL(.29,.4,.3+v*.08); // bosque alto
   else c.setHSL(.3,.5,.34+v*.1); // pradera
   col[i*3]=c.r;col[i*3+1]=c.g;col[i*3+2]=c.b;
  }
  geo.setAttribute('color',new THREE.BufferAttribute(col,3));geo.computeVertexNormals();
  this.terrain=new THREE.Mesh(geo,new THREE.MeshLambertMaterial({vertexColors:true}));
  this.terrain.receiveShadow=this.q!=='baja';this.scene.add(this.terrain);
 }
 _water(){
  const geo=new THREE.PlaneGeometry(WORLD,WORLD,1,1);geo.rotateX(-Math.PI/2);
  this.water=new THREE.Mesh(geo,new THREE.MeshPhongMaterial({color:0x2a7ea8,transparent:true,opacity:.72,shininess:120,specular:0x88ccff}));
  this.water.position.y=WATER_Y;this.scene.add(this.water);
 }
 _sky(){
  const geo=new THREE.SphereGeometry(760,24,16);
  this.skyMat=new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,uniforms:{
   top:{value:new THREE.Color(0x2a6ad4)},bot:{value:new THREE.Color(0xa8d4f0)},sun:{value:new THREE.Vector3(0,1,0)},sunC:{value:new THREE.Color(0xffe8b0)}},
   vertexShader:'varying vec3 vP;void main(){vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
   fragmentShader:`varying vec3 vP;uniform vec3 top,bot,sunC;uniform vec3 sun;
    void main(){vec3 d=normalize(vP);float t=clamp(d.y*.5+.5,0.,1.);
     vec3 c=mix(bot,top,pow(t,1.4));
     float s=max(dot(d,normalize(sun)),0.);
     c+=sunC*(pow(s,340.)*1.2+pow(s,14.)*.28);
     gl_FragColor=vec4(c,1.);}`});
  this.sky=new THREE.Mesh(geo,this.skyMat);this.scene.add(this.sky);
  // estrellas
  const n=700,sp=new Float32Array(n*3),r=mulberry32(7);
  for(let i=0;i<n;i++){const a=r()*6.283,b=Math.acos(r()*1.6-.6);sp[i*3]=560*Math.sin(b)*Math.cos(a);sp[i*3+1]=560*Math.cos(b);sp[i*3+2]=560*Math.sin(b)*Math.sin(a)}
  const sg=new THREE.BufferGeometry();sg.setAttribute('position',new THREE.BufferAttribute(sp,3));
  this.stars=new THREE.Points(sg,new THREE.PointsMaterial({color:0xffffff,size:2.2,sizeAttenuation:false,transparent:true,opacity:0,depthWrite:false}));
  this.scene.add(this.stars);
  // dos lunas (guiño a la cinemática)
  this.moons=[];
  for(const [rr,cc,off] of [[26,0xf0e8d8,0],[15,0xc8d8f0,2.4]]){
   const m=new THREE.Mesh(new THREE.SphereGeometry(rr,16,12),new THREE.MeshBasicMaterial({color:cc}));
   m.userData.off=off;this.scene.add(m);this.moons.push(m);
  }
 }
 _lights(){
  this.hemi=new THREE.HemisphereLight(0xbfd8ff,0x5a7048,.85);this.scene.add(this.hemi);
  this.sun=new THREE.DirectionalLight(0xfff2d8,2.1);
  this.sun.castShadow=this.q!=='baja';
  if(this.sun.castShadow){this.sun.shadow.mapSize.set(this.q==='alta'?2048:1024,this.q==='alta'?2048:1024);
   const c=this.sun.shadow.camera;c.left=c.bottom=-70;c.right=c.top=70;c.far=320;c.bias=-.0004}
  this.sunT=new THREE.Object3D();this.scene.add(this.sun,this.sunT);this.sun.target=this.sunT;
  this.moonL=new THREE.DirectionalLight(0x8aa8ff,.0);this.scene.add(this.moonL);
  this.scene.fog=new THREE.Fog(0xa8d4f0,90,this.q==='baja'?260:420);
 }
 _inst(geo,mat,count,shadow=false){
  const m=new THREE.InstancedMesh(geo,mat,count);m.castShadow=shadow&&this.q!=='baja';m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);this.scene.add(m);return m;
 }
 _flora(){
  const r=this.rng,M=new THREE.Matrix4(),Q=new THREE.Quaternion(),S=new THREE.Vector3(),P=new THREE.Vector3(),E=new THREE.Euler();
  const treeN=this.q==='baja'?260:620;
  this.trunks=this._inst(new THREE.CylinderGeometry(.22,.34,3.4,5),new THREE.MeshLambertMaterial({color:0x6a4a30}),treeN,true);
  this.leafs=this._inst(new THREE.ConeGeometry(1.9,4.6,6),new THREE.MeshLambertMaterial({color:0x2f7a3a}),treeN,true);
  this.trees=[];let placed=0;
  for(let i=0;i<treeN*14&&placed<treeN;i++){
   const x=(r()-.5)*WORLD*.94,z=(r()-.5)*WORLD*.94,h=heightAt(x,z);
   if(h<WATER_Y+1.4||h>30||slopeAt(x,z)>.5)continue;
   if(Math.hypot(x-VILLAGE.x,z-VILLAGE.z)<34)continue;
   if(fbm(x*.01+40,z*.01-14,2)<-.05&&r()<.7)continue; // claros
   const s=.7+r()*.9;
   E.set(0,r()*6.28,0);Q.setFromEuler(E);
   P.set(x,h+1.7*s,z);S.set(s,s,s);M.compose(P,Q,S);this.trunks.setMatrixAt(placed,M);
   P.set(x,h+4.6*s,z);M.compose(P,Q,S);this.leafs.setMatrixAt(placed,M);
   this.trees.push({x,z,h,s,alive:true,respawn:0});placed++;
  }
  this.trunks.count=this.leafs.count=placed;
  // arbustos y flores
  const bN=this.q==='baja'?120:340;
  this.bushes=this._inst(new THREE.IcosahedronGeometry(.8,0),new THREE.MeshLambertMaterial({color:0x3a8a44}),bN);
  this.flowers=this._inst(new THREE.IcosahedronGeometry(.16,0),new THREE.MeshLambertMaterial({color:0xffd24a}),bN);
  this.bushPts=[];
  placed=0;
  for(let i=0;i<bN*10&&placed<bN;i++){
   const x=(r()-.5)*WORLD*.9,z=(r()-.5)*WORLD*.9,z2=(r()-.5)*WORLD*.9,h=heightAt(x,z);
   if(h<WATER_Y+.8||h>26||slopeAt(x,z)>.55)continue;
   E.set(r(),r()*6.28,r());Q.setFromEuler(E);const s=.6+r()*.9;
   P.set(x,h+.4*s,z);S.set(s,s*.7,s);M.compose(P,Q,S);this.bushes.setMatrixAt(placed,M);
   P.set(x,h+.9*s,z2*.3+z*.7);S.setScalar(.8+r());M.compose(P,Q,S);this.flowers.setMatrixAt(placed,M);
   this.bushPts.push({x,z,h:h+.4*s,s,alive:true,respawn:0});
   placed++;
  }
  this.bushes.count=this.flowers.count=placed;
  // cristales de maná en la montaña
  const cN=this.q==='baja'?26:70;
  this.crystals=this._inst(new THREE.OctahedronGeometry(.7,0),new THREE.MeshLambertMaterial({color:0x66e8ff,emissive:0x2ab8d8,emissiveIntensity:.9,transparent:true,opacity:.9}),cN);
  this.crystalPts=[];placed=0;
  for(let i=0;i<cN*24&&placed<cN;i++){
   const x=(r()-.5)*WORLD*.8,z=-80-r()*200,h=heightAt(x,z);
   if(h<14||slopeAt(x,z)>.8)continue;
   E.set(r()*.5,r()*6.28,r()*.5);Q.setFromEuler(E);const s=.6+r()*1.5;
   P.set(x,h+.5*s,z);S.set(s,s*1.7,s);M.compose(P,Q,S);this.crystals.setMatrixAt(placed,M);
   this.crystalPts.push({x,z,h,alive:true,respawn:0});placed++;
  }
  this.crystals.count=placed;
 }
 _rocks(){
  const r=this.rng,M=new THREE.Matrix4(),Q=new THREE.Quaternion(),S=new THREE.Vector3(),P=new THREE.Vector3(),E=new THREE.Euler();
  const n=this.q==='baja'?90:240;
  this.rocks=this._inst(new THREE.DodecahedronGeometry(1,0),new THREE.MeshLambertMaterial({color:0x77777f}),n,true);
  this.rockPts=[];let placed=0;
  for(let i=0;i<n*12&&placed<n;i++){
   const x=(r()-.5)*WORLD*.92,z=(r()-.5)*WORLD*.92,h=heightAt(x,z);
   if(h<WATER_Y+.4)continue;
   if(Math.hypot(x-VILLAGE.x,z-VILLAGE.z)<20)continue;
   E.set(r()*3,r()*6.28,r()*3);Q.setFromEuler(E);const s=.5+r()*2.1;
   P.set(x,h+.2*s,z);S.set(s,s*(.6+r()*.5),s);M.compose(P,Q,S);this.rocks.setMatrixAt(placed,M);
   this.rockPts.push({x,z,h,s,alive:true,respawn:0});placed++;
  }
  this.rocks.count=placed;
  // arena en la orilla del lago (muestra)
  this.sandPts=[];
  for(let i=0;i<40;i++){
   const a=r()*6.283,d=52+r()*30,x=LAKE.x+Math.cos(a)*d,z=LAKE.y+Math.sin(a)*d,h=heightAt(x,z);
   if(h>WATER_Y+1.6)continue;
   this.sandPts.push({x,z,h:h+.2,alive:true,respawn:0});
  }
  this.sand=this._inst(new THREE.SphereGeometry(.5,7,5),new THREE.MeshLambertMaterial({color:0xe8d49a}),this.sandPts.length);
  this.sandPts.forEach((p,i)=>{M.makeTranslation(p.x,p.h,p.z);this.sand.setMatrixAt(i,M)});
 }
 _house(x,z,rot,w=5,d=4,h=3,roof=0x9a4a3a){
  const g=new THREE.Group();
  const body=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),new THREE.MeshLambertMaterial({color:0xe8dcc0}));
  body.position.y=h/2;body.castShadow=this.q!=='baja';g.add(body);
  const rf=new THREE.Mesh(new THREE.ConeGeometry(Math.max(w,d)*.78,h*.8,4),new THREE.MeshLambertMaterial({color:roof}));
  rf.position.y=h+h*.4;rf.rotation.y=Math.PI/4;rf.castShadow=this.q!=='baja';g.add(rf);
  const door=new THREE.Mesh(new THREE.BoxGeometry(1,1.8,.15),new THREE.MeshLambertMaterial({color:0x5a3a22}));
  door.position.set(0,.9,d/2+.05);g.add(door);
  const win=new THREE.Mesh(new THREE.BoxGeometry(.8,.8,.1),new THREE.MeshLambertMaterial({color:0x223,emissive:0xffcc66,emissiveIntensity:0}));
  win.position.set(w*.3,h*.6,d/2+.05);g.add(win);g.userData.win=win;
  g.position.set(x,heightAt(x,z),z);g.rotation.y=rot;
  this.scene.add(g);this.buildings.push(g);return g;
 }
 _village(){
  this.houses=[];
  const spots=[[ -16,-8,.4],[16,-9,-.5],[-18,10,1.2],[18,11,-1.3],[-4,-20,.1],[8,-19,-.2],[-24,0,1.5],[25,2,-1.6],[-10,22,.3],[12,23,-.4],[0,-30,0],[22,-22,-.9]];
  spots.forEach((s,i)=>{this.houses.push(this._house(VILLAGE.x+s[0],VILLAGE.z+s[1],s[2],4.4+(i%3),3.8,2.8+(i%2)*.5,i%2?0x9a4a3a:0x7a5a8a))});
  this.houses.forEach(h=>h.visible=false);
  this.settleLevel=1;
  // plaza: pozo + fogata + pancartas
  const well=new THREE.Group();
  const base=new THREE.Mesh(new THREE.CylinderGeometry(1.4,1.6,1,10),new THREE.MeshLambertMaterial({color:0x8a8a92}));base.position.y=.5;well.add(base);
  const water=new THREE.Mesh(new THREE.CylinderGeometry(1.2,1.2,.1,10),new THREE.MeshPhongMaterial({color:0x3a8ab8,shininess:100}));water.position.y=.95;well.add(water);
  for(const sx of [-1,1]){const p=new THREE.Mesh(new THREE.BoxGeometry(.22,3,.22),new THREE.MeshLambertMaterial({color:0x6a4a30}));p.position.set(sx*1.3,1.5,0);well.add(p)}
  const wr=new THREE.Mesh(new THREE.ConeGeometry(2,1,4),new THREE.MeshLambertMaterial({color:0x9a4a3a}));wr.position.y=3.3;wr.rotation.y=Math.PI/4;well.add(wr);
  well.position.set(VILLAGE.x,heightAt(VILLAGE.x,VILLAGE.z),VILLAGE.z);this.scene.add(well);
  this.well=well;this.wellWater=water;
  const fire=new THREE.PointLight(0xff8a3a,0,26);fire.position.set(VILLAGE.x+6,heightAt(VILLAGE.x+6,VILLAGE.z+8)+1.4,VILLAGE.z+8);this.scene.add(fire);this.fire=fire;
  const logM=new THREE.MeshLambertMaterial({color:0x4a3220});
  for(let i=0;i<5;i++){const l=new THREE.Mesh(new THREE.CylinderGeometry(.16,.16,1.6,5),logM);l.position.copy(fire.position);l.position.y=heightAt(fire.position.x,fire.position.z)+.2;l.rotation.z=1.2;l.rotation.y=i*1.25;this.scene.add(l)}
  this.lampPts=[];this.lampLights=[];
  const lampM=new THREE.MeshLambertMaterial({color:0x333340});
  for(const [lx,lz] of [[-8,-14],[8,-14],[-14,6],[14,6]]){
   const g=new THREE.Group();
   const pole=new THREE.Mesh(new THREE.CylinderGeometry(.1,.14,3.4,6),lampM);pole.position.y=1.7;g.add(pole);
   const orb=new THREE.Mesh(new THREE.SphereGeometry(.34,10,8),new THREE.MeshLambertMaterial({color:0x88eeff,emissive:0x44ccee,emissiveIntensity:0}));orb.position.y=3.5;g.add(orb);
   const L=new THREE.PointLight(0x66ddee,0,22);L.position.y=3.5;g.add(L);
   g.position.set(VILLAGE.x+lx,heightAt(VILLAGE.x+lx,VILLAGE.z+lz),VILLAGE.z+lz);
   this.scene.add(g);this.lampPts.push({g,orb,L,off:true});
  }
 }
 setSettleLevel(n){
  this.settleLevel=n;
  this.houses.forEach((h,i)=>h.visible=i<Math.min(this.houses.length,2+n*3));
  this.lampsOn=n>=4;
  if(this.wellWater)this.wellWater.material.color.set(n>=2?0x3ac8e8:0x3a6a58);
 }
 _castle(){
  const g=new THREE.Group();const st=new THREE.MeshLambertMaterial({color:0xcfc8b8});const roof=new THREE.MeshLambertMaterial({color:0x3a5aaa});
  const keep=new THREE.Mesh(new THREE.BoxGeometry(12,16,10),st);keep.position.y=8;keep.castShadow=true;g.add(keep);
  for(const [tx,tz] of [[-8,-6],[8,-6],[-8,6],[8,6]]){
   const t=new THREE.Mesh(new THREE.CylinderGeometry(2.4,2.8,20,8),st);t.position.set(tx,10,tz);t.castShadow=true;g.add(t);
   const c=new THREE.Mesh(new THREE.ConeGeometry(3.2,5,8),roof);c.position.set(tx,22.5,tz);g.add(c);
  }
  const wall=new THREE.Mesh(new THREE.BoxGeometry(26,7,1.6),st);wall.position.set(0,3.5,9);g.add(wall);
  const gate=new THREE.Mesh(new THREE.BoxGeometry(3.4,5,.6),new THREE.MeshLambertMaterial({color:0x4a3220}));gate.position.set(0,2.5,9.6);g.add(gate);
  for(let i=-3;i<=3;i++){const b=new THREE.Mesh(new THREE.BoxGeometry(1.4,1.4,1.8),st);b.position.set(i*3.6,7.6,9);g.add(b)}
  const flag=new THREE.Mesh(new THREE.PlaneGeometry(2.4,1.4),new THREE.MeshLambertMaterial({color:0xd43a2f,side:THREE.DoubleSide}));
  flag.position.set(1.4,26,0);g.add(flag);this.castleFlag=flag;
  const pole=new THREE.Mesh(new THREE.CylinderGeometry(.08,.08,4),st);pole.position.set(0,25,0);g.add(pole);
  const cx=VILLAGE.x-4,cz=VILLAGE.z-44,cy=heightAt(cx,cz);
  g.position.set(cx,cy,cz);g.scale.setScalar(.001);g.visible=false;
  this.scene.add(g);this.castle=g;this.castlePos=new THREE.Vector3(cx,cy,cz);this.castleT=0;
 }
 growCastle(dt){
  if(!this.castle.visible)return;
  this.castleT=Math.min(1,this.castleT+dt*.22);
  const e=1-Math.pow(1-this.castleT,3);
  this.castle.scale.setScalar(.001+e*.999);
  this.castleFlag.rotation.y=Math.sin(performance.now()*.004)*.4;
 }
 _portal(){
  const g=new THREE.Group();
  const ring=new THREE.Mesh(new THREE.TorusGeometry(4.2,.5,10,40),new THREE.MeshLambertMaterial({color:0x2a2438,emissive:0x6a2aaa,emissiveIntensity:.5}));
  ring.position.y=5;g.add(ring);this.portalRing=ring;
  const disc=new THREE.Mesh(new THREE.CircleGeometry(3.9,28),new THREE.MeshBasicMaterial({color:0x8a3aff,transparent:true,opacity:.55,side:THREE.DoubleSide}));
  disc.position.y=5;g.add(disc);this.portalDisc=disc;
  const L=new THREE.PointLight(0x9a4aff,2.2,34);L.position.y=5;g.add(L);this.portalL=L;
  const px=PORTAL.x,pz=PORTAL.y;
  g.position.set(px,heightAt(px,pz),pz);g.lookAt(VILLAGE.x,g.position.y,VILLAGE.z);
  this.scene.add(g);this.portal=g;this.portalOpen=true;
  // pedestal de invocación
  const pad=new THREE.Mesh(new THREE.CylinderGeometry(6,6.6,.6,12),new THREE.MeshLambertMaterial({color:0x3a3448,emissive:0x2a1a4a,emissiveIntensity:.4}));
  pad.position.set(px,heightAt(px,pz)+.1,pz);this.scene.add(pad);
 }
 closePortal(){
  this.portalOpen=false;
 }
 _islands(){
  this.islands=[];
  const r=mulberry32(555);
  for(let i=0;i<5;i++){
   const g=new THREE.Group();
   const rock=new THREE.Mesh(new THREE.ConeGeometry(6+r()*5,9+r()*5,7),new THREE.MeshLambertMaterial({color:0x7a6a58}));
   rock.rotation.x=Math.PI;rock.position.y=-4;g.add(rock);
   const top=new THREE.Mesh(new THREE.CylinderGeometry(6+r()*4,6.5,1.4,9),new THREE.MeshLambertMaterial({color:0x4a9a4a}));g.add(top);
   for(let t=0;t<3;t++){
    const tr=new THREE.Mesh(new THREE.ConeGeometry(1.1,2.8,5),new THREE.MeshLambertMaterial({color:0x2f7a3a}));
    tr.position.set((r()-.5)*8,2,(r()-.5)*8);g.add(tr);
   }
   const fall=new THREE.Mesh(new THREE.PlaneGeometry(1.6,10),new THREE.MeshBasicMaterial({color:0xa8e8ff,transparent:true,opacity:.5,side:THREE.DoubleSide}));
   fall.position.set(5,-5,0);g.add(fall);
   const a=i/5*6.283+1,d=150+r()*120;
   g.position.set(Math.cos(a)*d,52+r()*26,Math.sin(a)*d-30);
   g.userData={by:52+r()*26,ph:r()*9};
   this.scene.add(g);this.islands.push(g);
  }
 }
 _beacons(){
  this.beacons=[];
  for(let i=0;i<4;i++){
   const g=new THREE.Group();
   const beam=new THREE.Mesh(new THREE.CylinderGeometry(.5,1.1,26,8,1,true),new THREE.MeshBasicMaterial({color:0x66e8ff,transparent:true,opacity:.3,side:THREE.DoubleSide,depthWrite:false}));
   beam.position.y=13;g.add(beam);
   const ring=new THREE.Mesh(new THREE.TorusGeometry(1.6,.09,6,24),new THREE.MeshBasicMaterial({color:0x9ff4ff,transparent:true,opacity:.8,depthWrite:false}));
   ring.rotation.x=Math.PI/2;ring.position.y=.4;g.add(ring);
   g.visible=false;this.scene.add(g);this.beacons.push({g,beam,ring,active:false});
  }
 }
 setBeacon(i,x,z,on=true){
  const b=this.beacons[i];if(!b)return;
  b.active=on&&x!==undefined;
  b.g.visible=b.active;
  if(b.active)b.g.position.set(x,heightAt(x,z),z);
 }
 _rainSys(){
  const n=this.q==='baja'?500:1400,pos=new Float32Array(n*3),r=mulberry32(31);
  for(let i=0;i<n;i++){pos[i*3]=(r()-.5)*90;pos[i*3+1]=r()*46;pos[i*3+2]=(r()-.5)*90}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(pos,3));
  this.rainMesh=new THREE.Points(g,new THREE.PointsMaterial({color:0xa8c8e8,size:.16,transparent:true,opacity:0,depthWrite:false}));
  this.rainMesh.visible=false;this.scene.add(this.rainMesh);
 }
 _minimapTex(){
  const N=128,c=document.createElement('canvas');c.width=c.height=N;
  const x=c.getContext('2d'),img=x.createImageData(N,N);
  for(let j=0;j<N;j++)for(let i=0;i<N;i++){
   const wx=i/N*WORLD-HALF,wz=j/N*WORLD-HALF,h=heightAt(wx,wz);
   let r,g,b;
   if(h<WATER_Y){r=42;g=126;b=168}
   else{const s=slopeAt(wx,wz);
    if(h>34){r=235;g=238;b=242}else if(s>.6){r=120;g=116;b=110}
    else if(h>16){r=44;g=98;b=52}else{r=76;g=134;b=66}}
   const k=(j*N+i)*4;img.data[k]=r;img.data[k+1]=g;img.data[k+2]=b;img.data[k+3]=255;
  }
  x.putImageData(img,0,0);
  const t=new THREE.CanvasTexture(c);t.flipY=false;return t;
 }
 update(dt,camPos,playerPos){
  this.time=(this.time+dt/this.dayLen)%1;
  const a=this.time*6.283-1.57;
  const sx=Math.cos(a),sy=Math.sin(a);
  this.skyMat.uniforms.sun.value.set(sx,sy,.35).normalize();
  this.night=clamp(-sy*2.2+.25,0,1);
  const day=1-this.night;
  // cielo
  const top=new THREE.Color().setHSL(.6,.75,.12+day*.3);
  const bot=new THREE.Color().setHSL(.58,.6,.2+day*.62);
  const dusk=clamp(1-Math.abs(sy)*3,0,1)*(day>.15?1:0);
  bot.lerp(new THREE.Color(0xff9a5a),dusk*.75);
  this.skyMat.uniforms.top.value.copy(top);this.skyMat.uniforms.bot.value.copy(bot);
  this.skyMat.uniforms.sunC.value.setHSL(.12,.8,.55+day*.3);
  this.scene.fog.color.copy(bot).lerp(new THREE.Color(0x1a2438),this.night*.8);
  this.scene.fog.near=60+day*40;this.scene.fog.far=(this.q==='baja'?260:420)-this.rain*120;
  this.sky.position.copy(camPos);this.stars.position.copy(camPos);
  this.stars.material.opacity=this.night*.9;
  this.stars.rotation.y=this.time*.6;
  this.moons.forEach((m,i)=>{
   const ma=a+Math.PI+(i?0.55:0)+m.userData.off*.1;
   m.position.set(camPos.x+Math.cos(ma)*420,camPos.y+Math.sin(ma)*380+40,camPos.z-260+i*120);
   m.material.opacity=1;m.visible=this.night>.12||i===1;
  });
  // luces
  this.sun.position.set(playerPos.x+sx*90,playerPos.y+Math.max(.15,sy)*90,playerPos.z+32);
  this.sunT.position.copy(playerPos);
  this.sun.intensity=Math.max(0,sy)*2.2*day+.05;
  this.sun.color.setHSL(.1,.5,.75+clamp(sy,0,1)*.2);
  this.hemi.intensity=.18+day*.75;
  this.moonL.position.set(playerPos.x-sx*60,playerPos.y+50,playerPos.z-40);
  this.moonL.intensity=this.night*.4;
  this.water.position.y=WATER_Y+Math.sin(performance.now()*.0012)*.06;
  // ventanas y farolas de noche
  const lit=this.night>.35;
  for(const h of this.houses)if(h.userData.win)h.userData.win.material.emissiveIntensity=lit?1.4:0;
  for(const lp of this.lampPts){
   const on=this.lampsOn&&!lp.off;
   const want=on&&lit?2.4:0;
   lp.L.intensity+=(want-lp.L.intensity)*Math.min(1,dt*3);
   lp.orb.material.emissiveIntensity=lp.L.intensity>.2?1.6:0;
  }
  this.fire.intensity=(lit?1.6:.5)+Math.sin(performance.now()*.013)*.35;
  // vegetación: mece y respawns
  const t=performance.now()*.001;
  this.leafs.rotation.z=Math.sin(t*.7)*.004;
  for(const tp of this.trees)if(!tp.alive){tp.respawn-=dt;if(tp.respawn<=0){tp.alive=true;this._setTree(tp)}}
  for(const bp of this.bushPts)if(!bp.alive){bp.respawn-=dt;if(bp.respawn<=0){bp.alive=true;this._setBush(bp)}}
  for(const rp of this.rockPts)if(!rp.alive){rp.respawn-=dt;if(rp.respawn<=0){rp.alive=true;this._setRock(rp)}}
  for(const cp of this.crystalPts)if(!cp.alive){cp.respawn-=dt;if(cp.respawn<=0){cp.alive=true;this._setCrystal(cp)}}
  for(const sp of this.sandPts)if(!sp.alive){sp.respawn-=dt;if(sp.respawn<=0){sp.alive=true;this._setSand(sp)}}
  this.crystals.rotation.y=0;
  // islas flotantes
  for(const g of this.islands){g.position.y=g.userData.by+Math.sin(t*.4+g.userData.ph)*1.6;g.rotation.y+=dt*.02}
  // portal
  if(this.portalOpen){
   this.portalDisc.rotation.z+=dt*1.4;
   this.portalDisc.material.opacity=.45+Math.sin(t*3)*.14;
   this.portalRing.material.emissiveIntensity=.5+Math.sin(t*2)*.25;
   this.portalL.intensity=2+Math.sin(t*5)*.6;
  }else{
   this.portalDisc.material.opacity*=1-dt*1.2;this.portalL.intensity*=1-dt;
   this.portalRing.material.emissiveIntensity*=1-dt;
  }
  // balizas
  for(const b of this.beacons)if(b.active){
   b.ring.rotation.z+=dt;b.ring.scale.setScalar(1+Math.sin(t*4)*.12);
   b.beam.material.opacity=.22+Math.sin(t*3)*.1;
   b.beam.rotation.y+=dt*.6;
  }
  this.growCastle(dt);
  // clima
  this._rainT-=dt;
  if(this._rainT<=0){this.rainTarget=this.rainTarget>0?0:(this.rng()<.45?1:0);this._rainT=this.rainTarget>0?40+this.rng()*40:60+this.rng()*90}
  this.rain+=(this.rainTarget-this.rain)*Math.min(1,dt*.35);
  const rv=this.rain>.04;
  this.rainMesh.visible=rv;
  if(rv){
   this.rainMesh.material.opacity=this.rain*.65;
   this.rainMesh.position.set(playerPos.x,playerPos.y+24,playerPos.z);
   const p=this.rainMesh.geometry.attributes.position;
   for(let i=1;i<p.array.length;i+=3){p.array[i]-=dt*34;if(p.array[i]<-22)p.array[i]+=46}
   p.needsUpdate=true;
  }
 }
 _setTree(tp){
  const M=new THREE.Matrix4(),Q=new THREE.Quaternion().setFromEuler(new THREE.Euler(0,tp.x*.7,0)),S=new THREE.Vector3(tp.s,tp.s,tp.s),P=new THREE.Vector3();
  const i=this.trees.indexOf(tp);if(i<0)return;
  P.set(tp.x,tp.h+1.7*tp.s,tp.z);M.compose(P,Q,S);this.trunks.setMatrixAt(i,M);
  P.set(tp.x,tp.h+4.6*tp.s,tp.z);M.compose(P,Q,S);this.leafs.setMatrixAt(i,M);
  this.trunks.instanceMatrix.needsUpdate=this.leafs.instanceMatrix.needsUpdate=true;
 }
 hideTree(tp){tp.alive=false;tp.respawn=140;const i=this.trees.indexOf(tp);
  const M=new THREE.Matrix4().makeScale(0,0,0);this.trunks.setMatrixAt(i,M);this.leafs.setMatrixAt(i,M);
  this.trunks.instanceMatrix.needsUpdate=this.leafs.instanceMatrix.needsUpdate=true}
 _setBush(bp){
  const i=this.bushPts.indexOf(bp);if(i<0)return;
  const M=new THREE.Matrix4(),Q=new THREE.Quaternion().setFromEuler(new THREE.Euler(bp.x,bp.z,bp.x*.5));
  M.compose(new THREE.Vector3(bp.x,bp.h,bp.z),Q,new THREE.Vector3(bp.s,bp.s*.7,bp.s));
  this.bushes.setMatrixAt(i,M);this.bushes.instanceMatrix.needsUpdate=true;
 }
 hideBush(bp){
  bp.alive=false;bp.respawn=100;const i=this.bushPts.indexOf(bp);if(i<0)return;
  this.bushes.setMatrixAt(i,new THREE.Matrix4().makeScale(0,0,0));
  this.bushes.instanceMatrix.needsUpdate=true;
 }
 _setRock(rp){
  const i=this.rockPts.indexOf(rp);const M=new THREE.Matrix4(),Q=new THREE.Quaternion().setFromEuler(new THREE.Euler(rp.x,rp.z,rp.x*.5));
  M.compose(new THREE.Vector3(rp.x,rp.h+.2*rp.s,rp.z),Q,new THREE.Vector3(rp.s,rp.s*.8,rp.s));
  this.rocks.setMatrixAt(i,M);this.rocks.instanceMatrix.needsUpdate=true;
 }
 hideRock(rp){rp.alive=false;rp.respawn=180;const i=this.rockPts.indexOf(rp);
  this.rocks.setMatrixAt(i,new THREE.Matrix4().makeScale(0,0,0));this.rocks.instanceMatrix.needsUpdate=true}
 _setCrystal(cp){
  const i=this.crystalPts.indexOf(cp);const M=new THREE.Matrix4();
  const Q=new THREE.Quaternion().setFromEuler(new THREE.Euler(.3,cp.x,cp.z*.3));
  M.compose(new THREE.Vector3(cp.x,cp.h+.85,cp.z),Q,new THREE.Vector3(1,1.7,1));
  this.crystals.setMatrixAt(i,M);this.crystals.instanceMatrix.needsUpdate=true;
 }
 hideCrystal(cp){cp.alive=false;cp.respawn=240;const i=this.crystalPts.indexOf(cp);
  this.crystals.setMatrixAt(i,new THREE.Matrix4().makeScale(0,0,0));this.crystals.instanceMatrix.needsUpdate=true}
 _setSand(sp){
  const i=this.sandPts.indexOf(sp);if(i<0)return;
  this.sand.setMatrixAt(i,new THREE.Matrix4().makeTranslation(sp.x,sp.h,sp.z));this.sand.instanceMatrix.needsUpdate=true;
 }
 hideSand(sp){sp.alive=false;sp.respawn=120;const i=this.sandPts.indexOf(sp);
  this.sand.setMatrixAt(i,new THREE.Matrix4().makeScale(0,0,0));this.sand.instanceMatrix.needsUpdate=true}
}