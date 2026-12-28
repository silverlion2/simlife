"use strict";
// Drive only the production PC controls, using saves earned by the
// campaign walk. Read combat cues from the rendered tactical strip.
const assert = require("node:assert/strict");
const desktop = require("./pc-fixture");
const { journey } = require("./abbey-run");
const A = require("../../js/frost/abbey");
const F = require("../../js/frost/model");
const flag = name => process.argv.includes("--" + name);
const full = flag("full"), photos = flag("photos"), field = flag("field");
const tier = Math.max(1,Math.min(3,Number(process.argv.find(v=>v.startsWith("--rank="))?.slice(7))||1));
const quality = photos ? "fine" : "fast";
const width = photos ? 1536 : 960, height = photos ? 960 : 540;
const records=journey();
async function visit(env,record) {
  const {context, open, key, origin, ready, shot, act, saved}=env;
  const p=await open(context,"empty");
  await p.evaluate(([key,state,mode])=>{
    state.time=Date.now();
    localStorage.setItem(key,JSON.stringify(state));
    localStorage.setItem("frost.quality",mode);
  },[key,record,quality]);
  await p.goto(origin);
  await ready(p);
  const wait=(page)=>p.waitForSelector('#window[data-page="'+page+'"]:visible');
  const tap=(k)=>p.keyboard.press(k);
  const hit=(action)=>act(p,action);
  const photo=(name)=>shot(p,name);
  const button=(action)=>p.locator('[data-act="'+action+'"]:visible').first();
  const has=(sel)=>p.waitForSelector(sel,{state:"visible"});
  const hide=(sel)=>p.waitForSelector(sel,{state:"hidden"});
  const get=()=>saved(p);
  const closed=async()=>{await p.close();env.check();};
  const enter=async()=>{
    await hide("#transition");
    await has("#lightOrder[data-chain]");
    env.check();
  };
  const study=async()=>{
    await p.waitForFunction(()=>{
      const c=document.querySelector("#chainModel");
      if(!c)return false;
      const data=c.getContext("2d").getImageData(0,0,c.width,c.height).data;
      let n=0;
      for(let j=3;j<data.length;j+=172)if(data[j]>120 && ++n>450)return true;
      return false;
    });
    env.check();
  };
  await tap("m"); await wait("gates");
  assert(await button("abbey").isVisible());
  await tap("j"); await wait("abbey");
  return {p,tap,hit,wait,has,hide,photo,button,get,closed,study,enter};
}
async function first(env) {
  const s=F.initial(Date.now());
  const {p,study,button,hit,photo,closed,get}=await visit(env,s);
  await study();
  await photo("charter");
  assert.equal(await p.locator('[data-act^="chainEnter"]').count(),0);
  await hit("chainRank:3");
  await study();
  await hit("chainBoard:1");
  assert(await button("chainQuote:1").isDisabled());
  assert.deepEqual((await get()).abbey,s.abbey);
  await closed();
}
async function ledger(env) {
  const g=new F.World(structuredClone(records.at(-1)));
  assert(g.setRoute(1));
  g.advance(g.s.time+220000);
  assert(A.price(g.s,1));
  assert(g.s.company.loot[1]>=2);
  const {p,study,button,hit,tap,wait,photo,closed,get,has,hide,enter}=await visit(env,g.s);
  await hit("chainRank:3");
  await study();
  await photo("keeper");
  await hit("examine");
  await has("#window.inspecting");
  await p.mouse.move(width*.5,height*.5);
  await p.mouse.down(); await p.mouse.move(width*.58,height*.545,{steps:5}); await p.mouse.up();
  await p.mouse.wheel(0,-200);
  await photo("inspection");
  await tap("Escape");
  await has("#window:not(.inspecting)");
  await hit("chainBoard:1");
  await hit("chainMark:0");
  const base=await get();
  await hit("chainQuote:1");
  assert(await button("chainPay:1").isEnabled());
  await photo("pending");
  await hit("chainCancel");
  assert.deepEqual((await get()).abbey,base.abbey);
  await hit("chainQuote:1"); await hit("chainPay:1");
  const sealed=await get();
  assert(A.owns(sealed,1));
  assert.equal(sealed.company.loot[0],base.company.loot[0]-4);
  await study(); await photo("seal");
  await hit("chainEnter:3");
  await enter();
  await tap("F1"); await wait("abbeyField");
  assert.match(await p.innerText(".chain-pins"), new RegExp(F.slots[5]));
  await hit("leave"); await wait("leave"); await hit("home");
  await hide("#veil"); await hide("#transition");
  const left=await get();
  assert.deepEqual(left.abbey,sealed.abbey);
  await p.reload(); await env.ready(p);
  assert.deepEqual((await get()).abbey,sealed.abbey);
  await closed();
  console.log("PASS cancelled, paid, directed reward, left hunt, loaded register");
}
async function fight(env) {
  const {p,tap,hit,wait,has,hide,photo,get,study,enter,closed}=await visit(env,records[tier-1]);
  const before=await get();
  await hit("chainRank:"+tier);
  await study();
  await photo("desk");
  await hit("chainEnter:"+tier);
  await enter();
  if(flag("chase")) await tap("F2");
  await photo("threshold");
  await tap("m"); await wait("abbeyField");
  assert.equal(await p.locator(".chain-pins button:enabled").count(),3);
  await photo("compass");
  await hit("chainAim:1"); await hide("#veil");
  const read=()=>p.locator("#lightOrder").evaluate(b=>({
    cue:b.dataset.chain,title:b.querySelector("strong").textContent,
    text:b.querySelector("span").textContent,count:b.querySelector("b").textContent,
    width:b.clientWidth,overflow:b.scrollWidth-b.clientWidth,
    boss:document.querySelector("#bossMeter span")?.textContent,
    over:!!document.querySelector(".chain-end"),
    hp:parseFloat(document.querySelector("#health i").style.width),
    flask:!!document.querySelector("#skill5 span:empty") && +document.querySelector("#skill5 b").textContent>0,
  }));
  let still=false,got=0,holding=false,lock=false,opening=false;
  const start=Date.now();
  for(let i=0;i<1040 && Date.now()-start<330000;i++){
    const info=await read();
    if(info.over)break;
    if(info.cue)assert(info.overflow<4,JSON.stringify(info));
    got=Math.max(got,parseInt(info.count)||0);
    if(i%38===0)console.log(i,info.title,info.text,info.count,info.hp);
    if(!lock && info.text.includes("挡住")) {
      lock=true;
      await photo("locked");
    }
    if(!still && lock && (field||photos||full)){
      await tap("F3"); await has("#stillHud");
      const frozen=await read();
      assert.match(await p.innerText("#stillSite"),/断链修院/);
      await tap("Tab");
      assert.match(await p.innerText("#stillTitle"),/曳锚人/);
      await photo("portrait");
      await tap("h"); await hide("#stillHud");
      await photo("iron");
      await tap("h"); await has("#stillHud");
      assert.deepEqual(await read(),frozen);
      await tap("F3"); await hide("#stillHud");
      still=true;
    }
    if(!opening && got){
      opening=true;
      await photo("snag");
      await tap("F1"); await wait("abbeyField");
      assert.equal(await p.locator(".chain-pins button:disabled").count(),got);
      await photo("chain-map");
      await tap("F1"); await hide("#veil");
      if(field){await closed();return;}
    }
    if(got&&!holding){await p.keyboard.down("j");holding=true;}
    if(holding && i%2===0)for(const key of ["q","e","r"])await tap(key);
    if(info.hp<55 && info.flask)await tap("f");
    if(info.cue==="danger" && /0\.[01] 秒/.test(info.title))await tap("Shift");
    await p.waitForTimeout(115);
  }
  await p.keyboard.up("j");
  await wait("result");
  await photo("return");
  console.log(await p.innerText(".chain-end"));
  assert(got>=1);
  assert.match(await p.innerText("#title"),/胜利/);
  const won=await get();
  assert.equal(won.abbey.wins[tier-1],1);
  assert.equal(won.fights[0].mode,11);
  assert.deepEqual(won.wins,before.wins);
  await hit("retry"); await enter();
  await tap("m"); await wait("abbeyField");
  assert.equal(await p.locator(".chain-pins button:enabled").count(),3);
  await hit("leave"); await wait("leave"); await hit("home");
  await hide("#veil"); await hide("#transition");
  await tap("F9"); await wait("battles");
  assert.match(await p.innerText(".jr-main"),/修院/);
  assert.deepEqual((await get()).abbey,won.abbey);
  await photo("history");
  await closed();
  console.log("PASS PC fight, real prize, fresh retry, returning journal and no duplicate",tier);
}
desktop("abbey-pc-"+width+"-"+tier,async env=>{
  if(full||flag("first"))await first(env);
  if(full||flag("ledger"))await ledger(env);
  if(full||(!flag("ledger")&&!flag("first")))await fight(env);
},{width,height,timeout:86000}).catch(e=>{console.error(e.stack);process.exitCode=1;});
