"use strict";
// Camera-facing ribbons, impact meshes and timed ground hazards. Only the simulation
// determines hits. These draw their shapes in the same world units as the hit tests.
const FrostFX = (() => {
  const { T, pi, tau, lit, Form, halo } = Art;
  const colors = [0xffaa42, 0x69e7ff, 0xff6e15, 0xc071ff, 0x5effd0, 0xff374d];
  const tint = new T.Color();
  const cameraDirection = new T.Vector3(0, 0.621, 0.784);
  function onFloor(a, r, h = 0) {
    return [Math.sin(a) * r, h, Math.cos(a) * r];
  }
  // A single indexed draw supports per-vertex emissive colour AND alpha. Fade both
  // edges to avoid the flat, clipped silhouette of a plane with a uniform opacity.
  class Strokes {
    positions = [];
    colors = [];
    indices = [];
    point(p, c, a) {
      this.positions.push(...p);
      tint.set(c);
      this.colors.push(tint.r, tint.g, tint.b, a);
    }
    triangle(a, b, c, color, alpha = 1) {
      const n = this.positions.length / 3;
      this.point(a, color, alpha);
      this.point(b, color, alpha);
      this.point(c, color, alpha);
      this.indices.push(n, n + 1, n + 2);
    }
    band(n, profile, sample) {
      const start = this.positions.length / 3,
        count = profile.length;
      for (let i = 0; i <= n; i++) {
        for (let j = 0; j < count; j++) {
          const [w, color, alpha] = profile[j];
          this.point(sample(i / n, w, i), color, alpha);
          if (j && i) {
            const k = start + i * count + j;
            this.indices.push(k - count - 1, k - count, k, k - count - 1, k, k - 1);
          }
        }
      }
    }
    ring(radius, profile, start = 0, length = tau) {
      this.band(Math.ceil((96 * length) / tau), profile, (a, w) => onFloor(start + a * length, radius + w));
    }
    // The path contains [x,y,z,width] positions, independent of the camera zoom.
    ribbon(path, color, opacity = 1) {
      const offsets = path.map((p, i) => {
        const tangent = new T.Vector3()
          .fromArray(path[Math.min(i + 1, path.length - 1)])
          .sub(new T.Vector3().fromArray(path[Math.max(i - 1, 0)]));
        return tangent.cross(cameraDirection).normalize().multiplyScalar(p[3]);
      });
      this.band(
        path.length - 1,
        [
          [-1, color, 0],
          [-0.3, color, opacity * 0.4],
          [-0.078, color, opacity],
          [0, 0xffffff, opacity],
          [0.078, color, opacity],
          [0.3, color, opacity * 0.4],
          [1, color, 0],
        ],
        (a, w, i) => new T.Vector3().fromArray(path[i]).addScaledVector(offsets[i], w).toArray(),
      );
    }
    mesh(additive = true) {
      const geo = new T.BufferGeometry();
      geo.setAttribute("position", new T.Float32BufferAttribute(this.positions, 3));
      geo.setAttribute("color", new T.Float32BufferAttribute(this.colors, 4));
      geo.setIndex(this.indices);
      return new T.Mesh(
        geo,
        new T.MeshBasicMaterial({
          vertexColors: true,
          side: T.DoubleSide,
          transparent: true,
          depthWrite: false,
          forceSinglePass: true,
          blending: additive ? T.AdditiveBlending : T.NormalBlending,
        }),
      );
    }
  }
  function strike(view, p, heavy) {
    const strokes = new Strokes();
    const back = p.combo === 1 ? -1 : 1;
    const edge = heavy ? 0xff4810 : 0xff9128,
      bright = heavy ? 0xffb42d : 0xffed95;
    for (let j = 0; j < 3; j++) {
      const mult = j ? 0.35 - j * 0.08 : 1;
      strokes.band(
        44,
        [
          [-0.99, 0xff3706, 0],
          [-0.34, edge, mult * 0.3],
          [-0.12, bright, mult * 0.7],
          [0, 0xfffbdf, mult],
          [0.05, edge, mult * 0.94],
          [0.24, edge, 0],
        ],
        (u, w) => {
          const v = Math.sin(u * pi),
            a = (u - 0.5) * (j ? 2.64 : 3.26) - j * 0.34;
          return onFloor(
            a,
            2.86 - j * 0.18 + w * v * (heavy ? 1.44 : 1),
            (heavy ? 0.811 - 1.22 * u : back * (0.29 - 0.57 * u)) - 0.087 * j - 0.33 * w * v,
          );
        },
      );
    }
    const blade = strokes.mesh();
    blade.position.set(p.x, 1.08, p.z);
    view.timed(blade, heavy ? 0.42 : 0.34, (t) => {
      blade.scale.setScalar(0.68 + 0.39 * Math.sin(t * pi * 0.7));
      blade.rotation.y = p.angle + back * (0.54 - t * 1.2);
      blade.material.opacity = 1 - t * t;
    });
  }
  function lightning(view, p) {
    FrostFX.thunder.bolt(view, p);
  }
  function eruption(view, p, meteor) {
    if (meteor) return FrostFX.caldera.strike(view, p);
    const radius = p.r;
    const fire = new Strokes(),
      h = 0.95;
    const n = 17;
    for (let j = 0; j < n; j++) {
      const a = (j * tau) / n,
        r = radius * (0.03 + 0.85 * Math.random());
      const peak = onFloor(a, r + 0.442, h * (0.25 + 1.08 * Math.random()));
      const u = onFloor(a, r);
      fire.ribbon(
        [
          [...u, 0.44],
          [...peak, 0.03],
        ],
        j % 3 ? 0xff5c0b : 0xffbc31,
        0.95,
      );
    }
    const flames = fire.mesh();
    flames.position.set(p.x, 0.11, p.z);
    view.timed(flames, 0.48, (t) => {
      const k = 1 - (1 - t) ** 3;
      flames.scale.set(k, 0.16 + 0.84 * Math.sin(t * pi), k);
      flames.material.opacity = 1 - t * t;
    });
  }
  function dash(view, p) {
    const streaks = new Strokes();
    for (let j = 0; j < 12; j++) {
      const a = (j * tau) / 12,
        x = Math.cos(a) * 0.47,
        y = 0.89 + 0.71 * Math.sin(a);
      streaks.ribbon(
        [
          [x * 0.3, y, 0, 0.01],
          [x, y, 1.37, 0.11],
          [x, y, 3.84, 0.003],
        ],
        0x52e9c3,
        0.82,
      );
    }
    const glide = streaks.mesh();
    glide.rotation.y = p.angle;
    glide.position.set(p.x, 0, p.z);
    view.timed(glide, 0.34, (t) => {
      const d = Math.min(1, t * 1.9);
      glide.scale.z = Math.min(d, Frost.distance(p, view.game.h) / 3.84);
      glide.material.opacity = 1 - t * t;
    });
  }
  function cast(view, p) {
    const i = p.i,
      color = colors[i];
    if (i === 0) return strike(view, p, p.combo === 2);
    if (i === 1) FrostFX.rime.nova(view, p);
    else if (i === 2) return eruption(view, p, true);
    else if (i === 4) dash(view, p);
    if (i !== 1) view.pulse(p, color, [0, 0, 4, 1.8, 1.24, 1.31][i]);
    view.sparks(p, color, 33);
    const flash = halo(color, 5, 0.82);
    flash.position.set(p.x, 1, p.z);
    view.timed(flash, 0.42, (t) => (flash.material.opacity = 0.88 * (1 - t)));
  }
  // Place the burn pattern on the paving. The fill yields to the ground,
  // while the exact outer border and travelling edge stay continuous.
  const cinder = `
    varying vec2 stampXZ;
    float cinderSalt(vec2 a) {
      vec3 q=fract(a.xyx*vec3(.103,.109,.094));
      q+=dot(q,q.zxy+31.23);
      return fract((q.x+q.y)*q.z);
    }
    float cinderAsh(vec2 p){
      vec2 i=floor(p),f=fract(p);
      f=f*f*(3.-2.*f);
      return mix(mix(cinderSalt(i),cinderSalt(i+vec2(1.,0.)),f.x),
                 mix(cinderSalt(i+vec2(0.,1.)),cinderSalt(i+1.),f.x),f.y);
    }
    vec4 bankedGlow(vec3 rgb,float density,float border){
      float d=length(fwidth(stampXZ));
      float fixedRim=smoothstep(.284,.642,border);
      vec2 p=stampXZ*mat2(.742,.671,-.671,.742);
      float g=cinderAsh(p*1.636);
      float fine=cinderAsh(p*6.472+g*1.77);
      float ash=mix(.5,cinderSalt(floor(p*64.)),1.-smoothstep(.009,.043,d));
      float vein=abs(g-.481+.219*(fine-.513)+.057*(ash-.5));
      float ember=(1.-smoothstep(.009,.056+min(.052,d*.521),vein))*smoothstep(.334,.76,fine);
      float grain=.31*g+.38*fine+.31*ash;
      float strength=mix(.418+.661*grain+.519*ember,.986,fixedRim);
      float fire=step(rgb.b,rgb.r)*step(rgb.g,rgb.r);
      vec3 core=rgb*vec3(.94,.83,.73);
      vec3 glow=core*(.572+.559*grain)+vec3(.296,.121,.018)*ember;
      vec3 color=mix(rgb,mix(glow,rgb*(.881+.199*grain),fixedRim),fire);
      return vec4(color,clamp(density*strength,0.,1.));
    }
  `;
  function brand(marker) {
    const m = marker.material;
    m.customProgramCacheKey = () => "banked-cinders";
    m.onBeforeCompile = (s) => {
      s.vertexShader =
        "varying vec2 stampXZ;\n" +
        s.vertexShader.replace(
          "#include <project_vertex>",
          "#include <project_vertex>\nstampXZ=(modelMatrix*vec4(transformed,1.)).xz;",
        );
      s.fragmentShader =
        cinder +
        s.fragmentShader.replace(
          "#include <opaque_fragment>",
          `
        vec4 hotInk=bankedGlow(outgoingLight,diffuseColor.a,vColor.a);
        outgoingLight=hotInk.rgb;
        diffuseColor.a=hotInk.a;
        #include <opaque_fragment>
      `,
        );
    };
    return marker;
  }
  function warning(p) {
    // The outer rim marks the exact damage radius throughout the telegraph.
    // The inner ring reaches it exactly at expiry. No frame-count based clock.
    const lines = new Strokes();
    const r = p.r;
    lines.ring(r, [
      [-r, 0x88101c, 0.042],
      [-0.28, 0xdf1314, 0.22],
      [-0.092, 0xff2707, 0.72],
      [-0.041, 0xffb948, 0.99],
      [0, 0xff3612, 0.97],
    ]);
    for (let i = 0; i < 12; i++) {
      const a = (i * tau) / 12;
      lines.triangle(
        onFloor(a - 0.053, r - 0.106),
        onFloor(a + 0.053, r - 0.106),
        onFloor(a, r - 0.35),
        0xff9839,
        0.93,
      );
    }
    const base = brand(lines.mesh(false));
    const wheel = new Strokes();
    wheel.ring(r, [
      [-0.54, 0xff180c, 0],
      [-0.102, 0xff2511, 0.55],
      [0, 0xff6f31, 0.88],
    ]);
    const fill = brand(wheel.mesh());
    base.add(fill);
    base.userData.animate = () => {
      const t = Math.max(0, Math.min(1, 1 - p.t / p.max));
      base.material.opacity = 0.81 + 0.19 * Math.sin(t * pi * 4);
      fill.scale.setScalar(0.05 + 0.95 * t);
    };
    return base;
  }
  function missile(p, zone) {
    const m = new Strokes(),
      c = zone === 3 ? 0x2fe7ff : zone === 2 ? 0xff4a75 : 0xff5121;
    for (let i = 0; i < 4; i++) {
      const a = i * pi * 0.5;
      m.ribbon(
        [
          [Math.sin(a) * 0.23, Math.cos(a) * 0.23, -1.09, 0.002],
          [Math.cos(a) * 0.114, Math.sin(a) * 0.133, -0.58, 0.128],
          [0, 0, 0.051, 0.336],
        ],
        c,
        0.85,
      );
    }
    const g = m.mesh();
    const gem = new Form();
    gem.rock(lit(0xffefba), 0, 0, 0, 0.287, 0.256, 0.621, pi * 0.09, 0, 0.46);
    g.add(gem.bake(), halo(c, 1.65, 0.93));
    g.rotation.y = Math.atan2(p.vx, p.vz);
    return g;
  }
  // The ground piece is the same object shown in the case. Bake just
  // that slot once, then let the bind pose, joints and halos go. The
  // remaining draw retains its real alloy, wear, sockets and engraving.
  const casting = new WeakMap();
  function common(gear) {
    const m = gear.imprint;
    if (gear.slot === 8 || gear.tier === 3 || gear.soul || gear.plus || m?.hallmark ||
        m?.polish || m?.stones?.length || m?.lining || m?.sole || m?.edging ||
        m?.weight != null || FrostArsenal.fletching.read(m) || FrostLivery.detail(gear)) return "";
    return [gear.slot, m?.skin || 0, gear.tier, m?.dye || 0, Art.software, Art.detail].join("/");
  }
  function castoff(gear, view, owner) {
    const key = common(gear);
    if (key && view?.items) {
      // Only inspect pieces that are still on this floor. No persistent
      // asset cache or inventory references outlive the room.
      for (const o of view.items.values()) {
        const copy = casting.get(o);
        if (copy?.key !== key) continue;
        const draw = Art.contours.staticCopy(copy.draw);
        casting.set(owner, { key, draw, bounds: copy.bounds, shade: copy.shade });
        return draw;
      }
    }
    const kit = [];
    kit[gear.slot] = gear.imprint ? { ...gear, imprint: FrostArsenal.profile(gear) } : gear;
    const field = Art.contours.actor(() =>
      Art.warrior(-1, -1, kit, true, null, { part: gear.slot, field: true }),
    );
    const draw = field.userData.hitSurface?.draw;
    if (draw) {
      draw.removeFromParent();
      Art.release(field);
      draw.castShadow = false;
      if (key && view?.items) casting.set(owner, { key, draw });
      return draw;
    }
    // Cloaks use their own weave shader. Keep its brooch attached and
    // suppress the additive gemstone sprites, as in the item portrait.
    field.traverse((o) => {
      o.castShadow = false;
      if (o.isSprite || o.material?.blending === T.AdditiveBlending) o.visible = false;
    });
    return field;
  }
  // Long axis in metres and local XYZ angles. Each row matches the
  // arsenal's slot and form order. Fit these planes to the convex hull
  // of the actual display pieces so the handle and head can both rest
  // on the ground. Yaw is independent of support and faces the camera
  // once, at the instant of the drop.
  const facing = [-1.097, -0.636, 0.282, -0.461, -0.455, 1.628, -1.369, 0.473, 0.372, -1.119, 0.391, 1.291];
  const resting = [
    [ // 武器
      [1.164, -1.6294, 0, 0.31],
      [1.079, -1.552, 0.1458, 0.3046],
      [1.019, -1.518, 0.1214, 0.3035],
      [1.229, -1.5684, -0.289, 0.3183],
      [1.364, -1.4931, 0.0225, 0.3085],
      [1.541, -1.5521, -0.3137, 0.3216],
      [0.931, -1.657, 0, 0.31],
    ],
    [ // 胸铠
      [0.947, -1.5213, -0.111, 0.0899],
      [0.947, -1.5213, -0.111, 0.0899],
      [0.947, -1.5165, -0.2338, 0.1226],
    ],
    [ // 戒指
      [0.398, 0.4166, -0.0083, -0.1956],
      [0.398, 0.4541, -0.0099, -0.1988],
      [0.398, 0.2894, -0.0058, -0.1996],
    ],
    [ // 战靴
      [0.637, 0, -0.0006, 0],
      [0.637, -0.0856, -0.0025, 0.0135],
      [0.637, 0, -0.0006, 0],
    ],
    [ // 头盔
      [0.658, -0.3788, 0.0047, 0.0594],
      [0.658, -1.0307, 0.0245, 0.0409],
      [0.658, -0.197, -0.0238, 0.18],
    ],
    [ // 肩铠
      [0.624, -1.3555, 0.2048, -0.0687],
      [0.624, -1.358, -0.0193, 0.0239],
      [0.624, -1.3172, 0.4446, -0.1272],
    ],
    [ // 手甲
      [0.608, -1.4699, -0.2333, 0.1134],
      [0.608, -1.4699, -0.2332, 0.1134],
      [0.608, -1.4699, -0.2332, 0.1134],
    ],
    [ // 腰带
      [0.633, -1.4335, -0.305, 0.3393],
      [0.633, -0.3627, 0.0122, 0.0046],
      [0.633, -0.5784, 0.0153, 0.01],
    ],
    [ // 披风
      [0.929, -1.3959, 0.031, 0.0288],
      [0.929, -1.3891, 0.0282, 0.0293],
      [0.929, -1.3627, 0.0424, 0.0258],
    ],
    [ // 盾牌
      [0.831, -1.3551, 0.5696, -0.3433],
      [0.831, -1.4553, 0.4021, -0.2883],
      [0.831, -1.3976, 0.524, -0.3222],
    ],
    [ // 坠饰
      [0.564, -1.1954, -0.0261, -0.0662],
      [0.564, -1.2096, -0.0252, -0.0667],
      [0.564, -1.2227, -0.0244, -0.0672],
    ],
    [ // 胫甲
      [0.731, -1.4287, -0.2693, 0.1021],
      [0.731, -1.6576, -0.2612, 0.0689],
      [0.731, -1.6576, -0.2612, 0.0689],
    ],
  ];
  const lootTints = [0xe4d6bc, 0x62bdff, 0xd792ff, 0xffab37];
  // A low cut-stone marker above a broken inlaid ring. Its facets and
  // one to four groups of ticks distinguish tiers even without colour.
  function dropSeal(gear, width, h, tagged = false) {
    const tier = gear.tier,
      c = lootTints[tier],
      key = 0xffefbd,
      dark = 0x211922,
      r = width + (tagged ? 0.086 : 0),
      z = -0.411 * r;
    const marks = new Strokes();
    const stone = (x, y, radius, length, ink) => {
      const left = [x - radius, y, z], right = [x + radius, y, z];
      const head = [x, y + length, z], foot = [x, y - length, z];
      marks.triangle(left, head, right, ink, 0.98);
      marks.triangle(left, foot, right, ink, 0.98);
    };
    if (tagged) {
      for (const d of [-1, 1]) {
        marks.ribbon([[d * 0.114, h + 0.217, z, 0.006],
          [d * 0.076, h + 0.169, z, 0.029], [0, h + 0.135, z, 0.014]], key);
        marks.band(14, [[-0.041, key, 0], [0, key, 0.99], [0.037, key, 0]],
          (u, w) => onFloor(d * pi / 2 + (u - 0.5) * 1.246, r + w));
      }
      stone(0, h + 0.211, 0.027, 0.044, key);
    } else {
      const band = [[-0.076, c, 0], [-0.016, dark, 0.45], [0, c, 0.97],
        [0.008, c, 0.78], [0.046, c, 0]];
      const step = tau / 4;
      for (let j = 0; j < 4; j++) {
        const a = j * step;
        marks.band(13, band, (u, w) => onFloor(a + 0.092 + u * (step - 0.184), r + w));
        for (let i = 0; i <= tier; i++) {
          const angle = a + (i - tier / 2) * 0.106;
          marks.triangle(onFloor(angle - 0.041, r - 0.008), onFloor(angle + 0.041, r - 0.008),
            onFloor(angle, r + (i ? 0.036 : 0.071)), c, 1);
        }
      }
      const gem = 0.038 + 0.006 * tier, tip = gem * 1.61;
      marks.ribbon([[0, 0.03, z, 0.004], [0, h - tip, z, 0.016 + 0.004 * tier],
        [0, h + tip, z, 0.027], [0, h + tip + 0.104, z, 0.001]], c, 0.64);
      stone(0, h, gem + 0.014, tip + 0.019, dark);
      stone(0, h, gem, tip, c);
      stone(0, h, 0.39 * gem, 0.43 * tip, tier ? key : dark);
      if (tier > 1 || gear.imprint?.hallmark)
        for (const d of [-1, 1])
          marks.triangle([d * gem * 1.33, h - 0.019, z], [d * gem * 1.33, h + 0.021, z],
            [d * gem * 2.243, h + 0.037, z], c, 1);
      if (gear.imprint?.hallmark) stone(0, h + tip + 0.066, 0.023, 0.034, key);
    }
    return marks.mesh(tagged);
  }
  // A pile gets separate ground arcs, never several luminous rings
  // crossing the same equipage. Fade only the affected floor vertices.
  // The hanging stone stays intact and is still picked at mesh depth.
  const rims = new WeakMap();
  function shadeRim(rim) {
    const { foot, peers, sign, badge, tag } = rim;
    const turn = rim.turn = sign.rotation.y;
    const c = Math.cos(turn), s = Math.sin(turn);
    function fade(node) {
      const { position: p, color } = node.geometry.attributes;
      if (!node.userData.alpha) {
        const alpha = new Float32Array(color.count);
        for (let i = 0; i < color.count; i++) if (p.getY(i) === 0) alpha[i] = color.getW(i);
        node.userData.alpha = alpha;
      }
      const { alpha } = node.userData;
      for (let i = 0; i < alpha.length; i++) {
        if (!alpha[i]) continue;
        const u = p.getX(i), v = p.getZ(i);
        const x = foot.x + c * u + s * v, z = foot.z - s * u + c * v;
        let k = 1;
        for (const other of peers) {
          const dx = x - other.foot.x, dz = z - other.foot.z;
          const r = other.radius + (other.tag?.visible ? 0.066 : 0);
          const shade = (dx * dx + dz * dz - r * r) * 12.2;
          if (shade < k) k = shade;
          if (k <= 0) break;
        }
        color.setW(i, alpha[i] * (k > 0 ? k : 0));
      }
      color.needsUpdate = true;
    }
    fade(badge);
    if (tag?.visible) fade(tag);
  }
  function groundArc(rim, foot, near) {
    rim.foot = foot;
    rims.set(foot, rim);
    for (const q of near) {
      const other = rims.get(q);
      if (!other || Math.hypot(q.x - foot.x, q.z - foot.z) > rim.radius + other.radius + 0.231) continue;
      rim.peers.add(other);
      other.peers.add(rim);
      shadeRim(other);
    }
    if (rim.peers.size) shadeRim(rim);
    // Picking up either neighbour restores the missing arc immediately,
    // including when the other item hasn't moved or been redrawn.
    rim.badge.geometry.addEventListener("dispose", () => {
      for (const other of rim.peers) {
        other.peers.delete(rim);
        shadeRim(other);
      }
      rim.peers.clear();
      rims.delete(foot);
    });
  }
  // A blade can cut across an inside corner even when its hilt, tip
  // and all four corners of its box lie on open tiles. Test the small
  // set of wall tiles in its projected span along both blade axes too.
  function spansWall(map, x, z, u, v, w, h, c, s, extent) {
    const C = FrostCatacomb;
    const halfX = (Math.abs(u) + Math.abs(w)) * 0.5;
    const halfZ = (Math.abs(v) + Math.abs(h)) * 0.5;
    const first = C.cell(x - halfX), last = C.cell(x + halfX);
    const front = C.cell(z - halfZ), back = C.cell(z + halfZ);
    const reach = C.world * 0.5 * (Math.abs(c) + Math.abs(s));
    for (let i = first; i <= last; i++) {
      for (let j = front; j <= back; j++) {
        if (C.free(map, C.hash(i, j))) continue;
        const dx = C.axis(i) - x, dz = C.axis(j) - z;
        if (Math.abs(dx * c - dz * s) < reach + extent.x * 0.5 &&
            Math.abs(dx * s + dz * c) < reach + extent.z * 0.5) return true;
      }
    }
    return false;
  }
  // Separate coincident drops on the ground without moving the actual
  // pickup points. Prefer a short lateral shift over a long one into the
  // camera. At a quay edge, turn a projecting blade along the parapet.
  function berth(view, root, angle, yaw, extent, rim, gear) {
    const { x, z } = root.position;
    const g = view?.game;
    const near = [];
    for (const item of view?.items?.values() || []) {
      const q = item.userData.foot;
      if (q && Math.abs(q.x - x) < 1.3 && Math.abs(q.z - z) < 1.3) near.push(q);
    }
    // If several rewards are born at exactly the same point, let the
    // first one land a hand's breadth to the side. Never move a piece
    // already on the ground, even when the next one lands on top of it.
    const waiting = !near.length && g?.drops?.length > 1 && view.items && g.drops.some((d) =>
      d.gear !== gear && !view.items.has(d) && Math.hypot(d.x - x, d.z - z) < 0.121);
    const normal = extent.z >= extent.x ? yaw : yaw + pi / 2;
    const side = Math.cos(angle), ahead = Math.sin(angle);
    // Keep each piece's oriented footprint. Test the four separating
    // axes with a slight inset for the last few studs or a spike.
    const halfX = extent.x * 0.432, halfZ = extent.z * 0.432;
    const point = { x, z, yaw, edge: false, halfX, halfZ, cos: 0, sin: 0 };
    const contact = (x, z, a) => {
      const c = Math.cos(a), s = Math.sin(a);
      let cost = 0;
      for (const q of near) {
        const dx = q.x - x, dz = q.z - z;
        const u = Math.abs(c * q.cos + s * q.sin), v = Math.abs(s * q.cos - c * q.sin);
        const depth = Math.min(
          halfX + q.halfX * u + q.halfZ * v - Math.abs(dx * c - dz * s),
          halfZ + q.halfX * v + q.halfZ * u - Math.abs(dz * c + dx * s),
          q.halfX + halfX * u + halfZ * v - Math.abs(dx * q.cos - dz * q.sin),
          q.halfZ + halfX * v + halfZ * u - Math.abs(dz * q.cos + dx * q.sin),
        );
        if (depth > 0) cost += 3.5 * depth * depth;
      }
      return cost;
    };
    const floor = g?.combatFloor ? (x, z) => g.combatFloor(x, z) : () => true;
    // Crew, cave and city collision reserve space around the hero.
    // Check the actual corners against the map without that body radius.
    const deck = g?.boarding ? (x, z) => FrostBoardPath.inside(x, z, 0)
      : g?.vigil ? (x, z) => FrostAlleys.open(g.vigil.map, x, z, 0)
      : null;
    // The combat boundary already allows for a boot or a ship rail.
    // Rank partial clearances when a corner cannot fit the entire box.
    const penalty = (x, z, dx, dz) =>
      floor(x + 0.49 * dx, z + 0.49 * dz) ? 0 :
      floor(x + 0.33 * dx, z + 0.33 * dz) ? 0.3 :
      floor(x + 0.18 * dx, z + 0.18 * dz) ? 2 : 4;
    const support = (x, z, a) => {
      const c = Math.cos(a), s = Math.sin(a);
      const u = c * extent.x, v = s * extent.x;
      const w = s * extent.z, h = c * extent.z;
      const over = g?.delve ? spansWall(g.delve.map, x, z, u, v, w, h, c, s, extent) : deck && (
        !deck(x + (u + w) * 0.5, z + (h - v) * 0.5) ||
        !deck(x - (u + w) * 0.5, z - (h - v) * 0.5) ||
        !deck(x + (u - w) * 0.5, z - (h + v) * 0.5) ||
        !deck(x - (u - w) * 0.5, z + (h + v) * 0.5)
      );
      return (over ? 20 : 0) + penalty(x, z, u, -v) + penalty(x, z, -u, v) +
        penalty(x, z, w, h) + penalty(x, z, -w, -h);
    };
    let best = Infinity;
    const fit = (a, r) => {
      const u = x + r * Math.cos(a), v = z - r * Math.sin(a);
      if (r && (!floor(u, v) || (g?.clearSight && !g.clearSight(root.position, { x: u, z: v })))) return;
      let cost = 0.074 * r * r;
      if (waiting) {
        const offset = r * Math.abs(Math.cos(a - normal));
        cost += 0.39 * Math.max(0, 0.224 - offset) ** 2;
      }
      for (const q of near) {
        const dx = q.x - u, dz = q.z - v;
        const horizontal = side * dx - ahead * dz;
        const depth = (ahead * dx + side * dz) * (view.chase ? 0.49 : 0.769);
        const overlap = Math.max(0, 0.524 - Math.hypot(horizontal, depth));
        cost += overlap * overlap;
      }
      if (cost >= best) return;
      let loss = support(u, v, yaw) * 10, facing = yaw;
      if (loss) {
        if (!r) point.edge = true;
        for (const k of [1, -1, 2, -2, 3, -3, 4]) {
          const spin = yaw + k * pi / 8;
          const next = support(u, v, spin) * 10 + 0.006 * Math.abs(k);
          if (next < loss) {
            loss = next;
            facing = spin;
            if (next < 0.3) break;
          }
        }
      }
      if (near.length) cost += contact(u, v, facing);
      if (cost + loss < best) {
        best = cost + loss;
        point.x = u;
        point.z = v;
        point.yaw = facing;
      }
    };
    fit(angle, 0);
    if (best > 0)
      for (const r of [0.231, 0.346, 0.438])
        for (let i = 0; i < 8; i++) fit(angle + i * pi / 4, r);
    if (!point.edge && support(point.x, point.z, point.yaw - 0.353)) point.edge = true;
    point.cos = Math.cos(point.yaw);
    point.sin = Math.sin(point.yaw);
    groundArc(rim, point, near);
    return point;
  }
  // A printed label is an explicit order even during a strike. Physical
  // pickups and the short ground-click magnet must not divert an attack,
  // take a queued spell's aim or target a trophy held until victory.
  function allowPickup(view, gear, label = false) {
    const g = view.game, a = g.art;
    if (g.hunt?.step === 2 && g.hunt.gear === gear) return false;
    if (!FrostGlean.visible(g, gear, view.gleanMode)) return false;
    return label || !(g.h.swing > 0 || g.h.dash > 0 || g.gadget?.aim ||
      a?.held || a?.press || a?.guard || a?.cut || a?.assault || a?.released ||
      a?.recoil || a?.volley?.draw || a?.change || (a && FrostChannel.occupied(g)));
  }
  // A click on a separated object must resolve to the original drop,
  // even for several identical pieces at one battle coordinate. Labels
  // and exact enemy or objective hits have already taken precedence.
  function pickup(view, x, y) {
    const g = view.game;
    if (!view.items || !g.drops.length) return null;
    let physical, jewel;
    let nearest = Infinity, reach = 8;
    for (const item of g.drops) {
      const obj = view.items.get(item);
      if (!obj?.visible || !allowPickup(view, item.gear)) continue;
      const hit = g.range && obj.userData.solid ? Art.hills.probe(view, obj, obj.userData.solid) : obj.userData.solid?.(view.cast);
      if (hit && hit.distance < nearest) {
        nearest = hit.distance;
        physical = item;
      }
      const sign = obj.userData.jewel;
      if (sign) {
        const [u, v] = view.project(sign, sign.y);
        const d = Math.hypot(u - x, v - y);
        if (d < reach) {
          reach = d;
          jewel = item;
        }
      }
    }
    return physical || jewel;
  }
  // All steel and leather have already been baked into one rigid
  // position buffer. Take the exact extrema in the fitted pose without
  // fetching morph and skin data for every vertex of a static pickup.
  function dropBounds(fit, part) {
    const bounds = new T.Box3();
    if (!part.isMesh) return bounds.setFromObject(fit, true);
    const p = part.geometry.attributes.position.array;
    const m = part.matrixWorld.elements, lo = bounds.min, hi = bounds.max;
    for (let i = 0; i < p.length; i += 3) {
      const u = p[i], v = p[i + 1], w = p[i + 2];
      const x = m[0] * u + m[4] * v + m[8] * w + m[12];
      const y = m[1] * u + m[5] * v + m[9] * w + m[13];
      const z = m[2] * u + m[6] * v + m[10] * w + m[14];
      if (x < lo.x) lo.x = x;
      if (x > hi.x) hi.x = x;
      if (y < lo.y) lo.y = y;
      if (y > hi.y) hi.y = y;
      if (z < lo.z) lo.z = z;
      if (z > hi.z) hi.z = z;
    }
    return bounds;
  }
  // Project the lowest visible studs, blade, sole and padding on a
  // small contact map. One draw still covers both shoes or both swords.
  function impression(part, bounds, width, height) {
    const nx = Math.max(14, Math.ceil(width * 26));
    const nz = Math.max(14, Math.ceil(height * 26));
    const cells = new Float32Array(nx * nz), shadow = new Float32Array(cells.length);
    const p = part.geometry.attributes.position.array, m = part.matrixWorld.elements;
    const center = bounds.getCenter(new T.Vector3());
    const stride = 3 * Math.max(1, Math.ceil(p.length / 3600));
    for (let i = 0; i < p.length; i += stride) {
      const u = p[i], v = p[i + 1], w = p[i + 2];
      const above = m[1] * u + m[5] * v + m[9] * w + m[13] - bounds.min.y;
      if (above > 0.34) continue;
      const x = m[0] * u + m[4] * v + m[8] * w + m[12] - center.x;
      const z = m[2] * u + m[6] * v + m[10] * w + m[14] - center.z;
      const index = (((0.5 - z / height) * nz) | 0) * nx + (((0.5 + x / width) * nx) | 0);
      const density = 1 / (1 + above * 11.7);
      if (density > cells[index]) cells[index] = density;
    }
    // Compact radial footprint. A faint broad patch under the body
    // remains even where the lames arch clear of the ground.
    for (let i = 0; i < cells.length; i++) {
      if (!cells[i]) continue;
      const x = i % nx, y = (i / nx) | 0;
      for (let v = -3; v <= 3; v++) {
        if (y + v < 0 || y + v >= nz) continue;
        for (let u = -3; u <= 3; u++) {
          const weight = 1 - (u * u + v * v) / 14;
          if (weight <= 0 || x + u < 0 || x + u >= nx) continue;
          const j = i + v * nx + u;
          const density = cells[i] * weight * weight * weight;
          if (density > shadow[j]) shadow[j] = density;
        }
      }
    }
    const rgba = new Uint8Array(cells.length * 4);
    for (let i = 0; i < shadow.length; i++) {
      const x = (i % nx + 0.5) * 2 / nx - 1, y = (((i / nx) | 0) + 0.5) * 2 / nz - 1;
      const curve = 1 - x * x - y * y;
      const body = curve > 0 ? curve : 0;
      rgba[i * 4] = 6;
      rgba[i * 4 + 1] = 4;
      rgba[i * 4 + 2] = 14;
      const edge = i < nx || i >= shadow.length - nx || i % nx === 0 || i % nx === nx - 1;
      const density = 239 * shadow[i] + 67 * body * body;
      rgba[i * 4 + 3] = edge ? 0 : density >= 255 ? 255 : density;
    }
    return { rgba, nx, nz };
  }
  function contactShade(part, bounds, extent, record) {
    const width = Math.max(0.49, extent.x * 1.75), height = Math.max(0.55, extent.z * 1.66);
    const lamp = Art.shadow(width, height, 0.87);
    if (part.isMesh) {
      const imprint = record?.shade ?? impression(part, bounds, width, height);
      if (record) record.shade = imprint;
      const map = new T.DataTexture(imprint.rgba, imprint.nx, imprint.nz);
      map.magFilter = map.minFilter = T.LinearFilter;
      map.colorSpace = T.SRGBColorSpace;
      map.needsUpdate = true;
      lamp.material.map = map;
    }
    return lamp;
  }
  function drop(gear, view) {
    const slot = gear.slot, skin = gear.imprint?.skin || 0;
    const root = new T.Group(), mark = new T.Group();
    const part = castoff(gear, view, root);
    const [span, pitch, side, bank] = resting[slot][skin];
    // A raised seal sits under the reversed blade of a matched pair.
    const embossed = slot === 0 && skin === 6 && gear.imprint?.hallmark;
    const rest = new T.Group(), token = new T.Group(), fit = new T.Group();
    fit.add(part);
    fit.rotation.set(pitch, embossed ? 0.061 : side, bank);
    fit.scale.setScalar(span / 2.317);
    // Rest angle and scale match on a common piece. Its immutable
    // support box can be reused even if the live instance is mid-bounce.
    const record = casting.get(root);
    let bounds = record?.bounds;
    if (!bounds) {
      fit.updateMatrixWorld(true);
      bounds = dropBounds(fit, part);
      if (record) record.bounds = bounds;
    }
    const extent = bounds.getSize(new T.Vector3());
    // Use the actual lowest vertex, including a spiked boss, heel or
    // projecting crossguard. Shallow shadows sit below the contact patch.
    bounds.getCenter(fit.position).negate();
    fit.position.y = -bounds.min.y;
    const shade = contactShade(part, bounds, extent, record);
    shade.position.y = -0.006;
    token.add(fit);
    rest.add(token, shade);
    root.add(rest, mark);
    const sign = new T.Vector3();
    const radius = 0.329 + 0.138 * span;
    const point = Math.max(0.501, extent.y + 0.136) + gear.tier * 0.044;
    const badge = dropSeal(gear, radius, point);
    mark.add(badge);
    const rim = { sign: mark, peers: new Set(), radius, badge, tag: null, turn: 0 };
    mark.position.y = 0.023;
    rest.position.y = -0.023;
    const stone = gear.slot === 2 || gear.slot === 10;
    const weight = slot === 8 ? 0.024 : stone ? 0.348 : slot === 4 ? 0.281 : 0.163;
    const height = slot === 8 ? 0.149 : stone ? 0.362 : 0.293;
    const land = Math.sqrt((2 * height) / 9.81), echo = land * weight * 2;
    let born, origin, target = null, done = false, detail;
    root.userData.jewel = sign;
    // Test the cut-stone faces at their actual depth. Otherwise the
    // blade behind a neighbour's raised jewel would steal that click in
    // the overhead camera. Ignore the floor rings, shadows and thin stem.
    const lowerTip = (0.038 + 0.006 * gear.tier) * 1.61 + 0.019;
    root.userData.solid = (ray) => ray.intersectObject(root, true).find(({ object, point: hit }) => {
      if (!object.visible || !object.isMesh || object === shade) return false;
      if (object === badge || object === target) return mark.visible && hit.y >= sign.y - lowerTip;
      return object.material.blending !== T.AdditiveBlending;
    });
    root.userData.shutter = (hide) => { mark.visible = !hide; };
    root.userData.animate = (t) => {
      const g = view?.game;
      const motion = view?.feedback !== 0;
      const aim = view?.camera?.position;
      const parallel = view?.camera?.isOrthographicCamera && view.camera.matrixWorld.elements;
      const turn = parallel ? Math.atan2(parallel[8], parallel[10]) :
        aim ? Math.atan2(aim.x - root.position.x, aim.z - root.position.z) : 0;
      mark.rotation.y = turn;
      if (born === undefined) {
        born = t;
        origin = turn + facing[slot] + 0.124 * Math.sin(3 * root.position.x + root.position.z);
        const foot = berth(view, root, turn, origin, extent, rim, gear);
        root.userData.foot = foot;
        origin = foot.yaw;
        mark.position.x = rest.position.x = foot.x - root.position.x;
        mark.position.z = rest.position.z = foot.z - root.position.z;
        if (view?.roadSurface) {
          const lift = Math.max(0, view.roadSurface(foot.x, foot.z));
          mark.position.y += lift;
          rest.position.y += lift;
        }
      }
      sign.set(-0.411 * radius * Math.sin(turn), point, -0.411 * radius * Math.cos(turn));
      sign.add(mark.position).add(root.position);
      if (!done) {
        const dt = Math.max(0, t - born);
        done = !motion || dt >= land + echo;
        const u = Math.min(1, dt / land), v = Math.max(0, (dt - land) / echo);
        // Fall from the apex. The second arc uses a lower velocity on
        // both axes so the piece never skates once it has come to rest.
        const rise = done ? 0 : u < 1 ? 1 - u * u : 4 * weight * weight * v * (1 - v);
        const twist = done ? 0 : (1 - dt / (land + echo)) ** 2;
        rest.rotation.y = origin - (root.userData.foot.edge ? 0 : 0.353 * twist);
        token.position.y = height * rise;
        shade.material.opacity = 0.87 - rise * 0.53;
        shade.scale.setScalar(1 + 0.437 * rise);
      }
      const pinned = g && FrostGlean.get(g) === gear;
      if (pinned && !target) {
        target = rim.tag = dropSeal(gear, radius, point, true);
        target.visible = false;
        mark.add(target);
      }
      if (target && target.visible !== !!pinned) {
        target.visible = !!pinned;
        for (const other of rim.peers) shadeRim(other);
        if (rim.peers.size || target.userData.alpha) shadeRim(rim);
      }
      if (rim.peers.size && Math.abs(turn - rim.turn) > 0.017) shadeRim(rim);
      const show = !g || FrostGlean.visible(g, gear, view.gleanMode);
      badge.material.opacity = (show ? 0.916 : 0.617) +
        (motion && show ? 0.077 * Math.sin(2.868 * (t - born)) : 0);
      const level = Art.detail === "auto" && !pinned && (!view?.chase || g?.drops.length > 5)
        ? "fast" : Art.detail;
      if (part.isMesh && detail !== level && !view?.frozen) {
        detail = level;
        Art.contours.choose(part, detail);
      }
    };
    return root;
  }

  function binding() {
    const f = new Form(),
      rand = Art.random(712);
    for (let i = 0; i < 11; i++) {
      const a = (tau * i) / 11,
        dx = Math.sin(a),
        dz = Math.cos(a);
      Art.crystal(
        f,
        dx * 0.361,
        0,
        dz * 0.361,
        0.414 + rand() * 0.493,
        0.122 + rand() * 0.085,
        dx * 0.18,
        dz * 0.18,
        rand,
      );
    }
    const group = f.bake();
    const glow = halo(0x59d7ff, 2.1, 0.55);
    glow.position.y = 0.37;
    group.add(glow);
    return group;
  }
  function weather(zone, pots = [], shower = null) {
    const snow = zone === 2,
      fire = zone === 1;
    const rand = Art.random(533 + zone),
      n = snow ? 756 : fire ? 371 : shower ? 49 : 284;
    const count = n + pots.length * 14;
    const attr = new T.BufferAttribute(new Float32Array(count * 3), 3);
    // Preserve the seeded trajectory in double precision. The pot may
    // move, but each spark always follows its own fixed radial direction.
    const seeds = new Float64Array(n * 4);
    for (let i = 0; i < seeds.length; i += 4) {
      seeds[i] = rand() * 38 - 19;
      seeds[i + 1] = rand() * 11;
      seeds[i + 2] = rand() * 38 - 19;
      seeds[i + 3] = 0.63 + rand();
    }
    const embers = Array.from({ length: count - n }, (_, i) => {
      const start = rand(),
        a = rand() * tau;
      return { p: pots[i % pots.length], start, a, k: 0.6 + rand() * 0.78, dx: Math.sin(a), dz: Math.cos(a) };
    });
    const geo = new T.BufferGeometry();
    const shades = new T.BufferAttribute(new Float32Array(count * 4), 4).setUsage(T.DynamicDrawUsage);
    geo.setAttribute("color", shades);
    tint.set(fire ? 0xff9a31 : zone === 0 ? 0xe4dbc2 : 0xfff9f0);
    for (let i = 0; i < n; i++) shades.setXYZW(i, tint.r, tint.g, tint.b, 0.894);
    const emberTint = new T.Color([0xffb66e, 0xff9b39, 0xffdb99, 0xffac57][zone] ?? 0xffffff);
    geo.setAttribute("position", attr.setUsage(T.DynamicDrawUsage));
    const points = new T.Points(
      geo,
      new T.PointsMaterial({
        map: Art.haze,
        transparent: true,
        vertexColors: true,
        size: fire ? 6.9 : snow ? 5.7 : 4.8,
        sizeAttenuation: false,
        opacity: fire ? 0.93 : snow ? 0.84 : 0.73,
        depthWrite: false,
        blending: T.AdditiveBlending,
      }),
    );
    points.frustumCulled = false;
    if (shower) points.add(shower);
    points.userData.advance = (t, feedback, quality) => {
      shower?.userData.advance(t, feedback, quality);
      for (let i = 0; i < n; i++) {
        const j = i * 4,
          x = seeds[j],
          y = seeds[j + 1],
          z = seeds[j + 2],
          u = t * seeds[j + 3];
        const travel = (y + u * (fire ? 1.64 : snow ? 1.04 : 0.54)) % 11;
        attr.setXYZ(
          i,
          x + Math.sin(u * 0.88 + y) * 0.58,
          (fire || zone === 0 ? travel : 11 - travel) - 0.09,
          z + Math.cos(u * 0.67 + x) * 0.48,
        );
      }
      for (let i = 0; i < embers.length; i++) {
        const { p, start, a, k, dx, dz } = embers[i],
          u = (start + t * k * 0.73) % 1;
        const size = p.k ?? 1;
        const r = size * (0.282 + 0.141 * Math.sin(11 * u + a));
        attr.setXYZ(i + n, p.x + dx * r + u * 0.234, p.y + u * 1.624 * size, p.z + dz * r);
        shades.setXYZW(i + n, emberTint.r, emberTint.g, emberTint.b, 1 - u * u);
      }
      attr.needsUpdate = true;
      if (embers.length) {
        // Snow and ash keep their tint. A skipped paint may leave the
        // previous upload pending, so replace the same tail each time.
        shades.clearUpdateRanges();
        shades.addUpdateRange(n * 4, embers.length * 4);
        shades.needsUpdate = true;
      }
    };
    return points;
  }
  function smoke(position) {
    const n = 11,
      geo = new T.BufferGeometry();
    const vertices = new T.BufferAttribute(new Float32Array(n * 12), 3).setUsage(T.DynamicDrawUsage);
    const shades = new T.BufferAttribute(new Float32Array(n * 16), 4).setUsage(T.DynamicDrawUsage);
    const uv = [],
      indices = [];
    for (let i = 0; i < n; i++) {
      const k = i * 4;
      indices.push(k, k + 1, k + 2, k, k + 2, k + 3);
      uv.push(0, 0, 1, 0, 1, 1, 0, 1);
    }
    geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    geo.setAttribute("position", vertices);
    geo.setAttribute("color", shades);
    geo.setIndex(indices);
    geo.boundingSphere = new T.Sphere(new T.Vector3(0.41, 1.39, 0), 3.5);
    const plume = new T.Mesh(
      geo,
      new T.MeshBasicMaterial({ vertexColors: true, map: Art.haze, depthWrite: false, transparent: true }),
    );
    plume.position.copy(position);
    const right = new T.Vector3(),
      up = new T.Vector3();
    plume.userData.advance = (t, camera) => {
      right.setFromMatrixColumn(camera.matrixWorld, 0);
      up.setFromMatrixColumn(camera.matrixWorld, 1);
      for (let i = 0; i < n; i++) {
        const a = (i / n + t * 0.41) % 1;
        const r = 0.35 + 1.17 * a;
        const x = (i % 2 ? 1 : -1) * 0.18 + a * (0.94 + 0.26 * Math.sin(t * 1.3 + i));
        for (let j = 0; j < 4; j++) {
          const dx = j === 1 || j === 2 ? r : -r,
            dy = j < 2 ? -r : r;
          vertices.setXYZ(
            i * 4 + j,
            x + dx * right.x + dy * up.x,
            a * 2.8 + dy * up.y,
            -0.37 * a + dx * right.z + dy * up.z,
          );
          shades.setXYZW(i * 4 + j, 0.365, 0.401, 0.476, 0.41 * (1 - a));
        }
      }
      vertices.needsUpdate = shades.needsUpdate = true;
    };
    return plume;
  }
  return { Strokes, binding, weather, smoke, cast, lightning, eruption, warning, missile, drop, allowPickup, pickup, cinder };
})();
