"use strict";
// Exercise the shipped wardrobe and swing sampler without a renderer.
// refit-browser.js covers the actual C key, loupe, lighting and exports.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const F = require("../../js/frost/model");
const A = require("../../js/frost/arsenal");
const B = require("../../js/frost/ballistics");
const D = require("../../js/frost/fencing");
const M = require("../../js/frost/melee");
const L = require("../../js/frost/livery");
const N = require("../../js/frost/likeness");
const W = require("../../js/frost/bastion");
const P = require("./homecoming");
const canvas = { id: "mannequin" };
const context = vm.createContext({
  Frost: F,
  FrostArsenal: A,
  FrostBallistics: B,
  FrostFencing: D,
  FrostSparring: require("../../js/frost/sparring"),
  FrostSparringStage: {},
  FrostMelee: M,
  FrostLivery: L,
  FrostLikeness: N,
  FrostKits: require("../../js/frost/kits"),
  FrostHeritage: require("../../js/frost/heritage"),
  FrostBrace: require("../../js/frost/brace"),
  FrostHallmark: require("../../js/frost/hallmark"),
  FrostLoom: { entry: () => "" },
  FrostReliquary: { shortcut: () => "" },
  document: { querySelector: (sel) => (sel === "#mannequin" ? canvas : null), querySelectorAll: () => [] },
});
for (const name of ["hallmark-ui", "soulbook", "likeness-ui", "livery-ui", "locker", "loot", "armory", "sparring-ui"]) {
  const file = path.resolve(__dirname, "../../js/frost", name + ".js");
  vm.runInContext(fs.readFileSync(file, "utf8"), context, { filename: file });
}
const U = vm.runInContext("FrostArmory", context);
const near = (a, b) => assert(Math.abs(a - b) < 1e-8, a + " != " + b);

function studio(g) {
  const saved = JSON.stringify(g.s);
  const items = g.s.equip.slice();
  const u = U.state();
  let html;
  const view = {
    preview(target, mode, gear, tide, angle, crop) {
      assert.equal(target, canvas);
      assert.notEqual(gear, g.s.equip, "the renderer would reapply the active outfit");
      assert.equal(tide, g.s.tide);
      let yaw = angle ?? U.facing(A.profile(gear[0]).skin);
      this.inspection = {
        gear,
        mode,
        onRack: !mode,
        turn: (d) => (yaw += d),
        crop: () => ({ angle: yaw, zoom: crop?.zoom ?? 1, offset: crop?.offset ?? 0 }),
        replay(sample, span) {
          this.animation = { sample, span };
        },
      };
    },
  };
  const tools = {
    btn: (id, label, cls, off) =>
      '<button data-act="' + id + '" class="' + cls + '"' + (off ? " disabled" : "") + ">" + label + "</button>",
    detailTools: "",
    title(name, panel) {
      html = panel;
      view.inspection = null;
    },
  };
  function unchanged() {
    assert(JSON.stringify(g.s) === saved, "a preview changed the live save");
    items.forEach((item, i) => assert.strictEqual(g.s.equip[i], item));
  }
  function draw() {
    U.panel(g, view, u, 0, 0, -1, 0, tools);
    unchanged();
    assert.equal(html.match(/data-act="spar"/g)?.length, 1);
    return { html, pose: view.inspection };
  }
  return { u, view, draw, unchanged };
}

function dressed() {
  const g = P.run(3);
  assert(L.save(g, 0, L.sample(1)));
  const face = N.open(g);
  assert(N.change(face, { helm: 2 }));
  assert(N.commit(g, face));
  return g;
}

function compare(studio, g, expected, before) {
  const { u } = studio;
  u.compareFit = before ? u.style : null;
  const { html, pose } = studio.draw();
  const side = before ? "原装" : "试穿";
  assert.strictEqual(pose.fitDraft, u.style);
  assert.equal(pose.fitSide, side);
  assert(html.includes('aria-live="polite">' + side + "</span>"));
  assert(html.includes('aria-label="看' + (before ? "试穿" : "原装") + '"'));
  assert.equal(html.includes('data-act="resumeFit"'), before);
  assert.equal(html.includes('data-act="applyFit"'), !before);
  assert.equal(pose.mode?.part, u.focus ? u.slot : undefined);
  const gear = expected.s.equip;
  const visual = u.original ? gear : L.wear(expected.s, gear, L.active(expected.s), u.slot);
  assert.deepEqual(pose.gear, visual);
  pose.gear.forEach((p, i) => assert.deepEqual(L.detail(p), L.detail(visual[i])));
  const piece = gear[u.slot];
  const dossier = html.split('class="gear-heading">')[1].split("</div>")[0];
  assert(dossier.includes(F.gearName(piece)));
  assert(dossier.includes(U.icon(piece, g.s.tide)));
  const proposal = html.split('class="alter">')[1];
  assert(proposal.includes(A.dyes[u.style.dye][0]));
  assert(proposal.includes(A.surface(u.slot)[u.style.polish][0]));
  // Compare to a second character actually wearing this side, including
  // the applied weapon timing. Never use the projected dyes for combat.
  const stat = expected.attributes;
  const dps = A.estimate(stat, D.preview(expected.s)).dps;
  const row = html.split('class="quick-stats"')[1].split("</div></div>")[0];
  const values = [...row.matchAll(/<strong>([^<]+)<\/strong>/g)].map((m) => m[1]);
  const crit = Number((stat.crit * 100).toFixed(2)) + "%";
  assert.deepEqual(values, [stat.attack, stat.hp, stat.armor, crit, dps].map(String));
  assert.equal(pose.trial.id, D.weapon(expected.s));
  near(pose.trial.interval, expected.cooldown(0));
  if (!u.focus) assert(html.includes(B.ranged(pose.trial.id) ? "试射武器" : "试挥武器"));
  return pose;
}

test("all twelve refits compare the real part under an outfit in both full and close views", () => {
  for (const g of [P.run(3), dressed()]) {
    const room = studio(g);
    const { u } = room;
    assert.equal(g.s.equip.length, 12);
    for (const [slot, piece] of g.s.equip.entries()) {
      u.slot = slot;
      u.style = null;
      const clean = room.draw();
      assert(!clean.html.includes("fitCompare"));
      assert.equal(u.compareFit, null);
      assert.deepEqual(clean.pose.gear, L.wear(g.s));
      const { skin, dye, polish } = A.profile(piece);
      u.style = { skin, dye, polish };
      const same = room.draw();
      assert(!same.pose.fitDraft);
      assert(same.html === clean.html, "re-selecting an existing style must keep the outfit toggle");
      assert.deepEqual(same.pose.gear, clean.pose.gear);
      const copy = P.run(3, structuredClone(g.s));
      u.style = { skin: 2, dye: 6, polish: 4 };
      assert(A.refit(copy, slot, 2, 6, 4));
      for (const focus of [false, true]) {
        u.focus = focus;
        const trial = compare(room, g, copy, false);
        const crop = { angle: -1.73, zoom: 1.75, offset: 0.195 };
        trial.crop = () => crop;
        const original = compare(room, g, g, true);
        assert.deepEqual(original.crop(), crop);
        assert.deepEqual(compare(room, g, copy, false).crop(), crop);
        compare(room, g, g, true);
      }
      // Editing a field on the original must reveal the new proposal,
      // even though this slot's previous draft had been compared.
      u.style = { ...u.style, dye: 5 };
      const changed = room.draw();
      assert.equal(changed.pose.fitSide, "试穿");
      assert.equal(u.compareFit, null);
      assert.equal(A.profile(changed.pose.gear[slot]).dye, 5);
      if (slot === 4 && L.active(g.s)) {
        assert.equal(N.read(g.s).helm, 2);
        assert.equal(changed.pose.mode.part, 4);
        assert.match(changed.html, /已隐藏头盔/);
      }
      u.compareFit = u.style;
      u.focus = false;
    }
  }
});

test("reverting the last changed field restores the selected outfit view and its real title", () => {
  const g = dressed();
  const room = studio(g);
  const { u } = room;
  u.slot = 1;
  const copy = P.run(3, structuredClone(g.s));
  assert(A.refit(copy, 1, 1, 0, 0));
  const name = (html) => html.split('class="level-banner">')[1].split("</div>")[0];
  for (const original of [false, true]) {
    u.original = original;
    u.style = null;
    const clean = room.draw();
    const heading = name(clean.html);
    assert(heading.includes(original ? "骑士胸甲" : "巡林锁甲"));
    assert(heading.includes(original ? "实装 · 恢复造型" : "常驻 · 对照实装"));
    u.style = { skin: 1, dye: 0, polish: 0 };
    compare(room, g, copy, false);
    compare(room, g, g, true);
    u.style = { ...u.style, skin: 0 };
    const restored = room.draw();
    assert.equal(u.compareFit, null);
    assert.equal(u.original, original);
    assert.equal(name(restored.html), heading);
    assert.deepEqual(restored.pose.gear, clean.pose.gear);
  }
});

test("cloak entry turns once and keeps a manual angle through recolouring, comparison and exit", () => {
  const { draw, u } = studio(dressed());
  const front = draw().pose;
  front.turn(-0.31);
  u.slot = 8;
  const back = draw().pose;
  near(back.crop().angle, front.crop().angle + Math.PI);
  back.turn(0.37);
  const manual = back.crop().angle;
  u.style = { dye: 6 };
  near(draw().pose.crop().angle, manual);
  u.compareFit = u.style;
  near(draw().pose.crop().angle, manual);
  u.style = { ...u.style, polish: 4 };
  near(draw().pose.crop().angle, manual);
  u.slot = 1;
  u.style = null;
  near(draw().pose.crop().angle, manual - Math.PI);
  near(draw().pose.crop().angle, manual - Math.PI);
});

let harbour;
function firstWin() {
  if (!harbour) {
    const g = dressed();
    assert(g.enter(0));
    assert.equal(P.duel(g, true), "victory");
    g.home();
    harbour = F.load(JSON.stringify(g.s), g.s.time);
  }
  return P.run(3, structuredClone(harbour));
}

test("all seven trial forms replay three attacks at their real equipped cadence", () => {
  const g = firstWin();
  assert(A.temper(g, 0, "weight", 4));
  const room = studio(g);
  for (const skin of A.names[0].keys()) {
    const copy = P.run(3, structuredClone(g.s));
    room.u.style = { skin, dye: 6, polish: 4 };
    assert(A.refit(copy, 0, skin, 6, 4));
    for (const before of [false, true]) {
      const equipped = before ? g : copy;
      const pose = compare(room, g, equipped, before);
      U.cut(room.view);
      const { sample, span } = pose.animation;
      const id = D.weapon(equipped.s);
      const dt = equipped.cooldown(0);
      const beat = equipped.attributes.balance.beat;
      const starts = [];
      // Infer each attack's start from its first live sample. Idle lead-in
      // and settling time vary between grips and are not part of cooldown.
      for (let t = 0; t < span; t += 0.01) {
        const { cut, action, combo } = sample(t / span);
        if (!(action || cut) || starts[combo] !== undefined) continue;
        if (B.ranged(id)) {
          assert.equal(action.id, id);
          starts[combo] = t - action.drawing * B.drawTime(id, beat);
        } else {
          const swing = M.timeline(id, combo, dt, D.preview(equipped.s).spread, beat);
          assert.equal(cut.id, id);
          near(cut.life, swing.life);
          near(cut.wind, swing.wind);
          starts[combo] = t - cut.age;
        }
      }
      assert.equal(starts.length, 3);
      near(starts[1] - starts[0], dt);
      near(starts[2] - starts[1], dt);
      room.unchanged();
    }
  }
});

test("dungeon and active harbour batteries allow trials but never physical changes", () => {
  for (const zone of [0, W.zone]) {
    const g = firstWin();
    if (zone === W.zone) assert(g.upgrade(g.s.buildings[0]));
    assert(g.enter(zone));
    if (zone === W.zone) assert(g.siege.gates.length);
    const room = studio(g);
    room.u.style = { skin: 3, dye: 6, polish: 4 };
    const trial = room.draw();
    assert.match(trial.html, /data-act="applyFit"[^>]*disabled/);
    assert.match(trial.html, /回到霜港后保存/);
    assert.equal(trial.pose.trial.id, 3);
    assert(!A.refit(g, 0, 3, 6, 4));
    compare(room, g, g, true);
    room.unchanged();
  }
});
