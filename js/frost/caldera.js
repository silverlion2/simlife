"use strict";
// A radial bed of coals, clipped to the reachable ground of a meteor
// burst. Generate flaming debris from the same hulls that will bounce.
FrostFX.caldera = (() => {
  const { T, tau, random } = Art,
    { sin, cos, min, max } = Math;
  const range = 4,
    sectors = 144;
  const heat = FrostFX.cinders;
  function footprint(g, p, radius = range, count = sectors) {
    const lengths = new Float32Array(count).fill(radius);
    const training = FrostPhysics.training(g);
    if (!g.delve && !g.trail && !training && !g.wreck) return lengths;
    for (let i = 0; i < lengths.length; i++) {
      const a = (i * tau) / lengths.length,
        x = sin(a),
        z = cos(a);
      if (training) {
        // The motion hull includes the radius of a boot. A spell instead
        // stops where its line of sight hits the face of a fixture.
        const hit = FrostPhysics.obstacle(g, p, { x: p.x + x * radius, z: p.z + z * radius }, 0.119);
        if (hit) lengths[i] = max(0, Math.hypot(hit.x - p.x, hit.z - p.z) - 0.006);
        continue;
      }
      for (let j = 1; j <= 36; j++) {
        const r = (radius * j) / 36;
        if (!g.combatFloor(p.x + x * r, p.z + z * r)) {
          lengths[i] = max(0, r - radius / 36 - 0.006);
          break;
        }
      }
    }
    return lengths;
  }
  function coals(view, p, lengths, rng) {
    const points = [0, 0, 0],
      indices = [];
    lengths.forEach((r, i) => {
      const a = (i * tau) / sectors;
      points.push(sin(a) * r, 0, cos(a) * r);
      indices.push(0, i + 1, ((i + 1) % sectors) + 1);
    });
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(points, 3));
    geo.setIndex(indices);
    const material = new T.ShaderMaterial({
      uniforms: {
        t: { value: 0 },
        grain: { value: heat.grain() },
        origin: { value: new T.Vector2(rng(), rng()) },
      },
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      forceSinglePass: true,
      vertexShader: `
        varying vec2 q;
        void main(){
          q=position.xz;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fragmentShader: `
        varying vec2 q;
        uniform float t;
        uniform vec2 origin;
        uniform sampler2D grain;
        void main(){
          float r=length(q);
          float wave=4.*(1.-pow(max(.0,1.-t*3.83),2.56));
          if(r>wave+.08)discard;
          vec2 addr=q*.223+origin;
          float h=texture2D(grain,addr).r;
          float dust=texture2D(grain,addr*2.7).g;
          float fine=texture2D(grain,addr+vec2(h*.361,-h*.203)).r;
          float rim=(1.-smoothstep(.03,.139,abs(r-wave)))*(1.-smoothstep(.152,.461,t));
          float front=r+(h-.46)*.962;
          float field=(1.-smoothstep(.742,3.655,front))*(.73+.21*dust);
          float coal=1.-smoothstep(.0,.098,abs(.49-fine));
          float branch=1.-smoothstep(.0,.05,abs(h-.516));
          float hot=(coal*.871+branch*.411+step(.7,dust)*.143)*(1.-smoothstep(.0,1.846,t));
          float ring=1.-smoothstep(.0,1.,abs(wave-front));
          float plume=hot+ring*ring*.652*(1.-smoothstep(.146,.496,t));
          float ash=smoothstep(.08,1.66,t);
          vec3 glow=vec3(.017,.006,.006)*(1.-ash*.68)+vec3(1.68,.174,.009)*plume*plume;
          glow+=vec3(1.22,.951,.296)*pow(max(0.,plume),4.);
          glow+=rim*vec3(1.47,.33,.042);
          float fall=1.-smoothstep(1.613,3.74,t);
          gl_FragColor=vec4(glow,min(.973,fall*field+rim*.78));
          #include <colorspace_fragment>
        }`,
    });
    const bed = new T.Mesh(geo, material);
    bed.position.set(p.x, 0.074, p.z);
    bed.name = "Scoria";
    bed.renderOrder = 1;
    bed.raycast = () => {};
    view.timed(bed, 3.74, (t) => (material.uniforms.t.value = t * 3.74));
  }
  function plume(view, p, lengths, rng) {
    const n = view.quality === "fast" ? 19 : 36;
    const flame = heat.tongues(n);
    const rows = flame.instanceMatrix.array;
    const motes = [];
    for (let i = 0; i < n; i++) {
      const j = Math.floor(((i + rng()) * sectors) / n);
      const a = (tau * j) / sectors;
      const r = min(0.22 + rng() ** 0.754 * 2.873, lengths[j]);
      const size = r < 0.033 ? 0 : (0.312 + rng() * 0.937) * (1 - 0.16 * r);
      const seed = rng() * 8.174;
      motes.push([sin(a) * r, cos(a) * r, size]);
      for (let k = 0; k < 3; k++) {
        const index = (i * 3 + k) * 16;
        rows[index] = size;
        rows[index + 5] = seed + k * 6.411;
        rows[index + 10] = k;
        rows[index + 13] = 0.042;
      }
    }
    flame.position.set(p.x, 0, p.z);
    flame.name = "Surface jets";
    flame.raycast = () => {};
    const u = flame.material.uniforms;
    view.timed(flame, 1.146, (t) => {
      u.clock.value = t * 0.981;
      u.heat.value = min(1, 0.131 + t * 17) * max(0, 1 - t) ** 1.36;
      const edge = 1 - (1 - min(1, 3.7 * t)) ** 3;
      for (let i = 0; i < n; i++) {
        const [x, z, size] = motes[i];
        for (let k = 0; k < 3; k++) {
          const j = (i * 3 + k) * 16;
          rows[j] = size * (0.131 + 0.869 * min(1, 7.31 * t)) * (k ? 1 : 0.831);
          rows[j + 12] = x * edge;
          rows[j + 14] = z * edge;
        }
      }
      flame.instanceMatrix.needsUpdate = true;
    });
  }
  function rocks(view, p, rng) {
    const g = view.game;
    const D = FrostDebris;
    const fast = view.quality === "fast",
      n = fast ? 14 : 32;
    const floor = 0.036,
      span = fast ? 1.432 : 2.39;
    const under = FrostFootwork.paving(g, p.x, p.z);
    const kind =
      under === "wood" || under === "deck"
        ? "wood"
        : under === "bronze"
          ? "bronze"
          : under === "ice"
            ? "crystal"
            : "stone";
    const [bounce, , friction] = FrostPhysics.surfaces[kind];
    const shape = D.flake(kind, rng);
    const hull = FrostFX.surface.fragmentMesh(shape);
    const mat = new T.ShaderMaterial({
      vertexColors: true,
      uniforms: { heat: { value: 1 }, grain: { value: heat.grain() } },
      vertexShader: `
        varying vec3 tint;
        varying vec2 fissure;
        void main(){
          vec3 n=normalize(mat3(modelMatrix*instanceMatrix)*normal);
          float l=.36+max(0.,dot(n,normalize(vec3(-.31,.683,.433))));
          float r=pow(1.-min(1.,abs(dot(n,normalize(vec3(.17,.41,.86))))),3.);
          tint=color*instanceColor*l+vec3(.037,.048,.061)*r;
          fissure=(position.xy+vec2(.56,.337)*position.z)*.203+float(gl_InstanceID)*.281;
          gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
        }`,
      fragmentShader: `
        varying vec3 tint;
        varying vec2 fissure;
        uniform float heat;
        uniform sampler2D grain;
        void main(){
          vec2 a=texture2D(grain,fissure).rg;
          float lava=1.-smoothstep(.009,.049+.041*heat,abs(a.x-.541));
          vec3 rock=tint*(.581+.593*a.y)+vec3(.052,.009,.001)*heat;
          rock+=vec3(2.417,.391,.03)*lava*heat*(.72+.56*a.y);
          gl_FragColor=vec4(rock,1.);
          #include <colorspace_fragment>
        }`,
    });
    const ash = new T.InstancedMesh(hull, mat, n);
    ash.position.set(p.x, 0, p.z);
    ash.instanceMatrix.setUsage(T.DynamicDrawUsage);
    ash.frustumCulled = false;
    ash.raycast = () => {};
    ash.name = "Ejecta";
    const rows = [],
      tints = new T.Color();
    for (let j = 0; j < n; j++) {
      const a = ((j + rng()) * tau) / n,
        large = j % 4 === 0;
      const w = (large ? 0.089 : 0.014) + 0.059 * rng();
      const q = D.part(shape, w, w * (0.412 + 0.721 * rng()), w * 0.973, rng);
      const speed = 1.483 + rng() * (large ? 2.59 : 5.87);
      q.y = max(floor - q.oy, q.radius + 0.11);
      q.vx = sin(a) * speed;
      q.vz = cos(a) * speed;
      q.vy = 1.076 + rng() * (large ? 2.953 : 5.327);
      rows.push(q);
      ash.setColorAt(j, tints.set(large ? 0x352b2d : kind === "crystal" ? 0x8dc6d4 : 0x732514));
    }
    const obj = new T.Object3D();
    const mask =
      g.delve || g.wreck || g.trail || FrostPhysics.training(g)
        ? (x, z) => g.combatFloor(p.x + x, p.z + z)
        : null;
    let frame = 0;
    view.timed(ash, span, (t) => {
      const stop = Math.floor((t * span) / D.dt + 1e-6);
      for (; frame < stop; frame++) {
        for (const q of rows) D.step(q, floor, bounce, 0.182 + 0.914 * friction, mask);
      }
      const scl = min(1, 6.132 * (1 - t));
      const warmth = max(0, 1 - t * span * 1.684) ** 2;
      mat.uniforms.heat.value = warmth;
      for (let j = 0; j < rows.length; j++) {
        const q = rows[j];
        obj.position.set(q.x, q.y, q.z);
        obj.quaternion.set(q.qx, q.qy, q.qz, q.qw);
        obj.scale.set(q.sx * scl, q.sy * scl, q.sz * scl);
        obj.updateMatrix();
        ash.setMatrixAt(j, obj.matrix);
      }
      ash.instanceMatrix.needsUpdate = true;
    });
  }
  function strike(view, p) {
    const rows = footprint(view.game, p);
    const rng = random(161 + Math.round(p.x * 177.7 + p.z * 49.1 + view.game.time * 51));
    coals(view, p, rows, rng);
    plume(view, p, rows, rng);
    if (view.feedback !== 0) rocks(view, p, rng);
    const flash = Art.halo(0xff973c, 3.933, 0.51);
    flash.position.set(p.x, 0.392, p.z);
    view.timed(
      flash,
      0.387,
      (t) => (flash.material.opacity = (view.feedback === 0 ? 0.23 : 0.648) * (1 - t) ** 2),
    );
  }
  return { strike, footprint };
})();
