"use strict";
// A blow can load a planted shoe. Carry that impulse across a short
// strip of the actual floor. A single textured batch holds dust or
// spray, tumbling grains, wave fronts and the landing of each droplet.
FrostFX.groundstroke = (() => {
  const { T, tau, random } = Art;
  const { sin, cos, min, max, exp, sqrt, hypot } = Math;
  const clamp = (x) => min(1, max(0, x));
  const gravity = 9.80665;
  // Fine material, its bright edge, and the fraction of vertical
  // speed retained on the first bounce.
  const beds = {
    stone: [0x987e62, 0xffe4be, 0.305],
    earth: [0x806043, 0xf0ca8d, 0.149],
    wood: [0x885335, 0xffcf84, 0.265],
    bronze: [0xb07647, 0xffe8a6, 0.452],
    ice: [0x669ec9, 0xecffff, 0.513],
    ash: [0x65504a, 0xff9a46, 0.146],
    snow: [0xb6dae9, 0xf9ffff, 0],
    water: [0x83b8cb, 0xecffff, 0],
    deck: [0x82a9bd, 0xe2fcff, 0],
  };
  // Direction is the response of the material at the contact, including
  // the lateral component of a cut. It need not point away from the hero.
  function site(view, p) {
    const g = view.game,
      q = p.point;
    const angle = q?.push ?? p.angle;
    const dx = sin(angle),
      dz = cos(angle);
    const target = FrostFX.surface.actorFor(view, p);
    const feet = target?.userData.footsteps?.state?.feet;
    let x = p.x,
      z = p.z;
    if (feet?.length) {
      let best = -Infinity;
      for (const f of feet) {
        if (!f.down || !f.locked) continue;
        const a = f.stampX - p.x,
          b = f.stampZ - p.z;
        // Ignore a stale plant after a teleport or a new encounter.
        if (!Number.isFinite(a + b) || hypot(a, b) > (p.boss ? 1.61 : 1.063)) continue;
        const score = a * dx + b * dz;
        if (score <= best) continue;
        best = score;
        x = f.stampX;
        z = f.stampZ;
      }
      if (best === -Infinity && feet.every((f) => !f.down && f.clearance > 0.036)) return null;
    }
    const open = g.combatFloor?.bind(g);
    if (open && !open(x, z)) {
      x = p.x;
      z = p.z;
      if (!open(x, z)) return null;
    }
    const base = FrostFootwork.paving(g, x, z);
    if (!base) return null;
    const film = FrostFoley.filmDepth(view.paving?.depth(x, z) ?? 0);
    const floor = film ? "water" : base;
    const wet = floor === "deck" || floor === "water";
    return { x, z, angle, base, floor, wet, film };
  }
  // Clip once, when the hit lands. Camera motion and playback must not
  // move a splash through a closed gate, railing or a pile of cargo.
  function room(g, o, x, z, length) {
    if (!g.combatFloor) return length;
    const count =
      g.trail || g.boarding || g.caravan || g.vigil || g.siege || g.delve || g.practice
        ? Math.ceil(length / 0.171)
        : 1;
    const step = length / count;
    for (let i = 1; i <= count; i++) {
      const u = i * step;
      if (!g.combatFloor(o.x + x * u, o.z + z * u)) {
        let lo = u - step,
          hi = u;
        for (let j = 0; j < 4; j++) {
          const r = 0.5 * (lo + hi);
          if (g.combatFloor(o.x + x * r, o.z + z * r)) lo = r;
          else hi = r;
        }
        return max(0, lo - 0.031);
      }
    }
    return length;
  }
  // One oblique bounce on hard ground. Horizontal air resistance
  // continues through the landing. Evaluate at absolute time so F3
  // review, hit stop and a slow frame yield exactly the same position.
  const travel = (t, drag) => -Math.expm1(-drag * t) / drag;
  function grain(dx, dz, speed, lift, drag, restitution) {
    const flight = (2 * lift) / gravity;
    const landing = speed * travel(flight, drag);
    const rebound = lift * restitution;
    const skip = speed * exp(-drag * flight) * 0.628;
    return {
      dx,
      dz,
      speed,
      lift,
      drag,
      flight,
      landing,
      rebound,
      skip,
      end: flight + (2 * rebound) / gravity,
    };
  }
  function sample(piece, t, out) {
    const airborne = t < piece.flight;
    const dt = airborne ? t : min(t, piece.end) - piece.flight;
    const rise = airborne ? piece.lift : piece.rebound;
    const radius = airborne
      ? piece.speed * travel(dt, piece.drag)
      : piece.landing + piece.skip * travel(dt, piece.drag);
    out.x = piece.dx * radius;
    out.z = piece.dz * radius;
    out.y = max(0, dt * (rise - 0.5 * gravity * dt));
    return out;
  }
  function plan(view, p, hot, bright, seed) {
    const o = site(view, p);
    if (!o) return null;
    const g = view.game,
      { angle, floor, wet } = o;
    const [dust, edge, bounce] = beds[floor] ?? beds.stone;
    const soft = floor === "snow" || floor === "earth" || floor === "ash";
    const low = view.quality === "fast",
      quiet = !view.feedback;
    const magic = !!p.school || p.star >= 0;
    const power = min(1.5, (0.216 + 0.683 * sqrt(p.force)) * (p.boss ? 1.18 : 1) * (p.broken ? 1.256 : 1));
    const pressure = power * (quiet ? 0.56 : 1);
    const broad = p.point?.drop || magic;
    const spread = broad ? 1.943 : p.point?.thrust ? 0.744 : 1.235;
    const flash = new T.Color(edge).lerp(new T.Color(bright), magic ? 0.646 : p.broken ? 0.34 : 0.145);
    const tint = new T.Color(dust).lerp(new T.Color(hot), magic ? 0.374 : 0.036);
    const size = quiet || low ? 0.584 : 1;
    let span = wet ? 0.682 : soft ? 0.63 : 0.554;
    const batch = new FrostFX.Strokes(),
      uv = [];
    const spray = [],
      mists = [],
      waves = [];
    const head = () => uv.length / 2;
    const vertex = (rgb, u = 0.742, v = 0.266) => {
      batch.point([0, 0, 0], rgb, 0);
      uv.push(u, v);
    };
    const strip = (i, n) => batch.indices.push(i, i + 1, i + n, i + 1, i + n + 1, i + n);
    const sprite = (rgb, u, v) => {
      const at = head();
      vertex(rgb, u + 0.012, v + 0.012);
      vertex(rgb, u + 0.488, v + 0.012);
      vertex(rgb, u + 0.012, v + 0.488);
      vertex(rgb, u + 0.488, v + 0.488);
      strip(at, 2);
      return at;
    };
    // Thin intermittent arcs follow the toe. Width, brightness and
    // speed taper independently along each crest. On water these are
    // capillary waves. A dry floor only catches a short glancing light.
    const crests = quiet ? 1 : wet ? 4 : 3;
    for (let j = 0; j < crests; j++) {
      const length = (wet ? 1.371 : 0.879) * (0.772 + 0.414 * seed());
      const forward = j === 0;
      const a =
        angle +
        (forward ? -0.146 : j === 1 ? 0.76 : j === 2 ? -0.85 : Math.PI) * (broad ? 1.693 : 1) +
        0.257 * seed();
      const speed = (0.706 + 0.381 * seed()) * (forward ? 1.361 : 1) * pressure;
      const opacity =
        (magic ? 0.798 : wet ? 0.716 : soft ? 0.358 : 0.49) * (forward ? 1 : 0.667) * min(1, pressure);
      const width = (wet ? 0.098 : 0.137) * power;
      const n = low ? 5 : 9;
      const phase = seed() * tau;
      for (let i = 0; i <= n; i++) {
        const u = i / n;
        const x = sin(a + (u - 0.5) * length),
          z = cos(a + (u - 0.5) * length);
        const taper = sin(Math.PI * u);
        const radius = speed * (0.903 + 0.097 * taper + 0.04 * sin(phase + 6 * u) + 0.033 * seed());
        const at = head();
        const roomLeft = room(g, o, x, z, radius + 0.085);
        vertex(tint);
        vertex(flash);
        vertex(edge);
        if (i) {
          strip(at - 3, 3);
          strip(at - 2, 3);
        }
        waves.push({
          at,
          x,
          z,
          radius,
          roomLeft,
          width: width * taper,
          alpha: opacity * taper * (0.766 + 0.274 * seed()),
          delay: j * 0.018,
        });
      }
    }
    // Fines stay near the floor. Air drag opens up the trail while
    // the narrow spray rises slightly faster than dry powder.
    const clouds = Math.ceil((soft ? 8 : wet ? 5 : 4) * size);
    for (let i = 0; i < clouds; i++) {
      const a = angle + (seed() - 0.5) * spread * 2.77;
      const x = sin(a),
        z = cos(a);
      const width = power * (0.221 + 0.293 * seed()) * (soft ? 1.36 : 1);
      const radius = room(g, o, x, z, (0.425 + 0.84 * seed()) * pressure);
      if (radius < 0.16) continue;
      mists.push({
        at: sprite(i % 3 === 0 ? flash : tint, 0, 0),
        cross: sprite(tint, 0, 0),
        x,
        z,
        width,
        radius: radius * 0.844,
        alpha: (wet ? 0.321 : soft ? 0.527 : 0.366) * (0.63 + 0.406 * seed()),
        delay: 0.011 + i * 0.013,
        lift: (wet ? 0.246 : 0.153) * power * (0.56 + 0.562 * seed()),
      });
    }
    // The facets tumble around an axis transverse to their trajectory.
    // A wet impact lands exactly one ring where each large drop fell.
    const count = Math.ceil((wet ? 24 : soft ? 15 : 12) * size * (p.broken ? 1.379 : 1));
    const tmp = {};
    for (let i = 0; i < count; i++) {
      const a = angle + (seed() - 0.5) * (i % 4 ? spread * 1.923 : tau);
      const x = sin(a),
        z = cos(a),
        drag = wet ? 2.22 : 1.86;
      const speed = (2.438 + 3.13 * seed()) * pressure;
      const rise = min(2.01, (wet ? 1.886 : soft ? 1.166 : 1.401) * (0.496 + 0.672 * seed()) * power);
      const chip = grain(x, z, speed, rise, drag, bounce);
      sample(chip, chip.end, tmp);
      const reach = hypot(tmp.x, tmp.z);
      const clearance = room(g, o, x, z, reach + 0.033);
      if (clearance < 0.065) continue;
      const k = min(1, (clearance - 0.033) / reach);
      chip.speed *= k;
      chip.landing *= k;
      chip.skip *= k;
      chip.at = head();
      chip.radius = (wet ? 0.008 : 0.009) + 0.016 * seed();
      chip.phase = seed() * tau;
      chip.spin = (i % 2 ? 1 : -1) * (17 + 17 * seed());
      chip.delay = 0.045 * seed();
      const v = chip.at;
      vertex(flash);
      vertex(tint);
      vertex(wet ? flash : edge);
      vertex(i % 3 ? dust : flash);
      batch.indices.push(v, v + 1, v + 2, v, v + 2, v + 3, v, v + 3, v + 1, v + 1, v + 3, v + 2);
      if (wet && chip.radius > 0.017 && !low) chip.ripple = sprite(edge, 0.5, 0.5);
      span = max(span, chip.delay + chip.end + 0.043);
      spray.push(chip);
    }
    const mesh = batch.mesh(false),
      geometry = mesh.geometry;
    mesh.position.set(o.x, 0, o.z);
    mesh.renderOrder = 1;
    mesh.frustumCulled = false;
    mesh.material.map = FrostFX.treads.atlasMap();
    mesh.material.userData.sharedMap = true;
    geometry.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    const pos = geometry.attributes.position.setUsage(T.DynamicDrawUsage);
    const color = geometry.attributes.color.setUsage(T.DynamicDrawUsage);

    const paint = (i, x, y, z, a) => {
      pos.setXYZ(i, x, max(0.012, y), z);
      color.setW(i, a);
    };
    // Two sloping wisps give a puff depth. Both stay in world space
    // so orbiting a recorded impact never presents a single flat card.
    function quad(i, x, y, z, w, h, a, plume, across = false) {
      for (let j = 0; j < 4; j++) {
        const u = j & 1 ? w : -w,
          v = j & 2 ? h : -h;
        if (plume) {
          const dx = across ? plume.z : plume.x,
            dz = across ? -plume.x : plume.z;
          paint(i + j, x + u * dx - v * dz * 0.636, y + v * 0.772, z + u * dz + v * dx * 0.636, a);
        } else paint(i + j, x + u, y, z + v, a);
      }
    }
    function tick(t) {
      for (const w of waves) {
        const { at, x, z, width, roomLeft } = w;
        const age = max(0, t - w.delay);
        const r = 0.061 + w.radius * (1 - exp(-age * 8.21));
        const a =
          w.alpha *
          clamp((t - w.delay + 0.017) * 29) *
          clamp(1 - age / (wet ? 0.469 : 0.315)) ** 1.42 *
          clamp((roomLeft - r) * 8);
        const y = 0.042;
        const tail = max(0.008, r - width),
          front = r + width * 0.19;
        paint(at, x * tail, y, z * tail, 0);
        paint(at + 1, x * r, y + min(0.026, wet ? a * 0.05 : 0), z * r, a);
        paint(at + 2, x * front, y, z * front, 0);
      }
      for (const v of mists) {
        const u = clamp((t - v.delay) / (span - v.delay));
        const a = v.alpha * min(1, u * 7) * (1 - u) ** 1.68;
        const w = v.width * (0.174 + 0.673 * u);
        const r = v.radius * (1 - exp(-4 * u));
        const x = r * v.x,
          y = 0.057 + v.lift * sqrt(u),
          z = r * v.z;
        quad(v.at, x, y, z, w, w * 0.858, a * 0.823, v);
        quad(v.cross, x, y, z, w * 0.844, w * 0.691, a * 0.648, v, true);
      }
      for (const q of spray) {
        const age = max(0, t - q.delay);
        const { at, dx, dz } = q;
        sample(q, age, tmp);
        const { x, z } = tmp;
        const y = 0.035 + tmp.y,
          phase = q.phase + q.spin * age;
        const w = q.radius,
          h = w * (wet ? 1.613 : 1.379);
        const a = clamp(min((t - q.delay) * 51, (q.end - age) * 23)) * (wet ? 0.909 : 0.963);
        const c = cos(phase),
          s = sin(phase);
        const dy = h * s,
          across = h * c;
        paint(at, x + dx * across, y + dy, z + dz * across, a);
        paint(at + 1, x - dx * across, y - dy, z - dz * across, a * 0.862);
        paint(at + 2, x + w * (dz - dx * s), y + w * c, z - w * (dx + dz * s), a);
        paint(at + 3, x - w * dz, y - w * c, z + w * dx, a * 0.776);
        if (q.ripple != null) {
          const u = clamp((age - q.flight) / 0.205);
          const width = 0.031 + 0.114 * sqrt(u);
          const fade = 0.58 * min(1, 12 * u) * (1 - u);
          quad(q.ripple, q.landing * dx, 0.041, q.landing * dz, width, width, fade, null);
        }
      }
      pos.needsUpdate = color.needsUpdate = true;
    }
    tick(0);
    return { o, mesh, span, spray, mists, waves, tick };
  }
  function burst(view, p, hot, bright, seed) {
    const batch = plan(view, p, hot, bright, seed);
    if (batch) view.timed(batch.mesh, batch.span, (u) => batch.tick(u * batch.span));
  }
  return { burst, plan, sample };
})();
