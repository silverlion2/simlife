"use strict";
// The granary is a window on tonight's ledger. No production, orders,
// meals or timers are advanced by seeing a shipment cross the square.
Art.breadline = (() => {
  const C = FrostCivic, O = FrostOrdinance;
  const { T, Form, tile, alloy, lit, pi } = Art;
  const { oak, pine, post, iron, bronze, trim, canvas } = Art.townKit;
  const { x, z } = C.granary;
  const { min, max, sin, cos } = Math;
  const both = [-1, 1];
  const scale = (t) => min(1, max(0, t));
  function smooth(t) {
    const u = scale(t);
    return u * u * (3 - 2 * u);
  }
  const routes = ["wheat", "bake", "food"];
  const colors = [0x97422d, 0x286468, 0xc88b31];
  // The old town pools production. Split the recorded batches between
  // active workplaces in the same priority order as the roster. Do not
  // count imports, South Quay bread or beer as a local bakery shift.
  function prepare(s, city, limit) {
    const c = s.civic, route = Frost.route(s);
    const { result, next } = C.outlook(s, route);
    const { oldTown, ledgers } = result.ledger;
    const homes = new Map(ledgers.map((h) => [h.site, h]));
    const sites = new Map(city.team.hands.map((slot) => [slot.b.site, slot]));
    let wheat = oldTown.wheat, batches = oldTown.milled / 2;
    let bonus = oldTown.baked - batches * 3;
    const deliveries = city.carriers.map((road) => {
      const work = sites.get(road.from);
      const kind = work?.b.type === 9 ? "bake" : road.kind;
      if (kind === "water") return { ...road, cargo: Art.traffic.waterLoad, aisle: true };
      if (!routes.includes(kind)) return road;
      const cargo = { kind, bread: 0, fish: 0, total: 0, need: 0 };
      if (kind === "food") {
        const house = homes.get(road.to);
        // A meal can include aid directly at the counter. Only the real
        // market share is freight, including on the next half-loaf day.
        cargo.bread = house.bread - (house.relief || 0);
        cargo.fish = house.fish;
        cargo.need = house.need;
        cargo.total = cargo.bread + cargo.fish;
      } else if (kind === "bake") {
        const load = min(work.load, batches);
        cargo.total = cargo.bread = load * 3 + bonus;
        batches -= load;
        bonus = 0;
      } else {
        cargo.total = min(wheat, work.load * C.harvest[C.season(c)]);
        wheat -= cargo.total;
      }
      return { ...road, cargo, aisle: true };
    });
    // Leave the first visit to each trade in its original street order.
    // Four carts on software GL still show the chain from grain to table.
    const first = new Set();
    for (const k of [...routes, "water"]) {
      const route = deliveries.find((r) => (r.cargo?.kind || r.kind) === k);
      if (route) first.add(route);
    }
    for (const d of deliveries) if (first.size < limit) first.add(d);
    const carts = deliveries.filter((r) => first.has(r));
    const served = ledgers.reduce((n, h) => n + h.food, 0);
    const need = ledgers.reduce((n, h) => n + h.need, 0);
    const cut = ledgers.filter((h) => !city.service.market[h.site]).length;
    const half = c.edict?.half;
    const stock = [c.goods[0], c.goods[1] + (half === 1 ? 0.5 : 0), c.goods[6] + (half === 2 ? 0.5 : 0)];
    const ration = c.edict?.ration ?? 1, tap = c.edict?.brew || 0;
    const meals = ledgers.map(({ site, bread, fish, food, need }) => ({
      site, bread, fish, food, need, recipe: bread + "+" + fish,
    }));
    const line = meals.map((m) => m.site + ":" + m.recipe + ":" + m.need).join(",");
    const meal = ledgers.find((h) => h.food);
    const dish = meal ? (meal.fish > meal.bread ? 6 : 1) : 0;
    const short = need - served;
    const receipt = next.civic.edict?.last;
    const stack = stock.map((n) => !n ? 0 : n < 2 ? 1 : n < 6 ? 2 : 3);
    const stamp = [ration, ...stack, dish, +!!short, +!!tap, +!!receipt?.served].join("");
    const closing = Art.dole?.closing(s);
    const snapshot = stamp + "/" + line + "/" + (closing?.key || "") + "/" + carts.map(({ cargo: a }) =>
      a?.kind ? a.kind + a.total + ":" + a.fish : "").join("/");
    return {
      meals, serving: meals[0], half, carts, served, need, short, cut, stock, stack, dish, ration, tap, receipt, stamp, snapshot,
      day: c.day, tick: c.tick, route, goods: c.goods.slice(), closing, comfort: c.comfort,
      order: s.company?.itinerary, edict: c.edict, policy: O.policy(s), festival: c.festival,
    };
  }
  // Only compare cheap dirty fields between visits. A change of town,
  // work priorities or roads already calls the shared refresh function.
  function changed(s, last) {
    const c = s.civic;
    if (!c.open) return false;
    const o = c.edict;
    if (!last || c.comfort !== last.comfort || o?.half !== last.half || c.day !== last.day || c.tick !== last.tick || Frost.route(s) !== last.route ||
        s.company?.itinerary !== last.order || o !== last.edict || c.tax !== last.policy.tax ||
        (o && (o.menu !== last.policy.menu || o.tap !== last.policy.tap ||
          o.watch !== last.policy.watch || o.ration !== last.policy.ration || (o.joint ?? 0) !== last.policy.joint ||
          (o.quay ?? 0) !== (last.policy.quay ?? 0))) ||
        c.festival !== last.festival || Art.dole?.changed(s, last.closing)) return true;
    for (let i = 0; i < c.goods.length; i++) if (c.goods[i] !== last.goods[i]) return true;
    return false;
  }
  function describe(report) {
    const warning = report.cut ? "断路 " + report.cut + " 户" :
      report.short ? "缺 " + report.short + " 份" : report.need ? "粮足" : "待开宅";
    const m = report.serving;
    const label = "广场粮摊 · " + O.rations[report.ration] + " · " + warning +
      (m ? " · " + C.key(m.site) + " 拟配 " + m.food + "/" + m.need : "");
    const detail = "架上 麦 " + report.stock[0] + " · 面包 " + report.stock[1] + " · 鱼 " + report.stock[2] +
      "　今夜 " + report.served + "/" + report.need;
    return [label, detail, "治城令"];
  }
  function ticket(delivery) {
    const a = delivery.cargo;
    const path = C.key(delivery.from) + " → " + C.key(delivery.to);
    if (a.kind === "wheat") return ["麦车 · 今夜收麦 " + a.total + " 袋", path, "查路线"];
    if (a.kind === "bake") return ["面包车 · 今夜出炉 " + a.total + " 份", path, "查路线"];
    const load = [a.bread && "面包 " + a.bread, a.fish && "鲜鱼 " + a.fish].filter(Boolean).join(" · ");
    const gap = a.total < a.need ? " · 缺 " + (a.need - a.total) : "";
    return ["入户 · " + (load || "空车") + gap, "今夜 " + path, "查民情"];
  }
  const leather = Art.hide(0x7b4a2e);
  const flax = Art.pelt(0xd5b685);
  const dark = tile(0, 0x503429), sea = tile(0, 0x29676a);
  const gold = alloy(0xe8bf70), grain = 0xeab153;
  const tent = canvas(0x21494c), wax = canvas(0xf2cc91);
  function mount(parent, form, name, a = 0, b = 0, c = 0) {
    const joint = form.bake();
    joint.name = name;
    joint.position.set(a, b, c);
    parent.add(joint);
    return joint;
  }
  function sheaf(f, a, b, c, lean = 0) {
    const at = (r, h) => [a + r * cos(lean) + h * sin(lean), b - r * sin(lean) + h * cos(lean), c];
    f.beam(trim, at(0, -0.082), at(0, 0.124), 0.014);
    for (let i = 0; i < 6; i++) {
      const h = 0.017 * i, d = i % 2 ? -1 : 1;
      f.rock(gold, ...at(d * 0.021, h), 0.026, 0.059, 0.021, 0, 0, -lean - d * 0.738);
      f.beam(trim, at(d * 0.035, h + 0.012), at(d * 0.051, h + 0.072), 0.005);
    }
  }
  function cabinet() {
    const f = new Form();
    // Cross-braced elm joinery, striped sailcloth and an oil lamp hung
    // below the drip rail. Leave a clear gap beneath for the cellar bins.
    for (const d of both) {
      const x = d * 0.909;
      f.box(post, x, 1.205, -0.466, 0.118, 2.41, 0.134);
      f.box(oak, x, 0.438, 0.37, 0.103, 0.851, 0.111);
      f.box(dark, x, 0.161, -0.054, 0.142, 0.192, 1.035);
      for (const z of [-0.466, 0.37]) f.box(iron, x, 0.076, z, 0.144, 0.098, 0.15);
      f.beam(post, [x, 1.25, -0.477], [x, 2.109, 0.404], 0.103);
      f.beam(bronze, [x, 1.183, -0.476], [x, 2.147, 0.504], 0.031);
      f.box(oak, x, 2.149, -0.056, 0.076, 0.117, 1.267);
      for (const y of [0.695, 1.216, 2.132, 2.356]) f.box(trim, x, y, -0.466, 0.137, 0.053, 0.154);
      f.rod(bronze, x, 2.458, -0.462, 0.126, 0.301, 0.126);
      f.tip(gold, x, 2.685, -0.462, 0.125, 0.174, 0.125);
      f.box(sea, d * 0.728, 0.461, 0.402, 0.271, 0.563, 0.044);
      f.box(post, d * 0.524, 0.465, 0.39, 0.138, 0.578, 0.052);
      f.beam(iron, [d * 0.94, 0.665, 0.445], [d * 0.653, 0.373, 0.445], 0.04);
      for (let k = 0; k < 3; k++)
        f.rock(trim, d * (0.699 + 0.111 * k), 0.424 + 0.106 * k, 0.468, 0.036, 0.044, 0.021);
    }
    for (let i = 0; i < 3; i++) f.box(oak, 0, 0.173, 0.138 + 0.161 * i, 1.811, 0.054, 0.158);
    f.box(dark, 0, 0.441, -0.016, 1.811, 0.513, 0.031);
    f.box(dark, 0, 0.738, 0.213, 1.916, 0.116, 0.536);
    for (let i = 0; i < 4; i++) f.box(i === 2 ? oak : pine, 0, 0.816, i * 0.138, 2.017, 0.067, 0.135);
    f.box(bronze, 0, 0.788, 0.484, 2.033, 0.027, 0.026);
    f.box(dark, 0, 2.437, -0.474, 2.055, 0.092, 0.134);
    f.box(post, 0, 2.151, 0.519, 2.226, 0.083, 0.086);
    f.box(trim, 0, 2.117, 0.569, 2.185, 0.021, 0.026);
    const point = (u, v) => [
      1.132 * u,
      2.512 - v * 0.267 - 0.057 * sin(pi * v) - 0.047 * (1 - u * u) + 0.007 * cos(29 * u),
      -0.703 + v * 1.317,
    ];
    for (let i = 0; i < 11; i++) {
      const a = (i - 5.5) / 5.5, b = (i - 4.5) / 5.5;
      const cloth = i % 4 === 1 ? wax : i % 2 ? canvas(0xb45839) : tent;
      for (let j = 0; j < 5; j++) {
        const u = j / 5, v = u + 0.2;
        const leaf = [point(a, u), point(a, v), point(b, v), point(b, u)];
        f.face(cloth, leaf);
        f.face(cloth, leaf.reverse());
        f.beam(wax, point(a, u), point(a, v), 0.007);
      }
      const p = point(a, 1), q = point(b, 1);
      const tab = (k) => [p[0] + k * (q[0] - p[0]), p[1] - 0.08 - 0.061 * sin(k * pi), 0.63];
      f.face(cloth, [p, tab(0), tab(0.5), q]);
      f.face(cloth, [tab(0.5), tab(1), q]);
      f.beam(trim, tab(0), tab(0.5), 0.009);
      f.beam(trim, tab(1), tab(0.5), 0.009);
    }
    for (const d of both) {
      const x = 0.911 * d;
      f.beam(iron, [x, 2.17, 0.494], [x, 1.913, 0.494], 0.021);
      f.hoop(bronze, x, 1.896, 0.494, 0.049, 0.012, 0, 0, 0, 9);
      Art.townKit.lamp(f, x, 1.709, 0.494, 0.559);
    }
    return Art.patina.bake(f);
  }
  function sack(f, x, z, size, open) {
    const y = 0.023;
    f.turn(flax, x, y, z, [[0, 0.134], [0.082, 0.151], [size * 0.748, 0.138],
      [size, open ? 0.127 : 0.046], [size + 0.045, open ? 0.121 : 0.063], [size + 0.031, 0]], 0.836, 9);
    for (const d of both) {
      const a = (h, w) => [x + d * w * 0.573, y + h, z + w * 0.682, 0.006];
      f.sweep(d > 0 ? 0x855731 : 0xf9dca4, [a(0.018, 0.14), a(0.082, 0.152), a(size * 0.748, 0.139),
        a(size, open ? 0.128 : 0.051)], 4);
      f.beam(leather, [x, y + size, z + 0.016], [x + 0.029 * d, y + size * 0.701, z + 0.141], 0.012);
    }
    f.rod(leather, x, size + 0.019, z, open ? 0.266 : 0.128, 0.026, open ? 0.261 : 0.115);
    if (!open) return;
    f.rock(grain, x, size + 0.087, z, 0.214, 0.071, 0.177);
    for (let i = 0; i < 11; i++) {
      const a = i * 1.79, r = 0.019 + 0.069 * i / 11;
      f.rock(0xf3c788, x + cos(a) * r, size + 0.122 - r * 0.174, z + sin(a) * r, 0.018, 0.018, 0.031, 0, a);
    }
    for (let i = -1; i <= 1; i++) sheaf(f, x + i * 0.04, size + 0.181, z + i * 0.031, i * 0.43);
  }
  function ale(f, pouring) {
    f.turn(oak, -0.69, 0.016, 0.658,
      [[0, 0.172], [0.053, 0.188], [0.27, 0.223], [0.5, 0.191], [0.533, 0.174], [0.526, 0]], 1, 12);
    for (const h of [0.071, 0.14, 0.443, 0.519]) {
      const w = h < 0.09 || h > 0.49 ? 0.39 : 0.417;
      f.rod(iron, -0.69, h, 0.658, w, 0.032, w);
    }
    f.rod(bronze, -0.69, 0.357, 0.866, 0.083, 0.131, 0.073, pi / 2);
    f.rod(trim, -0.69, 0.397, 0.921, 0.027, 0.146, 0.034);
    if (!pouring) return;
    f.turn(trim, -0.693, 0.551, 0.675, [[0, 0.083], [0.041, 0.095], [0.152, 0.081], [0.164, 0.084], [0.158, 0]], 1, 9);
    f.hoop(bronze, -0.613, 0.625, 0.675, 0.061, 0.017);
    f.rock(0xffe6b3, -0.693, 0.718, 0.675, 0.169, 0.057, 0.169);
  }
  function goods(report) {
    const f = new Form();
    const [grain, bread, fish] = report.stack;
    if (grain) sack(f, 0.685, 0.578, 0.435, true);
    if (grain > 1) sack(f, 0.918, 0.709, 0.279, false);
    if (grain > 2) sack(f, 0.466, 0.733, 0.326, false);
    if (report.tap || report.receipt?.served) ale(f, report.receipt?.served);
    // Each tassel is a half ration. An additional red board warns of a
    // short route even when there is still an unsold meal in the pantry.
    const count = [1, 2, 4][report.ration];
    for (let i = 0; i < count; i++) {
      const x = (i - (count - 1) / 2) * 0.193;
      f.box(canvas(colors[report.ration]), x, 0.538, 0.459, 0.187, 0.281, 0.034);
      f.face(canvas(colors[report.ration]), [[x - 0.093, 0.407, 0.467], [x, 0.319, 0.501], [x + 0.093, 0.407, 0.467]]);
      sheaf(f, x, 0.515, 0.481);
      f.hoop(gold, x, 0.681, 0.489, 0.025, 0.008, 0, 0, 0, 8);
    }
    const warning = report.short > 0;
    const ink = warning ? 0x9f3023 : colors[report.ration];
    f.box(dark, 0, 2.174, 0.651, 0.424, 0.361, 0.079, 0, 0, pi * 0.25);
    f.box(Art.lacquer(ink), 0, 2.174, 0.691, 0.365, 0.343, 0.039, 0, 0, pi * 0.25);
    for (const d of both) {
      f.beam(trim, [0, 2.42, 0.715], [0.25 * d, 2.18, 0.715], 0.023);
      f.beam(trim, [0, 1.934, 0.715], [0.25 * d, 2.18, 0.715], 0.023);
      if (warning) f.beam(lit(0xffcc87), [-0.104 * d, 2.279, 0.723], [0.104 * d, 2.067, 0.723], 0.036);
      else sheaf(f, 0.044 * d, 2.139, 0.731, 0.447 * d);
    }
    const g = Art.patina.bake(f);
    g.name = "粮摊货架";
    for (const d of both) {
      const tray = Art.traffic.pantry(d === 1, d === 1 ? bread : fish);
      tray.scale.setScalar(0.738);
      tray.position.set(0.613 * d, 0.528, 0.188);
      tray.rotation.y = d * 1.233;
      g.add(tray);
    }
    return g;
  }
  // Axes are tray-local. The sawn ends point towards the visitor on
  // the right of the counter. A split portion keeps the original radius.
  function loaf(f, x, y, z, half) {
    const at = (u) => x + u + (half ? 0.069 : 0);
    const profile = [[-0.143, 0], [-0.131, 0.032], [-0.088, 0.051], [-0.031, 0.059], [0, 0.06]];
    if (!half) profile.push([0.031, 0.059], [0.088, 0.051], [0.131, 0.032], [0.143, 0]);
    else profile.push([0.001, 0]);
    f.turn(tile(2, 0xd78b34), at(0), y, z, profile, 0.934, 14, 0, 0, -pi / 2);
    if (half) {
      f.turn(tile(2, 0xffdb91), at(0), y, z, [[0.001, 0.053], [0.003, 0]], 0.934, 14, 0, 0, -pi / 2);
      for (let j = 0; j < 9; j++) {
        const r = 0.013 + (j % 4) * 0.009;
        f.rock(0x986132, at(0.003), y + sin(j * 2.324) * r, z + cos(j * 2.324) * r, 0.003, 0.006, 0.006);
      }
    }
    for (const u of half ? [-0.081, -0.031] : [-0.079, -0.024, 0.031, 0.086]) {
      function cut(k, edge) {
        const p = u + k * 0.01 + edge * (0.01 - 0.0014 * k * k);
        return [at(p), y + 0.0618 - 1.24 * p * p - k * k * 0.004, z + k * 0.018];
      }
      for (let k = -2; k < 2; k++) {
        f.face(0xffdea2, [cut(k, -1), cut(k + 1, -1), cut(k + 1, 1), cut(k, 1)]);
        f.beam(0x92451b, cut(k, 1.28), cut(k + 1, 1.28), 0.0039);
      }
    }
  }
  function herring(f, x, y, z, half) {
    const at = (u) => x + u + (half ? 0.073 : 0);
    const back = alloy(0x203f59), belly = tile(0, 0x88b8c4);
    const profile = [[-0.149, 0], [-0.132, 0.023], [-0.096, 0.04], [-0.042, 0.052], [0, 0.049]];
    if (half) profile.push([0.001, 0]);
    else profile.push([0.052, 0.035], [0.111, 0.013], [0.135, 0.009], [0.14, 0]);
    f.turn(belly, at(0), y, z, profile, 1.073, 12, 0, 0, -pi / 2);
    if (half) {
      f.turn(0xe88958, at(0), y, z, [[0.001, 0.044], [0.003, 0]], 1.073, 12, 0, 0, -pi / 2);
      f.rock(0xffdea2, at(0.004), y, z, 0.008, 0.018, 0.018);
    } else {
      for (const d of both) {
        const fin = [[x + 0.106, y, z], [x + 0.171, y + 0.027, z + d * 0.053], [x + 0.156, y, z]];
        f.face(back, d > 0 ? fin : fin.reverse());
      }
    }
    const ridge = [[at(-0.122), y + 0.018, z, 0.009], [at(-0.081), y + 0.035, z, 0.015],
      [at(-0.044), y + 0.042, z, 0.017], [at(0), y + 0.041, z, 0.015]];
    if (!half) ridge.push([x + 0.052, y + 0.027, z, 0.012], [x + 0.127, y + 0.002, z, 0.008]);
    f.sweep(back, ridge, 7);
    for (const d of both) {
      f.rock(gold, at(-0.115), y + 0.017, z + d * 0.024, 0.021, 0.019, 0.017);
      f.rock(iron, at(-0.116), y + 0.02, z + d * 0.03, 0.013, 0.014, 0.012);
      f.beam(back, [at(-0.087), y, z + d * 0.047], [at(-0.098), y + 0.033, z + d * 0.024], 0.005);
      for (let i = 0; i < 5; i++) {
        f.beam(0x6e98a4, [at(-0.068 + i * 0.013), y + 0.031, z + d * 0.037],
          [at(-0.06 + i * 0.013), y + 0.021, z + d * 0.049], 0.003);
      }
    }
  }
  function packet(stand, bread, fish) {
    const f = new Form();
    f.turn(Art.pelt(0xb4834a), 0, -0.028, 0, [[0, 0.109], [0.052, 0.159], [0.063, 0.168],
      [0.072, 0.157], [0.053, 0.112], [0.041, 0]], 0.883, 16);
    for (const d of both) {
      f.rock(leather, d * 0.163, 0.004, 0, 0.062, 0.042, 0.109);
      f.rod(gold, d * 0.173, 0.023, 0, 0.013, 0.009, 0.013);
    }
    for (let i = 0; i < 28; i++) {
      const at = (k) => [0.165 * cos(k * pi / 14), 0.035 + 0.005 * (-1) ** k, 0.145 * sin(k * pi / 14)];
      f.beam(i % 2 ? flax : leather, at(i), at(i + 1), 0.009);
    }
    const rows = Math.ceil(bread + fish);
    function piece(shape, row, half, x) {
      const single = rows % 2 && row === rows - 1;
      const back = !(row % 2) && !single;
      const z = single ? 0 : back ? -0.054 : 0.055;
      const y = 0.082 + Math.floor(row / 2) * 0.103 + (back ? 0.022 : 0);
      shape(f, x + (back ? 0.011 : single ? 0 : -0.012), y, z, half);
    }
    let row = 0;
    for (const [shape, count] of [[loaf, bread], [herring, fish]])
      for (let j = 1; j <= count; j++) piece(shape, row++, false, 0);
    const pair = bread % 1 && fish % 1;
    if (bread % 1) piece(loaf, row, true, pair ? -0.076 : 0);
    if (fish % 1) piece(herring, row, true, pair ? 0.076 : 0);
    const dish = mount(stand, f, "入户口粮");
    dish.userData.meal = { bread, fish, food: bread + fish };
    return dish;
  }
  // Solve each pair of existing sleeves in coat space, keeping the
  // elbows low and the fingers on opposite sides of the platter. The
  // tray and both pairs of wrists follow the same handover clock.
  function hands(person, receive) {
    const V = T.Vector3, inverse = new T.Matrix4();
    const axis = new V(), bend = new V(), aim = new V(), end = new V(), delta = new V();
    const tangent = new V(), q = new T.Quaternion(), rotation = new T.Quaternion();
    const reach = { plate: null, grip: 0, bow: 0, shake: 0, listen: 0, empty: 0 };
    const palm = new V(0, -1, 0), elbow = new V();
    person.userData.serve = (arms, body, head) => {
      head.rotation.x += 0.211 * reach.bow;
      head.rotation.y += reach.shake;
      head.rotation.z += reach.listen;
      const brows = person.userData.expression.brows;
      brows.position.y += (receive ? -0.0031 : 0.0046) * reach.empty;
      brows.rotation.z += 0.049 * reach.listen;
      if (!reach.grip) return;
      person.updateMatrix();
      body.parent.updateMatrix();
      body.updateMatrix();
      inverse.copy(person.matrix).multiply(body.parent.matrix).multiply(body.matrix).invert();
      for (let i = 0; i < 2; i++) {
        const d = i ? 1 : -1;
        const { arm, hand } = arms[i];
        const direction = receive ? -1 : 1;
        const target = reach.plate;
        end.set(target.x + d * (0.151 + reach.empty * 0.117) * direction, target.y - 0.021,
          target.z - 0.083 * direction).applyMatrix4(inverse);
        axis.subVectors(end, arm.position);
        const a = hand.position.length(), b = 0.327, span = max(0.05, axis.length());
        axis.multiplyScalar(1 / span);
        const offset = min(a, (span * span + a * a - b * b) / (2 * span));
        bend.set(d * 0.49, -1, -0.08);
        bend.addScaledVector(axis, -bend.dot(axis)).normalize();
        aim.copy(axis).multiplyScalar(offset).addScaledVector(bend, Math.sqrt(max(0, a * a - offset * offset)));
        q.setFromUnitVectors(elbow.copy(hand.position).normalize(), aim.normalize());
        arm.quaternion.slerp(q, reach.grip);
        delta.copy(hand.position).applyQuaternion(q);
        tangent.subVectors(end, arm.position).sub(delta).normalize();
        rotation.setFromUnitVectors(palm, tangent);
        rotation.premultiply(q.invert());
        hand.quaternion.slerp(rotation, reach.grip);
        if (reach.empty) hand.rotateY(d * reach.empty * (receive ? 1.164 : -0.794));
      }
    };
    return reach;
  }
  // The parcel goes into a leather-lined pocket on the actual belt.
  // Keep it in front of the skirt and clear of the two glass phials.
  function provisionBag(person) {
    const f = new Form(), leather = Art.hide(0x4e2b1d);
    f.turn(canvas(0x5f6340), 0, 0, 0, [[0.708, 0], [0.718, 0.113], [0.768, 0.154],
      [0.855, 0.161], [0.928, 0.149], [0.943, 0.163], [0.946, 0.148],
      [0.921, 0.138], [0.768, 0.131], [0.737, 0]], 0.546, 14);
    f.turn(leather, 0, 0, 0, [[0.91, 0.153], [0.936, 0.167], [0.948, 0.165],
      [0.95, 0.149], [0.942, 0.145]], 0.554, 14);
    for (const d of both) {
      const x = d * 0.097;
      f.sweep(leather, [[x, 0.889, -0.121, 0.016], [x, 0.97, -0.116, 0.017],
        [x, 0.963, -0.071, 0.017], [x, 0.917, -0.056, 0.014]], 6);
      f.rock(gold, x, 0.928, 0.071, 0.018, 0.021, 0.015);
    }
    f.box(leather, 0, 0.851, 0.087, 0.084, 0.078, 0.013, 0, 0, pi / 4);
    f.rock(gold, 0, 0.851, 0.094, 0.037, 0.038, 0.013);
    mount(person.userData.coat, f, "束口粮袋", 0, 0, 0.235);
  }
  function stallholders(stand, close) {
    const clerk = Art.neighbor(1, [
      Art.complexion(0xb97247), 0x31231f, 0x835334, 0x1e5b57, 0xd39e52, 0x452d1f, 0x392517, 0.976, 0.971,
    ], close, close);
    const resident = Art.neighbor(2, [
      Art.complexion(0xd79864), 0x562611, 0xa88661, 0x6a382a, 0xcca254, 0x38221a, 0x54352b, 0.951, 0.989,
    ], close, close);
    clerk.name = "司粮员";
    resident.name = "领粮人";
    provisionBag(resident);
    const give = hands(clerk, false), civil = hands(resident, true);
    stand.add(clerk, resident);
    clerk.position.set(0.106, 0.01, -0.241);
    clerk.rotation.y = -0.253;
    resident.rotation.y = pi - 0.343;
    let watch, enlist, mate;
    const ask = new T.Vector3(), reply = new T.Vector3();
    let last = -1, lastPlate, lastMove;
    const hide = () => {
      clerk.visible = resident.visible = false;
      if (watch) watch.visible = false;
      if (mate) mate.visible = false;
      last = -1;
    };
    const pose = (time, visitor, plate, hero, service, serving) => {
      const target = visitor ?? hero;
      const far = !visitor || Math.hypot(visitor.x - x, visitor.z - z) > 7.1;
      const move = service?.move || 0;
      if (far && lastPlate === plate && lastMove === move && time > last &&
          time - last < (Art.software ? 0.095 : 0.041)) return;
      last = time;
      lastPlate = plate;
      lastMove = move;
      if (service?.guard && !watch) {
        watch = Art.neighbor(3, [
          Art.complexion(0xb57653), 0x362419, 0x876647, 0x214c61, 0xdebc65, 0x353031, 0x44392c, 0.991, 0.972,
        ], close, close);
        watch.name = "当值闸卫";
        watch.rotation.y = resident.rotation.y;
        enlist = hands(watch, true);
        stand.add(watch);
      }
      if (close && service?.guard && service.role != null) Art.dole.kit(watch, service.role);
      const local = service?.guard ? watch : resident;
      const take = service?.guard ? enlist : civil;
      resident.visible = false;
      if (watch) watch.visible = false;
      if (mate) mate.visible = false;
      clerk.visible = true;
      const t = service?.t ?? (time + 1.41) % 7.41;
      const counter = smooth(t / 1.591) - smooth((t - 4.083) / 1.783);
      const step = sin(pi * counter);
      // Step in far enough to receive the far handle without stretching
      // an elbow through the last few centimetres of a transfer.
      const reach = 0.058 * counter;
      local.position.set(-0.763 + 0.411 * counter + 0.39 * reach, 0.011, 1.819 - 0.916 * counter - reach);
      const near = Math.hypot(x + local.position.x - target.x, z + local.position.z - target.z) < 0.521;
      const passing = move && !plate;
      // A signed zero on an open route brings a petitioner, never a
      // paid receiver. A closed route has no such visit to replay.
      const seeking = service?.bill && !plate && service.bill.market;
      const waiting = (!!serving?.need || passing || seeking ||
        (!service?.bill && !visitor?.granary && service?.out)) && !plate;
      local.visible = (!!plate || waiting) && !near;
      if (move !== (resident.userData.movement || 0)) {
        Art.dole.bundle(resident, move);
        resident.userData.movement = move;
      }
      resident.name = passing ? "迁居者" : seeking ? "问粮人" : "领粮人";
      const handing = local.visible && !!plate;
      const lift = smooth((t - 1.081) / 0.716);
      const pass = smooth((t - 1.521) / 0.918);
      const carry = smooth((t - 2.993) / 1.012);
      const stow = smooth((t - 5.904) / 0.673);
      const pack = plate?.userData.meal && !service?.guard;
      const leaving = smooth((t - 3.537) / 1.021) * (1 - smooth((t - 6.383) / 0.817));
      const glance = move ? leaving * (move > 0 ? 0.931 : -1.152) : 0;
      local.rotation.y = pi - 0.343 + glance * (handing ? 0.087 : 0.292);
      const pickup = smooth((t - 0.173) / 0.862);
      const recipient = smooth((t - 1.867) / 0.672);
      give.bow = plate ? pickup * (1 - carry) : 0;
      take.bow = counter + stow * (1 - counter);
      give.grip = handing ? pickup * (1 - smooth((t - 2.581) / 0.512)) : 0;
      take.grip = handing ? recipient * (1 - (pack ? smooth((stow - 0.28) / 0.629) : stow)) : 0;
      const account = serving || service?.bill;
      const unfilled = account && account.food < account.need;
      const feeling = service?.feeling || 0;
      const pause = smooth((t - 1.576) / 0.631) * (1 - smooth((t - 3.448) / 0.552));
      const refusing = waiting || service?.out;
      give.empty = refusing ? pause : 0;
      take.empty = waiting && local.visible ? pause : 0;
      give.shake = refusing ? 0.305 * sin((t - 1.72) * 6.16) * pause : 0;
      give.listen = refusing ? 0.102 * pause : 0;
      take.shake = (unfilled || feeling < 0) ? 0.178 * sin((t - 2.61) * 2.633) * pause : 0;
      take.listen = (unfilled || feeling < 0 ? -0.151 : 0.057 * feeling) * pause;
      if (refusing) {
        give.bow = 0.762 * pause;
        give.grip = pause;
        give.plate = reply.set(0.076, 1.252 + 0.048 * sin(t * 5.4), 0.228);
      }
      if (waiting && local.visible) {
        // Ask with two empty palms. The clerk opens both hands in reply.
        take.grip = smooth((t - 0.985) / 0.788) * (1 - smooth((t - 2.922) / 0.697));
        take.plate = ask.set(-0.209, 1.173 - 0.089 * sin(t * 3.4), 0.451);
        take.bow = 1.104 * pause + 0.721 * step;
      } else if (feeling > 0) take.bow += 0.734 * pause * sin(t * 6.23);
      if (plate) {
        plate.visible = !near && t <= 6.572;
        const away = carry * (1 - counter);
        plate.position.set(0.053 - 0.158 * pass - 0.112 * carry - 0.411 * away,
          0.883 + 0.263 * lift - 0.07 * carry - 0.126 * stow,
          0.138 + 0.182 * pass + 0.228 * carry + 0.916 * away + 0.13 * stow);
        let fold = stow;
        if (pack && stow) {
          // Bring the handles above the mouth before tucking the packet
          // inside. Release both wrists at the rim, not under the belt.
          const turn = smooth(stow / 0.715);
          const yaw = local.rotation.y;
          plate.position.x += (local.position.x + 0.217 * sin(yaw) - plate.position.x) * turn;
          plate.position.z += (local.position.z + 0.217 * cos(yaw) - plate.position.z) * turn;
          plate.position.y = 1.076 - 0.314 * stow;
          fold = smooth((stow - 0.219) / 0.833);
        }
        plate.scale.setScalar(max(0.001, (1 - fold) * smooth(t * 2.121)));
        give.plate = plate.position;
        take.plate = pack && stow ? ask.set(plate.position.x, max(0.952, plate.position.y), plate.position.z) : plate.position;
      }
      clerk.userData.stride(time, 0, 0, -0.253 * counter,
        !handing ? 0.478 * give.bow : 0, 0.291 * give.grip);
      // The first two guards share one paid ration. Never spawn their
      // partner during training, in the island overview or after leave.
      if (close && local.visible && service?.mate != null) {
        if (!mate) {
          mate = Art.neighbor(3, [
            Art.complexion(0xc08769), 0x6f331d, 0xb37e3a, 0x672d24, 0xd6aa54, 0x413a32, 0x433327, 0.947, 0.977,
          ]);
          mate.name = "闸卫同袍";
          mate.rotation.y = pi - 0.812;
          stand.add(mate);
        }
        Art.dole.kit(mate, service.mate);
        mate.visible = true;
        const follow = smooth((t - 0.411) / 1.391) - smooth((t - 4.493) / 1.782);
        mate.position.set(-1.644 + 0.498 * follow, 0.011, 1.807 - 0.593 * follow);
        mate.userData.stride(time, follow * 6.37, 0.711 * sin(pi * follow), 0.119 * counter, 0, 0.64 * follow);
      }
      if (local.visible) {
        local.userData.stride(time, 1.571 + counter * 7.042, step * 0.786, -0.073 + glance,
          0, handing ? 0.239 * take.grip : 0.702 * counter + 0.376 * leaving);
      }
    };
    return { hide, pose };
  }
  function make(game) {
    const stand = new T.Group();
    stand.position.set(x, 0, z);
    stand.name = "广场粮摊";
    stand.add(cabinet(), Art.shadow(3.414, 2.939, 0.881));
    let stamp, rack, plate, report;
    const packets = new Map();
    function choose(meal) {
      const key = meal?.recipe;
      if (meal?.food && !packets.has(key)) packets.set(key, packet(stand, meal.bread, meal.fish));
      const target = packets.get(key);
      if (target !== plate) {
        if (plate) {
          plate.visible = false;
          plate.name = "待取口粮";
        }
        plate = target;
        if (plate) plate.name = "入户口粮";
      }
      if (plate) plate.userData.site = meal.site;
      return plate;
    }
    const street = stallholders(stand, false);
    const station = Art.dole?.make(stand, packet);
    let study = null;
    // Higher detail is paid for only once, on an intentional close
    // visit. Carts, overview and adjacent doorways use the street rig.
    stand.userData.walk = (t, visitor) => {
      const close = visitor && !visitor.inspect && !visitor.visiting &&
        (visitor.granary || ((!visitor.pace || study) && Math.hypot(visitor.x - x, visitor.z - z) < 3.715));
      if (close && !study) study = stallholders(stand, true);
      if (study) (close ? street : study).hide();
      const meals = report?.meals;
      const meal = meals?.length ? meals[Math.floor((t + 1.41) / 7.41) % meals.length] : null;
      if (report) report.serving = meal;
      const tray = choose(meal), service = station?.frame(t, visitor, tray);
      (close ? study : street).pose(t, visitor, service ? service.plate : tray, game.h, service,
        !service || service.forecast ? meal : null);
    };
    stand.userData.restock = (next) => {
      report = next;
      for (const [recipe, meal] of packets) if (!report.meals.some((m) => m.recipe === recipe)) {
        Art.release(meal);
        packets.delete(recipe);
      }
      choose(report.serving);
      // The oblique software panorama includes the stationary traffic.
      // Give it a new key only on a visible change of carts or shelves.
      station?.restock(report.closing);
      stand.userData.route = "granary/" + report.snapshot;
      if (report.stamp === stamp) return;
      if (rack) Art.release(rack);
      rack = goods(report);
      stand.add(rack);
      stamp = report.stamp;
    };
    return stand;
  }
  return { prepare, changed, describe, ticket, make, routes };
})();
