// Original procedural design, informed by the user's raven / plague-mask references.
// Inject Three and the merger so the same real geometry can be checked without WebGL.
export function createRavenFigure(T,merge,materials){
  const root=new T.Group();root.name='Blackfeather_Wanderer';
  const body=new T.Group(),head=new T.Group(),cape=new T.Group();root.add(body);body.add(head,cape);head.position.y=1.78;
  const buckets=new Map(),dummy=new T.Object3D();
  function part(parent,material,g,p=[0,0,0],r=[0,0,0],s=[1,1,1]){
    dummy.position.set(...p);dummy.rotation.set(...r);dummy.scale.set(...s);dummy.updateMatrix();g.applyMatrix4(dummy.matrix);
    // Vertex colour belongs only to the instanced feathers, not to the merged body.
    g.deleteAttribute('color');const key=parent.uuid+material.uuid;
    if(!buckets.has(key))buckets.set(key,{parent,material,geometries:[]});buckets.get(key).geometries.push(g);
  }
  const ball=(parent,m,p,s)=>part(parent,m,new T.SphereGeometry(1,12,8),p,[0,0,0],s);
  function tube(parent,m,points,radius=.02,segments=12){const curve=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));part(parent,m,new T.TubeGeometry(curve,segments,radius,6,false));}
  function bone(parent,m,a,b,r0,r1){const av=new T.Vector3(...a),bv=new T.Vector3(...b),g=new T.CylinderGeometry(r1,r0,av.distanceTo(bv),10,4);g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),bv.clone().sub(av).normalize()));g.translate(...av.add(bv).multiplyScalar(.5).toArray());part(parent,m,g);}
  const {cloth,leather,metal,horn,lens,plumage}=materials;
  part(body,cloth,new T.LatheGeometry([[.13,.64],[.24,.82],[.245,1.05],[.27,1.28],[.32,1.51],[.25,1.62],[.12,1.68]].map(p=>new T.Vector2(...p)),24));
  // Slit tunic panels: the legs and clawed feet stay visible below the cloak.
  for(const side of [-1,1]){
    ball(body,cloth,[side*.15,.74,0],[.145,.34,.18]);
    part(body,leather,new T.BoxGeometry(.115,.18,.09),[side*.24,.99,.24],[0,side*.2,side*.08]);
    part(body,metal,new T.BoxGeometry(.075,.035,.012),[side*.24,1.04,.29]);
    tube(body,leather,[[side*.22,1.58,.12],[side*.12,1.29,.258],[-side*.13,1.02,.26]],.025);
    tube(body,metal,[[side*.19,.99,.28],[side*.23,.85,.30],[side*.30,.82,.24],[side*.34,.96,.15]],.008,16);
  }
  part(body,leather,new T.CylinderGeometry(.267,.258,.09,28,1,true),[0,1.02,0]);
  part(body,metal,new T.BoxGeometry(.13,.085,.03),[0,1.02,.273]);
  part(body,horn,new T.BoxGeometry(.08,.042,.035),[0,1.02,.292]);
  // An open, pointed hood, with a raised seam and a dark cavity behind the mask.
  const hp=[],hi=[],hu=[];
  for(let j=0;j<=14;j++)for(let i=0;i<=28;i++){
    const v=j/14,a=.60+i/28*(Math.PI*2-1.20),radius=(.23+.07*Math.sin(v*Math.PI))*Math.pow(1-v,.5)+.002;
    hp.push(Math.sin(a)*radius,-.14+v*.57,Math.cos(a)*radius-.025-v*v*.15);hu.push(i/28,v);
    if(j<14&&i<28){const n=j*29+i;hi.push(n,n+29,n+1,n+1,n+29,n+30);}
  }
  const hood=new T.BufferGeometry();hood.setAttribute('position',new T.Float32BufferAttribute(hp,3));hood.setAttribute('uv',new T.Float32BufferAttribute(hu,2));hood.setIndex(hi);hood.computeVertexNormals();part(head,cloth,hood);
  tube(head,leather,[[-.17,-.12,.16],[-.20,.12,.18],[-.14,.33,.10],[0,.42,-.10],[.14,.33,.10],[.20,.12,.18],[.17,-.12,.16]],.013,28);
  ball(head,horn,[0,.025,.07],[.18,.22,.17]);
  // Swept beak surface, rather than a cone: broad base, sharp ridge, hooked tip.
  const bp=[],bu=[],bi=[];
  for(let j=0;j<=16;j++)for(let i=0;i<=16;i++){
    const t=j/16,a=i/16*Math.PI*2,w=.105*Math.pow(1-t,.72)+.001;
    bp.push(Math.sin(a)*w,-.025-t*.08-t*t*t*.13+Math.cos(a)*w*.68,.18+t*.45);bu.push(i/16,t);
    if(j<16&&i<16){const n=j*17+i;bi.push(n,n+1,n+17,n+1,n+18,n+17);}
  }
  const beak=new T.BufferGeometry();beak.setAttribute('position',new T.Float32BufferAttribute(bp,3));beak.setAttribute('uv',new T.Float32BufferAttribute(bu,2));beak.setIndex(bi);beak.computeVertexNormals();part(head,horn,beak);
  tube(head,metal,[[0,-.07,.20],[0,-.10,.37],[0,-.15,.52],[0,-.23,.62]],.004,12);
  for(const side of [-1,1]){
    const x=side*.095;
    part(head,metal,new T.TorusGeometry(.071,.012,6,24),[x,.075,.205],[0,side*.15,0]);
    ball(head,lens,[x,.075,.207],[.059,.059,.020]);
    part(head,metal,new T.TorusGeometry(.083,.005,4,24),[x,.075,.202],[0,side*.15,0]);
  }
  // Curved, keeled feather geometry. All 156 overlapping feathers share one draw.
  const fp=[],fc=[],fu=[],fi=[];
  for(let j=0;j<=10;j++)for(let i=0;i<=4;i++){
    const t=j/10,u=i/2-1,w=.12*Math.pow(Math.sin(Math.PI*t),.75)*(1-t*.35)*(1+.12*Math.sin(j*7+i));
    fp.push(u*w,-t*.56,.025*(1-u*u)*Math.sin(t*Math.PI)+t*t*.055);
    fu.push(i/4,t);const c=.66+.26*(1-Math.abs(u))+.09*Math.cos(t*25);fc.push(c*.82,c*.91,c);
    if(j<10&&i<4){const n=j*5+i;fi.push(n,n+1,n+5,n+1,n+6,n+5);}
  }
  const fg=new T.BufferGeometry();fg.setAttribute('position',new T.Float32BufferAttribute(fp,3));fg.setAttribute('uv',new T.Float32BufferAttribute(fu,2));fg.setAttribute('color',new T.Float32BufferAttribute(fc,3));fg.setIndex(fi);fg.computeVertexNormals();
  const feathers=new T.InstancedMesh(fg,plumage,156);feathers.name='Layered_blue_black_feathers';feathers.castShadow=true;feathers.receiveShadow=true;cape.add(feathers);
  let featherIndex=0;const featherTransforms=[];
  function featherAt(x,y,z,yaw,tilt,scale,seed){dummy.position.set(x,y,z);dummy.rotation.set(tilt,yaw,Math.sin(seed*12.3)*.12);dummy.scale.set(scale*(.86+.10*Math.sin(seed*8)),scale,scale);dummy.updateMatrix();feathers.setMatrixAt(featherIndex,dummy.matrix);feathers.setColorAt(featherIndex,new T.Color().setHSL(.60+Math.sin(seed)*.025,.20,.25+Math.sin(seed*3.7)*.045));featherTransforms.push(dummy.matrix.clone());featherIndex++;}
  for(let row=0;row<8;row++)for(let col=0;col<18;col++){
    const a=-2.62+(col+(row%2)*.4)/17*5.24,r=.44-row*.014;
    featherAt(Math.sin(a)*r,1.59-row*.132,-Math.cos(a)*r-.015,Math.PI-a,-.20-row*.012,1+row*.015,row*18+col);
  }
  for(let i=0;i<12;i++){const a=-2.6+i/11*5.2;featherAt(Math.sin(a)*.37,1.68,-Math.cos(a)*.28,Math.PI-a,-.65,.70,160+i);}
  feathers.instanceMatrix.needsUpdate=true;feathers.instanceColor.needsUpdate=true;feathers.computeBoundingBox();feathers.computeBoundingSphere();
  const arms=[],legs=[];
  for(const side of [-1,1]){
    const arm=new T.Group();arm.position.set(side*.31,1.49,.02);arm.rotation.z=side*.09;body.add(arm);arms.push(arm);
    bone(arm,cloth,[0,0,0],[side*.025,-.33,.025],.085,.09);bone(arm,cloth,[side*.025,-.33,.025],[side*.02,-.62,.04],.064,.085);
    ball(arm,leather,[side*.02,-.65,.055],[.066,.105,.055]);
    for(let f=0;f<3;f++)tube(arm,horn,[[side*(f-1)*.035,-.68,.085],[side*(f-1)*.044,-.79,.13],[side*(f-1)*.05,-.85,.18],[side*(f-1)*.047,-.89,.14]],.013-f*.001,10);
    tube(arm,horn,[[side*.05,-.64,.04],[side*.105,-.72,.09],[side*.08,-.78,.15]],.018,10);
    part(arm,metal,new T.TorusGeometry(.077,.009,4,16),[side*.02,-.56,.04],[Math.PI/2,0,0]);
    const leg=new T.Group();leg.position.set(side*.145,.79,.015);body.add(leg);legs.push(leg);
    bone(leg,cloth,[0,0,0],[side*.018,-.36,.035],.075,.12);bone(leg,horn,[side*.018,-.35,.035],[side*.018,-.71,.025],.035,.055);
    for(let j=0;j<4;j++)part(leg,leather,new T.TorusGeometry(.042+j*.003,.008,4,12),[side*.018,-.43-j*.055,.03],[Math.PI/2,0,0]);
    for(let f=0;f<3;f++)tube(leg,horn,[[side*.018,-.70,.025],[(f-1)*.075,-.75,.18],[(f-1)*.11,-.755,.29],[(f-1)*.105,-.77,.32]],.019-f*.002,10);
    tube(leg,horn,[[side*.018,-.70,.025],[side*.025,-.75,-.10],[side*.045,-.77,-.13]],.017,8);
  }
  for(const {parent,material,geometries} of buckets.values()){
    const mesh=new T.Mesh(merge(geometries,false),material);mesh.castShadow=true;mesh.receiveShadow=true;parent.add(mesh);geometries.forEach(g=>g.dispose());
  }
  let phase=0,lastX=null,lastZ=null;const emissive=new T.Color(0xf3b785);
  return {root,feathers,featherTransforms,materials,head,
    update(dt,t,e,player){
      const distance=lastX===null?0:Math.hypot(e.x-lastX,e.z-lastZ),speed=Math.min(1,distance/Math.max(dt,.001)/1.4);lastX=e.x;lastZ=e.z;phase+=dt*(speed>0.03?5.8:1);
      root.position.set(e.x,e.y,e.z);root.rotation.y=Number.isFinite(e.facing)?e.facing:Math.atan2(player.x-e.x,player.z-e.z);
      const anticipating=['windup','comboWindup'].includes(e.phase),wind=anticipating?Math.sin(Math.min(1,1-e.timer/(e.duration??.8))*Math.PI/2):0;
      const strike=['strike','lunge'].includes(e.phase)?Math.sin((1-e.timer/(e.duration??.18))*Math.PI):e.phase==='recover'?Math.max(0,e.timer/(e.duration??.72))*.35:0;
      const rushing=e.phase==='lunge'?1:0,casting=e.attack==='feather',stagger=e.phase==='stagger'?Math.sin(e.timer/.35*Math.PI):0;
      body.position.y=Math.abs(Math.sin(phase))*.025*speed-wind*.045;body.rotation.x=-.06*speed-wind*.08-rushing*.28+stagger*.16;body.rotation.y=(wind*.18-strike*.3)*(e.chain?-1:1);
      for(let i=0;i<2;i++){
        const s=i?1:-1,attackArm=(e.chain??0)%2===i;
        legs[i].rotation.x=Math.sin(phase+i*Math.PI)*(.25+rushing*.1)*speed;
        arms[i].rotation.x=-Math.sin(phase+i*Math.PI)*.20*speed+(attackArm?-wind*(casting?1.85:1.1)+strike*1.2:-wind*.35)-rushing*.95;
        arms[i].rotation.z=s*(.09+wind*(casting?.08:.13)+strike*.08);arms[i].rotation.y=attackArm?wind*.26-strike*.3:0;
      }
      head.rotation.y=Math.sin(t*.8+e.id)*.035;head.rotation.x=wind*.08+stagger*.12;cape.rotation.x=Math.sin(t*2+e.id)*.025+speed*.04+rushing*.12;cape.rotation.z=Math.sin(phase)*.018*speed;
      for(const m of [cloth,leather,horn,plumage]){m.emissive.copy(emissive);m.emissiveIntensity=e.flash>0?Math.min(1,e.flash/.12)*.20:0;}
      lens.emissiveIntensity=.12+wind*.8;
    }
  };
}
