"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const X = require("../../js/frost/crossroads");
const F = require("../../js/frost/model");
const N = require("./nightwatch");
const C = require("../../js/frost/caravan");
const Civic = require("../../js/frost/civic");
const V = require("../../js/frost/convoy");
const PC = require("../../js/frost/desktop");
const craft={portrait:i=>`<canvas data-boss="${i}"></canvas>`,resource:i=>`<i data-stock="${i}"></i>`};
function assertSafe(g,rank=1){
  const before=structuredClone(g.s);
  const html=X.page(g,rank,craft);
  assert.deepEqual(g.s,before);
  assert(!html.includes("undefined"));
  assert(!html.includes("NaN"));
  assert.equal([...html.matchAll(/data-boss=/g)].length,3);
  assert.equal([...html.matchAll(/class="cross-go /g)].length,8);
  const acts=[...html.matchAll(/data-act="([^"]+)"/g)].map(m=>m[1]);
  assert.equal(acts.length,24);
  assert(acts.includes("abDepart"));
  assert(html.includes("托管与连战 <kbd>Y</kbd>"));
  assert(acts.includes("rwRoam"));
  assert(html.includes(g.s.range.where ? "续探旷野" : "北门旷野"));
  assert(acts.includes("moot"));
  assert(html.includes("风旗会猎"));
  assert(acts.includes("abbey"));
  assert(html.includes("引锤砸断绞盘"));
  assert.equal(html.includes("通关第一座秘境后可出战"), !g.s.wins[0]);
  const lit=g.s.kindling.best.filter(Boolean).length;
  assert(acts.includes("prism"));
  assert(html.includes("镜厅 <span>"+(lit===3?"›":lit+"/3")+"</span>"));
  assert(html.includes(lit===3?"挑战背灯人":"在三座秘境各带回一盏船灯"));
  assert(acts.includes("kindling:0")&&acts.includes("kindling:1"));
  assert(html.includes('data-act="kindling:'+(g.s.kindling.follow?0:1)+'" aria-pressed="true"'));
  assert(acts.includes('pilot')&&html.includes('掌舵出海'));
  assert.equal(new Set(acts).size,acts.length);
  for (const [i,p] of X.plans(g,rank).entries()){
    assert.equal(p.locked,!g.accessible(i,rank));
    assert.equal(p.cores,(i+1)*rank);
    assert.equal(p.lv,F.zones[i].lv+rank-1);
    const match=html.match(new RegExp('data-act="enter:'+i+'"[^>]*>'));
    assert(match);
    assert.equal(match[0].includes("disabled"),p.locked);
  }
  return html;
}
test("new knights keep normal attributes and can see every route on their first visit",()=>{
  const g=new F.World(F.initial(0));
  assert.equal(g.attributes.hp,152);
  const html=assertSafe(g);
  assert.deepEqual(X.plans(g,1).map(a=>a.locked),[false,true,true]);
  assert.match(html,/点燃炉火/);
  assert.match(html,/先通关暮林遗迹/);
  assert.match(html,/先通关燎骨熔炉/);
  assert.match(html,/旅程 00 \/ 16/);
  assert(!html.includes("leafOpen"));
  assert.deepEqual(X.prep(g).map(r=>r.act),["gateGuide","civic","party"]);
});
test("the departure board distinguishes a new trip from resuming after a reload", () => {
  const g = new F.World(F.initial(0));
  assert.match(assertSafe(g), /北门旷野 <kbd>Shift\+G/);
  assert(g.roam());
  g.direction(0, -1);
  for (let t = 0; t < 20; t++) g.step(0.025);
  g.home();
  const after = new F.World(F.load(JSON.stringify(g.s), g.s.time));
  assert.match(assertSafe(after), /续探旷野 <kbd>Shift\+G/);
  const [x, z] = after.s.range.where;
  assert(after.roam());
  assert.deepEqual([after.h.x, after.h.z], [x, z]);
});
test("each departure shortcut still matches its label after custom key swaps", () => {
  const g = new F.World(F.initial(0));
  for (const key of ["KeyX", "KeyJ", "KeyF", "KeyW", "ShiftRight", "Numpad1"]) {
    const pc = PC.fresh();
    assert(PC.assign(pc, 8, key));
    const hot = (i) => PC.hot(pc, i);
    const page = X.page(g, 1, { ...craft, hot });
    assert(page.includes("断链修院 <kbd>" + hot(0) + "</kbd>"));
    assert(page.includes("风旗会猎 [" + hot(5) + "]"));
    assert(page.includes("掌舵出海 <kbd>" + hot(8) + "</kbd>"));
    const press = (code, shiftKey = false, isComposing = false) => {
      const e = { code, shiftKey, isComposing, preventDefault() {} };
      const commands = [];
      X.key(e, {}, (id) => commands.push(id), PC.action(pc, code));
      return commands;
    };
    assert.deepEqual(press(pc.keys[0]), ["abbey"]);
    assert.deepEqual(press(pc.keys[5]), ["moot"]);
    assert.deepEqual(press(key), ["pilot"]);
    assert.deepEqual(press(pc.keys[10]), []);
    assert.deepEqual(press("KeyG"), []);
    assert.deepEqual(press("KeyG", true), ["rwRoam"]);
    assert.deepEqual(press("KeyG", true, true), []);
  }
});
test("the watch, the courier and the party reflect real campaign progress",()=>{
  const g=N.opening();
  assertSafe(g);
  assert.match(assertSafe(g,2),/先通关本地第 1 阶/);
  assert.equal(X.routes(g)[2].mark,"炉火与铜铃");
  assert.deepEqual(X.prep(g).map(r=>r.act),["gateGuide","supplies","party"]);
  assert(C.enter(g,0));g.home();
  const name=C.stampName(g.s.road.journey);
  const world=new F.World(F.load(JSON.stringify(g.s),g.s.time));
  assert.equal(X.routes(world)[1].mark,name+" · 续行");
  assert.match(assertSafe(world),/安全站/);
  assert(C.resume(world));
});
test("returning fleets can go straight to the beacon or a rescue without dropping the ship route",()=>{
  const g=N.advanced(),s=g.s,c=s.civic;
  const html=assertSafe(g);
  assert.match(html,/旅程 16 \/ 16/);assert.match(html,/极光灯台/);
  assert.deepEqual(X.prep(g).map(r=>r.act),["leafOpen","supplies","party"]);
  assert.equal(X.routes(g)[7].act,"voyage");
  for(let r=1;r<=1+Math.max(...s.wins);r++)assertSafe(g,r);
  const quote=V.proposal(c,Civic.pier(s),0,2,1);
  assert(Civic.sail(g,quote));
  const leg=c.convoy.legs[0];
  if(V.phase(leg)===0)Civic.advance(s,F.route(s),5*V.terms(leg).out);
  assert.equal(V.phase(leg),1);
  assert.match(assertSafe(g),/货船求援/);
});

test("capacity advice stays outside the changing keyboard hint until there is space for loot", () => {
  const g = new F.World(require("./fittings-fixture").locker());
  for (const seek of [true, false]) {
    g.s.kindling.follow = seek;
    assert.match(assertSafe(g), /role="status">[^<]+<\/span><span class="cross-load">背包、私库均满/);
  }
  const before = g.s.bag.slice();
  const spare = g.s.kits.chest.splice(-2);
  g.s.bag.splice(-6);
  assert.match(assertSafe(g), /背包余 6 格，私库余 2 格/);
  g.s.bag.pop();
  assert.doesNotMatch(assertSafe(g), /cross-load/);
  assert.match(assertSafe(g), /方向键选择/);
  g.s.kits.chest.push(...spare);
  g.s.bag=before;
  assert.match(assertSafe(g), /cross-load/);
});
