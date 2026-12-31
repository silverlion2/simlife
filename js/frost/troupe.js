"use strict";
// One source of time for the small live theatre, the formation portraits,
// replays and the main battle. A seek never relies on a prior animation tick.
const FrostTroupe = (() => {
  const data = typeof module !== "undefined" ? require("./pilgrims") : FrostPilgrims;
  const { actors, timeline } = data;
  const contact = timeline.attack.indexOf(0);
  const wrap = (x) => x - Math.floor(x);
  const mode = (id, key) => actors[id].clips[key];
  const fallStart = 0.066, fallSpan = 0.345;
  const fallAge = (age) => Math.max(0, Math.min(1, (age - fallStart) / fallSpan));
  function nearest(clip, beats, age) {
    for (let i = 1; i < beats.length; i++) if (age < (beats[i - 1] + beats[i]) * 0.5) return clip[i - 1];
    return clip[clip.length - 1];
  }
  function frame(id, key, age) {
    const beats = timeline[key],
      clip = mode(id, key);
    // In particular, do not remove the arrow or let the head of the
    // hammer enter the target one exposure before the attack event.
    if (key === "attack" && age < 0 && age >= beats[contact - 1]) return clip[contact - 1];
    return nearest(clip, beats, age);
  }
  function travel(id, t, run) {
    const phase = wrap(t * (run ? (id === 3 || (id >= 7 && id !== 9) ? 1.46 : 1.883) : 0.476) + id * 0.187);
    return run
      ? mode(id, "run")[Math.floor(phase * timeline.run)]
      : mode(id, "idle")[Math.round((1 - Math.abs(phase * 2 - 1)) * (timeline.idle - 1))];
  }
  const castAge = (dt) => dt * (dt < 0 ? 0.38 / 0.26 : 0.425 / 0.346);
  const cast = (id, dt) => frame(id, "attack", castAge(dt));
  function lead(id, t, shotAge, counterAge, defended) {
    if (counterAge >= 0 && counterAge < 0.243 && Math.abs(shotAge) > 0.122)
      return frame(id, defended ? "brace" : "recoil", counterAge);
    if (shotAge >= -0.38 && shotAge < 0.425) return frame(id, "attack", shotAge);
    return travel(id, t, false);
  }
  const roster = [
    [6, 8],
    [7, 11],
    [9, 10],
  ];
  function foe(route, boss) {
    return roster[route][+boss];
  }
  const build = [1, 1, 1, 1, 1, 1, 1.058, 1.112, 1.302, 1.128, 1.264, 1.291];
  // A fatal hit starts in the exact grip of the last recoil. Use the
  // bent-knee entry until it rejoins the common landing. Keep the full
  // upright clip accessible to a direct frame() seek.
  const falling = actors.map(({ clips }, id) => {
    if (!clips.fall) return [];
    return [frame(id, "recoil", fallStart), ...clips.kneel, ...clips.fall.slice(1 + clips.kneel.length)];
  });
  // Settle the open hand before the .249 beat recovery deadline.
  // Re-space the last two recoil samples to accommodate the resting grip.
  const release = [...timeline.recoil.slice(0, -2), 0.222, 0.233, ...timeline.settle];
  const returning = actors.map(({ clips }) => clips.settle ? [...clips.recoil, ...clips.settle] : []);
  const firstLift = (timeline.attack[0] + timeline.attack[1]) * 0.5;
  const committed = 0.128, recoverBy = 0.249, raised = -0.292;
  // Bring a deflected wrist into the windup that is already due. The
  // hand is still raised after the hit, close to the second lift pose.
  // Meet the unmodified counter by the time its attacking arm commits.
  const endLift = (d, hurt) => Math.min(recoverBy, hurt - d - committed);
  const beginLift = (end) => Math.max(0.005, Math.min(0.045, 0.25 * end));
  function gather(d, hurt) {
    if (d >= -committed || hurt < 0 || hurt >= recoverBy) return null;
    const hit = d - hurt;
    const end = endLift(d, hurt);
    const arrive = end + hit;
    const begin = beginLift(end);
    if (arrive < raised || end <= begin || hurt < begin) return null;
    return raised + (arrive - raised) * ((hurt - begin) / (end - begin));
  }
  function enemy(id, t, running, dt, hurt, death, nextIn = Infinity) {
    if (death > 0) return nearest(falling[id], timeline.fall, death);
    if (running) return travel(id, t, true);
    // A blow that landed inside the protected strike window must not
    // replay its tail over the downswing as that window closes.
    if (hurt >= 0 && hurt < recoverBy && Math.abs(dt) > committed && Math.abs(dt - hurt) > committed) {
      // An incoming second blow keeps the hands high. Never cue an
      // abandoned windup between two closely spaced hit samples.
      if (hurt + nextIn < recoverBy && (dt >= 0 || dt + nextIn < -committed))
        return frame(id, "recoil", Math.min(hurt, 0.206));
      const wind = gather(dt, hurt);
      if (wind !== null) return frame(id, "attack", wind);
      if (dt > 0 || dt - hurt + recoverBy < firstLift) return nearest(returning[id], release, hurt);
      return frame(id, "recoil", hurt);
    }
    if (dt >= -0.38 && dt < 0.425) return frame(id, "attack", dt);
    return travel(id, t, false);
  }
  const strike = (id) => mode(id, "attack")[contact];
  const portrait = (id, pose) =>
    pose === 3
      ? frame(id, "attack", [-0.221, -0.019, -0.09, -0.124, -0.064, -0.09][id])
      : pose === 4
        ? strike(id)
        : pose === 0 || pose === 1
          ? mode(id, "run")[pose * 10 + 4]
          : mode(id, "idle")[2];
  // Match the sampled armor, weapon or coat to the same exposed frame
  // used by the silhouette solver. Hosts face left on the stage.
  const poses = new WeakMap();
  const cuts = new Set(["arrive", "depart", "retreat", "yield", "parry"]);
  for (const actor of actors) {
    for (const [key, rows] of Object.entries(actor.clips))
      rows.forEach((row, i) => {
        poses.set(row, {
          key, i, rows, marks: actor.surfaces?.[key]?.[i], guide: actor.guides[key][i],
          clasp: actor.clasps?.[key]?.[i],
          sheet: cuts.has(key) ? data.crossing : actor.atlas,
        });
      });
  }
  const sheet = (row) => poses.get(row).sheet;
  const clasp = (row) => poses.get(row).clasp;
  const guide = (row) => poses.get(row).guide;
  function profile(frame, height) {
    const band = Math.max(0, Math.min(12, Math.round((height - 68) / 2)));
    const { marks, guide } = poses.get(frame);
    return { inset: Math.max(0, guide[4 + band] - 1), face: marks[band] };
  }
  // Distances are in the rig's own side plane, looking toward +X, Y up.
  // Pose, metalwork, soles and emitters all use this one rigid transform.
  function point(body, x, h) {
    return [body.x + x * body.c + h * body.s, body.h + h * body.c - x * body.s];
  }
  function planted(pins, x, angle) {
    const c = Math.cos(angle), s = Math.sin(angle);
    const near = pins[1] * c - pins[0] * s;
    const far = pins[3] * c - pins[2] * s;
    // The lower foot carries the load. Keep the authored clearance of a
    // raised heel even when the weight switches to the opposite boot.
    const h = Math.min(pins[1], pins[3]) - Math.min(near, far);
    return { x, h, c, s };
  }
  // Between two baked strides, pin the actual loaded boot in the room.
  // Pay the travel back at shoulder height, letting the chest lead the
  // free leg through the passing pose. A retreat reverses the heel roll.
  function stride(id, pace, back) {
    const { index, delta, fraction } = pace;
    const rows = mode(id, "run"), row = rows[index];
    const next = rows[(index + (fraction < 0 ? rows.length - 1 : 1)) % rows.length];
    const pins = guide(row), foot = index < rows.length / 2 ? 0 : 2;
    const turn = ((index + fraction) / rows.length) * 2 * Math.PI;
    const mass = id === 3 ? 0.8 : 1 / build[id];
    const lean = mass * (
      (back ? -0.032 : 0.047) + 0.018 * Math.sin(turn * 2 - 0.94) + 0.012 * Math.sin(turn)
    );
    // Between toe-off and heel strike there is no loaded foot. Let
    // the centre coast through the airborne pose in either direction.
    const travel = pins[foot + 1] > 1 ? 0 : delta;
    const through = travel + (next[6] - row[6]) * Math.abs(fraction);
    // Limit the transfer at the two longest passing steps. An unbounded
    // pitch would whip the end of a sword up as the next leg takes over.
    const angle = lean + 0.078 * Math.tanh(through / (0.078 * row[7]));
    const x = -travel + pins[foot] * (1 - Math.cos(angle)) - pins[foot + 1] * Math.sin(angle);
    return { ...planted(pins, x, angle), phase: index + fraction };
  }
  // The last rear sole of the run meets the braking clip at exposure
  // 14. The first charge pays the travel back through the other foot
  // and rejoins exposure 6. Both distances are measured ankle to ankle.
  const approach = 33.9, launch = 22.52;
  const approachCut = (timeline.arrive[0] - approach) / 2;
  const launchCut = (timeline.depart[timeline.depart.length - 1] + launch) / 2;
  const transfer = [4, 8, 11].map((i) => (timeline.retreat[i - 1] + timeline.retreat[i]) / 2);
  const spacing = [0, 10, -13, 0, -9, 11];
  const stagger = (id, d, back) =>
    !back && id < 6 ? spacing[id] * smooth(Math.abs(d) / 59) : 0;
  // A short first windup can already be two exposures old on arrival.
  // Start at the open guard. Recover the original clock before the step,
  // the low-cut warp, and the first blade trail can begin.
  function opening(p, d) {
    if (d >= -0.22 || p >= 0.16) return d;
    return d - Math.max(0, 0.38 + d - p) * (1 - smooth(p / 0.16));
  }
  // Every transition uses a complete baked pose. Fit the exposed stance
  // sole exactly to the road and carry the shoulder between two samples.
  // Returning a signed offset keeps a formation stagger out of the rig.
  function march(id, distance, pace, { back, feedback, hurt = -1, guard = false }) {
    const clips = actors[id].clips;
    const offset = stagger(id, distance, back), d = distance + offset;
    const begin = d < 0;
    const join = begin ? -approach : launch;
    const at = begin ? 65.98 : 30.41;
    // Select the true run exposure down to the midpoint of its cell.
    if (!back && (begin ? d <= approachCut : d >= launchCut)) {
      const step = pace(at + d - join);
      return { frame: clips.run[step.index], body: stride(id, step, false), offset };
    }
    const key = back ? "retreat" : begin ? "arrive" : "depart";
    const times = timeline[key], rows = mode(id, key);
    const clock = back ? -d : d;
    const i = poses.get(nearest(rows, times, clock)).i;
    const caught = back && hurt >= 0 && hurt < 0.24 && (id === 0 || id === 3);
    const held = caught ? (guard ? clips.parry : clips.yield) : null;
    const hit = caught ? frame(id, guard ? "brace" : "recoil", 0.064) : null;
    const row = held?.[i] ?? rows[i], pins = guide(row);
    const delta = clock - times[i], dir = Math.sign(delta);
    const j = i + dir;
    let next = held?.[j] ?? rows[j], end = times[j];
    if (!next) {
      const between = !back && (begin ? j < 0 : j >= rows.length);
      next = between ? clips.run[begin ? 14 : 6] : hit && j < 0 ? hit : clips.idle[2];
      end = between ? join : back && j > 0 ? 131 : 0;
    }
    const through = back ? -delta : delta;
    const rear = times[i] < transfer[0] || (times[i] >= transfer[1] && times[i] < transfer[2]);
    const foot = (back ? rear : begin) ? 2 : 0;
    const amount = delta ? delta / (end - times[i]) : 0;
    const carry = through + (next[6] - row[6]) * amount;
    let lean = 0, push = 0;
    if (back) {
      if (hit) {
        const quiet = feedback ? 1 : 0.45;
        const ease = 1 - smooth(clock / 23);
        lean = reaction(hit, 0.064, guard, quiet) * ease;
        push = -recoil(0.064, guard) * (guard ? 8 : 19) * quiet * ease;
      }
    } else {
      const loaded = stride(id, pace(at), false);
      lean = Math.asin(loaded.s) * smooth(d / join);
    }
    const angle = lean + 0.072 * Math.tanh(carry / (0.072 * row[7]));
    const x = push - through + pins[foot] * (1 - Math.cos(angle)) - pins[foot + 1] * Math.sin(angle);
    const body = planted(pins, x, angle);
    if (back) {
      // Age the spray from the latest loaded heel. Only the three
      // actual weight transfers leave debris during a withdrawal.
      const landing = clock >= transfer[2] ? transfer[2] : clock >= transfer[1] ? transfer[1] : transfer[0];
      const age = (clock - landing) * (0.51 / 131);
      const heel = age >= 0 && age < 0.138 && pins[foot + 1] < 0.51 ? { foot, age } : null;
      return { frame: row, body, offset, heel };
    }
    const step = pace(at + d - join);
    return {
      frame: row,
      body: { ...body, phase: step.index + step.fraction, fade: smooth(Math.abs(d) / 17) },
      offset,
    };
  }
  function smooth(t) {
    const x = Math.max(0, Math.min(1, t));
    return x * x * (3 - 2 * x);
  }
  function pulse(t, begin, peak, end) {
    return smooth((t - begin) / (peak - begin)) * smooth((end - t) / (end - peak));
  }
  // The shoulder recoils before the hips. A shield catches the blow
  // sooner; tension in a bent knee returns the weight toward the front.
  // Nothing moves through the held contact sample (<= .0034 beat).
  function recoil(age, guard, finish = false) {
    if (finish && age > fallStart) {
      // There is no bracing step to catch a fatal blow. Conserve the
      // horizontal motion until the body meets the ground.
      const start = recoil(fallStart, false);
      return start + 0.64 * (1 - (1 - Math.min((age - fallStart) / 0.22, 1)) ** 3);
    }
    const drive = pulse(age, 0.008, guard ? 0.055 : 0.081, guard ? 0.161 : 0.193);
    return drive - (guard ? 0.12 : 0.17) * pulse(age, 0.133, 0.191, 0.24);
  }
  // Interpolate shoulder travel over unevenly spaced exposures. Rotation
  // compensates the difference from the selected row, never its scale.
  function carry(row, clock) {
    const { rows, key, i } = poses.get(row);
    const beats = timeline[key], j = i + (clock < beats[i] ? -1 : 1);
    if (!rows[j]) return 0;
    const u = Math.min(1, (clock - beats[i]) / (beats[j] - beats[i]));
    return ((rows[j][6] - row[6]) * u) / row[7];
  }
  function swing(id, row, d, pose, feedback) {
    const casting = id > 0 && id < 6 && id !== 3;
    const wind = pulse(pose, -0.38, id === 3 ? -0.181 : -0.153, -0.056);
    const ease = pulse(pose, 0.135, 0.249, 0.425);
    const follow = pulse(pose, 0.009, 0.101, 0.227);
    let lean;
    if (casting) {
      // Shoulder the gun before it kicks. The bow relaxes; the two
      // casters follow through in the direction of fire.
      const release = id === 4 ? -0.128 : id === 1 ? -0.058 : 0.069;
      lean = (id === 4 ? 0.055 : -0.052) * wind + release * (follow - 0.25 * ease);
    } else {
      const heft = id === 3 ? 1.17 : 1 / build[id];
      lean = heft * (-0.083 * wind + 0.077 * follow - 0.026 * ease);
    }
    // A low strike can meet the target on a later row. Protect the real
    // contact beat, independent of which exposure the cut selected.
    const offset = Math.abs(d) - 0.012;
    return (feedback ? 1 : 0.45) * lean * smooth(offset / 0.052) + carry(row, pose) * smooth(offset / 0.014);
  }
  function reaction(row, hurt, guard, force) {
    const shock = pulse(hurt, 0.004, guard ? 0.033 : 0.047, guard ? 0.124 : 0.156);
    const returnWeight = pulse(hurt, 0.108, 0.168, 0.232);
    return carry(row, hurt) * smooth((hurt - 0.004) / 0.015) +
      force * (0.034 * returnWeight - (guard ? 0.052 : 0.099) * shock);
  }
  function collapse(id, row, down, force) {
    const pose = poses.get(row), pins = pose.guide;
    const live = falling[id].indexOf(row);
    const rows = live < 0 ? pose.rows : falling[id], i = live < 0 ? pose.i : live;
    const beats = timeline.fall;
    const j = i + (down < beats[i] ? -1 : 1);
    if (!rows[j]) return planted(pins, 0, 0);
    const u = (down - beats[i]) / (beats[j] - beats[i]);
    // Carry the shoulder from the last recoil into the fall. Later the
    // vertical component takes over as the torso turns towards the road.
    // Anatomical landmarks are fixed in time. Adding a pose between
    // the two contacts must not move the knee or the shoulder landing.
    const handoff = smooth(down / 0.237);
    const inherited = live >= 0 && handoff < 1
      ? reaction(rows[0], fallStart, false, force) * (1 - handoff)
      : 0;
    const dx = (rows[j][6] - row[6]) * u;
    const dy = (rows[j][7] - row[7]) * u;
    const damping = 1 - smooth((down - 0.535) / (0.825 - 0.535));
    // Fit one rigid rotation to both arcs. A shoulder-only fit can
    // pull a long blade back up between two descending exposures.
    const tx = (rows[j][8] - row[8]) * u;
    const ty = (rows[j][9] - row[9]) * u;
    const weight = 0.18 * handoff;
    const pitch =
      (dx * row[7] - dy * row[6] + weight * (tx * row[9] - ty * row[8])) /
      (row[6] ** 2 + row[7] ** 2 + weight * (row[8] ** 2 + row[9] ** 2));
    const body = planted(pins, 0, inherited + Math.max(-0.26, Math.min(0.15, pitch)) * damping);
    // Only slide once the knees buckle; ease the shoulder to rest as
    // the last fall exposures roll from the hip to the shoulder blade.
    const slide = row[6] + dx + row[7] * inherited - point(body, row[6], row[7])[0];
    body.x = slide * smooth(down / 0.34) * damping;
    return body;
  }
  // All terms use the sampled encounter clock, including the recoil
  // during a collapse. No integrator or per-canvas animation history.
  function balance(id, row, { t = 0, d = 1, pose = d, hurt = -1, force = 1, feedback = 1, dead = 0 }) {
    const { key, guide: pins } = poses.get(row);
    const quiet = feedback ? 1 : 0.45;
    let angle = 0;
    if (key === "attack") {
      const wind = id < 6 ? null : gather(d, hurt);
      angle = swing(id, row, d, wind ?? pose, feedback);
      if (hurt >= 0) angle *= smooth((hurt - 0.004) / 0.055);
      if (wind !== null) {
        // Carry the projected shoulder into the first lift, then let
        // the counter take the load before the arm commits.
        const end = endLift(d, hurt), begin = beginLift(end);
        const settle = smooth((hurt - begin) / Math.min(0.06, end - begin));
        if (settle < 1) {
          const last = frame(id, "recoil", begin), lift = frame(id, "attack", raised);
          const push = reaction(last, begin, false, quiet * force);
          const x = last[6] * Math.cos(push) + last[7] * Math.sin(push);
          angle += ((x - lift[6]) / lift[7] - angle) * (1 - settle);
        }
      }
    } else if (key === "fall" || key === "kneel" || (dead > 0 && row === falling[id][0])) {
      return collapse(id, row, dead, quiet * force);
    } else if (key === "recoil" || key === "brace") {
      angle = reaction(row, hurt, key === "brace", quiet * force);
    } else if (key === "idle") {
      const breath = (t * 0.476 + id * 0.187) * Math.PI * 2;
      angle = quiet * (0.013 * Math.sin(breath) + 0.004 * Math.sin(2 * breath - 0.74));
    }
    return planted(pins, 0, angle);
  }
  function material(route, plan, hit, face) {
    if (hit.absorbed) return "plate";
    if (face) return face[0];
    if (plan.hunt) return ["hide", "bronze", "crystal", "scale"][route];
    return ["wood", "plate", "crystal", "scale"][route];
  }
  // The tip travels in the side-view plane, with Y up. The 3D foley
  // solver projects that velocity onto the actual face normal. Use
  // rig speed in stage widths per beat, independent of playback rate.
  function stroke(id, index, face) {
    if (!face || (id !== 0 && id !== 3)) return null;
    const clip = actors[id].clips.attack;
    const dx = clip[index][8] - clip[index - 1][8];
    const dy = clip[index][9] - clip[index - 1][9];
    const dt = timeline.attack[index] - timeline.attack[index - 1];
    return {
      point: {
        arm: id === 3 ? 2 : 0,
        material: face[0],
        edge: dx < 0 ? -Math.PI / 2 : Math.PI / 2,
        vertical: dy / Math.max(Math.abs(dx), 1e-6),
        speed: Math.hypot(dx, dy) / (1200 * dt),
      },
      facet: { nx: face[1] / 100, ny: face[2] / 100, nz: face[3] / 100 },
    };
  }
  function fit(id, box, width, height) {
    const [, , w, h, left, foot] = box;
    const scale = Math.min((height - 4) / h, (width - 4) / w) * 0.958;
    return {
      scale: actors[id].scale * scale,
      x: width * 0.5 + (left - w * 0.5) * scale,
      y: height * 0.5 + (foot - h * 0.5) * scale,
    };
  }
  function block(frame, guard) {
    return guard ? [frame[10], frame[11]] : [frame[6] + 8, frame[7] - 6.88];
  }
  // The long crystal sword can actually require a step back when the
  // defending front rank is in a wedge formation.
  function reach(id, gap, guard, front) {
    const steel = strike(id)[8] * build[id];
    const defense = lead(front, 0, 2, 0, guard);
    return gap - steel - block(defense, guard)[0];
  }
  return {
    actors,
    timeline,
    frame,
    travel,
    cast,
    castAge,
    guide,
    sheet,
    clasp,
    march,
    stagger,
    opening,
    point,
    stride,
    balance,
    recoil,
    fallAge,
    fallEnd: fallStart + fallSpan,
    lead,
    foe,
    build,
    enemy,
    strike,
    portrait,
    profile,
    material,
    stroke,
    fit,
    reach,
    block,
  };
})();
if (typeof module !== "undefined") module.exports = FrostTroupe;
