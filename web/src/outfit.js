import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { illustratedMaterial } from './illustration.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createNaturalArms } from './natural-arms.js';
import { addSleeveGuides } from './arm-proportions.js';
import { createBodyMotion } from './body-motion.js';
import { createPlayerCombatMotion } from './player-combat-motion.js';

export async function loadExplorer(manager,{variant='explorer'}={}){
  const diver=variant==='diver';
  const gltf=await new GLTFLoader(manager).loadAsync('./assets/models/explorer.glb');
  const root=new THREE.Group(),model=gltf.scene;root.add(model);model.updateMatrixWorld(true);
  const bounds=new THREE.Box3().setFromObject(model),height=bounds.max.y-bounds.min.y,factor=1.84/height;
  model.scale.setScalar(factor);model.position.y=-bounds.min.y*factor;model.rotation.y=Math.PI;model.updateMatrixWorld(true);
  const sources=[];let vertices=0;model.traverse(o=>{if(o.isSkinnedMesh){sources.push(o);vertices+=o.geometry.attributes.position.count;}});
  const bones=addSleeveGuides(THREE,sources[0].skeleton.bones);root.updateMatrixWorld(true);
  const boneIndex=suffix=>{const index=bones.findIndex(b=>b.name.replaceAll(':','').endsWith(suffix));if(index<0)throw new Error(`Missing garment bone: ${suffix}`);return index;};
  const point=suffix=>bones[boneIndex(suffix)].getWorldPosition(new THREE.Vector3());
  const hip=point('Hips'),neck=point('Neck'),head=point('Head');
  const skeleton=new THREE.Skeleton(bones);skeleton.calculateInverses();
  const one=name=>[[boneIndex(name),1]];
  const blend=(a,b,t)=>[[boneIndex(a),1-t],[boneIndex(b),t]];
  const outfit=[];let seed=824;
  const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  function textile(kind){
    const c=document.createElement('canvas');c.width=c.height=1024;const ctx=c.getContext('2d');
    ctx.fillStyle=kind==='leather'?'#a58a65':'#b4ae8d';ctx.fillRect(0,0,1024,1024);
    for(let i=0;i<170;i++){const x=rand()*1024,y=rand()*1024,r=20+rand()*180,g=ctx.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,`rgba(48,46,25,${.04+rand()*.12})`);g.addColorStop(1,'rgba(48,46,25,0)');ctx.fillStyle=g;ctx.fillRect(x-r,y-r,r*2,r*2);}
    for(let i=0;i<18000;i++){const grey=rand()>.5?230:45;ctx.fillStyle=`rgba(${grey},${grey},${grey*.8},${rand()*.11})`;ctx.fillRect(rand()*1024,rand()*1024,kind==='leather'?1:2,1+rand()*4);}
    for(let i=0;i<1024;i+=3){ctx.strokeStyle=i%2?'#fcf2c70c':'#292b1d16';ctx.beginPath();ctx.moveTo(i,0);ctx.lineTo(i+2,1024);ctx.stroke();ctx.beginPath();ctx.moveTo(0,i);ctx.lineTo(1024,i+1);ctx.stroke();}
    for(let i=0;i<24;i++){const x=rand()*1024,w=10+rand()*25,g=ctx.createLinearGradient(x-w,0,x+w,0);g.addColorStop(0,'#34321f00');g.addColorStop(.43,'#34321f00');g.addColorStop(.5,'#34321f32');g.addColorStop(.59,'#fff3cb25');g.addColorStop(1,'#34321f00');ctx.fillStyle=g;ctx.fillRect(x-w,0,w*2,1024);}
    const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=8;return t;
  }
  const fabric=textile('canvas'),leatherMap=textile('leather');
  const mat=(color,map=fabric,roughness=.92)=>illustratedMaterial(new THREE.MeshStandardMaterial({color,map,bumpMap:map,bumpScale:.009,roughness,metalness:.02,side:THREE.DoubleSide}),{scale:3.3,wear:.06,hatch:.11,bands:.5});
  const coatMat=mat(0xa59b68),pantsMat=mat(0x7d8058),hoodMat=mat(0xbeb18d),scarfMat=mat(0x8d7450),leather=mat(0x8b6643,leatherMap,.78),gloveMat=mat(0x625b4b,leatherMap,.86),trim=mat(0x554b35),thread=new THREE.MeshStandardMaterial({color:0xc5ba94,roughness:1}),metal=new THREE.MeshStandardMaterial({color:0x807761,metalness:.65,roughness:.5});
  if(diver){coatMat.color.set(0x66796c);pantsMat.color.set(0x58645a);leather.color.set(0x415f58);hoodMat.color.set(0x8e8b66);scarfMat.color.set(0x657b6a);}
  function weighted(geometry,weights){
    if(!geometry.attributes.skinIndex){const ids=[],ws=[];for(let i=0;i<geometry.attributes.position.count;i++){const w=typeof weights==='function'?weights(i):weights;for(let j=0;j<4;j++){ids.push(w[j]?.[0]??0);ws.push(w[j]?.[1]??0);}}geometry.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(ids,4));geometry.setAttribute('skinWeight',new THREE.Float32BufferAttribute(ws,4));}return geometry;
  }
  function skin(geometry,material,weights){weighted(geometry,weights);const mesh=new THREE.SkinnedMesh(geometry,material);root.add(mesh);mesh.bind(skeleton,new THREE.Matrix4());mesh.castShadow=mesh.receiveShadow=true;mesh.frustumCulled=false;outfit.push(mesh);return mesh;}
  function surface(rows,cols,fn,weights,material,hole){
    const positions=[],uv=[],ids=[],ws=[],indices=[];
    for(let r=0;r<=rows;r++)for(let s=0;s<=cols;s++){const t=r/rows,u=s/cols,p=fn(t,u);positions.push(p.x??p[0],p.y??p[1],p.z??p[2]);uv.push(u,t);const w=weights(t,u);for(let i=0;i<4;i++){ids.push(w[i]?.[0]??0);ws.push(w[i]?.[1]??0);}}
    for(let r=0;r<rows;r++)for(let s=0;s<cols;s++){if(hole?.((r+.5)/rows,(s+.5)/cols))continue;const a=r*(cols+1)+s,b=a+cols+1;indices.push(a,b,a+1,b,b+1,a+1);}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(ids,4));g.setAttribute('skinWeight',new THREE.Float32BufferAttribute(ws,4));g.setIndex(indices);g.computeVertexNormals();return skin(g,material);
  }
  const torsoLow=hip.y-.12,torsoHigh=neck.y+.015;
  const torsoFn=(t,u)=>{const a=u*Math.PI*2,width=t>.83?THREE.MathUtils.lerp(.305,.125,(t-.83)/.17):.257+Math.sin(t*Math.PI)*.05,depth=.164+Math.sin(t*Math.PI)*.027;
    const fold=.009*Math.sin(a*13+t*4)+.007*Math.sin(a*22-t*8)+.012*Math.sin(t*27+a*2)*Math.exp(-Math.pow((t-.25)*3,2));return [Math.sin(a)*(width+fold),THREE.MathUtils.lerp(torsoLow,torsoHigh,t),Math.cos(a)*(depth+fold)+.005];};
  surface(diver?28:48,diver?48:80,torsoFn,t=>blend('Hips','Spine2',Math.min(1,t*1.12)),coatMat);
  const coatFn=(t,u)=>{const a=(u-.5)*5.86,spread=.286+(1-t)*.11,pleat=(.014*Math.sin(a*15+t*3)+.011*Math.sin(a*27-t*7))*(1.25-t*.65),hem=.36+.045*Math.sin(a*3)+.02*Math.sin(a*11);return [Math.sin(a)*(spread+pleat),THREE.MathUtils.lerp(hem,hip.y+.025,t),-Math.cos(a)*(.18+(1-t)*.045+pleat)-.012];};
  const coatWeights=(t,u)=>blend('Hips',u<.5?'LeftUpLeg':'RightUpLeg',(1-t)*.19);
  const skirt=surface(diver?32:58,diver?64:100,coatFn,coatWeights,coatMat,(t,u)=>t<.48&&Math.abs(u-.5)<.011),skirtBase=skirt.geometry.attributes.position.array.slice();
  function seam(points,r,weights,material=thread){const curve=new THREE.CatmullRomCurve3(points.map(p=>p.isVector3?p:new THREE.Vector3(...p))),segments=Math.max(20,points.length*3),g=new THREE.TubeGeometry(curve,segments,r,5,false);return skin(g,material,typeof weights==='function'?i=>weights(Math.floor(i/6)/segments):weights);}
  for(const u of [.04,.28,.49,.51,.72,.96]){const ps=[];for(let i=0;i<=30;i++){const t=i/30,p=coatFn(t,u);p[2]-=.0025;ps.push(p);}seam(ps,.0019,t=>coatWeights(t,u));}
  const hem=[];for(let i=0;i<=100;i++)hem.push(coatFn(.018,i/100));seam(hem,.005,one('Hips'),trim);
  // Continuous cloth sleeves/trousers are skinned to the actual source rig.
  function limb(side,type){
    const arm=type==='arm',aName=side+(arm?'Arm':'UpLeg'),bName=side+(arm?'ForeArm':'Leg'),cName=side+(arm?'Hand':'Foot'),a=point(aName),b=point(bName),c=point(cName);
    const start=a.clone().add(a.clone().sub(b).normalize().multiplyScalar(arm?.04:.055)),end=arm?c.clone().lerp(b,.075):c.clone().add(new THREE.Vector3(0,.015,0)),curve=new THREE.CatmullRomCurve3([start,a.clone().lerp(b,.45),b,b.clone().lerp(end,.5),end]);
    const wf=t=>{
      if(!arm)return t<.42?one(aName):t>.91?blend(bName,cName,(t-.91)/.09*.65):blend(aName,bName,Math.min(1,(t-.42)/.18));
      const elbow=THREE.MathUtils.smoothstep(t,.42,.58),u=Math.min(1,t*2),v=Math.max(0,(t-.5)*2);
      return [[boneIndex(aName),(1-u)*(1-elbow)],[boneIndex(side+'UpperSleeveEnd'),u*(1-elbow)],[boneIndex(bName),(1-v)*elbow],[boneIndex(side+'SleeveCuff'),v*elbow]];
    };
    const fn=(t,u)=>{const center=curve.getPoint(t),tangent=curve.getTangent(t).normalize(),cross=new THREE.Vector3().crossVectors(tangent,new THREE.Vector3(0,0,1)).normalize(),front=new THREE.Vector3().crossVectors(cross,tangent).normalize(),angle=u*Math.PI*2;
      const radius=arm?(.095+.04*Math.sin(Math.PI*Math.min(1,t*1.4))-.037*Math.pow(t,6)):(.11+.035*Math.sin(t*Math.PI)-.043*Math.pow(t,4));
      let fold=.005*Math.sin(angle*7+t*11)+.003*Math.sin(angle*13-t*17);for(let k=0;k<5;k++){const center=.43+k*.057+.025*Math.sin(angle*2+k);fold+=(arm?.009:.011)*Math.exp(-Math.pow((t-center)/.015,2))*(.3+.7*Math.pow(Math.sin(angle+k*.8),2));}
      return center.addScaledVector(cross,Math.cos(angle)*(radius+fold)).addScaledVector(front,Math.sin(angle)*(radius*(arm?1:1.08)+fold));};
    surface(diver?44:76,diver?24:36,fn,t=>wf(t),arm?coatMat:pantsMat);
    for(const u of [.25,.75]){const ps=[];for(let i=0;i<=40;i++)ps.push(fn(i/40,u));seam(ps,.0022,wf,thread);}
    for(const t of [.92,.947,.974]){const ps=[];for(let i=0;i<=40;i++)ps.push(fn(t,i/40));seam(ps,arm?.006:.008,wf(t),arm?trim:pantsMat);}
  }
  for(const side of ['Left','Right']){limb(side,'arm');limb(side,'leg');}
  if(!diver){
  const hoodFn=(t,u)=>{const a=(u-.5)*4.85,r=.207*Math.cos(t*Math.PI/2)+.004,crease=.006*Math.sin(a*11+t*7)*Math.sin(t*Math.PI);return [head.x+Math.sin(a)*(r+crease),head.y-.09+Math.sin(t*Math.PI/2)*.38,-Math.cos(a)*(r*.92+crease)+head.z-.005];};
  surface(38,72,hoodFn,()=>one('Head'),hoodMat);
  const hoodSeam=[];for(let i=0;i<=35;i++){const p=hoodFn(i/35,.5);p[2]-=.003;hoodSeam.push(p);}seam(hoodSeam,.0027,one('Head'));
  for(const u of [0,1]){const ps=[];for(let i=0;i<=35;i++)ps.push(hoodFn(i/35,u));seam(ps,.006,one('Head'),trim);}
  for(let ring=0;ring<5;ring++){const ps=[];for(let i=0;i<=64;i++){const a=i/64*Math.PI*2;ps.push([Math.sin(a)*(.202+ring*.005),neck.y-.06+ring*.026+Math.sin(a*3+ring)*.012,Math.cos(a)*(.175+ring*.004)]);}seam(ps,.028,one('Neck'),ring%2?scarfMat:hoodMat);}
  surface(32,12,(t,u)=>[-.17+(u-.5)*.115+Math.sin(t*7)*.024,neck.y-.08-t*.48,-.18-Math.sin(t*4)*.028+Math.sin(u*8)*.007],()=>one('Spine2'),scarfMat);
  }
  for(const side of [-1,1]){const ps=[];for(let i=0;i<=18;i++){const t=i/18;ps.push([side*(.08+t*.22),torsoHigh-.03-t*.12,-.13-Math.sin(t*Math.PI)*.025]);}seam(ps,.004,one('Spine2'));}
  const gearMesh=(geo,material,weights=one('Spine1'))=>skin(geo,material,weights);
  function padded(w,h,d,x,y,z,material=leather,weights=one('Spine1')){
    const g=new THREE.SphereGeometry(1,36,26),p=g.attributes.position;
    for(let i=0;i<p.count;i++){const xx=p.getX(i),yy=p.getY(i),zz=p.getZ(i),rumple=1+.035*Math.sin(xx*17+yy*9)*Math.cos(zz*14);p.setXYZ(i,x+Math.sign(xx)*Math.pow(Math.abs(xx),.66)*w/2*rumple,y+Math.sign(yy)*Math.pow(Math.abs(yy),.78)*h/2*rumple,z+Math.sign(zz)*Math.pow(Math.abs(zz),.7)*d/2*rumple);}g.computeVertexNormals();return gearMesh(g,material,weights);
  }
  const bagY=hip.y+.25;
  padded(.37,.43,.23,.015,bagY,-.285);padded(.34,.14,.075,.015,bagY+.175,-.417,coatMat);padded(.25,.17,.07,.015,bagY-.10,-.424);
  seam([[-.14,bagY-.17,-.419],[-.17,bagY+.12,-.419],[-.12,bagY+.19,-.419],[.13,bagY+.19,-.419],[.18,bagY+.12,-.419],[.15,bagY-.17,-.419],[-.14,bagY-.17,-.419]],.0024,one('Spine1'));
  for(const side of [-1,1]){
    seam([[side*.18,hip.y+.01,-.23],[side*.19,neck.y-.16,-.21],[side*.18,neck.y-.13,.035],[side*.16,hip.y+.05,.19]],.021,one('Spine2'),leather);
    seam([[side*.11,bagY-.18,-.436],[side*.11,bagY+.21,-.436]],.012,one('Spine1'),trim);
    const buckle=new THREE.TorusGeometry(.021,.004,5,12);buckle.scale(.8,1.3,1);buckle.translate(side*.11,bagY+.03,-.452);gearMesh(buckle,metal);
  }
  if(!diver){
  const rollGeo=new THREE.CylinderGeometry(.095,.095,.45,32,12),rp=rollGeo.attributes.position;
  for(let i=0;i<rp.count;i++){const k=1+.04*Math.sin(rp.getY(i)*80);rp.setX(i,rp.getX(i)*k);rp.setZ(i,rp.getZ(i)*k);}rollGeo.rotateZ(Math.PI/2);rollGeo.translate(0,bagY-.31,-.27);gearMesh(rollGeo,hoodMat);
  for(const x of [-.15,.15]){const g=new THREE.TorusGeometry(.098,.009,6,32);g.rotateY(Math.PI/2);g.translate(x,bagY-.31,-.27);gearMesh(g,trim);}
  }
  padded(.12,.19,.12,-.29,hip.y+.03,-.10,leather,one('Hips'));padded(.14,.19,.10,.28,hip.y-.035,-.12,scarfMat,one('Hips'));
  const bottle=new THREE.CylinderGeometry(.04,.055,.17,16,3);bottle.translate(-.3,hip.y-.08,-.145);gearMesh(bottle,metal,one('Hips'));
  seam([[.19,hip.y-.04,-.21],[.33,hip.y-.18,-.17],[.27,hip.y-.36,-.11],[.19,hip.y-.25,-.19]],.006,one('Hips'),trim);
  // Gloves have their own complete palm/finger surface and a cuff beneath the sleeve.
  for(const side of ['Left','Right']){
    const wrist=point(side+'Hand'),middle=point(side+'HandMiddle1'),index=point(side+'HandIndex1'),pinky=point(side+'HandPinky1'),axis=middle.clone().sub(wrist).normalize(),across=index.clone().sub(pinky).normalize(),normal=new THREE.Vector3().crossVectors(axis,across).normalize();
    const sign=Math.sign(point(side+'Arm').x);if(normal.x*sign<0)normal.negate();
    surface(12,28,(t,u)=>{const a=u*Math.PI*2,center=wrist.clone().addScaledVector(axis,-.025+t*.054),r=.045+.003*Math.sin(t*Math.PI);return center.addScaledVector(across,Math.cos(a)*r).addScaledVector(normal,Math.sin(a)*r*.8);},()=>one(side+'Hand'),gloveMat);
    seam([index,middle,point(side+'HandRing1'),pinky].map(p=>p.addScaledVector(normal,.005)),.002,one(side+'Hand'),trim);
  }
  let gloveTriangles=0;
  // Restore the full source hands at a soft boundary, then give them leather glove material.
  for(const source of sources){
    const g=source.geometry.clone(),ids=g.attributes.skinIndex,weights=g.attributes.skinWeight,idx=g.index,feet=new Uint8Array(g.attributes.position.count),hands=new Float32Array(g.attributes.position.count),keep=[],handIndices=[];
    const component=['getX','getY','getZ','getW'];
    for(let i=0;i<feet.length;i++){let footWeight=0;for(let j=0;j<4;j++){const name=source.skeleton.bones[ids[component[j]](i)]?.name??'',weight=weights[component[j]](i);if(/Hand|Finger|Thumb/.test(name))hands[i]+=weight;if(/Foot|Toe/.test(name))footWeight+=weight;}const rest=new THREE.Vector3().fromBufferAttribute(g.attributes.position,i);source.applyBoneTransform(i,rest);rest.applyMatrix4(source.matrixWorld);if(footWeight>.62||rest.y<.235)feet[i]=1;}
    for(let i=0;i<idx.count;i+=3){const a=idx.getX(i),b=idx.getX(i+1),c=idx.getX(i+2);if(feet[a]&&feet[b]&&feet[c])keep.push(a,b,c);if(Math.min(hands[a],hands[b],hands[c])>.12)handIndices.push(a,b,c);}
    const gloves=source.clone(false);gloves.name='Explorer_Leather_Gloves';gloves.geometry=g.clone();gloves.geometry.setIndex(handIndices);gloves.material=gloveMat;gloves.castShadow=gloves.receiveShadow=true;source.parent.add(gloves);gloveTriangles+=handIndices.length/3;
    g.setIndex(keep);source.geometry=g;source.material=source.material.clone();source.material.color.set(0x4d4939);source.material.roughness=.89;source.castShadow=source.receiveShadow=true;
  }
  if(gloveTriangles<100)throw new Error('Missing anatomical glove surfaces');
  if(diver){
    const brass=illustratedMaterial(new THREE.MeshStandardMaterial({color:0xac8060,map:leatherMap,bumpMap:leatherMap,bumpScale:.012,metalness:.65,roughness:.68}),{wear:.25,bands:.4,hatch:.12});
    const glass=new THREE.MeshStandardMaterial({color:0x2d5961,metalness:.5,roughness:.23,emissive:0x09252c,emissiveIntensity:.35});
    const helmet=new THREE.SphereGeometry(.25,32,24);helmet.scale(1,1.13,1);helmet.translate(head.x,head.y+.075,head.z);gearMesh(helmet,brass,one('Head'));
    const collar=new THREE.CylinderGeometry(.245,.27,.11,32);collar.translate(head.x,head.y-.16,head.z);gearMesh(collar,brass,one('Head'));
    const window=new THREE.CircleGeometry(.139,32);window.translate(head.x,head.y+.08,head.z+.252);gearMesh(window,glass,one('Head'));
    const rim=new THREE.TorusGeometry(.151,.023,8,32);rim.translate(head.x,head.y+.08,head.z+.244);gearMesh(rim,brass,one('Head'));
    for(let i=0;i<8;i++){const a=i*Math.PI/4,g=new THREE.SphereGeometry(.012,6,6);g.translate(head.x+Math.sin(a)*.174,head.y+.08+Math.cos(a)*.174,head.z+.239);gearMesh(g,metal,one('Head'));}
    for(const side of [-1,1]){const g=new THREE.TorusGeometry(.09,.02,6,24);g.rotateY(Math.PI/2);g.translate(head.x+side*.24,head.y+.08,head.z);gearMesh(g,brass,one('Head'));const tank=new THREE.CylinderGeometry(.09,.10,.48,20);tank.translate(side*.21,bagY-.05,-.39);gearMesh(tank,leather);seam([[side*.24,head.y-.11,-.02],[side*.33,neck.y-.04,-.13],[side*.30,bagY+.15,-.33]],.021,one('Spine2'),trim);}
    const handle=new THREE.TorusGeometry(.075,.014,6,20,Math.PI);handle.translate(head.x,head.y+.344,head.z);gearMesh(handle,brass,one('Head'));
  }else{
    padded(.13,.18,.12,head.x,head.y+.035,head.z+.17,trim,one('Head'));
    for(const x of [-.065,.065]){const g=new THREE.TorusGeometry(.047,.01,8,24);g.translate(head.x+x,head.y+.12,head.z+.185);gearMesh(g,metal,one('Head'));}
  }
  const shadowCanvas=document.createElement('canvas');shadowCanvas.width=shadowCanvas.height=128;const sc=shadowCanvas.getContext('2d'),sg=sc.createRadialGradient(64,64,5,64,64,64);sg.addColorStop(0,'#10180dcc');sg.addColorStop(.4,'#10180d55');sg.addColorStop(1,'#10180d00');sc.fillStyle=sg;sc.fillRect(0,0,128,128);
  const contact=new THREE.Mesh(new THREE.PlaneGeometry(1.15,.85),new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(shadowCanvas),transparent:true,depthWrite:false,opacity:.62}));contact.rotation.x=-Math.PI/2;contact.position.y=.022;root.add(contact);
  const naturalArms=createNaturalArms(THREE,root,bones);
  const bodyMotion=createBodyMotion(THREE,root,bones);
  const combatMotion=diver?null:createPlayerCombatMotion(THREE,root,bones);
  const lightBlade=new THREE.Group(),palmLight=new THREE.Mesh(new THREE.SphereGeometry(.055,10,8),new THREE.MeshBasicMaterial({color:new THREE.Color(1.4,2.7,3),transparent:true,depthWrite:false,toneMapped:false}));
  if(!diver){
    const hilt=new THREE.Mesh(new THREE.CylinderGeometry(.023,.028,.13,12),metal);lightBlade.add(hilt);
    const guard=new THREE.Mesh(new THREE.TorusGeometry(.055,.009,6,16),metal);guard.rotation.x=Math.PI/2;guard.position.y=.065;lightBlade.add(guard);
    const blade=new THREE.Mesh(new THREE.BoxGeometry(.032,.57,.019),new THREE.MeshBasicMaterial({color:new THREE.Color(2.8,1.85,.65),transparent:true,depthWrite:false,toneMapped:false}));blade.position.y=.37;lightBlade.add(blade);root.add(lightBlade,palmLight);
  }
  lightBlade.visible=palmLight.visible=false;
  const propDirection=new THREE.Vector3(),propUp=new THREE.Vector3(0,1,0);
  const mixer=new THREE.AnimationMixer(model),actions={};for(const clip of gltf.animations){if(clip.name==='TPose')continue;actions[clip.name]=mixer.clipAction(clip);actions[clip.name].play();actions[clip.name].setEffectiveWeight(clip.name==='Idle'?1:0);}
  let walkWeight=0,runWeight=0;const outfitVertices=outfit.reduce((n,o)=>n+o.geometry.attributes.position.count,0);
  // A shared skeleton allows seams and accessories to be batched without losing skinning.
  const batches=new Map();for(const mesh of outfit){if(mesh===skirt)continue;if(!batches.has(mesh.material))batches.set(mesh.material,[]);batches.get(mesh.material).push(mesh);}
  for(const [material,meshes] of batches){const geometry=mergeGeometries(meshes.map(m=>m.geometry),false);if(!geometry)throw new Error('Garment batch attributes differ');for(const mesh of meshes){root.remove(mesh);mesh.geometry.dispose();}skin(geometry,material);}
  for(const mesh of root.children){if(!mesh.isSkinnedMesh)continue;const a=mesh.geometry.attributes;for(let i=0;i<a.position.count;i++){if(!Number.isFinite(a.position.getX(i)+a.position.getY(i)+a.position.getZ(i)))throw new Error('Invalid garment position');const sum=a.skinWeight.getX(i)+a.skinWeight.getY(i)+a.skinWeight.getZ(i)+a.skinWeight.getW(i);if(Math.abs(sum-1)>.0001)throw new Error('Invalid garment skin weights');}}
  return {root,model,mixer,bones,vertices,outfitVertices,gloveTriangles,handPose:()=>naturalArms.snapshot(),motionState:()=>({...bodyMotion.snapshot(),combat:combatMotion?.snapshot()??null,lightBlade:lightBlade.visible}),update(dt,t,speed,grounded,fast,motion={}){
    contact.visible=grounded;const moving=speed>.1,blend=1-Math.exp(-dt*8);walkWeight=THREE.MathUtils.lerp(walkWeight,moving&&!fast&&grounded?1:0,blend);runWeight=THREE.MathUtils.lerp(runWeight,moving&&fast&&grounded?1:0,blend);
    actions.Idle?.setEffectiveWeight(Math.max(0,1-walkWeight-runWeight));actions.Walk?.setEffectiveWeight(walkWeight);actions.Run?.setEffectiveWeight(runWeight);actions.Walk?.setEffectiveTimeScale(Math.max(.6,speed/2.45));mixer.update(dt);const pose=bodyMotion.update(dt,grounded,motion),fight=combatMotion?.update(dt,speed,grounded,motion.combat??{},pose)??{};naturalArms.update(dt,speed,grounded,{...pose,...fight});
    const attack=motion.combat?.attack,melee=attack?.kind==='melee';lightBlade.visible=!diver&&melee&&attack.progress>.10&&attack.progress<.90;palmLight.visible=!diver&&attack?.kind==='bolt'&&attack.progress>.08&&attack.progress<.78;
    if(lightBlade.visible||palmLight.visible){
      root.updateMatrixWorld(true);const side=melee&&attack.sequence%2===0?'Left':'Right',hand=bones[boneIndex(side+'Hand')],finger=bones[boneIndex(side+'HandMiddle1')],wrist=root.worldToLocal(hand.getWorldPosition(new THREE.Vector3())),knuckle=root.worldToLocal(finger.getWorldPosition(new THREE.Vector3()));propDirection.subVectors(knuckle,wrist).normalize();lightBlade.position.copy(knuckle);lightBlade.quaternion.setFromUnitVectors(propUp,propDirection);palmLight.position.copy(knuckle).addScaledVector(propDirection,.05);
      const fade=Math.min(1,attack.progress/.15,(1-attack.progress)/.16);for(const child of lightBlade.children)if(child.material.transparent)child.material.opacity=fade;palmLight.material.opacity=fade;
    }
    const a=skirt.geometry.attributes.position;for(let i=0;i<a.count;i++){const y=skirtBase[i*3+1],amount=Math.max(0,(hip.y-y)/.72);a.setZ(i,skirtBase[i*3+2]+Math.sin(t*(moving?8:1.6)+skirtBase[i*3]*11)*.017*amount*(moving?2:1));}a.needsUpdate=true;
  }};
}
