"use strict";
// The same stone plinths are used by the skyline, collision, line of sight,
// minimap and click routing. A night has a frozen plan. A carrier's location
// or a festival beginning at midnight must never move an obstacle mid-roll.
const FrostAlleys=(()=>{
  const C=typeof module!=="undefined"?require("./civic"):FrostCivic;
  const {abs,max,min,hypot}=Math;
  const sides=[2.72,2.58,2.55,2.55,2.55,2.39,2.55,2.39,1.94,2.55,2.59,2.14,2.55,2.55,2.55];
  const bounds=Object.freeze({x:17.1,z:19.8});
  const reach=.372;
  const clearance=.048;
  const epsilon=1e-8;
  const clamp=(v,l,h)=>min(h,max(l,v));
  const distance=(a,b)=>hypot(a.x-b.x,a.z-b.z);
  const size=type=>sides[type]??2.55;
  function block(b){
    const {site,type}=b,{x,z}=C.plots[site],r=size(type);
    return {site,type,x,z,r,minX:x-r,maxX:x+r,minZ:z-r,maxZ:z+r};
  }
  function make(buildings){
    const walls=buildings.map(block).sort((a,b)=>a.site-b.site);
    return {walls,ways:new Map()};
  }
  function open(map,x,z,r=reach){
    if(!(abs(x)<=bounds.x-r+epsilon&&abs(z)<=bounds.z-r+epsilon))return false;
    for(const wall of map.walls)if(abs(x-wall.x)<wall.r+r-epsilon&&abs(z-wall.z)<wall.r+r-epsilon)return false;
    return true;
  }
  // First interior intersection on segment AB. A path touching a wall
  // tangentially is legal. A strike traveling into a wall stops at its face.
  function clip(map,a,b,r=0){
    const dx=b.x-a.x,dz=b.z-a.z;
    const x=a.x,z=a.z;
    const sizeX=bounds.x-r,sizeZ=bounds.z-r;
    let first=1;
    if(b.x>sizeX+epsilon)first=dx>0?(sizeX-x)/dx:0;
    if(b.x< -sizeX-epsilon)first=dx<0?(-sizeX-x)/dx:0;
    if(b.z>sizeZ+epsilon)first=min(first,dz>0?(sizeZ-z)/dz:0);
    if(b.z< -sizeZ-epsilon)first=min(first,dz<0?(-sizeZ-z)/dz:0);
    for(const w of map.walls){
      const x0=w.minX-r,x1=w.maxX+r,z0=w.minZ-r,z1=w.maxZ+r;
      if((x<=x0+epsilon&&b.x<=x0+epsilon)||(x>=x1-epsilon&&b.x>=x1-epsilon)||
        (z<=z0+epsilon&&b.z<=z0+epsilon)||(z>=z1-epsilon&&b.z>=z1-epsilon))continue;
      const tx0=dx>0?(x0-x)/dx:dx<0?(x1-x)/dx:-Infinity;
      const tx1=dx>0?(x1-x)/dx:dx<0?(x0-x)/dx:Infinity;
      const tz0=dz>0?(z0-z)/dz:dz<0?(z1-z)/dz:-Infinity;
      const tz1=dz>0?(z1-z)/dz:dz<0?(z0-z)/dz:Infinity;
      const near=max(0,tx0,tz0),far=min(tx1,tz1);
      if(far-near>epsilon&&near<first)first=near;
    }
    return clamp(first,0,1);
  }
  const clear=(map,a,b,r=0)=>clip(map,a,b,r)>=1-epsilon;
  function fit(map,p,r=reach){
    if(!Number.isFinite(p?.x)||!Number.isFinite(p?.z))return null;
    const x=clamp(p.x,r-bounds.x,bounds.x-r);
    const z=clamp(p.z,r-bounds.z,bounds.z-r);
    if(open(map,x,z,r))return {x,z};
    let best=/** @type {{x:number,z:number}|null} */(null),closest=Infinity;
    function test(u,v){
      const d=(x-u)**2+(z-v)**2;
      if(d>=closest||!open(map,u,v,r))return;
      best={x:u,z:v};closest=d;
    }
    for(const b of map.walls){
      const w=b.r+r+clearance;
      if(abs(x-b.x)>w||abs(z-b.z)>w)continue;
      test(b.x-w,z);test(b.x+w,z);
      test(x,b.z-w);test(x,b.z+w);
    }
    return best;
  }
  function move(map,unit,dx,dz,r=reach){
    if(!Number.isFinite(dx+dz))return;
    const start={x:unit.x,z:unit.z};
    const target={x:start.x+dx,z:start.z+dz};
    const t=clip(map,start,target,r);
    unit.x=start.x+t*dx;unit.z=start.z+t*dz;
    if(t>=1-epsilon)return;
    // Apply any remaining tangential displacement. A diagonal wall slide
    // cannot move through an adjoining corner in the same simulation tick.
    if(abs(dx)>epsilon){
      const u=clip(map,unit,{x:target.x,z:unit.z},r);
      unit.x+=(target.x-unit.x)*u;
    }
    if(abs(dz)>epsilon){
      const v=clip(map,unit,{x:unit.x,z:target.z},r);
      unit.z+=(target.z-unit.z)*v;
    }
  }
  function obstacle(map,a,b,r=.029){
    const t=clip(map,a,b,r);
    if(t>=1-epsilon)return null;
    const dx=b.x-a.x,dz=b.z-a.z;
    const x=a.x+t*dx,z=a.z+t*dz;
    const wall=map.walls.find(k=>abs(k.x-x)<=k.r+r+.0001&&abs(k.z-z)<=k.r+r+.0001);
    const alongX=wall?abs(x-wall.x)>abs(z-wall.z):abs(x)>bounds.x-r-.00001;
    const nx=alongX?Math.sign(dx):0,nz=alongX?0:Math.sign(dz);
    return {x,z,nx,nz,at:t*hypot(dx,dz),height:wall?5.4:1.36,
      material:wall&&[1,3,4,6,8,9,12,14].includes(wall.type)?"wood":"stone",crate:null};
  }
  function graph(map,r){
    if(map.ways.has(r))return map.ways.get(r);
    const corners=[];
    for(const wall of map.walls){
      const gap=wall.r+r+clearance;
      for(const x of [wall.x-gap,wall.x+gap])for(const z of [wall.z-gap,wall.z+gap]){
        if(open(map,x,z,r))corners.push({x,z});
      }
    }
    /** @type {Array<Array<{id:number,length:number}>>} */
    const edges=corners.map(()=>[]);
    for(let i=0;i<corners.length;i++)for(let j=0;j<i;j++){
      const a=corners[i],b=corners[j];
      if(!clear(map,a,b,r))continue;
      const length=distance(a,b);
      edges[i].push({id:j,length});
      edges[j].push({id:i,length});
    }
    const net={corners,edges};
    map.ways.set(r,net);
    return net;
  }
  // Dynamic endpoints, static visibility graph. Costs are metres. A
  // straight street or the great avenue never needs a search or waypoints.
  function route(map,a,goal,r=reach){
    const b=fit(map,goal,r);
    if(!b||!open(map,a.x,a.z,r))return [];
    if(clear(map,a,b,r))return [b];
    const {corners,edges}=graph(map,r);
    const count=corners.length;
    const previous=new Int16Array(count).fill(-1),done=new Uint8Array(count);
    const cost=new Float64Array(count).fill(Infinity);
    const tail=Float64Array.from(corners,p=>distance(p,b));
    for(let i=0;i<count;i++)if(clear(map,a,corners[i],r))cost[i]=distance(a,corners[i]);
    for(;;){
      let pick=-1,low=Infinity;
      for(let j=0;j<count;j++)if(!done[j]&&cost[j]+tail[j]<low){
        pick=j;low=cost[j]+tail[j];
      }
      if(pick<0)return [];
      if(clear(map,corners[pick],b,r)){
        const path=[b];
        for(let i=pick;i>=0;i=previous[i])path.push({...corners[i]});
        return path.reverse();
      }
      done[pick]=1;
      for(const hop of edges[pick]){
        if(done[hop.id])continue;
        const price=cost[pick]+hop.length;
        if(price<cost[hop.id]){
          cost[hop.id]=price;
          previous[hop.id]=pick;
        }
      }
    }
  }
  return {bounds,reach,size,block,make,open,clip,clear,fit,move,route,obstacle};
})();
if(typeof module!=="undefined")module.exports=FrostAlleys;
