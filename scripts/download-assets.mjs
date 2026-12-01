import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
async function get(url, dest) {
  const target = path.join(root, 'web', dest);
  try { if ((await fs.stat(target)).size > 100) return; } catch {}
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${r.status}: ${url}`);
  await fs.mkdir(path.dirname(target), { recursive: true });
  const bytes = Buffer.from(await r.arrayBuffer());
  await fs.writeFile(target, bytes);
  console.log(`${dest}: ${bytes.length} bytes`);
}
await Promise.all([
  get('https://raw.githubusercontent.com/mrdoob/three.js/r180/examples/models/gltf/Soldier.glb', 'assets/models/explorer.glb'),
  get('https://cdn.jsdelivr.net/npm/three@0.180.0/build/three.module.js', 'vendor/three/build/three.module.js'),
  get('https://cdn.jsdelivr.net/npm/three@0.180.0/build/three.core.js', 'vendor/three/build/three.core.js'),
  get('https://cdn.jsdelivr.net/npm/three@0.180.0/LICENSE', 'vendor/three/LICENSE'),
  ...['loaders/GLTFLoader.js','loaders/RGBELoader.js','utils/BufferGeometryUtils.js','environments/RoomEnvironment.js','postprocessing/EffectComposer.js','postprocessing/Pass.js','postprocessing/RenderPass.js','postprocessing/ShaderPass.js','postprocessing/MaskPass.js','postprocessing/UnrealBloomPass.js','postprocessing/OutputPass.js','shaders/CopyShader.js','shaders/LuminosityHighPassShader.js','shaders/OutputShader.js','shaders/FXAAShader.js'].map(p=>get(`https://cdn.jsdelivr.net/npm/three@0.180.0/examples/jsm/${p}`,`vendor/three/addons/${p}`))
]);
for (const asset of ['rock_wall_02', 'concrete_floor_worn_001']) {
  const r = await fetch(`https://api.polyhaven.com/files/${asset}`);
  if (!r.ok) { console.log(`${asset}: metadata ${r.status}`); continue; }
  const j = await r.json();
  for (const [key, name] of [['Diffuse', 'color'], ['nor_gl', 'normal'], ['Rough', 'roughness']]) {
    const formats = (j[key] ?? j.rough_ao)?.['1k'];
    const f = formats?.jpg ?? formats?.png;
    if (f) await get(f.url, `assets/textures/${asset}_${name}.${formats.jpg ? 'jpg' : 'png'}`);
  }
}
const b=await fs.readFile(path.join(root,'web/assets/models/explorer.glb'));
const j=JSON.parse(b.subarray(20,20+b.readUInt32LE(12)).toString());
await fs.mkdir(path.join(root,'data'),{recursive:true});
await fs.writeFile(path.join(root,'data','character-source.json'),JSON.stringify({asset:j.asset,nodes:j.nodes.map(n=>({name:n.name,translation:n.translation,scale:n.scale,rotation:n.rotation})),meshes:j.meshes.map(m=>({name:m.name,primitives:m.primitives.map(p=>({attributes:p.attributes,material:p.material}))})),animations:j.animations.map(a=>a.name),materials:j.materials},null,2));
console.log('Character: '+j.animations.map(a=>a.name).join(', '));
