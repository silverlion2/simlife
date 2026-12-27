"use strict";
// No rewards or task counters are duplicated in dialogue. The council can
// deliver the same job. A response to an old choice must never pay twice.
const FrostParley=(()=>{
  const N=typeof module!=="undefined"?require("./neighbors"):FrostNeighbors;
  const C=typeof module!=="undefined"?require("./civic"):FrostCivic;
  const stories=(typeof module!=="undefined"?require("./fireside"):FrostFireside).stories;
  const ranks=["初识","相知","信赖","至交"];
  const labels=["讨教一招","怎么开炉？","询问药方","准备上阵","请教手艺","问问航路"];
  const names=["守灯人","灯下题字","市集","交付","委托","回忆","值守"];
  const count=s=>s.neighbors.lamps.filter(Boolean).length;
  function allowed(g,i){
    return g.town&&!g.result&&Number.isInteger(i)&&!!N.residents[i]&&N.known(g.s,i);
  }
  function begin(g,i){
    if(!allowed(g,i))return null;
    return {i,topic:"meet",part:0,serial:0};
  }
  function intended(s,i){
    const n=s.neighbors;
    return [i,+s.civic.open,n.rank[i],+n.active[i],n.post,n.lamps[i],+N.ready(s,i)].join("/");
  }
  function badge(s,i){
    const n=s.neighbors;
    if(!s.civic.open)return i===1?"新到港":"开市";
    if(N.ready(s,i))return "可交付";
    if(n.rank[i]&&!n.lamps[i])return "可题灯";
    if(n.active[i])return N.amount(s,i)+" / "+N.mission(s,i)[4];
    if(n.rank[i]<3)return "有委托";
    return n.post===i?"值守":"至交";
  }
  function taskLink(j){
    const kind=j[3];
    if(kind==="goods"||kind==="order")return ["码头账簿","civic",2];
    if(kind==="loot"||kind.startsWith("route"))return ["远征营","party"];
    if(kind==="happy"||kind==="bake")return ["城政厅","civic",kind==="happy"?0:1];
    if(kind==="rescue"||kind==="clock")return ["航海图","atlas",kind==="clock"?5:1];
    return ["秘境之门","gates"];
  }
  function card(g,u){
    if(!u||!allowed(g,u.i))return null;
    const i=u.i,r=N.residents[i],s=g.s,b=s.neighbors,rank=b.rank[i],who=stories[i],job=N.mission(s,i);
    const active=b.active[i],on=b.post===i,lit=b.lamps[i];
    const available=N.ready(s,i),open=s.civic.open;
    const pick=(key,label,target="",origin=-1)=>({key,label,target,origin});
    const exit=pick("leave","稍后再聊"),back=pick("meet","换个话题");
    const more=pick("kindle",lit?"重题"+who.lamp:"给"+who.lamp+"题字");
    const ask=job?pick("offer",available?"交付 · "+job[0]:active?"进展 · "+job[0]:"委托 · "+job[0]):pick("end","近来可好？");
    const rumor=pick("tale",who.question);
    const post=pick("duty",on?"正在值守":"商议值守");
    const hash=[intended(s,i),u.serial,u.topic].join("/");
    function reply(text,choices,foot="",chapter=0,pose="tell"){
      return {
        i,name:r.name,profession:r.job,rank,standing:on,level:ranks[rank],chapter:names[chapter],
        text,choices:choices.filter(Boolean).map(q=>({...q,hash})),foot,pose,hash
      };
    }
    const payment=k=>"金币 "+N.gold[k]+(N.seals[k]?"　港印 "+N.seals[k]:"");
    const summary=job?job[2]+"　"+(active?N.amount(s,i):N.supply(s,job)?N.amount(s,i,job):0)+" / "+job[4]:"三段委托均已完成";
    const shipping=job&&N.supply(s,job);
    const report=job?pick("go",...taskLink(job)):null;
    switch(u.topic){
      case "tale":
        return reply(s.saga.ending?who.last:who.answer,[open?ask:pick("charter","怎样开市？"),rank?more:null,back],s.saga.ending?"船队已经归航":"浓雾里的七艘船",5,"remember");
      case "charter":
        if(!open)return reply((i===1?"炉火得有人照料。签下开市令，头一船麦子和家用物资就能进仓。":"等你签了开市令，街坊就肯接活了。")+"远征小队每胜五场，城里就过一天。",
          [pick("found","签署开市令"),pick("hall","先看城政厅","civic",0),back],
          "开市启用每日生产、居民需求与税收。赠货仅一次，不计入产量。",2);
        return reply("开市的钟声响了。来，看看街坊们还缺些什么。",[ask,back],"已开市　·　首船货物已入仓",2,"cheer");
      case "offer":
        if(open&&job){
          const topic=active?available?"交给我吧。"+(shipping?"清点好了，咱们一手交货，一手交钱。":"你替我办的事，我记在心里。"):who.clue[rank]:job[1];
          const primary=active?available?pick("deliver",shipping?"交付物资":"领取酬谢"):report:pick("accept","接下委托");
          return reply(topic,[primary,active&&!available?pick("again","再听一遍"):pick("tip",labels[i]),back],
            summary+"　·　"+payment(rank),active&&available?3:4,active&&available?"cheer":"ask");
        }
        break;
      case "again":case "tip":
        if(open&&job)return reply(u.topic==="tip"?who.clue[rank]:job[1],[!active?pick("accept","接下委托"):pick("offer","查看进展"),report,back],summary,4);
        break;
      case "accepted":
        if(job&&active)return reply(who.clue[rank],[report,back,exit],summary,4,"cheer");
        break;
      case "paid":
        return reply(who.reply[u.part],[!lit?more:ask,post,back],"收到"+payment(u.part)+"　·　"+r.name+"与你"+ranks[rank],3,"cheer");
      case "duty":
        if(rank){
          const swap=b.post>=0&&!on?N.residents[b.post].name+"将交班　·　":"";
          return reply(who.favor,[pick("watch",on?"请你交班":b.post<0?"委任"+r.name:"与"+N.residents[b.post].name+"换班"),back],
            (on?"正在值守　·　":swap)+r.post+"　"+N.effect(i,rank),6,"ask");
        }
        break;
      case "posted":
        return reply(on?"交给我吧。你出发之前，来这儿看看就知道我在哪一班。":"趁还有点天光，我去走走。要人了就来找我。",
          [ask,more,back],on?r.post+"　·　"+N.effect(i,rank):"暂无街坊值守",6,"cheer");
      case "kindle":
        if(rank)return reply(who.hand,[
          pick("keep1",who.tones[0]),pick("keep2",who.tones[1]),back
        ],who.lamp+(lit?"　·　现题「"+who.tones[lit-1]+"」":"　·　点亮长街，日后可以重题"),1,"ask");
        break;
      case "lit":
        if(lit)return reply(who.engraving[lit-1],[pick("inspect","去看这盏灯"),ask,back],who.lamp+"　·　"+who.tones[lit-1]+"　　已点亮 "+count(s)+" / 6",1,"cheer");
        break;
      case "end":
        if(rank===3)return reply(s.saga.ending?who.last:r.end,[more,post,back],who.epilogue,5,"remember");
        break;
    }
    const greet=available?"我听说了。来，咱们把这件事办完。":rank===3?who.epilogue:who.hello;
    return reply(greet,[open?ask:pick("charter","问问开市"),rank?more:rumor,rank?post:open?pick("hall","一起看账簿","civic",4):pick("guide","接下来去哪？","fieldbook",0),rank?rumor:null],
      rank?(on?"正在值守　·　"+N.effect(i,rank):lit?who.lamp+"　·　"+who.tones[lit-1]:"灯架上还空着一格"):"",0,"greet");
  }
  function answer(g,u,response){
    if(!response||!u)return null;
    const m=card(g,u);
    if(!m||m.hash!==response.hash)return null;
    const a=m.choices.find(q=>q.key===response.key);
    if(!a)return null;
    const i=u.i,b=g.s.neighbors,h=g.h;
    let paid=false,topic=a.key,changed=false;
    switch(a.key){
      case "found":
        if(!C.found(g))return null;
        changed=paid=true;topic="charter";break;
      case "accept":
        if(!N.accept(g,i,m.rank))return null;
        changed=true;topic="accepted";break;
      case "deliver":
        if(!N.claim(g,i,m.rank))return null;
        changed=paid=true;topic="paid";u.part=m.rank;break;
      case "watch":
        if(!N.appoint(g,b.post===i?-1:i))return null;
        changed=paid=true;topic="posted";break;
      case "keep1":case "keep2":{
        if(!m.rank||!g.s.civic.open)return null;
        const which=Number(a.key.slice(-1));
        changed=paid=b.lamps[i]!==which;
        b.lamps[i]=which;
        topic="lit";break;
      }
    }
    if(g.h!==h){
      // Appointment rebuilds health, gear and auras. Keep both people in
      // place and preserve the knight's bearing when control returns.
      g.h.x=h.x;g.h.z=h.z;g.h.angle=h.angle;
    }
    u.serial++;
    if(!a.target&&a.key!=="leave"&&a.key!=="inspect")u.topic=topic;
    return {...a,changed,paid};
  }
  return {begin,card,answer,badge,allowed,stories,ranks,count};
})();
if(typeof module!=="undefined")module.exports=FrostParley;
