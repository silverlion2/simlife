"use strict";
// All flight positions come from collision objects. Only the bloom,
// ribbon width and muzzle recovery are functions of presentation time.
FrostFX.volley = (() => {
  const { T, Form, pi, tau, lit, halo } = Art;
  const { Strokes } = FrostFX,
    B = FrostBallistics;
  const pearl = 0xffffe6,
    mint = 0x71ffad,
    amber = 0xffab3e,
    star = 0xa976ff,
    ice = 0x66deff;
  const polar = (a, r, y = 0) => [Math.sin(a) * r, y, Math.cos(a) * r];
  function slash(c, r, opacity = 1) {
    return [
      [-r, c, 0],
      [-0.37 * r, c, 0.31 * opacity],
      [0, pearl, 0.93 * opacity],
      [0.108 * r, c, 0.71 * opacity],
      [r, c, 0],
    ];
  }
  function fan(view, p, style) {
    const g = view.game,
      a = g.art,
      serial = a.serial;
    const group = new T.Group(),
      strokes = new Strokes();
    strokes.band(
      1,
      [[-1, mint, 0.074], [-0.5, mint, 0.167], ...slash(mint, 0.35), [0.5, mint, 0.167], [1, mint, 0.074]],
      (u, x) => [x, 0, u],
    );
    for (const d of [-1, 1])
      for (let j = 1; j <= 4; j++) {
        strokes.triangle(
          [0.8 * d, 0, 0.25 * j - 0.032],
          [0.85 * d, 0, 0.25 * j - 0.012],
          [0, 0.011, 0.25 * j],
          d === 1 ? pearl : style.color,
          0.77,
        );
      }
    const lanes = strokes.mesh();
    // Draw the actual release angles. Each lane ends at the first wall.
    for (let i = 0; i < 9; i++) group.add(i ? lanes.clone() : lanes);
    view.timed(group, style.wind + 0.122, () => {
      group.visible = a.held && serial === a.serial;
      if (!group.visible) return;
      const b = FrostFencing.shape(g);
      group.position.set(b.x, 0.072, b.z);
      const turns = B.offsets(b.count, b.half);
      for (let i = 0; i < group.children.length; i++) {
        const item = group.children[i];
        item.visible = i < turns.length;
        if (!item.visible) continue;
        const yaw = b.angle + turns[i];
        item.rotation.y = yaw;
        item.scale.set(b.r, 1, B.extent(g, b, yaw, b.length));
      }
      lanes.material.opacity = 0.37 + b.charge * 0.46;
    });
  }
  function build(p) {
    if (!p.taken) return vortex(p);
    const arc = p.id === B.bow,
      strong = p.charge >= 0,
      third = p.combo === 2;
    const accent = arc ? (strong || third ? mint : amber) : star;
    const core = new Form(),
      s = new Strokes();
    if (arc) {
      Art.shaft(core, p.head ?? 0, FrostFletching.nose);
    } else {
      core.rock(lit(pearl), 0, 0, 0, 0.327, 0.323, 0.489);
      core.hoop(lit(star), 0, 0, 0, 0.232, 0.045, 0.22, 0, 0, 12);
      for (let i = 0; i < 6; i++) {
        const a = (tau * i) / 6;
        const x = Math.cos(a),
          y = Math.sin(a);
        core.rock(lit(i % 2 ? star : ice), 0.236 * x, 0.236 * y, 0, 0.08, 0.08, 0.126);
      }
    }
    // Flying iron stays visible through the fan. Only the centre
    // arrow carries the bright guide streak. Side vanes shed narrow
    // wisps that do not add up to a white plane from the flank.
    const wing = arc && !!p.wing;
    const tail = !arc ? (third ? 2.71 : 1.931) : strong ? (wing ? 1.738 : 2.572) : third ? 2.18 : 1.84;
    const width = !arc ? 0.369 : wing ? 0.037 : strong ? 0.067 : 0.052;
    const paths = arc ? 2 : 4;
    const opacity = arc ? (wing ? 0.193 : strong ? 0.435 : 0.383) : 0.67;
    for (let i = 0; i < paths; i++) {
      const twist = (tau * i) / paths;
      s.band(14, slash(i % 2 && !arc ? ice : accent, width, opacity), (u, w) => {
        const t = arc ? i * pi * 0.5 : twist + 3.43 * u;
        const taper = Math.sin(((1 - u) * pi) / 2);
        const r = arc ? w * taper : (Math.sin(u * pi) * 0.301 + w) * taper;
        // Measured backwards along the tangent, the older trace
        // falls below it by half the acceleration times age squared.
        const sag = arc ? 0.5 * FrostFletching.gravity * ((u * tail) / p.speed) ** 2 : 0;
        return [Math.cos(t) * r, Math.sin(t) * r - sag, -u * tail];
      });
    }
    const track = s.mesh();
    const group = core.bake();
    const flare = halo(
      accent,
      arc ? (wing ? 0.214 : strong ? 0.562 : 0.392) : 1.548,
      arc ? (wing ? 0.128 : 0.3) : 0.962,
    );
    group.add(track, flare);
    group.userData.animate = () => {
      const t = p.t + (p.lead ? p.lead / p.speed : 0);
      const pitch = arc ? Math.atan(B.slope(t, p.speed, p)) : 0.017;
      group.rotation.set(pitch, p.yaw, p.t * (arc ? 6 : 12.8), "YXZ");
      if (arc) {
        const d = FrostFletching.nose * (1 - Math.cos(pitch)) + (p.lead ?? 0);
        group.position.x = p.x + d * Math.sin(p.yaw);
        group.position.z = p.z + d * Math.cos(p.yaw);
      }
      group.position.y = B.height(p.id, t, p) + (arc ? FrostFletching.nose * Math.sin(pitch) : 0);
      const scale = Math.min(1, Math.max(0.01, (p.speed * (p.t - (p.after?.age ?? 0))) / tail));
      track.scale.z = scale;
      if (arc) {
        track.rotation.z = -group.rotation.z;
        track.scale.y = scale * scale;
        track.material.opacity = (wing ? 0.63 : 0.763) * Math.min(1, 2.8 * scale);
      }
    };
    return group;
  }
  function vortex(w) {
    const m = new T.Group(),
      strokes = new Strokes(),
      haloRings = new Strokes();
    strokes.ring(w.r, [
      [-w.r, star, 0.043],
      [-0.46 * w.r, star, 0.061],
      [-0.31, star, 0.23],
      ...slash(star, 0.151),
    ]);
    for (let i = 0; i < 12; i++) {
      const a = (i * tau) / 12;
      strokes.ring(w.r * 0.914, slash(i % 2 ? star : ice, 0.042), a, 0.395);
      strokes.triangle(
        polar(a, w.r * 0.965),
        polar(a + 0.034, w.r * 0.91),
        polar(a - 0.124, w.r * 0.782),
        i % 2 ? star : pearl,
        0.748,
      );
    }
    for (let j = 0; j < 7; j++) {
      const a = (j * tau) / 7,
        raised = j % 2;
      haloRings.band(38, slash(raised ? star : ice, raised ? 0.423 : 0.314, 0.632), (t, width) => {
        const lift = 0.06 + (raised ? 0.56 : 1.32) * t * t * t;
        return polar(
          a + 4.96 * t,
          t > 0.993 ? 0.036 : w.r * 0.86 * (1 - t) ** 1.42 + 0.034 + width * Math.sin(t * pi),
          lift + width * 0.36 * t,
        );
      });
      for (let i = 0; i < 9; i++) {
        const u = 0.065 + 0.102 * i,
          x = a + 3.835 * u,
          r = w.r * (1.01 - u),
          h = 0.164 + 0.772 * u;
        haloRings.triangle(
          polar(x, r, h),
          polar(x + 0.037, r + 0.093, h - 0.027),
          polar(x + 0.144, r - 0.326, h - 0.11),
          i % 2 ? star : ice,
          0.894,
        );
      }
    }
    const rim = strokes.mesh(),
      arms = haloRings.mesh(),
      orb = new Form();
    orb.rock(0x1d1231, 0, 0, 0, 0.543, 0.543, 0.543);
    for (let i = 0; i < 3; i++)
      orb.hoop(
        lit(i === 1 ? ice : star),
        0,
        0,
        0,
        0.31 + i * 0.097,
        0.031,
        0.56 + i * 0.883,
        0,
        i * 0.91,
        19,
      );
    orb.glow(0, 0, 0, star, 2.61, 0.914);
    const eye = orb.bake();
    m.add(rim, arms, eye);
    m.userData.animate = () => {
      const u = w.t / w.life;
      rim.rotation.y = -0.813 * w.t;
      rim.material.opacity = 0.751 + 0.21 * Math.cos(u * 29);
      arms.rotation.y = tau * u * 1.48;
      arms.scale.setScalar(Math.min(1, 0.25 + u * 11));
      eye.rotation.y = 4.11 * u;
      eye.rotation.z = -4.76 * u;
      eye.position.y = 1.073 + 0.173 * Math.sin(4 * w.t);
      eye.scale.setScalar(1 + 0.123 * Math.sin(33 * u) + 0.23 * u);
    };
    return m;
  }
  function nova(v, p, turn, flash) {
    const stroke = new Strokes(),
      ring = new Strokes();
    ring.ring(1, [[-0.457, star, 0], [-0.232, star, 0.189], ...slash(ice, 0.087, 0.875)]);
    const n = turn ? 24 : 12;
    for (let i = 0; i < n; i++) {
      const a = (tau * (i + 0.02 * Math.sin(i * 77))) / n,
        h = (i % 3) * 0.106;
      stroke.band(9, slash(i % 2 ? star : ice, 0.072, 0.713), (u, w, j) => {
        const angle = a + 0.081 * Math.sin(j * 36.4 + i * 19.3);
        return polar(
          angle,
          0.057 + u * (0.775 + 0.215 * Math.cos(6.89 * i)),
          0.34 + w * (1 - u) - u * 0.28 + h * (1 - u),
        );
      });
    }
    const bloom = ring.mesh(),
      rays = stroke.mesh();
    bloom.position.set(p.x, 0.126, p.z);
    rays.position.set(p.x, 0.087, p.z);
    v.timed(bloom, turn ? 0.293 : 0.321, (t) => {
      bloom.material.opacity = 1 - t * t;
      bloom.scale.setScalar(p.r * (turn ? 1 - t * t : 1 - (1 - t) ** 3));
    });
    v.timed(rays, turn ? 0.31 : 0.265, (t) => {
      rays.material.opacity = flash ? 1 - t : 0.486 * (1 - t);
      rays.rotation.y = turn ? 1.34 * t : 0.129 * t;
      rays.scale.setScalar(p.r * (turn ? 1 - t * t : 1 - (1 - t) ** 3));
    });
    if (flash) {
      const light = halo(ice, 3.91, 0.95);
      light.position.set(p.x, 1.23, p.z);
      v.timed(light, 0.267, (t) => {
        light.material.opacity = 0.95 * (1 - t);
      });
      v.sparks(p, star, 28);
      v.pulse(p, star, p.r * 0.738);
    }
  }
  function stringMist(v, p, c, x, z) {
    const sparks = new Strokes();
    const count = p.charged ? 16 : 7;
    for (let j = 0; j < count; j++) {
      const turn = j * 2.39996;
      const u = 0.5 + 0.5 * Math.sin(j * 3.91);
      const span = (0.135 + 0.194 * u) * (p.charged ? 1 : 0.633);
      const dx = Math.cos(turn) * span,
        dy = Math.sin(turn) * span;
      const ahead = 0.048 + 0.372 * (1 - u);
      const w = 0.003 + 0.006 * u;
      sparks.triangle(
        [dx * 0.47 - w, dy * 0.47 - w, ahead * 0.21],
        [dx * 0.47 + w, dy * 0.47 + w, ahead * 0.25],
        [dx, dy, ahead],
        j % 3 ? c : pearl,
        0.67,
      );
    }
    const flare = sparks.mesh();
    const spark = halo(c, p.charged ? 0.723 : 0.414, p.charged ? 0.247 : 0.194);
    flare.add(spark);
    flare.position.set(x, 1.537, z);
    flare.rotation.y = p.angle;
    v.timed(flare, 0.159, (t) => {
      const out = 1 - t;
      flare.material.opacity = out * out;
      spark.material.opacity = (p.charged ? 0.247 : 0.194) * out * out;
      flare.scale.setScalar(0.533 + 1.23 * (1 - out * out));
      flare.position.y = 1.537 - 0.11 * t * t;
    });
  }
  function event(v, type, p) {
    if (type === "starburst" || type === "pulseStar") {
      nova(v, p, type === "pulseStar" && !p.burst, p.burst || type === "starburst");
      return;
    }
    if (type === "vortex") {
      FrostFX.lightning(v, { a: v.game.h, b: p });
      return;
    }
    if (type !== "loose") return;
    const arc = p.id === 3;
    const c = arc ? (p.charged ? mint : amber) : star;
    const x = p.x + Math.sin(p.angle) * 1.172,
      z = p.z + Math.cos(p.angle) * 1.172;
    if (arc) return stringMist(v, p, c, x, z);
    const burst = halo(c, 1.438, 0.889);
    burst.position.set(x, 1.556, z);
    v.timed(burst, 0.16, (t) => {
      burst.material.opacity = 0.847 * (1 - t);
    });
    const flash = new Strokes(),
      n = 7;
    for (let j = 0; j < n; j++) {
      const a = (j * tau) / n,
        span = 0.53 + 0.354 * Math.cos(j * 7.14);
      flash.triangle(
        [0, 0, -0.09],
        [0.062 * Math.sin(a + 0.216), 0.106 * Math.cos(a + 0.216), 0.073],
        [Math.sin(a) * span, Math.cos(a) * span, j % 2 ? 0.43 : -0.641],
        j % 2 ? pearl : c,
        0.885,
      );
    }
    const impact = flash.mesh();
    impact.position.copy(burst.position);
    impact.rotation.y = p.angle;
    v.timed(impact, 0.172, (t) => {
      impact.material.opacity = 1 - t * t;
      impact.scale.setScalar((1 - (1 - t) ** 3) * 0.839);
    });
  }
  return { fan, event, build };
})();
