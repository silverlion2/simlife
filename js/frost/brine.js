"use strict";
// The skin's freckles follow the bind pose through twists and contraction.
// Stiff pieces of a rig use the same finish as the soft, weighted fins.
Art.brine = (() => {
  const { T, Form, tau, pi, random, lit } = Art;
  const { sin, cos } = Math;
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(v, b));
  const sides = [-1, 1];
  const attach = (o, x = 0, y = 0, z = 0) => {
    const q = new T.Group();
    o.add(q);
    q.position.set(x, y, z);
    return q;
  };
  const paints = Array.from({ length: 4 }, () => new T.MeshBasicMaterial());
  const [skin, brass, scale, lip] = paints.map((material) => (tint) => ({ material, tint }));
  function finish() {
    const m = new T.MeshPhongMaterial({
      vertexColors: true,
      side: T.DoubleSide,
      specular: 0xc1dde5,
      shininess: 47,
    });
    m.userData.pulse = { value: 0 };
    m.userData.knight = { value: new T.Vector4(0, 0, 0, 0) };
    m.userData.flare = { value: new T.Color(0xffc381) };
    m.customProgramCacheKey = () => "tidal-vellum";
    m.onBeforeCompile = (p) => {
      p.uniforms.hideMap = { value: Art.maps[7] };
      p.uniforms.bruise = m.userData.pulse;
      p.uniforms.knight = m.userData.knight;
      p.uniforms.flare = m.userData.flare;
      p.vertexShader =
        "attribute float finish;attribute vec3 rest;varying vec3 shellPosition;varying vec3 skinPoint;varying float paintCode;\n" +
        p.vertexShader
          .replace("#include <begin_vertex>", "#include <begin_vertex>\nskinPoint=rest;paintCode=finish;")
          .replace(
            "#include <project_vertex>",
            "#include <project_vertex>\nshellPosition=(modelMatrix*vec4(transformed,1.)).xyz;",
          );
      p.fragmentShader =
        `
        uniform sampler2D hideMap;
        uniform vec4 knight;
        varying vec3 shellPosition;
        uniform float bruise;
        uniform vec3 flare;
        varying vec3 skinPoint;
        varying float paintCode;
        vec3 grain(vec2 pt,vec2 cell){
          return texture2D(hideMap,cell+.009+.482*abs(1.-2.*fract(pt*.5))).rgb;
        }
      ` +
        p.fragmentShader
          // Cut the closest layer of mantle and its moving limbs out of the
          // view together. Keep the far surface and the visible attack intact.
          .replace(
            "#include <clipping_planes_fragment>",
            `
         #include <clipping_planes_fragment>
         if(knight.w>.5){
           vec3 eye=knight.xyz-cameraPosition;
           vec3 extent=shellPosition-cameraPosition;
           float ratio=dot(eye,extent)/max(.0001,dot(eye,eye));
           if(ratio<1.012){
             vec3 gap=extent-eye*ratio;
             float dist=length(gap*vec3(1.,.68,1.));
             float rim=knight.w>1.5?mix(1.296,3.71,smoothstep(.01,.672,ratio)):1.223;
             float mask=smoothstep(.66*rim,1.16*rim,dist);
             if(knight.w>1.5)mask*=smoothstep(.32,.723,ratio);
             mask=max(mask,smoothstep(-.06,.238,(ratio-1.)*length(eye)));
             float grit=fract(dot(gl_FragCoord.xy,vec2(.754877666,.569840296)));
             if(mask<grit)discard;
           }
         }
      `,
          )
          .replace(
            "#include <color_fragment>",
            `
        #include <color_fragment>
        float k=paintCode;
        float layer=clamp(floor(k+.5)-3.,0.,3.);
        vec2 cell=vec2(mod(layer,2.)*.5,.5-.5*step(1.5,layer));
        vec3 v=skinPoint*(layer<.5?.384:layer<1.5?.884:layer<2.5?.493:.721)+vec3(.21,.39,.71);
        vec3 edge=abs(cross(dFdx(skinPoint),dFdy(skinPoint)));
        edge/=max(1.e-9,max(edge.x,max(edge.y,edge.z)));
        edge*=edge;edge*=edge;edge/=max(1.e-9,edge.x+edge.y+edge.z);
        vec3 tex=grain(v.zy,cell)*edge.x+grain(v.xz,cell)*edge.y+grain(v.xy,cell)*edge.z;
        vec3 pigment=diffuseColor.rgb;
        float h=dot(tex,vec3(.27,.56,.17));
        if(k>2.5){
           float vscale=layer<.5?6.21:layer<1.5?3.97:layer<2.5?3.76:1.65;
           vec3 dyed=layer<.5?mix(tex,vec3(h),.49):layer<1.5?mix(tex,vec3(h),.66):mix(tex,vec3(h),.482);
           diffuseColor.rgb=pigment*clamp(.37+dyed*vscale,vec3(.27),vec3(2.08));
           if(layer<.5)diffuseColor.rgb+=smoothstep(.19,.5,tex.r)*tex*.827;
           else if(layer<1.5&&tex.g>tex.r)diffuseColor.rgb=mix(diffuseColor.rgb,tex,.58);
           else if(layer>1.5&&layer<2.5)diffuseColor.rgb+=tex*.083;
        }
        float fres=0.;
      `,
          )
          .replace(
            "#include <normal_fragment_maps>",
            `
        #include <normal_fragment_maps>
        vec2 rough=vec2(dFdx(h),dFdy(h));
        if(k>2.5)normal=normalize(normal-vec3(rough,0.)*(1.-smoothstep(.008,.095,length(fwidth(skinPoint))))*.83);
        fres=pow(1.-max(0.,dot(normalize(vViewPosition),normal)),2.3);
      `,
          )
          .replace(
            "#include <specularmap_fragment>",
            `
        #include <specularmap_fragment>
        specularStrength*=k<.5?.079:k<1.5?.571:k<2.5?.2:layer<.5?.421+h*.34:layer<1.5?.67:layer<2.5?.48:.31;
      `,
          )
          .replace(
            "#include <emissivemap_fragment>",
            `
        #include <emissivemap_fragment>
        if(k>1.5&&k<2.5)totalEmissiveRadiance+=pigment*1.67;
        if(k>2.5)totalEmissiveRadiance+=fres*(layer<.5?vec3(.096,.231,.27):layer<1.5?vec3(.22,.151,.063):vec3(.138,.19,.23));
        totalEmissiveRadiance+=flare*bruise;
      `,
          );
    };
    return m;
  }
  function bake(a, studio, r, y = 1) {
    const pose = Art.articulate(a, studio, {
      shader: finish(),
      materials: paints,
      local: true,
      bounds: new T.Sphere(new T.Vector3(0, y, 0), r),
    });
    const uniforms = [];
    a.traverse((o) => {
      if (o.material?.userData?.knight) uniforms.push(o.material.userData.knight.value);
    });
    a.userData.occlude = (hero, mode) => {
      for (const q of uniforms) q.set(hero.x, 1.167, hero.z, mode);
    };
    return pose;
  }
  // Bind a straight, tapered rest mesh along local +Z. The arm and every
  // little sucker have the same smooth bone weights. A parallel-transport
  // frame keeps the teat rows from flipping at an inflection of the spline.
  function flex(parent, f, length, segments) {
    const count = segments + 1;
    const bones = Array.from({ length: count }, (_, k) => {
      const b = new T.Bone();
      b.position.z = (length * k) / segments;
      return b;
    });
    const mat = finish(),
      g = new T.BufferGeometry(),
      index = [],
      finishIds = [],
      p = [],
      n = [],
      c = [],
      joints = [],
      weights = [];
    for (const [ink, b] of f.parts) {
      const band = paints.indexOf(ink);
      const code = band >= 0 ? 3 + band : ink === lit(0).material ? 2 : ink === Art.alloy(0).material ? 1 : 0;
      const base = p.length / 3;
      for (const v of b.idx) index.push(v + base);
      for (let i = 0; i < b.p.length; i += 3) {
        const u = clamp(b.p[i + 2] / length) * segments,
          k = Math.min(segments - 1, Math.floor(u)),
          d = u - k;
        joints.push(k, k + 1, 0, 0);
        weights.push(1 - d, d, 0, 0);
        finishIds.push(code);
        p.push(b.p[i], b.p[i + 1], b.p[i + 2]);
        n.push(b.n[i], b.n[i + 1], b.n[i + 2]);
        c.push(b.c[i], b.c[i + 1], b.c[i + 2]);
      }
    }
    g.setIndex(index);
    const put = (name, v, s) => g.setAttribute(name, new T.Float32BufferAttribute(v, s));
    put("position", p, 3);
    put("normal", n, 3);
    put("color", c, 3);
    put("finish", finishIds, 1);
    g.setAttribute("rest", g.attributes.position);
    g.setAttribute("skinIndex", new T.Uint16BufferAttribute(joints, 4));
    put("skinWeight", weights, 4);
    const mesh = new T.SkinnedMesh(g, mat);
    for (const b of bones) mesh.add(b);
    mesh.updateMatrixWorld(true);
    mesh.bind(new T.Skeleton(bones));
    mesh.boundingSphere = new T.Sphere(new T.Vector3(), length + 4);
    mesh.frustumCulled = false;
    mesh.castShadow = mesh.receiveShadow = true;
    parent.add(mesh);
    const path = new T.CatmullRomCurve3([], false, "catmullrom", 0.538);
    const x = new T.Vector3(),
      y = new T.Vector3(),
      z = new T.Vector3(),
      matrix = new T.Matrix4();
    const twist = new T.Quaternion();
    const up = new T.Vector3(),
      axis = new T.Vector3();
    const link = (points, hint, roll = 0, flash = null) => {
      const arr = path.points;
      for (let i = 0; i < points.length; i++) (arr[i] ??= new T.Vector3()).fromArray(points[i]);
      arr.length = points.length;
      for (let k = 0; k < count; k++) path.getPoint(k / segments, bones[k].position);
      up.fromArray(hint).normalize();
      for (let k = 0; k < count; k++) {
        const q = k / segments,
          b = bones[k];
        z.subVectors(bones[Math.min(segments, k + 1)].position, bones[Math.max(0, k - 1)].position);
        const dz = z.length();
        if (dz < 0.0001) z.set(0, 0, 1);
        else z.divideScalar(dz);
        if (k) {
          twist.setFromUnitVectors(axis, z);
          up.applyQuaternion(twist);
        }
        x.crossVectors(up, z);
        if (x.lengthSq() < 0.0001) x.set(1, 0, 0);
        x.normalize();
        y.crossVectors(z, x).normalize();
        up.copy(y);
        axis.copy(z);
        if (roll) {
          twist.setFromAxisAngle(z, roll * q);
          x.applyQuaternion(twist);
          y.applyQuaternion(twist);
        }
        b.quaternion.setFromRotationMatrix(matrix.makeBasis(x, y, z));
        const kLength = (dz * segments) / (length * (k === 0 || k === segments ? 1 : 2));
        const squeeze = clamp(1 / Math.sqrt(Math.max(0.01, kLength)), 0.86, 1.111);
        b.scale.set(squeeze, squeeze, 1);
      }
      mat.userData.pulse.value = flash?.lightPulse || 0;
      if (flash?.flashHue) mat.userData.flare.value.fromArray(flash.flashHue);
    };
    return { mesh, bones, link };
  }
  // Specify the cross section in the bind frame. The raised dorsal ridges,
  // paler belly and taper are geometry, not a normal map painted on a pipe.
  function loft(f, length, segments, around, section, paint) {
    const p = new T.Vector3(),
      n = new T.Vector3(),
      u = new T.Vector3(),
      v = new T.Vector3();
    const frames = [];
    for (let k = 0; k <= segments; k++) {
      const ring = [];
      for (let j = 0; j < around; j++) ring.push(section(k / segments, (j * tau) / around));
      frames.push(ring);
    }
    const point = (k, j) => frames[clamp(k, 0, segments)][(j + around) % around];
    const patches = new Map();
    for (let k = 0; k < segments; k++)
      for (let j = 0; j < around; j++) {
        const h = (k + 0.5) / segments,
          a = ((j + 0.5) * tau) / around;
        const ink = paint(h, a);
        const b = f.start(ink);
        let saved = patches.get(b);
        if (!saved) patches.set(b, (saved = new Map()));
        for (const [dk, dj] of [
          [0, 0],
          [0, 1],
          [1, 1],
          [0, 0],
          [1, 1],
          [1, 0],
        ]) {
          const x = k + dk,
            y = (j + dj) % around,
            id = x * around + y;
          if (!saved.has(id)) {
            u.fromArray(point(x, y + 1)).sub(p.fromArray(point(x, y - 1)));
            v.fromArray(point(x + 1, y)).sub(p.fromArray(point(x - 1, y)));
            n.crossVectors(u, v).normalize();
            const q = point(x, y);
            saved.set(id, b.p.length / 3);
            f.vertex(b, p.fromArray(q), n, y / around, x / segments, q[3] ?? 1);
          }
          b.idx.push(saved.get(id));
        }
      }
  }
  const paintsSea = [skin(0x26796d), skin(0x186782), skin(0x327d81), skin(0x295779)];
  function arm(parent, span, thick, options = {}) {
    const { fine = false, side = 1, shade = 0, short = false } = options;
    const high = fine ? 20 : 12,
      rows = fine ? 21 : 13;
    const f = new Form();
    const r = (ratio) =>
      thick *
      (0.047 + 0.953 * Math.pow(1 - ratio, short ? 0.616 : 0.81)) *
      (1 + 0.134 * sin(ratio * 4.39) + 0.037 * sin(ratio * 19));
    const back = paintsSea[shade],
      flank = skin(0x377e83),
      belly = lip(0xbd886e);
    const ink = lip(0x985147),
      collar = lip(0xedbd8e),
      teeth = lit(0xf5c464);
    loft(
      f,
      span,
      rows * 2,
      high,
      (u, a) => {
        const z = u * span,
          ray = r(u) * (1 + sin(6 * a - u * 3.6) * 0.046 + cos(a * 3) * 0.036);
        const pale = Math.max(0, -sin(a));
        return [
          cos(a) * ray,
          (sin(a) + 0.108) * ray * (1 - pale * 0.18),
          z,
          1 - 0.23 * pale + 0.04 * sin(a * 7 + z),
        ];
      },
      (u, a) => (sin(a) < -0.7 ? belly : sin(a) < -0.39 ? flank : back),
    );
    // Two offset rows of cups. Each has a recessed dark ring, narrow lip
    // and a luminous interior. Distal cups are progressively shallower.
    const count = short ? 6 : fine ? 15 : 10;
    for (const d of sides)
      for (let k = 0; k < count; k++) {
        const t = (k + 0.503 + (d > 0 ? 0.46 : 0)) / count;
        const u = 0.045 + 0.868 * (t + (1 - t) * t * 0.38);
        const z = span * u,
          w = r(u);
        const x = d * w * 0.384,
          y = -w * 0.52;
        const rad = Math.min(w * 0.416, (span / count) * 0.404 * (1.284 - 0.566 * t));
        const angle = -d * 0.457,
          delta = 0.29 * rad;
        f.turn(
          ink,
          x,
          y,
          z,
          [
            [-0.786 * rad, 0.79 * rad],
            [-0.55 * rad, rad],
            [0.52 * rad, 0.94 * rad],
          ],
          1,
          fine ? 12 : 8,
          pi,
          0,
          angle,
        );
        f.turn(
          collar,
          x + d * delta,
          y - 0.572 * rad,
          z,
          [
            [-0.226 * rad, 0.774 * rad],
            [0, rad],
            [0.259 * rad, 0.816 * rad],
            [0.289 * rad, 0.55 * rad],
            [0, 0.37 * rad],
          ],
          1,
          fine ? 11 : 7,
          pi,
          0,
          angle,
        );
        f.rod(
          teeth,
          x + d * rad * 0.35,
          y - 0.712 * rad,
          z,
          0.749 * rad,
          0.12 * rad,
          0.749 * rad,
          0,
          0,
          angle,
        );
      }
    const rng = random(9071 + shade * 94 + side);
    for (let j = 0; j < (fine ? 56 : 27); j++) {
      let a = rng() * 4.09 - 0.4,
        u = rng() * 0.897,
        z = u * span,
        w = r(u);
      const v = w * (0.116 + 0.136 * rng());
      f.rock(
        j % 4 === 0 ? brass(0xb99f6c) : skin(0x619480),
        cos(a) * w * 0.973,
        w * (sin(a) * 0.954 + 0.097),
        z,
        v,
        v,
        v * 1.56,
        0.36,
        0.14,
        a,
      );
    }
    return flex(parent, f, span, fine ? 29 : 19);
  }
  // A cast ends on the same game tick that recoil begins. Keep the
  // wound-up joints there for that tick, even on an interruption. The
  // boiler, tentacle and fins unload at different rates. A cancelled
  // attack never receives the firing impulse.
  const ease = (x) => clamp(x) ** 2 * (3 - 2 * clamp(x));
  function castMotion(id) {
    const state = { load: 0, strike: 0, aim: 0, reach: 0, slam: 0, cutoff: 0, lane: null, reset: true };
    const release = [0.132, 0.224, 0.231, 0.265, 0.31][id];
    const align = id === 1 ? 0.451 : 0.27;
    const peak = [0.104, 0.139, 0.164, 0.142, 0.183][id];
    let stamp = -Infinity, ready = false, start = -Infinity;
    let loaded = 0, aimed = 0, reach = 0, slam = 0;
    return (u, t) => {
      state.reset = t < stamp || t - stamp > 0.283;
      if (state.reset) {
        ready = false;
        start = -Infinity;
      }
      stamp = t;
      const cast = u.cast, swing = u.swing || 0;
      const firing = !cast && swing > 0;
      const age = Math.max(0, 0.473 - swing);
      state.strike = firing ? ease(age / peak) * ease(swing / (0.473 - peak)) : 0;
      if (cast) {
        const time = cast.max - cast.t;
        state.load = ease(time / cast.max);
        state.aim = ease(time / Math.min(align, cast.max * 0.52));
        state.reach = id === 2 ? ease(1 - cast.t / 0.213) : 0;
        state.slam = cast.id === 5 ? ease(1 - cast.t / 0.208) : 0;
        state.lane = cast;
        ready = true;
        start = -Infinity;
      } else if (firing) {
        state.load = ease(1 - age / release);
        state.aim = ease(swing / 0.239);
        state.reach = id === 2 ? ease(swing / 0.449) : 0;
        state.slam = u.fired?.id === 5 ? ease(swing / 0.413) : 0;
        state.lane = u.fired;
        ready = false;
        start = -Infinity;
      } else {
        if (ready) {
          start = t;
          ready = false;
          loaded = state.load;
          aimed = state.aim;
          reach = state.reach;
          slam = state.slam;
        }
        const recover = ease(1 - (t - start) / release);
        state.load = loaded * recover;
        state.aim = aimed * recover;
        state.reach = reach * recover;
        state.slam = slam * recover;
        if (!recover) state.lane = null;
      }
      // An interrupted limb starts to give way from the last live
      // pose. Stagger already has its own independent combat timer.
      state.cutoff = ease((0.48 - (u.flinch || 0)) / 0.092) * ease((u.flinch || 0) / 0.31);
      return state;
    };
  }
  return { skin, brass, scale, lip, paintsSea, attach, bake, flex, loft, arm, clamp, sides, castMotion };
})();
