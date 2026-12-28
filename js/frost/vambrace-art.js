"use strict";
// The cotter sits on the outside of the elbow. Its shield may rock
// between arm and bracer, but it does not move either weapon or grip.
Art.vambrace = (() => {
  const { T, Form } = Art;
  const { sin, cos, abs, min, max } = Math;
  // Shared turned normals on the dished centre. The folded edges and
  // the actual burnished rib keep their sharply cut silhouette.
  function panel(form, at, steps, end, winding, paint) {
    const v = new T.Vector3(), n = v.clone(), a = v.clone(), b = v.clone();
    for (let i = 0; i < steps; i++) {
      const u = 2 * i / steps - 1, w = 2 * (i + 1) / steps - 1;
      for (let j = 1; j <= end; j++) {
        const [color, bright] = paint(i, j);
        const mesh = form.start(color), base = mesh.p.length / 3;
        for (const [x, k] of [[u,j-1], [w,j-1], [w,j], [u,j]]) {
          const left = max(-1, x - 0.015), right = min(1, x + 0.015);
          n.fromArray(at(right, k)).sub(a.fromArray(at(left, k)));
          b.fromArray(at(x, min(end, k + 1))).sub(a.fromArray(at(x, max(0, k - 1))));
          n.cross(b).normalize().multiplyScalar(winding);
          form.vertex(mesh, v.fromArray(at(x, k)), n, (x + 1) / 2, k / end, bright);
        }
        if (winding > 0) mesh.idx.push(base,base+1,base+2,base,base+2,base+3);
        else mesh.idx.push(base,base+2,base+1,base,base+3,base+2);
      }
    }
  }
  const collar = (f, p, side) => {
    const body = Art.physique.body;
    const pivot = new T.Group(), cup = new Form();
    const black = { ...Art.alloy(0x302929), polish: p.steel.polish };
    pivot.name = "Couter";
    pivot.userData.couter = side;
    pivot.position.y = -body.humerus;
    const y = -0.416;
    // Supple leather fills the bend, including under the rotating cup.
    f.turn(p.hide, 0, y, 0, [
      [-0.095, 0.035], [-0.077, 0.064], [-0.054, 0.087],
      [-0.034, 0.098], [-0.017, 0.101], [-0.004, 0.096],
      [0.006, 0.098], [0.018, 0.104], [0.033, 0.103],
      [0.041, 0.098], [0.051, 0.106], [0.058, 0.099],
    ], 1.002, 16);
    const bands = [
      [0.116, 0.101], [0.104, 0.114], [0.093, 0.116], [0.081, 0.115],
      [0.052, 0.118], [0, 0.126], [-0.044, 0.114], [-0.07, 0.097],
      [-0.079, 0.093], [-0.087, 0.084], [-0.089, 0.063],
    ];
    const at = (u, k) => {
      const [h, r] = bands[k], v = Math.max(0, 1 - abs(h) / 0.116);
      const a = -0.68 + u * (1.04 + v * 0.278);
      const peak = (1 - u * u) * v;
      const radius = r + peak * (0.006 + 0.013 * max(0, 1 - abs(u) * 5)) - u ** 6 * 0.022;
      return [side * radius * cos(a), y + h * (1 - 0.362 * u * u), radius * 1.012 * sin(a)];
    };
    const steps = 14;
    panel(cup, at, steps, bands.length - 1, side, (i, j) => {
      const hem = j === 2 || j === 9 || i === 0 || i === steps - 1;
      return [j === 1 || j === 10 ? black : hem ? p.edge : p.steel, 0.95 + 0.07 * cos(i * 0.751)];
    });
    cup.sweep(p.edge, bands.map((_, j) => [...at(0, j), 0.002 + 0.0025 * sin(Math.PI * j / 10)]), 5);
    // Peened pin, dark washer and a domed head, on a shared axle.
    const pin = (paint, profile, sides) =>
      cup.turn(paint, side * 0.12, y, 0, profile, 1, sides, 0, 0, -side * Math.PI / 2);
    pin(black, [[-0.012, 0.032], [0.006, 0.037], [0.013, 0.033], [0.014, 0.011]], 12);
    pin(p.edge, [[0.007, 0.026], [0.017, 0.026], [0.021, 0.022], [0.021, 0.012]], 12);
    pin(p.steel, [[0.012, 0.015], [0.021, 0.015], [0.026, 0.011], [0.027, 0.001]], 8);
    const steel = cup.bake();
    steel.position.y = body.humerus;
    pivot.add(steel);
    f.group.add(pivot);
    f.group.userData.couterPivot = pivot;
  };
  function hand(f, p, side) {
    // The metacarpal plate tucks under the scales on the curling fingers
    // and narrows around the welt of the palm at the wrist.
    const rows = [[0.048, 0.084], [0.043, 0.108], [0.034, 0.122], [0.007, 0.131],
      [-0.019, 0.135], [-0.051, 0.131], [-0.069, 0.121], [-0.076, 0.109], [-0.083, 0.077]];
    const at = (u, k) => {
      const [z, x] = rows[k];
      return [side * (x - 0.021 * u ** 2), u * (0.09 + x * 0.091), z + 0.01 * u ** 2];
    };
    panel(f, at, 8, rows.length - 1, -side, (i, k) => {
      const hem = i === 0 || i === 7 || k === 7;
      return [k === 1 || k === 8 ? p.hide : hem ? p.edge : p.steel, k === 2 ? 0.62 : 1.04];
    });
    f.sweep(p.edge, [-1,-0.64,0,0.64,1].map((u) => [...at(u, 4), 0.0045]), 5);
    for (const d of [-1,1]) {
      const [x,y,z] = at(d * 0.61, 4);
      f.rock(p.edge, x + side * 0.003, y, z, 0.015, 0.018, 0.018);
    }
  }
  function wrist(f, p) {
    // The leather folds end inside the heel of the palm. Even the free
    // hand presents a rolled edge towards the grip, not the back of a cap.
    f.turn(p.hide, 0, 0, 0, [
      [-0.441, 0.047], [-0.421, 0.07], [-0.405, 0.086], [-0.395, 0.087],
      [-0.39, 0.081], [-0.384, 0.084], [-0.38, 0.094], [-0.374, 0.096],
      [-0.364, 0.091], [-0.361, 0.094], [-0.354, 0.098], [-0.343, 0.096],
      [-0.332, 0.101], [-0.312, 0.089], [-0.294, 0.076],
    ], 0.96, 16);
    f.turn(p.welt, 0, -0.378, 0, [
      [-0.005, 0.086], [-0.003, 0.096], [0, 0.098], [0.003, 0.096], [0.005, 0.089],
    ], 0.96, 16);
  }
  function follow(arms, unit) {
    const r = unit.reaction;
    const age = r ? r.span - r.life : 0;
    const recoil = r && age > 0 && age < 0.28 ? Math.exp(-18 * age) * sin(41 * age) : 0;
    for (const { upper, lower } of arms) {
      const pivot = upper.userData.couterPivot;
      if (!pivot) continue;
      const side = pivot.userData.couter;
      pivot.rotation.x = max(-0.19, min(0.022, lower.rotation.x * 0.115));
      pivot.rotation.z = side * recoil * 0.035;
    }
  }
  return { collar, hand, wrist, follow };
})();
