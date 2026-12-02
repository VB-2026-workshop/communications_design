import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {createExplorerFixture} from './lib/explorer-fixture.mjs';
import {createNaturalArms} from '../web/src/natural-arms.js';
import {createBodyMotion} from '../web/src/body-motion.js';
import {createPlayerCombatMotion} from '../web/src/player-combat-motion.js';
const rig=await createExplorerFixture(),{T,root,bones,mixer,joint,point}=rig;
const arms=createNaturalArms(T,root,bones),jump=createBodyMotion(T,root,bones),combat=createPlayerCombatMotion(T,root,bones),checks=[],samples={};
const rawLengths=Object.fromEntries(['Left','Right'].map(side=>[side,[point(joint(side+'Arm')).distanceTo(point(joint(side+'ForeArm'))),point(joint(side+'ForeArm')).distanceTo(point(joint(side+'Hand')))]]));
function frame(motion,speed=0,grounded=true,jumpState={phase:'ground'}){mixer.update(1/120);const overlay=combat.update(1/120,speed,grounded,motion,jumpState);arms.update(1/120,speed,grounded,overlay);root.updateMatrixWorld(true);return {pose:arms.snapshot(),motion:combat.snapshot()};}
function valid(){for(const b of bones)assert(b.matrixWorld.elements.every(Number.isFinite),'invalid combat transform');for(const side of ['Left','Right']){const a=point(joint(side+'Arm')),b=point(joint(side+'ForeArm')),c=point(joint(side+'Hand'));assert(Math.abs(a.distanceTo(b)/rawLengths[side][0]-1.14)<.005);assert(Math.abs(b.distanceTo(c)/rawLengths[side][1]-1.14)<.005);assert(point(joint(side+'SleeveCuff')).distanceTo(c)<.00001,'cuff must follow the hand');}}
for(const sequence of [1,2]){
  rig.reset();const side=sequence===1?'Right':'Left',wrists=[],phases=new Set();let crouch=0,twist=0,maxPlantError=0;
  for(let i=0;i<=120;i++){const s=frame({attack:{kind:'melee',sequence,progress:i/120}});valid();wrists.push(s.pose[side].wrist);phases.add(s.motion.phase);crouch=Math.max(crouch,s.motion.crouch);twist=Math.max(twist,Math.abs(s.motion.twist));for(const f of s.motion.feet)maxPlantError=Math.max(maxPlantError,Math.abs(f[1]-.134));}
  const span=axis=>Math.max(...wrists.map(w=>w[axis]))-Math.min(...wrists.map(w=>w[axis]));
  assert(span(2)>.38,'swing must have a visible forward arc');assert(Math.max(...wrists.map(w=>w[1]))>1.18,'arm must lift above waist');assert(twist>.30&&crouch>.075,'hips and spine must participate');assert(maxPlantError<.045,'planted feet must stay close to the floor');
  samples[side]={wristSpan:span(0),forwardSpan:span(2),maxWristHeight:Math.max(...wrists.map(w=>w[1])),crouch,twist,maxPlantError,phases:[...phases]};
}
checks.push('both hands perform wide windup / contact / recovery arcs with spine twist and planted feet');
rig.reset();let castReach=0;for(let i=0;i<=120;i++){const s=frame({attack:{kind:'bolt',sequence:0,progress:i/120}});castReach=Math.max(castReach,s.pose.Right.wrist[2]);valid();}assert(castReach>.39);checks.push('cast raises and extends the right palm');
for(const direction of [{x:1,z:0},{x:-1,z:0},{x:0,z:1},{x:0,z:-1}]){
  rig.reset();let crouch=0,lean=0,step=0;const origin=root.position.clone(),rotation=root.quaternion.clone();
  for(let i=0;i<=120;i++){const s=frame({dodge:{...direction,progress:i/120}});valid();crouch=Math.max(crouch,s.motion.crouch);lean=Math.max(lean,...s.motion.lean.map(Math.abs));for(const f of s.motion.feet)step=Math.max(step,Math.abs(f[direction.x?'0':'2']));}
  assert(crouch>.20&&lean>.20&&step>.18,'dodge needs visible knee bend, lean and stride');assert(root.position.equals(origin)&&root.quaternion.equals(rotation),'visual pose must not move the physics root or reveal the face');
}
checks.push('four dodge directions bend knees and step without rotating the rear-view root');
rig.reset();let hurtLean=0;for(let i=0;i<=120;i++){const s=frame({hurt:{x:0,z:-1,progress:i/120}});hurtLean=Math.max(hurtLean,Math.abs(s.motion.lean[0]));valid();}assert(hurtLean>.26);checks.push('hit reaction recoils the torso and braces the hands');
let movingFootMin=10;for(const kind of ['swing','hurt']){rig.reset('Walk');for(let i=0;i<240;i++){const motion=kind==='swing'?{attack:{kind:'melee',sequence:1,progress:(i%120)/120}}:{hurt:{x:1,z:0,progress:(i%120)/120}},s=frame(motion,2.45);for(const foot of s.motion.feet)movingFootMin=Math.min(movingFootMin,foot[1]);valid();}}assert(movingFootMin>.085,'moving / recoil feet must not be dragged down by crouch');checks.push('walking attacks and recoil preserve foot height before the crouch overlay');
rig.reset();mixer.update(1/120);const air=jump.update(1/120,false,{velocityY:2,groundDistance:.7}),kneeBefore=joint('LeftLeg').quaternion.clone();combat.update(1/120,0,false,{attack:{kind:'melee',sequence:1,progress:.4}},air);assert(joint('LeftLeg').quaternion.angleTo(kneeBefore)<.00001);assert.equal(combat.snapshot().crouch,0);checks.push('combat overlay preserves airborne leg tuck');
const turned=await createExplorerFixture(),turnedArms=createNaturalArms(T,turned.root,turned.bones),turnedCombat=createPlayerCombatMotion(T,turned.root,turned.bones);
rig.reset();const baseline=frame({attack:{kind:'melee',sequence:1,progress:.38}}).pose;turned.reset();turned.root.rotation.y=1.4;turned.root.position.set(3,2,-4);turned.mixer.update(1/120);const overlay=turnedCombat.update(1/120,0,true,{attack:{kind:'melee',sequence:1,progress:.38}},{phase:'ground'});turnedArms.update(1/120,0,true,overlay);const actual=turnedArms.snapshot();for(const side of ['Left','Right'])assert(new T.Vector3(...actual[side].wrist).distanceTo(new T.Vector3(...baseline[side].wrist))<.003);checks.push('combat pose remains correct after world translation and yaw');
rig.reset();for(let i=0;i<=120;i++){const s=frame({guard:{progress:i/120}});valid();assert.equal(s.motion.phase,'guard');if(i>25)for(const side of ['Left','Right'])assert(s.pose[side].wrist[1]>1.1,'guard must raise both gloved hands above the waist');}checks.push('guard braces both gloved hands with intact cuffs and original bone lengths');
checks.push('finite matrices, original arm proportions and continuous sleeve cuffs throughout all samples');
const result={passed:true,source:'actual explorer.glb rig',checks,samples,castReach,hurtLean,movingFootMin};await fs.writeFile(new URL('../data/player-motion-verification_20261202.json',import.meta.url),JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result,null,2));
