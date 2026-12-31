"use strict";
// The atlas uses the stamped site id, never the name or the player's
// current biome. For a search circle the landmark itself is still hidden.
const FrostLandmarks = (() => {
  const scenes = ["wood", "forge", "snow", "cape", "port", "grain"];
  const counts = { site: 35, legend: 3, npc: 3, camp: 12 };
  function cover(mark, area) {
    const sky = "rw-" + (scenes[area] || scenes[0]);
    if (!mark || mark.trace != null) return sky;
    const { type, id } = mark;
    if (!Object.hasOwn(counts, type) || !Number.isInteger(id) || id < 0 || id >= counts[type]) return sky;
    return sky + " rw-" + type + "-" + id;
  }
  // Compose a real view of the current scene. The atlas plates use the
  // same lens and angles. Sun, weather, footprints and opened chests stay
  // exactly as the player found them, including an empty harvest.
  // Relative heading, distance, camera height, aim height, vertical FOV.
  const views = [
    [-0.2, 17, 3.25, 3.35, 39],
    [0.38, 13.35, 3.13, 2.82, 38],
    [-0.465, 13.08, 3.31, 2.81, 38],
    [0.548, 14.635, 4.13, 3.12, 37],
    [-0.23, 14.1, 3.6, 3.005, 37],
    [0.348, 15.95, 4.13, 3.523, 36],
    [0.146, 18.3, 2.521, 3.549, 35],
    [-0.38, 22.6, 10.35, 7.89, 37],
    [0.562, 10.31, 1.87, 2.318, 36],
    [-0.52, 9.635, 2.78, 2.494, 38],
    [0.34, 9.64, 3.703, 2.548, 38],
    [-0.18, 11.687, 3.02, 2.324, 33],
    [-0.42, 9.64, 2.35, 2.545, 37],
    [0.69, 11.537, 2.83, 2.359, 36],
    [0.46, 2.58, 0.97, 0.512, 35],
    [-0.38, 2.58, 1.32, 0.512, 35],
    [0.468, 2.748, 1.137, 0.58, 34],
    [-0.39, 2.78, 0.812, 0.615, 34],
    [0.37, 2.58, 1.39, 0.512, 35],
    [-0.16, 2.58, 0.91, 0.512, 35],
    [0.16, 6.303, 1.65, 1.576, 35],
    [-0.34, 6.303, 2.15, 1.576, 35],
    [0.311, 6.303, 1.97, 1.576, 35],
    [-0.16, 6.303, 1.38, 1.576, 35],
    [0.23, 6.303, 2.327, 1.576, 35],
    [-0.35, 6.303, 2.673, 1.576, 35],
    [0.21, 2.196, 0.853, 0.732, 36],
    [-0.464, 2.252, 0.837, 0.793, 36],
    [-1.067, 2.226, 0.851, 0.753, 36],
    [1.79, 2.314, 0.776, 0.758, 36],
    [-0.47, 2.348, 1.27, 0.773, 35],
    [0.224, 2.283, 0.821, 0.804, 36],
    [-0.56, 1.909, 0.919, 0.512, 36],
    [0.3, 1.894, 0.848, 0.516, 36],
    [-0.75, 1.829, 0.793, 0.52, 36],
  ];
  function nearby(g, R) {
    if (!g.range) return null;
    const at = g.range.scout || g.h;
    let closest = null,
      gap = Infinity;
    for (const point of R.sites) {
      if (!R.seen(g.s, point.id)) continue;
      const d = R.gap(at, point) - point.r;
      if (d > 12 || d >= gap) continue;
      closest = point;
      gap = d;
    }
    return closest;
  }
  function lens(mark, aspect) {
    const [turn, d, eye, y, degrees] = views[mark.id];
    // Widen a little on 5:4/4:3 screens to protect the subject's sides.
    const widen = Math.max(1, 1.58 / aspect);
    const fov = (360 / Math.PI) * Math.atan(Math.tan((Math.PI / 360) * degrees) * widen);
    const radius = Math.hypot(d, eye - y);
    return {
      x: mark.x,
      z: mark.z,
      y,
      radius,
      fov,
      yaw: mark.angle + turn,
      pitch: Math.atan2(eye - y, d),
      r: Math.max(0.36, radius / 5.27),
      panX: 0,
      panY: 0,
      roll: 0,
    };
  }
  // Put both the traveller and the landmark in the picture without
  // moving either one. Compute the smallest distance for which all the
  // endpoints of the rider's envelope are inside the usable frame.
  function portrait(mark, aspect, h, base, reach) {
    const a = lens(mark, aspect);
    const { sin, cos, atan2, hypot, max, min, abs, tan, PI } = Math;
    const dx = h.x - mark.x,
      dz = h.z - mark.z;
    const bearing = atan2(dx, dz),
      side = atan2(sin(bearing - a.yaw), cos(bearing - a.yaw));
    const width = reach.half,
      tall = reach.height;
    const coarse = mark.r > 3,
      small = mark.r < 1;
    const turn = max(coarse ? 0.53 : small ? 1.148 : 0.848, min(abs(side), 1.325));
    // Leave the tall birch to the left of the gateway outside the line
    // of sight when both doors and the traveller are in the frame.
    const fromWest = mark.id === 0 && abs(side) < .392;
    const yaw = bearing - (fromWest || side < 0 ? -turn : turn);
    const pitch = Math.max(a.pitch, coarse ? 0.115 : 0.176);
    const share = coarse ? 0.239 : small ? 0.52 : 0.374;
    const x = mark.x + dx * share,
      z = mark.z + dz * share;
    const y = max(0.39, a.y + (base + tall * 0.465 - a.y) * share);
    const c = cos(yaw),
      s = sin(yaw),
      ca = cos(pitch),
      sa = sin(pitch);
    const tanHalf = tan((PI * a.fov) / 360);
    let radius = a.radius;
    function fit(mx, mz, floor, top, r) {
      const u = (mx - x) * c - (mz - z) * s;
      const f = (mx - x) * s + (mz - z) * c;
      for (const d of [f - r, f + r])
        for (const b of [floor - y, top - y]) {
          const v = b * ca - d * sa;
          const near = b * sa + d * ca;
          const size = max((abs(u) + r) / (0.883 * aspect), v > 0 ? v / 0.89 : -v / 0.78);
          radius = max(radius, near + size / tanHalf);
        }
    }
    fit(h.x, h.z, base, base + tall, width);
    // Allow for the eaves. Include a little more of the ground under
    // low subjects, even on a steep hillside or from the river.
    fit(mark.x, mark.z, 0, max(1, 2 * a.y), max(0.38, mark.r * 0.83));
    return { ...a, x, y, z, yaw, pitch, radius, r: max(0.5, radius / 5.27) };
  }
  return { scenes, counts, cover, nearby, lens, portrait };
})();
if (typeof module !== "undefined") module.exports = FrostLandmarks;
