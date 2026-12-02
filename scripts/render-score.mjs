// Original HOLLOW CITY score. No recordings, soundfonts or third-party melodies.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const out=path.join(root,'web/assets/audio'),work=path.join(root,'data/music-render');
fs.mkdirSync(out,{recursive:true});fs.mkdirSync(work,{recursive:true});
const SR=32000,BPM=75,BEAT=60/BPM,BARS=16,LENGTH=BARS*4*BEAT,N=Math.round(LENGTH*SR),TAU=2*Math.PI;
let seed=7132026;const random=()=>{seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;return (seed>>>0)/4294967296;};
const base=[new Float32Array(N),new Float32Array(N)],tension=[new Float32Array(N),new Float32Array(N)];
const hz=m=>440*2**((m-69)/12),smooth=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x);};
function note(bus,at,duration,midi,amp,pan,type='bow',color=0){
  const count=Math.round(duration*SR),offset=Math.round(at*SR),f=hz(midi),l=Math.cos((pan+1)*Math.PI/4),r=Math.sin((pan+1)*Math.PI/4),phase=random()*TAU;
  for(let i=0;i<count;i++){
    const t=i/SR,a=TAU*f*t,remaining=duration-t;let v=0,env=1;
    if(type==='bow'){
      const drift=.018*Math.sin(t*TAU*.29+phase)+.009*Math.sin(t*TAU*.67+phase*.7),vibrato=.14*Math.sin(t*TAU*4.7+phase)*smooth(t/.8);
      for(let h=1;h<=7;h++)v+=Math.sin((a+drift+vibrato)*h+phase*.11*h)*(.72**(h-1)/h);
      env=smooth(t/1.25)*smooth(remaining/2.1)*(.88+.08*Math.sin(t*TAU*.13+phase));
    }else if(type==='felt'){
      v=Math.sin(a)*Math.exp(-t*.95)+.27*Math.sin(a*2.003)*Math.exp(-t*2.1)+.12*Math.sin(a*3.987)*Math.exp(-t*3.7)+.035*Math.sin(a*6.81)*Math.exp(-t*6);
      env=smooth(t/.012)*smooth(remaining/.4);
    }else if(type==='metal'){
      for(const [ratio,gain,decay] of [[1,.6,.9],[2.76,.3,1.1],[4.07,.2,1.6],[5.43,.07,2.2]])v+=Math.sin(a*ratio)*gain*Math.exp(-t*decay);
      env=smooth(t/.008)*smooth(remaining/.6);
    }else if(type==='pulse'){
      v=(Math.sin(a)+.19*Math.sin(a*2)+.08*Math.sin(a*3))*Math.exp(-t*8);env=smooth(t/.009)*smooth(remaining/.06);
    }else if(type==='bass'){
      v=Math.sin(a)+.15*Math.sin(a*2);env=smooth(t/.04)*smooth(remaining/.2)*Math.exp(-t*.48);
    }else if(type==='drum'){
      const fall=(1-Math.exp(-t*28))/28;
      v=Math.sin(TAU*(f*.54*t+f*.68*fall))*Math.exp(-t*5.5)+(random()*2-1)*.09*Math.exp(-t*55);
      env=smooth(t/.002)*smooth(remaining/.06);
    }else if(type==='tick'){
      v=(random()*2-1)*Math.exp(-t*65)+.13*Math.sin(a*2.3)*Math.exp(-t*18);env=smooth(t/.001)*smooth(remaining/.02);
    }else if(type==='riser'){
      v=(random()*2-1)*.18+Math.sin(a+TAU*f*t*t*.025)*.16;env=smooth(t/duration)**2*smooth(remaining/.1);
    }
    const index=(offset+i+N*4)%N,signal=v*env*amp;
    bus[0][index]+=signal*l;bus[1][index]+=signal*r;
  }
}
// Two-bar harmonic scenes: Em(add9), Cmaj7, G(add9), Dsus2,
// Em, Cmaj7(#11), Am(add9), Bsus4 resolving back to Em.
const harmony=[[52,59,64,66,67],[48,55,59,64,67],[43,55,57,62,67],[50,57,62,64,69],[52,59,64,67,71],[48,55,59,64,66],[45,57,59,64,69],[47,54,59,64,66]];
const roots=[40,36,43,38,40,36,33,35];
for(let scene=0;scene<8;scene++){
  const at=scene*8*BEAT,chord=harmony[scene];
  chord.forEach((m,j)=>{note(base,at-.6+j*.027,8*BEAT+2,m,.026+j*.001,(j-2)*.32,'bow');note(tension,at-.35,8*BEAT+1.7,m+12,.008,(2-j)*.30,'bow');});
  note(base,at,7.8*BEAT,roots[scene]-12,.049,0,'bow');
  const motif=scene%2===0?[76,78,71,79]:[76,74,71,66];
  [0.5,2.25,4.5,6.75].forEach((b,j)=>note(base,at+b*BEAT,4.5,motif[j]+(scene===6?-5:0),.055*(j===0?1:.72),j%2?.35:-.3,'felt'));
  if(scene%2===0)note(base,at+5.5*BEAT,5.1,chord[2]+12,.014,scene%4?-.65:.65,'metal');
  for(let b=0;b<8;b++){
    if(b===0||b===3||b===4||b===6)note(base,at+b*BEAT,.6,roots[scene]-12,.034,0,'bass');
    note(tension,at+b*BEAT,1.25,roots[scene]-12,.10,0,'bass');
    for(let half=0;half<2;half++){
      const k=b*2+half,m=[chord[0],chord[1],chord[2],chord[1]][k%4];
      note(tension,at+(b+half*.5)*BEAT,.55,m,.052*(half?.65:1),Math.sin(k*1.8)*.42,'pulse');
      if(k%4!==2)note(tension,at+(b+half*.5)*BEAT,.18,80,.013*(half?.8:1),half?.62:-.62,'tick');
    }
    if([0,3,4,6].includes(b))note(tension,at+b*BEAT,.95,41+(b===3?5:0),.125,b%2?.15:-.15,'drum');
  }
  if(scene%2===1){note(tension,at+6*BEAT,2*BEAT,47,.021,.5,'riser');note(tension,at+7.5*BEAT,.8,48,.06,-.35,'drum');}
}
function room(bus){
  // Circular, low-passed stereo reflections preserve tails across the loop seam.
  const delays=[.043,.079,.127,.193,.293,.433,.641,.919,1.337,1.913,2.719],wet=[new Float32Array(N),new Float32Array(N)];
  for(let c=0;c<2;c++){
    const feed=new Float32Array(N);let low=0;for(let i=N-SR;i<N;i++)low+=.022*(bus[c][i]-low);for(let i=0;i<N;i++){low+=.022*(bus[c][i]-low);feed[i]=bus[c][i]-low;}
    for(let tap=0;tap<delays.length;tap++){
      const delay=Math.round((delays[tap]+c*.017)*SR),gain=.25*Math.exp(-delays[tap]/1.2)*(tap%3===0?-.7:1);let filtered=0;
      for(let i=N-256;i<N;i++)filtered+=.18*(feed[(i-delay+N)%N]-filtered);
      for(let i=0;i<N;i++){filtered+=.18*(feed[(i-delay+N)%N]-filtered);wet[c][i]+=filtered*gain;}
    }
  }
  for(let c=0;c<2;c++)for(let i=0;i<N;i++)bus[c][i]+=wet[c][i]+wet[1-c][i]*.42;
}
room(base);room(tension);
// Match the boundary value over the final 8ms, without a silent gap at the seam.
for(const bus of [base,tension])for(const d of bus){const correction=d[0]-d.at(-1),n=Math.round(SR*.008);for(let i=0;i<n;i++)d[N-n+i]+=correction*smooth(i/(n-1));}
// Remove DC, then use a shared scale for coherent additive stems.
for(const bus of [base,tension])for(const data of bus){let mean=0;for(const x of data)mean+=x;mean/=N;for(let i=0;i<N;i++)data[i]-=mean;}
let peak=0;for(let c=0;c<2;c++)for(let i=0;i<N;i++)peak=Math.max(peak,Math.abs(base[c][i]+tension[c][i]));
const scale=.77/peak;for(const bus of [base,tension])for(const d of bus)for(let i=0;i<N;i++)d[i]*=scale;
function wav(file,bus,count=N){const bytes=Buffer.alloc(44+count*4);bytes.write('RIFF');bytes.writeUInt32LE(36+count*4,4);bytes.write('WAVEfmt ',8);bytes.writeUInt32LE(16,16);bytes.writeUInt16LE(1,20);bytes.writeUInt16LE(2,22);bytes.writeUInt32LE(SR,24);bytes.writeUInt32LE(SR*4,28);bytes.writeUInt16LE(4,32);bytes.writeUInt16LE(16,34);bytes.write('data',36);bytes.writeUInt32LE(count*4,40);for(let i=0;i<count;i++)for(let c=0;c<2;c++)bytes.writeInt16LE(Math.round(Math.max(-1,Math.min(1,bus[c][i]))*32767),44+(i*2+c)*2);fs.writeFileSync(file,bytes);}
function encode(name,bus,count=N){const input=path.join(work,name+'.wav'),output=path.join(out,name+'.mp3');wav(input,bus,count);const r=spawnSync(process.env.FFMPEG_PATH||'ffmpeg',['-hide_banner','-loglevel','error','-y','-i',input,'-codec:a','libmp3lame','-b:a','128k','-ar',String(SR),'-metadata','title=HOLLOW CITY — Beneath the Stone','-metadata','artist=HOLLOW CITY original procedural score',output],{encoding:'utf8',windowsHide:true});if(r.status!==0)throw Error(r.stderr||'ffmpeg is required');return {file:name+'.mp3',bytes:fs.statSync(output).size,sha256:createHash('sha256').update(fs.readFileSync(output)).digest('hex')};}
const stems=[encode('beneath-the-stone',base),encode('blackfeather-pulse',tension)];
const preview=[new Float32Array(SR*24),new Float32Array(SR*24)];for(let c=0;c<2;c++)for(let i=0;i<preview[c].length;i++){const t=i/SR,mix=smooth((t-10)/3),fade=smooth(t/1.2)*smooth((24-t)/2);preview[c][i]=(base[c][i]+tension[c][i]*mix)*fade;}
encode('hollow-city-preview',preview,preview[0].length);
const stats=bus=>{let sum=0,p=0,seam=0;for(const d of bus){for(const x of d){sum+=x*x;p=Math.max(p,Math.abs(x));}seam=Math.max(seam,Math.abs(d[0]-d.at(-1)));}return {peak:+p.toFixed(5),rms:+Math.sqrt(sum/(N*2)).toFixed(5),boundaryStep:+seam.toFixed(5)};};
const metadata={title:'岩層之下 / Beneath the Stone',description:'Original suspense / cinematic synth chamber score for HOLLOW CITY',bpm:BPM,bars:BARS,beatsPerBar:4,duration:LENGTH,sampleRate:SR,channels:2,key:'E minor with suspended / added-note harmony',instruments:['bowed synth strings','felt-piano motif','distant metallic chimes','sub-bass','muted pulse','low cinematic toms'],stems,provenance:'Composed and synthesized in scripts/render-score.mjs; no sampled recordings, external melodies or third-party music assets.',loop:'Both stems start on the same audio clock; circular reflections preserve tails.',stats:{base:stats(base),tension:stats(tension)},preview:'hollow-city-preview.mp3'};
fs.writeFileSync(path.join(out,'score.json'),JSON.stringify(metadata,null,2)+'\n');console.log(JSON.stringify(metadata,null,2));
