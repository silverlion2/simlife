"use strict";
// One complete watch from a small, earned harbor. Use physical key events,
// the paused street plan and the live HUD, never an injected game object.
const assert=require("node:assert/strict");
const desktop=require("./pc-fixture"),N=require("./nightwatch");
const PC=require("../../js/frost/desktop");
const wide=process.argv.includes("--wide");
desktop("night",async({open,context,key,ready,origin,shot,act,saved,check})=>{
  const p=await open(context,"empty");
  const s=N.opening().s;
  const pc=PC.fresh();
  if(wide)pc.keys[9]="Digit5";
  await p.evaluate(({key,s,pc})=>{
    s.time=Date.now();
    localStorage.setItem(key,JSON.stringify(s));
    localStorage.setItem("frost.pc.v1",JSON.stringify(pc));
  },{key,s,pc});
  const interaction=wide?"5":"z";
  const text=sel=>p.locator(sel).textContent();
  const press=k=>p.keyboard.press(k);
  const snap=name=>shot(p,name+(wide?"-wide":""));
  const see=name=>p.waitForSelector(name,{state:"visible"});
  const turn=async command=>{await act(p,command);await ready(p);};
  p.on("pageerror",e=>console.warn(e.stack));
  p.on("console",m=>{if(m.type()==="error"||/shader|ERR/.test(m.text()))console.warn(m.text().slice(0,900));});
  await p.goto(origin);await ready(p);
  await press("m");await see('[data-act="eveOpen"]');
  await snap("gates");
  await act(p,"eveOpen");await see(".eve-story");
  await snap("order");
  await act(p,"eveChapter:1");
  assert(!await p.locator('[data-act="eveStart"]').count());
  await act(p,"eveChapter:0");
  await act(p,"eveStyle");await see(".eve-palette");
  assert.equal(await p.locator(".eve-palette button:disabled").count(),4);
  await act(p,"eveChapter:0");
  await turn("eveStart");
  await see("#eveChart");
  await snap("street");
  if(process.argv.includes("--portraits")){
    await press("F2");
    await see('#battleCam[aria-pressed="true"]');
    await snap("street-level");
    await press("F3");
    await see("#stillHud");
    await snap("portrait");
    await press("Escape");
    await press("F2");
  }
  await press("m");
  await see("#eveMap");
  const map=p.locator("#eveMap");
  await map.focus();
  await press("ArrowRight");
  assert.match(await text("#evePlanHint"),/米/);
  await press("ArrowUp");
  await map.blur();
  await snap("plan");
  assert.equal(await p.locator(".eve-pin:not(:disabled)").count(),2);
  assert.ok((await text(".eve-how")).includes(interaction.toUpperCase()));
  await press("m");
  await p.waitForSelector("#veil",{state:"hidden"});
  await p.keyboard.down("w");
  await p.keyboard.down("a");
  await see('#eveUse[data-act="eveUse"]');
  await p.keyboard.up("w");await p.keyboard.up("a");
  assert.equal(await text("#eveUse kbd"),interaction.toUpperCase());
  await press(interaction);
  await see("#eveMeters");
  await snap("cord");
  const start=Date.now();
  const read=()=>p.evaluate(()=>{
    const el=s=>document.querySelector(s);
    const visible=s=>!!el(s)?.getClientRects()?.length;
    const text=s=>visible(s)?el(s).textContent:"";
    return {end:visible(".eve-result"),success:visible('[data-act="eveClaim"]'),hp:parseFloat(el("#health i").style.width),
      goal:visible("#eveUse")?el("#eveUse").dataset.act:"",phase:text("#evePhase"),title:text("#place b"),
      message:text("#place small"),support:text("#eveSupport"),hits:text("#eveTally")};
  });
  async function duel(id){
    const marker=id===1?"1/2":id===2?"前往":"";
    let previous="",fired=0,boss=false;
    await p.keyboard.down("j");
    for(;;){
      check();
      assert(Date.now()-start<366000,"street combat stalled");
      const w=await read();
      const stamp=w.phase+w.title+w.message.replace(/[0-9. ]+/g,"");
      if(previous!==stamp){
        console.log(Math.round((Date.now()-start)/1000),w.phase,w.title,w.message,w.hits,w.support,Math.round(w.hp));
        previous=stamp;
      }
      if(w.end||id!==3&&w.phase.includes(marker)){
        await p.keyboard.up("j");
        if(w.end)assert.equal(w.success,true,"lost the watch");
        return;
      }
      if(w.hp<=48)await press("f");
      if(w.goal==="eveUse")await press(interaction);
      await press(["q","r","e"][fired++%3]);
      if(fired%4===0)await press("x");
      if(id===3&&!boss&&w.title.includes("行刑官")){
        await snap("bell-fight");
        boss=true;
      }
      await p.waitForTimeout(194);
    }
  }
  await duel(1);
  await press("F1");await see("#eveMap");
  await p.locator('#content [data-act="eveGo:1"]').click();await see("#eveMeters");
  await duel(2);
  await snap("gather");
  await p.locator("#eveUse").click();
  await p.waitForFunction(()=>document.querySelector("#place b").textContent.includes("行刑官"));
  await duel(3);
  await snap("victory");
  await turn("eveClaim");
  await press("F1");await act(p,"leafPage:2");await act(p,"eveOpen");
  await act(p,"eveStyle");
  await see('.eve-swatch.on[data-act="eveWear:1"]');
  await snap("new-color");
  await act(p,"eveWear:0");
  assert.equal((await saved(p)).vigil.style,0);
  await act(p,"eveWear:1");await press("Escape");
  const q=await saved(p);
  assert.equal(q.vigil.wins[0][0],1);
  assert.equal(q.vigil.style,1);
  // Between the two commits at least one in-game day may pass.
  // Only a residence's actual population meter is allowed to change.
  const plan=state=>state.buildings.map(({standing,...b})=>b);
  assert.deepEqual(plan(q),plan(s));
  assert.deepEqual(q.wins,s.wins);
  assert.equal(q.fights[0].mode,8);
  assert(q.laps>s.laps);
  await p.reload();await ready(p);
  await press("o");await act(p,"portTab:4");
  await p.locator("button.eve-folk").click();
  await act(p,"eveStyle");
  await see('.eve-swatch.on[data-act="eveWear:1"]');
  assert.deepEqual((await saved(p)).vigil,q.vigil);
  console.log("PASS two lamps, bell, victory, trail, resident and manuscript links",q.vigil,s.laps,q.laps);
  console.log("Audio",await p.evaluate(require("./night-sounds")));
  check();
},{width:wide?1440:960,height:wide?900:600,timeout:49000}).catch(e=>{console.error(e.stack);process.exitCode=1;});
