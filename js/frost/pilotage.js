"use strict";
// One active voyage, one renderer and one save owner. The menu pauses
// navigation but the company's expedition advances on the campaign clock.
const FrostPilotage=(()=>{
  const S=FrostSeaway,L=FrostLatitude,N=FrostHelm,P=FrostBinnacle;
  const {clamp}=FrostLeadline;
  const {min,max,sqrt,PI}=Math;
  const orders={KeyQ:"bell",KeyX:"call",ShiftLeft:"trim"};
  const steering=["KeyW","KeyS","KeyA","KeyD","Space","KeyJ","ArrowUp","ArrowDown","ArrowLeft","ArrowRight"];
  const moving=["brake","fire","trim","bell","call"];
  function create(game,view,box,options){
    const s=game.s,held=new Set(),u=L.fresh(s,options.initial);
    // The home port still holds the ship we left at the berth. A free
    // refit or a newly earned pair of lights can change its silhouette.
    const berth=s.saga.ship?Art.crosswind.colors(s):null;
    const {hot}=options;
    const abort=new AbortController();
    const bind=(node,name,handler,opts={})=>node.addEventListener(name,handler,{signal:abort.signal,...opts});
    const one=q=>box.querySelector(q);
    let r=null,v=null,dial=null,mode="",prior="",sound=null,paid=null;
    let drag=null,point=null,pressed=null,ended=false,ready=false;
    let saving=false,width=0,height=0,quality=0,dirty=true,pending=0,displayScale=1;
    const fire=()=>held.has("KeyJ")||pressed==="fire"||!!point;
    const axis=(a,b)=>Number(held.has(a)||held.has(b));
    function input(){
      return {gas:axis("KeyW","ArrowUp")-axis("KeyS","ArrowDown"),
        rudder:axis("KeyD","ArrowRight")-axis("KeyA","ArrowLeft"),
        brake:held.has("Space")||pressed==="brake",
        fire:fire(),aim:point&&v.point(point.x,point.y)};
    }
    function snap(){
      if(!r||mode!=="photo"||saving)return;
      const name="霜港-"+S.routes[r.chapter].name+"-"+r.ticks+".png";
      const button=one('[data-sail="capture"]'),from=v;
      if(!button)return;
      button.disabled=saving=true;
      resolution(true);
      v.render(0,true,true);
      view.gl.domElement.toBlob(blob=>{
        button.disabled=saving=false;
        if(!blob||ended||from!==v)return;
        const a=document.createElement("a"),url=URL.createObjectURL(blob);
        a.href=url;a.download=name;a.click();
        button.textContent="已导出　"+name;
        setTimeout(()=>URL.revokeObjectURL(url),30000);
      },"image/png");
    }
    function silence(){
      held.clear();drag=null;point=null;pressed=null;
      sound?.stop();sound=null;
    }
    function reset(){
      silence();
      view.clearStudio();
      if(v){
        v.free();
        view.resize();
      }
      r=v=dial=paid=null;
      mode=prior="";dirty=true;ready=false;pending=0;
      if(!ended)box.focus({preventScroll:true});
    }
    function stop(where){
      if(ended)return;
      ended=true;
      abort.abort();reset();
      box.innerHTML="";
      box.hidden=true;
      delete box.dataset.scene;delete box.dataset.nav;
      const returning=berth&&Art.crosswind.colors(s);
      const refreshShip=!!returning&&(returning.proa!==berth.proa||returning.lamp!==berth.lamp);
      options.done(where,refreshShip,u.chapter);
    }
    function table(tab=u.tab,focus="",note=""){
      reset();
      u.tab=tab;
      box.dataset.scene="chart";
      delete box.dataset.nav;
      box.innerHTML=L.page(s,u,hot);
      if(tab==="hull"){
        const a=s.saga;
        view.preview(one("#pilot-sculpt"),{ship:a.ship||1,flag:a.ship?a.flag:2,crest:a.ship?a.crest:0,proa:u.plan});
      }
      if(note)notice(note);
      if(focus)one('[data-sail="'+focus+'"]:not([disabled])')?.focus({preventScroll:true});
    }
    function notice(t){
      const alert=one(".pl-feedback")||document.createElement("output");
      alert.className="pl-feedback";alert.setAttribute("role","status");alert.textContent=t;
      if(r)alert.classList.add("at-sea");
      box.appendChild(alert);
      setTimeout(()=>{if(alert.textContent===t)alert.remove();},4500);
    }
    function checkpoint(){
      const saved=options.save();
      if(!saved&&!ended)notice("本机存储不可用，请回港后导出存档。");
      return saved;
    }
    function confirm(){
      if(!s.pilot.moored||u.chapter!==6)return;
      u.tab="release";
      const t=document.createElement("div");
      t.className="pl-confirm";
      t.innerHTML=`<section class="pn-box pn-pause" role="alertdialog" aria-modal="true">
        <h2>收起跳板？</h2><p>沉锚号将驶离。此次靠舷的航时与漂瓶不会计入成绩，再次登舰需要重新出海。</p>
        ${L.btn("keep","保留靠舷点　"+L.key("Esc"),"pl-main")}</section>`;
      t.firstChild.insertAdjacentHTML("beforeend",L.btn("release","放弃本次靠舷"));
      one(".pl-book").inert=true;box.appendChild(t);
      one('[data-sail="keep"]').focus({preventScroll:true});
    }
    function book(a,n,focus){
      const total=S.routes.length;
      if(u.tab==="release"){
        if(a==="keep")table("map","board");
        else if(a==="release"&&S.release(game)){
          u.rank=1;table("map","","跳板已收起，可以重新出航。");checkpoint();
        }
        return;
      }
      if(["map","hull","crew"].includes(a))return table(a,focus);
      if(a==="close")return stop("");
      if(a==="company")return stop("party");
      if(a==="dock")return stop("ship");
      if(a==="read"&&s.pilot.wins[u.chapter][0]){
        u.recount=!u.recount;return table("map",focus);
      }
      if(a==="select"&&Number.isInteger(n)&&n>=0&&n<total){
        if(u.chapter!==n){
          u.chapter=n;u.rank=n===S.last?s.pilot.moored?.rank||1:1;u.recount=false;
        }
        return table("map",focus);
      }
      if(a==="rank"&&[1,2,3].includes(n)){
        if(u.chapter===6&&s.pilot.moored&&s.pilot.moored.rank!==n)return;
        u.rank=n;return table("map",focus);
      }
      if(a==="abandon")return confirm();
      if(a==="board"&&u.chapter===6&&s.pilot.moored&&u.rank===s.pilot.moored.rank)return stop("board");
      if(a==="sail"){
        if(S.can(s,u.chapter,u.rank))return begin();
        return notice(S.need(s,u.chapter,u.rank));
      }
      if(u.tab!=="hull")return;
      if(a==="figure"&&S.heads[n]){
        u.plan=n;return table("hull",focus||"figure:"+n);
      }
      if(a==="fit"&&S.fit(game,u.plan)){
        table("hull","figure:"+u.plan,S.heads[u.plan].name+" 已装上船首");
        checkpoint();return;
      }
      if(a==="zoom")view.inspection?.magnify(n);
      if(a==="turn")view.inspection?.turn(n*PI/4);
    }
    function begin(){
      const next=N.create(game,u.chapter,u.rank);
      if(!next)return;
      reset();r=next;
      quality=view.gl.getPixelRatio();
      width=view.w;height=view.h;displayScale=view.uiScale;
      v=Art.azimuth.create(view,r);
      box.dataset.scene="sea";
      dial=P.create(box,r,view,v,hot);
      show("start");
    }
    function show(id){
      if(!r||!dial)return;
      silence();
      if(mode==="photo"&&id!=="photo")v.photo(false);
      if(id==="photo"&&mode!=="photo")v.photo(true);
      if(id==="photo"||mode==="photo"||id==="start"||mode==="start")dirty=true;
      mode=id;
      dial.show(id,paid);
      if(!id&&!N.finished(r)){
        sound=options.audio?.();
      }
      if(id==="wide")dial.paint(0,input());
    }
    function result(){
      if(mode==="report")return;
      if(r.won&&!r.paid)paid=S.dock(game,r);
      show("report");
      if(r.won){
        u.recount=true;
        checkpoint();
      }
    }
    function order(id){
      if(!N.order(r,id)){
        if(id==="call"&&!r.signal&&r.crew.route===1)dial.tell("52 米内没有可见目标");
        return;
      }
      dirty=true;
    }
    function resume(){
      const from=prior;
      prior="";
      show(from);
    }
    function action(a,n,focus){
      if(ended)return;
      if(!r)return book(a,n,focus);
      if(mode==="report"){
        if(a==="next"){
          u.chapter=min(u.chapter+1,S.last);u.recount=false;
          u.rank=u.chapter===S.last?s.pilot.moored?.rank||1:1;
          return table("map");
        }
        if(a==="board"&&s.pilot.moored)return stop("board");
        if(a==="close")return stop("");
        if(a==="map")return table("map");
        if(a==="retry"&&paid?.moored!==true)return begin();
        return;
      }
      if(a==="resume")return resume();
      if(a==="map"&&mode==="pause")return table("map");
      if(a==="retry"&&mode==="pause")return begin();
      if(a==="pause"){prior="";return show("pause");}
      if(["wide","photo","guide"].includes(a)){
        if(mode===a)return resume();
        if(!["wide","photo","guide"].includes(mode))prior=mode;
        return show(a);
      }
      if(mode==="photo"&&a==="capture")return snap();
      if(mode&&mode!=="start")return;
      if(a==="mode"){
        const title=v.mode();
        dirty=true;dial.tell(title+"视角",1.07);
        return;
      }
      if(a==="pip")return dial.pip();
      if(!moving.includes(a))return;
      if(mode==="start")show("");
      if(a==="brake"||a==="fire"){
        pressed=a;pending=.143;
      }else order(a);
    }
    function click(e){
      const button=e.target.closest("button[data-sail]");
      if(!button||button.disabled||!box.contains(button))return;
      const command=button.dataset.sail;
      if(e.detail>0&&["brake","fire"].includes(command))return;
      const [a,arg]=command.split(":");
      action(a,Number(arg),e.detail?null:command);
    }

    function resolution(fine){
      if(width!==view.w||height!==view.h||displayScale!==view.uiScale){
        width=view.w;height=view.h;displayScale=view.uiScale;
        if(!width||!height)return;
        quality=view.gl.getPixelRatio();
      }
      const cost=view.software&&!fine?(view.quality==="fine"?979000:view.quality==="fast"?337000:592000):Infinity;
      // Photos get the full desktop viewport and a minimum 1920px long
      // edge on conventional screens, even if the sea uses a faster tier.
      const scale=fine?min(sqrt(4147200/(width*height)),max(1,quality,1920/width)):
        min(quality,sqrt(cost/(width*height)));
      if(view.gl.getPixelRatio()!==scale)view.gl.setPixelRatio(scale);
    }
    function draw(dt){
      if(!r||ended)return;
      const resized=view.w!==width||view.h!==height||displayScale!==view.uiScale;
      if(resized)dirty=true;
      if(mode&&!dirty)return;
      const i=input();
      const span=ready&&!mode?dt:0;
      if(!mode){
        N.advance(r,span,i);
        if(pending&&span>0){
          pending=max(0,pending-span);
          if(!pending)pressed=null;
        }
        const batch=N.drain(r);
        if(batch.length){
          v.effects(batch);
          for(const e of batch){
            sound?.play(e,r.boat,v.cam);
            dial.event(e);
          }
        }
        if(span>0)sound?.sea(r.boat,v.cam,span,r.map.storm?1:0);
      }
      const full=mode==="photo";
      resolution(full);
      v.render(span,full,full);
      ready=true;dirty=false;
      if(N.finished(r))return result();
      dial.paint(span,i);
    }
    function down(e){
      if(!r||!ready||ended||e.target.closest("button, .pn-pano")){
        const id=e.target.closest("button")?.dataset.sail;
        if(r&&!mode&&e.button===0&&(id==="fire"||id==="brake")){
          e.target.closest("button").setPointerCapture(e.pointerId);
          pending=0;pressed=id;
        }
        return;
      }
      const fromRose=!!e.target.closest(".pn-rose canvas");
      if(!fromRose) e=FrostViewport.pointer(view,e);
      if(mode==="photo"||(!mode&&e.button===1)){
        if(mode==="photo"&&e.target.closest(".pn-lens"))return;
        e.preventDefault();box.setPointerCapture(e.pointerId);
        drag={x:e.clientX,y:e.clientY,id:e.pointerId};return;
      }
      if(mode&&mode!=="start"&&mode!=="wide")return;
      if(mode==="wide"&&!fromRose)return;
      if(e.button===0){
        const p=fromRose?dial.where(e):v.point(e.clientX,e.clientY);
        if(p){
          if(mode){prior="";show("");}
          N.order(r,"point",p);
          box.focus({preventScroll:true});
        }
      }else if(e.button===2&&!fromRose){
        if(mode==="start")show("");
        e.preventDefault();box.setPointerCapture(e.pointerId);
        point={x:e.clientX,y:e.clientY};
      }
    }
    function move(e){
      if(point||drag)e=FrostViewport.pointer(view,e);
      if(point){point.x=e.clientX;point.y=e.clientY;}
      if(drag&&drag.id===e.pointerId){
        v.drag(e.clientX-drag.x,e.clientY-drag.y);
        drag.x=e.clientX;drag.y=e.clientY;dirty=true;
      }
    }
    function up(e){
      if(e.type==="pointercancel"||!e.buttons){
        drag=point=pressed=null;pending=0;
        return;
      }
      if(drag&&drag.id===e.pointerId&&!(e.buttons&5))drag=null;
      if(!(e.buttons&2))point=null;
      if(!(e.buttons&1))pressed=null;
    }
    function key(e,isDown){
      if(ended)return;
      const raw=e.code,k=options.logical(raw);
      if(!isDown){held.delete(k);return;}
      if(e.defaultPrevented||e.altKey||e.ctrlKey||e.metaKey||raw==="Tab")return;
      const go=raw==="Enter"||raw==="NumpadEnter";
      const back=raw==="Escape";
      if((go||raw==="Space")&&e.target.closest?.("button[data-sail]")&&(!r||mode)&&!e.repeat)return;
      if(!r){
        if(e.target.id==="pilot-sculpt"&&!back&&!go&&raw!=="F1")return;
        e.preventDefault();
        if(u.tab==="release"){
          if(back||go)book("keep");
          return;
        }
        if(raw==="F1"&&!e.repeat)return table(u.tab==="crew"?"map":"crew");
        if(back||k==="KeyX"){
          if(!e.repeat)return u.tab==="map"||k==="KeyX"?stop(""):table("map");
          return;
        }
        if(u.tab==="map"){
          const n=({ArrowLeft:-1,ArrowRight:1})[k];
          if(n)return book("select",(u.chapter+7+n)%7);
          if(k==="ArrowUp"||k==="ArrowDown")return book("rank",clamp(u.rank+(k==="ArrowUp"?1:-1),1,3));
          if(go&&!e.repeat)return book(s.pilot.moored&&u.chapter===S.last?"board":"sail");
        }
        if(u.tab==="hull"&&(k==="ArrowLeft"||k==="ArrowRight"))return book("figure",(u.plan+(k==="ArrowLeft"?3:1))%4);
        return;
      }
      e.preventDefault();
      if(mode==="report"){
        if(e.repeat)return;
        if(back)return table("map");
        if(go)action(!paid?"retry":paid.moored?"board":r.chapter<S.last?"next":"map");
        return;
      }
      if(back||raw==="KeyT"){
        if(!e.repeat)action(mode&&mode!=="start"?"resume":"pause");
        return;
      }
      if(["F1","F3","KeyM"].includes(raw)){
        if(!e.repeat)action(({F1:"guide",F3:"photo",KeyM:"wide"})[raw]);
        return;
      }
      if(go){
        if(!e.repeat&&mode)action(mode==="photo"?"capture":"resume");
        return;
      }
      if(mode==="photo"){
        const x=({ArrowLeft:-1,ArrowRight:1})[k]||0,y=({ArrowUp:-1,ArrowDown:1})[k]||0;
        if(x||y){v.drag(x*6,y*6);dirty=true;}
        return;
      }
      if(mode&&mode!=="start")return;
      if(raw==="F2"){
        if(!e.repeat)action("mode");
        return;
      }
      if(e.repeat)return;
      if(orders[k])return action(orders[k]);
      if(!steering.includes(k))return;
      if(mode==="start")show("");
      held.add(k);
    }
    function wheel(e){
      if(!r||!["","photo","start"].includes(mode))return;
      e.preventDefault();e.stopPropagation();
      v.wheel(Math.sign(e.deltaY));dirty=true;
    }
    function blur(){
      silence();
      if(r&&!mode){prior="";show("pause");}
    }
    bind(box,"pointerdown",down);bind(box,"pointermove",move);
    bind(window,"pointerup",up);bind(window,"pointercancel",up);
    bind(box,"wheel",wheel,{passive:false});
    bind(box,"contextmenu",e=>e.preventDefault());
    box.hidden=false;
    table();
    return {draw,key,click,blur,stop};
  }
  return {create};
})();
