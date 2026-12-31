"use strict";
const assert = require("node:assert/strict");
const desktop = require("./pc-fixture");
const S = require("../../js/frost/sparring");
const F = require("../../js/frost/model");
const A = require("../../js/frost/arsenal");
const earned = require("./fittings-browser");
const wide = process.argv.includes("--wide");
const armory = (s) => ({
  equip: s.equip,
  bag: s.bag,
  kits: s.kits,
  lattice: s.lattice,
  arsenal: s.arsenal,
  discipline: s.discipline,
  talents: s.talents,
  quarry: s.quarry,
  heritage: s.heritage,
  points: s.points,
  storm: s.storm,
});
function observe() {
  // Instrument only the test profile. Inspect resource counts after
  // disposal, without exposing any World or renderer in the shipped app.
  const open = FrostSparringUI.open;
  FrostSparringUI.open = function (g, v, ...args) {
    window.trialWorld = g;
    window.trialHost = v;
    return open(g, v, ...args);
  };
}
async function fit(p) {
  const bad = await p.evaluate(() => {
    const errors = [];
    const visible = [
      ...document.querySelectorAll(
        "#sparring button,#sparring select,#sparring .sp-sum,#sparring .sp-live,#sparring .sp-track,#sparring .sp-frame,#sparring .sp-note,#sparring .sp-lineup,#sparring .sp-diff"
      ),
    ];
    for (const b of visible) {
      const box = b.getBoundingClientRect();
      if (!box.width || !box.height) continue;
      if (b.closest("tbody") && b.closest(".sp-grid").scrollHeight > b.closest(".sp-grid").clientHeight)
        continue;
      const label = b.dataset.sp || b.id || b.className;
      if (
        box.left < -0.1 ||
        box.top < -0.1 ||
        box.right > innerWidth + 0.1 ||
        box.bottom > innerHeight + 0.1 ||
        b.scrollWidth > b.clientWidth + 1 ||
        b.scrollHeight > b.clientHeight + 1
      )
        errors.push([
          label,
          box.x,
          box.y,
          box.width,
          b.scrollWidth - b.clientWidth,
          b.scrollHeight - b.clientHeight,
        ]);
      if (
        b.matches("button,select") &&
        !b.contains(document.elementFromPoint(box.x + box.width * 0.5, box.y + box.height * 0.5))
      )
        errors.push(["covered", label]);
    }
    return errors;
  });
  assert.deepEqual(bad, []);
}
async function play({ open, origin, context, ready, act, check, shot, key, saved }) {
  const p = await open(context, "empty"),
    s = wide ? earned() : F.initial(1);
  s.time = Date.now();
  s.paused = true;
  await p.evaluate(
    ({ key, s }) => {
      localStorage.setItem(key, JSON.stringify(s));
      localStorage.setItem("frost.tutorial", "true");
      localStorage.setItem("frost.quality.feedback", "1");
    },
    { key, s }
  );
  await p.goto(origin);
  await ready(p);
  await p.evaluate(observe);
  const press = (code) => p.keyboard.press(code);
  const entry = p.locator('#content [data-act="spar"]:visible');
  const spar = (cmd) => p.locator('#sparring [data-sp="' + cmd + '"]').first();
  const visible = () => p.waitForSelector('#sparring[data-state="ready"]');
  const time = (tick) =>
    p.waitForFunction(
      (k) =>
        Number(document.querySelector(".sp-track")?.getAttribute("aria-valuenow")) === k &&
        document.querySelector(".sp-clock").textContent.endsWith("/ 4 s"),
      tick
    );
  const seek = async (tick) => {
    await p.locator(".sp-track").focus();
    await press("Home");
    await time(0);
    if (tick === 160) {
      await press("End");
      return time(tick);
    }
    if (!tick) return;
    const rail = await p.locator(".sp-track").boundingBox();
    await p.mouse.click(rail.x + (rail.width * tick) / 160, rail.y + 1);
    await time(tick);
  };
  const title = (side) =>
    p.locator('[data-item="' + side + '"]').evaluate((e) => e.selectedOptions[0].text);
  const option = async (side, pattern) => {
    const select = p.locator('[data-item="' + side + '"]');
    const names = await select.locator("option").allTextContents();
    const pick = names.find((label) => pattern.test(label));
    assert(pick, "missing " + pattern + " in " + names);
    await select.selectOption({ label: pick });
    return pick;
  };
  const marks = async () =>
    p.locator(".sp-trail i").evaluateAll((rows) => rows.map((r) => Number(r.dataset.at)));
  const pool = async (label) => {
    await press("b");
    await p.waitForFunction(() =>
      document.querySelector(".sp-count span").textContent.startsWith("已完成")
    );
    await fit(p);
    await shot(p, label);
  };
  const end = async (cmd = "Escape") => {
    if (cmd === "carry") await spar(cmd).click();
    else await press(cmd);
    await p.locator("#sparring").waitFor({ state: "detached" });
    await entry.waitFor();
    const read = await p.evaluate(() => ({
      snapshot: trialWorld.s,
      theater: !!trialHost.sparring,
      scissor: trialHost.studio.getScissorTest(),
      gpu: { ...trialHost.studio.info.memory, programs: trialHost.studio.info.programs.length },
      canvas: trialHost.studio.domElement.isConnected,
      error: trialHost.studio.getContext().getError(),
    }));
    assert.deepEqual(armory(read.snapshot), armory(s));
    assert(!read.theater && !read.scissor && !read.canvas && !read.error);
    if (cmd === "Escape") assert(await entry.evaluate((b) => b === document.activeElement));
    check();
    return read.gpu;
  };
  await press("i");
  if (wide) await act(p, "tab:0");
  await entry.waitFor();
  await shot(p, "equipment");
  const t = Date.now();
  await entry.click();
  await visible();
  console.log("First dual render in", Date.now() - t, "ms");
  await fit(p);
  const pair = S.options(new F.World(structuredClone(s)));
  const left = S.run(s, s.equip),
    right = S.run(s, pair.right.s.equip);
  const stops = [...new Set([...left.marks, ...right.marks].map((m) => m.tick))].sort((a, b) => a - b);
  assert.deepEqual(
    await marks(),
    [...left.marks, ...right.marks].map((m) => m.tick)
  );
  assert((await title(0)).includes(s.equip[0].name));
  assert((await title(1)).includes(A.names[0][(A.profile(s.equip[0]).skin + 1) % 7]));
  await seek(0);
  await press("ArrowDown");
  await time(stops[0]);
  const actual = await p.locator(".sp-live").allTextContents();
  assert.deepEqual(
    actual.map((t) => Number(t.replace(/\D/g, ""))),
    [left, right].map((b) => b.tape[stops[0]].total)
  );
  await shot(p, "impact");
  await press("ArrowRight");
  await time(stops[0] + 1);
  await press("ArrowLeft");
  await time(stops[0]);
  await press("ArrowDown");
  await time(stops[1]);
  await press("ArrowUp");
  await time(stops[0]);
  await press("g");
  assert.match(await spar("speed").textContent(), /正常/);
  await press("c");
  assert.equal(await spar("tilt").getAttribute("aria-pressed"), "true");
  const frame = await p.locator(".sp-canvas").boundingBox();
  const x = frame.x + frame.width * 0.29,
    y = frame.y + frame.height * 0.4;
  await p.mouse.move(x, y);
  await p.mouse.down();
  await p.mouse.move(x - 72, y + 4, { steps: 2 });
  await p.mouse.up();
  await p.mouse.wheel(0, -120);
  await shot(p, "overhead");
  await press("0");
  await seek(160);
  await shot(p, "closing");
  await press("Home");
  await time(0);
  await press("Space");
  await p.waitForFunction(
    () => Number(document.querySelector(".sp-track").getAttribute("aria-valuenow")) > 15
  );
  await press("Space");
  await pool("weapons");
  assert.equal(await p.locator("tbody tr:visible").count(), 7);
  assert.match(await p.locator(".sp-count").textContent(), /252.*252/);
  await spar("sort:1").click();
  const values = await p.locator("#sparring tbody tr td:nth-child(3)").allTextContents();
  const numbers = values.map((v) => Number(v.replaceAll(",", "")));
  assert.deepEqual(
    numbers,
    numbers.slice().sort((a, b) => b - a)
  );
  await p.locator('#sparring tr [data-sp^="sample:"][data-sp$=":2"]').first().click();
  await visible();
  await seek(0);
  await press("ArrowDown");
  await time(Math.min(...(await marks())));
  await shot(p, "spells");
  await press("4");
  await visible();
  await seek(0);
  await press("ArrowDown");
  await time(Math.min(...(await marks())));
  await shot(p, "beast");
  assert.equal((await p.locator(".sp-live").first().innerText()).startsWith("承伤"), true);
  if (!wide) {
    await p.locator(".sp-target").evaluate((el) => {
      if (el.options.length !== 1) throw Error("unearned targets");
    });
    await option(1, /双刃/);
    await visible();
    await end("carry");
    assert(await p.locator('[data-act="form:6"].active').count());
    const memory = [];
    for (let i = 0; i < 3; i++) {
      await press("y");
      await visible();
      await seek(0);
      memory.push(await end());
    }
    console.log("Repeated dual render", memory);
    for (const k of ["textures", "geometries", "programs"]) assert(memory[2][k] <= memory[0][k] + 1, k);
    await press("y");
    await p.waitForSelector("#sparring");
    await end();
    await shot(p, "returned");
  } else {
    await p.locator(".sp-target").selectOption("2");
    await visible();
    await seek(0);
    await press("ArrowDown");
    await time(Math.min(...(await marks())));
    await shot(p, "owl");
    await end();
    await act(p, "tab:1");
    await act(p, "select:0");
    await press("y");
    await visible();
    await pool("chest");
    const next = await option(1, /私库 1/);
    assert(next.includes(s.kits.chest[0].name));
    await end("carry");
    assert(await p.locator('[data-act="store:1"].active').count());
    assert(await p.locator('.loot-grid [data-act="select:0"].chosen').count());
    await shot(p, "picked");
    await act(p, "tab:4");
    await act(p, "family:3");
    await act(p, "tailorOpen");
    await press("y");
    await visible();
    assert.match(await title(1), /试搭/);
    await seek(0);
    await fit(p);
    await shot(p, "fittings");
    await end();
    await act(p, "tailorBack");
    await act(p, "tab:5");
    await press("y");
    await visible();
    await pool("plans-batch");
    const plans = await p.locator("#sparring tbody tr th").allTextContents();
    assert.equal(plans.length, 3);
    assert(s.kits.plans.every((plan) => plans.some((text) => text.includes(plan.name))));
    await press("b");
    await option(1, new RegExp(s.kits.plans[1].name));
    await visible();
    await seek(0);
    await fit(p);
    await shot(p, "plans");
    await end();
  }
  assert.deepEqual(armory(await saved(p)), armory(s));
  console.log("PASS paired PC equipment, timeline, matrix, selection and rollback");
}
desktop(wide ? "sparring-wide" : "sparring", play, {
  width: wide ? 1536 : 960,
  height: wide ? 900 : 600,
  timeout: 75000,
}).catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
