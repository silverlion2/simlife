"use strict";
// A public campaign and a real southern settlement. No injected rig,
// clock or event bypasses. J, G and E use the same input as a desktop player.
const assert = require("node:assert/strict");
const desktop = require("./pc-fixture");
const campaign = require("./campaign");
const F = require("../../js/frost/model");
const C = require("../../js/frost/civic");
const W = require("../../js/frost/watch");
const N = require("../../js/frost/neighbors");
const B = require("../../js/frost/borough");

function profile() {
  const s = campaign(),
    g = new F.World(s);
  const landing = B.quote(s, B.settlement());
  assert.equal(landing.error, "");
  assert(landing.afford && C.develop(g, landing));
  assert(W.charter(g, -1));
  const roads = C.roadMap(s.civic.paving);
  assert(W.deploy(g, 0, s.buildings[0].site, false, F.plots, roads));
  assert(W.deploy(g, 1, 7, true, F.plots, roads));
  assert(W.deploy(g, 1, 8, false, F.plots, roads));
  for (let id = 0; id < 3; id++) assert(W.train(g, id, 0));
  s.paused = true;
  s.sound = false;
  s.time = Date.now();
  assert.deepEqual(F.load(JSON.stringify(s), s.time), s);
  return s;
}

const fine = process.argv.includes("--fine");
const steady = process.argv.includes("--steady");
const freight = process.argv.includes("--freight");
async function verify({ context, key, origin, open, ready, saved, shot, check }) {
  const s = profile();
  const p = await open(context, "empty");
  if (steady) await p.emulateMedia({ reducedMotion: "reduce" });
  await p.clock.setFixedTime(s.time);
  await p.evaluate(
    ({ s, key, fine }) => {
      localStorage.setItem(key, JSON.stringify(s));
      localStorage.setItem("frost.quality", fine ? "fine" : "fast");
    },
    { s, key, fine },
  );
  await p.goto(origin);
  await ready(p);
  const press = (code) => p.keyboard.press(code);
  const wait = (selector) => p.locator(selector).first().waitFor({ state: "visible" });
  const gone = (selector) => p.locator(selector).first().waitFor({ state: "hidden" });
  const frame = async () => {
    await p.evaluate(
      () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))),
    );
    check();
  };
  const snap = async (label) => {
    await frame();
    await shot(p, (steady ? "steady-" : "") + (fine ? "fine-" : "") + label);
  };
  const read = (label) =>
    p.waitForFunction((label) => {
      const plaque = document.getElementById("strollAct");
      return plaque && plaque.offsetWidth !== 0 && plaque.textContent.includes(label);
    }, label);
  const compare = async () => {
    const now = await saved(p);
    for (const field of ["stock", "civic", "buildings", "company", "tide", "saga", "tick", "laps", "route"])
      assert.deepEqual(now[field], s[field], "street inspection touched " + field);
    check();
  };
  await press("b");
  await wait("#buildHud");
  await press("w");
  await wait("#streetWatch");
  if (freight) {
    await press("F6");
    await read("南堤桥门");
    await p.keyboard.down("w");
    try {
      await p.waitForFunction(() => document.querySelector("#streetTitle")?.textContent.includes("I2"));
    } finally {
      await p.keyboard.up("w");
    }
    await p.mouse.move(481, 254);
    await p.mouse.down({ button: "right" });
    await p.mouse.move(481, 345, { steps: 2 });
    await p.mouse.up({ button: "right" });
    const approach = () =>
      p.waitForFunction(() => {
        const el = document.querySelector("#strollAct");
        return el?.offsetWidth && /今夜预计运送|今夜计划/.test(el.innerText) && el.innerText.includes("追踪");
      });
    await approach();
    await snap("freight-stride");
    // Read the public address on the exact keydown. A different cart
    // may already be passing by the time a screenshot has been saved.
    const receipt = p.evaluate(
      () =>
        new Promise((resolve) =>
          window.addEventListener(
            "keydown",
            () => {
              const el = document.querySelector("#strollAct");
              resolve([el.querySelector("strong")?.innerText, el.querySelector("small")?.innerText]);
            },
            { capture: true, once: true },
          ),
        ),
    );
    await approach();
    await press("e");
    const [plate, order] = await receipt;
    assert.match(plate, /配送车去程|空车回程|停靠取货|停靠卸货/);
    assert.match(order, /→.*今夜/);
    const name = plate.split(/[ 　·]/)[0];
    await wait("#southHud .sq-heading");
    const heading = await p.innerText("#southHud .sq-heading");
    assert(heading.includes(name), "wrong workshop for " + plate + " " + heading);
    const source = heading.match(/[A-Q]\d+/)[0];
    const target = order.match(/[A-Q]\d+|老城仓库/g).find((address) => address !== source);
    const trip = p.locator("#southHud .sq-trip");
    await trip.waitFor();
    assert((await trip.innerText()).includes(target));
    await snap("freight-desk");
    await trip.click();
    if (target === "老城仓库") {
      await wait(".sq-modal");
      assert.match(await p.innerText(".sq-modal"), /全城仓库/);
      await press("Escape");
      await gone(".sq-modal");
    } else {
      const workshop = B.ground.find((i) => B.address(i) === source);
      const service = B.types.find((t) => t.name === name);
      await wait('#southHud .sq-paths .on[data-sq="path:' + service.k + '"]');
      assert((await p.innerText(".sq-heading")).includes(target));
      await snap("freight-door");
      await p.locator('#southHud [data-sq="locate:' + workshop + '"]').click();
      assert((await p.innerText(".sq-heading")).includes(source));
      assert.equal(await trip.count(), 0);
    }
    await press("j");
    await wait("#strollHud");
    await read(name);
    await snap("freight-return");
    await compare();
    console.log("PASS followed", plate, order, "to", heading.replaceAll("\n", " "));
    return;
  }
  for (let id = 0; id < 3; id++) {
    const service = W.services[id];
    await press("j");
    await read(service.title);
    await read(service.name);
    const plan = C.inspect(s).patrol.patrols[id];
    const caption = await p.locator("#strollAct small").textContent();
    assert(caption.includes("覆盖 " + plan.sites.length + " 栋"));
    assert.equal(caption.includes("驻守"), plan.from === plan.to);
    assert.equal(caption.includes("→"), plan.from !== plan.to);
    const placement = await p.locator("#strollAct").evaluate((el) => {
      const { left, right } = el.getBoundingClientRect();
      const gap = Math.abs((left + right) / 2 - innerWidth / 2) / innerWidth;
      return left > 4 && right < innerWidth - 4 && gap >= 0.2;
    });
    assert(placement, "crew plaque sits on the driver's side and leaves the wheel visible");
    if (id === 1) await press("l");
    if (fine && !steady) {
      // Wait through the reach using the same 180 ms frame cap as play.js.
      await p.evaluate(
        () =>
          new Promise((done) => {
            let previous = performance.now(),
              elapsed = 0;
            function waitForTool(now) {
              elapsed += Math.max(0, Math.min(180, now - previous));
              previous = now;
              if (elapsed >= 1520) done();
              else requestAnimationFrame(waitForTool);
            }
            requestAnimationFrame(waitForTool);
          }),
      );
    }
    await snap(["engine", "medicine", "winch"][id]);
    await press("e");
    await wait(".watch-ledger");
    assert((await p.locator(".watch-ledger").innerText()).includes(service.title));
    await press("Escape");
    await wait("#strollHud");
    await read(service.title);
    await compare();
  }
  // Revisit the first crew after the others. No stale ordinary coat should
  // be visible behind the high-detail one, including at night.
  await press("j");
  await read(W.services[0].title);
  await press("l");
  await press("h");
  await snap("night");
  await press("h");
  await wait("#strollHud");
  await press("l");
  const known = N.residents.filter((_, i) => N.known(s, i));
  const seen = new Set();
  for (let i = 0; i < known.length; i++) {
    await press("g");
    await wait("#strollAct .neighbor-art");
    await frame();
    const label = await p.locator("#strollAct").innerText();
    assert.equal(await p.locator("#strollAct").getAttribute("data-driver"), "");
    const who = known.find((person) => label.includes(person.name));
    assert(who, "G should focus a resident, found " + label);
    seen.add(who.name);
    if (i === 0 || i === 1 || i === 5) await snap("neighbor-" + i);
    if (i === 0) {
      await press("z");
      await wait('#fireside [data-answer="tale"]');
      assert.equal(await p.locator("#speakerName").innerText(), who.name);
      await snap("talk");
      await press("Escape");
      await gone("#fireside");
      await wait("#strollHud");
      await read(who.name);
      await snap("return");
    }
  }
  assert.equal(seen.size, known.length);
  await press("F6");
  await wait("#strollHud");
  await p.waitForFunction(() => document.querySelector("#streetTitle")?.textContent.includes("南堤"));
  await snap("southern-lane");
  await press("j");
  await read(W.services[1].title);
  await snap("back-to-medicine");
  await press("Escape");
  await wait("#buildHud");
  await press("Escape");
  await ready(p);
  await compare();
  console.log("PASS inspected three crews,", seen.size, "neighbors, season, talk and southern lane");
}
if (require.main === module)
  desktop("streetcraft", verify, {
    width: fine ? 1280 : 960,
    height: fine ? 720 : 600,
    timeout: freight ? 132000 : 56000,
  }).catch((e) => {
    console.error(e);
    process.exitCode = 1;
  });
