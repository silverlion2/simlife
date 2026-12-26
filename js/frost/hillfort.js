"use strict";
// All masonry, stairs, gutters and footings are part of the surrounding
// static batch. Sample the finished mesh, including the low corners.
Art.hillfort=(()=>{
  const {pi,tau,tile,alloy}=Art;
  const {max,min,sin,cos}=Math;
  const rubble=tile(4,0x70645b),ashlar=tile(2,0x87786b),iron=alloy(0x484753);
  const coping=tile(2,0xa49887),plank=tile(0,0x785438),brass=alloy(0xb07e48);
  const snow=tile(5,0xe4efff);
  const finish=(zone)=>zone===2?snow:zone===1?tile(2,0xaf826d):coping;
  function stonework(f,land,zone,p){
    const {x,z,small}=p;
    const [w,d]=p.kind==="mine"?[1.98,1.54]:p.kind==="chimney"?[1.89,1.89]:p.kind==="bell"?[3.04,3.04]:small?[1.82,1.53]:[3.14,2.43];
    const {deck,bottom,depth}=FrostRidgeline.foundation(land.ground,x,z,w,d);
    const mid=deck-depth*.5;
    f.box(ashlar,x,mid,z,w*2,depth,d*2);
    const lower=bottom+.32;
    f.box(rubble,x,lower,z,2*w+.21,.72,2*d+.21);
    f.box(finish(zone),x,deck-.084,z,w*2+.22,.17,d*2+.22);
    for(const side of [-1,1]){
      for(const front of [-1,1]){
        const u=x+side*(w-.18),v=z+front*(d-.18);
        f.box(rubble,u,mid,v,.478,depth-.14,.479);
        for(let y=deck-.36;y>bottom+.06;y-=.42){
          f.box(ashlar,u,y,v,.532,.37,.539);
        }
      }
      f.box(rubble,x+side*w,deck-.26,z,.087,.104,2*d);
      f.box(rubble,x,deck-.26,z+side*d,2*w,.105,.086);
    }
    if(p.kind==="home"){
      const front=z+d;
      const n=min(11,max(2,Math.ceil((deck-land.ground(x,front+.6))/.18)));
      for(let i=0;i<n;i++){
        const top=deck-i*.164,wz=front+.23+.316*i;
        const y= min(top-.24,land.ground(x,wz)-.31);
        if(i&&land.ground(x,wz)>top+.16)break;
        f.box(ashlar,x,(top+y)*.5,wz,1.45,top-y,.359);
        f.box(finish(zone),x,top-.04,wz,1.51,.102,.366);
      }
    }
    return deck;
  }
  function ladder(f,zone,x,y,z){
    for(const s of [-1,1])
      f.beam(plank,[x+s*.32,y+.11,z+.66],[x+s*.32,y+3.44,z],.101);
    for(let i=0;i<10;i++)f.box(zone===1?iron:plank,x,y+i*.309+.344,z+.619-i*.061,.79,.068,.092);
  }
  function stairway(f,field,p,zone,torch){
    const {offset,rise,run,count}=FrostRidgeline.stair;
    const x=p.x,z=p.z-p.r-offset;
    for(let i=0;i<count;i++){
      const top=(i+1)*rise,where=z-(i+.5)*run;
      f.box(ashlar,x,top-.406,where,4.93,.83,run+.01);
      f.box(finish(zone),x,top-.037,where+.03,4.21,.11,run+.078);
      for(const j of [-1,1]){
        const u=x+j*2.218;
        f.box(rubble,u,top-.07,where,.57,1.394,run+.008);
        f.box(finish(zone),u,top+.568,where+.019,.649,.16,run+.036);
        if(i%6===0||i===count-1){
          f.box(ashlar,u,top+.27,where,.75,1.87,.745);
          f.box(iron,u,top+.916,where,.839,.19,.86);
          f.box(finish(zone),u,top+1.19,where,.91,.161,.912);
          if(i%12===0)torch(f,u,top+1.26,where,zone,1.556);
        }
      }
    }
    const top=count*rise,base=z-run*count;
    f.box(finish(zone),x,top-.238,base-.77,4.92,.56,1.6);
    for(let i=0;i<4;i++){
      const zz=base+i*.31-.88;
      f.box(brass,x,top+.045,zz,1.6,.034,.043);
    }
    for(const s of [-1,1]){
      const xx=x+s*3.27,zz=base-.91,y=field.ground(xx,zz);
      f.box(rubble,xx,y+.51,zz,1.07,1.89,1.07);
      for(const dy of [.45,1.04,1.45])f.box(coping,xx,y+dy,zz,1.13,.176,1.13);
      f.rod(brass,xx,y+3.72,zz,.122,5.266,.122);
      f.tip(brass,xx,y+6.431,zz,.347,.593,.354);
      f.box(plank,xx,y+5.88,zz,2.05,.094,.094);
      const color=[0x1a5c4a,0x8a2a20,0x234979][zone];
      // Folded tapered pennants. The stripe and bright metal surround a
      // different heraldic shape at each of the three outposts.
      for(let i=0;i<9;i++){
        const u=(i-4)/4,xxi=xx+.185*i-.744;
        const wave=cos(u*pi)*.09+.011;
        const h=zone===1?2.51-.57*Math.abs(u):zone===0?2.14+u*u*.4:2.67-.92*u*u;
        f.box(color,xxi,y+5.837-h*.5,zz+wave,.194,h,.06);
        f.box(brass,xxi,y+5.92-h,zz+wave+.032,.19,.09,.033);
        if(i>1&&i<7){
          const height=.896-.266*Math.abs(i-4);
          f.box(brass,xxi,y+4.78,zz+wave+.05,.182,height,.049);
        }
      }
    }
  }
  function belfry(f,x,y,z,zone,h){
    // A glazed lantern room supported by timbers and iron straps. Its
    // shallow galleries are visible from the village steps and far road.
    const glow=zone===2?0xffecd4:0xffbf6a;
    f.turn(tile(2,0xb7aba1),x,y,z,[[-.27,2.66],[.37,2.42],[h*.83,1.78],[h*.92,2.068],[h,2.08]],1,16);
    for(const j of [.02,.28,.84,.99])
      f.rod(rubble,x,y+h*j,z,4.91-.68*j,.28,4.91-.68*j);
    f.rod(Art.lit(glow),x,y+h+1.1,z,2.34,1.91,2.34);
    f.box(plank,x,y+1.27,z+2.389,1.36,2.56,.286);
    for(const dx of [-.73,.73])f.box(rubble,x+dx,y+1.23,z+2.391,.223,2.68,.354);
    for(const j of [0,1]){
      f.rod(j===0?iron:brass,x,y+h*.83+j*.96,z,5.22,.167,5.22);
    }
    for(let i=0;i<16;i++){
      const a=i*tau/16,dx=sin(a),dz=cos(a);
      f.box(plank,x+dx*1.47,y+h+1.12,z+dz*1.47,.173,2.24,.168,0,a);
      f.box(brass,x+dx*2.504,y+h*.83+.5,z+dz*2.504,.081,.96,.081,0,a);
      f.beam(plank,[x+dx*1.61,y+h*.71,z+dz*1.61],[x+dx*2.513,y+h*.83,z+dz*2.513],.124);
      if(i%2)continue;
      f.box(iron,x+dx*2.092,y+h*.536,z+dz*2.092,.526,1.47,.166,0,a);
      f.light(glow,x+dx*2.18,y+h*.536,z+dz*2.18,.331,1.34,.05,0,a);
    }
    const cap=zone===2?snow:tile(3,0x703829);
    f.turn(cap,x,y+h,z,[[1.97,2.636],[2.42,1.93],[3.96,.97],[5.38,.007]],1,12);
    for(const [dy,d] of [[1.96,5.35],[2.48,3.92],[4.03,1.982]])f.rod(brass,x,y+h+dy,z,d,.133,d);
    f.tip(brass,x,y+h+5.56,z,.391,1.56,.391);
    f.glow(x,y+h+1.1,z+1.57,glow,5,.61);
  }
  return {stonework,stairway,belfry,ladder};
})();
