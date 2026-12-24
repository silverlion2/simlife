"use strict";
// A single throw against a repeatable formation. Rewind samples the run,
// never its successor. The range has no reference to the player's world.
const FrostProof = (() => {
  const B = typeof module !== "undefined" ? require("./bastion") : FrostBastion;
  const P = typeof module !== "undefined" ? require("./physics") : FrostPhysics;
  const Q = B.quarrel,
    Y = B.winch;
  const { sin, cos, min, max, abs, hypot, PI } = Math;
  const mix = (a, b, t) => a + (b - a) * t;
  const clamp = (x) => min(1, max(0, x));
  const hz = 360;
  const tests = [
    {
      name: "纵列",
      note: "三只潮蟹沿直线进闸，比较贯穿与牵制。",
      speed: 1.17,
      rows: [9.273, 11.08, 12.92],
      kind: 0,
    },
    { name: "折返", note: "潮蟹在发射后折向，检验追踪能力。", speed: 3.81, rows: [10.781], kind: 0 },
    { name: "首领", note: "巨螯顶着弩箭推进，比较伤害和牵制时间。", speed: 1.05, rows: [8.669], kind: 2 },
  ];
  const lenses = ["随箭", "弩床", "靶位", "全景"];
  const make = (z, id, kind) => ({
    kind,
    hp: 1e6,
    max: 1e6,
    x: 0,
    z,
    id,
    carapace: true,
    walk: 0,
    angle: PI,
  });
  function throwBolt(load, tier, n, mode) {
    const spec = tests[mode];
    const owner = { x: 0, z: -B.setback, tier, ammo: load };
    const targets = spec.rows.map((z, i) => make(z, i, spec.kind));
    if (mode === 1) Object.assign(targets[0], { angle: PI / 2, x: -0.293 });
    const primary = targets[0];
    const shots = [],
      tape = [],
      trail = [],
      s = { salvo: Y.data(), damage: 0 };
    let anchored,
      cut = null;
    const g = {
      siege: s,
      enemies: targets,
      hit(e, n) {
        e.hp -= n;
      },
      emit(type, m) {
        if (type === "quarrelStrike") shots.push(m);
        if (type === "moorCarapace") anchored = m.line;
        if (type === "cutMooring") cut = m;
      },
    };
    const dt = 1 / hz;
    Q.frame(s, targets, dt);
    for (const e of targets)
      Object.assign(s.motion.get(e), { vx: sin(e.angle) * spec.speed, vz: cos(e.angle) * spec.speed });
    const q = Q.solution(g, owner, primary, B.setback);
    const p = Q.loose(s, owner, primary, n, q, B.engines[0].reach);
    let active = true;
    const duration = max(
      B.engines[0].period,
      q.duration + 0.261 + (load === 2 ? (spec.kind === 2 ? 0.84 : 1.756) + 0.128 * (tier - 1) : 0.21),
    );
    const frames = Math.ceil(duration * hz);
    for (let j = 0; j <= frames; j++) {
      const t = j * dt;
      if (j) {
        for (const e of targets) {
          if (mode === 1) e.angle = PI * (0.5 + clamp((t - 0.022) / 0.072));
          const pull = e.hobbled ? Q.restraint(g, e, dt) : 1;
          const ds = spec.speed * dt * pull;
          // Hold the rear rows back if one of the lane is tied up.
          const stop = mode === 0 && e.id && targets[e.id - 1].z + 1.688 >= e.z;
          if (stop) continue;
          e.x += sin(e.angle) * ds;
          e.z += cos(e.angle) * ds;
          e.walk += 5.81 * ds;
          s.salvo.denied += spec.speed * dt * (1 - pull);
        }
        Q.frame(s, targets, dt);
        if (active) active = Q.advance(g, p, dt);
      }
      if (active) trail.push({ t, x: p.x, y: p.y, z: p.z });
      else if (trail.at(-1).t < p.bolt.age) trail.push({ t: p.bolt.age, x: p.x, y: p.y, z: p.z });
      tape.push({
        t,
        x: p.x,
        y: p.y,
        z: p.z,
        vx: p.vx,
        vy: p.vy,
        vz: p.vz,
        targets: targets.map((e) => ({ x: e.x, z: e.z, angle: e.angle, walk: e.walk })),
        age: anchored?.age ?? 0,
        tension: anchored?.tension ?? 0,
        denied: s.salvo.denied,
        held: s.salvo.held,
      });
    }
    const last = p.bolt.age;
    const stop = shots.at(-1)?.time ?? Math.min(last, q.duration + 0.014);
    const knot = Math.min(duration - 0.01, Math.max(q.release + 0.069, stop + 0.057));
    const time = (u) =>
      u >= 1
        ? duration
        : u <= 0.045
          ? 0
          : u <= 0.271
            ? (q.release * (u - 0.045)) / 0.226
            : u <= 0.684
              ? mix(q.release, knot, (u - 0.271) / 0.413)
              : mix(knot, duration, (u - 0.684) / 0.316);
    const phase = (t) =>
      t <= q.release
        ? 0.045 + (0.226 * t) / q.release
        : t <= knot
          ? 0.271 + (0.413 * (t - q.release)) / (knot - q.release)
          : 0.684 + (0.316 * (t - knot)) / (duration - knot);
    const clip = { ...p, bolt: { ...p.bolt, trail } };
    function read(u) {
      const t = clamp(u),
        now = time(t);
      const idx = Math.min(frames - 1, Math.floor(now * hz));
      const a = tape[idx],
        b = tape[idx + 1],
        fraction = clamp(now * hz - idx);
      const get = (k) => mix(a[k], b[k], fraction);
      const live = now < last && t > 0.045;
      const launch = now <= q.release;
      const pt = live
        ? launch || load
          ? Y.at(q, now)
          : Q.trail(clip, now)
        : { x: get("x"), y: get("y"), z: get("z") };
      const round = {
        ...pt,
        vx: launch ? q.ax : get("vx"),
        vy: launch ? q.ay : get("vy"),
        vz: launch ? q.az : get("vz"),
        age: now,
        left: Math.max(0, p.life - now),
        live,
      };
      const units = a.targets.map((o, i) => {
        const e = make(o.z, i, spec.kind);
        for (const k of ["x", "z", "walk", "angle"]) e[k] = mix(o[k], b.targets[i][k], fraction);
        e.gait = clamp(((b.targets[i].walk - a.targets[i].walk) * hz) / (5.81 * spec.speed));
        const hit = shots.find((h) => h.e.id === i);
        const age = now - (hit?.time ?? Infinity);
        if (age >= 0 && age < 0.857) {
          const force = hit.load === 1 ? 1.079 : 0.873;
          P.kick(e, hit.angle, force, 0.213, -0.161, P.profile(g, e)[1]);
          P.decay(e, age);
          if (age < 0.49)
            e.reaction = {
              hit: { angle: hit.angle, force, school: 0, side: 0.147, yaw: 0.671, combo: -1 },
              span: 0.49,
              life: 0.49 - age,
            };
          e.flash = Math.max(0, 0.14 - age);
        }
        return e;
      });
      const recent = shots.filter((h) => h.time <= now);
      const fired = t > 0.045;
      const gate = {
        ...owner,
        pitch: q.pitch,
        angle: q.angle,
        kick: fired ? max(0, 0.28 - now) : 0,
        clock: fired ? max(0, B.engines[0].period - now) : 0,
      };
      const bound = anchored && recent.length > 0 && (!cut || now < anchored.impact.time + anchored.age);
      const note = !fired
        ? "上弦"
        : launch
          ? "推弦"
          : bound
            ? get("tension") > 0.92
              ? "绷紧"
              : "牵制"
            : recent.length && now - recent.at(-1).time < 0.091
              ? recent.at(-1).pass
                ? "贯穿"
                : "命中"
              : live
                ? "飞行"
                : !recent.length && now <= last + 0.134
                  ? "脱靶"
                  : gate.clock > 0.537
                    ? "回卷"
                    : gate.clock > 0.189
                      ? "送箭"
                      : "就绪";
      return {
        t: now,
        u: t,
        units,
        gate,
        round,
        note,
        recent,
        damage: recent.reduce((sum, h) => sum + h.n, 0),
        denied: get("denied"),
        held: get("held"),
        tied: !!bound,
        age: get("age"),
        tension: get("tension"),
      };
    }
    return { load, tier, n, mode, q, duration, last, stop, shots, clip, anchored, cut, read, time, phase };
  }
  return { tests, lenses, throwBolt };
})();
if (typeof module !== "undefined") module.exports = FrostProof;
