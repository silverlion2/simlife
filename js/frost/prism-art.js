"use strict";
// The floor and edge renderers never keep time independently. A parry,
// a hit stop or a photo can suspend the source action at any substep.
Art.prism = (() => {
  const { T, pi, tau, Form, alloy, lit } = Art;
  const F = FrostFacets,
    R = FrostPrism,
    { Strokes } = FrostFX;
  const { cos, sin, abs, hypot, min, max } = Math;
  const { clamp, distance, bearing, polar } = F;
  const { ease } = Art.boarding;
  const mix = (a, b, k) => a + (b - a) * k;
  const hues = [0xffdf79, 0xff9859, 0x7dceff];
  const silver = 0xfff8e5,
    ghost = 0xd59cff,
    ready = 0x79ffdc;
  const colour = (a) => (!a.sample ? 0xff9139 : a.lit >= 0 ? ready : a.returning ? 0xff6b95 : ghost);
  function group(root, name) {
    const n = new T.Group();
    n.name = name;
    root.add(n);
    return n;
  }
  function dial(parent, ink) {
    const s = new Strokes();
    s.ring(1, [
      [-0.173, ink, 0],
      [-0.026, ink, 0.322],
      [0, ink, 0.764],
      [0.014, silver, 0.711],
      [0.117, ink, 0],
    ]);
    s.ring(0.954, [
      [-0.007, ink, 0],
      [0, silver, 0.793],
      [0.006, ink, 0],
    ]);
    for (let j = 0; j < 36; j++) {
      const b = (tau * j) / 36;
      // The interruptions in the inner ring lead the eye toward
      // the exact painted line used by the station test.
      const at = (r, a) => [r * sin(a + b), 0.003, r * cos(a + b)];
      if (j % 3) {
        s.triangle(at(0.941, 0.008), at(0.942, -0.008), at(0.894, 0), ink, 0.753);
      } else {
        const l = j % 9 === 0 ? 0.138 : 0.069;
        s.triangle(at(0.954, 0), at(0.9, 0.032), at(0.94 - l, 0), silver, 0.691);
        s.triangle(at(0.954, 0), at(0.9, -0.032), at(0.94 - l, 0), ink, 0.793);
      }
    }
    const m = s.mesh();
    m.renderOrder = 1;
    m.name = "Threshold of light";
    parent.add(m);
    return m;
  }
  function pool(parent, c) {
    const s = new Strokes();
    s.ring(0.436, [
      [-0.381, c, 0],
      [-0.253, c, 0.813],
      [-0.161, c, 0.414],
      [0, c, 0.147],
      [0.241, c, 0],
    ]);
    s.ring(0.339, [
      [-0.044, c, 0],
      [0, silver, 0.684],
      [0.026, c, 0],
    ]);
    for (let j = 0; j < 9; j++) {
      const a = (tau * j) / 9;
      const v = (r, h) => [r * sin(a), h, r * cos(a)];
      s.triangle(v(0.409, 0), v(0.592, 0), v(0.448, 0.114), c, 0.624);
    }
    const m = s.mesh();
    m.name = "Glass under the brazier";
    m.renderOrder = 1;
    parent.add(m);
    return m;
  }
  function stand(root, node, index) {
    const support = group(root, "Light " + index);
    support.position.set(node.x, 0.023, node.z);
    const c = hues[index],
      ring = dial(support, c),
      bowl = pool(support, c);
    const glass = Art.waylight.lantern(index);
    support.add(glass);
    const straps = new Form();
    for (let j = 0; j < 6; j++) {
      const a = (tau * j) / 6,
        r = 0.243;
      straps.box(alloy(0x3b3c52), r * sin(a), 0.009, r * cos(a), 0.113, 0.023, 0.191, 0, a);
      straps.rock(lit(c), r * sin(a), 0.033, r * cos(a), 0.068, 0.032, 0.094, 0, a);
    }
    const base = straps.bake();
    // A low setting, so a materialised hero can cross the mark on foot.
    base.traverse((n) => (n.castShadow = false));
    support.add(base);
    const spark = glass.children.find((o) => o.isSprite);
    let level = Number.NaN;
    return {
      node,
      ring,
      bowl,
      support,
      glass,
      step(p, h, dt, reduced, lead) {
        const d = min(distance(h, node), distance(p.owner, node));
        const near = p.inside === index && !node.used;
        const active = p.copy && !p.copy.locked;
        const marked = p.copy?.locked && p.copy.lit === index;
        const used = node.used;
        const spent = used ? ease((p.age - node.time) / 0.319) : 0;
        const target = clamp((d - 0.331) / 0.758, 0.281, 1) * (1 - spent);
        if (!Number.isFinite(level)) level = target;
        else if (dt > 0) level = mix(level, target, 1 - Math.exp(-22 * dt));
        const age = reduced ? 0 : p.age;
        const pulse = 0.5 + 0.5 * sin(age * 3.17 + index * 0.829);
        const energy =
          marked || (near && active) ? 1 : lead === node && active ? 0.793 : active ? 0.553 : 0.212;
        glass.visible = level > 0.027;
        glass.scale.setScalar(0.896 * level);
        glass.position.y = (0.889 + 0.096 * pulse + 0.291 * energy) * level + 0.279 * spent;
        glass.rotation.set(
          0.039 * sin(age * 2 + index),
          index * 0.634 + 0.337 * sin(0.617 * age + index),
          0.093 * sin(1.661 * age),
        );
        glass.userData.at = glass.position.y + support.position.y;
        if (spark) spark.material.opacity = (0.454 + 0.146 * pulse + 0.286 * energy) * level;
        base.rotation.y = -age * 0.217;
        base.scale.setScalar(used ? 0.671 : 1);
        bowl.material.opacity = used ? 0.269 : level * (0.483 + 0.451 * energy);
        bowl.scale.setScalar(used ? 0.776 : 1 + 0.226 * energy);
        // Preserve the exact radius. Breathing the whole dial would give
        // an incorrect extra step of safety just before capture.
        ring.scale.setScalar(p.r);
        ring.rotation.y = lead === node ? -0.191 * age : 0;
        ring.material.opacity = (1 - spent) * min(1, 0.233 + energy * 0.822 + 0.039 * pulse);
        ring.visible = ring.material.opacity > 0.038;
      },
    };
  }
  function marker(root) {
    const outer = new Strokes(),
      fill = new Strokes(),
      way = new Strokes();
    outer.ring(1, [
      [-0.153, ghost, 0],
      [0, ghost, 0.482],
      [0.061, ghost, 0],
    ]);
    for (let j = 0; j < 4; j++) {
      const b = j * pi * 0.5;
      const v = (r, u) => [r * sin(b + u), 0, r * cos(b + u)];
      outer.triangle(v(1.037, 0.089), v(1.037, -0.089), v(1.243, 0), silver, 0.9);
    }
    // Exactly 120 arc segments to give the timer sub-pixel steps.
    fill.band(
      120,
      [
        [-0.066, 0xffffff, 0],
        [-0.022, 0xffffff, 0.941],
        [0.036, 0xffffff, 0.969],
        [0.086, 0xffffff, 0],
      ],
      (u, w) => [sin(tau * u) * (0.927 + w), 0.002, cos(tau * u) * (0.927 + w)],
    );
    for (let i = 0; i < 5; i++) {
      const z = i * 0.271;
      way.triangle([-0.121, 0, z], [0, 0, z + 0.121], [0, 0, z + 0.052], ready, 0.95 - i * 0.119);
      way.triangle([0.121, 0, z], [0, 0, z + 0.121], [0, 0, z + 0.052], silver, 0.751 - i * 0.079);
    }
    const frame = outer.mesh(),
      arc = fill.mesh(),
      arrow = way.mesh();
    root.add(frame, arc, arrow);
    frame.name = "Follow the ghost";
    arc.name = "Time until binding";
    arrow.name = "Innermost free light";
    frame.renderOrder = arc.renderOrder = 4;
    arrow.renderOrder = 1;
    return (p, g, reduced, lead) => {
      const a = p.copy;
      const visible = !!a && !a.returning && (!a.locked || a.t - a.wait < 0.299);
      frame.visible = arc.visible = visible;
      arrow.visible = visible && !a.locked && p.inside < 0 && !!lead;
      if (!visible) return;
      const lit = p.inside >= 0 || a.lit >= 0;
      const u = clamp(a.t / (a.wait || 1));
      const lock = a.locked ? ease((a.t - a.wait) / 0.299) : 0;
      const r = 0.629 + 0.617 * (1 - u) + lock * 0.298;
      frame.position.set(a.mark.x, 0.083, a.mark.z);
      frame.scale.setScalar(r);
      frame.material.color.setHex(lit ? 0x69fcca : 0xffffff);
      frame.material.opacity = 1 - lock;
      frame.rotation.y = reduced ? 0 : u * pi * 0.5;
      arc.position.copy(frame.position);
      arc.rotation.y = pi;
      arc.scale.setScalar(r);
      arc.material.opacity = 0.9 - lock * 0.9;
      arc.geometry.setDrawRange(0, 18 * Math.round(120 * u));
      if (arrow.visible) {
        const angle = bearing(a.mark, lead);
        const start = polar(a.mark, angle, r + 0.125 + (reduced ? 0 : 0.126 * sin(14 * p.age)));
        arrow.position.set(start.x, 0.061, start.z);
        arrow.rotation.y = angle;
        arrow.scale.z = min(1, distance(a.mark, lead) * 0.2);
      }
    };
  }

  // A small dynamic strip is shared by the four kinds of edge. It is
  // sampled analytically, so even a long rendered frame contains an arc.
  function stroke(root, copy) {
    const geo = new T.BufferGeometry(),
      n = 84,
      width = 6;
    const pos = new T.BufferAttribute(new Float32Array((n + 1) * width * 3), 3);
    const paint = new T.BufferAttribute(new Float32Array((n + 1) * width * 4), 4);
    const tri = [];
    for (let j = 0; j < n; j++)
      for (let i = 0; i < width - 1; i++) {
        const a = j * width + i,
          b = a + width;
        tri.push(a, b, b + 1, a, b + 1, a + 1);
      }
    geo.setAttribute("position", pos.setUsage(T.DynamicDrawUsage));
    geo.setAttribute("color", paint.setUsage(T.DynamicDrawUsage));
    geo.setIndex(tri);
    const mat = new T.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      blending: T.AdditiveBlending,
      forceSinglePass: true,
    });
    const ribbon = new T.Mesh(geo, mat);
    ribbon.frustumCulled = false;
    ribbon.name = copy ? "Double swept light" : "Blade swept light";
    ribbon.renderOrder = copy ? 9 : 8;
    const head = Art.halo(0xff9a41, 0.917, 0.86);
    root.add(ribbon, head);
    const aColor = new T.Color(),
      bColor = new T.Color(),
      cColor = new T.Color();
    const key = [0, 0.19, 0.628, 0.939, 0.972, 1],
      sides = [-1, -0.21, -0.037, 0.037, 0.21, 1];
    const fade = [0, 0.391, 0.769, 0.894, 0.429, 0];
    function vertex(i, v, x, y, z, c, alpha) {
      const k = i * width + v;
      pos.setXYZ(k, x, y, z);
      paint.setXYZW(k, c.r, c.g, c.b, alpha);
    }
    return (a, reduced, recover = 0) => {
      const shown = a?.shape && a.t >= (a.wait || 0) + (a.tell || a.wind);
      head.visible = ribbon.visible = !!shown;
      if (!shown) return;
      const shape = a.shape;
      const u = R.progress(a),
        fan = shape.form === "fan",
        line = shape.form === "line";
      const ink = colour(a);
      const short = clamp(1 - max(recover, a.t - (a.wait || 0) - (a.tell || a.wind) - a.duration) / 0.166);
      if (!short) {
        ribbon.visible = head.visible = false;
        return;
      }
      head.material.color.setHex(ink);
      aColor.setHex(ink);
      bColor.setHex(0xfffcde);
      cColor.copy(aColor).lerp(bColor, 0.609);
      mat.opacity = (reduced ? 0.39 : 1) * short;
      const lag = reduced ? 0.067 : (copy ? 0.284 : 0.374) * short;
      const reverse = shape.form === "tide";
      const edge = F.edge(shape, u);
      const fire = a.i === 3;
      const end = polar(edge, edge.angle, edge.reach);
      const extent = (fire || copy ? 1.247 : 0.712) * (0.714 + 0.332 * sin(pi * u));
      head.scale.setScalar(reduced ? 0.425 : extent);
      head.material.opacity = (reduced ? 0.46 : 0.92) * short;
      head.position.set(
        end.x,
        fan ? (copy ? 0.972 : 1.481 - 0.32 * u) : fire ? 1.348 : copy ? 0.977 : 1.063,
        end.z,
      );
      head.visible = fan || line;
      for (let j = 0; j <= n; j++) {
        const f = j / n;
        if (fan) {
          const state = max(0, u - lag * f);
          const dir = shape.angle + shape.turn * (2 * state - 1) * shape.half;
          const h = copy ? 1.051 + 0.151 * sin(pi * state) : 1.481 - 0.32 * state;
          const taper = (1 - f) ** 1.37;
          const r = shape.reach * (1 - 0.044 * f);
          for (let i = 0; i < width; i++) {
            const d = min(0.706, r * 0.34) + (r - min(0.706, r * 0.34)) * key[i];
            const bright = i === 4 ? 1 : i === 3 ? 0.681 : i === 2 ? 0.367 : i === 1 ? 0.069 : 0;
            vertex(
              j,
              i,
              shape.x + sin(dir) * d,
              h + 0.023 * f + 0.017 * (d - r),
              shape.z + cos(dir) * d,
              i === 4 ? bColor : i === 3 ? cColor : aColor,
              taper * bright * (copy ? 0.807 : 1),
            );
          }
        } else if (line) {
          const C = cos(edge.angle),
            S = sin(edge.angle),
            w = (fire ? 0.441 : 0.266) * (0.21 + 0.779 * sin(pi * f));
          const d = edge.reach * (1 - f) - min(u * shape.reach, fire ? 2.486 : 1.036) * f;
          const h = (fire ? 1.331 : copy ? 0.973 : 1.063) + 0.089 * sin(pi * f);
          for (let i = 0; i < width; i++) {
            const offset = w * sides[i];
            vertex(
              j,
              i,
              edge.x + S * d + C * offset,
              h + offset * 0.663,
              edge.z + C * d - S * offset,
              i === 2 || i === 3 ? bColor : aColor,
              fade[i] * min(1, f * 11) * (1 - f),
            );
          }
        } else {
          const t = tau * f;
          const h = 0.49 + 0.193 * sin(pi * u) + 0.087 * cos(t * 4.77 + u * 3);
          for (let i = 0; i < width; i++) {
            const z = sides[i],
              r = max(0.001, edge.reach + z * 0.283 * (reverse ? -1 : 1));
            vertex(
              j,
              i,
              shape.x + r * sin(t),
              0.083 + h * max(0, 1 - abs(z) * 2),
              shape.z + r * cos(t),
              i === 2 || i === 3 ? cColor : aColor,
              fade[i] * (i === 2 ? 0.941 : 0.72),
            );
          }
        }
      }
      pos.needsUpdate = true;
      paint.needsUpdate = true;
    };
  }
  function lightFlight(view, from, target, color, low, high, life = 0.36) {
    const full = view.feedback !== 0;
    const bands = new Strokes(),
      angle = bearing(from, target);
    const count = full ? 3 : 1;
    for (let j = 0; j < count; j++) {
      const pts = [];
      for (let i = 0; i <= 28; i++) {
        const u = i / 28,
          over = sin(pi * u);
        const arc = (j === 1 ? 1 : j === 2 ? -1 : 0) * 0.386 * over;
        const x = mix(from.x, target.x, u) + arc * cos(angle),
          z = mix(from.z, target.z, u) - arc * sin(angle);
        const y = mix(low, high, u) + over * (0.641 + j * 0.164);
        pts.push([x, y, z, (0.026 + 0.067 * over) * (j === 0 ? 1 : 0.52)]);
      }
      bands.ribbon(pts, color, j ? 0.664 : 1);
    }
    const ray = bands.mesh();
    ray.name = "Lantern return";
    ray.frustumCulled = false;
    ray.renderOrder = 9;
    const maxCount = ray.geometry.index.count;
    view.timed(ray, life, (u) => {
      ray.material.opacity = (full ? 0.943 : 0.42) * (1 - ease(u));
      if (count === 1) ray.geometry.setDrawRange(0, min(maxCount, 36 * Math.ceil(28 * min(1, u * 4.07))));
    });
  }
  function wave(view, p, c, r, time = 0.316) {
    const s = new Strokes();
    s.ring(1, [
      [-0.173, c, 0],
      [-0.051, c, 0.351],
      [0, silver, 0.917],
      [0.026, c, 0.473],
      [0.09, c, 0],
    ]);
    for (let j = 0; j < 8; j++) {
      const a = (tau * j) / 8;
      s.triangle(
        [0.792 * sin(a), 0, 0.792 * cos(a)],
        [0.871 * sin(a + 0.057), 0.041, 0.871 * cos(a + 0.057)],
        [sin(a), 0, cos(a)],
        c,
        0.914,
      );
    }
    const ring = s.mesh(),
      reduced = view.feedback === 0;
    ring.position.set(p.x, 0.11, p.z);
    view.timed(ring, time, (u) => {
      ring.scale.setScalar(r * (reduced ? 0.822 : 1 - (1 - u) ** 2));
      ring.material.opacity = (1 - u) * (reduced ? 0.347 : 1);
    });
  }
  function event(view, { event, a }) {
    const p = view.game.prism;
    if (!p) return;
    const h = view.game.h;
    const full = view.feedback !== 0;
    if (event === "supply") {
      for (const b of p.stations) if (!b.used) wave(view, b, ready, p.r, 0.529);
    } else if (event === "capture") {
      view.duelLights?.echo.fit(a.equip);
      wave(view, a.mark, ghost, 1.156, 0.283);
      if (full) lightFlight(view, p.owner, h, ghost, 1.782, 1.247);
    } else if (event === "lock") {
      wave(view, a.mark, colour(a), a.lit >= 0 ? p.r : 1.274);
      if (full) view.sparks(a.mark, colour(a), 8);
    } else if (event === "retrace") {
      const from = R.source(a);
      wave(view, from, colour(a), 0.916, 0.284);
    } else if (event === "return") {
      const colour = hues[a.lit];
      lightFlight(view, a.mark, p.owner, colour, 1.063, 1.781, 0.47);
      wave(view, p.owner, ready, 1.866);
      if (full) {
        view.sparks(a.mark, ready, 13);
        view.sparks(p.owner, colour, 15);
      }
    } else if (event === "strike" && a.damage > 0) {
      if (full) view.sparks(h, colour(a), a.sample ? 9 : 6);
    }
  }
  function create(view) {
    const g = view.game,
      p = g.prism;
    if (!p) return null;
    const root = group(view.scene, "Three waiting fires");
    const brackets = p.stations.map((n, i) => stand(root, n, i));
    const track = marker(root),
      echo = Art.aftercast.create(view, root);
    const host = Art.facetTrace.create(false),
      copy = Art.facetTrace.create(true);
    root.add(host.mesh, copy.mesh);
    const real = stroke(root, false),
      phantom = stroke(root, true);
    const item = {
      root,
      echo,
      brackets,
      host,
      copy,
      step(t, dt) {
        const reduced = view.feedback === 0,
          lead = R.nearest(p, g.h);
        for (const b of brackets) b.step(p, g.h, dt, reduced, lead);
        const dead = p.finished || p.failed || g.result;
        const live = dead ? null : p.host,
          shadow = dead ? null : p.copy;
        track(p, g, reduced, lead);
        host.show(live, p.age, reduced);
        copy.show(shadow, p.age, reduced);
        if (shadow?.lit >= 0 && copy.mesh.visible) copy.u.opacity.value *= 0.433;
        if (dead) root.visible = false;
        echo.step(shadow, p.age, reduced);
        const back = !dead && p.previous;
        const tail = back && !back.a.returning && R.progress(back.a) === 1 && p.age - back.finished < 0.166;
        real(live || (tail ? back.a : null), reduced, tail ? p.age - back.finished : 0);
        phantom(shadow, reduced);
      },
    };
    item.step(0, 0);
    return item;
  }
  function pick(view, x, y) {
    const p = view.game.prism,
      lights = view.duelLights;
    if (!p || !lights || view.game.result) return null;
    let found = null,
      best = Infinity;
    for (const { node, glass } of lights.brackets) {
      if (node.used) continue;
      const base = view.project(node, 0.097);
      const height = view.project(node, glass.userData.at || 1);
      const k = clamp(hypot(base[0] - height[0], base[1] - height[1]) * 0.451, 13, 27);
      const gap = min(hypot(base[0] - x, base[1] - y), hypot(height[0] - x, height[1] - y));
      if (gap < k && gap < best) {
        best = gap;
        found = node;
      }
    }
    // Never steal the attack if the keeper crosses the brazier.
    return found && !view.combatAt(x, y) ? found : null;
  }
  return { create, pick, event };
})();
