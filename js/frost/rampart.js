"use strict";
// At the mouth of the same harbour. Three slipways are inlaid into a
// causeway, with the player's own rooftops on the sheltered side.
Art.rampart = (() => {
  const { T, pi, tau, Form, tile, lit, alloy } = Art,
    W = FrostBastion;
  const { chain } = Art.craft;
  const stone = tile(2, 0x989a9b),
    block = tile(2, 0xdad5c4),
    basalt = tile(5, 0x556073),
    oak = tile(0, 0x996a52),
    tar = tile(0, 0x573d37),
    iron = alloy(0x1f2734),
    bronze = alloy(0xa96637),
    gold = alloy(0xdda451),
    patina = alloy(0x297c75),
    amber = lit(0xffbe66),
    blue = lit(0x8bece4),
    signs = [-1, 1];
  // One continuous wet surface. Battered plank ends, countersunk bolts,
  // salt in the joints and the sheen of pooled water are in deck coordinates.
  function deck() {
    const mat = new T.MeshPhongMaterial({ map: Art.maps[0], shininess: 71, specular: 0x334152 });
    mat.onBeforeCompile = (s) => {
      s.fragmentShader = s.fragmentShader
        .replace(
          "#include <map_fragment>",
          `
        vec2 p=(vMapUv-.5)*vec2(21.66,20.08);
        float lane=mod(p.x+3.125,6.25)-3.125;
        float dist=abs(lane);
        float walk=1.-smoothstep(1.61,1.65,dist);
        vec2 size=mix(vec2(.79,1.08),vec2(3.252,.351),walk);
        vec2 grid=vec2(lane,p.y)/size;
        grid.x+=.5*(1.+mod(floor(grid.y),2.))*(1.-walk);
        vec2 cut=(.5-abs(fract(grid)-.5))*size;
        float hash=fract(sin(dot(floor(grid),vec2(71.79,32.1)))*1236.91);
        vec2 uv=abs(fract(vec2(lane*.209,p.y*.293)+hash)*2.-1.);
        vec2 uv2=abs(fract(mat2(.162,-.095,.093,.166)*p+.35)*2.-1.);
        vec2 pl=vec2(fract(grid.x),fract(grid.y)*.107+hash*.86);
        vec3 granite=texture2D(map,uv*vec2(.318,.48)+vec2(.341,.01)).rgb;
        vec3 stone=texture2D(map,uv2*vec2(.318,.48)+vec2(.676,.01)).rgb;
        vec3 wood=texture2D(map,pl*vec2(.318,.478)+vec2(.006,.511)).rgb;
        float gray=dot(wood,vec3(.3,.6,.1));
        vec3 slate=mix(granite,stone,.463)*vec3(.24,.35,.472);
        vec3 plank=mix(wood,vec3(gray),.581)*vec3(.51,.44,.39);
        float joint=min(cut.x,cut.y)+.041*(granite.r-.21);
        float seam=smoothstep(-.004,.031,joint);
        float lip=1.-smoothstep(.028,.064,joint);
        float nail=walk*(1.-smoothstep(.009,.036,length(cut-vec2(.113,.08))));
        float ray=abs(dist-1.812);
        float rail=1.-smoothstep(.132,.156,ray);
        float brass=1.-smoothstep(.009,.031,abs(ray-.095));
        vec3 base=mix(slate,plank,walk)*(.63+.39*hash)*(.27+.73*seam);
        base=mix(base,vec3(.012,.019,.027),rail);
        base+=vec3(.298,.136,.049)*(brass+nail)*(.36+granite.g*1.77);
        float lip2=abs(abs(lane)-3.079);
        base+=vec3(.221,.102,.032)*(1.-smoothstep(.01,.027,lip2));
        float splash=texture2D(map,abs(fract(p*.09+.37)*2.-1.)*vec2(.318,.48)+vec2(.341,.01)).r;
        float wet=(1.-smoothstep(.1,.232,splash+.093*stone.r))*seam;
        float warm=exp(-.31*abs(10.-abs(p.x))-1.01*abs(mod(p.y+.069+3.27,6.54)-3.27+1.9*(splash-.16)));
        base*=1.-.18*wet;
        diffuseColor.rgb=base;
        totalEmissiveRadiance+=vec3(.007,.037,.081)*wet+vec3(.58,.178,.05)*warm*(.226+.76*wet);
        float relief=mix(granite.r+stone.r*.63,gray*.34,walk)*.19+.184*seam-.041*lip+.05*nail;
        relief=relief*(1.-rail)+rail*.129+.031*brass;
      `,
        )
        .replace(
          "#include <normal_fragment_maps>",
          `
        #include <normal_fragment_maps>
        normal=normalize(normal+vec3(-dFdx(relief),-dFdy(relief),0.)*2.03);
      `,
        );
    };
    const m = new T.Mesh(new T.PlaneGeometry(21.66, 20.08), mat);
    m.rotation.x = -pi / 2;
    m.receiveShadow = true;
    return m;
  }
  function medallion(f, x, z, r, n) {
    f.rod(basalt, x, 0.007, z, 2 * r, 0.011, 2 * r);
    for (const [c, a, b] of [
      [patina, 0.955, 0.048],
      [gold, 1, 0.016],
      [bronze, 0.823, 0.023],
      [iron, 0.67, 0.057],
      [gold, 0.59, 0.013],
      [bronze, 0.188, 0.036],
    ])
      f.hoop(c, x, 0.015, z, a * r, b * r, pi / 2, 0, 0, 44);
    for (let i = 0; i < 16; i++) {
      const a = (tau * i) / 16,
        c = Math.cos(a),
        s = Math.sin(a);
      f.box(
        i % 4 ? bronze : gold,
        x + r * 0.903 * s,
        0.033,
        z + r * 0.903 * c,
        (i % 4 ? 0.048 : 0.093) * r,
        0.029,
        0.104 * r,
        0,
        a,
      );
      if (i % 2) continue;
      const apex = [x + r * (i % 4 ? 0.479 : 0.739) * s, 0.04, z + r * (i % 4 ? 0.479 : 0.739) * c],
        root = [x + s * r * 0.097, 0.05, z + c * r * 0.097];
      for (const sign of signs)
        f.face(sign > 0 ? gold : bronze, [
          root,
          apex,
          [x + r * (s * 0.273 + sign * 0.074 * c), 0.032, z + r * (c * 0.273 - sign * 0.074 * s)],
        ]);
    }
    for (let i = 0; i < n; i++) f.box(amber, x + (i - (n - 1) / 2) * 0.106, 0.069, z, 0.051, 0.018, 0.174);
  }
  function bollard(f, x, z, h) {
    f.turn(
      iron,
      x,
      0,
      z,
      [
        [-1.42, 0.271],
        [-0.05, 0.32],
        [0.07, 0.36],
        [0.126, 0.24],
        [h - 0.142, 0.195],
        [h - 0.102, 0.293],
        [h, 0.27],
        [h, 0.002],
      ],
      1,
      10,
    );
    for (const y of [h * 0.43, h - 0.19]) f.rod(bronze, x, y, z, 0.531, 0.093, 0.531);
    f.rock(gold, x, h + 0.03, z, 0.184, 0.103, 0.184);
  }
  // A scalloped cord between sheaves with sag proportionate to span.
  function cable(f, paint, a, b, sag, gauge) {
    f.sweep(
      paint,
      Array.from({ length: 13 }, (_, i) => {
        const u = i / 12;
        return [
          a[0] + (b[0] - a[0]) * u,
          a[1] + (b[1] - a[1]) * u - sag * 4 * u * (1 - u),
          a[2] + (b[2] - a[2]) * u,
          gauge,
        ];
      }),
      6,
    );
  }
  // Shallow hatch covers for the sea wall. A recessed grille, salt-dark
  // boards and copper dogs break up the flat polished faces in plan view.
  function hatch(f, x, y, z, w, d, ornate = false) {
    f.box(iron, x, y - 0.073, z, w, 0.146, d);
    f.box(bronze, x, y + 0.006, z, w - 0.049, 0.049, d - 0.049);
    f.box(ornate ? basalt : stone, x, y + 0.043, z, w - 0.121, 0.052, d - 0.126);
    const bw = w - 0.227,
      bd = d - 0.208;
    for (let j = 0; j < 4; j++) {
      const a = j - 1.5;
      f.box(j % 3 ? oak : tar, x, y + 0.071, z + (bd * a) / 4, bw, 0.041, bd / 4 - 0.026);
    }
    for (const sign of signs) {
      f.box(patina, x + sign * bw * 0.389, y + 0.097, z, 0.098, 0.039, bd + 0.037);
      for (const side of signs) {
        const xx = x + sign * bw * 0.389,
          zz = z + side * bd * 0.367;
        f.box(bronze, xx, y + 0.118, zz, 0.147, 0.033, 0.117);
        f.box(gold, xx, y + 0.146, zz, 0.062, 0.048, 0.062, 0, pi / 4);
      }
    }
    if (ornate) {
      f.rod(iron, x, y + 0.124, z, 0.528, 0.085, 0.528);
      f.hoop(bronze, x, y + 0.177, z, 0.233, 0.039, pi / 2, 0, 0, 10);
      f.hoop(gold, x, y + 0.221, z, 0.122, 0.031, 0, pi / 2, 0, 9);
      f.box(patina, x, y + 0.181, z, 0.196, 0.072, 0.196, 0, pi / 4);
    }
  }
  function plinth(f, x, z) {
    f.turn(
      basalt,
      x,
      0,
      z,
      [
        [0.078, 0.648],
        [0.153, 0.631],
        [0.201, 0.519],
        [0.384, 0.49],
        [0.453, 0.526],
        [0.529, 0.37],
        [0.56, 0.226],
        [0.566, 0.002],
      ],
      0.927,
      8,
    );
    for (const y of [0.186, 0.435]) f.hoop(bronze, x, y, z, 0.531, 0.043, pi / 2, 0, 0, 8);
    f.hoop(iron, x, 0.526, z, 0.359, 0.044, pi / 2, 0, 0, 10);
    for (let j = 0; j < 8; j++) {
      const a = (tau * j) / 8;
      f.box(iron, x + 0.479 * Math.sin(a), 0.308, z + 0.479 * Math.cos(a), 0.087, 0.264, 0.095, 0, a);
      f.rock(gold, x + 0.485 * Math.sin(a), 0.393, z + 0.485 * Math.cos(a), 0.099, 0.11, 0.095);
    }
  }
  function waveGate(f, x, z, s) {
    // Bracketed sea wall and the wheel that raises the boom chain.
    f.box(basalt, x, -0.73, z, 3.65, 2.41, 3.8);
    f.box(block, x, 0.335, z, 3.85, 0.386, 4.13);
    for (const a of signs) {
      for (let j = 0; j < 6; j++) {
        const v = z + (j - 2.5) * 0.654;
        f.box(j % 2 ? stone : block, x + a * 1.721, -0.471, v, 0.456, 1.57, 0.639);
        f.box(tar, x + a * 1.724, 0.57, v, 0.373, 0.246, 0.592);
      }
      f.box(bronze, x + a * 1.722, 0.423, z, 0.41, 0.085, 4.01);
      f.box(iron, x + a * 1.861, 0.741, z, 0.099, 0.158, 4.11);
    }
    Art.tower(f, x + s * 0.41, z - 0.53, 4.52, Art.roofs[2], 1.474);
    Art.flag(f, x - s * 1.083, z - 0.739, 3.92, 2.735);
    Art.lantern(f, x + s * 1.136, z + 1.51, 1.63);
    const ax = x - s * 0.511;
    f.rod(iron, ax, 1.46, z + 1.07, 1.246, 1.212, 1.246, pi / 2);
    for (let j = 0; j < 5; j++)
      f.hoop(j === 4 ? gold : bronze, ax, 1.46, z + 0.555 + j * 0.283, 0.659, 0.073);
    f.rod(patina, ax, 1.46, z + 1.697, 0.77, 0.091, 0.77, pi / 2);
    f.rod(gold, ax, 1.46, z + 1.849, 0.31, 0.327, 0.31, pi / 2);
    for (let j = 0; j < 10; j++) {
      const a = (j * tau) / 10;
      f.box(
        oak,
        ax + 0.553 * Math.cos(a),
        1.46 + 0.553 * Math.sin(a),
        z + 1.745,
        1.09,
        0.136,
        0.154,
        0,
        0,
        a,
      );
      f.rock(gold, ax + 0.944 * Math.cos(a), 1.46 + 0.944 * Math.sin(a), z + 1.744, 0.217, 0.216, 0.217);
    }
    f.glow(x + s * 0.409, 3.74, z + 0.761, 0xff9233, 3.34, 0.55);
    for (const d of signs) {
      const v = z + 6.5 * d;
      f.box(stone, x + s * 0.371, -0.32, v, 1.76, 1.046, 9.13);
      for (let k = -4; k <= 4; k++) {
        const b = k % 3 === 0;
        f.box(b ? block : stone, x + s * 0.48, 0.293, v + k, b ? 1.629 : 1.278, b ? 1.147 : 0.67, 0.982);
        if (b) hatch(f, x + s * 0.48, 0.962, v + k, 1.694, 0.989, k !== 0);
        else {
          f.box(basalt, x + s * 0.48, 0.674, v + k, 1.387, 0.193, 0.996);
          for (const side of signs)
            f.box(iron, x + s * 0.48 + side * 0.539, 0.773, v + k, 0.073, 0.074, 0.998);
        }
        f.beam(tar, [x - s * 0.243, 0.084, v + k], [x - s * 0.619, -0.64, v + k + 0.622], 0.12);
      }
      Art.lantern(f, x + s * 0.279, v, 1.914);
      cable(f, iron, [x + s * 0.37, 4.08, z], [x + s * 0.59, 1.41, v + d * 4], 1.39, 0.059);
    }
  }
  function quayside(f, rand, s) {
    const x = s * 10.588;
    for (let i = -10; i <= 10; i++) {
      f.box(rand() > 0.72 ? block : stone, x, -0.673, i, 0.694, 1.502, 0.989, 0, rand() * 0.037);
      f.box(i % 3 ? basalt : patina, x, 0.094, i, 0.727, 0.151, 0.96);
      if (i % 2) f.box(bronze, x, 0.163, i, 0.745, 0.065, 0.139);
      const r = 1.61 + rand();
      if (Math.abs(i + 8) > 1)
        f.rock(
          rand() > 0.44 ? basalt : stone,
          x + s * (0.76 + rand() * 0.39),
          -0.741 + rand() * 0.38,
          i + 0.163,
          r,
          r * 0.81,
          1.75,
          rand(),
          rand(),
          rand(),
        );
    }
    for (let i = -1; i <= 1; i++) {
      const z = i * 6.54;
      for (const a of signs) bollard(f, x, z + a * 0.691, i === 1 ? 0.956 : 1.52);
      Art.lantern(f, x, z, i === 1 ? 1.43 : 2.345);
      plinth(f, x, z);
      if (i < 1) {
        cable(f, iron, [x, 1.28, z + 0.691], [x, i ? 0.707 : 1.27, z + 5.85], 0.551, 0.066);
        cable(f, bronze, [x, 1.41, z + 0.691], [x, i ? 0.86 : 1.38, z + 5.85], 0.476, 0.031);
      }
      f.glow(x, 1.953, z, 0xff822e, 2.374, 0.67);
      if (i <= 0) Art.flag(f, x + s * 0.43, z - 0.861, 3.851, 2.122);
    }
    for (const j of [-1, 1]) {
      f.box(oak, x + s * 0.664, -0.139, j * 8.949, 1.737, 0.206, 1.796);
      for (const k of signs)
        Art.barrel(f, x + s * (0.774 + k * 0.294), j * 8.91 + k * 0.329, 0, 0.309 + rand() * 0.128);
    }
    waveGate(f, s * 12.66, -8.16, s);
    // Towers planted on offshore skerries, interrupted by the breach.
    for (let j = 0; j < 6; j++) {
      const px = s * (4.74 + 5.41 * j),
        pz = -21.5 + Math.sin(j * 2.619) * 1.56;
      for (let k = 0; k < 9; k++)
        f.rock(
          k % 3 ? basalt : stone,
          px + rand() * 4 - 2,
          -1.14 + rand(),
          pz + rand() * 3.5 - 1.75,
          1 + rand() * 3,
          2.6 + rand() * 2.7,
          1.27 + rand() * 2.26,
          rand(),
          rand(),
          rand(),
        );
      if (j % 2 === 0) {
        f.rod(stone, px, -0.591, pz, 3.51, 1.573, 3.51);
        Art.tower(f, px, pz, j === 2 ? 6.795 : 3.128, Art.roofs[j % 3], j === 2 ? 1.674 : 1.123, j === 0);
        Art.flag(f, px - s * 1.245, pz + 0.561, j === 2 ? 5.467 : 3.895);
      }
      if (j > 0)
        cable(
          f,
          iron,
          [px, 1.27, pz],
          [px - s * 5.41, 1.27, -21.5 + Math.sin((j - 1) * 2.619) * 1.56],
          0.987,
          0.084,
        );
    }
    for (let j = 0; j < 4; j++) {
      const f2 = new Form();
      Art.ship(f2, 0, 0, 1, (j + (s > 0 ? 1 : 0)) % 3);
      const boat = f2.bake();
      boat.position.set(
        s * [18.19, 23.4, 8.13, 17.44][j],
        [-1.31, -0.593, -0.891, -0.645][j],
        [-3.55, 3.45, -15.89, 15.94][j],
      );
      boat.rotation.set(
        j === 0 ? 0.171 : 0.054,
        s * [0.259, 0.589, -1.061, 0.592][j],
        s * (j === 0 ? 0.691 : 0.16),
      );
      if (s > 0) {
        if (j === 2) {
          // Mast down on the eastern breakwater. Leave the gangway clear.
          boat.position.set(8.78, -1.429, -16.15);
          boat.rotation.set(-0.169, -0.611, -0.549);
          boat.scale.setScalar(0.895);
          for (let i = 0; i < 5; i++) {
            const x = 4.13 + rand() * 2.48,
              z = -14.6 - rand() * 2.28;
            f.box(i % 2 ? oak : tar, x, -0.718, z, 1.863, 0.178, 0.301, 0.03, rand() * pi, 0.133);
          }
        } else if (j === 0) boat.rotation.z = 0.467;
        else boat.rotation.y += 0.496;
      } else if (j === 2) {
        boat.position.set(-7.041, -0.832, -16.704);
        boat.rotation.y = 0.681;
      }
      f.group.add(boat);
    }
  }
  function innerHarbour(f, g) {
    // A sluice, with catwalks over the canal to the city behind the player.
    for (const s of signs) {
      const x = s * 10.187;
      for (let j = 0; j < 10; j++) {
        const u = s * (j + 0.5);
        const raised = Math.abs(j - 6) > 1 && j >= 2;
        f.box(stone, u, -0.528, 10.118, 0.998, 1.169, 0.682);
        f.box(raised ? basalt : tar, u, 0.109, 10.123, 0.991, 0.211, 0.721);
        if (raised) {
          f.box(stone, u, 0.201, 10.21, 0.959, 0.67, 0.633);
          f.box(basalt, u, 0.571, 10.21, 0.986, 0.141, 0.646);
          f.box(iron, u, 0.632, 10.426, 0.983, 0.108, 0.131);
          f.box(bronze, u, 0.619, 9.984, 0.993, 0.071, 0.074);
          for (const dir of signs) f.box(bronze, u + dir * 0.397, 0.674, 10.184, 0.076, 0.079, 0.476);
        }
      }
      bollard(f, x, 10.114, 0.738);
      f.box(tar, x, -0.487, 14.486, 0.672, 0.284, 8.44);
      for (let i = 0; i < 24; i++) f.box(i % 3 ? oak : tar, x, -0.221, 10.558 + 0.36 * i, 1.92, 0.295, 0.351);
      for (let i = 0; i <= 4; i++)
        for (const a of signs) bollard(f, x + a * 0.834, 10.396 + i * 2.119, 0.621);
      for (let i = 0; i < 6; i++) f.box(tar, x, -0.334, 19.23 + i * 2.23, 0.513, 0.72, 2.54);
      for (let i = 0; i < 4; i++) {
        const u = s * (i * 6.25 + 3.125);
        f.box(stone, u, -0.684, 27.81, 6.245, 1.327, 9.58);
        if (i <= 1) {
          f.box(basalt, u, -0.329, 12.15, 1.622, 1.661, 4.539);
          for (let k = 0; k < 3; k++) {
            f.box(stone, u, 0.375, 10.846 + k * 1.37, 1.61, 0.65, 1.363);
            hatch(f, u, 0.764, 10.846 + k * 1.37, 1.661, 1.363, k !== 2);
          }
          for (const d of signs) {
            const ax = u + d * 0.713;
            for (let j = 0; j < 4; j++) {
              const lz = 10.374 + j * 1.264;
              f.rod(iron, ax, 0.916, lz, 0.126, 0.467, 0.126);
              f.rod(bronze, ax, 1.128, lz, 0.198, 0.136, 0.198);
              f.rock(gold, ax, 1.204, lz, 0.123, 0.127, 0.132);
              if (j) cable(f, iron, [ax, 1.115, lz - 1.264], [ax, 1.115, lz], 0.132, 0.037);
            }
          }
          f.rod(iron, u, 0.984, 13.258, 0.468, 0.306, 0.468);
          f.hoop(bronze, u, 1.092, 13.258, 0.235, 0.059, pi / 2, 0, 0, 12);
          Art.lantern(f, u, 13.258, 1.991);
          if (i === 0) chain(f, bronze, [u, 0.671, 13.62], [u + s * 6.25, 0.671, 13.62], 0.469, 0.175, 23);
        }
        Art.lantern(f, u, 23.417, 2.156);
      }
      f.box(oak, x, -0.194, 21.729, 2.037, 0.294, 6.581);
    }
    const buildings = g.s.buildings.slice(0, 7);
    for (const [j, b] of buildings.entries()) {
      const ob = Art.house(b),
        k = j ? (j % 2 ? 1 : -1) * Math.ceil(j / 2) : 0;
      if (ob.userData.turns) ob.add(ob.userData.turns);
      ob.position.set(k * 6.53, 0, 27.88 - Math.abs(k) * 0.46);
      ob.rotation.y = pi + (b.turn * pi) / 2;
      f.group.add(ob);
    }
    for (const s of signs) Art.tower(f, s * 22.8, 25.56, 5.68, Art.roofs[0], 1.41);
  }
  return function rampart(g) {
    const f = new Form(),
      rand = Art.random(6732);
    Art.surfWater(f, true);
    f.group.add(deck());
    f.box(basalt, 0, -0.828, 0, 21.512, 1.582, 19.921);
    for (const [lane, x] of W.lanes.entries()) {
      medallion(f, x, -0.488, 1.175, lane + 1);
      medallion(f, x, 8.628, 1.452, lane + 1);
      for (const s of signs) {
        const v = x + 1.776 * s;
        f.box(iron, v, -0.206, -10.182, 0.413, 0.668, 3.024);
        bollard(f, v, -10.08, 1.065);
        f.hoop(gold, v, 0.578, -9.807, 0.184, 0.039);
        f.rod(blue, v, 1.119, -10.08, 0.194, 0.105, 0.194);
        f.glow(v, 1.208, -10.06, 0x70ffff, 0.932, 0.644);
        cable(f, bronze, [v, 0.768, -10.089], [v, -0.382, -13.211], 0.264, 0.052);
        for (const z of [-8.551, -6.484, -4.411, -2.344, 1.87, 3.935, 6.021, 8.07]) {
          f.box(patina, v, 0.022, z, 0.358, 0.059, 0.219);
          f.box(bronze, v, 0.064, z, 0.251, 0.038, 0.108);
        }
        for (const z of [-5.572, 4.962])
          f.box(bronze, x + 0.227 * s, 0.013, z, 0.592, 0.019, 0.086, 0, s * 0.602);
      }
      for (let k = 0; k < 10; k++) {
        const z = -10.147 - 0.311 * k,
          y = -0.137 - 0.038 * k;
        f.box(k % 3 ? oak : tar, x, y, z, 3.269, 0.221, 0.302, -0.121);
        for (const d of signs) {
          f.box(iron, x + d * 1.296, y + 0.116, z, 0.139, 0.067, 0.328, -0.121);
          f.box(bronze, x + d * 1.296, y + 0.155, z, 0.084, 0.051, 0.106, -0.121);
        }
      }
      for (const s of signs) {
        f.box(bronze, x + s * 1.619, -0.19, -11.541, 0.071, 0.162, 3.16, -0.117);
        for (const z of [-10.641, -12.327])
          f.box(patina, x, -0.038 - (-z - 10.3) * 0.127, z, 3.24, 0.052, 0.089, -0.121);
      }
      for (const s of signs)
        for (let i = 0; i < 5; i++) {
          const v = x + s * (2.22 + i * 0.2);
          f.box(tar, v, -0.493, -10.217, 0.192, 0.943, 0.283);
          f.tip(i % 2 ? iron : patina, v, 0.191, -10.283, 0.183, 0.531, 0.197, -0.315);
        }
    }
    for (const side of signs) quayside(f, rand, side);
    innerHarbour(f, g);
    return f.bake();
  };
})();
