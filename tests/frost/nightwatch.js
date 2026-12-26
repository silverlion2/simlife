"use strict";
// Reach a watch by playing the early campaign or continuing an earned
// harbor. No direct edits to inventory, statistics or street commissions.
const assert=require("node:assert/strict");
const P=require("./homecoming"),F=require("../../js/frost/model");
const N=require("../../js/frost/neighbors"),C=require("../../js/frost/civic"),Talk=require("../../js/frost/parley");
const D=require("../../js/frost/nightfall");
function lamp(g,i){
  const u=Talk.begin(g,i);
  function ask(k){
    const card=Talk.card(g,u);
    const choice=card.choices.find(c=>c.key===k);
    assert(choice,"Missing "+k+" on "+card.text);
    assert(Talk.answer(g,u,choice));
  }
  assert(N.ready(g.s,i),"unmet request "+i+" "+g.s.neighbors.progress[i]);
  ask("offer");ask("deliver");ask("kindle");ask(i%2?"keep2":"keep1");
}
function opening(seed=5){
  const g=P.run(seed);
  assert(C.found(g));
  for(const i of [1,0])assert(N.accept(g,i,0));
  lamp(g,1);
  assert(g.forge(0));
  P.improve(g);
  assert(g.enter(0));
  assert.equal(P.duel(g),"victory");
  g.home();P.improve(g);
  lamp(g,0);
  assert(D.accessible(g.s,0,1));
  return g;
}
function advanced(){
  const g=require("./metropolis").metropolis(),s=g.s;
  for(let i=0;i<6;i++)assert(N.accept(g,i,0));
  for(const i of [4,1])lamp(g,i);
  assert(g.enter(0));
  assert.equal(P.duel(g,true),"victory");
  g.home();P.improve(g);lamp(g,0);
  for(const [i,route] of [[2,0],[3,1],[5,3]]){
    g.setRoute(route);
    assert.equal(F.route(s),route);
    g.advance(s.time+Math.ceil(8*g.period*1000));
    lamp(g,i);
  }
  assert.deepEqual(F.load(JSON.stringify(s),s.time),s);
  return g;
}
// Develop a harbor by the same route a first-time player would take.
// Each map starts with whatever equipment the last outing supplied.
function continueTo(g,i){
  const s=g.s;
  const route=id=>{
    g.setRoute(id);
    assert.equal(F.route(s),id);
    g.advance(s.time+Math.ceil(8*g.period*1000));
  };
  if(i===1){
    assert(N.accept(g,2,0));
    route(0);lamp(g,2);
    assert(g.build(7,{type:3,style:1,skin:1,turn:2}));
    P.improve(g);assert(g.recruit());P.improve(g);
    assert(g.upgrade(s.buildings[0]));
    assert(g.equipSigil(0));
    route(1);
    assert(g.enter(1));assert.equal(P.duel(g,true),"victory");g.home();P.improve(g);
    assert(N.accept(g,3,0));
    route(1);lamp(g,3);
  }else{
    assert(g.equipSigil(1));
    assert(require("../../js/frost/voyage").commission(g,1,1,true));
    route(3);
    assert(g.enter(2));assert.equal(P.duel(g,true),"victory");
    g.home();P.improve(g);
    assert(g.improveTide("tower"));
    for(const id of [4,5])assert(N.accept(g,id,0));
    assert(g.build(6,{type:10,style:2,skin:0,turn:3}));
    while(s.civic.goods[3]<3)assert(C.trade(g,3,1,C.quote(s.civic,3).buy));
    lamp(g,4);
    route(3);lamp(g,5);
    g.forge(0);g.forge(1);P.improve(g);
  }
  assert(D.accessible(s,i,1));
  return g;
}
module.exports={opening,advanced,continueTo};
