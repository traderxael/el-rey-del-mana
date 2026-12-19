// Ruido y utilidades deterministas (semilla fija => mundo reproducible)
export function mulberry32(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const P=new Uint8Array(512);
{const r=mulberry32(1337);const p=[...Array(256).keys()];
 for(let i=255;i>0;i--){const j=(r()*(i+1))|0;const t=p[i];p[i]=p[j];p[j]=t}
 for(let i=0;i<512;i++)P[i]=p[i&255]}
const fade=t=>t*t*t*(t*(t*6-15)+10);
const grad=(h,x,y)=>{switch(h&3){case 0:return x+y;case 1:return -x+y;case 2:return x-y;default:return -x-y}};
export function noise2(x,y){
 const X=Math.floor(x)&255,Y=Math.floor(y)&255;x-=Math.floor(x);y-=Math.floor(y);
 const u=fade(x),v=fade(y),A=P[X]+Y,B=P[X+1]+Y;
 const lerp=(a,b,t)=>a+(b-a)*t;
 return lerp(lerp(grad(P[A],x,y),grad(P[B],x-1,y),u),lerp(grad(P[A+1],x,y-1),grad(P[B+1],x-1,y-1),u),v);
}
export function fbm(x,y,oct=4){let a=0,amp=.5,f=1,n=0;for(let i=0;i<oct;i++){a+=noise2(x*f,y*f)*amp;n+=amp;amp*=.5;f*=2}return a/n}
export const clamp=(v,a,b)=>v<a?a:v>b?b:v;
export const lerp=(a,b,t)=>a+(b-a)*t;
export const smooth=(e0,e1,x)=>{const t=clamp((x-e0)/(e1-e0),0,1);return t*t*(3-2*t)};
export function distSeg(px,pz,ax,az,bx,bz){
 const vx=bx-ax,vz=bz-az,wx=px-ax,wz=pz-az;
 const c=vx*vx+vz*vz;
 const t=c>0?clamp((wx*vx+wz*vz)/c,0,1):0;
 return Math.hypot(px-(ax+t*vx),pz-(az+t*vz));
}