import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {ScorePlayer} from '../web/src/score-player.js';
import {Ambience} from '../web/src/audio.js';
const checks=[],metadata=JSON.parse(await fs.readFile(new URL('../web/assets/audio/score.json',import.meta.url),'utf8'));
assert.equal(metadata.duration,51.2);assert.equal(metadata.stems.length,2);
for(const stem of metadata.stems){const data=await fs.readFile(new URL('../web/assets/audio/'+stem.file,import.meta.url));assert.equal(data.length,stem.bytes);assert.equal(createHash('sha256').update(data).digest('hex'),stem.sha256);assert(data.length>500000);}
checks.push('both original music files are present and match the rendered SHA-256 manifest');
class Param{constructor(value=0){this.value=value;this.events=[];}setTargetAtTime(value,time,constant){this.value=value;this.events.push({value,time,constant});}setValueAtTime(v){this.value=v;}exponentialRampToValueAtTime(v){this.value=v;}}
class Node{constructor(){this.gain=new Param();this.frequency=new Param();this.Q=new Param();this.threshold=new Param();this.ratio=new Param();this.attack=new Param();this.release=new Param();}connect(n){return n;}disconnect(){}start(t){this.startTime=t;}stop(){}getFloatTimeDomainData(v){v.fill(0);}}
let contexts=0;
class Context{
  constructor(){contexts++;this.currentTime=10;this.sampleRate=32000;this.state='suspended';this.destination=new Node();this.callbacks=[];}
  createGain(){return new Node();}createBiquadFilter(){return new Node();}createBufferSource(){return new Node();}createOscillator(){return new Node();}createDynamicsCompressor(){return new Node();}createAnalyser(){return new Node();}
  createBuffer(channels,length){const data=new Float32Array(length);return {getChannelData:()=>data};}
  async decodeAudioData(){return {duration:metadata.duration};}
  async resume(){this.state='running';this.callbacks.forEach(f=>f());}async suspend(){this.state='suspended';this.callbacks.forEach(f=>f());}addEventListener(n,f){this.callbacks.push(f);}
}
globalThis.fetch=async url=>{const data=await fs.readFile(url);return {ok:true,json:async()=>JSON.parse(data),arrayBuffer:async()=>data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength)};};
const c=new Context(),score=new ScorePlayer(c,new Node());score.setVolume(.65);await Promise.all([score.load(),score.load()]);assert.equal(score.sources.length,2);assert.equal(score.sources[0].startTime,score.sources[1].startTime);assert(score.sources.every(s=>s.loop&&s.loopStart===0&&s.loopEnd===51.2));await score.load();assert.equal(score.sources.length,2);
const silent=new ScorePlayer(c,new Node());silent.setVolume(0);assert.equal(silent.bus.gain.value,0,'saved zero volume must be silent from the first sample');
checks.push('simultaneous loading starts exactly two phase-aligned loop sources; repeated starts do not duplicate them');
score.setMood({combat:true,depth:3.6});assert.equal(score.tension.gain.value,1);assert.equal(score.base.gain.value,.9);const scheduled=score.tension.gain.events.length;for(let i=0;i<1000;i++)score.setMood({combat:true,depth:3.6});assert.equal(score.tension.gain.events.length,scheduled);score.setMood({combat:false,paused:true,depth:7.2});assert.equal(score.tension.gain.value,0);assert(score.base.gain.value<.3);assert(score.filter.frequency.value<3000);
checks.push('combat adds tension gradually, repeated frames do not grow automation, pause ducks and depth darkens the mix');
const values=new Map([['hollow-city.audio.v1',JSON.stringify({muted:true,music:.42,ambience:.18})]]),storage={getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v)};
globalThis.window={AudioContext:Context};globalThis.document={addEventListener(){}};
const audio=new Ambience(storage),before=contexts;assert.equal(await audio.start(),false);assert.equal(contexts,before);assert.equal(audio.musicVolume,.42);await audio.toggle();await audio.score.loading;assert(audio.enabled);assert.equal(contexts,before+1);await audio.toggle();assert(audio.muted);assert.equal(audio.master.gain.value,0);await audio.toggle();assert.equal(contexts,before+1);assert.equal(audio.score.sources.length,2);
checks.push('saved mute prevents unsolicited AudioContext creation; unmute, mute and replay reuse one context and two stems');
audio.setVolume(.11);audio.setMusicVolume(.72);assert.equal(audio.ambience.gain.value,.11);assert.equal(audio.score.bus.gain.value,.72);const restored=new Ambience(storage);assert.equal(restored.volume,.11);assert.equal(restored.musicVolume,.72);assert.equal(restored.muted,false);
checks.push('music and ambience gains are independent and preferences survive a new game instance');
audio.setBackground(true);assert.equal(audio.master.gain.value,0);await new Promise(r=>setTimeout(r,230));assert.equal(audio.ctx.state,'suspended');audio.setBackground(false);await new Promise(r=>setTimeout(r,0));assert.equal(audio.ctx.state,'running');assert.equal(audio.score.sources.length,2);
checks.push('backgrounding fades and suspends audio; returning resumes without adding voices');
const result={passed:true,checks,title:metadata.title,duration:metadata.duration,stems:metadata.stems.map(s=>({file:s.file,bytes:s.bytes})),method:'real asset hashes plus controlled Web Audio lifecycle fixture; actual decoder/output checked in browser separately'};
await fs.writeFile(new URL('../data/audio-verification_20261202.json',import.meta.url),JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result,null,2));
