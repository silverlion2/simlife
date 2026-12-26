"use strict";
// The pilot, human pathing, map and mesh all use the same arc-length sampled
// centreline. A path is a union of swept discs and its two end clearings.
const FrostWayline = (() => {
  const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
  const distance = (a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
  const angle = (a,b)=>Math.atan2(b.x-a.x,b.z-a.z);
  const turn = (a,b)=>Math.atan2(Math.sin(b-a), Math.cos(b-a));
  const point = (a,theta,r)=>({x:a.x+r*Math.sin(theta),z:a.z+r*Math.cos(theta)});
  const lerp = (a,b,t)=>({x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t});
  function trace(from,to,knots,r){
    const nodes = [from,...knots,to], points = [{x:from.x,z:from.z,d:0,a:0}];
    let total=0;
    for(let i=0;i<nodes.length-1;i++){
      const p=nodes[i], q=nodes[i+1], prev=nodes[i-1]||p, next=nodes[i+2]||q;
      const steps=Math.ceil(distance(p,q)/2.85);
      for(let j=1;j<=steps;j++){
        const t=j/steps, h=t*t, s=h*t;
        const val=k=>p[k]*(2*s-3*h+1)+q[k]*(3*h-2*s)+
          .5*((q[k]-prev[k])*(s-2*h+t)+(next[k]-p[k])*(s-h));
        const last=points[points.length-1];
        const hit={x:val("x"),z:val("z"),d:0,a:0};
        total+=distance(last,hit);
        hit.d=total;
        points.push(hit);
      }
    }
    const edges=points.slice(1).map((q,i)=>{
      const p=points[i], len=q.d-p.d, x=(q.x-p.x)/len,z=(q.z-p.z)/len;
      return {p,q,x,z,len};
    });
    for(let i=0;i<points.length;i++) points[i].a=angle(points[Math.max(i-1,0)],points[Math.min(i+1,points.length-1)]);
    return {from,to,r,points,edges,total};
  }
  // North is -Z in both camera modes. Separate silhouettes for the valley,
  // the terraced foundry and the long sheltered approach to the ice pass.
  function make(zone){
    const outline=[
      [[0,0],[-3,-30],[-23,-61],[17,-67],[4,-104],[4,-150],[-15,-188],[25,-183],[-2,-233]],
      [[0,0],[12,-36],[-14,-75],[29,-70],[-4,-120],[-4,-169],[-26,-211],[17,-202],[9,-250]],
      [[0,0],[-13,-38],[-30,-84],[14,-77],[3,-125],[3,-182],[-19,-220],[27,-229],[-6,-274]]
    ][zone];
    const stations=outline.map(([x,z],id)=>({id,x,z,r:[6,7,10,10,10.7,7,10.5,10.5,13][id]}));
    const roads=/** @type {ReturnType<typeof trace>[]} */([]);
    function link(a,b,r,...offsets){
      const p=stations[a],q=stations[b];
      const knots=offsets.map((delta,i)=>{
        const c=lerp(p,q,(i+1)/(offsets.length+1));
        c.x+=delta;
        return c;
      });
      roads.push(trace(p,q,knots,r));
    }
    link(0,1,4.2,[4.2,-3,4][zone],[1.8,-1,-2][zone]);
    link(1,2,4.16,-3.6,-4.1);
    link(1,3,4.28,4.7,4);
    link(2,4,4.32,-.7,1.4,5.25);
    link(3,4,4.32,1.6,-.9,-4);
    link(4,5,3.25,0,0,0);
    link(5,6,4.27,-4.6,-3.4);
    link(5,7,4.04,5,3);
    link(6,8,4.4,-1,-2,0,4.5);
    link(7,8,4.4,1,0,-2.9,-4.5);
    const bridge={x:stations[4].x,z:(stations[4].z+stations[5].z)*.5,length:20,width:7.56};
    return {zone,stations,roads,bridge};
  }
  function road(map,stage,choices){
    const left=Math.max(0,choices[0]), right=Math.max(0,choices[1]);
    return map.roads[[0,1+left,3+left,5,6+right,8+right][stage]];
  }
  function sample(lane,d){
    if(d<=0) return lane.points[0];
    if(d>=lane.total) return lane.points[lane.points.length-1];
    const {p,q,len}=lane.edges.find(e=>e.q.d>=d);
    const t=clamp((d-p.d)/len,0,1);
    return {...lerp(p,q,t),d,a:p.a+turn(p.a,q.a)*t};
  }
  function foot(e,x,z){
    return clamp((x-e.p.x)*e.x+(z-e.p.z)*e.z,0,e.len);
  }
  const disk=(p,x,z,k=0)=>(p.x-x)**2+(p.z-z)**2<=(p.r-k)**2+.000001;
  function covers(lane,x,z,k=0){
    if(disk(lane.from,x,z,k)||disk(lane.to,x,z,k))return true;
    const wide=(lane.r-k)**2+.000001;
    for (const e of lane.edges) {
      if(z>e.p.z+lane.r || z<e.q.z-lane.r)continue;
      const d=foot(e,x,z);
      if ((e.p.x+e.x*d-x)**2+(e.p.z+e.z*d-z)**2 <= wide)return true;
    }
    return false;
  }
  function closest(lane,p,k=0){
    let d=0, gap=Infinity, signed=Infinity, best=lane.from, radius=0;
    const mark=(x,z,r)=>{
      const sep=Math.hypot(p.x-x,p.z-z)-r;
      if(sep<signed){signed=sep; best={x,z}; radius=r;}
    };
    mark(lane.from.x,lane.from.z,lane.from.r-k);
    mark(lane.to.x,lane.to.z,lane.to.r-k);
    for(const e of lane.edges){
      const along=foot(e,p.x,p.z), x=e.p.x+e.x*along,z=e.p.z+e.z*along;
      const span=(p.x-x)**2+(p.z-z)**2;
      if(span<gap){gap=span;d=e.p.d+along;}
      if(signed>0) mark(x,z,lane.r-k);
    }
    const dest=signed<=0?{x:p.x,z:p.z}:point(best,angle(best,p),radius-.02);
    return {x:dest.x,z:dest.z,d};
  }
  function clampTo(site,p,pad=.1){
    return disk(site,p.x,p.z,pad)?{x:p.x,z:p.z}:point(site,angle(site,p),site.r-pad-.002);
  }
  function inside(c,x,z,pad=0){
    return c.route && !c.stopped?covers(c.route,x,z,pad):disk(c.site,x,z,pad);
  }
  function line(c,a,b,pad=0){
    if(!c.route||c.stopped)return disk(c.site,a.x,a.z,pad)&&disk(c.site,b.x,b.z,pad);
    const n=Math.ceil(distance(a,b)/.37)||1;
    for(let i=1;i<=n;i++){
      const t=i/n;
      if(!inside(c,a.x+(b.x-a.x)*t,a.z+(b.z-a.z)*t,pad))return false;
    }
    return true;
  }
  function navigate(c,a,b){
    if(c.stopped||!c.route)return [clampTo(c.site,b)];
    const dest=closest(c.route,b,.14);
    if(line(c,a,dest,.022))return [dest];
    // A wide clearing overlaps several segments. For an order near its
    // rim, route through its centre, which may lie beyond the orthogonal
    // projection onto the road, before removing visible intermediate stops.
    const anchor=(p,d)=>disk(c.route.from,p.x,p.z)?0:disk(c.route.to,p.x,p.z)?c.route.total:d;
    const begin=anchor(a,closest(c.route,a).d), end=anchor(dest,dest.d);
    const path=c.route.points.filter(p=>p.d>Math.min(begin,end)&&p.d<Math.max(begin,end));
    if(begin>end) path.reverse();
    path.unshift(sample(c.route,begin));
    path.push(sample(c.route,end));
    const result=[];
    let now=a;
    while(path.length&&!line(c,now,dest,.04)){
      let i=path.length-1;
      while(i>0&&!line(c,now,path[i],.04))i--;
      now=path[i];
      path.splice(0,i+1);
      result.push({x:now.x,z:now.z});
    }
    result.push({x:dest.x,z:dest.z});
    return result;
  }
  return {clamp,distance,angle,point,turn,lerp,make,road,sample,closest,covers,inside,line,navigate,disk,clampTo};
})();
if (typeof module !== "undefined") module.exports=FrostWayline;
