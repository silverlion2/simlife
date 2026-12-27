"use strict";
// Exercise one physical outfit on all three pages. Earn and pay for the
// mechanisms through the same caravan fixture as the standalone workshop.
const assert = require("node:assert/strict");
const desktop = require("./pc-fixture");
const earned = require("./gadgets-browser");
const F = require("../../js/frost/model");
const K = require("../../js/frost/kits");
const G = require("../../js/frost/gadgets");

function officer() {
  const s = earned(),
    g = new F.World(s);
  s.paused = true;
  for (const id of [0, 1, 2]) {
    assert(G.upgrade(g, id, 1));
    assert(G.upgrade(g, id, 2));
  }
  assert(G.carry(g, 0));
  assert(K.save(g, 0, "巡林"));
  assert(G.tune(g, 0, 1));
  assert(K.save(g, 1, "破甲"));
  assert(G.carry(g, -1));
  assert(K.save(g, 2, "轻装"));
  assert(G.carry(g, 1));
  assert(G.tune(g, 1, 1));
  assert(s.equip.every((piece) => piece.kit === 7));
  s.time = Date.now();
  assert.deepEqual(F.load(JSON.stringify(s), s.time), s);
  return s;
}

async function inspect({ context, origin, key, check, act, ready, saved, shot }) {
  const page = await context.newPage(),
    s = officer();
  await page.setViewportSize({ width: 960, height: 600 });
  await page.clock.setFixedTime(s.time);
  await page.goto(new URL("/empty", origin).href);
  await page.evaluate(({ key, s }) => localStorage.setItem(key, JSON.stringify(s)), { key, s });
  await page.goto(origin);
  await ready(page);
  const image = () => page.locator("#mannequin").evaluate((c) => c.toDataURL());
  const read = () => page.locator(".kit-belt").innerText();
  const select = async (...commands) => {
    for (const command of commands) {
      if (command === "open") await page.keyboard.press("i");
      else await act(page, command);
      check();
    }
  };
  const fit = async () => {
    const clipped = await page
      .locator("#content")
      .evaluate((el) =>
        [...el.querySelectorAll(".kit-belt,.kit-tabs button,.kit-right,.plans"), el]
          .filter((e) => e.scrollWidth > e.clientWidth + 2)
          .map((e) => e.className || e.id),
      );
    assert.deepEqual(clipped, []);
  };
  const stable = async (active, style) => {
    const after = await saved(page);
    assert.deepEqual(after.gadgets, { ...s.gadgets, active, style });
    assert.deepEqual(after.equip, s.equip);
    assert.deepEqual(after.kits, s.kits);
    assert.deepEqual(after.stock, s.stock);
    assert.deepEqual(after.road, s.road);
  };
  await select("open", "tab:5");
  await fit();
  assert.match(await read(), /张网/);
  const label = () => page.locator(".outfit-preview .studio-tools output").textContent();
  const man = page.locator("#mannequin");
  const box = await man.boundingBox();
  const x = box.x + box.width / 2,
    y = box.y + box.height / 2;
  const overview = await image();
  await page.mouse.move(x, y);
  await page.mouse.wheel(0, -86);
  await page.waitForFunction(
    () => document.querySelector(".outfit-preview .studio-tools output").textContent === "125%",
  );
  await page.mouse.down();
  await page.mouse.move(x + 39, y - 20);
  await page.mouse.up();
  const front = await image();
  assert(overview !== front);
  await select("kitTurn");
  const net = await image();
  assert(front !== net);
  await shot(page, "net-preview");
  assert(parseInt(await label()) > 125);
  await select("kitTurn");
  assert.equal(await label(), "125%");
  assert((await image()) === front, "return the hand-panned view");
  await select("kitTurn", "kitWhole:0");
  assert.match(await read(), /内堡/);
  const wall = await image();
  assert(wall !== net);
  assert(await page.locator('[data-act="kitEdit:confirm"]').isDisabled());
  await select("kitWhole:1", "kitEdit:confirm", "kitCancel");
  await stable(1, [1, 1, 0]);
  await select("kitEdit:confirm", "kitApply");
  await stable(0, [0, 1, 0]);
  assert((await image()) === net, "the actual outfit must match its preview");
  await select("kitPick:1");
  await fit();
  assert.match(await read(), /张网\s*→\s*锥刺/);
  await shot(page, "spike-preview");
  await select("kitEdit:confirm", "kitApply");
  await stable(0, [1, 1, 0]);
  await select("kitPick:2");
  assert.match(await read(), /卸下棘索匣/);
  assert.equal(await label(), "125%");
  const bare = await image();
  assert(bare !== net && bare !== wall);
  await select("kitWhole:0");
  assert.match(await read(), /锥刺/);
  await select("kitWhole:1", "kitEdit:confirm", "kitApply");
  assert((await image()) === bare);
  await stable(-1, [1, 1, 0]);
  await select("kitPick:0", "kitTurn");
  await page.keyboard.press("Escape");
  await select("open", "tab:5", "kitPick:0");
  assert.equal(await label(), "100%");
  assert.equal(await page.locator('[data-act="kitTurn"]').getAttribute("aria-pressed"), "false");
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.reload();
  await ready(page);
  await stable(-1, [1, 1, 0]);
  await select("open", "tab:5", "kitPick:1", "kitTurn");
  await fit();
  await page.locator('[data-act="kitTurn"]').press("Enter");
  await select("kitEdit:confirm", "kitApply");
  await stable(0, [1, 1, 0]);
  await select("kitPick:2", "kitEdit:write", "kitCancel");
  await stable(0, [1, 1, 0]);
  await select("kitEdit:write", "kitWrite");
  assert.deepEqual((await saved(page)).kits.plans[2].gadget, [0, 1]);
  await shot(page, "rebound");
  console.log(
    "Verified earned loadout previews, gear-only scope, empty belt, cancellation, persistence and overwrite",
  );
}
// The second profile starts with no campaign. Exercise the actual download,
// import preview and confirmation, then apply every page on that machine.
async function transfer({ profile, key, origin, file, ready, saved, act, shot }) {
  const { paid, read, settings } = require("./tuning-fixture");
  const A = require("../../js/frost/arsenal");
  const D = require("../../js/frost/fencing");
  const PC = require("../../js/frost/desktop");
  // Also exercise the narrowest combined page with an actual escort device.
  const { s } = paid(true);
  const first = await profile();
  const local = await first.newPage();
  await local.clock.setFixedTime(s.time);
  await local.goto(origin + "empty");
  await local.evaluate(({ key, s }) => localStorage.setItem(key, JSON.stringify(s)), { key, s });
  await local.goto(origin);
  await ready(local);
  await local.keyboard.press("Escape");
  await act(local, "backups");
  const path = await file(local, () => act(local, "exportSave"), "three-pages.json");
  const checked = require("../../js/frost/vault")(F, key, false);
  const source = checked.read(require("node:fs").readFileSync(path, "utf8"), s.time);
  assert.deepEqual(source.equip, s.equip);
  assert.deepEqual(source.kits, s.kits);
  assert.deepEqual(source.gadgets, s.gadgets);
  await first.close();

  const second = await profile();
  const page = await second.newPage();
  const prefs = PC.fresh();
  assert(PC.setting(prefs, "ink", 1));
  await page.clock.setFixedTime(s.time);
  await page.goto(origin + "empty");
  await page.evaluate((prefs) => localStorage.setItem("frost.pc.v1", JSON.stringify(prefs)), prefs);
  await page.goto(origin);
  await page.waitForSelector("#entryFile", { state: "attached" });
  const broken = structuredClone(source);
  delete broken.equip[0].imprint.head;
  await page.locator("#entryFile").setInputFiles({
    name: "missing-arrowhead.json",
    mimeType: "application/json",
    buffer: Buffer.from(checked.pack(broken)),
  });
  await page.waitForSelector("#entryAlert.bad");
  assert.equal(await saved(page), null);
  await page.locator("#entryFile").setInputFiles(path);
  await page.waitForSelector("#entryLoad");
  assert.equal(await saved(page), null);
  await shot(page, "tuning-import");
  await page.click("#entryDepart");
  await ready(page);
  const g = new F.World(source);
  const verify = async () => {
    const data = await saved(page);
    assert.deepEqual(data.equip, source.equip);
    assert.deepEqual(data.bag, source.bag);
    assert.deepEqual(data.stock, source.stock);
    assert.deepEqual(data.kits, source.kits);
    assert.deepEqual(data.gadgets, source.gadgets);
    assert.deepEqual(F.load(JSON.stringify(data), data.time), data);
  };
  const select = async (...commands) => {
    for (const command of commands) await act(page, command);
  };
  const fit = async () => {
    const clipped = await page
      .locator("#content")
      .evaluate((el) =>
        [
          ...el.querySelectorAll(
            ".kit-mount,.kit-mount dd,.kit-belt,.kit-tempo,.kit-tempo b,.kit-tabs button,.kit-right,.kit-facts,.plans,.kit-right .replacement",
          ),
          el,
        ]
          .filter((e) => e.scrollWidth > e.clientWidth + 2)
          .map((e) => e.className || e.tagName),
      );
    assert.deepEqual(clipped, []);
    const issues = await page.locator("#content").evaluate((root) => {
      const bad = [];
      const range = root.getBoundingClientRect();
      const action = root.querySelector('[data-act="kitEdit:confirm"],[data-act="kitApply"]');
      const rect = action.getBoundingClientRect();
      const target = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
      if (rect.top < range.top - 1 || rect.bottom > range.bottom + 1 || !action.contains(target))
        bad.push(action.dataset.act);
      for (const node of root.querySelectorAll(".kit-right .replacement,.kit-tempo b")) {
        const line = parseFloat(getComputedStyle(node).lineHeight);
        if (node.clientHeight > line + 1) bad.push(node.textContent);
      }
      return bad;
    });
    assert.deepEqual(issues, []);
  };
  const positions = async (which) => {
    const wanted = K.preview(g, which, true);
    assert.deepEqual(
      await page.locator(".kit-mount dd b").allTextContents(),
      wanted.tuning.map((q) => q.to),
    );
    const shot = A.estimate(wanted.stat, D.preview(wanted));
    assert.equal(await page.locator(".quick-stats strong").last().textContent(), String(shot.dps));
    const tempo = page.locator(".kit-tempo b");
    if (!wanted.retune) assert.equal(await tempo.count(), 0);
    else {
      assert.deepEqual(await tempo.allTextContents(), [
        shot.min + "–" + shot.max,
        shot.step.toFixed(3) + " 秒",
      ]);
      const styles = A.fletching.styles;
      const from = styles[g.attributes.head].name;
      const target = styles[wanted.stat.head].name;
      const changes = await page.locator(".kit-right .trial-stats .replacement").allTextContents();
      assert(changes.includes("箭镞　" + from + " → " + target));
      assert(changes.every((pair) => !pair.includes("失去")));
    }
  };
  const title = page.locator(".kit-mount > b");
  await verify();
  await page.keyboard.press("i");
  await select("tab:5");
  for (const i of [0, 1, 2]) {
    await select("kitPick:" + i);
    await fit();
    await positions(i);
    assert.match(await title.innerText(), /免费调校 5 项/);
    if (!i) {
      await shot(page, "tuning-picker");
      await select("kitWhole:0");
      await positions(2);
      assert.match(await title.innerText(), /沿用实物/);
      assert(await page.isDisabled('[data-act="kitEdit:confirm"]'));
      await select("kitWhole:1", "kitEdit:confirm", "kitCancel");
      await verify();
    }
    await select("kitEdit:confirm");
    await positions(i);
    await fit();
    if (i === 1) await shot(page, "tuning-preview");
    await select("kitApply");
    assert(K.apply(g, i));
    assert.deepEqual(read(source.equip), settings[i]);
    await verify();
    await positions(i);
    assert.match(await title.innerText(), /调校与实物一致/);
  }
  await select("kitPick:0", "kitMatch", "kitReview");
  assert.match(await page.locator(".kit-review .kit-mounted").innerText(), /已装改件留在原件上/);
  await select("kitReplace", "kitUndo");
  await verify();
  await page.reload();
  await ready(page);
  await verify();
  await second.close();
  console.log(
    "Verified real file export, denied unpaid hardware and restored three calibrations on a second PC profile",
  );
}

desktop(
  "kit-tools",
  async (env) => {
    if (!process.argv.includes("--tuning-only")) await inspect(env);
    if (!process.argv.includes("--belt-only")) await transfer(env);
  },
  { timeout: 180000 },
).catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
