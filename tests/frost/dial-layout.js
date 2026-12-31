"use strict";
const assert=require("node:assert/strict"),desktop=require("./pc-fixture");
function fixture(){
  const el=document.getElementById("lodgeHud");
  document.getElementById("loading").hidden=true;
  document.getElementById("entryHaven").hidden=true;
  document.getElementById("hud").hidden=true;
  const C=FrostClockwork,D=FrostDialMotion;
  const samples=[];
  el.hidden=false;el.className="ld-inside ld-clock";
  el.innerHTML=FrostDialDesk.frame;
  const card=el.querySelector(".db-card"),stage=el.querySelector(".db-stage");
  stage.hidden=false;
  for(let i=0;i<6;i++){
    const s=Frost.initial(0);
    const q=D.open(s,i);
    q.edit=false;
    const record=()=>samples.push(FrostDialDesk.desk(s,q));
    record();
    q.edit=true;record();
    s.range.done[C.stones[i].id]=1;
    D.set(s,q,i);
    record();
    D.preview(q);record();
    D.step(s,q,q.hint.key);
    record();
    while(!q.tray.solved)D.step(s,q,C.hint(q.tray).key);
    record();
    q.edit=false;q.mounted=i;
    D.pause(q);record();
    s.range.clocks=63;record();
  }
  window.dialSample=i=>{card.innerHTML=samples[i]};
  window.checkDesk=()=>{
    const errors=[];
    for(let i=0;i<samples.length;i++){
      window.dialSample(i);
      const b=card.getBoundingClientRect(),c=el.querySelector(".db-tools").getBoundingClientRect();
      if(b.left<innerWidth*.505||c.right>b.left-4)errors.push([i,"collision",b.left,c.right]);
      for(const n of stage.querySelectorAll("button,.db-cog,.db-dials,.db-card,.db-foot,.db-tools,.db-top,.db-title,.db-pick,.db-lore")){
        const r=n.getBoundingClientRect();
        if(n.scrollWidth>n.clientWidth+2||n.scrollHeight>n.clientHeight+2||
            r.left<-.5||r.top<-.5||r.right>innerWidth+.5||r.bottom>innerHeight+.5){
          errors.push([i,n.className||n.dataset.lodge,n.scrollWidth-n.clientWidth,
            n.scrollHeight-n.clientHeight,r.top,r.bottom-innerHeight]);
        }
      }
    }
    return {errors,count:samples.length};
  };
}
async function run({open,context,check,shot}){
  await context.route("**/play.js",r=>r.fulfill({contentType:"text/javascript",body:""}));
  const p=await open();await p.evaluate(fixture);
  const issues=[];let total=0;
  for(const [width,height] of [[960,540],[960,600],[1024,768],[1152,648],[1200,702],[1280,720],[1280,1024],[1366,768],[1440,900],[1536,960],[1600,900],[1920,1080],[2560,1080],[2560,1440],[3440,1440],[3840,2160]]){
    await p.setViewportSize({width,height});
    await p.evaluate(()=>document.fonts.ready);
    const {errors,count}=await p.evaluate(()=>window.checkDesk());
    total+=count;
    if(errors.length)issues.push({width,height,n:errors.length,errors:errors.slice(0,3)});
    if(process.argv.includes("--render")&&[960,1536].includes(width)){
      for(const i of [0,3,26,47]){
        await p.evaluate(i=>window.dialSample(i),i);
        await shot(p,width+"-"+height+"-"+i);
      }
    }
    check();
  }
  console.log("Clock bench",total,"views",JSON.stringify(issues).slice(0,1520));
  assert.equal(issues.length,0);
}
desktop("dial-layout",run,{rig:true}).catch(err=>{console.error(err);process.exitCode=1});