"use strict";
// The draft is an undoable sequence of operations. The live town advances
// independently, so only its current version can accept a quote.
const FrostSouth = (() => {
  const B = FrostBorough,
    C = FrostCivic,
    ui = FrostQuayside,
    drafts = typeof FrostQuayDraft === "undefined" ? null : FrostQuayDraft,
    S = Art.survey;
  const keys = ["KeyW", "KeyS", "KeyA", "KeyD", "ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"];
  function designing(d, baseBuilding = false) {
    // F6 keeps the ordinary build camera on underneath the desk. Only use
    // that flag for the old town, where there is no desk to inspect.
    if (!d) return !!baseBuilding;
    // A move out and back (or laying then removing the same street) leaves
    // an undo history but no construction bill. Do not hold back the town.
    return !d.sally &&
      (["studio", "advance", "works"].includes(d.dialog) || d.mode !== "inspect" || !!d.q?.changed);
  }
  function stockKey(s) {
    return s.stock.join("/") + "/" + s.civic.tick + "/" + Number(s.paused);
  }
  const cost = (q) => q.payment;
  // The counter can split the last portion. Household ledgers record the
  // half actually eaten while the warehouse lists whole loaves taken down.
  // Never infer meals or wages from a net stock change after commerce.
  function ticket(forecast) {
    const ledger = forecast.result.ledger, town = forecast.next.civic;
    const work = ledger.south, night = town.south.last, r = town.edict?.last;
    const old = { need: 0, bread: 0, fish: 0, cut: 0, short: 0, tax: 0 };
    for (const home of ledger.ledgers) {
      old.bread += home.bread;
      old.fish += home.fish;
      old.need += home.need;
      old.tax += home.tax;
      if (home.food < home.need) old.short++;
      if (home.missing.includes("供水") || home.missing.includes("配送")) old.cut++;
    }
    // Demand is for all hands called up tonight. Training, a shortage
    // of cloth, pay or rations can leave some of those hands off duty.
    const army = {
      bread: r?.army[0] || 0, fish: r?.army[1] || 0, call: r?.watch || 0,
      duty: r?.duty || 0, wage: r?.wage || 0, hands: r?.hands || 0,
      need: Math.ceil((r?.hands || 0) / 2), trained: r?.trained || 0, reserve: r?.reserve || 0,
      joint: !!r?.joint, bridge: !!r?.bridge, grant: r?.grant || 0, aid: r?.aid || 0,
    };
    const tray=night.supper;
    const south = { need: 0, bread: 0, fish: 0, tax: 0, tray };
    for (const l of work.homes) {
      south.bread+=l.plate.bread;
      south.fish+=l.plate.fish;
      south.need+=l.plate.need;
      south.tax += l.levy;
    }
    // Ship launches are also credited to night.coin, but cannot fund a watch.
    south.tax = Math.min(south.tax, night.coin);
    return { old, army, south, half: r?.half || 0 };
  }
  function inspect(d, staged = null) {
    const s = d.view.game.s,
      c = s.civic;
    d.b = c.south || B.initial();
    d.season = C.season(c);
    d.day = c.day;
    d.revision = d.b.revision;
    d.stockKey = stockKey(s);
    d.q = staged ?? B.quote(s, d.history.flat());
    d.baseStock = c.open ? c.goods : C.openingGoods();
    const model = {
      ...s,
      civic: { ...c, open: true, goods: d.baseStock, south: { ...d.b, tiles: d.q.tiles } },
    };
    const route = Frost.route(s);
    const forecast = C.outlook(model, route);
    d.ticket = ticket(forecast);
    d.work = forecast.result.ledger.south;
    if (d.dispatch) d.dispatch = Art.procession.trace(d.work, d.dispatch);
    d.future = forecast.next.civic;
    // Keep the last service before ignition distinct from a closed
    // building. A fire put out tonight still prevents today's delivery.
    d.net = B.network(d.q.tiles);
    d.fires = { now: [], next: [] };
    for (const l of d.work.stages) {
      if (B.danger(l.t)) d.fires.next.push(l.at);
      l.t = d.net.cells[l.at];
      if (B.danger(l.t)) d.fires.now.push(l.at);
    }
    if (d.dialog === "goods") d.week = C.outlook(model, route, C.pace * 7 - c.tick).next.civic;
    if (d.dialog === "works") reviewWorks(d);
    if (d.dialog === "resume") d.paper = drafts?.preview(d.view.game);
    d.population = d.work.homes.reduce((n, l) => n + B.population(l.t), 0);
  }
  function update(d, force = false, staged = null) {
    if (force) inspect(d, staged);
    if (d.selected >= 0 && d.net.cells[d.selected]) d.selected = d.net.cells[d.selected].at;
    if (d.mode !== "inspect" || d.dispatch?.from !== d.selected) d.dispatch = null;
    if (d.path && !d.work.by.get(d.selected)?.from[d.path]) d.path = 0;
    ui.render(d);
    if (!d.viewport) S.fit(d, "plan");
    S.update(d, force);
    d.view.gl.domElement.style.cursor = d.mode === "inspect" ? "grab" : "crosshair";
    if (d.hover >= 0) preview(d, d.hover);
  }
  function clear(d) {
    if (d.drag) release(d);
    d.selected = -1;
    d.dispatch = null;
    d.mode = "inspect";
    d.preview = null;
    d.path = 0;
    d.menu = false;
    d.moveFrom = -1;
    d.layer = "";
    d.hover = -1;
  }
  function stage(d, ops, loc = -1) {
    if (!ops.length) return false;
    const q = B.quote(d.view.game.s, d.history.flat().concat(ops));
    if (q.error) {
      d.api.say(q.error);
      return false;
    }
    if (q.stamp === d.q.stamp) return false;
    d.history.push(ops);
    d.futureOps.length = 0;
    d.selected = loc;
    d.path = 0;
    if (d.mode === "move") {
      d.mode = "inspect";
      d.moveFrom = -1;
    }
    d.api.note(168, 77, 0.109, "triangle", 0.099);
    // Use the quote already computed for this exact synchronous edit.
    // Confirmation and later revisions still reprice the whole drawing.
    update(d, true, q);
    return true;
  }
  function dialog(d, name) {
    release(d);
    const leaving = d.dialog === "works" && name !== "works";
    d.menu = false;
    d.requisition = null;
    d.dialog = name;
    if (name==="folio") {
      d.keys.clear();
      FrostFolioDesk.begin(d);
    } else d.folio=null;
    if (!["studio","advance"].includes(name)) d.studio = null;
    d.hover = -1;
    d.preview = null;
    if(name!=="swapWard")d.wardStore=null;
    if(name!=="yard") d.yardNote=null;
    if (["goods", "confirm", "yard", "larder", "survey", "works"].includes(name)) inspect(d);
    if (name !== "survey") d.survey = null;
    if (name !== "larder") d.grain = null;
    if (name === "resume") d.paper = drafts?.preview(d.view.game);
    else if (!["dropDraft", "replaceDraft"].includes(name)) d.paper = null;
    d.estimate = name === "confirm" ? d.q : null;
    ui.render(d);
    if (leaving) {
      Object.assign(d, d.works.camera);
      d.works = null;
      S.position(d);
    }
  }
  // Keep a stable address while the town advances. A quote or forecast
  // that changed between display and key-down must be reviewed again.
  const supplyKey = (s) => JSON.stringify([s.civic.goods, Frost.route(s), s.company?.itinerary]);
  function workPage(d, index) {
    const w = d.works,
      report = w.report;
    const pick = report.offers[index];
    // Only simulate the week for the displayed offer. Cycling back to
    // the same page reuses its rows until the town or a delivery changes.
    if (pick && !w.weeks.has(index))
      w.weeks.set(index, FrostQuayWorks.week(d.view.game.s, d.history.flat().concat(pick.ops)));
    const week = w.weeks.get(index);
    const check = JSON.stringify([
      report.day,
      report.revision,
      report.hall,
      report.before,
      pick,
      w.base,
      week,
    ]);
    const changed = w.check !== undefined && check !== w.check;
    Object.assign(w, { index, pick, week, check });
    return changed;
  }
  function reviewWorks(d) {
    const w = d.works,
      s = d.view.game.s,
      prior = d.history.flat();
    const report = FrostQuayWorks.plan(s, prior);
    const id = JSON.stringify(w.pick?.ops);
    const index = Math.max(
      0,
      report.offers.findIndex((o) => JSON.stringify(o.ops) === id)
    );
    w.report = report;
    w.supply = supplyKey(s);
    w.base = FrostQuayWorks.week(s, prior);
    w.weeks = new Map();
    const changed = workPage(d, index);
    if (changed) {
      w.changed = true;
      // During resupply the comparison strip is detached. Measuring its
      // space now would crop the map on return to the improvement list.
      if (!d.requisition) S.fit(d, "works");
    }
    return changed;
  }
  function works(d, cmd, step) {
    if (cmd === "works") {
      if (d.dialog || d.clean) return;
      d.works = { camera: { pose: { ...d.pose }, fitMode: d.fitMode, follow: d.follow } };
      dialog(d, "works");
      Object.assign(d.pose, { pitch: 1.013, a: -0.251 });
      return S.fit(d, "works");
    }
    const w = d.works;
    if (d.dialog !== "works" || !w?.pick) return;
    if (cmd === "worksStep" && Math.abs(step) === 1) {
      const { offers } = w.report;
      workPage(d, (w.index + step + offers.length) % offers.length);
      w.changed = false;
      return ui.render(d);
    }
    if (cmd !== "worksUse") return;
    if (reviewWorks(d) || !w.pick?.afford) return ui.render(d);
    const { ops, at } = w.pick;
    dialog(d, "");
    clear(d);
    if (stage(d, ops, at)) {
      S.fit(d, "plan");
      d.api.say("已加入图纸 · I 继续改善 · Ctrl+Z 撤销 · Enter 核价");
    }
  }
  function select(d, at, zoom = false, dispatch = null) {
    clear(d);
    if (B.land(at)) {
      d.selected = d.net.cells[at]?.at ?? at;
      if (d.net.cells[at]?.k === 20) d.tab = 1;
      if (B.curtain.fort(d.net.cells[at]) || d.net.cells[at]?.k === 19) d.tab = 4;
      if (dispatch?.from === d.selected) d.dispatch = Art.procession.trace(d.work, dispatch);
      else if (dispatch?.to === d.selected && d.net.cells[d.selected]?.k === 1) d.path = dispatch.k;
      if (zoom) S.focus(d, d.selected, true);
    }
    update(d);
  }
  function street(d, at, pave) {
    const cells = d.net.cells;
    const t = cells[at];
    const from = d.drag?.pave && d.drag.moved ? d.drag.start : at;
    const route = pave ? B.paving(d.net, from, at) : B.reconnect(d.net, at);
    let error = "", label = "";
    if (!route.length) {
      if (pave) error = B.curtain.road(t) ? "两端未连通 · 请先铺路" : "请拖到另一格街道";
      else if (t.k === 21 && t.l === 1) label = "私人庭院不用临街";
      else if (d.net.by.get(t.at)?.linked) label = "已接通桥头";
      else if (t.k === B.curtain.wall) error = "城墙需要连接城门";
      else if (t.k === B.curtain.tower) error = "烽塔需要紧邻已通的墙段";
      else error = "无法接到桥头 · 请留出通道";
    }
    const marks = route.filter((i) => (pave ? cells[i].l === 1 : !cells[i]));
    const ops = marks.map((i) => (pave ? { op: "rise", at: i, k: cells[i].k } : B.place(i)));
    if (marks.length) {
      const n = marks.length, rate = pave ? B.pavingCost : B.types[0].cost;
      const materials = pave ? "铁 " + n * rate[1] : "木 " + n * rate[0];
      label = (pave ? "铺石 " : "接路 ") + n + " 格 · " + materials + " 金 " + n * rate[4];
    } else if (route.length) label = "已是石板路";
    return { route, marks: error ? [at] : marks, ops, label, error };
  }
  function preview(d, at) {
    d.hover = at;
    d.preview = null;
    if (d.mode === "inspect" || d.dialog || d.clean || !B.land(at)) return;
    if(d.mode==="stamp"){
      d.preview=FrostQuayPatterns.stamp(d,at);
      return;
    }
    const { net, mode, k, r, color } = d;
    let marks = [at],
      subject = null,
      ops = [],
      error = "",
      label = "";
    if (mode === "place" && !k) {
      const from = d.drag?.road ? d.drag.start : at;
      if (from === at && net.cells[at]?.k) {
        d.preview = street(d, at, false);
        return;
      }
      const route = B.stroke(d.q.tiles, from, at);
      if (!route.length) error = "不能穿过建筑";
      else {
        marks = route;
        ops = route.filter((i) => !net.cells[i]).map((i) => B.place(i));
        label = ops.length ? "铺路 " + ops.length + " 格" : "已有街道";
      }
    } else if (mode === "rise" && (B.curtain.road(net.cells[at]) || (d.drag?.pave && d.drag.moved))) {
      d.preview = street(d, at, true);
      return;
    } else if (mode === "place" && k === B.curtain.wall) {
      const from = d.drag?.road ? d.drag.start : at;
      const plan = B.curtain.trace(net, from, at, color, B);
      ({ marks, ops, error } = plan);
      const lane = B.curtain.lane(B.xy(at)[0]);
      label = B.address(at) + " · " + B.curtain.names[lane] + " · 新筑 " + ops.length + " 段";
      if (ops.length === 1) subject = { ...ops[0], l: 1, h: 0 };
    } else if (mode === "place" || mode === "move") {
      const move = mode === "move";
      const t = move ? net.cells[d.moveFrom] : null;
      if (move && !t) return;
      const op = move ? { op: "move", at, from: d.moveFrom, r } : B.place(at, k, r, color);
      ops = [op];
      subject = move ? { ...t, at, r } : { ...op, l: 1, h: 0, risk: 0, priority: 1 };
      marks = B.footprint(at, k, r);
      label = B.address(at) + " · " + B.types[k].name;
      if (k === B.curtain.tower) label += " · " + B.curtain.names[B.curtain.lane(B.xy(at)[0])];
      error = B.change(
        d.q.tiles.map((u) => ({ ...u })),
        op,
        d.view.game.hall,
      );
    } else {
      const t = net.cells[at],
        op = { op: mode, at };
      if (t) marks = B.footprint(t.at, t.k, t.r);
      error = B.change(
        d.q.tiles.map((u) => ({ ...u })),
        op,
        d.view.game.hall,
      );
      if(mode==="rise" && t?.k===1 && !t.permit && !B.deeds.needs(t,2,d.view.game.hall)) error="";
      ops = [op];
      label = t ? (mode === "remove" ? "拆除" : "升级") + ui.plotName(t) : "空地";
      if (t?.k === B.curtain.gate && mode === "remove") label = "拆门保留街道";
    }
    d.preview = { marks, subject, ops, error, label };
  }
  function point(d, x, y, face = false) {
    const idx = S.lot(d, x, y, face);
    // Many pointer events land on the same square. Always start a fresh
    // route for a new drag, then keep it until the endpoint changes.
    const drag = d.drag?.road ? d.drag : null;
    if (idx !== d.hover || (drag && drag.end !== idx) || (!d.preview && d.mode !== "inspect")) {
      preview(d, idx);
      if (drag) drag.end = idx;
    }
    return idx;
  }
  function release(d) {
    if (d.sally) FrostSallyDesk.blur(d);
    const id = d.drag?.id,
      canvas = d.view.gl.domElement;
    if (id !== undefined && canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id);
    if (d.drag?.road) {
      d.hover = -1;
      d.preview = null;
    }
    d.drag = null;
    d.keys.clear();
    canvas.style.cursor = d.mode === "inspect" ? "grab" : "crosshair";
  }
  function down(v, e) {
    const d = v.south;
    if (d.sally) return FrostSallyDesk.down(d, e);
    if (d.dialog || d.drag) return;
    e.preventDefault();
    if (e.button === 2) {
      if (!d.clean) {
        clear(d);
        update(d);
      }
      return;
    }
    if (e.button !== 0 && e.button !== 1) return;
    const x = e.clientX,
      y = e.clientY,
      at = point(d, x, y);
    const pave = e.button === 0 && d.mode === "rise" && B.curtain.road(d.net.cells[at]);
    const road =
      pave ||
      (e.button === 0 &&
        ((d.mode === "place" && (!d.k || d.k === B.curtain.wall)) ||
          (d.mode === "stamp" && d.brush !== "house" && B.land(at))));
    d.drag = { id: e.pointerId, x, y, startX: x, startY: y, button: e.button, road, pave, start: at, moved: false };
    v.gl.domElement.setPointerCapture(e.pointerId);
    if (d.mode === "inspect" || e.button === 1) v.gl.domElement.style.cursor = "grabbing";
  }
  function travel(j, x, y) {
    if (j.moved || Math.hypot(x - j.startX, y - j.startY) <= 4) return;
    j.moved = true;
    // Crossing both a tile edge and the drag threshold can take two
    // pointer events. Never reuse a single-lot upgrade as a street stroke.
    if (j.pave) j.end = null;
  }
  function move(v, e) {
    const d = v.south,
      j = d.drag;
    if (d.sally) return FrostSallyDesk.move(d, e);
    if (d.dialog) return;
    const x = e.clientX,
      y = e.clientY;
    if (j && j.id === e.pointerId) {
      travel(j, x, y);
      const dx = x - j.x,
        dy = y - j.y;
      j.x = x;
      j.y = y;
      if (j.button === 1) {
        S.orbit(d, -dx * 0.006, dy * 0.004);
        ui.render(d, "rail");
        return;
      }
      if (j.moved && (d.mode === "inspect" || d.clean)) {
        const scale = d.pose.h / v.h;
        S.pan(d, -dx * scale, -dy * scale);
        return;
      }
    }
    point(d, x, y);
  }
  function up(v, e) {
    const d = v.south,
      j = d.drag;
    if (d.sally) return FrostSallyDesk.up(d, e);
    if (!j || j.id !== e.pointerId) return;
    travel(j, e.clientX, e.clientY);
    if (v.gl.domElement.hasPointerCapture(j.id)) v.gl.domElement.releasePointerCapture(j.id);
    v.gl.domElement.style.cursor = d.mode === "inspect" ? "grab" : "crosshair";
    if (d.dialog || d.clean || j.button !== 0 || e.type !== "pointerup" || (j.moved && !j.road)) {
      d.drag = null;
      d.hover = -1;
      d.preview = null;
      return;
    }
    const x = e.clientX,
      y = e.clientY;
    // A paving drag follows the highlighted ground, never a roof in front
    // of it. Building clicks keep their ordinary facade hit test.
    const paving = j.pave && j.moved;
    const at = point(d, x, y, !paving && ["inspect", "remove", "rise"].includes(d.mode));
    d.drag = null;
    if (d.mode === "inspect") {
      const now = performance.now(),
        prev = d.lastPick;
      const twice = prev && now - prev.time < 488 && Math.hypot(x - prev.x, y - prev.y) < 6;
      d.lastPick = { x, y, time: now };
      select(d, at, twice);
      return;
    }
    if (at < 0) return;
    if (!paving && d.mode==="rise" && d.net.cells[at]?.k===1 && !d.net.cells[at].permit) {
      select(d,at);
      return act(d,"advance");
    }
    const h = d.preview;
    if (j.road) {
      d.hover = -1;
      d.preview = null;
    }
    if (!h || h.error) {
      if (h?.error) d.api.say(h.error);
      return;
    }
    if (d.mode === "move" && h.subject?.at === d.moveFrom && h.subject.r === d.net.cells[d.moveFrom].r) {
      select(d, d.moveFrom);
      return;
    }
    if (h.ops.length) {
      const loc = d.mode === "move" ? at : -1;
      d.hover = -1;
      d.preview = null;
      stage(d, h.ops, loc);
    }
  }
  function requestExit(d, destination = "") {
    d.destination = destination;
    if (d.q.changed || d.q.error || (d.resumed && d.futureOps.length)) {
      if (d.clean) toggleClean(d);
      return dialog(d, "leave");
    }
    done(d);
  }
  function stash(d, replace = false) {
    if (!drafts || !(replace ? d.dialog === "replaceDraft" : ["leave", "confirm"].includes(d.dialog))) return;
    const g = d.view.game;
    if (!replace && drafts.available(g)) {
      d.paper = drafts.preview(g);
      return dialog(d, "replaceDraft");
    }
    const error = drafts.store(g, d, replace ? d.paper?.id : 0);
    if (error) {
      d.destination = "";
      dialog(d, "");
      update(d, true);
      return d.api.say(error);
    }
    done(d);
    d.api.say("图纸已暂存 · " + (g.s.paused ? "小队仍在休整 · " : "") + "回港按 F6 续建 · 重载或读档后失效", 4200);
  }
  function resume(d, cmd) {
    if (!drafts || d.history.length || d.futureOps.length) return;
    const g = d.view.game;
    if (cmd === "resume" && (!d.dialog || d.dialog === "plans")) {
      if (drafts.available(g)) dialog(d, "resume");
      return;
    }
    if (cmd === "dropDraft" && d.dialog === "resume") return dialog(d, "dropDraft");
    if (cmd === "dropNow" && d.dialog === "dropDraft") {
      const dropped = drafts.drop(g, d.paper?.id);
      d.stored = drafts.available(g);
      dialog(d, "");
      return d.api.say(dropped ? "已放弃暂存图纸" : "暂存图纸已变化，请重新核对");
    }
    if (cmd !== "restore" || d.dialog !== "resume" || !d.paper || d.paper.error) return;
    const sheet = drafts.resume(g, d.paper.id);
    if (!sheet) return update(d, true);
    // Always re-run the desk's inspection against the new day. The
    // restored drawing has no approval, departure or active pointer.
    clear(d);
    Object.assign(d, sheet, { dialog: "", destination: "", estimate: null, paper: null, stored: false, resumed: true });
    update(d, true);
    S.fit(d, "plan");
    d.api.say("图纸已恢复 · Ctrl+Z 撤销 · Enter 重新核价");
  }
  function done(d) {
    const { api, destination } = d;
    stop(d.view);
    api.leave(destination, d.arrival);
  }
  function undo(d, back) {
    const take = back ? d.history : d.futureOps,
      give = back ? d.futureOps : d.history;
    const last = take.pop();
    if (!last) return;
    give.push(last);
    // Keep a drawing brush on the pointer across a correction so the
    // next drag can continue the same street or garden.
    if (d.mode === "stamp") {
      release(d);
      d.hover = -1;
      d.preview = null;
    } else clear(d);
    update(d, true);
    d.api.note(back ? 279 : 462, 324);
  }
  function toggleClean(d) {
    d.clean = !d.clean;
    d.preview = null;
    d.hover = -1;
    d.menu = false;
    ui.render(d);
    S.position(d);
    S.update(d);
    if (d.clean) d.api.say("按 H 或 Esc 恢复界面", 1700);
  }
  function blueprints(d, which, list=d.library) {
    d.dialog = "";
    d.folio=null;
    let changes = [];
    if (which === "village") changes = B.settlement();
    else if (which === "metropolis") changes = B.quarter();
    else if (which === "blueprintUse") {
      const reuse = B.applyDesign(d.q.tiles, list, d.view.game.hall);
      if (reuse?.ops.length) {
        changes = reuse.ops;
        if (reuse.skipped) d.api.say("已跳过 " + reuse.skipped + " 处占用地块或未解锁设施");
      } else d.api.say("没有可添加的建筑");
    }
    clear(d);
    ui.render(d);
    if (stage(d, changes)) {
      S.fit(d, "plan");
      d.api.note(254, 519, 0.249);
    }
  }
  function saveBlueprint(d) {
    const list = B.design(d.b.tiles);
    try {
      localStorage.setItem(FrostFolio.library, JSON.stringify(list));
      d.library = list;
      d.api.say("本机图纸已保存 · " + list.length + " 处");
    } catch {
      d.api.say("无法保存图纸，请检查本机存储空间");
    }
    dialog(d, "");
  }
  function back(d) {
    if (d.dialog) {
      d.destination = "";
      dialog(d, "");
    } else if (d.clean) toggleClean(d);
    else if (d.menu) {
      d.menu = false;
      ui.render(d);
    } else if (d.mode !== "inspect" || d.selected >= 0 || d.layer) {
      clear(d);
      update(d);
    } else requestExit(d);
  }
  function build(d) {
    const g = d.view.game;
    if (d.dialog !== "confirm" || !d.estimate) return;
    const prior = d.b.tiles;
    if (!C.develop(g, d.estimate)) {
      dialog(d, "");
      update(d, true);
      d.api.say("布局、住户或库存已变化，请重新核对");
      return;
    }
    if (d.stored) drafts?.built(g, prior, d.estimate.ops);
    d.resumed = false;
    d.dialog = "";
    d.estimate = null;
    const market=d.marketStore;
    const store = d.grainDraft && d.history.includes(d.grainDraft) ? (market ?? d.grainDraft.at(-1).at) : -1;
    d.grainDraft = null;
    d.marketStore = null;
    const opening = d.yardDraft && d.history.includes(d.yardDraft);
    d.yardDraft = null;
    const enlist = d.sallyDraft && d.history.includes(d.sallyDraft);
    d.sallyDraft = null;
    // After renovating a house, J should take the visitor to that door. Clear
    // the drawing brush, but keep the address the player just commissioned.
    const home = d.net.cells[d.selected];
    const renovated = home?.k === 1 && d.history.some(batch =>
      batch.some(op => op.op === "finish" && op.at === home.at && op.k === 1));
    d.history.length = d.futureOps.length = 0;
    clear(d);
    if (renovated) d.selected = home.at;
    const saved = d.api.save();
    d.api.chime();
    update(d, true);
    if (saved && opening) d.yardNote={day:g.s.civic.day,text:"军械坊已落成"};
    else if(saved && store<0) d.api.say(renovated ? B.address(home.at) + " 翻新完成 · 按 J 去门口" : "南堤施工完成 · 已开市");
    if (d.destination) done(d);
    else if (d.net.cells[store]?.k===20) {
      select(d,store,true);
      FrostGrainDesk.choose(d,store,saved?(market!=null?"图纸已施工 · 请核对送餐":"常平仓已落成 · 可调入公粮"):"");
      dialog(d,"larder");
    }
    else if (opening) dialog(d, "yard");
    else if (enlist) dialog(d, "sally");
  }
  function act(d, code) {
    if (d.sally || d.view.south !== d || d.owner !== d.view.game || d.state !== d.owner.s) return;
    const [cmd, id] = code.split(":"),
      n = Number(id);
    if (cmd === "stash") return stash(d);
    if (d.requisition || cmd === "supply") {
      FrostRequisitionUI.act(d, cmd, inspect, ui.render);
      if (d.dialog === "works" && !d.requisition) S.fit(d, "works");
      return;
    }
    const t = d.net.cells[d.selected],
      at = t?.at;
    const v = d.view,
      g = v.game;
    if (cmd !== "layers") d.menu = false;
    switch (cmd) {
      case "replaceNow":
        return stash(d, true);
      case "resume":
      case "restore":
      case "dropDraft":
      case "dropNow":
        return resume(d, cmd);
      case "works":
      case "worksStep":
      case "worksUse":
        return works(d, cmd, n);
      case "folio":
        if (!id || id === "desk") return dialog(d, "folio");
        return FrostFolioDesk.act(d,id,(list)=>blueprints(d,"blueprintUse",list),()=>dialog(d,""));
      case "studio":
        FrostStudio.begin(d);
        return dialog(d,"studio");
      case "advance":
        if (FrostStudio.promotion(d,t)) return dialog(d,"advance");
        return;
      case "draft":
        return FrostStudio.act(d,id,{stage,dialog,clear,update,refresh:ui.render});
      case "comfort":
        return dialog(d,"comfort");
      case "restMode":
        if (d.dialog!=="comfort" || (n!==1 && n!==0)) return;
        if(C.comfort(g,n===1)){
          inspect(d);
          if (d.api.save()) d.api.say(n?"安居 · 营造时暂缓入夜":"标准 · 城镇照常结算");
        }
        return dialog(d,"");
      case "back":
        return back(d);
      case "exit":
        return requestExit(d);
      case "revisit":
        if (d.api.visiting != null && !d.drag && FrostHearthTales.door(d.q.tiles, d.api.visiting) >= 0)
          return requestExit(d, "revisit");
        return;
      case "walk":
        if (!d.view.game.s.civic.south) {
          d.api.say("确认施工后可以步行入城");
          return;
        }
        d.arrival = d.selected >= 0 ? d.selected : B.gate;
        return requestExit(d, "walk");
      case "office":
        return requestExit(d, "civic");
      case "edict":
        return requestExit(d, "edict");
      case "surveyStore":
      case "surveyTier":
      case "surveyTower":
      case "surveyAim":
      case "surveyPlay":
      case "surveyRush":
        if (d.dialog === "survey" && FrostRaidSurvey.act(d, cmd, n)) ui.render(d);
        return;
      case "surveyLocate":
        if (d.dialog !== "survey" || !d.survey) return;
        {
          const door = d.survey.at;
          dialog(d, "");
          return select(d, door, true);
        }
      case "raid":
        if (FrostRaidSurvey.has(d)) {
          FrostRaidSurvey.begin(d, d.dialog === "larder" ? d.grain?.at : at);
          return dialog(d, "survey");
        }
        d.arrival = d.dialog==="larder"?d.grain?.at:at;
        return requestExit(d,"raid");
      case "larder":
        FrostGrainDesk.choose(d);
        return dialog(d,"larder");
      case "grainWard":
        if (d.dialog !== "larder" || d.q.changed) return;
        d.wardStore=d.grain?.at;
        return dialog(d,"swapWard");
      case "grainMarket":
      case "grainFarm":
      case "grainPlan": {
        if(d.q.changed||d.dialog!=="larder") return;
        const market=cmd==="grainMarket"?d.grain?.at:null;
        if(cmd==="grainMarket"&&market==null)return;
        const ops=market!=null?FrostGrainbook.market(g.s):cmd==="grainFarm"?FrostGrainbook.homestead(g.s):FrostGrainbook.site(g.s);
        if(!ops.length){
          d.api.say("送餐条件已变化，请复核粮路");
          return dialog(d,"larder");
        }
        clear(d);
        d.tab=1;
        dialog(d,"");
        if(stage(d,ops,ops.at(-1).at)){
          d.grainDraft=d.history.at(-1);
          d.marketStore=market;
          if(ops.length===1) S.focus(d,d.selected,true);
          else S.fit(d,"plan");
          d.api.say(market!=null?"街市已试铺 · 按 Enter 核对送餐和费用":"已放入图纸 · 可调整仓址，按 Enter 核对费用");
        }
        return;
      }
      case "grainSee":
        if(d.dialog||t?.k!==20) return;
        if(n===B.gate)return dialog(d,"goods");
        if(d.net.cells[n]?.k===1){
          select(d,n,true);
          d.path=20;
        }
        break;
      case "grainVisit":
        if(d.dialog!=="larder"||d.net.cells[n]?.k!==20) return;
        d.pose.a=d.net.cells[n].r*Math.PI/2-0.38;
        dialog(d,"");
        return select(d,n,true);
      case "grainSwitch":
      case "grainDay":
      case "grainReset":
      case "grainEdit":
      case "grainMove":
      case "grainSign":
        FrostGrainDesk.act(d,cmd,id);
        if(cmd==="grainMove"||cmd==="grainSign")update(d,true);
        else ui.render(d);
        return;
      case "yard":
        return dialog(d, "yard");
      case "yardView":
        if (d.dialog !== "yard" || d.net.cells[n]?.k !== 19) return;
        dialog(d, "");
        return select(d, n, true);
      case "yardPlan": {
        if (d.dialog !== "yard" || d.q.changed) return;
        const ops = FrostSally.ground.yardPlan(g.s);
        if (!ops.length) return;
        clear(d);
        d.tab = 4;
        dialog(d, "");
        if(stage(d, ops,ops.at(-1).at)){
          S.focus(d,d.selected,true);
          d.yardDraft=d.history.at(-1);
          d.api.say("新址已放入图纸 · 按 Enter 核对费用");
        }
        return;
      }
      case "lot": {
        if (d.dialog !== "yard" || d.q.changed) return;
        const order = d.chits?.get(n);
        if(!order || !B.engine.commit(g,order)){
          d.api.say("工单或库存已变化，请重新核对");
          return dialog(d,"yard");
        }
        const saved=d.api.save();
        d.api.chime();
        if(saved)d.yardNote={day:g.s.civic.day,text:B.engine.plans[order.kind].name+(order.remove<0?" · 已排入工单":" · 材料已退回")};
        update(d,true);
        return;
      }
      case "sally":
        return dialog(d, "sally");
      case "enlist":
      case "swapWard":
        if (d.dialog === "sally" && !d.q.changed) dialog(d,cmd);
        return;
      case "submitWard": {
        if (!["enlist","swapWard"].includes(d.dialog)||d.q.changed||!d.offer) return;
        const swap=d.dialog==="swapWard";
        if(!FrostSallyCharter.apply(g,d.offer.token)){
          d.api.say("班表或街区已变化，请重新核对");
          return dialog(d,d.dialog);
        }
        d.offer=null;
        d.api.save();
        if(swap)v.city();
        d.api.chime();
        if(swap && d.wardStore!=null){
          inspect(d);
          FrostGrainDesk.choose(d,d.wardStore,"老城配送已恢复");
          return dialog(d,"larder");
        }
        d.dialog="sally";
        update(d,true);
        d.api.say(swap?"民居和铁匠铺已对调":"新班表将在入夜时执行");
        return;
      }
      case "posts":
        return requestExit(d,"posts");
      case "quarterPlan":
      case "gatePlan": {
        if (d.dialog !== "sally" || d.q.changed) return;
        const ops = cmd === 'quarterPlan' ? FrostSally.ground.quarterPlan(g.s) : FrostSally.ground.gatePlan(g.s);
        if (!ops.length) return;
        clear(d);
        d.tab = 4;
        d.layer = "fort";
        dialog(d, "");
        if (stage(d, ops)) {
          S.fit(d, "plan");
          d.sallyDraft=d.history.at(-1);
          d.api.say("防线已放入图纸 · 按 Enter 核对");
        }
        return;
      }
      case "garrison": {
        if (d.dialog !== "sally" || d.q.changed) return;
        const r = FrostSally.create(g, n);
        if (!r) { d.api.say(FrostSally.need(g.s, n)); return dialog(d, "sally"); }
        dialog(d, "");
        clear(d);
        d.tab = 4;
        update(d, true);
        return FrostSallyDesk.enter(d, r, (at, next) => {
          update(d, true);
          if (B.land(at)) select(d, at, true);
          if (next) dialog(d, "sally");
        });
      }
      case "ward":
        return requestExit(d, "ward");
      case "bastion":
        return requestExit(d, "bastion");
      case "dismiss":
        d.destination = "";
        if (d.dialog === "dropDraft") return dialog(d, "resume");
        return dialog(d, "");
      case "discard":
        if (d.dialog === "leave") done(d);
        return;
      case "build":
        return build(d);
      case "confirm":
        if (d.q.changed) dialog(d, "confirm");
        return;
      case "goods":
      case "plans":
      case "awards":
      case "help":
        return dialog(d, cmd);
      case "village":
      case "metropolis":
      case "blueprintUse":
        return blueprints(d, cmd);
      case "blueprintSave":
        return saveBlueprint(d);
      case "claim": {
        if (!B.claim(g, n)) return;
        d.api.save();
        d.api.chime();
        return update(d, true);
      }
      case "rule": {
        if (B.regulate(g, n)) {
          d.api.save();
          update(d, true);
        }
        return;
      }
      case "tab":
        d.tab = n;
        clear(d);
        if (n === 4) d.layer = "fort";
        break;
      case "clear":
        clear(d);
        break;
      case "place": {
        clear(d);
        d.k = n;
        d.r = 0;
        d.color = B.types[n].dye;
        d.mode = "place";
        d.tab = B.types[n].group;
        if (d.tab === 4) d.layer = "fort";
        break;
      }
      case "move": {
        if (!t?.k || t.k === B.curtain.gate) return;
        d.k = t.k;
        d.r = t.r;
        d.color = t.c;
        d.path = 0;
        d.mode = "move";
        d.moveFrom = at;
        d.selected = -1;
        break;
      }
      case "wreck":
        clear(d);
        d.mode = "remove";
        break;
      case "riser":
        clear(d);
        d.mode = "rise";
        break;
      case "rotate":
        if (d.k && !B.curtain.fort({ k: d.k }) && !(d.mode==="stamp" && d.brush==="yard")) d.r = (d.r + 1) % 4;
        break;
      case "spin":
        if (t?.k && !B.curtain.fort(t)) stage(d, [{ op: "move", from: at, at, r: (t.r + 1) % 4 }], at);
        return;
      case "improve":
        if (t) stage(d, [{ op: "rise", at }], at);
        return;
      case "demolish":
        if (t) stage(d, [{ op: "remove", at }]);
        return;
      case "dye":
        if (d.mode === "place" || d.mode==="stamp") d.color = n;
        else if (t?.k && t.c !== n) return stage(d, [{ op: "color", at, c: n }], at);
        break;
      case "priority":
        if (t && t.priority !== n) stage(d, [{ op: "priority", at, priority: n }], at);
        return;
      case "grid":
        d.grid = !d.grid;
        break;
      case "cut":
        d.cut = !d.cut;
        break;
      case "clean":
        return toggleClean(d);
      case "path":
        d.path = d.path === n ? 0 : n;
        break;
      case "locate":
        return select(d, n, true, d.dispatch);
      case "layers":
        d.menu = !d.menu;
        break;
      case "issue":
      case "map": {
        clear(d);
        d.layer = id;
        if (id === "fort") d.tab = 4;
        if (cmd === "issue") {
          const item = d.work.stages.find((l) =>
            id === "road"
              ? !l.linked && !B.curtain.fort(l.t)
              : id === "fire"
                ? l.at === (d.fires.now[0] ?? d.fires.next[0])
                : id === "labor"
                  ? B.staffed(l.t) && !l.open
                  : l.t.k === 1 && (!l.from[2] || B.supper.short(l)),
          );
          if (item) {
            d.selected = item.at;
            S.focus(d, item.at);
          }
        }
        break;
      }
      case "undo":
      case "redo":
        return undo(d, cmd === "undo");
      case "zoom":
        S.zoom(d, n);
        break;
      case "fit":
        S.fit(d);
        break;
      case "north":
        Object.assign(d.pose, { a: 0, pitch: 0.951 });
        S.position(d);
        break;
      case "light":
        S.light(d, (v.mood + 1) % 3);
        break;
      case "snap":
        return d.api.snap();
    }
    update(d);
  }
  function key(v, e) {
    const d = v.south,
      k = e.code;
    if (e.altKey || e.metaKey || k === "F11") return;
    if (d.sally) return FrostSallyDesk.key(d, e);
    if (e.ctrlKey && !["KeyY", "KeyZ"].includes(k)) return;
    if (k === "Tab" && d.dialog) return;
    if (d.dialog === "survey" && e.target.matches?.("[data-sq-clock]") &&
      ["ArrowLeft","ArrowRight","ArrowUp","ArrowDown","PageUp","PageDown","Home","End"].includes(k)) return;
    if (k === "Space" && e.target.closest?.("button")) return;
    e.preventDefault();
    if (e.repeat && !(d.dialog==="studio" && FrostKiln.open(d.studio) && k.startsWith("Arrow"))) return;
    if (d.requisition) {
      if (k === "Escape" || k === "F6" || k === "KeyR") act(d, "supplyBack");
      if (k === "Enter" || k === "NumpadEnter") {
        const node = e.target.closest?.('[data-name="supply"] button[data-sq]');
        act(d, node?.dataset.sq || "supplySend");
      }
      return;
    }
    if (d.dialog==="folio") {
      const code=FrostFolioDesk.key(d,e);
      if(code)act(d,code);
      return;
    }
    if (d.dialog==="plans" && k==="KeyK")return dialog(d,"folio");
    if(d.dialog==="studio"||d.dialog==="advance"){
      const code=FrostStudio.key(d,e);
      if(code) act(d,code);
      return;
    }
    if (d.dialog) {
      if (k === "Escape" || k === "F6") act(d, "dismiss");
      else if ((k === "Enter" || k === "NumpadEnter") && ["leave", "resume", "dropDraft", "replaceDraft"].includes(d.dialog)) {
        const focused = e.target.closest?.(".sq-modal button[data-sq]");
        if (focused && !focused.disabled) act(d, focused.dataset.sq);
        else if (d.dialog === "resume") act(d, "restore");
        else if (d.dialog === "leave") act(d, "stash");
      }
      else if (k === "KeyR" && ["works", "confirm"].includes(d.dialog)) act(d, "supply");
      else if (d.dialog === "works") {
        if (k === "KeyI") act(d, "dismiss");
        if (k === "ArrowLeft" || k === "ArrowRight") act(d, "worksStep:" + (k === "ArrowLeft" ? -1 : 1));
        if (k === "Enter" || k === "NumpadEnter") {
          const focused = e.target.closest?.('[data-name="works"] button[data-sq]');
          act(d, focused?.dataset.sq || "worksUse");
        }
      }
      else if (k==="KeyB"&&(["larder","sally"].includes(d.dialog)||d.dialog==="confirm"&&FrostRaidSurvey.has(d))) act(d,"raid");
      else if (d.dialog==="survey" && k==="Space") act(d,"surveyPlay");
      else if (d.dialog==="survey" && k==="KeyB") act(d,"confirm");
      else if (k==="KeyY"&&!e.ctrlKey&&d.dialog==="goods")act(d,"larder");
      else if (k==="KeyO"&&d.dialog==="larder")act(d,"goods");
      else if (k === "KeyP" && d.dialog === "sally") act(d,"yard");
      else if (k === "F5" && d.dialog === "yard") act(d,"sally");
      else if ((k === "Enter" || k === "NumpadEnter") && d.dialog === "confirm") {
        const node = e.target.closest?.('[data-name="confirm"] button[data-sq]');
        if (node || d.q.afford) act(d, node?.dataset.sq || "build");
      }
      return;
    }
    if (keys.includes(k)) {
      d.keys.add(k);
      return;
    }
    if (e.ctrlKey) {
      if (k === "KeyZ" || k === "KeyY") act(d, k === "KeyY" || e.shiftKey ? "redo" : "undo");
      return;
    }
    if (
      d.clean &&
      !["KeyH", "KeyL", "KeyQ", "KeyE", "KeyF", "Escape", "F6", "Home", "Digit0", "Minus", "Equal"].includes(
        k,
      )
    )
      return;
    if (k === "KeyQ" || k === "KeyE") {
      S.orbit(d, ((k === "KeyQ" ? -1 : 1) * Math.PI) / 4);
      ui.render(d, "rail");
      return;
    }
    const commands = {
      F6: "exit",
      F4: "bastion",
      F5: "sally",
      KeyP: "yard",
      KeyY: "larder",
      KeyB: "raid",
      KeyJ: "walk",
      Backspace: "revisit",
      Escape: "back",
      F1: "help",
      Enter: "confirm",
      NumpadEnter: "confirm",
      Digit1: "tab:0",
      Digit2: "tab:1",
      Digit3: "tab:2",
      Digit4: "tab:3",
      Digit5: "tab:4",
      KeyH: "clean",
      KeyL: "light",
      KeyG: "grid",
      KeyF: "snap",
      KeyX: "cut",
      KeyU: d.mode==="inspect" && B.deeds.supported(d.net.cells[d.selected]?.k) ? "advance" :
          d.mode==="inspect" && d.net.cells[d.selected]?.k===21 ? "improve" : "riser",
      KeyN: "studio",
      KeyI: "works",
      Delete: "wreck",
      KeyR: d.mode === "inspect" ? "spin" : "rotate",
      Home: "fit",
      Digit0: "north",
      Equal: "zoom:-1",
      Minus: "zoom:1",
      KeyK: "folio",
      KeyO: "goods",
      KeyC: "awards",
      Tab: "layers",
    };
    if (commands[k]) act(d, commands[k]);
  }
  function zoom(v, e) {
    const d = v.south;
    e.preventDefault();
    if (d.dialog) return;
    if (d.sally) return FrostSallyDesk.zoom(d, e);
    S.zoom(d, Math.sign(e.deltaY), e.clientX, e.clientY);
    point(d, e.clientX, e.clientY);
  }
  function draw(v, dt) {
    const d = v.south,
      s = v.game.s,
      c = s.civic,
      h = d.keys;
    if (d.sally) return FrostSallyDesk.draw(d, dt);
    if (d.day !== c.day || d.revision !== (c.south?.revision || 0)) {
      update(d, true);
    } else if (d.stockKey !== stockKey(s) || (d.dialog === "works" && d.works.supply !== supplyKey(s))) {
      d.stockKey = stockKey(s);
      d.q.afford = cost(d.q).every((n, i) => n <= s.stock[i]);
      if (["goods", "confirm", "yard", "larder", "works", "resume"].includes(d.dialog)) inspect(d);
      // Current stock can cross the affordability threshold while the
      // cart count, road coverage and home assignments are unchanged.
      ui.render(d, d.dialog ? "" : "stock");
    }
    if (d.requisition) FrostRequisitionUI.tick(d);
    if (d.dialog === "survey") FrostRaidSurvey.tick(d,dt);
    if (h.size) {
      const x = Number(h.has("KeyD") || h.has("ArrowRight")) - Number(h.has("KeyA") || h.has("ArrowLeft")),
        z = Number(h.has("KeyS") || h.has("ArrowDown")) - Number(h.has("KeyW") || h.has("ArrowUp"));
      if (x || z) {
        const stride = (dt * d.pose.h * 0.742) / Math.hypot(x, z);
        S.pan(d, x * stride, z * stride);
      }
    }
    S.paint(d, dt);
  }
  function start(v, api) {
    if (v.south || !v.game.town) return;
    const d = {
      view: v,
      owner: v.game,
      state: v.game.s,
      stored: drafts?.available(v.game),
      root: document.querySelector("#southHud"),
      api,
      tab: 0,
      grid: false,
      dialog: "",
      clean: false,
      cut: true,
      keys: new Set(),
      k: 0,
      r: 0,
      color: 0,
      history: [],
      futureOps: [],
    };
    try {
      const raw = localStorage.getItem(FrostFolio.library);
      // Each of the 195 lots may carry its own 25 × 25 pattern.
      if (raw && raw.length < 128000) d.library = B.readDesign(JSON.parse(raw));
    } catch {}
    clear(d);
    ui.setup(d);
    S.enter(d);
    d.root.onclick = (e) => {
      const post = e.target.closest("[data-raid-post]");
      if (d.dialog === "survey" && post) return act(d,"surveyAim:" + post.dataset.raidPost);
      const node = e.target.closest("button[data-sq]");
      if (node && !node.disabled) act(d, node.dataset.sq);
      else if (e.target.classList.contains("sq-modal")) act(d, "dismiss");
    };
    d.root.oninput = (e) => {
      if (d.dialog === "survey" && e.target.matches("[data-sq-clock]"))
        FrostRaidSurvey.seek(d, e.target.valueAsNumber);
    };
    d.root.onpointerover = (e) => {
      if (e.target !== d.root && !d.drag) {
        d.hover = -1;
        d.preview = null;
      }
    };
    update(d, true);
    if (B.land(api.initialLot)) select(d, api.initialLot, true, api.dispatch);
    else if (d.stored && api.visiting == null && !api.dispatch) resume(d, "resume");
  }
  function stop(v) {
    const d = v.south;
    if (!d) return;
    if(v.lodge)FrostLodgeUI.stop(v);
    if (d.sally) FrostSallyDesk.leave(d, -1, false, true);
    if (d.stand) Art.modelstand.clear(d);
    release(d);
    d.root.onclick = d.root.oninput = d.root.onpointerover = null;
    d.root.hidden = true;
    d.root.replaceChildren();
    d.root.classList.remove("sq-hidden");
    S.exit(d);
  }
  function capture(d) {
    const was = d.clean;
    try {
      d.clean = true;
      S.position(d);
      S.update(d);
      if (d.ghost) d.ghost.visible = false;
      return d.view.photograph();
    } finally {
      d.clean = was;
      S.position(d);
      S.update(d);
      d.dirty = true;
    }
  }
  return { start, stop, act, key, zoom, release, down, up, move, draw, capture, ticket, designing };
})();
