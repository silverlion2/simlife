"use strict";
const { test } = require("node:test"),
  assert = require("node:assert/strict");
const H = require("../../js/frost/heraldry"),
  F = require("../../js/frost/model"),
  K = require("../../js/frost/kits");
const reload = (s) => F.load(JSON.stringify(s), s.time);
test("all design choices, assignments and short codes round-trip", () => {
  const first = H.initial();
  const axes = [H.symbols, H.divisions, H.pigments, H.pigments, H.threads, H.trims, Array(7)];
  assert.deepEqual(
    axes.map((a) => a.length),
    H.sizes,
  );
  for (const [i, key] of H.keys.entries()) {
    for (let j = -1; j <= H.sizes[i]; j++) {
      const d = { ...first, [key]: j + Number(key === "apply") };
      if (j === -1 || j === H.sizes[i]) assert.equal(H.encode(d), -1);
      else {
        const n = H.encode(d);
        assert(H.valid(n));
        assert.deepEqual(H.read(n), d);
        assert.equal(H.unpack(" " + H.ticket(n).toLowerCase() + " "), n);
        assert.equal(H.unpack(H.ticket(n).slice(0, -1) + "Z"), 0);
        for (const mask of [H.cloth, H.shield, H.gate]) assert.equal(H.worn(n, mask), d.apply & mask ? n : 0);
      }
    }
  }
  assert.equal(H.encode(H.read(H.max)), H.max);
  for (const x of [-1, 0, null, H.max + 1, 4.3, [], {}, "2", "FH-00AA-X!"]) {
    assert.equal(H.ticket(x), "");
    assert.equal(H.unpack(x), 0);
    assert.equal(H.read(x), null);
  }
});
test("the device is free, survives gear changes and kit swaps and cannot change statistics", () => {
  const world = new F.World(F.initial(12)),
    s = world.s;
  const before = JSON.stringify(world.attributes),
    stock = s.stock.slice();
  assert(K.save(world, 0, "本色"));
  const n = H.encode(H.initial());
  assert(H.paint(world, n));
  assert(!H.paint(world, n));
  assert(K.save(world, 1, "赤鹿"));
  assert.equal(JSON.stringify(world.attributes), before);
  const old = JSON.stringify(s);
  const plain = K.preview(world, 0);
  assert(plain.differs);
  assert.equal(plain.tide.device, 0);
  assert.equal(JSON.stringify(s), old);
  assert(K.apply(world, 0));
  assert.equal(s.bastion.device, 0);
  assert(K.apply(world, 1, false));
  assert.equal(s.bastion.device, n);
  assert.deepEqual(s.stock, stock);
  assert.deepEqual(reload(s), s);
  world.enter(0);
  assert(!H.paint(world, 0));
  assert.equal(s.bastion.device, n);
  world.home();
  assert(H.paint(world, 0));
});
test("old saves stay undecorated and legacy kits preserve the currently selected arms", () => {
  const world = new F.World(F.initial(81)),
    s = world.s;
  K.save(world, 0, "铁甲");
  delete s.bastion.device;
  delete s.kits.plans[0].device;
  const past = reload(s);
  assert.equal(past.bastion.device, 0);
  const g = new F.World(past);
  assert(H.paint(g, H.max));
  assert.equal(K.preview(g, 0).tide.device, H.max);
  for (const value of [-1, H.max + 1, 4.7, "8", null, [], {}]) {
    const m = structuredClone(past);
    m.bastion.device = value;
    assert.throws(() => reload(m), /存档格式/);
    m.bastion.device = 0;
    m.kits.plans[0].device = value;
    assert.throws(() => reload(m), /存档格式/);
  }
});
