"use strict";
// The register is a proposal until the player pays for a brass board.
// It can be read with a new character, including all three live models.
const FrostAbbeyUI = (() => {
  const A = typeof module !== "undefined" ? require("./abbey") : FrostAbbey;
  const F = typeof module !== "undefined" ? require("./flail") : FrostFlail;
  const G = typeof module !== "undefined" ? require("./model") : Frost;
  const K = typeof module !== "undefined" ? require("./kits") : FrostKits;
  const P = typeof module !== "undefined" ? require("./company") : FrostCompany;
  const { min, max, cos, sin, atan2, PI } = Math;
  const ord = ["Ⅰ","Ⅱ","Ⅲ"], hues = ["#82e2e2","#ffd488","#efa2c8"];
  const clock = (ms) => (ms/1000).toFixed(2) + " 秒";
  const short = (t) => (Math.ceil(10*max(0,t-1e-8))*.1).toFixed(1);
  const slot = (p) => G.slots[p.slot];
  const stance = ["沉锚回拖，留意返程。","半血后横扫会折返。","横扫必定折返，内侧更险。"];
  const state = () => ({ rank: 1, board: 0, post: 1, stamp: false });
  function open(s,u,origin) {
    const rank=A.tiers.findIndex((_,j) => A.can(s,j+1) && !s.abbey.wins[j]);
    u.rank=origin>=1 && origin<=3 ? origin : rank<0 ? max(1,s.abbey.wins.filter(Boolean).length) : rank+1;
    if (!A.owns(s,u.board)) u.board=0;
    u.stamp=false;
  }
  function need(s,rank) {
    if(rank>1 && !s.abbey.wins[rank-2])return "先赢下「"+A.tiers[rank-2].name+"」";
    if(!s.wins[rank-1])return "先通关"+G.zones[rank-1].name;
    return "";
  }
  const full = (s) => s.bag.length >= K.carry && s.kits.chest.length >= K.capacity;
  function payment(s,i) {
    const price=A.price(s,i);
    return price && price.every((n,j)=>n<=s.company.loot[j]);
  }
  function money(s,i) {
    return A.boards[i].price.map((n,j) => n ?
      '<span class="'+(s.company.loot[j]<n?"debtor":"")+'">'+P.names[j]+" "+s.company.loot[j]+"/"+n+"</span>" : "").join("　");
  }
  const marks = (mask) => '<span class="chain-marks">'+hues.map((ink,i)=>
    '<i style="--ink:'+ink+'" data-on="'+!!(mask&(1<<i))+'"></i>').join("")+"</span>";
  function stair(s,u,k) {
    const r=k+1, n=s.abbey.wins[k];
    const cap=need(s,r), score=s.abbey.best[k];
    const label=cap || (n ? "胜 "+n+"　"+clock(score) : "初次追猎");
    return '<button class="chain-tier" data-act="chainRank:'+r+'" aria-pressed="'+(u.rank===r)+'">'+
      '<span><b>'+ord[k]+"</b>"+A.tiers[k].name+"</span><small>"+label+"</small>"+
      (s.abbey.full&(1<<k) ? '<i class="chain-perfect">一役三断</i>' : marks(s.abbey.seals[k]))+"</button>";
  }
  function page(g,v,u,{title,btn,detailTools,icon}) {
    const s=g.s,k=u.rank-1, rank=u.rank, q=A.tiers[k], b=u.board, task=A.boards[b];
    const owned=A.owns(s,b), wait=need(s,rank), cost=payment(s,b);
    const saveAngle = v.inspection?.chain ? v.inspection.angle() : undefined;
    const chosen=task.slots[u.post];
    const calls=A.boards.map((a,j)=>'<button data-act="chainBoard:'+j+'" aria-pressed="'+(j===b)+'">'+
      a.name+(A.owns(s,j)?"":"<small>待铸</small>")+"</button>").join("");
    const orders=A.sites.map((p,i)=>'<button class="chain-order" aria-pressed="'+(u.post===i)+
      '" data-act="chainMark:'+i+'" style="--ink:'+hues[i]+'">'+icon(task.slots[i])+
      '<strong>'+G.slots[task.slots[i]]+"</strong><span>"+p.name+"绞盘"+(u.post===i?"　◆":"")+"</span></button>").join("");
    const book=owned ?
      '<span>先引锤砸断<b style="color:'+hues[u.post]+'">'+A.sites[u.post].name+'绞盘</b>，胜出后掉落'+G.slots[chosen]+'。可临场改选。</span>' :
      !s.abbey.wins[0] ? "初胜后可用横版远征物资铸造新铭板。" :
        (u.stamp?"本次扣除　":"小队仓库　")+money(s,b);
    const main=!owned ?
      btn(u.stamp?"chainPay:"+b:"chainQuote:"+b, u.stamp?"确认扣料并铸造":"永久铸造"+task.name+"板","primary",!cost) :
      wait ? btn("gates",wait+" ›","primary") :
      btn("chainEnter:"+rank,"出战　·　"+q.name,"primary");
    const second=u.stamp ? btn("chainCancel","取消") : owned ?
      (wait ? btn("close","返回港口") : btn("gates","秘境之门")) : btn("chainBoard:0","使用兵械板");
    const warning=full(s) ? '<span class="chain-full">行装和仓库均满，战利品可能被分解。</span>' : "";
    const staff='<div class="chain-codex">'+
      '<div class="chain-ranks">'+A.tiers.map((_,i)=>stair(s,u,i)).join("")+"</div>"+
      '<div class="chain-rule"><b>击败曳锚人</b><span>'+stance[k]+'</span><small>魂核 ×'+rank+" 起</small></div>"+
      '<div class="chain-caption"><strong>打捞铭板</strong><span>断几座绞盘，至少开几孔。首座决定部位。</span></div>'+
      '<div class="chain-boards" role="group" aria-label="铭板">'+calls+'</div>'+
      '<div class="chain-orders" role="group" aria-label="首盘指引">'+orders+'</div>'+
      '<div class="chain-bill" aria-live="polite">'+book+"</div>"+
      '<div class="chain-count"><b>三断</b>同场断尽三盘再获胜，额外获得 2 枚魂核。'+warning+'</div>'+
      '<div class="chain-accept">'+second+main+"</div></div>";
    const hero='<article class="showpiece">'+detailTools+
      '<div class="chain-caption"><strong>'+A.boss+'</strong><span>生命 '+q.hp+"　韧性 "+q.poise+"</span></div>"+
      '<canvas id="chainModel" width="880" height="1024" tabindex="0" aria-label="曳锚人模型，拖动旋转，滚轮缩放"></canvas>'+
      '<div class="chain-story">'+q.line+'</div></article>';
    title(A.title,'<section class="display-case chain-desk" data-rank="'+rank+'">'+hero+staff+"</section>",true);
    const canvas=document.getElementById("chainModel");
    v.preview(canvas,{ foe:{ kind:2, abbey:k } },undefined,undefined,saveAngle);
    if(v.inspection)v.inspection.chain=true;
  }
  function select(g,u,cmd,n) {
    if(!g.town || g.result)return false;
    if(cmd==="chainRank" && Number.isInteger(n) && n>=1 && n<=3)u.rank=n;
    else if(cmd==="chainBoard" && Number.isInteger(n) && A.boards[n])u.board=n;
    else if(cmd==="chainMark" && Number.isInteger(n) && A.sites[n])u.post=n;
    else if(cmd==="chainQuote" && n===u.board && payment(g.s,n)){
      u.stamp=true;
      return true;
    } else if(cmd!=="chainCancel")return false;
    u.stamp=false;
    return true;
  }
  function aim(r,p) {
    if(!p || p.broken || r.finished || r.failed)return null;
    // Approach the far side of the drum on the line from the keeper.
    // Do not move an already launched head by changing this waypoint.
    const head=r.action?.start || r.owner;
    return F.point(p,F.bearing(head,p),1.417);
  }
  const active = A.current;
  function target(r,u) {
    const post=r.posts[u.post];
    if(post&&!post.broken)return post;
    return r.posts.filter((b)=>!b.broken).sort((a,b)=>F.distance(a,r.owner)-F.distance(b,r.owner))[0];
  }
  const cueTitle=(r)=>{
    const a=r.action,l=active(a);
    if(l)return F.names[l.id]+(a.t<a.track?" · 追踪":a.t<l.t?"　"+short(l.t-a.t)+" 秒":l.id===5?" · 已架反":" · 出手");
    if(r.owner.opening>0)return (r.owner.turned?"追斩 +82%":"空门 +32%")+"　"+short(r.owner.opening)+" 秒";
    if(r.skip)return "后跳 · 留意横扫";
    return r.phase?"涨潮 · 锤速加快":"引锤断盘　·　M 看战场";
  };
  function status(g) {
    const r=g.abbey;
    return { region:A.title+" · "+r.q.name, info:cueTitle(r) };
  }
  function guidance(g,u) {
    const r=g.abbey,p=target(r,u),c=A.cue(g),a=r.action,l=active(a);
    const count=r.order.length, first=r.posts[r.order[0]];
    let title=p ? (first ? slot(first)+" · "+count+" 孔起" : p.name+"绞盘 · "+slot(p)) : "三断 · "+slot(first);
    let text=p?"点此前往"+p.name+"绞盘后方":"击败曳锚人领取";
    let state=p?"guide":"open", fill=count/3;
    if(a && l) {
      fill=a.t<l.t ? a.t/l.t : 1-(a.t-l.t)/(l.end-l.t);
      const occluded=a.stop && a.stop.leg===l ? a.stop.post : null;
      if(l.id===5) { text=occluded?"反掷向"+occluded.name+"绞盘":"已架反 · 追击";state="open"; }
      else if(c && !c.clear) {
        title=F.names[c.leg.id]+"　"+short(c.eta)+" 秒";
        state="danger";
        text=c.leg.id===1 || c.leg.id===4 ? "贴身或退出弧线" : c.leg.id===3 ? "回拖 · 侧移或架反" : "侧移或迎锤架反";
      }else if(occluded) {
        title=occluded.name+"盘 · "+slot(occluded);
        text=a.t<a.track ? "守住身位 · 正在瞄准" : "绞盘将挡住锤头";
        state="open";
      }else text=l.id===0 ? "避开后留意回拖" : "已避开这道锤路";
    } else if(r.owner.opening>0 && r.owner.turned) {
      title="断链 · 追斩 +82%";
      text="抓紧近身反击";
      state="open";
      fill=r.owner.opening/1.994;
    }
    return {title,text,state,fill:F.clamp(fill),p,badge:count+"/3"};
  }
  function bearing(view) {
    const e=view?.camera?.matrixWorld?.elements;
    return e ? -atan2(e[2],e[0]) : 0;
  }
  function order(g,u,v,el) {
    if(!g.abbey||g.result) {
      if(el.dataset.chain) {
        el.hidden = true;
        delete el.dataset.chain;
        el.removeAttribute("title");
        el.querySelector("#lightBearing").style.visibility="";
      }
      return;
    }
    const q=guidance(g,u);
    el.hidden=false;
    if(el.dataset.chain!==q.state)el.dataset.chain=q.state;
    for(const [k,label] of [["strong",q.title],["span",q.text],["b",q.badge]]) {
      const t=el.querySelector(k);
      if(t.textContent!==label)t.textContent=label;
    }
    const b=el.querySelector("#lightBearing"),p=aim(g.abbey,q.p);
    b.style.visibility=p?"visible":"hidden";
    if(p)b.style.transform="rotate("+Math.round((bearing(v)+PI-F.bearing(g.h,p))*180/PI)+"deg)";
    const label=p?"前往"+q.p.name+"绞盘后方　·　M 查看战场":"M 查看战场";
    if(el.title!==label)el.title=label;
    el.querySelector("i").style.transform="scaleX("+q.fill.toFixed(3)+")";
  }
  function route(g) {
    const a=g.abbey.action,l=active(a);
    if(!l)return [];
    const first=max(a.t,l.t), last=l===a.stop?.leg?a.stop.t:l.end;
    if(first>last)return [];
    const pts=[F.pos(l,first)];
    for(let i=1;i<l.points.length-1;i++){
      const t=l.t+l.step*i;
      if(t>first && t<last)pts.push(l.points[i]);
    }
    pts.push(F.pos(l,last));
    return pts.filter(p=>l.id===5 || p.y<F.body.high+F.body.r+l.radius);
  }
  // Both the paused chart and the compass use the current, clipped
  // flight. The chart alone turns to match the player's camera heading.
  /**
   * @param {HTMLCanvasElement} canvas
   * @param {{camera?:any}|null} v
   * @param {ReturnType<typeof state>|null} u
   */
  function mini(canvas,g,v=null,u=null) {
    const c=canvas.getContext("2d"), r=g.abbey, large=!!v;
    if (!c) return;
    const rotation=bearing(v);
    const ring=(p,d,bg,color,w=.1)=>{
      c.beginPath();
      c.arc(p.x,p.z,d,0,2*PI);
      if(bg){c.fillStyle=bg;c.fill();}
      if(color){c.strokeStyle=color;c.lineWidth=w;c.stroke();}
    };
    const line=(pts,tint,w)=>{
      c.beginPath();
      for(const p of pts)c.lineTo(p.x,p.z);
      c.strokeStyle=tint;
      c.lineWidth=w;c.stroke();
    };
    const zero={x:0,z:0};
    c.save();
    c.clearRect(0,0,canvas.width,canvas.height);
    if(!large){c.fillStyle="#15141a";c.fillRect(0,0,canvas.width,canvas.height);}
    const scale=canvas.width/23.46;
    c.translate(canvas.width/2,canvas.height/2); c.scale(scale,scale);
    c.rotate(rotation);
    c.lineCap="round";
    c.lineJoin="round";
    ring(zero,F.rim,"#121a20e8","#b88242",.154);
    for(const d of [2.61,5.43,8.52,10.08])ring(zero,d,null,"#b1a07e48",.057);
    if(large)for(let j=0;j<48;j++) {
      const a=PI*j/24;
      line([F.point(zero,a,10.087),F.point(zero,a,j%3?9.91:9.507)],"#92734a",.046);
    }
    const enemy=r.owner, pts=route(g), l=active(r.action);
    if(pts.length) {
      const rebound=l.id===5;
      line(pts,rebound?"#57ffd695":"#ed4e3991",rebound?.31:(F.body.r+l.radius)*2);
      line(pts,rebound?"#afffce":"#ffb084",.117);
      const p=pts.at(-1);
      ring(p,.258,"#efd376","#241009");
      if(r.action.t>=l.t)ring(pts[0],l.radius,"#ffc16e","#271604");
    }
    const go=large && u ? target(r,u) : null, safe=go&&aim(r,go);
    if(go && safe){
      c.setLineDash([.13,.18]);
      line([enemy,go,safe],hues[go.id],.094);
      c.setLineDash([]);
      ring(safe,.38,null,"#acf7d2",.105);
    }
    for(const p of r.posts) {
      const color=hues[p.id];
      ring(p,.797,p.broken?"#323236":"#110f12",color,.153);
      if(p.broken){
        line([{x:p.x-.387,z:p.z},{x:p.x-.113,z:p.z+.281},{x:p.x+.417,z:p.z-.324}],color,.193);
      }else ring(p,.366,color);
      if(large){
        c.save();
        c.translate(p.x,p.z); c.rotate(-rotation);
        c.textAlign="center"; c.fillStyle=color;
        c.font="bold 0.886px sans-serif";
        c.lineWidth=.196; c.strokeStyle="#0d1015";
        const text=p.name+" · "+slot(p);
        c.strokeText(text,0,-1.187); c.fillText(text,0,-1.187);
        c.restore();
      }
    }
    c.save(); c.translate(enemy.x,enemy.z); c.rotate(PI/4);
    c.fillStyle="#e85533"; c.fillRect(-.537,-.537,1.074,1.074);
    c.strokeStyle="#ffdda3";c.lineWidth=.147;c.strokeRect(-.537,-.537,1.074,1.074);c.restore();
    c.translate(g.h.x,g.h.z);c.rotate(-g.h.angle);
    c.beginPath();c.moveTo(0,.944);c.lineTo(.628,-.639);
    c.lineTo(0,-.391);c.lineTo(-.628,-.639);c.closePath();
    c.fillStyle="#ffdf78";c.strokeStyle="#201410";c.lineWidth=.237;c.stroke();c.fill();
    c.restore();
  }
  function instructions(g,v,u,{title,btn,hot,icon}) {
    const r=g.abbey;
    const lit=r.order.length,p=r.posts[r.order[0]];
    const links=r.posts.map((b,i)=>'<button data-act="chainAim:'+i+'" style="--ink:'+hues[i]+'" '+
      (b.broken?"disabled":"")+'>'+icon(b.slot)+'<b>'+b.name+"盘　"+slot(b)+"</b><span>"+
      (b.broken?(b===p?"已定向":"已断"): "前往后方 ›")+"</span></button>").join("");
    const go=guidance(g,u);
    const guard=hot(6);
    title(A.title+"　·　"+r.q.name,'<section class="chain-field chain-desk">'+
      '<div class="chain-chart"><canvas id="chainChart" width="896" height="896" role="img" aria-label="曳锚人、玩家、锤路与绞盘相对位置"></canvas>'+
      '<div>◆ 曳锚人　 <b>▲ 你</b>　 <i>○ 引锤站位</i></div></div>'+
      '<div class="chain-tactics">'+
      '<div class="chain-heading"><b>'+cueTitle(r)+'</b><span>'+go.text+"</span></div>"+
      '<div class="chain-help"><span><b>诱击</b>站在绞盘背面，等橙线转红。锤头撞上绞盘会卡住，贴近追斩。</span>'+
      '<span><b>回拖</b>沉锚落地后沿原路收回。遇横扫贴身或退到弧外。'+stance[r.level]+"</span>"+
      '<span><b>架反</b>朝锤头来向按 <kbd>'+guard+'</kbd>。附近有完整绞盘时，锤头会弹向它。</span></div>'+
      '<div class="chain-caption"><strong>断盘 '+lit+' / 3</strong><span>'+(p ? "胜出掉落"+slot(p)+"，至少 "+lit+" 孔" : "首盘决定胜利掉落的部位")+"</span></div>"+
      '<div class="chain-pins">'+links+"</div>"+
      '<div class="chain-accept">'+btn("leave","放弃追猎")+btn("close","继续战斗","primary")+"</div>"+
      "</div></section>",true);
    const canvas = document.getElementById("chainChart");
    if (canvas instanceof HTMLCanvasElement) mini(canvas,g,v,u);
  }
  function result(g,{title,btn,prize}) {
    const r=g.abbey, victory=r.granted, m=g.summary, n=r.order.length;
    const tip=victory ? r.first && !r.level ? "可用横版远征物资铸造其他三块铭板。" :
      r.unlocked?"首次在这一阶打断全部绞盘。三断已记入追猎簿。":
      n<3?"下次试着把锤头引向剩下的绞盘，每断一座可多保底一孔。":r.q.line :
      !n ? "第一记沉锚先站在南盘后方，等锤头撞上它再近身。":
      r.phase?"涨潮后出锤加快。红弧消失之前，小心折返。":"注意落地后的回拖。按 M 可暂停查看锤路。";
    const earned = victory ? "<p>魂核 +"+m.core+"　经验 +"+m.xp+"　金币 +"+m.gold+"</p>"+prize :
      "<p>本场铭板保留，未结算战利品。回港可更换铭板。</p>";
    const loot=n?slot(r.posts[r.order[0]])+"　·　至少 "+n+" 孔":"未定向";
    const path=n?r.order.map(j=>'<b style="color:'+hues[j]+'">'+A.sites[j].name+'盘</b>').join("　›　"):"无";
    title(A.title+" · "+(victory?"胜利":"落败"),
      '<div class="outcome"><div class="combat-spread" tabindex="0" data-scroll role="region" aria-label="追猎记录与战利品">'+
      '<section class="chain-end"><h3>'+r.q.name+"　·　"+A.boss+"　"+(victory?(r.best?"新纪录　":"")+clock(r.elapsed):"")+"</h3>"+
      '<p>断盘顺序　'+path+"　"+marks(r.mask)+'</p><p>架反 '+r.parries+'　反掷断盘 '+r.deflected+'　避开 '+r.tumbles+'　中锤 '+r.hits+'</p>'+
      '<p>'+tip+'</p></section><section class="eve-earned"><h3>'+(victory ? loot : "再战准备")+"</h3>"+earned+"</section>"+
      '</div><div class="post-buttons">'+btn("home","返回霜港")+btn("chainLog","更换铭板")+
      btn("retry","再战"+r.q.name,"primary")+"</div></div>",true,false);
  }
  return {state,open,need,payment,select,page,aim,target,order,status,guidance,mini,instructions,result,route};
})();
if(typeof module!=="undefined")module.exports=FrostAbbeyUI;
