"use strict";
// Desktop-only check. Playwright's Electron loader disables occlusion
// and background throttling. Use Electron directly to exercise real
// visibilitychange events, focus transfer and the unmodified game clock.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { setTimeout: wait } = require("node:timers/promises");
const root = path.resolve(__dirname, "../..");

if (!process.versions.electron) {
  const args = ["--host-rules=MAP * ~NOTFOUND", "--disable-background-networking"];
  if (process.env.CI && process.platform === "linux")
    args.push("--no-sandbox", "--enable-unsafe-swiftshader");
  const options = process.argv.slice(2);
  assert(options.length < 2, "Pass a single local app.asar archive, or omit to check this checkout.");
  if (options.length) {
    assert.equal(path.basename(options[0]), "app.asar");
    args.push("--archive=" + path.resolve(options[0]));
  }
  const child = require("node:child_process").spawnSync(require("electron"), [...args, __filename], {
    stdio: "inherit",
    timeout: 1500000,
  });
  if (child.error) throw child.error;
  process.exitCode = child.status ?? 1;
} else {
  const { app, BaseWindow } = require("electron");
  const output = path.join(root, "artifacts/frost/desktop-orders");
  fs.mkdirSync(output, { recursive: true });
  const folder = fs.mkdtempSync(path.join(output, "visit-"));
  process.env.SIMLIFE_TEST_USER_DATA = path.join(folder, "profile");
  const archive = process.argv.find((a) => a.startsWith("--archive="))?.slice("--archive=".length);
  const game = archive || root;
  // loadFile resolves the campaign relative to the Electron application,
  // which otherwise points at this test's directory.
  app.setAppPath(game);
  assert.equal(app.getAppPath(), game);
  console.log("Testing", game, folder);
  app.once("browser-window-created", (_, win) => {
    win.webContents.once("did-fail-load", (_, code, description, url) => {
      console.error("Failed to load", url, code, description);
      app.exit(1);
    });
    win.webContents.once("did-finish-load", () => {
      exercise(win, BaseWindow, folder)
        .then(() => app.quit())
        .catch(async (error) => {
          console.error(error);
          try {
            fs.writeFileSync(path.join(folder, "failure.png"), (await win.capturePage()).toPNG());
          } catch {
            /* A closed or crashed renderer has no last frame. */
          }
          app.exit(1);
        });
    });
  });
  require(path.join(game, "main.js"));
}

async function exercise(win, BaseWindow, folder) {
  const wc = win.webContents;
  const query = (expr) => wc.executeJavaScript(expr);
  const saved = () => query('JSON.parse(localStorage.getItem("simlife.frost.v1"))');
  const label = (sel) => query("document.querySelector(" + JSON.stringify(sel) + ")?.textContent");
  const visible = (sel) =>
    query("!!document.querySelector(" + JSON.stringify(sel) + ")?.getClientRects().length");
  const state = async () => ({
    visible: win.isVisible(),
    minimized: win.isMinimized(),
    foreground: win.isFocused(),
    ...(await query(`({
      focus:document.hasFocus(),hidden:document.hidden,
      overlay:document.querySelector("#window")?.getClientRects().length?document.querySelector("#window").dataset.page:null,
      time:document.querySelector(".sr-counter")?.textContent,
      room:document.querySelector("#battlePlan b")?.textContent
    })`)),
  });
  async function until(check, description, ms = 120000) {
    const deadline = Date.now() + ms;
    do {
      if (await check()) return;
      await wait(85);
    } while (Date.now() < deadline);
    throw Error("Timeout " + description + " " + JSON.stringify(await state()));
  }
  const shown = (sel, ms) => until(() => visible(sel), sel, ms);
  async function input(keyCode) {
    assert(win.isFocused());
    wc.sendInputEvent({ type: "keyDown", keyCode });
    wc.sendInputEvent({ type: "keyUp", keyCode });
    await wait(65);
  }
  async function click(sel) {
    await shown(sel);
    const [left, top] = await query(`(() => {
      const button=document.querySelector(${JSON.stringify(sel)});
      const r=button.getBoundingClientRect(), x=r.x+r.width/2,y=r.y+r.height/2;
      if(!button.contains(document.elementFromPoint(x,y))) throw Error("Obscured button "+button.dataset.act);
      return [x,y];
    })()`);
    const scale = wc.getZoomFactor();
    const point = { x: Math.round(left * scale), y: Math.round(top * scale) };
    wc.sendInputEvent({ ...point, type: "mouseMove" });
    for (const type of ["mouseDown", "mouseUp"])
      wc.sendInputEvent({ ...point, type, button: "left", clickCount: 1 });
  }
  async function photo(name) {
    // A synchronous read after a button press can still contain the
    // preceding composited frame, especially on the software renderer.
    await query(
      "new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve(true))))"
    );
    fs.writeFileSync(path.join(folder, name + ".png"), (await win.capturePage()).toPNG());
    console.log(name, JSON.stringify(await state()));
  }
  await until(async () => !(await visible("#loading")), "landscape", 300000);
  await shown("#entryDepart");
  await click("#entryDepart");
  const ready = () => until(async () => !(await visible("#transition")), "transition", 300000);
  await until(async () => !(await visible("#entryHaven")), "arrival");
  await ready();
  const aux = new BaseWindow({ x: 2, y: 2, width: 200, height: 104, show: false, title: "Input check" });
  try {
    const focus = async (active) => {
      const next = active ? win : aux;
      next.show();
      next.focus();
      await until(
        async () =>
          win.isFocused() === active &&
          next.isFocused() &&
          (await query("document.hasFocus()")) === active &&
          !(await query("document.hidden")),
        "window focus " + active,
        12000
      );
    };
    const away = async () => {
      assert.deepEqual([win.isFocused(), win.isVisible(), aux.isFocused()], [false, true, true]);
      assert.deepEqual(await query("[document.hasFocus(),document.hidden]"), [false, false]);
    };
    async function gate() {
      await input("M");
      await shown(".cross-board");
      await input("Y");
      await shown('.ab-window[aria-pressed="false"]');
    }
    const number = async (n) => {
      await until(
        async () => (await label("#battlePlan b"))?.endsWith(n + "/3"),
        "enter room " + n,
        360000
      );
      await ready();
      await shown('#autoBattle[aria-pressed="true"]');
    };
    const receipt = () => shown('#srReceipt[data-reason="wait"]', 360000);
    const first = (await saved()).wins[0];
    assert.equal(first, 0);
    await focus(true);
    await gate();
    await input("R");
    await shown(".sr-orders");
    await input("3");
    await shown('[data-act="abCount:3"][aria-pressed="true"]');
    await input("F7");
    await number(1);
    await focus(false);
    await shown('#window[data-page="menu"]');
    await photo("menu");
    await focus(true);
    await input("Escape");
    await until(async () => !(await visible('#window[data-page="menu"]')), "resume");
    await receipt();
    await focus(false);
    const left = await label("[data-sr-time]");
    assert.equal(await label("[data-sr-label]"), "已暂停");
    // Longer than the full six-second countdown, with the game visible.
    await wait(6700);
    await away();
    await photo("held");
    assert.equal(await label("[data-sr-time]"), left);
    assert.equal((await saved()).wins[0], first + 1);
    await focus(true);
    await click('[data-act="srNext"]');
    await number(2);
    await input("F8");
    await shown(".ab-window");
    await input("P");
    await shown('.ab-window[aria-pressed="true"]');
    await photo("chosen");
    await input("F7");
    await until(async () => !(await visible(".ab-window")), "resume order");
    await focus(false);
    console.log("Auto", JSON.stringify(await state()));
    await receipt();
    await away();
    assert.equal(await label("[data-sr-label]"), "下一场");
    win.minimize();
    await until(
      async () => win.isMinimized() && (await query("document.hidden")),
      "native minimize",
      12000
    );
    const hiddenLeft = await label("[data-sr-time]");
    console.log("Hidden", JSON.stringify(await state()));
    await wait(6700);
    assert.equal(await label("[data-sr-time]"), hiddenLeft);
    assert.equal((await saved()).wins[0], first + 2);
    win.restore();
    await focus(false);
    await number(3);
    await away();
    await photo("unfocused");
    await shown('#srReceipt[data-reason="quota"]', 360000);
    await away();
    await focus(true);
    await photo("reward");
    const after = await saved();
    assert.equal(after.wins[0], first + 3);
    assert.equal(after.fights.length, 3);
    assert(after.fights.every((row) => row.orders?.taken === 0));
    await click('[data-act="home"]');
    await until(async () => !(await visible("#srReceipt")), "back at port");
    await ready();
    await gate();
    console.log("PASS switching windows, visibility, hold, resume, three rewards, permission expired");
  } finally {
    if (!aux.isDestroyed()) aux.destroy();
  }
}
