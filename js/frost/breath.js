"use strict";
// Condensation forms just beyond each warm outlet. Samples detach into the
// wind in sea-level coordinates. A turn must not rotate last breath's tail.
Art.breath = (() => {
  const { T } = Art;
  const { exp, sin, cos, PI, max, min, hypot } = Math;
  const states = new WeakMap();
  const count = 20;
  const vec = () => new T.Vector3();
  const smooth = (a, b, x) => {
    const f = min(1, max(0, (x - a) / (b - a)));
    return f * f * (3 - 2 * f);
  };
  function source(stag) {
    return {
      stag,
      at: vec(), axis: vec(), across: vec(),
      last: vec(), forward: vec(), side: vec(),
      samples: Array.from({ length: count }, () => ({ origin: vec(), dir: vec(), due: -1 })),
      cursor: 0, next: 0, active: false, effort: 0,
    };
  }
  function build() {
    const root = new T.Group();
    root.name = "雪岭 · 凝息";
    root.visible = false;
    const geometry = new T.BufferGeometry(), indices = [], corners = [];
    for (let i = 0; i < count * 8; i += 4) {
      corners.push(-1,-1, 1,-1, 1,1, -1,1);
      indices.push(i,i+1,i+2, i,i+2,i+3);
    }
    const position = new T.BufferAttribute(new Float32Array(24 * count), 3).setUsage(T.DynamicDrawUsage);
    const mist = new T.BufferAttribute(new Float32Array(32 * count), 4).setUsage(T.DynamicDrawUsage);
    geometry.setAttribute("position", position);
    geometry.setAttribute("mist", mist);
    geometry.setAttribute("uv", new T.Float32BufferAttribute(corners, 2));
    geometry.setIndex(indices);
    geometry.setDrawRange(0, 0);
    const material = new T.ShaderMaterial({
      uniforms: { mouth: { value: vec() }, muzzle: { value: vec() } },
      transparent: true,
      depthWrite: false,
      vertexShader: `
        attribute vec4 mist;
        uniform vec3 mouth, muzzle;
        varying vec2 st, cheek;
        varying float opacity, eddy;
        void main(){
          vec4 v=modelViewMatrix*vec4(position,1.);
          float c=cos(mist.z), s=sin(mist.z);
          v.xy+=mat2(c,s,-s,c)*(uv*vec2(1.15,.84))*mist.x;
          vec4 face=modelViewMatrix*vec4(mist.w>0.?muzzle:mouth,1.);
          float ratio=projectionMatrix[3][3]==0.?v.z/min(-.01,face.z):1.;
          cheek=(v.xy-face.xy*ratio)/(mist.w>0.?.173:.129);
          // F3 can orbit or change the lens without advancing the scene.
          float span=2.*(projectionMatrix[3][3]==0.?-v.z:1.)/projectionMatrix[1][1];
          opacity=mist.y*(1.-smoothstep(8.,30.,span));
          st=uv;
          eddy=abs(mist.w);
          gl_Position=projectionMatrix*v;
        }
      `,
      fragmentShader: `
        varying vec2 st, cheek;
        varying float opacity, eddy;
        void main(){
          vec2 curl=st+.122*sin(5.*st.yx+vec2(eddy,-eddy))
                      +.057*sin(11.*st.yx+vec2(2.,3.)*eddy);
          float a=max(0.,1.-dot(curl,curl));
          a*=a*(1.-smoothstep(.58,1.,dot(st,st)));
          // Attenuate in front of the face, even from a head-on portrait.
          float clear=mix(.14,1.,smoothstep(.04,1.15,dot(cheek,cheek)));
          gl_FragColor=vec4(.788,.875,.954,a*opacity*clear);
          #include <colorspace_fragment>
        }
      `,
    });
    const mesh = new T.Mesh(geometry, material);
    mesh.frustumCulled = false;
    mesh.raycast = () => {};
    root.add(mesh);
    states.set(root, {
      geometry, position, mist, uniforms: material.uniforms,
      rider: source(false), hart: source(true), time: 0, gait: 0,
    });
    return root;
  }

  function drain(s) {
    if (!s.active) return;
    for (const p of s.samples) p.due = -1;
    s.active = false;
    s.effort = 0;
  }
  function fit(s, actor) {
    if (s.actor === actor) return;
    drain(s);
    s.actor = actor;
    s.head = s.stag ? actor.getObjectByName("枕骨") : actor.userData.saddleRig?.().head;
    if (s.stag) return;
    // Only skin on the skull joint. A crossed blade, a raised gorget and
    // even the beard belong to other surfaces. Bind once per change of kit.
    s.open = !!actor.userData.appearance?.helm;
    s.lip = null;
    if (!s.open || !s.head) return;
    const skin = actor.userData.hitSurface;
    const part = skin?.parts.find(p => p.joint === s.head && p.expression &&
      skin.geom.attributes.finish.getX(p.offset / 3) === -1);
    if (!part) return;
    const points = part.p;
    let score = Infinity;
    for (let k = 0; k < points.length; k += 3) {
      if (points[k+2] < .15) continue;
      const d = Math.abs(points[k]) + 2 * Math.abs(points[k+1] + .101) - points[k+2] * .34;
      if (d < score) {
        s.lip = points;
        s.index = k;
        score = d;
      }
    }
  }
  function locate(s, altitude) {
    const head = s.head;
    head.updateWorldMatrix(true, false);
    const frame = head.matrixWorld;
    // Positions are in the unscaled face form. Each pair of emitters is
    // symmetric about this centre, including the sallet's first two slots.
    if (s.stag) s.at.set(0, -.136, .523);
    else if (!s.open) s.at.set(0, -.112, .24);
    else if (s.lip) s.at.fromArray(s.lip, s.index).z += .004;
    else s.at.set(0, -.101, .177);
    s.at.applyMatrix4(frame);
    s.at.y += altitude;
    s.axis.set(0, s.stag ? -.315 : -.249, 1).transformDirection(frame);
    s.across.setFromMatrixColumn(frame, 0).multiplyScalar(s.stag ? .073 : s.open ? .009 : .039);
  }
  // A quiet exhale follows the downbeat of warrior.js / hart.js. A second
  // shorter pulse grows in between as the animal works or the knight runs.
  function exhale(t) {
    const phase = t - 2 * PI * Math.floor(t / (2 * PI));
    return smooth(0, .53, phase) * (1 - smooth(.74, 2.58, phase));
  }
  function emit(s, q, dt, cold, weather, speed, drive, hz) {
    const animal = s.stag, now = q.time;
    if (s.active && s.last.distanceTo(s.at) > max(.49, dt * 24)) drain(s);
    const fresh = !s.active;
    if (fresh) {
      s.active = true;
      s.next = now;
    }
    const effort = s.effort;
    s.effort += (drive - effort) * (1 - exp(-dt * (drive > effort ? 2.73 : .467)));
    while (s.next <= now + 1e-7) {
      const t = s.next, age = max(0, now - t);
      s.next += 1 / hz;
      const mix = fresh || !dt ? 1 : max(0, 1 - age / dt);
      const work = effort + (s.effort - effort) * mix;
      const beat = (animal ? (q.gait - age) * 2.345 + .419 : (now - age) * 2.48 - 1) - PI * .5;
      const pressure = exhale(beat) + work * exhale(beat + PI);
      if (pressure < .025) continue;
      const p = s.samples[s.cursor], d = s.cursor % 2 ? 1 : -1;
      s.cursor = (s.cursor + 1) % count;
      p.origin.lerpVectors(s.last, s.at, mix)
        .addScaledVector(s.side, d * (1 - mix)).addScaledVector(s.across, d * mix);
      // At a run, the oncoming air parts around both cheeks before it
      // trails back. A straight jet would pass right through the head.
      const rush = smooth(.9, 5.7, speed);
      const split = animal ? 6 + 3 * rush : s.open ? 9 + 35 * rush : 4 + 6 * rush;
      p.dir.lerpVectors(s.forward, s.axis, mix).addScaledVector(s.across, d * split).normalize();
      p.lift = animal ? 1.16 : 1;
      p.eddy = 3.76 * t + 2.72 * s.cursor + (animal ? .33 : .01);
      p.push = (.65 + .48 * pressure + .38 * work) * p.lift;
      p.alpha = cold * (.077 + .031 * work) * pressure * 28 / hz;
      p.vx = fresh ? 0 : q.vx;
      p.vz = fresh ? 0 : q.vz;
      p.wx = weather.windX;
      p.wz = weather.windZ;
      p.t = t;
      p.life = (.596 + .07 * sin(p.eddy)) / (1 + speed * .057);
      p.due = t + p.life;
    }
    s.last.copy(s.at);
    s.forward.copy(s.axis);
    s.side.copy(s.across);
  }
  function project(s, q, x, y, z, n) {
    const focus = (s.stag ? q.uniforms.muzzle : q.uniforms.mouth).value;
    focus.set(s.at.x - x, s.at.y - y, s.at.z - z);
    for (const p of s.samples) {
      if (p.due <= q.time) continue;
      const t = q.time - p.t, u = t / p.life;
      const jet = p.push * (1 - exp(-4.01 * t)) * .384;
      // Carry some of the runner's air, then let it drift independently.
      const carry = (1 - exp(-4.62 * t)) * .202;
      const wind = (t - carry) * .93;
      const a = p.eddy + 3.93 * t;
      const px = p.origin.x + p.dir.x * jet + p.vx * carry + wind * p.wx + sin(a) * u * .067;
      const pz = p.origin.z + p.dir.z * jet + p.vz * carry + wind * p.wz + cos(a) * u * .067;
      const py = p.origin.y + p.dir.y * jet + t * t * .69 + sin(1.72 * a) * u * .043;
      const draw = 1 - smooth(.62, 1.08, hypot(px - s.at.x, pz - s.at.z, py - s.at.y));
      const opacity = p.alpha * smooth(0, .108, u) * (1 - smooth(.125, 1, u)) * draw;
      if (opacity < .0008) continue;
      const radius = p.lift * (.033 + u * (.248 + .029 * cos(a)));
      for (let k = 0; k < 4; k++, n++) {
        q.position.setXYZ(n, px - x, py - y, pz - z);
        q.mist.setXYZW(n, radius, opacity, .5 * a, s.stag ? a : -a);
      }
    }
    return n;
  }
  function step(view, dt) {
    const root = view.breath, q = states.get(root);
    if (!q || view.frozen) return;
    if (!Number.isFinite(dt) || dt < 0) dt = 0;
    const { hero, rangeHart, camera, game } = view, { h, range } = game;
    const ride = range?.ride;
    const mounted = ride?.mix > 0 && rangeHart?.visible;
    const x = h.x, z = h.z;
    const distance = hypot(x - root.position.x, z - root.position.z);
    const now = Number.isFinite(view.t) ? view.t : q.time + dt;
    // A clock cut (photo, replay or resumed tab) must never generate a
    // backlog of samples. Restart both streams at the displayed pose.
    const jump = !q.ready || dt > .19 || distance > max(.5, dt * 19) || now < q.time || now - q.time > .19;
    const turn = Math.abs((ride?.angle ?? 0) - q.angle);
    if (!mounted || jump || !q.mounted || Math.abs(Math.atan2(sin(turn),cos(turn))) > max(.34, dt * 7.5))
      q.gait = 0;
    if (mounted) q.gait += dt;
    q.angle = ride?.angle ?? 0;
    q.mounted = mounted;
    q.time = now;
    q.vx = !dt || jump ? 0 : (x - root.position.x) / dt;
    q.vz = !dt || jump ? 0 : (z - root.position.z) / dt;
    root.position.set(x, 0, z);
    q.ready = true;
    const span = camera?.isPerspectiveCamera
      ? 2 * root.position.distanceTo(camera.position) / camera.projectionMatrix.elements[5]
      : camera?.isOrthographicCamera ? (camera.top - camera.bottom) / camera.zoom : 0;
    const enabled = range && !range.scout && !range.pitch && !range.skiff && !ride?.preview &&
      hero?.visible && !(h.hp <= 0 || h.fall) && view.feedback !== 0 && span < 30;
    const chill = enabled && smooth(.21, .91, FrostWeather.climate(x, z).snow);
    if (jump || !chill) {
      drain(q.rider);
      drain(q.hart);
      root.visible = false;
      q.geometry.setDrawRange(0, 0);
    }
    if (!chill) {
      // A wardrobe change may release the rig while the player is miles
      // from the snow. Do not pin the old actor or its expression buffer.
      if (q.rider.actor && q.rider.actor !== hero)
        q.rider.actor = q.rider.head = q.rider.lip = null;
      return;
    }
    const w = FrostWeather.at(game, true);
    const cold = chill * (.83 + w.snow * .42) * (1 - w.shelter * .85) * (view.feedback === 1 ? .86 : 1);
    const altitude = view.rangeGround?.userData.highlands?.altitude?.(x, z) ?? 0;
    const speed = hypot(q.vx, q.vz);
    const hz = view.quality === "fast" ? 20 : 28;
    let n = 0;
    fit(q.rider, hero);
    if (q.rider.head) {
      locate(q.rider, altitude);
      const work = mounted ? smooth(3, 11, speed) * .39 : max(smooth(.8, 5, speed), h.swing > 0 ? .84 : 0);
      emit(q.rider, q, dt, cold, w, speed, work, hz);
      n = project(q.rider, q, x, altitude, z, n);
    }
    if (mounted && ride.mix > .45) {
      fit(q.hart, rangeHart);
      if (q.hart.head) {
        locate(q.hart, altitude);
        emit(q.hart, q, dt, cold * smooth(.45, .98, ride.mix), w, speed, smooth(1, 8, speed), hz);
        n = project(q.hart, q, x, altitude, z, n);
      }
    } else drain(q.hart);
    root.visible = n > 0;
    q.geometry.setDrawRange(0, n / 4 * 6);
    if (n) q.position.needsUpdate = q.mist.needsUpdate = true;
  }
  return { build, step };
})();
