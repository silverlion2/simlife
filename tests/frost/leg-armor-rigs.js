"use strict";
// Check the artist's last against the live ankle pivot. A passing icon does
// not guarantee that a sabaton clears the ground in a running pose.
const inspect = require("./hallmark-rigs");

async function verify() {
  await Art.ready();
  Art.configure(true);
  Art.detail = "fast";
  const A = FrostArsenal,
    s = Frost.initial(0),
    T = THREE;
  const ensure = (ok, m) => {
    if (!ok) throw Error(m);
  };
  const report = { feet: 0, pitches: 0, maxError: 0, heights: [] };
  const tips = new Set();
  function boot({ parts, geom }, joint, d, skin) {
    const v = new T.Vector3(),
      toe = v.clone(),
      finishes = new Set();
    const local = [];
    const pivot = new T.Matrix4().copy(joint.parent.matrixWorld).invert().multiply(joint.matrixWorld);
    for (const p of parts) {
      if (p.joint !== joint) continue;
      for (let i = 0; i < p.p.length; i += 3) {
        v.fromArray(p.p, i);
        if (v.z > toe.z) toe.copy(v);
        finishes.add(geom.attributes.finish.getX((p.offset + i) / 3));
        v.applyMatrix4(pivot);
        local.push(v.z, v.y);
      }
    }
    ensure(finishes.size >= 3, "welt, leather or steel absent");
    ensure(
      toe.z > 0.3 && toe.z < 0.36 && d * toe.x < -0.006,
      "big toe on wrong side " + [d, skin, ...toe.toArray()],
    );
    tips.add(Math.round(toe.z * 1000));
    return local;
  }
  function support(v, sine, cosine) {
    let y = Infinity;
    for (let i = 0; i < v.length; i += 2) y = Math.min(y, v[i + 1] * cosine - v[i] * sine);
    return y;
  }
  for (let id = 0; id < 5; id++) {
    const base = new Set();
    for (let skin = 0; skin < 3; skin++) {
      const greave = (skin + id) % 3,
        honor = id % 2 === 1;
      const kit = s.equip.map((g, i) =>
        A.styled({ ...g, tier: honor ? 3 : 0 }, i === 3 ? skin : i === 11 ? greave : 0, i === 3 ? 2 : 0),
      );
      kit[3].imprint.sole = id;
      const actor = Art.contours.actor(() =>
        Art.warrior(-1, -1, kit, false, s.tide, honor ? { regalia: { badges: 63, patina: 2 } } : {}),
      );
      actor.updateMatrixWorld(true);
      const { footsteps, hitSurface } = actor.userData;
      for (const [side, { leg, rim }] of footsteps.soles.entries()) {
        const d = side ? 1 : -1;
        const raw = boot(hitSurface, leg.shoe, d, skin);
        base.add(Math.round(-support(rim, 0, 1) * 100000));
        for (let i = -9; i <= 16; i++) {
          const angle = 0.04 * i,
            args = [Math.sin(angle), Math.cos(angle)];
          const delta = Math.abs(support(raw, ...args) - support(rim, ...args));
          report.maxError = Math.max(report.maxError, delta);
          ensure(delta < 0.00002, "ornament touching the floor " + [id, skin, d, angle, delta]);
          report.pitches++;
        }
        // Wings must point outboard on both knees. Include the extra
        // fan awarded to returning crews over all three base shapes.
        const [guard] = leg.shin.children.filter((j) => j !== leg.ankle);
        let outer = -Infinity,
          inner = -Infinity;
        for (const { joint, p } of hitSurface.parts)
          if (joint === guard) {
            for (let i = 0; i < p.length; i += 3) {
              outer = Math.max(outer, p[i] * d);
              inner = Math.max(inner, -p[i] * d);
            }
          }
        const span = honor ? 0.23 : greave === 2 ? 0.2 : 0.05;
        ensure(outer > span && inner < 0.09, "greave crossed the stride " + [id, skin, outer, inner]);
        report.feet++;
      }
      Art.release(actor);
    }
    ensure(base.size === 1, "shoe style changed ground clearance " + [id, ...base]);
    report.heights.push([...base][0]);
  }
  ensure(tips.size === 3, "shared toe shape");
  ensure(new Set(report.heights).size === 5, "missing sole relief");
  return report;
}
inspect(verify, "Verified left and right sabatons, ground clearance and outboard knee fittings").catch(
  (err) => {
    console.error(err);
    process.exitCode = 1;
  },
);
