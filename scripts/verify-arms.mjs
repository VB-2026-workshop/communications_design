import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import * as T from '../web/vendor/three/build/three.core.js';
import { createNaturalArms } from '../web/src/natural-arms.js';
import { addSleeveGuides } from '../web/src/arm-proportions.js';
import { createBodyMotion } from '../web/src/body-motion.js';
import { stepPlayer } from '../web/src/physics.js';
const buffer=await fs.readFile(new URL('../web/assets/models/explorer.glb',import.meta.url));
const jsonLength=buffer.readUInt32LE(12),j=JSON.parse(buffer.subarray(20,20+jsonLength)),bin=buffer.subarray(28+jsonLength);
const component={5126:{bytes:4,read:'readFloatLE'},5123:{bytes:2,read:'readUInt16LE'},5125:{bytes:4,read:'readUInt32LE'},5121:{bytes:1,read:'readUInt8'}};
function accessor(index){const a=j.accessors[index],v=j.bufferViews[a.bufferView],c=component[a.componentType],n={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT4:16}[a.type],offset=(v.byteOffset??0)+(a.byteOffset??0),stride=v.byteStride??n*c.bytes,data=new Float32Array(a.count*n);for(let i=0;i<a.count;i++)for(let k=0;k<n;k++)data[i*n+k]=buffer.constructor.prototype[c.read].call(bin,offset+i*stride+k*c.bytes);return data;}
const joints=new Set(j.skins.flatMap(s=>s.joints)),nodes=j.nodes.map((n,i)=>{const o=joints.has(i)?new T.Bone():new T.Object3D();o.name=n.name??`node${i}`;if(n.translation)o.position.fromArray(n.translation);if(n.rotation)o.quaternion.fromArray(n.rotation);if(n.scale)o.scale.fromArray(n.scale);if(n.matrix)new T.Matrix4().fromArray(n.matrix).decompose(o.position,o.quaternion,o.scale);return o;});
j.nodes.forEach((n,i)=>n.children?.forEach(c=>nodes[i].add(nodes[c])));
const root=new T.Group(),model=new T.Group();root.add(model);for(const i of j.scenes[j.scene??0].nodes)model.add(nodes[i]);root.updateMatrixWorld(true);
const bounds=new T.Box3();j.nodes.forEach((n,i)=>{if(n.mesh===undefined)return;for(const p of j.meshes[n.mesh].primitives){const ps=accessor(p.attributes.POSITION);for(let k=0;k<ps.length;k+=3)bounds.expandByPoint(new T.Vector3().fromArray(ps,k).applyMatrix4(nodes[i].matrixWorld));}});
const factor=1.84/(bounds.max.y-bounds.min.y);model.scale.setScalar(factor);model.position.y=-bounds.min.y*factor;model.rotation.y=Math.PI;root.updateMatrixWorld(true);
const bones=addSleeveGuides(T,j.skins[0].joints.map(i=>nodes[i]));root.updateMatrixWorld(true);
const rest=nodes.map(n=>({position:n.position.clone(),quaternion:n.quaternion.clone(),scale:n.scale.clone()})),arms=createNaturalArms(T,root,bones),body=createBodyMotion(T,root,bones),mixer=new T.AnimationMixer(model);
const joint=name=>bones.find(b=>b.name.endsWith(name)),point=b=>root.worldToLocal(b.getWorldPosition(new T.Vector3()));
const originalLengths=Object.fromEntries(['Left','Right'].map(side=>[side,[point(joint(side+'Arm')).distanceTo(point(joint(side+'ForeArm'))),point(joint(side+'ForeArm')).distanceTo(point(joint(side+'Hand')))]]));
const clips=j.animations.filter(a=>a.name==='Idle'||a.name==='Walk'||a.name==='Run').map(a=>new T.AnimationClip(a.name,-1,a.channels.map(c=>{const s=a.samplers[c.sampler],times=accessor(s.input),values=accessor(s.output),name=nodes[c.target.node].uuid+'.'+({translation:'position',rotation:'quaternion',scale:'scale'}[c.target.path]);return c.target.path==='rotation'?new T.QuaternionKeyframeTrack(name,times,values):new T.VectorKeyframeTrack(name,times,values);}))); 
const samples={};
for(const clip of clips){
  mixer.stopAllAction();nodes.forEach((n,i)=>{n.position.copy(rest[i].position);n.quaternion.copy(rest[i].quaternion);n.scale.copy(rest[i].scale);});mixer.clipAction(clip).reset().play();
  let maxOutwardAngle=0,minLengthRatio=10,maxLengthRatio=0;
  const frames=[];for(let i=0;i<240;i++){mixer.update(1/60);arms.update(1/60,clip.name==='Idle'?0:2.45,true);if(i>60){const pose=arms.snapshot();for(const side of ['Left','Right']){const p=pose[side],upper=new T.Vector3().fromArray(p.elbow).sub(new T.Vector3().fromArray(p.shoulder)),lower=new T.Vector3().fromArray(p.wrist).sub(new T.Vector3().fromArray(p.elbow));assert(p.wrist[1]<p.elbow[1]-.18&&p.wrist[1]<p.shoulder[1]-.38,`${clip.name} ${side} relaxed arm must hang lower: ${JSON.stringify(p)}`);assert(Math.abs(p.wrist[0]-point(joint('Hips')).x)>.30&&Math.abs(p.wrist[0]-point(joint('Hips')).x)<.415,`${clip.name} ${side} hand clearance without excessive width: ${JSON.stringify({w:p.wrist,hip:point(joint("Hips")).toArray()})}`);assert(p.wrist.every(Number.isFinite));maxOutwardAngle=Math.max(maxOutwardAngle,Math.asin(Math.abs(upper.x)/upper.length())*180/Math.PI);for(const [length,original] of [[upper.length(),originalLengths[side][0]],[lower.length(),originalLengths[side][1]]]){const ratio=length/original;minLengthRatio=Math.min(minLengthRatio,ratio);maxLengthRatio=Math.max(maxLengthRatio,ratio);assert(Math.abs(ratio-1.14)<.005,'arm extension must remain 14%');}assert(point(joint(side+'SleeveCuff')).distanceTo(point(joint(side+'Hand')))<.00001,'sleeve and glove must remain connected');}frames.push(pose);}}
  assert(maxOutwardAngle<(clip.name==='Idle'?25:34),'elbows must stay relaxed near the torso');
  const range=side=>{const a=frames.map(f=>f[side].elbow[2]);return Math.max(...a)-Math.min(...a);};
  if(clip.name!=='Idle'){assert(range('Left')>.08,'left arm must swing');assert(range('Right')>.08,'right arm must swing');}
  const before=arms.snapshot();root.rotation.y=1.4;root.position.set(3,2,-4);arms.update(.00001,clip.name==='Idle'?0:2.45,true);const turned=arms.snapshot();for(const side of ['Left','Right'])assert(new T.Vector3().fromArray(before[side].wrist).distanceTo(new T.Vector3().fromArray(turned[side].wrist))<.002,'pose must remain correct after turning');root.rotation.y=0;root.position.set(0,0,0);
  samples[clip.name]={elbowSwing:[+range('Left').toFixed(3),+range('Right').toFixed(3)],maxOutwardAngle:+maxOutwardAngle.toFixed(2),lengthRatio:[minLengthRatio,maxLengthRatio],last:before};
}
mixer.stopAllAction();nodes.forEach((n,i)=>{n.position.copy(rest[i].position);n.quaternion.copy(rest[i].quaternion);n.scale.copy(rest[i].scale);});mixer.clipAction(clips.find(c=>c.name==='Idle')).reset().setEffectiveWeight(1).play();
const player={position:{x:0,y:0,z:0,copy(v){Object.assign(this,v);}},velocityY:0,grounded:true},world={surfaces:[{minX:-10,maxX:10,minZ:-10,maxZ:10,height:0}],obstacles:[],bounds:{minX:-10,maxX:10,minZ:-10,maxZ:10},spawn:{x:0,y:0,z:0}};
const phases=new Set();let maxCrouch=0,maxTuck=0,peak=0,landingCrouch=0;
for(let i=0;i<150;i++){stepPlayer(player,1/60,{dx:0,dz:0,jump:i===9},world);root.position.y=player.position.y;mixer.update(1/60);const motion=body.update(1/60,player.grounded,{charge:i<9?(i+1)/9:0,velocityY:player.velocityY,groundDistance:player.position.y});arms.update(1/60,0,player.grounded,motion);phases.add(motion.phase);maxCrouch=Math.max(maxCrouch,motion.crouch);maxTuck=Math.max(maxTuck,motion.tuck);peak=Math.max(peak,player.position.y);if(motion.phase==='land')landingCrouch=Math.max(landingCrouch,motion.crouch);for(const feet of body.snapshot().feet)assert(feet.every(Number.isFinite),'jump joints must remain finite');}
assert(phases.has('prepare')&&phases.has('air')&&phases.has('land')&&phases.has('ground'),'jump must include anticipation, air, landing and recovery');assert(maxCrouch>.12&&landingCrouch>.11&&maxTuck>.9,'jump must have visible knee bend and leg tuck');assert.equal(player.position.y,0);
const jump={phases:[...phases],maxCrouch,maxTuck,landingCrouch,peak};
const result={passed:true,source:'actual explorer.glb skeleton and animation tracks',samples,jump};await fs.writeFile(new URL('../data/arm-verification_20261201_relaxed.json',import.meta.url),JSON.stringify(result,null,2));console.log(JSON.stringify({passed:true,clips:Object.fromEntries(Object.entries(samples).map(([name,s])=>[name,{elbowSwing:s.elbowSwing,maxOutwardAngle:s.maxOutwardAngle,wristY:[s.last.Left.wrist[1],s.last.Right.wrist[1]]}])),jump},null,2));
export { j,accessor };
