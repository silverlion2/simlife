"use strict";
// Porters, wardens, and couriers use the same rigid joints as combatants.
// They stay on the two pedestrian paths and never affect the hero's collision map.
Art.residents = (() => {
  const { T, Form, alloy, pi } = Art;
  const leather = 0x442824,
    wood = 0x93603e,
    iron = alloy(0x536171),
    gold = alloy(0xbf9657);
  const uniforms = [0x346388, 0x9a4a31, 0x5e7448, 0xbd8645, 0x7a3137, 0x427572];
  function resident(i, delivery = null, index = 0) {
    const coat = uniforms[i % uniforms.length],
      guard = i % 3 === 0,
      carrier = i % 3 === 1;
    const skin = [0xe2a877, 0xa46b4b, 0xd58c60][i % 3],
      hair = [0x532c20, 0x432623, 0x522b27, 0xa1572a][i % 4];
    const f = new Form(),
      g = new T.Group(),
      feet = [],
      arms = [];
    f.turn(
      coat,
      0,
      0,
      0,
      [
        [0.537, 0.26],
        [0.7, 0.236],
        [0.902, 0.19],
        [1.099, 0.259],
        [1.206, 0.234],
        [1.268, 0.089],
      ],
      0.731,
      9,
    );
    f.turn(
      leather,
      0,
      0,
      0,
      [
        [0.78, 0.236],
        [0.866, 0.216],
      ],
      0.77,
      9,
    );
    f.box(gold, 0, 0.827, 0.17, 0.092, 0.061, 0.043);
    f.rod(skin, 0, 1.264, 0, 0.156, 0.205, 0.164);
    f.orb(skin, 0, 1.426, 0.02, 0.327, 0.396, 0.342);
    f.rock(skin, 0, 1.396, 0.195, 0.058, 0.067, 0.061);
    f.orb(hair, 0, 1.478, -0.047, 0.376, 0.401, 0.33);
    for (const d of [-1, 1]) {
      f.box(0x241616, d * 0.067, 1.448, 0.177, 0.042, 0.025, 0.026);
      f.rock(hair, d * 0.143, 1.433, 0.056, 0.046, 0.186, 0.112);
      const leg = new Form();
      leg.beam(0x38333c, [0, 0, 0], [0, -0.382, 0.014], 0.169, 0.181);
      leg.turn(
        leather,
        0,
        0,
        0,
        [
          [-0.59, 0.069],
          [-0.296, 0.098],
          [-0.262, 0.099],
        ],
        1,
        8,
      );
      leg.box(leather, 0, -0.607, 0.054, 0.158, 0.138, 0.272);
      leg.box(0x191820, 0, -0.669, 0.054, 0.166, 0.034, 0.278);
      const boot = leg.bake();
      boot.position.set(0.113 * d, 0.702, 0);
      g.add(boot);
      feet.push(boot);
      const sleeve = new Form(),
        forward = carrier ? 0.31 : guard && d < 0 ? 0.26 : 0.107;
      sleeve.beam(coat, [0, 0, 0], [0.067 * d, -0.297, -0.013], 0.147, 0.157);
      sleeve.beam(
        guard ? iron : leather,
        [0.067 * d, -0.248, -0.014],
        [0.026 * d, -0.404, forward],
        0.126,
        0.126,
      );
      sleeve.rock(leather, 0.026 * d, -0.416, forward, 0.142, 0.171, 0.128);
      if (guard) {
        sleeve.rock(iron, 0, -0.018, 0, 0.258, 0.213, 0.244);
        if (d < 0) {
          sleeve.beam(wood, [-0.054, -1.043, 0.265], [-0.048, 0.843, 0.35], 0.041);
          sleeve.rock(iron, -0.048, 0.923, 0.354, 0.116, 0.37, 0.116);
          sleeve.rod(gold, -0.048, 0.788, 0.354, 0.083, 0.057, 0.081);
          sleeve.face(0xad2727, [
            [-0.048, 0.779, 0.354],
            [-0.046, 0.636, 0.354],
            [-0.049, 0.544, 0.036],
          ]);
        }
      }
      const arm = sleeve.bake();
      arm.position.set(0.237 * d, 1.149, 0);
      arms.push(arm);
      g.add(arm);
    }
    if (guard) {
      f.turn(
        iron,
        0,
        1.419,
        0,
        [
          [0.043, 0.224],
          [0.068, 0.221],
          [0.143, 0.184],
          [0.224, 0.104],
          [0.251, 0],
        ],
        1.073,
        10,
      );
      f.rod(gold, 0, 1.517, 0, 0.406, 0.039, 0.432);
      f.turn(
        iron,
        0,
        0,
        0,
        [
          [0.997, 0.251],
          [1.146, 0.279],
          [1.227, 0.241],
          [1.271, 0.089],
        ],
        0.766,
        9,
      );
      f.rock(gold, 0, 1.111, 0.222, 0.119, 0.158, 0.05);
    } else {
      f.turn(
        coat,
        0,
        1.421,
        0,
        [
          [0.076, 0.228],
          [0.096, 0.231],
          [0.121, 0.182],
          [0.201, 0.16],
          [0.219, 0],
        ],
        1.07,
        10,
      );
      f.turn(
        0xe3c097,
        0,
        0,
        0,
        [
          [1.18, 0.253],
          [1.247, 0.203],
          [1.287, 0.128],
        ],
        0.81,
        8,
      );
      if (carrier && delivery) {
        f.box(leather, 0, 1.013, 0.207, 0.328, 0.347, 0.092);
        f.box(0xd1ae71, 0, 0.866, 0.276, 0.142, 0.154, 0.049);
        for (const d of [-1, 1]) f.beam(leather, [d * 0.151, 1.273, 0.09], [d * 0.138, 1.144, 0.22], 0.061);
      } else if (carrier) {
        f.turn(
          wood,
          0,
          0.759,
          0.358,
          [
            [-0.259, 0.194],
            [-0.037, 0.248],
            [0.268, 0.211],
            [0.271, 0],
          ],
          1,
          9,
        );
        for (const h of [0.556, 0.686, 0.938]) f.rod(iron, 0, h, 0.358, 0.455, 0.035, 0.454);
        f.rod(0xd39353, 0, 1.033, 0.358, 0.384, 0.015, 0.384);
      } else {
        f.beam(leather, [-0.211, 1.2, 0.131], [0.198, 0.846, 0.153], 0.076, 0.043);
        f.box(leather, 0.223, 0.727, 0.144, 0.25, 0.237, 0.149);
        f.box(wood, 0.223, 0.771, 0.218, 0.26, 0.15, 0.049);
        f.rock(gold, 0.223, 0.698, 0.254, 0.064, 0.076, 0.029);
        f.box(wood, 0, 1.011, -0.231, 0.417, 0.46, 0.22);
        f.rod(0xcdbaa0, 0, 1.237, -0.256, 0.206, 0.54, 0.209, 0, 0, pi * 0.5);
      }
    }
    const torso = f.bake();
    const shadow = Art.shadow(1.25, 0.86, 0.91);
    g.add(torso, shadow);
    const pose = Art.articulate(g, false);
    // Follow a narrow oval, easing through the two turns at walking speed.
    const lane = i % 2 ? 1 : -1,
      north = i % 4 < 2;
    const center = north ? -5.52 : 9.29;
    const len = north ? 2.12 : 5.77;
    const period = north ? 7.83 : 15.6;
    const transport = delivery ? Art.traffic.journey(g, delivery, index) : null;
    g.userData.walk = (time) => {
      const phase = (time / period + [0, 0.434, 0.25, 0.569, 0.538, 0.036][i]) % 1;
      const u = 2 * pi * phase;
      const along = Math.asin(0.985 * Math.sin(u)) / 1.397;
      const lateral = Math.cos(u);
      const step = transport ? transport(time) : Math.sin(time * 8.79 + i * 1.34);
      if (!transport) {
        g.position.set(lane * (1.55 + 0.376 * lateral), 0, center + len * along);
        g.rotation.y = Math.atan2(-lane * Math.sin(u) * 0.376, len * lateral);
      }
      torso.position.y = 0.037 * Math.abs(step);
      torso.rotation.y = step * 0.091;
      for (let k = 0; k < 2; k++) {
        const d = k === 0 ? -1 : 1;
        feet[k].rotation.x = 0.453 * d * step;
        arms[k].rotation.x = -d * step * (carrier ? 0.074 : guard && k === 0 ? 0.067 : 0.332);
      }
      pose();
    };
    g.userData.walk(0);
    return g;
  }
  return function residents(game) {
    const people = new T.Group();
    const count = Math.min(6, 2 + Math.floor((game.population - 8) / 8));
    for (let i = 0; i < count; i++) people.add(resident([0, 2, 1, 3, 4, 5][i]));
    if (game.s.civic.open) {
      const deliveries = FrostCivic.inspect(game.s).carriers;
      const limit = Art.software ? 4 : Art.detail === "fine" ? 12 : 8;
      deliveries.slice(0, limit).forEach((delivery, j) => {
        people.add(resident(j % 2 ? 4 : 1, delivery, j));
      });
    }
    people.userData.walk = (t) => {
      for (const person of people.children) person.userData.walk(t);
    };
    return people;
  };
})();
