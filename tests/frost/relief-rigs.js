"use strict";
// CPU browser fixture with the actual HUD and Three scene graph. Rendering
// and input in the shipped page are exercised separately by relief-pc.js.
const { town } = require("./winter-run");
async function inspect({ context, open, check }) {
  await context.route("**/js/frost/play.js", route => route.fulfill({ body: "", contentType: "text/javascript" }));
  const page = await open();
  await page.evaluate(async save => {
    await Art.ready();
    let seed = 71;
    const g = new Frost.World(save, () => {}, () =>
      (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
    const view = { game: g, scene: new THREE.Scene(), feedback: 1, pc: { numbers: 0 } };
    const el = document.getElementById("lightOrder"), hud = document.getElementById("wallWatch");
    const map = document.getElementById("map");
    const R = FrostRelief, UI = FrostReliefUI, FX = FrostFX.relief;
    const ensure = (b, msg) => { if (!b) throw Error(msg); };
    for (const id of ["loading", "entryHaven", "ribbon", "objective"]) document.getElementById(id).hidden = true;
    for (const id of ["return", "hud", "combatCameras", "soulTrack"]) document.getElementById(id).hidden = false;
    ensure(g.enterWinter(1, 1), "winter entry");
    document.getElementById("place").classList.add("encounter");
    const pc = FrostPC.fresh();
    pc.focus = 2;
    const plate = document.getElementById("focusFoe");
    const width = () => {
      FrostPC.target(g, pc, plate, []);
      const bounds = el.getBoundingClientRect();
      const bad = ["return", "compass", "wallWatch", "skills", "expedition", "combatCameras", "soulTrack", "focusFoe"]
        .filter(id => {
          const r = document.getElementById(id)?.getBoundingClientRect();
          return !!r?.width && r.left < bounds.right && r.right > bounds.left &&
            r.top < bounds.bottom && r.bottom > bounds.top;
        });
      ensure(bounds.left >= 0 && bounds.right <= innerWidth && bounds.top > 0 && bounds.bottom <= innerHeight,
        "offscreen order");
      ensure(!bad.length, innerWidth + " overlap " + bad.join(","));
      ensure(el.scrollWidth <= el.clientWidth + 2 && el.scrollHeight <= el.clientHeight + 2, "text overflow");
    };
    window.layout = () => {
      for (const hot of ["Z", "Shift", "空格", "N8"]) {
        FrostDefense.hud(g, hud);
        UI.order(g, view, el, hot);
        width();
        ensure(el.title.includes(hot), "stale shortcut");
        ensure(el.querySelectorAll("[data-cart-icon]").length === 1, "duplicate cart stamp");
      }
    };
    window.ride = () => {
      const q = g.siege.relief;
      const old = new Set(), released = new Set(), signs = new Set();
      let frames = 0;
      for (let i = 0; i < 60 * 84 && !g.result; i++) {
        const c = q.cart;
        g.step(1 / 60);
        if (i % 4 && q.cart === c) continue;
        FX.step(view, 1 / 60);
        const a = view.relief;
        if (!old.has(a.root)) {
          for (const prior of old) ensure(!prior.parent && released.has(prior), "orphaned previous wagon");
          old.add(a.root);
          a.boundary.geometry.addEventListener("dispose", () => released.add(a.root));
        }
        ensure(view.scene.children.length === 1 && a.root.parent === view.scene, "multiple escort roots");
        ensure(a.root.position.x === q.cart.x && a.root.position.z === q.cart.z, "mesh lost axle");
        ensure(!a.route.visible || R.pending(g), "order still marked on wreck");
        view.feedback = (i / 240) % 2 < 1 ? 1 : 0;
        if (!view.feedback) {
          FX.step(view, 0);
          ensure(!a.streak.visible || !a.route.visible, "reduced feedback kept streaks");
        }
        UI.order(g, view, el, "N8");
        if (!el.hidden) {
          width();
          signs.add(el.querySelector("[data-cart-icon]").getAttribute("d"));
        }
        if (frames % 12 === 0) FrostMap(map, g);
        frames++;
      }
      ensure(g.result && q.carts.length === 3, "incomplete siege");
      ensure(old.size === 3 && signs.size === 3 && released.size === 2, "unreleased or missing loads");
      UI.order(g, view, el, "N8");
      ensure(el.hidden && !el.dataset.relief && !el.hasAttribute("aria-disabled") &&
        !el.querySelector("[data-cart-icon]"), "order not released");
      Art.release(view.scene);
      ensure(released.size === 3, "end-of-scene route geometry");
      return { frames, released: released.size, stamps: signs.size, saved: q.saved };
    };
  }, town().s);
  for (const [width, height] of [[1920,1080], [1440,900], [1280,720], [1041,540], [960,540]]) {
    await page.setViewportSize({ width, height });
    await page.evaluate(() => window.layout());
  }
  console.log("Escort orders, map and wave ownership", await page.evaluate(() => window.ride()));
  check();
}
if (require.main === module)
  require("./pc-fixture")("relief-rigs", inspect, { rig: true }).catch(e => {
    console.error(e);
    process.exitCode = 1;
  });
module.exports = { inspect };
