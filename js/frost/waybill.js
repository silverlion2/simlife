"use strict";
// Overlay, road book and travelling compass. All positions are projections
// from the service route, including the lateral forks on the folded map.
const FrostWaybill=(()=>{
  const C=FrostCaravan,W=FrostWayline,R=FrostPostroad;
  const task={gear:"绞盘",fuse:"拆药",rescue:"救人"};
  const pick=c=>c.j.stage===1?0:1;
  const forkTitle=c=>c.j.stage===1?"第一道岔路":"第二道岔路";
  const under=c=>c.todo.find(q=>!q.done);
  const coming=c=>c.action?c.action.item:under(c);
  function clue(g,boss){
    const c=g.caravan,route=R.districts[g.zone];
    if(!c.stopped)return c.hold?"靠近灯车，继续前行":c.salvo?.parried?"拦截成功 · 护车结界 +5":
      c.salvo?"侧面来袭 · 等亮环合拢鸣笛":C.name(c)+"　还剩 "+Math.ceil(c.end-c.d)+" 米";
    if(c.mode==="fork")return forkTitle(c)+"　·　选一条路";
    if(c.mode==="camp")return c.bridge<1&&c.j.stage===3?"吊桥正在落下":"已存至"+C.name(c)+"　·　可再出发";
    if(c.mode==="help"){
      const q=coming(c);
      if(q?.type==="gear")return "启动两座绞盘 · 指针入金区可获铆钉";
      if(q?.type==="fuse")return "赶在引线烧完前拆药";
      return "带伤者登车";
    }
    if(boss)return FrostRoadborn.hint(boss)||["侧闪诱它撞壁","绕到背后打断炉压","低掠躲高翼，光束贴身躲"][g.zone];
    if(c.next>0)return "第二拨来袭　"+c.next.toFixed(1)+" 秒";
    if(c.storms.length)return route.weather+" · 远离落点";
    if(c.j.stage===1&&!c.j.choices[0]&&!c.j.help)return "靠近伤者施救　·　击退护卫";
    if(c.j.stage===1&&under(c))return "靠近货箱拆药　·　当心引线";
    if(g.enemies.some(e=>e.raider&&e.hp>0))return "护住灯车 · 先截住持斧者";
    return C.name(c)+"　·　击退剩余 "+g.enemies.length+" 人";
  }
  function choice(c,btn,panel){
    return R.options[pick(c)].map(([title,help],i)=>btn("postBranch:"+i,
      `<b>${i===0?"西行":"东行"} · ${title}</b><small>${help}</small>`,panel?"post-choice":"")).join("");
  }
  function cue(g){
    const c=g.caravan,q=C.nearest(g),v=c.salvo;
    if(v)return v.parried?"已弹开":v.alert?"鸣笛拦截":"准备鸣笛";
    if(c.action)return (c.action.item.type==="fuse"?"拆除":"施救")+"中　"+c.action.left.toFixed(1)+" 秒";
    if(!c.stopped)return c.follow?"自由行走":"跟随灯车";
    if(c.mode==="camp")return c.j.stage===3&&c.bridge<1?"等待吊桥":"继续出发";
    if(c.mode==="fork")return "选"+R.options[pick(c)][q?.id??0][0];
    if(!q)return "";
    if(q===c.cart)return c.repair>0?"维修冷却 "+Math.ceil(c.repair)+" 秒":"维修灯车";
    return (W.distance(g.h,q)>C.range(c,q)?"前往":"")+(q.type==="gear"?"扳动绞盘":task[q.type]);
  }
  function hud(g,$,hot,boss,btn){
    const c=g.caravan,root=$("#postHud");
    root.hidden=!c||!!g.result;
    if(!c)return null;
    if(g.result)return {region:R.districts[c.j.zone].name,info:c.paid?"签收":"折返"};
    const q=c.cart,j=c.j,ratio=q.hp/q.max;
    const dangerous=c.salvo&&!c.salvo.parried;
    $("#postHp").textContent=q.hp+" / "+q.max;
    $("#postWard").textContent=q.ward?"　盾 "+q.ward:"";
    $("#postHealth").style.width=(100*ratio)+"%";
    root.classList.toggle("risk",ratio<.35);
    $("#postKit").textContent="修理件 × "+j.kits;
    $("#postTracker").textContent=c.mode==="camp"?"已入库":"第 "+Math.min(6,j.stage+1)+" 段";
    const use=$("#postUse"),t=cue(g);
    use.hidden=!t;
    use.disabled=!!c.action||!!c.salvo?.parried||(c.j.stage===3&&c.mode==="camp"&&c.bridge<1);
    use.firstElementChild.textContent=hot(9);
    use.lastElementChild.textContent=t;
    use.classList.toggle("signal",!!dangerous);
    use.classList.toggle("now",!!dangerous&&c.salvo.alert);
    const cart=$("#postService");
    cart.hidden=(!c.fighting&&c.mode!=="help")||!c.j.kits||q.hp===q.max||C.nearest(g)===q;
    cart.disabled=c.repair>0||!!c.action;
    cart.textContent=c.repair>0?Math.ceil(c.repair)+" 秒":"修车";
    const fork=$("#postFork");
    fork.hidden=c.mode!=="fork";
    const live=c.salvo,lever=C.nearest(g);
    const bar=$("#postClock");
    const gear=lever?.type==="gear"&&W.distance(g.h,lever)<2.29;
    bar.hidden=!(dangerous||gear||c.action);
    if(!bar.hidden){
      bar.classList.toggle("mesh",gear);
      bar.style.setProperty("--width",gear?"32.6%":dangerous?live.window/live.max*100+"%":"100%");
      const progress=gear?C.needle(c,lever):dangerous?1-live.t/live.max:1-c.action.left/c.action.total;
      bar.style.setProperty("--at",100*progress+"%");
    }
    if(!fork.hidden&&fork.dataset.stage!==String(j.stage)){
      fork.dataset.stage=j.stage;
      fork.innerHTML=choice(c,btn,false);
    }
    const ready=!c.stopped&&g.time<c.storyUntil&&!c.hold&&!dangerous&&c.story>=0;
    const cut=$("#postLine");
    cut.hidden=!ready;
    if(ready)cut.textContent=R.districts[g.zone].voice[c.story];
    return {region:boss?R.districts[g.zone].chief:R.districts[g.zone].name+"　·　"+R.grades[g.rank-1],info:clue(g,boss)};
  }
  function labels(view,label){
    const g=view.game,c=g.caravan;
    if(!c||g.result||view.frozen)return;
    for(const q of c.todo){
      if(q.done)continue;
      const [x,y]=view.project(q,q.type==="rescue"?1.8:2.11);
      const text=q.type==="fuse"?"引线 "+Math.ceil(q.time)+" 秒":q.type==="gear"&&c.fighting?"封锁":task[q.type];
      label(text,x,y,q.type==="fuse"?"#ffb684":"#ffdb97",14);
    }
    for(const q of c.signs){
      const [x,y]=view.project(q,2.69);
      label(R.options[pick(c)][q.id][0],x,y,"#fff1c7",15);
    }
    const [x,y]=view.project(c.cart,2.88);
    const pen=view.ctx;
    if(c.fighting||c.salvo){
      const w=54;
      pen.fillStyle="#100f0c";
      pen.fillRect(x-w/2-1,y-1,w+2,7);
      pen.fillStyle=c.cart.hp<c.cart.max*.34?"#ff844a":"#f5cd79";
      pen.fillRect(x-w/2,y,w*c.cart.hp/c.cart.max,5);
      if(c.cart.ward){
        pen.fillStyle="#9ae9fa";
        pen.fillRect(x-w/2,y-3,w*Math.min(c.cart.ward/(c.cart.max*.29),1),2);
      }
    }
    const v=c.salvo;
    if(v&&!v.parried){
      const r=29+32*v.t/v.max;
      pen.save();
      pen.lineWidth=2.3;
      pen.shadowColor="#030510";pen.shadowBlur=4;
      for(const side of [-1,1]){
        pen.strokeStyle="#ffe7a5";
        const theta=side*Math.PI/2;
        pen.beginPath();
        pen.arc(x,y,29,-theta-.64,-theta+.64);
        pen.stroke();
        pen.strokeStyle=v.alert?"#76ffeb":"#ff8c49";
        pen.beginPath();
        pen.arc(x,y,r,-theta-.78,-theta+.78);
        pen.stroke();
      }
      pen.restore();
    }
    for(const e of g.enemies){
      if(!e.raider||e.hp<=0)continue;
      const [a,b]=view.project(e,2.48);
      label(e.raider.wind>0?"劈车":"◆",a,b,"#ffd28a",13);
    }
  }
  function hit(view,x,y){
    const c=view.game.caravan;
    if(!c)return null;
    for(const p of C.interactable(c)){
      const [a,b]=view.project(p,1.03);
      if(Math.hypot(a-x,b-y)<(p===c.cart?33:28))return p;
    }
    return null;
  }
  function mini(canvas,g){
    const ctx=canvas.getContext("2d"),c=g.caravan;
    const scale=c.stopped?10.1:7.29;
    const middle=c.stopped?c.site:g.h;
    const x=p=>160+(p.x-middle.x)*scale,y=p=>160+(p.z-middle.z)*scale;
    const mark=(p,r,ink,edge="")=>{
      ctx.beginPath();
      ctx.arc(x(p),y(p),r,0,Math.PI*2);
      ctx.fillStyle=ink;ctx.fill();
      if(edge){ctx.strokeStyle=edge;ctx.lineWidth=2;ctx.stroke();}
    };
    ctx.save();
    ctx.setTransform(1,0,0,1,0,0);
    ctx.fillStyle="#0e1922";
    ctx.fillRect(0,0,320,320);
    for(const lane of c.map.roads){
      if(lane.from.z<middle.z-37||lane.to.z>middle.z+37)continue;
      ctx.beginPath();
      lane.points.forEach(p=>ctx.lineTo(x(p),y(p)));
      ctx.strokeStyle=lane===c.route?"#84603a":"#384549";
      ctx.lineWidth=lane.r*scale*2;
      ctx.stroke();
    }
    for(const p of c.map.stations)if(Math.abs(p.z-middle.z)<43)mark(p,p.r*scale,p===c.site?"#4c4138":"#39444a","#b08c52");
    if(c.route&&!c.stopped){
      ctx.beginPath();
      c.route.points.forEach(p=>ctx.lineTo(x(p),y(p)));
      ctx.setLineDash([6,6]);ctx.strokeStyle="#fadc9a";ctx.lineWidth=3;ctx.stroke();
      ctx.setLineDash([]);
    }
    for(const p of g.enemies)if(p.hp>0)mark(p,p.kind===2?12:7,p.raider?"#ff8d42":"#e0504d","#ffbf91");
    for(const p of c.todo.concat(c.signs))if(!p.done)mark(p,9,"#97f0c7","#102130");
    mark(c.cart,12,"#faad3a","#fff6cd");
    ctx.translate(x(g.h),y(g.h));ctx.rotate(-g.h.angle);
    ctx.beginPath();ctx.moveTo(0,17);ctx.lineTo(-13,-12);ctx.lineTo(0,-8);ctx.lineTo(13,-12);ctx.closePath();
    ctx.fillStyle="#c1fbff";ctx.fill();ctx.lineWidth=3;ctx.strokeStyle="#0a1722";ctx.stroke();
    ctx.restore();
  }
  function chart(c,g){
    const x=p=>178+p.x*2.1,y=p=>419+p.z*388/Math.abs(c.arena.z);
    const ink="#e6bd75",dim="#6e7577",bright="#a1ffe5";
    const track=c.map.roads.map(l=>{
      const selected=Array.from({length:Math.min(6,c.j.stage)},(_,i)=>W.road(c.map,i,c.j.choices)).includes(l);
      return `<polyline points="${l.points.map(p=>x(p).toFixed(1)+","+y(p).toFixed(1)).join(" ")}" fill="none" stroke="${l===c.route?bright:selected?ink:dim}" stroke-width="${l===c.route?3:2}" stroke-dasharray="${selected?"none":"6 4"}" />`;
    }).join("");
    const stops=c.map.stations.map(p=>{
      const s=[0,1,3,4,5,7,8].includes(p.id);
      return `<g transform="translate(${x(p)},${y(p)})"><circle r="${p===c.site?7:5}" stroke="${p===c.site?bright:ink}" stroke-width="2" fill="#151a1c"/><text y="6" x="${s?14:-14}" text-anchor="${s?"start":"end"}" fill="${p===c.site?bright:"#eadcbf"}">${R.districts[g.zone].posts[p.id]}</text></g>`;
    }).join("");
    return `<svg class="post-map" viewBox="0 0 356 450" role="img" aria-label="所在位置，${C.name(c)}">${track}${stops}<g transform="translate(${x(c.cart)},${y(c.cart)})"><path fill="#ffd789" stroke="#1b1410" stroke-width="1.6" d="M0 -12 8 0 0 12 -8 0Z"/><circle r="3" fill="#a45122"/></g></svg>`;
  }
  function panel(g,{title,btn,hot}){
    const c=g.caravan,d=R.districts[g.zone],j=c.j,step=g.s.road.journey;
    const action=cue(g);
    const act=c.mode==="fork"?choice(c,btn,true):action?btn("postUse",action,"primary"):"";
    const boss=g.enemies.find(e=>e.kind===2);
    title(d.name+"　·　"+R.grades[g.rank-1],`<div class="post-atlas">
      <div class="post-folio">${chart(c,g)}</div>
      <div class="post-instruction">
        <div class="post-salute">目的地　${d.town}　·　${d.parcel}</div>
        <h2>${clue(g,boss)}</h2>
        <p>按 <kbd>${hot(9)}</kbd> 随车或交互。也可以直接点击路标、伤者、货箱或绞盘，骑士会自行前往。</p>
        <p>遇到侧袭，看准亮环鸣笛，或贴车朝来袭方向按住 <kbd>${hot(6)}</kbd> 架盾。用身体拦在斧手与车之间，或攻击打断重劈。</p>
        <p>战斗时靠近灯车维修。在桥头击退敌人后，启动左右两座绞盘。指针进入金区时操作能多得铆钉。</p>
        <p>车况 ${c.cart.hp} / ${c.cart.max}　·　修理件 ${j.kits}　·　${FrostDepot.watch(c.time)}</p>
        <small>安全站　${C.stampName(step)}　·　按 T 暂回霜港。<br>当前路段未完成时，会从上个安全站重新出发。</small>
        <div class="post-buttons">${act}${btn("close","继续游戏")}</div>
      </div></div>`,true);
  }
  return {mini,hud,hit,labels,panel};
})();
