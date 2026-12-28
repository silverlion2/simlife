"use strict";
// The same orthogonal plan is used in both maps. Even when a roof is
// faded by the camera the underlying footprint still blocks a swing.
const FrostNightmap=(()=>{
  const D=FrostNightfall,W=FrostCurfew,L=FrostLampline,H=FrostNightdesk;
  const {max,min,ceil,hypot,PI}=Math;
  const dist=(p,q)=>hypot(p.x-q.x,p.z-q.z);
  const hotkey=(g,hot)=>W.objective(g).replaceAll(" Z "," "+hot(9)+" ");
  const crew=v=>v.crew.map(p=>p.name+" · "+L.assists[p.id]).join("　");
  const tint=p=>p===W.bell?"#f4ce6d":"#"+Art.watchlights.ink(p).toString(16).padStart(6,"0");
  // Use the actual rectangles drawn this frame. A cropped pendant can
  // still be reached at its seal, never through an invisible nameplate.
  const sheets=new WeakMap();
  const cropped=(view,p)=>view.watches?.lights.some(l=>l.p===p&&l.cropped);
  const reserve=(x,y,w,h)=>({left:x-w,top:y-h,right:x+w,bottom:y+h});
  function labels(view,draw){
    const g=view.game,v=g.vigil;
    sheets.delete(view);
    if(!v||g.result||view.frozen)return;
    const open=!W.battle(v),near=W.ready(g);
    const points=W.aims(v).filter(p=>open||p===v.order||p===near);
    const mirrors=g.enemies.filter(e=>e.hp>0&&e.mimic);
    if(!points.length&&!mirrors.length)return;
    const avoid=FrostView.captionBounds();
    const slips=[],captions=[];
    sheets.set(view,{v,slips,captions});
    function face(e,h,r){
      const [x,y]=view.project(e,h);
      avoid.push(reserve(x,y,r,r));
    }
    face(g.h,1.67,25);
    for(const e of g.enemies)if(e.hp>0)face(e,e.kind===2?2.52:1.79,e.kind===2?34:21);
    function write(text,anchors,tone,size,p=null){
      const width=size*text.length*.5+4;
      for(const [px,py] of anchors){
        if(px<0||px>view.w)continue;
        const x=max(width+6,min(view.w-width-6,px));
        for(const dy of [0,-22,22,-44,44]){
          const y=py+dy;
          const r=reserve(x,y-size*.4,width,12);
          if(r.top<6||r.bottom>view.h-86||avoid.some(b=>
            r.left<b.right+3&&r.right>b.left-3&&r.top<b.bottom+3&&r.bottom>b.top-3))continue;
          avoid.push(r);
          captions.push(r);
          if(p)slips.push({p,r});
          draw(text,x,y,tone,size);
          return;
        }
      }
    }
    for(const e of mirrors){
      const [x,y]=view.project(e,2.921);
      avoid.push(reserve(x,y+4,32,7));
      write(e.veiled?"替身":"照破",[[x,y-12]],e.veiled?"#9effef":"#ffd090",13);
    }
    for(const p of points){
      const bell=p===W.bell;
      const anchors=[view.project(p,.273)];
      if(!cropped(view,p))anchors.unshift(view.project(p,bell?1.837:Art.watchlights.lower+.314));
      write((v.order===p?"前往 · ":"")+(bell?"鸣钟":p.role+"灯"),anchors,"#ffdfa2",14,p);
    }
  }
  // Combat can leave several seals selectable even while the lamp
  // captions are suppressed. Loot must not cover these click targets.
  function anchors(view,p){
    const targets=[{xy:view.project(p,.1),r:22}];
    if(!cropped(view,p))targets.push({xy:view.project(p,p===W.bell?.861:Art.watchlights.lower-.566),r:24});
    return targets;
  }
  function reserved(view){
    const page=sheets.get(view),v=view.game.vigil;
    const bounds=page?.v===v?page.captions.slice():[];
    for(const p of W.aims(v)){
      for(const {xy:[x,y],r} of anchors(view,p))bounds.push(reserve(x,y,r,r));
    }
    return bounds;
  }
  function hit(view,x,y){
    const g=view.game,v=g.vigil;
    if(!v||g.result||view.frozen)return null;
    const aims=W.aims(v),page=sheets.get(view);
    if(page?.v===v)for(const {p,r} of page.slips){
      if(x>=r.left&&x<=r.right&&y>=r.top&&y<=r.bottom&&aims.includes(p))return p;
    }
    let point=null,score=1;
    for(const p of aims){
      for(const {xy:[a,b],r} of anchors(view,p)){
        const d=hypot(x-a,y-b)/r;
        if(d<score){score=d;point=p;}
      }
    }
    return point;
  }
  function hud(g,$,hot,boss){
    const v=g.vigil,root=$("#eveHud");
    root.hidden=!v||!!g.result;
    if(!v)return null;
    if(g.result)return {region:D.nights[v.chapter].name,info:v.granted?"灯火长明":"折返"};
    const u=v.tie,p=W.ready(g),usable=p&&(p===W.bell||L.available(v,p));
    const danger=u&&dist(u.lamp,g.h)>u.lamp.maxLength-.91;
    const goals=W.aims(v);
    const heading=v.phase==="boss"?(v.strings?"断丝 "+v.strings.count+"/3":"鸣钟迎战"):
      v.phase==="gather"?"前往中街":W.titles[v.chapter]+" "+v.kept.length+"/2";
    $("#evePhase").textContent=heading;
    $("#eveTally").textContent="扫击 "+v.swept;
    $("#eveMeters").hidden=!u;
    if(u){
      $("#eveLength").style.width=(100*max(0,u.left)/u.lamp.duration)+"%";
      $("#eveLength").style.backgroundColor=tint(u.lamp);
      $("#eveMode").textContent=u.lamp.role+"　"+u.left.toFixed(1)+" 秒";
      $("#eveHit").textContent=danger?"将绷断":"命中 "+u.hits;
      $("#eveHit").classList.toggle("eve-hot",!!danger);
    }
    const spare=$("#eveSupport");
    spare.textContent=v.support?v.support.name+" · "+v.support.effect+"！":g.s.paused?"远征暂停":v.stores?"援助已备 "+v.stores+" / 3":"远征援助 "+v.calls+" 次";
    spare.classList.toggle("eve-full",!!v.stores||!!v.support);
    const use=$("#eveUse");
    const go=!usable&&!W.battle(v)&&goals.length>0;
    const pick=go&&goals.reduce((a,b)=>dist(a,g.h)<dist(b,g.h)?a:b);
    use.hidden=!usable&&!go;
    if(!use.hidden){
      const target=go?pick:p;
      use.disabled=v.starting>0||(!go&&g.h.dash>0);
      use.dataset.act=go?"eveGo:"+pick.i:"eveUse";
      use.querySelector("kbd").hidden=!!go;
      use.querySelector("kbd").textContent=hot(9);
      use.querySelector("span").textContent=(go?"前往":"")+(target===W.bell?(go?"钟印":"鸣钟"):(!go?"牵":"")+target.role+"灯");
    }
    const iron=boss?.wind?.lord?boss.wind.move:null;
    const text=hotkey(g,hot);
    const info=iron&&!v.embers.flare&&!v.flame?iron.name+" · "+iron.hint:text;
    return {region:boss?boss.name:D.nights[v.chapter].name+"　·　"+D.difficulties[v.rank-1],info};
  }
  // Gold thread follows the navigable lanes. These fine marks belong
  // only on the unfolded chart and never alter the live objective.
  function cartouche(ctx,v){
    ctx.save();
    ctx.lineWidth=.78;ctx.strokeStyle="#c39b6361";
    for(let x=31;x<=361;x+=15){
      ctx.beginPath();ctx.moveTo(x,16);ctx.lineTo(x,22);ctx.moveTo(x,412);ctx.lineTo(x,406);ctx.stroke();
    }
    for(let y=18;y<=410;y+=13){
      ctx.beginPath();ctx.moveTo(25,y);ctx.lineTo(31,y);ctx.moveTo(367,y);ctx.lineTo(361,y);ctx.stroke();
    }
    for(const y of [44,112,193,269,344,386]){
      for(const k of [0,1]){
        const x=k?340:52;
        ctx.beginPath();
        ctx.strokeStyle="#82979e55";
        ctx.moveTo(x-18,y);
        ctx.quadraticCurveTo(x-14,y+4,x-8,y);
        ctx.quadraticCurveTo(x-3,y+4,x+2,y);
        ctx.quadraticCurveTo(x+7,y+4,x+13,y);
        ctx.quadraticCurveTo(x+17,y+4,x+21,y);
        ctx.stroke();
      }
    }
    for(const x of [149,243]){
      ctx.beginPath();ctx.strokeStyle="#b299675e";ctx.moveTo(x,17);ctx.lineTo(x,410);ctx.stroke();
    }
    // A wind rose, the two sighting lines and the middle bell.
    ctx.translate(196,78);
    for(const radius of [23,28,30]){
      ctx.beginPath();ctx.arc(0,0,radius,0,2*PI);ctx.stroke();
    }
    for(let i=0;i<32;i++){
      ctx.rotate(PI/16);
      ctx.beginPath();ctx.moveTo(0,29);ctx.lineTo(0,i%4?26:23);ctx.stroke();
    }
    for(let i=0;i<8;i++){
      const extent=i%2?14:23;
      ctx.beginPath();ctx.moveTo(0,-extent);ctx.lineTo(-4,-3);
      ctx.lineTo(0,0);ctx.lineTo(3,-4);ctx.closePath();
      ctx.fillStyle=i===0?"#ffeab6":"#c694528c";ctx.fill();ctx.stroke();
      ctx.rotate(PI/4);
    }
    ctx.translate(0,153);
    ctx.lineWidth=1.2;
    ctx.strokeStyle=v.phase==="gather"?"#f3be64":"#deb4779c";
    ctx.beginPath();ctx.arc(0,0,15.1,0,2*PI);ctx.stroke();
    ctx.beginPath();ctx.moveTo(0,-9);ctx.bezierCurveTo(-7,-9,-3,2,-8,5);
    ctx.lineTo(8,5);ctx.bezierCurveTo(3,2,7,-9,0,-9);ctx.stroke();
    ctx.beginPath();ctx.arc(0,6,3,0,PI);ctx.stroke();
    ctx.restore();
  }
  const width=584,gutter=(width-392)*.5;

  // Map space is 392 by 428. Inset the paused chart by about two metres
  // to allow the player arrow to remain visible at the water's edge.
  function draw(canvas,g,large,cursor=null){
    const ctx=canvas.getContext("2d"),v=g.vigil;
    const map=v.map;
    const x=p=>196+p.x*10,y=p=>214+p.z*10;
    const aims=W.aims(v);
    const marker=(p,r,ink,edge="")=>{
      ctx.beginPath();ctx.arc(x(p),y(p),r,0,2*PI);
      ctx.fillStyle=ink;ctx.fill();
      if(edge){ctx.strokeStyle=edge;ctx.lineWidth=large?1.34:2.39;ctx.stroke();}
    };
    const line=(p,q,ink,width)=>{
      ctx.beginPath();ctx.lineWidth=width;ctx.strokeStyle=ink;
      ctx.moveTo(x(p),y(p));ctx.lineTo(x(q),y(q));ctx.stroke();
    };
    ctx.save();
    const w=canvas.width;
    if(large){
      ctx.setTransform(w/width,0,0,canvas.height/428,gutter*w/width,0);
    }else{
      // The compass is round. Pan if the hero leaves its readable inner disk.
      const scale=w/392;
      const r=hypot(g.h.x,g.h.z),follow=max(0,1-8/max(8,r));
      ctx.setTransform(scale,0,0,scale,w/2-scale*(196+g.h.x*10*follow),
        w/2-scale*(214+g.h.z*10*follow));
    }
    const grad=ctx.createLinearGradient(0,0,347,428);
    grad.addColorStop(0,"#162e3d");grad.addColorStop(1,"#0f1c2a");
    ctx.fillStyle=grad;ctx.fillRect(-312,-288,1024,1024);
    ctx.strokeStyle="#49879755";ctx.lineWidth=.86;
    for(let i=0;i<20;i++){
      ctx.beginPath();ctx.moveTo(-96,29*i+113);ctx.lineTo(488,29*i-114);ctx.stroke();
    }
    ctx.fillStyle="#1a252b";ctx.fillRect(25,16,342,396);
    ctx.strokeStyle="#96845b";ctx.strokeRect(25,16,342,396);
    ctx.strokeRect(21,12,350,404);
    ctx.fillStyle="#48392e";ctx.fillRect(149,17,94,394);
    for(let i=0;i<3;i++){
      const z=y(v.lamps[i*2]),main=v.chapter===i;
      ctx.fillStyle=main?"#73502f":"#343839";
      ctx.fillRect(26,z-13,340,26);
      ctx.strokeStyle="#ae9659";ctx.strokeRect(149,z-13,94,26);
    }
    if(large)cartouche(ctx,v);
    for(const wall of map.walls){
      const ox=196+10*wall.minX,oy=214+10*wall.minZ,r=20*wall.r;
      ctx.fillStyle="#071320";
      ctx.fillRect(ox+2,oy+3,r,r);
      ctx.fillStyle="#343c42";ctx.fillRect(ox,oy,r,r);
      ctx.strokeStyle="#777464";ctx.lineWidth=1;ctx.strokeRect(ox,oy,r,r);
      if(large){
        ctx.beginPath();ctx.moveTo(ox,oy);ctx.lineTo(ox+r*.5,oy+r*.3);
        ctx.lineTo(ox+r,oy);ctx.moveTo(ox+r*.5,oy+r*.3);ctx.lineTo(ox+r*.5,oy+r*.7);
        ctx.lineTo(ox,oy+r);ctx.moveTo(ox+r*.5,oy+r*.7);ctx.lineTo(ox+r,oy+r);ctx.stroke();
      }
    }
    if(g.target&&!cursor){
      ctx.setLineDash([4,4]);
      let last=g.h;
      for(const p of [g.target,...v.path]){
        line(last,p,"#fbf2d5",1.7);last=p;
      }
      ctx.setLineDash([]);
    }
    if(v.tie)line(v.tie.lamp,g.h,tint(v.tie.lamp),large?3:5);
    for(const p of v.lamps){
      if(!p.choice)continue;
      const active=v.tie?.lamp===p,goal=aims.includes(p);
      if(goal){
        marker(p,large?10:14,"#927f2f79","#f7d580");
        if(large)line(p,{x:Math.sign(p.x)*19.99,z:p.z},"#e7c68a",1.6);
      }
      marker(p,large?6:9,goal||active?tint(p):"#5d6b6e",v.kept.includes(p.i)?"#7bffd4":"#080d11");
    }
    if(v.phase==="gather")marker(W.bell,large?10:13,"#fbb558","#fff0b3");
    if(v.embers.flare){
      const f=v.embers.flare;
      line(f,f.land,"#f89c49",3);marker(f.land,f.r*10,"#f55a1828","#ff894c");
    }
    for(const p of g.enemies)if(p.hp>0)marker(p,p.kind===2?12:7,p.veiled?"#8c73d4":"#ef5c52","#ffb69c");
    if(large){
      ctx.fillStyle="#dfc99b";ctx.font="bold 13px serif";ctx.textAlign="center";
      ctx.fillText("北",196,42);ctx.fillText("南",196,394);
      ctx.strokeStyle="#ceb474";
      ctx.beginPath();ctx.moveTo(188,55);ctx.lineTo(196,48);ctx.lineTo(204,55);ctx.stroke();
    }
    if(cursor){
      let last=g.h;
      for(const p of cursor.path){
        line(last,p,"#0e151f",4.82);
        ctx.setLineDash([5,3]);line(last,p,"#8bfff2",2.81);ctx.setLineDash([]);
        marker(p,3.76,"#caffef","#052336");
        last=p;
      }
      if(cursor.path.length)marker(last,10,"#b4fbef36","#9cffff");
    }
    ctx.translate(x(g.h),y(g.h));ctx.rotate(-g.h.angle);
    ctx.beginPath();ctx.moveTo(0,16);ctx.lineTo(-12,-11);ctx.lineTo(0,-7);ctx.lineTo(12,-11);ctx.closePath();
    ctx.lineWidth=3;ctx.strokeStyle="#0b1822";ctx.fillStyle="#d1ffff";ctx.fill();ctx.stroke();
    ctx.restore();
  }
  function chart(g){
    const v=g.vigil,aims=W.aims(v);
    const lamp=v.lamps.map(p=>{
      if(!p.choice)return "";
      const busy=p.cooldown>0,aim=aims.includes(p),on=v.tie?.lamp===p;
      const c=aim||on?tint(p):"#b1adb4";
      const role=p.role+"灯";
      const note=on?"牵绳中":busy?ceil(p.cooldown)+" 秒":aim?"可前往":v.kept.includes(p.i)?"已守住":"待命";
      const who=FrostNeighbors.residents[p.i].name;
      const desc=who+"　"+H.effects[p.i]+"　"+H.service(p);
      return `<button data-act="eveGo:${p.i}" title="${desc}" aria-label="${aim?"前往":""}${desc}"${aim?"":" disabled"} class="eve-pin${p.i%2?" east":""}${on?" now":""}" style="--pigment:${c};top:${(214+p.z*10)/4.28}%">${role}<small>${note}</small></button>`;
    }).join("");
    return `<div class="eve-sheet"><div class="eve-plan"><canvas id="eveMap" role="application" tabindex="0" aria-label="街灯与楼房，浅蓝箭头为你的位置。方向键选位置，回车前往" width="1168" height="856"></canvas>${lamp}</div><p id="evePlanHint" aria-live="polite">点击地图前往　·　方向键选点，回车确认</p></div>`;
  }
  function preview(g,point){
    const v=g.vigil;
    const lamp=W.aims(v).find(p=>dist(p,point)<1.34);
    const location=lamp||point;
    const path=FrostAlleys.route(v.map,g.h,location);
    let length=0,near=g.h;
    for(const p of path){length+=dist(p,near);near=p;}
    const snapped=path.length&&dist(near,location)>.18;
    const u=v.tie;
    const cut=u&&path.some(p=>dist(p,u.lamp)>u.lamp.maxLength||!FrostAlleys.clear(v.map,u.lamp,p,.039));
    const help=lamp?lamp===W.bell?"前往钟印并鸣钟":lamp.role+"灯 · "+H.service(lamp):
      snapped?"靠近屋边":cut?"注意，光绳可能脱开":"行至此处";
    const prompt=path.length?help+"　·　"+length.toFixed(1)+" 米":"没有可通行的小巷";
    return {point:location,raw:point,path,prompt,cut};
  }
  function bind(g,go){
    const canvas=document.getElementById("eveMap");
    const caption=document.getElementById("evePlanHint");
    const v=g.vigil;
    const original=caption.textContent;
    let selection=null;
    const locate=e=>{
      const b=canvas.getBoundingClientRect();
      const x=((e.clientX-b.left)/b.width-.5)*width/10;
      const z=((e.clientY-b.top)/b.height-.5)*42.8;
      return Math.abs(x)>17.12||Math.abs(z)>19.82?null:{x,z};
    };
    function guide(target){
      selection=target?preview(g,target):null;
      caption.textContent=selection?.prompt??original;
      caption.classList.toggle("risk",!!selection?.cut);
      draw(canvas,g,true,selection);
    }
    function select(destination){
      if(!go||!destination?.path.length||g.result||g.vigil!==v)return;
      go(destination.point);
    }
    canvas.onpointermove=e=>guide(locate(e));
    canvas.onpointerleave=canvas.onblur=()=>guide(null);
    canvas.onclick=e=>{
      const p=locate(e);
      if(p)select(preview(g,p));
    };
    canvas.onkeydown=e=>{
      if(e.code==="Enter"){
        e.preventDefault();e.stopPropagation();select(selection);return;
      }
      const delta=({ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]})[e.code];
      if(!delta)return;
      e.stopPropagation();e.preventDefault();
      const current=selection?.raw||g.h;
      const stride=e.shiftKey?2.7:.74;
      guide({x:min(17,max(-17,current.x+delta[0]*stride)),z:min(19.6,max(-19.6,current.z+delta[1]*stride))});
    };
    for(const button of canvas.parentElement.querySelectorAll(".eve-pin:not(:disabled)")){
      const point=v.lamps[+button.dataset.act.split(":")[1]];
      button.onpointerenter=button.onfocus=()=>guide(point);
      button.onpointerleave=button.onblur=()=>guide(null);
    }
    draw(canvas,g,true);
  }
  function panel(g,{title,btn,hot,go}){
    const v=g.vigil,i=v.chapter,n=D.nights[i],u=v.tie;
    const tip=u?u.lamp.role+"灯　·　"+H.service(u.lamp)+"　·　"+u.left.toFixed(1)+" 秒":
      v.kept.length+" / 2 已守住　·　灯绳扫中 "+v.swept+" 次";
    const text=(i===2&&v.phase==="boss"
      ?"绞丝双剪迎刃架挡，落灯引到压轮上，月轮放线时绕至亮侧攻击。":n.clue);
    const arrow=v.phase==="gather"?btn("eveGo:6","前往鸣钟","primary"):"";
    title(W.titles[i]+"　·　"+n.name,`<div class="eve-atlas">
      ${chart(g)}
      <div class="eve-how">
        <small>${D.difficulties[v.rank-1]}　/　${tip}</small>
        <h2>${hotkey(g,hot)}</h2>
        <p>点击图上亮起的灯，或靠近街灯按 <kbd>${hot(9)}</kbd> 牵绳。让绳子扫过敌人。距离过远或绕到墙后，绳子会脱开。</p>
        <p>${text}${v.rank===1?"":"逆火来时用灯绳拦截，或迎面按 "+hot(6)+" 架挡。"}</p>
        <div class="eve-allies"><strong>${g.s.paused?"小队已暂停":"横版小队　·　援助 "+v.stores+" / 3"}</strong><small>${crew(v)}</small>
        <p>小队每胜一场可支援一次。新牵起的绳子扫中敌人时，队员会轮流出手。</p></div>
        <div class="eve-footer">${btn("eveLeave","暂别长街")}<span>${arrow}${btn("close","继续守夜")}</span></div>
      </div></div>`,true);
    bind(g,go);
  }
  const mini=(canvas,g)=>draw(canvas,g,false);
  return {draw,mini,panel,hud,hit,labels,reserved,preview};
})();
