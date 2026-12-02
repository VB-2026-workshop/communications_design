// Two pre-rendered, original musical stems share one sample-accurate loop clock.
export class ScorePlayer{
  constructor(context,destination){
    this.ctx=context;this.ready=false;this.loading=null;this.error=null;this.sources=[];this.title='岩層之下';this.duration=0;this.mix=-1;this.mood={};this.key='';
    this.bus=context.createGain();this.filter=context.createBiquadFilter();this.filter.type='lowpass';this.filter.frequency.value=3600;this.filter.Q.value=.35;
    this.base=context.createGain();this.tension=context.createGain();this.base.gain.value=.9;this.tension.gain.value=0;this.base.connect(this.filter);this.tension.connect(this.filter);this.filter.connect(this.bus).connect(destination);
  }
  async load(){
    if(this.ready)return;if(this.loading)return this.loading;
    this.error=null;
    this.loading=(async()=>{
      const url=new URL('../assets/audio/score.json',import.meta.url),response=await fetch(url);if(!response.ok)throw Error('配樂載入失敗，可關閉再開啟聲音重試');const metadata=await response.json();
      const buffers=await Promise.all(metadata.stems.map(async stem=>{const r=await fetch(new URL(stem.file,url));if(!r.ok)throw Error('配樂載入失敗，可關閉再開啟聲音重試');return this.ctx.decodeAudioData(await r.arrayBuffer());}));
      if(buffers.length!==2||buffers.some(b=>b.duration<metadata.duration-.03))throw Error('配樂音軌長度不完整');
      this.duration=metadata.duration;this.title=metadata.title;this.decodedDurations=buffers.map(b=>b.duration);
      const start=this.ctx.currentTime+.06;
      this.sources=buffers.map((buffer,i)=>{const source=this.ctx.createBufferSource();source.buffer=buffer;source.loop=true;source.loopStart=0;source.loopEnd=Math.min(buffer.duration,metadata.duration);source.connect(i?this.tension:this.base);source.start(start);return source;});
      this.startedAt=start;this.ready=true;this.key='';this.setMood(this.mood);
    })().catch(e=>{this.error=e.message;this.loading=null;throw e;});
    return this.loading;
  }
  setVolume(value){if(this.volume===undefined)this.bus.gain.value=value;else this.bus.gain.setTargetAtTime(value,this.ctx.currentTime,.18);this.volume=value;}
  setMood(mood={}){
    this.mood=mood;const depth=Math.round(Math.max(0,Math.min(8,mood.depth||0))),key=[!!mood.combat,!!mood.paused,!!mood.dialogue,!!mood.defeated,depth].join(':');if(key===this.key)return;this.key=key;
    const duck=mood.paused?.32:mood.dialogue?.52:mood.defeated?.35:1;this.mix=mood.combat?1:0;
    this.base.gain.setTargetAtTime(.9*duck,this.ctx.currentTime,.65);this.tension.gain.setTargetAtTime(this.mix*duck,this.ctx.currentTime,mood.combat?.65:1.0);
    this.filter.frequency.setTargetAtTime((mood.dialogue?2800:3600)-depth*140,this.ctx.currentTime,1.2);
  }
  snapshot(){return {title:this.title,ready:this.ready,loading:!!this.loading&&!this.ready,error:this.error,duration:this.duration,stems:this.sources.length,decodedDurations:this.decodedDurations??[],intensity:this.mix,phase:this.ready?+(((this.ctx.currentTime-this.startedAt)%this.duration+this.duration)%this.duration).toFixed(2):0};}
}
