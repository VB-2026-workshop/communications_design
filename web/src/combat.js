import {blocked} from './physics.js';

export const ENEMY_SPAWNS=[
  {x:-4,y:-3.6,z:-164,role:'claw',name:'裂爪',maxHp:96},
  {x:4,y:-3.6,z:-167,role:'lunge',name:'掠羽',maxHp:108},
  {x:0,y:-3.6,z:-172,role:'feather',name:'喚鴉',maxHp:80}
];
export const ENEMY_ATTACKS={
  claw:{windup:.56,active:.18,recovery:.72,range:2.6,damage:14},
  lunge:{windup:.78,active:.38,recovery:.9,range:1.12,damage:18},
  feather:{windup:.92,active:0,recovery:.92,range:14,damage:10}
};
export const PLAYER_DAMAGE={melee:24,bolt:36,counter:36,heavy:42};
export const PLAYER_ATTACKS={melee:{duration:.58,contact:.22,cooldown:.66},bolt:{duration:.46,contact:.16,cooldown:.85},heavy:{duration:.90,contact:.35,cooldown:1.15}};
export const PLAYER_GUARD={duration:1.1,cooldown:1.6,perfectWindow:.18,startCost:12,drain:24,damageScale:.28};
export function lineClear(world,a,b){
  const distance=Math.hypot(b.x-a.x,b.z-a.z),n=Math.max(1,Math.ceil(distance/.2));
  for(let i=1;i<n;i++){const t=i/n;if(blocked(world.obstacles,a.x+(b.x-a.x)*t,a.z+(b.z-a.z)*t,a.y))return false;}return true;
}
const inArena=p=>p.z< -156.25&&p.z> -176.5&&Math.abs(p.x)<9.4&&Math.abs(p.y+3.6)<1.4;
const attackPhase=e=>['windup','strike','lunge','comboWindup'].includes(e.phase);
const angleDelta=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));

export function createCombat(world,emit=()=>{}){
  let active=false,ready=false,engaged=false,health=100,energy=100,invulnerable=0,dodgeProtected=0;
  let meleeCd=0,boltCd=0,dodgeCd=0,sequence=0,attackPose=0,dash=0,dashX=0,dashZ=0,won=false;
  let hurtStun=0,recoil=0,recoilX=0,recoilZ=0,counterReady=0,dodgeRewarded=false,metrics;
  let playerAttack=null,dodgePose=0,hurtPose=0,impactHold=0,guardTime=0,guardCooldown=0,guardYaw=0,guardPerfect=false;
  const enemies=[],projectiles=[],enemyProjectiles=[];
  function clearMotion(){dash=attackPose=invulnerable=dodgeProtected=meleeCd=boltCd=dodgeCd=hurtStun=recoil=counterReady=dodgePose=hurtPose=impactHold=guardTime=guardCooldown=0;guardPerfect=false;playerAttack=null;projectiles.length=enemyProjectiles.length=0;}
  function endGuard(){if(guardTime>0){guardTime=0;guardCooldown=PLAYER_GUARD.cooldown;}}
  function reset(){
    enemies.splice(0,enemies.length,...ENEMY_SPAWNS.map((p,id)=>({...p,id,hp:p.maxHp,phase:'hunt',timer:0,duration:1,cooldown:.3+id*.45,flash:0,poise:0,facing:0,attack:'claw',chain:0,didHit:false,cycles:0})));
    health=energy=100;engaged=false;won=false;clearMotion();
    metrics={attacks:{claw:0,lunge:0,feather:0},enemyHits:0,evades:0,blocks:0,perfectBlocks:0,interrupts:0,playerHits:0,engagedSeconds:0};
  }
  reset();
  function moveEnemy(e,dx,dz,separate=true){
    const n=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.12));
    for(let i=0;i<n;i++)for(const axis of ['x','z']){
      const x=Math.max(-8.1,Math.min(8.1,e.x+(axis==='x'?dx/n:0))),z=Math.max(-174.8,Math.min(-157.15,e.z+(axis==='z'?dz/n:0)));
      if(blocked(world.obstacles,x,z,e.y))continue;
      if(separate&&enemies.some(other=>other!==e&&other.hp>0&&Math.hypot(other.x-x,other.z-z)<.73))continue;
      e.x=x;e.z=z;
    }
  }
  function setPhase(e,phase,duration){e.phase=phase;e.timer=e.duration=duration;}
  function hit(e,damage,p){
    if(e.hp<=0)return;e.hp=Math.max(0,e.hp-damage);e.flash=.18;e.poise+=damage;metrics.playerHits++;
    emit({type:'hit',x:e.x,y:e.y+1.1,z:e.z,damage,id:e.id});
    if(!e.hp){health=Math.min(100,health+8);emit({type:'dissolve',x:e.x,y:e.y+1,z:e.z,id:e.id});}
    else {
      // Committed rushes / claws resist continuous light attacks.
      const breakCast=e.attack==='feather'&&e.phase==='windup'&&damage>=30;
      if((breakCast||e.poise>=50)&&!['strike','lunge'].includes(e.phase)){
        e.poise=0;e.cooldown=.4;setPhase(e,'stagger',.35);metrics.interrupts++;emit({type:'interrupt',x:e.x,y:e.y+1.25,z:e.z,id:e.id});
      }
      if(!['lunge','strike'].includes(e.phase)){const d=Math.hypot(e.x-p.x,e.z-p.z)||1;moveEnemy(e,(e.x-p.x)/d*.12,(e.z-p.z)/d*.12,false);}
    }
    if(enemies.every(e=>e.hp<=0)&&!won){won=true;active=false;engaged=false;health=100;enemyProjectiles.length=0;emit({type:'victory'});}
  }
  function hurt(p,source,damage,kind){
    if(guardTime>0){
      const dx=source.x-p.x,dz=source.z-p.z,d=Math.hypot(dx,dz);
      if(d<.01||(dx*Math.sin(guardYaw)+dz*Math.cos(guardYaw))/d>Math.cos(1.2)){
        const perfect=guardTime>=PLAYER_GUARD.duration-PLAYER_GUARD.perfectWindow&&!guardPerfect;
        if(perfect){guardPerfect=true;counterReady=1.2;metrics.perfectBlocks++;}else health=Math.max(0,health-Math.ceil(damage*PLAYER_GUARD.damageScale));
        metrics.blocks++;emit({type:'block',perfect,x:p.x+Math.sin(guardYaw)*.6,y:p.y+1.2,z:p.z+Math.cos(guardYaw)*.6,yaw:guardYaw});return;
      }
    }
    if(invulnerable>0){
      if(dodgeProtected>0&&!dodgeRewarded){dodgeRewarded=true;metrics.evades++;energy=Math.min(100,energy+8);counterReady=1.2;emit({type:'evade',x:p.x,y:p.y+.12,z:p.z,kind});}
      return;
    }
    endGuard();health=Math.max(0,health-damage);metrics.enemyHits++;invulnerable=.62;hurtStun=.24;recoil=.18;hurtPose=.44;dash=attackPose=dodgePose=impactHold=0;playerAttack=null;
    const distance=Math.hypot(p.x-source.x,p.z-source.z)||1;recoilX=(p.x-source.x)/distance*4;recoilZ=(p.z-source.z)/distance*4;
    emit({type:'hurt',health,damage,x:p.x,y:p.y+1,z:p.z,kind});
  }
  function begin(e,kind,p,chain=0){
    e.attack=kind;e.chain=chain;e.didHit=false;e.facing=Math.atan2(p.x-e.x,p.z-e.z);e.telegraphLength=Math.min(6.1,Math.hypot(p.x-e.x,p.z-e.z)+.5);
    setPhase(e,chain?'comboWindup':'windup',chain?.42:ENEMY_ATTACKS[kind].windup);
    emit({type:'telegraph',x:e.x,y:e.y+.06,z:e.z,id:e.id,kind,yaw:e.facing,followup:!!chain});
  }
  function launch(e,p){
    const a=ENEMY_ATTACKS[e.attack];e.didHit=false;metrics.attacks[e.attack]++;
    if(e.attack==='feather'){
      for(const spread of [-.17,0,.17]){
        if(enemyProjectiles.length>=12)enemyProjectiles.shift();const yaw=e.facing+spread;
        enemyProjectiles.push({x:e.x+Math.sin(yaw)*.4,y:e.y+1.05,z:e.z+Math.cos(yaw)*.4,groundY:e.y,dx:Math.sin(yaw),dz:Math.cos(yaw),life:2.1,owner:e.id});
      }
      emit({type:'enemyCast',x:e.x,y:e.y+1.25,z:e.z,yaw:e.facing,id:e.id});setPhase(e,'recover',a.recovery);
    }else{
      setPhase(e,e.attack==='lunge'?'lunge':'strike',a.active);
      e.rushSpeed=Math.min(13,Math.max(6,Math.hypot(p.x-e.x,p.z-e.z)/a.active));
      emit({type:'enemyStrike',x:e.x,y:e.y+.2,z:e.z,yaw:e.facing,id:e.id,kind:e.attack,sequence:e.chain});
    }
  }
  function enemyStep(dt,p){
    engaged=inArena(p);
    if(!engaged){
      enemyProjectiles.length=0;
      for(const e of enemies){if(e.hp<=0)continue;e.phase='hunt';const home=ENEMY_SPAWNS[e.id],d=Math.hypot(home.x-e.x,home.z-e.z);if(d>.1)moveEnemy(e,(home.x-e.x)/d*2*dt,(home.z-e.z)/d*2*dt);e.facing=Math.atan2(p.x-e.x,p.z-e.z);}
      return;
    }
    metrics.engagedSeconds+=dt;
    for(const e of enemies){
      if(e.hp<=0)continue;e.cooldown-=dt;e.poise=Math.max(0,e.poise-dt*8);
      let dx=p.x-e.x,dz=p.z-e.z,d=Math.hypot(dx,dz),targetYaw=Math.atan2(dx,dz);
      if(e.phase==='windup'||e.phase==='comboWindup'){
        // Aim only in the early anticipation; the last 0.3 s stays committed.
        if(e.timer>.3)e.facing+=angleDelta(e.facing,targetYaw)*Math.min(1,dt*5);
        e.timer-=dt;if(e.timer<=0)launch(e,p);
      }else if(e.phase==='lunge'||e.phase==='strike'){
        const lunge=e.phase==='lunge';
        if(lunge||d>1.45)moveEnemy(e,Math.sin(e.facing)*(lunge?e.rushSpeed:2.5)*dt,Math.cos(e.facing)*(lunge?e.rushSpeed:2.5)*dt,!lunge);
        dx=p.x-e.x;dz=p.z-e.z;d=Math.hypot(dx,dz);
        const frontal=d<.65||(dx*Math.sin(e.facing)+dz*Math.cos(e.facing))/Math.max(.01,d)>Math.cos(1.18);
        if(!e.didHit&&d<ENEMY_ATTACKS[e.attack].range&&frontal&&Math.abs(p.y-e.y)<1.15&&lineClear(world,e,p)){e.didHit=true;hurt(p,e,ENEMY_ATTACKS[e.attack].damage,e.attack);}
        e.timer-=dt;
        if(e.timer<=0){if(e.attack==='claw'&&e.role==='claw'&&e.chain===0)begin(e,'claw',p,1);else setPhase(e,'recover',ENEMY_ATTACKS[e.attack].recovery);}
      }else if(e.phase==='recover'||e.phase==='stagger'){
        e.timer-=dt;if(e.timer<=0){e.phase='hunt';e.cooldown=e.role==='feather'?1.45:.7+e.id*.16;e.cycles++;e.poise=0;}
      }else{
        e.facing+=angleDelta(e.facing,targetYaw)*Math.min(1,dt*8);
        const slots=enemies.filter(other=>other!==e&&other.hp>0&&attackPhase(other)).length;
        if(e.cooldown<=0&&slots<2&&lineClear(world,e,p)){
          if(d<2.45){begin(e,'claw',p);continue;}
          if(e.role==='lunge'&&d<7.4){begin(e,'lunge',p);continue;}
          if(e.role==='feather'&&d<14.5&&d>3.1){begin(e,'feather',p);continue;}
        }
        let mx=0,mz=0;const desired=e.role==='feather'?6.8:1.85,pace=d>5?3.15:2.3;
        if(d>desired+.2){mx=dx/Math.max(d,.01)*pace;mz=dz/Math.max(d,.01)*pace;}
        else if(e.role==='feather'&&d<5){mx=-dx/Math.max(d,.01)*1.4;mz=-dz/Math.max(d,.01)*1.4;}
        // Different side steps keep the pack from forming a single stationary stack.
        if(d<6&&e.cooldown>0){const orbit=(e.id%2?1:-1)*.8;mx+=-dz/Math.max(d,.01)*orbit;mz+=dx/Math.max(d,.01)*orbit;}
        moveEnemy(e,mx*dt,mz*dt);
      }
      if(health<=0)break;
    }
  }
  function updateAttack(dt,p,yaw){
    const a=playerAttack;if(!a)return;
    if(Number.isFinite(yaw)&&!a.resolved)a.yaw=yaw;
    if(impactHold>0){const held=Math.min(dt,impactHold);impactHold-=held;dt-=held;if(dt<=0)return;}
    a.elapsed+=dt;attackPose=Math.max(0,a.duration-a.elapsed);
    if(!a.resolved&&a.elapsed>=PLAYER_ATTACKS[a.variant??a.kind].contact){
      a.resolved=true;const fx=Math.sin(a.yaw),fz=Math.cos(a.yaw);
      if(a.kind==='melee'){
        emit({type:'slash',x:p.x,y:p.y+1.13,z:p.z,yaw:a.yaw,sequence:a.sequence,heavy:a.variant==='heavy'});let connected=false;
        for(const e of enemies){const dx=e.x-p.x,dz=e.z-p.z,d=Math.hypot(dx,dz);if(e.hp>0&&Math.abs(e.y-p.y)<1.4&&d<(a.variant==='heavy'?3:2.75)&&(d<.7||(dx*fx+dz*fz)/d>Math.cos(1.1))&&lineClear(world,p,e)){hit(e,a.damage,p);connected=true;}}
        if(connected)impactHold=.055;
      }else{
        const x=p.x+fx*.55-Math.cos(a.yaw)*.18,z=p.z+fz*.55+Math.sin(a.yaw)*.18;
        projectiles.push({x,y:p.y+1.28,z,groundY:p.y,dx:fx,dz:fz,life:.78});emit({type:'cast',x,y:p.y+1.28,z});
      }
    }
    if(a.elapsed>=a.duration){playerAttack=null;attackPose=0;}
  }
  function step(dt,p,yaw){
    guardCooldown=Math.max(0,guardCooldown-dt);if(guardTime>0){guardTime=Math.max(.000001,guardTime-dt);energy=Math.max(0,energy-dt*PLAYER_GUARD.drain);if(guardTime<=.000001||energy<=0)endGuard();}
    invulnerable=Math.max(0,invulnerable-dt);dodgeProtected=Math.max(0,dodgeProtected-dt);meleeCd-=dt;boltCd-=dt;dodgeCd-=dt;
    dash=Math.max(0,dash-dt);dodgePose=Math.max(0,dodgePose-dt);hurtPose=Math.max(0,hurtPose-dt);hurtStun=Math.max(0,hurtStun-dt);recoil=Math.max(0,recoil-dt);counterReady=Math.max(0,counterReady-dt);if(guardTime<=0)energy=Math.min(100,energy+dt*14);
    for(const e of enemies)e.flash=Math.max(0,e.flash-dt);
    if(health<=0)return;
    updateAttack(dt,p,yaw);
    for(let i=projectiles.length-1;i>=0;i--){
      const b=projectiles[i];b.life-=dt;const n=Math.max(1,Math.ceil(18*dt/.15));
      for(let s=0;s<n&&b.life>0;s++){
        b.x+=b.dx*18*dt/n;b.z+=b.dz*18*dt/n;
        if(blocked(world.obstacles,b.x,b.z,b.groundY)){b.life=0;emit({type:'spark',x:b.x,y:b.y,z:b.z});break;}
        const enemy=enemies.find(e=>e.hp>0&&Math.hypot(e.x-b.x,e.z-b.z)<.78&&Math.abs(e.y-b.groundY)<1);
        if(enemy){hit(enemy,PLAYER_DAMAGE.bolt,p);b.life=0;}
      }if(b.life<=0)projectiles.splice(i,1);
    }
    if(!active)return;
    enemyStep(dt,p);
    for(let i=enemyProjectiles.length-1;i>=0;i--){
      const b=enemyProjectiles[i];b.life-=dt;const n=Math.max(1,Math.ceil(6.8*dt/.12));
      for(let s=0;s<n&&b.life>0;s++){
        b.x+=b.dx*6.8*dt/n;b.z+=b.dz*6.8*dt/n;
        if(blocked(world.obstacles,b.x,b.z,b.groundY)){b.life=0;emit({type:'enemySpark',x:b.x,y:b.y,z:b.z});break;}
        if(Math.hypot(b.x-p.x,b.z-p.z)<.51&&b.y>p.y+.13&&b.y<p.y+1.75){hurt(p,b,10,'feather');b.life=0;}
      }if(b.life<=0)enemyProjectiles.splice(i,1);
    }
  }
  return {
    enemies,projectiles,enemyProjectiles,
    get active(){return active;},get health(){return health;},get energy(){return energy;},get pose(){return attackPose;},get dash(){return dash;},get flinch(){return hurtStun/.24;},get defeated(){return health<=0;},
    get guarding(){return guardTime>0?{remaining:guardTime,yaw:guardYaw}:null;},
    get engaged(){return active&&engaged;},
    get guardStatus(){return {active:guardTime>0,remaining:+guardTime.toFixed(2),cooldown:+guardCooldown.toFixed(2)};},
    get movementScale(){return guardTime>0?.45:hurtStun>0?.35:playerAttack&&!playerAttack.resolved?.62:playerAttack?.85:1;},
    get playerMotion(){return {guard:guardTime>0?{progress:1-guardTime/PLAYER_GUARD.duration}:null,attack:playerAttack?{kind:playerAttack.kind,heavy:playerAttack.variant==='heavy',progress:Math.min(1,playerAttack.elapsed/playerAttack.duration),sequence:playerAttack.sequence,impactHold:impactHold>0}:null,dodge:dodgePose>0?{progress:1-dodgePose/.5,x:dashX,z:dashZ}:null,hurt:hurtPose>0?{progress:1-hurtPose/.44,x:recoilX/4,z:recoilZ/4}:null};},
    get cue(){
      if(!active)return counterReady>0?'擦身閃避 · 燈刃反擊強化':'燈芯已安定';
      if(guardTime>0)return '防護中 · 留意光能與側後方';if(hurtStun>0)return '受到攻擊 · 移動拉開距離';if(counterReady>0)return '反擊強化 · 立即用 U 反擊';
      const e=enemies.filter(e=>e.hp>0&&['windup','comboWindup'].includes(e.phase)).sort((a,b)=>a.timer-b.timer)[0];
      if(e)return e.attack==='lunge'?'掠羽蓄力突進 · Q 側閃':e.attack==='feather'?'喚鴉投射黑羽 · 橫移或打斷':e.chain?'裂爪還有第二擊 · 避開正面':e.name+'揮擊 · Q 閃避';
      return engaged?'抓住出招後的空檔反擊':'踏入水閘，黑羽即將迎戰';
    },
    start(){reset();ready=true;active=true;},stop(){active=false;engaged=false;clearMotion();},retry(){reset();ready=true;active=true;},
    pacify(){active=engaged=false;ready=true;won=true;clearMotion();enemies.forEach(e=>{e.hp=0;e.phase='hunt';});},
    guard(held,p,yaw){
      if(!held){endGuard();return false;}guardYaw=yaw;
      if(guardTime>0)return true;
      if(!ready||!active||!inArena(p)||health<=0||hurtStun>0||playerAttack||dodgePose>0||guardCooldown>0||energy<PLAYER_GUARD.startCost)return false;
      energy-=PLAYER_GUARD.startCost;guardTime=PLAYER_GUARD.duration;guardPerfect=false;return true;
    },
    action(kind,p,yaw,move={x:0,z:0}){
      if(!ready||health<=0||(hurtStun>.12&&kind!=='dodge'))return false;
      if(active&&!inArena(p)&&kind!=='dodge')return false;
      if(guardTime>0&&kind!=='dodge')return false;
      const fx=Math.sin(yaw),fz=Math.cos(yaw);
      if((kind==='melee'||kind==='heavy')&&meleeCd<=0&&!playerAttack&&dodgePose<.18&&(kind!=='heavy'||energy>=24)){
        const variant=kind,spec=PLAYER_ATTACKS[variant];if(kind==='heavy')energy-=24;
        meleeCd=spec.cooldown;attackPose=spec.duration;dodgePose=hurtPose=0;sequence++;const damage=counterReady>0?PLAYER_DAMAGE[variant]*1.5:PLAYER_DAMAGE[variant];counterReady=0;
        playerAttack={kind:'melee',variant,duration:attackPose,elapsed:0,yaw,sequence,damage,resolved:false};return true;
      }
      if(kind==='bolt'&&boltCd<=0&&energy>=20&&!playerAttack&&dodgePose<.18){
        energy-=20;boltCd=PLAYER_ATTACKS.bolt.cooldown;attackPose=PLAYER_ATTACKS.bolt.duration;dodgePose=hurtPose=0;
        playerAttack={kind,duration:attackPose,elapsed:0,yaw,sequence:0,resolved:false};return true;
      }
      if(kind==='dodge'&&dodgeCd<=0&&energy>=18){
        endGuard();
        energy-=18;dodgeCd=.95;dash=.27;dodgePose=.5;invulnerable=dodgeProtected=.4;dodgeRewarded=false;recoil=hurtStun=hurtPose=attackPose=impactHold=0;playerAttack=null;
        const n=Math.hypot(move.x,move.z);dashX=n?move.x/n:fx;dashZ=n?move.z/n:fz;emit({type:'dodge',x:p.x,y:p.y+.4,z:p.z});return true;
      }return false;
    },
    dashVelocity(){return {x:(dash>0?dashX*7:0)+(recoil>0?recoilX*recoil/.18:0),z:(dash>0?dashZ*7:0)+(recoil>0?recoilZ*recoil/.18:0)};},
    cancelPlayerMotion(){endGuard();playerAttack=null;attackPose=dodgePose=hurtPose=impactHold=dash=recoil=hurtStun=0;projectiles.length=0;},
    resolveContacts(p){
      if(!active||!inArena(p))return;
      for(const e of enemies){
        if(e.hp<=0||Math.abs(e.y-p.y)>1.5)continue;const dx=p.x-e.x,dz=p.z-e.z,d=Math.hypot(dx,dz);if(d>=.68)continue;
        const x=Math.max(-8.6,Math.min(8.6,p.x+(d>.001?dx/d:1)*(.68-d))),z=Math.max(-175.9,Math.min(-156.3,p.z+(d>.001?dz/d:0)*(.68-d)));
        if(!blocked(world.obstacles,x,z,p.y)){p.x=x;p.z=z;}
      }
    },
    update(dt,p,yaw){const n=Math.max(1,Math.ceil(dt/.025));for(let i=0;i<n;i++)step(dt/n,p,yaw);},
    snapshot(){return {active,engaged,health,energy:Math.round(energy),remaining:enemies.filter(e=>e.hp>0).length,projectiles:projectiles.length,enemyProjectiles:enemyProjectiles.length,counterReady:counterReady>0,guard:{active:guardTime>0,remaining:+guardTime.toFixed(2),cooldown:+guardCooldown.toFixed(2)},cue:this.cue,playerMotion:this.playerMotion,metrics:JSON.parse(JSON.stringify(metrics)),enemies:enemies.map(e=>({id:e.id,name:e.name,role:e.role,hp:e.hp,maxHp:e.maxHp,x:+e.x.toFixed(2),z:+e.z.toFixed(2),phase:e.phase,attack:e.attack,timer:+e.timer.toFixed(2),facing:+e.facing.toFixed(2)}))};}
  };
}
