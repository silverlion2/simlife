"use strict";
// The studio owns playback and disposes its RAF when the player leaves.
// Only chapter, move and standing positions persist across field guide visits.
const FrostTacticsUI = (() => {
  const Guide = FrostTactics;
  const Chart = FrostTacticsChart,
    Probe = FrostTacticsProbe;
  // A marker follows this local field book across page switches and Y.
  // Store only metre coordinates, never the isolated opponent rigs.
  const shelves = new WeakMap();
  function bookmark(s) {
    let book = shelves.get(s);
    if (!book) {
      book = new Map();
      shelves.set(s, book);
    }
    const page = [s.page, s.slot, s.rank].join("/");
    if (!book.has(page)) book.set(page, { move: 0, points: [] });
    return book.get(page);
  }
  const actions = ["蓄势", "出招", "收势"];
  const seconds = (t) => t.toFixed(2);
  function tabs(s, btn) {
    const active = !s.page || s.page === "night" || s.page === "crown";
    const places = Frost.zones.map((z, i) =>
      btn("species:" + i, z.name, active && s.zone === i ? "active" : ""),
    );
    for (const key of ["road", "sea"])
      places.push(btn("tactic:" + key, Guide.menu[key], key === s.page ? "active" : ""));
    return places.join("");
  }
  function command(view, s, param) {
    const [key, v] = param.split(",");
    const i = Number(v);
    if (key === "road" || key === "sea") return Guide.open(s, key, key === "road" && s.zone < 3 ? s.zone : 0);
    if (key === "crown") return s.zone < 3 && s.role === 2 && Guide.open(s, key, s.zone, 2);
    if (key === "slot") return Guide.open(s, s.page, i, s.rank);
    const controller = view.inspection?.lesson;
    if (key === "move") controller?.choose(i);
    if (key === "step") controller?.step(i);
    return false;
  }
  function key(view, s, e) {
    if (e.code === "F3") {
      e.preventDefault();
      return true;
    }
    const controller = view.inspection?.lesson;
    if (!controller || !s.page) return false;
    if (e.code === "KeyR") controller.reset();
    else if (/^Digit[123]$/.test(e.code)) controller.step(Number(e.code.slice(-1)) - 1);
    else if (e.code === "Space" && e.target?.tagName !== "BUTTON") controller.replay(0);
    else return false;
    e.preventDefault();
    return true;
  }
  function show(view, s, { btn, title, detailTools, resistances, injury }) {
    const f = Guide.lesson(s),
      shelf = bookmark(s);
    f.move = shelf.move;
    const roles = Guide.pages[s.page]
      .map((name, i) => btn("tactic:slot," + i, name, i === s.slot ? "active" : ""))
      .join("");
    const moves = f.moves.map((c, i) => btn("tactic:move," + i, c.name, i ? "" : "active")).join("");
    const name = Guide.menu[s.page];
    const chapter =
      s.page === "crown"
        ? "循灯各阶　·　速战二阶起"
        : s.page === "sea"
          ? s.rank + " 阶　·　" + f.area
          : f.area;
    const phases = actions.map((name, i) => btn("tactic:step," + i, name)).join("");
    const back = s.page === "crown" ? btn("species:" + s.zone, "基础图鉴") : "";
    title(
      "远征手记　·　" + name,
      '<div class="tabs codex-zones">' +
        tabs(s, btn) +
        "</div>" +
        '<div class="display-case codex codex-tactics" style="--glint:' +
        f.color +
        '">' +
        '<section class="showpiece">' +
        detailTools +
        '<canvas id="blueprint" tabindex="0" width="958" height="918" aria-label="' +
        f.name +
        '的立体模型，拖动或用方向键旋转"></canvas>' +
        '<div class="rotate"><button data-act="spin:-1" aria-label="向左观察">↶</button><span>拖动环视 · 滚轮缩放 · 1–3 定格</span><button data-act="spin:1" aria-label="向右观察">↷</button></div>' +
        "</section>" +
        '<section class="entry">' +
        '<div class="tabs lesson-roles">' +
        roles +
        back +
        "</div>" +
        '<div class="lesson-tag"><small>' +
        chapter +
        "</small><small>韧性　" +
        FrostImpact.limit(f.moves[0].e) +
        "</small></div>" +
        "<h2>" +
        f.name +
        "</h2>" +
        '<p class="folklore">' +
        f.notes +
        "</p>" +
        '<div class="tabs lesson-moves" role="group" aria-label="选择招式">' +
        moves +
        "</div>" +
        '<div class="lesson-board">' +
        '<figure><canvas width="252" height="164" id="lessonTrack" tabindex="0" aria-label="俯视试位。点按或拖动，方向键微调，R 复位" aria-keyshortcuts="ArrowUp ArrowDown ArrowLeft ArrowRight r" title="红色是攻势，青圈是建议落脚点。按图中锁定的轨迹试位，假设原地不挡。方向键微调，右键或 R 复位。"></canvas><figcaption></figcaption></figure>' +
        '<div><strong id="lessonTip" role="status"></strong><p id="lessonExplain" role="status"></p></div>' +
        "</div>" +
        '<div class="lesson-time"><input id="lessonSeek" type="range" min="0" max="1000" step="1" aria-label="拆招时间轴"><output id="lessonClock" for="lessonSeek"></output></div>' +
        '<div class="lesson-cues" role="group" aria-label="定格招式阶段">' +
        phases +
        "</div>" +
        '<div class="resist-strip" title="负值是弱点。碎甲降低物理与元素抗性。"></div>' +
        '<div class="pair">' +
        btn("replay:0", "播放招式", "primary") +
        btn("replay:1", "演示受击") +
        btn("replay:2", "碎甲 0/3") +
        "</div>" +
        "</section>" +
        "</div>",
      true,
    );
    const root = document.querySelector(".codex-tactics");
    const $ = (id) => root.querySelector(id);
    const canvas = $("#blueprint"),
      tip = $("#lessonTip"),
      explain = $("#lessonExplain");
    view.preview(canvas, { foe: { folio: f } });
    const studio = view.inspection;
    const track = $("#lessonTrack"),
      seek = $("#lessonSeek"),
      clock = $("#lessonClock");
    const steps = [...root.querySelectorAll(".lesson-cues button")];
    const skills = [...root.querySelectorAll(".lesson-moves button")];
    const [play, hit, plate] = root.querySelectorAll(".pair button");
    const motion = () => f.moves[f.move];
    let last = -1,
      time = 0,
      playing = false,
      resume = false,
      ticket = 0,
      scheduledTime = 0,
      injured = false,
      trial = null,
      pointer = null;
    function armor() {
      $(".resist-strip").innerHTML = "<small>抗性</small>" + resistances(f.zone, motion().e, f.dents);
      plate.textContent = (f.dents === 3 ? "重装 " : "碎甲 ") + f.dents + "/3";
      if (f.page === "crown") {
        const crest = ["外角", "铜角", "冰冠"][f.slot];
        plate.title = [
          "拆开一侧肩扣，观察同侧" + crest + "如何下垂。实战中两侧都能先破。",
          "再拆另一侧肩扣，两侧" + crest + "都会松脱。",
          "拆开胸扣，观察面甲下方的锁片如何分开。",
          "复原两侧肩甲、胸扣和面甲，比较破甲前后的抗性。",
        ][f.dents];
        plate.setAttribute("aria-description", plate.title);
      }
    }
    function status() {
      const active = playing
        ? "暂停招式"
        : resume
          ? "继续播放"
          : time >= motion().duration
            ? "重播招式"
            : "播放招式";
      if (play.textContent !== active) play.textContent = active;
      play.setAttribute("aria-pressed", String(playing));
      hit.setAttribute("aria-pressed", String(injured));
    }
    function report(t) {
      const c = motion();
      const q = Guide.timeline(c, t);
      time = q.t;
      // The last tick belongs to the terminal pose. Rounding an earlier
      // frame to 1000 could show the end while the action was still live.
      const k = time >= c.duration ? 1000 : Math.min(999, Math.round((1000 * time) / c.duration));
      seek.value = String(k);
      seek.style.setProperty("--played", k * 0.1 + "%");
      clock.textContent = seconds(time) + " / " + seconds(c.duration) + " 秒";
      seek.setAttribute("aria-valuetext", actions[q.phase] + " " + seconds(time) + " 秒");
      const note = (trial?.label || c.name) + "　·　" + Guide.cue(c, q);
      if (tip.textContent !== note) tip.textContent = note;
      if (q.phase !== last) {
        last = q.phase;

        explain.textContent = c.copy[last];
        for (const [i, b] of steps.entries()) b.setAttribute("aria-pressed", String(i === last));
      }
      Chart.draw(track, c, time, trial);
      return { moment: time };
    }
    function cancel() {
      cancelAnimationFrame(ticket);
      ticket = 0;
    }
    function rest() {
      playing = injured = false;
      status();
    }
    function hold(t, partial = true) {
      cancel();
      resume = partial && t > 0 && t < motion().duration;
      studio.study(report(t));
      rest();
    }
    // At first open the raised-weapon keyframe has already been baked
    // by preview(). Only subsequent choices require a second pose.
    // A scrub previews the chart continuously. Only commit the heavy
    // portrait readback when the pointer is released, even on a long drag.
    const project = () => Chart.frame(motion(), track.width, track.height);
    function select(p) {
      const c = motion();
      trial = p ? Probe.test(c, p) : null;
      const lure = Chart.plan(c).lure;
      $("figcaption").textContent = trial
        ? trial.lure
          ? "引灯速离 · R 复位"
          : "原地不挡 · R 复位"
        : lure
          ? "点图试位 · 青圈压轮"
          : "点图试位 · 青圈走位";
      tip.style.color = trial?.color || "";
      track.dataset.state = trial?.kind || "";
      seek.style.setProperty("--needle", trial?.color || "transparent");
      seek.style.setProperty(
        "--crossing",
        trial?.time == null ? "-10%" : (100 * trial.time) / c.duration + "%",
      );
    }
    function previewTime() {
      // Terminal edges are still active on the final fraction of a frame.
      // A falling lantern, however, lights the street on the impact frame.
      const c = motion();
      if (!trial || trial.time == null) return null;
      return c.id === "toll" || c.a?.falls?.length
        ? trial.time
        : Math.min(trial.time, c.tell + c.span - 1e-7);
    }
    function commit() {
      const p = trial?.p;
      shelf.points[f.move] = p ? { ...p } : null;
      hold(previewTime() ?? time);
    }
    function reset() {
      if (!trial && !pointer) return;
      const prev = pointer?.time ?? time;
      pointer = null;
      select(null);
      hold(prev);
    }
    function discard() {
      if (!pointer) return;
      const old = pointer.time;
      pointer = null;
      select(shelf.points[f.move]);
      report(old);
    }
    function sample(e) {
      if (e.pointerId !== pointer?.id) return;
      const r = track.getBoundingClientRect(),
        m = project();
      if (!r.width || !r.height) return;
      select(
        m.clamp(
          m.point(
            ((e.clientX - r.left) / r.width) * track.width,
            ((e.clientY - r.top) / r.height) * track.height,
          ),
        ),
      );
      report(previewTime() ?? pointer.time);
    }
    track.onpointerdown = (e) => {
      if (e.button !== 0 || pointer) return;
      e.preventDefault();
      track.focus({ preventScroll: true });
      cancel();
      if (playing || injured) hold(time);
      pointer = { id: e.pointerId, time };
      track.setPointerCapture(e.pointerId);
      sample(e);
    };
    track.onpointermove = sample;
    track.onpointerup = (e) => {
      if (e.pointerId !== pointer?.id) return;
      sample(e);
      pointer = null;
      commit();
    };
    track.onlostpointercapture = track.onpointercancel = discard;
    track.oncontextmenu = (e) => {
      e.preventDefault();
      reset();
    };
    track.onkeydown = (e) => {
      if (e.altKey || e.ctrlKey || e.metaKey || pointer) return;
      const shift = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.code];
      if (!shift) return;
      e.preventDefault();
      e.stopPropagation();
      const m = project(),
        p = trial?.p ?? Chart.plan(motion()).target;
      const step = e.shiftKey ? 0.772 : 0.172;
      select(m.clamp({ x: p.x + step * shift[0], z: p.z + step * shift[1] }));
      commit();
    };
    function choose(index, first = false) {
      if (!Number.isInteger(index) || !f.moves[index]) return;
      discard();
      f.move = shelf.move = index;
      last = -1;
      const c = motion(),
        start = Guide.mark(c, 0);
      const times = [c.tell, c.span, c.rest];
      for (const [i, b] of steps.entries()) {
        b.textContent = actions[i] + " " + seconds(times[i]) + " 秒";
        b.title = "按 " + (i + 1) + " 定格" + actions[i];
        b.setAttribute("aria-keyshortcuts", String(i + 1));
      }
      for (const [i, b] of skills.entries()) {
        b.classList.toggle("active", i === index);
        b.setAttribute("aria-pressed", String(i === index));
      }
      select(shelf.points[index]);
      const probeTime = previewTime();
      if (first && probeTime === null) {
        report(start);
        status();
      } else hold(probeTime ?? start, false);
      armor();
    }
    function step(k) {
      if (!Number.isInteger(k) || !actions[k]) return;
      discard();
      hold(Guide.mark(motion(), k));
    }
    function replay(kind) {
      discard();
      cancel();
      if (kind === 2) {
        f.dents = (f.dents + 1) % 4;
        armor();
        hold(time, resume || playing);
        return;
      }
      if (kind === 1) {
        playing = false;
        injured = true;
        status();
        studio.replay((t) => {
          if (t >= 1) rest();
          return { moment: time, injury: injury(t, motion().e.kind === 2) };
        }, 1.39);
        return;
      }
      if (playing) return hold(time);
      const c = motion();
      const from = resume ? time : 0;
      const duration = c.duration - from;
      playing = resume = true;
      injured = false;
      status();
      studio.replay((t) => {
        const result = report(t >= 1 ? c.duration : from + t * duration);
        if (t >= 1) {
          resume = false;
          rest();
        }
        return result;
      }, duration);
    }
    seek.oninput = () => {
      discard();
      // Scrubbing a 1000-step range should not cause 1000 WebGL readbacks.
      scheduledTime = Number(seek.value) * 0.001 * motion().duration;
      if (ticket) return;
      ticket = requestAnimationFrame(() => {
        ticket = 0;
        if (view.inspection === studio) hold(scheduledTime);
      });
    };
    // The live turntable ignores study/replay until it has released the
    // pointer. Keep one requested action so auto-repeat during an orbit
    // neither skips a pose nor starts a second render loop.
    let orbit = null,
      queued = null;
    const afterOrbit = (fn) => (arg) => {
      if (orbit === null) fn(arg);
      else queued = () => fn(arg);
    };
    canvas.addEventListener("pointerdown", (e) => {
      orbit = e.pointerId;
      cancel();
      rest();
    });
    canvas.addEventListener("lostpointercapture", (e) => {
      if (e.pointerId !== orbit) return;
      orbit = null;
      const next = queued;
      queued = null;
      if (view.inspection === studio) next?.();
    });
    studio.lesson = {
      choose: afterOrbit(choose),
      step: afterOrbit(step),
      replay: afterOrbit(replay),
      reset: afterOrbit(reset),
    };
    // A live canvas is aligned to the old CSS box. Freeze the exact
    // frame before enlarging or resizing so it cannot outlive its slot.
    const freeze = () => {
      discard();
      if (playing || injured) hold(time);
    };
    $(".loupe").addEventListener("click", freeze);
    window.addEventListener("resize", freeze);
    studio.onDispose = () => {
      pointer = null;
      queued = null;
      orbit = null;
      cancel();
      window.removeEventListener("resize", freeze);
    };
    choose(f.move, true);
  }
  return { tabs, show, command, key };
})();
