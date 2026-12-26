"use strict";
// The first conversation, charter, wheat delivery and lantern are earned
// exclusively by keyboard and mouse on a blank profile.
const assert=require("node:assert/strict"),fs=require("node:fs");
const desktop=require("./pc-fixture"), N=require("../../js/frost/neighbors");
const roster=process.argv.includes("--roster"),wide=process.argv.includes("--wide");
const prefix=roster?"roster-":wide?"wide-":"";
desktop("street-lights",async({context,key,open,origin,ready,check,act,shot,saved,file})=>{
  const p=await open(context,"empty");
  p.on("pageerror",e=>console.log(e.stack));
  p.on("console",m=>{if(/WebGL|shader/i.test(m.text())&&m.type()!=="info")console.log(m.text().slice(0,379));});
  const press=q=>p.keyboard.press(q), snap=q=>shot(p,prefix+q);
  const ask=q=>p.locator('#fireside [data-answer="'+q+'"]:visible').first().click();
  const stage=q=>p.waitForSelector('#fireside [data-answer="'+q+'"]:visible');
  const hide=()=>p.waitForSelector("#fireside",{state:"hidden"});
  const photo=async label=>{
    const where=await file(p,()=>press("F3"),prefix+label+".png");
    const bytes=fs.readFileSync(where);
    assert.equal(bytes.readUInt32BE(0),0x89504e47);
    assert(bytes.length>20123,"empty portrait");
    console.log("Saved",label,bytes.length);
  };
  const layout=async()=>{
    const info=await p.evaluate(()=>{
      const box=q=>document.querySelector(q).getBoundingClientRect();
      const sentence=box(".talk-speech"),controls=box(".talk-nav");
      const buttons=[...document.querySelectorAll(".talk-nav button")];
      return {
        overflow:buttons.some(b=>b.scrollWidth>b.clientWidth+1),
        room:Math.min(sentence.top,controls.top)/innerHeight,
        overlap:sentence.right>controls.left,
        cropped:controls.bottom>innerHeight||controls.right>innerWidth
      };
    });
    assert(!info.overflow&&!info.overlap&&!info.cropped&&info.room>.481,JSON.stringify(info));
  };
  if(roster){
    const g=require("./metropolis").metropolis(),s=g.s;
    await p.evaluate(({key,s})=>{s.time=Date.now();localStorage.setItem(key,JSON.stringify(s));},{key,s});
    await p.goto(origin);await ready(p);
    for(let i=0;i<6;i++){
      await press("o");
      await act(p,"portTab:4");
      await act(p,"portMeet:"+i);
      if(i===1)await snap("directory");
      await act(p,"visitNeighbor:"+i);
      await stage("tale");
      assert.equal(await p.locator("#speakerName").innerText(),N.residents[i].name);
      await ask("tale");
      await layout();
      await snap(String(i));
      await press("Escape");await hide();await ready(p);
    }
    await press("b");await press("w");
    await p.waitForSelector("#strollHud:visible");
    await press("g");
    await p.waitForSelector("#strollAct .neighbor-art");
    await press("z");await stage("tale");
    await snap("walk");
    await press("Escape");await hide();
    assert(await p.locator("#strollHud").isVisible());
    await press("Escape");await press("Escape");await ready(p);
    assert((await saved(p)).laps>s.laps);
    check();console.log("PASS all six street visits");return;
  }
  await p.goto(origin);await ready(p);
  await p.waitForSelector("#hail:visible");
  await snap("first");
  await press("F1");await act(p,"leafPage:5");
  await p.waitForSelector('.leaf-art-5');
  await snap("new-page");
  await act(p,"leafMark");
  await press("Escape");
  await ready(p);
  assert.equal((await saved(p)).bookmark,5);
  assert.equal((await saved(p)).level,1);
  await press("z");
  await stage("charter");
  assert.equal(await p.locator("#speakerName").innerText(),"阿芙");
  await layout();await snap("hello");
  await press("2");
  await stage("charter");
  await p.waitForFunction(()=>document.querySelector("#speakerLine").textContent.includes("七家"));
  await snap("story");
  await press("1");await stage("found");
  await snap("charter");
  const start=await saved(p);
  assert(!start.civic.open);
  await ask("found");await ask("offer");
  await stage("accept");
  await snap("wheat");
  const stock=(await saved(p)).civic.goods[0];
  assert.equal(stock,6);
  await ask("accept");
  await ask("meet");await ask("offer");
  await stage("deliver");await layout();
  await snap("pay");
  await ask("deliver");
  await stage("kindle");
  const who=(await saved(p)).neighbors;
  assert.equal(who.rank[1],1);
  assert.equal((await saved(p)).civic.goods[0],2);
  await ask("kindle");
  await snap("sign");
  await ask("keep2");
  await ask("inspect");
  await stage("return");await layout();
  await snap("flame");
  await photo("lantern-photo");
  await ask("switch");await ask("keep1");await ask("meet");await ask("duty");
  await stage("watch");
  await press("1");
  await p.waitForFunction(()=>document.querySelector("#speakerNote")?.textContent.includes("添炉"));
  await press("h");
  await p.waitForSelector("#fireside.picture");
  await snap("portrait");
  await press("h");
  await press("Escape");
  await hide();await ready(p);
  await snap("town");
  const after=await saved(p);
  assert.equal(after.neighbors.post,1);
  assert.equal(after.neighbors.lamps[1],1);
  assert.equal(after.neighbors.rank[1],1);
  assert(after.laps>start.laps);
  await p.reload();await ready(p);
  await press("F1");await p.waitForSelector(".leaf-art-5");await press("Escape");
  assert.deepEqual((await saved(p)).neighbors,after.neighbors);
  await press("o");
  await act(p,"portTab:4");await act(p,"portMeet:1");
  await p.waitForSelector('[data-act="portAsk:1,1"]');
  await snap("reloaded");
  await act(p,"visitNeighbor:1");
  await stage("duty");
  await ask("kindle");await ask("keep1");await ask("inspect");
  await stage("return");await snap("returned");
  await press("Escape");await stage("inspect");
  await press("Escape");await hide();
  await ready(p);
  await press("t");await p.waitForSelector('[data-page="gates"]');
  check();
  console.log("PASS lamp, earned trust, camera, storage and control restoration");
},{width:wide?1440:960,height:wide?900:600,timeout:62000}).catch(e=>{console.error(e.stack);process.exitCode=1;});
