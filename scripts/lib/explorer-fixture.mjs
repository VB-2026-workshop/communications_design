import fs from 'node:fs/promises';
import * as T from '../../web/vendor/three/build/three.core.js';
import {addSleeveGuides} from '../../web/src/arm-proportions.js';
// Read the real interleaved GLB accessors and rig, rather than constructing a mock skeleton.
export async function createExplorerFixture(){
  const buffer=await fs.readFile(new URL('../../web/assets/models/explorer.glb',import.meta.url));
  const length=buffer.readUInt32LE(12),j=JSON.parse(buffer.subarray(20,20+length)),bin=buffer.subarray(28+length);
  const component={5126:{bytes:4,read:'readFloatLE'},5123:{bytes:2,read:'readUInt16LE'},5125:{bytes:4,read:'readUInt32LE'},5121:{bytes:1,read:'readUInt8'}};
  function accessor(index){const a=j.accessors[index],v=j.bufferViews[a.bufferView],c=component[a.componentType],n={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT4:16}[a.type],offset=(v.byteOffset??0)+(a.byteOffset??0),stride=v.byteStride??n*c.bytes,data=new Float32Array(a.count*n);for(let i=0;i<a.count;i++)for(let k=0;k<n;k++)data[i*n+k]=buffer.constructor.prototype[c.read].call(bin,offset+i*stride+k*c.bytes);return data;}
  const joints=new Set(j.skins.flatMap(s=>s.joints)),nodes=j.nodes.map((n,i)=>{const o=joints.has(i)?new T.Bone():new T.Object3D();o.name=n.name??`node${i}`;if(n.translation)o.position.fromArray(n.translation);if(n.rotation)o.quaternion.fromArray(n.rotation);if(n.scale)o.scale.fromArray(n.scale);if(n.matrix)new T.Matrix4().fromArray(n.matrix).decompose(o.position,o.quaternion,o.scale);return o;});
  j.nodes.forEach((n,i)=>n.children?.forEach(c=>nodes[i].add(nodes[c])));
  const root=new T.Group(),model=new T.Group();root.add(model);for(const i of j.scenes[j.scene??0].nodes)model.add(nodes[i]);root.updateMatrixWorld(true);
  const bounds=new T.Box3();j.nodes.forEach((n,i)=>{if(n.mesh===undefined)return;for(const primitive of j.meshes[n.mesh].primitives){const ps=accessor(primitive.attributes.POSITION);for(let k=0;k<ps.length;k+=3)bounds.expandByPoint(new T.Vector3().fromArray(ps,k).applyMatrix4(nodes[i].matrixWorld));}});
  const factor=1.84/(bounds.max.y-bounds.min.y);model.scale.setScalar(factor);model.position.y=-bounds.min.y*factor;model.rotation.y=Math.PI;root.updateMatrixWorld(true);
  const bones=addSleeveGuides(T,j.skins[0].joints.map(i=>nodes[i]));root.updateMatrixWorld(true);
  const rest=nodes.map(n=>({position:n.position.clone(),quaternion:n.quaternion.clone(),scale:n.scale.clone()})),mixer=new T.AnimationMixer(model);
  const clips=j.animations.filter(a=>['Idle','Walk','Run'].includes(a.name)).map(a=>new T.AnimationClip(a.name,-1,a.channels.map(c=>{const s=a.samplers[c.sampler],times=accessor(s.input),values=accessor(s.output),name=nodes[c.target.node].uuid+'.'+({translation:'position',rotation:'quaternion',scale:'scale'}[c.target.path]);return c.target.path==='rotation'?new T.QuaternionKeyframeTrack(name,times,values):new T.VectorKeyframeTrack(name,times,values);})));
  const joint=name=>bones.find(b=>b.name.endsWith(name)),point=b=>root.worldToLocal(b.getWorldPosition(new T.Vector3()));
  function reset(name='Idle'){mixer.stopAllAction();nodes.forEach((n,i)=>{n.position.copy(rest[i].position);n.quaternion.copy(rest[i].quaternion);n.scale.copy(rest[i].scale);});mixer.clipAction(clips.find(c=>c.name===name)).reset().setEffectiveWeight(1).play();root.updateMatrixWorld(true);}
  return {T,j,accessor,nodes,root,model,bones,rest,mixer,clips,joint,point,reset};
}
