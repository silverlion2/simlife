"use strict";
// A split, lined fighting coat. The back skirts are hung below the
// mirror's pivot and can pass each other. The front strip slides over
// actual thigh and knee positions, not the attack volume.
Art.backlight.costume = (() => {
  const { T, tau } = Art;
  const { sin, cos, max, min, abs } = Math;
  const { V } = Art.boarding;
  const clamp = FrostFacets.clamp;
  const rgb = (x) => "#" + x.toString(16).padStart(6, "0");
  function thread(q) {
    const map = Art.texture(512, (c, w) => {
      const shade = c.createLinearGradient(0, 0, w, w),
        rng = Art.random(659790 + q.k);
      shade.addColorStop(0, rgb(q.lining));
      shade.addColorStop(0.56, rgb(q.coat));
      shade.addColorStop(0.922, rgb(q.velvet));
      c.fillStyle = shade;
      c.fillRect(0, 0, w, w);
      const gold = q.k === 2 ? "#b7d4eb" : "#c28a4a",
        light = q.k === 2 ? "#fff1cd" : "#f4d17a";
      const edge = "#26162d",
        sheen = rgb(q.flare);
      function path(points, c1, c2, width = 3) {
        c.beginPath();
        c.moveTo(...points[0]);
        for (let i = 1; i < points.length; i++) c.lineTo(...points[i]);
        if (c1) {
          c.closePath();
          c.fillStyle = c1;
          c.fill();
        }
        if (c2) {
          c.lineWidth = width;
          c.strokeStyle = c2;
          c.stroke();
        }
      }
      function ellipse(x, y, a, b, col, width) {
        c.strokeStyle = col;
        c.lineWidth = width;
        c.beginPath();
        c.ellipse(x, y, a, b, 0, 0, tau);
        c.stroke();
      }
      const leaf = (d, x, y, a, b, col, s = 0) => {
        path(
          [
            [x - a, y],
            [x + s, y - b],
            [x + a, y],
            [x - s, y + b],
          ],
          col,
          d,
          2.2,
        );
      };
      c.save();
      c.translate(w * 0.5, 0);
      for (const d of [-1, 1]) {
        c.save();
        c.scale(d, 1);
        for (let j = 0; j < 4; j++) {
          path(
            [
              [252 - j * 13, -20],
              [252 - j * 13, 491 - j * 7],
              [1, 505 - j * 7],
            ],
            null,
            j % 2 ? gold : light,
            j === 1 ? 9 : 3.3,
          );
        }
        path(
          [
            [201, -4],
            [209, 284],
            [194, 376],
            [42, 392],
          ],
          null,
          edge,
          11,
        );
        path(
          [
            [201, -4],
            [209, 284],
            [194, 376],
            [42, 392],
          ],
          null,
          gold,
          4,
        );
        for (let i = 0; i < 20; i++) leaf(edge, 232, 23 * i, 6, 8, i % 4 === 1 ? light : gold);
        for (let i = 0; i < 7; i++) leaf(edge, 188 - i * 7, 47 + i * 33, 6, 14, gold, 6);
        path(
          [
            [0, 413],
            [88, 297],
            [55, 191],
            [31, 117],
            [5, 61],
          ],
          null,
          light,
          3,
        );
        path(
          [
            [0, 437],
            [153, 343],
            [119, 249],
            [92, 148],
            [49, 57],
          ],
          null,
          gold,
          5,
        );
        for (let i = 0; i < 4; i++) {
          const x = 76 + 19 * i,
            y = 131 + 21 * i;
          path(
            [
              [x, y],
              [x + 58 - i * 6, y - 51 + i * 2],
              [x + 33, y + 7],
              [x + 26, y + 18],
            ],
            gold,
            edge,
          );
        }
        c.restore();
      }
      for (const [r, b, col] of [
        [152, 8, edge],
        [151, 4, gold],
        [133, 2, light],
        [111, 3, gold],
        [89, 4, sheen],
      ]) {
        ellipse(0, 272, r, r * 0.417, col, b);
      }
      for (let i = 0; i < 42; i++) {
        const a = (tau * i) / 42;
        const r = i % 7 === 0 ? 11 : 4;
        leaf(light, 133 * sin(a), 272 + 55 * cos(a), r, r * 0.56, i % 7 ? gold : sheen);
      }
      leaf(edge, 0, 273, 69, 127, gold);
      leaf(light, 0, 273, 54, 114, rgb(q.velvet));
      ellipse(0, 273, 35, 15, gold, 4);
      leaf(light, 0, 273, 21, 47, sheen);
      for (let j = 0; j < 5; j++) leaf(edge, 0, 78 + j * 17, 7, 9, j === 4 ? light : gold);
      c.restore();
      for (let j = 0; j < w; j++) {
        c.fillStyle = "rgba(9,9,21," + 0.167 * rng() + ")";
        c.fillRect(j, 0, 1, w);
        c.fillStyle = j % 2 ? "rgba(248,192,140,.031)" : "rgba(6,5,13,.093)";
        c.fillRect(0, j, w, 1);
      }
      for (let j = 0; j < 12500; j++) {
        c.fillStyle = j % 5 ? "rgba(16,9,8,.173)" : "rgba(237,198,152,.114)";
        c.fillRect(rng() * w, rng() * w, 1, 1 + 3 * rng());
      }
    });
    map.anisotropy = Art.software ? 1 : 4;
    return map;
  }
  function sew(root, kit) {
    const X = 6,
      Y = 11,
      pts = [],
      links = [],
      uv = [],
      colour = [],
      tri = [];
    for (const d of [-1, 1, 0]) {
      for (let j = 0; j <= Y; j++)
        for (let i = 0; i <= X; i++) {
          const k = pts.length,
            r = j / Y,
            s = i / X,
            mass = !j ? 0 : j === 1 ? 0.33 : 1;
          const p = V();
          pts.push({ p, last: V(), goal: V(), s, r, d, mass });
          const a = k - X - 2,
            b = k - X - 1;
          if (i) links.push({ a: k - 1, b: k, w: 0.93 });
          if (j) links.push({ a: b, b: k, w: 0.898 });
          if (i && j) {
            links.push({ a, b: k, w: 0.411 }, { a: b, b: k - 1, w: 0.411 });
            tri.push(a, b, k, a, k, k - 1);
          }
          if (j > 1) links.push({ a: k - 2 * X - 2, b: k, w: 0.267 });
          uv.push(s, 1 - r);
          const c = (0.791 + 0.281 * sin(19 * s + 0.274 * r)) * (0.527 + 0.531 * r);
          colour.push(c, c, c);
        }
    }
    const mat = new T.MeshPhongMaterial({
      color: 0xfaf5fa,
      map: thread(kit.q),
      shininess: 4,
      specular: 0x140e10,
      side: T.DoubleSide,
      vertexColors: true,
    });
    const geo = new T.BufferGeometry(),
      pos = new T.BufferAttribute(new Float32Array(pts.length * 3), 3);
    pos.setUsage(T.DynamicDrawUsage);
    geo.setAttribute("position", pos);
    geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    geo.setAttribute("color", new T.Float32BufferAttribute(colour, 3));
    geo.setIndex(tri);
    geo.boundingSphere = new T.Sphere(V(0, 0.997, 0), 2.034);
    const tail = new T.Mesh(geo, mat);
    root.add(tail);
    tail.castShadow = tail.receiveShadow = true;
    tail.name = "藏灯礼袍";
    tail.raycast = () => {};
    const { hip, body, legs } = kit;
    let prior = NaN,
      prevX = 0,
      prevZ = 0,
      prevA = 0,
      slack = 0;
    const temp = V(),
      loose = V();
    function form(u, q) {
      const { r, s, d, goal: p } = u;
      const f = sin(18.2 * s + 1.142 * d);
      if (d) {
        const wid = 0.247 - 0.019 * r + 0.213 * r * r;
        const x = d * (wid * s + 0.023 + 0.083 * r * r);
        const length = (1.432 + 0.114 * sin(s * 5.04)) * (1 - 0.147 * s);
        p.set(x, 0.294 - length * r, -0.222 + 0.088 * s * s + 0.037 * f - 0.238 * r);
        p.applyQuaternion(body.quaternion).add(body.position);
        p.z = min(-0.163 - 0.209 * r, p.z);
        p.z -= (0.269 * q.run + 0.174 * q.rush + 0.143 * q.down) * r;
      } else {
        const w = 2 * s - 1;
        p.set(
          w * (0.129 + 0.019 * r),
          0.015 - (0.986 - 0.157 * abs(w)) * r,
          0.214 - 0.033 * w * w + 0.022 * f * r,
        );
        p.applyQuaternion(hip.quaternion).add(hip.position);
        p.z += 0.087 * r + 0.063 * r * q.run;
      }
      p.y = max(0.064, p.y + 0.24 * q.down * r * r);
      if (!r) u.p.copy(u.last.copy(p));
    }
    function separate(v) {
      const { p, r, d } = v;
      if (!r) return;
      // Project the fabric out of a pair of moving tapered volumes.
      for (const leg of legs) {
        const knee = leg.lower.position,
          upper = p.y > knee.y;
        const b = upper ? leg.upper.position : leg.foot.position;
        const span = b.y - knee.y,
          k = clamp((p.y - knee.y) / (span || 0.001));
        const h = upper ? 0.151 : 0.125;
        const x = p.x - knee.x - (b.x - knee.x) * k,
          y = p.y - knee.y - span * k;
        const z = knee.z + (b.z - knee.z) * k;
        const dist = h * h - x * x - y * y;
        if (dist <= 0) continue;
        const push = Math.sqrt(dist) + 0.024;
        if (d) p.z = min(p.z, z - push);
        else p.z = max(p.z, z + push + 0.073 * (1 - k));
      }
      if (d) {
        p.z = min(p.z, -0.143 - 0.073 * r);
        if (r > 0.223) p.x = d * max(0.007, p.x * d);
      } else p.z = max(p.z, 0.152);
      p.y = max(0.031, p.y);
    }
    const step = 1 / 90;
    function integrate(t, q) {
      for (const v of pts) {
        if (!v.mass) continue;
        const { last, p, r, s, goal, d } = v;
        temp.subVectors(p, last).multiplyScalar(0.926);
        if (temp.lengthSq() > 0.0025) temp.setLength(0.05);
        last.copy(p);
        const sway = sin(t * 4.62 + r * 2.461 + s * 3.781);
        loose.subVectors(goal, p).multiplyScalar(142 - 42 * r);
        loose.x += r * (1.16 + 3.66 * sway);
        loose.y += r * (1.747 + 6.16 * q.run) - 6.37;
        loose.z += r * (d ? -1 : 1) * (4.727 + 2.138 * sway);
        p.add(temp).addScaledVector(loose, step * step);
      }
      for (let j = 0; j < 3; j++) {
        for (const { a, b, w } of links) {
          const A = pts[a],
            B = pts[b],
            m = A.mass + B.mass;
          if (!m) continue;
          const size = temp.subVectors(A.p, B.p).length();
          const strain = 1 - A.goal.distanceTo(B.goal) / max(0.0001, size);
          if (strain < -0.08) continue;
          A.p.addScaledVector(temp, (-strain * w * A.mass) / m);
          B.p.addScaledVector(temp, (strain * w * B.mass) / m);
        }
        for (const v of pts) separate(v);
      }
    }
    return (q) => {
      const t = q.t,
        dt = t - prior,
        e = q.e;
      if (dt === 0) return;
      const a = e.angle || 0;
      for (const v of pts) form(v, q);
      if (!(dt > 0) || dt > 0.245) {
        for (const v of pts) {
          v.p.copy(v.goal);
          separate(v);
          v.last.copy(v.p);
        }
        slack = 0;
      } else {
        const turn = clamp(FrostFacets.wrap(prevA - a), -0.353, 0.353),
          s = sin(turn),
          c = cos(turn);
        const x = clamp((prevX - e.x) * cos(a) - (prevZ - e.z) * sin(a), -0.181, 0.181);
        const z = clamp((prevX - e.x) * sin(a) + (prevZ - e.z) * cos(a), -0.224, 0.224);
        // Preserve world momentum during a pivot, including last frame's
        // sample. Advecting only p here adds a second impulse.
        for (const v of pts)
          if (v.mass) {
            const k = v.r * 0.479;
            for (const p of [v.p, v.last]) {
              const u = c * p.x + s * p.z + x,
                b = c * p.z - s * p.x + z;
              p.x += k * (u - p.x);
              p.z += k * (b - p.z);
            }
          }
        slack += dt;
        while (slack >= step) {
          integrate(t - slack, q);
          slack -= step;
        }
      }
      for (let i = 0; i < pts.length; i++) {
        const v = pts[i];
        separate(v);
        const { x, y, z } = v.p;
        pos.setXYZ(i, x, y, z);
      }
      pos.needsUpdate = true;
      geo.computeVertexNormals();
      prior = t;
      prevX = e.x;
      prevZ = e.z;
      prevA = a;
    };
  }
  return sew;
})();
