"use strict";
// Read the same sweep that will resolve the hit. No timers of our own and
// no button presses. A sidestep can change the prediction every frame.
const FrostCounterplay=(()=>{
  const F=typeof module!=="undefined"?require("./fencing"):FrostFencing;
  const Threat=typeof module!=="undefined"?require("./threat"):FrostThreat;
  const R=typeof module!=="undefined"?require("./roadborn"):FrostRoadborn;
  const G=typeof module!=="undefined"?require("./regalia"):FrostRegalia;
  const M=typeof module!=="undefined"?require("./marionette"):FrostMarionette;
  const Officers=typeof module!=="undefined"?require("./boarding"):FrostBoarding;
  const Abbey = typeof module !== "undefined" ? require("./abbey") : FrostAbbey;
  const Prism=typeof module!=="undefined"?require("./prism"):FrostPrism;
  const {max,min}=Math;
  const clamp=x=>min(1,max(0,x));
  const time=t=>max(.01,t).toFixed(2)+" 秒";
  function bar(text,tone,t,span,edge=0){
    return {text,tone,left:max(0,t),fill:1-clamp(t/max(.01,span)),guard:clamp(edge/max(.01,span))};
  }
  function blade(g,e,t,span,facing,hot,round=false){
    const a=g.art;
    if(a.guard||a.brace?.raised){
      return bar(facing?"架挡中":"侧后受袭",facing?"held":"danger",t,span);
    }
    if(!F.canRaise(g)||a.press?.stroke>=0)
      return bar((round?"铁弹将至　":"刃口将至　")+time(t),"danger",t,span);
    if(!facing)return bar((round?"转身迎弹　":"转身迎刃　")+time(t),"danger",t,span);
    // Leave one simulation slice for input. The actual perfect parry is
    // still 180 ms and is decided at the physical instant of contact.
    const window=F.perfect-.025;
    if(t<=window)return bar(hot(6)+"　架反","counter",t,span,window);
    if(t<=.64&&F.intercept(g)===e)
      return bar(hot(0)+"　截击","bind",t,span,window);
    return bar((round?"铁弹　":"刃口　")+time(t),"danger",t,span,window);
  }
  function read(g,e,aim,hot){
    if(!e||e.hp<=0||g.town||g.result||g.practice||g.intro>.02)return null;
    if(e.plunder!=null&&g.raid){
      if(e.kind===2&&e.opening>0)return bar("后轴暴露","counter",e.opening,max(e.opening,e.plunderState.duration));
      const raid=typeof module!=="undefined"?require("./raid-combat"):FrostRaidCombat;
      const hit=raid.cue(g,e);
      if(!hit)return null;
      if(hit.clear)return bar("已避开"+hit.name,"clear",hit.eta,hit.span);
      const guard=F.faces(g,hit.source,aim());
      const info=blade(g,e,hit.eta,hit.span,guard,hot);
      if(info.tone==="danger")info.text=(guard?"":"转身 · ")+hit.name+" "+time(hit.eta);
      return info;
    }
    if (e.chainbearer) {
      if (e.opening > 0) return bar(e.turned ? "回击 · 破绽" : "破绽", "counter", e.opening, e.turned ? 2 : 0.765);
      const cue = Abbey.cue(g);
      if (!cue) return null;
      const { eta, span, a, clear, source } = cue;
      if (clear) {
        const text = a.stop ? a.stop.post.name + "盘拦锤" : a.kind === 1 ? "扫幅外" : "锤路外";
        return bar(text, "clear", eta, span);
      }
      const guard = F.faces(g, source, aim());
      const b = blade(g, e, eta, span, guard, hot);
      if (b.tone === "danger") b.text = (guard ? (cue.leg.id === 3 ? "回锤　" : "链锤　") : "转身迎锤　") + time(eta);
      return b;
    }
    if(e.lookingGlass){
      const cue=Prism.cue(g);
      if(!cue)return null;
      const {eta,span,source,clear,a}=cue;
      if(clear)return bar("刃线外","clear",Prism.remaining(a),span);
      return blade(g,e,eta,span,F.faces(g,source,aim()),hot,a.shape.form==="line");
    }
    if(e.boarder!=null){
      const note=Officers.cue(g,e);
      if(note){
        const {eta,span,source,kind}=note;
        if(kind==="gun")return bar("炮响　"+time(eta),"danger",eta,span);
        if(kind==="clear")return bar("已离开刃线","clear",eta,span);
        return blade(g,e,eta,span,note.held??F.faces(g,source,aim()),hot,kind==="round");
      }
    }
    const s=M.read(e);
    if(M.running(s)){
      const a=s.action;
      if(a.id===0&&!a.frayed){
        const cross=M.parry(g,a);
        if(cross)return blade(g,e,cross.until,a.tell+a.span*cross.edge.last,cross.intercepted ?? F.faces(g,e,aim()),hot);
      }
      if(a.id===1){
        const mark=a.falls.find(b=>!b.spent);
        return mark?bar("落灯　"+time(mark.land-a.elapsed),"danger",mark.land-a.elapsed,mark.land):null;
      }
      if(a.id===2&&a.elapsed<a.tell)return bar("蓄势","danger",a.tell-a.elapsed,a.tell);
      return null;
    }
    if(e.stun>0||e.shield)return null;
    if(e.opening>0&&e.kind===2){
      const full=e.turned?1:Threat.lords[e.tutor??g.zone]?.opening||1.4;
      return bar(e.turned?"追斩":"破绽","counter",e.opening,max(e.opening,full));
    }
    const burst=G.scatter(g,e);
    if(burst){
      // At radius r the midpoint of a gap is r sin(π / 10) from
      // either ray. Do not advise stepping through a body-sized gap.
      const far=Math.hypot(e.x-g.h.x,e.z-g.h.z)*Math.sin(Math.PI/10)>.77;
      const tip=far?"找空隙":g.h.cd[4]<=burst.left?"迎弹闪":
        g.art.guard||F.canRaise(g)?"迎面挡":"拉开";
      return bar("散射 · "+tip,"danger",burst.left,burst.span);
    }
    const w=e.wind;
    if(w?.move&&!w.ranged&&w.t>0){
      const meeting=Threat.forecast(g,e,w);
      if(!meeting)return bar("已离开刃线","clear",w.t,w.max);
      if(g.art.cut?.crossing&&!g.art.cut.crossing.missed&&!g.art.cut.crossing.met)
        return bar("兵刃相交","bind",meeting.eta,w.max);
      return blade(g,e,meeting.eta,w.max,F.faces(g,e,aim()),hot);
    }
    if(w?.ranged&&w.t>0)return bar("发射　"+time(w.t),"danger",w.t,w.max);
    const road=R.read(e),gem=G.read(e);
    const tell=R.active(road)?road.phase==="tell"&&[road.action.tell,road.age]:
      G.active(gem)?gem.phase==="tell"&&[gem.move.tell,gem.age]:null;
    if(tell)return bar("蓄势　"+time(tell[0]-tell[1]),"danger",tell[0]-tell[1],tell[0]);
    const plan=e.intent;
    if(plan&&plan.max>0&&plan.t>0){
      const engaged=plan.shape==="hands"||plan.shape==="ring";
      return bar((engaged?"余时":"发动")+"　"+time(plan.t),"danger",plan.t,plan.max);
    }
    return null;
  }
  function update(g,t,boss,node,aim,hot){
    // Follow the marked target. Show the boss when the player has not
    // selected a target, to keep its reveal aligned with the nameplate.
    const enemy=t||boss;
    const cue=read(g,enemy,aim,hot);
    if(!cue){if(!node.hidden)node.hidden=true;return;}
    const text=node.querySelector("span");
    if(node.dataset.tone!==cue.tone)node.dataset.tone=cue.tone;
    const style=node.style;
    style.setProperty("--tick",((cue.tone==="counter"&&enemy.opening>0?1-cue.fill:cue.fill)*100).toFixed(2)+"%");
    style.setProperty("--guard",(cue.guard*100).toFixed(2)+"%");
    if(text.textContent!==cue.text)text.textContent=cue.text;
    if(node.hidden)node.hidden=false;
  }
  return {read,update};
})();
if(typeof module!=="undefined")module.exports=FrostCounterplay;
