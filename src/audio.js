// Audio procedural (WebAudio): SFX + ambiente. Sin archivos externos.
export class AudioSys{
 constructor(){this.ctx=null;this.master=null;this.muted=false;this.musicOn=true;this._chordT=2;this._chordI=0}
 init(){
  if(this.ctx)return;
  const C=window.AudioContext||window.webkitAudioContext;if(!C)return;
  this.ctx=new C();
  this.master=this.ctx.createGain();this.master.gain.value=this.muted?0:.5;this.master.connect(this.ctx.destination);
  // viento: ruido filtrado en bucle
  const len=this.ctx.sampleRate*2,buf=this.ctx.createBuffer(1,len,this.ctx.sampleRate),d=buf.getChannelData(0);
  let l=0;for(let i=0;i<len;i++){const w=Math.random()*2-1;l=(l+.02*w)/1.02;d[i]=l*3.2}
  const src=this.ctx.createBufferSource();src.buffer=buf;src.loop=true;
  const f=this.ctx.createBiquadFilter();f.type='lowpass';f.frequency.value=360;
  this.wind=this.ctx.createGain();this.wind.gain.value=.045;
  src.connect(f);f.connect(this.wind);this.wind.connect(this.master);src.start();
  this.noiseBuf=buf;
 }
 resume(){if(this.ctx&&this.ctx.state==='suspended')this.ctx.resume()}
 setMute(m){this.muted=m;if(this.master)this.master.gain.value=m?0:.5}
 setWind(v){if(this.wind)this.wind.gain.value=.045+v*.09}
 tone(f0,f1,dur,type='sine',g=.2,delay=0){
  if(!this.ctx||this.muted)return;const t=this.ctx.currentTime+delay;
  const o=this.ctx.createOscillator(),v=this.ctx.createGain();
  o.type=type;o.frequency.setValueAtTime(Math.max(1,f0),t);o.frequency.exponentialRampToValueAtTime(Math.max(1,f1),t+dur);
  v.gain.setValueAtTime(0,t);v.gain.linearRampToValueAtTime(g,t+.012);v.gain.exponentialRampToValueAtTime(.0001,t+dur);
  o.connect(v);v.connect(this.master);o.start(t);o.stop(t+dur+.05);
 }
 noise(dur=.15,g=.25,fq=900,delay=0){
  if(!this.ctx||this.muted)return;const t=this.ctx.currentTime+delay;
  const s=this.ctx.createBufferSource();s.buffer=this.noiseBuf;s.loop=true;
  const f=this.ctx.createBiquadFilter();f.type='bandpass';f.frequency.value=fq;
  const v=this.ctx.createGain();v.gain.setValueAtTime(g,t);v.gain.exponentialRampToValueAtTime(.0001,t+dur);
  s.connect(f);f.connect(v);v.connect(this.master);s.start(t);s.stop(t+dur+.05);
 }
 cast(){this.tone(320,980,.22,'sine',.15);this.tone(480,1400,.18,'triangle',.07,.02)}
 hit(){this.noise(.12,.28,700);this.tone(180,60,.14,'square',.1)}
 hurt(){this.tone(220,90,.3,'sawtooth',.18);this.noise(.2,.18,300)}
 pickup(){this.tone(660,990,.09,'sine',.13);this.tone(990,1320,.09,'sine',.09,.06)}
 chop(){this.noise(.1,.32,250);this.tone(140,70,.1,'triangle',.14)}
 ui(){this.tone(520,640,.06,'sine',.07)}
 quest(){[523,659,784].forEach((f,i)=>this.tone(f,f,.35,'sine',.13,i*.09))}
 levelup(){[392,523,659,784,1046].forEach((f,i)=>this.tone(f,f,.4,'triangle',.14,i*.08))}
 coronation(){[261,329,392,523,659,784,1046,1318].forEach((f,i)=>this.tone(f,f,.7,'sine',.12,i*.13));this.noise(1.2,.1,2200,.2)}
 roar(){this.tone(90,45,1.1,'sawtooth',.28);this.noise(.9,.22,180)}
 horn(){this.tone(196,196,.7,'sawtooth',.13);this.tone(147,147,.7,'sawtooth',.09,.05)}
 splash(){this.noise(.3,.14,1400)}
 chest(){[587,740,880,1175].forEach((f,i)=>this.tone(f,f,.45,'triangle',.13,i*.08))}
 waystone(){[392,587,784,1175].forEach((f,i)=>this.tone(f,f*1.01,.6,'sine',.14,i*.09));this.noise(.45,.08,1600,.1)}
 discover(){[330,494,659,784].forEach((f,i)=>this.tone(f,f,.65,'sine',.09,i*.11))}
 upgrade(){this.tone(880,440,.22,'square',.09);this.tone(1320,1760,.25,'triangle',.12,.08);this.noise(.09,.22,2200)}
 mount(){this.tone(260,520,.18,'sine',.12);this.tone(520,780,.28,'triangle',.1,.08)}
 glide(){this.noise(.26,.11,1100)}
 update(dt,night){
  if(!this.ctx||this.muted||!this.musicOn)return;
  this._chordT-=dt;if(this._chordT>0)return;this._chordT=7.5;
  const dayProg=[[130.8,196,261.6,329.6],[110,164.8,220,261.6],[87.3,130.8,174.6,261.6],[98,146.8,196,293.7]];
  const nightProg=[[110,164.8,196,261.6],[98,146.8,196,246.9],[87.3,130.8,174.6,220],[98,146.8,185,233]];
  const ch=(night>.5?nightProg:dayProg)[this._chordI++%4];
  ch.forEach((f,i)=>{this.tone(f,f,7,'sine',.024,i*.05);this.tone(f*2.003,f*2,7,'sine',.011,.1)});
 }
}