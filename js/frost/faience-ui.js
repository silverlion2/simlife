"use strict";
// Paint the same 25 by 25 grid as the port's banners. The tile on each
// page is a value, never a reference to equipment or to a map reward.
// The ordinary studio history owns ALL edits, including cross-tab stamps.
const FrostKiln = (() => {
  const W = FrostStitch,
    R = FrostRoadSilk,
    A = FrostBorough.architect,
    P = FrostQuayPatterns;
  const side = W.size,
    pitch = 24;
  const stamp = { house: "悬挂门牌", street: "街心花砖", yard: "入户花砖", court: "庭院釉画" };
  const move = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  const open = (s) => !!s?.kiln?.open;
  const dots = (s) => A.pattern(s.pages[s.id].craft) || W.blank;
  const clip = (n) => Math.max(0, Math.min(n, side - 1));
  const point = (x, y) => clip(x) + side * clip(y);
  function put(s, picture) {
    if (!picture) return;
    const at = s.pages[s.id];
    P.edit(s, s.id, { ...at, craft: A.decorate(at.craft, picture) });
  }
  // Re-read ownership on apply. Stored architecture stays valid if its
  // former owner changes flags or the player starts a second campaign.
  function patterns(d) {
    const g = d.view.game.s;
    return [
      ["取战旗 · 先在织旗坊保存一幅旗稿", g.stitch?.dots],
      ["取手绣纹章 · 先在纹章工坊保存手绣", FrostHeraldry.read(g.bastion.device)?.dots],
      ...W.titles.map((name, i) => [name, W.samples[i]]),
      ...R.names.map((name, i) => {
        const a = R.progress(g, i);
        return [name + "　·　" + FrostReach.regions[i] + " " + a.seen + "/" + a.total, R.take(g, i)];
      }),
    ];
  }
  const valid = (p) => p && p !== W.blank;
  function page(d, btn, key) {
    const s = d.studio,
      u = s.kiln,
      t = dots(s);
    const plate = patterns(d)
      .map(([name, p], i) => {
        const have = valid(p);
        const text = ["战旗", "手绣"][i];
        const mark = have ? `<canvas width="100" height="100" data-fx-source="${i}"></canvas>` : "";
        const label = have && text ? "取" + text + "图案" : name;
        return btn(
          "copytile-" + i,
          mark + (text ? `<span>${text}</span>` : !have ? '<span class="fx-pin">◇</span>' : ""),
          have && p === t ? "on" : "",
          label,
          !have
        );
      })
      .join("");
    const swatches = W.colors
      .map((c, i) =>
        btn(
          "ink-" + i,
          `<i style="--fx-ink:${c || "transparent"}"></i><sup>${i}</sup>`,
          "",
          (i ? W.threads[i] : "擦除") + " (" + i + ")"
        )
      )
      .join("");
    return `<section class="st-faience" aria-label="彩釉绘制">
      <div class="st-heading"><b>${stamp[s.id]}</b><small>25 × 25</small>
      ${btn("unpaint", "擦净", "", "仅擦去本页图案", t === W.blank)}
      ${btn("glaze", "构件 " + key("G"), "st-clay", "返回构件 (G)，保留本次绘制")}</div>
      <div class="fx-pane">
        <div class="fx-backing"><canvas class="fx-desk" data-fx-board width="${side * pitch}" height="${side * pitch}" tabindex="0" aria-label="彩釉画板，方向键选格，空格落笔，数字选色"></canvas></div>
        <div class="fx-moulds" aria-label="可取用的纹样">${plate}
          ${btn("rub", "拓样", "", "拓取当前釉画，可贴到其他页", t === W.blank)}
          ${btn("print", "印上", "", "在本页印上拓样", !u.copy)}
        </div>
      </div>
      <div class="fx-tools">
        ${btn("brush-0", "细笔", "", "细笔 (B)")}
        ${btn("brush-1", "粗笔", "", "粗笔 (D)")}
        ${btn("brush-2", "填色", "", "填满色区 (F)")}
        ${btn("mirror", "镜绘", "", "左右镜像 (X)")}
      </div>
      <div class="fx-colors">${swatches}</div>
    </section>`;
  }
  function tip(s) {
    const id = s.id,
      p = s.pages[id];
    return id === "house"
      ? "门牌挂在门右侧，随房屋扩建保留"
      : id === "court"
        ? Art.faience.slab(p)
          ? "图案铺在庭心 · 四周留白可铺大幅"
          : "图案设在左前角 · 清空池心并换干地可铺大幅"
        : id === "street"
          ? "图案替代路心纹 · 保留两侧路缘与照明"
          : "图案铺在店前门槛 · 保留两侧陈设";
  }
  function act(d, cmd, n) {
    const s = d.studio;
    if (cmd === "glaze") {
      s.kiln ??= { open: false, ink: 2, brush: 0, mirror: false, cursor: Math.floor((side * side) / 2) };
      s.kiln.open = !s.kiln.open;
      return true;
    }
    if (!open(s)) return false;
    const u = s.kiln;
    switch (cmd) {
      case "copytile": {
        const p = patterns(d)[n]?.[1];
        if (valid(p)) put(s, p);
        break;
      }
      case "brush":
        if (Number.isInteger(n) && n >= 0 && n <= 2) u.brush = n;
        break;
      case "ink":
        if (Number.isInteger(n) && n >= 0 && n < W.colors.length) u.ink = n;
        break;
      case "mirror":
        u.mirror = !u.mirror;
        break;
      case "unpaint":
        put(s, W.blank);
        break;
      case "rub":
        if (valid(dots(s))) {
          u.copy = dots(s);
          s.message = "已拓下 · 换到另一页，点「印上」";
        }
        break;
      case "print":
        put(s, u.copy);
        break;
      case "aim":
        break;
      case "mark": {
        const at = u.cursor;
        put(
          s,
          u.brush === 2
            ? W.fill(dots(s), at, u.ink, u.mirror)
            : W.stroke(dots(s), at, at, u.ink, u.brush === 1, u.mirror)
        );
        break;
      }
      default:
        return false;
    }
    return true;
  }

  // Redraw only the editor and its cursor under the brush. A completed
  // pointer stroke replaces at most one building mesh, regardless of speed.
  function draw(canvas, u, picture, at) {
    const c = canvas.getContext("2d");
    const w = canvas.width;
    c.fillStyle = "#112a3c";
    c.fillRect(0, 0, w, w);
    c.lineWidth = 1;
    for (let i = 1; i < side; i++) {
      c.fillStyle = i % 5 === 0 ? "#71958f77" : "#9eddd826";
      const x = i * pitch - 1;
      c.fillRect(0, x, w, 2);
      c.fillRect(x, 0, 2, w);
    }
    FrostFlagstaffArt.stitches(c, picture, pitch);
    if (at < 0) return;
    const x = at % side,
      y = Math.floor(at / side);
    c.strokeStyle = "#fffbde";
    c.lineWidth = 3;
    const ring = (col, row) => {
      const left = col * pitch,
        top = row * pitch;
      c.strokeRect(left + 1.5, top + 1.5, pitch - 3, pitch - 3);
      c.fillStyle = u.ink ? W.colors[u.ink] : "#132331";
      c.fillRect(left + 8, top + 8, pitch - 16, pitch - 16);
    };
    const stamp = (x, y) => {
      ring(x, y);
      if (u.brush === 1) {
        ring(x - 1, y);
        ring(x + 1, y);
        ring(x, y - 1);
        ring(x, y + 1);
      }
    };
    stamp(x, y);
    if (u.mirror) stamp(side - 1 - x, y);
  }
  function mount(d, refresh) {
    const s = d.studio;
    if (!open(s)) return;
    const u = s.kiln,
      root = d.root.querySelector(".st-faience");
    if (!root) return;
    for (const btn of root.querySelectorAll(".fx-colors button,.fx-tools button")) {
      const act = btn.dataset.sq.slice(6);
      const on = act === "mirror" ? u.mirror : act === "ink-" + u.ink || act === "brush-" + u.brush;
      btn.setAttribute("aria-pressed", String(on));
    }
    const canvas = root.querySelector("[data-fx-board]");
    if (!canvas.onpointermove) {
      const plates = patterns(d);
      for (const mini of root.querySelectorAll("[data-fx-source]"))
        FrostFlagstaffArt.stitches(mini.getContext("2d"), plates[+mini.dataset.fxSource][1], 4);
      let hand;
      const locate = (e) => {
        const box = canvas.getBoundingClientRect();
        return point(
          Math.floor((side * (e.clientX - box.left)) / box.width),
          Math.floor((side * (e.clientY - box.top)) / box.height)
        );
      };
      const paint = (at) => draw(canvas, u, hand?.picture || dots(s), at);
      function drag(e) {
        if (hand && hand.id !== e.pointerId) return;
        u.cursor = locate(e);
        if (hand) {
          if (hand.next === u.cursor) return;
          if (hand.brush !== 2)
            hand.picture = W.stroke(
              hand.picture,
              hand.next,
              u.cursor,
              hand.ink,
              hand.brush === 1,
              hand.mirror
            );
          hand.next = u.cursor;
        }
        paint(u.cursor);
      }
      canvas.oncontextmenu = (e) => e.preventDefault();
      canvas.onpointerdown = (e) => {
        if (hand || (e.button !== 0 && e.button !== 2)) return;
        e.preventDefault();
        canvas.focus({ preventScroll: true });
        canvas.setPointerCapture(e.pointerId);
        const at = locate(e),
          ink = e.button === 2 ? 0 : u.ink,
          brush = e.button === 2 && u.brush === 2 ? 0 : u.brush;
        hand = {
          id: e.pointerId,
          ink,
          brush,
          mirror: u.mirror,
          next: at,
          picture:
            brush === 2
              ? W.fill(dots(s), at, ink, u.mirror)
              : W.stroke(dots(s), at, at, ink, brush === 1, u.mirror),
        };
        u.cursor = at;
        paint(at);
      };
      canvas.onpointermove = drag;
      canvas.onpointerleave = () => {
        if (!hand) paint(-1);
      };
      canvas.onfocus = () => paint(u.cursor);
      canvas.onblur = () => {
        if (!hand) paint(-1);
      };
      canvas.onpointerup = (e) => {
        if (hand?.id !== e.pointerId) return;
        drag(e);
        const old = dots(s);
        const next = hand.picture;
        hand = null;
        if (canvas.hasPointerCapture(e.pointerId)) canvas.releasePointerCapture(e.pointerId);
        if (!canvas.isConnected || s !== d.studio) return;
        if (old === next) {
          paint(-1);
          return;
        }
        s.message = "";
        put(s, next);
        refresh(d);
      };
      canvas.onlostpointercapture = canvas.onpointercancel = (e) => {
        if (e.pointerId !== hand?.id) return;
        hand = null;
        paint(-1);
      };
    }
    draw(canvas, u, dots(s), u.keyboard ? u.cursor : -1);
    if (u.keyboard) canvas.focus({ preventScroll: true });
    u.keyboard = false;
  }
  function key(d, e) {
    const k = e.code,
      s = d.studio;
    if (k === "KeyG") return "glaze";
    if (k === "KeyZ") return "tilezoom";
    if (!open(s)) return "";
    if (k === "Escape" || k === "Enter" || k === "NumpadEnter") return "glaze";
    if (/^Digit[0-7]$/.test(k)) return "ink-" + k.slice(-1);
    if (k === "Space" || move[k]) {
      const u = s.kiln;
      u.keyboard = true;
      if (k === "Space") return "mark";
      const [x, y] = move[k];
      u.cursor = point((u.cursor % side) + x, Math.floor(u.cursor / side) + y);
      return "aim";
    }
    return { KeyX: "mirror", KeyB: "brush-0", KeyD: "brush-1", KeyF: "brush-2" }[k] || "";
  }
  return { open, page, tip, act, mount, key };
})();
