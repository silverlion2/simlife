"use strict";
// Locomotion, two-handed attacks and release. Never moves the simulation
// actor to compensate for reach. All targets are in the actor frame.
Art.blackguard = (() => {
  const { T, pi, tau } = Art;
  const { V, joint } = Art.boarding;
  const { bones: b, range } = Art.blackguardKit;
  const { min, max, sqrt, sin, cos, abs, atan2, floor } = Math;
  const mix = (a,b,t)=>a+(b-a)*t;
  const clip = (x,a=0,b=1)=>max(a,min(b,x));
  function ease(t) { const u=clip(t); return u*u*(3-2*u); }
  const ramp = (x,a,b)=>ease((x-a)/(b-a));
  const pulse = (x,a,b,c,d)=>ramp(x,a,b)*(1-ramp(x,c,d));
  function point(actor,out=V()) {
    const {weapon,bow,arrow}=actor.userData.blackguard;
    if (bow) out.set(0,0,.425).applyQuaternion(arrow.quaternion).add(arrow.position);
    else out.set(0,0,range.pike);
    return out.applyQuaternion(weapon.quaternion).add(weapon.position);
  }

  function mark(actor,kit) {
    const sites=new Map();
    function bind(node,region,joint,side=0,pivot=node) {
      sites.set(node,{region,joint,side,pivot});
    }
    bind(kit.head,"头部","head");
    bind(kit.body,"躯干","chest");
    bind(kit.cloth,"披肩","chest");
    bind(kit.hip,"腰部","waist");
    for(const {upper,lower,grip,pauldron,d} of kit.arms) {
      bind(upper,"上臂","shoulder",d);
      bind(lower,"前臂","elbow",d);
      bind(grip,"前臂","wrist",d);
      bind(pauldron,"肩甲","shoulder",d,upper);
    }
    for(const {upper,lower,foot,d} of kit.legs) {
      bind(upper,"大腿","leg",d);
      bind(lower,"小腿","leg",d);
      bind(foot,"足部","leg",d);
    }
    bind(kit.weapon,kit.bow?"劲弩":"长枪","wrist",-1,kit.arms[0].grip);
    for(const [d,p] of actor.userData.plates) {
      if(d) bind(p.node,"肩甲","shoulder",d,kit.arms[d>0?1:0].upper);
      else bind(p.node,"胸甲","chest");
    }
    kit.shaft=[];
    for(const part of actor.userData.hitSurface.parts) {
      for(let n=part.joint;n;n=n.parent) if(sites.has(n)) {
        part.site=sites.get(n);
        part.region=part.site.region;
        if(n===kit.weapon) kit.shaft.push(part);
        break;
      }
    }
  }
  function read(actor,kit,e,time) {
    const live=e.plunderState;
    const fall=clip(e.fall||0), down=ramp(fall,.193,.787);
    const s=live;
    const t=(s?.clock??time)+fall*1.21;
    // Carry the last living limb targets into the fall. In particular an
    // interrupted reload must not advance a second time on a dead body.
    if(fall && kit.alive) {
      Art.motion.sample(actor,e,kit.bow?1.133:1);
      kit.alive.stance.freeze=true;
      return {...kit.alive,e,t:kit.alive.t+1.21*fall,fall,down};
    }
    const phase=s?.phase, age=s?.age??0, rate=clip(age/(s?.duration||1));
    const broken=phase==="open" || (phase==="recover" && s.spent===false);
    const wind=phase==="wind", strike=phase==="strike", recover=phase==="recover"&&!broken;
    const open=broken ? pulse(rate,0,.157,.71,1) : 0;
    const side=s?.side===1?1:-1;
    const stance=actor.userData.footsteps.state;
    if(!fall) {
      const unit={...e,x:e.x||0,z:e.z||0,walk:e.walk||0,
        wind:wind?{t:max(0,(s.duration||1)-age),max:s.duration||1}:null};
      FrostFootwork.advance(stance,unit,t);
    } else stance.freeze=true;
    const run=max(stance.run||0,clip(s?.pace||0)*.71)*(1-down);
    const m=Art.motion.sample(actor,e,kit.bow?1.133:1);
    const shocks=FrostLimbs.sample(e,actor.userData.contactMarks);
    const stun=max(open,ramp(e.stun||0,0,.183),Art.motion.stagger(e));
    const impact=max(stun,.61*m.k);
    const prep=wind?rate:strike||recover?1:0;
    const kick=strike?rate:recover?1:0;
    const settle=recover?rate:0;
    const guard=ramp(prep,0,.821)*(1-ramp(settle,.113,.863));
    const drive=ramp(kick,0,.58)*(1-ramp(settle,0,.714));
    const span=kit.bow?pulse(settle,.02,.354,.703,.971):0;
    const flick=kit.bow?pulse(kick,.577,.731,.749,.999):0;
    // Losing a windup releases the shoulders progressively, even if the
    // combat state has already dropped its target. No hit is inferred.
    if(!broken && !fall) kit.saved=null;
    if(broken && !kit.saved && kit.previous) kit.saved={...kit.previous,start:t};
    const interrupted=kit.saved&&broken?1-ramp(t-kit.saved.start,0,.237):0;
    const q={e,t,stance,phase,age,rate,side,fall,down,m,shocks,impact,stun,run,
      step:stance.step||0,prep,kick,settle,guard,drive,span,flick};
    if(interrupted) {
      for(const key of ["guard","kick","drive","prep","span","settle"]) {
        q[key]=mix(q[key],kit.saved[key],interrupted);
      }
    }
    if(!fall) kit.previous={guard:q.guard,kick:q.kick,drive:q.drive,prep:q.prep,span:q.span,settle:q.settle};
    if(!fall) kit.alive=q;
    return q;
  }
  // Each shoulder and the collar carry the weight at the top seam.
  // Farther along the panel the trailing wave lags behind the torso.
  function drape(kit,q) {
    // Record eight bone transforms, not a second copy of every vertex.
    // The battle replay restores those same transforms before repose.
    const {run,t,down,m,guard,drive}=q;
    const theta=4.86*t;
    const flex=(1-down)*(.157*run+.12*guard+.181*drive+.033*m.k);
    for(const [i,joint] of kit.ribs.entries()) {
      const u=i/7, fade=u*(1.245-.245*u);
      const a=(.043+.079*run)*sin(theta-5.1*u)+flex*sin(4.08*u)-.093*down;
      joint.rotation.x=fade*a;
      joint.position.set(fade*(.051*sin(.41*theta-4.278*u)+.026*m.side),0,
        .009*fade*cos(7.6*u-theta));
    }
    fitCloth(kit);
  }
  function fitCloth(kit) {
    for(const part of kit.folds) {
      const {p,n}=part, row=part.rest, norm=part.restNormal;
      for(let i=0;i<p.length;i+=3) {
        const u=part.falloff[i/3]*7;
        const j=min(6,floor(u)),k=u-j;
        const a=kit.ribs[j],b=kit.ribs[j+1];
        const bend=mix(a.rotation.x,b.rotation.x,k);
        const c=cos(bend),s=sin(bend), y=row[i+1],z=row[i+2];
        p[i]=row[i]+mix(a.position.x,b.position.x,k);
        p[i+1]=c*y-s*z;
        p[i+2]=s*y+c*z+mix(a.position.z,b.position.z,k);
        n[i+1]=c*norm[i+1]-s*norm[i+2];
        n[i+2]=s*norm[i+1]+c*norm[i+2];
      }
    }
  }
  function stand(kit,q) {
    const {t,run,stance,step,m,guard,drive,span,down,fall,stun,shocks,side}=q;
    const {body,head,hip,bow}=kit;
    const strike=bow?0:drive;
    const coil=guard*(1-drive);
    const knee=ramp(fall,.034,.426)*(1-ramp(fall,.426,.711));
    const sidestep=clip((q.e.plunderState?.turn||0)*.116,-.344,.344);
    const tilt=clip(m.side*.051+step*.036-(stance.bank||0)*.064,-.12,.12);
    const lift=sin(2.926*t)*.004;
    const shift=-coil*.073+strike*.167+.064*m.along+.027*run;
    const aim=bow?guard*(1-span):0;
    const height=b.hip+lift-(stance.drop||0)-guard*.058-strike*.026-span*.188-stun*.138-m.k*.046-.076*aim;
    hip.position.set(mix(tilt,-.089*side,down),mix(height,.216,down)-knee*.154,
      mix(shift,.183,down));
    hip.rotation.set(.041+span*.28+down*.176,-.144-.178*strike+step*.148,-tilt*.344,"YXZ");
    const skid=ramp(fall,.016,.309);
    for(const [i,leg] of kit.legs.entries()) {
      const u=stance.feet[i], d=leg.d;
      const lead=d>0;
      const brace=max(guard,span);
      // Alternate the short preparation steps. A rear heel may roll
      // during the lunge, but both soles must not leave the paving.
      const stage=lead?ramp(brace,.437,1):ramp(brace,0,.403);
      const shift=lead?.212+.261*strike:-.239+.045*strike;
      let z=mix(u.z||0,shift,stage);
      z=mix(z,lead?.307:-.347,span);
      const pitch=mix((u.pitch||0)*(1-brace)+(lead?-.079:.219)*strike,1.176,down);
      const turn=mix((u.turn||0),d*(lead?.013:.237),stage);
      const toe=.054*sin(pi*stage)+(lead?.043*stage*sin(pi*strike):0);
      const goal={
        x:mix(mix(u.x||d*.126,d*(lead?.116:.184),stage),d*.175-.072*side,down),
        z:mix(z,-.672+.009*d,down),
        turn:mix(turn,.063*d,down),pitch,
        clearance:mix((u.clearance||0)*(1-ramp(brace,0,.12))+toe,0,down)
      };
      Art.footing.fit(goal,leg.sole,.005);
      leg.foot.rotation.set(goal.pitch,goal.turn,0,"YXZ");
      leg.anchor.set(d*.087,0,0).applyQuaternion(hip.quaternion);
      if(skid) {
        // Roll the toe and slide the heel *before* the knee lands. At
        // contact the two horizontal bone projections determine where
        // the ankle can rest without burying a greave in the paving.
        const contact=.096, a=leg.sole.target;
        const x=a.x-hip.position.x-leg.anchor.x;
        const dy=hip.position.y+leg.anchor.y-contact;
        // Ease into the circular arc around the knee. A plain square
        // root has infinite slope at the first upright contact.
        const h=b.thigh**2-dy**2;
        const femur=sqrt(.5*(h+sqrt(h*h+.000256)));
        const shin=sqrt(max(.001,b.shin**2-(a.y-contact)**2));
        const dz=sqrt(max(.001,(femur+shin)**2-x*x));
        a.z=mix(a.z,hip.position.z+leg.anchor.z-dz,skid);
      }
    }
    const spanLeg=b.thigh+b.shin-.004;
    for(const leg of kit.legs) {
      const a=leg.anchor, to=leg.sole.target, h=hip.position;
      const x=to.x-h.x-a.x,z=to.z-h.z-a.z;
      hip.position.y=min(h.y,to.y-a.y+sqrt(max(.002,spanLeg**2-x*x-z*z)));
    }
    for(const l of kit.legs) {
      const origin=l.anchor.add(hip.position);
      const turn=l.sole.turn+.055*l.d;
      const pole=V(.159*l.d,-.099-knee*.363-down*.836,1-.884*down);
      l.foot.position.copy(Art.boarding.hinge(l,origin,l.sole.target,pole,turn,b.thigh,b.shin));
    }
    const lean=.066+run*.162+strike*.299-coil*.103+.293*aim+stun*.332+.191*m.along+span*1.046+
      (m.pitch||0)*.578+q.flick*-.061;
    const turn=(bow?-.102:-.276)-.196*guard-.154*strike+.137*step+sidestep+.197*m.twist;
    const roll=.064*strike-.125*m.side-tilt*.722;
    body.position.copy(hip.position);
    body.rotation.set(mix(lean,1.593,down),mix(turn,-side*.067,down),
      mix(roll,side*.086,down),"YXZ");
    head.rotation.set(mix(.101-.816*lean+lift*2+stun*.261+span*.576+.159*aim+(shocks?.nod||0),-.054,down),
      mix(-.816*turn+.067*sin(1.317*t)+(shocks?.yaw||0),side*.814,down),
      mix(-.194*roll+(shocks?.bank||0),-.308*side,down),"YXZ");
    kit.cloth.rotation.set(mix(.034+run*.092+.061*stun-.256*lean,-.117,down),
      sin(t*3.339)*.117+.145*step+.132*m.twist,.081*sin(4.721*t)-.198*roll,"YXZ");
  }

  const forward=V(0,0,1);
  const spike=V(.077,.018,.997).normalize();
  const bearing=new T.Quaternion().setFromUnitVectors(forward,spike);
  const home=V(0,1.15,2.72).addScaledVector(spike,-range.pike);
  function load(kit,q) {
    const {arrow,prods}=kit;
    const recoil=pulse(q.kick,.58,.73,.795,.931);
    const draw=ramp(q.settle,.296,.525);
    const loose=ramp(q.kick,.349,.58)*(1-draw);
    const thread=.155+.267*loose;
    // The spring steel arms actually straighten. String endpoints ride
    // on the tips until the cord has travelled over the revolving nut.
    for(const {arm,thread:line,d,end} of prods) {
      arm.rotation.y=d*(.376-.325*loose-.043*recoil);
      end.set(.507*d,.017,.012).applyQuaternion(arm.quaternion).add(arm.position);
      line.position.set(0,range.bowY,thread);
      end.sub(line.position);
      line.scale.z=end.length();
      line.quaternion.setFromUnitVectors(forward,end.normalize());
    }
    arrow.position.set(0,range.bowY,thread);
    arrow.quaternion.identity();
    arrow.scale.setScalar(q.kick<=.580001 || q.settle>=.671?1:.00001);
  }
  function aim(kit,q) {
    const {weapon,bow}=kit;
    const {t,run,guard,kick,drive,span,flick,stun,m,step,shocks,side}=q;
    const carry=kit.carry;
    const quiver=sin(t*3.62)*.008;
    const shiver=stun+.61*m.k;
    const jerk=shocks?.arms[0];
    const pitch=jerk?.pitch||0, turn=jerk?.turn||0;
    if(bow) {
      const fired=kick>.58;
      const raised=guard*(1-span);
      weapon.rotation.set(.412+.067*step+quiver+shiver*.377,-.473-.139*step+.215*m.twist,
        -.413+.181*turn,"YXZ");
      weapon.position.set(-.116+.026*step,1.053+quiver-.124*shiver,.291+.046*run);
      weapon.quaternion.slerp(kit.level,raised);
      carry.set(0,1.36-range.bowY,1.11-range.bow);
      weapon.position.lerp(carry,raised);
      if(fired && flick) {
        weapon.rotateX(-.103*flick);
        weapon.position.z-=.049*flick;
      }
      // The stirrup comes down over the forward boot. A short draw,
      // a turn to the hip case, then a fresh quarrel onto the groove.
      const boot=kit.legs[1].sole.target;
      carry.set(boot.x,boot.y+.66,boot.z-.012);
      weapon.position.lerp(carry,span);
      weapon.quaternion.slerp(kit.brace,span);
      load(kit,q);
    } else {
      const shift=run*.119;
      weapon.position.set(-.272+.015*step,1.066+quiver+shift-.117*shiver,.107+.066*step);
      weapon.rotation.set(-.816+shift+.083*step+.341*shiver+pitch,
        -.119+.074*step+.236*m.twist+turn,-.173+quiver+.227*m.side,"YXZ");
      const hold=guard;
      carry.set(-.267-.027*side,1.173+side*.061,-.267);
      weapon.position.lerp(carry,hold).lerp(home,drive);
      kit.wind.setFromEuler(kit.windEuler.set(.042+.032*side,.088*side,.199*side,"YXZ"));
      weapon.quaternion.slerp(kit.wind,hold).slerp(bearing,drive);
    }
  }
  function sockets(kit,q) {
    const {body,arms,weapon,bow}=kit;
    const {guard,kick,drive,span,settle}=q;
    for(const arm of arms) {
      const {d,socket,goal}=arm;
      socket.set(d*.179,b.shoulder,.009).applyQuaternion(body.quaternion).add(body.position);
      if(bow) {
        if(d>0) goal.set(0,.010,.301);
        else {
          goal.set(-.004,-.006,.001);
          const grab=pulse(settle,.116,.296,.936,1);
          goal.lerp(kit.carry.copy(kit.arrow.position),grab);
        }
      } else {
        // The leading gauntlet slides along the wrapped part of the
        // shaft while the rear hand stays on its own leather winding.
        goal.set(0,0,d>0?.507+.221*guard*(1-drive):0);
      }
      goal.applyQuaternion(weapon.quaternion);
    }
    // One common translation keeps both handholds inside the shoulder
    // spheres. The two-link solver never has to pull a hand off the hilt.
    const cap=b.upper+b.fore-.006;
    for(let i=0;i<3;i++) for(const arm of arms) {
      const diff=kit.carry.copy(arm.goal).add(weapon.position).sub(arm.socket);
      const distance=diff.length();
      if(distance>cap) weapon.position.addScaledVector(diff,cap/distance-1);
    }
    for(const arm of arms) {
      arm.goal.add(weapon.position);
      if(bow && arm.d<0) {
        const fetch=pulse(settle,.519,.671,.731,.936);
        if(fetch>0) fitBolt(kit,arm,settle,fetch);
      }
    }
  }
  const downward=V(0,-1,0);
  function fitBolt(kit,arm,t,fetch) {
    const {arrow,weapon,rack,body,carry,rot}=kit;
    // The working hand leaves the nut, takes a quarrel by the nock,
    // lifts it along the case, then lays it between the bone rails.
    const lift=ramp(t,.671,.794);
    const seat=ramp(t,.727,.912);
    const shaft=rot.multiplyQuaternions(body.quaternion,rack.quaternion);
    carry.set(.006,.204+.373*lift,0).applyQuaternion(shaft);
    carry.add(kit.base.copy(rack.position).applyQuaternion(body.quaternion)).add(body.position);
    arm.goal.lerp(carry,fetch);
    arm.goal.x-=.151*sin(pi*fetch);
    arm.goal.z+=.238*pulse(t,.744,.825,.846,.936);
    if(t>=.671) {
      const local=kit.inverse.copy(weapon.quaternion).invert();
      arrow.position.copy(arm.goal).sub(weapon.position).applyQuaternion(local);
      arrow.quaternion.setFromUnitVectors(forward,kit.base.copy(downward).applyQuaternion(shaft)
        .applyQuaternion(local)).slerp(kit.level,seat);
    }
  }
  function dressArm(kit,node,end,yaw) {
    // A fixed lateral axis becomes singular when the rear elbow rises
    // level with the shoulder. Use a shortest arc from the natural hang
    // and keep the seam fixed to the sleeve, even at full extension.
    const axis=kit.carry.copy(end).sub(node.position).normalize();
    node.rotation.set(0,yaw,0);
    node.quaternion.premultiply(kit.rot.setFromUnitVectors(downward,axis));
  }
  function hands(kit,q) {
    const {arms,weapon,body,bow}=kit;
    const slip=ramp(q.fall,.023,.654);
    for(const [i,a] of arms.entries()) {
      const {grip,socket,d,goal,pole,pauldron}=a;
      const twitch=q.shocks?.arms[i];
      const bump=(twitch?.flex||0)+(twitch?.forearm||0);
      const rest=kit.carry.set(d*.485-.089*q.side,.085,d>0?.819:.442);
      goal.lerp(rest,slip);
      // Released hands arc forward before the chest reaches the
      // pavement. A straight drop folds the drawing elbow through
      // its own pole when a shot is interrupted at the quiver.
      if (bow && d<0) {
        goal.z+=.216*sin(pi*slip);
        goal.x-=.147*abs(sin(pi*slip))*pulse(q.settle,.52,.666,.791,.944);
      }
      pole.set(d*(.953+(twitch?.roll||0)),-.823+bump,-.493+.246*q.drive);
      pole.y=mix(pole.y,-.033,q.down);
      const palm=Art.boarding.hinge(a,socket,goal,pole,body.rotation.y+d*.238,b.upper,b.fore);
      dressArm(kit,a.upper,a.lower.position,body.rotation.y+d*.25);
      dressArm(kit,a.lower,palm,body.rotation.y+d*.12);
      grip.position.copy(palm);
      grip.quaternion.copy(weapon.quaternion);
      grip.rotateZ(d*(bow?.053:.083)+.086*(twitch?.wrist||0));
      grip.quaternion.slerp(kit.level,slip);
      pauldron.position.copy(socket);
      pauldron.position.y+=.014;
      pauldron.quaternion.copy(body.quaternion).slerp(a.upper.quaternion,.236);
    }
  }
  function drop(actor,kit,q) {
    const {weapon:w}=kit, d=q.side;
    const floor=.006;
    if(!q.fall||!Number.isFinite(kit.last.time)) {
      // Retain the last two world-space samples. Projection of each tip
      // remains independent of the backpedalling body after separation.
      const old=kit.last, dt=q.t-old.time;
      kit.now.copy(w.position);
      actor.localToWorld(kit.now);
      if(dt>.0001) {
        if(dt<.189) old.velocity.subVectors(kit.now,old.point).divideScalar(dt).clampLength(0,3.8);
        else old.velocity.set(0,0,0);
      }
      old.point.copy(kit.now);
      old.rotation.multiplyQuaternions(actor.quaternion,w.quaternion);
      old.time=q.t;
      if(!q.fall) return;
    }
    const {point,rotation,velocity}=kit.last;
    const t=q.fall*1.21;
    const move=(1-Math.exp(-5.49*t))/5.49;
    kit.rot.copy(actor.quaternion).invert();
    w.position.copy(point).addScaledVector(velocity,move);
    kit.carry.set(-.593*d,0,.253).applyQuaternion(actor.quaternion);
    w.position.addScaledVector(kit.carry,ramp(t,0,.59));
    actor.worldToLocal(w.position);
    w.quaternion.multiplyQuaternions(kit.rot,rotation);
    const settle=ramp(t,.118,.857);
    const tray=kit.carry.copy(forward).applyQuaternion(w.quaternion);
    const yaw=atan2(tray.x,tray.z)+.923*d;
    kit.rot.setFromEuler(kit.windEuler.set(0,yaw,kit.bow?d*.016:d*1.527,"YXZ"));
    w.quaternion.slerp(kit.rot,settle);
    w.updateWorldMatrix(true,true);
    const minY=Art.motion.support(kit.shaft);
    const lift=11.1*t*t, bounce=.041*pulse(t,.342,.404,.418,.497);
    w.position.y+=max(-lift,floor+bounce-minY);
  }

  function create(index=0,studio=false) {
    const actor=new T.Group(), rig=actor.userData;
    actor.name=index?"渡鸦弩手":"黑帆枪卫";
    const kit=rig.blackguard=Art.blackguardKit.craft(actor,index===1);
    Object.assign(kit,{
      base:V(),inverse:new T.Quaternion(),carry:V(),now:V(),rot:new T.Quaternion(),level:new T.Quaternion(),
      brace:new T.Quaternion().setFromEuler(new T.Euler(1.307,0,0,"YXZ")),
      wind:new T.Quaternion(),windEuler:new T.Euler(),
      last:{time:-Infinity,point:V(),rotation:new T.Quaternion(),velocity:V()}
    });
    rig.footsteps={state:FrostFootwork.create()};
    const bake=Art.articulate(actor,studio,{
      local:true,rigid:true,bounds:new T.Sphere(V(0,1.138,.477),3.76),
    });
    mark(actor,kit);
    kit.ribs=Array.from({length:8},()=>joint(kit.cloth,"衣褶"));
    const poseFrame=rig.hitSurface.repose;
    rig.hitSurface.repose=coat=>{fitCloth(kit);poseFrame(coat);};
    kit.folds=rig.hitSurface.parts.filter(p=>p.joint===kit.cloth);
    for(const part of kit.folds) {
      part.rest=part.p.slice();
      part.restNormal=part.n.slice();
      part.falloff=Float32Array.from({length:part.p.length/3},
        (_,i)=>clip((-part.p[i*3+1]-.031)/(kit.bow?.413:.659)));
    }
    actor.updateMatrixWorld(true);
    for(const leg of kit.legs) {
      leg.sole={rim:Art.footing.rim(rig.hitSurface.parts,leg.foot),target:V()};
    }
    rig.covering=(spot,q)=>Art.boarding.covering(actor,spot,q);
    const shade=Art.shadow(1.209,.911,.783);
    shade.visible=!studio;
    shade.raycast=()=>{};
    actor.add(shade);
    rig.pose=(e={},time=0)=>{
      e=e||{};
      actor.position.set(e.x||0,0,e.z||0);
      actor.rotation.y=e.angle||0;
      const q=kit.pose=read(actor,kit,e,time);
      stand(kit,q);
      aim(kit,q);
      sockets(kit,q);
      hands(kit,q);
      drape(kit,q);
      drop(actor,kit,q);
      Art.plates.pose(actor,e);
      if(!e.reaction && e.flash>0) {
        rig.lightPulse=.239*clip(e.flash/.083);
        rig.flashHue=[.93,.359,.176];
      }
      shade.position.set(kit.hip.position.x*.52,.011,kit.hip.position.z*.53+.215*q.down);
      shade.scale.y=1+.572*q.down;
      bake();
    };
    return actor;
  }
  return {create,point};
})();
