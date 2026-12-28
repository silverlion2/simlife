"use strict";
// Re-enact the last signed docket at the granary. The street must never
// take inventory or advance a second day to make an animation happen.
Art.dole = (() => {
  const { Form, alloy, pi } = Art;
  const O = FrostOrdinance;
  const next = ["看麦酒", "看军衣", "看军饷", "回今夜"];
  const day = (s) => s.civic.edict?.last ?? null;
  const gate = (s, i) => s.bastion?.muster?.order[i];
  const detail = (p) => ["西闸", "中闸", "东闸"][p.lane] + FrostGatewatch.roles[p.role].name;
  function reassigned(s, post) {
    return !!post && (post.id !== gate(s, post.priority) || post.role !== s.bastion.muster.roles[post.id]);
  }
  const rate = (n) => n < 1 ? 0 : n < 2 ? 1 : 2;
  // Old dockets have only a pair of totals. Re-enact the totals and
  // never infer a historical address from whichever homes exist today.
  function aggregate(food, houses) {
    let bread = Math.max(0, food[0] * 2), fish = Math.max(0, food[1] * 2);
    const trays = [];
    // A four-portion address takes at most two aggregate platters. Bound
    // even legacy saves whose civil fields have inventory-sized limits.
    while (bread + fish > 0 && trays.length < 2 * houses) {
      const b = Math.min(bread, Math.max(2, 4 - fish)), f = Math.min(fish, 4 - b);
      trays.push("table" + b + f);
      bread -= b;
      fish -= f;
    }
    return trays;
  }
  function visitLine(p, i, r, census) {
    const address = FrostCivic.key(p.site) + (r.houses > 1 ? " " + (i + 1) + "/" + r.houses : "");
    const title = "上夜交班 · " + address + " · " + O.rations[r.ration] + " · " + census;
    const meal = "面包 " + p.bread + " · 鲜鱼 " + p.fish + "　实领 " + p.food + "/" + p.need;
    const missing = p.need - p.food;
    const gap = !p.market ? "断路 · B 修通市集" : missing ? "缺粮 " + missing + " 份 · O 港口贸易补粮" : "";
    const issue = [p.dry ? "缺水" : "", gap].filter(Boolean).join(" · ");
    return [title, meal + "　户税 " + p.tax + " 金" + (issue ? "　" + issue : ""), "治城令"];
  }
  function closing(s) {
    const o = s.civic.edict, r = day(s);
    if (!r || r.day !== s.civic.day) return { signed: !!o, r: null, pages: [], key: "-" };
    // civil counts whole items withdrawn. Add yesterday's half ration
    // before subtracting the half which is still on the counter.
    const food = r.civil.map((amount, i) =>
      amount + (Number(r.halfBefore === i + 1) - Number(r.half === i + 1)) / 2);
    const active = O.muster(s), id = gate(s, 0);
    const post = active && id != null ? FrostGatewatch.post(s, id, active) : null;
    const mate = active > 1 && post ? FrostGatewatch.post(s, gate(s, 1), active) : null;
    const duty = post ? detail(post) + (mate ? "、" + detail(mate) : "") : "";
    const issues = (items, pay) => items.flatMap((amount, i) => amount ?
      [pay ? "pay" + i + amount : "meal" + i + rate(amount)] : []);
    const list = [
      issues(food, false),
      r.served ? ["ale"] : r.brewed ? ["cask"] : [],
      r.stitched && active ? ["cloth"] : [],
      active ? issues(r.army, true) : [],
    ];
    // A new signed bill preserves the exact dispatch order. A zero
    // issue still occupies its own slot, but creates no physical plate.
    const trays = r.plates ? r.plates.map((p) =>
      p.food ? "table" + (p.bread * 2) + (p.fish * 2) : null) : aggregate(food, r.houses);
    const move = Math.sign(r.settlers - r.settlersBefore);
    const feeling = move || Math.sign(r.favor - r.favorBefore);
    const census = (move > 0 ? "迁入 1 · " : move < 0 ? "迁出 1 · " : "") +
      "民心 " + r.favorBefore + "→" + r.favor;
    const stock = r.reserve ?? r.start[0] + r.start[1] + r.baked - r.civil[0] - r.civil[1];
    const shortage = !r.watch ? "未征卫 · E 签令征卫" :
      !r.hands ? "无人应征 · O 调整排班" :
      !r.gross && !r.grant ? r.joint && !r.bridge ? "合饷未通 · F6 接通城门" : "税金不足 · E 调整军饷" :
      !stock ? "没有余粮 · O 港口贸易补面包或鱼" :
      r.hands > r.trained && !r.stitched ? "缺布 · O 港口贸易采购布匹" :
      r.hands < r.watch ? "人手不足 · O 调整排班" :
      r.duty < Math.min(r.trained, r.hands) ? "余粮或税金不足 · E 查军饷" :
      r.trained >= r.hands ? "应征者已训毕" : "每日最多新训一人";
    const split = "面包 " + food[0] + " · 鲜鱼 " + food[1];
    const need = !r.houses ? "尚无住户 · B 规划民居" :
      r.cut ? "断路 " + r.cut + " 户 · B 修通市集" :
      r.hungry ? "缺粮 " + r.hungry + " 户 · O 港口贸易补粮" : r.houses + " 户粮足";
    const beer = r.served ? "开席 1 桶" : !r.tap ? "留存不开席" :
      r.brewed ? "入窖待开席" : r.brew > 10 ? "酒窖将满" : "需小麦 2、陶器 1 · O 港口贸易";
    const drill = r.stitched ? "领布 1 匹 · 新训 1 人" : shortage;
    const wage = r.wage ? "军粮 " + r.wage + " · 军饷 " + r.wage + " 金" + (r.aid ? " · 南堤代饷 " + r.aid : "") : shortage;
    const pages = [
      ["家户领粮 · " + O.rations[r.ration] + " · " + census, split + "　" + need],
      ["麦酒 · " + O.taps[r.tap], "新酿 " + r.brewed + " · 余 " + r.brew + "/12 桶　" + beer],
      ["裁制军衣 · 已训 " + r.trained + " 人", drill + (active < r.duty ? " · 已减征" : "")],
      ["闸卫领饷 · 现当值 " + active + " 人", wage + (duty ? (mate ? "　首队 " : "　首岗 ") + duty : r.duty ? " · 已撤岗" : "")],
    ].map(([title, detail]) => ["上夜交班 · " + title, detail, "治城令"]);
    const addresses = r.plates?.map((p, i) => visitLine(p, i, r, census));
    // Never write the current counter position into the saved receipt.
    const parcelKey = r.plates?.map((p) => [p.site, p.need, p.tax, +p.dry, +p.market].join(":")).join(",");
    return { r, active, duty, post, mate, food, list, pages, trays, addresses, shown: 0, move, feeling,
      key: [list.join("/"), trays, parcelKey, move, feeling].join("/") };
  }
  function changed(s, last) {
    if (!last || last.r !== day(s)) return true;
    if (!last.r) return false;
    if (last.active !== O.muster(s)) return true;
    return reassigned(s, last.post) || reassigned(s, last.mate);
  }
  function describe(data, page) {
    if (page === 0 && data.addresses?.[data.shown]) return data.addresses[data.shown];
    return data.pages[page] || ["上夜交班 · 暂无账单",
      data.signed ? "治城令已签，等待首次日结" : "E 签发治城令，首次日结后可看交班", "治城令"];
  }
  function label(data, page) {
    return page == null ? "上夜交班" : data.pages.length ? next[page] : "回今夜";
  }
  const { oak, bronze, iron, trim, canvas } = Art.townKit;
  const band = alloy(0xe0af50), hide = Art.hide(0x773e1b);
  const wool = canvas(0x38697d), selvage = Art.pelt(0xffda9a);
  const both = [-1, 1];
  function mount(parent, form, name, x = 0, y = 0, z = 0) {
    const g = form.bake();
    g.position.set(x, y, z);
    g.name = name;
    parent.add(g);
    return g;
  }
  function tray() {
    const f = new Form();
    f.turn(oak, 0, -0.027, 0, [[0, 0.144], [0.018, 0.193], [0.04, 0.193], [0.049, 0.188],
      [0.047, 0.174], [0.032, 0.157], [0.031, 0]], 0.746, 13);
    for (const d of both) {
      f.rock(hide, d * 0.16, -0.004, 0, 0.074, 0.043, 0.116);
      for (const p of both) f.rock(band, d * 0.181, 0.009, 0.034 * p, 0.011, 0.011, 0.011);
    }
    return f;
  }
  function cloth(parent) {
    const f = tray();
    // Waxed dispatch tag, contrast selvedge and a continuous spiral on
    // the cut ends, readable from either side of the counter.
    const y = 0.106;
    f.turn(wool, 0, y, 0, [[-0.169, 0], [-0.169, 0.083], [-0.153, 0.093], [0, 0.098],
      [0.153, 0.093], [0.169, 0.083], [0.169, 0]], 1, 14, 0, 0, -pi / 2);
    for (const d of both) {
      f.rod(hide, d * 0.099, y, 0, 0.201, 0.026, 0.199, 0, 0, pi / 2);
      f.rod(selvage, d * 0.151, y, 0, 0.194, 0.009, 0.194, 0, 0, pi / 2);
      f.box(band, d * 0.099, y + 0.098, 0, 0.028, 0.008, 0.037);
      f.box(hide, d * 0.099, y + 0.102, 0, 0.018, 0.006, 0.025);
      const ends = [];
      for (let i = 0; i <= 33; i++) {
        const r = 0.011 + 0.071 * i / 33;
        ends.push([d * 0.17, y + r * Math.cos(i * 0.571), r * Math.sin(i * 0.571), 0.0031]);
      }
      f.sweep(selvage, ends, 4);
    }
    f.box(selvage, -0.02, 0.198, 0.054, 0.113, 0.008, 0.089, 0.518, 0.136);
    f.rod(0xc03e23, -0.017, 0.207, 0.054, 0.056, 0.013, 0.054, 0.518);
    f.box(band, -0.017, 0.214, 0.058, 0.019, 0.006, 0.022, 0.518, 0, 0.785);
    return { plate: mount(parent, f, "军衣布卷") };
  }
  function barrel(f, x, y, z, u) {
    f.turn(oak, x, y, z, [[0, 0.733], [0, 0.899], [0.214, 0.945], [1.197, 1.013],
      [2.124, 0.945], [2.329, 0.899], [2.329, 0.795], [2.286, 0]].map(([h, r]) => [h * u, r * u]), 1, 14);
    for (const [h, r] of [[0.127, 1.907], [0.527, 2.006], [1.802, 2.006], [2.202, 1.907]]) {
      f.rod(iron, x, y + h * u, z, r * u, 0.126 * u, r * u);
      f.rock(bronze, x, y + h * u, z + r * u / 2, 0.096 * u, 0.096 * u, 0.061 * u);
    }
    f.rod(hide, x + 0.296 * u, y + 2.344 * u, z, 0.471 * u, 0.139 * u, 0.429 * u);
    f.hoop(band, x, y + 1.179 * u, z + 1.009 * u, 0.367 * u, 0.049 * u);
    for (const d of both) f.beam(band, [x - 0.247 * d * u, y + u, z + 1.009 * u],
      [x + 0.247 * d * u, y + 1.358 * u, z + 1.009 * u], u * 0.071);
  }
  function cask(parent) {
    const f = tray();
    barrel(f, 0, 0.006, 0, 0.122);
    return { plate: mount(parent, f, "封桶入窖") };
  }
  const clamp = (x) => Math.min(1, Math.max(0, x));
  function ale(parent) {
    const f = tray(), tap = new Form(), handle = new Form(), tapFlow = new Form(), beer = new Form();
    f.turn(trim, 0, 0.006, 0, [[0, 0.083], [0.02, 0.089], [0.135, 0.083], [0.168, 0.081],
      [0.173, 0.073], [0.159, 0.068], [0.018, 0.067], [0.018, 0]], 1, 12);
    for (const h of [0.035, 0.153]) {
      f.hoop(band, 0, h, 0, h < 0.08 ? 0.09 : 0.084, 0.007, pi / 2, 0, 0, 12);
    }
    f.hoop(bronze, 0.091, 0.091, 0, 0.051, 0.011);
    const plate = mount(parent, f, "开席酒杯");
    barrel(tap, 0.396, 0.877, 0.138, 0.19);
    tap.sweep(bronze, [[0.24, 1.186, 0.138, 0.027], [0.079, 1.186, 0.138, 0.022],
      [0.054, 1.18, 0.138, 0.018], [0.053, 1.15, 0.138, 0.019]], 9);
    tap.rod(band, 0.111, 1.186, 0.138, 0.062, 0.073, 0.065);
    handle.rod(bronze, 0, 0.046, 0, 0.018, 0.086, 0.023);
    handle.rod(hide, 0, 0.089, 0, 0.023, 0.102, 0.023, 0, 0, pi / 2);
    const source = mount(parent, tap, "开席酒桶");
    const valve = mount(source, handle, "酒栓", 0.111, 1.193, 0.138);
    tapFlow.rod(0xffb33e, 0, -0.5, 0, 0.02, 1, 0.013);
    const flow = mount(source, tapFlow, "酒液", 0.053, 1.15, 0.138);
    beer.rod(0xd98713, 0, -0.006, 0, 0.135, 0.012, 0.135);
    for (let i = 0; i < 9; i++) {
      const a = i * 2 * pi / 9;
      beer.rock(0xf9edcc, Math.sin(a) * 0.046, 0.003, Math.cos(a) * 0.046, 0.049, 0.028, 0.05);
    }
    beer.rock(0xffffda, 0, 0.011, 0, 0.109, 0.032, 0.107);
    const foam = mount(plate, beer, "麦酒沫");
    return { plate, source, animate(t) {
      // The cask stops pouring before the clerk lifts the cup. Scale the
      // jet to the foam surface throughout, never down through the tray.
      const level = clamp((t - 0.451) / 0.547);
      foam.position.y = 0.033 + level * 0.146;
      foam.visible = level > 0;
      valve.rotation.y = -pi * 0.442 * clamp(Math.min(t - 0.312, 1.054 - t) * 7.16);
      flow.visible = level > 0 && level < 1;
      flow.scale.y = 1.15 - 0.883 - foam.position.y;
      flow.scale.x = flow.scale.z = 0.862 + 0.143 * Math.sin(42 * t);
    } };
  }
  function parcel(parent, packet, kind) {
    if (kind === "ale") return ale(parent);
    if (kind === "cask") return cask(parent);
    if (kind === "cloth") return cloth(parent);
    const pay = kind.startsWith("pay");
    const a = +kind.at(-2), b = +kind.at(-1);
    const plate = pay ? packet(parent, a ? 0 : b, a ? b : 0) : packet(parent, a / 2, b / 2);
    plate.name = pay ? "军粮和饷袋" : "上夜家户口粮";
    if (pay) {
      const f = new Form();
      f.turn(hide, 0.08, 0.033, 0.105, [[0, 0.031], [0.022, 0.052], [0.069, 0.049], [0.09, 0.029],
        [0.126, 0.042], [0.114, 0]], 0.74, 9);
      f.rod(band, 0.08, 0.124, 0.105, 0.066, 0.011, 0.062);
      for (const d of both) {
        f.beam(trim, [0.08, 0.123, 0.127], [0.08 + d * 0.016, 0.097, 0.158], 0.007);
        f.rod(band, 0.08 + d * 0.019, 0.091, 0.159, 0.031, 0.01, 0.031, pi / 2);
      }
      mount(plate, f, "系钱袋");
    }
    return { plate };
  }
  // Off-duty weapons have a case, an undrawn string or a covered blade.
  // All three sit behind the mantle so that both hands are free to work.
  function straps(person, role) {
    const f = new Form(), steel = alloy(0x9daeba), dark = alloy(0x324351);
    const tint = [0x126461, 0x8e3922, 0x1c4179][role];
    for (const d of both) {
      f.sweep(hide, [[0, -0.18, 0.052, 0.016], [d * 0.117, -0.019, 0.083, 0.018],
        [d * 0.183, 0.197, 0.122, 0.017], [d * 0.166, 0.244, 0.193, 0.014]], 7);
      f.box(band, d * 0.119, 0.02, 0.061, 0.044, 0.051, 0.011, 0, 0, -d * 0.317);
      f.box(hide, d * 0.119, 0.02, 0.053, 0.031, 0.037, 0.009, 0, 0, -d * 0.317);
    }
    if (!role) {
      f.sweep(oak, [[0, -0.388, 0.028, 0.048], [0, -0.236, 0.013, 0.039],
        [0, -0.101, 0, 0.035], [0, 0.302, 0, 0.028]], 9);
      f.box(bronze, 0, 0.077, -0.034, 0.057, 0.421, 0.012);
      f.box(iron, 0, 0.077, -0.04, 0.033, 0.411, 0.009);
      for (const h of [0.279, 0.114, 0.038, -0.104, -0.267]) {
        f.rod(h < 0 ? hide : band, 0, h, 0, 0.092, 0.021, 0.094);
      }
      f.hoop(dark, 0, 0.342, 0, 0.058, 0.013);
      f.hoop(band, 0, -0.123, 0.059, 0.039, 0.007, 0, pi / 2);
      for (const d of both) {
        f.sweep(dark, [[0, 0.236, -0.026, 0.034], [d * 0.153, 0.26, -0.026, 0.027],
          [d * 0.281, 0.218, -0.026, 0.022], [d * 0.36, 0.178, -0.026, 0.013]], 7);
        f.sweep(band, [[0, 0.25, -0.056, 0.008], [d * 0.151, 0.27, -0.052, 0.007],
          [d * 0.281, 0.226, -0.046, 0.006], [d * 0.355, 0.182, -0.039, 0.004]], 6);
        f.beam(selvage, [0, 0.164, -0.052], [d * 0.359, 0.176, -0.031], 0.005);
        f.rock(bronze, d * 0.358, 0.175, -0.023, 0.041, 0.048, 0.042);
      }
      f.rod(Art.pelt(tint), 0, -0.332, 0.019, 0.094, 0.097, 0.093);
      f.rod(band, 0, -0.391, 0.029, 0.102, 0.014, 0.102);
    } else if (role === 1) {
      f.rod(oak, -0.047, -0.033, 0, 0.042, 0.601, 0.039);
      f.rod(hide, -0.047, -0.23, 0, 0.049, 0.166, 0.048);
      f.rod(band, -0.047, -0.308, 0, 0.054, 0.013, 0.052);
      f.box(dark, -0.047, 0.233, 0, 0.211, 0.101, 0.091);
      for (const d of both)
        f.rod(d > 0 ? steel : bronze, -0.047 + d * 0.098, 0.233, 0, 0.123, 0.046, 0.122, 0, 0, pi / 2);
      f.box(band, -0.047, 0.233, 0, 0.058, 0.118, 0.107);
      f.rod(dark, 0.078, -0.05, 0, 0.033, 0.504, 0.033);
      f.sweep(steel, [[0.078, 0.177, 0, 0.017], [0.108, 0.218, 0, 0.017],
        [0.131, 0.22, 0, 0.015], [0.166, 0.197, 0, 0.004]], 8);
      f.box(hide, 0.016, -0.024, 0, 0.211, 0.203, 0.064);
      f.box(canvas(tint), 0.016, -0.003, -0.035, 0.208, 0.151, 0.014);
      f.box(band, 0.016, -0.025, -0.049, 0.044, 0.043, 0.013, 0, 0, 0.785);
    } else {
      const rim = [[-0.436, 0, -0.061], [-0.24, 0.163, -0.023], [0.194, 0.228, 0.019],
        [0.259, 0.052, -0.047], [0.284, 0, -0.061]];
      for (const d of both) {
        const point = ([y, x, z]) => [x * d, y, z];
        for (let j = 1; j < rim.length; j++) {
          const a = point(rim[j - 1]), b = point(rim[j]);
          const face = [a, b, [0, 0, -0.097]];
          f.face(Art.lacquer(tint), d < 0 ? face : face.reverse());
          f.beam(band, a, b, 0.023);
          f.rock(steel, ...a, 0.032, 0.031, 0.031);
        }
        f.beam(band, [0, -0.149, -0.091], [d * 0.113, 0.108, -0.069], 0.024);
      }
      f.beam(bronze, [0, -0.424, -0.066], [0, 0, -0.106], 0.018);
      f.rock(band, 0, 0, -0.091, 0.139, 0.139, 0.053);
      f.rock(steel, 0, 0, -0.108, 0.124, 0.124, 0.074);
    }
    const rig = mount(person.userData.coat, f, ["背弩", "木槌与起钉钩", "背盾"][role], 0, 1.08, -0.304);
    rig.rotation.set(0.071, 0, [0.382, 0.213, 0][role]);
    return rig;
  }
  function kit(person, role) {
    const packs = person.userData.packs ||= [];
    if (!packs[role]) packs[role] = straps(person, role);
    for (let i = 0; i < packs.length; i++) if (packs[i]) packs[i].visible = i === role;
  }

  // A change in the census is known only at closing. Tie a traveller's
  // blanket onto the actual coat joint so its two bands follow every bow.
  function bundle(person, movement) {
    const bags = (person.userData.luggage ||= {});
    for (const bag of Object.values(bags)) bag.visible = false;
    if (!movement) return;
    if (bags[movement]) {
      bags[movement].visible = true;
      return;
    }
    const f = new Form(), arrives = movement > 0;
    const weave = canvas(arrives ? 0x287274 : 0x84372c);
    f.turn(weave, 0, 0, 0, [[-0.211, 0], [-0.213, 0.063], [-0.201, 0.074], [-0.167, 0.079],
      [-0.112, 0.068], [0, 0.081], [0.112, 0.068], [0.167, 0.079], [0.206, 0.071], [0.211, 0]],
      1.072, 13, 0, 0, pi / 2);
    for (const d of both) {
      const x = 0.108 * d;
      f.beam(hide, [x, 0.031, -0.061], [x, 0.202, 0.038], 0.024, 0.011);
      f.rod(hide, x, 0, 0, 0.151, 0.031, 0.161, 0, 0, pi / 2);
      f.box(band, x, 0.02, -0.077, 0.036, 0.034, 0.008);
      f.box(hide, x, 0.02, -0.083, 0.024, 0.017, 0.006);
      f.hoop(selvage, 0.183 * d, 0, 0, 0.078, 0.004, 0, pi / 2, 0, 14);
      const roll = [];
      for (let i = 0; i <= 26; i++) {
        const r = 0.064 - 0.0022 * i;
        roll.push([0.213 * d, r * Math.cos(i * 0.574), r * Math.sin(i * 0.574), 0.003]);
      }
      f.sweep(selvage, roll, 4);
    }
    const hanger = arrives ? 0.039 : 0;
    f.sweep(hide, [[0.108, 0.174, 0.023, 0.011], [hanger, 0.241, 0.022, 0.008],
      [hanger, 0.237, -0.017, 0.009], [hanger, 0.209, -0.014, 0.007]], 7);
    f.rock(band, 0.108, 0.174, 0.022, 0.024, 0.024, 0.022);
    if (arrives) {
      f.hoop(band, 0.039, 0.229, -0.008, 0.029, 0.008);
      f.beam(band, [0.042, 0.205, -0.008], [0.061, 0.114, -0.018], 0.016);
      for (const y of [0.125, 0.144]) f.box(band, 0.047, y, -0.018, 0.032, 0.012, 0.011);
    } else {
      f.box(selvage, 0, 0.167, -0.016, 0.095, 0.102, 0.008, 0, 0, -0.17);
      f.rod(Art.lacquer(0xa22c1e), 0, 0.154, -0.024, 0.034, 0.011, 0.038, pi / 2);
    }
    bags[movement] = mount(person.userData.coat, f, arrives ? "新居钥匙与铺盖" : "迁居路引与铺盖", 0, 0.889, -0.355);
  }
  function make(parent, packet) {
    let data, idle = [], page, began = 0, item;
    const cache = new Map();
    const pose = { t: 0, plate: null, guard: false, forecast: false, feeling: 0, move: 0, out: false, bill: null };
    function restock(closing) {
      // Rewind an open page on a new night, without invalidating a
      // cached city panorama merely because the date changed.
      if (closing?.key !== data?.key || closing?.r?.day !== data?.r?.day) {
        idle = closing?.r ? [...closing.trays, ...closing.list.slice(1).flat()] : [];
        page = null;
      } else if (closing?.addresses) closing.shown = data.shown;
      data = closing;
    }
    function frame(time, visitor, forecast) {
      const pick = visitor?.granary ? visitor.dole ?? -1 : data?.r ? -2 : -1;
      if (pick !== page) {
        page = pick;
        began = page >= 0 ? time : 0;
      }
      const clock = Math.max(0, time - began) + (pick >= 0 ? 0.41 : 1.41);
      const list = pick === -2 ? idle : pick === 0 ? data?.trays : data?.list?.[pick];
      const slot = list?.length ? Math.floor(clock / 7.41) % list.length : 0;
      const kind = list?.[slot];
      const meals = pick === 0 || pick === -2;
      const bill = meals ? data?.r?.plates?.[slot] : null;
      if (pick === 0 && data) data.shown = slot;
      if (kind && !cache.has(kind)) cache.set(kind, parcel(parent, packet, kind));
      const current = cache.get(kind);
      if (item !== current) {
        if (item?.source) item.source.visible = false;
        if (item) item.plate.visible = false;
        item = current;
        if (item?.source) item.source.visible = true;
      }
      if (forecast && pick !== -1) forecast.visible = false;
      const household = !!kind?.startsWith("table");
      pose.forecast = pick === -1;
      pose.bill = bill;
      pose.feeling = household || bill ? data.feeling : 0;
      pose.out = bill ? !bill.food : meals && !kind && !!data?.r?.hungry;
      // Migration is one city-wide event. Show a single travelling
      // household per cycle, even when several addresses were served.
      pose.move = !slot && (household || pose.out) ? data.move : 0;
      pose.t = clock % 7.41;
      pose.plate = pick === -1 ? forecast : item?.plate;
      if (household) pose.plate.userData.site = bill?.site;
      pose.guard = kind === "cloth" || !!kind?.startsWith("pay");
      pose.role = data?.post?.role;
      pose.mate = pick === 3 ? data?.mate?.role : null;
      item?.animate?.(pose.t);
      return pose;
    }
    return { frame, restock };
  }
  return { closing, changed, describe, label, make, kit, bundle };
})();
