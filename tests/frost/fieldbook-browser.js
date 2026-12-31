"use strict";
// Follow the ribbon from a live campaign into each of the three optional
// journeys. No preview code may spend town resources or grant victories.
const assert = require("node:assert/strict");
const desktop = require("./pc-fixture");
const { opening } = require("./first-snow");
const F = require("../../js/frost/model");
const wide = process.argv.includes("--wide");
async function examine({ open, origin, key, context, ready, saved, shot, act, check }) {
  const s = wide ? opening({ farm: true }).s : F.initial(0);
  // The wide fixture owns a physical trophy. A new knight should see the weapon comparison instead.
  if (wide) s.bag.push(...require("./homecoming").voyage(1).s.bag.slice(0, 4));
  s.time = Date.now();
  s.sound = false;
  const p = await open(context, "empty");
  await p.clock.setFixedTime(s.time);
  await p.evaluate(
    ([key, s]) => {
      localStorage.setItem(key, JSON.stringify(s));
      localStorage.setItem("frost.quality", "fast");
    },
    [key, s]
  );
  await p.goto(origin);
  await ready(p);
  const press = (k) => p.keyboard.press(k);
  const see = (sel) =>
    p
      .locator(sel + ":visible")
      .first()
      .waitFor();
  const none = async () => {
    for (const id of ["#veil", "#transition"]) await p.locator(id).waitFor({ state: "hidden" });
    check();
  };
  const page = async (n) => {
    await see('#window[data-page="fieldbook"]');
    await press(String(n));
    await see(`[data-act="leafPage:${n - 1}"][aria-pressed="true"]`);
    assert.equal(await p.locator(".leaf-tabs button").count(), 9);
    check();
  };
  const photo = async (label) => {
    await p.mouse.move(5, 4);
    const clips = await p.locator(".leaf-board").evaluate((node) =>
      [...node.querySelectorAll("button,.leaf-quote,.leaf-progress")]
        .filter((b) => {
          const r = b.getBoundingClientRect();
          return (
            r.width &&
            (r.left < -0.5 ||
              r.top < -0.5 ||
              r.right > innerWidth + 0.5 ||
              r.bottom > innerHeight + 0.5 ||
              b.scrollWidth > b.clientWidth + 2 ||
              b.scrollHeight > b.clientHeight + 2)
          );
        })
        .map((b) => b.dataset.act || b.className)
    );
    assert.deepEqual(clips, []);
    await shot(p, label);
  };
  await press("F1");
  await page(1);
  await photo("gate");
  await see('[data-act="leafOrders"]');
  await page(2);
  await photo("orders");
  await press("Shift+y");
  await see('[data-act="leafOrders"]');
  if (wide) await act(p, "leafOrders");
  else await press("y");
  await see('#window[data-page="tactics"] [data-act="abTry"]');
  await press("Escape");
  await see('#window[data-page="gates"]');
  await press("Escape");
  await none();
  await press("F1");
  await page(4);
  assert.match(await p.textContent('[data-act="leafFit"]'), wide ? /自动配装/ : /七兵试锋/);
  await photo("fitting");
  if (wide) await press("y");
  else await act(p, "leafFit");
  if (wide) await see('#sparring [data-sp="auto"][aria-pressed="true"]');
  else await see('#sparring [data-sp="pool"][aria-pressed="true"]');
  await p.waitForFunction(() => document.querySelector(".sp-count span")?.textContent.startsWith("已完成"));
  if (!wide) {
    assert.match(await p.textContent("#sparring .sp-explain"), /暮林/);
    assert.equal(await p.locator("#sparring tbody tr").count(), 7);
  }
  await shot(p, "first-outfit");
  await press("Escape");
  await see('#sparring [data-sp="pool"][aria-pressed="false"]');
  if (!wide) {
    assert.match(await p.textContent('#sparring [data-sp="auto"]'), /配装条件/);
    await press("a");
    await see('#sparring [data-sp="pool"][aria-pressed="true"]');
    await press("Escape");
  }
  await press("Escape");
  await p.locator("#sparring").waitFor({ state: "hidden" });
  await see('#window[data-page="bag"]');
  await press("Escape");
  await none();
  await press("F1");
  await page(9);
  await photo("signal");
  await press("ArrowRight");
  await see('[data-act="leafPage:0"][aria-pressed="true"]');
  await press("ArrowLeft");
  await see('[data-act="leafPage:8"][aria-pressed="true"]');
  await act(p, "leafGo:primary");
  await see('#window[data-page="windpost"]');
  await press("Escape");
  await none();
  await press("F1");
  await page(8);
  await photo("home");
  await act(p, "leafGo:primary");
  if (wide) {
    await see("#lodgeHud .ld-tools");
    await press("Escape");
  }
  await see('#southHud [data-sq="draft:interior"]');
  await press("Escape");
  await see("#southHud");
  await press("F6");
  await p.locator("#southHud").waitFor({ state: "hidden" });
  await none();
  await press("F1");
  await page(7);
  await act(p, "leafMark");
  assert.equal((await saved(p)).bookmark, 6);
  await photo("ride");
  await p.reload();
  await ready(p);
  await press("F1");
  await see('[data-act="leafPage:6"][aria-pressed="true"]');
  await act(p, "leafMark");
  assert.equal((await saved(p)).bookmark, 0);
  await act(p, wide ? "leafGo:extra" : "leafGo:side");
  await see(wide ? ".wp-tabs" : ".rn-spread");
  await press(wide ? "l" : "j");
  await see('[data-act="rwLanes"]');
  await press("m");
  await none();
  await see("#roamGuide");
  await press("t");
  await see('#window[data-page="leave"]');
  await act(p, "home");
  await none();
  const city = await saved(p);
  assert.deepEqual(city.civic.south, s.civic.south);
  for (const name of ["stock", "bag", "equip", "quest", "lanes", "moot", "tour"])
    assert.deepEqual(city[name], s[name], name);
  check();
  console.log(
    "Two shortcuts, three visits and a persistent bookmark passed",
    wide ? "across a working district" : "before first construction"
  );
}
desktop(wide ? "binder-wide" : "binder", examine, {
  width: wide ? 1536 : 960,
  height: wide ? 960 : 540,
  timeout: 140000,
}).catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
