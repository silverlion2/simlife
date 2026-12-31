"use strict";
// South Embankment is part of Frost Harbor. Its workers, shared warehouses,
// dues and patrols advance only at the old city's settlement boundary.
const FrostBorough = (() => {
  const deeds = typeof module !== "undefined" ? require("./deeds") : FrostDeeds;
  const architect = typeof module !== "undefined" ? require("./architect") : FrostArchitect;
  const supper = typeof module !== "undefined" ? require("./supper") : FrostSupper;
  const larder = typeof module !== "undefined" ? require("./larder") : FrostLarder;
  const engine = typeof module !== "undefined" ? require("./engineworks") : FrostEngineWorks;
  const curtain = typeof module !== "undefined" ? require("./curtain") : FrostCurtain;
  const width = 17,
    height = 13,
    size = width * height,
    gate = 8,
    cell = 3.72,
    shore = 40.6;
  const cap = 999999999;
  const ok = (i, max = cap) => Number.isSafeInteger(i) && i >= 0 && i <= max;
  const clamp = (i, lo, hi) => Math.max(lo, Math.min(hi, i));
  const zero = () => [0, 0, 0, 0, 0];
  const xy = (i) => [i % width, Math.floor(i / width)];
  const index = (x, y) => (ok(x, width - 1) && ok(y, height - 1) ? x + width * y : -1);
  const land = (i) => {
    if (!ok(i, size - 1)) return false;
    const [x, y] = xy(i);
    return Math.abs(x - 8) + Math.abs(y - 6) <= 11 && !(y === 12 && Math.abs(x - 8) === 5);
  };
  const ground = Array.from({ length: size }, (_, i) => i).filter(land);
  const around = Array.from({ length: size }, (_, i) => {
    const [x, y] = xy(i);
    return [index(x, y - 1), index(x + 1, y), index(x, y + 1), index(x - 1, y)];
  });
  const options = around.map((list) => list.filter(land));
  const point = (i) => ({ x: ((i % width) - 8) * cell, z: shore + cell * (0.5 + Math.floor(i / width)) });
  const coordinate = (x, z) => index(Math.round(x / cell + 8), Math.floor((z - shore) / cell));
  // A narrow lip keeps the street camera away from open edges. The gate
  // has no lip at the join with the old harbor's southern pier.
  function walking(x, z) {
    if (!Number.isFinite(x + z) || z < 27.48 || z > shore + cell * height - 0.232) return false;
    if (Math.abs(x) < 1.716 && z <= shore + cell * 0.5) return true;
    if (z <= shore + 0.232) return false;
    for (const dx of [-0.231, 0.231])
      for (const dz of [-0.231, 0.231]) if (!land(coordinate(x + dx, z + dz))) return false;
    return true;
  }
  const address = (i) => String.fromCharCode(65 + (i % width)) + (1 + Math.floor(i / width));
  const paint = ["砖红", "青瓦", "靛蓝", "葡萄紫", "蜜金", "松绿"];
  const colors = [0xc34e2d, 0x14787d, 0x315999, 0x724262, 0xe19834, 0x3c7457];
  const moods = ["临时木屋", "瓦顶民居", "工匠楼", "行会宅邸"];
  const rules = ["留足三成", "全城共用", "留足六成"];
  const grade = (n) => Math.min(3, Math.floor(n / 5));
  const rankName = (t) => (t.k === 1 ? moods[grade(t.h)] : types[t.k].name);
  const ruleset = [
    // Name, description, width, depth, required hall, staffing, max tier,
    // roof finish, timber, iron, runes, crowns, service radius, area.
    ["街道", "连到桥头，居民和货车才能往来。铺石路只需一半脚程。", 1, 1, 1, 0, 2, 4, 1, 0, 0, 1, 0, 0],
    ["民居", "每日消耗一份口粮。水、面包、教育与休憩能吸引新居民。安居达标后可扩建。", 1, 1, 1, 0, 4, 0, 6, 2, 0, 4, 0, 0],
    ["井亭", "沿街送水到民居。每班最多照顾六户。", 1, 1, 1, 1, 3, 1, 6, 3, 0, 4, 8, 1],
    ["街市", "沿街道分送面包和鲜鱼。每班可为五户送货。", 1, 1, 1, 1, 3, 0, 8, 3, 0, 6, 8, 1],
    ["谷田", "按季节收割小麦，春夏三袋、金秋四袋、严冬两袋。", 2, 2, 1, 2, 3, 4, 8, 2, 0, 6, 0, 2],
    ["面包窑", "每级每夜将两袋小麦烤成三份面包。邻近炉火会升高火险。", 2, 1, 1, 2, 3, 0, 11, 5, 0, 8, 0, 2],
    ["渔栈", "只可临水建造。每日入库鲜鱼，冬日减产。", 2, 1, 1, 2, 3, 2, 11, 4, 0, 7, 0, 2],
    ["望火楼", "安排巡防。可扑灭火情，保护六处建筑并降低附近的火险。", 1, 1, 1, 1, 3, 0, 9, 6, 0, 7, 9, 1],
    ["公共浴场", "需要井亭供水。为邻里提供休憩与清洁，帮助工匠定居。", 2, 2, 2, 2, 3, 1, 18, 11, 1, 14, 8, 1],
    ["学馆", "派教师上门，帮助工匠家庭晋升。每班照顾六户。", 2, 1, 2, 2, 3, 2, 15, 8, 1, 12, 9, 1],
    ["花园", "步行两格内的住户获得一处景观，可抵消一处窑炉噪声。", 1, 1, 1, 0, 1, 5, 4, 1, 0, 3, 0, 0],
    ["裁缝铺", "每日每级使用两捆亚麻缝制两匹布。", 2, 1, 2, 2, 3, 3, 14, 8, 0, 12, 0, 2],
    ["釉陶窑", "每日每级使用两份黏土制两件陶器。留意噪声和火险。", 2, 1, 2, 2, 3, 0, 14, 8, 0, 12, 0, 2],
    ["远洋商馆", "临水建造。按轮值进口香料，另从邻港运回亚麻或黏土。", 3, 2, 2, 3, 3, 2, 22, 14, 2, 24, 0, 3],
    [
      "歌剧院",
      "沿街巡演，受邀人家短期免交奢侈品。票房按服务户数计税。",
      3,
      2,
      3,
      3,
      3,
      3,
      28,
      15,
      2,
      27,
      10,
      3,
    ],
    ["船坞", "临水建造。用布匹、陶器造船。交船后收取船款与港印。", 3, 2, 3, 3, 3, 1, 28, 19, 3, 30, 0, 3],
    ...curtain.rules,
    ["军械坊", "临街建造，生产石弹、火油罐和绳网弹。守城时可操作屋顶的抛石机。", 2, 2, 2, 2, 3, 1, 24, 15, 1, 22, 0, 4],
    ["常平仓", "临街储备面包、腌鱼和麦酒。开仓可为缺餐住户和闸卫送粮。", 2, 1, 1, 1, 3, 4, 14, 6, 0, 10, 8, 1],
    ["庭院", "自选池面、亭台、树篱和街边摆设。不用临街，不占工人。", 1, 1, 1, 0, 2, 5, 1, 0, 0, 1, 0, -1],
  ];
  const types = ruleset.map(
    ([name, tip, w, d, hall, jobs, top, dye, timber, iron, runes, gold, radius, group], k) => ({
      k,
      name: String(name),
      tip: String(tip),
      w: +w,
      d: +d,
      hall: +hall,
      jobs: +jobs,
      top: +top,
      dye: +dye,
      cost: [+timber, +iron, +runes, 0, +gold],
      radius: +radius,
      group: +group,
      waterfront: k === 6 || k === 13 || k === 15,
    }),
  );
  const sets = ["街巷", "民生", "工坊", "港务", "城防"];
  const titles = ["桥头聚落", "炉火人家", "市井长街", "学徒之城", "百货通商", "南堤造船师", "海上花都"];
  const challenges = [
    ["初来乍到", "让两户人家接通道路、水源与膳食。", 1, 15],
    ["炉火犹温", "用南堤谷田和面包窑在同一天收麦烤面包。", 2, 25],
    ["安居乐业", "同一天为六户人家供水、配送与消防巡逻。", 3, 40],
    ["学城之光", "让四座工匠楼同时安居，上门授课。", 4, 60],
    ["远帆商行", "同一天进口香料、织布并烧陶。", 5, 85],
    ["下水礼", "让船坞总计交付三条船。", 6, 100],
    ["海上花都", "六座行会宅邸看上演出，且全区没有火情。", 9, 150],
  ].map(([title, desc, seals, gold], id) => ({
    id,
    title: String(title),
    desc: String(desc),
    seals: +seals,
    gold: +gold,
  }));
  const tile = (at, k, r = 0, c = types[k].dye) => ({ at, k, r, c, l: 1, h: 0, risk: 0, priority: 1 });
  const emptyNight = () => ({
    tick: 0,
    pop: 0,
    bread: 0,
    fish: 0,
    homes: 0,
    served: 0,
    watched: 0,
    schooled: 0,
    unhealthy: 0,
    lit: 0,
    extinguished: 0,
    unfilled: 0,
    coin: 0,
    launch: 0,
    used: 0,
    ready: 0,
    trade: 0,
    harvest: 0,
    shows: 0,
  });
  const initial = () => ({
    version: 1,
    revision: 0,
    rules: 0,
    claim: 0,
    achieved: 0,
    ships: 0,
    keels: 0,
    peak: 0,
    ticks: 0,
    tiles: [tile(gate, 0)],
    last: emptyNight(),
  });
  const clone = (b) => b && { ...b, tiles: b.tiles.map((t) => ({ ...t })), last: { ...b.last, ...(b.last.supper && {supper:{...b.last.supper}}) } };
  const sizeOf = (k, r) => {
    const f = types[k];
    return r % 2 ? [f.d, f.w] : [f.w, f.d];
  };
  function footprint(at, k, r = 0) {
    if (!land(at) || !ok(k, types.length - 1) || !ok(r, 3)) return [];
    const [x, y] = xy(at),
      [cols, rows] = sizeOf(k, r),
      list = /** @type {number[]} */ ([]);
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) list.push(index(x + i, y + j));
    return list;
  }
  const seaside = (cells) => cells.some((i) => land(i) && options[i].length < 4);
  const ownerMap = (tiles) => {
    const cells = /** @type {(any|null)[]} */ (Array(size).fill(null));
    for (const t of tiles) {
      const taken = footprint(t.at, t.k, t.r);
      if (
        !taken.length ||
        taken.some((i) => !land(i) || cells[i]) ||
        (types[t.k].waterfront && !seaside(taken))
      )
        return null;
      for (const i of taken) cells[i] = t;
    }
    return cells;
  };
  // Older saves key each household by its original doorstep. Keep that
  // identity through a move without writing an extra key on every lot.
  // A later family at the vacated site needs its own unused identity.
  const household = (t) => t.kin ?? t.at;
  function keepHouseholds(tiles) {
    const taken = new Set();
    for (const t of tiles) {
      if (t.k !== 1 || t.base < 0) continue;
      const origin = t.kin ?? t.base;
      taken.add(origin);
      if (origin === t.at) delete t.kin;
      else t.kin = origin;
    }
    const newcomers = [];
    for (const t of tiles) {
      if (t.k !== 1 || t.base >= 0) continue;
      if (taken.has(t.at)) newcomers.push(t);
      else taken.add(t.at);
    }
    let i = 0;
    for (const t of newcomers) {
      while (ground[i] === gate || taken.has(ground[i])) i++;
      t.kin = ground[i++];
    }
  }
  function valid(b, hall, open) {
    if (b === null) return true;
    if (
      !open ||
      !b ||
      b.version !== 1 ||
      !ok(b.revision) ||
      !ok(b.rules, 2) ||
      !ok(b.claim, 127) ||
      !ok(b.achieved, 127) ||
      (b.claim & b.achieved) !== b.claim ||
      !ok(b.ships) ||
      !ok(b.keels, 3) ||
      !ok(b.peak) ||
      !ok(b.ticks) ||
      !b.last ||
      !Object.keys(emptyNight()).every((k) => ok(b.last[k])) ||
      !supper.valid(b.last, ground.length) ||
      !Array.isArray(b.tiles) ||
      !b.tiles.length ||
      b.tiles.length > ground.length
    )
      return false;
    const residents = new Set();
    for (const t of b.tiles) {
      if (
        !t ||
        (t.kin !== undefined && (t.k !== 1 || !land(t.kin) || t.kin === gate)) ||
        !ok(t.k, types.length - 1) ||
        !larder.valid(t) ||
        !deeds.valid(t) ||
        !architect.valid(t.k, t.craft) ||
        !land(t.at) ||
        !ok(t.r, 3) ||
        !ok(t.c, paint.length - 1) ||
        !ok(t.priority, 2) ||
        types[t.k].hall > hall ||
        !ok(t.l, types[t.k].top) ||
        !t.l ||
        (!curtain.road(t) && deeds.hallFor(t, t.l) > hall) ||
        (curtain.fort(t) && t.r !== 0) ||
        !ok(t.h, t.k === 1 ? 19 : 0) ||
        !ok(t.risk, !t.k || t.k === 10 || t.k === 21 || curtain.fort(t) ? 0 : 103) ||
        (!types[t.k].jobs && t.priority !== 1)
      )
        return false;
      if (t.k === 1) {
        const home = household(t);
        if (residents.has(home)) return false;
        residents.add(home);
      }
    }
    const map = ownerMap(b.tiles);
    return map?.[gate]?.k === 0;
  }
  const pavingCost = [0, 1, 0, 0, 1];
  const stone = types[0].cost.map((n, i) => n + pavingCost[i]);
  const pavement = (t) => t.l === 2 ? stone : types[0].cost;
  const value = (t) => {
    const cost = types[t.k].cost;
    if (!t.k) return pavement(t);
    // Opening a designed courtyard to the public costs exactly the same
    // as building the standard public garden, including the initial bed.
    if (t.k === 21 && t.l === 2) return types[10].cost;
    if (t.k === curtain.gate) return pavement(t).map((n, i) => n + cost[i]);
    return cost.map((n) => (n * t.l * (t.l + 1)) / 2);
  };
  // An operation is evaluated against the footprint of the entire draft.
  // Every old building retains its own identity when moved or rotated,
  // including its current population and incident timer.
  function change(tiles, o, hall) {
    return amend(tiles, o, hall, undefined);
  }
  function amend(tiles, o, hall, draft) {
    if (!o || !land(o.at)) return "此处在海堤外";
    const cells = draft === undefined ? ownerMap(tiles) : draft;
    if (!cells) return "地址失效";
    const t = cells[o.at];
    const check = (k, cover, ignore = null) => {
      if (!cover.length || cover.some((i) => !land(i))) return "需要完整陆地";
      if (cover.some((i) => cells[i] && cells[i] !== ignore)) return "地块已占用";
      if (types[k].waterfront && !seaside(cover)) return "请沿海堤布置";
      return "";
    };
    if (o.op === "place") {
      if (!ok(o.k, types.length - 1) || !ok(o.r, 3) || !ok(o.c, paint.length - 1)) return "图纸不完整";
      if (!architect.valid(o.k, o.craft)) return "营造样式无效";
      const f = types[o.k];
      if (f.hall > hall) return "需要议事厅 " + f.hall + " 级";
      if (!o.k && curtain.road(t)) return "";
      if (curtain.fort(o) && o.r) return "城防自动接角";
      if (o.k === curtain.gate) {
        if (o.at === gate) return "给老城桥头留出空位";
        if (t?.k !== 0) return "请在已有街道上架设城门";
        Object.assign(t, { k: o.k, r: 0, c: t.craft && !o.craft ? t.c : o.c, ...(o.craft !== undefined && { craft: o.craft }) });
        return "";
      }
      const cover = footprint(o.at, o.k, o.r);
      const issue = check(o.k, cover);
      if (issue) return issue;
      const placed = { ...tile(o.at, o.k, o.r, o.c), base: -1, ...(o.craft !== undefined && { craft: o.craft }) };
      tiles.push(placed);
      for (const i of cover) cells[i] = placed;
      return "";
    }
    if (o.op === "move") {
      if (!land(o.from) || !ok(o.r, 3)) return "起点已变化";
      const from = cells[o.from];
      if (!from || from.at !== o.from || !from.k) return "请选择一座建筑";
      if (from.k === curtain.gate) return "拆门保留原路，可在另一条街上架门";
      if (curtain.fort(from) && o.r) return "城防自动接角";
      const cover = footprint(o.at, from.k, o.r);
      const issue = check(from.k, cover, from);
      if (issue) return issue;
      // A move or turn may overlap the old footprint, including its anchor.
      for (const i of footprint(from.at, from.k, from.r)) cells[i] = null;
      from.at = o.at;
      from.r = o.r;
      for (const i of cover) cells[i] = from;
      return "";
    }
    if (!t) return "请选择已有建筑";
    if (o.op === "finish") {
      // A restyle must never replace the simulated household, an occupied
      // warehouse or a paved road. Recheck its identity and all dimensions.
      const kind = t.k === 10 ? 21 : t.k;
      if (t.at !== o.at || o.k !== t.k || !architect.family(kind)) return "请核对营造地块";
      if (o.craft !== null && (o.craft === undefined || !architect.valid(kind, o.craft))) return "营造样式无效";
      if (!ok(o.r, 3) || !ok(o.c, paint.length - 1)) return "请核对配色和方向";
      if (o.r !== t.r && t.k !== 1 && kind !== 21) return "请用迁址工具旋转建筑";
      // Both public gardens have equal footprints, service and resale
      // value. Restoring either design keeps its public status.
      if (t.k === 10 && o.craft !== null) Object.assign(t,{ k:21,l:2 });
      else if (t.k === 21 && t.l === 2 && o.craft === null) Object.assign(t,{ k:10,l:1 });
      t.r = o.r;
      t.c = o.c;
      if (o.craft === null) delete t.craft;
      else t.craft = o.craft;
      return "";
    }
    if (o.op === "remove") {
      if (t.k === 20 && larder.total(t)) return "常平仓还有储备 · 按 Y 先调出余粮和麦酒";
      if (t.at === gate) return "保留通往老城的桥头";
      if (t.k === curtain.gate) Object.assign(t, { k: 0, r: 0, c: t.craft ? t.c : types[0].dye });
      else {
        for (const i of footprint(t.at, t.k, t.r)) cells[i] = null;
        tiles.splice(tiles.indexOf(t), 1);
      }
    } else if (o.op === "permit") {
      if (t.permit || o.permit === undefined || t.l === 1 || o.k !== t.k || t.at !== o.at)
        return "请选择尚未定业的扩建楼";
      return deeds.choose(t, t.l, o.permit);
    } else if (o.op === "rise") {
      if (t.l >= types[t.k].top) return "已到最高等级";
      if (o.k !== undefined && (o.k !== t.k || t.at !== o.at)) return "请核对升级地块";
      const issue = !curtain.road(t) && deeds.needs(t, t.l + 1, hall);
      if (issue) return issue;
      const pick = deeds.choose(t, t.l + 1, o.permit);
      if (pick) return pick;
      t.l++;
    } else if (o.op === "color") {
      if (!t.k || !ok(o.c, paint.length - 1)) return "请选择建筑和配色";
      t.c = o.c;
    } else if (o.op === "priority") {
      if (!types[t.k].jobs || !ok(o.priority, 2)) return "这里无需派工";
      t.priority = o.priority;
    } else return "未知操作";
    return "";
  }
  const population = (t) => (t?.k === 1 && t.h > 0 ? 2 + 2 * (grade(t.h) + deeds.labor(t)) : 0);
  const place = (at, k = 0, r = 0, c = types[k]?.dye) => ({ op: "place", at, k, r, c });
  function quote(s, ops) {
    const base = s.civic.south || initial();
    const tiles = base.tiles.map((t) => ({ ...t, base: t.at }));
    const cost = zero(),
      salvage = zero();
    let error = "";
    if (!Array.isArray(ops) || ops.length > 1200) error = "图纸过长，请分段施工";
    else if (ops.length) {
      // Keep the index local to this replay. The entries refer to cloned
      // lots, so in-place gate/road and garden conversions stay current.
      // A later undo, delivery or commit always starts from the live town.
      const draft = ownerMap(tiles);
      for (const op of ops) {
        error = amend(tiles, op, s.buildings[0].level, draft);
        if (error) break;
      }
    }
    const next = tiles.slice().sort((a, b) => a.at - b.at);
    const existing = new Map(base.tiles.map((t) => [t.at, t]));
    const altered = new Set();
    let built = 0,
      moved = 0,
      improved = 0,
      removed = 0,
      displaced = 0;
    for (const t of next) {
      const old = existing.get(t.base);
      const stripped = old?.k === curtain.gate && !t.k;
      const before = old ? stripped ? pavement(old) : value(old) : zero();
      const price = value(t);
      if (!old) built++;
      else if (t.at !== old.at || t.r !== old.r) moved++;
      else if (stripped) {
        types[curtain.gate].cost.forEach((n, i) => (salvage[i] += Math.floor(n / 2)));
        removed++;
      } else if (t.k !== old.k || t.c !== old.c || t.l !== old.l || t.priority !== old.priority || t.craft !== old.craft || t.permit !== old.permit) improved++;
      else {
        existing.delete(t.base);
        continue;
      }
      altered.add(t.at);
      existing.delete(t.base);
      price.forEach((n, i) => (cost[i] += n - before[i]));
    }
    for (const [, t] of existing) {
      value(t).forEach((n, i) => (salvage[i] += Math.floor(n / 2)));
      altered.add(t.at);
      displaced += population(t);
      removed++;
    }
    // Use recovered materials on this drawing before storing the surplus.
    // A later delivery which changes the net refund invalidates the quote.
    const credit = salvage.map((n, i) => Math.min(n, cost[i] + Math.max(0, cap - s.stock[i])));
    const capped = salvage.some((n, i) => n > credit[i]);
    const payment = cost.map((n, i) => n - credit[i]);
    const changed = !!(built + moved + improved + removed);
    const afford = payment.every((n, i) => s.stock[i] >= n);
    if (moved || built) keepHouseholds(next);
    const layout = next.map(({ base, ...part }) => part);
    // Do not tie an estimate to the passing day. An intact resident keeps
    // all intervening progress. Confirm again if more people would move out.
    const stamp = error ? "" : JSON.stringify([base.revision, ops, displaced, payment]);
    return {
      tiles: layout,
      cost,
      credit,
      capped,
      payment,
      afford,
      built,
      moved,
      improved,
      removed,
      displaced,
      changed,
      altered,
      error,
      ops,
      stamp,
    };
  }
  function commit(g, prior, enroll) {
    const s = g.s;
    if (!g.town || !prior?.stamp || !Array.isArray(prior.ops)) return false;
    const q = quote(s, prior.ops);
    if (q.error || !q.changed || !q.afford || q.stamp !== prior.stamp) return false;
    const b = s.civic.south || initial();
    if (!valid({ ...b, tiles: q.tiles }, s.buildings[0].level, true)) return false;
    if (!s.civic.open && !enroll(g)) return false;
    q.payment.forEach((n, i) => (s.stock[i] -= n));
    s.civic.south = b;
    b.tiles = q.tiles;
    b.revision = (b.revision + 1) % cap;
    return true;
  }
  function regulate(g, n) {
    const b = g.s.civic.south;
    if (!g.town || !b || !ok(n, 2) || b.rules === n) return false;
    b.rules = n;
    return true;
  }
  function claim(g, id) {
    const b = g.s.civic.south;
    if (!g.town || !b || !ok(id, challenges.length - 1) || !(b.achieved & (1 << id)) || b.claim & (1 << id))
      return false;
    const prize = challenges[id];
    if (g.s.stock[4] > cap - prize.gold || g.s.civic.seals > cap - prize.seals) return false;
    g.s.stock[4] += prize.gold;
    g.s.civic.seals += prize.seals;
    b.claim |= 1 << id;
    return true;
  }
  // Stroke interpolation never bridges a channel or cuts through a building.
  // A short queue minimizes steps, preferring the direction of the drag.
  function stroke(tiles, from, to) {
    if (!land(from) || !land(to)) return [];
    const cells = ownerMap(tiles);
    if (!cells) return [];
    const clear = (i) => !cells[i] || curtain.road(cells[i]);
    if (!clear(from) || !clear(to)) return [];
    const list = [from],
      route = Array(size).fill(-1);
    route[from] = from;
    const [tx, ty] = xy(to),
      distance = (i) => Math.abs(tx - (i % width)) + Math.abs(ty - Math.floor(i / width));
    for (let j = 0; j < list.length; j++) {
      const p = list[j];
      if (p === to) {
        const build = [p];
        while (build[0] !== from) build.unshift(route[build[0]]);
        return build;
      }
      for (const next of options[p].slice().sort((a, b) => distance(a) - distance(b))) {
        if (clear(next) && route[next] < 0) {
          route[next] = p;
          list.push(next);
        }
      }
    }
    return [];
  }
  // A connection pays for new ground first, then minimizes the walk from
  // the bridge. Paving follows the shortest existing street, preferring
  // fewer new stones on ties. One primary unit always outweighs an entire
  // simple path of secondary costs, even if every street is unpaved.
  function streetRoute(cells, start, ends, pave) {
    const unit = size * 2 + 1;
    const queue = [start];
    const cost = new Int32Array(size).fill(-1);
    const parent = new Int16Array(size).fill(-1);
    cost[start] = 0;
    while (queue.length) {
      let best = 0;
      for (let j = 1; j < queue.length; j++)
        if (cost[queue[j]] < cost[queue[best]]) best = j;
      const pos = queue.splice(best, 1)[0];
      if (ends.has(pos)) return trace(parent, pos);
      for (const next of options[pos]) {
        const t = cells[next];
        if (t ? !curtain.road(t) : pave) continue;
        const weight = pave ? unit + Number(t.l === 1) : (t ? 0 : unit) + (t?.l === 2 ? 1 : 2);
        const nextCost = cost[pos] + weight;
        if (cost[next] < 0) queue.push(next);
        else if (cost[next] <= nextCost) continue;
        cost[next] = nextCost;
        parent[next] = pos;
      }
    }
    return [];
  }
  // Ask for the whole footprint, not just the clicked square. A gatehouse
  // is itself a street. A wall or beacon needs a fortification, not a road.
  function reconnect(net, at) {
    if (!land(at)) return [];
    const t = net.cells[at];
    if (!t?.k || (curtain.fort(t) && !curtain.road(t))) return [];
    const site = net.by.get(t.at);
    if (!site || site.linked) return [];
    const ends = t.k === curtain.gate ? [t.at] : site.taken.flatMap((i) => options[i]);
    return streetRoute(net.cells, gate, new Set(ends), false);
  }
  function paving(net, from, to) {
    if (!land(from) || !land(to)) return [];
    if (!curtain.road(net.cells[from]) || !curtain.road(net.cells[to])) return [];
    // A drag in the opposite direction must not switch streets on a tie.
    const reverse = from > to;
    const start = reverse ? to : from;
    const route = streetRoute(net.cells, start, new Set([reverse ? from : to]), true);
    return reverse ? route.reverse() : route;
  }
  function avenue(x, y, x1, y1) {
    const tiles = /** @type {any[]} */ ([]);
    while (true) {
      const at = index(x, y);
      if (at !== gate && !tiles.some((p) => p.at === at)) tiles.push(place(at));
      if (x !== x1) x += Math.sign(x1 - x);
      else if (y !== y1) y += Math.sign(y1 - y);
      else break;
    }
    return tiles;
  }
  // This template is deliberately affordable from a new character's
  // treasury. It is just an editable collection of normal placements.
  function settlement() {
    return [
      ...avenue(8, 0, 8, 5),
      ...avenue(6, 3, 10, 3),
      place(index(7, 1), 1),
      place(index(9, 1), 1, 0, 2),
      place(index(7, 2), 2),
      place(index(9, 2), 3),
      place(index(6, 4), 4),
      place(index(9, 4), 5),
      place(index(7, 0), 7),
      place(index(9, 0), 10),
    ];
  }
  // The lord's developed neighborhood uses the same stroke, footprint,
  // staffing and upgrade path as the editable starting street.
  function quarter() {
    const ops = /** @type {any[]} */ ([...avenue(8, 0, 8, 10)]);
    for (const y of [2, 6, 10]) ops.push(...avenue(2, y, 14, y));
    for (const x of [3, 13]) ops.push(...avenue(x, 2, x, 10));
    const site = (x, y, k, l = 1, r = 0, c = types[k].dye) => {
      const at = index(x, y);
      ops.push(place(at, k, r, c));
      for (let a = 1; a < l; a++) ops.push({ op: "rise", at });
    };
    site(4, 0, 15);
    site(7, 0, 7, 2);
    site(7, 1, 2, 2);
    site(9, 0, 13, 2);
    site(12, 0, 6, 2);
    site(12, 1, 3, 2);
    site(13, 1, 0);
    site(14, 1, 7);
    for (const x of [1, 14]) {
      site(x, 3, 4, 2);
      site(x, 5, 5, 2);
    }
    for (const x of [4, 5, 6, 7, 9, 10, 11, 12]) site(x, 3, 1, 1, 0, (x + 2) % 6);
    site(4, 4, 10);
    site(4, 5, 9, 2);
    site(6, 4, 8, 2);
    site(9, 4, 14, 3);
    site(12, 4, 10);
    site(12, 5, 2);
    site(1, 7, 11, 2);
    site(1, 8, 4);
    site(14, 7, 12, 2);
    site(14, 8, 4);
    site(4, 7, 7, 2);
    site(5, 7, 10);
    site(6, 7, 1, 1, 2, 4);
    site(7, 7, 1, 1, 2, 5);
    site(9, 7, 1, 1, 2, 0);
    site(10, 7, 1, 1, 2, 3);
    site(11, 7, 10);
    site(12, 7, 7, 2);
    site(4, 8, 10);
    site(7, 8, 10);
    site(9, 8, 10);
    site(6, 9, 5);
    site(9, 9, 3);
    site(10, 9, 10);
    site(12, 9, 2);
    site(3, 11, 6, 1, 2);
    site(9, 11, 10);
    site(7, 11, 10);
    ops.push({ op: "priority", at: index(9, 4), priority: 2 });
    for (const at of new Set(ops.filter((o) => !o.k && o.op === "place").map((o) => o.at)))
      ops.push({ op: "rise", at });
    return ops;
  }

  // Integer half-step weights. A bucket queue gives us complete cost and
  // predecessor fields for the entry bridge and each staffed service.
  function distances(cells, starts) {
    const cost = new Int16Array(size).fill(32767);
    const parent = new Int16Array(size).fill(-1);
    const frontier = /** @type {number[][]} */ ([]);
    for (const from of starts) {
      cost[from] = 0;
      (frontier[0] ??= []).push(from);
    }
    for (let d = 0; d < frontier.length; d++)
      for (const pos of frontier[d] || []) {
        if (d !== cost[pos]) continue;
        for (const i of options[pos]) {
          const t = cells[i];
          if (!curtain.road(t)) continue;
          const n = d + (t.l === 2 ? 1 : 2);
          if (n < cost[i]) {
            cost[i] = n;
            parent[i] = pos;
            (frontier[n] ??= []).push(i);
          }
        }
      }
    return { cost, parent };
  }
  const nearest = (dist, ends) =>
    ends.reduce((best, t) => (best < 0 || dist.cost[t] < dist.cost[best] ? t : best), -1);
  function trace(parent, end) {
    const line = [end];
    while (parent[end] >= 0) line.push((end = parent[end]));
    return line.reverse();
  }
  function path(dist, end) {
    return end < 0 || dist.cost[end] === 32767 ? [] : trace(dist.parent, end);
  }
  // Blueprints never contain population, progress, inventory or risk.
  // A replay can only add paid placements to empty ground and pave the gate.
  // New residents must qualify for their own deed. A saved street carries
  // the facade and workshop charters, never household standing or grants.
  const design = (tiles) => tiles.map(({ at, k, r, c, l, priority, craft, permit }) => ({
    at, k, r, c, l: k === 1 ? 1 : l, priority, ...(craft !== undefined && { craft }),
    ...(k !== 1 && permit !== undefined && { permit }),
  }));
  function readDesign(list) {
    if (!Array.isArray(list) || list.length > ground.length || list.some((t) => !t || typeof t !== "object"))
      return null;
    const plan = design(list);
    if (!valid({ ...initial(), tiles: plan.map((t) => ({ ...t, h: 0, risk: 0 })) }, 3, true)) return null;
    return plan;
  }
  function applyDesign(tiles, list, hall) {
    const plan = readDesign(list);
    if (!plan) return null;
    const cells = ownerMap(tiles);
    if (!cells) return null;
    const ops = /** @type {any[]} */ ([]);
    let skipped = 0;
    for (const t of plan) {
      if (t.at === gate) {
        if (t.l === 2 && cells[gate].l === 1) ops.push({ op: "rise", at: gate });
        if (t.craft && !cells[gate].craft)
          ops.push({ op: "finish", at: gate, k: 0, craft: t.craft, c: t.c, r: cells[gate].r });
        continue;
      }
      const spec = types[t.k];
      if (hall < spec.hall || footprint(t.at, t.k, t.r).some((i) => cells[i])) {
        skipped++;
        continue;
      }
      const design = t.craft ? { craft: t.craft } : {};
      if (t.k === curtain.gate) ops.push({ ...place(t.at), ...design });
      ops.push({ ...place(t.at, t.k, t.r, t.c), ...design });
      for (let l = 1; l < Math.min(curtain.road(t) || t.k === 21 ? 2 : hall, t.l); l++)
        ops.push({ op: "rise", at: t.at, ...(l === 1 && t.permit && { permit: t.permit }) });
      if (t.priority !== 1) ops.push({ op: "priority", at: t.at, priority: t.priority });
    }
    return { ops, skipped };
  }
  const services = [2, 3, 7, 8, 9, 14];
  // The war table and the actual battle take the same snapshot as the
  // construction map. No service searches, wages or settlement are needed.
  function battery(tiles, lane) {
    const cells = tiles?.some(curtain.fort) ? ownerMap(tiles) : null;
    const chart = cells && curtain.chart(cells, tiles, around, xy, distances(cells, [gate]));
    return chart?.lanes[lane] ?? { hp: 0, power: 0 };
  }
  function network(tiles) {
    const cells = ownerMap(tiles);
    if (!cells || cells[gate]?.k !== 0) throw Error("街区缺少桥头");
    const bridge = distances(cells, [gate]);
    const roads = tiles.filter((t) => curtain.road(t) && bridge.cost[t.at] < 32767).map((t) => t.at);
    const fort = curtain.chart(cells, tiles, around, xy, bridge);
    const sites = tiles
      .filter((t) => t.k)
      .map((t) => {
        const taken = footprint(t.at, t.k, t.r);
        const doors = [
          ...new Set(taken.flatMap((i) => options[i].filter((j) => bridge.cost[j] < 32767))),
        ].sort((a, b) => a - b);
        const entry = fort && curtain.fort(t) ? fort.source[t.at] : nearest(bridge, doors);
        return {
          at: t.at,
          t,
          doors,
          entry,
          taken,
          linked: (t.k === 21 && t.l === 1) || entry >= 0,
          walk: path(bridge, entry),
          surroundings: /** @type {number[]} */ ([]),
          visits: /** @type {Array<{at:number,cost:number,route:number[]}>} */ ([]),
          reach: /** @type {Int16Array|null} */ (null),
        };
      });
    const by = new Map(sites.map((a) => [a.at, a]));
    for (const source of sites) {
      if (!source.linked) continue;
      const t = source.t;
      if (t.k === 1) {
        const [x, y] = xy(t.at);
        for (const spot of sites) {
          if (![5, 10, 12, 19].includes(spot.t.k) && !(spot.t.k === 21 && spot.t.l === 2)) continue;
          if (spot.taken.some((i) => Math.abs(x - (i % width)) + Math.abs(y - Math.floor(i / width)) <= 2))
            source.surroundings.push(spot.at);
        }
      }
      const f = types[t.k];
      if (!f.radius) continue;
      const dist = distances(cells, source.doors);
      source.reach = dist.cost;
      for (const target of sites) {
        if (target === source || !target.linked) continue;
        const k = target.t.k;
        if (k === 10 || k === 21 || curtain.fort(target.t) || !(k === 1 || t.k === 7 || (t.k === 2 && k === 8))) continue;
        const end = nearest(dist, target.doors),
          cost = dist.cost[end];
        if (cost <= reach(t) * 2) source.visits.push({ at: target.at, cost, route: path(dist, end) });
      }
      source.visits.sort((a, b) => a.cost - b.cost || a.at - b.at);
    }
    return { sites, by, bridge, cells, roads, fort, stores: sites.some((l) => l.t.k === 20) };
  }
  const reach = (t) => types[t.k].radius + 3 * (t.l - 1) + deeds.range(t);
  const capacity = (t) => (t.k === 3 ? 5 : t.k === 14 ? 4 : 6) * t.l;
  const staffed = (t) => (types[t.k].jobs ? types[t.k].jobs + t.l - 1 - deeds.relief(t) : 0);
  const danger = (t) => t.risk >= 100;
  function crew(net, spare) {
    const stages = net.sites.map((site) => ({
      ...site,
      team: 0,
      open: false,
      targets: /** @type {number[]} */ ([]),
      from: /** @type {(any|null)[]} */ (Array(types.length).fill(null)),
      need: /** @type {string[]} */ ([]),
      made: /** @type {string[]} */ ([]),
      production: /** @type {{kind:number,amount:number}[]} */ ([]),
      // Transient waybill. Each bit refers to a provision actually
      // credited to stores, or issued from stores to a shipwright.
      cargo: 0,
      levy: 0,
      score: 0,
      warded: false,
      meal: -1,
      plate: supper.plate(),
    }));
    const by = new Map(stages.map((l) => [l.at, l]));
    const homes = stages.filter((l) => l.t.k === 1);
    const regulars = 7;
    const residents = homes.reduce((n, h) => n + (h.linked && !danger(h.t) ? population(h.t) / 2 : 0), 0);
    const workers = regulars + spare + residents;
    let left = workers,
      vacancies = 0;
    const order = [1, 10, 7, 2, 3, 4, 5, 6, 20, 8, 9, 13, 11, 12, 15, 14, 19];
    const duty = stages
      .slice()
      .sort(
        (a, b) => b.t.priority - a.t.priority || order.indexOf(a.t.k) - order.indexOf(b.t.k) || a.at - b.at,
      );
    for (const l of duty) {
      const t = l.t,
        jobs = staffed(t);
      if (!l.linked) {
        l.need.push(t.k === curtain.wall ? "缺连通城门" : t.k === curtain.tower ? "缺亮起的墙段" : "街道未通桥头");
        continue;
      }
      if (danger(t)) {
        l.need.push("火情停用");
        continue;
      }
      if (!t.priority) {
        l.need.push("已停工");
        continue;
      }
      if (jobs > left) {
        vacancies += jobs;
        l.need.push("缺工 " + (jobs - left));
        continue;
      }
      l.open = true;
      l.team = jobs;
      left -= jobs;
    }
    const walks = /** @type {{k:number,from:number,to:number,path:number[],cost:number}[]} */ ([]);
    for (const k of services)
      for (const l of duty) {
        const t = l.t;
        if (!l.open || t.k !== k) continue;
        if (k === 8 && !l.from[2]) {
          l.need.push("等井亭送水");
          l.open = false;
          continue;
        }
        const list =
          k === 7 ? l.visits.slice().sort((a, b) => by.get(b.at).t.risk - by.get(a.at).t.risk) : l.visits;
        for (const v of list) {
          const dest = by.get(v.at);
          if (dest.from[k] || (k !== 7 && danger(dest.t))) continue;
          dest.from[k] = l;
          if (k === 7) dest.warded = true;
          l.targets.push(v.at);
          walks.push({ k, from: l.at, to: v.at, path: v.route, cost: v.cost });
          if (l.targets.length >= capacity(t)) break;
        }
      }
    for (const home of homes) {
      for (const i of home.surroundings) {
        const t = by.get(i);
        if ((t.t.k === 10 || t.t.k === 21) && t.linked) home.score++;
        else if (t.open) home.score--;
      }
    }
    return { stages, by, homes, workers, regulars, residents, spare, vacancies, left, walks };
  }
  const provisions = ["小麦", "面包", "亚麻", "布匹", "黏土", "陶器", "鲜鱼", "香料"];
  // Old city households have already been supplied. A reserve is drawn
  // from what remains on those shelves, never from newly made goods.
  function settle(
    c, net, spare, season, capacity, out,
    shift = crew(net, spare),
    stores = larder.begin(shift),
    /** @type {{serve:(p:any, n:number, open:boolean, held:number)=>{prior:number, issued:number}, close:()=>{opened:number, cut:number}}|null} */ table = null,
  ) {
    const b = c.south;
    const work = shift;
    engine.shift(c, work);
    const night = emptyNight();
    const stock = c.goods;
    const reserve = stock.map((n) => Math.floor(n * [0.3, 0, 0.6][b.rules]));
    const free = (i) => stock[i] - reserve[i];
    const shortage = (i, needed) => (stock[i] >= needed ? provisions[i] + "已预留" : "缺" + provisions[i]);
    const remove = (i, n) => {
      stock[i] -= n;
      out.used[i] += n;
    };
    const produce = (l, i, n) => {
      const credit = clamp(n, 0, Math.max(0, capacity - stock[i]));
      stock[i] += credit;
      out.harvest[i] += credit;
      out.waste[i] += n - credit;
      if (n > credit) l.need.push(provisions[i] + "仓满");
      if (credit) {
        l.cargo |= 1 << i;
        l.production.push({kind:i,amount:credit});
        l.made.push(provisions[i] + " +" + credit);
      }
      return credit;
    };
    night.unfilled = work.vacancies;
    night.tick = Math.min(cap, c.day + 1);
    for (const l of work.stages) {
      if (!l.open) continue;
      const t = l.t;
      if (t.k === 4) night.harvest += produce(l, 0, t.l * [3, 3, 4, 2][season] + deeds.extra(t));
      if (t.k === 6) night.fish += produce(l, 6, t.l * (season === 3 ? 1 : 2) + deeds.extra(t));
      if (t.k === 13) {
        if (produce(l, 7, t.l + deeds.extra(t))) night.trade |= 1;
        produce(l, (c.day + t.at) % 2 === 0 ? 2 : 4, t.l * 2);
      }
    }
    for (const l of work.stages) {
      if (!l.open) continue;
      const t = l.t,
        input = t.k === 5 ? 0 : t.k === 11 ? 2 : t.k === 12 ? 4 : -1;
      if (input < 0) continue;
      const amount = input === 0 ? 3 : 2;
      const n = Math.max(
        0,
        Math.min(t.l, Math.floor(free(input) / 2), Math.floor((capacity - stock[input + 1]) / amount)),
      );
      if (n < t.l) {
        // Report the next whole batch's bottleneck. Two free spaces
        // cannot hold three loaves even when a mill has plenty of grain.
        const space = capacity - stock[input + 1] - n * amount;
        if (space < amount)
          l.need.push(provisions[input + 1] + (space > 0 ? "需腾 " + (amount - space) + " 格" : "仓满"));
        if (free(input) < (n + 1) * 2) l.need.push(shortage(input, (n + 1) * 2));
      }
      if (!n) continue;
      remove(input, 2 * n);
      const made = produce(l, input + 1, n * amount + (n === t.l ? deeds.extra(t) : 0));
      if (input === 0) night.bread += made;
      else night.trade |= input === 2 ? 2 : 4;
    }
    const homes = work.homes;
    // Stretch the ten founding meals over ten nights. The old town has
    // eaten first. Protect only the part of its remaining start-up reserve
    // that tonight's basic service would actually use, at most two loaves.
    // No advance assistance for seconds, a raised reserve or private stores.
    let held = 0;
    const shelf = stock[1] + stock[6], rate = supper.rate(c);
    if (table && c.comfort && c.day < 10 && b.rules !== 2 && rate <= 2 && shelf &&
        !stores.some((l) => l.granary.left && larder.food(l.t))) {
      const reachable = homes.filter((l) => l.open && l.from[3]).length;
      const meals = Math.ceil((reachable * rate - Number(!!b.last.supper?.half)) / 2);
      const available = free(1) + free(6);
      const produced = out.harvest[1] + out.harvest[6] - (out.relief || 0);
      const previous = c.edict?.last?.end;
      const floor = Math.min(9 - c.day, previous ? previous[0] + previous[1] : 10);
      if (meals > produced && available >= Math.min(meals, shelf) && shelf - meals < floor) {
        const due = Math.max(0, meals - (2 - (out.relief || 0)));
        held = Math.max(0, Math.min(floor, shelf - due));
      }
    }
    const issue = held ? (i) => stock[1] + stock[6] <= held ? 0 : free(i) : free;
    const counter = supper.deliver(c, work, stores, night, issue, remove);
    // Serve relief only after all scheduled wagons, including private
    // granary runs. It is eaten at the counter, never loaded on a cart.
    if (table) {
      for (let i = 0; i < homes.length; i++) {
        const l = homes[(i + c.day) % homes.length], p = l.plate;
        const { prior, issued } = table.serve(p, 1, l.open && l.from[3] && !counter.half, held);
        if (prior && p.marketBread) {
          p.marketBread -= prior;
          if (!p.marketBread) p.market &= ~(1 << 1);
        }
        if (issued) {
          counter.loaves += issued * 2;
          if (!supper.short(l)) counter.hungry--;
          l.meal = p.bread >= p.fish ? 1 : 6;
        }
        if (prior || issued) p.relief = prior + issued;
      }
      const { opened, cut } = table.close();
      night.used += opened;
      if (cut) counter.half = 1;
    }
    let served = 0, watched = 0, schooled = 0, shows = 0;
    for (let i = 0; i < homes.length; i++) {
      const l = homes[(i + c.day) % homes.length],
        t = l.t,
        tier = grade(t.h);
      let missingCloth = false;
      const add = (s) => l.need.push(s);
      if (!l.from[2]) add("未送水");
      if (supper.short(l)) {
        if (l.plate.food) add("缺餐 " + (l.plate.need - l.plate.food) + " 份");
        else if (!l.from[3]) add("未配送");
        else if (l.open) add(stock[1] || stock[6] ? "口粮已预留" : "面包或鱼");
      }
      const basic = l.open && !supper.short(l) && !!l.from[2];
      if (basic) {
        // Housing and taxes reflect the actual meal. Contract thresholds
        // count only homes supplied without an emergency serving.
        if (!l.plate.relief) {
          served++;
          if (l.warded) watched++;
          if (l.from[9] && tier >= 2) schooled++;
          if (l.from[14] && tier === 3) shows++;
        }
        night.served++;
        if (l.warded) night.watched++;
        if (l.from[14]) {
          night.shows += tier === 3 ? 1 : 0;
          l.levy += 2;
        }
        if (tier >= 1) {
          if (!l.from[8]) add("需要浴场");
          if (l.score < 0) add("窑炉噪声");
          if (tier >= 2 || t.h >= 9) {
            if (!l.from[9]) add("需要授课");
            else if (tier >= 2) night.schooled++;
            if (!l.warded) add("需要巡防");
            if (l.score < 1) add("景观不足");
          }
          if (!l.from[14] && !c.festival) {
            for (const [min, item, gap] of [
              [1, 3, 3],
              [2, 5, 4],
              [3, 7, 2],
            ]) {
              if (tier < min || (t.at + c.day) % gap) continue;
              if (free(item) < 1) {
                if (item === 3) missingCloth = true;
                add(shortage(item, 1));
              } else remove(item, 1);
            }
          }
        }
        l.levy += [1, 2, 3][c.tax] * (1 + tier) + deeds.income(t);
      }
      if (!basic) night.unhealthy++;
      const normal = c.tax === 0 ? 2 : c.tax === 2 && c.day % 2 ? 0 : 1;
      const gain = c.festival ? 3 : Math.max(0, normal + (counter.units === 4 ? 1 : counter.units === 1 ? -1 : 0));
      // Starting households can always move in. Lower tiers are sustainable
      // without schools and baths. They cap progression instead of depopulating.
      if (!basic) t.h = Math.max(0, t.h - (c.comfort && supper.short(l) ? 1 : 2));
      else if (l.need.length) {
        const blocked = tier === 1 && t.h === 9 && l.from[8] && l.score >= 0 && !missingCloth;
        if (!blocked) t.h = Math.max(5, t.h - 1);
      } else {
        const next = clamp(t.h + gain, 1, 19);
        t.h = t.h < 5 ? Math.min(5, next) : t.h < 9 ? Math.min(9, next) : next;
      }
      night.homes += t.h ? 1 : 0;
      night.pop += population(t);
      night.coin += l.levy;
    }
    for (const l of work.stages) {
      const t = l.t;
      if (t.k === 15 && l.open) {
        const progress = Math.min(t.l, free(3), free(5));
        if (progress < t.l) {
          if (free(3) === progress) l.need.push(shortage(3, progress + 1));
          if (free(5) === progress) l.need.push(shortage(5, progress + 1));
        }
        if (progress) {
          remove(3, progress);
          remove(5, progress);
          l.cargo = (1 << 3) | (1 << 5);
          b.keels += progress;
          l.made.push("船材 +" + progress);
          if (b.keels >= 4) {
            b.keels -= 4;
            b.ships = Math.min(cap, b.ships + 1);
            night.launch++;
            c.seals = Math.min(cap, c.seals + 1);
            night.coin += 36;
            l.made.push("交船 +1");
          }
        }
      }
      if (t.k === 10 || t.k === 21 || curtain.fort(t)) continue;
      if (l.warded || (t.k === 7 && l.open)) {
        if (danger(t)) night.extinguished++;
        t.risk = danger(t) ? 22 : Math.max(0, t.risk - 23);
      } else if (danger(t)) t.risk = c.comfort || t.risk === 100 ? 42 : t.risk - 1;
      else if (l.open) {
        const hazard = [5, 12, 15, 19].includes(t.k) ? 14 : t.k === 1 ? 5 + grade(t.h) : 4;
        const rise = hazard + (season === 1 ? 3 : 0) - (net.fort?.cover.has(t.at) ? 3 : 0);
        // Alternate rounding of odd increments without adding a hidden
        // fractional meter to saves. An incident blocks the following shift.
        t.risk += c.comfort ? Math.floor((rise + (c.day + t.at) % 2) / 2) : rise;
        if (t.risk >= 100) t.risk = c.comfort ? 100 : 102;
      } else t.risk = Math.max(0, t.risk - 2);
      if (danger(t)) night.lit++;
    }
    night.coin = Math.max(0, Math.min(night.coin, cap - c.bank - out.tax));
    out.tax += night.coin;
    b.peak = Math.max(b.peak, night.pop);
    b.ticks = Math.min(cap, b.ticks + 1);
    const earned = [
      served >= 2,
      night.bread > 0 && night.harvest > 0,
      watched >= 6,
      schooled >= 4,
      night.trade === 7,
      b.ships >= 3,
      shows >= 6 && !night.lit,
    ];
    for (let i = 0; i < earned.length; i++) if (earned[i]) b.achieved |= 1 << i;
    night.ready = b.achieved & ~b.claim;
    b.last = night;
    return work;
  }
  return {
    width,
    architect,
    deeds,
    curtain,
    engine,
    larder,
    supper,
    battery,
    height,
    size,
    cell,
    shore,
    gate,
    xy,
    index,
    address,
    coordinate,
    walking,
    land,
    ground,
    options,
    around,
    point,
    grade,
    rankName,
    population,
    household,
    types,
    colors,
    paint,
    moods,
    sets,
    titles,
    rules,
    challenges,
    provisions,
    initial,
    clone,
    valid,
    ownerMap,
    footprint,
    sizeOf,
    place,
    change,
    quote,
    commit,
    stroke,
    reconnect,
    paving,
    pavingCost,
    avenue,
    settlement,
    quarter,
    design,
    readDesign,
    applyDesign,
    regulate,
    claim,
    network,
    distances,
    services,
    reach,
    capacity,
    staffed,
    danger,
    crew,
    settle,
  };
})();
if (typeof module !== "undefined") module.exports = FrostBorough;
