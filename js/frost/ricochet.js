"use strict";
// Point of incidence for the nose of a free shaft. Only a shallow strike
// on a rigid face can continue. A deflected arrow trades speed, damage
// and useful range for one change in direction.
const FrostRicochet = (() => {
  const heads = typeof module !== "undefined" ? require("./fletching") : FrostFletching;
  const P = typeof module !== "undefined" ? require("./physics") : FrostPhysics;
  const { sin, cos, hypot, min, max, atan2 } = Math;
  const margin = 0.067;
  const maxSine = { bronze: 0.566, stone: 0.438, crystal: 0.511 };
  const board = { x: 0, z: -1.587, w: 1.751, d: 0.369, y: 1.775, material: "bronze", bank: true };
  // A training bay in the existing collision yard. The standing load
  // hides the target along the direct route. Nothing is granted or saved.
  function drill(g) {
    g.practice.range = true;
    g.practice.posts = [board];
    Object.assign(g.practice.freight[0], { x: -0.171, z: 1.016 });
    Object.assign(g.h, { x: -4.881, z: 1.49 });
    g.h.angle = atan2(-g.h.x, board.z + board.d + margin - g.h.z);
    const e = g.enemies[0];
    Object.assign(e, { x: 4.359, z: -0.288, strain: 0, strainDelay: 0 });
    e.angle = atan2(g.h.x - e.x, g.h.z - e.z);
    g.enemies = [e];
  }
  function reflect(block, yaw) {
    const limit = maxSine[block?.material];
    if (!limit || !(block.at > 1e-6)) return null;
    const { nx, nz } = block;
    const vx = sin(yaw),
      vz = cos(yaw);
    const dot = vx * nx + vz * nz;
    if (!(dot > 0.008 && dot <= limit)) return null;
    const [bounce, , friction] = P.surfaces[block.material];
    const slide = max(0.51, 0.949 - friction * 0.416);
    const x = slide * (vx - dot * nx) - bounce * dot * nx;
    const z = slide * (vz - dot * nz) - bounce * dot * nz;
    const ratio = hypot(x, z);
    const angle = atan2(x, z);
    return { ratio, angle, dot, energy: ratio * ratio, slide };
  }
  function skip(g, o, block, at, rest, time) {
    if (o.id !== 3 || o.head === 3 || o.after || rest < 0.197) return false;
    const next = reflect(block, o.yaw);
    if (!next) return false;
    const { ratio, angle, dot, energy } = next;
    const prior = o.yaw;
    // The centre at the crossing still has the radius as clearance.
    // A sub-millimetre separation avoids selecting the departing face.
    const x = at.x - 0.0002 * block.nx,
      z = at.z - 0.0002 * block.nz;
    o.after = {
      x,
      z,
      age: time,
      speed: o.speed,
      ratio,
      energy,
      angle,
      prior,
      dot,
      material: block.material,
      ...heads.impact(time, o, next.slide),
    };
    o.ox = o.x = x;
    o.oz = o.z = z;
    o.t = time;
    o.left = rest * ratio;
    o.speed *= ratio;
    o.power *= energy;
    o.force *= ratio;
    o.yaw = angle;
    o.target = null;
    // The shaft may still enter one target, but it cannot pierce.
    o.penetrate = 1;
    g.tally.bankShots++;
    g.emit("redirectArrow", o.after);
    return true;
  }
  // Aiming guide in the practice bay only. The release and stationary
  // sight use the same first face, normal, reference speed and losses.
  function guide(g, yaw, range = 13.21) {
    const h = g.h;
    const dx = sin(yaw),
      dz = cos(yaw);
    const end = { x: h.x + range * dx, z: h.z + range * dz };
    const p = P.obstacle(g, h, end, margin);
    if (!p) return { end };
    const at = { x: h.x + dx * p.at, z: h.z + dz * p.at };
    const next = g.attributes?.head === 3 ? null : reflect(p, yaw);
    if (!next) return { end: at };
    const { angle, energy, ratio } = next;
    const left = (range - p.at) * ratio;
    const tail = { x: at.x + sin(angle) * left, z: at.z + cos(angle) * left };
    const start = { x: at.x - 0.0002 * p.nx, z: at.z - 0.0002 * p.nz };
    const wall = P.obstacle(g, start, tail, margin);
    if (wall) {
      tail.x = start.x + sin(angle) * wall.at;
      tail.z = start.z + cos(angle) * wall.at;
    }
    return { at, end: tail, energy, ratio, slide: next.slide };
  }
  // Integrate the dashed sight on the same clock as the firing code.
  // Sampling the distance in world space also keeps the bend correct
  // after the player orbits the camera and changes magnification.
  function trajectory(g, path) {
    const head = g.attributes?.head ?? 0;
    const speed = heads.launch(head, 1, false).speed;
    const rise = heads.elevation(speed);
    const points = /** @type {{x:number,y:number,z:number,age:number}[]} */ ([]);
    function trace(a, b, start, velocity, arc, from) {
      const x = b.x - a.x,
        z = b.z - a.z,
        len = hypot(x, z),
        steps = max(1, Math.ceil((len - from) / 0.52));
      const offset = min(len, from);
      for (let i = 0; i <= steps; i++) {
        const travel = offset + ((len - offset) * i) / steps;
        const u = len > 1e-6 ? travel / len : 1;
        const age = start + travel / velocity;
        points.push({ x: a.x + x * u, y: heads.altitude(age, arc), z: a.z + z * u, age });
      }
    }
    trace(g.h, path.at ?? path.end, 0, speed, { rise }, heads.lead);
    const turn = points.length - 1;
    if (path.at) {
      const age = points[turn].age;
      const after = { age, ...heads.impact(age, { rise }, path.slide) };
      trace(path.at, path.end, age, speed * path.ratio, { rise, after }, 0);
    }
    return { points, turn };
  }
  return { margin, board, drill, reflect, skip, guide, trajectory };
})();
if (typeof module !== "undefined") module.exports = FrostRicochet;
