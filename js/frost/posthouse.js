"use strict";
// Return post at the northwest corner of the plaza. The timber frame
// belongs to the static harbour, the hung sign, wheel and lens are live.
// The three successful deliveries are the sole source of progression.
Art.posthouse = (() => {
  const { T, Form, pi, tau, lit, alloy } = Art;
  const { oak, pine, post, char, slate, cream, granite, ashlar, cut, trim, iron, bronze, crimson, linen } =
    Art.townKit;
  const { office, districts } = FrostPostroad;
  const { sin, cos } = Math;
  const sea = alloy(0x226469);
  const gold = alloy(0xf5ca76);
  const warm = lit(0xffce77);
  const lights = [0x96f2b3, 0xffad4d, 0x71ddff],
    wax = [0x167043, 0xc85922, 0x1b588b];
  const sides = [-1, 1];
  const site = -2;
  // Standing just off the cart lane at the southwest edge of the square.
  const lookout = ["北境驿亭", office.x + 0.904, office.z + 3.09, 0.289, -0.097];
  const stamp = (s) => {
    const n = office.stage(s);
    return n ? "/post/" + n : "";
  };
  function part(host, node, name, x = 0, y = 0, z = 0) {
    const g = node instanceof Form ? node.bake() : node;
    g.position.set(x, y, z);
    g.name = name;
    host.add(g);
    return g;
  }
  // Repeat the street map's envelope on the slate so the stand can be
  // picked out from the regular overhead camera before the key prompt.
  function postmark(f) {
    const a = 0.481;
    const at = (x, v, h) => [x, 2.163 + v * sin(a) + h * cos(a), 0.312 - v * cos(a) + h * sin(a)];
    f.box(iron, ...at(0, -0.061, 0.054), 0.576, 0.032, 0.368, a);
    f.box(trim, ...at(0, -0.061, 0.075), 0.542, 0.016, 0.329, a);
    f.box(linen, ...at(0, -0.061, 0.087), 0.502, 0.014, 0.295, a);
    for (const d of sides) {
      f.beam(iron, at(0.245 * d, 0.077, 0.098), at(0, -0.104, 0.098), 0.022);
      for (let i = 0; i < 2; i++) {
        const h = -0.074 - i * 0.085;
        const x = 0.704 - i * 0.129;
        const wing = [
          at(0.289 * d, h, 0.049),
          at((x - 0.081) * d, h + 0.054, 0.049),
          at(x * d, h + 0.129, 0.049),
          at(0.289 * d, h + 0.058, 0.049),
        ];
        f.face(gold, d > 0 ? wing : wing.reverse());
      }
    }
    f.rod(crimson, ...at(0, -0.105, 0.11), 0.086, 0.023, 0.086, a);
  }
  function wall(f, stage) {
    f.box(granite, 0, 0.097, 0, 1.917, 0.188, 1.113);
    for (let i = -2; i <= 2; i++) {
      f.box(i % 2 ? cut : ashlar, i * 0.375, 0.209, 0, 0.369, 0.081, 1.082);
      f.box(i % 2 ? oak : pine, i * 0.292, 0.329, 0.414, 0.266, 0.193, 0.103);
    }
    f.box(post, 0, 0.596, 0.046, 1.572, 0.746, 0.754);
    f.box(char, 0, 1.357, -0.285, 1.553, 1.042, 0.157);
    f.box(oak, 0, 1.365, -0.184, 1.46, 0.929, 0.053);
    f.box(sea, 0, 1.361, -0.132, 1.336, 0.826, 0.067);
    for (const d of sides) {
      f.box(iron, d * 0.781, 0.37, 0, 0.228, 0.258, 0.944);
      for (const z of [-0.376, 0.333]) {
        const x = d * 0.79;
        f.box(post, x, 1.143, z, 0.141, 1.899, 0.143);
        f.box(pine, x, 1.217, z + 0.067, 0.091, 1.606, 0.025);
        for (const y of [0.499, 1.866]) f.box(bronze, x, y, z, 0.172, 0.047, 0.174);
        f.beam(oak, [x, 1.635, z], [d * 0.475, 1.953, z], 0.077);
      }
      f.box(char, d * 0.784, 1.122, -0.024, 0.125, 0.621, 0.592);
      for (let i = -1; i <= 1; i++)
        f.box(i % 2 ? sea : oak, d * 0.854, 1.116, -0.017 + i * 0.166, 0.019, 0.428, 0.141);
    }
    f.box(pine, 0, 0.926, 0.171, 1.669, 0.079, 0.783);
    f.box(bronze, 0, 0.897, 0.569, 1.711, 0.044, 0.03);
    f.box(sea, 0, 0.587, 0.44, 1.419, 0.418, 0.092);
    f.box(iron, 0, 0.649, 0.504, 0.526, 0.084, 0.026);
    f.box(trim, 0, 0.694, 0.516, 0.543, 0.034, 0.041);
    for (const d of sides) {
      f.box(bronze, d * 0.531, 0.596, 0.491, 0.182, 0.174, 0.032, 0, 0, pi / 4);
      f.box(gold, d * 0.531, 0.596, 0.52, 0.076, 0.076, 0.027, 0, 0, pi / 4);
    }
    f.box(oak, 0, 1.972, 0, 1.882, 0.169, 1.059);
    const roof = slate(Art.roofs[stage === 3 ? 1 : 2]);
    // A folded, low roof keeps the city hall and its chimney in view.
    for (const d of sides) {
      f.box(roof, 0, 2.163, d * 0.312, 2.079, 0.086, 0.733, d * 0.481);
      f.box(trim, 0, 2.01, d * 0.644, 2.095, 0.052, 0.059);
      f.face(cream, [
        [d * 0.942, 1.994, -0.567],
        [d * 0.942, 1.994, 0.567],
        [d * 0.942, 2.324, 0],
      ]);
      for (const e of sides) f.beam(bronze, [d * 1.026, 2.014, e * 0.669], [d * 1.026, 2.365, 0], 0.054);
    }
    f.box(sea, 0, 2.354, 0, 2.107, 0.096, 0.126);
    f.box(gold, 0, 2.403, 0, 2.139, 0.025, 0.074);
    postmark(f);
    for (const d of sides) f.orb(trim, d * 1.02, 2.407, 0, 0.128, 0.127, 0.128);
  }
  function seal(f, x, y, z, scale, color) {
    const w = scale * 0.151,
      h = scale * 0.113;
    f.box(linen, x, y, z, w * 2, h * 2, 0.027);
    f.face(0xffebba, [
      [x - w, y + h, z + 0.022],
      [x, y - h * 0.285, z + 0.029],
      [x + w, y + h, z + 0.022],
    ]);
    for (const d of sides)
      f.beam(bronze, [x + w * d, y + h, z + 0.024], [x, y - 0.024 * scale, z + 0.038], 0.009 * scale);
    f.rod(color, x, y - h * 0.212, z + 0.045, 0.059 * scale, 0.027, 0.061 * scale, pi / 2);
  }
  const rail = (stage) => (stage === 3 ? 0.961 : 0.724);
  function boxes(f, stage) {
    const hook = rail(stage);
    for (let i = 0; i < 3; i++) {
      const x = (i - 1) * 0.428;
      f.box(iron, x, 1.384, -0.086, 0.391, 0.468, 0.047);
      f.box(char, x, 1.403, -0.033, 0.333, 0.336, 0.056);
      f.box(bronze, x, 1.219, 0.047, 0.379, 0.067, 0.117);
      f.box(trim, x, 1.504, 0.019, 0.021, 0.226, 0.018);
      if (i < stage) {
        seal(f, x, 1.353, 0.042, 1.028, wax[i]);
        f.rod(gold, x, 1.497, 0.072, 0.037, 0.037, 0.037, pi / 2);
        f.box(lit(lights[i]), x, 1.223, 0.111, 0.198, 0.023, 0.019);
      }
      // Empty hooks let the player see how many return letters remain.
      f.beam(bronze, [x, 1.951, 0.471], [x, 1.954, hook], 0.029);
      f.hoop(bronze, x, 1.907, hook, 0.052, 0.015, 0, 0, 0, 9);
      if (i >= stage) continue;
      f.rod(iron, x, 1.834, hook, 0.026, 0.105, 0.026);
      f.tip(sea, x, 1.826, hook, 0.299, 0.112, 0.298);
      f.rod(lit(lights[i]), x, 1.696, hook, 0.202, 0.183, 0.2);
      f.rod(trim, x, 1.593, hook, 0.24, 0.03, 0.24);
      for (const d of sides) f.box(iron, x + d * 0.087, 1.704, hook + 0.057, 0.018, 0.193, 0.019);
    }
    // The first parcel was an ember chest. A low chink of light and
    // diagonal bands distinguish it from the dock's plain supply crates.
    f.box(post, -0.42, 1.084, 0.287, 0.346, 0.224, 0.292);
    f.box(char, -0.42, 1.181, 0.283, 0.389, 0.064, 0.327);
    f.box(warm, -0.42, 1.123, 0.442, 0.292, 0.027, 0.023);
    for (const d of sides) f.box(trim, -0.42 + d * 0.091, 1.092, 0.289, 0.028, 0.247, 0.338);
    // Long roll and ribbon.
    for (const r of [0.02, 0.211]) {
      f.rod(linen, r, 1.011, 0.364, 0.081, 0.234, 0.081, 0, 0, pi / 2);
      f.rod(crimson, r, 1.011, 0.364, 0.091, 0.054, 0.093, 0, 0, pi / 2);
    }
  }
  function pump(f, live) {
    // The wheel from the canyon now drives the station's small water pump.
    f.box(oak, -0.841, 0.758, 0, 0.24, 0.116, 0.747);
    f.rod(iron, -0.924, 1.122, 0, 0.614, 0.084, 0.614, 0, 0, pi / 2);
    f.hoop(bronze, -0.99, 1.122, 0, 0.296, 0.024, 0, pi / 2, 0, 16);
    f.sweep(
      trim,
      [
        [-0.923, 0.532, 0.243, 0.026],
        [-0.922, 0.834, 0.245, 0.024],
        [-0.921, 1.286, 0.259, 0.024],
        [-0.922, 1.493, 0.217, 0.026],
        [-0.925, 1.522, -0.164, 0.026],
        [-0.8, 1.608, -0.191, 0.024],
      ],
      6,
    );
    const r = new Form();
    for (let i = 0; i < 7; i++) {
      const a = (i * tau) / 7;
      r.box(i % 2 ? sea : trim, 0, 0.149 * cos(a), 0.149 * sin(a), 0.044, 0.217, 0.067, a, 0.41);
    }
    r.rod(trim, 0, 0, 0, 0.153, 0.09, 0.154, 0, 0, pi / 2);
    r.rod(iron, -0.047, 0, 0, 0.074, 0.057, 0.071, 0, 0, pi / 2);
    return part(live, r, "Pump wheel", -0.998, 1.122, 0);
  }
  function porch(f) {
    // An extended awning, parcel bench and copper braces complete the stop.
    f.box(post, 0.144, 1.944, 0.64, 1.589, 0.068, 0.391);
    for (let i = 0; i < 7; i++) {
      const x = -0.526 + 0.224 * i;
      const fabric = i % 2 ? linen : 0x1f7a87;
      f.box(fabric, x, 2.014, 0.692, 0.223, 0.042, 0.39, 0.23);
      f.box(fabric, x, 1.911, 0.874, 0.224, 0.101, 0.033);
      f.face(fabric, [
        [x - 0.111, 1.873, 0.89],
        [x, 1.779, 0.895],
        [x + 0.111, 1.873, 0.89],
      ]);
    }
    f.box(trim, 0.141, 1.949, 0.891, 1.632, 0.035, 0.03);
    for (const d of sides) f.beam(bronze, [d * 0.778, 1.439, 0.33], [d * 0.756, 1.947, 0.828], 0.048);
    f.box(oak, 0.894, 0.563, 0.228, 0.289, 0.072, 0.639);
    for (const z of [-0.019, 0.447]) f.box(post, 0.94, 0.359, z, 0.065, 0.429, 0.084);
    f.box(wax[2], 0.918, 0.707, 0.267, 0.266, 0.193, 0.433);
    f.box(linen, 0.941, 0.716, 0.277, 0.084, 0.231, 0.446);
    f.box(trim, 0.952, 0.742, 0.505, 0.046, 0.032, 0.021);
  }
  function lens(f, live) {
    f.turn(
      iron,
      0,
      2.197,
      0,
      [
        [0, 0.271],
        [0.19, 0.222],
        [0.296, 0.187],
        [0.357, 0.226],
      ],
      1,
      8,
    );
    f.rod(trim, 0, 2.521, 0, 0.499, 0.048, 0.499);
    f.rod(lit(lights[2]), 0, 2.685, 0, 0.286, 0.301, 0.286);
    f.rod(lit(0xe5fcff), 0, 2.698, 0, 0.311, 0.101, 0.311);
    f.tip(sea, 0, 2.949, 0, 0.602, 0.247, 0.604);
    f.rod(trim, 0, 2.826, 0, 0.599, 0.037, 0.599);
    f.orb(gold, 0, 3.066, 0, 0.092, 0.102, 0.093);
    const crown = new Form();
    for (let i = 0; i < 6; i++) {
      const a = (i * tau) / 6;
      crown.box(
        i % 3 === 1 ? sea : trim,
        0.189 * sin(a),
        0,
        0.189 * cos(a),
        i % 3 === 1 ? 0.144 : 0.019,
        0.264,
        0.031,
        0,
        a,
      );
    }
    return part(live, crown, "Signal lens", 0, 2.683, 0);
  }
  function bracket(f, live) {
    f.beam(iron, [-0.692, 1.94, 0.609], [-0.974, 1.979, 0.644], 0.039);
    f.beam(iron, [-0.974, 1.978, 0.338], [-0.974, 1.979, 0.694], 0.039);
    f.hoop(trim, -0.974, 1.932, 0.629, 0.041, 0.012, 0, pi / 2, 0, 8);
    const plate = new Form();
    plate.box(iron, 0, -0.229, 0, 0.458, 0.343, 0.053);
    plate.box(trim, 0, -0.229, 0.023, 0.426, 0.297, 0.044);
    plate.box(sea, 0, -0.229, 0.042, 0.397, 0.264, 0.043);
    plate.box(bronze, 0, -0.023, 0, 0.064, 0.099, 0.035);
    seal(plate, 0, -0.232, 0.067, 0.986, crimson);
    return part(live, plate, "Return post", -0.974, 1.92, 0.677);
  }
  function create(stage) {
    if (!stage) return null;
    const frame = new Form(),
      live = new T.Group();
    wall(frame, stage);
    boxes(frame, stage);
    const sign = bracket(frame, live);
    const wheel = stage >= 2 ? pump(frame, live) : null;
    let drum;
    if (stage === 3) {
      porch(frame);
      drum = lens(frame, live);
    }
    const lamps = [];
    for (let i = 0; i < stage; i++)
      lamps.push(
        part(
          live,
          Art.halo(lights[i], 0.771, 0.64),
          "Route light " + i,
          (i - 1) * 0.428,
          1.7,
          rail(stage) + 0.059,
        ),
      );
    const signal = drum && part(live, Art.halo(lights[2], 1.278, 0.61), "Signal lamp", 0, 2.697, 0.124);
    const base = frame.bake();
    base.name = "Northern post";
    live.name = "Signal house";
    const pick = [];
    for (const group of [base, live]) {
      group.position.set(office.x, 0, office.z);
      group.rotation.y = office.yaw;
      group.traverse((o) => {
        if (o.isMesh && o.castShadow) pick.push(o);
      });
    }
    function move(t, scale = 1) {
      sign.rotation.x = 0.119 * sin(2.29 * t) + 0.046 * sin(3.274 * t);
      sign.rotation.y = -0.23 + 0.129 * cos(2.039 * t);
      if (wheel) wheel.rotation.x = 1.09 * t;
      for (let i = 0; i < lamps.length; i++)
        lamps[i].material.opacity = (0.493 + 0.133 * cos(t * 2.46 + i * 2.62)) * scale;
      if (drum) {
        drum.rotation.y = t * 1.397;
        signal.material.opacity = (0.465 + 0.279 * cos(t * 2.794)) * scale;
        signal.position.x = 0.105 * sin(t * 1.397);
      }
    }
    move(0);
    return { base, live, stage, move, pick };
  }
  function changed(v) {
    return (v.posthouse?.stage || 0) !== office.stage(v.game.s);
  }
  function install(v) {
    if (!changed(v)) return;
    if (v.posthouse) {
      Art.release(v.posthouse.base);
      Art.release(v.posthouse.live);
    }
    const state = (v.posthouse = create(office.stage(v.game.s)));
    if (!state) return;
    v.landscape.add(state.base);
    v.scene.add(state.live);
  }
  function hit(v, depth) {
    if (!v.posthouse) return false;
    const { base, live, pick } = v.posthouse;
    base.updateWorldMatrix(true, true);
    live.updateWorldMatrix(true, true);
    const h = v.cast.intersectObjects(pick, false)[0];
    return !!(h && h.distance < depth);
  }
  function label(v, el, key) {
    if (!v.posthouse || v.build || !office.near(v.game)) {
      el.hidden = true;
      return;
    }
    const [x, y] = v.project(office, v.posthouse.stage === 3 ? 3.47 : 2.899);
    el.hidden = x < 77 || x > v.w - 77 || y < 79 || y > v.h - 125;
    if (el.hidden) return;
    const line = "北境驿亭　" + key;
    if (el.textContent !== line) el.textContent = line;
    el.style.left = Math.round(x) + "px";
    el.style.top = Math.round(y) + "px";
  }
  function summary(s) {
    const n = office.stage(s);
    return (
      "收到回信 " +
      n +
      "/3　·　" +
      districts
        .slice(0, n)
        .map((d) => d.town)
        .join("、")
    );
  }
  function mark(ctx, x, z, scale = 1) {
    ctx.save();
    ctx.translate(x, z);
    ctx.scale(scale, scale);
    ctx.fillStyle = "#34271b";
    ctx.fillRect(-12, -9, 24, 18);
    ctx.fillStyle = "#ffd99b";
    ctx.fillRect(-10, -7, 20, 14);
    ctx.strokeStyle = "#6e4327";
    ctx.lineWidth = 2.3;
    ctx.beginPath();
    ctx.moveTo(-10, -6);
    ctx.lineTo(0, 2);
    ctx.lineTo(10, -6);
    ctx.stroke();
    ctx.restore();
  }
  return { site, lookout, create, install, changed, hit, summary, mark, stamp, label };
})();
