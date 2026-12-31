"use strict";
// Head dressing, the contact material, studio and replay share the actual
// production mesh. These checks need the geometry engine only, not WebGL.
const inspect = require("./hallmark-rigs");
async function likeness() {
  await Art.ready();
  const A = FrostArsenal,
    N = FrostLikeness,
    H = FrostHallmark,
    T = THREE;
  const s = Frost.initial(0);
  const ensure = (v, msg) => {
    if (!v) throw Error(msg);
  };
  const same = (a, b) => a.length === b.length && a.every((v, j) => b[j] === v);
  const finite = (a) => a.every(Number.isFinite);
  const maxes = { portrait: 0, world: 0 };
  function measure(actor) {
    const geom = actor.userData.hitSurface.geom;
    const attrs = geom.attributes;
    for (const [k, v] of Object.entries(attrs)) {
      ensure(v.count === attrs.position.count, "missing attribute " + k);
      ensure(finite(v.array), "non-finite " + k + " on " + N.key(actor.userData.appearance || N.base));
    }
    ensure(
      geom.index.array.every((i) => i < attrs.position.count),
      "bad face index",
    );
    return attrs;
  }
  function sketch(look, close) {
    const f = new Art.Form();
    Art.likeness.sculpt(f, look, close);
    const actor = f.bake(),
      bake = Art.articulate(actor, close);
    actor.userData.appearance = look;
    bake();
    const a = measure(actor);
    const box = new T.Box3().setFromBufferAttribute(a.position);
    const extent = box.getSize(new T.Vector3());
    ensure(
      extent.x < 0.497 && extent.y < 0.641 && extent.z < 0.559,
      "sculpt outside helm bounds " + N.key(look),
    );
    const n = actor.userData.hitSurface.geom.index.count / 3;
    const key = close ? "portrait" : "world";
    maxes[key] = Math.max(maxes[key], n);
    ensure(n < (close ? 80000 : 14500), "excessive head geometry " + n);
    const copy = { xyz: a.position.array.slice(), rgb: a.color.array.slice() };
    Art.release(actor);
    return copy;
  }
  let shapes = 0,
    frames = 0;
  const hidden = { ...N.base, helm: 2 };
  const seed = sketch(hidden, true);
  const marked = { ...hidden, paint: 1 },
    mark = sketch(marked, true);
  for (const k of N.fields.filter((k) => k !== "helm")) {
    for (const i of N.labels[k].keys()) {
      if (hidden[k] === i || (k === "beardTone" && i === hidden.tint + 1)) continue;
      const field = k === "ink" || k === "side";
      const base = field ? mark : seed;
      const look = { ...(field ? marked : hidden), [k]: i };
      const alt = sketch(look, true);
      ensure(!same(base.xyz, alt.xyz) || !same(base.rgb, alt.rgb), "choice not visible " + k + ":" + i);
      if (N.tones[k]) ensure(same(base.xyz, alt.xyz), "colour moved the mesh " + k + ":" + i);
      shapes++;
    }
  }
  // A dye matching today's hair must stay put after changing the hair.
  const fixed = { ...hidden, beardTone: hidden.tint + 1 };
  const pin = sketch(fixed, true);
  ensure(same(seed.xyz, pin.xyz) && same(seed.rgb, pin.rgb), "pinning the current colour changed it");
  const light = sketch({ ...hidden, tint: 7 }, true);
  const kept = sketch({ ...fixed, tint: 7 }, true);
  ensure(same(light.xyz, kept.xyz) && !same(light.rgb, kept.rgb), "beard ignored a fixed dye");
  shapes++;
  for (let i = 0; i < 42; i++) {
    const look = {
      ...hidden,
      beard: i % 6,
      hair: i % 7,
      face: i % 6,
      age: i % 3,
      nose: i % 4,
      eyes: i % 5,
      brow: i % 5,
      skin: i % 8,
      tint: i % 8,
      iris: (i * 3) % 8,
      scar: (i * 5) % 6,
      paint: 1 + (i % 6),
      ink: Math.floor(i / 7),
    };
    sketch(look, false);
    if (i % 6 === 5) sketch(look, true);
  }
  const covered = sketch({ ...hidden, helm: 1 }, true);
  // Dense curls, coils and double plaits all have to fit with the
  // longest beard, both brows split and the widest pigment.
  for (const close of [true, false]) {
    for (const hair of [3, 4, 5]) {
      sketch({ ...hidden, age: 2, beard: 5, hair, scar: 1, brow: 4, paint: 4 }, close);
    }
  }
  const folded = sketch({ ...hidden, helm: 1, hair: 4 }, true);
  ensure(same(covered.xyz, folded.xyz) && same(covered.rgb, folded.rgb), "hair leaked through the shell");

  // Compare a test point to the front-facing surface at the exact same
  // coordinates. Positive is covered, negative sits outside the skin.
  function depthAt(coords, i, p, j, from = 0, until = j.length, at = null) {
    const x = coords[i],
      y = coords[i + 1];
    let front = -Infinity;
    for (let k = from; k < until; k += 3) {
      const a = j[k] * 3,
        b = j[k + 1] * 3,
        c = j[k + 2] * 3;
      if (y < Math.min(p[a + 1], p[b + 1], p[c + 1]) || y > Math.max(p[a + 1], p[b + 1], p[c + 1])) continue;
      if (x < Math.min(p[a], p[b], p[c]) || x > Math.max(p[a], p[b], p[c])) continue;
      const det = (p[b + 1] - p[c + 1]) * (p[a] - p[c]) + (p[c] - p[b]) * (p[a + 1] - p[c + 1]);
      if (det <= 1e-12) continue;
      const u = ((p[b + 1] - p[c + 1]) * (x - p[c]) + (p[c] - p[b]) * (y - p[c + 1])) / det;
      const w = ((p[c + 1] - p[a + 1]) * (x - p[c]) + (p[a] - p[c]) * (y - p[c + 1])) / det;
      if (u < -1e-6 || w < -1e-6 || u + w > 1.000001) continue;
      const z = p[a + 2] * u + p[b + 2] * w + p[c + 2] * (1 - u - w);
      if (z > front && at) Object.assign(at, { a, b, c, u, w });
      front = Math.max(front, z);
    }

    return front - coords[i + 2];
  }
  // A rear view exposes two possible seams. The ears must taper into
  // either jaw, and the roots at the nape must continue over the moving
  // neck instead of disappearing along the top edge of the throat.
  let napeChecks = 0;
  const behind = (p) => p.map((v, i) => (i % 3 === 1 ? v : -v));
  for (const studio of [true, false]) {
    for (const face of N.labels.face.keys()) {
      const f = new Art.Form();
      Art.likeness.sculpt(f, { ...hidden, face, hair: face, beard: 0 }, studio);
      const body = f.parts.get(Art.complexion(0).material);
      const p = behind(body.p);
      const hair = behind(f.parts.get(Art.pelt(0).material).p);
      const skull = f.group.userData.throat.offset;
      // Check the anatomical silhouette before ears, hair and equipment.
      // A bare, long jaw should still meet the raised collar at both LODs.
      const { cols, rows } = f.group.userData.throat;
      let half = 0, slender = Infinity;
      for (let i = 0; i < skull; i += 3) half = Math.max(half, Math.abs(p[i]));
      const aspect = 2 * half / (p[skull - 2] - p[1]);
      const joined = (surface, a, b) => {
        for (const field of [surface.p, surface.n]) {
          for (let k = 0; k < 3; k++)
            ensure(Math.abs(field[a + k] - field[b + k]) < 1e-6, "open seam at nape");
        }
      };
      for (let j = 0; j <= rows; j++) {
        const start = skull + j * (cols + 1) * 3;
        joined(body, start, start + cols * 3);
        let span = 0;
        for (let i = 0; i <= cols; i++)
          span = Math.max(span, Math.abs(p[skull + 3 * ((cols + 1) * j + i)]));
        slender = Math.min(slender, span / half);
      }
      const fibre = f.parts.get(Art.pelt(0).material);
      const comb = f.group.userData.combed;
      let edges = 0;
      // Find the hair cap seam from the two sides of the UV chart.
      let first = comb.hair;
      for (let i = first + 3; i < comb.locks; i += 3) {
        if (Math.abs(fibre.uv[(i / 3) * 2] - fibre.uv[(i / 3 - 1) * 2]) < 1.6) continue;
        joined(fibre, first, i - 3);
        first = i;
        edges++;
      }
      joined(fibre, first, comb.locks - 3);
      // Every UV column must meet the same physical pole. Check both
      // the uncovered head and the haircut, including the normal.
      const pole = (part, end) => {
        let count = 0;
        for (let i = end - 3; i >= 0 && part.p[i + 1] === part.p[end - 2]; i -= 3) {
          joined(part, i, end - 3);
          ensure(part.n[i + 1] > 0.995, "inverted crown");
          count++;
        }
        ensure(count > 48, "split crown " + [studio, face, count]);
        return count;
      };
      pole(body, skull);
      ensure(pole(fibre, comb.locks) * 3 === comb.locks - first, "cap pole outside the chart");
      ensure(edges >= 10, "missing scalp rings");
      ensure(aspect > 0.612 && aspect < 0.765, "compressed skull " + [studio, face, aspect]);
      ensure(slender > 0.54 && slender < 0.639, "neck taper " + [studio, face, slender]);
      if (studio) {
        // The eyebrows, eyelids, ears and throat are outside this window.
        // Read only added folds above the brow, in front of the skull.
        const mask = f.group.userData.skinGrain;
        let folds = 0;
        for (let i = skull; i < p.length; i += 3) {
          if (Math.abs(p[i]) > 0.043 || p[i + 1] < 0.055 || p[i + 1] > 0.083 || p[i + 2] > -0.065)
            continue;
          ensure(mask[i / 3] > 119, "unlit forehead seam " + [face, i / 3, mask[i / 3]]);
          folds++;
        }
        ensure(folds > 75, "missing forehead detail " + [face, folds]);
      }
      const width = [[0, 0], [0, 0]];
      for (let i = 0; i < p.length; i += 3) {
        if (p[i + 1] <= -0.054 || p[i + 1] >= -0.038 || Math.abs(p[i + 2]) >= 0.032) continue;
        const side = width[p[i] < 0 ? 0 : 1];
        const row = i < skull ? 0 : 1;
        side[row] = Math.max(side[row], Math.abs(p[i]));
      }
      for (const [cheek, ear] of width) {
        ensure(ear - cheek > 0.009 && ear - cheek < 0.023, "ear separated from jaw " + [studio, face]);
      }
      let visible = 0;
      for (let i = 0; i < hair.length; i += 3) {
        if (hair[i + 1] <= -0.108 || hair[i + 1] >= -0.066) continue;
        if (hair[i + 2] <= 0.096 || Math.abs(hair[i]) >= 0.073) continue;
        const gap = -depthAt(hair, i, p, body.idx);
        if (gap > 0.00012 && gap < 0.018) visible++;
      }
      ensure(visible >= (studio ? 15 : 3), "roots hidden by neck " + [studio, face, visible]);
      napeChecks++;
    }
  }

  // Look up the moving interior of both eyes before the expression rig
  // hands its buffers to the actor. A fully closed lid must cover each
  // pupil even at the extremes of the horizontal and vertical gaze.
  let coveredEyes = 0, cornealFaces = 0, glances = 0, sealedCorners = 0, lipChecks = 0;
  for (const studio of [false, true]) {
    for (const eyes of N.labels.eyes.keys()) {
      const form = new Art.Form(),
        tracks = [];
      Art.likeness.sculpt(form, { ...hidden, eyes, face: eyes }, studio, tracks);
      const gaze = tracks.find((t) => t.key === "gaze"),
        lid = tracks.find((t) => t.key === "lids");
      const actor = form.bake(),
        expression = Art.likeness.animate(actor, tracks);
      const { attributes, index } = actor.children.find((t) => t.material === gaze.material).geometry;
      const p = attributes.position.array,
        j = index.array;
      const from = j.findIndex((i) => i * 3 >= lid.start),
        until = from + lid.targets[0].idx.length;
      const moving = [];
      for (let i = 0; i < gaze.targets[0].p.length; i += 3)
        if (gaze.targets[0].p[i] - p[gaze.start + i] > 0.0059) moving.push(gaze.start + i);
      const pupil = moving.filter((_, i) => i % (studio ? 8 : 3) === 0);
      ensure(
        pupil.length > 64 && pupil.some((i) => p[i] > 0) && pupil.some((i) => p[i] < 0),
        "missing pupil",
      );
      // Estimate the optical centres from the neutral aperture, independently
      // of face scale, iris colour and the ordering of vertices in each eye.
      const centres = [-1, 1].map((sign) => {
        const disk = [];
        let left = Infinity, right = -Infinity, top = -Infinity, bottom = Infinity;
        for (let i = gaze.start; i < lid.start; i += 3) {
          if (p[i] * sign <= 0) continue;
          left = Math.min(left, p[i]);
          right = Math.max(right, p[i]);
          bottom = Math.min(bottom, p[i + 1]);
          top = Math.max(top, p[i + 1]);
        }
        const x = (left + right) / 2 - sign * 0.001;
        const y = (top + bottom) / 2;
        for (let i = gaze.start; i < lid.start; i += 3)
          if (Math.hypot(p[i] - x, p[i + 1] - y) < 0.00391)
            disk.push({ i, x: p[i], y: p[i + 1] });
        ensure(disk.length >= 7, "undersampled pupil");
        return disk;
      });
      for (const shift of [7, 9, 16, 48, 23, 25, 55, 57]) {
        expression.restore(shift << 24);
        for (const disk of centres) {
          const dx = disk.map(({ i, x }) => p[i] - x);
          const dy = disk.map(({ i, y }) => p[i + 1] - y);
          const spread = (s) => Math.max(...s) - Math.min(...s);
          ensure(spread(dx) < 0.0005 && spread(dy) < 0.0005, "stretched pupil on glance");
          if (shift & 15) ensure(Math.min(...dx.map(Math.abs)) > 0.0056, "insufficient lateral gaze");
          if (shift & 48) ensure(Math.min(...dy.map(Math.abs)) > 0.0025, "insufficient vertical gaze");
          glances++;
        }
      }
      expression.restore(0);
      const start = j.findIndex((i) => i * 3 >= gaze.start);
      const projected = (k) => {
        const a = j[k] * 3, b = j[k + 1] * 3, c = j[k + 2] * 3;
        return (p[b] - p[a]) * (p[c + 1] - p[a + 1]) - (p[c] - p[a]) * (p[b + 1] - p[a + 1]);
      };
      const areas = Array.from({ length: (from - start) / 3 }, (_, k) => projected(start + k * 3));
      for (const shift of [0, 23, 25, 55, 57]) {
        expression.restore((shift << 24) | 255);
        // Even the most oblique diagonal glance must not invert a
        // strip of the cornea where it approaches the lid margin.
        for (let k = 0; k < areas.length; k++) {
          ensure(projected(start + k * 3) / areas[k] > 0.02, "cornea folded under eyelid");
          cornealFaces++;
        }
        for (const i of pupil) {
          ensure(depthAt(p, i, p, j, from, until) > 0.0001, "visible pupil during blink");
          coveredEyes++;
        }
      }
      expression.restore(255);
      // Check from the temple. An eyelid which covers the pupil straight
      // on can still leave a thin, bright wedge at the outer corner.
      for (const side of [-1, 1]) {
        const q = p.slice();
        const turn = -side * 1.23;
        const c = Math.cos(turn), s = Math.sin(turn);
        let edge = 0;
        for (let i = gaze.start; i < lid.start; i += 3) edge = Math.max(edge, side * p[i]);
        for (let i = gaze.start; i < lid.start + lid.targets[0].p.length; i += 3) {
          q[i] = c * p[i] + s * p[i + 2];
          q[i + 2] = c * p[i + 2] - s * p[i];
        }
        for (let i = gaze.start; i < lid.start; i += 3) {
          if (side * p[i] < edge * 0.947) continue;
          ensure(depthAt(q, i, q, j, from, until) > 0.0001, "light escaped the outer canthus");
          sealedCorners++;
        }
      }
      // Lip colour and the dark inside of the mouth use separate strips.
      // Their edges must coincide, and the outer edges must sit in the
      // moving skin, including between the inhalation and clench targets.
      const film = form.group.userData.skinGrain;
      const lips = film.indexOf(-64) * 3;
      let end = lips;
      while (film[end / 3] === -64) end += 3;
      const upper = (lips + end) / 2;
      const faceEnd = form.group.userData.throat.offset;
      const faceTriangles = [];
      for (let k = 0; k < j.length; k += 3) {
        const a = j[k] * 3;
        if (a >= faceEnd) break;
        if (p[a + 1] < -0.16 || p[a + 1] > -0.054 || p[a + 2] < 0.07) continue;
        faceTriangles.push(j[k], j[k + 1], j[k + 2]);
      }
      let stride = 3;
      while (lips + stride < upper && p[lips + stride] > p[lips + stride - 3]) stride += 3;
      ensure(lips >= 0 && stride >= 45 && (upper - lips) % stride === 0, "missing lip margins");
      for (const press of [0, 44, 85, 127, 192, 255]) {
        expression.restore(press << 16);
        for (const side of [0, 1]) {
          const lip = side ? upper : lips;
          const inside = end + side * stride * 2;
          const outside = (side ? end : upper) - stride;
          for (let k = 0; k < stride; k++) {
            ensure(Math.abs(p[lip + k] - p[inside + k]) < 1e-7, "open lip seam");
            if (k % 3) continue;
            const dz = depthAt(p, outside + k, p, faceTriangles);
            ensure(dz > -0.00035 && dz < 0.0021, "lip detached from jaw " + [studio, eyes, press, dz]);
            lipChecks++;
          }
        }
      }
      Art.release(actor);
    }
  }

  // Independently ray-test a spread of actual pigment vertices against
  // the original sculpt. This checks depth, mirroring and triangle winding
  // without calling the projection functions used by the face editor.
  let samples = 0;
  function pigment(v, studio) {
    const surface = (look) => {
      const f = new Art.Form();
      Art.likeness.sculpt(f, look, studio);
      return { ...f.parts.get(Art.complexion(0).material), grain: f.group.userData.skinGrain };
    };
    const base = surface({ ...v, paint: 0, side: 0, ink: 0, scar: 0 }),
      actual = surface(v);
    let from = 0;
    while (from < base.p.length && actual.p[from] === base.p[from]) from++;
    from -= from % 3;
    const length = actual.p.length - base.p.length;
    ensure(length > 0 && from < base.p.length, "missing face markings");
    const last = from + length;
    const step = Math.max(1, Math.floor(length / 123)) * 3;
    for (let i = from; i < last; i += step) {
      const x = actual.p[i],
        y = actual.p[i + 1];
      if (!v.scar && v.side) ensure(x > 0 === (v.side === 1), "paint crossed the nose");
      const at = v.scar >= 6 ? {} : null;
      const gap = -depthAt(actual.p, i, base.p, base.idx, 0, base.idx.length, at);
      if (at) {
        // A raised dot with a different normal flickers as the key light
        // passes. Compare to the drawn skin triangle at the same location.
        const { a, b, c, u, w } = at;
        const normal = new T.Vector3();
        for (let k = 0; k < 3; k++) {
          normal.setComponent(k, base.n[a + k] * u + base.n[b + k] * w + base.n[c + k] * (1 - u - w));
        }
        const dot = normal.normalize().dot(new T.Vector3().fromArray(actual.n, i));
        ensure(dot > 0.9999 && actual.grain[i / 3] > 0, "discontinuous pigment " + [studio, x, y, dot]);
      }
      ensure(
        gap > 0.00012 && gap < (studio ? 0.0011 : 0.00185),
        "floating or buried paint " + [N.key(v), studio, x, y, gap],
      );
      samples++;
    }
  }
  for (const studio of [true, false])
    for (let i = 0; i < 6; i++) {
      pigment(
        { ...hidden, face: i, nose: i % 4, eyes: i % 5, beard: 0, paint: i + 1, ink: i, side: i % 3 },
        studio,
      );
      if (i < 2) pigment({ ...hidden, face: i + 3, nose: i, beard: 0, scar: 6 + i }, studio);
    }
  for (const studio of [true, false]) {
    sketch({ ...hidden, face: 4, age: 2, beard: 5, hair: 3, paint: 6, brow: 4, scar: 5 }, studio);
    sketch({ ...hidden, face: 1, age: 2, beard: 5, hair: 3, paint: 2, brow: 4, scar: 6 }, studio);
  }

  function gear(i, mask) {
    return s.equip.map((piece, j) => {
      const q = mask ? H.sample({ ...piece, tier: 2, soul: 1 }, i % 5) : piece;
      return A.styled(q, j === 0 ? i : j === 4 ? i % 3 : 0, i % 8, i % 5);
    });
  }
  function fit(equip, look) {
    const actor = Art.warrior(-1, -1, equip, true, null, { likeness: look, part: 4 });
    const a = measure(actor);
    const out = [a.position.array.slice(), a.color.array.slice()];
    Art.release(actor);
    return out;
  }
  function moving(equip, look, regalia) {
    const actor = Art.contours.actor(() =>
      Art.warrior(-1, -1, equip, false, null, { likeness: look, regalia }),
    );
    const { hitSurface: surface, worn, buckler, hilt, catchers } = actor.userData;
    ensure(!!actor.userData.expression === !!look?.helm, "unexpected expression rig");
    const sections = worn.filter((p) => p.garment === 4),
      { head } = actor.userData.saddleRig();
    const plume = actor.getObjectByName("sallet-feathers");
    const badge = FrostBastion.prizes.some(([, slot], i) => slot === 4 && (regalia?.badges & (1 << i)));
    ensure(!!plume === (look?.helm !== 2 && !A.profile(equip[4]).skin && !badge), "wrong sallet plume");
    // Only the fan can pivot. The socket and all other fittings must be
    // on the head itself, with a fixed piece first for visor hit tests.
    const movingParts = sections.filter((q) => q.joint !== head);
    ensure(sections[0]?.joint === head && movingParts.length === Number(!!plume), "detached hair or helmet");
    const crimp = new T.Vector3(0, 0.249, -0.024);
    if (plume) {
      const part = movingParts[0];
      ensure(part.joint === plume && plume.parent === head, "plume detached from sallet");
      const finish = surface.geom.attributes.finish;
      for (let j = 0; j < part.p.length; j += 3)
        ensure(finish.getX((part.offset + j) / 3) === -3, "non-feather attached to plume");
    }
    ensure(catchers.length && catchers.every((q) => !sections.includes(q)), "guard captured the face");
    const guards = [],
      swords = [];
    const first = new T.Vector3(),
      now = new T.Vector3();
    let displacement = 0;
    for (let i = 0; i < 7; i++) {
      const u = {
        x: 0,
        z: 0,
        angle: 0,
        walk: i * 0.391,
        swing: i > 1 && i < 6 ? 0.057 * (6 - i) : 0,
        combo: 2,
        cast: 0,
        flash: 0,
        dash: i === 1 ? 0.15 : 0,
        hp: 100,
        max: 100,
      };
      actor.userData.pose(u, 0.25 + i * 0.034);
      actor.updateMatrixWorld(true);
      if (plume) {
        const socket = crimp.clone().applyMatrix4(head.matrixWorld);
        const root = crimp.clone().applyMatrix4(plume.matrixWorld);
        ensure(root.distanceTo(socket) < 1e-8, "plume slipped out of the moving sallet");
      }
      guards.push(...buckler.matrixWorld.elements);
      swords.push(...hilt.matrixWorld.elements);
      if (i === 0) first.setFromMatrixPosition(head.matrixWorld);
      else displacement += now.setFromMatrixPosition(head.matrixWorld).distanceTo(first);
      frames++;
    }
    ensure(displacement > 0.001, "head lost pose");
    const attrs = measure(actor),
      finishes = sections.map((q) => attrs.finish.getX(q.offset / 3));
    const tags = [-1, -2];
    if (look?.helm) {
      ensure(
        tags.every((k) => finishes.includes(k)),
        "no exposed face or hair",
      );
      const local = head.localToWorld(new T.Vector3(0, -0.035, 0.173));
      const angle = new T.Vector3(0, 0, -1).transformDirection(head.matrixWorld);
      const dir = Math.atan2(angle.x, angle.z);
      const point = {
        x: local.x,
        y: local.y,
        z: local.z,
        normal: dir,
        vertical: 0,
        down: -angle.y,
        mass: 1,
        arm: 0,
        material: "plate",
        speed: 1,
      };
      const impact = { source: "test", defender: true, force: 0.68, incoming: {}, gap: true, point };
      const result = FrostFX.surface.resolve(
        { hero: actor, quality: "fast", fx: [], game: new Frost.World(s) },
        impact,
      );
      ensure(
        result.material === "hide" && result.garment === "面部",
        "wrong exposed surface " + JSON.stringify([look, result.material, result.garment]),
      );
      ensure(point.material === "plate", "contact overwrote the physical armour");
    } else ensure(!finishes.includes(-1), "face drawn under closed armour");
    if (look?.helm === 2) {
      // Hairpins and beard rings are real metal. Only armour carries the
      // physical slot stamp and polished finish.
      for (const part of sections) {
        const n = part.p.length / 3;
        for (let i = 0; i < n; i++)
          ensure(!attrs.polish.getX(part.offset / 3 + i), "helmet still worn under hidden mode");
      }
      ensure(
        finishes.every((v) => v < 1.1),
        "helmet plate left under hidden mode",
      );
    }
    if (look?.helm === 1)
      ensure(
        finishes.some((v) => v > 0.5),
        "lost metal open frame",
      );
    const count = attrs.position.count;
    const before = attrs.position.array.slice();
    surface.repose();
    ensure(finite(surface.geom.attributes.position.array), "invalid F3 replay");
    Art.release(actor);
    return { guards, swords, count, before };
  }
  let branches = 0;
  for (const i of A.names[0].keys()) {
    const equip = gear(i, !!i),
      regalia = i === 6 ? { ...s.bastion, badges: 63 } : null;
    const normal = moving(equip, null, regalia);
    const closed = moving(equip, { ...N.base, hair: 4, skin: 7 }, regalia);
    ensure(same(normal.before, closed.before), "closed helmet changed legacy geometry");
    const shell = fit(equip, N.base);
    for (const helm of [1, 2]) {
      const look = { ...hidden, hair: i, beard: i % 6, helm, paint: i };
      const dressed = moving(equip, look, regalia);
      const piece = fit(equip, look);
      ensure(
        shell.every((arr, j) => same(arr, piece[j])),
        "inspection piece inherited a face",
      );
      ensure(
        same(dressed.guards, normal.guards) && same(dressed.swords, normal.swords),
        "face changed a weapon grip on " + A.names[0][i],
      );
      const portrait = Art.warrior(-1, -1, equip, true, null, {
        part: 4,
        portrait: true,
        audition: i === 1 || i === 5,
        likeness: look,
        regalia,
      });
      const a = measure(portrait);
      ensure(a.finish.array.includes(-1), "missing portrait face");
      const span = Art.likeness.frame(portrait.userData.appearance);
      ensure(span.center > 2 && span.height < 1.124, "unexpected portrait view");
      if (i === 1 || i === 5) {
        const start = a.position.array.slice(),
          normals = a.normal.array.slice();
        const use = (rehearsal) => portrait.userData.pose({ rehearsal });
        use(0.319);
        const held = a.position.array.slice();
        ensure(!same(start, held), "no guard pose in the mirror");
        for (const fraction of [0.421, 0.473, 0.528, 0.761]) {
          use(fraction);
          ensure(finite(a.position.array) && finite(a.normal.array), "invalid mirror movement");
          for (let j = 1; j < a.position.array.length; j += 3)
            ensure(a.position.array[j] < span.center + span.height / 2 - 0.016, "clipped moving crest");
        }
        use(0.319);
        ensure(same(held, a.position.array), "inconsistent still preview");
        use(1);
        ensure(same(start, a.position.array) && same(normals, a.normal.array), "mirror did not settle");
      } else ensure(!portrait.userData.pose, "static portrait carries a motion rig");
      if (look.helm !== 2) {
        for (let j = 1; j < a.position.array.length; j += 3) {
          ensure(a.position.array[j] < span.center + span.height / 2 - 0.047, "clipped helm crest");
        }
        ensure(!Object.hasOwn(look, "crown"), "framing data went into the saved appearance");
      }
      Art.release(portrait);
      branches++;
    }
  }
  // Use the real training tape. Seeking repeatedly must restore the face
  // under the selected pose, including the held frame before recoil.
  let seeks = 0,
    dents = 0;
  function strikeHelmet(hero, face, skin, hair) {
    const { hitSurface: surface } = hero.userData;
    const tag = (p) => surface.geom.attributes.finish.getX(p.offset / 3);
    const center = new T.Vector3(0, 0.068, 0.226);
    const local = new T.Vector3(),
      point = new T.Vector3();
    let distance = Infinity;
    let part, match;
    for (const panel of face) {
      if (!(tag(panel) >= 0.5 && tag(panel) < 1.5)) continue;
      for (let i = 0; i < panel.p.length; i += 3) {
        point.fromArray(panel.p, i);
        if (point.distanceTo(center) >= distance) continue;
        distance = point.distanceTo(center);
        local.copy(point);
        part = panel;
        match = panel.offset + i;
      }
    }
    ensure(distance < 0.026, "missing brow guard");
    const before = part.p;
    const joint = part.joint;
    hero.updateMatrixWorld(true);
    const spot = {
      joint,
      part,
      match,
      local,
      world: local.clone().applyMatrix4(joint.matrixWorld),
      surface: new T.Vector3(0, 0, 1).transformDirection(joint.matrixWorld),
    };
    const tool = { speed: 1.42, edge: 1.57, vertical: 0.011, arm: 2, material: "plate" };
    const dent = FrostFX.wear.apply(hero, spot, { source: "test", crit: true }, tool);
    ensure(dent && !same(before, part.p), "guard did not deform");
    const deformed = surface.wear.deformed;
    ensure(!deformed.has(skin) && !deformed.has(hair), "helmet copied over the expression buffers");
    for (const patch of surface.wear.patches)
      for (const i of patch.offsets)
        for (const p of [skin, hair])
          ensure(i < p.offset || i >= p.offset + p.p.length, "helmet scratches on the face");
    dents++;
  }
  function rewind(look) {
    const hero = Art.warrior(-1, -1, s.equip, false, null, { likeness: look });
    const { expression, hitSurface } = hero.userData;
    const face = hero.userData.worn.filter((q) => q.garment === 4);
    const materials = hitSurface.geom.attributes.finish;
    const skin = face.find((q) => materials.getX(q.offset / 3) === -1);
    const hair = face.find((q) => materials.getX(q.offset / 3) === -2);
    const seam = skin.joint.userData.throat;
    const from = skin.offset + seam.offset;
    const stop = from + (seam.cols+1) * (seam.rows+1) * 3;
    const neck = () => hitSurface.geom.attributes.position.array.slice(from, stop);
    if (look.helm === 1) strikeHelmet(hero, face, skin, hair);
    const view = {
      game: { practice: { mode: 0 } },
      hero,
      units: new Map(),
      items: new Map(),
      fx: [],
      light: new T.DirectionalLight(),
      scene: new T.Scene(),
      gl: { shadowMap: {} },
    };
    const base = {
      hp: 100,
      max: 100,
      x: 0,
      z: 0,
      angle: 0,
      walk: 0,
      swing: 0,
      flash: 0,
      dash: 0,
      cast: 0,
      combo: 2,
    };
    const wound = (life) => ({
      reaction: {
        span: 0.213,
        life,
        hit: { defender: true, force: 1.47, side: 0.83, forward: -0.56, yaw: 0.73 },
      },
    });
    const sequence = [
      [1.94, {}],
      [2.195, {}],
      [2.229, {}],
      [2.354, {}],
      [2.542, { swing: 0.157 }],
      [2.948, wound(0.213)],
      [3.022, wound(0.139)],
      [3.104, wound(0.057)],
      [3.334, {}],
    ];
    const snapshots = [];
    const mantle = hero.userData.mantle;
    const trim = mantle.userData.necklace.children.filter((node) => ["Pendant", "Collar chain"].includes(node.name));
    ensure(trim.length === 3, "untracked pendant joints");
    const drape = mantle.children.find((o) => o.userData.inertia).geometry.attributes.position;
    const chain = () =>
      trim.flatMap((node) => [
        ...node.position.toArray(),
        ...node.quaternion.toArray(),
        ...node.scale.toArray(),
      ]);
    const fresh = face.map((q) => [q.p.slice(), q.n.slice()]);
    const still = () => face.every((q, i) => same(q.p, fresh[i][0]) && same(q.n, fresh[i][1]));
    for (const [time, changes] of sequence) {
      view.t = time;
      let before;
      if (changes.reaction?.life === 0.213) {
        expression.pose(base, time);
        before = expression.packed;
      }
      hero.userData.pose({ ...base, ...changes }, time);
      if (before !== undefined) ensure(expression.packed === before, "expression anticipated the hit");
      FrostRewind.record(view);
      snapshots.push({
        mask: expression.packed,
        skin: skin.p.slice(),
        normal: skin.n.slice(),
        neck: neck(),
        brow: hair.p.slice(),
        links: chain(),
        cape: drape.array.slice(),
      });
    }
    const [idle, half, shut, open, attack, contact, struck, recovering, calm] = snapshots;
    ensure(!same(idle.links, struck.links), "stiff chain on impact");
    for (const frame of [idle, open, contact, calm])
      ensure((frame.mask & 255) < 16 && !(frame.mask & 0x800000), "clenching at rest");
    ensure(
      (half.mask & 255) > 40 && (half.mask & 255) < 255 && (shut.mask & 255) === 255,
      "blink did not close",
    );
    ensure(!same(idle.skin, shut.skin), "blink did not reach the skin mesh");
    expression.restore(0);
    ensure(still(), "expression drifted after a hit");
    const rest = skin.p.slice();
    expression.restore(127 << 16);
    let chin = 0;
    for (let k = 0; k < seam.offset; k += 3) {
      if (rest[k + 1] < -0.141 && rest[k + 2] > 0.107)
        chin = Math.max(chin, rest[k + 1] - skin.p[k + 1]);
      if (rest[k + 1] > 0.035)
        ensure(rest[k + 1] === skin.p[k + 1], "breathing moved the forehead");
    }
    ensure(chin > 0.003 && chin < 0.007, "jaw did not follow lower lip " + chin);
    expression.restore(0);
    ensure(still(), "jaw did not reset");
    expression.restore(255);
    ensure(same(hair.p, fresh[face.indexOf(hair)][0]), "blink moved the eyebrows");
    expression.restore(calm.mask);
    ensure(!same(struck.brow, idle.brow) && !same(struck.normal, idle.normal), "no brow or eyelid response");
    ensure(
      (attack.mask & 255) < (recovering.mask & 255) && (recovering.mask & 255) < (struck.mask & 255),
      "impact did not ease",
    );
    expression.pose({ action: { recoil: 0.7 } }, 3.334, 0);
    ensure(
      (expression.packed & 255) > (attack.mask & 255) && (expression.packed & 255) < 255,
      "shield response",
    );
    expression.pose(base, 3.334);
    ensure(same(calm.skin, skin.p) && same(calm.brow, hair.p), "shield response lingered");
    const recording = FrostRewind.open(view);
    ensure(recording?.tape.clips.length === sequence.length, "missing training frames");
    view.frozen = {};
    for (const i of [1, 4, 7, 6, 4, 5, 8, 2, 0, 6]) {
      FrostRewind.seek(view, recording, i);
      const snap = snapshots[i];
      ensure(
        expression.packed === snap.mask &&
          same(snap.skin, skin.p) &&
          same(snap.normal, skin.n) &&
          same(snap.brow, hair.p),
        "wrong expression at " + i,
      );
      ensure(finite(hitSurface.geom.attributes.position.array), "invalid geometry on rewind");
      // Seeking to the last live frame restores the original Float64
      // transforms. Earlier sampled joints are compact Float32 values.
      ensure(
        same(recording.active ? snap.links.map(Math.fround) : snap.links, chain()),
        "wrong pendant pose at " + i,
      );
      ensure(same(snap.cape, drape.array), "wrong cloth at " + i);
      ensure(neck().every((n,j) => Math.abs(n-snap.neck[j]) < 7e-7), "wrong jaw on rewind " + i);
      seeks++;
    }
    FrostRewind.close(view, recording);
    ensure(
      same(calm.skin, skin.p) && same(calm.brow, hair.p) && expression.packed === calm.mask,
      "closing F3 changed the live face",
    );
    ensure(same(calm.links, chain()) && same(calm.cape, drape.array), "closing F3 moved the fittings");
    ensure(same(calm.neck, neck()), "closing F3 moved the collar");
    Art.release(hero);
  }
  for (const eyes of N.labels.eyes.keys()) {
    rewind({
      ...hidden,
      eyes,
      helm: 1 + (eyes % 2),
      face: eyes,
      beard: eyes + 1,
      brow: eyes,
      scar: eyes + 1,
      paint: eyes + 2,
    });
  }

  // Restrict the checks to the head's local vertices. Camera motion
  // and shoulder twists must never be mistaken for facial animation.
  const look = { ...hidden, scar: 6, paint: 2, ink: 3 };
  const hero = Art.warrior(-1, -1, s.equip, false, null, { likeness: look });
  const { hitSurface: surface, expression } = hero.userData;
  const skin = surface.parts.find(
    (p) => p.expression && surface.geom.attributes.finish.getX(p.offset / 3) === -1,
  );
  const neutral = skin.p.slice();
  const original = surface.base.slice();
  const person = { x: 0, z: 0, hp: 100, max: 100 };
  const right = { hp: 24, x: 3, z: 3 };
  const left = { hp: 24, x: -4, z: 4 };
  const bearing = (word) => (word << 4) >> 28;
  const scene = {
    zone: 0,
    time: 0,
    enemies: [left, right, { ...right, x: 0, z: -1 }, { ...left, x: -1, z: 1, hp: 0 }],
    lock: left,
  };
  const snapshot = JSON.stringify([scene, person, look]);
  expression.pose(person, 0.4, 0, scene);
  ensure(bearing(expression.packed) === -7, "lost marked target");
  ensure(snapshot === JSON.stringify([scene, person, look]), "gaze affected simulation state");
  scene.clearSight = (u, q) => q !== left;
  expression.pose(person, 0.4, 0, scene);
  ensure(bearing(expression.packed) === -7, "gaze advanced through hit stop");
  const settled = [];
  for (const hz of [15, 30, 60, 144]) {
    expression.pose(person, 0.4, 0, { ...scene, clearSight: () => true });
    for (let i = 1; i <= hz; i++) expression.pose(person, 0.4 + i / hz, 0, scene);
    settled.push(expression.packed);
  }
  ensure(new Set(settled).size === 1 && bearing(settled[0]) === 7, "uneven or obstructed gaze");
  expression.restore(settled[0] & 0x0f000000);
  const moved = [0, 0];
  for (let k = 0; k < neutral.length; k += 3) {
    const delta = skin.p[k] - neutral[k];
    if (Math.abs(delta) < 1e-7) continue;
    ensure(delta > 0 && Math.abs(neutral[k + 1]) < 0.023, "gaze leaked beyond eyes");
    if (delta > 0.005) moved[+(neutral[k] > 0)]++;
  }
  ensure(Math.min(...moved) > 60, "pupils not moving together");
  expression.pose(person, 0.8);
  const rest = expression.packed;
  ensure(((rest >>> 16) & 127) > 12, "missing inhalation");
  expression.pose(person, 1.94);
  ensure(((expression.packed >>> 16) & 127) < 4, "mouth stayed open on exhale");
  expression.pose({ ...person, hp: 12 }, 0.8);
  const weary = expression.packed;
  ensure((weary & 255) > (rest & 255) && ((weary >>> 16) & 127) > ((rest >>> 16) & 127), "fatigue missing");
  const combatStats = new Frost.World(s).attributes;
  const brace = { spent: FrostBrace.capacity(combatStats), broken: 0 };
  expression.pose(person, 0.8, 0, { zone: 0, art: { brace }, combatStats });
  ensure(expression.packed === weary, "holding a spent shield did not affect breathing");
  const colours = [];
  for (const zone of [1, 2, 3]) {
    expression.pose(person, 1, 0, { zone, time: 42 });
    surface.repose();
    const exposed = surface.base.slice();
    ensure(expression.packed >>> 30 === zone && !same(exposed, original), "weather did not reach face");
    ensure(
      colours.every((rgb) => !same(rgb, exposed)),
      "climates use the same colour",
    );
    for (let i = 0; i < exposed.length; i++) {
      if (original[i] === exposed[i]) continue;
      ensure(i >= skin.offset && i < skin.offset + skin.p.length, "weather recoloured equipment");
    }
    const code = expression.packed;
    expression.restore(0);
    ensure(same(neutral, skin.p) && same(original, surface.base), "weather persisted past reset");
    expression.restore(code);
    ensure(same(exposed, surface.base), "weather failed on a frozen pose");
    colours.push(exposed);
  }
  for (const sample of [{ zone: -1 }, { zone: 2, practice: {} }]) {
    expression.pose(person, 5, 0, { ...sample, time: 100 });
    ensure(same(surface.base, original), "environment crossed into training or town");
  }
  // A still may lift an idle blink. It may not anticipate a reaction,
  // weaken a hit, lose weathering or move any other joint on release.
  expression.pose(person, 2.229, 0, { zone: 2, time: 50 });
  surface.repose();
  const shut = expression.packed;
  const positions = surface.geom.attributes.position.array;
  const closed = positions.slice();
  const reopen = expression.holdBlink(hero.userData);
  ensure((shut & 255) === 255 && !!reopen && (expression.packed & 255) < 16, "closed eyes in photo");
  ensure((shut >>> 8) === (expression.packed >>> 8) && !same(positions, closed), "wrong photo expression");
  reopen();
  ensure(expression.packed === shut && same(positions, closed), "photo changed the live frame");
  const hit = { reaction: { span: 0.213, life: 0.139, hit: { force: 1.47 } } };
  for (const reason of [hit, { fall: 0.62 }]) {
    expression.pose({ ...person, ...reason }, 2.229);
    ensure((expression.packed & 255) === 255 && !expression.holdBlink(hero.userData), "lost reaction");
  }
  Art.release(hero);
  // The portrait camera faces the body along +Z. A manual rotation
  // must work even when motion feedback is off and time stands still.
  const guest = Art.warrior(-1,-1,s.equip,true,null,{likeness:look,pier:true});
  const watch = angle => {
    guest.userData.pose({x:0,z:0,walk:0,swing:0,dash:0,flash:0,angle,atEase:1},0.023);
    return bearing(guest.userData.expression.packed);
  };
  const sweep=[-.287,.327,1.48,-1.38,-.287].map(watch);
  ensure(sweep[0]>2 && sweep[1]<-2 && !sweep[2] && !sweep[3] && sweep[0]===sweep[4], "portrait sightline "+sweep);
  Art.release(guest);
  // Also exercise the actual pier pose. The portrait leans over the
  // planted feet, tucks the chin and looks slightly below the lens.
  const shore = new Frost.World(Frost.initial(0), () => {}, () => .5);
  // Locate the centre of each *rendered* cornea from a lateral
  // glance. Measure in world space to include the tucked chin and
  // shoulder sway. An apparently level local gaze would aim too low.
  function eyeLine(actor) {
    const { expression, hitSurface } = actor.userData;
    const { p, joint } = hitSurface.parts.find(
      (part) => part.expression && hitSurface.geom.attributes.finish.getX(part.offset / 3) === -1,
    );
    expression.restore(0);
    const rest = p.slice();
    expression.restore(7 << 24);
    const centres = [-1, 1].map((side) => {
      const iris = [];
      for (let k = 0; k < p.length; k += 3) {
        if (rest[k] * side > 0 && p[k] - rest[k] > 0.00612) iris.push(k);
      }
      ensure(iris.length > 100, "missing cornea in portrait");
      // A symmetric sampling band keeps the measurement independent
      // of eye size, pigment and the number of vertices in each row.
      const average = (j) => iris.reduce((sum, k) => sum + rest[k + j], 0) / iris.length;
      const x = average(0), y = average(1);
      const score = (k) => Math.hypot(rest[k] - x, rest[k + 1] - y);
      return iris.reduce((best, k) => score(k) < score(best) ? k : best);
    });
    expression.restore(0);
    return () => centres.map((k) => {
      const pivot = new T.Vector3().fromArray(rest, k);
      pivot.z -= 0.0256;
      const ray = new T.Vector3().fromArray(p, k).sub(pivot).transformDirection(joint.matrixWorld);
      const lens = Art.muster.lens;
      const target = new T.Vector3(0, lens.height, lens.radius).sub(joint.localToWorld(pivot)).normalize();
      return {
        dx: Math.atan2(ray.x, ray.z) - Math.atan2(target.x, target.z),
        dy: Math.asin(ray.y) - Math.asin(target.y),
      };
    });
  }
  let sightings = 0;
  for (const preset of FrostWrit.presets) {
    const portrait = { ...preset.look, helm: 2 };
    const arrival = Art.muster.dress(shore, { worn: shore.s.equip, portrait });
    const glance = eyeLine(arrival);
    const relaxed = { x: 0, z: 0, walk: 0, swing: 0, dash: 0, flash: 0, angle: -0.367, atEase: 1, pierRelax: 1 };
    const take = (time, holdBlink = false) => {
      arrival.userData.pose({ ...relaxed, holdBlink }, time);
      return arrival.userData.expression.packed;
    };
    const neutralView = take(0.023);
    const shoulder = arrival.userData.mantle;
    ensure(shoulder.parent.position.y < -0.03 && shoulder.rotation.x > 0.031, "pier weight missing");
    ensure(bearing(neutralView) > 1, "pier gaze " + neutralView);
    for (const angle of [-0.367, -0.225, 0, -0.367]) {
      relaxed.angle = angle;
      take(0.023);
      const sights = glance();
      for (const { dx, dy } of sights) {
        ensure(Math.abs(dx) < 0.048 && dy > -0.077 && dy < -0.014, "staring past portrait lens");
        sightings++;
      }
      ensure(Math.abs(sights[0].dy - sights[1].dy) < 0.013, "divergent eyes");
    }
    ensure(((take(0.917) ^ neutralView) & 0xff0000) !== 0, "silent portrait is not breathing");
    const wink = take(2.231);
    ensure((wink & 255) > 230, "blink missing");
    const rig = arrival.userData;
    const vertices = rig.hitSurface.geom.attributes.position.array;
    const original = vertices.slice();
    const eyes = glance();
    const resume = rig.expression.holdBlink(rig);
    ensure(!!resume && (rig.expression.packed & 255) < 64, "blink in quick postcard");
    ensure(!same(vertices, original), "eyelids remained closed");
    const focused = glance();
    for (let i = 0; i < eyes.length; i++) {
      ensure(eyes[i].dx === focused[i].dx && eyes[i].dy === focused[i].dy, "postcard redirected gaze");
    }
    resume();
    ensure(rig.expression.packed === wink && same(vertices, original), "changed pose after postcard");
    ensure((take(2.495) & 255) < 64, "blink not released");
    ensure((take(2.231, true) & 255) < 64, "blink held on stationary renderer");
    Art.release(arrival);
  }
  return {
    shapes,
    branches,
    frames,
    seeks,
    samples,
    dents,
    moved,
    coveredEyes,
    cornealFaces,
    glances,
    sealedCorners,
    lipChecks,
    sightings,
    napeChecks,
    sweep,
    climates: colours.length,
    maxTriangles: maxes,
  };
}
inspect(likeness, "Verified portrait choices, head contacts and pose parity").catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
