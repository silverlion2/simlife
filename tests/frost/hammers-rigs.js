"use strict";
const desktop = require("./pc-fixture");
const { shift, at } = require("./hammers-pc");

async function inspect([states,at]) {
  await Art.ready();
  const T = THREE, A = Art.hammers;
  const check = (ok,m) => { if (!ok) throw Error(m); };
  const results=[];
  for (const fast of [false,true]) {
    Art.configure(fast);
    Art.detail=fast?"fast":"fine";
    const v={software:fast,quality:Art.detail,feedback:true,mood:1};
    const d={life:Art.procession.newLife(),view:v,veil:new Set()};
    const view=()=>d.life.getObjectByName("军械坊锻台");
    let count=0,samples=0,calls=0,verts=0,high=0,cost=0,armSpan=0,errors=0,lift=0;
    const hand=o=>o.getWorldPosition(new T.Vector3());
    const measure=()=>{ let n=0,v=0; view().traverseVisible(o=>{
      if (!o.isMesh) return;
      n++;
      v+=o.geometry.attributes.position.count;
    }); calls=Math.max(calls,n); verts=Math.max(verts,v); };
    for (const [kind,s] of states.entries()) {
      const snapshot=JSON.stringify(s);
      d.work=FrostCivic.outlook(s,Frost.route(s)).result.ledger.south;
      const l=d.work.by.get(at);
      const receipt=JSON.stringify(l.workshop);
      d.pose={h:fast?51:8,...Art.parcels.center(l.t)};
      A.step(d,0);
      const root=view();
      check(root?.visible && !root.userData.line, "missing foundry or obscured citizens");
      if (kind===3) {
        check(!root.getObjectByName("落锤") && !root.getObjectByName("风炉"),"unpaid activity");
        const lid=root.getObjectByName("压杆"), angle=lid.rotation.x;
        A.step(d,.438);
        check(angle===lid.rotation.x && root===view(),"idle hinge moved");
        check(!root.getObjectByName("锻工") && root.getObjectByName("收锤"),"missing idle tooling");
        continue;
      }
      check(l.workshop.kind===kind && l.open,"unexpected task");
      const fx=root.getObjectByName("飞鳞"), fire=root.getObjectByName("风炉");
      const head=root.getObjectByName("落锤"), lever=root.getObjectByName("压杆");
      const workers=["锻工","鼓风工"].map(name=>root.getObjectByName(name));
      const contact=new T.Vector3(.22,.936+[.055,.084,.064][kind],2.47);
      const actors=workers.map(w=>["上袖","臂鞲","握柄"].map(n=>w.children.filter(o=>o.name===n)));
      measure();
      let blows=0,low=99,tall=0,last=-1,quick=0;
      for (let frame=0;frame<300;frame++) {
        const start=performance.now();
        A.step(d,1/60);
        cost+=performance.now()-start;
        samples++;
        d.life.updateMatrixWorld(true);
        const time=fx.material.uniforms.time.value;
        if (time===last) continue;
        const matrix=fire.instanceMatrix.array;
        for (let j=0;j<fire.count;j++) {
          const radius=fire.material.uniforms.scaleFire.value*matrix[j*16];
          const y=matrix[j*16+13]-.781*radius;
          check(Math.abs(y-Art.parcels.worldY-1.015)<1e-6,"flame detached from the coals");
        }
        last=time;
        const tip=root.worldToLocal(head.localToWorld(new T.Vector3(0,.336,.124)));
        high=Math.max(high,tip.y);
        if (fx.material.uniforms.since.value<.042) {
          errors=Math.max(errors,tip.distanceTo(contact));
          blows++;
        }
        low=Math.min(low,tip.y); tall=Math.max(tall,tip.y);
        for (const [i,[upper,lower,palm]] of actors.entries()) {
          for (const j of [0,1]) {
            const a=hand(upper[j]).distanceTo(hand(lower[j]));
            const b=hand(lower[j]).distanceTo(hand(palm[j]));
            armSpan=Math.max(armSpan,Math.abs(a-.328),Math.abs(b-.312));
            if (i===1) {
              const handle=lever.localToWorld(new T.Vector3(.396,.117,.852+(j ? .157 : -.157)));
              quick=Math.max(quick,handle.distanceTo(hand(palm[j])));
            }
          }
        }
        check(time>0 && Number.isFinite(tip.y),"invalid active mesh");
      }
      count+=blows;
      lift=Math.max(lift,quick);
      check(blows>=2 && low>=contact.y-1e-6 && tall-low>.91,"missed hot piece "+[fast,kind,blows,low,contact.y,tall]);
      check(root.userData.hitSurface.geom.attributes.position.array.every(Number.isFinite),"invalid work pose");
      A.step(d,0);
      check(last===fx.material.uniforms.time.value,"camera pause advanced forge");
      d.veil.add(at);
      A.step(d,.5);
      check(!root.visible,"moving a site left workers behind");
      d.veil.clear();
      A.step(d,0);
      check(view()===root && root.visible && fx.material.uniforms.time.value===last,"stale work pose");
      const paint=root.userData.hitSurface.geom.attributes.color;
      const day=paint.array.slice();
      v.mood=2;
      A.step(d,0);
      if (!fast) check(paint.array.some((c,i)=>c>day[i]+.006),"missing local night bounce");
      v.feedback=fast?0:false;
      A.step(d,.121);
      check(fx.material.uniforms.since.value===1,"hot scale visible with reduced effects");
      v.feedback=true;
      v.mood=1;
      check(snapshot===JSON.stringify(s) && receipt===JSON.stringify(l.workshop),"duplicate production");
      l.open=false;
      A.step(d,0);
      check(!view().getObjectByName("落锤") && !root.parent,"unmanned or discarded work order");
    }
    check(calls<=6 && verts<(fast?10400:24500),"performance budget");
    check(errors<1e-6 && armSpan<1e-6 && lift<1e-6,"detached hand, hammer or handle");
    // Revision changes can replace the ledger without changing a job.
    // Turning a lot should replace exactly one old rig. Its world-space
    // fire still needs to sit on the local coal bed at every orientation.
    const source=FrostCivic.outlook(states[0],Frost.route(states[0])).result.ledger.south.by.get(at);
    let dropped=0;
    const old=view();
    for (let angle=0;angle<4;angle++) {
      const job={...source,t:{...source.t,r:angle}};
      d.work={stages:[job]};
      d.life.position.y=.147;
      A.step(d,.018);
      const station=view(), fire=station.getObjectByName("风炉");
      station.userData.hitSurface.geom.addEventListener("dispose",()=>dropped++);
      const off=fire.instanceMatrix.array, world=station.localToWorld(new T.Vector3(-1.64,1.015,1.28));
      check(Math.abs(off[28]-world.x)<2e-5 && Math.abs(off[30]-world.z)<2e-5,"rotation displaced flame");
      check(Math.abs(world.y-Art.parcels.worldY-1.015)<1e-6,"misplaced hearth");
      d.work={stages:[{...job}]};
      A.step(d,0);
      check(view()===station,"ledger refresh duplicated workers");
    }
    check(!old.parent && dropped===3,"revision leaked a workshop");
    d.sally={r:{}};
    A.step(d,0);
    check(!view() && dropped===4,"workbench persisted in battle");
    A.drop(d);
    results.push({fast,samples,count,calls,verts,high,errors,armSpan,lift,ms:cost/samples});
  }
  return results;
}
desktop("hammers-rigs",async({context,open,check})=>{
  await context.route("**/play.js",r=>r.fulfill({contentType:"text/javascript",body:""}));
  const p=await open();
  const results=await p.evaluate(inspect,[[0,1,2,-1].map(shift),at]);
  for (const r of results) console.log("Foundry duty",JSON.stringify(r));
  check();
},{rig:true}).catch(e=>{console.error(e);process.exitCode=1;});
