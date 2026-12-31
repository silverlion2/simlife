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
      hit.tip || kind,
      hit.tip && (hit.kind || hit.critical || hit.stagger) ? kind : "",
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
    const { drift, plate, witness } = frames[i];
    const note = witness && !live ? FrostWitness.describe(witness) : "";
    if (witness) FrostWitness.info(r, frames[i], live);
    motion.hidden = live || (!drift && !plate && !note);
    if (note) motion.textContent = note;
    else if (!motion.hidden) {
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
    $("reviewCount").textContent = r.marks.length
      ? r.marks.length + " 个落点"
      : r.tape.field ? "行进中" : "自由演练";
  }
  // The user can pan off-centre. Keep that framing as the selected actor
  // moves, including when stepping backwards across a lunge or a shove.
  function target(view) {
    const p = view.frozen,
      mark = p.review?.focus;
    // An impact can be metres away from the currently selected portrait.
    // Attach close-ups to their recipient for frame-by-frame follow through.
    const unit = mark ? mark.hit.subject : p.all[p.index];
    if (!unit) return null;
    const model =
      unit === view.game.h
        ? view.hero
        : unit === view.game.pet
          ? view.companion?.body
          : Replay.enemy(view, unit);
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
    if (root && !r.course) {
      p.x += root.x - x;
      p.z += root.z - z;
    }
    if (r.tape.fallen.size) FrostStill.roster(view);
    if (manual) r.clock = clip.time;
    info(r);
  }
  function stopAt(view, mark) {
    if (view.frozen.review.focus) focus(view, mark);
    else pick(view, mark.i, true, false, mark);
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
    FrostWitness.open(r, view);
    if (!r) return;
    panel.querySelector("span").textContent = r.tape.keeper ? "守护兽回看" : view.game.gale ? "海岬回看" : view.game.moot ? "会猎回看" : r.tape.field ? "秘境回看" : "演武回看";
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
        tag.onclick = () => stopAt(view, m);
        tags.appendChild(tag);
      }
    }
    r.observer = new ResizeObserver(([entry]) => spread(r, entry.contentRect.width));
    r.observer.observe(tags);
    spread(r, tags.clientWidth);
    $("reviewFocus").setAttribute("aria-pressed", "false");
    $("reviewFocus").disabled = $("reviewHit").disabled = !r.marks.length;
    const rail = $("reviewSeek");
    rail.max = String(Math.max(1, Math.round(r.duration * 1000)));
    rail.oninput = () => move(view, start + Number(rail.value) / 1000);
    rail.onpointerdown = () => pause(view);
    info(r);
  }
  // Sample the posed triangles around a contact before tracing exact
  // sight lines. Looking only down one ray often sees a sliver of the
  // target between the player's shoulder and a neighbouring shield.
  function sightline(skins, hit, length, before = null) {
    const T = Art.T;
    const { sin, cos, min, max, abs, atan2 } = Math;
    const point = new T.Vector3(hit.x, hit.y, hit.z);
    const center = point.clone();
    center.y = max(0.17, hit.y - length * 0.067);
    const normal = new T.Vector3(hit.nx, hit.ny, hit.nz).normalize();
    const axis = new T.Vector3(),
      eye = new T.Vector3();
    const rays = new T.Raycaster();
    const nodes = [];
    for (const o of skins) {
      o.updateWorldMatrix(true, false);
      const p = o.geometry.attributes.position;
      const step = max(1, Math.floor(p.count / 2240));
      for (let i = 0; i < p.count; i += step) {
        axis.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld).sub(point);
        const d = axis.lengthSq();
        if (d > 0.0036 && d < length * length * 1.33) nodes.push(axis.x, axis.y, axis.z, d);
      }
    }
    const views = [];
    const facing = atan2(normal.x, normal.z);
    function sample(yaw, pitch) {
      const rise = sin(pitch),
        r = cos(pitch);
      eye
        .set(sin(yaw) * r, rise, cos(yaw) * r)
        .multiplyScalar(length)
        .add(center);
      eye.y = max(0.156, eye.y);
      axis.subVectors(eye, point);
      const depth = axis.length();
      axis.normalize();
      let obscured = 0;
      // Measure a shrinking neighbourhood around the line of sight.
      // Geometry close to the lens costs more than a buckle at the mark.
      const span = hit.large ? 0.511 : 0.336;
      for (let j = 0; j < nodes.length; j += 4) {
        const t = axis.x * nodes[j] + axis.y * nodes[j + 1] + axis.z * nodes[j + 2];
        if (t < 0.059 || t > depth) continue;
        const w = 0.033 + span * (1 - t / depth);
        const u = nodes[j + 3] - t * t;
        if (u < w * w) obscured += min(2, t * 3.26) * (1 - u / (w * w));
      }
      const align = axis.dot(normal);
      const change =
        before != null
          ? -cos(before - yaw) * 0.79 - max(0, cos(before - yaw) - 0.48) * 8.76
          : -abs(cos(yaw - hit.angle) + 0.42) * 0.38;
      const score =
        change +
        align * 0.93 -
        1.84 * Math.log1p(obscured / 6) -
        max(0, 0.26 - align) * 1.55 -
        abs(pitch - 0.306) * 0.83;
      views.push({ yaw, pitch, score, obscured, align });
    }
    for (const pitch of [0.115, 0.35, 0.568, 0.789, 1.018]) {
      for (const side of [-1, 1]) {
        for (const a of [0.316, 0.9, 1.45, 1.895, 2.39, 2.89]) sample(hit.angle + a * side, pitch);
        for (const a of [0.168, 0.683, 1.105]) sample(facing + a * side, pitch);
      }
    }
    // A raised wing or weapon can leave just one obvious view. When the
    // player asks for a second look, also try the edges of that opening
    // at shoulder and knee height. A repeated view remains the fallback
    // if every other shot looks through a solid wall of armour.
    if (before != null) {
      for (const pitch of [-0.064, 0.048, 0.183, 0.437, 0.71])
        for (const offset of [0.64, 0.814, 1.217]) {
          sample(before - offset, pitch);
          sample(before + offset, pitch);
        }
    }
    const shots = before == null ? views : views.filter((v) => cos(v.yaw - before) < cos(0.61));
    shots.sort((a, b) => b.score - a.score);
    let winner = null,
      best = -Infinity;
    for (const v of shots.slice(0, before == null ? 15 : 48)) {
      if (v.score <= best) break;
      const { yaw, pitch } = v;
      eye
        .set(sin(yaw) * cos(pitch), sin(pitch), cos(yaw) * cos(pitch))
        .multiplyScalar(length)
        .add(center);
      eye.y = max(0.156, eye.y);
      axis.subVectors(point, eye);
      rays.far = axis.length();
      rays.set(eye, axis.normalize());
      const obstacle = rays.intersectObjects(skins, false)[0];
      const cover = obstacle ? rays.far - obstacle.distance : 0;
      const score = v.score - max(0, cover - 0.012) * 13;
      if (score > best) {
        best = score;
        winner = { ...v, cover, y: center.y };
      }
    }
    if (before != null && (!winner || winner.cover > 0.191)) {
      const original = sightline(skins, hit, length);
      if (!winner || original.cover < winner.cover) return original;
    }
    return winner;
  }
  // Mantles deform independently from the baked armour geometry. A
  // clear line to a greave may still be completely behind a cloak.
  function occluders(tracks) {
    const list = [];
    for (const track of tracks) {
      // A live rig is its own root. Captured tracks can also wrap the
      // actor in a visibility group for playback and camera switching.
      if (!(track.root ?? track.actor).visible) continue;
      const skin = track.actor.userData.hitSurface?.draw;
      if (skin) list.push(skin);
      for (const m of track.nodes) {
        if (!m.visible || !m.userData.fly || !m.geometry?.attributes?.position) continue;
        m.geometry.computeBoundingSphere();
        list.push(m);
      }
    }
    return list;
  }
  // Search both sides of the swing, favouring an unobstructed view
  // of the actual triangle. This runs only on an explicit camera request.
  function focus(view, mark = null) {
    const p = view.frozen,
      r = p.review;
    if (!r.marks.length) return;
    const chosen =
      mark ??
      (r.choice?.i === r.index
        ? r.choice
        : r.marks.reduce((a, b) => (Math.abs(b.i - r.index) < Math.abs(a.i - r.index) ? b : a)));
    const { i: index, hit } = chosen;
    pick(view, index, true, false, chosen);
    const skins = occluders(r.tape.tracks);
    const length =
      ((hit.large ? 3.67 : hit.ally ? 2.85 : 2.42) * Math.tan((Math.PI * 49.5) / 360)) /
      Math.tan((Math.PI * view.camera.fov) / 360);
    const sight = sightline(skins, hit, length, r.focus === chosen ? p.yaw : null);
    p.yaw = FrostChase.wrap(sight.yaw);
    p.pitch = sight.pitch;
    r.focus = chosen;
    $("reviewFocus").setAttribute("aria-pressed", "true");
    $("stillTitle").textContent = hit.subject ? FrostStill.name(view.game, hit.subject) : hit.kind;
    p.x = hit.x;
    p.y = sight.y;
    p.z = hit.z;
    p.panX = p.panY = p.roll = 0;
    p.radius = length;
    p.dirty = true;
  }
  function act(view, cmd) {
    const r = view.frozen.review;
    if (!r) return false;
    const end = r.tape.clips.length - 1;
    if (r.tape.keeper && (cmd === "course" || /^beat\d+$/.test(cmd))) {
      const which = cmd === "course" ? null : r.phases[Number(cmd.slice(4))]?.i;
      if (which === undefined) return true;
      FrostWitness.plot(view, pick, which);
      info(r);
      return true;
    }
    switch (cmd) {
      case "subject":
      case "reset":
        r.focus = null;
        $("reviewFocus").setAttribute("aria-pressed", "false");
        return false;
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
        if (m) stopAt(view, m);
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
    const record = $("recordOath");
    if (record) record.hidden = true;
    if (!r) return;
    r.observer.disconnect();
    if (r.tape.keeper) FrostWitness.close(r);
    Replay.close(view, r);
    $("reviewMarks").replaceChildren();
    const rail = $("reviewSeek");
    rail.oninput = rail.onpointerdown = null;
    $("reviewHead").hidden = $("reviewBar").hidden = true;
    view.frozen.review = null;
  }
  return { open, act, close, advance, pause, target, sightline, occluders, caption };
})();
