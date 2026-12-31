"use strict";
// At a finished home the clockmaker can trace an oath to the real map.
// In the architect's preview, keep the unsaved floor plan on the bench.
const FrostDialDesk=(()=>{
 const C=FrostClockwork,D=FrostDialMotion;
 const marks=[
  "M2 15l5-4 1-8 5 5 6-4-1 8 4 6-8 2-5-3-4 1Zm9-3 1 1 2-1",
  "M2 4l7 3 4 4 9-5-3 7-6 2 1 6-5-2 1-4-6-4z",
  "M8 5h8l1 9 2 3H5l2-3Zm3 0V2h2v3M10 19q2 4 4 0M2 9l3-1m14 0 3 1",
  "M6 22l4-13h4l4 13M5 22h14M8 9V6l4-4 4 4v3zM2 5l4 2m12 0 4-2M9 15h6",
  "M2 15h20l-4 5H7Zm9-12v12M8 5l-5 7h5zm6-1v8h6z",
  "M2 17l6-6 1-5 4-2 8 4-5 1 3 5-5-1-2 4-7 3 2-4Zm13-3v7h7v-7l-3 3z"
 ];
 const key=k=>`<kbd>${k}</kbd>`;
 const btn=(cmd,label,extra="",attrs="")=>`<button type="button" data-lodge="dial-${cmd}" class="${extra}" ${attrs}>${label}</button>`;
 const action=(cmd,text,k,on=false)=>btn(cmd,text+" "+key(k),on?"ld-primary":"");
 const face=i=>`<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"><path d="${marks[i]}"/></svg>`;
 const frame=`<section hidden class="db-stage" role="dialog" aria-modal="true" aria-label="誓石钟坊">
   <div class="db-glass" aria-label="拖动查看钟面，滚轮变焦" tabindex="0"></div>
   <div class="db-tools">
     ${action("home","正面","Home")}
     ${action("light","灯光","L")}
     ${btn("photo","拍照 "+key("F"))}
     ${action("hide","隐藏","H")}
   </div>
   <div class="db-card"></div>
 </section>`;
 const invite=btn("open","誓石钟 "+key("T"),"ld-dial-btn",'title="调校誓石钟 (T)"');
 const signed=n=>n>0?"+"+n:n<0?"−"+-n:"·";
 const keys={1:"E",2:"D","-1":"Q","-2":"A"};
 const control=n=>btn(n>0?"up"+n:"down"+-n,(n<0?"↶":"↷")+" "+key(keys[n]),"db-ratchet",
  `aria-label="第${Math.abs(n)}轮${n<0?"反":"正"}转 (${keys[n]})"`);
 function row(i,m){
   const [a,b]=m.gears[i-1];
   return `<div class="db-cog">${control(-i)}
    <strong>${i===1?"上轮":"下轮"}</strong>
    <span>银 ${signed(a)}</span><span>金 ${signed(b)}</span>${control(i)}</div>`;
 }
 function dials(q){
   const m=q.model,t=q.tray;
   const matches=i=>t.hands[i]===m.target[i];
   const meter=(label,i)=>`<div><span>${label}</span><b class="${matches(i)?"db-fit":""}">${C.mark(t.hands[i])}</b>
     <span aria-label="目标">→</span><strong>${C.mark(m.target[i])}</strong></div>`;
   const note=q.hint?`试按 ${key(keys[q.hint.key])}　·　最少还需 ${q.hint.left} 步`:
     t.turns?"右转按表内刻度走，左转方向相反。":"让两根针同时指向右侧的目标刻度。";
   return `<div class="db-status" aria-live="polite">
    <div class="db-dials">${meter("银针",0)}${meter("金针",1)}</div>
    <p>${note}</p></div>
    <div class="db-wheels">${row(1,m)}${row(2,m)}</div>
    <div class="db-foot">
    ${btn("undo","退一步 "+key("Z"),"",t.history.length?"":"disabled")}
    ${action("again","重置","R")}${action("hint","提示","G",true)}
    </div>`;
 }
 const desk=(s,q)=>{
   const n=C.tally(s), t=q.tray, m=q.model;
   const list=C.models.map((v,i)=>{
     const state=C.running(s,i)?"已修":C.read(s,i)?"可修":"未读";
     return btn("pick"+i,face(i)+`<span>${v.name}</span><small>${state}</small>`,"db-pick",
       `aria-pressed="${q.key===i}" title="${v.name} · ${state} (${i+1})"`);
   }).join("");
   const place=C.stones[q.key];
   const area=FrostReach.regions[FrostReach.biome(place.x,place.z)];
   const heading=`<div class="db-top"><strong>誓石钟坊</strong><span>修复　${n} / 6</span>
      ${action("back","返回","Esc")}</div>
     <div class="db-tabs" aria-label="按数字 1 至 6 或左右方向键换钟">${list}</div>
     <div class="db-title"><h2>${m.name}</h2><span>${area}　·　${place.name}</span></div>`;
   if(!q.known){
     const line=q.edit?"出北门，在旷野地图按 J 看手记。读过誓石后，回家就能打开钟壳。":
       "先到誓石前按 Enter 读刻文。回南堤入室按 T，按刻度校准银针和金针。";
     return heading+`<div class="db-lore"><p>${m.clue}</p><p>${line}</p></div>
       <div class="db-foot">${q.edit?action("back","继续布置","Esc"):action("find","去找誓石","J",true)}</div>`;
   }
   if(!t.solved)return heading+dials(q);
   const repaired=q.flash?(q.flash==="first"?"修复完成":"校准完成")+" · "+t.turns+" 步　":"";
   const story=C.gift(s)?"六钟齐鸣 · 织旗坊「六境」可取归时翼。":m.plate;
   const mount=q.mounted===q.key;
   return heading+`<div class="db-lore"><p>${m.voice}</p><div class="db-found" role="status">${repaired}${story}</div></div>
      <div class="db-foot">
        ${action("pause",q.paused?"启动":"暂停","K")}
        ${action("tempo",q.signal.rate===1?"三倍速":"原速","V")}
        ${action("again","重调","R")}
      </div>
      <div class="db-foot db-affix">
        <small>${mount?"已选此钟":q.edit?"可撤销，保留后核价":"先看图纸，再确认翻新"}</small>
        ${mount?action("back","回屋","Esc",true):action("set","挂到炉上","Enter",true)}
      </div>`;
 };
 const find=(u,c)=>u.root.querySelector('[data-lodge="dial-'+c+'"]');
 function draw(u){
   const q=u.dial,card=u.root.querySelector(".db-card"),stage=u.root.querySelector(".db-stage");
   const focus=card.contains(document.activeElement)&&document.activeElement?.dataset?.lodge;
   stage.classList.toggle("db-empty",!!q.hide);
   if(q.hide){stage.querySelector(".db-glass").focus({preventScroll:true});return;}
   card.innerHTML=desk(u.view.game.s,q);
   if(focus){
     const item=find(u,focus.slice(5));
     (item&&!item.disabled?item:find(u,"pick"+q.key)).focus({preventScroll:true});
   }
 }
 const lim=(v,a,b)=>Math.max(a,Math.min(b,v));
 function grab(u,glass){
   const r=u.render,q=u.dial;
   glass.oncontextmenu=e=>e.preventDefault();
   glass.onpointerdown=e=>{
     if(q.drag)return;
     q.drag={id:e.pointerId,x:e.clientX,y:e.clientY};
     glass.setPointerCapture(e.pointerId);
   };
   glass.onpointermove=e=>{
     const h=q.drag;
     if(!h||h.id!==e.pointerId)return;
     q.orbit=lim(q.orbit+(h.x-e.clientX)*.0075,-.69,.69);
     q.tilt=lim(q.tilt+(e.clientY-h.y)*.004,-.478,.212);
     h.x=e.clientX;h.y=e.clientY;
     r.dirty=true;
   };
   glass.onpointerup=glass.onpointercancel=glass.onlostpointercapture=e=>{
     if(q.drag?.id===e.pointerId)q.drag=null;
   };
   glass.onwheel=e=>{
     e.preventDefault();
     q.zoom=lim(q.zoom*Math.pow(1.106,-Math.sign(e.deltaY)),.841,1.945);
     r.dirty=true;
   };
 }
 const centre=q=>Object.assign(q,{orbit:0,tilt:-.032,zoom:1});
 function enter(u){
   if(u.hand||u.pending||u.contact||u.dial)return;
   const r=u.render, m=r.plan.look[4]-10, s=u.view.game.s;
   const q=D.open(s,m,!!u.view.feedback);
   Object.assign(q,{mounted:m,edit:u.edit,table:r.mode==="table",hide:false});
   centre(q);
   u.dial=q;
   u.keys.clear();
   u.root.classList.add("ld-clock");
   const stage=u.root.querySelector(".db-stage");
   stage.hidden=false;
   grab(u,stage.querySelector(".db-glass"));
   if(q.table) r.modeTo("inside");
   Art.dialView.display(r,q);
   draw(u);
   find(u,"pick"+q.key).focus({preventScroll:true});
 }
 function leave(u){
   const q=u.dial,r=u.render;
   const stage=u.root.querySelector(".db-stage");
   const glass=stage.querySelector(".db-glass");
   if(q.drag&&glass.hasPointerCapture(q.drag.id))glass.releasePointerCapture(q.drag.id);
   for(const k of ["contextmenu","pointerdown","pointermove","pointerup","pointercancel","lostpointercapture","wheel"])glass["on"+k]=null;
   stage.hidden=true;
   u.root.classList.remove("ld-clock");
   u.dial=null;
   u.spring?.dispose();
   u.spring=null;
   Art.dialView.display(r,null);
   // A repaired clock may already be on this wall, including via an
   // imported drawing. Refresh it even when the floor plan stayed put.
   r.apply(r.plan);
   if(q.table)r.modeTo("table");
   u.keys.clear();
 }
 function act(u,id,api){
   const q=u.dial,r=u.render,s=u.view.game.s;
   if(!q){
     if(id==="open"){enter(u);api.sync();}
     return;
   }
   if(id==="photo")return api.photo();
   if(id==="light"){r.light((r.mood+1)%3);return;}
   if(id==="hide"||q.hide&&id==="back"){
     q.hide=!q.hide;
     draw(u);
     if(!q.hide)find(u,"pick"+q.key).focus({preventScroll:true});
     r.dirty=true;
     return;
   }
   if(id==="home"){centre(q);r.dirty=true;return;}
   if(q.hide||q.drag)return;
   if(id==="back"||id==="open"||id==="find"||id==="set"){
     if(id==="find"){
       if(q.edit||q.known||!u.jump)return;
       return u.jump(u.tile.at,"trace",q.key);
     }
     if(id==="set"){
       if(!q.tray.solved||!C.running(s,q.key))return;
       if(q.key!==q.mounted&&!q.edit)return u.jump?.(u.tile.at,"clock",q.key);
     }
     leave(u);
     if(id==="set"&&q.edit&&q.key!==q.mounted)return api.mount(q.key);
     api.sync();
     r.canvas.focus({preventScroll:true});
     return;
   }
   if(id==="next"||id==="prev"||/^pick[0-5]$/.test(id)){
     const index=id==="next"?(q.key+1)%6:id==="prev"?(q.key+5)%6:+id.slice(4);
     if(index!==q.key){
       D.set(s,q,index);
       centre(q);
       Art.dialView.display(r,q);
     }
     draw(u);
     find(u,"pick"+q.key).focus({preventScroll:true});
     return;
   }
   const n={up1:1,down1:-1,up2:2,down2:-2,undo:0}[id];
   if(Number.isInteger(n)){
     if(!D.step(s,q,n))return;
     if(q.flash==="first")u.commit?.();
   }else if(id==="hint"&&q.known&&!q.tray.solved)D.preview(q);
   else if(id==="again")D.again(s,q);
   else if(id==="pause")D.pause(q);
   else if(id==="tempo"&&q.tray.solved)q.signal.rate=4-q.signal.rate;
   else return;
   draw(u);
   r.dirty=true;
 }
 const controls={Escape:"back",KeyT:"open",KeyE:"up1",KeyQ:"down1",KeyD:"up2",KeyA:"down2",KeyR:"again",KeyG:"hint",
   KeyJ:"find",KeyK:"pause",KeyV:"tempo",KeyZ:"undo",KeyL:"light",KeyH:"hide",KeyF:"photo",Home:"home",
   ArrowLeft:"prev",ArrowRight:"next"};
 function press(u,e){
   const k=e.code;
   if(k==="Enter"||k==="NumpadEnter"){
     const b=e.target.closest?.(".db-stage button");
     if(b && e.target.matches(":focus-visible")&&!b.classList.contains("db-pick"))return b.click();
     const q=u.dial;
     return q.tray.solved?"set":q.known?"hint":"find";
   }
   if(/^(Digit|Numpad)[1-6]$/.test(k))return "pick"+(+k.slice(-1)-1);
   return controls[k];
 }
 return {frame,invite,desk,draw,act,press};
})();