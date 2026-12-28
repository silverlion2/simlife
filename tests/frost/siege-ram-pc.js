"use strict";
// Defend a legal city. Fight the first two waves with ordinary skills;
// let the first ram swing so we can compare its plate to the hero's hit.
// Select the actor in F3 and reframe the camera only. No HP, position,
// wave, clock or delivery counters are patched for any of these shots.
const desktop=require("./pc-fixture");
const {city,build,beginner}=require("./sally-run");
const G=require("../../js/frost/grainbook");
const fs=require("node:fs"), path=require("node:path");
const fine=process.argv.includes("--fine");
const rookie=process.argv.includes("--rookie");
const width=fine?1536:960;

async function prepare({s,at,fine}) {
  await Art.ready();
  const $=id=>document.getElementById(id);
  $("loading").hidden=$("hud").hidden=$("entryHaven").hidden=true;
  localStorage.setItem("frost.quality",fine?"fine":"fast");
  let live=false, hits=0, hitAt=null, called=false;
  function send(type,p) {
    if(!live)return;
    if(type==="contact"&&p.defender)hits++;
    if(type==="raidClash"&&p.to==="hero"&&(p.kind==="rush"||p.kind==="smash"))hitAt??=g.time;
    v.event(type,p);
  }
  const g=new Frost.World(Frost.load(JSON.stringify(s),s.time),send,()=>.41);
  if(!g.enterRaid(at))throw Error("warehouse under contract");
  const v=new FrostView(g,$("world"),$("effects")), S=FrostStill;
  const dt=1/60;
  function sample(){
    v.draw(dt,true);
    v.raidFx.update(dt);
  }
  function seek(phase,u,pike=false) {
    for(let step=0;step<1800&&!g.result;step++) {
      const r=pike?g.enemies.find(e=>e.kind===0&&e.plunderState.phase===phase):g.raid.ram;
      const p=r?.plunderState;
      if(pike) {
        if(r&&p.age>=p.duration*u&&g.h.reaction?.hit?.incoming)return r;
      } else if(!r) {
        // Return from the landing party to the bridge by a normal
        // ground click while the next force is still off the pier.
        if(!called&&g.wave===2&&g.raid.rest>0){
          g.click({x:0,z:-9.648});
          called=true;
        }
        if(!called) {
          if(g.nearest(g.h,4.6))g.use(1);
          g.use(3);
          g.use(2);
          g.use(0);
          if(g.h.hp<g.attributes.hp*.55&&g.h.pots)g.use(5);
        }
      } else if(phase==="wind"&&p.phase===phase&&p.age>=p.duration*u) return r;
      else if(phase==="strike"&&hitAt!=null&&g.time-hitAt>=u-1e-8)return r;
      // Warm both hit surfaces before contact. The last few frames go
      // through the same event dispatcher and pose path as combat. The
      // software pass skips only the final GPU draws between captures.
      const active=p?.phase==="strike"||hitAt!=null;
      if(active&&!live) {
        v.t=g.time;
        v.cameraStep(1);
        v.draw(0,true);
      }
      live=active;
      g.step(dt);
      if(live)sample();
    }
    throw Error("missed "+[phase,u,g.time,g.wave,g.h.hp]);
  }
  const late=["first","axle","split","wreck"];
  let charging=null;
  function fight(index) {
    // With the beginner save, basic attacks leave time to see both
    // breaches. Remain in the simulation as the last wheel rolls free.
    if(!charging){
      const ram=seek("strike",0);
      charging={ram,body:v.units.get(ram)};
    }
    const {ram,body}=charging;
    live=true;
    for(let i=0;i<1600&&!g.result;i++){
      const [first,second]=body.userData.ram.roof;
      if(!index&&ram.hp>0&&first.tear>.89&&second.tear===0)return ram;
      if(index===1&&ram.hp>0&&second.tear>.94)return ram;
      const fall=ram.hp<=0&&v.fx.find(job=>job.o===body);
      if(fall&&index>=2&&fall.age/fall.life>=(index===2 ? 0.331 : 0.726))return ram;
      if(ram.hp>0){
        if(g.nearest(g.h,4.6))g.use(1);
        g.use(0);
        if(g.h.hp<g.attributes.hp*.55&&g.h.pots)g.use(5);
      }
      g.step(dt);
      sample();
    }
    throw Error("damage stage missed "+[late[index],g.time,ram.hp,g.h.hp]);
  }
  window.ramCapture=(name)=>{
    if(v.frozen) {
      S.stop(v);
      $("hud").hidden=true;
    }
    const wind=name==="prime"||name==="approach";
    const pike=name==="pike";
    const u=pike ? 0.58 : name==="strain" ? 2*dt : name==="recover" ? 6*dt : 0;
    const index=late.indexOf(name);
    const ram=index<0 ? seek(wind?"wind":"strike",wind ? 0.827 : u,pike) : fight(index);
    if(!wind&&!hits)throw Error("no hit recorded");
    v.t=g.time;
    v.cameraStep(1);
    v.draw(0);
    const p=ram.plunderState,body=v.units.get(ram)??charging.body;
    const tip=pike?Art.blackguard.point(body):Art.siegeRam.point(ram);
    if(!pike&&ram.hp>0&&Math.abs(body.userData.ram.log.position.z+FrostRamPendulum.snout-tip.z)>1e-6)
      throw Error("point drifted on the bridge");
    if(name!=="approach") {
      S.start(v);
      const f=v.frozen;
      if(ram.hp>0){
        if(!f.all.includes(ram))throw Error("missing F3 target");
        while(f.all[f.index]!==ram)S.act(v,"subject");
      }
      for(const item of ["hide","lighting"])S.act(v,item);
      const crop={
        pike:[1.488,.267,7.912,1.243,1.166],
        prime:[-1.49,.281,6.578,.77,1.143],
        impact:[-1.361,.296,6.341,1.04,1.177],
        side:[1.219,.144,7.713,.775,1.164],
        mask:[-1.243,.181,4.604,1.527,1.193],
        strain:[-1.242,.184,5.216,1.383,1.136],
        recover:[-1.476,.226,6.438,1.164,1.117],
        first:[-2.438,.762,6.081,.286,1.372],
        axle:[2.734,.392,5.177,-.128,1.249],
        split:[-1.161,.428,6.061,.327,1.217],
        wreck:[-1.741,.589,6.146,.166,.941],
      }[name];
      const [yaw,pitch,radius,z,y]=crop;
      Object.assign(f,{yaw,pitch,radius,x:ram.x,z:ram.z+z,y,dirty:true});
      S.draw(v);
    }
    if(v.gl.getContext().getError())throw Error("GL error "+name);
    for(const unit of [v.hero,body]){
      const attrs=unit.userData.hitSurface.geom.attributes;
      for(const [key,attr] of Object.entries(attrs)){
        if(!attr.array.every(Number.isFinite))
          throw Error([name,unit===v.hero?"hero":"invader","corrupt",key].join(" "));
      }
    }
    return [g.wave,p.phase,p.duration ? p.age/p.duration : 0,ram.z,g.h.z,g.h.hp,g.time,tip.z,hits,ram.hp];
  };
}
async function battle({open,context,check,root}) {
  const town=rookie?beginner():city();
  build(town,G.site(town.s));
  const at=town.s.civic.south.tiles.find(t=>t.k===20).at;
  await context.route("**/play.js",r=>r.fulfill({body:"",contentType:"text/javascript"}));
  const page=await open();
  await page.evaluate(prepare,{s:town.s,at,fine});
  const dir=path.join(root,"artifacts/forge/blades/ram-"+width+(rookie?"-rookie":""));
  fs.mkdirSync(dir,{recursive:true});
  const shots=rookie?["impact","first","axle","split","wreck"]:["approach","prime","impact","side","mask","strain","recover"];
  for(const name of process.env.SHOTS?.split(",")??shots){
    const info=await page.evaluate(name=>window.ramCapture(name),name);
    check();
    await page.screenshot({path:path.join(dir,name+".png")});
    console.log(name,JSON.stringify(info));
  }
}
if(require.main===module)
  desktop("siege-ram-pc",battle,{source:true,width,height:width*9/16,timeout:180000})
    .catch(e=>{console.error(e);process.exitCode=1;});
module.exports=battle;
