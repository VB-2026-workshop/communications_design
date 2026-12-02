import { ARM_PROPORTIONS } from './arm-proportions.js';
// Solve in character coordinates so the original rig's unusual local axes stay valid.
export function createNaturalArms(T,root,bones){
  const get=name=>{const b=bones.find(o=>o.name.replaceAll(':','').endsWith(name));if(!b)throw new Error(`Missing walking joint: ${name}`);return b;};
  root.updateMatrixWorld(true);
  const fingers=bones.filter(b=>/Hand(?:Thumb|Index|Middle|Ring|Pinky)\d/.test(b.name));
  const fingerRest=new Map(fingers.map(b=>[b,b.quaternion.clone()]));
  const optional=name=>bones.find(o=>o.name.replaceAll(':','').endsWith(name));
  const hip=get('Hips'),hipBind=root.worldToLocal(hip.getWorldPosition(new T.Vector3())).clone();
  const arms=['Left','Right'].map(side=>({side,sign:Math.sign(root.worldToLocal(get(side+'Arm').getWorldPosition(new T.Vector3())).x),upper:get(side+'Arm'),lower:get(side+'ForeArm'),hand:get(side+'Hand'),lowerRest:get(side+'ForeArm').position.clone(),handRest:get(side+'Hand').position.clone(),upperGuide:optional(side+'UpperSleeveEnd'),cuffGuide:optional(side+'SleeveCuff'),middle:get(side+'HandMiddle1'),index:get(side+'HandIndex1'),pinky:get(side+'HandPinky1')}));
  const rootQ=new T.Quaternion(),parentQ=new T.Quaternion(),worldQ=new T.Quaternion(),delta=new T.Quaternion(),v=new T.Vector3(),from=new T.Vector3(),to=new T.Vector3(),across=new T.Vector3(),desiredAcross=new T.Vector3(),cross=new T.Vector3();
  const localPoint=b=>root.worldToLocal(b.getWorldPosition(new T.Vector3()));
  function rotateWorld(b,q){b.getWorldQuaternion(worldQ);b.parent.getWorldQuaternion(parentQ).invert();b.quaternion.copy(parentQ.multiply(q).multiply(worldQ));b.updateMatrixWorld(true);}
  function aim(b,child,direction){from.subVectors(child.getWorldPosition(v),b.getWorldPosition(new T.Vector3())).normalize();to.copy(direction).normalize().applyQuaternion(rootQ);delta.setFromUnitVectors(from,to);rotateWorld(b,delta);}
  let stride=0;
  return {
    update(dt,speed,grounded,motion={}){
      for(const b of fingers)b.quaternion.copy(fingerRest.get(b));
      for(const a of arms){a.lower.position.copy(a.lowerRest).multiplyScalar(ARM_PROPORTIONS.upper);a.hand.position.copy(a.handRest).multiplyScalar(ARM_PROPORTIONS.lower);a.upperGuide?.position.copy(a.lower.position);a.cuffGuide?.position.copy(a.hand.position);}
      root.updateMatrixWorld(true);root.getWorldQuaternion(rootQ);
      // Opposite arm follows the actual opposite leg, rather than a separate drifting timer.
      const left=localPoint(get('LeftFoot')),right=localPoint(get('RightFoot'));
      const target=speed>.12&&grounded?T.MathUtils.clamp((left.z-right.z)*.85,-.42,.42):0;
      stride=T.MathUtils.lerp(stride,target,1-Math.exp(-dt*10));
      for(const a of arms){
        const swing=a.side==='Left'?-stride:stride;
        const shoulder=localPoint(a.upper),elbow=localPoint(a.lower),wrist=localPoint(a.hand),upperLength=shoulder.distanceTo(elbow),lowerLength=elbow.distanceTo(wrist);
        const strike=Math.sin(Math.PI*(motion.attack??0))*(a.side==='Right'?1:.25);
        const hipNow=localPoint(hip),balance=motion.balance??0,handZ=.10+swing*.34+balance*.18+strike*.24;
        let lateral=Math.max(.334,Math.abs(shoulder.x)+.115);
        // Swept palm/finger clearance: the longer arms can stay narrow most of the stride.
        for(const offsetY of [0,-.09,-.19]){
          const sampleY=shoulder.y-(upperLength+lowerLength)*.94+offsetY;
          const t=T.MathUtils.clamp((sampleY-(hipNow.y-.64))/.66,0,1),rx=.286+(1-t)*.11+.056,rz=.18+(1-t)*.045+.045;
          const normalizedZ=(handZ-(hipNow.z-hipBind.z))/rz;
          if(Math.abs(normalizedZ)<1)lateral=Math.max(lateral,a.sign*hipNow.x+rx*Math.sqrt(1-normalizedZ*normalizedZ));
          for(const [x,y,z,px,py,pz] of [[-.29,hipBind.y+.03,-.10,.06,.095,.06],[.28,hipBind.y-.035,-.12,.07,.095,.05]]){
            const cy=y+hipNow.y-hipBind.y,cz=z+hipNow.z-hipBind.z,dy=(sampleY-cy)/(py+.03),dz=(handZ-cz)/(pz+.03),d=dy*dy+dz*dz;
            if(d<1)lateral=Math.max(lateral,a.sign*(x+hipNow.x-hipBind.x)+(px+.03)*Math.sqrt(1-d));
          }
        }
        const handX=a.sign*lateral,dx=handX-shoulder.x,dz=handZ-shoulder.z,reach=(upperLength+lowerLength)*(.982-balance*.14-strike*.10);
        const drop=Math.sqrt(Math.max(.04,reach*reach-dx*dx-dz*dz)),targetHand=shoulder.clone().add(new T.Vector3(dx,-drop,dz));
        const combat=motion.armTargets?.[a.side],combatWeight=combat?.weight??0;
        if(combat){
          targetHand.lerp(new T.Vector3(...combat.position),combatWeight);
          // Crossing strikes stay in front of the coat; wind-up stays outside the shoulder.
          if(Math.abs(targetHand.x-hipNow.x)<.30&&targetHand.z<hipNow.z-hipBind.z+.27&&targetHand.z>hipNow.z-hipBind.z-.20&&targetHand.y<hipNow.y+.45)targetHand.z=hipNow.z-hipBind.z+.27;
          const offset=targetHand.clone().sub(shoulder),maximum=(upperLength+lowerLength)*.985;if(offset.length()>maximum)targetHand.copy(shoulder).add(offset.setLength(maximum));
        }
        const axis=targetHand.clone().sub(shoulder).normalize(),distance=shoulder.distanceTo(targetHand);
        const along=(upperLength*upperLength-lowerLength*lowerLength+distance*distance)/(2*distance),bend=Math.sqrt(Math.max(0,upperLength*upperLength-along*along)),bendPlane=new T.Vector3(a.sign*.12,0,1).projectOnPlane(axis).normalize();
        const targetElbow=shoulder.clone().addScaledVector(axis,along).addScaledVector(bendPlane,bend);
        aim(a.upper,a.lower,targetElbow.sub(shoulder));
        aim(a.lower,a.hand,targetHand.sub(localPoint(a.lower)));
        const handDirection=new T.Vector3(a.sign*.015,-1,swing*.4+.025);if(combat)handDirection.lerp(new T.Vector3(...combat.handDirection),combatWeight);handDirection.normalize();
        aim(a.hand,a.middle,handDirection);
        // Palms face the thighs, thumbs forward. Preserve a soft elbow and wrist.
        to.copy(handDirection).applyQuaternion(rootQ);
        across.subVectors(a.index.getWorldPosition(v),a.pinky.getWorldPosition(new T.Vector3())).projectOnPlane(to).normalize();
        desiredAcross.set(0,combatWeight,1-combatWeight).applyQuaternion(rootQ).projectOnPlane(to).normalize();
        const angle=Math.atan2(to.dot(cross.crossVectors(across,desiredAcross)),across.dot(desiredAcross));
        delta.setFromAxisAngle(to,angle);rotateWorld(a.hand,delta);
        // Slightly curled fingers, not the source animation's weapon grip.
        const curlAxis=desiredAcross.clone();
        for(const b of fingers.filter(b=>b.name.includes(a.side+'Hand'))){const number=Number(b.name.match(/(\d)$/)?.[1]??0);if(!number)continue;const thumb=b.name.includes('Thumb'),amount=(thumb?.06:number===1?.06:number===2?.10:.07)+(combat?.grip??0)*combatWeight*(thumb?.10:.44);delta.setFromAxisAngle(curlAxis,-a.sign*amount);rotateWorld(b,delta);}
      }
    },
    snapshot(){root.updateMatrixWorld(true);return Object.fromEntries(arms.map(a=>[a.side,{shoulder:localPoint(a.upper).toArray(),elbow:localPoint(a.lower).toArray(),wrist:localPoint(a.hand).toArray(),fingers:localPoint(a.middle).toArray()}]));}
  };
}
