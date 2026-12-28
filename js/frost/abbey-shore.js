"use strict";
// A tidal abbey on the last reef before open water. The low parapet
// coincides with the playable rim. All of the tall ribs start behind it.
Art.abbeyShore = (() => {
  const { T, Form, tau, pi, random, tile, alloy, lit } = Art;
  const { sin, cos, abs, max, min, hypot, floor } = Math;
  const { light, backdrop } = Art.abbeyBight;
  const sides = [-1, 1];
  const chalk = tile(4, 0x898076), slate = tile(3, 0x323343),
    stone = tile(4, 0x585666), flint = tile(2, 0x353240), soot = tile(2, 0x211e2d),
    clay = tile(2, 0x494449), granite = tile(4, 0x726960), green = tile(4, 0x465352),
    pitch = alloy(0x272131), iron = alloy(0x453c41), lead = alloy(0x64595b),
    bronze = alloy(0x91603d), brass = alloy(0xc6945c), verdigris = alloy(0x396560),
    rope = tile(0, 0x573529), wax = tile(4, 0xe7bd82), core = lit(0xffd487),
    amber = lit(0xff8d38), red = lit(0xff5625);
  const debris = [stone, soot, flint, granite, green];
  const sand = [stone, flint, slate, clay];
  const wheel = [
    [0xff9449, 0x852119, 0xf2c07b, 0x458591, 0x442940, 0x194152],
    [0xff6830, 0xab2518, 0xffb35b, 0x985340, 0x581929, 0x392339],
    [0xcd90a3, 0x713757, 0xffce88, 0x708ac8, 0x2c2849, 0x352032],
  ];
  const at = (a, r, y = 0) => [r * sin(a), y, r * cos(a)];
  function lengthOfChain(f, a, b, slack, r = 0.134, color = iron, count = 0) {
    const p = new T.Vector3(), v = new T.Vector3(), prev = new T.Vector3(...a);
    const qa = new T.Quaternion(), qb = new T.Quaternion(), axis = new T.Vector3(0, 1, 0);
    const start = prev.clone(), finish = new T.Vector3(...b);
    const n = count || max(2, Math.round(hypot(start.distanceTo(finish), slack * 2.13) / (2.52 * r)));
    // Use a stretched TorusGeometry for every *shape*, then batch its
    // vertices. Alternating twists leave actual daylight through links.
    const ring = new T.TorusGeometry(r, r * 0.303, 4, 10);
    for (let i = 0; i < n; i++) {
      const u = (i + 1) / n;
      p.lerpVectors(start, finish, u);
      p.y -= 4 * slack * u * (1 - u);
      const l = v.subVectors(p, prev).length();
      qa.setFromUnitVectors(axis, v.normalize());
      qa.multiply(qb.setFromAxisAngle(axis, (i % 2) * pi * 0.5 + 0.533 + 0.487 * u));
      v.lerpVectors(prev, p, 0.5);
      f.mesh(ring, i % 7 === 3 ? bronze : color, v.x, v.y, v.z, 1, l / (1.547 * r), 1, qa);
      prev.copy(p);
    }
    ring.dispose();
  }
  function candle(f, x, y, z, h) {
    f.rod(wax, x, y + 0.5 * h, z, 0.078, h, 0.078);
    f.rod(amber, x, y + h, z, 0.061, 0.014, 0.061);
    f.add("spike", 0xffc271, x + 0.01, y + h + 0.048, z, 0.054, 0.132, 0.051, 0, 0, -0.24, true);
  }
  function lamp(f, pots, x, y, z, k) {
    f.turn(iron, x, y, z, [[-0.298,0.137],[-0.205,0.186],[-0.136,0.326],[-0.07,0.373],[0,0.383],[0.007,0.309]], 1, 14);
    f.rod(red, x, y - 0.034, z, 0.684, 0.076, 0.684);
    for (const r of [0.344,0.402])
      f.hoop(bronze, x, y - (r < 0.39 ? 0.083 : 0), z, r, 0.037, pi / 2, 0, 0, 14);
    for (let i = 0; i < 8; i++) {
      const a = tau * i / 8;
      const dx = sin(a), dz = cos(a);
      f.beam(i % 2 ? bronze : lead,
        [x + 0.145 * dx, y - 0.242, z + 0.145 * dz], [x + 0.391 * dx, y + 0.094, z + 0.391 * dz], 0.063);
      f.tip(lead, x + 0.39 * dx, y + 0.135, z + 0.39 * dz, 0.098, 0.248, 0.098);
    }
    f.glow(x, y + 0.423 * k, z, 0xff7527, 3.41 * k, 0.687);
    pots.push({ x, y, z, k });
  }
  // The courses are true voussoirs. Each half-arch is a segment
  // of a circle about a different springing point on the sill.
  function arch(f, x, y, z, w, h, thickness, depth, blocks, style = 0, broken = false) {
    const R = (w * w + h * h) / (2 * w), alpha = Math.asin(Math.min(1, h / R));
    const palette = style === 2 ? [iron, verdigris, bronze, lead] : style ? sand : [stone, granite, clay, chalk];
    for (const d of sides) {
      const point = (a, t, u) => [x + d * (w - R + (R + t) * cos(a)), y + (R + t) * sin(a), z + u];
      const rib = [];
      const end = broken && d > 0 ? Math.ceil(0.617 * blocks) : blocks;
      for (let i = 0; i < end; i++) {
        const u = alpha * i / blocks, v = alpha * (i + 0.987) / blocks;
        const c = palette[(i * 7 + style + d + 1) % 4];
        const front = depth * (0.51 + 0.044 * sin(i * 7.341));
        const a = point(u, 0, front), b = point(v, 0, front),
          e = point(v, thickness, front), l = point(u, thickness, front);
        const A = point(u, 0, -depth / 2), B = point(v, 0, -depth / 2),
          E = point(v, thickness, -depth / 2), L = point(u, thickness, -depth / 2);
        const side = (q, face, inside = false) => {
          if ((d === 1) === inside) face.reverse();
          f.face(q, face);
        };
        side(c, [a,b,e,l]);
        side(c, [A,L,E,B]);
        side(style === 2 ? iron : soot, [a,A,B,b]);
        side(c, [l,e,E,L]);
        side(c, [a,l,L,A]);
        side(c, [b,B,E,e]);
        if (!i) rib.push([...point(u, thickness * 0.176, depth * 0.609), thickness * 0.102]);
        rib.push([...point(v, thickness * 0.176, depth * 0.609), thickness * 0.102]);
      }
      f.sweep(style ? bronze : lead, rib, 5);
    }
  }
  function pinnacle(f, x, y, z, r, h, ornate = true) {
    f.box(flint, x, y + 0.104 * h, z, 1.64 * r, 0.208 * h, 1.64 * r);
    f.box(stone, x, y + 0.207 * h, z, 2.01 * r, 0.183 * r, 2.01 * r);
    f.turn(slate, x, y, z, [[0.211*h,1.27*r],[0.313*h,0.784*r],[0.46*h,0.657*r],[0.896*h,0.112*r],[h,0]], 1, 6);
    if (!ornate) return;
    for (let i = 0; i < 4; i++) {
      const a = tau * i / 4 + pi / 4;
      const pt = (t, u) => [x + t * r * sin(a), y + u * h, z + t * r * cos(a)];
      f.beam(i % 2 ? lead : bronze, pt(1.052,0.213), pt(0.108,0.888), r * 0.083);
      f.tip(chalk, ...pt(1.28,0.273), r * 0.326, h * 0.212, r * 0.326);
    }
    f.rock(bronze, x, y + 0.904 * h, z, 0.392 * r, 0.533 * r, 0.392 * r);
    f.tip(brass, x, y + h, z, 0.142 * r, 0.234 * h, 0.142 * r);
  }
  function pier(f, x, y, z, w, h, cap = true) {
    f.box(flint, x, y + h * 0.49, z, w * 1.871, h * 1.02, w * 1.799);
    for (const [a, radius, depth, c] of [
      [0.034, 2.7, 0.422, soot], [0.09, 2.29, 0.212, stone], [0.179, 2.049, 0.164, granite],
      [0.519, 2.086, 0.134, iron], [0.542, 2.204, 0.096, bronze], [0.893, 2.129, 0.134, granite],
      [0.94, 2.477, 0.232, stone], [1, 2.67, 0.158, slate],
    ]) f.box(c, x, y + a * h, z, radius * w, depth * w * 1.817, radius * w);
    for (const d of sides) {
      f.rod(green, x + d * 0.81 * w, y + 0.525 * h, z + 0.863 * w, 0.317 * w, h * 0.917, 0.317 * w);
      f.rod(lead, x + d * 0.337 * w, y + 0.529 * h, z + 0.91 * w, 0.166 * w, h * 0.761, 0.166 * w);
    }
    if (cap) pinnacle(f, x, y + h, z, w * 1.211, w * 8.796);
  }
  // A pierced, twelve-light wheel. Each lozenge has a lead border and
  // four separate facets of tinted glass. Several bays have fallen out.
  function rose(f, x, y, z, radius, k) {
    const glass = wheel[k].map(lit);
    const rng = random(81733);
    const disk = (color, r, w, fore, n = 56) => f.hoop(color, x, y, z + fore, radius * r, radius * w, 0, 0, 0, n);
    const polar = (a, r, u = 0) => [x + radius * r * sin(a), y + radius * r * cos(a), z + u];
    for (const [r,w,c,t] of [
      [1,0.056,flint,0],[1.045,0.016,lead,0.068],[0.978,0.019,brass,0.148],
      [0.908,0.026,iron,0.013],[0.737,0.013,bronze,0.028],
      [0.284,0.035,iron,0.039],[0.301,0.009,bronze,0.132],[0.226,0.014,bronze,0.059],
    ]) disk(c,r,w,t);
    for (let i = 0; i < 12; i++) {
      const a = tau * i / 12, arc = tau / 12;
      const pt = (r, delta = 0, u = 0) => polar(a + delta * arc, r, u);
      const gone = i === 2 || i === 8;
      if (!gone) f.beam(bronze, pt(0.23,0.5), pt(0.931,0.5), 0.026 * radius, 0.071 * radius);
      for (const d of sides) {
        const rib = [[0.265,0],[0.438,0.294],[0.588,0.351],[0.714,0.193],[0.809,0]];
        const path = rib.map(([r,t]) => [...pt(r,t*d,0.023),radius * 0.015]);
        if (gone && d === 1) path.splice(1,2);
        else if (gone) path.splice(-2);
        f.sweep(i % 3 ? lead : bronze, path, 5);
        if (gone) continue;
        for (let j = 0; j < 4; j++) {
          const m = rib[j], n = rib[j + 1];
          const b = pt(m[0],m[1]*d), e = pt(n[0],n[1]*d);
          const hue = [1, i % 2 ? 4 : 3, 0, i % 3 ? 5 : 2][j];
          const p = [pt(m[0],0), b, e, pt(n[0],0)];
          if (j === 0) p.shift();
          if (j === 3) p.pop();
          if (rng() > 0.083) f.face(glass[hue], p, undefined, p.map(() => 0.461 + 0.756 * rng()));
          if (j < 3) f.beam(pitch, pt(n[0],0,0.013), e, 0.012 * radius);
        }
      }
      if (!gone) {
        f.beam(iron, pt(0.233), pt(0.887), 0.009 * radius, 0.023 * radius);
        f.hoop(bronze, ...pt(0.846,0.5), radius * 0.072, radius * 0.014, 0, 0, 0, 12);
        f.rock(glass[i % 2 ? 1 : 0], ...pt(0.846,0.5), radius * 0.096, radius * 0.098, radius * 0.027);
      }
      f.rock(i % 3 ? bronze : brass, ...pt(1,0,0.177), radius*.093, radius*.093, radius*.093);
      const p = pt(0.168,0,0.051);
      f.face(glass[i % 2 ? 0 : 1], [pt(0,0,0.041),pt(0.221,-0.5,0.026),p,pt(0.221,0.5,0.026)]);
      f.beam(brass, pt(0.064,0,0.071), pt(0.201,0,0.076), 0.021 * radius);
    }
    f.hoop(iron, x, y, z + 0.103, radius * 0.091, radius * 0.029);
    f.orb(core, x, y, z, radius*.194, radius*.194, 0.194);
    f.glow(x, y, z + 0.19, wheel[k][0], 2.43 * radius, 0.67);
  }
  function bell(f, x, y, z, k = 1) {
    const at = (t) => y + t * k;
    f.turn(verdigris, x, y, z, [
      [0.039,0.624],[0,0.768],[0.109,0.808],[0.257,0.574],[0.476,0.481],
      [1.003,0.389],[1.134,0.32],[1.193,0.149],[1.232,0],
    ].map(([h,r]) => [k*h,k*r]), 1, 18);
    for (const [t,r] of [[0.131,0.773],[0.432,0.49],[0.991,0.391],[1.063,0.371]])
      f.hoop(bronze, x, at(t), z, r*k, k*0.027, pi/2, 0, 0, 18);
    f.hoop(iron, x, at(1.279), z, k*.216, k*.059, 0, pi/2);
    f.rod(iron, x, y, z, k*.088, k*.644, k*.088);
    f.rock(bronze, x, at(-.228), z, k*.268, k*.367, k*.268);
  }
  function chancel(f, pots, k) {
    const z = -12.067;
    const rng = random(33426);
    f.box(soot, 0, -2.174, z, 24, 4.373, 2.376);
    for (let i = 0; i < 4; i++) {
      f.box(i % 2 ? clay : flint, 0, i * 0.174 + 0.021, z - i * 0.21, 8.2 - 0.391 * i, 0.226, 2.67);
    }
    for (const d of sides) {
      pier(f, d * 4.023, 0, z, 0.716, 9.753);
      pier(f, d * 5.488, 0, z + 0.278, 0.491, d < 0 ? 7.408 : 6.118);
      pier(f, d * 10.076, 0, z + 0.32, 0.928, d < 0 ? 9.815 : 13.449);
      f.beam(flint, [d * 4.133, 7.66, z], [d * 5.563, 4.182, z], 1.374, 1.406);
      f.beam(granite, [d * 4.651, 9.896, z], [d * 6.413, 4.118, z], 0.216, 1.814);
      f.beam(flint, [d * 4.179, 5.974, z + 0.405], [d * 4.179, 0.535, z + 1.757], 1.682, 0.872);
      arch(f, d * 7.587, 4.263, z, 1.673, 3.461, 0.437, 0.928, 9, 1, d > 0);
      arch(f, d * 7.587, 4.263, z, 1.418, 2.91, 0.195, 0.376, 8, 2, d > 0);
      lengthOfChain(f, [d * 6.13,6.88,z], [d * 9.141,7.128,z], 1.859, 0.099);
      if (d < 0) {
        lengthOfChain(f, [d * 7.59,5.213,z], [d * 7.59,3.476,z], 0, 0.101);
        bell(f, d * 7.59, 2.182, z, 0.89);
      }
      f.box(stone, d * 3.972, 1.27, z + 2.662, 0.97, 2.527, 1.053);
      f.box(flint, d * 3.972, 2.526, z + 2.662, 1.076, 0.188, 1.158);
      lamp(f, pots, d * 3.972, 2.919, z + 2.662, 0.918);
      for (let j = 0; j < 17; ++j) {
        candle(f, d * (0.532 + rng() * 2.921), 0.656, z + 0.641 * rng(), 0.076 + rng() * 0.367);
      }
      f.glow(d * 1.521, 0.907, z + 0.645, 0xff7926, 2.95, 0.45);
    }
    // Nested lancets leave the horizon open beneath the fragments.
    arch(f, 0, 6.018, z, 3.412, 5.486, 0.384, 1.151, 12, 0);
    arch(f, 0, 6.018, z, 3.867, 6.407, 0.268, 0.833, 11, 1, k === 2);
    arch(f, 0, 5.907, z, 3.184, 4.923, 0.147, 0.409, 12, 2);
    rose(f, 0, 5.57, z + 0.263, 3.114, k);
    pinnacle(f, 0, 11.57, z, 0.401, 3.983);
    for (let i = -2; i <= 2; i++) {
      const x = i * 1.249;
      const y = 1.579 + Math.abs(i) * 0.331;
      arch(f, x, y, z - 0.308, 0.579, 0.993, 0.151, 0.388, 5, 1, i === 2);
      f.rod(lead, x + 0.62, y * 0.5, z - 0.308, 0.137, y + 0.14, 0.137);
      if (i === -2) f.rod(lead, x - 0.62, y * 0.5, z - 0.308, 0.137, y + 0.137, 0.137);
    }
    // Foreground chain ends were wrenched off the gate, leaving a gap
    // across the visual axis from the player's starting position.
    for (const d of sides) {
      lengthOfChain(f, [d*4.116,8.55,z+0.968], [d*1.213,d===1 ? 1.141 : 1.666,z+1.075], 0.957);
      f.hoop(bronze, d*1.214, d===1 ? 0.988 : 1.515, z+1.075, .207, .061, 0, d*.351, .21, 12);
    }
  }
  function ringwall(f, pots, k) {
    const r = random(319);
    f.turn(soot, 0, 0, 0, [[-4.1,11.327],[-1.057,10.956],[-0.778,10.893],[-0.1,11.165],
      [-0.037,10.802],[-0.036,10.37]], 1, 96);
    for (let i = 0; i < 82; i++) {
      const a = tau * (i + .5) / 82, outer = 11.089 + .094 * r();
      const h = (cos(a) < 0 ? .152 : .066) + r() * .129;
      f.box(sand[i%4], ...at(a, outer, h * 0.5 - .093), .824, h+.213, 1.046, 0, a);
      const w = 1.018 + 1.091 * r();
      f.rock(debris[i%5], ...at(a, 11.38 + .434 * r(), -0.819 - r() * .811), w*1.041, w*1.673, w*2.338, .46, a+r(), r());
      f.rock(soot, ...at(a, 12.233 + r() * .738, -2.16), 2.63, 1.36 + r() * 1.826, 3.02, 0.18, a+.3, r());
      if (i % 7 === 0) continue;
      for (let j = 0; j < 3; ++j) {
        const radius = 10.53 + r() * .842, b = a + .022 * j;
        const q = r() * .235;
        f.rock(debris[floor(5*r())], ...at(b, radius, h + .061), .19+q, q+.06, .16+q, .63*r(),b,.46*r());
      }
    }
    f.hoop(lead, 0, -0.008, 0, 10.571, 0.057, pi/2,0,0,132);
    for (const d of sides) {
      const pt = (a,y,radius = 11.148) => at(d*a,radius,y);
      for (const [a, h] of [[0.36,.322],[.765,.396],[1.083,1.067],[1.472,1.681],
        [1.794,1.719],[2.168,1.513],[2.429,1.953]]) {
        const [x,,z] = pt(a,0);
        const complete = a > 1.029;
        f.box(flint,x,h/2,z,1.06,h,1.051,0,d*a);
        f.box(complete ? granite : iron,x,h+.024,z,1.147,.171,1.126,0,d*a);
        f.box(lead,x,h-.107,z,1.132,.043,1.112,0,d*a);
        if (a === 1.083 || a === 2.168) lamp(f,pots,x,h+.421,z,.884);
        if (a === 1.472 || a === 1.794) {
          const [px,,pz] = pt(a,0,12.181);
          pier(f,px,0,pz,.583,a===1.472 ? 4.021 : 5.183,a>1.7);
        }
        if (!complete || a === 2.429) {
          for(let j=0;j<4;j++)candle(f,x+r()*.601-.307,h+.111,z+r()*.612-.314,.083+r()*.231);
          f.glow(x, h+.224,z,0xff9d4a,1.76,.513);
        }
      }
      for (const [a,b,h] of [[0.001,0.36,.291],[0.36,.765,.349],[.765,1.083,.357],
        [1.083,1.472,.941],[1.472,1.794,1.487],[1.794,2.168,1.374],[2.168,2.429,1.347]]) {
        lengthOfChain(f,pt(a,h),pt(b,h),h*.463,.092,iron);
      }
      // Broken side nave. Keep its supports beyond the cutaway area.
      lengthOfChain(f,pt(1.792,4.214,12.2),[d*9.927,8.991,-11.908],2.962,.157,iron);
      const xb = d * 13.957;
      f.beam(soot,[xb,-.743,-12.127],[xb,-.743,7.919],1.865,1.83);
      for (const [z,h,top] of [[-11.5,10.7,1],[-6.926,5.18,0],[-2.356,7.812,1],[2.219,3.711,0],[6.78,1.021,0]]) {
        pier(f,xb,-.186,z,.74,h,top === 1);
      }
      // Exterior walls are perforated. The sea is visible between them.
      for (let i = 0; i < 9; i++) {
        const z = -12.433 + r() * 16.24, height = 2.46 + r() * 3.264;
        f.rock(flint,xb + d*r(),-1.486,z,1.48,height,1.83,r(),r(),r());
      }
    }
    for (let i = 0; i < 11; i++) {
      const a = (i + .5)*tau/11;
      for (let j = 0; j < 7; j++) {
        const b = a + .143*r();
        f.rock(i%3 === 0 ? brass : debris[j%5], ...at(b,9.783+r()*.714,.012),
          .057+r()*.119,.021+r()*.079,.085+r()*.119,.17,b, r()*.096);
      }
    }
  }
  function abbots(f,k) {
    const r = random(9513+k);
    const atoll = (x,y,z,w) => {
      for (let j = 0; j < 8; j++) {
        const a = r()*tau;
        f.rock(sand[j%4], x + w*sin(a), y-3-r(),z + w*cos(a),w*(1.2+r()),6+r()*3,w*2,r()*.591,a,r()-.5);
      }
      f.box(flint, x, y-.83,z,3.361*w,1.67,3.384*w);
    };
    for (const d of sides) {
      // Outlying candle towers lean over the drowned lower cloister.
      for (let j = 0; j < 6; ++j) {
        const z = -24.976+j*8.294+2*r();
        const x = d * (22.49 + 9.37 * r());
        const h = 3.232 + r()*7.926;
        const w = 1.671 + r()*1.627;
        const base = -0.47+r()*2.082;
        atoll(x,base,z,w);
        f.box(soot, x,base+h*.5,z,1.41*w,h,w*1.562);
        f.box(clay,x,base+h,z,w*1.586,.355,w*1.733);
        pinnacle(f,x,base+h,z,w*.811,h*1.321,false);
        const a = x - d*.717*w;
        for (let i = -1; i <= 1; ++i) {
          const b = z + i*.309*w;
          if (r()>.356) f.box(r()>.591 ? amber : lit(wheel[k][1]),a,base+.79*h,b,.04,h*.213,w*.132);
          f.box(granite,a,base+.47*h,b+.233*w,.419,h*.937,.211);
        }
        if(j%2) {
          f.beam(soot,[x,base,z],[d*17.387,-0.971,z-1.21],1.494,1.27);
          f.beam(lead,[x,base+.691,z],[d*17.387,-.392,z-1.21],.388,1.167);
          pinnacle(f, d*17.814, -.274,z-1.21,.836, 5.96, false);
        }
      }
      for (let j = 0; j < 15; ++j) {
        const a = d * (r() - 0.5) + j%2*pi;
        const [x,,z] = at(a,32.81 + r()*18,0);
        const h = 3.432 + r()*10.872;
        f.rock(soot, x,-4,z,12,11+r()*8,16,0.28,a,-.223);
        if (j % 2) {
          f.box(flint,x,h/2,z,3.157,h,3.913);
          pinnacle(f,x,h,z,2.19,h*1.213,false);
        }
      }
      // The chains on the fallen boats are still attached to the quay.
      const xb=d*6.36, zb=15.281;
      const water = [-2.782,-1.729,-2.267][k];
      const bent = new T.Quaternion().setFromEuler(new T.Euler(.061,.27,.357*d));
      f.beam(rope,[xb+.63*d,water-.3,zb],[xb-1.26*d,water+5.51,zb-.473],.17,.17,true);
      f.box(rope, xb-.459*d, water+3.243, zb-.276,4.211,.154,.154,bent);
      for (let i = 0; i < 3; ++i)
        f.box(i===2 ? bronze : rope,xb,water+i*.277,zb,6.262-i*.314,.313,1.631,.124,0,.089*d);
      lengthOfChain(f,[xb,water+.623,zb],[d*5.857,.117,10.663],.719,.114);
    }
  }
  function scene(g) {
    const k = g.abbey.level;
    const root = new T.Group(), close = new Form(), far = new Form(), pots = [];
    chancel(close, pots, k);
    ringwall(close, pots, k);
    abbots(far,k);
    const walls = close.bake(), ruins = far.bake();
    walls.name = "北廊与十二瓣铅窗";
    ruins.name = "末船的航标";
    for (const d of sides) {
      const arcade = new Form();
      for (let i=0;i<3;i++) {
        const broken = i===2 || (k===2 && i===1 && d===1);
        const x = -d*(-9.21+i*4.572);
        const h = [4.197,4.362,3.127][i];
        arch(arcade, x,h,0,1.814,3.416,.488,.914,9,1,broken);
        arch(arcade, x,h,0,1.591,2.941,.197,.479,9,2,broken);
      }
      const side = arcade.bake();
      side.rotation.y = d*pi/2;
      side.position.x = d*13.957;
      walls.add(side);
    }
    const bed = Art.abbeyStone.plate(k);
    const sea = Art.abbeyBight.tide(k);
    const spray = Art.abbeyBight.spray(sea, k);
    ruins.traverse((o) => { o.castShadow = o.receiveShadow = false; });
    root.name = FrostAbbey.title;
    root.userData.firepots = pots;
    root.userData.paving = Art.paving.attach(bed);
    root.userData.seaTime = sea.material.uniforms.clock;
    bed.userData.excludeFromMirror = [sea, spray];
    root.add(bed,walls,ruins,sea,spray);
    return root;
  }
  return { scene, light, backdrop, lengthOfChain };
})();
