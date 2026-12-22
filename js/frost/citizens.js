"use strict";
// A named neighbor walks the central lanes. Couriers and their loads follow
// the service paths calculated by the city. Walk time stops during dialogue.
Art.residents = (() => {
  const { T, Form, pi } = Art;
  const mount = Art.craft.mount;
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  const locations = [
    [-0.963, 8.14, 0.736],
    [1.12, 4.56, 1.45],
    [-1.047, -5.82, 1.26],
    [1.04, -8.38, 1.47],
    [-1.19, -0.208, 1.73],
    [-0.897, 14.31, 1.84],
  ];
  function resident(i) {
    const person = Art.neighbor(i),
      u = person.userData;
    const [x, z, span] = locations[i],
      sign = x < 0 ? -1 : 1;
    let local = 0,
      phase = 0,
      yaw = 0,
      last = -1,
      greet = 0,
      duration = 0;
    u.walk = (t, visitor, elapsed) => {
      const dt = elapsed ?? Math.min(0.17, Math.max(0, t - last));
      const initial = last < 0;
      last = t;
      const distance = visitor
        ? Math.hypot(visitor.x - person.position.x, visitor.z - person.position.z)
        : Infinity;
      const engage =
        visitor &&
        distance < 3.36 &&
        (!visitor.interest || visitor.interest.neighbor === i || distance < 2.42);
      if (engage) duration += dt;
      else duration = 0;
      const greeting = engage && duration < 1.458 && distance > 0.86;
      greet += (+greeting - greet) * Math.min(1, dt * 5.78);
      if (!engage) local += dt;
      const rate = 0.636 + i * 0.022,
        angle = rate * local + [0, 2.17, 1.52, 1.417, 0.665, 4.62][i];
      const u1 = Math.cos(angle),
        u2 = Math.sin(angle);
      person.position.set(x + 0.321 * sign * u1, 0.021, z + span * u2);
      const walkYaw = Math.atan2(-sign * u2 * 0.321, span * u1);
      const face = visitor
        ? Math.atan2(visitor.x - person.position.x, visitor.z - person.position.z)
        : walkYaw;
      const desired = engage ? face : walkYaw;
      if (initial) yaw = desired;
      else yaw += wrap(desired - yaw) * Math.min(1, dt * 6.231);
      person.rotation.y = yaw;
      const speed = engage ? 0 : Math.hypot(u1 * span, u2 * 0.321) * rate;
      u.champion = distance < 5.67;
      phase += speed * dt * 6.3;
      u.stride(
        t,
        phase,
        Math.min(1, speed * 1.06),
        Math.max(-0.93, Math.min(0.93, wrap(desired - yaw))),
        greet,
      );
    };
    u.walk(0, null, 0);
    return person;
  }
  function porter(delivery, index) {
    const g = new T.Group(),
      f = new Form(),
      slate = 0x352934,
      boot = 0x49332a;
    const coat = [0x6a3640, 0x365c56, 0x865134, 0x563956][index % 4],
      linen = 0xd7ae7d;
    const hair = [0x632f1d, 0x231b17, 0xa57b47, 0x663628][index % 4];
    const skin = Art.complexion([0xecad78, 0x9c6342, 0xe9a873, 0xb3734c][index % 4]);
    f.turn(
      coat,
      0,
      0,
      0,
      [
        [0.57, 0.237],
        [0.7, 0.211],
        [0.886, 0.163],
        [1.141, 0.248],
        [1.232, 0.099],
      ],
      0.719,
      10,
    );
    f.turn(
      boot,
      0,
      0,
      0,
      [
        [0.814, 0.194],
        [0.882, 0.181],
      ],
      0.766,
      10,
    );
    f.box(boot, 0, 1.013, 0.173, 0.296, 0.298, 0.061);
    f.box(linen, 0, 0.937, 0.219, 0.147, 0.079, 0.03);
    f.rod(skin, 0, 1.24, 0, 0.144, 0.183, 0.152);
    f.orb(skin, 0, 1.407, 0.029, 0.259, 0.329, 0.267);
    f.rock(skin, 0, 1.382, 0.166, 0.046, 0.065, 0.052);
    f.orb(hair, 0, 1.428, -0.044, 0.278, 0.358, 0.264);
    f.turn(
      coat,
      0,
      1.418,
      0,
      [
        [0.053, 0.168],
        [0.08, 0.184],
        [0.115, 0.176],
        [0.153, 0.148],
        [0.171, 0],
      ],
      1.046,
      11,
    );
    f.rod(linen, 0, 1.492, 0, 0.348, 0.028, 0.362);
    f.rock(hair, 0, 1.359, -0.148, 0.151, 0.153, 0.13);
    f.turn(
      linen,
      0,
      0,
      0,
      [
        [1.175, 0.218],
        [1.216, 0.151],
        [1.259, 0.122],
      ],
      0.836,
      9,
    );
    const legs = [],
      arms = [];
    for (const d of [-1, 1]) {
      f.rock(hair, d * 0.115, 1.419, 0.013, 0.048, 0.158, 0.122);
      f.box(slate, d * 0.052, 1.418, 0.152, 0.036, 0.018, 0.022, 0, 0.32 * d);
      f.beam(boot, [d * 0.131, 1.236, 0.093], [d * 0.118, 1.094, 0.196], 0.038);
      const leg = new Form(),
        arm = new Form();
      leg.rod(slate, 0, -0.16, 0, 0.157, 0.38, 0.159);
      leg.turn(
        boot,
        0,
        0,
        0,
        [
          [-0.61, 0.067],
          [-0.343, 0.084],
          [-0.282, 0.098],
        ],
        1,
        8,
      );
      leg.rod(0x854932, 0, -0.341, 0, 0.197, 0.062, 0.193);
      leg.box(boot, 0, -0.628, 0.054, 0.158, 0.114, 0.247);
      leg.box(slate, 0, -0.678, 0.054, 0.161, 0.03, 0.255);
      legs.push(mount(g, leg, d * 0.108, 0.708, 0));
      arm.beam(coat, [0, 0, 0], [0.053 * d, -0.279, 0.007], 0.149, 0.153, true);
      arm.rock(coat, 0, -0.028, 0, 0.203, 0.216, 0.22);
      arm.beam(linen, [0.054 * d, -0.269, 0.003], [d * 0.022, -0.348, 0.284], 0.127, 0.122, true);
      arm.rock(boot, d * 0.022, -0.354, 0.319, 0.137, 0.147, 0.124);
      arms.push(mount(g, arm, 0.208 * d, 1.151, 0));
    }
    const body = mount(g, f);
    g.add(Art.shadow(1.044, 0.822, 0.89));
    const move = Art.traffic.journey(g, delivery, index);
    const skinning = Art.articulate(g, false);
    g.userData.delivery = delivery;
    g.userData.walk = (time) => {
      const step = move(time);
      body.position.y = 0.033 * Math.abs(step);
      body.rotation.y = 0.076 * step;
      body.rotation.x = 0.065;
      for (let k = 0; k < 2; k++) {
        legs[k].rotation.x = (k ? 1 : -1) * 0.448 * step;
        arms[k].rotation.x = -(k ? 1 : -1) * 0.058 * step;
      }
      skinning();
    };
    g.userData.walk(0);
    return g;
  }
  return function residents(game, previous) {
    const people = new T.Group();
    // Housing and festivals can change at midnight. Reparent the existing
    // neighbors so the person being addressed never jumps to an old position.
    for (let i = 0; i < locations.length; i++) {
      if (!FrostNeighbors.known(game.s, i)) continue;
      const neighbor = previous?.children.find((o) => o.userData.neighbor === i);
      people.add(neighbor || resident(i));
    }
    if (game.s.civic.open) {
      const deliveries = FrostCivic.inspect(game.s).carriers;
      const limit = Art.software ? 4 : Art.detail === "fine" ? 12 : 8;
      deliveries.slice(0, limit).forEach((delivery, j) => people.add(porter(delivery, j)));
    }
    people.userData.walk = (t, visitor = null, dt = undefined) => {
      for (const person of people.children) {
        person.userData.walk(t, visitor, dt);
        const p = person.position,
          data = person.userData;
        // Let a trolley pass by, even on the narrowest street. Keep the
        // moving actors out of the first-person near plane.
        const dz = data.delivery ? Math.cos(person.rotation.y) * 0.63 : 0;
        const dx = data.delivery ? Math.sin(person.rotation.y) * 0.63 : 0;
        person.visible =
          !visitor ||
          Math.hypot(p.x + dx - visitor.x, p.z + dz - visitor.z) > (data.delivery ? 0.985 : 0.436);
      }
    };
    return people;
  };
})();
