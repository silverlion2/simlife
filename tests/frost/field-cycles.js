"use strict";
// CPU-only. Run the normal view and combat clock, stopping at the same
// pre-render boundary used when recording an attack for review.
const desktop = require("./pc-fixture");
async function verify() {
  await Art.ready();
  document.querySelector("#avatar i.art")?.remove();
  Art.configure(false);
  Art.detail = "auto";
  const ok = (test, why) => {
    if (!test) throw Error(why);
  };
  const report = { visits: 0, swaps: 0, contacts: 0, disposed: 0, frames: 0, weather: 0 };

  // Pots may move, weather can run several times without a paint and a
  // replay can step backwards. Unlit snow never needs a colour upload.
  for (const zone of [0, 1, 2]) {
    const pot = { x: 1, y: 2, z: 3 };
    const bare = FrostFX.weather(zone);
    const lit = FrostFX.weather(zone, [pot]);
    const plain = bare.geometry.attributes;
    const { position, color } = lit.geometry.attributes;
    const tint = plain.color.array.slice();
    const n = plain.position.count;
    ok(n === [284, 371, 756][zone], "changed weather density");
    const initial = plain.color.version;
    for (const t of [0, 0.02, 93.137, 0.41, 0.41]) {
      bare.userData.advance(t);
      lit.userData.advance(t);
      ok(plain.color.version === initial && !plain.color.updateRanges.length, "static colour upload");
      ok(color.updateRanges.length === 1, "stacked ember uploads");
      const range = color.updateRanges[0];
      ok(range.start === tint.length && range.count === 4 * (color.count - n), "wrong dirty range");
      ok(tint.every((a, i) => a === color.array[i] && a === plain.color.array[i]), "ash colour changed");
      ok(plain.position.array.every((a, i) => a === position.array[i]), "shifted weather seed");
      ok(position.array.every(Number.isFinite), "invalid weather trajectory");
      report.weather++;
    }
    const x = position.getX(n);
    pot.x += 2;
    color.clearUpdateRanges();
    lit.userData.advance(0.41);
    ok(Math.abs(position.getX(n) - x - 2) < 1e-6, "embers lost their pot");
    ok(color.updateRanges.length === 1, "new paint missed the next upload");
    Art.release(bare);
    Art.release(lit);
  }

  // A material or a cached sprite can be shared. A live body, its contact
  // effects and a private sky all own geometry that must be released once.
  function watch(root) {
    const seen = new Map();
    root.traverse((o) => {
      const g = o.geometry;
      if (!g || o.isSprite || o.userData.surfaceCopy || seen.has(g)) return;
      seen.set(g, 0);
      g.addEventListener("dispose", () => seen.set(g, seen.get(g) + 1));
    });
    return () => {
      ok(seen.size > 0, "empty coverage");
      for (const [g, count] of seen) ok(count === 1, "released " + g.id + " " + count + " times");
      report.disposed += seen.size;
    };
  }

  const s = Frost.initial(0);
  s.wins.fill(3);
  let live = false;
  const g = new Frost.World(
    s,
    (type, a, b) => {
      if (!live) return;
      if (type === "contact") report.contacts++;
      v.event(type, a, b);
    },
    Art.random(103),
  );
  const v = Object.assign(Object.create(FrostView.prototype), {
    game: g,
    gl: { shadowMap: {}, getPixelRatio: () => 1 },
    pc: FrostPC.fresh(),
    w: 1536,
    h: 864,
    t: 0,
    feedback: 1,
    quality: "auto",
    software: false,
    camera: new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 105),
    focus: { x: 0, z: 0 },
    lens3: FrostChase.prefs(),
    frostTint: new THREE.Color(),
    surfaces: new Map(),
  });
  function frame() {
    const dt = FrostCadence.run(v, 1 / 60, (span) => {
      g.step(span);
      FrostRhythm.tick(g, span, span);
      return span;
    });
    v.draw(dt, true);
    v.scene.updateMatrixWorld(true);
    report.frames++;
  }
  function openRoom(zone, boss) {
    const old = v.scene;
    const retired = old && watch(old);
    ok(g.enter(zone), "room unavailable");
    if (boss) {
      g.enemies.length = 0;
      g.wave = 2;
      g.spawn();
    }
    g.intro = 0;
    v.reset();
    retired?.();
    ok(!v.chase && v.scene !== old && !v.units.size && !v.fx.length, "retained room");
  }
  Math.random = Art.random(536);
  for (const [i, zone] of [2, 0, 1, 2, 0, 1].entries()) {
    const boss = !!(i % 2);
    openRoom(zone, boss);
    live = true;
    frame();
    const changed = watch(v.hero);
    const skin = (FrostArsenal.profile(s.equip[0]).skin + 3) % 7;
    const weapon = FrostArsenal.styled(s.equip[0], skin, 4);
    s.bag.unshift(weapon);
    ok(g.equip(0) && s.equip[0] === weapon, "gear swap blocked");
    const before = v.hero;
    v.dress();
    changed();
    ok(v.hero !== before && !before.parent, "old outfit still attached");
    report.swaps++;
    ok(v.ring.material.forceSinglePass && v.ring.material.side === THREE.DoubleSide, "planar ring");
    const prior = report.contacts;
    for (let id = 0; id < 60; id++) {
      if (id === 9 || id === 40) FrostPursuit.start(v);
      if (id === 31) FrostPursuit.stop(v);
      g.use(3);
      g.use(2);
      g.use(0);
      frame();
    }
    ok(v.chase && report.contacts > prior, "missing live combat");
    // Resolve both end paths without waiting for a low-level party to
    // clear the entire third room. Leave the shoulder camera active.
    if (boss) {
      g.hit(g.enemies[0], 1e6);
      for (let wait = 0; !g.result && wait < 15; wait++) frame();
    } else {
      g.h.inv = 0;
      g.hurt(1e6, g.enemies[0]);
    }
    ok(g.result === (boss ? "victory" : "defeat"), "combat result " + g.result);
    live = false;
    g.home();
    report.visits++;
  }
  openRoom(2, false);
  return report;
}
desktop(
  "field-cycles",
  async ({ context, open, check }) => {
    await context.route("**/play.js", (r) => r.fulfill({ contentType: "text/javascript", body: "" }));
    const page = await open();
    const result = await page.evaluate(verify);
    check();
    console.log("PASS mainland weather, changing outfits and retiring live battles", result);
  },
  { source: true, rig: true, timeout: 240000 },
).catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
