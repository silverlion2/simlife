"use strict";
// Start with an earned mooring. From there the two officers, their defeat
// and the logbook are driven entirely by normal desktop input.
const assert=require("node:assert/strict");
const desktop=require("./pc-fixture");
const PC=require("../../js/frost/desktop"),Sim=require("./seafarer");
const S=require("../../js/frost/seaway");
const wide=process.argv.includes("--wide"),short=process.argv.includes("--short");
const filename="gangway";
desktop(filename,async({open,context,key,ready,origin,shot,act,saved,check})=>{
  const p=await open(context,"empty");
  const pc=PC.fresh();
  if(wide){pc.keys[8]="Digit6";pc.keys[1]="Digit5";}
  const s=Sim.career({keys:true,step:16}).g.s;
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
  const gone=sel=>p.waitForSelector(sel,{state:"hidden"});
  await p.goto(origin);await ready(p);await snap("town");
  await send("m");await see("#content .cross-pilot");await snap("gate");
  await send(bind);await see(".pl-pin");await snap("book");
  assert(await b("board").isVisible());
  await order("board");await ready(p);
  await snap("deck");
  assert.equal((await p.locator("#signal kbd").textContent()).trim().toLowerCase(),bind);
  await send("m");await see("#gangSheet");await snap("plan");
  console.log("helm",await p.evaluate(()=>[document.activeElement.id,document.getElementById("place").innerText]));
  assert.equal(await p.evaluate(()=>document.activeElement.id),"gangSheet");
  assert.doesNotMatch(await p.locator(".gang-life").innerText(), /NaN|undefined/);
  await send("ArrowUp");await send("ArrowLeft");
  assert.match(await p.locator("#gangTip").innerText(),/米/);
  await snap("cursor");
  if(wide)await send("Enter");
  else await p.locator("#gangSheet").click({position:{x:125,y:100}});
  await gone("#gangSheet");
  await snap("order");
  await send("F1");await see("#gangSheet");await snap("return");
  await act(p,"deckLeave");await snap("leave");
  await act(p,"home");await ready(p);await snap("ashore");
  assert.deepEqual((await saved(p)).pilot,s.pilot);
  if(short)return;
  await p.reload();await ready(p);
  assert.deepEqual((await saved(p)).pilot,s.pilot);
  await send(bind);await order("board");await ready(p);await see("#bossMeter");
  await send("t");await see('#content [data-act="home"]');await snap("withhold");
  await send("Escape");await gone("#veil");
  console.log("testing failed attempt");
  const time=Date.now(),report=p.locator(".gang-record");
  if(!wide){
    // Leaving the chain and cannon shots unopposed should kill the knight.
    await report.waitFor({state:"visible",timeout:271000});
    await snap("defeat");await see('[data-act="deckRetry"]');
    assert.match(await report.innerText(),/保留|仍在等/);
    assert.deepEqual((await saved(p)).pilot,s.pilot);
    await act(p,"deckRetry");await ready(p);await see("#bossMeter");
    console.log("Resumed the battle after",Date.now()-time);
  }
  await p.mouse.move(4,4);
  const start=Date.now(),read=()=>p.evaluate(()=>{
    const find=id=>document.querySelector(id);
    return {done:!!find(".gang-record"),hp:parseFloat(find("#health i").style.width),
      boss:parseFloat(find("#bossMeter span").textContent),phase:find("#place small").textContent};
  });
  let phase=1,next=0,shots=0;
  await p.keyboard.down("j");
  for(;;){
    assert(Date.now()-start<495000,"boarding stalled");
    check();
    const frame=await read();
    assert(frame.boss>=0&&frame.boss<=76200,"health meter during finishing blow");
    if(frame.done)break;
    if(frame.hp<52)await send("f");
    if(frame.hp<=77&&next%4===0)await send(bind);
    await send([bell,"e","r"][next++%3]);
    if(next%16===1)console.log(Date.now()-start,frame);
    if(frame.boss>0&&frame.boss<76200*phase){
      await snap(shots?"broken":"duel");
      phase=shots++?0:.49;
    }
    await p.waitForTimeout(156);
  }
  await p.keyboard.up("j");
  await snap("outcome");await see('[data-act="deckLog"]');
  assert.doesNotMatch(await report.innerText(), /NaN|undefined|Infinity/);
  assert.match(await report.innerText(),/第七艘船回来了/);
  await act(p,"deckLog");await see(".pl-pin.selected");await snap("stars");
  assert.equal(await b("board").isVisible(),false);
  const reward=await saved(p);
  assert.equal(reward.pilot.moored,null);
  assert.equal(reward.pilot.wins[6][0],1);
  assert.equal(reward.pilot.best[6][0],s.pilot.moored.ticks);
  assert.equal(S.tally(reward.pilot),S.tally(s.pilot)+3);
  assert.deepEqual(reward.wins,s.wins);
  assert.equal(reward.fights[0].mode,9);
  assert.equal(reward.fights[0].deck.length,8);
  if(!wide)assert.equal(reward.fights[1].mode,9);
  assert(reward.laps>s.laps);
  await send("Escape");await ready(p);
  await p.reload();await ready(p);
  await send("F9");await see('#window[data-page=battles]');await snap("debrief");
  assert.match(await p.locator("#content").innerText(),/沉锚号/);
  assert.deepEqual((await saved(p)).pilot,reward.pilot);
  console.log("PASS",Date.now()-time,reward.fights[0].deck,reward.laps);

},{width:wide?1440:960,height:wide?900:600}).catch(e=>{console.error(e.stack);process.exitCode=1;});
