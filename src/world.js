// Mundo abierto de Liria (800×800 m): 6 biomas, red de caminos, relieve sombreado,
// agua GLSL estilizada con espuma de costa, hierba animada por viento, árboles multi-especie,
// aldea mejorada con forja/mercado/molino/trigo, Árbol del Maná (Sakura), Ruinas del Sol,
// Puente Real, Portal Abisal, 6 Santuarios de Teletransporte, 8 Cofres, nubes y luciérnagas.
import * as THREE from 'three';
import {fbm,noise2,mulberry32,clamp,lerp,smooth,distSeg} from './noise.js';
import {toon,bannerTex,getSparkTex} from './style.js';

export const WORLD=800, HALF=WORLD/2, WATER_Y=-1.2;
export const VILLAGE=new THREE.Vector3(0,0,55);
export const WINDMILL=new THREE.Vector2(94,52);
export const LAKE=new THREE.Vector2(-150,175);
export const SAKURA=new THREE.Vector2(175,130);
export const RUINS=new THREE.Vector2(-165,-75);
export const PORTAL=new THREE.Vector2(95,-245);
export const CRYSTAL_GROVE=new THREE.Vector2(-25,-210);

// Red de caminos (polilíneas): pinta el terreno, limpia árboles y se dibuja en el mapa
export const ROADS=[
 [[0,55],[30,54],[60,53],[94,52]],                           // Aldea → Molino
 [[94,52],[132,78],[162,110],[175,130]],                     // Molino → Árbol del Maná
 [[0,55],[-38,86],[-68,108],[-82,120]],                     // Aldea → Lago Espejo
 [[0,55],[-45,25],[-95,-15],[-135,-50],[-165,-75]],          // Aldea → Ruinas del Sol
 [[0,55],[-4,12],[-6,-45],[-4,-115],[8,-170],[45,-208],[95,-245]], // Aldea → Puente Real → Portal
 [[-4,-115],[-25,-165],[-25,-210]],                          // Puente → Círculo de Cristales
];

export function roadDist(x,z){
 let best=999;
 for(const poly of ROADS){
  for(let i=0;i<poly.length-1;i++){
   const d=distSeg(x,z,poly[i][0],poly[i][1],poly[i+1][0],poly[i+1][1]);
   if(d<best)best=d;
  }
 }
 return best;
}

// 6 biomas / regiones con descubrimiento y música/niebla
export const BIOMES=[
 {id:'aldea',name:'Aldea de Liria',sub:'Valle central · Corazón del reino'},
 {id:'molino',name:'Campos del Molino',sub:'Praderas doradas de trigo'},
 {id:'lago',name:'Lago Espejo',sub:'Aguas cristalinas del oeste'},
 {id:'sakura',name:'Bosque Sakura',sub:'Santuario del Árbol del Maná'},
 {id:'ruinas',name:'Ruinas del Sol',sub:'Vestigios de una era olvidada'},
 {id:'cordillera',name:'Cordillera del Abismo',sub:'Cumbres nevadas y cristales'},
 {id:'pradera',name:'Praderas de Liria',sub:'Colinas del viento'},
];

export function biomeAt(x,z){
 if(Math.hypot(x-VILLAGE.x,z-VILLAGE.z)<52)return 'aldea';
 if(Math.hypot(x-WINDMILL.x,z-WINDMILL.y)<56)return 'molino';
 if(Math.hypot(x-LAKE.x,z-LAKE.y)<120)return 'lago';
 if(Math.hypot(x-SAKURA.x,z-SAKURA.y)<82)return 'sakura';
 if(Math.hypot(x-RUINS.x,z-RUINS.y)<72)return 'ruinas';
 if(z<-125)return 'cordillera';
 return 'pradera';
}

// 6 Santuarios de Teletransporte (fast-travel en el mapa M)
export const WAYSTONES=[
 {id:'aldea',name:'Aldea de Liria',x:0,z:32,defaultOpen:true},
 {id:'molino',name:'Molino del Valle',x:80,z:44},
 {id:'lago',name:'Embarcadero del Lago',x:-82,z:120},
 {id:'sakura',name:'Árbol del Maná',x:152,z:116},
 {id:'ruinas',name:'Ruinas del Sol',x:-142,z:-60},
 {id:'cordillera',name:'Paso de la Cordillera',x:10,z:-170},
];

// 8 Cofres del Tesoro escondidos/protegidos por todo el mapa
export const CHEST_DEFS=[
 {id:'c_aldea',x:-26,z:78,gold:45,items:{poc_vida:2,madera:4}},
 {id:'c_molino',x:116,z:68,gold:65,items:{poc_mana:2,arena:4,bayas:4}},
 {id:'c_lago_isla',x:LAKE.x,z:LAKE.y,gold:120,items:{cristal:3,poc_vida:2}},
 {id:'c_sakura',x:SAKURA.x+10,z:SAKURA.y-6,gold:140,items:{cristal:4,bomba:2}},
 {id:'c_ruinas',x:RUINS.x-8,z:RUINS.y-10,gold:160,items:{cristal:3,bomba:2,poc_vida:3}},
 {id:'c_ruinas_sur',x:-185,z:-120,gold:95,items:{piedra:8,carbon:3,poc_mana:2}},
 {id:'c_cristales',x:CRYSTAL_GROVE.x+14,z:CRYSTAL_GROVE.y+8,gold:190,items:{cristal:5,bomba:2}},
 {id:'c_portal',x:PORTAL.x-20,z:PORTAL.y+28,gold:250,items:{cristal:6,poc_vida:4,bomba:3}},
];

export const LANDMARKS=[
 {name:'Aldea de Liria',x:VILLAGE.x,z:VILLAGE.z,col:'#ffd24a'},
 {name:'Molino del Valle',x:WINDMILL.x,z:WINDMILL.y,col:'#f2c15a'},
 {name:'Lago Espejo',x:LAKE.x,z:LAKE.y,col:'#4ac8f0'},
 {name:'Árbol del Maná',x:SAKURA.x,z:SAKURA.y,col:'#ff9ec8'},
 {name:'Ruinas del Sol',x:RUINS.x,z:RUINS.y,col:'#e89a5a'},
 {name:'Puente Real',x:-4,z:-115,col:'#d8dce8'},
 {name:'Círculo de Cristales',x:CRYSTAL_GROVE.x,z:CRYSTAL_GROVE.y,col:'#66f0ff'},
 {name:'Portal Abisal',x:PORTAL.x,z:PORTAL.y,col:'#c464ff'},
];

export function heightAt(x,z){
 // Terreno con colinas triangulares estilizadas (regla del triángulo BotW)
 let h=fbm(x*.0065+11.7,z*.0065-3.2,4)*24+fbm(x*.022,z*.022,2)*3.5;
 // llanura de la aldea
 h=lerp(h,2.2,smooth(92,34,Math.hypot(x-VILLAGE.x,z-VILLAGE.z))*.96);
 // suave colina del molino
 h=lerp(h,5.0,smooth(58,20,Math.hypot(x-WINDMILL.x,z-WINDMILL.y))*.92);
 // cuenca profunda del lago con islote central
 const dl=Math.hypot(x-LAKE.x,z-LAKE.y);
 h-=smooth(118,28,dl)*20;
 h+=smooth(24,8,dl)*22.5; // islote del santuario en el centro del lago
 // meseta sakura (Bosque del Árbol del Maná)
 h=lerp(h,8.5,smooth(84,32,Math.hypot(x-SAKURA.x,z-SAKURA.y))*.86);
 // meseta de las Ruinas del Sol
 h=lerp(h,7.5,smooth(72,30,Math.hypot(x-RUINS.x,z-RUINS.y))*.94);
 // cordillera nevada al norte (crestas dramáticas)
 const mtn=smooth(-95,-260,z)*38+smooth(-120,-280,Math.abs(x))*6*smooth(-100,-240,z);
 h+=mtn*(0.85+Math.abs(fbm(x*.012+5,z*.012,3))*1.15);
 // explanada jugable del Portal Abisal y Círculo de Cristales
 h=lerp(h,29,smooth(38,16,Math.hypot(x-PORTAL.x,z-PORTAL.y))*.95);
 h=lerp(h,21,smooth(36,15,Math.hypot(x-CRYSTAL_GROVE.x,z-CRYSTAL_GROVE.y))*.92);
 // paso del Puente Real al norte (camino transitable sin pared)
 const pass=smooth(28,8,Math.abs(x+4))*smooth(-90,-180,z)*smooth(-250,-185,z);
 h=lerp(h,11+smooth(-100,-180,z)*10,pass*.65);
 // anillo de montañas en el borde del mundo
 h+=smooth(HALF*.80,HALF*.99,Math.max(Math.abs(x),Math.abs(z)))*54;
 return h;
}
export function slopeAt(x,z){const e=2;const hx=heightAt(x+e,z)-heightAt(x-e,z),hz=heightAt(x,z+e)-heightAt(x,z-e);return Math.hypot(hx,hz)/(2*e)}
export function inWater(x,z){return heightAt(x,z)<WATER_Y+.15}

export class World{
 constructor(scene,quality='alta'){
  this.scene=scene;this.q=quality;this.rng=mulberry32(90210);
  this.time=.34;this.dayLen=420;this.rain=0;this.rainTarget=0;this._rainT=35;
  this.night=0;this.buildings=[];this.lampsOn=false;
  this.smoke=[];this.petals=null;this.fireflies=null;
  this._terrain();this._water();this._sky();this._clouds();this._lights();
  this._flora();this._grass();this._rocks();
  this._village();this._windmillAndFields();this._lakesideProps();
  this._worldTree();this._ruins();this._northGate();
  this._waystones();this._chests();this._signposts();
  this._castle();this._portal();this._islands();this._beacons();
  this._rainSys();this._ambientParticles();
  this.mini=this._minimapTex();
 }

 _terrain(){
  const N=this.q==='baja'?104:176;
  const geo=new THREE.PlaneGeometry(WORLD,WORLD,N,N);geo.rotateX(-Math.PI/2);
  const pos=geo.attributes.position,col=new Float32Array(pos.count*3);
  const c=new THREE.Color();
  for(let i=0;i<pos.count;i++){
   const x=pos.getX(i),z=pos.getZ(i),h=heightAt(x,z);
   pos.setY(i,h);
   const s=slopeAt(x,z),v=noise2(x*.045+3,z*.045-7)*.5+.5;
   const rd=roadDist(x,z),bio=biomeAt(x,z);
   if(h<WATER_Y+.65)c.setHSL(.11,.46,.67+v*.05); // playa dorada
   else if(rd<4.2)c.setHSL(.095,.36,.58+v*.08); // camino de tierra/adoquín
   else if(bio==='ruinas'&&s<.55)c.setHSL(.085,.42,.56+v*.08); // meseta de arenisca
   else if(h>34+v*5)c.setHSL(.58,.08,.92); // nieve
   else if(s>.58)c.setHSL(.6,.08,.44+v*.1); // acantilado azulado estilizado
   else if(bio==='sakura')c.setHSL(.28,.44,.42+v*.09); // prado luminoso sakura
   else if(bio==='molino')c.setHSL(.14,.52,.47+v*.08); // tono trigo dorado
   else if(h>15)c.setHSL(.32,.46,.33+v*.09); // bosque alto esmeralda
   else c.setHSL(.265,.58,.41+v*.11); // pradera vibrante estilo Genshin/BotW
   // leve oclusión en valles
   if(rd<6&&rd>=4.2)c.lerp(new THREE.Color(0xc8a86e),smooth(6,4.2,rd)*.35);
   col[i*3]=c.r;col[i*3+1]=c.g;col[i*3+2]=c.b;
  }
  geo.setAttribute('color',new THREE.BufferAttribute(col,3));geo.computeVertexNormals();
  this.terrain=new THREE.Mesh(geo,toon(0xffffff,{vertexColors:true,soft:true}));
  this.terrain.receiveShadow=this.q!=='baja';this.scene.add(this.terrain);
 }

 _water(){
  // Textura de profundidad pre-horneada desde heightAt() para costa con espuma animada
  const DN=128,depthData=new Uint8Array(DN*DN);
  for(let j=0;j<DN;j++)for(let i=0;i<DN;i++){
   const wx=(i/DN-.5)*WORLD,wz=(j/DN-.5)*WORLD;
   const d=clamp((WATER_Y-heightAt(wx,wz))/14,0,1);
   depthData[j*DN+i]=Math.floor(d*255);
  }
  const dTex=new THREE.DataTexture(depthData,DN,DN,THREE.RedFormat);
  dTex.minFilter=THREE.LinearFilter;dTex.magFilter=THREE.LinearFilter;
  dTex.flipY=false;dTex.needsUpdate=true;
  const geo=new THREE.PlaneGeometry(WORLD,WORLD,this.q==='baja'?40:96,this.q==='baja'?40:96);
  geo.rotateX(-Math.PI/2);
  this.waterMat=new THREE.ShaderMaterial({
   transparent:true,depthWrite:false,
   uniforms:{
    uTime:{value:0},
    uDepth:{value:dTex},
    uWorld:{value:WORLD},
    uShallow:{value:new THREE.Color(0x3fd8e2)},
    uDeep:{value:new THREE.Color(0x0c5292)},
    uSky:{value:new THREE.Color(0x9cd8ff)},
    uSun:{value:new THREE.Vector3(.5,.6,.35).normalize()},
    uSunCol:{value:new THREE.Color(0xfff1c4)},
   },
   vertexShader:`
    uniform float uTime;
    varying vec3 vWPos;
    void main(){
     vec3 p=position;
     float w=sin(p.x*0.18+uTime*1.6)*0.11+cos(p.z*0.15+uTime*1.25)*0.09+sin((p.x+p.z)*0.08+uTime*0.9)*0.08;
     p.y+=w;
     vec4 wp=modelMatrix*vec4(p,1.0);
     vWPos=wp.xyz;
     gl_Position=projectionMatrix*viewMatrix*wp;
    }`,
   fragmentShader:`
    uniform float uTime,uWorld;
    uniform sampler2D uDepth;
    uniform vec3 uShallow,uDeep,uSky,uSun,uSunCol;
    varying vec3 vWPos;
    float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
    float vnoise(vec2 p){
     vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);
     return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);
    }
    void main(){
     vec2 uv=vWPos.xz/uWorld+0.5;
     float d=texture2D(uDepth,uv).r;
     vec3 col=mix(uShallow,uDeep,smoothstep(0.02,0.52,d));
     // ondas orgánicas con turbulencia de ruido (sin bandas rectas)
     vec2 q=vWPos.xz*0.14;
     float n1=vnoise(q+vec2(uTime*0.32,-uTime*0.18));
     float n2=vnoise(q*1.85+vec2(-uTime*0.24,uTime*0.28)+n1*1.4);
     float crest=smoothstep(0.66,0.82,n1*0.5+n2*0.5);
     col=mix(col,vec3(0.88,0.98,1.0),crest*0.34);
     // espuma de costa orgánica modulada por ruido
     float edge=d+(n1-0.5)*0.055;
     float foam=smoothstep(0.085,0.015,edge)+smoothstep(0.15,0.05,edge)*smoothstep(0.55,0.72,n2)*0.48;
     col=mix(col,vec3(0.95,0.99,1.0),clamp(foam,0.0,0.9));
     // Fresnel + destello solar
     vec3 V=normalize(cameraPosition-vWPos);
     vec3 N=normalize(vec3((n1-0.5)*0.08,1.0,(n2-0.5)*0.08));
     float fres=pow(1.0-max(dot(N,V),0.0),3.0);
     col=mix(col,uSky,fres*0.38);
     vec3 H=normalize(uSun+V);
     float spec=pow(max(dot(N,H),0.0),96.0);
     col+=uSunCol*spec*0.9;
     float alpha=clamp(0.56+d*0.36+foam*0.25,0.0,0.93);
     gl_FragColor=vec4(col,alpha);
    }`
  });
  this.water=new THREE.Mesh(geo,this.waterMat);
  this.water.position.y=WATER_Y;this.scene.add(this.water);
 }

 _sky(){
  const geo=new THREE.SphereGeometry(920,32,20);
  this.skyMat=new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,uniforms:{
   top:{value:new THREE.Color(0x286ed8)},
   mid:{value:new THREE.Color(0x64a8ee)},
   bot:{value:new THREE.Color(0xbce4f8)},
   sun:{value:new THREE.Vector3(.5,.6,.35).normalize()},
   sunC:{value:new THREE.Color(0xfff0c0)},
   uTime:{value:0},
   uNight:{value:0}},
   vertexShader:'varying vec3 vP;void main(){vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
   fragmentShader:`
    varying vec3 vP;
    uniform vec3 top,mid,bot,sunC,sun;
    uniform float uTime,uNight;
    float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
    float vnoise(vec2 p){
     vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);
     return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);
    }
    float cfbm(vec2 p){return vnoise(p)*0.55+vnoise(p*2.03)*0.3+vnoise(p*4.1)*0.15;}
    void main(){
     vec3 d=normalize(vP);
     float t=clamp(d.y,0.0,1.0);
     vec3 c=mix(bot,mid,smoothstep(0.0,0.28,t));
     c=mix(c,top,smoothstep(0.24,0.88,t));
     // nubes pintadas estilo Ghibli/Genshin en el domo
     if(d.y>0.03){
      vec2 cuv=d.xz/(d.y+0.18)*1.35+vec2(uTime*0.012,uTime*0.004);
      float cl=cfbm(cuv);
      float mask=smoothstep(0.54,0.74,cl)*smoothstep(0.03,0.18,d.y);
      vec3 clCol=mix(vec3(0.95,0.97,1.0),vec3(0.25,0.32,0.52),uNight*0.75);
      float rim=smoothstep(0.45,0.7,cfbm(cuv-sun.xz*0.08));
      clCol=mix(clCol*0.86,clCol*1.08+sunC*0.18,rim*(1.0-uNight));
      c=mix(c,clCol,mask*0.72);
     }
     // sol + halo de rayos crepusculares
     float s=max(dot(d,normalize(sun)),0.0);
     c+=sunC*(pow(s,420.0)*1.35+pow(s,18.0)*0.32+pow(s,4.0)*0.08*(1.0-uNight));
     gl_FragColor=vec4(c,1.0);
    }`});
  this.sky=new THREE.Mesh(geo,this.skyMat);this.scene.add(this.sky);
  // estrellas
  const n=900,sp=new Float32Array(n*3),r=mulberry32(7);
  for(let i=0;i<n;i++){const a=r()*6.283,b=Math.acos(r()*.95+.05);sp[i*3]=720*Math.sin(b)*Math.cos(a);sp[i*3+1]=720*Math.cos(b);sp[i*3+2]=720*Math.sin(b)*Math.sin(a)}
  const sg=new THREE.BufferGeometry();sg.setAttribute('position',new THREE.BufferAttribute(sp,3));
  this.stars=new THREE.Points(sg,new THREE.PointsMaterial({color:0xffffff,size:2.3,sizeAttenuation:false,transparent:true,opacity:0,depthWrite:false}));
  this.scene.add(this.stars);
  // dos lunas (guiño a la cinemática)
  this.moons=[];
  for(const [rr,cc,off] of [[32,0xfff0dc,0],[18,0xc4dcff,2.4]]){
   const m=new THREE.Mesh(new THREE.SphereGeometry(rr,16,12),new THREE.MeshBasicMaterial({color:cc}));
   m.userData.off=off;this.scene.add(m);this.moons.push(m);
  }
 }

 _clouds(){
  // Nubes 3D estilizadas que flotan suavemente sobre el valle
  this.cloudGroup=new THREE.Group();
  const r=mulberry32(303),mat=new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.84});
  this.cloudMat=mat;
  const count=this.q==='baja'?10:18;
  for(let i=0;i<count;i++){
   const g=new THREE.Group();
   const puffs=3+Math.floor(r()*4);
   for(let j=0;j<puffs;j++){
    const s=8+r()*12;
    const p=new THREE.Mesh(new THREE.SphereGeometry(s,8,7),mat);
    p.scale.set(1.3,.55,1.0);
    p.position.set((j-puffs/2)*11+r()*4,(r()-.5)*4,(r()-.5)*8);
    g.add(p);
   }
   g.position.set((r()-.5)*680,92+r()*48,(r()-.5)*680);
   g.userData.sp=2+r()*3.5;
   this.cloudGroup.add(g);
  }
  this.scene.add(this.cloudGroup);
 }

 _lights(){
  this.hemi=new THREE.HemisphereLight(0xc8e4ff,0x5a7e4a,.9);this.scene.add(this.hemi);
  this.sun=new THREE.DirectionalLight(0xfff0d0,2.2);
  this.sun.castShadow=this.q!=='baja';
  if(this.sun.castShadow){
   this.sun.shadow.mapSize.set(this.q==='alta'?2048:1024,this.q==='alta'?2048:1024);
   const c=this.sun.shadow.camera;c.left=c.bottom=-85;c.right=c.top=85;c.far=360;c.bias=-.00025;c.normalBias=.05;
  }
  this.sunT=new THREE.Object3D();this.scene.add(this.sun,this.sunT);this.sun.target=this.sunT;
  this.moonL=new THREE.DirectionalLight(0x88b0ff,0);this.scene.add(this.moonL);
  this.scene.fog=new THREE.FogExp2(0xb8e0f8,0.0022);
 }

 _inst(geo,mat,count,shadow=false){
  const m=new THREE.InstancedMesh(geo,mat,count);
  m.castShadow=shadow&&this.q!=='baja';
  m.receiveShadow=this.q!=='baja';
  m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  this.scene.add(m);return m;
 }

 _flora(){
  const r=this.rng,M=new THREE.Matrix4(),Q=new THREE.Quaternion(),S=new THREE.Vector3(),P=new THREE.Vector3(),E=new THREE.Euler(),C=new THREE.Color();
  const totalN=this.q==='baja'?340:760;
  // Pinos en 3 capas estilizadas (más orgánicos que un único cono)
  this.trunks=this._inst(new THREE.CylinderGeometry(.22,.38,3.6,6),toon(0x6c482e),totalN,true);
  this.leafs=this._inst(new THREE.ConeGeometry(1.9,3.2,7),toon(0xffffff),totalN,true);
  this.leafs2=this._inst(new THREE.ConeGeometry(1.45,2.7,7),toon(0xffffff),totalN,true);
  this.leafs3=this._inst(new THREE.DodecahedronGeometry(1.5,0),toon(0xffffff),totalN,true);
  this.trees=[];let placed=0;
  for(let i=0;i<totalN*18&&placed<totalN;i++){
   const x=(r()-.5)*WORLD*.9,z=(r()-.5)*WORLD*.9,h=heightAt(x,z);
   if(h<WATER_Y+1.4||h>31||slopeAt(x,z)>.52)continue;
   if(Math.hypot(x-VILLAGE.x,z-VILLAGE.z)<36)continue;
   if(Math.hypot(x-WINDMILL.x,z-WINDMILL.y)<26)continue;
   if(Math.hypot(x-RUINS.x,z-RUINS.y)<30)continue;
   if(Math.hypot(x-PORTAL.x,z-PORTAL.y)<24)continue;
   if(Math.hypot(x-SAKURA.x,z-SAKURA.y)<18)continue;
   if(roadDist(x,z)<6.2)continue; // caminos despejados
   if(fbm(x*.01+40,z*.01-14,2)<-.04&&r()<.62)continue; // claros panorámicos
   const bio=biomeAt(x,z);
   let sp='pine';
   if(bio==='sakura')sp='sakura';
   else if(bio==='molino')sp=r()<.55?'oak':'autumn';
   else if(bio==='ruinas')sp=r()<.65?'autumn':'oak';
   else if(bio==='cordillera')sp='pine';
   else sp=r()<.5?'pine':r()<.8?'oak':'autumn';
   const s=.72+r()*.92;
   const rot=r()*6.283;
   const tp={x,z,h,s,rot,sp,alive:true,respawn:0};
   this.trees.push(tp);
   this._placeTreeAt(placed,tp,M,Q,S,P,E,C,r);
   placed++;
  }
  this.trunks.count=this.leafs.count=this.leafs2.count=this.leafs3.count=placed;
  if(this.leafs.instanceColor)this.leafs.instanceColor.needsUpdate=true;
  if(this.leafs2.instanceColor)this.leafs2.instanceColor.needsUpdate=true;
  if(this.leafs3.instanceColor)this.leafs3.instanceColor.needsUpdate=true;

  // arbustos y flores multicolor
  const bN=this.q==='baja'?160:420;
  this.bushes=this._inst(new THREE.DodecahedronGeometry(.82,0),toon(0x3a944a),bN);
  this.flowers=this._inst(new THREE.OctahedronGeometry(.22,0),new THREE.MeshBasicMaterial({color:0xffffff}),bN);
  const fPal=[0xffd24a,0xff8ec4,0x78dcff,0xffffff,0xffa652];
  this.bushPts=[];placed=0;
  for(let i=0;i<bN*14&&placed<bN;i++){
   const x=(r()-.5)*WORLD*.88,z=(r()-.5)*WORLD*.88,h=heightAt(x,z);
   if(h<WATER_Y+.9||h>26||slopeAt(x,z)>.55||roadDist(x,z)<5.2)continue;
   if(Math.hypot(x-VILLAGE.x,z-VILLAGE.z)<18)continue;
   E.set(r(),r()*6.28,r());Q.setFromEuler(E);const s=.6+r()*.85;
   P.set(x,h+.38*s,z);S.set(s,s*.68,s);M.compose(P,Q,S);this.bushes.setMatrixAt(placed,M);
   P.set(x+(r()-.5)*2.2,h+.22,z+(r()-.5)*2.2);S.setScalar(.8+r()*.9);M.compose(P,Q,S);this.flowers.setMatrixAt(placed,M);
   C.setHex(fPal[placed%fPal.length]);this.flowers.setColorAt(placed,C);
   this.bushPts.push({x,z,h:h+.38*s,s,alive:true,respawn:0});
   placed++;
  }
  this.bushes.count=this.flowers.count=placed;
  if(this.flowers.instanceColor)this.flowers.instanceColor.needsUpdate=true;

  // cristales de maná gigantes en la cordillera y Círculo de Cristales
  const cN=this.q==='baja'?38:95;
  this.crystals=this._inst(new THREE.OctahedronGeometry(.75,0),toon(0x66e8ff,{emissive:0x22b8e0,emissiveIntensity:1.15,transparent:true,opacity:.92}),cN);
  this.crystalPts=[];placed=0;
  for(let i=0;i<cN*26&&placed<cN;i++){
   const inGrove=placed<18;
   const x=inGrove?CRYSTAL_GROVE.x+Math.cos(placed*1.1)*(8+r()*14):(r()-.5)*WORLD*.8;
   const z=inGrove?CRYSTAL_GROVE.y+Math.sin(placed*1.1)*(8+r()*14):-110-r()*230;
   const h=heightAt(x,z);
   if(!inGrove&&(h<12||slopeAt(x,z)>.82))continue;
   E.set(r()*.4,r()*6.28,r()*.4);Q.setFromEuler(E);const s=(inGrove?1.1:.65)+r()*1.5;
   P.set(x,h+.7*s,z);S.set(s,s*1.85,s);M.compose(P,Q,S);this.crystals.setMatrixAt(placed,M);
   this.crystalPts.push({x,z,h,s,alive:true,respawn:0});placed++;
  }
  this.crystals.count=placed;
 }

 _placeTreeAt(i,tp,M,Q,S,P,E,C,r){
  const zero=new THREE.Matrix4().makeScale(0,0,0);
  E.set(0,tp.rot,0);Q.setFromEuler(E);
  P.set(tp.x,tp.h+1.65*tp.s,tp.z);S.set(tp.s,tp.s,tp.s);M.compose(P,Q,S);
  this.trunks.setMatrixAt(i,M);
  const v=r?(.9+r()*.2):1;
  if(tp.sp==='pine'){
   P.set(tp.x,tp.h+3.5*tp.s,tp.z);S.set(tp.s,tp.s,tp.s);M.compose(P,Q,S);this.leafs.setMatrixAt(i,M);
   P.set(tp.x,tp.h+5.2*tp.s,tp.z);S.set(tp.s*.95,tp.s*.95,tp.s*.95);M.compose(P,Q,S);this.leafs2.setMatrixAt(i,M);
   this.leafs3.setMatrixAt(i,zero);
   C.setRGB(.16*v,.52*v,.28*v);this.leafs.setColorAt(i,C);
   C.setRGB(.22*v,.62*v,.34*v);this.leafs2.setColorAt(i,C);
  }else{
   this.leafs.setMatrixAt(i,zero);this.leafs2.setMatrixAt(i,zero);
   P.set(tp.x,tp.h+4.2*tp.s,tp.z);S.set(tp.s*1.38,tp.s*1.05,tp.s*1.38);M.compose(P,Q,S);this.leafs3.setMatrixAt(i,M);
   if(tp.sp==='sakura')C.setRGB(1.0,.64*v,.8*v);
   else if(tp.sp==='autumn')C.setRGB(.94*v,.56*v,.2*v);
   else C.setRGB(.28*v,.7*v,.3*v);
   this.leafs3.setColorAt(i,C);
  }
 }

 _grass(){
  // Campo de hierba 3D animada por viento (ShaderMaterial + InstancedMesh)
  const N=this.q==='baja'?650:this.q==='media'?1800:3200;
  const bladeGeo=new THREE.BufferGeometry();
  const verts=new Float32Array([
   -.24,0,0, .24,0,0, 0,.95,0,
   0,0,-.24, 0,0,.24, 0,.92,0,
   -.14,0,-.14, .14,0,.14, .06,.78,.04,
  ]);
  bladeGeo.setAttribute('position',new THREE.BufferAttribute(verts,3));
  bladeGeo.computeVertexNormals();
  this.grassMat=new THREE.ShaderMaterial({
   side:THREE.DoubleSide,
   uniforms:{
    uTime:{value:0},
    uFogCol:{value:new THREE.Color(0xb8e0f8)},
    uFogDensity:{value:0.0022},
   },
   vertexShader:`
    uniform float uTime;
    varying float vH;
    varying vec3 vCol;
    varying float vDist;
    void main(){
     vec3 p=position;
     vH=clamp(p.y,0.0,1.0);
     vec4 wp=modelMatrix*instanceMatrix*vec4(p,1.0);
     float gust=sin(wp.x*0.09+uTime*1.9)+cos(wp.z*0.08+uTime*1.4)*0.6;
     wp.x+=gust*0.26*vH*vH;
     wp.z+=gust*0.12*vH*vH;
     vCol=instanceColor;
     vec4 mv=viewMatrix*wp;
     vDist=-mv.z;
     gl_Position=projectionMatrix*mv;
    }`,
   fragmentShader:`
    uniform vec3 uFogCol;
    uniform float uFogDensity;
    varying float vH;
    varying vec3 vCol;
    varying float vDist;
    void main(){
     vec3 col=mix(vCol*0.58,vCol*1.28,vH);
     float f=1.0-exp(-uFogDensity*uFogDensity*vDist*vDist);
     col=mix(col,uFogCol,clamp(f,0.0,1.0));
     gl_FragColor=vec4(col,1.0);
    }`
  });
  this.grass=new THREE.InstancedMesh(bladeGeo,this.grassMat,N);
  const r=mulberry32(8080),M=new THREE.Matrix4(),Q=new THREE.Quaternion(),S=new THREE.Vector3(),P=new THREE.Vector3(),E=new THREE.Euler(),C=new THREE.Color();
  let placed=0;
  for(let i=0;i<N*18&&placed<N;i++){
   const x=(r()-.5)*460,z=(r()-.5)*460+30;
   const h=heightAt(x,z);
   if(h<WATER_Y+1.0||h>26||slopeAt(x,z)>.46||roadDist(x,z)<4.8)continue;
   if(Math.hypot(x-VILLAGE.x,z-VILLAGE.z)<16)continue;
   if(Math.hypot(x-RUINS.x,z-RUINS.y)<26)continue;
   const bio=biomeAt(x,z);
   E.set(0,r()*6.283,0);Q.setFromEuler(E);
   const s=.8+r()*.8;
   P.set(x,h-.05,z);S.set(s,s*(bio==='molino'?1.45:1.0),s);
   M.compose(P,Q,S);this.grass.setMatrixAt(placed,M);
   if(bio==='molino')C.setHSL(.13,.66,.54+r()*.08); // espigas doradas
   else if(bio==='sakura')C.setHSL(.29,.52,.5+r()*.08);
   else C.setHSL(.27+r()*.03,.56,.44+r()*.09);
   this.grass.setColorAt(placed,C);
   placed++;
  }
  this.grass.count=placed;
  if(this.grass.instanceColor)this.grass.instanceColor.needsUpdate=true;
  this.scene.add(this.grass);
 }

 _rocks(){
  const r=this.rng,M=new THREE.Matrix4(),Q=new THREE.Quaternion(),S=new THREE.Vector3(),P=new THREE.Vector3(),E=new THREE.Euler();
  const n=this.q==='baja'?100:260;
  this.rocks=this._inst(new THREE.DodecahedronGeometry(1,0),toon(0x808492),n,true);
  this.rockPts=[];let placed=0;
  for(let i=0;i<n*14&&placed<n;i++){
   const x=(r()-.5)*WORLD*.9,z=(r()-.5)*WORLD*.9,h=heightAt(x,z);
   if(h<WATER_Y+.5||roadDist(x,z)<5.5)continue;
   if(Math.hypot(x-VILLAGE.x,z-VILLAGE.z)<24)continue;
   E.set(r()*3,r()*6.28,r()*3);Q.setFromEuler(E);const s=.55+r()*2.2;
   P.set(x,h+.15*s,z);S.set(s,s*(.55+r()*.55),s);M.compose(P,Q,S);this.rocks.setMatrixAt(placed,M);
   this.rockPts.push({x,z,h,s,alive:true,respawn:0});placed++;
  }
  this.rocks.count=placed;
  // arena brillante en la orilla del lago
  this.sandPts=[];
  for(let i=0;i<44;i++){
   const a=r()*6.283,d=65+r()*36,x=LAKE.x+Math.cos(a)*d,z=LAKE.y+Math.sin(a)*d,h=heightAt(x,z);
   if(h>WATER_Y+1.8||h<WATER_Y-.2)continue;
   this.sandPts.push({x,z,h:h+.18,alive:true,respawn:0});
  }
  this.sand=this._inst(new THREE.DodecahedronGeometry(.52,0),toon(0xecd494),this.sandPts.length);
  this.sandPts.forEach((p,i)=>{M.makeTranslation(p.x,p.h,p.z);this.sand.setMatrixAt(i,M)});
 }

 _house(x,z,rot,w=5.2,d=4.4,h=3.2,roof=0xa84a36){
  const g=new THREE.Group();
  const mStone=toon(0x8a8c98),mWall=toon(0xf4ead6),mWood=toon(0x5e3c24),mRoof=toon(roof);
  // cimiento de piedra
  const fnd=new THREE.Mesh(new THREE.BoxGeometry(w+.3,.65,d+.3),mStone);fnd.position.y=.32;g.add(fnd);
  // cuerpo con entramado de madera
  const body=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mWall);body.position.y=.65+h/2;body.castShadow=this.q!=='baja';g.add(body);
  for(const sx of [-1,1])for(const sz of [-1,1]){
   const beam=new THREE.Mesh(new THREE.BoxGeometry(.22,h+.1,.22),mWood);
   beam.position.set(sx*w/2,.65+h/2,sz*d/2);g.add(beam);
  }
  const cross=new THREE.Mesh(new THREE.BoxGeometry(w+.12,.18,d+.12),mWood);cross.position.y=.65+h*.52;g.add(cross);
  // tejado a dos aguas estilizado
  const rf=new THREE.Mesh(new THREE.ConeGeometry(Math.max(w,d)*.82,h*.95,4),mRoof);
  rf.position.y=.65+h+h*.45;rf.rotation.y=Math.PI/4;rf.castShadow=this.q!=='baja';g.add(rf);
  // chimenea
  const chim=new THREE.Mesh(new THREE.BoxGeometry(.65,1.8,.65),mStone);
  chim.position.set(-w*.28,.65+h+h*.42,-d*.2);g.add(chim);
  this.smoke.push(new THREE.Vector3(x-w*.28,heightAt(x,z)+.65+h+h*.42+.9,z-d*.2));
  // puerta y ventana luminosa
  const door=new THREE.Mesh(new THREE.BoxGeometry(1.05,1.85,.18),mWood);door.position.set(0,1.58,d/2+.05);g.add(door);
  const win=new THREE.Mesh(new THREE.BoxGeometry(.85,.85,.12),new THREE.MeshLambertMaterial({color:0x324666,emissive:0xffcc66,emissiveIntensity:0}));
  win.position.set(w*.28,.65+h*.62,d/2+.05);g.add(win);g.userData.win=win;
  // jardinera
  const fbox=new THREE.Mesh(new THREE.BoxGeometry(1.05,.24,.32),mWood);fbox.position.set(w*.28,.65+h*.38,d/2+.16);g.add(fbox);
  const flo=new THREE.Mesh(new THREE.BoxGeometry(.9,.18,.22),toon(0xff7aa8));flo.position.set(w*.28,.65+h*.5,d/2+.16);g.add(flo);
  g.position.set(x,heightAt(x,z)-.15,z);g.rotation.y=rot;
  this.scene.add(g);this.buildings.push(g);return g;
 }

 _village(){
  this.houses=[];
  const spots=[
   [-19,-10,.45],[19,-11,-.55],[-21,12,1.25],[21,13,-1.3],[-5,-23,.1],[11,-22,-.25],
   [-28,2,1.5],[28,4,-1.5],[-12,26,.35],[15,27,-.4],[2,-34,0],[25,-25,-.85]
  ];
  const roofs=[0xb24a38,0x4862a8,0x8a528a,0xb24a38,0x3a7a62];
  spots.forEach((s,i)=>{this.houses.push(this._house(VILLAGE.x+s[0],VILLAGE.z+s[1],s[2],4.6+(i%3)*.8,4.0,3.0+(i%2)*.4,roofs[i%roofs.length]))});
  this.houses.forEach(h=>h.visible=false);
  this.settleLevel=1;

  // plaza empedrada central
  const plaza=new THREE.Mesh(new THREE.CircleGeometry(15,28),toon(0xc8bda8,{soft:true}));
  plaza.rotation.x=-Math.PI/2;plaza.position.set(VILLAGE.x,heightAt(VILLAGE.x,VILLAGE.z)+.06,VILLAGE.z);
  plaza.receiveShadow=this.q!=='baja';this.scene.add(plaza);

  // pozo / fuente central mejorada
  const well=new THREE.Group();
  const base=new THREE.Mesh(new THREE.CylinderGeometry(1.7,2.0,1.05,12),toon(0x9498a4));base.position.y=.52;well.add(base);
  const water=new THREE.Mesh(new THREE.CylinderGeometry(1.42,1.42,.12,12),new THREE.MeshPhongMaterial({color:0x36a2c8,shininess:120}));water.position.y=.98;well.add(water);
  for(const sx of [-1,1]){const p=new THREE.Mesh(new THREE.BoxGeometry(.22,3.2,.22),toon(0x6e4a30));p.position.set(sx*1.5,1.6,0);well.add(p)}
  const wr=new THREE.Mesh(new THREE.ConeGeometry(2.35,1.25,4),toon(0xa84a36));wr.position.y=3.55;wr.rotation.y=Math.PI/4;well.add(wr);
  well.position.set(VILLAGE.x,heightAt(VILLAGE.x,VILLAGE.z),VILLAGE.z);this.scene.add(well);
  this.well=well;this.wellWater=water;

  // fogata con piedras
  const firePos=new THREE.Vector3(VILLAGE.x+6,heightAt(VILLAGE.x+6,VILLAGE.z+9),VILLAGE.z+9);
  const fire=new THREE.PointLight(0xff9238,0,28);fire.position.set(firePos.x,firePos.y+1.3,firePos.z);this.scene.add(fire);this.fire=fire;
  const logM=toon(0x4c3220),stM=toon(0x787c88);
  for(let i=0;i<7;i++){
   const a=i/7*6.283;const st=new THREE.Mesh(new THREE.DodecahedronGeometry(.26,0),stM);
   st.position.set(firePos.x+Math.cos(a)*.95,firePos.y+.1,firePos.z+Math.sin(a)*.95);this.scene.add(st);
  }
  for(let i=0;i<4;i++){const l=new THREE.Mesh(new THREE.CylinderGeometry(.14,.14,1.3,5),logM);l.position.set(firePos.x,firePos.y+.22,firePos.z);l.rotation.z=1.2;l.rotation.y=i*1.55;this.scene.add(l)}
  this.flameMesh=new THREE.Mesh(new THREE.ConeGeometry(.42,1.1,6),new THREE.MeshBasicMaterial({color:0xff9b28,transparent:true,opacity:.9}));
  this.flameMesh.position.set(firePos.x,firePos.y+.72,firePos.z);this.scene.add(this.flameMesh);

  // puesto del mercado de Sora (toldo a rayas)
  const stall=new THREE.Group();
  const table=new THREE.Mesh(new THREE.BoxGeometry(3.4,1.0,1.4),toon(0x7c5030));table.position.y=.5;stall.add(table);
  for(const [px,pz] of [[-1.6,-.6],[1.6,-.6],[-1.6,.6],[1.6,.6]]){
   const p=new THREE.Mesh(new THREE.BoxGeometry(.16,2.8,.16),toon(0x5a3a22));p.position.set(px,1.4,pz);stall.add(p);
  }
  const awning=new THREE.Mesh(new THREE.BoxGeometry(3.9,.18,2.2),toon(0x2e8858));awning.position.set(0,2.7,0);awning.rotation.x=.16;stall.add(awning);
  const stripe=new THREE.Mesh(new THREE.BoxGeometry(3.92,.2,.7),toon(0xf8ecd0));stripe.position.set(0,2.71,0);stripe.rotation.x=.16;stall.add(stripe);
  stall.position.set(VILLAGE.x+12,heightAt(VILLAGE.x+12,VILLAGE.z+5),VILLAGE.z+5);stall.rotation.y=-.5;this.scene.add(stall);

  // fragua al aire libre de Herrero Kael
  const forge=new THREE.Group();
  const hearth=new THREE.Mesh(new THREE.BoxGeometry(2.6,1.3,1.8),toon(0x5e606e));hearth.position.y=.65;forge.add(hearth);
  const coal=new THREE.Mesh(new THREE.BoxGeometry(1.5,.25,1.0),toon(0xff6620,{emissive:0xff4400,emissiveIntensity:1.5}));coal.position.set(0,1.35,0);forge.add(coal);
  const chimney=new THREE.Mesh(new THREE.BoxGeometry(1.1,2.6,1.0),toon(0x4f5260));chimney.position.set(-.6,2.5,-.3);forge.add(chimney);
  const anvil=new THREE.Mesh(new THREE.BoxGeometry(.95,.55,.45),toon(0x303440));anvil.position.set(2.0,.62,.4);forge.add(anvil);
  const aBase=new THREE.Mesh(new THREE.CylinderGeometry(.32,.4,.4,7),toon(0x6e4a2e));aBase.position.set(2.0,.2,.4);forge.add(aBase);
  const fL=new THREE.PointLight(0xff6a24,1.6,12);fL.position.set(0,1.8,.4);forge.add(fL);
  forge.position.set(VILLAGE.x-15,heightAt(VILLAGE.x-15,VILLAGE.z+2),VILLAGE.z+2);forge.rotation.y=.65;this.scene.add(forge);

  // glorieta curativa de Yuki (pétalos suaves)
  const arbor=new THREE.Group();
  for(let i=0;i<4;i++){const a=i*Math.PI/2+Math.PI/4;const p=new THREE.Mesh(new THREE.CylinderGeometry(.12,.14,3.0,6),toon(0x6e4e3c));p.position.set(Math.cos(a)*1.9,1.5,Math.sin(a)*1.9);arbor.add(p)}
  const dome=new THREE.Mesh(new THREE.SphereGeometry(2.5,12,8,0,Math.PI*2,0,Math.PI*.48),toon(0xf49ec0));dome.position.y=2.8;arbor.add(dome);
  arbor.position.set(VILLAGE.x-12,heightAt(VILLAGE.x-12,VILLAGE.z+9),VILLAGE.z+9);this.scene.add(arbor);

  // estandartes reales en la plaza
  const bTex=bannerTex('#1e3d78','#ffd24a');
  const bMat=new THREE.MeshToonMaterial({map:bTex,side:THREE.DoubleSide,gradientMap:toon(0xffffff).gradientMap});
  for(const [bx,bz] of [[-7,-12],[7,-12]]){
   const pole=new THREE.Mesh(new THREE.CylinderGeometry(.08,.11,5.2,6),toon(0x4e4238));
   pole.position.set(VILLAGE.x+bx,heightAt(VILLAGE.x+bx,VILLAGE.z+bz)+2.6,VILLAGE.z+bz);this.scene.add(pole);
   const flag=new THREE.Mesh(new THREE.PlaneGeometry(1.4,2.8),bMat);
   flag.position.set(VILLAGE.x+bx,heightAt(VILLAGE.x+bx,VILLAGE.z+bz)+3.6,VILLAGE.z+bz+.15);this.scene.add(flag);
  }

  // farolas mágicas de la plaza
  this.lampPts=[];
  const lampM=toon(0x34384a);
  for(const [lx,lz] of [[-9,-15],[9,-15],[-14,6],[14,6],[-9,15],[9,15]]){
   const g=new THREE.Group();
   const pole=new THREE.Mesh(new THREE.CylinderGeometry(.09,.14,3.6,6),lampM);pole.position.y=1.8;g.add(pole);
   const orb=new THREE.Mesh(new THREE.OctahedronGeometry(.34,0),toon(0x88eeff,{emissive:0x44ccee,emissiveIntensity:0}));orb.position.y=3.75;g.add(orb);
   const L=new THREE.PointLight(0x66ddee,0,22);L.position.y=3.75;g.add(L);
   g.position.set(VILLAGE.x+lx,heightAt(VILLAGE.x+lx,VILLAGE.z+lz),VILLAGE.z+lz);
   this.scene.add(g);this.lampPts.push({g,orb,L,off:true});
  }
 }

 _windmillAndFields(){
  // Molino de viento gigante (conocimiento moderno de Han Jiho)
  const g=new THREE.Group();
  const tower=new THREE.Mesh(new THREE.CylinderGeometry(2.6,4.2,14,10),toon(0xeee2cc));tower.position.y=7;tower.castShadow=true;g.add(tower);
  const cap=new THREE.Mesh(new THREE.ConeGeometry(3.4,3.4,10),toon(0xa24634));cap.position.y=15.5;g.add(cap);
  const door=new THREE.Mesh(new THREE.BoxGeometry(1.6,2.6,.2),toon(0x5e3c24));door.position.set(0,1.3,3.9);g.add(door);
  // aspas giratorias
  const blades=new THREE.Group();blades.position.set(0,12.2,3.4);g.add(blades);
  const hub=new THREE.Mesh(new THREE.CylinderGeometry(.55,.55,.8,8),toon(0x4e3222));hub.rotation.x=Math.PI/2;blades.add(hub);
  for(let i=0;i<4;i++){
   const arm=new THREE.Group();arm.rotation.z=i*Math.PI/2;
   const spar=new THREE.Mesh(new THREE.BoxGeometry(.26,8.2,.2),toon(0x5e3a20));spar.position.y=4.1;arm.add(spar);
   const sail=new THREE.Mesh(new THREE.BoxGeometry(1.8,6.4,.08),toon(0xfaf0d8));sail.position.set(.95,4.8,.08);arm.add(sail);
   blades.add(arm);
  }
  this.windmillBlades=blades;
  g.position.set(WINDMILL.x,heightAt(WINDMILL.x,WINDMILL.y),WINDMILL.y);g.rotation.y=-.8;
  this.scene.add(g);
  // balas de paja y valla de madera
  for(let i=0;i<6;i++){
   const bx=WINDMILL.x+Math.cos(i*1.1)*12,bz=WINDMILL.y+Math.sin(i*1.1)*12;
   const hay=new THREE.Mesh(new THREE.CylinderGeometry(.8,.8,1.3,10),toon(0xe6c052));
   hay.rotation.z=Math.PI/2;hay.rotation.y=i;hay.position.set(bx,heightAt(bx,bz)+.65,bz);this.scene.add(hay);
  }
 }

 _lakesideProps(){
  // Embarcadero de madera en Lago Espejo
  const dock=new THREE.Group();
  const px=-89,pz=126;
  const deck=new THREE.Mesh(new THREE.BoxGeometry(4.2,.35,14),toon(0x7c5434));deck.position.set(0,WATER_Y+1.65,7);dock.add(deck);
  for(let i=0;i<4;i++)for(const sx of [-1.7,1.7]){
   const post=new THREE.Mesh(new THREE.CylinderGeometry(.2,.2,5.0,6),toon(0x563820));post.position.set(sx,WATER_Y-.2,i*4.2+1);dock.add(post);
  }
  const boat=new THREE.Group();
  const hull=new THREE.Mesh(new THREE.BoxGeometry(1.7,.65,3.8),toon(0x6e4628));hull.position.y=.15;boat.add(hull);
  const bench=new THREE.Mesh(new THREE.BoxGeometry(1.5,.12,.45),toon(0x9a6d40));bench.position.y=.48;boat.add(bench);
  boat.position.set(3.2,WATER_Y+.1,11);dock.add(boat);this.boat=boat;
  dock.position.set(px,0,pz);dock.lookAt(LAKE.x,0,LAKE.y);this.scene.add(dock);
  // juncos y nenúfares
  const r=mulberry32(711);
  for(let i=0;i<22;i++){
   const a=r()*6.283,d=58+r()*40;
   const x=LAKE.x+Math.cos(a)*d,z=LAKE.y+Math.sin(a)*d;
   if(heightAt(x,z)<WATER_Y-.2&&heightAt(x,z)>WATER_Y-2.8){
    const pad=new THREE.Mesh(new THREE.CylinderGeometry(.9+r()*.7,.9+r()*.7,.08,8),toon(0x2e8a48));
    pad.position.set(x,WATER_Y+.06,z);this.scene.add(pad);
   }
  }
 }

 _worldTree(){
  // Colosal Árbol del Maná en el corazón del Bosque Sakura (hito visible desde todo el valle!)
  const g=new THREE.Group();
  const mBark=toon(0x4c3430),mBloss=toon(0xffa4cc,{emissive:0x661a44,emissiveIntensity:.25}),
        mCore=toon(0x7af4ff,{emissive:0x2ad0ff,emissiveIntensity:1.2});
  const trunk=new THREE.Mesh(new THREE.CylinderGeometry(2.6,5.2,22,10),mBark);trunk.position.y=11;trunk.castShadow=true;g.add(trunk);
  // raíces luminosas
  for(let i=0;i<6;i++){
   const a=i/6*6.283;
   const root=new THREE.Mesh(new THREE.ConeGeometry(1.6,9,6),mBark);
   root.position.set(Math.cos(a)*4.2,2.2,Math.sin(a)*4.2);root.rotation.z=-Math.cos(a)*.85;root.rotation.x=Math.sin(a)*.85;g.add(root);
   const vein=new THREE.Mesh(new THREE.OctahedronGeometry(.55,0),mCore);
   vein.position.set(Math.cos(a)*4.4,1.2,Math.sin(a)*4.4);g.add(vein);
  }
  // copa colosal de pétalos y maná
  for(const [ox,oy,oz,rad,col] of [
   [0,25,0,12,0xff9cc6],[-8,22,4,8.5,0xffb8d8],[8,23,-3,9,0xff8ec0],[2,28,6,7.5,0xd4f4ff],[-5,26,-6,8,0xffa8d2]
  ]){
   const puff=new THREE.Mesh(new THREE.DodecahedronGeometry(rad,1),toon(col,{emissive:col===0xd4f4ff?0x2288aa:0x551133,emissiveIntensity:.18}));
   puff.scale.set(1.1,.78,1.05);puff.position.set(ox,oy,oz);g.add(puff);
  }
  g.position.set(SAKURA.x,heightAt(SAKURA.x,SAKURA.y)-.8,SAKURA.y);
  this.scene.add(g);this.worldTree=g;
 }

 _ruins(){
  // Ruinas del Sol: anfiteatro de piedra antigua, arcos rotos y braseros dorados
  const g=new THREE.Group();
  const mStone=toon(0xc8a472),mMoss=toon(0x6e8850),mGold=toon(0xffb848,{emissive:0xff7718,emissiveIntensity:1.1});
  // suelo circular
  const floor=new THREE.Mesh(new THREE.CircleGeometry(18,24),toon(0xb89668,{soft:true}));
  floor.rotation.x=-Math.PI/2;floor.position.y=.12;g.add(floor);
  // pilares en círculo (algunos rotos)
  for(let i=0;i<10;i++){
   const a=i/10*6.283;
   const h=i%3===0?4.5:9.2;
   const col=new THREE.Mesh(new THREE.CylinderGeometry(.75,.9,h,8),mStone);
   col.position.set(Math.cos(a)*16,h/2,Math.sin(a)*16);col.castShadow=true;g.add(col);
   if(h>6){
    const cap=new THREE.Mesh(new THREE.BoxGeometry(2.1,.5,2.1),mStone);cap.position.set(Math.cos(a)*16,h+.25,Math.sin(a)*16);g.add(cap);
   }else{
    const moss=new THREE.Mesh(new THREE.DodecahedronGeometry(.8,0),mMoss);moss.position.set(Math.cos(a)*16,h,Math.sin(a)*16);g.add(moss);
   }
  }
  // gran arco central roto
  const arch=new THREE.Mesh(new THREE.TorusGeometry(9,1.15,8,20,Math.PI),mStone);
  arch.position.set(0,5.2,-12);g.add(arch);
  for(const sx of [-9,9]){const p=new THREE.Mesh(new THREE.BoxGeometry(2.2,5.6,2.2),mStone);p.position.set(sx,2.8,-12);g.add(p)}
  // braseros solares
  for(const [bx,bz] of [[-5,5],[5,5],[0,-8]]){
   const ped=new THREE.Mesh(new THREE.CylinderGeometry(.7,.9,1.4,7),mStone);ped.position.set(bx,.7,bz);g.add(ped);
   const flame=new THREE.Mesh(new THREE.OctahedronGeometry(.45,0),mGold);flame.position.set(bx,1.75,bz);g.add(flame);
  }
  g.position.set(RUINS.x,heightAt(RUINS.x,RUINS.y)-.1,RUINS.y);
  this.scene.add(g);
 }

 _northGate(){
  // Gran Puerta / Arco Real en el paso hacia la Cordillera del Abismo
  const g=new THREE.Group();
  const mStone=toon(0x9ca2b2),mTrim=toon(0x4a5470);
  for(const sx of [-9,9]){
   const tow=new THREE.Mesh(new THREE.BoxGeometry(4.4,13,4.4),mStone);tow.position.set(sx,6.5,0);tow.castShadow=true;g.add(tow);
   const top=new THREE.Mesh(new THREE.ConeGeometry(3.4,4.2,4),mTrim);top.position.set(sx,15,0);top.rotation.y=Math.PI/4;g.add(top);
  }
  const span=new THREE.Mesh(new THREE.BoxGeometry(16,2.4,3.2),mStone);span.position.set(0,10.5,0);g.add(span);
  g.position.set(-4,heightAt(-4,-115)-.6,-115);
  this.scene.add(g);
 }

 _waystones(){
  // 6 Santuarios de Teletransporte (estilo Estatua de los Siete / Torre Sheikah)
  this.waystones=[];
  WAYSTONES.forEach(d=>{
   const g=new THREE.Group();
   const base=new THREE.Mesh(new THREE.CylinderGeometry(2.2,2.6,.7,8),toon(0x646a7c));base.position.y=.35;g.add(base);
   const ring=new THREE.Mesh(new THREE.TorusGeometry(2.1,.12,6,24),new THREE.MeshBasicMaterial({color:0x66e8ff,transparent:true,opacity:.7}));
   ring.rotation.x=Math.PI/2;ring.position.y=.72;g.add(ring);
   const pillar=new THREE.Mesh(new THREE.OctahedronGeometry(.85,0),toon(0x6a7c96,{emissive:0x2288aa,emissiveIntensity:.35}));
   pillar.scale.set(1,2.6,1);pillar.position.y=3.2;g.add(pillar);
   const light=new THREE.PointLight(0x66e8ff,0,18);light.position.y=3.4;g.add(light);
   const y=heightAt(d.x,d.z);
   g.position.set(d.x,y,d.z);
   this.scene.add(g);
   this.waystones.push({def:d,g,pillar,ring,light,x:d.x,y,z:d.z,unlocked:!!d.defaultOpen});
  });
 }

 setWaystoneUnlocked(id,on=true){
  const w=this.waystones.find(x=>x.def.id===id);
  if(w)w.unlocked=on;
 }

 _chests(){
  // 8 Cofres del Tesoro escondidos por todo el mundo
  this.chests=[];
  CHEST_DEFS.forEach(d=>{
   const g=new THREE.Group();
   const body=new THREE.Mesh(new THREE.BoxGeometry(1.15,.68,.78),toon(0x7c4a24));body.position.y=.34;g.add(body);
   const trim=new THREE.Mesh(new THREE.BoxGeometry(1.22,.1,.84),toon(0xffd24a));trim.position.y=.62;g.add(trim);
   const lid=new THREE.Group();lid.position.set(0,.68,-.39);g.add(lid);
   const lidM=new THREE.Mesh(new THREE.BoxGeometry(1.18,.3,.82),toon(0x6c3e1c));lidM.position.set(0,.15,.39);lid.add(lidM);
   const glow=new THREE.Mesh(new THREE.OctahedronGeometry(.22,0),new THREE.MeshBasicMaterial({color:0xffdf6a}));glow.position.set(0,.55,0);g.add(glow);
   const y=heightAt(d.x,d.z);
   g.position.set(d.x,y,d.z);this.scene.add(g);
   this.chests.push({def:d,g,lid,glow,x:d.x,y,z:d.z,opened:false});
  });
 }

 setChestOpened(id,on=true){
  const c=this.chests.find(x=>x.def.id===id);
  if(!c)return;
  c.opened=on;
  if(on){c.lid.rotation.x=-1.6;c.glow.visible=false}
  else{c.lid.rotation.x=0;c.glow.visible=true}
 }

 _signposts(){
  // Carteles de madera en cruces de caminos (orientación diegética)
  for(const [x,z,rot] of [[18,54,0],[-20,66,-.8],[-3,24,1.5],[72,53,.4]]){
   const g=new THREE.Group();
   const post=new THREE.Mesh(new THREE.CylinderGeometry(.1,.12,2.2,6),toon(0x5e3c24));post.position.y=1.1;g.add(post);
   const board=new THREE.Mesh(new THREE.BoxGeometry(1.2,.42,.08),toon(0x9a6d40));board.position.set(.25,1.8,0);g.add(board);
   g.position.set(x,heightAt(x,z),z);g.rotation.y=rot;this.scene.add(g);
  }
 }

 setSettleLevel(n){
  this.settleLevel=n;
  this.houses.forEach((h,i)=>h.visible=i<Math.min(this.houses.length,2+n*3));
  this.lampsOn=n>=4;
  if(this.wellWater)this.wellWater.material.color.set(n>=2?0x38d0f0:0x3a6e5c);
 }

 _castle(){
  const g=new THREE.Group();const st=toon(0xdfd6c6);const roof=toon(0x3258b2);const gold=toon(0xffd24a);
  const keep=new THREE.Mesh(new THREE.BoxGeometry(14,19,11),st);keep.position.y=9.5;keep.castShadow=true;g.add(keep);
  for(const [tx,tz] of [[-9,-7],[9,-7],[-9,7],[9,7]]){
   const t=new THREE.Mesh(new THREE.CylinderGeometry(2.6,3.1,23,9),st);t.position.set(tx,11.5,tz);t.castShadow=true;g.add(t);
   const c=new THREE.Mesh(new THREE.ConeGeometry(3.6,6,9),roof);c.position.set(tx,26,tz);g.add(c);
   const f=new THREE.Mesh(new THREE.OctahedronGeometry(.5,0),gold);f.position.set(tx,29.3,tz);g.add(f);
  }
  const wall=new THREE.Mesh(new THREE.BoxGeometry(28,8,1.8),st);wall.position.set(0,4,10);g.add(wall);
  const gate=new THREE.Mesh(new THREE.BoxGeometry(4,5.8,.7),toon(0x4a3220));gate.position.set(0,2.9,10.6);g.add(gate);
  for(let i=-3;i<=3;i++){const b=new THREE.Mesh(new THREE.BoxGeometry(1.5,1.5,2.0),st);b.position.set(i*3.8,8.6,10);g.add(b)}
  const flag=new THREE.Mesh(new THREE.PlaneGeometry(3.2,1.8),new THREE.MeshBasicMaterial({color:0xd93832,side:THREE.DoubleSide}));
  flag.position.set(1.8,29,0);g.add(flag);this.castleFlag=flag;
  const pole=new THREE.Mesh(new THREE.CylinderGeometry(.09,.09,5.5),st);pole.position.set(0,27.5,0);g.add(pole);
  const cx=VILLAGE.x-4,cz=VILLAGE.z-48,cy=heightAt(cx,cz);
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
  const ring=new THREE.Mesh(new THREE.TorusGeometry(4.8,.62,12,42),toon(0x282038,{emissive:0x7828cc,emissiveIntensity:.65}));
  ring.position.y=5.6;g.add(ring);this.portalRing=ring;
  const disc=new THREE.Mesh(new THREE.CircleGeometry(4.4,32),new THREE.MeshBasicMaterial({color:0x9644ff,transparent:true,opacity:.6,side:THREE.DoubleSide}));
  disc.position.y=5.6;g.add(disc);this.portalDisc=disc;
  // monolitos de obsidiana en círculo
  for(let i=0;i<6;i++){
   const a=i/6*6.283;const ob=new THREE.Mesh(new THREE.ConeGeometry(1.1,6.5,5),toon(0x1f192c));
   ob.position.set(Math.cos(a)*9.5,3.2,Math.sin(a)*9.5);g.add(ob);
  }
  const L=new THREE.PointLight(0xa04aff,2.6,38);L.position.y=5.6;g.add(L);this.portalL=L;
  const px=PORTAL.x,pz=PORTAL.y;
  g.position.set(px,heightAt(px,pz),pz);g.lookAt(VILLAGE.x,g.position.y,VILLAGE.z);
  this.scene.add(g);this.portal=g;this.portalOpen=true;
  const pad=new THREE.Mesh(new THREE.CylinderGeometry(7.2,8.0,.7,12),toon(0x3a324a,{emissive:0x2e164f,emissiveIntensity:.45}));
  pad.position.set(px,heightAt(px,pz)+.12,pz);this.scene.add(pad);
 }
 closePortal(){this.portalOpen=false}

 _islands(){
  this.islands=[];
  const r=mulberry32(555);
  for(let i=0;i<7;i++){
   const g=new THREE.Group();
   const rad=7+r()*6;
   const rock=new THREE.Mesh(new THREE.ConeGeometry(rad,12+r()*6,7),toon(0x7c6e60));
   rock.rotation.x=Math.PI;rock.position.y=-5.5;g.add(rock);
   const top=new THREE.Mesh(new THREE.CylinderGeometry(rad,rad*.95,1.6,9),toon(0x4aa854));g.add(top);
   for(let t=0;t<3;t++){
    const tr=new THREE.Mesh(new THREE.ConeGeometry(1.3,3.2,6),toon(i%2===0?0x2e8244:0xff9cc6));
    tr.position.set((r()-.5)*rad,2.2,(r()-.5)*rad);g.add(tr);
   }
   const fall=new THREE.Mesh(new THREE.PlaneGeometry(1.8,14),new THREE.MeshBasicMaterial({color:0x8ee8ff,transparent:true,opacity:.55,side:THREE.DoubleSide}));
   fall.position.set(rad*.78,-6,0);g.add(fall);
   const a=i/7*6.283+.5,d=165+r()*165;
   g.position.set(Math.cos(a)*d,58+r()*32,Math.sin(a)*d-35);
   g.userData={by:g.position.y,ph:r()*9};
   this.scene.add(g);this.islands.push(g);
  }
 }

 _beacons(){
  this.beacons=[];
  for(let i=0;i<4;i++){
   const g=new THREE.Group();
   const beam=new THREE.Mesh(new THREE.CylinderGeometry(.55,1.3,38,8,1,true),new THREE.MeshBasicMaterial({color:0x66f0ff,transparent:true,opacity:.32,side:THREE.DoubleSide,depthWrite:false}));
   beam.position.y=19;g.add(beam);
   const ring=new THREE.Mesh(new THREE.TorusGeometry(1.9,.1,6,24),new THREE.MeshBasicMaterial({color:0x9ff6ff,transparent:true,opacity:.85,depthWrite:false}));
   ring.rotation.x=Math.PI/2;ring.position.y=.45;g.add(ring);
   g.visible=false;this.scene.add(g);this.beacons.push({g,beam,ring,active:false});
  }
 }
 setBeacon(i,x,z,on=true){
  const b=this.beacons[i];if(!b)return;
  b.active=on&&x!==undefined;b.g.visible=b.active;
  if(b.active)b.g.position.set(x,heightAt(x,z),z);
 }

 _rainSys(){
  const n=this.q==='baja'?500:1400,pos=new Float32Array(n*3),r=mulberry32(31);
  for(let i=0;i<n;i++){pos[i*3]=(r()-.5)*96;pos[i*3+1]=r()*48;pos[i*3+2]=(r()-.5)*96}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(pos,3));
  this.rainMesh=new THREE.Points(g,new THREE.PointsMaterial({color:0xb8d8ff,size:.18,transparent:true,opacity:0,depthWrite:false}));
  this.rainMesh.visible=false;this.scene.add(this.rainMesh);
 }

 _ambientParticles(){
  // pétalos sakura alrededor del Árbol del Maná
  const pN=this.q==='baja'?80:220,pPos=new Float32Array(pN*3),r=mulberry32(99);
  for(let i=0;i<pN;i++){
   pPos[i*3]=SAKURA.x+(r()-.5)*95;
   pPos[i*3+1]=heightAt(SAKURA.x,SAKURA.y)+2+r()*26;
   pPos[i*3+2]=SAKURA.y+(r()-.5)*95;
  }
  const pg=new THREE.BufferGeometry();pg.setAttribute('position',new THREE.BufferAttribute(pPos,3));
  const spark=getSparkTex();
  this.petals=new THREE.Points(pg,new THREE.PointsMaterial({map:spark,color:0xffb2d4,size:.65,transparent:true,opacity:.92,depthWrite:false,alphaTest:.05}));
  this.scene.add(this.petals);

  // luciérnagas doradas/cian que aparecen de noche
  const fN=this.q==='baja'?60:160,fPos=new Float32Array(fN*3);
  for(let i=0;i<fN;i++){
   const x=(r()-.5)*320,z=(r()-.5)*320+50;
   fPos[i*3]=x;fPos[i*3+1]=Math.max(WATER_Y+1,heightAt(x,z))+1+r()*3.5;fPos[i*3+2]=z;
  }
  const fg=new THREE.BufferGeometry();fg.setAttribute('position',new THREE.BufferAttribute(fPos,3));
  this.fireflies=new THREE.Points(fg,new THREE.PointsMaterial({map:spark,color:0xd8ff88,size:.62,transparent:true,opacity:0,depthWrite:false,blending:THREE.AdditiveBlending}));
  this.scene.add(this.fireflies);
 }

 _minimapTex(){
  // Mapa topográfico de alta resolución (256×256) con sombreado de relieve (hillshade) y caminos
  const N=256,c=document.createElement('canvas');c.width=c.height=N;
  const x=c.getContext('2d'),img=x.createImageData(N,N);
  for(let j=0;j<N;j++)for(let i=0;i<N;i++){
   const wx=i/N*WORLD-HALF,wz=j/N*WORLD-HALF,h=heightAt(wx,wz);
   const e=3,hx=heightAt(wx+e,wz)-heightAt(wx-e,wz),hz=heightAt(wx,wz+e)-heightAt(wx,wz-e);
   const shade=clamp(0.84+(-hx*0.038-hz*0.032),0.56,1.18);
   const rd=roadDist(wx,wz),bio=biomeAt(wx,wz),s=Math.hypot(hx,hz)/(2*e);
   let r,g,b;
   if(h<WATER_Y){const d=clamp((WATER_Y-h)/16,0,1);r=lerp(62,18,d);g=lerp(186,78,d);b=lerp(212,148,d)}
   else if(h<WATER_Y+.7){r=228;g=208;b=152}
   else if(rd<4.2){r=206;g=176;b=122}
   else if(h>34){r=238;g=244;b=252}
   else if(s>.58){r=118;g=120;b=136}
   else if(bio==='ruinas'){r=196;g=162;b=114}
   else if(bio==='sakura'){r=232;g=164;b=196}
   else if(bio==='molino'){r=208;g=182;b=92}
   else if(h>15){r=58;g=118;b=68}
   else{r=92;g=158;b=78}
   // curvas de nivel sutiles
   if(h>=WATER_Y&&Math.abs((h%6)-3)<0.18){r*=.9;g*=.9;b*=.9}
   const k=(j*N+i)*4;
   img.data[k]=clamp(r*shade,0,255);
   img.data[k+1]=clamp(g*shade,0,255);
   img.data[k+2]=clamp(b*shade,0,255);
   img.data[k+3]=255;
  }
  x.putImageData(img,0,0);
  // contornos de caminos más nítidos
  x.strokeStyle='rgba(244,220,168,0.65)';x.lineWidth=1.8;x.lineCap='round';x.lineJoin='round';
  for(const poly of ROADS){
   x.beginPath();
   poly.forEach(([wx,wz],k)=>{
    const mx=(wx+HALF)/WORLD*N,mz=(wz+HALF)/WORLD*N;
    k?x.lineTo(mx,mz):x.moveTo(mx,mz);
   });
   x.stroke();
  }
  const t=new THREE.CanvasTexture(c);t.flipY=false;return t;
 }

 update(dt,camPos,playerPos){
  this.time=(this.time+dt/this.dayLen)%1;
  const a=this.time*6.283-1.57;
  const sx=Math.cos(a),sy=Math.sin(a);
  const sunDir=new THREE.Vector3(sx,sy,.35).normalize();
  this.night=clamp(-sy*2.1+.22,0,1);
  const day=1-this.night;
  const dusk=clamp(1-Math.abs(sy)*2.8,0,1)*(day>.12?1:0);
  const t=performance.now()*.001;
  // cielo estilizado
  const top=new THREE.Color().setHSL(.595,.78,.14+day*.33);
  const mid=new THREE.Color().setHSL(.57,.72,.22+day*.42);
  const bot=new THREE.Color().setHSL(.54,.62,.24+day*.58);
  bot.lerp(new THREE.Color(0xff9c5c),dusk*.78);
  mid.lerp(new THREE.Color(0xf48c78),dusk*.35);
  this.skyMat.uniforms.top.value.copy(top);
  this.skyMat.uniforms.mid.value.copy(mid);
  this.skyMat.uniforms.bot.value.copy(bot);
  this.skyMat.uniforms.sun.value.copy(sunDir);
  this.skyMat.uniforms.sunC.value.setHSL(.11,.85,.56+day*.32);
  this.skyMat.uniforms.uTime.value=t;
  this.skyMat.uniforms.uNight.value=this.night;
  // niebla aérea suave
  const fogCol=bot.clone().lerp(new THREE.Color(0x1b2844),this.night*.82);
  this.scene.fog.color.copy(fogCol);
  this.scene.fog.density=(this.q==='baja'?.0028:.0018)+this.rain*.0018;
  this.sky.position.copy(camPos);this.stars.position.copy(camPos);
  this.stars.material.opacity=this.night*.92;
  this.stars.rotation.y=this.time*.5;
  this.moons.forEach((m,i)=>{
   const ma=a+Math.PI+(i?.55:0)+m.userData.off*.1;
   m.position.set(camPos.x+Math.cos(ma)*480,camPos.y+Math.sin(ma)*420+50,camPos.z-310+i*140);
   m.visible=this.night>.1||i===1;
  });
  // nubes 3D flotando
  this.cloudMat.color.copy(new THREE.Color(0xffffff).lerp(new THREE.Color(0xffd0a8),dusk*.6).lerp(new THREE.Color(0x3a486e),this.night*.75));
  for(const cl of this.cloudGroup.children){
   cl.position.x+=cl.userData.sp*dt;
   if(cl.position.x>360)cl.position.x=-360;
  }
  // luces
  this.sun.position.set(playerPos.x+sx*95,playerPos.y+Math.max(.18,sy)*95,playerPos.z+34);
  this.sunT.position.copy(playerPos);
  this.sun.intensity=Math.max(0,sy)*2.3*day+.08;
  this.sun.color.setHSL(.1,.55,.78+clamp(sy,0,1)*.18).lerp(new THREE.Color(0xffa86a),dusk*.6);
  this.hemi.intensity=.22+day*.82;
  this.moonL.position.set(playerPos.x-sx*60,playerPos.y+50,playerPos.z-40);
  this.moonL.intensity=this.night*.45;
  // agua y hierba GLSL
  this.waterMat.uniforms.uTime.value=t;
  this.waterMat.uniforms.uSun.value.copy(sunDir);
  this.waterMat.uniforms.uSky.value.copy(bot);
  this.waterMat.uniforms.uSunCol.value.copy(this.skyMat.uniforms.sunC.value);
  this.grassMat.uniforms.uTime.value=t;
  this.grassMat.uniforms.uFogCol.value.copy(fogCol);
  this.grassMat.uniforms.uFogDensity.value=this.scene.fog.density;
  // molino y bote
  if(this.windmillBlades)this.windmillBlades.rotation.z-=dt*.65;
  if(this.boat){this.boat.rotation.z=Math.sin(t*1.2)*.06;this.boat.position.y=WATER_Y+.1+Math.sin(t*1.6)*.05}
  // ventanas, fogata y farolas
  const lit=this.night>.35;
  for(const h of this.houses)if(h.userData.win)h.userData.win.material.emissiveIntensity=lit?1.5:0;
  for(const lp of this.lampPts){
   const on=this.lampsOn&&!lp.off;
   const want=on&&lit?2.4:0;
   lp.L.intensity+=(want-lp.L.intensity)*Math.min(1,dt*3);
   lp.orb.material.emissiveIntensity=lp.L.intensity>.2?1.6:0;
  }
  this.fire.intensity=(lit?1.8:.65)+Math.sin(t*13)*.35;
  if(this.flameMesh){const s=.9+Math.sin(t*15)*.18;this.flameMesh.scale.set(s,1+Math.cos(t*12)*.22,s)}
  // santuarios y cofres
  for(const w of this.waystones){
   w.pillar.rotation.y+=dt*(w.unlocked?1.6:.4);
   w.pillar.position.y=3.2+Math.sin(t*2.4+w.x)*.22;
   w.pillar.material.emissive.setHex(w.unlocked?0x38e4ff:0x324c70);
   w.pillar.material.emissiveIntensity=w.unlocked?1.25:.3;
   w.ring.material.color.setHex(w.unlocked?0x66f0ff:0x556688);
   w.ring.material.opacity=w.unlocked?(.55+Math.sin(t*3.5)*.2):.28;
   w.light.intensity=w.unlocked?1.6:0;
  }
  for(const c of this.chests)if(!c.opened)c.glow.rotation.y+=dt*2.4;
 // partículas sakura y luciérnagas
 if(this.petals){
  const p=this.petals.geometry.attributes.position;
  for(let i=0;i<p.count;i++){
   let y=p.array[i*3+1]-dt*1.2,x=p.array[i*3]+Math.sin(t+i)*.02;
   if(y<heightAt(SAKURA.x,SAKURA.y)+.5)y+=26;
   p.array[i*3]=x;p.array[i*3+1]=y;
  }
  p.needsUpdate=true;
 }
 if(this.fireflies)this.fireflies.material.opacity=clamp((this.night-.2)*1.3,0,.9)*(.75+Math.sin(t*4)*.25);
 // respawns de recursos (evitar rotar InstancedMesh sobre el origen)
 for(const tp of this.trees)if(!tp.alive){tp.respawn-=dt;if(tp.respawn<=0){tp.alive=true;this._setTree(tp)}}
  for(const bp of this.bushPts)if(!bp.alive){bp.respawn-=dt;if(bp.respawn<=0){bp.alive=true;this._setBush(bp)}}
  for(const rp of this.rockPts)if(!rp.alive){rp.respawn-=dt;if(rp.respawn<=0){rp.alive=true;this._setRock(rp)}}
  for(const cp of this.crystalPts)if(!cp.alive){cp.respawn-=dt;if(cp.respawn<=0){cp.alive=true;this._setCrystal(cp)}}
  for(const sp of this.sandPts)if(!sp.alive){sp.respawn-=dt;if(sp.respawn<=0){sp.alive=true;this._setSand(sp)}}
  // islas flotantes
  for(const g of this.islands){g.position.y=g.userData.by+Math.sin(t*.4+g.userData.ph)*1.8;g.rotation.y+=dt*.02}
  // portal
  if(this.portalOpen){
   this.portalDisc.rotation.z+=dt*1.4;
   this.portalDisc.material.opacity=.48+Math.sin(t*3)*.14;
   this.portalRing.material.emissiveIntensity=.65+Math.sin(t*2)*.25;
   this.portalL.intensity=2.4+Math.sin(t*5)*.6;
  }else{
   this.portalDisc.material.opacity*=1-dt*1.2;this.portalL.intensity*=1-dt;
   this.portalRing.material.emissiveIntensity*=1-dt;
  }
  // balizas
  for(const b of this.beacons)if(b.active){
   b.ring.rotation.z+=dt;b.ring.scale.setScalar(1+Math.sin(t*4)*.12);
   b.beam.material.opacity=.24+Math.sin(t*3)*.1;b.beam.rotation.y+=dt*.6;
  }
  this.growCastle(dt);
  // clima
  this._rainT-=dt;
  if(this._rainT<=0){this.rainTarget=this.rainTarget>0?0:(this.rng()<.4?1:0);this._rainT=this.rainTarget>0?40+this.rng()*40:70+this.rng()*90}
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
  const i=this.trees.indexOf(tp);if(i<0)return;
  const M=new THREE.Matrix4(),Q=new THREE.Quaternion(),S=new THREE.Vector3(),P=new THREE.Vector3(),E=new THREE.Euler(),C=new THREE.Color();
  this._placeTreeAt(i,tp,M,Q,S,P,E,C,null);
  this.trunks.instanceMatrix.needsUpdate=this.leafs.instanceMatrix.needsUpdate=this.leafs2.instanceMatrix.needsUpdate=this.leafs3.instanceMatrix.needsUpdate=true;
 }
 hideTree(tp){
  tp.alive=false;tp.respawn=140;const i=this.trees.indexOf(tp);if(i<0)return;
  const Z=new THREE.Matrix4().makeScale(0,0,0);
  this.trunks.setMatrixAt(i,Z);this.leafs.setMatrixAt(i,Z);this.leafs2.setMatrixAt(i,Z);this.leafs3.setMatrixAt(i,Z);
  this.trunks.instanceMatrix.needsUpdate=this.leafs.instanceMatrix.needsUpdate=this.leafs2.instanceMatrix.needsUpdate=this.leafs3.instanceMatrix.needsUpdate=true;
 }
 _setBush(bp){
  const i=this.bushPts.indexOf(bp);if(i<0)return;
  const M=new THREE.Matrix4(),Q=new THREE.Quaternion().setFromEuler(new THREE.Euler(bp.x,bp.z,bp.x*.5));
  M.compose(new THREE.Vector3(bp.x,bp.h,bp.z),Q,new THREE.Vector3(bp.s,bp.s*.68,bp.s));
  this.bushes.setMatrixAt(i,M);this.bushes.instanceMatrix.needsUpdate=true;
 }
 hideBush(bp){
  bp.alive=false;bp.respawn=100;const i=this.bushPts.indexOf(bp);if(i<0)return;
  this.bushes.setMatrixAt(i,new THREE.Matrix4().makeScale(0,0,0));this.bushes.instanceMatrix.needsUpdate=true;
 }
 _setRock(rp){
  const i=this.rockPts.indexOf(rp);if(i<0)return;
  const M=new THREE.Matrix4(),Q=new THREE.Quaternion().setFromEuler(new THREE.Euler(rp.x,rp.z,rp.x*.5));
  M.compose(new THREE.Vector3(rp.x,rp.h+.15*rp.s,rp.z),Q,new THREE.Vector3(rp.s,rp.s*.8,rp.s));
  this.rocks.setMatrixAt(i,M);this.rocks.instanceMatrix.needsUpdate=true;
 }
 hideRock(rp){
  rp.alive=false;rp.respawn=180;const i=this.rockPts.indexOf(rp);if(i<0)return;
  this.rocks.setMatrixAt(i,new THREE.Matrix4().makeScale(0,0,0));this.rocks.instanceMatrix.needsUpdate=true;
 }
 _setCrystal(cp){
  const i=this.crystalPts.indexOf(cp);if(i<0)return;
  const M=new THREE.Matrix4(),Q=new THREE.Quaternion().setFromEuler(new THREE.Euler(.3,cp.x,cp.z*.3));
  const s=cp.s||1;
  M.compose(new THREE.Vector3(cp.x,cp.h+.7*s,cp.z),Q,new THREE.Vector3(s,s*1.85,s));
  this.crystals.setMatrixAt(i,M);this.crystals.instanceMatrix.needsUpdate=true;
 }
 hideCrystal(cp){
  cp.alive=false;cp.respawn=240;const i=this.crystalPts.indexOf(cp);if(i<0)return;
  this.crystals.setMatrixAt(i,new THREE.Matrix4().makeScale(0,0,0));this.crystals.instanceMatrix.needsUpdate=true;
 }
 _setSand(sp){
  const i=this.sandPts.indexOf(sp);if(i<0)return;
  this.sand.setMatrixAt(i,new THREE.Matrix4().makeTranslation(sp.x,sp.h,sp.z));this.sand.instanceMatrix.needsUpdate=true;
 }
 hideSand(sp){
  sp.alive=false;sp.respawn=120;const i=this.sandPts.indexOf(sp);if(i<0)return;
  this.sand.setMatrixAt(i,new THREE.Matrix4().makeScale(0,0,0));this.sand.instanceMatrix.needsUpdate=true;
 }
}
