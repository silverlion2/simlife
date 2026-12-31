"use strict";
// Two optional furnishings are views into the current campaign. A saved
// plan carries their positions alone. A copied table cannot reveal a site,
// and a suit on display has no inventory, item serials or grant operation.
Art.lodgeDisplay = (() => {
  const { T, Form, pi, alloy } = Art;
  const { post, oak, trim, bronze, iron, pine, char, cut } = Art.townKit;
  const directions = [-1, 1];
  function chart(s, c) {
    const f = new Form(),
      gold = alloy(0xd89a54);
    for (const dx of directions)
      for (const dz of directions) {
        const x = 0.707 * dx,
          z = 0.281 * dz;
        f.turn(
          oak,
          x,
          0.015,
          z,
          [
            [-0.015, 0],
            [-0.015, 0.085],
            [0.078, 0.088],
            [0.122, 0.045],
            [0.163, 0.086],
            [0.2, 0.044],
            [0.534, 0.042],
            [0.59, 0.075],
            [0.64, 0.082],
            [0.705, 0.079],
            [0.71, 0],
          ],
          1,
          10
        );
        for (const y of [0.172, 0.61]) f.rod(bronze, x, y, z, 0.162, 0.029, 0.162);
      }
    for (const d of directions) f.box(post, 0, 0.655, d * 0.291, 1.562, 0.141, 0.064);
    f.box(bronze, 0, 0.72, 0, 1.711, 0.025, 0.772);
    f.box(oak, 0, 0.776, 0, 1.75, 0.089, 0.828);
    f.box(char, 0, 0.816, 0, 1.644, 0.021, 0.757);
    f.box(Art.lodgeKit.dye({ c }), 0, 0.83, 0, 1.612, 0.008, 0.733);
    for (const d of directions) {
      f.rod(pine, d * 0.484, 0.869, 0.003, 0.087, 0.719, 0.087, pi / 2);
      f.rod(bronze, d * 0.484, 0.869, 0.003, 0.09, 0.624, 0.09, pi / 2);
      for (const dz of directions) f.rod(trim, d * 0.484, 0.869, dz * 0.376, 0.082, 0.074, 0.082, pi / 2);
      f.box(post, 0.046, 0.854, d * 0.343, 0.88, 0.032, 0.029);
      f.box(gold, 0.046, 0.872, d * 0.343, 0.88, 0.004, 0.024);
    }
    // Compass, divider and inkwell.
    f.rod(bronze, 0.657, 0.855, 0.092, 0.216, 0.054, 0.216);
    f.rod(cut, 0.657, 0.884, 0.092, 0.193, 0.008, 0.193);
    f.hoop(trim, 0.657, 0.892, 0.092, 0.098, 0.011, pi / 2);
    for (let i = 0; i < 8; i++) {
      const a = (i * pi) / 4;
      f.box(
        i === 0 ? 0xa03122 : iron,
        0.657 + 0.05 * Math.sin(a),
        0.895,
        0.092 - 0.05 * Math.cos(a),
        0.012,
        0.006,
        0.073,
        0,
        -a
      );
    }
    for (const d of directions)
      f.beam(trim, [-0.669, 0.849, 0.258], [-0.67 + d * 0.074, 0.846, -0.063], 0.013);
    f.hoop(gold, -0.67, 0.851, 0.276, 0.045, 0.009, pi / 2);
    f.rod(iron, -0.676, 0.919, -0.206, 0.104, 0.158, 0.104);
    f.rod(trim, -0.676, 1.002, -0.206, 0.117, 0.023, 0.117);
    const q = [-0.767, 1.24, -0.217];
    f.beam(trim, [-0.678, 1, -0.207], q, 0.009);
    f.box(cut, -0.751, 1.168, -0.216, 0.049, 0.181, 0.012, 0, 0.017, 0.39);
    const out = Art.lodgeKit.bake(f);
    const R = FrostReachChart;
    const canvas = document.createElement("canvas");
    canvas.width = R.width;
    canvas.height = R.height;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(R.paper(), 0, 0);
    for (const p of FrostReach.sites) {
      if (!FrostReach.seen(s, p.id)) continue;
      const [x, z] = R.at(p);
      ctx.beginPath();
      ctx.arc(x, z, 8, 0, pi * 2);
      ctx.fillStyle = s.range.done[p.id] ? "#f2b54f" : "#fffbcc";
      ctx.fill();
      ctx.strokeStyle = "#301d19";
      ctx.lineWidth = 3;
      ctx.stroke();
    }
    ctx.fillStyle = "#e4953622";
    ctx.fillRect(0, 0, R.width, R.height);
    const map = new T.CanvasTexture(canvas);
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = 4;
    const sheet = new T.Mesh(
      new T.PlaneGeometry(0.89, 0.68),
      new T.MeshStandardMaterial({ map, roughness: 0.91 })
    );
    sheet.rotation.x = -pi / 2;
    sheet.position.set(0, 0.845, 0);
    sheet.receiveShadow = true;
    out.add(sheet);
    return out;
  }
  function armor(s, c) {
    const f = new Form();
    const t = { c };
    const velvet = Art.lodgeKit.dye(t, 0.76);
    const actor = Art.warrior(-1, -1, FrostLivery.wear(s, s.equip), true, s.tide, {
      raidBadge: Art.raidBadge?.worn(s),
      likeness: FrostLikeness.read(s),
      ornament: s.prism?.mantle,
      regalia: s.bastion,
      talisman: FrostTalismans.outfit(s),
      gadget: FrostGadgets.equipped(s),
    });
    actor.userData.pose(
      { x: 0, z: 0, hp: 1, max: 1, angle: 0, walk: 0, swing: 0, stun: 0, flash: 0, dash: 0 },
      0.76
    );
    actor.position.set(0, 0, 0);
    actor.updateMatrixWorld(true);
    const bounds = new T.Box3(),
      pt = new T.Vector3();
    actor.traverse((o) => {
      if (o.userData.floorContact || o.isSprite) o.visible = false;
      if (!o.isMesh || o.visible === false) return;
      const pos = o.geometry.attributes.position;
      for (let i = 0; i < pos.count; i++)
        bounds.expandByPoint(pt.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld));
    });
    const d = bounds.getSize(new T.Vector3());
    const scale = Math.min(1.129 / d.y, 0.745 / d.x, 0.745 / d.z);
    actor.scale.multiplyScalar(scale);
    actor.position.set(
      -0.5 * (bounds.min.x + bounds.max.x) * scale,
      1.01 - bounds.min.y * scale,
      -0.5 * (bounds.min.z + bounds.max.z) * scale
    );
    f.box(oak, 0, 0.024, 0, 0.728, 0.048, 0.682);
    f.box(char, 0, 0.47, 0, 0.682, 0.89, 0.639);
    f.box(velvet, 0, 0.51, 0, 0.701, 0.542, 0.66);
    for (const y of [0.114, 0.81]) {
      f.box(oak, 0, y, 0, 0.735, 0.153, 0.697);
      f.box(bronze, 0, y + 0.058, 0, 0.754, 0.028, 0.712);
    }
    for (const a of directions)
      for (const b of directions) {
        const x = a * 0.302,
          z = b * 0.277;
        f.rod(oak, x, 0.445, z, 0.119, 0.832, 0.124);
        f.rod(trim, x, 0.236, z, 0.123, 0.034, 0.119);
        f.rod(trim, x, 0.687, z, 0.118, 0.034, 0.122);
      }
    for (let n = 0; n < 4; n++) {
      const a = (n * pi) / 2;
      const x = 0.356 * Math.sin(a),
        z = 0.341 * Math.cos(a);
      for (const [sign, y] of [
        [1, 0.495],
        [-1, 0.496],
      ])
        f.box(trim, x, y, z, 0.029, 0.361, 0.031, 0, a, 0.718 * sign);
      f.orb(trim, x, 0.491, z, 0.093, 0.097, 0.091);
    }
    f.box(iron, 0, 0.926, 0, 0.809, 0.137, 0.795);
    f.box(trim, 0, 0.96, 0, 0.834, 0.016, 0.817);
    f.box(velvet, 0, 0.999, 0, 0.79, 0.016, 0.78);
    const out = Art.lodgeKit.bake(f);
    out.add(actor);
    return out;
  }
  const build = (s, { k, c }) =>
    k === 16 ? chart(s, c) : k === 15 ? armor(s, c) : Art.furnishings.build(k, c);
  return { build };
})();
