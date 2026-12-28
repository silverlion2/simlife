"use strict";
// Win all three deeds in the public simulation, then use real PC controls.
// node tests/frost/raid-badge-scenes.js --source [--fine]
const desktop=require("./pc-fixture");
const assert=require("node:assert/strict");
const {medals}=require("./raid-run");
const fine=process.argv.includes("--fine"),width=fine?1536:960,height=fine?960:540;
const state=medals().s;
desktop("raid-badge-scenes-"+width,async({context,origin,key,open,act,shot,ready,check,saved})=>{
  const p=await open(context,"empty");
  await p.evaluate(([name,s,quality])=>{
    s.time=Date.now();
    localStorage.setItem(name,JSON.stringify(s));
    localStorage.setItem("frost.quality",quality);
  },[key,state,fine?"fine":"fast"]);
  await p.goto(origin);
  await ready(p);
  const tap=k=>p.keyboard.press(k), click=id=>act(p,id);
  const has=q=>p.waitForSelector(q,{state:"visible"}), hide=q=>p.waitForSelector(q,{state:"hidden"});
  const snap=async name=>{await shot(p,name);check();};
  const openBook=async()=>{
    await tap("F6");await has("#southHud");
    await tap("b");await has("#window[data-page=raid]");
  };
  await openBook();
  const book=state.civic.raid;
  for(const code of [1,2,3]){
    await click("raidBadge:"+code);
    await has("#raidModel");
    const read=await saved(p);
    assert.deepEqual(read.civic.raid,{...book,insignia:code});
    assert.deepEqual(read.equip,state.equip);
    await snap("writ-"+code);
    await click("examine");await has("#window.inspecting");await snap("detail-"+code);
    await tap("Escape");await hide("#window.inspecting");
  }
  await click("raidBadge:3");assert.equal((await saved(p)).civic.raid.insignia,0);
  await click("raidBadge:3");assert.equal((await saved(p)).civic.raid.insignia,3);
  await p.reload();await ready(p);
  assert.deepEqual((await saved(p)).civic.raid,book);
  await tap("i");await has("#window[data-page=bag]");await snap("hero");
  await click("examine");await has("#window.inspecting");await snap("coat");
  const canvas=p.locator("#mannequin");
  const box=await canvas.boundingBox();
  assert(box&&box.height>150);
  await canvas.focus();
  for(let j=0;j<8;j++)await tap("=");
  assert.equal(await p.locator('[data-act="detail:0"] output:visible').first().textContent(),"300%");
  const x=box.x+box.width*.558,y=box.y+box.height*.236;
  await p.mouse.move(x,y);await p.mouse.down();
  await p.mouse.move(x-box.width*.172,y+box.height*.617,{steps:2});
  await p.mouse.up();
  await snap("breastplate");
  await tap("l");await snap("lamplight");
  await tap("Escape");await hide("#window.inspecting");
  check();
  console.log("Three campaign medals equipped, removed and saved across reload.",book);
},{width,height}).catch(e=>{console.error(e);process.exitCode=1;});
