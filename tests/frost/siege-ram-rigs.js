"use strict";
const run = require("./hallmark-rigs");

async function inspect() {
  await Art.ready();
  const T = THREE, A = Art.siegeRam, P = FrostRamPendulum;
  const need = (test, label) => { if(!test) throw Error(label); };
  const near = (a,b,t=1e-5) => need(Math.abs(a-b)<=t,a+" != "+b);
  const stats = [];
  for (const fast of [true,false]) for (const level of [0,1,2]) {
    Art.configure(fast);
    Art.detail = fast ? "fast" : "fine";
    const actor = Art.contours.actor(()=>A.create(level,!fast));
    const rig = actor.userData;
    const { log, wheels, pendulums, knees } = rig.ram;
    const { geom, parts, draw } = rig.hitSurface;
    const p = geom.attributes.position;
    const v = new T.Vector3(), w = new T.Vector3(), local = new T.Matrix4();
    const capstans = actor.children.filter(node=>node.name==="绞盘").map(node=>({
      rope:node.getObjectByName("牵索"), spool:node.getObjectByName("绞轴"),
      gear:node.getObjectByName("棘轮"), rest:null,
    }));
    need(capstans.length===2,"both winding drums must be present");
    const sockets = new Set();
    let index = -1, closest = Infinity;
    for (const part of parts) {
      const { offset, joint } = part;
      if(joint===log) for(let i=0;i<part.p.length;i+=3) {
        const d = Math.hypot(part.p[i],part.p[i+1],part.p[i+2]-P.snout);
        if(d<closest){closest=d;index=(offset+i)/3;}
      }
      const face = rig.covering({ joint, match:offset },{});
      near(face.elastic,FrostPhysics.surfaces[face.material][0]);
      sockets.add(face.material);
    }
    for (const expected of ["wood","leather","plate","bronze"])
      need(sockets.has(expected), "missing "+expected+" contact");
    need(closest<1e-6,"no centre vertex on the die: "+closest);
    const out = {level,fast,frames:0,impactError:0,bracketError:0,maxX:0,maxY:0,minZ:0,
      low:0,wreck:0,wide:0,radius:0,vertices:p.count,triangles:draw.geometry.index.count/3,joints:parts.length};
    function pose(e) {
      rig.pose(e,0.413);
      out.frames++;
      if (!e.fall) {
        const target = A.point(e);
        v.fromBufferAttribute(p,index);
        out.impactError = Math.max(out.impactError,Math.hypot(v.x-target.x,v.y-target.y,v.z-target.z));
        local.copy(actor.matrixWorld).invert();
        for(const {node,z} of pendulums) {
          v.set(0,-P.span,0).applyMatrix4(node.matrixWorld).applyMatrix4(local);
          out.bracketError = Math.max(out.bracketError,Math.hypot(v.y-target.y,v.z-z-P.stroke(e)));
        }
        for(const {wheel,d} of wheels) {
          near(wheel.rotation.x*.388,e.walk-d*.776*e.angle);
          near(wheel.position.y,.388);
        }
      }
      for (const drive of capstans) {
        const {rope,spool,gear}=drive;
        const radial=v.subVectors(rope.position,spool.position);
        const tangent=w.set(0,1,0).applyQuaternion(rope.quaternion);
        near(radial.length(),.103);
        near(radial.dot(tangent),0);
        const paid=Math.atan2(radial.z,radial.y)+rope.scale.y/.103;
        drive.rest??=paid-spool.rotation.x;
        near(paid-spool.rotation.x,drive.rest);
        if(!e.fall) near(spool.rotation.x*.103,gear.rotation.x*.233);
        const end=v.set(0,1,0).applyMatrix4(rope.matrixWorld);
        const eye=w.set(rope.position.x,0,-.431).applyMatrix4(log.matrixWorld);
        near(end.distanceTo(eye),0);
      }
      for (const {low,high} of knees) {
        v.set(0,(P.fulcrum-.571)*.5,0).applyMatrix4(low.matrixWorld);
        w.setFromMatrixPosition(high.matrixWorld);
        near(v.distanceTo(w),0);
      }
      if(out.frames%5!==1 && !e.fall) return;
      for (let i=0;i<p.count;i++) {
        const x=Math.abs(p.getX(i)),y=p.getY(i),z=p.getZ(i);
        if(!Number.isFinite(x+y+z))throw Error("nonfinite vertex "+i);
        if (y<out.low) out.bottom=parts.find(part=>part.offset<=i*3&&part.offset+part.p.length>i*3)?.joint.name;
        out.low=Math.min(out.low,y);
        if(e.fall) {
          out.wreck=Math.max(out.wreck,x);
          continue;
        }
        if (z<out.minZ) out.back=parts.find(part=>part.offset<=i*3&&part.offset+part.p.length>i*3)?.joint.name;
        out.minZ=Math.min(z,out.minZ);
        out.maxY=Math.max(out.maxY,y);
        if (x>out.maxX) out.side=parts.find(part=>part.offset<=i*3&&part.offset+part.p.length>i*3)?.joint.name;
        out.maxX=Math.max(out.maxX,x);
        out.wide=Math.max(out.wide,z);
        if(e.plunderState.phase==="march")
          out.radius=Math.max(out.radius,Math.hypot(x,z));
      }
    }
    const phase = {march:1,wind:.86,strike:.42,recover:.72,open:1};
    let time=0;
    for(const action of ["smash","rush"]) for(const [key,duration] of Object.entries(phase)) {
      const frames=key==="strike"?50:23;
      for(let j=0;j<=frames;j++) {
        const age=j/frames*duration;
        const walk=(time+age)*.629, angle=Math.atan2(Math.sin(walk),Math.cos(walk));
        const state={action,phase:key,age,duration,clock:time+age,pace:key==="march"?1:0,turn:.711};
        const e={walk,x:4.731,z:-2.153,angle,plunderState:state,fall:0};
        if(key==="open") e.flash=.197;
        pose(e);
      }
      time+=duration;
    }
    // Break the two bays in different phases. A snare may release the
    // rear pawls at any time without repairing a damaged roof panel.
    const [left,right]=rig.ram.roof;
    const lock=actor.getObjectByName("后轴护架");
    const shutters=lock.children.filter(n=>n.name==="销闩");
    const tell=lock.getObjectByName("绞索锁芯");
    function checkPanels(i) {
      const hz=60, step=i/hz;
      const flash=i>=63&&i<94;
      const phase=flash?"open":i<48?"march":"recover";
      const p={action:"smash",phase,pace:.63,turn:.813,
        clock:time+step,duration:flash?31/hz:1.3,age:flash?(i-63)/hz:.05,snag:flash};
      const hp=i<12?100:i<84?64:24;
      pose({walk:step*.5,x:.318,z:-1.619,angle:.761,hp,max:100,plunderState:p});
      if(i===8) {
        near(left.tear,0);
        near(right.tear,0);
        for(const latch of shutters)near(Math.abs(latch.position.x),.006);
      }
      if(i===18) need(left.tear>0&&left.tear<.7,"abrupt release of rear plate");
      if(i===30||i===53) {
        need(left.tear>.86&&shutters[0].position.x<-.18,"left linkage");
        near(right.tear,0);
        near(shutters[1].position.x,.006);
      }
      if(i===69) need(tell.scale.x>.995&&shutters[1].position.x>.18,"snare hidden");
      if(i>=112) need(right.tear>.98&&shutters[1].position.x>.188&&left.tear>.99&&
        tell.scale.x<.01,"rear axle hidden or latch still live");
    }
    for(let frame=0;frame<121;frame++)checkPanels(frame);
    const before=p.array.slice();
    rig.hitSurface.repose();
    for(let i=0;i<before.length;i++)near(before[i],p.array[i]);
    const end={x:4.731,z:-2.153,walk:0,angle:.761,hp:-12,max:100,
      plunderState:{phase:"down",age:0,duration:1.68,clock:time+2}};
    const spoke=wheels[0].wheel.rotation.x;
    rig.pose(end,time+2);
    near(wheels[0].wheel.rotation.x,spoke);
    for(let i=1;i<=86;i++) pose({...end,fall:i/86});
    const ended=geom.attributes.position;
    need(ended===p,"reallocated the facing geometry");
    const last=rig.ram.wheels.find(a=>a.d<0&&a.z>0);
    near(last.wheel.rotation.z,Math.PI/2);
    // Exercise replay at the actual live transform, including the
    // capped axle and both broken stays. The skin keeps one draw.
    near(draw.geometry.index.array.BYTES_PER_ELEMENT,2);
    let meshes=0;
    actor.traverseVisible(o=>{if(o.isMesh)meshes++});
    need(meshes<=(fast?3:1),"separate draws for damaged parts");
    let disposed=0;
    geom.addEventListener("dispose",()=>disposed++);
    Art.release(actor);
    need(disposed===1,"leaked or released the skin twice");
    need(out.impactError<1e-6&&out.bracketError<1e-6,"stirrup separation "+JSON.stringify(out));
    need(out.minZ>=-1.51&&out.wide<=2.19&&out.maxX<.927&&out.maxY<2.681&&
      out.radius<1.8&&out.low>-.00008&&out.wreck<1.8,"oversize "+JSON.stringify(out));
    need(draw.castShadow&&out.triangles<39000&&out.vertices<65535,
      "shadow or geometry budget regressed");
    stats.push(out);
  }
  return stats;
}
if(require.main===module)run(inspect,"Checked ram apertures, contact, wheels and collapse").catch(e=>{
  console.error(e);process.exitCode=1;
});
module.exports=inspect;
