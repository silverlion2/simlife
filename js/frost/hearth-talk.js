"use strict";
// The inspector and the seated resident share one read-only projection.
// Jumping out to a street, studio or deed selects that place and stops
// there. The construction desk still owns every edit and confirmation.
const FrostHearthTalk = (()=>{
  const B=FrostBorough, S=FrostHearthSeat, T=FrostHearthTales;
  const key=k=>`<kbd>${k}</kbd>`;
  const btn=(a,label,c="",tag="")=>`<button type="button" data-lodge="hearth-${a}" class="${c}" ${tag}>${label}</button>`;
  const choice=(u,a)=>u.root.querySelector('[data-lodge="hearth-'+a+'"]');
  const loop=(n,k)=>(n%k+k)%k;
  const icon=`<svg viewBox="0 0 48 54" fill="none" stroke="currentColor" aria-hidden="true">
    <path d="M24 3 43 15v20L24 51 5 35V15zM24 7l15 10v17L24 46 9 34V17z"/>
    <path stroke-width="1.5" d="M12 24 24 14l12 10M15 23v10h5m13-10v10h-5M20 38h8"/>
    <path fill="currentColor" stroke="none" d="M23 33Q18 32 22 26l1 1 1-7 4 8q2 5-3 5l-1-4z"/>
    <path d="M24 0v10m-2-8h4M2 26h9m26 0h9M24 44v10"/>
  </svg>`;
  const frame=`<section class="ht-stage" hidden role="dialog" aria-modal="true" aria-label="炉边拜访">
    <div class="ht-card"></div>
    <div class="ht-tools">
      ${btn("mood","灯光 "+key("L"))}
      <button data-act="paint" aria-keyshortcuts="P">作画 ${key("P")}</button>
      ${btn("photo","拍照 "+key("F"))}
      ${btn("hide","隐藏 "+key("H"))}
    </div>
  </section>`;
  const header=btn("meet","看门牌 "+key("E"),"ht-invite ld-visit");

  function caption(ledger,q){
    const t=ledger.now, story=q.who;
    const name=story?story.name:"等待入住";
    const line=story?story.family+"家　·　"+story.job:"门前留了一份入夜预报";
    const aside=story?t.pop+" 人　·　"+t.roof:t.roof;
    return `<div class="ht-head">${icon}<div><small>南堤　·　${ledger.address}　 ${line}</small>
      <h2>${name}<span>${aside}</span></h2></div>
      ${btn("close","×","ht-close",'title="结束交谈 (Esc)" aria-label="结束交谈"')}</div>`;
  }
  const line=(label,value,warn=false)=>`<div class="ht-line"><span>${label}</span><b${warn?' class="ht-low"':""}>${value}</b></div>`;
  const balance=(now,n)=>now===n?String(now):now+" → "+n;
  const quote=text=>`<p class="ht-quote">${text}</p>`;
  const sub=(a,b)=>`<div class="ht-topic"><strong>${a}</strong><span>${b}</span></div>`;
  const counter=(i,n)=> (i+1)+" / "+n;
  function status(q,ledger){
    const n=ledger.night;
    const issues=ledger.issues;
    const hints=issues.length?issues:ledger.services;
    const i=loop(q.question,hints.length||1);
    const issue=issues[i],provider=!issue&&ledger.services[i];
    const to=issue?.at??provider?.at??ledger.at;
    const title=to===ledger.at?"在街区查看":(provider?"查看"+B.types[provider.k].name:"去查看");
    const site=issue?issue.detail:provider?provider.address+" "+B.types[provider.k].name+
       "　"+provider.cost+" 脚程　"+provider.used+"/"+provider.capacity:"暂时没有入户记录";
    const text=T.news(q.who,ledger,issue);
    const water=n.water?"有水":"未送水", watch=n.watch?"有巡防":"无巡防";
    const body=sub("第 "+n.day+" 夜预报","还差 "+n.turns+" 趟")+
      quote(text)+
      `<div class="ht-lines">
        ${line("晚餐",n.meal,!n.fed)}
        ${line("街坊",water+"　·　"+watch,!n.water)}
        ${line("安居",balance(ledger.now.h,n.h)+"　·　税金 "+n.levy,n.h<ledger.now.h)}
      </div>`+
      `<div class="ht-reason${issue?" ht-low":""}">
        <span>${site}</span>
        ${hints.length>1?btn("next",counter(i,hints.length)+" "+key("Q"),"ht-flip",'aria-label="下一项"'):""}
      </div>`;
    return {text,body,to,action:"street",button:title+" "+B.address(to),steps:hints.length};
  }
  function stories(q,ledger){
    const n=q.stories.length*2;
    const k=loop(q.chapter,n), entry=q.stories[k>>1];
    const text=k%2?entry.reply:entry.text;
    const speaker=q.seat?"炉边闲谈":"门边的信";
    const response=q.seat?["然后呢","再说一件"]:["接着读","读下一页"];
    const body=sub(entry.title,counter(k,n))+
      `<div class="ht-story">${quote("“"+text+"”")}</div>
       <div class="ht-reason">
       <span>${speaker}　·　${q.who.name}</span>${btn("next",response[k%2]+" "+key("Q"),"ht-flip")}
       </div>`;
    return {text,body,to:ledger.at,action:"street",button:"查看自家门前",steps:n};
  }
  function bill(list){return list.map((n,i)=>n?Frost.resources[i]+" "+n:"").filter(Boolean).join("　");}
  function progress(q,ledger){
    const a=ledger.now,b=ledger.upgrade;
    const trade=["未定业","工匠户","商户"][a.permit];
    const role=["初次扩建可选工匠户或商户。","工匠户每扩建一级可多派一名劳工。","商户每扩建一级可多缴两枚金币。"][a.permit];
    const text=(b?b.ready?"扩建的条件都齐了。":a.h<b.standing?"再添 "+(b.standing-a.h)+" 点安居，就达到下一级的入住要求了。":"安居已经够了，再核对一下议事厅和工料。":"这已经是最高级的行会府邸了。")+
        (!b||a.permit?"":"首份契约会一直跟着这户人家。");
    let body=sub(b?"扩建为"+b.roof:a.roof,trade+" · "+a.level+" 级")+quote(text);
    if(b){
      const more=b.short.some(Boolean)?"尚缺 "+bill(b.short):b.reason||"可在街区核对后施工";
      body+=`<div class="ht-lines">
        ${line("安居",a.h+" / "+b.standing,a.h<b.standing)}
        ${line("议事厅","需 "+b.hall+" 级")}
        ${line("工料",bill(b.cost))}
      </div><div class="ht-reason${b.reason?" ht-low":""}">${more}</div>`;
    }else body+=`<div class="ht-lines">
      ${line("安居",balance(a.h,ledger.night.h))}
      ${line("住户",a.pop+" 人")}
      ${line("税金","预计 "+ledger.night.levy)}
      </div>`;
    return {text,body:body+`<div class="ht-feedback">${role}</div>`,to:ledger.at,action:"advance",
      button:b?"查看扩建":"查看房契",steps:0};
  }
  function notice(q){
    if(q.seat)return "";
    if(!q.who)return "安居大于零才会入住。等新的一夜结算后再来看看。";
    return "屋里没留座。摆把椅子，前面空出一格，下次就能当面交谈。";
  }
  function page(q){
    const ledger=q.ledger;
    const labels=q.who?["问起居",q.seat?"听故事":"读家书","看房契"]:["看起居",null,"看房契"];
    const tabs=labels.map((label,i)=>label?btn("tab"+i,key(i+1)+" "+label,"",'aria-pressed="'+(i===q.page)+'"'):"").join("");
    const sheet=[status,stories,progress][q.page](q,ledger);
    const reason=q.page!==2?notice(q):"";
    const result=caption(ledger,q)+
     `<nav class="ht-tabs" aria-label="话题">${tabs}</nav>
      <div class="ht-main" aria-live="polite">${sheet.body}
        ${reason?`<div class="ht-feedback">${reason}</div>`:""}
      </div>
      <div class="ht-bottom">
        ${btn("edit","改陈设 "+key("N"))}
        ${btn("jump",sheet.button+" "+key("J"),"ld-primary")}
      </div>`;
    return {...sheet,result};
  }
  function configure(u){
    const t=u.view.game.s.civic.south?.tiles.find(t=>t.at===u.tile.at)||u.tile;
    const who=B.population(t)?T.resident(t):null;
    const seat=who?S.choose(u.render.plan):null;
    u.household={who,seat,t};
    Art.hearthScene.welcome(u.render,who,seat);
    const r=u.render;
    if(r.feet&&!S.walkable(r.plan,seat,r.feet.x,r.feet.z))r.reset();
    const invite=choice(u,"meet");
    invite.innerHTML=(seat?"和"+who.name+"交谈":who?"读家书":"看门牌")+" "+key("E");
    invite.title=seat?"查看起居、故事与扩建条件":"查看入夜预报和扩建条件";
  }
  function print(u,sound=true,first=false){
    const q=u.contact,focus=document.activeElement?.dataset?.lodge;
    q.sheet=page(q);
    const card=u.root.querySelector(".ht-card");
    if(q.html!==q.sheet.result){
      card.innerHTML=q.sheet.result;
      q.html=q.sheet.result;
      if(!first&&focus?.startsWith("hearth-")){
        const id=focus.startsWith("hearth-tab")?"tab"+q.page:focus.slice(7);
        choice(u,id)?.focus({preventScroll:true});
      }
      if(sound)u.render.pageTurn++;
    }
    if(sound)Art.hearthScene.say(u.render,q.sheet.text,first);
  }
  function read(u){
    const s=u.view.game.s;
    return FrostHearthLedger.read(s,Frost.route(s),u.tile.at);
  }
  function stamp(u){
    const s=u.view.game.s,c=s.civic;
    return [c.day,c.tick,c.south?.revision,u.household.t.h,u.household.t.risk,...s.stock].join("/");
  }
  function refresh(u){
    if(u.edit)return;
    if(!!u.household.who!==!!B.population(u.household.t)){
      if(u.contact)dismiss(u);
      configure(u);
      u.messageTime=3.5;
      u.root.querySelector(".ld-pointer-note").textContent=u.household.who?"新的一夜，住户搬进来了。":"这一户已经搬离，按 E 查看门牌。";
    }
    if(!u.contact)return;
    const q=u.contact,rev=stamp(u);
    if(q.rev===rev)return;
    q.rev=rev;
    const next=read(u);
    if(!next)return dismiss(u);
    q.ledger=next;
    print(u,false);
  }
  function mode(u){
    const talk=!!u.contact,portrait=talk&&u.contact.hide;
    u.render.dialogue=talk;
    u.render.portrait=portrait;
    u.root.classList.toggle("ld-chat",talk);
    u.root.querySelector(":scope > main").inert=talk;
    u.root.querySelector(".ht-stage").hidden=!talk||portrait;
    u.render.shadow=u.render.dirty=true;
  }
  function begin(u){
    if(u.edit||u.contact||u.hand||u.pending)return;
    const ledger=read(u);
    if(!ledger)return;
    refresh(u);
    u.keys.clear();
    const {who,seat}=u.household;
    u.contact={ledger,who,seat,rev:stamp(u),chapter:0,page:0,question:0,hide:false,
       stories:who?T.tales(u.view.game.s,u.tile,u.render.plan):[]};
    mode(u);
    print(u,true,true);
    choice(u,"tab0").focus({preventScroll:true});
  }
  function dismiss(u){
    u.contact=null;
    u.keys.clear();
    mode(u);
    u.render.canvas.focus({preventScroll:true});
  }
  function act(u,id){
    if(id==="meet")return begin(u);
    const q=u.contact;
    if(!q)return;
    if(id==="close"&&!q.hide)return dismiss(u);
    if(id==="close"||id==="hide"){
      q.hide=!q.hide;
      mode(u);
      if(!q.hide)choice(u,"tab"+q.page).focus({preventScroll:true});
      return;
    }
    if(q.hide)return;
    if(id==="edit"||id==="jump"){
      const a=q.sheet;
      u.jump?.(id==="edit"?u.tile.at:a.to, id==="edit"?"edit":a.action);
      return;
    }
    if(id==="next"||id==="prev"){
      if(q.sheet.steps<2)return;
      q[q.page===1?"chapter":"question"]+=id==="next"?1:-1;
    }else if(id==="left"||id==="right"){
      const d=id==="left"?-1:1;
      do{q.page=loop(q.page+d,3);}while(q.page===1&&!q.who);
    }else if(/^tab[012]$/.test(id)){
      if(id==="tab1"&&!q.who)return;
      q.page=+id[3];
    }else return;
    print(u);
  }
  const commands={KeyE:"close",Escape:"close",KeyH:"hide",Digit1:"tab0",Digit2:"tab1",Digit3:"tab2",ArrowLeft:"left",
    ArrowRight:"right",ArrowUp:"prev",ArrowDown:"next",KeyQ:"next",KeyN:"edit",KeyJ:"jump"};
  function press(u,e){
    if(e.code==="Enter"||e.code==="NumpadEnter"){
      const b=e.target.closest?.(".ht-stage button");
      if(b)b.click();
      return;
    }
    if(e.code==="KeyL"||e.code==="KeyF")return false;
    act(u,commands[e.code]);
  }
  return {frame,header,configure,begin,act,press,refresh,page};
})();
