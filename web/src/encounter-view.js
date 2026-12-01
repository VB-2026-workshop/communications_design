import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {illustratedMaterial} from './illustration.js';
export function createEncounterView(scene,combat){
  const root=new T.Group();root.name='Blackfeather_and_Light';scene.add(root);
  const dark=illustratedMaterial(new T.MeshStandardMaterial({color:0x151c24,roughness:.9,metalness:.15}),{wear:0,bands:.7,hatch:.25});
  const feather=new T.MeshStandardMaterial({color:0x26333b,roughness:.7,metalness:.3}),eye=new T.MeshBasicMaterial({color:0xff9a72});
  const enemies=combat.enemies.map((e,i)=>{
    const group=new T.Group();root.add(group);const body=new T.LatheGeometry([new T.Vector2(.03,.08),new T.Vector2(.23,.35),new T.Vector2(.32,.9),new T.Vector2(.19,1.35),new T.Vector2(.08,1.55)],24),head=new T.SphereGeometry(.20,16,12);head.translate(0,1.48,.02);const mesh=new T.Mesh(mergeGeometries([body,head]),dark);mesh.castShadow=true;group.add(mesh);
    const wings=[];for(const side of [-1,1]){const geometries=[];for(let j=0;j<7;j++){const g=new T.ConeGeometry(.085,.92-j*.055,4);g.translate(0,-.35,0);g.rotateZ(side*(.35+j*.19));g.translate(side*(.12+j*.043),1.12-j*.035,-.05-j*.025);geometries.push(g);}const wing=new T.Mesh(mergeGeometries(geometries),feather);group.add(wing);wings.push(wing);}
    const marks=new T.Group();for(const side of [-1,1]){const glow=new T.Mesh(new T.SphereGeometry(.035,6,6),eye);glow.position.set(side*.075,1.52,.19);marks.add(glow);}const beak=new T.Mesh(new T.ConeGeometry(.07,.25,4),feather);beak.rotation.x=Math.PI/2;beak.position.set(0,1.4,.26);marks.add(beak);group.add(marks);
    const warning=new T.Mesh(new T.RingGeometry(2.05,2.18,48),new T.MeshBasicMaterial({color:0xe77558,transparent:true,opacity:.65,side:T.DoubleSide,depthWrite:false}));warning.rotation.x=-Math.PI/2;warning.position.y=.04;group.add(warning);return {group,wings,warning,mesh,i};
  });
  const c=document.createElement('canvas');c.width=c.height=32;const ctx=c.getContext('2d'),gradient=ctx.createRadialGradient(16,16,0,16,16,16);gradient.addColorStop(0,'#fff');gradient.addColorStop(.25,'#fff');gradient.addColorStop(1,'#ffffff00');ctx.fillStyle=gradient;ctx.fillRect(0,0,32,32);
  const count=220,positions=new Float32Array(count*3),colors=new Float32Array(count*3),particles=Array.from({length:count},()=>({life:0}));positions.fill(-10000);
  const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.BufferAttribute(positions,3));geometry.setAttribute('color',new T.BufferAttribute(colors,3));const points=new T.Points(geometry,new T.PointsMaterial({map:new T.CanvasTexture(c),size:.12,vertexColors:true,transparent:true,blending:T.AdditiveBlending,depthWrite:false}));points.frustumCulled=false;root.add(points);let cursor=0;
  const ribbonPositions=[],ribbonColors=[],ribbonIndices=[];for(let i=0;i<=40;i++){const t=i/40,a=t*Math.PI*1.35,width=Math.sin(t*Math.PI)*.36;for(const side of [0,1]){const radius=1.45+side*width;ribbonPositions.push(Math.cos(a)*radius,Math.sin(a)*radius,0);ribbonColors.push(1,side?.61:.96,side?.22:.79);}if(i<40){const j=i*2;ribbonIndices.push(j,j+1,j+2,j+1,j+3,j+2);}}
  const ribbon=new T.BufferGeometry();ribbon.setAttribute('position',new T.Float32BufferAttribute(ribbonPositions,3));ribbon.setAttribute('color',new T.Float32BufferAttribute(ribbonColors,3));ribbon.setIndex(ribbonIndices);
  const arcs=Array.from({length:3},()=>{const mesh=new T.Mesh(ribbon,new T.MeshBasicMaterial({vertexColors:true,transparent:true,side:T.DoubleSide,blending:T.AdditiveBlending,depthWrite:false}));mesh.rotation.x=Math.PI/2;mesh.visible=false;root.add(mesh);return {mesh,life:0};});
  const rings=Array.from({length:5},()=>{const mesh=new T.Mesh(new T.RingGeometry(.9,1,40),new T.MeshBasicMaterial({color:0x95dfe1,transparent:true,side:T.DoubleSide,depthWrite:false}));mesh.rotation.x=-Math.PI/2;mesh.visible=false;root.add(mesh);return {mesh,life:0};});
  const bolts=Array.from({length:5},()=>{const mesh=new T.Mesh(new T.SphereGeometry(.13,10,8),new T.MeshBasicMaterial({color:0x9ee8e7}));mesh.visible=false;root.add(mesh);return mesh;});
  const star=document.createElement('canvas');star.width=star.height=128;const st=star.getContext('2d');st.translate(64,64);st.fillStyle='#fff4d2';st.beginPath();for(let i=0;i<16;i++){const a=i*Math.PI/8,r=i%2?10:56;st.lineTo(Math.cos(a)*r,Math.sin(a)*r);}st.closePath();st.fill();const starTexture=new T.CanvasTexture(star);
  const flashes=Array.from({length:5},()=>{const mesh=new T.Mesh(new T.PlaneGeometry(1.15,1.15),new T.MeshBasicMaterial({map:starTexture,transparent:true,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide}));mesh.visible=false;root.add(mesh);return {mesh,life:0};});
  let trauma=0;
  function burst(x,y,z,n=18,color=0xffcc80,power=2){const col=new T.Color(color);for(let j=0;j<n;j++){const i=cursor++%count,a=j*2.399963,up=(j%7)/7+.1;particles[i]={x,y,z,vx:Math.cos(a)*power,vy:up*power,vz:Math.sin(a)*power,life:.3+(j%6)*.065,total:.7,r:col.r,g:col.g,b:col.b};}}
  function ring(event,color=0x96d9d6){const r=rings.find(r=>r.life<=0)??rings[0];r.life=.5;r.mesh.position.set(event.x,event.y,event.z);r.mesh.material.color.set(color);r.mesh.visible=true;}
  return {
    event(e){
      if(e.type==='slash'){const a=arcs.find(a=>a.life<=0)??arcs[0];a.life=.3;a.yaw=e.yaw;a.direction=e.sequence%2?1:-1;a.mesh.position.set(e.x+Math.sin(e.yaw)*.55,e.y,e.z+Math.cos(e.yaw)*.55);a.mesh.visible=true;burst(e.x,e.y,e.z,8);}
      if(['hit','cast','spark','dodge'].includes(e.type)){burst(e.x,e.y,e.z,e.type==='hit'?26:12,e.type==='dodge'?0x9ed8d5:0xffd191,2);if(e.type==='cast'||e.type==='dodge')ring(e);}
      if(e.type==='hit'){const flash=flashes.find(f=>f.life<=0)??flashes[0];flash.life=.17;flash.mesh.position.set(e.x,e.y,e.z);flash.mesh.visible=true;ring({...e,y:e.y-1.04},0xe2c591);}
      if(e.type==='dissolve'){burst(e.x,e.y,e.z,48,0x829aa4,3.3);burst(e.x,e.y,e.z,24,0xffd18b,2);ring({...e,y:e.y-.9});}
      if(e.type==='enemyStrike')ring(e,0xef8862);
      if(e.type==='hurt')trauma=.22;
    },
    get trauma(){return trauma;},
    update(dt,t,player,enabled,camera){
      trauma=Math.max(0,trauma-dt);
      for(let i=0;i<enemies.length;i++){const v=enemies[i],e=combat.enemies[i];v.group.visible=enabled&&e.hp>0;if(!v.group.visible)continue;v.group.position.set(e.x,e.y+Math.sin(t*2+i)*.075,e.z);v.group.rotation.y=Math.atan2(player.x-e.x,player.z-e.z);v.wings[0].rotation.z=-.05-Math.sin(t*4+i)*.18;v.wings[1].rotation.z=.05+Math.sin(t*4+i)*.18;v.warning.visible=e.phase==='windup';v.warning.scale.setScalar(e.phase==='windup'?1-(e.timer/.8)*.3:1);v.mesh.material=e.flash>0?eye:dark;}
      for(let i=0;i<count;i++){const p=particles[i];p.life-=dt;if(p.life>0){p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;p.vy-=dt*2;positions[i*3]=p.x;positions[i*3+1]=p.y;positions[i*3+2]=p.z;const f=Math.min(1,p.life/.35);colors[i*3]=p.r*f;colors[i*3+1]=p.g*f;colors[i*3+2]=p.b*f;}else positions[i*3+1]=-10000;}
      geometry.attributes.position.needsUpdate=true;geometry.attributes.color.needsUpdate=true;
      for(const a of arcs){a.life-=dt;a.mesh.visible=a.life>0;if(a.life>0){a.mesh.rotation.set(Math.PI/2,0,-a.yaw+a.direction*(1-a.life/.3)*1.8);a.mesh.material.opacity=a.life/.3;a.mesh.scale.setScalar(1+(1-a.life/.3)*.4);}}
      for(const r of rings){r.life-=dt;r.mesh.visible=r.life>0;if(r.life>0){r.mesh.scale.setScalar(.4+(1-r.life/.5)*2.1);r.mesh.material.opacity=r.life/.5*.55;}}
      for(const f of flashes){f.life-=dt;f.mesh.visible=f.life>0;if(f.life>0){if(camera)f.mesh.quaternion.copy(camera.quaternion);f.mesh.scale.setScalar(.6+f.life/.17);f.mesh.material.opacity=f.life/.17;}}
      for(let i=0;i<bolts.length;i++){const b=combat.projectiles[i];bolts[i].visible=!!b;if(b)bolts[i].position.set(b.x,b.y,b.z);}
    }
  };
}
