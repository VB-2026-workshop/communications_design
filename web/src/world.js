import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { illustratedMaterial } from './illustration.js';

// Every visible building is geometry. Repeated static parts are merged by material.
export function buildWorld(scene, manager) {
  let seed=7118;
  const random=()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296;};
  const range=(a,b)=>a+(b-a)*random();
  const loader=new THREE.TextureLoader(manager);
  const buckets=new Map(), obstacles=[], surfaces=[], beacons=[], animated=[];
  const boxGeo=new THREE.BoxGeometry(1,1,1), cylinderCache=new Map();
  const tex=(name,repeats=1,color=false)=>{const t=loader.load(`./assets/textures/${name}.jpg`);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(repeats,repeats);t.anisotropy=8;if(color)t.colorSpace=THREE.SRGBColorSpace;return t;};
  const floorColor=tex('concrete_floor_worn_001_color',22,true),floorNormal=tex('concrete_floor_worn_001_normal',22),floorRough=tex('concrete_floor_worn_001_roughness',22);
  const wallColor=tex('concrete_floor_worn_001_color',2,true),wallNormal=tex('concrete_floor_worn_001_normal',2);
  const rockColor=tex('rock_wall_02_color',7,true),rockNormal=tex('rock_wall_02_normal',7),rockRough=tex('rock_wall_02_roughness',7);
  function weatherTexture(){const c=document.createElement('canvas');c.width=c.height=512;const ctx=c.getContext('2d');ctx.fillStyle='#a49f87';ctx.fillRect(0,0,512,512);for(let i=0;i<18000;i++){let v=Math.floor(range(65,190));ctx.fillStyle=`rgba(${v},${v},${v*.87},${range(.03,.18)})`;ctx.fillRect(random()*512,random()*512,range(1,4),range(1,9));}for(let i=0;i<100;i++){ctx.fillStyle=`rgba(28,40,32,${range(.03,.18)})`;ctx.fillRect(random()*512,0,range(1,6),range(60,512));}const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;return t;}
  const weather=weatherTexture();
  function windowTexture(){const c=document.createElement('canvas');c.width=c.height=256;const ctx=c.getContext('2d'),g=ctx.createLinearGradient(0,0,256,256);g.addColorStop(0,'#a57c42');g.addColorStop(.4,'#e2ba79');g.addColorStop(1,'#6b4b2e');ctx.fillStyle=g;ctx.fillRect(0,0,256,256);ctx.fillStyle='#473f3377';ctx.fillRect(0,184,256,8);ctx.fillRect(29,100,20,85);ctx.fillRect(190,139,37,45);ctx.fillStyle='#39423533';ctx.fillRect(15,0,32,256);ctx.fillRect(219,0,24,256);for(let i=0;i<14;i++){ctx.fillStyle='#3c3b3630';ctx.fillRect(0,i*7,256,2);}for(let i=0;i<1600;i++){ctx.fillStyle=`rgba(30,33,24,${random()*.17})`;ctx.fillRect(random()*256,random()*256,1,range(1,5));}ctx.strokeStyle='#3c4037';ctx.lineWidth=8;ctx.strokeRect(0,0,256,256);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t;}
  const windows=windowTexture();
  const m={
    floor:new THREE.MeshStandardMaterial({map:floorColor,normalMap:floorNormal,normalScale:new THREE.Vector2(.48,.48),roughnessMap:floorRough,color:0x74847a,roughness:.72,metalness:.22}),
    plaster:new THREE.MeshStandardMaterial({map:wallColor,normalMap:wallNormal,color:0x78847b,roughness:.87}),
    green:new THREE.MeshStandardMaterial({map:weather,normalMap:wallNormal,normalScale:new THREE.Vector2(.9,.9),bumpMap:weather,bumpScale:.085,color:0x65756a,roughness:.92,metalness:.05}),
    tan:new THREE.MeshStandardMaterial({map:weather,normalMap:wallNormal,normalScale:new THREE.Vector2(.8,.8),bumpMap:weather,bumpScale:.09,color:0xb7a282,roughness:.94}),
    rust:new THREE.MeshStandardMaterial({map:weather,color:0x735046,roughness:.84,metalness:.35}),
    dark:new THREE.MeshStandardMaterial({color:0x203435,roughness:.56,metalness:.65}),
    iron:new THREE.MeshStandardMaterial({color:0x526361,roughness:.45,metalness:.8}),
    black:new THREE.MeshStandardMaterial({color:0x0b1d21,roughness:.43,metalness:.2}),
    wood:new THREE.MeshStandardMaterial({map:weather,color:0x6a5741,roughness:.95}),
    warm:new THREE.MeshStandardMaterial({color:0xc2a779,map:windows,emissiveMap:windows,emissive:0xffb56b,emissiveIntensity:1.05,roughness:.4}),
    pale:new THREE.MeshStandardMaterial({color:0xd3c49d,map:windows,emissiveMap:windows,emissive:0xffd29e,emissiveIntensity:1.2}),
    cyan:new THREE.MeshStandardMaterial({color:0x78c4c3,emissive:0x4cb5ba,emissiveIntensity:1.25}),
    red:new THREE.MeshStandardMaterial({color:0xbd6250,emissive:0xd55b40,emissiveIntensity:1.7}),
    moss:new THREE.MeshStandardMaterial({color:0x53604b,roughness:1,side:THREE.DoubleSide}),
    leaf:new THREE.MeshStandardMaterial({color:0x7f8760,roughness:1,side:THREE.DoubleSide}),
    canvas:new THREE.MeshStandardMaterial({map:weather,color:0x8e7653,roughness:1,side:THREE.DoubleSide}),
    rock:new THREE.MeshStandardMaterial({map:rockColor,normalMap:rockNormal,normalScale:new THREE.Vector2(1.2,1.2),roughnessMap:rockRough,color:0x697875,roughness:1})
  };
  for(const name of ['green','tan','plaster','rust','dark','iron','wood','rock'])illustratedMaterial(m[name],{scale:name==='rock'?.38:.85,wear:['green','tan','plaster','rust'].includes(name)?.27:.10,hatch:.12,bands:.32});
  illustratedMaterial(m.floor,{scale:1.2,wear:.08,hatch:.06,bands:.16,textureStrength:.68});
  illustratedMaterial(m.canvas,{scale:2,wear:.18,hatch:.18,bands:.5});
  const matrix=new THREE.Matrix4(),rot=new THREE.Quaternion(),pos=new THREE.Vector3(),scale=new THREE.Vector3();
  function part(geo,material,x,y,z,sx=1,sy=1,sz=1,rx=0,ry=0,rz=0){rot.setFromEuler(new THREE.Euler(rx,ry,rz));matrix.compose(pos.set(x,y,z),rot,scale.set(sx,sy,sz));const g=geo.clone().applyMatrix4(matrix);if(!buckets.has(material))buckets.set(material,[]);buckets.get(material).push(g);}
  const box=(x,y,z,w,h,d,material=m.dark,ry=0,rz=0)=>part(boxGeo,material,x,y,z,w,h,d,0,ry,rz);
  function cyl(x,y,z,r,h,material=m.dark,segments=32){if(!cylinderCache.has(segments))cylinderCache.set(segments,new THREE.CylinderGeometry(1,1,1,segments));part(cylinderCache.get(segments),material,x,y,z,r,h,r);}
  function pipe(points,r=.075,material=m.iron){const curve=new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p)));part(new THREE.TubeGeometry(curve,Math.max(12,points.length*7),r,7,false),material,0,0,0);}
  const block=(x,z,w,d,y=0,h=6)=>obstacles.push({minX:x-w/2,maxX:x+w/2,minZ:z-d/2,maxZ:z+d/2,minY:y,maxY:y+h});
  const flat=(x,z,w,d,y=0)=>surfaces.push({minX:x-w/2,maxX:x+w/2,minZ:z-d/2,maxZ:z+d/2,height:y});
  function light(x,y,z,color=0xffad5a,power=35,distance=11){const l=new THREE.PointLight(color,power,distance,2);l.position.set(x,y,z);scene.add(l);return l;}
  function decal(text,x,y,z,w,h,fg='#f1b665',bg='#152b2c',ry=0){const c=document.createElement('canvas');c.width=1024;c.height=256;const ctx=c.getContext('2d');ctx.fillStyle=bg;ctx.fillRect(0,0,1024,256);ctx.strokeStyle=fg+'99';ctx.lineWidth=5;ctx.strokeRect(16,16,992,224);ctx.textAlign='center';ctx.textBaseline='middle';ctx.font=`600 ${text.length>13?64:94}px "Microsoft JhengHei",sans-serif`;ctx.fillStyle=fg;ctx.fillText(text,512,126,950);for(let i=0;i<130;i++){ctx.fillStyle=`rgba(0,0,0,${random()*.3})`;ctx.fillRect(random()*1024,random()*256,range(1,9),range(2,15));}const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;const mat=new THREE.MeshStandardMaterial({map:t,emissiveMap:t,emissive:0xffffff,emissiveIntensity:.55,roughness:.65});const mesh=new THREE.Mesh(new THREE.PlaneGeometry(w,h),mat);mesh.position.set(x,y,z);mesh.rotation.y=ry;scene.add(mesh);return mesh;}
  function verticalSign(text,x,y,z,color=m.warm,ry=0){const group=new THREE.Group();group.position.set(x,y,z);group.rotation.y=ry;scene.add(group);const b=new THREE.Mesh(new THREE.BoxGeometry(.95,text.length*.76+.6,.25),m.dark);group.add(b);for(let i=0;i<text.length;i++){const letter=decal(text[i],0,(text.length-1)*.38-i*.76,.14,.78,.72,color===m.cyan?'#89d2cf':'#f0b064');group.add(letter);}return group;}
  function rail(a,b,y=0,height=1.03){const len=Math.hypot(b[0]-a[0],b[1]-a[1]);const n=Math.ceil(len/.72);for(let i=0;i<=n;i++){const t=i/n;box(a[0]+(b[0]-a[0])*t,y+height/2,a[1]+(b[1]-a[1])*t,.045,height,.045,m.iron);}pipe([[a[0],y+height,a[1]],[b[0],y+height,b[1]]],.042);pipe([[a[0],y+.36,a[1]],[b[0],y+.36,b[1]]],.025);obstacles.push({minX:Math.min(a[0],b[0])-.035,maxX:Math.max(a[0],b[0])+.035,minZ:Math.min(a[1],b[1])-.035,maxZ:Math.max(a[1],b[1])+.035,minY:y,maxY:y+height});}
  const leafGeo=new THREE.BufferGeometry();leafGeo.setAttribute('position',new THREE.Float32BufferAttribute([0,0,0,-.04,.10,0,0,.23,.025,.04,.10,0,0,.105,.028],3));leafGeo.setAttribute('uv',new THREE.Float32BufferAttribute([.5,0,0,.45,.5,1,1,.45,.5,.45],2));leafGeo.setIndex([0,1,4,1,2,4,2,3,4,3,0,4]);leafGeo.computeVertexNormals();
  function planter(x,z,y=0){box(x,y+.28,z,1.5,.55,.7,m.dark);box(x,y+.56,z,1.35,.04,.57,m.wood);for(let i=0;i<14;i++){const xx=x+range(-.6,.6),zz=z+range(-.22,.22),h=range(.3,.7);pipe([[xx,y+.55,zz],[xx+.03,y+.55+h,zz+.03]],.008,m.moss);for(let j=0;j<7;j++){const a=j*2.4+random(),yy=y+.62+j*h/8;part(leafGeo,j%2?m.leaf:m.moss,xx,yy,zz,range(.7,1.2),range(.8,1.5),1,Math.sin(a)*.65,a,Math.cos(a)*.7);}}}
  function ac(x,y,z,ry=0){box(x,y,z,.94,.62,.42,m.plaster,ry);const side=new THREE.Vector3(0,0,.23).applyAxisAngle(new THREE.Vector3(0,1,0),ry);const cx=x+side.x,cz=z+side.z;part(new THREE.CircleGeometry(.23,16),m.dark,cx,y,cz,1,1,1,0,ry);for(let i=0;i<5;i++)box(cx,y-.22+i*.11,cz,.85,.018,.025,m.iron,ry);}
  function kiosk(x,z,ry,title,accent=m.warm){
    const g=new THREE.Group();g.position.set(x,0,z);g.rotation.y=ry;scene.add(g);
    // Parts are transformed once for merging, so kiosk fronts are real recessed spaces.
    const k=(xx,yy,zz,w,h,d,mat)=>{const p=new THREE.Vector3(xx,yy,zz).applyAxisAngle(new THREE.Vector3(0,1,0),ry);box(x+p.x,yy,z+p.z,w,h,d,mat,ry);};
    k(0,1.6,0,4.3,3.2,2.7,m.green);k(0,1.6,1.38,3.65,2.24,.04,m.black);k(0,1.45,1.43,3.42,1.8,.03,accent);
    k(0,1.18,1.65,3.75,.18,.65,m.wood);k(-1.82,1.8,1.56,.13,2.5,.12,m.dark);k(1.82,1.8,1.56,.13,2.5,.12,m.dark);
    for(let i=0;i<9;i++)k(-1.5+i*.37,1.48,1.8,.13,range(.1,.3),.12,i%3?m.wood:m.plaster);
    const canopy=new THREE.PlaneGeometry(4.8,1.8,30,16),cp=canopy.attributes.position;for(let i=0;i<cp.count;i++){const xx=cp.getX(i),zz=cp.getY(i);cp.setXYZ(i,xx,3.03-(zz+.9)*.12-.1*Math.sin((xx+2.4)/4.8*Math.PI)+.022*Math.sin(xx*15+zz*4),zz+1.85);}canopy.computeVertexNormals();part(canopy,m.canvas,x,0,z,1,1,1,0,ry);k(0,2.85,2.65,4.8,.12,.05,m.canvas);
    for(let i=0;i<4;i++)k(-1.62+i*1.08,2.74,2.7,.47,.3,.03,m.tan);
    const s=new THREE.Vector3(0,3.48,1.4).applyAxisAngle(new THREE.Vector3(0,1,0),ry);decal(title,x+s.x,3.48,z+s.z,4.15,.74,'#eac28c','#263c37',ry);
    for(let i=0;i<3;i++){const p=new THREE.Vector3(-1.2+i*1.2,2.5,2).applyAxisAngle(new THREE.Vector3(0,1,0),ry);cyl(x+p.x,2.51,z+p.z,.18,.39,m.warm,12);}
    block(x,z,4.3,2.7,0,3.2);
  }
  // Continuous promenade, plaza, and an accessible elevated market walkway.
  box(0,-.42,-36,30,.8,112,m.floor);flat(0,-36,30,112);
  box(0,-.5,-86,44,.8,20,m.floor);flat(0,-86,44,20);
  for(let z=17;z>-91;z-=2.5){box(-5.9,.014,z,.045,.025,2.3,m.iron);box(5.9,.014,z,.045,.025,2.3,m.iron);for(let x=-12;x<=12;x+=3)box(x,.008,z,2.96,.018,.015,m.dark);}
  for(let z=14;z>-90;z-=9){box(-6.35,.02,z,.28,.025,1.5,m.dark);box(6.35,.02,z,.28,.025,1.5,m.dark);for(let i=0;i<12;i++){box(-6.35,.04,z-.65+i*.12,.26,.025,.025,m.iron);box(6.35,.04,z-.65+i*.12,.26,.025,.025,m.iron);}}
  // Puddles catch the warm light and the cave's cool environment.
  const water=new THREE.MeshPhysicalMaterial({color:0x273b39,roughness:.15,metalness:.65,clearcoat:1,transparent:true,opacity:.68});
  for(let i=0;i<24;i++){const geo=new THREE.CircleGeometry(1,48),p=geo.attributes.position;for(let j=1;j<p.count;j++){const r=.72+random()*.28;p.setXY(j,p.getX(j)*r,p.getY(j)*r);}const puddle=new THREE.Mesh(geo,water);puddle.rotation.x=-Math.PI/2;puddle.scale.set(range(.3,1.6),range(.17,.65),1);puddle.position.set(range(-5,5),.025,range(-85,15));scene.add(puddle);}
  for(let i=0;i<350;i++){const x=range(-6,6),z=range(-88,16);box(x,.015,z,range(.012,.055),.02,range(.015,.09),i%3?m.plaster:m.rust,random()*6);}
  box(10,2.1,-31,5,.4,32,m.dark);flat(10,-31,5,32,2.3);block(10,-31,5,32,1.9,.4);
  // Ramp rises northward from z=-6 to z=-15. The exact same slope drives physics.
  const slope=Math.atan2(2.3,9);const ramp=new THREE.Mesh(new THREE.BoxGeometry(5,.25,Math.hypot(9,2.3)),m.floor);ramp.position.set(10,1.15-.125*Math.cos(slope),-10.5);ramp.rotation.x=slope;scene.add(ramp);
  surfaces.push({minX:7.5,maxX:12.5,minZ:-15,maxZ:-6,ramp:{z0:-6,z1:-15,y0:0,y1:2.3}});
  rail([7.55,-15],[7.55,-46],2.3);rail([12.45,-15],[12.45,-46],2.3);rail([7.55,-46],[12.45,-46],2.3);
  for(let z=-16;z>-47;z-=5){box(10,.8,z,.4,2.2,.4,m.iron);box(10,2.32,z,4.9,.035,.025,m.iron);}
  // Curved habitable towers; each level has windows, mullions and balcony steelwork.
  function tower(x,z,r,levels,baseMat){
    const h=levels*3.6+.9;cyl(x,h/2-.3,z,r,h,baseMat,40);obstacles.push({minX:x-r,maxX:x+r,minZ:z-r,maxZ:z+r,minY:0,maxY:h,cx:x,cz:z,radius:r});
    for(let level=0;level<levels;level++){
      const y=level*3.6;
      cyl(x,y+.18,z,r+.44,.28,m.dark,48);cyl(x,y+3.35,z,r+.26,.27,m.dark,48);cyl(x,y+3.15,z,r+.32,.07,m.iron,48);
      const count=22;
      for(let i=0;i<count;i++){
        const a=i/count*Math.PI*2;const xx=x+Math.sin(a)*(r+.03),zz=z+Math.cos(a)*(r+.03);const lit=random()>.44;
        box(xx,y+1.77,zz,.78,1.64,.065,lit?(random()>.22?m.warm:m.pale):m.black,a);
        box(x+Math.sin(a)*(r+.09),y+1.75,z+Math.cos(a)*(r+.09),.055,1.9,.075,m.dark,a);
        const rr=r+.4;box(x+Math.sin(a)*rr,y+.72,z+Math.cos(a)*rr,.045,.94,.045,m.iron);
        if(i%3===0){box(x+Math.sin(a)*(r+.1),y+2.26,z+Math.cos(a)*(r+.1),.8,.23,.08,baseMat,a);box(x+Math.sin(a)*(r+.12),y+1.52,z+Math.cos(a)*(r+.12),.8,.055,.08,m.dark,a);}
      }
      const ring=new THREE.TorusGeometry(r+.4,.035,5,64);part(ring,m.iron,x,y+1.19,z,1,1,1,Math.PI/2);
      // Non-emissive window grids break the broad strips of light.
      cyl(x,y+1.8,z,r+.055,.055,m.dark,48);
      const frontAngle=x<0?Math.PI/2:-Math.PI/2;
      for(let i=0;i<2;i++){const a=frontAngle+(i-.5)*.65;ac(x+Math.sin(a)*(r+.45),y+2.7,z+Math.cos(a)*(r+.45),a);}
    }
    cyl(x,h+.15,z,r+.38,.45,m.dark,48);cyl(x,h+.45,z,r*.77,.35,baseMat,40);
    for(let i=0;i<3;i++){const xx=x+range(-r*.5,r*.5),zz=z+range(-r*.5,r*.5);cyl(xx,h+range(.8,1.6),zz,range(.2,.45),1.4,m.iron,12);}
    for(let i=0;i<2;i++){const a=(x<0?Math.PI/2:-Math.PI/2)+i*.3;const xx=x+Math.sin(a)*(r+.22),zz=z+Math.cos(a)*(r+.22);pipe([[xx,0,zz],[xx,h+1,zz]],.095,i?m.rust:m.iron);for(let y=1;y<h;y+=2.8)cyl(xx,y,zz,.125,.12,m.dark,10);}
    return h;
  }
  tower(-13,-7,5,4,m.green);tower(16.5,-20,5.3,6,m.tan);tower(-15,-30,6.6,7,m.tan);tower(16,-51,6.8,8,m.green);tower(-15,-59,5.6,6,m.green);tower(13,-81,5.8,9,m.tan);
  // Rectilinear service blocks between the round towers, with heavily layered facades.
  function tenement(x,z,w,d,levels,material){const h=levels*3.3;box(x,h/2,z,w,h,d,material);block(x,z,w,d,0,h);
    const side=x<0?1:-1,xx=x+side*(w/2+.03);
    for(let l=0;l<levels;l++){const y=l*3.3;box(x,y+.15,z,w+.35,.22,d+.5,m.dark);for(let j=0;j<Math.floor(d/1.3);j++){const zz=z-d/2+.85+j*1.3;box(xx,y+1.65,zz,.08,1.45,.8,random()>.4?m.warm:m.black);box(xx+side*.04,y+1.65,zz,.08,.04,.83,m.dark);}for(let j=0;j<2;j++)ac(xx+side*.25,y+2.65,z-d*.25+j*d*.5,side*Math.PI/2);pipe([[xx+side*.25,y+.4,z-d/2],[xx+side*.25,y+.4,z+d/2]],.08,m.rust);}
    box(x,h+.35,z,w*.8,.6,d*.8,m.dark);
  }
  tenement(-16,12,8,10,7,m.rust);tenement(17,7,9,12,7,m.green);tenement(-22,-45,12,10,12,m.plaster);tenement(24,-68,14,14,13,m.green);tenement(-20,-87,12,10,12,m.tan);
  // Small-scale frontage gives the avenue human scale.
  kiosk(-7.2,-12,.72,'拾光雜貨 · SUPPLIES');kiosk(-7.5,-38,Math.PI/2,'深 潮 食 堂',m.pale);kiosk(7,-58,-.75,'霧底電器 · REPAIR',m.cyan);kiosk(-6,-77,.5,'山 口 茶 屋');
  verticalSign('霧底旅館',-6.75,7.8,-6,m.warm,.4);verticalSign('機械修理',7.35,10.4,-23,m.cyan,-.25);verticalSign('深潮食堂',-7.5,7.3,-34,m.warm,.5);
  decal('地下通行  /  LOWER MARKET',0,6,-45,8,.9,'#a9d2ca','#1c3333');box(0,6.05,-45.3,8.5,1.3,.35,m.dark);box(-4.7,3,-45,.18,6,.18,m.iron);box(4.7,3,-45,.18,6,.18,m.iron);
  decal('07  /  霧 底 集 市',0,4.2,-89.3,9,1.4,'#ffd3a0','#304641');box(0,4.25,-89.65,10,1.8,.5,m.dark);
  decal('前往上層平台',9.9,.07,-4,3.7,.7,'#c8b57d','#4d5549'); // Horizontal marking below.
  const groundMark=scene.children[scene.children.length-1];groundMark.rotation.x=-Math.PI/2;
  // Suspended maintenance bridges, trusses, ducts, and drooping cables.
  for(const [z,y] of [[-11,13],[-38,19],[-68,25]]){
    box(0,y,z,28,.32,2.3,m.dark);rail([-14,z-1.1],[14,z-1.1],y+.16,1.1);rail([-14,z+1.1],[14,z+1.1],y+.16,1.1);
    for(let x=-14;x<14;x+=2.5){box(x,y-1,z,.07,2,.07,m.iron,0,.68);box(x,y-1,z+1,.07,2,.07,m.iron,0,-.68);}box(0,y-1.6,z,29,.14,.18,m.iron);
    pipe([[-17,y+4,z-1],[-6,y+1.6,z-2],[5,y+1.2,z-1],[18,y+5,z+1]],.055,m.black);
  }
  for(let i=0;i<18;i++){const z=range(-88,12),y=range(5,22);pipe([[-14,y+3,z],[-6,y,z+1],[5,y-1,z+2],[16,y+4,z-1]],range(.018,.04),m.black);}
  for(const side of [-1,1]){pipe([[side*7.1,.38,17],[side*7.1,.38,-25],[side*7.1,1.2,-30],[side*7.1,.38,-90]],.18,m.rust);for(let z=14;z>-87;z-=4)cyl(side*7.1,.38,z,.235,.12,m.iron,12);}
  // Lamps and light pools. A few actual lights illuminate the playable corridor.
  function lamp(x,z){box(x,2,z,.09,4,.09,m.dark);pipe([[x,3.9,z],[x-.6,4.2,z],[x-.9,4.1,z]],.045);box(x-.9,4.03,z,.5,.12,.38,m.dark);box(x-.9,3.96,z,.4,.03,.3,m.pale);}
  for(let i=0;i<7;i++){const z=11-i*14;lamp(i%2?-5.7:5.7,z);if(i<5)light(i%2?-5:5,3.1,z,0xffb96c,48,13);}
  light(-6,3.2,-11,0xffc67c,38,12);light(7,5,-26,0x73cccf,55,15);light(-5,4,-36,0xffb666,55,16);light(2,5,-66,0xf6c387,45,18);
  for(const [x,z] of [[-4,5],[5,-18],[-5,-25],[5,-49],[-4,-69],[4,-82]])planter(x,z);
  // Service alcoves, shutters, weathered posters and workshop fittings break up the avenue.
  for(const side of [-1,1])for(let i=0;i<6;i++){
    const x=side*8.2,z=8-i*15,angle=-side*Math.PI/2;
    box(x,1.55,z,.38,3.1,3.25,i%2?m.rust:m.green);
    block(x,z,.38,3.25,0,3.1);
    box(x-side*.22,1.38,z,.04,2.2,2.3,m.dark);
    for(let j=0;j<14;j++)box(x-side*.27,.38+j*.145,z,.045,.055,2.27,m.iron);
    box(x-side*.6,3.25,z,1.7,.12,3.7,m.rust);
    for(let j=0;j<5;j++)box(x-side*1.35,3.02,z-1.45+j*.7,.04,.42,.28,m.tan);
    ac(x-side*.5,3.85,z-.9,angle);
    pipe([[x-side*.42,.1,z+1.3],[x-side*.42,2.8,z+1.3],[x-side*.42,3.5,z+.6]],.08,m.rust);
    decal(i%2?'夜 間 營 業':'舊城物資回收',x-side*.34,2.5,z,2.2,.42,i%2?'#8ec4be':'#cfb67c','#293b35',angle);
    // Wall relief for grime, maintenance covers and accumulated repair panels.
    box(x-side*.3,1.6,z+1.5,.08,.9,.5,m.tan);
    for(let j=0;j<4;j++)box(x-side*.36,1.35+j*.12,z+1.5,.06,.015,.39,m.dark);
  }
  for(const [x,z] of [[-5,2],[5,-22],[-5,-46],[5,-65]]){
    box(x,.5,z,.58,1,.58,m.green);cyl(x,1.03,z,.37,.08,m.iron,20);
    for(let i=0;i<3;i++)cyl(x,.22+i*.3,z,.31,.04,m.iron,20);
    block(x,z,.65,.65,0,1.07);flat(x,z,.65,.65,1.07);
  }
  // Rails reveal the city's drop at the promenade edges and frame its distant lower levels.
  rail([-14,17],[-14,-5]);rail([-14,-15],[-14,-40]);rail([14,17],[14,-2]);rail([14,-49],[14,-75]);
  for(let i=0;i<6;i++){
    const z=-8-i*14;pipe([[-12,10+i*.9,z],[-8,8+i*.7,z+.5],[-4.5,9+i*.7,z]],.07,m.rust);
    const clothGeo=new THREE.PlaneGeometry(3.2,1.9,10,6),p=clothGeo.attributes.position;for(let j=0;j<p.count;j++)p.setZ(j,.1*Math.sin(p.getX(j)*4));clothGeo.computeVertexNormals();
    const banner=new THREE.Mesh(clothGeo,new THREE.MeshStandardMaterial({color:i%2?0x8a6650:0x516b62,roughness:1,side:THREE.DoubleSide}));banner.position.set(-7.4,7.2+i*.7,z+.5);banner.rotation.y=.4;scene.add(banner);
  }
  // Crates are jumpable solids, not decorative images.
  for(const [x,z,w,h] of [[-4,-4,1.1,.7],[-4.9,-4.4,.9,1.05],[4.7,-33,1,.65],[3.7,-34,.8,.55],[-4.6,-50,1.2,.8],[4,-71,1.4,.65]]){box(x,h/2,z,w,h,.95,m.wood);block(x,z,w,.95,0,h);flat(x,z,w,.95,h);for(const zz of [-.4,.4]){box(x,h/2,z+zz,w+.04,.08,.045,m.iron);box(x,h-.08,z+zz,w+.04,.07,.045,m.dark);}for(const dx of [-w*.37,w*.37])box(x+dx,h/2,z,.06,h+.03,1,m.dark);}
  // Faint city below the promenade establishes depth through gaps at the side.
  for(let i=0;i<85;i++){const x=(random()>.5?1:-1)*range(19,65),z=range(-150,25),h=range(4,23),w=range(3,7),y=-25;
    box(x,y+h/2,z,w,h,w,random()>.5?m.green:m.plaster);for(let j=0;j<4;j++)box(x,y+range(2,h-1),z+w/2+.01,w*.7,.13,.02,random()>.5?m.warm:m.cyan);}
  // Broad irregular rock walls are a continuous textured mesh, with eroded columns.
  function cliff(side){const vs=[],uv=[],idx=[],nx=38,ny=20;for(let iy=0;iy<=ny;iy++){const y=-30+iy*5.6;for(let iz=0;iz<=nx;iz++){const z=25-iz*4.8;const ridge=Math.sin(iz*.47)*5+Math.sin(iy*.8+iz*.33)*2.3+Math.sin(iz*1.8+iy*.67)*1.3;const x=side*(32+ridge+Math.sin(iy*.15)*3);vs.push(x,y,z);uv.push(iz/4,iy/3);}}for(let iy=0;iy<ny;iy++)for(let iz=0;iz<nx;iz++){const a=iy*(nx+1)+iz,b=a+nx+1;if(side<0)idx.push(a,b,a+1,b,b+1,a+1);else idx.push(a,a+1,b,b,a+1,b+1);}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(vs,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();const mat=m.rock.clone();mat.side=THREE.DoubleSide;const mesh=new THREE.Mesh(g,mat);mesh.receiveShadow=true;scene.add(mesh);}
  cliff(-1);cliff(1);
  for(let i=0;i<32;i++){const g=new THREE.IcosahedronGeometry(1,2);const p=g.attributes.position;for(let j=0;j<p.count;j++){const a=p.getX(j),b=p.getY(j),c=p.getZ(j),n=1+.12*Math.sin(a*12+b*5)*Math.cos(c*9);p.setXYZ(j,a*n,b*n,c*n);}g.computeVertexNormals();part(g,m.rock,(i%2?-1:1)*range(26,34),range(6,55),range(-130,12),range(3,8),range(10,20),range(4,12));}
  // Far arches and a hazy opening rather than an enclosing black skybox.
  const endRock=new THREE.Mesh(new THREE.PlaneGeometry(110,100),m.rock);endRock.position.set(0,22,-151);scene.add(endRock);
  for(let i=0;i<9;i++){const x=-40+i*10;box(x,50,-70,1,1,70,m.dark);}
  const skyDisk=new THREE.Mesh(new THREE.CircleGeometry(29,64),new THREE.MeshBasicMaterial({color:0xa9c7b8,transparent:true,opacity:.35,depthWrite:false}));skyDisk.rotation.x=Math.PI/2;skyDisk.position.set(5,77,-66);scene.add(skyDisk);
  // Soft additive shafts: atmospheric scattering, with geometry remaining visible behind them.
  const shaftMat=new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending,uniforms:{tint:{value:new THREE.Color(0x8ebfbb)}},vertexShader:'varying vec2 vUv; void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec2 vUv;uniform vec3 tint;void main(){float edge=pow(max(0.,sin(vUv.x*3.14159)),4.);float fade=sin(vUv.y*3.14159);gl_FragColor=vec4(tint,edge*fade*.035);}' });
  for(let i=0;i<3;i++){const shaft=new THREE.Mesh(new THREE.CylinderGeometry(2.5+i,8+i*2,65,32,1,true),shaftMat);shaft.position.set(7+i*4,34,-45-i*14);shaft.rotation.z=.12;scene.add(shaft);}
  // Signal lamps form a lightweight exploration goal with a reason to visit the upper deck.
  for(const [x,y,z,name] of [[-3.9,0,-21,'集市訊號'],[10,2.3,-31,'上層訊號'],[-2.8,0,-80,'深層訊號']]){
    const group=new THREE.Group();group.position.set(x,y,z);scene.add(group);const pedestal=new THREE.Mesh(new THREE.CylinderGeometry(.3,.42,.6,16),m.dark);pedestal.position.y=.3;group.add(pedestal);const stem=new THREE.Mesh(new THREE.CylinderGeometry(.065,.065,1.35,12),m.iron);stem.position.y=1.1;group.add(stem);const gem=new THREE.Mesh(new THREE.OctahedronGeometry(.2,1),m.cyan.clone());gem.position.y=1.9;group.add(gem);const ring=new THREE.Mesh(new THREE.TorusGeometry(.42,.014,6,48),m.cyan);ring.rotation.x=Math.PI/2;ring.position.y=.04;group.add(ring);beacons.push({group,gem,ring,name,found:false,x,y,z});
  }
  // Airborne dust stays subtle and uses a single draw call.
  const dustPos=new Float32Array(600*3);for(let i=0;i<600;i++){dustPos[i*3]=range(-18,18);dustPos[i*3+1]=range(.5,35);dustPos[i*3+2]=range(-105,22);}const dustGeo=new THREE.BufferGeometry();dustGeo.setAttribute('position',new THREE.BufferAttribute(dustPos,3));const dust=new THREE.Points(dustGeo,new THREE.PointsMaterial({color:0xc5dbcf,size:.035,transparent:true,opacity:.35,depthWrite:false}));scene.add(dust);animated.push(dust);
  // Merge static batches: thousands of architectural pieces become a handful of draws.
  for(const [material,geometries] of buckets){const geometry=mergeGeometries(geometries,false);if(!geometry)throw new Error('Could not merge city geometry');const mesh=new THREE.Mesh(geometry,material);mesh.castShadow=material!==m.warm&&material!==m.pale&&material!==m.cyan;mesh.receiveShadow=true;scene.add(mesh);for(const g of geometries)g.dispose();}
  return {obstacles,surfaces,beacons,animated,materials:m,distantBackdrop:endRock,bounds:{minX:-13.9,maxX:13.9,minZ:-94,maxZ:17},spawn:new THREE.Vector3(0,0,11)};
}
