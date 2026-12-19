// Sistemas: inventario/crafteo, misiones del Sistema (11 historia + infinitas + secundarias),
// mejoras de herrería, santuarios/cofres/biomas, construcción, reino y guardado (v2 compatible → v3).
import * as THREE from 'three';
import {heightAt,VILLAGE,LAKE,PORTAL,WATER_Y,WAYSTONES,CHEST_DEFS} from './world.js';

export const ITEMS={
 madera:{name:'Madera',desc:'Tronco de chopo. Sirve para todo.'},
 piedra:{name:'Piedra',desc:'Bloque robusto de la montaña.'},
 arena:{name:'Arena',desc:'Arena fina de la orilla del lago.'},
 carbon:{name:'Carbón',desc:'Madera carbonizada. Purifica agua.'},
 cristal:{name:'Cristal de maná',desc:'Conduce la magia. Late suavemente.'},
 gel:{name:'Gel viscoso',desc:'Resto de un limo. Pegajoso y brillante.'},
 pelo:{name:'Pelo de lobo',desc:'Cálido. Los aldeanos lo agradecen.'},
 carne:{name:'Carne',desc:'Asada sobre la fogata sabrá mejor.'},
 bayas:{name:'Bayas',desc:'Dulces y jugosas. Comestibles.'},
 poc_vida:{name:'Poción de vida',desc:'Recupera 45 de vida.',use:true},
 poc_mana:{name:'Poción de maná',desc:'Recupera 40 de maná.',use:true},
 bomba:{name:'Bomba de maná',desc:'Explosión de maná en área (tecla G).',use:true},
 filtro:{name:'Filtro de arena',desc:'Tu conocimiento moderno, aplicado.',quest:true},
};

export const RECIPES=[
 {id:'carbon',out:{carbon:1},inp:{madera:2},desc:'Hoguera controlada: 2 madera → 1 carbón.'},
 {id:'poc_vida',out:{poc_vida:1},inp:{bayas:2,gel:1},desc:'Jarote curativo con bayas y gel.'},
 {id:'poc_mana',out:{poc_mana:1},inp:{cristal:1,bayas:1},desc:'Infusión cristalina de maná.'},
 {id:'bomba',out:{bomba:1},inp:{cristal:1,carbon:1},desc:'Núcleo inestable. No la lances a tus pies.'},
 {id:'filtro',out:{filtro:1},inp:{arena:3,carbon:1,madera:2},desc:'Arena + carbón + madera. Filtra cualquier agua.'},
];

export const STRUCTURES={
 acueducto:{name:'Acueducto',cost:{piedra:4,madera:2},desc:'Lleva agua limpia a los campos.'},
 farola:{name:'Farola de maná',cost:{piedra:1,madera:1,cristal:1},desc:'Se enciende sola de noche.'},
 generador:{name:'Generador de maná',cost:{piedra:6,madera:4,cristal:3},desc:'Convierte cristales en luz. Tu turbina, adaptada.'},
 muro:{name:'Muro',cost:{piedra:3},desc:'Protege la aldea de las oleadas.'},
 casa:{name:'Casa',cost:{madera:6,piedra:2},desc:'Aumenta la población de tu reino.'},
};

export const UPGRADES=[
 {id:'weapon',name:'Báculo de Maná',max:5,goldBase:55,mat:'cristal',matBase:2,desc:'+11 daño mágico por nivel y brillo mejorado.'},
 {id:'armor',name:'Armadura Real',max:5,goldBase:50,mat:'piedra',matBase:4,desc:'+20 vida máxima y -3 daño recibido por nivel.'},
];

export const SIDE_QUESTS=[
 {id:'sq_molino',title:'El Molino del Valle',giver:'arquitecta',type:'collect',target:'madera',n:6,reward:{xp:180,gold:75,items:{poc_vida:2}},desc:'Arquitecta Lena necesita madera para reforzar las aspas del molino.'},
 {id:'sq_ruinas',title:'Reliquias del Sol',giver:'erudita',type:'kill',target:'ruins_knight',n:3,reward:{xp:320,gold:140,items:{cristal:3,poc_mana:2}},desc:'Erudita Sol pide limpiar los Caballeros de las Ruinas del Sol.'},
 {id:'sq_golem',title:'Corazón de Granito',giver:'herrero',type:'kill',target:'golem',n:1,reward:{xp:420,gold:210,items:{bomba:3,cristal:3}},desc:'Herrero Kael busca el núcleo de un Golem de la Cordillera.'},
];

export const STORY=[
 {id:0,title:'El despertar',intro:'SISTEMA v2.4 · Anfitrión: Han Jiho · Afinidad: INGENIERÍA.\nBienvenido a Liria. Sobrevive y explora el valle.',obj:[{type:'talk',target:'anciano',n:1,label:'Habla con el Anciano Miran'}],reward:{xp:60,gold:20},hint:'WASD moverse · Ratón cámara · Shift correr · Espacio saltar/planear · V montura.'},
 {id:1,title:'Sed de conocimiento',intro:'MISIÓN 01 · FÁCIL.\nEl agua del valle les enferma. Consigue materiales para un purificador.',obj:[{type:'collect',target:'arena',n:5,label:'Recolecta arena (Lago Espejo, al oeste)'},{type:'collect',target:'madera',n:4,label:'Recolecta madera (E cerca de árboles)'}],reward:{xp:130,gold:35,items:{poc_vida:2}},hint:'Sigue el camino dorado al oeste hasta el Lago Espejo.'},
 {id:2,title:'El filtro',intro:'MISIÓN 01 · FABRICACIÓN.\nDemuestra que tu conocimiento vale oro aquí.',obj:[{type:'craft',target:'filtro',n:1,label:'Fabrica un filtro de arena (C → fabricar)'}],reward:{xp:160,gold:40},hint:'Primero fabrica carbón (madera). Luego el filtro: 3 arena + 1 carbón + 2 madera.'},
 {id:3,title:'Primera sangre mágica',intro:'MISIÓN 02 · DIFÍCIL.\nLos limos del pastizal este invaden los caminos.',obj:[{type:'kill',target:'slime',n:5,label:'Derrota limos (clic izquierdo: pulso de maná)'}],reward:{xp:240,gold:60,items:{poc_mana:2}},hint:'Clic izquierdo dispara. Q esquiva. Sube de nivel o mejora tu báculo en la forja.'},
 {id:4,title:'Agua para el valle',intro:'MISIÓN 02 · CONSTRUCCIÓN.\nEl agua limpia debe llegar a los campos. Construye como un ingeniero.',obj:[{type:'build',target:'acueducto',n:3,label:'Construye 3 segmentos de acueducto (C → construir)'}],reward:{xp:340,gold:90,title:'Ingeniero del Valle'},hint:'Abre C → colocar y sitúalos cerca de la aldea.'},
 {id:5,title:'La manada',intro:'MISIÓN 03 · ÉPICA.\nLa manada del paso norte aúlla sin cesar.',obj:[{type:'kill',target:'wolf',n:8,label:'Caza lobos del paso norte'}],reward:{xp:480,gold:120,items:{poc_vida:3}},hint:'Cruza hacia el Puente Real. Usa Q para esquivar embestidas.'},
 {id:6,title:'Corazones de maná',intro:'MISIÓN 04 · ÉPICA.\nEl Círculo de Cristales en la Cordillera late con energía.',obj:[{type:'collect',target:'cristal',n:8,label:'Extrae cristales de maná (cordillera norte)'}],reward:{xp:620,gold:150},hint:'Cuidado con los Golems de Piedra que custodian los cristales.'},
 {id:7,title:'Luz en la oscuridad',intro:'MISIÓN 05 · LEGENDARIA.\nIlumina la capital… con tu ingeniería y su magia.',obj:[{type:'build',target:'generador',n:1,label:'Construye el generador de maná'},{type:'build',target:'farola',n:4,label:'Coloca 4 farolas de maná'}],reward:{xp:850,gold:220,title:'Iluminador de Liria'},hint:'El generador necesita 3 cristales. Las farolas brillan de noche.'},
 {id:8,title:'El asedio',intro:'MISIÓN 06 · LEGENDARIA.\n⚠ ALERTA DEL SISTEMA: oleadas hostiles hacia la aldea. Defiéndela.',obj:[{type:'wave',n:3,label:'Defiende la aldea de 3 oleadas'}],reward:{xp:1200,gold:350,items:{bomba:3}},hint:'Cada oleada es más fuerte. Usa bombas (G) y pociones.'},
 {id:9,title:'La Sombra del Abismo',intro:'MISIÓN 07 · MÍTICA.\nEl Portal Abisal en la cordillera se ha abierto.',obj:[{type:'boss',n:1,label:'Derrota a la Sombra del Abismo (portal norte)'}],reward:{xp:2200,gold:800,title:'Matasombras'},hint:'Salta (Espacio) cuando la onda de choque llegue a ti.'},
 {id:10,title:'Coronación',intro:'ÚLTIMA MISIÓN.\nLa aldea entera te espera. Vuelve con el Anciano Miran.',obj:[{type:'talk',target:'anciano',n:1,label:'Habla con el Anciano Miran'}],reward:{xp:0,gold:0,title:'Rey de Liria'},hint:'El sistema calla… por primera vez desde tu llegada.'},
];

export function makeMission(tier){
 const r=Math.random;
 const kinds=[
  ()=>({obj:[{type:'kill',target:'slime',n:4+tier*2,label:'Limpia limos'}]}),
  ()=>({obj:[{type:'kill',target:'wolf',n:3+tier,label:'Caza una manada de lobos'}]}),
  ()=>({obj:[{type:'kill',target:'ruins_knight',n:2+Math.floor(tier/2),label:'Vence Caballeros de las Ruinas'}]}),
  ()=>({obj:[{type:'collect',target:'cristal',n:5+tier*2,label:'Extrae cristales de maná'}]}),
  ()=>({obj:[{type:'build',target:'farola',n:2+Math.floor(tier/2),label:'Expande la iluminación real'}]}),
  ()=>({obj:[{type:'wave',n:1+Math.floor(tier/3),label:`Resiste ${1+Math.floor(tier/3)} oleada(s)`}]}),
 ];
 const k=kinds[Math.floor(r()*kinds.length)]();
 k.title=`Misión del Rey · Rango ${tier}`;
 k.id='endless'+tier;
 k.reward={xp:Math.round(300*Math.pow(tier,1.3)),gold:Math.round(80*Math.pow(tier,1.2)),items:tier%3===0?{bomba:2}:null};
 k.endless=true;k.tier=tier;
 return k;
}

export class QuestSystem{
 constructor(game){
  this.g=game;
  this.progress=STORY.map(q=>q.obj.map(()=>0));
  this._ep=null;
  this.idx=0;this.state='active';this.endlessTier=1;this.endless=null;
  this.kingdom={pob:14,fel:42,def:5,houses:0};
  this.waveActive=false;this.waveNum=0;
  this.side={};
  SIDE_QUESTS.forEach(s=>this.side[s.id]={status:'available',prog:0});
  this.unlockedWaystones=['aldea'];
  this.openedChests=[];
  this.discoveredBiomes=['aldea'];
 }
 get current(){
  if(this.state==='endless')return this.endless;
  if(this.state==='done')return null;
  return STORY[this.idx];
 }
 get arr(){
  if(this.state==='endless')return this._ep;
  if(this.state==='done')return null;
  return this.progress[this.idx];
 }
 start(){this._showIntro(this.current)}
 _showIntro(q){
  this.g.ui.systemNotify('SISTEMA',q.intro||q.desc||'',()=>{
   this.g.ui.toast(`Nueva misión: ${q.title}`,'quest');
   this.g.audio.quest();
   this._setBeacons();
   this.g.ui.questTracker();
  });
 }
 _setBeacons(){
  const w=this.g.world,q=this.current;
  w.beacons.forEach((b,i)=>w.setBeacon(i,0,0,false));
  if(!q||!q.obj.length)return;
  const o=q.obj[0];
  let x,z;
  if(o.type==='talk'){const n=this.g.npcs.get(o.target);if(n){x=n.pos.x;z=n.pos.z}}
  else if(o.type==='collect'){
   if(o.target==='arena'){x=-82;z=120}
   else if(o.target==='cristal'){x=-25;z=-210}
   else {x=72;z=68}
  }
  else if(o.type==='kill'){
   if(o.target==='slime'){x=85;z=110}
   else if(o.target==='ruins_knight'){x=-165;z=-75}
   else{x=-32;z=-145}
  }
  else if(o.type==='build'||o.type==='wave'){x=VILLAGE.x+14;z=VILLAGE.z-4}
  else if(o.type==='boss'){x=PORTAL.x;z=PORTAL.y}
  if(x!==undefined)w.setBeacon(0,x,z,true);
 }
 event(type,data){
  // avanzar misiones secundarias activas también
  for(const sq of SIDE_QUESTS){
   const st=this.side[sq.id];
   if(!st||st.status!=='active')continue;
   if(sq.type===type&&sq.target===data){
    st.prog=Math.min(sq.n,st.prog+1);
    this.g.ui.toast(`${sq.title}: ${st.prog}/${sq.n}`,'sys');
    if(st.prog>=sq.n){
     st.status='done';
     this.g.player.addXp(sq.reward.xp);
     this.g.player.gold+=sq.reward.gold;
     if(sq.reward.items)for(const id in sq.reward.items)this.g.player.addItem(id,sq.reward.items[id]);
     this.kingdom.fel+=6;this.kingdom.pob+=3;
     this.g.audio.quest();
     this.g.ui.toast(`Secundaria completada: ${sq.title} (+${sq.reward.gold} oro)`,'quest');
     this.g.ui.questTracker();
     this.g.save();
    }else this.g.ui.questTracker();
   }
  }
  const q=this.current,arr=this.arr;
  if(!q||!arr||this.state==='done')return;
  q.obj.forEach((o,i)=>{
   if(arr[i]>=o.n)return;
   if(o.type==='talk'&&type==='talk'&&data===o.target)this._prog(i,o.n-arr[i]);
   if(o.type==='collect'&&type==='collect'&&data===o.target)this._prog(i,1);
   if(o.type==='craft'&&type==='craft'&&data===o.target)this._prog(i,1);
   if(o.type==='kill'&&type==='kill'&&data===o.target)this._prog(i,1);
   if(o.type==='build'&&type==='build'&&data===o.target)this._prog(i,1);
   if(o.type==='boss'&&type==='bossDown')this._prog(i,o.n-arr[i]);
  });
  this._check();
 }
 acceptSide(id){
  const sq=SIDE_QUESTS.find(s=>s.id===id),st=this.side[id];
  if(!sq||!st||st.status!=='available')return false;
  st.status='active';st.prog=0;
  this.g.audio.quest();
  this.g.ui.toast(`Misión secundaria: ${sq.title}`,'quest');
  this.g.ui.questTracker();
  this.g.save();
  return sq;
 }
 unlockWaystone(id){
  if(this.unlockedWaystones.includes(id))return false;
  this.unlockedWaystones.push(id);
  this.g.world.setWaystoneUnlocked&&this.g.world.setWaystoneUnlocked(id,true);
  this.g.player.addXp(50);
  this.g.audio.waystone&&this.g.audio.waystone();
  this.g.save();
  return true;
 }
 openChest(id){
  if(this.openedChests.includes(id))return null;
  const def=CHEST_DEFS.find(c=>c.id===id);if(!def)return null;
  this.openedChests.push(id);
  this.g.world.setChestOpened&&this.g.world.setChestOpened(id,true);
  this.g.player.gold+=def.gold;
  if(def.items)for(const k in def.items)this.g.player.addItem(k,def.items[k]);
  this.g.player.addXp(45);
  this.g.audio.chest&&this.g.audio.chest();
  this.g.save();
  return def;
 }
 discoverBiome(id){
  if(this.discoveredBiomes.includes(id))return false;
  this.discoveredBiomes.push(id);
  this.g.player.addXp(35);
  this.g.audio.discover&&this.g.audio.discover();
  return true;
 }
 _prog(i,amt){
  const q=this.current,arr=this.arr,o=q.obj[i];
  arr[i]=Math.min(o.n,arr[i]+amt);
  this.g.ui.questTracker();
  this.g.ui.floatText(this.g.player.pos.clone().add(new THREE.Vector3(0,2.8,0)),`${o.label.split('(')[0].trim()} ${arr[i]}/${o.n}`,'#9ff4ff');
 }
 _check(){
  const q=this.current,arr=this.arr;
  if(!q||!arr||!q.obj.every((o,i)=>arr[i]>=o.n))return;
  const r=q.reward;
  if(r.xp)this.g.player.addXp(r.xp);
  if(r.gold){this.g.player.gold+=r.gold;this.g.ui.floatText(this.g.player.pos.clone().add(new THREE.Vector3(0,2.4,0)),`+${r.gold} oro`,'#ffd24a')}
  if(r.items)for(const id in r.items)this.g.player.addItem(id,r.items[id]);
  if(r.title){this.g.player.title=r.title;this.g.ui.toast(`Título desbloqueado: ${r.title}`,'quest');this.g.player.applyGear&&this.g.player.applyGear()}
  this.kingdom.pob+=6;this.kingdom.fel+=9;
  if(q.obj.some(o=>o.type==='wave'))this.kingdom.def+=12;
  if(q.obj.some(o=>o.type==='build'))this.kingdom.def+=6;
  this.g.audio.quest();
  this.g.ui.systemNotify('MISIÓN COMPLETA',`${q.title}\n+${r.xp||0} XP · +${r.gold||0} oro`,()=>{
   if(q.endless){
    this.endlessTier++;this.endless=null;this._ep=null;this.state='idle';
    this.g.npcs.setIcon('anciano',true);
    this.g.ui.toast('Habla con el Anciano Miran para la siguiente misión del rey','quest');
   }else if(this.idx<STORY.length-1){
    this.idx++;
    const lvl=Math.min(4,1+Math.floor(this.idx/2.5));
    this.g.world.setSettleLevel(lvl);
    this.state='active';this._showIntro(this.current);
   }else{
    this.state='done';this.g.coronate();
   }
   this._setBeacons();
   this.g.ui.questTracker();
  });
  this.g.save();
 }
 talkTo(id){
  const q=this.current,arr=this.arr;
  if(q&&arr){
   for(let i=0;i<q.obj.length;i++){
    const o=q.obj[i];
    if(o.type==='talk'&&o.target===id&&arr[i]<o.n){this.event('talk',id);return true}
   }
  }
  return false;
 }
 waveStart(n){this.waveActive=true;this.waveNum=n;this.g.ui.toast(`Oleada ${n} entrante`,'sys')}
 waveDone(n){
  this.waveActive=false;
  const q=this.current;
  if(q){const i=q.obj.findIndex(o=>o.type==='wave');if(i>=0)this._prog(i,1)}
  this._check();
 }
 bossDown(){this.event('bossDown')}
 offerEndless(){
  if(this.state!=='idle'&&this.state!=='done')return null;
  this.endless=makeMission(this.endlessTier);
  this._ep=this.endless.obj.map(()=>0);
  this.state='endless';
  this._showIntro(this.endless);
  return this.endless;
 }
 serialize(){
  return {
   idx:this.idx,progress:this.progress,endlessTier:this.endlessTier,kingdom:this.kingdom,
   state:this.state==='endless'?'idle':this.state,
   side:this.side,unlockedWaystones:this.unlockedWaystones,
   openedChests:this.openedChests,discoveredBiomes:this.discoveredBiomes,
  };
 }
 deserialize(s){
  if(!s)return;
  this.idx=s.idx||0;
  this.progress=s.progress||STORY.map(q=>q.obj.map(()=>0));
  this.endlessTier=s.endlessTier||1;
  this.kingdom=Object.assign(this.kingdom,s.kingdom||{});
  this.state=s.state==='done'?'done':s.state==='idle'?'idle':'active';
  this._ep=null;this.endless=null;
  if(s.side)Object.assign(this.side,s.side);
  if(s.unlockedWaystones)this.unlockedWaystones=s.unlockedWaystones;
  if(s.openedChests)this.openedChests=s.openedChests;
  if(s.discoveredBiomes)this.discoveredBiomes=s.discoveredBiomes;
 }
}

export class Builder{
 constructor(game){
  this.g=game;this.active=false;this.type=null;this.ghost=null;this.placed=[];this.pos=null;
  this.group=new THREE.Group();game.scene.add(this.group);
 }
 enter(type){
  this.exit();
  if(!type)return;
  this.active=true;this.type=type;
  const g=this._mesh(type,true);
  g.traverse(m=>{if(m.material){m.material=m.material.clone();m.material.transparent=true;m.material.opacity=.55}});
  this.ghost=g;this.group.add(g);
  this.g.ui.toast(`Construir: ${STRUCTURES[type].name} — E/clic coloca · C cancela`,'sys');
 }
 _mesh(type,ghost){
  const g=new THREE.Group();
  const st=new THREE.MeshLambertMaterial({color:0xcfc8b8});
  const wd=new THREE.MeshLambertMaterial({color:0x7a5a3a});
  const cr=new THREE.MeshLambertMaterial({color:0x66e8ff,emissive:0x2ab8d8,emissiveIntensity:.8});
  if(type==='acueducto'){
   const arch=new THREE.Mesh(new THREE.TorusGeometry(1.6,.35,6,12,Math.PI),st);arch.position.y=2.2;g.add(arch);
   for(const sx of [-1.6,1.6]){const p=new THREE.Mesh(new THREE.BoxGeometry(.7,2.2,.7),st);p.position.set(sx,1.1,0);g.add(p)}
   const trough=new THREE.Mesh(new THREE.BoxGeometry(4,.4,.9),st);trough.position.y=3.9;g.add(trough);
   if(!ghost){const w=new THREE.Mesh(new THREE.BoxGeometry(3.8,.15,.6),new THREE.MeshPhongMaterial({color:0x4ac8e8,transparent:true,opacity:.8}));w.position.y=4.1;g.add(w);g.userData.water=w}
  }else if(type==='farola'){
   const pole=new THREE.Mesh(new THREE.CylinderGeometry(.09,.13,3.2,6),wd);pole.position.y=1.6;g.add(pole);
   const orb=new THREE.Mesh(new THREE.OctahedronGeometry(.34,0),cr.clone());orb.position.y=3.4;g.add(orb);
   if(!ghost){const L=new THREE.PointLight(0x66ddee,0,20);L.position.y=3.4;g.add(L);g.userData.light=L;g.userData.orb=orb}
  }else if(type==='generador'){
   const base=new THREE.Mesh(new THREE.BoxGeometry(2.4,1.4,2.4),st);base.position.y=.7;g.add(base);
   const core=new THREE.Mesh(new THREE.OctahedronGeometry(.8,0),cr.clone());core.position.y=2.3;g.add(core);
   const wheel=new THREE.Mesh(new THREE.TorusGeometry(1,.12,6,18),wd);wheel.position.set(0,1.6,1.3);g.add(wheel);
   if(!ghost){g.userData.core=core;g.userData.wheel=wheel}
  }else if(type==='muro'){
   const w=new THREE.Mesh(new THREE.BoxGeometry(3,2.4,1),st);w.position.y=1.2;g.add(w);
   for(let i=-1;i<=1;i++){const b=new THREE.Mesh(new THREE.BoxGeometry(.8,.6,1.1),st);b.position.set(i*1.1,2.6,0);g.add(b)}
  }else if(type==='casa'){
   const b=new THREE.Mesh(new THREE.BoxGeometry(3.4,2.6,3),new THREE.MeshLambertMaterial({color:0xe8dcc0}));b.position.y=1.3;g.add(b);
   const r=new THREE.Mesh(new THREE.ConeGeometry(2.7,1.8,4),new THREE.MeshLambertMaterial({color:0x9a4a3a}));r.position.y=3.4;r.rotation.y=Math.PI/4;g.add(r);
  }
  return g;
 }
 update(playerPos,yaw){
  if(!this.active||!this.ghost)return;
  const fx=-Math.sin(yaw),fz=-Math.cos(yaw);
  const x=playerPos.x+fx*3.4,z=playerPos.z+fz*3.4;
  const h=heightAt(x,z);
  const ok=h>WATER_Y+.4&&Math.hypot(x-playerPos.x,z-playerPos.z)<6.5;
  this.ghost.position.set(x,h,z);
  this.ghost.rotation.y=Math.atan2(fx,fz);
  const col=ok?0x88ffaa:0xff6666;
  this.ghost.traverse(m=>{if(m.material&&m.material.color)m.material.color.setHex(col)});
  this.pos=ok?{x,z,h}:null;
 }
 place(){
  if(!this.active)return false;
  if(!this.pos){this.g.ui.toast('No puedes construir ahí','sys');return false}
  const s=STRUCTURES[this.type];
  for(const id in s.cost)if(!this.g.player.hasItem(id,s.cost[id])){this.g.ui.toast(`Faltan materiales para: ${s.name}`,'sys');return false}
  for(const id in s.cost)this.g.player.removeItem(id,s.cost[id]);
  const m=this._mesh(this.type,false);
  m.position.copy(this.ghost.position);m.rotation.copy(this.ghost.rotation);
  this.group.add(m);
  this.placed.push({type:this.type,x:this.pos.x,z:this.pos.z,group:m});
  this.g.particles.burst(m.position.clone().add(new THREE.Vector3(0,1.5,0)),16,0x9ff4ff,4,.6,4);
  this.g.audio.chop();
  if(this.type==='casa')this.g.qsys.kingdom.houses++;
  this.g.qsys.event('build',this.type);
  this.g.save();
  const q=this.g.qsys.current;
  const more=q&&q.obj.some(o=>o.type==='build'&&o.target===this.type&&(this.g.qsys.arr[q.obj.indexOf(o)]<o.n));
  if(!more)this.exit();
  return true;
 }
 exit(){
  this.active=false;this.type=null;this.pos=null;
  if(this.ghost){this.group.remove(this.ghost);this.ghost=null}
 }
 updateAll(dt,night,lampsOn){
  for(const p of this.placed){
   if(p.type==='generador'){
    p.group.userData.wheel.rotation.z+=dt*4;
    p.group.userData.core.rotation.y+=dt*2;
    p.group.userData.core.material.emissiveIntensity=1+Math.sin(performance.now()*.005)*.5;
   }
   if(p.type==='farola'&&p.group.userData.light){
    const want=lampsOn&&night>.3?2.2:0;
    p.group.userData.light.intensity+=(want-p.group.userData.light.intensity)*Math.min(1,dt*3);
    p.group.userData.orb.material.emissiveIntensity=p.group.userData.light.intensity>.2?1.6:.15;
   }
   if(p.type==='acueducto'&&p.group.userData.water){
    p.group.userData.water.material.opacity=.65+Math.sin(performance.now()*.01)*.2;
   }
  }
 }
 serialize(){return this.placed.map(p=>({t:p.type,x:p.x,z:p.z}))}
 deserialize(list){
  for(const p of list||[]){
   const m=this._mesh(p.t,false);
   m.position.set(p.x,heightAt(p.x,p.z),p.z);
   this.group.add(m);this.placed.push({type:p.t,x:p.x,z:p.z,group:m});
   if(p.t==='casa')this.g.qsys.kingdom.houses++;
  }
 }
}

export class SaveSystem{
 constructor(game){this.g=game;this.key='liria_save_v2'}
 save(){
  try{
   const g=this.g,p=g.player;
   const data={v:3,pos:[p.pos.x,p.pos.y,p.pos.z],hp:p.hp,mp:p.mp,st:p.st,xp:p.xp,lvl:p.lvl,gold:p.gold,title:p.title,
    weaponLvl:p.weaponLvl||0,armorLvl:p.armorLvl||0,
    inv:p.inv,hotbar:p.hotbar,time:g.world.time,
    q:g.qsys.serialize(),built:g.builder.serialize(),
    trees:g.world.trees.map(t=>t.alive?1:0),
    castle:g.world.castle.visible};
   localStorage.setItem(this.key,JSON.stringify(data));
   return true;
  }catch(e){return false}
 }
 load(){
  try{
   const raw=localStorage.getItem(this.key);if(!raw)return false;
   const d=JSON.parse(raw);const g=this.g,p=g.player;
   p.pos.set(d.pos[0],d.pos[1],d.pos[2]);p.hp=d.hp;p.mp=d.mp;p.st=d.st;
   p.xp=d.xp;p.lvl=d.lvl;p.gold=d.gold;p.title=d.title||'';
   p.weaponLvl=d.weaponLvl||0;p.armorLvl=d.armorLvl||0;
   p.inv=d.inv||{};if(d.hotbar)p.hotbar=d.hotbar;
   p.applyGear&&p.applyGear();
   g.world.time=d.time??.34;
   g.qsys.deserialize(d.q);
   if(g.world.setWaystoneUnlocked)g.qsys.unlockedWaystones.forEach(id=>g.world.setWaystoneUnlocked(id,true));
   if(g.world.setChestOpened)g.qsys.openedChests.forEach(id=>g.world.setChestOpened(id,true));
   if(d.castle||(d.q&&d.q.idx>=STORY.length)){g.world.castle.visible=true;g.world.castleT=1}
   g.builder.deserialize(d.built);
   if(d.trees)d.trees.forEach((a,i)=>{if(!a&&g.world.trees[i])g.world.hideTree(g.world.trees[i])});
   return true;
  }catch(e){return false}
 }
 has(){try{return !!localStorage.getItem(this.key)}catch(e){return false}}
 wipe(){try{localStorage.removeItem(this.key)}catch(e){}}
}
