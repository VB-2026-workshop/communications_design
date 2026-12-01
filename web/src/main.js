import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { FXAAShader } from 'three/addons/shaders/FXAAShader.js';
import { buildWorld } from './world.js';
import { loadExplorer } from './character.js';
import { stepPlayer,supportHeight } from './physics.js';
import { Ambience } from './audio.js';
import { IllustrationPass } from './illustration.js';
import { attachMouseLook } from './mouse-look.js';

const $=id=>document.getElementById(id),canvas=$('world');
const keys=new Set(),audio=new Ambience();
let state='loading',world,explorer,renderer,composer,bloom,fxaa,ink,scene,camera,quality='high',yaw=Math.PI,targetYaw=Math.PI,pitch=.29,elapsed=0,last=performance.now(),nearBeacon=null,noticeTimeout,frames=0,fps=0,fpsTime=0,jumpCharge=-1;
const player={position:new THREE.Vector3(),velocityY:0,grounded:true};
const cameraPos=new THREE.Vector3(),lookTarget=new THREE.Vector3(),forward=new THREE.Vector3(),right=new THREE.Vector3();
const cameraPivot=new THREE.Vector3();
const mouseLook=attachMouseLook(canvas,{isPlaying:()=>state==='playing',turn:(dx,dy)=>{targetYaw+=dx;pitch=THREE.MathUtils.clamp(pitch+dy,-.10,.65);}});
let frameError=false;
function error(e){console.error(e);state='error';$('loading').classList.add('hidden');$('error').classList.remove('hidden');$('error-message').textContent=e.message||String(e);}
function notify(message){$('notice').textContent=message;$('notice').classList.add('show');clearTimeout(noticeTimeout);noticeTimeout=setTimeout(()=>$('notice').classList.remove('show'),4000);}
function setPause(paused){if(state==='loading'||state==='error')return;if(paused){keys.clear();jumpCharge=-1;mouseLook.cancel();state='paused';$('pause').classList.remove('hidden');}else{state=document.body.classList.contains('playing')?'playing':'intro';$('pause').classList.add('hidden');canvas.focus();}}
function enter(){if(state!=='intro')return;state='playing';document.body.classList.add('playing');$('journal').classList.remove('hidden');$('intro').classList.add('hidden');canvas.focus();}
function reset(){player.position.copy(world.spawn);player.velocityY=0;player.grounded=true;jumpCharge=-1;yaw=targetYaw=Math.PI;pitch=.29;cameraPivot.copy(player.position);notify('已回到下層入口');}
$('enter').addEventListener('click',enter);$('settings').addEventListener('click',()=>setPause(true));$('resume').addEventListener('click',()=>setPause(false));$('reset').addEventListener('click',()=>{reset();setPause(false);});
$('sound').addEventListener('click',async()=>{try{const on=await audio.toggle();$('sound').innerHTML=`聲音 <span>${on?'開':'關'}</span>`;$('sound').setAttribute('aria-label',on?'關閉環境聲':'開啟環境聲');}catch(e){notify(e.message);}});
$('volume').addEventListener('input',e=>audio.setVolume(Number(e.target.value)/100));
$('quality').addEventListener('change',e=>{quality=e.target.value;setQuality();});
window.addEventListener('keydown',e=>{
  if(e.target.matches('select,input,button')&&e.code!=='Escape')return;
  if(['Space','ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.code))e.preventDefault();
  if(e.code==='Escape'){setPause(state!=='paused');return;}
  if(e.code==='Enter'&&state==='intro'){enter();return;}
  if(state!=='playing')return;
  if(e.code==='Space'&&e.repeat)return;
  keys.add(e.code);
  if(e.code==='KeyR'&&!e.repeat)reset();
  if(e.code==='KeyE'&&!e.repeat&&nearBeacon&&!nearBeacon.found){
    nearBeacon.found=true;nearBeacon.gem.material.color.set(0xffd59b);nearBeacon.gem.material.emissive.set(0xffb04c);const count=world.beacons.filter(b=>b.found).length;
    $('progress').textContent=`${count} / 3 已發現`;notify(count===3?'三座訊號燈已點亮。霧底城記住了你的足跡。':`已啟動${nearBeacon.name} · ${count} / 3`);
  }
});
window.addEventListener('keyup',e=>keys.delete(e.code));window.addEventListener('blur',()=>{keys.clear();if(state==='playing')setPause(true);});
document.addEventListener('visibilitychange',()=>{if(document.hidden){keys.clear();if(state==='playing')setPause(true);}});
canvas.addEventListener('click',()=>canvas.focus());
window.addEventListener('resize',()=>{if(!renderer)return;camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();resize();});
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();error(new Error('顯示卡的 3D 連線已中斷，請重新載入世界。'));});
function resize(){const ratio=Math.min(devicePixelRatio,quality==='high'?1.1:quality==='medium'?.85:.65);renderer.setPixelRatio(ratio);renderer.setSize(innerWidth,innerHeight,false);composer.setPixelRatio(ratio);composer.setSize(innerWidth,innerHeight);fxaa.uniforms.resolution.value.set(1/(innerWidth*ratio),1/(innerHeight*ratio));ink.uniforms.resolution.value.set(innerWidth*ratio,innerHeight*ratio);}
function setQuality(){if(!renderer)return;bloom.enabled=quality!=='low';renderer.shadowMap.enabled=quality!=='low';resize();}
async function init(){
  renderer=new THREE.WebGLRenderer({canvas,antialias:false,powerPreference:'high-performance'});renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.05;renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.info.autoReset=false;
  scene=new THREE.Scene();scene.background=new THREE.Color(0x9aa99b);scene.fog=new THREE.FogExp2(0x61766a,.011);
  camera=new THREE.PerspectiveCamera(53,innerWidth/innerHeight,.08,260);
  const pmrem=new THREE.PMREMGenerator(renderer),room=new RoomEnvironment();scene.environment=pmrem.fromScene(room,.04).texture;scene.environmentIntensity=.33;room.dispose();pmrem.dispose();
  const sky=new THREE.HemisphereLight(0xc1d1bf,0x5b4932,1.8);scene.add(sky);
  const sun=new THREE.DirectionalLight(0xffdfac,3.0);sun.position.set(-22,35,-27);sun.target.position.set(0,0,-20);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);Object.assign(sun.shadow.camera,{left:-27,right:27,top:34,bottom:-34,near:1,far:105});sun.shadow.normalBias=.018;sun.shadow.bias=-.00004;scene.add(sun,sun.target);
  const rim=new THREE.DirectionalLight(0x8ac8ce,1.15);rim.position.set(0,14,20);scene.add(rim);
  const manager=new THREE.LoadingManager();manager.onProgress=(url,loaded,total)=>{$('load-bar').style.width=`${Math.min(95,20+loaded/total*70)}%`;$('load-text').textContent=`準備材質與角色 ${loaded} / ${total}`;};manager.onError=url=>{console.error('Asset failed:',url);};
  world=buildWorld(scene,manager);explorer=await loadExplorer(manager);scene.add(explorer.root);player.position.copy(world.spawn);explorer.root.position.copy(player.position);explorer.root.rotation.y=yaw;
  const target=new THREE.WebGLRenderTarget(innerWidth,innerHeight,{type:THREE.HalfFloatType,depthBuffer:true});target.depthTexture=new THREE.DepthTexture(innerWidth,innerHeight,THREE.UnsignedIntType);
  composer=new EffectComposer(renderer,target);composer.addPass(new RenderPass(scene,camera));ink=new IllustrationPass(camera);composer.addPass(ink);bloom=new UnrealBloomPass(new THREE.Vector2(innerWidth,innerHeight),.24,.44,1.2);composer.addPass(bloom);composer.addPass(new OutputPass());fxaa=new ShaderPass(FXAAShader);composer.addPass(fxaa);setQuality();
  cameraPivot.copy(player.position);camera.position.copy(player.position).add(new THREE.Vector3(-.9,2.8,4.6));camera.lookAt(player.position.clone().add(new THREE.Vector3(0,1.5,-2)));
  // Rendering starts before reveal to compile shaders while the loader covers the frame.
  composer.render();$('load-bar').style.width='100%';state='intro';$('loading').classList.add('hidden');$('intro').classList.remove('hidden');
  requestAnimationFrame(frame);
}
function frame(now){
  const rawDt=(now-last)/1000,dt=Math.min(rawDt,.15);last=now;elapsed+=dt;let speed=0;renderer.info.reset();
  if(state==='paused'){requestAnimationFrame(frame);return;}
  try{
    if(state==='playing'){
      if(keys.has('ArrowLeft'))targetYaw+=dt*1.5;if(keys.has('ArrowRight'))targetYaw-=dt*1.5;yaw=THREE.MathUtils.lerp(yaw,targetYaw,1-Math.exp(-dt*13));
      forward.set(Math.sin(yaw),0,Math.cos(yaw));right.set(-forward.z,0,forward.x);
      const f=(keys.has('KeyW')||keys.has('ArrowUp')?1:0)-(keys.has('KeyS')||keys.has('ArrowDown')?1:0),r=(keys.has('KeyD')?1:0)-(keys.has('KeyA')?1:0);
      const fast=keys.has('ShiftLeft')||keys.has('ShiftRight'),length=Math.hypot(f,r)||1,pace=fast?4.1:2.45;
      if(keys.has('Space')&&player.grounded&&jumpCharge<0)jumpCharge=.14;
      let jumpNow=false;if(jumpCharge>=0){jumpCharge-=dt;if(jumpCharge<=0){jumpNow=player.grounded;jumpCharge=-1;}}
      const charge=jumpCharge>=0?1-jumpCharge/.14:0;
      const physicsSteps=Math.max(1,Math.ceil(dt*60));for(let i=0;i<physicsSteps;i++)speed=stepPlayer(player,dt/physicsSteps,{dx:(forward.x*f+right.x*r)/length*pace,dz:(forward.z*f+right.z*r)/length*pace,jump:i===0&&jumpNow},world);keys.delete('Space');
      const floor=supportHeight(world.surfaces,player.position.x,player.position.z,player.position.y+.12);
      explorer.root.position.copy(player.position);explorer.root.rotation.y=yaw;explorer.update(dt,elapsed,speed,player.grounded,fast,{charge,velocityY:player.velocityY,groundDistance:Number.isFinite(floor)?player.position.y-floor:10});
      audio.step(elapsed,speed,player.grounded);
      nearBeacon=null;for(const b of world.beacons){if(!b.found&&Math.hypot(b.x-player.position.x,b.z-player.position.z)<1.8&&Math.abs(b.y-player.position.y)<1.1)nearBeacon=b;}
      $('interaction').classList.toggle('hidden',!nearBeacon);
      const z=player.position.z;$('place-name').textContent=player.position.y>1.6?'上層廊橋':z< -64?'深層庭院':z< -27?'霧底集市':z< -8?'拾光街道':'下層入口';$('place-detail').innerHTML=`深度 −${Math.round(218-player.position.y)} m <span>／</span> ${z< -64?'舊城訊號區':'霧底集市'}`;
      const degrees=(Math.round((Math.PI-yaw)*180/Math.PI)+360)%360;$('bearing').textContent=degrees<23||degrees>337?'N':degrees<68?'NE':degrees<113?'E':degrees<158?'SE':degrees<203?'S':degrees<248?'SW':degrees<293?'W':'NW';
    }else if(state==='intro')explorer.update(dt,elapsed,0,true,false);
    if(state!=='paused'){
      // A locked rear camera. Strafing/backpedalling never rotates the character toward it.
      const behind=state==='intro'?4.9:4.25,lookAhead=state==='intro'?3:.6;
      cameraPivot.lerp(player.position,1-Math.exp(-dt*12));
      cameraPos.set(cameraPivot.x-Math.sin(yaw)*behind*Math.cos(pitch),cameraPivot.y+1.38+Math.sin(pitch)*behind,cameraPivot.z-Math.cos(yaw)*behind*Math.cos(pitch));
      if(state==='intro'){cameraPos.x-=.9;cameraPos.y+=.12;}
      // Shorten the boom before a wall. The camera remains behind the character.
      for(let t=.25;t<=1;t+=.075){const x=THREE.MathUtils.lerp(player.position.x,cameraPos.x,t),z=THREE.MathUtils.lerp(player.position.z,cameraPos.z,t),y=THREE.MathUtils.lerp(player.position.y+1.4,cameraPos.y,t);if(world.obstacles.some(b=>x>b.minX-.2&&x<b.maxX+.2&&z>b.minZ-.2&&z<b.maxZ+.2&&y>b.minY&&y<b.maxY)){cameraPos.lerpVectors(player.position.clone().add(new THREE.Vector3(0,1.4,0)),cameraPos,Math.max(.18,t-.08));break;}}
      camera.position.copy(cameraPos);lookTarget.set(cameraPivot.x+Math.sin(yaw)*lookAhead,cameraPivot.y+1.38,cameraPivot.z+Math.cos(yaw)*lookAhead);camera.lookAt(lookTarget);
      for(const b of world.beacons){b.gem.rotation.y=elapsed*.65;b.gem.position.y=1.9+Math.sin(elapsed*1.5)*.06;b.ring.scale.setScalar(1+Math.sin(elapsed*2)*.06);}
      for(const obj of world.animated)obj.rotation.y=Math.sin(elapsed*.04)*.012;
    }
    composer.render();frames++;fpsTime+=rawDt;if(fpsTime>1){fps=Math.round(frames/fpsTime);frames=0;fpsTime=0;}
    // Read-only diagnostics for reproducible local QA, mirrored into DOM for accessibility tools.
    if(Math.floor(elapsed*5)!==Number(canvas.dataset.tick)){canvas.dataset.tick=String(Math.floor(elapsed*5));canvas.dataset.state=JSON.stringify({state,position:player.position.toArray().map(v=>+v.toFixed(3)),grounded:player.grounded,yaw:+yaw.toFixed(3),pitch:+pitch.toFixed(3),camera:camera.position.toArray().map(v=>+v.toFixed(3)),fps,drawCalls:renderer.info.render.calls,triangles:renderer.info.render.triangles,characterVertices:explorer.vertices,outfitVertices:explorer.outfitVertices,gloveTriangles:explorer.gloveTriangles,hands:explorer.handPose(),motion:explorer.motionState(),style:'illustrated',signals:world.beacons.filter(b=>b.found).length,quality});}
  }catch(e){if(!frameError){frameError=true;error(e);}}
  if(!frameError)requestAnimationFrame(frame);
}
init().catch(error);
