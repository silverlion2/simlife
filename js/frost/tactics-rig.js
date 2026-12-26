"use strict";
// Presentation-only turntable. The bosses pose in their own coordinates
// before the stand is turned. IK, cloth and the copper wire fasteners
// therefore never read a viewer's yaw as a move by their opponent.
Art.tactics = (() => {
  const { T } = Art;
  const Guide = FrostTactics,
    Steel = FrostBoardSteel;
  const { max, min, sin, cos, hypot } = Math;

  function build(f) {
    if (f.page === "road") return Art.roadborn.create(f.slot, true);
    if (f.page === "sea") return Art.boarding.create(f.slot, true);
    if (f.page === "night" && f.slot === 2) return Art.marionette.create(true, 2.83);
    // The studio salute replaces both arm poses. Keep combat IK on
    // humanoids and apply the full inspection finish after their bake.
    return Art.warrior(2, f.slot, [], false, null, { night: f.page === "night" });
  }
  function wheel(pivot, c) {
    let update;
    FrostFX.regalia.event(
      {
        game: c.g,
        feedback: 1,
        timed(floor, _duration, tick) {
          const wheel = floor.getObjectByName("Free wheel"),
            trail = floor.getObjectByName("Briar streak");
          // Keep unused map glyphs with the display for its single disposal.
          pivot.add(floor, wheel, trail);
          update = (show) => {
            if (show) tick();
            else wheel.visible = trail.visible = false;
            floor.visible = false;
          };
        },
      },
      { kind: "tell", state: c.s },
    );
    return update;
  }
  function bolt(pivot, tint, r) {
    const orb = new Art.Form();
    orb.rock(Art.lit(tint), 0, 0, 0, r * 1.86, r * 1.86, r * 1.86);
    const node = orb.bake();
    const halo = Art.halo(tint, r * 4.07, 0.716);
    node.add(halo);
    pivot.add(node);
    return (at, fade = 1) => {
      node.visible = !!at && fade > 0;
      if (!node.visible) return;
      node.position.set(at.x, at.y, at.z);
      node.scale.setScalar(fade);
    };
  }
  function officer(pivot, folio) {
    const gunner = folio.slot === 1;
    const { assembly, swivel } = Art.boarding.exhibit(pivot, gunner ? folio.moves[0].gun : null);
    const ball = gunner ? bolt(pivot, 0xffc878, 0.136) : null;
    return (c, q) => {
      const { id, g, ball: p } = c;
      assembly.visible = gunner ? id === "load" : id === "hook" || id === "winch";
      if (!gunner) return;
      swivel.root.visible = id === "load";
      if (id === "load") swivel.update(g, g.boarding.t);
      // Only the muzzle stroke fits the stand; the full ballistic path
      // to the other rail plays in the simultaneous plan view.
      const fired = id === "load" && q.phase === 1;
      ball(fired ? Steel.at(p, q.age) : null, fired ? min(1, (0.079 - q.age) / 0.037) : 0);
    };
  }
  function bells(pivot, folio) {
    const c = folio.moves[0];
    const marks = c.g.danger.map((p, i) => {
      const mark = FrostFX.astral.alarm(p);
      mark.position.set(p.x, 0.065, p.z);
      mark.userData.lessonBeacon = true;
      // A fixed radial layout keeps the flame silhouette identical when
      // the reader returns to the same time with the scrubber.
      const flame = new FrostFX.Strokes();
      for (let j = 0; j < 17; j++) {
        const angle = (j * 2 * Math.PI) / 17;
        const r = p.r * (0.47 + 0.314 * sin(j * 9.961 + i));
        flame.ribbon(
          [
            [r * sin(angle), 0, r * cos(angle), 0.44],
            [(r + 0.329) * sin(angle), 0.848 + 0.353 * sin(j * 4.41), (r + 0.329) * cos(angle), 0.031],
          ],
          j % 3 ? 0xff5a0a : 0xffbf33,
          0.941,
        );
      }
      const hit = flame.mesh();
      hit.position.set(p.x, 0.11, p.z);
      hit.userData.lessonBeacon = true;
      pivot.add(mark, hit);
      return { mark, hit, p, at: c.impacts[i] };
    });
    return (clip, q) => {
      for (const { mark, hit, p, at } of marks) {
        const u = (q.t - at) / c.rest;
        mark.visible = clip === c && q.t >= at - p.max && u < 0;
        hit.visible = clip === c && u >= 0 && u < 1;
        if (mark.visible) mark.userData.animate();
        if (hit.visible) {
          const k = 1 - (1 - u) ** 3;
          hit.scale.set(k, 0.16 + 0.84 * sin(u * Math.PI), k);
          hit.material.opacity = 1 - u * u;
        }
      }
    };
  }
  function reflection(pivot) {
    const copy = Art.warrior(1, 1, [], false, null, { night: true, reflection: true });
    pivot.add(copy);
    const fire = [bolt(pivot, 0xff894b, 0.143), bolt(pivot, 0x93d5ff, 0.13)];
    return (c, q, t) => {
      const draw = c.id === "echo";
      copy.visible = draw;
      if (draw) copy.userData.pose(c.other, t, c.g);
      for (let i = 0; i < 2; i++) {
        const u = i ? c.other : c.e;
        const at =
          draw && q.phase === 1 && 5.5 * q.age < Steel.distance(u, c.g.h)
            ? Steel.along(u, u.angle, max(0.568, 5.5 * q.age), 1.123)
            : null;
        fire[i](at);
      }
    };
  }
  // Freeze the world transforms of metal, bone, glass and moving cloth
  // once per pose. Pointer drags then need no second solve of the rig.
  function capture(stage) {
    const rows = (stage.userData.outlines ??= []);
    rows.length = 0;
    stage.traverseVisible((o) => {
      if (!o.isMesh || o.isSprite || !(o.castShadow || o.isInstancedMesh || o.userData.lessonBeacon)) return;
      const p = o.geometry.attributes.position;
      if (!p || p.itemSize !== 3 || !p.count) return;
      if (o.isInstancedMesh) {
        const tmp = new T.Matrix4();
        for (let i = 0; i < o.count; i++) {
          o.getMatrixAt(i, tmp);
          rows.push({ p: p.array, m: tmp.premultiply(o.matrixWorld).toArray() });
        }
      } else rows.push({ p: p.array, m: o.matrixWorld.toArray() });
    });
  }
  // Exact extents for the two axes of the orthographic portrait. This
  // protects a thin spear at 45 degrees, not just the front silhouette.
  // Zoom is applied afterwards, so inspection can intentionally crop.
  function frame(stage, angle, aspect) {
    const { outlines, lesson } = stage.userData;
    const C = cos(angle),
      S = sin(angle),
      P = 3 / hypot(3, 16),
      Q = 16 / hypot(3, 16);
    let lo = 0,
      hi = 0,
      up = 0,
      down = 0;
    for (const { p, m } of outlines) {
      const ax = C * m[0] + S * m[2],
        ay = C * m[4] + S * m[6],
        az = C * m[8] + S * m[10],
        ox = C * m[12] + S * m[14];
      const bx = Q * m[1] + P * (S * m[0] - C * m[2]),
        by = Q * m[5] + P * (S * m[4] - C * m[6]),
        bz = Q * m[9] + P * (S * m[8] - C * m[10]),
        oy = Q * (m[13] - lesson.center) + P * (S * m[12] - C * m[14]);
      for (let k = 0; k < p.length; k += 3) {
        const x = p[k],
          y = p[k + 1],
          z = p[k + 2];
        const a = ax * x + ay * y + az * z + ox,
          b = bx * x + by * y + bz * z + oy;
        lo = min(lo, a);
        hi = max(hi, a);
        up = max(up, b);
        down = min(down, b);
      }
    }
    // The stand is a sibling, not part of the moving silhouette. Its
    // bottom disc sits 2.64 steps below the feet. Keep the opposite rim
    // visible when a hook or wing drags the framing off centre. The rim
    // can come closer to the edge than moving steel.
    const rim = lesson.radius,
      floor = -Q * (lesson.center + rim * (2.64 * 0.054 + 0.061 / 2)) - P * rim;
    const r = max(
      lesson.height * 0.5,
      (up - down) / 1.79,
      (up - floor) / (0.882 + 0.954),
      (hi - lo) / 1.814 / aspect,
      (rim + max(hi, -lo)) / (0.907 + 0.954) / aspect,
      rim / 0.954 / aspect,
    );
    const side = r * aspect * 0.907,
      base = r * aspect * 0.954;
    return {
      r,
      pan: max(hi - side, rim - base, min(0, lo + side, base - rim)),
      lift: max(up - 0.882 * r, min(0, down + 0.908 * r, floor + 0.954 * r)),
    };
  }
  function create(folio) {
    const stage = new T.Group(),
      pivot = new T.Group(),
      unit = build(folio);
    stage.name = "拆招 · " + folio.name;
    stage.add(pivot);
    pivot.add(unit);
    stage.userData.lesson = folio;
    stage.userData.actor = unit;
    const support =
      folio.page === "sea"
        ? officer(pivot, folio)
        : folio.page === "night" && folio.slot === 1
          ? reflection(pivot)
          : folio.page === "night" && !folio.slot
            ? bells(pivot, folio)
            : null;
    const rotate = folio.page === "crown" && !folio.slot ? wheel(pivot, folio.moves[0]) : null;
    let finish;
    stage.userData.pose = (sample) => {
      const c = folio.moves[folio.move],
        { e, g, origin } = c;
      const q = Guide.seek(c, sample.moment ?? Guide.mark(c, 0), folio.dents);
      const angle = stage.rotation.y;
      stage.rotation.y = pivot.rotation.y = 0;
      pivot.position.set(0, 0, 0);
      stage.updateMatrixWorld(true);
      if (sample.injury) {
        e.reaction = sample.injury.reaction;
        e.breach = sample.injury.breach;
        e.staggered = sample.injury.staggered || 0;
      }
      const time = 0.76 + q.t + (sample.injury?.age || 0);
      finish?.();
      unit.userData.pose(e, time, g);
      support?.(c, q, time);
      rotate?.(c.id === "regalia");
      // Follow the body on its run, leaving the angle of sweeping
      // horns and the sternum fixed to the real locked heading.
      pivot.rotation.y = -origin.angle;
      pivot.position.set(-e.x, 0, -e.z).applyQuaternion(pivot.quaternion);
      stage.updateMatrixWorld(true);
      finish = Art.software ? Art.studioSurface(stage) : null;
      capture(stage);
      stage.rotation.y = angle;
    };
    return stage;
  }
  return { create, frame };
})();
