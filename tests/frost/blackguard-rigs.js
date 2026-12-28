"use strict";
// Black Sail operators in actor coordinates. Run with
// node tests/frost/blackguard-rigs.js --source
const desktop=require("./pc-fixture");
async function examine() {
  await Art.ready();
  const A=Art.blackguard,T=THREE;
  const check=(ok,reason)=>{if(!ok)throw Error(reason);};
  const records=[];
  for(const low of [false,true]) for(const index of [0,1]) {
    Art.configure(low);
    Art.detail=low?"fast":"fine";
    const actor=Art.contours.actor(()=>A.create(index));
    const rig=actor.userData,k=rig.blackguard,surface=rig.hitSurface;
    const e={x:-2.411,z:4.713,angle:.327,hp:4,max:4,kind:index,plunder:index,walk:0,
      plunderState:{phase:"march",side:-1,duration:1,age:0,clock:0,pace:0,speed:0,turn:0,
        action:"",target:"hero"}};
    const state=e.plunderState, target=new T.Vector3(0,index?1.36:1.15,index?1.11:2.72);
    const out={index,low,poses:0,grip:0,floor:0,feet:0,fall:0,reach:0,peak:0,cost:0,weapon:0,
      vertices:surface.geom.attributes.position.count,triangles:surface.geom.index.count/3};
    const scratch=new T.Vector3();
    function step(dt) {
      state.clock+=dt;
      const before=performance.now();
      rig.pose(e,state.clock);
      out.cost+=performance.now()-before;
      out.poses++;
      for(const arm of k.arms) {
        if(!e.fall) out.grip=Math.max(out.grip,arm.grip.position.distanceTo(arm.goal));
      }
      const foot=Art.motion.support(surface.parts);
      const prop=Art.motion.support(k.shaft);
      if(e.fall) out.fall=Math.min(foot,out.fall);
      else out.floor=Math.min(foot,out.floor);
      out.weapon=Math.min(prop,out.weapon);
      for(const leg of k.legs) out.feet=Math.max(out.feet,leg.foot.position.distanceTo(leg.sole.target));
      check(Number.isFinite(foot)&&Number.isFinite(prop),"non-finite floor");
    }
    const materials=new Set(), parts=new Set();
    for(const row of surface.parts) {
      check(row.site && row.region && row.site.pivot,"contact without anatomical pivot");
      parts.add(row.site.joint);
      const hit=rig.covering({match:row.offset,part:row},{});
      check(hit.garment && hit.elastic>=0,"unknown material");
      materials.add(hit.material);
    }
    for(const name of ["head","elbow","wrist","leg","shoulder","chest"]) {
      check(parts.has(name),"missing region "+name);
    }
    check(materials.has("plate") && materials.has("leather") && materials.has("cloth"),"single finish");
    step(0);
    const panel=new T.Box3();
    for(const {p,joint} of surface.parts) {
      if(!joint) continue;
      if(![k.head,k.body,...k.legs.map(l=>l.foot)].includes(joint))continue;
      for(let i=0;i<p.length;i+=3) panel.expandByPoint(scratch.fromArray(p,i).applyMatrix4(joint.matrixWorld));
    }
    out.height=panel.max.y;
    const dims=surface.geom.attributes.position;
    const rate=low?37:120;
    const chain=[k.head,k.hip,...k.arms.flatMap(a=>[a.upper,a.lower,a.grip]),
      ...k.legs.flatMap(a=>[a.foot,a.lower]),k.weapon];
    const history=new Map();
    let speed=0,spin=0;
    function motion(dt) {
      for(const joint of chain) {
        const p=joint.getWorldPosition(new T.Vector3());
        const q=joint.getWorldQuaternion(new T.Quaternion());
        const prev=history.get(joint);
        if(prev && dt>1e-5) {
          speed=Math.max(speed,p.distanceTo(prev.p)/dt);
          spin=Math.max(spin,q.angleTo(prev.q)/dt);
        }
        history.set(joint,{p,q});
      }
    }
    let starts=0,sockets=0;
    function phase(name,duration) {
      state.phase=name;
      state.duration=duration;
      state.action=index?"bolt":"thrust";
      const moments=Array.from({length:Math.ceil(duration*rate)+1},(_,i)=>i/Math.ceil(duration*rate));
      if(name==="strike") moments.push(.58);
      let prev=0;
      for(const m of moments.sort((a,b)=>a-b)) {
        state.age=m*duration;
        const dt=(m-prev)*duration;
        step(dt);
        if(name!=="open") motion(dt);
        prev=m;
        if(index && name==="recover" && m>.671 && m<.935) {
          const nock=k.arrow.position.clone().applyQuaternion(k.weapon.quaternion).add(k.weapon.position);
          check(k.arrow.scale.x>.98 && nock.distanceTo(k.arms[0].grip.position)<1e-6,
            "spare quarrel missed the hand");
          sockets++;
        }
        if(name==="wind" && m>.25 || name==="strike" || name==="recover") {
          const clearance=Math.min(...k.legs.map(l=>l.foot.position.y-l.sole.contact));
          check(clearance<.012,"floating guard "+[name,m,clearance]);
          starts++;
        }
        if(name==="strike" && m===.58) {
          out.reach=Math.max(out.reach,target.distanceTo(A.point(actor)));
          out.release=A.point(actor).toArray();
          let gap=Infinity;
          const position=surface.geom.attributes.position;
          for(const part of k.shaft) for(let j=0;j<part.p.length;j+=3) {
            scratch.fromBufferAttribute(position,(part.offset+j)/3);
            gap=Math.min(gap,scratch.distanceTo(target));
          }
          out.peak=Math.max(out.peak,gap);
        }
      }
    }
    for(let i=0;i<rate;i++) {
      state.pace=1; state.speed=2.211;
      e.walk+=2.211/rate;
      e.x+=Math.sin(e.angle)*2.211/rate;
      e.z+=Math.cos(e.angle)*2.211/rate;
      step(1/rate);
    }
    state.pace=state.speed=0;
    for(const side of [1,-1]) {
      state.side=side;
      const timing=FrostRaidArms.about[index?"bolt":"thrust"];
      phase("wind",timing[0]);
      phase("strike",timing[1]);
      phase("recover",timing[2]);
      phase("march",.118);
    }
    check(starts>56 && (!index||sockets>20),"incomplete sampling");
    out.speed=speed; out.spin=spin;
    check(speed<8.7 && spin<37,"arm rolled across a singular axis "+[index,speed,spin]);
    state.phase="wind";state.duration=.6;state.age=.51;
    step(.01);
    const stance=A.point(actor);
    const held=dims.array.slice();
    step(0);
    check(dims.array.every((v,i)=>Object.is(v,held[i])||v===held[i]),"pose changed during hold");
    const saved=k.folds.map(p=>p.p.slice());
    for(const fold of k.folds) fold.p.fill(0);
    surface.repose(null);
    check(k.folds.every((fold,i)=>fold.p.every((v,j)=>v===saved[i][j])),"recorded cloth drift");
    const nod=k.head.quaternion.clone();
    FrostLimbs.collide(e,1.29,2.1,.36,1);
    FrostLimbs.step(e,.058);
    step(.058);
    check(k.head.quaternion.angleTo(nod)>.01,"no transmitted impulse");
    FrostLimbs.step(e,.85);
    e.stun=.4;
    state.spent=false;
    // The AI changes phase immediately but pauses its phase age while
    // stunned. A stopped windup must not fire an imaginary quarrel.
    state.phase="recover";state.age=0;state.duration=.38;
    for(let i=0;i<13;i++) {
      step(.02);
      check(k.pose.drive<.21 && (!index||k.arrow.scale.x>.99),"phantom attack");
    }
    check(k.pose.guard<.01,"stun retained the old windup");
    phase("open",.347);
    out.interrupt=A.point(actor).distanceTo(stance);
    e.stun=0;
    phase("march",.421);
    e.hp=0;
    for(let i=0;i<=rate;i++) {
      e.fall=i/rate;
      step(1.21/rate);
    }
    // Kill both sides on the draw, at full extension, during the
    // reload and in the opening left by a parry. A legal rest pose
    // alone would miss a knee snapping backwards at first contact.
    speed=0;
    for(const [name,age] of [["strike",.198],["strike",.58],["wind",.611],
      ["recover",.457],["recover",.728],["open",.171]]) for(const side of [-1,1]) {
      state.phase=name;
      state.duration=1;
      state.age=age;
      state.side=side;
      state.spent=name==="recover";
      e.hp=4;
      e.fall=0;
      step(.016);
      e.hp=0;
      motion(0);
      for(let i=1;i<=rate;i++) {
        e.fall=i/rate;
        step(1.21/rate);
        motion(1.21/rate);
      }
    }
    out.dropSpeed=speed;
    check(speed<8.6,"teleporting limb during death "+speed);
    out.cost/=out.poses;
    out.final=Art.motion.support(k.shaft);
    out.safe=dims.array.every(Number.isFinite);
    check(out.grip<1e-6 && out.feet<1e-6,"detached extremity");
    check(out.floor>=-1e-5 && out.fall>=-1e-5 && out.weapon>=-1e-5,"below stone "+JSON.stringify(out));
    check(out.reach<1e-6 && out.peak<2e-6,"mismatched rendered tip "+JSON.stringify(out));
    check(out.final>.003&&out.final<.011,"floating weapon");
    check(out.safe && out.interrupt>.24,"invalid interruption");
    check(out.height>1.85&&out.height<2.02,"stature");
    check(out.triangles<33000&&out.vertices<31000,"draw budget");
    records.push(out);
    Art.release(actor);
  }
  return records;
}
desktop("blackguard-poses",async({context,open,check})=>{
  await context.route("**/play.js",r=>r.fulfill({contentType:"text/javascript",body:""}));
  const p=await open();
  const records=await p.evaluate(examine);
  for(const rec of records) console.log(JSON.stringify(rec));
  check();
},{rig:true}).catch(e=>{console.error(e);process.exitCode=1;});
