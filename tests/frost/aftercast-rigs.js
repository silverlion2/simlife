"use strict";
const desktop = require("./pc-fixture"),
  P = require("./looking-glass");

async function inspect({ record, all }) {
  await Art.ready();
  Art.configure(true);
  Art.detail = "fast";
  const { T } = Art,
    F = FrostFacets;
  const check = (v, m) => {
    if (!v) throw Error(m);
  };
  const s = Frost.load(JSON.stringify(record), record.time);
  const g = new Frost.World(
    s,
    () => {},
    () => 0.431,
  );
  check(g.enterPrism(1), "unlock");
  const view = Object.create(FrostView.prototype);
  Object.assign(view, { game: g, scene: new T.Scene(), feedback: 2, quality: "fast", software: true });
  const model = Art.aftercast.create(view, view.scene);
  const first = model.actor;
  const report = { draws: 0, armed: 0, poses: 0, vertices: 0, cloaks: 0, dispose: 0 };
  const geometries = new Set(),
    materials = new Set();
  const keep = new Set();
  const saw = () => {
    const surface = model.actor.userData.hitSurface;
    check(model.root.children.length === 1, "stale gear from previous shot");
    check(model.root.children[0].children.length === 5, "missing cape");
    report.armed++;
    model.root.traverse((o) => {
      if (!o.userData.surfaceCopy) return;
      check(o.geometry === o.userData.surfaceCopy.geometry, "copy changed geometry type");
      check(o.material.depthWrite === !o.material.colorWrite, "depth and surface");
      report.draws++;
      if (!geometries.has(o.geometry)) {
        geometries.add(o.geometry);
        o.geometry.addEventListener("dispose", () => report.dispose++);
      }
      if (!materials.has(o.material)) {
        materials.add(o.material);
        o.material.addEventListener("dispose", () => report.dispose++);
      }
    });
    check(!keep.has(surface), "wrong mesh");
    keep.add(surface);
    report.cloaks++;
  };
  const base = s.equip.map((v) => JSON.parse(JSON.stringify(v)));
  let t = 1;
  for (let id = 0; id < (all ? 7 : 1); id++) {
    const equip = base.slice();
    const grip = equip[0];
    equip[0] = { ...grip, imprint: { ...FrostArsenal.profile(grip), skin: id } };
    s.equip = equip;
    model.fit(equip);
    const initial = model.actor;
    if (!id) check(initial === first, "preparation mismatch");
    saw();
    const poses = new Set();
    const h = initial.userData.hitSurface.geom;
    for (const combo of [0, 1, 2]) {
      for (const src of ["basic", "special", "spell"]) {
        const source =
          src === "basic"
            ? id === 3
              ? "arrow"
              : id === 4
                ? "spark"
                : "blade"
            : src === "special"
              ? id === 3
                ? "salvo"
                : id === 4
                  ? "collapse"
                  : "art"
              : ["frost", "meteor", "chain"][combo];
        const sample = F.history(
          {
            source,
            combo,
            angle: 1.2,
            fromX: 0.9,
            fromZ: -0.2,
            x: 2,
            z: 1,
            point: { arm: id, drop: combo === 2, thrust: id === 5 && !combo },
            force: 1,
            school: combo,
            n: 1,
          },
          id,
        );
        const mark = { x: 1.24, z: 2 };
        const a = {
          sample,
          equip: grip ? equip.slice() : null,
          wait: 1.8,
          duration: 0.276,
          tell: 0.915,
          t: 1.33,
          mark,
          lit: -1,
          locked: false,
          ...F.image(sample, mark, FrostPrism.inside),
        };
        // Swap the live pair *after* registration. A replay cannot
        // change the first weapon, reapply an affix or move the player.
        s.equip = base.map((v) =>
          v.slot === 0 ? { ...v, imprint: { ...FrostArsenal.profile(v), skin: (id + 3) % 7 } } : v,
        );
        const before = JSON.stringify(s);
        model.step(a, t, false);
        check(!model.root.visible, "too early");
        a.locked = true;
        for (let j = 0; j < 2; j++) {
          if (j) {
            a.shape = F.reverse(a.shape);
            if (a.shape.form === "line") a.angle = a.shape.angle;
            a.returning = true;
            a.wait = 0;
          }
          for (let u = 0; u <= 23; u++) {
            a.t = a.wait + ((a.tell + a.duration + 0.194) * u) / 23;
            t += 0.03;
            const input = JSON.stringify(a);
            model.step(a, t, j === 1);
            check(JSON.stringify(a) === input, "movement changed a mark");
            if (u === 17) check(model.root.visible, "no strike " + id + src);
            if (u === 23) check(!model.root.visible, "replay stayed on");
            check(model.actor === initial, "lost old grip " + id);
            if (j === 1) check(model.uniforms.t.value === 0, "reduced motion");
            const b = h.attributes.position.array;
            report.poses++;
            report.vertices += b.length / 3;
            if (u % 9 === 4)
              check(
                b.every(Number.isFinite) && h.attributes.normal.array.every(Number.isFinite),
                "NaN in " + id + "/" + src,
              );
            let v = 0;
            for (let i = 5; i < b.length; i += 323) v += b[i];
            poses.add(v.toFixed(4));
          }
        }
        model.step(null, t, false);
        check(!model.root.visible, "exit");
        check(JSON.stringify(s) === before, "reflected strike mutated progress");
      }
    }
    check(poses.size > 54, "frozen echo " + id);
    s.equip = base;
  }
  Art.release(view.scene);
  check(
    report.dispose === materials.size + geometries.size,
    "dispose " + report.dispose + "/" + (materials.size + geometries.size),
  );
  return report;
}
desktop(
  "aftercast",
  async ({ context, open, check }) => {
    await context.route("**/play.js", (r) => r.fulfill({ contentType: "text/javascript", body: "" }));
    const page = await open();
    console.log(
      await page.evaluate(inspect, { record: P.stage(3, 1), all: !process.argv.includes("--quick") }),
    );
    check();
    console.log("PASS live steel, worn colours, mirrored cuts, three spells and re-arming");
  },
  { rig: true, timeout: 240000 },
).catch((e) => {
  console.error(e.stack);
  process.exitCode = 1;
});
