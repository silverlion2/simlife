"use strict";
// Three windlasses once lowered boats from the same platform. A groove
// runs from each foot to its own anchor on the outer chain. Distances in
// this drawing are centimetres, +Z runs down the canvas into the harbour.
Art.abbeyStone = (() => {
  const { T, pi, tau, texture, random } = Art;
  const { sin, cos, hypot, atan2, max, min, floor } = Math;
  const basalt = [
    [0x29333c, 0xb49163, 0x72bbb7],
    [0x362a32, 0xbb8453, 0xd28660],
    [0x272637, 0xaba19a, 0x9ca8e3],
  ];
  function draw(c, w) {
    const roll = random(78183);
    const chance = (a, b) => a + roll() * (b - a);
    const m = w / (Art.meridian.radius * 200);
    c.fillStyle = "#990000";
    c.fillRect(0, 0, w, w);
    c.translate(w / 2, w / 2);
    c.scale(m, m);
    c.lineJoin = c.lineCap = "round";
    const joint = "#db0000", copper = "#107100", iron = "#193616", tin = "#09944b", gold = "#13be20",
      shell = "#192fb7", dark = "#4c0307", patina = "#19466b";
    const path = (p) => typeof p === "string" ? new Path2D(p) : p;
    function stroke(p, color, width) {
      c.strokeStyle = color;
      c.lineWidth = width;
      c.stroke(path(p));
    }
    function inlay(p, color, width = 1.5) {
      stroke(p, "#7a0802", width + 4.9);
      stroke(p, joint, width + 1.85);
      stroke(p, color, width);
    }
    function fill(p, color, trim, width = 1.25) {
      c.fillStyle = color;
      c.fill(path(p));
      if (trim) inlay(p, trim, width);
    }
    function ring(r, x = 0, y = 0) {
      const p = new Path2D();
      p.arc(x, y, r, 0, tau);
      return p;
    }
    function turn(n, r, fn, offset = 0) {
      for (let i = 0; i < n; ++i) {
        c.save();
        c.rotate(offset + i * tau / n);
        c.translate(0, -r);
        fn(i);
        c.restore();
      }
    }
    // Uneven cut flags, with the joints in adjacent courses offset. A
    // circular foundation breaks through two older rows of rectangular stone.
    for (let row = -18; row < 18; row++) {
      let x = -1142 - roll() * 83;
      const y = row * 63.37;
      while (x < 1110) {
        const dx = chance(82, 152);
        const p = new Path2D();
        p.moveTo(x + chance(2, 7), y + chance(0, 2));
        p.lineTo(x + dx - chance(1, 4), y + chance(0, 1.3));
        p.lineTo(x + dx - 0.33, y + chance(2, 8));
        p.lineTo(x + dx - 0.27, y + chance(49, 61.9));
        p.lineTo(x + dx - chance(1, 9), y + 62.7);
        p.lineTo(x + dx * 0.34, y + chance(60.8, 63));
        p.lineTo(x + chance(1, 4), y + 62.17);
        p.lineTo(x + chance(0, 1.7), y + chance(54, 59));
        p.lineTo(x + chance(0, 1), y + chance(2, 7));
        p.closePath();
        fill(p, "rgb(" + floor(chance(2, 30)) + ",0," + floor(chance(0, 29)) + ")");
        stroke(p, "#650000", 1.78);
        x += dx;
      }
    }
    function course(inside, outside, n) {
      let u = chance(0, tau);
      const last = u + tau;
      for (let i = 0; i < n; i++) {
        const v = i === n - 1 ? last : u + (last - u) / (n - i) * chance(0.86, 1.14);
        const p = new Path2D();
        p.arc(0, 0, outside, u, v);
        p.arc(0, 0, inside, v, u, true);
        p.closePath();
        fill(p, "rgb(" + floor(chance(4, 27)) + ",0," + floor(chance(0, 33)) + ")");
        stroke(p, "#870000", 2.34);
        stroke(p, joint, 1.11);
        u = v;
      }
    }
    course(1, 204, 12);
    course(204, 275, 16);
    course(528, 572, 42);
    course(790, 866, 55);
    course(866, 962, 61);
    course(962, 1060, 70);
    // Rust bleed beneath the links and directional scratches in the
    // cart track. Scars are baked once, never submitted as decal draws.
    for (let i = 0; i < 410; i++) {
      const p = new Path2D();
      const a = chance(0, tau);
      p.arc(0, 0, chance(781, 974), a, a + chance(0.011, 0.577));
      stroke(p, roll() < 0.78 ? "#410200" : "#191001", chance(0.38, 1.31));
    }
    inlay(ring(205), iron, 6.32);
    inlay(ring(276), copper, 2.63);
    inlay(ring(531), iron, 4.76);
    inlay(ring(548), copper, 1.76);
    inlay(ring(569), iron, 5.1);
    turn(48, 548, (i) => {
      fill("M-15 0L0 -7L15 0L0 7Z", i % 6 ? iron : shell, copper);
    });
    // Six thin ogives interlock with the shank under the condemned man's feet.
    turn(6, 0, (i) => {
      inlay("M-28 -83 Q-75 -120 0 -199 Q75 -120 28 -83", copper, 2.47);
      inlay("M-54 -89 Q-78 -152 0 -191 Q78 -152 54 -89", iron, 1.53);
      fill("M-9 -142 Q-11 -153 0 -174 Q11 -153 9 -142 Q0 -138 -9 -142Z", i % 2 ? iron : patina, copper);
      fill(ring(4, 0, -129), copper, iron);
      turn(1, 0, () => inlay("M-12 -98L0 -123L12 -98", iron), pi / 6);
    });
    inlay(ring(92), iron, 6.16);
    inlay(ring(81), copper, 2.62);
    inlay(ring(25, 0, -38), copper, 5.24);
    inlay("M0 -13V57M-30 3H30", copper, 7.48);
    inlay("M-53 6Q-43 46 0 57Q43 46 53 6", copper, 5.27);
    turn(24, 240, (i) => {
      inlay("M-25 -4L-12 5L0 -14L12 5L25 -4", iron, 2.23);
      if (i % 3 === 0) fill(ring(4, 0, 8), patina, iron);
    });
    for (const r of [793, 860, 873, 955, 965, 1017, 1039])
      inlay(ring(r), r === 873 || r === 1017 ? copper : iron, r === 793 || r === 1039 ? 6.22 : 2.4);
    turn(60, 913, (i) => {
      if (i % 15 === 2 || i % 17 === 5) return;
      c.rotate(chance(-0.018, 0.018));
      const link = new Path2D();
      link.roundRect(-42, -20, 84, 40, 20);
      inlay(link, iron, 6.27);
      stroke(link, copper, 1.18);
      inlay("M-78 0H-24M24 0H30", i % 5 ? copper : gold, 4.27);
    });
    turn(36, 834, (i) => {
      const p = "M-51 -11 Q-33 9 -12 -4 L0 -23 L12 -4 Q33 9 51 -11";
      inlay(p, i % 6 ? iron : copper);
      fill(ring(5.12), i % 6 ? copper : tin, iron);
    });
    function fluke(r) {
      fill("M-14 25L-8 -48L0 -66L8 -48L14 25L0 54Z", patina, copper, 2.47);
      inlay("M-37 -17Q-46 20 0 35Q46 20 37 -17", copper, 5.34);
      fill(ring(7.3, 0, -22), r ? shell : gold, tin);
    }
    turn(12, 970, (i) => fluke(i % 3));
    // Carved channels point outwards so there is no false warning
    // between a live capstan and the centre of the duel.
    for (const post of FrostAbbey.sites) {
      const r = hypot(post.x, post.z) * 100;
      const a = atan2(post.x, -post.z);
      c.save();
      c.rotate(a);
      for (const d of [-1, 1]) {
        const p = new Path2D();
        p.moveTo(14 * d, -r - 77);
        p.lineTo(14 * d, -791);
        inlay(p, iron, 4);
      }
      c.translate(0, -r);
      fill(ring(84), dark, copper, 2.64);
      fill(ring(72), iron, tin, 1.32);
      fill(ring(67), joint, dark, 3.29);
      turn(12, 77, () => fill(ring(2.14), copper));
      c.restore();
    }
    // Weathering softens a strip of the engraving along each fault line.
    for (let i = 0; i < 156; ++i) {
      const a = chance(0, tau), r = 1050 * Math.sqrt(roll());
      let x = cos(a) * r, y = sin(a) * r;
      const k = chance(0, tau);
      const p = new Path2D();
      p.moveTo(x, y);
      for (let j = 0; j < 12; ++j) {
        x += cos(k) * chance(3, 18) + chance(-7, 7);
        y += sin(k) * chance(2, 14) + chance(-6, 6);
        p.lineTo(x, y);
      }
      stroke(p, "#570000", chance(0.34, 1.09));
    }
  }
  function plate(k) {
    const mask = texture(Art.software && Art.detail !== "fine" ? 1536 : 3072, draw);
    mask.colorSpace = T.NoColorSpace;
    mask.anisotropy = 4;
    const ground = Art.meridian.plate(k, { mask, palette: basalt[k] });
    ground.name = "退潮后的放舟台";
    return ground;
  }
  return { plate };
})();
