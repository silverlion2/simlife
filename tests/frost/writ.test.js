"use strict";
const {test}=require("node:test"),assert=require("node:assert/strict");
const F=require("../../js/frost/model"),A=require("../../js/frost/arsenal"),
W=require("../../js/frost/writ"),L=require("../../js/frost/likeness"),
P=require("./homecoming");
const reload=s=>F.load(JSON.stringify(s),s.time);
const start=()=>P.run(128);
test("the ordinary first arrival and a skipped fitting leave exactly the original first-day character",()=>{
  const g=start();
  const before=structuredClone(g.s);
  for(let i=1;i<=70;i++){
    const d=W.open(g);d.blade=i%7;d.cape=i%8;
    W.select(d,i%6);
    const preview=W.preview(g,d);
    assert.equal(preview.stat.weapon,A.weapons[d.blade]);
    assert.deepEqual(g.s,before);
    W.cancel(d);assert(!W.confirm(g,d));assert(!W.preview(g,d));
  }
  assert(W.confirm(g,W.open(g)));
  assert.deepEqual(reload(g.s),before);
  assert.equal(W.label(g.s),"烬誓骑士");
});
test("seven normal weapons and six faces produce exactly the free in-town refit",()=>{
  for(const blade of W.weapons.keys())for(const p of W.presets.keys()){
    const g=start(),old=start(),d=W.open(g);
    d.blade=blade;d.cape=(p+3)%8;
    d.name="  宁    灯  ";
    assert(W.select(d,p));
    const view=W.preview(g,d);
    assert(W.confirm(g,d));
    assert(!W.confirm(g,d));
    assert.equal(W.label(g.s),"宁 灯");
    assert.deepEqual(L.read(g.s),W.presets[p].look);
    assert.deepEqual(view.stat,g.attributes);
    A.refit(old,0,blade,0);
    A.refit(old,8,0,d.cape);
    const actual=reload(g.s);
    delete actual.callSign;
    delete actual.kits.likeness;
    assert.deepEqual(actual,old.s);
    assert(!g.claim());
    assert.equal(g.s.level,1);
    assert.equal(g.s.party,1);
    assert(g.s.equip.every(x=>!x.plus&&!x.tier));
  }
});
test("fittings never replace or reroll an earned piece, and stale choices cannot overwrite a new character",()=>{
  const g=P.voyage(3,undefined,undefined,false,true);
  const bag=structuredClone(g.s.bag);
  const options=g.s.equip.slice();
  const old=structuredClone(options);
  for(let i=0;i<7;i++){
    const d=W.open(g);d.blade=i;
    assert(W.select(d,i%6));d.look.helm=i%3;
    assert(W.confirm(g,d));
    assert.deepEqual(reload(g.s),g.s);
    for(const slot of [0,8]){
      assert.equal(options[slot],g.s.equip[slot]);
      const after=options[slot],before=old[slot];
      const profile=x=>{const {skin,forged,...rolls}=A.profile(x);return [x.base,x.plus,x.tier,x.bonus,x.attr,rolls];};
      assert.deepEqual(profile(after),profile(before));
    }
    assert.deepEqual(g.s.bag,bag);
  }
  const stale=W.open(g);stale.blade=0;
  const a=W.open(g);a.name="为雨";assert(W.confirm(g,a));
  assert(!W.confirm(g,stale));
  assert.equal(g.s.callSign,"为雨");
  const b=W.open(g);assert(g.enter(0,1));
  assert(!W.open(g));assert(!W.confirm(g,b));assert(!W.preview(g,b));
});
test("names use plain text. Invalid save data or a bad part cannot commit an otherwise valid selection",()=>{
  const g=start(),before=structuredClone(g.s),d=W.open(g);
  d.blade=2;
  for(const name of ["<em>","x&#34;","1\\2","<>","韩江\\n未",String.fromCharCode(0),"守灯人北港小队","xxxxxxxxxxxxx","a\u200Bb","foo--foo","!","2\u202e夫",78,null,{},[]]){
    assert(!W.validName(name));
    assert.throws(()=>reload({...before,callSign:name}),/存档/);
    d.name=name;assert(!W.confirm(g,d));
    assert.deepEqual(g.s,before);
  }
  for(const name of ["张远","Ava Fox","Rin·Q","O’Leary","Éole","行灯279","フレア","El-Qamar"])assert(W.validName(name));
  d.name="白霜";d.cape=-2;
  assert(!W.confirm(g,d));d.cape=0;d.look.paint=6;
  assert(!W.confirm(g,d));
  assert.deepEqual(g.s,before);
  d.look.paint=0;assert(W.confirm(g,d));
  const next=W.open(g);next.name="";assert(W.confirm(g,next));
  assert(!Object.hasOwn(g.s,"callSign"));
});
