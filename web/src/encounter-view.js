import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {illustratedMaterial} from './illustration.js';
import {createRavenFigure} from './raven-figure.js';

const CAP={particles:640,streaks:64,feathers:48,arcs:6,rings:8,flashes:6};
export function createEncounterView(scene,combat){
  const root=new T.Group();root.name='Blackfeather_and_Light';scene.add(root);
  const standard=(color,roughness,metalness=0)=>illustratedMaterial(new T.MeshStandardMaterial({color,roughness,metalness,side:T.DoubleSide}),{wear:.18,bands:.65,hatch:.16});
  const enemies=combat.enemies.map((e,i)=>{
    const materials={cloth:standard(0x252d37,.94),leather:standard(0x4a342c,.8),metal:standard(0x62564c,.48,.65),horn:standard(0x20252c,.55,.18),lens:new T.MeshStandardMaterial({color:0x152a32,roughness:.2,metalness:.7,emissive:0x8b6340,emissiveIntensity:.12}),plumage:standard(0x65717d,.72,.16)};
    materials.plumage.vertexColors=true;
    const figure=createRavenFigure(T,mergeGeometries,materials);root.add(figure.root);
    const warning=new T.Mesh(new T.RingGeometry(2.05,2.13,64),new T.MeshBasicMaterial({color:0xe77558,transparent:true,opacity:.65,side:T.DoubleSide,depthWrite:false}));warning.rotation.x=-Math.PI/2;warning.position.y=.045;figure.root.add(warning);
    const wedgePositions=[0,.055,0],wedgeIndices=[];for(let j=0;j<=32;j++){const a=-1.18+j/32*2.36;wedgePositions.push(Math.sin(a)*2.6,.055,Math.cos(a)*2.6);if(j)wedgeIndices.push(0,j,j+1);}
    const wedgeGeometry=new T.BufferGeometry();wedgeGeometry.setAttribute('position',new T.Float32BufferAttribute(wedgePositions,3));wedgeGeometry.setIndex(wedgeIndices);
    const cone=new T.Mesh(wedgeGeometry,new T.MeshBasicMaterial({color:0xf09a70,transparent:true,opacity:.15,side:T.DoubleSide,depthWrite:false}));figure.root.add(cone);
    const lane=new T.Mesh(new T.BoxGeometry(1.05,.012,1),new T.MeshBasicMaterial({color:0xe46b51,transparent:true,opacity:.2,depthWrite:false}));lane.position.y=.055;figure.root.add(lane);
    const arrows=[];for(let j=0;j<4;j++){const g=new T.ConeGeometry(.18,.48,3);g.rotateX(Math.PI/2);g.scale(1,.03,1);g.translate(0,.07,1+j*1.25);arrows.push(g);}
    const chevrons=new T.Mesh(mergeGeometries(arrows),new T.MeshBasicMaterial({color:0xff9875,transparent:true,opacity:.8,depthWrite:false}));figure.root.add(chevrons);arrows.forEach(g=>g.dispose());
    const fanGeometries=[];for(const a of [-.17,0,.17]){const g=new T.BoxGeometry(.035,.012,11.5);g.translate(0,.055,5.9);g.rotateY(a);fanGeometries.push(g);}
    const fan=new T.Mesh(mergeGeometries(fanGeometries),new T.MeshBasicMaterial({color:0xb699da,transparent:true,opacity:.65,depthWrite:false}));figure.root.add(fan);fanGeometries.forEach(g=>g.dispose());
    const health=new T.Group();health.position.y=2.43;figure.root.add(health);
    const back=new T.Mesh(new T.PlaneGeometry(1.02,.075),new T.MeshBasicMaterial({color:0x16252b,depthWrite:false})),fill=new T.Mesh(new T.PlaneGeometry(.96,.038),new T.MeshBasicMaterial({color:i===2?0xb3a1cb:0xc58a6b,depthWrite:false}));fill.position.z=.005;health.add(back,fill);
    const label=document.createElement('canvas');label.width=256;label.height=48;const context=label.getContext('2d');context.font='24px Microsoft JhengHei, sans-serif';context.fillStyle='#d8cdb5';context.textAlign='center';context.fillText(e.name+' · '+['連爪','突進','黑羽'][i],128,31);
    const title=new T.Mesh(new T.PlaneGeometry(1.5,.28),new T.MeshBasicMaterial({map:new T.CanvasTexture(label),transparent:true,depthWrite:false}));title.position.y=.2;health.add(title);
    figure.root.visible=false;return {figure,warning,cone,lane,chevrons,fan,health,fill,i,death:0,trail:0};
  });
  let quality='high',density=1,cursor=0,streakCursor=0,ashCursor=0,trauma=0,lightLife=0,trailTick=0;
  const reducedMotion=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches??false;
  const positions=new Float32Array(CAP.particles*3),colors=new Float32Array(CAP.particles*3),sizes=new Float32Array(CAP.particles),lifetimes=new Float32Array(CAP.particles);
  const particles=Array.from({length:CAP.particles},()=>({life:0}));positions.fill(-10000);
  const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.BufferAttribute(positions,3));geometry.setAttribute('color',new T.BufferAttribute(colors,3));geometry.setAttribute('size',new T.BufferAttribute(sizes,1));geometry.setAttribute('fade',new T.BufferAttribute(lifetimes,1));
  // Three r180 custom_attributes_points approach, retaining depth occlusion.
  const points=new T.Points(geometry,new T.ShaderMaterial({
    uniforms:{pixelScale:{value:500}},vertexColors:true,transparent:true,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false,
    vertexShader:`attribute float size;attribute float fade;uniform float pixelScale;varying vec3 vColor;varying float vFade;void main(){vec4 mv=modelViewMatrix*vec4(position,1.);vColor=color;vFade=fade;gl_PointSize=clamp(size*pixelScale/max(.1,-mv.z),1.,64.);gl_Position=projectionMatrix*mv;}`,
    fragmentShader:`varying vec3 vColor;varying float vFade;void main(){vec2 p=gl_PointCoord-.5;float r=length(p)*2.;float glow=pow(max(0.,1.-r),2.);float core=1.-smoothstep(0.,.24,r);float a=(glow*.7+core)*vFade;if(a<.01)discard;gl_FragColor=vec4(vColor*(1.+core),a);}`
  }));points.frustumCulled=false;root.add(points);
  const dummy=new T.Object3D(),up=new T.Vector3(0,1,0),direction=new T.Vector3();
  function instancedPool(g,material,count){const mesh=new T.InstancedMesh(g,material,count);mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.frustumCulled=false;root.add(mesh);for(let i=0;i<count;i++){dummy.position.set(0,-10000,0);dummy.scale.setScalar(0);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);}return {mesh,items:Array.from({length:count},()=>({life:0}))};}
  const streaks=instancedPool(new T.PlaneGeometry(.024,1),new T.MeshBasicMaterial({color:0xffffff,side:T.DoubleSide,transparent:true,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false}),CAP.streaks);
  const ash=instancedPool(enemies[0].figure.feathers.geometry,new T.MeshStandardMaterial({color:0x455364,roughness:.65,metalness:.15,side:T.DoubleSide,transparent:true,opacity:.8}),CAP.feathers);
  const rp=[],rc=[],ri=[];
  for(let i=0;i<=48;i++){
    const t=i/48,a=(t*.74-.37)*Math.PI,width=Math.sin(t*Math.PI)*.42;
    for(let edge=0;edge<3;edge++){const radius=1.75+edge*width*.5;rp.push(Math.sin(a)*radius,Math.cos(a)*radius,0);rc.push(edge===1?3.5:1.4,edge===1?2.7:.65,edge===1?1.25:.16);}
    if(i<48)for(let edge=0;edge<2;edge++){const j=i*3+edge;ri.push(j,j+1,j+3,j+1,j+4,j+3);}
  }
  const ribbon=new T.BufferGeometry();ribbon.setAttribute('position',new T.Float32BufferAttribute(rp,3));ribbon.setAttribute('color',new T.Float32BufferAttribute(rc,3));ribbon.setIndex(ri);
  const arcs=Array.from({length:CAP.arcs},()=>{const group=new T.Group(),mat=new T.MeshBasicMaterial({vertexColors:true,transparent:true,side:T.DoubleSide,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false});const mesh=new T.Mesh(ribbon,mat);group.add(mesh);root.add(group);group.visible=false;return {group,mesh,life:0,total:.36};});
  const ringGeometry=new T.RingGeometry(.93,1,64),rings=Array.from({length:CAP.rings},()=>{const mesh=new T.Mesh(ringGeometry,new T.MeshBasicMaterial({transparent:true,side:T.DoubleSide,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false}));mesh.rotation.x=-Math.PI/2;mesh.visible=false;root.add(mesh);return {mesh,life:0};});
  const flashes=Array.from({length:CAP.flashes},()=>{const mesh=new T.Mesh(new T.PlaneGeometry(1,1),new T.ShaderMaterial({transparent:true,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false,uniforms:{fade:{value:1},tint:{value:new T.Color(3,2.1,.9)}},vertexShader:`varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,fragmentShader:`varying vec2 vUv;uniform float fade;uniform vec3 tint;void main(){vec2 p=(vUv-.5)*2.;float r=length(p),a=atan(p.y,p.x);float star=pow(abs(cos(a*4.)),14.)*exp(-r*4.)+exp(-r*14.);float cut=1.-smoothstep(.3,1.,r);gl_FragColor=vec4(tint,min(.9,star*cut*fade));}`}));mesh.visible=false;root.add(mesh);return {mesh,life:0};});
  const bolts=Array.from({length:5},()=>{const mesh=new T.Mesh(new T.SphereGeometry(.10,10,8),new T.MeshBasicMaterial({color:new T.Color(2,3.2,3.4),toneMapped:false}));mesh.visible=false;root.add(mesh);return mesh;});
  const hostileGeometry=new T.ConeGeometry(.11,.65,4),hostileMaterial=new T.MeshStandardMaterial({color:0x171326,emissive:0x9270bf,emissiveIntensity:1.1,metalness:.4,roughness:.4});
  const hostileBolts=Array.from({length:12},()=>{const mesh=new T.Mesh(hostileGeometry,hostileMaterial);mesh.visible=false;root.add(mesh);return mesh;});
  const flashLight=new T.PointLight(0xffd69b,0,5,2);root.add(flashLight);
  const shield=new T.Group();shield.add(new T.Mesh(new T.RingGeometry(.49,.54,48),new T.MeshBasicMaterial({color:0x91e1e9,transparent:true,opacity:.7,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending})),new T.Mesh(new T.CircleGeometry(.49,32),new T.MeshBasicMaterial({color:0x74aeb7,transparent:true,opacity:.13,side:T.DoubleSide,depthWrite:false})));shield.visible=false;root.add(shield);
  const available=pool=>pool.find(p=>p.life<=0)??pool.reduce((a,b)=>a.life<b.life?a:b);
  function burst(x,y,z,n,color=0xffcd83,power=3){
    const col=new T.Color(color);n=Math.ceil(n*density);
    for(let j=0;j<n;j++){const i=cursor++%CAP.particles,a=j*2.399963+cursor*.07,u=(j%11)/11,life=.28+(j%8)*.065;Object.assign(particles[i],{x,y,z,vx:Math.cos(a)*power*(.3+u),vy:(u-.1)*power,vz:Math.sin(a)*power*(.3+u),life,total:life,r:col.r*2.4,g:col.g*2.4,b:col.b*2.4,size:.055+(j%4)*.032});}
  }
  function sparks(e,n=16,color=0xffc075){const col=new T.Color(color).multiplyScalar(2.5);for(let j=0;j<Math.ceil(n*density);j++){const i=streakCursor++%CAP.streaks,a=j*2.399963,life=.22+(j%4)*.08;Object.assign(streaks.items[i],{x:e.x,y:e.y,z:e.z,vx:Math.cos(a)*(2+j%3),vy:1.5+j%5,vz:Math.sin(a)*(2+j%3),life,total:life});streaks.mesh.setColorAt(i,col);}if(streaks.mesh.instanceColor)streaks.mesh.instanceColor.needsUpdate=true;}
  function ring(e,color=0x9fefef,radius=2.3,life=.5){const r=available(rings);r.life=r.total=life;r.radius=radius;r.mesh.position.set(e.x,e.y,e.z);r.mesh.material.color.set(color).multiplyScalar(1.65);}
  function impact(e,scale=1,color=0xffd18b){const f=available(flashes);f.life=f.total=reducedMotion?.13:.21;f.scale=scale;f.mesh.material.uniforms.tint.value.set(color).multiplyScalar(3);f.mesh.position.set(e.x,e.y,e.z);if(!reducedMotion){flashLight.position.copy(f.mesh.position);flashLight.color.set(color);lightLife=.16;}}
  function slash(e,color){const a=available(arcs);a.life=a.total=.36;a.direction=e.sequence%2?1:-1;a.group.position.set(e.x+Math.sin(e.yaw)*.45,e.y,e.z+Math.cos(e.yaw)*.45);a.group.rotation.y=e.yaw;a.mesh.material.color.set(color??0xffffff);}
  function dissolve(e){const v=enemies[e.id];if(v)v.death=.7;for(let j=0;j<Math.ceil(20*density);j++){const i=ashCursor++%CAP.feathers,a=j*2.3999;Object.assign(ash.items[i],{x:e.x+Math.cos(a)*.3,y:e.y+(j%5)*.13,z:e.z+Math.sin(a)*.3,vx:Math.cos(a)*(1+j%3),vy:1.3+j%3*.5,vz:Math.sin(a)*(1+j%3),life:1.1+j%4*.13,total:1.5,rotation:j*3,scale:.4+j%3*.12});}burst(e.x,e.y,e.z,70,0x9bb6ca,3.7);sparks(e,18);ring({...e,y:e.y-.94},0x9ad2d6,3,.65);impact(e,2.5);}
  let stats={};
  return {
    setQuality(value){quality=value;density=value==='low'?.4:value==='medium'?.7:1;},
    event(e){
      if(e.type==='slash'){slash(e);burst(e.x,e.y,e.z,e.heavy?36:18,0xffd18b,e.heavy?3.5:2.8);if(e.heavy){ring({...e,y:e.y-1.04},0xffd18b,2.6,.4);impact(e,1.4);}}
      if(e.type==='block'){sparks(e,e.perfect?24:10,0xa9efff);impact(e,e.perfect?1.8:.8,0xb5f5ff);if(e.perfect)ring({...e,y:e.y-1.04},0xa9efff,2,.4);}
      if(e.type==='hit'){burst(e.x,e.y,e.z,52);sparks(e,22);impact(e,1.8);ring({...e,y:e.y-1.04},0xffcb7a,1.6,.36);}
      if(e.type==='cast'){burst(e.x,e.y,e.z,26,0x9ee9ef,2.2);impact(e,.9);ring(e,0x95ecef,1.0,.28);}
      if(e.type==='spark'){burst(e.x,e.y,e.z,24);sparks(e,10);impact(e,1.1);}
      if(e.type==='dodge'){burst(e.x,e.y,e.z,32,0x9ed8d5,1.8);ring({...e,y:e.y-.34},0x9be6e8,1.5,.33);}
      if(e.type==='dissolve')dissolve(e);
      if(e.type==='enemyStrike'){ring({...e,y:e.y-.14},0xf56e48,e.kind==='lunge'?1.4:2.6,.32);if(e.kind!=='lunge')slash({...e,y:e.y+.85,sequence:e.sequence??1},0xf17262);burst(e.x,e.y+.7,e.z,22,0xea6b4a,2.5);}
      if(e.type==='enemyCast'){burst(e.x,e.y,e.z,24,0xae8bdb,2.4);impact(e,.7,0xc4a4ea);}
      if(e.type==='enemySpark')burst(e.x,e.y,e.z,12,0xae8bdb,1.8);
      if(e.type==='evade'){burst(e.x,e.y+.5,e.z,34,0xb6f3ea,2);ring(e,0xa4e6dd,1.5,.4);}
      if(e.type==='interrupt'){sparks(e,12,0xaee2e4);impact(e,.8,0xb9ede8);}
      if(e.type==='hurt'){trauma=reducedMotion?.1:.28;burst(e.x,e.y,e.z,28,0xf09668,2.2);impact(e,1.2,0xff805d);}
    },
    get trauma(){return trauma;},
    snapshot(){return {design:'raven-wanderer',feathersPerEnemy:156,quality,reducedMotion,capacity:CAP,...stats};},
    update(dt,t,player,enabled,camera){
      const guarding=combat.guarding;shield.visible=!!guarding;if(guarding){shield.position.set(player.x+Math.sin(guarding.yaw)*.65,player.y+1.25,player.z+Math.cos(guarding.yaw)*.65);shield.rotation.y=guarding.yaw;shield.scale.setScalar(.92+Math.sin(t*9)*.035);shield.children[0].material.opacity=.25+guarding.remaining/1.1*.45;}
      trauma=Math.max(0,trauma-dt);points.material.uniforms.pixelScale.value=(globalThis.innerHeight??900)*.5;
      let visibleEnemies=0;for(let i=0;i<enemies.length;i++){
        const v=enemies[i],e=combat.enemies[i];v.death=Math.max(0,v.death-dt);v.figure.root.visible=(enabled&&e.hp>0)||v.death>0;if(!v.figure.root.visible)continue;visibleEnemies++;
        v.figure.update(dt,t,e,player);const fade=e.hp>0?1:v.death/.7;
        for(const m of Object.values(v.figure.materials)){m.transparent=fade<1;m.opacity=fade;}
        v.figure.root.scale.setScalar(1-(1-fade)*.12);
        const anticipating=e.hp>0&&['windup','comboWindup'].includes(e.phase),charge=Math.max(0,1-e.timer/e.duration);
        v.warning.visible=anticipating&&e.attack==='claw';v.cone.visible=v.warning.visible;v.lane.visible=v.chevrons.visible=anticipating&&e.attack==='lunge';v.fan.visible=anticipating&&e.attack==='feather';
        v.warning.scale.setScalar(.92+charge*.08);v.warning.material.opacity=.3+charge*.5;v.cone.material.opacity=.08+charge*.14;
        const length=e.telegraphLength??6.1;v.lane.scale.z=length;v.lane.position.z=length/2+.25;v.lane.material.opacity=.1+charge*.2;
        v.health.visible=e.hp>0;if(camera)v.health.quaternion.copy(v.figure.root.quaternion).invert().multiply(camera.quaternion);const hp=e.hp/e.maxHp;v.fill.scale.x=hp;v.fill.position.x=-(1-hp)*.48;
        v.figure.materials.lens.emissive.set(e.attack==='feather'?0x9272bd:0xb26947);
        v.trail+=dt;if(e.phase==='lunge'&&v.trail>.065){burst(e.x,e.y+.6,e.z,5,0x8d91b5,.8);v.trail=0;}
      }
      let liveParticles=0;for(let i=0;i<CAP.particles;i++){
        const p=particles[i];p.life-=dt;if(p.life>0){liveParticles++;p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;p.vy-=dt*3.2;positions[i*3]=p.x;positions[i*3+1]=p.y;positions[i*3+2]=p.z;colors[i*3]=p.r;colors[i*3+1]=p.g;colors[i*3+2]=p.b;sizes[i]=p.size;lifetimes[i]=Math.min(1,p.life/.18);}else{lifetimes[i]=0;sizes[i]=0;}
      }
      for(const a of Object.values(geometry.attributes))a.needsUpdate=true;
      function updateInstances(pool,isAsh){let live=0;for(let i=0;i<pool.items.length;i++){
        const p=pool.items[i];p.life-=dt;if(p.life>0){live++;p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;p.vy-=dt*(isAsh?1.4:8);dummy.position.set(p.x,p.y,p.z);const f=Math.min(1,p.life/.2);
          if(isAsh){p.rotation+=dt*3;dummy.rotation.set(p.rotation,p.rotation*.7,p.rotation*.4);dummy.scale.setScalar(p.scale*f);}else{direction.set(p.vx,p.vy,p.vz).normalize();dummy.quaternion.setFromUnitVectors(up,direction);dummy.scale.set(f,Math.min(.8,Math.hypot(p.vx,p.vy,p.vz)*.065)*f,1);}
        }else{dummy.position.set(0,-10000,0);dummy.scale.setScalar(0);}dummy.updateMatrix();pool.mesh.setMatrixAt(i,dummy.matrix);
      }pool.mesh.instanceMatrix.needsUpdate=true;pool.mesh.visible=live>0;return live;}
      const liveStreaks=updateInstances(streaks,false),liveFeathers=updateInstances(ash,true);
      for(const a of arcs){a.life=Math.max(0,a.life-dt);a.group.visible=a.life>0;if(a.life){const p=1-a.life/a.total;a.mesh.rotation.set(Math.PI/2-.28*a.direction,0,a.direction*(p*.5-.25));a.mesh.material.opacity=Math.sin(Math.PI*Math.sqrt(p))*.85;a.mesh.scale.setScalar(.72+p*.6);}}
      for(const r of rings){r.life=Math.max(0,r.life-dt);r.mesh.visible=r.life>0;if(r.life){const p=1-r.life/r.total;r.mesh.scale.setScalar(.2+p*r.radius);r.mesh.material.opacity=(1-p)*.75;}}
      for(const f of flashes){f.life=Math.max(0,f.life-dt);f.mesh.visible=f.life>0;if(f.life){if(camera)f.mesh.quaternion.copy(camera.quaternion);f.mesh.scale.setScalar(f.scale*(.6+f.life/f.total*.4));f.mesh.material.uniforms.fade.value=f.life/f.total;}}
      trailTick+=dt;for(let i=0;i<bolts.length;i++){const b=combat.projectiles[i];bolts[i].visible=!!b;if(b){bolts[i].position.set(b.x,b.y,b.z);if(trailTick>.035)burst(b.x,b.y,b.z,4,0x9de8ed,.45);}}
      for(let i=0;i<hostileBolts.length;i++){const b=combat.enemyProjectiles[i],mesh=hostileBolts[i];mesh.visible=!!b;if(b){mesh.position.set(b.x,b.y,b.z);direction.set(b.dx,0,b.dz);mesh.quaternion.setFromUnitVectors(up,direction);if(trailTick>.035)burst(b.x,b.y,b.z,2,0x9a7bb9,.25);}}
      if(trailTick>.035)trailTick=0;lightLife=Math.max(0,lightLife-dt);flashLight.intensity=quality==='low'?0:Math.sin(lightLife/.16*Math.PI)*12;
      stats={visibleEnemies,enemyBolts:combat.enemyProjectiles.length,particles:liveParticles,streaks:liveStreaks,looseFeathers:liveFeathers,arcs:arcs.filter(a=>a.life>0).length,rings:rings.filter(a=>a.life>0).length,flashes:flashes.filter(a=>a.life>0).length};
    }
  };
}
