"use strict";
// The visitor stands on the existing floor. The separate conversation
// camera is always in front of the seat and never moves the walking body.
Art.hearthScene = (() => {
  const {sin,cos,max,min,atan2,hypot,exp,PI}=Math;
  const clamp=(v,a,b)=>min(b,max(a,v));
  const ease=t=>{const v=clamp(t,0,1);return v*v*(3-2*v);};
  function welcome(u,who,seat){
    if(u.guest)Art.release(u.guest.body);
    u.guest=null;
    u.seat=null;
    u.shadow=u.dirty=true;
    if(!seat||!who)return;
    const body=Art.hearthGuest.create(who.id,u.t.c,seat.kind);
    body.position.set(seat.x,0,seat.z);
    const angle=seat.r*PI*.5;
    body.rotation.y=angle;
    u.scene.add(body);
    const eye=body.userData.eye||{x:0,y:1.245,z:.071};
    const co=cos(angle),si=sin(angle);
    const at=(x,y,z)=>new Art.T.Vector3(seat.x+co*x+si*z,y,seat.z+co*z-si*x);
    const pupil=at(eye.x,eye.y,eye.z);
    const close=at(.12,eye.y+.048,.94);
    const center=at(eye.x,eye.y-.147,eye.z);
    u.guest={body,pupil,co,si,close,center,age:0,last:u.time,yaw:0,pitch:0,
       speech:null,contact:0,shade:0,expression:0,velocity:0};
    u.seat=seat;
    body.userData.pose(0,0,0,0,0,0);
  }
  function say(u,text,hello=false){
    if(!u.guest)return;
    const g=u.guest;
    if(hello)g.contact=u.time;
    // Text length sets the duration, punctuation leaves a real pause.
    let length=0;
    const intervals=[];
    for(const ch of text){
      const start=length;
      if("，。、？！…　·".includes(ch))length+=.38;
      else{
        length+=.121+(ch.charCodeAt(0)%7)*.011;
        intervals.push([start,length,.51+(ch.charCodeAt(0)%12)*.04]);
      }
    }
    g.speech={start:u.time+.15,intervals,end:u.time+.15+length};
  }
  function camera(u,cam,w,h,photo){
    const g=u.guest;
    if(!u.dialogue||!g){
      if(cam.view?.enabled)cam.clearViewOffset();
      return;
    }
    cam.position.copy(g.close);
    cam.lookAt(g.center);
    cam.fov=51;
    // Preserve the lens direction in wide windows. During the conversation
    // frame the speaker to the left. Photographs use a centred view.
    if(photo||u.portrait){
      if(cam.view?.enabled)cam.clearViewOffset();
    }else cam.setViewOffset(w,h,.212*w,0,w,h);
  }
  function mouth(g,t){
    const script=g.speech;
    if(!script||t<script.start||t>=script.end)return 0;
    const at=t-script.start;
    for(const [a,b,h] of script.intervals){
      if(at<a)return 0;
      if(at<b)return (.18+.82*sin(PI*(at-a)/(b-a)))*h;
    }
    return 0;
  }
  function pose(u,active,cam){
    const g=u.guest;
    if(!g)return;
    const dt=clamp(u.time-g.last,0,.2);
    g.last=u.time;
    const dx=cam.position.x-g.pupil.x, dz=cam.position.z-g.pupil.z;
    const r=hypot(dx,dz);
    const yaw=atan2(g.co*dx-g.si*dz,g.si*dx+g.co*dz);
    const pitch=atan2(cam.position.y-g.pupil.y,r);
    const focus=u.dialogue?1:ease((2.17-Math.abs(yaw))/.96)*ease((5.5-r)/2.25);
    const lead=active?1-exp(-dt*6.41):1;
    g.yaw+=(focus*clamp(yaw,-1.1,1.1)-g.yaw)*lead;
    g.pitch+=(focus*clamp(pitch,-.5,.5)-g.pitch)*lead;
    const talk=active&&u.dialogue?mouth(g,u.time):0;
    const age=u.time-g.contact;
    const greet=active?focus*ease((age-.17)/.49)*ease((1.99-age)/.848):0;
    // Speech controls the jaw syllable by syllable. A separate damped
    // envelope keeps the shoulders flowing across punctuation and turns.
    const line=g.speech;
    const drive=active&&u.dialogue&&line?
      ease((u.time-line.start+.124)/.28)*ease((line.end-u.time)/.31):0;
    const a=g.expression-drive, b=g.velocity+18*a, d=exp(-18*dt);
    g.expression=active?drive+(a+b*dt)*d:0;
    g.velocity=active?(g.velocity-18*b*dt)*d:0;
    g.body.userData.pose(active?u.time:0,g.yaw,g.pitch,talk,greet,clamp(g.expression,0,1));
    if(u.time-g.shade>=.117){g.shade=u.time;u.shadow=true;}
  }
  return {welcome,camera,pose,say};
})();
