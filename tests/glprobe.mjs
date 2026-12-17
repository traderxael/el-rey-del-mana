import {chromium} from 'playwright';
const {default:spart}=await import('@sparticuz/chromium');
const base=spart.args;
const configs={
 'angle-swiftshader':['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'],
 'gl-swiftshader':['--use-gl=swiftshader','--enable-unsafe-swiftshader'],
 'angle-swiftshader-novulkan':['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-vulkan'],
 'egl-swiftshader':['--use-gl=egl','--use-angle=swiftshader','--enable-unsafe-swiftshader'],
 'disable-gpu':['--disable-gpu','--enable-unsafe-swiftshader','--use-gl=swiftshader'],
};
for(const [name,extra] of Object.entries(configs)){
 let b;
 try{
  b=await chromium.launch({executablePath:await spart.executablePath(),args:[...base,...extra,'--no-sandbox'],timeout:25000});
  const p=await b.newPage();
  await p.setContent('<canvas id=c></canvas>');
  const gl=await p.evaluate(()=>{const c=document.getElementById('c');const g=c.getContext('webgl2')||c.getContext('webgl');return g?g.getParameter(g.VERSION):'NO WEBGL'});
  console.log('OK  ',name,'→',gl);
  await b.close();
  console.log('WORKS:'+name);break;
 }catch(e){
  console.log('FAIL',name,'→',String(e).split('\n')[0].slice(0,90));
  try{if(b)await b.close()}catch(_){}
 }
}