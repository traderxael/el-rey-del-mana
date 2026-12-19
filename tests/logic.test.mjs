// Verificación de la LÓGICA del juego sin navegador (el entorno headless tiene WebGL roto).
// Prueba la cadena de misiones, coronación, misiones infinitas y guardado/carga con un `game` simulado.
import * as THREE from 'three';
import {QuestSystem,SaveSystem,RECIPES,STRUCTURES,ITEMS,STORY,SIDE_QUESTS,UPGRADES,makeMission} from '../src/systems.js';
import {heightAt,WATER_Y,WAYSTONES,CHEST_DEFS,BIOMES,LANDMARKS,biomeAt,roadDist} from '../src/world.js';

let passed=0;
let failed=0;
const ok=(name,cond,extra='')=>{if(cond){passed++;console.log('✔',name)}else{failed++;console.log('✗ FALLO',name,extra)}};

// ---- mocks ----
const store={};
globalThis.localStorage={getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=String(v)},removeItem:k=>{delete store[k]}};

function makeGame(){
 const g={
  coronated:false,saves:0,
  player:{pos:new THREE.Vector3(0,2,60),gold:25,inv:{},title:'',
   addXp(n){this.xp=(this.xp||0)+n},xp:0,
   addItem(id,n=1){this.inv[id]=(this.inv[id]||0)+n},
   hasItem(id,n=1){return (this.inv[id]||0)>=n},
   removeItem(id,n=1){this.inv[id]-=n;if(this.inv[id]<=0)delete this.inv[id]},
   maxHp:100,hp:100,maxMp:60,mp:60},
  ui:{notifyCb:null,
   systemNotify(t,x,cb){this.notifyCb=cb},
   toast(){},questTracker(){},floatText(){},invalidateInv(){}},
  audio:{quest(){},pickup(){},chop(){},hurt(){},levelup(){},coronation(){},roar(){},horn(){},cast(){},hit(){},splash(){},ui(){},setMute(){},setWind(){},update(){},init(){},resume(){}},
  world:{settleLevel:1,time:0.3,beacons:[{},{},{},{}],castle:{visible:false,castleT:0},
   setSettleLevel(n){this.settleLevel=n},setBeacon(){},hideTree(){},trees:[],rockPts:[],crystalPts:[],bushPts:[],sandPts:[]},
  builder:{serialize:()=>[],deserialize:()=>{},placed:[],active:false,exit(){}},
  npcs:{list:[],get(id){return {def:{id},pos:new THREE.Vector3(0,2,54),setIcon(){}}},setIcon(){}},
  save(){this.saves++;return true},
  coronate(){this.coronated=true},
 };
 g.qsys=new QuestSystem(g);
 g.saveSys=new SaveSystem(g);
 return g;
}
// dispara el callback pendiente de systemNotify (como haría el jugador al pulsar E)
const advance=g=>{const cb=g.ui.notifyCb;g.ui.notifyCb=null;if(cb)cb()};

// ===== 1. cadena de historia completa =====
const g=makeGame();
g.qsys.start();
ok('misión inicial es «El despertar»',g.qsys.current&&g.qsys.current.title==='El despertar');
ok('estado inicial active',g.qsys.state==='active');

// misión 0: hablar con el anciano
ok('talkTo(anciano) progreso',g.qsys.talkTo('anciano')===true);
ok('objetivo talk completado',g.qsys.progress[0][0]>=1);
advance(g); // cierra "MISIÓN COMPLETA" → avanza a misión 1
ok('avanza a misión 1 tras completar 0',g.qsys.idx===1,g.qsys.current&&g.qsys.current.title);

// misión 1: recolectar arena x5 + madera x4
for(let i=0;i<5;i++)g.qsys.event('collect','arena');
for(let i=0;i<4;i++)g.qsys.event('collect','madera');
ok('misión 1 completa (collect)',g.qsys.progress[1].every((v,i)=>v>=g.qsys.current.obj[i].n));
advance(g);
ok('avanza a misión 2',g.qsys.idx===2);

// misión 2: fabricar filtro
g.qsys.event('craft','filtro');
advance(g);
ok('avanza a misión 3',g.qsys.idx===3);

// misión 3: matar 5 limos
for(let i=0;i<5;i++)g.qsys.event('kill','slime');
advance(g);
ok('avanza a misión 4',g.qsys.idx===4);

// misión 4: construir 3 acueductos
for(let i=0;i<3;i++)g.qsys.event('build','acueducto');
advance(g);
ok('avanza a misión 5',g.qsys.idx===5);
ok('título otorgado',g.player.title==='Ingeniero del Valle',g.player.title);

// salta rápido por el resto hasta la coronación
for(let target=5;target<=9;target++){
 const q=STORY[target];
 q.obj.forEach(o=>{
  if(o.type==='kill')for(let i=0;i<o.n;i++)g.qsys.event('kill',o.target);
  if(o.type==='collect')for(let i=0;i<o.n;i++)g.qsys.event('collect',o.target);
  if(o.type==='build')for(let i=0;i<o.n;i++)g.qsys.event('build',o.target);
  if(o.type==='wave')for(let i=0;i<o.n;i++)g.qsys.waveDone(target);
  if(o.type==='boss')g.qsys.bossDown();
  if(o.type==='talk')g.qsys.talkTo(o.target);
 });
 advance(g);
}
ok('llegó a la coronación (idx 10)',g.qsys.idx===10,'idx='+g.qsys.idx);
// completar la coronación
g.qsys.talkTo('anciano');
advance(g);
ok('estado done tras coronación',g.qsys.state==='done',g.qsys.state);
ok('coronate() invocado',g.coronated===true);
ok('título final Rey de Liria',g.player.title==='Rey de Liria',g.player.title);

// ===== 2. misiones infinitas =====
const m=g.qsys.offerEndless();
ok('ofrece misión infinita tras coronarse',!!m&&/Misión del Rey/.test(m.title),m&&m.title);
ok('estado endless',g.qsys.state==='endless');
ok('rango incrementa',g.qsys.endlessTier>=1);
const t1=g.qsys.endlessTier;
// complétala
g.qsys.current.obj.forEach(o=>{
 if(o.type==='kill')for(let i=0;i<o.n;i++)g.qsys.event('kill',o.target);
 if(o.type==='collect')for(let i=0;i<o.n;i++)g.qsys.event('collect',o.target);
 if(o.type==='build')for(let i=0;i<o.n;i++)g.qsys.event('build',o.target);
 if(o.type==='wave')for(let i=0;i<o.n;i++)g.qsys.waveDone(1);
});
advance(g);
ok('vuelve a idle tras misión infinita',g.qsys.state==='idle',g.qsys.state);
ok('rango subió',g.qsys.endlessTier===t1+1,g.qsys.endlessTier+' vs '+(t1+1));

// ===== 3. guardado / carga =====
const g2=makeGame();
g2.qsys.start();g2.qsys.talkTo('anciano');advance(g2); // idx 1
g2.player.gold=999;g2.player.addItem('cristal',7);g2.player.lvl=5;
const saved=g2.saveSys.save();
ok('save() devuelve true',saved===true);
ok('hay datos en localStorage',!!store['liria_save_v2']);
// nueva instancia y cargar
const g3=makeGame();
const loaded=g3.saveSys.load();
ok('load() devuelve true',loaded===true);
ok('carga conserva idx de misión',g3.qsys.idx===1,'idx='+g3.qsys.idx);
ok('carga conserva oro',g3.player.gold===999,g3.player.gold);
ok('carga conserva inventario',g3.player.inv.cristal===7,JSON.stringify(g3.player.inv));
ok('carga conserva nivel',g3.player.lvl===5,g3.player.lvl);

// ===== 4. integridad de datos =====
ok('todas las recetas tienen entrada/salida válidas',RECIPES.every(r=>Object.keys(r.out).length&&Object.keys(r.inp).length&&Object.keys(r.out).every(k=>ITEMS[k])&&Object.keys(r.inp).every(k=>ITEMS[k])));
ok('todas las estructuras tienen coste válido',Object.values(STRUCTURES).every(s=>Object.keys(s.cost).length&&Object.keys(s.cost).every(k=>ITEMS[k])));
ok('11 misiones de historia',STORY.length===11,STORY.length);
ok('makeMission genera recompensas escalables',makeMission(3).reward.xp>makeMission(1).reward.xp);

// ===== 5. mundo abierto: biomas, caminos, santuarios, cofres, secundarias =====
ok('todos los santuarios sobre tierra firme',WAYSTONES.every(w=>heightAt(w.x,w.z)>WATER_Y+.3),JSON.stringify(WAYSTONES.map(w=>[w.id,+heightAt(w.x,w.z).toFixed(1)])));
ok('todos los cofres sobre tierra firme',CHEST_DEFS.every(c=>heightAt(c.x,c.z)>WATER_Y+.3),JSON.stringify(CHEST_DEFS.map(c=>[c.id,+heightAt(c.x,c.z).toFixed(1)])));
ok('caminos tocan la aldea',roadDist(0,55)<1);
ok('biomas distintos detectados',new Set(LANDMARKS.map(l=>biomeAt(l.x,l.z))).size>=5);
ok('6+ santuarios y 8 cofres',WAYSTONES.length>=6&&CHEST_DEFS.length===8);
ok('secundarias y mejoras válidas',SIDE_QUESTS.length===3&&UPGRADES.length===2&&UPGRADES.every(u=>ITEMS[u.mat]));
// activar santuario + abrir cofre + descubrir bioma + misión secundaria
const g4=makeGame();
ok('unlockWaystone activa y da XP',g4.qsys.unlockWaystone('sakura')===true&&g4.qsys.unlockedWaystones.includes('sakura'));
ok('unlockWaystone es idempotente',g4.qsys.unlockWaystone('sakura')===false);
const ch=g4.qsys.openChest('c_aldea');
ok('openChest entrega oro y objetos',!!ch&&g4.player.gold>25&&Object.keys(g4.player.inv).length>0);
ok('openChest no repite recompensa',g4.qsys.openChest('c_aldea')===null);
ok('discoverBiome registra nueva región',g4.qsys.discoverBiome('sakura')===true&&g4.qsys.discoveredBiomes.includes('sakura'));
ok('acceptSide activa secundaria',!!g4.qsys.acceptSide('sq_ruinas'));
for(let i=0;i<3;i++)g4.qsys.event('kill','ruins_knight');
ok('secundaria completa al vencer objetivos',g4.qsys.side.sq_ruinas.status==='done');
g4.saveSys.save();
const g5=makeGame();g5.saveSys.load();
ok('guardado v3 preserva santuarios, cofres, biomas y secundarias',g5.qsys.unlockedWaystones.includes('sakura')&&g5.qsys.openedChests.includes('c_aldea')&&g5.qsys.discoveredBiomes.includes('sakura')&&g5.qsys.side.sq_ruinas.status==='done');
// migración desde save v2 (sin campos nuevos)
store['liria_save_v2']=JSON.stringify({v:2,pos:[0,2,55],hp:90,mp:50,st:100,xp:10,lvl:2,gold:123,title:'Ingeniero del Valle',inv:{madera:3},time:.4,q:{idx:2,progress:STORY.map(q=>q.obj.map(()=>0)),endlessTier:1,kingdom:{pob:20,fel:50,def:10,houses:0},state:'active'},built:[]});
const g6=makeGame();
ok('migración v2 → v3 funciona sin perder progreso',g6.saveSys.load()===true&&g6.player.gold===123&&g6.qsys.idx===2&&g6.qsys.unlockedWaystones.includes('aldea'));

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed?1:0);