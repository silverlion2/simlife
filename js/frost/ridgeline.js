"use strict";
// Signed distances in world metres for cart ruts, vegetation, river banks
// and the playable verge. No renderer dependency. Sweeps are binned by Z
// because each pass is a few hundred metres long but much narrower.
const FrostRidgeline=(()=>{
  const {min,max,floor,sqrt,sin,abs,imul}=Math;
  const smooth=x=>{const t=min(1,max(0,x));return t*t*(3-2*t);};
  const mix=(a,b,t)=>a+(b-a)*t;
  function hash(x,y){
    let n=imul(x,374761393)+imul(y,668265263);
    n=imul(n^(n>>>13),1274126177);
    return ((n^(n>>>16))>>>0)/4294967295;
  }
  function noise(x,y){
    const i=floor(x),j=floor(y),u=smooth(x-i),v=smooth(y-j);
    return mix(mix(hash(i,j),hash(i+1,j),u),mix(hash(i,j+1),hash(i+1,j+1),u),v);
  }
  // World aligned terrain tiles. The diagonal runs from the southwest
  // corner to the northeast corner, even on negative tile boundaries.
  // Lift the eye when a real ridge crosses the boom. Carving a transparent
  // channel through raised ground exposes the sky underneath the road.
  function clear(ground,eye,x,y,z){
    const sx=eye.x-x,sz=eye.z-z;
    const steps=Math.max(1,Math.ceil(sqrt(sx*sx+sz*sz)*3.2));
    const aim=max(y,ground(x,z)+.31);
    for(let i=1;i<=steps;i++){
      const k=i/steps;
      const h=ground(x+sx*k,z+sz*k)+.24;
      eye.y=max(eye.y,aim+(h-aim)/k);
    }
  }
  const grid={left:-90,top:56,width:45,depth:23,step:.559};
  const dx=grid.width/Math.ceil(grid.width/grid.step);
  const dz=grid.depth/Math.ceil(grid.depth/grid.step);
  function sample(height){
    const cache=new Map();
    function v(i,j){
      const id=i*4096+j;
      let h=cache.get(id);
      if(h===undefined){
        h=Math.fround(height(grid.left+i*dx,grid.top+j*dz));
        cache.set(id,h);
      }
      return h;
    }
    return (x,z)=>{
      const u=(x-grid.left)/dx,w=(z-grid.top)/dz;
      const i=floor(u),j=floor(w),s=u-i,t=w-j;
      const a=v(i,j),b=v(i+1,j+1);
      return s>t ? a+(v(i+1,j)-a)*(s-t)+(b-a)*t :
        a+(v(i,j+1)-a)*(t-s)+(b-a)*s;
    };
  }
  // The first ring stays at combat height. Above it the hamlet rises on a
  // masonry terrace. Keep enough flat space for the tower and stairs.
  const stair={offset:.8,rise:.19,run:.45,count:18};
  const climb=stair.rise*stair.count,reach=stair.run*stair.count;
  function terrace(p,x,z,y){
    const across=abs(x-p.x),north=p.z-z;
    if(north< -12||north>40||across>38)return y;
    const edge=sqrt(across*across+north*north)-p.r;
    if(edge<=.6||edge>26)return y;
    const entry=min(1,max(0,(north-p.r-stair.offset)/reach));
    const field=climb*smooth((edge-.75)/9.4);
    const sides=sin(x*.32+z*.094)*.43+.35*sin(z*.43+x*.11);
    const ground=mix(climb*entry,field+sides*smooth(edge*.22),smooth((across-3.5)*.12));
    return mix(y,ground,smooth((26-edge)*.12)*smooth((north+12)*.11)*smooth(edge-.6));
  }
  // A flat pad and a keyed-in base on an uneven slope. Look along the
  // perimeter as well as through the footprint, so one low corner doesn't
  // leave a floating downhill wall.
  function foundation(ground,x,z,w,d){
    const cols=Math.ceil(w*2/dx),rows=Math.ceil(d*2/dz);
    let lo=Infinity,hi=-Infinity;
    for(let i=0;i<=cols;i++)for(let j=0;j<=rows;j++){
      const h=ground(x+w*(i*2/cols-1),z+d*(j*2/rows-1));
      hi=max(hi,h);lo=min(lo,h);
    }
    const bottom=lo-.51,deck=hi+.24;
    return {bottom,deck,depth:deck-bottom};
  }
  function lots(map){
    const p=map.stations[8],result=[];
    for(const dir of [-1,1]){
      for(const [i,dist,north] of [[0,24,2.8],[1,20,11.3],[2,14.3,17.84],[3,7.4,22.3]]){
        const chimney=map.zone===1&&(i===0||i===2);
        result.push({
          x:p.x+dist*dir,z:p.z-north+.54*sin(dir*8.4+map.zone*2.1+i*1.8),
          kind:chimney?"chimney":"home",small:i%3!==0
        });
      }
    }
    result.push({x:p.x,z:p.z-p.r-12.8,kind:"bell",small:false});
    for(const site of map.stations){
      if(![0,2,3,6,7].includes(site.id))continue;
      const sign=site.id===2||site.id===6?-1:1;
      result.push({x:site.x+sign*(site.r+(site.id===0?5.05:3.82)),z:site.z-2.87,kind:site.id===3||site.id===7||map.zone===1?"mine":"home",small:false,site:site.id});
    }
    return result;
  }
  function create(map){
    const village=lots(map),summit=map.stations[8];
    const pads=village.filter(p=>p.site!==undefined);
    const rows=new Map();
    const bridge=map.bridge;
    function row(k){
      let q=rows.get(k);
      if(!q){q={nodes:[],roads:[]};rows.set(k,q);}
      return q;
    }
    for(const p of map.stations)
      for(let j=floor((p.z-28)/8);j<=floor((p.z+28)/8);j++)
        row(j).nodes.push(p);
    for(const l of map.roads)
      for(const e of l.edges)
        for(let j=floor((e.q.z-19)/8);j<=floor((e.p.z+19)/8);j++)
          row(j).roads.push({x:e.x,z:e.z,a:e.p.x,b:e.p.z,r:l.r,n:e.len});
    function field(x,z){
      let edge=16,axis=19,apron=15;
      const q=rows.get(floor(z/8));
      if(q){
        for(const p of q.nodes){
          const d=sqrt((x-p.x)**2+(z-p.z)**2)-p.r;
          apron=min(apron,d);
        }
        edge=min(edge,apron);
        for(const e of q.roads){
          const dx=x-e.a,dz=z-e.b;
          const u=min(e.n,max(0,dx*e.x+dz*e.z));
          const d=sqrt((dx-e.x*u)**2+(dz-e.z*u)**2);
          edge=min(edge,d-e.r);
          axis=min(axis,d);
        }
      }
      const dx=x-bridge.x,dz=z-bridge.z;
      const delta=dz-4.8*sin(dx*.079)*smooth((abs(dx)-4.35)/14);
      const cut=smooth((9.84-abs(delta))*.53);
      return {edge,axis,apron,cut,delta};
    }
    function level(x,z,f){
      const bank=smooth((f.edge-.58)/3.18);
      const far=smooth((f.edge-3)*.077);
      const high=noise(x*.051+7,z*.053)*.83+noise(x*.14,z*.12)*.33+
          noise(x*.32,z*.33)*.17;
      const shoulder=(map.zone===2?.51:.31)+.65*sin(z*.101+x*.052);
      const crest=1.41*(high-.45)+shoulder;
      const y=bank*(1.16*crest+far*(3+3.67*crest+noise(x*.047,z*.029)*8.2));
      const cliff=-6.3-noise(x*.23,z*.1)*2.1;
      let slope=y;
      if(f.edge>.58&&f.cut<.01){
        slope=terrace(summit,x,z,y);
        if(f.edge<11&&f.apron<11){
          for(const p of pads){
            if(abs(z-p.z)>5.5||abs(x-p.x)>6)continue;
            const width=p.kind==="mine"?1.96:3.21;
            const depth=p.kind==="mine"?1.64:2.65;
            const d=max(abs(z-p.z)-depth,abs(x-p.x)-width);
            const shelf=.55+noise(x*.06+3,z*.047)*1.18;
            slope=mix(slope,shelf,smooth((2.68-d)/2.78)*smooth((f.edge-.58)/1.49));
          }
        }
      }
      return mix(slope,cliff,f.cut)-.026;
    }
    const height=(x,z)=>level(x,z,field(x,z));
    // At the front of an orthographic view a tall prop can cover an entire
    // party. Limit its height by tracing the same tilted line to the road.
    function cap(x,z,height){
      let allowed=0;
      for(let y=0;y<=height;y+=1){
        if(field(x,z-1.22*y).edge<1.24)break;
        allowed=y;
      }
      return allowed;
    }
    function surface(x,z){
      const f=field(x,z);
      return {...f,x,z,y:level(x,z,f),green:noise(x*.08,z*.08)};
    }
    const ground=sample(height);
    function reserved(x,z,r=0){
      const north=summit.z-z;
      if(north>=summit.r-r&&north<summit.r+12+r&&abs(x-summit.x)<3.58+r)return true;
      for(const lot of village){
        if(abs(lot.z-z)>3.92+r)continue;
        const size=lot.kind==="home"?lot.small?2.51:3.71:lot.kind==="bell"?3.91:2.57;
        if(abs(lot.x-x)<size+r&&abs(lot.z-z)<size*.86+r)return true;
      }
      return false;
    }
    return {field,level,height,cap,surface,ground,reserved,village};
  }
  // Scope a flat software bake to one leg. Explicit sector centres avoid
  // allocating a pass-sized render target or a repeated readback per step.
  function frame(c){
    const r=c.route;
    const ids=r?[r.from.id,r.to.id]:[c.site.id,c.site.id];
    const signature="ridge/"+c.map.zone+"/"+ids.join("-");
    const a=r?r.from:c.site,b=c.site;
    const x=(a.x+b.x)/2,z=(a.z+b.z)/2-1;
    return {
      signature,x,z,dx:abs(b.x-a.x)/2+max(a.r,b.r)+5.4,
      dz:abs(b.z-a.z)/2+max(a.r,b.r)+6.3
    };
  }
  return {create,smooth,noise,frame,grid,sample,stair,foundation,lots,clear};
})();
if(typeof module!=="undefined") module.exports=FrostRidgeline;
