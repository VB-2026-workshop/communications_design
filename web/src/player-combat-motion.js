// Bone overlays in character coordinates; the mesh, shared clothing skin and rear camera stay intact.
export function createPlayerCombatMotion(T,root,bones){
  const get=name=>{const b=bones.find(o=>o.name.replaceAll(':','').endsWith(name));if(!b)throw Error('Missing combat joint: '+name);return b;};
  const point=b=>root.worldToLocal(b.getWorldPosition(new T.Vector3()));
  root.updateMatrixWorld(true);
  const hips=get('Hips'),spine=get('Spine'),chest=get('Spine2'),head=get('Head'),baseHip=point(hips).clone();
  const rootQ=new T.Quaternion(),parentQ=new T.Quaternion(),worldQ=new T.Quaternion(),delta=new T.Quaternion(),axisWorld=new T.Vector3();
  const legs=['Left','Right'].map(side=>{const foot=get(side+'Foot');root.getWorldQuaternion(rootQ);return {side,upper:get(side+'UpLeg'),lower:get(side+'Leg'),foot,base:point(foot).clone(),flat:rootQ.clone().invert().multiply(foot.getWorldQuaternion(new T.Quaternion()))};});
  const smooth=(v,a,b)=>T.MathUtils.smoothstep(v,a,b),envelope=p=>smooth(p,0,.12)*(1-smooth(p,.78,1));
  function track(keys,p){for(let i=1;i<keys.length;i++)if(p<=keys[i][0]){const a=keys[i-1],b=keys[i],t=smooth(p,a[0],b[0]);return a.slice(1).map((v,j)=>T.MathUtils.lerp(v,b[j+1],t));}return keys.at(-1).slice(1);}
  function rotate(b,axis,angle){if(Math.abs(angle)<1e-7)return;axisWorld.copy(axis).applyQuaternion(rootQ);delta.setFromAxisAngle(axisWorld,angle);b.getWorldQuaternion(worldQ);b.parent.getWorldQuaternion(parentQ).invert();b.quaternion.copy(parentQ.multiply(delta).multiply(worldQ));b.updateMatrixWorld(true);}
  function aim(b,child,direction,weight){const from=child.getWorldPosition(new T.Vector3()).sub(b.getWorldPosition(new T.Vector3())).normalize(),to=direction.clone().normalize().applyQuaternion(rootQ);delta.setFromUnitVectors(from,to);b.getWorldQuaternion(worldQ);b.parent.getWorldQuaternion(parentQ).invert();b.quaternion.slerp(parentQ.multiply(delta).multiply(worldQ),weight);b.updateMatrixWorld(true);}
  function solveLeg(leg,target,weight){
    const a=point(leg.upper),k=point(leg.lower),f=point(leg.foot),l1=a.distanceTo(k),l2=k.distanceTo(f),direction=target.clone().sub(a),d=Math.max(.02,Math.min(direction.length(),(l1+l2)*.995));direction.normalize();
    const along=(l1*l1-l2*l2+d*d)/(2*d),bend=Math.sqrt(Math.max(0,l1*l1-along*along)),plane=new T.Vector3(Math.sign(a.x)*.08,0,1).projectOnPlane(direction).normalize();
    const knee=a.clone().addScaledVector(direction,along).addScaledVector(plane,bend);aim(leg.upper,leg.lower,knee.sub(a),weight);aim(leg.lower,leg.foot,target.clone().sub(point(leg.lower)),weight);
    leg.foot.parent.getWorldQuaternion(parentQ).invert();leg.foot.quaternion.slerp(parentQ.multiply(rootQ).multiply(leg.flat),weight);leg.foot.updateMatrixWorld(true);
  }
  const X=new T.Vector3(1,0,0),Y=new T.Vector3(0,1,0),Z=new T.Vector3(0,0,1);
  let state={phase:'idle',progress:0,crouch:0,twist:0,lean:[0,0],activeHand:null};
  return {
    update(dt,speed,grounded,motion={},jump={phase:'ground'}){
      const attack=motion.attack,dodge=motion.dodge,hurt=motion.hurt,guard=motion.guard;
      if(!attack&&!dodge&&!hurt&&!guard){state={phase:'idle',progress:0,crouch:0,twist:0,lean:[0,0],activeHand:null};return {};}
      root.updateMatrixWorld(true);root.getWorldQuaternion(rootQ);
      let phase='idle',p=0,crouch=0,pitch=0,roll=0,twist=0,shiftX=0,shiftZ=0,weight=0,activeHand=null,grip=0;
      const targets={};let localDodge=new T.Vector3();
      if(guard){
        p=guard.progress;weight=smooth(p,0,.09);phase='guard';crouch=.07*weight;pitch=.08*weight;
        for(const side of ['Left','Right']){const sign=side==='Right'?-1:1;targets[side]={position:[sign*.35,1.30,.32],weight,handDirection:[sign*.05,.35,.9],grip:.45};}
      }
      if(attack){
        p=attack.progress;weight=envelope(p);const melee=attack.kind==='melee';phase=melee?(p<.27?'windup':p<.58?'swing':'recover'):'cast';activeHand=melee&&(attack.sequence%2===0)?'Left':'Right';
        const handXSign=activeHand==='Right'?-1:1,values=track([[0,0,0],[.24,-.42,.05],[.43,.55,.085],[.72,.28,.045],[1,0,0]],p);
        twist=melee?values[0]*-handXSign:Math.sin(p*Math.PI)*.12;crouch=melee?values[1]:Math.sin(p*Math.PI)*.055;pitch=melee?Math.sin(p*Math.PI)*.10:Math.sin(p*Math.PI)*.09;shiftX=melee?handXSign*Math.sin(p*2*Math.PI)*.025:0;shiftZ=Math.sin(p*Math.PI)*.035;
        for(const side of ['Left','Right']){
          const sign=side==='Right'?-1:1;
          let position=side===activeHand?(melee?track([[0,.36,.91,.10],[.24,.58,1.47,-.07],[.39,.51,1.36,.36],[.58,-.02,1.14,.47],[.80,.43,1.08,.35],[1,.36,.91,.10]],p):track([[0,.36,.91,.10],[.24,.40,1.37,.18],[.43,.30,1.36,.45],[.68,.34,1.24,.40],[1,.36,.91,.10]],p)):[.34,1.17,.27];
          position=[position[0]*sign,position[1],position[2]];
          const handDirection=melee&&side===activeHand?track([[0,sign*.03,-1,.1],[.24,sign*.16,.52,.8],[.40,-sign*.5,-.25,.8],[.62,-sign*.8,-.55,.4],[1,sign*.03,-1,.1]],p):[sign*.03,-.35,.88];
          targets[side]={position,weight,handDirection,grip:melee&&side===activeHand?.75:0};
        }
        grip=melee?.75:0;
      }
      if(dodge){
        p=dodge.progress;weight=envelope(p);phase='dodge';activeHand=null;grip=0;
        localDodge.set(dodge.x,0,dodge.z).applyQuaternion(rootQ.clone().invert());if(localDodge.length()<.01)localDodge.z=1;localDodge.normalize();
        crouch=.22*weight;pitch=localDodge.z*.24*weight;roll=-localDodge.x*.23*weight;twist=-localDodge.x*.14*weight;shiftX=localDodge.x*.045*weight;shiftZ=localDodge.z*.04*weight;
        for(const side of ['Left','Right']){const sign=side==='Right'?-1:1;targets[side]={position:[sign*.40-localDodge.x*.04,1.15,.23-localDodge.z*.035],weight,handDirection:[sign*.08,-.65,.6],grip:0};}
      }
      if(hurt){
        p=hurt.progress;weight=smooth(p,0,.07)*(1-smooth(p,.28,1));phase='hurt';activeHand=null;grip=0;
        const direction=new T.Vector3(hurt.x,0,hurt.z).applyQuaternion(rootQ.clone().invert()).normalize();
        crouch=.105*weight;pitch=direction.z*.28*weight;roll=-direction.x*.24*weight;twist=direction.x*.10*weight;shiftX=direction.x*.025*weight;shiftZ=direction.z*.025*weight;
        for(const side of ['Left','Right']){const sign=side==='Right'?-1:1;targets[side]={position:[sign*.38,1.20,.26],weight,handDirection:[sign*.06,-.45,.8],grip:.1};}
      }
      const onGround=grounded&&jump.phase==='ground',walkingFeet=legs.map(l=>point(l.foot).clone());if(!onGround)crouch=0;
      const hipPosition=hips.getWorldPosition(new T.Vector3()).add(new T.Vector3(shiftX,-crouch,shiftZ).applyQuaternion(rootQ));hips.position.copy(hips.parent.worldToLocal(hipPosition));root.updateMatrixWorld(true);
      rotate(hips,Y,-twist*.22);rotate(spine,X,pitch*.45);rotate(spine,Z,roll*.45);rotate(spine,Y,twist*.38);rotate(chest,X,pitch*.55);rotate(chest,Z,roll*.55);rotate(chest,Y,twist*.62);rotate(head,X,-pitch*.28);
      if(onGround){
        const legWeight=phase==='dodge'?1:.92;
        for(let i=0;i<legs.length;i++){
          const leg=legs[i],target=(speed>.3&&phase!=='dodge'?walkingFeet[i]:leg.base).clone();
          if(attack?.kind==='melee'&&speed<.3){const lead=leg.side!==activeHand;target.z+=(lead?.13:-.11)*weight;target.x+=Math.sign(leg.base.x)*.035*weight;}
          if(phase==='dodge'){const lead=localDodge.x>.1?(leg.base.x>0):localDodge.x<-.1?(leg.base.x<0):i===0,step=Math.sin(Math.PI*p)*weight*(lead?.24:-.16);target.x+=localDodge.x*step;target.z+=localDodge.z*step;target.y+=lead?Math.sin(Math.PI*p)*.035:0;}
          solveLeg(leg,target,legWeight);
        }
      }
      const hipDelta=point(hips).sub(baseHip);for(const target of Object.values(targets)){target.position[0]+=hipDelta.x;target.position[1]+=hipDelta.y;target.position[2]+=hipDelta.z;}
      state={phase,progress:+p.toFixed(3),crouch:+crouch.toFixed(3),twist:+twist.toFixed(3),lean:[+pitch.toFixed(3),+roll.toFixed(3)],activeHand,grip,impactHold:!!attack?.impactHold};
      return {armTargets:targets};
    },
    snapshot(){return {...state,feet:legs.map(l=>point(l.foot).toArray())};}
  };
}
