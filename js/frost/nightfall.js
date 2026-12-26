"use strict";
// Night watch is an opt-in retelling on the actual streets. The city never
// loses a building. Only completed watches, their best marks and the trail
// color are durable. The catch-up clock and the route keep running.
const FrostNightfall=(()=>{
  const N=typeof module!=="undefined"?require("./neighbors"):FrostNeighbors;
  const C=typeof module!=="undefined"?require("./company"):FrostCompany;
  const A=typeof module!=="undefined"?require("./alleys"):FrostAlleys;
  const zone=8;
  const place={name:"霜港守夜",boss:"牵灯傀师",note:"牵起街灯，转身让光绳扫过敌人",color:"#ffc389",lv:2};
  const nights=[
    {
      name:"炉火与铜铃",boss:"偷火的行刑官",level:2,
      text:"炉火熄了一刻，门廊的面包已经凉透了。洛岑追出两条街，只捡到一只缠着红线的鞋。",
      clue:"南街两盏灯，一盏管破架，一盏管疗伤。牵着灯绳从怪群侧面跑过去，光绳会扫倒敌人。",
      ending:"阿芙解开红线，倒出三粒烤焦的麦子。街角有人吹了一声口哨，铜铃终于响了。",
    },
    {
      name:"月下回声",boss:"镜火使",level:5,
      text:"配药的杵落一下，街底就响两下。云白藏起药箱，珀拉却找人把中街的门窗全打开了。",
      clue:"看脚下的双影。镜火使的替身会模仿施法，用灯绳扫过它就能让它现形。把火引到墙后也能脱身。",
      ending:"窗户里再也没有第二个人影。珀拉发现，房檐上的丝线都绷向海图师那盏灯。",
    },
    {
      name:"月轮的断线",boss:"牵灯傀师",level:8,
      text:"柏德摊开六段红线，萨琳沿着海图拼出一轮缺月。还少的那一笔，正从云里落下来。",
      clue:"绕到亮起的线轴一侧出手。每断一对吊灯，傀师就少一段攻势。断掉三对，让十字架坠地。",
      ending:"柏德用断线绣了一面小旗，萨琳把它钉在海图的正中央。这一晚，灯绳第一次有了自己的影子。",
    }
  ];
  const styles=[
    ["无灯迹",0],["炉火金",0xfba535],["镜月青",0x60ebcf],["断丝朱",0xff6277],["极夜白",0xc2cffc]
  ];
  const difficulties=["守夜","深夜","无月"];
  const marks=["破势","回暖","凝霜","引雷","护身","借潮"];
  const rewards=["炉火金灯迹","镜月青灯迹","断丝朱灯迹"];
  const pos=i=>({x:i%2?3.42:-3.42,z:9.2-7.5*Math.floor(i/2)});
  const anchors=i=>[i*2,i*2+1];
  const max=999999999;
  const int=(v,n=max)=>Number.isInteger(v)&&v>=0&&v<=n;
  const heading=(q,i)=>q.wins[i].filter(Boolean).length;
  function initial(){
    return {version:1,wins:[[0,0,0],[0,0,0],[0,0,0]],best:[[0,0,0],[0,0,0],[0,0,0]],
      cuts:[0,0,0],crowns:0,style:0};
  }
  function missing(s,i){
    return anchors(i).filter(n=>!s.neighbors.lamps[n]);
  }
  function unlocked(s,i){
    return int(i,2)&&s.civic.open&&s.wins[Math.min(i,2)]>0&&
      (i===0||!!s.vigil.wins[i-1][0])&&!missing(s,i).length;
  }
  function accessible(s,i,rank){
    return int(rank,3)&&rank>=1&&unlocked(s,i)&&(rank===1||!!s.vigil.wins[i][rank-2]);
  }
  function need(s,i,rank=1){
    if(!s.civic.open)return "在城政厅签署开市令";
    if(i&&!s.vigil.wins[i-1][0])return "先完成「"+nights[i-1].name+"」";
    if(!s.wins[i])return "先通关"+["暮林遗迹","燎骨熔炉","永夜王庭"][i];
    const absent=missing(s,i);
    if(absent.length)return "帮"+absent.map(n=>N.residents[n].name).join("和")+"点亮街灯";
    if(rank>1&&!s.vigil.wins[i][rank-2])return "先完成上一阶";
    return "";
  }
  const total=s=>s.vigil.wins.flat().reduce((n,v)=>n+v,0);
  const owned=(q,style)=>int(style,4)&&(!style||(style===4?q.wins.every(row=>row[2]):!!q.wins[style-1][0]));
  const triplet=(a,check)=>Array.isArray(a)&&a.length===3&&a.every(check);
  function valid(s){
    const q=s.vigil;
    if(!q||q.version!==1||Object.keys(q).length!==6||!int(q.crowns,7))return false;
    if(![q.wins,q.best].every(a=>triplet(a,row=>triplet(row,n=>int(n)))))return false;
    if(!triplet(q.cuts,v=>int(v))||!owned(q,q.style))return false;
    for(let i=0;i<3;i++){
      const earned=heading(q,i);
      if((q.cuts[i]||q.crowns&(1<<i))&&!earned)return false;
      for(let k=0;k<3;k++){
        const won=q.wins[i][k];
        if(!!won!==!!q.best[i][k]||(won&&!accessible(s,i,k+1)))return false;
      }
    }
    return true;
  }
  function select(g,id){
    const q=g.s.vigil;
    if(!g.town||g.result||!owned(q,id)||q.style===id)return false;
    q.style=id;
    return true;
  }
  // One service per corridor. A nearby tower reaches either side of the
  // road. An unsupplied lamp still works, with the normal cooldown.
  const services=[
    ["巡夜","缩短灯绳冷却"],["磨砺","增加光绳威力"],["炉边","灯下回春"],["引线","延长灯绳"],
    ["磨砺","增加光绳威力"],["巡夜","缩短灯绳冷却"],["磨砺","增加光绳威力"],["巡夜","缩短灯绳冷却"],
    ["炉边","灯下回春"],["炉边","灯下回春"],["巡夜","缩短灯绳冷却"],["炉边","灯下回春"],
    ["引线","延长灯绳"],["磨砺","增加光绳威力"],["引线","延长灯绳"]
  ];
  function lamp(s,i){
    const p=pos(i);
    let service=/** @type {{type:number,site:number,level:number}|null} */(null),closest=8.26;
    for(const b of s.buildings){
      const wall=A.block(b);
      const d=Math.hypot(p.x-wall.x,p.z-wall.z);
      if(d<closest||d===closest&&service&&b.site<service.site){service=b;closest=d;}
    }
    const source=service?.type??-1;
    const [kind,desc]=services[source]??["街灯","孤灯也能牵绳"];
    const grade=service?Math.min(4,service.level):0;
    const duration=5.9+.24*s.neighbors.rank[i];
    return {...p,i,choice:s.neighbors.lamps[i],role:marks[i],kind,desc,source,site:service?.site??-1,grade,
      duration,maxLength:10.4+(kind==="引线"?.91*grade:0),power:1+(kind==="磨砺"?.063*grade:0),
      heal:kind==="炉边"?.019*grade:0,reload:5.3-(kind==="巡夜"?.519*grade:0),
      cooldown:0,visits:0,lit:false};
  }
  function pledge(s,i){
    return {id:i,rank:s.company.rank[i],skill:C.skill(s,i),role:C.party[i].role,name:C.party[i].name};
  }
  function settle(g){
    const v=g.vigil;
    if(!v||v.granted||!v.finished||v.failed||g.result!=="victory")return false;
    const q=g.s.vigil,i=v.chapter,k=v.rank-1,first=!q.wins[i][k];
    if(!accessible(g.s,i,k+1))return false;
    const elapsed=Math.max(1,Math.round(g.time*1000));
    const record=!q.best[i][k]||q.best[i][k]>elapsed;
    const award=v.swept>=3&&v.honor;
    const seals=(first?i+1+k:0)+(award&&!(q.crowns&(1<<i))?1:0);
    const before=g.s.civic.seals;
    g.s.civic.seals=Math.min(max,before+seals);
    q.wins[i][k]=Math.min(max,q.wins[i][k]+1);
    if(record)q.best[i][k]=elapsed;
    q.cuts[i]=Math.min(max,q.cuts[i]+v.swept);
    const crown=award&&!(q.crowns&(1<<i));
    if(award)q.crowns|=1<<i;
    const mark=first?(k===0?i+1:k===2&&owned(q,4)?4:0):0;
    v.granted={first,crown,record,elapsed,mark,seals:g.s.civic.seals-before};
    return true;
  }
  return {zone,place,nights,difficulties,styles,marks,rewards,pos,anchors,initial,valid,
    unlocked,accessible,need,missing,total,owned,heading,select,lamp,pledge,settle};
})();
if(typeof module!=="undefined")module.exports=FrostNightfall;
