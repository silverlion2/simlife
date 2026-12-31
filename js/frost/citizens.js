"use strict";
// A named neighbor walks the central lanes. Couriers and their loads follow
// the service paths calculated by the city. Walk time stops during dialogue.
Art.residents = (() => {
  const { T, Form, pi } = Art;
  const mount = Art.craft.mount;
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  const locations = [
    [-0.963, 8.14, 0.736],
    [1.12, 4.56, 1.45],
    [-1.047, -5.82, 1.26],
    [1.04, -8.38, 1.47],
    [-1.19, -0.208, 1.73],
    [-0.897, 14.31, 1.84],
  ];
  // The walking camera has its own eye-level ramp. Traffic needs the
  // actual height beneath a boot or a tyre, including the brass kerb.
  // Round over the joints so each individual sett isn't a little step.
  function edge(distance) {
    if (distance < -0.118) return 0;
    if (distance > 0.05) return 1;
    const t = (distance + 0.118) / 0.168;
    return t * t * (3 - 2 * t);
  }
  const compass = (x, z) => 0.013 * edge((3.38 ** 2 - x * x - z * z) / 6.76);
  // The knight's projected ring needs the visible surface, down to the
  // joints between stones. Build a table in world XZ. Never raycast
  // the town or allocate a vector per foot sample.
  const staticStones = new WeakMap();
  const { max, min, floor } = Math;
  function indexStones(cells, root) {
    if (!root) return;
    root.updateWorldMatrix(true, true);
    root.traverse((mesh) => {
      if (!mesh.isMesh || mesh.isInstancedMesh) return;
      const material = mesh.material;
      if (!material?.depthWrite || material.transparent || material.alphaTest) return;
      const data = mesh.geometry,
        p = data.attributes.position.array,
        ids = data.index?.array,
        limit = ids?.length ?? p.length / 3;
      const m = mesh.matrixWorld,
        e = m.elements,
        planar = !e[1] && !e[9] && !e[4] && !e[6],
        areaScale = e[0] * e[10] - e[2] * e[8];
      for (let i = 0; i < limit; i += 3) {
        const j = ids ? ids[i] * 3 : i * 3;
        const y = p[j] * e[1] + p[j + 1] * e[5] + p[j + 2] * e[9] + e[13];
        if (y <= 0 || y > 0.721) continue;
        const k = ids ? ids[i + 1] * 3 : j + 3,
          l = ids ? ids[i + 2] * 3 : j + 6;
        const dx = p[k] - p[j], dz = p[k + 2] - p[j + 2],
          ux = p[l] - p[j], uz = p[l + 2] - p[j + 2];
        if (planar && (dx * uz - dz * ux) * areaScale > -0.0016) continue;
        const dy = p[k + 1] - p[j + 1], uy = p[l + 1] - p[j + 1];
        const by = dx * e[1] + dy * e[5] + dz * e[9],
          cy = ux * e[1] + uy * e[5] + uz * e[9];
        if (y + by <= 0 || y + by > 0.721 || y + cy <= 0 || y + cy > 0.721) continue;
        const bx = dx * e[0] + dy * e[4] + dz * e[8],
          bz = dx * e[2] + dy * e[6] + dz * e[10],
          cx = ux * e[0] + uy * e[4] + uz * e[8],
          cz = ux * e[2] + uy * e[6] + uz * e[10];
        const det = bx * cz - bz * cx;
        // Upward triangles with at least 8 cm² of projected area.
        // Exclude little rivets, decorative grasses and upright faces.
        if (det > -0.0016) continue;
        if ((bz * cy - by * cz) ** 2 + (by * cx - bx * cy) ** 2 > det * det) continue;
        const x = p[j] * e[0] + p[j + 1] * e[4] + p[j + 2] * e[8] + e[12],
          z = p[j] * e[2] + p[j + 1] * e[6] + p[j + 2] * e[10] + e[14];
        const loX = x + min(0, bx, cx), loZ = z + min(0, bz, cz);
        const hiX = x + max(0, bx, cx), hiZ = z + max(0, bz, cz);
        const x0 = max(0, floor(64 + 2 * loX)), z0 = max(0, floor(64 + 2 * loZ));
        const x1 = min(127, floor(64 + 2 * hiX)), z1 = min(127, floor(64 + 2 * hiZ));
        // The edge tolerance in surfaceAt permits a tiny extrapolation
        // on sloping faces. Flat treads give an exact common height.
        const high = y + max(0, by, cy) + (by || cy ? 0.000003 : 0);
        const padX = (hiX - loX) * 0.000003, padZ = (hiZ - loZ) * 0.000003;
        const facet = [x, z, cz / det, -cx / det, -bz / det, bx / det, y, by, cy,
          high, loX - padX, loZ - padZ, hiX + padX, hiZ + padZ];
        for (let row = z0; row <= z1; row++)
          for (let col = x0; col <= x1; col++) {
            const cell = (cells[(row << 7) + col] ??= { high, faces: [] });
            if (cell.high < high) cell.high = high;
            cell.faces.push(facet);
          }
      }
    });
  }
  function surfaceAt(bin, x, z, height) {
    if (!bin || height >= bin.high) return height;
    for (let i = 0; i < bin.faces.length; i++) {
      const p = bin.faces[i],
        dx = x - p[0],
        dz = z - p[1];
      const u = dx * p[2] + dz * p[3];
      if (u < -1e-6 || u > 1.000001) continue;
      const v = dx * p[4] + dz * p[5];
      if (v < -1e-6 || u + v > 1.000001) continue;
      const h = p[6] + u * p[7] + v * p[8];
      if (h >= bin.high) return h;
      if (h > height) height = h;
    }
    return height;
  }
  function peak(bin, x0, z0, x1, z1, y) {
    if (!bin || y >= bin.high) return y;
    // A tall stone may only touch a corner of this half-metre cell.
    // Test its extents before sending every sole to the detailed sampler.
    for (let i = 0; i < bin.faces.length; i++) {
      const p = bin.faces[i];
      if (p[9] <= y || p[10] > x1 || p[11] > z1 || p[12] < x0 || p[13] < z0) continue;
      y = p[9];
      if (y >= bin.high) return y;
    }
    return y;
  }
  // World metres, no extra clearance. Streets and rotated foundations
  // change when building. The static quay belongs to one town scene.
  function paving(terrain, traffic, houses) {
    let town = staticStones.get(terrain);
    if (!town) {
      town = new Array(128 * 128);
      indexStones(town, terrain);
      if (terrain) staticStones.set(terrain, town);
    }
    const built = new Array(128 * 128);
    indexStones(built, traffic);
    indexStones(built, houses);
    function ground(x, z) {
      if (x < -32 || x >= 32 || z < -32 || z >= 32) return 0;
      const cell = ((64 + 2 * z) << 7) + ((64 + 2 * x) | 0);
      return surfaceAt(built[cell], x, z, surfaceAt(town[cell], x, z, 0));
    }
    // Conservative upper bound within [x ± radius, z ± radius]. Allows
    // planted boots and contact shadows to skip per-vertex floor queries.
    ground.high = (x, z, radius = 0) => {
      const x0 = x - radius, z0 = z - radius, x1 = x + radius, z1 = z + radius;
      const left = max(0, floor(64 + 2 * x0)), top = max(0, floor(64 + 2 * z0));
      const right = min(127, floor(64 + 2 * x1)), bottom = min(127, floor(64 + 2 * z1));
      let y = 0;
      for (let row = top; row <= bottom; row++)
        for (let col = left; col <= right; col++) {
          const cell = (row << 7) + col;
          y = peak(town[cell], x0, z0, x1, z1, y);
          y = peak(built[cell], x0, z0, x1, z1, y);
        }
      return y;
    };
    return ground;
  }
  function contact(distance) {
    if (distance < -0.058) return 0;
    if (distance > 0.008) return 1;
    const t = (distance + 0.058) / 0.066;
    return t * t * (3 - 2 * t);
  }
  // Six rows of quoins in land.js. Feet need individual treads. The
  // first-person lens follows their centres as a continuous incline.
  const stair = { front: 7.874, half: 2.908, tread: 0.39, depth: 0.452, first: 0.088, rise: 0.064, last: 5 };
  const rear = stair.front + stair.tread * stair.last + stair.depth;
  const crown = stair.first + stair.rise * stair.last;
  function ease(q) {
    return q <= 0 ? 0 : q >= 1 ? 1 : q * q * (3 - 2 * q);
  }
  function northEye(x, z) {
    const d = -z - stair.front - stair.depth / 2;
    const centre = Math.max(0, Math.min(crown, stair.first + d * stair.rise / stair.tread));
    return centre * ease((z + rear + 1.39) / 1.39) * ease((stair.half + 0.363 - Math.abs(x)) / 0.902);
  }
  function cobbles(game) {
    const c = game.s.civic,
      C = FrostCivic;
    const { abs } = Math;
    const sides = [[], []];
    const quay = c.open && game.hall >= 4;
    // Same cuts and eligibility as Art.traffic.streets. Store one row
    // per street, not a collision mesh per pedestrian or per camera.
    if (c.open) {
      for (let i = 0; i < C.plots.length; i++) {
        if (C.plots[i].need > game.hall) continue;
        const { x, z } = C.curb(i);
        const outer = Math.abs(x) > 5;
        if (!outer && !c.paving[i]) continue;
        const cross = outer && z < 15 ? C.crossing(z) : null;
        const row = { x, z, improved: c.paving[i], cross };
        const slots = sides[Number(x > 0)];
        const first = floor(min(z - 3.8, (cross ?? z) - 0.5));
        const last = floor(max(z + 3.8, (cross ?? z) + 0.5));
        // A tyre can query dozens of points on the same tread. Keep the
        // adjacent row at joins, but do not test every road at each point.
        for (let k = first; k <= last; k++) (slots[k + 24] ??= []).push(row);
      }
    }
    return (x, z, hard = false) => {
      const ramp = hard ? contact : edge;
      const u = abs(x), v = abs(z);
      let y = compass(x, z);
      if (quay && z > 17.55) y = Math.max(y, Art.traffic.slipway(x, z, hard ? 0 : 0.143));
      // The original gate's stairs and both stone kerbs are permanent.
      // Residents use them before there is even a market charter.
      if (u > 2.311 && u < 3.052 && v > 4.316 && v < 16.818) {
        const margin = Math.min(u - 2.43, 2.934 - u, v - 4.435, 16.7 - v);
        y = Math.max(y, (0.0815 + 0.021 * ramp(u - 2.719)) * ramp(margin));
      }
      if (u < stair.half + 0.119 && z < -stair.front + 0.119 && z > -rear - 0.119) {
        const d = -z - stair.front;
        const k = Math.min(stair.last, Math.floor((d + 0.119) / stair.tread));
        const lip = ramp(d - stair.tread * k);
        const top = k ? stair.first + stair.rise * (k + lip - 1) : stair.first * lip;
        y = Math.max(y, top * ramp(Math.min(stair.half - u, rear + z)));
      }
      if (u < 1.27 || u > 12.07) return y;
      const rows = sides[Number(x > 0)][floor(z) + 24];
      if (!rows) return y;
      for (let i = 0; i < rows.length; i++) {
        const row = rows[i];
        if (row.cross !== null) {
          const gap = abs(z - row.cross);
          if (gap < 0.5)
            y = Math.max(y, 0.089 * ramp(Math.min(u - 2.2965, 11.0615 - u, 0.378 - gap)));
        }
        const dx = abs(row.x - x);
        if (dx > 0.669) continue;
        const dz = abs(row.z - z);
        if (dz > 3.8) continue;
        const slab = ramp(Math.min(0.5485 - dx, 3.6745 - dz));
        const rim = row.improved ? 0.011 * ramp(0.019 - abs(dx - 0.481)) : 0;
        y = Math.max(y, (0.068 + rim) * slab);
        if (row.improved && dx + dz < 0.5) {
          const boss = 0.044 * ramp(0.356 - dx - dz) + 0.02 * ramp(0.24 - dx - dz);
          y = Math.max(y, 0.068 + boss + 0.033 * ramp(0.096 - Math.sqrt(dx * dx + dz * dz)));
        }
      }
      return y;
    };
  }
  // Offsets from the southern procession root (12 mm above the blocks).
  // At the gate the planks give way to a single 61 mm stone riser.
  const quay = (x, z) => -0.043 + 0.061 * edge(z - FrostBorough.shore);
  // The wheel is larger than an individual tile. Ease onto the top
  // course without tipping the cart into every grout line.
  function tread(d) {
    if (d <= -0.17) return 0;
    if (d >= 0.045) return 1;
    const t = (d + 0.17) / 0.215;
    return t * t * (3 - 2 * t);
  }
  function inlay(style, dx, dz, h) {
    // Local metres above the plain street. Round the corners over
    // 7 cm of tread. The paired diamonds alone depend on orientation.
    if (max(dx, dz) > 1.31) return h;
    if (style === 2) {
      const q = Math.sqrt((dx - 0.489) ** 2 + 0.0016) + 0.709 * dz - 0.017;
      return h + (0.031 - h) * tread(0.473 - q) + 0.007 * tread(0.386 - q) + 0.007 * tread(0.162 - q);
    }
    const span = Math.sqrt((dx - dz) ** 2 + 0.0049) - 0.07;
    const u = (dx + dz + span) * 0.5, v = u - span;
    // The fired picture has a square brass frame. The brick field
    // omits the corner tiles in the outermost row.
    if (style === 5)
      return h + (0.021 - h) * tread(0.947 - u) + 0.019 * tread(0.827 - u) + 0.003 * tread(0.714 - u);
    if (style === 4) {
      const a = 0.779 - u, b = 0.503 - v;
      return h + (0.031 - h) * tread((a + b - Math.sqrt((a - b) ** 2 + 0.0016)) * 0.5);
    }
    // The compass and the ring share an outer band. Support both the
    // long cardinal points and the shorter diagonal rays of the star.
    const r = Math.sqrt(dx * dx + dz * dz);
    const ring = h + (0.031 - h) * tread(1 - r) * tread(r - (style === 3 ? 0.51 : 0.776));
    if (style === 3) return ring;
    const ray = min(1.051 - u, 0.161 - 0.123 * u - v);
    const spoke = (0.627 - 0.707 * (u + v) - 2.681 * (u - v)) * 0.256;
    return ring + (0.039 - ring) * tread((ray + spoke + Math.sqrt((ray - spoke) ** 2 + 0.0049)) * 0.5);
  }
  function quayStones(net) {
    const B = FrostBorough;
    let details = null;
    for (const t of net.cells) {
      if (!t?.craft || !B.curtain.road(t)) continue;
      const style = t.craft.length > 9 ? 5 : +t.craft[3], paved = t.craft[0] !== "0";
      if (!style && !paved) continue;
      (details ??= [])[t.at] = { style, paved, swap: t.r % 2 };
    }
    if (!details) return null;
    return (x, z) => {
      const base = quay(x, z), i = B.coordinate(x, z);
      if (i < 0) return z < B.shore && details[B.gate]?.paved ? base + 0.011 * edge(z - B.shore - 0.034) : base;
      const block = details[i], paved = !!block?.paved;
      const a = x - (i % B.width - B.gate) * B.cell;
      const b = z - B.shore - (floor(i / B.width) + 0.5) * B.cell;
      const dx = Math.abs(a), dz = Math.abs(b);
      let rise = paved ? 0.011 : 0;
      // The same easing on either side of a join, including the pier.
      const gap = B.cell * 0.5 - max(dx, dz);
      if (gap < 0.084) {
        const next = dx > dz ? (a > 0 ? 1 : -1) : (b > 0 ? B.width : -B.width);
        if (!!details[i + next]?.paved !== paved) rise = 0.011 * edge((paved ? gap : -gap) - 0.034);
      } else if (block?.style) {
        rise = block.swap ? inlay(block.style, dz, dx, rise) : inlay(block.style, dx, dz, rise);
      }
      return base + rise;
    };
  }
  // Tangent samples from both sides of a 338 mm wheel. Flat travel
  // uses the centre and shoulders. Only the gate needs the whole arc.
  const rim = Array.from({ length: 19 }, (_, i) => {
    const theta = (i - 9) * 0.16;
    return { y: 0.339 - 0.338 * Math.cos(theta), z: 1.255 + 0.338 * Math.sin(theta) };
  });
  function footing(person, cart) {
    const p = person.position,
      scale = person.scale;
    let surface,
      c = 1,
      s = 0,
      grade = 0,
      cross = 0,
      vertical = 1,
      forward = 1;
    const pad = { pitch: 0, roll: 0, place, land };
    function wheel(x, z) {
      // The iron circle meets the corner of the next slab before its
      // centre passes over it. Check both shoulders while backing too.
      const a = 0.126 * scale.z;
      return Math.max(
        surface(x, z),
        surface(x + s * a, z + c * a) - 0.0244 * scale.y,
        surface(x - s * a, z - c * a) - 0.0244 * scale.y,
      );
    }
    function gap(d, first = 0) {
      let lift = -1;
      for (let i = first; i < rim.length - first; i++) {
        const { y, z } = rim[i];
        const a = (d * vertical - y * cross) / forward,
          b = z * forward - grade * (d * cross + y * vertical) / forward;
        const floor = surface(p.x + c * a + s * b, p.z - s * a + c * b, true);
        lift = Math.max(lift, floor - (p.y + d * cross + y * vertical + z * grade));
      }
      return lift;
    }
    function place() {
      const u = person.userData;
      surface = u.transit && u.line ? person.parent?.userData.quayStones || quay : person.parent?.userData.cobbles;
      const h = (surface || compass)(p.x, p.z);
      p.y = h + 0.0015;
      if (!surface) return;
      const yaw = person.rotation.y;
      c = Math.cos(yaw);
      s = Math.sin(yaw);
      if (!cart) return;
      // Tilt the shafts, hand targets and bed as a single frame. Preserve
      // the exact XZ route, heading, distances and independently rolled tyres.
      const length = 1.255 * scale.z,
        half = 0.426 * scale.x;
      const x = p.x + s * length,
        z = p.z + c * length;
      const left = wheel(x - c * half, z + s * half),
        right = wheel(x + c * half, z - s * half);
      grade = ((left + right) * 0.5 - h) / length;
      cross = (right - left) / (2 * half);
      forward = Math.sqrt(1 - grade * grade);
      vertical = Math.sqrt(1 - grade * grade - cross * cross);
      // Changing the tilt of the cart also shifts each axle in XZ.
      // Fit the shafts to the curved tyres before planting the boots.
      const gate = z < -stair.front + 0.414 && z > -rear - 0.496 && Math.abs(x) < stair.half + 0.955;
      const pier = z > 17.42 && z < 21.467 && u.haul?.waterfront;
      if ((gate || pier) && scale.z === 1) {
        const skip = gate ? 0 : 5;
        for (let i = 0; i < (gate ? 5 : 3); i++) {
          const a = gap(-half, skip), b = gap(half, skip);
          if (Math.max(Math.abs(a), Math.abs(b)) < 0.004) break;
          grade += 0.51 * (a + b) / (2 * length);
          cross += 0.51 * (b - a) / (2 * half);
          forward = Math.sqrt(1 - grade * grade);
          vertical = Math.sqrt(1 - grade * grade - cross * cross);
        }
      }
      pad.pitch = -Math.asin(grade);
      pad.roll = Math.atan2(cross, vertical);
      person.rotation.set(pad.pitch, yaw, pad.roll, "YXZ");
    }
    function land(shoe, roll, side, rows) {
      if (!surface) return;
      const foot = shoe.position,
        x = foot.x * scale.x,
        z = foot.z * scale.z;
      const yaw = person.rotation.y + shoe.rotation.y;
      const dx = Math.sin(yaw) * scale.z,
        dz = Math.cos(yaw) * scale.z;
      const angle = Math.sin(roll);
      const a = p.x + c * x + s * z - 0.098 * dx * angle,
        b = p.z - s * x + c * z - 0.098 * dz * angle;
      // A boot can straddle a kerb even with its centre over the
      // lower lane. Heel and forefoot have different contact widths.
      const toe = Math.max(
        surface(a + 0.148 * dx + 0.054 * dz, b + 0.148 * dz - 0.054 * dx, true),
        surface(a + 0.148 * dx - 0.054 * dz, b + 0.148 * dz + 0.054 * dx, true),
        surface(a + 0.187 * dx, b + 0.187 * dz, true),
      );
      const heel = Math.max(
        surface(a - 0.063 * dx + 0.040 * dz, b - 0.063 * dz - 0.040 * dx, true),
        surface(a - 0.063 * dx - 0.040 * dz, b - 0.063 * dz + 0.040 * dx, true),
      );
      const rise = 0.257 * angle * scale.y;
      let floor = Math.max(heel - Math.max(0, rise), toe + Math.min(0, rise), surface(a, b, true) - Math.abs(0.41 * rise));
      // A loose stone can land under the lip of a boot. Test the real
      // welt from streetcraft.js only when a taller surface lies nearby.
      const ground = (!cart || person.userData.study) && person.parent?.userData.paving;
      if (ground?.high && rows && p.z < 17.43) {
        const high = ground.high(a + dx * 0.06, b + dz * 0.06, 0.17);
        if (high > 0.001 || floor > 0.001) {
          let raised = -Infinity, rest = Infinity;
          shoe.updateMatrix();
          const m = shoe.matrix.elements;
          for (let i = 0; i < rows.length; i++) {
            const row = rows[i], l = row[0], w = row[1] + 0.003;
            for (let j = -1; j <= 1; j += 2) {
              const u = j * w + side * row[3];
              const y1 = (m[1] * u - m[5] * 0.098 + m[9] * l + m[13]) * scale.y;
              rest = Math.min(rest, y1);
              if (y1 + raised >= high) continue;
              const x1 = (m[0] * u - m[4] * 0.098 + m[8] * l + m[12]) * scale.x;
              const z1 = (m[2] * u - m[6] * 0.098 + m[10] * l + m[14]) * scale.z;
              const contact = ground(p.x + c * x1 + s * z1, p.z - s * x1 + c * z1) - y1;
              if (contact > raised) raised = contact;
            }
          }
          const measured = raised + rest;
          if (measured < floor + 0.102) floor = Math.max(floor - 0.057, measured);
        }
      }
      const y = foot.y * scale.y + floor + 0.0015 - p.y;
      // Work back from a planted boot in the horizontal street frame.
      // Inverting the two axle slopes preserves its XZ position as well.
      if (cart) {
        const side = (x * vertical - z * grade * cross) / forward;
        foot.x = (side + y * cross) / scale.x;
        foot.z = (z * forward + y * grade) / scale.z;
        shoe.rotation.set(roll - pad.pitch, shoe.rotation.y, shoe.rotation.z - pad.roll, "ZXY");
      }
      foot.y = (y * vertical - (x * cross + z * grade * vertical) / forward) / scale.y;
    }
    return pad;
  }
  // Only G and J give the subject right of way. A passer-by already
  // crossing the shot keeps moving until clear. Approaching carts and
  // pedestrians can instead see the obstruction before reaching it.
  function footprint(person) {
    const { x, z } = person.position;
    const span = person.userData.delivery ? 1.177 : 0;
    const yaw = person.rotation.y;
    return { x, z, x1: x + span * Math.sin(yaw), z1: z + span * Math.cos(yaw), span };
  }
  function overlap(a, b) {
    // Sample the shafts as well as the two ends. This also catches a
    // right-angle crossing with the driver's body clear of both axles.
    const clearance = a.span && b.span ? 1.175 : a.span || b.span ? 1.015 : 0.798;
    for (let i = 0; i <= (a.span ? 2 : 0); i++) {
      const x = a.x + (a.x1 - a.x) * i * 0.5;
      const z = a.z + (a.z1 - a.z) * i * 0.5;
      for (let j = 0; j <= (b.span ? 2 : 0); j++) {
        const dx = b.x + (b.x1 - b.x) * j * 0.5 - x;
        const dz = b.z + (b.z1 - b.z) * j * 0.5 - z;
        if (dx * dx + dz * dz < clearance * clearance) return true;
      }
    }
    return false;
  }
  function courtesy(person, preview, cart) {
    const probe = { span: cart ? 1.177 : 0 };
    const u = person.userData;
    let pace = 1;
    return (line, stamp, dt) => {
      const subject = line?.subject;
      if (person === subject) {
        u.crossing = u.waiting = false;
        pace = 1;
        return pace;
      }
      if (!line && pace === 1) {
        if (u.crossing) u.crossing = false;
        return pace;
      }
      let desired = 1;
      u.crossing = u.waiting = false;
      if (line) {
        const dx = person.position.x - subject.position.x;
        const dz = person.position.z - subject.position.z;
        if (dx * dx + dz * dz < 7.2 * 7.2) {
          preview(stamp, probe);
          u.crossing = overlap(probe, line.focus) || line.queue.some((other) => overlap(probe, other));
          if (!u.crossing) {
            // The first occupied sample sets a speed ceiling. At the final
            // sample the axle has already stopped, even at a 180 ms frame.
            for (let i = 1; i <= 5; i++) {
              preview(stamp + i * 0.131, probe);
              if (overlap(probe, line.focus) || line.queue.some((other) => overlap(probe, other))) {
                desired = (i - 1) * 0.2;
                break;
              }
            }
          }
        }
      }
      pace = Math.min(desired, pace + 2.86 * dt);
      if (line && desired <= 0.2) {
        u.waiting = true;
        line.queue.push(footprint(person));
      }
      return pace;
    };
  }
  // The two lanes share the warehouse turntable. Give a vehicle
  // leaving it a clear run, then cross on the broad, level stretch.
  // A pause only changes this driver's existing visual walk offset.
  function dockTraffic(person) {
    const sample = {};
    let pace = 1;
    const state = { ready: false, lead: 0, tick };
    function tick(stamp, dt, boats) {
      const first = !state.ready;
      state.ready = true;
      state.lead = 0;
      if (boats.length < 2) return (pace = 1);
      const motion = person.userData.haul;
      let target = 1;
      for (let attempt = 0; attempt < (first ? 83 : 1); attempt++) {
        const t = stamp + (attempt % 73) * motion.cycle / 73;
        motion.probe(t, sample);
        const x = sample.x + 0.5885 * sample.sin, z = sample.z + 0.5885 * sample.cos;
        if (z < 12.7) {
          state.lead = t - stamp;
          return (pace = 1);
        }
        const u = Math.abs(x), out = sample.sin * x > 0;
        // Open on a clear turning bay or on the straight middle part
        // of a passing lane. Leave braking distance on both approaches.
        if (first && attempt < 73 && u > 4.1 && u < 9.96 && (u < 6.71 || u > 7.35)) continue;
        let occupied = false;
        for (const other of boats) {
          if (other === person || !other.userData.berth.ready) continue;
          const a = other.rotation.y;
          const ox = other.position.x + 0.5885 * Math.sin(a), oz = other.position.z + 0.5885 * Math.cos(a);
          const inbound = Math.abs(ox) < 2.81 && Math.abs(oz - 16.7) < 0.95 && Math.sin(a) * x > 0;
          // A turn under the arch reaches the other carriageway.
          // Even opposite banks share that one manoeuvring space.
          const opposite = ox * x < 0 && !inbound;
          if ((opposite && (u > 8.1 || Math.abs(ox) > 5.88)) || oz < 8.26) continue;
          const v = Math.abs(ox);
          if (first) {
            // On the first frame only, choose a clear point on this same
            // trip. Re-entering the view keeps an existing crew's place.
            if ((attempt < 73 && ((u < 5.88 && v < 5.88) || (u > 8.19 && v > 8.19))) ||
              (Math.hypot(u - v, z - oz) < 2.594 && (Math.abs(z - oz) < 1.465 || Math.min(z, oz) < 22.1))) {
              occupied = true;
              break;
            }
          }
          if (z > 21.23 && u > 4.83 && u < 9.9) {
            // Once past the stop line, complete the bend. A new arrival
            // from the north waits by its shop until that bay is clear.
            if (out && u < 8.47 && v > 8.53) target = Math.min(target, (7.929 - u) * 1.63);
            if (!out && v < 5.45 && (!opposite || v < u || (v === u && ox > 0)))
              target = Math.min(target, (u - 6.019) * 1.63);
          }
          if (opposite) {
            if (z < 16.31 && sample.cos > 0.6 && u < 2.11 && v < 2.2 && oz > 16.22)
              target = Math.min(target, (oz - z - 2.39) * 1.48);
            continue;
          }
          if (u > 9.68 && z < 18.31 && sample.cos > 0.39 && v > 8.41 && oz > 18.35)
            target = Math.min(target, (16.79 - z) * 1.48);
          if (z < 20.45 && sample.cos > 0.35 && oz < 21.43 &&
              (u < 6) === (v < 6) && oz > z) {
            target = Math.min(target, (oz - z - 2.39) * 1.48);
          }
          if (z > 17.91 && oz > 17.91 && (Math.sin(a) * ox > 0) === out) {
            // On the flared entry two loaded carts can still be on
            // the same winding lane before either reaches the straight.
            const ahead = (v - u) * (out ? 1 : -1);
            if (ahead > 0) target = Math.min(target, (Math.hypot(ahead, oz - z) - 2.394) * 1.57);
          }
        }
        if (occupied) {
          target = 1;
          continue;
        }
        state.lead = t - stamp;
        if (first) return 1;
        pace = Math.max(0, Math.min(target, pace + 2.86 * dt));
        return pace;
      }
      return 1;
    }
    return state;
  }
  function resident(i) {
    const person = Art.neighbor(i, undefined, false, !!Art.streetcraft),
      u = person.userData;
    const [x, z, span] = locations[i],
      sign = x < 0 ? -1 : 1;
    u.footing = footing(person, false);
    // Both street meshes belong to this walker. A change of lens must
    // not change which foot the resident is standing on.
    const gait = { feet: [{}, {}], active: false, time: -1 };
    let local = 0,
      phase = 0,
      yaw = 0,
      last = -1,
      greet = 0,
      duration = 0,
      stride = 0;
    const rate = 0.636 + i * 0.022,
      phase0 = [0, 2.17, 1.52, 1.417, 0.665, 4.62][i];
    const defer = courtesy(
      person,
      (clock, next) => {
        const angle = clock * rate + phase0;
        next.x1 = next.x = x + 0.321 * sign * Math.cos(angle);
        next.z1 = next.z = z + span * Math.sin(angle);
      },
      false,
    );
    u.walk = (t, visitor, elapsed, line) => {
      const dt = elapsed ?? Math.min(0.17, Math.max(0, t - last));
      const initial = last < 0;
      last = t;
      const distance = visitor
        ? Math.hypot(visitor.x - person.position.x, visitor.z - person.position.z)
        : Infinity;
      // When the lens visits the resident's lamp the two speakers have
      // not walked away. Keep their feet and heading at the exchange.
      const speaking = visitor?.portrait && visitor.actor === person;
      const engage =
        speaking ||
        (visitor &&
          (!line || line.subject === person) &&
          distance < 3.36 &&
          (!visitor.interest || visitor.interest.neighbor === i || distance < 2.42));
      // Take turns cheering at the streamers rather than stopping the
      // whole street at once. The visitor and conversations take priority.
      const beat = (t + i * 4.417) % 15.673;
      const cheer = u.festival && !engage && !u.speak ? Math.max(0, 1 - Math.abs(beat - 1.414) / 1.367) : 0;
      const pause = Math.min(1, cheer * 1.729);
      const wave = cheer * (0.838 + 0.162 * Math.sin(beat * 7.821));
      const proceed = (1 - pause) * defer(line, local, dt);
      if (!engage) local += dt * proceed;
      const angle = rate * local + phase0;
      const u1 = Math.cos(angle),
        u2 = Math.sin(angle);
      if (!speaking) person.position.set(x + 0.321 * sign * u1, person.position.y, z + span * u2);
      const walkYaw = Math.atan2(-sign * u2 * 0.321, span * u1);
      const face = visitor
        ? Math.atan2(visitor.x - person.position.x, visitor.z - person.position.z)
        : walkYaw;
      const desired = speaking
        ? (visitor.heading ?? face)
        : engage
          ? face
          : walkYaw + wrap(-sign * 1.295 - walkYaw) * pause;
      // A visitor can arrive directly behind a walker. Rotate the shoulders
      // over two short steps before raising a hand, even on a slow frame.
      const reach = 5.92 * dt;
      const spin = Math.max(-reach, Math.min(reach, wrap(desired - yaw) * (1 - Math.exp(-8.7 * dt))));
      yaw = initial ? desired : yaw + spin;
      person.rotation.y = yaw;
      if (!speaking) u.footing.place();
      const remaining = wrap(desired - yaw);
      const facing = Math.abs(remaining) < 1.234;
      if (!engage) duration = 0;
      else if (facing) duration += dt;
      const greeting = engage && facing && duration < 1.458 && distance > 0.86;
      greet += (Math.max(Number(!!greeting), wave) - greet) * Math.min(1, dt * 5.78);
      const speed = engage ? 0 : Math.hypot(u1 * span, u2 * 0.321) * rate * proceed;
      u.champion = distance < 5.67;
      const pivot = engage && !visitor.steady && dt > 0 ? Math.min(0.39, (Math.abs(spin) * 0.087) / dt) : 0;
      const swing = speed ? Math.min(1, 0.267 + speed * 0.733) : pivot;
      stride += (swing - stride) * (initial ? 1 : Math.min(1, 9.18 * dt));
      // A turn still costs steps when forward travel is zero. Blend by
      // distance instead of frame count as a walker leaves a conversation
      // looking back over one shoulder. Keep the original route and yaw.
      const travel = speed * dt * 2 * pi / (1.094 * person.scale.y);
      const increment = Math.hypot(
        travel / (Art.neighbor.stepReach[i] * Math.max(0.39, stride)),
        speed || pivot ? spin * 2.78 : 0,
      );
      phase += increment;
      const actor = Art.streetcraft?.resident(person, visitor, u.calendar) || u;
      if (speaking) return; // The close camera already posed the visible body.
      gait.active = !initial && t >= gait.time && t - gait.time <= 0.19 && dt <= 0.19;
      gait.dt = dt;
      gait.time = t;
      gait.speed = speed;
      gait.bearing = walkYaw - yaw;
      gait.spin = increment ? (spin * 2 * pi) / increment : 0;
      gait.turn = dt > 0 && increment ? Math.min(1, Math.abs(spin) / (3.82 * dt)) : 0;
      gait.advance = increment ? travel / increment : 0;
      u.footing.gait = gait;
      actor.stride(t, phase + pi / 2, stride, Math.max(-0.93, Math.min(0.93, remaining)), greet);
      u.footing.gait = null;
    };
    u.walk(0, null, 0);
    return person;
  }
  function driverSleeve(g, body, d, skull, coat, boot, linen, id) {
    const { cut, cuts, shoulder } = Art.neighbor;
    const upper = new Form(),
      forearm = new Form(),
      palm = new Form();
    upper.turn(
      Art.pelt(coat),
      0,
      0,
      0,
      [
        [-0.298, 0.064],
        [-0.182, 0.076],
        [-0.037, 0.091],
        [0.024, 0.089],
        [0.064, 0.068],
        [0.081, 0.035],
        [0.084, 0],
      ],
      1,
      8,
    );
    if (id === 0 || id === 2) {
      upper.turn(
        id === 0 ? Art.lacquer(0x672919) : Art.links(0x547079),
        0,
        0,
        0,
        [
          [-0.042, 0.104],
          [0.014, 0.1],
          [0.069, 0.074],
          [0.086, 0.047],
          [0.094, 0],
        ],
        1.02,
        10,
      );
      upper.turn(
        Art.alloy(0xb79054),
        0,
        0,
        0,
        [
          [-0.052, 0.106],
          [-0.037, 0.109],
        ],
        1.02,
        10,
      );
    }
    upper.turn(
      Art.alloy(0xbc9258),
      0,
      0,
      0,
      [
        [-0.098, 0.094],
        [-0.084, 0.096],
      ],
      1.043,
      8,
    );
    upper.turn(boot, 0, 0, 0, [[-0.255, 0.081], [-0.204, 0.086]], 1, 8);
    upper.turn(Art.alloy(0xb79054), 0, 0, 0, [[-0.218, 0.089], [-0.204, 0.088]], 1, 8);
    forearm.turn(
      Art.pelt(coat),
      0,
      0,
      0,
      [
        [-0.055, 0.068],
        [0.017, 0.066],
        [0.059, 0.036],
        [0.069, 0],
      ],
      1,
      8,
    );
    forearm.turn(
      Art.pelt(id === 2 ? 0xa58062 : id === 0 ? 0xca9d6d : linen),
      0,
      0,
      0,
      [
        [-0.187, 0.051],
        [-0.064, 0.073],
        [-0.044, 0.075],
        [-0.038, 0.056],
      ],
      1,
      8,
    );
    forearm.turn(
      boot,
      0,
      0,
      0,
      [
        [-0.271, 0.048],
        [-0.202, 0.054],
        [-0.124, 0.07],
      ],
      1,
      8,
    );
    palm.rock(boot, 0, 0.027, 0, 0.104, 0.066, 0.13);
    for (let j = 0; j < 4; j++) {
      const z = -0.036 + 0.025 * j;
      palm.beam(boot, [0.027 * d, 0.028, z], [0.042 * d, -0.033, z], 0.024, 0.022, true);
      palm.beam(boot, [0.042 * d, -0.033, z], [0.003 * d, -0.048, z], 0.021, 0.019, true);
    }
    palm.rock(boot, -0.031 * d, 0.015, 0.035, 0.042, 0.042, 0.066);
    const glove = mount(g, palm, d * 0.234, 0.795, 0.251);
    if (Art.streetcraft) return Art.streetcraft.reach(g, d, skull, upper, forearm, glove);
    // Static model previews can omit the walking solver.
    const left = mount(body, cut(upper, 0.78, 1.18), d * cuts[skull][0], shoulder(skull, true), 0);
    const right = mount(left, cut(forearm, 0.805, 1.094), 0, -0.315, 0);
    right.rotation.x = -0.817;
    return null;
  }
  function porter(delivery, index, size = 1) {
    const g = new T.Group(),
      f = new Form(),
      boot = Art.hide(0x473027);
    const id = delivery.ward;
    const coat = delivery.coat ?? Art.patrol.coats[id] ?? [0x532c34, 0x314744, 0x644531, 0x433248][index % 4],
      linen = 0xb5956f;
    const hair = [0x502a1e, 0x261613, 0x1f1618][id] ?? [0x632f1d, 0x231b17, 0xa57b47, 0x663628][index % 4];
    const skin = Art.complexion(
      [0xcd845a, 0xe3a06f, 0x975134][id] ?? [0xcb895e, 0x935739, 0xc98662, 0xa96046][index % 4],
    );
    const shine = [0xae7954, 0x68412b, 0x4d3027][id] ?? 0x996043;
    const skull = [0, 2, 1][id] ?? [1, 5, 4, 5][index % 4];
    const palette = [skin, hair, shine, coat, 0xe4b571, 0xb98246, 0x533422];
    const brass = Art.alloy(0xbf9655),
      rim = Art.hide(0x815037);
    const hem = id === 1 ? 0.527 : id === 2 ? 0.536 : 0.584;
    const fabric = Art.pelt(coat);
    f.turn(
      fabric,
      0,
      0,
      0,
      [
        [hem, 0.247],
        [hem + 0.044, 0.252],
        [0.679, 0.223],
        [0.784, 0.198],
        [0.884, 0.181],
        [0.94, 0.201],
        [1.057, 0.236],
        [1.165, 0.252],
        [1.203, 0.219],
      ],
      0.757,
      12,
    );
    if (id === 2) {
      f.turn(
        rim,
        0,
        0,
        0,
        [
          [hem, 0.252],
          [0.582, 0.254],
          [0.764, 0.228],
          [0.835, 0.191],
        ],
        0.794,
        12,
      );
      f.box(boot, 0.009, 0.698, 0.191, 0.165, 0.132, 0.036);
      for (let j = 0; j < 3; j++)
        f.beam(
          j ? Art.alloy(0x787672) : brass,
          [0.009 + 0.037 * (j - 1), 0.721, 0.212],
          [0.009 + 0.056 * (j - 1), 0.863, 0.188],
          0.02,
        );
      f.box(rim, 0.009, 0.716, 0.216, 0.157, 0.073, 0.02);
    }
    f.turn(
      brass,
      0,
      0,
      0,
      [
        [hem + 0.019, 0.257],
        [hem + 0.034, 0.256],
      ],
      id === 2 ? 0.807 : 0.77,
      12,
    );
    Art.patrol.throat(f, skin, id);
    Art.patrol.tailoring(f, id, fabric, brass);
    Art.patrol.uniform(f, id, delivery.level);
    f.turn(
      boot,
      0,
      0,
      0,
      [
        [0.818, 0.199],
        [0.9, 0.19],
      ],
      0.921,
      12,
    );
    f.turn(
      rim,
      0,
      0,
      0,
      [
        [0.821, 0.201],
        [0.837, 0.2],
      ],
      0.925,
      12,
    );
    f.box(brass, 0, 0.856, 0.18, 0.104, 0.071, 0.022);
    f.box(boot, 0, 0.856, 0.193, 0.076, 0.044, 0.009);
    f.box(brass, 0, 0.856, 0.201, 0.038, 0.009, 0.011);
    for (const d of [-1, 1]) {
      if (id !== 2)
        for (let j = 0; j < 2; j++) {
          const a = d * (0.464 + j * 0.612);
          f.sweep(
            j ? fabric : 0x906441,
            [
              [0.248 * Math.sin(a), hem + 0.056, 0.197 * Math.cos(a), 0.012],
              [0.217 * Math.sin(a), 0.725, 0.164 * Math.cos(a), 0.013],
              [0.185 * Math.sin(a), 0.828, 0.135 * Math.cos(a), 0.003],
            ],
            4,
          );
        }
    }
    if (id != null) {
      // The roll or medicine bag seen from behind is the same size
      // and rides at the same height on the close driver.
      f.box(Art.hide([0x8d3522, 0x5a765b, 0x3b5571][id]), 0, 1.001, -0.202, 0.346, 0.297, 0.145, 0.049);
      f.box(rim, 0, 1.074, -0.267, 0.354, 0.121, 0.069, 0.094);
      for (const d of [-1, 1]) {
        f.box(boot, d * 0.104, 0.997, -0.303, 0.034, 0.254, 0.032);
        f.box(brass, d * 0.104, 0.986, -0.324, 0.046, 0.049, 0.012);
      }
      if (id === 0) f.rod(0xb39066, 0, 1.203, -0.213, 0.131, 0.358, 0.131, 0, 0, pi / 2);
    }
    const feet = Art.streetcraft?.teamster(g, skull, index, true, id);
    const legs = [],
      arms = [];
    for (const d of [-1, 1]) {
      if (!feet) legs.push(Art.neighbor.leg(skull, d, g)); // Full games use the planted stride solver.
    }
    const body = mount(g, Art.neighbor.fit(f, skull, true));
    for (const d of [-1, 1]) arms.push(driverSleeve(g, body, d, skull, coat, boot, linen, id));
    const parts = Art.neighbor.traits();
    const portrait = Art.neighbor.face(skull, palette, id, parts);
    Art.streetcraft?.hat(portrait, id, palette, true);
    const head = mount(body, portrait);
    Art.neighbor.placeHead(head, skull, true);
    const eyes = mount(head, parts.eyes),
      chin = mount(head, parts.chin),
      mouth = mount(head, parts.mouth),
      brows = mount(head, parts.brows);
    const face = Art.visage.expressions(head, eyes, chin, mouth);
    g.userData.gaze = head.position.y + 0.023;
    g.add(Art.shadow(1.044, 0.822, 0.89));
    const move = Art.traffic.journey(g, delivery, index);
    const pad = footing(g, true);
    if (g.userData.haul.coast) {
      // The quay skips distant joints but keeps both wheels on the deck.
      g.userData.haul.coast = (time) => {
        move(time);
        pad.place();
      };
    }
    const defer = courtesy(g, move, true);
    const berth = g.userData.haul.waterfront ? dockTraffic(g) : null;
    if (berth) g.userData.berth = berth;
    const skinning = Art.articulate(g, false);
    const cloth = feet && Art.streetcraft.drape(g, body, feet.legs);
    g.userData.delivery = delivery;
    g.userData.worker = {
      delivery,
      index,
      skull,
      palette,
      pad,
    };
    eyes.name = "worker-eyes";
    let paused = 0,
      previous = 0;
    // J cuts to a waiting crew. If that point is behind a built facade,
    // sample further along this same visual route. Keep the chosen offset
    // when leaving so the driver continues exactly where they stopped.
    if (id != null || delivery.cargo?.kind)
      g.userData.inspection = () => {
        const base = previous - paused;
        return (seconds) => {
          paused = previous - base - seconds;
          move(base + seconds);
          pad.place();
        };
      };
    g.userData.walk = (time, visitor, elapsed, line) => {
      const held = (id != null || delivery.cargo?.kind) && visitor?.inspect === g;
      if (time < previous) paused = 0;
      const dt = Math.max(0, time - previous);
      let rate = defer(line, previous - paused, dt);
      const berths = berth && !held && g.parent?.userData.berths;
      if (held && berth) berth.ready = true;
      if (berths) {
        const stamp = (berth.ready ? previous : time) - paused;
        rate = Math.min(rate, berth.tick(stamp, dt, berths));
        paused -= berth.lead;
      }
      if (held || rate < 1) paused += dt * (held ? 1 : 1 - rate);
      previous = time;
      const step = move(time - paused) * (held ? 0 : rate);
      pad.place();
      if (rate < 1) {
        g.userData.haul.pace *= rate;
        g.userData.knee *= rate;
      }
      const offset = held
        ? wrap(Math.atan2(visitor.x - g.position.x, visitor.z - g.position.z) - g.rotation.y)
        : 0;
      // A southern cart may have to wait several seconds for a turn.
      // Keep the crew looking around while wheel and foot travel pause.
      const gesture = g.userData.haul.gestureTime ?? time;
      if (Art.streetcraft?.work(g, visitor, gesture, held, offset)) return;
      const slit = Art.visage.crewBlink(eyes, skull, gesture, index, visitor?.steady && held);
      brows.position.y = -0.0021 * (1 - slit);
      face?.(Math.min(1, (1 - slit) / 0.924), 0, 0);
      g.userData.champion = held;
      const motion = g.userData.haul;
      if (feet) {
        const glance = 0.21 * Math.sin(gesture * 0.641 + index);
        const phase = feet.drive(body, gesture, motion, motion.pace, pad, glance);
        feet.trail(head, skull, gesture, phase, motion.pace, glance);
      } else {
        head.rotation.y =
          (held ? Math.min(0.97, Math.max(-0.97, offset)) : 0.122 * Math.sin(gesture * 1.257 + index)) -
          0.038 * step;
        head.rotation.x = held ? -0.138 + 0.078 * Math.sin(gesture * 2.343) : -0.022 + step * 0.037;
        body.position.y = 0.015 + 0.018 * Math.abs(step);
        body.rotation.y = 0.076 * step + 0.169 * head.rotation.y;
        body.rotation.x = 0.042;
        body.updateMatrix();
      }
      for (let k = 0; k < 2; k++) {
        const direction = k ? 1 : -1,
          bend = direction * (held ? 0 : g.userData.knee);
        if (!feet) {
          legs[k].thigh.rotation.x = -direction * 0.451 * step - 0.266 * Math.max(0, bend);
          legs[k].boot.rotation.x = 0.564 * Math.max(0, bend) + 0.069 * Math.abs(step);
        }
        arms[k]?.move(body.matrix, null);
      }
      cloth?.();
      skinning();
    };
    // A quay delivery takes its first step at quay scale. Its chassis,
    // soles and route samples must all start on the same stones.
    g.scale.setScalar(size);
    g.userData.walk(0);
    return g;
  }
  function residents(game, previous) {
    const people = new T.Group();
    people.userData.cobbles = cobbles(game);
    // Housing and festivals can change at midnight. Reparent the existing
    // neighbors so the person being addressed never jumps to an old position.
    for (let i = 0; i < locations.length; i++) {
      if (!FrostNeighbors.known(game.s, i)) continue;
      const neighbor = previous?.children.find((o) => o.userData.neighbor === i);
      const person = neighbor || resident(i);
      person.userData.calendar = game.s.civic;
      Art.seasonal?.dress(person, game.s.civic);
      people.add(person);
      if (!person.userData.speak) person.userData.footing.place();
      if (person.userData.approach) (people.userData.studies ??= []).push(person);
    }
    // Midnight can change routes and warnings even when no facades change.
    // Retain matching actors, including the one a visitor is inspecting.
    people.userData.refreshBerths = () => {
      people.userData.berths = people.children.filter((p) => p.userData.berth);
    };
    people.userData.refresh = () => {
      const line = people.userData.counter;
      const stale = new Map(
        people.children.filter((p) => p !== line && p.userData.route).map((p) => [p.userData.route, p]),
      );
      let changed = false;
      function keep(key, build) {
        const old = stale.get(key);
        if (old) {
          stale.delete(key);
          return old;
        }
        const actor = build();
        actor.userData.route = key;
        people.add(actor);
        actor.userData.worker?.pad.place();
        changed = true;
        return actor;
      }
      if (game.s.civic.open) {
        const city = FrostCivic.inspect(game.s);
        const limit = Art.software ? 4 : Art.detail === "fine" ? 12 : 8;
        const report = Art.breadline?.prepare(game.s, city, limit);
        if (report) {
          const counter = line || Art.breadline.make(game);
          if (!line) people.add(counter);
          people.userData.counter = counter;
          changed = !line || report.snapshot !== people.userData.report?.snapshot;
          people.userData.report = report;
          counter.userData.restock(report);
        }
        const carts = report?.carts || city.carriers.slice(0, limit);
        carts.forEach((delivery, j) => {
          const key = [j, delivery.cargo?.kind || delivery.kind, ...delivery.nodes].join("/");
          const p = keep(key, () => porter(delivery, j));
          if (delivery.cargo?.kind) {
            Object.assign(p.userData.delivery.cargo, delivery.cargo);
          }
        });
        if (city.patrol) {
          for (const route of city.patrol.patrols) {
            const ward = route.id;
            keep("patrol/" + JSON.stringify(route), () =>
              porter({ ...route, ward, kind: "patrol" }, [12, 15, 17][ward]),
            );
          }
          for (const { b, site } of city.patrol.risk) {
            const id = Art.patrol.warning(b);
            if (id < 0) continue;
            const closed = FrostWatch.closed(b);
            keep(["alert", site, id, closed].join("/"), () => Art.patrol.notice(site, id, closed));
          }
        }
      } else if (line) {
        Art.release(line);
        people.userData.counter = people.userData.report = null;
        changed = true;
      }
      for (const old of stale.values()) Art.release(old);
      if (stale.size) Art.streetcraft?.prune(people);
      if (changed || stale.size || !people.userData.berths) people.userData.refreshBerths();
      return changed || !!stale.size;
    };
    people.userData.refresh();
    let lastStreet = 0;
    people.userData.walk = (t, visitor = null, dt = undefined) => {
      if (Art.breadline?.changed(game.s, people.userData.report)) people.userData.refresh();
      const study = Art.streetcraft?.focus(people, visitor);
      const counter = visitor?.granary ? people.userData.counter : null;
      const target = visitor?.inspect ?? visitor?.visiting ?? counter;
      // The cached overview and the moving street can have unrelated
      // timestamps. Rejoin a clear section on a cut, never mid-stride.
      if (t < lastStreet || t - lastStreet > 0.55) {
        for (const cart of people.userData.berths) cart.userData.berth.ready = cart === target;
      }
      lastStreet = t;
      const driver = !!target?.userData.delivery;
      const line =
        target?.parent === people && !visitor.portrait
          ? { subject: target, focus: footprint(target), queue: [] }
          : null;
      // Evaluate the inner lane first, including any stopped trolley. The
      // renderer and next G shortcut retain the original resident order.
      const order = line
        ? people.children
            .slice()
            .sort(
              (a, b) =>
                a.position.distanceToSquared(target.position) - b.position.distanceToSquared(target.position),
            )
        : people.children;
      for (const person of order) {
        person.userData.study = person === study;
        person.userData.walk(t, visitor, dt, line);
        if (person === people.userData.counter) continue;
        const p = person.position,
          data = person.userData;
        // Let a trolley pass by, even on the narrowest street. Keep the
        // moving actors out of the first-person near plane.
        const dz = data.delivery ? Math.cos(person.rotation.y) * 0.63 : 0;
        const dx = data.delivery ? Math.sin(person.rotation.y) * 0.63 : 0;
        person.visible =
          !data.crossing &&
          (!visitor ||
            Math.hypot(p.x + dx - visitor.x, p.z + dz - visitor.z) > (data.delivery ? 0.985 : 0.436));
        if (target?.parent !== people || person === target || !person.visible || data.notice) continue;
        // At the counter, give way to the nearest traffic. Keep the
        // visitor's view clear without changing any simulation clock.
        if (counter && line && !data.waiting) line.queue.push(footprint(person));
        // J frames the driver and their cart. G frames just the resident.
        // A passing delivery should neither hide a face nor steal E. Keep
        // following the service path even while hidden behind this cut.
        const X = target.position.x + (driver ? Math.sin(target.rotation.y) * 0.588 : 0) - visitor.x;
        const Z = target.position.z + (driver ? Math.cos(target.rotation.y) * 0.588 : 0) - visitor.z;
        const x = p.x + dx - visitor.x,
          z = p.z + dz - visitor.z;
        const u = Math.min(1, Math.max(0, (x * X + z * Z) / (X * X + Z * Z || 1)));
        const gap = counter ? 1.023 : driver ? (data.delivery ? 1.623 : 1.132) : data.delivery ? 1.37 : 0.738;
        if (Math.hypot(x - X * u, z - Z * u) < gap) person.visible = false;
      }
    };
    return people;
  }
  return Object.assign(residents, { porter, paving, cobbles, northEye, quayStones });
})();
