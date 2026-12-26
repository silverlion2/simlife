"use strict";
// North is the bow. Use the pathfinder's own footprint and artillery
// solver for both charts. A new helm order ends the tactical pause.
const FrostGangway=(()=>{
  const D=FrostBoardPath,B=FrostBoarding,T=FrostBoardSteel,S=FrostSeaway,L=FrostLatitude;
  const {PI,sin,cos,max,min}=Math;
  const wood="#c28e53",mint="#7ffddd",ink="#0c151c",ivory="#fff2b2",sky="#9ed8ee",red="#ff8e64";
  const stat=(p,total=p.max)=>min(100,Math.ceil(100*max(p.hp,0)/total))+"%";
  function draw(canvas,g,big=false,cursor=null){
    const b=g.boarding,c=canvas.getContext("2d");
    const x=canvas.width*.5,y=canvas.height*.5,k=canvas.height/(big?25:27.8);
    c.save();
    c.clearRect(0,0,x*2,y*2);
    c.translate(x,y);c.scale(k,k);
    c.lineJoin=c.lineCap="round";
    const hair=big?.041:.123;
    const path=(points,fill,stroke,w=hair,loop=true)=>{
      c.beginPath();for(const [u,v] of points)c.lineTo(u,v);
      if(loop)c.closePath();
      if(fill){c.fillStyle=fill;c.fill();}
      if(stroke){c.strokeStyle=stroke;c.lineWidth=w;c.stroke();}
    };
    const line=(from,to,color,width=hair)=>path([[from.x,from.z],[to.x,to.z]],null,color,width,false);
    const dot=(p,r,color,edge=null,w=hair)=>{
      c.beginPath();c.arc(p.x,p.z,r,0,2*PI);c.fillStyle=color;c.fill();
      if(edge){c.lineWidth=w;c.strokeStyle=edge;c.stroke();}
    };
    function label(t,x,z,tint,size=.72){
      c.font="bold "+size+"px sans-serif";c.textAlign="center";c.textBaseline="middle";
      c.strokeStyle="#030c11";c.lineWidth=.213;c.strokeText(t,x,z);
      c.fillStyle=tint;c.fillText(t,x,z);
    }
    const grd=c.createRadialGradient(1,0,3,0,0,15);
    grd.addColorStop(0,"#2b636b");grd.addColorStop(1,"#08202f");
    c.fillStyle=grd;c.fillRect(-15,-15,30,30);
    if(big)for(let i=-12;i<=12;i++){
      const xx=(sin(i*23.4)+1)*.37,d=(i%2?-1:1);
      path([[d*8.3+xx,i],[d*8.6+xx,i+.22],[d*9.2+xx,i],[d*10.4+xx,i-.17]],null,"#ace6f542",.04,false);
    }
    const w=D.edge.x,h=D.edge.z;
    path([[-w,h],[-w,-h],[0,-h-1.29],[w,-h],[w,h],[5.1,h+.82],[-5.1,h+.82]],"#49382d",wood,.248);
    for(let i=0;i<20;i++){
      const xx=-w+2*w*i/20;
      c.fillStyle=i%2?"#725138":"#65422b";c.fillRect(xx,-h,2*w/20-.019,2*h);
    }
    for(const sign of [-1,1]){
      c.fillStyle="#d7ab724c";c.fillRect(w*sign-.19,-h,.38,2*h);
      c.fillRect(-w,h*sign-.17,2*w,.34);
    }
    if(big){
      c.strokeStyle="#ffffff1c";c.lineWidth=.046;
      for(let j=-2;j<=2;j++)c.strokeRect(-w*.89,4*j-1.97,w*1.78,3.89);
      label("舰 首",0,-11.805,ivory);
      label("舰 尾",0,11.721,ivory);
    }
    for(const p of D.posts){
      const color=p.i>2?"#869daf":p.i?wood:"#c3a978";
      dot(p,p.r+.198,ink,"#e0ba79",hair);
      dot(p,p.r,color);
      if(p.i===0)dot(p,.37,"#503519");
      else if(p.i<3)for(let j=0;j<3;j++){
        const a=j*PI/3;
        line(T.along(p,a,-.644),T.along(p,a,.644),ink,.116);
      }
      if(big)label(p.i>2?"炮":p.i?"绞盘":"主桅",p.x+(p.i>2?Math.sign(p.x)*1.09:0),p.z+1.41,ivory,.685);
    }
    for(const gun of b.guns){
      line(gun.post,T.along(gun.post,gun.angle,T.muzzle),ink,.524);
      line(gun.post,T.along(gun.post,gun.angle,T.muzzle),gun.heat?"#ffbf55":"#8ba4a8",.324);
    }
    const pose=B.read(b.gunner)?.a;
    if(pose?.id==="load"&&pose.post&&pose.mark&&b.gunner.hp>0){
      const shot=T.shot(pose.post,pose.angle,pose.mark);
      const hit=T.stop(shot);
      c.setLineDash([.31,.219]);
      line(shot,hit.point,pose.locked?"#ff663d":"#ffbd75",.212);c.setLineDash([]);
    }
    for(const p of b.rounds){
      const hit=T.stop(p);
      const tint=p.returning?mint:red;
      line(p,hit.point,tint,.135);dot(p,big?.284:.487,tint,ink);
    }
    function face(unit,r,color,caption){
      const {x,z,angle}=unit;
      if(!(unit.hp>0))return;
      dot(unit,r+.14,ink,color,.081);
      c.save();c.translate(x,z);c.rotate(-angle);
      path([[-r*.89,r*.17],[0,2*r],[r*.89,r*.17]],color,ink,.053);
      c.restore();
      dot(unit,r,color);
      if(big)label(caption,Math.max(-6.7,Math.min(6.7,x)),z-1.24,color,.726);
    }
    const pieces=cursor?D.route(g.h,cursor):g.target?[g.target,...b.path]:[];
    if(pieces.length){
      let p=g.h;
      for(const next of pieces){
        c.setLineDash([.23,.16]);line(p,next,mint,.156);c.setLineDash([]);p=next;
      }
      dot(p,.388,ink,mint,.113);
    }
    face(b.captain,big?.651:1.04,red,"霍岑");
    face(b.gunner,big?.476:.852,"#ffce85","瑟尔");
    face(g.h,big?.51:.936,mint,"你");
    c.restore();
    return pieces;
  }
  function panel(g,{title,btn,hot,go}){
    const b=g.boarding,h=g.h;
    const info=(n,p)=>`<div><span>${n}</span><b>${p.hp>0?stat(p,p===h?g.attributes.hp:p.max):p===b.gunner&&B.read(p).reason==="strike"?"已投降":"已击倒"}</b></div>`;
    title("沉锚号 · 甲板态势",`<div class="gang-plan"><section>
       <canvas id="gangSheet" width="834" height="1000" tabindex="0" role="application" aria-label="暂停中，方向键选择甲板位置，回车寻路"></canvas>
       <output id="gangTip" role="status">点击甲板前往　·　方向键选点，回车确认</output></section>
       <aside><h2>折锚，断索，归港。</h2>
       <div class="gang-life">${info("守灯人",h)}${info("沉锚伯 · 霍岑",b.captain)}${info("炮长 · 瑟尔",b.gunner)}</div>
       <strong>${B.hint(g)}</strong>
       <p>主桅和绞盘能卡住锚钩。等霍岑拔锚时追击，或用 ${L.key(hot(6))} 迎面架反。</p>
       <p>铁弹会伤及船员。侧闪把霍岑引到炮线上，或精准架挡，让炮弹飞回去。装填时命中瑟尔两次可以打断。</p>
       <p>击败霍岑即获胜。若瑟尔仍活着，他会升白旗。靠舷点会保留到胜利或主动放弃为止。</p>
       <footer>${btn("deckLeave","撤到霜港") }${btn("close","返回甲板　M","primary")}</footer></aside></div>`,true);
    const canvas=document.getElementById("gangSheet"),tip=document.getElementById("gangTip");
    let aim=null;
    function hover(p){
      aim=D.fit(p.x,p.z);
      const route=draw(canvas,g,true,aim);
      if(!route.length){aim=null;tip.textContent="这个位置不能到达";return;}
      let length=0,last=h;
      for(const next of route){length+=Frost.distance(last,next);last=next;}
      tip.textContent=(route.length>1?"绕行":"直行")+"　"+length.toFixed(1)+" 米　·　回车确认";
    }
    const point=e=>{
      const d=canvas.getBoundingClientRect();
      return {x:(e.clientX-d.left-d.width*.5)*25*(canvas.width/canvas.height)/d.width,z:(e.clientY-d.top-d.height*.5)*25/d.height};
    };
    canvas.onpointermove=e=>hover(point(e));
    canvas.onclick=e=>{hover(point(e));if(aim)go(aim);};
    canvas.onkeydown=e=>{
      const step=({ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]})[e.code];
      if(!step&&!(aim&&e.code==="Enter"))return;
      e.preventDefault();e.stopPropagation();
      if(step)hover({x:(aim||h).x+step[0],z:(aim||h).z+step[1]});
      else go(aim);
    };
    draw(canvas,g,true);
  }

  function result(g,{title,btn,prize}){
    const b=g.boarding,paid=b.cargo,m=g.summary;
    const r=paid||g.s.pilot.moored,u=B.read(b.gunner);
    const fate=u?.reason==="fallen"?"水手抬走了倒地的瑟尔。":"瑟尔放下通条，举起白布。";
    const story=paid?fate+S.routes[6].end:
      b.dragged>b.snags?"霍岑又收回锚钩。退到主桅或绞盘后方把钩子卡住，等他拔锚。":
        b.cannonHits?"炮手的装填有迹可循，贴近后连击两次打断他。也可以等炮弹抵近，迎面架反。":
          "留意白色冲舷线。直钩出手后还有倒卷，横移时避开返程。";
    const ship=paid?`<div class="gang-haul">${L.marks(paid.medal)}
      <b>航星　${paid.total} / 63</b>
      <span>${paid.pay.map((v,i)=>v?"<em>"+Frost.resources[i]+" +"+v+"</em>":"").join("")||"仓库已满"}</span></div>
      <small>登舰收获　魂核 +${m.core}　经验 +${m.xp}　金币 +${m.gold}</small>`:
       "<strong>船仍在等你。登舰奖励在击败霍岑后发放。</strong>";
    const action=paid?"回顾航图":"再次登舰";
    const record=`<section class="gang-record">
       <header><div><small>${S.ranks[g.rank-1]}　·　七帆之约</small>
       <h2>${paid?"第七艘船回来了":"暂退左舷"}</h2></div>${L.medallion}</header>
       <p>${story}</p>${ship}
       <div><small>航时　${L.time(r.ticks)}　漂瓶 ${r.bottles} / 2　海上反弹 ${r.deflected} 发</small>
       <small><span class="gang-history"><span>登舰　${L.time(Math.round(g.time*60))}</span><span>卡锚 ${b.snags}</span><span>缴械 ${b.disarms}</span><span>架反 ${b.parries}</span><span>误击 ${b.crossfire}</span></span></small></div>
       </section>`;
    title(paid?"归来 · 沉锚号":"靠舷点 · 沉锚号",
      `<div class="outcome"><div class="combat-spread" tabindex="0" data-scroll role="region" aria-label="七帆之约与战利品">
       ${record}<section class="eve-earned"><h3>${paid?"带回霜港 · 击败 "+m.kills+" 名敌人":"下一次登舰"}</h3>
       ${paid?prize||"<p>战利品已入袋。</p>":
       "<p>可以回城更换兵器、学习战技，再从「掌舵」接着打。已捎回的漂瓶和出海的用时不会丢失。</p>"}
       <small>按 F9 可在城中复盘本场战斗。</small></section></div>
       <div class="post-buttons">${btn("home","返回霜港")}${paid?"":btn("deckLog","查看航图")}
         ${btn(paid?"deckLog":"deckRetry",action,"primary")}</div></div>`,true,false);
  }
  function leave(g,{title,btn}){
    title("保留靠舷点？",`<p>现在回港会结束甲板战，不获得本场的装备和奖励。霍岑、瑟尔将恢复战力。海战航时、漂瓶和靠舷点会保留，可回港整备后再登舰。</p>
     <div class="pair">${btn("close","留在甲板") }${btn("home","回到霜港","primary")}</div>`);
  }
  return {panel,mini:draw,result,leave};
})();
