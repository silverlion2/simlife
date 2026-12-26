"use strict";
// First-person exchanges in the live street. The map camera, hero and
// collision mesh do not have to move when the player looks at a friend.
const FrostFaces=(()=>{
  const {T,pi}=Art;
  const {sin,cos,max,min}=Math;
  const clamp=(x,a,b)=>min(b,max(a,x));
  const npc=(v,i)=>v.people?.children.find(p=>p.userData.neighbor===i);
  function start(v,i){
    const ui=FrostParley.begin(v.game,i),actor=npc(v,i);
    if(!actor||!ui||v.parley||v.south)return false;
    const scene=v.scene,stroll=v.stroll;
    const fjord=stroll?.fjord??Art.fjord();
    const base={
      pixel:v.gl.getPixelRatio(),near:scene.fog.near,far:scene.fog.far,
      sky:scene.background,visible:v.landscape.visible,
      backdrop:v.backdrop?.hidden,oldLight:v.light.intensity,
      point:v.light.position.clone(),intensity:v.sun.intensity,
      shown:new Map(),hero:v.hero.visible,ring:v.ring.visible
    };
    const camera=new T.PerspectiveCamera(39,v.w/v.h,.045,186);
    const b=v.parley={i,ui,actor,fjord,base,camera,side:0,turn:0,exhibit:-1,
      age:0,clock:0,paragraph:0,freeze:false,heading:0,
      inspect:actor,interest:{neighbor:i},subject:actor.position.clone(),
      zoom:1,plan:"",anchor:true,refresh:true};
    // G already has a fully articulated face in view. Keep its cloth,
    // brooch and skin buffers through Z. An exchange from above still
    // owns a temporary portrait and never expands the walking cache.
    const close=stroll&&actor.userData.approach?.root;
    b.borrowed=close?.parent===actor&&close.visible;
    const portrait=b.portrait=b.borrowed?close:Art.neighbor(i,undefined,true);
    if(!b.borrowed){
      portrait.scale.set(1,1,1);
      actor.add(portrait);
    }
    b.streetSurface=portrait.userData.hitSurface.draw.material;
    if(v.software&&v.quality!=="fine")b.shading=Art.visage.lighting(v.mood);
    actor.userData.hitSurface.draw.visible=false;
    if(!stroll)scene.add(fjord);
    scene.fog.near=4.39;
    scene.fog.far=29;
    scene.background=scene.fog.color;
    if(v.backdrop)v.backdrop.hidden=true;
    v.landscape.visible=true;
    v.ctx.clearRect(0,0,v.w,v.h);
    for(const obj of [v.hero,v.ring,v.weather,v.standard,v.companion,...v.fx.map(f=>f.o)]){
      if(!obj)continue;
      base.shown.set(obj,obj.visible);
      obj.visible=false;
    }
    v.gl.shadowMap.needsUpdate=true;
    actor.visible=true;
    if(v.software)v.gl.setPixelRatio(min(base.pixel,Math.sqrt(1210000/(v.w*v.h))));
    setup(v,b);
    return true;
  }
  function setup(v,b){
    const {camera,actor}=b;
    const width=v.w/v.h,near=b.exhibit<0;
    camera.aspect=width;
    const horizontal=clamp(width/1.78,.86,1.1);
    if(near){
      const p=b.subject;
      // Face down the road toward the square, not into a nearby facade.
      // All residents patrol the two center lanes. The camera is on the
      // open side of their shoulder, away from each shop's overhang.
      const direction=p.z<-.4?-1:1;
      const side=p.x<0?1:-1;
      // The dialogue portrait keeps the same gaze and proportions as
      // the walker. The previous fixed eye height cropped taller helmets.
      const height=p.y+(actor.userData?.gaze??1.661)*actor.scale.y;
      b.x=p.x+(.469+b.side*.265)*side;
      b.z=p.z+direction*1.827;
      camera.position.set(b.x,height+.045,b.z);
      b.heading=Math.atan2(b.x-p.x,b.z-p.z);
      const y=height-(.237+(1-b.zoom)*.206);
      camera.lookAt(p.x+.102*direction,y,p.z);
      v.light.position.set(p.x+side*.68,height+.611,p.z+direction*1.42);
      v.light.intensity=[2.08,1.03,2.18][v.mood];
    }else{
      const {x,y,z,side}=Art.tributes.place(b.exhibit);
      b.x=x-side*1.056;b.z=z+2.19;
      b.turn=Math.atan2(b.x-x,b.z-z);
      camera.position.set(b.x,y-.396,b.z);
      camera.lookAt(x,y-.829,z);
      v.light.position.set(x-.77*side,y+.15,z+.91);
      v.light.intensity=2.88;
    }
    camera.fov=(near?33.1:37.9)/(b.zoom*horizontal);
    camera.updateProjectionMatrix();camera.updateMatrixWorld(true);
    b.screen=[v.w,v.h].join(":");
    b.stamp=[b.i,b.exhibit,b.heading,b.zoom,b.screen,b.turn].join("|");
    v.gl.shadowMap.needsUpdate=true;
  }
  const pulse=(age,start,rate)=>Math.exp(-((age-start)**2)*rate);
  function expression(b,feedback){
    const q=b.face??={open:0,nod:0,emphasis:0,tilt:0,armLift:0};
    const t=b.clock,voice=b.sentence||"",extent=voice.length;
    const mark=t*(5.633-.148*b.i);
    const column=Math.floor(mark);
    const letter=voice[column];
    const syllable=letter&&!/[、。，。？…！；： ]/.test(letter);
    const u=mark-column;
    const shape=b.pose;
    const first=shape==="remember"||shape==="ask";
    const soft=feedback===0?.56:1;
    q.motion=feedback===0?.29:1;
    q.glance=.551;
    const ease=min(1,t*3.1);
    const energy=pulse(t,.39,12)+pulse(t,1.59,7.1)*.49;
    q.open=syllable?sin(pi*u)**2*(.59+.35*cos(11.1*t)):0;
    q.emphasis=ease*soft*(first?-.75:1)*(energy+.205*sin(3*t)*pulse(t,2.2,.277));
    q.nod=soft*(first?.094:-.127)*energy+.082*sin(10*t)*pulse(t,.51,9);
    q.tilt=ease*(first?.109:shape==="cheer"?-.092:0)*soft*pulse(t,1.19,.62);
    q.armLift=ease*soft*(shape==="cheer"?.82:first?.33:.59)*min(1,energy+.32*pulse(t,extent*.067,.49));
    return q;
  }
  function draw(v,dt){
    const b=v.parley;
    if(!b)return;
    const {camera,actor}=b;
    v.t+=dt;
    const t=v.t;
    b.age+=dt;b.clock+=dt;
    if(b.screen!==[v.w,v.h].join(":"))setup(v,b);
    const scene=v.scene;
    scene.background=scene.fog.color;
    v.landscape.visible=true;
    for(const m of v.houses.children)m.visible=true;
    for(const obj of [v.gate.userData.rotor,v.people,v.machines])
      if(obj.parent!==scene)scene.add(obj);
    b.fjord.userData.advance(t,v.mood);
    v.gate.userData.spin(t);
    v.seaTime.value=t;
    if(v.beam){v.beam.visible=true;v.beam.rotation.y=t*.397-1.19;}
    for(const smoke of v.chimneys.children)smoke.userData.advance(t,camera);
    for(const hub of v.machines.children)if(!hub.userData.stopped)hub.children[0].rotation.z=.633+.73*t;
    v.posthouse?.move(t,v.lampScale);
    Art.harborlife.update(v,t);
    Art.seasonal?.advance(v,t);
    Art.seasonal?.dress(b.portrait,v.game.s.civic);
    v.portLights?.userData.animate?.(t,v.lampScale);
    Art.tributes.draw(v,t);
    actor.userData.speak=expression(b,v.feedback);
    if(b.exhibit<0){
      b.portrait.userData.speak=actor.userData.speak;
      b.portrait.userData.stride(t,0,0);
      if(b.shading)b.portrait.userData.hitSurface.draw.material=b.shading;
    }
    v.people.userData.walk(t,b,dt);
    actor.position.copy(b.subject);
    actor.rotation.y=b.heading;
    actor.visible=b.exhibit<0;
    for(const p of v.people.children)if(p!==actor&&p.visible&&
      Math.hypot(p.position.x-b.x,p.position.z-b.z)<3.43)p.visible=false;
    // Only the camera faces a different direction. Do not turn shadows
    // into solid silhouettes when changing to first person.
    if(v.tribute)for(const o of v.tribute.userData.fixtures.values())o.visible=true;
    Art.reflectChannel(v,false,b);
    if(v.software){
      const moving=[v.people,v.chimneys,v.machines,v.gate.userData.rotor,v.beam,v.tribute,v.posthouse?.live,v.harborlife?.live,v.seasonal?.live].filter(Boolean);
      const frameKey=[b.stamp,v.mood,v.planSignature,v.quality].join("|");
      (b.cache??=Art.portraitFocus.create()).draw({view:v,camera,moving,frameKey,capture:!dt});
    }else Art.lighting.render(v,scene,camera);
  }
  function stop(v){
    const b=v.parley;
    if(!b)return;
    const {base,actor}=b;
    b.cache?.dispose();
    if(!v.stroll)Art.release(b.fjord);
    actor.userData.speak=null;
    actor.userData.hitSurface.draw.visible=true;
    b.portrait.userData.speak=null;
    b.portrait.userData.hitSurface.draw.material=b.streetSurface;
    b.shading?.dispose();
    if(b.borrowed)b.portrait.visible=false;
    else Art.release(b.portrait);
    const scene=v.scene;
    scene.fog.near=base.near;scene.fog.far=base.far;
    scene.background=base.sky;
    v.landscape.visible=base.visible;
    if(v.backdrop)v.backdrop.hidden=base.backdrop;
    v.light.intensity=base.oldLight;
    v.light.position.copy(base.point);
    if(v.water){
      v.water.key=null;
      v.water.reflection.perspectiveSea.value=v.stroll?1:0;
    }
    for(const [obj,state] of base.shown)obj.visible=state;
    if(v.software)v.gl.setPixelRatio(base.pixel);
    v.gl.shadowMap.needsUpdate=true;
    if(v.stroll){
      v.stroll.fresh=true;
      if(v.stroll.cache)v.stroll.cache.key="";
    }
    for(const p of v.people.children)p.visible=true;
    v.parley=null;
    v.people.userData.walk(v.t,v.stroll||null,0);
    Art.tributes.draw(v,v.t);
    v.cameraStep(1);
  }
  function closest(v,limit=3.13){
    if(!v.game.town||v.parley||v.build||!v.people)return -1;
    const h=v.game.h;
    let near=-1,best=limit;
    for(const p of v.people.children){
      const i=p.userData.neighbor;
      if(i==null||!p.visible)continue;
      const r=Math.hypot(p.position.x-h.x,p.position.z-h.z);
      if(r<best){best=r;near=i;}
    }
    return near;
  }
  function hit(v,x,y){
    if(!v.game.town||v.parley||v.build||!v.people)return -1;
    let closest=1,result=-1;
    for(const p of v.people.children){
      const i=p.userData.neighbor;
      if(i==null||!p.visible)continue;
      const [u,k]=v.project(p.position),[,j]=v.project(p.position,p.scale.y*1.871);
      const d=max(12,(k-j)*.5),r=max(11,min(34,d*.58));
      const score=((x-u)/r)**2+((y-(k+j)*.5)/(d+4))**2;
      if(score<closest){closest=score;result=i;}
    }
    return result;
  }
  return {start,stop,draw,setup,closest,hit,npc,expression};
})();
