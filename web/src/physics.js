// Capsule-like horizontal collision and swept vertical landing, in metres.
export const RADIUS=.29,HEIGHT=1.8;
export function supportHeight(surfaces,x,z,ceiling=Infinity){let best=-Infinity;for(const s of surfaces){if(x<s.minX||x>s.maxX||z<s.minZ||z>s.maxZ)continue;let y=s.height;if(s.ramp){const r=s.ramp,t=(z-r.z0)/(r.z1-r.z0);y=r.y0+(r.y1-r.y0)*t;}if(y<=ceiling+.001&&y>best)best=y;}return best;}
export function blocked(obstacles,x,z,y){for(const b of obstacles){if(y+.15>=b.maxY||y+HEIGHT<=b.minY)continue;if(b.radius){if((x-b.cx)**2+(z-b.cz)**2<(b.radius+RADIUS)**2)return true;continue;}const nx=Math.max(b.minX,Math.min(x,b.maxX)),nz=Math.max(b.minZ,Math.min(z,b.maxZ));if((x-nx)**2+(z-nz)**2<RADIUS**2)return true;}return false;}
export function stepPlayer(p,dt,input,world){
  const before={x:p.position.x,y:p.position.y,z:p.position.z};
  if(input.jump&&p.grounded){p.velocityY=6.25;p.grounded=false;}
  const steps=Math.max(1,Math.ceil(Math.hypot(input.dx,input.dz)*dt/.16));
  for(let i=0;i<steps;i++){
    const dx=input.dx*dt/steps,dz=input.dz*dt/steps;
    for(const [axis,delta] of [['x',dx],['z',dz]]){
      let nx=p.position.x,nz=p.position.z;
      if(axis==='x')nx+=delta;else nz+=delta;
      nx=Math.max(world.bounds.minX,Math.min(world.bounds.maxX,nx));nz=Math.max(world.bounds.minZ,Math.min(world.bounds.maxZ,nz));
      const floor=supportHeight(world.surfaces,nx,nz,p.position.y+.29);
      const candidateY=p.grounded?Math.max(p.position.y,floor):p.position.y;
      if(!blocked(world.obstacles,nx,nz,candidateY)){p.position.x=nx;p.position.z=nz;if(p.grounded&&Number.isFinite(floor)&&floor>p.position.y)p.position.y=floor;}
    }
  }
  const previousY=p.position.y;
  p.velocityY-=17.5*dt;p.position.y+=p.velocityY*dt;
  if(p.velocityY>0)for(const b of world.obstacles){if(previousY+HEIGHT>b.minY+.001||p.position.y+HEIGHT<b.minY)continue;const nx=Math.max(b.minX,Math.min(p.position.x,b.maxX)),nz=Math.max(b.minZ,Math.min(p.position.z,b.maxZ));if((p.position.x-nx)**2+(p.position.z-nz)**2<RADIUS**2){p.position.y=b.minY-HEIGHT;p.velocityY=0;}}
  const floor=supportHeight(world.surfaces,p.position.x,p.position.z,previousY+.12);
  if(Number.isFinite(floor)&&p.position.y<=floor&&p.velocityY<=0){p.position.y=floor;p.velocityY=0;p.grounded=true;}else p.grounded=false;
  if(p.position.y<(world.killY??-8)){p.position.copy(world.respawn??world.spawn);p.velocityY=0;p.grounded=true;}
  return Math.hypot(p.position.x-before.x,p.position.z-before.z)/dt;
}
