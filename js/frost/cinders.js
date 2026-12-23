"use strict";
// The heat field follows vertex identities on the contact mesh. A wrist
// that turns over must carry the same hot studs and scorched leather.
FrostFX.cinders = (() => {
  const { T, random } = Art;
  const { sin, cos, min, max, abs, sqrt } = Math;
  const V = () => new T.Vector3();
  const sat = (x) => max(0, min(1, x));
  const smooth = (x) => sat(x) ** 2 * (3 - 2 * sat(x));
  const at = V(),
    here = V();
  let mist;
  // Periodic noise, shared by the hot jets, rising sparks and condensation.
  function grain() {
    if (mist) return mist;
    const rng = random(5015),
      n = 128;
    const data = new Uint8Array(n * n * 2);
    for (let cell = 4; cell <= 64; cell *= 2) {
      const keys = Array.from({ length: cell * cell }, () => rng());
      const draw = (x, y) => keys[(x % cell) + cell * (y % cell)];
      const weight = cell === 4 ? 86 : cell === 8 ? 67 : cell === 16 ? 51 : cell === 32 ? 31 : 20;
      for (let y = 0; y < n; y++)
        for (let x = 0; x < n; x++) {
          const u = (x * cell) / n,
            v = (y * cell) / n,
            a = u | 0,
            b = v | 0;
          const s = smooth(u - a),
            t = smooth(v - b);
          const top = draw(a, b) * (1 - s) + draw(a + 1, b) * s;
          const bottom = draw(a, b + 1) * (1 - s) + draw(a + 1, b + 1) * s;
          data[(x + y * n) * 2] += weight * (top + (bottom - top) * t);
        }
    }
    for (let i = 1; i < data.length; i += 2) data[i] = rng() * 255;
    mist = new T.DataTexture(data, n, n, T.RGFormat);
    mist.wrapS = mist.wrapT = T.RepeatWrapping;
    mist.magFilter = mist.minFilter = T.LinearFilter;
    mist.needsUpdate = true;
    return mist;
  }
  function field(actor, profile, fast) {
    const surface = actor.userData.hitSurface;
    const { position, finish } = surface.geom.attributes;
    const heat = new Float32Array(position.count);
    const scale = max(0.12, actor.scale.y);
    const chest = profile[2] / scale;
    const r = profile[4] / scale;
    const sides = fast ? 7 : 13;
    const bands = Array.from({ length: sides * 2 }, () => ({ v: 0, i: -1 }));
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i),
        y = position.getY(i),
        z = position.getZ(i);
      const dx = x / r,
        dz = z / r,
        dy = (y - chest) / chest;
      const within = sat(2.52 - 1.24 * (dx * dx + dz * dz)) * sat(1.57 - abs(dy + 0.066) * 2.51);
      if (!within) continue;
      const mat = finish.getX(i);
      if (mat === 2) continue;
      const copper = mat > 0.5 && mat < 1.5;
      const patch =
        0.52 +
        0.201 * sin(16 * x + cos(13 * y) * 2.5) +
        0.141 * cos(18 * z + 29 * y) +
        0.103 * sin(47 * y + 15 * x);
      const score = within * patch;
      heat[i] = copper ? score : -score;
      const azimuth = (Math.atan2(x, z) + Math.PI) / Art.tau;
      const row = bands[min(sides - 1, Math.floor(azimuth * sides)) + (dy < -0.08 ? sides : 0)];
      const value = score * (0.48 + sqrt(dx * dx + dz * dz)) * (copper ? 1.11 : 1);
      if (value > row.v) {
        row.v = value;
        row.i = i;
      }
    }
    return { values: heat, pins: bands.filter((q) => q.i !== -1) };
  }
  // Each seed has one small flame and two sparks. Build one instanced
  // strip per actor. The cloth never has to share an animated texture
  // coordinate with the blade, polished plates or skin below it.
  function tongues(n) {
    const mat = new T.ShaderMaterial({
      uniforms: { clock: { value: 0 }, heat: { value: 0 }, draft: { value: V() }, grain: { value: grain() } },
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      side: T.DoubleSide,
      forceSinglePass: true,
      vertexShader: `
        varying vec2 p;
        varying float seed,flare,phase;
        uniform float clock,heat;
        uniform vec3 draft;
        void main(){
          seed=instanceMatrix[1][1];
          flare=instanceMatrix[2][2];
          vec3 origin=(modelMatrix*vec4(instanceMatrix[3].xyz,1.)).xyz;
          float t=fract(clock*(.92+.19*sin(seed))+seed);
          float size=instanceMatrix[0][0];
          float f=.77+.15*sin(clock*12.83+seed)+.08*sin(clock*8.19+seed*2.);
          vec3 lift=mat3(viewMatrix)*(vec3(0.,1.,0.)+draft*.38);
          lift.y=max(.42,lift.y);
          vec4 place=viewMatrix*vec4(origin,1.);
          phase=t;
          p=uv;
          if(flare<.5){
            place.xyz+=size*(.34+.66*heat)*(lift*vec3(1.,1.,.47)*(uv.y-.122)*f+
                    vec3((uv.x-.5)*.77,0.,0.));
          }else{
            place.xyz+=size*t*(lift*1.65+vec3(.48*sin(seed+3.8*t),.44*cos(seed),.28*sin(seed)));
            place.xy+=position.xy*size*vec2(.057,.154);
          }
          gl_Position=projectionMatrix*place;
        }`,
      fragmentShader: `
        uniform sampler2D grain;
        uniform float clock,heat;
        varying vec2 p;
        varying float seed,flare,phase;
        void main(){
          vec2 q=p-vec2(.5,.46);
          if(flare>.5){
            float s=max(0.,1.-2.19*length(q));
            gl_FragColor=vec4(vec3(1.18,.37,.029)+vec3(.0,.62,.43)*s,
                      s*s*.971*heat*(1.-phase)*smoothstep(.0,.19,phase));
          }else{
            float by=p.y;
            vec2 flow=vec2(p.x*.34+seed,p.y*.63-clock*.57+seed*.372);
            float a=texture2D(grain,flow).x;
            float b=texture2D(grain,flow*2.17+vec2(seed,-clock*.16)).x;
            float curl=by*(.14*sin(clock*11.+seed+by*6.)+a*.55-.26);
            float width=abs(q.x+curl);
            float plume=.501+a*.641+b*.419-width*2.54-by*.993;
            float edge=smoothstep(.041,.428,plume);
            float inner=smoothstep(.37,.834,plume)*(1.-by);
            float fade=smoothstep(0.,.135,p.y)*(1.-smoothstep(.61,1.,p.y))*(1.-smoothstep(.29,.49,abs(q.x)));
            vec3 hue=mix(vec3(1.,.054,.004),vec3(1.27,.401,.026),edge);
            hue=mix(hue,vec3(1.51,1.,.326),inner);
            gl_FragColor=vec4(hue,fade*heat*(edge*.71+inner*.42));
          }
          #include <colorspace_fragment>
        }`,
    });
    const result = new T.InstancedMesh(new T.PlaneGeometry(1, 1), mat, n * 3);
    result.frustumCulled = false;
    result.name = "Cinders";
    result.renderOrder = 5;
    result.instanceMatrix.setUsage(T.DynamicDrawUsage);
    result.raycast = () => {};
    return result;
  }
  function remove(actor) {
    const t = actor.userData.cinders;
    if (t) {
      if (t.jets) Art.release(t.jets);
      actor.userData.cinders = null;
    }
  }
  function sample(view, e) {
    const wet = FrostTemper.dew(view.game, e);
    if (wet) return -smooth(wet / 0.65);
    if (e.shield || e.hp <= 0) return 0;
    const fire = FrostTemper.hot(view.game, e);
    const burn = e.scorch ? e.scorch.left - 1 + e.scorch.t : 0;
    return smooth(max(fire, burn) / 0.642) * (burn > 0 ? 1 : 0.81);
  }
  function prepare(view, actor, e) {
    const t = actor.userData.cinders;
    if (!t) return;
    const q = sample(view, e);
    if (!q) return remove(actor);
    const grain = view.quality === "fast" ? 9 : 24;
    t.strength = Math.round(q * grain) / grain;
    if (q < 0 && t.jets) {
      Art.release(t.jets);
      t.jets = null;
    }
  }
  function attach(view, actor, e) {
    const rig = actor.userData,
      s = rig.hitSurface;
    if (!s) return;
    let t = rig.cinders;
    if (!t) {
      const initial = sample(view, e);
      if (!initial) return;
      const p = FrostPhysics.profile(view.game, e);
      const data = field(actor, p, view.quality === "fast");
      t = rig.cinders = {
        strength: initial,
        field: data.values,
        pins: data.pins,
        jets: null,
        radius: min(1.24, p[4]),
        x: e.x,
        z: e.z,
        age: view.t,
        drift: V(),
      };
      // The heat field needs the current pose to select its pins. Apply
      // its first tint now so the lights and jets ignite on the same draw.
      s.repose(t);
    }
    if (t.strength <= 0 || !t.pins.length) return;
    if (!t.jets) {
      t.jets = tongues(t.pins.length);
      actor.add(t.jets);
    }
    const jet = t.jets,
      shader = jet.material.uniforms;
    const dt = view.t - t.age;
    if (dt > 0.0001) {
      here
        .set(t.x - e.x, 0, t.z - e.z)
        .multiplyScalar(0.194 / dt)
        .clampLength(0, 1.2);
      t.drift.lerp(here, 1 - Math.exp(-9.14 * dt));
      t.x = e.x;
      t.z = e.z;
      t.age = view.t;
    }
    shader.draft.value.copy(t.drift);
    shader.clock.value = view.t;
    shader.heat.value = t.strength;
    const rows = jet.instanceMatrix.array;
    const { position, normal } = s.geom.attributes;
    let offset = 0;
    for (const { i, v } of t.pins) {
      at.fromBufferAttribute(position, i);
      here.fromBufferAttribute(normal, i);
      at.addScaledVector(here, 0.014);
      const height = min(0.88, t.radius * 0.981 + 0.086) * (0.642 + v * 0.53);
      for (let j = 0; j < 3; j++, offset += 16) {
        rows[offset] = height;
        rows[offset + 5] = i * 0.176 + 7.137 * j;
        rows[offset + 10] = j;
        rows[offset + 12] = at.x;
        rows[offset + 13] = at.y;
        rows[offset + 14] = at.z;
      }
    }
    jet.instanceMatrix.needsUpdate = true;
  }
  // The mist separates on contact and rises in world space, even if
  // the target is thrown back or the struck plate drops to the floor.
  function quench(view, p) {
    const e = p.unit;
    const profile = FrostPhysics.profile(view.game, e);
    const scale = min(1.9, profile[4] * 2.4);
    const spot = view.units.get(e)?.userData.hitSurface?.spot?.world;
    const rng = random(Math.round((p.n + e.x * 106.8) * 12.812));
    const n = view.quality === "fast" ? 12 : 21;
    const mat = new T.ShaderMaterial({
      uniforms: { grain: { value: grain() }, age: { value: 0 }, ratio: { value: scale } },
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      forceSinglePass: true,
      vertexShader: `
        varying vec2 p;
        varying float tick,id;
        uniform float ratio,age;
        void main(){
          float seed=instanceMatrix[1][1];
          tick=clamp(age*instanceMatrix[2][2]-seed*.018,0.,1.);
          vec3 puff=instanceMatrix[3].xyz;
          float a=1.-exp(-tick*4.7);
          puff*=a;
          puff.y+=tick*(.71+.81*tick);
          vec4 place=modelViewMatrix*vec4(puff*ratio,1.);
          float r=instanceMatrix[0][0]*ratio;
          place.xy+=position.xy*r*(.201+tick*.86+.78*a);
          gl_Position=projectionMatrix*place;
          p=uv;
          id=seed;
        }`,
      fragmentShader: `
        varying vec2 p;
        varying float tick,id;
        uniform sampler2D grain;
        void main(){
          vec2 uv=p*.33+vec2(id*.136,-tick*.14+id);
          float fog=texture2D(grain,uv).r;
          float curl=texture2D(grain,uv*1.96+vec2(tick*.13,fog*.082)).r;
          float w=clamp(1.-length(p-.5)*2.,0.,1.);
          float f=smoothstep(.123,.89,w+(fog+curl)*.53-.311);
          float fade=smoothstep(0.,.106,tick)*pow(max(.0,1.-tick),2.);
          vec3 cold=mix(vec3(.14,.326,.407),vec3(.857,.971,1.),fog);
          vec3 tint=mix(vec3(1.,.631,.327),cold,smoothstep(.0,.212,tick));
          gl_FragColor=vec4(tint,f*fade*w*.619);
          #include <colorspace_fragment>
        }`,
    });
    const puff = new T.InstancedMesh(new T.PlaneGeometry(), mat, n);
    puff.renderOrder = 6;
    puff.frustumCulled = false;
    puff.raycast = () => {};
    puff.name = "Steam";
    if (spot) puff.position.copy(spot);
    else puff.position.set(e.x, profile[2], e.z);
    const rows = puff.instanceMatrix.array;
    for (let j = 0; j < n; j++) {
      const k = j * 16,
        a = ((j + rng()) * Art.tau) / n,
        r = 0.296 + rng() * 0.811;
      rows[k] = 0.516 + rng() * 0.744;
      rows[k + 5] = rng() * 5.13;
      rows[k + 10] = 1.15 + 0.38 * rng();
      rows[k + 12] = sin(a) * r;
      rows[k + 13] = 0.29 + rng() * 0.68 - 0.64;
      rows[k + 14] = cos(a) * r;
    }
    view.timed(puff, 0.984, (u) => (mat.uniforms.age.value = u));
    view.looseSound?.("steam", puff.position.x, puff.position.z, 0.945, scale);
  }
  return { prepare, attach, remove, quench, tongues, grain };
})();
