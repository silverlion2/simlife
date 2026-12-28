"use strict";
// Each cell is baked into its ordinary five-lot block. Four-sided portals
// keep the two cart lanes clear, including the bend of a crossroads.
Art.curtain = ({ append, arch, flag, lantern, slates }) => {
  const { Form, pi } = Art, B = FrostBorough;
  const { block, ashlar, granite, cut, post, iron, trim, bronze, dark, glass, ember, canvas } = Art.townKit;
  const sides = [-1, 1];
  const shield = (f, x, y, z, color, live) => {
    f.box(bronze, x, y, z, 0.418, 0.418, 0.045, 0, 0, pi / 4);
    f.box(canvas(color), x, y, z + 0.024, 0.374, 0.374, 0.04, 0, 0, pi / 4);
    f.box(live ? glass : iron, x, y, z + 0.06, 0.093, 0.285, 0.03);
    f.box(trim, x, y + 0.028, z + 0.075, 0.267, 0.064, 0.028);
  };
  function pennon(f, x, y, z, color) {
    const cloth = canvas(color);
    f.box(bronze, x, y, z, 0.447, 0.055, 0.067);
    f.box(cloth, x, y - 0.458, z, 0.352, 0.889, 0.029);
    for (const d of sides) {
      f.box(trim, x + d * 0.149, y - 0.442, z + 0.016, 0.025, 0.87, 0.013);
      f.box(trim, x + d * 0.065, y - 0.331, z + 0.021, 0.038, 0.211, 0.019, 0, 0, -d * 0.674);
      f.box(cloth, x + d * 0.093, y - 0.897, z - 0.003, 0.119, 0.128, 0.025, 0, 0, pi / 4);
    }
  }
  // The raised grille sits behind its stone jambs. Even the forged tips
  // and winding bar leave a full 2.6 metres above the road.
  function portcullis(f, live) {
    f.box(post, 0, 3.016, 1.283, 2.399, 0.144, 0.126);
    f.box(iron, 0, 3.361, 1.284, 2.114, 0.071, 0.103);
    for (let i = -3; i <= 3; i++) {
      const x = i * 0.309;
      f.box(iron, x, 3.276, 1.369, 0.069, 0.961, 0.077);
      f.box(bronze, x, 2.826, 1.372, 0.098, 0.054, 0.111);
      f.tip(iron, x, 2.719, 1.369, 0.137, 0.201, 0.142, pi);
      f.rod(trim, x, 3.023, 1.421, 0.065, 0.039, 0.065, pi / 2);
    }
    for (const s of sides) {
      const x = 1.296 * s;
      f.box(bronze, x, 2.529, 1.774, 0.289, 0.114, 0.162);
      for (const h of [2.333, 2.426]) f.box(iron, x, h, 1.711, 0.037, 0.161, 0.044);
      if (live) lantern(f, x, 2.073, 1.711, 0.971);
    }
  }
  function flank(f, reach, color, live) {
    f.box(block, 0, 1.264, 0, 1.28, 2.4, 1.28);
    f.box(granite, 0, 0.373, 0, 1.476, 0.623, 1.476);
    f.box(cut, 0, 2.484, 0, 1.557, 0.209, 1.557);
    for (let i = 0; i < 4; i++) {
      const part = new Form();
      if (reach & (1 << i)) {
        part.box(block, 0, 1.248, 1.24, 1.235, 2.364, 1.24);
        part.box(granite, 0, 0.363, 1.286, 1.462, 0.61, 1.148);
        part.box(ashlar, 0, 0.709, 1.249, 1.355, 0.122, 1.222);
        part.box(granite, 0, 2.242, 1.238, 1.401, 0.229, 1.244);
        part.box(cut, 0, 2.476, 1.311, 1.527, 0.203, 1.098);
        for (const side of sides) {
          part.box(ashlar, side * 0.56, 2.766, 1.26, 0.347, 0.416, 1.2);
          part.box(block, side * 0.56, 3.168, 1.27, 0.349, 0.394, 0.452);
          part.box(cut, side * 0.56, 3.406, 1.27, 0.411, 0.097, 0.522);
          part.box(post, side * 0.651, 2.118, 1.27, 0.163, 0.349, 0.191, 0, 0, side * -0.26);
        }
      } else {
        part.box(ashlar, 0, 2.772, 0.565, 1.328, 0.42, 0.351);
        part.box(dark, 0, 1.651, 0.646, 0.112, 0.591, 0.029);
        part.box(live ? glass : iron, 0, 1.643, 0.661, 0.055, 0.504, 0.014);
        part.box(cut, 0, 1.311, 0.671, 0.31, 0.103, 0.157);
        shield(part, 0, 2.748, 0.752, color, live);
      }
      part.box(ashlar, 0.566, 2.963, 0.566, 0.363, 0.78, 0.363);
      part.box(cut, 0.566, 3.401, 0.566, 0.399, 0.101, 0.403);
      append(f, part, 0, 0, 0, 2 - i);
    }
  }
  function gatehouse(f, t, reach, live) {
    const color = B.colors[t.c];
    for (const x of sides) for (const z of sides) {
      const X = x * 1.511, Z = z * 1.511;
      f.box(block, X, 1.956, Z, 0.513, 3.88, 0.513);
      for (const y of [0.253, 2.297, 3.345]) {
        f.box(granite, X, y, Z, 0.573, 0.36, 0.573);
        f.box(cut, X, y + 0.19, Z, 0.591, 0.095, 0.591);
      }
    }
    for (let i = 0; i < 4; i++) {
      const part = new Form();
      if (reach & (1 << i)) {
        part.box(granite, 0, 1.891, 1.547, 2.661, 3.708, 0.594);
        part.box(cut, 0, 2.473, 1.571, 2.852, 0.223, 0.578);
      } else {
        arch(part, ashlar, 0, 2.313, 1.506, 1.382, 0.264, 0.531);
        portcullis(part, live);
        for (const side of sides) {
          pennon(part, side * 1.196, 4.217, 1.813, color);
          part.box(block, side * 1.159, 3.376, 1.502, 0.554, 0.956, 0.434);
          part.box(granite, side * 0.742, 3.599, 1.498, 0.422, 0.451, 0.447);
          part.box(iron, side * 1.511, 1.568, 1.773, 0.129, 1.131, 0.052);
          for (const y of [1.151, 1.933]) part.rod(trim, side * 1.511, y, 1.809, 0.082, 0.06, 0.082, pi / 2);
        }
      }
      part.box(cut, 0, 3.884, 1.517, 3.518, 0.268, 0.566);
      part.box(post, 0, 4.161, 1.577, 3.518, 0.283, 0.26);
      for (let j = -2; j <= 2; j++) {
        part.box(ashlar, j * 0.657, 4.453, 1.577, 0.389, 0.48, 0.352);
        part.box(cut, j * 0.657, 4.728, 1.577, 0.428, 0.109, 0.406);
      }
      shield(part, 0, 3.922, 1.794, color, live);
      append(f, part, 0, 0, 0, 2 - i);
    }
    f.box(granite, 0, 3.931, 0, 3.41, 0.254, 3.403);
    f.box(block, 0, 4.633, 0, 2.178, 1.179, 1.933);
    for (const s of sides) for (const x of [-0.621, 0, 0.621]) {
      f.box(dark, x, 4.882, s * 0.974, 0.283, 0.484, 0.036);
      if (live) f.box(glass, x, 4.882, s * 0.998, 0.142, 0.347, 0.04);
    }
    f.turn(slates[t.c], 0, 5.229, 0, [[0, 1.914], [0.219, 1.371], [0.794, 0.418], [0.855, 0]], 1, 4, 0, pi / 4);
    flag(f, 0, 5.966, 0, 1.404, color);
    if (live) lantern(f, 0, 3.301, 0, 1.131);
  }
  function tower(f, t, reach, live) {
    const turn = (paint, profile, radius = 1, n = 12) =>
      f.turn(paint, 0, 0, 0, profile, radius, n, 0, pi / 12);
    turn(granite, [[0.066, 1.541], [0.313, 1.541], [0.998, 1.294], [1.084, 1.294]]);
    turn(block, [[1.047, 1.277], [2.328, 1.256], [2.72, 1.204], [5.073, 1.103]]);
    turn(cut, [[1.003, 1.351], [1.146, 1.36], [1.235, 1.259]]);
    turn(ashlar, [[2.431, 1.258], [2.58, 1.306], [2.692, 1.206]]);
    turn(granite, [[4.612, 1.146], [4.975, 1.498], [5.437, 1.498], [5.437, 0]]);
    turn(cut, [[4.98, 1.566], [5.096, 1.566], [5.146, 1.497]]);
    turn(iron, [[5.409, 0.581], [5.665, 0.475], [5.891, 0.791], [6.066, 0.793], [6.066, 0]]);
    turn(bronze, [[5.978, 0.814], [6.054, 0.816]]);
    for (let i = 0; i < 12; i++) {
      const bar = new Form();
      bar.box(post, 0, 4.786, 1.191, 0.177, 0.597, 0.227, 0.612);
      bar.box(ashlar, 0, 5.61, 1.269, 0.421, 0.6, 0.438);
      bar.box(cut, 0, 5.947, 1.269, 0.465, 0.106, 0.471);
      bar.box(dark, 0, 3.806, 1.153, 0.191, 0.841, 0.084);
      if (live) bar.box(glass, 0, 3.796, 1.203, 0.101, 0.697, 0.034);
      bar.box(trim, 0, 4.257, 1.151, 0.293, 0.121, 0.16);
      bar.box(cut, 0, 3.374, 1.191, 0.291, 0.117, 0.192);
      if (i % 3 === 1) pennon(bar, 0, 3.312, 1.309, B.colors[t.c]);
      if (i % 3 === 0) {
        const branch = (2 - i / 3 + 4) % 4;
        if (reach & (1 << branch)) {
          bar.box(block, 0, 1.252, 1.417, 1.249, 2.371, 0.886);
          bar.box(cut, 0, 2.479, 1.415, 1.557, 0.21, 0.89);
          for (const x of sides) bar.box(ashlar, x * 0.561, 2.834, 1.443, 0.362, 0.579, 0.834);
        } else shield(bar, 0, 1.904, 1.276, B.colors[t.c], live);
      }
      bar.box(iron, 0, 6.052, 0.756, 0.068, 0.581, 0.103, 0.264);
      if (live && i % 2) bar.tip(i % 3 ? ember : glass, 0, 6.412, 0.399, 0.392, 0.905, 0.408, 0.245);
      append(f, bar, 0, 0, 0, i / 3);
    }
    if (live) turn(glass, [[6.021, 0.644], [6.442, 0.39], [7.157, 0]]);
    flag(f, -0.761, 5.431, -0.894, 2.138, B.colors[t.c]);
  }
  return (f, t, fort) => {
    const live = !fort || fort.source[t.at] >= 0;
    const reach = fort ? fort.joins[t.at] : 10;
    if (t.k === B.curtain.wall) flank(f, reach || 10, B.colors[t.c], live);
    if (t.k === B.curtain.gate) gatehouse(f, t, reach, live);
    if (t.k === B.curtain.tower) tower(f, t, reach, live);
  };
};
