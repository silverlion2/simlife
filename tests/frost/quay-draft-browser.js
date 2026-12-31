"use strict";
// Run with --source to use the active manifest. All travel and editing use
// the shipped controls. Read the live camera only to pick an empty lot.
const assert = require("node:assert/strict");
const desktop = require("./pc-fixture");
const F = require("../../js/frost/model");
const B = require("../../js/frost/borough");
const R = require("../../js/frost/requisition");
const { market } = require("./breadline-run");
const wide = process.argv.includes("--wide");
const width = wide ? 1536 : 960, height = wide ? 864 : 540;

desktop("quay-draft" + (wide ? "-wide" : ""), async ({ context, open, key, origin, ready, shot, saved, act, check }) => {
  const g = market(), s = g.s, now = Date.now();
  assert(g.setRoute(1));
  s.paused = true;
  s.sound = false;
  s.time = now;
  assert.deepEqual(F.load(JSON.stringify(s), now), s);
  const bill = B.quote(s, B.settlement()), order = R.plan(g, bill.payment);
  assert.equal(order.status, "send");
  assert.equal(order.forecast.count, 5);
  const p = await open(context, "empty");
  await p.clock.setFixedTime(now);
  await p.evaluate(({ s, key, mode }) => {
    localStorage.setItem(key, JSON.stringify(s));
    localStorage.setItem("frost.quality", mode);
  }, { s, key, mode: wide ? "fine" : "fast" });
  const press = (code) => p.keyboard.press(code);
  const use = (id) => p.locator('#southHud [data-sq="' + id + '"]:visible').first().click();
  const see = (id) => p.waitForSelector('#southHud [data-name="' + id + '"]');
  async function arrive() {
    await ready(p);
    await p.evaluate(() => {
      const draw = FrostSouth.draw;
      FrostSouth.draw = (v, dt) => {
        draw(v, dt);
        window.draftView = v;
      };
    });
    await press("F6");
    await p.waitForFunction(() => !!window.draftView?.south?.net);
    check();
    console.log("Opened south desk", width, height);
  }
  const read = () => p.evaluate(() => {
    const v = window.draftView, d = v.south, g = v.game, s = g.s;
    const box = document.querySelector("#southHud .sq-cardbox"), bad = [];
    if (box) {
      const rect = box.getBoundingClientRect();
      if (rect.top < -1 || rect.bottom > innerHeight + 1 || rect.left < -1 || rect.right > innerWidth + 1)
        bad.push(["panel", rect.top, rect.bottom, rect.left, rect.right]);
      for (const el of box.querySelectorAll("main,header,footer,.sq-pair,.sq-draft-summary,button")) {
        if (el.scrollWidth > el.clientWidth + 1 ||
          (["resume", "leave", "dropDraft", "replaceDraft"].includes(d.dialog) &&
            el.scrollHeight > el.clientHeight + 1)) {
          bad.push([el.tagName, el.className, el.scrollWidth, el.clientWidth, el.scrollHeight, el.clientHeight]);
        }
      }
    }
    return {
      bad, dialog: box?.dataset.name || "", text: box?.innerText, staged: d?.history.length,
      redo: d?.futureOps.length, changed: d?.q.changed, stamp: d?.q.stamp, afford: d?.q.afford,
      stock: s.stock, saved: FrostQuayDraft.available(g), south: s.civic.south?.revision,
      inTown: g.town, laps: s.laps, day: s.civic.day, drawing: FrostSouth.designing(d),
    };
  });
  async function record(name, modal) {
    await see(modal);
    await p.mouse.move(6, 6);
    const state = await read();
    assert.equal(state.dialog, modal);
    assert.deepEqual(state.bad, []);
    await shot(p, name);
    return state;
  }
  async function street() {
    await use("place:0");
    const spot = await p.evaluate(() => {
      const d = window.draftView.south;
      for (const i of FrostBorough.ground) {
        if (d.net.cells[i]) continue;
        const f = FrostBorough.point(i), q = Art.survey.project(d, f.x, f.z);
        if (document.elementFromPoint(q.x, q.y) === d.view.gl.domElement &&
          Art.survey.lot(d, q.x, q.y) === i) return q;
      }
      throw Error("No visible empty lot");
    });
    await p.mouse.click(spot.x, spot.y);
  }
  await p.goto(origin);
  await arrive();
  await use("village");
  const first = await read();
  assert.equal(first.staged, 1);
  await street();
  const extra = await read();
  assert.equal(extra.staged, 2);
  await press("Control+z");
  await press("Enter");
  assert(!(await record("short", "confirm")).afford);
  await press("r");
  await press("Enter");
  const orderCard = await record("dispatch", "supply");
  assert.equal(orderCard.redo, 1);
  assert.match(orderCard.text, /依路书续行/);
  await use("stash");
  await p.waitForSelector("#southHud", { state: "hidden" });
  assert((await read()).saved);
  const sent = await saved(p);
  assert.deepEqual(sent.stock, s.stock);
  assert(sent.company.itinerary && !sent.civic.south);
  await press("m");
  await act(p, "enter:0");
  await ready(p);
  await p.waitForSelector("#autoBattle");
  assert(!(await read()).inTown);
  const end = now + order.forecast.seconds * 1000 + 1;
  await p.clock.setFixedTime(end);
  await p.waitForFunction((t) => window.draftView.game.s.time >= t, end);
  const away = await read();
  assert.equal(away.laps, 5);
  assert.equal(away.day, 1);
  assert(away.saved && !away.south);
  assert.deepEqual(away.stock, order.forecast.stock);
  await press("t");
  await act(p, "home");
  await ready(p);
  await press("F6");
  const restored = await record("resume", "resume");
  assert.match(restored.text, /物资已齐/);
  assert.match(restored.text, /重做 1 组/);
  assert(!restored.staged && !restored.drawing);
  await press("Escape");
  const deferred = await read();
  assert(!deferred.dialog && !deferred.staged && !deferred.changed && deferred.saved);
  await use("plans");
  await use("resume");
  await use("dropDraft");
  await record("drop", "dropDraft");
  await press("Escape");
  await press("Escape");
  await use("village");
  await press("F6");
  await use("stash");
  await record("replace", "replaceDraft");
  await press("Escape");
  await press("F6");
  await use("discard");
  await press("F6");
  await see("resume");
  await press("Enter");
  const edit = await read();
  assert(!edit.saved && edit.afford && edit.drawing);
  assert.equal(edit.stamp, first.stamp);
  assert.equal(edit.redo, 1);
  await press("Control+y");
  assert.equal((await read()).stamp, extra.stamp);
  await press("Control+z");
  await press("F6");
  const leave = await record("leave", "leave");
  assert.match(leave.text, /重载游戏/);
  await press("Enter");
  await p.waitForSelector("#southHud", { state: "hidden" });
  await press("F6");
  await see("resume");
  await use("restore");
  await press("Enter");
  await see("confirm");
  assert(!(await saved(p)).civic.south);
  await press("Enter");
  const built = await saved(p);
  assert.equal(built.civic.south.revision, 1);
  assert.deepEqual(built.civic.south.tiles, bill.tiles);
  assert.deepEqual(built.stock, order.forecast.stock.map((n, i) => n - bill.payment[i]));
  await street();
  await press("F6");
  await use("stash");
  await p.waitForSelector("#southHud", { state: "hidden" });
  assert((await read()).saved);
  await p.reload();
  await arrive();
  const final = await read();
  assert(!final.saved && !final.dialog && !final.changed);
  assert.deepEqual((await saved(p)).civic.south, built.civic.south);
  assert.deepEqual(final.stock, built.stock);
  console.log("PASS", width, height, "R dispatch, visit dungeon, 5 deliveries, one night, defer, undo, resume, one commit and reload");
}, { width, height, timeout: 180000 }).catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
