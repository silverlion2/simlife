"use strict";
// Drive the desktop controls from an empty PC profile. The observer only
// reads the view. Attacks, capture, presses and focus changes all use the
// production canvas, keyboard and simulation.
const desktop = require("./pc-fixture");
const assert = require("node:assert/strict");
const scaled = process.argv.includes("--scaled");
const size = scaled ? [2400, 1350] : [960, 600];
desktop(
  "mouse-walk-" + size[0],
  async ({ open, shot, ready, act, check }) => {
    const p = await open();
    const press = (k) => p.keyboard.press(k);
    const frame = () =>
      p.evaluate(
        () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))),
      );
    await ready(p);
    await press("k");
    for (const a of ["yard", "practiceMode:0", "practiceStart"]) await act(p, a);
    await ready(p);
    await p.evaluate(() => {
      const step = FrostMouseWalk.step;
      FrostMouseWalk.step = (view, dt) => {
        FrostMouseWalk.step = step;
        window.field = view;
        return step(view, dt);
      };
    });
    await p.waitForFunction(() => window.field?.game.practice?.mode === 0);
    const onGround = (sign) =>
      p.evaluate((sign) => {
        const view = window.field,
          g = view.game,
          h = g.h;
        for (const r of [4.7, 3.4, 5.5, 2.9, 4.1])
          for (const dz of [0, -0.65, 1.04, -1.62, -2.28]) {
            const target = { x: h.x + sign * r, z: h.z + dz };
            const [x, y] = view.project(target, 0);
            const u = x * view.uiScale,
              v = y * view.uiScale;
            if (document.elementFromPoint(u, v) !== view.gl.domElement || view.combatAt(x, y, true)) continue;
            if (g.nearest(target, 1.55)) continue;
            return [u, v];
          }
        throw Error("could not find a free stretch of the practice floor");
      }, sign);
    const foe = () =>
      p.evaluate(() => {
        const view = window.field,
          g = view.game,
          e = g.enemies[0];
        for (const y of [1.1, 0.62, 1.54, 0.44]) {
          const [x, z] = view.project(e, y);
          if (view.combatAt(x, z, true) !== e) continue;
          const u = x * view.uiScale,
            v = z * view.uiScale;
          if (document.elementFromPoint(u, v) === view.gl.domElement) return [u, v];
        }
        throw Error("could not point at the practice opponent");
      });
    const stopped = async () => {
      await frame();
      const s = await p.evaluate(() => {
        const v = window.field,
          m = v.game.move;
        return [!!v.walkPointer, m.x, m.z];
      });
      // Rotating a stationary vector into camera space can give signed zero.
      assert.ok(!s[0] && s[1] === 0 && s[2] === 0, "held input survived release " + JSON.stringify(s));
      check();
    };
    const begin = async (at, ctrl = true) => {
      if (ctrl) await p.keyboard.down("Control");
      await p.mouse.move(...at);
      await p.mouse.down();
      if (ctrl) await p.keyboard.up("Control");
      await p.waitForFunction(() => !!window.field.walkPointer);
    };
    const active = async () => {
      await p.waitForFunction(() => window.field.walkPointer?.moving);
      const state = await p.evaluate(() => {
        const v = window.field,
          g = v.game;
        return [!!g.lock, !!g.target, v.gl.domElement.hasPointerCapture(v.walkPointer.id)];
      });
      assert.deepEqual(state, [false, false, true]);
    };
    // Neither a passive pointer nor reading a name can target a foe.
    await p.mouse.move(...(await foe()));
    await p.waitForSelector("#focusFoe.reading-foe:not([hidden])");
    await p.waitForSelector("#world[data-intent=attack]");
    const info = await p.evaluate(() => {
      const v = window.field,
        g = v.game,
        t = v.underMouse;
      const bar = document.querySelector("#focusFoe");
      return [
        t === g.enemies[0],
        !!(g.target || g.lock || g.sight || v.walkPointer),
        bar.querySelector("b").textContent.includes(FrostStill.name(g, t, false)),
        bar.querySelector("span").textContent === t.hp + " / " + t.max,
        getComputedStyle(v.gl.domElement).cursor.startsWith('url("data:image/svg+xml,'),
      ];
    });
    assert.deepEqual(info, [true, false, true, true, true]);
    await shot(p, "inspect");
    await p.keyboard.down("Control");
    await p.waitForSelector("#world[data-intent=move]");
    await p.waitForSelector("#focusFoe", { state: "hidden" });
    await p.keyboard.up("Control");
    await p.waitForSelector("#world[data-intent=attack]");
    await p.waitForSelector("#focusFoe.reading-foe:not([hidden])");
    await p.mouse.move(...(await onGround(1)));
    await p.waitForSelector("#world[data-intent=move]");
    await p.waitForSelector("#focusFoe", { state: "hidden" });
    const x0 = await p.evaluate(() => window.field.game.h.x);
    await begin(await onGround(1), false);
    await active();
    await p.waitForFunction((x) => window.field.game.h.x > x + 0.2, x0);
    await p.mouse.move(...(await onGround(-1)));
    await p.waitForFunction(() => window.field.game.move.x < -0.7);
    await shot(p, "west");
    await p.mouse.move(-23, 222);
    await p.mouse.up();
    await stopped();

    await begin(await foe());
    await active();
    await p.keyboard.down("d");
    await p.waitForFunction(() => !window.field.walkPointer && window.field.game.move.x > 0.9);
    await p.mouse.up();
    assert.equal(await p.evaluate(() => window.field.game.move.x), 1);
    await p.keyboard.up("d");
    await stopped();

    // A new angle, frozen pose and menu cannot inherit a held order.
    await begin(await onGround(1));
    await active();
    await press("F2");
    await p.waitForFunction(() => !!window.field.chase);
    await p.mouse.up();
    await stopped();
    await begin(await onGround(-1));
    await active();
    await shot(p, "follow");
    await press("F3");
    await p.waitForSelector("#stillHud");
    await p.mouse.up();
    await stopped();
    await press("F3");
    await p.waitForSelector("#stillHud", { state: "hidden" });
    await press("F2");
    await p.waitForFunction(() => !window.field.chase);
    await begin(await onGround(-1));
    await active();
    await press("Escape");
    await p.waitForSelector("#veil");
    await p.mouse.up();
    await stopped();
    await press("Escape");
    await p.waitForSelector("#veil", { state: "hidden" });
    // A normal click still places the original enemy order.
    await p.evaluate(() => {
      const meter = document.querySelector("#focusFoe div");
      const cut = new MutationObserver(() => {
        const edge = parseFloat(meter.style.getPropertyValue("--wound"));
        const width = parseFloat(meter.querySelector("i").style.width);
        if (edge > width && width > 0) {
          const g = window.field.game;
          window.cut = { edge, width, hp: 100 * g.enemies[0].hp / g.enemies[0].max };
          cut.disconnect();
        }
      });
      cut.observe(meter, { attributes: true, attributeFilter: ["style"] });
    });
    await p.mouse.click(...(await foe()));
    await p.waitForFunction(
      () => window.field.game.lock === window.field.game.enemies[0] && !window.field.walkPointer,
    );
    await p.waitForSelector("#focusFoe:not(.reading-foe)");
    await shot(p, "pursuit");
    await p.waitForFunction(() => window.cut, null, { timeout: 30000 });
    const cut = await p.evaluate(() => window.cut);
    assert.ok(cut.edge <= 100 && Math.abs(cut.width - cut.hp) < 0.001, JSON.stringify(cut));
    console.log("First landed wound, %", cut);
    console.log("Checked ground steering, manual movement, release, keyboard, both views and pursuit");
  },
  { width: size[0], height: size[1], timeout: 180000 },
).catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
