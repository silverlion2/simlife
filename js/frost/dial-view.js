"use strict";
// The bench uses the existing lodge renderer, including its room lighting,
// image export and reflection settings. Restore the previous wall, furniture
// visibility and guest in place when the inspection ends.
Art.dialView=(()=>{
  const {sin,cos,tan,PI,min,max}=Math;
  const centre=2.371;
  const depth=()=>-.5*Art.lodgeKit.D+.562;
  function clock(id,awake){
    const plate=Art.oathClock.create(id,awake);
    plate.position.set(0,centre,depth());
    plate.userData.pose(0);
    return plate;
  }
  function display(r,q){
    if(r.instrument){
      Art.release(r.instrument);
      r.instrument=null;
    }
    r.dial=q;
    if(q){
      r.instrument=clock(q.key,q.known);
      r.scene.add(r.instrument);
    }
    r.shadow=r.dirty=true;
  }
  function camera(q,cam,w,h,photo){
    const lens=photo||q.hide;
    const scale=lens?1.565:1.714;
    const target=depth()+.151;
    const width=lens?w:w*.505;
    const gap=.144+max(scale,scale*h/width)*.5/(tan(PI/8)*q.zoom);
    const up=q.tilt,a=q.orbit;
    const z=target+gap*cos(a)*cos(up);
    const mid=centre-.031;
    cam.position.set(gap*sin(a)*cos(up),mid+gap*sin(up),z);
    cam.lookAt(0,mid,target);
    cam.fov=45;
    if(lens){
      if(cam.view?.enabled)cam.clearViewOffset();
    }else cam.setViewOffset(w,h,w*.226,0,w,h);
  }
  function pose(r,active){
    const q=r.dial;
    if(q){
      r.instrument.userData.pose(q.signal.time,q.shown||undefined);
      if((q.signal.active||q.manual||q.elapsed!==null)&&r.time-(r.dialShade||0)>.122){
        r.dialShade=r.time;
        r.shadow=true;
      }
    }else if(r.clockActive){
      r.hanging.userData.pose(active?r.time:0);
      if(active&&r.time-(r.dialShade||0)>.22){
        r.dialShade=r.time;
        r.shadow=true;
      }
    }
  }
  return {clock,display,camera,pose};
})();