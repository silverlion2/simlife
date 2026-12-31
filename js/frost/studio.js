"use strict";
// The architect and the master mason use one turntable. Nothing in this
// room writes to the simulation. Apply a facade or buy a level by way of
// the same undoable quote that handles demolition, streets and districts.
const FrostStudio = (() => {
  const B = FrostBorough,
    A = B.architect,
    D = B.deeds,
    P = FrostQuayPatterns,
    K = FrostKiln;
  const model = Art.modelstand;
  const turn = ["朝南", "朝东", "朝北", "朝西"];
  const numerals = ["Ⅰ", "Ⅱ", "Ⅲ", "Ⅳ"];
  const text = {
    house: ["屋瓦", "层数可随安居与扩建变化，也可固定。外观不改变住户和税收。"],
    court: ["花色", "拖框可铺设连池或绿地。守城时暂收摆件，保留铺地。"],
    street: ["纹色", "按住沿街拖动。石板路保留原速度，铺石提速用升级工具。"],
    yard: ["旗色", "选中已有工坊或公共建筑即可装修。朝向随原建筑。"],
  };
  const button = (act, html, cls = "", title = "", off = false) =>
    `<button type="button" data-sq="${act}" class="${cls}"${title ? ' title="' + title + '" aria-label="' + title + '"' : ""}${off ? " disabled" : ""}>${html}</button>`;
  const key = (txt) => `<kbd>${txt}</kbd>`;
  const count = (n, max) => (n + max) % max;
  const btn = (act, html, cls = "", hint = "", off = false) => button("draft:" + act, html, cls, hint, off);
  const closed = () => button("dismiss", "×", "st-close", "关闭 (Esc)");
  function begin(d) {
    if (!d.drawers) {
      try {
        d.drawers = P.read(localStorage.getItem(P.shelf));
      } catch {
        d.drawers = P.read(null);
      }
    }
    d.studio = P.begin(d);
    d.studio.pose = model.initial(A.families[d.studio.id].k);
  }
  const money = (d, p) =>
    p
      .map((n, i) =>
        n
          ? `<span class="sq-money${n > d.view.game.s.stock[i] ? " short" : ""}" title="${Frost.resources[i]}">${d.api.resource(i)}${n}</span>`
          : ""
      )
      .join("");
  const field = (page, [name, values], i) => {
    const n = +page.craft[i],
      label = values[n];
    return `<div class="st-row" data-field="${i}"><span>${name}</span>
      <div class="st-step">
      ${btn("left-" + i, "‹", "", "上一款" + name)}
      <strong>${label}</strong>${btn("right-" + i, "›", "", "下一款" + name)}
      </div><div class="st-dials">${values.map((v, j) => btn("set-" + i + "-" + j, "<i></i>", j === n ? "st-picked" : "", name + " · " + v)).join("")}</div></div>`;
  };
  function inset(page, fields) {
    // A plan view of the six independent sockets around the centerpiece.
    return `<div class="st-pots">${fields
      .slice(3)
      .map(([name, values], j) => {
        const n = +page.craft[3 + j];
        return `<div class="st-pot"><span>${name}</span>${btn("left-" + (j + 3), "‹", "", "上一款" + name)}
        <strong>${values[n]}</strong>${btn("right-" + (j + 3), "›", "", "下一款" + name)}</div>`;
      })
      .join("")}</div>`;
  }
  function easel(d, name, note, below) {
    const s = d.studio;
    return `<div class="st-left">
      <div class="st-view">
        <div class="st-track"><div><strong>${name}</strong><small>${note}</small></div>
          ${d.dialog === "studio" && s.id === "house" && !K.open(s) ? btn("interior", "室内 " + key("V"), "st-clay", "布置家具和内饰 (V)") : ""}
          ${d.dialog === "studio" && A.pattern(s.pages[s.id].craft) ? btn("tilezoom", (s.pose.detail ? "全貌 " : "近看 ") + key("Z"), "st-clay", s.pose.detail ? "查看整个建筑 (Z)" : "近看彩釉 (Z)") : ""}
          ${btn("light", s.pose.light ? "晴昼" : "暮色", "", s.pose.light ? "恢复晴昼" : "查看暮色")}
        </div>
        <canvas data-sq-maquette${d.dialog === "studio" ? ` data-style="${s.pages[s.id].craft}"` : ""} aria-label="${name}，拖动环绕，滚轮缩放，双击重置"></canvas>
        <small class="st-tips">拖动环绕　·　滚轮缩放　·　双击复位</small>
      </div>${below}</div>`;
  }
  function palette(page, id) {
    return `<div class="st-paint"><span>${text[id][0]}　<b>${B.paint[page.c]}</b></span>
    ${B.colors.map((c, i) => btn("hue-" + i, '<i style="--cl:#' + c.toString(16).padStart(6, "0") + '"></i>', i === page.c ? "st-sel" : "", B.paint[i])).join("")}
    </div>`;
  }
  function studio(d) {
    const s = d.studio,
      id = s.id,
      group = A.families[id],
      target = P.target(d),
      page = s.pages[id];
    const t = P.lot(d),
      name = A.label(t),
      existing = !!target,
      act = existing ? "仅改 " + B.address(target.at) : "";
    const from = existing
      ? B.types[target.k].name + " · " + B.address(target.at)
      : id === "yard"
        ? "街市示范"
        : "新建样式";
    const kiln = K.open(s);
    const custom = !group.designs.some(([, a, c]) => a === page.craft && c === page.c);
    const book = d.drawers[id],
      slot = s.slot;
    const row = `<div class="st-drawers"><span>我的样式</span>
      ${book.map((p, i) => btn("load-" + i, numerals[i], (p ? "filled " : "") + (i === slot ? "on" : ""), p ? "取用 · " + A.label({ ...p, k: group.k }) : "选择空位 " + (i + 1))).join("")}
      ${btn("save", slot < 0 ? "收藏" : s.replace ? "确认替换" : book[slot] ? "替换此栏" : "存入此栏", "st-save", slot < 0 ? "收藏到第一个空位" : "保存当前样式到本机")}
    </div>`;
    const undo = btn("undo", "↶", "", "撤销外观 (Ctrl+Z)", !s.undo.length);
    const redo = btn("redo", "↷", "", "重做外观 (Ctrl+Y)", !s.redo.length);
    const rotate = ["house", "court"].includes(id)
      ? btn("rotate", "⟳　" + turn[page.r] + " " + key("R"), "st-turn", "旋转建筑 (R)")
      : "";
    const presets = `<div class="st-presets">${group.designs
      .map(([label, craft, c], i) =>
        btn("theme-" + i, label, craft === page.craft && c === page.c ? "on" : "")
      )
      .join("")}</div>`;
    return `<section data-name="studio" class="st-window" role="dialog" aria-label="南堤营造所" aria-modal="true">
      <header><strong>南堤营造所</strong>
        <nav>${P.families.map((k, i) => btn("tab-" + i, A.families[k].name, k === id ? "on" : "", A.families[k].name + " (" + (i + 1) + ")")).join("")}</nav>
        <div>${undo}${redo}${closed()}</div></header>
      <main>${easel(d, (custom ? "自绘 · " : "") + name, from + "　" + B.types[t.k].w + " × " + B.types[t.k].d, presets)}
        ${
          kiln
            ? K.page(d, btn, key)
            : `
        <section class="st-plates">
          <div class="st-heading"><b>${id === "court" ? "庭院布局" : id === "street" ? "街道细部" : id === "yard" ? "门前陈设" : "房屋构件"}</b>
            ${btn("glaze", (A.pattern(page.craft) ? "改彩釉" : "绘彩釉") + " " + key("G"), "st-clay", "自绘彩釉 (G)")}
            ${rotate}${btn("blank", "留白", "", "清空自选部件")}</div>
          <div class="st-fields">${(id === "court" ? group.fields.slice(0, 3) : group.fields).map((pair, i) => field(page, pair, i)).join("")}
          ${id === "court" ? inset(page, group.fields) : ""}</div>
          ${palette(page, id)}${row}
        </section>`
        }
      </main>
      ${
        kiln
          ? `<footer><div><b aria-live="polite">${s.message || K.tip(s)}</b><small>左绘右擦 · 方向键选格 · 空格落笔 · Ctrl+Z 撤销</small></div>
        ${btn("glaze", "完成绘制 " + key("Enter"), "sq-primary", "保留图案并返回构件 · 施工前还可更改")}</footer>`
          : `
      <footer><div><b aria-live="polite">${s.message || (existing ? "改造免费 · 保留等级与库存" : id === "yard" ? "只装修已有建筑" : "新建每格　" + money(d, B.types[group.k].cost))}</b>
        <small>${text[id][1]}</small></div>
        ${existing && target.craft ? btn("original", "还原外观", "", "恢复默认外观，保留朝向") : ""}
        ${existing ? btn("apply", act, "sq-primary") : ""}
        ${btn("take", (id === "yard" ? "刷门前" : id === "street" ? "刷街道" : id === "court" ? "铺庭院" : "建同款") + (existing ? "" : " " + key("Enter")), existing ? "" : "sq-primary")}
      </footer>`
      }</section>`;
  }
  const stageNames = ["初建", "扩建", "精建"];
  function stats(t, season) {
    const k = t.k,
      l = t.l,
      bonus = D.extra(t);
    let rows = [];
    const output = (name, count) => rows.push([name, count + " 份"]);
    if (k === 1) {
      rows.push(
        ["可住人数", B.population(t) + " 人"],
        ["可供劳力", B.population(t) / 2 + " 人"],
        ["额外夜税", D.income(t) + " 金币"]
      );
    } else {
      rows.push(["满员用工", B.staffed(t) + " 人"]);
      if (D.outlets.includes(k))
        rows.push(["服务名额", B.capacity(t) + " 户"], ["最远脚程", B.reach(t) + " 步"]);
      else if (k === 4) output("应季收麦", l * [3, 3, 4, 2][season] + bonus);
      else if (k === 6) output("应季捕鱼", l * (season === 3 ? 1 : 2) + bonus);
      else if (k === 13) {
        output("香料", l + bonus);
        output("轮值进货", l * 2);
      } else if ([5, 11, 12].includes(k)) {
        const i = k === 5 ? 0 : k === 11 ? 2 : 4;
        output("消耗" + B.provisions[i], l * 2);
        output("制成" + B.provisions[i + 1], (k === 5 ? 3 : 2) * l + bonus);
      }
    }
    return rows;
  }
  function promotion(d, t) {
    if (!t || !D.supported(t.k)) return false;
    const top = B.types[t.k].top;
    const level = Math.min(top, t.l + 1);
    d.studio = { target: t.at, id: "advance", level, permit: t.permit || 1, pose: model.initial(t.k) };
    return true;
  }
  function upgrade(d) {
    const s = d.studio,
      t = d.net.cells[s.target],
      k = t.k,
      top = B.types[k].top,
      l = s.level;
    const only = l === t.l;
    const free = only && !t.permit && t.l >= 2;
    const preview = { ...t, l, permit: l === 1 ? undefined : s.permit };
    const source = stats(t, d.season),
      dest = stats(preview, d.season);
    const rule = D.needs(t, l, d.view.game.hall);
    const cost = B.types[k].cost.map((n) => n * l);
    const eligible = l === t.l + 1 || free;
    const issue =
      rule || (l > t.l + 1 ? "须依次扩建" : l < t.l ? "已完成该级" : only && !free ? "当前等级" : "");
    return {
      t,
      k,
      l,
      top,
      preview,
      cost,
      eligible,
      issue,
      source,
      dest,
      free,
      op: { op: free ? "permit" : "rise", k, at: t.at, permit: s.permit },
    };
  }
  function advance(d) {
    const s = d.studio,
      { t, k, l, top, preview, cost, eligible, issue, source, dest, free } = upgrade(d);
    const title = k === 1 ? D.homes[l - 1] : B.types[k].name;
    const trace = `<div class="st-levels">${Array.from({ length: top }, (_, i) => {
      const label = k === 1 ? D.homes[i] : stageNames[i];
      return btn(
        "level-" + (i + 1),
        `<b>${numerals[i]}</b>${label}`,
        l === i + 1 ? "on" : i < t.l ? "done" : ""
      );
    }).join("")}</div>`;
    const forecast = d.work.by.get(t.at);
    const needs =
      k === 1 && l > 1
        ? `<p><b class="${t.h >= D.standing[l - 1] ? "good" : "short"}">安居 ${t.h} / ${D.standing[l - 1]}</b>
        ${["", "先接通井亭、街市与口粮。", "修浴场、供布，远离窑炉噪声。", "建学馆、望火楼和花园，备足布匹与陶器。"][l - 1]}</p>`
        : "";
    const home = k === 1;
    const extra = forecast?.need.slice(0, 3).join(" · ");
    return `<section data-name="advance" class="st-window" role="dialog" aria-label="建筑升级" aria-modal="true">
      <header><strong>建筑升级</strong><span>${B.address(t.at)}　·　${B.types[k].name}　/　现为 ${numerals[t.l - 1]} 级</span>
      <div>${closed()}</div></header>
      <main>${easel(d, title + "　" + numerals[l - 1], (l > t.l ? "扩建预览" : l < t.l ? "旧貌" : "当前等级") + "　·　" + (t.craft ? A.label(t) : "原有外观"), trace)}
        <section class="st-promotion">
          <div class="st-heading"><b>${t.permit ? "本户定业" : "选择方向"}</b><small>${t.permit ? "沿用原有方向" : "施工后保留选择"}</small></div>
          <div class="st-branches">${D.branches(t, Math.max(2, l))
            .map(([name, tip], i) =>
              btn(
                "permit-" + (i + 1),
                `<b>${name}</b><span>${tip}</span>`,
                s.permit === i + 1 ? "on" : "",
                name,
                !!t.permit && i + 1 !== t.permit
              )
            )
            .join("")}</div>
          <div class="st-numbers">
            <div><b>${home ? "按当前安居" : "每夜满产"}</b><span>现有</span><span>${numerals[l - 1]} 级</span></div>
            ${source.map(([label, n], i) => `<div><span>${label}</span><span>${n}</span><b class="${dest[i][1] !== n ? "gold" : ""}">${dest[i][1]}</b></div>`).join("")}
          </div>
          <div class="st-needs"><b>${l > t.l ? "扩建条件" : "建筑近况"}</b>
            ${l > t.l ? `<p class="${d.view.game.hall >= D.hallFor(t, l) ? "good" : "short"}">议事厅 ${d.view.game.hall} / ${D.hallFor(t, l)} 级</p>` : ""}
            ${needs}<p>${extra ? "今夜留意　" + extra : home ? "每户口粮按现行法令供给。" : "扩建后需备足人手和原料。"}</p>
          </div>
        </section>
      </main>
      <footer><div><b>${l > t.l ? "升至 " + numerals[l - 1] + " 级　" + money(d, cost) : free ? "现有楼宇可免费定业" : l === t.l && l === top ? "已到最高等级" : "可切换等级查看效果"}</b>
        <small>${home ? "房屋扩建不会退级。安居、实际住户与收入仍随生活条件变化。" : "选择方向后随楼保留。核对图纸后施工，保留库存与进度。"}</small></div>
        ${button("dismiss", "返回")}
        ${btn("rise", issue || (free ? "确定方向" : "列入图纸") + " " + key("Enter"), "sq-primary", "", !!issue || !eligible)}
      </footer></section>`;
  }
  function mount(d) {
    const s = d.studio;
    if (d.dialog === "studio") {
      model.mount(d, P.lot(d), s.pose);
      K.mount(d, FrostQuayside.render);
    } else if (d.dialog === "advance") model.mount(d, upgrade(d).preview, s.pose);
    else model.clear(d);
  }
  function write(d) {
    const s = d.studio,
      shelf = d.drawers[s.id],
      page = s.pages[s.id];
    if (s.slot === -1) s.slot = shelf.findIndex((t) => !t);
    const i = s.slot;
    if (i === -1) {
      s.message = "栏位已满，选一栏后可替换";
      return;
    }
    if (shelf[i] && !s.replace) {
      s.replace = true;
      s.message = "再次点击，替换样式 " + numerals[i];
      return;
    }
    s.replace = false;
    const prev = shelf[i];
    shelf[i] = { ...page };
    try {
      localStorage.setItem(P.shelf, JSON.stringify(d.drawers));
      s.message = "已存入本机 · " + numerals[i];
    } catch {
      shelf[i] = prev;
      s.message = "本机存储不可用，未写入";
    }
  }
  function act(d, code, api) {
    const s = d.studio;
    if (!s || !["advance", "studio"].includes(d.dialog)) return;
    const [cmd, i, j] = code.split("-"),
      n = Number(i);
    const { refresh, stage, dialog, clear, update } = api;
    const pose = s.pose;
    if (cmd === "light") {
      pose.light = +!pose.light;
      return refresh(d);
    }
    if (d.dialog === "advance") {
      const u = upgrade(d);
      if (cmd === "permit" && !u.t.permit && (n === 1 || n === 2)) s.permit = n;
      if (cmd === "level" && Number.isInteger(n) && n >= 1 && n <= u.top) s.level = n;
      if (cmd === "rise" && u.eligible && !u.issue) {
        dialog(d, "");
        if (stage(d, [u.op], u.t.at)) d.api.say("已列入图纸 · 回车核对施工");
        return;
      }
      return refresh(d);
    }
    const id = s.id,
      page = s.pages[id],
      group = A.families[id],
      target = P.target(d);
    s.message = "";
    if (cmd !== "save") s.replace = false;
    if (cmd === "interior" && s.id === "house" && !K.open(s)) {
      model.clear(d);
      const lot = P.lot(d);
      FrostLodgeUI.open(d.view, lot, target ? B.address(target.at) : "新建样式", true, (plan) => {
        if (d.studio !== s || d.dialog !== "studio") return;
        if (plan) {
          P.edit(s, id, { ...page, craft: A.furnish(page.craft, plan) });
          s.message = "内装已保留 · 收藏样式或列入图纸";
        }
        refresh(d);
      });
      return;
    }
    if (cmd === "tilezoom" && A.pattern(page.craft)) {
      pose.detail = pose.detail ? null : {};
      return refresh(d);
    }
    if (K.act(d, cmd, n)) return refresh(d);
    if (cmd === "undo" || cmd === "redo") P.recall(s, cmd === "undo");
    else if (cmd === "tab" && P.families[n]) s.id = P.families[n];
    else if (cmd === "theme" && group.designs[n]) {
      const choice = P.prime(id, n);
      const motif = A.pattern(page.craft);
      if (motif) choice.craft = A.decorate(choice.craft, motif);
      choice.craft += A.inside(page.craft);
      P.edit(s, id, { ...choice, r: page.r });
    } else if (cmd === "blank") P.edit(s, id, { ...page, craft: A.empty + A.inside(page.craft) });
    else if (cmd === "rotate" && ["house", "court"].includes(id))
      P.edit(s, id, { ...page, r: count(page.r + 1, 4) });
    else if (cmd === "hue") P.edit(s, id, { ...page, c: n });
    else if (["left", "right", "set"].includes(cmd) && group.fields[n]) {
      const max = group.fields[n][1].length;
      const value = cmd === "set" ? +j : count(+page.craft[n] + (cmd === "left" ? -1 : 1), max);
      P.edit(s, id, { ...page, craft: A.set(page.craft, n, value) });
    } else if (cmd === "load" && n >= 0 && n < P.slots) {
      const record = d.drawers[id][n];
      const active = record && record.r === page.r && record.c === page.c && record.craft === page.craft;
      s.slot = s.slot === n && active ? -1 : n;
      if (s.slot !== -1) {
        if (record) P.edit(s, id, record);
        s.message = record ? "已取用样式 " + numerals[n] : "空栏 " + numerals[n] + " · 可存入当前样式";
      }
    } else if (cmd === "save") write(d);
    else if ((cmd === "apply" || cmd === "original") && target) {
      const op = P.finish(target, page, cmd === "original");
      dialog(d, "");
      clear(d);
      if (!stage(d, [op], target.at)) {
        d.selected = target.at;
        update(d);
        d.api.say("外观没有变化");
      }
      return;
    } else if (cmd === "take") {
      dialog(d, "");
      clear(d);
      d.mode = "stamp";
      d.k = group.k;
      d.r = page.r;
      d.color = page.c;
      d.craft = page.craft;
      d.brush = id;
      update(d);
      return;
    }
    if (s.id !== id) {
      s.slot = -1;
      s.pose = model.initial(A.families[s.id].k, pose.light);
    }
    refresh(d);
  }
  function keypress(d, e) {
    const k = e.code;
    if (d.dialog === "studio" && !e.ctrlKey) {
      if (k === "KeyV" && d.studio.id === "house" && !K.open(d.studio)) return "draft:interior";
      const code = K.key(d, e);
      if (code) return "draft:" + code;
    }
    if (k === "Escape" || k === "F6" || k === "KeyN") return "dismiss";
    if (e.ctrlKey) return k === "KeyZ" && !e.shiftKey ? "draft:undo" : "draft:redo";
    if (k === "Enter" || k === "NumpadEnter")
      return d.dialog === "advance" ? "draft:rise" : P.target(d) ? "draft:apply" : "draft:take";
    if (k === "KeyL") return "draft:light";
    if (d.dialog === "studio") {
      if (k === "KeyR") return "draft:rotate";
      if (/^Digit[1-4]$/.test(k)) return "draft:tab-" + (Number(k.at(-1)) - 1);
    }
    return "";
  }
  return { begin, studio, advance, promotion, mount, act, key: keypress, turn };
})();
