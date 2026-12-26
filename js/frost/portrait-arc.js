"use strict";
// Choose a single initial angle on a frozen mainland battlefield. The broad
// tactical cylinders treat every extended arm as a full-height wall. At
// sword's length that often leaves only a view of the subject's back.
Art.portraitArc = (() => {
  const { sin, cos, abs, min, max, atan2, ceil } = Math;
  // For scoring only, a cell spans 108 mm at the focus plane. Read the
  // current drawn buffers, which also carry bending bows and buckled steel.
  const step = 0.108,
    W = 22,
    H = 32;
  const wrap = FrostChase.wrap;
  function cloud(s, p, actor, hero, subject) {
    const d = actor?.userData.hitSurface;
    if (!actor?.visible || !d?.draw?.visible) return;
    d.draw.updateWorldMatrix(true, false);
    const m = d.draw.matrixWorld.elements;
    const dx = m[12] - p.x,
      dy = m[13] - p.y,
      dz = m[14] - p.z;
    if (!subject && dx * dx + dz * dz > (p.radius + 2.21) ** 2) return;
    const xyz = d.geom.attributes.position.array;
    const found = new Set();
    for (const part of d.parts) {
      const key = hero ? part.garment : part.region;
      // Eye level carries the most weight. A near shield can cover the
      // legs while still leaving an excellent view of the face and torso.
      const weight = !subject
        ? 0
        : key === 4 || key === "头部"
          ? 3
          : key === 1 || key === "躯干" || key === "胸甲"
            ? 2
            : 1;
      // Decimate the denser pieces and keep one sample per 9 cm cube.
      // A small chain, eye or edge must still contribute independently.
      const stride = 3 * min(13, max(1, ceil(part.p.length / 630)));
      for (let i = part.offset, end = i + part.p.length; i < end; i += stride) {
        const a = xyz[i],
          b = xyz[i + 1],
          c = xyz[i + 2];
        const x = dx + m[0] * a + m[4] * b + m[8] * c;
        const y = dy + m[1] * a + m[5] * b + m[9] * c;
        const z = dz + m[2] * a + m[6] * b + m[10] * c;
        const cell =
          Math.floor(x * 11) + 512 * Math.floor(z * 11) + 262144 * Math.floor(y * 11) + weight * 134217728;
        if (found.has(cell)) continue;
        found.add(cell);
        s.push(x, y, z, weight);
      }
    }
  }
  const cells = W * H;
  function lens(s, radius) {
    const z = new Float32Array(cells),
      region = new Uint8Array(cells);
    const barriers = new Float32Array(cells);
    const K = radius / step;
    return function loss(yaw, pitch) {
      const a = sin(yaw),
        b = cos(yaw),
        c = cos(pitch),
        d = sin(pitch);
      z.fill(-100);
      barriers.fill(-100);
      region.fill(0);
      for (let i = 0; i < s.length; i += 4) {
        const x = s[i],
          y = s[i + 1],
          v = s[i + 2],
          w = s[i + 3];
        const f = x * a + v * b;
        const depth = f * c + y * d;
        if (depth >= radius - 0.04 || depth < -1.56) continue;
        const mag = K / (radius - depth);
        const u = (x * b - v * a) * mag + W * 0.5;
        const h = (y * c - f * d) * mag + H * 0.5;
        if (w) {
          if (u < 0 || u >= W || h < 0 || h >= H) continue;
          const j = (u | 0) + W * (h | 0);
          if (depth > z[j]) {
            z[j] = depth;
            region[j] = w;
          }
        } else {
          const r = max(0.61, 0.066 * mag);
          if (u < -r || u >= W + r || h < -r || h >= H + r) continue;
          const lo = max(0, ceil(u - r - 0.5)),
            hi = min(W - 1, u + r - 0.5);
          const bottom = max(0, ceil(h - r - 0.5)),
            top = min(H - 1, h + r - 0.5);
          for (let row = bottom; row <= top; row++)
            for (let col = lo; col <= hi; col++) {
              const j = row * W + col;
              if (depth > barriers[j]) barriers[j] = depth;
            }
        }
      }
      let head = 0,
        torso = 0,
        rest = 0,
        eyes = 0,
        suit = 0,
        pose = 0,
        bg = 0;
      for (let j = 0; j < cells; j++) {
        const k = region[j];
        if (!k) continue;
        const free = barriers[j] < z[j] - 0.028;
        if (free && barriers[j] > -1.56) bg += k;
        if (k === 3) {
          head++;
          if (free) eyes++;
        } else if (k === 2) {
          torso++;
          if (free) suit++;
        } else {
          rest++;
          if (free) pose++;
        }
      }
      const e = 1 - eyes / max(1, head),
        t = 1 - suit / max(1, torso),
        r = 1 - pose / max(1, rest);
      return (
        31 * e +
        46 * e * e +
        11 * t +
        12 * t * t +
        4.8 * r +
        12 * r * r +
        max(0, 15 - eyes) * 0.11 +
        max(0, 26 - suit) * 0.09 +
        bg * 0.00183
      );
    };
  }
  // The vertical framing is solved in the frozen camera plane. Every
  // point, down to the ferrule and plume, contributes a depth constraint.
  // Leave room for the controls at the bottom; no pose is scaled.
  function tailor(view, p, actor, focal) {
    const { w: width, h: height } = view;
    const above = focal * 0.853,
      below = focal * max(0.592, 0.91 - 142 / max(height, 570));
    const side = (0.862 * focal * width) / height;
    const a = sin(p.yaw),
      b = cos(p.yaw),
      c = cos(p.pitch),
      d = sin(p.pitch);
    const surface = actor.userData.hitSurface;
    const model = surface.draw.matrixWorld.elements;
    const xyz = surface.geom.attributes.position.array;
    let high = -Infinity,
      low = Infinity,
      east = -Infinity,
      west = Infinity,
      radius = max(2.42, 1.471 / focal);
    for (let i = 0; i < xyz.length; i += 3) {
      const x = xyz[i],
        y = xyz[i + 1],
        z = xyz[i + 2];
      const u = x * model[0] + y * model[4] + z * model[8] + model[12] - p.x;
      const v = x * model[1] + y * model[5] + z * model[9] + model[13] - p.y;
      const w = x * model[2] + y * model[6] + z * model[10] + model[14] - p.z;
      const across = u * b - w * a,
        along = u * a + w * b;
      const up = v * c - along * d;
      const depth = along * c + v * d;
      high = max(high, up + above * depth);
      low = min(low, up - below * depth);
      east = max(east, across + side * depth);
      west = min(west, across - side * depth);
      radius = max(radius, depth + 0.231);
    }
    if (!Number.isFinite(high - low + radius)) return;
    // Follow a wide slash part-way across a square monitor while keeping
    // the centre of the body inside the middle third of the frame.
    radius = max(
      radius,
      (high - low) / (above + below),
      (east - west) / (2 * side),
      max(east, -west) / (side * 1.382),
    );
    const slide = max(east - radius * side, min(0, west + radius * side));
    const shift = 0.5 * (high + low - (above - below) * radius);
    p.radius = radius;
    p.x += slide * b - shift * a * d;
    p.y += shift * c;
    p.z -= slide * a + shift * b * d;
  }
  return function portraitArc(view, e, p) {
    // The crown salute, companions and beasts have dedicated profiles.
    if (e.kind === 2 || e.creature || e === view.game.pet) return;
    const hero = view.game.h === e;
    const subject = hero ? view.hero : view.units.get(e);
    if (!subject?.visible) return;
    const head = subject.userData.hitSurface?.parts.find((q) =>
      hero ? q.garment === 4 : q.region === "头部",
    )?.joint;
    if (!head) return;
    const s = [];
    cloud(s, p, subject, hero, true);
    if (!s.length) return;
    if (!p.solo) {
      if (!hero) cloud(s, p, view.hero, true, false);
      for (const [other, actor] of view.units) if (other !== e) cloud(s, p, actor, false, false);
      if (view.companion?.rig) cloud(s, p, view.companion.rig, false, false);
    }
    // Score a projected depth grid at a typical portrait distance. Always
    // do the final fit from the original vertices at the chosen angle.
    const focal = Math.tan((view.camera.fov * Math.PI) / 360);
    const loss = lens(new Float32Array(s), 1.62 / focal);
    head.updateWorldMatrix(true, false);
    const m = head.matrixWorld.elements;
    const face = atan2(m[8], m[10]);
    const hand = hero ? 1 : -1;
    let score = Infinity;
    function consider(yaw, pitch) {
      const side = wrap(yaw - face) * hand;
      const off = abs(side);
      if (off > (p.solo ? 1.167 : 1.721) || pitch < -0.136 || pitch > 0.902) return;
      const style =
        abs(off - 0.57) * 2.59 +
        max(0, off - 1.057) * 12.326 +
        (side < 0 ? 0.423 : 0) +
        abs(pitch - 0.205) * 4.355;
      if (style >= score) return;
      const value = style + loss(yaw, pitch);
      if (value < score) {
        score = value;
        p.yaw = wrap(yaw);
        p.pitch = pitch;
      }
    }
    if (!p.solo) consider(p.yaw, p.pitch);
    for (const h of [0.162, 0.347, 0.528, 0.707])
      for (const offset of [0.594, 0.807, 0.347, 1.057, 0.116, 1.272, 1.483, 1.675]) {
        consider(face + offset * hand, h);
        consider(face - offset * hand, h);
      }
    if (score > 7.2) {
      // A tight crowd may leave a gap at waist level or above a pauldron.
      for (const h of [-0.113, 0.859])
        for (const offset of [0.584, 0.752, 0.972, 1.182, 1.393, 1.618]) {
          consider(face + offset * hand, h);
          consider(face - offset * hand, h);
        }
    }
    if (score > 1.74) {
      const base = p.yaw,
        tilt = p.pitch;
      for (const y of [base - 0.108, base + 0.108, base])
        for (const h of [tilt, tilt - 0.109, tilt + 0.119]) consider(y, h);
    }
    tailor(view, p, subject, focal);
  };
})();
