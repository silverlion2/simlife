"use strict";
// Expedition theatre in a 1200 × 480 logical frame. The painted landscape,
// wind, industrial machinery and both combatants are sampled from the same
// clock. Seeking, resizing and opening a mini view never advances a simulation.
const FrostScenic = (() => {
  const { sin, cos, PI, abs } = Math;
  const TAU = PI * 2;
  const clamp = (v) => Math.max(0, Math.min(1, v));
  const smooth = (u) => {
    const t = clamp(u);
    return t * t * (3 - 2 * t);
  };
  const wrap = (v) => v - Math.floor(v);
  const noise = (x) => wrap(sin(x * 23.4711) * 28419.63);
  // Invert the normalized clock without turning a requested contact such
  // as .95 into .9499999999999998 (the previous bow and shield pose).
  const beat = (tick) => Math.round(((tick - 0.208) / 0.172) * 1e11) / 1e11;
  const tick = (p) => 0.208 + 0.172 * p;

  // A 175–300 px watch needs a different composition from the big stage.
  // Let the whole party walk in, then bring the fighting line forward.
  // Reverse seeks, new frames and paused redraws share this exact camera.
  function watch(plan, route, y, k, feedback) {
    // The search has a top and bottom ledger and a retreat, the open sea
    // has a moving sail and wing tips. Leave the entire frame for those.
    if (!feedback || plan.search || route === 3) return null;
    const ramp = smooth((k - 0.067) / 0.166) * smooth((1 - k) / 0.093);
    if (!ramp) return null;
    const wide = plan.actors.length > 2;
    const gain = plan.hunt ? 0.153 : plan.elite ? 0.237 : plan.boss ? 0.318 : wide ? 0.422 : 0.522;
    const scale = 1 + gain * ramp;
    // 530–557 is the vanguard's usual mark. Keep both the rear caster
    // and incoming cargo in frame. Anchor the lane in the lower fifth.
    const at = plan.hunt ? 590 : wide ? 597 : 641;
    const dx = ramp * (600 - at) - at * (scale - 1);
    const dy = ramp * (plan.hunt ? 386 - y : 415 - y) - y * (scale - 1);
    return { scale, dx, dy };
  }

  // The full stage has two separate planes. Move the ground, feet,
  // weapons and contact sparks as one. Meters stay at reading size.
  function tracking(plan, route, ground, tick, feedback, rescue) {
    const crew = plan.actors.length;
    let centre = [0, 626, 591, 563][crew];
    let gain = [0, 0.716, 0.612, 0.497][crew];
    // Leave room for the antler tips under the round caption at the
    // wolf's apex. The feet still share the other encounters' horizon.
    if (plan.hunt) gain = [0.12, 0.25, 0.16, 0.28][route];
    else if (plan.search) gain = plan.boss ? 0.126 : 0.323;
    else if (plan.elite) gain = 0.278;
    else if (route === 3) gain = plan.boss ? 0.241 : 0.322;
    else if (plan.boss) gain = 0.437;

    // Keep the incoming runners under the hanging load. Only close in
    // when they start to cross the line or the vanguard drives it back.
    if (!feedback) {
      centre = 600;
      gain = Math.min(gain, crew === 1 ? 0.276 : 0.197);
    } else if (rescue) {
      const ready = smooth((beat(tick) - rescue.at + (rescue.cover ? 0.86 : 0.18)) / 1.343);
      centre = 607 + (centre - 607) * ready;
      gain = 0.254 + (gain - 0.254) * ready;
    }
    const ease = feedback ? smooth((tick - 0.066) / 0.198) * smooth((1 - tick) / 0.126) : 1;
    const scale = 1 + ease * gain;
    const floor = plan.search ? 389 : plan.hunt ? 401 : 404;
    return {
      scale,
      dx: ease * (600 - centre) - centre * (scale - 1),
      dy: Math.max(-478 * (scale - 1), Math.min(0, ease * (floor - ground) - ground * (scale - 1))),
    };
  }

  // Keep the instant of contact, and every following contact, unchanged.
  // The first few hundredths of a beat show the contact pose. Recover with
  // a Hermite curve whose exit slope is one, before another weapon lands.
  const contacts = new WeakMap();
  function timing(plan) {
    let events = contacts.get(plan);
    if (events) return events;
    const windows = plan.hits.map((h) => ({
      at: h.at,
      freeze: h.finish ? 0.047 : h.shatter ? 0.043 : h.crit ? 0.036 : h.lane ? 0.012 : 0.023,
    }));
    if (plan.hunt) {
      for (const a of plan.hunt.responses)
        windows.push({ at: a.at, freeze: a.broken ? 0.017 : a.parry ? 0.032 : 0.019 });
    } else {
      for (const at of plan.counters) windows.push({ at, freeze: plan.guard ? 0.032 : 0.019 });
    }
    windows.sort((a, b) => a.at - b.at);
    events = windows.map(({ at, freeze }, i) => ({
      at,
      freeze,
      span: Math.min(0.195, ((windows[i + 1]?.at ?? at + 1) - at) * 0.81),
    }));
    contacts.set(plan, events);
    return events;
  }
  // Hit-frames can fall between two normal watch updates. Publish only
  // the next crossing. A seek or another canvas must never share cursors.
  function nextContact(plan, p) {
    for (const event of timing(plan)) if (event.at > p) return tick(event.at);
    return Infinity;
  }
  function contact(plan, p, feedback) {
    if (!feedback) return p;
    for (const e of timing(plan)) {
      const d = p - e.at;
      if (d < 0) break;
      if (d >= e.span) continue;
      // Hold the touching pose, before the recoil has pulled the tip
      // outside the armor. Preserve the original end of the pause.
      const lead = Math.min(e.span * 0.04, 0.0034);
      const stop = Math.min(e.span * 0.09, 0.012) - lead +
        Math.min(e.span * 0.37, e.freeze * (feedback > 1 ? 1.24 : 1));
      if (d <= lead) return p;
      if (d <= lead + stop) return e.at + lead;
      const width = e.span - lead - stop;
      const f = (d - lead - stop) / width;
      return e.at + lead + (e.span - lead) * smooth(f) + width * f * f * (f - 1);
    }
    return p;
  }
  // Both the battle meter and the replay use the actual before/after
  // values. A heavy counter can deal more damage than the remaining morale.
  function morale(plan, event) {
    const turn = event.turn ?? Math.round(event.at) - 1;
    let before = plan.hunt.responses[turn - 1]?.resolve ?? plan.hunt.morale;
    for (const h of plan.hits) {
      if (h.at >= event.at) break;
      if (h.turn === turn) before = h.resolve;
    }
    return event.resolve - before;
  }
  function line(c, x, y, ex, ey, color, w = 1) {
    c.strokeStyle = color;
    c.lineWidth = w;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(ex, ey);
    c.stroke();
  }
  function polygon(c, fill, points) {
    c.fillStyle = fill;
    c.beginPath();
    for (let j = 0; j < points.length; j += 2) c.lineTo(points[j], points[j + 1]);
    c.closePath();
    c.fill();
  }
  const tiles = new Map();
  function tile(key, w, h, draw) {
    let page = tiles.get(key);
    if (page) return page;
    page = document.createElement("canvas");
    page.width = w;
    page.height = h;
    draw(page.getContext("2d"));
    tiles.set(key, page);
    return page;
  }
  function glow(c, x, y, r, color, alpha, height = r) {
    if (alpha <= 0) return;
    const disc = tile(color, 96, 96, (g) => {
      const v = g.createRadialGradient(48, 48, 0, 48, 48, 48);
      v.addColorStop(0, "#fffde4");
      v.addColorStop(0.16, color + "d4");
      v.addColorStop(0.5, color + "56");
      v.addColorStop(1, color + "00");
      g.fillStyle = v;
      g.fillRect(0, 0, 96, 96);
    });
    c.save();
    c.globalCompositeOperation = "lighter";
    c.globalAlpha *= clamp(alpha);
    c.drawImage(disc, x - r, y - height, r * 2, height * 2);
    c.restore();
  }
  function mist(c, route, t, pan, ground, mini) {
    const haze = tile("mist" + route, 368, 87, (g) => {
      const color = ["#88f8ee", "#8db2d0", "#acb9f4", "#aad3df"][route];
      for (let j = 0; j < 112; j++) {
        const x = 48 + noise(j) * 272,
          y = 42 + noise(j + 2) * 21;
        const r = 10 + noise(j + 7) * 29;
        const v = g.createRadialGradient(x, y, 0, x, y, r);
        v.addColorStop(0, color + "52");
        v.addColorStop(1, color + "00");
        g.fillStyle = v;
        g.fillRect(x - r, y - r, r * 2, r * 2);
      }
    });
    c.save();
    for (let i = 0; i < (mini ? 3 : 8); i++) {
      const v = wrap(i * 0.364 + t * (route === 3 ? -1 : 1) * (0.008 + (i % 3) * 0.003));
      const x = v * 1580 - 205 - pan * 0.71,
        y = ground - (route === 3 ? 92 : 51) - (i % 3) * 31 + 9 * cos(t * 0.39 + i);
      c.globalAlpha = (route === 1 ? 0.123 : 0.175) * Math.min(1, (1 - v) * 7, v * 7);
      c.drawImage(haze, x - 228, y - 38, 452 + (i % 3) * 90, 70 + (i % 4) * 9);
    }
    c.restore();
  }
  // Source-local anchors follow the land, not the foreground canopy.
  function stream(c, t, x, y, span, dx, len, lava = false) {
    c.save();
    c.globalCompositeOperation = "lighter";
    for (let i = 0; i < (lava ? 21 : 14); i++) {
      const u = wrap(t * (0.79 + noise(i + 33) * 1.26) + i * 0.314);
      const px = x + span * (noise(i + 4) - 0.5),
        edge = (v) => px + dx * (1 - (1 - v) ** 4) + sin(i + v * 8) * 0.88;
      const a = u * u,
        b = Math.min(1, a + 0.03 + u * 0.14);
      c.globalAlpha = (lava ? 0.36 : 0.24) * sin(u * PI);
      line(
        c,
        edge(a),
        y + len * a,
        edge(b),
        y + len * b,
        lava ? "#ffb547" : "#e8feff",
        i % 4 === 1 ? 2.5 : 1.25,
      );
    }
    c.restore();
  }
  function sparks(c, t, x, y, r, n) {
    c.save();
    c.globalCompositeOperation = "lighter";
    for (let i = 0; i < n; i++) {
      const u = wrap(t * (0.84 + noise(i) * 0.95) + i * 0.687);
      const px = x + (noise(i + 3) - 0.45) * (u + 0.14) * r * 0.9 + sin(t * 3 + i) * u * 7;
      const py = y - u * (0.6 + noise(i + 9) * 0.56) * r;
      c.globalAlpha = sin(u * PI) * 0.94;
      line(c, px, py, px - u * 1.6, py + 1.4 + (i % 3), i % 2 ? "#ffb22f" : "#ff6611", 1.25);
    }
    c.restore();
  }
  function flock(c, t) {
    // Different wingbeats and heights keep the birds from moving as a card.
    const n = Math.floor(t / 12.9),
      flight = wrap(t / 12.9);
    const direction = n % 2 === 0 ? 1 : -1;
    const f = direction === 1 ? flight : 1 - flight;
    const origin = 172 + 734 * f;
    c.save();
    c.globalAlpha = 0.89 * clamp(flight * 7) * clamp((1 - flight) * 5);
    for (let i = 0; i < 8; i++) {
      const x = origin - direction * (13 * i + 25 * noise(n * 24 + i));
      const y = 115 + 16 * sin(f * TAU - 1) - i * 5.6 + (i % 3) * 13 + 7 * sin(t * 1.55 + i * 2);
      const a = 0.8 + noise(i + 19) * 0.46;
      const wing = sin((11 + i * 0.55) * t + i * 13) * 6 * a;
      c.save();
      c.translate(x, y);
      c.scale(direction * a, a);
      c.rotate(0.07 * sin(1.8 * t + i));
      polygon(c, "#061b28", [
        -5,
        2,
        -3,
        -0.2,
        -9,
        -3 - wing,
        -10,
        -6 - wing * 1.4,
        -2,
        -3,
        1,
        -1,
        5,
        -1,
        7,
        0,
        4,
        1,
        0,
        1,
        -5,
        5 + wing,
        -6,
        6 + wing,
        -4,
        1,
      ]);
      c.restore();
    }
    c.restore();
  }
  function pines(c, t, pan) {
    const firs = tile("timberline", 344, 170, (g) => {
      for (let i = 0; i < 15; i++) {
        const x = 6 + i * 24,
          h = (53 + noise(8 * i + 2) * 112) * (1 - i / 21);
        const tint = i % 4 ? "#0c3851" : "#15415a";
        line(g, x, 170 - h, x, 170, tint, 1.66);
        for (let j = 0; j < 22; j++) {
          const q = j / 22;
          for (const d of [-1, 1]) {
            const y = 169 - h + h * q;
            const w = (2 + q * 0.21 * h) * (0.53 + 0.52 * noise(j * 29 + i + d));
            polygon(g, tint, [
              x,
              y - 5,
              x + w * d,
              y + 2 + q * 6,
              x + w * 0.57 * d,
              y + 4,
              x + w * 0.75 * d,
              y + 6,
              x,
              y + 3,
            ]);
          }
        }
      }
    });
    c.save();
    c.globalAlpha = 0.41;
    c.drawImage(firs, 97 - pan * 2.7, 243 + sin(t) * 1.1, 340, 142);
    c.translate(1180 - pan * 2.7, 0);
    c.scale(-1, 1);
    c.drawImage(firs, 0, 285, 330, 103);
    c.restore();
  }
  function forest(c, t, pan, mini) {
    glow(c, 354, 63, 114, "#5fedff", 0.12 + 0.05 * sin(t));
    glow(c, 726, 135, 27, "#ffa851", 0.36 + 0.12 * cos(1.8 * t), 45);
    for (const x of [51, 1215]) {
      glow(c, x, 303, 47 + sin(t * 11) * 6, "#ff7519", 0.61 + 0.18 * sin(t * 15 + x));
      if (!mini) sparks(c, t + x, x, 315, 64, 19);
    }
    if (!mini) {
      stream(c, t, 542, 230, 17, -12, 87);
      stream(c, t, 821, 260, 24, -16, 83);
      stream(c, t, 394, 289, 12, -8, 43);
      pines(c, t, pan);
    }
    flock(c, t);
  }
  // Ore buckets and wheels move along the tangent to the same sagging
  // haul rope. The chains stay vertical through the low point.
  function cable(c, t) {
    const a = 286,
      span = 527;
    const y = (u) => 164 - 11 * u + 139 * u * (1 - u);
    const load = tile("ore", 66, 83, (g) => {
      for (const x of [12, 54]) {
        line(g, 33, 4, x, 40, "#11161b", 2.3);
        line(g, 34, 4, x + 1, 40, "#b26c2c", 0.9);
      }
      for (let j = 0; j < 20; j++) {
        const x = 11 + noise(j + 10) * 45,
          z = 36 + noise(j + 5) * 11;
        polygon(g, j % 2 ? "#a23817" : "#ff7e32", [
          x - 5,
          z,
          x,
          z - 5,
          x + 4,
          z - 3,
          x + 7,
          z + 3,
          x,
          z + 7,
        ]);
      }
      polygon(g, "#101923", [6, 40, 60, 40, 53, 72, 15, 72]);
      polygon(g, "#48332b", [13, 47, 50, 47, 46, 66, 18, 66]);
      for (const x of [12, 26, 43, 55]) line(g, x, 43, x * 0.71 + 10, 69, "#141722", 4.7);
      for (const z of [43, 68]) line(g, 8, z, 58, z, "#12191f", 4);
      line(g, 5, 40, 62, 40, "#ffc479", 2.5);
      line(g, 6, 43, 12, 67, "#b96829", 1.8);
      for (const x of [19, 33, 46]) line(g, x, 50, x, 57, "#ff8a34", 2);
    });
    c.save();
    for (const delta of [0, 3]) {
      c.beginPath();
      c.moveTo(a, y(0) + delta);
      c.quadraticCurveTo(a + span / 2, 228 + delta, a + span, y(1) + delta);
      c.strokeStyle = delta ? "#b2c8d74a" : "#0c1822";
      c.lineWidth = delta ? 0.95 : 1.93;
      c.stroke();
    }
    for (let j = 0; j < 4; j++) {
      const u = wrap(t * 0.052 + j / 4);
      const x = a + span * u,
        h = y(u);
      c.globalAlpha = clamp(u * 20) * clamp((1 - u) * 20);
      c.save();
      c.translate(x, h);
      c.rotate(Math.atan((128 - 278 * u) / span));
      c.fillStyle = "#0d1319";
      c.fillRect(-8, -3.5, 16, 6);
      for (const z of [-5, 5]) {
        c.fillStyle = "#794728";
        c.beginPath();
        c.arc(z, -2, 2.5, 0, TAU);
        c.fill();
      }
      c.restore();
      c.save();
      c.translate(x, h);
      c.rotate(0.068 * sin(t * 3 + 8 * j));
      c.drawImage(load, -17, 0, 34, 42);
      glow(c, 0, 18, 19 + 2 * sin(t * 14), "#ff5d13", 0.57, 10);
      c.restore();
    }
    c.restore();
  }
  function foundry(c, t, pan, mini) {
    for (const x of [49, 1200]) glow(c, x, 258, 27 + sin(t * 4) * 5, "#ff7213", 0.61);
    const vent = Math.pow(Math.max(0, sin(t * 1.16)), 6);
    glow(c, 929, 150, 94, "#ff6111", 0.14 + 0.61 * vent);
    glow(c, 1086, 300, 82 + sin(t * 13) * 4, "#ff6a22", 0.34 + 0.16 * vent, 51);
    if (!mini) {
      stream(c, t, 1118, 139, 19, -23, 154, true);
      sparks(c, t, 1093, 302, 108, 38);
      sparks(c, t, 929, 154, 85, 13);
      for (let i = 0; i < 4; i++) {
        glow(c, 195 + 42 * i, 105 + 10 * i, 21, "#ff811c", 0.13 + (0.5 + 0.5 * sin(i * 1.8 - t * 3)) * 0.4);
      }
    }
    cable(c, t);
  }
  function sparkle(c, x, y, size, color, alpha) {
    c.save();
    c.translate(x, y);
    c.globalAlpha *= clamp(alpha);
    c.globalCompositeOperation = "lighter";
    polygon(c, color, [-size, 0, -1, -1, 0, -1.5 * size, 1, -1, size, 0, 1, 1, 0, size * 1.5, -1, 1]);
    c.restore();
  }
  const charts = [
    [
      [365, 95],
      [417, 122],
      [456, 98],
      [527, 110],
      [553, 83],
      [591, 119],
      [633, 76],
    ],
    [
      [350, 72],
      [405, 116],
      [481, 89],
      [528, 126],
      [594, 105],
      [614, 69],
      [682, 107],
    ],
    [
      [405, 117],
      [428, 82],
      [506, 92],
      [557, 128],
      [609, 77],
      [673, 91],
      [722, 62],
    ],
  ];
  function observatory(c, t, pan, mini) {
    const x = 1013,
      y = 93;
    const a = -0.419;
    const v = t * 1.17;
    glow(c, x, y, 63, "#cca5ff", 0.36 + 0.24 * sin(v));
    for (const angle of [v, v + PI]) {
      const sx = x + cos(angle) * 70 * cos(a) - sin(angle) * 22 * sin(a);
      const sy = y + cos(angle) * 70 * sin(a) + sin(angle) * 22 * cos(a);
      const intensity = clamp(0.64 + 0.41 * sin(angle));
      glow(c, sx, sy, 11, "#ffd88e", intensity);
      sparkle(c, sx, sy, 7, "#ffe2bc", intensity);
    }
    const path = charts[Math.floor(t / 11.9) % charts.length];
    const n = wrap(t / 11.9);
    c.save();
    c.globalAlpha = clamp(n * 7) * clamp((1 - n) * 6) * 0.76;
    for (let j = 0; j < path.length; j++) {
      const [px, py] = path[j],
        k = n * 14 - j;
      if (k < 0) break;
      if (j) {
        const [ox, oy] = path[j - 1];
        const ratio = smooth(k);
        line(c, ox, oy, ox + (px - ox) * ratio, oy + (py - oy) * ratio, "#c7c9ff9c", 1.25);
      }
      const shine = clamp(k * 3) * (0.76 + 0.23 * sin(j + t * 4));
      glow(c, px, py, 11, "#cfb4ff", shine);
      sparkle(c, px, py, 7, "#e3c4fe", shine);
    }
    c.restore();
    if (mini) return;
    const z = wrap(t / 4.7 + 0.18) * 4;
    if (z < 1) {
      const sx = 781 - 273 * z;
      const sy = 30 + 89 * z;
      const g = c.createLinearGradient(sx, sy, sx + 133, sy - 43);
      g.addColorStop(0, "#cbeaff");
      g.addColorStop(1, "#b69bff00");
      c.save();
      c.globalAlpha = 0.8 * sin(PI * z);
      polygon(c, g, [sx, sy - 1, sx + 133, sy - 43, sx, sy + 1.6]);
      glow(c, sx, sy, 14, "#aecaff", 1);
      c.restore();
    }
    stream(c, t, 950, 166, 8, -5, 49);
    stream(c, t, 1094, 172, 11, -1, 49);
    for (const x of [91, 1162]) glow(c, x, 342, 21, "#27cfff", 0.61 + 0.31 * sin(t * 2 + x));
  }
  // Convex, segmented sails catch the wind at different heights. Reflection
  // streaks follow the same waterline as the hull, which is never stretched.
  function pilot(c, t, bridge, mini) {
    const u = wrap(t / 24.6 + 0.085);
    const x = 382 + u * 593;
    const y = 310 - 7 * u + sin(t * 3.09) * 1.8;
    c.save();
    c.globalAlpha = clamp(9 * u) * clamp((1 - u) * 6) * 0.92;
    c.translate(x, y);
    for (let j = 0; j < 15; j++) {
      const f = wrap(j * 0.431 + t * 0.46);
      const dx = -33 - 73 * f;
      line(
        c,
        dx,
        4 + 12 * f + 5 * sin(j * 4),
        dx - 14 - 15 * f,
        4 + 12 * f + 5 * sin(j * 4),
        "#aad9e666",
        0.7,
      );
    }
    for (let j = 0; j < 12; j++) {
      const z = sin(t * 2 + j * 5);
      line(c, -24 + z * 7, 5 + j * 2.1, -16 + z * 9, 5 + j * 2.1, j % 2 ? "#ffd29577" : "#ff993c4a", 1.1);
    }
    c.rotate(sin(t * 2.16) * 0.055);
    polygon(c, "#0a2332", [-38, -15, -21, -13, -20, -10, 8, -9, 43, -15, 28, 0, -25, 1]);
    line(c, -34, -14, 35, -13, "#738596", 1);
    line(c, -27, -6, 27, -5, "#47556e", 1.2);
    for (let j = 0; j < 8; j++) {
      c.fillStyle = j % 3 ? "#ffc26c" : "#a78662";
      c.fillRect(-28 + j * 6, -9, 2, 1.45);
    }
    if (!mini) {
      // Raking light on the stern cabin and a line of foam at the bow.
      polygon(c, "#223344", [-31, -12, -31, -19, -16, -18, -13, -11]);
      line(c, -34, -19, -15, -18, "#6b838b", 1.38);
      for (let j = 0; j < 3; j++) line(c, j * 4 - 28, -17, j * 4 - 28, -15, "#e3a66b", 1.83);
      for (let j = 0; j < 12; j++) {
        const q = wrap(j * 0.183 + t * 0.76);
        const x = 31 - 51 * q,
          y = 1.63 + sin(43 * q + j) + sin(t * 6 + j);
        const distance = 6.1 * (1 - q);
        line(c, x, y, x + distance, y - 0.46, "#b1d4e78e", 0.93);
      }
    }
    line(c, 25, -10, 54, -24, "#253745", 1.5);
    for (let j = 0; j < 2; j++) {
      const d = j ? 18 : -14;
      const top = j ? -43 : -62;
      line(c, d, top, d, -10, "#162635", 1.9);
      line(c, d, top, 36, -12, "#152439", 0.7);
      line(c, d, top, -32, -11, "#1d3246", 0.75);
      for (let k = 0; k < (j ? 2 : 3); k++) {
        const z = top + 7 + k * 13;
        const w = (8 + k * 2) * (j ? 0.74 : 1);
        const b = 1.6 * sin(t * 3.71 + 3 * j + k * 1.36);
        line(c, d - w - 2, z, d + w + 2, z + 1, "#122939", 1.15);
        if (mini) c.fillStyle = j ? "#264057" : "#20384d";
        else {
          const sail = c.createLinearGradient(d - w, z, d + w, z + 2);
          sail.addColorStop(0, "#8aa0a7");
          sail.addColorStop(0.18, "#516f7e");
          sail.addColorStop(0.56, "#263d56");
          sail.addColorStop(0.81, "#1c3043");
          sail.addColorStop(1, "#415c69");
          c.fillStyle = sail;
        }
        c.beginPath();
        c.moveTo(d - w, z);
        c.quadraticCurveTo(d - w + 5 + b, z + 6, d - w - 1, z + 12);
        c.quadraticCurveTo(d + 3, z + 9 + b, d + w + 2, z + 13);
        c.quadraticCurveTo(d + w + 4 + b, z + 7, d + w, z + 1);
        c.closePath();
        c.fill();
        c.strokeStyle = "#60809b";
        c.lineWidth = 0.63;
        c.stroke();
        line(c, d - w + 2, z + 1, d - w + 3, z + 10, "#86a6b8a3", 1.15);
      }
      const wave = 2.4 * sin(t * 6 + j);
      polygon(c, bridge ? "#e1aa58" : "#a85951", [
        d,
        top,
        d - 6,
        top + 1,
        d - 19,
        top + wave,
        d - 14,
        top + wave + 2,
        d - 18,
        top + wave + 4,
        d - 7,
        top + 5,
        d,
        top + 4,
      ]);
    }
    glow(c, -27, -11, 8, "#ff9e23", 0.9);
    c.restore();
  }
  function channel(c, t, pan, mini, bridge, fleet) {
    const a = cos(t * 1.07);
    const x = 1040,
      y = 44;
    // Cross sections of the lens widen and fade as they sweep out to sea.
    const shaft = tile("beacon", 540, 132, (g) => {
      const tint = g.createLinearGradient(0, 0, 540, 0);
      tint.addColorStop(0, "#ffe5b9");
      tint.addColorStop(0.27, "#ffd0a0b5");
      tint.addColorStop(1, "#ffa35300");
      for (let j = 0; j < 23; j++) {
        const r = 10 + j * 2.4;
        g.globalAlpha = 0.038 * (1 - j / 30);
        polygon(g, tint, [0, 60, 540, 66 - r, 540, 66 + r, 0, 72]);
      }
    });
    c.save();
    c.globalCompositeOperation = "lighter";
    for (const sign of [-1, 1]) {
      const width = sign * a * 552;
      if (abs(width) < 10) continue;
      const depth = sin(t * 1.07) * sign;
      c.save();
      c.globalAlpha = abs(a) * 0.71 + 0.13;
      c.transform(width / 540, (66 + depth * 86) / 540, 0, 1, x, y);
      c.drawImage(shaft, 0, -66);
      c.restore();
    }
    c.restore();
    glow(c, x, y, 73 + 24 * a, "#ffbf61", 0.47 + 0.18 * cos(t * 2.13), 48);
    for (const px of [35, 351]) glow(c, px, px === 35 ? 215 : 249, 17 + sin(t * 6) * 3, "#ff9937", 0.68);
    if (fleet) fleet(c, t, mini);
    else pilot(c, t, bridge, mini);
    c.save();
    c.globalCompositeOperation = "lighter";
    for (let i = 0; i < (mini ? 18 : 80); i++) {
      const f = wrap(i * 0.162 + t * (0.49 + noise(i + 9) * 0.51));
      const px = 399 + noise(i + 1) * 532 + f * 23,
        py = 298 + noise(i + 15) * 48;
      c.globalAlpha = sin(f * PI) * (px < 572 ? 0.5 : 0.25);
      line(c, px, py, px + noise(i) * 20, py - 0.8, "#abddff", 0.5 + (i % 2));
    }
    c.restore();
  }
  const backgrounds = [forest, foundry, observatory, channel];
  function horizon(c, i, t, pan, ground, mini, bridge, fleet) {
    c.save();
    // Most horizon cards are already prefiltered and magnified at
    // stage scale. Avoid re-filtering their haze at portrait quality.
    c.imageSmoothingQuality = "low";
    c.translate(-pan, 0);
    backgrounds[i](c, t, pan, mini, bridge, fleet);
    mist(c, i, t, pan, ground, mini);
    c.restore();
  }
  // Each crossing has one painted strip below the skyline. Its own moving
  // traffic keeps to a distant deck, behind the actors and their objectives.
  const lampHue = ["#ffa851", "#ff7213", "#cca5ff", "#ffbf61"];
  function disc(c, x, y, r, color) {
    c.fillStyle = color;
    c.beginPath();
    c.arc(x, y, r, 0, TAU);
    c.fill();
  }
  function arcade(route) {
    return tile("crossing" + route, 1352, 133, (g) => {
      const mill = route === 1,
        stars = route === 2;
      const shadow = ["#0d2733", "#0c1220", "#171632"][route];
      const edge = ["#889da3", "#b0734d", "#b6afd1"][route];
      const hue = ["#dbad73", "#eb8543", "#b9b7ff"][route];
      const top = 75;
      const span = mill ? 116 : 84;
      for (let j = 0; j < 18; j++) {
        const x = span * j;
        if (stars && (j === 6 || j === 10)) continue;
        // Build-up of tapered masonry piers or riveted trestles.
        g.fillStyle = shadow;
        g.fillRect(x, top, span, 5);
        line(g, x, top, x + span, top, edge, 1.06);
        if (mill) {
          line(g, x, top, x, 134, shadow, 8);
          for (const side of [-1, 1]) {
            const q = x + span / 2;
            const end = q + span * 0.5 * side;
            line(g, q, top, end, 116, shadow, 3.29);
            line(g, q, top, end, 115, edge, 0.67);
            line(g, q, 115, end, top, shadow, 2.71);
            line(g, q, 115, end, top - 1, edge, 0.52);
            line(g, end, 96, end - 12 * side, top, shadow, 4);
            disc(g, q + span * 0.25 * side, 96, 2.7, shadow);
            disc(g, q + span * 0.25 * side, 95.41, 0.98, edge);
          }
          line(g, x, 115, x + span, 115, shadow, 3.37);
          line(g, x + span / 2, top, x + span / 2, 134, shadow, 3.69);
          line(g, x, top - 4.5, x + span, top - 4.5, shadow, 2.1);
          for (let k = 0; k < 9; k++) line(g, x + k * 13, top - 5, x + k * 13, top, shadow, 1.57);
        } else {
          g.beginPath();
          g.moveTo(x, top + 3);
          g.lineTo(x + span, top + 3);
          g.lineTo(x + span, 134);
          g.lineTo(x + span - 9, 134);
          g.quadraticCurveTo(x + span - 9, top + 16, x + span / 2, top + 9);
          g.quadraticCurveTo(x + 8, top + 16, x + 8, 134);
          g.lineTo(x, 134);
          g.fill();
          for (let i = 0; i < 6; i++) g.fillRect(x + i * 14, top - 3, 5, 4);
          for (let i = 0; i < 10; i++) {
            const k = x + noise(j * 18 + i) * 18 - 8;
            line(g, k, top + 5, k + 2, 90 + 29 * noise(i + 34), shadow, 1.24);
          }
        }
        if (j % 3 !== (stars ? 2 : 0)) continue;
        const h = (mill ? 24 : 17) + noise(437 + j) * (stars ? 23 : 16);
        g.save();
        g.translate(x, top);
        g.fillStyle = shadow;
        g.fillRect(-9, -h, 18, h);
        if (mill) {
          for (const dx of [-7, 5]) {
            g.fillRect(dx - 3, -h - 18, 6, 18);
            g.fillRect(dx - 4, -h - 18, 8, 3);
            line(g, dx + 2, -h - 14, dx + 2, -h, edge, 0.76);
          }
          for (let i = 1; i <= 4; i++) g.fillRect(-14, -i * 6, 30, 2.6);
        } else {
          polygon(g, shadow, [-14, 2 - h, -5, -h - 7, 0, -h - (stars ? 32 : 16), 6, -h - 6, 14, 2 - h]);
          g.fillRect(-11, -h, 22, 5);
          line(g, 0, -h - 21, 5, -h - 8, edge, 1);
          if (stars) {
            for (const side of [-1, 1]) {
              const dx = 13 * side;
              polygon(g, shadow, [dx - 3, 0, dx - 2, -h, dx, -h - 11, dx + 3, -h, dx + 4, 0]);
              disc(g, dx, -h - 10, 0.95, hue);
            }
          }
        }
        for (let dx = -5; dx < 7; dx += 5) {
          g.fillStyle = hue;
          g.fillRect(dx, -h + 5, 1.57, 5);
          g.fillRect(dx, -h + 13, 1.57, 2);
        }
        g.restore();
      }
      // Melt the footings into the valley mist. No hard cut line where
      // ground plane and backdrop meet at the horizon.
      g.globalCompositeOperation = "destination-in";
      const veil = g.createLinearGradient(0, 0, 0, 133);
      veil.addColorStop(0, "#fff");
      veil.addColorStop(0.52, "#fffe");
      veil.addColorStop(0.78, "#fff8");
      veil.addColorStop(1, "#fff0");
      g.fillStyle = veil;
      g.fillRect(0, 0, 1352, 133);
      const banks = g.createLinearGradient(0, 0, 1352, 0);
      banks.addColorStop(0.155, "#fff0");
      banks.addColorStop(0.31, "#ffff");
      banks.addColorStop(0.684, "#ffff");
      banks.addColorStop(0.845, "#fff0");
      g.fillStyle = banks;
      g.fillRect(0, 0, 1352, 133);
    });
  }
  function farSide(c, route, ground, t, roll) {
    c.save();
    c.translate(-76 - 0.174 * roll, ground - 136);
    c.globalAlpha = route === 2 ? 0.39 : route === 1 ? 0.34 : 0.29;
    c.drawImage(arcade(route), 196, 0, 960, 133, 196, 0, 960, 133);
    if (route === 0) {
      // Across the ravine another lantern patrol makes for the abbey.
      for (let i = 0; i < 6; i++) {
        const u = wrap(t * 0.019 + 0.38 - i * 0.021);
        const x = 214 + 903 * u,
          gait = t * 8.51 + i * 4.33;
        const y = 68.2 + noise(i + 17) * 1.1 - abs(sin(gait)) * 0.81;
        c.globalAlpha = 0.51 * smooth(5 * u) * smooth(5 * (1 - u));
        for (const sign of [-1, 1]) line(c, x, y + 1, x + sign * 3 * sin(gait), 74, "#0a2027", 1.6);
        polygon(c, "#0a2027", [x - 4, 71, x - 1.8, y - 2, x + 1, y - 3, x + 2, 71]);
        disc(c, x - 0.21, y - 3.42, 1.59, "#081c22");
        const dx = x + 4 + sin(gait) * 0.94;
        line(c, x, 69, dx, 63, "#17242c", 1.27);
        const py = y - 5 + sin(gait * 0.5);
        glow(c, dx, py, 8, lampHue[route], 0.88);
        disc(c, dx, py, 1.13, "#ffe4a0");
      }
    } else if (route === 1) {
      // The train of crucibles travels under the moving overhead cable.
      for (let i = 0; i < 4; i++) {
        const u = wrap(0.92 - t * 0.038 + i * 0.047),
          x = 214 + 903 * u;
        const h = 65 + sin(t * 15.2 + i * 1.59) * 0.32;
        const shade = 0.64 * smooth(5 * u) * smooth(5 * (1 - u));
        c.globalAlpha = shade;
        for (const d of [-10, 10]) disc(c, x + d, 72, 3.57, "#111622");
        polygon(c, "#161722", [x - 18, h - 8, x + 17, h - 8, x + 12, h + 5, x - 13, h + 5]);
        for (let j = -11; j < 14; j += 7) line(c, x + j, h - 5, x + j, h, "#9a5333", 1.37);
        glow(c, x, h - 7, 27, lampHue[route], 0.69 + 0.16 * sin(t * 8 + i), 12);
        line(c, x - 15, h - 8, x + 14, h - 8, "#ffc37a", 1.95);
        for (let j = 0; j < 4; j++) {
          const f = wrap(0.92 * t + 0.27 * j + 0.13 * i);
          c.globalAlpha = shade * (1 - f);
          disc(c, x - 8 + j * 4 + 12 * f, h - 8 - f * (9 + j * 4), 0.86, "#ffd888");
        }
      }
    } else {
      // Broken arches are carried by a line of slowly lifting stones.
      for (const center of [546, 882]) {
        for (let j = -3; j <= 3; j++) {
          const x = center + 10.4 * j,
            v = t * 1.94 + 0.83 * j;
          const y = 71.5 + sin(v) * (0.67 + 6 - abs(j) * 1.7);
          c.globalAlpha = 0.52;
          const h = 6 + noise(j + 8) * 9;
          polygon(c, "#20203d", [x - 4, y, x + 5, y - 0.5, x + 4, y + h, x - 2, y + h * 0.78, x - 4, y + 7]);
          polygon(c, "#544b74", [x - 4, y, x - 1, y, x - 2, y + h * 0.78, x - 4, y + 7]);
          line(c, x - 4, y, x + 5, y, "#b7b4ea", 1.13);
          glow(c, x, y + 4, 8, lampHue[2], 0.28 + 0.23 * sin(v + 2));
          disc(c, x, y + 3, 0.77, "#f4ebff");
        }
      }
    }
    c.restore();
  }
  // Four cast-bronze wayside lights on one small, shared sheet. The glass
  // shade, etched rim and wrought foot stay sharp at the follow-camera zoom.
  function stations() {
    return tile("wayside", 896, 364, (g) => {
      g.scale(2, 2);
      g.translate(56, 171);
      const brass = (x, w) => {
        const grad = g.createLinearGradient(x, 0, x + w, 0);
        ["#1d171a", "#69462e", "#3c2b26", "#ce9556", "#ffe9a3", "#705039", "#19121a"].forEach((c, j) =>
          grad.addColorStop(j / 6, c),
        );
        return grad;
      };
      function trim(y, w, h) {
        g.fillStyle = "#130f16";
        g.fillRect(-w - 1, y - 1, w * 2 + 2, h + 2);
        g.fillStyle = brass(-w, w * 2);
        g.fillRect(-w, y, w * 2, h);
        line(g, -w, y + 0.58, w, y + 0.58, "#eac27f9a", 0.87);
        for (let j = -1; j < 2; j++) {
          const x = w * 0.72 * j;
          disc(g, x, y + h * 0.55, 1.09, "#261c1b");
          disc(g, x + 0.21, y + h * 0.43, 0.48, "#ffce72");
        }
      }
      for (let i = 0; i < 4; i++) {
        const tint = lampHue[i];
        const stone = ["#343737", "#403638", "#3b3a52", "#3c3233"][i];
        const metal = brass(-15, 30);
        const base = g.createLinearGradient(-19, 0, 21, 0);
        base.addColorStop(0, "#0e121d");
        base.addColorStop(0.59, stone);
        base.addColorStop(0.64, "#15131a");
        base.addColorStop(1, "#423734");
        polygon(g, "#11101d", [-30, 5, -26, -12, -18, -18, -9, -79, 9, -79, 18, -18, 26, -12, 30, 5]);
        polygon(g, base, [-28, 3, -22, -12, -15, -16, -12, -79, 10, -79, 14, -16, 24, -12, 28, 3]);
        for (let j = 0; j < 290; j++) {
          const x = 22 * noise(j * 3 + 2) - 11,
            y = 77 * noise(j * 7 + 37) - 76;
          line(g, x, y, x + 0.52, y + 2.51, j % 2 ? "#0d0d187a" : "#dabe9e33", 0.53);
        }
        for (const side of [-1, 1]) {
          line(g, side * 8, -66, side * 12, -18, "#110d14", 2.32);
          line(g, side * 9, -66, side * 13, -18, "#d2bf9f76", 0.88);
        }
        trim(-15, 22, 4);
        trim(-6, 27, 4);
        trim(-71, 15, 4);
        polygon(g, metal, [-13, -84, 13, -84, 8, -71, -8, -71]);
        trim(-85, 18, 5);
        if (i === 0) {
          // Antlers cradle the amber lantern. Moss softens the cut edges.
          for (const side of [-1, 1]) {
            g.save();
            g.scale(side, 1);
            for (const width of [4.32, 2]) {
              g.strokeStyle = width === 2 ? "#b5834f" : "#221918";
              g.lineWidth = width;
              g.beginPath();
              g.moveTo(0, -73);
              g.bezierCurveTo(17, -83, 45, -103, 33, -132);
              g.stroke();
            }
            for (let j = 0; j < 3; j++) {
              const x = 18 + j * 8,
                y = -87 - j * 11;
              polygon(g, brass(x - 8, 11), [
                x - 2,
                y + 3,
                x - 7,
                y - 9,
                x - 5,
                y - 20,
                x - 2,
                y - 9,
                x + 1,
                y,
              ]);
              polygon(g, "#cb9e5f", [x, y, x - 6, y - 9, x - 4, y - 4]);
            }
            for (let j = 0; j < 41; j++) {
              const x = 10 + noise(45 + j) * 16,
                y = noise(21 * j + 0.31) * 14 - 20;
              polygon(g, j % 3 ? "#344733" : "#7a8350", [x, y, x + 3, y - 4, x + 6, y - 5, x + 5, y - 2]);
            }
            g.restore();
          }
        }
        if (i === 1) {
          // Narrow slits along the barrel glow from the furnace below.
          for (let j = 0; j < 5; j++) {
            trim(-25 - 8 * j, 12, 3.8);
            line(g, -6, -26.73 - 8 * j, 5, -26.73 - 8 * j, "#fe6a23", 1.04);
          }
          for (const side of [-1, 1]) {
            line(g, side * 19, -84, side * 19, -125, "#131216", 5);
            line(g, side * 20, -82, side * 20, -126, "#9e6644", 1.22);
            polygon(g, metal, [side * 15, -125, side * 17, -141, side * 21, -136, side * 21, -122]);
          }
        }
        if (i === 2) {
          for (const r of [24, 31]) {
            g.strokeStyle = r === 31 ? "#92654a" : "#f1ca8b";
            g.lineWidth = 1.63;
            g.beginPath();
            g.arc(0, -102, r, 0, TAU);
            g.stroke();
          }
          for (let j = 0; j < 24; j++) {
            const a = (j * TAU) / 24;
            line(
              g,
              cos(a) * 27,
              -102 + sin(a) * 27,
              cos(a) * (j % 3 ? 31 : 36),
              -102 + sin(a) * (j % 3 ? 31 : 36),
              "#dbb16e",
              1.55,
            );
          }
          polygon(g, metal, [-9, -41, 0, -56, 9, -41, 0, -29]);
          polygon(g, "#7586b2", [-4, -41, 0, -50, 4, -41, 0, -34]);
        }
        if (i === 3) {
          for (let j = 0; j < 13; j++) {
            const y = -34 + j * 1.48;
            line(g, -19, y + 5, 18, y - 7, j % 3 ? "#805638" : "#382820", 2.36);
            line(g, -19, y + 4, 18, y - 8, "#d5b07292", 0.56);
          }
          for (const side of [-1, 1]) {
            line(g, side * 19, -71, side * 11, -41, "#211a20", 4);
            line(g, side * 19, -71, side * 11, -41, "#bda372", 1.32);
            polygon(g, metal, [side * 11, -31, side * 21, -52, side * 28, -54, side * 24, -40]);
          }
        }
        // Seeded scratches and a crisp internal wick give the little panes
        // enough structure to hold up when the camera crosses the post.
        const glass = g.createRadialGradient(2, -101, 1, 0, -101, 21);
        glass.addColorStop(0, "#fff9de");
        glass.addColorStop(0.59, tint);
        glass.addColorStop(1, "#331d26");
        polygon(g, glass, [-14, -117, 14, -117, 10, -85, -10, -85]);
        for (let j = -2; j < 3; j++) {
          line(g, j * 6.8, -118, j * 5, -84, "#22181e", j ? 1.71 : 1.28);
          line(g, j * 6.8 + 0.63, -118, j * 5 + 0.63, -84, "#ffdd9573", 0.49);
        }
        line(g, -12, -94, 12, -94, "#361d1f", 1.03);
        trim(-120, 16, 4);
        polygon(g, metal, [-18, -120, -6, -131, 0, -141, 6, -131, 18, -120]);
        disc(g, 0, -140, 3.51, "#c9a15f");
        disc(g, 1, -141, 1.33, "#fff5b9");
        g.translate(112, 0);
      }
    });
  }
  function roadside(c, route, y, weather, travel, feedback) {
    const t = feedback ? weather : 0;
    const roll = feedback ? travel : 0;
    c.save();
    c.imageSmoothingQuality = "low";
    if (route < 3) farSide(c, route, y, t, roll);
    const x = (route === 0 || route === 1 ? 61 : 39) - roll * 0.204;
    c.translate(x, y - 8);
    c.scale(0.78, 0.78);
    const hue = lampHue[route];
    c.globalAlpha = 0.43;
    c.fillStyle = "#100e1a";
    c.beginPath();
    c.ellipse(-7, 3, 42, 5.1, 0, 0, TAU);
    c.fill();
    c.globalAlpha = 0.85;
    c.drawImage(stations(), route * 224, 0, 224, 364, -56, -171, 112, 182);
    c.globalAlpha = 1;
    const pulse = 0.76 + 0.117 * sin(t * 9) + 0.09 * sin(t * 21.3);
    glow(c, 0, -102, 48, hue, pulse * 0.59, 62);
    glow(c, 0, -102, 14, hue, pulse * 0.29, 19);
    glow(c, 0, 3, 81, hue, 0.32 * pulse, 8);
    if (route === 2) {
      // A tiny, inclined orrery. The two satellites cross in front of
      // the candle at different phases, never moving the stationary rim.
      c.translate(0, -102);
      c.rotate(-0.47);
      c.strokeStyle = "#e6c383";
      c.lineWidth = 1.21;
      c.beginPath();
      c.ellipse(0, 0, 39, 12, 0, 0, TAU);
      c.stroke();
      for (let i = 0; i < 2; i++) {
        const angle = t * 1.72 + i * PI,
          dx = 39 * cos(angle),
          dy = 12 * sin(angle);
        disc(c, dx, dy, 3.67, "#d79a65");
        disc(c, dx + 0.69, dy - 1, 2.26, "#ffeeb2");
        glow(c, dx, dy, 14, hue, 0.76);
      }
    } else if (route === 1) {
      const steam = wrap(t * 0.39);
      for (let j = 0; j < 7; j++) {
        const u = wrap(steam + j * 0.16);
        const x = sin(4.71 * u + j) * 9 - 9 * u;
        const px = x + 13 + 8 * u,
          z = -124 - 38 * u;
        glow(c, px, z, 3 + 9 * u, "#ff7213", 0.18 * sin(PI * u));
        disc(c, px, z, 0.69, "#cf9851");
      }
    }
    c.restore();
  }
  // A wind-driven shower ends at the actual paving line. Each near drop
  // has one analytic flight, then an expanding ripple at that same x.
  function squall(c, t, pan, deck) {
    c.save();
    c.globalCompositeOperation = "lighter";
    const wind = 0.31 + 0.048 * sin(t * 0.87);
    for (let i = 0; i < 39; i++) {
      const u = wrap(noise(i + 81) + t * (1.12 + 0.32 * noise(i + 22)));
      const x = noise(i + 194) * 1290 - 1.55 * pan;
      const y = deck - 3 + noise(i + 31) * 5;
      if (u < 0.76) {
        const y0 = (u / 0.76) * y;
        const x0 = x + wind * (y - y0);
        const len = 7 + noise(102 + i) * 11;
        c.globalAlpha = 0.12 + 0.175 * noise(i + 42);
        line(c, x0, y0, x0 + len * wind, y0 - len, "#a6d8fb", 0.83);
      } else {
        const a = (u - 0.76) / 0.24;
        c.globalAlpha = 0.44 * (1 - a);
        c.beginPath();
        c.strokeStyle = "#7ccbe3";
        c.lineWidth = 0.71;
        c.ellipse(x, y, 2.1 + 9.6 * a, 0.7 + a * 0.93, 0, 0.22, PI - 0.31);
        c.stroke();
        disc(c, x - 2 * a, y - 7 * a * (1 - a), 0.86, "#bddeff");
      }
    }
    // A single, distant fork between the clouds, with a long soft fade.
    // Never flash the full plate or repeat the discharge on a hit.
    const interval = (t + 2.19) / 19;
    const progress = wrap(interval) * 16;
    if (progress < 1) {
      const seed = Math.floor(interval);
      const x = 476 + noise(17.41 + seed) * 143 - pan;
      const v = smooth(progress * 4) * (1 - smooth(progress));
      c.globalAlpha = v * 0.49;
      glow(c, x, 111, 117, "#cfb4ff", 0.38, 77);
      const frost = c.createLinearGradient(0, 49, 0, 186);
      frost.addColorStop(0, "#91a2ff00");
      frost.addColorStop(0.26, "#ebf0ff");
      frost.addColorStop(0.63, "#bbdcff9b");
      frost.addColorStop(1, "#8eaffe00");
      c.lineJoin = "round";
      c.strokeStyle = frost;
      c.beginPath();
      c.moveTo(x, 38);
      let px = x,
        py = 38;
      for (let j = 0; j < 44; j++) {
        const dx = 12.7 * noise(59 + seed * 44 + j) - 5.31;
        const dy = 1.2 + noise(j + 91) * 5.24;
        c.lineTo(px + dx * 0.57 + 4 * noise(31.4 + j) - 2, py + dy * 0.48);
        px += dx;
        py += dy;
        c.lineTo(px, py);
        if (j % 10 === 7) {
          let dx = px,
            dy = py;
          for (let k = 0; k < 11; k++) {
            dx += (j % 20 === 7 ? 1 : -1) * (noise(176 + seed + j + k) - 0.16) * 9;
            dy += 0.2 + noise(362 + j + k) * 4;
            c.lineTo(dx, dy);
          }
          c.moveTo(px, py);
        }
      }
      for (const [width, light] of [
        [14, 0.061],
        [5, 0.16],
        [0.94, 0.93],
      ]) {
        c.globalAlpha = v * light;
        c.lineWidth = width;
        c.stroke();
      }
    }
    c.restore();
  }
  const dustTint = ["#5fedff", "#ff7213", "#cfb4ff", "#27cfff"];
  function shafts(c, route) {
    // Break one soft shaft into several bands of light passing through
    // cloud, anchored to the moon or skylight in the landscape plate.
    const wash = tile("fanLight", 274, 221, (g) => {
      const veil = g.createLinearGradient(0, 0, 0, 221);
      veil.addColorStop(0, "#e9f9ff06");
      veil.addColorStop(0.28, "#bedfff32");
      veil.addColorStop(0.71, "#abd9fe1c");
      veil.addColorStop(1, "#f1feff00");
      for (let j = 0; j < 54; j++) {
        const x = 17 + noise(j + 341) * 190;
        polygon(g, veil, [177 + x * 0.38, 0, 183 + x * 0.39, 0, x + 32, 221, x - 9, 221]);
      }
    });
    const x = [354, 575, 1042, 389][route];
    const y = [67, 10, 86, 64][route];
    c.save();
    c.translate(x, y);
    c.globalCompositeOperation = "lighter";
    c.globalAlpha = route === 1 ? 0.088 : 0.142;
    c.drawImage(wash, -382, -7, 484, 325);
    c.restore();
  }

  // No mutable particles: the same tick and lens must also agree when
  // seeking backwards in a battle report. The miniature uses one fine
  // batch of point lights and skips the moving motes at the lens.
  function air(c, route, t, pan, mini, feedback, ground) {
    if (!feedback) return;
    const hue = dustTint[route];
    c.save();
    c.imageSmoothingQuality = "low";
    if (!mini && route === 3) squall(c, t, pan, ground);
    c.globalCompositeOperation = "lighter";
    c.fillStyle = hue;
    const n = mini ? 17 : route === 1 ? 31 : 24;
    for (let i = 0; i < n; i++) {
      const speed = 0.51 + ((i * 67) % 120) * 0.008;
      const u = t * speed;
      const q = wrap(noise(47 * i + 13) + u * (route === 1 ? 0.166 : 0.074));
      const shimmer = 0.53 + 0.47 * sin(u * 2.46 + i);
      const radius = 0.39 + (mini ? 1.17 : 1.04) * shimmer;
      const lift = route === 1 ? 357 - q * 299 : route === 3 ? 293 + 58 * q : 63 + 313 * q;
      const x = wrap(i * 0.347 + u * 0.008) * 1260 - 4 - pan + 15 * cos(u + i);
      const y = lift + sin(i * 4 + u * 1.63) * 13;
      const alpha = (0.17 + 0.48 * shimmer) * sin(q * PI);
      c.globalAlpha = alpha;
      if (mini) c.fillRect(x, y, radius * 1.71, radius * 1.51);
      else if (route === 1) {
        line(c, x, y, x - 0.84 * sin(u * 4), y + 3.1 + 2.4 * shimmer, "#d25a20", radius);
        disc(c, x, y, radius * 0.73, "#ffcf7a");
        if (i % 4 === 1) glow(c, x, y, 6.4, hue, 0.67, 10);
      } else if (route === 2) {
        if (i % 3) disc(c, x, y, radius, "#bab6ff");
        else {
          glow(c, x, y, 13, hue, 0.69);
          sparkle(c, x, y, 1.91 + 1.48 * shimmer, "#f5e8ff", 0.91);
        }
      } else if (route === 0) {
        const moth = i % 3 === 0;
        glow(c, x, y, moth ? 12 : 6, hue, moth ? 0.41 : 0.29);
        if (moth) {
          const flap = 0.24 + 1.71 * abs(sin(t * 12.6 + i));
          polygon(c, "#adf5f5", [
            x,
            y,
            x - 3,
            y - flap,
            x - 1.8,
            y + 0.57,
            x,
            y,
            x + 2,
            y + 0.87,
            x + 3,
            y - 1.21 * flap,
          ]);
        }
        disc(c, x, y, radius * 0.81, "#eeffe5");
      } else {
        line(c, x, y, x + 2.94 + shimmer * 6, y - 0.37, "#b0e5fd", 0.56);
      }
    }
    c.restore();
  }

  // A brass relay post appears only for a scheduled detour. Its cloth
  // tokens read left-to-right in the same order as the barracks rack.
  // Cache the carpentry and embroidery. Only wind, lamp and courier move.
  const mast = () =>
    tile("relay", 390, 552, (g) => {
      g.scale(2, 2);
      g.translate(146, 254);
      const dark = "#141c23",
        edge = "#b68351",
        gold = "#ecc58a",
        iron = "#39424a";
      const box = (paint, x, y, w, h) => {
        g.fillStyle = paint;
        g.fillRect(x, y, w, h);
      };
      const post = (x, y, w, h) => {
        box(dark, x - w / 2, y, w, h);
        box("#574331", x - w * 0.34, y, w * 0.64, h);
        box("#846043", x - w * 0.31, y, w * 0.21, h);
        box("#311f1c", x + w * 0.09, y, w * 0.16, h);
        box("#e0aa67", x - w * 0.37, y, 1.2, h);
      };
      post(0, -230, 17, 235);
      // Splayed feet, brackets and a brass hood over the glass.
      for (const sign of [-1, 1]) {
        line(g, 3 * sign, -62, 21 * sign, 2, dark, 9);
        line(g, 4 * sign, -62, 22 * sign, 2, edge, 1.7);
      }
      for (const [y, w] of [
        [-170, 22],
        [-125, 21],
        [-90, 24],
        [-60, 25],
        [-29, 28],
        [-7, 37],
        [0, 54],
      ]) {
        box(dark, -w / 2, y, w, 8);
        box(iron, -w / 2 + 1, y + 1, w - 2, 5);
        box(gold, -w / 2, y + 1, w, 1.3);
        box("#deb76b", -4, y + 3, 3, 2);
      }
      line(g, -5, -138, -88, -185, dark, 8);
      line(g, -5, -139, -88, -186, "#815d3b", 3);
      line(g, -5, -141, -89, -188, gold, 1);
      box(dark, -133, -194, 151, 12);
      box("#8d6843", -131, -192, 147, 5);
      line(g, -134, -193, 17, -193, gold, 1.7);
      for (const x of [-128, -93, -48, 0, 13]) {
        box(iron, x - 2, -196, 5, 16);
        box(edge, x - 1, -195, 2, 13);
      }
      for (const [x, w] of [
        [-124, 8],
        [0, 21],
      ]) {
        box(dark, x - w * 0.57, -222, w * 1.14, 31);
        box(iron, x - w * 0.54, -218, w * 1.08, 22);
        for (const y of [-220, -201, -196]) box(edge, x - w * 0.7, y, w * 1.4, 2.4);
        polygon(g, "#183343", [x - w, -221, x, -225 - w * 0.71, x + w, -221]);
        polygon(g, "#4c8c84", [x - w, -221, x, -225 - w * 0.71, x - w * 0.24, -221]);
        line(g, x - w, -221, x + w, -221, gold, 1.85);
        line(g, x, -224 - w * 0.7, x, -229 - w * 0.7, edge, 3);
      }
      // A hinged destination pointer.
      polygon(g, dark, [-24, -124, 25, -124, 41, -111, 25, -98, -24, -98]);
      polygon(g, edge, [-22, -122, 24, -122, 38, -111, 24, -100, -22, -100]);
      polygon(g, "#162c34", [-20, -120, 23, -120, 35, -111, 23, -102, -20, -102]);
      line(g, -10, -111, 23, -111, gold, 2);
      line(g, 14, -117, 24, -111, gold, 2.25);
      line(g, 14, -105, 24, -111, gold, 2.25);
    });
  function ribbon(Q, i) {
    return tile("course-" + i, 80, 144, (g) => {
      g.scale(2, 2);
      g.translate(20, 0);
      const fabric = ["#175037", "#883424", "#493371", "#124962"][i];
      polygon(g, "#100f1e", [-19, 6, 19, 6, 19, 71, 0, 58, -19, 71]);
      polygon(g, Q.colors[i], [-17, 7, 17, 7, 17, 68, 0, 56, -17, 68]);
      polygon(g, fabric, [-15, 7, 15, 7, 15, 64, 0, 53, -15, 64]);
      polygon(g, "#ffe59622", [-14, 7, -9, 7, -7, 57, -14, 63]);
      for (const x of [-11, 11]) line(g, x, 1, x, 11, "#bd965e", 3.5);
      line(g, -16, 12, 16, 12, "#ecb878", 3);
      g.translate(0, 32);
      g.scale(11.5, -13);
      for (const face of Q.seals[i]) polygon(g, "#ffebaf", face);
    });
  }
  function tern(c, x, y, u, flap, from, mini) {
    const ivory = "#fef5de",
      ink = "#202c42",
      blue = "#819aaf",
      gold = "#efb75d";
    const mix = (a, b) => a + (b - a) * u;
    function done(color, edge = ink, width = 1.18) {
      c.closePath();
      c.fillStyle = color;
      c.fill();
      if (edge) {
        c.lineWidth = width;
        c.strokeStyle = edge;
        c.stroke();
      }
    }
    function spot(x, y, rx, ry, color) {
      c.fillStyle = color;
      c.beginPath();
      c.ellipse(x, y, rx, ry, 0, 0, TAU);
      c.fill();
    }
    function wing(far) {
      // One articulated wrist carries six separate primaries. Projection
      // foreshortens the far wing as both shoulders settle on the sill.
      const beat = sin(TAU * flap + (far ? 0.17 : 0)),
        lift = 1 - u;
      const ex = mix(far ? 6 : -18, -14),
        ey = mix((far ? -19 : -12) + 15 * beat, -6.5);
      const tx = mix(far ? 11 : -55, -32),
        ty = mix((far ? -26 : -13) + 34 * beat, -1);
      const end = [-14, 4];
      const feather = (j) => {
        const f = j / 6;
        const arc = sin(PI * f);
        return [
          tx + (end[0] - tx) * f - (far ? 12 : 6) * arc * lift,
          ty + (end[1] - ty) * f + arc * (far ? 2 : 8),
        ];
      };
      const layer = () => {
        c.beginPath();
        c.moveTo(8, -2);
        c.bezierCurveTo(5, -6, ex + 7, ey - 3, ex, ey - 3);
        c.quadraticCurveTo((ex + tx) * 0.5, (ey + ty) * 0.5 - 4, tx, ty);
        for (let j = 1; j <= 6; j++) {
          const [qx, qy] = feather(j);
          const [px, py] = feather(j - 1);
          const d = j <= 3 ? 1.65 : 0.8;
          c.quadraticCurveTo((px + qx) * 0.5 - 1, (py + qy) * 0.5 + d, qx, qy);
          if (j < 6) c.lineTo(qx + 0.56 * (ex - qx) * 0.19, qy + 0.21 * (ey - qy));
        }
        c.quadraticCurveTo(0, 8, 8, -2);
      };
      let coat = far ? "#667d93" : ivory;
      if (!mini) {
        const wash = c.createLinearGradient(tx, ty, 5, 2);
        wash.addColorStop(0, far ? "#344357" : "#384459");
        wash.addColorStop(0.25, far ? "#7189a7" : "#b0c3ca");
        wash.addColorStop(0.68, far ? "#b6c4d4" : "#fef0c9");
        wash.addColorStop(1, far ? "#7188a4" : "#a0afbd");
        coat = wash;
      }
      layer();
      done(coat);
      if (far || mini) return;
      c.save();
      c.clip();
      for (let j = 1; j <= 6; j++) {
        const [px, py] = feather(j - 1),
          [qx, qy] = feather(j);
        const sx = ex * 0.53 - 2,
          sy = ey * 0.68;
        polygon(c, j <= 3 ? ink : "#c2c7c6", [sx, sy, px - 1, py + 1.4, qx, qy + 2]);
        line(c, sx, sy, qx, qy, blue, 0.71);
      }
      c.beginPath();
      c.moveTo(7, -3);
      c.quadraticCurveTo(ex - 2, ey - 1, ex * 0.32 + tx * 0.68, ey * 0.34 + ty * 0.66);
      c.quadraticCurveTo(ex + 5, ey + 5, -12, 4);
      c.quadraticCurveTo(-3, 8, 7, -3);
      done("#adbfd0", null);
      line(c, ex, ey, 1, 0, "#d7e0e6", 2.4);
      for (let j = 0; j < 6; j++) {
        const f = j / 8,
          rx = ex + (tx - ex) * f,
          ry = ey + (ty - ey) * f;
        line(c, rx, ry, rx + 3.4, ry + 2.3 + (j % 2), "#fbf4dc9e", 0.83);
      }
      c.restore();
    }
    c.save();
    c.translate(x, y);
    c.lineJoin = "round";
    c.lineCap = "round";
    wing(true);
    // The feet fold back on takeoff and lower over the brass crossbar.
    for (const sign of [-1, 1]) {
      const px = sign * 5;
      const ankle = mix(px - 7, px),
        heel = mix(10, 19);
      line(c, px, 5, ankle, heel, gold, 1.52);
      line(c, ankle, heel, ankle + 3, heel + 0.8, gold, 1.24);
    }
    // Forked tail and breast.
    c.beginPath();
    c.moveTo(-13, 6);
    c.quadraticCurveTo(-34, 2, -48, mix(-7, 1));
    c.quadraticCurveTo(-42, 5, -30, 7);
    c.quadraticCurveTo(-33, 9, -46, mix(15, 11));
    c.quadraticCurveTo(-34, 15, -12, 9);
    done(ivory);
    line(c, -36, 10, -21, 6, blue, 1.45);
    c.beginPath();
    c.moveTo(-28, 6);
    c.bezierCurveTo(-21, 2, -12, -4, 2, -6);
    c.bezierCurveTo(7, -7, 6, -14, 15, -14);
    c.bezierCurveTo(24, -14, 27, -6, 21, -2);
    c.bezierCurveTo(16, 2, 12, 14, 1, 12);
    c.bezierCurveTo(-11, 11, -23, 7, -28, 6);
    done(ivory);
    c.beginPath();
    c.moveTo(-27, 6);
    c.quadraticCurveTo(-8, 1, 4, 8);
    c.quadraticCurveTo(9, 10, 16, 4);
    c.quadraticCurveTo(8, 19, -27, 6);
    done("#9daec0", null);
    c.beginPath();
    c.moveTo(2, -6);
    c.quadraticCurveTo(12, -21, 22, -9);
    c.quadraticCurveTo(12, -13, 7, -4);
    done(ink, null);
    spot(17, -7.3, 2.06, 2.29, ink);
    spot(17.6, -8, 0.68, 0.63, "white");
    polygon(c, "#814523", [21, -7, 38, -4, 23, -1]);
    polygon(c, gold, [21, -7, 37, -4, 23, -3]);
    wing(false);
    // Brass-ended letter tube. Its wax seal carries the previous route.
    line(c, 26, -3, 25, 10, "#e4aa59", 1.31);
    c.save();
    c.translate(25, 11);
    c.rotate(0.13 + 0.29 * sin(flap * TAU) * (1 - u));
    c.fillStyle = ink;
    c.fillRect(-13, -4.8, 26, 9.6);
    c.fillStyle = "#eed49a";
    c.fillRect(-12, -3.7, 24, 7.4);
    c.fillStyle = ivory;
    c.fillRect(-12, -2.9, 23, 2.24);
    for (const end of [-11, 11]) line(c, end, -4, end, 4, "#98522a", 2.13);
    c.fillStyle = "#733027";
    c.fillRect(-3, -4, 6, 9);
    spot(0, 1, 4.63, 4.81, "#5b2825");
    spot(0, 1, 3.17, 3.19, from);
    spot(1, 0.2, 0.98, 0.83, "#fff3d1");
    c.restore();
    c.restore();
  }
  function relay(c, signal, pan, y, t, k, paused, mini, feedback) {
    const { Q, trail, post, route, leaving } = signal;
    const x = 1164 - pan * 0.29;
    const lamp = paused ? "#c1cbd5" : Q.colors[route];
    const arrival = post ? clamp(1 - (k - 0.51) / 0.15) : 0;
    if (!trail && !arrival) return;
    c.save();
    c.translate(x, y - 7);
    c.globalAlpha *= trail ? 0.85 : arrival * 0.85;
    c.save();
    c.scale(0.83, 1.074);
    c.drawImage(mast(), -146, -254, 195, 276);
    for (let j = 0; j < trail.length; j++) {
      const i = Number(trail[j]),
        sx = -28 - 38 * (trail.length - 1 - j);
      c.save();
      c.translate(sx, -188);
      c.rotate(0.06 + 0.067 * sin(4 * t + j * 0.89));
      c.scale(1, trail.length === 3 ? 0.73 : 0.84);
      c.drawImage(ribbon(Q, i), -20, 0, 40, 72);
      if (j === trail.length - 1) line(c, -15, 50, 15, 50, "#ffd181", 3);
      if (!j && leaving) glow(c, 0, 30, 37, Q.colors[i], 0.29 + 0.12 * sin(6 * t));
      c.restore();
    }
    c.fillStyle = lamp;
    c.fillRect(-8, -217, 16, 16);
    c.fillRect(-126, -217, 4, 17);
    const pulse = paused ? 0 : 0.5 + 0.08 * sin(4.7 * t) + 0.21 * arrival;
    glow(c, 0, -209, 41, lamp, pulse);
    glow(c, -124, -209, 24, lamp, pulse * 0.8);
    for (const mark of [-4, 4]) line(c, mark, -218, mark, -201, "#694526", 1.4);
    c.restore();
    if (post && arrival) {
      const p = clamp(k / 0.267),
        exit = smooth((k - 0.46) / 0.114);
      const landing = smooth((p - 0.84) / 0.16) * (1 - exit);
      const u = 0.34 * p + 0.66 * smooth(p);
      const sx = -(x - 53) * (1 - u) - 50 + exit * 239;
      const sy = -228 - 5 * sin(u * PI) - 52 * exit + sin(k * 55) * 3 * (1 - landing);
      const from = Q.colors[post.from];
      c.save();
      c.globalAlpha *= arrival;
      if (!mini && feedback > 0) glow(c, sx + 24, sy + 10, 27, from, 0.38);
      tern(c, sx, sy, landing, 5.7 * p + 1.5 * exit, from, mini);
      c.restore();
    }
    c.restore();
  }
  function branch(petals, mirror) {
    return tile("branches" + petals + mirror, 390, 173, (g) => {
      const tint = petals ? "#903eab" : "#6aaa7c";
      for (let j = 0; j < 15; j++) {
        const x = 8 + noise(j * 11 + mirror) * 314;
        const h = (0.4 + noise(j * 5) * 0.64) * (1 - x / 398) * 173;
        const d = 13 + noise(j + 1) * 53;
        g.strokeStyle = petals ? "#151327" : "#061921";
        g.lineWidth = 1.5 + noise(d + j) * 6;
        g.beginPath();
        g.moveTo(x, 178);
        g.quadraticCurveTo(x - 11, 172 - h * 0.65, x + d, 172 - h);
        g.stroke();
        for (let k = 0; k < 18; k++) {
          const u = noise(j * 51 + k);
          const px = x - 22 * u * (1 - u) + d * u * u;
          const py = 172 - h * (1.3 * u * (1 - u) + u * u);
          const w = 8 + noise(j + k * 4) * 15;
          g.save();
          g.translate(px, py);
          g.rotate(-0.45 + noise(j + k) * 0.69);
          g.scale(k % 2 ? 1 : -1, 1);
          const light = noise(j * 101 + k * 5);
          g.fillStyle = petals
            ? light > 0.81
              ? "#442653"
              : "#1c172e"
            : light > 0.81
              ? "#0f3336"
              : "#061a24";
          g.beginPath();
          g.moveTo(0, 0);
          g.quadraticCurveTo(w * 0.5, -w * 0.48, w, -w * 0.28);
          g.quadraticCurveTo(w * 0.59, w * 0.31, 0, 0);
          g.fill();
          if (light > 0.36) {
            g.globalAlpha = 0.23 + light * 0.32;
            line(g, 3, -2, w - 1, -w * 0.25, tint, 0.9);
          }
          if (petals && u > 0.67) {
            g.translate(4, 0);
            for (let f = 0; f < 5; f++) {
              g.rotate(TAU / 5);
              g.beginPath();
              g.ellipse(4, 1, 5, 2.8, 0, 0, TAU);
              g.fillStyle = light > 0.67 ? "#8557ac" : "#3b2e60";
              g.fill();
            }
            g.fillStyle = "#d2a782";
            g.fillRect(-0.7, -0.7, 1.6, 1.6);
          }
          g.restore();
        }
      }
    });
  }
  function leaves(c, t, pan, petals) {
    const shiver = 2 * sin(t * 1.86);
    c.save();
    c.drawImage(branch(petals, 0), -56 - pan * 3.2 + shiver, 372 + shiver, 301, 129);
    c.translate(1366 - pan * 3.2, 368);
    c.scale(-1, 1);
    c.drawImage(branch(petals, 1), -shiver, 3, 303, 140);
    c.restore();
    for (let j = 0; j < (petals ? 23 : 15); j++) {
      const f = wrap(noise(j + 3) + t * (0.128 + 0.051 * noise(j + 1)));
      const x = wrap(noise(21 * j + 7) + f * 0.31) * 1320 + 23 * cos(f * 17 + j) - pan * 2.5;
      const y = -20 + 534 * f + sin(f * 29 + j) * 10;
      const size = 2.5 + noise(j + 7) * 5;
      c.save();
      c.translate(x, y);
      c.rotate(t * 2 + j * 2.14);
      c.scale(1, 0.48 + 0.34 * sin(t * 3 + j));
      c.globalAlpha = 0.33 + noise(j + 9) * 0.4;
      c.beginPath();
      c.moveTo(-size, 0);
      c.bezierCurveTo(-size * 0.33, -size, size * 0.62, -size, size, 0);
      c.bezierCurveTo(size * 0.41, size * 0.88, -size * 0.19, size, -size, 0);
      c.fillStyle = petals ? "#ce98e9" : "#70a43c";
      c.fill();
      line(c, -size, 0, size * 0.54, -0.25, petals ? "#efd6ff" : "#c4de72", 0.82);
      c.restore();
    }
  }
  function chains(c, t, pan) {
    const chain = tile("chain", 207, 260, (g) => {
      for (let j = 0; j < 16; j++) {
        g.save();
        g.translate(36 + j * 5.7, 7 + j * 17);
        g.rotate(-0.32);
        const w = j % 2 === 0 ? 16 : 5;
        const iron = g.createLinearGradient(-10, -2, 10, 2);
        for (const [stop, v] of [
          [0, "#070d11"],
          [0.15, "#6d5141"],
          [0.27, "#171b1d"],
          [0.63, "#100f15"],
          [0.81, "#2f363c"],
          [1, "#111318"],
        ])
          iron.addColorStop(stop, v);
        g.beginPath();
        g.roundRect(-w / 2, -13, w, 26, w / 2);
        g.strokeStyle = "#060a11";
        g.lineWidth = 7.8;
        g.stroke();
        g.strokeStyle = iron;
        g.lineWidth = 5.9;
        g.stroke();
        g.beginPath();
        g.arc(0, -13 + w / 2, w / 2 + 1.3, PI + 0.24, TAU - 0.83);
        g.strokeStyle = j % 2 ? "#875233" : "#a26035";
        g.lineWidth = 0.91;
        g.stroke();
        for (let i = 0; i < 10; i++) {
          const x = ((i % 2 === 0 ? -1 : 1) * w) / 2 + noise(i * 7 + j) * 3 - 1.5;
          const y = noise(j * i + 6) * 15 - 7.5;
          line(g, x, y, x + 0.2, y - 1.4, i % 3 ? "#08091177" : "#c3a68881", 0.6);
        }
        g.restore();
      }
    });
    c.save();
    c.translate(-105 - pan * 2.6, 285 + 4 * sin(t * 3.2));
    c.rotate(-0.22);
    c.drawImage(chain, 0, 0);
    c.restore();
    c.save();
    c.translate(1330 - pan * 2, 180 + 9 * sin(t * 1.67));
    c.scale(-1, 1);
    c.rotate(-0.215);
    c.drawImage(chain, 0, 0, 251, 345);
    c.restore();
  }
  function breakers(c, t, pan) {
    // Off-axis wave trains meet at the ends of the seawall. Foam bends
    // and breaks on the steep slopes rather than tracing one solid line.
    const bank = (x) => 1 - clamp(Math.min(x, 1200 - x) / 254);
    const ridge = (x, layer) => {
      const p = x + t * (layer ? 29 : -42);
      const cross = x + t * (layer ? -45 : 30);
      const surge = sin(x * 0.023 + t * 2.08 + 2 * layer);
      return (
        469 -
        3 * layer +
        4.5 * surge +
        3.1 * sin(p * 0.064) +
        2.8 * sin(cross * 0.121) +
        1.6 * sin(p * 0.223 + surge) +
        1.2 * cos(p * 0.415) -
        bank(x) ** 2 * (17 + 9 * cos(2.6 * t + layer))
      );
    };
    const current = tile("whitecaps", 428, 72, (g) => {
      for (let j = 1; j < 1650; j++) {
        const x = noise(j * 11) * 428;
        const y = noise(j * 3 + 7) * 72;
        const span = 1 + 7 * noise(j + 17);
        g.globalAlpha = 0.15 + noise(j + 41) * 0.6;
        line(
          g,
          x,
          y,
          x + span,
          y + 1.46 * sin(x * 0.1 + y),
          j % 5 ? "#174359" : "#8eebff",
          0.61 + noise(j),
        );
      }
    });
    c.save();
    for (let r = 1; r >= 0; r--) {
      c.save();
      const surf = c.createLinearGradient(0, 437, 0, 480);
      surf.addColorStop(0, "#359f9ec1");
      surf.addColorStop(0.5, "#166e7d9e");
      surf.addColorStop(1, "#07172cd6");
      c.beginPath();
      for (let x = -5; x < 1210; x += 2) c.lineTo(x, ridge(x, r));
      c.lineTo(1210, 484);
      c.lineTo(-5, 484);
      c.closePath();
      c.fillStyle = surf;
      c.fill();
      c.clip();
      const phase = wrap((t * (r ? 25 : -47) - pan) / 428) * 428;
      c.globalAlpha = 0.67;
      for (let j = -1; j < 3; j++) c.drawImage(current, phase + j * 428, 410);
      c.restore();
    }
    c.globalCompositeOperation = "lighter";
    for (let j = 0; j < 232; j++) {
      const f = wrap(t * (0.68 + noise(j + 2) * 0.77) + noise(j + 11));
      const x = wrap(noise(j + 1) + f * 0.018) * 1252 - 24 - pan * 0.24;
      const h = ridge(x, 0),
        v = bank(x);
      const peak = 1 + 4 * noise(j + 5) + v * 13;
      const y = h - peak * sin(f * PI);
      c.globalAlpha = (1 - f) * 0.37;
      line(c, x, y, x + 2 + noise(j + 19) * 4, y + 1.9 * sin(j + t * 6), "#b3e9ed", 1.46);
      c.globalAlpha = (1 - f) * 0.54;
      c.fillStyle = "#e1ffff";
      c.fillRect(x - v * 5, y - (j % 4) * 3, 1.61, 1.41);
    }
    c.restore();
  }
  // Sample the same twelve exposures as the boots. The heel accepts
  // weight first. The departing toe then sends grit back along the road.
  // Both phases are in actor space, including the opposing leftward gait.
  const roadDust = [
    ["#333d29", "#7c8253", "#bdbe91"],
    ["#482b24", "#bf7747", "#ffc687"],
    ["#363852", "#9088b7", "#d7e4fc"],
    ["#274653", "#78b1ba", "#cff3ef"],
  ];
  // Measured travel between poses sharing the same grounded sole
  // vertices. The heel rolls slowly, the full foot passes quickly, and
  // after 60 units the other leg leads. Signed distance also works for
  // a measured backstep, without reversing the fighter's facing.
  // The interval from toe-off to the next heel includes a brief flight.
  const contactAt = [0, 3.41, 5.98, 9.56, 16.4, 24.13, 30.41, 32.87, 37.51, 45.3, 48.16, 54.08, 60];
  const half = contactAt.length - 1;
  function march(distance) {
    const d = wrap(distance / 120) * 120;
    const x = d % 60;
    let k = 0;
    while (k < half && x * 2 >= contactAt[k] + contactAt[k + 1]) k++;
    return (k + (d >= 60 ? half : 0)) % (2 * half);
  }
  // The same heel rolls have unequal lengths. Return the signed travel
  // since the selected exposure, including just before the loop wraps.
  function pace(distance) {
    const index = march(distance);
    const centre = contactAt[index % half] + (index >= half ? 60 : 0);
    const delta = wrap((distance - centre) / 120 + 0.5) * 120 - 60;
    const step = (index + (delta < 0 ? half - 1 : 0)) % half;
    const fraction = delta / (contactAt[step + 1] - contactAt[step]);
    return { index, delta, fraction };
  }
  // Read a shock from the actual contact clock, before rendering any
  // actor. Flecks start on the pavement and leave on ballistic arcs. The
  // strike itself is drawn separately at the rigged weapon tip.
  function shock(c, route, x, y, age, weight, direction) {
    const t = age / (direction < 0 ? 0.231 : 0.385);
    if (t < 0 || t >= 1 || weight <= 0) return;
    const sea = route === 3,
      mill = route === 1,
      petal = route === 2;
    const force = clamp(weight);
    const glowHue = sea || petal ? dustTint[route] : lampHue[route];
    c.save();
    c.translate(x, y);
    c.scale(direction, 1);
    c.imageSmoothingQuality = "low";
    // Broken reflection on the paving. It starts and fades with the
    // first flash. The heavier fragments arrive later.
    const flash = force * (1 - smooth(t * 2.48));
    if (flash > 0) {
      glow(c, 7, 0, 107 * weight + 19, glowHue, (sea ? 0.53 : 0.37) * flash, sea ? 15 : 8);
      for (let i = 0; i < 9; i++) {
        c.globalAlpha = flash * (0.47 - 0.03 * i);
        const x = 146 * noise(11 + i) - 72;
        const y = 8 * noise(i - 134) - 3;
        line(c, x, y, x + noise(36 + i) * 17, y - 0.36, glowHue, 0.86);
      }
    }
    const burst = smooth(t * 9.73) * (1 - t);
    for (let sign = -1; sign <= 1; sign += 2) {
      const power = sign > 0 ? 1 : 0.58;
      const front = sign * (11 + weight * (86 + 26 * power) * t * (2 - t));
      const rise = sea ? 5 : 3;
      c.globalAlpha = burst * power * force * 0.56;
      if (sea) {
        c.lineWidth = 0.79;
        c.strokeStyle = "#b3e5ee";
        c.beginPath();
        c.ellipse(front * 0.43, 0, abs(front) * 0.65, 2 + 7 * t, 0, 0.07, PI - 0.09);
        c.stroke();
      }
      for (let j = 0; j < 4; j++) {
        const v = front * (0.36 + j * 0.147);
        const h = 2 + rise * t * (j + 1);
        glow(c, v, -h * 0.63, 9 + h * 1.4, glowHue, 0.27, h * 1.14);
      }
    }
    const count = weight > 0.83 ? 17 : 9;
    for (let j = 0; j < count; j++) {
      const seed = noise(113 * j + route + 54),
        size = 0.72 + noise(j + 37) * 1.41;
      const u = t * (1 + 0.63 * noise(72 - j)) - 0.11 * seed;
      if (u <= 0 || u >= 1) continue;
      const side = j % 3 ? 1 : -1;
      const run = (12 + 97 * seed) * weight;
      const lift = (8 + (sea ? 38 : 26) * noise(17 + j * 9)) * weight;
      const dx = (5 + run * u) * side;
      const dy = -0.91 - lift * 4 * u * (1 - u);
      c.globalAlpha = burst * force * (0.71 + 0.25 * seed);
      if (sea || mill) {
        const out = side * (0.45 + 0.02 * run);
        const tilt = 0.62 * lift * (2 * u - 1);
        line(c, dx, dy, dx - out, dy - tilt, mill ? "#c36230" : "#56a2ae", size);
        disc(c, dx, dy, size * 0.59, mill ? "#ffcc78" : "#d5f6ff");
      } else {
        const a = seed * 7.1 + u * (10 - 5 * side);
        const sx = cos(a) * size,
          sy = sin(a) * size;
        polygon(c, petal ? "#c49ddb" : "#97af54", [
          dx - sx * 2.32,
          dy - sy * 2.32,
          dx - sy,
          dy + sx,
          dx + sx * 1.91,
          dy + sy * 1.91,
          dx + sy * 0.6,
          dy - sx * 0.6,
        ]);
        line(c, dx, dy, dx + 1.92 * sx, dy + 1.92 * sy, petal ? "#f2d6ff" : "#dae58b", 0.68);
      }
    }
    c.restore();
  }

  // Inverse of pace, in world units. A mark scraped into the deck must
  // stay where the planted toe left it despite unequal frame lengths.
  function rolled(phase) {
    const k = wrap(phase) * 2 * half;
    const i = Math.floor(k),
      j = i % half;
    return (i >= half ? 60 : 0) + contactAt[j] + (contactAt[j + 1] - contactAt[j]) * (k - i);
  }
  function footfall(c, route, pins, phase, toes, force, back) {
    const [low, mid, high] = roadDust[route],
      wet = route === 3;
    const lift = wet ? 15 : route === 1 ? 9 : 7;
    const alpha = c.globalAlpha * force;
    c.save();
    for (let j = 0; j < 4; j += 2) {
      const u = wrap(phase + 0.25 * j);
      const x = pins[j],
        y = j ? 0.46 : -0.49;
      if (u < 0.37) {
        const a = u / 0.37;
        const centre = x + a * (back ? -4 : 4);
        const power = clamp(1 - pins[j + 1] / 5);
        c.globalAlpha = alpha * (1 - a) * power * 0.54;
        c.beginPath();
        c.ellipse(centre, y + 1, 7 + 9 * a, 1.5 + 1.3 * a, 0, 0, TAU);
        c.fillStyle = low;
        c.fill();
        if (wet) {
          c.strokeStyle = mid;
          c.lineWidth = 0.93;
          c.beginPath();
          c.ellipse(centre, y, 11 + 8 * a, 1.81 + 2.73 * a, 0, 0.14, PI - 0.44);
          c.stroke();
        }
      }
      if (u < 0.25 || u >= 0.754) continue;
      const age = (u - 0.25) / 0.504;
      const distance = back
        ? contactAt[4] - rolled((10 - u * 2 * half) / (2 * half))
        : rolled(u) - contactAt[6];
      const origin = toes[j / 2] + (back ? -1 : 1) * (4 - distance - (distance < -0.001 ? 120 : 0));
      c.globalAlpha = alpha * (1 - age) ** 2 * 0.54;
      c.fillStyle = low;
      c.beginPath();
      c.ellipse(origin - 4, y + 0.25, 12 + age * 4, 1.61, 0, 0, TAU);
      c.fill();
      line(c, origin - 9, y + 0.38, origin + 5, y, wet ? high : mid, 1.31);
      for (let i = 0; i < (force > 0.72 ? 7 : 4); i++) {
        const turn = noise(i * 4.713 + force * 31 + j * 11.17);
        const a = (age - turn * 0.185) * 1.229;
        if (a < 0 || a >= 1) continue;
        const h = noise(i * 11.43 + 1.3);
        const velocity = lift * (0.54 + 0.88 * h);
        const px = origin + (back ? 1 : -1) * (2 + 11 * turn) * a;
        const py = y - 1 - velocity * 4 * a * (1 - a);
        c.globalAlpha = alpha * (1 - a) * 0.88;
        c.fillStyle = turn > 0.534 ? high : mid;
        c.beginPath();
        const d = 0.769 + h * 0.622;
        if (wet) {
          const tilt = Math.atan2(velocity * 4 * (1 - 2 * a), 2 + 11 * turn);
          c.ellipse(px, py, d * (route === 3 ? 2.17 : 1.47), d * 0.694, tilt, 0, TAU);
        } else {
          c.moveTo(px - d * 2.34, py);
          c.lineTo(px + d, py - d);
          c.lineTo(px + d * 0.56, py + d);
        }
        c.fill();
      }
    }
    c.restore();
  }

  // Debris is left on the landing mark. It must not follow the shin
  // when the fighter lifts the other leg to withdraw.
  function heel(c, route, x, y, direction, age, weight) {
    const wet = route === 3;
    const [low, mid, high] = roadDust[route];
    const t = age / 0.163;
    const alpha = c.globalAlpha * weight;
    c.save();
    c.translate(x, y);
    c.scale(direction, 1);
    c.fillStyle = low;
    c.globalAlpha = alpha * 0.63 * (1 - t);
    c.beginPath();
    c.ellipse(0, 1.1, 8 + 21 * t, 1.66 + t * 2.8, 0, 0, TAU);
    c.fill();
    if (wet) {
      c.strokeStyle = mid;
      c.lineWidth = 1.1;
      c.beginPath();
      c.ellipse(0, 1, 10 + 24 * t, 2.1 + 3.8 * t, 0, 0.13, PI - 0.36);
      c.stroke();
    }
    for (let i = 0; i < 8; i++) {
      const u = noise(3.112 * i + route + direction);
      const a = t * (1 + 0.44 * u);
      if (a > 1) continue;
      const side = i % 3 ? 1 : -1;
      const speed = 12.8 + ((i * 4.121) % 9) + u * 18;
      const rise = (wet ? 11.1 : 8.3) * (0.51 + 0.56 * u) * (0.49 + weight * 0.62);
      const dx = side * (6 + speed * a);
      const dy = 1.5 - rise * 4 * a * (1 - a);
      c.globalAlpha = alpha * (1 - a) * (wet ? 0.81 : 0.73);
      c.fillStyle = i % 3 === 1 ? high : mid;
      const angle = Math.atan2(rise * 4 * (2 * a - 1), side * speed);
      c.beginPath();
      if (wet) c.ellipse(dx, dy, 3.4 - a, 0.54 + u * 0.81, angle, 0, TAU);
      else {
        const span = Math.cos(angle) * (2.5 - a);
        const tilt = Math.sin(angle) * (2.5 - a);
        c.moveTo(dx + span, dy + tilt);
        c.lineTo(dx - span, dy - tilt);
        c.lineTo(dx + 0.66 * tilt, dy - 0.66 * span);
      }
      c.fill();
    }
    c.restore();
  }

  // Against a low shell the cut reaches the target one or two exposures
  // later in the same downswing. Warp the middle of the swing on either
  // side of contact, preserving both endpoints. The trail needs its inverse.
  function swing(age, offset, before) {
    const pose = age + offset * clamp(1 - Math.abs(age) / 0.28);
    return age < 0 && offset ? Math.min(pose, before) : pose;
  }
  function swingAge(pose, offset) {
    if (!offset || Math.abs(pose) >= 0.28) return pose;
    const dt = pose - offset;
    return dt / (1 - (Math.sign(dt) * offset) / 0.28);
  }
  // The drawn sword point and mace head have different ankle-relative
  // lengths. Meet the same target in every formation. For airborne enemies
  // the apex of the jump must coincide with contact, not with the windup.
  const counterStep = (d) => (d < 0 ? smooth((d + 0.167) / 0.154) : 1 - smooth((d - 0.055) / 0.192));
  function spring(step, stride) {
    // Both feet leave the ground during the transfer. The stance is
    // completely settled through contact, even on a reverse seek.
    return 4 * step * (1 - step) * Math.min(7.2, 2.64 + Math.abs(stride) * 0.047);
  }
  function lunge(id, distance, height, age, pin) {
    const reach = pin ? pin[8] : id === 0 ? 121 : 78;
    const tip = pin ? pin[9] : id === 0 ? 95 : 90;
    // Large claws can cross the vanguard's mark during a leap. A short
    // step back keeps the point on the shell instead of halfway through it.
    const stride = distance - reach;
    const approach = Math.abs(stride) > 74 ? 0.199 : 0.174;
    const f = smooth((age + approach) / (approach - 0.015)) * (1 - smooth((age - 0.051) / 0.194));
    const arc = Math.max(0, 1 - (age / 0.193) ** 2);
    const air = Math.max(spring(f, stride), (height - tip) * arc);
    return { reach, tip, air, stride: f ? stride * f : 0 };
  }
  // An equipped standard rides the rear harness during the approach.
  // The carrier sets its ferrule down before combat, then shoulders it for
  // the next march. Every stitch follows its own point on the hanging silk.
  const satin = [
    ["#10241d", "#285433", "#56743b"],
    ["#350f0e", "#711d12", "#b03c20"],
    ["#271132", "#512167", "#86408e"],
    ["#0c1d3d", "#103d7e", "#32669f"],
  ];
  // A stamped copy of the battalion shield. Its glass, inset and three
  // charges use the same palette and geometry as the actual lodge gable.
  // Keep it on the rigid bar, clear of the animated woven route symbols.
  function device(c, code) {
    const arms = code & 3;
    if (!arms) return;
    const [bright, rim, edge] = [
      ["#ffdda1", "#bc8c4b", "#422d24"],
      ["#fff190", "#d78a32", "#68351a"],
      ["#f6fbff", "#b1ccdc", "#415475"],
      ["#9ef3c3", "#4aab99", "#1b4751"],
    ][(code >> 2) & 3];
    const enamel = ["", "#13324b", "#81222b", "#10564d"][arms];
    const gold = ["", "#ffdf8f", "#ffc365", "#d6ffff"][arms];
    const shield = [
      0, 13.5, 9.3, 7.5, 11.75, -1.54, 10.8, -10.31, 0, -13.1, -10.8, -10.31, -11.75, -1.54, -9.3, 7.5,
    ];
    c.save();
    c.lineJoin = "round";
    c.lineCap = "round";
    polygon(c, edge, shield);
    c.strokeStyle = "#0c0b16";
    c.lineWidth = 2.37;
    c.stroke();
    const face = c.createLinearGradient(-9, -11, 8, 11);
    face.addColorStop(0, bright);
    face.addColorStop(0.27, rim);
    face.addColorStop(0.59, bright);
    face.addColorStop(1, edge);
    polygon(
      c,
      face,
      shield.map((v) => v * 0.955),
    );
    polygon(
      c,
      enamel,
      shield.map((v) => v * 0.793),
    );
    if (arms === 1) {
      line(c, 0, -4, 0, 7, gold, 1.9);
      line(c, -4.9, -2, 4.9, -2, gold, 1.6);
      for (const side of [-1, 1]) {
        line(c, 0, 7, side * 5.6, 4, gold, 1.93);
        polygon(c, gold, [side * 3.5, 2.85, side * 6.36, 5.61, side * 6.91, 0.86]);
      }
      c.beginPath();
      c.arc(0, -5.8, 1.87, 0, TAU);
      c.strokeStyle = gold;
      c.lineWidth = 1.53;
      c.stroke();
    } else if (arms === 2) {
      c.beginPath();
      c.arc(0, 0, 3.63, 0, TAU);
      c.fillStyle = gold;
      c.fill();
      for (let j = 0; j < 8; j++) {
        const t = (j * PI) / 4,
          u = sin(t),
          v = -cos(t);
        polygon(c, gold, [
          4.63 * u - 1.18 * v,
          4.63 * v + 1.18 * u,
          4.63 * u + 1.18 * v,
          4.63 * v - 1.18 * u,
          8.6 * u,
          8.6 * v,
        ]);
      }
    } else {
      line(c, 0, -5, 0, 7.6, gold, 1.76);
      for (let j = 0; j < 3; j++) {
        const h = -8.93 + j * 4.16,
          width = 4.06 + j * 1.28;
        polygon(c, gold, [-width, h + 5.91, width, h + 5.91, 0, h]);
      }
    }
    polygon(c, bright, [-1.4, 11.25, 0, 9.89, 1.4, 11.25, 0, 12.62]);
    c.restore();
  }
  function standard(c, banner, rank, x, y, t, k, retreat, mini, pattern = null, badge = 0) {
    const mixed = !!pattern?.share,
      seam = mixed ? (pattern.seam * 34) / 12 : 0;
    const plant = smooth((k - 0.165) / 0.085) * (1 - smooth((k - 0.897) / 0.062)) * (1 - retreat);
    const lift = 1 - plant;
    const wind = sin(t * 2.07);
    const shaft = 160 - 17 * lift;
    c.save();
    c.translate(x - 30 - 56 * plant, y - 2);
    if (!mini && plant > 0) {
      c.save();
      c.globalAlpha *= plant;
      c.fillStyle = "#03081359";
      c.beginPath();
      c.ellipse(14, 2, 24, 3.5, 0.04, 0, TAU);
      c.fill();
      c.fillStyle = "#120c15dd";
      c.beginPath();
      c.ellipse(0, 2, 7.7, 2.6, 0, 0, TAU);
      c.fill();
      c.restore();
    }
    c.translate(0, -lift * (33 + 3 * sin(t * 17)));
    c.rotate(-0.289 * lift + wind * 0.016);
    const pole = (x0, y0, x1, y1, thickness = 1) => {
      line(c, x0, y0, x1, y1, "#1a1112", 5.2 * thickness);
      line(c, x0, y0, x1, y1, "#80502b", 3.6 * thickness);
      line(c, x0 - 0.7, y0 - 0.7, x1 - 0.7, y1 - 0.7, "#e0b56a", 1.02 * thickness);
    };
    pole(0, 1, 0, -shaft - 12);
    if (!mini) {
      polygon(c, "#573012", [-4, 1, -3, -9, 3, -9, 4, 1, 0, 3]);
      polygon(c, "#d2a264", [-3, 1, -2.3, -9, 0, -9, 0, 2]);
      line(c, -5, 1, 5, 1, "#bd8a44", 1.7);
      for (let j = 0; j < 7; j++) line(c, -2.2, -17 - 3 * j, 2.4, -16 - 3 * j, "#341f15b6", 1.37);
    }
    for (const sy of [-6, -11, -shaft + 9, -shaft - 5]) line(c, -2.8, sy, 2.8, sy, "#cca568", 2.3);
    c.translate(0, -shaft);
    polygon(c, "#ba7d3e", [0, -23, 5, -12, 0, -6, -5, -12]);
    polygon(c, "#fff5ae", [0, -22, -0.5, -9, -4, -12]);
    pole(-44, 0, 44, 0, 1.17);
    for (const d of [-1, 1]) {
      polygon(c, "#dbac55", [d * 42, -1, d * 45, -4, d * 54, 0, d * 45, 3, d * 42, 1]);
      const tassel = d * 44 + sin(t * 3 + d) * 2 - lift * 7;
      line(c, d * 44, 0, tassel, 17, "#92612d", 1.5);
      polygon(c, "#cf994c", [tassel, 11, tassel + 2, 22, tassel - 2, 21]);
      line(c, tassel - 1, 13, tassel + 1, 13, "#ffeaad", 2);
    }
    // The crossbar is rigid. The tip of the cloth sees the largest gust.
    function point(px, py) {
      const v = py / 97;
      const phase = 0.094 * py - t * 3.5 + px * 0.058;
      return [
        px + v * (4.1 * sin(phase) + 6 * wind - lift * 11),
        py + v * (2.7 * cos(phase * 1.17) + sin(px * 0.38 - t * 3)),
      ];
    }
    function silk(points, fill, edge, weight = 1) {
      c.beginPath();
      for (let n = 0; n < points.length; n += 2) {
        const [x0, y0] = point(points[n], points[n + 1]);
        c.lineTo(x0, y0);
      }
      if (fill) {
        c.closePath();
        c.fillStyle = fill;
        c.fill();
      }
      if (edge) {
        c.strokeStyle = edge;
        c.lineWidth = weight;
        c.stroke();
      }
    }
    function fabric(id) {
      const [dark, base, light] = satin[id];
      const cloth = c.createLinearGradient(-36, 0, 36, 1.9 * wind);
      for (const [stop, color] of [
        [0, dark],
        [0.15, light],
        [0.29, base],
        [0.52, dark],
        [0.72, light],
        [0.85, base],
        [1, dark],
      ])
        cloth.addColorStop(stop, color);
      return cloth;
    }
    const edge = (inset) => [
      -34 + inset,
      4 + inset,
      -34 + inset,
      21,
      -34 + inset,
      43,
      -34 + inset,
      63,
      -34 + inset,
      81,
      -34 + inset,
      98 - inset,
      0,
      83 - inset,
      34 - inset,
      98 - inset,
      34 - inset,
      81,
      34 - inset,
      63,
      34 - inset,
      43,
      34 - inset,
      21,
      34 - inset,
      4 + inset,
    ];
    silk(edge(0), fabric(banner), "#231719", 3);
    if (mixed) {
      c.save();
      c.clip();
      const joining = [];
      for (let y = 0; y <= 104; y += 8) joining.push(seam, y);
      silk([...joining, 54, 111, 54, -3], fabric(pattern.other));
      if (!mini) silk(joining, null, "#311923", 3.3);
      silk(joining, null, "#fdce77", mini ? 2.8 : 1.45);
      c.restore();
      // Preserve the clip path for the fine cloth pass.
      if (!mini) silk(edge(0));
    }
    if (!mini) {
      const weave = tile("silk", 192, 216, (g) => {
        for (let row = 0; row < 216; row += 2) {
          for (let col = row % 4; col < 192; col += 4) {
            const r = noise(row * 193 + col);
            g.fillStyle = r > 0.44 ? "#ebdaa1" : "#120908";
            g.globalAlpha = 0.036 + abs(r - 0.47) * 0.265;
            g.fillRect(col, row, 2.15, 1.36);
          }
        }
        g.globalAlpha = 1;
      });
      c.save();
      c.clip();
      c.drawImage(weave, -48, 0, 96, 108);
      for (let q = 0; q < 3; q++) {
        const marker = -19 + q * 18 + wind * 1.77;
        silk(
          [
            marker,
            0,
            marker - 4,
            13,
            marker - 7,
            58,
            marker - 2,
            96,
            marker + 3,
            106,
            marker,
            65,
            marker + 7,
            21,
            marker + 4,
            0,
          ],
          "#ffecb112",
        );
        silk([marker, 0, marker - 4, 13, marker - 7, 58, marker - 2, 96], null, "#03051946", 1.75);
      }
      c.restore();
    }
    silk(edge(0), null, "#ca9850", 1.22);
    if (!mini) {
      silk(edge(3), null, "#efc379", 0.78);
      silk(edge(5), null, "#9a6b32", 0.83);
      for (const x0 of [-24, -9, 9, 24]) {
        line(c, x0, -2, x0, 7, "#1b1312", 5.6);
        line(c, x0, -2, x0, 7, "#a9793a", 3.5);
        line(c, x0 - 1, -2, x0 - 1, 5, "#ffe89e", 1.2);
      }
      for (const side of [-1, 1])
        for (let n = 0; n < 7; n++) {
          const x0 = side * 31.5,
            y0 = 11 + n * 11;
          silk([x0, y0 - 2, x0 + 1.4, y0, x0, y0 + 3, x0 - 1.4, y0], "#dfae61");
        }
    }
    const draw = silk;
    function crest(banner, side) {
      // Compress the heraldry on either side of the seam rather than
      // cropping a second unwarped flag over the first.
      const width = (28 - side * seam) / 56,
        cx = (side * 28 + seam) / 2;
      const silk = mixed
        ? (points, fill, edge, weight = 1) =>
            draw(
              points.map((v, i) => (i % 2 ? 40 + (v - 40) * Math.min(0.85, width * 1.35) : cx + v * width)),
              fill,
              edge,
              weight * 0.92,
            )
        : draw;
      const bright = banner === 2 ? "#f3ede0" : "#ffdf88";
      const shade = banner === 2 ? "#7f738e" : "#96612e";
      const thread = c.createLinearGradient(-19, 14, 18, 65);
      for (const [value, color] of [
        [0, shade],
        [0.31, bright],
        [0.51, shade],
        [0.77, bright],
        [1, shade],
      ])
        thread.addColorStop(value, color);
      if (banner === 0) {
        silk([-1, 16, -1.9, 66, 2, 67, 1, 16], thread, bright, 0.9);
        for (let j = 3; j >= 0; j--) {
          const z = 14 + j * 10,
            w = 7 + j * 4.9;
          silk(
            [
              0,
              z,
              -w,
              z + 16,
              -3,
              z + 12,
              -w * 0.51,
              z + 19,
              0,
              z + 14,
              w * 0.61,
              z + 19,
              3,
              z + 12,
              w,
              z + 16,
            ],
            thread,
            bright,
            0.75,
          );
        }
      } else if (banner === 1) {
        silk([-11, 21, 19, 47, 17, 50, -15, 25], thread, bright);
        silk([-22, 33, -3, 15, 5, 23, -15, 42], thread, bright);
        silk([-18, 35, -2, 21], null, bright, 1.15);
        silk(
          [-21, 51, 21, 51, 16, 55, 7, 55, 5, 61, 12, 65, -10, 65, -5, 61, -6, 56, -17, 55],
          thread,
          bright,
        );
      } else if (banner === 2) {
        const star = [];
        for (let j = 0; j < 16; j++) {
          const a = (j * PI) / 8,
            r = j % 2 ? 4 : j % 4 ? 12 : 21;
          star.push(cos(a) * r, 34 + sin(a) * r);
        }
        silk(star, thread, bright, 0.9);
        silk([-19, 53, -11, 59, 0, 61, 13, 59, 20, 52, 13, 63, 0, 67, -11, 64], thread, bright, 0.85);
      } else {
        silk(
          [0, 60, -2, 42, -15, 36, -24, 20, -11, 23, 0, 32, 11, 23, 25, 20, 17, 35, 3, 42, 2, 60],
          thread,
          bright,
        );
        for (let j = 0; j < 2; j++) {
          const z = 54 + j * 6;
          silk([-22, z, -15, z - 3, -4, z + 2, 8, z + 1, 17, z - 3, 23, z], null, "#d8d7c1", 1.8);
        }
      }
    }
    crest(banner, -1);
    if (mixed) crest(pattern.other, 1);
    const bright = banner === 2 ? "#f3ede0" : "#ffdf88";
    if (!mini) {
      for (const side of [-1, 1]) {
        silk([side * 25, 20, side * 25, 13, side * 18, 13], null, bright, 0.98);
        silk([side * 25, 70, side * 25, 77, side * 18, 77], null, bright, 0.98);
      }
      silk([-21, 67, 0, 69.3, 21, 67], null, "#d9b26698", 0.83);
    }
    for (let j = 0; j < rank; j++) {
      const right = mixed && j >= pattern.rank;
      const x0 = mixed
        ? right
          ? seam + ((j - pattern.rank + 0.5) * (27 - seam)) / pattern.share
          : -27 + ((j + 0.5) * (27 + seam)) / pattern.rank
        : (j - (rank - 1) * 0.5) * 8.7;
      const jewel = mixed
        ? ["#a6ffb9", "#ffba6f", "#ebbbff", "#97f0ff"][right ? pattern.other : banner]
        : bright;
      silk([x0, 70, x0 + 2.3, 73.6, x0, 77, x0 - 2.3, 73.6], jewel, "#603b1b", 0.7);
    }
    if (!mini) {
      for (let j = 0; j < 3; j++) {
        const x0 = j * 19 - 25;
        silk(
          [x0, 6, x0 + 8, 8, x0 + 11, 31, x0 + 5, 56, x0 + 12, 80, x0 + 5, 80, x0 + 2, 56, x0 + 6, 32],
          j === 0 ? "#ffe49316" : "#15071621",
        );
      }
    }
    if (badge) device(c, badge);
    c.restore();
  }
  function foreground(c, route, t, pan, mini) {
    if (mini) return;
    if (route === 0 || route === 2) leaves(c, t, pan, route === 2);
    else if (route === 1) chains(c, t, pan);
    else breakers(c, t, pan);
  }
  return {
    beat,
    tick,
    watch,
    tracking,
    contact,
    nextContact,
    morale,
    lunge,
    spring,
    swing,
    swingAge,
    counterStep,
    horizon,
    shafts,
    roadside,
    air,
    march,
    pace,
    footfall,
    shock,
    heel,
    standard,
    foreground,
    relay,
  };
})();
if (typeof module !== "undefined") module.exports = FrostScenic;
