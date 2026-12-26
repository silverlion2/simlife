"use strict";
// The register reads the same lamp and service objects as the simulation.
// Nobody has to accept a watch, and a loss leaves the streets intact.
const FrostNightdesk=(()=>{
  const D=FrostNightfall,W=FrostCurfew,L=FrostLampline,N=FrostNeighbors;
  const state=()=>({chapter:0,rank:1,wardrobe:false});
  const street=W.titles;
  const tints=["#ffbe74","#84e2d2","#f09ca6"];
  const lit=(s,i)=>!!s.neighbors.lamps[i];
  const hex=c=>"#"+c.toString(16).padStart(6,"0");
  const effects=[
    "破势 · 打断蓄力，击穿架势","回暖 · 首次命中回复 7.6% 生命",
    "凝霜 · 冻住敌人，首领会更快挣脱","引雷 · 追击附近另一名敌人",
    "护身 · 首次命中获得 6.9% 护盾","借潮 · 首次命中回能，战技更快冷却"
  ];
  function clock(ms){
    if(!ms)return "尚无记录";
    const minutes=Math.floor(ms/60000);
    return (minutes?minutes+" 分 ":"")+(ms%60000/1000).toFixed(2)+" 秒";
  }
  function open(g,u,id=-1){
    const q=g.s.vigil;
    const next=q.wins.findIndex(row=>!row[0]);
    const chapter=D.nights[id]?id:next<0?2:next;
    Object.assign(u,{chapter,rank:1,wardrobe:false});
  }
  function sigil(i){
    const motifs=[
      '<path d="M4 18c3-1 2-5 3-8Q8 5 12 5t5 5c1 3 0 7 3 8H4Zm8-13V2m-2 18q2 4 4 0M9 13l1-4"/>',
      '<path d="M12 2l7 9-7 11-7-11 7-9Zm0 0v20M5 11l7 3 7-3M6 4 3 2M18 4l3-2"/>',
      '<path d="M6 3h12m-6-2v6m-6-4 2 13m10-13-2 13M5 19q7-7 14 0-7 5-14 0Zm7-7V8"/>'
    ];
    return `<svg class="eve-seal" width="23" height="23" aria-hidden="true" viewBox="0 0 24 24" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round" stroke="currentColor" fill="none">${motifs[i]}</svg>`;
  }
  const story=i=>`style="--lit:${tints[i]};--tile:${i*50}%"`;
  function service(p){
    if(p.source<0)return "沿街空地 · 可牵绳";
    const line=p.kind==="巡夜"?"冷却 "+p.reload.toFixed(1)+" 秒":
      p.kind==="炉边"?"首击回血 "+(p.heal*100).toFixed(1)+"%":
      p.kind==="磨砺"?"威力 +"+Math.round((p.power-1)*100)+"%":
      "灯绳 "+p.maxLength.toFixed(1)+" 米";
    return Frost.plans[p.source].name+"　"+line;
  }
  function lantern(g,i,btn){
    const s=g.s,r=N.residents[i],p=D.lamp(s,i),ready=lit(s,i),known=FrostParley.allowed(g,i);
    const todo=known?FrostParley.badge(s,i):r.open;
    const line=ready?service(p):!known?todo:s.neighbors.rank[i]?"去交谈，为灯题字":"完成第一份街坊委托后题灯";
    const action=known?btn("visitNeighbor:"+i,ready?"拜访":todo,"eve-call"):
      btn("eveFolk:"+i,"查看","eve-call");
    return `<div class="eve-lamp${ready?" lit":""}">
      <i class="eve-bead" aria-hidden="true"></i>
      <div><b>${r.name}</b><span>${effects[i]}</span>
      <small>${line}</small></div>${action}</div>`;
  }
  function requirement(s,u,btn){
    const i=u.chapter;
    if(!s.civic.open)return btn("eveFolk:0","去开市","primary");
    if(i&&!s.vigil.wins[i-1][0])return btn("eveChapter:"+(i-1),"前往"+street[i-1],"primary");
    if(!s.wins[i])return btn("eveGate","秘境之门","primary");
    const j=D.missing(s,i)[0];
    if(j!=null)return btn("eveFolk:"+j,"街坊名册","primary");
    return btn("eveStart","提灯出发","primary");
  }
  function order(g,u,btn,hot){
    const s=g.s,i=u.chapter,rank=u.rank,k=rank-1,q=s.vigil;
    const night=D.nights[i],need=D.need(s,i,rank);
    const easy=rank===1;
    const marks=q.crowns&(1<<i);
    const reward=q.wins[i][k]?"已守 "+q.wins[i][k]+" 次　·　最快 "+clock(q.best[i][k]):
      "首胜　港印 × "+(1+i+k)+(easy?"　·　"+D.rewards[i]:k===2?"　·　三街无月解锁极夜白":"");
    const tiers=D.difficulties.map((l,k)=>
      btn("eveRank:"+(k+1),l+(q.wins[i][k]?" ✓":""),rank===k+1?"active":"",
        k!==0&&!D.accessible(s,i,k+1))).join("");
    const stores=s.civic.packed>=0?"　·　消耗已备军粮":"";
    return `<div class="eve-story">
      <figure class="eve-portrait"><figcaption>
        <span>第${["一","二","三"][i]}夜　/　${night.boss}</span>
        <strong>${night.name}</strong><p>${night.text}</p>
      </figcaption></figure>
      <main class="eve-brief">
        <div class="eve-levels">${tiers}<small>建议 Lv.${night.level+k*2}${stores}</small></div>
        <p class="eve-guidance">${easy?night.clue:"小心逆火，牵绳横切火线或迎面架挡可以反击。"+night.clue}</p>
        <div class="eve-neighbors">${D.anchors(i).map(j=>lantern(g,j,btn)).join("")}</div>
        <p class="eve-mark${marks?" got":""}">${marks?"✦ 已得夜徽":"◇ 夜徽"}　同一晚扫中 3 次，并${W.honors[i]}。</p>
        <div class="eve-footer">
          <div><b>${need||reward}</b><small>${need?reward:"双灯守住后去中街鸣钟　·　地图 M　·　牵绳 "+hot(9)}</small></div>
          ${requirement(s,u,btn)}
        </div>
      </main></div>`;
  }
  function wardrobe(g,u,btn){
    const q=g.s.vigil;
    const options=D.styles.map(([name,c],id)=>{
      const wearing=id===q.style;
      const earned=D.owned(q,id);
      const need=id===4?"三街都通过无月":id?"完成「"+D.nights[id-1].name+"」":"";
      const text=wearing?"已佩戴":earned?"换上":need;
      const color=id?hex(c):"#aec4cd";
      const icon=id?`<svg aria-hidden="true" viewBox="0 0 100 44" fill="none">
        <path d="M4 34Q57 48 83 10" stroke="currentColor" stroke-width="5" opacity=".18"/>
        <path d="M4 36Q54 42 83 10Q57 35 4 36Z" fill="currentColor"/>
        <path d="M7 30Q43 42 76 12" stroke="currentColor"/>
        <path fill="currentColor" d="m83 1 2 7 9 2-9 2-2 8-2-8-7-2 7-2zM56 13l1 4 4 1-4 1-1 4-1-4-4-1 4-1z"/></svg>`:
        '<svg aria-hidden="true" viewBox="0 0 100 44"><path fill="none" stroke="currentColor" d="M38 10l24 24M62 10 38 34"/><circle cx="50" cy="22" r="16" stroke="currentColor" fill="none"/></svg>';
      return `<button class="eve-swatch${wearing?" on":""}" style="--spark:${color}" data-act="eveWear:${id}" aria-pressed="${wearing}"${earned?"":" disabled"}>${icon}<strong>${name}</strong><small>${text}</small></button>`;
    }).join("");
    const log=D.nights.map((n,i)=>`<tr><th>${n.name}</th>${q.best[i].map(t=>"<td>"+(t?clock(t):"—")+"</td>").join("")}
      <td>${q.cuts[i]}</td><td>${q.crowns&(1<<i)?"✦":"◇"}</td></tr>`).join("");
    return `<div class="eve-shelf">
      <p>灯迹系在披肩和握柄上，行动或挥击时显现。打击反馈切到「静稳」时会隐藏。</p>
      <div class="eve-palette">${options}</div>
      <table aria-label="各街最快通关用时"><thead><tr><th>最快通关</th><th>守夜</th><th>深夜</th><th>无月</th><th>总扫击</th><th>夜徽</th></tr></thead>
      <tbody>${log}</tbody></table>
      <div class="eve-footer"><small>第一次守住每一阶都能获得港印。每条街的第一枚夜徽另得一枚港印。</small>${btn("eveChapter:"+u.chapter,"返回"+street[u.chapter])}</div>
    </div>`;
  }
  function panel(g,u,{title,btn,hot}){
    const q=g.s.vigil;
    const tabs=D.nights.map((n,i)=>{
      const count=D.heading(q,i);
      return btn("eveChapter:"+i,sigil(i)+street[i]+"<small>"+count+" / 3</small>",
        !u.wardrobe&&u.chapter===i?"active":"");
    }).join("");
    title("霜港守夜",`<div class="eve-page" ${story(u.chapter)}>
      <nav class="eve-tabs" aria-label="挑选街道">${tabs}${btn("eveStyle","灯迹与纪录　›",u.wardrobe?"active":"")}</nav>
      ${u.wardrobe?wardrobe(g,u,btn):order(g,u,btn,hot)}
    </div>`,true);
  }
  function result(g,{title,btn,prize}){
    const v=g.vigil,i=v.chapter,win=v.granted,m=g.summary,n=D.nights[i];
    const event=win?
      `<p>${n.ending}</p><b>魂核 +${m.core}　经验 +${m.xp}　金币 +${m.gold}${win.seals?"　港印 +"+win.seals:""}</b>
      <small>${(win.crown?"初获夜徽　":"")+(win.mark?"获赠"+D.styles[win.mark][0]+"灯迹　":"")+
        (win.record&&!win.first?"用时新纪录　":"")+(win.first&&v.rank<3?"开放"+D.difficulties[v.rank]+"挑战":"")}</small>`:
      `<p>${n.clue}</p><b>已入袋的战利品仍在，建筑安好。</b>`;
    const stamp=i===1?"　照破 "+v.reveals+" 次":i===2?"　断丝 "+(v.strings?.count||0)+" 对":"";
    const earned=win?.mark>0;
    const below=earned?btn("eveClaim","佩戴"+D.styles[win.mark][0]+"灯迹","primary"):
      btn("eveAgain",win?"再守一晚":"再试一次","primary");
    const text=win?win.first?"初次守住"+street[i]:"天亮了":"长街失守";
    const ledger=`<section class="eve-result" ${story(i)}><aside class="eve-portrait"></aside>
      <div><h2>${text}</h2>${event}
      <small>守灯 ${v.kept.length} / 2　扫击 ${v.swept} 次　小队援助 ${v.calls} 次${stamp}　拦火 ${v.embers.repels} 次</small>
      <small>${D.difficulties[v.rank-1]}　·　${clock(win?win.elapsed:Math.round(g.time*1000))}</small></div></section>`;
    title(n.name+(win?"　·　灯火长明":"　·　折返"),
      `<div class="outcome"><div class="combat-spread" tabindex="0" data-scroll role="region" aria-label="守夜回顾与战利品">${ledger}<section class="eve-earned"><h3>长街拾遗　·　击败 ${m.kills} 名敌人</h3>${prize||"<p>这一次没有收下装备。</p>"}<small>${win?.crown?"✦ 获得本街夜徽　·　港印奖励已入库":g.s.vigil.crowns&(1<<i)?"✦ 已点亮本街夜徽":"夜徽　·　同一晚扫击 3 次，并"+W.honors[i]}</small></section></div>
      <div class="post-buttons">${btn("home","返回霜港")}${btn("eveBack","守夜簿")}${below}</div></div>`,true,false);
  }
  function leave(g,{title,btn}){
    title("暂别长街",`<p>回港后，这晚要从第一盏灯再开始。已入袋的战利品会保留，军粮不退，建筑不会受损。</p>
      <div class="pair">${btn("close","继续守夜")}${btn("home","返回霜港","primary")}</div>`);
  }
  function act(g,u,cmd,n,screen,{close,show,save,refresh,say,chime,changeScene,hud,folk}){
    if(cmd==="eveOpen")return show("nightdesk",n);
    if(cmd==="eveUse"&&!screen){
      if(W.use(g))hud();
      return;
    }
    if(cmd==="eveChart"&&g.vigil&&!screen)return show("nightmap");
    if(cmd==="eveLeave"&&g.vigil&&screen==="nightmap")return show("leave");
    if(cmd==="eveGo"&&g.vigil&&!g.result&&(!screen||screen==="nightmap")){
      const p=W.aims(g.vigil).find(p=>p.i===n);
      if(p){
        if(screen)close();
        W.click(g,p);hud();
      }
      return;
    }
    if(screen==="result"&&g.vigil){
      const {chapter,rank,granted}=g.vigil;
      const claim=cmd==="eveClaim"&&!!granted?.mark;
      if(cmd==="eveAgain"||cmd==="eveBack"||claim){
        g.home();
        if(cmd==="eveAgain")W.start(g,chapter,rank);
        if(claim&&D.select(g,granted.mark)){
          chime();say("已佩戴"+D.styles[granted.mark][0]+"灯迹");
        }
        changeScene();
        if(cmd==="eveBack")show("nightdesk",chapter);
      }
      return;
    }
    if(!g.town||screen!=="nightdesk")return;
    switch(cmd){
      case "eveChapter":open(g,u,n);break;
      case "eveStyle":u.wardrobe=true;break;
      case "eveWear":
        if(D.select(g,n)){
          save();chime();say(n?"已佩戴"+D.styles[n][0]+"灯迹":"已收起灯迹");
        }
        break;
      case "eveRank":
        if(D.accessible(g.s,u.chapter,n))u.rank=n;
        break;
      case "eveGate":return show("gates");
      case "eveFolk":return folk(n);
      case "eveStart":
        if(!u.wardrobe&&W.start(g,u.chapter,u.rank))changeScene();
        return;
      default:return;
    }
    refresh();
  }
  return {state,open,service,panel,result,leave,act,effects,clock};
})();
