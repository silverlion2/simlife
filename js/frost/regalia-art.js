"use strict";
// The mainland lords' field mechanisms. Each assembly hangs from the
// same joints as the armour and remains on the actor after the attack.
// Positions on the floor are taken from FrostRegalia, in metres.
FrostFX.regalia = (() => {
  const { T, Form, alloy, lit, tau } = Art;
  const { leaf, mount } = Art.craft;
  const { Strokes } = FrostFX;
  const R = FrostRegalia;
  const { abs, min, max, sin, cos, exp, PI, sqrt, hypot } = Math;
  const cap = (t) => min(1, max(0, t));
  const smooth = (t) => cap(t) ** 2 * (3 - 2 * cap(t));
  const mix = (a, b, t) => a + (b - a) * t;
  const sides = [-1, 1];
  const rig = new WeakMap(),
    quiet = new WeakSet();
  const iron = alloy(0x292834),
    steel = alloy(0x667581),
    brass = alloy(0xc58c44),
    silver = alloy(0xe1edf6),
    gilt = alloy(0xf4ce82),
    coal = alloy(0x271923);
  const pale = 0xffedaf,
    ember = 0xff682a,
    jade = 0xb2ff76,
    cool = 0xc4ffff;
  const at = (a, r, y = 0) => [sin(a) * r, y, cos(a) * r];
  function node(parent, name, x = 0, y = 0, z = 0) {
    const g = new T.Group();
    g.name = name;
    g.position.set(x, y, z);
    parent.add(g);
    return g;
  }

  // The pommel of the second axe carries a flywheel. Forge the teeth
  // on both faces so the back bevel catches light as a parry tips it.
  function flywheel(parent, part) {
    const f = new Form();
    f.turn(iron, 0, 0, 0, [
      [-0.087, 0.052],
      [-0.045, 0.106],
      [0.045, 0.106],
      [0.087, 0.052],
    ]);
    f.hoop(brass, 0, 0, 0, 0.227, 0.043, PI / 2);
    for (const d of sides) {
      f.hoop(gilt, 0, 0.046 * d, 0, 0.084, 0.012, PI / 2, 0, 0, 12);
      f.rod(lit(jade), 0, d * 0.087, 0, 0.089, 0.016, 0.089);
      f.hoop(lit(pale), 0, 0.031 * d, 0, 0.246, 0.011, PI / 2);
    }
    for (let i = 0; i < 9; i++) {
      const a = (i * tau) / 9;
      const spoke = at(a, 0.157);
      f.box(i % 3 ? steel : gilt, ...spoke, 0.043, 0.053, 0.169, 0, a);
      const base = at(a - 0.156, 0.207),
        tip = at(a + 0.28, R.rim),
        heel = at(a + 0.421, 0.223);
      const tail = at(a - 0.097, 0.346);
      for (const d of sides) {
        const back = at(a + 0.054, 0.292, 0.057 * d);
        const face = (mat, p, q) => f.face(mat, d > 0 ? [p, q, back] : [q, p, back]);
        face(steel, base, tail);
        face(silver, tail, tip);
        face(gilt, tip, heel);
        face(iron, heel, base);
        f.rock(brass, ...back, 0.034, 0.033, 0.033);
      }
    }
    const o = mount(parent, f);
    o.name = part;
    return o;
  }
  const axle = -0.517;
  function briar(upper, arm, scale) {
    const frame = new Form();
    const horn = Art.horn(0x654830),
      ivory = Art.horn(0xf1d399),
      enamel = alloy(0x39694d);
    const rack = sides.map((d) => {
      frame.beam(iron, [d * 0.186, 1.39, -0.248], [d * 0.513, 1.567, -0.422], 0.15);
      frame.rod(brass, d * 0.503, 1.565, -0.398, 0.241, 0.222, 0.241, PI / 2);
      const f = new Form();
      const stem = [
        [0, 0, 0, 0.096],
        [d * 0.174, 0.209, -0.057, 0.081],
        [d * 0.429, 0.327, -0.133, 0.067],
        [d * 0.575, 0.582, -0.144, 0.052],
        [d * 0.598, 0.787, -0.088, 0.026],
      ];
      f.sweep(horn, stem, 9);
      f.sweep(ivory, [stem.at(-1), [d * 0.556, 0.923, 0.045, 0.003]]);
      for (let n = 0; n < 3; n++) {
        const [x, y, z, r] = stem[n + 1];
        const sign = n === 1 ? 1 : -1;
        const end = [x + d * sign * (n ? 0.297 : 0.155), y + (n ? 0.279 : 0.52), z + 0.04, 0.003];
        const knee = [x + 0.116 * d * sign, y + 0.172, z + 0.011, r * 0.472];
        f.sweep(horn, [[x, y, z, r * 0.796], knee], 8);
        f.sweep(ivory, [knee, end], 8);
        f.rod(brass, x, y, z, r * 2.241, 0.051, r * 2.241, 0, 0, -d * 0.521);
        leaf(f, enamel, gilt, [x, y, z], [x + d * (n ? 0.242 : 0.314), y - 0.082, z + 0.038], 0.054, brass);
        leaf(f, gilt, enamel, [x, y, z], [x + d * 0.197, y + 0.099, z + 0.067], 0.044, gilt);
      }
      f.hoop(gilt, d * 0.111, 0.117, 0.017, 0.093, 0.022);
      f.rock(lit(jade), d * 0.111, 0.119, 0.032, 0.111, 0.127, 0.057);
      const part = mount(upper, f, d * 0.506, 1.565, -0.413);
      part.name = "Yew spring";
      return part;
    });
    mount(upper, frame);
    const spool = new Form();
    spool.rod(iron, 0, axle + 0.057, 0, 0.071, 0.137, 0.071);
    for (let i = 0; i < 3; i++) spool.rod(gilt, 0, axle + 0.071 + i * 0.023, 0, 0.113, 0.014, 0.113);
    mount(arm.weapon, spool);
    const disk = flywheel(arm.weapon, "Briar socket");
    disk.position.y = axle;
    disk.scale.setScalar(1 / scale);
    return { disk, rack };
  }

  function handwheel(parent) {
    const f = new Form();
    f.rod(coal, 0, 0, 0, 0.124, 0.135, 0.124);
    f.hoop(brass, 0, 0, 0, 0.226, 0.041, PI / 2, 0, 0, 16);
    f.hoop(gilt, 0, 0.029, 0, 0.215, 0.013, PI / 2);
    for (let i = 0; i < 6; i++) {
      const a = (tau * i) / 6;
      f.box(steel, ...at(a, 0.134), 0.054, 0.045, 0.168, 0, a);
      f.rod(gilt, ...at(a, 0.221, 0.043), 0.051, 0.058, 0.051);
    }
    f.rod(gilt, 0, 0.061, 0, 0.093, 0.043, 0.093);
    return mount(parent, f);
  }
  // Grit clings to a rough casting while the swept bands and the plug
  // catch a narrower reflection. Cut the shaft and stepped brass collar
  // from one open profile. Only the exposed facets and vent throats emit.
  function piston(f, d) {
    const cast = Art.verdigris;
    const rings = [
      [-0.344, 0.106, 0x3a2a24, 0.63],
      [-0.065, 0.106, 0x1d1818, 0.42],
      [-0.049, 0.129, 0x955b35, 0.93],
      [-0.028, 0.131, 0x533527, 0.72],
      [-0.015, 0.117, 0x45322b, 0.61],
      [0.032, 0.116, 0x6b4938, 0.91],
      [0.123, 0.115, 0x604134, 0.75],
      [0.171, 0.113, 0x37211c, 0.47],
      [0.183, 0.122, 0x9c5533, 0.83],
      [0.199, 0.124, 0x4a2d20, 0.65],
      [0.213, 0.116, 0x302523, 0.39],
      [0.271, 0.114, 0x46332a, 0.59],
      [0.293, 0.14, 0x885532, 0.82],
      [0.331, 0.145, 0xb27944, 0.94],
      [0.35, 0.178, 0x8c522a, 0.96],
      [0.396, 0.177, 0xc9975c, 1],
      [0.412, 0.157, 0x76512f, 0.77],
      [0.412, 0.111, 0x241c18, 0.42],
      [0.389, 0.104, 0x291e17, 0.36],
      [0.389, 0.001, 0x241911, 0.33],
    ];
    let previous;
    const n = 12;
    for (let j = 0; j < rings.length; j++) {
      const [y, radius, , value] = rings[j];
      const row = [];
      for (let i = 0; i < n; i++) {
        const a = ((i + 0.38 * d) * tau) / n;
        const pits = sin(i * 51 + j * 79 + d * 7.38);
        const run = sin(i * 13.79 + 1.827 * d);
        const r = radius * (1 + 0.009 * pits + 0.011 * run);
        const h = y + (j > 11 ? 0.0004 : 0.0028) * pits;
        row.push({ p: at(a, r, h), v: value * (0.89 + run * 0.145 + pits * 0.209) });
      }
      if (previous) {
        const metal = cast(rings[j - 1][2]);
        for (let i = 0; i < n; i++) {
          const k = (i + 1) % n;
          const a = previous[i],
            b = previous[k],
            u = row[k],
            v = row[i];
          f.face(metal, [a.p, b.p, u.p, v.p], undefined, [a.v, b.v, u.v, v.v]);
        }
      }
      previous = row;
    }
    // Three interrupted side ports, separated by webs of blackened iron.
    // Their lips sit just proud of the barrel and travel with the stroke.
    for (let i = 0; i < 3; i++) {
      const a = (i * tau) / 3 + d * 0.199;
      const plate = (paint, r, dy, x, w, h) =>
        f.face(paint, [
          at(a + x - w, r, dy - h),
          at(a + x + w, r, dy - h),
          at(a + x + w, r, dy + h),
          at(a + x - w, r, dy + h),
        ]);
      plate(cast(0x211914), 0.124, 0.084, 0, 0.229, 0.078);
      plate(lit(0xba5126), 0.126, 0.079, 0, 0.095, 0.061);
      plate(lit(0xf69b4c), 0.128, 0.066, 0.014, 0.047, 0.035);
      // Hammered locking lug on the brass collar.
      plate(cast(0x41291f), 0.183, 0.375, 0.02, 0.112, 0.022);
      plate(cast(0xa47c4c), 0.185, 0.379, 0.02, 0.089, 0.017);
    }
    f.turn(
      cast(0x94603a),
      0,
      0,
      0,
      [
        [0.39, 0.071],
        [0.421, 0.071],
        [0.432, 0.055],
        [0.432, 0.001],
      ],
      1,
      6,
    );
    f.box(cast(0x33201a), 0, 0.431, 0, 0.077, 0.005, 0.013, 0, d * 0.517);
  }
  function boiler(upper) {
    const jacket = new Form(),
      copper = alloy(0x985036);
    const rack = sides.map((d) => {
      const p = node(upper, "Piston housing", d * 0.647, 1.333, -0.47);
      p.rotation.z = -d * 0.182;
      jacket.beam(iron, [d * 0.136, 1.48, -0.293], [d * 0.674, 1.627, -0.461], 0.233);
      jacket.sweep(
        copper,
        [
          [d * 0.228, 1.96, -0.47, 0.042],
          [d * 0.357, 2.113, -0.477, 0.042],
          [d * 0.523, 2.101, -0.473, 0.042],
          [d * 0.721, 1.825, -0.46, 0.052],
        ],
        9,
      );
      const f = new Form();
      f.turn(
        alloy(0x59453c),
        0,
        0,
        0,
        [
          [-0.067, 0.098],
          [0.011, 0.187],
          [0.637, 0.184],
          [0.696, 0.162],
        ],
        1,
        12,
      );
      // The hot return line darkens the lower two copper collars. Retain
      // the same silhouette and vertices on the still and moving parts.
      const rings = [0.043, 0.143, 0.592, 0.683];
      const patina = [0x895639, 0x75442a, 0x986139, 0xb8864d];
      for (let k = 0; k < rings.length; k++)
        f.rod(alloy(patina[k]), 0, rings[k], 0, 0.404, 0.053, 0.404);
      for (let k = 0; k < 8; k++) {
        const a = (tau * k) / 8;
        f.box(alloy(k % 2 ? 0x3b2a23 : 0x312322), ...at(a, 0.179, 0.369), 0.079, 0.409, 0.035, 0, a);
        const glow = lit(k % 3 === 1 ? 0xc15427 : k % 3 ? 0x9c3f1b : 0xa94b1b);
        f.box(glow, ...at(a, 0.199, 0.359 + 0.012 * sin(a)), 0.024, 0.207, 0.006, 0, a);
      }
      // Bake oxidation into the original metal pass. Carbon collects
      // under each rim, with bright wear on the upper lip. A common stain
      // across the seams avoids a repeated stripe on the cylinder wrap.
      const shell = f.parts.get(iron.material);
      for (let i = 0; i < shell.p.length; i += 3) {
        const x = shell.p[i],
          y = shell.p[i + 1],
          z = shell.p[i + 2];
        const face = shell.n[i + 1];
        const streak = sin(51.7 * x + 19.2 * z + 1.8 * d);
        const scale = cos(113 * x - 53 * z + y * 39.4);
        const wear = (0.84 + 0.24 * streak + 0.23 * scale) * (face < -0.5 ? 0.34 : 1 + 0.31 * face);
        shell.c[i] *= wear * (1 + 0.083 * streak);
        shell.c[i + 1] *= wear;
        shell.c[i + 2] *= wear * (1 - 0.12 * streak);
      }
      mount(p, f);
      const rod = new Form();
      piston(rod, d);
      return mount(p, rod, 0, 0.482, 0);
    });
    mount(upper, jacket);
    const seat = node(upper, "Furnace spindle", 0.901, 1.687, -0.204);
    seat.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), new T.Vector3(0.82, 0.234, 0.516).normalize());
    const nut = new Form();
    nut.rod(coal, 0, -0.151, 0, 0.223, 0.379, 0.223);
    for (const y of [-0.295, -0.151, -0.092]) nut.rod(gilt, 0, y, 0, 0.281, 0.036, 0.281);
    mount(seat, nut);
    const valve = handwheel(seat);
    valve.name = "Release valve";
    const heat = new Form();
    heat.hoop(lit(pale), 0, 0.038, 0, 0.237, 0.019, PI / 2);
    heat.rod(lit(ember), 0, 0.088, 0, 0.088, 0.018, 0.088);
    heat.glow(0, 0.149, 0, 0xff9e1b, 1.421, 0.733);
    const lamp = mount(valve, heat);
    lamp.name = "Vent light";
    return { rack, valve, lamp };
  }

  // All six panes share a single draw. Intersect the reflected eye ray
  // with the actual sword plane in the grip's post-IK frame. Sample the
  // room's sky, sun and rim along the ray if it misses the tapered edge.
  function silvering(upper, arm, rack) {
    const geometry = new T.PlaneGeometry(2, 1, 10, 16);
    const pos = geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const u = pos.getX(i),
        v = pos.getY(i) + 0.5;
      const span = 1 - abs(v * 2 - 1);
      pos.setXYZ(i, 0.117 * u * (0.037 + span), v, 0.058 - 0.043 * v + (0.114 - 0.063 * u * u) * span);
    }
    geometry.computeVertexNormals();
    const toGrip = new T.Matrix4();
    const mat = new T.ShaderMaterial({
      uniforms: {
        ...FrostDaylight.uniforms,
        toGrip: { value: toGrip },
        caustic: { value: -1 },
        split: { value: 0 },
      },
      vertexShader: `
        varying vec3 spot, normalAt, facing;
        varying vec2 glass;
        varying float side;
        void main(){
          mat4 world=modelMatrix*instanceMatrix;
          vec3 axis=mat3(world)[1];
          vec3 n=normal;
          n.y*=dot(world[0].xyz,world[0].xyz)/dot(axis,axis);
          normalAt=mat3(world)*n;
          spot=(world*vec4(position,1.)).xyz;
          facing=isOrthographic?-vec3(viewMatrix[0].z,viewMatrix[1].z,viewMatrix[2].z):spot-cameraPosition;
          glass=uv;
          side=sign(instanceMatrix[3].x);
          gl_Position=projectionMatrix*viewMatrix*vec4(spot,1.);
        }`,
      fragmentShader: `
        uniform vec3 roomSky,roomSoil,roomSun,roomKey,roomRim,roomEdge;
        uniform mat4 toGrip;
        uniform float caustic,split;
        varying vec3 spot,normalAt,facing;
        varying vec2 glass;
        varying float side;
        void main(){
          vec2 p=glass-.5;
          float fissure=abs(p.x-abs(p.y*.61-.083)+.169+.059*sin(p.y*39.));
          float fracture=max(0.,side*split);
          vec3 n=normalize(normalAt+vec3(.0,fracture*.29*sign(p.x),.0));
          vec3 ray=reflect(normalize(facing),n);
          float horizon=smoothstep(-.12,.096,ray.y);
          vec3 colour=mix(roomSoil*vec3(.18,.52,.93),roomSky*vec3(.76,1.32,1.64),horizon);
          colour+=roomKey*3.8*pow(max(0.,dot(roomSun,ray)),46.);
          colour+=roomEdge*2.7*pow(max(0.,dot(roomRim,ray)),38.);
          colour+=roomSky*.83*exp(-abs(ray.y-.089)*17.);
          vec3 local=(toGrip*vec4(spot,1.)).xyz;
          vec3 dir=mat3(toGrip)*ray;
          if(abs(dir.z)>.0002){
            float t=-local.z/dir.z;
            vec2 blade=local.xy+dir.xy*t;
            float width=.112*(1.-smoothstep(1.638,1.901,blade.y));
            if(t>0.&&blade.y>.246&&blade.y<1.901&&abs(blade.x)<width){
              float edge=abs(blade.x)/max(width,.0001);
              colour=mix(vec3(.023,.106,.227),vec3(.92,1.32,1.71),smoothstep(.37,.84,edge));
              colour+=vec3(.098,.573,.891)*(1.-smoothstep(.053,.156,edge));
            }
          }
          float gleam=abs(p.y-.206*p.x-caustic);
          colour+=vec3(.72,1.46,1.88)*(1.-smoothstep(.021,.141,gleam));
          colour=mix(colour,vec3(.019,.075,.164),fracture*.74);
          colour+=vec3(.13,.83,1.32)*fracture*(1.-smoothstep(.01,.031,fissure));
          gl_FragColor=vec4(colour,1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    mat.onBeforeRender = (gl, scene) => {
      FrostDaylight.sample(gl, scene);
      toGrip.copy(arm.weapon.matrixWorld).invert();
    };
    const o = new T.InstancedMesh(geometry, mat, rack.length);
    o.name = "Silvered panes";
    o.instanceMatrix.setUsage(T.DynamicDrawUsage);
    o.frustumCulled = false;
    upper.add(o);
    const m = new T.Matrix4(),
      scale = new T.Vector3();
    const fit = rack.map(({ h, d }) => {
      const base = new T.Matrix4().makeRotationZ(-d * 0.041);
      return base.scale(scale.set(1, h - 0.337, 1)).setPosition(0, 0.196, 0);
    });
    return (s, loss) => {
      for (let i = 0; i < rack.length; i++) {
        const part = rack[i].o;
        part.updateMatrix();
        o.setMatrixAt(i, m.multiplyMatrices(part.matrix, fit[i]));
      }
      o.instanceMatrix.needsUpdate = true;
      mat.uniforms.split.value = (Math.sign(s.gap - s.angle) || 1) * loss;
      const span = cap(s.age / s.move.tell);
      mat.uniforms.caustic.value = quiet.has(s)
        ? -1
        : R.active(s)
          ? 1.68 * (span - s.at) - 0.86
          : s.outcome === "break"
            ? 1 - 2 * loss
            : -1;
    };
  }
  function glass(upper, arm) {
    const back = new Form();
    const rack = [],
      navy = alloy(0x122d4c);
    for (const d of sides) {
      back.beam(iron, [d * 0.113, 1.369, -0.308], [d * 0.376, 1.764, -0.464], 0.151);
      back.rod(silver, d * 0.346, 1.491, -0.442, 0.271, 0.234, 0.271, PI / 2);
      for (let i = 0; i < 3; i++) {
        const f = new Form(),
          h = [1.468, 1.278, 1.114][i];
        const point = [d * 0.045, h, -0.086];
        f.beam(iron, [0, 0, 0], [0, h * 0.774, -0.074], 0.085, 0.061);
        leaf(f, navy, silver, [0, 0.121, 0], point, 0.147, gilt);
        for (const side of sides) {
          f.sweep(
            silver,
            [
              [0, 0.02, 0, 0.026],
              [0.153 * side, h * 0.555, -0.028, 0.026],
              [...point, 0.003],
            ],
            5,
          );
          leaf(f, navy, silver, [0, h * 0.246, 0], [0.194 * side, h * 0.517, 0], 0.047, brass);
        }
        f.rock(lit(cool), 0, 0.192, 0.076, 0.053, 0.093, 0.038);
        const mountPoint = mount(upper, f, d * 0.346, 1.491, -0.446 - 0.069 * i);
        mountPoint.name = "Mirror vane";
        rack.push({ o: mountPoint, d, i, h });
      }
    }
    mount(upper, back);
    return { rack, panes: silvering(upper, arm, rack) };
  }

  // The three techniques share the combat rig's two-link solve. Aim
  // in actor space, leaving the forearm and palm at their true lengths.
  const up = new T.Vector3(0, 1, 0),
    fore = new T.Vector3(0, 0, 1);
  const point = new T.Vector3(),
    guide = new T.Vector3(),
    axis = new T.Vector3(),
    wrist = new T.Vector3();
  const start = new T.Vector3(),
    line = new T.Vector3();
  const shoulder = new T.Quaternion(),
    elbow = new T.Quaternion(),
    weapon = new T.Quaternion(),
    inverse = new T.Quaternion(),
    grip = new T.Quaternion(),
    turn = new T.Quaternion(),
    roll = new T.Quaternion();
  function place(body, upper, arm, weight, twist = 0) {
    const d = arm.upper.position.x < 0 ? -1 : 1;
    // Blend a grip and elbow guide in chest space before solving.
    // Blending three independent joint rotations can send a heavy
    // weapon through a half turn during a perfectly short hand motion.
    shoulder.copy(upper.quaternion).multiply(arm.upper.quaternion);
    elbow.copy(shoulder).multiply(arm.lower.quaternion);
    weapon.copy(elbow).multiply(arm.weapon.quaternion);
    guide.copy(arm.lower.position).applyQuaternion(shoulder);
    start
      .copy(arm.upper.position)
      .applyQuaternion(upper.quaternion)
      .add(upper.position)
      .add(guide)
      .add(line.copy(arm.fist.position).applyQuaternion(elbow));
    guide.normalize().lerp(line.set(d * 1.116, -0.631, -0.952).normalize(), weight);
    inverse.copy(body.quaternion).invert();
    point
      .sub(body.position)
      .applyQuaternion(inverse)
      .lerp(start, 1 - weight);
    Art.longarms.grasp(arm, upper, point, guide, wrist, grip);
    turn.setFromUnitVectors(arm.hasShield ? fore : up, axis.normalize());
    if (twist) turn.multiply(roll.setFromAxisAngle(up, twist));
    arm.weapon.quaternion.copy(grip).multiply(weapon.slerp(inverse.multiply(turn), weight));
  }
  function coil(upper, head, w, yaw, lean) {
    head.rotation.y += w * (-0.72 * yaw - head.rotation.y);
    head.rotation.x -= w * lean * 0.741;
    upper.rotation.y += w * (yaw - upper.rotation.y);
    upper.rotation.x += w * (lean - upper.rotation.x);
  }
  // An impact reaches the near hinge first. Flexible horn, a packed
  // cylinder and each nested glass blade have different return times.
  // Solve from contact age so pause, slow frames and inspection agree.
  function rattle(s, d, rate, drag, lag = 0) {
    const hit = s.owner.reaction;
    if (!hit) return 0;
    const load = cap(0.5 - 0.5 * d * hit.hit.side);
    const t = hit.span - hit.life - lag - 0.021 * (1 - load);
    if (t <= 0) return 0;
    const strength = hit.hit.force * (0.326 + 0.674 * load) * (quiet.has(s) ? 0.38 : 1);
    return strength * sin(rate * t) * exp(-drag * t) * smooth(hit.life / 0.062);
  }
  const whirl = (s) => 16 * min(1, s.age / s.move.tell) ** 2 + 27 * s.span * s.at;
  function cast(actor, r, body, upper, head, arms, s, w, tell, loss) {
    const run = sin(PI * s.at);
    const release = smooth((tell - 0.678) / 0.322);
    const load = 1 - release;
    const speed = w * (0.658 * release + 0.342 * run);
    for (let i = 0; i < 2; i++) {
      const part = r.rack[i],
        d = sides[i];
      const shock = rattle(s, d, 26.877, 9.243);
      const slack = i ? 0.71 * loss : 0.138 * loss;
      part.rotation.set(
        -0.214 + 0.571 * speed + 0.331 * shock - 0.671 * slack,
        -d * 0.154,
        -d * (0.086 + 0.336 * speed + 0.683 * slack + 0.216 * shock),
      );
    }
    r.disk.visible = s.phase !== "move" && s.outcome !== "break";
    if (w <= 0) return;
    coil(upper, head, w, 0.463 * load - 0.164 - 0.294 * run, 0.022 - 0.091 * load + 0.093 * run);
    const flick = 0.477 * run;
    const socket = R.local(s, s.path[0]);
    axis.set(0.478 + 0.214 * load, 0.723 - 0.181 * run, -0.49 + 0.611 * flick).normalize();
    point
      .set(
        socket.x / actor.scale.x + 0.768 * load - 0.164 * run,
        s.path[0].y / actor.scale.x + 0.429 * load - 0.173 * flick,
        socket.z / actor.scale.x - 0.859 * load - 0.185 * run,
      )
      .addScaledVector(axis, -axle);
    place(body, upper, arms[1], w, 1.097 - 0.188 * release);
    axis.set(-0.464 - 0.264 * release, 0.831, -0.284 * release + 0.247 * load);
    point.set(-0.913, 1.143 + 0.192 * load, 0.358 * load - 0.273 * release);
    place(body, upper, arms[0], w, 0.867);
    if (!r.disk.visible) return;
    // The hub is gimballed. Return the spinning disk to the horizontal
    // just as it separates, including the moving carrier's roll.
    arms[1].weapon.getWorldQuaternion(inverse);
    turn.setFromAxisAngle(up, s.angle);
    turn.multiply(roll.setFromAxisAngle(fore, 0.476 * load));
    r.disk.quaternion.identity().slerp(inverse.invert().multiply(turn), w);
    // Spin the axle after the tilt solve. A shortest-path blend of a
    // spinning quaternion can reverse direction at every half turn.
    r.disk.rotateY(whirl(s) + 0.978 * (1 - exp(-22 * s.recoil)));
  }
  function drive(r, body, upper, head, arms, s, w, tell, loss) {
    const strike = smooth((tell - 0.799) / 0.201),
      lift = smooth(tell / 0.731);
    const run = max(0, s.age - s.move.tell) + s.recoil;
    const bounce = sin(run * 24.82) * exp(-run * 9.46);
    const piston = lift * (1 - strike) + 0.383 * sin(PI * s.at);
    for (let i = 0; i < 2; i++) {
      const rod = r.rack[i],
        d = sides[i];
      const shock = rattle(s, d, 39.483, 12.154);
      const vent = i ? 0.211 * loss : 0.019 * loss;
      rod.position.y = 0.481 + 0.383 * piston * w - vent - 0.117 * shock + 0.056 * bounce;
      rod.parent.rotation.z = -d * (0.182 + 0.066 * shock + 0.457 * vent);
    }
    r.lamp.visible = R.valveOpen(s);
    r.valve.visible = s.outcome !== "break";
    r.valve.rotation.y = 5.842 * piston + 0.553 * rattle(s, 1, 33.198, 9.656) + 1.803 * strike;
    if (w <= 0) return;
    coil(
      upper,
      head,
      w,
      -0.287 * (1 - strike) + 0.213 * strike,
      -0.078 * lift + 0.266 * strike + 0.072 * bounce,
    );
    body.position.y -= 0.069 * strike * w;
    const arc = mix(-0.397, 2.001, strike) - 0.131 * bounce;
    axis.set(-0.131 * (1 - strike), cos(arc), sin(arc));
    point.set(
      -0.666,
      2.018 - 0.832 * strike + 0.063 * bounce,
      0.086 + 0.441 * strike + 0.079 * sin(tell * PI),
    );
    place(body, upper, arms[0], w, PI / 2);
    // On the downswing he counters the mallet's momentum with his
    // off hand. Start lifting the shield before the knight reaches its
    // rim. The last simulation sample is also used by the photo rig.
    const near = R.local(s, s.before, s.owner);
    // The locked attack keeps its original heading. The knight can see
    // the eyes tracking, even while moving across the weapon shoulder.
    const focus = Math.atan2(near.x, max(0.382, near.z));
    head.rotation.y += max(-0.316, min(0.316, focus)) * w * (1 - strike);
    head.rotation.x += (0.059 - 0.12 * strike) * w;
    const tuck =
      smooth((2.49 - Math.hypot(near.x, near.z)) / 0.95) *
      smooth((near.x - 0.182) / 0.831) *
      smooth((near.z + 0.47) / 1.07);
    point.set(
      0.662 + 0.295 * tuck + 0.124 * strike,
      1.193 + 0.108 * strike + 0.598 * tuck,
      0.352 + 0.154 * strike - 0.412 * tuck,
    );
    axis.set(0.629 + 0.356 * tuck, 0.114 + 0.414 * tuck, 0.779 - 0.657 * tuck);
    place(body, upper, arms[1], w);
  }
  function fold(r, body, upper, head, arms, s, w, tell, loss) {
    const side = Math.sign(s.gap - s.angle) || 1;
    const fan = w * smooth(tell / 0.703) * (1 - smooth((s.at - 0.631) / 0.369));
    for (const { o, d, i } of r.rack) {
      const shock = rattle(s, d, 53.712 - i * 3.44, 16.194, 0.009 * i);
      const pulse = sin(PI * s.at);
      const slant = (d === side ? 1 : 0.318) * loss;
      o.rotation.set(
        -0.069 - i * 0.077 - 0.229 * pulse - 0.41 * slant + 0.144 * shock,
        d * (0.058 + 0.193 * fan + 0.135 * shock),
        -d * (0.243 + 0.194 * i + (0.027 + 0.139 * i) * fan + 0.366 * slant + 0.129 * shock),
      );
    }
    r.panes(s, loss);
    if (w <= 0) return;
    const aim = smooth((tell - 0.167) / 0.626) * (1 - smooth(s.at / 0.668));
    const draw = smooth(s.at / 0.732);
    coil(upper, head, w, 0.116 + side * (0.317 * aim - 0.217 * draw), 0.044 + 0.116 * aim - 0.131 * draw);
    head.rotation.y += w * side * 0.234 * aim;
    const angle = (s.gap - s.angle) * aim - 0.184 * (1 - aim);
    point.set(
      -0.686 + 0.329 * aim * side,
      1.392 + 0.105 * aim + 0.386 * draw,
      0.174 + 0.513 * aim - 0.389 * draw,
    );
    axis.set(sin(angle), 0.976 - 0.884 * aim, cos(angle) * aim - 0.197 * draw);
    place(body, upper, arms[0], w, 0.593);
    point.set(0.781, 1.281 + 0.146 * draw, -0.078 + 0.537 * draw);
    axis.set(0.911 - 0.583 * draw, 0.211, 0.656 + 0.239 * draw);
    place(body, upper, arms[1], w);
  }
  // The collapsing body is a separate, unsaved pose object. Retain the
  // last live joint rotations on its actor when the simulation lets go.
  function bind(upper, head, arms, s, scale) {
    const frame = node(upper, "Mechanism harness");
    // Fit the moving yoke to the narrower cuirass. Its suspension
    // remains free to settle against the floor after a fall.
    const yoke = node(frame, "Articulated yoke", 0, 0.384, 0);
    yoke.scale.setScalar(0.811);
    const r = [briar, boiler, glass][s.zone](yoke, arms[s.zone === 2 ? 0 : 1], scale);
    r.frame = frame;
    r.state = s;
    r.joints = [upper, head, ...arms.flatMap((a) => [a.upper, a.lower, a.weapon])].map((o) => ({
      o,
      q: new T.Quaternion(),
    }));
    return r;
  }
  function pieces(root) {
    const parts = [];
    root.traverseVisible((o) => {
      if (o.isMesh && !o.isInstancedMesh) parts.push({ joint: o, p: o.geometry.attributes.position.array });
    });
    return parts;
  }
  function collapse(r, e) {
    const t = e.fall || 0,
      w = 1 - smooth(t / 0.214);
    if (w > 0) for (const { o, q } of r.joints) o.quaternion.slerp(q, w);
    const s = r.state;
    if (!r.mounts) {
      r.mounts = r.rack.map((a, k) => {
        const o = s.zone === 2 ? a.o : s.zone ? a.parent : a;
        o.userData.sole = pieces(o);
        const d = s.zone === 2 ? a.d : sides[k];
        const i = s.zone === 2 ? a.i : 0;
        const fold = new T.Quaternion().setFromEuler(
          new T.Euler(0.196, -d * 0.086, -d * (0.159 + 0.148 * i)),
        );
        return { o, start: o.quaternion.clone(), fold, height: a.position?.y };
      });
      r.support = pieces(r.frame);
    }
    if (r.lamp) r.lamp.visible = false;
    r.frame.position.set(0, 0, 0);
    const close = smooth((t - 0.034) / 0.428);
    for (let i = 0; i < r.mounts.length; i++) {
      const { o, start, fold, height } = r.mounts[i];
      o.quaternion.copy(start).slerp(fold, close);
      if (s.zone === 1) r.rack[i].position.y = mix(height, 0.292, close);
    }
  }
  function settle(actor, e, arms) {
    const r = rig.get(actor);
    // Mainland lords retain their weapons even without a mechanism.
    // Detached guard weapons have a separate ballistic trajectory.
    if (!r?.mounts && !e.landing) return;
    const ground = (0.011 - 2.6 * actor.userData.resting.sink) * actor.scale.y;
    if (r?.disk?.visible && !r.joined) {
      const limb = arms[1].lower;
      if (!limb.userData.sole) Art.motion.stopAtGround(actor, limb, ground);
      limb.userData.sole.push(...pieces(r.disk));
      r.joined = true;
    }
    for (const a of arms) {
      if (e.landing && !a.hasShield) {
        // Give the grip room before turning the haft on its butt.
        // Otherwise the maul can alternate between two buried ends
        // and jerk the entire forearm back and forth.
        const clearance = ground + 0.228 * actor.scale.y;
        a.weapon.getWorldPosition(wrist);
        if (wrist.y < clearance) Art.motion.hinge(a.upper, wrist, clearance, 1, 0.554);
        Art.motion.stopAtGround(actor, a.weapon, ground);
        a.fist.quaternion.copy(a.weapon.quaternion);
      }
      for (let i = 0; i < 3; i++) {
        Art.motion.stopAtGround(actor, a.lower, ground);
        if (Art.motion.support(a.lower.userData.sole) >= ground - 0.004) break;
        Art.motion.stopAtGround(actor, a.upper, ground);
      }
    }
    if (!r?.mounts) return;
    for (const { o } of r.mounts) Art.motion.stopAtGround(actor, o, ground);
    const delta = ground - Art.motion.support(r.support);
    if (delta > 0) {
      r.frame.parent.getWorldQuaternion(inverse);
      r.frame.position
        .copy(up)
        .applyQuaternion(inverse.invert())
        .multiplyScalar(delta / actor.scale.y);
      r.frame.updateMatrixWorld(true);
    }
    if (r.panes) r.panes(r.state, r.state.outcome === "break" ? 1 : 0);
  }
  function pose(actor, e, body, upper, head, arms) {
    const s = R.read(e);
    let r = rig.get(actor);
    if (r && (e.hp <= 0 || e.fall)) return collapse(r, e);
    if (!s) return;
    if (!r) rig.set(actor, (r = bind(upper, head, arms, s, actor.scale.x)));
    else if (r.state !== s) r.state = s;
    const charge = cap(s.age / s.move.tell);
    const release = s.phase === "recover" ? cap(s.recoil / s.rest) : 0;
    const broken = s.outcome === "break";
    const w = R.running(s) || s.phase === "recover" ? smooth(charge / 0.327) * (1 - smooth(release)) : 0;
    const loss = broken ? smooth(s.recoil / 0.298) : 0;
    if (!s.zone) cast(actor, r, body, upper, head, arms, s, w, charge, loss);
    else if (s.zone === 1) drive(r, body, upper, head, arms, s, w, charge, loss);
    else fold(r, body, upper, head, arms, s, w, charge, loss);
    if (broken && release) {
      const wind = sin(PI * release),
        yaw = [1, -1, Math.sign(s.gap - s.angle)][s.zone];
      upper.rotation.z += 0.184 * yaw * wind;
      upper.rotation.x -= 0.212 * wind;
      head.rotation.x += 0.136 * wind;
      const pry = arms[s.zone === 2 ? 0 : 1];
      pry.upper.rotation.z += 0.452 * yaw * wind;
      pry.lower.rotation.x += 0.383 * wind;
    }
    for (const { o, q } of r.joints) q.copy(o.quaternion);
  }

  // Dark seams keep both the safe route and the dangerous side legible
  // over sunlit paving, snow and the bright parts of a spell.
  const seam = 0x381424,
    mint = 0x84ffd4,
    red = 0xfa3720,
    gold = 0xffbb42;
  const stripe = (r, tint, edge) => [
    [r - 0.121, tint, 0.157],
    [r - 0.046, seam, 0.779],
    [r - 0.01, tint, 0.991],
    [r + 0.018, edge, 0.967],
    [r + 0.051, seam, 0.838],
    [r + 0.123, tint, 0],
  ];
  const lane = (r, tint, edge) => [
    ...stripe(r, tint, edge)
      .map(([w, c, a]) => [-w, c, a])
      .reverse(),
    [0, tint, 0.224],
    ...stripe(r, tint, edge),
  ];
  function chevron(m, x, z, a, tint, size = 0.317) {
    const pos = (u, v) => [x + size * (u * cos(a) + v * sin(a)), 0, z + size * (v * cos(a) - u * sin(a))];
    for (const d of sides) {
      m.triangle(pos(0, 1.01), pos(d * 1.196, -0.441), pos(0, 0.071), seam, 0.868);
      m.triangle(pos(0, 0.87), pos(d, -0.373), pos(0, 0.262), tint, 0.954);
    }
  }
  function warning(view, parent, m, name, origin, angle = 0, high = 0.077) {
    const o = m.mesh(false);
    o.name = name;
    o.position.set(origin.x, high, origin.z);
    o.rotation.y = angle;
    FrostFX.warband.trim(view.game, o);
    parent.add(o);
    return o;
  }
  function moving(o) {
    o.frustumCulled = false;
    return o.geometry.attributes.position.setUsage(T.DynamicDrawUsage);
  }
  // At the turning point the ellipse is tighter than the width of the
  // rim. A normal offset would fold back through its own stroke. Round
  // caps on the collision chords form their swept union instead.
  function orbit(view, group, s, returning) {
    const half = (s.path.length - 1) / 2;
    const points = s.path.slice(half * returning, half * (returning + 1) + 1).map((p) => R.local(s, p));
    const r = R.rim + FrostPhysics.knightRadius;
    const range = (k) => {
      const a = points.map((p) => p[k]);
      return [min(...a) - r - 0.144, max(...a) + r + 0.144];
    };
    const [x0, x1] = range("x"),
      [z0, z1] = range("z");
    const width = x1 - x0,
      height = z1 - z0;
    const canvas = document.createElement("canvas");
    canvas.width = Math.ceil(width * 64);
    canvas.height = Math.ceil(height * 64);
    const ctx = canvas.getContext("2d");
    ctx.scale(canvas.width / width, canvas.height / height);
    ctx.translate(-x0, -z0);
    const center = R.local(s, { x: 0, z: 0 });
    ctx.beginPath();
    ctx.arc(center.x, center.z, FrostTrajectory.ray(view.game, { x: 0, z: 0 }, 0, 18), 0, tau);
    ctx.clip();
    ctx.lineJoin = ctx.lineCap = "round";
    ctx.beginPath();
    for (const p of points) ctx.lineTo(p.x, p.z);
    const stroke = (dr, col) => {
      ctx.strokeStyle = col;
      ctx.lineWidth = 2 * (r + dr);
      ctx.stroke();
    };
    stroke(0.059, "#260b1c");
    stroke(0.018, "#fff1a3");
    stroke(-0.016, returning ? "#ffa71a" : "#ff4723");
    stroke(-0.076, "#4f1827");
    ctx.globalCompositeOperation = "destination-out";
    stroke(-0.101, "#000");
    ctx.globalCompositeOperation = "source-over";
    stroke(-0.089, returning ? "#ef921348" : "#fe301a42");
    // Space the direction markers in metres, independent of braking.
    const cumulative = [0];
    for (let i = 1; i < points.length; i++) {
      const p = points[i],
        q = points[i - 1];
      cumulative.push(cumulative[i - 1] + hypot(p.x - q.x, p.z - q.z));
    }
    const length = cumulative[half],
      count = max(1, Math.floor(length / 1.484));
    for (let j = 1; j <= count; j++) {
      const index = cumulative.findIndex((d) => d >= (length * j) / (count + 1));
      const i = min(half - 1, max(1, index)),
        p = points[i],
        a = points[i - 1],
        b = points[i + 1];
      ctx.save();
      ctx.translate(p.x, p.z);
      ctx.rotate(-Math.atan2(b.x - a.x, b.z - a.z));
      ctx.beginPath();
      ctx.moveTo(0, 0.301);
      ctx.lineTo(-0.316, -0.124);
      ctx.lineTo(0, 0.044);
      ctx.lineTo(0.316, -0.124);
      ctx.closePath();
      ctx.lineWidth = 0.046;
      ctx.strokeStyle = "#390e1e";
      ctx.stroke();
      ctx.fillStyle = returning ? "#ffedaf" : "#ffa36a";
      ctx.fill();
      ctx.restore();
    }
    const map = new T.CanvasTexture(canvas);
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = 4;
    const o = new T.Mesh(
      new T.PlaneGeometry(width, height),
      new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false }),
    );
    o.name = returning ? "Return orbit" : "First orbit";
    const c = R.world(s, (x0 + x1) / 2, (z0 + z1) / 2);
    o.position.set(c.x, 0.073 + returning * 0.009, c.z);
    o.rotation.set(-PI / 2, s.angle, 0, "YXZ");
    group.add(o);
    return o;
  }
  function path(view, group, s) {
    const disk = flywheel(group, "Free wheel");
    const shadow = Art.shadow(1.19, 1.19, 0.829);
    group.add(shadow);
    const marks = [0, 1].map((j) => orbit(view, group, s, j));
    const m = new Strokes(),
      n = 12;
    const bands = [
      [-1, gold, 0],
      [-0.48, red, 0.67],
      [0, pale, 0.927],
      [0.48, red, 0.67],
      [1, gold, 0],
    ];
    m.band(n, bands, () => [0, 0, 0]);
    const wake = m.mesh(),
      buf = moving(wake);
    wake.name = "Briar streak";
    group.add(wake);
    return () => {
      const danger = R.active(s);
      marks[0].visible = danger && s.at < 0.5;
      marks[1].visible = danger;
      marks[0].material.opacity = 0.957;
      marks[1].material.opacity = s.at < 0.5 ? 0.667 : 1;
      disk.visible = shadow.visible = s.phase === "move";
      wake.visible = disk.visible && danger && view.feedback !== 0;
      if (!disk.visible) return;
      const p = R.wheel(s);
      disk.position.set(p.x, p.y, p.z);
      disk.rotation.set(0, s.angle + whirl(s), 0);
      shadow.position.set(p.x, 0.042, p.z);
      if (!wake.visible) return;
      let k = 0;
      for (let i = 0; i <= n; i++) {
        const v = i / n,
          t = s.at - ((1 - v) * 0.138) / s.span;
        const a = R.wheel(s, t),
          b = R.wheel(s, t + 0.018);
        const rad = Math.atan2(b.x - a.x, b.z - a.z);
        for (const [d] of bands) {
          const w = d * R.rim * v;
          buf.setXYZ(k++, a.x + w * cos(rad), a.y, a.z - w * sin(rad));
        }
      }
      buf.needsUpdate = true;
    };
  }

  function slide(guide, d) {
    const f = new Form();
    f.box(coal, d * 0.041, 0.318, 0, 0.163, 0.532, 2 * R.half);
    for (const y of [0.132, 0.637]) {
      f.box(steel, d * 0.019, y, 0, 0.242, 0.143, 2 * R.half);
      f.box(lit(ember), 0, y + 0.057, 0, 0.233, 0.051, 2 * R.half);
    }
    for (const sign of sides) {
      const z = sign * R.half;
      f.rod(brass, 0, 0.368, z, 2 * R.jawRadius, 0.676, 2 * R.jawRadius);
      f.rod(iron, 0, 0.713, z, 0.168, 0.097, 0.168);
      f.rock(lit(pale), 0, 0.756, z, 0.109, 0.053, 0.109);
    }
    for (let j = -4; j <= 4; j++) {
      const z = 0.311 * j;
      f.box(j % 2 ? iron : brass, d * 0.042, 0.438, z, 0.174, 0.653, 0.181);
      f.rock(gilt, d * 0.066, 0.741, z, 0.122, 0.074, 0.124);
      f.box(lit(ember), -d * 0.064, 0.384, z, 0.04, 0.338, 0.271);
      f.tip(silver, -d * 0.038, 0.448, z, 0.186, 0.198, 0.26, 0, 0, (d * PI) / 2);
    }
    const o = mount(guide, f);
    o.name = "Anvil lip";
    return { o, d };
  }
  function press(view, group, s) {
    const here = new Strokes();
    const r = FrostPhysics.knightRadius + R.jawRadius;
    const width = R.jaw(0),
      extent = R.half + r;
    here.band(1, lane(extent, red, gold), (u, d) => [(u * 2 - 1) * width, 0, d]);
    for (const d of sides) {
      here.band(1, lane(r, red, pale), (u, h) => [width * d + h, 0, (u * 2 - 1) * R.half]);
      for (const sign of sides) {
        here.band(14, stripe(r, red, gold), (u, w) => [
          d * (width + cos((u * PI) / 2) * w),
          0,
          sign * (R.half + sin((u * PI) / 2) * w),
        ]);
      }
      for (const a of [1.317, 2.093]) chevron(here, d * a, 0, (-d * PI) / 2, pale, 0.425);
      for (const b of [extent + 0.121, extent + 0.537]) chevron(here, 0, d * b, d < 0 ? PI : 0, mint, 0.362);
    }
    const crush = warning(view, group, here, "Press bed", s.center, R.axis(s));
    const vent = new Strokes();
    const arc = PI - 2 * R.ventAngle;
    vent.ring(2.389, [[-1.457, gold, 0], [-0.842, gold, 0.404], ...stripe(0, gold, pale)], R.ventAngle, arc);
    for (const a of [R.ventAngle, PI - R.ventAngle]) {
      vent.band(1, lane(0.061, gold, pale), (u, d) => {
        const [x, , z] = at(a, 0.881 + u * 1.514);
        return [x + d * cos(a), 0, z - d * sin(a)];
      });
    }
    for (const a of [1.02, PI / 2, PI - 1.02]) {
      const [x, , z] = at(a, 1.983);
      chevron(vent, x, z, a + PI, pale);
    }
    const side = warning(view, group, vent, "Valve reach", s.start, s.angle, 0.097);
    const guide = node(group, "Pressure slide", s.center.x, 0, s.center.z);
    guide.rotation.y = R.axis(s);
    const jaws = sides.map((d) => slide(guide, d));
    return () => {
      crush.visible = R.active(s);
      side.visible = R.valveOpen(s);
      const lift = smooth(s.age / 0.409);
      const fold = s.phase === "recover" ? smooth(s.recoil / s.rest) : 0;
      const snap = s.phase === "recover" && s.outcome === "break" ? fold : 0;
      for (const { o, d } of jaws) {
        o.position.x = d * R.jaw(s.at * (1 - snap));
        o.position.y = -0.813 * (1 - lift + lift * fold);
        o.rotation.z = -d * 0.219 * snap;
      }
    };
  }
  // Batch the fragments of one glass pour. Fixed instance counts keep
  // the cost independent of the number of facets in each shard.
  function shards(parent, count) {
    const f = new Form();
    leaf(f, silver, alloy(0x3984bc), [0, 0, 0], [0, 0.729, -0.198], 0.188, lit(cool));
    leaf(f, alloy(0x4466a0), silver, [0, 0.034, 0], [0.296, 0.401, 0.047], 0.088, lit(0x5bf1ff));
    const list = f.bake().children.map((m) => {
      const o = new T.InstancedMesh(m.geometry, m.material, count);
      o.instanceMatrix.setUsage(T.DynamicDrawUsage);
      o.frustumCulled = false;
      parent.add(o);
      return o;
    });
    const piece = new T.Object3D();
    return (fn) => {
      for (let i = 0; i < count; i++) {
        fn(piece, i);
        piece.updateMatrix();
        for (const o of list) o.setMatrixAt(i, piece.matrix);
      }
      for (const o of list) o.instanceMatrix.needsUpdate = true;
    };
  }
  function mirror(view, group, s) {
    const a0 = s.gap + s.arc,
      span = tau - 2 * s.arc;
    const guide = new Strokes();
    guide.ring(
      s.outer,
      [[s.inner - s.outer, red, 0.039], [-0.33, red, 0.144], ...stripe(0, red, gold)],
      a0,
      span,
    );
    const entry = new Strokes(),
      target = max(2.034, min(s.distance, s.outer - 0.91));
    entry.ring(
      s.outer,
      [
        [s.inner - s.outer, mint, 0.031],
        [-0.143, mint, 0.238],
        [0, mint, 0.309],
      ],
      -s.arc,
      2 * s.arc,
    );
    for (const d of sides) {
      const a = s.arc * d;
      entry.band(1, lane(0.061, mint, cool), (u, w) => {
        const [x, , z] = at(a, mix(s.inner, s.outer, u));
        return [x + w * cos(a), 0, z - w * sin(a)];
      });
      for (let j = 0; j < 9; j++) {
        const b = a0 + ((j + 0.5) * span) / 18 + (d > 0 ? span / 2 : 0);
        const [x, , z] = at(b, target);
        chevron(guide, x, z, b + PI, 0xff8a48, 0.279);
      }
      chevron(entry, 0.653 * d, target, (-d * PI) / 2, pale, 0.357);
    }
    entry.triangle([0, 0, target + 0.409], [0.202, 0, target], [0, 0, target - 0.409], cool, 0.89);
    entry.triangle([0, 0, target + 0.409], [-0.202, 0, target], [0, 0, target - 0.409], mint, 0.94);
    const plate = warning(view, group, guide, "Mirror floor", s.start);
    const gap = warning(view, group, entry, "Broken pane", s.start, s.gap, 0.085);
    const n = 112,
      cols = lane(R.frost, 0x479efa, cool);
    const bearings = Array.from({ length: n + 1 }, (_, i) => {
      const a = a0 + (span * i) / n;
      return {
        x: sin(a),
        z: cos(a),
        limit: FrostTrajectory.ray(view.game, s.start, a, s.outer + 0.416) - 0.003,
      };
    });
    const m = new Strokes();
    m.band(n, cols, () => [0, 0, 0]);
    const wave = m.mesh(false),
      buf = moving(wave);
    wave.name = "Inward rim";
    wave.position.set(s.start.x, 0.112, s.start.z);
    group.add(wave);
    const front = node(group, "Mirror teeth", s.start.x, 0, s.start.z);
    const count = 16,
      place = shards(front, count);
    return () => {
      wave.visible = gap.visible = R.active(s);
      plate.visible = wave.visible && s.phase === "tell";
      front.visible = wave.visible && view.feedback !== 0;
      if (!wave.visible) return;
      const r = R.radius(s, s.at);
      let k = 0;
      for (const b of bearings)
        for (const [d] of cols) {
          const w = min(r + d, b.limit);
          buf.setXYZ(k++, b.x * w, 0, b.z * w);
        }
      buf.needsUpdate = true;
      if (!front.visible) return;
      place((o, i) => {
        const j = Math.round((n * (i + 0.5)) / count),
          b = bearings[j];
        const scale =
          (0.827 + 0.154 * cos(i * 4.16)) * cap((b.limit - r) * 3.8) * cap(r / 3.21) * smooth(s.age / 0.416);
        o.position.set(b.x * r, 0.049, b.z * r);
        o.rotation.set(-0.263, a0 + (span * j) / n, 0.144 * sin(i), "YXZ");
        o.scale.setScalar(scale);
      });
    };
  }

  // Broken mechanisms part company with the carrier. Transfer the
  // point and orientation before the next pose hides the original.
  function detach(view, s, group) {
    const furnace = s.zone === 1;
    const begin = new T.Vector3(),
      before = new T.Quaternion();
    if (furnace) {
      const carrier = rig.get(view.units?.get(s.owner))?.valve;
      if (carrier) {
        carrier.getWorldPosition(begin);
        carrier.getWorldQuaternion(before);
      } else {
        const p = R.world(s, 1.527, -0.303);
        begin.set(p.x, 2.83, p.z);
      }
    } else {
      const p = R.wheel(s);
      begin.set(p.x, p.y, p.z);
      before.setFromAxisAngle(up, s.angle + whirl(s));
    }
    const part = furnace ? handwheel(group) : flywheel(group, "Deflected wheel");
    const size = furnace ? 1.68 : 1;
    const travel = s.angle + (furnace ? 1.927 : -1.146);
    const reach = FrostTrajectory.ray(view.game, begin, travel, 4.21);
    const shadow = Art.shadow(0.987, 0.987, 0.825);
    group.add(shadow);
    const jet = [];
    if (furnace) {
      for (let i = 0; i < (view.feedback === 2 ? 9 : 5); i++) {
        const mist = Art.halo(0xf8e7de, 1, 0.384);
        mist.material.blending = T.NormalBlending;
        jet.push(mist);
        group.add(mist);
      }
    }
    const g = 9.81,
      h = 0.111,
      v = furnace ? 0.577 : 1.148;
    const impact = sqrt(v * v + 2 * g * max(0, begin.y - h));
    const t0 = (v + impact) / g,
      b = 0.316 * impact,
      t1 = t0 + (2 * b) / g,
      end = t1 + 0.388;
    const tick = (u) => {
      group.visible = view.feedback !== 0;
      const t = end * u,
        dt = min(t, t0),
        f = max(0, t - t0);
      const after = min(f, t1 - t0);
      const rebound = after * (b - 0.5 * g * after);
      const settle = smooth((t - t0) / (t1 - t0 + 0.14));
      const y = begin.y + dt * (v - 0.5 * g * dt) + rebound;
      const slide = min(reach, 2.68 * (dt + 0.092 * (1 - exp(-8 * f))));
      const x = begin.x + sin(travel) * slide,
        z = begin.z + cos(travel) * slide;
      part.position.set(x, y + 0.279 * settle * (1 - settle), z);
      part.quaternion
        .copy(before)
        .slerp(turn.identity(), settle)
        .multiply(roll.setFromAxisAngle(fore, sin(t * 8.478) * (1 - settle)))
        .multiply(roll.setFromAxisAngle(up, 21.131 * dt + 1.963 * (1 - exp(-9 * f))));
      part.scale.setScalar(size * (1 - smooth((u - 0.867) / 0.133)));
      shadow.position.set(x, 0.033, z);
      shadow.material.opacity = cap((1 - u) * 6) * (0.773 - 0.146 * y);
      for (let i = 0; i < jet.length; i++) {
        const p = cap((t - i * 0.041) / 0.569);
        const a = s.angle + 0.851 + 0.097 * sin(i * 7.09);
        const cloud = jet[i];
        cloud.position.set(
          begin.x + sin(a) * p * 1.487,
          begin.y + 0.848 * p * p,
          begin.z + cos(a) * p * 1.487,
        );
        cloud.scale.setScalar(0.398 + 1.672 * p);
        cloud.material.opacity = 0.492 * sin(PI * p);
      }
    };
    tick(0);
    view.timed(group, end, tick);
  }
  function reflect(view, s, group) {
    const count = view.feedback === 2 ? 9 : 5;
    const place = shards(group, count),
      r = R.radius(s, s.at);
    const tick = (u) => {
      group.visible = view.feedback !== 0;
      place((o, i) => {
        const k = i / (count - 1) - 0.5;
        const a = s.gap + s.arc * k * 1.83;
        const t = cap(u * 1.239 - 0.039 * i);
        const len = mix(r, 0.856, t);
        o.position.set(
          s.start.x + sin(a) * len,
          0.193 + 2.561 * t + sin(t * PI) * (0.631 + k),
          s.start.z + cos(a) * len,
        );
        o.rotation.set(-1.287, a, k * 1.236 + sin(t * PI) * 0.723, "YXZ");
        o.scale.setScalar(sin(PI * t) ** 0.48);
      });
    };
    tick(0);
    view.timed(group, 0.417, tick);
  }
  function event(view, p) {
    const s = p.state;
    if (p.kind === "tell") {
      const group = new T.Group();
      group.name = "Sovereign mechanism";
      const draw = [path, press, mirror][s.zone](view, group, s);
      const update = () => {
        group.visible = !view.game.result && (R.running(s) || s.phase === "recover");
        if (view.feedback === 0) quiet.add(s);
        else quiet.delete(s);
        if (group.visible) draw();
      };
      update();
      view.timed(group, s.move.tell + s.span + 0.784, update);
    } else if (p.kind === "break" && view.feedback !== 0) {
      const group = new T.Group();
      group.name = "Broken mechanism";
      if (s.zone === 2) reflect(view, s, group);
      else detach(view, s, group);
    }
  }
  function message(p, say) {
    const s = p.state;
    if (p.kind === "tell") say(s.move.name + "　·　" + s.move.cue, (s.move.tell + s.span * 0.372) * 1000);
    else if (p.kind === "break") {
      const hit = ["弹开荆轮", "击碎阀门", "镜刃反转"][s.zone];
      say(hit + (s.armed ? "　·　再袭已阻止，趁势反击" : "　·　趁势反击"), 1160);
    }
  }
  // Folded sparks run inward across the boots. Each point turns with
  // the live stance, along the actual bearing of one outgoing shard.
  // The grip holds a smaller cluster, clear of the helmet and eyes.
  const scatterLights = new WeakMap();
  function scatterFacets(grip, zone) {
    const vertices = [],
      colors = [],
      indices = [];
    const point = new T.Vector3();
    const fire = new T.Color([0xff7238, 0xff5426, 0xff6758][zone]);
    const hot = new T.Color([0xffedaf, 0xffd58b, 0xffefdc][zone]);
    const soot = new T.Color(0x9b3124);
    const n = grip ? 5 : 10;
    for (let i = 0; i < n; i++) {
      const a = (i * tau) / n;
      const base = vertices.length / 3;
      function pin(x, y, z, color) {
        point.set(x * cos(a) + z * sin(a), y, z * cos(a) - x * sin(a));
        vertices.push(point.x, point.y, point.z);
        colors.push(color.r, color.g, color.b);
      }
      // A raised keel keeps the facet visible at shoulder height. The
      // tapered tail stays dark so gaps remain obvious in the overhead lens.
      pin(0, -0.037, 1.177, hot);
      pin(-0.071, 0, 0.931, fire);
      pin(0, 0.124, 0.975, hot);
      pin(0.071, 0, 0.931, fire);
      pin(0, 0.037, 0.693, soot);
      pin(0, -0.097, 0.957, fire);
      for (const k of [2, 5]) {
        for (const t of [0, 1, k, 1, 4, k, 4, 3, k, 3, 0, k]) indices.push(base + t);
      }
    }
    const geometry = new T.BufferGeometry();
    geometry.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
    geometry.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
    geometry.setIndex(indices);
    const o = new T.Mesh(
      geometry,
      new T.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: T.DoubleSide }),
    );
    o.name = grip ? "Shard grip" : "Ten shard bearings";
    o.renderOrder = 2;
    o.material.forceSinglePass = true;
    return o;
  }
  function gather(view, context, bus) {
    const g = view.game;
    for (const [e, actor] of view.units) {
      if (e.kind !== 2) continue;
      const cue = R.scatter(g, e);
      let light = scatterLights.get(actor);
      if (!cue) {
        if (light) light.hand.visible = light.feet.visible = false;
        continue;
      }
      if (!light) {
        const feet = scatterFacets(false, g.zone),
          hand = scatterFacets(true, g.zone);
        actor.add(feet);
        actor.userData.hilt.add(hand);
        light = { feet, hand };
        scatterLights.set(actor, light);
      }
      const { hand, feet } = light;
      const u = view.feedback ? smooth(cue.fill) : 0.429;
      const r = (1.464 - 0.587 * u) / actor.scale.x;
      feet.visible = true;
      feet.scale.set(r, 1 / actor.scale.y, r);
      feet.position.y = (0.189 + 0.716 * u) / actor.scale.y;
      feet.rotation.y = cue.offset;
      feet.material.opacity = 0.816 + 0.179 * u;
      hand.visible = !!view.feedback;
      hand.scale.setScalar(0.144 + 0.119 * (1 - u));
      hand.rotation.y = 1.921 * u;
      hand.material.opacity = 0.553 + 0.364 * u;
      FrostRegaliaAudio.scatter(context, bus, e, g, view.camera);
    }
  }
  return { pose, settle, event, message, warning: gather };
})();
