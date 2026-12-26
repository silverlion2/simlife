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
  // Only G and J give the subject right of way. A passer-by already
  // crossing the shot keeps moving until clear. Approaching carts and
  // pedestrians can instead see the obstruction before reaching it.
  function footprint(person) {
    const { x, z } = person.position;
    const span = person.userData.delivery ? 1.177 : 0;
    const yaw = person.rotation.y;
    return { x, z, x1: x + span * Math.sin(yaw), z1: z + span * Math.cos(yaw), span };
  }
  function overlap(a, b) {
    // Sample the shafts as well as the two ends. This also catches a
    // right-angle crossing with the driver's body clear of both axles.
    const clearance = a.span && b.span ? 1.175 : a.span || b.span ? 1.015 : 0.798;
    for (let i = 0; i <= (a.span ? 2 : 0); i++) {
      const x = a.x + (a.x1 - a.x) * i * 0.5;
      const z = a.z + (a.z1 - a.z) * i * 0.5;
      for (let j = 0; j <= (b.span ? 2 : 0); j++) {
        const dx = b.x + (b.x1 - b.x) * j * 0.5 - x;
        const dz = b.z + (b.z1 - b.z) * j * 0.5 - z;
        if (dx * dx + dz * dz < clearance * clearance) return true;
      }
    }
    return false;
  }
  function courtesy(person, preview, cart) {
    const probe = { span: cart ? 1.177 : 0 };
    const u = person.userData;
    let pace = 1;
    return (line, stamp, dt) => {
      const subject = line?.subject;
      if (person === subject) {
        u.crossing = u.waiting = false;
        pace = 1;
        return pace;
      }
      if (!line && pace === 1) {
        if (u.crossing) u.crossing = false;
        return pace;
      }
      let desired = 1;
      u.crossing = u.waiting = false;
      if (line) {
        const dx = person.position.x - subject.position.x;
        const dz = person.position.z - subject.position.z;
        if (dx * dx + dz * dz < 7.2 * 7.2) {
          preview(stamp, probe);
          u.crossing = overlap(probe, line.focus) || line.queue.some((other) => overlap(probe, other));
          if (!u.crossing) {
            // The first occupied sample sets a speed ceiling. At the final
            // sample the axle has already stopped, even at a 180 ms frame.
            for (let i = 1; i <= 5; i++) {
              preview(stamp + i * 0.131, probe);
              if (overlap(probe, line.focus) || line.queue.some((other) => overlap(probe, other))) {
                desired = (i - 1) * 0.2;
                break;
              }
            }
          }
        }
      }
      pace = Math.min(desired, pace + 2.86 * dt);
      if (line && desired <= 0.2) {
        u.waiting = true;
        line.queue.push(footprint(person));
      }
      return pace;
    };
  }
  function resident(i) {
    const person = Art.neighbor(i, undefined, false, !!Art.streetcraft),
      u = person.userData;
    const [x, z, span] = locations[i],
      sign = x < 0 ? -1 : 1;
    let local = 0,
      phase = 0,
      yaw = 0,
      last = -1,
      greet = 0,
      duration = 0,
      stride = 0;
    const rate = 0.636 + i * 0.022,
      phase0 = [0, 2.17, 1.52, 1.417, 0.665, 4.62][i];
    const defer = courtesy(
      person,
      (clock, next) => {
        const angle = clock * rate + phase0;
        next.x1 = next.x = x + 0.321 * sign * Math.cos(angle);
        next.z1 = next.z = z + span * Math.sin(angle);
      },
      false,
    );
    u.walk = (t, visitor, elapsed, line) => {
      const dt = elapsed ?? Math.min(0.17, Math.max(0, t - last));
      const initial = last < 0;
      last = t;
      const distance = visitor
        ? Math.hypot(visitor.x - person.position.x, visitor.z - person.position.z)
        : Infinity;
      // When the lens visits the resident's lamp the two speakers have
      // not walked away. Keep their feet and heading at the exchange.
      const speaking = visitor?.portrait && visitor.actor === person;
      const engage =
        speaking ||
        (visitor &&
          (!line || line.subject === person) &&
          distance < 3.36 &&
          (!visitor.interest || visitor.interest.neighbor === i || distance < 2.42));
      // Take turns cheering at the streamers rather than stopping the
      // whole street at once. The visitor and conversations take priority.
      const beat = (t + i * 4.417) % 15.673;
      const cheer = u.festival && !engage && !u.speak ? Math.max(0, 1 - Math.abs(beat - 1.414) / 1.367) : 0;
      const pause = Math.min(1, cheer * 1.729);
      const wave = cheer * (0.838 + 0.162 * Math.sin(beat * 7.821));
      const proceed = (1 - pause) * defer(line, local, dt);
      if (!engage) local += dt * proceed;
      const angle = rate * local + phase0;
      const u1 = Math.cos(angle),
        u2 = Math.sin(angle);
      person.position.set(x + 0.321 * sign * u1, 0.021, z + span * u2);
      const walkYaw = Math.atan2(-sign * u2 * 0.321, span * u1);
      const face = visitor
        ? Math.atan2(visitor.x - person.position.x, visitor.z - person.position.z)
        : walkYaw;
      const desired = speaking
        ? (visitor.heading ?? face)
        : engage
          ? face
          : walkYaw + wrap(-sign * 1.295 - walkYaw) * pause;
      // A visitor can arrive directly behind a walker. Rotate the shoulders
      // over two short steps before raising a hand, even on a slow frame.
      const reach = 5.92 * dt;
      const spin = Math.max(-reach, Math.min(reach, wrap(desired - yaw) * (1 - Math.exp(-8.7 * dt))));
      yaw = initial ? desired : yaw + spin;
      person.rotation.y = yaw;
      const remaining = wrap(desired - yaw);
      const facing = Math.abs(remaining) < 1.234;
      if (!engage) duration = 0;
      else if (facing) duration += dt;
      const greeting = engage && facing && duration < 1.458 && distance > 0.86;
      greet += (Math.max(Number(!!greeting), wave) - greet) * Math.min(1, dt * 5.78);
      const speed = engage ? 0 : Math.hypot(u1 * span, u2 * 0.321) * rate * proceed;
      u.champion = distance < 5.67;
      const pivot = engage && !visitor.steady && dt > 0 ? Math.min(0.39, (Math.abs(spin) * 0.087) / dt) : 0;
      const swing = speed ? Math.min(1, 0.267 + speed * 0.733) : pivot;
      stride += (swing - stride) * (initial ? 1 : Math.min(1, 9.18 * dt));
      if (speed)
        phase +=
          (speed * dt * 2 * pi) /
          (1.094 * person.scale.y * Art.neighbor.stepReach[i] * Math.max(0.29, stride));
      else if (pivot) phase += Math.abs(spin) * 1.937;
      const actor = Art.streetcraft?.resident(person, visitor, u.calendar) || u;
      if (speaking) return; // The close camera already posed the visible body.
      actor.stride(t, phase + pi / 2, stride, Math.max(-0.93, Math.min(0.93, remaining)), greet);
    };
    u.walk(0, null, 0);
    return person;
  }
  function driverSleeve(g, body, d, skull, coat, boot, linen, id) {
    const { cut, cuts, shoulder } = Art.neighbor;
    const upper = new Form(),
      forearm = new Form(),
      palm = new Form();
    upper.turn(
      coat,
      0,
      0,
      0,
      [
        [-0.298, 0.064],
        [-0.182, 0.076],
        [-0.037, 0.091],
        [0.024, 0.089],
        [0.064, 0.068],
        [0.081, 0.035],
        [0.084, 0],
      ],
      1,
      8,
    );
    if (id === 0 || id === 2) {
      upper.turn(
        id === 0 ? Art.lacquer(0x672919) : Art.links(0x547079),
        0,
        0,
        0,
        [
          [-0.042, 0.104],
          [0.014, 0.1],
          [0.069, 0.074],
          [0.086, 0.047],
          [0.094, 0],
        ],
        1.02,
        10,
      );
      upper.turn(
        Art.alloy(0xb79054),
        0,
        0,
        0,
        [
          [-0.052, 0.106],
          [-0.037, 0.109],
        ],
        1.02,
        10,
      );
    }
    upper.turn(
      Art.alloy(0xbc9258),
      0,
      0,
      0,
      [
        [-0.098, 0.094],
        [-0.084, 0.096],
      ],
      1.043,
      8,
    );
    upper.rod(boot, 0, -0.229, 0, 0.169, 0.051, 0.169);
    upper.rod(Art.alloy(0xb79054), 0, -0.21, 0, 0.174, 0.011, 0.174);
    forearm.turn(
      linen,
      0,
      0,
      0,
      [
        [-0.187, 0.051],
        [-0.064, 0.074],
        [0.017, 0.066],
        [0.059, 0.036],
        [0.069, 0],
      ],
      1,
      8,
    );
    forearm.turn(
      boot,
      0,
      0,
      0,
      [
        [-0.271, 0.048],
        [-0.202, 0.054],
        [-0.124, 0.07],
      ],
      1,
      8,
    );
    palm.rock(boot, 0, 0.027, 0, 0.104, 0.066, 0.13);
    for (let j = 0; j < 4; j++) {
      const z = -0.036 + 0.025 * j;
      palm.beam(boot, [0.027 * d, 0.028, z], [0.042 * d, -0.033, z], 0.024, 0.022, true);
      palm.beam(boot, [0.042 * d, -0.033, z], [0.003 * d, -0.048, z], 0.021, 0.019, true);
    }
    palm.rock(boot, -0.031 * d, 0.015, 0.035, 0.042, 0.042, 0.066);
    const glove = mount(g, palm, d * 0.234, 0.795, 0.251);
    if (Art.streetcraft) return Art.streetcraft.reach(g, d, skull, upper, forearm, glove);
    // Static model previews can omit the walking solver.
    const left = mount(body, cut(upper, 0.78, 1.18), d * cuts[skull][0], shoulder(skull, true), 0);
    const right = mount(left, cut(forearm, 0.805, 1.094), 0, -0.315, 0);
    right.rotation.x = -0.817;
    return null;
  }
  function porter(delivery, index) {
    const g = new T.Group(),
      f = new Form(),
      boot = Art.hide(0x473027);
    const id = delivery.ward;
    const coat = delivery.coat ?? Art.patrol.coats[id] ?? [0x532c34, 0x314744, 0x644531, 0x433248][index % 4],
      linen = 0xb5956f;
    const hair = [0x502a1e, 0x261613, 0x1f1618][id] ?? [0x632f1d, 0x231b17, 0xa57b47, 0x663628][index % 4];
    const skin = Art.complexion(
      [0xcd845a, 0xe3a06f, 0x975134][id] ?? [0xcb895e, 0x935739, 0xc98662, 0xa96046][index % 4],
    );
    const shine = [0xae7954, 0x68412b, 0x4d3027][id] ?? 0x996043;
    const skull = [0, 2, 1][id] ?? [1, 5, 4, 5][index % 4];
    const palette = [skin, hair, shine, coat, 0xe4b571, 0xb98246, 0x533422];
    const brass = Art.alloy(0xbf9655),
      rim = Art.hide(0x815037);
    const hem = id === 1 ? 0.527 : id === 2 ? 0.536 : 0.584;
    const fabric = Art.pelt(coat);
    f.turn(
      fabric,
      0,
      0,
      0,
      [
        [hem, 0.247],
        [hem + 0.044, 0.252],
        [0.679, 0.223],
        [0.784, 0.198],
        [0.884, 0.181],
        [0.94, 0.201],
        [1.057, 0.236],
        [1.165, 0.252],
        [1.203, 0.219],
        [1.247, 0.114],
      ],
      0.757,
      12,
    );
    if (id === 2) {
      f.turn(
        rim,
        0,
        0,
        0,
        [
          [hem, 0.252],
          [0.582, 0.254],
          [0.764, 0.228],
          [0.835, 0.191],
        ],
        0.794,
        12,
      );
      f.box(boot, 0.009, 0.698, 0.191, 0.165, 0.132, 0.036);
      for (let j = 0; j < 3; j++)
        f.beam(
          j ? Art.alloy(0x787672) : brass,
          [0.009 + 0.037 * (j - 1), 0.721, 0.212],
          [0.009 + 0.056 * (j - 1), 0.863, 0.188],
          0.02,
        );
      f.box(rim, 0.009, 0.716, 0.216, 0.157, 0.073, 0.02);
    }
    f.turn(
      brass,
      0,
      0,
      0,
      [
        [hem + 0.019, 0.257],
        [hem + 0.034, 0.256],
      ],
      id === 2 ? 0.807 : 0.77,
      12,
    );
    f.rod(skin, 0, 1.275, 0, 0.157, 0.236, 0.149);
    f.turn(
      fabric,
      0,
      0,
      0,
      [
        [1.179, 0.206],
        [1.224, 0.165],
        [1.252, 0.148],
        [1.294, 0.113],
        [1.285, 0.084],
      ],
      0.852,
      12,
    );
    f.turn(
      brass,
      0,
      0,
      0,
      [
        [1.26, 0.149],
        [1.273, 0.14],
      ],
      0.84,
      12,
    );
    Art.patrol.uniform(f, id, delivery.level);
    f.turn(
      boot,
      0,
      0,
      0,
      [
        [0.818, 0.199],
        [0.9, 0.19],
      ],
      0.921,
      12,
    );
    f.turn(
      rim,
      0,
      0,
      0,
      [
        [0.821, 0.201],
        [0.837, 0.2],
      ],
      0.925,
      12,
    );
    f.box(brass, 0, 0.856, 0.18, 0.104, 0.071, 0.022);
    f.box(boot, 0, 0.856, 0.193, 0.076, 0.044, 0.009);
    f.box(brass, 0, 0.856, 0.201, 0.038, 0.009, 0.011);
    for (const d of [-1, 1]) {
      f.box(boot, d * 0.187, 0.801, 0.052, 0.089, 0.163, 0.158, 0.031, 0.09 * d, -d * 0.081);
      f.box(rim, d * 0.226, 0.818, 0.054, 0.027, 0.088, 0.159, 0.031, 0.073 * d, -d * 0.122);
      f.rock(brass, d * 0.242, 0.798, 0.056, 0.017, 0.026, 0.028);
      if (id !== 2)
        for (let j = 0; j < 2; j++) {
          const a = d * (0.464 + j * 0.612);
          f.sweep(
            j ? fabric : 0x906441,
            [
              [0.248 * Math.sin(a), hem + 0.056, 0.197 * Math.cos(a), 0.012],
              [0.217 * Math.sin(a), 0.725, 0.164 * Math.cos(a), 0.013],
              [0.185 * Math.sin(a), 0.828, 0.135 * Math.cos(a), 0.003],
            ],
            4,
          );
        }
    }
    if (id != null) {
      // The roll or medicine bag seen from behind is the same size
      // and rides at the same height on the close driver.
      f.box(Art.hide([0x8d3522, 0x5a765b, 0x3b5571][id]), 0, 1.001, -0.202, 0.346, 0.297, 0.145, 0.049);
      f.box(rim, 0, 1.074, -0.267, 0.354, 0.121, 0.069, 0.094);
      for (const d of [-1, 1]) {
        f.box(boot, d * 0.104, 0.997, -0.303, 0.034, 0.254, 0.032);
        f.box(brass, d * 0.104, 0.986, -0.324, 0.046, 0.049, 0.012);
      }
      if (id === 0) f.rod(0xb39066, 0, 1.203, -0.213, 0.131, 0.358, 0.131, 0, 0, pi / 2);
    }
    const feet = Art.streetcraft?.walker(g, -1, true);
    const legs = [],
      arms = [];
    for (const d of [-1, 1]) {
      if (!feet) legs.push(Art.neighbor.leg(skull, d, g)); // Full games use the planted stride solver.
    }
    const body = mount(g, Art.neighbor.fit(f, skull, true));
    for (const d of [-1, 1]) arms.push(driverSleeve(g, body, d, skull, coat, boot, linen, id));
    const parts = Art.neighbor.traits();
    const portrait = Art.neighbor.face(skull, palette, id, parts);
    Art.streetcraft?.hat(portrait, id, palette, true);
    const head = mount(body, portrait);
    Art.neighbor.placeHead(head, skull, true);
    const eyes = mount(head, parts.eyes),
      chin = mount(head, parts.chin),
      mouth = mount(head, parts.mouth),
      brows = mount(head, parts.brows);
    const face = Art.visage.expressions(head, eyes, chin, mouth);
    g.userData.gaze = head.position.y + 0.023;
    g.add(Art.shadow(1.044, 0.822, 0.89));
    const move = Art.traffic.journey(g, delivery, index);
    const defer = courtesy(g, move, true);
    const skinning = Art.articulate(g, false);
    const cloth = feet && Art.streetcraft.drape(g, body, feet.legs);
    g.userData.delivery = delivery;
    g.userData.worker = {
      delivery,
      index,
      skull,
      palette,
    };
    eyes.name = "worker-eyes";
    let paused = 0,
      previous = 0;
    // J cuts to a waiting crew. If that point is behind a built facade,
    // sample further along this same visual route. Keep the chosen offset
    // when leaving so the driver continues exactly where they stopped.
    if (id != null)
      g.userData.inspection = () => {
        const base = previous - paused;
        return (seconds) => {
          paused = previous - base - seconds;
          move(base + seconds);
        };
      };
    g.userData.walk = (time, visitor, elapsed, line) => {
      const held = id != null && visitor?.inspect === g;
      if (time < previous) paused = 0;
      const dt = Math.max(0, time - previous);
      const rate = defer(line, previous - paused, dt);
      if (held || rate < 1) paused += dt * (held ? 1 : 1 - rate);
      previous = time;
      const step = move(time - paused) * (held ? 0 : rate);
      if (rate < 1) {
        g.userData.haul.pace *= rate;
        g.userData.knee *= rate;
      }
      body.position.y = 0.015 + 0.018 * Math.abs(step);
      body.rotation.y = 0.076 * step;
      body.rotation.x = 0.042;
      const offset = held
        ? wrap(Math.atan2(visitor.x - g.position.x, visitor.z - g.position.z) - g.rotation.y)
        : 0;
      // A southern cart may have to wait several seconds for a turn.
      // Keep the crew looking around while wheel and foot travel pause.
      const gesture = g.userData.haul.gestureTime ?? time;
      if (Art.streetcraft?.work(g, visitor, gesture, held, offset)) return;
      const slit = Art.visage.crewBlink(eyes, skull, gesture, index, visitor?.steady && held);
      brows.position.y = -0.0021 * (1 - slit);
      face?.(Math.min(1, (1 - slit) / 0.924), 0, 0);
      head.rotation.y =
        (held ? Math.min(0.97, Math.max(-0.97, offset)) : 0.122 * Math.sin(gesture * 1.257 + index)) -
        0.038 * step;
      head.rotation.x = held ? -0.138 + 0.078 * Math.sin(gesture * 2.343) : -0.022 + step * 0.037;
      body.rotation.y += 0.169 * head.rotation.y;
      g.userData.champion = held;
      const motion = g.userData.haul;
      feet?.(body, motion.phase + pi / 2, held ? 0 : motion.pace, motion.pivot);
      body.updateMatrix();
      for (let k = 0; k < 2; k++) {
        const direction = k ? 1 : -1,
          bend = direction * (held ? 0 : g.userData.knee);
        if (!feet) {
          legs[k].thigh.rotation.x = -direction * 0.451 * step - 0.266 * Math.max(0, bend);
          legs[k].boot.rotation.x = 0.564 * Math.max(0, bend) + 0.069 * Math.abs(step);
        }
        arms[k]?.move(body.matrix, null);
      }
      cloth?.();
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
      person.userData.calendar = game.s.civic;
      Art.seasonal?.dress(person, game.s.civic);
      people.add(person);
      if (person.userData.approach) (people.userData.studies ??= []).push(person);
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
      if (stale.size) Art.streetcraft?.prune(people);
      return changed || !!stale.size;
    };
    people.userData.refresh();
    people.userData.walk = (t, visitor = null, dt = undefined) => {
      const study = Art.streetcraft?.focus(people, visitor);
      const target = visitor?.inspect ?? visitor?.visiting;
      const driver = !!target?.userData.delivery;
      const line =
        target?.parent === people && !visitor.portrait
          ? { subject: target, focus: footprint(target), queue: [] }
          : null;
      // Evaluate the inner lane first, including any stopped trolley. The
      // renderer and next G shortcut retain the original resident order.
      const order = line
        ? people.children
            .slice()
            .sort(
              (a, b) =>
                a.position.distanceToSquared(target.position) - b.position.distanceToSquared(target.position),
            )
        : people.children;
      for (const person of order) {
        person.userData.study = person === study;
        person.userData.walk(t, visitor, dt, line);
        const p = person.position,
          data = person.userData;
        // Let a trolley pass by, even on the narrowest street. Keep the
        // moving actors out of the first-person near plane.
        const dz = data.delivery ? Math.cos(person.rotation.y) * 0.63 : 0;
        const dx = data.delivery ? Math.sin(person.rotation.y) * 0.63 : 0;
        person.visible =
          !data.crossing &&
          (!visitor ||
            Math.hypot(p.x + dx - visitor.x, p.z + dz - visitor.z) > (data.delivery ? 0.985 : 0.436));
        if (target?.parent !== people || person === target || !person.visible || data.notice) continue;
        // J frames the driver and their cart. G frames just the resident.
        // A passing delivery should neither hide a face nor steal E. Keep
        // following the service path even while hidden behind this cut.
        const X = target.position.x + (driver ? Math.sin(target.rotation.y) * 0.588 : 0) - visitor.x;
        const Z = target.position.z + (driver ? Math.cos(target.rotation.y) * 0.588 : 0) - visitor.z;
        const x = p.x + dx - visitor.x,
          z = p.z + dz - visitor.z;
        const u = Math.min(1, Math.max(0, (x * X + z * Z) / (X * X + Z * Z || 1)));
        const gap = driver ? (data.delivery ? 1.623 : 1.132) : data.delivery ? 1.37 : 0.738;
        if (Math.hypot(x - X * u, z - Z * u) < gap) person.visible = false;
      }
    };
    return people;
  }
  return Object.assign(residents, { porter });
})();
