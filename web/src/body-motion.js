// A short anticipation, airborne leg tuck and soft landing, on the existing game rig.
export function createBodyMotion(T,root,bones){
  const get=name=>{const b=bones.find(o=>o.name.replaceAll(':','').endsWith(name));if(!b)throw new Error(`Missing jump joint: ${name}`);return b;};
  const local=b=>root.worldToLocal(b.getWorldPosition(new T.Vector3()));
  root.updateMatrixWorld(true);
  const hips=get('Hips'),rootQ=new T.Quaternion(),parentQ=new T.Quaternion(),worldQ=new T.Quaternion(),delta=new T.Quaternion();
  const legs=['Left','Right'].map(side=>{const foot=get(side+'Foot');root.getWorldQuaternion(rootQ);return {side,upper:get(side+'UpLeg'),knee:get(side+'Leg'),foot,base:local(foot).clone(),flat:rootQ.clone().invert().multiply(foot.getWorldQuaternion(new T.Quaternion()))};});
  let wasGrounded=true,airTime=0,landingTime=0,preparing=false,planted=legs.map(l=>l.base.clone()),state={phase:'ground',balance:0,crouch:0,tuck:0};
  function aim(b,child,direction,weight){const from=child.getWorldPosition(new T.Vector3()).sub(b.getWorldPosition(new T.Vector3())).normalize(),to=direction.normalize().applyQuaternion(rootQ);delta.setFromUnitVectors(from,to);b.getWorldQuaternion(worldQ);b.parent.getWorldQuaternion(parentQ).invert();const target=parentQ.multiply(delta).multiply(worldQ);b.quaternion.slerp(target,weight);b.updateMatrixWorld(true);}
  function solve(leg,target,weight){
    const shoulder=local(leg.upper),knee=local(leg.knee),foot=local(leg.foot),a=shoulder.distanceTo(knee),b=knee.distanceTo(foot),axis=target.clone().sub(shoulder),distance=Math.min(axis.length(),(a+b)*.999);axis.normalize();
    const along=(a*a-b*b+distance*distance)/(2*distance),bend=Math.sqrt(Math.max(0,a*a-along*along)),plane=new T.Vector3(Math.sign(shoulder.x)*.08,0,1).projectOnPlane(axis).normalize(),elbow=shoulder.clone().addScaledVector(axis,along).addScaledVector(plane,bend);
    aim(leg.upper,leg.knee,elbow.sub(shoulder),weight);aim(leg.knee,leg.foot,target.clone().sub(local(leg.knee)),weight);
    leg.foot.parent.getWorldQuaternion(parentQ).invert();const desired=parentQ.multiply(rootQ).multiply(leg.flat);leg.foot.quaternion.slerp(desired,weight);leg.foot.updateMatrixWorld(true);
  }
  return {
    update(dt,grounded,motion={}){
      if(grounded&&wasGrounded&&!(motion.charge>0)&&landingTime<=0){preparing=false;state={phase:'ground',balance:0,crouch:0,tuck:0};return state;}
      root.updateMatrixWorld(true);root.getWorldQuaternion(rootQ);
      const charge=motion.charge??0,vy=motion.velocityY??0,height=Math.max(0,motion.groundDistance??1);
      if(charge>0&&!preparing){planted=legs.map(l=>local(l.foot).clone());preparing=true;}
      if(!grounded&&wasGrounded){airTime=0;landingTime=0;preparing=false;}
      if(grounded&&!wasGrounded){landingTime=.24;planted=legs.map(l=>l.base.clone());}
      let crouch=0,tuck=0,weight=0,balance=0,phase='ground';
      if(charge>0&&grounded){phase='prepare';crouch=.135*T.MathUtils.smoothstep(charge,0,1);weight=1;balance=.16*charge;}
      else if(!grounded){
        airTime+=dt;phase='air';const apex=1-Math.min(1,Math.abs(vy)/6.25),ready=vy<0?T.MathUtils.smoothstep(height,0,.32):1;
        tuck=T.MathUtils.smoothstep(airTime,.025,.15)*(.68+.32*apex)*ready;crouch=.07*(1-T.MathUtils.smoothstep(airTime,0,.11));weight=1;balance=.30+.45*tuck;
      }else if(landingTime>0){landingTime=Math.max(0,landingTime-dt);const p=1-landingTime/.24;phase='land';crouch=.13*Math.sin(Math.PI*Math.pow(p,.75));weight=1-T.MathUtils.smoothstep(p,.7,1);balance=.15*Math.sin(Math.PI*p);}
      else preparing=false;
      if(phase==='land')crouch*=weight;
      if(weight>0){
        const position=hips.getWorldPosition(new T.Vector3()).add(new T.Vector3(0,-crouch,0).applyQuaternion(rootQ));hips.position.copy(hips.parent.worldToLocal(position));root.updateMatrixWorld(true);
        for(let i=0;i<legs.length;i++){const target=(phase==='prepare'?planted[i]:legs[i].base).clone();if(phase==='air'){target.y+=.18*tuck*(i?1:.92);target.z-=.11*tuck+(i?-.018:.018)*tuck;}solve(legs[i],target,weight);}
      }
      wasGrounded=grounded;state={phase,balance,crouch:+crouch.toFixed(4),tuck:+tuck.toFixed(4)};return state;
    },
    snapshot(){return {...state,feet:legs.map(l=>local(l.foot).toArray())};}
  };
}
