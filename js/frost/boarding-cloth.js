"use strict";
// The cloak is a pair of cloth panels, pinned under the collar. Only
// these decorative vertices use a spring solver; hits always read the
// officer's body. A paused photo never takes a second cloth step.
(() => {
  const B = Art.boarding,
    { T } = Art,
    { V, ease } = B;
  const { cos, sin, PI, max, min, abs } = Math;
  const { clamp } = FrostBoardSteel;
  function weave(mate) {
    const linen = Art.texture(512, (c, n) => {
      const rng = Art.random(mate ? 897 : 514);
      const shade = c.createLinearGradient(0, n, n, 0);
      for (const [p, tone] of [
        [0, mate ? "#652428" : "#131831"],
        [0.381, mate ? "#b23332" : "#214878"],
        [0.742, mate ? "#a33925" : "#172d57"],
        [1, mate ? "#ab4846" : "#284569"],
      ])
        shade.addColorStop(p, tone);
      c.fillStyle = shade;
      c.fillRect(0, 0, n, n);
      const mark = (points, ink, fill, w = 1) => {
        c.beginPath();
        c.moveTo(...points[0]);
        for (let j = 1; j < points.length; j++) c.lineTo(...points[j]);
        if (fill) {
          c.closePath();
          c.fillStyle = ink;
          c.fill();
        } else {
          c.strokeStyle = ink;
          c.lineWidth = w;
          c.stroke();
        }
      };
      const gold = "#dbab58",
        shadow = "#663e2e",
        bright = "#ffdc88";
      for (const p of [7, 25, 37]) {
        c.lineWidth = p === 25 ? 7 : 2.7;
        c.strokeStyle = p === 7 ? shadow : p === 37 ? bright : gold;
        c.strokeRect(p, p, n - 2 * p, n - 2 * p);
      }
      for (let j = 0; j < 20; j++) {
        const x = 17 + j * 24;
        mark(
          [
            [x, 41],
            [x + 12, 30],
            [x + 24, 41],
          ],
          shadow,
          false,
          2,
        );
        mark(
          [
            [x, 474],
            [x + 12, 481],
            [x + 24, 474],
          ],
          bright,
          false,
          2.3,
        );
      }
      // A split gull carrying an anchor. There is one warping texture,
      // shared across both panels, so the seam only opens when the clasp does.
      c.save();
      c.translate(256, mate ? 217 : 212);
      c.scale(1, 0.858);
      const frame = (k, ink, width) => {
        const line = [];
        for (let i = 0; i <= 8; i++) line.push([sin((i * PI) / 4) * k, cos((i * PI) / 4) * k]);
        mark(line, ink, false, width);
      };
      frame(168, "#305b69", 8);
      frame(153, shadow, 4.6);
      frame(149, gold, 3.4);
      for (const side of [-1, 1]) {
        c.save();
        c.scale(side, 1);
        const feather = [
          [4, 5],
          [61, -71],
          [117, -91],
          [193, -157],
          [156, -73],
          [77, -14],
          [29, 4],
        ];
        mark(feather, shadow, false, 12);
        mark(feather, gold, true);
        mark(
          [
            [7, -8],
            [64, -71],
            [112, -87],
            [183, -146],
            [119, -79],
            [73, -60],
          ],
          bright,
          true,
        );
        for (let i = 0; i < 4; i++) {
          const y = 12 + i * 19;
          const stroke = [
            [22, y],
            [77, y - 21],
            [153 - i * 11, y - 79 + i * 8],
            [127 - i * 13, y - 39 + i * 6],
            [78, y - 16],
            [38, y + 3],
          ];
          mark(stroke, "#edce8b", true);
        }
        mark(
          [
            [0, 145],
            [64, 124],
            [91, 90],
            [99, 91],
            [87, 113],
            [117, 61],
            [68, 69],
            [79, 77],
            [45, 111],
            [0, 122],
          ],
          gold,
          true,
        );
        mark(
          [
            [1, 101],
            [8, -65],
            [15, 77],
            [10, 137],
            [0, 144],
          ],
          bright,
          true,
        );
        mark(
          [
            [0, -49],
            [42, -59],
            [56, -48],
            [11, -41],
          ],
          gold,
          true,
        );
        c.restore();
      }
      c.beginPath();
      c.arc(0, -91, 23, 0, 2 * PI);
      c.lineWidth = 9;
      c.strokeStyle = gold;
      c.stroke();
      c.restore();
      c.lineWidth = 1.1;
      for (let i = 0; i < n; i++) {
        c.fillStyle = "rgba(244,207,153," + (0.031 + 0.082 * rng()) + ")";
        c.fillRect(i, 0, 1, n);
        c.fillStyle = "rgba(1,10,23," + rng() * 0.114 + ")";
        c.fillRect(0, i, n, 1);
      }
      for (let j = 0; j < 6776; j++) {
        c.fillStyle = j % 3 ? "rgba(5,13,17,.123)" : "rgba(221,183,134,.172)";
        c.fillRect(rng() * n, rng() * n, 1, 1 + rng() * 5);
      }
    });
    linen.anisotropy = Art.software ? 1 : 4;
    return linen;
  }
  // A single indexed dynamic mesh with a split down the back.
  function textile(parent, name, cols, rows, halves, mat) {
    const g = new T.BufferGeometry(),
      uv = [],
      tri = [],
      p = [],
      colors = [];
    const side = halves ? [-1, 1] : [1];
    for (const d of side)
      for (let j = 0; j <= rows; j++)
        for (let i = 0; i <= cols; i++) {
          const s = i / cols,
            t = j / rows,
            u = halves ? 0.5 + 0.5 * s * d : s,
            k = p.length / 3;
          p.push(0, 0, 0);
          uv.push(u, 1 - t);
          const dark = halves
            ? 0.76 + 0.19 * sin(PI * s) + 0.037 * sin(PI * (8 * s + t) * 0.72)
            : 1 - 0.077 * cos(12 * t);
          colors.push(dark, dark, dark);
          if (i && j) {
            const a = k - cols - 2,
              b = k - cols - 1;
            if (d > 0) tri.push(a, b, k, a, k, k - 1);
            else tri.push(a, k, b, a, k - 1, k);
          }
        }
    const pos = new T.Float32BufferAttribute(p, 3).setUsage(T.DynamicDrawUsage);
    g.setAttribute("position", pos);
    g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
    g.setIndex(tri);
    g.boundingSphere = new T.Sphere(V(0, 1, 0), 4.11);
    const mesh = new T.Mesh(g, mat);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.name = name;
    mesh.raycast = () => {};
    parent.add(mesh);
    return {
      mesh,
      set: (k, x, y, z) => pos.setXYZ(k, x, y, z),
      apply() {
        pos.needsUpdate = true;
        g.computeVertexNormals();
      },
    };
  }
  function mantle(root, body, mate) {
    const X = mate ? 5 : 9,
      Y = mate ? 7 : 14;
    const { set, apply } = textile(
      root,
      mate ? "肩巾" : "双尾披风",
      X,
      Y,
      true,
      new T.MeshPhongMaterial({
        map: weave(mate),
        shininess: 5,
        specular: 0x160b0d,
        side: T.DoubleSide,
        vertexColors: true,
      }),
    );
    const points = [],
      stretch = [],
      bias = [];
    for (const d of [-1, 1])
      for (let j = 0; j <= Y; j++)
        for (let i = 0; i <= X; i++) {
          const k = points.length;
          points.push({
            p: V(),
            last: V(),
            rest: V(),
            pin: V(),
            loose: V(),
            s: i / X,
            v: j / Y,
            d,
            mass: j === 0 ? 0 : j < 2 ? 0.516 : 1,
          });
          if (i) stretch.push([k, k - 1]);
          if (j) stretch.push([k, k - X - 1]);
          if (i && j) bias.push([k, k - X - 2], [k - 1, k - X - 1]);
          if (j >= 2) bias.push([k, k - X * 2 - 2]);
        }
    let prev = null,
      prior = NaN,
      slack = 0,
      oldAngle = 0;
    const step = 1 / 120,
      delta = V(),
      bend = V(),
      twine = V(),
      motion = V();
    function solve(links, strength) {
      for (const [a, b] of links) {
        const u = points[a],
          v = points[b],
          w = u.mass + v.mass;
        if (!w) continue;
        const span = delta.subVectors(u.p, v.p).length();
        if (span < 0.00001) continue;
        const gap = u.rest.distanceTo(v.rest);
        const strain = (span - gap) / span;
        if (strain < -0.071) continue;
        const k = (-strain * strength) / w;
        u.p.addScaledVector(delta, u.mass * k);
        v.p.addScaledVector(delta, -v.mass * k);
      }
    }
    function dress(v, q, fold, t) {
      const { s, d } = v,
        r = v.v;
      const flight = sin(t * 4.3 + r * 2.4 + s * 3.5);
      const extra = (mate ? 0.124 : 0.284) * q.run + 0.214 * q.rush;
      const w = mate ? 0.311 + 0.045 * r : 0.366 + 0.248 * r;
      const slip = fold * r * (mate ? 0.026 : 0.32);
      const px = s * w + (1 - s) * r * (0.032 + slip);
      const drape = (mate ? 0.69 : 1.449) * (1 - 0.147 * s * s);
      const hem = 0.046 * sin(s * 8.134 + d) * r * r;
      const sag = fold * 0.254 * r * r + 0.292 * extra * r;
      const knot = (mate ? 0.262 : 0.289) - 0.191 * s * s;
      const rest = v.rest;
      rest.set(
        d * px,
        0.646 - drape * r + hem + sag + 0.017 * s,
        -knot - (mate ? 0.191 : 0.39) * r - 0.029 * cos(s * PI * 4.7) - r * (extra + slip),
      );
      rest.applyQuaternion(body.quaternion).add(body.position);
      rest.y = max(0.056, rest.y);
      rest.z = min(rest.z, -knot - 0.195 * r - 0.199 * r * r);
      v.loose.copy(rest);
      v.loose.x += r * (0.124 * flight + 0.061 * cos(r * 8 - t * 5));
      v.loose.z -= r * (0.072 * flight + 0.086 * fold);
      v.loose.y += r * 0.041 * cos(t * 5.189 + r * 9 + d);
      if (!v.mass) v.pin.copy(rest);
    }
    function integrate(t, q) {
      for (const v of points) {
        const { p, last, s, d, mass } = v,
          r = v.v;
        if (!mass) {
          p.copy(v.pin);
          last.copy(p);
          continue;
        }
        const kick = sin(s * 10.3 + t * 5.162 - d * 0.916 + r * 4.335);
        const dy = -5.61 + min(14, q.run * 8.6 + q.rush * 11.2) * r;
        const dx = 1.621 + 1.826 * kick;
        const dz = -1.433 - 0.71 * kick - 1.6 * q.run;
        motion.subVectors(p, last).multiplyScalar(0.946);
        const speed = motion.length();
        if (speed > 0.047) motion.multiplyScalar(0.047 / speed);
        last.copy(p);
        bend.subVectors(v.loose, p).multiplyScalar(114 - 52 * r);
        p.add(motion)
          .addScaledVector(bend, step * step)
          .addScaledVector(twine.set(dx, dy, dz), step * step);
      }
      for (let i = 0; i < 3; i++) {
        solve(stretch, 0.935);
        solve(bias, 0.374);
        for (const v of points) {
          if (!v.mass) continue;
          const p = v.p,
            r = v.v;
          // A convex back, the inner boot, and finally the moving deck.
          const back = -0.32 + 0.197 * clamp(abs(p.x) / 0.399) ** 2;
          p.z = min(p.z, back - r * 0.096);
          p.y = max(0.047, p.y);
          if (v.s < 0.01 && r > 0.32) p.x = v.d * max(0.004, p.x * v.d);
        }
      }
    }
    return (q) => {
      const t = q.t;
      if (t === prior && prev && q.e.x === prev.x && q.e.z === prev.z && q.e.angle === oldAngle) return;
      const dt = t - prior,
        reset = !prev || !(dt >= 0 && dt < 0.174);
      const fold = clamp(q.fold + 0.114 * q.open);
      for (const v of points) dress(v, q, fold, t);
      if (reset) {
        for (const v of points) {
          v.p.copy(v.rest);
          v.last.copy(v.rest);
        }
        slack = 0;
      } else {
        const a = q.e.angle || 0;
        const dx = prev.x - q.e.x,
          dz = prev.z - q.e.z;
        const yaw = clamp(FrostBoardSteel.wrap(oldAngle - a), -0.246, 0.246);
        const C = cos(yaw),
          S = sin(yaw);
        const tx = clamp((dx * cos(a) - dz * sin(a)) / q.scale, -0.166, 0.166),
          tz = clamp((dx * sin(a) + dz * cos(a)) / q.scale, -0.249, 0.249);
        for (const v of points)
          for (const p of [v.p, v.last]) {
            const k = v.v * (0.53 + v.v * 0.27);
            const x = C * p.x + S * p.z,
              z = C * p.z - S * p.x;
            p.x += k * (x - p.x + tx);
            p.z += k * (z - p.z + tz);
          }
        slack += dt;
        while (slack >= step) {
          integrate(t - slack, q);
          slack -= step;
        }
      }
      oldAngle = q.e.angle || 0;
      prior = t;
      prev = { x: q.e.x, z: q.e.z };
      for (let i = 0; i < points.length; i++) {
        const v = points[i];
        if (!v.mass) v.p.copy(v.pin);
        const p = v.p;
        set(i, p.x, max(0.035, p.y), p.z);
      }
      apply();
    };
  }
  function flag(parent, major = false) {
    const X = 12,
      Y = 8;
    const { mesh, set, apply } = textile(
      parent,
      "白旗",
      X,
      Y,
      false,
      new T.MeshPhongMaterial({
        color: 0xf5efe3,
        emissive: 0x39362f,
        side: T.DoubleSide,
        vertexColors: true,
        shininess: 6,
        specular: 0x444037,
      }),
    );
    mesh.frustumCulled = false;
    return (t, amount) => {
      const rise = ease(amount);
      mesh.visible = rise > 0.022;
      if (!mesh.visible) return;
      let n = 0;
      for (let j = 0; j <= Y; j++)
        for (let i = 0; i <= X; i++) {
          const u = i / X,
            v = j / Y;
          const billow = 0.094 * sin(7.437 * t + 2.34 * v + u * 9.158) + 0.029 * sin(3.74 * t + u * 13.47);
          const x = 0.014 + 0.73 * u * rise;
          const z = -0.112 - 0.436 * v - 0.087 * u * u - 0.013 * cos(8.23 * v) * u + billow * u * 0.177;
          if (major) set(n++, x * 2.211, z * 2.211, u * billow * 2.39);
          else set(n++, x, u * billow, z);
        }
      apply();
    };
  }
  Object.assign(B, { mantle, flag });
})();
