"use strict";
// A campaign with one real sailing qualification. Neither the clock scrubber
// nor the temporary cast may write anything to the stored company or voyage.
const assert = require("node:assert/strict");
const F = require("../../js/frost/model");
const Q = require("../../js/frost/company");
const B = require("../../js/frost/ballads");
const S = require("../../js/frost/seaway");
const { profile } = require("./atelier-browser");
const desktop = require("./pc-fixture");

async function verify({ context, key, origin, open, ready, act, saved, shot, check }) {
  const p = await open(context, "empty");
  const g = new F.World(profile()),
    s = g.s;
  s.paused = false;
  for (const [i, count] of [3, 1, 2, 1].entries())
    for (let k = 0; k < count; k++) assert(Q.train(g, "banner", i, k));
  assert(Q.choose(g, "banner", 0));
  // This city starts with an active textile mill. Feed it local flax.
  const rounds = 30;
  assert.equal(g.advance(s.time + Math.ceil(g.period * 1000 * rounds)), rounds);
  assert(Q.loom(s, 0, Q.tie(2, 2)).ready);
  // Move to a real fifth battle on the active route. Keep saved data
  // untouched while the theatre ticks, then settle over the live panel.
  const n = (14 - (s.laps % 10)) % 10;
  if (n) g.advance(s.time + Math.ceil(g.period * 1000 * (n - s.tick)));
  g.advance(s.time + Math.ceil(g.period * 1000 * (0.31 - s.tick)));
  assert.equal(s.laps % 10, 4);
  let now = Date.now();
  s.time = now;
  assert.deepEqual(F.load(JSON.stringify(s), now), s);
  await p.clock.setFixedTime(now);
  await p.evaluate(({ key, s }) => localStorage.setItem(key, JSON.stringify(s)), { key, s });
  await p.goto(origin);
  await ready(p);
  const button = (id) => p.locator('[data-story="' + id + '"]');
  const click = (id) => button(id).click();
  const press = (k) => p.keyboard.press(k);
  const frames = () =>
    p.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))));
  const book = p.locator("#ballad");
  const stage = p.locator("#balladStage");
  const line = p.locator(".story-sub"),
    crew = p.locator(".story-crew");
  const slider = p.locator(".story-scrub input");
  const play = async (on) => {
    if ((await book.getAttribute("data-playing")) !== String(on)) await click("play");
    assert.equal(await book.getAttribute("data-playing"), String(on));
  };
  const fits = async () => {
    const over = await p
      .locator("#content")
      .evaluate((el) => [el.scrollWidth - el.clientWidth, el.scrollHeight - el.clientHeight]);
    assert(over[0] <= 1 && over[1] <= 1, "Unintended scrolling: " + over.join(", "));
  };
  const card = async () => {
    const hash = await stage.evaluate((c) => {
      const px = c.getContext("2d").getImageData(0, 0, c.width, c.height).data;
      let h = 0;
      for (let i = 0; i < px.length; i += 172) h = Math.imul(31, h) + px[i] + 7 * px[i + 1] + 51 * px[i + 2];
      return h;
    });
    assert(hash);
    return hash;
  };
  const compare = async () => {
    const current = await saved(p);
    for (const key of ["stock", "laps", "company", "quarry", "tide", "pilot", "buildings", "folios"])
      assert.deepEqual(current[key], s[key], key + " remains synchronized");
    check();
  };

  await press("p");
  await p.waitForSelector('#partyStage[data-captain="' + B.books[0].name + '"]');
  await frames();
  await shot(p, "living-captain");
  await act(p, "camp");
  await act(p, "campTab:4");
  await book.waitFor();
  await play(false);
  await fits();
  await p.waitForFunction(() => !!document.querySelector("#balladStage").dataset.captain);
  await stage.focus();
  await press("Home");
  await press("Space");
  await p.waitForFunction(() => Number(document.querySelector(".story-scrub input").value) > 0.25);
  await press("Space");
  assert.equal(await book.getAttribute("data-playing"), "false");
  await press("End");
  assert.equal(Number(await slider.inputValue()), B.duration);
  await press("ArrowLeft");
  assert.equal(Number(await slider.inputValue()), 20);
  const before = await card();
  await press("ArrowLeft");
  assert.notEqual(await card(), before);
  await press("ArrowRight");
  assert.equal(await card(), before);
  await shot(p, "captain-finale");
  await click("loop");
  assert.equal(await button("loop").getAttribute("aria-pressed"), "true");
  await click("loop");
  await click("order-2");
  assert.equal(Number(await slider.inputValue()), B.chapter(s, 0).script[4].at);
  await press("End");
  assert((await line.innerText()).includes(B.books[0].orders[2][2]));
  await play(false);
  await fits();
  await click("cast-1");
  assert((await line.innerText()).includes(Q.party[4].name));
  assert((await crew.innerText()).includes("24 秒"));
  await click("cast-0");
  await click("cast-2");
  assert.equal(await book.getAttribute("data-playing"), "false");
  for (let i = 1; i < 4; i++) {
    await click("route-" + i);
    await play(false);
    assert.equal(await stage.getAttribute("data-captain"), B.books[i].name);
    assert((await crew.innerText()).includes(S.calls[i].skill));
    await press("End");
    assert((await line.innerText()).includes(B.books[i].orders[2][2]));
    await fits();
  }
  assert((await crew.innerText()).includes("19 秒"));
  await click("end");
  await play(false);
  const box = await slider.boundingBox();
  assert(box);
  await p.mouse.click(box.x + box.width * 0.915, box.y + box.height * 0.5);
  assert(Number(await slider.inputValue()) > 19);
  const position = await slider.inputValue(),
    frozen = await card();
  await shot(p, "trial-crabs");
  now += Math.ceil(g.period * 1000 * 2.1);
  const added = g.advance(now);
  assert(added >= 1);
  await p.clock.setFixedTime(now);
  await frames();
  await frames();
  assert.equal(await slider.inputValue(), position);
  assert.equal(await card(), frozen);
  assert.equal(await book.getAttribute("data-playing"), "false");
  await click("restore");
  assert(await button("restore").isDisabled());
  await p.setViewportSize({ width: 1440, height: 900 });
  await fits();
  await click("route-2");
  await play(false);
  await press("Home");
  for (let i = 0; i < 4; i++) await press("ArrowRight");
  await shot(p, "star-chart");
  await press("Escape");
  await p.waitForSelector("#partyStage");
  await press("Escape");
  await p.waitForSelector("#window", { state: "hidden" });
  await compare();
  await press("p");
  await act(p, "camp");
  if (!(await book.count())) await act(p, "campTab:4");
  await book.waitFor();
  assert(await button("restore").isDisabled());
  await act(p, "campTab:3");
  await p.setViewportSize({ width: 960, height: 600 });
  const rack = p.locator(".camp-loom");
  const choose = (region, code) => p.locator(region + ' [data-act="campSample:0,' + code + '"]').click();
  const apply = async (code, restore = false) => {
    const q = Q.loom(s, 0, code);
    assert(q.ready);
    await p.locator((restore ? ".loom-figure" : ".loom-desk") + ' [data-act^="campWeave:"]').click();
    assert(Q.stitch(g, 0, code, q.stamp));
    assert.equal(await rack.getAttribute("data-current"), String(code));
    await compare();
  };
  await choose(".loom-donors", 9);
  await choose(".loom-count", 10);
  await fits();
  await compare();
  await shot(p, "split-preview");
  await apply(10);
  await fits();
  await shot(p, "star-pine");
  await act(p, "party");
  await p.waitForSelector('#partyStage[data-weave="10"]');
  await shot(p, "standard-bearer");
  await press("Escape");
  await p.waitForSelector('#mini[data-weave="10"]');
  await p.setViewportSize({ width: 1366, height: 768 });
  await frames();
  await shot(p, "standard-rally");
  await press("p");
  await act(p, "camp");
  await act(p, "campTab:3");
  await apply(0, true);
  await choose(".loom-donors", 9);
  await apply(9);
  await act(p, "campRaise:-1");
  assert(Q.choose(g, "banner", -1));
  await act(p, "campRaise:0");
  assert(Q.choose(g, "banner", 0));
  await act(p, "party");
  await press("Escape");
  await compare();
}
if (require.main === module)
  desktop("ballads", verify, { width: 960, height: 600, timeout: 50000 }).catch((e) => {
    console.error(e);
    process.exitCode = 1;
  });
