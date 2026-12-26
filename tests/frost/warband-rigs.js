"use strict";
// CPU regression for live arms, embroidery, signal visibility and procedural effects.
// The simulation supplies real waves and relic keepers, without combat or rig stubs.
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright");
const files = require("../../scripts/build-frost");
const root = path.resolve(__dirname, "../..");

async function inspect() {
  await Art.ready();
  const T = THREE;
  const ensure = (ok, msg) => {
    if (!ok) throw Error(msg);
  };
  const camera = new T.OrthographicCamera(-12, 12, 7.5, -7.5, 0.1, 80);
  camera.position.set(0, 19, 23);
  camera.lookAt(0, 0.77, 0);
  camera.updateMatrixWorld();
  const report = { orders: 0, poses: 0, shots: 0, sounds: 0, maxError: 0 };
  const signatures = new Set();
  const variants = new Set();
  for (const [zone, room] of [
    [0, ""],
    [1, ""],
    [2, ""],
    [2, "light"],
    [0, "vault"],
    [1, "vault"],
    [2, "vault"],
  ]) {
    const s = Frost.initial(0);
    s.wins = [3, 3, 3];
    const units = new Map(),
      fx = [];
    const view = {
      camera,
      units,
      feedback: 1,
      text: [],
      timed(o, life, tick) {
        fx.push({ o, life, tick, start: g.time });
      },
    };
    const g = new Frost.World(
      s,
      (event, p) => {
        if (event === "warband") FrostFX.warband.event(view, p);
      },
      () => 0.5,
    );
    view.game = g;
    if (room) {
      ensure(g.explore(zone), "locked room");
      const r = g.trail.rooms.find((k) => k.kind === room);
      if (room === "vault") g.trail.lamps = 2;
      Object.assign(g.h, { x: r.x, z: r.z + (room === "vault" ? 1.93 : 3.89) });
    } else {
      ensure(g.enter(zone), "locked wave");
      g.enemies = [];
      g.spawn();
      if (zone === 1) {
        // Pin the smith next to the rail so an uncut projection would
        // run several metres outside the actual fighting surface.
        g.enemies.length = 2;
        Object.assign(g.h, { x: 0, z: 9.13 });
        Object.assign(g.enemies[0], { x: 0, z: 6.15 });
        Object.assign(g.enemies[1], { x: 4.43, z: 5.1 });
      }
    }
    const until = (f, n = 400) => {
      for (let i = 0; i < n && !f(); i++) g.step(1 / 60);
      ensure(f(), "missed order for " + (room || zone));
    };
    until(() => FrostWarband.current(g)?.phase === "signal");
    const b = FrostWarband.current(g);
    report.orders++;
    const { leader, herald } = b;
    for (const unit of [leader, herald]) {
      const actor = Art.warrior(unit.kind, zone, [], false, null, { elite: unit.elite, vault: !!g.trail });
      units.set(unit, actor);
    }
    const pose = () => {
      for (const [e, m] of units) {
        m.userData.pose(e, g.time, g);
        m.updateMatrixWorld(true);
        m.traverse((o) => ensure(o.matrixWorld.elements.every(Number.isFinite), "non-finite pose"));
        report.poses++;
      }
      for (const f of fx) f.tick((g.time - f.start) / f.life);
    };
    const at = (name) => units.get(herald).getObjectByName(name);
    pose();
    const cloth = at("Embroidered signal cloth");
    const preview = fx.find((f) => f.o.name === "Warband order")?.o;
    ensure(
      preview?.visible && cloth && units.get(leader).getObjectByName("Captain's matching gorget"),
      "missing stakes",
    );
    signatures.add(cloth.material.map.image.toDataURL());
    const pos = cloth.geometry.attributes.position;
    const old = pos.array.slice();
    while (b.age + 1 / 60 < b.span) {
      g.step(1 / 60);
      if (Math.floor(g.time * 60) % 6 === 0) pose();
      ensure(b.phase === "signal", "premature interruption");
    }
    pose();
    ensure(
      old.some((v, i) => Math.abs(v - pos.array[i]) > 0.08),
      "frozen cloth",
    );
    const stride = cloth.geometry.parameters.widthSegments + 1;
    const a = new T.Vector3(),
      c = new T.Vector3();
    for (let i = 0; i < pos.count; i++) {
      a.fromBufferAttribute(pos, i);
      if (i < stride) ensure(a.y === 0 && a.z === 0, "unstitched crossbar");
      else {
        const size = a.distanceTo(c.fromBufferAttribute(pos, i - stride));
        ensure(size > 0.044 && size < 0.07, "cloth stretched");
      }
    }
    const front = a.set(0, 0, 1).transformDirection(cloth.matrixWorld);
    const tangent = c.setFromMatrixColumn(camera.matrixWorld, 2);
    ensure(front.dot(tangent) > 0.32, "standard became edge-on");
    const cord = preview.getObjectByName("Signal link");
    ensure(cord.visible, "dead message link during signal");
    const onFloor = (o) => {
      const attr = o.geometry.attributes.position;
      o.updateMatrixWorld(true);
      for (let i = 0; i < attr.count; i++) {
        a.fromBufferAttribute(attr, i).applyMatrix4(o.matrixWorld);
        ensure(g.combatFloor(a.x, a.z), "tell escaped room in zone " + zone);
      }
    };
    for (const o of preview.children)
      if (o.isMesh) {
        ensure(o.geometry.attributes.position.array.every(Number.isFinite), "invalid projected order");
        if (o !== cord) onFloor(o);
      }
    if (zone === 2) {
      for (const p of b.lanes) {
        const actor = units.get(p.owner);
        const at =
          p.owner === herald
            ? actor.userData.hilt.localToWorld(new T.Vector3(0, FrostMissiles.gem, 0))
            : actor.getObjectByName("Ice lance socket").getWorldPosition(new T.Vector3());
        const expected = new T.Vector3(p.start.x, p.y, p.start.z);
        const error = at.distanceTo(expected);
        report.maxError = Math.max(report.maxError, error);
        ensure(error < 0.008, "missile detached from its caster by " + error);
        report.shots++;
      }
      if (!room) {
        until(() => b.phase === "volley");
        pose();
        ensure(!cord.visible && preview.visible, "wrong volley timing");
        ensure(
          preview.children.filter((o) => o.isMesh && o.visible).length === 1,
          "spent lane still visible",
        );
        until(() => b.phase === "spent");
        pose();
        ensure(!preview.visible, "expired line failed to fade");
      }
    } else if (zone === 1 && !room) {
      until(() => b.phase === "pulse" && b.arc.at > 0.72);
      pose();
      const wave = fx.at(-1).o;
      ensure(wave.isMesh && wave.visible, "missing active wave");
      onFloor(wave);
    } else if (!zone) {
      g.hit(herald, 2, "arrow");
      pose();
      ensure(b.phase === "broken", "direct hit failed");
      ensure(
        preview.children.every((o) => !o.isMesh || o === cord || !o.visible),
        "danger area remained after interruption",
      );
      for (let i = 0; i < 7; i++) g.step(1 / 60);
      pose();
      const spray = fx.find((f) => f.o.name === "Broken signal")?.o;
      ensure(
        spray?.isInstancedMesh && spray.instanceMatrix.array.every(Number.isFinite),
        "invalid broken standard",
      );
      ensure(spray.count < 20, "fragment budget exceeded");
      const line = cord.geometry.attributes.position;
      a.fromBufferAttribute(line, line.count / 2 - 1);
      c.fromBufferAttribute(line, line.count - 1);
      ensure(cord.visible && a.distanceTo(c) > 0.13, "signal halves still connected");
      for (let i = 0; i < 18; i++) g.step(1 / 60);
      pose();
      ensure(!preview.visible, "order remained after interruption");
    }
    for (const actor of units.values()) Art.release(actor);
    for (const f of fx) Art.release(f.o);
  }
  ensure(signatures.size === 3, "missing territory designs");
  for (const [kind, zone] of [
    ["signal", 0],
    ["signal", 1],
    ["signal", 2],
    ["release", 0],
    ["pulse", 1],
    ["sever", 2],
  ]) {
    const ac = new OfflineAudioContext(2, 48000, 48000);
    const bus = ac.createGain();
    bus.connect(ac.destination);
    FrostWarbandAudio.play(ac, bus, { kind, zone, x: 3, z: 2 }, { x: 0, z: 0 }, camera);
    const buffer = await ac.startRendering();
    const peak = (channel) => buffer.getChannelData(channel).reduce((p, v) => Math.max(p, Math.abs(v)), 0);
    ensure(
      peak(1) > peak(0) && peak(0) > 0.004 && peak(1) < 0.83,
      "disconnected, clipped or mis-panned effect",
    );
    if (kind === "signal") variants.add(peak(1).toFixed(4));
    report.sounds++;
  }
  ensure(variants.size === 3, "indistinguishable orders");
  return report;
}
async function run() {
  const browser = await chromium.launch({
    executablePath:
      process.env.SIMLIFE_CHROME_PATH || ["/usr/bin/chromium", "/usr/bin/google-chrome"].find(fs.existsSync),
    args: ["--disable-gpu", "--disable-software-rasterizer"],
  });
  try {
    const page = await browser.newPage();
    const scripts = fs
      .readFileSync(path.join(root, "index.html"), "utf8")
      .match(/<script src="[^"]+"><\/script>/g)
      .filter((s) => !s.includes("/play.js"))
      .join("");
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.route("**/*", (route) => {
      const name = new URL(route.request().url()).pathname.slice(1);
      if (!name)
        return route.fulfill({
          contentType: "text/html",
          body: '<meta charset="utf-8"><link rel="icon" href="data:,">' + scripts,
        });
      if (!files.includes(name)) return route.abort();
      return route.fulfill({ path: path.join(root, name) });
    });
    await page.goto("http://warband.invalid/");
    if (errors.length) throw Error(errors[0]);
    const report = await page.evaluate(inspect);
    const keepers = await page.evaluate(require("./regalia-rigs"));
    const wardens = await page.evaluate(require("./roadborn-rigs"));
    const loads = await page.evaluate(require("./loadpath-rigs"));
    const carriage = await page.evaluate(require("./coach-sounds"));
    const puppet = await page.evaluate(require("./marionette-rigs"));
    if (errors.length) throw Error(errors[0]);
    console.log("Verified warband animation, launch sockets and sound", report);
    console.log("Verified the three mainland mechanisms", keepers);
    console.log("Verified caravan wardens", wardens);
    console.log("Verified interruptions, balance and armor pieces", loads);
    console.log("Verified carriage audio", carriage);
    console.log("Verified the lantern master, rigging and night-time street cues", puppet);
  } finally {
    await browser.close();
  }
}
run().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
