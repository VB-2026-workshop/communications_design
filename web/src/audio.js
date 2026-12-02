import {ScorePlayer} from './score-player.js';
const PREF='hollow-city.audio.v1',clamp=v=>Math.max(0,Math.min(1,Number.isFinite(v)?v:0));
export class Ambience{
  constructor(storage=null){
    this.storage=storage;this.enabled=false;this.muted=false;this.volume=.3;this.musicVolume=.65;this.ctx=null;this.lastStep=0;this.started=false;this.background=false;this.mood={};this.error=null;
    try{const p=JSON.parse(storage?.getItem(PREF)||'null');if(p){this.muted=p.muted===true;if(Number.isFinite(p.ambience))this.volume=clamp(p.ambience);if(Number.isFinite(p.music))this.musicVolume=clamp(p.music);}}catch{}
  }
  persist(){try{this.storage?.setItem(PREF,JSON.stringify({muted:this.muted,music:this.musicVolume,ambience:this.volume}));}catch{}}
  async start(){
    this.started=true;if(this.muted)return false;
    if(!this.ctx)this.init();if(this.background)return false;
    clearTimeout(this.suspendTimer);if(this.ctx.state!=='running')await this.ctx.resume();
    this.enabled=!this.muted&&this.ctx.state==='running';this.applyMaster();
    if(this.enabled)void this.score.load().then(()=>{this.error=null;}).catch(e=>{this.error=e.message;});return this.enabled;
  }
  async toggle(){this.muted=!this.muted;this.persist();if(!this.muted)return this.start();this.enabled=false;this.applyMaster();return false;}
  init(){
    const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio)throw Error('此瀏覽器不支援音訊');const c=this.ctx=new Audio({latencyHint:'playback'});
    this.master=c.createGain();this.master.gain.value=0;this.ambience=c.createGain();this.ambience.gain.value=this.volume;this.ambience.connect(this.master);
    this.limiter=c.createDynamicsCompressor();this.limiter.threshold.value=-9;this.limiter.ratio.value=4;this.limiter.attack.value=.01;this.limiter.release.value=.2;
    this.analyser=c.createAnalyser();this.analyser.fftSize=256;this.meter=new Float32Array(256);this.master.connect(this.limiter).connect(this.analyser).connect(c.destination);
    this.score=new ScorePlayer(c,this.master);this.score.setVolume(this.musicVolume);this.score.setMood(this.mood);
    const buffer=c.createBuffer(1,c.sampleRate*3,c.sampleRate),data=buffer.getChannelData(0);let last=0;for(let i=0;i<data.length;i++){last=(last+Math.random()*.04-.02)/1.02;data[i]=last*2;}
    const noise=c.createBufferSource();noise.buffer=buffer;noise.loop=true;const filter=c.createBiquadFilter();filter.type='lowpass';filter.frequency.value=450;const ng=c.createGain();ng.gain.value=.22;noise.connect(filter).connect(ng).connect(this.ambience);noise.start();
    for(const hz of [55,82.4,110]){const osc=c.createOscillator(),g=c.createGain();osc.type='sine';osc.frequency.value=hz;g.gain.value=.016;osc.connect(g).connect(this.ambience);osc.start();}
    document.addEventListener('visibilitychange',()=>this.setBackground(document.hidden));
    c.addEventListener('statechange',()=>{this.enabled=!this.muted&&!this.background&&c.state==='running';});
  }
  applyMaster(){if(this.master)this.master.gain.setTargetAtTime(this.muted||this.background?0:.88,this.ctx.currentTime,.12);}
  setBackground(hidden){
    this.background=hidden;clearTimeout(this.suspendTimer);this.applyMaster();
    if(hidden){this.enabled=false;this.suspendTimer=setTimeout(()=>{if(this.background)void this.ctx.suspend().catch(()=>{});},200);}
    else if(this.started&&!this.muted)void this.start().catch(e=>{this.error=e.message;});
  }
  setVolume(v){this.volume=clamp(v);if(this.ambience)this.ambience.gain.setTargetAtTime(this.volume,this.ctx.currentTime,.15);this.persist();}
  setMusicVolume(v){this.musicVolume=clamp(v);this.score?.setVolume(this.musicVolume);this.persist();}
  update(mood){this.mood=mood;this.score?.setMood(mood);}
  step(time,speed,grounded){
    if(!this.enabled||!grounded||speed<.2||time-this.lastStep<(speed>3?.3:.43))return;this.lastStep=time;const c=this.ctx,osc=c.createOscillator(),g=c.createGain();osc.type='triangle';osc.frequency.setValueAtTime(115,c.currentTime);osc.frequency.exponentialRampToValueAtTime(38,c.currentTime+.08);g.gain.setValueAtTime(.09,c.currentTime);g.gain.exponentialRampToValueAtTime(.0001,c.currentTime+.12);osc.connect(g).connect(this.ambience);osc.start();osc.stop(c.currentTime+.13);osc.onended=()=>{osc.disconnect();g.disconnect();};
  }
  snapshot(){let rms=0;if(this.analyser){this.analyser.getFloatTimeDomainData(this.meter);rms=Math.sqrt(this.meter.reduce((n,v)=>n+v*v,0)/this.meter.length);}return {enabled:this.enabled,muted:this.muted,context:this.ctx?.state??'not-started',musicVolume:this.musicVolume,ambienceVolume:this.volume,rms:+rms.toFixed(5),error:this.error,score:this.score?.snapshot()??{ready:false,stems:0}};}
}
