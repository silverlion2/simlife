"use strict";
// Live fittings on the nine courts. Every mount is assembled before
// pursuit visits the scene. Changing rooms never swaps an object out
// from underneath its material, clipping or disposal pass.
(() => {
  const { T, pi, tau, Form, lit, random } = Art;
  const {
    scene,
    clock,
    palette,
    batch,
    bay,
    polygon,
    ribbon,
    lancet,
    profile,
    loop,
    seal,
    chain,
    shine,
    shard,
    flame,
    pennon,
  } = Art.ruins;
  const { sin, cos, hypot, abs, min, max, atan2 } = Math;
  const { half, link } = FrostTrail;
  const origin = bay(0, 0);
  const sides = [-1, 1];
  const smooth = (x) => x * x * (3 - 2 * x);
  const limit = (x) => max(0, min(1, x));
  // A change of quality, a rebuilt view or a reduced-motion frame must
  // show the current state immediately. Only animate an edge we witnessed.
  function linkage(engaged, rate) {
    let since = engaged ? -1 : null;
    return (now, on) => {
      if (!on) {
        since = null;
        return 0;
      }
      if (since === null) since = now;
      if (!now || now < since) since = -1;
      return since < 0 ? 1 : limit((now - since) * rate);
    };
  }
  function add(g, o, name) {
    if (name) o.name = name;
    g.add(o);
    return o;
  }
  function piece(g, m, name, draw, shadows = false) {
    const f = new Form();
    draw(f);
    return add(g, batch(f, m, name, shadows));
  }
  function position(q, x, y, z, a = 0) {
    q.position.set(x, y, z);
    q.rotation.y = a;
    return q;
  }
  function portcullis(m) {
    // The sill marks the exact threshold. Seat the uprights on the far
    // side of that sill, braced to its teeth. This leaves the fighter's
    // torso visible even standing against the southern stop in plan.
    const f = new Form(),
      p = bay(0, 0.387);
    const wax = m.plate(3, 0xff7664, 4.1),
      rng = random(12143);
    const pin = link + 0.065;
    for (const s of sides) {
      const x = s * pin;
      f.box(m.char, ...p(x, 0.473), 0.134, 0.932, 0.128);
      f.box(m.iron, ...p(x, 0.829), 0.188, 0.217, 0.181);
      f.box(m.brim, ...p(x, 0.956), 0.218, 0.053, 0.223);
      f.box(m.rust, ...p(x, 0.248), 0.177, 0.208, 0.182);
      shard(f, m.iron, p, x, 0.981, 0, 0.088, 0.084, 0.078);
      shard(f, lit(0xff6937), p, x, 0.834, -0.093, 0.049, 0.078, 0.016);
      f.box(lit(0xc63d21), ...p(x, 0.928), 0.193, 0.023, 0.187);
      f.beam(m.rust, p(x, 0.382), [x * 0.849, 0.057, 0], 0.057);
      f.beam(m.brim, p(x, 0.071), [x * 0.841, 0.071, 0], 0.068);
      const u = s * 1.427;
      // The cloth hangs on the upper, sagging chain.
      pennon(f, m, p, u, 0.687, -0.043, 0.428, 0.642, wax, rng);
      shard(f, m.brass, p, u, 0.498, -0.061, 0.067, 0.112, 0.018);
      shard(f, lit(0xb92b14), p, u, 0.502, -0.076, 0.031, 0.066, 0.019);
      for (let i = 0; i < 3; i++) {
        const dx = s * (0.672 + 0.153 * i),
          y = 0.399 + 0.013 * i;
        f.beam(m.iron, [dx, 0.077, 0.026], p(dx, y, 0.018), 0.054, 0.043);
        shard(f, m.brim, p, dx, y, 0.018, 0.046, 0.091, 0.052);
      }
      chain(f, m, p, [x, 0.431, 0.037], [0, 0.278, 0.04], 0.135, 8, m.iron, 1.219);
      shine(f, p, u, -0.206, 0.618, 0xff381a, 0.228);
      f.box(m.char, s * 1.045, 0.056, 0, 2.08, 0.089, 0.132);
      for (let i = 0; i < 4; i++) {
        const dx = s * (0.468 + i * 0.406);
        shard(f, m.brim, origin, dx, 0.115, 0, 0.113, 0.077, 0.061);
        shard(f, lit(0xbe3b21), origin, dx, 0.132, -0.041, 0.055, 0.034, 0.023);
      }
    }
    chain(f, m, p, [-pin, 0.818, 0], [pin, 0.818, 0], 0.321, 17, m.plate(0, 0xffdeba, 5.26), 1.367);
    f.box(m.iron, ...p(0, 0.443, -0.033), 0.489, 0.478, 0.121, 0, 0, pi / 4);
    f.box(m.hot(5, 0xd24b2a, 1.18), ...p(0, 0.443, -0.081), 0.43, 0.43, 0.042, 0, 0, pi / 4);
    f.box(m.brass, ...p(0, 0.443, -0.109), 0.391, 0.391, 0.053, 0, 0, pi / 4);
    f.box(wax, ...p(0, 0.443, -0.14), 0.303, 0.303, 0.039, 0, 0, pi / 4);
    shard(f, lit(0xf64e1f), p, 0, 0.449, -0.161, 0.054, 0.147, 0.014);
    for (const s of sides) {
      f.beam(m.brass, p(0, 0.425, -0.169), p(s * 0.108, 0.511, -0.17), 0.021);
      shard(f, m.iron, p, s * 0.281, 0.446, -0.109, 0.059, 0.061, 0.031);
    }
    shine(f, p, 0, -0.221, 0.932, 0xff3514, 0.317);
    return batch(f, m, "toll-chain", false);
  }
  function barriers(root, m, t) {
    const first = portcullis(m);
    // At most four exits close at once. All gates share these buffers.
    const doors = Array.from({ length: 4 }, (_, i) => add(root, i ? first.clone() : first, "bars-" + i));
    let active,
      at = -1;
    const initial = t.active;
    for (const d of doors) d.visible = false;
    return (time, motion) => {
      if (active !== t.active) {
        at = active === undefined && initial === t.active ? -1 : time;
        active = t.active;
        const room = t.rooms[active];
        for (let i = 0; i < doors.length; i++) {
          const d = doors[i],
            to = t.rooms[room?.links[i]];
          d.visible = !!to;
          if (to) {
            const a = atan2(to.x - room.x, to.z - room.z);
            position(d, room.x + (half + 0.066) * sin(a), 0, room.z + (half + 0.066) * cos(a));
            d.rotation.order = "YXZ";
            d.rotation.y = a;
          }
        }
      }
      if (active < 0) return;
      if (!motion || time < at) at = -1;
      const rise = at < 0 ? 0 : 1 - smooth(limit((time - at) * 5.65));
      // The chain lifts from the bridge recess, never from the arena.
      for (const d of doors) if (d.visible) d.rotation.x = rise * 1.331;
    };
  }

  // In overhead view the focussing mechanism opens a small silhouette
  // around the hero, not a whole flattened/telescoping building. The
  // real 3D camera applies its own eye-to-target cut on top of this.
  function clearSight(t) {
    const hero = { value: new T.Vector2() },
      hearth = { value: new T.Vector4() };
    const lamps = t.rooms.filter((r) => r.kind === "light").sort((a, b) => a.x - b.x);
    const cell = t.rooms.find((r) => r.kind === "rescue");
    const taper = { value: new T.Vector4(cell.x + 0.632, 0.627, cell.z + 0.347, 0) };
    const cache = new Map();
    function cut(src) {
      if (cache.has(src)) return cache.get(src);
      const copy = src.clone();
      copy.customProgramCacheKey = () => "quay-aperture:" + src.customProgramCacheKey();
      copy.onBeforeCompile = (shader, renderer) => {
        src.onBeforeCompile(shader, renderer);
        shader.uniforms.pilot = hero;
        shader.vertexShader =
          "varying vec3 pilotView;\n" +
          shader.vertexShader.replace(
            "#include <project_vertex>",
            "#include <project_vertex>\npilotView=(modelMatrix*vec4(transformed,1.)).xyz;",
          );
        shader.fragmentShader =
          "varying vec3 pilotView; uniform vec2 pilot;\n" +
          shader.fragmentShader.replace(
            "#include <clipping_planes_fragment>",
            `
            #include <clipping_planes_fragment>
            if(isOrthographic&&pilotView.y>.138){
              vec3 q=(viewMatrix*vec4(pilotView-vec3(pilot.x,1.,pilot.y),0.)).xyz;
              float d=length(q.xy*vec2(.927,.726));
              float cover=smoothstep(-1.,-.24,q.z)*(1.-smoothstep(.702,1.281,d));
              float grain=fract(dot(gl_FragCoord.xy,vec2(.569840296,.754877666)));
              if(cover>grain)discard;
            }
          `,
          );
        if (src.isMeshBasicMaterial) return;
        // Interior bounced light belongs to the fitting; it never
        // invalidates a cached exterior or relights the sleeping court.
        shader.uniforms.hearth = hearth;
        shader.uniforms.taper = taper;
        shader.fragmentShader =
          "uniform vec4 hearth;uniform vec4 taper;\n" +
          shader.fragmentShader.replace(
            "#include <opaque_fragment>",
            `
            vec3 lightAt=pilotView;
            bool lock=abs(lightAt.x)<2.3&&abs(lightAt.z+16.)<2.;
            if(lock){
              lightAt=vec3(sign(lightAt.x)*1.208,1.523,-15.54);
            }else{
              lightAt=lightAt.x<0.?vec3(-16.,1.45,hearth.z):vec3(16.,1.45,hearth.w);
            }
            float burn=lightAt.x<0.?hearth.x:hearth.y;
            vec3 candle=taper.xyz-pilotView;
            if(dot(candle,candle)<2.31){
              lightAt=taper.xyz;
              burn=taper.w;
            }
            vec3 toLamp=(viewMatrix*vec4(lightAt-pilotView,0.)).xyz;
            float d2=max(.181,dot(toLamp,toLamp));
            float faceLamp=max(.124,dot(normal,toLamp*inversesqrt(d2)));
            vec3 goldReflection=vec3(1.,.345,.079)*(vec3(.047)+diffuseColor.rgb);
            outgoingLight+=goldReflection*burn*(1.-smoothstep(.2,2.31,d2))*faceLamp/d2;
            #include <opaque_fragment>
          `,
          );
      };
      cache.set(src, copy);
      return copy;
    }
    return {
      fit(o) {
        o.traverse((node) => {
          if (node.isMesh && !node.material.transparent) node.material = cut(node.material);
        });
      },
      update(h, time) {
        hero.value.set(h.x, h.z);
        const k = 0.723 + 0.057 * sin(time * 7.271) + 0.028 * sin(time * 13);
        hearth.value.set(lamps[0].cleared ? k : 0, lamps[1].cleared ? k : 0, lamps[0].z, lamps[1].z);
        taper.value.w = cell.cleared ? 0 : 0.393 * k;
      },
    };
  }
  function medallion(f, m, p, x, y, z, h, w, c) {
    const top = p(x, y + h, z),
      bottom = p(x, y - h, z);
    for (const s of sides) {
      const side = p(x + s * w, y, z);
      polygon(f, c, [top, side, bottom]);
      f.beam(m.brim, top, side, 0.025);
      f.beam(m.brim, bottom, side, 0.025);
    }
    shard(f, m.brass, p, x, y, z + 0.018, w * 0.451, h * 0.426, w * 0.171);
  }
  function crown(f, m, p, x, y, z, w, h, paint = m.brim) {
    profile(
      f,
      paint,
      p,
      x,
      z,
      [
        [y, w * 0.84],
        [y + h * 0.13, w],
        [y + h * 0.264, w * 0.62],
        [y + h * 0.37, w * 0.67],
        [y + h, w * 0.031],
      ],
      6,
    );
  }

  function beacon(g, body, t, r, m) {
    const p = origin;
    const tint = [m.patina, m.rust, m.iron][m.n];
    const shape = [0x47655d, 0x953c26, 0x6f84a6][m.n];
    piece(body, m, "lampstand", (f) => {
      profile(
        f,
        m.lining,
        p,
        0,
        0,
        [
          [0.017, 0.883],
          [0.134, 0.886],
          [0.219, 0.76],
          [0.304, 0.762],
        ],
        8,
      );
      profile(
        f,
        m.brim,
        p,
        0,
        0,
        [
          [0.283, 0.772],
          [0.33, 0.782],
          [0.381, 0.727],
        ],
        8,
      );
      profile(
        f,
        m.stone,
        p,
        0,
        0,
        [
          [0.37, 0.704],
          [0.548, 0.566],
          [0.717, 0.514],
          [0.766, 0.618],
        ],
        8,
      );
      profile(
        f,
        m.iron,
        p,
        0,
        0,
        [
          [0.727, 0.63],
          [0.832, 0.733],
          [0.91, 0.69],
          [0.95, 0.513],
        ],
        8,
      );
      profile(
        f,
        m.brass,
        p,
        0,
        0,
        [
          [0.858, 0.712],
          [0.898, 0.719],
        ],
        8,
      );
      profile(
        f,
        tint,
        p,
        0,
        0,
        [
          [1.984, 0.648],
          [2.125, 0.771],
          [2.178, 0.752],
        ],
        8,
      );
      profile(
        f,
        m.brass,
        p,
        0,
        0,
        [
          [2.121, 0.787],
          [2.166, 0.781],
          [2.193, 0.717],
        ],
        8,
      );
      profile(
        f,
        m.char,
        p,
        0,
        0,
        [
          [2.16, 0.74],
          [2.264, 0.59],
          [2.469, 0.354],
          [2.82, 0.139],
        ],
        8,
      );
      profile(
        f,
        tint,
        p,
        0,
        0,
        [
          [2.442, 0.405],
          [2.491, 0.391],
          [2.729, 0.183],
          [2.822, 0.145],
        ],
        8,
      );
      profile(
        f,
        m.brass,
        p,
        0,
        0,
        [
          [2.711, 0.195],
          [2.762, 0.177],
          [2.815, 0.153],
        ],
        8,
      );
      crown(f, m, p, 0, 2.794, 0, 0.157, 0.47);
      for (let i = 0; i < 4; i++) {
        const q = p.offset(0, 0, (i * pi) / 2);
        const front = q.offset(0, 0.513);
        lancet(f, m.brim, front, 1.613, 0.438, 0.493, 0.05, 0.073, 5, { open: true });
        const edge = q.offset(0, 0, pi / 4);
        profile(
          f,
          m.iron,
          edge,
          0,
          0.709,
          [
            [0.162, 0.094],
            [0.339, 0.069],
            [0.727, 0.108],
            [0.921, 0.076],
            [1.976, 0.067],
            [2.173, 0.098],
          ],
          6,
        );
        profile(
          f,
          m.brass,
          edge,
          0,
          0.709,
          [
            [0.873, 0.094],
            [0.927, 0.098],
            [0.97, 0.061],
          ],
          6,
        );
        crown(f, m, edge, 0, 2.101, 0.709, 0.096, 0.351);
        f.sweep(
          m.brim,
          [
            edge(0, 2.133, 0.704, 0.032),
            edge(0, 2.384, 0.493, 0.041),
            edge(0, 2.704, 0.237, 0.021),
            edge(0, 2.813, 0.132, 0.017),
          ],
          5,
        );
        for (const s of sides) {
          const x = s * 0.417;
          f.beam(m.brim, q(x, 0.927, 0.513), q(x, 1.63, 0.513), 0.034);
          f.beam(tint, q(x, 0.968, 0.513), q(s * 0.147, 1.091, 0.513), 0.027);
        }
        medallion(f, m, q, 0, 1.208, 0.517, 0.187, 0.129, m.char);
        shard(f, m.brass, q, 0, 0.493, 0.579, 0.081, 0.155, 0.066);
        shard(f, m.brim, q, 0, 1.898, 0.506, 0.068, 0.216, 0.042);
      }
      localFittings(f, m, false);
    });
    const cold = piece(body, m, "shuttered", (f) => {
      profile(
        f,
        m.plate(0, shape, 1.23),
        p,
        0,
        0,
        [
          [0.886, 0.54, 0.39],
          [1.329, 0.535, 0.875],
          [1.91, 0.52, 0.57],
          [2.011, 0.47, 0.21],
        ],
        8,
      );
      for (let i = 0; i < 4; i++) {
        const q = p.offset(0, 0, (i * pi) / 2);
        shard(f, lit(0xff9226), q, 0, 1.207, 0.544, 0.026, 0.054, 0.024);
        for (const s of sides) f.beam(tint, q(s * 0.231, 0.929, 0.498), q(s * 0.231, 1.796, 0.498), 0.032);
      }
    });
    const hot = piece(body, m, "amber-glass", (f) => {
      profile(
        f,
        m.hot(5, 0xff942f, 1.19),
        p,
        0,
        0,
        [
          [0.906, 0.463, 0.233],
          [1.133, 0.48, 0.639],
          [1.328, 0.494, 0.942],
        ],
        8,
      );
      profile(
        f,
        m.hot(5, 0xffd77c, 1.27),
        p,
        0,
        0,
        [
          [1.311, 0.49, 0.92],
          [1.517, 0.488, 1.57],
          [1.722, 0.478, 1.063],
          [1.991, 0.46, 0.361],
        ],
        8,
      );
      for (let i = 0; i < 4; i++) {
        const q = p.offset(0, 0, (i * pi) / 2);
        const edges = [
          q(0, 1.237, 0.469),
          q(0.161, 1.51, 0.469),
          q(0.008, 1.812, 0.469),
          q(-0.161, 1.51, 0.469),
        ];
        f.face(m.hot(5, 0xfff5cb, 1.45), edges, undefined, [0.911, 1.13, 0.61, 1.169]);
        for (let j = 0; j < 4; j++) f.beam(m.brim, edges[j], edges[(j + 1) % 4], 0.017);
        for (const s of sides) f.beam(m.brim, q(s * 0.252, 0.929, 0.486), q(s * 0.241, 1.789, 0.486), 0.021);
      }
      if (m.n === 1) {
        for (const s of sides) {
          profile(
            f,
            m.hot(5, 0xff823b, 1.214),
            p,
            s * 0.821,
            -0.052,
            [
              [2.25, 0.103],
              [2.309, 0.089],
            ],
            8,
          );
          flame(f, m, p, s * 0.821, 2.831, -0.048, 0.483);
        }
      }
      profile(
        f,
        lit(0xffac4a),
        p,
        0,
        0,
        [
          [2.497, 0.386],
          [2.571, 0.323],
        ],
        8,
      );
      flame(f, m, p, 0, 3.137, 0, 0.75);
      f.glow(0, 3.325, 0, 0xff8425, 1.16, 0.49);
      Art.ruins.beaconLinks(f, m, t, r);
    });
    const aura = add(hot, Art.halo(0xffab43, 3.77, 0.572));
    aura.position.set(0, 1.519, 0);
    const unshade = shutters(body, m);
    const spill = piece(g, m, "lamp-pool", (f) => {
      shine(f, p, 0, 0, 4.207, 0xff6a16, 0.289, 0.025);
      shine(f, p, 0, 0, 2.709, 0xffab4b, 0.313, 0.026);
      for (let i = 0; i < 4; i++) {
        const q = p.offset(0, 0, (i * pi) / 2);
        shine(f, q, 0, 1.032, 1.703, 0xffac3d, 0.113, 0.024);
      }
    });
    // The invitation to chase is the actual 2.44 m brink. Its red
    // copper teeth face inwards. The gold safe cone belongs to bellWake.
    const arrow = lit(0xc15b32);
    const invitation =
      t.night &&
      piece(g, m, "call-distance", (f) => {
        for (let j = 0; j < 12; j++) {
          const a = (tau * j) / 12;
          loop(f, m.rust, p, 0.023, 2.394, 0.046, 4, 0.438, a + 0.043);
          const q = p.offset(0, 0, a);
          f.face(m.brim, [
            q(0, 0.024, 2.44),
            q(0.146, 0.024, 2.347),
            q(0, 0.024, 2.059),
            q(-0.146, 0.024, 2.347),
          ]);
          for (const s of sides) {
            polygon(f, arrow, [q(0, 0.028, 2.112), q(0, 0.028, 2.253), q(s * 0.139, 0.028, 2.357)]);
          }
        }
      });
    const tips = invitation?.children.find((o) => o.material === arrow.material)?.geometry.attributes.color;
    const dull = new T.Color(arrow.tint),
      hotCopper = new T.Color(0xff8952);
    let answered = false;
    const shutter = linkage(r.cleared, 1.417);
    return (time, hero) => {
      const on = r.cleared;
      hot.visible = spill.visible = on;
      cold.visible = !on;
      if (invitation) {
        invitation.visible = on && t.night.state === "hunt";
        // The live pursuit owns the range test. Light only the fitting
        // which has attracted the bell, including a change of target.
        const hurry = invitation.visible && t.night.goal === r.id && !!t.night.hurry;
        if (tips && answered !== hurry) {
          const tone = hurry ? hotCopper : dull;
          for (let i = 0; i < tips.count; i++) tips.setXYZ(i, tone.r, tone.g, tone.b);
          tips.needsUpdate = true;
          answered = hurry;
        }
      }
      const phase = shutter(time, on);
      unshade(phase);
      if (!on) return;
      const pulse = sin(pi * phase);
      const pool = 0.629 + 0.371 * phase + 0.193 * pulse;
      spill.scale.set(pool, 1, pool);
      const d = hypot(r.x - hero.x, r.z - hero.z);
      aura.material.opacity =
        (0.61 + 0.064 * sin(time * 7.38) + 0.039 * sin(time * 13.69) + 0.131 * pulse) *
        (0.28 + 0.72 * limit((d - 0.58) * 0.619));
    };
  }

  // Motifs continue from the two tall lanterns to the vault they open.
  // All fittings sit in the same batch as their mount. None of them is
  // a freestanding post in the room or part of the bell's telegraph.
  function stag(f, m, p, high) {
    const rng = random(high ? 73 : 29);
    const bronze = m.plate(1, 0xe6daaf, 1.242);
    for (const s of sides) {
      const at = (x, y, z, r) =>
        high
          ? p(s * (0.136 + x * 1.174), 3.136 + y * 0.786, 0.389 + z, r)
          : p(s * (0.291 + x * 0.643), 2.31 + y * 1.241, 0.096 + z, r * 0.733);
      const beam = [
        at(0, 0, 0, 0.083),
        at(0.326, -0.027, 0.001, 0.061),
        at(0.674, 0.012, 0.039, 0.054),
        at(0.909, 0.168, 0.017, 0.048),
        at(1.024, 0.343, 0.013, 0.044),
        at(1.018, 0.572, -0.012, 0.031),
        at(0.936, 0.767, -0.014, 0.002),
      ];
      f.sweep(bronze, beam, 6);
      f.sweep(
        m.brim,
        [
          at(0.257, -0.02, 0.007, 0.052),
          at(0.379, 0.152, 0.031, 0.036),
          at(0.423, 0.336, 0.051, 0.027),
          at(0.381, 0.493, 0.059, 0.002),
        ],
        5,
      );
      f.sweep(
        bronze,
        [
          at(0.639, 0.008, 0.022, 0.043),
          at(0.708, 0.213, 0.013, 0.031),
          at(0.68, 0.361, 0.036, 0.028),
          at(0.59, 0.651, 0.086, 0.001),
        ],
        5,
      );
      f.sweep(
        m.brim,
        [at(0.939, 0.196, 0.001, 0.034), at(1.183, 0.391, 0.047, 0.023), at(1.246, 0.582, 0.024, 0.001)],
        5,
      );
      const anchor = high ? 1.211 : 0.596;
      const h = high ? 2.091 : 2.141;
      Art.ruins.ivy(f, m, p, s * anchor, h, high ? 0.359 : 0.423, s === 1 ? 0.678 : 0.923, rng);
      if (high) {
        f.sweep(
          m.patina,
          [
            p(s * 1.3, 2.114, 0.32, 0.078),
            p(s * 1.423, 2.27, 0.395, 0.042),
            p(s * 1.631, 2.384, 0.315, 0.041),
            p(s * 1.692, 2.583, 0.271, 0.016),
          ],
          5,
        );
        if (s === -1) Art.ruins.rook(f, p, -1.553, 2.386, 0.311, 1.224);
      }
    }
  }
  function handwheel(f, m, p, x, y, z, r) {
    const q = p.offset(x, z);
    seal(f, m.char, q, y, 0.008, r, r * 0.293, 16);
    seal(f, m.rust, q, y, 0.019, r * 0.927, r * 0.164, 16);
    seal(f, m.brass, q, y, 0.024, r * 0.849, r * 0.034, 16);
    for (let i = 0; i < 5; i++) {
      const a = 2.213 + (tau * i) / 5;
      const dx = r * sin(a),
        dy = r * cos(a);
      f.beam(m.brim, q(0, y, 0.006), q(0.893 * dx, y + 0.893 * dy, 0.02), 0.107 * r, 0.107 * r);
      shard(f, m.iron, q, 0.853 * dx, y + 0.853 * dy, 0.038, 0.068 * r, 0.068 * r, 0.043 * r);
    }
    shard(f, m.brass, q, 0, y, 0.036, r * 0.276, r * 0.272, r * 0.291);
  }
  function boiler(f, m, p, high) {
    for (const s of sides) {
      const x = high ? 1.401 : 0.821;
      const h = high ? 2.038 : 1.843;
      const z = high ? 0.013 : -0.052;
      const k = high ? 1.438 : 1;
      if (high) {
        f.box(m.rust, s * x, 0.965, z, 0.347, 1.881, 0.442);
        f.box(m.iron, s * x, 1.819, z, 0.443, 0.117, 0.542);
        f.box(m.iron, s * x, 0.536, z, 0.414, 0.184, 0.541);
        chain(f, m, p, [s * 1.423, 2.391, 0.117], [s * 1.619, 0.926, 0.169], 0.052, 8, m.iron, 1.137);
        f.box(m.iron, s * 1.603, 0.932, 0.119, 0.117, 0.233, 0.243);
        // A pressure line rises over the lintel from each stopcock.
        f.sweep(
          m.rust,
          [
            p(s * 1.349, 2.461, 0.151, 0.054),
            p(s * 1.146, 2.721, 0.301, 0.062),
            p(s * 0.899, 3.173, 0.316, 0.068),
            p(s * 0.671, 3.318, 0.293, 0.046),
            p(s * 0.177, 3.308, 0.223, 0.044),
          ],
          6,
        );
        handwheel(f, m, p, s * 0.774, 2.924, 0.391, 0.204);
      } else {
        f.sweep(
          m.rust,
          [
            p(s * 0.373, 0.437, z, 0.094),
            p(s * 0.723, 0.511, z, 0.114),
            p(s * 0.836, 0.649, z, 0.111),
            p(s * x, 1.879, z, 0.103),
          ],
          7,
        );
        f.sweep(m.iron, [p(s * 0.517, 2.077, z, 0.086), p(s * x, 2.077, z, 0.086)], 7);
        handwheel(f, m, p, s * x, 0.831, 0.074, 0.209);
      }
      const course = (c, a) =>
        profile(
          f,
          c,
          p,
          s * x,
          z,
          a.map(([dy, r]) => [h + dy * k, r * k]),
          8,
        );
      course(m.iron, [
        [0, 0.114],
        [0.156, 0.154],
        [0.404, 0.106],
        [0.786, 0.082],
        [0.837, 0.101],
        [0.903, 0.095],
        [0.933, 0.141],
        [0.992, 0.141],
      ]);
      course(m.brim, [
        [0.106, 0.164],
        [0.173, 0.158],
      ]);
      course(m.rust, [
        [0.44, 0.098],
        [0.752, 0.088],
      ]);
      course(m.soot, [
        [0.993, 0.133],
        [0.975, 0.051],
        [0.959, 0],
      ]);
      if (high)
        course(m.rust, [
          [0.393, 0.109],
          [0.462, 0.099],
        ]);
    }
  }
  // An eight-pointed rose in silver with four longer cardinal rays.
  function lodestar(f, m, p, x, y, z, r) {
    const q = p.offset(x, z);
    seal(f, m.brim, q, y, 0.008, r * 0.797, r * 0.111, 16);
    const hub = q(0, y, 0.112);
    for (let i = 0; i < 8; i++) {
      const a = (i * pi) / 4;
      const pt = (d, k, w) => q(sin(a + d) * r * k, y + cos(a + d) * r * k, w);
      const ray = pt(0, i % 2 ? 0.642 : 1, 0);
      polygon(f, m.iron, [hub, pt(-pi / 8, 0.27, 0.03), ray]);
      polygon(f, m.script, [hub, ray, pt(pi / 8, 0.27, 0.03)]);
    }
    shard(f, m.brass, p, x, y, z + 0.091, r * 0.152, r * 0.168, 0.045);
  }
  function frostwork(f, m, p, high) {
    const rng = random(high ? 81 : 19),
      ice = m.plate(5, 0x9ebdec, 1.631);
    for (const s of sides) {
      const x = high ? 1.377 : 0.761,
        y = high ? 2.098 : 2.166;
      const w = high ? 0.232 : 0.161;
      const front = high ? 0.36 : 0.133;
      const tip = y + (high ? 1.277 : 1.101);
      const q = p.offset(s * x, 0);
      if (high) {
        f.box(m.stone, s * x, 1.127, 0.061, 0.253, 1.746, 0.443);
        Art.ruins.quatrefoil(f, m, p.offset(s * 0.946, 0.201), 3.163, 0.296);
        f.beam(m.iron, p(s * 1.121, 2.493, 0), p(s * 1.372, 2.741, 0), 0.201);
        f.beam(m.lintel, p(s * 0.233, 3.34, 0), p(s * 0.616, 3.201, 0.123), 0.107);
      } else {
        Art.ruins.quatrefoil(f, m, p.offset(s * 0.613, 0.049), 2.632, 0.187);
        f.box(m.stone, s * 0.727, 2.064, 0, 0.361, 0.222, 0.284);
        f.beam(m.lintel, p(s * 0.534, 0.281, 0), p(s * x, 0.963, 0), 0.148);
        f.box(m.stone, s * x, 1.468, 0, 0.149, 1.12, 0.139);
        f.box(m.iron, s * x, 1.114, 0, 0.206, 0.148, 0.217);
        lancet(f, m.lintel, q.offset(0, 0.081), 1.696, 0.128, 0.276, 0.039, 0.169, 5);
      }
      f.box(m.snow, s * x, y, 0.071, w * 2.538, 0.071, high ? 0.664 : 0.293);
      profile(
        f,
        m.lintel,
        q,
        0,
        0,
        [
          [y, w],
          [y + 0.172, w * 0.894],
          [y + 0.368, w * 0.694],
          [y + 0.413, w * 0.823],
        ],
        4,
      );
      profile(
        f,
        m.iron,
        q,
        0,
        0,
        [
          [y + 0.407, w * 0.868],
          [tip - 0.147, w * 0.173],
          [tip, 0],
        ],
        4,
      );
      profile(
        f,
        m.snow,
        q,
        0,
        0,
        [
          [y + 0.399, w * 0.978],
          [y + 0.463, w * 0.786],
        ],
        4,
      );
      for (let j = 0; j < 5; j++) {
        const a = (j / 2 - 1) * w;
        const d = 0.046 + rng() ** 2 * 0.273;
        profile(
          f,
          ice,
          q,
          a,
          front + 0.014,
          [
            [y - d, 0.001],
            [y, 0.009 + 0.112 * d],
          ],
          4,
        );
      }
    }
    if (high) lodestar(f, m, p, 0, 3.209, 0.423, 0.453);
    else for (const s of sides) lodestar(f, m, p.offset(0, 0, s > 0 ? 0 : pi), 0, 2.354, 0.533, 0.269);
  }
  function localFittings(f, m, high) {
    [stag, boiler, frostwork][m.n](f, m, origin, high);
  }

  // Eight bronze leaves, one draw. They only touch the vertex buffers
  // while the cam is physically opening the shutters. The two leaves
  // are offset so one clears the lip of its neighbour before it opens.
  function shutters(g, m) {
    const panels = [];
    const mount = piece(g, m, "louvres", (f) => {
      for (let i = 0; i < 4; i++) {
        const p = origin.offset(0, 0, (i * pi) / 2);
        for (const s of sides) {
          const start = (f.parts.get(m.metal)?.p.length ?? 0) / 3;
          const u = 0.384 * s,
            w = 0.307 * s;
          const c = u - w * 0.5;
          const v = 0.553;
          f.box(m.char, ...p(c, 1.328, v), abs(w), 0.704, 0.042, 0, p.a);
          const tip = p(u - w * 0.918, 1.841, v + 0.014);
          polygon(f, m.iron, [p(u, 1.672, v + 0.018), tip, p(u - w, 1.673, v + 0.018)]);
          const a = p(u - w * 0.113, 1.017, v + 0.023),
            b = p(u - w * 0.833, 1.039, v + 0.023);
          const base = p(u - w * 0.819, 1.633, v + 0.023),
            top = p(u - w * 0.233, 1.588, v + 0.023);
          f.face([m.patina, m.rust, m.iron][m.n], [a, b, base, top], undefined, [0.337, 0.614, 1.131, 0.912]);
          f.beam(m.brim, p(u, 0.951, v), p(u, 1.712, v), 0.061);
          for (const y of [1.051, 1.568]) {
            f.face(m.brass, [
              p(u, y, v + 0.026),
              p(u - w, y + 0.036, v + 0.027),
              p(u - w, y + 0.068, v + 0.027),
              p(u, y + 0.063, v + 0.026),
            ]);
            shard(f, m.brass, p, u - w * 0.716, y + 0.043, v + 0.026, 0.024, 0.027, 0.023);
          }
          shard(f, m.brim, p, c, 1.329, v + 0.036, 0.051, 0.136, 0.023);
          const [x, , z] = p(u, 0, v);
          panels.push({ start, end: f.parts.get(m.metal).p.length / 3, x, z, s });
        }
      }
    });
    const geometry = mount.children[0].geometry;
    const { position, normal } = geometry.attributes;
    const bind = position.array.slice(),
      directions = normal.array.slice();
    position.setUsage(T.DynamicDrawUsage);
    normal.setUsage(T.DynamicDrawUsage);
    geometry.boundingSphere = new T.Sphere(new T.Vector3(0, 1.407, 0), 1.261);
    let previous = 0;
    return (phase) => {
      if (phase === previous) return;
      previous = phase;
      for (const { start, end, x, z, s } of panels) {
        const angle = 1.874 * s * smooth(limit((phase - (s > 0 ? 0.129 : 0)) * 1.168));
        const a = sin(angle),
          b = cos(angle);
        for (let i = 3 * start; i < 3 * end; i += 3) {
          const dx = bind[i] - x,
            dz = bind[i + 2] - z;
          position.array[i] = x + dx * b + dz * a;
          position.array[i + 2] = z + dz * b - dx * a;
          normal.array[i] = directions[i] * b + directions[i + 2] * a;
          normal.array[i + 2] = directions[i + 2] * b - directions[i] * a;
        }
      }
      position.needsUpdate = normal.needsUpdate = true;
    };
  }

  function bronzeBell(f, m, p, x, y, z, r) {
    const rings = [
      [0, 1],
      [0.092, 1.031],
      [0.153, 0.94],
      [0.293, 0.872],
      [0.42, 0.803],
      [1.049, 0.672],
      [1.159, 0.603],
      [1.242, 0.446],
      [1.287, 0.159],
      [1.36, 0.108],
    ];
    profile(
      f,
      m.brim,
      p,
      x,
      z,
      rings.map(([v, u]) => [y + v * r, u * r]),
      10,
    );
    for (const [a, b] of [
      [0.117, 1.022],
      [0.36, 0.879],
      [1.023, 0.692],
    ]) {
      profile(
        f,
        m.brass,
        p,
        x,
        z,
        [
          [y + r * (a - 0.041), r * b],
          [y + r * (a + 0.043), r * (b - 0.028)],
        ],
        10,
      );
    }
    shard(f, m.brass, p, x, y - 0.103 * r, z, 0.167 * r, 0.238 * r, 0.165 * r);
    for (let i = 0; i < 5; i++) {
      const q = p.offset(x, z, (i * tau) / 5);
      for (const s of sides)
        f.beam(m.brass, q(s * 0.28 * r, y + 0.438 * r, 0.731 * r), q(0, y + 0.95 * r, 0.688 * r), 0.041 * r);
    }
  }
  function doorLeaf(f, m, s) {
    const width = 0.958,
      run = 0.984,
      rise = 1.199;
    const oak = Art.tile(0, [0xb09b7c, 0x9e5f4c, 0x69a5f8][m.n], 1.249);
    const radius = (run * run + rise * rise) / (2 * run);
    const height = (x) => 1.796 + Math.sqrt(max(0, radius ** 2 - (radius - run + width - x) ** 2));
    // Each leaf is hinged at local x=0. Carry the lath up to the
    // intrados, so the raised crown is hollow after the doors open.
    for (let i = 0; i < 7; i++) {
      const a = (width * i) / 7 + 0.009,
        b = (width * (i + 1)) / 7 - 0.006;
      const h = height(a) - 0.054,
        k = height(b) - 0.054;
      const left = -s * a,
        right = -s * b;
      for (const d of [-0.079, 0.063]) {
        f.face(
          oak,
          [
            [left, 0.197, d],
            [right, 0.197, d],
            [right, k, d],
            [left, h, d],
          ],
          [
            [0, i * 0.126],
            [0, i * 0.126 + 0.11],
            [1, i * 0.126 + 0.11],
            [1, i * 0.126],
          ],
          [0.43, 0.47, 1, 0.894],
        );
      }
      f.face(m.lining, [
        [left, 0.197, -0.079],
        [left, 0.197, 0.063],
        [left, h, 0.063],
        [left, h, -0.079],
      ]);
      f.face(m.char, [
        [right, 0.197, -0.079],
        [right, 0.197, 0.063],
        [right, k, 0.063],
        [right, k, -0.079],
      ]);
      f.beam(m.brim, [left, h, 0.083], [right, k, 0.083], 0.051);
    }
    f.box(m.iron, -s * 0.911, 1.568, 0, 0.087, 2.727, 0.217);
    for (let i = 0; i < 3; i++) {
      const y = 0.35 + 0.691 * i;
      const end = i === 1 ? 0.52 : 0.753;
      f.box(m.char, -s * 0.423, y, 0.073, 0.846, 0.163, 0.072);
      f.box(m.brim, -s * 0.387, y, 0.12, 0.698, 0.037, 0.035);
      f.box(m.iron, 0, y, 0, 0.113, 0.308, 0.239);
      for (const sign of sides) {
        f.sweep(
          m.brim,
          [
            [-s * 0.322, y, 0.107, 0.037],
            [-s * (end - 0.213), y + sign * 0.052, 0.109, 0.039],
            [-s * (end - 0.053), y + sign * 0.164, 0.109, 0.029],
            [-s * end, y + sign * 0.229, 0.109, 0.011],
          ],
          4,
        );
      }
      for (const u of [0.15, 0.637]) shard(f, m.brass, origin, -s * u, y, 0.137, 0.039, 0.046, 0.029);
    }
    if (m.n === 0) medallion(f, m, origin, -s * 0.522, 2.099, 0.093, 0.287, 0.137, m.char);
    if (m.n === 1) {
      for (const u of [0.414, 0.517, 0.62]) {
        const h = 0.164 - 0.367 * abs(u - 0.517);
        shard(f, m.rust, origin, -s * u, 2.081, 0.094, 0.057, h, 0.047);
        shard(f, m.brim, origin, -s * u, 2.082, 0.128, 0.031, h * 0.623, 0.031);
      }
    }
    if (m.n === 2) lodestar(f, m, origin, -s * 0.522, 2.083, 0.094, 0.258);
    f.box(m.iron, -s * 0.224, 1.394, 0.076, 0.253, 0.21, 0.073, 0, 0, pi / 4);
    seal(f, m.brass, origin.offset(-s * 0.224, 0), 1.291, 0.187, 0.123, 0.028);
  }
  function vault(g, body, t, r, m) {
    const p = origin;
    const slots = t.rooms.filter((b) => b.kind === "light").sort((a, b) => a.x - b.x);
    const high = [m.patina, m.rust, m.lintel][m.n];
    piece(body, m, "vault-arch", (f) => {
      f.box(m.stone, 0, 0.072, 0, 3.351, 0.144, 1.016);
      f.box(m.iron, 0, 0.154, 0, 3.176, 0.046, 0.772);
      f.box(m.brim, 0, 0.183, 0.271, 2.071, 0.017, 0.046);
      lancet(f, m.stone, p.offset(0, 0.272), 1.796, 0.991, 1.216, 0.364, 0.548, 10, {
        wrap: true,
        chisel: m.lintel,
      });
      lancet(f, m.char, p.offset(0, 0.324), 1.79, 0.941, 1.172, 0.131, 0.137, 9);
      lancet(f, m.brass, p.offset(0, 0.344), 1.79, 0.987, 1.213, 0.041, 0.038, 9);
      lancet(f, m.lining, p.offset(0, 0.351), 1.79, 1.277, 1.492, 0.119, 0.682, 9, { wrap: true });
      lancet(f, m.brim, p.offset(0, 0.358), 1.79, 1.342, 1.565, 0.059, 0, 9);
      medallion(f, m, p, 0, 3.219, 0.358, 0.303, 0.18, m.char);
      crown(f, m, p, 0, 3.343, 0, 0.17, 0.338, m.iron);
      for (const s of sides) {
        const x = s * 1.208;
        f.box(m.lining, x, 0.928, 0, 0.441, 1.69, 0.669);
        f.box(m.stone, x, 0.419, 0, 0.534, 0.564, 0.729);
        for (const y of [0.281, 0.681, 1.716, 1.872, 2.01]) {
          f.box(y === 1.872 ? m.brim : m.lintel, x, y, 0, 0.593, 0.103, 0.781);
        }
        for (const d of [-0.144, 0.144]) {
          profile(
            f,
            m.iron,
            p,
            x + d,
            0.321,
            [
              [0.562, 0.099],
              [1.703, 0.082],
            ],
            6,
          );
          profile(
            f,
            m.brim,
            p,
            x + d,
            0.321,
            [
              [0.703, 0.105],
              [0.77, 0.103],
              [0.866, 0.079],
            ],
            6,
          );
        }
        f.box(high, x, 2.266, 0, 0.311, 0.456, 0.414);
        crown(f, m, p, x, 2.482, 0, 0.221, 0.584, m.iron);
        profile(
          f,
          m.brim,
          p,
          x,
          0.395,
          [
            [1.029, 0.064],
            [1.226, 0.228],
            [1.296, 0.243],
            [1.333, 0.201],
          ],
          8,
        );
        for (const dx of [-0.133, 0.133])
          f.beam(m.brim, p(x + dx, 1.277, 0.491), p(x + dx * 0.86, 1.777, 0.494), 0.024);
      }
      localFittings(f, m, true);
    });
    const doors = sides.map((s) => {
      const leaf = piece(body, m, "hinge-" + s, (f) => doorLeaf(f, m, s));
      return position(leaf, s * 0.958, 0, 0.038);
    });
    const lamps = sides.map((s) => {
      const x = 1.208 * s;
      const lens = piece(body, m, "lock-lamp-" + s, (f) => {
        flame(f, m, p, x, 1.307, 0.409, 0.881);
        f.glow(x, 1.497, 0.527, 0xffb553, 1.418, 0.679);
        const glint = m.hot(5, 0xffb751, 1.071);
        shard(f, glint, p, x, 1.936, 0.391, 0.059, 0.061, 0.021);
        for (const dx of [-0.132, 0.132]) {
          shard(f, glint, p, x + dx, 1.747, 0.494, 0.024, 0.073, 0.018);
        }
        if (m.n === 1) {
          flame(f, m, p, s * 1.401, 3.442, 0.013, 0.59);
          shard(f, glint, p, s * 0.774, 2.924, 0.48, 0.043, 0.047, 0.04);
        } else if (m.n === 0) {
          for (const [x, y] of [
            [0.451, 3.118],
            [0.877, 3.149],
            [1.241, 3.326],
          ]) {
            shard(f, glint, p, s * x, y, 0.443, 0.043, 0.051, 0.04);
          }
        } else {
          const a = p(s * 0.317, 3.209, 0.474);
          polygon(f, glint, [p(s * 0.079, 3.277, 0.54), a, p(s * 0.078, 3.141, 0.54)]);
        }
      });
      return lens;
    });
    const ward = piece(body, m, "bell-lock", (f) => {
      for (const s of sides) {
        chain(f, m, p, [s * 0.879, 1.956, 0.242], [0, 1.668, 0.332], 0.078, 6, m.brass, 1.342);
        chain(f, m, p, [s * 0.887, 0.387, 0.229], [0, 1.133, 0.358], 0.086, 7, m.brim, 1.249);
      }
      f.box(m.char, 0, 1.326, 0.334, 0.672, 0.739, 0.168, 0, 0, pi / 4);
      f.box(m.brim, 0, 1.326, 0.417, 0.619, 0.637, 0.063, 0, 0, pi / 4);
      f.box(m.plate(3, 0xeb7f66), 0, 1.326, 0.46, 0.543, 0.548, 0.047, 0, 0, pi / 4);
      seal(f, m.brim, p, 1.557, 0.698, 0.106, 0.031);
    });
    const pendant = piece(ward, m, "clapper", (f) => {
      bronzeBell(f, m, p, 0, -0.383, -0.015, 0.231);
      f.beam(m.brim, p(0, -0.103), p(0, 0.023), 0.034);
    });
    position(pendant, 0, 1.557, 0.698);
    const warning = piece(body, m, "last-holder", (f) => {
      const ember = m.hot(5, 0xec5127, 1.484);
      const a = (i, r) => p(r * sin((i * pi) / 6), 1.336 + r * cos((i * pi) / 6), 0.496);
      for (let i = 0; i < 12; i++) {
        const inner = 0.304 + 0.021 * sin(7.38 * i);
        f.face(
          ember,
          [a(i + 0.121, inner), a(i + 0.079, 0.349), a(i + 0.833, 0.344), a(i + 0.644, inner)],
          undefined,
          [0.47, 0.91, 0.622, 0.376],
        );
      }
      for (const s of sides) {
        shard(f, lit(0xe6501b), p, 0.373 * s, 1.332, 0.491, 0.041, 0.085, 0.044);
        shard(f, ember, p, 0.547 * s, 1.699, 0.291, 0.046, 0.086, 0.054);
        shard(f, ember, p, 0.557 * s, 0.687, 0.291, 0.045, 0.092, 0.043);
      }
      f.glow(0, 1.311, 0.487, 0xee4927, 2.221, 0.57);
    });
    const pass = piece(g, m, "open-threshold", (f) => {
      Art.ruins.beaconLinks(f, m, t, r);
      shine(f, p, 0, 0.319, 3.171, 0xff952c, 0.342);
      for (const s of sides) {
        ribbon(f, m.brim, p, s * 0.659 - 0.056, s * 0.659 + 0.056, 0.53, 2.006, 0.018);
        ribbon(f, m.hot(5, 0xffc863), p, s * 0.658 - 0.019, s * 0.658 + 0.019, 0.54, 1.884, 0.023);
      }
    });
    const hinge = linkage(FrostTrail.vaultOpen(t), 1.483);
    return (time) => {
      const open = FrostTrail.vaultOpen(t);
      g.visible = !r.cleared;
      ward.visible = !open;
      warning.visible = !open && t.lamps === 2;
      pendant.rotation.z = warning.visible
        ? 0.174 * sin(time * 5.877) + 0.049 * sin(time * 9.319)
        : 0.019 * sin(time * 2.94);
      pass.visible = open;
      for (let i = 0; i < 2; i++) lamps[i].visible = slots[i].cleared;
      const k = smooth(hinge(time, open));
      for (let i = 0; i < 2; i++) doors[i].rotation.y = -sides[i] * k * 1.488;
    };
  }

  function coffer(g, body, t, r, m) {
    const oak = Art.tile(0, 0xad7652);
    piece(body, m, "ironbound", (f) => {
      f.box(m.plate(3, 0x58372b), 0, 0.114, 0, 1.711, 0.189, 0.918);
      for (const s of sides) {
        f.box(oak, 0, 0.384, s * 0.439, 1.685, 0.478, 0.098);
        f.box(oak, s * 0.783, 0.383, 0, 0.113, 0.464, 0.841);
        f.box(m.char, 0, 0.579, s * 0.457, 1.743, 0.109, 0.098);
        f.box(m.char, 0, 0.148, s * 0.456, 1.756, 0.126, 0.103);
        f.box(m.iron, s * 0.82, 0.579, 0, 0.105, 0.115, 0.948);
        for (const d of sides) {
          const x = s * 0.591,
            z = d * 0.478;
          f.box(m.brim, x, 0.373, z, 0.141, 0.576, 0.086);
          f.box(m.brass, x, 0.388, z, 0.046, 0.515, 0.099);
          f.box(m.char, s * 0.768, 0.152, d * 0.421, 0.197, 0.293, 0.184);
          for (const y of [0.199, 0.522]) shard(f, m.brass, origin, x, y, z * 1.101, 0.043, 0.054, 0.033);
        }
        f.box(m.iron, s * 0.863, 0.411, 0, 0.066, 0.154, 0.197);
        f.box(m.brim, s * 0.912, 0.361, 0, 0.068, 0.066, 0.348);
        f.box(m.brim, s * 0.497, 0.508, -0.493, 0.197, 0.204, 0.052);
        f.sweep(
          m.iron,
          [
            [s * 0.313, 0.624, -0.483, 0.061],
            [s * 0.675, 0.624, -0.483, 0.061],
          ],
          8,
        );
        for (const x of [0.397, 0.591])
          f.sweep(
            m.brass,
            [
              [s * x, 0.624, -0.483, 0.067],
              [s * (x + 0.036), 0.624, -0.483, 0.067],
            ],
            8,
          );
      }
      f.box(m.iron, 0, 0.455, 0.497, 0.358, 0.343, 0.067);
      f.box(m.brim, 0, 0.457, 0.542, 0.21, 0.21, 0.048, 0, 0, pi / 4);
    });
    const cap = piece(body, m, "lid", (f) => {
      const arc = (x, a, k = 0.467) => [x, k * sin(a) * 0.758, 0.47 + k * cos(a)];
      for (let i = 0; i < 8; i++) {
        const a = (pi * i) / 8,
          b = (pi * (i + 1)) / 8;
        f.face(
          oak,
          [arc(-0.84, a), arc(0.84, a), arc(0.84, b), arc(-0.84, b)],
          undefined,
          [0.749, 0.847, 1, 0.9],
        );
        for (const s of sides) {
          polygon(f, m.plate(3, 0x95634e), [[0.841 * s, 0, 0.472], arc(s * 0.841, a), arc(s * 0.841, b)]);
          for (const x of [0.584, 0.809]) {
            const u = s * x,
              w = x > 0.6 ? 0.052 : 0.084;
            f.face(x > 0.6 ? m.iron : m.brim, [
              arc(u - w, a, 0.492),
              arc(u + w, a, 0.492),
              arc(u + w, b, 0.492),
              arc(u - w, b, 0.492),
            ]);
            if (x < 0.601 && i % 2 === 1) shard(f, m.brass, origin, ...arc(u, a, 0.498), 0.043, 0.028, 0.038);
          }
        }
      }
      f.box(m.char, 0, 0.051, 0.925, 1.718, 0.098, 0.104);
      f.box(m.brim, 0, -0.022, 0.967, 0.169, 0.357, 0.061);
      f.box(m.iron, 0, -0.137, 1.021, 0.054, 0.083, 0.031);
      // The strap continues under the emptied lid. Each end is bolted
      // to real timber and rotates with the rear hinge.
      for (const s of sides) {
        const x = s * 0.499;
        for (let i = 0; i < 6; i++) {
          const a = (i * pi) / 6,
            b = ((i + 1) * pi) / 6;
          f.face(m.brim, [
            arc(x - 0.059, a, 0.441),
            arc(x + 0.059, a, 0.441),
            arc(x + 0.059, b, 0.441),
            arc(x - 0.059, b, 0.441),
          ]);
        }
        f.box(m.char, x, 0.074, 0.057, 0.131, 0.157, 0.084);
      }
    });
    cap.position.set(0, 0.631, -0.466);
    const lock = piece(body, m, "unclaimed", (f) => {
      shard(f, m.hot(5, 0xffc34b), origin, 0, 0.487, 0.599, 0.056, 0.079, 0.026);
      f.glow(0, 0.613, 0.709, 0xff9826, 1.251, 0.57);
    });
    const pool = piece(g, m, "lock-spill", (f) => shine(f, origin, 0, 0.493, 1.588, 0xff9e36, 0.167));
    const lid = linkage(r.cleared, 2.34);
    return (time) => {
      lock.visible = pool.visible = !r.cleared;
      cap.rotation.x = -1.713 * smooth(lid(time, r.cleared));
    };
  }
  function spring(g, body, t, r, m) {
    const p = origin;
    piece(body, m, "font", (f) => {
      profile(
        f,
        m.stone,
        p,
        0,
        0,
        [
          [0.013, 1.276],
          [0.137, 1.256],
          [0.19, 1.071],
          [0.32, 0.917],
          [0.369, 0.953],
        ],
        12,
      );
      profile(
        f,
        m.lining,
        p,
        0,
        0,
        [
          [0.266, 0.922],
          [0.54, 1.049],
          [0.61, 1.101],
          [0.677, 1.129],
          [0.687, 0.916],
          [0.32, 0.717],
          [0.309, 0],
        ],
        12,
      );
      profile(
        f,
        m.brim,
        p,
        0,
        0,
        [
          [0.523, 1.073],
          [0.606, 1.118],
          [0.632, 1.114],
        ],
        12,
      );
      profile(
        f,
        m.lintel,
        p,
        0,
        0,
        [
          [0.623, 1.136],
          [0.716, 1.143],
          [0.718, 0.925],
          [0.665, 0.897],
        ],
        12,
      );
      for (let i = 0; i < 6; i++) {
        const q = p.offset(0, 0, (i * tau) / 6);
        f.sweep(
          m.stone,
          [q(0, 0.143, 1.063, 0.106), q(0, 0.365, 0.973, 0.097), q(0, 0.537, 1.042, 0.116)],
          6,
        );
        shard(f, m.brass, q, 0, 0.396, 1.064, 0.059, 0.129, 0.039);
      }
      profile(
        f,
        m.patina,
        p,
        0,
        0,
        [
          [0.286, 0.239],
          [0.668, 0.143],
          [1.069, 0.112],
          [1.177, 0.343],
          [1.267, 0.361],
          [1.316, 0.134],
        ],
        8,
      );
      profile(
        f,
        m.brim,
        p,
        0,
        0,
        [
          [1.168, 0.351],
          [1.211, 0.394],
          [1.251, 0.394],
        ],
        8,
      );
      crown(f, m, p, 0, 1.269, 0, 0.134, 0.417);
      for (let i = 0; i < 4; i++) {
        const q = p.offset(0, 0, (i * pi) / 2);
        f.sweep(m.brim, [q(0, 1.212, 0.271, 0.086), q(0, 1.245, 0.398, 0.074)], 8);
        f.sweep(m.brass, [q(0, 1.23, 0.375, 0.083), q(0, 1.238, 0.405, 0.081)], 8);
      }
    });
    const fresh = piece(body, m, "flow", (f) => {
      profile(
        f,
        m.hot(2, 0xa5d7e0, 0.842),
        p,
        0,
        0,
        [
          [0.653, 0.927],
          [0.656, 0],
        ],
        12,
      );
      for (let i = 0; i < 4; i++) {
        const q = p.offset(0, 0, (i * pi) / 2);
        f.sweep(
          m.hot(2, 0xdbffff, 2.11),
          Array.from({ length: 7 }, (_, j) => {
            const u = j / 6;
            return q(0, 1.229 + 0.147 * u - 0.739 * u * u, 0.397 + u * 0.313, 0.036 - 0.017 * u);
          }),
          5,
        );
        for (const s of sides) {
          const u = 0.046 * s;
          const h = 0.701 + 0.017 * sin(7.91 * s + i * 2);
          f.sweep(
            m.hot(2, 0xdbf0ff, 1.382),
            [q(0.014 * s, 0.643, 0.706, 0.028), q(u, h, 0.731, 0.015), q(u * 1.841, h + 0.006, 0.759, 0.004)],
            4,
          );
        }
      }
      f.glow(0, 0.942, 0, 0x77c2b3, 2.296, 0.387);
    });
    const spill = piece(g, m, "bowl-glow", (f) => shine(f, p, 0, 0, 3.271, 0x69b9ab, 0.232));
    return () => {
      fresh.visible = spill.visible = !r.cleared;
    };
  }
  function muster(g, body, t, r, m) {
    const p = origin,
      ink = m.plate([2, 3, 4][m.n], [0xb2c97d, 0xff9e74, 0xa3bde9][m.n], 1.851);
    piece(body, m, "watch-standard", (f) => {
      profile(
        f,
        m.lining,
        p,
        0,
        0,
        [
          [0.011, 0.574],
          [0.181, 0.491],
          [0.248, 0.378],
          [0.258, 0],
        ],
        8,
      );
      for (const s of sides) {
        f.beam(m.char, p(-s * 0.239, 0.172, 0), p(s * 0.691, 1.661, 0), 0.062);
        f.sweep(
          m.brim,
          [p(s * 0.638, 1.599, 0, 0.065), p(s * 0.689, 1.709, 0, 0.103), p(s * 0.814, 1.907, 0, 0.003)],
          4,
        );
      }
      f.box(m.iron, 0, 1.02, 0, 0.074, 1.639, 0.078);
      f.box(m.brim, 0, 1.636, 0.07, 1.195, 0.07, 0.067);
      pennon(f, m, p, 0, 1.68, 0.062, 0.921, 1.146, ink, random(r.id * 37));
      f.beam(m.brim, [0, 1.645, 0.123], [0, 1.357, 0.159], 0.026);
      if (m.n === 2) lodestar(f, m, p, 0, 1.207, 0.159, 0.235);
      else if (m.n === 1) handwheel(f, m, p, 0, 1.207, 0.159, 0.192);
      else {
        medallion(f, m, p, 0, 1.135, 0.167, 0.197, 0.112, m.char);
        for (const s of sides) {
          f.sweep(
            m.brass,
            [
              [s * 0.024, 1.198, 0.169, 0.019],
              [s * 0.194, 1.288, 0.178, 0.015],
              [s * 0.273, 1.469, 0.159, 0.003],
            ],
            4,
          );
          f.sweep(
            m.brass,
            [
              [s * 0.142, 1.249, 0.182, 0.014],
              [s * 0.118, 1.391, 0.164, 0.002],
            ],
            4,
          );
        }
      }
      crown(f, m, p, 0, 1.747, 0, 0.137, 0.325);
    });
    return () => {
      g.visible = !r.cleared;
    };
  }

  // A seated adult. Keep the long thigh/shin and brow-to-chin profile
  // of a harbor worker even through the small opening in the cage.
  function survivor(owner, m) {
    const b = add(owner, new T.Group(), "survivor");
    // The neck is a pivot, never the cell floor. Keep hands, chains,
    // boots and the little oil lamp still when a rescuer approaches.
    const neck = position(add(b, new T.Group(), "captives-gaze"), 0, 1.103, 0.011);
    let f = new Form();
    const n = m.n,
      p = origin;
    const skin = [0xd89669, 0xb57555, 0xc39a86][n],
      cheek = [0xebaa78, 0xcf8465, 0xdda996][n];
    const hair = [0x35241f, 0x68412a, 0x928579][n];
    const coat = m.plate(4, [0xa8c591, 0xf6805f, 0x97a8c6][n], [2.591, 5.637, 3.131][n]);
    const cloth = m.plate(4, 0xb7ac9f, 1.519);
    const hide = m.plate(3, 0xb38261, 1.364),
      wool = m.plate(4, 0x9e9eae, 0.77);
    const chest = m.n === 1 ? 1.09 : 0.967;
    const torso = (paint, rows, sides = 10) => {
      const ring = ([y, w, d, z, , x = 0]) =>
        Array.from({ length: sides }, (_, i) =>
          p(x + w * sin((tau * i) / sides), y, z + d * cos((tau * i) / sides)),
        );
      for (let j = 1; j < rows.length; j++) {
        const lo = rows[j - 1],
          hi = rows[j],
          a = ring(lo),
          b = ring(hi);
        const u = lo[4] ?? 0.853,
          v = hi[4] ?? 1;
        for (let i = 0; i < sides; i++) {
          const k = (i + 1) % sides;
          const uv = (x, y) => [x / sides, y / (rows.length - 1)];
          f.face(
            paint,
            [a[i], a[k], b[k], b[i]],
            [uv(i, j - 1), uv(i + 1, j - 1), uv(i + 1, j), uv(i, j)],
            [u, u, v, v],
          );
        }
      }
    };
    torso(coat, [
      [0.468, 0.176, 0.141, -0.184, 0.41],
      [0.612, 0.161, 0.131, -0.18, 0.81],
      [0.736, 0.133, 0.109, -0.152, 0.86],
      [0.904, 0.173 * chest, 0.131, -0.103, 1.19],
      [1.056, 0.186 * chest, 0.093, -0.063, 0.951],
      [1.094, 0.067, 0.063, -0.037, 0.69],
    ]);
    torso(hide, [
      [0.681, 0.161, 0.133, -0.163],
      [0.737, 0.151, 0.121, -0.145],
    ]);
    torso(cloth, [
      [0.447, 0.229, 0.133, -0.236, 0.49],
      [0.72, 0.201, 0.098, -0.232, 0.719],
      [1.014, 0.228, 0.084, -0.117],
      [1.064, 0.155, 0.141, -0.073],
    ]);
    torso(skin, [
      [1.047, 0.063, 0.061, -0.029],
      [1.137, 0.05, 0.056, 0.014],
    ]);
    const edge = m.plate(5, n === 0 ? 0xd0ad75 : n === 1 ? 0xb1785d : 0x9eacd4, 0.789);
    torso(cloth, [
      [1.018, 0.141, 0.085, -0.017],
      [1.068, 0.119, 0.109, -0.029],
      [1.103, 0.089, 0.067, -0.019],
    ]);
    torso(edge, [
      [1.067, 0.122, 0.114, -0.025],
      [1.081, 0.111, 0.092, -0.015],
    ]);
    for (const s of sides) {
      const hip = s * 0.083,
        knee = s * (0.177 + s * 0.026);
      const toe = s * 0.212,
        z = s > 0.1 ? 0.291 : 0.166;
      f.sweep(
        wool,
        [
          [hip, 0.578, -0.182, 0.101],
          [s * 0.132, 0.61, -0.012, 0.114],
          [knee, 0.638, z - 0.049, 0.08],
          [toe, 0.57, z - 0.022, 0.073],
          [toe, 0.474, z - 0.027, 0.063],
        ],
        7,
      );
      f.sweep(
        hide,
        [
          [toe, 0.187, z - 0.064, 0.058],
          [toe, 0.261, z - 0.062, 0.054],
          [toe, 0.413, z - 0.047, 0.077],
          [toe, 0.536, z - 0.011, 0.073],
        ],
        7,
      );
      f.sweep(
        m.root,
        [
          [toe, 0.223, z - 0.094, 0.057],
          [toe, 0.212, z - 0.031, 0.076],
          [s * 0.229, 0.209, z + 0.107, 0.068],
          [s * 0.237, 0.206, z + 0.138, 0.046],
        ],
        7,
      );
      f.sweep(
        coat,
        [
          [s * 0.153, 1.023, -0.069, 0.077],
          [s * 0.216, 0.966, -0.036, 0.074],
          [s * 0.219, 0.786, 0.053, 0.059],
          [s * 0.202, 0.757, 0.096, 0.057],
          [s * 0.111, 0.764, 0.213, 0.048],
        ],
        7,
      );
      f.sweep(
        skin,
        [
          [s * 0.109, 0.765, 0.21, 0.032],
          [s * 0.064, 0.756, 0.253, 0.034],
          [s * 0.064, 0.73, 0.308, 0.026],
          [s * 0.059, 0.682, 0.323, 0.024],
        ],
        6,
      );
      f.sweep(
        m.iron,
        [
          [s * 0.107, 0.762, 0.21, 0.052],
          [s * 0.068, 0.76, 0.252, 0.048],
        ],
        7,
      );
      f.sweep(
        m.brim,
        [
          [s * 0.087, 0.762, 0.231, 0.056],
          [s * 0.077, 0.761, 0.241, 0.054],
        ],
        6,
      );
      for (let i = 0; i < 4; i++) {
        const x = s * (0.039 + 0.012 * i);
        const y = 0.662 + 0.028 * Math.abs(i - 1.39);
        f.sweep(
          skin,
          [
            [x, 0.721, 0.314, 0.009],
            [x, y + 0.013, 0.33, 0.008],
            [x - 0.006 * s, y, 0.322, 0.006],
          ],
          4,
        );
      }
      f.sweep(
        edge,
        [
          [s * 0.167, 0.754, 0.141, 0.064],
          [s * 0.153, 0.757, 0.161, 0.063],
        ],
        7,
      );
      f.sweep(
        hide,
        [
          [s * 0.166, 1.023, -0.068, 0.087],
          [s * 0.202, 0.994, -0.054, 0.092],
          [s * 0.216, 0.951, -0.027, 0.089],
        ],
        8,
      );
      f.sweep(
        m.brim,
        [
          [s * 0.216, 0.957, -0.031, 0.092],
          [s * 0.216, 0.948, -0.023, 0.094],
        ],
        8,
      );
      for (let i = 0; i < 2; i++) {
        const y = 0.314 + 0.129 * i;
        f.sweep(
          m.brim,
          [
            [toe, y, z - 0.056, 0.077],
            [toe, y + 0.014, z - 0.052, 0.081],
          ],
          6,
        );
      }
    }
    chain(f, m, p, [0, 0.729, 0.231], [0.091, 0.142, 0.346], 0.014, 8, m.char, 1.147);
    f.sweep(
      hide,
      [
        [-0.155, 1.021, 0.012, 0.023],
        [-0.061, 0.934, 0.041, 0.02],
        [0.138, 0.716, -0.104, 0.022],
      ],
      5,
    );
    shard(f, m.brass, p, -0.072, 0.941, 0.056, 0.031, 0.043, 0.027);
    add(b, batch(f, m, "bound"));
    f = new Form();
    shipmate(f, m, skin, hair);
    for (const s of sides) {
      f.sweep(
        cheek,
        [
          [s * 0.079, 1.177, 0.017, 0.011],
          [s * 0.087, 1.158, 0.019, 0.012],
          [s * 0.082, 1.139, 0.016, 0.007],
        ],
        5,
      );
      const depth = n ? 0.031 : 0.006;
      f.sweep(
        hair,
        [
          [s * 0.064, 1.24, 0.079, 0.014],
          [s * 0.085, 1.186, 0.064, 0.016],
          [s * 0.088, 1.133 + depth, 0.018, 0.019],
          [s * 0.093, 1.08 + depth * 2, 0.014, 0.003],
        ],
        5,
      );
      for (let j = 0; j < 6; j++) {
        const x = s * (0.019 + j * 0.01);
        const y =
          (n === 0 ? 1.195 + 0.003 * j : 1.214 + 0.007 * n - 0.023 * (j / 5) ** 2) +
          0.006 * sin(3.43 * j + s);
        const curl = 0.011 * s + 0.011 * sin(j * 1.489);
        f.sweep(
          hair,
          [
            [x * 0.584, 1.284, 0.062, 0.017],
            [x, 1.245, 0.099 - 0.004 * j, 0.016],
            [x + curl, y + 0.014, 0.108 - 0.009 * j, 0.005],
            [x + curl * 0.67, y, 0.108 - 0.009 * j, 0.0007],
          ],
          5,
        );
      }
    }
    torso(
      hair,
      [
        [1.219, 0.091, 0.098, 0.013],
        [1.249, 0.096, 0.104, 0.006],
        [1.271, 0.09, 0.107, -0.004],
        [1.303, 0.061, 0.08, -0.009],
        [1.317, 0.018, 0.031, -0.014],
        [1.318, 0.001, 0.001, -0.014],
      ],
      14,
    );
    if (!n) {
      f.sweep(
        hair,
        [
          [0.047, 1.234, -0.066, 0.063],
          [0.111, 1.149, -0.037, 0.049],
          [0.131, 1.028, 0.034, 0.036],
          [0.127, 0.894, 0.045, 0.018],
        ],
        6,
      );
      f.sweep(
        m.brim,
        [
          [0.127, 0.948, 0.041, 0.031],
          [0.127, 0.934, 0.042, 0.031],
        ],
        6,
      );
    } else if (n === 1) {
      torso(hair, [
        [1.076, 0.023, 0.03, 0.084],
        [1.099, 0.067, 0.078, 0.041],
        [1.12, 0.07, 0.081, 0.034],
        [1.14, 0.071, 0.069, 0.031],
      ]);
    } else {
      for (const s of sides) seal(f, m.brim, p.offset(s * 0.036, 0.113), 1.178, 0, 0.023, 0.003, 8);
      f.beam(m.brim, p(-0.021, 1.174, 0.117), p(0.021, 1.174, 0.117), 0.004);
    }
    position(add(neck, batch(f, m, "shipmate")), 0, -1.103, -0.011);
    return { b, neck };
  }
  function cage(g, body, t, r, m) {
    const p = origin;
    piece(body, m, "gibbet", (f) => {
      f.box(m.wood, 0, 0.099, 0, 1.962, 0.152, 1.439);
      for (const y of [0.178, 1.629]) {
        for (const s of sides) {
          f.box(m.iron, 0, y, s * 0.681, 1.974, 0.138, 0.117);
          f.box(m.char, 0.939 * s, y, 0, 0.113, 0.139, 1.357);
          f.box(m.brim, 0, y + 0.036, s * 0.742, 1.951, 0.029, 0.024);
        }
      }
      for (const s of sides) {
        for (const d of sides) {
          const x = s * 0.921,
            z = d * 0.687;
          f.box(m.char, x, 0.949, z, 0.108, 1.728, 0.099);
          f.box(m.brim, x, 1.579, z, 0.131, 0.134, 0.133);
          f.box(m.brim, x, 0.344, z, 0.123, 0.132, 0.14);
          f.sweep(
            m.iron,
            [
              [x, 1.646, z, 0.05],
              [x * 0.89, 1.952, z * 0.904, 0.059],
              [x * 0.536, 2.237, z * 0.412, 0.044],
              [0, 2.416, 0, 0.046],
            ],
            6,
          );
          f.box(m.iron, s * 0.911, 0.907, d * 0.261, 0.054, 1.389, 0.054);
          f.box(m.iron, s * 0.911, 0.907, d * 0.47, 0.049, 1.389, 0.052);
        }
        f.box(m.iron, s * 0.915, 0.883, 0, 0.061, 1.415, 0.061);
      }
      for (let i = -3; i <= 3; i++) f.box(m.iron, i * 0.221, 0.906, -0.683, 0.046, 1.378, 0.046);
      profile(
        f,
        m.brim,
        p,
        0,
        0,
        [
          [2.327, 0.176],
          [2.416, 0.144],
          [2.523, 0.065],
        ],
        8,
      );
      seal(f, m.iron, p, 2.643, 0, 0.18, 0.046);
      seal(f, m.iron, p.offset(0, 0, pi / 2), 2.793, 0, 0.14, 0.034);
      f.box(m.wood, 0, 0.341, -0.228, 0.633, 0.329, 0.473);
    });
    const door = piece(body, m, "latch", (f) => {
      for (const y of [0.324, 1.502]) f.box(m.iron, 0.893, y, 0, 1.749, 0.071, 0.067);
      for (let i = 0; i <= 6; i++) {
        f.box(m.iron, 0.042 + i * 0.28, 0.91, 0, 0.046, 1.267, 0.046);
      }
      f.box(m.brim, 1.618, 0.975, 0.017, 0.172, 0.242, 0.081);
      f.box(m.char, 1.624, 0.986, 0.069, 0.031, 0.07, 0.014);
    });
    door.position.set(-0.873, 0, 0.69);
    const { b, neck } = survivor(body, m);
    const candle = piece(body, m, "taper", (f) => {
      f.glow(0.632, 0.571, 0.375, 0xffb562, 1.062, 0.427);
      profile(
        f,
        m.script,
        p,
        0.632,
        0.347,
        [
          [0.16, 0.049],
          [0.494, 0.055],
        ],
        6,
      );
      flame(f, m, p, 0.632, 0.494, 0.347, 0.419);
    });
    const hinge = linkage(r.cleared, 2.773);
    return (time, hero) => {
      b.visible = candle.visible = !r.cleared;
      door.rotation.y = -1.49 * smooth(hinge(time, r.cleared));
      if (!b.visible) return;
      const dx = hero.x - r.x,
        dz = hero.z - r.z;
      const gaze = time ? smooth(limit((10.1 - hypot(dx, dz)) * 0.212)) : 0;
      const yaw = atan2(dx, 1.34 + abs(dz));
      neck.rotation.set(
        0.317 - 0.412 * gaze + 0.047 * sin(time * 1.17),
        yaw * 0.611 * gaze + 0.049 * sin(time * 0.89),
        0.08 - 0.131 * gaze,
        "YXZ",
      );
    };
  }

  // One indexed face per captive. Concentrate meridians around the bridge
  // of the nose; the seam lies behind the ear. Sample the same triangles
  // for the eyelids and lips so the fit survives each head shape.
  function shipmate(f, m, skin, hair) {
    const n = m.n;
    const rows = [
      [1.087, 0.022, 0.037, 0.056],
      [1.094, 0.04, 0.052, 0.051],
      [1.107, 0.052, 0.065, 0.044],
      [1.116, 0.059, 0.068, 0.041],
      [1.127, 0.063, 0.069, 0.042],
      [1.134, 0.068, 0.072, 0.041],
      [1.143, 0.071, 0.073, 0.038],
      [1.149, 0.074, 0.076, 0.035],
      [1.156, 0.078, 0.078, 0.032],
      [1.166, 0.081, 0.079, 0.029],
      [1.173, 0.082, 0.079, 0.027],
      [1.18, 0.082, 0.081, 0.025],
      [1.188, 0.082, 0.083, 0.024],
      [1.195, 0.083, 0.084, 0.026],
      [1.206, 0.085, 0.09, 0.022],
      [1.224, 0.084, 0.093, 0.018],
      [1.247, 0.081, 0.089, 0.012],
      [1.269, 0.075, 0.085, 0.007],
      [1.282, 0.059, 0.073, 0.003],
      [1.294, 0.042, 0.053, 0.002],
    ];
    const angles = [
      0.061, 0.112, 0.176, 0.243, 0.344, 0.437, 0.531, 0.647, 0.78, 0.957, 1.249, 1.536, 2.091, 2.669,
    ];
    const theta = [-pi, ...angles.map((a) => -a).reverse(), 0, ...angles];
    const V = (...p) => new T.Vector3(...p);
    const part = f.start(skin),
      offset = part.p.length / 3,
      width = theta.length;
    const g = (x, w) => Math.exp((-x * x) / (w * w));
    const surface = rows.map(([y, w, d, z]) =>
      theta.map((a) => {
        const x = w * sin(a) * (1 + (n === 1 ? 0.103 : n === 2 ? 0.021 : -0.037) * g(y - 1.129, 0.068));
        const front = max(0, cos(a));
        const h = abs(x);
        const bridge = g(x, 0.0096) * g(y - 1.17, 0.024);
        const nose = g(x, 0.013) * g(y - 1.153, 0.008);
        const nostril = g(h - 0.012, 0.004) * g(y - 1.15, 0.006);
        const orbit = g(h - 0.034, 0.018) * g(y - 1.18, 0.009);
        const brow = g(h - 0.035, 0.031) * g(y - 1.194, 0.008);
        const cheek = g(h - 0.045, 0.023) * g(y - 1.158, 0.021);
        const lip = g(x, 0.027) * g(y - 1.13, 0.009);
        const where =
          (0.014 * bridge +
            (0.016 + 0.004 * n) * nose +
            0.006 * nostril -
            0.008 * orbit +
            0.005 * brow +
            0.008 * cheek +
            0.003 * lip) *
          front;
        return V(x, y, z + d * cos(a) + where);
      }),
    );
    for (let j = 0; j < rows.length; j++)
      for (let i = 0; i < width; i++) {
        const v = surface[j][i];
        const dx = V().subVectors(surface[j][(i + 1) % width], surface[j][(i - 1 + width) % width]);
        const dy = V().subVectors(surface[min(j + 1, rows.length - 1)][i], surface[max(0, j - 1)][i]);
        const normal = V().crossVectors(dx, dy).normalize();
        const socket = g(abs(v.x) - 0.034, 0.023) * g(v.y - 1.178, 0.013);
        const hollow = g(abs(v.x) - 0.054, 0.021) * g(v.y - 1.124, 0.023);
        const beard = n === 1 ? 0.442 * g(v.y - 1.096, 0.033) : 0;
        const level = 0.954 - 0.383 * socket - 0.231 * hollow - beard - 0.24 * g(v.y - 1.09, 0.012);
        f.vertex(part, v, normal, i / width, j / (rows.length - 1), level);
        if (!j) continue;
        const a = offset + (j - 1) * width + i,
          b = a - i + ((i + 1) % width);
        part.idx.push(a, b, b + width, a, b + width, a + width);
      }
    function at(u, y, depth = 0, r) {
      const j = rows.findIndex((row) => row[0] >= y);
      const s = (y - rows[j - 1][0]) / (rows[j][0] - rows[j - 1][0]);
      const lo = surface[j - 1],
        hi = surface[j];
      const mix = (a, b) => a + (b - a) * s;
      for (let i = 4; i < width - 4; i++) {
        const a = lo[i],
          b = lo[i + 1],
          c = hi[i + 1],
          d = hi[i];
        const x0 = mix(a.x, d.x),
          x1 = mix(b.x, c.x);
        if (u < x0 || u > x1) continue;
        const center = mix(a.x, c.x),
          left = u < center;
        const start = mix(a.z, d.z);
        const z = left
          ? start + ((u - x0) * (c.z - d.z)) / (c.x - d.x)
          : mix(a.z, c.z) + ((u - center) * (b.z - a.z)) / (b.x - a.x);
        const p = [u, y, z + depth];
        if (r !== undefined) p.push(r);
        return p;
      }
      throw new Error("Captive facial landmark outside skull");
    }
    for (const s of sides) {
      const line = [],
        brow = [];
      const ink = n === 2 ? 0x5e504a : 0x382724;
      const lid = (i, upper) => {
        const u = i / 6,
          w = sin(pi * u),
          x = s * (0.017 + 0.034 * u);
        const y = 1.178 + 0.0021 * u + (upper ? 0.0047 : -0.0021) * w;
        return at(x, y, 0.00161 + 0.0017 * w);
      };
      for (let i = 0; i < 6; i++) {
        const a = lid(i, false),
          b = lid(i + 1, false),
          c = lid(i + 1, true),
          d = lid(i, true);
        f.face(
          i === 2 || i === 3 ? 0x362523 : 0xead1b5,
          [a, b, c, d],
          undefined,
          [0.721, 0.683, 0.282, 0.373],
        );
        line.push([...d, 0.00153]);
      }
      line.push([...lid(6, true), 0.0006]);
      f.sweep(ink, line, 4);
      for (let i = 0; i <= 5; i++) {
        const u = i / 5,
          h = sin(2.693 * u + 0.247),
          x = s * (0.015 + 0.043 * u);
        brow.push(at(x, 1.191 + 0.008 * h - 0.004 * u, 0.0015, 0.00043 + 0.0028 * h));
      }
      f.sweep(ink, brow, 5);
      f.sweep(
        hair,
        [
          at(s * 0.006, 1.149, 0.0002, 0.0006),
          at(s * 0.011, 1.148, 0.001, 0.00134),
          at(s * 0.014, 1.149, 0.0008, 0.0006),
        ],
        4,
      );
    }
    const upper = [],
      lower = [];
    for (let i = -4; i <= 4; i++) {
      const x = 0.0054 * i,
        y = 1.131 - 0.004 * (i / 4) ** 2 - 0.0014 * g(x, 0.005);
      const w = 0.0008 + 0.0016 * g(x, 0.014);
      upper.push(at(x, y, 0.0014, w));
      lower.push(at(x, y - 0.003, 0.001, w * 0.972));
    }
    f.sweep(0x884738, upper, 4);
    f.sweep(0xca856d, lower, 4);
  }

  function toll(t, view) {
    const root = new T.Group(),
      m = palette(t),
      hand = clock(t);
    const hunter = t.night ? Art.bellWake(t) : null;
    if (hunter) root.userData.hunter = add(root, hunter);
    const close = barriers(root, m, t);
    const weather = Art.ruins.squall(t, root, view);
    // F3 can start and return to plan without a single simulation tick.
    // Keep smoke on the chimney tops on those two frames as well.
    if (view && m.n === 1) {
      root.userData.flueView = (eye) => weather(view.game.h, eye, view.feedback !== 0);
    }
    const shoulder = clearSight(t);
    const marks = [];
    for (const room of t.rooms) {
      const mount = { light: beacon, vault, chest: coffer, spring, guard: muster, rescue: cage }[room.kind];
      if (!mount) continue;
      const at = position(add(root, new T.Group(), room.kind + "-" + room.id), room.x, 0, room.z);
      const body = add(at, new T.Group(), "fittings");
      const [width, depth] = {
        vault: [4.45, 1.97],
        chest: [2.818, 1.91],
        light: [2.8, 2.8],
        spring: [3.527, 3.527],
        rescue: [2.91, 2.393],
        guard: [1.93, 1.703],
      }[room.kind];
      const contact = add(at, Art.shadow(width, depth, 0.832));
      contact.position.y = 0.019;
      contact.renderOrder = -2;
      const update = mount(at, body, t, room, m);
      shoulder.fit(body);
      marks.push({ room, at, update });
    }
    root.userData.advance = (time, hero, eye) => {
      const motion = view?.feedback !== 0;
      hand.value = motion ? time : 0;
      hunter?.userData.advance(time, hero);
      close(time, motion);
      weather(hero, eye, motion);
      shoulder.update(hero, hand.value);
      for (const { room, at, update } of marks) {
        at.visible = t.active !== room.id;
        if (at.visible && update) update(hand.value, hero);
      }
    };
    return root;
  }
  Object.assign(Art, { crossing: scene, toll });
})();
