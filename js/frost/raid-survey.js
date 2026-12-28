"use strict";
// Compare the drawing with the signed warehouse before the player pays.
// All positions below refer to the draft, never to an occupiable station.
const FrostRaidSurvey = (() => {
  const R = typeof module !== "undefined" ? require("./raid-combat") : FrostRaidCombat;
  const { Q } = R,
    { B, Watch } = Q;
  const stores = (d) =>
    d.q.tiles
      .filter((t) => t.k === B.larder.type)
      .map((t) => t.at)
      .sort((a, b) => a - b);
  const has = (d) => d.q.changed && !d.q.error && d.q.tiles.some((t) => t.k === B.larder.type);
  function original(ops, at) {
    // A moved granary keeps its identity across moves and rotations. A
    // replacement on its old site has no "before" even if the address fits.
    for (let j = ops.length - 1; j >= 0; j--) {
      const o = ops[j];
      if (o.at !== at) continue;
      if (o.op === "place") return -1;
      if (o.op === "move") at = o.from;
    }
    return at;
  }
  function begin(d, at) {
    const list = stores(d);
    d.survey = {
      at: list.includes(at) ? at : list[0],
      level: 0,
      tower: -1,
      age: 0,
      playing: true,
      index: 0,
    };
  }
  function refresh(d) {
    const u = d.survey,
      s = d.view.game.s;
    if (!u || !has(d)) return null;
    // Stock can change every frame. Geometry and paid hands remain fixed
    // until the next roll call, edit, change of address or tier.
    const key = [d.day, d.q.stamp, u.at, u.level].join("/");
    if (u.key !== key) {
      u.key = key;
      u.map = Q.survey(s, u.at, { ...d.b, tiles: d.q.tiles });
      u.from = original(d.q.ops, u.at);
      const live = u.from >= 0 ? Q.plan(s, u.from) : null;
      u.before = live ? R.rehearse(live, u.level) : null;
      u.run = R.rehearse(u.map, u.level);
      if (!u.map?.positions.some((p) => p.i === u.tower)) u.tower = -1;
      u.age = 0;
      u.playing = !!u.run;
      u.index = 0;
    }
    return u;
  }
  function sight(u) {
    const r = u.map;
    if (!r) return null;
    const post = r.positions.find((p) => p.i === u.tower);
    return post ? { ...r, stations: [post], order: [post.i] } : r;
  }
  function act(d, cmd, n) {
    const u = refresh(d);
    if (!u) return false;
    const cycle = (a, b) => a[(a.indexOf(b) + a.length + n) % a.length];
    if (cmd === "surveyPlay" || cmd === "surveyRush") {
      if (!u.run) return false;
      if (cmd === "surveyRush") {
        const indices = u.run.charges;
        if (indices.length) seek(d, indices.find((i) => i > u.index) ?? indices[0]);
      } else {
        if (u.index === u.run.samples.length - 1) seek(d, 0);
        u.playing = !u.playing;
        paint(d);
      }
      return false; // Keep focus and slider capture.
    }
    if (!Number.isInteger(n)) return false;
    if (cmd === "surveyAim") {
      if (!u.map?.positions.some((p) => p.i === n)) return false;
      u.tower = u.tower === n ? -1 : n;
    } else if (Math.abs(n) !== 1) return false;
    else if (cmd === "surveyStore") {
      const list = stores(d);
      if (list.length < 2) return false;
      u.at = cycle(list, u.at);
      u.tower = -1;
    } else if (cmd === "surveyTier")
      u.level = cycle(
        Q.tiers.map((_, i) => i),
        u.level
      );
    else if (cmd === "surveyTower" && u.map?.positions.length)
      u.tower = cycle([-1, ...u.map.positions.map((p) => p.i)], u.tower);
    else return false;
    refresh(d);
    return true;
  }
  const transform = (p) => `translate(${p.x / B.cell} ${p.z / B.cell}) rotate(${(-p.a * 180) / Math.PI})`;
  function marker(p) {
    return `<g class="ra-ram-pin" pointer-events="none" transform="${transform(p)}" stroke-linejoin="round">
      <ellipse rx=".57" ry=".56" fill="#160e0a82" stroke="#fff1b0" stroke-width=".035"/>
      <path d="M-.323-.375h.646v.572h-.646Z" fill="#9a3d28" stroke="#291b18" stroke-width=".08"/>
      <path d="M-.25-.23h.5M-.25.05h.5" stroke="#ffe7b5" stroke-width=".11"/>
      <path d="M0-.328v.8" stroke="#ffd465" stroke-width=".12"/>
      <path d="M-.207.287H.207L0 .58Z" fill="#ffcf56" stroke="#241915" stroke-width=".04"/>
    </g>`;
  }
  const secs = (t) => t.toFixed(1) + " 秒";
  const stage = (p, last) =>
    last
      ? "撞门"
      : p.phase === "wind"
        ? p.move === "rush"
          ? "蓄势"
          : "举锤"
        : p.phase === "strike"
          ? p.move === "rush"
            ? "冲锋"
            : "落锤"
          : p.phase === "recover"
            ? "回收"
            : "行进";
  function paint(d) {
    const u = d.survey,
      b = d.root?.querySelector(".ra-rehearse");
    if (!b || !u?.run) return;
    const p = u.run.samples[u.index],
      last = u.index === u.run.samples.length - 1;
    const readout = secs(p.t) + " · " + stage(p, last);
    const range = b.querySelector("input");
    range.value = u.index;
    range.setAttribute("aria-valuetext", readout);
    b.querySelector("output").textContent = readout;
    b.querySelector("[data-sq=surveyPlay]").textContent = last ? "重放" : u.playing ? "暂停" : "继续";
    b.querySelector(".ra-ram-pin").setAttribute("transform", transform(p));
  }
  function seek(d, index) {
    const u = d.survey,
      p = u?.run?.samples[index];
    if (!p || !Number.isInteger(index)) return;
    u.playing = false;
    u.index = index;
    u.age = p.t;
    paint(d);
  }
  function tick(d, dt) {
    const u = d.survey;
    if (!u?.playing || !u.run) return;
    u.age = Math.min(u.run.time, u.age + dt * 2);
    const before = u.index,
      a = u.run.samples;
    while (u.index + 1 < a.length && a[u.index + 1].t <= u.age) u.index++;
    if (u.index === a.length - 1) u.playing = false;
    if (u.index !== before) paint(d);
  }
  function dialog(d, { btn, key, stat, caption, moneyList }) {
    const u = refresh(d),
      heading = "勘查粮道　·　施工前推演";
    if (!u)
      return { heading, text: caption("图纸已变化，请返回检查。"), buttons: btn("dismiss", "返回图纸") };
    const r = sight(u),
      a = u.run,
      l = d.work.by.get(u.at),
      aim = u.tower >= 0;
    const before = u.before?.time;
    const delta = before && a ? Number((a.time - before).toFixed(1)) : 0;
    const choose = (id, label, value, off = false) =>
      `<div class="ra-choose"><small>${label}</small>${btn(id + ":-1", "‹", "", "上一项 · " + label, off)}<b>${value}</b>${btn(id + ":1", "›", "", "下一项 · " + label, off)}</div>`;
    const head =
      choose(
        "surveyStore",
        "常平仓",
        B.address(u.at) + "　·　" + (l?.open ? "可开仓" : l?.linked ? "未开工" : "未连通"),
        stores(d).length <= 1
      ) + choose("surveyTier", "模拟战书", Q.tiers[u.level].name);
    const chart = FrostRaidUI.chart(r, null, true, true, a ? marker(a.samples[u.index]) : "");
    const timeline = a
      ? `<div class="ra-time"><input type="range" min="0" max="${a.samples.length - 1}" value="${u.index}" step="1" data-sq-clock aria-label="冲车行进时间" />
      <nav>${btn("surveyPlay", u.index === a.samples.length - 1 ? "重放" : u.playing ? "暂停" : "继续", "", "两倍速播放或暂停 (空格)")}<output>${secs(a.samples[u.index].t)} · ${stage(a.samples[u.index], u.index === a.samples.length - 1)}</output>${btn("surveyRush", "下次蓄势 ›", "", "跳到冲锋前的蓄势", !a.charges.length)}</nav></div>`
      : "";
    let readout = "";
    if (a && r) {
      const c = Watch.coverage(r);
      const status = before
        ? delta
          ? (delta > 0 ? "多争取 " : "少了 ") + secs(Math.abs(delta))
          : "用时相同"
        : u.from < 0
          ? "新仓"
          : "新接通";
      readout =
        `<div class="ra-delay"><span>无人拦截　·　首次撞门</span><strong>${secs(a.time)}</strong>
        <span class="${delta < 0 ? "short" : delta > 0 ? "good" : "gold"}">${before ? "原 " + B.address(u.from) + " 仓 " + secs(before) + "　·　" : ""}${status}</span></div>` +
        stat("车道长 · 冲锋", r.track.length.toFixed(1) + " 米　·　" + a.charges.length + " 次") +
        stat("侧翼登陆 · 仓门耐久", (r.flank ? B.address(r.flank.i) : "无") + "　·　" + r.door.max) +
        choose(
          "surveyTower",
          "射界",
          aim ? B.address(u.tower) + " 单塔试射" : "当值 " + r.stations.length + " / " + r.towers + " 塔",
          !r.towers
        ) +
        stat(
          "可射车道 · 北桥",
          c.lanes + " / " + r.route.length + " 格　·　" + c.pier.length + " / 4 格",
          c.lanes + c.pier.length ? "good" : ""
        ) +
        caption(
          !l?.open
            ? l?.need?.join(" · ") || "还有空岗，暂不能出战"
            : !r.towers
              ? "沿补给城墙建烽塔，可预览弩手射界。"
              : aim
                ? "试射含空岗。再点同塔，回看当值射界。"
                : "点塔单独测射界。出战时再指定弩手驻塔。",
          !l?.open ? "short" : "muted"
        );
    } else
      readout = caption(
        l?.linked
          ? "暂时无法推演。请核对街道和仓门。"
          : "从北桥 I1 铺街道，接到常平仓任一侧。未连通的仓门无法守卫。",
        "short"
      );
    const text = `<div class="ra-rehearse"><section>
      <div class="ra-chart">${chart}${r ? "<span>金线　冲车　　　红线　侧翼　　　青格　射界</span>" : ""}</div>${timeline}</section>
      <section class="ra-reading">${head}${readout}${stat("施工净支出", moneyList(d, d.q.payment))}</section></div>`;
    const buttons =
      `<small>冲车登桥起计　·　两倍速推演　·　不扣料、不调岗</small>` +
      btn("surveyLocate", "定位仓门") +
      btn("dismiss", "返回图纸") +
      btn("confirm", "核对施工 " + key("B"), "sq-primary");
    return { heading, text, buttons };
  }
  return { has, original, begin, refresh, sight, act, seek, tick, dialog };
})();
if (typeof module !== "undefined") module.exports = FrostRaidSurvey;
