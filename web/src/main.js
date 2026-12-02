import * as THREE from 'three';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';
import {ShaderPass} from 'three/addons/postprocessing/ShaderPass.js';
import {FXAAShader} from 'three/addons/shaders/FXAAShader.js';
import {buildWorld} from './world.js';
import {loadExplorer} from './character.js';
import {stepPlayer,supportHeight,blocked} from './physics.js';
import {Ambience} from './audio.js';
import {IllustrationPass} from './illustration.js';
import {attachMouseLook} from './mouse-look.js';
import {attachTouchControls} from './touch-controls.js';
import {createCampaign,readSave,writeSave,STORY,SAVE_KEY} from './campaign.js';
import {KEEPER,ARCHIVE} from './dungeon-layout.js';
import {createDepthWorld} from './depth-world.js';
import {createCombat} from './combat.js';
import {createEncounterView} from './encounter-view.js';
import {createRouteMap} from './route-map.js';

const $=id=>document.getElementById(id),canvas=$('world'),keys=new Set();
let storage;try{storage=window.localStorage;}catch{storage=null;}
const audio=new Ambience(storage);
const saved=readSave(storage),campaign=createCampaign(saved);
let state='loading',world,explorer,keeper,depth,combat,encounter,map,renderer,composer,bloom,fxaa,ink,scene,camera,sun,sky,trialOrigin=null,quality=['high','medium','low'].includes(saved?.quality)?saved.quality:(matchMedia('(pointer:coarse)').matches||Math.min(innerWidth,innerHeight)<=600?'low':'high');
let yaw=Math.PI,targetYaw=Math.PI,pitch=.29,elapsed=0,last=performance.now(),near=null,noticeTimeout,frames=0,fps=0,fpsTime=0,jumpCharge=-1,autosave=0,flavor=false,frameError=false,npcTick=0;
const player={position:new THREE.Vector3(),velocityY:0,grounded:true};
const cameraPos=new THREE.Vector3(),lookTarget=new THREE.Vector3(),forward=new THREE.Vector3(),right=new THREE.Vector3(),cameraPivot=new THREE.Vector3();
const turn=(dx,dy)=>{targetYaw+=dx;pitch=THREE.MathUtils.clamp(pitch+dy,-.10,.65);};
const touch=attachTouchControls(canvas,{isPlaying:()=>state==='playing',turn,storage,action:code=>{if(state!=='playing')return;if(code==='KeyE')interact();else keys.add(code);}});
const has=code=>keys.has(code)||touch.pressed(code);
const mouseLook=attachMouseLook(canvas,{isPlaying:()=>state==='playing'&&!touch.enabled,turn});
function error(e){console.error(e);state='error';$('loading').classList.add('hidden');$('error').classList.remove('hidden');$('error-message').textContent=e.message||String(e);}
function clearNotice(){clearTimeout(noticeTimeout);$('notice').classList.remove('show');$('notice').textContent='';}
function notify(message){if(document.body.classList.contains('combat-focus')){clearNotice();return;}$('notice').textContent=touch.copy(message);$('notice').classList.add('show');clearTimeout(noticeTimeout);noticeTimeout=setTimeout(()=>$('notice').classList.remove('show'),5500);}
function updateCombatFocus(){const focused=!!trialOrigin||!!combat?.engaged;if(focused&&!document.body.classList.contains('combat-focus'))clearNotice();document.body.classList.toggle('combat-focus',focused);}
function save(){const ok=writeSave(storage,{...campaign.serialize(trialOrigin?.position??player.position,trialOrigin?.yaw??yaw),quality});$('save-indicator').textContent=ok?'探索進度已保存':'此瀏覽器無法保存進度';autosave=0;}
function checkpoint(){if(campaign.armed)world.respawn=new THREE.Vector3(0,-3.6,-153);else if(campaign.stage==='maze'&&player.position.z<-107)world.respawn=new THREE.Vector3(0,-3.6,-110);else world.respawn=world.spawn.clone();if(['depth','complete'].includes(campaign.stage)&&player.position.z<-189)world.respawn=new THREE.Vector3(0,-7.2,-192);}
function syncProgress(){
  world.beacons.forEach((b,i)=>{b.found=campaign.found[i];if(b.found){b.gem.material.color.set(0xffd59b);b.gem.material.emissive.set(0xffb04c);}});
  if(campaign.stage!=='signals')depth.unlockMaze();
  if(campaign.armed)depth.unlockArena();
  if(campaign.stage==='ambush'&&!combat.active&&!combat.defeated)combat.start();
  if(['depth','complete'].includes(campaign.stage)){depth.unlockDeep();combat.pacify();}
  const content={signals:['點亮霧底城的三座訊號燈',campaign.found.filter(Boolean).length+' / 3 已連線','訊號完整後，新路線會顯現'],maze:['沿舊水道，尋找守望者沉鐘','新區域 · 舊水道已解鎖','金色路線通往守望者'],ambush:['擊退黑羽，淨化深層鎖芯','黑羽封鎖 · 戰鬥已開啟','穿過守望者後方的閘門'],depth:['循新路線抵達棄水檔案站','新區域 · 深層水道已解鎖','往下走，在檔案站按 E 連線'],complete:['第一章完成 · 沉鐘的回聲','檔案站已連線 · 深度 −225 m','可以繼續探索已解鎖的水道']}[campaign.stage];
  $('quest-title').textContent=content[0];$('progress').textContent=content[1];$('route-target').textContent=content[2];$('map-objective').textContent=content[0];$('combat-hud').classList.toggle('hidden',!campaign.armed);$('replay-encounter').classList.toggle('hidden',!['depth','complete'].includes(campaign.stage));checkpoint();
}
function cancelInput(){keys.clear();jumpCharge=-1;mouseLook.cancel();touch.cancel();combat?.guard(false,player.position,yaw);}
function setPause(paused){if(!['playing','intro','paused'].includes(state))return;if(paused){cancelInput();state='paused';$('pause').classList.remove('hidden');save();$('resume').focus();}else{void audio.start().catch(e=>notify(e.message));state=document.body.classList.contains('playing')?'playing':'intro';$('pause').classList.add('hidden');canvas.focus();}}
function handleEscape(){if(state==='dialogue')closeDialogue();else if(state==='map')toggleMap(false);else setPause(state!=='paused');}
function enter(){if(state!=='intro')return;void audio.start().catch(e=>notify(e.message));state='playing';document.body.classList.add('playing');$('journal').classList.remove('hidden');$('intro').classList.add('hidden');canvas.focus();if(saved)notify('已接續保存的探索進度');}
function reset(){if(trialOrigin){replayEncounter();return;}combat.cancelPlayerMotion();checkpoint();player.position.copy(world.respawn);player.velocityY=0;player.grounded=true;cancelInput();yaw=targetYaw=Math.PI;pitch=.29;cameraPivot.copy(player.position);save();notify('已回到目前檢查點');}
function retry(){combat.retry();player.position.set(0,-3.6,-153);player.velocityY=0;player.grounded=true;yaw=targetYaw=Math.PI;cameraPivot.copy(player.position);cancelInput();$('defeat').classList.add('hidden');state='playing';canvas.focus();notify('等黑羽蓄起紅光，按 Q 閃避；U 燈刃，I 光束');}
function replayEncounter(){
  if(!['depth','complete'].includes(campaign.stage))return;
  if(trialOrigin){player.position.copy(trialOrigin.position);yaw=targetYaw=trialOrigin.yaw;trialOrigin=null;combat.pacify();$('replay-encounter').textContent='重溫黑羽遭遇';notify('已返回探索位置，章節進度保持。');}
  else{trialOrigin={position:player.position.clone(),yaw};combat.start();player.position.set(0,-3.6,-158);yaw=targetYaw=Math.PI;$('replay-encounter').textContent='離開試煉，返回探索位置';notify('黑羽試煉 · U 燈刃、I 光束、O 重擊、H 防護、Q 閃避。可在設定返回探索位置。');}
  player.velocityY=0;player.grounded=true;cameraPivot.copy(player.position);cancelInput();setPause(false);save();
}
function restartChapter(){try{storage.setItem(SAVE_KEY+'.backup',JSON.stringify({...campaign.serialize(trialOrigin?.position??player.position,trialOrigin?.yaw??yaw),quality}));if(!writeSave(storage,{version:1,stage:'signals',found:[false,false,false],position:{x:0,y:0,z:11},yaw:Math.PI,quality}))throw Error();location.reload();}catch{notify('無法保存進度備份，這次沒有重新開始。');}}
function restoreChapter(){try{const backup=JSON.parse(storage.getItem(SAVE_KEY+'.backup'));if(backup?.version!==1||!writeSave(storage,backup))throw Error();location.reload();}catch{notify('目前沒有可復原的章節進度。');}}
function toggleMap(open=state!=='map'){if(open&&state!=='playing')return;if(!open&&state!=='map')return;cancelInput();state=open?'map':'playing';$('route-overlay').classList.toggle('hidden',!open);map.update(0,player.position,yaw,campaign,world,depth,true);if(open)$('close-map').focus();else canvas.focus();}
function showDialogue(){const line=flavor?{speaker:'沉鐘 · 守望者',text:campaign.stage==='ambush'?'黑羽先亮紅光，才會撲過來。別急著迎上去，讓光替你留出一點距離。': '聽見了嗎？更深處的水，已經開始流動。去檔案站吧。我會記住你帶回來的聲音。'}:campaign.story;$('speaker').textContent=line.speaker;$('dialogue-text').textContent=line.text;$('dialogue-page').textContent=flavor?'回聲':(campaign.page+1)+' / '+STORY.length;$('dialogue-next').innerHTML=(flavor?'暫別':campaign.page===STORY.length-1?'接過燈芯':'繼續')+' <kbd>E</kbd>';}
function startDialogue(){cancelInput();flavor=campaign.stage!=='maze';state='dialogue';$('interaction').classList.add('hidden');$('dialogue').classList.remove('hidden');document.body.classList.add('dialogue-active');showDialogue();$('dialogue-next').focus();}
function closeDialogue(){state='playing';$('dialogue').classList.add('hidden');document.body.classList.remove('dialogue-active');cancelInput();canvas.focus();}
function nextDialogue(){if(state!=='dialogue')return;if(flavor){closeDialogue();return;}if(campaign.nextPage()){closeDialogue();syncProgress();save();notify('獲得燈芯 · U 燈刃 · I 光束 · O 重擊 · H 防護 · Q 閃避。黑羽正守著下層水閘。');}else showDialogue();}
function interact(){if(!near)return;if(near.type==='beacon'){campaign.light(near.index);syncProgress();save();notify(campaign.stage==='maze'?'三座訊號已連線。舊水道閘門開啟，新路線已繪入地圖。':'已點亮'+near.beacon.name+' · '+campaign.found.filter(Boolean).length+' / 3');}else if(near.type==='keeper')startDialogue();else if(near.type==='archive'&&campaign.finish()){syncProgress();save();notify('檔案站已連線。第一章「沉鐘的回聲」完成。');}}
$('enter').addEventListener('click',enter);$('settings').addEventListener('click',()=>setPause(true));$('resume').addEventListener('click',()=>setPause(false));$('reset').addEventListener('click',()=>{reset();setPause(false);});$('retry').addEventListener('click',retry);

$('open-map').addEventListener('click',()=>toggleMap(true));$('close-map').addEventListener('click',()=>toggleMap(false));$('dialogue-next').addEventListener('click',nextDialogue);
$('dialogue-close').addEventListener('click',closeDialogue);
$('replay-encounter').addEventListener('click',replayEncounter);
$('pause').querySelector('.modal-card').append($('chapter-actions'));$('chapter-actions').classList.remove('hidden');$('restart-chapter').addEventListener('click',restartChapter);$('restore-chapter').addEventListener('click',restoreChapter);try{$('restore-chapter').classList.toggle('hidden',!storage.getItem(SAVE_KEY+'.backup'));}catch{}
function refreshSoundUI(){const on=!audio.muted;$('sound').innerHTML=`聲音 <span>${on?'開':'關'}</span>`;$('sound').setAttribute('aria-label',on?'關閉音樂與環境聲':'開啟音樂與環境聲');$('sound').setAttribute('aria-pressed',String(on));}
$('sound').addEventListener('click',async()=>{try{await audio.toggle();refreshSoundUI();}catch(e){notify(e.message);}});refreshSoundUI();
$('volume').value=Math.round(audio.volume*100);$('music-volume').value=Math.round(audio.musicVolume*100);$('music-volume').addEventListener('input',e=>audio.setMusicVolume(Number(e.target.value)/100));
$('volume').addEventListener('input',e=>audio.setVolume(Number(e.target.value)/100));$('quality').value=quality;$('quality').addEventListener('change',e=>{quality=e.target.value;setQuality();save();});
window.addEventListener('keydown',e=>{
  if(state==='dialogue'){if(['KeyE','Enter','Space'].includes(e.code)){e.preventDefault();if(!e.repeat)nextDialogue();}else if(e.code==='Escape'){e.preventDefault();if(!e.repeat)handleEscape();}return;}
  if(state==='map'){if(['KeyM','Escape'].includes(e.code)){e.preventDefault();if(!e.repeat){if(e.code==='Escape')handleEscape();else toggleMap(false);}}return;}
  if(state==='defeated'){if(e.code==='Enter'){e.preventDefault();retry();}return;}
  if(e.target.matches('select,input,button')&&e.code!=='Escape')return;
  if(['Space','ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.code))e.preventDefault();
  if(e.code==='Escape'){if(!e.repeat)handleEscape();return;}if(e.code==='Enter'&&state==='intro'){enter();return;}if(state!=='playing')return;
  if(e.code==='Space'&&e.repeat)return;keys.add(e.code);
  if(e.code==='KeyR'&&!e.repeat)reset();if(e.code==='KeyM'&&!e.repeat)toggleMap(true);if(e.code==='KeyE'&&!e.repeat)interact();
});
window.addEventListener('keyup',e=>keys.delete(e.code));window.addEventListener('blur',()=>{cancelInput();if(state==='playing')setPause(true);});document.addEventListener('visibilitychange',()=>{if(document.hidden){cancelInput();if(state==='playing')setPause(true);}});
canvas.addEventListener('click',()=>canvas.focus());window.addEventListener('resize',()=>{if(!renderer)return;camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();resize();});canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();error(new Error('顯示卡的 3D 連線已中斷，請重新載入世界。'));});
function resize(){if(!composer||!fxaa||!ink)return;const ratio=Math.min(devicePixelRatio,quality==='high'?1.1:quality==='medium'?.85:.65);renderer.setPixelRatio(ratio);renderer.setSize(innerWidth,innerHeight,false);composer.setPixelRatio(ratio);composer.setSize(innerWidth,innerHeight);fxaa.uniforms.resolution.value.set(1/(innerWidth*ratio),1/(innerHeight*ratio));ink.uniforms.resolution.value.set(innerWidth*ratio,innerHeight*ratio);}
function setQuality(){if(!renderer)return;bloom.enabled=quality!=='low';renderer.shadowMap.enabled=quality!=='low';encounter?.setQuality(quality);resize();}
async function init(){
  renderer=new THREE.WebGLRenderer({canvas,antialias:false,powerPreference:'high-performance'});renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.05;renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.info.autoReset=false;
  scene=new THREE.Scene();scene.background=new THREE.Color(0x9aa99b);scene.fog=new THREE.FogExp2(0x61766a,.011);camera=new THREE.PerspectiveCamera(53,innerWidth/innerHeight,.08,260);
  const pmrem=new THREE.PMREMGenerator(renderer),room=new RoomEnvironment();scene.environment=pmrem.fromScene(room,.04).texture;scene.environmentIntensity=.33;room.dispose();pmrem.dispose();
  sky=new THREE.HemisphereLight(0xc1d1bf,0x5b4932,1.8);scene.add(sky);sun=new THREE.DirectionalLight(0xffdfac,3.0);sun.position.set(-22,35,-27);sun.target.position.set(0,0,-20);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);Object.assign(sun.shadow.camera,{left:-27,right:27,top:34,bottom:-34,near:1,far:105});sun.shadow.normalBias=.018;sun.shadow.bias=-.00004;scene.add(sun,sun.target);const rim=new THREE.DirectionalLight(0x8ac8ce,1.15);rim.position.set(0,14,20);scene.add(rim);
  const manager=new THREE.LoadingManager();manager.onProgress=(url,loaded,total)=>{$('load-bar').style.width=`${Math.min(95,20+loaded/total*70)}%`;$('load-text').textContent=`準備材質與角色 ${loaded} / ${total}`;};manager.onError=url=>console.error('Asset failed:',url);
  world=buildWorld(scene,manager);depth=createDepthWorld(scene,world);combat=createCombat(world,event=>{encounter?.event(event);if(event.type==='victory'&&trialOrigin)notify('試煉完成。可在設定返回原探索位置，或再次重溫黑羽遭遇。');if(event.type==='victory'&&!trialOrigin&&campaign.victory()){syncProgress();save();notify('黑羽已淨化。深層水閘開啟，新區域與路線已解鎖。');}});encounter=createEncounterView(scene,combat);
  explorer=await loadExplorer(manager);keeper=await loadExplorer(manager,{variant:'diver'});keeper.root.position.set(KEEPER.x,KEEPER.y,KEEPER.z);keeper.root.visible=false;scene.add(explorer.root,keeper.root);player.position.copy(world.spawn);syncProgress();
  if(saved?.position&&campaign.stage!=='ambush'){const p=saved.position;if([p.x,p.y,p.z].every(Number.isFinite)&&p.x>world.bounds.minX&&p.x<world.bounds.maxX&&p.z>world.bounds.minZ&&p.z<world.bounds.maxZ){const floor=supportHeight(world.surfaces,p.x,p.z,p.y+.4);if(Number.isFinite(floor)&&Math.abs(p.y-floor)<.5&&!blocked(world.obstacles,p.x,p.z,floor)){player.position.set(p.x,floor,p.z);yaw=targetYaw=Number.isFinite(saved.yaw)?saved.yaw:Math.PI;}}}else if(campaign.stage==='ambush')player.position.set(0,-3.6,-153);
  explorer.root.position.copy(player.position);explorer.root.rotation.y=yaw;checkpoint();map=createRouteMap($('minimap'),$('large-map'));map.update(0,player.position,yaw,campaign,world,depth,true);if(saved)$('enter').innerHTML='繼續探索 <span class="button-key">ENTER</span>';
  const target=new THREE.WebGLRenderTarget(innerWidth,innerHeight,{type:THREE.HalfFloatType,depthBuffer:true});target.depthTexture=new THREE.DepthTexture(innerWidth,innerHeight,THREE.UnsignedIntType);composer=new EffectComposer(renderer,target);composer.addPass(new RenderPass(scene,camera));ink=new IllustrationPass(camera);composer.addPass(ink);bloom=new UnrealBloomPass(new THREE.Vector2(innerWidth,innerHeight),.24,.44,1.2);composer.addPass(bloom);composer.addPass(new OutputPass());fxaa=new ShaderPass(FXAAShader);composer.addPass(fxaa);setQuality();cameraPivot.copy(player.position);camera.position.copy(player.position).add(new THREE.Vector3(-.9,2.8,4.6));camera.lookAt(player.position.clone().add(new THREE.Vector3(0,1.5,-2)));composer.render();$('load-bar').style.width='100%';state='intro';$('loading').classList.add('hidden');$('intro').classList.remove('hidden');last=performance.now();requestAnimationFrame(frame);
}
function updateInteraction(){
  near=null;for(let i=0;i<world.beacons.length;i++){const b=world.beacons[i];if(!b.found&&Math.hypot(b.x-player.position.x,b.z-player.position.z)<1.8&&Math.abs(b.y-player.position.y)<1.1){near={type:'beacon',beacon:b,index:i};break;}}
  if(campaign.stage!=='signals'&&player.grounded&&Math.hypot(player.position.x-KEEPER.x,player.position.z-KEEPER.z)<2.8&&Math.abs(player.position.y-KEEPER.y)<1)near={type:'keeper'};
  if(campaign.stage==='depth'&&player.grounded&&Math.hypot(player.position.x-ARCHIVE.x,player.position.z-ARCHIVE.z)<2&&Math.abs(player.position.y-ARCHIVE.y)<1)near={type:'archive'};
  $('interaction').classList.toggle('hidden',!near);if(near)$('interaction-text').textContent=near.type==='beacon'?'點亮'+near.beacon.name:near.type==='keeper'?'與守望者沉鐘對話':'連線棄水檔案站';
}
function frame(now){
  const rawDt=(now-last)/1000,dt=Math.min(rawDt,.15);last=now;renderer.info.reset();const frozen=['paused','map','dialogue','defeated'].includes(state);if(!frozen)elapsed+=dt;
  try{
    let speed=0;
    if(state==='playing'){
      if(keys.has('ArrowLeft'))targetYaw+=dt*1.5;if(keys.has('ArrowRight'))targetYaw-=dt*1.5;yaw=THREE.MathUtils.lerp(yaw,targetYaw,1-Math.exp(-dt*13));forward.set(Math.sin(yaw),0,Math.cos(yaw));right.set(-forward.z,0,forward.x);
      const f=(has('KeyW')||has('ArrowUp')?1:0)-(has('KeyS')||has('ArrowDown')?1:0)+touch.move.y,r=(has('KeyD')?1:0)-(has('KeyA')?1:0)+touch.move.x,fast=has('ShiftLeft')||has('ShiftRight')||touch.fast,length=Math.max(1,Math.hypot(f,r)),pace=(fast?4.1:2.45)*combat.movementScale;
      const move={x:(forward.x*f+right.x*r)/length,z:(forward.z*f+right.z*r)/length};
      if(campaign.armed){combat.guard(has('KeyH'),player.position,yaw);if(has('KeyU'))combat.action('melee',player.position,yaw);if(has('KeyI'))combat.action('bolt',player.position,yaw);if(has('KeyO'))combat.action('heavy',player.position,yaw);if(has('KeyQ'))combat.action('dodge',player.position,yaw,move);}
      if(keys.has('Space')&&player.grounded&&jumpCharge<0)jumpCharge=.14;let jumpNow=false;if(jumpCharge>=0){jumpCharge-=dt;if(jumpCharge<=0){jumpNow=player.grounded;jumpCharge=-1;}}const charge=jumpCharge>=0?1-jumpCharge/.14:0,dash=combat.dashVelocity();
      const n=Math.max(1,Math.ceil(dt*60));for(let i=0;i<n;i++)speed=stepPlayer(player,dt/n,{dx:move.x*pace+dash.x,dz:move.z*pace+dash.z,jump:i===0&&jumpNow},world);keys.delete('Space');
      combat.update(dt,player.position,yaw);combat.resolveContacts(player.position);if(combat.defeated){state='defeated';cancelInput();$('defeat').classList.remove('hidden');$('retry').focus();}
      const floor=supportHeight(world.surfaces,player.position.x,player.position.z,player.position.y+.12);explorer.root.position.copy(player.position);explorer.root.rotation.y=yaw;explorer.root.rotation.x=0;explorer.update(dt,elapsed,speed,player.grounded,fast,{charge,velocityY:player.velocityY,groundDistance:Number.isFinite(floor)?player.position.y-floor:10,combat:combat.playerMotion});audio.step(elapsed,speed,player.grounded);updateInteraction();checkpoint();autosave+=dt;if(autosave>2&&player.grounded)save();
      const z=player.position.z;$('place-name').textContent=z<-189?'棄水檔案站':z<-176?'深層引水道':z<-156?'黑羽水閘':z<-149?'守望者驛站':z<-107?'舊水道迴廊':z<-94?'下沉階道':player.position.y>1.6?'上層廊橋':z<-64?'深層庭院':z<-27?'霧底集市':z<-8?'拾光街道':'下層入口';$('place-detail').textContent=`深度 −${Math.round(218-player.position.y)} m ／ ${z<-94?'舊城引水系統':'霧底集市'}`;
      const degrees=(Math.round((Math.PI-yaw)*180/Math.PI)+360)%360;$('bearing').textContent=degrees<23||degrees>337?'N':degrees<68?'NE':degrees<113?'E':degrees<158?'SE':degrees<203?'S':degrees<248?'SW':degrees<293?'W':'NW';
    }else if(state==='intro')explorer.update(dt,elapsed,0,true,false);
    if(!frozen){
      depth.update(dt,elapsed);encounter.update(dt,elapsed,player.position,campaign.stage==='ambush'||!!trialOrigin,camera);
      const nearKeeper=campaign.stage!=='signals'&&player.position.distanceTo(keeper.root.position)<38;keeper.root.visible=nearKeeper;npcTick+=dt;if(nearKeeper&&npcTick>.08){keeper.root.rotation.y=Math.atan2(player.position.x-KEEPER.x,player.position.z-KEEPER.z);keeper.update(npcTick,elapsed,0,true,false);npcTick=0;}else if(!nearKeeper)npcTick=0;
      const below=THREE.MathUtils.smoothstep(-player.position.y,0,7.2);sky.intensity=1.8-below*1.12;sun.intensity=3-below*2.1;scene.environmentIntensity=.33-below*.15;scene.fog.color.set(0x61766a).lerp(new THREE.Color(0x2c3942),below);scene.background.set(0x9aa99b).lerp(new THREE.Color(0x293640),below);if(player.position.z<-90){sun.position.set(player.position.x-22,player.position.y+35,player.position.z-27);sun.target.position.set(player.position.x,player.position.y,player.position.z-12);}scene.fog.density=.011+below*.012;
      const behind=state==='intro'?4.9:4.25,lookAhead=state==='intro'?3:.6;cameraPivot.lerp(player.position,1-Math.exp(-dt*12));cameraPos.set(cameraPivot.x-Math.sin(yaw)*behind*Math.cos(pitch),cameraPivot.y+1.38+Math.sin(pitch)*behind,cameraPivot.z-Math.cos(yaw)*behind*Math.cos(pitch));if(state==='intro'){cameraPos.x-=.9;cameraPos.y+=.12;}
      for(let t=.25;t<=1;t+=.075){const x=THREE.MathUtils.lerp(player.position.x,cameraPos.x,t),z=THREE.MathUtils.lerp(player.position.z,cameraPos.z,t),y=THREE.MathUtils.lerp(player.position.y+1.4,cameraPos.y,t);if(world.obstacles.some(b=>x>b.minX-.2&&x<b.maxX+.2&&z>b.minZ-.2&&z<b.maxZ+.2&&y>b.minY&&y<b.maxY)){cameraPos.lerpVectors(player.position.clone().add(new THREE.Vector3(0,1.4,0)),cameraPos,Math.max(.18,t-.08));break;}}
      camera.position.copy(cameraPos);lookTarget.set(cameraPivot.x+Math.sin(yaw)*lookAhead,cameraPivot.y+1.38,cameraPivot.z+Math.cos(yaw)*lookAhead);camera.lookAt(lookTarget);
      for(const b of world.beacons){b.gem.rotation.y=elapsed*.65;b.gem.position.y=1.9+Math.sin(elapsed*1.5)*.06;b.ring.scale.setScalar(1+Math.sin(elapsed*2)*.06);}for(const obj of world.animated)obj.rotation.y=Math.sin(elapsed*.04)*.012;
    }
    audio.update({combat:combat.engaged,depth:-player.position.y,paused:['paused','map','intro'].includes(state),dialogue:state==='dialogue',defeated:state==='defeated'});const musicStatus=audio.score?.error?'配樂暫時無法載入，開啟聲音可重試':audio.score?.ready?'原創配樂 · 岩層之下':audio.score?.loading?'正在載入配樂…':'點擊進入後播放 · 岩層之下';if($('music-status').textContent!==musicStatus)$('music-status').textContent=musicStatus;
    updateCombatFocus();touch.update(state,campaign.armed,near);map.update(frozen?0:dt,player.position,yaw,campaign,world,depth);$('health-fill').style.width=combat.health+'%';$('energy-fill').style.width=combat.energy+'%';$('health-value').textContent=Math.round(combat.health);$('energy-value').textContent=Math.round(combat.energy);$('enemy-count').textContent=(campaign.stage==='ambush'||trialOrigin)?(trialOrigin&&!combat.active?'試煉完成 · 設定可返回':'黑羽 '+combat.enemies.filter(e=>e.hp>0).length+' / 3'):'鎖芯已淨化';$('enemy-intent').textContent=touch.copy(combat.cue);const guard=combat.guardStatus;$('guard-status').classList.toggle('active',guard.active||guard.cooldown>0);$('guard-status').textContent=guard.active?'防護 '+guard.remaining.toFixed(1)+' 秒':guard.cooldown>0?'防護冷卻 '+guard.cooldown.toFixed(1)+' 秒':'防護就緒 · 準時防禦可強化反擊';document.body.classList.toggle('hurt',encounter.trauma>0);
    if(!['paused','map','defeated'].includes(state))composer.render();frames++;fpsTime+=rawDt;if(fpsTime>1){fps=Math.round(frames/fpsTime);frames=0;fpsTime=0;}
    if(Math.floor(elapsed*5)!==Number(canvas.dataset.tick)||canvas.dataset.uiState!==state){canvas.dataset.uiState=state;canvas.dataset.tick=String(Math.floor(elapsed*5));canvas.dataset.state=JSON.stringify({state,position:player.position.toArray().map(v=>+v.toFixed(3)),grounded:player.grounded,yaw:+yaw.toFixed(3),pitch:+pitch.toFixed(3),camera:camera.position.toArray().map(v=>+v.toFixed(3)),fps,drawCalls:renderer.info.render.calls,triangles:renderer.info.render.triangles,characterVertices:explorer.vertices,outfitVertices:explorer.outfitVertices,gloveTriangles:explorer.gloveTriangles,hands:explorer.handPose(),motion:explorer.motionState(),style:'illustrated',signals:campaign.found.filter(Boolean).length,stage:campaign.stage,dialoguePage:campaign.page,generated:depth.snapshot(),combat:combat.snapshot(),trial:!!trialOrigin,vfx:encounter.snapshot(),keeperVisible:keeper.root.visible,combatFocus:document.body.classList.contains('combat-focus'),input:touch.snapshot(),audio:audio.snapshot(),quality});}
  }catch(e){if(!frameError){frameError=true;error(e);}}
  if(!frameError)requestAnimationFrame(frame);
}
init().catch(error);
