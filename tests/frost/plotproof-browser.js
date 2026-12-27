"use strict";
// An ordinary return from the first gate. Nothing is granted to the
// character. Each receipt is matched against the regular World methods.
const assert = require("node:assert/strict");
const F = require("../../js/frost/model"),
  campaign = require("./homecoming"),
  desktop = require("./pc-fixture");

function firstReturn() {
  const g = campaign.run(3);
  assert(g.forge(0));
  campaign.improve(g);
  g.advance(g.s.time + 12000);
  assert(g.enter(0));
  assert.equal(campaign.duel(g, true), "victory");
  g.home();
  g.advance(g.s.time + 12000);
  campaign.improve(g);
  assert.equal(g.s.paused, false);
  assert.deepEqual(F.load(JSON.stringify(g.s), g.s.time), g.s);
  return g;
}

async function verify({ context, open, origin, key, ready, check, act, saved, shot, rig = false }) {
  const g = firstReturn(), s = g.s;
  const now = Date.now();
  const page = await open(context, "empty");
  s.time = now;
  await page.clock.setFixedTime(now);
  await page.evaluate(({ key, s }) => {
    localStorage.setItem(key, JSON.stringify(s));
    localStorage.setItem("frost.quality", "fast");
  }, { key, s });
  await page.goto(origin);
  await ready(page);
  const settle = async () => {
    await page.waitForSelector("#transition", { state: "hidden" });
    await page.evaluate(() => new Promise((end) =>
      requestAnimationFrame(() => requestAnimationFrame(() => end()))));
    check();
  };
  const press = async (name) => {
    await page.keyboard.press(name);
    await settle();
  };
  const click = async (name) => {
    await act(page, name);
    await settle();
  };
  const visible = (sel) => page.waitForSelector(sel, { state: "visible" });
  const lot = async (i) => {
    const [x, y] = { 0: [353, 203], 2: [735, 203], 7: [353, 417], 8: [607, 417] }[i];
    await page.mouse.click(x, y);
    await visible('#window[data-page="lot"]');
    await settle();
  };
  const fits = async (label) => {
    const errors = await page.locator("#content").evaluate((root) => {
      const result = [];
      for (const el of [root, ...root.querySelectorAll(
        ".proof-material,.draft-cost,.proof-message,.proof-caption,.proof-ledger span,.proof-map button,.proof-strip span",
      )]) {
        if (el.offsetWidth && (el.scrollWidth - el.clientWidth > 1 || el.scrollHeight - el.clientHeight > 2))
          result.push(el.className + " " + el.innerText.slice(0, 38));
      }
      return result;
    });
    assert.deepEqual(errors, [], label);
    await shot(page, label);
  };
  const detail = async () => {
    const canvas = page.locator(".proof-stage canvas:visible");
    await canvas.waitFor();
    if (rig) return;
    return canvas.evaluate((c) => {
      const bytes = c.getContext("2d").getImageData(0, 0, c.width, c.height).data;
      let hash = 0, bright = 0;
      for (let k = 0; k < bytes.length; k += 52) {
        if (bytes[k] > 50 && bytes[k + 3] > 200) bright++;
        hash = Math.imul(31, hash) + bytes[k] + 7 * bytes[k + 1] + 53 * bytes[k + 2];
      }
      if (bright < 150) throw Error("No solid street image");
      return hash;
    });
  };
  const disabled = (which) => page.locator('[data-act="' + which + '"]:visible').isDisabled();
  const address = (site) => page.locator('.proof-map button[data-act="proofLot:' + site + '"]');
  const selected = async (site) => {
    const chosen = address(site);
    assert(await chosen.evaluate((b) =>
      b === document.activeElement && b.getAttribute("aria-pressed") === "true" && b.tabIndex === 0));
    assert.equal(await page.locator(".proof-map button").evaluateAll((buttons) =>
      buttons.filter((b) => !b.disabled && b.tabIndex >= 0).length), 1);
  };
  const verifySave = async () => {
    const local = await saved(page);
    assert.deepEqual(local.stock, s.stock);
    assert.deepEqual(local.buildings, s.buildings);
    assert.deepEqual(local.civic.goods, s.civic.goods);
    assert.equal(local.civic.open, s.civic.open);
    assert.equal(local.laps, s.laps);
    assert.deepEqual(F.load(JSON.stringify(local), local.time), local);
  };
  // On both sides of the first charter, E opens the relevant ledger
  // while a separate Z action talks to the person on the plaque.
  const street = async () => {
    await press("w");
    await visible("#strollHud");
    await press("g");
    await visible("#strollAct .neighbor-art");
    const person = (await read("#strollNear strong")).split("　")[0];
    const near = page.locator("#strollNear"), hail = page.locator("#strollHail");
    assert.equal(await near.getAttribute("aria-keyshortcuts"), "E");
    assert.equal(await hail.getAttribute("aria-keyshortcuts"), "Z");
    assert.equal(await hail.getAttribute("aria-label"), "与" + person + "交谈");
    assert((await near.innerText()).includes(s.civic.open ? "看委托" : "看开市令"));
    const plaque = await page.locator("#strollAct").boundingBox();
    const help = await page.locator(".street-help").boundingBox();
    assert(plaque.x >= 0 && plaque.x + plaque.width <= 960 && plaque.y + plaque.height < help.y);
    await press("e");
    if (s.civic.open) assert((await read(".ward-person")).includes(person));
    else await visible('[data-act="portFound"]');
    await press("Escape");
    await visible("#strollNear");
    await near.focus();
    await page.keyboard.press("Tab");
    assert(await hail.evaluate((button) => document.activeElement === button));
    if (s.civic.open) await page.keyboard.press("Enter");
    else await hail.click();
    await visible("#fireside");
    assert.equal(await read("#speakerName"), person);
    await press("Escape");
    await visible("#strollHail");
    assert(await hail.evaluate((button) => document.activeElement === button));
    await press("Escape");
    await visible("#buildHud");
    await verifySave();
  };
  const read = (selector) => page.locator(selector).first().innerText();
  await press("b");
  await visible("#buildHud");
  await lot(8);
  assert.match(await read(".proof-catalog"), /比较 2 块空地/);
  await click("plan:4");
  await click("style:2");
  await click("turn:1");
  await click("atelierTab:1");
  await click("atelierPart:3");
  await click("atelierPart:10");
  await click("atelierTab:3");
  await selected(8);
  const far = await detail();
  assert.match(await read(".proof-ledger"), /铁矿\+3[\s\S]*铁矿\+5/);
  const offer = page.locator('[data-act="proofLot:7"].proof-offer');
  assert(await offer.isVisible());
  assert.match(await offer.getAttribute("title"), /本楼商路 铁矿\+2/);
  await offer.hover();
  assert.match(await read(".proof-caption"), /08 号地块 · 本楼商路 铁矿\+2/);
  for (const site of [3, 5]) {
    const blocked = address(site);
    assert(await blocked.isDisabled());
    const { x, y, width, height } = await blocked.boundingBox();
    await page.mouse.click(x + width / 2, y + height / 2);
    assert.equal(await address(8).getAttribute("aria-pressed"), "true");
  }
  await address(8).focus();
  await press("ArrowLeft");
  await selected(7);
  await press("ArrowRight");
  await selected(8);
  await press("Tab");
  assert(await page.locator(".proof-ledger :focus").count());
  await press("Shift+Tab");
  await selected(8);
  await click("proofLot:7");
  await selected(7);
  const near = await detail();
  if (!rig) assert.notEqual(near, far);
  assert.match(await read(".proof-ledger"), /铁矿\+5[\s\S]*铁矿\+3/);
  assert.equal(await page.locator(".proof-material .resource:visible").count(), 3);
  await fits("linked-mine");
  await click("proofToggle");
  assert(await disabled("construct"));
  if (!rig) assert.notEqual(await detail(), near);
  await click("proofToggle");
  await click("proofLight");
  if (!rig) assert.notEqual(await detail(), near);
  await click("atelierTab:0");
  assert.equal(await page.locator(".showpiece").getAttribute("data-sky"), "night");
  await page.locator('.draft-controls nav [data-act="atelierTab:3"]').click();
  await settle();
  await selected(7);
  assert.equal(await page.locator(".proof-stage").getAttribute("data-sky"), "night");
  await click("proofEye:1");
  await page.setViewportSize({ width: 1280, height: 720 });
  await settle();
  await fits("moonlit");
  // The party must keep earning and refreshing the same open desk.
  const tradeRow = page.locator(".proof-ledger span[tabindex]").first();
  await tradeRow.focus();
  const line = await tradeRow.getAttribute("title");
  await page.clock.setFixedTime(now + 24000);
  await settle();
  assert(g.advance(now + 24000));
  assert(await tradeRow.evaluate((e) => e === document.activeElement));
  assert.equal(await tradeRow.getAttribute("title"), line);
  assert.equal(await read(".proof-caption"), line);
  await page.setViewportSize({ width: 960, height: 600 });
  await settle();
  await click("turn:-1");
  await press("Control+z");
  await click("construct");
  assert(g.build(7, { type: 4, skin: F.plans[4].roof, style: 2, turn: 1, ornament: 0, joinery: [3, 0, 2, 0, 0] }));
  await verifySave();
  await lot(0);
  await click("upgradeSite");
  assert(g.upgrade(s.buildings[0]));
  await verifySave();
  await lot(7);
  await selected(7);
  await click("proofLot:8");
  await selected(8);
  await press("ArrowUp");
  await selected(4);
  await press("ArrowDown");
  await selected(8);
  await click("proofAsk");
  await fits("confirm-move");
  await click("proofCancel");
  await verifySave();
  await click("proofAsk");
  await click("proofApprove");
  assert(g.relocate(7, 8));
  assert(g.upgrade(s.buildings.at(-1)));
  await verifySave();
  await street();
  await lot(7);
  await click("catalog:1");
  await click("plan:10");
  await click("atelierTab:3");
  assert.match(await read(".draft-legend"), /赠货仅一次，不计入产量/);
  assert.equal(await read('[data-act="construct"]'), "建造并开市");
  await fits("first-charter");
  await click("construct");
  assert(g.build(7, { type: 10, skin: F.plans[10].roof, style: 0, turn: 0, ornament: 0 }));
  await verifySave();
  await street();
  await page.reload();
  await ready(page);
  await verifySave();
  await press("b");
  await lot(8);
  await selected(8);
  assert(await disabled("upgradeSite"), "third floor must require hall three");
  assert.match(await read(".proof-message"), /议事厅升至 3 级/);
  await fits("reloaded-mine");
  await press("Escape");
  await lot(2);
  await click("catalog:1");
  const depot = page.locator('[data-act="plan:14"]');
  await depot.focus();
  const shortfall = () => depot.locator(".proof-material.warning").count();
  const short = () => F.plans[14].cost.filter((n, i) => n > s.stock[i]).length;
  assert.equal(await shortfall(), short());
  const old = short();
  await page.clock.setFixedTime(now + 48000);
  await settle();
  assert(g.advance(now + 48000));
  assert(short() < old);
  assert.equal(await shortfall(), short());
  assert(await depot.evaluate((e) => e === document.activeElement));
  await press("Escape");
  await press("Escape");
  await verifySave();
  // Even if the next storey is still locked, the player can hand a
  // tentative lot to district planning. No construction fee is charged.
  await press("b");
  await lot(8);
  await click("startMove");
  assert.equal(await page.locator('[data-act="moveParcel"]').count(), 0);
  await press("Escape");
  await lot(8);
  await click("proofLot:7");
  await click("startMove");
  assert.equal(await read('[data-act="moveParcel"]'), "确认互换");
  assert.equal(await read('[data-act="clearParcel"]'), "取消换址");
  assert.match(await read(".trade-command h3"), /矿场 与 市集 互换/);
  assert.match(await read(".trade-command small"), /东内街4号 ⇄ 西内街4号 · 免费，不升级/);
  await shot(page, "free-swap");
  await verifySave();
  await click("clearParcel");
  assert.equal(await page.locator('[data-act="moveParcel"]').count(), 0);
  await press("Escape");
  await lot(8);
  await click("proofLot:2");
  await click("startMove");
  assert.equal(await read('[data-act="moveParcel"]'), "确认搬迁");
  assert.match(await read(".trade-command small"), /东内街4号 → 东外街2号 · 免费，不升级/);
  await verifySave();
  await click("moveParcel");
  assert(g.relocate(8, 2));
  await verifySave();
}

module.exports = { firstReturn, verify };
if (require.main === module)
  desktop("plotproof", verify, { width: 960, height: 600, timeout: 150000 }).catch((e) => {
    console.error(e);
    process.exitCode = 1;
  });
