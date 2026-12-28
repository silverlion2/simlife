"use strict";
// Examine real launch and impact events through the South Dike camera.
// Supply, line of sight, ordnance consumption and hits come from the same
// live encounter as the PC controls. Only the time of each photo is fixed.
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const { town, build } = require("./sally-run");
const F = require("../../js/frost/model"), B = require("../../js/frost/borough");
const C = require("../../js/frost/civic");
const fine = process.argv.includes("--fine");

function yard() {
  const g = town(), s = g.s, at = B.index(5,4);
  build(g, [...B.avenue(8,2,8,6), ...B.avenue(4,6,11,6),
    B.place(at,19), { op:"rise",at }, { op:"rise",at }]);
  assert(C.trade(g,2,5,C.quote(s.civic,2).buy));
  for (let kind=0;kind<3;kind++) assert(B.engine.commit(g,B.engine.quote(g,kind)));
  for (let i=0;i<5 && s.civic.engine.queue.length;i++) g.advance(s.time+Math.ceil(g.period*5000));
  assert(s.civic.engine.bins.every(count=>count>0));
  assert.deepEqual(F.load(JSON.stringify(s),s.time),s);
  return s;
}
async function inspect({context, open, check, dir}) {
  await context.route("**/js/frost/play.js", route => route.fulfill({ body:"", contentType:"text/javascript" }));
  const p=await open();
  const frames=await p.evaluate(async ({save,fine})=>{
    localStorage.setItem("frost.quality",fine?"fine":"fast");
    await Art.ready();
    const $=id=>document.getElementById(id);
    const g=new Frost.World(save,()=>{},()=>0.41);
    const S=FrostSally, W=FrostCounterweight, D=FrostSallyDesk, V=Art.survey;
    const v=new FrostView(g,$("world"),$("effects"));
    FrostSouth.start(v,{say(){},note(){},resource(){return "";},label(){return "";},goods(){return "";}});
    const d=v.south;
    const shots=[], target={x:-21.73,z:64.81};
    const take=(name,kind,t,framing,focus=false)=>shots.push({name,kind,t,framing,focus});
    const side=[7.75,-0.346,0.415,4.865];
    take("arrival-stone",0,-0.102,[8.719,-1.112,0.404,1.354],true);
    take("shock-stone",0,0.167,[7.813,-0.167,0.538,0.437],true);
    take("prime",1,0,[8.91,0.72,0.41,3.611]);
    take("draw",1,1.628,[6.334,-0.192,0.792,4.136]);
    take("sling",1,W.wind-0.066,side);
    take("release",1,W.wind,side);
    take("flight",1,W.wind+0.183,[8.853,-0.229,0.404,5.497]);
    take("shock-oil",1,0.184,[8.247,-0.364,0.541,0.41],true);
    take("field-oil",1,0.467,[9.114,-0.405,0.739,0.541],true);
    take("burst-net",2,0.237,[8.577,0.162,0.423,0.714],true);
    take("field-net",2,0.707,[10.773,-0.621,0.657,0.398],true);
    let previous=-1, r,site,until;
    const ok=(flag,why)=>{if(!flag)throw Error(why);};
    window.take=(index)=>{
      const {kind,t,framing,focus}=shots[index];
      if (kind!==previous) {
        if (previous!==-1) D.leave(d,-1,false,true);
        previous=kind;
        r=S.create(g,1);
        site=r.guns[0];
        ok(site?.online && r.ammo[kind]>0,"ammunition missing");
        D.enter(d,r,()=>{});
        d.sally.clean=true;
        ok(S.start(g,r),"not deployed");
        ok(S.fire(g,r,site.at,kind,target.x,target.z),"out of range");
        until=site.action.until;
      }
      const seek=focus?W.wind+until+t:t;
      while (r.time+1e-6<seek && r.phase==="live") S.tick(g,r,1/60);
      ok(Math.abs(r.time-seek)<0.018,"encounter ended early");
      const [h,a,pitch,lift]=framing, point=focus?target:site;
      Object.assign(d.pose,{x:point.x,z:point.z,h,a,pitch,lift,frame:null});
      V.position(d);
      v.t=r.time;
      V.paint(d,0,true);
      const root=d.docks.userData.trebuchets.get(site.at);
      const {cup,loads}=root.userData.artillery;
      const loaded=loads.filter(o=>o.visible);
      if (r.time+1e-6<W.wind) ok(loaded.length===1&&loaded[0]===loads[kind],"unloaded");
      else ok(!loaded.length,"second round on the arm");
      if (Math.abs(r.time-W.wind)<1e-6) {
        const center=cup.getWorldPosition(new THREE.Vector3());
        const shell=d.trebuchet.salvo.pool[kind][0];
        ok(center.distanceTo(shell.getWorldPosition(new THREE.Vector3()))<1e-5,"shot detached early");
      }
      if (focus && t>0) {
        ok(r.zones.some(z=>z.kind===kind),"did not land");
        ok(kind===2?site.delayed>0:site.damage>0,"missed all enemies");
      }
      const gl=v.gl;
      ok(!gl.getContext().getError(),"failed to render");
      const {width,height}=gl.domElement;
      return {time:r.time,width,height,img:gl.domElement.toDataURL()};
    };
    return shots.map(s=>s.name);
  },{save:yard(),fine});
  for (const [i,name] of frames.entries()){
    const {width,height,time,img}=await p.evaluate(i=>window.take(i),i);
    check();
    const png=Buffer.from(img.split(",")[1],"base64");
    assert(png.length>width*height/5,"blank render");
    fs.writeFileSync(path.join(dir,name+".png"),png);
    console.log(name,width,height,time.toFixed(3));
  }
  await p.evaluate(()=>{delete window.take;});
}
if (require.main===module) {
  const width=fine?1440:1280;
  require("./pc-fixture")("trebuchet-scenes"+(fine?"-fine":""),inspect,{
    source:true,width,height:width*9/16,
  }).catch(e=>{console.error(e);process.exitCode=1;});
}
module.exports={inspect,yard};
