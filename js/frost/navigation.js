"use strict";
// Repaint the chart only when the city plan or dungeon changes. Moving pins
// and telegraphs are drawn on top. Far corners taper into the compass bezel.
const FrostMap = (() => {
  const plate = document.createElement("canvas");
  plate.width = plate.height = 320;
  const c = plate.getContext("2d"),
    tau = Math.PI * 2;
  let key;
  const at = (p, town) => {
    const scale = town ? 7.63 : 12.04;
    const r = scale * Math.hypot(p.x, p.z);
    const zoom = town && r > 106 ? (scale * (106 + (r - 106) * 0.34)) / r : scale;
    return [p.x * zoom, p.z * zoom];
  };
  const ward = (p) => [p.x * 9.81, p.z * 9.81];
  function circle(ctx, x, y, r, fill, stroke, weight = 1) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, tau);
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = weight;
      ctx.stroke();
    }
  }
  // Open arch on the north road, distinct from the round dungeon portal.
  function northGate() {
    c.save();
    c.translate(...at(FrostOutlands.northGate, true));
    c.beginPath();
    c.moveTo(-14, 12);
    c.lineTo(-14, -7);
    c.lineTo(0, -17);
    c.lineTo(14, -7);
    c.lineTo(14, 12);
    c.lineTo(6, 12);
    c.lineTo(6, 2);
    c.arc(0, 2, 6, 0, Math.PI, true);
    c.lineTo(-6, 12);
    c.closePath();
    c.fillStyle = "#39b599";
    c.fill();
    c.strokeStyle = "#0c2524";
    c.lineWidth = 7;
    c.stroke();
    c.strokeStyle = "#ffdda0";
    c.lineWidth = 3;
    c.stroke();
    c.restore();
  }
  function house(x, y, b) {
    c.save();
    c.translate(x, y);
    c.rotate((b.turn * tau) / 4);
    const size = b.type === 0 ? 1.22 : b.type === 2 ? 0.85 : 1;
    c.scale(size, size);
    c.fillStyle = "#211c16";
    c.fillRect(-13, -10, 27, 23);
    c.fillStyle = "#e8c68b";
    c.fillRect(-12, -10, 24, 20);
    c.fillStyle = ["#933b1a", "#304972", "#185759", "#603850"][b.skin];
    c.fillRect(-10, -8, 20, 16);
    c.fillStyle = ["#d97945", "#6994bb", "#4cb599", "#aa70a0"][b.skin];
    c.beginPath();
    c.moveTo(-10, -8);
    c.lineTo(10, -8);
    c.lineTo(5, 0);
    c.lineTo(-5, 0);
    c.fill();
    c.fillStyle = "#ffe4a0";
    c.fillRect(-6, -1, 12, 2);
    c.fillRect(-2, 6, 4, 5);
    if (b.type === 0 || b.type === 7 || b.type === 5) {
      circle(c, -8, -7, 5, "#543926", "#fbe0a4", 2);
      if (b.type === 0) circle(c, 8, -7, 5, "#543926", "#fbe0a4", 2);
    }
    c.restore();
  }
  function build(game) {
    const town = game.town,
      zone = game.zone;
    c.save();
    c.translate(160, 160);
    c.fillStyle = "#161d25";
    c.fillRect(-160, -160, 320, 320);
    const map = Art.maps[1].image;
    const half = map.width / 2,
      id = [1, 1, 2, 3, 0, 3, 0, 0][zone + 1];
    c.globalAlpha = 0.51;
    c.drawImage(map, (id % 2) * half, Math.floor(id / 2) * half, half, half, -160, -160, 320, 320);
    c.globalAlpha = 1;
    const rand = Art.random(14);
    if (town) {
      for (let i = 0; i < 381; i++) {
        const x = rand() * 320 - 160,
          y = rand() * 320 - 160;
        circle(c, x, y, 2 + 4 * rand(), i % 2 ? "#18333099" : "#335b4099");
      }
      for (const [w, color] of [
        [19, "#473b2b"],
        [17, "#8d7955"],
        [14, "#635541"],
      ]) {
        c.fillStyle = color;
        c.fillRect(-w, -160, 2 * w, 320);
        c.fillRect(-160, -w, 320, 2 * w);
      }
      for (const [i, p] of Frost.plots.entries()) {
        if (p.need > game.hall) continue;
        const [x, y] = at(p, true);
        const b = game.s.buildings.find((b) => b.site === i);
        if (b) {
          house(x, y, b);
          continue;
        }
        c.fillStyle = "#221e1dbb";
        c.fillRect(x - 10, y - 9, 20, 18);
        c.strokeStyle = "#a88b61";
        c.lineWidth = 1.3;
        c.strokeRect(x - 10, y - 9, 20, 18);
        c.fillStyle = "#eac285";
        c.fillRect(x - 5, y - 1, 10, 2);
        c.fillRect(x - 1, y - 5, 2, 10);
      }
      circle(c, 0, 0, 26, "#4d3a29", "#d3af76", 2);
      circle(c, 0, 0, 21, "#2e2a26", "#b69a6e");
      if (FrostPostroad.office.stage(game.s)) Art.posthouse.mark(c, ...at(FrostPostroad.office, true));
      northGate();
      circle(c, ...at(Frost.portal, true), 11, "#256294", "#5af6ff", 3);
      circle(c, ...at(Frost.portal, true), 6, "#14284d", "#93efff", 1.2);
    } else if (game.wreck) {
      c.fillStyle = "#064156d4";
      c.fillRect(-160, -160, 320, 320);
      const [x, y] = ward(FrostWreck.limit);
      c.save();
      c.beginPath();
      for (const [u, v] of [
        [-x + 21, -y],
        [x - 21, -y],
        [x, -y + 21],
        [x, y - 21],
        [x - 21, y],
        [-x + 21, y],
        [-x, y - 21],
        [-x, -y + 21],
      ])
        c.lineTo(u, v);
      c.closePath();
      c.clip();
      c.drawImage(Art.maps[8].image, -x, -y, x * 2, y * 2);
      c.fillStyle = "#0b1d35a3";
      c.fillRect(-x, -y, 2 * x, 2 * y);
      c.strokeStyle = "#fac17a";
      c.lineWidth = 7;
      c.stroke();
      c.restore();
    } else if (game.siege) {
      const [x, y] = ward(FrostBastion.limit);
      c.fillStyle = "#005263c9";
      c.fillRect(-160, -160, 320, 320);
      c.fillStyle = "#242125";
      c.fillRect(-x, -y, 2 * x, 2 * y);
      c.lineWidth = 3;
      c.strokeStyle = "#e0b56f";
      c.strokeRect(-x, -y, 2 * x, 2 * y);
      for (const gate of game.siege.gates) {
        const [u] = ward(gate);
        c.fillStyle = "#52362f";
        c.fillRect(u - 15, -y + 1, 30, 2 * y - 2);
        c.strokeStyle = "#b48153";
        c.strokeRect(u - 15, -y + 1, 30, 2 * y - 2);
        circle(c, u, 0, 9, null, "#a5724c", 2);
      }
    } else if (zone === 3) {
      const [x, y] = at(Frost.shore, false);
      c.fillStyle = "#09404ccf";
      c.fillRect(-160, -160, 320, 320);
      c.fillStyle = "#293448";
      c.fillRect(-x, -y, x * 2, y * 2);
      c.strokeStyle = "#b7a176";
      c.lineWidth = 3;
      c.strokeRect(-x, -y, x * 2, y * 2);
      for (const r of [27, 37, 78]) circle(c, 0, 0, r, null, "#adac8999", 2);
      for (const side of [-1, 1]) for (let i = -1; i <= 1; i++) circle(c, x * side, 78 * i, 5, "#ffb761");
    } else {
      const trim = ["#69b690", "#d5753c", "#94cae1", "", "#f1b86a"][zone];
      circle(c, 0, 0, 138, ["#10372977", "#4b151388", "#1d305894", "", "#321b50aa"][zone], trim, 2);
      for (const r of [34, 39, 76, 107, 130]) circle(c, 0, 0, r, null, trim + "5e", 1.6);
      c.save();
      for (let i = 0; i < 16; i++) {
        c.rotate(tau / 16);
        c.fillStyle = i % 2 ? trim + "91" : trim;
        c.fillRect(-2.5, 121, 5, i % 2 ? 8 : 13);
      }
      c.restore();
    }
    circle(c, 0, 0, 149, null, "#100e0e77", 16);
    circle(c, 0, 0, 153, null, "#ccb37e", 1.7);
    for (let i = 0; i < 48; i++) {
      c.rotate(tau / 48);
      c.fillStyle = i % 3 === 0 ? "#edd39a" : "#ab8a58";
      c.fillRect(-1.2, 141, 2.4, i % 3 === 0 ? 11 : 5);
    }
    c.restore();
  }
  const pitch = 4.61;
  const point = (p) => [p.x * pitch, p.z * pitch];
  function trailMap(game) {
    c.save();
    c.translate(160, 160);
    c.fillStyle = ["#0d2322", "#201319", "#111929"][game.zone];
    c.fillRect(-160, -160, 320, 320);
    const t = game.trail;
    const known = FrostTrail.regions[game.zone].aura;
    const ink = c.createRadialGradient(0, 0, 16, 0, 0, 148);
    ink.addColorStop(0, ["#1c2d27", "#2d1b16", "#192632"][game.zone]);
    ink.addColorStop(1, "#100e11");
    circle(c, 0, 0, 150, ink, "#665237", 2);
    for (const r of [46, 99, 137]) circle(c, 0, 0, r, null, "#d3aa7241", 1.5);
    for (const { a, b } of t.spans) {
      const r = t.rooms[a],
        s = t.rooms[b];
      if (!t.night && !r.visited && !s.visited) continue;
      c.beginPath();
      c.moveTo(...point(r));
      c.lineTo(...point(s));
      c.lineWidth = 14;
      c.strokeStyle = "#130f0d";
      c.stroke();
      c.lineWidth = 10;
      c.strokeStyle = s.cleared && r.cleared ? "#9cbfb3" : "#b18d58";
      c.stroke();
      c.lineWidth = 5;
      c.setLineDash([2, 4]);
      c.strokeStyle = "#241919";
      c.stroke();
      c.setLineDash([]);
    }
    const sym = {
      dock: "港",
      guard: "哨",
      spring: "泉",
      rescue: "援",
      light: "灯",
      chest: "宝",
      vault: FrostTrail.vaultOpen(t) ? "战" : "封",
    };
    for (const r of t.rooms) {
      const [x, y] = point(r);
      if (!r.known) {
        circle(c, x, y, 6, "#3c3429", "#93836c", 2);
        continue;
      }
      const fighting = t.active === r.id,
        lamp = r.kind === "light",
        door = r.kind === "vault";
      const edge = fighting ? "#ff6539" : r.cleared ? known : lamp ? "#ffd684" : door ? "#ee9977" : "#bd9d68";
      const base = r.cleared
        ? "#122e28"
        : fighting
          ? "#451b14"
          : lamp
            ? "#41240d"
            : door
              ? "#2e191d"
              : "#201d1e";
      circle(c, x, y, 31, "#0f0c0d", "#110e0c", 3);
      circle(c, x, y, 28, base, edge, fighting ? 5 : 3);
      circle(c, x, y, 23.5, null, edge + "88", 1.2);
      if (fighting) continue;
      c.fillStyle = r.cleared ? "#a6ffdf" : lamp ? "#ffde85" : door ? "#ffba95" : "#fff4df";
      c.font = "bold 32px sans-serif";
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.fillText(r.cleared && r.kind !== "dock" ? "✓" : sym[r.kind], x, y + 2);
    }
    circle(c, 0, 0, 142, null, "#a38b6499", 2);
    for (let i = 0; i < 48; i++) {
      c.rotate(tau / 48);
      c.fillStyle = "#efc68a";
      c.fillRect(-2, 144, 4, i % 3 === 0 ? 10 : 4);
    }
    c.restore();
  }
  return function draw(canvas, game) {
    if (game.raid) return FrostRaidUI.mini(canvas,game);
    if (game.abbey) return FrostAbbeyUI.mini(canvas,game);
    if (game.prism) return FrostPrismUI.mini(canvas,game);
    if (game.boarding) return FrostGangway.mini(canvas,game);
    if (game.vigil) return FrostNightmap.mini(canvas,game);
    if (game.caravan) return FrostWaybill.mini(canvas,game);
    if (game.delve) return FrostCanalChart.mini(canvas, game);
    const trail = game.trail;
    const place = (p, town) => (trail ? point(p) : game.siege || game.wreck ? ward(p) : at(p, town));
    const id = trail
      ? [game.zone, trail.seed, trail.visible, !!trail.night, FrostTrail.vaultOpen(trail)].join("/")
      : game.town
        ? JSON.stringify(game.s.buildings) + Art.posthouse.stamp(game.s)
        : game.zone;
    if (id !== key) {
      if (trail) trailMap(game);
      else build(game);
      key = id;
    }
    const ctx = canvas.getContext("2d");
    ctx.drawImage(plate, 0, 0);
    ctx.save();
    ctx.translate(160, 160);
    if (trail && game.target) {
      ctx.save();
      ctx.strokeStyle = "#ffdc83";
      ctx.lineWidth = 4;
      ctx.setLineDash([7, 6]);
      ctx.beginPath();
      ctx.moveTo(...point(game.h));
      for (const p of [game.target, ...trail.path]) ctx.lineTo(...point(p));
      ctx.stroke();
      ctx.restore();
    }
    if (game.siege) {
      for (const q of game.siege.gates) {
        const [x, y] = ward(q);
        ctx.fillStyle = q.hp === 0 ? "#782c1a" : q.hp / q.max < 0.33 ? "#ff5d31" : "#72e4ba";
        ctx.fillRect(x - 11, y - 10, 22, 19);
        ctx.strokeStyle = "#ffe0a2";
        ctx.lineWidth = 2;
        ctx.strokeRect(x - 11, y - 10, 22, 19);
      }
      if (game.siege.relief) FrostReliefUI.mini(ctx, game, ward);
      for (const p of game.siege.flights) {
        if (p.kind !== 4) continue;
        circle(ctx, ...ward({ x: p.tx, z: p.tz }), 22, "#f86c612b", "#ff947d", 3);
        circle(ctx, ...ward(p), 5, "#f692ff");
      }
    }
    if (game.wreck) {
      const w = game.wreck;
      if (game.wave === 1)
        for (const b of w.boxes)
          if (!b.claimed) {
            const [x, y] = ward(b);
            ctx.save();
            ctx.translate(x, y);
            ctx.rotate(Math.PI / 4);
            ctx.fillStyle = ["#62ff85", "#77d9ff", "#ffbc44"][b.id];
            ctx.fillRect(-9, -9, 18, 18);
            ctx.strokeStyle = "#f6f6e5";
            ctx.lineWidth = 2;
            ctx.strokeRect(-9, -9, 18, 18);
            ctx.restore();
          }
      for (const p of w.hazards) {
        if (p.id === 6) {
          ctx.save();
          if (!p.along) ctx.rotate(-Math.PI / 2);
          ctx.fillStyle = "#49ffb970";
          ctx.fillRect(-99, (p.safe - p.r) * 9.81, 198, p.r * 19.62);
          ctx.restore();
        } else if (p.t <= 0 || p.id !== 4)
          circle(
            ctx,
            ...ward(p),
            p.r * 9.81,
            p.id === 4 ? null : "#ef523250",
            p.id === 4 ? "#90fff7" : "#ffc088",
            3,
          );
      }
    }
    for (const p of game.danger) {
      const [x, y] = place(p, false);
      if (p.shape === "hands") {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(-FrostVoyage.dialAngle(p));
        ctx.fillStyle = p.spent ? "#ffbb6a56" : "#ff874aeb";
        for (let i = 0; i < 4; i++) {
          ctx.fillRect(-p.width * 12.04, p.inner * 12.04, p.width * 24.08, 12.04 * (p.r - p.inner));
          ctx.rotate(tau / 4);
        }
        ctx.restore();
      } else if (p.shape === "eclipse") {
        circle(ctx, x, y, 6.02 * (p.r + p.inner), null, "#ff432e77", 12.04 * (p.r - p.inner));
        circle(ctx, x, y, p.inner * 12.04, "#53ffbc27", "#71f7d9", 3.5);
      } else if (p.shape === "fan") {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.arc(x, y, 12.04 * p.r, tau / 4 - p.angle - p.arc, tau / 4 - p.angle + p.arc);
        ctx.closePath();
        ctx.fillStyle = "#ff28154d";
        ctx.fill();
        ctx.strokeStyle = "#ff9876";
        ctx.lineWidth = 2;
        ctx.stroke();
      } else if (p.shape === "ring") circle(ctx, x, y, Frost.ringRadius(p) * 12.04, null, "#fe967b", 7);
      else circle(ctx, x, y, p.r * (trail ? pitch : 12.04), "#ff131127", "#ff9176aa", 2);
    }
    for (const p of game.shots) circle(ctx, ...place(p, false), 3, "#ff9f6f");
    for (const d of game.drops) {
      const [x, y] = place(d, false);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(tau / 8);
      ctx.fillStyle = ["#eee1bf", "#70dbfe", "#e3a4ff", "#ffce48"][d.gear.tier];
      ctx.fillRect(-4, -4, 8, 8);
      ctx.restore();
    }
    for (const foe of game.enemies) {
      const [x, y] = place(foe, false);
      circle(
        ctx,
        x,
        y,
        foe.kind === 2 ? 12 : 7,
        FrostConditions.ice(foe) > 0
          ? "#91e8ff"
          : foe.stun > 0
            ? "#f4b856"
            : foe.kind === 1
              ? "#ff987a"
              : "#f24938",
        "#481613",
        2,
      );
      if (foe.kind === 2) circle(ctx, x, y, 8, "#7e2120", "#ffe080", 2);
    }
    if (trail?.night) FrostKnellUI.mini(ctx, trail, point);
    ctx.translate(...place(game.h, game.town));
    ctx.rotate(-game.h.angle);
    ctx.beginPath();
    ctx.moveTo(0, 18);
    ctx.lineTo(-11, -10);
    ctx.lineTo(0, -5);
    ctx.lineTo(11, -10);
    ctx.closePath();
    ctx.strokeStyle = "#1b150a";
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.fillStyle = "#ffe99b";
    ctx.fill();
    ctx.restore();
  };
})();
