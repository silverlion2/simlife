"use strict";
// The departure board is a read-only projection of live progress. All routes
// still go through the same harbor, unlock checks and disembarkation logic.
const FrostCrossroads = (() => {
  const F = typeof module !== "undefined" ? require("./model") : Frost;
  const B = typeof module !== "undefined" ? require("./bastion") : FrostBastion;
  const D = typeof module !== "undefined" ? require("./nightfall") : FrostNightfall;
  const C = typeof module !== "undefined" ? require("./caravan") : FrostCaravan;
  const V = typeof module !== "undefined" ? require("./convoy") : FrostConvoy;
  const Book = typeof module !== "undefined" ? require("./fieldbook") : FrostFieldbook;
  const KEYS = ["F8","F10","","H","N","F4","F7",""];
  const path = (act,label,mark,tip,signal="")=>({act,label,mark,tip,signal});
  function routes(g){
    const {s}=g, a=s.saga, q=s.road, j=q.journey;
    const trouble=s.civic.convoy?.legs.filter(l=>l&&V.phase(l)===1).length||0;
    const post=q.wins.findIndex(v=>!v), street=s.vigil.wins.findIndex(v=>!v[0]);
    const hall=g.hall>=2;
    const tide=g.accessible(3);
    const night=D.need(s,street<0?2:street);
    const siege=B.requirement(s,1);
    const found=a.recovered.filter(Boolean).length;
    const ready=s.civic.open&&hall;
    return [
      path("lantern","灯下沉城","拓印 · 三层探索","逐层深入淹没的街巷。点亮双闸，击败守卫，带回灯髓拓印装备。"),
      j ? path("postOpen","北境驿路",C.stampName(j)+" · 续行","灯车正在安全站等你。车况 "+Math.round(j.condition/10)+"%，还剩 "+j.kits+" 套修理件。","urgent")
        :path("postOpen","北境驿路",s.wins[0]?"护送 · 随身机关":"通关暮林后开放",post<0?"更换车箱，再选一条岔路。穿过北境的风暴和极夜。":"通关对应秘境，沿途护送灯车。初次送达每座聚落都能获得一份机关图纸。",!s.wins[0]?"later":""),
      path("eveOpen","霜港守夜",night?"街坊 · 题灯":street<0?"三街长明":D.nights[street].name,
        night||"沿你的城街牵起灯绳，守护两盏街灯。首次获胜可佩戴专属灯迹。",night?"later":""),
      path("tide","沉潮海堤",tide?"讨伐海龙 · 龙鳞":!s.tide.tower?"建造潮汐灯塔":"击败霜王后开放",
        tide?"绕开吐息，穿过浪墙。海龙身上的鳞片可以铭刻潮刃。":"在北港建成潮汐灯塔并击败无冕的霜王，即可迎战覆潮海龙。",tide?"":"later"),
      path("atlas","航海图",found===3?"信物已集齐":"九室遗迹 · "+found+"/3",
        s.wins[0]?"进入已通关的秘境探索九室，找回三件信物，解救失散的船员。":"查看世界航线。击败区域首领后，可再探索该地的九室遗迹。"),
      path("bastion","外闸守城",siege?"议事厅Ⅱ · 暮林":"双闸 · "+s.bastion.wins.filter(Boolean).length+" / 6 阶",
        siege?siege+"后开放。可提前查看敌情与布防。":"部署城防器械，抵挡海上的攻势。激战中按 F4 鸣钟抢修。",siege?"later":""),
      path("trade",trouble?"货船求援":"四海航会",trouble?"遇险 × "+trouble:ready?"商路 · 救援":"开市 · 议事厅Ⅱ",
        trouble?"商船发来求救旗语。出海抢回货箱，击退断潮海眼的巨兽。":"开市并将议事厅升至二级，派出商船。途中遇险可亲自出海救援。",trouble?"urgent":ready?"":"later"),
      a.ending?path("voyage","星潮远航",a.voyage?"续航 · 第 "+a.voyage.depth+" 层":"启程 · 海上试炼","三段海路，沿途选择航线与祝福，带回星尘。",a.voyage?"urgent":"")
        :path("ship","东岸船坞",!hall?"议事厅Ⅱ 开放":a.ship?"整备座舰":"建造座舰","升级议事厅，建起自己的座舰。横版小队战斗胜利可为座舰支援充能。",hall?"":"later"),
    ];
  }
  function plans(g, rank){
    return F.zones.slice(0,3).map((z,i)=>{
      const n=g.s.wins[i],prev=i>0&&!g.s.wins[i-1];
      return {z,n,locked:!g.accessible(i,rank),lv:z.lv+rank-1,cores:(i+1)*rank,
        reason:prev?"先通关"+F.zones[i-1].name:"先通关本地第 "+(n+1)+" 阶",
      };
    });
  }
  function prep(g){
    const {s}=g, d=s.saga.ending, r=g.provision;
    const [name,goal,,claim]=g.task;
    const route=F.jobs[F.route(s)].name;
    return [
      d?path("leafOpen","极光灯台",s.canto.wins[0]?"雾尽长歌 · 回望":"雾尽长歌","去极光灯台解开巨鲸绳锁。可由守灯人手记查看灯火与过场。","ending")
        :path("gateGuide",claim?"领取奖励":"当前任务",name,claim?"回港交付任务，领取补给并查看下一步。":goal,claim?"urgent":""),
      path(s.civic.open?"supplies":"civic","军需",r?r.name:s.civic.open?"准备补给":"前往开市",r?r.text:"在城政厅开市后，使用仓库中的物资准备下一场战斗的军需。"),
      path("party","横版远征",s.paused?"小队休整":route,s.paused?"远征暂停中。去查看小队，派他们收集木材、铁矿与符文。":route+"的小队会在你出战时继续远征，带回独有的物资和战兽印记。",s.paused?"":"live"),
    ];
  }
  const cap=(key)=>key?`<kbd>${key}</kbd>`:"";
  const under=(n)=>String(n).padStart(2,"0");
  const light=(s)=>s?`<i class="cross-after" aria-hidden="true"></i>`:"";
  function page(g,rank,{portrait,resource,hot=(_i)=>"X"}){
    const {s}=g;
    const max=1+Math.max(...s.wins);
    const hint="击败两波守卫和首领，带回装备与魂核。通关可解锁更高一阶。";
    const step=(d,label,off)=>`<button class="cross-step" data-act="rank:${d}" aria-label="${label}主线难度" ${off?"disabled":""}>${d>0?"＋":"−"}</button>`;
    const areas=plans(g,rank).map(({z,n,locked,lv,cores,reason},i)=>{
      const tip=locked?reason+"，解锁"+z.name+"第 "+rank+" 阶。":
        z.name+"　·　"+z.note+"。"+(n?"已通关 "+n+" 次。":"首次通关可开启下一段航线。");
      const prompt=locked?reason:"进入 3D　›";
      return `<button class="cross-enter" data-act="enter:${i}" style="--cross-aura:${z.color};--pan:${i*50}%" data-hint="${tip}" ${locked?"disabled":""}>
        <span class="cross-model">${portrait(i)}</span>
        <span class="cross-bio">
          <strong>${z.name}</strong>
          <b>${z.boss}</b>
          <span>推荐 Lv.${lv}<i></i>${n?"已通 "+n+" 次":"尚未通关"}</span>
        </span>
        <span class="cross-boot">
          <span>${resource(3)}魂核 × ${cores}</span>
          <b>${prompt}</b>
        </span>
      </button>`;
    }).join("");
    const paths=routes(g).map(({act,label,mark,tip,signal},i)=>`<button data-act="${act}" data-hint="${tip}" class="cross-go ${signal}" style="--left:${i%2*100}%;--top:${Math.floor(i/2)*100/3}%">
      <span><strong>${label}</strong>${cap(KEYS[i])}</span>
      <span>${light(signal==="urgent")}${mark}</span>
    </button>`).join("");
    const bottom=prep(g).map(({act,label,mark,tip,signal},i)=>`<button class="cross-prep ${signal}" data-act="${act}" data-hint="${tip}">
      ${cap([s.saga.ending?"":"F1","O","P"][i])}<strong>${label}</strong><span>${light(signal==="live")}${mark}</span><i aria-hidden="true">›</i>
    </button>`).join("");
    return `<section class="cross-board">
      <div class="cross-main">
        <div class="cross-head"><h2>主线秘境</h2>
          <div class="cross-shift" data-hint="当前可选最高难度为第 ${max} 阶。每座秘境的挑战阶级分别解锁。">
            ${step(-1,"降低",rank===1)}<strong>第 ${rank} 阶</strong>${step(1,"提高",rank>=max)}
          </div>
        </div>${areas}
      </div>
      <div class="cross-more"><div class="cross-head"><h2>北境诸途</h2>
        <button class="cross-pilot" data-act="pilot" data-hint="掌舵出海 · 营救、追逐、护航与登舰作战。首航由霜港借船。">${s.pilot.moored?"继续登舰":"掌舵出海"} <kbd>${hot(8)}</kbd></button>
        <span>旅程 ${under(Book.progress(s))} / 16</span>
      </div>${paths}</div>
      <div class="cross-note"><span role="status">${hint}</span><span>方向键选择　Enter 确认</span></div>
      <div class="cross-foot">${bottom}</div>
    </section>`;
  }
  function bind(container,focus){
    const board=container.querySelector(".cross-board");
    const note=board.querySelector('[role="status"]');
    const base=note.textContent;
    const write=target=>{
      const text=target?.closest?.("[data-hint]")?.dataset.hint||base;
      if(note.textContent!==text)note.textContent=text;
    };
    board.addEventListener("pointerover",e=>write(e.target));
    board.addEventListener("pointerleave",()=>write(document.activeElement));
    board.addEventListener("focusin",e=>write(e.target));
    board.addEventListener("focusout",e=>write(e.relatedTarget));
    if(focus){
      const rank=board.querySelector('[data-act="'+focus+'"]');
      (rank?.disabled?board.querySelector(".cross-step:enabled"):rank)?.focus({preventScroll:true});
    }
  }
  // Keep navigation spatial as the layout changes and skip unavailable ranks.
  function key(e,box,act){
    const action={KeyM:"close",KeyT:"close",KeyN:"atlas",KeyH:"tide",KeyP:"party",KeyO:"civic",
      F1:"gateGuide",F8:"lantern",F10:"postOpen",F4:"bastion",F7:"trade",
      Minus:"rank:-1",NumpadSubtract:"rank:-1",Equal:"rank:1",NumpadAdd:"rank:1"}[e.code];
    if(action){
      e.preventDefault();
      if (action==="civic"&&box.querySelector('[data-act="supplies"]'))act("supplies");
      else if(!action.startsWith("rank")||box.querySelector('[data-act="'+action+'"]:enabled'))act(action);
      return true;
    }
    const dir={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.code];
    if(!dir)return false;
    e.preventDefault();
    const valid=[...box.querySelectorAll(".cross-board button:enabled")];
    const first=box.querySelector(".cross-enter:enabled");
    const current=document.activeElement;
    let best=Infinity,target=null;
    if(current&&valid.includes(current)){
      const a=current.getBoundingClientRect();
      for(const item of valid){
        if(item===current)continue;
        const b=item.getBoundingClientRect(),horizontal=!!dir[0];
        const gap=horizontal?(dir[0]>0?b.left-a.right:a.left-b.right):(dir[1]>0?b.top-a.bottom:a.top-b.bottom);
        if(gap<-.5)continue;
        const offset=horizontal?Math.abs(b.top+b.bottom-a.top-a.bottom):Math.abs(b.left+b.right-a.left-a.right);
        const score=gap+offset*.38;
        if(score<best){target=item;best=score;}
      }
    }
    (target||(valid.includes(current)?current:first||valid[0]))?.focus({preventScroll:true});
    return true;
  }
  return {routes,plans,prep,page,bind,key};
})();
if(typeof module!=="undefined")module.exports=FrostCrossroads;
