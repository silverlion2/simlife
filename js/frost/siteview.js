"use strict";
// The cabinet is a section cut through a street, not a second town.
// Shells, fronts, street angles and storeys come from the actual lots.
// A still image is retained on the canvas. No live mesh, render target,
// animation or shadow map is carried across choices or into the city.
Art.siteview = (() => {
  const { T, Form, pi, tile, alloy, lit } = Art;
  const { plots } = Frost;
  const bronze = alloy(0xa57442), brass = alloy(0xe9c181);
  const metal = alloy(0x453933), edge = lit(0xe9a24b), fire = lit(0xffdf95);
  const dark = tile(0, 0x4c3127), beam = tile(0, 0x875942), mortar = tile(2, 0x443c39);
  const slates = [0x808387, 0x74797b, 0x80868a, 0x6d7478].map((c) => tile(4, c));
  const flags = [0x917657, 0x94826c, 0x9d927f, 0x8b8171].map((c) => tile(4, c));

  // Newly commissioned work is frequently on the side rather than over
  // the door. Start on that corner once, leaving later rotations and the
  // camera used for before/after comparisons entirely with the player.
  function entry(b) {
    const t = b.type, level = b.level;
    if (t === 4 && level === 2) return (b.turn + 3) % 4;
    const side = level === 2 ? [6, 8, 12] :
      level === 3 ? [0, 1, 2, 5, 6, 8, 9, 11, 12, 14] :
      level === 4 ? [1, 2, 3, 4, 7, 9, 11, 12, 13, 14] : [];
    return (b.turn + Number(side.includes(t))) % 4;
  }

  // Envelope of the upper roof and moving sign, projected at this camera's
  // pitch. Use a shared framing for the two views so a taller building stays
  // taller when toggling, including exchanges between different trades.
  function skyline(b) {
    if (!b) return 0;
    const t = b.type;
    if (t === 0) return 7.42 + 0.42 * b.level;
    if (t === 4 || t === 5 || t === 7) return 6.58 + 0.493 * b.level;
    if (t === 10) return 5.382 + 0.304 * b.level;
    return (t === 14 || t === 12 ? 6.148 : 5.865) + 0.422 * b.level;
  }

  function section(view, q, model, current, orbit) {
    const s = view.game.s, target = q.to, p = plots[target];
    const buildings = current ? s.buildings : q.buildings;
    const links = current ? q.before.links : q.after.links;
    const lots = [];
    for (const [site, point] of plots.entries()) {
      if (point.need > buildings[0].level || Frost.distance(point, p) > 8) continue;
      const b = !current && site === target && model ? model : buildings.find((b) => b.site === site);
      const linked = site !== target && links.some((l) =>
        (l.from === target && l.to === site) || (l.to === target && l.from === site));
      const house = b && (Art.seasonal?.plan(view, b) ?? b);
      lots.push({
        site, x: point.x - p.x, z: point.z - p.z, linked,
        active: site === target,
        paved: !!s.civic.paving[site],
        b: house,
      });
    }
    const ceiling = Math.max(skyline(q.b), skyline(s.buildings.find((b) => b.site === target)));
    return { target, lots, orbit, current, ceiling };
  }
  function paving(f, x, z, paved, focus, busy) {
    const stone = paved ? flags : slates;
    const plate = focus ? brass : busy ? bronze : metal;
    f.box(dark, x, -0.543, z, 7.46, 0.559, 7.41);
    f.box(metal, x, -0.813, z, 7.41, 0.071, 7.38);
    f.box(mortar, x, -0.246, z, 7.389, 0.239, 7.349);
    for (let row = -3; row <= 3; row++) {
      for (let col = -3; col <= 3; col++) {
        const n = Math.abs(13 + (row * 27 + col * 19) % 7);
        const px = x + col * 1.001, pz = z + row * 1.001;
        if (paved || Math.abs(row) < 2) {
          f.box(stone[n % 4], px, -0.081, pz, 0.986, 0.126, 0.981);
        } else {
          for (const s of [-1, 1])
            f.box(stone[(n + s + 2) % 4], px + 0.25 * s, -0.091, pz, 0.488, 0.138, 0.972);
        }
      }
    }
    for (let i = 0; i < 4; i++) {
      const a = i * pi / 2;
      const place = (m, dx, y, dz, w, h, d) => f.box(m, x + Math.cos(a) * dx + Math.sin(a) * dz,
        y, z - Math.sin(a) * dx + Math.cos(a) * dz, w, h, d, 0, a);
      place(beam, 0, -0.27, 3.547, 7.25, 0.46, 0.185);
      place(plate, 0, -0.038, 3.559, 7.21, 0.094, 0.077);
      place(metal, 0, -0.168, 3.644, 7.196, 0.044, 0.039);
      place(plate, 3.067, -0.125, 3.642, 0.614, 0.171, 0.031);
      if (focus || busy) {
        place(focus ? edge : bronze, 0, 0.017, 3.556, 6.429, 0.038, 0.052);
        for (const sign of [-1, 1]) {
          place(plate, sign * 3.314, 0.032, 3.459, 0.599, 0.047, 0.151);
          place(focus ? fire : bronze, sign * 3.397, 0.054, 3.382, 0.358, 0.043, 0.076);
        }
      }
    }
  }
  function join(f, x, z, linked) {
    const a = Math.atan2(x, z);
    const fix = (m, dx, y, dz, w, h, d) => f.box(m,
      x * 0.5 + Math.cos(a) * dx + Math.sin(a) * dz, y,
      z * 0.5 - Math.sin(a) * dx + Math.cos(a) * dz, w, h, d, 0, a);
    fix(dark, 0, -0.17, 0, 2.04, 0.238, 1.19);
    for (let i = -2; i <= 2; i++) fix(beam, 0, 0.065, 0.257 * i, 1.91, 0.128, 0.235);
    for (const s of [-1, 1]) {
      fix(metal, s * 0.87, 0.141, 0, 0.095, 0.091, 1.462);
      if (linked) {
        fix(brass, s * 0.959, 0.131, 0, 0.147, 0.098, 1.43);
        fix(edge, s * 0.976, 0.184, 0, 0.087, 0.033, 1.25);
      }
    }
    if (linked) {
      for (const i of [-1, 0, 1]) {
        const mark = i ? edge : fire;
        fix(mark, 0.401 * i, 0.152, 0, 0.189, 0.044, 0.192);
      }
    }
  }
  function threshold(f, a) {
    const point = (x, z) => [x * Math.cos(a) + z * Math.sin(a), 0.211, z * Math.cos(a) - x * Math.sin(a)];
    for (const s of [-1, 1]) {
      f.face(fire, [point(0, 3.567), point(0.336 * s, 3.349), point(0, 4.043)]);
      f.beam(edge, point(s * 0.481, 3.393), point(s * 0.112, 3.998), 0.067);
    }
  }
  function assemble(view, sample) {
    const root = new T.Group(), f = new Form();
    for (const v of sample.lots) {
      const { b, x, z, paved, active, linked } = v;
      paving(f, x, z, paved, active, linked);
      if (!active) join(f, x, z, linked);
      if (b) {
        const house = Art.house(b, { companyState: view.game.s });
        house.position.set(x, 0, z);
        if (active) threshold(f, house.rotation.y);
        root.add(house);
      } else {
        for (const sign of [-1, 1]) {
          f.beam(active ? brass : bronze, [-1.5, 0.069, 1.5 * sign], [1.5, 0.069, -1.5 * sign], 0.068);
        }
      }
    }
    root.add(f.bake());
    return root;
  }
  function vantage(sample, aspect) {
    const side = plots[sample.target].x < 0 ? 1 : -1;
    const a = side * 0.858 + sample.orbit * pi / 2;
    const height = 0.77, floor = -2.927;
    const upper = sample.ceiling;
    const focus = (upper + floor) * 0.5 / Math.cos(height);
    const w = Math.max(7.61, Math.max(6.29, (upper - floor) * 0.687) * aspect), h = w / aspect;
    const cam = new T.OrthographicCamera(-w, w, h, -h, 0.1, 85);
    cam.position.set(31 * Math.sin(a) * Math.cos(height), focus + 31 * Math.sin(height),
      31 * Math.cos(a) * Math.cos(height));
    cam.lookAt(0, focus, 0);
    cam.updateMatrixWorld(true);
    return cam;
  }
  function imprint(canvas, image) {
    const w = canvas.width, h = canvas.height;
    const c = canvas.getContext("2d");
    c.clearRect(0, 0, w, h);
    c.drawImage(image, 0, 0);
    c.save();
    // Treat peripheral buildings like the edge of a cutaway illustration.
    // Keep the focused house and the amber street joins full strength.
    c.scale(w, h);
    const vignette = c.createRadialGradient(0.5, 0.48, 0.212, 0.5, 0.48, 0.633);
    vignette.addColorStop(0, "rgba(12,12,14,0)");
    vignette.addColorStop(0.34, "rgba(17,16,18,0.095)");
    vignette.addColorStop(1, "rgba(10,11,13,0.734)");
    c.fillStyle = vignette;
    c.fillRect(0, 0, 1, 1);
    c.restore();
  }
  function draw(view, canvas, sample, night) {
    const box = canvas.getBoundingClientRect();
    if (!box.width || !box.height) return;
    const factor = Math.min(1.75, (view.software ? 864 : 1172) / Math.max(box.width, box.height));
    const w = Math.round(box.width * factor), h = Math.round(box.height * factor);
    const key = JSON.stringify([w, h, sample, night]);
    if (canvas.proofKey === key) return;
    canvas.width = w;
    canvas.height = h;
    const light = night ? 0x91baf3 : 0xfcca8a;
    const root = assemble(view, sample);
    const scene = view.studioScene(canvas, root, night ? 0x8dacd8 : 0xafd2fa);
    try {
      const [sun, rim] = scene.children.filter((o) => o.isDirectionalLight);
      const sky = scene.children.find((o) => o.isHemisphereLight);
      const camera = vantage(sample, w / h);
      sun.position.set(camera.position.x * 0.13 - 4.29, 9.297, camera.position.z * 0.284);
      sun.color.set(light);
      sun.intensity = night ? 0.993 : 2.617;
      rim.position.set(2.177, 7.4, -7.9);
      rim.intensity = night ? 1.675 : 2.69;
      sky.color.set(night ? 0x909fca : 0xe8edff);
      sky.groundColor.set(night ? 0x594762 : 0x826454);
      sky.intensity = night ? 0.921 : 1.283;
      const lantern = new T.PointLight(0xffbb66, night ? 22.14 : 7.68, 9.7, 2);
      lantern.position.set(camera.position.x * 0.134, 4.043, camera.position.z * 0.144);
      scene.add(lantern);
      view.studio.render(scene, camera);
      imprint(canvas, view.studio.domElement);
      canvas.proofKey = key;
    } finally {
      Art.release(scene);
    }
  }
  return { entry, section, assemble, vantage, draw };
})();
