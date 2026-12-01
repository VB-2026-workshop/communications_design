// One layout drives geometry, collision, navigation and the route map.
export const KEEPER={x:-1.8,y:-3.6,z:-152};
export const ARCHIVE={x:0,y:-7.2,z:-216};
export const ARENA={minX:-9,maxX:9,minZ:-176,maxZ:-149,height:-3.6};
export const RAMPS=[{minX:-3,maxX:3,minZ:-107,maxZ:-96,ramp:{z0:-96,z1:-107,y0:0,y1:-3.6}},{minX:-3,maxX:3,minZ:-189,maxZ:-176,ramp:{z0:-176,z1:-189,y0:-3.6,y1:-7.2}}];
export function mazePlan(level=1){
  const cells=level===1?[[2,0],[2,1],[1,1],[1,2],[1,3],[2,3],[3,3],[3,4],[2,4],[2,5],[2,6],[3,0],[4,0],[4,1],[0,1],[0,2],[4,3],[4,4],[1,5],[0,5],[0,6]]:[[2,0],[2,1],[3,1],[3,2],[3,3],[2,3],[1,3],[1,4],[2,4],[1,0],[0,0],[0,1],[4,1],[4,2],[4,3],[0,3],[0,4]];
  const z0=level===1?-110:-192,y=level===1?-3.6:-7.2,size=6,set=new Set(cells.map(c=>c.join(',')));
  const nodes=cells.map(([c,r])=>({id:c+','+r,c,r,x:(c-2)*size,y,z:z0-r*size}));
  const floors=nodes.map(n=>({minX:n.x-3,maxX:n.x+3,minZ:n.z-3,maxZ:n.z+3,height:y})),walls=[];
  for(const n of nodes)for(const [dc,dr] of [[1,0],[-1,0],[0,1],[0,-1]]){
    if(set.has((n.c+dc)+','+(n.r+dr)))continue;
    if(n.c===2&&n.r===0&&dr===-1)continue;
    if(level===1&&n.c===2&&n.r===6&&dr===1)continue;
    const x=n.x+dc*3,z=n.z-dr*3,w=dc?.38:6.38,d=dr?.38:6.38;
    walls.push({minX:x-w/2,maxX:x+w/2,minZ:z-d/2,maxZ:z+d/2,minY:y-.3,maxY:y+4.3});
  }
  return {level,nodes,floors,walls,y,z0,size};
}
export function mazeRoute(plan,from,to){
  const nearest=p=>plan.nodes.reduce((a,b)=>Math.hypot(a.x-p.x,a.z-p.z)<Math.hypot(b.x-p.x,b.z-p.z)?a:b);
  const start=nearest(from),end=nearest(to),byId=new Map(plan.nodes.map(n=>[n.id,n])),queue=[start.id],previous=new Map([[start.id,null]]);
  for(let i=0;i<queue.length&&!previous.has(end.id);i++){
    const n=byId.get(queue[i]);for(const [dc,dr] of [[1,0],[-1,0],[0,1],[0,-1]]){const id=(n.c+dc)+','+(n.r+dr);if(byId.has(id)&&!previous.has(id)){previous.set(id,n.id);queue.push(id);}}
  }
  if(!previous.has(end.id))return [];
  const route=[];for(let id=end.id;id!==null;id=previous.get(id))route.unshift(byId.get(id));return route;
}
