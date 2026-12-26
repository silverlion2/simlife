"use strict";
// Ship's iron. The damaging point follows the same swept segment that
// the parry solver tests. The recoveries between those paths are visual.
// Detached gear lives in a separate skin so clicking under an outgoing
// hook walks under it rather than selecting its owner across the deck.
(() => {
  const B = Art.boarding,
    S = FrostBoardSteel,
    { T, Form, chased } = Art;
  const { joint, pin, V, ease, sides } = B;
  const { lead, ink, band, frost, steel, pearl, brass, gold, leaf, teal, seal, welt, palm, pitch, oak } =
    B.val;
  const { cos, sin, atan2, abs, max, min, sqrt, hypot, PI } = Math,
    tau = PI * 2;
  const { clamp, mix } = S;
  const orient = (yaw, tilt = 0, roll = 0) =>
    new T.Quaternion().setFromEuler(new T.Euler(tilt, yaw, roll, "YXZ"));
  const aim = (v, roll = 0) => orient(atan2(v.x, v.z), -atan2(v.y, hypot(v.x, v.z)), roll);
  const shaft = (q, d) => V(0, 0, d).applyQuaternion(q);
  const combined = (a, b, k) => a.clone().lerp(b, k);
  function ferrule(f, c, z, r, w, y = 0, x = 0) {
    const h = w * 0.5;
    f.turn(
      c,
      x,
      y,
      z,
      [
        [-h, r * 0.91],
        [-h * 0.59, r],
        [h * 0.62, r],
        [h, r * 0.89],
      ],
      1,
      14,
      PI / 2,
    );
  }
  function punch(f, steel, face, d, x, z, w, h) {
    // Raised bevel on both sides of the fluke, with a darker back.
    const outline = [
      [-0.4, 0.35],
      [-0.21, -0.083],
      [0.116, -0.417],
      [0.486, -0.69],
      [0.378, -0.115],
      [0.422, 0.23],
      [-0.092, 0.428],
    ];
    const edge = outline.map(([u, v]) => [x + d * w * u, 0, z + h * v]);
    for (const y of sides) {
      const bevel = edge.map(([u, , v]) => [x + (u - x) * 0.764, 0.034 * y, z + (v - z) * 0.798]);
      const spine = [x, 0.071 * y, z];
      for (let i = 0; i < edge.length; i++) {
        const j = (i + 1) % edge.length;
        f.face(i === 5 ? brass : steel, [edge[i], edge[j], bevel[j], bevel[i]]);
        f.face(face, [bevel[i], bevel[j], spine]);
      }
      f.sweep(
        gold,
        [
          [x + d * w * 0.28, 0.047 * y, z - h * 0.353, 0.005],
          [x, 0.074 * y, z, 0.008],
          [x - d * w * 0.11, 0.052 * y, z + h * 0.241, 0.011],
        ],
        5,
      );
    }
  }
  function wing(parent, d) {
    const f = new Form();
    // A fork with a tooth ground sharp on the inside. Its pin lets it
    // fold behind the shoe for a narrow direct cast.
    const path = [
      [0.017, 0.009, 0.082],
      [0.146, 0.012, 0.081],
      [0.283, -0.038, 0.068],
      [0.392, -0.165, 0.057],
      [0.434, -0.277, 0.042],
    ];
    f.sweep(
      lead,
      path.map(([x, z, r]) => [x * d, 0, z, r]),
      9,
    );
    for (const y of sides) {
      f.sweep(
        band,
        path.map(([x, z, r]) => [d * x, 0.56 * y * r, z + r * 0.719, r * 0.191]),
        6,
      );
      f.sweep(
        brass,
        path.map(([x, z, r]) => [d * x, 0.963 * y * r, z + r * 0.076, r * 0.102]),
        5,
      );
    }
    punch(f, frost, chased(0x385363), d, 0.398 * d, -0.282, 0.319, 0.412);
    f.rod(lead, d * 0.134, 0.006, 0, 0.135, 0.189, 0.135);
    f.rod(brass, d * 0.134, 0.006, 0, 0.094, 0.199, 0.094);
    f.rod(seal, d * 0.134, 0.006, 0, 0.061, 0.209, 0.061);
    for (const y of sides) f.box(gold, d * 0.134, 0.113 * y, 0, 0.046, 0.014, 0.012, 0, 0.76);
    return joint(parent, "钩翼", 0, 0, -0.092, f);
  }
  function rootIron(parent) {
    const f = new Form();
    f.turn(
      lead,
      0,
      0,
      0,
      [
        [-0.501, 0.092],
        [-0.435, 0.091],
        [-0.311, 0.096],
        [-0.188, 0.126],
        [-0.131, 0.132],
        [-0.069, 0.15],
        [-0.015, 0.111],
        [0.041, 0.046],
        [0.055, 0],
      ],
      1,
      14,
      PI / 2,
    );
    ferrule(f, leaf, -0.472, 0.107, 0.066);
    ferrule(f, brass, -0.361, 0.107, 0.025);
    ferrule(f, band, -0.194, 0.137, 0.053);
    ferrule(f, brass, -0.017, 0.123, 0.036);
    for (const d of sides) {
      f.sweep(
        frost,
        [
          [0, 0.094 * d, -0.415, 0.015],
          [0, 0.104 * d, -0.26, 0.021],
          [0, 0.144 * d, -0.143, 0.023],
          [0, 0.09 * d, 0.016, 0.012],
        ],
        5,
      );
      f.rod(ink, 0, d * 0.107, -0.093, 0.192, 0.124, 0.192);
      f.rod(leaf, 0, d * 0.175, -0.093, 0.151, 0.029, 0.157);
      f.rod(brass, 0, d * 0.191, -0.093, 0.111, 0.019, 0.117);
      f.rock(seal, 0, d * 0.196, -0.093, 0.091, 0.049, 0.092);
    }
    const tool = joint(parent, "折锚", 0, 0, 0, f);
    const wings = sides.map((d) => wing(tool, d));
    const core = new Form();
    core.turn(
      band,
      0,
      0,
      0,
      [
        [-0.342, 0.057],
        [-0.304, 0.063],
        [0.163, 0.063],
        [0.198, 0.053],
      ],
      1,
      14,
      PI / 2,
    );
    for (const d of sides) {
      core.box(ink, d * 0.059, 0, -0.096, 0.014, 0.041, 0.36);
      core.box(brass, d * 0.065, 0, -0.081, 0.016, 0.018, 0.245);
      core.box(d === 1 ? brass : teal, 0, d * 0.059, -0.076, 0.041, 0.014, 0.378);
    }
    ferrule(core, lead, -0.29, 0.089, 0.062);
    ferrule(core, gold, -0.293, 0.092, 0.014);
    ferrule(core, leaf, -0.258, 0.066, 0.018);
    const sleeve = joint(tool, "活节", 0, 0, -0.618, core);
    const stock = new Form();
    stock.rod(palm, 0, 0, -0.002, 0.091, 0.517, 0.091, PI / 2);
    for (let i = 0; i < 8; i++) ferrule(stock, i % 2 ? pitch : welt, -0.147 + i * 0.03, 0.049, 0.021);
    for (const d of sides) {
      stock.hoop(brass, d * 0.151, 0, 0.094, 0.045, 0.01, 0, 0, 0, 12);
      stock.beam(lead, [d * 0.018, 0, 0.095], [d * 0.178, 0, 0.095], 0.041, 0.062);
      stock.rod(brass, d * 0.137, 0, 0.093, 0.043, 0.074, 0.041);
    }
    ferrule(stock, leaf, -0.194, 0.062, 0.066);
    ferrule(stock, brass, 0.088, 0.067, 0.048);
    stock.hoop(lead, 0, 0, -0.254, 0.081, 0.018, 0, PI / 2, 0, 16);
    stock.hoop(brass, 0, 0, -0.341, 0.042, 0.013, PI / 2, 0, 0, 12);
    const grip = joint(tool, "锚柄", 0, 0, -0.849, stock);
    return { tool, wings, sleeve, grip };
  }
  function rammer(parent) {
    const f = new Form();
    f.turn(
      oak,
      0,
      0,
      0,
      [
        [-1.33, 0.025],
        [-1.22, 0.035],
        [-0.34, 0.039],
        [-0.19, 0.047],
      ],
      1,
      12,
      PI / 2,
    );
    for (const z of [-1.25, -1.023, -0.569, -0.28, -0.214]) ferrule(f, brass, z, 0.049, 0.038);
    for (let i = 0; i < 7; i++) ferrule(f, i % 2 ? pitch : welt, -0.97 + i * 0.034, 0.044, 0.028);
    f.rod(lead, 0, 0, -1.294, 0.113, 0.106, 0.113, PI / 2);
    f.rod(0xd6b692, 0, 0, -1.346, 0.099, 0.06, 0.102, PI / 2);
    f.turn(
      brass,
      0,
      0,
      0,
      [
        [-0.291, 0.039],
        [-0.219, 0.064],
        [-0.189, 0.075],
        [-0.165, 0.061],
        [-0.159, 0.036],
      ],
      1,
      12,
      PI / 2,
    );
    ferrule(f, gold, -0.207, 0.08, 0.021);
    for (const d of sides) {
      const shoulder = [0.095 * d, 0, -0.137],
        heel = [0.036 * d, 0, -0.199],
        side = [0.067 * d, 0, -0.036];
      for (const y of sides) {
        const ridge = [0, 0.04 * y, -0.096],
          tip = [0, 0, 0.061],
          end = [0, 0.028 * y, -0.189];
        f.face(frost, [shoulder, side, tip, ridge]);
        f.face(steel, [heel, shoulder, ridge, end]);
        f.face(band, [end, ridge, tip]);
        f.face(brass, [heel, end, shoulder]);
      }
      f.sweep(
        lead,
        [
          [d * 0.034, 0, -0.284, 0.012],
          [d * 0.067, 0, -0.379, 0.016],
          [d * 0.063, 0, -0.458, 0.008],
        ],
        5,
      );
    }
    return { tool: joint(parent, "通条刺刀", 0, 0, 0, f) };
  }
  function press(parent) {
    // A short brass plunger telescopes out of the capstan shoulder.
    const f = new Form(),
      stem = new Form();
    f.turn(
      lead,
      0,
      0,
      0,
      [
        [-0.327, 0.059],
        [-0.304, 0.119],
        [-0.164, 0.137],
        [-0.127, 0.187],
        [-0.023, 0.184],
        [0.016, 0.152],
        [0.043, 0.076],
        [0.044, 0.001],
      ],
      1,
      17,
      PI / 2,
    );
    ferrule(f, brass, -0.104, 0.19, 0.051);
    ferrule(f, steel, -0.019, 0.188, 0.028);
    f.hoop(gold, 0, 0, 0.03, 0.091, 0.01, 0, 0, 0, 18);
    pin(f, seal, 0, 0, 0.041, 0.073, 0.023);
    for (let j = 0; j < 8; j++) {
      const a = (tau * j) / 8;
      pin(f, j % 2 ? gold : pearl, sin(a) * 0.142, cos(a) * 0.142, 0.023, 0.014, 0.012);
    }
    stem.rod(steel, 0, 0, 0, 0.122, 1, 0.122, PI / 2);
    for (const d of sides) stem.box(brass, d * 0.051, 0, 0, 0.042, 0.029, 0.999);
    return { head: joint(parent, "撞舷槌", 0, 1, 0, f), stem: joint(parent, "推进节", 0, 1, 0, stem) };
  }
  // Links are wound in alternating planes. The spacing follows the
  // deployed chain length, so each extra link feeds in at the glove.
  function cable(parent) {
    const slots = 116,
      N = 10,
      H = 5,
      each = N * H;
    const g = new T.BufferGeometry(),
      indices = [],
      colors = [];
    const position = new T.BufferAttribute(new Float32Array(slots * each * 3), 3).setUsage(
      T.DynamicDrawUsage,
    );
    const normal = new T.BufferAttribute(new Float32Array(slots * each * 3), 3).setUsage(T.DynamicDrawUsage);
    const colorset = [0x556a79, 0x2e3947, 0x8495a0, 0x945723].map((c) => new T.Color(c));
    const mould = [];
    for (let j = 0; j < N; j++) {
      const a = (j * tau) / N;
      for (let i = 0; i < H; i++) {
        const b = (i * tau) / H,
          r = 0.0183;
        mould.push([
          (j < 5 ? 0.046 : -0.046) + sin(a + 0.314) * (0.041 + r * cos(b)),
          cos(a + 0.314) * (0.041 + r * cos(b)),
          r * sin(b),
          sin(a + 0.314) * cos(b),
          cos(a + 0.314) * cos(b),
          sin(b),
        ]);
      }
    }
    for (let l = 0; l < slots; l++) {
      const base = l * each;
      for (let j = 0; j < N; j++)
        for (let i = 0; i < H; i++) {
          const a = base + j * H,
            b = base + ((j + 1) % N) * H,
            k = (i + 1) % H;
          indices.push(a + i, b + i, b + k, a + i, b + k, a + k);
          const c = colorset[l % 9 === 2 ? 3 : j === 3 || j === 8 ? 2 : l % 2];
          colors.push(c.r, c.g, c.b);
        }
    }
    g.setIndex(indices);
    g.setAttribute("position", position);
    g.setAttribute("normal", normal);
    g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
    g.boundingSphere = new T.Sphere(V(0, 1, 0), 21);
    const mesh = new T.Mesh(g, lead.material);
    mesh.raycast = () => {};
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.name = "绞索";
    parent.add(mesh);
    const ahead = V(),
      at = V(),
      along = V(),
      left = V(),
      across = V(),
      up = V(),
      prev = V(),
      center = V();
    return (a, b, time, slack, sever, pinch) => {
      // The moving spool and the iron at the other end can still
      // recoil while a link stays braced against the same post.
      const fore = pinch ? a.distanceTo(pinch.link) : 0;
      const length = pinch ? fore + pinch.link.distanceTo(b) : a.distanceTo(b);
      const split = pinch ? clamp(fore / max(1e-5, length), 0.001, 0.999) : 1;
      const links = min(slots, max(2, Math.ceil(length / 0.148)));
      const unit = min(1.12, length / links / 0.144);
      const sag = min(0.924, length * 0.217 * slack);
      const wobble = 0.019 * slack;
      const point = (out, t) => {
        let u = t,
          span = 1;
        if (pinch) {
          const lead = t <= split;
          span = lead ? split : 1 - split;
          u = (lead ? t : t - split) / span;
          if (lead) out.lerpVectors(a, pinch.link, u);
          else out.lerpVectors(pinch.link, b, u);
          const dx = out.x - pinch.at.x,
            dz = out.z - pinch.at.z;
          const distance = Math.hypot(dx, dz);
          if (distance < pinch.radius && distance > 0.0001) {
            const push = ((pinch.radius - distance) * pinch.weight) / distance;
            out.x += dx * push;
            out.z += dz * push;
          }
        } else out.lerpVectors(a, b, t);
        const bend = u * (1 - u) * 4 * span;
        out.x += sin(time * 5.12 + t * 4) * bend * wobble;
        out.y = max(0.066, out.y - sag * bend);
        if (sever) {
          const tail = 1 - abs(t - 0.61) * 2.4;
          if (tail > 0) out.y = max(0.095, out.y - sever * tail * tail * 1.08);
        }
      };
      ahead.subVectors(b, a).normalize();
      const sky = abs(ahead.y) > 0.831 ? V(0, 0, 1) : V(0, 1, 0);
      up.crossVectors(sky, ahead).normalize();
      const n = normal.array,
        p = position.array;
      let count = 0;
      point(prev, 0);
      for (let i = 0; i < links; i++) {
        point(at, (i + 1) / links);
        if (sever && abs((i + 0.5) / links - 0.61) < 0.117 * sever) {
          prev.copy(at);
          continue;
        }
        center.lerpVectors(prev, at, 0.5);
        along.subVectors(at, prev).normalize();
        prev.copy(at);
        left.copy(up).addScaledVector(along, -up.dot(along)).normalize();
        across.crossVectors(along, left);
        const side = i % 2 ? left : across,
          vertical = i % 2 ? across : left;
        for (const [x, y, z, nx, ny, nz] of mould) {
          const dx = x * unit,
            dy = y,
            dz = i % 2 ? z : -z,
            k = count * 3,
            h = i % 2 ? nz : -nz;
          p[k] = center.x + along.x * dx + side.x * dy + vertical.x * dz;
          p[k + 1] = center.y + along.y * dx + side.y * dy + vertical.y * dz;
          p[k + 2] = center.z + along.z * dx + side.z * dy + vertical.z * dz;
          n[k] = along.x * nx + side.x * ny + vertical.x * h;
          n[k + 1] = along.y * nx + side.y * ny + vertical.y * h;
          n[k + 2] = along.z * nx + side.z * ny + vertical.z * h;
          count++;
        }
      }
      g.setDrawRange(0, count * 6);
      for (const attr of [position, normal]) {
        attr.clearUpdateRanges();
        attr.addUpdateRange(0, count * 3);
        attr.needsUpdate = true;
      }
    };
  }
  function at(q, x, y, z) {
    const d = q.e.angle || 0,
      dx = x - q.e.x,
      dz = z - q.e.z;
    return V(dx * cos(d) - dz * sin(d), y, dx * sin(d) + dz * cos(d));
  }
  const local = (q, p, h) => at(q, p.x, h ?? p.y, p.z);
  // Feed the cable towards the tangency selected by the sweep.
  // Hold the contact in deck space during the stagger. Release it
  // with the same easing that retracts the anchor itself.
  function wrapPost(q, start, end) {
    const a = q.a;
    if (q.id !== "sweep" || !a.stop?.cable || !q.reach || !q.release) return null;
    const weight = q.reach * q.release * ease(1 - (a.until - a.at) / 0.147);
    if (!weight) return null;
    const post = FrostBoardPath.posts[a.stop.id];
    const link = local(q, S.along(a, a.t.angle + a.at * a.t.arc, S.distance(a, a.stop), a.stop.y));
    if (weight < 1) {
      const k = clamp(start.distanceTo(link) / max(0.01, start.distanceTo(end)));
      link.lerp(start.clone().lerp(end, k), 1 - weight);
    }
    return { link, at: local(q, post, a.stop.y), weight, radius: post.r + S.shackle };
  }
  function edge(q) {
    const p = S.piston(q.a, q.a.at);
    const start = local(q, p),
      end = at(q, p.xx, p.y, p.zz);
    return { start, end, axis: end.clone().sub(start).normalize() };
  }
  function ball(q, kit, hands) {
    const { id, rate, ready, reach, release } = q;
    const k = id === "butt" ? ready * release : 0;
    const { head, stem } = kit.press;
    head.scale.setScalar(max(0.0001, k));
    stem.scale.setScalar(0.0001);
    if (k <= 0.001) return;
    const { end, axis } = edge(q),
      rot = aim(axis);
    const position = hands[1].clone().lerp(end, reach);
    head.position.copy(position);
    head.quaternion.copy(rot);
    hands[1].lerp(position.clone().addScaledVector(axis, -0.261 - 0.586 * rate), k);
  }
  function plunger(kit, start) {
    const { head, stem } = kit.press;
    if (head.scale.x < 0.01) return;
    const end = head.position.clone().add(shaft(head.quaternion, -0.249));
    const axis = end.clone().sub(start);
    stem.position.lerpVectors(start, end, 0.5);
    stem.quaternion.copy(aim(axis));
    stem.scale.set(head.scale.x, head.scale.x, max(0.011, axis.length()));
  }
  function layDown(kit, q) {
    const { tool, mate } = kit;
    // Keep the last posed hook position on a lethal frame. Falling
    // steel strikes the boards once, rebounds and lies flat.
    if (!kit.loss) {
      const pos = tool.position.clone(),
        dir = shaft(tool.quaternion, 1);
      const yaw = atan2(dir.x, dir.z);
      kit.loss = { pos, yaw, rotation: tool.quaternion.clone() };
    }
    const { pos, yaw, rotation } = kit.loss;
    const seconds = max(0, (q.down - 0.053) * 1.274),
      floor = mate ? 0.082 : 0.217;
    const T = sqrt(max(0.003, (pos.y - floor) / 4.905));
    const remaining = seconds - T;
    const rebound = clamp(remaining / 0.164);
    const x = clamp(seconds / T),
      skid = ease(seconds / (T + 0.179));
    const pitch = (mate ? -0.105 : 0.042) * sin(PI * rebound);
    const step = mate ? 0.129 : 0.247;
    tool.position.copy(pos).addScaledVector(V(sin(yaw), 0, cos(yaw)), skid * step);
    tool.position.y = max(floor, pos.y - 4.905 * seconds * seconds) + 0.032 * sin(PI * rebound);
    tool.quaternion.copy(rotation).slerp(orient(yaw + 0.194 * skid, pitch, 0), ease(x));
  }
  function hooks(kit, q, hands) {
    const { a, s, rate, prep, reach, ready, release, id, m, run, stride, drop } = q;
    const { tool, wings, grip, sleeve } = kit;
    const slash = id === "sweep",
      rush = id === "winch";
    const active = ["hook", "sweep", "recall", "winch"].includes(id);
    const brace = id === "butt";
    const cast = active ? release : 0,
      sign = a?.side || 1;
    const parked = hands[0].clone();
    let length = 0.784,
      fold = 0.061,
      yaw = -0.581,
      roll = -0.436;
    const resting = orient(yaw, 1.079 - 0.108 * run * stride + 0.098 * m.along, roll + 0.126 * m.side);
    let rot = resting,
      point = parked.clone().add(shaft(resting, length));
    hands[1].lerp(V(0.245, 1.732 - 0.344 * q.open, 0.632), 0.581 * (1 - drop));
    if (phaseUp(q)) {
      // Swing onto the outside hip before raising the weapon. On a
      // cross-deck sweep the cable passes in front of the greatcoat.
      const angle = slash ? -sign * 0.947 : -0.819;
      const v = parked.clone().lerp(V(-0.668, 1.689, 0.377), ease(prep / 0.334) * release);
      const lift = sin(PI * clamp(prep / 0.984));
      const swing = orient(angle, -0.49 + 1.132 * (1 - lift), -0.293 + lift * 0.823);
      rot = resting.clone().slerp(swing, ready * release);
      point = v.add(shaft(rot, length));
    }
    if (brush(q)) {
      const clear = ease((prep - (slash ? 0.378 : 0.499)) / (slash ? 0.51 : 0.501));
      let meet = id === "recall" ? 1 : rush ? ease((prep - 0.19) / 0.28) : clear;
      if (s.phase === "strike" || s.phase === "drag" || a.taut) meet = 1;
      let turn = meet;
      if (s.reason === "sever") meet *= 1 - ease(s.age / 0.392);
      const castAt = meet * cast;
      const swelling = slash ? 0.991 : rush ? 0.692 : 0.742;
      const style = slash ? 1.453 : 0.985;
      const toolEdge = edge(q);
      let { end, axis } = toolEdge;
      if (rush) {
        end = local(q, a.anchor);
        axis = end.clone().sub(hands[1]).normalize();
      } else if (a.caught) {
        const to = local(q, a.end || a.caught, 1.241);
        end = to.addScaledVector(axis, -0.178);
      }
      const heelY = slash ? 0.021 : 0;
      const turnTo = aim(axis, style + 0.118 * sin((rate + 0.487) * PI));
      // Close the folding jaws on a direct throw. The rotating blade
      // presents its narrow side while spanning the whole annular lane.
      point.lerp(end, castAt);
      if (!a.taut && s.phase === "wind") {
        point.y += sin(PI * meet) * (rush ? 0.375 : 0.164) * release;
        point.x += sin(PI * meet) * 0.084 * sign;
      }
      rot = rot.clone().slerp(turnTo, turn * cast);
      const tension = s.phase === "drag" || s.reason === "foul" ? 0.92 : 0;
      fold = mix(fold, slash ? 0.233 : rush ? 0.681 : 0.844, castAt);
      length = mix(length, swelling, castAt);
      const direction = axis.clone();
      const pull = (0.47 + 0.49 * rate) * (slash ? 1 : 0.38);
      const h = V(-0.351, 1.34 + heelY, 0.371);
      if (slash) h.x += sin((rate - 0.5) * sign * 2.66) * 0.277;
      const stock = point.clone().add(shaft(rot, -length));
      hands[0].copy(combined(stock, h, castAt));
      hands[1].lerp(
        V(0.298 * max(0.31, 1 - pull), 1.476 - 0.264 * tension, 0.569 - 0.344 * tension).addScaledVector(
          direction,
          0.257,
        ),
        ready * release,
      );
    }
    if (brace) ball(q, kit, hands);
    else {
      kit.press.head.scale.setScalar(0.0001);
      kit.press.stem.scale.setScalar(0.0001);
    }
    if (drop > 0) layDown(kit, q);
    else {
      kit.loss = null;
      tool.position.copy(point);
      tool.quaternion.copy(rot);
    }
    if (!drop) kit.fold = fold;
    else fold = mix(kit.fold || 0, 0, drop);
    for (let i = 0; i < 2; i++) wings[i].rotation.y = sides[i] * (fold * 0.746);
    grip.position.z = -length;
    sleeve.position.z = -0.424 - (length - 0.712) * 0.527;
    // The catch is free to roll once the shaft has cleared the hand.
    const right = rot.clone().slerp(orient(0.102, 0.638, -0.43), active ? reach * cast : 0);
    const left = orient(-0.418 + cast * 0.349, -0.084 + 0.236 * q.open, -0.496 + 0.517 * cast);
    return [right, left];
  }
  const phaseUp = (q) => ["sweep", "hook", "winch"].includes(q.id);
  const brush = (q) => q.id === "recall" || phaseUp(q);
  function ram(kit, q, hands) {
    const { id, a, prep, release, rate, drop, raise } = q;
    const { tool } = kit;
    const neutral = orient(-0.847, -0.758, -0.259);
    const hold = hands[0].clone();
    let rot = neutral;
    let tip = hold.clone().add(shaft(rot, 0.803));
    let grasp = 0.803;
    const loading = id === "load" ? release : 0;
    if (id === "prick") {
      const { axis, end } = edge(q);
      const k = ease((prep - 0.344) / 0.656) * release;
      rot = neutral.clone().slerp(aim(axis, 0.71 * rate), k);
      tip.lerp(end, k);
      // The grip slides through the rear palm during full extension.
      grasp = mix(grasp, 0.762 + 0.396 * rate, k);
      hands[1].lerp(tip.clone().add(shaft(rot, -grasp + 0.243)), k * 0.71);
    } else if (loading > 0) {
      const station = local(q, a.post, 1.377),
        axis = station.clone();
      axis.y = 0.139;
      const d = axis.length();
      axis.normalize();
      const tap = sin(PI * clamp(prep / 0.367)) ** 2;
      const plunge = loading * ease(prep / 0.273);
      const high = mix(0.461, 0.058, ease(prep / 0.682));
      const vent = station.clone().addScaledVector(axis, -clamp(d - 1.483, 0.174, 0.393));
      vent.y += high;
      vent.y -= tap * 0.292;
      const hand = V(-0.366, 1.204 + 0.255 * high, 0.436);
      const next = aim(vent.clone().sub(hand), 0.28 * prep);
      tip.lerp(vent, plunge);
      rot = neutral.clone().slerp(next, plunge);
      hands[1].lerp(vent.clone().add(shaft(next, -0.462)), plunge);
      grasp = mix(grasp, clamp(vent.distanceTo(hand), 0.684, 1.118), plunge);
    }
    if (raise > 0) {
      const salute = orient(-0.718, -1.457, 0.68);
      const h = V(-0.478, 1.696, 0.414);
      tip.lerp(h.add(shaft(salute, 0.829)), raise);
      rot = rot.clone().slerp(salute, raise);
      grasp = mix(grasp, 0.829, raise);
    }
    if (drop > 0) layDown(kit, q);
    else {
      kit.loss = null;
      tool.position.copy(tip);
      tool.quaternion.copy(rot);
      hands[0].copy(tip).add(shaft(rot, -grasp));
    }
    if (raise > 0) hands[1].lerp(V(0.071, 1.28, 0.367), raise);
    return [rot, orient(-0.419, -0.194, 0.272)];
  }
  function gear(actor, mate, studio) {
    const root = new T.Group();
    root.name = mate ? "炮长通条" : "沉锚";
    root.userData.champion = !mate;
    const kit = { mate, ...(mate ? rammer(root) : rootIron(root)), press: mate ? null : press(root) };
    const bake = Art.articulate(root, studio, {
      local: true,
      bounds: new T.Sphere(V(0, 1.43, 0), mate ? 4.8 : 19.6),
    });
    root.userData.hitSurface.draw.raycast = () => {};
    actor.add(root);
    const links = mate ? null : cable(actor);
    const flag = mate ? B.flag(kit.tool) : null;
    const inverse = new T.Matrix4();
    const localPoint = (node, x, y, z) => V(x, y, z).applyMatrix4(node.matrixWorld).applyMatrix4(inverse);
    return {
      root,
      kit,
      pose(q, hands) {
        return mate ? ram(kit, q, hands) : hooks(kit, q, hands);
      },
      finish(q, arms) {
        if (q.drop) {
          // Account for the barrel of the rammer and the folded jaws as
          // the free weapon rolls on its heel during the first bounce.
          kit.tool.updateWorldMatrix(true, true);
          const h = Art.motion.support(root.userData.hitSurface.parts);
          if (h < 0.006) kit.tool.position.y += 0.006 - h;
        }
        if (mate) flag(q.t, q.raise);
        else {
          const spool = arms[1].spool;
          actor.updateMatrixWorld(true);
          inverse.copy(actor.matrixWorld).invert();
          const start = localPoint(spool.parent, 0.111, -0.334, 0.063);
          const end = localPoint(kit.grip, 0, 0, -0.349);
          const d = start.distanceTo(end);
          spool.rotation.x = -d / 0.093;
          const slack = mix(1.49, 0.13, q.reach * q.release);
          const cut = q.s?.reason === "sever" ? sin(PI * clamp(q.s.age / 0.407)) ** 0.41 : 0;
          links(start, end, q.t, mix(slack, 1.369, ease(q.down / 0.407)), cut, wrapPost(q, start, end));
          if (q.id === "butt") plunger(kit, localPoint(arms[1].grip, 0, 0, 0));
        }
        bake();
      },
      repose: () => root.userData.hitSurface.repose(),
    };
  }
  B.gear = gear;
  B.orient = orient;
})();
