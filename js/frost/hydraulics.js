"use strict";
// The belly ram runs vertically between the six outriggers.
// The lower shoe keeps its shape. The bright stem slides into the
// sleeve attached to the chassis and the return springs shorten.
Art.hydraulics = (() => {
  const { Form, pi, tau, alloy, chased, lit } = Art;
  const { sin, cos, max, min, abs } = Math;
  const { mount } = Art.craft;
  const smooth = (t) => {
    const a = max(0, min(1, t));
    return a * a * (3 - 2 * a);
  };
  const hot = lit(0xff7a29),
    copper = chased(0xad5b29),
    black = alloy(0x242530),
    pale = alloy(0xffd095),
    steel = alloy(0x636075),
    brass = chased(0xb89045);
  function install(actor, frame) {
    const shoe = new Form(),
      sleeve = new Form(),
      spring = new Form();
    shoe.turn(
      black,
      0,
      0,
      0,
      [
        [0, 0],
        [0, 0.237],
        [0.022, 0.295],
        [0.092, 0.304],
        [0.122, 0.266],
        [0.124, 0],
      ],
      1,
      20,
    );
    shoe.hoop(copper, 0, 0.039, 0, 0.299, 0.022, pi / 2, 0, 0, 20);
    shoe.hoop(hot, 0, 0.067, 0, 0.305, 0.009, pi / 2, 0, 0, 20);
    shoe.turn(
      steel,
      0,
      0,
      0,
      [
        [0.109, 0.241],
        [0.143, 0.181],
        [0.159, 0.126],
        [0.45, 0.126],
      ],
      1,
      16,
    );
    for (const y of [0.151, 0.187, 0.229, 0.331])
      shoe.hoop(y === 0.187 ? hot : pale, 0, y, 0, 0.131, 0.008, pi / 2, 0, 0, 16);
    for (let i = 0; i < 14; i++) {
      const a = (i * tau) / 14;
      shoe.box(i % 2 ? brass : copper, 0.291 * sin(a), 0.061, 0.291 * cos(a), 0.067, 0.098, 0.091, 0, a);
      shoe.rock(pale, 0.34 * sin(a), 0.074, 0.34 * cos(a), 0.026, 0.029, 0.031);
    }
    // Rolled striking collar. Keep the full outside radius on the
    // working band that carries the radial contact force into the piston.
    const R = FrostQuake.hub;
    shoe.turn(
      copper,
      0,
      0,
      0,
      [
        [0.042, 0.285],
        [0.018, R - 0.065],
        [0.036, R - 0.015],
        [0.048, R],
        [0.086, R],
        [0.104, R - 0.029],
        [0.106, 0.316],
      ],
      1,
      36,
    );
    for (let i = 0; i < 18; i++) {
      const a = (tau * i) / 18,
        s = sin(a),
        c = cos(a);
      shoe.box(black, s * 0.398, 0.108, c * 0.398, 0.032, 0.009, 0.059, 0, a);
      shoe.rock(i % 3 ? brass : pale, s * 0.397, 0.111, c * 0.397, 0.018, 0.011, 0.018);
      if (!(i % 3)) shoe.box(hot, s * (R - 0.007), 0.065, c * (R - 0.007), 0.062, 0.011, 0.011, 0, a);
    }
    sleeve.turn(
      black,
      0,
      0,
      0,
      [
        [-0.434, 0.145],
        [-0.434, 0.192],
        [-0.41, 0.224],
        [-0.27, 0.231],
      ],
      1,
      16,
    );
    for (const y of [-0.424, -0.389, -0.355])
      sleeve.hoop(y === -0.389 ? hot : brass, 0, y, 0, 0.207, 0.013, pi / 2, 0, 0, 16);
    for (let j = 0; j < 3; j++) {
      const coil = [];
      for (let i = 0; i <= 40; i++) {
        const a = ((i / 40) * 2.36 + j / 3) * tau;
        coil.push([0.213 * sin(a), i / 40, 0.213 * cos(a), 0.014]);
      }
      spring.sweep(j ? copper : pale, coil, 5);
    }
    const punch = mount(actor, shoe),
      rod = mount(actor, spring);
    mount(frame, sleeve);
    return {
      punch,
      rod,
      frame,
      legs: [],
      pose(data, y, fall) {
        const h = data.gap * (1 - fall) + 0.009 * fall;
        punch.position.y = h;
        punch.rotation.y = data.charge * 0.24 + data.ring * 0.067;
        rod.position.y = h + 0.121;
        rod.scale.y = max(0.036, y - 0.399 - rod.position.y);
        rod.visible = y > h + 0.531;
      },
    };
  }
  function toe(pincer, d) {
    pincer.turn(
      black,
      0,
      0,
      0,
      [
        [-0.156, 0],
        [-0.156, 0.088],
        [-0.142, 0.099],
        [-0.096, 0.076],
        [-0.071, 0.037],
      ],
      1.2,
      8,
    );
    pincer.hoop(copper, 0, -0.115, 0, 0.088, 0.011, pi / 2, 0, 0, 8);
    for (const i of [-1, 1]) {
      pincer.box(brass, d * 0.046, -0.14, 0.073 * i, 0.134, 0.026, 0.044, 0, 0.17 * i * d);
      pincer.rock(pale, d * 0.073, -0.115, 0.066 * i, 0.028, 0.042, 0.033);
    }
  }
  // While the ram is cocked the two alternating tripods finish planting
  // in sequence. The chassis and pistons can then move over locked toes.
  function plant(leg, hunt, lift, tilt, radius, reverse = false) {
    const { d, n } = leg;
    if (!hunt) {
      leg.brace = null;
      return { lift, tilt, radius };
    }
    const second = (n === 0) !== d < 0;
    // Finish a travelling tripod first. The other three feet remain
    // planted until that group has come all the way down. Capture the
    // order once, including the yaw of a toe midway around a corner.
    const land =
      leg.brace?.hunt === hunt
        ? leg.brace
        : (leg.brace = { hunt, lift, tilt, radius, twist: leg.contact.twist, later: second !== reverse });
    const delta = (FrostWild.charge(hunt) - (land.later ? 0.205 : 0)) / 0.188;
    // Lift each tripod off its planted patch before drawing it back in.
    // The other three toes support the press until this group lands.
    const recovery = hunt.fired ? (FrostWild.progress(hunt) - (second ? 0.876 : 0.752)) / 0.124 : 0;
    const free = smooth(recovery),
      press = smooth(delta);
    const r = land.radius + (1.041 + 0.055 * abs(n) - land.radius) * press;
    const a = land.tilt + (-d * n * 0.734 - land.tilt) * press;
    const step = max(0, 0.127 - 0.74 * land.lift) * sin(pi * max(0, min(1, delta))) ** 2;
    const release = 0.077 * sin(pi * max(0, min(1, recovery)));
    leg.contact.twist = land.twist * (1 - press);
    return {
      tilt: a + (tilt - a) * free,
      radius: r + (radius - r) * free,
      lift: land.lift * (1 - press) * (1 - free) + step + release + lift * free,
    };
  }
  return { install, plant, toe };
})();
