"use strict";
// Text, controller focus and collision with the portrait are tested separately
// from rendering. No hardware context is necessary for the type-size sweep.
const assert=require("node:assert/strict");
const desktop=require("./pc-fixture");

function fixture(){
  const $=id=>document.getElementById(id);
  $("loading").hidden=$("entryHaven").hidden=$("hud").hidden=true;
  const B=FrostBorough,F=Frost,D=FrostHarborDrawings,H=FrostHearthTalk;
  const root=$("lodgeHud");
  root.hidden=false;
  root.className="ld-inside ld-chat";
  root.innerHTML=H.frame;
  const stage=root.querySelector(".ht-stage"),card=stage.querySelector(".ht-card");
  stage.hidden=false;
  const home=D.make(0).draft.find(t=>t.at===5),p=B.architect.room(home.craft);
  const g=new F.World(F.initial(0),()=>{});
  const bill=FrostFolio.preview(g.s,[],D.make(0).draft).bill;
  if(!FrostCivic.develop(g,bill))throw Error("west quay");
  const read=()=>FrostHearthLedger.read(g.s,F.route(g.s),5);
  const raw=read();
  FrostCivic.advance(g.s,F.route(g.s),20);
  const grown=read();
  const seating=FrostHearthSeat.choose(p),T=FrostHearthTales;
  const visitor=T.resident(home);
  const samples=[];
  function render(ledger,page,who=visitor,seat=seating,chapter=0,stories=[]){
    const q={ledger,page,who,seat,chapter,question:0,stories};
    samples.push(H.page(q).result);
  }
  render(raw,0,null,null);
  render(raw,2,null,null);
  render(grown,0);
  render(grown,2);
  render(grown,0,visitor,null);
  // Longest day, split meal, four-digit tax and maximum material text.
  const long=structuredClone(grown);
  Object.assign(long.now,{pop:14,level:3,roof:"工坊宅院",h:14,permit:2});
  Object.assign(long.night,{day:999999999,meal:"街市 · 面包 2　常平仓 · 腌鱼 2",h:15,levy:1000});
  long.upgrade={ready:false,level:4,hall:3,standing:14,roof:"行会府邸",cost:[24,8,0,0,16],short:[24,8,0,0,16],reason:"物资不足"};
  long.issues=Array.from({length:10},()=>({detail:"火情未熄，明日仍停用",kind:"fire",at:12}));
  const worst={...visitor,job:"旧船领航员",name:"塞缪尔"};
  render(long,0,worst);
  render(long,0,null,null);
  render(long,2,worst);
  long.upgrade=null;
  render(long,2,worst);
  const seen=new Set();
  for(const at of B.ground){
    if(at===B.gate)continue;
    const house={...home,at};
    const host=T.resident(house);
    if(seen.has(host.id))continue;
    seen.add(host.id);
    const stories=T.tales(g.s,house,p);
    for(let i=0;i<2*stories.length;i++)render(grown,1,host,seating,i,stories);
  }
  window.letterPage=i=>{card.innerHTML=samples[i];};
  window.inspectLetters=()=>{
    const problems=[];
    for(let i=0;i<samples.length;i++){
      window.letterPage(i);
      const r=card.getBoundingClientRect(),tools=root.querySelector(".ht-tools").getBoundingClientRect();
      if(r.left<innerWidth*.47||tools.right>=r.left)problems.push([i,"portrait",tools.right,r.left]);
      for(const o of stage.querySelectorAll("button,.ht-head,.ht-card,.ht-main,.ht-line,.ht-reason,.ht-tools")){
        const b=o.getBoundingClientRect(),dx=o.scrollWidth-o.clientWidth,dy=o.scrollHeight-o.clientHeight;
        if(dx>2||dy>2||b.left<-.51||b.top<-.51||b.right>innerWidth+.51||b.bottom>innerHeight+.51)
          problems.push([i,o.dataset.lodge||o.className,dx,dy]);
      }
    }
    return {n:samples.length,problems};
  };
}
async function run({open,check,context,shot}){
  await context.route("**/play.js",r=>r.fulfill({contentType:"text/javascript",body:""}));
  const p=await open();
  await p.evaluate(fixture);
  const faults=[];
  let views=0;
  for(const [width,height] of [[960,540],[960,600],[1000,600],[1112,560],[1152,648],[1280,720],[1366,768],[1440,900],[1536,960],[1920,1080],[2560,1080],[2560,1440],[3440,1440],[3840,2160]]){
    await p.setViewportSize({width,height});
    await p.evaluate(()=>document.fonts.ready);
    const {n,problems}=await p.evaluate(()=>window.inspectLetters());
    views+=n;
    if(problems.length)faults.push([width,height,problems.length,problems.slice(0,4)]);
    if(process.argv.includes("--render")&&[540,900].includes(height)){
      for(const i of [2,5,7,9]){
        await p.evaluate(i=>window.letterPage(i),i);
        await shot(p,height+"-"+i);
      }
    }
    check();
  }
  console.log(views,"views",JSON.stringify(faults.slice(0,4)));
  assert.deepEqual(faults,[]);
}
desktop("hearth-layout",run,{rig:true,timeout:80000}).catch(e=>{console.error(e);process.exitCode=1;});