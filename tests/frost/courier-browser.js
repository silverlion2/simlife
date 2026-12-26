"use strict";
// A whole haul on a private PC profile. Feedback comes solely from visible
// cues (names, follow/operate prompts, remaining life and the route sign).
const assert=require("node:assert/strict");
const desktop=require("./pc-fixture"),pilot=require("./postman");
const big=process.argv.includes("--wide");
desktop("courier",async({open,context,key,ready,origin,shot,act,saved,check})=>{
  const p=await open(context,"empty");
  const s=pilot.first(5).s;
  await p.evaluate(({key,s})=>{
    s.time=Date.now();
    localStorage.setItem(key,JSON.stringify(s));
  },{key,s});
  p.on("pageerror",e=>console.log(e.stack));
  const press=k=>p.keyboard.press(k);
  const snap=label=>shot(p,label+(big?"-wide":""));
  await p.goto(origin);
  await ready(p);
  await press("F10");
  await act(p,"postEnter");
  await ready(p);
  await p.waitForSelector("#postRail");
  let previous="",held=false,round=0,turn=0;
  const begin=Date.now();
  const seen=new Set();
  for(;;){
    check();
    assert(Date.now()-begin<522000,"route timed out");
    const out=await p.evaluate(()=>{
      const el=s=>document.querySelector(s);
      const visible=s=>!!el(s)?.getClientRects()?.length;
      const text=s=>visible(s)?el(s).textContent:"";
      return {stage:text("#postTracker"),fork:visible("#postFork"),cue:text("#postUse span:last-child")||text("#postUse"),info:text("#place small"),
        now:visible("#postUse.now"),end:visible(".post-conclusion"),won:visible('[data-act="postCollect"]'),
        hp:parseFloat(el("#health i").style.width),wagon:parseFloat(el("#postHealth").style.width)};
    });
    const {stage,fork,cue,info,now,end,won,hp,wagon}=out;
    const tag=stage+info.replace(/[\d. ]+/g,"");
    const keep=!fork&&!end&&/击退|预警|引线|持斧|落点|第二拨|撞壁|冲锋|落锤/.test(info);
    if(held!==keep){held=keep;await p.keyboard[held?"down":"up"]("j");}
    if(tag!==previous){
      console.log(Math.round((Date.now()-begin)/1000),stage,info,cue,Math.round(hp),Math.round(wagon));
      previous=tag;
    }
    if(end){
      await snap("delivery");
      assert(won,"the parcel must be delivered");
      break;
    }
    if(fork){
      await act(p,"postBranch:0");turn++;
      await ready(p);
      continue;
    }
    if(now||/救人|继续出发|跟随灯车|扳动绞盘/.test(cue)||wagon<60&&cue.includes("维修灯车"))await press("z");
    if(hp<49)await press("f");
    if(keep||stage.includes("6")){
      await press(["q","r","e"][round++%3]);
      if(round%6===0)await press("x");
    }
    const marker=/持斧|引线|施救/.test(info)?"bandits":/绞盘/.test(info)?"crank":stage.includes("6")&&/撞壁|冲锋/.test(info)?"beast":info.includes("吊桥正在")?"bridge":null;
    if(marker&&!seen.has(marker)){await snap(marker);seen.add(marker);}
    await p.waitForTimeout(193);
  }
  assert.equal(turn,2);
  await act(p,"postCollect");
  await p.waitForSelector('[data-page="gadgets"]');
  await snap("device");
  await press("Escape");
  await ready(p);
  const q=(await saved(p)).road;
  assert(!q.journey);
  assert.equal(q.wins[0],1);
  check();
  console.log("PASS main road two forks and posthouse pickup");
},{width:big?1440:960,height:big?900:600,timeout:39000}).catch(e=>{console.error(e.stack);process.exitCode=1;});
