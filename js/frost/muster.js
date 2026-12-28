"use strict";
// The east pier. The town is a distant painted backdrop, while the
// landing, fire, snow, figures, gear and shadows are drawn in metres.
Art.muster=(()=>{
  const {T,tau,pi,random}=Art;
  const {abs,max,min,sin,cos,sqrt}=Math;
  const {stove,stage}=Art.landing;
  // The eyeline is solved in head space against this same near lens.
  const lens=Object.freeze({height:2.171,radius:3.898});
  const mix=(a,b,t)=>a+(b-a)*t;
  // Three-stroke envelopes in the camera plane at the weapon's best
  // presentation angle: yaw, left, right, height. Lead the cut smoothly
  // instead of pulling the camera back after every short blade swipe.
  // The vertex pass below covers different fittings and manual rotation.
  const arcs=[
    [-.942,3.061,1.747,5.003],
    [-1.021,3.192,1.683,4.938],
    [-.785,3.065,1.988,5.056],
    [.563,1.251,1.291,3.829],
    [.452,1.564,1.468,4.352],
    [.864,3.101,4.168,7.282],
    [-.864,2.14,1.319,3.371]
  ];
  const smooth=t=>{const p=min(1,max(0,t));return p*p*(3-2*p)};
  // One position buffer covers all drifting snow. Each rising spark has
  // its own initial velocity, buoyancy loss and finite flight time.
  function motes(hot,low){
    const n=(hot?63:531)/(low?3:1);
    const r=random(hot?5726:1776),seed=Array.from({length:n},()=>[r(),r(),r(),r(),r()]);
    const body=new T.BufferGeometry(),v=new T.BufferAttribute(new Float32Array(n*3),3);
    v.setUsage(T.DynamicDrawUsage);body.setAttribute("position",v);
    const paint=new T.PointsMaterial({size:hot?.013:.014,transparent:true,opacity:hot?.826:.476,
      color:hot?0xff8e23:0xb7dafa,depthWrite:false,blending:T.AdditiveBlending});
    const dots=new T.Points(body,paint);dots.frustumCulled=false;
    function tick(t){
      for(let j=0;j<n;j++){
        const [a,b,c,d,e]=seed[j];
        if(hot){
          const age=((a+t*(.592+.58*b))%1);
          const ux=.479+c*.424;
          v.setXYZ(j,stove.x+(d-.5)*.436+age*(ux-.443)+.066*sin(age*7.41+b*10),
            stove.y+.113+age*(1.811-.44*c)-age*age*.669,stove.z+(e-.5)*.421+age*(b-.5));
        }else{
          const height=1-((a+t*(.057+.09*b))%1);
          const breeze=.122*sin(2*t+c*tau);
          v.setXYZ(j,-6+10*((c+.01793*t)%1)+breeze,5.52*height-.123,
            -4.386+7.845*d+.124*cos(e*7.4+.715*t));
        }
      }
      v.needsUpdate=true;
    }
    return {dots,tick};
  }
  // Stand at ease during the portrait. Work in the chest frame so that
  // the wrist turns around its actual grip and still follows breathing.
  // A pole needs both elbows solved together. The bow lives under the
  // opposite wrist, leaving the string, nock and lower limb attached.
  const joint=new T.Quaternion(),align=new T.Quaternion(),against=new T.Quaternion();
  const aim=new T.Vector3(),want=new T.Vector3();
  function rest(arms,chest,id,blend,t){
    if(id===5){
      Art.polearms.raise(arms,chest,t,0,0,{
        tilt:-.125,yaw:-1.389,side:0,high:-.272,front:.064,blend,display:1-blend
      });
      return;
    }
    for(let index=0;index<=(id===6?1:0);index++){
      const item=arms[index].weapon;
      const arm=id===3?arms[1]:arms[index];
      const side=index?1:-1;
      joint.copy(chest.quaternion).multiply(arm.upper.quaternion).multiply(arm.lower.quaternion);
      against.copy(joint).invert();
      aim.set(0,1,0).applyQuaternion(item.quaternion).applyQuaternion(joint);
      if(id===3||id===4)want.set(0,.082,1);
      else want.set(side*.64,-.218,.792).normalize();
      align.setFromUnitVectors(aim,want.normalize());
      joint.premultiply(align).premultiply(against).multiply(item.quaternion);
      item.quaternion.slerp(joint,blend);
    }
  }
  // Take the weight on the forward boot. Move the pelvis first, then
  // turn the rib cage about the belt so that the soles can stay planted.
  // A salute is back on its own two feet by the first cutting frame.
  function poise(unit,t,pelvis,chest,head,arms,form){
    const e=unit.pierRelax,portrait=unit.atEase||0;
    const breath=sin(t*2.48-1.061),sway=sin(t*.983);
    const lean=(.041+.004*breath)*e,bank=(.013+.002*sway)*e;
    pelvis.position.x-=(.036-.025*portrait+.004*sway)*e;
    pelvis.position.y-=(.029+.003*breath)*e;
    pelvis.position.z+=.011*e;
    chest.rotation.x+=lean;
    chest.rotation.z+=bank;
    chest.rotation.y-=(.119+.009*sway)*e;
    chest.position.x+=1.268*bank;
    chest.position.z-=1.268*lean;
    head.rotation.y+=(.151+.074*portrait+.011*sin(t*1.17))*e;
    head.rotation.x+=(.039+.031*portrait-.006*breath)*e;
    head.rotation.z-=(.018+.004*sway)*e;
    // Rest a one-handed shield on the outside of the lead thigh.
    // Turn the upper arm out, let the elbow drop and counter its pitch
    // at the grip. The same knuckles, wrist loop, and boss are still
    // driven by the wrapped handle as the salute starts.
    if (arms && FrostShieldRush.freeHand(form)) {
      const {upper,lower,weapon}=arms[1];
      // The staff rig already presents the board at 0.471 radians.
      const hang=e*(.911+.089*portrait)*(form===4?.51:1);
      const drop=hang*(.181+.008*sway);
      upper.rotation.x+=drop*.421;
      upper.rotation.y+=hang*.134;
      upper.rotation.z+=hang*.033;
      lower.rotation.x+=drop*.579;
      weapon.rotation.x-=drop;
      weapon.rotation.y+=hang*.491;
      weapon.rotation.z-=hang*.079;
    }
  }
  function dress(g,source){
    return Art.warrior(-1,-1,source.worn,true,g.s.tide,{
      ornament:source.mantle??g.s.prism?.mantle,
      raidBadge:Art.raidBadge?.worn(g.s),
      pier:true,poise,rest,likeness:source.portrait,regalia:g.s.bastion,talisman:FrostTalismans.outfit(g.s),
      gadget:FrostGadgets.equipped(g.s)
    });
  }
  function strokes(g,p,prepare=0){
    const id=FrostArsenal.profile(p.gear[0]).skin;
    const stat=p.stat;
    const trial={id,prepare,interval:FrostArsenal.interval(stat,0,Frost.skills[0].cd),wide:g.s.discipline.path[0]===2,beat:stat.balance.beat};
    let phases;
    FrostArmory.cut({inspection:{trial,replay(sample,duration){phases={sample,duration,period:trial.interval};}}});
    return phases;
  }
  // Compose around the entire visible figure, not just the combat shell.
  // Measure depth before projection so a pole pointing towards the camera
  // and the end of a windblown cape both get their actual screen margins.
  // This is paid once for a changed still, never during live combat.
  function compose(actor,camera,w,h,settings){
    const distance=[6.6,11.9,17.9][settings.lens];
    const aspect=w/h,eye=1.386;
    let left=0,right=0,low=0,high=0;
    actor.updateWorldMatrix(true,true);
    actor.traverseVisible(o=>{
      if(!o.isMesh||o.material?.visible===false)return;
      const a=o.geometry.attributes.position;
      if(!a)return;
      const m=o.matrixWorld.elements,b=a.array;
      const count=3*min(a.count,o.geometry.drawRange?.count??Infinity);
      for(let j=0;j<count;j+=3){
        const x=b[j],y=b[j+1],z=b[j+2];
        const depth=m[2]*x+m[6]*y+m[10]*z+m[14];
        const k=distance/max(.31,distance-depth);
        const u=k*(m[0]*x+m[4]*y+m[8]*z+m[12]);
        const v=k*(m[1]*x+m[5]*y+m[9]*z+m[13]-eye);
        left=min(left,u);right=max(right,u);low=min(low,v);high=max(high,v);
      }
    });
    const size=max(2.89,(high-low)/.772,(right-left)/(.914*aspect));
    const target=[.326,.5,.674][settings.side];
    const centre=min(.957-right/(size*aspect),max(.043-left/(size*aspect),target));
    const foot=min(.878,.559+.5*(high-low)/size);
    const height=foot+low/size;
    camera.position.set(0,eye,distance);
    camera.lookAt(0,eye,0);
    camera.setViewOffset(w,h,(.5-centre)*w,(.5-height)*h,w,h);
    camera.fov=360/pi*Math.atan(.5*size/distance);
    camera.updateProjectionMatrix();
  }
  // A sample can be sought backwards, rotated and exported repeatedly.
  // Never create the attack emitter, play audio or spawn a real arrow.
  function take(source,form,still,idle){
    if(still.plan){
      const plan=still.plan;
      const age=still.phase/180*3*plan.period;
      const body=plan.sample(age/plan.duration);
      if(form===FrostBallistics.bow&&body.action){
        body.action.nocked=FrostBallistics.nocked({
          art:{volley:{draw:{id:form}}},s:{equip:source.gear},attributes:source.stat
        });
      }
      return body;
    }
    const body=idle();
    body.pierRelax=still.pose<2?1:0;
    if(still.pose===0)body.atEase=.91;
    if(still.pose===1)body.atEase=.53;
    return body;
  }
  // Rotate each point of the actual coiffure and helmet through a full
  // orbit. Measure in actor space once, so a plume crossing the skyline
  // cannot cause the camera to pulse while the player turns the knight.
  function headroom(actor) {
    const { pierHead, hitSurface } = actor.userData;
    const positions = hitSurface.geom.attributes.position.array;
    let top = 0, side = 0;
    for (const part of hitSurface.parts) {
      if (part.joint !== pierHead) continue;
      const end = part.offset + part.p.length;
      for (let i = part.offset; i < end; i += 3) {
        const x = positions[i], y = positions[i + 1], z = positions[i + 2];
        const r = sqrt(x * x + z * z) + .018;
        // The highest apparent tip is facing the lens. The greatest
        // apparent width is a tangent to the orbit, a little before 90°.
        const depth = r / lens.radius;
        side = max(side, r / sqrt(max(.01, 1 - depth * depth)));
        top = max(top, (y - lens.height + .023) / max(.1, 1 - depth));
      }
    }
    return {top, side};
  }

  function create(view,host,voice){
    let g=view.game;
    const low=view.software||view.quality==="fast";
    const scene=new T.Scene(),camera=new T.PerspectiveCamera(30.612,1,.054,40);
    const gl=view.studio??=new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:"high-performance"});
    const prior={color:gl.getClearColor(new T.Color()),alpha:gl.getClearAlpha(),
      shadows:gl.shadowMap.enabled,auto:gl.shadowMap.autoUpdate,size:gl.getSize(new T.Vector2())};
    gl.setClearColor(0,0);gl.shadowMap.enabled=!low;gl.shadowMap.autoUpdate=true;
    const sun=new T.DirectionalLight(0xffe8ce,2.16);
    sun.position.set(-4.2,6.542,4.88);
    const rim=new T.DirectionalLight(0x94d4ff,3.214);
    rim.position.set(-3.42,2.51,-5.49);
    const fire=new T.PointLight(0xff923f,11.469,5.736,1.811);
    fire.position.set(stove.x,stove.y+.406,stove.z+.066);
    const lamp=new T.PointLight(0xffcf91,6.391,5.23,1.638);
    lamp.position.set(1.881,.967,2.634);
    sun.castShadow=!low;
    sun.shadow.mapSize.set(1024,1024);
    const eye=sun.shadow.camera;
    Object.assign(eye,{near:.213,far:20,left:-3.66,right:3.66,top:3.66,bottom:-3.66});
    eye.updateProjectionMatrix();
    sun.shadow.bias=-.00047;sun.shadow.normalBias=.013;
    const dust=motes(false,low),sparks=motes(true,low),coal=Art.braziers(1,[stove],low,.437,true);
    const pier=stage();
    const sky = new T.HemisphereLight(0xa6ceff,0xa1755b,1.594);
    scene.add(pier,sun,rim,lamp,fire,sky,coal,dust.dots,sparks.dots);
    const salute=Art.salute.create(host,scene,view,voice);
    const actorBase=new T.Group();
    actorBase.position.y=.004;
    scene.add(actorBase);
    const surface=gl.domElement;
    surface.setAttribute("aria-hidden","true");
    host.prepend(surface);
    let actor=null,remove=null,source=null,form=0,signature="";
    let brim = { top: 0, side: 0 };
    let attack=null,t=0,time=0,distance=0,head=false,focus=0,priorYaw=0,yaw=-.483,still=null;
    let fit=0,w=0,h=0,density=0,edge=.397,dirty=true,ready=true,relax=false;
    const idle=()=>({x:0,z:0,angle:0,walk:0,swing:0,flash:0,combo:0,stun:0,dash:0,cast:0});
    function set(p,portrait=false,subject=view.game){
      if(still)frame(null);
      if(subject!==g){signature="";g=subject;}
      source=p;
      const shape=FrostArsenal.profile(p.gear[0]).skin;
      if(form!==shape){fit=0;if(!head)yaw=angle(shape);form=shape;}
      const next=JSON.stringify([p.portrait,p.worn[0],p.worn[4],p.worn[8],p.page,p.mantle,Art.raidBadge?.worn(g.s)]);
      if(next!==signature){
        const model=dress(g,p);
        model.userData.pose(idle(),t);
        brim = headroom(model);
        if(remove)remove();
        if(actor)Art.release(actor);
        actor=model;
        actorBase.add(actor);
        remove=Art.studioSurface(actor);
        signature=next;
        salute.reset();attack=null;dirty=true;
      }
      if(portrait!==head){
        head=portrait;salute.reset();attack=null;
        yaw=head?-.367:angle(form);
        if(!view.feedback||view.software)focus=Number(head);
      }
      dirty=true;
    }
    const angle=id=>[-.483,.153,.314,-.363,.056,.536,-.014][id];
    function turn(d){
      if(still)return;
      yaw=(yaw+d+tau)%tau;
      dirty=true;
    }
    function pose(tap){
      if(!ready||!source||still)return;
      if(!tap){
        salute.reset();attack=null;
        yaw=head?-.367:angle(form);
        dirty=true;
        return;
      }
      if(attack)return;
      attack=strokes(g,source,view.feedback ? .273 : 0);
      priorYaw=yaw;
      salute.ready(actor,source,form,attack);
      time=0;distance=0;
      dirty=true;
    }
    const detect=()=>{dirty=true;w=h=0;};

    // Rotation happens around the posed actor. A camera drag must never
    // accelerate the cloth or change the sampled pose beneath the visor.
    function frame(settings){
      if(!ready||!source)return;
      if(!settings){
        if(!still)return;
        still=null;
        actorBase.rotation.y=0;
        relax=false;distance=0;fit=0;t+=.33;
      }else{
        const plan=settings.pose===3?(still?.plan||strokes(g,source)):null;
        const reset=!still||still.pose!==settings.pose||still.phase!==settings.phase;
        const base=[angle(form),pi-.102,angle(form),arcs[form][0]][settings.pose];
        still={...settings,plan};
        if(reset){
          salute.reset();attack=null;
          const body=take(source,form,still,idle);
          body.holdBlink=true;
          // Start from the same pose even after a long idle or reverse
          // seek. A full inter-frame jump resets cloth and ornaments.
          actorBase.rotation.y=0;
          const clock=1.3+still.phase/180;
          actor.userData.pose(body,clock-.37);
          actor.userData.pose(body,clock);
        }
        actorBase.rotation.y=base+settings.yaw*pi/180;
      }
      dirty=true;
      draw(0,true);
    }
    const resizeObserver=new ResizeObserver(()=>{
      if(host.clientWidth!==w||host.clientHeight!==h||density!==(view.uiScale||1))detect();
    });
    resizeObserver.observe(host);
    function draw(dt,force=false){
      if(!ready||!actor)return;
      if(still&&!dirty&&!force)return;
      const reduced=!view.feedback;
      if(attack||relax||(!reduced&&!view.software)||abs(focus-Number(head))>.001){
        distance+=dt;
      }
      const pending=attack||relax||abs(focus-Number(head))>.001;
      // During the brief weapon demonstration sample every available
      // desktop frame up to 60 Hz. Keep the idle portrait inexpensive.
      const delay=attack ? (view.software ? .038 : 1/60-.0008) : (view.software ? .121 : low?1/28:1/48);
      if(!force&&!dirty&&((!pending&&(reduced||view.software))||distance<delay))return;
      const elapsed=distance;
      distance=0;dirty=false;
      const W=host.clientWidth,H=host.clientHeight, scale=view.uiScale||1;
      if(!W||!H)return;
      if(W!==w||H!==h||density!==scale){
        density=scale;
        w=W;h=H;
        const desk=host.parentElement?.querySelector(".entry-desk");
        edge=desk?min(.463,max(.321,FrostViewport.rect(view,desk.getBoundingClientRect()).right/W+.012)):.40;
        const limit=view.software?(view.quality==="fine"?1840000:1260000):view.quality==="fast"?1370000:3710000;
        const k=min(sqrt(limit/(w*h)),max(1.154,devicePixelRatio*scale));
        gl.setSize(Math.round(w*k),Math.round(h*k),false);
      }
      if(still){
        compose(actor,camera,w,h,still);
        illuminate(2.411);
        gl.render(scene,camera);
        return;
      }
      // Sample the articulated grip more often than a slow display.
      // A flick of the second saber can fit between two software frames.
      const spanTime=attack?min(elapsed,view.software?.153:.08):min(elapsed,.224);
      const steps=attack?max(1,Math.ceil(spanTime/.019)):1;
      let facing=yaw,stance=0;
      for(let j=1;j<=steps;j++){
        const delta=spanTime/steps;
        t+=delta;
        let body=idle(),local=-1,finish=false;
        stance=0;
        if(attack){
          time+=delta;
          const lead=reduced?0:.273,tail=lead*1.17,end=lead+attack.duration;
          local=time-lead;
          if(local>=0)body=attack.sample(min(1,local/attack.duration));
          else if(form<3)body.preparation=attack.sample(local/attack.duration).preparation;
          stance=reduced?1:min(smooth(time/lead),smooth((end+tail-time)/tail));
          finish=time>=end+tail;
        }
        const goal=Number(head);
        focus+=(goal-focus)*(1-Math.exp(-17*delta));
        if(abs(focus-goal)<.003)focus=goal;
        facing=yaw;
        if(stance&&!reduced){
          const a=arcs[form][0]-priorYaw;
          facing+=Math.atan2(sin(a),cos(a))*stance;
        }
        body.atEase=smooth(focus);
        // A throttled or manually turned portrait may hold one frame
        // indefinitely. Never settle on a passing blink.
        body.holdBlink=reduced||view.software;
        body.pierRelax=1-stance;
        body.angle=facing;
        salute.prepare(body,local);
        actor.userData.pose(body,t);
        salute.show();
        if(finish){salute.reset();attack=null;dirty=true;}
      }
      // Keep the contact patch at a fixed height. The frame is sized
      // at the actor, taking the actual depth of the blade into account.
      // The polearm projects over three metres towards the eye.
      const aspect=w/h,home=aspect<1.5?.714:.694;
      const [,a,b,c]=arcs[form];
      const cross=max(.631,min(.778,edge+(.978-edge)*a/(a+b)));
      const centre=mix(home,reduced?home:cross,stance);
      const rise=mix(.377,form===5?.281:.335,stance);
      const far=13.452;
      const minimum=[3.562,3.619,3.612,3.237,3.772,3.588,3.186][form];
      const span=max(c,a/(aspect*(cross-edge)),b/(aspect*(.978-cross)));
      let need=mix(minimum,max(minimum,span),stance);
      const surface=actor.userData.hitSurface.geom.attributes.position.array;
      const sn=sin(facing),cs=cos(facing);
      const inv=1/far;
      // Both margins come from the cropped right half of the panorama.
      const left=centre-edge,right=.979-centre;
      for(let i=0;i<surface.length;i+=9){
        const x=cs*surface[i]+sn*surface[i+2];
        const q=1-(-sn*surface[i]+cs*surface[i+2])*inv;
        const y=surface[i+1]+actorBase.position.y;
        need=max(need,y/(rise+.434*q),abs(x)/(q*aspect*(x<0?left:right)));
      }
      if(focus)need=mix(need,minimum,smooth(focus));
      fit=fit&&!reduced?max(need,fit-min(.677,elapsed*3.46)):need;
      relax=fit>need+.018;
      const margin = max(.18, min(home - edge - .009, .969 - home));
      const portrait = max(1.196, brim.top / .431, brim.side / (margin * aspect));
      const crop = min(.069, .404 - brim.top / portrait);
      const height=mix(fit,portrait,focus);
      const radius=mix(far,lens.radius,focus);
      const y=mix(rise*fit,lens.height,focus);
      camera.position.set(0,y,radius);
      camera.lookAt(0,y,0);
      // Shift the film gate without redirecting the eyes toward a different lens.
      camera.setViewOffset(w,h,(.5-centre)*w,crop*h*smooth(focus),w,h);
      camera.fov=360/pi*Math.atan(.5*height/radius);
      camera.updateProjectionMatrix();
      illuminate(t, smooth(focus));
      gl.render(scene,camera);
    }
    function illuminate(clock, near = 0) {
      // Narrow the fill as the lens passes the shield. A raking key
      // separates the bridge and cheek, with moonlight on the far temple.
      // Apply the same transition when portrait view is dismissed.
      sun.position.set(mix(-4.2, -6.837, near), mix(6.542, 4.693, near), mix(4.88, 2.93, near));
      sun.intensity = mix(2.16, 2.562, near);
      rim.position.set(mix(-3.42, 4.54, near), mix(2.51, 2.893, near), mix(-5.49, -4.929, near));
      rim.intensity = mix(3.214, 2.777, near);
      sky.intensity = mix(1.594, .967, near);
      lamp.intensity = mix(6.391, 4.429, near);
      coal.userData.time.value=clock;
      fire.intensity=11.84+1.14*sin(8.19*clock)+1.31*cos(19.13*clock)+.62*sin(29*clock);
      dust.tick(clock);sparks.tick(clock);
    }
    function close(){
      if(!ready)return;
      ready=false;
      salute.reset();
      resizeObserver.disconnect();
      surface.remove();
      remove?.();
      sun.shadow.dispose();
      Art.release(scene);
      scene.clear();
      gl.shadowMap.enabled=prior.shadows;
      gl.shadowMap.autoUpdate=prior.auto;
      gl.setClearColor(prior.color,prior.alpha);
      gl.setSize(prior.size.x,prior.size.y,false);
      gl.renderLists.dispose();
    }
    async function postcard(bg){
      // A resize can invalidate the framing between animation ticks.
      if(dirty&&(still||!w||!h))draw(0,true);
      if(!ready||!w||!h||!bg.complete||!bg.naturalWidth)throw Error("Incomplete scene");
      const node=document.createElement("canvas"),c=node.getContext("2d");
      const ratio=max(1920/w,min(1.48,3840/w,2160/h));
      const width=node.width=Math.round(w*ratio),height=node.height=Math.round(h*ratio);
      const scale=max(width/bg.naturalWidth,height/bg.naturalHeight);
      const bw=scale*bg.naturalWidth,bh=scale*bg.naturalHeight;
      c.drawImage(bg,(width-bw)*.46,(height-bh)*.26,bw,bh);
      const size=gl.getSize(new T.Vector2());
      // F3 also works directly while the portrait is breathing.
      const resumeBlink=actor.userData.expression?.holdBlink(actor.userData);
      try{
        gl.setSize(width,height,false);
        gl.render(scene,camera);
        c.drawImage(surface,0,0,width,height);
      }finally{
        resumeBlink?.();
        gl.setSize(size.x,size.y,false);
        gl.render(scene,camera);
      }
      const edge=c.createRadialGradient(.56*width,.49*height,.29*height,.56*width,.49*height,.755*width);
      edge.addColorStop(0,"#06111a00");edge.addColorStop(1,"#0315228c");c.fillStyle=edge;
      c.fillRect(0,0,width,height);
      return new Promise((resolve,reject)=>node.toBlob(
        blob=>blob?resolve(blob):reject(Error("No picture")),"image/png"));
    }
    return {draw,set,turn,pose,frame,close,detect,postcard,actor:()=>actor,camera,traces:salute.group};
  }
  return {stage,dress,strokes,create,lens};
})();
