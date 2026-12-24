"use strict";
// Counterweighted spring mortar for the bonded automaton. All distances
// below are in battlefield metres until the mount converts to rig space.
FrostFX.mortar = (() => {
  const { T, Form, pi, tau, alloy, chased, lit } = Art;
  const { Strokes } = FrostFX;
  const B = FrostBrazier;
  const { sin, cos, min, max, hypot, exp, atan2, abs } = Math;
  const { mount } = Art.craft;
  const clamp = (t) => max(0, min(1, t));
  const smooth = (t) => {
    const k = clamp(t);
    return k * k * (3 - 2 * k);
  };
  const gunmetal = alloy(0x3c4453),
    edge = alloy(0xc4beb0),
    black = alloy(0x251e28);
  const brass = chased(0xefad56),
    copper = chased(0xb85233);
  const glow = lit(0xff7624),
    bloom = lit(0xffdf91);
  function install(actor, scale) {
    const rack = new T.Group(),
      hinge = new T.Group();
    actor.add(rack);
    rack.scale.setScalar(1 / scale);
    rack.position.set(0, B.pivot.y / scale, B.pivot.z / scale);
    rack.add(hinge);
    const cradle = new Form(),
      tube = new Form(),
      pawl = new Form();
    const L = B.tube;
    for (const d of [-1, 1]) {
      const x = d * 0.163;
      cradle.sweep(
        gunmetal,
        [
          [x * 1.23, -0.386, -0.118, 0.067],
          [x * 1.24, -0.174, -0.083, 0.039],
          [x, 0, 0, 0.052],
        ],
        10,
      );
      cradle.sweep(
        brass,
        [
          [x * 1.63, -0.367, -0.097, 0.018],
          [x * 1.47, -0.171, -0.075, 0.013],
          [x, 0.011, 0.008, 0.026],
        ],
        8,
      );
      cradle.rod(copper, x, 0, 0, 0.148, 0.042, 0.148, 0, 0, pi * 0.5);
      cradle.hoop(edge, x * 1.14, 0, 0, 0.053, 0.008, 0, pi * 0.5, 0, 16);
      cradle.rod(gunmetal, x * 1.18, 0, 0, 0.066, 0.025, 0.066, 0, 0, pi * 0.5);
      pawl.box(brass, x * 1.27, 0, 0.011, 0.019, 0.018, 0.091);
      pawl.rod(bloom, x * 1.31, 0, 0, 0.021, 0.011, 0.021, 0, 0, pi * 0.5);
      // Visible compression springs on both slide guides.
      const coil = [];
      for (let i = 0; i <= 48; i++) {
        const a = (i * pi) / 6;
        coil.push([d * 0.149 + sin(a) * 0.021, cos(a) * 0.021, -0.117 + i * 0.0059, 0.0056]);
      }
      pawl.sweep(copper, coil, 5);
      pawl.sweep(
        edge,
        [
          [d * 0.149, 0, -0.129, 0.01],
          [d * 0.149, 0, 0.176, 0.01],
        ],
        6,
      );
    }
    tube.turn(
      gunmetal,
      0,
      0,
      0,
      [
        [-0.171, 0.003],
        [-0.164, 0.091],
        [-0.119, 0.117],
        [0.149, 0.118],
        [0.176, 0.12],
        [L - 0.057, 0.12],
        [L - 0.035, 0.142],
        [L, 0.142],
        [L, 0.111],
        [L - 0.148, 0.111],
        [L - 0.148, 0.001],
      ],
      1,
      24,
      pi * 0.5,
    );
    tube.rod(black, 0, 0, L - 0.141, 0.162, 0.012, 0.162, pi * 0.5);
    tube.rod(glow, 0, 0, L - 0.128, 0.116, 0.011, 0.116, pi * 0.5);
    for (const z of [-0.123, -0.068, 0.127, 0.161, 0.284, L - 0.036, L - 0.004]) {
      tube.hoop(z < 0 ? copper : brass, 0, 0, z, z > L - 0.055 ? 0.138 : 0.121, 0.009, 0, 0, 0, 24);
    }
    for (let i = 0; i < 12; i++) {
      const a = (i * tau) / 12,
        x = sin(a),
        y = cos(a);
      tube.sweep(
        i % 3 ? brass : glow,
        [
          [x * 0.119, y * 0.119, -0.067, 0.012],
          [x * 0.125, y * 0.125, 0.076, 0.009],
          [x * 0.12, y * 0.12, 0.158, 0.007],
        ],
        6,
      );
      tube.rock(edge, x * 0.126, y * 0.126, L, 0.011, 0.012, 0.013);
      tube.sweep(
        i % 2 ? brass : copper,
        [
          [x * 0.122, y * 0.122, 0.176, 0.007],
          [x * 0.123, y * 0.123, 0.282, 0.007],
          [x * 0.122, y * 0.122, 0.34, 0.002],
        ],
        5,
      );
    }
    mount(rack, cradle);
    mount(hinge, pawl);
    const bore = mount(hinge, tube);
    const muzzle = new T.Group();
    bore.add(muzzle);
    muzzle.position.z = L;
    actor.userData.launcher = { rack, hinge, bore, muzzle };
    let pitch = 0.32;
    return (t, unit) => {
      const cast = unit?.hunt;
      const a = cast?.aim;
      if (!a) {
        pitch = 0.32;
      } else {
        const cock = smooth(FrostWild.charge(cast) / 0.849);
        const restore = 1 - smooth((cast.active - 0.118) / 0.293);
        pitch = 0.32 + (a.angle - 0.32) * cock * restore;
      }
      const k = cast?.active || 0;
      const compression = k ? sin(k * 34.17) * exp(-k * 16.34) : 0;
      hinge.rotation.x = -pitch - 0.076 * compression;
      bore.position.z = -0.176 * compression;
    };
  }
  // An aiming circle tracks the intended landing only during the windup.
  function reticle() {
    const stroke = new Strokes();
    for (let n = 0; n < 6; n++) {
      stroke.ring(
        1,
        [
          [-0.037, 0xf65b19, 0],
          [-0.012, 0xf59539, 0.49],
          [0, 0xffd386, 0.834],
          [0.011, 0xfa7728, 0],
        ],
        (n * tau) / 6 + 0.029,
        0.932,
      );
    }
    stroke.ring(0.146, [
      [-0.115, 0xff6322, 0],
      [-0.019, 0xf8701f, 0.558],
      [0, 0xffe5a1, 0.836],
      [0.019, 0xff6512, 0],
    ]);
    for (let n = 0; n < 4; n++) {
      const a = (n * pi) / 2;
      stroke.triangle(
        [sin(a - 0.069) * 0.28, 0, cos(a - 0.069) * 0.28],
        [sin(a + 0.069) * 0.28, 0, cos(a + 0.069) * 0.28],
        [sin(a) * 0.212, 0, cos(a) * 0.212],
        0xffbf65,
        0.917,
      );
    }
    return stroke.mesh();
  }
  function load(v, p) {
    const mark = reticle();
    const c = p.craft;
    mark.scale.setScalar(p.stats.radius);
    function update() {
      mark.visible = p.craft === c && !c.released && p === v.game.pet;
      if (!mark.visible) return;
      const u = FrostWild.charge(c);
      mark.position.set(c.end.x, 0.049, c.end.z);
      mark.rotation.y = -1.164 * (1 - u);
      mark.material.opacity = 0.39 + 0.37 * u;
    }
    v.timed(mark, c.max + 0.102, update);
    update();
  }
  function fire(v, s) {
    const group = new T.Group(),
      head = new T.Group(),
      f = new Form();
    const r = B.ball;
    f.rock(glow, 0, 0, 0, 1.86 * r, 1.86 * r, 1.84 * r);
    // An iron basket and a banded pair of incandescent vents.
    for (let i = 0; i < 4; i++) {
      const a = i * pi * 0.25;
      f.hoop(i % 2 ? gunmetal : copper, 0, 0, 0, r - 0.016, 0.016, a, pi * 0.5, 0, 16);
    }
    for (const d of [-1, 1]) {
      f.hoop(brass, 0, 0, d * r * 0.59, r * 0.655, 0.013, 0, 0, 0, 16);
      f.rock(bloom, 0, 0, d * r * 0.728, 0.081, 0.081, 0.048);
    }
    const cage = f.bake();
    head.add(cage, Art.halo(0xff8b39, 0.81, 0.493));
    group.add(head);
    const mark = reticle();
    mark.position.set(s.x, 0.051, s.z);
    mark.scale.setScalar(s.r);
    group.add(mark);
    const flight = new Strokes(),
      slices = 11;
    const profile = [
      [-1, 0xfc320e, 0],
      [-0.372, 0xff4412, 0.27],
      [0, 0xffc975, 0.789],
      [0.372, 0xff4412, 0.27],
      [1, 0xfc320e, 0],
    ];
    for (let j = 0; j < 2; j++) flight.band(slices, profile, () => [0, 0, 0]);
    const trail = flight.mesh();
    trail.frustumCulled = false;
    group.add(trail);
    const pos = trail.geometry.attributes.position;
    const side = new T.Vector3(cos(s.bearing), 0, -sin(s.bearing)),
      up = new T.Vector3();
    group.userData.round = { head, s, trail };
    function tick() {
      group.visible = v.game.pet?.field === s && s.count === 0;
      if (!group.visible) return;
      const age = s.age,
        at = B.point(s, age);
      head.position.copy(at);
      head.rotation.set(-atan2(at.vy, hypot(s.vx, s.vz)), s.bearing, 0, "YXZ");
      cage.rotation.z = 24 * age;
      mark.material.opacity = 0.73 + 0.193 * cos(age * 39);
      for (let i = 0; i <= slices; i++) {
        const f = i / slices,
          c = B.point(s, age - f * min(age, 0.123));
        up.set(c.vx, c.vy, c.vz).cross(side).normalize();
        for (const [j, axis] of [side, up].entries()) {
          const start = ((slices + 1) * j + i) * profile.length;
          for (let k = 0; k < profile.length; k++) {
            const w = 0.098 * (1 - f * f) * profile[k][0];
            pos.setXYZ(start + k, c.x + w * axis.x, c.y + w * axis.y, c.z + w * axis.z);
          }
        }
      }
      pos.needsUpdate = true;
    }
    v.timed(group, s.span + 0.117, tick);
    tick();
  }
  const dust = {
    stone: [0xb6a187, 0x706e77],
    earth: [0xb77c4b, 0x664137],
    ash: [0x777381, 0x565361],
    wood: [0xc2844f, 0x734739],
    deck: [0xb48368, 0x5d3933],
    bronze: [0xfacc81, 0xad6940],
    water: [0xa0deee, 0xe6edff],
    snow: [0xd3ebff, 0xffffff],
    ice: [0x69c4ea, 0xe9ffff],
  };
  function scatter(v, p) {
    if (!v.feedback) return;
    const s = p.field,
      tone = dust[p.material],
      first = p.count === 1;
    const n = v.quality === "fast" ? (first ? 13 : 6) : first ? 26 : 12;
    const wet = p.material === "water" || p.material === "snow" || p.material === "ice";
    const life = 0.741,
      parts = [],
      sample = {},
      piece = new T.Object3D(),
      color = new T.Color();
    const grey = new T.MeshPhongMaterial({
      flatShading: true,
      shininess: wet ? 83 : 23,
      vertexColors: false,
    });
    const chips = new T.InstancedMesh(new T.OctahedronGeometry(1), grey, n);
    chips.frustumCulled = false;
    chips.userData.cindersAt = p.fire;
    for (let i = 0; i < n; i++) {
      const a = i * 2.39996 + p.count * 0.619;
      const k = (i * 0.381966) % 1;
      const w = (0.016 + 0.028 * k) * (first ? 1 : 0.733);
      const r = (0.34 + k * 0.66) * s.gain;
      const speed = (first ? 6 : 4.1) * r;
      const v0 = { dx: sin(a) * speed, dy: (wet ? 2.698 : 1.1) + (i % 7) * 0.34, dz: cos(a) * speed };
      const path = FrostSparks.trace(v.game, { x: p.x, y: 0.075, z: p.z }, v0, life, true);
      const end = path.path.at(-1);
      const landed = path.rest && !end.wall ? end.material : "";
      const quenched = landed === "water" || landed === "snow";
      parts.push({ w, path, a, landed, quenched });
      chips.setColorAt(i, new T.Color(!wet && i % 4 === 0 ? 0xff9428 : tone[i % 2]));
    }
    // A hot splinter that reaches water stops there and sends a
    // short expanding ring from the measured end of its flight.
    const drops = parts.filter((b) => b.landed === "water");
    let ripples;
    if (drops.length) {
      ripples = new T.InstancedMesh(
        new T.RingGeometry(0.884, 1, 18),
        new T.MeshBasicMaterial({
          color: 0xbbe8ff,
          transparent: true,
          opacity: 0.51,
          blending: T.AdditiveBlending,
          side: T.DoubleSide,
          forceSinglePass: true,
          depthWrite: false,
        }),
        drops.length,
      );
      ripples.frustumCulled = false;
      ripples.userData.splashes = true;
      chips.add(ripples);
    }
    function update(u) {
      const t = s.over ? max(s.age - p.fire, u * life) : max(0, s.age - p.fire);
      for (let j = 0; j < n; j++) {
        const { path, w, a, quenched } = parts[j];
        FrostSparks.sample(path, t, sample);
        const shrink = clamp((life - t) * 5.86) * (quenched ? 1 - smooth((t - path.rest.at) / 0.043) : 1);
        const spin = t * (15 + (j % 8));
        piece.rotation.set(spin * 0.61, a + spin * 0.91, a + spin);
        piece.position.set(sample.x, max(w * 1.53, sample.y), sample.z);
        piece.scale.set(w * 0.76, w * 1.51, w * 0.63).multiplyScalar(shrink);
        piece.updateMatrix();
        chips.setMatrixAt(j, piece.matrix);
      }
      chips.instanceMatrix.needsUpdate = true;
      if (ripples) {
        piece.rotation.set(-pi * 0.5, 0, 0);
        for (const [i, b] of drops.entries()) {
          const hit = b.path.rest;
          const k = clamp((t - hit.at) / 0.194);
          const size = k > 0 && k < 1 ? 0.036 + 0.219 * k : 0;
          piece.scale.setScalar(size);
          piece.position.set(hit.x, 0.031, hit.z);
          piece.updateMatrix();
          ripples.setMatrixAt(i, piece.matrix);
          ripples.setColorAt(i, color.setScalar((1 - k) ** 2));
        }
        if (ripples.instanceColor) ripples.instanceColor.needsUpdate = true;
        ripples.instanceMatrix.needsUpdate = true;
      }
    }
    v.timed(chips, life, update);
    update(0);
  }
  function reach(g, s, sx, sz) {
    const at = (r) => ({ x: s.x + r * sx, z: s.z + r * sz });
    const dest = at(s.r);
    const wall = FrostPhysics.obstacle(g, s, dest, 0.119);
    if (wall) return min(s.r, max(0, wall.at - 0.004));
    if (g.delve || FrostPhysics.training(g)) return s.r;
    const clear = (q) => g.combatFloor(q.x, q.z) && (!g.trail || FrostTrail.line(g.trail, s, q));
    if (clear(dest)) return s.r;
    let a = 0,
      b = s.r;
    for (let i = 0; i < 12; i++) {
      const x = (a + b) * 0.5;
      if (clear(at(x))) a = x;
      else b = x;
    }
    return a;
  }
  // Use the same grain as burning cloth, advected behind the moving
  // crest. The position buffer still carries the collision radius.
  function heatSheet(ring, wet) {
    ring.material.dispose();
    ring.geometry.setAttribute("pigment", ring.geometry.attributes.color);
    ring.geometry.deleteAttribute("color");
    ring.material = new T.ShaderMaterial({
      uniforms: {
        grain: { value: FrostFX.cinders.grain() },
        radius: { value: 0 },
        age: { value: 0 },
        power: { value: 1 },
        steam: { value: wet ? 1 : 0 },
      },
      side: T.DoubleSide,
      transparent: true,
      forceSinglePass: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      vertexShader: `
        attribute vec4 pigment;
        varying vec3 q;
        varying vec4 dye;
        void main(){
          q=position;
          dye=pigment;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fragmentShader: `
        uniform float radius,age,power,steam;
        uniform sampler2D grain;
        varying vec3 q;
        varying vec4 dye;
        void main(){
          float distanceFromFront=length(q.xz)-radius;
          vec2 flow=q.xz*.823+vec2(1.,-.327)*(q.y*1.66-age*1.717);
          vec2 a=texture2D(grain,flow).rg;
          vec2 b=texture2D(grain,flow*2.36+vec2(q.y*.75,a.x-age*.466)).rg;
          float w=.653*a.r+.35*b.r;
          float relative=distanceFromFront+(w-.5)*.119;
          float streak=exp(-abs(relative)*35.);
          float tail=1.-smoothstep(.065,.45,-relative);
          float filament=smoothstep(.322,.704,w)*tail;
          float front=1.-smoothstep(.108,.199,relative);
          float foam=mix(.087,.64,steam);
          float alpha=dye.a*power*front*(foam+.942*filament+.891*streak);
          vec3 ember=mix(vec3(.91,.051,.004),dye.rgb,w*.93+.32);
          vec3 fire=ember+streak*vec3(.65,.317,.061);
          vec3 vapor=vec3(.68,.84,.97)*(.328+w)*(.43+.62*tail);
          gl_FragColor=vec4(mix(fire,vapor,steam),alpha);
          #include <colorspace_fragment>
        }`,
    });
    return ring.material.uniforms;
  }
  // Each jet lights once when the front reaches its own patch of floor.
  // It stays behind as the leading edge moves on.
  function jets(ring, columns, p, fast) {
    const n = fast ? 23 : 52;
    const fire = FrostFX.cinders.tongues(n);
    const power = p.count === 1 ? 1 : 0.75;
    const starts = [];
    for (let i = 0; i < n; i++) {
      const id = Math.floor(((i * 0.618034) % 1) * (columns.length - 1));
      const { stop, x, z } = columns[id];
      const u = 0.196 + 0.784 * ((i * 0.41421356) % 1),
        r = u * p.r;
      starts.push({
        x: x * r,
        z: z * r,
        at: u * p.field.duration,
        h: r < stop - 0.083 ? power * (0.247 + 0.35 * ((i * 0.7320508) % 1)) : 0,
      });
    }
    ring.add(fire);
    const uniforms = fire.material.uniforms;
    return (t, fade) => {
      uniforms.heat.value = 0.92 * fade;
      uniforms.clock.value = t + p.count * 0.794;
      const rows = fire.instanceMatrix.array;
      let offset = 0;
      for (const [i, b] of starts.entries()) {
        const f = clamp((t - b.at) / 0.211);
        const high = b.h * smooth(f * 5.4) * (1 - smooth((f - 0.24) / 0.76));
        for (let j = 0; j < 3; j++, offset += 16) {
          rows[offset] = high;
          rows[offset + 5] = i * 1.829 + 7.137 * j;
          rows[offset + 10] = j;
          rows[offset + 12] = b.x;
          rows[offset + 13] = 0;
          rows[offset + 14] = b.z;
        }
      }
      fire.instanceMatrix.needsUpdate = true;
    };
  }
  // Equal-width travelling crests. Clamp the whole cross section to
  // the first obstruction so the glow cannot fill the far side.
  function wave(v, p) {
    const s = p.field,
      wet = p.material === "water" || p.material === "snow",
      bright = p.count === 1;
    const fog = wet ? 0xceeeff : p.material === "ice" ? 0x86ecff : 0xf03e0d;
    const rim = wet ? 0xffdc9d : 0xff982b;
    const profile = [
      [-0.61, fog, 0],
      [-0.236, fog, 0.22],
      [-0.097, rim, 0.38],
      [-0.024, rim, 0.66],
      [0, 0xfff2c1, 0.79],
      [0.084, rim, 0.41],
      [0.236, fog, 0],
    ];
    const lifts = [0.014, 0.084, 0.218, 0.137, 0.054, 0.028, 0.009];
    const stroke = new Strokes(),
      columns = [];
    const fast = v.quality === "fast";
    const N = fast ? 112 : 208;
    stroke.band(N, profile, () => [0, 0, 0]);
    const ring = stroke.mesh();
    ring.position.set(p.x, 0.041, p.z);
    ring.frustumCulled = false;
    ring.userData.pulse = p;
    const pos = ring.geometry.attributes.position;
    for (let j = 0; j <= N; j++) {
      const a = (tau * (j % N)) / N;
      const x = sin(a),
        z = cos(a);
      const stop = reach(v.game, s, x, z);
      columns.push({ x, z, stop, a });
    }
    const haze = heatSheet(ring, wet);
    const wake = wet || v.feedback === 0 ? null : jets(ring, columns, p, fast);
    const life = s.duration + 0.189;
    function update(u) {
      const t = max(0, s.over ? max(u * life, s.age - p.fire) : s.age - p.fire);
      const fade = clamp((life - t) / 0.189);
      ring.visible = fade > 0 && (s.over || v.game.pet?.field === s);
      if (!ring.visible) return;
      const progress = clamp(t / s.duration);
      const front = progress * p.r;
      ring.userData.front = front;
      const power = (bright ? 1 : 0.762) * s.gain;
      haze.age.value = t;
      haze.radius.value = front;
      haze.power.value = fade * (bright ? 0.962 : 0.751);
      wake?.(t, fade);
      for (let j = 0; j <= N; j++) {
        const { x, z, stop, a } = columns[j];
        const curl =
          0.668 + 0.263 * sin(a * 9 - t * 13) + 0.144 * sin(a * 17 + t * 19) + 0.164 * sin(a * 26 - t * 12);
        for (let i = 0; i < profile.length; i++) {
          const d = min(stop, max(0, front + profile[i][0]));
          const h = lifts[i] * power * curl * fade * clamp(1 + stop - front);
          pos.setXYZ(j * profile.length + i, x * d, h, z * d);
        }
      }
      pos.needsUpdate = true;
    }
    v.timed(ring, life, update);
    update(0);
    scatter(v, p);
  }
  return { install, load, fire, wave };
})();
