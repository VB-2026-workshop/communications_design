import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {illustratedMaterial} from './illustration.js';
import {mazePlan,mazeRoute,RAMPS,ARENA,KEEPER,ARCHIVE} from './dungeon-layout.js';
export function createDepthWorld(scene,world){
  function districtPalette(level){const palette={...world.materials},colors=level===1?{floor:0x626969,green:0x667171,tan:0x848078,rust:0x71635b,dark:0x2b383e,iron:0x596367,wood:0x5c5b51}:{floor:0x434e57,green:0x4f5b65,tan:0x62696c,rust:0x59575b,dark:0x202c36,iron:0x465761,wood:0x454b50};for(const [key,color]of Object.entries(colors)){palette[key]=illustratedMaterial(world.materials[key].clone(),{scale:.8,wear:.13,hatch:.16,bands:.4});palette[key].color.set(color);}for(const key of ['warm','pale']){palette[key]=world.materials[key].clone();palette[key].emissiveIntensity=level===1?.65:.38;palette[key].color.set(level===1?0xbab09b:0x889da4);}return palette;}
  let m=districtPalette(1);const group=new T.Group();group.name='Unlocked_Undercity';scene.add(group);
  const gates=[],plans=[],mapFloors=[];let maze=false,deep=false;
  const glow=new T.MeshStandardMaterial({color:0xe7ba70,emissive:0xc58e37,emissiveIntensity:1.1,roughness:.6}),blue=new T.MeshStandardMaterial({color:0x80c7c4,emissive:0x3d9c9f,emissiveIntensity:1.2});
  const buckets=new Map(),boxGeo=new T.BoxGeometry(1,1,1);
  function part(geometry,material,x,y,z,sx=1,sy=1,sz=1,rx=0,ry=0){const matrix=new T.Matrix4().compose(new T.Vector3(x,y,z),new T.Quaternion().setFromEuler(new T.Euler(rx,ry,0)),new T.Vector3(sx,sy,sz));const g=geometry.clone().applyMatrix4(matrix);if(!buckets.has(material))buckets.set(material,[]);buckets.get(material).push(g);}
  const box=(x,y,z,w,h,d,mat=m.dark,ry=0)=>part(boxGeo,mat,x,y,z,w,h,d,0,ry);
  function flush(){for(const [material,geometries]of buckets){const mesh=new T.Mesh(mergeGeometries(geometries),material);mesh.receiveShadow=true;mesh.castShadow=material!==glow&&material!==blue;group.add(mesh);geometries.forEach(g=>g.dispose());}buckets.clear();}
  function solid(b,mat=m.green){world.obstacles.push(b);box((b.minX+b.maxX)/2,(b.minY+b.maxY)/2,(b.minZ+b.maxZ)/2,b.maxX-b.minX,b.maxY-b.minY,b.maxZ-b.minZ,mat);}
  function floor(s){world.surfaces.push(s);mapFloors.push(s);box((s.minX+s.maxX)/2,s.height-.16,(s.minZ+s.maxZ)/2,s.maxX-s.minX,.32,s.maxZ-s.minZ,m.floor);}
  function sign(text,x,y,z,color='#edc98f',ry=0,width=4.2){
    const canvas=document.createElement('canvas');canvas.width=768;canvas.height=192;const ctx=canvas.getContext('2d');const draw=label=>{ctx.fillStyle='#172f32';ctx.fillRect(0,0,768,192);ctx.strokeStyle=color;ctx.lineWidth=3;ctx.strokeRect(10,10,748,172);ctx.font='32px Microsoft JhengHei,sans-serif';ctx.fillStyle=color;ctx.textAlign='center';ctx.fillText(label,384,108);};draw(text);const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;const mesh=new T.Mesh(new T.PlaneGeometry(width,1.05),new T.MeshStandardMaterial({map:texture,emissiveMap:texture,emissive:0xffffff,emissiveIntensity:.45,roughness:.8}));mesh.position.set(x,y,z);mesh.rotation.y=ry;mesh.setLabel=label=>{draw(label);texture.needsUpdate=true;};group.add(mesh);return mesh;
  }
  function gate(z,y,label){
    const holder=new T.Group();holder.position.set(0,y,z);group.add(holder);const panel=new T.Mesh(new T.BoxGeometry(5.9,4.5,.34),m.green);panel.position.y=2.25;holder.add(panel);
    for(let i=0;i<9;i++){const rib=new T.Mesh(new T.BoxGeometry(5.85,.06,.42),m.iron);rib.position.set(0,.3+i*.48,0);holder.add(rib);}
    for(const x of [-3.25,3.25])box(x,y+2.35,z,.5,4.7,.75,m.dark);box(0,y+4.65,z,7,.3,.8,m.dark);
    const placard=sign(label,0,y+5.35,z+.45);const obstacle={minX:-3.1,maxX:3.1,minZ:z-.23,maxZ:z+.23,minY:y,maxY:y+4.5};world.obstacles.push(obstacle);
    const item={holder,obstacle,placard,y,open:false,t:0};gates.push(item);return item;
  }
  function ramp(s){world.surfaces.push(s);mapFloors.push(s);const r=s.ramp,length=Math.abs(r.z1-r.z0),slope=Math.atan2(r.y0-r.y1,length);part(boxGeo,m.floor,0,(r.y0+r.y1)/2-.13,(r.z0+r.z1)/2,6,.26,Math.hypot(length,r.y1-r.y0),-slope);
    for(const x of [-3.25,3.25]){const b={minX:x-.18,maxX:x+.18,minZ:s.minZ,maxZ:s.maxZ,minY:r.y1-.3,maxY:r.y0+4};solid(b,m.tan);}
    for(let i=0;i<=12;i++){const t=i/12;box(0,r.y0+(r.y1-r.y0)*t+.025,r.z0+(r.z1-r.z0)*t,1.4,.025,.07,glow);}
  }
  function route(points){for(let i=1;i<points.length;i++){const a=points[i-1],b=points[i],distance=Math.hypot(b.x-a.x,b.z-a.z),n=Math.max(1,Math.floor(distance/2.5));for(let j=0;j<n;j++){const t=(j+.5)/n;box(a.x+(b.x-a.x)*t,a.y+.03,a.z+(b.z-a.z)*t,.14,.025,.8,glow,Math.atan2(b.x-a.x,b.z-a.z));}}}
  function streetFacade(b,index,plan){
    const cx=(b.minX+b.maxX)/2,cz=(b.minZ+b.maxZ)/2,n=plan.nodes.reduce((a,v)=>Math.hypot(a.x-cx,a.z-cz)<Math.hypot(v.x-cx,v.z-cz)?a:v),nx=Math.round((n.x-cx)/3),nz=Math.round((n.z-cz)/3),tx=nz,tz=-nx,ry=Math.atan2(nx,nz),y=plan.y,levels=2+(index%3===0?1:0);
    const facade=(u,yy,d,w,h,thick,mat=m.green)=>box(cx+tx*u+nx*d,yy,cz+tz*u+nz*d,w,h,thick,mat,ry);
    // Ground-floor shutters and recessed doors; upper floors keep the path a city street.
    facade(0,y+1.4,.23,4.5,2.65,.12,m.dark);facade(0,y+1.35,.32,3.95,2.3,.06,m.iron);
    for(let j=0;j<12;j++)facade(0,y+.32+j*.18,.37,4,.025,.045,j%4?m.dark:m.rust);
    facade(-2.5,y+1.25,.26,.82,2.5,.15,m.dark);facade(-2.5,y+1.2,.36,.63,2.2,.05,m.wood);facade(-2.3,y+1.17,.41,.06,.12,.035,m.iron);
    facade(0,y+2.91,.55,5.4,.1,.9,m.rust);facade(0,y+3.33,.25,5.6,.45,.08,m.tan);
    if(index%9===0){const labels=plan.level===1?['舊潮藥房 · CLOSED','水道換氣所','沉鐘舊街 · RESIDENTS']:['灰井公寓 · SEALED','深層回收站','棄水街 · NO SIGNAL'];sign(labels[(index/9)%3|0],cx+nx*.33,y+3.4,cz+nz*.33,plan.level===1?'#c7b699':'#a2b6bb',ry,4.4);}
    for(let level=0;level<levels;level++){
      const yy=y+3.65+level*2.9;facade(0,yy+1.38,-.03,6.15,2.82,.45,index%3?m.green:m.tan);facade(0,yy+.1,.35,6.3,.16,.82,m.dark);
      for(const u of [-1.65,1.55]){
        const lit=(index*7+level*5+(u>0?2:0))%(plan.level===1?5:8)===0;facade(u,yy+1.5,.24,1.4,1.65,.08,m.dark);facade(u,yy+1.5,.30,1.12,1.4,.04,lit?m.pale:m.black);facade(u,yy+1.5,.34,.045,1.5,.055,m.iron);facade(u,yy+1.4,.35,1.3,.045,.055,m.iron);
      }
      facade(0,yy+1.05,.68,6.1,.045,.045,m.iron);for(const u of [-2.8,-1.4,0,1.4,2.8])facade(u,yy+.64,.68,.035,.85,.035,m.iron);
      if((index+level)%3===0){facade(2.15,yy+2.15,.50,.75,.50,.42,m.tan);facade(2.15,yy+2.15,.73,.52,.32,.03,m.dark);for(let j=0;j<4;j++)facade(2.15,yy+2.02+j*.075,.75,.56,.018,.03,m.iron);}
    }
    const points=[[cx+tx*2.75+nx*.42,y+.15,cz+tz*2.75+nz*.42],[cx+tx*2.75+nx*.42,y+7.5,cz+tz*2.75+nz*.42],[cx+tx*1.8+nx*.42,y+8,cz+tz*1.8+nz*.42]].map(p=>new T.Vector3(...p));part(new T.TubeGeometry(new T.CatmullRomCurve3(points),16,.055,6,false),m.rust,0,0,0);
    // Only the awning projects into the walkable space; match its ceiling collision.
    const awx=cx+nx*.55,awz=cz+nz*.55,wx=Math.abs(nx)*.9+Math.abs(tx)*5.4,wz=Math.abs(nz)*.9+Math.abs(tz)*5.4;world.obstacles.push({minX:awx-wx/2,maxX:awx+wx/2,minZ:awz-wz/2,maxZ:awz+wz/2,minY:y+2.86,maxY:y+2.96});
  }
  function buildMaze(level){
    const p=mazePlan(level);plans.push(p);p.floors.forEach(floor);p.walls.forEach((b,i)=>{solid(b,i%4?m.green:m.tan);streetFacade(b,i,p);});
    for(let i=0;i<p.nodes.length;i++){
      const n=p.nodes[i];box(n.x,p.y+.025,n.z,5.7,.025,.06,m.iron);box(n.x-2.78,p.y+3.35,n.z,.10,.12,5.8,m.rust);
      if(i%3===0){box(n.x,p.y+3.85,n.z,5.8,.28,.35,m.dark);box(n.x+2.72,p.y+2.6,n.z,.12,.14,1.1,level===1?glow:blue);}
      if(i%5===3){box(n.x+1.85,p.y+.5,n.z+.8,.8,1,1.1,m.dark);world.obstacles.push({minX:n.x+1.45,maxX:n.x+2.25,minZ:n.z+.25,maxZ:n.z+1.35,minY:p.y,maxY:p.y+1});}
      if(i%3===1){const cable=new T.CatmullRomCurve3([new T.Vector3(n.x-3,p.y+7.3,n.z),new T.Vector3(n.x,p.y+5.9,n.z+.6),new T.Vector3(n.x+3,p.y+7.1,n.z-.3)]);part(new T.TubeGeometry(cable,16,.025,5,false),m.black,0,0,0);}
    }
    route(mazeRoute(p,p.nodes[0],level===1?{x:0,z:-146}:ARCHIVE));return p;
  }
  solid({minX:-15,maxX:-3.1,minZ:-94.35,maxZ:-93.85,minY:-.3,maxY:4.7},m.tan);solid({minX:3.1,maxX:15,minZ:-94.35,maxZ:-93.85,minY:-.3,maxY:4.7},m.tan);
  const entrance=gate(-94,0,'舊水道 · 三座訊號待連線');flush();
  let arenaGate,deepGate;
  const terminal=new T.Group();terminal.position.set(ARCHIVE.x,ARCHIVE.y,ARCHIVE.z);terminal.visible=false;group.add(terminal);
  const consoleBody=new T.Mesh(new T.CylinderGeometry(.36,.5,1.1,12),m.dark);consoleBody.position.y=.55;terminal.add(consoleBody);const core=new T.Mesh(new T.OctahedronGeometry(.23,1),blue);core.position.y=1.35;terminal.add(core);
  return {
    plans,mapFloors,terminal,
    unlockMaze(){if(maze)return;maze=true;entrance.open=true;if(world.distantBackdrop)world.distantBackdrop.position.z=-260;
      world.bounds.minZ=-176.2;world.bounds.minX=-15.4;world.bounds.maxX=15.4;world.killY=-16;ramp(RAMPS[0]);buildMaze(1);
      floor(ARENA);for(const x of [-9.25,9.25])solid({minX:x-.25,maxX:x+.25,minZ:-176,maxZ:-149,minY:-3.9,maxY:1.2},m.tan);
      for(const z of [-156,-176])for(const x of [-6.05,6.05])solid({minX:x-3,maxX:x+3,minZ:z-.25,maxZ:z+.25,minY:-3.9,maxY:1.2},m.green);
      arenaGate=gate(-156,-3.6,'沉鐘的試煉 · 黑羽水閘');deepGate=gate(-176,-3.6,'深層鎖芯 · 尚未淨化');
      world.obstacles.push({minX:KEEPER.x-.4,maxX:KEEPER.x+.4,minZ:KEEPER.z-.4,maxZ:KEEPER.z+.4,minY:KEEPER.y,maxY:KEEPER.y+2,cx:KEEPER.x,cz:KEEPER.z,radius:.4});
      sign('舊水道 / THE DROWNED PASSAGE',0,.2,-108);sign('守望者 · 沉鐘',KEEPER.x,.0,KEEPER.z-1.3);
      for(const [x,z]of [[-1,-121],[-2,-151],[4,-168]]){const lamp=new T.PointLight(0xcbb69b,48,22,2);lamp.position.set(x,-.4,z);group.add(lamp);}
      // The encounter is a small residential square, with stacked street fronts on both sides.
      for(const side of [-1,1])for(let i=0;i<3;i++){const b={minX:side*9-.2,maxX:side*9+.2,minZ:-174+i*7,maxZ:-168+i*7,minY:-3.6,maxY:.7};streetFacade(b,10+i+(side>0?3:0),{...plans[0],nodes:[{x:side*6,z:-171+i*7}],y:-3.6});}
      for(const x of [-7,7])for(let z=-160;z>-176;z-=4){box(x,-1.7,z,.35,3.8,.4,m.dark);box(x,-.8,z,.12,.6,.22,glow);}
      flush();
    },
    unlockArena(){this.unlockMaze();arenaGate.open=true;},
    unlockDeep(){if(deep)return;deep=true;this.unlockArena();deepGate.open=true;world.bounds.minZ=-220;world.killY=-20;m=districtPalette(2);ramp(RAMPS[1]);buildMaze(2);terminal.visible=true;world.obstacles.push({minX:-.42,maxX:.42,minZ:-216.42,maxZ:-215.58,minY:-7.2,maxY:-5.7,cx:0,cz:-216,radius:.42});sign('棄水檔案站 / MEMORY WELL',0,-3.8,-218.30,'#8fa9ae');const lamp=new T.PointLight(0x91a9b4,28,20,2);lamp.position.set(1,-4.6,-208);group.add(lamp);flush();},
    update(dt,t){for(const g of gates){if(!g.open)continue;if(g.t===0)g.placard.setLabel(g===entrance?'舊水道 · 路線已連線':g===arenaGate?'燈芯共鳴 · 通道開啟':'深層街道 · 已解鎖');g.t=Math.min(1,g.t+dt*.9);const lift=T.MathUtils.smoothstep(g.t,0,1)*5.4;g.holder.position.y=g.y+lift;g.obstacle.minY=g.y+lift;g.obstacle.maxY=g.y+lift+4.5;if(g.t===1)g.holder.visible=false;}core.rotation.y=t*.6;core.position.y=1.35+Math.sin(t*1.7)*.05;},
    snapshot(){return {mazeGenerated:maze,deepGenerated:deep,mazeCells:plans.map(p=>p.nodes.length),gates:gates.map(g=>({open:g.open,lift:+g.t.toFixed(2)}))};}
  };
}
