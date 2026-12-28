"use strict";
// Check the two elbow chains in station space against the four brass
// handholds, the moving pan and the *current* inventory in the real lot.
const desktop=require("./pc-fixture");
const {stock,at}=require("./stewards-pc");
const assert=require("node:assert/strict");
const {town,build}=require("./sally-run");
const F=require("../../js/frost/model"), C=require("../../js/frost/civic");
const B=require("../../js/frost/borough"), O=require("../../js/frost/ordinance");

// Create a shortage through market orders and a stopped workshop.
// The ordinary forecast then directs the serving to the inn or barracks.
function special(ale) {
  const g=town(), s=g.s, c=s.civic;
  build(g,[B.place(B.index(8,2)),B.place(B.index(8,3)),B.place(at,20)]);
  function order(action,value,n=0) {
    assert(B.larder.sign(g,B.larder.quote(g,at,action,value,n)));
  }
  function policy(tap) {
    assert(C.edictApply(g,C.edictQuote(g,{...O.policy(s),tap,menu:0}).ticket));
  }
  if (ale) {
    policy(1);
    g.advance(s.time+Math.ceil(g.period*5000));
    assert.equal(c.edict.brew,2);
    for (let i=0;i<2;i++) order("transfer",2,1);
    policy(2);
  } else order("transfer",0,5);
  order("plan",1);
  order("dest",ale?2:3);
  for (const b of s.buildings) if (b.type===(ale?13:9)) assert(C.staff(g,b.site,0));
  for (const i of ale?[5]:[1,6]) {
    const keep=i===1?5:0;
    while (c.goods[i]>keep) {
      const count=c.goods[i]-keep>=5?-5:-1;
      assert(C.trade(g,i,count,C.quote(c,i).sell));
    }
  }
  assert.deepEqual(F.load(JSON.stringify(s),s.time),s);
  return s;
}

async function inspect([states,at]) {
  await Art.ready();
  const T=THREE, B=FrostBorough, A=Art.stewards, C=FrostCivic;
  const check=(ok,msg)=>{if(!ok)throw Error(msg);};
  const results=[];
  for (const fast of [false,true]) {
    Art.configure(fast);
    Art.detail=fast?"fast":"fine";
    const d={life:Art.procession.newLife(),view:{software:fast,quality:Art.detail},veil:new Set()};
    const booth=()=>d.life.getObjectByName("常平仓发放台");
    let samples=0,grips=0,meet=0,panGap=0,worst=0,hem=0;
    let calls=0,triangles=0,ticks=0,rate=0;
    const measure=root=>{
      let draws=0,faces=0;
      root.traverseVisible(o=>{
        if (!o.isMesh) return;
        draws++;
        faces+=o.geometry.index.count/3;
      });
      calls=Math.max(calls,draws);
      triangles=Math.max(triangles,faces);
    };
    for (const [i,{kind,way,name}] of [
      {kind:1,way:"home",name:"炉面包"}, {kind:6,way:"home",name:"盐渍鱼"},
      {kind:8,way:"tap",name:"麦酒盏"}, {kind:1,way:"watch",name:"炉面包"},
    ].entries()) {
      const s=states[i];
      const saved=JSON.stringify(s);
      const net=d.net=B.network(s.civic.south.tiles);
      const work=d.work=C.outlook(s,Frost.route(s)).result.ledger.south;
      const l=work.by.get(at), runs=l.granary.runs;
      check(runs[0]?.kind===kind && runs[0]?.way===way,"signed shortage missing");
      const snapshot=JSON.stringify(runs);
      d.pose={h:fast?46:9,...Art.parcels.center(net.cells[at])};
      A.step(d,0);
      const root=booth(), clock=root.userData.docket;
      const gate=way==="watch";
      const people=["司仓",gate?"领饷人":"领粮人"].map(n=>root.getObjectByName(n));
      const plate=root.getObjectByName(name), pan=root.getObjectByName("称盘"), needle=root.getObjectByName("铜秤指针");
      check(clock.kind===kind && clock.way===way && !root.userData.line,"wrong docket");
      check(plate && people.every(Boolean),"missing recipients or wrong ration");
      measure(root);
      const arms=people.map(person=>["left-","right-"].map(prefix=>person.getObjectByName(prefix+"bracer")));
      const inverse=new T.Matrix4(), hand=new T.Vector3(), seat=new T.Vector3();
      const coat=people[1].userData.coat, lowest=new T.Vector3(), edge=new T.Vector3();
      let panel=null, index=0;
      if (!gate) for (const part of people[1].userData.hitSurface.parts) {
        if (part.joint!==coat) continue;
        for (let k=0;k<part.p.length;k+=3) {
          if (panel && panel[index+1]<=part.p[k+1]) continue;
          index=k;
          panel=part.p;
        }
      }
      check(gate || panel[index+1]<.51,"missing fitted skirt");
      let prev=-1, os=0,passes=0;
      let top=0,floor=Infinity;
      for (let i=0;i<554;i++) {
        const start=performance.now();
        A.step(d,1/60);
        rate+=performance.now()-start;
        samples++;
        d.life.updateMatrixWorld(true);
        const t=clock.seconds;
        if (prev===t) continue;
        prev=t;
        ticks++;
        inverse.copy(root.matrixWorld).invert();
        if (panel) {
          edge.fromArray(panel,index).applyMatrix4(coat.matrixWorld);
          if (lowest.lengthSq()===0) lowest.copy(edge);
          hem=Math.max(hem,Math.abs(lowest.y-edge.y));
        }
        check(plate.position.toArray().every(Number.isFinite),"missing portion");
        if (t>2.434 && t<3.49) {
          panGap=Math.max(panGap,Math.abs(plate.position.y-pan.position.y));
          os++;
        }
        top=Math.max(top,needle.rotation.z);
        floor=Math.min(floor,needle.rotation.z);
        let shared=0;
        for (const [receive,pair] of arms.entries()) {
          const holding=receive?t>4.897&&t<6.773:(t>.859&&t<2.571||t>3.447&&t<5.059);
          if (!holding) continue;
          for (const [j,cuff] of pair.entries()) {
            const sign=j?1:-1;
            hand.set(0,-.326,.012).applyMatrix4(cuff.matrixWorld).applyMatrix4(inverse);
            seat.set((receive?-sign:sign)*.157,.055,receive ? .065 : -.065).add(plate.position);
            worst=Math.max(worst,hand.distanceTo(seat));
            grips++;
            shared++;
          }
        }
        if (shared===4) passes++;
      }
      meet+=passes;
      check(passes>0 && os>=6 && top-floor>1.39,"missing transfer or balance reading");
      check(hem<.017,"lean lifted the hem "+hem);
      check(worst<1e-6 && panGap<1e-6,"detached carrier "+[i,fast,worst,panGap]);
      check(people.every(p=>p.userData.hitSurface.geom.attributes.position.array.every(Number.isFinite)),"broken joint");
      A.step(d,0);
      check(clock.seconds===prev && booth()===root,"paused service drift");
      d.veil.add(at);
      A.step(d,.13);
      check(!root.visible,"hidden lot retained floating utensils");
      d.veil.clear();
      A.step(d,0);
      check(root.visible && clock.seconds===prev,"hidden worker advanced");
      check(saved===JSON.stringify(s) && snapshot===JSON.stringify(runs),"animation consumed stock");
      l.open=false;
      A.step(d,0);
      const idle=booth();
      check(!root.parent && idle.getObjectByName("称盘") && !idle.getObjectByName("司仓"),"idle or stale hands");
      l.open=true;
      l.granary.runs=[{...runs[0],way:"load"}];
      A.step(d,0);
      check(booth()===idle,"delivery issued as a ration");
    }
    const closed=states[4];
    d.net=B.network(closed.civic.south.tiles);
    d.work=C.outlook(closed,Frost.route(closed)).result.ledger.south;
    A.step(d,0);
    check(!booth().getObjectByName("领粮人"),"sealed store issued food");
    // Walk between neighbouring windows. The dense character rig
    // follows the camera, without resetting either ration clock.
    const paid=states[0];
    const src=C.outlook(paid,Frost.route(paid)).result.ledger.south.by.get(at);
    const tile=B.network(paid.civic.south.tiles).cells[at];
    const sites=[at,B.index(7,3)];
    const stages=sites.map(spot=>({at:spot,open:true,team:2,
      granary:{runs:src.granary.runs.map(q=>({...q,at:spot}))}}));
    d.net={cells:[]};
    d.work={stages,by:new Map(stages.map(l=>[l.at,l]))};
    const [a,b]=sites.map((spot,i)=>{
      const lot=d.net.cells[spot]={...tile,at:spot,r:i*2};
      return Art.parcels.center(lot);
    });
    const pair=()=>sites.map(spot=>d.life.children.find(o=>o.userData.docket?.at===spot));
    const detail=o=>o.getObjectByName("司仓").userData.hitSurface.geom.attributes.position.count;
    d.pose={...a,h:9};
    A.step(d,.63);
    const [first,other]=pair();
    check(detail(first)>detail(other) && other.rotation.y===Math.PI,"rotated neighbour LOD");
    d.pose.x=(a.x+b.x)*.5;
    A.step(d,0);
    check(pair()[0]===first,"rebuilt between adjoining windows");
    d.pose={...b,h:9};
    A.step(d,0);
    const [wide,near]=pair();
    check(detail(wide)<detail(near) && !first.parent && !other.parent,"stale dense window");
    check(wide.userData.docket.seconds===first.userData.docket.seconds &&
      near.userData.docket.seconds===other.userData.docket.seconds,"reset at LOD boundary");
    d.work={stages:[],by:new Map()};
    A.step(d,.1);
    check(!booth(),"evacuated booth survived demolition");
    d.work={stages,by:new Map(stages.map(l=>[l.at,l]))};
    A.step(d,0);
    d.sally={r:{}};
    A.step(d,0);
    check(!booth(),"street work continued in a siege");
    A.drop(d);
    check(calls<=6 && triangles<(fast?32000:165000),"unexpected geometry load "+[calls,triangles]);
    results.push({fast,grips,meet,panGap,worst,hem,calls,triangles,samples,ticks,cost:rate/samples});
  }
  return results;
}

desktop("stewards-rigs",async({open,context,check})=>{
  await context.route("**/play.js",r=>r.fulfill({contentType:"text/javascript",body:""}));
  const page=await open();
  const data=await page.evaluate(inspect,[[stock(),stock(1),special(true),special(false),stock(0,true)],at]);
  for (const report of data) console.log("Public balance", JSON.stringify(report));
  check();
},{rig:true}).catch(err=>{
  console.error(err);
  process.exitCode=1;
});
