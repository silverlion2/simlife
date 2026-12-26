"use strict";
// Keyboard and mouse share a dialogue controller. Its hash belongs to one
// printed set of options. A settlement tick can update goods without
// redirecting a key press to a new action.
const FrostConversation=(()=>{
  const P=FrostParley,F=FrostFaces;
  const key=value=>`<kbd>${value}</kbd>`;
  function create(v,api){
    let request=null,current=null;
    const box=document.getElementById("fireside"),sign=document.getElementById("hail");
    const page=box.querySelector(".talk-page"), controls=box.querySelector(".talk-nav");
    const line=box.querySelector(".talk-speech");
    let refreshing=0;
    function cancel(){
      if(!request)return;
      if(v.game.target===request.goal)v.game.target=null;
      request=null;
    }
    function stop(){
      cancel();
      if(!v.parley)return;
      box.hidden=true;
      box.classList.remove("picture");
      document.getElementById("game").classList.remove("speaking");
      current=null;
      F.stop(v);
      api.exit();
    }
    function render(soft=false){
      const b=v.parley;
      if(!b)return;
      const next=P.card(v.game,b.ui);
      if(!next)return stop();
      const i=b.i;
      const w=P.stories[i],light=v.game.s.neighbors.lamps[i],display=b.exhibit>=0;
      if(display){
        const caption=P.stories[i].tones[light-1];
        Object.assign(next,{
          name:w.lamp,profession:"题灯",chapter:"长街留影",text:"「"+caption+"」",
          foot:FrostNeighbors.residents[i].name+"　·　"+w.engraving[light-1],
          choices:[
            {key:"return",label:"返回交谈"},
            {key:"switch",label:"另一句题字"},
            {key:"portrait",label:"保存灯景"},
          ],
        });
      }
      if(!display&&next.pose==="greet"&&FrostWrit.validName(v.game.s.callSign))
        next.text=v.game.s.callSign+"，"+next.text;
      const story=current?.text!==next.text;
      if(soft&&!story&&current?.hash===next.hash&&current.foot===next.foot)return;
      const focus=document.activeElement?.dataset.answer;
      current=next;
      b.sentence=current.text;b.pose=current.pose;
      if(!soft||story)b.clock=0;
      box.classList.toggle("on-pier",display);
      const petals=[1,2,3].map(k=>`<i class="${next.rank>=k?"filled":""}"></i>`).join("");
      line.innerHTML=`<div class="talk-title">${FrostFolk.avatar(i)}
        <div><strong id="speakerName">${current.name}</strong><small>${current.profession}</small>
         <div class="talk-trust">${petals}${current.level}${current.standing?"　·　值守":""}</div>
        </div></div>
        <div><p id="speakerLine"></p>
        ${current.foot?`<div id="speakerNote">${current.foot}</div>`:""}</div>`;
      line.querySelector("#speakerLine").textContent=current.text;
      page.innerHTML=`<span>${current.chapter}</span>　${current.profession==="题灯"?("已点亮 "+P.count(v.game.s)+" / 6"):"霜港城"}`;
      controls.innerHTML=current.choices.map((q,id)=>`<button type="button" data-answer="${q.key}">${key(id+1)}<span>${q.label}</span></button>`).join("");
      box.querySelector("[data-answer=portrait]").hidden=display;
      const kept=focus&&[...controls.children].find(e=>e.dataset.answer===focus);
      if(!soft||focus&&focus!=="close") (soft&&kept||controls.firstElementChild).focus({preventScroll:true});
    }
    function start(i){
      cancel();
      if(!P.allowed(v.game,i))return;
      const p=F.npc(v,i);
      if(!p)return;
      v.game.target=null;
      if(!v.stroll)v.game.h.angle=Math.atan2(p.position.x-v.game.h.x,p.position.z-v.game.h.z);
      api.clear();
      if(!F.start(v,i))return;
      api.enter();
      document.getElementById("game").classList.add("speaking");
      sign.hidden=true;
      box.hidden=false;
      render();
    }
    function hail(i){
      if(!P.allowed(v.game,i)||v.parley||v.build&&!v.stroll)return false;
      const target=F.npc(v,i);
      if(!target)return false;
      cancel();
      if(v.stroll||Frost.distance(target.position,v.game.h)<=2.71)start(i);
      else{
        api.clear();
        const goal={x:target.position.x,z:target.position.z};
        v.game.click(goal);
        request={i,goal};
      }
      return true;
    }
    function press(){
      if(v.stroll)return hail(v.stroll.interest?.neighbor);
      if(request){cancel();return true;}
      return hail(F.closest(v,6.65));
    }
    function tick(){
      if(!request)return;
      const {i,goal}=request,p=F.npc(v,i)?.position;
      if(!p||!v.game.town||v.build||v.game.target!==goal||v.game.move.x||v.game.move.z){cancel();return;}
      goal.x=p.x;goal.z=p.z;
      if(Frost.distance(p,v.game.h)<2.24)start(i);
    }
    function marker(mouse,hot){
      if(!v.game.town||v.build||v.parley){sign.hidden=true;return;}
      const i=request?request.i:mouse?F.hit(v,mouse.x,mouse.y):-1;
      const near=i<0?F.closest(v,6.65):i;
      const actor=near<0?null:F.npc(v,near);
      if(!actor){sign.hidden=true;return;}
      const p=actor.position;
      let [x,y]=v.project(p,actor.scale.y*1.936);
      y-=11;
      const over=Math.hypot(x-v.w/2,(y-v.h/2)*1.05)<64;
      if(over)x+=x<v.w/2?-78:78;
      if(x<65||x>v.w-64||y<83||y>v.h-145){sign.hidden=true;return;}
      sign.hidden=false;
      const passive=!request&&i<0&&Frost.distance(v.game.h,p)>3.11&&!FrostNeighbors.ready(v.game.s,near);
      const label=FrostNeighbors.residents[near].name;
      const cta=request?"取消":P.badge(v.game.s,near);
      const sig=[near,hot,cta,passive].join(":");
      if(sign.dataset.sig!==sig){
        sign.dataset.sig=sig;
        sign.classList.toggle("far",passive);
        sign.classList.toggle("urgent",FrostNeighbors.ready(v.game.s,near));
        sign.dataset.act="hail:"+near;
        sign.title="与"+label+"交谈　·　"+hot;
        sign.setAttribute("aria-label",request?"取消跟随":sign.title);
        sign.innerHTML=`<i aria-hidden="true"></i><span>${label}</span>${passive?"":`<small>${cta}</small>${key(hot)}`}`;
      }
      sign.style.left=Math.round(x)+"px";sign.style.top=Math.round(y)+"px";
    }
    function scene(id){
      const b=v.parley;
      b.exhibit=id;
      b.zoom=1;b.side=0;b.turn=0;
      F.setup(v,b);
      render();
    }
    function scroll(d){
      const b=v.parley;
      if(!b)return;
      b.zoom=Frost.clamp(b.zoom+Math.sign(d)*.086,.82,1.41);
      F.setup(v,b);
    }
    function capture(){
      const b=v.parley;
      if(!b)return;
      F.draw(v,0);
      const canvas=v.gl.domElement;
      const label=b.exhibit>=0?P.stories[b.i].lamp:FrostNeighbors.residents[b.i].name;
      canvas.toBlob(blob=>{
        if(!blob)return api.say("保存失败，请稍后再试");
        const a=document.createElement("a"),url=URL.createObjectURL(blob);
        a.download="霜港 · "+label+".png";a.href=url;a.click();
        setTimeout(()=>URL.revokeObjectURL(url),1600);
        api.say("已保存「"+label+"」的留影");
      },"image/png");
    }
    function choose(id){
      const b=v.parley;
      if(!b)return;
      if(id==="close"||id==="leave")return stop();
      if(id==="portrait")return capture();
      if(id==="hud"){box.classList.toggle("picture");return;}
      if(id==="return")return scene(-1);
      api.tone();
      if(id==="switch"){b.ui.topic="kindle";return scene(-1);}
      const q=current.choices.find(c=>c.key===id);
      if(!q)return;
      const a=P.answer(v.game,b.ui,q);
      if(!a){
        api.say("情况有变，请看看现在的进展");
        return render();
      }
      if(a.changed){
        v.refreshCity();api.save();
        if(a.paid)api.paid();
      }
      if(a.target){
        const i=b.i;
        stop();
        api.go(a.target,a.origin,i);
        return;
      }
      if(a.key==="inspect")return scene(b.i);
      render();
    }
    function keyboard(e){
      if(!v.parley)return;
      const k=e.code;
      if(k==="Tab"){
        const list=[...controls.querySelectorAll("button"),...box.querySelectorAll(".talk-head button:not([hidden])")];
        const i=list.indexOf(document.activeElement);
        e.preventDefault();
        list[(i+(e.shiftKey?-1:1)+list.length)%list.length]?.focus({preventScroll:true});
        return;
      }
      e.preventDefault();
      if(e.repeat)return;
      if(k==="Escape"&&box.classList.contains("picture"))return choose("hud");
      if(k==="Escape")return choose(v.parley.exhibit>=0?"return":"close");
      if(k==="KeyH")return choose("hud");
      if(k==="F3")return capture();
      if(box.classList.contains("picture"))return;
      if(k==="ArrowUp"||k==="ArrowDown"||k==="ArrowRight"||k==="ArrowLeft"){
        const i=[...controls.children].indexOf(document.activeElement);
        const d=(k==="ArrowLeft"||k==="ArrowUp")?-1:1;
        const n=controls.childElementCount;
        controls.children[(Math.max(0,i)+d+n)%n]?.focus({preventScroll:true});
      }else if(k==="Enter"||k==="Space"||k==="NumpadEnter"){
        choose(document.activeElement?.dataset.answer??current.choices[0].key);
      }else if(/^(Digit|Numpad)[1-4]$/.test(k)){
        const choice=current.choices[Number(k.at(-1))-1];
        if(choice)choose(choice.key);
      }
    }
    function frame(dt){
      const b=v.parley;
      if(!b)return;
      if((refreshing-=dt)<=0){
        refreshing=.23;
        render(true);
      }
      F.draw(v,dt);
    }
    box.addEventListener("wheel",e=>{
      if(!v.parley)return;
      e.preventDefault();scroll(-e.deltaY);
    },{passive:false});
    box.addEventListener("click",e=>{
      if(!v.parley)return;
      e.stopPropagation();
      if(box.classList.contains("picture"))return choose("hud");
      const id=e.target.closest("button")?.dataset.answer;
      if(id)choose(id);
    });
    return {start,hail,press,stop,cancel,tick,marker,frame,keyboard,
      activate:i=>request&&request.i===i?cancel():hail(i)};
  }
  return {create};
})();
