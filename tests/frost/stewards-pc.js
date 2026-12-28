"use strict";
const assert=require("node:assert/strict");
const F=require("../../js/frost/model"), B=require("../../js/frost/borough"), C=require("../../js/frost/civic");
const {town,build}=require("./sally-run");
const desktop=require("./pc-fixture");
const at=B.index(9,3);
function stock(kind=0,seal=false) {
  const g=town(), s=g.s;
  const street=[2,3,4,5].map(y=>B.place(B.index(8,y)));
  for (let x=9;x<=13;x++) street.push(B.place(B.index(x,5)));
  // Pave the public threshold so the camera stays on the road and
  // does not stand inside an undeveloped lot's tree canopy.
  street.push(B.place(B.index(9,4)),B.place(B.index(10,4)));
  build(g,street.concat(B.place(B.index(13,4),1),B.place(B.index(12,4),2),B.place(at,20)));
  const orders=[["transfer",kind,5],["dest",1]];
  if (!kind) orders.push(["transfer",1,5]);
  if (!seal) orders.push(["plan",1]);
  for (const [action,value,count] of orders) {
    const token=B.larder.quote(g,at,action,value,count);
    assert(token && B.larder.sign(g,token));
  }
  const l=C.outlook(s,F.route(s)).result.ledger.south.by.get(at);
  assert(l.open && l.team===1);
  if (!seal) {
    assert.equal(l.granary.runs[0].kind,kind?6:1);
    assert.equal(l.granary.runs[0].way,"home");
  } else assert.deepEqual(l.granary.runs,[]);
  assert.deepEqual(F.load(JSON.stringify(s),s.time),s);
  return s;
}
module.exports={stock,at};
const small=process.argv.includes("--small"), salt=process.argv.includes("--fish");
const width=small?960:1536, height=small?540:960;
async function run({context,origin,key,open,ready,shot,check,saved}) {
  const s=stock(salt?1:0),p=await open(context,"empty");
  s.time=Date.now();
  await p.clock.setFixedTime(s.time);
  await p.evaluate(([k,state,tier])=>{
    localStorage.setItem(k,JSON.stringify(state));
    localStorage.setItem("frost.quality",tier);
  },[key,s,small?"fast":"fine"]);
  await p.goto(origin);
  await ready(p);
  check();
  await p.evaluate(at=>{
    const step=Art.stewards.step;
    Art.stewards.step=(d,dt,v=d.view)=>{
      step(d,dt,v);
      window.ration=()=>{
        const root=d.life.getObjectByName("常平仓发放台"), pos=root?.position;
        const t=d.net.cells[at];
        return {
          ...root?.userData.docket, alive:root?.visible, street:!d.pose, selected:d.selected,
          focus:d.pose && pos && Art.survey.project(d,pos.x,pos.z,2.137),
          light:v.mood, bread:t.loaves, fish:t.brine, pair:!!root?.getObjectByName("领粮人"),
        };
      };
    };
  },at);
  const press=k=>p.keyboard.press(k), read=()=>p.evaluate(()=>window.ration());
  const take=async label=>{
    const state=await read();
    await shot(p,label);
    console.log(label,JSON.stringify(state));
    check();
    assert(state.alive && state.at===at && state.pair);
    assert.equal(state.kind,salt?6:1);
    assert.equal(salt?state.fish:state.bread,5);
    return state;
  };
  await press("F6");
  await p.waitForFunction(()=>window.ration?.().alive);
  const {focus}=await read();
  await p.mouse.dblclick(focus.x,focus.y);
  await p.waitForFunction(at=>window.ration().selected===at,at);
  await p.mouse.move(3,4);
  await take("plaza");
  await press("j");
  await p.waitForFunction(()=>window.ration?.().street);
  const first=await take("scales");
  await press("h");
  for (let i=0;i<4;i++) await press("=");
  await press("l");
  await p.waitForFunction(()=>window.ration().seconds>=4.391 && window.ration().seconds<5.491);
  const middle=await take("offer");
  assert.notEqual(first.light,middle.light);
  await press("l");
  const last=await take("basket");
  assert.notEqual(last.seconds,first.seconds);
  if (process.argv.includes("--study")) {
    await press("l");
    for (let i=0;i<3;i++) await press("=");
    await p.waitForFunction(()=>window.ration().seconds>=1.648 && window.ration().seconds<2.843);
    await take("weigh");
    await p.waitForFunction(()=>window.ration().seconds>=4.198 && window.ration().seconds<5.111);
    await take("hands");
  }
  const before=s.civic.south.tiles.find(t=>t.at===at);
  const after=(await saved(p)).civic.south.tiles.find(t=>t.at===at);
  assert.deepEqual(after,before);
  console.log("Signed dispatch at",s.level,s.civic.day);
}
if (require.main===module) desktop((salt?"stewards-fish-":"stewards-pc-")+width,run,{width,height,timeout:132000}).catch(e=>{
  console.error(e);
  process.exitCode=1;
});
