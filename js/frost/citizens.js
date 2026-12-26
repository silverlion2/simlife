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
      // Take turns cheering at the streamers rather than stopping the
      // whole street at once. The visitor and conversations take priority.
      const beat = (t + i * 4.417) % 15.673;
      const cheer = u.festival && !engage && !u.speak ? Math.max(0, 1 - Math.abs(beat - 1.414) / 1.367) : 0;
      const pause = Math.min(1, cheer * 1.729);
      const wave = cheer * (0.838 + 0.162 * Math.sin(beat * 7.821));
      greet += (Math.max(Number(!!greeting), wave) - greet) * Math.min(1, dt * 5.78);
      if (!engage) local += dt * (1 - pause);
      const rate = 0.636 + i * 0.022,
        angle = rate * local + [0, 2.17, 1.52, 1.417, 0.665, 4.62][i];
      const u1 = Math.cos(angle),
        u2 = Math.sin(angle);
      person.position.set(x + 0.321 * sign * u1, 0.021, z + span * u2);
      const walkYaw = Math.atan2(-sign * u2 * 0.321, span * u1);
      const face = visitor
        ? Math.atan2(visitor.x - person.position.x, visitor.z - person.position.z)
        : walkYaw;
      const desired = engage ? face : walkYaw + wrap(-sign * 1.295 - walkYaw) * pause;
      if (initial) yaw = desired;
      else yaw += wrap(desired - yaw) * Math.min(1, dt * 6.231);
      person.rotation.y = yaw;
      const speed = engage ? 0 : Math.hypot(u1 * span, u2 * 0.321) * rate * (1 - pause);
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
      boot = 0x49332a;
    const id = delivery.ward;
    const coat = delivery.coat ?? Art.patrol.coats[id] ?? [0x6a3640, 0x365c56, 0x865134, 0x563956][index % 4],
      linen = 0xd7ae7d;
    const hair = [0x502a1e, 0x261613, 0x1f1618][id] ?? [0x632f1d, 0x231b17, 0xa57b47, 0x663628][index % 4];
    const skin = Art.complexion(
      [0xcd845a, 0xe3a06f, 0x975134][id] ?? [0xecad78, 0x9c6342, 0xe9a873, 0xb3734c][index % 4],
    );
    const shine = [0xae7954, 0x68412b, 0x4d3027][id] ?? 0x996043;
    const skull = [0, 2, 1][id] ?? [1, 5, 4, 5][index % 4];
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
    f.rod(skin, 0, 1.267, 0, 0.145, 0.208, 0.153);
    if (id != null) Art.patrol.uniform(f, id, delivery.level);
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
      f.beam(boot, [d * 0.131, 1.236, 0.093], [d * 0.118, 1.094, 0.196], 0.038);
      legs.push(Art.neighbor.leg(skull, d, g));
      const arm = new Form();
      arm.beam(coat, [0, 0, 0], [0.053 * d, -0.279, 0.007], 0.149, 0.153, true);
      arm.rock(coat, 0, -0.028, 0, 0.203, 0.216, 0.22);
      arm.beam(linen, [0.054 * d, -0.269, 0.003], [d * 0.022, -0.348, 0.284], 0.127, 0.122, true);
      arm.rod(boot, 0.053 * d, -0.247, 0.016, 0.169, 0.056, 0.169);
      arm.rod(Art.alloy(0xba905c), 0.053 * d, -0.222, 0.016, 0.174, 0.014, 0.174);
      arm.beam(boot, [d * 0.028, -0.335, 0.207], [d * 0.025, -0.36, 0.31], 0.131, 0.114, true);
      arm.rock(boot, d * 0.025, -0.332, 0.319, 0.119, 0.091, 0.138);
      for (let j = 0; j < 4; j++) {
        const z = 0.284 + 0.027 * j;
        arm.beam(boot, [d * 0.056, -0.337, z], [d * 0.071, -0.397, z], 0.026, 0.023, true);
        arm.beam(boot, [d * 0.071, -0.397, z], [d * 0.027, -0.411, z], 0.024, 0.021, true);
      }
      arm.rock(boot, -0.01 * d, -0.358, 0.363, 0.049, 0.056, 0.078);
      arms.push(mount(g, arm, 0.208 * d, 1.151, 0));
    }
    const body = mount(g, f);
    const head = mount(
      body,
      Art.neighbor.face(skull, [skin, hair, shine, coat, 0xe4b571, 0xb98246, 0x533422], id),
      0,
      1.458,
      -0.024,
    );
    g.add(Art.shadow(1.044, 0.822, 0.89));
    const move = Art.traffic.journey(g, delivery, index);
    const skinning = Art.articulate(g, false);
    g.userData.delivery = delivery;
    let paused = 0,
      previous = 0;
    g.userData.walk = (time, visitor) => {
      const held = id != null && visitor?.inspect === g;
      if (time < previous) paused = 0;
      if (held) paused += Math.max(0, time - previous);
      previous = time;
      const step = move(time - paused) * (held ? 0 : 1);
      body.position.y = 0.033 * Math.abs(step);
      body.rotation.y = 0.076 * step;
      body.rotation.x = 0.042;
      const offset = held
        ? wrap(Math.atan2(visitor.x - g.position.x, visitor.z - g.position.z) - g.rotation.y)
        : 0;
      head.rotation.y =
        (held ? Math.min(0.97, Math.max(-0.97, offset)) : 0.122 * Math.sin(time * 1.257 + index)) -
        0.038 * step;
      head.rotation.x = held ? -0.138 + 0.078 * Math.sin(time * 2.343) : -0.022 + step * 0.037;
      body.rotation.y += 0.169 * head.rotation.y;
      g.userData.champion = held;
      for (let k = 0; k < 2; k++) {
        const direction = k ? 1 : -1,
          bend = direction * (held ? 0 : g.userData.knee);
        legs[k].thigh.rotation.x = -direction * 0.451 * step - 0.266 * Math.max(0, bend);
        legs[k].boot.rotation.x = 0.564 * Math.max(0, bend) + 0.069 * Math.abs(step);
        arms[k].rotation.x = -direction * 0.021 * step;
      }
      skinning();
    };
    g.userData.walk(0);
    return g;
  }
  function residents(game, previous) {
    const people = new T.Group();
    // Housing and festivals can change at midnight. Reparent the existing
    // neighbors so the person being addressed never jumps to an old position.
    for (let i = 0; i < locations.length; i++) {
      if (!FrostNeighbors.known(game.s, i)) continue;
      const neighbor = previous?.children.find((o) => o.userData.neighbor === i);
      const person = neighbor || resident(i);
      Art.seasonal?.dress(person, game.s.civic);
      people.add(person);
    }
    // Midnight can change routes and warnings even when no facades change.
    // Retain matching actors, including the one a visitor is inspecting.
    people.userData.refresh = () => {
      const stale = new Map(
        people.children.filter((p) => p.userData.route).map((p) => [p.userData.route, p]),
      );
      let changed = false;
      function keep(key, build) {
        if (stale.delete(key)) return;
        const actor = build();
        actor.userData.route = key;
        people.add(actor);
        changed = true;
      }
      if (game.s.civic.open) {
        const city = FrostCivic.inspect(game.s);
        const limit = Art.software ? 4 : Art.detail === "fine" ? 12 : 8;
        city.carriers
          .slice(0, limit)
          .forEach((delivery, j) =>
            keep([j, delivery.kind, ...delivery.nodes].join("/"), () => porter(delivery, j)),
          );
        if (city.patrol) {
          for (const route of city.patrol.patrols) {
            const ward = route.id;
            keep("patrol/" + JSON.stringify(route), () =>
              porter({ ...route, ward, kind: "patrol" }, [12, 15, 17][ward]),
            );
          }
          for (const { b, site } of city.patrol.risk) {
            const id = Art.patrol.warning(b);
            if (id < 0) continue;
            const closed = FrostWatch.closed(b);
            keep(["alert", site, id, closed].join("/"), () => Art.patrol.notice(site, id, closed));
          }
        }
      }
      for (const old of stale.values()) Art.release(old);
      return changed || !!stale.size;
    };
    people.userData.refresh();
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
        if (!visitor?.inspect || person === visitor.inspect || !person.visible || data.notice) continue;
        // During a crew inspection, cut away any passers-by between the
        // visitor and the cart. Everyone keeps walking on their own clock.
        const target = visitor.inspect;
        const X = target.position.x + Math.sin(target.rotation.y) * 0.588 - visitor.x;
        const Z = target.position.z + Math.cos(target.rotation.y) * 0.588 - visitor.z;
        const x = p.x + dx - visitor.x,
          z = p.z + dz - visitor.z;
        const u = Math.min(1, Math.max(0, (x * X + z * Z) / (X * X + Z * Z || 1)));
        if (Math.hypot(x - X * u, z - Z * u) < (data.delivery ? 1.623 : 1.132)) person.visible = false;
      }
    };
    return people;
  }
  return Object.assign(residents, { porter });
})();
