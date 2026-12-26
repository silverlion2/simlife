"use strict";
// An old sounding dial set into the stone. The horizontal inlays are faces,
// not painted cylinders. Each slice keeps one UV field across the paving.
Art.dais = (() => {
  const { Form, alloy, tile, tau } = Art;
  const { sin, cos } = Math;
  const ash = tile(4, 0x474547),
    mortar = tile(4, 0x292629),
    bronze = alloy(0x775236),
    worn = alloy(0xb68852),
    edge = alloy(0xc69c63),
    scorched = alloy(0x372927),
    pitch = alloy(0x211f21),
    enamel = alloy(0x452125);
  const at = (r, a, y) => [r * sin(a), y, r * cos(a)];
  const grain = (v) => [0.5 + v[0] * 0.5, 0.5 + v[2] * 0.5];
  function pedestal(radius) {
    const f = new Form();
    const sweep = (paint, profile) => f.turn(paint, 0, 0, 0, profile, 1, 48);
    const slab = (paint, r, s, a, b, y, light) => {
      const points = [at(r, a, y), at(s, a, y), at(s, b, y), at(r, b, y)];
      f.face(paint, points, points.map(grain), light);
    };
    const circle = (paint, r, s, y, n = 48, gap = 0) => {
      for (let j = 0; j < n; j++) {
        slab(paint, r, s, ((j + gap) * tau) / n, ((j + 1 - gap) * tau) / n, y);
      }
    };
    // A concave bronze moulding separates the iron foot and the rounded
    // stone course above it. The foot stays below the sole contact plane.
    sweep(mortar, [
      [-0.163, 0.946],
      [-0.157, 0.99],
      [-0.141, 1],
      [-0.128, 0.996],
      [-0.117, 0.966],
    ]);
    sweep(bronze, [
      [-0.118, 0.966],
      [-0.111, 0.972],
      [-0.104, 0.972],
      [-0.098, 0.953],
    ]);
    sweep(scorched, [
      [-0.098, 0.953],
      [-0.085, 0.946],
      [-0.069, 0.949],
    ]);
    sweep(worn, [
      [-0.07, 0.949],
      [-0.063, 0.963],
      [-0.055, 0.963],
    ]);
    sweep(ash, [
      [-0.055, 0.963],
      [-0.049, 0.969],
      [-0.032, 0.969],
      [-0.014, 0.951],
      [-0.011, 0.93],
    ]);
    sweep(bronze, [
      [-0.012, 0.93],
      [-0.006, 0.92],
      [-0.006, 0.902],
    ]);
    // Cut individual voussoirs and leave the dark mortar visible at the seams.
    circle(mortar, 0.738, 0.907, -0.012);
    const stone = [0x63605f, 0x53545b, 0x5b585c, 0x676061, 0x5b5653].map((t) => tile(4, t));
    const arc = tau / 48;
    for (let j = 0; j < 48; j++) {
      const a = j * arc,
        b = a + arc;
      const tile = stone[(j * 3 + (j >> 3)) % stone.length];
      slab(tile, 0.738, 0.905, a + 0.003, b - 0.003, -0.009, [0.653, 0.914, 1, 0.823]);
      // A light and a dark facet form each inlaid dog-tooth.
      const cut = j % 3 ? 0.866 : 0.899;
      const wedge = [
        at(0.763, a + 0.007, -0.006),
        at(cut, a + arc * 0.5, -0.005),
        at(0.763, b - 0.007, -0.006),
      ];
      const heel = at(0.79, a + arc * 0.5, -0.005);
      f.face(j % 3 ? bronze : edge, [wedge[0], wedge[1], heel]);
      f.face(j % 3 ? scorched : bronze, [heel, wedge[1], wedge[2]]);
      if (j % 3) continue;
      const peg = a + arc * 0.5;
      // Diamond bosses on the vertical frieze are solid, without rods
      // piercing the stone. Opposite faces catch the warm and cold lights.
      const core = at(0.979, peg, -0.084);
      const rim = [
        at(0.95, peg - 0.042, -0.084),
        at(0.963, peg, -0.117),
        at(0.95, peg + 0.042, -0.084),
        at(0.963, peg, -0.053),
      ];
      for (let k = 0; k < 4; k++) f.face(k < 2 ? bronze : worn, [rim[k], rim[(k + 1) % 4], core]);
    }
    circle(worn, 0.732, 0.749, -0.005);
    circle(pitch, 0.678, 0.735, -0.009);
    circle(enamel, 0.682, 0.728, -0.006, 48, 0.061);
    circle(bronze, 0.664, 0.679, -0.006);
    // A grey centre preserves the colour judgement of dyes and weapons.
    const field = tile(4, 0x777372);
    for (let j = 0; j < 48; j++) {
      const pts = [[0, -0.009, 0], at(0.671, j * arc, -0.009), at(0.671, (j + 1) * arc, -0.009)];
      f.face(field, pts, pts.map(grain), [0.56, 0.961, 0.961]);
    }
    circle(scorched, 0.493, 0.509, -0.007);
    circle(bronze, 0.496, 0.502, -0.005);
    for (let j = 0; j < 16; j++) {
      const a = (j * tau) / 16;
      const tip = at(j % 2 ? 0.468 : 0.64, a, -0.003);
      const heel = at(0.28, a, -0.003);
      f.face(scorched, [heel, at(0.336, a - 0.082, -0.002), tip]);
      f.face(bronze, [heel, tip, at(0.336, a + 0.082, -0.002)]);
    }
    const stand = f.bake();
    // Scale the local mesh directly. The fall viewer independently widens
    // its root transform to carry a prone creature or an unfolded wing.
    stand.children.forEach((m) => m.geometry.scale(radius, radius, radius));
    return stand;
  }
  return { pedestal };
})();
