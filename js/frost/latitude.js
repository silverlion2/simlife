"use strict";
// The seven berths of the pilot book are laid over the painted soundings.
// The artwork carries no status text. All progress comes from the save.
const FrostLatitude=(()=>{
  const S=FrostSeaway,V=FrostVoyage;
  const places=[[13.3,74.4],[26.9,51.2],[46.3,68.7],[60.6,43.3],[40.1,29.4],[68.9,18.9],[88.6,30.2]];
  const numeral=["壹","贰","叁","肆","伍","陆","柒"];
  const medallion=`<svg class="pl-rose" viewBox="0 0 64 64" aria-hidden="true"><g fill="none" stroke="currentColor">
    <circle cx="32" cy="32" r="24"/><circle cx="32" cy="32" r="20" stroke-dasharray=".83 2.31"/>
    <path d="M17 17l15 9 15-9-9 15 9 15-15-9-15 9 9-15zM32 1l5 26 26 5-26 5-5 26-5-26-26-5 26-5z"/>
    </g><path fill="currentColor" d="M32 1v31l5-5zM63 32H32l5 5zM32 63V32l-5 5zM1 32h31l-5-5Z"/>
    <circle r="4" cx="32" cy="32" fill="#112321" stroke="currentColor"/></svg>`;
  const leaf=`<svg width="15" height="17" viewBox="0 0 18 20" aria-hidden="true"><path d="M9 1 11 8 17 10 11 12 9 19 7 12 1 10 7 8Z" fill="currentColor"/><path d="m4 4 5 4 5-4-3 6 3 6-5-4-5 4 3-6Z" fill="currentColor" opacity=".47"/></svg>`;
  const time=ticks=>{
    const raw=Math.max(0,Math.round((ticks||0)*100/60));
    const s=n=>String(n).padStart(2,"0");
    return Math.floor(raw/6000)+":"+s(Math.floor(raw/100)%60)+"."+s(raw%100);
  };
  const key=t=>" <kbd>"+t+"</kbd>";
  const btn=(what,text,kind="",disabled=false)=>`<button data-sail="${what}" class="${kind}"${disabled?" disabled":""}>${text}</button>`;
  const seal=(i,v)=>`<i class="${v&(1<<i)?"pl-gold":"pl-muted"}">${leaf}</i>`;
  const marks=v=>[0,1,2].map(i=>seal(i,v)).join("");
  const dimpair=(first,last)=>`<div class="pl-row"><small>${first}</small><b>${last}</b></div>`;
  const label=(s,i)=>i===6&&s.pilot.moored?"登舰":S.can(s,i)?"起航":"未开";
  const labelOf=id=>id>=0?"第"+numeral[id]+"航段":"引航";
  function fresh(s,id){
    const q=s.pilot;
    const chapter=q.moored?6:(id??Math.min(6,S.wake(q)));
    const rank=q.moored?.rank||1;
    return {chapter,rank,page:"map",plan:q.proa,recount:false,tab:"map",message:""};
  }
  function chart(s,u){
    const q=s.pilot;
    const pins=places.map(([x,y],i)=>{
      const done=!!q.wins[i][0],pick=u.chapter===i,live=S.can(s,i);
      const medals=q.marks[i].reduce((a,b)=>a+S.stars(b),0);
      return `<button aria-label="${labelOf(i)}，${S.routes[i].name}，${done?"航星 "+medals+" / 9":label(s,i)}"
          class="pl-pin ${pick?"selected":""} ${live?"":"locked"} ${done?"done":""}"
          aria-pressed="${pick}" style="--px:${x}%;--py:${y}%" data-sail="select:${i}">
          <i>${numeral[i]}</i><span>${S.routes[i].name}</span>
        </button>`;
    }).join("");
    let ways="";
    for(let i=1;i<places.length;i++){
      const [x,y]=places[i-1],[u,v]=places[i];
      const bend=i===2?84:i===4?-41:i===5?-63:45;
      ways+=`<path class="${q.wins[i][0]?"earned":S.can(s,i)?"open":""}" d="M${x*9},${y*6} Q${(x+u)*4.5+(v-y)*.4},${(y+v)*3+bend} ${u*9},${v*6}"/>`;
    }
    return `<section class="pl-left">
      <div class="pl-heading">${medallion}<h2>七帆之约<small>霜港近海引航录</small></h2>
        <div>${leaf} 航星 <b>${S.tally(q)}</b> / 63</div></div>
      <div class="pl-plate">
        <div class="pl-chart" aria-label="近海航线">
          <svg viewBox="0 0 900 600" aria-hidden="true">${ways}</svg>${pins}
        </div>
      </div>
      <div class="pl-plate-note"><span>${key("←")}${key("→")} 选航段　${key("↑")}${key("↓")} 换阶</span><span>已探明 <b>${S.wake(q)}</b> / 7</span></div>
    </section>`;
  }
  function ledger(s,u,hot){
    const q=s.pilot,{chapter:i,rank:r}=u,route=S.routes[i],m=q.moored&&i===S.last?q.moored:null;
    const top=q.marks[i][r-1],best=q.best[i][r-1];
    const crew=S.crew(s),c=crew.call,need=S.need(s,i,r);
    const here=m&&m.rank===r;
    const text=m?"沉锚号已靠舷。甲板上有两座绞盘和一根主桅。让霍岑的锚钩卡进木头，抓住他拔锚前的破绽。":u.recount&&q.wins[i][0]?route.end:route.tale;
    let action;
    if(m)action=btn("board","登上沉锚号　"+key("Enter"),"pl-main",!here)+btn("abandon","放弃停泊点","pl-text");
    else if(need)action=`<div class="pl-need">${need}</div>`;
    else action=btn("sail",(best?"再次出航":"掌舵出海")+"　"+key("Enter"),"pl-main");
    return `<article class="pl-ledger">
      <div class="pl-sum"><div class="pl-title"><small>${labelOf(i)}　/　${route.sea} · ${route.weather}</small>
        ${top&&!m?btn("read",u.recount?"读起因":"读尾声","pl-text"):""}</div>
        <h2>${route.name}</h2><p>${text}</p></div>
      <div class="pl-ranks">${S.ranks.map((name,k)=>btn("rank:"+(k+1),name,r===k+1?"is-active":"",m&&m.rank!==k+1)).join("")}</div>
      <div class="pl-stamps">${[route.task,"捎回两只琥珀漂瓶",S.ribbon(i,r)].map((t,j)=>`<div>${seal(j,top)}<span>${t}</span></div>`).join("")}</div>
      <div class="pl-facts">${dimpair(m?"停泊用时":"最佳航时",best||m?time(m?m.ticks:best):"尚无记录")}
        ${dimpair("领航船",s.saga.ship?V.hulls[s.saga.ship]+" · "+S.heads[q.proa].name:"港口借调 · 引航艇")}
        <button data-sail="crew" title="${c.note}"><small>随行海员</small><b>${c.name} · ${c.skill} ${key(hot(8))}</b></button>
      </div>
      <footer>${action}</footer>
    </article>`;
  }
  function ship(s,u){
    const q=s.pilot,h=S.heads[u.plan],ready=S.design(s,u.plan),bought=S.known(q,u.plan);
    const stage=Art.crosswind.colors(s).lamp,gold=S.tally(q);
    const buttons=S.heads.map(({name},i)=>btn("figure:"+i,name+(i===q.proa?" · 已装":""),i===u.plan?"is-active":"")).join("");
    const tools=`<div class="studio-tools pl-tools"><button data-act="detail:-1" data-sail="zoom:-1" aria-label="缩小" disabled>−</button>
      <button data-sail="zoom:0" aria-label="还原"><output>100%</output></button><button data-act="detail:1" data-sail="zoom:1" aria-label="放大">＋</button></div>`;
    let action;
    if(!s.saga.ship)action=btn("dock","去东岸船坞","pl-main");
    else if(!ready)action=`<div class="pl-need">完成「${S.routes[h.unlock].name}」后可建造</div>`;
    else if(q.proa===u.plan)action=btn("map","返回航图　›","pl-main");
    else action=btn("fit",bought?"安装":"建造并安装","pl-main",!bought&&h.cost.some((v,j)=>v>s.stock[j]));
    const pay=ready&&!bought?`<div class="pl-price">${h.cost.map((n,j)=>`<span class="${n>s.stock[j]?"lacking":""}">${Frost.resources[j]} <b>${s.stock[j]}</b> / ${n}</span>`).join("")}</div>`:"";
    return `<section class="pl-left"><div class="pl-heading">${medallion}<h2>${s.saga.ship?V.hulls[s.saga.ship]:"巡帆艇 · 预览"}<small>东岸船坞</small></h2>
      ${btn("dock","造船与涂装　›","pl-text")}</div>
      <div class="pl-plate pl-model">${tools}<canvas id="pilot-sculpt" width="1152" height="812" tabindex="0" aria-label="拖动旋转船体，滚轮变焦"></canvas></div>
      <div class="pl-plate-note">${btn("turn:-1","↶　左转")} <span>拖动旋转　·　滚轮变焦</span> ${btn("turn:1","右转　↷")}</div></section>
      <article class="pl-ledger"><div class="pl-sum"><small>船首像　/　${h.title}</small><h2>${h.name}</h2><p>${h.note}</p></div>
      <div class="pl-heads">${buttons}</div>
      <div class="pl-facts">${dimpair("航星",gold+" / 63")}</div>
      <p class="pl-lamp">双尾灯 · ${Art.crosswind.names[stage]}<br><small>${stage===4?"所有灯色均已点亮。":Art.crosswind.thresholds[stage+1]+" 颗航星点亮"+Art.crosswind.names[stage+1]+"双尾灯。"}</small></p>
      ${pay}<footer>${action}</footer></article>`;
  }
  function handbook(s,u,h){
    const crew=S.crew(s),c=crew.call;
    const rows=[
      [[h(10),h(12)],"张帆前进，倒车脱离浅滩"],
      [[h(11),h(13)],"向左、右打舵，放开后回正"],
      [["左键","右键"],"点水面驶向该处，按住右键指向射击"],
      [[h(4),h(6)],"按住急转刹船，轻按疾帆越浪"],
      [[h(0)],"按住转炮射击，自动瞄准射程内的敌人"],
      [[h(1)],"鸣钟震冰、排雷、弹回敌炮、修补友船"],
      [[h(8)],"发信号，呼叫当前横版路线的海员"],
      [["F2","F3"],"跟船、北向和甲板视角，定格拍照"],
      [["滚轮","中键"],"变焦，按住中键拖动环顾"]
    ];
    return `<section class="pl-left"><div class="pl-heading">${medallion}<h2>引航须知<small>操船与交锋</small></h2></div>
      <div class="pl-manual">${rows.map(([keys,tip])=>`<div><b>${keys.map(key).join("")}</b><span>${tip}</span></div>`).join("")}</div>
      <div class="pl-plate-note">海上航程不自动保存。已靠舷的登舰战可回港换装再战。</div></section>
      <article class="pl-ledger"><div class="pl-sum"><small>随行海员　/　${c.role}</small><h2>${c.name}</h2>
        <p>海上信号由横版远征路线决定。搭档在队时，冷却从 24 秒缩至 19 秒。${s.paused?"小队正在休整。":"小队仍在远征。"}</p></div>
        <div class="pl-facts">${S.calls.map((row,id)=>`<div class="pl-crew ${id===crew.route?"current":""}"><b>${row.skill}　·　${FrostCompany.party[row.hero].name}</b>
           <small>${row.note}</small></div>`).join("")}</div>
        <footer>${btn("company","调整路线与队伍","pl-main")}</footer>
      </article>`;
  }
  function page(s,u,hot){
    const top=`<header class="pl-nav">
      ${btn("map","航图","map"===u.tab?"is-active":"")}
      ${btn("hull","船装","hull"===u.tab?"is-active":"")}
      ${btn("crew","引航手册 "+key("F1"),"crew"===u.tab?"is-active":"")}
      ${btn("close","回霜港 "+key("Esc"),"pl-exit")}</header>`;
    const content=u.tab==="map"?chart(s,u)+ledger(s,u,hot):u.tab==="hull"?ship(s,u):handbook(s,u,hot);
    return `<section class="pl-book">${top}<div class="pl-split">${content}</div></section>`;
  }
  return {positions:places,fresh,page,time,key,btn,marks,seal,leaf,medallion};
})();
