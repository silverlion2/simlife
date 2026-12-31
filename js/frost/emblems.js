"use strict";
// Each charge is cut from the same outlines in three places: a metal
// relief in the shield, couched thread on wool, and the pattern book.
// All coordinates are local to the engraving, with +Y toward the crown.
Art.emblems = (() => {
  const { T, Form, alloy, lacquer, tau } = Art;
  const H = FrostHeraldry;
  const sign = [-1, 1];
  const css = (c) => "#" + c.toString(16).padStart(6, "0");
  const ink = 0x100f1a;
  function star(x, y, r, n = 4, w = 0.29) {
    const xy = [];
    for (let j = 0; j < 2 * n; j++) {
      const a = (j * Math.PI) / n,
        k = r * (j % 2 ? w : 1);
      xy.push(x + k * Math.sin(a), y + k * Math.cos(a));
    }
    return xy;
  }
  const mirror = (xy) => xy.map((v, i) => (i % 2 ? v : -v));
  const motif = [];
  // The deer. Antler branches interlock above a faceted mask.
  // prettier-ignore
  motif.push((add,both)=>{
    both(0,[12,12,23,39,37,45,51,70,49,49,59,56,76,83,72,56,90,66,75,43,50,32,30,28,20,5]);
    both(0,[50,36,65,33,83,39,98,58,92,33,75,22,60,21,40,30]);
    both(0,[41,43,33,71,17,89,23,65,29,54,26,43,31,33]);
    both(0,[17,3,46,15,72,12,55,-2,42,-6,25,-6]);
    both(1,[30,1,47,9,55,8,42,1]);
    add(0,[0,19,13,9,28,0,30,-21,20,-33,13,-68,0,-81,-13,-68,-20,-33,-30,-21,-28,0,-13,9]);
    both(2,[0,12,12,2,8,-22,0,-65]);
    both(1,[28,-32,17,-49,29,-40,34,-23]);
    both(1,[10,-28,16,-17,25,-14,20,-24]);
    add(1,[0,-63,9,-58,8,-67,0,-74,-8,-67,-9,-58]);
    add(0,star(0,53,23));
    add(2,star(0,55,11));
  });
  // A double fan of feathers behind the raven's head.
  // prettier-ignore
  motif.push((add,both)=>{
    both(0,[4,17,29,33,67,47,96,70,83,40,51,19,26,13,14,0]);
    both(0,[25,4,61,18,91,37,80,13,55,-2,28,-8,15,-18]);
    both(0,[29,-12,55,-6,78,4,67,-16,40,-28,25,-36,14,-23]);
    both(0,[25,-39,53,-27,61,-22,53,-40,30,-56,22,-58,16,-46]);
    both(2,[74,44,26,20,66,44,87,58]);
    add(0,[10,29,10,47,-1,57,-15,56,-24,48,-46,39,-53,27,-35,31,-21,28,-12,13,-27,-8,-11,-31,-13,-47,-31,-75,-8,-65,0,-90,8,-65,31,-75,13,-47,12,-34,27,-12,17,9]);
    add(1,[-6,47,-21,46,-12,39]);
    add(1,[1,11,13,-8,0,-28,-13,-7]);
    add(0,[0,2,6,-9,0,-17,-6,-9]);
    add(0,star(0,82,12));
  });
  // Humpback and breaking waves.
  // prettier-ignore
  motif.push((add,both)=>{
    add(0,[-96,-2,-92,11,-70,24,-40,34,-9,33,13,24,34,4,48,-3,66,2,77,21,85,34,85,9,74,-10,52,-27,27,-34,-18,-36,-47,-33,-69,-21]);
    add(0,[77,16,70,34,53,40,40,60,63,57,78,49,84,40,99,55,96,32,84,21]);
    add(1,[-90,1,-50,3,-17,-3,-42,-5,-64,-5]);
    add(1,[-65,-10,-45,-18,-22,-18,12,0,16,-10,-15,-25,-37,-26]);
    add(1,[-37,14,-31,19,-25,14,-31,10]);
    add(0,[7,-16,29,-42,34,-59,16,-54,-11,-29]);
    add(0,[-31,46,-56,60,-67,55,-61,71,-43,66]);
    add(0,[-25,46,-31,72,-19,89,-16,72]);
    add(0,[-19,47,-5,65,11,69,15,58,2,58]);
    add(0,[-72,-38,-44,-49,-17,-53,6,-49,-12,-59,-42,-59,-62,-50]);
    add(2,[-58,-63,-34,-69,-5,-68,24,-62,52,-53,73,-39,61,-59,35,-71,6,-78,-31,-79]);
    add(0,star(32,39,10));
  });
  // Wolf's mask and the pale cheek tufts.
  // prettier-ignore
  motif.push((add,both)=>{
    both(0,[0,43,26,42,68,84,66,40,56,9,75,-18,59,-17,66,-42,43,-36,33,-63,8,-84,0,-83]);
    both(1,[39,36,60,67,55,33,48,20]);
    both(1,[6,-56,21,-23,37,-11,60,-4,48,7,24,14,13,1]);
    both(2,[15,-61,26,-31,49,-24,34,-39,32,-47]);
    both(1,[4,11,18,34,7,32,0,27]);
    both(0,[19,-7,28,3,43,4,34,-5]);
    add(1,[0,-74,12,-60,6,-54,-6,-54,-12,-60]);
    add(2,[0,-42,6,-7,0,8,-6,-7]);
    add(0,star(0,67,16));
  });
  // Lion with a scalloped mane and coronet.
  // prettier-ignore
  motif.push((add,both)=>{
    both(0,[0,34,25,41,48,34,59,23,78,7,65,6,84,-19,62,-17,65,-45,50,-36,38,-63,19,-54,10,-77,0,-91]);
    both(1,[17,28,51,27,57,15,40,15,51,-1,61,-23,42,-20,37,-35,21,-46,3,-37,5,-24,12,-13,9,3]);
    both(0,[10,8,25,4,40,8,31,-1,18,-3]);
    both(2,[25,32,39,33,57,25,46,23,38,28]);
    add(1,[0,-70,20,-52,0,-57,-20,-52]);
    add(0,[-39,-25,-31,-7,-17,-12,0,-24,17,-12,31,-7,39,-25,28,-34,8,-34,0,-31,-10,-34,-27,-34]);
    add(1,[0,-26,12,-14,-12,-14]);
    add(0,[-38,49,-55,82,-24,67,-15,80,0,64,15,80,24,67,55,82,38,49]);
    add(2,[0,69,8,60,0,54,-8,60]);
  });
  // prettier-ignore
  motif.push((add,both)=>{
    // The first light of the harbour, with a masonry foot.
    add(0,[0,94,-5,73,-33,56,33,56,5,73]);
    add(0,[-26,51,26,51,26,21,39,21,28,10,-28,10,-39,21,-26,21]);
    add(1,[-16,45,16,45,16,21,-16,21]);
    add(0,star(0,34,11));
    both(0,[33,39,84,55,96,14,33,30]);
    both(2,[37,34,84,41,90,30]);
    add(0,[-22,6,22,6,34,-52,-34,-52]);
    add(1,[-24,-12,21,3,25,-11,-27,-31]);
    add(1,[-25,-39,26,-20,29,-30,-23,-47]);
    add(1,[-7,-51,-7,-38,0,-32,7,-38,7,-51]);
    both(0,[0,-79,16,-81,34,-72,51,-68,67,-72,55,-54,37,-51,0,-60]);
    both(2,[49,-40,56,-17,75,-2,92,-6,79,-13,71,-31,57,-35,66,-45]);
  });
  // prettier-ignore
  motif.push((add,both)=>{
    // Nordic ship axes with wrapped grips.
    both(0,[-70,69,-61,75,71,-65,58,-76]);
    both(0,[-80,4,-80,39,-62,62,-24,86,-8,78,-16,66,-37,57,-52,36,-54,19,-47,-10,-60,-32]);
    both(2,[-74,36,-54,57,-36,67,-51,55,-67,31,-73,20]);
    both(0,[22,-43,41,-25,45,-30,28,-49]);
    both(0,[44,-66,61,-48,67,-53,52,-71]);
    both(0,[57,-77,69,-62,77,-72,67,-83]);
    add(0,[0,26,21,3,0,-19,-21,3]);
    add(1,[0,17,12,3,0,-11,-12,3]);
    add(2,star(0,3,8));
    add(0,star(0,53,14));
  });
  // prettier-ignore
  motif.push((add,both)=>{
    // Anchor with an oval eye and twin barbs.
    add(0,[0,86,17,80,24,64,17,48,0,39,-17,48,-24,64,-17,80]);
    add(1,[0,75,9,71,13,64,9,55,0,51,-9,55,-13,64,-9,71]);
    add(0,[-7,47,7,47,11,-53,0,-89,-11,-53]);
    add(0,[-60,33,60,33,60,22,-60,22]);
    both(0,[51,35,62,40,69,29,63,17,51,22]);
    both(0,[0,-78,15,-69,43,-61,63,-44,74,-22,88,-33,82,5,42,-4,59,-14,48,-32,26,-43,0,-47]);
    both(2,[12,-63,41,-51,57,-38,37,-47,17,-52]);
    add(2,star(0,28,10));
    both(0,[17,9,47,3,44,-4,17,0]);
  });
  // prettier-ignore
  motif.push((add,both)=>{
    // A compass rose. Split each ray so that metal catches light.
    for(let j=0;j<8;j++){
      const a=Math.PI*j/4,x=Math.sin(a),y=Math.cos(a),length=j%2?55:96;
      const L=(u,v)=>[x*u+y*v,y*u-x*v];
      add(0,[...L(20,-10),...L(length,0),...L(20,10),...L(8,0)]);
      add(2,[...L(17,0),...L(length,0),...L(20,10)]);
      if(j%2)add(0,star(x*81,y*81,10));
    }
    add(1,star(0,0,17,8,.804));
    add(0,star(0,0,14));
  });
  // prettier-ignore
  motif.push((add,both)=>{
    // Coiled sea wyrm in profile.
    add(0,[-67,34,-48,54,-15,67,-27,80,3,73,31,88,17,70,56,74,30,53,62,53,44,38,73,26,57,14,81,-4,61,-11,74,-36,53,-36,45,-60,23,-54,0,-70,-26,-57,-44,-38,-33,-15,-6,-7,11,-23,-6,-34,-13,-25,-21,-28,-17,-41,5,-45,24,-27,27,4,14,27,-3,36,-27,21,-53,24,-67,8,-75,25]);
    add(1,[-13,55,-36,44,-17,43,2,50,14,48,24,55,7,54]);
    add(2,[-21,47,-8,52,-11,47]);
    add(1,[11,40,39,28,30,22,45,9,43,-20,34,-37,36,-11,29,15]);
    add(0,[-45,14,-31,11,-39,5,-22,15,-6,7,-35,-2,-65,4,-83,-8,-75,8,-59,13]);
    add(0,[-67,-23,-48,-35,-60,-39,-49,-60,-18,-73,11,-76,42,-66,14,-88,-28,-83,-58,-67,-73,-44,-83,-49]);
    add(0,star(-84,50,12));
  });
  function points(coords) {
    const result = [];
    for (let j = 0; j < coords.length; j += 2) result.push([coords[j], coords[j + 1]]);
    return result;
  }
  function paths(index) {
    const out = [];
    const add = (c, v) => out.push({ c, xy: points(v) });
    const both = (c, v) => {
      add(c, v);
      add(c, mirror(v));
    };
    motif[index](add, both);
    return out;
  }
  const charges = motif.map((_, i) => paths(i));
  // All cuts are expressed in the same square: [−1,1] along both axes.
  // The outer radius of the shield clips the dye before it reaches the rim.
  function sections(n) {
    if (n === 0) return [[0, -1, 1, -1, 1, 1, 0, 1]];
    if (n === 1) return [[-1, -1, -1, -0.429, 0.429, 1, 1, 1, 1, 0.429, -0.429, -1]];
    if (n === 2)
      return [
        [-1, 0, 0, 0, 0, 1, -1, 1],
        [0, -1, 1, -1, 1, 0, 0, 0],
      ];
    if (n === 3) return [[-1, -0.68, 0, 0.12, 1, -0.68, 1, -0.149, 0, 0.631, -1, -0.149]];
    if (n === 4)
      return [
        [
          -1, 0.153, -0.176, 0.153, -0.176, 1, 0.176, 1, 0.176, 0.153, 1, 0.153, 1, -0.153, 0.176, -0.153,
          0.176, -1, -0.176, -1, -0.176, -0.153, -1, -0.153,
        ],
      ];
    const wave = [];
    for (let i = 0; i <= 30; i++) {
      const x = (i - 15) / 15;
      wave.push(x, Math.cos(x * 8.67) * 0.129 - 0.331);
    }
    wave.push(1, -1, -1, -1);
    return [wave];
  }
  const fields = H.divisions.map((_, i) => sections(i).map(points));
  const colors = (d) => [
    H.threads[d.metal][1],
    ink,
    0xfff5cd,
    H.pigments[d.field][1],
    H.pigments[d.counter][1],
  ];
  function path(c, poly) {
    c.beginPath();
    for (const [x, y] of poly) c.lineTo(x, y);
    c.closePath();
  }
  function field(c, d) {
    const paint = colors(d);
    c.fillStyle = css(paint[3]);
    c.fillRect(-1, -1, 2, 2);
    for (const poly of fields[d.division]) {
      path(c, poly);
      c.fillStyle = css(paint[4]);
      c.fill();
    }
  }
  // Render before the fabric grain so the two colours share a warp.
  function weave(c, d, w) {
    c.save();
    c.translate(w / 2, w / 2);
    c.scale(-w / 2, -w / 2);
    field(c, d);
    c.restore();
  }
  function glyph(c, d, outline) {
    if(d.dots)return Art.mosaic.thread(c,d);
    const paint = colors(d);
    c.save();
    c.lineJoin = "round";
    if (outline) {
      c.strokeStyle = css(ink);
      c.lineWidth = 5;
      for (const { c: k, xy } of charges[d.symbol]) {
        if (k !== 0) continue;
        path(c, xy);
        c.stroke();
      }
    }
    for (const { c: k, xy } of charges[d.symbol]) {
      path(c, xy);
      c.fillStyle = css(paint[k]);
      c.fill();
    }
    c.restore();
  }
  function medallion(c, d) {
    c.save();
    const color = css(colors(d)[0]);
    c.fillStyle = color;
    c.strokeStyle = color;
    const leaf = (x, y, a, n) => {
      c.save();
      c.translate(x, y);
      c.rotate(a);
      c.scale(n, n);
      c.beginPath();
      c.moveTo(0, 0);
      c.quadraticCurveTo(-13, 15, 0, 38);
      c.quadraticCurveTo(8, 26, 7, 15);
      c.quadraticCurveTo(5, 7, 0, 0);
      c.fill();
      c.restore();
    };
    for (const s of sign) {
      c.save();
      c.scale(s, 1);
      if (d.trim === 0) {
        c.lineWidth = 3;
        c.beginPath();
        c.moveTo(-18, -141);
        c.bezierCurveTo(73, -106, 142, -79, 115, 63);
        c.stroke();
        for (let j = 0; j < 7; j++) {
          const a = 0.297 + j * 0.207;
          const x = 122 * Math.sin(a),
            y = -124 * Math.cos(a);
          leaf(x, y, 1.096 - a * 0.871, 0.771);
          leaf(x, y, -0.02 - a * 0.799, 0.83);
        }
      } else if (d.trim === 1) {
        c.lineWidth = 2.7;
        for (const radius of [106, 133]) {
          c.beginPath();
          c.arc(0, 0, radius, -Math.PI * 0.5, Math.PI * 0.5);
          c.stroke();
        }
        for (let j = 0; j < 12; j++) {
          const a = ((j + 0.5) * Math.PI) / 12;
          path(c, points(star(119 * Math.sin(a), 119 * Math.cos(a), j % 2 ? 7.1 : 12, 4, 0.389)));
          c.fill();
        }
      } else if (d.trim === 2) {
        c.lineWidth = 3;
        c.beginPath();
        c.moveTo(0, -132);
        c.lineTo(87, -93);
        c.lineTo(113, -54);
        c.lineTo(113, 72);
        c.lineTo(68, 106);
        c.stroke();
        for (let j = 0; j < 6; j++) leaf(114, 47 - j * 17, -0.513 - j * 0.073, 1.013);
        path(c, points([0, 101, 56, 101, 73, 155, 42, 123, 22, 151, 15, 121, 0, 163]));
        c.fill();
        c.fillRect(0, 92, 54, 5);
      } else {
        for (const d of sign) {
          c.save();
          c.scale(1, d);
          c.lineWidth = 3;
          c.beginPath();
          c.moveTo(-4, 118);
          c.bezierCurveTo(29, 92, 127, 167, 130, 85);
          c.bezierCurveTo(128, 42, 74, 68, 108, 86);
          c.stroke();
          leaf(29, 115, -0.57, 1.06);
          leaf(69, 120, -1.12, 0.917);
          leaf(123, 63, 3.22, 1.362);
          path(c, points(star(124, 0, 14)));
          c.fill();
          c.restore();
        }
      }
      c.restore();
    }
    glyph(c, d, true);
    c.restore();
  }
  function stitch(c, d, soul, cut, vent = false) {
    c.save();
    // Cloaks are viewed from their outward back face. A banner faces
    // outwards with its front face, and uses the opposite UV winding.
    const metal = css(colors(d)[0]);
    c.fillStyle = metal;
    c.strokeStyle = metal;
    c.lineWidth = 2.7;
    for (const [x, y, w, h] of [
      [22, 11, 468, 478],
      [35, 33, 442, 442],
    ]) {
      c.strokeRect(x, y, w, h);
    }
    for (const side of sign) {
      c.save();
      c.translate(256 + side * 226, 0);
      for (let j = 0; j < 19; j++) {
        const y = 24 + 25 * j;
        path(c, [
          [0, y - 6],
          [4, y],
          [0, y + 6],
          [-4, y],
        ]);
        c.fill();
      }
      c.restore();
    }
    if (vent) {
      // Keep even the tallest flourish on the unbroken back panel.
      c.translate(256, cut === 1 ? 184 : 161);
      c.scale(-1.351, cut === 1 ? -.924 : -.791);
    } else {
      c.translate(256, cut === 1 ? 216 : 239);
      c.scale(-1.423, cut === 1 ? -0.944 : -1.154);
    }
    medallion(c, d);
    c.restore();
    for (let j = 0; j < soul; j++) {
      const x = 256 + (vent ? (j % 2 ? 1 : -1) * (52 + 42 * (j >> 1)) : (j - (soul - 1) * 0.5) * 39),
        y = cut === 1 ? 377 : 439;
      path(c, [
        [x, y + 17],
        [x + 11, y],
        [x, y - 17],
        [x - 11, y],
      ]);
      c.fillStyle = "#8cf8ef";
      c.fill();
      c.strokeStyle = metal;
      c.lineWidth = 2.7;
      c.stroke();
    }
  }
  const cache = new WeakMap();
  function cuts(poly) {
    if (!cache.has(poly)) {
      const loop = poly.map(([x, y]) => new T.Vector2(x, y));
      cache.set(poly, T.ShapeUtils.triangulateShape(loop, []));
    }
    return cache.get(poly);
  }
  function piece(f, poly, material, x, y, z, size) {
    for (const tri of cuts(poly)) {
      f.face(
        material,
        tri.map((i) => [x + poly[i][0] * size, y + poly[i][1] * size, z]),
      );
    }
  }
  // Trim separately cut enamel fields to a round shield boss.
  function disc(poly) {
    let points = poly;
    for (let j = 0; j < 36; j++) {
      const u = Math.cos((j * tau) / 36),
        v = Math.sin((j * tau) / 36);
      const side = ([x, y]) => x * u + y * v - 0.991;
      const clipped = [];
      for (let i = 0; i < points.length; i++) {
        const a = points[i],
          b = points[(i + 1) % points.length],
          ra = side(a),
          rb = side(b);
        if (ra <= 0) clipped.push(a);
        if (ra > 0 !== rb > 0) {
          const k = ra / (ra - rb);
          clipped.push([a[0] + k * (b[0] - a[0]), a[1] + k * (b[1] - a[1])]);
        }
      }
      points = clipped;
    }
    return points;
  }
  const inserts = fields.map((list) => list.map(disc));
  function relief(f, p) {
    const d = H.read(p.device),
      palette = colors(d);
    const radius = p.honor ? 0.146 : p.skin === 1 ? 0.282 : p.skin === 2 ? 0.232 : 0.199;
    const base = p.honor ? 0.321 : p.skin ? 0.238 : 0.267;
    const frame = alloy(palette[0]),
      rim = alloy(palette[2]);
    const ring = (r, y, j) => [
      r * radius * Math.cos((j * tau) / 48),
      r * radius * Math.sin((j * tau) / 48),
      base + y,
    ];
    for (let i = 0; i < 48; i++) {
      for (const [a, b, y, h, c] of [
        [0.526, 1.048, -0.081, -0.046, p.steel],
        [1.048, 1.079, -0.046, -0.013, frame],
        [1.079, 1.027, -0.013, 0.005, rim],
        [1.027, 0.941, 0.005, 0.008, frame],
        [0.941, 0.917, 0.008, 0, p.steel],
      ]) {
        f.face(c, [ring(a, y, i), ring(b, h, i), ring(b, h, i + 1), ring(a, y, i + 1)]);
      }
      f.face(lacquer(palette[3]), [[0, 0, base], ring(0.928, 0, i), ring(0.928, 0, i + 1)]);
    }
    for (const poly of inserts[d.division])
      piece(f, poly, lacquer(palette[4]), 0, 0, base + 0.0017, radius * 0.924);
    for (let j = 0; j < 16; j++) {
      const q = ring(0.982, 0.011, j * 3);
      if (d.trim === 1 || j % 2 === 0)
        f.rock(j % 4 ? rim : p.steel, ...q, radius * 0.053, radius * 0.053, 0.009);
      if (d.trim !== 1 && j % 2 === 1) {
        const a = (tau * j) / 16,
          dy = d.trim === 2 ? 0.091 : 0.041;
        const x = Math.cos(a),
          y = Math.sin(a);
        const point = (r, w, z) => [radius * (r * x - w * y), radius * (r * y + w * x), base + z];
        f.face(rim, [
          point(1.02 + dy, 0, 0.011),
          point(0.968, 0.09, 0.012),
          point(0.907 - dy, 0, 0.017),
          point(0.968, -0.09, 0.012),
        ]);
      }
    }
    if(d.dots)return Art.mosaic.inlay(f,d,frame,radius,base);
    const scale = radius * 0.00809;
    let step = 0;
    for (const { xy, c } of charges[d.symbol]) {
      const z = base + 0.013 + step++ * 0.00062;
      if (!c) {
        const shade = alloy(0x493321);
        for (let j = 0; j < xy.length; j++) {
          const a = xy[j],
            b = xy[(j + 1) % xy.length];
          const corner = (pt, h) => [pt[0] * scale, pt[1] * scale, h];
          f.face(shade, [corner(a, base + 0.002), corner(b, base + 0.002), corner(b, z), corner(a, z)]);
        }
      }
      piece(f, xy, c === 1 ? lacquer(ink) : c === 2 ? rim : frame, 0, 0, z, scale);
    }
  }
  function icon(d, part = "symbol") {
    const colorsNow = colors(d);
    const poly = (xy, k) =>
      `<polygon points="${xy.map((v) => v.join(",")).join(" ")}" fill="${css(colorsNow[k])}"/>`;
    const draw =
      part === "symbol"
        ? d.dots ? Art.mosaic.icon(d.dots) : charges[d.symbol].map((q) => poly(q.xy, q.c)).join("")
        : `<rect x="-100" y="-100" width="200" height="200" fill="${css(colorsNow[3])}"/>` +
          fields[d.division]
            .map((q) =>
              poly(
                q.map(([x, y]) => [x * 100, y * 100]),
                4,
              ),
            )
            .join("");
    return `<svg viewBox="-108 -108 216 216" aria-hidden="true" focusable="false"><g transform="scale(1 -1)">${draw}</g></svg>`;
  }
  // The loom can display the actual outer banner hung at the quay.
  // Keep the rod fixed. Only the free edge lags behind a gust.
  function banner(code, full = true, side = 1) {
    const d = H.read(code);
    const { iron } = Art.townKit ?? {};
    const f = new Form(),
      gilt = alloy(colors(d)[0]),
      dark = alloy(0x43312c);
    const bar = full ? 3.891 : 2.28;
    const length = 2.061;
    if (full) {
      f.rod(iron || dark, 0, bar * 0.5, 0, 0.082, bar, 0.082);
      f.rod(dark, 0, 0.318, 0, 0.236, 0.636, 0.236);
      for (const y of [0.116, 0.336, 0.62, bar - 0.09, bar + 0.19]) f.rod(gilt, 0, y, 0, 0.141, 0.043, 0.141);
    } else f.rod(dark, 0, bar + 0.079, 0, 0.085, 0.221, 0.085);
    f.tip(gilt, 0, bar + 0.341, 0, 0.188, 0.483, 0.184);
    f.rock(Art.lit(colors(d)[0]), 0, bar + 0.228, 0.037, 0.098, 0.147, 0.092);
    f.box(dark, 0, bar, 0, 1.78, 0.068, 0.083);
    for (const a of sign) {
      f.rock(gilt, a * 0.886, bar, 0, 0.142, 0.124, 0.125);
      f.tip(gilt, a * 0.965, bar, 0, 0.107, 0.237, 0.117, 0, 0, (-a * Math.PI) / 2);
      for (const k of [0.264, 0.58]) {
        f.hoop(gilt, a * k, bar - 0.025, 0.064, 0.068, 0.012, 0, Math.PI / 2);
        f.beam(gilt, [a * k, bar, 0.12], [a * k, bar - 0.217, 0.115], 0.042, 0.046);
      }
      f.sweep(gilt, [
        [a * 0.77, bar, 0.018, 0.014],
        [a * 0.822, bar - 0.22, 0.057, 0.011],
        [a * 0.782, bar - 0.425, 0.049, 0.014],
      ]);
      f.rock(gilt, a * 0.782, bar - 0.448, 0.049, 0.079, 0.12, 0.077);
    }
    const cols = 16,
      rows = 16,
      cloth = new T.PlaneGeometry(1, 1, cols, rows);
    const pos = cloth.getAttribute("position"),
      uv = cloth.getAttribute("uv");
    for (let j = 0; j < uv.count; j++) uv.setX(j, 1 - uv.getX(j));
    const wool = Art.brocade.material(colors(d)[3], colors(d)[0], false, 0, 0, true, code);
    const sail = new T.Mesh(cloth, wool);
    sail.castShadow = sail.receiveShadow = true;
    sail.userData.device = code;
    sail.frustumCulled = false;
    const pole = f.bake();
    pole.add(sail);
    let last = -1;
    const gust = (t) => {
      if (t === last) return;
      last = t;
      const wind = t * 1.726 + side * 0.721;
      for (let j = 0; j <= rows; j++) {
        const h = j / rows,
          v = h * h;
        for (let i = 0; i <= cols; i++) {
          const a = (i / cols) * 2 - 1;
          const wave = Math.sin(wind - 5 * h + 0.713 * a);
          const hem = v * v * (0.231 * Math.abs(a) + 0.049 * (i % 2));
          const x = a * 0.671 + h * (0.113 + 0.084 * wave);
          const y = bar - 0.087 - length * h + hem + 0.073 * v * (1 + wave);
          const z = 0.118 + Math.sin(a * 8.14 + wave * h) * (0.027 + h * 0.038) + 0.138 * h + 0.13 * wave * v;
          pos.setXYZ(j * (cols + 1) + i, x, y, z);
        }
      }
      pos.needsUpdate = true;
      cloth.computeVertexNormals();
    };
    gust(0);
    pole.userData.gust = gust;
    return pole;
  }
  return { colors, charges, icon, weave, stitch, relief, banner };
})();
