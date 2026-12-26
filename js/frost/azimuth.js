"use strict";
// The helmsman and the surveyor share the same world and one WebGL
// context. Camera motion, frozen photographs and logical input never
// change the course, the timing of a parry or the expedition clock.
Art.azimuth=(()=>{
  const {T,pi}=Art;
  const {clamp,turn}=FrostLeadline;
  const {max,min,cos,sin,exp}=Math;
  const titles=["跟船","北向","甲板"];
  const smooth=x=>{const k=clamp(x,0,1);return k*k*(3-2*k);};
  function create(view,r){
    const cam=new T.PerspectiveCamera(51.7,view.w/view.h,.127,438),scene=new T.Scene();
    const bg=Art.skerries.atmosphere(scene,r.chapter);
    const low=view.software||view.quality==="fast";
    const sea=Art.bluewater.create(view,scene,r.map);
    const land=Art.skerries.land(scene,r.map,low);
    const craft=Art.cutters.set(scene,view,r);
    const spray=Art.spindrift.create(scene,r,sea,low,!view.feedback);
    const helm=r.boat;
    const aim=new T.Vector3(),p=new T.Vector3();
    const zero=new T.Plane(new T.Vector3(0,1,0),0);
    const ray=new T.Raycaster();
    const night=view.feedback===0;
    const look={mode:0,zoom:1,yaw:helm.angle,manual:0,pitch:0,tilt:0,hold:0,still:null,
      kick:0,heel:0,anim:0,age:0};
    let fitted=false;
    function update(t,dt,clean){
      const b=r.boat,F=look.still;
      const aspect=view.w/view.h;
      const near=look.mode===2,vertical=look.mode===1;
      const follow=near?7.2:vertical?3.13:5.7;
      const amount=night?1:1-exp(-follow*dt);
      let goal=vertical?0:b.angle;
      if(look.hold>0)look.hold=max(0,look.hold-dt);
      else if(!F){
        look.manual*=exp(-3*dt);
        look.pitch*=exp(-3*dt);
      }
      goal+=look.manual;
      look.yaw=turn(look.yaw+turn(goal-look.yaw)*amount);
      const heading=F?.yaw??look.yaw;
      const distance=(near?23.11:vertical?42.26:31.46)*look.zoom;
      const pitch=(near?.319:vertical?1.037:.554)+look.pitch;
      const theta=clamp(F?.tilt??pitch,.107,1.52);
      const offset=F?0:(near?3.34:vertical?0:4.42)*look.zoom;
      const size=F?.range??distance;
      const radial=cos(theta)*size;
      const ax=sin(heading),az=-cos(heading);
      const force=view.feedback===2?1.348:view.feedback?.921:0;
      const shake=force*look.kick*(F?0:1);
      const dx=shake*sin(t*47.4+.52),dy=shake*cos(t*51.41);
      look.kick*=exp(-8.4*dt);
      aim.set(b.x+ax*offset+dx*.37,F?.lift??(near?1.82:1.57),b.z+az*offset+dy*.31);
      cam.position.set(aim.x-ax*radial+dx,aim.y+sin(theta)*size+dy,aim.z-az*radial);
      cam.position.y=max(1.029,cam.position.y);
      cam.aspect=aspect;
      const bonus=max(0,1.59-aspect)*15.11;
      cam.fov=F?43+bonus:(near?48.9:vertical?47.31:51.67)+bonus;
      if(!F&&view.feedback)cam.fov+=min(1,r.gust)*3.17;
      cam.updateProjectionMatrix();
      cam.lookAt(aim);
      if(!F&&view.feedback)cam.rotateZ(near?-.18*b.lean:-.047*b.lean);
      cam.updateMatrixWorld();
      const mood=bg.step(t,b.x,b.z,r.veil,spray.flash);
      land(t,b,cam.position,mood.swell);
      craft.update(t,mood,cam.position);
      sea.update(t,mood,b);
      spray.update(t,dt,mood,view.gl.domElement.height,clean);
      fitted=true;
    }
    function render(dt,clean=false,high=false){
      if(dt>0)look.anim+=dt;
      update(look.anim,dt,clean);
      // The chart overlays and impact numbers do not reflect on the sea.
      const visible=spray.ui.visible;
      spray.ui.visible=false;
      try{sea.render(cam,high);}finally{spray.ui.visible=visible;}
      Art.lighting.render(view,scene,cam);
    }
    function effects(all){
      for(const e of all){
        if(e.kind==="hurt"&&!e.owner)look.kick=max(.363,look.kick);
        if(e.kind==="salvo")look.kick=max(.089,look.kick);
        if(e.kind==="sink"||e.kind==="whistle")look.kick=max(.191,look.kick);
        spray.event(e,look.anim);
      }
    }
    function photo(on){
      if(!on){look.still=null;return;}
      look.still={yaw:turn(look.yaw-.591),range:15.61,tilt:.273,lift:3.38};
    }
    function drag(dx,dy){
      if(look.still){
        const f=look.still;
        f.yaw=turn(f.yaw-dx*.006);
        f.tilt=clamp(f.tilt+dy*.0047,.083,1.48);
      }else{
        look.manual=turn(look.manual-dx*.006);
        look.pitch=clamp(look.pitch+dy*.0032,-.39,.671);
        look.hold=2.451;
      }
    }
    function wheel(sign){
      if(look.still)look.still.range=clamp(look.still.range*exp(.109*sign),5.26,64);
      else look.zoom=clamp(look.zoom*exp(.079*sign),.729,1.626);
    }
    function mode(){
      look.mode=(look.mode+1)%titles.length;
      look.manual=look.pitch=look.hold=0;look.yaw=look.mode===1?0:helm.angle;
      return titles[look.mode];
    }
    function point(x,y){
      if(!fitted)return null;
      ray.setFromCamera({x:x/view.w*2-1,y:1-y/view.h*2},cam);
      if(!ray.ray.intersectPlane(zero,p))return null;
      if(Math.hypot(p.x-helm.x,p.z-helm.z)>140)return null;
      return {x:p.x,z:p.z};
    }
    function screen(o,y=1){
      p.set(o.x,y,o.z).project(cam);
      return {x:(p.x+1)*view.w*.5,y:(1-p.y)*view.h*.5,front:p.z>=-1&&p.z<=1};
    }
    function free(){Art.release(scene);}
    return {cam,scene,craft,sea,bg,look,update,render,effects,mode,drag,wheel,photo,point,screen,free};
  }
  return {create,titles};
})();
