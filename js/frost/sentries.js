"use strict";
// The expedition is drawn from a deterministic battle log. Sampling at a
// new time, opening a larger view or losing a frame never advances combat.
const FrostSentries = (() => {
  const R = FrostRelics;
  const { sin, cos, PI } = Math;
  const tau = PI * 2;
  // Keep the large sheet dormant on saves that haven't started a search.
  let sheet;
  function request() {
    if (!sheet) {
      sheet = new Image();
      sheet.src = "assets/frost/sentries.png";
    }
    return sheet;
  }
  const assets = () => !!(request().complete && sheet.naturalWidth === 3840);
  const tints = ["#79dc82", "#ff944d", "#bb95ff", "#55f7ee"];
  const materials = [
    ["#503325", "#c79952"],
    ["#595764", "#ffdd99"],
    ["#58588d", "#b3f4ff"],
    ["#184353", "#98f9ef"],
  ];
  function create({ text, light, burst, slash, pulse, clamp }) {
    // A fragment hits the ground then rebounds with only a fraction of its
    // original vertical speed. The seed follows the actual lane and strike.
    function chips(c, x, y, floor, v, amount, route, metal, mini) {
      if (v < 0 || v >= 0.62) return;
      const max = (mini ? 4 : 9) + (metal ? 4 : 0);
      const [back, front] = materials[metal ? 1 : route];
      c.save();
      for (let j = 0; j < max; j++) {
        const a = amount * 1.23 + j * 23.347;
        const d = v - 0.013 * (j % 4);
        if (d < 0) continue;
        const vx = 55 + sin(a) * 214,
          vy = -87 - 121 * (0.5 + 0.5 * cos(a));
        const gravity = 1132;
        const t = (-vy + Math.sqrt(vy * vy + 4 * gravity * (floor - y))) / (2 * gravity);
        let dx = x + vx * d,
          dy = y + d * (vy + gravity * d);
        if (d > t) {
          const age = d - t;
          dx = x + vx * (t + 0.32 * age);
          dy = floor + Math.min(0, age * (gravity * age - 0.31 * (vy + 2 * gravity * t)));
        }
        c.save();
        c.translate(dx, dy);
        c.globalAlpha *= clamp(2.18 - 3.55 * d);
        c.rotate(a + d * (sin(a * 7) * 17 + 6));
        const span = (metal ? 8 : 5) + (j % 5);
        c.fillStyle = back;
        c.beginPath();
        c.moveTo(0, -span);
        c.lineTo(span * 0.42, 0);
        c.lineTo(-3, span * 0.52);
        c.lineTo(-4, -1);
        c.fill();
        c.fillStyle = front;
        c.beginPath();
        c.moveTo(0, -span);
        c.lineTo(-1, 2);
        c.lineTo(-4, -1);
        c.fill();
        c.restore();
      }
      c.restore();
    }
    function picture(c, index, n, x, y, size) {
      // The high-resolution rows pack eight larger cells, with the same
      // ground pivot as the ten-cell sheet stored in older browser caches.
      const cell = index * 20 + n;
      const cols = sheet.naturalHeight === 6400 ? 8 : 10;
      const width = 3840 / cols,
        height = (width * 2) / 3;
      c.drawImage(
        sheet,
        (cell % cols) * width,
        Math.floor(cell / cols) * height,
        width,
        height,
        x - 192 * size,
        y - 216 * size,
        384 * size,
        256 * size,
      );
    }
    function roll(q, plan, p) {
      const stopped = !q.win && p > q.pitch;
      const reply = q.replies.filter((a) => a.at <= p).at(-1);
      const flame = (reply?.light ?? q.light) + (p >= q.pitch ? q.restore : 0);
      const hits = plan.hits.filter((a) => a.at <= p);
      const hp = plan.health - hits.reduce((n, a) => n + a.amount, 0);
      const armor = q.armor - hits.reduce((n, a) => n + a.absorbed, 0);
      return {
        stopped,
        flame,
        hp,
        armor,
        reply,
        ended: p >= q.pitch,
        retreat: stopped ? clamp((p - q.pitch - 0.064) / 0.51) : 0,
      };
    }
    // A moving, faceted lamp above the party. Each reply travels from the
    // actual point of contact to the cage and depletes the visible flame.
    function lamp(c, plan, route, foot, hero, t, p, stats, mini) {
      const { flame, reply, retreat } = stats;
      const hit = reply ? clamp(1 - (p - reply.at) / 0.46) : 0;
      const tone = flame > 18 ? "#ffc25f" : "#ff5836";
      const x = hero - 120 - 174 * retreat + 9 * cos(t * 2.78),
        y = foot - 212 + sin(t * 4.25) * 7;
      c.save();
      if (hit > 0.06) {
        const start = hero + 47,
          s = 1 - hit;
        for (let i = 0; i < 5; i++) {
          const u = clamp(s * 1.53 - i * 0.081);
          light(
            c,
            start + (x - start) * u,
            foot - 83 - (foot - 83 - y) * u - 31 * sin(PI * u),
            21 - i * 2,
            tone,
            0.73 * hit,
          );
        }
        text(c, "−" + reply.amount, x - 31, y - 10 - 39 * s, mini ? 33 : 23, "#ffa66a", "right");
      }
      c.translate(x, y);
      c.rotate(0.079 * sin(t * 1.817) + hit * sin(t * 14) * 0.21);
      light(c, 0, 0, 79 + 13 * cos(t * 4.3), tone, flame ? 0.29 + 0.27 * (flame * 0.01) : 0);
      c.lineWidth = 3;
      c.strokeStyle = "#e8b86c";
      c.fillStyle = "#19202c";
      c.beginPath();
      c.moveTo(0, -32);
      c.lineTo(18, -10);
      c.lineTo(12, 18);
      c.lineTo(0, 28);
      c.lineTo(-12, 18);
      c.lineTo(-18, -10);
      c.closePath();
      c.fill();
      c.stroke();
      c.beginPath();
      c.arc(0, -34, 6, 0, tau);
      c.stroke();
      for (const d of [-1, 1]) {
        c.beginPath();
        c.moveTo(d * 16, -10);
        c.lineTo(0, -13);
        c.lineTo(d * 6, -10);
        c.lineTo(d * 4, 16);
        c.lineTo(0, 21);
        c.stroke();
      }
      if (flame) {
        c.fillStyle = tone;
        c.beginPath();
        c.moveTo(3, -(11 + 5 * sin(t * 7)));
        c.quadraticCurveTo(-16, 0, -6, 11);
        c.quadraticCurveTo(9, 19, 9, 3);
        c.lineTo(2, 7);
        c.closePath();
        c.fill();
        light(c, 0, 4, 28, tone, 0.95);
        light(c, 0, 6, 12, "#ffffbb", 1);
      }
      if (plan.search.restore && stats.ended && p - plan.search.pitch < 0.55) {
        const q = (p - plan.search.pitch) / 0.55;
        pulse(c, 0, 0, "#a2ffb1", q, 64);
        text(c, "+" + plan.search.restore, 30, -q * 28, 24, "#b6ffa7", "left");
      }
      c.restore();
    }
    function strike(c, plan, i, x, y, hx, t, p, age, dead, last, mini, stats) {
      const { boss, search } = plan,
        slot = i + (boss ? 4 : 0);
      const tone = tints[i],
        metal = search.armor > 0;
      const size = [1.04, 1.03, 0.977, 1.14, 1.235, 1.24, 1.22, 1.22][slot];
      const when = plan.counters.find((n) => p > n - 0.369 && p < n + 0.32);
      const d = when === undefined ? 2 : p - when;
      const heavy = !!last && (last.crit || last.finish || (last.absorbed && !stats.armor));
      const rigid = stats.armor > 0;
      const hit = age < (heavy ? 0.223 : 0.169) && Math.abs(d) > 0.097;
      const recoil = hit ? sin(PI * clamp(age / (heavy ? 0.223 : 0.169))) : 0;
      const contact = d < 0 ? clamp((d + 0.184) / 0.168) : 1 - clamp((d - 0.05) / 0.237);
      const walking = p < 0;
      const n =
        dead > 0.571
          ? 19
          : dead > 0.145
            ? 18
            : hit
              ? heavy
                ? 17
                : 16
              : walking
                ? Math.floor(t * 11) % 6
                : d < -0.061
                  ? 9 + Math.min(2, Math.floor((d + 0.369) * 9.75))
                  : d < 0.236
                    ? 12 + Math.min(3, Math.floor((d + 0.061) * 13.46))
                    : 6 + (Math.floor(6 * t) % 3);
      const ox =
        x +
        recoil * (rigid ? 6 : heavy ? 37 : 16) -
        contact * (i === 2 || slot === 7 ? 13 : 49) +
        36 * dead +
        stats.retreat * 57;
      const oy = y + 3 + dead * 8 - (slot === 3 ? 6 : 0) - contact * (1 - contact) * 28;
      const sy = oy - (boss ? 105 : 77);
      c.save();
      c.globalAlpha *= 1 - dead * dead;
      c.fillStyle = "#0b071ab3";
      c.beginPath();
      c.ellipse(ox, y + 3, size * 86, 11, 0, 0, tau);
      c.fill();
      if (!mini) light(c, ox, sy, 141, tone, 0.14 + (boss ? 0.087 : 0));
      if (search.kind === 2 && d < -0.021) {
        const u = clamp((d + 0.369) / 0.348);
        pulse(c, ox - 23, sy, "#ff771f", 1 - u, 101);
        if (!mini) text(c, "伏击", ox - 113, sy - 64, 22, "#ffbd76");
      }
      picture(c, slot, n, ox, oy, size);
      if (when !== undefined) {
        const sx = ox - (slot === 7 ? 97 : 38);
        const shot = i === 2 || slot === 7;
        if (d < -0.02) light(c, sx, sy, 43, tone, clamp((d + 0.369) / 0.33) * (shot ? 0.49 : 0.88));
        if (shot) {
          const u = (d + 0.193) / 0.193;
          if (u > 0 && u < 1.15) {
            // A trail sample appears only after it leaves the weapon.
            // Clamping all five on top of the hand blew out its silhouette.
            const vx = hx + 42 - sx,
              vy = oy - 79 - sy;
            for (let j = 4; j >= 0; j--) {
              const k = u - j * 0.068;
              if (k <= 0 || k > 1) continue;
              const bx = sx + vx * k,
                by = sy + vy * k - 27 * sin(PI * k);
              light(c, bx, by, 27 - j * 3, tone, (j ? 0.399 - 0.064 * j : 0.626) * clamp((1.15 - u) / 0.15));
              if (j) continue;
              c.save();
              c.translate(bx, by);
              c.rotate(Math.atan2(vy - 27 * PI * cos(PI * k), vx));
              c.fillStyle = slot === 7 ? "#0d6469" : "#493477";
              c.strokeStyle = tone;
              c.lineWidth = 1.6;
              c.beginPath();
              c.moveTo(9, 0);
              c.lineTo(-1, -6);
              c.lineTo(-17, 0);
              c.lineTo(-1, 6);
              c.closePath();
              c.fill();
              c.stroke();
              c.fillStyle = "#fff8db";
              c.beginPath();
              c.moveTo(8, 0);
              c.lineTo(-2, -4.5);
              c.lineTo(-16, 0);
              c.lineTo(-1, -1);
              c.fill();
              c.restore();
            }
          }
        } else slash(c, ox + 6, sy + 13, (d + 0.103) / 0.261, tone, false);
      }
      if (metal) {
        const side = ox - 41;
        if (rigid) {
          const blink = clamp(1 - age / 0.133);
          c.save();
          c.translate(side, sy);
          c.globalAlpha *= 0.47 + blink * 0.47;
          c.strokeStyle = "#c7ffff";
          c.lineWidth = 3;
          c.fillStyle = "#4467838f";
          c.beginPath();
          c.moveTo(-31, -57);
          c.lineTo(0, -68);
          c.lineTo(32, -53);
          c.lineTo(26, 20);
          c.lineTo(0, 54);
          c.lineTo(-22, 28);
          c.closePath();
          c.stroke();
          c.fill();
          c.rotate(0.785);
          c.strokeRect(-10, -10, 20, 20);
          c.restore();
        } else if (last?.absorbed && age < 0.25) {
          pulse(c, side, sy, "#97eeff", age / 0.25, 73);
          if (!mini) text(c, "碎甲", ox + 48, sy + 4 - age * 187, 28, "#a6f5ff");
        }
      }
      c.restore();
      // Use the impact location even after the mortally wounded actor
      // has fallen. Only shards from a broken guard use a steel response.
      for (const h of plan.hits) {
        const v = p - h.at;
        if (v >= 0 && v < 0.62 && (h.absorbed || h.crit || h.finish))
          chips(c, x - 24, sy, y, v, h.amount, i, h.absorbed > 0, mini);
      }
      return { ox, sy };
    }
    function health(c, plan, i, x, y, stats, age, last, mini) {
      const w = plan.boss ? 244 : 188;
      // The compact field leaves the strip below the soles available
      // (world y = 53..465). Its heading already occupies y = 53..103.
      // A raised mallet can pass straight through a stacked boss title.
      const top = mini ? 433 : y - (plan.boss ? 282 : i === 3 ? 187 : 232);
      const hp = stats.hp;
      const color = plan.boss ? "#ffb25b" : "#f5e3c8";
      const trail = Math.min(1, (hp + (last?.amount || 0) * (1 - clamp(age / 0.278))) / plan.health);
      c.save();
      c.fillStyle = "#0e0d16ed";
      c.fillRect(x - w / 2 - 3, top, w + 6, 16);
      c.fillStyle = "#553741";
      c.fillRect(x - w / 2, top + 3, w, 9);
      c.fillStyle = "#ffc977";
      c.fillRect(x - w / 2, top + 3, trail * w, 9);
      c.fillStyle = plan.boss ? "#e48938" : "#d65745";
      c.fillRect(x - w / 2, top + 3, (w * hp) / plan.health, 9);
      if (stats.armor) {
        c.fillStyle = "#9beafa";
        c.fillRect(x - w / 2, top + 10, (w * stats.armor) / plan.search.armor, 4);
      }
      const bar = stats.armor ? " 甲 " + stats.armor : "";
      const label = plan.name + "  " + hp + bar;
      if (mini || plan.boss)
        text(c, label, x - w / 2 - 17, top + (mini ? 18 : 15), mini ? 29 : 21, color, "right");
      else text(c, label, x, top - 8, 21, color);
      c.restore();
    }
    function treasure(c, plan, i, x, y, t, p, stats, mini, amount = plan.search.treasure || 1) {
      const q = plan.search;
      const since = p - q.pitch;
      const v = clamp((since - 0.119) / 0.41);
      if (v <= 0) return;
      const fade = clamp((4.55 - p) / 0.28);
      const tone = R.sites[i].color;
      const color = q.win ? tone : "#ffae82";
      const final = q.at === 7;
      c.save();
      c.globalAlpha = v * fade;
      if (q.win) {
        const opened = clamp((since - 0.185) / 0.29);
        const sx = x + 56,
          sy = y - 13 - 8 * sin(PI * v);
        if (q.treasure) {
          c.save();
          c.translate(sx, sy);
          c.fillStyle = "#090a16b3";
          c.beginPath();
          c.ellipse(0, 12, 57, 9, 0, 0, tau);
          c.fill();
          light(c, 0, -18, 96, tone, 0.55);
          c.fillStyle = "#502928";
          c.strokeStyle = "#f6cc78";
          c.lineWidth = 3;
          c.fillRect(-39, -26, 78, 36);
          c.strokeRect(-39, -26, 78, 36);
          for (const dx of [-30, 23]) {
            c.fillStyle = "#a25a20";
            c.fillRect(dx, -25, 7, 36);
            c.strokeRect(dx, -25, 7, 36);
          }
          c.save();
          c.translate(-39, -25);
          c.rotate(-0.53 * opened);
          c.beginPath();
          c.moveTo(0, 0);
          c.lineTo(0, -9);
          c.quadraticCurveTo(39, -21, 78, -9);
          c.lineTo(78, 0);
          c.closePath();
          c.fill();
          c.stroke();
          c.restore();
          c.fillStyle = "#ffe099";
          c.fillRect(-7, -31, 14, 16);
          light(c, 0, -24, 42, tone, opened * 0.89);
          c.restore();
        }
        for (let j = 0; j < (q.treasure ? 12 : 6); j++) {
          const h = clamp((since - 0.162 - 0.021 * j) / 0.753);
          if (h <= 0) continue;
          const xx = sx + sin(3.57 * j) * h * 97,
            yy = sy - (q.treasure ? 27 : 0) - 95 * sin(PI * h) * (1 + 0.22 * cos(2 * j));
          c.save();
          c.translate(xx, yy);
          c.rotate(3.11 * j + h * 8.45);
          const r = 4.8 + sin(h * 8.5 + j * 1.511);
          c.fillStyle = j % 2 && q.treasure ? tone : "#f5b247";
          c.strokeStyle = "#ffffbf";
          c.fillRect(-r, -r, r * 2, r * 2);
          c.strokeRect(-r, -r, r * 2, r * 2);
          c.restore();
        }
        const label = q.treasure ? R.sites[i].gem : FrostCompany.names[i];
        const word = amount ? label + " +" + amount : label + " · 仓库已满";
        text(
          c,
          word,
          Math.min(998, sx + 9),
          y - 138 - 18 * opened,
          mini ? 46 : 32,
          q.treasure ? tone : "#ffdd92",
        );
      }
      if (!q.win || final) {
        const caption = q.win
          ? "宝库开启 · 下轮回到门廊"
          : q.after
            ? "四轮未胜 · 撤回门廊"
            : "灯火熄灭 · 撤回门廊";
        const w = mini ? 560 : 426;
        c.fillStyle = "#080e1aeb";
        c.fillRect(600 - w / 2, mini ? 119 : 78, w, 56);
        c.strokeStyle = color;
        c.lineWidth = 1;
        c.strokeRect(600 - w / 2, mini ? 119 : 78, w, 56);
        text(c, caption, 600, mini ? 160 : 116, mini ? 36 : 26, color);
      }
      c.restore();
    }
    function bar(c, s, plan, route, stats, k, mini) {
      const q = plan.search,
        site = R.sites[route],
        room = R.steps[q.at];
      const y = mini ? 53 : 0;
      const fire = stats.flame > 18 ? "#ffdb8b" : "#ff7862";
      c.save();
      c.fillStyle = "#060d18e0";
      c.fillRect(0, y, 1200, mini ? 50 : 55);
      const location = site.name + "　" + (q.at + 1) + "/8" + (mini ? "" : " · " + room);
      text(c, location, 21, y + (mini ? 37 : 36), mini ? 34 : 25, site.color, "left");
      if (!mini) {
        const label = R.titles[q.level] + " · " + R.roads[q.choice].name;
        text(c, label, 396, 36, 22, "#f9dcab");
        for (let j = 0; j < 8; j++) {
          c.save();
          c.translate(527 + j * 23, 27);
          c.rotate(PI * 0.25);
          c.fillStyle = q.at === j ? "#ffdb8c" : j < q.at ? site.color : "#101824";
          c.fillRect(-6, -6, 12, 12);
          c.strokeStyle = q.at === j ? "#fff9ba" : "#987e59";
          c.lineWidth = q.at === j ? 2 : 1;
          c.strokeRect(-6, -6, 12, 12);
          c.restore();
        }
      }
      const at = mini ? 483 : 736;
      c.fillStyle = "#3a3026";
      c.fillRect(at, y + 20, 105, 12);
      c.fillStyle = fire;
      c.fillRect(at, y + 20, 105 * stats.flame * 0.01, 12);
      text(c, "灯火 " + stats.flame, at + 117, y + 36, mini ? 30 : 22, fire, "left");
      const recap = s.paused ? "休整中" : site.gem + " " + s.relics.sites[route].shards;
      text(c, recap, 1176, y + 36, mini ? 31 : 22, site.color, "right");
      if (!mini) {
        c.fillStyle = "#080d19de";
        c.fillRect(0, 422, 1200, 58);
        const name = plan.actors.map((id) => FrostCompany.party[id].name).join("　");
        text(c, plan.orders.name + " · " + name, 22, 456, 22, "#ece0c6", "left");
        const soon = 4 - (s.laps % 5);
        text(
          c,
          "第 " + (s.laps + 1) + " 战　·　" + (soon === 1 ? "下战首领" : "距首领 " + soon + " 战"),
          1176,
          456,
          22,
          "#e1daca",
          "right",
        );
        c.fillStyle = site.color;
        c.fillRect(0, 472, k * 1200, 8);
      }
      c.restore();
    }
    return { strike, health, treasure, roll, bar, lamp, assets };
  }
  return { create, request };
})();
