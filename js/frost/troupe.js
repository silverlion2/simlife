"use strict";
// One source of time for the small live theatre, the formation portraits,
// replays and the main battle. A seek never relies on a prior animation tick.
const FrostTroupe = (() => {
  const data = typeof module !== "undefined" ? require("./pilgrims") : FrostPilgrims;
  const { actors, timeline } = data;
  const contact = timeline.attack.indexOf(0);
  const wrap = (x) => x - Math.floor(x);
  const mode = (id, key) => actors[id].clips[key];
  function frame(id, key, age) {
    const beats = timeline[key],
      clip = mode(id, key);
    // In particular, do not remove the arrow or let the head of the
    // hammer enter the target one exposure before the attack event.
    if (key === "attack" && age < 0 && age >= beats[contact - 1]) return clip[contact - 1];
    for (let i = 1; i < beats.length; i++) if (age < (beats[i - 1] + beats[i]) * 0.5) return clip[i - 1];
    return clip[clip.length - 1];
  }
  function travel(id, t, run) {
    const phase = wrap(t * (run ? (id === 3 || (id >= 7 && id !== 9) ? 1.46 : 1.883) : 0.476) + id * 0.187);
    return run
      ? mode(id, "run")[Math.floor(phase * timeline.run)]
      : mode(id, "idle")[Math.round((1 - Math.abs(phase * 2 - 1)) * (timeline.idle - 1))];
  }
  const cast = (id, dt) => frame(id, "attack", dt * (dt < 0 ? 0.38 / 0.26 : 0.425 / 0.346));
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
  function enemy(id, t, running, dt, hurt, death) {
    if (death > 0) return frame(id, "fall", death);
    if (running) return travel(id, t, true);
    if (hurt >= 0 && hurt < 0.249 && Math.abs(dt) > 0.128) return frame(id, "recoil", hurt);
    if (dt >= -0.38 && dt < 0.425) return frame(id, "attack", dt);
    return travel(id, t, false);
  }
  const strike = (id) => mode(id, "attack")[contact];
  const portrait = (id, pose) =>
    pose === 3
      ? mode(id, "attack")[[2, 8, 5, 4, 6, 5][id]]
      : pose === 4
        ? strike(id)
        : pose === 0 || pose === 1
          ? mode(id, "run")[pose * 5 + 2]
          : mode(id, "idle")[2];
  // Match the sampled armor, weapon or coat to the same exposed frame
  // used by the silhouette solver. Hosts face left on the stage.
  const facets = new WeakMap();
  for (const actor of actors) {
    if (!actor.surfaces) continue;
    for (const [mode, rows] of Object.entries(actor.surfaces))
      rows.forEach((marks, i) => {
        facets.set(actor.clips[mode][i], { marks, guide: actor.guides[mode][i] });
      });
  }
  function profile(frame, height) {
    const band = Math.max(0, Math.min(12, Math.round((height - 68) / 2)));
    const { marks, guide } = facets.get(frame);
    return { inset: Math.max(0, guide[4 + band] - 1), face: marks[band] };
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
