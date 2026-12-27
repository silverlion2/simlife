"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const V = require("../../js/frost/vitality");
function duel() {
  return { time: 0, h: { hp: 100 }, attributes: { hp: 100 }, enemy: { hp: 100, max: 100 } };
}
test("The white cut measures the net loss, holding on combat time through hit stop", () => {
  const g = duel(),
    e = g.enemy;
  e.hp -= 31;
  V.lose(g, e, 31);
  const first = { value: 0.69, edge: 1, flash: 1 };
  assert.deepEqual(V.wound(g, e), first);
  for (let i = 0; i < 12; i++) assert.deepEqual(V.wound(g, e), first);
  g.time = 0.112;
  assert.equal(V.wound(g, e).edge, 1);
  g.time = 0.281;
  assert.ok(Math.abs(V.wound(g, e).edge - 0.845) < 1e-8);
  g.time = 0.451;
  assert.equal(V.wound(g, e), null);
});
test("Heavy and critical hits outlast chips. A late status tick never refreshes old damage", () => {
  for (const [contact, crit] of [
    [{ heavy: true }, false],
    [{ broken: true }, false],
    [null, true],
  ]) {
    const g = duel(),
      e = g.enemy;
    e.hp = 38;
    V.lose(g, e, 62, contact, crit);
    g.time = 0.48;
    const edge = V.wound(g, e).edge;
    assert.ok(edge > 0.38 && edge < 0.49);
    e.hp -= 1;
    V.lose(g, e, 1);
    assert.ok(Math.abs(V.wound(g, e).edge - edge) < 1e-8);
    g.time = 0.6;
    assert.ok(V.wound(g, e).edge <= 0.38);
    g.time = 0.95;
    assert.equal(V.wound(g, e), null);
  }
});
test("Shielded loss, healing, a changed maximum, a rewind, a defeated foe and reduced feedback do not leave a scar", () => {
  const g = duel(),
    h = g.h;
  V.lose(g, h, 0);
  assert.equal(V.wound(g, h), null);
  h.hp -= 11;
  V.lose(g, h, 11);
  assert.equal(V.wound(g, h).edge, 1);
  h.hp++;
  assert.equal(V.wound(g, h), null);
  h.hp -= 4;
  V.lose(g, h, 4);
  assert.equal(V.wound(g, h).edge, 0.9);
  g.attributes.hp++;
  assert.equal(V.wound(g, h), null);
  const e = g.enemy;
  e.hp = 82;
  g.time = 6;
  V.lose(g, e, 18);
  g.time = 5;
  assert.equal(V.wound(g, e), null);
  V.lose(g, e, 18);
  V.clear();
  assert.equal(V.wound(g, e), null);
  e.hp = 0;
  V.lose(g, e, 120);
  assert.equal(V.wound(g, e), null);
});
test("Reading the next target or hiding feedback clears both properties of the shared gauge", () => {
  const g = duel(),
    e = g.enemy;
  const style = {
    setProperty(k, v) {
      this[k] = v;
    },
    getPropertyValue(k) {
      return this[k] || "";
    },
    removeProperty(k) {
      delete this[k];
    },
  };
  e.hp = 51;
  V.lose(g, e, 17);
  V.meter(g, e, { style });
  assert.equal(style["--wound"], "68.000%");
  assert.equal(style["--fresh"], "1.00");
  V.meter(g, g.h, { style });
  assert.ok(!("--fresh" in style) && !("--wound" in style));
  V.meter(g, e, { style });
  g.time = 1;
  V.meter(g, e, { style });
  assert.ok(!("--fresh" in style) && !("--wound" in style));
});
test("Stacked combatants keep their own indicators clear of heads and earlier health bars", () => {
  const v = {
    w: 960,
    h: 600,
    game: {
      enemies: [
        ...Array.from({ length: 3 }, () => ({ hp: 9, max: 10, kind: 1 })),
        { kind: 2, hp: 1 },
        { kind: 1, hp: 0 },
      ],
    },
    project: () => [480, 330],
  };
  const visor = { x: 480, y: 350, w: 19, size: 36 };
  const pack = V.layout(v, [visor]);
  assert.equal(pack.length, 3);
  assert.equal(new Set(pack.map((b) => b.e)).size, 3);
  assert.ok(pack.every((b) => b.y + b.bottom <= visor.y - visor.size || b.y - b.top >= visor.y));
  assert.equal(new Set(pack.map((b) => b.y)).size, 3);
  v.game.practice = { shooting: true };
  assert.deepEqual(V.layout(v, [visor]), []);
});

test("A crowded clash can move up, down or across without occupying the boss beat", () => {
  for (const x of [29, 311, 480, 943]) {
    const view = { w: 960, h: 600 };
    const used = [
      { x, y: 191, w: 27, size: 46 },
      { x: x + 24, y: 141, w: 39, size: 19 },
    ];
    const top = 116;
    for (let i = 0; i < 22; i++) {
      const box = V.number(view, used, x, 169, i % 3 === 2 ? 66.25 : 24.7, i % 2 === 1 ? 23 : 34, top);
      assert.ok(box);
      assert.ok(box.x >= box.w && box.x + box.w <= view.w);
      assert.ok(box.y - box.size >= top && box.y <= view.h);
      for (const o of used)
        assert.ok(
          Math.abs(o.x - box.x) >= box.w + o.w + 3.99 ||
            o.y + box.size + 3.99 <= box.y ||
            box.y + o.size + 3.99 <= o.y,
        );
      used.push(box);
    }
  }
});

test("A distant hit behind the camera stays off screen and a clear number stays put", () => {
  const v = { w: 1280, h: 800 };
  assert.equal(V.number(v, [], -1e5, -1e5, 19, 28, 86), undefined);
  assert.deepEqual(V.number(v, [], 603.125, 184.5, 31, 24, 86), { x: 603.125, y: 184.5, w: 31, size: 24 });
});
