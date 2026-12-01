import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {createCombat,ENEMY_ATTACKS} from '../web/src/combat.js';
const checks=[],hero=()=>({x:0,y:-3.6,z:-160});
function fixture(role='all',obstacles=[]){const events=[],world={obstacles},battle=createCombat(world,e=>events.push({...e}));battle.start();if(role!=='all')battle.enemies.forEach(e=>{if(e.role!==role)e.hp=0;});return {battle,events,world};}
function advance(battle,p,time,dt=1/120){for(let t=0;t<time-1e-8;t+=dt)battle.update(Math.min(dt,time-t),p);}

{
  const {battle,events}=fixture(),p=hero();advance(battle,p,9);
  assert(events.some(e=>e.type==='enemyStrike'));assert(battle.health<100,'standing still must receive actual damage');
  assert(battle.snapshot().metrics.attacks.lunge>0);assert(battle.snapshot().metrics.attacks.feather>0,'distant caster must engage without a 14m dead zone');
  checks.push('all three roles engage; stationary player takes damage; lunge and ranged attacks occur');
}
{
  const {battle,events}=fixture('claw'),p=hero(),e=battle.enemies[0];e.x=0;e.z=-161.8;e.cooldown=0;
  battle.update(.01,p);assert.equal(e.phase,'windup');assert.equal(battle.health,100);
  advance(battle,p,.30);assert.equal(battle.health,100,'anticipation cannot damage');assert(battle.action('dodge',p,Math.PI,{x:1,z:0}));advance(battle,p,.31);
  assert.equal(battle.health,100);assert(events.some(e=>e.type==='evade'));assert(battle.snapshot().counterReady);assert(battle.action('melee',p,Math.PI));assert.equal(e.hp,e.maxHp-30,'timed dodge empowers counterattack');
  checks.push('visible anticipation, timed dodge immunity and empowered counterattack');
}
{
  const {battle,events}=fixture('claw'),p=hero(),e=battle.enemies[0];e.x=0;e.z=-161.8;e.cooldown=0;advance(battle,p,1.55);
  const strikes=events.filter(e=>e.type==='enemyStrike');assert.equal(strikes.length,2);assert.deepEqual(strikes.map(e=>e.sequence),[0,1]);assert(battle.health<100);
  checks.push('duelist performs a real two-hit combo');
}
{
  const {battle}=fixture('lunge'),p=hero(),e=battle.enemies[1];e.x=0;e.z=-166;e.cooldown=0;battle.update(.01,p);assert.equal(e.attack,'lunge');advance(battle,p,.55);
  p.x=3;advance(battle,p,.65);assert.equal(battle.health,100,'late sidestep must evade committed rush');assert(Math.abs(e.x)<.2,'rush must not steer after commitment');assert(e.z>-163);
  checks.push('rush moves through space, commits direction and can be sidestepped');
}
{
  const {battle,world}=fixture('lunge'),p=hero(),e=battle.enemies[1];e.x=0;e.z=-166;e.cooldown=0;
  battle.update(.01,p);advance(battle,p,.79);world.obstacles.push({minX:-8,maxX:8,minZ:-163.05,maxZ:-162.95,minY:-4,maxY:1});advance(battle,p,.5);
  assert(e.z<-163.3,'rush cannot tunnel through a thin wall');assert.equal(battle.health,100);
  checks.push('swept rush movement respects solid walls');
}
{
  const {battle}=fixture('feather'),p=hero(),e=battle.enemies[2];e.x=0;e.z=-166;e.cooldown=0;battle.update(.01,p);assert.equal(e.attack,'feather');assert(battle.action('bolt',p,Math.PI));advance(battle,p,.35);
  assert.equal(e.hp,e.maxHp-30);assert.equal(e.phase,'stagger');assert.equal(battle.snapshot().metrics.interrupts,1);assert.equal(battle.enemyProjectiles.length,0);
  checks.push('light bolt interrupts an anticipating caster');
}
{
  const {battle,world}=fixture('feather'),p=hero(),e=battle.enemies[2];e.x=0;e.z=-166;e.cooldown=0;advance(battle,p,1);assert.equal(battle.enemyProjectiles.length,3);
  world.obstacles.push({minX:-8,maxX:8,minZ:-163.05,maxZ:-162.95,minY:-4,maxY:1});advance(battle,p,1);assert.equal(battle.health,100);assert.equal(battle.enemyProjectiles.length,0);
  checks.push('three-feather fan is pooled and blocked by walls');
}
{
  const {battle}=fixture('feather'),p=hero(),e=battle.enemies[2];e.x=0;e.z=-166;e.cooldown=0;advance(battle,p,1);p.y+=1.05;advance(battle,p,.7);assert.equal(battle.health,100,'jump clears low black feathers');
  p.z=-153;p.y=-3.6;advance(battle,p,.1);assert.equal(battle.enemyProjectiles.length,0);assert.equal(battle.snapshot().engaged,false);assert.equal(battle.action('bolt',p,Math.PI),false);
  checks.push('jump clears low shots; keeper sanctuary stops hostile projectiles and sniping');
}
{
  const results=[];for(const dt of [1/120,1/30,.15]){const {battle}=fixture('lunge'),p=hero(),e=battle.enemies[1];e.x=0;e.z=-166;e.cooldown=0;advance(battle,p,1.3,dt);results.push({health:battle.health,z:e.z});}
  assert(results.every(r=>r.health===82));assert(Math.max(...results.map(r=>r.z))-Math.min(...results.map(r=>r.z))<.35);
  checks.push('rush damage stays consistent at 120 / 30 FPS and 150ms frames');
}
{
  const {battle}=fixture(),p=hero();advance(battle,p,3);battle.action('dodge',p,0);battle.pacify();assert.equal(battle.enemyProjectiles.length,0);assert.equal(battle.projectiles.length,0);assert.deepEqual(battle.dashVelocity(),{x:0,z:0});assert.equal(battle.flinch,0);assert.equal(battle.active,false);
  battle.retry();assert.equal(battle.health,100);assert(battle.enemies.every(e=>e.hp===e.maxHp));assert.equal(battle.snapshot().metrics.enemyHits,0);
  checks.push('leave and retry clean hostile shots, recoil, counters and encounter statistics');
}
{
  const {battle}=fixture('claw'),p=hero(),e=battle.enemies[0];e.x=p.x;e.z=p.z;battle.resolveContacts(p);assert(Math.hypot(p.x-e.x,p.z-e.z)>=.679,'live enemies block overlapping bodies');e.hp=0;p.x=e.x;p.z=e.z;battle.resolveContacts(p);assert.equal(p.x,e.x);assert.equal(p.z,e.z);
  checks.push('living enemies separate player bodies; defeated enemies do not block');
}
{
  const {battle}=fixture('feather'),p=hero();battle.action('dodge',p,0);for(let i=0;i<3;i++)battle.enemyProjectiles.push({x:0,y:-2.55,z:-161,groundY:-3.6,dx:0,dz:1,life:1,owner:2});advance(battle,p,.15);
  assert.equal(battle.health,100);assert.equal(battle.snapshot().metrics.evades,1,'one dodge receives a single refund even through overlapping projectiles');
  checks.push('one energy refund and counter opportunity per dodge');
}
const result={passed:true,checks,attacks:ENEMY_ATTACKS};await fs.writeFile(new URL('../data/combat-verification_20261202.json',import.meta.url),JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result,null,2));
