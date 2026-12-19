// Utilidades de estilo anime/cel-shaded (inspiradas en Genshin Impact / Zelda BotW):
// rampa toon con NearestFilter, contorno inverted-hull, sombra de contacto y rostros procedurales.
import * as THREE from 'three';

let _ramp3=null,_ramp4=null,_shadowTex=null,_outlineCache=new Map();

export function getToonRamp(bands=3){
 if(bands===4&&_ramp4)return _ramp4;
 if(bands!==4&&_ramp3)return _ramp3;
 const data=bands===4?new Uint8Array([92,150,210,255]):new Uint8Array([96,184,255]);
 const tex=new THREE.DataTexture(data,data.length,1,THREE.RedFormat);
 tex.minFilter=THREE.NearestFilter;
 tex.magFilter=THREE.NearestFilter;
 tex.generateMipmaps=false;
 tex.colorSpace=THREE.NoColorSpace;
 tex.needsUpdate=true;
 if(bands===4)_ramp4=tex;else _ramp3=tex;
 return tex;
}

export function toon(color,opts={}){
 const ramp=opts.soft?getToonRamp(4):getToonRamp(3);
 const p=Object.assign({color,gradientMap:ramp},opts);
 delete p.soft;
 return new THREE.MeshToonMaterial(p);
}

export function getOutlineMat(thickness=0.028,color=0x191528){
 const key=`${thickness}_${color}`;
 if(_outlineCache.has(key))return _outlineCache.get(key);
 const mat=new THREE.ShaderMaterial({
  side:THREE.BackSide,
  uniforms:{
   uThick:{value:thickness},
   uColor:{value:new THREE.Color(color)},
  },
  vertexShader:`
   uniform float uThick;
   void main(){
    vec3 p=position+normalize(normal)*uThick;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.0);
   }`,
  fragmentShader:`
   uniform vec3 uColor;
   void main(){
    gl_FragColor=vec4(uColor,1.0);
   }`
 });
 _outlineCache.set(key,mat);
 return mat;
}

export function addOutline(mesh,thickness=0.028,color=0x191528){
 if(!mesh||!mesh.geometry)return null;
 const o=new THREE.Mesh(mesh.geometry,getOutlineMat(thickness,color));
 o.renderOrder=-1;
 o.userData.isOutline=true;
 mesh.add(o);
 return o;
}

export function getShadowTex(){
 if(_shadowTex)return _shadowTex;
 const c=document.createElement('canvas');c.width=c.height=64;
 const x=c.getContext('2d');
 const g=x.createRadialGradient(32,32,2,32,32,30);
 g.addColorStop(0,'rgba(12,16,32,0.52)');
 g.addColorStop(0.55,'rgba(12,16,32,0.22)');
 g.addColorStop(1,'rgba(12,16,32,0)');
 x.fillStyle=g;x.fillRect(0,0,64,64);
 _shadowTex=new THREE.CanvasTexture(c);
 return _shadowTex;
}

export function contactShadow(radius=0.58){
 const geo=new THREE.PlaneGeometry(radius*2,radius*2);
 geo.rotateX(-Math.PI/2);
 const mat=new THREE.MeshBasicMaterial({map:getShadowTex(),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1});
 const m=new THREE.Mesh(geo,mat);
 m.position.y=0.04;
 m.renderOrder=1;
 return m;
}

// Textura anime procedural para el rostro (envuelve la esfera de la cabeza; frente en +Z / u=0.25 en Three SphereGeometry).
// Para mayor precisión usamos un disco/plano curvo decal pegado en el frente de la cabeza.
export function faceTex(o={}){
 const eyeCol=o.eyeCol||'#2d6a9f';
 const browCol=o.browCol||'#1b1a26';
 const blush=o.blush!==false;
 const stern=!!o.stern;
 const old=!!o.old;
 const c=document.createElement('canvas');c.width=256;c.height=256;
 const x=c.getContext('2d');
 x.clearRect(0,0,256,256);
 const drawEye=(cx,side)=>{
  // sombra superior / pestaña
  x.fillStyle='#191426';
  x.beginPath();
  x.ellipse(cx,122,27,stern?15:21,side*(stern?-0.12:0.04),Math.PI,0,false);
  x.lineTo(cx+29,122);x.lineTo(cx-29,122);x.closePath();x.fill();
  // esclerótica
  x.fillStyle='#fbfdff';
  x.beginPath();
  x.ellipse(cx,126,23,stern?14:19,0,0,Math.PI*2);
  x.fill();
  // iris degradado
  const ig=x.createLinearGradient(cx,110,cx,144);
  ig.addColorStop(0,'#0e1b33');
  ig.addColorStop(0.55,eyeCol);
  ig.addColorStop(1,'#9be7ff');
  x.fillStyle=ig;
  x.beginPath();
  x.ellipse(cx,127,15,stern?12:15,0,0,Math.PI*2);
  x.fill();
  // pupila
  x.fillStyle='#0c1020';
  x.beginPath();x.arc(cx,126,7,0,Math.PI*2);x.fill();
  // brillos anime
  x.fillStyle='#ffffff';
  x.beginPath();x.arc(cx-6,119,5.5,0,Math.PI*2);x.fill();
  x.beginPath();x.arc(cx+6,134,2.8,0,Math.PI*2);x.fill();
  // línea superior gruesa (pestaña)
  x.strokeStyle='#151224';x.lineWidth=6;x.lineCap='round';
  x.beginPath();
  x.arc(cx,127,24,Math.PI*1.12,Math.PI*1.88);
  x.stroke();
  // ceja
  x.strokeStyle=browCol;x.lineWidth=4.5;
  x.beginPath();
  if(stern){
   x.moveTo(cx-24*side,101);x.lineTo(cx+22*side,92);
  }else if(old){
   x.moveTo(cx-22,98);x.quadraticCurveTo(cx,88,cx+22,99);
  }else{
   x.moveTo(cx-21,95);x.quadraticCurveTo(cx,89,cx+21,96);
  }
  x.stroke();
 };
 drawEye(82,-1);
 drawEye(174,1);
 if(blush){
  for(const cx of [58,198]){
   const bg=x.createRadialGradient(cx,152,2,cx,152,20);
   bg.addColorStop(0,'rgba(242,130,130,0.45)');
   bg.addColorStop(1,'rgba(242,130,130,0)');
   x.fillStyle=bg;x.beginPath();x.arc(cx,152,20,0,Math.PI*2);x.fill();
  }
 }
 // nariz sutil
 x.fillStyle='rgba(170,115,92,0.5)';
 x.beginPath();x.arc(128,158,3,0,Math.PI*2);x.fill();
 // boca
 x.strokeStyle='#7a443c';x.lineWidth=4;x.lineCap='round';
 x.beginPath();
 if(stern){
  x.moveTo(114,183);x.lineTo(142,182);
 }else{
  x.moveTo(111,179);x.quadraticCurveTo(128,192,145,179);
 }
 x.stroke();
 const tex=new THREE.CanvasTexture(c);
 tex.colorSpace=THREE.SRGBColorSpace;
 return tex;
}

// Textura procedural para partículas redondas brillantes (en lugar de cuadrados duros)
let _sparkTex=null;
export function getSparkTex(){
 if(_sparkTex)return _sparkTex;
 const c=document.createElement('canvas');c.width=c.height=64;
 const x=c.getContext('2d');
 const g=x.createRadialGradient(32,32,1,32,32,30);
 g.addColorStop(0,'rgba(255,255,255,1)');
 g.addColorStop(0.35,'rgba(255,255,255,0.85)');
 g.addColorStop(1,'rgba(255,255,255,0)');
 x.fillStyle=g;x.fillRect(0,0,64,64);
 _sparkTex=new THREE.CanvasTexture(c);
 return _sparkTex;
}

// Textura procedural para estandartes reales
export function bannerTex(bg='#1b3a6e',emblem='#ffd24a'){
 const c=document.createElement('canvas');c.width=128;c.height=256;
 const x=c.getContext('2d');
 x.fillStyle=bg;x.fillRect(0,0,128,256);
 x.strokeStyle=emblem;x.lineWidth=6;x.strokeRect(10,10,108,236);
 // corona / estrella de maná
 x.fillStyle=emblem;
 x.beginPath();x.moveTo(64,52);x.lineTo(80,96);x.lineTo(108,96);x.lineTo(84,122);
 x.lineTo(94,166);x.lineTo(64,138);x.lineTo(34,166);x.lineTo(44,122);x.lineTo(20,96);x.lineTo(48,96);
 x.closePath();x.fill();
 x.fillStyle='#88eeff';
 x.beginPath();x.arc(64,112,11,0,Math.PI*2);x.fill();
 const tex=new THREE.CanvasTexture(c);
 tex.colorSpace=THREE.SRGBColorSpace;
 return tex;
}
