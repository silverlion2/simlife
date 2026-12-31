"use strict";
// Measure the visible openings on the assembled head. Counting the
// unoccluded globe would miss both a pinched lid and a white seam.
const inspect = require("./hallmark-rigs");
async function anatomy() {
  await Art.ready();
  const skin = Art.complexion(0).material;
  const ensure = (value, message) => {
    if (!value) throw Error(message);
  };
  // Half-millimetre samples resolve the inner lid margins. The mask
  // marks the surface actually visible from the front of the head.
  const w = 420,
    h = 442;
  const z = new Float32Array(w * h),
    tag = new Int8Array(w * h);
  const pixel = (x, y) => (366 + Math.round(y * 2)) * w + 210 + Math.round(x * 2);
  const depth = (x, y) => z[pixel(x, y)];
  function expose(p, idx, film) {
    z.fill(0);
    tag.fill(0);
    for (let j = 0; j < idx.length; j += 3) {
      const a = idx[j] * 3,
        b = idx[j + 1] * 3,
        c = idx[j + 2] * 3;
      if (Math.max(p[a + 2], p[b + 2], p[c + 2]) < 0.071) continue;
      const x = p[a] * 2000 + 210,
        y = p[a + 1] * 2000 + 366;
      const dx = (p[b] - p[a]) * 2000,
        dy = (p[b + 1] - p[a + 1]) * 2000;
      const ex = (p[c] - p[a]) * 2000,
        ey = (p[c + 1] - p[a + 1]) * 2000;
      const area = dx * ey - dy * ex;
      if (area < 1e-8) continue;
      const x0 = Math.max(0, Math.ceil(x + Math.min(0, dx, ex)));
      const x1 = Math.min(w - 1, x + Math.max(0, dx, ex));
      const y0 = Math.max(0, Math.ceil(y + Math.min(0, dy, ey)));
      const y1 = Math.min(h - 1, y + Math.max(0, dy, ey));
      for (let v = y0; v <= y1; v++) {
        for (let u = x0; u <= x1; u++) {
          const s = ((u - x) * ey - (v - y) * ex) / area;
          const t = ((v - y) * dx - (u - x) * dy) / area;
          if (s < -1e-6 || t < -1e-6 || s + t > 1.000001) continue;
          const k = v * w + u;
          const d = 1000 * (p[a + 2] + s * (p[b + 2] - p[a + 2]) + t * (p[c + 2] - p[a + 2]));
          if (d <= z[k]) continue;
          z[k] = d;
          tag[k] = film[a / 3];
        }
      }
    }
  }
  function eye(side) {
    let area = 0,
      x = 0,
      y = 0;
    for (let u = 20; u < 90; u += 0.5)
      for (let v = -10; v <= 22; v += 0.5)
        if (tag[pixel(side * u, v)] === -127) {
          area += 0.25;
          x += u * 0.25;
          y += v * 0.25;
        }
    return { area, x: x / area, y: y / area };
  }
  function margins(side) {
    let upper = 0,
      lower = 0,
      count = 0;
    for (let x = 45; x <= 63; x += 0.5) {
      let hi = -Infinity,
        lo = Infinity;
      for (let y = -10; y <= 22; y += 0.5) {
        if (tag[pixel(x * side, y)] !== -127) continue;
        hi = y;
        lo = Math.min(y, lo);
      }
      if (!Number.isFinite(hi)) continue;
      upper += hi;
      lower += lo;
      count++;
    }
    ensure(count > 28, "discontinuous pupil");
    return [upper / count, lower / count];
  }
  // Use the visible aperture, since testing the algebra of the two
  // channels would not catch an eyelash clipping or a folded lid.
  function blink(expression, p, idx, film, open) {
    const sides = [-1, 1],
      centre = sides.map(margins);
    let area = open;
    for (const closure of [64, 127, 192]) {
      expression.restore(closure);
      expose(p, idx, film);
      const next = eye(-1).area + eye(1).area;
      ensure(next < area * 0.854 && next > open * 0.071, "stalled lid");
      area = next;
      if (closure !== 127) continue;
      for (const [i, d] of sides.entries()) {
        const [high, low] = margins(d);
        const drop = centre[i][0] - high,
          rise = low - centre[i][1];
        const share = drop / (rise + drop);
        ensure(rise > 0.75 && share > 0.761 && share < 0.85, "upper lid no longer leads " + share);
      }
    }
  }
  function height(x) {
    let length = 0;
    for (let y = -135; y <= -65; y += 0.5) if (tag[pixel(x, y)] === -64) length += 0.5;
    return length;
  }
  // Project onto the actual triangles, independent of the editor's
  // surface sampler. Limit each ray to the small band it intersects.
  function cast(head) {
    const geometry = head.children.find((node) => node.material === skin).geometry;
    const idx = geometry.index.array,
      p = geometry.attributes.position.array;
    const limit = head.userData.throat.offset;
    const bands = new Map();
    const band = (y) => Math.floor(125 * y);
    for (let j = 0; j < idx.length && idx[j] * 3 < limit; j += 3) {
      const a = idx[j] * 3,
        b = idx[j + 1] * 3,
        c = idx[j + 2] * 3;
      const low = band(Math.min(p[a + 1], p[b + 1], p[c + 1]));
      const high = band(Math.max(p[a + 1], p[b + 1], p[c + 1]));
      for (let y = low; y <= high; y++) {
        if (!bands.has(y)) bands.set(y, []);
        bands.get(y).push(j);
      }
    }
    function gapAt(x, y, z) {
      for (const j of bands.get(band(y))) {
        const a = idx[j] * 3,
          b = idx[j + 1] * 3,
          c = idx[j + 2] * 3;
        if (x < Math.min(p[a], p[b], p[c]) || x > Math.max(p[a], p[b], p[c])) continue;
        const dx = p[b] - p[a],
          dy = p[b + 1] - p[a + 1];
        const ex = p[c] - p[a],
          ey = p[c + 1] - p[a + 1];
        const area = dx * ey - dy * ex;
        if (area < 1e-14) continue;
        const s = ((x - p[a]) * ey - (y - p[a + 1]) * ex) / area;
        const t = ((y - p[a + 1]) * dx - (x - p[a]) * dy) / area;
        if (s < -1e-6 || t < -1e-6 || s + t > 1.000001) continue;
        return z - (p[a + 2] + s * (p[b + 2] - p[a + 2]) + t * (p[c + 2] - p[a + 2]));
      }
      throw Error("marking outside face");
    }
    return { idx, p, gapAt };
  }
  // Eye corners, cheeks and the nose curve away sharply. Test along
  // the painted edges as well as at each vertex and triangle centre.
  function relief(head, close, start, end, paint = false) {
    const { idx, p, gapAt } = cast(head);
    function check(x, y, z) {
      const gap = gapAt(x, y, z);
      ensure(gap > 0.00005 && gap < (close ? 0.0012 : 0.0025), "marking depth " + gap);
    }
    function edge(u, v) {
      check((p[u] + p[v]) / 2, (p[u + 1] + p[v + 1]) / 2, (p[u + 2] + p[v + 2]) / 2);
    }
    let tested = 0;
    for (let i = start; i < end; i += 3) check(p[i], p[i + 1], p[i + 2]);
    for (let j = 0; j < idx.length; j += 3) {
      const a = idx[j] * 3,
        b = idx[j + 1] * 3,
        c = idx[j + 2] * 3;
      if (a < start || a >= end) continue;
      const area = (p[b] - p[a]) * (p[c + 1] - p[a + 1]) - (p[c] - p[a]) * (p[b + 1] - p[a + 1]);
      ensure(area > 0, "folded marking");
      const centre = (i) => (p[a + i] + p[b + i] + p[c + i]) / 3;
      check(centre(0), centre(1), centre(2));
      if (paint) {
        edge(a, b);
        edge(b, c);
        edge(c, a);
      }
      tested++;
    }
    ensure(tested > (close ? 500 : 200), "missing marking");
    return tested;
  }
  // Clipped brows are especially visible during the transition when
  // the inner ends pass over the orbital ridge.
  function forehead(head, expression, close) {
    const fibre = Art.pelt(0).material;
    const p = head.children.find((node) => node.material === fibre).geometry.attributes.position.array;
    const stop = head.userData.combed.hair;
    ensure(stop > 0, "missing brow");
    let tested = 0;
    for (const amount of [0, 33, 63]) {
      expression.restore(amount << 8);
      const { gapAt } = cast(head);
      for (let i = 0; i < stop; i += 3) {
        const gap = gapAt(p[i], p[i + 1], p[i + 2]);
        ensure(gap > 0 && gap < (close ? 0.0043 : 0.006), "brow clips skin " + [close, amount, gap]);
        tested++;
      }
    }
    return tested;
  }
  // Neither of these surfaces is welded. They move independently with
  // breathing and speech, so compare their lighting at nearby contacts.
  function jaw(form, close) {
    const { p, n, c } = form.parts.get(skin);
    const { offset, cols, rows } = form.group.userData.throat;
    const neck = [];
    for (let k = offset; k < offset + 3 * (cols + 1) * (rows + 1); k += 3)
      if (p[k + 2] > 0.01 && p[k + 1] > -0.198) neck.push(k);
    let matched = 0;
    for (let i = 0; i < offset; i += 3) {
      if (p[i + 1] > -0.074 || p[i + 2] < 0.019 || p[i + 2] > 0.148) continue;
      let nearest = -1,
        limit = (close ? 0.009 : 0.016) ** 2;
      for (const j of neck) {
        const q = (p[i] - p[j]) ** 2 + (p[i + 1] - p[j + 1]) ** 2 + (p[i + 2] - p[j + 2]) ** 2;
        if (q >= limit) continue;
        nearest = j;
        limit = q;
      }
      if (nearest < 0) continue;
      const j = nearest;
      const align = n[i] * n[j] + n[i + 1] * n[j + 1] + n[i + 2] * n[j + 2];
      const jump = Math.hypot(c[i] - c[j], c[i + 1] - c[j + 1], c[i + 2] - c[j + 2]);
      ensure(align > 0.945 && jump < 0.073, "jaw shadow seam " + [close, align, jump]);
      matched++;
    }
    ensure(matched > (close ? 50 : 12), "missing jaw contacts");
    return matched;
  }
  // Hold a heavy hit at different display rates. Read the same compact
  // pose used by the field rig and the rewind tape. Protecting the eye,
  // bunching the brow and clamping the jaw must not peak on one tick.
  function reaction(expression) {
    const actor = { hp: 100, max: 100, holdBlink: true, x: 0, z: 0 };
    const pulse = (age, force = 1.47) => {
      actor.reaction = { span: 0.253, life: 0.253 - age, hit: { force } };
      expression.pose(actor, 4 + age);
      const frame = expression.packed;
      const jaw = (frame >>> 16) & 255;
      return [(frame & 255) / 255, ((frame >>> 8) & 63) / 63, jaw & 128 ? (jaw & 127) / 127 : 0];
    };
    const timings = [];
    for (const hz of [40, 60, 144]) {
      const rise = [0, 0, 0],
        last = [0, 0, 0];
      for (let tick = 0; tick <= Math.ceil(0.253 * hz); tick++) {
        const pressure = pulse(tick / hz);
        for (const [k, amount] of pressure.entries()) {
          if (amount < 0.9) continue;
          rise[k] ||= tick;
          last[k] = tick;
        }
      }
      const ordered = ([eye, brow, jaw]) => eye > 0 && eye < brow && brow < jaw;
      ensure(ordered(rise) && ordered(last) && rise[2] / hz < 0.113, "synchronous impact at " + hz);
      timings.push(rise.map((tick) => Math.round((tick * 1000) / hz)));
    }
    ensure(
      pulse(0).every((v) => v < 0.25) && pulse(0.253).every((v) => v < 0.25),
      "preemptive or stuck wince",
    );
    ensure(
      pulse(0.101).every((v) => v > 0.98) && pulse(0.101, 0.2).every((v) => v > 0.51 && v < 0.75),
      "impact has no weight",
    );
    delete actor.reaction;
    const breaths = [];
    for (let i = 0; i < 6; i++) {
      const start = (i * 2 * Math.PI) / 2.48;
      expression.pose(actor, start + 0.79);
      breaths.push((expression.packed >>> 16) & 255);
      expression.pose(actor, start + 1.94);
      ensure(((expression.packed >>> 16) & 255) < 4, "unreleased breath");
    }
    ensure(
      Math.max(...breaths) - Math.min(...breaths) > 4 && Math.max(...breaths) < 38,
      "mechanical breathing",
    );
    // The game serializes 0 for a standing human, a positive ID for a
    // quadruped. A zero value must not drag the eyes to knee height.
    const target = { x: 0, z: 3, hp: 100 };
    function focus(creature) {
      target.creature = creature;
      expression.pose(actor, 0, 0, { enemies: [target], zone: creature });
      return (expression.packed >>> 28) & 3;
    }
    ensure(focus() === focus(0) && focus(0) !== focus(1), "gaze height ignored target type");
    return { riseMs: timings, breaths };
  }
  function movement(expression, film, attributes, stop, subject) {
    const p = attributes.position.array;
    const n = attributes.normal.array;
    expression.restore(0);
    const lower = film.indexOf(-64) * 3;
    ensure(lower >= 0, "missing lips");
    let end = lower,
      middle = lower;
    while (film[end / 3] === -64) end += 3;
    while (middle < end && p[middle] < -1e-8) middle += 3;
    ensure(middle < end && Math.abs(p[middle]) < 0.0001, "missing lip centre");
    function gap(amount) {
      expression.restore(amount << 16);
      return 1000 * (p[middle + (end - lower) / 2 + 1] - p[middle + 1]);
    }
    const rest = gap(0),
      bite = gap(255),
      air = gap(127);
    ensure(
      rest > 0.3 && rest < 1.3 && bite > 0.02 && bite < rest * 0.35 && air > 4.3 && air < 8.5,
      "lip closure " + subject,
    );
    expression.restore(0);
    const neutral = p.slice(0, stop);
    expression.restore(63 << 8);
    let crease = 0,
      cheek = 0;
    for (let k = 0; k < stop; k += 3) {
      const y = neutral[k + 1];
      if (y === p[k + 1]) continue;
      const x = Math.abs(neutral[k]),
        z = neutral[k + 2];
      const delta = 1000 * (p[k + 1] - y);
      if (x < 0.039 && y > 0.026 && y < 0.073 && z > 0.098) crease = Math.max(crease, -delta);
      if (x > 0.044 && x < 0.094 && y > -0.055 && y < -0.016 && z > 0.087) cheek = Math.max(cheek, delta);
      ensure(
        Math.abs(1 - Math.hypot(n[k], n[k + 1], n[k + 2])) < 0.0001,
        "broken facial normal " + subject,
      );
    }
    ensure(crease > 1.4 && crease < 3 && cheek > 1.8 && cheek < 3.5, "frozen forehead or cheek " + subject);
    expression.restore(0);
  }
  const scars = [4, 5, 2, 1, 3, 3];
  const maxTriangles = [0, 0];
  let subjects = 0,
    contacts = 0,
    maxLeak = 0,
    maxAreaDelta = 0,
    maxDifference = 0;
  let scarFaces = 0,
    paintFaces = 0,
    browSamples = 0,
    timing;
  for (const [subjectIndex, preset] of FrostWrit.presets.entries()) {
    // The bare skin is common to the HUD, pier and equipment preview.
    const look = {
      ...preset.look,
      helm: 2,
      beard: 0,
      hair: 6,
      paint: 0,
      scar: scars[subjectIndex % scars.length],
    };
    const baseline = [];
    for (const close of [true, false]) {
      const form = new Art.Form(),
        tracks = [];
      Art.likeness.sculpt(form, look, close, tracks);
      contacts += jaw(form, close);
      const [, start, end] = tracks.jaw[1];
      const head = form.bake();
      const film = form.group.userData.skinGrain;
      const { attributes, index } = head.children.find((node) => node.material === skin).geometry;
      const expression = Art.likeness.animate(head, tracks);
      const p = attributes.position.array;
      const subject = [preset.label, close];
      const record = p.slice(),
        lighting = attributes.normal.array.slice();
      scarFaces += relief(head, close, start, end);
      expose(p, index.array, film);
      const left = eye(-1),
        right = eye(1);
      for (const [side, e] of [
        [-1, left],
        [1, right],
      ]) {
        ensure(e.area > 390 && e.area < 665 && e.y > 2 && e.y < 6, "eye exposure " + subject);
        const centre = depth(side * e.x, e.y);
        let brow = 0,
          temple = 0;
        for (let y = 16; y < 34; y += 0.5) brow = Math.max(brow, depth(side * e.x, y));
        for (let r = 20; r < 22; r += 0.5) temple = Math.max(temple, depth(side * (e.x + r), e.y));
        ensure(brow > centre + 1 && centre - temple < 12.5, "projecting cornea " + subject);
      }
      ensure(
        Math.abs(left.x - right.x) < 0.55 && Math.abs(left.y - right.y) < 1.6,
        "pupil drift " + subject,
      );
      ensure(Math.abs(right.area / left.area - 1) < 0.09, "unbalanced lids " + subject);
      let tip = 0,
        lips = 0;
      for (let y = -33; y >= -63; y -= 0.5) tip = Math.max(tip, depth(0, y));
      for (let y = -78; y >= -114; y -= 0.5) lips = Math.max(lips, depth(0, y));
      const reach = tip - lips;
      ensure(reach > 17 && reach < 39 && tip > depth(0, -74) + 16, "nose plane " + subject);
      const cheek = depth(80, -34) - depth(80, -81);
      ensure(cheek > 7 && cheek < 28, "collapsed cheek " + subject);
      for (const d of [-1, 1]) {
        const corner = height(d * 38),
          bow = height(d * 12);
        ensure(bow > 25 && bow < 39 && bow > corner * 1.78 && corner > 9, "lip roll " + subject);
      }
      const landmarks = [reach, cheek, height(0), height(30), left.x, left.y, right.x, right.y];
      if (close) baseline.push(...landmarks);
      else
        for (let i = 0; i < baseline.length; i++)
          maxDifference = Math.max(maxDifference, Math.abs(landmarks[i] - baseline[i]));
      const open = left.area + right.area;
      blink(expression, p, index.array, film, open);
      for (const shift of [23, 57]) {
        expression.restore(shift << 24);
        expose(p, index.array, film);
        const glance = eye(-1).area + eye(1).area;
        maxAreaDelta = Math.max(maxAreaDelta, Math.abs(1 - glance / open));
        expression.restore((shift << 24) | 255);
        expose(p, index.array, film);
        maxLeak = Math.max(maxLeak, (eye(-1).area + eye(1).area) / open);
      }
      movement(expression, film, attributes, head.userData.throat.offset, subject);
      browSamples += forehead(head, expression, close);
      if (!close && !timing) timing = reaction(expression);
      expression.restore((255 << 16) | (63 << 8) | 255);
      scarFaces += relief(head, close, start, end);
      expression.restore(0);
      ensure(
        record.every((v, i) => v === p[i]),
        "face moved after rewind " + subject,
      );
      ensure(
        lighting.every((v, i) => v === attributes.normal.array[i]),
        "lighting changed after rewind " + subject,
      );
      subjects++;
      Art.release(head);
      const painted = new Art.Form(),
        muscles = [];
      Art.likeness.sculpt(painted, { ...look, paint: (subjectIndex % 6) + 1, side: 0 }, close, muscles);
      const marked = painted.bake();
      const rig = Art.likeness.animate(marked, muscles);
      rig.restore(63 << 8);
      // Pigment is inserted immediately before the optical film.
      const from = film.indexOf(-127) * 3;
      const to = marked.userData.skinGrain.indexOf(-127) * 3;
      paintFaces += relief(marked, close, from, to, true);
      Art.release(marked);
    }
  }
  // At combat resolution an arched brow above a deep socket has the
  // least clearance halfway through the stroke.
  {
    const form = new Art.Form(), tracks = [];
    const look = { ...FrostWrit.presets[0].look, helm: 2, face: 0, eyes: 2, brow: 3, age: 0 };
    Art.likeness.sculpt(form, look, false, tracks);
    const head = form.bake();
    browSamples += forehead(head, Art.likeness.animate(head, tracks), false);
    Art.release(head);
  }
  // Stress both LODs with double plaits, a full beard, a split
  // brow on either side and the largest bilateral face paint.
  for (const near of [true, false]) {
    const form = new Art.Form();
    const look = {
      ...FrostWrit.presets[1].look,
      face: 0,
      hair: 5,
      beard: 5,
      brow: 4,
      scar: 1,
      paint: 4,
      age: 2,
    };
    Art.likeness.sculpt(form, look, near);
    let count = 0;
    for (const { idx } of form.parts.values()) count += idx.length / 3;
    ensure(count < (near ? 80000 : 14500) && form.parts.size <= 3, "head detail budget " + count);
    maxTriangles[near ? 0 : 1] = count;
  }
  ensure(maxDifference < 3.5 && maxLeak < 0.005 && maxAreaDelta < 0.025, "aperture or LOD drift");
  return {
    subjects,
    contacts,
    scarFaces,
    paintFaces,
    browSamples,
    ...timing,
    maxDifference,
    maxLeak,
    maxAreaDelta,
    maxTriangles,
  };
}
inspect(anatomy, "Verified facial landmarks and visible lid coverage").catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
