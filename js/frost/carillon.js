"use strict";
// The peal on the middle east jetty. The two new uprights reuse the
// centres of the existing piles. Keep all fittings clear of the plank
// walk. The recovery record alone belongs to the persistent campaign.
Art.carillon = (() => {
  const { T, Form, pi, lit, alloy, tile } = Art;
  const { sin, cos, exp } = Math;
  const X = 23.03,
    Z = 1.584,
    spacing = 0.728;
  const K = FrostKnell;
  const sides = [-1, 1];
  const brass = alloy(0xad8046),
    bronze = alloy(0x694629),
    rim = alloy(0xd7b16d);
  const iron = alloy(0x232329),
    lead = alloy(0x414046);
  const pine = tile(0, 0x854f32),
    tar = tile(0, 0x523423);
  function stamp(s) {
    const b = s.saga?.bells;
    if (!b?.wins.some(Boolean)) return "";
    return "/bells/" + b.wins.map((n, i) => (n ? (b.answered[i] ? 2 : 1) : 0)).join("");
  }
  function frame(f) {
    // Salt-dark oak, broad-axe cuts, iron stirrups and rope seizings.
    for (const d of sides) {
      const x = 1.24 * d;
      f.box(tar, x, 1.703, 0, 0.184, 1.654, 0.173);
      for (const a of sides) {
        f.beam(pine, [x + a * 0.082, 0.924, -0.079], [x + a * 0.082, 2.513, -0.079], 0.022);
        f.beam(iron, [x + a * 0.082, 2.328, 0.079], [x + a * 0.082, 2.536, 0.079], 0.023);
      }
      for (const y of [1.011, 1.884, 2.31, 2.521]) {
        f.box(iron, x, y, 0, 0.202, 0.079, 0.194);
        f.box(brass, x, y - 0.032, 0, 0.207, 0.014, 0.198);
        f.rock(brass, x, y, -0.102, 0.031, 0.034, 0.021);
      }
      for (let j = 0; j < 5; j++) {
        const y = 1.103 + 0.032 * j;
        f.hoop(j % 2 ? bronze : brass, x, y, 0, 0.134, 0.015, pi / 2 + 0.018 * d, 0, 0.093 * d, 12);
      }
      f.sweep(
        iron,
        [
          [x, 2.104, 0, 0.039],
          [x - 0.062 * d, 2.234, 0, 0.029],
          [x - 0.197 * d, 2.368, 0, 0.036],
          [x - 0.388 * d, 2.438, 0, 0.044],
        ],
        8,
      );
      // Finials made from old spike nails, under a slate drip cap.
      f.turn(
        bronze,
        x,
        2.528,
        0,
        [
          [0.013, 0.115],
          [0.062, 0.142],
          [0.076, 0.137],
          [0.096, 0.078],
          [0.128, 0.066],
          [0.136, 0.061],
          [0.147, 0.023],
        ],
        1,
        12,
      );
      f.turn(
        iron,
        x,
        2.654,
        0,
        [
          [0, 0.053],
          [0.063, 0.08],
          [0.238, 0],
        ],
        1,
        7,
      );
      f.hoop(brass, x, 2.681, 0, 0.068, 0.011, pi / 2, 0, 0, 12);
      f.box(lead, 0, 2.593, d * 0.088, 2.97, 0.043, 0.236, d * 0.459);
      f.box(brass, 0, 2.534, d * 0.182, 2.967, 0.029, 0.032);
    }
    f.box(pine, 0, 2.476, 0, 2.879, 0.137, 0.164);
    f.box(tar, 0, 2.421, 0, 2.892, 0.061, 0.179);
    f.box(iron, 0, 2.644, 0, 3.016, 0.04, 0.046);
    for (let j = -6; j <= 6; j++) f.rock(brass, 0.218 * j, 2.465, -0.084, 0.024, 0.026, 0.017);
  }
  function arch(f, x, i, earned, litUp) {
    const tone = K.regions[i].tint;
    // A missing casting leaves only a link. A lit clasp marks the first
    // perfect return, even with accessibility effects turned off.
    f.box(iron, x, 2.469, 0, 0.154, 0.152, 0.192);
    f.hoop(brass, x, 2.427, -0.114, 0.063, 0.008, 0, 0, 0, 13);
    f.rock(earned ? brass : lead, x, 2.426, -0.122, 0.094, 0.136, 0.048);
    f.rock(litUp ? lit(tone) : earned ? rim : iron, x, 2.427, -0.148, 0.057, 0.086, 0.036);
    if (litUp) f.glow(x, 2.416, -0.166, tone, 0.559, 0.518);
    for (const d of sides) {
      f.sweep(
        iron,
        [
          [x, 2.362, 0.038, 0.026],
          [x + d * 0.189, 2.298, 0.021, 0.022],
          [x + d * 0.29, 2.171, 0, 0.021],
          [x + d * 0.343, 1.985, 0, 0.014],
        ],
        7,
      );
      f.sweep(
        brass,
        [
          [x + d * 0.067, 2.39, 0.011, 0.008],
          [x + d * 0.27, 2.29, 0, 0.012],
          [x + d * 0.317, 2.213, -0.011, 0.009],
          [x + d * 0.35, 2.077, -0.011, 0.007],
        ],
        6,
      );
      f.sweep(
        lead,
        [
          [x + d * 0.311, 2.059, 0, 0.011],
          [x + d * 0.279, 2.117, -0.002, 0.009],
          [x + d * 0.233, 2.107, -0.003, 0.007],
          [x + d * 0.221, 2.064, -0.004, 0.008],
          [x + d * 0.242, 2.041, -0.004, 0.006],
          [x + d * 0.263, 2.051, -0.004, 0.003],
        ],
        6,
      );
      f.rock(brass, x + d * 0.346, 1.967, 0, 0.03, 0.081, 0.028);
    }
    for (let j = 0; j < (earned ? 4 : 1); j++) {
      f.hoop(j % 2 ? brass : iron, x, 2.355 - 0.048 * j, 0, 0.034, 0.007, 0, j % 2 ? pi / 2 : 0, 0, 14);
    }
    // Marks count up from the left when facing the water.
    for (let j = 0; j <= i; j++)
      f.rock(earned ? rim : lead, x + (j - i / 2) * 0.043, 2.506, -0.101, 0.023, 0.028, 0.016);
  }
  function make(s) {
    const b = s.saga.bells,
      live = new T.Group(),
      f = new Form(),
      rack = new T.Group(),
      bells = [];
    frame(f);
    for (let i = 0; i < 3; i++) {
      const x = (1 - i) * spacing;
      const bright = !!b.answered[i];
      arch(f, x, i, !!b.wins[i], bright);
      if (!b.wins[i]) continue;
      const node = new T.Group();
      const shell = Art.knell.hand({ zone: i });
      const clapper = shell.userData.tongue;
      const scale = [0.923, 1.048, 0.982][i];
      node.position.set(x, 2.17, 0);
      shell.position.y = -0.144 * scale;
      shell.scale.setScalar(scale);
      node.add(shell);
      node.rotation.order = "YXZ";
      if (bright) {
        const gem = new Form(),
          tint = K.regions[i].tint;
        gem.hoop(brass, 0, -0.192, 0, 0.101, 0.007, pi / 2, 0, 0, 20);
        for (let j = 0; j < 8; j++) {
          const a = (j * pi) / 4;
          gem.rock(lit(tint), 0.107 * sin(a), -0.192, 0.107 * cos(a), 0.016, 0.032, 0.014, 0, a);
        }
        gem.glow(0, -0.534, 0, tint, 0.439, 0.443);
        shell.add(gem.bake());
      }
      rack.add(node);
      bells.push({ i, node, shell, clapper, bright, x: X + x, z: Z, at: -Infinity });
    }
    const bake = Art.articulate(rack, true);
    const hull = Art.patina.bake(f);
    live.name = "东港归铃";
    live.position.set(X, 0, Z);
    live.add(hull, rack);
    const row = { live, rack, bells, bake, key: stamp(s), still: false };
    pose(row, 0, false, true);
    return row;
  }

  function pose(row, t, sway, force = false) {
    if (!sway && row.still && !force) return;
    let settled = true;
    for (const bell of row.bells) {
      const { node, clapper, i } = bell;
      const age = t - bell.at;
      // Arc and tongue have different natural periods. The soft stop
      // represents the inner lip, not a full pendulum passing through it.
      const active = sway && age >= 0 && age < 3.47;
      const damp = active ? exp(-1.97 * age) : 0;
      const a = active ? age * [5.47, 4.97, 5.21][i] : 0;
      if (active) settled = false;
      node.rotation.z = 0.161 * damp * sin(a);
      node.rotation.x = 0.024 * damp * sin(a * 1.26);
      node.rotation.y = (i - 1) * 0.162 + 0.052 * damp * sin(0.76 * a);
      clapper.rotation.z = 0.319 * Math.tanh(1.92 * damp * sin(2.11 * a + 0.981));
    }
    if (force || !settled || !row.still) row.bake();
    row.still = settled;
  }
  const changed = (view) => (view.carillon?.key || "") !== stamp(view.game.s);
  function install(view) {
    if (!changed(view)) return;
    if (view.carillon) Art.release(view.carillon.live);
    const s = view.game.s;
    view.carillon = stamp(s) ? make(s) : null;
    if (view.carillon) view.landscape.add(view.carillon.live);
  }
  function advance(view, t) {
    const row = view.carillon,
      w = view.stroll;
    if (!row || row.still) return;
    pose(row, t, w && w.x > 16 && Math.abs(w.z) < 6 && view.feedback !== 0);
  }
  function lookout(view) {
    if (!view.carillon) return null;
    const list = view.carillon.bells;
    const where = list.find((b) => b.i === 1) ?? list[0];
    return ["东港归铃", X, -0.039, pi + Math.atan2(where.x - X, Z + 0.039), -0.236, 66];
  }
  function find(view, trySpot) {
    if (!view.carillon) return;
    const { x, z } = view.stroll;
    // The sounding lip overhangs the rope rail. Test to the near edge
    // of the rail, then prefer the aim dot to a slightly shorter reach.
    for (const b of view.carillon.bells) {
      const d = Math.hypot(b.x - x, b.z - z);
      const rail = Math.min(1.4, (0.924 * d) / Math.max(0.45, Math.abs(b.z - z)));
      trySpot(b, { bell: b.i }, 3.26, -0.88 - 0.302 * d, rail);
    }
  }
  function pull(view, i, note) {
    const bell = view.carillon?.bells.find((b) => b.i === i);
    const w = view.stroll;
    if (!bell || !w || view.t - bell.at < 0.308) return false;
    bell.at = view.t;
    view.carillon.still = false;
    w.bellStory = { i, until: view.t + 8.5 };
    FrostKnellUI.dock(note, i, bell.bright);
    return true;
  }
  function prompt(view, i) {
    const b = view.game.s.saga.bells,
      q = K.regions[i],
      story = view.stroll.bellStory;
    const hearing = story?.i === i && story.until > view.t;
    const counts = `夜渡 ${b.wins[i]} 次 · 最高 ${b.rank[i]} 阶 · 破甲 ${b.answered[i]} 次`;
    const words = b.answered[i]
      ? q.memory
      : "铃舌还缠着锈链。下次夜渡，先清灯厅，站在引航灯旁等执铃人靠近，让灯火震碎铃甲。";
    return `<span class="kb-listen"><strong>${q.bell} · ${q.name}</strong><small aria-live="polite">${hearing ? words : counts}</small></span><em><kbd>E</kbd> ${hearing ? "再听" : "听铃"}</em>`;
  }
  return { stamp, changed, install, advance, lookout, find, pull, prompt };
})();
