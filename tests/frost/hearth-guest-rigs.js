"use strict";
// Exercise the original seat meshes and the final, articulated resident
// draw. Works in the same CPU-only browser as the head and clothing rigs.
const inspect = require("./hallmark-rigs");
async function sample() {
  const T = THREE;
  Art.configure(false);
  Art.detail = "fine";
  let where = "";
  function check(ok, what) {
    if (!ok) throw Error(where + " " + what);
  }
  const v = new T.Vector3(), down = new T.Vector3(0, -1, 0);
  const ray = new T.Raycaster();
  const stats = { models: 0, poses: 0, contacts: 0, palms: 0, greetings: 0, seeks: 0, triangles: 0, vertices: 0, blink: 0 };
  // Project the actual hand geometry against the eye box. A greeting
  // used to hide both pupils in three-quarter views despite passing the
  // seat and limb checks. Exercise the centre and either side of the lens.
  stats.clearance = Infinity;
  stats.eyeRays = 0;
  function sightline(eye, pose, eyes, hands, p) {
    const lens = new T.Matrix4(),
      cam = new T.PerspectiveCamera(51, 1, 0.032, 48);
    const center = new T.Vector3(eye.x, eye.y, eye.z),
      focus = center.clone();
    focus.y -= 0.147;
    const box = new T.Box3(),
      up = new T.Vector3(0, 1, 0);
    for (const angle of [0, -0.294, 0.294, -0.501, 0.501]) {
      cam.position
        .set(0.12, eye.y + 0.048, 0.94)
        .sub(center)
        .applyAxisAngle(up, angle)
        .add(center);
      cam.lookAt(focus);
      cam.updateMatrixWorld(true);
      lens.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
      const yaw = Math.atan2(cam.position.x - eye.x, cam.position.z - eye.z);
      for (const t of [0.66, 0.808, 0.903, 1.014, 1.14]) {
        pose(t, yaw, 0.055, 0.612, 1, 0.941, 0.222);
        box.makeEmpty();
        for (const a of eyes)
          for (let j = a.offset; j < a.offset + a.p.length; j += 3)
            box.expandByPoint(v.fromArray(p, j).applyMatrix4(lens));
        for (const a of hands)
          for (let j = a.offset; j < a.offset + a.p.length; j += 3) {
            v.fromArray(p, j).applyMatrix4(lens);
            const x = Math.max(0, box.min.x - v.x, v.x - box.max.x);
            const y = Math.max(0, box.min.y - v.y, v.y - box.max.y);
            stats.clearance = Math.min(stats.clearance, Math.sqrt(x * x + y * y));
          }
      }
      check(stats.clearance > 0.025, "palm blocks the eyes at " + angle);
    }
  }
  // Measure both cushions on the bench. Moving a seam or changing the
  // depth of a real cushion must also invalidate the corresponding rig.
  const contact = {};
  for (const kind of [1, 2, 14]) {
    const seat = Art.furnishings.build(kind);
    seat.updateMatrixWorld(true);
    const tops = [];
    for (const x of kind === 14 ? [-0.344, 0.344] : [0]) {
      for (const dx of [-0.069, 0.069]) {
        ray.set(v.set(x + dx, 0.612, 0), down);
        const hits = ray.intersectObject(seat, true);
        check(hits.length && hits[0].point.y > 0.45, "missing upholstery " + kind);
        tops.push(hits[0].point.y);
      }
    }
    contact[kind] = tops;
    Art.release(seat);
  }
  const faces = new Set();
  for (let i = 0; i < 6; i++) {
    const cloth = new Set();
    for (const kind of [1, 2, 14]) {
      where = "resident " + i + " seat " + kind;
      Art.configure(kind === 2);
      Art.detail = kind === 2 ? "auto" : "fine";
      const g = Art.hearthGuest.create(i, (i + (kind === 14 ? 3 : kind)) % 6, kind);
      const { pose, eye, hitSurface: surface } = g.userData;
      const { parts, draw, geom } = surface;
      const { position, normal, color } = geom.attributes;
      const p = position.array;
      const group = name => [...new Set(parts.filter(a => a.joint.name === name).map(a => a.joint))];
      const head = g.getObjectByName("resident-head"), eyes = g.getObjectByName("resident-eyes");
      const chin = g.getObjectByName("resident-chin"), brows = g.getObjectByName("resident-brows");
      const hands = group("seated-hand"), sleeves = group("seated-sleeve"), cuffs = group("seated-cuff");
      check(g.isGroup && hands.length === 2 && sleeves.length === 2 && cuffs.length === 2, "missing limbs");
      const meshes = [];
      g.traverse(o => { if (o.isMesh) meshes.push(o); });
      check(meshes.length === 1 && meshes[0] === draw && draw.castShadow && draw.receiveShadow, "draws");
      stats.vertices = Math.max(stats.vertices, position.count);
      stats.triangles = Math.max(stats.triangles, geom.index.count / 3);
      stats.models++;
      check(position.count < 55000 && geom.index.count <= 80000 * 3, "mesh budget");
      check(normal.array.every(Number.isFinite) && color.array.every(Number.isFinite), "invalid attributes");
      const fixed = parts.filter(a => ["seated-boot", "seated-hips", "seated-leg", "seated-apron"].includes(a.joint.name));
      const still = p.slice();
      const bottom = joint => {
        let y = Infinity;
        for (const a of fixed) if (a.joint === joint)
          for (let j = a.offset + 1; j < a.offset + a.p.length; j += 3) y = Math.min(y, p[j]);
        return y;
      };
      const h = bottom(g.getObjectByName("seated-hips"));
      for (const y of contact[kind]) {
        check(h <= y + 0.001 && h >= y - 0.01, "cushion " + y + " hip " + h);
        stats.contacts++;
      }
      const feet = group("seated-boot");
      check(feet.length === 2 && feet.every(foot => Math.abs(bottom(foot)) < 1e-6), "unplanted boot");
      check(eye.y > 1.18 && eye.y < 1.3 && Math.abs(eye.x) < 0.02, "camera height");
      const box = new T.Box3();
      let clothSum = 0;
      for (const a of parts) {
        if (a.joint === eyes)
          for (let j = a.offset; j < a.offset + a.p.length; j += 3) box.expandByPoint(v.fromArray(p, j));
        if (a.joint.name === "seated-coat")
          for (let j = a.offset; j < a.offset + a.p.length; j += 3) clothSum += color.array[j] + 0.253 * color.array[j + 1] + 0.484 * color.array[j + 2];
      }
      check(box.getCenter(v).distanceTo(eye) < 0.013, "pupil midpoint");
      faces.add(parts.filter(a => a.joint === head).reduce((n, a) => n + a.p.length, 0));
      cloth.add(clothSum.toFixed(1));
      // Restrict the ray to the original leg triangles from the combined
      // draw, so a sleeve, the other hand or the apron cannot hide a gap.
      const legs = new T.BufferGeometry(), indices = [];
      for (const a of parts)
        if (a.joint.name === "seated-leg")
          indices.push(...geom.index.array.subarray(a.indexStart, a.indexStart + a.indexCount));
      legs.setAttribute("position", position);
      legs.setIndex(indices);
      const target = new T.Mesh(legs, new T.MeshBasicMaterial({ side: T.DoubleSide }));
      for (const hand of hands) {
        const d = Math.sign(hand.position.x);
        for (const at of [[0, -0.021, 0.009], [-0.012 * d, -0.02, 0.155]]) {
          v.fromArray(at).applyMatrix4(hand.matrixWorld);
          const y = v.y;
          v.y = 1.2;
          ray.set(v, down);
          const hit = ray.intersectObject(target, false)[0];
          check(hit && Math.abs(y - hit.point.y) < 0.012, "palm above the thigh");
          stats.palms++;
        }
      }
      legs.dispose();
      target.material.dispose();
      // Measure in local space. Moving the palm as a rigid block
      // would change the world bounds while leaving the knuckles still.
      const fingers = parts.filter((part) => hands.includes(part.joint));
      const pads = fingers.map((part) => part.p.slice());
      const glances = parts.filter((part) => part.joint === eyes);
      const floor = glances.map((part) => part.p.slice());
      // Cast a ray at the centre of each eye, through the final single
      // draw. The ray must hit the moving lid first during a blink.
      function visible(open) {
        const into = new T.Vector3(0, 0, -1).transformDirection(head.matrixWorld);
        for (const side of [-1, 1]) {
          box.makeEmpty();
          for (const a of glances)
            for (let j = 0; j < a.p.length; j += 3)
              if (side * a.p[j] > 0) box.expandByPoint(v.fromArray(a.p, j));
          box.getCenter(v).applyMatrix4(eyes.matrixWorld).addScaledVector(into, -0.12);
          ray.set(v, into);
          const hit = ray.intersectObject(draw, false)[0];
          check(hit && hit.face, "empty eye socket");
          const k = hit.face.a * 3;
          const shown = glances.some((a) => k >= a.offset && k < a.offset + a.p.length);
          check(shown === open, "visible pupil " + [open, side, eyes.scale.y]);
          stats.eyeRays++;
        }
      }
      visible(true);
      const rib = head.parent.scale.z;
      pose(1.47, 0, 0.5, 0, 1, 0);
      let spread = 0,
        vertical = 0;
      for (const [j, a] of fingers.entries()) {
        for (let k = 0; k < a.p.length; k++) spread = Math.max(spread, Math.abs(a.p[k] - pads[j][k]));
      }
      for (const [j, a] of glances.entries()) {
        for (let k = 1; k < a.p.length; k += 3) vertical = Math.max(vertical, Math.abs(a.p[k] - floor[j][k]));
      }
      check(spread > 0.006 && spread < 0.031, "rigid fingers " + spread);
      check(vertical > 0.00008 && vertical < 0.002, "pupils do not pitch " + vertical);
      pose(3.21, 0, 0, 0, 0, 0);
      check(
        fingers.every((part, j) => part.p.every((value, k) => value === pads[j][k])),
        "hand reset drift",
      );
      check(Math.abs(head.parent.scale.z - rib) > 1e-6, "static breathing");
      const joints = hands.map((hand, j) => ({
        hand, cuff: cuffs[j], sleeve: sleeves[j], rest: hand.position.clone(),
        upper: sleeves[j].position.distanceTo(cuffs[j].position),
        lower: cuffs[j].position.distanceTo(hand.position),
      }));
      let waved = false;
      for (let k = 0; k < 72; k++) {
        const yaw = k % 3 === 0 ? -1.1 : k % 3 === 1 ? 1.1 : 0;
        const pitch = (Math.floor(k / 3) % 3 - 1) * 0.5;
        const wave = Math.floor(k / 9) % 4 / 3;
        const voice = k < 36 ? 0 : 1;
        pose(0.187 * k, yaw, pitch, voice, wave);
        stats.poses++;
        v.set(0, 0, 1).transformDirection(head.matrixWorld);
        check(!yaw || v.x * Math.sign(yaw) > 0.614, "horizontal gaze");
        check(!pitch || v.y * Math.sign(pitch) > 0.23, "vertical gaze");
        check(geom.attributes.position.array === p && surface.draw === draw, "allocated pose");
        for (const { hand, sleeve, cuff, upper, lower, rest } of joints) {
          check(Math.abs(sleeve.position.distanceTo(cuff.position) - upper) < 1e-6, "upper arm stretch");
          check(Math.abs(cuff.position.distanceTo(hand.position) - lower) < 1e-6, "forearm stretch");
          if (!wave && !voice) check(hand.position.distanceTo(rest) < 1e-7, "sliding on knee");
          if (wave === 1 && hand.position.y > rest.y + 0.3) waved = true;
        }
        let inside = true;
        for (let j = 0; j < p.length; j += 3) {
          const x = Math.abs(p[j]), y = p[j + 1], z = p[j + 2];
          if (!(x < 0.40 && y >= -1e-7 && y < 1.53 && z >= -0.30 && z <= 0.82)
            || (y > 0.70 && z > 0.71) || (z > 0.44 && x > 0.29)
            || (kind === 14 && y < 0.69 && x > 0.291)
            || (kind === 1 && y < 1.18 && z < -0.167)) {
            inside = false;
            break;
          }
        }
        check(inside, "outside seat at pose " + k);
        if (!(k % 12))
          for (const a of fixed)
            for (let j = a.offset; j < a.offset + a.p.length; j++)
              check(still[j] === p[j], "weight moved off seat");
      }
      check(waved, "missing hand greeting");
      // Progressive rotation through the vertical at maximum gaze.
      // A shortest-arc rotation from straight down made the cuff snap.
      if (kind === 1) {
        sightline(eye, pose, glances, fingers, p);
        const before = cuffs.map(a => a.quaternion.clone());
        for (const yaw of [-1.1, 1.1]) {
          for (let k = 0; k < 120; k++) {
            const t = k / 60;
            const wave = 0.5 - 0.5 * Math.cos(2 * Math.PI * t);
            pose(3.04 + t, yaw, 0.1, 0, wave);
            for (const [j, cuff] of cuffs.entries()) {
              if (k) check(before[j].angleTo(cuff.quaternion) < 0.2, "cuff twist");
              before[j].copy(cuff.quaternion);
            }
            stats.greetings++;
          }
        }
      }
      pose(0.543, 0, 0, 0, 0, 0);
      const idleBrow = brows.position.y;
      pose(0.543, 0, 0, 1, 0, 0);
      check(chin.position.y < -0.004 && brows.position.y > idleBrow, "silent head");
      for (const { hand, rest } of joints)
        check(hand.position.distanceTo(rest) < 1e-7, "wrists following individual syllables");
      let closed = false;
      for (let step = 0; step < 168; step++) {
        pose(step / 24);
        if (eyes.scale.y < 0.21) {
          if (!closed) visible(false);
          closed = true;
          // A cropped iris should stay rounded until hidden. Scaling
          // the entire eyeball flat also passes an open/close test.
          const span = (points) => {
            let low = Infinity,
              high = -Infinity;
            for (let k = 1; k < points.length; k += 3) {
              low = Math.min(low, points[k]);
              high = Math.max(high, points[k]);
            }
            return high - low;
          };
          for (const [j, a] of glances.entries()) {
            const ratio = (eyes.scale.y * span(a.p)) / span(floor[j]);
            check(ratio > 0.8 && ratio < 1.025, "pinched eye " + ratio);
          }
        } else if (closed && eyes.scale.y > 0.98) {
          stats.blink++;
          break;
        }
      }
      const args = [3.671, -0.68, -0.31, 0.566, 0.33, 0.67, -0.41, 0.87];
      pose(...args);
      const held = p.slice();
      for (const hz of [24, 60, 120]) {
        for (let j = 5; j > 0; j--) pose(args[0] - j / hz, 0.53, 0.1, 0.2, 1);
        pose(...args);
        check(p.every((n, k) => n === held[k]), "frame dependent at " + hz);
        stats.seeks++;
      }
      pose(6395.221, 1.1, 0.5, 1, 1);
      pose(...args);
      pose(...args);
      check(p.every((n, k) => n === held[k]), "seek / pause drift");
      let released = 0;
      geom.addEventListener("dispose", () => released++);
      Art.release(g);
      check(released === 1, "dispose");
    }
    check(cloth.size === 3, "dye not applied");
  }
  // Read the actual scene clock. Sample on each side of the joins:
  // a held vowel should blend, but a bilabial needs lip contact.
  function conversation() {
    const state = { scene: new T.Scene(), time: 0, t: { c: 2 }, dialogue: true };
    Art.hearthScene.welcome(state, { id: 1 }, { x: 0, z: 0, r: 0, kind: 1 });
    const guest = state.guest,
      body = guest.body;
    const mouth = body.getObjectByName("resident-mouth"),
      chin = body.getObjectByName("resident-chin");
    const camera = new T.PerspectiveCamera(51, 1.5, 0.032, 48);
    Art.hearthScene.camera(state, camera, 1536, 960, true);
    const words = "不一米，木头。";
    Art.hearthScene.say(state, words);
    const seconds = (ch) => ("，。".includes(ch) ? 0.38 : 0.121 + (ch.charCodeAt(0) % 7) * 0.011);
    const elapsed = Array.from(words, seconds).reduce((a, b) => a + b, 0);
    check(Math.abs(guest.speech.end - 0.15 - elapsed) < 1e-10, "speech clock changed");
    function at(age) {
      state.time = 0.15 + age;
      Art.hearthScene.pose(state, true, camera);
      return { open: -chin.position.y, width: mouth.scale.x };
    }
    const first = seconds("不"),
      second = first + seconds("一"),
      rest = second + seconds("米");
    const round = at(first * 0.61),
      spread = at(first + seconds("一") * 0.46);
    check(round.width < 0.96 && spread.width > 1.04, "vowels have identical shape");
    const enter = at(first - 0.0001),
      exit = at(first + 0.0001);
    check(
      Math.abs(enter.width - exit.width) < 0.00005 && Math.abs(enter.open - exit.open) < 0.00001,
      "lip snap between syllables",
    );
    check(at(second).open < 0.00018 && at(second + 0.002).open < 0.00018, "lips do not meet");
    check(at(rest + 0.14).open < 0.00018 && at(rest + 0.35).open < 0.00018, "missing punctuation rest");
    at(rest + 0.084);
    const head = body.getObjectByName("resident-head");
    const eyes = body.getObjectByName("resident-eyes");
    const chest = head.parent.scale.z;
    check(eyes.scale.y < 0.97 && eyes.scale.y > 0.84, "missing punctuation beat");
    body.userData.pose(state.time, guest.yaw, guest.pitch, 0, 0, guest.expression);
    check(chest - head.parent.scale.z > 0.002, "no breath between phrases");
    let before = 0,
      velocity = 0,
      worst = 0;
    for (let j = 0; j <= Math.ceil((elapsed + 0.15) * 120); j++) {
      const current = at(j / 120).open;
      const speed = current - before;
      worst = Math.max(worst, Math.abs(speed - velocity));
      before = current;
      velocity = speed;
    }
    check(worst < 0.001, "jaw discontinuity " + worst);
    stats.peakJawStepChange = worst;
    const held = guest.body.userData.hitSurface.geom.attributes.position.array;
    const still = held.slice();
    Art.hearthScene.pose(state, true, camera);
    check(
      held.every((n, j) => n === still[j]),
      "paused speech drift",
    );
    // Turn the page mid-syllable and verify continuity through the
    // lead-in. Never start a fresh line by snapping the jaw shut.
    const heldWord = at(first * 0.57);
    Art.hearthScene.say(state, "往年这时候，海上有雾。");
    const captured = state.time;
    Art.hearthScene.pose(state, true, camera);
    check(
      heldWord.open > 0.001 &&
        Math.abs(heldWord.open + chin.position.y) < 1e-8 &&
        Math.abs(heldWord.width - mouth.scale.x) < 1e-8,
      "page turn lost the last vowel",
    );
    state.time = captured + 0.124;
    Art.hearthScene.pose(state, true, camera);
    check(
      Math.abs(chin.position.y) < 0.00019 && Math.abs(mouth.scale.x - 1) < 0.001,
      "page turn did not settle",
    );
    Art.hearthScene.welcome(state, null, null);
  }
  conversation();
  check(faces.size === 6, "shared face");
  check(stats.blink === stats.models, "missed blink");
  return stats;
}
inspect(sample, "Verified six seated residents, furniture contact and conversation").catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
