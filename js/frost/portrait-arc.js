"use strict";
// Choose a single initial angle on a frozen mainland battlefield. The broad
// tactical cylinders treat every extended arm as a full-height wall. At
// sword's length that often leaves only a view of the subject's back.
Art.portraitArc = (() => {
  const { sin, cos, abs, min, max, atan2, ceil } = Math;
  // For scoring only, a cell spans 108 mm at standard distance. Read the
  // current drawn buffers, which also carry bending bows and buckled steel.
  const step = 0.108,
    W = 32,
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
    // The moving cape has its own material and deforms independently of
    // the armour. Its billow can be the closest object to the camera.
    if (!subject)
      actor.traverseVisible((o) => {
        if (!o.isMesh || !o.userData.fly) return;
        o.updateWorldMatrix(true, false);
        const mm = o.matrixWorld.elements,
          pos = o.geometry.attributes.position.array;
        for (let i = 0; i < pos.length; i += 3) {
          const a = pos[i],
            b = pos[i + 1],
            c = pos[i + 2];
          s.push(
            mm[12] - p.x + mm[0] * a + mm[4] * b + mm[8] * c,
            mm[13] - p.y + mm[1] * a + mm[5] * b + mm[9] * c,
            mm[14] - p.z + mm[2] * a + mm[6] * b + mm[10] * c,
            0,
          );
        }
      });
    for (const part of d.parts) {
      const key = hero ? part.garment : part.region;
      // The shield, a sheathed bow and the swinging blade can all
      // share the same garment. Follow the actual grip on each rig.
      let weapon = false;
      if (subject) {
        for (let joint = part.joint; joint; joint = joint.parent) {
          if (
            joint === actor.userData.hilt ||
            joint === actor.userData.secondBlade ||
            joint === actor.userData.knell?.bell
          ) {
            weapon = true;
            break;
          }
        }
      }
      const weight = !subject
        ? 0
        : weapon
          ? 4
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
  // The nearest point in a depth cell may be the warden's own axe.
  // A completely hidden slit then contributes nothing to the grid.
  // Recheck the two eye openings on the actual fitted surfaces, only
  // for candidates that could improve the composition.
  function wardenLens(view, subject, p, head, slit) {
    const { T } = Art;
    const [x, y, z] = slit;
    const eyes = [-x, x].map((u) => new T.Vector3(u, y, z).applyMatrix4(head.matrixWorld));
    const cast = new T.Raycaster(),
      { origin, direction } = cast.ray;
    const actors = [subject];
    if (!p.solo) {
      for (const actor of [view.hero, ...view.units.values()]) {
        if (actor === subject || !actor?.visible || !actor.userData.hitSurface) continue;
        const { x, z } = actor.position;
        if ((x - p.x) ** 2 + (z - p.z) ** 2 < (p.radius + 2.21) ** 2) actors.push(actor);
      }
    }
    const blocks = (actor) => Number.isFinite(FrostSightline.distance(cast, actor));
    return (a, b, c, d, { radius, shift, slide }) => {
      const along = radius * c - shift * d;
      origin.set(p.x + slide * b + along * a, p.y + shift * c + radius * d, p.z - slide * a + along * b);
      for (const eye of eyes) {
        cast.far = direction.subVectors(eye, origin).length() - 0.012;
        direction.normalize();
        if (!actors.some(blocks)) return 0;
      }
      return 13.844;
    };
  }
  // A broad axe can disappear edge-on. Measure the frozen grips in the
  // fitted camera frame. Local Y runs along the shaft, X spans its head.
  // These are soft minima for visible length, width, blade area and the
  // face of the off-hand shield or blade, all relative to frontal size.
  const handles = [
    { reach: 0.493, span: 0.871, bevel: 0.222, rim: 0.776 }, // sword
    { reach: 0.43, span: 0.94, bevel: 0.246, rim: 0.78 }, // axe
    { reach: 0.44, span: 0.93, bevel: 0.221, rim: 0.77 }, // hammer
    { reach: 0.74, rim: 0.7 }, // bow
    { reach: 0.742, span: 0.83, bevel: 0.567, rim: 0.874 }, // staff
    { reach: 0.956, bevel: 0.944, rim: 0.763 }, // halberd
    { reach: 0.64, bevel: 0.39, rim: 0.47 }, // twins
  ];
  function gripLens(subject, p, points, end, head, focal) {
    const u = subject.userData;
    const profile = handles[u.outfit?.[0]];
    if (!profile || !u.hilt || !u.buckler) return null;
    const T = Art.T;
    const eye = new T.Vector3();
    const direction = new T.Vector3();
    const brow = new T.Vector3(0, 0, 0.19).applyMatrix4(head.matrixWorld);
    function grip(o, shield = false) {
      o.updateWorldMatrix(true, false);
      const pivot = new T.Vector3().setFromMatrixPosition(o.matrixWorld);
      const axis = (i) => new T.Vector3().setFromMatrixColumn(o.matrixWorld, i).normalize();
      const x = axis(0),
        y = axis(1),
        z = axis(2);
      const importance = u.outfit[0] < 3 && !shield ? 8.26 : 4.68;
      const visible = (v) => Math.sqrt(max(0, 1 - direction.dot(v) ** 2));
      return (reach, span, facing) => {
        direction.subVectors(eye, pivot).normalize();
        // The shield has a decorated front. A blade can show either side.
        const area = shield ? direction.dot(z) : abs(direction.dot(z));
        return (
          5.52 * max(0, reach - visible(y)) +
          4.76 * max(0, span - visible(x)) +
          importance * max(0, facing - area)
        );
      };
    }
    const blade = grip(u.hilt),
      guard = grip(u.secondBlade || u.buckler, !u.secondBlade);
    // Test the wearer's own silhouette against the sight line to the
    // visor. Taper the clearance towards the lens, allowing for the
    // sample spacing. Avoid pulling too far back for a tall staff.
    function veil() {
      const distance = direction.subVectors(eye, brow).length();
      direction.normalize();
      let cover = 0;
      for (let i = 0; i < end; i += 4) {
        if (points[i + 3] === 3) continue;
        const x = points[i] + p.x - brow.x,
          y = points[i + 1] + p.y - brow.y,
          z = points[i + 2] + p.z - brow.z;
        const t = x * direction.x + y * direction.y + z * direction.z;
        if (t < 0.061 || t >= distance) continue;
        const radius = 0.052 + 0.094 * (1 - t / distance);
        cover = max(cover, 1 - (x * x + y * y + z * z - t * t) / (radius * radius));
      }
      return cover * 6.21 + max(0, distance * focal - 1.66) * 4.32;
    }
    return (a, b, c, d, { radius, shift, slide }) => {
      const along = radius * c - shift * d;
      eye.set(p.x + slide * b + along * a, p.y + shift * c + radius * d, p.z - slide * a + along * b);
      const main = blade(profile.reach, profile.span || 0, profile.bevel || 0);
      const support = guard(u.secondBlade ? profile.reach : 0, 0, profile.rim);
      // Neighbouring silhouettes still take precedence over a better
      // view of a weapon. Keep grip cost below the crowd threshold.
      return min(3.88, main + support) + veil();
    };
  }
  const cells = W * H;
  function lens(s, end, fit, focal) {
    const z = new Float32Array(cells),
      region = new Uint8Array(cells);
    const barriers = new Float32Array(cells);
    const K = 1.484 / (focal * step);
    return function loss(yaw, pitch) {
      const a = sin(yaw),
        b = cos(yaw),
        c = cos(pitch),
        d = sin(pitch);
      const frame = fit(a, b, c, d, s, end);
      if (!frame) return Infinity;
      const { radius, shift, slide } = frame;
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
        if (depth < -1.56) continue;
        if (depth > radius - 0.498) {
          // Reject the lens inside a neighbour's outline, even if a
          // near-plane cut would remove all of its sampled vertices.
          if (
            !w &&
            abs(depth - radius) < 0.557 &&
            abs(y * c - f * d - shift) < 0.378 &&
            abs(x * b - v * a - slide) < 0.371
          )
            return 142.4;
          continue;
        }
        const mag = K / (radius - depth);
        const u = (x * b - v * a - slide) * mag + W * 0.5;
        const h = (y * c - f * d - shift) * mag + H * 0.5;
        if (w) {
          if (u < 0 || u >= W || h < 0 || h >= H) continue;
          const j = (u | 0) + W * (h | 0);
          if (depth > z[j]) {
            z[j] = depth;
            region[j] = w;
          }
        } else {
          const r = max(0.62, (depth > 1.86 ? 0.123 : 0.066) * mag);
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
        totalBlade = 0,
        blade = 0,
        bg = 0;
      for (let j = 0; j < cells; j++) {
        const k = region[j];
        if (!k) continue;
        const free = barriers[j] < z[j] - 0.028;
        if (free && barriers[j] > -1.56) bg += k;
        if (k === 4) {
          totalBlade++;
          if (free) blade++;
        } else if (k === 3) {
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
        r = 1 - pose / max(1, rest),
        edgeLoss = 1 - blade / max(5, totalBlade);
      // Keep the eyes visible even if a near shield must overlap
      // part of a leg. A foreshortened blade that becomes an isolated
      // pixel is still unreadable, even if nothing stands in front.
      const crowded = max(0, e - 0.161);
      return (
        6.51 * edgeLoss +
        9.71 * edgeLoss * edgeLoss +
        max(0, 13 - blade) * 0.31 +
        41 * e +
        46 * e * e +
        17 * crowded +
        11 * t +
        12 * t * t +
        7.11 * r +
        14 * r * r +
        max(0, 15 - eyes) * 0.11 +
        max(0, 26 - suit) * 0.09 +
        bg * 0.00183
      );
    };
  }
  // The vertical framing is solved in the frozen camera plane. Every
  // point, down to the ferrule and plume, contributes a depth constraint.
  // Leave room for the controls at the bottom; no pose is scaled.
  function framing(view, focal) {
    const { w: width, h: height } = view;
    const above = focal * 0.853,
      below = focal * max(0.592, 0.91 - 142 / max(height, 570));
    const side = (0.862 * focal * width) / height;

    // Share the projection between the low-resolution search and the
    // final full-precision vertex pass. The end of a thrusting polearm
    // can move the lens metres away from a typical portrait position.
    return function fit(a, b, c, d, xyz, n, model, p) {
      const stride = model ? 3 : 4;
      let high = -Infinity,
        low = Infinity,
        east = -Infinity,
        west = Infinity,
        radius = max(2.42, 1.471 / focal);

      for (let i = 0; i < n; i += stride) {
        const x = xyz[i],
          y = xyz[i + 1],
          z = xyz[i + 2];
        // Search samples already share a local origin. The dense pass
        // reads the rig directly to avoid a second full mesh copy.
        const u = model ? x * model[0] + y * model[4] + z * model[8] + model[12] - p.x : x;
        const v = model ? x * model[1] + y * model[5] + z * model[9] + model[13] - p.y : y;
        const w = model ? x * model[2] + y * model[6] + z * model[10] + model[14] - p.z : z;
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
      return { radius, shift, slide };
    };
  }
  function tailor(p, actor, fit) {
    const a = sin(p.yaw),
      b = cos(p.yaw),
      c = cos(p.pitch),
      d = sin(p.pitch);
    const surface = actor.userData.hitSurface;
    const model = surface.draw.matrixWorld.elements;
    const xyz = surface.geom.attributes.position.array;
    const frame = fit(a, b, c, d, xyz, xyz.length, model, p);
    if (!frame) return;
    const { radius, shift, slide } = frame;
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
    const end = s.length;
    if (!end) return;
    if (!p.solo) {
      if (!hero) cloud(s, p, view.hero, true, false);
      for (const [other, actor] of view.units) if (other !== e) cloud(s, p, actor, false, false);
      if (view.companion?.rig) cloud(s, p, view.companion.rig, false, false);
    }
    // Score the depth grid after framing each candidate. Always
    // do the final fit from the original vertices at the chosen angle.
    const focal = Math.tan((view.camera.fov * Math.PI) / 360);
    const fit = framing(view, focal);
    const points = new Float32Array(s);
    const loss = lens(points, end, fit, focal);
    head.updateWorldMatrix(true, false);
    const m = head.matrixWorld.elements;
    const face = atan2(m[8], m[10]);
    const slit = e.knell && Art.belfry.slit[view.game.zone];
    const hands = hero && gripLens(subject, p, points, end, head, focal);
    const mask = slit ? wardenLens(view, subject, p, head, slit) : hands;
    const inclination = hands ? (subject.userData.outfit[0] === 4 ? 0.302 : 0.228) : 0.205;
    const hand = hero ? 1 : -1;
    let score = Infinity;
    function consider(yaw, pitch) {
      const side = wrap(yaw - face) * hand;
      const off = abs(side);
      if (off > (p.solo ? 1.167 : 1.721) || pitch < -0.136 || pitch > 1.026) return;
      const style =
        (hands ? abs(off - 0.361) * 1.48 + max(0, off - 0.782) * 3.82 : abs(off - 0.57) * 2.59) +
        max(0, off - 1.057) * 9.85 +
        (side < 0 && !hands ? 0.423 : 0) +
        abs(pitch - inclination) * 4.355 +
        max(0, pitch - 0.716) * 9.71;
      if (style >= score) return;
      const occlusion = loss(yaw, pitch);
      let value = style + occlusion + max(0, occlusion - 3.91) * 1.232;
      if (mask && value < score) {
        const a = sin(yaw),
          b = cos(yaw),
          c = cos(pitch),
          d = sin(pitch);
        const frame = fit(a, b, c, d, points, end);
        if (frame) value += mask(a, b, c, d, frame);
      }
      if (value < score) {
        score = value;
        p.yaw = wrap(yaw);
        p.pitch = pitch;
      }
    }
    if (!p.solo) consider(p.yaw, p.pitch);
    function sweep(h, offsets) {
      for (const offset of offsets) {
        consider(face + offset * hand, h);
        consider(face - offset * hand, h);
      }
    }
    if (hands) {
      sweep(0.236, [0.232, 0.347, 0.454, 0.668, 0.116]);
      sweep(0.162, [0.232, 0.454, 0.668]);
    }
    for (const h of [0.162, 0.347, 0.528, 0.707])
      sweep(h, [0.594, 0.807, 0.347, 1.057, 0.116, 1.272, 1.483, 1.675]);
    if (score > 7.2) {
      // A tight crowd may leave a gap at waist level or above a pauldron.
      for (const h of [-0.113, 0.859]) sweep(h, [0.584, 0.752, 0.972, 1.182, 1.393, 1.618]);
    }
    if (score > 16.92) {
      for (const tilt of [0.225, 0.48, 0.718, 0.872, 1.013])
        for (const offset of [1.686, -1.686, 1.426, -1.426]) consider(face + offset, tilt);
      for (const offset of [-1.19, -0.88, -0.43, 0.034, 0.43, 0.88, 1.19]) consider(face + offset, 1.016);
    }
    if (score > 1.573) {
      const base = p.yaw,
        tilt = p.pitch;
      for (const y of [base - 0.091, base + 0.091, base])
        for (const h of [tilt, tilt - 0.109, tilt + 0.119]) consider(y, h);
    }
    tailor(p, subject, fit);
  };
})();
