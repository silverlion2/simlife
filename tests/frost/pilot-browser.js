"use strict";
// The live player path uses keys and plotted chart coordinates, including
// pause, photography and manual save reload. No navigation state injection.
const fs=require("node:fs"),assert=require("node:assert/strict");
const desktop=require("./pc-fixture"),F=require("../../js/frost/model"),M=require("../../js/frost/leadline");
const PC=require("../../js/frost/desktop"),Sim=require("./seafarer");
const H=require("../../js/frost/rose"),S=require("../../js/frost/seaway");
const wide=process.argv.includes("--wide"),short=process.argv.includes("--short");
const filename="pilots";
desktop(filename,async({open,context,key,ready,origin,shot,act,saved,check,file})=>{
  const p=await open(context,"empty");
  const pc=PC.fresh();
  if(wide){pc.keys[8]="Digit6";pc.keys[1]="Digit5";}
  const s=wide?Sim.career({keys:true,step:16}).g.s:F.initial(0);
  await p.evaluate(({key,s,pc})=>{
    s.time=Date.now();
    localStorage.setItem(key,JSON.stringify(s));localStorage.setItem("frost.pc.v1",JSON.stringify(pc));
  },{key,s,pc});
  p.on("pageerror",e=>console.log(e.stack||e.message));
  p.on("console",e=>{if(e.type()==="error"||/shader/.test(e.text()))console.log("console",e.text().slice(0,960));});
  const bind=wide?"6":"x",bell=wide?"5":"q";
  const see=sel=>p.waitForSelector(sel,{state:"visible"});
  const send=k=>p.keyboard.press(k);
  const b=cmd=>p.locator('[data-sail="'+cmd+'"]:visible').first();
  const order=cmd=>b(cmd).click();
  const snap=cmd=>shot(p,cmd+(wide?"-wide":""));
  const nav=tag=>see('#pilotDesk[data-nav="'+tag+'"]');
  await p.goto(origin);await ready(p);await snap("town");
  await send("m");await see("#content .cross-pilot");await snap("gate");
  await send(bind);await see(".pl-pin");await snap("book");
  if(wide){
    assert(await b("board").isVisible());
    await order("abandon");await snap("decline");
    await send("Escape");await see(".pl-pin");
    assert(await b("board").isVisible());
  }
  await order("crew");await snap("crew");
  await order("hull");await see("#pilot-sculpt");
  await order("figure:1");await order("turn:1");
  await snap("hull");
  if(wide){
    assert(await b("fit").isEnabled());
    const money=(await saved(p)).stock[4];
    await order("fit");
    const receipt=await saved(p);
    assert.equal(receipt.pilot.proa,1);
    assert(receipt.pilot.built&1);
    assert(receipt.stock[4]>=money-S.heads[1].cost[4]);
    await snap("built");
  }
  await order("map");await order("select:0");
  await order("sail");await nav("start");await snap("first");
  await send("Enter");await nav("");await snap("controls");
  await send("F2");await snap("north");await send("F2");await snap("low");
  await send("F3");await nav("photo");
  const size=p.viewportSize();
  const x=size.width/2,y=size.height/2;
  await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move(x-175,y+25);await p.mouse.up();
  const photo=await file(p,()=>send("Enter"),"sail"+(wide?"-wide":"")+".png");
  const png=fs.readFileSync(photo);
  const capture=await p.locator("#world").evaluate(el=>[el.width,el.height]);
  assert.equal(png.readUInt32BE(16),capture[0]);
  assert.equal(png.readUInt32BE(20),capture[1]);
  assert(capture[0]>=size.width&&capture[1]>=size.height);
  assert(Math.abs(capture[0]/capture[1]-size.width/size.height)<.006);
  await send("F3");await nav("");await send("F2");
  await send("F1");await nav("guide");await snap("guide");await send("Escape");
  await send("Escape");await nav("pause");await snap("pause");
  await order("wide");await nav("wide");await see(".pn-rose canvas");await snap("rose");await send("Escape");
  await nav("pause");await send("Escape");await nav("");
  console.log("sail audio",await p.evaluate(require("./sail-sounds")));
  if(short)return;
  const map=M.chart(0,1);
  async function course(dest){
    await send("m");await nav("wide");
    const d=await p.locator('[data-at=dial]').boundingBox();
    const q=H.projection({map},0,true).screen(dest);
    await p.mouse.click(d.x+d.width*(.5+q.x/320),d.y+d.height*(.5+q.z/320));
    await nav("");
  }
  await p.keyboard.down("w");
  await p.waitForFunction(()=>parseFloat(document.querySelector("[data-at=speed]").textContent)>3.4);
  await p.keyboard.up("w");
  await send(bind);
  await send(bell);
  await send("Shift");
  await snap("set-sail");
  for(let i=0;i<4;i++){
    const m=map.marks[i];
    if(i>0)await snap("mark"+i);
    await course(m);
    const wait=()=>{
      const el=document.querySelector("[data-at=objective]");
      return [el?.textContent,document.querySelector("#pilotDesk").dataset.nav,document.querySelector("[data-at=bearing]")?.textContent,
       document.querySelector("[data-at=elapsed]")?.textContent,document.querySelector("[data-at=hp]")?.textContent];
    };
    let row=await p.evaluate(wait);
    console.log("Heading to",m,row);
    if(i>0)await send("Shift");
    const deadline=Date.now()+230000;
    let retry=0;
    while(row[1]!=="report"&&Number.parseInt(row[0])===i+1){
      if(Date.now()>deadline)assert.fail("Navigation stalled "+row);
      await p.waitForTimeout(950);
      check();
      row=await p.evaluate(wait);
      if(++retry%16===0)console.log(row);
    }
    if(row[1]==="report")break;
  }
  await nav("report");await snap("win");
  assert.match(await p.locator(".pn-report h2").textContent(),/平安归来/);
  const won=await saved(p);
  assert.equal(won.pilot.wins[0][0],s.pilot.wins[0][0]+1);
  assert.deepEqual(won.wins,s.wins);
  assert(won.laps>s.laps);
  await order("next");await see(".pl-pin.selected");await snap("second");
  await send("Escape");await ready(p);
  await p.locator("#helmLink").click();await see(".pl-pin");
  await send(bind);await ready(p);
  await p.reload();await ready(p);
  assert.deepEqual((await saved(p)).pilot,won.pilot);
  console.log("PASS",won.pilot,won.laps);
},{width:wide?1440:960,height:wide?900:600}).catch(e=>{console.error(e.stack);process.exitCode=1;});
