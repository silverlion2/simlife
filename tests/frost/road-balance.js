"use strict";
const assert=require("node:assert/strict");
const P=require("./homecoming"),T=require("./postman"),F=require("../../js/frost/model");
const C=require("../../js/frost/caravan"),R=require("../../js/frost/postroad");
const trials=Number(process.argv[2]||8);
const record=new Map();
const noisy=process.argv.includes("--reaction");
function evaluate(g,id,rank,choices,options,kind){
  assert(C.enter(g,id,rank));
  const c=g.caravan;
  const row={trials:1,atk:g.attributes.attack,hp:g.attributes.hp,fall:0,pierce:0,deflect:0,cover:0,chop:0,hurt:0,service:0,crush:0,shot:0};
  g.emit=(name,p)=>{
    if(name==="coach"){
      if(Object.hasOwn(row,p.type))row[p.type]++;
      if(p.type==="hurt")row.crush+=p.damage;
    }
    if(name==="roadborn"&&p.kind==="tell")row.shot++;
  };
  const results=T.play(g,choices,options);
  g.emit=()=>{};
  const end=results.at(-1),boss=results.find(q=>q.phase==="battle/5");
  row.seconds=end.t;
  row.boss=boss?end.t-boss.t:0;
  row.reach=Number(!!boss);
  row.taken=g.tally.taken;
  row.win=Number(g.result==="victory");
  row.fall=Number(c.cart.hp===0);
  row.gear=g.summary.gear;
  row.goods=choices[0]?c.j.goods:c.j.help*2;
  row.casts=g.salutes;
  row.pots=end.pots;
  const key=kind+"-"+id+"-"+rank;
  const out=record.get(key)||{};
  for(const [k,n] of Object.entries(row))out[k]=(out[k]||0)+n;
  record.set(key,out);
  return row.win;
}
const skilled={early:true,guard:true,repair:true},plain={};
const firstRoute=(g,i)=>[i&1,(i>>1)&1];
function play(i){
  const g=T.first(i);
  for(let z=0;z<3;z++){
    if(z){
      if(z===1){
        assert(g.build(7,{type:3,style:1,skin:1,turn:2}));
        P.improve(g);
        assert(g.recruit());
        P.improve(g);
        assert(g.upgrade(g.s.buildings[0]));
        g.setRoute(1);
      }
      g.equipSigil(z-1);
      assert(g.enter(z));
      assert.equal(P.duel(g,true),"victory");
      g.home();P.improve(g);
    }
    const fresh=structuredClone(g.s);
    const choices=firstRoute(g,i+z);
    const load=()=>P.run(1301*i+z,structuredClone(fresh));
    evaluate(load(),z,1,choices,noisy?{...skilled,reaction:43857*i+z}:plain,noisy?"reaction":"hold");
    if(!evaluate(g,z,1,choices,skilled,"careful"))break;
    g.home();P.improve(g);
    for(const id of [0,1,2])R.improve(g,id);
  }
  if(!g.s.road.wins[2]||process.argv.includes("--first"))return;
  for(let rank=2;rank<=3;rank++){
    for(let z=0;z<3;z++){
      if(!R.available(g.s,z,rank))continue;
      R.fit(g,(i+z+rank)%3);
      const choices=firstRoute(g,i+z+rank);
      evaluate(P.run(1371*i+z,structuredClone(g.s)),z,rank,choices,noisy?{...skilled,reaction:1027*i+z+rank*8}:plain,noisy?"reaction":"hold");
      evaluate(g,z,rank,choices,skilled,"careful");
      g.home();P.improve(g);
      if(g.s.road.journey)R.abandon(g);
      for(const id of [0,1,2])R.improve(g,id);
    }
  }
}
for(let i=1;i<=trials;i++){
  try{play(i);}catch(e){console.error("seed",i,e);process.exitCode=1;}
}
for(const [k,row] of record.entries()){
  const rounded={};
  for(const [key,val] of Object.entries(row)){
    if(["win","fall","reach","trials"].includes(key))rounded[key]=val;
    else rounded[key]=+(val/row.trials).toFixed(1);
  }
  console.log(k,JSON.stringify(rounded));
}
