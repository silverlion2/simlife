"use strict";
// The falcon belongs to the field effect, never to the combatants. The
// whole carry, including loose feathers, can be sampled out of order.
const FrostFlagRelayArt = (() => {
  const { T, Form, lit } = Art;
  const { min, max, sin, cos, PI, hypot, atan2 } = Math;
  const span = 1.428,
    pole = 2.8 * 0.82,
    foot = 0.025;
  const accents = [0xff9950, 0x96eaff, 0xd6a4ff];
  const clip = (x) => min(1, max(0, x));
  function ease(x) {
    const u = clip(x);
    return u * u * (3 - 2 * u);
  }

  // A short swivel sits over the spear point. Keep the bar in the
  // falcon's bearing, at the radius its curved toes can close around.
  function swivel() {
    const form = new Form();
    const brass = lit(0xd18739),
      gold = lit(0xffdf82),
      ivory = lit(0xfff5bd);
    form.beam(brass, [-0.147, 0, 0], [0.147, 0, 0], 0.062, 0.062, true);
    for (const d of [-1, 1]) {
      form.beam(brass, [d * 0.135, 0, 0], [d * 0.032, -0.087, 0], 0.025);
      form.rock(gold, 0.135 * d, 0, 0, 0.079, 0.088, 0.079);
      form.rock(ivory, 0.178 * d, 0.014, 0, 0.051, 0.051, 0.051);
      form.rock(gold, 0.031 * d, -0.076, 0, 0.038, 0.062, 0.063);
    }
    form.rock(ivory, 0, -0.041, 0, 0.067, 0.113, 0.067);
    const group = form.bake();
    group.name = "Standard lifting ring";
    group.scale.setScalar(span);
    group.children[0].material = new T.MeshBasicMaterial({
      vertexColors: true,
      side: T.DoubleSide,
      transparent: true,
      alphaTest: 0.02,
      forceSinglePass: true,
    });
    return group;
  }

  // Feather silhouettes in a single translucent batch. Their birth
  // points come from the flight curve instead of a frame-rate dependent
  // trail buffer. Vanes tilt, catch the school colour, and peel away.
  const plume = [
    [-0.68, 0, 0],
    [-0.25, -0.13, 0],
    [-0.13, -0.29, 0],
    [0, -0.16, 0],
    [0.034, -0.27, 0],
    [0.29, -0.19, 0],
    [0.55, 0, 0],
    [0.19, 0.23, 0],
    [-0.13, 0.18, 0],
    [-0.22, 0.106, 0],
    [-0.116, 0, 0.105],
    [0.206, 0, 0.085],
  ];
  const faces = [
    0, 1, 10, 1, 2, 10, 2, 3, 10, 3, 4, 11, 10, 3, 11, 4, 5, 11, 5, 6, 11, 6, 7, 11, 7, 8, 11, 8, 10, 11, 8,
    9, 10, 9, 0, 10,
  ];
  function feathers(count, color, bird) {
    const tips = bird
      .getObjectsByProperty("name", "Carpometacarpus")
      .map((w) => w.getObjectsByProperty("name", "Primary").at(-1).getObjectByName("Remex tip"));
    const start = count * plume.length,
      steps = count < 10 ? 7 : 11;
    const n = start + tips.length * (steps + 1) * 4;
    const p = new T.Float32BufferAttribute(n * 3, 3).setUsage(T.DynamicDrawUsage);
    const c = new T.Float32BufferAttribute(n * 4, 4).setUsage(T.DynamicDrawUsage);
    const index = [],
      pale = new T.Color(0xfffbd7),
      bronze = new T.Color(0xffaa4a),
      tint = new T.Color(color);
    for (let i = 0; i < count; i++) {
      const j = i * plume.length;
      for (const k of faces) index.push(j + k);
      for (let k = 0; k < plume.length; k++) {
        const a = plume[k][2] ? pale : plume[k][1] < 0 ? bronze : tint;
        c.setXYZW(j + k, a.r, a.g, a.b, 0);
      }
    }
    for (let i = start; i < n; i += 4) {
      // Three vanishing edges meet a single bright thread, so the
      // glint is narrow from overhead and from a low shoulder view.
      for (let k = 1; k <= 3; k++) {
        c.setXYZW(i + k, tint.r, tint.g, tint.b, 0);
        if (((i - start) / 4) % (steps + 1)) index.push(i - 4, i - 4 + k, i + k, i - 4, i + k, i);
      }
    }
    const g = new T.BufferGeometry();
    g.setAttribute("position", p);
    g.setAttribute("color", c);
    g.setIndex(index);
    const m = new T.MeshBasicMaterial({
      transparent: true,
      side: T.DoubleSide,
      depthWrite: false,
      forceSinglePass: true,
      blending: T.AdditiveBlending,
      vertexColors: true,
    });
    const mesh = new T.Mesh(g, m);
    mesh.name = "Loose pinions";
    mesh.frustumCulled = false;
    return { mesh, count, p, c, tips, start, steps, tip: new T.Vector3(), inverse: new T.Matrix4() };
  }
  const beat = (u, free, duration) =>
    0.346 * (u - 0.303) + free + (0.346 / duration - 1) * free * (1 - clip(free / 0.17)) ** 2;
  const climb = (t) => t * t * (15.6 - 7.8 * t) + 0.128 * (1 - Math.exp(-62 * t));
  const stroke = (t) => sin(PI - 0.029 + 17.178 * t + 0.271 * sin(3.23 * t));
  function flightLine(ra, t, duration, speed, fade) {
    const { p, c, tips, start, steps, tip, inverse } = ra.wake;
    const age = min(0.116, t);
    inverse.copy(ra.root.matrixWorld).invert();
    let j = start;
    for (const joint of tips) {
      tip.setFromMatrixPosition(joint.matrixWorld).applyMatrix4(inverse);
      const side = tip.x < ra.bird.position.x ? -1 : 1;
      let origin = 0,
        rise = 0;
      for (let i = 0; i <= steps; i++) {
        const q = i / steps,
          past = t - q * age;
        const u = clip(past / duration),
          free = max(0, past - duration);
        const h = stroke(beat(u, free, duration));
        const y = 1.08 * sin(PI * u) + climb(free) + 0.907 * h;
        if (!i) {
          origin = h;
          rise = y;
        }
        // Sample the stroke analytically, but sew the first point to
        // the real outer remex. Rewind never needs to replay past poses.
        const x = tip.x + side * (0.476 * (origin * origin - h * h) + 0.116 * q);
        const py = tip.y + y - rise;
        const z = tip.z - max(4.4, speed) * q * age;
        const width = (0.076 + 0.054 * q) * (1 - q);
        p.setXYZ(j, x, py, z);
        p.setXYZ(j + 1, x - width, py - width * 0.45, z);
        p.setXYZ(j + 2, x + width, py - width * 0.45, z);
        p.setXYZ(j + 3, x, py + width, z);
        c.setXYZW(j, 1, 0.886, 0.571, fade * (1 - q) * 0.887);
        j += 4;
      }
    }
  }
  function scatter(wake, t, duration, length, turn) {
    const { p, c, count } = wake;
    for (let i = 0; i < count; i++) {
      const birth = 0.043 + ((duration + 0.275) * i) / (count - 1);
      const u = clip(birth / duration),
        free = max(0, birth - duration);
      const d = i % 2 ? 1 : -1,
        age = clip((t - birth) / (0.293 + 0.046 * sin(i * 6.6)));
      const open = sin(PI * age);
      const a = 4.78 * i + d * age * 4.142,
        ca = cos(a),
        sa = sin(a);
      const reach = (free * length) / duration;
      const x = d * (0.301 + 0.341 * sin(1.87 * i) ** 2 + age * 0.493) + turn * free * free * 3.7;
      const z = u * length + reach - 0.256 - 0.673 * age;
      const y =
        foot +
        pole +
        1.08 * sin(PI * u) +
        0.327 +
        free * free * 11 +
        0.158 * cos(i * 5.816) -
        0.336 * age * age +
        0.082 * open;
      const size = (0.287 + 0.076 * sin(i * 3.43)) * open;
      for (let k = 0; k < plume.length; k++) {
        const j = i * plume.length + k,
          [along, across, h] = plume[k];
        const tip = size * along,
          w = size * across;
        p.setXYZ(j, x + w * ca - tip * sa, y + 0.421 * tip + 0.81 * w + h * size, z + tip * ca + w * sa);
        c.setW(j, open * (h ? 1 : 0.76));
      }
    }
    p.needsUpdate = c.needsUpdate = true;
  }
  // Keep the dispatch coloured in the player's livery. A narrow amber
  // rim helps dark primaries stand out against the shore and furnace.
  // Keep the depth test on as the leading edge passes the secondaries.
  function mantle() {
    const mat = new T.MeshPhongMaterial({
      vertexColors: true,
      side: T.DoubleSide,
      transparent: true,
      alphaTest: 0.02,
      forceSinglePass: true,
      specular: 0x383447,
      shininess: 21,
      emissive: 0xffc87e,
    });
    mat.onBeforeCompile = (shader) => {
      shader.vertexShader =
        "attribute float finish; varying vec2 vQuill;\n" +
        shader.vertexShader.replace(
          "#include <begin_vertex>",
          `
          #include <begin_vertex>
          vQuill=vec2(finish, smoothstep(.36,.93,abs(position.x)));
        `
        );
      shader.fragmentShader =
        "varying vec2 vQuill;\n" +
        shader.fragmentShader.replace(
          "#include <opaque_fragment>",
          `
          float edge = pow(1.-clamp(abs(dot(normal,normalize(vViewPosition))),0.,1.),1.51);
          float bronze = step(.5,vQuill.x);
          outgoingLight += diffuseColor.rgb*(.327+.19*bronze);
          outgoingLight += vec3(.745,.458,.138)*(.17+edge)*(.09+vQuill.y+.44*bronze);
          #include <opaque_fragment>
        `
        );
    };
    return mat;
  }

  function create(view, parent) {
    const { roost, flagstaff } = view.game.s;
    const low = view.quality === "fast" || (view.software && view.quality !== "fine");
    const root = new T.Group(),
      bird = FrostFalcon.create({ low, style: roost.style, dye: flagstaff.dye });
    const draw = bird.userData.hitSurface.draw;
    const material = mantle(),
      ring = swivel();
    const wake = feathers(low ? 9 : 15, accents[view.game.moot.standard], bird);
    const light = Art.halo(0xffcb74, 1.19, 0.66);
    draw.material = material;
    draw.receiveShadow = false;
    bird.scale.setScalar(span);
    root.name = "Falcon relay";
    root.visible = false;
    root.add(ring, bird, wake.mesh, light);
    root.traverse((o) => (o.userData.relay = true));
    parent.add(root);
    return { root, bird, ring, wake, light, draw, material, sample: null };
  }

  function restore(ra, sample) {
    const { root, bird, draw, material, ring, wake, light } = ra;
    root.visible = !!sample;
    if (sample === ra.sample) return;
    ra.sample = sample;
    if (!sample) return;
    const { x, z, dx, dz, t, duration, flow } = sample;
    const yaw = atan2(dx, dz),
      length = hypot(dx, dz),
      speed = length / duration;
    const u = clip(t / duration),
      free = max(0, t - duration);
    const turn = dx < 0 ? 1 : -1;
    root.position.set(x, 0, z);
    root.rotation.y = yaw;
    root.updateWorldMatrix(true, false);
    // The pole follows the simulation exactly; only its little swivel
    // follows the damped rebound after the new ground takes the weight.
    const top = foot + pole + 1.08 * sin(PI * u),
      bar = top + 0.043 * span;
    const rebound = sin(free * 30) * Math.exp(-free * 14);
    const tilt = 0.1 * rebound,
      height = pole + 2.8 * 0.042 * rebound;
    const shift = height * sin(tilt);
    ring.position.set(
      -shift * cos(yaw - 0.062),
      bar + height * cos(tilt) - pole,
      length * u - shift * sin(yaw - 0.062)
    );
    ring.visible = free < 0.111;
    ring.children[0].material.opacity = ease(t / 0.035) * (1 - ease(free / 0.111));

    // Dive onto the spindle, drive a loaded downstroke across the arc,
    // flare to place the flag and carry the remaining momentum upwards.
    const left = 1 - clip(t / 0.067),
      approach = left * left;
    const hold = ease(t / 0.045) * (1 - ease((free - 0.009) / 0.066));
    const fly = ease(free / 0.31);
    const release = free - 0.014 * (1 - Math.exp(-free / 0.014));
    const run = 6 * release + ((speed - 6) * (1 - Math.exp(-4 * release))) / 4;
    const peel = turn * free * free * (4.2 + 0.083 * speed);
    // Counter-yaw while bracing against the moving load. Both feet turn
    // with the swivel; neither slides across the metal as the chest rolls.
    const cant = -0.359 * sin(yaw) ** 3 * (0.627 + 0.373 * sin(PI * u));
    const look = cant * (1 - fly) + turn * fly * 0.477;
    ring.rotation.y = cant;
    // Arrest horizontal motion at the grip before the pads touch.
    // On release the hallux must clear the rebounding bar before the
    // bird can resume forward flight, even at the longest throw.
    const clear = ease(free / 0.054);
    bird.position.set(
      (1 - clear) * ring.position.x + clear * peel - 0.029 * span * sin(look),
      bar + 0.316 * span + 0.54 * approach + climb(free),
      ring.position.z +
        clear * (run + shift * sin(yaw - 0.062)) -
        0.029 * span * cos(look) -
        0.682 * left * ease(left)
    );
    bird.rotation.y = look;
    FrostFalcon.pose(bird, {
      time: t,
      beat: beat(u, free, duration) - t,
      grip: hold,
      dive: 0.295 * approach,
      boost: 0.83 - 0.236 * fly,
      bank: turn * (0.177 * sin(PI * u) + 0.621 * fly),
      climb: 0.646 * cos(PI * u) - 1.13 * approach + 0.96 * ease((u - 0.701) / 0.299) + 0.574 * fly,
    });
    draw.material = material;
    const fade = ease(t / 0.076) * (1 - ease((free - 0.239) / 0.368));
    material.opacity = fade;
    material.emissiveIntensity = flow ? 0.043 + 0.41 * (1 - fade) : 0.036;
    bird.visible = fade > 0;
    light.visible = wake.mesh.visible = flow;
    if (flow) {
      light.position.copy(ring.position);
      light.material.opacity =
        0.56 * (1 - ease(t / 0.207)) + 0.317 * ease(free / 0.052) * (1 - ease(free / 0.242));
      flightLine(ra, t, duration, speed, fade);
      scatter(wake, t, duration, length, turn);
    }
  }
  function update(ra, view) {
    const event = view.game.moot?.field?.lift;
    if (!event) return restore(ra, null);
    const { from, to, t, duration } = event;
    const x = from.x,
      z = from.z,
      dx = to.x - x,
      dz = to.z - z,
      flow = view.feedback !== 0;
    const a = ra.sample;
    if (
      a &&
      a.x === x &&
      a.z === z &&
      a.dx === dx &&
      a.dz === dz &&
      a.t === t &&
      a.duration === duration &&
      a.flow === flow
    )
      return;
    restore(ra, Object.freeze({ x, z, dx, dz, t, duration, flow }));
  }
  const snapshot = (ra) => ra.sample;
  return { create, update, snapshot, restore };
})();
