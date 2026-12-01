export class Ambience {
  constructor(){this.enabled=false;this.volume=.3;this.ctx=null;this.lastStep=0;}
  async toggle(){if(!this.ctx)this.init();if(this.ctx.state==='suspended')await this.ctx.resume();this.enabled=!this.enabled;this.gain.gain.setTargetAtTime(this.enabled?this.volume:0,this.ctx.currentTime,.5);return this.enabled;}
  init(){const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio)throw new Error('此瀏覽器不支援環境聲');this.ctx=new Audio();const c=this.ctx;this.gain=c.createGain();this.gain.gain.value=0;this.gain.connect(c.destination);
    const buffer=c.createBuffer(1,c.sampleRate*3,c.sampleRate),data=buffer.getChannelData(0);let last=0;for(let i=0;i<data.length;i++){last=(last+Math.random()*.04-.02)/1.02;data[i]=last*2;}
    const noise=c.createBufferSource();noise.buffer=buffer;noise.loop=true;const filter=c.createBiquadFilter();filter.type='lowpass';filter.frequency.value=450;const ng=c.createGain();ng.gain.value=.22;noise.connect(filter).connect(ng).connect(this.gain);noise.start();
    for(const hz of [55,82.4,110]){const osc=c.createOscillator(),g=c.createGain();osc.type='sine';osc.frequency.value=hz;g.gain.value=.022;osc.connect(g).connect(this.gain);osc.start();}
  }
  setVolume(v){this.volume=v;if(this.gain)this.gain.gain.setTargetAtTime(this.enabled?v:0,this.ctx.currentTime,.15);}
  step(time,speed,grounded){if(!this.enabled||!grounded||speed<.2||time-this.lastStep<(speed>3?.3:.43))return;this.lastStep=time;const c=this.ctx,osc=c.createOscillator(),g=c.createGain();osc.type='triangle';osc.frequency.setValueAtTime(115,c.currentTime);osc.frequency.exponentialRampToValueAtTime(38,c.currentTime+.08);g.gain.setValueAtTime(.09,c.currentTime);g.gain.exponentialRampToValueAtTime(.0001,c.currentTime+.12);osc.connect(g).connect(this.gain);osc.start();osc.stop(c.currentTime+.13);}
}
