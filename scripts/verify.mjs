import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { stepPlayer,supportHeight,blocked } from '../web/src/physics.js';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
for(const f of ['main.js','world.js','character.js','outfit.js','natural-arms.js','arm-proportions.js','body-motion.js','player-combat-motion.js','illustration.js','mouse-look.js','touch-controls.js','physics.js','audio.js','score-player.js','campaign.js','dungeon-layout.js','depth-world.js','combat.js','encounter-view.js','raven-figure.js','route-map.js']){const r=spawnSync(process.execPath,['--check',path.join(root,'web/src',f)],{encoding:'utf8'});assert.equal(r.status,0,r.stderr);}
const ground={minX:-100,maxX:100,minZ:-100,maxZ:100,height:0};
const world={surfaces:[ground],obstacles:[],bounds:{minX:-90,maxX:90,minZ:-90,maxZ:90},spawn:{x:0,y:0,z:0}};
const make=(x=0,y=0,z=0)=>({position:{x,y,z,copy(v){Object.assign(this,v);}},velocityY:0,grounded:y===0});
const move=(p,dx=0,dz=0,jump=false)=>stepPlayer(p,1/120,{dx,dz,jump},world);
let p=make(),peak=0;for(let i=0;i<180;i++){move(p,0,0,i===0);peak=Math.max(peak,p.position.y);}assert(peak>1&&peak<1.2);assert.equal(p.position.y,0);assert.equal(p.grounded,true);
world.obstacles=[{minX:1,maxX:2,minZ:-1,maxZ:1,minY:0,maxY:3}];p=make();for(let i=0;i<300;i++)move(p,3,0);assert(p.position.x<.72&&p.position.x>.65,'solid wall must stop walking');
world.obstacles=[{minX:1,maxX:2,minZ:-1,maxZ:1,minY:0,maxY:.6}];world.surfaces.push({minX:1,maxX:2,minZ:-1,maxZ:1,height:.6});p=make(1.5,2,0);for(let i=0;i<180;i++)move(p);assert.equal(p.position.y,.6,'falling should land on a crate');
world.obstacles=[];world.surfaces=[ground,{minX:7.5,maxX:12.5,minZ:-15,maxZ:-6,ramp:{z0:-6,z1:-15,y0:0,y1:2.3}},{minX:7.5,maxX:12.5,minZ:-46,maxZ:-15,height:2.3}];p=make(10,0,-5);for(let i=0;i<650;i++)move(p,0,-2.4);assert.equal(p.position.y,2.3,'ramp must lead onto the upper deck');assert(p.position.z<-17);
assert.equal(supportHeight(world.surfaces,10,-10.5),1.15);
assert(blocked([{minX:0,maxX:2,minZ:0,maxZ:2,minY:0,maxY:3}],-.1,-.1,0),'rounded capsule must collide at corners');
assert(blocked([{minX:-2,maxX:2,minZ:-2,maxZ:2,minY:0,maxY:10,cx:0,cz:0,radius:2}],1.5,1.5,0),'round tower must stop a capsule outside its radius');
world.surfaces=[ground];world.obstacles=[{minX:-2,maxX:2,minZ:-2,maxZ:2,minY:2.1,maxY:2.3}];p=make();let ceilingPeak=0;for(let i=0;i<120;i++){move(p,0,0,i===0);ceilingPeak=Math.max(ceilingPeak,p.position.y);}assert(ceilingPeak<=.301,'head must collide with the walkway underside');
// Resolve the imports actually reachable from the entry point, including vendored addons.
const seen=new Set();async function imports(file){if(seen.has(file))return;seen.add(file);const s=await fs.readFile(file,'utf8');for(const match of s.matchAll(/(?:from\s*|import\s*)['"]([^'"]+)['"]/g)){const target=match[1];let dest;if(target==='three')dest=path.join(root,'web/vendor/three/build/three.module.js');else if(target.startsWith('three/addons/'))dest=path.join(root,'web/vendor/three/addons',target.slice(13));else if(target.startsWith('.'))dest=path.resolve(path.dirname(file),target);else continue;await imports(dest);}}
await imports(path.join(root,'web/src/main.js'));
console.log(JSON.stringify({syntax:'passed',physics:['jump and landing','solid building','crate landing','ramp to upper deck','capsule corner','round tower','overhead walkway'],reachableModules:seen.size,peakJump:+peak.toFixed(3)},null,2));
