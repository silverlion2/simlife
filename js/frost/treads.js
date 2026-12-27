"use strict";
// A single depth-tested batch for all boot marks, spray, grit and wet
// impressions in the scene. Neither eye distance nor a second photo pass
// can spawn another contact. Live actors own their gait state.
FrostFX.treads = (() => {
  const { T, pi, tau } = Art;
  const { min, max, sin, cos, hypot } = Math;
  const N = 256;
  // Last free tile in the sole atlas belongs to the hunting wolf.
  const pawTile = 5;
  let atlas;
  // First quadrant of the shared footprint atlas. Keep every pattern
  // resident, so prints made before an equipment change stay unchanged.
  function relief(c, id) {
    c.save();
    c.translate(((id % 3) * 256) / 3, Math.floor(id / 3) * 128);
    c.scale(1 / 3, 0.5);
    c.translate(128, 130);
    c.fillStyle = c.strokeStyle = "white";
    const dot = (x, y, r) => {
      c.beginPath();
      c.arc(x, y, r, 0, tau);
      c.fill();
    };
    const bar = (x, y, u, v, w) => {
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(u, v);
      c.lineWidth = w;
      c.stroke();
    };
    c.lineCap = "round";
    const rng = Art.random(2831 + id);
    if (id === pawTile) {
      // Four toe beans and the triangular metacarpal pad. Narrow marks
      // ahead of the toes are left by the non-retractable claws.
      for (const j of [-1.5, -0.5, 0.5, 1.5]) {
        const x = j * 43,
          z = Math.abs(j) < 1 ? -57 : -27;
        c.beginPath();
        c.ellipse(x, z, 17, 26, j * 0.237, 0, tau);
        c.fill();
        c.beginPath();
        c.moveTo(x - 7, z - 32);
        c.lineTo(x + j * 6, z - 57);
        c.lineTo(x + 6, z - 32);
        c.closePath();
        c.fill();
      }
      c.beginPath();
      c.moveTo(0, 1);
      c.bezierCurveTo(31, 0, 76, 65, 49, 79);
      c.bezierCurveTo(26, 91, 16, 66, 0, 74);
      c.bezierCurveTo(-19, 71, -36, 96, -52, 75);
      c.bezierCurveTo(-76, 53, -32, 1, 0, 1);
      c.fill();
    } else if (id === 1) {
      for (const d of [-1, 1]) {
        bar(25 * d, -108, 59 * d, -78, 12);
        bar(59 * d, -78, 67 * d, -29, 14);
        bar(67 * d, -29, 45 * d, -12, 13);
        bar(45 * d, 48, 47 * d, 85, 12);
        for (const [x, y] of [
          [23, -105],
          [57, -73],
          [65, -37],
          [48, 48],
          [45, 87],
        ])
          dot(x * d, y, 11);
      }
      bar(-57, -69, 57, -69, 13);
      bar(-45, 52, 45, 52, 12);
    } else if (id === 3 || id === 4) {
      const beds =
        id === 3
          ? [
              [-84, 41, 31],
              [-43, 62, 41],
              [2, 68, 34],
              [68, 51, 52],
            ]
          : [
              [-51, 68, 48],
              [68, 59, 48],
            ];
      for (const [y, w, h] of beds) {
        c.fillRect(-w, y - h / 2, w * 2, h);
        if (id === 4) for (const d of [-1, 1]) bar(d * 62, y - 17, d * 62, y + 17, 14);
      }
      c.globalCompositeOperation = "destination-out";
      if (id === 3) bar(0, -102, 0, 105, 9);
      for (const [y, w] of beds) {
        if (id === 4) bar(-46, y, 46, y, 10);
        for (const d of [-1, 1]) dot(d * w * 0.68, y, id === 3 ? 7 : 6);
      }
    } else {
      c.beginPath();
      c.moveTo(-61, -1);
      c.bezierCurveTo(-98, -64, -56, -118, -1, -118);
      c.bezierCurveTo(76, -118, 89, -61, 69, -7);
      c.lineTo(49, 14);
      c.lineTo(-47, 16);
      c.fill();
      c.beginPath();
      c.moveTo(-51, 39);
      c.lineTo(49, 37);
      c.lineTo(51, 91);
      c.quadraticCurveTo(0, 128, -55, 94);
      c.fill();
      c.globalCompositeOperation = "destination-out";
      if (id === 2) {
        for (let y = -91; y < 144; y += 25)
          for (const d of [-1, 1]) {
            bar(0, y - 19, d * 85, y + 2, 8);
            bar(0, y - 10, d * 85, y + 11, 4);
          }
      } else {
        for (let y = -97; y < 132; y += 26) for (const d of [-1, 1]) bar(0, y + 5, d * 83, y - 20, 8);
        c.fillRect(-4, -86, 8, 166);
        for (const d of [-1, 1]) for (const z of [52, 84, -37, -72]) dot(d * 31, z, 6);
      }
    }
    c.globalCompositeOperation = "destination-out";
    for (let j = 0; j < 426; j++)
      c.fillRect(rng() * 166 - 83, rng() * 240 - 120, 1 + rng() * 6, 1 + rng() * 4);
    c.restore();
  }
  function sample(canvas, id) {
    if (!canvas || !FrostTraction.valid(id)) return;
    const ctx = canvas.getContext("2d");
    const tile = atlasMap().image;
    const w = tile.width / 6,
      h = tile.height / 4;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(tile, (id % 3) * w, Math.floor(id / 3) * h, w, h, 0, 0, canvas.width, canvas.height);
    ctx.globalCompositeOperation = "source-in";
    ctx.fillStyle = "#eaca8e";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.globalCompositeOperation = "source-over";
  }
  function atlasMap() {
    if (atlas) return atlas;
    atlas = Art.texture(768, (c) => {
      c.scale(1.5, 1.5);
      for (let id = 0; id <= pawTile; id++) relief(c, id);
      const r = Art.random(67619);
      // Top right. A double wave front, broken by grit in the stone.
      c.save();
      c.translate(384, 128);
      for (let j = 0; j < 6; j++) {
        c.beginPath();
        for (let i = 0; i <= 120; i++) {
          const a = (tau * i) / 120,
            v = (j % 2 ? 109 : 85) + 2.06 * sin(17 * a) + 3.62 * sin(5 * a);
          c.lineTo(v * sin(a), v * cos(a));
        }
        c.strokeStyle =
          j < 2 ? "rgba(255,255,255,.154)" : j < 4 ? "rgba(255,255,255,.251)" : "rgba(255,255,255,.843)";
        c.lineWidth = j < 2 ? 22 : j < 4 ? 9 : j === 4 ? 2.1 : 4;
        c.stroke();
      }
      c.restore();
      // Bottom left. A granular, feathered puff, not a flat solid disk.
      for (let i = 0; i < 92; i++) {
        const a = r() * tau,
          u = Math.sqrt(r()) * 75,
          x = 128 + u * sin(a),
          y = 384 + u * cos(a),
          radius = 15 + 28 * r();
        const g = c.createRadialGradient(x, y, 1, x, y, radius);
        g.addColorStop(0, "rgba(255,255,255,.57)");
        g.addColorStop(0.84, "rgba(255,255,255,.051)");
        g.addColorStop(1, "rgba(255,255,255,0)");
        c.fillStyle = g;
        c.fillRect(x - radius, y - radius, radius * 2, radius * 2);
      }
      const bead = c.createRadialGradient(372, 357, 8, 384, 384, 112);
      for (const [at, v] of [
        [0, 1],
        [0.31, 0.97],
        [0.63, 0.52],
        [0.78, 0.86],
        [0.871, 0.74],
        [1, 0],
      ])
        bead.addColorStop(at, "rgba(255,255,255," + v + ")");
      c.fillStyle = bead;
      c.fillRect(256, 256, 256, 256);
    });
    return atlas;
  }
  const palette = {
    stone: [0x352b24, 0xb69a77],
    wood: [0x40201b, 0xc09361],
    bronze: [0x32221a, 0xf8ba67],
    water: [0x102432, 0xb3f5ff],
    snow: [0x0d1e39, 0xe4f7ff],
    deck: [0x192335, 0x96dfff],
    ash: [0x1d1211, 0xff9854],
    ice: [0x3c5376, 0xc3e9ff],
    earth: [0x241e19, 0xb7a375],
  };
  function create(view) {
    const geo = new T.BufferGeometry(),
      index = [];
    const buffer = (name, n) => {
      const a = new T.BufferAttribute(new Float32Array(N * 4 * n), n).setUsage(T.DynamicDrawUsage);
      geo.setAttribute(name, a);
      return a;
    };
    const position = buffer("position", 3),
      color = buffer("color", 4),
      uv = buffer("uv", 2);
    for (let i = 0; i < N * 4; i += 4) index.push(i, i + 1, i + 2, i + 2, i + 3, i);
    geo.setIndex(index);
    const mat = new T.MeshBasicMaterial({
      map: atlasMap(),
      transparent: true,
      side: T.DoubleSide,
      vertexColors: true,
      depthWrite: false,
    });
    mat.userData.sharedMap = true;
    mat.forceSinglePass = true;
    const mesh = new T.Mesh(geo, mat);
    mesh.renderOrder = 1;
    mesh.visible = false;
    mesh.frustumCulled = false;
    view.scene.add(mesh);
    const slots = Array.from({ length: N }, () => ({ rgb: new T.Color(), life: 0 }));
    let tail = 0;
    function add(x, z, yaw, size, width, depth, type, duration, tint, opacity) {
      const v = slots[tail];
      tail = (tail + 1) % N;
      v.rgb.set(tint);
      v.type = type;
      v.start = view.t;
      v.life = duration;
      v.x = x;
      v.z = z;
      v.y = 0.032 + 0.0016 * (tail % 5);
      v.dx = v.dy = v.dz = 0;
      v.heading = yaw;
      v.opacity = opacity;
      v.scale = size;
      v.width = width * size;
      v.depth = depth * size;
      return v;
    }
    let serial = 0,
      enemyAt = -Infinity;
    const recent = new WeakMap(),
      seen = new WeakMap();
    // Rain collects on top of the floor. Keep the dry substrate for
    // traction, armour wear and sound, with a separate depth for spray.
    const depth = (x, z) => view.paving?.depth(x, z) || 0;
    function emit(o) {
      const { x, z, force, land, boss, material: k, id, size, heading } = o;
      const film = o.film ?? depth(x, z);
      const damp = FrostFoley.filmDepth(film) > 0;
      const volume = damp ? 0.272 + 0.506 * film : 1;
      const [dark, light] = damp ? palette.water : palette[k];
      const wet = damp || k === "water" || k === "deck",
        snow = k === "snow";
      const fade = land ? 0.39 : 0.263;
      const carry = recent.get(o.actor) > view.t;
      if (o.actor && wet) recent.set(o.actor, view.t + 2.061);
      const imprint = wet || carry || snow || k === "earth" || k === "ash";
      const r = Art.random(id * 163733 + 73);
      const soft = !damp && (k === "stone" || k === "earth" || k === "ash" || snow);
      const heavy = land || boss;
      const paw = o.sole === pawTile;
      if (o.actor && (imprint || heavy)) {
        const sole = o.sole || 0;
        const X = x + 0.06 * sin(heading),
          Z = z + 0.06 * cos(heading);
        // Catch a rim of compressed powder on the far side.
        if (snow) add(X - 0.019, Z + 0.013, heading, size, 0.454, 0.529, 0, 6.124, light, 0.471).sole = sole;
        add(
          X,
          Z,
          heading,
          size,
          0.436,
          0.526,
          0,
          wet ? 2.861 : snow ? 6.737 : 4.23,
          dark,
          snow ? 0.782 : wet ? 0.509 : carry ? 0.468 : fade,
        ).sole = sole;
      }
      if (damp && !view.feedback) return;
      if (wet) {
        if (damp) view.paving.disturb(x, z, view.t, volume * force * (heavy ? 1.67 : 1.13), o.hero);
        add(x, z, heading, size, 1, 1, 1, 0.491, light, (land ? 0.97 : 0.744) * volume);
        if (heavy) add(x, z, -heading, size, 1.4, 1.4, 1, 0.717, light, 0.581 * volume);
        // A heel first pushes a connected, irregular sheet of water
        // sideways. Individual drops separate and fall back under gravity.
        const speed = (heavy ? 2.913 : 2.113) * force * volume;
        const n = damp ? (heavy ? 14 : 10) : paw ? 12 : 20;
        const jets = Array.from(
          { length: n },
          (_, j) => speed * (0.441 + 0.476 * r() + (j % 3 === 0 ? 0.294 : 0)),
        );
        for (let j = 0; j < n; j++) {
          const a = heading + (tau * j) / n;
          const wall = add(x, z, a, size, 0.155, 0.124, 4, 0.247, light, 0.684 * volume);
          wall.arc = tau / n;
          wall.left = jets[j];
          wall.right = jets[(j + 1) % n];
          wall.speed = 0.26 * speed + 0.129;
        }
      }
      if (soft || heavy) {
        const billow = add(
          x,
          z,
          heading,
          size,
          0.476,
          0.279,
          2,
          heavy ? 0.61 : 0.433,
          wet ? 0xcaf6ff : k === "ash" ? 0x978071 : light,
          (land ? 0.615 : snow ? 0.71 : 0.361) * force * volume,
        );
        billow.y = 0.051;
        billow.dy = 0.14 + force * 0.127;
        billow.dx = -sin(heading) * 0.284;
        billow.dz = -cos(heading) * 0.284;
      }
      const count = damp
        ? heavy
          ? 11
          : 6
        : paw
          ? wet
            ? 9
            : soft
              ? 6
              : land
                ? 5
                : 1
          : (wet ? 15 : soft ? 6 : 2) + (heavy ? 7 : 0);
      for (let i = 0; i < count; i++) {
        const dir = r() * tau,
          velocity = (0.378 + 1.033 * r()) * force * size;
        const w = (wet ? 0.009 : 0.013) + r() * 0.021;
        const dot = add(
          x + 0.114 * sin(dir),
          z + 0.114 * cos(dir),
          dir,
          size,
          w,
          w * (wet ? 1.173 : 1.021),
          3,
          0.78,
          wet || snow || k === "bronze" || i % 2 ? light : dark,
          0.76 + 0.24 * r(),
        );
        dot.dx = sin(dir) * velocity;
        dot.dz = cos(dir) * velocity;
        dot.dy = (wet ? 0.986 + r() * 1.762 : 0.439 + r() * 1.053) * force * (heavy ? 1.32 : 1) * volume;
        dot.y = 0.051;
      }
    }
    function pound(x, z, heading, size, force) {
      const material = FrostFootwork.paving(view.game, x, z);
      if (material) emit({ x, z, heading, size, force, material, land: size > 1, id: ++serial });
    }
    function strike(p) {
      const material = p.ground,
        id = ++serial;
      // When available, refine the visible mark with the posed blade tip.
      // Never move it onto another surface or through a wall after a skip.
      const tip = Art.motion.edge(view.hero);
      const snapped =
        tip &&
        hypot(tip.x - p.x, tip.z - p.z) < 0.51 &&
        view.game.combatFloor(tip.x, tip.z) &&
        FrostFootwork.paving(view.game, tip.x, tip.z) === material &&
        // Sound has already played for p. Do not move the scar across
        // the waterline when the final animated reach arrives a frame later.
        FrostFoley.filmDepth(depth(tip.x, tip.z)) === FrostFoley.filmDepth(depth(p.x, p.z)) &&
        FrostBallistics.line(view.game, view.game.h, tip);
      const { x, z } = snapped ? tip : p;
      if (!p.soft) FrostFX.contact.event(view, "groundStrike", { ...p, x, z });
      emit({ x, z, id, material, force: p.force, hero: true, land: true, size: 1.163, heading: p.angle });
      if (view.fx.reduce((n, f) => n + Number(!!f.o.userData.gouge), 0) >= (view.quality === "fast" ? 4 : 9))
        return;

      const [dark, light] = palette[material];
      const wood = material === "wood" || material === "deck",
        smooth = material === "bronze" || wood,
        hammer = p.point.arm === 2,
        wet = material === "water" || material === "deck";
      const scratch = new FrostFX.Strokes(),
        r = Art.random(71 * id + 43);
      const width = hammer ? 0.172 : p.soft ? 0.087 : 0.048,
        length = hammer ? 0.203 : p.point.arm === 1 ? 0.237 : 0.331;
      // Compressed centre, chipped light-catching lip and raised far rim.
      const rim = Array.from({ length: 23 }, () => 0.754 + r() * 0.523);
      scratch.band(
        23,
        [
          [0.006, 0x0d0808, 0.952],
          [0.421, dark, 0.773],
          [0.583, light, 0.192],
          [0.927, dark, 0.817],
          [1, light, p.soft ? 0.641 : 0.537],
          [1.154, light, 0.277],
          [1.528, dark, 0],
        ],
        (a, w, j) => {
          const radius = w * rim[j % 23];
          const angle = a * tau;
          return [sin(angle) * width * radius, w === 1 ? 0.007 : 0, cos(angle) * length * radius];
        },
      );
      // Small stepped facets interrupt the hollow and bevel the lifted side.
      // Use the same outline for both so the scar is visible at grazing angles.
      for (let j = 0; j < 23; j++) {
        const corner = (i, w, y) => {
          const a = (i * tau) / 23;
          return [sin(a) * width * rim[i % 23] * w, y, cos(a) * length * rim[i % 23] * w];
        };
        const outer = 0.98 + 0.082 * r(),
          inner = 0.34 + r() * 0.42;
        const a = corner(j, outer, 0.003),
          b = corner(j + 1, 0.942, 0.003),
          c = corner(j + 1, inner, 0.001);
        const d = corner(j, 0.207 + 0.284 * r(), 0.001);
        scratch.triangle(a, b, c, j < 8 ? dark : light, (j < 8 ? 0.46 : 0.15) * (0.19 + r()));
        scratch.triangle(c, d, a, 0x0b0d15, 0.246 + 0.164 * r());
        if (smooth || r() < 0.456) continue;
        const height = (0.007 + 0.029 * r()) * (hammer ? 1 : 0.554);
        const tip = corner(j, 1.051 + r() * 0.44, height);
        scratch.triangle(a, b, tip, j < 9 ? light : dark, 0.45 + 0.247 * r());
        scratch.triangle(a, tip, corner(j, 1.285, 0.001), dark, 0.658);
      }
      // Wood splits with the grain. Bronze scores locally. Stone and ice
      // develop longer branches that taper away from the impact.
      const n = smooth ? 4 : p.soft ? 8 : hammer ? 13 : 9;
      for (let j = 0; j < n; j++) {
        const a = wood
          ? j * pi - p.angle + 0.071 * r()
          : smooth
            ? (j % 2) * pi + r() * 0.493
            : (tau * (j + r() * 0.614)) / n;
        const offsetX = sin(a) * width * 0.72,
          offsetZ = cos(a) * length * 0.76;
        const count = 4 + Math.round(r() * 4),
          distance =
            (0.377 + 0.681 * r()) * (wood ? 0.433 : smooth ? 0.214 : p.soft ? 0.204 : hammer ? 0.621 : 0.448);
        const depth = Array.from(
          { length: count + 1 },
          () => (r() - 0.5) * (smooth ? 0.013 : p.soft ? 0.08 : 0.056),
        );
        scratch.band(
          count,
          [
            [-1.4, dark, 0],
            [-0.742, 0x0a0810, 0.67],
            [0.169, dark, 0.947],
            [0.37, light, 0.645],
            [1.21, light, 0],
          ],
          (t, w, k) => {
            const turn = depth[k] + w * (1 - t) * (0.021 + width * 0.044);
            return [
              offsetX + sin(a) * distance * t + cos(a) * turn,
              0.002,
              offsetZ + cos(a) * distance * t - sin(a) * turn,
            ];
          },
        );
      }
      const scar = scratch.mesh(false);
      scar.userData.gouge = true;
      scar.position.set(x, 0.037, z);
      scar.rotation.y = p.angle;
      scar.scale.setScalar(0.907 + 0.139 * p.force);
      scar.renderOrder = 1;
      const value = wet ? 0.547 : 0.987;
      view.timed(scar, wet ? 2.72 : p.soft ? 6.412 : 8.906, (t) => {
        scar.material.opacity = value * min(1, (1 - t) * 3.23);
      });
    }
    // One short, signed track for each loaded boot. The strip terminates at
    // the measured contact, so a wall truncates it and a lifting toe never
    // paints a line in mid-air. Keep it in the ordinary replay batch.
    const scratches = new WeakMap();
    function scrape(f, hero, actor) {
      const a = f.scuff;
      let line = scratches.get(f);
      if (!a || line?.sample === a) return;
      const size = actor.scale.y;
      if (!line || line.id !== a.id) {
        line = { sample: null, id: a.id, heard: false, x: a.x, z: a.z, span: 0, next: 0.047 * size };
        scratches.set(f, line);
      }
      line.sample = a;
      const x = a.x + a.dx,
        z = a.z + a.dz;
      const dx = x - line.x,
        dz = z - line.z,
        d = hypot(dx, dz);
      if (d < 0.012 * size) return;
      const h = view.game.h,
        dist = hypot(x - h.x, z - h.z);
      const mx = (line.x + x) * 0.5,
        mz = (line.z + z) * 0.5;
      line.x = x;
      line.z = z;
      const material = FrostFootwork.paving(view.game, mx, mz);
      if (!material || (!hero && dist > 8.42)) return;
      const force = min(1, 0.151 + 0.119 * a.speed);
      line.span += d;
      const film = depth(mx, mz);
      const damp = FrostFoley.filmDepth(film) > 0;
      if (!line.heard && line.span > 0.026 * size) {
        line.heard = true;
        const m = view.camera.matrixWorld.elements;
        const pan = ((x - h.x) * m[0] + (z - h.z) * m[2]) / (hero ? 2.718 : 6.16);
        view.footSound?.({
          scrape: true,
          film,
          sole: hero ? FrostTraction.worn(view.game) : 0,
          x,
          z,
          distance: dist,
          material,
          pan,
          hero,
          force,
          size,
          right: f.d > 0,
          inside: !!view.game.delve,
          id: ++serial,
        });
      }
      if (!view.feedback && (!hero || damp)) return;
      // One low wake on first contact, even if the heel keeps sliding.
      if (damp && !line.wake && line.span > 0.026 * size) {
        view.paving.disturb(mx, mz, view.t, force * film * 0.637, hero);
        line.wake = true;
      }
      const wet = damp || material === "water" || material === "deck";
      const cold = material === "ice" || material === "snow";
      const soft = !wet && (material === "ash" || material === "snow" || material === "earth");
      const angle = Math.atan2(dx, dz);
      const [dark, light] = damp ? palette.water : palette[material];
      const toward = sin(f.heading) * dx + cos(f.heading) * dz;
      const ox = sin(f.heading) * (toward < 0 ? 0.113 : -0.061) * size;
      const oz = cos(f.heading) * (toward < 0 ? 0.113 : -0.061) * size;
      if (material !== "water") {
        const life = soft ? 3.197 : wet ? 1.366 : cold ? 2.443 : 1.937;
        const count = soft || wet ? 2 : 3;
        for (let j = 0; j < count; j++) {
          const field = (j ? (j === 1 ? -0.066 : 0.014) : 0.061) * size;
          const side = soft ? 0.142 : wet ? 0.094 : j === 2 ? 0.012 : 0.024;
          const tint = soft || wet ? dark : j === 1 ? dark : light;
          const strength = (soft ? 0.675 : wet ? 0.549 : j === 2 ? 0.75 : 0.856) * (0.53 + 0.47 * force);
          add(
            mx + ox + (field * dz) / d,
            mz + oz - (field * dx) / d,
            angle,
            1,
            side * size,
            d + 0.0031,
            6,
            life,
            tint,
            strength,
          );
        }
      }
      // Eject powder at regular distances, independent of render rate.
      while (line.next <= line.span) {
        const back = (line.span - line.next) / d;
        const X = x + ox - back * dx,
          Z = z + oz - back * dz;
        line.next += 0.113 * size;
        const r = Art.random(++serial * 1769);
        const grit = wet || soft ? 4 : 2;
        if (wet) add(X, Z, angle, size, 0.52, 0.28, 1, 0.496, light, 0.569);
        else {
          const puff = add(
            X,
            Z,
            angle,
            size,
            0.329,
            0.213,
            2,
            soft ? 0.421 : 0.267,
            material === "ash" ? 0xb5a79b : light,
            (soft ? 0.71 : 0.412) * force,
          );
          puff.y = 0.054;
          puff.dy = 0.21 * force;
          puff.dx = (-dx * 0.134) / d;
          puff.dz = (-dz * 0.134) / d;
        }
        for (let i = 0; i < grit; i++) {
          const theta = angle + (i % 2 ? 1 : -1) * (0.798 + r() * 1.027);
          const q = (0.427 + r() * 0.986) * force;
          const bead = add(
            X,
            Z,
            theta,
            size,
            0.019 + r() * 0.013,
            wet ? 0.057 : 0.031,
            3,
            0.465,
            cold || wet || i === 0 ? light : dark,
            0.93 * force,
          );
          bead.y = 0.047;
          bead.dx = q * sin(theta);
          bead.dz = q * cos(theta);
          bead.dy = (0.471 + r() * (wet ? 1.771 : 1.191)) * force;
        }
      }
    }
    function contact(actor, hero = false, boss = false) {
      const g = actor?.userData.footsteps?.state;
      if (!g || g.freeze || view.build) return;
      for (const f of g.feet) if (f.scuff) scrape(f, hero, actor);
      if ((!hero && !g.canine && view.t < enemyAt) || seen.get(actor) === g.steps) return;
      seen.set(actor, g.steps);
      const h = view.game.h;
      const m = view.camera.matrixWorld.elements;
      for (const f of g.feet) {
        if (!(f.strike > 0)) continue;
        const x = f.stampX,
          z = f.stampZ;
        const distance = hypot(x - h.x, z - h.z);
        if (!hero && distance > 8.42) continue;
        const material = FrostFootwork.paving(view.game, x, z);
        if (!material) continue;
        const size = actor.scale.y * (g.canine ? (f.front ? 0.897 : 0.821) : 1),
          land = f.kind === "land";
        const dx = x - h.x,
          dz = z - h.z;
        const pan = (dx * m[0] + dz * m[2]) / (hero ? 2.718 : 7);
        const o = {
          x,
          z,
          material,
          film: depth(x, z),
          hero,
          boss,
          pan,
          distance,
          right: f.d > 0,
          heading: f.heading,
          sole: hero ? FrostTraction.worn(view.game) : g.canine ? pawTile : 0,
          size,
          force: f.strike,
          land,
          inside: !!view.game.delve,
          id: ++serial,
          actor,
        };
        if (!g.canine) view.footSound?.(o);
        if (view.feedback || hero) emit(o);
        if (!hero && !g.canine) enemyAt = view.t + 0.086;
      }
    }
    // Reuse the footprint batch for the first touch of a hot filing.
    // Reflections lie in the floor plane. A steam puff faces the lens.
    function filing(point, material, angle, energy, age) {
      const size = 0.69 + 0.5 * energy;
      const slick = FrostFoley.filmDepth(depth(point.x, point.z)) > 0;
      if (slick || material === "water" || material === "snow") {
        if (slick || material === "water") {
          const ring = add(point.x, point.z, angle, size, 0.42, 0.42, 1, 0.312, 0xc9f6ff, 0.681 * energy);
          ring.start -= age;
        }
        const steam = add(point.x, point.z, angle, size, 0.132, 0.215, 2, 0.348, 0xc4e2ea, 0.573 * energy);
        steam.start -= age;
        steam.y = 0.047;
        steam.dy = 0.596;
        steam.dx = 0.131 * sin(angle);
        steam.dz = 0.131 * cos(angle);
      } else if (material === "bronze" || material === "stone" || material === "ice") {
        const ice = material === "ice";
        const glow = add(
          point.x,
          point.z,
          angle,
          size,
          0.185,
          ice ? 0.538 : 0.286,
          5,
          ice ? 0.13 : 0.108,
          ice ? 0xffedc2 : 0xffac32,
          (material === "stone" ? 0.403 : 0.576) * energy,
        );
        glow.start -= age;
      }
    }
    function update() {
      mesh.visible = false;
      if (view.build) return;
      const m = view.camera.matrixWorld.elements;
      const street = view.game.town && view.people?.userData.paving;
      let index = 0;
      for (const p of slots) {
        if (!p.life) continue;
        const elapsed = view.t - p.start;
        if (elapsed >= p.life || elapsed < 0) {
          p.life = 0;
          continue;
        }
        const u = elapsed / p.life;
        const x = p.x + p.dx * elapsed,
          z = p.z + p.dz * elapsed;
        let y = p.y + p.dy * elapsed;
        let wx,
          wy,
          wz,
          dx,
          dy,
          dz,
          w = p.width * 0.5,
          h = p.depth * 0.5;
        let alpha = p.opacity;
        if (p.type === 4) {
          const q = elapsed,
            drop = 4.9033 * q * q;
          const base = 0.119 + 0.287 * q;
          const edge = 0.133 + q * p.speed * 1.886;
          alpha *= (1 - u) ** 1.186;
          for (let j = 0; j < 4; j++) {
            const near = j === 0 || j === 3,
              high = j >= 2;
            const a = p.heading + (near ? 0 : p.arc);
            const height = high ? max(0, q * (near ? p.left : p.right) - drop) : 0;
            const top = high ? edge : base;
            position.setXYZ(
              index,
              x + p.scale * sin(a) * top,
              0.033 + height,
              z + p.scale * cos(a) * (top + 0.042),
            );
            color.setXYZW(index, p.rgb.r, p.rgb.g, p.rgb.b, alpha * (high ? 0.98 : 0.29));
            uv.setXY(index, 0.75 + (near ? -0.048 : 0.048), high ? 0.389 : 0.079);
            index++;
          }
          continue;
        }
        if (p.type === 3) {
          y -= 4.9033 * elapsed * elapsed;
          if (y < 0.018) {
            p.life = 0;
            continue;
          }
          alpha *= min(1, y * 14);
        }
        if (p.type === 2) {
          w *= 0.51 + 1.723 * u;
          h *= 0.396 + 1.416 * u;
          alpha *= (1 - u) ** 1.563;
        }
        if (p.type === 3) {
          const vy = p.dy - 9.80665 * elapsed;
          const sx = p.dx * m[0] + vy * m[1] + p.dz * m[2],
            sy = p.dx * m[4] + vy * m[5] + p.dz * m[6];
          const speed = hypot(sx, sy) || 1;
          h += min(0.018, speed * 0.0063);
          wx = (w * (m[0] * sy - m[4] * sx)) / speed;
          wy = (w * (m[1] * sy - m[5] * sx)) / speed;
          wz = (w * (m[2] * sy - m[6] * sx)) / speed;
          dx = (h * (m[0] * sx + m[4] * sy)) / speed;
          dy = (h * (m[1] * sx + m[5] * sy)) / speed;
          dz = (h * (m[2] * sx + m[6] * sy)) / speed;
        } else if (p.type === 2) {
          wx = m[0] * w;
          wy = m[1] * w;
          wz = m[2] * w;
          dx = m[4] * h;
          dy = m[5] * h;
          dz = m[6] * h;
        } else {
          if (p.type === 1) {
            const r = 0.257 + 1.346 * Math.sqrt(u);
            w *= r;
            h *= r;
            alpha *= (1 - u) ** 1.86;
          } else if (p.type === 5) {
            h *= 1 + 0.65 * u;
            alpha *= (1 - u) ** 1.51;
          } else alpha *= min(1, 1.406 * (1 - u));
          wx = cos(p.heading) * w;
          wy = dy = 0;
          wz = -sin(p.heading) * w;
          dx = sin(p.heading) * h;
          dz = cos(p.heading) * h;
        }
        const U = p.type === 5 ? 0 : (p.type % 2) * 0.5,
          V = p.type >= 2 ? 0 : 0.5;
        for (let j = 0; j < 4; j++) {
          const u = j === 1 || j === 2,
            t = j > 1,
            sign = u ? 1 : -1,
            front = t ? 1 : -1;
          const tx = x + sign * wx + front * dx;
          const tz = z + sign * wz + front * dz;
          // Dust and airborne particles rise from one contact. A footprint
          // or skid has corners which may occupy different paving stones.
          const floor = !street ? 0 : p.type === 2 || p.type === 3 ? street(p.x, p.z) : street(tx, tz);
          position.setXYZ(index, tx, y + sign * wy + front * dy + floor, tz);
          color.setXYZW(index, p.rgb.r, p.rgb.g, p.rgb.b, alpha);
          if (p.type === 0) {
            const id = p.sole ?? 0;
            const x = (id % 3) / 6,
              z = 0.75 - Math.floor(id / 3) * 0.25;
            uv.setXY(index, x + (u ? 1 / 6 - 0.002 : 0.002), z + (t ? 0.248 : 0.002));
          } else if (p.type === 6) uv.setXY(index, u ? 0.977 : 0.523, t ? 0.271 : 0.229);
          else uv.setXY(index, U + (u ? 0.496 : 0.004), V + (t ? 0.496 : 0.004));
          index++;
        }
      }
      if (!index) return;
      geo.setDrawRange(0, (index / 4) * 6);
      mesh.visible = true;
      position.needsUpdate = color.needsUpdate = uv.needsUpdate = true;
    }
    return { contact, strike, filing, update, mesh, pound };
  }
  return { create, sample, atlasMap };
})();
