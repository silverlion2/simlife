"use strict";
// Each fort still bakes into the owner's five-cell block. Keep all lanes
// open through the raised portcullis, including bends and crossroads.
Art.curtain = ({ append, flag, lantern, slates }) => {
  const { Form, pi, tile, alloy } = Art, B = FrostBorough;
  const { block, ashlar, granite, cut, oak, post, char, iron, trim, bronze, dark, glass, ember, canvas } = Art.townKit;
  const sides = [-1, 1];
  const oxidised = alloy(0x46716e), tin = alloy(0xb8aaa1), smoked = alloy(0x573531);
  const mortar = tile(4, 0x675e5b), foot = tile(2, 0x867975);
  const stones = [0xc3b6ae, 0xb3aba3, 0xd2c9ba, 0xafa5a3, 0xd7c4ad, 0xb9b7b0].map(c => tile(2, c));
  const stone = (i) => stones[i % stones.length];
  // The faceted cap catches a glint without turning every clinch into
  // another cylinder. Coordinates are local to the outward-facing wall.
  function pin(f, paint, x, y, z, r) {
    const lip = [[x-r, y, z], [x, y-r, z], [x+r, y, z], [x, y+r, z]];
    for (let i = 0; i < 4; i++)
      f.face(paint, [lip[i], lip[(i + 1) % 4], [x, y, z + r * 0.62]], undefined, [0.65, 0.77, 1.24]);
  }
  function shield(f, x, y, z, color, live) {
    const backing = [[-.255,.128],[-.19,.244],[0,.287],[.19,.244],[.255,.128],[.173,-.174],[0,-.316],[-.173,-.174]];
    const point = (i, k, t) => [x + backing[i][0] * k, y + backing[i][1] * k, z + t];
    const face = canvas(color);
    for (let i = 0; i < backing.length; i++) {
      const j = (i + 1) % backing.length;
      f.face(oxidised, [point(i,1,-.072), point(j,1,-.072), point(j,1,.014), point(i,1,.014)]);
      f.face(bronze, [point(i,1,.014), point(i,.878,.032), point(j,.878,.032), point(j,1,.014)]);
      f.face(face, [point(i,.878,.032), [x, y, z+.088], point(j,.878,.032)], undefined, [.61,1.13,.85]);
    }
    f.box(trim, x, y, z+.085, .032, .354, .025);
    f.box(trim, x, y+.042, z+.085, .25, .027, .023);
    pin(f, live ? glass : tin, x, y+.039, z+.104, .081);
    for (const d of sides) pin(f, trim, x + d*.155, y+.145, z+.054, .021);
  }
  function pennon(f, x, y, z, color) {
    const cloth = canvas(color);
    f.box(bronze, x, y, z, .444, .054, .063);
    const drop = (u, v, depth = 0) => [
      x + .171*u + .027*v*v,
      y - v * (.908 + .073*Math.abs(u)),
      z + .032 + .019*Math.sin(4.71*u + v) + v*v*.056 + depth,
    ];
    // Cut real swallow tails. The two hems follow the same curved span.
    for (let j = 0; j < 4; j++) {
      const a = j * .5 - 1, b = a + .5;
      for (let k = 0; k < 3; k++) {
        const u = k/3, v = (k+1)/3;
        f.face(cloth, [drop(a,v), drop(b,v), drop(b,u), drop(a,u)], undefined,
          [.936 + j*.049, 1.149 - j*.051, .892, .813]);
      }
    }
    for (const d of sides) {
      f.beam(trim, drop(d*.965,.01,.007), drop(d*.965,.966,.007), .022, .022);
      f.beam(trim, drop(0,.452,.008), drop(d*.671,.281,.008), .024);
      pin(f, trim, x + d * .176, y, z + .036, .026);
    }
  }
  // Quoin facing and a sloped, overhanging cap. This is a single course
  // of stone, not a rail placed across the gaps between merlons.
  function merlon(f, x, z, base, top, w, d, key) {
    const edge = top - .116;
    f.box(stone(key), x, (edge + base)/2, z, w, edge - base, d);
    const ring = (a, b, y) => [[x-a,y,z-b], [x-a,y,z+b], [x+a,y,z+b], [x+a,y,z-b]];
    const skirt = ring(w*.5+.034, d*.5+.026, edge);
    const cap = ring(w*.5+.022, d*.5+.014, top-.041);
    const face = ring(w*.5-.016, d*.5-.019, top);
    for (let i = 0; i < 4; i++) {
      const j = (i+1)%4;
      f.face(granite, [skirt[i], skirt[j], cap[j], cap[i]], undefined, [.473,.473,.952,.952]);
      f.face(cut, [cap[i], cap[j], face[j], face[i]]);
    }
    f.face(ashlar, face);
  }
  // Each intrados is continuous through the full depth of its voussoir.
  // Joints have dark, set-back mortar and a small warm bevel at the face.
  function gateway(f, tone) {
    const n = 13;
    const v = (step, r, z) => {
      const a = step * pi / n;
      return [Math.cos(a) * r, 2.313 + Math.sin(a) * r, z];
    };
    for (let i = 0; i < n; i++) {
      const key = i === 6;
      const a = i + .018, b = i + .982;
      const lo = key ? 1.206 : 1.244, hi = key ? 1.612 : 1.524;
      const front = key ? 1.829 : 1.766 + (i % 3) * .008;
      const paint = key ? cut : stone(tone + i*5);
      f.face(mortar, [v(i,lo,1.714),v(i,hi,1.714),v(i+1,hi,1.714),v(i+1,lo,1.714)]);
      f.face(paint, [v(a,lo+.042,front),v(a,hi,front),v(b,hi,front),v(b,lo+.042,front)]);
      f.face(ashlar, [v(a,lo,front-.054),v(a,lo+.042,front),v(b,lo+.042,front),v(b,lo,front-.054)]);
      f.face(granite, [v(a,lo,1.19),v(a,lo,front-.054),v(b,lo,front-.054),v(b,lo,1.19)],
        undefined,[.395,.874,.867,.386]);
      f.face(foot, [v(b,lo,1.19),v(b,hi,1.19),v(a,hi,1.19),v(a,lo,1.19)]);
      f.face(block, [v(a,hi,front),v(a,hi,1.19),v(b,hi,1.19),v(b,hi,front)]);
    }
    pin(f, bronze, 0, 3.642, 1.838, .092);
  }
  function portcullis(f, live) {
    // Hooped cross-beam, two recessed guide channels, nine iron teeth.
    // The lower points remain 2.62 metres above a crossing wagon.
    f.box(post, 0, 3.052, 1.281, 2.604, .177, .147);
    f.box(iron, 0, 2.984, 1.346, 2.572, .043, .079);
    f.box(oak, 0, 3.349, 1.246, 2.147, .099, .133);
    for (let i = -4; i <= 4; i++) {
      const x = i * .266, y = 2.618 + (i * i % 3) * .036;
      f.box(iron, x, 3.169, 1.369, .058, .958, .076);
      for (const h of [2.872, 3.062]) f.box(h < 3 ? bronze : smoked, x, h, 1.375, .098, .051, .096);
      pin(f, trim, x, 3.065, 1.424, .032);
      const edge = [[x-.076,2.821,1.346],[x,2.821,1.436],[x+.076,2.821,1.346],[x,2.821,1.302]];
      for (let k = 0; k < 4; k++)
        f.face(k === 1 ? tin : iron, [edge[k], [x, y, 1.385], edge[(k+1)%4]]);
    }
    for (const s of sides) {
      const x = 1.258 * s;
      f.box(iron, x, 2.277, 1.292, .094, 2.291, .222);
      f.box(oxidised, x*.984, 2.564, 1.349, .114, .347, .213);
      f.box(bronze, x, 2.492, 1.751, .306, .119, .176);
      f.beam(iron, [x,2.473,1.816], [x,2.262,1.779], .043);
      if (live) lantern(f, x, 2.021, 1.749, .891);
    }
  }
  function flank(f, reach, color, live, tone) {
    f.box(mortar, 0, 1.264, 0, 1.281, 2.4, 1.281);
    f.box(granite, 0, .373, 0, 1.476, .623, 1.476);
    f.box(cut, 0, 2.484, 0, 1.557, .209, 1.557);
    for (let i = 0; i < 4; i++) {
      const part = new Form();
      if (reach & (1 << i)) {
        part.box(mortar, 0, 1.248, 1.24, 1.235, 2.364, 1.24);
        part.box(foot, 0, .363, 1.286, 1.462, .61, 1.148);
        part.box(granite, 0, .709, 1.249, 1.355, .122, 1.222);
        part.box(stone(tone+i), 0, 2.242, 1.238, 1.401, .229, 1.244);
        part.box(cut, 0, 2.476, 1.311, 1.527, .203, 1.098);
        for (const side of sides) {
          part.box(block, side*.56, 2.766, 1.26, .347, .416, 1.2);
          merlon(part, side*.56, 1.27, 2.967, 3.455, .349, .452, tone+i);
          part.box(post, side*.651, 2.118, 1.27, .163, .349, .191, 0, 0, side*-.26);
          // Alternating headers and stretchers carried to the next cell.
          for (let j = 0; j < 4; j++) {
            const h = .78 + .34*j;
            const x = side * (.631 + (j%2)*.007);
            const section = (z) => [x,z];
            const a = section(j%2 ? .807 : .633), b = section(1.86);
            part.face(stone(tone + i + j), [
              [a[0],h,a[1]], [b[0],h,b[1]], [b[0],h+.324,b[1]], [a[0],h+.324,a[1]],
            ], undefined, [.803,.851,.976,.946]);
            if (j%2) part.box(stone(tone+j+2), x, h+.154, .714, .057, .304, .159);
          }
        }
      } else {
        for (let j = 0; j < 4; j++) {
          const h = .697 + .408*j;
          part.box(stone(tone + j + i), 0, h+.191, .619, 1.317, .392, .088);
        }
        part.box(ashlar, 0, 2.772, .565, 1.328, .42, .351);
        part.box(dark, 0, 1.651, .674, .112, .591, .029);
        part.box(live ? glass : iron, 0, 1.643, .691, .046, .489, .014);
        part.box(cut, 0, 1.311, .671, .31, .103, .157);
        part.box(foot, 0, 1.974, .681, .266, .091, .118);
        shield(part, 0, 2.748, .752, color, live);
      }
      merlon(part, .566, .566, 2.562, 3.455, .363, .363, tone+i+1);
      append(f, part, 0, 0, 0, 2 - i);
    }
  }
  function gatehouse(f, t, reach, live) {
    const color = B.colors[t.c];
    for (const x of sides) for (const z of sides) {
      const X = x * 1.511, Z = z * 1.511;
      f.box(mortar, X, 1.956, Z, .513, 3.88, .513);
      for (let j = 0; j < 5; j++) {
        const w = j%2 ? .553 : .532;
        f.box(stone(t.at + j + x + z + 2), X, .663 + j*.319, Z, w, .302, w);
      }
      for (const y of [.253, 2.297, 3.345]) {
        f.box(granite, X, y, Z, .573, .36, .573);
        f.box(cut, X, y + .19, Z, .591, .095, .591);
      }
    }
    for (let i = 0; i < 4; i++) {
      const part = new Form();
      if (reach & (1 << i)) {
        part.box(block, 0, 1.891, 1.547, 2.661, 3.708, .594);
        part.box(cut, 0, 2.473, 1.571, 2.852, .223, .578);
      } else {
        gateway(part, t.at + i);
        portcullis(part, live);
        for (const side of sides) {
          pennon(part, side * 1.196, 4.217, 1.813, color);
          part.box(block, side * 1.159, 3.376, 1.502, .554, .956, .434);
          part.box(granite, side * .742, 3.599, 1.498, .422, .451, .447);
          const x = side * 1.511;
          part.box(iron, x, 1.568, 1.792, .129, 1.131, .052);
          for (const y of [1.151, 1.933]) {
            part.box(oxidised, x, y, 1.803, .349, .073, .069);
            pin(part, trim, x, y, 1.842, .054);
          }
          part.box(char, x, 3.814, 1.744, .163, .532, .19, .404);
          part.beam(bronze, [x,3.688,1.773], [side * 1.394,4.162,1.857], .065);
        }
      }
      part.box(cut, 0, 3.884, 1.517, 3.518, .268, .566);
      part.box(post, 0, 4.161, 1.577, 3.518, .283, .26);
      part.box(bronze, 0, 4.016, 1.71, 3.531, .038, .05);
      for (let j = -2; j <= 2; j++) {
        merlon(part, j * .657, 1.577, 4.213, 4.785, .389, .352, t.at+i+j+2);
        part.box(iron, j*.657, 4.153, 1.72, .119, .302, .047);
        pin(part, trim, j*.657, 4.135, 1.749, .043);
      }
      shield(part, 0, 3.922, 1.794, color, live);
      part.box(char, 0, 5.158, 1.027, 2.208, .104, .223);
      part.box(oxidised, 0, 5.243, 1.348, 2.727, .074, .087);
      part.sweep(bronze, [
        [1.364,5.235,1.364,.038], [.985,5.457,.985,.032],
        [.294,6.042,.294,.021], [0,6.095,0,.017],
      ], 5);
      append(f, part, 0, 0, 0, 2 - i);
    }
    f.box(granite, 0, 3.931, 0, 3.41, .254, 3.403);
    f.box(block, 0, 4.633, 0, 2.178, 1.179, 1.933);
    for (const s of sides) for (const x of [-.621, 0, .621]) {
      f.box(dark, x, 4.882, s*.974, .283, .484, .036);
      if (live) f.box(glass, x, 4.882, s*.998, .142, .347, .04);
      f.box(bronze, x, 4.862, s*1.023, .201, .026, .028);
    }
    f.turn(slates[t.c], 0, 5.229, 0, [[0,1.914],[.219,1.371],[.794,.418],[.855,0]], 1, 4, 0, pi/4);
    flag(f, 0, 5.966, 0, 1.404, color);
    if (live) lantern(f, 0, 3.301, 0, 1.131);
  }
  // Taper the courses independently. The recessed core supplies mortar
  // at the small gaps, including when viewed from above the parapet.
  function coursing(f, t) {
    const radial = (n, r, y) => [r*Math.sin(n*pi/6), y, r*Math.cos(n*pi/6)];
    for (let j = 0; j < 9; j++) {
      const a = 1.197 + j*.373;
      const b = a + .358;
      const r = 1.314 - j*.019;
      for (let k = 0; k < 12; k++) {
        const m = k + (j%2 ? .33 : .5);
        const x = m+.013, y = m+.987;
        const radius = r + ((j*7 + k*11 + t.at)%4)*.007;
        f.face(stone(t.at+k+j*5), [
          radial(x,radius,a), radial(y,radius,a), radial(y,radius-.016,b), radial(x,radius-.016,b),
        ], undefined, [.761,.848,1.033,.914]);
        f.face(granite, [
          radial(x,radius-.016,b), radial(y,radius-.016,b), radial(y,radius-.077,b+.018), radial(x,radius-.077,b+.018),
        ]);
      }
    }
  }
  function basket(f, turn, live, tileId) {
    turn(iron, [[5.409,.634],[5.536,.62],[5.664,.467],[5.919,.774],[6.119,.801],[6.127,.703],[6.014,.658],[6.014,0]]);
    turn(bronze, [[5.963,.805],[6.012,.812],[6.039,.796]]);
    turn(smoked, [[6.091,.819],[6.129,.821],[6.139,.699]]);
    // A bed of split, blackened wood remains in a cold, cut-off beacon.
    // The volume shader starts among the hot coals. No opaque flame solid.
    for (let i = 0; i < 8; i++) {
      const theta = i*pi/4 + tileId*.631;
      const dx = Math.sin(theta), dz = Math.cos(theta);
      f.beam(i%2 ? char : foot, [dx*.641,6.069,dz*.641],
        [-dx*.162 + dz*.176,6.144 + (i%3)*.026,-dz*.162 - dx*.176], .129, .134);
      if (!live) continue;
      f.rock(i%3 ? ember : glass, dx*.436, 6.125, dz*.436, .34, .169, .194, 0, theta);
      f.rock(ember, dx*.219, 6.163, dz*.219, .146, .115, .318, 0, theta);
    }
    if (live) {
      turn(ember, [[6.048,.67],[6.101,.626],[6.12,0]]);
      const spill = { material: Art.spill, tint: 0xff6d24, scale: .408 };
      f.face(spill, [[-1.535,5.462,1.535],[1.535,5.462,1.535],[1.535,5.462,-1.535],[-1.535,5.462,-1.535]]);
    }
  }
  function tower(f, t, reach, live) {
    const turn = (paint, profile, radius = 1, n = 12) =>
      f.turn(paint, 0, 0, 0, profile, radius, n, 0, pi/12);
    turn(foot, [[.051,1.553],[.224,1.553],[.342,1.481],[.983,1.249],[1.152,1.231]]);
    turn(mortar, [[1.047,1.235],[2.328,1.18],[2.72,1.137],[5.073,1.051]]);
    coursing(f, t);
    turn(granite, [[.938,1.302],[1.002,1.398],[1.094,1.403],[1.163,1.326]]);
    turn(cut, [[1.163,1.329],[1.21,1.334],[1.251,1.287]]);
    turn(granite, [[2.437,1.249],[2.516,1.34],[2.624,1.344],[2.657,1.252]]);
    turn(bronze, [[2.501,1.355],[2.539,1.356]]);
    turn(foot, [[4.443,1.137],[4.592,1.159],[4.978,1.497],[5.437,1.497],[5.437,0]]);
    turn(cut, [[4.956,1.537],[5.033,1.579],[5.087,1.579],[5.14,1.499]]);
    turn(oxidised, [[5.171,1.517],[5.238,1.519]]);
    basket(f, turn, live, t.at);
    for (let i = 0; i < 12; i++) {
      const bar = new Form();
      // Each corbel lands on the outboard row. The gaps read from below
      // as machicolations and from above as a real walkway behind stone.
      bar.box(post, 0, 4.694, 1.163, .162, .618, .216, .62);
      bar.box(stone(i + t.at), 0, 4.927, 1.313, .233, .127, .287);
      bar.box(stone(i + t.at + 3), 0, 5.329, 1.346, .744, .237, .314);
      merlon(bar, 0, 1.272, 5.351, 6.004, .416, .421, t.at+i);
      bar.box(iron, 0, 5.291, 1.509, .097, .289, .044);
      pin(bar, trim, 0, 5.302, 1.539, .033);
      const slit = i%2 === 0;
      const w = slit ? .085 : .187;
      bar.box(dark, 0, 3.806, 1.171, w+.094, .829, .09);
      if (live) bar.box(slit ? ember : glass, 0, 3.818, 1.219, w, .643, .026);
      if (!slit) {
        for (const d of sides) {
          bar.box(ashlar, d*.139, 3.812, 1.211, .055, .773, .084);
          bar.beam(cut, [d*.163,4.143,1.216], [0,4.304,1.216], .094, .119);
        }
        bar.box(iron, 0, 3.812, 1.231, .022, .732, .032);
        bar.box(iron, 0, 3.914, 1.235, .242, .026, .043);
      } else bar.box(granite, 0, 4.227, 1.167, .261, .107, .177);
      bar.box(cut, 0, 3.374, 1.189, .301, .107, .174);
      if (i % 3 === 1) pennon(bar, 0, 3.312, 1.309, B.colors[t.c]);
      if (i % 3 === 0) {
        const branch = (2 - i / 3 + 4) % 4;
        if (reach & (1 << branch)) {
          bar.box(block, 0, 1.252, 1.417, 1.249, 2.371, .886);
          bar.box(cut, 0, 2.479, 1.415, 1.557, .21, .89);
          for (const x of sides) bar.box(ashlar, x*.561, 2.834, 1.443, .362, .579, .834);
        } else shield(bar, 0, 1.904, 1.276, B.colors[t.c], live);
      }
      bar.box(iron, 0, 5.923, .731, .068, .462, .101, .278);
      pin(bar, bronze, 0, 6.022, .818, .038);
      append(f, bar, 0, 0, 0, i/3);
    }
    flag(f, -.761, 5.431, -.894, 2.138, B.colors[t.c]);
  }
  return (f, t, fort) => {
    const live = !fort || fort.source[t.at] >= 0;
    const reach = fort ? fort.joins[t.at] : 10;
    if (t.k === B.curtain.wall) flank(f, reach || 10, B.colors[t.c], live, t.at);
    if (t.k === B.curtain.gate) gatehouse(f, t, reach, live);
    if (t.k === B.curtain.tower) tower(f, t, reach, live);
  };
};
