"use strict";
// The particle path is fixed when the metal parts meet. Evaluate any
// frame directly, including after hit stop or a frozen camera move.
const FrostSparks = (() => {
  const physics = typeof module !== "undefined" ? require("./physics") : FrostPhysics;
  const feet = typeof module !== "undefined" ? require("./footwork") : FrostFootwork;
  const { min, max, hypot, exp, expm1, log1p } = Math;
  const floor = 0.022,
    gravity = 23.4;
  const cap = (x) => min(1, max(0, x));
  // Normal restitution, retained sliding speed, heat after collision.
  const surfaces = {
    bronze: [0.54, 0.783, 0.808],
    ice: [0.411, 0.94, 0.511],
    stone: [0.398, 0.664, 0.728],
    deck: [0.199, 0.432, 0.512],
    wood: [0.158, 0.391, 0.484],
    earth: [0.089, 0.296, 0.326],
    ash: [0.05, 0.279, 0.179],
    water: [0, 0, 0],
    snow: [0, 0, 0],
  };
  // Reflect the inward part of a spray. The measured normal follows
  // the struck facet, even for a shield or a turned pauldron.
  function scatter(velocity, facet, material) {
    const { dx, dy, dz } = velocity;
    if (!Number.isFinite(facet?.nx + facet?.ny + facet?.nz)) return velocity;
    const { nx, ny, nz } = facet;
    const length = nx * nx + ny * ny + nz * nz;
    const toward = dx * nx + dy * ny + dz * nz;
    if (toward >= 0 || length < 1e-6) return velocity;
    const [restitution, , friction] = physics.surfaces[material] || physics.surfaces.stone;
    const slide = 1 - 0.312 * friction,
      normal = ((slide + restitution * 1.49) * toward) / length;
    return { dx: dx * slide - normal * nx, dy: dy * slide - normal * ny, dz: dz * slide - normal * nz };
  }
  // Linear drag has the same horizontal integral along both axes.
  // A ray query gives travel in metres. Invert the integral for time.
  const travel = (t, k) => -expm1(-t * k) / k;
  const altitude = (s, t) => s.y + (s.dy + gravity / s.drag) * travel(t, s.drag) - (t * gravity) / s.drag;
  function descent(s, t, level) {
    if (altitude(s, t) > level) return Infinity;
    let a = log1p((max(0, s.dy) * s.drag) / gravity) / s.drag,
      b = t;
    if (a > t || altitude(s, a) < level - 1e-6) return Infinity;
    if (!a && s.y <= level) return 0;
    for (let i = 0; i < 17; i++) {
      const m = (a + b) * 0.5;
      if (altitude(s, m) > level) a = m;
      else b = m;
    }
    return (a + b) * 0.5;
  }
  function wall(g, s, t) {
    if (!g.delve && !physics.training(g)) return null;
    const speed = hypot(s.dx, s.dz);
    const distance = travel(t, s.drag);
    const vertical = speed < 1e-5;
    const end = vertical
      ? { x: s.x + 0.001, z: s.z }
      : { x: s.x + s.dx * distance, z: s.z + s.dz * distance };
    const hit = physics.obstacle(g, s, end, 0.004);
    if (!hit || (vertical && hit.at > 0.0001)) return null;
    const ratio = vertical ? 0 : (hit.at * s.drag) / speed;
    if (ratio >= 1) return null;
    const time = -log1p(-ratio) / s.drag;
    if (time > t) return null;
    const high = hit.height + floor;
    if (altitude(s, time) > high || time < 0.0002) {
      // The spark can fall onto a crate or a low parapet from above.
      const landing = descent(s, t, high);
      if (!Number.isFinite(landing) || landing < time || landing < 0.0002) return null;
      const walk = travel(landing, s.drag);
      const top = { x: s.x + s.dx * walk, z: s.z + s.dz * walk };
      const below = physics.obstacle(g, top, { x: top.x + 0.001, z: top.z + 0.001 }, 0.004);
      if (!below || below.height !== hit.height || below.at > 0.0001) return null;
      return { time: landing, nx: 0, nz: 0, material: hit.material, y: high };
    }
    return { time, nx: hit.nx, nz: hit.nz, material: hit.material, y: null };
  }
  // At most three rebounds. A settled fragment cools in place on
  // solid ground. Water and snow quench it at the point of entry.
  function trace(g, origin, velocity, life, chip = false) {
    let x = origin.x,
      y = max(floor, origin.y),
      z = origin.z;
    let { dx, dy, dz } = velocity;
    let at = 0,
      heat = 1;
    const drag = chip ? 1.47 : 3.63;
    const path = [];
    const span = max(0.0001, min(life, 0.84));
    for (let i = 0; i <= 3; i++) {
      const s = { x, y, z, dx, dy, dz, drag, at, heat, end: span, material: "", wall: false };
      path.push(s);
      const left = span - at;
      const floorAt = descent(s, left, floor);
      const face = wall(g, s, min(left, floorAt));
      const t = face?.time ?? floorAt;
      if (!Number.isFinite(t) || t > left) break;
      at += t;
      s.end = at;
      const d = travel(t, drag),
        slow = exp(-drag * t);
      x += dx * d;
      z += dz * d;
      y = face ? (face.y ?? max(floor, altitude(s, t))) : floor;
      const material = face?.material ?? feet.paving(g, x, z) ?? "water";
      const [e, slide, retained] = surfaces[material] || surfaces.stone;
      s.material = material;
      dx *= slow;
      dz *= slow;
      dy = dy * slow - gravity * d;
      let rebound;
      s.strike = max(0, -dy);
      if (face && face.y === null) {
        s.wall = true;
        const dot = max(0, dx * face.nx + dz * face.nz);
        s.strike = dot;
        dx = dx * slide - (e + slide) * dot * face.nx;
        dz = dz * slide - (e + slide) * dot * face.nz;
        dy *= slide;
        x -= 0.008 * face.nx;
        z -= 0.008 * face.nz;
        rebound = dot * e;
      } else {
        dx *= slide;
        dz *= slide;
        dy = -dy * e;
        rebound = dy;
      }
      heat *= retained;
      if (i === 3 || !heat || (!s.wall && rebound < 0.413) || heat < 0.15 || span - at < 0.0001) {
        return { path, span, rest: { at, x, y, z, heat: s.wall ? 0 : heat } };
      }
    }
    return { path, span, rest: null };
  }
  function sample(track, seconds, out) {
    const { span, rest, path } = track;
    const age = max(0, min(seconds, span));
    let i = 0;
    while (i + 1 < path.length && age >= path[i + 1].at) i++;
    const s = path[i];
    const t = age - s.at;
    const d = travel(t, s.drag),
      slow = exp(-s.drag * t);
    const done = rest && age >= rest.at;
    out.x = done ? rest.x : s.x + s.dx * d;
    out.z = done ? rest.z : s.z + s.dz * d;
    out.y = done ? rest.y : max(floor, altitude(s, t));
    out.vx = done ? 0 : s.dx * slow;
    out.vz = done ? 0 : s.dz * slow;
    out.vy = done ? 0 : s.dy * slow - gravity * d;
    out.heat = (done ? rest.heat * exp(-24 * (age - rest.at)) : s.heat) * (1 - cap(age / span) ** 2);
    out.since = done ? 0 : t;
    out.flash = !done && i > 0 ? cap(1 - t / 0.043) : 0;
    return out;
  }
  // A ringing fragment has to reach a solid, a wall or a quenching
  // surface while it is still visible. Prefer distinct, energetic hits.
  function landings(stream) {
    const notes = [];
    for (const { track, chip } of stream) {
      const { path, rest, span } = track;
      for (let i = 0; i < path.length; i++) {
        const flight = path[i],
          next = path[i + 1] ?? rest;
        if (!next || flight.end < 0.027 || flight.end > span * 0.941 || !flight.material) continue;
        const energy =
          flight.heat *
          (chip ? 1 : 0.649) *
          (1 - (flight.end / span) ** 2) *
          min(1.28, flight.strike / 6.417);
        if (energy < 0.091) continue;
        const { x, y, z, at } = next;
        notes.push({ at, x, y, z, material: flight.material, energy, chip });
      }
    }
    notes.sort((a, b) => b.energy - a.energy || a.at - b.at);
    const heard = [];
    for (const note of notes) {
      if (heard.every((other) => Math.abs(other.at - note.at) > 0.049)) heard.push(note);
      if (heard.length === 3) break;
    }
    return heard.sort((a, b) => a.at - b.at);
  }
  return { scatter, trace, sample, floor, landings };
})();
if (typeof module !== "undefined") module.exports = FrostSparks;
