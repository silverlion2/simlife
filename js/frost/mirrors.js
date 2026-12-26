"use strict";
// Mirror Hall keepsakes. A belt hanger, two free links, a casting and a
// weighted drop. Parts are built in the same units in the display case and
// on the knight. The cast face points along local +Z, away from the cloak.
Art.mirrors = (() => {
  const { T, Form, alloy, lacquer, chased, lit, pi, tau } = Art;
  const { leaf, mount } = Art.craft;
  const { sin, cos, abs, max, min, hypot } = Math;
  const sides = [-1, 1];
  const rim = [0, 0x79ffd0, 0xff9b61, 0x89dfff, 0xffdc89];
  const dark = alloy(0x292635);
  const gold = alloy(0xf9c374);
  const silver = alloy(0xe6f0fc);
  const accent = [
    null,
    [0x91703b, 0xffdfa2, 0x0e4a49, 0x49d6ac, 0xbaffdd],
    [0x9e4129, 0xffb66a, 0x501923, 0xff6428, 0xffdc83],
    [0x647694, 0xe6faff, 0x1b4169, 0x5cbdfc, 0xd3ffff],
    [0xaa652b, 0xffda83, 0x39204c, 0xb19ffd, 0xffebb0],
  ];
  const tone = accent.map((a) => a && ({
    base: chased(a[0]), trim: alloy(a[1]), well: lacquer(a[2]), glass: lacquer(a[3]), fire: lit(a[4]),
  }));
  const polar = (a, r, z) => [cos(a) * r, sin(a) * r, z];
  const at = (a, r, x, y, z) => [x + cos(a) * r, y + sin(a) * r, z];

  // Cut a raised bevel into both lips of a hollow metal ring. In profile
  // the back is a continuous band, even when viewed between the spokes.
  function band(f, metal, r, w, z, h, n) {
    const l = r - w,
      b = min(w * 0.225, h * 0.483);
    f.turn(metal, 0, 0, 0, [
      [z - h, l], [z - h, r - b], [z - h + b, r],
      [z + h - b, r], [z + h, r - b], [z + h, l + b],
      [z + h - b, l], [z - h, l],
    ], 1, n, pi / 2);
  }

  // The silver bezel, coloured pavilion and polished table have
  // separate normals. Only the internal glint is self-lit.
  function stone(f, p, x, y, z, r, h, n = 8, a = 0) {
    const jewel = (k, radius, depth) => at(a + k * tau / n * Math.sign(h), radius * r, x, y, z + h * depth);
    const crown = [x, y, z + h];
    const rear = [x, y, z - 0.63 * h];
    for (let i = 0; i < n; i++) {
      const w = jewel(i, 1, 0),
        v = jewel(i + 1, 1, 0),
        s = jewel(i, 0.817, 0.259),
        t = jewel(i + 1, 0.817, 0.259),
        u = jewel(i + 0.5, 0.508, 0.731),
        j = jewel(i + 1.5, 0.508, 0.731);
      f.face(i % 2 ? p.base : dark, [rear, v, w]);
      f.face(p.trim, [w, v, t, s], undefined, [0.68, 0.67, 1, 1]);
      f.face(i % 3 ? p.well : p.glass, [s, t, u]);
      f.face(i % 2 ? p.glass : p.well, [u, t, j], undefined, [1, 0.676, 1]);
      f.face(i === 1 ? p.fire : p.glass, [u, j, crown]);
    }
  }

  function clasp(f, p, fine) {
    // A dark leather mount is held by two rivets. The broad box loop on
    // the reverse receives the tabs of the support strap.
    const tab = Art.hide(0x5e3728);
    f.box(tab, 0, 0.002, -0.012, 0.094, 0.036, 0.019);
    for (const d of sides) {
      f.hoop(p.base, 0.039 * d, 0.003, -0.011, 0.018, 0.004, 0, 0, 0, fine ? 14 : 8);
      leaf(f, p.base, p.trim, [-0.005 * d, -0.008, 0], [d * 0.061, 0.016, 0], 0.016, null, 0.69);
      stone(f, p, 0.036 * d, 0.007, 0.009, 0.009, 0.006, 5);
      if (fine) {
        f.box(dark, 0.036 * d, 0.003, -0.021, 0.015, 0.021, 0.003);
        f.rock(p.trim, 0.036 * d, 0.003, -0.024, 0.009, 0.009, 0.005);
        for (let j = 0; j < 4; j++) {
          const x = d * (0.006 + 0.006 * j);
          f.beam(p.trim, [x, 0.014, -0.022], [x + 0.002 * d, 0.018, -0.022], 0.0013);
        }
      }
    }
    f.hoop(p.trim, 0, -0.018, 0.008, 0.014, 0.0046, 0, 0.073, 0, fine ? 20 : 10);
    stone(f, p, 0, 0.003, 0.008, 0.022, 0.014, 6, pi / 2);
  }

  function stoneDrop(f, p, size) {
    leaf(f, p.base, p.trim, [0, 0, 0], [0, -0.06 * size, 0], 0.018 * size, null, 0.437);
    for (const d of sides)
      stone(f, p, 0, -0.024 * size, d * 0.01 * size, 0.012 * size, d * 0.007 * size, 5, -pi / 2);
  }

  // A many-faceted stone hangs in a pair of gilded antlers. Their ledges
  // are wrapped at the roots, with birch-white tips above the tines.
  function antlers(f, p, fine) {
    const ivory = Art.horn(0xffefc7);
    band(f, p.base, 0.048, 0.011, 0, 0.012, fine ? 28 : 14);
    stone(f, p, 0, 0, 0.011, 0.043, 0.024, 9, pi / 2);
    stone(f, p, 0, 0, -0.011, 0.036, -0.012, 7, pi / 2);
    leaf(f, p.base, p.trim, [0, 0.035, 0], [0, 0.114, 0], 0.015, p.glass, 0.34);
    for (const d of sides) {
      const branch = (paint, points, n = 7) => f.sweep(
        paint,
        points.map(([x, y, z, r]) => [d * x * 0.001, y * 0.001, z * 0.001, r * 0.001]),
        fine ? n + 2 : n,
      );
      branch(p.base, [
        [0, -85, 0, 14], [23, -61, -2, 15], [52, -36, -5, 14],
        [71, -2, -7, 12], [78, 29, -5, 10], [67, 53, 0, 8], [54, 68, 5, 6],
      ]);
      branch(p.trim, [
        [14, -68, 9, 4], [51, -35, 9, 4], [69, -1, 5, 3], [76, 28, 4, 2], [65, 53, 8, 1],
      ], 4);
      branch(ivory, [[56, 65, 4, 7], [44, 83, 7, 5], [45, 109, 3, 0.5]]);
      branch(p.base, [
        [70, 3, -6, 10], [98, 19, -3, 9], [112, 40, 0, 7], [116, 58, 1, 5],
      ]);
      branch(ivory, [[115, 54, 1, 6], [117, 69, 1, 3.5], [113, 83, -3, 0.5]]);
      branch(p.trim, [[81, 16, 0, 7], [95, 46, 3, 5], [91, 74, 1, 0.5]]);
      branch(ivory, [[74, 28, 0, 8], [55, 39, 6, 5], [40, 60, 7, 0.5]]);
      branch(p.trim, [[52, -37, -4, 9], [82, -28, 0, 6], [107, -8, 3, 0.5]]);
      branch(p.glass, [[65, -48, 0, 3.7], [84, -46, 4, 5], [99, -36, 1, 0.5]], 5);
      leaf(f, p.well, p.glass, [d * 0.011, -0.066, 0], [d * 0.087, -0.053, 0], 0.016, p.trim);
      leaf(f, p.base, p.trim, [d * 0.031, 0.025, 0], [d * 0.073, 0.004, 0], 0.011);
      if (fine) {
        for (let j = 0; j < 3; j++) {
          const x = d * (0.021 + 0.006 * j);
          f.hoop(gold, x, -0.062 + 0.0055 * j, -0.002, 0.014, 0.0023, pi / 2, 0, -d * 0.79, 12);
        }
        stone(f, p, d * 0.077, 0.004, 0.008, 0.0087, 0.007, 5);
        branch(ivory, [[33, -61, 0, 5], [53, -79, 5, 4], [69, -82, 0, 0.3]], 5);
      }
    }
    leaf(f, p.well, p.glass, [0, -0.028, 0.013], [0, -0.092, 0.012], 0.017);
    return -0.088;
  }

  // A free bronze wheel is mounted in front of a fixed six-spoke
  // back. The teeth and the hotter inner vanes move as a single piece.
  function wheel(f, p, fine, moving) {
    const n = fine ? 48 : 24;
    const fire = Art.verdigris(0xbb583a);
    band(f, fire, 0.113, 0.024, -0.001, 0.012, n);
    band(f, p.trim, 0.111, 0.006, 0.011, 0.004, n);
    if (fine) band(f, gold, 0.094, 0.004, 0.011, 0.004, n);
    for (let i = 0; i < 12; i++) {
      const a = i * tau / 12;
      const [x, y, z] = polar(a, 0.099, 0.013);
      f.rock(p.trim, x, y, z, 0.009, 0.009, 0.012);
      if (fine) f.rock(p.base, x, y, -0.013, 0.012, 0.012, 0.011);
      f.box(p.base, ...polar(a, 0.115, 0), 0.015, 0.021, 0.016, 0, 0, a);
      if (i % 2 === 0) {
        leaf(f, fire, p.trim, polar(a, 0.013, -0.018), polar(a + 0.36, 0.099, -0.008), 0.014);
        leaf(moving, p.base, p.trim, polar(a, 0.01, 0), polar(a - 0.539, 0.081, 0), 0.02, p.glass);
        const tab = polar(a - 0.539, 0.073, 0);
        moving.box(p.trim, ...tab, 0.012, 0.024, 0.014, 0, 0, a - 0.539);
      }
      if (fine) {
        const shaft = a + tau / 24;
        leaf(f, p.well, p.glass, polar(shaft - 0.156, 0.099, 0.011), polar(shaft + 0.156, 0.099, 0.011), 0.005);
      }
    }
    band(moving, p.base, 0.08, 0.009, 0, 0.008, n);
    if (fine) moving.hoop(p.trim, 0, 0, 0.006, 0.072, 0.003, 0, 0, 0, n);
    f.rod(dark, 0, 0, 0, 0.054, 0.058, 0.054, pi / 2);
    stone(f, p, 0, 0, 0.028, 0.041, 0.019, 10);
    stone(f, p, 0, 0, -0.027, 0.029, -0.012, 6, pi / 2);
    return -0.12;
  }

  function frostStar(f, p, fine) {
    const n = fine ? 30 : 12;
    const frost = alloy(0x9ec9ef);
    // Each arm has a raised ridge, asymmetric reflected cuts and
    // divergent crystal branches. There is no flat snowflake decal.
    for (let i = 0; i < 6; i++) {
      const a = pi / 2 + (i * tau) / 6;
      const reach = i % 3 ? 0.133 : 0.117;
      leaf(f, frost, silver, polar(a, 0.018, -0.006), polar(a, reach, 0.002), 0.021);
      leaf(f, p.well, p.glass, polar(a, 0.031, 0.009), polar(a, reach * 0.92, 0.006), 0.01);
      const branch = (r, spread, z) => [
        cos(a) * r - sin(a) * spread, sin(a) * r + cos(a) * spread, z,
      ];
      for (const d of sides) {
        leaf(f, p.base, silver, branch(0.058, 0, 0), branch(0.093, d * 0.034, 0.003), 0.011);
        if (fine) {
          leaf(f, p.glass, frost, branch(0.077, 0, 0), branch(0.111, d * 0.024, 0.008), 0.006);
          f.rock(p.trim, ...branch(0.096, d * 0.034, 0.003), 0.008, 0.008, 0.012);
        }
      }
      const u = a + pi / 6;
      leaf(f, p.base, p.trim, polar(u, 0.031, -0.007), polar(u, 0.067, -0.01), 0.012);
      if (fine) leaf(f, p.well, p.glass, polar(u, 0.037, 0.004), polar(u, 0.062, 0), 0.007);
    }
    f.hoop(p.base, 0, 0, -0.008, 0.045, 0.007, 0, 0, 0, n);
    f.hoop(silver, 0, 0, 0.008, 0.038, 0.005, 0, 0, 0, n);
    stone(f, p, 0, 0, 0.014, 0.04, 0.022, 6, pi / 2);
    stone(f, p, 0, 0, -0.014, 0.035, -0.017, 6);
    return -0.114;
  }

  // The three lamp cups form one pierced coronet. Each lantern keeps the
  // metal, glass and light of the corresponding mirror gate.
  function crown(f, p, fine) {
    const rail = (y, width, z, paint) =>
      f.sweep(
        paint,
        Array.from({ length: fine ? 17 : 9 }, (_, i) => {
          const u = i / (fine ? 8 : 4) - 1;
          return [0.099 * u, y + 0.037 * u * u, z - 0.033 * u * u, width];
        }),
        fine ? 8 : 5,
      );
    rail(-0.081, 0.017, 0.005, p.base);
    rail(-0.082, 0.006, 0.022, p.trim);
    rail(-0.054, 0.009, 0.015, p.trim);
    if (fine) {
      rail(-0.083, 0.004, -0.011, gold);
      rail(-0.061, 0.004, -0.011, p.base);
    }
    for (const d of sides) {
      const side = (x, y, z) => [d * x, y, z];
      leaf(f, p.base, gold, side(0.021, -0.073, -0.002), side(0.137, 0.023, -0.035), 0.024);
      leaf(f, p.well, p.glass, side(0.042, -0.046, 0.007), side(0.13, 0.024, -0.024), 0.012);
      leaf(f, p.base, p.trim, side(0.044, -0.037, 0), side(0.04, 0.057, 0.009), 0.013);
      leaf(f, p.base, p.trim, side(0.034, -0.029, 0), side(0.089, 0.063, 0), 0.016);
      // Reverse spine joining the centre and outer lamps.
      leaf(f, p.base, p.trim, side(0.014, 0.02, -0.013), side(0.073, -0.008, -0.028), 0.009);
      leaf(f, p.base, p.trim, side(0, -0.071, -0.006), side(0.084, -0.005, -0.024), 0.013);
      if (fine) {
        f.sweep(p.trim, [
          [...side(0.038, 0.014, 0.005), 0.004],
          [...side(0.055, 0.052, 0.004), 0.005],
          [...side(0.05, 0.076, 0.002), 0.001],
        ], 6);
        stone(f, p, 0.068 * d, -0.053, -0.026, 0.014, -0.006, 5);
        for (let i = 1; i <= 5; i++) {
          const u = i / 5;
          stone(f, p, d * 0.094 * u, -0.065 + 0.033 * u * u, 0.02 - 0.033 * u * u, 0.006, 0.005, 5);
        }
      }
    }
    leaf(f, p.base, p.trim, [0, -0.119, 0.005], [0, 0.117, 0.005], 0.031, null, 0.27);
    stone(f, p, 0, -0.073, 0.033, 0.027, 0.012, 6, pi / 2);
    stone(f, p, 0, -0.039, -0.017, 0.026, -0.008, 7);
    for (let i = 1; i <= 3; i++) {
      const d = i - 2;
      const m = tone[i], x = d * 0.084,
        y = d ? 0.022 : 0.054,
        z = d ? -0.012 : 0.016,
        r = d ? 0.031 : 0.04;
      leaf(f, p.base, p.trim, [x, y - 0.059, z], [x + d * 0.017, y + 0.062, z], r * 1.025);
      f.hoop(p.trim, x, y, z, r, 0.005, 0, 0, 0, fine ? 20 : 10);
      stone(f, m, x, y, z + 0.016, r, 0.016, 7, pi / 2);
      stone(f, m, x, y, z - 0.016, r * 0.88, -0.011, 6);
      if (fine) {
        for (const sign of sides)
          f.rock(p.trim, x + sign * r, y, z + 0.007, 0.013, 0.013, 0.017);
      }
    }
    return -0.114;
  }

  function casting(id, fine) {
    const root = new T.Group(), p = tone[id];
    const holder = new Form(), links = new Form(), pendant = new Form(), weight = new Form(), gear = new Form();
    clasp(holder, p, fine);
    const clip = mount(root, holder);
    links.hoop(p.base, 0, -0.012, 0, 0.017, 0.0045, 0, pi / 2, 0, fine ? 20 : 9);
    links.hoop(p.trim, 0, -0.036, 0, 0.015, 0.004, 0, 0, 0, fine ? 18 : 9);
    const hinge = mount(clip, links, 0, -0.028, 0.008);
    const base = [null, antlers, wheel, frostStar, crown][id](pendant, p, fine, gear);
    // Folded tabs secure the rings to the casting at grazing angles.
    for (const d of sides) {
      const y = d > 0 ? 0.109 : base;
      pendant.box(p.base, 0, y - d * 0.002, 0, 0.019, 0.019, 0.022);
      for (const side of sides) {
        leaf(pendant, p.base, p.trim, [0, y + d * 0.006, 0.011 * side],
          [0, y - d * 0.023, 0.012 * side], 0.013);
        if (fine) pendant.rock(p.trim, 0, y - d * 0.006, 0.021 * side, 0.01, 0.009, 0.007);
      }
    }
    const size = [0, 1.17, 0.733, 0.826, 0.91][id];
    pendant.hoop(p.base, 0, base - 0.006, 0, 0.012, 0.004, 0, 0, 0, fine ? 16 : 9);
    const plate = mount(hinge, pendant, 0, -0.157);
    const rotor = id === 2 ? mount(plate, gear, 0, 0, 0.012) : null;
    stoneDrop(weight, p, size);
    weight.hoop(p.trim, 0, 0.003, 0, 0.01, 0.0032, 0, 1.463, 0, fine ? 14 : 7);
    const drop = mount(plate, weight, 0, base - 0.024);
    return { root, clip, hinge, plate, rotor, drop };
  }

  function tilt(rig, pitch, yaw, roll, sway, turns) {
    rig.hinge.rotation.set(pitch, yaw, roll, "YXZ");
    rig.drop.rotation.set(pitch * 0.27, -yaw * 0.524, sway, "YXZ");
    if (rig.rotor) rig.rotor.rotation.z = 0.319 + turns;
  }

  // The case and the trial on the knight use the same small impulse.
  // Ease back to the exact recorded resting pose at either endpoint.
  function flourish(rig, value, pitch = 0, yaw = 0, roll = 0, sway = 0, turns = 0) {
    const t = clamp(value, 0, 1);
    if (t === 0 || t === 1) {
      tilt(rig, pitch, yaw, roll, sway, turns);
      return;
    }
    const weight = sin(pi * t);
    tilt(
      rig,
      pitch - 0.215 * weight * weight,
      yaw + 0.312 * sin(tau * t) * weight,
      roll - 0.263 * sin(2 * tau * t) * weight,
      sway + 0.179 * sin(3 * tau * t) * weight,
      turns + tau * t * t * (3 - 2 * t),
    );
  }

  // Only a focused preview consumes Space. Retain rotation, zoom and
  // pan shortcuts, and release the old handlers when changing pieces.
  function rehearsal(view, canvas, worn) {
    const inspection = view.inspection;
    if (!inspection) return;
    const quiet = view.feedback === 0;
    const abort = new AbortController();
    const events = { capture: true, signal: abort.signal };
    const cue = document.createElement("span");
    canvas.classList.toggle("glass-fitting", worn);
    cue.setAttribute("role", "status");
    canvas.parentElement?.querySelector(".prism-case-top")?.append(cue);
    const description = canvas.getAttribute("aria-label");
    const label = description || "挂饰预览";
    const sample = (t) => worn ? { trialMantle: t } : { sample: t };
    let active = false, moving = false;
    function prompt(on) {
      active = on;
      const action = on ? "复位" : quiet ? "切换定格" : "试摇";
      cue.textContent = "双击或空格" + action;
      canvas.title = cue.textContent;
      canvas.setAttribute("aria-label", label + "，" + cue.textContent);
    }
    canvas.setAttribute("aria-keyshortcuts", "Space");
    prompt(false);
    function toggle() {
      if (moving || view.inspection !== inspection || !canvas.isConnected) return;
      prompt(!active);
      if (quiet || !active) {
        inspection.study(sample(active ? 0.366 : 0));
        return;
      }
      inspection.replay((t) => {
        if (t >= 1) prompt(false);
        return sample(t);
      }, 1.52);
    }
    const plain = (e) => !(e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || e.isComposing);
    canvas.addEventListener("keydown", (e) => {
      if (e.code !== "Space" || !plain(e)) return;
      e.stopPropagation();
      e.preventDefault();
      if (!e.repeat) toggle();
    }, events);
    canvas.addEventListener("dblclick", (e) => {
      if (e.button !== 0 || !plain(e)) return;
      e.preventDefault();
      toggle();
    }, events);
    canvas.addEventListener("pointerdown", () => {
      if (active && !quiet) toggle();
      moving = true;
    }, events);
    canvas.addEventListener("lostpointercapture", () => { moving = false; }, events);
    const dispose = inspection.onDispose;
    inspection.onDispose = () => {
      abort.abort();
      cue.remove();
      canvas.classList.remove("glass-fitting");
      canvas.removeAttribute("aria-keyshortcuts");
      canvas.removeAttribute("title");
      if (description) canvas.setAttribute("aria-label", description);
      else canvas.removeAttribute("aria-label");
      dispose?.();
    };
  }

  // Frame just the jewel, including the reverse and both suspension
  // points. This path also allows a player to inspect a locked prize.
  function study(id) {
    const rig = casting(id, true);
    const { root, clip } = rig;
    clip.position.set(0, 0.174, -0.006);
    const bake = Art.articulate(root, true);
    root.userData.pose = (unit) => {
      flourish(rig, unit?.sample ?? 0);
      bake();
    };
    root.userData.ornament = id;
    root.userData.pose();
    root.scale.setScalar(7.18);
    return root;
  }

  // The bow and polearm turn the torso well away from a swordsman's
  // stance. Measure the actual pendant, including fore/aft parallax,
  // before placing the camera. Reset still shows the complete figure.
  function crop(subject, center, camera) {
    const { ornament, mantle } = subject.userData;
    const point = ornament
      ? ornament.plate.getWorldPosition(new T.Vector3())
      : mantle.localToWorld(new T.Vector3(0.421, 0.842, -0.641));
    const angle = -Math.atan2(point.x, point.z) - 0.117;
    const depth = point.z * cos(angle) - point.x * sin(angle);
    const slope = (camera.position.y - center) / camera.position.z;
    const offset = (point.y - center - depth * slope) / hypot(1, slope);
    return { angle, offset: offset + 0.058, zoom: center > 1.4 ? 2.75 : 2.25 };
  }

  function preview(view, canvas, id, angle, onBack = false) {
    if (!Number.isInteger(id) || id < 0 || id >= tone.length || !canvas) return;
    const s = view.game.s;
    const worn = onBack || id === 0;
    const yaw = Number.isFinite(angle) ? angle : worn ? undefined : -0.211;
    if (worn) view.preview(canvas, null, s.equip, { ...s.tide, previewMantle: id }, yaw);
    else view.preview(canvas, { ornament: id }, s.equip, s.tide, yaw);
    if (id) rehearsal(view, canvas, worn);
  }
  // A brass keeper on each strap slides over the last fold. Test
  // the same triangles as the visible cloth near the hanging end.
  function crossing(cape) {
    const position = cape.geometry.attributes.position;
    const faces = cape.geometry.index.array, points = position.array;
    const ray = new T.Ray();
    const a = new T.Vector3(), b = a.clone(), c = a.clone(), hit = a.clone();
    return (start, direction, length) => {
      const run = min(0.159, length * 0.45);
      ray.origin.copy(start).addScaledVector(direction, length - run);
      ray.direction.copy(direction);
      hit.copy(start).addScaledVector(direction, length);
      const minX = min(ray.origin.x, hit.x);
      const maxY = max(ray.origin.y, hit.y);
      const maxZ = max(ray.origin.z, hit.z);
      let last = 0;
      for (let i = 0; i < faces.length; i += 3) {
        const x = faces[i] * 3, y = faces[i + 1] * 3, z = faces[i + 2] * 3;
        if (
          max(points[x], points[y], points[z]) < minX ||
          min(points[x + 1], points[y + 1], points[z + 1]) > maxY ||
          min(points[x + 2], points[y + 2], points[z + 2]) > maxZ
        ) continue;
        a.fromArray(points, x);
        b.fromArray(points, y);
        c.fromArray(points, z);
        if (!ray.intersectTriangle(a, b, c, false, hit)) continue;
        const depth = hit.sub(ray.origin).dot(direction);
        if (depth < run) last = max(last, depth);
      }
      return last > 0 ? clamp(run - last - 0.018, 0.032, 0.133) : 0.103;
    };
  }

  function keeper(root, p, fine) {
    const ring = new Form();
    for (const d of sides) {
      ring.box(p.base, 0, 0, 0.0125 * d, 0.049, 0.016, 0.0065);
      ring.box(p.trim, 0.025 * d, 0, 0, 0.008, 0.018, 0.034);
      if (fine) {
        ring.box(p.trim, 0, 0.007, 0.013 * d, 0.042, 0.004, 0.005);
        ring.rock(p.well, 0.025 * d, 0.009, 0, 0.008, 0.007, 0.014);
      }
    }
    return mount(root, ring);
  }

  // Suspend the weight from the rear buckle. A sharp reversal can
  // raise the long cloth over the belt. A pair of leather stays
  // bridges these folds beneath the clip.
  function harness(root, p, cape, fine) {
    const distance = crossing(cape);
    const buckle = new Form(), hide = Art.hide(0x47281f);
    const links = sides.map((d) => {
      const a = pi * 10 / 14 + d * 0.152;
      const tab = new T.Vector3(0.328 * sin(a), 1.104 + 0.023 * d, 0.272 * cos(a));
      buckle.box(hide, tab.x, tab.y, tab.z, 0.052, 0.077, 0.03, 0, a);
      buckle.rock(p.trim, tab.x, tab.y, tab.z - 0.014, 0.031, 0.044, 0.026);
      const belt = new Form();
      belt.box(hide, 0, 0.5, 0, 0.038, 1, 0.016);
      for (const sign of sides) belt.box(p.base, 0.019 * sign, 0.5, 0, 0.004, 1, 0.017);
      return {
        tab,
        strap: mount(root, belt, tab.x, tab.y, tab.z),
        lug: new T.Vector3(0.039 * d, 0.003, -0.017),
        loop: keeper(root, p, fine),
        offset: 0.103,
      };
    });
    mount(root, buckle);
    const direction = new T.Vector3(), y = new T.Vector3(0, 1, 0);
    return (clip, dt) => {
      const reset = dt < 0 || dt > 0.24;
      const friction = reset ? 1 : 1 - Math.exp(-22 * dt);
      for (const link of links) {
        const { tab, strap, lug, loop } = link;
        direction.copy(lug).multiply(clip.scale).applyQuaternion(clip.quaternion).add(clip.position).sub(tab);
        strap.scale.y = direction.length();
        strap.quaternion.setFromUnitVectors(y, direction.normalize());
        loop.quaternion.copy(strap.quaternion);
        // A rapid turn can clear the entire fold in one frame. Static
        // friction and the leather stops limit the travel of each loop.
        if (dt) {
          const target = distance(tab, direction, strap.scale.y);
          link.offset += reset ? target - link.offset : clamp((target - link.offset) * friction, -dt * 0.41, dt * 0.41);
        }
        loop.position.copy(tab).addScaledVector(direction, strap.scale.y - link.offset);
      }
    };
  }

  const clamp = (n, a, b) => min(b, max(a, n));
  function bind(actor, cape, id, studio) {
    if (!Number.isInteger(id) || !tone[id]) return null;
    const rig = casting(id, studio);
    const { root, clip } = rig;
    const straps = harness(root, tone[id], cape, studio);
    clip.scale.setScalar(0.875);
    // A separate, single draw keeps every original combat triangle and
    // guard index intact. Photo mode records the few moving joints and
    // reconstructs this mesh without advancing the suspension.
    const bake = Art.articulate(root, studio, {
      local: true, bounds: new T.Sphere(new T.Vector3(0.341, 0.991, -0.538), 0.94),
    });
    cape.add(root);
    actor.userData.ornament = { ...rig, id };
    const surface = actor.userData.hitSurface, restore = surface.repose;
    surface.repose = (coating) => {
      restore(coating);
      root.userData.hitSurface.repose();
    };

    const pos = cape.geometry.attributes.position.array;
    const stride = cape.geometry.parameters.widthSegments + 1;
    const floor = new T.Vector3();
    let last = -Infinity, angle = 0, swing = 0, spin = 0, lean = 0, drive = 0;

    // A fold underneath the hanger meets its smooth leather backing.
    // This optional unilateral constraint runs immediately before the
    // cloth's limb, ground and warp constraints. Stop only motion into
    // the backing. Everywhere else the cloth is entirely free.
    const rows = cape.geometry.parameters.heightSegments + 1;
    const backing = new Float32Array(stride * rows);
    function guide(points, velocity) {
      const first = 3 * stride;
      backing.fill(-Infinity);
      for (let i = first; i < backing.length; i++) {
        const x = points[3 * i], y = points[3 * i + 1];
        if (x < 0.142 || x > 0.724 || y < 0.378 || y > 1.331) continue;
        const dx = max(0, abs(x - 0.436) - 0.118), dy = max(0, abs(y - 0.865) - 0.177);
        const edge = dx * dx * 13.3 + dy * dy * 7.67;
        backing[i] = -0.558 + 0.193 * (y - 0.86) + 0.164 * (x - 0.431) - edge;
      }
      // Spread contact along the weft before moving any one vertex.
      // A sharp reversal can push an entire fold through the backing.
      for (let row = first; row < backing.length; row += stride) {
        for (let i = row + 1; i < row + stride; i++) backing[i] = max(backing[i], backing[i - 1] - 0.051);
        for (let i = row + stride - 2; i >= row; i--) backing[i] = max(backing[i], backing[i + 1] - 0.051);
      }
      for (let i = first + stride; i < backing.length; i++) backing[i] = max(backing[i], backing[i - stride] - 0.109);
      for (let i = backing.length - stride - 1; i >= first; i--) backing[i] = max(backing[i], backing[i + stride] - 0.109);
      for (let i = first; i < backing.length; i++) {
        const z = 3 * i + 2;
        if (points[z] >= backing[i]) continue;
        points[z] = backing[i];
        if (velocity && velocity[z] < 0) velocity[z] = 0;
      }
    }
    cape.userData.beltGuide = guide;

    // When the shoulder rolls forward, let the stays go slack and
    // lower the pendant toward the back. The nearest folds limit its
    // travel and the stop keeps the plate outside the hip armour.
    function slack(q, fall) {
      if (fall <= 0.27) return;
      const m = cape.matrixWorld.elements;
      const a = clamp((-m[9] - 0.13) * 1.63, 0, 1);
      if (!a) return;
      let seat = -0.379;
      for (let i = stride * 9; i < pos.length; i += 3) {
        const dx = max(0, abs(pos[i] - 0.422) - 0.073);
        const dy = max(0, abs(pos[i + 1] - 0.834) - 0.061);
        seat = min(seat, pos[i + 2] - 0.056 + 7.15 * (dx * dx + dy * dy));
      }
      const t = min(1, (fall - 0.27) * 3.63);
      q.z += max(0, seat - q.z) * a * t * t * (3 - 2 * t);
    }

    // As the shoulder hits the ground the belt can roll under the hip.
    // Use the exact casting, including the rotating stone, to stop the
    // suspension against the ground. Leave all armor supports unchanged.
    let moving;
    function land() {
      moving ??= root.userData.hitSurface.parts.filter(({ joint }) =>
        joint === clip || joint === rig.hinge || joint === rig.plate || joint === rig.rotor || joint === rig.drop,
      );
      clip.updateWorldMatrix(true, true);
      let low = Infinity;
      for (const { joint, p } of moving) {
        const m = joint.matrixWorld.elements;
        for (let i = 0; i < p.length; i += 3) low = min(low, m[1] * p[i] + m[5] * p[i + 1] + m[9] * p[i + 2] + m[13]);
      }
      if (low < 0.022) {
        const m = cape.matrixWorld.elements;
        floor.set(m[1], m[5], m[9]);
        clip.position.addScaledVector(floor, (0.022 - low) / max(0.001, floor.lengthSq()));
      }
    }

    const rest = studio ? { pitch: 0, yaw: 0, roll: 0, sway: 0, turns: 0 } : null;
    function carry(unit, t, step = 0, run = 0, hit = 0) {
      if (studio && !cape.userData.inertia) {
        guide(pos);
        cape.geometry.computeVertexNormals();
      }
      const gait = unit.walk || 0;
      const yaw = unit.angle || 0;
      const dt = t - last;
      const recoil = clamp((unit.reaction?.life || 0) * 3, 0, 1);
      const dash = clamp((unit.dash || 0) * 9.5, 0, 1);
      const roll = 0.091 * step - 0.097 * hit * (unit.combo === 1 ? 1 : -1) + 0.014 * sin(t * 2.46);
      const pitch = 0.19 + 0.132 * run + 0.362 * dash + 0.121 * hit + 0.099 * recoil;
      if (dt < 0 || dt > 0.24) {
        swing = roll;
        lean = pitch;
        drive = spin = 0;
      } else if (dt > 0) {
        // Base the yaw impulse on angular displacement.
        // Substep only the two damped hinges. A held frame costs no impulse.
        const turn = Math.atan2(sin(yaw - angle), cos(yaw - angle));
        spin = clamp(spin - 1.86 * turn, -2.616, 2.616);
        const n = Math.ceil(dt * 120), h = dt / n;
        for (let i = 0; i < n; i++) {
          spin += ((roll - swing) * 97 - 9.32 * spin) * h;
          drive += ((pitch - lean) * 134 - 12.86 * drive) * h;
          swing += spin * h;
          lean += drive * h;
        }
      }
      last = t;
      angle = yaw;
      const arc = clamp(swing, -0.29, 0.29);
      const fall = clamp(lean, 0.13, 0.666);
      const heading = 0.288 + step * 0.068;
      clip.rotation.y = pi - heading;
      const q = clip.position;
      q.set(0.424 + 0.013 * abs(step), 0.999 + 0.009 * step - 0.018 * hit, -0.602 - 0.021 * run);
      const sway = clamp(-0.51 * arc + 0.056 * spin + 0.052 * sin(gait - 0.7) * run, -0.21, 0.21);
      const turns = gait * 0.364 + 0.198 * hit + arc * 0.867;
      tilt(rig, -fall, arc * -0.49, arc, sway, turns);
      if (rest) Object.assign(rest, { pitch: -fall, yaw: arc * -0.49, roll: arc, sway, turns });
      if (unit.fall) {
        slack(q, unit.fall);
        land();
      }
      straps(clip, dt);
      bake();
    }
    if (rest) carry.trial = (t) => {
      flourish(rig, t, rest.pitch, rest.yaw, rest.roll, rest.sway, rest.turns);
      bake();
    };
    return carry;
  }
  return { study, rim, preview, crop, bind };
})();
