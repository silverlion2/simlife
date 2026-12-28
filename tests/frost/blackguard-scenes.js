"use strict";
// Sample the first two waves by playing a real granary contract. The
// inspection portraits use the same F3, subject, solo and lamp controls.
const desktop=require("./pc-fixture");
const {city,build}=require("./sally-run");
const G=require("../../js/frost/grainbook");
const fine=process.argv.includes("--fine");
const width=fine?1536:960;
async function prepare({s,at,fine}) {
  await Art.ready();
  const $=name=>document.getElementById(name);
  $("loading").hidden=$("hud").hidden=$("entryHaven").hidden=true;
  localStorage.setItem("frost.quality",fine?"fine":"fast");
  const g=new Frost.World(Frost.load(JSON.stringify(s),s.time),()=>{},()=>.41);
  if(!g.enterRaid(at)) throw Error("missing raid");
  const v=new FrostView(g,$("world"),$("effects")), S=FrostStill;
  let fight=false;
  function seek(id,phase,moment) {
    for(let i=0;i<1600;i++) {
      const e=g.enemies.find(e=>e.hp>0&&e.kind===id&&e.plunderState.phase===phase);
      if(e && e.plunderState.age>=moment*e.plunderState.duration) return e;
      if(g.result) break;
      if(fight && g.wave===1) {
        if(g.h.hp<g.attributes.hp*.55&&g.h.pots)g.use(5);
        if(g.nearest(g.h,4.6))g.use(1);
        g.use(3);g.use(2);g.use(0);
      }
      g.step(.02);
      g.advance(g.s.time+20);
      if(g.enemies.some(e=>e.kind===0&&e.plunderState.phase==="recover"))fight=true;
    }
    throw Error("stalled "+[g.wave,g.time,id,phase]);
  }
  let subject;
  window.label=name=>{
    const pose=name.endsWith("close");
    if(pose) {
      S.start(v);
      const p=v.frozen;
      if(!p.all.includes(subject))throw Error("missing fighter");
      while(p.all[p.index]!==subject)S.act(v,"subject");
      for(const item of ["solo","hide","lighting"]) S.act(v,item);
      // Same wheel and pointer handlers as the PC still camera. The
      // scene stays frozen, only the framing and lantern are adjusted.
      const focus={
        "wind-close":[9,-.021,.123,.046,-.397],
        "pike-close":[3,1.139,-.299,.084,-1.255],
        "aim-close":[9,.216,-.008,.064,-.492],
        "span-close":[5,.196,-.514,.157,-.518],
      }[name];
      const [zoom,pan,lift,pitch,yaw]=focus;
      S.zoom(v,-zoom);
      function sweep(x,y,shift) {
        p.drag={id:0,x:0,y:0,pan:shift};
        S.drag(v,{pointerId:0,clientX:x,clientY:y});
        S.release(v);
      }
      sweep((p.yaw-subject.angle-yaw)/.005,(pitch-p.pitch)/.0041,false);
      sweep(-pan*v.h/p.radius,lift*v.h/p.radius,true);
      S.draw(v);
      return [subject.id,p.radius,p.yaw,p.pitch];
    }
    if(v.frozen){S.stop(v);$("hud").hidden=true;}
    const [role,phase,ratio]={
      wind:[0,"wind",.883],pike:[0,"strike",.58],aim:[1,"wind",.97],
      bolt:[1,"strike",.58],span:[1,"recover",.42]
    }[name];
    subject=seek(role,phase,ratio);
    v.t=g.time-.02;
    v.draw(.02);
    const gl=v.gl.getContext();
    if(gl.getError()!==gl.NO_ERROR)throw Error("GL error "+name);
    const actor=v.units.get(subject),k=actor.userData.blackguard;
    if(!k||k.bow!==!!role)throw Error("wrong skin");
    return [subject.id,phase,g.time,Art.blackguard.point(actor).toArray(),g.h.hp,v.gl.info.render.calls];
  };
}
async function survey({context,open,check,shot}) {
  await context.route("**/play.js",r=>r.fulfill({contentType:"text/javascript",body:""}));
  const g=city(),ops=G.site(g.s);
  build(g,ops);
  const at=g.s.civic.south.tiles.find(t=>t.k===20).at;
  const p=await open();
  console.log("Contract",g.s.level,g.s.civic.day,at);
  await p.evaluate(prepare,{s:g.s,at,fine});
  for(const frame of ["wind","wind-close","pike","pike-close","aim","aim-close","bolt","span","span-close"]) {
    const info=await p.evaluate(name=>window.label(name),frame);
    check(); console.log(frame,JSON.stringify(info));
    await shot(p,frame);
  }
}
desktop("blackguard-scenes-"+width,survey,{width,height:width*9/16,timeout:180000})
  .catch(e=>{console.error(e);process.exitCode=1;});
