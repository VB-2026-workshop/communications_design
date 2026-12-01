import {mazeRoute,KEEPER,ARCHIVE,ARENA,RAMPS} from './dungeon-layout.js';
export function passageRoute(player,plan){
  if(player.z>-107){const city=player.y>1.5?[player,{x:10,z:-3},{x:0,z:-3}]:[player,{x:0,z:player.z}];return [...city,{x:0,z:-107},...mazeRoute(plan,plan.nodes[0],KEEPER),{x:0,z:-149}];}
  if(player.z>-149)return [player,...mazeRoute(plan,player,KEEPER),{x:0,z:-149}];
  return [player];
}
export function createRouteMap(small,big){
  const canvases=[small,big];let tick=0;
  function draw(canvas,player,yaw,campaign,world,depth){
    const ctx=canvas.getContext('2d'),w=canvas.width,h=canvas.height,expanded=canvas===big;
    let minZ=-99,maxZ=20,minX=-19,maxX=19;
    if(campaign.stage!=='signals'&&player.z<-92){minZ=campaign.stage==='depth'||campaign.stage==='complete'?-223:-179;maxZ=-92;}
    else if(campaign.stage!=='signals'&&expanded)minZ=campaign.stage==='depth'||campaign.stage==='complete'?-223:-179;
    const scale=Math.min((w-30)/(maxX-minX),(h-40)/(maxZ-minZ)),cx=w/2;
    const xy=p=>[cx+p.x*scale,20+(p.z-minZ)*scale];
    ctx.clearRect(0,0,w,h);ctx.fillStyle='#0d2228';ctx.fillRect(0,0,w,h);ctx.strokeStyle='#91af9c0d';ctx.lineWidth=1;
    for(let x=0;x<w;x+=22){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,h);ctx.stroke();}for(let y=0;y<h;y+=22){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(w,y);ctx.stroke();}
    const rect=(s,fill)=>{const [x,y]=xy({x:s.minX,z:s.minZ});ctx.fillStyle=fill;ctx.fillRect(x,y,(s.maxX-s.minX)*scale,(s.maxZ-s.minZ)*scale);};
    rect({minX:-7,maxX:7,minZ:-94,maxZ:18},'#50625c');rect({minX:7.5,maxX:12.5,minZ:-46,maxZ:-6},'#687267');
    if(campaign.stage!=='signals'){for(const s of depth.mapFloors)rect(s,s.height===-7.2?'#465c60':'#626d60');for(const r of RAMPS.slice(0,depth.plans.length))rect(r,'#ad926155');}
    const line=(points,color,width=2)=>{if(!points.length)return;ctx.strokeStyle=color;ctx.lineWidth=width;ctx.setLineDash([4,4]);ctx.beginPath();points.forEach((p,i)=>{const [x,y]=xy(p);if(i)ctx.lineTo(x,y);else ctx.moveTo(x,y);});ctx.stroke();ctx.setLineDash([]);};
    let target,route=[];
    if(campaign.stage==='signals'){
      const candidates=world.beacons.filter(b=>!b.found);target=candidates.sort((a,b)=>Math.hypot(a.x-player.x,a.z-player.z)-Math.hypot(b.x-player.x,b.z-player.z))[0];
      if(target){if(player.y>1.5)route.push(player,{x:10,z:-3});else route.push(player);if(target.y>1.5)route.push({x:0,z:player.z},{x:0,z:-3},{x:10,z:-3},{x:10,z:target.z});else route.push({x:0,z:route.at(-1).z},{x:0,z:target.z},target);}
    }else if(campaign.stage==='maze'){
      target=KEEPER;route=[...passageRoute(player,depth.plans[0]),KEEPER];
    }else if(campaign.stage==='ambush'){target={x:0,z:-166};route=[...passageRoute(player,depth.plans[0]),{x:0,z:player.z>-149?-149:player.z},{x:0,z:-158},target];}
    else{target=ARCHIVE;const plan=depth.plans[1],first=passageRoute(player,depth.plans[0]);route=player.z>-189?[...first,{x:0,z:player.z>-176?-176:player.z},{x:0,z:-189},...mazeRoute(plan,plan.nodes[0],ARCHIVE)]:[player,...mazeRoute(plan,player,ARCHIVE),ARCHIVE];}
    line(route,'#edc483',expanded?3:2);
    const dot=(p,color,r=3)=>{const [x,y]=xy(p);ctx.fillStyle=color;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();};
    world.beacons.forEach(b=>dot(b,b.found?'#ecd19d':'#79c4c3',4));if(campaign.stage!=='signals')dot(KEEPER,'#e7c28c',5);if(depth.plans.length>1)dot(ARCHIVE,'#9edbde',5);
    if(target){const [x,y]=xy(target);ctx.strokeStyle='#f6dca6';ctx.beginPath();ctx.arc(x,y,8+Math.sin(tick)*1.5,0,Math.PI*2);ctx.stroke();}
    const [x,y]=xy(player);ctx.save();ctx.translate(x,y);ctx.rotate(-yaw);ctx.fillStyle='#eef6e6';ctx.beginPath();ctx.moveTo(0,8);ctx.lineTo(-5,-5);ctx.lineTo(5,-5);ctx.closePath();ctx.fill();ctx.restore();
    ctx.fillStyle='#a9c2bc';ctx.font=(expanded?'14':'12')+'px Segoe UI,sans-serif';ctx.fillText('N',10,17);ctx.fillText('↑',10,34);
    canvas.setAttribute('aria-label',campaign.stage==='signals'?'訊號燈位置與玩家路線圖':'地下迴廊、已解鎖區域與玩家路線圖');
  }
  return {update(dt,player,yaw,campaign,world,depth,force=false){tick+=dt;if(!force&&Math.floor(tick*6)===this.last)return;this.last=Math.floor(tick*6);for(const canvas of canvases)if(canvas===small||!canvas.closest('.hidden'))draw(canvas,player,yaw,campaign,world,depth);}};
}
