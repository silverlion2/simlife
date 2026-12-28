"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const B = require("../../js/frost/borough");
const C = require("../../js/frost/civic");
const O = require("../../js/frost/ordinance");
const W = require("../../js/frost/wardplan");
const F = require("../../js/frost/model");
const {run} = require("./homecoming");

const arch = B.index(8,1);
const sign = (g, joint, watch=2) => {
  const q = C.edictQuote(g,{ ...O.policy(g.s), watch, joint });
  assert(q?.changed);
  assert(C.edictApply(g,q.ticket));
  assert(!C.edictApply(g,q.ticket));
  return q.next;
};
function quay(gate=true) {
  const g=run();
  const list=B.settlement();
  if(gate) list.push(B.place(arch,17));
  const q=B.quote(g.s,list);
  assert(q.afford && C.develop(g,q));
  return g;
}
const day=(g)=>{
  const result=C.advance(g.s,F.route(g.s),5,true).ledger;
  assert(O.valid(g.s));
  return { r:g.s.civic.edict.last, ...result };
};
const reload = (s) => F.load(JSON.stringify(s),s.time);
test("first bridge day feeds two real southern homes and pays only from their levy on explicit signature",()=>{
  const old=quay(), joint=quay(), start=structuredClone(joint.s);
  const normal=sign(old,0);
  assert.equal(normal.gross,0);
  assert.equal(normal.duty,0);
  assert.equal(normal.net,4);
  const next=sign(joint,1);
  assert.equal(joint.s.civic.bank,0);
  const { r,south,out }=day(joint);
  const { r:other }=day(old);
  assert.deepEqual(other,normal);
  assert.deepEqual(r,next);
  assert.equal(south.homes.filter(h=>h.meal>=0).length,2);
  assert.equal(joint.s.civic.south.last.coin,4);
  assert.deepEqual([r.bridge,r.gross,r.grant,r.aid,r.net,r.duty,r.stitched],[1,0,4,1,3,1,1]);
  assert.equal(r.reserve,11);
  assert.equal(out.tax,3);
  assert.equal(joint.s.civic.bank,3);
  assert.equal(r.favor,other.favor);
  assert.equal(r.hungry,1);
  assert.equal(joint.s.civic.goods[1],old.s.civic.goods[1]-1);
  assert.equal(joint.s.civic.goods[3],old.s.civic.goods[3]-1);
  assert.equal(joint.s.stock[4],start.stock[4]);
  assert.equal(joint.s.level,1);
  assert.deepEqual(reload(joint.s),joint.s);
  assert.equal(day(joint).r.duty,2);
  assert.equal(O.muster(joint.s),2);
});
test("removing only the arch suspends the joint order without deleting the street or the soldiers",()=>{
  const g=quay();
  sign(g,1);
  day(g);
  const q=B.quote(g.s,[{op:"remove",at:arch}]);
  assert(C.develop(g,q));
  assert.equal(g.s.civic.south.tiles.find(t=>t.at===arch).k,0);
  const {r}=day(g);
  assert.deepEqual([r.joint,r.bridge,r.grant,r.aid,r.wage,r.duty,r.trained],[1,0,0,0,0,0,1]);
  assert.equal(O.muster(g.s),0);
  assert.deepEqual(reload(g.s),g.s);
  const other=quay(false);
  assert.equal(sign(other,1).bridge,0);
});
test("joint pay never takes ship receipts, earlier cash, reserve halves or unavailable proceeds",()=>{
  for(const [gross,levy,ship,food] of [[0,0,36,4],[2,8,36,3],[3,5,0,2],[1,2,0,0],[0,1,36,3]]){
    const g=quay(),c=g.s.civic;
    sign(g,1,6);
    c.edict.half=2;
    c.edict.trained=6;
    c.goods[1]=food;c.goods[6]=0;
    c.bank=840;
    const r=O.open(g.s,{housing:[1],watch:6});
    r.bridge=1;
    const out={tax:gross+levy+ship,hungry:0,thirsty:0,happy:0};
    const take=(i,n)=>{
      const debit=Math.min(n,c.goods[i]);
      c.goods[i]-=debit;
      return debit;
    };
    O.levy(c,r,take,out,gross,levy);
    assert.equal(r.wage,Math.min(3,gross+levy,food));
    assert.equal(r.aid,Math.max(0,r.wage-gross));
    assert.equal(out.tax+r.wage,gross+levy+ship);
    assert.equal(c.edict.half,2);
    assert.equal(c.bank,840);
    assert.equal(c.goods[1],food-r.wage);
  }
  const g=quay();
  g.s.civic.bank=999999999;
  const q=sign(g,1);
  assert.deepEqual([q.grant,q.wage,q.aid,q.net],[0,0,0,0]);
});
test("a forecast cannot reuse the other funding order, including partial days and winter",()=>{
  const g=quay(),s=g.s;
  C.advance(s,F.route(s),3);
  const before=structuredClone(s);
  const terms={...O.policy(s),watch:2,joint:0};
  const old=W.edictYear(g,terms);
  const joint=W.edictYear(g,{...terms,joint:1});
  assert.deepEqual(W.edictYear(g,terms),old);
  assert.equal(old.trial[0].aid,0);
  assert.equal(joint.trial[0].aid,1);
  assert.deepEqual(s,before);
  sign(g,1);
  for(const row of joint.trial){
    const bank=s.civic.bank;
    C.advance(s,F.route(s),5-s.civic.tick);
    assert.equal(s.civic.bank-bank,row.profit);
    for(const key of ["net","aid","grant","reserve","favor","duty","bridge","wage","stitched","day"])
      assert.equal(s.civic.edict.last[key],row[key],key);
    assert.deepEqual(s.civic.goods.filter((_,i)=>i===1||i===6),row.end);
  }
  assert.deepEqual(reload(s),s);
});
test("invalid supplements fail closed and pre-bridge receipts retain their allocation on reload",()=>{
  const g=quay(),s=g.s;
  sign(g,0); day(g);
  const classic=structuredClone(s);
  delete classic.civic.edict.joint;
  for(const k of ["joint","bridge","grant","aid","reserve"])delete classic.civic.edict.last[k];
  assert(O.valid(classic));
  const old=run(1,reload(classic));
  assert.equal(O.policy(old.s).joint,0);
  assert.deepEqual(day(old).r,day(g).r);
  sign(g,1); day(g);
  for(const x of [null,2,-1,0.5,true,"1"]){
    assert.equal(C.edictQuote(g,{...O.policy(s),joint:x}),null);
  }
  for(const patch of [{bridge:0},{aid:2},{aid:-1},{grant:0},{reserve:0},{joint:0},{joint:undefined}]){
    const malformed=structuredClone(s);
    Object.assign(malformed.civic.edict.last,patch);
    assert(!O.valid(malformed),JSON.stringify(patch));
  }
});
