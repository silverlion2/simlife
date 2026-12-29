"use strict";
// An optional route through the activities at the square. Completed
// errands are facts from the port itself. Reading ahead never pays a reply.
const FrostWindpostUI = (() => {
  const M = FrostMoot,
    P = FrostPennants,
    A = FrostAssayUI;
  const pages = [
    [
      "帆布上的鹿角",
      "你看见隼爪下那张纸了吗？那是从一面旧帆里拆出来的。沿着上面的针脚往西找，暮林里还有人在举旗。",
    ],
    [
      "两处火光",
      "你立旗的那晚，林子里亮了一盏灯，矿桥上也亮了一盏。教信隼认得你的旗色，它就能把旗送到刀锋够不着的地方。",
    ],
    [
      "海岬回音",
      "断桅上的铜钩还在响。吞帆鳐转身时，海水会分成两道。请在第一道浪卷过来之前，把旗插在你和浪之间。",
    ],
  ];
  const answers = [
    "随信捎来一枚猎印。猎市还亮着灯，少一块帆布就让信隼走一趟松影河谷。",
    "裁帆匠用你的旗样做了一副新背带。再进会猎，点按 C 移旗到脚下，长按 C 可挑落点。",
    "今夜海岸线上全是灯。第一批归船在堤外升起了你的旗。今后，猎市替你移铸时会自备帆布。",
  ];
  const rewards = ["猎印 × 1", "猎印 × 2　帆布 × 2", "移铸永久免加收帆布"];
  const memory = "frost.windpost.compact";
  const state = () => {
    let small = false;
    try {
      small = localStorage.getItem(memory) === "1";
    } catch {}
    return { small, page: 0, book: null };
  };
  function open(s, u, back) {
    const index = Math.min(s.moot.letters, 2);
    if (!back || s.moot !== u.book || u.page > index) u.page = index;
    u.book = s.moot;
  }
  const stars = (s) => s.roost.stars.reduce((a, b) => a + b, 0);
  const regions = (s) => s.moot.wins.filter(Boolean).length;
  function path(g, i, hot = String) {
    const s = g.s,
      goals = M.goals(s, i);
    const task = (name, tip, door, icon) => ({ name, tip, door, icon });
    const issue = task(
      "给远征队下常驻令",
      P.order(s) < 0
        ? "每五战遇首领，带令击败它可得帆布。也可先放飞信隼。"
        : A.forecast(g) + "，每阵首次掷旗会得到支援。",
      "pennants",
      3
    );
    const flight = task(
      "完成一次信隼飞递",
      s.roost.wins[0] ? "战旗落稳后，按 C 召隼移旗。" : "顺风穿过 13 个环，护送信件抵达河谷。",
      "courier",
      11
    );
    const tower = (lv) =>
      task(
        ["广场立旗", "点亮旗台双炬", "为猎旗台加冕"][lv - 1],
        [
          "第一面旗免费，选一面自己喜欢的旗徽。",
          "升到二级，可把猎市装备移铸到别的部位。",
          "升到三级，出猎时可从猎谱带上一招。",
        ][lv - 1],
        "flagstaff",
        4
      );
    const hunt = task(
      i ? "在两处秘境会猎" : "会猎获胜一次",
      i
        ? "已胜 " + regions(s) + " 地。前一地首胜会开放下一地。"
        : "带霜潮旗，按 " + hot(9) + " 掷出。进入旗圈再按一次可以疗伤。",
      "moot",
      1
    );
    const medals = task(
      "飞递集满六星",
      "已集 " + stars(s) + " / 18 星。每六星在旗台添一枚金羽穗。",
      "courier",
      11
    );
    const cape = task(
      "在沉帆海岬击败巨鳐",
      regions(s) < 3 ? "先在三处秘境会猎获胜。点击查看冲锋和漩涡。" : "看到起势就立旗截冲，收旗打断漩涡。",
      "gale",
      9
    );
    if (goals[0] && !i && P.order(s) < 0) {
      issue.name = "送回一匹帆布";
      issue.tip = "可另签常驻令，让远征队在每阵首次落旗时支援。";
    }
    return [
      [issue, tower(1), hunt],
      [flight, hunt, tower(2)],
      [cape, medals, tower(3)],
    ][i];
  }
  const art = (id) =>
    `<i class="mh-icon" aria-hidden="true" style="--ix:${((id % 4) * 100) / 3}%;--iy:${(Math.floor(id / 4) * 100) / 3}%"></i>`;
  const pending = (g, i) => M.goals(g.s, i).findIndex((done) => !done);
  const lead = (g, i) =>
    g.s.moot.letters > i ? "" : pending(g, i) < 0 ? "wpReply:" + i : "wpTask:" + pending(g, i);
  function tip(g, i) {
    const gift = M.stamp(g.s, i);
    if (!gift || i === 2) return rewards[i];
    const full = gift.marks < [1, 2][i] || (i === 1 && gift.cloth < 2);
    return full
      ? "按余量收取 " + gift.marks + " 猎印" + (i ? "、" + gift.cloth + " 帆布" : "")
      : rewards[i];
  }
  function draw(g, u, hot) {
    const s = g.s,
      i = u.page,
      n = s.moot.letters,
      taken = n > i;
    const [name, body] = pages[i],
      goals = M.goals(s, i),
      ready = !!M.stamp(s, i);
    const cards = path(g, i, hot)
      .map(({ name, tip, door, icon }, j) => {
        const done = taken || goals[j];
        const text =
          door === "pennants" && P.order(s) >= 0
            ? P.names[P.order(s)]
            : door === "flagstaff" && s.flagstaff.level
              ? "旗台 " + s.flagstaff.level + " 级"
              : { pennants: "下令", flagstaff: "立旗", moot: "会猎", courier: "放飞", gale: "海岬" }[door];
        return `<button class="wp-task${done ? " wp-done" : ""}${lead(g, i) === "wpTask:" + j ? " mh-default" : ""}" data-act="wpTask:${j}">
       ${art(icon)}<span><strong>${done ? "✓　" : ""}${name}</strong><small ${door === "pennants" ? "id=wpCommand" : ""}>${tip}</small></span>
       <em>${text}　›</em></button>`;
      })
      .join("");
    const tabs = pages
      .map(
        (_, j) => `<button data-act="wpPage:${j}" aria-pressed="${j === i}" ${j > n ? "disabled" : ""}>
      ${n > j ? "✓　" : ""}第${"一二三"[j]}封</button>`
      )
      .join("");
    const next = i < 2;
    return `<section class="wp-letter">
       <div class="wp-plate" role="img" aria-label="暮色中的霜港，信隼守在烛光与封蜡信笺旁">
         <div class="wp-signature"><small>霜港　·　制帆所</small><strong>致守灯人</strong></div>
       </div>
       <div class="wp-page">
        <div class="wp-head"><nav aria-label="往返信笺">${tabs}</nav>
          <button data-act="wpSize" aria-pressed="${u.small}" title="切换广场上方的信件路标">${u.small ? "展开路标" : "折叠路标"}</button></div>
        <h2>${name}</h2>
        <p>${taken ? answers[i] : body}</p>
        <div class="wp-path">${cards}</div>
        <div class="wp-prize" data-ready="${ready}">
          <span><small>${taken ? "已回信" : ready ? "信物齐全" : "回信可得"}</small><b>${tip(g, i)}</b></span>
          ${
            taken
              ? next
                ? ' <button data-act="wpPage:' + (i + 1) + '">下一封　›</button>'
                : '<button data-act="wpMarket">试穿与移铸　›</button>'
              : `<button data-act="wpReply:${i}" ${ready ? 'class="mh-default"' : "disabled"}>${ready ? "回信领赏" : "已完成 " + goals.filter(Boolean).length + " / 3"}</button>`
          }
        </div>
       </div>
       <footer><span>回港按 <kbd>Shift</kbd> ＋ <kbd>M</kbd> 读信</span>
        <button data-act="courier">信隼飞递</button>
        <button data-act="wpMarket">猎市${s.moot.market || s.moot.reserve ? "　◆" : ""}</button>
        <button data-act="moot">风旗会猎　›</button></footer>
     </section>`;
  }
  function sign(g, u, view, el) {
    const s = g.s,
      h = s.flagstaff.level;
    if (
      !g.town ||
      view.build ||
      view.frozen ||
      view.stroll ||
      view.parley ||
      (view.flagstaff && view.flagstaff.scale.x < 0.71)
    )
      return (el.hidden = true);
    const [x, y] = view.project(FrostFlagstaffArt.site, h ? 3.07 : 2.23);
    if (x < 5 || x > view.w - 6 || y < 58 || y > view.h - 122) return (el.hidden = true);
    el.hidden = false;
    const ready = !!M.stamp(s);
    const small = u.small || s.moot.letters === 3;
    const label = ready ? "回信领赏" : s.moot.letters === 3 ? "风旗纪事" : "风旗来信";
    const next = label + small;
    if (el.dataset.name !== next) {
      el.dataset.name = next;
      el.dataset.size = small ? "small" : "full";
      el.dataset.waiting = String(ready);
      el.setAttribute("aria-label", label);
      el.querySelector("span").textContent = label;
    }
    const margin = small ? 26 : 72;
    el.style.left = Math.max(margin, Math.min(view.w - margin, x + (small ? 16 : 54))) + "px";
    el.style.top = y + "px";
  }
  function page(g, u, { title, hot }) {
    title("风旗来信", draw(g, u, hot), true);
  }
  function update(g) {
    const el = document.getElementById("wpCommand");
    if (el && P.order(g.s) >= 0) {
      const text = A.forecast(g) + "，每阵首次掷旗会得到支援。";
      if (el.textContent !== text) el.textContent = text;
    }
  }
  function act(g, u, cmd, n, { show, display, save, chime, say }) {
    const s = g.s;
    if (!g.town || g.result || u.book !== s.moot) return;
    let focus = "";
    if (cmd === "wpPage" && Number.isInteger(n) && n >= 0 && n < 3 && n <= s.moot.letters) u.page = n;
    else if (cmd === "wpSize") {
      u.small = !u.small;
      try {
        localStorage.setItem(memory, u.small ? "1" : "0");
      } catch {}
      focus = cmd;
    } else if (cmd === "wpTask" && Number.isInteger(n) && n >= 0 && n < 3) {
      const destination = path(g, u.page)[n].door;
      if (destination === "moot") {
        const next = s.moot.wins.findIndex((v, j) => !v && g.accessible(j, 1));
        return show(destination, { route: Math.max(0, next) });
      }
      return show(destination);
    } else if (cmd === "wpMarket") return show("moot", 2);
    else if (cmd === "wpReply" && u.page === n && M.mail(g, n)) {
      if (save()) chime();
      else say("回信已送出。本机无法存档，请及时导出进度。");
    } else return;
    display();
    const pick = focus || lead(g, u.page) || (u.page < 2 ? "wpPage:" + (u.page + 1) : "wpMarket");
    document.querySelector('.wp-letter [data-act="' + pick + '"]')?.focus({ preventScroll: true });
  }
  return { state, open, page, update, sign, act };
})();
