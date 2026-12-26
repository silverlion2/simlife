"use strict";
const FrostDepot=(()=>{
  const R=FrostPostroad,C=FrostCaravan,W=FrostWayline;
  const state=()=>({zone:0,rank:1,tab:0,bay:0,angle:-.717,pitch:.39,zoom:1.09});
  const distance=(i)=>{
    const m=W.make(i);
    const paths=[[0,0],[0,1],[1,0],[1,1]].map(choice=>
      Math.round([0,1,2,3,4,5].reduce((d,k)=>d+W.road(m,k,choice).total,0)-7.35));
    return Math.min(...paths)+"–"+Math.max(...paths)+" 米";
  };
  const legs=R.districts.map((_,i)=>distance(i));
  const pct=n=>Math.round(n*100)+"%";
  const watch=seconds=>Math.floor(seconds/60)+" 分 "+Math.floor(seconds%60)+" 秒";
  const blocked=(s,i)=>i&&!s.road.wins[i-1]?"先向"+R.districts[i-1].town+"送达第一车货":
    !s.wins[i]?"先通关「"+Frost.zones[i].name+"」":"";
  function open(g,u,id=-1){
    const q=g.s.road;
    const candidate=R.districts.findIndex((_,i)=>R.available(g.s,i)&&!q.wins[i]);
    const i=R.districts[id]?id:(q.journey?.zone??(candidate>=0?candidate:0));
    u.tab=0;u.zone=i;u.bay=q.bay;
    u.rank=q.journey?.zone===i?q.journey.rank:1;
  }
  const emblem=(i)=>`<span class="post-art post-${i}" aria-hidden="true"></span>`;
  const rivet=`<svg class="post-rivet" viewBox="-13 -13 26 26" aria-hidden="true"><path fill="#39291e" stroke="#dba76c" stroke-width="2" d="M0 -11 10 -5 10 5 0 11 -10 5 -10 -5Z"/><path fill="#ffc475" d="M0 -8 7 -4 7 3 0 0 -7 3 -7 -4Z"/><circle r="4.2" fill="#916033" stroke="#ffe2a5"/></svg>`;
  const plate=(n)=>rivet+"铆钉 "+n;
  function artTabs(g,u,btn){
    const q=g.s.road;
    return `<nav class="post-tabs">
      ${["驿站委托","灯车工坊","来信与勋记"].map((t,i)=>btn("postTab:"+i,t,u.tab===i?"active":"")).join("")}
      ${btn("postDevice:"+u.zone,"随身机关　›")}
      <span>${plate(q.rivets)}</span></nav>`;
  }
  function list(g,u,btn){
    const q=g.s.road;
    return `<nav class="post-districts" aria-label="目的地">${R.districts.map((d,i)=>{
      const focus=u.zone===i, locked=!!blocked(g.s,i);
      const under=q.journey?.zone===i;
      const state=under?"途中":locked?"未通":q.wins[i]?"送达 "+q.wins[i]+" 次":"可启程";
      return btn("postRegion:"+i,emblem(i)+
        `<span class="post-where"><strong>${d.name}</strong><span>${d.town}　·　${state}</span></span>`,
        "post-place"+(focus?" current":"")+(locked?" sealed":""));
    }).join("")}</nav>`;
  }
  function contract(g,u,btn){
    const q=g.s.road, i=u.zone,j=q.journey,d=R.districts[i],spec=R.specs(g);
    const need=blocked(g.s,i);
    const difficulty=R.grades.map((t,k)=>btn("postGrade:"+(k+1),["Ⅰ","Ⅱ","Ⅲ"][k]+" "+t,u.rank===k+1?"active":"",!!j||!R.available(g.s,i,k+1))).join("");
    const msg=need || (u.rank===3
      ?"弩箭连发 · 拦截时间 0.78 秒，建议先升级车甲"
      :u.rank===2?"多出一名斧手或异兽，先护住灯车":q.tier[i]>=1?"晴行已通，试试另一条岔路":"交货后解锁更高阶位");
    const reward=FrostGadgets.types[i].name;
    const resume=j&&j.zone===i;
    const finish=resume?"从"+C.stampName(j)+"续行":j?"查看在途委托":need?"前往秘境之门":"装车启程";
    const launch=resume?"postResume":j?"postRegion:"+j.zone:need?"postGate":"postEnter";
    return `<article class="post-letter" style="--ink:${d.color}">
      <div class="post-salute"><span>${d.sender} 寄自 ${d.town}</span><span>${legs[i]}</span></div>
      <h2>送往${d.town}的${d.parcel}</h2><p>${d.text}</p>
      <div class="post-pay"><div><span>守关者</span> ${d.chief}　·　${d.weather}</div>
      <div><span>委托酬劳</span> ${plate("≥ "+(8+2*i+5*(u.rank-1)))}　魂核 × ${(i+3)*u.rank}</div>
      <div><span>${q.wins[i]?"已获图纸":"首送图纸"}</span> ${btn("postDevice:"+i,reward+"　›","post-to-device")}</div></div>
      ${resume?`<div class="post-check"><b>停靠在 ${C.stampName(j)}</b><small>第 ${j.rank} 阶　耐久 ${pct(j.condition/1000)}　修理件 ${j.kits}</small></div>`:
        `<div class="post-rank">${difficulty}</div><small class="post-reason">${msg}</small>`}
      <div class="post-equip">${R.bays[q.bay][0]}　耐久 ${spec.max}　修理件 ${resume?j.kits:spec.kits}　${spec.crew?"远征补给 Lv."+spec.crew:"无远征补给"}</div>
      <div class="post-buttons">${resume?btn("postDrop","撤回委托"):btn("postTab:1","整备灯车")}${btn(launch,finish,"primary")}</div>
    </article>`;
  }
  function letter(g,u,btn){
    const q=g.s.road,i=u.zone,d=R.districts[i];
    if(!q.wins[i])return `<article class="post-letter" style="--ink:${d.color}">
      <span class="post-wax">封</span><h2>${d.town}的信箱</h2><p>灯车还未抵达，邮袋是空的。第一趟货物送到后，${d.sender.split("　")[1]}会托车夫捎回一封信。</p>
      ${btn("postTab:0","查看委托","primary")}</article>`;
    const traveled=[[0,0],[0,1],[1,0],[1,1]].map(choice=>{
      const done=q.paths[i]&R.mask(choice);
      return `<span class="${done?"done":""}">${done?"◆":"◇"}　${R.options[0][choice[0]][0]} · ${R.options[1][choice[1]][0]}</span>`;
    }).join("");
    return `<article class="post-letter post-ink" style="--ink:${d.color}">
      <div class="post-salute"><span>北路邮记　·　${d.town}</span><span>第 ${i+1} 封</span></div>
      <h2>致霜港的守灯人</h2>
      <p>${d.letter}</p><p class="post-pen">${d.sender}</p>
      <div class="post-stamps">${traveled}</div>
      <small>最佳车况 ${pct(q.finest[i]/1000)}　·　最快 ${watch(q.record[i]/100)}<br>救下 ${q.rescues[i]} 人　·　最高通行 ${R.grades[q.tier[i]-1]}</small>
      ${btn("postTab:0","回到委托")}</article>`;
  }
  function works(g,u,btn,pay){
    const q=g.s.road,bay=u.bay,yes=R.bayOpen(q,bay),spec=R.specs(g);
    const equipped=q.bay===bay,locked=!!q.journey;
    const desc=[
      "耐久上限增加 51，减伤再提高 3.4 个百分点",
      "车速增加 0.45 米/秒，维修间隔缩短 1.6 秒",
      "每次多维修 5.5% 耐久，炮击间隔缩短 0.23 秒"
    ];
    const rows=q.levels.map((lvl,i)=>{
      const price=R.cost(g.s,i);
      const poor=price&&(q.rivets<price.rivets||price.materials.some((n,k)=>n>g.s.stock[k]));
      return `<div class="post-part"><div><h3>${R.levels[i]} <span>${lvl}/3</span></h3>
        <small>${desc[i]}</small>
        ${price?`<span class="post-cost"><span class="${q.rivets<price.rivets?"warning":""}">${plate(price.rivets)}</span>　${pay(price.materials)}</span>`:""}</div>
        ${btn("postUpgrade:"+i,price?"改装":"完成",price?"primary":"",locked||!price||poor)}</div>`;
    }).join("");
    return `<div class="post-shipyard">
      <div class="post-workbench">
        <div class="post-rank">${R.bays.map((b,i)=>btn("postBay:"+i,b[0]+(q.bay===i?" ✓":""),i===bay?"active":"")).join("")}</div>
        <div class="post-model"><div class="post-halo"></div>
          <canvas id="coach" width="832" height="584" tabindex="0" aria-label="灯车模型，可拖动或按左右方向键旋转"></canvas>
          <span>${equipped?"当前车厢":"预览"}</span>
          <div>${btn("postDemo","试车")}</div></div>
        <small>${R.bays[bay][1]}</small>
        ${btn("postEquip",equipped?"已装配":!yes?R.districts[bay-1].name+"送达后解锁":locked?"运送中，无法换舱":"装配"+R.bays[bay][0],"post-fit",equipped||locked||!yes)}
      </div>
      <article class="post-kit">
        <div class="post-specs"><span>耐久 <b>${spec.max}</b></span><span>车速 <b>${spec.speed.toFixed(2)}</b></span><span>单次维修 <b>${pct(spec.repair)}</b></span></div>
        ${rows}
        <small>${locked?"灯车正在路上。送达或撤回委托后可改装。":"每级铁匠铺增加 8 耐久，每级伐木场增加 0.1 米车速，分别计至 6 级和 4 级。"}</small>
      </article></div>`;
  }
  function panel(g,view,u,{title,btn,pay}){
    const yard=u.tab===1;
    const content=yard?works(g,u,btn,pay):
      `<div class="post-orders">${list(g,u,btn)}${u.tab===2?letter(g,u,btn):contract(g,u,btn)}</div>`;
    title("北境驿路",artTabs(g,u,btn)+content,true);
    if(yard)displayCoach(g,view,u,document.querySelector("#coach"));
    for(const el of document.querySelectorAll(".post-place,.post-tabs button,.post-rank button")){
      el.setAttribute("aria-pressed",String(el.matches(".active,.current")));
    }
  }
  // Share the preview renderer and dispose through View.clearStudio. The
  // demonstration runs once per request, never in the hidden tab.
  function displayCoach(g,view,u,canvas){
    const T=Art.T,rig=Art.waycoach.create(true),scene=view.studioScene(canvas,rig,0x75ccff);
    const cam=new T.OrthographicCamera(-3,3,2.1,-2.1,.1,28);
    const ctx=canvas.getContext("2d");
    const a=new AbortController();
    let next=0,active=false,drag;
    const pose=R.specs(g);
    function paint(time=0){
      if(!canvas.isConnected||a.signal.aborted)return;
      const t=Math.min(time/3.76,1),pulse=Math.sin(t*Math.PI);
      const omega=Math.PI*2*t;
      const z=u.zoom;
      cam.zoom=z;cam.updateProjectionMatrix();
      const span=Math.cos(u.pitch)*8;
      cam.position.set(span*Math.sin(-u.angle),1.16+Math.sin(u.pitch)*8,span*Math.cos(u.angle));
      cam.lookAt(0,1.16,0);
      rig.userData.pose({
        ...pose,bay:u.bay,health:1,meters:time===0?0:9*(t-Math.sin(omega)/(Math.PI*2)),
        speed:pulse*4,turn:Math.sin(omega)*pulse,dock:1-pulse,
        hit:0,hx:0,hz:1,whistle:Math.max(0,1-t*2.2)*Number(time>0),
        repair:u.bay===1?pulse:0,fire:u.bay===2&&time>2?Math.max(0,1-(time-2)*2.6):0,
        yaw:Math.sin(t*6.28)*.44,tilt:.075+pulse*.16
      },time);
      view.studio.render(scene,cam);
      ctx.clearRect(0,0,canvas.width,canvas.height);
      ctx.drawImage(view.studio.domElement,0,0,canvas.width,canvas.height);
    }
    function demo(){
      if(active)return;
      active=true;
      const start=performance.now();
      const tick=now=>{
        if(a.signal.aborted)return;
        const t=(now-start)/1000;
        paint(t);
        if(t<3.76)next=requestAnimationFrame(tick);
        else active=false;
      };
      next=requestAnimationFrame(tick);
    }
    const on=(k,fn)=>canvas.addEventListener(k,fn,{signal:a.signal});
    on("pointerdown",e=>{
      if(e.button!==0)return;
      canvas.setPointerCapture(e.pointerId);
      drag={x:e.clientX,y:e.clientY,a:u.angle,p:u.pitch};
    });
    on("pointermove",e=>{
      if(!drag||!canvas.hasPointerCapture(e.pointerId))return;
      u.angle=drag.a+(e.clientX-drag.x)*.012;
      u.pitch=W.clamp(drag.p+(e.clientY-drag.y)*.008,.035,1.04);
      if(!active)paint();
    });
    on("lostpointercapture",()=>{drag=null;});
    on("keydown",e=>{
      if(!/^Arrow/.test(e.key))return;
      e.preventDefault();e.stopPropagation();
      if(e.key==="ArrowLeft")u.angle-=.22;
      if(e.key==="ArrowRight")u.angle+=.22;
      if(e.key==="ArrowUp")u.pitch=Math.min(1.04,u.pitch+.1);
      if(e.key==="ArrowDown")u.pitch=Math.max(.035,u.pitch-.1);
      paint();
    });
    on("wheel",e=>{
      e.preventDefault();e.stopPropagation();
      u.zoom=W.clamp(u.zoom*Math.exp(-e.deltaY*.0012),.84,1.42);
      paint();
    });
    view.inspection={scene,demo,resize(){},detach(){a.abort();cancelAnimationFrame(next);}};
    paint();
  }
  function result(g,{title,btn,prize}){
    const c=g.caravan,j=c.j,i=j.zone,d=R.districts[i],ok=!!c.paid,m=g.summary;
    const cause=c.loss||"骑士倒下";
    const p=g.s.road.journey;
    const tip=c.loss?"行进中看准亮环鸣笛。先截住持斧者，灯车受损后在车旁维修。":
      j.stage===5?["冲锋时侧闪，诱它撞上山壁。","绕到背后，两次连击打断炉压。","光束贴身躲，掠翼往抬高的一边闪。"][i]:"等警示线收紧再疾步，避开落点。药剂会在抵达安全站后补满。";
    const msg=ok?d.letter:tip;
    const event=ok?
      `<b>铆钉 +${c.paid.rivets}　魂核 +${m.core}　经验 +${m.xp}　金币 +${m.gold}</b><small>${c.paid.device?"获得图纸 · "+c.paid.device+"　":""}${c.paid.charter?"首次走通这条路线　":""}${c.paid.record?"用时新纪录":""}</small>`:
      `<b>安全站　·　${C.stampName(p)}</b><small>此前各站的收获已入库。续行时从这里再出发，灯车耐久 ${pct(p.condition/1000)}。</small>`;
    const summary=`<div class="post-conclusion"><aside>${emblem(i)}</aside><article>
      <h2>${ok?d.town+"收到了"+d.parcel:cause}</h2><p>${msg}</p>${event}
      <small>用时 ${watch(c.time)}　·　当前耐久 ${pct(c.cart.hp/c.cart.max)}　·　累计车损 ${j.wounds}　·　本次鸣笛拦截 ${c.defended}</small>
      <small>施救 ${j.help} 人　·　保全货箱 ${j.goods} 只　·　精准咬合 ${j.ratchets} 次</small>
      </article></div>`;
    title(d.name+(ok?"　·　签收":"　·　折返"),
      `<div class="outcome"><div class="combat-spread" tabindex="0" data-scroll role="region" aria-label="护送记录与战利品"><section>${summary}</section>${prize}</div>
      <div class="post-buttons">${btn("home","返回霜港")}${btn("postBack","回驿站")}${ok?btn("postCollect","查看"+FrostGadgets.types[i].name,"primary"):btn("postTry","从安全站续行","primary")}</div></div>`,true,false);
  }
  function leave(g,{btn,title}){
    const j=g.s.road.journey;
    title("暂别驿路",`<p>灯车会回到「${C.stampName(j)}」等候。已在安全站入库的战利品都会保留，尚未完成的路段需要重走。</p>
      <p>在霜港按 F10 打开驿站，随时可以续行。</p>
      <div class="pair">${btn("close","继续护送")}${btn("home","暂回霜港","primary")}</div>`);
  }
  function retract(g,{btn,title}){
    const j=g.s.road.journey;
    title("撤回委托",`<p>将撤回前往${R.districts[j.zone].town}的灯车，失去本趟安全站与尚未交货的铆钉，军粮不退。已入库的战利品会保留。</p>
      <div class="pair">${btn("postKeep","保留委托")}${btn("postCancel","确认撤回","primary")}</div>`);
  }
  function act(g,v,u,cmd,n,screen,{close,show,save,refresh,say,chime,changeScene,hud}){
    if(cmd==="postOpen")return show("depot");
    if(cmd==="postMap")return show("roadmap");
    if(cmd==="postUse"&&!screen)return C.use(g);
    if(cmd==="postBranch"||cmd==="postGo"||cmd==="postUse"||cmd==="postRepair"){
      const c=g.caravan;
      if(!c||g.result||(screen&&screen!=="roadmap"))return;
      if(screen)close();
      if(cmd==="postBranch")C.choose(g,n);
      else if(cmd==="postGo")C.serve(g,c.todo[n]);
      else if(cmd==="postRepair")C.serve(g,c.cart);
      else C.use(g);
      hud();return;
    }
    if(screen==="result"&&g.caravan){
      const zone=g.zone;
      if(cmd==="postTry"&&g.result==="defeat"&&g.s.road.journey){
        g.home();C.resume(g);changeScene();
      }else if(cmd==="postBack"||cmd==="postCollect"&&g.result==="victory"){
        g.home();changeScene();
        show(cmd==="postBack"?"depot":"gadgets",zone);
      }
      return;
    }
    const q=g.s.road;
    if(screen==="retract"&&q.journey){
      if(cmd==="postKeep")return show("depot",q.journey.zone);
      if(cmd==="postCancel"){
        const zone=q.journey.zone;
        R.abandon(g);save();show("depot",zone);
      }
      return;
    }
    if(!g.town||screen!=="depot")return;
    switch(cmd){
      case "postTab":
        u.tab=n;u.bay=q.bay;break;
      case "postRegion":
        u.zone=n;u.rank=q.journey?.zone===n?q.journey.rank:1;break;
      case "postGrade":
        if(!q.journey&&R.available(g.s,u.zone,n))u.rank=n;
        break;
      case "postGate": return show("gates");
      case "postDevice": return show("gadgets",n);
      case "postDemo": return v.inspection?.demo?.();
      case "postBay":
        u.bay=n;break;
      case "postEquip":
        if(R.fit(g,u.bay)){chime();save();say("已换装"+R.bays[u.bay][0]);}
        break;
      case "postUpgrade":
        if(R.improve(g,n)){chime();save();say(R.levels[n]+"改装完成");}
        break;
      case "postEnter":
        if(C.enter(g,u.zone,u.rank))changeScene();
        return;
      case "postResume":
        if(C.resume(g))changeScene();
        return;
      case "postDrop": if(q.journey)show("retract");return;
      default:return;
    }
    refresh(false);
  }
  return {state,open,panel,leave,retract,result,act,watch};
})();
