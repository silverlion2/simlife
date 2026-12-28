"use strict";
const assert=require("node:assert/strict");
const { town,build }=require("./sally-run");
const B=require("../../js/frost/borough"), F=require("../../js/frost/model");
const at=B.index(9,3);

function yard(mode=0,turn=0,dual=false) {
  const g=town(), ix=B.index;
  if(mode===5) build(g,[B.place(ix(8,2)),B.place(ix(8,3)),B.place(ix(7,3),1),B.place(at,20)]);
  else build(g,[2,3,4,5].map(y=>B.place(ix(8,y))).concat(
    [9,10,11,12,13].map(x=>B.place(ix(x,5))),
    [B.place(ix(13,4),1),B.place(ix(12,4),2),B.place(at,20,turn)]));
  if (dual) {
    const adjacent=ix(6,3);
    build(g,[B.place(adjacent,20)]);
    assert(B.larder.sign(g,B.larder.quote(g,adjacent,"plan",2)));
  }
  const issue=(op,value,n=0)=>assert(B.larder.sign(g,B.larder.quote(g,at,op,value,n)));
  if(mode<2||mode===5) {
    issue("transfer",mode===5?0:mode,5);
    issue("plan",1);
    issue("dest",1);
  } else if(mode===2) issue("plan",2);
  else if(mode===6) {
    // Brew against a paid shift. Reserve both jars, then sell the
    // remaining empty vessels so the tavern calls on this store.
    const {sign}=require("./breadline-run");
    const C=require("../../js/frost/civic");
    sign(g,{tap:1});
    C.advance(g.s,F.route(g.s),C.pace);
    issue("transfer",2,1);
    issue("transfer",2,1);
    issue("plan",1);
    issue("dest",2);
    const c=g.s.civic;
    while(c.goods[5])assert(C.trade(g,5,c.goods[5]>=5?-5:-1,C.quote(c,5).sell));
    sign(g,{tap:2});
  }
  assert.deepEqual(F.load(JSON.stringify(g.s),g.s.time),g.s);
  return g.s;
}

async function inspect({open,context,check}){
  await context.route("**/js/frost/play.js",route=>route.fulfill({body:"",contentType:"text/javascript"}));
  const page=await open();
  const result=await page.evaluate(async ({states,fish,at})=>{
    await Art.ready();
    const T=THREE,B=FrostBorough,G=Art.graintrain;
    const need=(ok,msg)=>{if(!ok)throw Error(msg);};
    const data=[];
    // Verify that the pale crumb is a recess with a browned rim on both
    // sides. It must stay inside the same basket as the lower detail rig.
    const loaf=new Art.Form();
    Art.storehouse.goods(loaf,1,0,0,0,1,true);
    const p=new T.Vector3(),a=new T.Vector3(),b=new T.Vector3();
    const crowns=[],colours=new Set();
    for (const bucket of loaf.parts.values()) {
      const {p:xyz,c:rgb,n,idx}=bucket;
      for(let i=0;i<xyz.length;i+=3) {
        const x=xyz[i],y=xyz[i+1],z=xyz[i+2];
        need(Math.abs(x)<.342&&Math.abs(z)<.244&&y<.405,"pannier bounds");
        if (y<.241) continue;
        need(Number.isFinite(n[i]+n[i+1]+n[i+2]),"invalid pastry normal");
        colours.add(rgb[i]);
        if(Math.abs(x)<.0001&&y>.338&&Math.abs(z)<.022)crowns.push(y);
      }
      for(let i=0;i<idx.length;i+=3) {
        p.fromArray(xyz,idx[i]*3);
        if(p.y<.22)continue;
        a.fromArray(xyz,idx[i+1]*3).sub(p);
        b.fromArray(xyz,idx[i+2]*3).sub(p);
        need(a.cross(b).lengthSq()>1e-15,"collapsed crust");
      }
    }
    need(crowns.length===3&&colours.size>110,"flat pastry or missing scores");
    need(crowns[1]+.012<Math.min(crowns[0],crowns[2]),"missing recess in the crown");
    const rider=life=>life.children.find(p=>p.userData.supply);
    const near=(x,y,epsilon=1e-6)=>Math.abs(x-y)<epsilon;
    for(const low of [true,false]) {
      Art.configure(low);
      Art.detail=low?"fast":"fine";
      const v={quality:Art.detail,software:low,feedback:true,mood:1};
      let maxSlip=0,peak=0,radial=0,rise=0,lowY=0,poses=0,frames=0,cost=0,rendered=0;
      for(const [k,s] of states.entries()){
        const save=JSON.stringify(s);
        const net=B.network(s.civic.south.tiles), work=FrostCivic.outlook(s,Frost.route(s)).result.ledger.south;
        const life=Art.procession.newLife(), eye=B.point(at), pose={...eye,h:low?62:10};
        const d={view:v,life,work,net,pose}, docks={userData:{mills:new Map()}};
        const camera=new T.OrthographicCamera(-17,17,10,-10,.1,370);
        const update=()=>life.userData.update(net,work,at,null,low?7:16);
        update();
        const car=rider(life);
        if(k===3) {
          need(!car,"sealed store sent freight");
          Art.release(life);continue;
        }
        const m=car?.userData.haul;
        need(m,"missing cart "+k);
        const q=car.userData.supply;
        need(q.kind===[1,6,1,0,1,1,8][k] &&
          q.way===["home","home","load","","load","home","tap"][k],"wrong shipment");
        const start={},finish={};
        m.probe(0,start);m.probe(m.cycle,finish);
        need(near(start.x,finish.x)&&near(start.z,finish.z),"route does not close");
        const route=new Set(q.path);
        for(let i=0;i<632;i++) {
          const a={};
          m.probe(i*m.cycle/632,a);
          for(const [x,z] of [[.46,-.371],[-.46,-.371],[.46,.353],[-.46,.353],[.08,1.572],[-.08,1.572]]) {
            const px=a.x+x*a.cos+z*a.sin,pz=a.z-x*a.sin+z*a.cos;
            need(route.has(B.coordinate(px,pz))||(q.to===B.gate&&pz<B.shore),"cut a corner "+[k,px,pz]);
          }
        }
        const mate=life.children.find(p=>p.userData.supply&&p!==car);
        need(!!mate===(k===4),"wrong vehicle count");
        let nearest=1e3,otherDistance=0;
        const porter=life.children.find(p=>p.userData.line?.k===2)?.userData;
        let courierStart=null;
        const cycle=car.userData.road.length;
        let loaded=0,empty=0,bends=0,metres=0,tick=-1,hooves=[],poseCount=0;
        const fps=24;
        let stuck=0,maxStop=0,prior=0;
        for(let frame=0;frame<m.cycle*(mate?2.24:1.64)*fps;frame++){
          const time=frame/fps;
          life.userData.advance(1/fps,time,camera,docks);
          const team=car.userData;
          if(team.transit.queued) continue;
          if(mate&&!mate.userData.transit.queued) {
            const b=mate.userData.haul;
            if(otherDistance===0) otherDistance=b.distance;
            const gap=Math.hypot(b.x-m.x,b.z-m.z);
            nearest=Math.min(nearest,gap);
            need(gap>.745,"overlapping carriage axles");
          }
          if(porter&&!porter.transit.queued) {
            courierStart??=porter.transit.clock;
            need(!G.touch(team.transit.path[0],porter.transit.path[0]),"collision with a porter");
          }
          if(frame===47) {
            update();
            need(rider(life)===car,"camera rebuilt the convoy");
          }
          const dx=m.distance-prior;
          if(frame>0) {
            need(dx>=-1e-7&&dx<.241,"tyre jumped "+dx);
            metres+=dx;
          }
          if(dx<1e-7 && frame) maxStop=Math.max(maxStop,++stuck/fps);
          else stuck=0;
          prior=m.distance;
          if(!low) Object.assign(pose,{x:m.x,z:m.z});
          const before=performance.now();
          G.step(d,1/fps);
          cost+=performance.now()-before;
          frames++;
          const a=team.team;
          need(a&&a.draw.parent===car,"invisible harness");
          const target=B.coordinate(m.x,m.z);
          need(route.has(target)||(k>=2 && m.z<B.shore),"left route "+target+" "+q.path);
          if(a.tick===tick)continue;
          tick=a.tick;
          if(m.load>.99&&a.cargo.visible)loaded++;
          if(m.load<.01&&!a.cargo.visible)empty++;
          if(Math.abs(m.bend)>.1)bends++;
          poseCount++;
          poses++;
          life.updateMatrixWorld(true);
          for(let i=0;i<2;i++) {
            const turn=a.wheels[i].rotation.x;
            need(near(turn*.282,m.distance-(i?1:-1)*.394*m.heading),"slipping wheel");
          }
          const feet=a.draw.children.filter(x=>x.name==="驴蹄");
          need(feet.length===4,"missing hoof");
          for(const [i,hoof] of feet.entries()) {
            if(hoof.userData.planted){
              const p=hoof.getWorldPosition(new T.Vector3());
              need(near(p.y,Art.parcels.worldY+.03),"floating hoof");
              if(hooves[i]) maxSlip=Math.max(maxSlip,hooves[i].distanceTo(p));
              hooves[i]=p;
            } else hooves[i]=null;
          }
          if(poseCount%53===1) {
            let calls=0,triangles=0;
            car.traverseVisible(o=>{if(o.isMesh){calls++;triangles+=o.geometry.index.count/3;}});
            peak=Math.max(peak,triangles);
            rendered=Math.max(rendered,calls);
            const vertices=a.draw.userData.hitSurface.geom.attributes.position;
            for(let i=0;i<vertices.count;i++){
              const x=vertices.getX(i),y=vertices.getY(i),z=vertices.getZ(i);
              need(Number.isFinite(x+y+z),"invalid body vertex");
              radial=Math.max(radial,Math.hypot(x,z));
              rise=Math.max(rise,y);
              lowY=Math.min(lowY,y);
            }
          }
        }
        need(loaded&&empty&&bends,"stationary delivery "+[k,loaded,empty,bends,metres,maxStop]);
        need(metres>car.userData.road.length,"gridlock "+[k,metres,car.userData.road.length,maxStop]);
        if (mate) {
          need(mate.userData.haul.distance-otherDistance>cycle,"blocked the second route");
          need(nearest<1.4,"convoys did not pass");
        }
        if(k===0||k===1){
          need(courierStart!=null&&porter.transit.clock-courierStart>porter.haul.cycle,
            "the household's water carrier was blocked");
        }
        need(JSON.stringify(s)===save,"illustration altered settlement");
        if(k===0) {
          const bill=FrostCivic.outlook(fish,Frost.route(fish)).result.ledger.south;
          const {transit,team}=car.userData;
          const {clock}=transit;
          life.userData.update(B.network(fish.civic.south.tiles),bill,at,null,low?7:16);
          d.work=bill;
          G.step(d,0);
          need(rider(life)===car&&car.userData.transit===transit&&clock===transit.clock,
            "a new manifest restarted the journey");
          need(!team.draw.parent&&car.userData.team.kind===6,"stale bread remained on the fish cart");
        }
        d.sally={};
        G.step(d,0);
        need(!car.children.length,"moving rig survived a siege");
        d.sally=null;
        G.step(d,0);
        need(car.children.length===1,"missing rig on return to town");
        G.drop(d);
        Art.release(life);
      }
      data.push({low,maxSlip,peak,rendered,poses,frames,cost:cost/frames,radial,rise,lowY});
    }
    return data;
  },{states:[yard(),yard(1,1),yard(2),yard(3),yard(2,0,true),yard(5),yard(6)],fish:yard(1),at});
  for(const r of result){
    assert(r.peak<17600&&r.rendered<=6);
    assert(r.maxSlip<1e-6&&r.lowY>-.001&&r.rise<1.36&&r.radial<1.61);
  }
  console.log(result);
  check();
}
if(require.main===module)
  require("./pc-fixture")("graintrain-rigs",inspect,{rig:true}).catch(e=>{console.error(e);process.exitCode=1;});
module.exports={yard,inspect,at};
