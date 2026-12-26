"use strict";
// Exercise the actual award buttons and temporary preview sessions. The only
// path to an item or face save remains the existing explicit confirmation.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const F = require("../../js/frost/model");
const A = require("../../js/frost/arsenal");
const L = require("../../js/frost/livery");
const N = require("../../js/frost/likeness");
const P = require("./homecoming");
const UI = vm.runInNewContext(
  fs.readFileSync(require.resolve("../../js/frost/livery-ui"), "utf8") + "\nFrostLiveryUI",
  {
    Frost: F,
    FrostArsenal: A,
    FrostLivery: L,
    FrostLikeness: N,
    FrostHeraldry: require("../../js/frost/heraldry"),
    document: { activeElement: null, getElementById: () => ({}) },
  },
);
const reload = (s) => F.load(JSON.stringify(s), s.time);
const clear = (g) => {
  assert(g.enter(0));
  assert.equal(P.duel(g, true), "victory");
};
function studio(g, id = 2) {
  const state = { slot: 8, livery: UI.visit(g, id) };
  const log = [];
  const env = {
    title: (name, markup) => log.push(markup),
    detailTools: "",
    btn: (cmd, text, css, off) => `<button data-act="${cmd}" ${off ? "disabled" : ""}>${text}</button>`,
    display() {},
    save: () => log.push("save"),
    say: (message) => log.push(message),
    chime() {},
    content: { scrollTop: 0, querySelectorAll: () => [] },
  };
  let image;
  const view = {
    preview(canvas, lens, gear, flags, angle, crop) {
      image = { lens, gear, look: flags.previewFace, angle, crop };
      this.inspection = { angle: () => 0.3, crop: () => ({ zoom: 2, offset: 0.12 }) };
    },
    dress: () => log.push("dress"),
  };
  return {
    state,
    log,
    click: (cmd, n, tab = 0) => UI.act(g, view, state, tab, cmd, n, env),
    render() {
      UI.menu(g, view, state, env);
      assert(!/undefined|NaN/.test(log.at(-1)));
      return { ...image, text: log.at(-1) };
    },
  };
}
test("only first standard clears can lead to the fitting room and the saga still requires a homecoming", () => {
  const g = P.run(87);
  assert.equal(UI.visit(g, 2), null);
  assert.equal(L.space(g.s, 2), -1);
  clear(g);
  assert.match(UI.gift(g), /rewardStyle:2/);
  assert.equal(UI.visit(g, 2), null);
  assert.equal(L.reward(g), 2);
  g.home();
  assert.deepEqual(L.earned(g.s), [2]);
  for (const id of [0, 1, 3, 6, "2", 2.001, NaN]) assert.equal(UI.visit(g, id), null);
  clear(g);
  assert.equal(UI.gift(g), "");
  const mock = { result: "victory", clears: () => 1, zone: 4, s: g.s };
  assert.match(UI.gift(mock), /蚀日卫冕/);
  assert.doesNotMatch(UI.gift(mock), /rewardStyle/);
  for (const flag of ["prism", "leg", "siege", "caravan", "trail", "practice", "boarding", "vigil", "finale"])
    assert.equal(UI.gift({ ...mock, zone: 0, [flag]: {} }), "", flag);
});
test("view, contrast, open-helm makeup and Back are temporary, including a fully earned campaign", () => {
  const g = P.voyage(3, undefined, undefined, false, true);
  assert.deepEqual(L.earned(g.s), [2, 3, 4, 5, 6]);
  assert(L.save(g, 1, L.sample(1)));
  const original = structuredClone(g.s);
  const { state, click, render, log } = studio(g);
  for (const id of L.earned(g.s)) {
    click("dressExhibit", id);
    click("dressLens", 0);
    const shot = render();
    assert.equal(shot.look.helm, 0);
    assert.equal(A.profile(shot.gear[0]).skin, A.profile(g.s.equip[0]).skin);
    assert.match(shot.text, new RegExp(L.recipes[id].name));
    click("dressLens", 1);
    const rear = render();
    assert.equal(rear.angle, Math.PI);
    assert.equal(L.detail(rear.gear[8]).hem, id + 1);
    click("dressNow");
    const originalRear = render();
    assert.equal(originalRear.angle, 0.3);
    assert.equal(originalRear.crop.zoom, 2);
    assert.equal(L.detail(originalRear.gear[8]).hem, 2);
    click("dressEdit");
    assert(state.livery.scene.compare);
    click("dressLens", 2);
    const face = render();
    assert(face.lens.portrait);
    assert.equal(face.look.helm, 2);
    assert.equal(face.look.paint, id);
    click("dressExhibit", -1);
    click("dressExhibit", "2");
    click("dressSave");
    click("dressPage", 2);
    assert.equal(state.livery.scene.id, id);
    click("dressNow");
    assert.equal(render().look.paint, 0);
    click("dressPaint");
    assert(state.livery.scene.compare);
  }
  click("dressBack");
  assert.equal(state.livery, null);
  assert(!log.includes("save"));
  assert.deepEqual(g.s, original);
  assert.deepEqual(reload(g.s), original);
});
test("the face editor receives only a paint draft, retains the actual helm and allows cancel or explicit save", () => {
  const g = P.run(87);
  clear(g);
  g.home();
  const original = structuredClone(g.s);
  for (const save of [false, true]) {
    const { state, click } = studio(g);
    click("dressLens", 2);
    click("dressPaint");
    const u = state.likeness;
    assert(!state.livery && u.peek);
    assert.equal(u.page, 3);
    assert.equal(u.draft.helm, 0);
    assert.equal(u.draft.paint, 2);
    assert.deepEqual(g.s, original);
    if (save) assert(N.commit(g, u));
    else assert(N.cancel(u));
    assert(!N.commit(g, u));
  }
  assert.equal(N.read(g.s).paint, 2);
  assert.equal(N.read(g.s).helm, 0);
  assert.deepEqual(reload(g.s), g.s);
  delete g.s.kits.likeness;
  assert.deepEqual(g.s, original);
});
test("award editing reuses duplicates or empty pages and never silently replaces a filled one", () => {
  const g = P.run(87);
  clear(g);
  g.home();
  const s = g.s;
  assert(L.save(g, 0, L.sample(0)));
  assert(L.save(g, 2, L.sample(1), false));
  assert.equal(L.space(s, 2), 1);
  const { state, click, log } = studio(g);
  click("dressEdit");
  assert.equal(state.livery.at, 1);
  assert(L.same(state.livery.draft, L.sample(2)));
  assert.equal(L.page(s, 1), null);
  click("dressAlbum");
  assert(!state.livery.scene);
  click("dressKeep");
  assert.equal(L.space(s, 2), 1);
  assert.equal(L.index(s), 0);
  assert(L.same(L.page(s, 1), L.sample(2)));
  const old = state.livery;
  click("dressAlbum");
  assert(state.livery.scene);
  click("dressBack");
  assert.equal(state.livery, old);
  assert(log.includes("save"));
  assert(!log.includes("dress"));
  assert(L.save(g, 1, L.actual(s, "水手"), false, L.page(s, 1)));
  const full = structuredClone(s);
  const fill = studio(g);
  fill.click("dressEdit");
  fill.click("dressSave");
  assert.equal(fill.state.livery.ask.cmd, "dressSave");
  assert.deepEqual(s, full);
  fill.click("dressCancel");
  fill.click("dressSave");
  assert(L.save(g, 1, L.actual(s, "已修改"), false, L.page(s, 1)));
  fill.click("dressYes");
  assert.equal(L.page(s, 1).name, "已修改");
  assert.equal(L.index(s), 0);
  assert.deepEqual(reload(s), s);
});
