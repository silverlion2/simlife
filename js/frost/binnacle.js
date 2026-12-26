"use strict";
// All sea UI is vector or HTML, independent of render scale. The compass
// and the chart consume exactly the same camera bearing as the helmsman.
const FrostBinnacle=(()=>{
  const {max,min,PI,cos,sin,round,ceil,abs}=Math;
  const S=FrostSeaway,N=FrostHelm,H=FrostLeadline,G=FrostGunnery;
  const {btn,marks,medallion,key,time,leaf,seal}=FrostLatitude;
  const icons={
    cannon:"M4 17l-1-5L21 4l2 6-15 4m0-4 2 4m6-8 2 5M4 15a4 4 0 1 0 6 3 4 4 0 0 0-6-3Zm5 6h11M14 14l3 7",
    gust:"M13 2v16H3l4-5 3-6 3-5Zm2 3 6 11-6-1M2 19l4 3h12l4-4M1 6h5M2 9h2",
    bell:"M6 10a6 6 0 1 1 12 0l1 5 2 3H3l2-3 1-5Zm-1 5h14m-10 3a3 3 0 0 0 6 0M12 4V1M9 10l.6-2",
    call:"M6 22V4m-2-2h4m-2 3c5-4 9 4 16 0l-5 5 4 4C14 17 11 9 6 14Z",
    brake:"M12 7a2.5 2.5 0 1 1 .01 0ZM12 7v15M7 10h10m-14 3q1 7 9 9 8-2 9-9M1 18l2-5 4 3m10 0 4-3 2 5",
    bottle:"M10 2h4M11 3v5L7 13v8h10v-8l-4-5V3M7 16l10-1",
    chart:"M3 5l6-2 6 2 6-2v15l-6 2-6-2-6 2Zm6-2v15m6-13v15",
    wind:"M3 8h9a3 3 0 1 0-3-3M1 12h18a3 3 0 1 0-3-3M4 16h9a3 3 0 1 1-3 3",
    star:"M12 1 15 9 22 12 15 15 12 23 9 15 2 12 9 9Z"
  };
  const icon=name=>`<svg class="pn-glyph" viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.55"><path d="${icons[name]}"/></svg>`;
  const short=(v,a=1)=>Number(v).toFixed(a);
  const hull=p=>ceil(100*p.hp/p.max);
  const info=o=>o.type==="dread"?"沉锚号":o.type==="winch"?"绞 机":o.type==="guard"?"守门艇":o.type==="cutter"?"巡猎艇":"浮 雷";
  const help=(g,h)=>[
    [[h(10),h(12)],"张帆 / 倒车"],[[h(11),h(13)],"向左 / 向右打舵"],
    [["左键"],"点水面或罗盘定航"],[["右键"],"按住选定射击方向"],
    [[h(4)],"收帆刹船，按住急转"],[[h(6)],"疾帆越浪，松帆取消"],
    [[h(0)],"按住，34 米内自动索敌"],[[h(1)],"鸣钟破冰、反弹和修护"],
    [[h(8)],g.crew.call.name+" · "+g.crew.call.skill],[["M"],"打开海域图"],
    [["F2"],"轮换视角，滚轮变焦"],[["F3"],"定格，中键拖动环视"]
  ].map(([keys,t])=>`<div><b>${keys.map(key).join("")}</b><span>${t}</span></div>`).join("");
  function chart(h){
    return `<section class="pn-pano"><header>${medallion}<h2>海域图</h2></header>
      <p>上北下南。点击水面设置航向。<br>航线沿直线前进，注意绕礁。</p>
      <dl><dt class="pn-mint">◎</dt><dd>眼下的目标</dd><dt class="pn-gold">◆</dt><dd>琥珀漂瓶</dd><dt class="pn-mint">✚</dt><dd>补给箱</dd>
       <dt class="pn-foe">▲</dt><dd>敌方船只</dd><dt class="pn-foe">⊙</dt><dd>浮雷</dd><dt class="pn-gold">┼</dt><dd>每格 20 米</dd></dl>
      ${btn("resume","继续航行 "+key("M"),"pl-main")}</section>`;
  }
  function brass(r,h){
    const route=S.routes[r.chapter];
    const actions=[
      ["brake",4,"收帆","brake","按住收帆，配合打舵快速回头"],
      ["trim",6,"疾帆","gust","疾行越浪，倒车或收帆可以中止"],
      ["fire",0,"转炮","cannon","按住自动索敌，射程 34 米"],
      ["bell",1,"鸣钟","bell","震散冰层和浮雷，拦截来炮，修补松果号"],
      ["call",8,r.crew.call.skill,"call",r.crew.call.name+" · "+r.crew.call.note]
    ];
    return `<div class="pn-instruments">
      <section class="pn-task">
        <div><small>${route.sea}　/　${S.ranks[r.rank-1]}</small>
          <h2>${route.name}</h2></div>
        <div><strong data-at="objective"></strong>
          <div class="pn-medallions">${icon("bottle")}<b data-at="bottles"></b> / 2 <span></span><time data-at="elapsed"></time></div></div>
      </section>
      <div class="pn-bearing"><div class="pn-heading"><i></i><div data-at="swing">${icon("gust")}</div><i></i></div>
       <div class="pn-destination"><span data-at="needle">↑</span><b data-at="bearing"></b></div>
       <div class="pn-flag" data-at="flag" aria-live="polite" hidden></div>
      </div>
      <div class="pn-bracket" hidden data-at="target"><b data-at="ship"></b><div><i data-at="te"></i></div></div>
      <section class="pn-life">
        <div><b data-at="vessel"></b><small data-at="hp"></small></div><span><i data-at="life"></i></span>
        <footer><b>${icon("wind")}<em data-at="wind"></em></b><b data-at="speed"></b></footer>
        ${r.escort?'<div class="pn-escort"><b>松果号</b><small data-at="escort"></small></div><span><i data-at="friend"></i></span>':""}
      </section>
      <div class="pn-wheel">
        <div class="pn-alert" data-at="message" aria-live="polite" hidden></div>
        <div class="pn-levers">${actions.map(([a,k,t,i,desc])=>`<button data-sail="${a}" title="${desc}" aria-label="${t} ${h(k)}" data-at="${a}"><i>${icon(i)}</i><b>${t}</b><em></em>${key(h(k))}</button>`).join("")}</div>
      </div>
      <div class="pn-watch">
        ${btn("pause","暂停 "+key("Esc"))}${btn("guide","帮助 "+key("F1"))}
        ${btn("mode",'<span data-at="mode"></span> '+key("F2"))}${btn("photo","定格 "+key("F3"))}
      </div>
      <button class="pn-pip" data-sail="pip" aria-label="切换横版远征画中画"><canvas data-at="mini" width="480" height="165" hidden></canvas>
        <span>横版远征　<b data-at="race"></b></span></button>
      <div class="pn-rim" data-at="rim"></div>
    </div>
    <div class="pn-top" hidden></div>
    <div class="pn-rose"><canvas data-at="dial" title="点击水面设定航向" aria-label="海域罗盘，M 键查看大图"></canvas>
      ${btn("wide",icon("chart")+" 海域图 "+key("M"))}</div>`;
  }
  function warnings(r,target,h){
    const boss=r.chapter===6&&r.map.guns[0],b=r.boat;
    if(boss?.tether>0)return ["缠索！疾帆或鸣钟解开　"+h(6)+" / "+h(1),"danger"];
    if(boss?.shift>0&&!boss.wave){
      const eta=boss.shift-3.68+max(0,H.distance(b,boss)-2)/13;
      if(eta<.67)return ["现在越浪！　"+h(6)+" / "+h(1),"danger"];
      return ["回潮浪　"+short(eta)+" 秒　疾帆或鸣钟","danger"];
    }
    for(const p of r.storms)if(H.distance(b,p)<=p.r+1.1)return ["雷击！立即驶离紫圈","danger"];
    for(const p of r.shots)if(p.kind==="hostile"&&H.distance(p.end,b)<p.r+1.4){
      if(r.pulsing||r.shield)break;
      if(!r.bell&&H.distance(b,p)<r.pulse+5)return ["鸣钟反弹　"+h(1),"ready"];
      return ["炮击！驶离红圈","danger"];
    }
    const m=N.mark(r);
    if(!m)return ["",""];
    const d=N.goal(r).distance;
    if((m.type==="horn"||m.type==="ice")&&d<=r.pulse&&H.clear(r.map,b,m)){
      return [r.bell?"船钟回响中　"+short(r.bell):"现在鸣钟　"+h(1),"ready"];
    }
    if(boss?.broken>0)return ["炮门已破　双倍伤害 "+short(boss.broken)+" 秒","ready"];
    if(r.escort){
      if(H.distance(b,r.escort)>31)return ["松果号在等你　靠近友船","danger"];
      if(r.escort.hp<r.escort.max*.64&&H.distance(b,r.escort)<r.pulse&&!r.bell)return ["鸣钟修补松果号　"+h(1),"ready"];
    }
    if(target&&target===boss){
      if(G.exposed(target,b))return ["炮门暴露　开火 "+h(0),"ready"];
      return ["绕到"+(boss.port===1?"右":"左")+"舷　瞄准炮门",""];
    }
    if(target&&r.rounds<2&&m.type==="lock")return ["已对准绞机　按住 "+h(0)+" 开火","ready"];
    if(r.shore>0&&r.shore<6)return ["即将驶离航区　转舵","danger"];
    if(r.knots>0&&r.boat.crash&&b.speed<2.11)return ["收帆急转 "+h(4)+"　倒车 "+h(12),""];
    if(r.gust>0)return ["疾帆　"+short(r.gust)+" 秒","ready"];
    if(r.freeze>0)return ["海面凝霜　"+short(r.freeze)+" 秒","ready"];
    if(r.ropes>0)return ["飞索　"+short(r.ropes)+" 秒　17 米内拉取","ready"];
    return ["",""];
  }

  const compass=["北","东北","东","东南","南","西南","西","西北"];
  const direction=a=>compass[(round(a*4/PI)+16)%8];
  const gauge=(el,v,val=1)=>el.style.setProperty("--pl-level",min(1,max(0,v/val)));
  function entry(r,h){
    const route=S.routes[r.chapter];
    const note=[
      "甲板旁的青圈是救生绳的落点。黄菱形的漂瓶可以稍后再找。",
      "开进雾钟的范围，等钟声回应再转舵。",
      "铁索会拦住整条水道。击毁绞机，再继续前进。",
      "鸣钟能击碎浮冰。留意它在潮水中的回程。",
      "风暴会追踪你的速度。雷圈出现后，转入另一股水流。",
      "松果号不能独自过港。鸣钟能在近处修补它的船身。",
      "逼近沉锚号，打碎亮起的炮门。留好疾帆或船钟应对回潮浪。"
    ][r.chapter];
    const action=r.chapter===0?[8,r.crew.call.skill]:[1,"鸣钟"];
    return `<section class="pn-start pn-box">
      <small>${icon("wind")}　${route.weather}　 /　${S.ranks[r.rank-1]}</small>
      <h2>${route.name}</h2><p>${route.task}</p><div class="pn-note">${note}</div>
      <div class="pn-keys">${key(h(10))} 张帆　${key(h(11))}${key(h(13))} 转舵<br>
      ${key(h(0))} 按住开火　${key(h(action[0]))} ${action[1]}</div>
      ${btn("resume","启航　"+key("Enter"),"pl-main")}
      <div class="pn-clue">也可点击水面定航　·　首道指令开始计时</div></section>`;
  }
  function report(r,paid){
    const i=r.chapter,route=S.routes[i],k=r.rank,safe=!!paid?.moored;
    const pair=(label,t)=>`<div><small>${label}</small><b>${t}</b></div>`;
    const honors=paid&&!safe?[route.name+" · 归航","找到两只漂瓶",S.ribbon(i,k)]
      .map((t,j)=>`<span>${seal(j,paid.medal)}${t}${paid.plus&(1<<j)?" · 新":""}</span>`).join(""):"";
    const dest=paid?safe?"board":i<S.last?"next":"map":"retry";
    const contents=safe?"登上沉锚号":paid?i<S.last?"查看下一航段":"返回航图":"重新起航";
    const message=(safe?
       "跳板已架好，出海的成果已随靠舷点保存。登舰击败霍岑后，一并结算航星与货物。可以先回港更换装备。":
       paid?route.end:N.hints[r.failed]||"返港检修，再来一次。");
    return `<section class="pn-report pn-box">
      <small>${route.sea}　 /　${S.ranks[k-1]}</small>
      <h2>${safe?"靠舷 · 沉锚号":paid?"平安归来":N.reasons[r.failed]||"折返霜港"}</h2>
      ${honors?'<div class="pn-stamps">'+honors+"</div>":""}<p>${message}</p>
      <div class="pn-slip">
       ${pair("航时",time(r.ticks))}${pair("船身",hull(r.boat)+"%")}${pair("漂瓶",r.bottles+" / 2")}
       ${pair("反弹",r.deflected+" 发")}${pair("击破",r.destroyed)}${pair(r.escort?"松果号":"最高航速",r.escort?hull(r.escort)+"%":short(r.knots)+" 米/秒")}
      </div>
      ${paid&&!safe?`<div class="pn-freight">
        <b>${paid.first?"首航归来":r.ticks<paid.best?"最佳航时":"带回霜港"}</b>
        <span>${paid.pay.map((n,id)=>n?Frost.resources[id]+" +"+n:"").filter(Boolean).join("　")||"仓库已满"}</span></div>`:""}
      <footer>${btn(dest,contents+"　"+key("Enter"),"pl-main")}
      <div>${paid&&!safe?btn("retry","再次出航"):""}${dest==="map"?"":btn("map","回航图　"+key("Esc"))}${btn("close","回霜港")}</div></footer>
    </section>`;
  }
  function overlay(tag,r,h,paid){
    if(tag==="start")return entry(r,h);
    if(tag==="report")return report(r,paid);
    if(tag==="photo")return `<div class="pn-lens">
        ${btn("resume","回到航程　"+key("F3"))}<span>拖动环视　·　滚轮变焦　·　方向键微调</span>
        ${btn("capture","导出照片　"+key("Enter"))}</div>`;
    if(tag==="wide")return chart(h);
    if(tag==="guide")return `<section class="pn-box pn-guide">
     <h2>掌舵与交战</h2><div class="pl-manual">${help(r,h)}</div>
     <p>${r.crew.call.name} · ${r.crew.call.note}</p>
     ${btn("resume","继续航行　"+key("Esc"),"pl-main")}</section>`;
    return `<section class="pn-pause pn-box">
      <small>${S.routes[r.chapter].name}　·　${time(r.ticks)}</small>
      <h2>航程暂停</h2>
      <div>${btn("resume","继续航行　"+key("Esc"),"pl-main")}
      ${btn("wide","查看海域图 "+key("M"))}
      ${btn("guide","引航手册 "+key("F1"))}
      ${btn("photo","定格拍照 "+key("F3"))}
      ${btn("retry","重新起航")}</div>
      <p>重新起航或退出会放弃本次航程。</p>
      <footer>${btn("map","放弃航程，回航图")}</footer></section>`;
  }
  function create(box,r,view,v,h){
    const s=view.game.s,b=r.boat;
    box.innerHTML=brass(r,h);
    const el=Object.fromEntries(Array.from(box.querySelectorAll("[data-at]"),o=>[o.dataset.at,o]));
    const rose=FrostRose.rose(el.dial,r);
    const sheet=box.querySelector(".pn-top");
    const pip=box.querySelector(".pn-pip");
    let mode="start",pulse=0,notice="",kind="",lifetime=0,blink=0,miniTime=-1;
    let watch=s.mini;
    function set(k,t){
      if(el[k].textContent!==String(t))el[k].textContent=t;
    }
    set("vessel",r.ship?FrostVoyage.hulls[r.ship]:"引航艇");
    function show(id,paid=null){
      mode=id;
      box.dataset.nav=id;
      sheet.hidden=!id;
      sheet.innerHTML=id?overlay(id,r,h,paid):"";
      if(document.activeElement!==box)box.focus({preventScroll:true});
    }
    function tell(t,d=1.66,tint=""){
      lifetime=d;notice=t;kind=tint;
    }
    function event(e){
      switch(e.kind){
        case "hurt":
          blink=.37;
          if(e.owner)tell("松果号中弹  −"+e.n,1.92,"danger");
          else if(e.why!=="cannon")tell(({mine:"触雷",reef:"触礁",chain:"撞上铁索",arc:"雷击",ice:"撞上浮冰",ram:"撞击",tide:"回潮浪"})[e.why]+"  −"+e.n,1.61,"danger");
          break;
        case "reflect":tell("弹回敌炮　× "+r.deflected,1.33,"ready");break;
        case "take":tell(e.extra.type==="bottle"?"漂瓶　"+e.n+" / 2":"补给箱　修复船身");break;
        case "call":tell(r.crew.call.name+" · "+r.crew.call.skill);break;
        case "sink":tell(e.n===1?"击毁绞机":e.n===2?"炮声停了　准备登舰":"敌舰沉没",2);break;
        case "mark":tell(({rescue:"水手获救",lock:"铁索沉入水中",ice:"引航灯重燃",horn:"钟声回应",gate:"通过浮标",escort:"松果号已通过",fight:"航道已通"})[e.extra.type]||"进入港湾");break;
        case "hook":if(e.n<0)tell("挣脱铁索",1.42,"ready");break;
        case "ride":tell("越过回潮浪！",1.71,"ready");break;
      }
    }
    function cooldown(k,t,span,held){
      const n=el[k],last=n.querySelector("em");
      gauge(n,t,span);
      n.classList.toggle("held",!!held);
      const text=t>.01?(t>9?ceil(t):short(t)):"";
      if(last.textContent!==text)last.textContent=text;
    }
    function paint(dt,input){
      if(mode&&mode!=="wide"&&mode!=="start")return;
      pulse+=dt;
      blink=max(0,blink-dt);lifetime=max(0,lifetime-dt);
      const goal=N.goal(r),a=v.look.yaw;
      rose.draw(a,goal,mode==="wide",pulse);
      if(mode==="wide")return;
      const target=G.target(r,input.aim);
      const heading=(round(b.angle*180/PI)+360)%360;
      set("swing",direction(b.angle)+"　"+String(heading).padStart(3,"0")+"°");
      set("objective",min(r.index+1,r.map.marks.length)+" / "+r.map.marks.length+"　"+(goal?.name||"抵达"));
      if(goal){
        const dir=H.turn(H.bearing(b,goal)-a);
        el.needle.style.transform="rotate("+dir+"rad)";
        set("bearing",direction(H.bearing(b,goal))+"　"+ceil(goal.distance)+" 米");
      }
      el.target.hidden=true;
      const lock=target||(r.chapter===6&&r.map.guns[0].hp>0?r.map.guns[0]:null);
      if(lock&&lock.max&&mode!=="start"){
        const pos=v.screen(lock,lock.type==="dread"?10.7:lock.type==="winch"?4.4:5.3);
        const x=pos.x/view.w,y=max(.176,pos.y/view.h-.052);
        if(pos.front&&x>.11&&x<.89&&y<.77&&!(y<.39&&(x<.295||x>.73))){
          el.target.hidden=false;el.target.style.left=x*100+"%";el.target.style.top=y*100+"%";
          gauge(el.te,lock.hp,lock.max);
          set("ship",(target?"◇　":"")+info(lock)+"　"+lock.hp+"/"+lock.max);
        }
      }
      set("bottles",r.bottles);set("elapsed",time(r.ticks).slice(0,-3));
      set("mode",Art.azimuth.titles[v.look.mode]);
      set("hp",b.hp+" / "+b.max);
      gauge(el.life,b.hp,b.max);
      el.life.classList.toggle("damaged",b.hp<.39*b.max);
      el.rim.style.opacity=view.feedback?String(blink*1.71):"0";
      if(r.escort){
        gauge(el.friend,r.escort.hp,r.escort.max);
        set("escort",hull(r.escort)+" %");
      }
      set("wind","往"+direction(r.wind));set("speed",short(b.speed)+" 米/秒");
      cooldown("trim",r.windup,8.4,r.gust);cooldown("bell",r.bell,3.6,r.pulsing);
      cooldown("call",r.signal,r.crew.cooldown,r.shield||r.freeze||r.ropes);
      cooldown("brake",0,1,input.brake);
      cooldown("fire",r.reload,.79-r.ship*.024,input.fire&&target);
      const [warn,shade]=warnings(r,target,h);
      el.flag.hidden=!warn;
      set("flag",warn);el.flag.dataset.shade=shade;
      el.message.hidden=lifetime<=0;
      if(lifetime>0){set("message",notice);el.message.dataset.shade=kind;}
      if(miniTime<0||pulse-miniTime>.091){
        miniTime=pulse;
        el.mini.hidden=!watch;
        pip.classList.toggle("unfolded",!!watch);
        set("race",s.paused?"休整中":"第 "+(s.laps+1)+" 战");
        if(watch)Expedition(el.mini,s,true,null,view.feedback);
      }
    }
    return {show,tell,event,paint,where:rose.where,pip(){watch=!watch;miniTime=-1;}};
  }
  return {create,brass,overlay,report,icon,warnings};
})();
