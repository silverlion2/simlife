"use strict";
// Desktop input, the actual studio, the local save and the deployed cloth.
// The texture checks use separate short-lived models outside the live scene.
const assert = require("node:assert/strict");
const desktop = require("./pc-fixture");
const F = require("../../js/frost/model");
const W = require("../../js/frost/stitch");
const R = require("../../js/frost/road-silk");

function surfaces(s) {
  const A = FrostFlagstaffArt;
  function cloth(group) {
    const { map } = group.getObjectByName("Hunt cloth").material;
    return map.image.getContext("2d").getImageData(0, 0, 384, 512).data;
  }
  function take(i, stitch) {
    const group = A.banner({ ...s, stitch }, i);
    const data = cloth(group);
    Art.release(group);
    return data;
  }
  const same = (a, b) => a.every((v, i) => v === b[i]);
  const one = { ...s.stitch, dots: FrostStitch.blank };
  const next = { ...one, dots: "7" + one.dots.slice(1) };
  const fields = [];
  for (const i of [-1, 0, 1, 2]) {
    if (!same(take(i, undefined), take(i, { ...s.stitch, on: false })))
      throw Error("legacy texture changed");
    const bare = take(i, one),
      corner = take(i, next);
    if (same(bare, corner) || same(bare, take(i, s.stitch))) throw Error("missing custom thread");
    for (let j = 0; j < bare.length; j++)
      if (bare[j] !== corner[j]) {
        const px = j >> 2;
        if (px % 384 < 67 || px % 384 >= 77 || Math.floor(px / 384) < 53 || Math.floor(px / 384) >= 63)
          throw Error("one cell spread beyond its own cloth square");
      }
    // The lower medallion must remain distinguishable at full coverage.
    const pixels = take(i, { ...one, dots: "1".repeat(625) });
    const badge = pixels.slice(320 * 384 * 4, 380 * 384 * 4);
    if (fields.some((other) => same(other, badge))) throw Error("indistinguishable field");
    fields.push(badge);
  }
  const v = {
    game: { town: true, s },
    scene: new Art.T.Scene(),
    gl: { shadowMap: {} },
    t: 0,
    software: true,
    surfaces: new Map(),
  };
  A.install(v);
  const old = v.flagstaff;
  if (!same(cloth(old), take(-1, s.stitch))) throw Error("town and preview differ");
  v.surfaces.set("planA", 1);
  A.install(v);
  if (old !== v.flagstaff || !v.surfaces.has("planA")) throw Error("needless rebake");
  s.stitch.dots = next.dots;
  A.install(v);
  if (old === v.flagstaff || v.surfaces.has("planA") || !same(cloth(v.flagstaff), take(-1, next)))
    throw Error("stale town weave");
  Art.release(v.flagstaff);
}

async function verify({ context, key, origin, open, ready, saved, shot, check }) {
  const s = F.initial(Date.now());
  s.sound = false;
  // One completed region, five partial routes. Only the ordinary
  // discovery record crosses the save boundary.
  const region = 4;
  const traveller = new F.World(s);
  assert(traveller.roam());
  for (const places of R.places) {
    for (const place of places.slice(0, Math.ceil(places.length / 3))) R.discover(traveller, place);
  }
  assert.equal(R.take(s, region), null);
  for (const place of R.places[region]) R.discover(traveller, place);
  assert.equal(R.take(s, region), R.patterns[region]);
  assert(require("../../js/frost/outlands").leave(traveller));
  delete s.stitch;
  const p = await open(context, "empty");
  await p.clock.setFixedTime(s.time);
  await p.evaluate(
    ({ key, s }) => {
      localStorage.setItem(key, JSON.stringify(s));
      localStorage.setItem("frost.quality", "fast");
    },
    { key, s }
  );
  await p.goto(origin);
  await ready(p);
  const press = (key) => p.keyboard.press(key);
  const button = (name) => p.locator('#content button[data-act="' + name + '"]:visible').first();
  const click = (name) => button(name).click();
  const selected = async (name) =>
    assert.equal(await button(name).getAttribute("aria-pressed"), "true", name);
  const inspect = async (name) => {
    const problems = await p
      .locator(
        ".stitch-room button:visible,#content,#mannequin,#stitchCanvas:visible,.stitch-dialog[open],.stitch-atlas:visible"
      )
      .evaluateAll((list) =>
        list.flatMap((el) => {
          const r = el.getBoundingClientRect();
          return r.x < 0 ||
            r.y < 0 ||
            r.right > innerWidth + 1 ||
            r.bottom > innerHeight + 1 ||
            r.width < 24 ||
            r.height < 24 ||
            el.scrollWidth > el.clientWidth + 1 ||
            el.scrollHeight > el.clientHeight + 1
            ? [el.id || el.dataset.act || el.className]
            : [];
        })
      );
    assert.deepEqual(problems, [], name + " must fit");
    await shot(p, name);
  };
  const square = (x, y) => x + y * W.size;
  async function draw(start, end, right = false, via = -1) {
    const box = await p.locator("#stitchCanvas").boundingBox();
    const move = (i) =>
      p.mouse.move(
        box.x + (((i % W.size) + 0.5) * box.width) / W.size,
        box.y + ((Math.floor(i / W.size) + 0.5) * box.height) / W.size
      );
    const options = { button: right ? "right" : "left" };
    await move(start);
    await p.mouse.down(options);
    if (via >= 0) await move(via);
    await move(end);
    await p.mouse.up(options);
  }
  const code = async () => {
    await click("stitchCode");
    const raw = await p.locator("#stitchOutput").inputValue();
    await press("Escape");
    return W.decode(raw);
  };
  await press("Shift+t");
  await click("flagstaff");
  await click("staffFrame:1");
  await click("staffTab:1");
  await click("staffDye:2");
  await click("staffCut:1");
  await click("staffStitch");
  await selected("stitchSample:0");
  await inspect("01-loom");
  await click("stitchAtlas");
  assert.equal(await button("stitchAtlas").textContent(), "六境 1/6");
  assert(await p.locator(".stitch-dialog").evaluate((el) => el.matches(":modal")));
  const pages = await p.locator(".stitch-leaves button").evaluateAll((nodes) =>
    nodes.map((node, i) => {
      const tile = node.querySelector("canvas[data-silk]");
      const { x, y } = node.getBoundingClientRect();
      const { data } = tile.getContext("2d").getImageData(0, 0, tile.width, tile.height);
      const pitch = tile.width / FrostStitch.size;
      const matches = FrostRoadSilk.patterns[i].split("").every((thread, index) => {
        const col = (index % FrostStitch.size) * pitch + pitch / 2;
        const row = Math.floor(index / FrostStitch.size) * pitch + pitch / 2;
        return !!data[(row * tile.width + col) * 4 + 3] === (thread !== "0");
      });
      return { x, y, matches, disabled: node.disabled, label: node.textContent, area: FrostReach.regions[i] };
    })
  );
  assert.equal(pages.length, 6);
  assert.equal(new Set(pages.map((p) => p.x)).size, 3);
  assert.equal(new Set(pages.map((p) => p.y)).size, 2);
  for (const [i, { matches, disabled, label, area }] of pages.entries()) {
    const progress = R.progress(s, i);
    assert.equal(disabled, !progress.earned);
    assert(matches && label.includes(R.names[i]) && label.includes(area));
    if (!progress.earned) assert(label.includes("地标 " + progress.seen + "/" + progress.total));
  }
  assert(await button("stitchGears").isDisabled());
  assert.match(await button("stitchGears").textContent(), /钟坊 0\/6/);
  await inspect("01-atlas");
  await press("Escape");
  await selected("stitchSample:0");
  assert(await button("stitchUndo").isDisabled());
  // Unclaimed expedition rewards can be tried, but cannot be equipped.
  await click("stitchEdge:4");
  await click("stitchView:2");
  assert(await button("stitchSave").isDisabled());
  await inspect("02-fitting");
  await click("stitchCode");
  const input = p.locator("#stitchInput");
  await input.fill("<svg/>");
  await click("stitchRead");
  assert(await input.isVisible());
  assert.match(await p.textContent("#stitchResult"), /不符/);
  await input.fill(W.encode({ edge: 4, dots: W.samples[1] }));
  await press("Control+Enter");
  await selected("stitchEdge:0");
  await selected("stitchSample:1");
  assert.match(await p.textContent(".stitch-note"), /素金/);
  await press("Escape");
  assert(await button("stitchLeave").isVisible());
  await press("Escape");
  assert(!(await button("stitchLeave").isVisible()));
  await p.locator("#close").click();
  await click("stitchCancel");
  assert(!(await saved(p)).stitch?.on);
  await click("stitchClear");
  await click("stitchMirror");
  await press("4");
  await selected("stitchInk:4");
  const a = square(2, 3),
    b = square(7, 8),
    c = square(4, 5);
  await draw(a, b);
  let dots = W.stroke(W.blank, a, b, 4, false, true);
  assert.equal((await code()).dots, dots);
  await press("Control+z");
  assert(await button("stitchClear").isDisabled(), "one drag, one undo");
  await press("Control+y");
  await draw(c, c, true);
  dots = W.stroke(dots, c, c, 0, false, true);
  await click("stitchWide");
  await click("stitchTool:1");
  await click("stitchInk:2");
  await draw(square(3, 21), square(12, 5), false, square(22, 14));
  dots = W.stroke(dots, square(3, 21), square(12, 5), 2, true, true);
  assert.equal((await code()).dots, dots);
  await click("stitchTool:2");
  await press("6");
  await draw(0, 0);
  dots = W.fill(dots, 0, 6, true);
  assert.equal((await code()).dots, dots);
  await inspect("03-hand");
  await press("Control+s");
  const first = await saved(p);
  assert.deepEqual(first.stitch, { v: 1, on: true, edge: 0, dots });
  assert.deepEqual(first.flagstaff, s.flagstaff, "no purchase or refit on embroidery save");
  assert.deepEqual(first.stock, s.stock);
  assert.deepEqual(F.load(JSON.stringify(first), first.time), first);
  await click("stitchSwitch");
  await click("stitchSave");
  assert.deepEqual((await saved(p)).stitch, { ...first.stitch, on: false });
  await click("stitchBack");
  await selected("staffDye:2");
  await selected("staffCut:1");
  await click("staffTab:0");
  await selected("staffFrame:1");
  await click("staffApply");
  await click("staffStitch");
  assert.equal((await code()).dots, dots, "hidden motif retained");
  await click("stitchSample:0");
  for (const mode of [0, 1, 2, -1]) {
    await click("stitchView:" + mode);
    await selected("stitchView:" + mode);
  }
  await click("stitchSave");
  const last = await saved(p);
  assert.equal(last.stitch.dots, W.samples[0]);
  assert(last.stitch.on && last.flagstaff.level === 1);
  await p.evaluate(surfaces, last);
  await click("stitchSample:2");
  await press("Escape");
  await click("stitchLeave");
  assert.deepEqual((await saved(p)).stitch, last.stitch);
  await press("Escape");
  await p.setViewportSize({ width: 1440, height: 900 });
  await p.reload();
  await ready(p);
  await press("Shift+t");
  await click("flagstaff");
  await click("staffStitch");
  await selected("stitchSample:0");
  assert(await button("stitchSave").isDisabled());
  await inspect("04-restored");
  await click("examine");
  await press("ArrowRight");
  await press("l");
  await inspect("05-banner");
  await press("Escape");
  await click("stitchAtlas");
  await inspect("06-regions");
  await click("stitchTake:" + region);
  assert.equal((await code()).dots, R.patterns[region]);
  await inspect("07-north-gate");
  await press("4");
  await draw(0, 0);
  const changed = W.stroke(R.patterns[region], 0, 0, 4, false, false);
  assert.notEqual(changed, R.patterns[region]);
  assert.equal((await code()).dots, changed);
  assert.deepEqual((await saved(p)).stitch, last.stitch, "editing is local to the loom");
  await press("Control+z");
  assert.equal((await code()).dots, R.patterns[region]);
  await press("Control+z");
  await selected("stitchSample:0");
  assert(await button("stitchSave").isDisabled());
  await press("Control+y");
  await press("Control+y");
  await click("stitchSave");
  const stitched = await saved(p);
  assert.deepEqual(stitched.stitch, { ...last.stitch, dots: changed });
  assert.deepEqual(stitched.range, last.range);
  assert.deepEqual(F.load(JSON.stringify(stitched), stitched.time), stitched);
  await press("Escape");
  await selected("staffLevel:1");
  check();
}
if (require.main === module)
  desktop("stitch", verify, { width: 960, height: 600 }).catch((err) => {
    console.error(err);
    process.exitCode = 1;
  });
module.exports = verify;
