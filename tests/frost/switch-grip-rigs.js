"use strict";
// Interrupt an ordinary strike with the equipped charged attack while
// in reach of another body. Re-sample the same instants as still mode.
const desktop = require("./pc-fixture");
async function inspect(extra = false) {
  await Art.ready();
  const T = THREE,
    F = FrostFencing,
    R = FrostRhythm,
    S = FrostFX.surface;
  Art.configure(extra);
  Art.detail = extra ? "fast" : "fine";
  const report = {
    bouts: 0,
    stops: 0,
    steps: 0,
    grips: 0,
    overlap: 0,
    pairs: 0,
    string: 0,
    launch: 0,
    sole: 0,
    clasp: 0,
    slip: 0,
    ankle: 0,
    queued: 0,
    live: 0,
    returns: 0,
    second: 0,
    breaks: 0,
    kills: 0,
    flank: 0,
    tracked: 0,
    turnsChecked: 0,
    clear: 0,
    repeats: 0,
    full: 0,
    turns: 0,
    rates: {},
  };
  const check = (ok, msg, w) => {
    if (!ok) throw Error(msg + " " + JSON.stringify(w));
  };
  const vec = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
  const position = (m) => vec().setFromMatrixPosition(m);
  const tilt = (m) => new T.Quaternion().setFromRotationMatrix(new T.Matrix4().extractRotation(m));
  const saber = [vec(0, 0.296), vec(0.017, 0.735), vec(-0.064, 1.027), vec(-0.169, 1.18)];
  function state(g) {
    const { h, art: a } = g;
    return JSON.stringify([
      g.time,
      h.hp,
      h.mp,
      h.x,
      h.z,
      h.angle,
      h.swing,
      h.cd,
      g.tally.hits,
      g.enemies[0].hp,
      a.valor,
      a.serial,
      a.elapsed,
      a.assault?.age,
      a.volley.draw?.life,
      a.volley.snap?.age,
      a.volley.flying.length,
    ]);
  }
  for (const id of extra ? [6] : [0, 1, 2, 3, 4, 5, 6]) {
    const s = Frost.initial(0);
    check(FrostKits.save(new Frost.World(s), 0, "剑盾"), "bookmark", id);
    s.equip[0] = FrostArsenal.styled(s.equip[0], id, 1, 4);
    s.equip[9] = FrostArsenal.styled(s.equip[9], id % 3, 1, 1);
    if (extra) check(FrostKits.save(new Frost.World(s), 1, "双刀"), "backup grip", id);
    const hero = Art.contours.actor(() => Art.warrior(-1, -1, s.equip, false, s.tide));
    let target = Art.contours.actor(() => Art.warrior(0, 0));
    const { hilt, buckler, secondBlade, footsteps, hitSurface } = hero.userData;
    const tools = [hilt, secondBlade ?? buckler];
    const shaft = hilt.children.find((j) => j.userData.nocked),
      lines = hilt.userData.lines;
    const shoes = footsteps.soles.map(({ leg }) =>
      hitSurface.parts.filter(({ joint }) => {
        for (let node = joint; node; node = node.parent) if (node === leg.ankle) return true;
        return false;
      }),
    );
    function grip(u, at, stage) {
      if (id === 5) {
        const palm = (o) =>
          hilt.worldToLocal(vec(0, -Art.physique.body.forearm).applyMatrix4(o.parent.matrixWorld));
        const a = palm(hilt),
          b = palm(buckler);
        check(
          Math.max(Math.hypot(a.x, a.z), Math.hypot(b.x, b.z)) < 0.001 &&
            a.y - b.y > 0.288 &&
            a.y - b.y < 0.98,
          "loose rear grip",
          [...at, a, b],
        );
        report.pairs++;
      }
      if (id === 3) {
        const [a, b] = lines.map((o) => vec(0, 1).applyMatrix4(o.matrixWorld));
        check(
          a.distanceTo(b) < 0.0001 && Math.abs(lines[0].scale.y + lines[1].scale.y - 2.086) < 0.00001,
          "split serving",
          at,
        );
        if (shaft.scale.x > 0.01) {
          check(a.distanceTo(position(shaft.matrixWorld)) < 0.0001, "string detached from shaft", at);
          report.clasp++;
        }
        if (stage === "release" && u.bowSnap?.age < 1e-6) {
          const p = u.bowSnap.tail;
          check(a.distanceTo(hero.localToWorld(vec(p.x, p.y, p.z))) < 0.0001, "missed launch", at);
          report.launch++;
        }
        report.string++;
      }
    }
    function clear(at, withdrawing, other = false) {
      if (id > 2 && id !== 6) return;
      // Check the real geometry of the gauntlets, head, chest and shield.
      const shell = Art.clearance.shell(hero);
      const foe = withdrawing && Art.clearance.shell(target);
      function path(j, points) {
        const o = tools[j],
          p = o.getWorldPosition(vec()),
          q = o.getWorldQuaternion(new T.Quaternion());
        check(Art.clearance.clear(shell, p, q, points), "cut through armour", [...at, j]);
        if (foe) {
          check(Art.clearance.clear(foe, p, q, points), "caught the opponent on the return", [...at, j]);
          report.clear++;
        }
        report.overlap++;
      }
      if (id === 6) {
        if (!other) path(0, saber);
        path(1, saber);
        return;
      }
      const face = Art.armaments.faces[id];
      path(0, [vec(0, 0.25), vec(0, [1.92, 1.87, 1.53][id])]);
      if (id) path(0, [vec(0.012 - face.x, face.y), vec(face.x - 0.003, face.y)]);
    }
    function drill(hz, when, hold, rear, distance = 1.35, follow = false, stop = 0, aim = 0, track = "") {
      const trace = [id, hz, when, hold, rear, distance, follow, stop, aim, track];
      const queue = id !== 0 && hz === 40 && hold === 0;
      const limit = F.forms[id].wind;
      const full = hold >= limit;
      const dt = 1 / hz;
      // Additional refresh rates must satisfy at least the next lower
      // benchmark. Keep the original three sets of limits unchanged.
      const benchmark = hz >= 120 ? 120 : hz >= 40 ? 40 : 24;
      const stats = (report.rates[hz] ??= { arc: 0, gap: 0 });
      const events = [];
      const g = new Frost.World(
        JSON.parse(JSON.stringify(s)),
        (event, p) => {
          if (event === "backswing" && !p.crossing) S.windup(view, p);
          if (event === "contact") S.resolve(view, p);
          if (event === "warArt") events.push(p);
        },
        () => 0.53,
      );
      const view = {
        scene: new T.Scene(),
        timed() {},
        game: g,
        hero,
        units: new Map(),
        t: 0,
        impactId: 0,
        quality: Art.detail,
        fx: [],
        text: [],
        elapsed: 0,
        feedback: 0,
      };
      const lethal = track === "down";
      check(lethal ? g.enter(0) : F.practice(g, 0, 1), "start encounter", trace);
      const h = g.h,
        e = g.enemies[0];
      Object.assign(h, { x: 0, z: 0, angle: 0 });
      Object.assign(e, { x: 0, z: distance, angle: Math.PI, cool: 9, kind: 0, buckler: null });
      if (lethal) {
        // A living enemy out of reach keeps the wave active. The first
        // cut should finish the near guard without resetting the wrist.
        Object.assign(e, { hp: 1, creature: 0 });
        const far = Object.assign(g.enemies[1], { x: 5, z: 5, cool: 9 });
        g.enemies = [e, far];
      } else g.enemies = [e];
      g.sight = e;
      g.lock = null;
      view.units.set(e, target);
      function tick(span) {
        g.step(span);
        R.tick(g, span, span);
        view.t = g.time;
      }
      let second = false;
      let previous = null,
        live = false;
      function sample(stage, pause = false) {
        const u = F.pose(g);
        const at = [...trace, stage, g.time];
        const before = state(g);
        function project(world = g) {
          hero.userData.pose(u, view.t, world);
          hero.updateMatrixWorld(true);
          const inv = hero.matrixWorld.clone().invert();
          return tools.map((t) => inv.clone().multiply(t.matrixWorld));
        }
        target.userData.pose(e, view.t, g);
        target.updateMatrixWorld(true);
        const next = project();
        // The torso follows the mouse. Measure in body space so a fast
        // pointer turn cannot mask a jump at the wrist or at the tip.
        if (aim && (stage === "held" || (u.cut?.special && u.cut.age <= 0.185 && stage === "spent"))) {
          const m = next[1],
            prior = previous[1];
          const point = saber.at(-1);
          const d = position(m).distanceTo(position(prior));
          const tip = point.clone().applyMatrix4(m).distanceTo(point.clone().applyMatrix4(prior));
          const angle = tilt(m).angleTo(tilt(prior));
          const [reach, roll, arc] = {
            24: [0.86, 1.57, 1.64],
            40: [0.57, 1.13, 1.28],
            120: [0.211, 0.45, 0.585],
          }[benchmark];
          check(d < reach && angle < roll && tip < arc, "discontinuous guard", [...at, d, angle, tip]);
          report.turnsChecked++;
        }
        if (pause) {
          const later = project();
          check(
            next.every((m, i) => m.elements.every((n, j) => Math.abs(n - later[i].elements[j]) < 1e-5)),
            "pause drift",
            at,
          );
          report.stops++;
        }
        if (id === 6 && u.cut?.special) {
          const strike = u.cut.parts[1];
          const start = strike.wind - strike.half;
          if (u.cut.age > 0 && u.cut.age < start) {
            // On the opening slash the other hand is still a guard.
            check(!u.cut.hands[1].has(e), "early return hit", at);
            const first = u.cut.parts[0];
            clear(at, e.hp > 0, !(aim && u.cut.age < first.wind - first.half));
            report.returns++;
          }
          if (!second && u.cut.hands[1].has(e)) {
            check(
              u.cut.hands[0].has(e) && u.cut.age >= start && u.cut.age <= strike.wind + strike.half + dt,
              "wrong edge or timing",
              at,
            );
            second = true;
            report.second++;
          }
        }
        if (!live && u.cut?.special && u.cut.age >= (id === 5 ? 0.054 : 0.048)) {
          // A fresh art state has no saved grip. By the first active
          // sample the physical weapon must agree exactly with it.
          const open = Object.create(g);
          open.art = { ...g.art };
          const actual = project(open);
          check(
            next.every((m, i) => m.elements.every((n, j) => Math.abs(n - actual[i].elements[j]) < 1e-5)),
            "shortened an active stroke",
            at,
          );
          report.live++;
          live = true;
        }
        const pressed = stage === "wind" || stage === "queue" || (stage === "release" && id !== 3);
        if (pressed || stage === "held")
          for (const [j, m] of next.entries()) {
            const d = position(m).distanceTo(position(previous[j]));
            const a = tilt(m).angleTo(tilt(previous[j]));
            if (pressed) {
              check(d < 0.001 && a < 0.001, "input snap", [...at, j, d, a]);
              report.slip = Math.max(report.slip, d);
              report.grips++;
            } else {
              const [reach, turn] = { 24: [0.805, 1.47], 40: [0.525, 1.07], 120: [0.193, 0.45] }[benchmark];
              check(d < reach && a < turn, "lost guard on draw", [...at, j, d, a]);
              stats.gap = Math.max(stats.gap, d);
              stats.arc = Math.max(stats.arc, a);
            }
          }
        previous = next;
        if (stage !== "basic") {
          for (const [k, boot] of shoes.entries()) {
            const y = Art.motion.support(boot) / hero.scale.y;
            const error = Math.abs(y - footsteps.state.feet[k].clearance - 0.011);
            check(error < 0.001, "airborne heel", [...at, k, error]);
            report.ankle = Math.max(report.ankle, error);
            report.sole++;
          }
          if (u.action?.held) {
            clear(at, g.art.elapsed > 0 && g.art.elapsed < 0.151);
            if (aim && g.art.elapsed >= 0.151) clear(at, true);
          }
          grip(u, at, stage);
          check(state(g) === before, "pose advanced simulation", at);
        }
        report.steps++;
      }
      sample("basic");
      if (when) {
        if (follow) {
          g.combo = 0.3;
          h.combo = 0;
        }
        R.strike(g, null, true, 0);
        if (follow) check(g.art.cut.combo === 1, "missed off-hand attack", trace);
        check(g.art.cut?.id === id || g.art.volley.draw?.id === id, "ordinary swing", trace);
        for (let t = 0; t < when - 1e-8; t += dt) {
          tick(Math.min(dt, when - t));
          sample("basic");
        }
      }
      g.art.valor = 100;
      // Compare in body space, including a retarget by half a turn
      // while the previous shot is still bearing on the string.
      const pin = () => hero.worldToLocal(vec(0, 1).applyMatrix4(lines[0].matrixWorld));
      const serving = id === 3 && pin();
      const star = hilt.userData.orbit?.star,
        pulse = star?.scale.x;
      if (rear) {
        g.sight = null;
        report.turns++;
      }
      if (track === "lock") g.lock = e;
      const point = aim && !g.lock ? { x: e.x, z: e.z } : rear ? { x: h.x, z: h.z - 3 } : null;
      const seen = extra && Art.sabers.witness(g.art.cut);
      if (seen) check(seen.deref() === target, "wrong defender", trace);
      check(F.wind(g, point), "wind", trace);
      check(!g.art.cut && !g.art.volley.draw, "double attack", trace);
      sample("wind", true);
      if (extra) check(Art.measure.withdrawing(g.art) === !!seen, "lost bearing", trace);
      if (serving) check(pin().distanceTo(serving) < 0.0001, "reset the half-drawn string", trace);
      if (id === 4) check(Math.abs(star.scale.x - pulse) < 0.0001, "lost the staff pulse", trace);
      // A stowed pair has to wait for the shot, flurry or shockwave
      // to finish. Accepting that queue must not drop the current grip.
      if (queue) check(!FrostKits.draw(g, 0), "swapped while held", trace);
      const span = full ? limit - 1e-7 : hold;
      for (let i = 0; i * dt < span - 1e-8; i++) {
        // As with a live pointer, move the aim just before letting go.
        if (aim && (track === "lock" || track === "pointer" || (i + 1) * dt >= span)) {
          const a = aim * Math.min(((i + 1) * dt) / span, 1);
          const x = -Math.sin(a),
            z = Math.cos(a);
          if (track === "lock") {
            // A moving lock must work without supplying a mouse point.
            Object.assign(e, { x: h.x + distance * x, z: h.z + distance * z, angle: Math.PI - a });
          } else g.art.aim = { x: h.x + 3 * x, z: h.z + 3 * z };
        }
        tick(Math.min(dt, span - i * dt));
        sample("held", i === 1);
        if (i === 1 && full) {
          const snapshot = state(g);
          check(!F.wind(g, null) && state(g) === snapshot, "repeated key restarted draw", trace);
          sample("wind", true);
          report.repeats++;
        }
      }
      if (full) {
        check(g.art.held, "premature release", trace);
        tick(2e-7);
        check(!g.art.held && !F.release(g), "double release", trace);
        report.full++;
      } else check(F.release(g), "release", trace);
      sample("release", true);
      if (aim) {
        check(Math.abs(g.art.assault.angle + aim) < 1e-5, "wrong guard bearing", trace);
        report.flank++;
        if (track === "lock" || track === "pointer") report.tracked++;
      }
      check(
        events.length === 1 && Math.abs(events[0].charge - hold / F.forms[id].wind) < 1e-6,
        "wrong charge",
        trace,
      );
      if (queue) {
        check(FrostKits.draw(g, 0) && !g.art.change.ready, "lost buffered swap", trace);
        sample("queue", true);
      }
      const returning = id === 6 && !rear && !stop;
      const end = stop
        ? Math.round(0.042 * hz)
        : Math.ceil((returning ? (aim < 0 ? 0.308 : 0.286) : 0.125) * hz);
      for (let j = 1; j <= end; j++) {
        tick(dt);
        sample("spent", j === 2);
      }
      if (lethal) {
        check(
          g.summary.kills === 1 && !g.enemies.includes(e) && g.art.assault?.hands[0].has(e) && !second,
          "wrong follow-through after a kill",
          trace,
        );
        report.kills++;
      } else if (returning) check(second, "lost the second blade", trace);
      if (stop) {
        // Use the actual guard and dodge inputs during the first turn.
        const hits = g.tally.hits;
        check(g.art.assault && !second, "not interrupting a flurry", trace);
        if (stop === 1) check(F.guard(g), "failed to brace", trace);
        else g.use(4, null);
        check(!g.art.assault && (stop === 1 ? g.art.guard > 0 : h.dash > 0), "missed interrupt", trace);
        sample("basic", true);
        for (let k = 1; k <= Math.ceil(0.3 * hz); k++) {
          tick(dt);
          sample("basic", k === 3);
          check(!F.pose(g).cut && g.tally.hits === hits, "orphaned hit after interrupt", trace);
        }
        report.breaks++;
      }
      if (queue) {
        for (let i = 0; g.art.change && i < 3 * hz; i++) {
          tick(dt);
          if (g.art.change?.ready && !g.art.change.taken) sample("change");
        }
        check(!g.art.change && F.weapon(g.s) === 0 && !F.pose(g).action?.fading, "unfinished swap", trace);
        report.queued++;
      }
      if (extra) check(!Art.measure.withdrawing(g.art), "retained bearing", trace);
      if (extra && queue) {
        for (const slot of [1, 0, 1]) {
          for (let i = 0; i < 2 * hz && g.art.drawWait; i++) tick(dt);
          check(FrostKits.draw(g, slot), "could not draw again", trace);
          for (let i = 0; i < hz && g.art.change; i++) {
            tick(dt);
            if (F.weapon(g.s) === 6) sample("change", i === 1);
            check(!Art.measure.withdrawing(g.art), "stale grip after swap", trace);
          }
          check(!g.art.change && F.weapon(g.s) === (slot ? 6 : 0), "wrong weapon", trace);
        }
        check(g.tally.draws === 4, "lost equipment change", trace);
      }
      report.bouts++;
    }
    for (const hz of [24, 40, 120]) {
      drill(hz, 0.094, 0.165, false);
      drill(hz, 0.155, 0.032, true);
      drill(hz, 0.056, 0, false);
    }

    drill(40, 0.125, 0.55, false);
    drill(24, 0.099, F.forms[id].wind, true);
    // At these distances an uncorrected return can drag the cheek
    // of an axe across a visor, or a saber through the shield arm.
    if (id === 1 || id === 2 || id === 6) {
      const interrupted = id === 1 ? 0.1 : id === 2 ? 0.125 : 0.15;
      drill(120, interrupted, 0.16, false);
      if (extra) {
        // Repeat against fresh models. Carried cuts must follow the
        // current pose instead of a cached mesh or the previous actor.
        for (const hz of [144, 165, 240, 60, 90]) {
          drill(hz, 0.15, 0.16, false);
          drill(hz, 0.094, 0.16, false, 1.35, false, 2);
          drill(hz, 0.155, 0.16, false, 1.35, true);
          drill(hz, 0.155, 0.165, false, 1.35, false, 0, -0.24);
          drill(hz, 0.155, 0.165, false, 1.35, false, 0, 0.47);
          if (hz === 144 || hz === 240) {
            Art.release(target);
            target = Art.contours.actor(() => Art.warrior(0, 0));
          }
        }
        // A released or missing adversary must not even sample the
        // hands. Use an inaccessible getter so accidental reads fail.
        const sentinel = [{
          get weapon() {
            throw Error("read a retired rig");
          },
        }];
        check(Art.sabers.witness({}) === null, "invented contact", id);
        for (const value of [undefined, { visible: false }, { visible: true, parent: null }])
          Art.sabers.retract({ deref: () => value }, 0.5, hero, sentinel);
        const scene = new T.Scene();
        scene.add(hero, target);
        const cut = {};
        const spot = { surface: vec(0, 0, 1) };
        const alternate = Art.contours.actor(() => Art.warrior(1, 0));
        Art.sabers.remember(cut, -1, 0.13, target, spot);
        Art.sabers.remember(cut, 1, 0.19, alternate, spot, true);
        const old = Art.sabers.witness(cut);
        check(old instanceof WeakRef && old.deref() === target, "illegal carry", id);
        Art.sabers.remember(cut, 1, 0.19, alternate, spot);
        check(Art.sabers.witness(cut)?.deref() === alternate, "followed the wrong stroke", id);
        Art.release(alternate);
        Art.release(target);
        Art.sabers.retract(old, 0.5, hero, sentinel);
        Art.release(hero);
        check(
          report.bouts === 37 &&
            report.returns > 600 &&
            report.second === 28 &&
            report.breaks === 5 &&
            report.turnsChecked > 450 &&
            report.clear > 1800 &&
            report.stops > 150 &&
            report.overlap > 2100 &&
            report.queued === 1,
          "high refresh coverage",
          report,
        );
        return report;
      }
      drill(120, id === 6 ? 0.1875 : interrupted, 0.16, false, 1.93);
    }
    if (id === 6) {
      // The two hands can pass on either side of the centre line.
      // Sample one tick before and after motion changes direction.
      drill(120, 0.155, 0.16, false);
      drill(120, 19 / 120, 0.16, false);
      drill(120, 0.1, 0.16, false, 1.35, true);
      drill(120, 19 / 120, 0.16, false, 1.35, true);
      drill(120, 20 / 120, 0.16, false, 1.35, true);
      drill(120, 0.1, 0.16, false, 1.93, true);
      drill(120, 0.155, 0, false, 1.35, true);
      drill(120, 0.155, 0, false, 1.35, true, 1);
      drill(120, 0.094, 0.16, false, 1.35, false, 2);
      // Also aim at open ground on either side of the target.
      for (const aim of [-0.24, 0.2, 0.47]) drill(120, 0.155, 0.165, false, 1.35, false, 0, aim);
      // Charge from rest as well. The previous cut's contact is over.
      // At arm's length test an abrupt redirection, a continuous pointer
      // sweep, a moving lock and cancellation by both defensive inputs.
      for (const hz of [24, 40, 120]) {
        for (const aim of [0.62, 0.7, Math.PI / 2, -Math.PI / 2])
          drill(hz, 0, 0.165, false, 1.35, false, 0, aim);
        drill(hz, 0, 0.165, false, 1.35, false, 0, 1.05, "pointer");
        drill(hz, 0, 0.165, false, 1.35, false, 0, 0.291, "lock");
        drill(hz, 0, 0.165, false, 1.35, false, 1, 0.7);
        drill(hz, 0, 0.165, false, 1.35, false, 2, 0.62);
        drill(hz, 0, 0.165, false, 1.35, false, 0, 0.62, "down");
        // An early release still overlaps the idle guard at arm's length
        // and at the outer reach of the blade.
        for (const a of [-0.7, 0.62]) {
          drill(hz, 0, 0.032, false, 1.35, false, 0, a);
          drill(hz, 0, 0.1, false, 2.4, false, 0, a);
        }
      }
      for (const aim of [0.54, 0.58, 0.65, 0.73, 0.81, 0.94, 1.22, 1.46])
        drill(120, 0, 0.165, false, 1.35, false, 0, aim);
    }
    Art.release(target);
    Art.release(hero);
  }
  check(
    report.bouts === 142 &&
      report.returns > 200 &&
      report.second === 57 &&
      report.breaks === 8 &&
      report.live === 77 &&
      report.flank === 50 &&
      report.kills === 3 &&
      report.tracked === 6 &&
      report.turnsChecked > 500 &&
      report.clear > 300 &&
      report.repeats === 7 &&
      report.queued === 6 &&
      report.full === 7 &&
      report.turns === 28 &&
      report.stops > 250 &&
      report.pairs > 150 &&
      report.string > 150 &&
      report.launch === 11 &&
      report.clasp > 45 &&
      report.sole > 2000 &&
      report.overlap > 450,
    "coverage",
    report,
  );
  return report;
}
desktop(
  "switch-grip",
  async ({ context, open, check }) => {
    await context.route("**/play.js", (r) =>
      r.fulfill({ status: 200, contentType: "text/javascript", body: "" }),
    );
    const page = await open();
    console.log("Ordinary strikes into charged attacks", await page.evaluate(inspect));
    console.log("High refresh saber recovery on fast detail", await page.evaluate(inspect, true));
    check();
  },
  { rig: true, timeout: 180000 },
).catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
