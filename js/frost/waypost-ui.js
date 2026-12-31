"use strict";
// A separate survey sheet sits above the normal travel chart. Its drafts,
// undo stacks and lens are disposable. Only an accepted sheet changes a save.
const FrostWaypostUI = (() => {
  const D = FrostWaypost,
    L = D.L,
    R = FrostReach,
    C = FrostReachChart,
    O = FrostOutlands;
  const { min, max, round, ceil, hypot, PI } = Math;
  const { dyes, tones } = O.C;
  const sampleNames = ["鹿角林道", "横河炉路", "登雪径", "海灯道", "引港小路", "风车麦道"];
  const models = [
    [0, [-10, 32], 8, 1],
    [1, [7, 13], 2],
    [2, 9, 3],
    [0, [21, 45], 12, 7],
    [8, [12, 30], 0],
    [0, [-29, 47], 11],
  ];
  const numerals = ["一", "二", "三", "四", "五", "六"];
  const routes = ["wood", "forge", "snow", "cape", "port", "grain"];
  const details = [
    "赤麋沿路疾驰，步行提速 6%。",
    "加铺石板，赤麋提速，步行提速 12%。",
    "点亮夜路，步行提速 18%。安静赶路时，沿线兽群不会主动扑来。",
  ];
  const clamp = (n, a, b) => max(a, min(n, b));
  const here = (g) => L.fit(g.h);
  function sheet(g, i) {
    const initial = g.s.lanes.lines[i];
    const first = here(g);
    return {
      prior: initial,
      nodes: initial?.nodes.slice() || (first ? [first] : []),
      tier: initial?.tier ?? 0,
      dye: initial?.dye ?? i % 4,
      edit: !initial,
      ask: false,
      undo: [],
      back: false,
      note: "",
    };
  }
  function open(g, u) {
    u.lane = {
      i: g.range.relay?.slot ?? 0,
      pages: Array.from({ length: L.count }, (_, i) => sheet(g, i)),
      x: 0,
      y: 0,
      zoom: 1,
    };
    if (g.range.relay) u.lane.pages[u.lane.i].back = g.range.relay.back;
  }
  const end = (nodes, back = false) => nodes[back ? 0 : nodes.length - 1];
  const zone = (p) => (p ? R.biome(p.x, p.z) : 4);
  const region = (nodes, back = false) => R.regions[zone(end(nodes, back))];
  function saveUndo(d) {
    if (d.undo.length === 30) d.undo.shift();
    d.undo.push({ nodes: d.nodes.slice(), tier: d.tier, dye: d.dye });
  }
  function invalid(nodes) {
    if (nodes.length < 2) return "";
    if (nodes.some((p, i) => i && R.gap(p, nodes[i - 1]) < 3.5)) return "两盏灯至少相距 3.5 米。";
    if (nodes.length === 2 && R.gap(...nodes) < 7) return "整条路至少长 7 米。再远一些。";
    return "无法通行或已超过 250 米。试试移近一点。";
  }
  function replace(d, nodes) {
    if (nodes.length > L.maxNodes) {
      d.note = "每条路可以设六盏灯。拖动灯改线。";
      return;
    }
    if (nodes.length > 1 && !L.plan(nodes)) {
      d.note = invalid(nodes);
      return;
    }
    saveUndo(d);
    d.nodes = nodes;
    d.note = "";
  }
  const request = (d) => (d.ask ? null : { nodes: d.nodes, tier: d.tier, dye: d.dye });
  function phase(q) {
    const item = (v, i) => Frost.resources[i] + " " + (v < 0 ? "+" : "−") + Math.abs(v);
    if (!q) return "";
    if (!q.afford)
      return (
        "尚缺 " +
        q.missing
          .map((v, i) => (v ? Frost.resources[i] + " " + v : ""))
          .filter(Boolean)
          .join("　")
      );
    return (
      q.cost
        .map((n, i) => (n ? item(n, i) : ""))
        .filter(Boolean)
        .join("　") || "免费施工"
    );
  }
  function reduce(g, u, cmd, n, api) {
    const a = u.lane;
    const { refresh, close, say } = api;
    if (cmd === "rwLanes" && !a) {
      if (O.C.safe(g)) {
        open(g, u);
        return refresh();
      }
      return say("脱离战斗，在陆地上勘定道路。");
    }
    if (!a) return;
    const i = a.i,
      d = a.pages[i],
      { nodes } = d;
    d.note = "";
    if (cmd === "rwLaneBack") {
      u.lane = null;
      if (u.picked?.type === "lane" && !g.range.relay) u.picked = { type: "site", id: 0 };
      return refresh();
    }
    if (cmd === "rwLanePage" && Number.isInteger(n) && a.pages[n]) {
      d.ask = false;
      a.i = n;
      return refresh();
    }
    if (cmd === "rwLaneReset") {
      a.pages[i] = sheet(g, i);
      a.pages[i].back = d.back;
      return refresh();
    }
    if (d.ask || d.edit) {
      if (cmd === "rwLaneApply") {
        const q = D.quote(g.s, i, request(d));
        const serving = g.s.packtrain.slot === i;
        if (q && q.prior === d.prior && D.change(g, i, request(d), d.prior)) {
          a.pages[i] = sheet(g, i);
          a.pages[i].back = d.back;
          a.pages[i].note = q.road ? "第 " + numerals[i] + " 条驿道已修好。" : "已拆除旧路，材料退回仓库。";
          if (serving && g.s.packtrain.slot === -1)
            a.pages[i].note = "已变更驿道，驮队歇脚。货物和进度保留。";
        } else d.note = "材料或图纸已变化，请重新核对。";
      } else if (!d.ask) {
        if (cmd === "rwLaneSample") {
          replace(
            d,
            models[i].map((p) => L.fit(Array.isArray(p) ? { x: p[0], z: p[1] } : R.sites[p]))
          );
          a.x = a.y = 0;
          a.zoom = 1;
        } else if (cmd === "rwLaneWipe") replace(d, []);
        else if (cmd === "rwLaneUndo" && d.undo.length) Object.assign(d, d.undo.pop());
        else if (cmd === "rwLaneHere" && here(g)) replace(d, [...nodes, here(g)]);
        else if (cmd === "rwLaneTier" && D.levels[n] && n !== d.tier) {
          saveUndo(d);
          d.tier = n;
        } else if (cmd === "rwLaneDye" && tones[n] && n !== d.dye) {
          saveUndo(d);
          d.dye = n;
        } else if (cmd === "rwLaneDrop" && nodes.length) replace(d, nodes.slice(0, -1));
        else if (cmd === "rwLaneSwap" && nodes.length > 1) replace(d, [...nodes].reverse());
      }
    } else {
      if (cmd === "rwLaneEdit") d.edit = true;
      if (cmd === "rwLaneDismantle") d.ask = true;
      if (cmd === "rwLaneSwap") d.back = !d.back;
      if (cmd === "rwLaneGo") {
        if (D.open(g, i, d.back)) {
          close();
          say("沿途传灯　·　按方向键接管可结束行程");
          return;
        }
        d.note = "这里无法出发，请先回到安全的地方。";
      }
    }
    refresh();
  }
  function key(g, u, e, act) {
    const a = u.lane,
      k = e.code;
    if (e.altKey || e.metaKey || e.isComposing) return false;
    if (!a) {
      if (k !== "KeyL" || u.sea || e.ctrlKey) return false;
      e.preventDefault();
      if (!e.repeat) act("rwLanes");
      return true;
    }
    const d = a.pages[a.i];
    if (k === "KeyG" && !e.ctrlKey && !e.shiftKey) {
      e.preventDefault();
      if (!e.repeat) act("ptOpen");
      return true;
    }
    const delta = k === "ArrowRight" || k === "KeyE" ? 1 : k === "ArrowLeft" || k === "KeyQ" ? -1 : 0;
    const command = e.ctrlKey
      ? k === "KeyZ"
        ? "rwLaneUndo"
        : ""
      : delta
        ? "rwLanePage:" + ((a.i + 6 + delta) % 6)
        : k === "KeyL"
          ? "rwLaneBack"
          : k === "Escape"
            ? d.ask || (d.edit && d.prior)
              ? "rwLaneReset"
              : "rwLaneBack"
            : k === "Backspace"
              ? "rwLaneDrop"
              : k === "KeyY"
                ? "rwLaneSample"
                : k === "KeyR"
                  ? "rwLaneSwap"
                  : k === "Enter" || k === "NumpadEnter"
                    ? d.ask || d.edit
                      ? "rwLaneApply"
                      : "rwLaneGo"
                    : "";
    if (!command) return false;
    if (
      (k === "Enter" || k === "NumpadEnter") &&
      e.target?.matches("button:enabled") &&
      !e.target.matches(".mh-default")
    )
      return false;
    e.preventDefault();
    if (
      !e.repeat &&
      (!command.endsWith("Apply") || document.querySelector('[data-act="rwLaneApply"]:enabled'))
    )
      act(command);
    return true;
  }
  function costLine(q, d, ready) {
    if (d.note) return d.note;
    if (!ready && !d.ask)
      return d.nodes.length ? "再选一处落脚点，路会自动绕开河岸。" : "点击地图定起点，或从脚下开始。";
    if (!q) return "图纸与现有道路一致。";
    return phase(q);
  }
  function materials(s) {
    return [0, 1, 4]
      .map((i) => `<span>${Frost.resources[i]} <b>${s.stock[i].toLocaleString("en-US")}</b></span>`)
      .join("");
  }
  function aside(g, a, d, b) {
    const s = g.s,
      i = a.i,
      nodes = d.nodes;
    const road = L.plan(nodes),
      n = nodes.length;
    const home = region(nodes, !d.back),
      dest = region(nodes, d.back),
      id = zone(end(nodes, d.back));
    const selected =
      road && d.ask ? "拆除这条驿道？" : road ? home + "　›　" + dest : d.edit ? "选择落灯处" : "行旅驿道";
    const qty = road
      ? ((road.length * 10) | 0) / 10 + " 米　·　" + n + " 盏灯"
      : "落灯 " + n + "/6　·　7 至 250 米";
    const stand = d.edit ? "试铺" : d.ask ? "核价" : D.levels[d.tier];
    const navigation = `<nav class="rw-filter wp-tabs" aria-label="六张驿道图纸">${a.pages.map((p, j) => `<button data-act="rwLanePage:${j}" aria-label="第${numerals[j]}条驿道，${p.prior ? "已建成" : "可修建"}" aria-pressed="${i === j}" style="--lp:${p.prior ? tones[p.prior.dye] : "#0000"}"><i></i>${numerals[j]}</button>`).join("")}</nav>
    <div class="rw-vista wp-hero rw-${routes[id]}"><div><small>${stand}　·　${qty}</small><h2>${selected}</h2></div></div>`;
    if (d.edit || d.ask) {
      const q = D.quote(s, i, request(d)),
        ready = q?.afford;
      const tag = d.ask ? "确认拆除" : d.prior ? "确认改建" : "确认铺路";
      const next = road && D.region(road, d.back);
      const detail = !road
        ? "滚轮放大，中键拖动。每条最多六盏灯。"
        : !D.merit(road)
          ? "还差 " + ceil(D.minimum - road.length) + " 米可传灯收印。"
          : D.has(s, next)
            ? "已取得" + D.seals[next] + "路印，换向可去另一端。"
            : "沿路传灯到终点可得「" + D.seals[next] + "」路印。";
      const options = (act, j, t, x = "") =>
        `<button type="button" data-act="${act}:${j}" aria-pressed="${t}">${x}</button>`;
      return (
        navigation +
        `<div class="wp-in">
        ${
          d.ask
            ? `<p>拆除会移走路牌和风灯。原有路印保留，退回的材料以仓库余量为限。</p>`
            : `
        <div class="rw-row wp-level">${D.levels.map((t, j) => options("rwLaneTier", j, d.tier === j, t)).join("")}</div>
        <div class="rw-row wp-tone">${tones.map((t, j) => options("rwLaneDye", j, d.dye === j, `<i style="--pigment:${t}"></i>${dyes[j]}`)).join("")}</div>
        <p>${details[d.tier]}</p>
        <div class="rw-row wp-tools">${b("rwLaneUndo", "撤销", "", !d.undo.length)}${b("rwLaneWipe", "清空", "", !n)}${b("rwLaneHere", "接到脚下", "", n === 6 || !here(g))}</div>`
        }
        ${!d.ask ? `<div class="wp-routeinfo">${detail}</div>` : ""}<div class="wp-cost"><div>${materials(s)}</div><strong class="${q && !ready ? "warning" : ""}">${costLine(q, d, road)}</strong></div>
        <div class="rw-choose">${b("rwLaneReset", d.prior ? "取消" : "重置")}${b("rwLaneApply", tag + "　↵", "primary mh-default", !ready)}</div></div>`
      );
    }
    const merit = D.merit(road);
    const target = D.has(s, id)
      ? "已取得" + D.seals[id] + "路印"
      : merit
        ? "抵达可得" + D.seals[id] + "路印"
        : "路线满 30 米才可获得路印";
    return (
      navigation +
      `<div class="wp-in">
   <p>${d.note || details[d.tier]}</p>
   <div class="rw-row wp-tools">${b("rwLaneEdit", "改线与升级")}${b("rwLaneDismantle", "拆除")}${b("rwLaneSwap", "换向 R")}</div>
   <div class="wp-stamps"><div><strong>六境路印　${D.count(s)}/6</strong><small>${target}</small></div>
     <div class="wp-stamp">${D.seals.map((t, i) => `<b class="${D.has(s, i) ? "on" : ""} ${i === id ? "this" : ""}" title="${R.regions[i]} · ${t}">${t}</b>`).join("")}</div>
     <p>沿途依次传灯，路满 30 米可领终点地区的路印和物资。每地一次，换向也算。</p>
   </div>
   <div class="rw-choose">${b("rwLaneGo", (g.range.ride.on ? "骑行" : "步行") + "传灯　↵", "primary mh-default")}</div></div>`
    );
  }
  function panel(g, u, { title, btn, refresh }) {
    const a = u.lane,
      d = a.pages[a.i];
    title(
      "霜港驿道",
      `<div class="rw-spread wp-spread"><div class="rw-chart">
       <canvas width="${C.width}" height="${C.height}" aria-label="驿道图，点图落灯，拖动路灯改线，右键撤回，滚轮放大"></canvas>
       <span class="rw-edge"></span>
       <div class="wp-glass"><button data-wp="-1" aria-label="缩小">−</button><button data-wp="0" aria-label="全图">100%</button><button data-wp="1" aria-label="放大">+</button></div>
       <small class="wp-hover"></small>
       </div><aside>${aside(g, a, d, btn)}</aside></div>
       <footer class="rw-help"><span>${d.edit ? "点图落灯　拖灯改线　右键撤回" : "滚轮缩放　拖动地图　← → 换图"}</span>
          ${d.edit ? btn("rwLaneSample", "试铺 · " + sampleNames[a.i] + "  Y") : ""}
          ${btn("ptOpen", "驮队 G")}${btn("rwLaneBack", "返回地图　L")}${btn("close", "收起　M")}</footer>`,
      true
    );
    chart(g, a, d, refresh);
  }
  // The canvas and every saved stake use the map's world-space transform.
  // Keep the full 3D view paused; moving a surveyor's pin cannot issue a
  // walk command to the character standing underneath it.
  function chart(g, a, d, refresh) {
    const el = document.querySelector(".wp-spread .rw-chart");
    const canvas = el.querySelector("canvas"),
      c = canvas.getContext("2d");
    const hover = el.querySelector(".wp-hover");
    const { width: w, height: h } = C;
    const plate = document.createElement("canvas");
    plate.width = w;
    plate.height = h;
    C.draw(plate, g, null, { path: [], skip: a.i });
    const scale = () => w / canvas.getBoundingClientRect().width;
    const project = (p) => {
      const [x, y] = C.at(p);
      return [(x - a.x) * a.zoom, (y - a.y) * a.zoom];
    };
    function at(e) {
      const r = canvas.getBoundingClientRect();
      const x = ((e.clientX - r.left) / r.width) * w,
        y = ((e.clientY - r.top) / r.height) * h;
      const world = C.toWorld((x / a.zoom + a.x) / w, (y / a.zoom + a.y) / h);
      const p = L.fit(world);
      return { x, y, p, world };
    }
    function keep() {
      a.x = clamp(a.x, 0, w - w / a.zoom);
      a.y = clamp(a.y, 0, h - h / a.zoom);
    }
    function glass(x, y, n) {
      const from = a.zoom;
      a.zoom = n ? clamp(from * 1.3 ** n, 1, 4) : 1;
      a.x += x / from - x / a.zoom;
      a.y += y / from - y / a.zoom;
      keep();
      draw();
    }
    function track(path, ink, strokeWidth, dash = []) {
      c.strokeStyle = ink;
      c.lineWidth = strokeWidth;
      c.beginPath();
      c.setLineDash(dash);
      for (const p of path) c.lineTo(...project(p));
      c.stroke();
      c.setLineDash([]);
    }
    function ring(x, y, r, color, rim, k) {
      c.beginPath();
      c.arc(x, y, r, 0, 2 * PI);
      c.fillStyle = color;
      c.fill();
      c.strokeStyle = rim;
      c.lineWidth = k;
      c.stroke();
    }
    let ghost = null,
      press = null;
    const nearest = (x, y) => {
      let near = -1,
        best = 13.8 * scale();
      d.nodes.forEach((p, i) => {
        const [s, t] = project(p),
          dist = hypot(x - s, y - t);
        if (dist < best) {
          near = i;
          best = dist;
        }
      });
      return near;
    };
    const proposed = (p, hit) => {
      const nodes = d.nodes.slice();
      if (hit < 0) nodes.push(p);
      else nodes[hit] = p;
      return nodes;
    };
    function draw() {
      const scalePx = scale(),
        rad = scalePx * 10;
      el.querySelector("[data-wp='0']").textContent = round(100 * a.zoom) + "%";
      c.drawImage(plate, a.x, a.y, w / a.zoom, h / a.zoom, 0, 0, w, h);
      c.lineCap = c.lineJoin = "round";
      const hits = d.nodes.map((p) => project(p));
      const taken = hits.map(([x, y]) => [x - rad, y - rad, x + rad, y + rad]);
      // Lightly mark named public landmarks and shelter doors under the route.
      for (const p of R.sites) {
        if (p.id >= 14) break;
        const [x, y] = project(p);
        const k = p.kind === "watch" ? 4.5 : 6;
        ring(x, y, k * scalePx, "#123533", "#ecd9a5", 1.2 * scalePx);
        if (p.id < 4 || p.kind === "ruin") {
          c.lineWidth = 4 * scalePx;
          c.strokeStyle = "#061d22d1";
          c.fillStyle = "#ffeabe";
          c.textAlign = "center";
          c.textBaseline = "bottom";
          c.font = `600 ${scalePx * 12.2}px "Noto Serif CJK SC",serif`;
          const tw = c.measureText(p.name).width / 2 + 2 * scalePx,
            th = scalePx * 17;
          for (const [dx, dy] of [
            [0, -9],
            [0, 25],
            [0, 35],
            [-31, 7],
            [31, 7],
          ]) {
            const u = x + dx * scalePx,
              v = y + dy * scalePx;
            if (u - tw < 5 || u + tw > w - 5 || v > h - 5 || v - th < 5) continue;
            if (taken.some(([a, b, j, k]) => u + tw >= a && u - tw <= j && v >= b && v - th <= k)) continue;
            c.strokeText(p.name, u, v);
            c.fillText(p.name, u, v);
            taken.push([u - tw, v - th, u + tw, v]);
            break;
          }
        }
      }
      const nodes = d.nodes,
        ink = tones[d.dye];
      const road = L.plan(nodes);
      if (road) {
        track(road.points, "#1c1a17ed", scalePx * 7.1);
        track(road.points, "#ffebbb", scalePx * 5);
        track(road.points, ink, scalePx * 3, d.tier === 0 ? [scalePx * 2, scalePx * 5] : []);
      }
      let msg = "";
      const edit = d.edit && !d.ask;
      if (ghost && !press?.pan) {
        const hit = press?.index ?? -1,
          { x, y, p, world } = ghost;
        const i = nearest(x, y);
        const first = R.sites.find((v) => O.charted(g.s, v) && R.gap(world, v) < v.r + 1);
        msg = first?.name || R.regions[zone(p || world)];
        if (edit && (hit !== -1 || i < 0)) {
          const trial = p && proposed(p, hit),
            draft = trial && L.plan(trial);
          if (draft) {
            track(draft.points, "#fff5b1", scalePx * 2.6, [6, 8]);
            msg += "　" + ceil(draft.length) + " 米";
          } else if (!p) msg = "这里无法落灯";
          else if (trial.length > L.maxNodes) msg = "已设六盏，拖灯可改线";
          else if (trial.length > 1) msg = invalid(trial);
          const [tx, ty] = p ? project(p) : [x, y];
          ring(
            tx,
            ty,
            rad * 0.82,
            p && (draft || !nodes.length) ? "#f6c169" : "#bd583b",
            "#39221c",
            1.5 * scalePx
          );
        } else if (edit && i >= 0) msg = "拖动改线　右键移除";
      }
      hover.textContent = msg;
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.font = `bold ${scalePx * 13}px Georgia,serif`;
      nodes.forEach((p, i) => {
        const [x, y] = project(p),
          j = !d.edit && d.back ? nodes.length - i : i + 1;
        ring(x, y, rad + scalePx, "#2c1a11", "#573e31", 2 * scalePx);
        ring(
          x,
          y,
          rad,
          j === 1 ? "#f4d18a" : "#14312e",
          j === nodes.length ? "#ffc163" : "#f6eabd",
          1.75 * scalePx
        );
        c.fillStyle = j === 1 ? "#291a12" : "#ffedbf";
        c.fillText(String(j), x, y + 0.63 * scalePx);
      });
    }
    function finish(e) {
      if (!press || press.id !== e.pointerId) return;
      const { pan, index, start } = press;
      press = null;
      if (pan || e.type !== "pointerup") {
        draw();
        return;
      }
      const { x, y, p } = at(e);
      if (index >= 0 && hypot(x - start.x, y - start.y) < 3 * scale()) return;
      if (x < 0 || x > w || y < 0 || y > h || !p) d.note = "请选择陆地、路口或桥面。";
      else replace(d, proposed(p, index));
      refresh();
    }
    for (const node of el.querySelectorAll("[data-wp]"))
      node.onclick = () => glass(w / 2, h / 2, +node.dataset.wp);
    canvas.oncontextmenu = (e) => {
      e.preventDefault();
      if (!d.edit || d.ask || !d.nodes.length) return;
      const { x, y } = at(e),
        i = nearest(x, y);
      const next = [...d.nodes];
      next.splice(i, 1);
      replace(d, next);
      refresh();
    };
    canvas.onwheel = (e) => {
      if (e.ctrlKey || e.metaKey || !e.deltaY) return;
      e.preventDefault();
      const { x, y } = at(e);
      ghost = null;
      glass(x, y, -Math.sign(e.deltaY));
    };
    canvas.onpointerdown = (e) => {
      if (e.button > 1) return;
      e.preventDefault();
      const t = at(e);
      const index = nearest(t.x, t.y);
      press = {
        start: t,
        index,
        id: e.pointerId,
        pan: e.button === 1 || e.shiftKey || !d.edit || d.ask,
        x: a.x,
        y: a.y,
      };
      canvas.setPointerCapture(e.pointerId);
    };
    canvas.onpointermove = (e) => {
      ghost = at(e);
      if (press?.pan) {
        a.x = press.x - (ghost.x - press.start.x) / a.zoom;
        a.y = press.y - (ghost.y - press.start.y) / a.zoom;
        keep();
      }
      canvas.style.cursor = press?.pan
        ? "grabbing"
        : !d.edit
          ? "grab"
          : nearest(ghost.x, ghost.y) >= 0
            ? "move"
            : "crosshair";
      draw();
    };
    canvas.onpointerleave = () => {
      ghost = null;
      if (!press) draw();
    };
    canvas.onlostpointercapture = canvas.onpointerup = canvas.onpointercancel = finish;
    draw();
  }
  return { open, reduce, panel, key };
})();
