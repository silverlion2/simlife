"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const W = require("../../js/frost/bastion"), B = require("../../js/frost/borough"),
  C = require("../../js/frost/civic"), F = require("../../js/frost/model");
const { metropolis } = require("./metropolis");
const p = (x,y,k=0) => B.place(B.index(x,y),k);
const works = [p(8,1), p(8,1,17), p(7,1,16), p(6,1,18)];
function build(g,ops) {
  const q = B.quote(g.s,ops);
  assert.equal(q.error,"");
  assert.ok(q.afford);
  assert.ok(C.develop(g,q));
}
test("a working gatehouse supplies the right battle lane until its arch is removed", () => {
  const g=metropolis(), s=g.s;
  const before=[0,1,2].map(i=>W.hardware(g,i));
  build(g,works);
  assert.deepEqual(W.hardware(g,0),before[0]);
  assert.deepEqual(W.hardware(g,2),before[2]);
  const wall=W.hardware(g,1);
  assert.equal(wall.max,before[1].max+4);
  assert.deepEqual(wall.battery,{hp:4,power:5});
  const restored=F.load(JSON.stringify(s),s.time);
  assert.deepEqual(restored,s);
  assert.deepEqual(W.hardware(new F.World(restored),1),wall);
  build(g,[{op:"remove",at:B.index(8,1)}]);
  assert.deepEqual(W.hardware(g,1),before[1]);
});
test("one beacon on a repair lane keeps fractions across real flights and the preview spends none", () => {
  const g=metropolis();
  assert.ok(W.refit(g,1,3));
  const base=W.firepower(W.hardware(g,1),1);
  build(g,works);
  assert.ok(g.enter(W.zone));
  const gates=g.siege.gates, gate=gates[1];
  g.intro=0;
  gate.hp=15;
  for(const t of gates)t.clock=999;
  let total=0;
  for(let n=1;n<=20;n++){
    if (gate.hp+18 >= gate.max) gate.hp=15;
    const start=gate.hp;
    assert.equal(W.output(gate,1),base*105/100);
    assert.equal(W.firepower(gate,1),Math.round(base*105/100));
    gate.clock=0;
    W.tick(g,0.025);
    const flight=g.siege.flights.at(-1);
    assert.equal(flight.kind,3);
    total+=flight.n;
    assert.equal(total,Math.round(n*base*105/100));
    for(let k=0;k<13;k++)W.tick(g,0.025);
    assert.equal(gate.hp,start+flight.n);
    if (n === 5) assert.equal(total,42);
  }
  assert.equal(gate.remainder,0);
});
