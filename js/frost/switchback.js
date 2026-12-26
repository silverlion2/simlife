"use strict";
// Forest, copper and snow dressing. The near verge respects the camera's
// tilted sight line, long views use a cheaper stand of crossed branches.
Art.switchback=(()=>{
  const {Form,pi,tau,random,alloy,lit,tile,leaf}=Art;
  const {sin,cos,min,max,abs}=Math;
  const wood=tile(0,0x976448),bark=tile(0,0x72533a),ash=tile(4,0x58545b);
  const bronze=alloy(0xac7537),gold=alloy(0xdda55a),iron=alloy(0x37333b);
  const ridge=[0x72826d,0x85574b,0x8e9bbb],faces=[0x67776c,0x5d4541,0x62728f];
  const ice=tile(5,0xe3f6ff);
  function rock(f,r,zone,x,y,z,h,w,deep,ground){
    const steps=deep?6:9, material=tile(4,faces[zone]),rim=tile(4,ridge[zone]);
    const lean=(r()-.5)*w*.62,angle=r()*pi,squash=.57+r()*.62;
    const sides=Array.from({length:steps},(_,i)=>{
      const a=angle+(i+r()*.41)*tau/steps,s=w*(.362+r()*.236);
      return [s*sin(a),s*cos(a)*squash];
    });
    let last;
    for(const [k,t] of [[-.32,1.28],[.28,1.14],[.79,.87],[1,.44]]){
      const band=sides.map(([dx,dz])=>[x+dx*t+k*lean,y+(k+(r()-.5)*.163)*h,z+dz*t+lean*k*.24]);
      if(k<0&&ground){
        // Hide the entire lower loop, including the centre of long edges.
        let floor=y;
        for(let i=0;i<steps;i++){
          const a=band[i],b=band[(i+1)%steps],n=Math.ceil(w*1.36);
          for(let j=0;j<n;j++){
            const t=j/n;
            floor=min(floor,ground(a[0]+(b[0]-a[0])*t,a[2]+(b[2]-a[2])*t));
          }
        }
        for(const p of band)p[1]=min(p[1],floor-.38);
      }
      if(last)for(let i=0;i<steps;i++){
        const j=(i+1)%steps;
        f.face(k<.8?material:zone===2?ice:rim,[last[i],last[j],band[j],band[i]],undefined,
          k<.5?[.38,.38,.76,.81]:[.84,.87,1,1]);
      }
      last=band;
    }
    for(let i=0;i<steps;i++){
      f.face(zone===2?ice:rim,[last[i],last[(i+1)%steps],[x+lean,y+h*1.039,z+lean*.24]],[[0,0],[1,0],[.5,1]]);
    }
  }
  function fir(f,r,x,y,z,h,snow,deep){
    const tilt=(r()-.5)*h*.138;
    f.sweep(bark,[[x,y-h*.17,z,.042*h],[x,y+h*.34,z,.023*h],[x+tilt,y+h*.96,z,.002*h]],deep?4:6);
    const start=r()*pi;
    const count=deep?5:9;
    const green=snow?0xc7d5eb:0xbcd4b6;
    for(let j=0;j<count;j++){
      const t=j/count;
      const num=(deep?3:6)+Number(t<.43);
      const bright=0.37+.66*t;
      for(let i=0;i<num;i++){
        const a=i*tau/num+start+j*1.217+r()*.33;
        const u=cos(a),v=sin(a);
        const d=h*(.289-.211*t)*(.78+.46*r());
        const up=-.43+.9*t+.12*r();
        const paint=leaf(snow&&r()<.52+t*.39?1:0,green);
        const p=t*.79+.21;
        const out=(l,lift,side)=>[
          x+tilt*p+d*(l*u-side*v),y+h*p+d*lift,z+d*(l*v+side*u)
        ];
        // The folded spine of each spray picks up the rim light.
        if(!deep){
          for(const side of [1,-1]){
            f.face(paint,[out(-.07,0,0),out(.02,-.14,side*.58),out(1.23,up-.11,side*.54),out(1.34,up,0)],
              [[.5,.01],[.5+side*.5,.01],[.5+side*.5,.99],[.5,.99]],[bright*.53,bright*.52,bright,bright]);
          }
        }else{
          f.face(paint,[out(0,0,-.68),out(0,0,.68),out(1.37,up,.58),out(1.37,up,-.58)],undefined,[.5,.5,.94,.98]);
        }
      }
    }
  }
  function column(f,r,zone,x,y,z,h){
    if(zone===2){
      const width=.21+.46*r(),a=r()*pi;
      const col=Art.ice(r()>.37?0x71b6db:0x4f83be);
      f.sweep(col,[[x,y-.6,z,width],[x,y+h*.61,z,.72*width],
        [x+sin(a)*h*.157,y+h,z+cos(a)*h*.157,.008]],5);
      return;
    }
    const w=h*(.108+r()*.094);
    f.turn(ash,x,y,z,[[-1.6,w*.89],[h*.17,w*.73],[h*.68,w*.54],[h,w*.49],[h+.17,w*.46],[h+.171,w*.29],[h*.926,w*.26]],1,9);
    for(const a of [.14,.18,.6,.93,.99])
      f.rod(a>.8?iron:bronze,x,y+h*a,z,w*(1.64-a*.58),h*.028,w*(1.64-a*.58));
    for(let i=0;i<6;i++){
      const a=i*pi/3;
      f.light(0xd86527,x+w*.524*sin(a),y+h*.813,z+w*.524*cos(a),w*.2,h*.136,.04,0,a);
    }
    f.light(0xff922f,x,y+h+.16,z,w*.66,.044,w*.66);
  }
  function shale(f,r,zone,x,z,field){
    const y=field.ground(x,z);
    const tint=tile(4,ridge[zone]);
    const k=.56+r()*.85;
    for(let j=0;j<3;j++){
      const w=k*(.27+.51*r());
      const u=x+(r()-.5)*k*1.32,v=z+(r()-.5)*k;
      f.rock(tint,u,field.ground(u,v)+w*.059,v,w*1.18,w*.69,w,r()*.4,r()*pi,r()*.45);
    }
    if(zone===0){
      for(let j=0;j<4;j++)Art.bush(f,x,z,k,k*(.49+r()*.49),r()<.8?2:3,r()*tau,y-.04);
    }
    if(zone===2)f.rock(ice,x,y+.062*k,z,k*1.02,.29*k,k*.69,.046,r()*.47,.053);
  }
  function flora(f,r,zone,field,x,z){
    const {edge,cut,green}=field.surface(x,z);
    if(cut>.09||edge<.67||field.reserved(x,z,1.15))return;
    const y=field.ground(x,z);
    const far=edge>9;
    const maxH=far?13:field.cap(x,z,11)-max(0,y);
    if(maxH<1.8){
      if(!far)shale(f,r,zone,x,z,field);
      return;
    }
    const old=zone===1||r()<.187;
    const h=min(maxH,far?5+r()*10:3+r()*5.62);
    if(!old&&(green>.15||zone===2)){
      fir(f,r,x,y,z,h,zone===2,far);
      if(!far)shale(f,r,zone,x,z,field);
      return;
    }
    rock(f,r,zone,x,y-.34,z,max(1.38,h*.64),min(2*edge,h*.81),far,field.ground);
    if(zone===1&&edge>3&&r()<.21){
      column(f,r,zone,x,y,z,h*1.36);
    }else if(zone===2&&r()<.67){
      for(let i=0;i<4;i++){
        const u=x+(r()-.5)*1.26,v=z+.91+r();
        column(f,r,zone,u,field.ground(u,v),v,h*(.38+.72*r()));
      }
    }
  }
  function spool(f,x,y,z,zone,seed){
    // Tall wooden mine supports, copper fittings, pulleys and winch lines.
    const r=random(seed),h=3.85+2*r();
    const beam=zone===1?iron:wood;
    for(const s of [-1,1]){
      f.box(tile(2,0xa88572),x+s*1.3,y+.19,z,.74,.82,.76);
      f.beam(beam,[x+s*1.3,y-.2,z],[x+s*.91,y+h,z],.34);
      f.beam(beam,[x+s*1.17,y+h*.58,z],[x,y+h,z],.21);
      f.box(bronze,x+s, y+h-.37,z,.415,.14,.434);
    }
    f.box(beam,x,y+h,z,3.48,.31,.41);
    f.rod(iron,x,y+h-.26,z+.12,.25,.98,.25,pi/2);
    for(const a of [.35,.57]){
      f.hoop(bronze,x,y+h-.24,z+a,.61,.061);
      for(let i=0;i<4;i++)f.box(iron,x,y+h-.24,z+a,1.25,.061,.06,0,0,i*pi/4);
    }
    f.beam(0x4b332d,[x-.61,y+h-.23,z+.45],[x-.61,y+.86,z+.45],.042);
    f.beam(0x4b332d,[x+.61,y+h-.23,z+.45],[x+2.11,y+.73,z-1.86],.042);
    f.box(iron,x-.61,y+.9,z+.45,.63,.69,.81);
    f.box(gold,x-.61,y+1.04,z+.45,.674,.089,.826);
    f.light(0xd49231,x-.61,y+.82,z+.861,.49,.225,.02);
  }
  function cottage(f,r,x,y,z,zone,small=false){
    const w=small?1.47:2.62,depth=w*1.56,h=w*1.25;
    const white=tile(1,zone===1?0xb9a080:0xddc5a1);
    const slate=zone===2?ice:tile(3,zone===1?0x78594d:0x775745);
    f.box(tile(2,0x827967),x,y+.91,z,w*2.18,.26,depth+.26);
    f.box(white,x,y+1+h*.5,z,w*2,h,depth);
    const top=y+1+h;
    for(const s of [-1,1]){
      const side=z+s*depth*.5;
      for(let i=-2;i<=2;i++){
        f.box(wood,x+i*w/2,top-h*.5,side,.13,h+.14,.184);
      }
      for(const dy of [0,.69,1])f.box(bark,x,top-dy*h,side,w*2.14,.16,.211);
      f.face(white,[[x-w,top,side],[x+w,top,side],[x,top+w*.84,side]],[[0,0],[1,0],[.5,1]]);
      f.box(wood,x,top+w*.358,side,.11,w*.79,.17);
      for(const j of [-1,1]){
        const wx=x+w*.731*j,wy=top-.381*h,wz=side+s*.056;
        f.box(wood,wx,wy,wz,w*.35,h*.46,.11);
        f.light(0xffb049,wx,wy,wz+s*.061,w*.277,h*.37,.041);
        f.box(wood,wx,wy,wz+s*.099,.06,h*.39,.05);
        f.box(wood,wx,wy,wz+s*.101,w*.33,.067,.06);
      }
      f.box(slate,x+s*w*.587,top+w*.361,z,w*1.592,.223,depth+.71,0,0,-.71*s);
      f.box(bark,x+s*w*1.176,top-w*.14,z,.19,.221,depth+.704);
      for(const a of [-1,1])f.box(wood,x+s*w*.576,top+w*.33,z+a*(depth*.5+.36),w*1.601,.19,.15,0,0,-.71*s);
    }
    f.rod(wood,x,top+.887*w,z,.23,depth+.77,.23,pi/2);
    f.box(tile(2,0x827367),x-w*.62,top+w*.54,z-.72,.44,w*1.18,.56);
    f.box(ash,x-w*.62,top+w*1.16,z-.72,.57,.18,.71);
    const doorHeight=small?1.62:2.09;
    const front=z+depth/2;
    const lower=y+1.017;
    const wy=lower+doorHeight*.5;
    f.box(bark,x,wy,front+.071,1.18,doorHeight,.174);
    for(let j=-2;j<=2;j++)f.box(wood,x+j*.179,wy,front+.172,.167,doorHeight-.13,.072);
    for(const s of [-1,1]){
      f.box(iron,x,wy+s*doorHeight*.31,front+.206,.981,.119,.054);
      f.box(white,x+s*.548,wy,front+.207,.11,doorHeight,.111);
    }
    f.orb(bronze,x+.29,wy-.134,front+.297,.127,.128,.133);
    f.box(bark,x,lower+doorHeight,front+.23,1.47,.177,.473);
    if(r()>.43&&!small)Art.hillfort.ladder(f,zone,x-w*.38,lower,front+.15);
  }
  function torch(f,x,y,z,zone,h=2.39){
    const c=zone===2?0xaaf1ff:0xffae49;
    f.box(wood,x,y+.37*h,z,.188,h*.91,.188);
    for(const j of [.09,.63,.77])f.box(iron,x,y+h*j,z,.244,.077,.244);
    f.rod(bronze,x,y+h*.81,z,.45,.13,.45);
    f.light(c,x,y+h*.9,z,.274,h*.158,.274,0,.53);
    for(const s of [-1,1])for(const side of [-1,1])f.box(iron,x+s*.157,y+h*.9,z+side*.157,.036,h*.2,.036);
    f.box(iron,x,y+h,z,.447,.052,.447);
    f.tip(bronze,x,y+h+.132,z,.579,.233,.579,0,.785);
    // A cross of light is baked along with the other glows, rather than a
    // point lamp or draw for every post along the length of the pass.
    const paint={material:Art.spill,tint:c,scale:1.21};
    f.face(paint,[[x-.65,y+h*.9-.65,z+.225],[x+.65,y+h*.9-.65,z+.225],[x+.65,y+h*.9+.65,z+.225],[x-.65,y+h*.9+.65,z+.225]]);
    const s=2.04;
    f.face({...paint,scale:.52},[[x-s,y+.057,z+s],[x+s,y+.057,z+s],[x+s,y+.057,z-s],[x-s,y+.057,z-s]]);
  }
  function rail(f,zone,lane,field,r){
    for(const s of [-1,1]){
      let last;
      for(let d=4;d<lane.total-4;d+=2.34){
        const p=FrostWayline.sample(lane,d);
        const k=FrostWayline.point(p,p.a+pi/2,s*(lane.r+.39));
        const q=field.field(k.x,k.z);
        if(q.apron<.62||q.cut>.02||q.edge<.112){last=null;continue;}
        const nearBridge=lane.from.id===4;
        const fixture=Math.round((d-4)/2.34);
        const pillar=fixture%6===2;
        const fence=fixture%7<4||nearBridge;
        if(pillar&&!nearBridge){
          torch(f,k.x,0,k.z,zone,1.78+.51*r());
        }else if(fence){
          const metal=zone===1;
          f.box(metal?iron:wood,k.x,.364,k.z,.185,1.177,.188,0,p.a);
          f.box(metal?bronze:bark,k.x,.84,k.z,.212,.162,.226,0,p.a);
          if(zone===2)f.rock(ice,k.x,.93,k.z,.26,.116,.27);
        }
        if((fence||pillar)&&last&&Math.hypot(k.x-last.x,k.z-last.z)<3.12){
          if(zone===1){
            f.beam(iron,[last.x,.63,last.z],[k.x,.63,k.z],.128);
            f.beam(bronze,[last.x,.16,last.z],[k.x,.63,k.z],.063);
          }else{
            const mid=FrostWayline.lerp(last,k,.5);
            f.sweep(bark,[[last.x,.71,last.z,.048],[mid.x,.58,mid.z,.046],[k.x,.71,k.z,.048]],5);
          }
        }
        last=fence||pillar?k:null;
      }
    }
  }
  function cairn(f,r,p,zone){
    // Wind-cut capstones and fired lanterns outline each fighting circle.
    const n=p.id===8?19:12;
    for(let i=0;i<n;i++){
      const a=tau*i/n,x=p.x+sin(a)*(p.r+.7),z=p.z+cos(a)*(p.r+.7);
      if(abs(sin(a))<.612)continue;
      const height=i%3===0?1.53:.43+r()*.29;
      f.box(tile(2,0x967f65),x,.38*height-.212,z,.81,height+.55,.815,0,a);
      f.box(ash,x,.83*height+.065,z,.886,.127,.912,0,a);
      if(i%3===0){
        torch(f,x,.83*height,z,zone,1.279);
        f.box(bronze,x,.56*height,z,.837,.121,.838,0,a);
      }else if(zone===2)f.rock(ice,x,.83*height+.17,z,1.23,.26,.87,0,a);
    }
  }
  function settle(f,p,field,zone,r){
    for(const site of field.village){
      if(site.site!==undefined)continue;
      const {x,z}=site;
      const deck=Art.hillfort.stonework(f,field,zone,site);
      if(site.kind==="chimney")column(f,r,zone,x,deck,z,6+4*r());
      else if(site.kind==="bell")Art.hillfort.belfry(f,x,deck,z,zone,zone===2?9.74:7.27);
      else cottage(f,r,x,deck-1,z,zone,site.small);
    }
  }
  function hills(map,field){
    const zone=map.zone,r=random(563+zone*1937),root=new Art.T.Group();
    const end=map.stations[8].z;
    const b=map.bridge;
    for(let z0=32;z0>end-47;z0-=22){
      for(let col=0;col<3;col++){
        const x0=-63+42*col;
        const f=new Form();
        const spacing=zone===1?3.56:3.223;
        for(let x=x0;x<x0+41;x+=spacing)
          for(let z=z0;z>z0-21.8;z-=spacing){
            const sx=x+r()*spacing,sz=z-r()*spacing;
            const a=field.field(sx,sz);
            if(a.edge>8&&r()>.57||a.edge>14&&r()>.37)continue;
            if((sz<end-10&&sz>end-25&&abs(sx-map.stations[8].x)<12)||
              abs(sz-b.z)<15&&abs(sx-b.x)<7.35)continue;
            flora(f,r,zone,field,sx,sz);
          }
        for(let j=0;j<97;j++){
          const x=x0+r()*42,z=z0-r()*22;
          const a=field.surface(x,z);
          if(a.cut>.08||a.edge>4.26||a.edge<-.532||field.reserved(x,z,.28))continue;
          if(a.edge>.57&&r()>.24)shale(f,r,zone,x,z,field);
          else if(zone!==1){
            for(let k=0;k<3;k++){
              const d=.32+r()*.61;
              Art.bush(f,x,z,d,d*(.46+.43*r()),zone===2||r()>.67?3:2,r()*tau,field.ground(x,z)-.034);
            }
          }
        }
        root.add(f.bake());
      }
    }
    for(const lane of map.roads){
      const f=new Form();
      rail(f,zone,lane,field,r);
      const colors=[0xe6b063,0xb87749,0xf2f6fe];
      for(let j=0;j<Math.floor(lane.total*3.56);j++){
        const d=r()*lane.total;
        const t=FrostWayline.sample(lane,d);
        const p=FrostWayline.point(t,t.a+pi/2,(r()>.5?1:-1)*(.49+r()*(lane.r-.4)));
        if(field.field(p.x,p.z).cut>.03)continue;
        const h=.04+.15*r();
        if(zone===0&&r()>.38)
          f.face(r()>.48?colors[zone]:0xba6424,[[p.x,.009,p.z],[p.x-.8*h,.008,p.z-.29*h],[p.x-.24*h,.027,p.z-h],[p.x+.36*h,.01,p.z-1.23*h]]);
        else f.rock(tile(4,r()>.73?colors[zone]:ridge[zone]),p.x,.0,p.z,h,.07,h*.67,.17,r()*pi,r()*.25);
      }
      root.add(f.bake());
    }
    for(const p of map.stations){
      const f=new Form();
      if(p.id===8){
        settle(f,p,field,zone,r);
        // The camera clears the physical ground under the stairs. Keep the
        // treads on their embankment even when looking up from a low angle.
        const climb=new Form();
        Art.hillfort.stairway(climb,field,p,zone,torch);
        const steps=climb.bake();
        steps.traverse(o=>{o.userData.solidGround=true;});
        root.add(steps);
      }
      if([2,3,4,6,7,8].includes(p.id))cairn(f,r,p,zone);
      if([0,2,3,6,7].includes(p.id)){
        const sign=p.id===2||p.id===6?-1:1;
        const site=field.village.find(lot=>lot.site===p.id);
        const {x,z}=site;
        const deck=Art.hillfort.stonework(f,field,zone,site);
        if(site.kind==="mine")spool(f,x,deck,z,zone,p.id+3);
        else cottage(f,r,x,deck-1,z,zone);
        if(p.id===2||p.id===6){
          for(let j=0;j<4;j++){
            const side=p.x+sign*(p.r+1.128),up=p.z-1.89+j*.948;
            Art.barrel(f,side,up,0,.324+r()*.135);
          }
        }
      }
      root.add(f.bake());
    }
    return root;
  }
  return {hills,rock,torch,fir,cottage};
})();
