"use strict";
// Both streets have a family after twenty normal away rounds. The test
// harness observes the real camera and drive, never the screen coordinates.
const assert=require("node:assert/strict");
const O=require("../../js/frost/outlands");
const F=require("../../js/frost/model"),B=require("../../js/frost/borough"),C=require("../../js/frost/civic");
const H=require("../../js/frost/hearth-ledger"),G=require("../../js/frost/harbor-drawings"),X=require("../../js/frost/folio"),T=require("../../js/frost/hearth-tales");
const wide=process.argv.includes("--wide");
const width=wide?1536:960, height=wide?960:540;
const n=wide?0:1,at=wide?5:12,well=B.index(8,3);
function start(stones) {
 const g=new F.World(F.initial(1000),()=>{},()=>.12345);
 const s=g.s;
 assert(C.develop(g,X.preview(s,[],G.make(n).draft).bill));
 for(let j=0;j<20;j++)g.advance(s.time+Math.ceil((1-s.tick)*g.period*1000));
 assert.equal(s.civic.day,4);
 assert(C.develop(g,B.quote(s,[{op:"priority",at:well,priority:0}])));
 assert.equal(H.read(s,F.route(s),at).issues[0].at,well);
 if(stones){
    assert(g.roam());
    for(let id=20;id<20+stones;id++){
      const p=O.R.sites[id];
      Object.assign(g.h,O.R.door(p));
      O.remember(g);
      const dest=O.spot(g);
      assert.equal(dest.id,id);
      O.interact(g,dest);
      assert.equal(s.range.done[id],1);
    }
    assert(O.leave(g));
 }
 s.time=Date.now();
 return F.load(JSON.stringify(s),s.time);
}
async function home({open,origin,context,check,ready,shot,key},stones=0) {
 const s=start(stones);
 const house=o=>o.civic.south.tiles.find(t=>t.at===at);
 const owner=T.resident(house(s)),bill=H.read(s,F.route(s),at);
 assert(bill.upgrade.ready);
 const p=await open(context,"empty");
 await p.clock.setFixedTime(s.time);
 await p.evaluate(([key,s,fine])=>{
   localStorage.setItem(key,JSON.stringify(s));
   localStorage.setItem("frost.quality",fine?"fine":"fast");
   localStorage.setItem("frost.quality.feedback",fine?"1":"0");
 },[key,s,wide]);
 await p.goto(origin);
 await ready(p);
 await p.evaluate(at=>{
   const old=Art.hammers.step;
   Art.hammers.step=(d,dt,v)=>{
     old(d,dt,v);
     const view=d.view;
     if(!view||view.south!==d)return;
     window.visitState=()=>{
       const a=view.south, u=view.lodge, r=u?.render, lot=a?.net.cells[at];
       const q=FrostBorough.point(at);
       const point=lot&&Art.survey.project(a,q.x,q.z,Art.parcels.worldY+Art.survey.crown(lot)*.41);
       return {point,at:a?.selected,stage:a?.dialog,changed:a?.q.changed,edit:u?.edit,feet:r?.feet,
         mode:r?.mode,seat:r?.seat,host:u?.household?.who,
         shifted:r?.eyes.view?.enabled,guest:!!r?.guest,angle:r?.guest?.yaw,
         chatting:r?.dialogue,tab:u?.contact?.page,meet:u?.contact?.sheet?.to,
         published:u?.contact?.ledger,departure:!!view.stroll,hidden:u?.contact?.hide,
         gallery:!!view.gallery,mood:r?.mood,roof:r?.plan.look[4],live:r?.clockActive,
         clock:u?.dial?.signal,scaled:u?.dial?.zoom,mask:u?.dial?.hide,show:r?.instrument?.visible,
         code:u?.dial?.key,solved:u?.dial?.tray.solved,known:u?.dial?.known,solution:u?.dial?.hint,
         hands:u?.dial?.tray.hands,slant:u?.dial?.orbit,trace:view.game.range?.pin?.trace};
     };
   };
 },at);
 const get=()=>p.evaluate(()=>window.visitState());
 const press=k=>p.keyboard.press(k);
 const click=(id,attr="lodge")=>p.locator(`[data-${attr}="${id}"]:visible`).first().click();
 const arrive=()=>p.waitForFunction(()=>!!window.visitState?.().point&&!window.visitState?.().stage);
 const frame=async(label)=>{
   await p.mouse.move(6,7);
   await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
   const faults=await p.evaluate(()=>{
     const issues=[];
     const areas="#lodgeHud :is(button,.ht-main,.ht-card,.ht-reason,.ld-tour,.ld-walk-tools,.ht-tabs,.ld-view,.ld-note,.db-card,.db-wheels)";
     for(const o of document.querySelectorAll(areas)){
       const b=o.getBoundingClientRect();
       if(!b.width||!b.height)continue;
       const dx=o.scrollWidth-o.clientWidth,dy=o.scrollHeight-o.clientHeight;
       if(dx>2||dy>2||b.left<-.5||b.top<-.5||b.right>innerWidth+.5||b.bottom>innerHeight+.5)
          issues.push([o.dataset.lodge||o.className,dx,dy]);
     }
     return issues;
   });
   await shot(p,label);
   assert.deepEqual(faults,[]);
   check();
 };
 async function enter(){
    await arrive();
    const {point}=await get();
    assert(point.x>0&&point.x<width&&point.y>0&&point.y<height,JSON.stringify(point));
    await p.mouse.click(point.x,point.y);
    assert.equal((await get()).at,at);
    await press("j");
    return visit();
 }
 async function visit(){
    await p.locator('[data-act="street:house"]:visible').waitFor();
    await press("u");
    await p.locator(".ht-invite:visible").waitFor();
    const before=await get();
    assert(before.guest&&!before.edit&&before.seat);
    assert.deepEqual(before.host,owner);
    return before.feet;
 }
 await press("F6");
 const feet=await enter();
 return {s,house,owner,bill,p,get,press,click,arrive,frame,enter,visit,feet};
}
module.exports={home,width,height,wide,at,well};
