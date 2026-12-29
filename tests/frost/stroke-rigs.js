"use strict";
// Sample the equipped skeleton, including the forecast, live strike and
// release. The hilt alone cannot reveal a flip of the elbow behind it.
const desktop = require("./pc-fixture");

async function drills() {
  await Art.ready();
  const T = THREE, vec = () => new T.Vector3();
  const report = { attacks: 0, counters: 0, frames: 0, hits: 0, held: 0, repeats: 0, speed: [] };
  let where;
  function check(ok, why, value = "") {
    if (!ok) throw Error([where, why, value].join(" / "));
  }
  function sample(hilt, edge) {
    const elbow = hilt.parent, shoulder = elbow.parent;
    const rotation = (node) => node.getWorldQuaternion(new T.Quaternion());
    return {
      chest: rotation(shoulder.parent),
      arm: rotation(shoulder),
      forearm: rotation(elbow),
      blade: rotation(hilt),
      grip: hilt.getWorldPosition(vec()),
      point: hilt.localToWorld(edge.clone()),
    };
  }
  const motion = (a, b) => ({
    chest: a.chest.angleTo(b.chest),
    arm: a.arm.angleTo(b.arm),
    forearm: a.forearm.angleTo(b.forearm),
    blade: a.blade.angleTo(b.blade),
    grip: a.grip.distanceTo(b.grip),
    point: a.point.distanceTo(b.point),
  });

  function attack(id, combo, distance, angle, incoming = false) {
    const hz = id ? 90 : 120;
    where = ["hero", id, combo, distance, angle, incoming];
    let view, contact;
    const g = new Frost.World(Frost.initial(0), (type, p) => {
      if (type === "backswing") FrostFX.blades.event(view, type, p);
      if (type === "contact" && (p.defender || !contact)) {
        if (!p.defender) contact = p;
        FrostFX.surface.resolve(view, p);
      }
    }, () => 0.594);
    g.s.wins[0] = g.s.wins[1] = 1;
    FrostArsenal.refit(g, 0, id, 3);
    const hero = Art.contours.actor(() => Art.warrior(-1, -1, g.s.equip, false, g.s.tide));
    const other = Art.contours.actor(() => Art.warrior(0, 1, [], false, null, { elite: 0 }));
    const { hilt } = hero.userData;
    check(FrostFencing.practice(g, 1, 0), "practice");
    const e = g.enemies[0];
    g.intro = 0;
    Object.assign(e, { x: 0, z: distance, angle: Math.PI + angle, elite: 0, ward: 0 });
    Object.assign(g.h, { x: 0, z: 0, angle: 0, combo: combo ? combo - 1 : 2 });
    g.combo = combo ? 0.93 : 0;
    g.sight = e;
    view = {
      game: g, hero, impactId: 0, quality: "fine", units: new Map([[e, other]]), fx: [],
      timed(o, life, tick) { this.fx.push({ o, life, tick }); },
    };
    hero.userData.pose(g.h, 0, g);
    other.userData.pose(e, 0, g);
    g.use(0, e);
    const cut = g.art.cut;
    check(cut?.id === id && cut.combo === combo, "wrong attack");
    const edge = Art.longarms.edgePoint(vec(), cut);
    let old = sample(hilt, edge), landed = false, peak = 0, chest = 0, hand = 0, lead = 0, swing = 0;
    for (let i = 0; i < 80; i++) {
      if (incoming && i === 1) g.hurt(17, { x: 1.4, z: 0.6 }, "missile");
      g.step(1 / hz);
      if (!g.art.cut) break;
      other.userData.pose(e, cut.age, g);
      const pose = () => {
        hero.userData.pose(FrostFencing.pose(g), cut.age, g);
        return sample(hilt, edge);
      };
      const now = pose(), delta = motion(old, now);
      report.frames++;
      check(delta.blade < (id ? 0.81 : 0.595), "wrist roll", [i, delta.blade]);
      check(delta.forearm < (id ? 0.91 : 0.69), "elbow swivel", [i, delta.forearm]);
      if (id === 2 && combo === 2) check(delta.forearm < 0.63, "hammer locked out", [i, delta.forearm]);
      check(delta.grip < (id ? 0.33 : 0.277), "palm jump", [i, delta.grip]);
      if (!landed) {
        peak = Math.max(peak, hz * delta.point);
        if (delta.chest > chest) { chest = delta.chest; lead = i; }
        if (delta.point > hand) { hand = delta.point; swing = i; }
      }
      if (cut.bite && !landed) {
        const spot = other.userData.hitSurface.spot;
        check(contact && cut.age === cut.bite.at && spot, "missing edge contact");
        if (incoming) check(g.h.reaction?.hit.defender && g.h.grip, "missing simultaneous recoil");
        const p = hilt.worldToLocal(spot.world.clone());
        check(id ? p.distanceTo(edge) < 0.008 :
          Math.abs(p.z) < 0.008 && Math.abs(p.x) < 0.293 && p.y > 0.42 && p.y < 1.953,
          "hand separated from contact", p.toArray());
        const drift = Math.max(...Object.values(motion(now, pose())));
        check(drift < 1e-5, "moved in hit stop", drift);
        landed = true;
        report.held++;
      }
      old = now;
    }
    check(landed && !g.art.cut, "unfinished swing");
    if (!combo && distance === 2.351) {
      check(swing > lead, "point led the chest", [lead, swing]);
      report.speed.push(peak);
    }
    report.attacks++;
    for (const item of view.fx) Art.release(item.o);
    FrostFX.wear.clear(other);
    Art.release(hero);
    Art.release(other);
  }

  // Let the warning begin while the knight is reachable. Then take
  // the hit, catch the blow late, or step behind a committed swing.
  function counter(zone, lord, mode, d) {
    where = [lord ? "lord" : "sentry", zone, mode, d];
    const state = Frost.initial(11);
    state.wins = [1, 1, 1];
    state.sigil = -1;
    const actor = Art.warrior(lord ? 2 : 0, zone, [], false, null, { elite: 0 });
    const hero = Art.warrior(-1, -1, state.equip);
    const rig = actor.userData, edge = vec().set(0, 1.5, 0);
    let view, done = false, blocked = false;
    const g = new Frost.World(state, (event, p) => {
      if (event === "counter") { done = true; Art.bindSteel.finish(view, p); }
      if (event === "contact" && p.defender) FrostFX.surface.resolve(view, p);
      if (event === "deflect") { blocked = true; FrostFX.surface.parry(view, p); }
    }, () => 0.5);
    check(FrostFencing.practice(g, zone, lord ? 3 : 2), "practice");
    g.intro = 0;
    const e = g.enemies[0];
    view = { game: g, units: new Map([[e, actor]]), hero, t: 1 };
    Object.assign(e, { x: 0, z: 0, hp: e.max, angle: 0, cool: 0 });
    Object.assign(g.h, { x: 0, z: d, angle: Math.PI });
    if (lord) g.ai(e, 0.001);
    else {
      Object.assign(e, { kind: 0, elite: 0, tutor: zone, cool: 9 });
      e.wind = FrostThreat.start(g, e);
    }
    const w = e.wind;
    if (mode === "miss") Object.assign(g.h, { z: -d, angle: 0 });
    const forecast = FrostThreat.forecast(g, e, w);
    let old, after = 0;
    for (let i = 0; i < (w.max + 0.384) * 90; i++) {
      if (mode === "catch" && !blocked && !g.art.guard && i / 90 >= forecast.eta - 0.117)
        FrostFencing.guard(g, e);
      view.t += 1 / 90;
      if (i) g.step(1 / 90);
      hero.userData.pose(FrostFencing.pose(g), view.t, g);
      if (e.wind) Art.bindSteel.approach(view, e, actor);
      rig.pose(e, view.t, g);
      const now = sample(rig.hilt, edge);
      if (old) {
        const delta = motion(old, now);
        check(delta.blade < (lord ? 0.38 : 0.78), "blade reversal", [i, delta.blade]);
        if (!lord && mode === "miss") check(delta.grip < 0.3, "thrust grip jumped", [i, delta.grip]);
        check(delta.chest < 0.37, "body twisted on redirect", [i, delta.chest]);
        check(delta.forearm < 0.82 && delta.arm < 0.82, "arm flipped", [i, delta.arm, delta.forearm]);
      }
      // During a hit stop or inspection the same clock can be drawn
      // repeatedly, including the last frame of a parry or miss.
      rig.pose(e, view.t, g);
      const repeat = sample(rig.hilt, edge);
      const drift = Math.max(...Object.values(motion(now, repeat)));
      check(drift < 1e-5, "moving on repeat", [i, drift]);
      report.repeats++;
      if (done && after++ === 0) {
        const lock = rig.bind;
        check(lock?.solution, "missing fitted edge");
        const gap = rig.hilt.localToWorld(lock.solution.edge.clone()).distanceTo(lock.hit);
        check(gap < (lord || mode === "hit" ? 0.001 : 0.008), "missed the landing", gap);
        if (mode === "hit") report.hits++;
      }
      report.frames++;
      old = now;
      if (after > 31) break;
    }
    check(done && blocked === (mode === "catch"), "wrong outcome");
    report.counters++;
    FrostFX.wear.clear(hero);
    Art.release(actor);
    Art.release(hero);
  }
  for (const id of [0, 1, 2]) {
    attack(id, 0, 2.351, 0.224);
    attack(id, 1, 1.183, 0.224);
    attack(id, 2, id ? 2.351 : 1.183, id ? 1.761 : 0.224);
  }
  attack(0, 1, 2.091, 0.224);
  attack(1, 2, 2.84, -0.648);
  attack(2, 2, 1.425, 0);
  const [sword, axe, hammer] = report.speed;
  check(sword > axe && axe > hammer && hammer > 24, "lost weight or reach", report.speed);
  // A shot during the wind-up rocks the shoulder. The outgoing edge
  // should still land on the same frozen surface and rebound from it.
  for (const id of [0, 1, 2]) attack(id, 0, 2.351, 0.224, true);
  counter(0, false, "hit", 1.343);
  counter(1, false, "catch", 1.823);
  counter(2, false, "miss", 1.823);
  counter(0, true, "catch", 2.53);
  counter(1, true, "hit", 2.28);
  counter(2, true, "miss", 2.217);
  return report;
}
desktop("stroke-rigs", async ({ context, open, check }) => {
  await context.route("**/js/frost/play.js", (r) => r.fulfill({ contentType: "text/javascript", body: "" }));
  const page = await open();
  console.log("Blade and elbow continuity", await page.evaluate(drills));
  check();
}, { rig: true, timeout: 180000 }).catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
