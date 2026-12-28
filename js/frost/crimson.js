"use strict";
// Canvas supplies only the embroidery and weave. The pleats, hems,
// swaying tears, shadows and swept edges are live double-sided cloth.
Art.penitent.cloth = (() => {
  const { T, pi, tau } = Art;
  const { sin, cos, min, max, abs, hypot } = Math;
  const { V } = Art.boarding;
  const { clamp } = FrostFlail;
  const rgb = (c) => "#" + c.toString(16).padStart(6, "0");
  function damask(q) {
    const map = Art.texture(512, (c, size) => {
      const rand = Art.random(71298737 + q.k);
      const shade = c.createLinearGradient(0, 0, 0, size);
      shade.addColorStop(0, rgb(q.shadow));
      shade.addColorStop(0.15, rgb(q.skirt));
      shade.addColorStop(0.496, q.k === 2 ? "#703551" : "#ad3329");
      shade.addColorStop(0.914, rgb(q.skirt));
      shade.addColorStop(1, "#341421");
      c.fillStyle = shade;
      c.fillRect(0, 0, size, size);
      c.translate(size / 2, 0);
      const gold = "#c09353", bright = "#eec888", dark = "#481e21";
      function line(x, y, a, b, color, w) {
        c.strokeStyle = color;
        c.lineWidth = w;
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(a, b);
        c.stroke();
      }
      function ring(r, color, w) {
        c.strokeStyle = color;
        c.lineWidth = w;
        c.beginPath();
        c.arc(0, 0, r, 0, tau);
        c.stroke();
      }
      for (const d of [-1, 1]) {
        for (const [x, w, tint] of [[233, 31, dark], [218, 6, gold], [231, 2, bright], [245, 8, gold], [206, 2, bright]])
          line(x * d, 0, x * d, size, tint, w);
        for (let j = 0; j < 48; j++) {
          const y = j * 11;
          line(d * 224, y, d * 241, y + 5, bright, 3);
          line(d * 241, y + 5, d * 224, y + 11, gold, 3);
        }
        for (let j = 0; j < 7; j++) {
          const x = d * (97 + j * 14), y = 191 + j * 8;
          line(x, y, x, 347 - j * 7, j % 2 ? gold : bright, j % 2 ? 6 : 2);
          line(x, y + 13, d * 11, y - 57, gold, 3);
        }
        line(0, 412, d * 188, 348, gold, 8);
        line(0, 420, d * 188, 356, gold, 3);
        line(0, 392, d * 128, 335, bright, 2);
      }
      c.save();
      c.translate(0, 248);
      c.scale(1.408, 1);
      ring(87, dark, 28);
      ring(92, gold, 11);
      ring(99, bright, 2);
      ring(68, gold, 4);
      for (let j = 0; j < 12; j++) {
        c.rotate(pi / 6);
        line(-11, 68, 0, j % 3 ? 96 : 114, gold, 3);
        line(11, 68, 0, j % 3 ? 96 : 114, bright, 2);
      }
      ring(21, bright, 7);
      line(0, 19, 0, 139, gold, 10);
      line(-15, 122, 15, 122, bright, 6);
      line(-15, 135, 15, 135, gold, 6);
      c.restore();
      // Hand-worn cloth and lines of twill, directional at close range.
      for (let j = -512; j < 768; j += 3) line(j, 0, j - 256, 512, "rgba(255,218,175,.067)", 1);
      for (let i = 0; i < 11218; i++) {
        c.fillStyle = rand() < 0.31 ? "#e9c29924" : "#12070b31";
        c.fillRect((rand() - 0.5) * size, rand() * size, 1 + 2 * rand(), 0.7 + 4 * rand());
      }
    });
    map.anisotropy = 4;
    return map;
  }
  const rows = 17;
  function sew(root, kit) {
    const pts = [], edges = [], ids = [], uv = [], colors = [];
    const { legs, hip, body } = kit;
    const attach = (a, b, k) => edges.push({ a, b, rest: 0, k });
    function panel(side, length, width, cols, front = false) {
      const grid = [], base = pts.length;
      for (let j = 0; j <= rows; j++) {
        const v = j / rows;
        for (let i = 0; i <= cols; i++) {
          const u = i / cols, across = 2 * u - 1;
          const tear = 0.039 * (i % 2 ? 1 : -1) + (i === cols - 1 && !front ? 0.146 : 0.018 * sin(i + side));
          const tail = length - (abs(across) * 0.122 + tear) * v ** 5;
          const p = { front, u, side, v, across, tail, width, pos: V(), last: V(), anchor: V(), weight: min(1, v * 5.46) };
          const a = grid.length;
          pts.push(p);
          grid.push(p);
          uv.push(u, 1 - v);
          const value = (j === 0 ? 0.37 : 0.87) + 0.068 * cos(17.81 * u) - v ** 5 * 0.265;
          colors.push(value, value, value);
          if (i) attach(p, grid[a - 1], 0.618);
          if (j) attach(p, grid[a - cols - 1], 0.802);
          if (i && j) {
            attach(p, grid[a - cols - 2], 0.312);
            attach(grid[a - 1], grid[a - cols - 1], 0.312);
            const n = base + a;
            ids.push(n - 1, n, n - cols - 1, n - 1, n - cols - 1, n - cols - 2);
          }
        }
      }
    }
    panel(0, 1.108, 0.212, 8, true);
    panel(-1, 1.969, 0.219, 8);
    panel(1, 1.768, 0.209, 8);
    panel(2, 1.305, 0.062, 4);
    const geo = new T.BufferGeometry();
    const pos = new T.Float32BufferAttribute(pts.length * 3, 3).setUsage(T.DynamicDrawUsage);
    geo.setAttribute("position", pos);
    geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
    geo.setIndex(ids);
    geo.boundingSphere = new T.Sphere(V(0, 1.351, -0.179), 2.396);
    const mat = new T.MeshStandardMaterial({
      map: damask(kit.q), vertexColors: true, roughness: 0.868, side: T.DoubleSide,
    });
    const hem = new T.Mesh(geo, mat);
    hem.name = "暗绯引潮袍";
    hem.userData.fly = true;
    hem.castShadow = hem.receiveShadow = true;
    root.add(hem);
    const v = V(), delta = V(), tmp = V();
    function pin(p, q) {
      const { front, across: x, v: y, tail, side: d, width } = p;
      const wave = sin(x * 6.44 + 0.63 * y) * (0.009 + 0.023 * y);
      const a = p.anchor;
      if (front) {
        a.set(x * width * (0.746 + 0.278 * y), 0.034, 0.213 - 0.044 * x * x);
        a.applyQuaternion(hip.quaternion).add(hip.position);
        a.y -= y * tail;
        a.z += y * (0.119 + 0.103 * q.run) + wave;
        a.x += y * y * (0.055 * sin(3.62 * q.t) - q.twist * 0.141);
      } else {
        a.set((d === 2 ? 0.341 : d * 0.151) + x * width * 0.802, 0.804, -0.225 + 0.039 * x * x);
        a.applyQuaternion(body.quaternion).add(body.position);
        a.x += y * (0.146 * d + x * width * 0.415 - 0.267 * q.twist);
        a.y -= y * tail;
        a.z += wave - y * (0.245 + 0.244 * q.run + 0.287 * q.rush);
      }
      a.y = max(0.105, a.y + 0.364 * q.down * y);
    }
    function repel(p) {
      const u = p.pos;
      u.y = max(0.048, u.y);
      if (!p.weight) return;
      // A breastplate can move behind the hips in a recoil and the
      // planted knee can emerge in front. Keep folds outside both.
      const z = p.front ? 1 : -1;
      if (!p.front && u.y > hip.position.y - 0.09) {
        const t = clamp((u.y - hip.position.y) / 0.794);
        v.set(0, 0.794, 0).applyQuaternion(body.quaternion).multiplyScalar(t).add(body.position);
        if (abs(u.x - v.x) < 0.389) u.z = min(u.z, v.z - 0.258 - 0.063 * t);
      }
      for (const { upper, lower, foot } of legs) {
        const s = u.y >= lower.position.y ? upper.position : lower.position;
        const b = u.y >= lower.position.y ? lower.position : foot.position;
        const t = clamp((u.y - s.y) / (b.y - s.y || 1));
        const x = s.x + (b.x - s.x) * t;
        const w = u.x - x;
        if (abs(w) < 0.209) {
          const gap = Math.sqrt(max(0, 0.21 ** 2 - w * w));
          const bound = (s.z + (b.z - s.z) * t) * z + gap + 0.029;
          u.z = z * max(bound, z * u.z);
        }
      }
    }
    function tick(t, q) {
      for (const p of pts) {
        const { pos: u, weight, last, anchor, v: y, across, side } = p;
        if (!weight) continue;
        delta.subVectors(u, last).multiplyScalar(0.918);
        last.copy(u);
        const force = 0.084 - y * 0.067;
        u.add(delta).addScaledVector(tmp.subVectors(anchor, u), force);
        u.y -= 0.00213 * weight;
        u.x += (0.00162 + sin(t * 3.69 - y * 5 - side + across * 0.715) * 0.00241) * weight;
        u.z += sin(t * 6.327 - 9 * y + across * 0.47) * 0.00201 * weight;
      }
      for (let iter = 0; iter < 3; iter++) {
        for (const { a, b, rest, k } of edges) {
          const w = a.weight + b.weight;
          if (!w) continue;
          delta.subVectors(a.pos, b.pos);
          const length = delta.length();
          const ratio = k * (1 - rest / (length || 1)) / w;
          a.pos.addScaledVector(delta, -ratio * a.weight);
          b.pos.addScaledVector(delta, ratio * b.weight);
        }
        for (const p of pts) repel(p);
      }
    }
    let before, carry = 0;
    return (q) => {
      const dt = before ? q.t - before.t : 0;
      const reset = !before || dt < 0 || dt > 0.29;
      const angle = before ? clamp(before.angle - q.e.angle, -0.361, 0.361) : 0;
      const c = cos(angle), s = sin(angle);
      const dx = before ? before.x - q.e.x : 0, dz = before ? before.z - q.e.z : 0;
      const x = clamp(dx * cos(q.e.angle) - dz * sin(q.e.angle), -0.16, 0.16);
      const z = clamp(dz * cos(q.e.angle) + dx * sin(q.e.angle), -0.22, 0.22);
      for (const p of pts) {
        pin(p, q);
        if (reset || !p.weight) {
          p.pos.copy(p.anchor);
          repel(p);
          p.last.copy(p.pos);
        } else if (dt > 0) {
          for (const u of [p.pos, p.last]) {
            const m = 0.446 * p.v;
            const nx = c * u.x + s * u.z + x, nz = c * u.z - s * u.x + z;
            u.x += m * (nx - u.x);
            u.z += m * (nz - u.z);
          }
        }
      }
      if (!before) for (const e of edges) e.rest = e.a.anchor.distanceTo(e.b.anchor);
      if (reset) carry = 0;
      else {
        carry += dt;
        for (; carry + 1e-8 >= 1 / 72; carry -= 1 / 72) tick(q.t - carry, q);
      }
      before = { t: q.t, angle: q.e.angle, x: q.e.x, z: q.e.z };
      for (let i = 0; i < pts.length; i++) {
        const p = pts[i].pos;
        pos.setXYZ(i, p.x, p.y, p.z);
      }
      pos.needsUpdate = true;
      geo.computeVertexNormals();
    };
  }
  return sew;
})();
