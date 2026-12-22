"use strict";
// Four engraved medals shown at the same scale in the existing model studio.
// Each is solid on both sides, including the reverse stamp, prongs and bail.
Art.signet = (() => {
  const { Form, T, tau, pi, alloy, lit } = Art;
  const metals = [0xd79d43, 0xbd6643, 0xaecbe0, 0xe8ad48];
  const jewels = [0x4be892, 0xff6a18, 0x7de4ff, 0x24f5d1];
  const glazes = [0x103528, 0x5e1e12, 0x1b3b6e, 0x163357];
  const cy = 1.56;
  function gem(f, color, x, y, z, w, h, depth, turn = 0) {
    const point = (k, r, d) => {
      const a = (k * tau) / 10,
        dx = w * Math.cos(a) * r,
        dy = h * Math.sin(a) * r;
      return [
        x + dx * Math.cos(turn) - dy * Math.sin(turn),
        y + dy * Math.cos(turn) + dx * Math.sin(turn),
        z + d * depth,
      ];
    };
    const tint = (k, shine = 0) =>
      lit(new T.Color(color).multiplyScalar(k).lerp(new T.Color(0xf6ffff), shine).getHex());
    for (let j = 0; j < 10; j++) {
      const mid = point(j + 0.5, 0.723, 0.516);
      const a = point(j, 1, 0),
        b = point(j + 1, 1, 0),
        p = point(j, 0.359, 0.95),
        q = point(j + 1, 0.359, 0.95);
      f.face(tint(0.115 + ((j * 17) % 7) * 0.116), [a, b, mid]);
      f.face(tint(0.386 + ((j * 11) % 7) * 0.15, j === 2 || j === 7 ? 0.427 : 0), [p, a, mid]);
      f.face(tint(0.268 + ((j * 5) % 8) * 0.139, j === 3 ? 0.749 : 0), [mid, b, q]);
      f.face(tint(0.535 + (j % 3) * 0.293, j === 1 ? 0.45 : 0.031), [mid, q, p]);
      f.face(tint(0.79 + 0.13 * Math.sin(j), 0.14), [p, q, point(j, 0, 1)]);
    }
  }
  function inlay(f, edge, a, r, w, y, z) {
    const x = r * Math.cos(a),
      v = r * Math.sin(a);
    f.rock(edge, x, cy + v, z, w, y, 0.067, 0, 0, a - pi / 2);
  }
  function stamp(f, edge, bright, ink, stone) {
    f.turn(
      ink,
      0,
      cy,
      0,
      [
        [-0.157, 0],
        [-0.155, 0.641],
        [-0.121, 0.746],
        [-0.055, 0.826],
        [0.071, 0.826],
        [0.119, 0.746],
        [0.156, 0.689],
        [0.156, 0],
      ],
      1,
      64,
      pi / 2,
    );
    for (const side of [-1, 1]) {
      for (const [r, w, z, paint] of [
        [0.811, 0.031, 0.042, edge],
        [0.763, 0.045, 0.115, edge],
        [0.732, 0.013, 0.158, bright],
        [0.575, 0.025, 0.161, edge],
        [0.53, 0.012, 0.166, bright],
      ]) {
        f.hoop(paint, 0, cy, z * side, r, w, 0, 0, 0, 76);
      }
      for (let j = 0; j < 48; j++) {
        const a = (tau * j) / 48;
        inlay(f, j % 2 ? edge : bright, a, 0.659, 0.036, j % 6 ? 0.079 : 0.144, 0.174 * side);
        if (!(j % 6))
          f.orb(bright, 0.763 * Math.cos(a), cy + 0.763 * Math.sin(a), 0.156 * side, 0.067, 0.067, 0.057);
        f.rock(
          j % 3 ? edge : bright,
          0.823 * Math.cos(a),
          cy + 0.823 * Math.sin(a),
          0.011 * side,
          0.065,
          0.043,
          0.079,
          0,
          0,
          a,
        );
      }
    }
    // Eight rays and a miniature of the broken sun from the knight's cloak.
    for (let j = 0; j < 8; j++) {
      const a = (tau * j) / 8;
      for (const s of [-1, 1]) {
        f.sweep(edge, [
          [0.138 * Math.cos(a), cy + 0.138 * Math.sin(a), -0.206, 0.053],
          [0.292 * Math.cos(a + 0.204 * s), cy + 0.292 * Math.sin(a + 0.204 * s), -0.221, 0.026],
          [0.491 * Math.cos(a + 0.17 * s), cy + 0.491 * Math.sin(a + 0.17 * s), -0.171, 0.004],
        ]);
      }
    }
    f.hoop(bright, 0, cy, -0.211, 0.177, 0.018, 0, 0, 0, 32);
    gem(f, stone, 0, cy, -0.203, 0.145, 0.169, -0.096);
  }
  function branches(f, edge, bright, stone) {
    for (const s of [-1, 1]) {
      f.sweep(
        edge,
        [
          [s * 0.042, cy - 0.837, 0.18, 0.087],
          [s * 0.51, cy - 0.673, 0.204, 0.101],
          [s * 0.79, cy - 0.339, 0.149, 0.089],
          [s * 0.867, cy + 0.067, 0.113, 0.076],
          [s * 0.801, cy + 0.559, 0.063, 0.067],
          [s * 0.864, cy + 0.963, -0.012, 0.048],
          [s * 1.087, cy + 1.276, -0.104, 0.004],
        ],
        10,
      );
      for (let j = 0; j < 5; j++) {
        const y = -0.381 + j * 0.301;
        const x = 0.86 - Math.abs(j - 2) * 0.035;
        f.sweep(
          bright,
          [
            [x * s, cy + y, 0.158, 0.052],
            [(x + 0.224) * s, cy + y + 0.097, 0.134, 0.041],
            [(x + 0.352) * s, cy + y + 0.425, -0.033, 0.002],
          ],
          8,
        );
        f.sweep(
          edge,
          [
            [s * x, cy + y, 0.077, 0.049],
            [s * (x - 0.169), cy + y + 0.245, 0.151, 0.031],
            [s * (x - 0.191), cy + y + 0.435, 0.238, 0.002],
          ],
          8,
        );
        gem(f, stone, s * (x + 0.105), cy + y + 0.116, 0.18, 0.058, 0.164, 0.044, -s * 0.76);
        f.rock(edge, s * (x + 0.101), cy + y + 0.106, 0.139, 0.171, 0.366, 0.071, 0, 0, -s * 0.76);
      }
      for (let i = 0; i < 4; i++) {
        const x = 0.12 + 0.161 * i,
          y = -0.749 + i * 0.08;
        f.sweep(edge, [
          [s * x, cy + y, 0.207, 0.046],
          [s * (x + 0.106), cy + y - 0.116, 0.217, 0.031],
          [s * (x + 0.096), cy + y - 0.263, 0.237, 0.002],
        ]);
      }
    }
  }
  function forge(f, edge, bright, stone) {
    for (let i = 0; i < 12; i++) {
      const a = (i * tau) / 12 + pi / 2;
      const v = (r, x, z) => [r * Math.cos(a) - x * Math.sin(a), cy + r * Math.sin(a) + x * Math.cos(a), z];
      const tip = i % 3 === 0 ? 1.31 : 1.097;
      const p = v(0.678, 0, 0.24),
        q = v(tip, 0.102, 0.102);
      for (const side of [-1, 1]) {
        const u = v(0.884, side * 0.162, 0.083),
          t = v(0.963, side * 0.091, 0.194);
        f.face(side < 0 ? edge : bright, [p, u, t]);
        f.face(side < 0 ? bright : edge, [u, q, t]);
        f.face(alloy(0x5f2c1c), [p, q, u]);
        f.sweep(bright, [
          [...p, 0.031],
          [...u, 0.021],
          [...q, 0.003],
        ]);
      }
      f.sweep(lit(stone), [
        [...v(0.741, 0, 0.245), 0.019],
        [...v(0.949, 0, 0.224), 0.036],
        [...v(tip - 0.051, 0.086, 0.139), 0.002],
      ]);
      f.rock(bright, ...p, 0.109, 0.126, 0.091);
    }
  }
  function frost(f, edge, bright, stone) {
    for (let i = 0; i < 6; i++) {
      const a = (i * tau) / 6 + pi / 2;
      const pos = (r, s, z) => [r * Math.cos(a) - s * Math.sin(a), cy + r * Math.sin(a) + s * Math.cos(a), z];
      f.beam(edge, pos(0.301, 0, 0.196), pos(1.29, 0, 0.153), 0.079, 0.084);
      for (const s of [-1, 1]) {
        for (let k = 0; k < 3; k++) {
          const d = 0.548 + 0.21 * k;
          f.sweep(bright, [
            [...pos(d, 0, 0.211), 0.035],
            [...pos(d + 0.214, s * (0.209 - k * 0.033), 0.199), 0.031],
            [...pos(d + 0.291, s * (0.224 - k * 0.033), 0.164), 0.003],
          ]);
        }
        f.face(Art.ice(s < 0 ? stone : 0xb7fcff), [
          pos(0.785, 0, 0.239),
          pos(1.083, s * 0.096, 0.219),
          pos(1.378, 0, 0.213),
        ]);
      }
      const [x, y, z] = pos(0.91, 0, 0.232);
      gem(f, stone, x, y, z, 0.079, 0.201, 0.082, a - pi / 2);
      inlay(f, edge, a + pi / 6, 0.854, 0.156, 0.247, 0.08);
    }
  }
  function dragon(f, edge, bright, stone) {
    for (const s of [-1, 1]) {
      for (let k = 0; k < 6; k++) {
        const a = 0.78 - k * 0.229;
        const x = Math.cos(a),
          y = Math.sin(a),
          tipX = 1.232 - k * 0.044,
          tipY = 1.111 - 0.36 * k;
        const shape = [
          [s * x * 0.573, cy + y * 0.61, 0.143, 0.078],
          [s * (0.861 - k * 0.011), cy + y * 0.942, 0.231, 0.132],
          [s * (tipX - 0.183), cy + tipY - 0.198, 0.174, 0.089],
          [s * tipX, cy + tipY, 0.019, 0.002],
        ];
        f.sweep(alloy(k % 2 ? 0x1e6d84 : 0x29579b), shape, 8);
        f.sweep(
          edge,
          shape.map(([px, py, z, r]) => [px, py + r * 0.819, z + r * 0.289, r * 0.41]),
        );
        f.sweep(
          lit(stone),
          shape.map(([px, py, z, r]) => [px, py, z + r * 0.89, r * 0.17]),
        );
      }
      f.sweep(
        bright,
        [
          [s * 0.437, cy + 0.239, 0.241, 0.117],
          [s * 0.496, cy + 0.728, 0.215, 0.087],
          [s * 0.307, cy + 1.21, 0.186, 0.002],
        ],
        10,
      );
      f.sweep(edge, [
        [s * 0.501, cy - 0.539, 0.181, 0.117],
        [s * 0.295, cy - 0.879, 0.164, 0.057],
        [s * 0.216, cy - 1.113, 0.147, 0.001],
      ]);
      gem(f, stone, s * 0.48, cy + 0.441, 0.297, 0.069, 0.226, 0.057, -s * 0.22);
    }
  }
  return function signet(index) {
    const f = new Form(),
      edge = Art.chased(metals[index]),
      bright = alloy(index === 2 ? 0xe0fbff : 0xfbe0a0),
      ink = Art.lacquer(glazes[index]),
      stone = jewels[index];
    stamp(f, edge, bright, ink, stone);
    [branches, forge, frost, dragon][index](f, edge, bright, stone);
    for (let j = 0; j < 8; j++) {
      const a = (tau * j) / 8;
      const x = (j % 2 ? 0.513 : 0.559) * Math.cos(a),
        y = (j % 2 ? 0.513 : 0.559) * Math.sin(a);
      f.sweep(bright, [
        [x, cy + y, 0.166, 0.057],
        [0.732 * x, cy + 0.778 * y, 0.276, 0.052],
        [0.63 * x, cy + 0.693 * y, 0.369, 0.019],
      ]);
      f.rock(edge, x, cy + y, 0.191, 0.131, 0.131, 0.119);
      f.rock(lit(stone), x, cy + y, 0.259, 0.063, 0.063, 0.038);
    }
    f.hoop(edge, 0, cy, 0.2, 0.392, 0.055);
    gem(
      f,
      stone,
      0,
      cy,
      0.252,
      index === 3 ? 0.246 : 0.318,
      index === 1 ? 0.337 : 0.459,
      0.259,
      pi * 0.5 * (index === 1),
    );
    f.glow(0, cy, 0.537, stone, 1.37, 0.573);
    f.glow(-0.098, cy + 0.177, 0.543, 0xffffff, 0.248, 0.61);
    for (const s of [-1, 1]) {
      f.hoop(bright, 0, cy + s * 0.874, 0, 0.111, 0.028, 0, 0, 0, 24);
      f.hoop(edge, 0, cy + s * 1.009, 0, 0.096, 0.023, 0, pi / 2, 0, 20);
      const r = s === 1 ? 0.169 : 0.1;
      f.hoop(bright, 0, cy + s * 1.176, 0, r, 0.022, 0, 0, 0, 28);
      if (s < 0) gem(f, stone, 0, cy - 1.217, 0.134, 0.091, 0.161, 0.079);
    }
    const model = f.bake();
    Art.articulate(model, true)();
    return model;
  };
})();

// Reuse the original boss portraits as the tabs. Ranks are derived from
// clear counts, so an old campaign need not repeat previous victories.
const FrostSigils = (() => {
  function panel(game, view, index, { btn, title, detailTools, portrait }) {
    const { sigils, zones, sigilRank, milestones } = Frost;
    const seal = sigils[index],
      z = zones[index],
      wins = game.clears(index),
      rank = sigilRank(wins);
    const active = game.s.sigil === index;
    const progress =
      rank === milestones.length
        ? "已达最高等级"
        : rank
          ? "再胜 " + (milestones[rank] - wins) + " 场升阶"
          : "击败首领后解锁";
    const tabs = sigils
      .map((entry, i) => {
        const tier = sigilRank(game.clears(i));
        return btn(
          "sigilPage:" + i,
          portrait(i) +
            "<span>" +
            entry.name +
            "</span><small>" +
            (game.s.sigil === i ? "已佩戴" : tier ? "Lv." + tier : "未解锁") +
            "</small>",
          i === index ? "active" : "",
        );
      })
      .join("");
    const action = !game.town
      ? "<small>回到霜港可更换或卸下战印。</small>"
      : rank
        ? btn(
            "equipMark:" + (active ? -1 : index),
            active ? "卸下战印" : "佩戴" + seal.name,
            "cta" + (active ? "" : " primary"),
          )
        : btn(index === 3 ? "tide" : "gates", "前往" + z.name + "　›", "cta");
    title(
      "首领战印",
      `<div class="display-case sigil-case" style="--mark:${z.color}">
      <section class="showpiece">${detailTools}
        <canvas id="blueprint" width="932" height="946" tabindex="0" aria-label="${seal.name}，拖动或用方向键旋转"></canvas>
        <div class="rotate"><button data-act="spin:-1" aria-label="向左旋转">↶</button><span>${z.boss} · 战印</span><button data-act="spin:1" aria-label="向右旋转">↷</button></div>
      </section>
      <section class="insignia">
        <div class="marks">${tabs}</div>
        <h2>${seal.name}　<span>${seal.cue}</span></h2>
        <p>${seal.detail}</p>
        <div class="sigil-path">${seal.damage.map((d, i) => `<div class="${rank > i ? "achieved" : ""}"><small>${milestones[i]} 胜</small><b>${d}%</b></div>`).join("")}</div>
        <small>范围伤害按攻击力计算　·　半径 ${seal.range} 米</small>
        <p>${z.name}　${wins} 胜　·　${progress}</p>
        ${action}
        <button class="sigil-note" data-act="book">每次可佩戴一枚　·　返回战技　›</button>
      </section>
    </div>`,
      true,
    );
    view.preview(document.getElementById("blueprint"), { sigil: index });
  }
  const notice = (game) => {
    if (game.result !== "victory" || !Frost.sigils[game.zone]) return "";
    const count = game.clears(game.zone);
    const rank = Frost.milestones.indexOf(count) + 1;
    if (!rank) return "";
    return (
      '<p class="mark-unlock" style="color:' +
      Frost.zones[game.zone].color +
      '">' +
      (rank === 1 ? "解锁战印" : "战印升阶") +
      " · " +
      Frost.sigils[game.zone].name +
      " Lv." +
      rank +
      "　回城后按 G 查看</p>"
    );
  };
  return { panel, notice };
})();

// Timed marks are visual only. The model owns the delay, proc and hit area.
FrostFX.mark = (() => {
  const { Strokes } = FrostFX;
  const { pi, tau, random, polar } = Art;
  const colors = [0x40ef93, 0xff982a, 0x60beff, 0x36fbd7];
  function stages(view, p, o, life, step) {
    o.position.set(p.x, 0.107, p.z);
    view.timed(o, life, (t) => step(o, t));
  }
  function ember(view, p) {
    const lines = new Strokes();
    for (let i = 0; i < 6; i++) {
      const a = (i * tau) / 6;
      lines.ring(
        p.r,
        [
          [-0.255, 0xff4f0c, 0.01],
          [-0.142, 0xff8215, 0.41],
          [-0.036, 0xffdd74, 0.83],
          [0.025, 0xffa335, 0.024],
        ],
        a + 0.067,
        0.816,
      );
      lines.ribbon(
        [
          [...polar(p.r * 0.91, a, 0.01), 0.093],
          [...polar(p.r * 0.61, a + 0.31, 0.027), 0.123],
          [...polar(p.r * 0.42, a + 0.27, 0.019), 0.004],
        ],
        0xff9413,
        0.64,
      );
    }
    stages(view, p, lines.mesh(), 0.9, (o, t) => {
      o.rotation.y = t * pi * 0.367;
      o.material.opacity = 0.43 + 0.56 * t;
      o.scale.setScalar(1 - 0.18 * Math.sin(t * pi));
    });
  }
  function burst(view, p) {
    const light = new Strokes(),
      chips = new Strokes(),
      rand = random(311 + p.index);
    const { r, index } = p,
      c = colors[index];
    const needles = index === 2,
      liquid = index === 3;
    light.ring(r, [
      [-r * 0.74, c, 0],
      [-0.62, c, 0.234],
      [-0.133, c, 0.482],
      [-0.037, 0xfff3de, 0.937],
      [0.129, c, 0.267],
      [0.277, c, 0],
    ]);
    const n = liquid ? 28 : needles ? 18 : 22;
    for (let j = 0; j < n; j++) {
      const a = (j * tau) / n,
        dist = r * (0.46 + 0.54 * rand());
      const peak = (0.38 + rand() * 0.926) * (liquid ? 1.75 : 1.538);
      const turn = index === 0 ? -0.18 : liquid ? 0.377 : index === 2 ? 0 : 0.061;
      const base = polar(dist * 0.82, a, 0.054),
        tip = polar(dist, a + turn, peak);
      const side = polar(dist * 0.79, a + 0.045, 0.088);
      const mid = polar(dist * 0.896, a + turn * 0.29, peak * 0.631);
      const other = polar(dist * 0.748, a - 0.063, 0.05);
      if (!liquid) {
        chips.triangle(other, tip, mid, c, 0.683);
        chips.triangle(mid, tip, side, 0xf6fff2, 0.873);
        chips.triangle(base, mid, side, c, 0.464);
        if (index === 0) {
          const away = polar(dist * 0.981, a + 0.11, peak * 0.923);
          chips.triangle(away, mid, polar(dist * 0.864, a + turn * 0.143, peak * 0.379), 0x98ff7e, 0.88);
        }
      }
      const ribbon = [];
      for (let i = 0; i < 7; i++) {
        const t = i / 6;
        const rad = dist * (0.284 + 0.716 * t);
        const y = 0.039 + peak * (liquid ? Math.sin(t * 3.03) : t * t * (needles ? 0.6 : 0.693));
        ribbon.push([
          ...polar(rad, a + t * turn, y),
          0.016 + Math.sin(pi * t) * (liquid ? 0.243 : needles ? 0.092 : 0.149),
        ]);
      }
      light.ribbon(ribbon, c, 0.655);
      if (needles && j % 3 === 0) {
        for (const sign of [-1, 1]) {
          const base = polar(0.32 * r, a, 0.016);
          light.ribbon(
            [
              [...base, 0.074],
              [...polar(0.557 * r, a + sign * 0.218, 0.09), 0.054],
              [...polar(0.596 * r, a + sign * 0.369, 0.17), 0.012],
            ],
            0xaef3ff,
            0.83,
          );
        }
      }
    }
    stages(view, p, light.mesh(), 0.628, (o, t) => {
      const k = 0.076 + 0.924 * (1 - (1 - t) ** 3);
      o.scale.set(k, Math.sin(Math.sqrt(t) * pi), k);
      o.rotation.y = t * (liquid ? 0.806 : needles ? 0 : -0.097);
      o.material.opacity = 1 - t * t;
    });
    if (!liquid)
      stages(view, p, chips.mesh(false), 0.74, (o, t) => {
        const k = 0.74 + 0.26 * Math.sin(t * pi * 0.71);
        o.scale.set(k, Math.sin(Math.sqrt(t) * pi), k);
        o.material.opacity = 1 - t * t;
      });
    view.sparks(p, c, liquid ? 54 : 34);
    view.text.push({
      x: p.x,
      z: p.z,
      t: 0,
      side: 44,
      crit: false,
      s: Frost.sigils[index].name,
      c: Frost.zones[index].color,
    });
  }
  return { burst, ember };
})();
