"use strict";
// This is an alternate command layer over the existing city renderer.
// It keeps the live city, its draft, the civilian schedule and the
// temporary military simulation separate, including on tab switches.
const FrostSallyDesk = (() => {
  const S = FrostSally,
    D = S.ground,
    K = S.war,
    A = Art.survey,
    B = FrostBorough;
  const UI = FrostSallyUI,
    M = FrostSallyMarks;
  const { min, max, hypot, sin, cos, PI } = Math;
  const panKeys = ["KeyW", "KeyA", "KeyS", "KeyD", "ArrowUp", "ArrowLeft", "ArrowRight", "ArrowDown"];
  function note(b, text, ms = 2240) {
    b.alert = { text, until: performance.now() + ms };
    b.redraw = 0;
  }
  function release(d) {
    const b = d.sally,
      el = d.view.gl.domElement;
    const id = b.drag?.id;
    if (id != null && el.hasPointerCapture(id)) el.releasePointerCapture(id);
    b.drag = null;
    el.style.cursor = "crosshair";
    d.keys.clear();
  }
  function blur(d) {
    const b = d.sally;
    release(d);
    b.hover = null;
    if (b.r.phase === "live") {
      b.r.paused = true;
      b.play = false;
      note(b, "已暂停 · 按空格继续");
    }
  }
  function panel(d, mode) {
    const b = d.sally,
      r = b.r;
    release(d);
    b.hover = null;
    if (mode) {
      if (!b.panel) b.play = r.phase === "live" && !r.paused;
      if (r.phase === "live") r.paused = true;
      b.clean = false;
    } else {
      if (b.play && r.phase === "live") r.paused = false;
      b.play = false;
    }
    b.panel = mode;
    UI.update(d, true);
  }
  function aim(d, pos, zoom = 0, pitch = 0) {
    const p = d.pose;
    d.sally.wide = false;
    d.sally.hover = null;
    Object.assign(p, { x: pos.x, z: pos.z, lift: max(0, (pos.y || 0) - 0.33) });
    if (zoom) p.h = zoom;
    if (pitch) p.pitch = pitch;
    A.position(d);
  }
  function fit(d, focus = false) {
    const v = d.view;
    if (focus) {
      const r = d.sally.r;
      const plots = [
        ...r.sites.filter((t) => t.hp > 0).flatMap((t) => t.list.map(B.point)),
        ...r.guards,
        ...r.preview.map((t) => D.edge(r, t.at)),
        ...r.preview.flatMap((t) => t.trail.map(B.point)),
      ];
      const xs = plots.map((t) => t.x),
        zs = plots.map((t) => t.z);
      const left = min(...xs) - 2.5,
        right = max(...xs) + 2.5;
      const top = min(...zs) - 6.81,
        bottom = max(...zs) + 4.42;
      const margin = min(0.79, max(0.66, 1 - 187 / v.h));
      const h = max(26, ((bottom - top) * sin(0.93)) / margin, ((right - left) * v.h) / (v.w * 0.827));
      const center = (top + bottom) * 0.5;
      aim(d, { x: (left + right) * 0.5, z: center + min(2, h * 0.05) }, h, 0.93);
      d.pose.a = 0;
      d.sally.wide = "focus";
      A.position(d);
      return;
    }
    const pitch = 0.929;
    const vertical = min(0.82, max(0.636, 1 - 195 / v.h));
    const h = max((51 * sin(pitch)) / vertical, ((B.cell * B.width + 7.9) * v.h) / (v.w * 0.779));
    const z = B.shore + B.height * B.cell * 0.5 + 1;
    aim(d, { x: 0, z }, h, pitch);
    d.pose.a = 0;
    d.sally.wide = true;
    A.position(d);
  }
  function reset(d, r) {
    const b = d.sally,
      g = d.view.game;
    b.r = r;
    b.panel = "";
    b.play = false;
    b.paintTime = 0;
    b.sound = null;
    b.clean = false;
    b.hover = null;
    b.alert = null;
    b.focus = r.guards[0].id;
    b.gate = UI.gate(b)?.at ?? -1;
    b.redraw = 0;
    b.lastPick = null;
    b.lastTime = 0;
    b.follow = null;
    b.seen = 0;
    b.flameRevision = (b.flameRevision || 0) + 1;
    UI.setup(d, b);
    fit(d, true);
    UI.update(d, true);
    if (!S.current(g, r)) leave(d);
  }
  function enter(d, r, finish) {
    if (d.sally || !r) return;
    const v = d.view;
    const origin = {
      life: d.life,
      pose: { ...d.pose },
      clean: d.clean,
      cut: d.cut,
      fit: d.fitMode,
      mood: v.mood,
      follow: d.follow,
    };
    d.clean = true;
    d.cut = false;
    d.fitMode = "";
    d.follow = false;
    if (d.ghost) d.ghost.visible = false;
    A.update(d, true);
    Art.graintrain?.drop?.(d);
    Art.stewards?.drop?.(d);
    Art.storehouse?.drop?.(d);
    Art.hammers?.drop(d);
    v.scene.remove(d.life);
    d.life = new Art.T.Group();
    d.life.name = "潮线之围";
    v.scene.add(d.life);
    d.serial++;
    d.root.hidden = true;
    d.sally = { root: document.getElementById("sallyHud"), origin, finish };
    const b = d.sally;
    b.root.onclick = (e) => {
      const node = e.target.closest("button[data-sally]");
      if (node && !node.disabled) {
        if (e.detail > 0) node.blur();
        command(d, node.dataset.sally);
      } else if (e.target === b.dialog) command(d, "resume");
    };
    b.root.onpointerover = (e) => {
      if (e.target !== b.root && !b.drag) b.hover = null;
    };
    v.gl.domElement.style.cursor = "crosshair";
    reset(d, r);
  }
  function clear(d) {
    const b = d.sally;
    release(d);
    b.sound?.stop();
    S.dispose(b.r);
    Art.levies.drop(d);
    Art.pennon.drop(d);
    Art.invaders.drop(d);
    Art.trebuchet?.drop(d);
    Art.breaches.drop(d);
    d.serial++;
    if (d.cache) d.cache.key = "";
    d.view.gl.shadowMap.needsUpdate = true;
  }
  function leave(d, at = -1, choose = false, force = false) {
    const b = d.sally;
    if (!b) return;
    clear(d);
    const v = d.view,
      a = b.origin;
    b.root.hidden = true;
    b.root.onclick = b.root.onpointerover = null;
    b.root.replaceChildren();
    Art.release(d.life);
    v.scene.add(a.life);
    d.sally = null;
    Object.assign(d, {
      life: a.life,
      pose: a.pose,
      clean: a.clean,
      cut: a.cut,
      fitMode: a.fit,
      follow: a.follow,
      lifeKey: null,
    });
    v.ctx.clearRect(0, 0, v.w, v.h);
    if (force) return;
    d.root.hidden = false;
    if (v.mood !== a.mood) A.light(d, a.mood);
    A.position(d);
    b.finish(at, choose);
  }
  function select(d, id, close = false) {
    const b = d.sally,
      r = b.r;
    const u = r.guards.find((a) => a.id === id);
    if (!u) return;
    b.shell = -1;
    const now = performance.now();
    const twice = b.lastPick?.id === id && now - b.lastPick.at < 456;
    b.lastPick = { id, at: now };
    b.focus = id;
    b.hover = null;
    b.follow = null;
    const p = M.pt(d, u, 1.33),
      v = d.view;
    if (close || twice) {
      // View the lookout from outside the fire bowl. Looking in the
      // default map direction could put the entire brazier in front.
      const p = r.by.get(u.post);
      if (u.y > 1 && p?.post && p.k !== 16) d.pose.a = Math.atan2(p.post.dx, p.post.dz) + 0.53;
      else d.pose.a = u.yaw + 0.61;
      aim(d, u, 8.7, 0.441);
      b.follow = u;
    } else if (p.x < 95 || p.y < 100 || p.x > v.w - 54 || p.y > v.h - 120) aim(d, u);
    if (!u.hp) note(b, "倒地 · 可用粮布救援，或等到下一波归队");
    d.dirty = true;
  }
  function toggle(d) {
    const b = d.sally,
      r = b.r;
    if (r.phase === "plan") {
      if (S.start(d.view.game, r)) {
        b.alert = null;
        b.hover = null;
      }
    } else if (r.phase === "live") {
      r.paused = !r.paused;
      b.alert = null;
    } else panel(d, "report");
  }
  function cast(d) {
    const b = d.sally,
      u = UI.selected(b),
      r = b.r;
    if (!u?.hp || r.phase !== "live") return;
    if (!S.special(r, u.id)) {
      const reason = u.cooldown
        ? "战技尚未冷却"
        : u.stun || u.path.length
          ? "等守军站稳后再下令"
          : u.role === 1
            ? "周围没有需要抢修的目标"
            : "还没有敌人进入攻击范围";
      note(b, reason);
    } else {
      note(b, K.heroStats[u.role].skill + "　·　" + B.address(u.at), 1160);
      d.dirty = true;
    }
  }
  function swing(d, t) {
    const b = d.sally,
      r = b.r;
    if (!t || !t.hp || !S.active(r)) return;
    b.gate = t.at;
    if (S.turn(r, t.at)) {
      note(b, B.address(t.at) + (t.closed ? " 已关闸" : " 开闸放行"), 1320);
      d.dirty = true;
    } else note(b, t.turn > 0 ? "闸链尚未复位" : "门洞有人，无法落闸");
  }
  function findEnemy(d, k) {
    const b = d.sally,
      r = b.r;
    const e = r.foes.find((a) => a.kind === k && a.hp);
    const next = r.waiting.find((t) => t.kind === k);
    if (e) {
      aim(d, e, min(25, d.pose.h));
      b.follow = e;
    } else if (next) {
      aim(d, B.point(next.at), 27);
      b.follow = null;
    }
    note(b, K.enemyStats[k].name + "　·　" + UI.foeTips[k], 3360);
  }
  function command(d, code) {
    const b = d.sally;
    if (!b) return;
    const r = b.r,
      g = d.view.game,
      [op, n] = code.split(":"),
      i = Number(n);
    if (b.panel && !["exit", "resume", "again", "return", "locate", "list", "use"].includes(op)) return;
    switch (op) {
      case "gun": {
        if (!r.guns.length || !S.active(r)) return;
        b.yard = (b.yard + 1) % r.guns.length;
        const q = FrostSallyBattery.gun(b);
        b.follow = null;
        if (r.guns.length === 1) aim(d, { ...q, y: 3.71 }, 14.2, 0.553);
        if (!q.online) b.shell = -1;
        note(b, B.address(q.at) + " 抛石机 · " + (q.online ? q.team + " 人当班" : "停机"));
        break;
      }
      case "ammo": {
        const gun = FrostSallyBattery.gun(b);
        if (!gun || !S.active(r)) return;
        if (b.shell === i) {
          b.shell = -1;
          break;
        }
        if (!gun.online || !r.ammo[i]) {
          note(b, K.bombard.status(r, gun, i));
          break;
        }
        b.shell = i;
        b.follow = null;
        b.clean = false;
        b.alert = null;
        if (d.pose.h < 24) fit(d);
        break;
      }
      case "pause":
        toggle(d);
        break;
      case "speed":
        r.speed = r.speed === 1 ? 2 : r.speed === 2 ? 0.5 : 1;
        break;
      case "pick":
        select(d, i);
        break;
      case "foe":
        findEnemy(d, i);
        break;
      case "skill":
        cast(d);
        break;
      case "gate":
        swing(d, b.hover?.site?.k === 17 ? b.hover.site : UI.gate(b));
        break;
      case "aid":
        return panel(d, "aid");
      case "use":
        if (b.panel !== "aid") return;
        if (S.relief(g, r, i)) {
          d.api.save();
          d.dirty = true;
          note(b, "救援已到 · 取用 1 " + B.provisions[i] + " 和 1 布匹");
          return panel(d, "");
        }
        break;
      case "fit":
        b.follow = null;
        fit(d);
        break;
      case "bridge":
        b.follow = null;
        aim(d, { x: 0, z: r.core.z + 2.2 }, 24, 0.72);
        break;
      case "close":
        select(d, b.focus, true);
        break;
      case "help":
        return panel(d, "help");
      case "resume":
        return panel(d, "");
      case "exit":
        if (!b.panel && b.shell >= 0) {
          b.shell = -1;
          break;
        }
        if (b.clean) {
          b.clean = false;
          break;
        }
        if (b.panel) return panel(d, "");
        if ((!r.time && r.phase === "plan") || !S.active(r)) return leave(d);
        return panel(d, "retreat");
      case "return":
        return leave(d);
      case "locate":
        return leave(d, i);
      case "list":
        return leave(d, -1, true);
      case "again": {
        if (S.active(r)) return;
        const next = S.create(g, i);
        if (next) {
          clear(d);
          reset(d, next);
        }
        break;
      }
      case "clean":
        b.shell = -1;
        b.clean = !b.clean;
        if (b.clean) d.api.say("按 H 恢复指挥台", 1260);
        break;
      case "snap":
        return d.api.snap();
      case "light":
        A.light(d, (d.view.mood + 1) % 3);
        break;
    }
    UI.update(d, true);
  }
  function key(d, e) {
    if (e.ctrlKey || e.altKey || e.metaKey) return;
    const b = d.sally,
      k = e.code;
    if ((k === "Space" || k === "Enter") && e.target.closest?.("#sallyHud button")) return;
    if (k === "Tab" && b.panel) return;
    e.preventDefault();
    if (e.repeat) return;
    if (k === "Escape" || k === "F6") return command(d, "exit");
    if (b.panel) return;
    if (panKeys.includes(k)) {
      d.keys.add(k);
      b.follow = null;
      b.wide = false;
      return;
    }
    const i = /^(?:Digit|Numpad)([1-6])$/.exec(k);
    if (i) {
      const u = b.r.guards[+i[1] - 1];
      if (u) command(d, "pick:" + u.id);
      return;
    }
    if (k === "Tab") {
      const arr = b.r.guards;
      const j = arr.findIndex((u) => u.id === b.focus);
      return command(d, "pick:" + arr[(j + (e.shiftKey ? -1 : 1) + arr.length) % arr.length].id);
    }
    if (k === "KeyQ" || k === "KeyE") {
      b.wide = false;
      b.hover = null;
      A.orbit(d, ((k === "KeyQ" ? -1 : 1) * PI) / 6);
      return;
    }
    if (k === "Equal" || k === "Minus") {
      b.wide = false;
      b.hover = null;
      A.zoom(d, k === "Minus" ? 1 : -1);
      return;
    }
    const cmd = {
      Space: "pause",
      Enter: "pause",
      KeyP: "gun",
      KeyZ: "ammo:0",
      KeyX: "ammo:1",
      KeyN: "ammo:2",
      KeyT: "speed",
      KeyG: "gate",
      KeyH: "clean",
      KeyR: "skill",
      F1: "help",
      KeyV: "aid",
      KeyB: "bridge",
      KeyF: "snap",
      KeyL: "light",
      KeyC: "close",
      Home: "fit",
      Digit0: "fit",
    };
    if (cmd[k]) command(d, cmd[k]);
  }
  function down(d, e) {
    const b = d.sally;
    e.preventDefault();
    if (b.drag || b.panel || e.button < 0 || e.button > 2) return;
    const el = d.view.gl.domElement;
    b.drag = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      button: e.button,
      startX: e.clientX,
      startY: e.clientY,
      alt: e.shiftKey,
      moved: false,
    };
    el.setPointerCapture(e.pointerId);
  }
  function move(d, e) {
    const b = d.sally,
      j = b.drag,
      x = e.clientX,
      y = e.clientY;
    if (b.panel) return;
    if (j?.id === e.pointerId) {
      if (hypot(x - j.startX, y - j.startY) > 4) j.moved = true;
      if (!j.moved) return;
      const dx = x - j.x,
        dy = y - j.y;
      j.x = x;
      j.y = y;
      b.wide = false;
      b.hover = null;
      d.view.gl.domElement.style.cursor = "grabbing";
      if (j.button === 1) A.orbit(d, -dx * 0.006, dy * 0.004);
      else {
        b.follow = null;
        const unit = d.pose.h / d.view.h;
        A.pan(d, -dx * unit, -dy * unit);
      }
      return;
    }
    if (b.shell >= 0) {
      b.alert = null;
      b.hover = { x, y };
    } else b.hover = M.pick(d, x, y);
  }
  function up(d, e) {
    const b = d.sally,
      j = b.drag;
    if (!j || j.id !== e.pointerId) return;
    b.drag = null;
    const el = d.view.gl.domElement;
    if (el.hasPointerCapture(j.id)) el.releasePointerCapture(j.id);
    el.style.cursor = "crosshair";
    if (b.panel || j.moved || j.button === 1 || e.type !== "pointerup") return;
    const r = b.r,
      u = UI.selected(b);
    const h = M.pick(d, e.clientX, e.clientY, true);
    b.hover = h;
    if (b.shell >= 0 && S.active(r)) {
      const gun = FrostSallyBattery.gun(b),
        game = d.view.game;
      if (j.button === 2) b.shell = -1;
      else {
        const q = FrostSallyBattery.target(d, h.x, h.y, A.ground);
        if (q.error) note(b, q.error);
        else if (q.line && S.fire(game, r, gun.at, b.shell, q.line.goal.x, q.line.goal.z)) {
          const name = B.engine.plans[b.shell].name;
          b.shell = -1;
          b.hover = null;
          d.dirty = true;
          if (d.api.save())
            note(
              b,
              name +
                " −1　·　" +
                (r.paused
                  ? "继续后发射"
                  : (q.line.until + FrostCounterweight.wind).toFixed(1) + " 秒后落地"),
              1680
            );
        } else note(b, "本次指令无效，请重新核对库存");
      }
    } else if (h.guard && j.button === 0) select(d, h.guard.id);
    else if (!S.active(r)) return panel(d, "report");
    else if (h.enemy) {
      if (S.target(r, u?.id, h.enemy.id)) {
        note(
          b,
          K.heroStats[u.role].name + "集火 " + K.enemyStats[h.enemy.kind].name + " · 进入射程后优先攻击"
        );
      }
    } else if (h.site?.k === 19 && j.button === 0) {
      const at = r.guns.findIndex((g) => g.at === h.site.at);
      if (at >= 0) {
        b.yard = at;
        b.follow = null;
        note(b, B.address(h.site.at) + " 抛石机 · Z 石弹　X 火油　N 绳网");
      }
    } else if (h.site?.k === 17 && (j.alt || j.button === 2)) {
      swing(d, h.site);
    } else if (B.land(h.at)) {
      if (h.site?.k === 17) b.gate = h.site.at;
      if (S.assign(r, b.focus, h.at)) {
        b.follow = null;
        b.hover = null;
        note(
          b,
          K.heroStats[u.role].name + "　→　" + B.address(u.goal) + (r.phase === "plan" ? " 已就位" : ""),
          1180
        );
        d.dirty = true;
      } else note(b, u?.hp ? "道路不通，或已有守军驻扎" : "守军已倒地，按 V 救援");
    }
    UI.update(d, true);
  }
  function zoom(d, e) {
    const b = d.sally;
    if (b.panel) return;
    b.hover = null;
    b.wide = false;
    if (b.follow) A.zoom(d, Math.sign(e.deltaY));
    else A.zoom(d, Math.sign(e.deltaY), e.clientX, e.clientY);
  }
  function draw(d, dt) {
    const b = d.sally,
      r = b.r,
      g = d.view.game;
    if (!S.current(g, r)) return leave(d);
    const last = r.phase;
    if (document.hidden && last === "live" && !r.paused) blur(d);
    if (r.guns.length) {
      if (b.shell >= 0 && !FrostSallyBattery.gun(b)?.online) b.shell = -1;
    }
    S.tick(g, r, dt);
    if (b.wide && d.viewport !== d.view.w + "/" + d.view.h) fit(d, b.wide === "focus");
    if (!b.panel && d.keys.size) {
      const h = d.keys;
      const x = Number(h.has("KeyD") || h.has("ArrowRight")) - Number(h.has("KeyA") || h.has("ArrowLeft")),
        z = Number(h.has("KeyS") || h.has("ArrowDown")) - Number(h.has("KeyW") || h.has("ArrowUp"));
      if (x || z) {
        const step = (dt * d.pose.h * 0.75) / hypot(x, z);
        A.pan(d, x * step, z * step);
        b.hover = null;
      }
    }
    if (b.follow) {
      const a = b.follow;
      if (!a.hp) b.follow = null;
      else if (a.x !== d.pose.x || a.z !== d.pose.z || max(0, a.y - 0.33) !== d.pose.lift) aim(d, a);
    }
    if (!b.sound) {
      const gain = d.api.resonance?.();
      if (gain) b.sound = FrostSallyAudio.group(gain.audio, gain.bus);
    }
    b.sound?.hear(r, d.camera, d.pose);
    if (last !== r.phase) {
      b.shell = -1;
      b.follow = null;
      b.clean = false;
      b.hover = null;
      d.dirty = true;
      if (!S.active(r)) {
        if (r.award) d.api.save();
        panel(d, "report");
      } else {
        note(b, "第 " + (r.wave - 1) + " 波击退　·　伤员已归队，重新布防", 3090);
        if (!UI.selected(b)?.hp) b.focus = r.guards[0].id;
        fit(d, true);
      }
    }
    UI.update(d);
    A.paint(d, dt);
  }
  return { enter, leave, draw, command, key, down, up, move, zoom, blur, fit };
})();
