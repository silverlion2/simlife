"use strict";
const desktop = require("./pc-fixture");
const P = require("./lightkeeper");
function figures(save) {
  const P = FrostTopple,
    T = THREE;
  const rows = [];
  const check = (b, m) => {
    if (!b) throw Error(m);
  };
  for (let z = 0; z < 3; z++)
    for (const [label, x, ang] of [
      ["front", 0, 0],
      ["side", 0, Math.PI / 2],
      ["wall", 9.91, Math.PI / 2],
      ["rear", 0, Math.PI],
    ]) {
      const g = new Frost.World(
        Frost.load(JSON.stringify(save), save.time),
        () => {},
        () => 0.5,
      );
      check(g.enter(z, 1, -1, true), "campaign");
      // Pose test only. Set the direction of lethal contact and the distance
      // to the rim independently, so the same gear sees four support cases.
      g.wave = 2;
      g.enemies = [];
      g.spawn();
      const e = g.enemies[0],
        actor = Art.warrior(2, z);
      Object.assign(e, { x, z: 0, angle: 0 });
      Object.assign(g.h, { x: x - 2 * Math.sin(ang), z: -2 * Math.cos(ang), angle: ang });
      actor.userData.pose(e, 0.41);
      g.hit(e, 1e6, "blade", g.h, 1.45);
      const plan = P.plan(g, e);
      const out = { ...e, landing: { knee: new T.Vector3(), shoulder: new T.Vector3() } };
      const knee = [],
        shoulder = [];
      const inputs = JSON.stringify([e.x, e.z, e.hp, e.angle, g.tally.hits]);
      const events = [],
        peak = [],
        view = {
          game: g,
          chase: { free: false },
          t: 0,
          feedback: z,
          timed(root, duration, tick) {
            this.root = root;
            this.update = tick;
            check(duration === plan.duration, "timeline");
          },
          looseSound(grit, x, q) {
            events.push(grit);
            check(g.combatFloor(x, q), "debris off platform");
          },
          bodySound(p, x, q) {
            peak.push(p.force);
            check(g.combatFloor(x, q), "contact sound below walkway");
          },
        };
      FrostFX.topple.begin(view, plan, out);
      for (let j = 1; j <= 38; j++) {
        const u = j * 0.018;
        P.at(plan, u, out);
        actor.userData.pose(out, 1.269 * u + 0.41);
        const { knee: a, shoulder: b } = out.landing;
        check(Number.isFinite(a.y) && Number.isFinite(b.y), "missing supports");
        check(g.combatFloor(out.x, out.z), "outside floor");
        if (u > 0.134) knee.push([a.y, u]);
        if (u > 0.291) shoulder.push([b.y, u]);
        if (u > 0.138) check(Math.min(a.y, b.y) > 0.004, "armour penetrating stone");
        view.update(u);
        check(view.chase.lord.x === out.x && view.chase.lord.z === out.z, "lens focus moved off armour");
      }
      const summary = (a) =>
        a
          .reduce((x, y) => (x[0] < y[0] ? x : y))
          .map((n) => +n.toFixed(2))
          .join("@");
      rows.push({
        z,
        label,
        knee: summary(knee),
        shoulder: summary(shoulder),
        pressure: +plan.pressure.toFixed(2),
        speed: +plan.speed.toFixed(2),
      });
      check(inputs === JSON.stringify([e.x, e.z, e.hp, e.angle, g.tally.hits]), "simulation moved");
      check(
        events.length === 2 && events.every((k) => k === P.fields[z].grit) && peak.length === 1,
        "contact did not sound twice",
      );
      check(!!view.impulse === !!z, "camera feedback setting");
      check(view.root.children.length === 2, "contact groups");
      let made = 0,
        freed = 0;
      view.root.traverse((o) => {
        if (o.isInstancedMesh) {
          made++;
          check(Array.from(o.instanceMatrix.array).every(Number.isFinite), "invalid scatter");
          o.geometry.addEventListener("dispose", () => freed++);
        }
      });
      check(made === 2, "duplicate effects");
      Art.release(view.root);
      check(freed === made, "scatter leak");
      view.chase = { free: true };
      FrostFX.topple.begin(view, plan, out);
      view.update(0.744);
      check(events.length === 2 && peak.length === 1 && !view.root.children.length, "late impact replays");
      check(!view.chase.lord, "free camera captured");
      Art.release(view.root);
      Art.release(actor);
    }
  return rows;
}
async function main() {
  if (!process.argv.includes("--source")) process.argv.push("--source");
  const save = P.route().g.s;
  await desktop(
    "topple-rigs",
    async ({ open, context, check }) => {
      await context.route("**/play.js", (r) =>
        r.fulfill({ status: 200, contentType: "text/javascript", body: "" }),
      );
      const p = await open();
      console.table(await p.evaluate(figures, save));
      check();
    },
    { rig: true, timeout: 210000 },
  );
}
if (require.main === module)
  main().catch((e) => {
    console.error(e.stack);
    process.exitCode = 1;
  });
