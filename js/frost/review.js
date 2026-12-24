"use strict";
const FrostReview = (() => {
  const $ = (id) => document.getElementById(id);
  const Replay = FrostRewind;
  const rates = [0.125, 0.25, 0.5, 1];
  const names = {
    plate: "钢甲",
    bell: "钟铜",
    bronze: "青铜",
    crystal: "晶石",
    scale: "鳞片",
    bone: "骨甲",
    stone: "岩石",
    wood: "木质",
    leather: "皮革",
    hide: "兽皮",
    cloth: "衣料",
  };
  function nextImpact(r, step) {
    const all = r.marks;
    if (!all.length) return null;
    const j = r.choice && r.choice.i === r.index ? all.indexOf(r.choice) : -1;
    if (j >= 0) return all[(j + step + all.length) % all.length];
    if (step < 0) return all.findLast((m) => m.i < r.index) ?? all.at(-1);
    return all.find((m) => m.i > r.index) ?? all[0];
  }
  // Keep close contacts separate on the mouse rail. Pool neighbouring
  // markers around their mean; never alter the frame or the seek clock.
  function spread(r, width) {
    const n = r.marks.length;
    if (!n || width < 1) return;
    const gap = Math.min(17, width / n);
    const groups = [];
    for (let i = 0; i < n; i++) {
      const value = r.marks[i].at * width - i * gap;
      groups.push({ value, n: 1 });
      while (groups.length >= 2 && groups.at(-2).value > groups.at(-1).value) {
        const b = groups.pop(),
          a = groups.at(-1);
        a.value = (a.value * a.n + b.value * b.n) / (a.n + b.n);
        a.n += b.n;
      }
    }
    let j = 0;
    for (const group of groups) {
      const x = Math.min(width - (n - 1) * gap - gap * 0.5, Math.max(gap * 0.5, group.value));
      for (let i = 0; i < group.n; i++, j++) {
        const t = r.marks[j].tag;
        t.style.left = x + j * gap + "px";
        t.style.width = Math.min(gap, 15) + "px";
      }
    }
  }
  function caption(hit) {
    const kind =
      hit.kind ||
      (hit.block ? "格挡" : hit.defender ? "受击" : hit.stagger ? "破防" : hit.critical ? "暴击" : "命中");
    const bit =
      hit.part == null || hit.defender || hit.block
        ? ""
        : hit.beast
          ? hit.part
            ? "侧身"
            : "躯干"
          : hit.part
            ? "肩甲"
            : "胸甲";
    const wear = hit.armor ? "甲片脱落" : hit.gap ? "穿隙 +" + hit.gap + "%" : "";
    const point = hit.range >= 0 ? (hit.leverage ? "发力 " : "") + hit.range.toFixed(2) + " 米" : "";
    return [
      kind,
      hit.pommel ? "杆尾" : "",
      hit.garment || bit,
      hit.coating || names[hit.material],
      hit.padding,
      wear,
      point,
    ]
      .filter(Boolean)
      .join("  ·  ");
  }
  function info(r) {
    const frames = r.tape.clips,
      i = r.index,
      now = frames[i].time;
    const read = $("reviewHead"),
      label = $("reviewInfo"),
      value = $("reviewValue");
    const elapsed = now - frames[0].time;
    const ratio = elapsed / r.duration;
    const clock = $("reviewTime");
    clock.textContent = elapsed.toFixed(2) + " / " + r.duration.toFixed(2) + " s";
    clock.title = "第 " + (i + 1) + " 帧，共 " + frames.length + " 帧";
    const bar = $("reviewSeek");
    bar.value = String(Math.round(elapsed * 1000));
    bar.style.setProperty("--pass", Math.min(100, ratio * 100) + "%");
    bar.setAttribute("aria-valuetext", clock.title);
    $("reviewPlay").textContent = r.playing ? "Ⅱ  暂停" : "▶  播放";
    $("reviewSpeed").textContent = rates[r.speed] + "×";
    $("reviewBack").disabled = !i;
    $("reviewAhead").disabled = i === frames.length - 1;
    const last =
      r.choice?.i === i ? r.choice : r.marks.findLast((m) => m.i <= i && now - frames[m.i].time < 0.184);
    const live = r.pinned && !r.active;
    const hit = live ? null : last?.hit;
    for (const m of r.marks) m.tag.classList.toggle("selected", !!hit && m === last);
    const motion = $("reviewTravel");
    const { drift, plate } = frames[i];
    motion.hidden = live || (!drift && !plate);
    if (!motion.hidden) {
      if (plate) {
        const turn = Math.round((plate.turn * 1800) / Math.PI) * 0.1;
        const travel = Math.round(plate.travel * 1000) * 0.1;
        const action = travel < 0 ? "回弹" : "回缩";
        motion.textContent = `盾面${action} ${Math.abs(travel).toFixed(1)} 厘米　偏转 ${turn > 0 ? "+" : ""}${turn.toFixed(1)}°`;
      } else
        motion.textContent = `位移 ${drift.distance.toFixed(2)} 米　速度 ${drift.speed.toFixed(2)} 米/秒`;
    }
    read.classList.toggle("landed", !!hit);
    read.classList.toggle("received", !!hit?.defender);
    if (hit) {
      label.textContent = caption(hit);
      value.textContent = hit.total ? (hit.returned ? hit.returned + " " : "") + Math.round(hit.total) : "";
    } else {
      const j = r.marks.find((m) => m.i > i)?.i;
      label.textContent =
        j != null
          ? "距离命中 " + Math.round(1000 * (frames[j].time - now)) + " ms"
          : i === frames.length - 1
            ? r.active
              ? "收招"
              : "当前画面"
            : "招式回看";
      value.textContent = "";
    }
    $("reviewCount").textContent = r.marks.length ? r.marks.length + " 个落点" : "自由演练";
  }
  // The user can pan off-centre. Keep that framing as the selected actor
  // moves, including when stepping backwards across a lunge or a shove.
  function target(view) {
    const unit = view.frozen.all[view.frozen.index];
    const model =
      unit === view.game.h ? view.hero : unit === view.game.pet ? view.companion?.body : view.units.get(unit);
    return model?.position;
  }
  function pick(view, index, manual = true, live = false, choice = null) {
    const p = view.frozen;
    const r = p?.review;
    if (!r) return;
    if (manual) r.playing = false;
    const root = target(view),
      x = root?.x,
      z = root?.z;
    const clip = Replay.seek(view, r, index, live);
    r.choice = choice;
    if (root) {
      p.x += root.x - x;
      p.z += root.z - z;
    }
    if (manual) r.clock = clip.time;
    info(r);
  }
  function move(view, time, manual = true) {
    const r = view.frozen.review,
      clips = r.tape.clips;
    let a = 0,
      b = clips.length - 1;
    while (a < b) {
      const k = (a + b) >> 1;
      if (time < (clips[k].time + clips[k + 1].time) * 0.5) b = k;
      else a = k + 1;
    }
    if (a !== r.index || manual) pick(view, a, manual);
  }
  function open(view) {
    const r = (view.frozen.review = Replay.open(view));
    const bar = $("reviewBar"),
      panel = $("reviewHead");
    bar.hidden = panel.hidden = !r;
    if (!r) return;
    r.speed = 1;
    const clips = r.tape.clips;
    const start = clips[0].time;
    r.duration = Math.max(0.001, clips.at(-1).time - start);
    r.clock = clips.at(-1).time;
    r.marks = [];
    const tags = $("reviewMarks");
    tags.replaceChildren();
    for (let i = 0; i < clips.length; i++) {
      const shot = clips[i];
      if (!shot.hit) continue;
      const list = shot.contacts || [shot.hit];
      for (const [k, hit] of list.entries()) {
        const tag = document.createElement("button");
        const m = { i, hit, at: (shot.time - start) / r.duration, tag };
        r.marks.push(m);
        tag.type = "button";
        tag.title =
          "跳至 " +
          (shot.time - start).toFixed(2) +
          " s　" +
          (list.length > 1 ? "同帧 " + (k + 1) + "/" + list.length + "　" : "") +
          caption(hit);
        tag.setAttribute("aria-label", tag.title);
        tag.className = hit.guard ? "guard " + hit.guard : hit.defender ? "received" : hit.ally ? "ally" : "";
        tag.onclick = () => pick(view, i, true, false, m);
        tags.appendChild(tag);
      }
    }
    r.observer = new ResizeObserver(([entry]) => spread(r, entry.contentRect.width));
    r.observer.observe(tags);
    spread(r, tags.clientWidth);
    $("reviewFocus").disabled = $("reviewHit").disabled = !r.marks.length;
    const rail = $("reviewSeek");
    rail.max = String(Math.max(1, Math.round(r.duration * 1000)));
    rail.oninput = () => move(view, start + Number(rail.value) / 1000);
    rail.onpointerdown = () => pause(view);
    info(r);
  }
  // Search both sides of the swing, favouring an unobstructed view
  // of the actual triangle. This runs only on an explicit camera request.
  function focus(view) {
    const p = view.frozen,
      r = p.review;
    if (!r.marks.length) return;
    const chosen =
      r.choice?.i === r.index
        ? r.choice
        : r.marks.reduce((a, b) => (Math.abs(b.i - r.index) < Math.abs(a.i - r.index) ? b : a));
    const { i: index, hit } = chosen;
    pick(view, index, true, false, chosen);
    const T = Art.T;
    const point = new T.Vector3(hit.x, hit.y, hit.z);
    const skins = r.tape.tracks.map((t) => t.actor.userData.hitSurface?.draw).filter(Boolean);
    const ray = new T.Raycaster();
    const normal = new T.Vector3(hit.nx, hit.ny, hit.nz);
    const length =
      ((hit.large ? 3.67 : 2.42) * Math.tan((Math.PI * 49.5) / 360)) /
      Math.tan((Math.PI * view.camera.fov) / 360);
    const axis = new T.Vector3(),
      eye = new T.Vector3();
    let best = -Infinity;
    const again = r.focus === chosen;
    const before = p.yaw;
    for (const [offset, pitch] of [
      [1.887, 0.157],
      [-1.887, 0.157],
      [2.296, 0.243],
      [-2.296, 0.243],
      [1.536, 0.316],
      [-1.536, 0.316],
      [2.096, 0.534],
      [-2.096, 0.534],
    ]) {
      const yaw = hit.angle + offset;
      axis.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
      const alignment = axis.dot(normal);
      eye.copy(point).addScaledVector(axis, length);
      ray.set(eye, axis.negate());
      ray.far = length;
      const obstruction = ray.intersectObjects(skins, false)[0];
      const cover = obstruction ? length - obstruction.distance : 0;
      const change = again ? -Math.cos(before - yaw) * 1.4 : -Math.abs(Math.abs(offset) - 1.9) * 0.36;
      const score = change + alignment * 0.4 - Math.max(0, cover - 0.065) * 4.67 - pitch * 0.72;
      if (score <= best) continue;
      best = score;
      p.yaw = FrostChase.wrap(yaw);
      p.pitch = pitch;
      if (!again && cover < 0.064 && alignment > 0.59) break;
    }
    r.focus = chosen;
    p.x = hit.x;
    p.y = Math.max(0.17, hit.y - length * 0.067);
    p.z = hit.z;
    p.panX = p.panY = p.roll = 0;
    p.radius = length;
    p.dirty = true;
  }
  function act(view, cmd) {
    const r = view.frozen.review;
    if (!r) return false;
    const end = r.tape.clips.length - 1;
    switch (cmd) {
      case "focus":
        focus(view);
        break;
      case "play":
        if (!r.playing && r.index === end) pick(view, 0);
        r.playing = !r.playing;
        info(r);
        break;
      case "slower":
        r.speed = (r.speed + 1) % rates.length;
        info(r);
        break;
      case "previous":
        pick(view, r.index - 1);
        break;
      case "next":
        pick(view, r.index + 1);
        break;
      case "first":
        pick(view, 0);
        break;
      case "latest":
        pick(view, end, true, true);
        break;
      case "lastHit":
      case "nextHit": {
        const m = nextImpact(r, cmd === "lastHit" ? -1 : 1);
        if (m) pick(view, m.i, true, false, m);
        break;
      }
      default:
        return false;
    }
    return true;
  }
  function pause(view) {
    const r = view.frozen?.review;
    if (r?.playing) {
      r.playing = false;
      info(r);
    }
  }
  function advance(view, dt) {
    const r = view.frozen?.review;
    if (!r?.playing) return;
    r.clock += dt * rates[r.speed];
    const last = r.tape.clips.at(-1);
    if (r.clock >= last.time) {
      pick(view, r.tape.clips.length - 1);
      return;
    }
    move(view, r.clock, false);
  }
  function close(view) {
    const r = view.frozen.review;
    if (!r) return;
    r.observer.disconnect();
    Replay.close(view, r);
    $("reviewMarks").replaceChildren();
    const rail = $("reviewSeek");
    rail.oninput = rail.onpointerdown = null;
    $("reviewHead").hidden = $("reviewBar").hidden = true;
    view.frozen.review = null;
  }
  return { open, act, close, advance, pause, target };
})();
