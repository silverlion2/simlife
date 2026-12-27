"use strict";
// Real, earned pages with different weapon forms. The chosen polearm is
// weaker in the live page and stronger in the reserve sword configuration.
const assert = require("node:assert/strict");
const desktop = require("./pc-fixture");
const earned = require("./gadgets-browser");
const F = require("../../js/frost/model");
const A = require("../../js/frost/arsenal");
const K = require("../../js/frost/kits");
const L = require("../../js/frost/livery");
const W = require("../../js/frost/writ");
const P = require("./homecoming");

function fixture(first, blank = false) {
  const g = first ? P.run(3) : new F.World(earned());
  const s = g.s;
  let piece;
  if (first) {
    assert(W.confirm(g, W.open(g)));
    if (!blank) assert(K.save(g, 0, "初雪"));
    assert(g.enter(0));
    assert.equal(P.duel(g, true), "victory");
    g.home();
    const at = s.bag.findIndex((p) => p.slot === 0 && A.profile(p).skin === 6);
    assert(at >= 0);
    piece = s.bag[at];
    if (!blank) {
      assert(g.equip(at));
      assert(A.train(g, 2));
      assert(g.learn(1));
      assert(K.save(g, 1, "暮林"));
    }
  } else {
    const i = s.bag.findIndex((p) => p.slot === 0 && A.profile(p).skin === 5 && !p.kit);
    assert(i >= 0);
    piece = s.bag[i];
    assert(g.lockItem(i));
    assert(K.transfer(g, false, [i]));
    // A long page name and an earned outfit must leave room for the loupe,
    // all twelve slots and a possible note about a lost set threshold.
    assert(K.rename(g, 0, "暮林雪原守望者第一队战戟"));
    assert(L.save(g, 1, L.sample(4)));
  }
  s.paused = true;
  s.time = Date.now();
  const trial = (i, mode = "boss") => {
    const board = K.alternatives(g, i, 0, mode);
    const row = board.rows.find((r) => r.entry.piece === piece);
    assert(row);
    return K.difference(g, board, row);
  };
  const main = first ? 0 : 1;
  if (!blank) {
    const reserve = trial(main);
    const primary = first ? null : trial(0);
    if (primary) assert(primary.row.scores[0] < primary.list.scores[0]);
    assert(reserve.row.scores[0] > reserve.list.scores[0]);
    assert.equal(reserve.after.cost, first ? A.respecFee + require("../../js/frost/fencing").respecFee : 0);
  }
  assert.deepEqual(F.load(JSON.stringify(s), s.time), s);
  return { g, s, piece, main, trial };
}

async function connect({ context, origin, key, ready, act, check, saved }, first, blank = false) {
  const { g, s, piece, main, trial } = fixture(first, blank);
  const label = first ? "first" : "locker";
  const page = await context.newPage();
  await page.setViewportSize({ width: 960, height: 600 });
  await page.clock.setFixedTime(s.time);
  await page.goto(new URL("/empty", origin).href);
  await page.evaluate(({ key, s }) => localStorage.setItem(key, JSON.stringify(s)), { key, s });
  await page.goto(origin);
  await ready(page);
  const click = async (...commands) => {
    for (const name of commands) {
      if (name === "open") await page.keyboard.press("i");
      else await act(page, name);
      check();
    }
  };
  const camera = () => page.locator(".outfit-preview .studio-tools output").textContent();
  const figure = () => page.locator("#mannequin").evaluate((c) => c.toDataURL());
  const crop = async () => {
    const area = await page.locator("#mannequin").boundingBox();
    const x = area.x + area.width / 2,
      y = area.y + area.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.wheel(0, -86);
    await page.waitForFunction(
      () => document.querySelector(".outfit-preview .studio-tools output").textContent === "125%",
    );
    await page.mouse.down();
    await page.mouse.move(x + 36, y - 18);
    await page.mouse.up();
  };
  const state = async () => {
    const stored = await saved(page);
    for (const field of [
      "equip",
      "bag",
      "kits",
      "gadgets",
      "stock",
      "arsenal",
      "discipline",
      "talents",
      "points",
      "heritage",
      "lattice",
      "road",
    ])
      assert.deepEqual(stored[field], s[field], field + " diverged from the planned transaction");
    assert.deepEqual(F.load(JSON.stringify(stored), s.time), stored);
  };
  const compare = async (t) => {
    const target = t.list.target ? F.zones[t.list.zone].boss : "暮林基准";
    const heading = await page.locator(".kit-target, .kit-review").first().innerText();
    assert(heading.includes(target), "lost the selected comparison target");
    const metrics = await page.locator(".kit-measures > div strong").allInnerTexts();
    assert.deepEqual(
      metrics.map((s) => s.replace(/\s/g, "")),
      t.list.scores.map((n, i) => n + "→" + t.row.scores[i]),
    );
    assert((await page.locator(".kit-source").nth(1).textContent()).includes(t.row.entry.piece.name));
    const stats = await page.locator(".quick-stats strong").allTextContents();
    assert.equal(Number(stats.at(-1)), t.row.scores[0]);
    const blocked = await page.locator(".kit-picker, .kit-review").evaluate((el) =>
      [
        ...el.querySelectorAll(
          '[data-act="kitReplace"],[data-act="kitReview"],[data-act="kitCompare"],[aria-pressed="true"]',
        ),
      ]
        .filter((b) => {
          const r = b.getBoundingClientRect();
          return !b.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2));
        })
        .map((b) => b.dataset.act),
    );
    assert.deepEqual(blocked, []);
    if (!first) {
      assert.equal(await page.locator(".kit-tabs button.active b").getAttribute("title"), t.before.p.name);
      assert((await page.locator(".kit-preserve").innerText()).includes(L.active(s).name));
      const clipped = await page.locator(".armory").evaluate((panel) => {
        const rect = (q) => panel.querySelector(q).getBoundingClientRect();
        const view = panel.closest("#content").getBoundingClientRect();
        const failures = [];
        if (rect(".level-banner").right > rect(".outfit-preview .loupe").left) failures.push("page title");
        const keys = panel.querySelectorAll(
          ".rack button, .lv-compare, .kit-picker header button, .kit-picker .pair button, .kit-review .pair button",
        );
        for (const b of keys) {
          const r = b.getBoundingClientRect();
          if (
            r.left < view.left - 1 ||
            r.top < view.top - 1 ||
            r.bottom > view.bottom + 1 ||
            r.right > view.right + 1 ||
            !b.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))
          )
            failures.push(b.dataset.act);
        }
        return failures;
      });
      assert.deepEqual(clipped, []);
    }
  };
  return { g, s, piece, main, trial, label, page, click, camera, figure, crop, state, compare };
}

async function inspect(env, first) {
  const { shot, ready } = env;
  const { g, s, piece, main, trial, label, page, click, camera, figure, crop, state, compare } =
    await connect(env, first);
  const target = trial(main);
  const woods = trial(main, "guard");
  const score = async (n, boss = true) => {
    const stats = page.locator(".quick-stats");
    assert.equal(await stats.locator("strong").last().textContent(), String(n));
    assert.equal(await stats.locator("small").last().textContent(), boss ? "首领秒伤" : "近卫秒伤");
    const mark = boss ? F.zones[target.list.zone].boss : "暮林普通近卫";
    assert((await stats.getAttribute("title")).includes(mark));
  };
  const show = () => click("kitMatch", "kitSelect:" + target.row.id);
  await click("open", "tab:5", "kitPick:" + main, "outfit:0");
  await crop();
  const old = await figure();
  await show();
  await compare(target);
  const preview = await figure();
  assert.equal(await camera(), "125%");
  await click("kitCompare");
  assert((await figure()) === old, "before must render the stored page, not the currently worn gear");
  await click("kitCompare");
  assert((await figure()) === preview, "the selected item shifted after the original view");
  await shot(page, label + "-preview");
  if (!first) {
    await click("kitPick:0");
    await compare(trial(0));
    assert.equal(await camera(), "100%");
    await shot(page, "alternate");
    const costume = await figure();
    await click("dressOriginal");
    await compare(trial(0));
    await click("dressOriginal");
    assert((await figure()) === costume, "restoring the pinned look changed the item, pose or crop");
    await state();
    // Resize in place on a row well below the best score. A monitor
    // change must not leave its active item outside the scroll container.
    const front = trial(0).list;
    const tail = front.rows
      .slice()
      .sort((a, b) => b.scores[0] - a.scores[0] || a.id - b.id)
      .at(-1);
    const bottom = K.difference(g, front, tail);
    assert(bottom);
    await click("kitSelect:" + tail.id);
    for (const [width, height] of [
      [1280, 720],
      [1920, 1080],
      [2560, 1440],
      [3840, 2160],
      [960, 600],
    ]) {
      await page.setViewportSize({ width, height });
      // A software renderer can deliver animation frames at the new width
      // before the native resize event reaches the game's viewport handler.
      await page.waitForFunction(
        ({ width, height }) => {
          const zoom = Number(document.documentElement.style.zoom) || 1;
          const expected = Math.max(1, Math.min(width / 1920, height / 1080));
          const view = document.querySelector("#game").getBoundingClientRect();
          return (
            innerWidth === width &&
            innerHeight === height &&
            Math.abs(zoom - expected) < 1e-5 &&
            Math.abs(view.width - width) < 1 &&
            Math.abs(view.height - height) < 1
          );
        },
        { width, height },
      );
      await page.evaluate(
        () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))),
      );
      await compare(bottom);
      const fit = await page.locator('.kit-choices [aria-pressed="true"]').evaluate((item) => {
        const row = item.getBoundingClientRect();
        const host = item.parentElement.getBoundingClientRect();
        return row.top >= host.top - 1 && row.bottom <= host.bottom + 1;
      });
      assert(fit, "hidden candidate at " + width + " x " + height);
      const summary = page.locator(".kit-rolls summary");
      assert(
        await summary.evaluate((el) => {
          const row = el.getBoundingClientRect(), pane = el.closest("#content").getBoundingClientRect();
          return row.top >= pane.top && row.bottom <= pane.bottom + 1;
        }),
        "clipped disclosure at " + width + " x " + height,
      );
      if (width === 960) {
        // The final candidate stays in view after the disclosure scrolls
        // the affixes up from the bottom edge of the desktop.
        for (const key of ["click", "Enter"]) {
          if (key === "click") await summary.click();
          else await summary.press(key);
          assert(
            await summary.evaluate((el) => {
              const pane = el.closest("#content").getBoundingClientRect();
              return el.parentElement.open && document.activeElement === el && el.getBoundingClientRect().top < pane.top + 16;
            }),
          );
          await page.keyboard.press(key === "click" ? "Escape" : "Space");
          assert.equal(await page.locator(".kit-rolls[open]").count(), 0);
          assert.equal(await page.evaluate(() => document.activeElement.dataset.act), "kitSelect:" + tail.id);
          assert.equal(await page.locator("#content").evaluate((pane) => pane.scrollTop), 0);
        }
      }
      if (width === 3840 || width === 960) await click("kitCompare", "kitCompare");
      await compare(bottom);
    }
    await click("kitSelect:" + trial(0).row.id);

    await click("kitPick:" + main);
    await compare(target);
    await click("kitMore");
    await page.locator(".kit-rolls[open]").waitFor();
    assert((await page.locator(".kit-rolls").innerText()).includes(piece.name));
    await shot(page, "affixes");
    await page.keyboard.press("Escape");
    assert.equal(await page.locator(".kit-rolls[open]").count(), 0);
    assert.equal(
      await page.evaluate(() => document.activeElement.dataset.act),
      "kitSelect:" + target.row.id,
    );
    await compare(target);
    await page.keyboard.press("Home");
    await page.waitForSelector('.kit-choices button[aria-pressed="true"]:first-child');
    await click("kitSelect:" + target.row.id);
  }
  await click("kitReview");
  await compare(target);
  if (first) assert((await page.locator(".kit-review").innerText()).includes(target.after.cost + " 金币"));
  else assert.match(await page.locator(".kit-review").innerText(), /战中换手/);
  await shot(page, label + "-review");
  if (first) {
    await click("kitBack");
    await page.keyboard.press("Escape");
    assert.equal(await page.evaluate(() => document.activeElement.dataset.act), "kitMatch");
    await show();
  } else {
    // A held key cancels the review only, preserving the chosen candidate.
    await page.keyboard.down("Escape");
    await page.keyboard.down("Escape");
    await page.keyboard.up("Escape");
    assert.equal(await page.evaluate(() => document.activeElement.dataset.act), "kitReview");
  }
  await compare(target);
  await state();
  const ticket = trial(main);
  await click("kitReview");
  await page.locator('[data-act="kitReplace"]').focus();
  await page.keyboard.down("Enter");
  await page.keyboard.down("Enter");
  await page.keyboard.up("Enter");
  assert.equal(await page.evaluate(() => document.activeElement.dataset.act), "kitUndo");
  const receipt = K.replace(g, ticket);
  assert(receipt);
  await state();
  if (!first) assert(K.hands(s, main).locked);
  await score(target.row.scores[0]);
  await click("kitUndo");
  assert(K.undo(g, receipt));
  await score(target.list.scores[0]);
  await state();
  await show();
  await click("kitReview", "kitReplace");
  assert(K.replace(g, trial(main)));
  await state();
  await page.keyboard.press("Escape");
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.reload();
  await ready(page);
  await click("open", "tab:5", "kitPick:" + main);
  await state();
  assert.equal(await camera(), "100%");
  assert.equal(await page.locator('[data-act="kitUndo"]').count(), 0);
  await score(woods.row.scores[0], false);
  await click("kitMatch", "kitDone", "kitEdit:confirm");
  await score(target.row.scores[0]);
  await click("kitApply");
  assert(K.apply(g, main));
  await score(target.row.scores[0]);
  const mark = require("../../js/frost/hallmark").forecast(g, g.attributes);
  assert.equal(target.row.scores[0], mark.before.dps);
  assert.equal(target.row.scores[2], mark.before.life);
  assert.equal(s.equip[0], piece);
  assert.deepEqual(g.attributes, target.after.stat);
  assert.equal(A.profile(piece).skin, s.kits.plans[main].looks[0][0]);
  assert(!K.hands(s, main).locked);
  await state();
  await shot(page, label + "-applied");
  console.log(
    "Verified a single-slot change, undo, reload and application",
    label,
    target.list.scores[0],
    target.row.scores[0],
    target.after.cost,
  );
  await page.close();
}

async function newcomer(env) {
  const { g, s, piece, main, trial, page, click, state, compare } = await connect(env, true, true);
  assert.equal(s.level, 2);
  assert(s.kits.plans.every((p) => p === null));
  const at = s.bag.indexOf(piece);
  const offer = page.locator(".kit-offer"),
    label = page.locator("#kitName");
  await click("open", "category:0", "select:" + at);
  assert.match(await offer.innerText(), /先记下身上这套/);
  await click("kitFromLoot");
  assert.equal(await page.evaluate(() => document.activeElement.id), "kitName");
  assert.match(await page.locator(".kit-right").innerText(), /整套.*加点/);
  await env.shot(page, "newcomer");
  await label.fill("不合法!");
  await label.press("Enter");
  await state();
  // The input consumes the first Escape. The next returns without saving.
  await page.keyboard.press("Escape");
  assert(await label.isVisible());
  assert.notEqual(await page.evaluate(() => document.activeElement.id), "kitName");
  await page.keyboard.press("Escape");
  assert.equal(await page.locator(".loot-grid .chosen").getAttribute("data-act"), "select:" + at);
  await state();
  await click("sortFit:5", "select:" + at, "kitFromLoot", "kitPick:1", "kitPick:0");
  await label.fill("落雪");
  await label.press("Enter");
  assert(K.save(g, main, "落雪"));
  assert(s.equip.every((p) => K.member(p, main)));
  assert(!K.member(piece, main));
  await state();
  const t = trial(main);
  const pressed = (group) =>
    page.locator('[data-act^="' + group + '"][aria-pressed="true"]').getAttribute("data-act");
  await compare(t);
  assert.equal(await pressed("kitScore:"), "kitScore:2");
  await click("kitDone");
  assert.equal(await pressed("sortFit:"), "sortFit:5");
  assert.equal(t.row.scores[2], t.list.scores[2]);
  assert.match(await offer.innerText(), /落雪[\s\S]*有效生命\s*持平/);
  assert((await offer.getAttribute("title")).includes(F.zones[t.list.zone].boss));
  await click("kitFromLoot", "kitTarget");
  const woods = trial(main, "guard");
  assert.equal(woods.row.scores[0] - woods.list.scores[0], 28);
  await compare(woods);
  assert.equal(await pressed("kitScore:"), "kitScore:2");
  await page.keyboard.press("Escape");
  assert.equal(await page.evaluate(() => document.activeElement.dataset.act), "kitFromLoot");
  assert.equal(await pressed("sortFit:"), "sortFit:5");
  assert.match(await offer.innerText(), /有效生命\s*持平/);
  await click("sortFit:4", "select:" + at);
  assert.match(await offer.innerText(), /落雪[\s\S]*首领秒伤\s*\+24/);
  await click("kitFromLoot");
  assert.equal(await pressed("kitScore:"), "kitScore:0");
  await compare(t);
  await page.keyboard.press("Escape");
  assert.equal(await pressed("sortFit:"), "sortFit:4");
  await click("sortFit:4", "select:" + at);
  assert.match(await offer.innerText(), /首领秒伤\s*\+24/);
  await click("kitFromLoot", "kitReview", "kitReplace", "kitToLoot");
  assert(K.replace(g, t));
  await state();
  assert.equal(await offer.count(), 0);
  assert(await page.locator('[data-act="scrap:' + at + '"]').isDisabled());
  assert.notEqual(s.equip[0], piece);
  assert.equal(s.bag[at], piece);
  await state();
  console.log("Verified the first kit prompt, cancellation, whole-set save, preview and single-slot edit");
  await page.close();
}

async function links(env) {
  const { g, s, piece, main, trial, page, click, camera, figure, crop, state, compare } = await connect(
    env,
    false,
  );
  const get = (a) => page.locator('[data-act="' + a + '"]');
  const press = async (a) => {
    await get(a).press("Enter");
    env.check();
  };
  const input = page.locator("#lootQuery");
  const actionBar = async () => {
    const covered = await page.locator(".loot-actions").evaluate((row) => {
      const area = document.querySelector("#content").getBoundingClientRect();
      return [...row.querySelectorAll("button")]
        .filter((b) => {
          const box = b.getBoundingClientRect();
          return (
            box.right > area.right ||
            box.left < area.left ||
            box.top < area.top ||
            box.bottom > area.bottom ||
            b.scrollWidth > b.clientWidth + 1 ||
            !b.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2))
          );
        })
        .map((b) => b.dataset.act);
    });
    assert.deepEqual(covered, []);
  };
  const held = s.kits.chest.indexOf(piece);
  assert(held >= 0);
  await click("open", "store:1", "category:0", "sortLoot");
  await input.fill("战戟");
  await input.press("Enter");
  await get("select:" + held).waitFor();
  assert.match(await get("kitFromLoot").innerText(), /破阵[\s\S]*首领秒伤\s*\+237/);
  await actionBar();
  await crop();
  const shelf = await figure();
  await input.fill("未提交");
  await env.shot(page, "cross-page-finder");
  await click("kitFromLoot");
  await compare(trial(main));
  const reserve = trial(main, "guard");
  const model = await figure();
  assert.equal(reserve.row.scores[0] - reserve.list.scores[0], 180);
  await press("kitTarget");
  await compare(reserve);
  assert.equal(await page.evaluate(() => document.activeElement.dataset.act), "kitTarget");
  assert((await figure()) === model, "target switch changed the item or camera");
  await click("kitCompare", "kitTarget");
  const total = page.locator(".quick-stats strong").last();
  assert.equal(await total.innerText(), String(trial(main).list.scores[0]));
  await click("kitCompare");
  await compare(trial(main));
  await click("kitPick:0");
  await compare(trial(0));
  await click("kitMore", "kitRows");
  await page.keyboard.press("Escape");
  const intact = async () => {
    assert.equal(await camera(), "125%");
    assert((await figure()) === shelf, "return changed the item, camera or pose");
    assert.equal(await input.inputValue(), "未提交");
    assert.equal(await get("sortLoot").textContent(), "倒序");
    assert.equal(await page.locator(".loot-grid .chosen").getAttribute("data-act"), "select:" + held);
    assert.equal(await page.locator(".depot .active").getAttribute("data-act"), "store:1");
    assert.equal(await page.locator(".filters .active").getAttribute("data-act"), "category:0");
    await state();
  };
  await intact();
  assert.equal(await page.evaluate(() => document.activeElement.dataset.act), "kitFromLoot");
  await page.keyboard.press("Enter");
  await click("tab:1");
  await intact();
  await press("kitFromLoot");
  await click("kitReview", "kitReplace");
  const receipt = K.replace(g, trial(main));
  assert(receipt);
  await state();
  await click("kitEdit:forget");
  await page.keyboard.press("Escape");
  assert.equal(await page.evaluate(() => document.activeElement.dataset.act), "kitEdit:forget");
  await state();
  await click("kitUndo");
  await page.keyboard.press("Escape");
  assert(K.undo(g, receipt));
  await intact();
  await click("kitFromLoot", "kitReview", "kitReplace");
  assert(K.replace(g, trial(main)));
  await click("kitToLoot");
  await state();
  assert.match(await page.locator(".kit-safe").innerText(), /破阵/);
  assert(!(await get("scrap:" + held).count()));
  await click("clearLoot", "relocate:" + held);
  assert(K.transfer(g, true, [held]));
  await state();
  assert(!(await get("kitFromLoot").count()));
  const target = s.bag.indexOf(piece);
  assert(target >= 0);
  await click("store:0", "select:" + target);
  assert(await get("scrap:" + target).isDisabled());
  await click("lockItem:" + target);
  assert(g.lockItem(target));
  assert(await get("scrap:" + target).isDisabled(), "the page still reserves it after the manual unlock");
  await state();

  // Confirming a different item's salvage shifts the original bag indices.
  // Subsequent wear and selection must still operate on the chosen physical item.
  const at = s.bag.findIndex((p) => p.slot === 1 && !p.locked && !p.kit);
  assert(at >= 0 && at < target);
  await click("category:1", "select:" + at, "lockItem:" + at);
  assert(g.lockItem(at));
  assert(await get("scrap:" + at).isDisabled());
  await press("lockItem:" + at);
  assert(g.lockItem(at));
  await actionBar();
  const spot = await get("scrap:" + at).boundingBox();
  await click("scrap:" + at);
  assert(await get("confirmScrap").isVisible());
  const overlap = await get("confirmScrap").evaluate(
    (el, r) => el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)),
    spot,
  );
  assert(!overlap, "a double click must not land on the confirmation");
  await state();
  await page.keyboard.press("Escape");
  await state();
  await press("scrap:" + at);
  assert((await page.locator(".scrap-list").innerText()).includes(s.bag[at].name));
  await state();
  await press("confirmScrap");
  assert(g.salvage(at));
  await state();
  assert.equal(s.bag.indexOf(piece), target - 1);
  const old = s.equip[0];
  await click("category:0", "select:" + (target - 1));
  await actionBar();
  await click("wear:" + (target - 1));
  assert(g.equip(target - 1));
  await state();
  assert.equal(s.equip[0], piece);
  await click("tab:1", "category:0", "select:" + (target - 1));
  assert.equal(old, s.bag[target - 1]);
  assert((await page.locator(".comparison .gear-heading b").first().textContent()).includes(old.name));
  assert(await get("scrap:" + (target - 1)).isDisabled());
  await actionBar();
  await env.shot(page, "displaced-item");
  await click("tab:5", "kitPick:0", "kitMatch");
  await page.keyboard.press("i");
  assert(!(await page.locator(".kit-picker").isVisible()));
  await state();
  await page.close();
  console.log(
    "Verified a shelf round-trip, direct replacement, dual protection, salvage and shifted indices",
  );
}

async function prints({ profile, key, origin, ready, act, shot, saved }) {
  const PC = require("../../js/frost/desktop");
  const H = require("../../js/frost/hallmark");
  const E = require("../../js/frost/engram");
  const g = require("./print-fixture")();
  const { s } = g;
  const context = await profile();
  const page = await context.newPage();
  const prefs = PC.fresh();
  assert(PC.setting(prefs, "ink", 1));
  await page.clock.setFixedTime(s.time);
  await page.goto(origin + "empty");
  await page.evaluate(
    ({ key, s, prefs }) => {
      localStorage.setItem(key, JSON.stringify(s));
      localStorage.setItem("frost.pc.v1", JSON.stringify(prefs));
    },
    { key, s, prefs },
  );
  await page.goto(origin);
  await ready(page);
  const get = (command) => page.locator('[data-act="' + command + '"]');
  const click = async (...commands) => {
    for (const command of commands) await act(page, command);
  };
  const check = async () => {
    const receipt = await saved(page);
    assert.deepEqual(receipt.bag, s.bag);
    assert.deepEqual(receipt.stock, s.stock);
    assert.deepEqual(receipt.delve, s.delve);
    assert.deepEqual(F.load(JSON.stringify(receipt), receipt.time), receipt);
  };
  const geometry = async () => {
    const blocked = await page.evaluate(() => {
      const content = document.querySelector("#content");
      const box = content.getBoundingClientRect();
      const controls = content.querySelectorAll(".hm-scrap-options button, .hm-print-retain, .pair button");
      return [...controls]
        .filter((item) => {
          const r = item.getBoundingClientRect();
          return (
            r.left < box.left ||
            r.right > box.right ||
            r.top < box.top ||
            r.bottom > box.bottom ||
            !item.contains(document.elementFromPoint(r.x + r.width * 0.5, r.y + r.height * 0.5))
          );
        })
        .map((el) => el.dataset.act);
    });
    assert.deepEqual(blocked, []);
  };
  const host = s.bag[7];
  const b = H.batch(
    g,
    s.bag.map((_, i) => i),
  );
  const keep = H.printPlan(s, H.quote(g, b).rows).add;
  await page.keyboard.press("i");
  await click("select:7", "scrap:7");
  assert.match(await page.locator(".hm-print-notice").innerText(), /失去拓印机会/);
  assert.match(await page.locator(".scrap-list").innerText(), /近战吸血/);
  assert(!(await get("printScrap").count()));
  await geometry();
  await shot(page, "print-warning");
  await page.keyboard.press("Escape");
  await click("category:1", "scrap:-1", "scopeScrap:1", "rareScrap", "printScrap");
  assert(await get("confirmScrap").isDisabled());
  assert(await get("printScrap").isDisabled());
  await geometry();
  await shot(page, "print-filter");
  await get("keepScrap:2").press("Enter");
  assert.equal(await get("confirmScrap").textContent(), "确认分解 1 件");
  await page.keyboard.press("Escape");
  await check();
  await click("scrap:-1");
  await geometry();
  assert.equal(await get("printScrap").textContent(), "本次留拓印 9 件");
  await shot(page, "print-batch");
  await get("printScrap").press("Enter");
  for (const p of keep) {
    b.keep.add(p);
    assert.equal(await get("keepScrap:" + s.bag.indexOf(p)).getAttribute("aria-pressed"), "true");
  }
  await click("keepScrap:7");
  assert.equal(await get("printScrap").textContent(), "本次留拓印 1 件");
  await get("printScrap").press("Space");
  await check();
  await geometry();
  await shot(page, "print-retained");
  await page.locator(".scrap-list").focus();
  await page.keyboard.press("End");
  await page.waitForFunction(() => {
    const list = document.querySelector(".scrap-list");
    return list.scrollTop > 0 && list.scrollHeight - list.scrollTop - list.clientHeight <= 2;
  });
  await geometry();
  await click("confirmScrap");
  assert(H.dismantle(g, b));
  await check();
  const at = s.bag.indexOf(host);
  await click("category:6", "select:" + at, "rwFrom:" + at, "rwCheck");
  await check();
  await click("rwCommit");
  assert(E.record(g, E.source(g, at, 0)));
  await check();
  await context.close();
  console.log("Verified optional imprint retention at large text, then one real workshop extraction");
}

async function forge({ context, key, origin, ready, act, shot, saved }) {
  const { g, s, piece, test } = require("./smith-fixture")();
  const page = await context.newPage();
  await page.clock.setFixedTime(s.time);
  await page.goto(origin + "empty");
  await page.evaluate(({ key, s }) => localStorage.setItem(key, JSON.stringify(s)), { key, s });
  await page.goto(origin);
  await ready(page);
  await page.keyboard.press("i");
  for (const command of ["select:" + s.bag.indexOf(piece), "kitFromLoot", "kitMore"])
    await act(page, command);
  const board = K.alternatives(g, 0, piece.slot, "boss");
  const focused = K.difference(g, board, board.rows.find((v) => v.entry.piece === piece));
  assert.deepEqual(focused.list.scores, [807, 1695, 738]);
  assert.deepEqual(focused.row.scores, [725, 1423, 738]);
  assert.deepEqual(
    await page.locator(".kit-projection tbody td:nth-child(4)").allTextContents(),
    focused.forge.stages.at(-1).scores.map(String),
  );
  assert.equal(await page.locator(".quick-stats strong").last().textContent(), "725");
  await act(page, "kitRows");
  await act(page, "kitTarget");
  await act(page, "kitMore");
  const range = page.locator(".kit-forge input");
  const budget = page.locator(".kit-budget");
  const inspect = async (plus) => {
    assert.equal(await range.inputValue(), String(plus));
    const stage = test.forge.stages[plus - 1];
    const values = await page.locator(".kit-projection tbody td:nth-child(4)").allTextContents();
    assert.deepEqual(values, stage.scores.map(String));
    const actual = await page.locator(".kit-payment b").allTextContents();
    assert.deepEqual(actual, stage.cost.filter(Boolean).map(String));
    assert.equal(await page.locator(".quick-stats strong").last().textContent(), "808");
    const visible = await range.evaluate((slider) => {
      const clip = slider.closest("#content").getBoundingClientRect();
      const box = slider.getBoundingClientRect();
      const bill = document.querySelector(".kit-budget").getBoundingClientRect();
      return (
        box.top >= clip.top &&
        bill.bottom <= clip.bottom &&
        slider === document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2)
      );
    });
    assert(visible);
  };
  await inspect(8);
  assert.match(await budget.innerText(), /缺 202[\s\S]*缺 2/);
  await shot(page, "same-grade");
  await range.press("Home");
  await inspect(1);
  await range.press("ArrowRight");
  await range.press("ArrowRight");
  await inspect(3);
  assert.match(await budget.innerText(), /缺 22/);
  // The real mine pays in the open panel. The slider and model keep the
  // chosen position, and this computation never spends the delivery.
  await page.clock.setFixedTime(s.time + 60000);
  await page.waitForFunction(() => document.querySelector(".kit-budget").innerText.includes("材料已备齐"));
  await inspect(3);
  assert.equal(await range.evaluate((slider) => document.activeElement === slider), true);
  await shot(page, "mine-arrival");
  await page.keyboard.press("Escape");
  await act(page, "kitReview");
  const scores = await page.locator(".kit-measures > div strong").allInnerTexts();
  assert.equal(scores[0].replace(/\s/g, ""), "900→808");
  await act(page, "kitReplace");
  assert.equal(await page.locator(".quick-stats strong").last().textContent(), "808");
  assert.equal(await page.locator(".quick-stats small").last().textContent(), "近卫秒伤");
  const stored = await saved(page);
  assert(stored.stock[1] >= 36);
  assert.equal(stored.stock[3], 7);
  assert.equal(stored.equip[0].plus, 8);
  assert.equal(stored.bag[s.bag.indexOf(piece)].plus, 0);
  assert.deepEqual(F.load(JSON.stringify(stored), stored.time), stored);
  await page.close();
  console.log("Verified the paid forge projection, live iron, actual scores and unchanged items");
}

async function grips({ profile, key, origin, ready, act, shot, saved }) {
  const PC = require("../../js/frost/desktop");
  const { g, s, i } = require("./grip-fixture")();
  const context = await profile();
  const page = await context.newPage();
  const prefs = PC.fresh();
  assert(PC.setting(prefs, "ink", 1));
  s.time = Date.now();
  s.paused = true;
  await page.clock.setFixedTime(s.time);
  await page.goto(origin + "empty");
  await page.evaluate(
    ({ key, s, prefs }) => {
      localStorage.setItem(key, JSON.stringify(s));
      localStorage.setItem("frost.pc.v1", JSON.stringify(prefs));
    },
    { key, s, prefs },
  );
  await page.goto(origin);
  await ready(page);
  const check = async () => {
    const receipt = await saved(page);
    for (const field of ["equip", "bag", "kits", "stock", "arsenal"])
      assert.deepEqual(receipt[field], s[field]);
    assert.deepEqual(F.load(JSON.stringify(receipt), receipt.time), receipt);
  };
  const options = page.locator(".grip-types button");
  const preview = options.last();
  const raw = options.first();
  const wear = page.locator(".grip-confirm");
  const stats = async (changed) => {
    assert.deepEqual(await options.locator("b").allTextContents(), ["85", "100"]);
    assert.equal(await preview.getAttribute("aria-pressed"), String(changed));
    assert.equal(await raw.getAttribute("aria-pressed"), String(!changed));
    assert.equal(await wear.count(), Number(changed));
    assert.equal(await page.locator(".quick-stats strong").last().textContent(), changed ? "115" : "98");
    assert.equal(await page.locator(".hm-metrics button b").first().textContent(), changed ? "100" : "85");
    assert.match(await page.locator(".kit-delta .trial-stats").first().textContent(), /暮林近卫秒伤/);
    assert.match(await page.locator(".grip-types small").first().textContent(), /当前普攻秒伤 92/);
    assert.match(
      await page.locator(".comparison .gear-heading b").first().textContent(),
      changed ? /赤锋·长剑/ : /赤锋·战戟/,
    );
    if (changed)
      assert.match(await page.locator("#grip-note").textContent(), /赤锋·战戟.*免费改为长剑并穿戴/);
    const clipped = await page.evaluate(() => {
      const panel = document.querySelector("#content");
      const box = panel.getBoundingClientRect();
      return [...panel.querySelectorAll(".grip-types button, .loot-actions button")]
        .filter((b) => {
          const r = b.getBoundingClientRect();
          return (
            b.scrollWidth > b.clientWidth + 1 ||
            r.left < box.left - 1 ||
            r.right > box.right + 1 ||
            r.top < box.top - 1 ||
            r.bottom > box.bottom + 1 ||
            !b.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))
          );
        })
        .map((b) => b.dataset.act);
    });
    assert.deepEqual(clipped, []);
    await check();
  };
  const output = page.locator(".outfit-preview .studio-tools output");
  const choose = async () => {
    await page.keyboard.press("i");
    await act(page, "tab:1");
    await act(page, "select:" + i);
    await stats(false);
  };
  await choose();
  await shot(page, "original-weapon");
  await preview.click();
  await stats(true);
  await shot(page, "grip-preview");
  const area = await page.locator("#mannequin").boundingBox();
  await page.mouse.move(area.x + area.width / 2, area.y + area.height / 2);
  await page.mouse.wheel(0, -86);
  await page.waitForFunction(
    () => document.querySelector(".outfit-preview .studio-tools output").textContent === "125%",
  );
  await raw.click();
  await stats(false);
  assert.equal(await output.textContent(), "100%");
  await preview.focus();
  await page.keyboard.press("Enter");
  await stats(true);
  assert.equal(await output.textContent(), "125%");
  await page.keyboard.press("Escape");
  await choose();
  await act(page, "lockItem:" + i);
  assert(g.lockItem(i));
  await act(page, "relocate:" + i);
  assert(K.transfer(g, false, [i]));
  await act(page, "store:1");
  await stats(false);
  await preview.click();
  await stats(true);
  await shot(page, "grip-chest");
  await page.keyboard.press("Tab");
  assert(await wear.evaluate((b) => b === document.activeElement));
  await page.keyboard.press("Enter");
  assert(K.equipGrip(g, K.tryGrip(g, 0, true)));
  await page.waitForSelector('[data-act="tab:0"].active');
  await check();
  await shot(page, "grip-worn");
  await context.close();
  console.log("Verified free weapon comparison, cancellation, zoom and deliberate chest confirmation");
}

// A deliberately full test vault. Earn the first loose drop in combat,
// then free exactly one chosen pack position without resuming the fight.
async function field({ profile, key, origin, ready, act, shot, saved }) {
  const { locker } = require("./fittings-fixture");
  const s = locker();
  const g = new F.World(s),
    kit = W.open(g);
  kit.blade = 3;
  assert(W.confirm(g, kit));
  const at = s.bag.findIndex((p) => require("../../js/frost/salvage").eligible(p));
  assert(at > 0 && s.bag[0].locked);
  s.paused = true;
  s.time = Date.now();
  const c = await profile(),
    p = await c.newPage();
  await p.clock.setFixedTime(s.time);
  await p.goto(origin + "empty");
  await p.evaluate(({ key, s }) => localStorage.setItem(key, JSON.stringify(s)), { key, s });
  await p.goto(origin);
  await ready(p);
  const ui = (sel) => p.locator(sel);
  const press = (key) => p.keyboard.press(key);
  const click = (cmd) => act(p, cmd);
  const pack = ui('[data-act="glPack"]'),
    label = ui(".gl-foot p"),
    plate = ui(".gl-part");
  const gear = async () => {
    const r = await saved(p);
    assert.deepEqual(r.bag, s.bag);
    assert.deepEqual(r.equip, s.equip);
    assert.deepEqual(r.kits, s.kits);
    assert.deepEqual(F.load(JSON.stringify(r), r.time), r);
  };
  await press("m");
  await click("kindling:1");
  await click("enter:0");
  await ready(p);
  const drops = ui("#nav [data-go=glean] em");
  await p.keyboard.down("j");
  try {
    for (let i = 0; i < 84 && !(await drops.isVisible()); i++) {
      if (i === 1 || i % 9 === 8) await press("q");
      if (i === 4 || i % 17 === 16) await press("r");
      await p.waitForTimeout(246);
    }
    assert(await drops.isVisible(), "opening volley leaves a loose item");
  } finally {
    await p.keyboard.up("j");
  }
  await press("b");
  await pack.waitFor();
  await click("glFrom:1");
  await click("glWear:1");
  await click("examine");
  await click("detail:1");
  await press("Escape");
  // Closing the loupe resets zoom. Adjust the book's own view, then
  // verify the player can keep it through a pack detour.
  const lens = ui(".gl-preview output");
  assert.equal(await lens.textContent(), "100%");
  await ui("#mannequin").focus();
  await press("ArrowLeft");
  await press("+");
  assert.equal(await lens.textContent(), "125%");
  const worn = await plate.textContent();
  const danger = await label.textContent();
  const product = () => ui('.gl-pick[aria-pressed="true"]').getAttribute("title");
  const first = await product();
  const paused = async () => {
    await plate.waitFor();
    assert.equal(await plate.textContent(), worn);
    assert.equal(await product(), first);
    assert.match(await ui('.gl-pick[aria-pressed="true"]').innerText(), /✦/);
    assert.equal(await ui('.gl-options [data-act="glFrom:1"].selected').count(), 1);
    assert.equal(await ui(".gl-preview output").textContent(), "125%");
    await gear();
  };
  assert.match(danger, /标记不能防止分解/);
  await click("glMark");
  assert.equal(await label.textContent(), danger);
  await shot(p, "field-risk");
  await click("glPack");
  assert(await ui('[data-act="scrap:0"]').isDisabled());
  assert(await ui('[data-act="store:1"]').isDisabled());
  await press("Escape");
  await paused();
  assert.equal(await label.textContent(), danger);
  await press("i");
  await click("select:" + at);
  await click("scrap:" + at);
  await press("Escape");
  await press("Escape");
  await paused();
  assert.equal(await label.textContent(), danger);
  await click("glPack");
  await click("select:" + at);
  await click("scrap:" + at);
  await click("confirmScrap");
  assert(g.salvage(at));
  await press("Escape");
  await paused();
  assert.equal(await pack.count(), 0);
  assert.match(await label.textContent(), /收入背包/);
  await shot(p, "field-room");
  await click("glWear:0");
  assert((await plate.textContent()).includes(first));
  await c.close();
  console.log(
    "Field ledger restored the same paused object, warning and zoom, then safely freed one chosen slot",
  );
}

async function salvage({ profile, key, origin, ready, act, shot, saved }) {
  const PC = require("../../js/frost/desktop");
  const { g, s, at, item, peer } = require("./salvage-fixture")();
  const context = await profile(),
    page = await context.newPage();
  const prefs = PC.fresh();
  assert(PC.setting(prefs, "ink", 1));
  await page.clock.setFixedTime(s.time);
  await page.goto(origin + "empty");
  await page.evaluate(
    ({ key, s, prefs }) => {
      localStorage.setItem(key, JSON.stringify(s));
      localStorage.setItem("frost.pc.v1", JSON.stringify(prefs));
    },
    { key, s, prefs },
  );
  await page.goto(origin);
  await ready(page);
  const check = async () => {
    const receipt = await saved(page);
    for (const k of ["equip", "bag", "kits", "stock", "arsenal", "delve"])
      assert.deepEqual(receipt[k], s[k]);
    assert.deepEqual(F.load(JSON.stringify(receipt), receipt.time), receipt);
  };
  const click = async (...commands) => {
    for (const command of commands) await act(page, command);
  };
  const get = (cmd) => page.locator('[data-act="' + cmd + '"]');
  const commit = page.locator('[data-act^="confirmScrap:"]');
  const geometry = async () => {
    const bad = await page.evaluate(() => {
      const root = document.querySelector("#content"),
        r = root.getBoundingClientRect();
      return [
        ...root.querySelectorAll(
          ".sv-intro button,.sv-steps button,.sv-list,.sv-offer,.sv-controls button,.sv-peer,.sv-score",
        ),
      ]
        .filter((e) => {
          const b = e.getBoundingClientRect();
          if (b.left < r.left - 1 || b.right > r.right + 1 || e.scrollWidth > e.clientWidth + 1)
            return true;
          if (e.closest(".sv-list") && !e.matches(".sv-list")) return false;
          return (
            b.top < r.top - 1 ||
            b.bottom > r.bottom + 1 ||
            !e.contains(document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2))
          );
        })
        .map((e) => e.dataset.act || e.className);
    });
    assert.deepEqual(bad, []);
  };
  await page.keyboard.press("i");
  assert.equal(await get("scrap:-1").innerText(), "逐件挑选");
  await click("scrap:-1");
  assert(await get("salvageReview").isDisabled());
  assert.equal(await commit.count(), 0);
  assert.equal(await page.locator('.sv-offer[data-chosen="true"]').count(), 0);
  assert.equal(await get("salvagePick:0").count(), 0);
  await geometry();
  await shot(page, "salvage-start");
  await click("salvageCompare:" + at);
  assert.match(
    await page
      .locator(".sv-peer")
      .allTextContents()
      .then((rows) => rows.join("")),
    /私库/,
  );
  assert(await page.locator(".sv-peer").filter({ hasText: peer.name }).count());
  await geometry();
  const visible = async () => {
    const box = await page.locator(".sv-list").boundingBox();
    const card = await page.locator(".sv-peer").filter({ hasText: peer.name }).first().boundingBox();
    assert(
      card.y >= box.y - 1 && card.y + card.height <= box.y + box.height + 1,
      "comparison is outside the visible scroll area",
    );
  };
  await visible();
  await shot(page, "salvage-compare");
  await click("salvagePick:" + at);
  assert(await get("salvageKeep").isVisible());
  await click("salvageKeep");
  assert(await get("salvageReview").isDisabled());
  await check();
  await click("salvagePick:" + at);
  const open = await get("salvageReview").boundingBox();
  await click("salvageReview");
  await geometry();
  const confirm = await commit.boundingBox();
  assert(confirm.x + confirm.width < open.x, "a second click could confirm a manual sale");
  assert.equal(await page.locator(".sv-offer").count(), 1);
  assert((await page.locator(".sv-list").textContent()).includes(item.name));
  assert(await get("salvageEdit").evaluate((b) => document.activeElement === b));
  await shot(page, "salvage-review");
  await page.keyboard.press("Escape");
  assert.equal(await commit.count(), 0);
  assert.equal(await get("salvagePick:" + at).getAttribute("aria-pressed"), "true");
  await visible();
  await page.keyboard.press("Escape");
  await check();
  await click("scrap:-1");
  assert(await get("salvageReview").isDisabled());
  await click("salvagePick:" + at);
  await get("salvageReview").focus();
  await page.keyboard.press("Enter");
  await commit.waitFor();
  assert(!(await commit.evaluate((b) => document.activeElement === b)));
  await commit.focus();
  await page.keyboard.press("Enter");
  assert(g.salvage(at));
  await get("scrap:-1").waitFor();
  await check();
  await page.reload();
  await ready(page);
  await check();
  console.log("Empty manual selection, actual chest comparison, safe review and exact one-piece refund");
  await context.close();
}

if (require.main === module) {
  desktop(
    "kit-parts",
    async (env) => {
      const only = process.argv.find((flag) => flag.endsWith("-only"));
      if (!only || only === "--newcomer-only") await newcomer(env);
      if (!only || only === "--first-only") await inspect(env, true);
      if (!only || only === "--locker-only") await inspect(env, false);
      if (!only || only === "--links-only") await links(env);
      if (!only || only === "--forge-only") await forge(env);
      if (!only || only === "--grip-only") await grips(env);
      if (!only || only === "--salvage-only") await salvage(env);
      if (!only || only === "--field-only") await field(env);
      if (!only || only === "--prints-only") await prints(env);
    },
    { timeout: 90000 },
  ).catch((e) => {
    console.error(e);
    process.exitCode = 1;
  });
}
module.exports = fixture;
