"use strict";
// Replay real room inputs through the PC clock, including wind-up,
// hit stops, forecast, clearance, surface resolution and equipment.
// Distances are world distances measured on the equipped geometry.
const assert = require("node:assert/strict");
const desktop = require("./pc-fixture");

const path = {
  turn: { run: [[38, -1, 0.18], [68, 1, -0.18], [98, 0, 0]], cuts: [110, 143, 176], last: 221 },
  dodge: { run: [[32, -1, 0], [49, 1, 0], [62, 0, 0], [95, -1, 0], [110, 0, 0]], cuts: [112], dash: 49, last: 132 },
  hurt: { run: [], cuts: [], last: 156, defend: true },
};

// Take a few steps away from the dummy. Turn into the starter weapon's
// actual attack, without changing the aim or inserting a wait on J.
for (const weapon of [0, 1, 2]) {
  path["pivot" + weapon] = {
    weapon, run: [[7, -0.94047, 0.3399], [10, 0, 0]], cuts: [26], last: 42,
  };
}

async function rehearse(scene) {
  localStorage.setItem("frost.quality", "fine");
  await Art.ready();
  const get = (id) => document.getElementById(id);
  get("loading").hidden = get("entryHaven").hidden = get("hud").hidden = true;
  const contacts = [], rows = [];
  let view, tick = -1;
  const event = (type, p) => {
    view?.event(type, p);
    if (type === "hit" || type === "hurt") contacts.push(tick);
  };
  const game = new Frost.World(Frost.initial(0), event, () => 0.37);
  if (scene.weapon) FrostArsenal.refit(game, 0, scene.weapon, 4);
  if (!FrostFencing.practice(game, 0, scene.defend ? 2 : 0, false, false, !scene.defend))
    throw Error("practice room unavailable");
  view = new FrostView(game, get("world"), get("effects"));
  if (!view.chase) FrostPursuit.start(view);
  const sim = (dt) => {
    const span = dt * FrostSchool.tempo(game);
    game.step(span);
    FrostRhythm.tick(game, dt, span);
    return span;
  };
  const pos = (part) => part.getWorldPosition(new THREE.Vector3()).toArray();
  for (tick = 0; tick <= scene.last; tick++) {
    const motion = scene.run.find(([at]) => at === tick);
    if (motion) game.direction(motion[1], motion[2]);
    if (tick === scene.dash) game.use(4);
    if (scene.cuts.includes(tick)) game.use(0);
    const dt = FrostCadence.run(view, 1 / 60, sim, (s) => view.draw(s, true), (t) => FrostRhythm.tick(game, t, 0));
    view.draw(dt, true);
    const hero = view.hero, rig = hero.userData;
    hero.updateWorldMatrix(true, true);
    const row = {
      hp: game.h.hp, foe: game.enemies[0].hp, target: game.h.angle, yaw: hero.rotation.y,
      clock: view.t, belt: pos(rig.mantle), hilt: pos(rig.hilt), shield: pos(rig.buckler),
    };
    if (!Object.values(row).flat().every(Number.isFinite)) throw Error("bad joint at " + tick);
    rows.push(row);
  }
  const error = view.gl.getContext().getError();
  if (error) throw Error("WebGL " + error);
  return { rows, contacts };
}

function move(rows, i, key) {
  return Math.hypot(...rows[i][key].map((x, j) => x - rows[i - 1][key][j]));
}
function turn(a, b) {
  return Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
}

async function checkMotion({ open, context, check }) {
  await context.route("**/js/frost/play.js", (route) => route.fulfill({ contentType: "text/javascript", body: "" }));
  await context.addInitScript(() => {
    let seed = 138816;
    Math.random = () => ((seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296);
  });
  for (const [name, scene] of Object.entries(path)) {
    const page = await open();
    const { rows, contacts } = await page.evaluate(rehearse, scene);
    check();
    if (name === "turn") {
      assert.deepEqual(contacts, [115, 147, 183]);
      assert.deepEqual(contacts.map((i) => rows[i - 1].foe - rows[i].foe), [20, 20, 39]);
      assert.ok(turn(rows[68].target, rows[67].target) > 3.13, "missed about-face");
      let peak = 0;
      for (let i = 38; i <= 97; i++) {
        peak = Math.max(peak, turn(rows[i].yaw, rows[i - 1].yaw));
        assert.ok(move(rows, i, "hilt") < 0.52, "weapon snapped during a turn");
        assert.ok(move(rows, i, "shield") < 0.51, "shield snapped during a turn");
      }
      assert.ok(peak < 0.45 && turn(rows[97].target, rows[97].yaw) < 0.005);
      for (const i of [143, 176]) {
        let preparation = 0;
        for (let j = i - 12; j < i; j++) preparation += move(rows, j, "hilt");
        assert.ok(preparation > 0.067 && preparation < 0.56, "stopped in neutral between cuts");
      }
      assert.ok(move(rows, 143, "hilt") < 0.15 && move(rows, 143, "shield") < 0.42);
      for (const i of [185, 186]) {
        assert.equal(rows[i].clock, rows[i - 1].clock);
        for (const limb of ["belt", "hilt", "shield"])
          assert.ok(move(rows, i, limb) < 1e-6, "advanced in hit stop");
      }
      console.log("Turn degrees", peak * 180 / Math.PI, "return grip travel", move(rows, 143, "hilt"));
    } else if (scene.weapon != null) {
      const first = scene.cuts[0], id = scene.weapon, at = [31, 32, 34][id];
      assert.deepEqual(contacts, [at]);
      assert.equal(rows[at - 1].foe - rows[at].foe, [20, 22, 26][id]);
      assert.ok(turn(rows[first].target, rows[first - 1].target) > 3.13);
      let peak = 0;
      for (let i = first; i <= at; i++) {
        peak = Math.max(peak, turn(rows[i].yaw, rows[i - 1].yaw));
        assert.ok(move(rows, i, "hilt") < 0.79 && move(rows, i, "shield") < 0.57);
      }
      assert.ok(peak < [0.91, 0.71, 0.56][id], "snapped into attack");
      assert.equal(rows[at].target, rows[at].yaw, "late blade on impact");
      console.log("Turn into strike", id, "peak degrees", peak * 180 / Math.PI);
    } else if (name === "dodge") {
      assert.deepEqual(contacts, [117]);
      assert.ok(turn(rows[49].target, rows[48].target) > 3.13);
      for (let i = 49; i <= 60; i++) {
        assert.ok(turn(rows[i].yaw, rows[i - 1].yaw) < 0.58);
        assert.ok(move(rows, i, "shield") < 1.05);
      }
      assert.ok(move(rows, 49, "shield") < 0.68);
    } else {
      assert.deepEqual(contacts, [116]);
      assert.equal(rows[115].hp - rows[116].hp, 10);
      const y = (i) => rows[i].belt[1];
      assert.ok(move(rows, 116, "belt") < 0.005, "chest moved before the blow landed");
      assert.ok(y(121) + 0.1 < y(116) && y(121) < y(118), "did not take weight on the knee");
      assert.ok(Math.abs(y(135) - y(116)) < 0.025, "failed to recover");
    }
    console.log("PASS", name, rows.length, "samples, hit frames", contacts);
    await page.close();
  }
}

desktop("momentum", checkMotion, { width: 672, height: 648, timeout: 180000 })
  .catch((e) => { console.error(e); process.exitCode = 1; });
