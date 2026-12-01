import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import * as T from '../web/vendor/three/build/three.core.js';
import {createRavenFigure} from '../web/src/raven-figure.js';
const core=new URL('../web/vendor/three/build/three.core.js',import.meta.url).href;
const utils=(await fs.readFile(new URL('../web/vendor/three/addons/utils/BufferGeometryUtils.js',import.meta.url),'utf8')).replace("from 'three'",`from '${core}'`);
const {mergeGeometries}=await import('data:text/javascript;base64,'+Buffer.from(utils).toString('base64'));
const materials=Object.fromEntries(['cloth','leather','metal','horn','lens','plumage'].map(n=>[n,new T.MeshStandardMaterial()]));
const raven=createRavenFigure(T,mergeGeometries,materials);let meshes=0,triangles=0,vertices=0;
raven.root.traverse(o=>{if(!o.isMesh)return;meshes++;const g=o.geometry,p=g.attributes.position;vertices+=p.count;triangles+=(g.index?g.index.count:p.count)/3*(o.isInstancedMesh?o.count:1);for(const a of Object.values(g.attributes))assert([...a.array].every(Number.isFinite),'non-finite geometry');if(g.index)assert(Math.max(...g.index.array)<p.count,'index outside geometry');});
raven.root.updateMatrixWorld(true);const bounds=new T.Box3().setFromObject(raven.root),height=bounds.max.y-bounds.min.y;
assert(height>2.0&&height<2.5,'humanoid height');assert(bounds.min.y>=-.01&&bounds.min.y<.08,'feet must contact ground');assert(bounds.max.z>.60,'projecting hooked beak');assert.equal(raven.feathers.count,156);assert(meshes<=30,'bounded draw calls');assert(triangles<30000,'bounded enemy geometry');
for(const phase of ['hunt','windup','comboWindup','strike','lunge','recover','stagger'])for(let i=0;i<120;i++){const e={id:0,x:Math.sin(i*.01),y:-3.6,z:-164-i*.01,phase,duration:1,attack:i<60?'claw':'feather',facing:0,timer:(i%80)/100,flash:i%30<5?.1:0};raven.update(1/60,i/60,e,{x:0,z:-158});raven.root.updateMatrixWorld(true);raven.root.traverse(o=>assert(o.matrixWorld.elements.every(Number.isFinite),'invalid articulated transform'));}
const result={result:'passed',height:+height.toFixed(3),bounds:{min:bounds.min.toArray(),max:bounds.max.toArray()},meshes,vertices,renderedTriangles:triangles,instancedFeathers:156,checks:['finite geometry and indices','ground contact','raven proportions and beak','instanced feather budget','all seven combat pose transforms']};
await fs.writeFile(new URL('../data/raven-verification_20261202.json',import.meta.url),JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result,null,2));
