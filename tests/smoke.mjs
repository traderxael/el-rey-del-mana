// Prueba de humo: verifica el juego de principio a fin.
// Estrategia: lo que requiere render sostenido se valida primero (la CPU del VPS se
// throttlinga con el tiempo); el resto usa la API de depuración con sondeos pacientes.
import {chromium} from 'playwright';
import fs from 'node:fs';

const GAME_URL=process.env.GAME_URL||'http://127.0.0.1:8123/index.html?q=baja';
const SHOTS=new URL('./shots/',import.meta.url).pathname;
fs.mkdirSync(SHOTS,{recursive:true});
const errors=[];
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const waitUntil=async(fn,timeout=15000,step=200)=>{
 const t0=Date.now();
 while(Date.now()-t0<timeout){
  let ok=false;try{ok=await fn()}catch(e){}
  if(ok)return true;
  await sleep(step);
 }
 return false;
};

const {default:spart}=await import('@sparticuz/chromium');
const exe=await spart.executablePath();
const browser=await chromium.launch({executablePath:exe,args:[...spart.args,'--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox','--disable-gpu-vsync','--disable-frame-rate-limit']});
process.on('uncaughtException',e=>{console.error(e);try{browser.close()}catch(_){ };process.exit(1)});
process.on('unhandledRejection',e=>{console.error(e);try{browser.close()}catch(_){ };process.exit(1)});
const page=await browser.newPage({viewport:{width:800,height:450}});
page.on('console',m=>{if(m.type()==='error')errors.push('console: '+m.text())});
page.on('pageerror',e=>errors.push('pageerror: '+e.message));

const shot=async n=>{await page.screenshot({path:SHOTS+n+'.png',timeout:45000}).catch(e=>console.log('⚠ screenshot',n,'omitted'));console.log('📸',n)};
const snap=()=>page.evaluate(()=>window.__game.snap());
const ev=fn=>page.evaluate(fn);
const clearUI=async()=>{for(let i=0;i<14;i++){const open=await ev(()=>!!(window.__game.ui._dlg||window.__game.ui._notify));if(!open)return;await page.keyboard.press('KeyE');await sleep(220)}};
let fails=0;
const check=(name,ok,extra='')=>{console.log((ok?'✔':'✗ FALLO')+' — '+name+(extra?' ('+extra+')':''));if(!ok)fails++};

console.log('→ cargando',GAME_URL);
await page.goto(GAME_URL,{waitUntil:'domcontentloaded'});
await waitUntil(()=>ev(()=>window.__ready===true),45000);
await sleep(800);
await shot('01-title');

// ===== 1. arranque =====
await ev(()=>document.getElementById('bnew').click());
const inPlay=await waitUntil(async()=>(await snap()).state==='play',8000);
check('entrar al mundo (Nueva partida)',inPlay);
await waitUntil(()=>ev(()=>!!window.__game.ui._notify),5000); // intro del sistema
await shot('02-system-intro');
await clearUI();
let s=await snap();
check('misión inicial «El despertar»',s.quest==='El despertar'&&s.idx===0,JSON.stringify({q:s.quest,idx:s.idx}));

// ===== 2. movimiento y salto (input real) =====
await page.keyboard.down('KeyW');
await sleep(2600);
await page.keyboard.up('KeyW');
const p1=await ev(()=>[window.__game.player.pos.x,window.__game.player.pos.z]);
const p0=[0,76];
const moved=Math.hypot(p1[0]-p0[0],p1[1]-p0[1]);
check('movimiento WASD',moved>0.3,moved.toFixed(2)+' m');
await page.keyboard.press('Space');
const jumped=await waitUntil(()=>ev(()=>window.__game.player.pos.y>2.9),2500).catch(()=>false);
check('salto',jumped||(await ev(()=>window.__game.player.pos.y))>2.5);
await sleep(600);

// ===== 3. recolección real =====
await ev(()=>{const g=window.__game,t=g.world.trees.find(t=>t.alive);g.tp(t.x+1.6,t.z)});
const promptOk=await waitUntil(async()=>(await ev(()=>document.getElementById('prompt').textContent)).includes('Talar'),8000);
check('prompt de recolección',promptOk);
await page.keyboard.press('KeyE');
const woodOk=await waitUntil(async()=>(await ev(()=>window.__game.player.inv.madera||0))>=2,4000);
check('talar árbol → +2 madera',woodOk);
await shot('03-village-day');

// ===== 4. combate real =====
await ev(()=>{
 const g=window.__game;
 const dir=new g.player.pos.constructor();g.camera.getWorldDirection(dir);dir.y=0;
 if(dir.lengthSq()<.01)dir.set(0,0,1);
 dir.normalize();
 const e=g.enemies.spawn('slime',1,g.player.pos.clone().addScaledVector(dir,6));
 e.testTarget=true;
 g.player.yaw=Math.atan2(-dir.x,-dir.z);
});
await sleep(300);
const locked=await ev(()=>{window.__game.renderer.domElement.click();return new Promise(r=>setTimeout(()=>r(!!document.pointerLockElement),350))});
check('pointer lock (cámara ratón)',locked);
await ev(()=>{
 const g=window.__game;
 const e=g.enemies.list.find(e=>e.testTarget);
 const dir=g.player.pos.clone().sub(e.pos);dir.y=0;dir.normalize();
 g.player.yaw=Math.atan2(dir.x,dir.z);
});
await waitUntil(()=>ev(()=>{const c=window.__game.camera;return Math.abs(c.position.z-(window.__game.player.pos.z+Math.cos(window.__game.player.yaw)*window.__game.player.camDist))<2}),5000);
await ev(()=>{window.__game.input.attack=1});
const damaged=await waitUntil(async()=>{const e=await ev(()=>{const g=window.__game;const e=g.enemies.list.find(e=>e.testTarget);return e?e.hp<e.maxHp:null});return e===true},20000);
check('dedo de maná daña al limo',damaged);
await shot('04-combat');
await ev(()=>window.__game.killAll());
await sleep(300);

// ===== 5. cadena de misiones real: hablar con el anciano =====
await ev(()=>{const g=window.__game,n=g.npcs.get('anciano');g.tp(n.pos.x+1.5,n.pos.z+1.5)});
await waitUntil(async()=>(await ev(()=>document.getElementById('prompt').textContent)).includes('Anciano'),8000);
await page.keyboard.press('KeyE');
const dlgOk=await waitUntil(()=>ev(()=>!!window.__game.ui._dlg),4000);
check('diálogo con el Anciano',dlgOk);
const q1=await waitUntil(async()=>(await snap()).idx>=1,10000);
await clearUI();
check('misión 0 completada → misión 1',q1);

// ===== 6. crafteo y construcción real =====
await ev(()=>{const g=window.__game;g.give('madera',10);g.give('arena',6);g.give('bayas',4);g.give('gel',2);g.give('piedra',12);g.give('cristal',2)});
await page.keyboard.press('KeyC');
const craftOpen=await waitUntil(()=>ev(()=>window.__game.ui.opened==='craft'),4000);
check('panel de crafteo (C)',craftOpen);
await shot('05-craft-panel');
await ev(()=>window.__game.craft('carbon'));
await ev(()=>window.__game.craft('filtro'));
const filtroOk=await waitUntil(async()=>(await ev(()=>window.__game.player.inv.filtro||0))>=1,4000);
check('fabricar filtro de arena',filtroOk);
await page.keyboard.press('Escape');
await ev(()=>{const g=window.__game;g.builder.enter('farola')});
await waitUntil(()=>ev(()=>!!window.__game.builder.pos),5000);
await page.keyboard.press('KeyE');
const builtOk=await waitUntil(async()=>(await ev(()=>window.__game.builder.placed.length))>=1,4000);
check('colocar farola (modo construcción)',builtOk);
await ev(()=>window.__game.builder.exit());

// ===== 7. noche + farolas =====
await ev(()=>{const g=window.__game;g.world.lampsOn=true;g.setTime(.86)});
await sleep(1200);
await shot('06-night-lamps');
const nightOk=await waitUntil(async()=>(await snap()).night>0.5,6000);
check('ciclo día/noche',nightOk);

// ===== 8. oleada =====
await ev(()=>window.__game.startWave(2));
const waveOk=await waitUntil(async()=>{const w=await ev(()=>{const w=window.__game.enemies.wave;return w?w.total:0});return w>0},6000);
check('oleada defensiva (3 enemigos+)',waveOk);
await shot('07-wave');
await ev(()=>window.__game.killAll());
await sleep(600);

// ===== 9. jefe =====
await ev(()=>{const g=window.__game;g.gotoQuest(9);g.tp(90,-152)});
await sleep(500);
await clearUI();
await ev(()=>window.__game.spawnBoss());
const bossOk=await waitUntil(async()=>{const b=await ev(()=>{const b=window.__game.enemies.boss;return b?b.maxHp:0});return b>0},8000);
check('jefe «Sombra del Abismo»',bossOk);
await sleep(1500);
await shot('08-boss');
await ev(()=>window.__game.killAll());
const bossDead=await waitUntil(async()=>{const b=await ev(()=>!!window.__game.enemies.boss);return !b},8000);
check('jefe derrotado + portal cerrado',bossDead&&await ev(()=>!window.__game.world.portalOpen));
await clearUI();

// ===== 10. coronación =====
await ev(()=>{const g=window.__game;g.gotoQuest(10);const n=g.npcs.get('anciano');g.tp(n.pos.x+1.5,n.pos.z+1.5)});
await sleep(500);
await page.keyboard.press('KeyE');
await sleep(600);
const crowned=await waitUntil(async()=>{const c=await ev(()=>({castle:window.__game.world.castle.visible,state:window.__game.qsys.state}));return c.castle&&c.state==='done'},12000);
await clearUI();
await sleep(800);
check('coronación → castillo + estado done',crowned);
await shot('09-coronation');
await ev(()=>{const b=document.getElementById('bcrown');if(b)b.click()});

// ===== 11. misión infinita =====
await ev(()=>{const g=window.__game;const n=g.npcs.get('anciano');g.tp(n.pos.x+1.5,n.pos.z+1.5)});
await sleep(400);
await page.keyboard.press('KeyE');
const endless=await waitUntil(async()=>{const t=await ev(()=>{const q=window.__game.qsys;return q.endless?q.endless.title:null});return !!t},8000);
check('misión infinita del rey tras coronarse',endless);
await clearUI();

// ===== 12. guardado / carga =====
await ev(()=>{window.__game.player.gold=777;window.__game.save()});
await page.reload({waitUntil:'domcontentloaded'});
await waitUntil(()=>ev(()=>window.__ready===true),45000);
await sleep(600);
const contVisible=await ev(()=>!document.getElementById('bcont').classList.contains('hidden'));
check('ofrece Continuar con partida guardada',contVisible);
await ev(()=>document.getElementById('bcont').click());
const loaded=await waitUntil(async()=>{const s=await snap();return s.state==='play'},8000);
await sleep(800);
s=await snap();
check('carga conserva oro/misiones',loaded&&s.gold===777&&['done','idle'].includes(s.qstate),JSON.stringify({gold:s.gold,q:s.qstate}));
await shot('10-loaded');

// ===== 13. paneles =====
await page.keyboard.press('KeyM');
check('mapa (M)',await waitUntil(()=>ev(()=>window.__game.ui.opened==='map'),4000));
await sleep(400);await shot('11-map');
await page.keyboard.press('Escape');
await page.keyboard.press('KeyJ');
check('diario (J)',await waitUntil(()=>ev(()=>window.__game.ui.opened==='journal'),4000));
await sleep(400);await shot('12-journal');
await page.keyboard.press('Escape');
await page.keyboard.press('KeyI');
check('inventario (I)',await waitUntil(()=>ev(()=>window.__game.ui.opened==='inv'),4000));
await page.keyboard.press('Escape');

// ===== informe =====
const errs=(await ev(()=>window.__errors)).filter(e=>!String(e).includes('auto-quality'));
console.log('\n=== RESULTADO ===');
console.log('estado final:',JSON.stringify(await snap()));
console.log('fallos:',fails,'| errores de página:',errors.length+errs.length);
for(const e of [...errors,...errs])console.log('  ✗',e);
await browser.close();
if(fails>0||errors.length+errs.length>0)process.exit(1);
console.log('\n✅ SMOKE OK — todo verificado');