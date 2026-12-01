export const ARM_PROPORTIONS=Object.freeze({upper:1.14,lower:1.14});

// These cloth anchors share each limb segment's rotation, without inheriting wrist twist.
export function addSleeveGuides(T,bones){
  const result=[...bones];
  const find=name=>bones.find(b=>b.name.replaceAll(':','').endsWith(name));
  for(const side of ['Left','Right']){
    const upper=find(side+'Arm'),lower=find(side+'ForeArm'),hand=find(side+'Hand');
    for(const [name,parent,position] of [[side+'UpperSleeveEnd',upper,lower.position],[side+'SleeveCuff',lower,hand.position]]){
      const guide=new T.Bone();guide.name=name;guide.position.copy(position);parent.add(guide);result.push(guide);
    }
  }
  return result;
}
