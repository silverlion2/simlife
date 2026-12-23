"use strict";
// Tangible contact comes from the point of impact. Sparks and chips follow
// short ballistic arcs. Their tails are oriented to screen-space velocity.
// This pass never consumes a combat roll or changes a hit box.
FrostFX.contact = (() => {
  const { T, pi, tau, random } = Art,
    { Strokes } = FrostFX;
  const metal = [0xffa232, 0xfff9b8],
    gem = [0x52cfff, 0xd7fdff];
  const palettes = {
    plate: metal,
    bronze: [0xff7b24, 0xfff191],
    leather: [0xb85a2c, 0xfdb37a],
    hide: [0x9e2013, 0xd28153],
    stone: [0xbd956f, 0xf2d6bd],
    bone: [0xd8ca9b, 0xfbedd6],
    bell: [0xffc03c, 0xffffdd],
    cloth: [0xf4774c, 0xffd3a1],
    wood: [0xe38834, 0xffdf93],
    scale: [0x35ffc5, 0xb0ffee],
    crystal: gem,
  };
  const school = [null, [0xff4b1a, 0xffc452], gem, [0xae6dff, 0xffe4ff]];
  // Gleams are authored in the original oblique camera plane. Aim the
  // plane at the active lens, including shoulder orbit and a photo freeze.
  const flatten = new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), Math.atan2(0.621, 0.784));
  function burst(view, p) {
    const fade =
      p.source.endsWith("Gate") ||
      p.source === "starFire" ||
      p.source === "starArc" ||
      p.source === "sigil" ||
      p.source === "echo" ||
      p.source === "scorch";
    const style = p.caught
      ? p.caught.strong
        ? [0xffab38, 0xfffada]
        : [0x65e8ff, 0xfcfeff]
      : p.defender
        ? [0xff4131, 0xffdc9d]
        : p.star >= 0
          ? school[p.star] || metal
          : school[p.school] || palettes[p.material];
    const [hot, bright] = style;
    const seed = random((++view.impactId * 6539 + p.n * 131) | 0);
    const dot = p.point;
    const hard = FrostPhysics.surfaces[p.material][0] > 0.18;
    const sparks = p.school || p.star >= 0 || hard;
    const returned = p.source === "riposte";
    const multiplier = returned ? 0.27 : p.bump ? 0.66 : sparks ? 1 : 0.573;
    const count =
      multiplier *
      (view.quality === "fast" ? 0.68 : 1) *
      (fade ? 6 : p.broken ? 35 : p.heavy || p.lethal ? 28 : p.crit ? 22 : 16);
    const s = Math.sin(p.angle),
      c = Math.cos(p.angle);
    const distance =
      p.deep != null
        ? [0.464, 0.688, 0.839, 0.817, 0.987][p.deep]
        : p.boss
          ? view.game.zone >= 3
            ? 1.34
            : 0.652
          : 0.298;
    const joint = p.caught
      ? p.point
      : p.bump
        ? FrostFX.surface.fixture(view, p)
        : (FrostFX.surface.resolve(view, p) ?? Art.plates.position(view, p));
    const lift =
      joint?.y ??
      (p.deep != null
        ? [1.171, 1.083, 2.231, 1.588, 1.863][p.deep]
        : p.shell
          ? [0.783, 1.1, 1.472][p.shell - 1]
          : p.creature
            ? [1.16, 0.915, 1.597][p.creature - 1]
            : p.boss
              ? view.game.zone >= 3
                ? 2.47
                : 1.78
              : 1.31);
    const x = joint?.x ?? p.x - s * distance,
      z = joint?.z ?? p.z - c * distance;
    const strength = (p.boss ? 1.16 : 1) * Math.sqrt(p.force) * (p.bump ? 0.821 : 1);
    const spread = dot?.across ? dot.edge : dot?.drop ? p.angle + pi : p.angle;
    if (
      !fade &&
      (!returned || p.part != null) &&
      (p.bump || !sparks || p.heavy || p.crit || p.broken || p.part != null)
    )
      FrostFX.surface.splinters(view, p, x, lift, z, spread, strength, seed);
    const lifetime = fade ? 0.274 : p.heavy || p.lethal ? 0.631 : 0.48;
    const debris = new Strokes();
    const stream = [];
    for (let i = 0; i < count; i++) {
      const chip = i % 4 === 3;
      const a =
        (i % 3 === 0 ? seed() * tau : (seed() - 0.5) * (dot?.thrust ? 1.469 : dot?.across ? 1.613 : 2.613)) +
        spread;
      const base = (i % 3 === 0 ? 2 + seed() * 4 : 4 + seed() * 7.8) * strength;
      const speed = (chip ? base * 0.81 : base * 1.23) * (sparks ? 1 : 0.553);
      const dx = Math.sin(a) * speed,
        dz = Math.cos(a) * speed,
        dy =
          (p.ground
            ? 1.57 + seed() * 6.63
            : seed() * 9.6 - 2.46 + (dot?.drop ? -3.24 : dot?.across ? dot.vertical * 3 : 0)) *
          strength *
          (sparks ? 1 : 0.711);
      const len = chip ? 0.023 : seed() * 0.051 + 0.018;
      const width = chip ? 0.044 + seed() * 0.029 : seed() * 0.021 + 0.012;
      const life = (0.49 + seed() * 0.51) * lifetime;
      stream.push({ dx, dy, dz, len, width, life, chip });
      const k = i * 4;
      debris.point([0, 0, 0], chip ? bright : 0xffffff, 1);
      debris.point([0, 0, 0], hot, 1);
      debris.point([0, 0, 0], chip ? hot : bright, 0.96);
      debris.point([0, 0, 0], hot, chip ? 0.93 : 0);
      debris.indices.push(k, k + 1, k + 2, k + 2, k + 1, k + 3);
    }
    const mesh = debris.mesh();
    mesh.position.set(x, lift, z);
    mesh.frustumCulled = false;
    const a = mesh.geometry.attributes.position;
    view.timed(mesh, lifetime, (u) => {
      const seconds = u * lifetime;
      const m = view.camera.matrixWorld.elements;
      for (let i = 0; i < stream.length; i++) {
        const { dx, dy, dz, len, width, life, chip } = stream[i],
          k = i * 4;
        const t = Math.min(seconds, life),
          v = t / life;
        const drag = chip ? 1 : 3.9;
        const d = (1 - Math.exp(-t * drag)) / drag;
        const px = dx * d,
          pz = dz * d,
          py = Math.max(-lift + 0.021, dy * d - 10.9 * t * t);
        const slowing = 1 - d * drag;
        const vx = dx * slowing,
          vz = dz * slowing;
        const h = py <= -lift + 0.021 ? 0 : dy * slowing - 21.8 * t;
        const trail = len * (1 - 0.78 * v);
        const angle = chip
          ? seconds * 17 + i
          : Math.atan2(vx * m[4] + h * m[5] + vz * m[6], vx * m[0] + h * m[1] + vz * m[2]);
        const w = width * (1 - v * v);
        const wx = Math.sin(angle) * w,
          wy = -Math.cos(angle) * w;
        const bx = px - vx * trail * 0.35,
          by = py - h * trail * 0.35,
          bz = pz - vz * trail * 0.35;
        const sx = wx * m[0] + wy * m[4],
          sy = wx * m[1] + wy * m[5],
          sz = wx * m[2] + wy * m[6];
        a.setXYZ(k, px, py, pz);
        a.setXYZ(k + 1, bx + sx, by + sy, bz + sz);
        a.setXYZ(k + 2, bx - sx, by - sy, bz - sz);
        a.setXYZ(k + 3, px - vx * trail, py - h * trail, pz - vz * trail);
      }
      a.needsUpdate = true;
      mesh.material.opacity = 1 - u * u;
    });
    if (fade || (returned && !p.lethal && !p.broken)) return;
    if (!view.flare || view.flare.strength <= strength || view.flare.time > 0.055)
      view.flare = { x, z, y: lift + 0.82, hot, strength, time: 0 };
    if ((p.bump && !sparks) || (!sparks && !p.lethal && !p.heavy && !p.broken)) return;
    const gleam = new Strokes();
    const turns = p.heavy ? 9 : 6;
    for (let j = 0; j < turns; j++) {
      const theta = (j * tau) / turns + (p.heavy ? 1.38 : p.yaw * 0.38) + seed() * 0.067;
      const L = j === 0 || j === turns / 2 ? 1.23 : 0.26 + seed() * 0.4;
      const dx = Math.cos(theta) * L,
        dy = Math.sin(theta) * L;
      gleam.ribbon(
        [
          [0, 0, 0, 0.219],
          [dx * 0.32, dy * 0.25, -dy * 0.2, 0.111],
          [dx, dy * 0.784, -dy * 0.621, 0.002],
        ],
        j === 0 ? bright : hot,
      );
    }
    const star = gleam.mesh();
    star.position.set(x, lift, z);
    star.material.depthTest = false;
    star.renderOrder = 6;
    view.timed(star, p.caught ? 0.125 : p.heavy ? 0.193 : 0.142, (u) => {
      star.quaternion.copy(view.camera.quaternion).multiply(flatten);
      star.scale.setScalar(
        (p.caught ? 0.499 : p.bump ? 0.43 : sparks ? 0.819 : 0.594) * strength * (0.63 + 1.46 * u),
      );
      star.material.opacity = (1 - u) ** 1.46;
    });
    if (p.caught || p.bump || (!p.broken && !p.lethal && !p.heavy)) return;
    const shock = new Strokes();
    for (let j = 0; j < 11; j++) {
      const arc = seed() * 0.35 + 0.116;
      const r = (1.12 + seed() * 0.68) * (p.broken ? 1.32 : 1);
      const v = (j * tau) / 11;
      shock.ring(
        r,
        [
          [-0.36, hot, 0],
          [-0.14, hot, 0.26],
          [0, bright, 0.94],
          [0.031, hot, 0],
        ],
        v,
        arc,
      );
      for (let k = 0; k < 3; k++) {
        const angle = v + seed() * arc,
          l = 0.57 + seed();
        const at = (a, d, y) => [Math.sin(a) * d, y, Math.cos(a) * d];
        shock.triangle(
          at(angle - 0.014, r, 0.012),
          at(angle + 0.021, r, 0.012),
          at(angle, r + l * 0.48, l * seed() * 0.4),
          hot,
          0.81,
        );
      }
    }
    const floor = shock.mesh();
    floor.position.set(p.x, 0.119, p.z);
    view.timed(floor, 0.419, (u) => {
      floor.scale.setScalar(strength * (1.1 - (1 - u) ** 3 * 0.74));
      floor.material.opacity = (1 - u) ** 1.68;
    });
  }
  function prepare(view, e) {
    const wind = e.wind;
    const cue = new Strokes();
    const profile = [
      [-0.78, 0xf12113, 0],
      [-0.28, 0xf23b0d, 0.29],
      [-0.057, 0xff6634, 0.66],
      [0, 0xffdfa1, 1],
      [0.061, 0xff4410, 0],
    ];
    if (wind.ranged) {
      cue.ring(0.58, profile);
      cue.ribbon(
        [
          [0, 0, 0.42, 0.2],
          [0, 0, 1.1, 0.09],
          [0, 0, wind.range, 0.023],
        ],
        0xff5329,
        0.62,
      );
    } else {
      // Collision uses the same reach and cos(angle) > .16.
      const sweep = Math.acos(0.16);
      cue.ring(wind.range, profile, -sweep, sweep * 2);
      for (const a of [-sweep, sweep])
        cue.ribbon(
          [
            [0, 0, 0, 0],
            [Math.sin(a) * wind.range, 0, Math.cos(a) * wind.range, 0.068],
          ],
          0xff4723,
        );
    }
    const arc = cue.mesh(false);
    arc.rotation.y = wind.angle;
    view.timed(arc, wind.max + 0.089, (u) => {
      arc.position.set(e.x, 0.086, e.z);
      arc.visible = e.wind === wind && e.hp > 0;
      arc.material.opacity = 0.53 + 0.47 * u;
    });
  }
  function swing(view, p) {
    const cut = new Strokes();
    cut.band(
      27,
      [
        [-0.51, 0xfe3a12, 0],
        [-0.07, 0xff692d, 0.61],
        [0, 0xffe7ab, 0.94],
        [0.047, 0xff4112, 0],
      ],
      (u, w) => {
        const a = (u - 0.5) * 2.6,
          r = p.range + w * Math.sin(Math.PI * u);
        return [Math.sin(a) * r, 1.32 - 0.73 * u, Math.cos(a) * r];
      },
    );
    const edge = cut.mesh();
    edge.position.set(p.x, 0, p.z);
    view.timed(edge, 0.216, (t) => {
      edge.rotation.y = p.angle + 0.45 - 0.92 * t;
      edge.material.opacity = 1 - t * t;
    });
  }
  function event(view, type, p) {
    if (type === "deflect" && p.block) {
      const point = FrostFX.surface.parry(view, p);
      if (!point) return;
      const b = p.block;
      p = {
        ...p,
        source: type,
        caught: b,
        point,
        angle: p.angle + b.angle,
        force: (p.strong ? 1.05 : 0.83) * b.load,
        n: 31 + b.id,
        yaw: b.side || 0.13,
        material: point.material,
        star: -1,
        school: 0,
        heavy: p.strong,
      };
      burst(view, p);
      return;
    }
    if (
      type === "contact" &&
      p.defender &&
      view.game.art.block &&
      view.game.art.recoil > 0 &&
      (p.source === "claw" || p.source === "missile")
    )
      return;
    if (type === "guarded") {
      view.text.push({ x: p.x, z: p.z, t: 0, side: 0, s: "格挡", c: "#97e8ff", title: true });
      view.pulse(p, 0x7ddfff, 1.28);
      return;
    }
    if (type === "ignite") {
      const ash = new Strokes();
      for (let i = 0; i < 12; i++) {
        const theta = (i * tau) / 12;
        const r = 0.439 + 0.15 * Math.sin(i);
        const path = [];
        for (let k = 0; k < 7; k++) {
          const a = theta + 0.137 * k;
          path.push([
            Math.sin(a) * r,
            0.09 + k * (0.135 + 0.055 * Math.sin(i)),
            Math.cos(a) * r,
            k === 6 ? 0.004 : 0.217 - k * 0.031,
          ]);
        }
        ash.ribbon(path, i % 3 === 0 ? 0xffbb21 : 0xff5426, 0.841);
      }
      const flame = ash.mesh();
      const active = p.scorch;
      view.timed(flame, 3.09, (u) => {
        flame.visible = p.hp > 0 && p.scorch === active;
        flame.position.set(p.x, 0.053, p.z);
        flame.rotation.y = u * 8.97;
        flame.scale.setScalar((p.kind === 2 ? 1.79 : 0.96) * (1 + 0.08 * Math.sin(u * 53)));
      });
      return;
    }
    if (type === "instrument") {
      const zone = view.game.zone;
      view.pulse(p, [0xffbe63, 0xff4a11, 0x776aff][zone], 2.67);
      if (zone === 1) {
        const link = new Strokes();
        for (let i = 0; i < 28; i++) {
          const x = i / 28;
          const w = i % 2 ? 0.021 : 0.052;
          link.ribbon(
            [
              [x, 0, 0, 0.011],
              [x + 0.013, w, 0, 0.052],
              [x + 0.033, 0, 0, 0.011],
            ],
            0xff703c,
          );
          link.ribbon(
            [
              [x, 0, 0, 0.011],
              [x + 0.013, -w, 0, 0.044],
              [x + 0.033, 0, 0, 0.011],
            ],
            0xffac3a,
          );
        }
        const o = link.mesh(),
          h = view.game.h;
        view.timed(o, p.castLength, (u) => {
          o.visible = p.castTime > 0 && p.hp > 0 && h.inv <= 0 && Frost.distance(p, h) < 8;
          o.position.set(p.x, 1.279, p.z);
          o.scale.x = Frost.distance(p, h);
          o.rotation.y = Math.atan2(p.z - h.z, h.x - p.x);
          o.material.opacity = 0.8 + 0.18 * Math.cos(u * 53);
        });
      }
      return;
    }
    if (type === "readyStrike") return prepare(view, p);
    if (type === "counter") return swing(view, p);
    if (type === "collision" || type === "obstacle" || type === "groundStrike")
      p = { ...p, source: type, star: -1, school: 0, n: Math.round(p.speed * 11), bump: true };
    else if (type !== "contact") return;
    burst(view, p);
    if (!view.feedback || p.force < 0.48 || p.source.endsWith("Gate")) return;
    // Multiple enemies hit in one sweep share the largest impulse.
    const power =
      (p.bump ? 0.477 : 1) *
      (view.feedback === 2 ? 1.57 : 1) *
      Math.min(1.53, p.force + (p.broken ? 0.39 : p.defender ? 0.131 : 0));
    const duration = p.broken || p.heavy ? 0.223 : 0.16;
    const amount = (p.broken ? 0.189 : p.lethal || p.crit ? 0.124 : 0.069) * power;
    if (!view.impulse || view.impulse.amount < amount || view.impulse.age > 0.089) {
      view.impulse = { age: 0, amount, duration, angle: p.angle + 0.245 * p.yaw };
    }
    if (p.bump) return;
    const hold = p.broken
      ? 0.061
      : p.lethal && p.boss
        ? 0.077
        : p.heavy
          ? 0.044
          : p.crit
            ? 0.03
            : p.source === "blade"
              ? 0.014
              : 0;
    if (hold && (view.t >= view.freeAt || view.hold > 0)) {
      view.hold = Math.max(view.hold, hold * (view.feedback === 2 ? 1.24 : 1));
      view.freeAt = view.t + 0.138;
    }
  }
  function camera(view, dt) {
    const j = view.impulse;
    if (!j) return view.focus;
    const u = j.age / j.duration;
    j.age += dt;
    if (u >= 1) {
      view.impulse = null;
      return view.focus;
    }
    const delta = j.amount * Math.cos(u * 10.12) * (1 - u) ** 2;
    return {
      x: view.focus.x + Math.sin(j.angle) * delta,
      z: view.focus.z + Math.cos(j.angle) * delta * 1.33,
    };
  }
  return { event, camera };
})();
