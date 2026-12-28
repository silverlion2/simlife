"use strict";
// The northern landing. Burnt-oak hulls and sails belong to the raiders,
// not to the stock of privateers kept in the shipyard ledger.
Art.raidHarbor = (() => {
  const { T, Form, pi, tau, tile, lit, alloy, random } = Art;
  const { sin, cos, max, abs } = Math;
  const { block, granite, post, oak, pine, char, iron, bronze } = Art.townKit;
  const B = FrostBorough,
    P = Art.parcels,
    sides = [-1, 1],
    half = B.cell / 2,
    origin = B.point(B.gate).z;
  const black = alloy(0x292f39),
    salt = tile(4, 0x96948f),
    copper = alloy(0xc17843),
    brass = alloy(0xe9b25d),
    lapis = tile(0, 0x315870),
    cinder = lit(0xf27228),
    gold = lit(0xffbf60);

  // Two seized coastal cogs, broadside to the bridge. The stays and
  // clinker seams follow each actual station of the curved hull. Nothing
  // projects into the playable lanes, including the tips of the oars.
  function cutter(f, side, lights, flank) {
    const rng = random(8317 + side),
      ox = side * 6.733,
      oz = side < 0 ? -8.36 : -10.562;
    const yaw = side * 0.093,
      co = cos(yaw),
      si = sin(yaw);
    const point = (x, y, z) => [ox + x * co + z * si, y, oz + z * co - x * si];
    const beam = (m, a, b, w, d = w, round = false) => f.beam(m, point(...a), point(...b), w, d, round);
    const tar = tile(0, 0x462e2b),
      old = tile(0, 0x775046),
      wake = tile(0, 0x5a3d30),
      burgundy = tile(0, 0x944230),
      hawser = tile(0, 0x9e7557),
      wire = tile(0, 0x342429);
    const beamAt = (u) => 1.542 * (1 - Math.pow(abs(u) * 0.989, 2.69));
    const lift = (u) => 0.266 * Math.pow(abs(u), 3.2) + (u > 0.63 ? 0.627 : 0) * max(0, (u - 0.63) * 2.702);
    const deck = (s, u, v = 1) => point(beamAt(u) * s * (0.58 + 0.42 * v), -1.237 + 1.512 * v + lift(u), 5.96 * u);
    const boards = [tar, wake, tar, old, tar, wake, old, burgundy];
    for (let j = -12; j < 12; j++) {
      const u = j / 12,
        b = (j + 1) / 12;
      for (const d of sides) {
        for (let k = 0; k < 8; k++) {
          const h = k / 8,
            hh = (k + 1) / 8;
          f.face(boards[k], [deck(d, u, h), deck(d, b, h), deck(d, b, hh), deck(d, u, hh)]);
          if (k > 3) f.beam(k === 7 ? copper : tar, deck(d, u, hh), deck(d, b, hh), 0.047, 0.057);
        }
        const x = beamAt(u) * d,
          y = 0.32 + lift(u),
          z = u * 5.96;
        beam(old, [x * 0.957, y - 0.046, z], [x * 0.866, y + 0.309, z], 0.094);
        beam(oak, [x * 0.866, y + 0.309, z], [beamAt(b) * d * 0.866, 0.629 + lift(b), 5.96 * b], 0.129, 0.123);
        for (let k = 0; k < 4; k++) {
          const w = k / 4,
            w1 = (k + 1) / 4;
          f.face(k % 2 ? old : oak, [deck(w * d, u), deck(w1 * d, u), deck(w1 * d, b), deck(w * d, b)]);
        }
        if (j % 3 === 1 || j % 3 === -2) beam(post, [0, y - 0.03, z], [x * 0.906, y + 0.026, z], 0.168, 0.092);
        if (j < -7 || j > 5 || j % 2 !== 0) continue;
        // Round shields hung over the sheer. The axes of the hammered
        // bosses face outward while oars sit between them.
        const rot = pi / 2 + yaw;
        f.rod(iron, ...point(x + 0.054 * d, y + 0.033, z), 0.596, 0.087, 0.596, rot, 0, rot);
        f.rod(j % 4 ? burgundy : lapis, ...point(x + 0.102 * d, y + 0.033, z), 0.512, 0.083, 0.512, rot, 0, rot);
        f.rock(bronze, ...point(x + 0.156 * d, y + 0.033, z), 0.201, 0.214, 0.177, 0, yaw);
        // Ship outboard oars beside the first berth. The raider's
        // skiff can lie here even at full beam without crossing a blade.
        const moored = flank && abs(flank.x - ox) < B.cell * 1.5;
        const reach = d === side && !moored ? 1.787 : 1.121;
        beam(oak, [x * 0.591, y + 0.17, z + 0.159], [x + reach * d, -0.577, z - 0.614], 0.066, 0.066, true);
        beam(
          black,
          [x + (reach - 0.308) * d, -0.422, z - 0.531],
          [x + (reach + 0.426) * d, -0.797, z - 0.85],
          0.121,
          0.17,
        );
      }
    }
    for (const d of sides) {
      const h = d > 0 ? 1.46 : 0.883;
      beam(tar, [0, -0.477, d * 5.583], [0, h + 0.264, d * 6.146], 0.214, 0.233);
      beam(copper, [0, h + 0.261, d * 6.118], [0, h + 0.539, d * 6.391], 0.179);
      f.rock(brass, ...point(0, h + 0.34, d * 6.231), 0.177, 0.197, 0.143);
      beam(black, [0, h + 0.493, d * 6.344], [0, h + 0.398, d * 6.738], 0.149, 0.077);
      beam(wire, [0, h + 0.157, d * 5.98], [0, 6.162, -0.614], 0.035, 0.035, true);
    }
    for (const z of [-3.893, 2.77]) {
      const i = point(0, 1.242, z);
      f.rod(iron, ...point(0, 0.772, z), 0.145, 1.032, 0.145);
      f.rod(bronze, ...i, 0.473, 0.117, 0.473);
      f.rod(gold, ...point(0, 1.451, z), 0.348, 0.366, 0.348);
      for (let k = 0; k < 4; k++)
        f.rod(iron, ...point(0.177 * sin((k * pi) / 2), 1.46, z + 0.177 * cos((k * pi) / 2)), 0.033, 0.47, 0.033);
      f.tip(black, ...point(0, 1.761, z), 0.592, 0.351, 0.592);
      lights.push(point(0, 1.517, z));
    }
    for (let i = 0; i < 5; i++) {
      const x = (i % 2 ? 0.609 : -0.57) + 0.158 * rng(),
        z = (i % 3) - 3.222;
      f.rod(oak, ...point(x, 0.672, z), 0.559, 0.713, 0.559);
      for (const y of [0.446, 0.899]) f.rod(iron, ...point(x, y, z), 0.591, 0.069, 0.591);
    }
    // A patched square sail billows between the yard and foot rope.
    const canvas = Art.patina.canvas;
    const veils = [0x262737, 0x302e3a, 0x212430, 0x39333c].map((c) => canvas(c));
    const red = canvas(0x9c372a),
      thread = canvas(0xb99965);
    const sail = (u, v, offset = 0) => {
      const x = u * (2.179 - 0.325 * v),
        y = 5.53 - 3.915 * v + 0.1 * u + 0.067 * sin(u * 18.3) * v + v * u * u * 0.503,
        z =
          -0.275 +
          0.921 * sin(v * pi) * (1 - 0.588 * u * u) +
          0.128 * cos(17.57 * u + v * 3.54) * sin(v * pi) +
          0.397 * u;
      return point(x, y, z + offset);
    };
    beam(tar, [0, 0.216, -0.641], [0, 6.701, -0.641], 0.215, 0.215, true);
    beam(old, [-2.445, 5.46, -0.787], [2.466, 5.659, 0.187], 0.166, 0.157, true);
    beam(bronze, [0, 6.166, -0.641], [0, 6.499, -0.641], 0.241, 0.241, true);
    for (const d of sides) {
      for (let i = 0; i < 3; i++) beam(wire, [d * 1.264, 0.593, -2.137 + i * 1.088], [0, 5.941, -0.644], 0.022);
      beam(wire, [0, 6.374, -0.644], [d * 2.126, 5.545 + d * 0.092, -0.319 + 0.382 * d], 0.041);
      f.beam(hawser, sail(d, 1), point(d * 1.017, 0.611, 3.527), 0.053, 0.053, true);
    }
    for (let i = -12; i < 12; i++)
      for (let j = 0; j < 14; j++) {
        if (j === 13 && rng() < 0.263) continue;
        const a = i / 12,
          b = (i + 1) / 12,
          c = j / 14,
          d = (j + 1) / 14;
        const dye = i === -12 || i === 11 || j === 0 ? red : veils[Math.floor((i + 12) / 2) % 4];
        f.face(dye, [sail(a, c), sail(a, d), sail(b, d), sail(b, c)]);
        if (j === 13 || i === -11 || i === 10) f.beam(copper, sail(a, c, 0.009), sail(a, d, 0.009), 0.024);
      }
    // A torn pennon and the forked iron beak of the black fleet.
    for (let i = 0; i < 8; i++) {
      const flag = (u, v) =>
        point(
          -u * 0.226,
          6.566 - 0.22 * sin(u * 0.37) - v * (0.482 - 0.041 * u),
          -0.663 + u * 0.12 * sin(u * 0.77),
        );
      f.face(red, [flag(i, 0), flag(i, 1), flag(i + 1, 1), flag(i + 1, 0)]);
    }
    for (const d of sides) {
      for (let k = 0; k < 5; k++) {
        const a = 0.101 + k * 0.109,
          b = a + 0.09,
          c = 0.28 + k * 0.038;
        f.face(thread, [
          sail(d * a, c, 0.028),
          sail(d * 0.061, 0.683 - k * 0.024, 0.037),
          sail(d * b, c - 0.078, 0.031),
        ]);
      }
      f.face(red, [sail(d * 0.411, 0.647, 0.052), sail(0, 0.722, 0.056), sail(0, 0.897, 0.052)]);
    }
  }

  // Reflected lanterns break into short strokes against the incoming
  // swell. The sharp little cross-waves use the harbour's own noise
  // source so the tide on this side has the old town's grain.
  let phase;
  function tide(time, flank) {
    const sea = (phase ??= Art.waveNoise()).clone();
    sea.repeat.set(1, 1);
    sea.wrapS = sea.wrapT = T.RepeatWrapping;
    const m = new T.MeshBasicMaterial({ map: sea });
    m.defines = { CACHED: Art.software ? 1 : 0 };
    m.onBeforeCompile = (s) => {
      s.uniforms.ebb = time;
      s.uniforms.raft = {
        value: flank
          ? new T.Vector4(flank.x, flank.z, cos(flank.angle), sin(flank.angle))
          : new T.Vector4(0, 0, 0, 0),
      };
      s.fragmentShader =
        "uniform vec4 raft;uniform float ebb;\n" +
        s.fragmentShader.replace(
          "#include <map_fragment>",
          `
        vec2 p=(vMapUv-.5)*vec2(196.,-196.)+vec2(0.,15.);
        vec2 wind=vec2(.009,.024)*ebb;
        vec3 a=texture2D(map,p*vec2(.036,.057)-wind).rgb-.5;
        vec3 b=texture2D(map,p*mat2(.078,.052,-.077,.167)+a.xy*.085+wind*1.87).rgb-.5;
        vec3 c=texture2D(map,p*vec2(.149,.637)+b.xy*.052-wind*2.44).rgb-.5;
        vec3 n=a+b*.68+c*.464;
        float x=abs(p.x);
        float bank=length(max(vec2(x-2.,abs(p.y+10.4)-8.6),0.));
        float crest=smoothstep(.299,.554,n.y+n.x*.497);
        float sail=exp(-abs(x-8.+a.z*5.)*.29);
        float spec=pow(clamp(.58+.678*n.z-.46*n.y,0.,1.),7.);
        vec3 wave=mix(vec3(.013,.038,.065),vec3(.054,.167,.199),clamp(.53+n.z*.43+n.x*.19,0.,1.));
        wave+=vec3(.37,.536,.661)*(spec*.82+crest*.54)*(.196+.804*sail);
        wave=mix(wave,vec3(.006,.015,.022),(1.-smoothstep(.0,1.8,bank+n.z*.5))*.762);
        float pole=abs(mod(p.y+.43,4.243)-2.1215);
        wave+=vec3(1.,.323,.062)*exp(-.55*bank)*max(0.,1.-pole*.81)*(.024+spec*1.76);
        wave+=vec3(.39,.56,.64)*smoothstep(.21,.52,b.x+c.z*.69)*(1.-smoothstep(.11,.88,bank+n.x*.52));

        // A cog alongside the landing still leaves a broken silver
        // rim of foam. Distort the waterline, never the actual hull.
        float flank=sign(p.x);
        float stern=(flank<0.?8.36:10.562)+p.y;
        vec2 hull=vec2((x-6.733-stern*.092)/1.28,stern/5.817);
        float wetted=length(hull)+.116*n.x;
        wave*=.516+.484*smoothstep(.769,1.384,wetted);
        wave+=vec3(.28,.358,.351)*(1.-smoothstep(.014,.122,abs(wetted-1.067)))*smoothstep(.015,.65,c.x+b.y);
        wave+=vec3(.824,.301,.084)*exp(-abs(x-6.968)*.768-abs(stern-2.8)*.57)*(.176+spec*1.68);
        if(raft.z!=0.||raft.w!=0.){
          vec2 r=(p-raft.xy)*mat2(raft.z,-raft.w,raft.w,raft.z)+vec2(0.,5.452);
          float line=length(r/vec2(.794,2.52))+.088*n.y;
          wave*=.395+.605*smoothstep(.862,1.285,line);
          wave+=vec3(.4,.47,.5)*(1.-smoothstep(.037,.154,abs(line-1.038)))*smoothstep(-.17,.557,b.y-c.z);
          wave+=vec3(.871,.36,.091)*max(0.,1.-length((r-vec2(0.,2.44))*vec2(.754,1.12)))*(.225+spec*1.471);
        }
        diffuseColor.rgb=wave;

      `,
        );

      s.fragmentShader = s.fragmentShader.replace(
        "#include <opaque_fragment>",
        `
  #include <opaque_fragment>
  #if CACHED == 1
    gl_FragColor.a=.5;
  #endif
`,
      );
    };
    const mesh = new T.Mesh(new T.PlaneGeometry(196, 196), m);
    mesh.rotation.x = -pi / 2;
    mesh.position.set(0, -0.693, 15);
    return mesh;
  }

  function ferry(f) {
    // The old mainland landing is just beyond the playable span. Its
    // splayed fenders, iron cleats and lines frame the arriving convoy.
    const rng = random(8131);
    const end = 27.87 - origin;
    f.box(block, 0, -0.45, end - 4.34, 9.7, 0.64, 8.68);
    for (let i = 0; i < 33; i++) {
      const z = end - (i + 0.5) * 0.26;
      const w = 4.23 + 0.42 * rng();
      for (const s of sides) {
        const width = 4.794 + s * (w - 4.33);
        f.box(
          tile(0, [0xae8063, 0x9f775e, 0x8e735f, 0xbe9573][(i + (s + 1)) % 4]),
          s * (4.799 - width / 2),
          -0.096,
          z,
          width,
          0.131,
          0.248,
        );
        for (const a of [1.39, 2.217, 4.47]) f.rock(iron, a * s, -0.029, z, 0.046, 0.023, 0.047);
      }
    }
    for (const s of sides) {
      for (let i = 0; i < 5; i++) {
        const x = s * (i ? 4.61 : 2.59),
          z = end - 0.34 - (i ? i * 1.84 : 0);
        f.rod(post, x, -0.069, z, 0.417, 1.698, 0.417);
        for (const y of [0.29, 0.443, 0.69]) f.rod(y > 0.6 ? bronze : black, x, y, z, 0.465, 0.098, 0.465);
        f.rod(iron, x, 0.786, z, 0.449, 0.06, 0.449);
        if (i) f.beam(oak, [4.42 * s, -0.19, z], [4.63 * s, 0.592, z + 1.21], 0.182);
      }
      for (let k = 0; k < 4; k++) {
        const x = s * (3.064 + (k % 2) * 0.734),
          z = end - 1.07 - Math.floor(k / 2) * 1.34;
        const h = k === 2 ? 1.086 : 0.827;
        for (let i = 0; i < 6; i++) f.box(i % 2 ? pine : oak, x, h * 0.5, z + (0.17 * i - 0.425), 0.702, h, 0.167);
        for (const d of sides) {
          f.box(iron, x, h / 2, z + 0.329 * d, 0.739, h + 0.026, 0.067);
          f.box(post, x, h - 0.034, z + 0.476 * d, 0.723, 0.144, 0.118);
        }
        f.beam(copper, [x - 0.31, h + 0.021, z - 0.42], [x + 0.31, h + 0.021, z + 0.42], 0.081, 0.052);
      }
      for (const z of [-3.2, -7.74, -11.92]) {
        const x = 2.727 * s;
        f.rod(oak, x, -0.31, z, 0.339, 1.523, 0.339);
        for (const y of [0.02, 0.18, 0.358]) f.rod(iron, x, y, z, 0.382, 0.064, 0.382);
        f.beam(post, [x, 0.1, z], [1.942 * s, -0.4, z + 1.23], 0.179);
      }
    }
  }

  // The carter is gone. Piled hay and overbound crates occupy the
  // corners of *solid* plots only. The road keeps its collision width.

  // Oil lamps already in the pavement batches have the same placement
  // rules as on the survey desk. The rings of light stay on the kerb,
  // never on an arrow in flight or on the face of a fighter.
  function lamps(f, raid) {
    const soot = { material: Art.spill, tint: 0x87390c },
      flame = { material: Art.spill, tint: 0xf9852c };
    const scatter = { material: Art.spill, tint: 0x74310e };
    for (const t of raid.tiles) {
      if (t.k || t.at === B.gate) continue;
      if (t.at % 5 !== 1 && B.around[t.at].filter((j) => B.curtain.road(raid.net.cells[j])).length < 3) continue;
      const p = B.point(t.at),
        x = p.x + 1.641,
        z = p.z + 1.625 - origin,
        y = t.l === 2 ? 2.287 : 1.88;
      const r = 2.62;
      f.face(soot, [
        [x - r, 0.136, z + r],
        [x + r, 0.136, z + r],
        [x + r, 0.136, z - r],
        [x - r, 0.136, z - r],
      ]);
      const glow = (paint, width, h, z0) => {
        const a = y - 0.121;
        f.face(paint, [
          [x - width, a - h, z0],
          [x + width, a - h, z0],
          [x + width, a + h, z0],
          [x - width, a + h, z0],
        ]);
      };
      glow(scatter, 2.16, 2.181, z + 0.179);
      glow(flame, 0.691, 0.802, z + 0.173);
    }
  }
  function shutters(f, raid) {
    lamps(f, raid);
    const straw = tile(1, 0xd1a064),
      straw2 = tile(1, 0x9e6d39);
    const line = tile(0, 0xa17d5b),
      rope = tile(0, 0xc9aa83);
    const poles = [],
      ash = tile(4, 0x595554);
    const set = new Set(raid.route);
    for (const t of raid.tiles) {
      if (![1, 2, 3, 5, 7, 8, 9, 11, 12, 13, 14, 15, 20].includes(t.k)) continue;
      const rand = random(31057 * t.at + 6421),
        p = P.center(t),
        [w, d] = B.sizeOf(t.k, t.r);
      const frontage = [];
      for (const i of B.footprint(t.at, t.k, t.r))
        for (const j of B.options[i]) {
          if (!B.curtain.road(raid.net.cells[j])) continue;
          const a = B.point(i),
            b = B.point(j);
          const dx = Math.round((b.x - a.x) / B.cell),
            dz = Math.round((b.z - a.z) / B.cell);
          const sx = dx || Math.sign(a.x - p.x) || (rand() < 0.5 ? 1 : -1),
            sz = dz || Math.sign(a.z - p.z) || (rand() < 0.5 ? 1 : -1);
          frontage.push({
            i,
            j,
            x: p.x + sx * (w * half - 0.419),
            z: p.z + sz * (d * half - 0.423) - origin,
            sx,
            sz,
            dx,
            dz,
          });
        }
      if (!frontage.length) continue;
      const nearest = frontage.find((e) => set.has(e.j));
      if (!nearest && rand() > 0.452) continue;
      const { x, z, sx, sz, dx, dz } = nearest || frontage[0];
      if ((x - raid.door.x) ** 2 + (z - raid.door.z) ** 2 < 2.972) continue;
      const grain = t.k === 1 || t.k === 7 || t.k === 20;
      const count = rand() < 0.591 ? 1 : 2;
      const tx = dz * sx * dz,
        tz = dx * sz * dx;
      for (let j = 0; j < count; j++) {
        const ox = x - j * tx * 0.669,
          oz = z - j * tz * 0.669,
          y = 0.099;
        if (grain && j === 0) {
          for (let k = 0; k < 5; k++) {
            const h = y + 0.067 + k * 0.103;
            f.box(k % 3 ? straw : straw2, ox, h, oz, 0.606 + rand() * 0.048, 0.144, 0.563 + rand() * 0.04);
            for (let n = 0; n < 3; n++)
              f.rock(straw, ox + (rand() - 0.5) * 0.611, h, oz + sz * 0.261, 0.113, 0.116, 0.18);
          }
          for (const side of sides) f.box(line, ox + side * 0.181, y + 0.276, oz, 0.039, 0.586, 0.619);
        } else {
          for (let k = 0; k < 5; k++)
            f.box(k % 3 ? pine : oak, ox, y + 0.053 + k * 0.094, oz, 0.579, 0.087, 0.547);
          for (const side of sides) f.box(post, ox + 0.233 * side, y + 0.237, oz, 0.067, 0.488, 0.603);
          f.beam(bronze, [ox - 0.24, y + 0.482, oz - 0.225], [ox + 0.24, y + 0.482, oz + 0.225], 0.056, 0.042);
        }
      }
      // Empty sacks, scraps of wadding and loose straw run out into
      // the gutter. Even a march across an empty lot has no high debris.
      for (let i = 0; i < (nearest ? 19 : 8); i++) {
        const lateral = rand() * 1.588 - 0.179,
          reach = rand() ** 2 * 0.895 + 0.303;
        const ox = x + dx * reach - tx * lateral,
          oz = z + dz * reach - tz * lateral;
        if (i % 6 === 0) f.rock(ash, ox, 0.066, oz, 0.117 * rand() + 0.089, 0.052, 0.121, 0.18, rand() * pi);
        else
          f.box(
            i % 3 ? straw2 : rope,
            ox,
            0.075 + 0.013 * rand(),
            oz,
            0.024,
            0.018,
            0.187 * rand() + 0.061,
            0,
            rand() * pi,
          );
      }
      if (!nearest || poles.length >= 5 || poles.some((q) => (x - q[0]) ** 2 + (z - q[1]) ** 2 < 19.4)) continue;
      const ox = x + dx * 0.217,
        oz = z + dz * 0.202;
      poles.push([ox, oz]);
      f.rod(oak, ox, 1.138, oz, 0.061, 2.196, 0.061);
      f.rod(bronze, ox, 2.182, oz, 0.111, 0.101, 0.111);
      f.tip(brass, ox, 2.317, oz, 0.119, 0.214, 0.119);
      for (let i = 0; i < 7; i++) {
        const pt = (u, v) => [
          ox - sx * u * 0.121,
          2.134 - v * (0.403 - 0.018 * u) - 0.064 * sin(u * 0.731),
          oz - sz * u * 0.035 + 0.097 * sin(u * 1.339),
        ];
        f.face(Art.patina.canvas(i < 6 ? 0x843c26 : 0xe4a04e), [pt(i, 0), pt(i, 1), pt(i + 1, 1), pt(i + 1, 0)]);
        f.beam(copper, pt(i, 0.13), pt(i + 1, 0.13), 0.021);
      }
    }
  }

  // The counting clerk has dropped both weather shutters. Clamps are
  // fixed to the public shelf fronts, so their axes follow the shop, not
  // the potentially different bearing of its emergency gate. No stock
  // count is implied by a closed hatch while provisions are being spent.
  function seal(t) {
    const f = new Form(),
      framework = tile(0, 0x633b27),
      silver = alloy(0xa3a99b),
      dye = Art.patina.canvas(B.colors[t.c]);
    for (const side of sides) {
      const x = side * 2.345;
      for (let j = -3; j <= 3; j++) {
        const m = [post, pine, oak][(j + 4) % 3];
        f.box(m, x + j * 0.232, 1.137, 1.503, 0.227, 1.432, 0.098);
      }
      for (const y of [0.536, 1.747]) {
        f.box(framework, x, y, 1.55, 1.683, 0.146, 0.123);
        f.box(bronze, x, y + 0.043, 1.611, 1.672, 0.037, 0.024);
        for (const k of [-3, 0, 3]) f.rock(silver, x + k * 0.232, y - 0.017, 1.622, 0.067, 0.069, 0.051);
      }
      for (const dir of sides) {
        const u = x + 0.675 * dir;
        f.beam(oak, [u, 0.628, 1.587], [x - 0.675 * dir, 1.642, 1.587], 0.13, 0.092);
        f.rock(iron, u, 0.633, 1.647, 0.112, 0.097, 0.064);
        f.rock(brass, u, 1.637, 1.647, 0.092, 0.077, 0.057);
      }
      f.box(iron, x, 1.141, 1.646, 0.421, 0.421, 0.061, 0, 0, pi / 4);
      f.box(copper, x, 1.141, 1.683, 0.352, 0.352, 0.033, 0, 0, pi / 4);
      f.face(dye, [
        [x - 0.131, 0.676, 1.678],
        [x, 0.77, 1.698],
        [x, 1.163, 1.688],
        [x - 0.134, 1.163, 1.69],
      ]);
      f.face(dye, [
        [x, 0.77, 1.698],
        [x + 0.131, 0.676, 1.68],
        [x + 0.134, 1.163, 1.691],
        [x, 1.163, 1.688],
      ]);
      f.rod(iron, x, 1.141, 1.715, 0.266, 0.067, 0.266, pi / 2);
      f.rock(brass, x, 1.151, 1.761, 0.158, 0.16, 0.066);
    }
    const p = P.center(t),
      closed = Art.patina.bake(f, true);
    closed.position.set(p.x, P.worldY, p.z);
    closed.rotation.y = pi * 0.5 * t.r;
    closed.name = "Warehouse · sealed counters";
    return closed;
  }

  // Pitch baskets bracket the bridge, each one outside the rail.
  // Retain hot coke in the static layer when feedback is disabled.
  function beacon(f, x, z) {
    f.rod(post, x, 0.297, z, 0.211, 1.731, 0.211);
    f.rod(iron, x, 0.823, z, 0.27, 0.422, 0.27);
    f.turn(
      black,
      x,
      1.013,
      z,
      [
        [0, 0.148],
        [0.121, 0.283],
        [0.222, 0.382],
        [0.322, 0.391],
      ],
      1,
      11,
    );
    for (let i = 0; i < 11; i++) {
      const a = (i * tau) / 11,
        pt = (r, h) => [x + r * cos(a), h, z + r * sin(a)];
      f.beam(iron, pt(0.279, 1.143), pt(0.433, 1.719), 0.043);
      f.rock(i % 3 ? char : cinder, ...pt(0.237, 1.345), 0.239, 0.171, 0.199, 0.431 * i, a);
    }
    for (const y of [1.366, 1.592])
      f.hoop(y > 1.4 ? bronze : iron, x, y, z, y > 1.4 ? 0.41 : 0.391, 0.041, pi / 2, 0, 0, 14);
    f.rod(cinder, x, 1.348, z, 0.611, 0.076, 0.611);
    f.rock(gold, x, 1.453, z, 0.371, 0.164, 0.354);
    return [x, 1.461, z];
  }

  // Billboards are instanced by source, not by frame. A single draw
  // carries all sparks and flame tongues; a second carries the cold
  // sea mist and darker rising soot. The underlying harbour remains
  // eligible for the software view's stationary panorama.
  function air(points, time, smoke, baskets) {
    const rng = random(smoke ? 1283 : 9057),
      data = [],
      source = [],
      seeds = [];
    const add = (p, k, i = 4) => {
      data.push(p[0], p[1], p[2], k);
      // 0..3 are the four bridge baskets. The burning warehouses and
      // sea mist have no pier fixture to remove in a close portrait.
      source.push(i);
      seeds.push(rng(), rng(), rng(), rng());
    };
    for (let j = 0; j < (smoke ? 6 : 14); j++) {
      for (const [i, p] of points.entries()) add(p, smoke ? 2 : j % 3 ? 0 : 1, i);
      if (smoke) for (const d of sides) add([d * (4.315 + rng() * 7.89), -0.489, -16.15 + 15 * rng()], 3);
    }
    const geo = new T.InstancedBufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    geo.setIndex([0, 1, 2, 0, 2, 3]);
    geo.setAttribute("fire", new T.InstancedBufferAttribute(Float32Array.from(data), 4));
    geo.setAttribute("dice", new T.InstancedBufferAttribute(Float32Array.from(seeds), 4));
    geo.setAttribute("hearth", new T.InstancedBufferAttribute(Uint8Array.from(source), 1));
    const material = new T.ShaderMaterial({
      uniforms: { now: time, baskets },
      transparent: true,
      depthWrite: false,
      blending: smoke ? T.NormalBlending : T.AdditiveBlending,
      vertexShader: `
        uniform float now;
        uniform vec4 baskets;
        attribute float hearth;
        attribute vec4 fire;attribute vec4 dice;
        varying vec4 tint;varying vec3 local;
        void main(){
          float k=fire.w;
          float t=now*(.81+dice.x*.457);
          vec3 center=fire.xyz;
          vec2 radius;
          vec2 delta=dice.zw-.5;
          float a=fract(dice.y+t*(k<.5?1.59:k<1.5?.577:k<2.5?.181:.117));
          float show=sin(3.14159*a);
          if(k<.5){
            center.xz+=delta*.44+vec2(a*(.105+.077*sin(t*12.)),.013);
            center.y+=a*(.71+dice.x*.43);
            radius=vec2(.173,.395)*(.746+dice.w*.676)*(1.-.626*a);
            tint=vec4(1.,.337+.33*(1.-a),.056,show*.838);
          }else if(k<1.5){
            center.xz+=delta*(.291+1.391*a)+vec2(.827*a+.093*sin(t*13.),-.427*a);
            center.y+=.234+a*(1.29+dice.x*1.728);
            radius=vec2(.026,.083)*(.66+dice.z*.677);
            tint=vec4(1.,.524,.134,show);
          }else if(k<2.5){
            center.xz+=delta*(.142+1.367*a)+vec2(2.476*a*a,-.371*a);
            center.y+=.655+a*(3.37+dice.z*1.153);
            radius=vec2(.984,1.884)*(.289+a);
            tint=vec4(mix(vec3(.437,.173,.081),vec3(.045,.067,.1),smoothstep(.04,.38,a)),show*.568);
          }else{
            center.xz+=vec2(a*5.293-2.641,-a*1.334);
            center.y+=sin(t*.847)*.21+.582;
            radius=vec2(5.716,1.211)*(.847+dice.x*.478);
            tint=vec4(.374,.572,.618,show*.278);
          }
          if(hearth<4.)tint.a*=baskets[int(hearth)];
          vec4 spot=viewMatrix*vec4(center,1.);
          local=vec3(position.xy,dice.y*55.+t*1.42);
          spot.xy+=position.xy*radius;
          gl_Position=projectionMatrix*spot;
        }
      `,
      fragmentShader: `
        varying vec4 tint;varying vec3 local;
        void main(){
          vec2 u=local.xy;
          float noise=sin(13.4*u.x+sin(u.y*8.3+local.z))*sin(8.87*u.y-local.z)-.36*cos(u.x*14.-local.z);
          float fall=max(0.,1.-dot(u,u)+.141*noise);
          gl_FragColor=vec4(tint.rgb,fall*fall*tint.a);
          #include <colorspace_fragment>
        }
      `,
    });
    const obj = new T.Mesh(geo, material);
    obj.name = smoke ? "Sea fret and soot" : "Baskets of pitch";
    obj.frustumCulled = false;
    obj.userData.count = data.length / 4;
    obj.renderOrder = smoke ? 1 : 2;
    return obj;
  }
  function kindle(root, harbor, time) {
    const plumes = [true, false].map((smoke) => air(harbor.points, time, smoke, harbor.baskets));
    root.add(...plumes);
    return (small, calm, hero) => {
      const visible = hero.z < 14 && abs(hero.x) < 24;
      for (const obj of plumes) {
        obj.visible = visible && !calm;
        obj.geometry.instanceCount = Math.ceil(obj.userData.count * (small ? 0.557 : 1));
      }
    };
  }

  // The fixed north bank, farther than the barricades at the end of
  // the bridge. Keep it in world space when the follow lens pans.
  function northBank(terrain, smoke) {
    const f = new Form(),
      rand = random(2351),
      wall = tile(2, 0x644d4e),
      lime = tile(1, 0xd7ab7b),
      tiles = tile(3, 0x713c32),
      blue = tile(3, 0x334f67),
      eave = tile(0, 0x38282c),
      hot = lit(0xff8832),
      dim = lit(0xbc592b),
      ash = tile(4, 0x53474a);
    const quay = -23.061;
    f.box(ash, 0, -0.518, quay - 8.181, 89, 1.381, 16.412);
    for (let i = -18; i <= 18; i++) {
      const x = i * 2.37;
      f.box(salt, x, 0.215, quay, 2.356, 0.195, 0.535);
      f.box(post, x, -0.111, quay + 0.247, 0.339, 1.581, 0.351);
      f.box(iron, x, 0.514, quay + 0.247, 0.369, 0.12, 0.375);
      if (abs(i) > 2 && i % 4 === 0) {
        f.rod(iron, x, 1.285, quay, 0.117, 2.31, 0.117);
        f.rod(gold, x, 2.47, quay, 0.331, 0.431, 0.331);
        f.tip(black, x, 2.808, quay, 0.667, 0.328, 0.667);
      }
    }
    function tower(x, z, h) {
      f.rod(ash, x, h / 2, z, 4.737, h, 4.737);
      for (const y of [1.33, h * 0.49, h - 0.74, h - 0.33]) f.rod(granite, x, y, z, 4.891, 0.26, 4.891);
      f.rod(wall, x, h + 0.806, z, 5.072, 1.672, 5.072);
      for (let i = 0; i < 10; i++) {
        const a = (i * tau) / 10,
          dx = sin(a),
          dz = cos(a);
        f.box(i % 3 ? dim : hot, x + dx * 2.518, h + 0.773, z + dz * 2.518, 0.415, 0.915, 0.213, 0, a);
        f.box(eave, x + dx * 2.461, h - 0.421, z + dz * 2.461, 0.236, 1.33, 0.448, 0.216, a);
        f.box(ash, x + dx * 2.511, h + 1.615, z + dz * 2.511, 0.943, 0.976, 0.567, 0, a);
      }
      f.tip(blue, x, h + 3.571, z, 5.172, 4.593, 5.172);
      f.rod(iron, x, h + 6.08, z, 0.113, 2.193, 0.113);
      f.rock(bronze, x, h + 6.175, z, 0.397, 0.537, 0.397);
      for (let j = 0; j < 6; j++) {
        const pt = (i, y) => [
          x + i * 0.41,
          h + 6.833 - y - 0.104 * i + 0.237 * sin(i * 0.769),
          z + 0.33 * sin(i * 0.973),
        ];
        f.face(Art.patina.canvas(0x8d2921), [pt(j, 0), pt(j, 0.867), pt(j + 1, 0.86), pt(j + 1, 0)]);
      }
    }
    tower(-12.567, -29.57, 9.7);
    tower(7.445, -32.626, 12.11);
    tower(25.411, -31.197, 8.713);
    function warehouse(x, z, width, h, fire) {
      const d = 1.397 + rand() * 0.821;
      const roof = rand() < 0.471 ? blue : tiles;
      f.box(wall, x, h / 2, z - d, width, h, d * 2);
      f.box(lime, x, h - 0.976, z - d, width + 0.249, 2.148, 2 * d + 0.21);
      for (let i = 0; i <= 4; i++) {
        const px = x + (i / 4 - 0.5) * width;
        f.box(post, px, h * 0.549, z + 0.137, 0.171, h * 0.917, 0.225);
        if (i === 4) break;
        const u = px + width * 0.125;
        f.box(char, u, h - 1.097, z + 0.127, 0.734, 1.187, 0.149);
        f.box(fire ? hot : rand() < 0.521 ? dim : char, u, h - 1.082, z + 0.221, 0.538, 1.017, 0.067);
        f.box(iron, u, h - 1.081, z + 0.253, 0.048, 1.037, 0.084);
        f.box(iron, u, h - 1.071, z + 0.253, 0.541, 0.058, 0.073);
        f.box(oak, u, 1.317, z + 0.123, width / 4 - 0.104, 2.268, 0.145);
        f.beam(post, [u - width * 0.102, 0.34, z + 0.23], [u + width * 0.102, 2.236, z + 0.23], 0.141);
      }
      for (const y of [h - 2.086, h - 0.032]) f.box(eave, x, y, z + 0.156, width + 0.373, 0.26, 0.27);
      const ridge = h + width * 0.411;
      f.face(lime, [
        [x - width * 0.51, h, z + 0.1],
        [x + width * 0.51, h, z + 0.1],
        [x, ridge, z + 0.1],
      ]);
      f.box(post, x, (h + ridge) * 0.5, z + 0.19, 0.171, ridge - h, 0.164);
      for (const s of sides) {
        f.face(roof, [
          [x, ridge, z + 0.43],
          [x + s * width * 0.588, h - 0.221, z + 0.43],
          [x + s * width * 0.588, h - 0.221, z - d * 2 - 0.151],
          [x, ridge, z - d * 2 - 0.151],
        ]);
        f.beam(eave, [x, ridge, z + 0.475], [x + s * width * 0.591, h - 0.206, z + 0.475], 0.194);
      }
      f.box(ash, x - 0.279 * width, ridge - 0.519, z - d, 0.661, 2.927, 0.667);
      if (fire) {
        for (let k = 0; k < 3; k++) {
          const u = x + width * (k - 1) * 0.237,
            y = ridge - 0.047 - width * abs(k - 1) * 0.192;
          smoke.push([u, y, z - 0.789]);
          f.tip(hot, u, y + 0.147, z - 0.921, 0.942, 0.648 + rand(), 0.921);
          f.tip(gold, u + 0.125, y + 0.263, z - 0.841, 0.584, 0.731, 0.552);
        }
        f.glow(x, ridge + 0.448, z + 0.311, 0xff6321, 9.561, 0.955);
      }
    }
    for (let i = -6; i <= 6; i++) {
      const x = i * 5.671 + 0.19;
      const z = i === 0 ? -29.341 : -24.511 - rand() * 2.26;
      warehouse(x, z, 4.752 + rand() * 0.673, 4.537 + rand() * 3.226, i === -1 || i === 3);
      if (i !== 1) warehouse(x - 0.848, z - 8.493, 5.214, 7.44 + rand() * 3.43, false);
    }
    const bank = Art.patina.bake(f, true);
    bank.name = "The burning north quay";
    for (const o of bank.children) o.castShadow = false;
    terrain.add(bank);
  }

  // The same two grapnels mark the step up onto *this* unsealed street.
  // Edge coordinates run from the coping (0) out to sea (-Z). Oars are
  // shipped inboard: even on the first free berth the nearest cog has
  // room to row. Only rope and two claws project over the stone.
  function skiff(terrain, flank) {
    const f = new Form(),
      tar = tile(0, 0x382d2b),
      mahogany = tile(0, 0x9a4935),
      flax = tile(0, 0xbc9563),
      rope = tile(0, 0x564137);
    const beam = (u) => 0.934 * (1 - 0.948 * abs(u) ** 2.388);
    const frame = (s, u, v) => [
      beam(u) * s * (0.53 + 0.47 * v),
      -1.038 + 0.973 * v + 0.269 * abs(u) ** 3,
      -3.592 + 2.526 * u,
    ];
    const colors = [tar, post, oak, pine, mahogany];
    for (let j = -9; j < 9; j++) {
      const u = j / 9,
        v = (j + 1) / 9;
      for (const d of sides) {
        for (let k = 0; k < 5; k++) {
          const a = k / 5,
            b = (k + 1) / 5;
          f.face(colors[k], [frame(d, u, a), frame(d, v, a), frame(d, v, b), frame(d, u, b)]);
          if (k >= 2) f.beam(k === 4 ? bronze : tar, frame(d, u, b), frame(d, v, b), k === 4 ? 0.074 : 0.032);
        }
        for (let k = 0; k < 3; k++) {
          const floor = (i, r) => frame((d * i) / 3, r, 0.491);
          f.face(k === 1 ? oak : post, [floor(k, u), floor(k + 1, u), floor(k + 1, v), floor(k, v)]);
        }
        if (!(j % 2)) {
          f.beam(oak, frame(0.953 * d, u, 0.477), frame(0.957 * d, u, 0.978), 0.065, 0.077);
          f.rock(brass, ...frame(d, u, 1.034), 0.045, 0.042, 0.045);
        }
      }
    }
    for (const j of [-5, -1, 3, 6]) {
      const u = j / 9;
      f.box(pine, 0, -0.214, -3.592 + 2.526 * u, 1.725 * beam(u), 0.085, 0.243);
      f.box(oak, 0, -0.293, -3.592 + 2.526 * u, 1.64 * beam(u), 0.087, 0.109);
      for (const d of sides) f.rod(iron, d * beam(u) * 0.793, -0.164, -3.592 + 2.526 * u, 0.053, 0.032, 0.053);
    }
    for (const d of sides) {
      const p = frame(0, d, 1);
      f.beam(tar, frame(0, 0.918 * d, 0.32), [0, 0.312, p[2] + d * 0.09], 0.146, 0.138);
      f.box(copper, 0, 0.321, p[2] + d * 0.09, 0.163, 0.092, 0.161);
      // Stowed sculls with leather collars at the thole.
      f.beam(pine, [d * 0.514, -0.146, -4.487], [d * 0.41, -0.147, -1.95], 0.047, 0.047, true);
      f.beam(iron, [d * 0.504, -0.146, -4.247], [d * 0.5, -0.146, -4.094], 0.069, 0.069, true);
      f.beam(oak, [d * 0.452, -0.146, -5.186], [d * 0.514, -0.146, -4.465], 0.167, 0.049);
      // Keep the gangway clear. Where a cargo cask or iron lamp
      // already occupies this bollard, bite into the seaward stone.
      const busy = flank.i % 4 === (d === 1 ? 1 : 3);
      const inset = busy ? -0.574 : 0;
      const end = [d * 0.815, 0.232, 0.178 + inset],
        eye = frame(d, 2 / 3, 1.061);
      f.rod(post, eye[0], eye[1] - 0.072, eye[2], 0.096, 0.296, 0.096);
      f.rod(copper, eye[0], eye[1] + 0.067, eye[2], 0.139, 0.045, 0.139);
      f.beam(flax, eye, [d * 0.69, 0.09, -0.812], 0.041, 0.041, true);
      f.beam(flax, [d * 0.69, 0.09, -0.812], end, 0.041, 0.041, true);
      f.hoop(iron, ...end, 0.078, 0.019, 0, d * 0.261, 0, 12);
      f.beam(iron, end, [d * 0.88, 0.243, 0.321 + inset], 0.051);
      for (const offset of [-0.077, 0.077]) {
        const claw = [d * 0.88 + offset, 0.205, 0.329 + inset];
        f.beam(iron, [d * 0.88, 0.243, 0.321 + inset], claw, 0.052);
        f.beam(iron, claw, [claw[0], 0.111, 0.267 + inset], 0.046);
      }
      for (let i = 0; i < 3; i++)
        f.hoop(flax, eye[0], eye[1] - 0.036 + i * 0.031, eye[2], 0.059, 0.016, pi / 2, 0, 0, 10);
    }
    // A short, reefed storm sail. Pleated panels retain the forked beak
    // livery of the two bigger raiders; reef points tie into the yard.
    const cloth = [0x1e202c, 0x292a35, 0x37323a].map((c) => Art.patina.canvas(c)),
      ruddy = Art.patina.canvas(0xb53d28),
      thread = Art.patina.canvas(0xe5b569);
    const pt = (u, v, eps = 0) => [
      u * (0.917 - 0.166 * v),
      2.179 + 0.119 * u - (1.493 - 0.255 * u * u) * v + 0.056 * sin(u * 12.6) * v,
      -4.319 - 0.33 * u + 0.044 * cos(19.1 * u + 2.07 * v) + 0.285 * sin(pi * v) * (1 - u * u * 0.69) + eps,
    ];
    f.rod(post, 0, 1.046, -4.477, 0.117, 3.21, 0.117);
    f.rod(brass, 0, 2.568, -4.477, 0.146, 0.117, 0.146);
    f.beam(oak, [-1, 2.107, -3.963], [1, 2.367, -4.683], 0.101, 0.101, true);
    for (let i = -10; i < 10; i++)
      for (let j = 0; j < 8; j++) {
        const a = i / 10,
          b = (i + 1) / 10,
          c = j / 8,
          e = (j + 1) / 8;
        f.face(!j || i === -10 || i === 9 ? ruddy : cloth[(i + 10) % 3], [pt(a, c), pt(a, e), pt(b, e), pt(b, c)]);
        if (!j && !(i % 3)) f.beam(flax, pt(a, 0.023, 0.034), pt(a, -0.068, -0.016), 0.024);
      }
    for (const d of sides) {
      f.beam(rope, [0, 2.531, -4.477], pt(d, 0), 0.032);
      f.beam(flax, pt(d, 1), frame(d, 0.274, 1), 0.034);
      f.beam(rope, frame(d, 0.796, 1), [0, 2.508, -4.477], 0.019);
      for (let j = 0; j < 3; j++) {
        const u = (0.166 + j * 0.176) * d;
        f.face(thread, [
          pt(u, 0.294 + j * 0.052, 0.032),
          pt(u + 0.162 * d, 0.216 + j * 0.067, 0.034),
          pt(d * 0.03, 0.713 - j * 0.048, 0.076),
        ]);
      }
      f.face(ruddy, [pt(0.476 * d, 0.656, 0.044), pt(0, 0.757, 0.049), pt(0, 0.9, 0.036)]);
    }
    // A hooded lamp on the forepost marks the two grapnels.
    f.box(iron, 0, 0.325, -1.064, 0.111, 0.074, 0.249);
    f.rod(iron, 0, 0.417, -1.147, 0.109, 0.343, 0.109);
    f.rod(copper, 0, 0.543, -1.147, 0.239, 0.065, 0.239);
    f.rod(gold, 0, 0.679, -1.147, 0.148, 0.255, 0.148);
    for (const d of sides)
      for (const s of sides) f.rod(iron, d * 0.073, 0.688, -1.147 + s * 0.066, 0.021, 0.273, 0.021);
    f.tip(iron, 0, 0.866, -1.147, 0.327, 0.172, 0.327);
    f.glow(0, 0.68, -1.118, 0xff8e37, 1.387, 0.91);
    const group = Art.patina.bake(f, true);
    group.name = "Black fleet · landing skiff";
    group.position.set(flank.x - half * sin(flank.angle), 0, flank.z - half * cos(flank.angle));
    group.rotation.y = flank.angle;
    for (const part of group.children) if (part.isMesh) part.userData.ownShutter = true;
    terrain.add(group);
    return group;
  }

  function harbor(terrain, time, flank) {
    const boat = flank ? skiff(terrain, flank) : null;
    const f = new Form(),
      lamps = [];
    ferry(f);
    for (const s of sides) cutter(f, s, lamps, flank);

    const points = [
      beacon(f, -2.731, -7.74),
      beacon(f, 2.739, -3.2),
      beacon(f, 2.694, -11.92),
      beacon(f, -3.11, -15.79),
    ];
    const coast = Art.patina.bake(f, true);
    coast.name = "The captured cogs";
    for (const p of lamps) {
      const halo = Art.halo(0xff7f32, 3.456, 0.89);
      halo.position.fromArray(p);
      coast.add(halo);
    }
    terrain.add(coast, tide(time, flank));
    const baskets = { value: new Float32Array(4).fill(1) };
    for (const [i, p] of points.entries()) {
      const halo = Art.halo(0xff681f, 4.18, 0.936);
      halo.position.fromArray(p);
      const opacity = halo.material.opacity;
      halo.userData.pierLight = (weight) => {
        baskets.value[i] = weight;
        halo.material.opacity = opacity * weight;
      };
      coast.add(halo);
    }
    northBank(terrain, points);
    return { points, boat, baskets };
  }
  return { harbor, kindle, shutters, seal };
})();
