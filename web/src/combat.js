import {blocked} from './physics.js';
export const ENEMY_SPAWNS=[{x:-4,y:-3.6,z:-164},{x:4,y:-3.6,z:-167},{x:0,y:-3.6,z:-172}];
export function lineClear(world,a,b){const distance=Math.hypot(b.x-a.x,b.z-a.z),n=Math.max(1,Math.ceil(distance/.2));for(let i=1;i<n;i++){const t=i/n;if(blocked(world.obstacles,a.x+(b.x-a.x)*t,a.z+(b.z-a.z)*t,a.y))return false;}return true;}
export function createCombat(world,emit=()=>{}){
  let active=false,ready=false,health=100,energy=100,invulnerable=0,meleeCd=0,boltCd=0,dodgeCd=0,sequence=0,attackPose=0,dash=0,dashX=0,dashZ=0,won=false;
  const enemies=[],projectiles=[];
  function reset(){enemies.splice(0,enemies.length,...ENEMY_SPAWNS.map((p,id)=>({...p,id,hp:48,phase:'hunt',timer:0,cooldown:id*.45+.7,flash:0})));projectiles.length=0;health=energy=100;invulnerable=meleeCd=boltCd=dodgeCd=dash=attackPose=0;won=false;}
  reset();
  function hit(e,damage){if(e.hp<=0)return;e.hp=Math.max(0,e.hp-damage);e.flash=.22;emit({type:'hit',x:e.x,y:e.y+1.1,z:e.z,damage});if(!e.hp){health=Math.min(100,health+10);emit({type:'dissolve',x:e.x,y:e.y+1,z:e.z,id:e.id});}if(enemies.every(e=>e.hp<=0)&&!won){won=true;active=false;health=100;emit({type:'victory'});}}
  return {
    enemies,projectiles,get active(){return active;},get health(){return health;},get energy(){return energy;},get pose(){return attackPose;},get dash(){return dash;},get defeated(){return health<=0;},
    start(){reset();ready=true;active=true;},stop(){active=false;},retry(){reset();ready=true;active=true;},pacify(){active=false;ready=true;won=true;dash=attackPose=invulnerable=meleeCd=boltCd=dodgeCd=0;enemies.forEach(e=>e.hp=0);projectiles.length=0;},
    action(kind,p,yaw,move={x:0,z:0}){
      if(!ready||health<=0)return false;
      const fx=Math.sin(yaw),fz=Math.cos(yaw);
      if(kind==='melee'&&meleeCd<=0){meleeCd=.38;attackPose=.34;sequence++;emit({type:'slash',x:p.x,y:p.y+1,z:p.z,yaw,sequence});for(const e of enemies){const dx=e.x-p.x,dz=e.z-p.z,d=Math.hypot(dx,dz);if(e.hp>0&&Math.abs(e.y-p.y)<1.4&&d<3.4&&(d<1||(dx*fx+dz*fz)/d>Math.cos(1.15))&&lineClear(world,p,e))hit(e,20);}return true;}
      if(kind==='bolt'&&boltCd<=0&&energy>=20){energy-=20;boltCd=.85;attackPose=.3;projectiles.push({x:p.x+fx*.5,y:p.y+1,z:p.z+fz*.5,groundY:p.y,dx:fx,dz:fz,life:.78});emit({type:'cast',x:p.x+fx*.5,y:p.y+1,z:p.z+fz*.5});return true;}
      if(kind==='dodge'&&dodgeCd<=0&&energy>=18){energy-=18;dodgeCd=1.1;dash=.27;invulnerable=.4;const n=Math.hypot(move.x,move.z);dashX=n?move.x/n:fx;dashZ=n?move.z/n:fz;emit({type:'dodge',x:p.x,y:p.y+.4,z:p.z});return true;}return false;
    },
    dashVelocity(){return dash>0?{x:dashX*7,z:dashZ*7}:{x:0,z:0};},
    update(dt,p){
      invulnerable=Math.max(0,invulnerable-dt);meleeCd-=dt;boltCd-=dt;dodgeCd-=dt;dash=Math.max(0,dash-dt);attackPose=Math.max(0,attackPose-dt);energy=Math.min(100,energy+dt*14);
      if(health<=0)return;
      for(let i=projectiles.length-1;i>=0;i--){const b=projectiles[i];b.life-=dt;const steps=Math.max(1,Math.ceil(18*dt/.2));for(let s=0;s<steps&&b.life>0;s++){b.x+=b.dx*18*dt/steps;b.z+=b.dz*18*dt/steps;if(blocked(world.obstacles,b.x,b.z,b.groundY)){b.life=0;emit({type:'spark',x:b.x,y:b.y,z:b.z});break;}const enemy=enemies.find(e=>e.hp>0&&Math.hypot(e.x-b.x,e.z-b.z)<.85&&Math.abs(e.y-b.groundY)<1);if(enemy){hit(enemy,30);b.life=0;}}if(b.life<=0)projectiles.splice(i,1);}
      if(!active)return;
      for(const e of enemies){
        e.flash=Math.max(0,e.flash-dt);if(e.hp<=0)continue;e.cooldown-=dt;const dx=p.x-e.x,dz=p.z-e.z,d=Math.hypot(dx,dz);
        if(e.phase==='windup'){e.timer-=dt;if(e.timer<=0){e.phase='recover';e.timer=.65;emit({type:'enemyStrike',x:e.x,y:e.y+.2,z:e.z});if(d<2.55&&Math.abs(p.y-e.y)<1.2&&invulnerable<=0&&lineClear(world,e,p)){health=Math.max(0,health-14);invulnerable=.75;emit({type:'hurt',health});}}}
        else if(e.phase==='recover'){e.timer-=dt;if(e.timer<=0)e.phase='hunt';}
        else if(p.z< -157&&d<14&&Math.abs(p.y-e.y)<1.5){
          if(d<2.1&&e.cooldown<=0){e.phase='windup';e.timer=.8;e.cooldown=2.4;emit({type:'telegraph',x:e.x,y:e.y+.07,z:e.z});}
          else if(d>1.7){const step=(1.4+e.id*.1)*dt,nx=e.x+dx/d*step,nz=e.z+dz/d*step;if(!blocked(world.obstacles,nx,e.z,e.y))e.x=nx;if(!blocked(world.obstacles,e.x,nz,e.y))e.z=nz;}
        }
      }
    },
    snapshot(){return {active,health,energy:Math.round(energy),remaining:enemies.filter(e=>e.hp>0).length,projectiles:projectiles.length,enemies:enemies.map(e=>({id:e.id,hp:e.hp,x:+e.x.toFixed(2),z:+e.z.toFixed(2),phase:e.phase}))};}
  };
}
