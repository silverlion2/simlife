"use strict";
// The fire belongs to the same provisioned tower in the building view
// and the street. Leave the opaque fuel and wrought iron with the parcel.
// The volume and every ash/heat layer are two draws for the whole quay.
Art.watchfire = (() => {
  const { T } = Art;
  const fields = new WeakMap();
  const vertexShader = `
    attribute vec4 anchor;
    attribute vec4 grain;
    uniform float time;
    uniform float intensity;
    uniform vec4 sentry;
    varying vec4 gap;
    varying vec2 st;
    varying vec4 mark;
    void main() {
      float type = grain.x;
      float seed = grain.y;
      float size = anchor.w;
      float clock = time + seed;
      vec3 at = anchor.xyz;
      float age = 0.;
      vec2 span;
      float lean = 0.;
      if (type < .5) {
        // A lens of rising air centred above the fuel, not a screen filter.
        at += vec3(.085, 1.42, -.04) * size;
        span = vec2(1.88, 2.67);
      } else if (type < 1.5) {
        at.y += .317 * size;
        span = vec2(3.946, 3.414) * (.962 + .043 * sin(clock * 9.44));
      } else if (type < 2.5) {
        age = fract(grain.w + time * .289);
        float loft = age * age;
        float breeze = .32 + .108 * sin(clock * .76 - age * 3.);
        at.x += (breeze * loft * 3.6 + .137 * sin(clock * 1.39 + seed + age * 8.)) * size;
        at.z += (.174 * cos(clock + age * 5.) - .315 * loft) * size;
        at.y += (.703 + age * 3.775) * size;
        span = vec2(.849 + age * 1.888) * grain.z;
      } else {
        age = fract(grain.w + time * (.557 + grain.z * .421));
        float wave = seed + age * 6.;
        at.x += (cos(seed) * .342 + age * (.534 + .316 * sin(wave))) * size;
        at.z += (sin(seed) * .365 - age * (.359 + .206 * cos(wave))) * size;
        at.y += (.102 + age * (1.942 + .708 * grain.z)) * size;
        span = vec2(.061, .114 + .114 * grain.z) * (1. - .288 * age);
        lean = .117 + .575 * sin(wave);
      }
      vec4 eye = viewMatrix * vec4(at, 1.);
      vec2 shift = position.xy * span * size;
      eye.xy += vec2(shift.x + shift.y * lean, shift.y);
      st = 2. * position.xy;
      // Compare in metres on the view plane, independent of the
      // framebuffer size, camera orbit, resolution and desktop scale.
      gap = vec4(eye.xyz - (viewMatrix * vec4(sentry.xyz, 1.)).xyz,
                 isOrthographic ? sentry.w : 0.);
      float farFade = isOrthographic ? 1. : 1. - smoothstep(23., 69., -eye.z);
      mark = vec4(type, seed, age, intensity * farFade);
      gl_Position = projectionMatrix * eye;
    }
  `;
  const fragmentShader = `
    uniform float time;
    uniform sampler2D backdrop;
    uniform vec2 texel;
    varying vec4 gap;
    varying vec2 st;
    varying vec4 mark;
    float noiseAt(vec2 p) {
      vec2 a = floor(p), b = fract(p);
      b = b * b * (3. - 2. * b);
      vec4 k = dot(a, vec2(1., 47.)) + vec4(0., 1., 47., 48.);
      vec4 h = fract(sin(k) * 15236.537);
      return mix(mix(h.x, h.y, b.x), mix(h.z, h.w, b.x), b.y);
    }
    void main() {
      float r = dot(st, st);
      if (r > 1. || mark.w < .001) discard;
      float type = mark.x, seed = mark.y, age = mark.z;
      float rim = 1. - r;
      vec3 tint;
      float fade;
      if (type < .5) {
        vec2 plume = st * vec2(2.2, 5.) + vec2(seed, -time * 3.428);
        vec2 curl = vec2(noiseAt(plume), noiseAt(plume.yx + 7.1)) - .5;
        float veil = rim * rim * smoothstep(-.8, .116, st.y);
        if (texel.x > 0.) {
          vec2 uv = gl_FragCoord.xy * texel + texel * curl * 6.671;
          tint = texture2D(backdrop, uv).rgb + vec3(.062, .021, .005);
          fade = veil * .421;
        } else {
          // Direct hardware and photographs do not have a cached sky.
          // Preserve the hot transparent wake without a framebuffer copy.
          tint = vec3(1., .516, .274);
          fade = veil * (.059 + .072 * abs(curl.x));
        }
      } else if (type < 1.5) {
        float pulse = .93 + .057 * sin(seed + time * 8.72) + .046 * cos(seed - time * 13.);
        tint = mix(vec3(1., .128, .024), vec3(1., .492, .158), rim * rim);
        fade = (.188 * rim * rim + .125 * pow(rim, 9.)) * pulse;
      } else if (type < 2.5) {
        float plume = noiseAt(st * 2.621 + vec2(seed, -2.1 * age));
        float ash = (.295 + .887 * plume) * rim;
        #ifdef NEAR_FIRE
          ash *= .693 + .654 * noiseAt(st.yx * 5.75 + vec2(.391 * age, seed));
        #endif
        float life = smoothstep(0., .248, age) * (1. - smoothstep(.427, 1., age));
        tint = mix(vec3(.277, .178, .119), vec3(.145, .15, .166), age);
        fade = ash * ash * life * .293;
      } else {
        float life = smoothstep(.004, .139, age) * (1. - smoothstep(.483, 1., age));
        tint = mix(vec3(1., .167, .021), vec3(1., .921, .488), rim * rim);
        fade = rim * life * (1.047 + .217 * sin(seed + age * 29.));
      }
      if (gap.w > 0.) {
        float h = length(gap.xy * vec2(1.42, .766));
        fade *= 1. - gap.w * (1. - smoothstep(.412, .968, h)) * smoothstep(.04, .64, gap.z);
      }
      gl_FragColor = vec4(tint, min(1., fade * mark.w));
      #include <colorspace_fragment>
    }
  `;
  function plumes(pots, near, reduced, sentry) {
    const anchors = [], grains = [];
    for (const p of pots) {
      const rand = Art.random(3931 + p.id * 7949);
      const add = (kind, count) => {
        for (let i = 0; i < count; i++) {
          anchors.push(p.x, p.y, p.z, p.k);
          grains.push(kind, rand() * 31.416, 0.791 + rand() * 0.419, (i + rand() * 0.78) / count);
        }
      };
      if (near && !reduced) add(0, 1);
      add(1, 1);
      add(2, near ? 6 : 3);
      if (!reduced) add(3, near ? 19 : 6);
    }
    const geometry = new T.InstancedBufferGeometry();
    geometry.setAttribute("position", new T.Float32BufferAttribute([
      -.5, -.5, 0, .5, -.5, 0, .5, .5, 0, -.5, .5, 0,
    ], 3));
    geometry.setIndex([0, 1, 2, 0, 2, 3]);
    geometry.setAttribute("anchor", new T.InstancedBufferAttribute(new Float32Array(anchors), 4));
    geometry.setAttribute("grain", new T.InstancedBufferAttribute(new Float32Array(grains), 4));
    geometry.instanceCount = grains.length / 4;
    const material = new T.ShaderMaterial({
      defines: near ? { NEAR_FIRE: 1 } : {},
      uniforms: {
        time: { value: 0 }, intensity: { value: 1 }, sentry: { value: sentry },
        backdrop: { value: null }, texel: { value: new T.Vector2() },
      },
      vertexShader, fragmentShader, transparent: true, depthWrite: false,
    });
    const air = new T.Mesh(geometry, material);
    air.renderOrder = 2;
    air.frustumCulled = false;
    return air;
  }
  function light(pots, near, low, reduced) {
    const rig = new T.Group();
    const sentry = new T.Vector4(0, 0, 0, 0);
    const fire = Art.braziers(1, pots, low, 1, near, sentry);
    fire.frustumCulled = false;
    const air = plumes(pots, near, reduced, sentry);
    rig.name = "南堤烽火";
    rig.add(fire, air);
    // Both shaders consume the actual world centres. The life group
    // carries the software depth layer, never an extra vertical offset.
    return { rig, fire, air: air.material.uniforms };
  }
  function sources(q, cut) {
    const B = FrostBorough;
    const pots = [];
    const live = q.sally?.r.by;
    for (const t of q.net?.fort?.parts ?? []) {
      if (t.k !== B.curtain.tower || cut?.has(t.at)) continue;
      const site = live?.get(t.at);
      if (live ? !(site?.supplied && site.hp > 0) : q.net.fort.source[t.at] < 0) continue;
      const { x, z } = B.point(t.at);
      // The ray volume first lights at y - .197 * k. Keep it inside
      // the opaque coals, including all three sizes of wind skirt.
      const k = 0.957 + ((t.at * 29) % 11) * 0.012;
      pots.push({ x, y: 6.031 + Art.parcels.worldY + 0.197 * k, z, k, id: t.at });
    }
    return pots;
  }
  function step(v, q, street = false) {
    const root = q.life;
    let state = fields.get(root);
    if (!q.net?.fort) {
      if (state?.rig) Art.release(state.rig);
      if (state) fields.delete(root);
      return;
    }
    const cut = q.veil, siege = q.sally?.r, revision = q.sally?.flameRevision;
    const near = street || q.pose.h < (state?.near ? 33 : 28);
    const reduced = !v.feedback;
    const low = v.quality === "fast" || (v.software && (v.quality !== "fine" || !near));
    if (!state || state.fort !== q.net.fort || state.cut !== cut ||
        state.siege !== siege || state.revision !== revision ||
        state.near !== near || state.low !== low || state.reduced !== reduced) {
      const pots = sources(q, cut);
      const key = pots.map((p) => p.id).join("/");
      if (state && (key !== state.key || state.near !== near ||
          state.low !== low || state.reduced !== reduced)) {
        fields.delete(root);
        if (state.rig) Art.release(state.rig);
        state = null;
      }
      if (!state) {
        state = { near, low, reduced, key };
        if (pots.length) {
          Object.assign(state, light(pots, near, low, reduced));
          root.add(state.rig);
        }
        fields.set(root, state);
      }
      state.cut = cut;
      state.fort = q.net.fort;
      state.siege = siege;
      state.revision = revision;
    }
    if (!state.rig) return;
    const t = reduced ? 0 : (siege?.time ?? v.t) % 4096;
    // The firing step is outside the bowl. Only attenuate a foreground
    // flame actually overlapping the selected soldier's silhouette.
    const guard = siege?.guards?.find((u) => u.id === q.sally.focus);
    const focus = state.air.sentry.value;
    if (guard?.hp && guard.y >= 2.3)
      focus.set(guard.x, guard.y + Art.parcels.worldY + 1.04, guard.z, .895);
    else focus.w = 0;
    state.fire.userData.time.value = state.air.time.value = t;
    state.air.intensity.value = v.mood === 1 ? 0.935 : 1.12;
  }
  function background(v, image = null, size = null) {
    const air = fields.get(v.south?.life ?? v.stroll?.quay?.life)?.air;
    if (!air) return;
    air.backdrop.value = image;
    air.texel.value.set(size ? 1 / size.x : 0, size ? 1 / size.y : 0);
  }
  return { step, background };
})();
