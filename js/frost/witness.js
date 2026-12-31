"use strict";
// A short take of the current guardian. Only copied clocks and positions
// reach the rewind viewer. Never step a World or trigger a second reward.
const FrostWitness = (() => {
  const spoor = () => (typeof module !== "undefined" ? require("./spoor") : FrostSpoor);
  const storm = () => (typeof module !== "undefined" ? require("./storm") : FrostStorm);
  function encounter(view) {
    const g = view.game,
      r = g.range;
    if (!r || g.result || r.rescue || r.scout || r.skiff || r.ride?.on || !(g.h.hp > 0)) return null;
    if (r.spoor) return r.spoor;
    // Let the natural fall finish. The clearing keeps the last exchange
    // while the player stays on foot inside the challenge boundary.
    const tape = view.rewind;
    const last = tape?.keeper && tape.encounter;
    if (!last || last.foe.hp > 0 || r.anger || tape.hero !== view.hero || tape.pet !== view.companion?.body)
      return null;
    const l = spoor().lairs[last.id];
    return Math.hypot(g.h.x - l.x, g.h.z - l.z) <= l.escape ? last : null;
  }
  function sample(view, s) {
    const { h } = view.game;
    const { id, age, foe: e, storm: p, cast: c, ribbon: r } = s;
    const b = p?.pulse;
    return {
      id,
      age,
      alive: e.hp > 0,
      hero: { x: h.x, z: h.z, dash: h.dash > 0 },
      foe: { x: e.x, z: e.z, turned: e.turned, opening: e.opening },
      // Zone outlines never move once the beast commits. The striker,
      // blue lightning circle and gold ribbon are mutable until contact.
      cast: c
        ? { id, zones: c.zones, age: c.age, first: c.first, last: c.last, hit: c.hit, traced: c.traced }
        : null,
      ribbon: r ? { ...r } : null,
      storm: b ? { pulse: { ...b }, calls: p.calls, last: p.last ? { at: p.last.at } : null } : null,
    };
  }
  const seconds = (n) => Math.max(0, n).toFixed(2) + " 秒";
  function describe(s) {
    if (!s) return "";
    const { foe: e, cast: c, ribbon: r, storm: p } = s;
    const b = p?.pulse,
      t = b && storm().phase(s);
    const link = !!p && p.last?.at >= b.hit;
    // If two actions overlap, describe the newer one. A bolt may
    // arrive a few milliseconds after the return strike.
    const last = r?.hit ?? -Infinity;
    if (b?.ring && s.age >= b.end && s.age - b.end < .36 && last < b.end) return "回雷向外　中央可避";
    if (b && t.flash >= 0 && t.flash < 0.45 && last < b.hit) return link ? "引雷命中守护兽" : "落雷未触及守护兽";
    if (r?.hit != null && s.age - r.hit < 0.8) return "追斩命中　踏印后 " + seconds(r.hit - r.at);
    if (!s.alive) return "守护地已平息";
    if (r && r.hit == null && e.turned && e.opening > 0) return "已踏印　还可追斩 " + seconds(e.opening);
    if (c) {
      if (c.age < c.first) return spoor().lairs[s.id].move + "　初击 " + seconds(c.first - c.age);
      if (c.age < c.last) {
        if (c.hit) return "首击触身　这一轮没有金纹";
        if (!c.traced) return "踏回金纹　距第二击 " + seconds(c.last - c.age);
      } else if (!c.traced) return "第二击落下　未踏印";
    }
    if (t && t.left > 0)
      return (t.chase ? "蓝圈跟随" : t.ring ? "回雷向外" : "落雷已锁定") + "　" + seconds(t.left);
    return s.hero.dash ? "疾步中" : "";
  }
  // Buttons address *observed* moments. A clip may start mid-volley or
  // finish before the gold activates. Reaching the end never invents a hit.
  function phases(clips) {
    const events = [];
    const add = (i, label) => events.push({ i, label });
    for (let i = 0; i < clips.length; i++) {
      const s = clips[i].witness,
        old = clips[i - 1]?.witness;
      const c = s.cast,
        before = old?.cast;
      const b = s.storm?.pulse,
        r = s.ribbon;
      if (c && c.age < c.first && before?.zones !== c.zones) add(i, "起手");
      if (c && c.age >= c.first && c.age < c.last && (before?.zones !== c.zones || before.age < c.first)) {
        add(i, c.hit ? "初击" : "金纹");
      }
      if (r && s.age - r.at < 0.19 && r.at !== old?.ribbon?.at) add(i, "踏印");
      if (r?.hit != null && s.age - r.hit < 0.19 && r.hit !== old?.ribbon?.hit) add(i, "追斩");
      if (b)
        for (const [at, label] of [
          [b.hit, "落雷"],
          [b.ring ? b.end : Infinity, "回雷"],
        ]) {
          if (s.age >= at && s.age - at < 0.2 && (!old || old.age < at)) add(i, label);
        }
    }
    return events;
  }

  // A measured path in world coordinates. A quarter of a second between
  // two notches means the same thing on a slow display or a fast one.
  function paint(clips) {
    const T = Art.T;
    const values = [],
      data = [];
    const start = clips[0].time;
    const put = (x, z, time, side, dash) => {
      // Art.hills.render drapes world-space strips exactly once, just
      // as it does the golden volley and the filament, in all passes.
      values.push(x, 0.082, z);
      data.push(time - start, side, +dash);
    };
    for (let i = 1; i < clips.length; i++) {
      const a = clips[i - 1],
        b = clips[i];
      const p = a.witness.hero,
        q = b.witness.hero;
      const dx = q.x - p.x,
        dz = q.z - p.z,
        d = Math.hypot(dx, dz);
      if (d < 0.0001 || d > 4.1) continue;
      const dash = p.dash || q.dash || d > 10 * (b.time - a.time);
      const w = (dash ? 0.103 : 0.087) / d;
      const c = (k, side) => {
        const { x, z } = k.witness.hero;
        put(x + side * w * dz, z - side * w * dx, k.time, side, dash);
      };
      c(a, -1);
      c(a, 1);
      c(b, 1);
      c(a, -1);
      c(b, 1);
      c(b, -1);
    }
    const shape = new T.BufferGeometry();
    shape.setAttribute("position", new T.Float32BufferAttribute(values, 3));
    shape.setAttribute("timing", new T.Float32BufferAttribute(data, 3));
    const mat = new T.ShaderMaterial({
      uniforms: { clock: { value: 0 } },
      vertexShader: `
       attribute vec3 timing;
       varying vec3 pass;
       void main(){
         pass=timing;
         gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
       }`,
      fragmentShader: `
       uniform float clock;
       varying vec3 pass;
       void main(){
         float side=abs(pass.y);
         float walked=clock-pass.x;
         float tick=1.-smoothstep(.024,.078,abs(fract(4.*pass.x+.5)-.5));
         float nearStep=1.-smoothstep(0.,.116,abs(walked));
         float line=mix(.32,.78,tick);
         float inside=1.-smoothstep(line,line+.115,side);
         vec3 body=mix(vec3(.038,.772,1.),vec3(1.,.475,.026),pass.z);
         vec3 shine=mix(body,vec3(1.,.992,.675),nearStep+.26*tick);
         vec3 color=mix(vec3(.009,.04,.06),shine,inside);
         float future=walked<0.?(.14+.31*tick):.81;
         gl_FragColor=vec4(color,(1.-smoothstep(.73,1.,side))*max(future,nearStep));
         #include <colorspace_fragment>
       }`,
      side: T.DoubleSide,
      transparent: true,
      depthWrite: false,
    });
    const mesh = new T.Mesh(shape, mat);
    mesh.frustumCulled = false;
    mesh.renderOrder = 42;
    mesh.userData.ownShutter = true;
    mesh.name = "Oath crossing · 250ms";
    return mesh;
  }
  // North up. Frame the recorded positions and both ends of the crossing,
  // even if the player has run back to the edge since the strike.
  function lens(clips, aspect) {
    let x = Infinity,
      z = Infinity,
      u = -Infinity,
      v = -Infinity;
    for (const { witness: s } of clips) {
      for (const a of [s.hero, s.foe, s.ribbon, s.storm?.pulse]) {
        if (!a) continue;
        x = Math.min(x, a.x);
        z = Math.min(z, a.z);
        u = Math.max(u, a.x);
        v = Math.max(v, a.z);
      }
    }
    const radius = Math.max(10.58, ((u - x + 4.92) * 1.54) / aspect, (v - z + 3.24) * 1.984);
    return {
      x: (u + x) / 2,
      z: (v + z) / 2 + 0.047 * radius,
      y: 0.52,
      yaw: 0,
      pitch: 1.108,
      radius,
      panX: 0,
      panY: 0,
      r: radius / 4,
      roll: 0,
      fov: 41,
    };
  }
  const $ = (id) => document.getElementById(id);
  function armed(on) {
    const button = $("recordOath");
    button.disabled = on;
    button.querySelector("b").innerHTML = on ? "回看已开启" : "<kbd>Y</kbd> 开启实战回看";
    button.querySelector("small").textContent = on
      ? "继续交手后再按 F3，按 Y 俯看走位"
      : "从返回战斗时记录，可在「键鼠与战场」关闭";
  }
  function open(r, view) {
    const option = $("recordOath");
    if (option) {
      option.hidden = !(view.game.range?.spoor && !view.pc?.review);
      if (!option.hidden) armed(false);
    }
    const nav = $("reviewWitness");
    if (!nav) return;
    nav.hidden = !r?.tape.keeper;
    if (nav.hidden) return;
    button(false);
    const host = $("reviewPhases");
    host.replaceChildren();
    const clips = r.tape.clips;
    r.phases = phases(clips);
    for (const [index, moment] of r.phases.entries()) {
      const b = document.createElement("button");
      b.type = "button";
      b.dataset.act = "still:beat" + index;
      b.textContent = moment.label;
      b.title =
        (clips[moment.i].time - clips[0].time).toFixed(2) + " 秒　" + describe(clips[moment.i].witness);
      host.appendChild(b);
    }
  }
  function info(r, clip, live) {
    if (!r.tape.keeper) return;
    const elapsed = clip.time - r.tape.clips[0].time;
    if (r.chart) {
      r.chart.visible = !!r.course && !live;
      if (r.chart.visible) r.chart.material.uniforms.clock.value = elapsed;
    }
    const segments = $("reviewPhases").children;
    const active = live ? -1 : r.phases.findLastIndex((m) => m.i <= r.index);
    for (let i = 0; i < segments.length; i++) segments[i].classList.toggle("at", i === active);
  }
  function button(active) {
    const b = $("reviewWitness").querySelector("button");
    b.setAttribute("aria-pressed", String(active));
    b.querySelector("span").textContent = active ? "原构图" : "看走位";
    $("stillHud").classList.toggle("reading-track", active);
  }
  function end(view) {
    const p = view.frozen,
      r = p.review;
    if (!r?.course) return;
    const prev = r.course;
    r.course = null;
    button(false);
    $("stillSite").textContent = prev.site;
    r.chart.visible = false;
    // Restore the chosen orbit relative to the same participant. Seeking
    // backwards may have removed the selected fallen body in the interim.
    const actor = prev.actor;
    const id = p.all.indexOf(actor);
    p.index = Math.max(0, id);
    const m =
      p.index === 0
        ? view.hero
        : actor === view.game.pet
          ? view.companion?.body
          : FrostRewind.enemy(view, actor);
    Object.assign(p, prev.pose);
    p.x += (m?.position.x ?? prev.x) - prev.x;
    p.z += (m?.position.z ?? prev.z) - prev.z;
    $("stillTitle").textContent = FrostStill.name(view.game, p.all[p.index]);
    p.dirty = true;
  }
  function plot(view, pick, which) {
    const p = view.frozen,
      r = p.review;
    if (!r.tape.keeper) return;
    r.playing = false;
    if (r.course && which == null) {
      end(view);
      return;
    }
    const clips = r.tape.clips;
    if (!r.course) {
      const { x, y, z, yaw, pitch, roll, radius, panX, panY, fov } = p;
      const actor = p.all[p.index];
      const root =
        actor === view.game.h
          ? view.hero
          : actor === view.game.pet
            ? view.companion?.body
            : FrostRewind.enemy(view, actor);
      r.course = {
        pose: { x, y, z, yaw, pitch, roll, radius, panX, panY, fov, r: p.r },
        site: $("stillSite").textContent,
        actor,
        x: root?.position.x ?? x,
        z: root?.position.z ?? z,
      };
      p.index = 0;
      r.focus = null;
      $("reviewFocus").setAttribute("aria-pressed", "false");
      button(true);
      $("stillSite").innerHTML = "<i>蓝</i> 移动　<i>金</i> 疾步　每格 0.25 秒";
      $("stillTitle").textContent = spoor().lairs[clips[0].witness.id].move + " · 走位";
      Object.assign(p, lens(clips, view.w / view.h));
      if (!r.chart) {
        r.chart = paint(clips);
        view.scene.add(r.chart);
      }
    }
    const lastGold = r.phases.findLast((m) => m.label === "金纹" || m.label === "初击");
    const at = r.index === clips.length - 1 ? (lastGold?.i ?? r.phases.at(-1)?.i ?? 0) : r.index;
    pick(view, which ?? at);
    p.dirty = true;
  }
  function close(r) {
    if (r.chart) Art.release(r.chart);
    if (!r.tape.keeper) return;
    button(false);
    $("reviewPhases").replaceChildren();
    $("reviewWitness").hidden = true;
  }
  return { encounter, sample, describe, phases, lens, open, close, plot, end, info, armed };
})();
if (typeof module !== "undefined") module.exports = FrostWitness;
