"use strict";
// The reward is a set of lenses for the familiar lamps on the square
// and the north beacon. They can be restored to their old glass at will.
Art.lampwork=(()=>{
  const {T, Form,tau,pi,lit,alloy,polar}=Art;
  const {sin,cos}=Math;
  const gold=alloy(0xe1aa57), brass=alloy(0xffda94), sea=alloy(0x217576),bronze=alloy(0x82532d),sides=[-1,1];
  function tint(s) {
    return s.canto?.lamp ? FrostCanto.lamps[s.canto.lamp][1]:0;
  }
  // A miniature chased whale cast from the same hull stations. Poles
  // on opposite sides of the street face towards one another.
  function figure(f,x,y,z,d,paint){
    const at=([u,v,w])=>[x+d*(u-.5)*.061,y+.064*(v+.167*u),z+.061*w];
    const ring=(u,i)=>at(Art.rorqual.at(u,((i%12)-6)*pi/6));
    for(let i=0;i<19;i++){
      const u=-9+i;
      for(let j=0;j<12;j++){
        const path=[ring(u,j),ring(u,j+1),ring(Math.min(u+1,9.955),j+1),ring(Math.min(u+1,9.955),j)];
        f.face(j>8||j<3?gold:j===3||j===8?brass:sea,d>0?path:path.reverse());
      }
    }
    for(const s of sides){
      for(const coords of [
        [[-6.51,.236,0],[-8.97,.29,0],[-10.37,.882,4.35*s],[-8.629,1.225,3.49*s]],
        [[3.8,0,1.44*s],[.64,-1.07,2.85*s],[-3.89,-2.387,4.291*s],[1.982,-1.624,1.64*s]]
      ]){
        const v=coords.map(at);
        f.face(brass,v);
        f.face(gold,v.reverse());
      }
      const eye=at([5.652,.112,s*1.82]);
      f.orb(paint,...eye,.077,.077,.081);
      f.hoop(brass,...eye,.048,.011);
    }
    f.beam(gold,at([0,-2.2,0]),[x,y-.263,z],.058);
  }
  function posts(f,x,z,side,color,lenses,arm){
    Art.lantern(f,x,z,2.23,color,arm);
    if(arm){ x=arm.x; z=arm.z; }
    if(!color)return;
    const light=lit(color);
    f.hoop(brass,x,2.495,z,.388,.033,0,.234*side);
    f.hoop(gold,x,2.495,z,.389,.03,0,pi/2);
    f.hoop(bronze,x,2.503,z,.456,.023,0,.237*side);
    f.beam(brass,[x,1.976,z],[x,2.067,z],.129,.109);
    for(let j=0;j<8;j++){
      const a=j*tau/8;
      f.orb(j%2?brass:light,x+sin(a)*.388,2.495+cos(a)*.388,z-.056*side*sin(a),.088,.071,.123);
    }
    const flare=f.glow(x,2.49,z+.169,color,4.3,.39);
    lenses.push(flare);
    figure(f,x,3.105,z,-side,light);
  }
  function install(v){
    const color=tint(v.game.s);
    // The lens, whale and wet reflection all move together once the
    // standard is raised. All four original lamp feet stay in place.
    const raised=v.game.s.flagstaff?.level>0;
    if(v.portLights?.userData.color===color&&v.portLights.userData.raised===raised)return color;
    const arm=raised?{x:3.964,z:5.083}:null;
    v.water?.eastLamp?.set(arm?.x??2.83,arm?.z??5.51);
    if(v.portLights)Art.release(v.portLights);
    const f=new Form(), lenses=[];
    for(const j of sides)for(const s of sides)
      posts(f,s*2.83,5.51*j,s,color,lenses,j>0&&s>0?arm:null);
    for(const [i,lamp] of v.lamps.entries())lamp.color.set(color||[0xff9038,0xff8d32][i]);
    if(color){
      const gem=lit(color);
      for(let i=0;i<16;i++){
        const a=tau*i/16;
        f.box(gem,...polar(3.011,a,.024),.086,.034,i%2?.133:.219,0,a+pi*.25);
        if(i%4)continue;
        f.hoop(gold,...polar(2.943,a,.046),.196,.021,pi/2,0,0,14);
        f.rock(gem,...polar(2.94,a,.036),.189,.088,.17);
      }
      for(let i=0;i<128;i++){
        if(i%8===0)continue;
        const a=tau*(i+.5)/128;
        f.box(gem,...polar(3.333,a,.028),.106,.02,.019,0,a);
      }
    }
    const group=Art.patina?.bake(f,!color)??f.bake();
    group.userData.color=color;
    group.userData.raised=raised;
    group.userData.animate=(t,strength)=>{
      for(const [i,l] of lenses.entries()) l.material.opacity=strength*(.386+.149*sin(i*2.618+1.759*t));
    };
    v.landscape.add(group);
    v.portLights=group;
    return color;
  }
  return {tint,install};
})();
