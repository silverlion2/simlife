"use strict";
// Floor previews are the swept union of the actual edges, expanded by
// the knight's support radius. An edge and the cart lantern stay lit only
// while that target can still be contacted. Never depend on shake or audio.
FrostFX.roadborn = (() => {
  const { T, Form, lit, halo, tau } = Art;
  const { Strokes } = FrostFX;
  const R = FrostRoadborn;
  const { sin, cos, min, max, PI, hypot, atan2 } = Math;
  const clamp = (x) => max(0, min(1, x));
  const azure = 0x55efff,
    pear = 0xffe49c,
    copper = 0xf9571d,
    mint = 0x63ffd7;
  const bands = (c, core) => [
    [-0.129, c, 0],
    [-0.048, c, 0.712],
    [0, core, 1],
    [0.039, c, 0.617],
    [0.114, c, 0],
  ];
  function ground(parent, m, name, p, h = 0.093, angle = 0) {
    const o = m.mesh(false);
    o.name = name;
    o.position.set(p.x, h, p.z);
    o.rotation.y = angle;
    parent.add(o);
    return o;
  }
  // Draw a single outline around each swept union. Blending many
  // overlapping translucent capsules would obscure the route surface.
  // The solid outer silhouette is stamped once, then the interior eroded
  // and recoloured. Pixel density follows the warning's size in metres.
  function print(group, s, a, t) {
    const r = t.width + FrostPhysics.knightRadius;
    const n = max(1, Math.ceil((hypot(t.dx, t.dz) + Math.abs(t.arc) * t.tip) / 0.085));
    const poses = Array.from({ length: n + 1 }, (_, k) =>
      R.segment(t, t.first + ((min(a.arrest, t.last) - t.first) * k) / n),
    );
    const xs = poses.flatMap((p) => [p.x, p.xx]),
      zs = poses.flatMap((p) => [p.z, p.zz]);
    const x = min(...xs) - r - 0.302,
      z = min(...zs) - r - 0.302;
    const w = max(...xs) + r + 0.302 - x,
      h = max(...zs) + r + 0.302 - z;
    const map = document.createElement("canvas");
    map.width = Math.ceil(w * 52);
    map.height = Math.ceil(h * 52);
    const c = map.getContext("2d");
    c.scale(map.width / w, map.height / h);
    c.translate(-x, -z);
    c.beginPath();
    c.arc(s.arena.x, s.arena.z, s.arena.r - 0.04, 0, tau);
    c.clip();
    c.lineJoin = c.lineCap = "round";
    const path = new Path2D();
    for (const p of poses) {
      path.moveTo(p.x, p.z);
      path.lineTo(p.xx, p.zz);
    }
    function paint(color, width) {
      c.lineWidth = 2 * (r + width);
      c.strokeStyle = color;
      c.stroke(path);
    }
    paint("#46131b", 0.071);
    paint("#ff8a36", 0.018);
    paint("#ffe5ad", -0.026);
    paint("#e54717", -0.068);
    c.globalCompositeOperation = "destination-out";
    paint("#000", -0.126);
    c.globalCompositeOperation = "source-over";
    paint("rgba(155,40,15,.322)", -0.13);
    const arctic = a.id === 4;
    function arrow(px, pz, angle, k) {
      c.save();
      c.translate(px, pz);
      c.rotate(-angle);
      c.beginPath();
      c.moveTo(0, 0.381 * k);
      c.lineTo(-0.368 * k, -0.139 * k);
      c.lineTo(0, 0.029 * k);
      c.lineTo(0.368 * k, -0.139 * k);
      c.closePath();
      c.strokeStyle = "#46151a";
      c.lineWidth = 0.079;
      c.stroke();
      c.fillStyle = arctic ? "#9af4ff" : "#ffe2a2";
      c.fill();
      c.restore();
    }
    if (t.arc) {
      const count = max(3, Math.ceil((Math.abs(t.arc) * t.tip) / 1.62));
      for (let j = 0; j < count; j++) {
        const angle = t.angle + (t.arc * (j + 0.5)) / count,
          d = t.tip - 0.461;
        arrow(t.x + sin(angle) * d, t.z + cos(angle) * d, angle + (Math.sign(t.arc) * PI) / 2, 0.884);
      }
      if (arctic) {
        c.beginPath();
        c.arc(t.x, t.z, t.heel - r - 0.145, 0, tau);
        c.strokeStyle = "#65ffd6";
        c.lineWidth = 0.076;
        c.stroke();
        c.beginPath();
        c.arc(t.x, t.z, t.heel - r - 0.284, 0, tau);
        c.strokeStyle = "#186661";
        c.lineWidth = 0.057;
        c.stroke();
      }
    } else {
      const n = max(1, Math.ceil((a.arrest * hypot(t.dx, t.dz)) / 1.832));
      for (let j = 0; j < n; j++) {
        const p = R.segment(t, (a.arrest * (j + 0.5)) / n);
        arrow((p.x + p.xx) * 0.5, (p.z + p.zz) * 0.5, a.angle, 1);
      }
    }
    const mask = new T.CanvasTexture(map);
    mask.colorSpace = T.SRGBColorSpace;
    mask.anisotropy = 4;
    const o = new T.Mesh(
      new T.PlaneGeometry(w, h),
      new T.MeshBasicMaterial({ map: mask, transparent: true, depthWrite: false }),
    );
    o.name = "Swept warning · " + a.move.name;
    o.position.set(x + w * 0.5, 0.082 + t.first * 0.019, z + h * 0.5);
    o.rotation.x = -PI / 2;
    group.add(o);
    return o;
  }
  function arrow(m, x, z, a, k, c) {
    const at = (h, v) => [x + k * (cos(a) * h + sin(a) * v), 0, z + k * (cos(a) * v - sin(a) * h)];
    for (const d of [-1, 1]) m.triangle(at(0, 0.369), at(0, 0.121), at(d * 0.318, -0.156), c, 0.981);
  }
  function cartAlarm(group, cart) {
    const m = new Strokes();
    m.ring(2.043, [
      [-0.227, copper, 0],
      [-0.086, 0x471922, 0.902],
      [-0.021, 0xff7418, 1],
      [0.032, pear, 1],
      [0.118, 0x661c0f, 0.979],
      [0.218, copper, 0],
    ]);
    for (let j = 0; j < 8; j++) {
      const a = (tau * j) / 8;
      arrow(m, 2.291 * sin(a), 2.291 * cos(a), a + PI, 0.963, pear);
    }
    const ring = ground(group, m, "Wagon in sweep", cart, 0.12);
    const beacon = new Strokes();
    for (const d of [-1, 1]) {
      beacon.triangle([0, 0.177, 0], [0, 0, 0], [d * 0.423, 0.413, 0], pear);
      beacon.triangle([0, 1.062, 0], [d * 0.119, 1.062, 0], [0, 0.481, 0], 0xff8d29);
      beacon.triangle([0, 0.424, 0], [d * 0.081, 0.388, 0], [0, 0.31, 0], pear);
    }
    const mark = beacon.mesh(false);
    mark.name = "Wagon lantern";
    group.add(mark);
    return (view, a, s) => {
      const warn = R.threatens(a);
      mark.visible = ring.visible = warn;
      ring.material.opacity = 0.81 + 0.185 * sin(12.772 * s.clock);
      mark.position.set(cart.x, 2.933 + 0.113 * sin(9.28 * s.clock), cart.z);
      if (view.camera) mark.quaternion.copy(view.camera.quaternion);
    };
  }
  function exhaust(group, a, s) {
    const m = new Strokes();
    const half = Math.acos(0.543);
    const rClipping = max(1.72, min(3.41, s.arena.r - hypot(a.x - s.arena.x, a.z - s.arena.z) - 0.251));
    m.ring(rClipping, bands(0x0a634e, mint), PI - half, half * 2);
    m.ring(
      rClipping - 0.161,
      [
        [-0.138, 0x13342a, 0],
        [0, mint, 0.561],
        [0.037, mint, 0],
      ],
      PI - half,
      half * 2,
    );
    for (const side of [-1, 1]) {
      const q = PI + half * side;
      m.band(2, bands(0x09332f, mint), (u, w) => {
        const r = 1.203 + (rClipping - 1.203) * u;
        return [r * sin(q) + w * cos(q), 0, r * cos(q) - w * sin(q)];
      });
    }
    for (let j = -2; j <= 2; j++) {
      const q = PI + 0.379 * j;
      const r = rClipping - 0.349;
      arrow(m, sin(q) * r, cos(q) * r, q - PI, 1.172, mint);
    }
    const ring = ground(group, m, "Return to furnace", a, 0.117, a.angle);
    const pos = R.world(a, 0, -1.31);
    const brackets = new Strokes();
    for (const d of [-1, 1]) {
      brackets.triangle([0, 0.005, 0], [d * 0.339, 0.353, 0], [0, 0.172, 0], mint, 0.994);
      brackets.triangle([0, 0.22, 0], [d * 0.311, 0.53, 0], [0, 0.329, 0], 0xd4fff2, 0.942);
    }
    const icon = brackets.mesh(false);
    icon.name = "Rear valve";
    group.add(icon);
    const flame = halo(0xff8c29, 1.63, 0.691);
    flame.position.set(pos.x, 1.673, pos.z);
    group.add(flame);
    return (s) => {
      const open = R.vent(s);
      ring.visible = flame.visible = icon.visible = open;
      icon.position.set(pos.x, 2.351 + 0.067 * sin(7.86 * s.clock), pos.z);
      icon.rotation.y = a.angle;
      ring.material.opacity = 0.842 + 0.158 * sin(s.clock * 9.17);
      flame.material.opacity = (a.pins === 1 ? 0.881 : 0.517) + 0.113 * sin(11.474 * s.clock);
    };
  }
  function streak(group, t, a) {
    const length = t.tip - t.heel;
    const m = new Strokes(),
      onIce = a.id >= 4;
    const tint = onIce ? azure : copper;
    const slices = [
      [-1, tint, 0],
      [-0.467, tint, 0.44],
      [-0.131, 0xfff2ba, 0.891],
      [0, 0xffffff, 1],
      [0.122, 0xfef9bc, 0.931],
      [0.449, tint, 0.398],
      [1, tint, 0],
    ];
    const laser = a.id === 4;
    if (laser) {
      for (const k of [0, PI / 2]) {
        m.band(8, slices, (u, w) => [w * cos(k) * 0.421, w * sin(k) * 0.421, u * length]);
        // The first two metres are the unfocused cone inside the safe
        // pocket. Its colour changes at the first damaging crystal.
        m.band(
          4,
          [
            [-1, mint, 0],
            [0, mint, 0.491],
            [1, mint, 0],
          ],
          (u, w) => [w * cos(k) * 0.211, w * sin(k) * 0.211, (u - 1) * 1.53],
        );
      }
      for (let j = 0; j < 3; j++) {
        const theta = (j * tau) / 3;
        m.band(
          48,
          [
            [-0.038, azure, 0.188],
            [0, 0xf0feff, 0.916],
            [0.044, azure, 0.143],
          ],
          (u, w) => {
            const a = theta + u * 12.91,
              r = 0.219 + 0.044 * cos(16.64 * u) + w;
            return [cos(a) * r, sin(a) * r, u * length];
          },
        );
      }
    } else {
      m.band(9, slices, (u, w) => [w * t.width, 0.033, u * length]);
    }
    const o = m.mesh();
    o.name = laser ? "Focused ice ray" : "Live edge";
    group.add(o);
    const floor = new Strokes();
    floor.band(6, bands(0xea5c19, pear), (u, w) => [w, 0, u * length]);
    const gauge = ground(group, floor, "Moving strike", a, 0.119);
    return (s, view) => {
      const live = s.phase === "move" && a.at >= t.first && a.at <= t.last;
      const p = R.segment(t, live ? a.at : t.first);
      const angle = atan2(p.xx - p.x, p.zz - p.z);
      o.visible = live && (laser || view.feedback !== 0);
      o.position.set(p.x, p.y, p.z);
      o.rotation.set(0, angle, laser ? s.clock * 4.77 : 0, "YXZ");
      gauge.visible = live;
      gauge.rotation.y = angle;
      gauge.position.set(p.x, 0.119, p.z);
    };
  }
  // One instanced draw of breath, escaping steam or gathering hoarfrost.
  // The emitting position is sampled in the past, so a plume at speed
  // trails the source rather than sliding over the ground with the rig.
  function atmosphere(group, a, s, view) {
    const n = view.quality === "fast" ? 22 : 36;
    const mat = new T.MeshBasicMaterial({
      map: Art.haze,
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      forceSinglePass: true,
      blending: T.AdditiveBlending,
    });
    const mist = new T.InstancedMesh(new T.PlaneGeometry(1, 1), mat, n);
    mist.name = ["Hoof spray and breath", "Pressure exhaust", "Ice motes"][s.zone];
    mist.frustumCulled = false;
    mist.instanceMatrix.setUsage(T.DynamicDrawUsage);
    group.add(mist);
    const p = new T.Object3D(),
      color = new T.Color();
    const seed = Art.random(13031 + a.id * 1733);
    const parts = Array.from({ length: n }, (_, i) => ({
      side: i % 2 === 0 ? 1 : -1,
      jitter: seed() - 0.5,
      t: seed(),
      speed: 0.627 + 0.765 * seed(),
      yaw: seed() * tau,
    }));
    const clock = s.clock;
    return () => {
      mist.visible = view.feedback !== 0;
      if (!mist.visible) return;
      const age = max(0, s.clock - clock);
      const swing = s.phase === "move";
      const before = (elapsed) => {
        const u = max(0, a.at - elapsed / a.span);
        const prep = clamp((age - elapsed) / a.tell);
        return R.body(a, u, prep);
      };
      const count = view.feedback === 2 ? n : Math.ceil(n * 0.71);
      mist.count = count;
      if (view.camera) p.quaternion.copy(view.camera.quaternion);
      for (let i = 0; i < count; i++) {
        const q = parts[i],
          k = (q.t + age * q.speed * 1.603) % 1,
          d = q.side;
        const time = (k * 0.566) / q.speed;
        const live = sin(k * PI) * clamp(age * 5.127);
        let x, y, z, w, h, source, strength;
        if (!s.zone) {
          if (i % 4 < 2) {
            source = before(time * 0.47);
            x = d * (0.391 + 0.276 * k) + 0.296 * q.jitter;
            z = 0.897 - k * 1.281 + 0.127 * sin(q.yaw);
            y = 0.107 + k * (0.168 + 0.243 * q.jitter);
            w = h = 0.356 + 0.646 * k;
            strength = live * (swing ? 0.434 : 0.169);
            color.set(0xeab277);
          } else {
            source = before(time * 0.44);
            x = d * (0.121 + 0.128 * k) + q.jitter * 0.263;
            z = 2.019 + 0.472 * k;
            y = 0.328 + 0.28 * (1 - a.prep) + k * (0.507 + 0.372 * q.jitter);
            w = 0.283 + 0.814 * k;
            h = w * 0.817;
            strength = live * 0.207 * a.prep;
            color.set(0xe1eeff);
          }
        } else if (s.zone === 1) {
          source = before(time * 0.686);
          const steam = i % 4 < 2;
          x = d * 0.76 + 0.381 * k * q.jitter;
          y = 2.517 + k * (steam ? 1.147 : 0.866);
          z = -0.676 - k * 0.432 + 0.169 * sin(q.yaw) * k;
          w = steam ? 0.571 + 0.847 * k : 0.123;
          h = steam ? w * 0.871 : 0.219;
          strength = 0.627 + sin(17.214 * s.clock + 1.038 * d) * 0.193;
          strength *= (steam ? 0.227 : 0.937) * live * (0.341 + a.prep * 0.731);
          color.set(steam && k > 0.241 ? 0xb7bac6 : k < 0.163 ? 0xffad3c : 0xff5b18);
        } else {
          const r = (1 - k) * 1.413 + 0.181;
          const arc = q.yaw + age * 1.764;
          source = before(time * 0.187);
          x = sin(arc) * r;
          y = 1.409 + cos(arc) * r;
          z = 1.249 + (1 - k) * q.speed;
          if (a.id === 5) {
            source = before(time * 0.618);
            x = a.side * (1.137 + q.t * 2.27);
            y = 1.052 + 0.389 * k * q.jitter;
            z = 0.411 - k * 0.538;
          }
          w = 0.171 + 0.209 * q.speed;
          h = w;
          strength = live * 1.32 * a.prep;
          color.set(i % 3 === 0 ? 0xb5ffff : 0x29cbff);
        }
        const at = R.world(source, x, z);
        p.position.set(at.x, y, at.z);
        p.scale.set(w, h, 1);
        p.updateMatrix();
        mist.setMatrixAt(i, p.matrix);
        mist.setColorAt(i, color.multiplyScalar(strength));
      }
      mist.instanceMatrix.needsUpdate = mist.instanceColor.needsUpdate = true;
    };
  }
  function warning(view, p) {
    const { state: s, action: a } = p;
    const group = new T.Group();
    group.name = "Caravan · " + a.move.name;
    const lanes = a.tracks.map((t) => ({
      track: t,
      map: print(group, s, a, t),
      stroke: streak(group, t, a),
    }));
    const spray = atmosphere(group, a, s, view);
    const lamp = a.cartThreat ? cartAlarm(group, view.game.caravan.cart) : null;
    const valve = a.id === 3 ? exhaust(group, a, s) : null;
    const wave = new Strokes();
    wave.ring(1.667, bands(a.id >= 4 ? azure : copper, pear));
    const ring = ground(group, wave, "Pressure warning", a, 0.109);
    // The renderer retires a timed object by its own elapsed seconds.
    // A frozen warden can pause in mid-swing for longer than that. Keep
    // the warning alive until the actual contact window ends.
    let timer;
    const update = () => {
      group.visible = !view.game.result && s.action === a && R.active(s);
      if (timer) timer.age = group.visible ? 0 : timer.life;
      if (!group.visible) return;
      ring.visible = s.phase === "tell";
      ring.scale.setScalar(1.259 - 0.521 * a.prep);
      ring.material.opacity = 0.671 + 0.269 * a.prep;
      for (const { track, map, stroke } of lanes) {
        map.visible = a.at <= track.last;
        const delay = track.first - a.at;
        const gated = delay > 0 && a.id === 3;
        map.material.opacity =
          s.phase === "move"
            ? gated
              ? 0.514
              : 0.866
            : (gated ? 0.636 : 0.901) + 0.094 * sin(13.686 * s.clock + track.first * 3.84);
        stroke(s, view);
      }
      spray();
      valve?.(s);
      lamp?.(view, a, s);
    };
    update();
    view.timed(group, a.tell + a.span + 2.04, update);
    timer = view.fx?.find((f) => f.o === group);
  }
  function burst(view, p) {
    if (view.feedback === 0) return;
    const { state: s, zone } = p;
    const cold = zone === 2;
    const m = new Strokes(),
      group = new T.Group();
    m.ring(0.947, bands(cold ? azure : copper, cold ? 0xe3fffd : pear));
    const ring = ground(group, m, "Stagger", p, 0.133);
    const rand = Art.random(5317 + zone * 576);
    const count = view.feedback === 2 ? 16 : 8;
    const chips = [];
    const geometry = new T.OctahedronGeometry(0.5);
    const material = new T.MeshPhongMaterial({
      color: cold ? 0x7bdedf : zone === 1 ? 0xd97235 : 0xcd9f6b,
      emissive: cold ? 0x185581 : 0x65251c,
    });
    const pieces = new T.InstancedMesh(geometry, material, count);
    pieces.frustumCulled = false;
    const bit = new T.Object3D();
    for (let j = 0; j < count; j++) {
      const a = s.owner.angle + PI / 2 + rand() * PI;
      chips.push({
        x: sin(a),
        z: cos(a),
        lift: rand() * 3.362 + 1.687,
        speed: 1.878 + rand() * 3.4,
        size: 0.085 + 0.086 * rand(),
      });
    }
    group.add(pieces);
    const tick = (u) => {
      ring.scale.setScalar(0.61 + 1.672 * Math.sqrt(u));
      ring.material.opacity = (1 - u) ** 2;
      chips.forEach((c, i) => {
        const t = 0.862 * u;
        const y = (p.y ?? 1.267) + t * c.lift - 9.81 * t * t;
        const q = max(0, y) + 0.181 * Math.abs(min(y, 0)) * Math.exp(2.184 * min(0, y));
        const dist = t * c.speed * (1 - 0.178 * t);
        bit.position.set(p.x + dist * c.x, max(0.049, q), p.z + dist * c.z);
        bit.rotation.set(c.x + 19.24 * t, c.z, 5.52 * c.lift * t);
        const k = c.size * clamp((1 - u) * 3.174);
        bit.scale.set(k * 0.43, k * 1.292, k * 0.703);
        bit.updateMatrix();
        pieces.setMatrixAt(i, bit.matrix);
      });
      pieces.instanceMatrix.needsUpdate = true;
    };
    tick(0);
    view.timed(group, 0.862, tick);
  }
  function event(view, p) {
    if (p.kind === "tell") warning(view, p);
    else if (["vent", "wall", "landing", "parry", "pin", "break", "arrest"].includes(p.kind)) burst(view, p);
  }
  function message(p, say) {
    const a = p.action;
    if (p.kind === "tell") say((a.cartThreat ? "灯车受威胁　·　" : "") + a.move.cue, a.tell * 1000 + 146);
    else if (p.kind === "pin") say("炉闩已松　·　再击背炉", 958);
    else if (p.kind === "vent") say("炉压泄尽　·　闸刀停摆", 1212);
    else if (p.kind === "wall") say("鹿角撞壁　·　趁势追击", 1148);
    else if (p.kind === "landing") say("低掠落空　·　追击翼根", 1062);
  }
  return { event, message };
})();
