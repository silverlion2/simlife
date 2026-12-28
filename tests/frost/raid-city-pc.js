"use strict";
// A paid city with a north-facing store entrance and two engines at
// different bearings. Use the same keyboard controls as a player. The
// probe below reads the completed view only; it never drives simulation.
const assert = require("node:assert/strict");
const desktop = require("./pc-fixture");
const { complete, at } = require("./storehouse-pc");
const B = require("../../js/frost/borough"),
  C = require("../../js/frost/civic");
const F = require("../../js/frost/model"),
  Q = require("../../js/frost/raid");
const fine = process.argv.includes("--fine");
const packed = process.argv.includes("--packed");
const mend = process.argv.includes("--mend");
const cameras = process.argv.includes("--cameras");
const width = fine ? 1536 : 960,
  height = fine ? 960 : 540;
function muster(fill = packed) {
  const s = complete(),
    g = new F.World(
      s,
      () => {},
      () => 0.41,
    );
  const ops = [B.place(B.index(2, 8), 19), B.place(B.index(4, 8), 19, 1)];
  if (fill) {
    // No gifts of resources or XP. Buy only legal houses which fit
    // around the player's actual settlement and can be paid for now.
    const tiles = s.civic.south.tiles.map((t) => ({ ...t }));
    for (const op of ops) assert.equal(B.change(tiles, op, 3), "");
    for (const i of B.ground) {
      const op = B.place(i, 1, i % 4, i % 4);
      if (!B.change(tiles, op, 3)) ops.push(op);
    }
  }
  const q = B.quote(s, ops);
  assert(!q.error && q.afford && C.develop(g, q), q.error || JSON.stringify(q.payment));
  assert.equal(Q.need(s, at, 0), "");
  if (fill) {
    const { net } = Q.plan(s, at);
    assert(B.ground.every((i) => net.cells[i]));
  }
  assert.deepEqual(F.load(JSON.stringify(s), s.time), s);
  return s;
}

async function walk({ context, open, origin, ready, key, check, shot }) {
  const s = muster(),
    p = await open(context, "empty");
  s.time = Date.now();
  await p.clock.setFixedTime(s.time);
  await p.evaluate(
    ({ key, s, quality }) => {
      localStorage.setItem(key, JSON.stringify(s));
      localStorage.setItem("frost.quality", quality);
    },
    { key, s, quality: fine ? "fine" : "fast" },
  );
  await p.goto(origin);
  await ready(p);
  await p.evaluate(() => {
    const make = Art.raidCity.create;
    Art.raidCity.create = (view, terrain) => {
      const city = make(view, terrain);
      const docks = terrain.children.find((o) => o.userData.blocks);
      const battery = terrain.getObjectByName("Engines at rest");
      const gate = view.scene.getObjectByName("Storehouse · last threshold");
      const repairs = ["Carpenter · crossbar", "Carpenter · splint"].map((name) => gate.getObjectByName(name));
      const boat = terrain.getObjectByName("Black fleet · landing skiff");
      window.cityWatch = (inspect = false) => {
        const game = view.game,
          r = game.raid;
        if (!r) return { ended: true };
        const active = {
          ended: !!game.result,
          x: game.h.x,
          z: game.h.z,
          time: game.time,
          lens: view.frozen ? "photo" : view.chase ? "close" : "high",
          lost: r.lost,
          repairs: r.repairs,
          joinery: r.joinery,
          wind: game.enemies.some((e) => !!e.wind),
        };
        if (!inspect) return active;
        const layer = view.surfaces.get(view.surfaceKey);
        const pile = layer?.cuts;
        const map = view.software
          ? {
              pixels: layer ? layer.c.width * layer.c.height : 0,
              extra: pile?.pixels || 0,
              ids: pile?.tiles.map((q) => q.id) || [],
              hidden: pile?.tiles.filter((q) => q.mix < 0.5).map((q) => q.id) || [],
            }
          : null;
        return {
          ...active,
          boat: !!boat,
          address:
            !r.flank || (boat?.position.x === r.flank.x && Math.abs(boat.position.z - r.flank.z + 1.86) < 0.001),
          bars: repairs.filter((o) => o.visible).length,
          paid: r.paid[0] + r.paid[1],
          city: view.raidCity === city && docks.userData.network === r.net,
          machines: battery?.children[0].count || 0,
          door: gate.position.x === r.door.x && gate.position.z === r.door.z && gate.rotation.y === r.door.angle,
          actors: game.enemies.length,
          lots: r.tiles.length,
          gl: view.gl.getContext().getError(),
          map,
        };
      };
      return city;
    };
  });
  const tap = (k) => p.keyboard.press(k);
  await tap("F6");
  await p.waitForSelector("#southHud:visible");
  await tap("b");
  await p.waitForSelector('[data-act="raidEnter"]:visible');
  await shot(p, "letter");
  await p.click('[data-act="raidEnter"]:visible');
  await p.mouse.move(4, 4);
  await p.waitForSelector("#raidOrders:visible");
  await p.waitForSelector("#transition", { state: "hidden" });
  await p.waitForFunction(() => !!window.cityWatch && window.cityWatch().time > 0.15);
  const inspect = async (label) => {
    const data = await p.evaluate(() => window.cityWatch(true));
    assert(!data.ended && data.city && data.door && data.machines >= 2, JSON.stringify(data));
    assert.equal(data.gl, 0);
    assert.equal(data.boat, !packed);
    assert(data.address);
    assert.equal(data.bars, data.repairs);
    assert.equal(data.paid, data.repairs);
    assert.equal(data.lots, s.civic.south.tiles.length);
    if (data.map) {
      const { pixels, extra, ids } = data.map;
      assert(
        pixels > 0 && extra > 0 && extra < pixels * (packed ? 3 : 0.62),
        JSON.stringify({ pixels, extra, ids }),
      );
      assert(ids.includes(at + 1) && ids.every((id) => s.civic.south.tiles.some((t) => t.at === id - 1 && t.k)));
    }
    console.log(
      label,
      "lots",
      data.lots,
      "atlas pixels",
      data.map?.extra,
      "position",
      data.x,
      data.z,
      "actors",
      data.actors,
    );
    await shot(p, label);
    check();
    return data;
  };
  const hold = async (k, goal) => {
    await p.keyboard.down(k);
    try {
      await p.waitForFunction(goal);
    } finally {
      await p.keyboard.up(k);
    }
  };
  await inspect("approach");
  if (mend) {
    // Give both attackers a clear run at the gate. Use a paid command
    // each time; the test never inflicts damage or summons a bonus repair.
    await hold("s", () => window.cityWatch().z > 13.72 || window.cityWatch().ended);
    await p.waitForFunction(() => window.cityWatch().lost >= 52 || window.cityWatch().ended);
    await inspect("cracked");
    for (const [i, name] of ["crossbar", "splint"].entries()) {
      await p.waitForFunction(() => !window.cityWatch().joinery || window.cityWatch().ended);
      await tap("c");
      await p.waitForFunction((n) => {
        const q = window.cityWatch();
        return q.ended || (q.repairs === n && q.joinery < 3.31);
      }, i + 1);
      assert.equal((await inspect(name)).bars, i + 1);
    }
  } else if (fine) {
    await hold("w", () => window.cityWatch().z < -7 || window.cityWatch().ended);
    await tap("z");
    await inspect("strait");
    await p.waitForFunction(() => window.cityWatch().wind || window.cityWatch().ended);
    await inspect("thrust");
    await p.keyboard.down("j");
    try {
      const time = await p.evaluate(() => window.cityWatch().time);
      await p.waitForFunction((t) => window.cityWatch().time > t + 0.46 || window.cityWatch().ended, time);
    } finally {
      await p.keyboard.up("j");
    }
    await inspect("riposte");
  } else {
    await hold("s", () => window.cityWatch().z > 6.738 || window.cityWatch().ended);
    await inspect("defense");
    await hold("d", () => window.cityWatch().x > 3.21 || window.cityWatch().ended);
    await hold("s", () => window.cityWatch().z > 8.338 || window.cityWatch().ended);
    const n = await inspect("gate");
    assert(Math.hypot(n.x - B.cell, n.z - B.cell * 2.5) < 1.18);
    if (cameras) {
      for (const [key, lens, label] of [
        ["F2", "close", "pursuit"],
        ["F3", "photo", "framed"],
        ["Escape", "close", "resumed"],
        ["F2", "high", "restored"],
      ]) {
        await tap(key);
        await p.waitForFunction((lens) => window.cityWatch().lens === lens, lens);
        const current = await inspect(label);
        assert.equal(current.lens, lens);
        assert.equal(current.map?.extra, n.map?.extra);
      }
    }
  }
}
if (require.main === module)
  desktop("raid-city-" + width + (packed ? "-packed" : "") + (mend ? "-mend" : ""), walk, {
    width,
    height,
    timeout: 172000,
  }).catch((e) => {
    console.error(e);
    process.exitCode = 1;
  });
module.exports = { muster };
