"use strict";
// The clock is shared with offline settlement. Sample the same attack phases at any frame rate.
const Expedition = (() => {
  const load = (src) => {
    const image = new Image();
    image.src = src;
    return image;
  };
  const backgrounds = [
    // The title panorama can change independently from the walkable bridge.
    load("assets/frost/path.png"),
    load("assets/frost/mine.png"),
    load("assets/frost/stars.png"),
    load("assets/frost/strait.png"),
  ];
  const troupe = [
      load("assets/frost/troupe0.webp"),
      load("assets/frost/troupe1.webp"),
      load("assets/frost/troupe2.webp"),
      load("assets/frost/troupe3.webp"),
      load("assets/frost/troupe4.webp"),
      load("assets/frost/troupe5.webp"),
    ],
    hides = load("assets/frost/quarry.png"),
    drakes = load("assets/frost/drakes.png");
  const Scenic = FrostScenic;
  const Tales = FrostBallads,
    Cast = FrostCast,
    Stage = FrostBalladArt;
  const tau = Math.PI * 2;
  const clamp = (n) => Frost.clamp(n, 0, 1);
  const baseLine = [402, 356, 373, 362];
  // The shoulder is the flight anchor. The wings may extend above or below
  // this point. Two of the strike frames share a gutter with the next tail.
  const wings = [
    [0, 0, 507, 500, 209, 303],
    [507, 0, 511, 500, 714, 293],
    [1019, 0, 517, 504, 1238, 268],
    [12, 509, 475, 502, 201, 809],
    [435, 635, 590, 355, 702, 823],
    [1025, 522, 511, 485, 1230, 808],
  ];
  // Brow coordinates on the six independently pivoted drake frames.
  // Aim at the breathing head rather than the centre of the wing span.
  const brows = [
    [-163, 45],
    [-163, 45],
    [-166, 26],
    [-135, 124],
    [-208, 68],
    [-169, 13],
  ];
  // Keep the jaw above and *in front of* a raised shield. Both the
  // missile solver and the painted wing must use the same pull-back.
  const drakeReach = -28;
  const water = ["#dcfff9", "#1fcbcddd", "#80feecbc", "#4bd1edca"];
  function flight(x, y, t, phase, walk, boss) {
    const up = (Math.cos(t * 10.3) + 1) / 2;
    const wing = up > 0.7 ? 0 : up < 0.24 ? 2 : 1;
    const index = walk || phase < 0.074 || phase > 0.77 ? wing : phase < 0.222 ? 3 : phase < 0.55 ? 4 : 5;
    const strike = index === 4 ? Math.sin(((phase - 0.222) / 0.328) * Math.PI) : 0;
    const px = x + (boss ? 36 : 20) - strike * 12;
    const py = y - (boss ? 122 : 105) + Math.sin(t * 5.15) * 6 + strike * 7;
    return { index, px, py, scale: boss ? 0.513 : 0.423 };
  }
  // The leading crest arrives precisely at zero, then follows the
  // recoiling guard. Shut the stream off at the jaw before it disperses.
  function breath(c, x, y, d, mark, stage) {
    if (!mark || d <= -0.12 || d >= 0.161) return;
    const { mini, feedback } = stage;
    const front = clamp(1 + d / 0.12);
    const dx = mark.x - x, dy = mark.y - y;
    const length = (front - clamp((d - 0.074) / 0.087)) * Math.hypot(dx, dy);
    if (length < 0.3) return;
    const bend = feedback ? Math.min(4.4, length * 0.069) * Math.sin(27 * d + 0.81) : 0;
    const power = clamp((0.161 - d) / 0.073);
    c.save();
    c.translate(x + front * dx, y + front * dy);
    c.rotate(Math.atan2(dy, dx));
    c.globalAlpha *= power;
    const width = Math.min(mini ? 8 : 7.2, length * 0.22);
    // A turbulent sheet with two crests shearing in different directions.
    // All strands end at the same point, even while the shield recoils.
    const waves = !mini && feedback;
    if (waves) {
      c.save();
      c.scale(length / 55, 0.78);
      light(c, -27, bend, 34, "#17d8d8", 0.27);
      c.restore();
    }
    const n = waves ? 16 : 7;
    for (let j = waves ? 3 : 1; j >= 0; j--) {
      c.fillStyle = water[j];
      c.beginPath();
      c.moveTo(0, 0);
      for (let i = 1; i < n * 2; i++) {
        const u = 1 - Math.abs(1 - i / n);
        const arc = 4 * u * (1 - u);
        const roll = waves ? Math.sin(u * 14 + 39 * d + j) : 0;
        const ripple = waves ? Math.sin(u * 21 + 54 * d) : 0;
        const widthAt = (0.31 + 0.7 * (1 - u)) * (1 + 0.28 * ripple);
        const curl = j > 1 ? (j === 2 ? -1 : 1) * (1.21 + 0.64 * roll) : roll * 0.43;
        const edge = (i < n ? -1 : 1) * widthAt * (j === 1 ? 1.54 : 0.54);
        c.lineTo(-length * u, arc * bend + width * (arc * curl + edge * Math.sqrt(arc)));
      }
      c.fill();
    }
    if (waves) {
      const alpha = c.globalAlpha;
      for (let j = 0; j < 9; j++) {
        const u = (1.19 + j * 0.618 - d * 5.2) % 1;
        const flare = 4 * u * (1 - u);
        const h = (j % 2 ? 1 : -1) * (9.3 + (j % 4) * 3.2);
        const ax = -length * u, ay = flare * (h + bend);
        c.globalAlpha = alpha * flare * clamp(length / 32);
        c.fillStyle = j % 3 ? "#81ebf4" : "#e4fff0";
        c.beginPath();
        c.ellipse(ax, ay, 1.65 + (j % 4), 0.88, 0.041 * h * (2 * u - 1), 0, tau);
        c.fill();
      }
    }
    c.restore();
  }
  function fly(c, x, y, t, phase, walk, boss, d, mark, stage) {
    const { index, px, py, scale } = flight(x, y, t, phase, walk, boss);
    const [sx, sy, w, h, ax, ay] = wings[index];
    c.fillStyle = "#04142477";
    c.beginPath();
    c.ellipse(px, y, 74, 7, 0, 0, tau);
    c.fill();
    c.save();
    c.translate(px, py);
    c.scale(scale, scale);
    if (index === 3 || index === 4) {
      c.beginPath();
      if (index === 3) {
        c.moveTo(-ax, -ay);
        c.lineTo(434 - ax, -ay);
        c.lineTo(434 - ax, 803 - ay);
        c.lineTo(495 - ax, 814 - ay);
        c.lineTo(495 - ax, 1024 - ay);
        c.lineTo(-ax, 1024 - ay);
      } else {
        c.moveTo(438 - ax, -ay);
        c.lineTo(1025 - ax, -ay);
        c.lineTo(1025 - ax, 1024 - ay);
        c.lineTo(498 - ax, 1024 - ay);
        c.lineTo(498 - ax, 808 - ay);
        c.lineTo(438 - ax, 805 - ay);
      }
      c.closePath();
      c.clip();
    }
    c.drawImage(drakes, sx, sy, w, h, sx - ax, sy - ay, w, h);
    c.restore();
    if (index === 3 && stage.feedback)
      light(c, px - 153 * scale, py - 139 * scale, 12 + phase * 67, "#16d8dc", 0.57);
    if (index === 4) {
      const mx = px - 238 * scale, my = py - 67 * scale;
      if (stage.feedback) light(c, mx, my, 19, "#55edff", 0.47 * clamp((0.173 - d) * 16));
      breath(c, mx, my, d, mark, stage);
    }
  }
  function foam(c, t, pan, mini) {
    c.save();
    c.globalCompositeOperation = "lighter";
    c.fillStyle = "#64fdf2";
    for (let i = 0; i < (mini ? 35 : 122); i++) {
      const u = (i * 0.1643 + t * (0.28 + (i % 6) * 0.066)) % 1;
      const v = Math.sin(Math.PI * u);
      c.globalAlpha = v * 0.51;
      const x = ((i * 51.177) % 1240) + Math.sin(i * 14.1) * u * 31 - pan;
      if (x > 198 && x < 1000) continue;
      const y = 349 - v * (11 + 21 * Math.sin(i * 4.6)) * 2;
      c.fillRect(x, y, 1 + (i % 3), 1 + (i % 2));
    }
    c.strokeStyle = "#bfebff";
    c.lineWidth = 1;
    c.beginPath();
    c.globalAlpha = 0.27;
    for (let i = 0; i < (mini ? 29 : 120); i++) {
      const y = (i * 71.1 + t * (223 + (i % 11) * 16)) % 480;
      const x = ((i * 185.73) % 1382) - y * 0.32;
      c.moveTo(x, y);
      c.lineTo(x - 2, y + 6);
    }
    c.stroke();
    c.restore();
  }
  function light(c, x, y, r, color, intensity = 1) {
    c.save();
    c.globalCompositeOperation = "lighter";
    c.globalAlpha *= intensity;
    const gradient = c.createRadialGradient(x, y, 0, x, y, r);
    gradient.addColorStop(0, "#ffffe6");
    gradient.addColorStop(0.23, color + "ab");
    gradient.addColorStop(1, color + "00");
    c.fillStyle = gradient;
    c.fillRect(x - r, y - r, r * 2, r * 2);
    c.restore();
  }
  function slash(c, x, y, t, color, right) {
    if (t < 0 || t > 1) return;
    c.save();
    c.translate(x, y);
    c.scale(right ? 1 : -1, 1);
    c.globalCompositeOperation = "lighter";
    c.globalAlpha = 0.77 * (1 - t * t);
    c.rotate(-0.42 + t * 0.89);
    const edge = c.createLinearGradient(15, -111, 135, 47);
    edge.addColorStop(0, color + "0c");
    edge.addColorStop(0.37, color + "b8");
    edge.addColorStop(0.68, "#fff9df");
    edge.addColorStop(1, color + "47");
    c.shadowColor = color;
    c.shadowBlur = 8;
    c.fillStyle = edge;
    c.beginPath();
    c.moveTo(18, -111);
    c.bezierCurveTo(117, -91, 145, -39, 135, 47);
    c.bezierCurveTo(135, 1, 125, -71, 18, -111);
    c.fill();
    c.shadowBlur = 0;
    c.strokeStyle = edge;
    for (let i = 0; i < 3; i++) {
      c.beginPath();
      c.lineWidth = 1.8 - i * 0.48;
      c.moveTo(12 + i * 8, -114 + i * 6);
      c.bezierCurveTo(110 - i * 17, -100 + i * 9, 147 - i * 7, -46, 138 - i * 4, 33 + i * 4);
      c.stroke();
    }
    c.restore();
  }
  function burst(c, x, y, t, color) {
    if (t < 0 || t > 1) return;
    light(c, x, y, 31, color, 0.52 * (1 - t));
    c.save();
    c.globalCompositeOperation = "lighter";
    c.globalAlpha *= 0.68 * (1 - t);
    c.strokeStyle = color;
    for (let j = 0; j < 13; j++) {
      const a = j * 2.39,
        r = (24 + j * 4) * Math.sqrt(t);
      const dx = Math.cos(a),
        dy = Math.sin(a);
      c.lineWidth = 1 + (j % 2);
      c.beginPath();
      c.moveTo(x + dx * r, y + dy * r + 34 * t * t);
      c.lineTo(x + dx * (r + 11), y + dy * (r + 11) + 34 * t * t);
      c.stroke();
    }
    c.restore();
  }
  const Q = FrostCompany,
    Crew = FrostTroupe;
  // Desaturate the distant painting only once. Lamps, foreground ribbons
  // and particles are composited after this pass in their original colours.
  const toned = new WeakMap(),
    watchPlate = new WeakMap(),
    shade = new WeakMap();
  function plate(source, route, mini) {
    // Pre-filter the 480px watch at its nearest camera scale instead of
    // downsampling a two-megapixel matte on every combat tick.
    const cache = mini ? watchPlate : toned;
    let image = cache.get(source);
    if (image) return image;
    image = document.createElement("canvas");
    image.width = Math.min(source.naturalWidth, mini ? 714 : 1875);
    image.height = Math.round((image.width * 491) / 1250);
    const g = image.getContext("2d");
    g.imageSmoothingQuality = "high";
    g.filter = [
      "saturate(.48) sepia(.14) brightness(.76)",
      "saturate(.73) sepia(.09) brightness(.86)",
      "saturate(.55) sepia(.12) brightness(.8)",
      "saturate(.69) brightness(.86)",
    ][route];
    g.drawImage(source, 0, 0, image.width, image.height);
    g.filter = "none";
    const w = image.width,
      h = image.height;
    const halo = g.createRadialGradient(w * 0.48, h * 0.6, h * 0.19, w * 0.48, h * 0.6, w * 0.58);
    halo.addColorStop(0, "#05101900");
    halo.addColorStop(0.71, "#0b0d1a31");
    halo.addColorStop(1, "#090817c0");
    g.fillStyle = halo;
    g.fillRect(0, 0, w, h);
    if (mini) {
      // At watch scale thin tools compete with timber and gears. Drop
      // the middle ground slightly into shadow but leave the sky intact.
      const mist = g.createLinearGradient(0, h * 0.25, 0, h * 0.89);
      mist.addColorStop(0, "#100e1800");
      mist.addColorStop(0.67, "#0c0d1c4e");
      mist.addColorStop(1, "#10111c00");
      g.fillStyle = mist;
      g.fillRect(0, 0, w, h);
    } else {
      // The moon and skylights belong to the plate. Bake their light
      // once, leaving the moving foreground mist free to cross it.
      g.save();
      g.scale(w / 1250, h / 491);
      g.translate(0, 6);
      Scenic.shafts(g, route);
      g.restore();
    }
    cache.set(source, image);
    return image;
  }
  function shadow(atlas) {
    let image = shade.get(atlas);
    if (image) return image;
    image = document.createElement("canvas");
    image.width = atlas.naturalWidth / 4;
    image.height = atlas.naturalHeight / 4;
    const g = image.getContext("2d");
    g.imageSmoothingQuality = "high";
    g.drawImage(atlas, 0, 0, atlas.naturalWidth, atlas.naturalHeight, 0, 0, image.width, image.height);
    g.globalCompositeOperation = "source-in";
    g.fillStyle = "#07060f";
    g.fillRect(0, 0, image.width, image.height);
    shade.set(atlas, image);
    return image;
  }
  // Both heels leave the deck a quarter cycle apart from their landing.
  // After that the spray trails behind the runner, not the raised heel.
  const toes = Crew.actors.map(({ guides: { run } }) => [
    run[run.length / 4][0],
    run[(3 * run.length) / 4][2],
  ]);
  function march(id, t, stage, hurt = -1, guard = false) {
    if (stage.rest) {
      const frame = Crew.travel(id, t, false);
      return { frame, body: Crew.balance(id, frame, { t, feedback: stage.feedback }), offset: 0, heel: null };
    }
    const travel = id < 6 ? stage.approach : stage.closing;
    return Crew.march(id, travel / Crew.build[id], Scenic.pace, {
      back: stage.back,
      feedback: stage.feedback,
      hurt,
      guard,
    });
  }
  // A single soft stamp for the diffuse shadow and the two contact patches.
  // The pressure point follows the rolled sole, with no dark disk under
  // a raised heel. Ground contact stays at the same depth during a lunge.
  let shadeStamp;
  function footing(c, pins, air) {
    if (!shadeStamp) {
      shadeStamp = document.createElement("canvas");
      shadeStamp.width = 128;
      shadeStamp.height = 32;
      const g = shadeStamp.getContext("2d");
      g.scale(4, 1);
      const falloff = g.createRadialGradient(16, 16, 0, 16, 16, 16);
      falloff.addColorStop(0, "#090812ff");
      falloff.addColorStop(0.31, "#080611ce");
      falloff.addColorStop(0.68, "#09081056");
      falloff.addColorStop(1, "#09081000");
      g.fillStyle = falloff;
      g.fillRect(0, 0, 32, 32);
    }
    const a = c.globalAlpha;
    const mid = (pins[0] + pins[2]) / 2;
    const width = 81 + Math.abs(pins[2] - pins[0]);
    c.globalAlpha = a * (0.41 - 0.23 * clamp(air / 33));
    c.drawImage(shadeStamp, mid - width / 2, -7.8, width, 15.6);
    for (let side = 0; side < 4; side += 2) {
      const lift = pins[side + 1] + air;
      if (lift >= 14) continue;
      const reach = 16.33 + lift * 0.221;
      c.globalAlpha = a * 0.92 * (1 - lift / 14);
      c.drawImage(shadeStamp, pins[side] - reach, side ? -3.81 : -4.6, reach * 2, 8.43);
    }
    c.globalAlpha = a;
  }

  // One quarter-scale mask, reused by all four actors and both canvases.
  // The emitter lights the side facing the blow. Subtracting the offset
  // silhouette keeps the centre muted, including during overlapping casts.
  const mist = ["#a1d7f2", "#ffba70", "#b6baff", "#95deec"];
  let silver;
  function glint(c, stage, id, frame, atlas, x, y, body) {
    const lane = id < 6 ? id % 3 : 0;
    const scale = Crew.build[id];
    let power = 0,
      source;
    for (const light of stage.lights) {
      const distance = Math.hypot(x - light.x, y - 87 * scale - light.y);
      const value = light.power * clamp(1 - distance / light.r);
      if (value > power) {
        source = light;
        power = value;
      }
    }
    // Resolve the sky separately. A weak passing spark should not
    // switch off the moon or turn the entire figure orange in one frame.
    if (!stage.mini) rim(c, stage, id, frame, atlas, x, y, body, null, lane);
    if (power > 0.016 && (!stage.mini || power >= 0.072))
      rim(c, stage, id, frame, atlas, x, y, body, source, lane);
  }
  function rim(c, stage, id, frame, atlas, x, y, body, source, lane) {
    const scale = Crew.build[id], res = Crew.actors[id].scale;
    const [sx, sy, w, h, left, foot] = frame;
    const width = Math.ceil(w / 4),
      height = Math.ceil(h / 4);
    if (!silver) {
      silver = document.createElement("canvas");
      silver.width = silver.height = 128;
    }
    if (silver.width < width) silver.width = width;
    if (silver.height < height) silver.height = height;
    const g = silver.getContext("2d"),
      mask = shadow(atlas);
    const factor = scale * (id >= 6 ? -1 : 1);
    const dx = source ? (source.x - x) / factor - body.x : 0;
    const dy = source ? (source.y - y) / scale + body.h : 0;
    const sky = stage.route === 1 ? 480 : stage.route === 3 ? 580 : 339;
    const cx = source
      ? ((left + res * (dx * body.c + dy * body.s)) * width) / w
      : width * 0.5 + (sky - x) / (factor * 3);
    const cy = source ? ((foot + res * (dy * body.c - dx * body.s)) * height) / h : -height * 0.2;
    const a = Math.atan2(cy - height * 0.5, cx - width * 0.5);
    const shift = source ? 3.25 : 1.52;
    g.clearRect(0, 0, silver.width, silver.height);
    g.drawImage(mask, sx / 4, sy / 4, w / 4, h / 4, 0, 0, width, height);
    g.globalCompositeOperation = "destination-out";
    g.globalAlpha = source ? 0.772 : 0.976 - lane * 0.036;
    g.drawImage(
      mask,
      sx / 4,
      sy / 4,
      w / 4,
      h / 4,
      -Math.cos(a) * shift,
      -Math.sin(a) * shift,
      width,
      height,
    );
    g.globalAlpha = 1;
    g.globalCompositeOperation = "source-in";
    if (source) {
      const glow = g.createRadialGradient(cx, cy, 0, cx, cy, (source.r * res * 0.25) / scale);
      glow.addColorStop(0, source.color);
      glow.addColorStop(0.41, source.color + "ad");
      glow.addColorStop(1, source.color + "00");
      g.fillStyle = glow;
    } else {
      const falloff = g.createLinearGradient(0, 0, 0, height);
      const tint = mist[stage.route];
      falloff.addColorStop(0, tint);
      falloff.addColorStop(0.32, tint + "d9");
      falloff.addColorStop(0.82, tint + "33");
      falloff.addColorStop(1, tint + "74");
      g.fillStyle = falloff;
    }
    g.fillRect(0, 0, width, height);
    g.globalCompositeOperation = "source-over";
    c.save();
    c.globalAlpha *= source ? Math.min(1, source.power * 0.924) : 0.38 + lane * 0.018;
    c.globalCompositeOperation = "screen";
    c.drawImage(silver, 0, 0, width, height, -left / res, -foot / res, w / res, h / res);
    c.restore();
  }
  function illuminate(stage, x, y, color, power, r) {
    if (stage.feedback && power > 0.014)
      stage.lights.push({ x, y, color, power: power * (stage.feedback > 1 ? 1.1 : 1), r });
  }
  // All figures share a fixed vertical and horizontal scale. Crop origin,
  // footing, outfit and casting points are taken from the very same pose.
  const still = { x: 0, h: 0, c: 1, s: 0, phase: null };
  function orient(c, body, lift = 0) {
    c.transform(body.c, body.s, -body.s, body.c, body.x, -lift - body.h);
  }
  function sprite(c, id, frame, x, y, air = 0, actor = null, stage = null, body = still, heel = null) {
    const member = Crew.actors[id],
      atlas = troupe[Crew.sheet(frame)];
    if (!atlas.naturalWidth) return;
    const [sx, sy, w, h, left, foot] = frame;
    const scale = Crew.build[id],
      res = member.scale;
    c.save();
    c.translate(x, y);
    c.scale(id < 6 ? scale : -scale, scale);
    c.save();
    c.globalAlpha *= 0.273 - 0.135 * clamp(air / 26);
    c.transform(1, 0, id < 6 ? 0.326 : -0.326, 0.096, 0, 1);
    orient(c, body, air / scale);
    c.drawImage(
      shadow(atlas),
      sx / 4,
      sy / 4,
      w / 4,
      h / 4,
      -left / res,
      -foot / res,
      w / res,
      h / res,
    );
    c.restore();
    const pose = Crew.guide(frame);
    const pins = [...Crew.point(body, pose[0], pose[1]), ...Crew.point(body, pose[2], pose[3])];
    footing(c, pins, air / scale);
    if (stage?.gait && heel) {
      const { foot, age } = heel;
      Scenic.heel(c, stage.route, pins[foot], foot ? 0.45 : -0.47, -1, age, id % 3 ? 0.31 : 0.49);
    }
    if (stage?.gait && body.phase != null) {
      Scenic.footfall(
        c,
        stage.route,
        pins,
        body.phase / member.clips.run.length,
        toes[id],
        (body.fade ?? 1) *
          (id >= 6 ? 0.76 : id === 3 ? 0.93 : id === 0 ? 0.82 : id % 3 === 1 ? 0.59 : 0.47),
        stage.back,
      );
    }
    orient(c, body, air / scale);
    if (stage && !stage.mini) {
      // A short, cool contact shadow separates the silhouette from
      // distant spray without adding a hard line to the lit contour.
      const alpha = c.globalAlpha;
      c.globalAlpha *= 0.33;
      c.drawImage(
        shadow(atlas), sx / 4, sy / 4, w / 4, h / 4,
        -left / res + 0.74, -foot / res + 1.36, w / res, h / res,
      );
      c.globalAlpha = alpha;
    }
    c.drawImage(atlas, sx, sy, w, h, -left / res, -foot / res, w / res, h / res);
    if (actor) Cast.equipment(c, actor, frame, pose, stage?.mini, Crew.clasp(frame));
    if (stage) glint(c, stage, id, frame, atlas, x, y - air, body);
    c.restore();
  }
  // Keep the trail in the room, not in the current actor's coordinates.
  // Sampling the previous lunges matters on long approaches and jump hits.
  const counterStep = Scenic.counterStep;
  function trail(c, points, fresh) {
    const [x, y] = points[0];
    if (fresh) c.moveTo(x, y);
    else c.lineTo(x, y);
    for (let i = 0; i < points.length - 1; i++) {
      const a = points[Math.max(0, i - 1)],
        b = points[i],
        d = points[i + 1],
        e = points[Math.min(i + 2, points.length - 1)];
      c.bezierCurveTo(
        b[0] + (d[0] - a[0]) / 6,
        b[1] + (d[1] - a[1]) / 6,
        d[0] - (e[0] - b[0]) / 6,
        d[1] - (e[1] - b[1]) / 6,
        d[0],
        d[1],
      );
    }
  }
  function streak(c, id, frame, x, y, color, fade, motion) {
    if (fade <= 0) return;
    const clip = Crew.actors[id].clips.attack,
      k = clip.indexOf(frame);
    const beats = Crew.timeline.attack;
    if (k < 0 || beats[k] < -0.09 || beats[k] > 0.196) return;
    const scale = Crew.build[id],
      dir = id < 6 ? 1 : -1;
    // Keep the ribbon's lifetime in beats. More exposures on the fast
    // upswing refine its path without shortening it at the point of impact.
    const tail = Math.max(-0.124, beats[k] * 0.5 - 0.1);
    let from = k - 1;
    while (from > 0 && beats[from - 1] >= tail) from--;
    const contact = [],
      root = [],
      double = [];
    for (let i = from; i <= k; i++) {
      const row = clip[i],
        time = beats[i];
      let dx = 0,
        dy = 0,
        body = motion.body;
      if (i !== k) {
        const age = id >= 6 ? time : Scenic.swingAge(time, motion.shift);
        body = Crew.balance(id, row, { d: age, pose: time });
        if (id >= 6) {
          const step = counterStep(time);
          dx = ((step - motion.step) * motion.advance) / scale;
          dy = (motion.air - Scenic.spring(step, motion.advance)) / scale;
        } else {
          const before = Scenic.lunge(id, motion.gap, motion.rise, age, motion.pin);
          dx = before.stride - motion.stride;
          dy = motion.air - before.air;
        }
      }
      const [tx, th] = Crew.point(body, row[8], row[9]);
      const u = (time - beats[from]) / (beats[k] - beats[from]),
        px = dx + tx,
        py = dy - th;
      // For the morning star the second anchor belongs to the other hand.
      const wrist = id === 3 ? Crew.guide(row) : null;
      const [wx, wh] = Crew.point(body, wrist ? wrist[6] : row[10], wrist ? wrist[7] : row[11]);
      const q = (id === 0 ? 0.196 : id === 3 ? 0.23 : 0.107) * (0.14 + 0.86 * u);
      const vx = (wx - tx) * q;
      const vy = (th - wh) * q;
      contact.push([px, py]);
      root.push([px + vx, py + vy]);
      if (motion.double) double.push([px + 1.73 * vx, py + 1.73 * vy]);
    }
    c.save();
    c.translate(x, y);
    c.scale(dir * scale, scale);
    const [a, b] = contact[0],
      [u, v] = contact.at(-1);
    const edgeLight = c.createLinearGradient(a, b, u, v);
    edgeLight.addColorStop(0, color + "00");
    edgeLight.addColorStop(0.42, color + "75");
    edgeLight.addColorStop(0.92, color);
    edgeLight.addColorStop(1, "#fff1cd");
    c.fillStyle = c.strokeStyle = edgeLight;
    c.lineCap = "round";
    c.globalCompositeOperation = "lighter";
    const alpha = c.globalAlpha * fade;
    c.globalAlpha = alpha * (motion.mini ? 0.235 : 0.321);
    c.beginPath();
    trail(c, contact, true);
    trail(c, root.reverse(), false);
    c.closePath();
    c.fill();
    c.beginPath();
    trail(c, contact, true);
    if (!motion.mini) {
      // A glancing reflection runs along the outside of the cut. Keep
      // its fine edge on the same spline as the measured weapon tip.
      c.globalAlpha = alpha * 0.098;
      c.lineWidth = id === 3 ? 7.2 : 5.1;
      c.stroke();
    }
    c.globalAlpha = alpha * 0.78;
    c.lineWidth = motion.mini ? 2.11 : 1.64;
    c.stroke();
    if (!motion.mini && contact.length > 2) {
      const edge = contact.map(([x, y], i) => {
        const [a, b] = root[root.length - 1 - i];
        return [x + (a - x) * 0.65, y + (b - y) * 0.65];
      });
      c.globalAlpha = alpha * 0.39;
      c.lineWidth = 0.82;
      c.beginPath();
      trail(c, edge, true);
      c.stroke();
    }
    if (motion.double) {
      c.globalAlpha = alpha * 0.496;
      c.lineWidth = motion.mini ? 1.5 : 0.854;
      c.beginPath();
      trail(c, double, true);
      c.stroke();
    }
    c.restore();
  }

  // A shallow graze and a head-on blow shouldn't make the same star.
  // Keep the metal visible at the point of contact. Sparks follow the
  // incoming tangent and immediately open out from the tip.
  function glance(c, x, y, tint, u, theta, size, stage, id) {
    if (u < 0 || u >= 1) return;
    const { mini, feedback } = stage;
    const alpha = c.globalAlpha;
    c.save();
    c.translate(x, y);
    c.rotate(theta);
    c.scale(size, size);
    c.save();
    c.scale(1.13, 0.69);
    light(c, 0, 0, feedback ? 14 : 9, tint, (feedback ? 0.54 : 0.196) * (1 - u) ** 2);
    c.restore();
    if (feedback) {
      // The tiny core marks the exact touch. The reflected streak opens
      // out only afterwards so the contact point remains legible at rest.
      const cast = mini ? 0 : clamp((u - 0.084) * 5.4);
      const sweep = cast * (1 - u);
      if (sweep > 0) {
        c.save();
        c.scale(1.67, 0.84);
        light(c, 0, 0, 29, tint, 0.37 * sweep);
        c.restore();
        c.globalCompositeOperation = "lighter";
        c.globalAlpha = alpha * sweep * 0.57;
        Cast.poly(c, tint, [-17, 0, -2, -1.45, 8, -0.89, 30, 0, 3, 1.69, -4, 1.04]);
      }
      const count = mini ? 4 : size > 1 ? 10 : 7;
      c.globalCompositeOperation = "screen";
      for (let i = 0; i < count; i++) {
        const z = (id + 1.628) * 6.95 + i * 3.276,
          seed = 0.5 + 0.5 * Math.sin(z * 5.77);
        const angle = (i % 2 === 0 ? -1 : 1) * (0.135 + 1.627 * seed + (i === 3 ? 0.958 : 0));
        const reach = 2.644 + 0.627 * i + (11 + 17 * seed) * u + cast * u * 21;
        const len = (4 + Math.cos(z * 5.821) * 2.75) * (1 + u * 0.35) + sweep * (4 + 17 * seed);
        const width = (mini ? 1.39 : 0.723) + 0.395 * seed + sweep * 0.63;
        c.save();
        c.rotate(angle);
        c.globalAlpha = alpha * (1 - u) ** (mini ? 1.62 : 1.03) * (feedback > 1 ? 1 : 0.91);
        Cast.poly(c, i % 3 ? tint : "#fff2c3", [
          reach - 1,
          0,
          reach + len * 0.63,
          -width,
          reach + len,
          0,
          reach + len * 0.82,
          width,
        ]);
        c.restore();
      }
      if (id === 5 || size > 1.18) {
        c.globalAlpha = alpha * (1 - u) ** 1.447 * 0.544;
        Cast.arc(c, 1, 0, 5 + 19 * u, -1.04, 1.36, tint, mini ? 2.429 : 1.36);
      }
    }
    c.restore();
  }

  function pulse(c, x, y, color, u, size = 55) {
    if (u < 0 || u > 1) return;
    c.save();
    c.globalCompositeOperation = "lighter";
    c.globalAlpha *= (1 - u) * 0.8;
    c.strokeStyle = color;
    c.lineWidth = 5 * (1 - u) + 0.4;
    c.beginPath();
    c.arc(x, y, 9 + size * Math.sqrt(u), 0, tau);
    c.stroke();
    c.restore();
  }
  // The leading edge of each pulse reaches the enemy on its actual beat.
  // The echoes trail behind the strings; none pass through the musician.
  function loft(id, stage, ey) {
    // Leave a lane above the front helmet for arrows and cast ice. A tall
    // airborne target supplies part of this height on its own.
    const rise = id === 1 ? 42 : id === 2 ? 55 : id === 5 ? 27 : 0;
    return Math.max(0, rise - Math.max(0, stage.ground - ey - 100) * 0.5);
  }
  function chord(c, actor, x, y, dx, dy, q, stage) {
    const tone = Cast.talent(actor);
    const count = stage.feedback ? (actor.trait === 0 ? 4 : 3) : 1;
    c.save();
    c.lineCap = "round";
    const alpha = c.globalAlpha;
    for (let i = count - 1; i >= 0; i--) {
      const u = q - i * 0.059;
      if (u <= 0) continue;
      const strength = clamp(u * 11) * clamp((1.13 - u) * 5.6);
      const r = (19 + 9 * Math.sin(u * Math.PI) - 2.23 * i) * Math.sqrt(strength);
      const cx = x + dx * u,
        cy = y + dy * u - loft(5, stage, y + dy) * Math.sin(Math.PI * u);
      c.globalAlpha = alpha * strength * (1 - i * 0.217);
      const g = c.createLinearGradient(cx, cy - r, cx, cy + r);
      g.addColorStop(0, tone + "00");
      g.addColorStop(0.295, tone);
      g.addColorStop(0.51, i === 0 ? "#ffedc6" : tone);
      g.addColorStop(0.752, tone);
      g.addColorStop(1, tone + "00");
      Cast.arc(c, cx - r, cy, r, -1.133, 1.133, g, (stage.mini ? 4.6 : 2.84) - i * 0.49);
      if (i === 0 && stage.feedback) {
        light(c, cx, cy, 11, tone, 0.435);
        Cast.arc(c, cx - r * 1.345, cy, r * 1.235, -0.81, 0.81, tone + "94", 1.03);
      }
      if (actor.trait === 1 && !stage.mini && i > 0)
        Cast.note(c, cx - 6, cy + r * 0.82 * Math.sin(u * 6 + i * 2.4), 0.145 + 0.33 * i, 7.4, tone);
    }
    c.restore();
  }
  function arrow(c, tone, mini) {
    const { poly, line } = Cast;
    line(c, "#35251c", mini ? 4.4 : 2.71, -60, 0, -3, 0);
    line(c, mini ? "#e4d7b4" : "#c5b98c", mini ? 2.7 : 1.25, -60, -0.43, -3, -0.43);
    poly(c, "#37413a", [0, 0, -12, 4.62, -8, 0, -12, -4.652], "#131c23", 0.694);
    poly(c, "#dfede4", [0, 0, -12, -4.652, -8, 0]);
    poly(c, "#8da0a5", [0, 0, -12, 4.62, -8, 0]);
    line(c, "#dfba74", 2, -11, -1.284, -11, 1.284);
    for (const k of [-1, 1])
      poly(c, k < 0 ? tone : "#477256", [-41.3, 0, -50.5, 4.005 * k, -59.46, 4.74 * k, -56.26, 0]);
    line(c, "#f3cf94", 1.44, -59, -1.073, -59, 1.073);
  }
  function projectile(c, actor, x, y, q, ex, ey, stage) {
    if (q < 0 || q > 1) return;
    const { id, trait } = actor;
    const { mini, feedback } = stage;
    const dx = ex - x,
      dy = ey - y;
    if (id === 5) {
      chord(c, actor, x, y, dx, dy, q, stage);
      return;
    }
    const tone = Cast.talent(actor);
    const arc = loft(id, stage, ey);
    const progress = q * Math.PI;
    const px = x + dx * q,
      py = y + dy * q - arc * Math.sin(progress);
    let angle = Math.atan2(dy - arc * Math.PI * Math.cos(progress), dx);
    if (id === 1 && q < 0.19) {
      const wrist = Crew.guide(Crew.strike(id));
      const shot = Crew.strike(id);
      const release = Math.atan2(wrist[7] - shot[13], shot[12] - wrist[6]);
      angle = release + ((angle - release) * q) / 0.19;
    }
    const { poly, line } = Cast;
    c.save();
    c.translate(px, py);
    c.rotate(angle);
    c.lineJoin = "round";
    const length = Math.min(dx * q, id === 4 ? 93 : 79);
    if (feedback && length > 1) {
      const g = c.createLinearGradient(-length, 0, 0, 0);
      g.addColorStop(0, tone + "00");
      g.addColorStop(1, tone + (id === 1 ? "60" : "da"));
      const wide = id === 4 ? 2.23 : id === 2 ? 5.69 : 2.94;
      poly(c, g, [-length, 0, -2, -wide, 0, 0, -2, wide]);
    }
    if (id === 1) {
      arrow(c, tone, mini);
      if (feedback && trait === 0) {
        c.globalAlpha *= Math.sin(progress);
        for (let j = 0; j < (mini ? 2 : 4); j++) {
          const h = 14 + j * 16;
          if (h > length) continue;
          Cast.petal(
            c,
            -h,
            Math.sin(q * 8 + j * 3.12) * (j * 1.38 + 5.88),
            3.323 - 0.718 * Math.sin(j * 4.46),
            8.3 - j,
            tone,
          );
        }
      } else if (feedback && trait === 1) {
        line(c, tone, 1.2, -8.184, -2.81, 0, 0);
      }
    } else if (id === 2) {
      if (feedback) light(c, -11, 0, 19, "#74c9ff", 0.51);
      poly(c, "#406289", [0, 0, -22, 6.77, -43, 0, -22, -5.795], "#73d1f6", 0.935);
      poly(c, "#a3cbee", [0, 0, -32, 0, -22, -5.795]);
      poly(c, "#5eb5d0", [0, 0, -27, 1.572, -22, 6.77]);
      poly(c, "#ecffff", [0, 0, -31, -0.7, -22, -2.61]);
      if (feedback && trait === 1)
        Cast.arc(c, -29.71, 0, 19.33, -1.315, 1.312, "#c5abffe8", mini ? 3.7 : 2.392);
      if (feedback) {
        const rise = (trait === 0 ? 11.6 : 8.28) * Math.sin(progress);
        for (const side of [-1, 1]) {
          const cy = rise * side;
          poly(c, tone, [-19, cy, -44, cy - 1.958, -51, cy, -36, cy + 2.336]);
          line(c, "#e0f9ff", 0.783, -28, cy, -47, cy - 0.5);
        }
      }
    } else {
      if (feedback) light(c, -3, 0, 11, "#f67738", 0.718);
      poly(c, "#ee8942", [-13, 0, -4, -2.41, 0, 0, -4, 2.424]);
      line(c, "#ffe6a5", mini ? 2.871 : 1.413, -Math.max(7, length * 0.46), -0.177, 0, -0.177);
    }
    c.restore();
  }

  // Solve the visible contact on the scheduled beat, even before the
  // missile launches. Counter lunges and flying targets have their own
  // pivot motion. All coordinates remain in physical stage units.
  function target(plan, stage, hit) {
    const { route, enemy, ground } = stage;
    if (!hit) return { x: enemy - 35, y: stage.ey };
    if (plan.search) return sentries.project(plan, route, enemy, ground, hit);
    if (plan.elite) return Stage.project(plan, route, enemy, ground, hit);
    if (plan.hunt) {
      const { frame, ox, oy } = quarryPose(plan, route, enemy, ground, 0, hit.at, 0, 0, hit);
      const [dx, h] = quarryMarks[route][frame - 10];
      return { x: ox + dx, y: oy - h };
    }
    const counter = plan.counters.find((a) => hit.at > a - 0.383 && hit.at < a + 0.426);
    const d = counter === undefined ? 1 : hit.at - counter;
    const stored = stage.landings.get(hit);
    if (stored) return stored;
    const rescue = stage.incident && FrostWayside.sample(stage.incident, hit.at, stage.front, stage.post, ground);
    const mark = stage.post + (rescue?.impulse ?? 0);
    const deck = ground - (rescue?.lift ?? 0);
    if (route === 3) {
      const phase = counter === undefined ? 0.05 : 0.36 + d;
      const clock = stage.start + Scenic.tick(hit.at) * 8;
      const { index, px, py, scale } = flight(
        mark - counterStep(d) * drakeReach,
        deck,
        clock,
        phase,
        false,
        plan.boss,
      );
      const [dx, h] = brows[index];
      const at = { x: px + scale * dx, y: py - scale * h };
      stage.landings.set(hit, at);
      return at;
    }
    // Lunge and flare use the pose at the scheduled crossing. Rescue
    // knockback can move the shaft before or after the steel arrives.
    const id = Crew.foe(route, plan.boss);
    const frame = Crew.enemy(id, 0, false, d, 0, 0);
    const scale = Crew.build[id];
    const advance = Crew.reach(id, mark - stage.front, plan.guard, plan.actors[0]);
    const air = Scenic.spring(counterStep(d), advance);
    const { inset, face } = Crew.profile(frame, (deck - air - stage.ey) / scale);
    const at = { x: mark - counterStep(d) * advance - inset * scale, y: stage.ey, face, anchor: mark };
    stage.landings.set(hit, at);
    return at;
  }
  // Below the waist, follow the lower part of the rigged downswing.
  // The steel reaches the shell on the same beat as the ordinary strike.
  const strikeAt = Crew.timeline.attack.indexOf(0);
  function cut(id, height) {
    const clip = Crew.actors[id].clips.attack;
    for (let i = strikeAt; i < strikeAt + 2; i++) if (height >= clip[i][9] - 0.24) return i;
    return strikeAt + 2;
  }
  function landing(c, stage, id, x, y, age, stride, rise, pin) {
    if (!stage.feedback || stage.mini || age < 0 || Math.abs(stride) < 10) return;
    const back = age >= 0.247;
    const t = back ? age - 0.247 : age;
    if (t > 0.163 || (!back && rise > 0.45)) return;
    const scale = Crew.build[id],
      face = id < 6 ? 1 : -1;
    const stance = back ? Crew.actors[id].guides.attack.at(-1) : Crew.guide(pin);
    const offset = (back ? 0 : stride) + scale * stance[back ? 2 : 0];
    const direction = face * Math.sign(stride) * (back ? -1 : 1);
    const power = Math.min(1, (Math.abs(stride) + (back ? Math.max(0, rise) : 0)) / 72);
    Scenic.heel(
      c,
      stage.route,
      x + face * offset,
      y + (back ? 0.45 : -0.47) * scale,
      direction,
      t,
      power * (back ? 0.68 : 1),
    );
  }
  function incoming(plan, stage, hit, ex, ey = stage.ey) {
    const id = hit.id;
    if (hit.lane === 0) {
      const clip = Crew.actors[id].clips.attack;
      const n = cut(id, stage.ground - ey);
      const begin = clip[n - 1],
        strike = clip[n];
      return Math.atan2(begin[9] - strike[9], strike[8] - begin[8]);
    }
    const strike = Crew.strike(id);
    const from = stage.lead + plan.orders.offset[hit.lane] + strike[12];
    const rise = stage.ground - (hit.lane === 1 ? 3 : 7) - strike[13];
    const arc = loft(id, stage, ey);
    return Math.atan2(ey - rise + arc * Math.PI, ex - from);
  }

  function support(c, actor, x, y, t, p, plan, walk, stage) {
    const { mini, feedback } = stage;
    const id = actor.id;
    if (walk) {
      const { frame, body, offset, heel } = march(id, t, stage);
      sprite(c, id, frame, x + offset, y, 0, actor, stage, body, heel);
      return;
    }
    const color = Q.party[id].color;
    const shot = plan.hits.find((h) => h.id === id && p > h.launch - 0.26 && p < h.at + 0.23);
    const d = shot ? p - shot.launch : -1;
    const frame = shot ? Crew.cast(id, d) : Crew.travel(id, t, false);
    const body = Crew.balance(id, frame, { t, d, pose: Crew.castAge(d), feedback });
    const [mx, mh] = Crew.point(body, frame[12], frame[13]);
    if (shot && (id === 2 || id === 4 || id === 5)) {
      const hot =
        id === 4
          ? d >= 0
            ? 0.79 * clamp(1 - d / 0.154) ** 2
            : 0
          : (id === 2 ? 0.44 : 0.247) * clamp(1 - Math.abs(d) / (d < 0 ? 0.26 : 0.15));
      illuminate(stage, x + mx, y - mh, color, hot, id === 4 ? 166 : 121);
    }
    sprite(c, id, frame, x, y, 0, actor, stage, body);
    if (!shot) return;
    const aim = target(plan, stage, shot);
    const { x: ex, y: ey } = aim;
    const from = Crew.strike(id);
    const sx = x + (d < 0 ? mx : from[12]),
      sy = y - (d < 0 ? mh : from[13]);
    if (id === 5) {
      c.save();
      c.translate(x, y);
      orient(c, body);
      Cast.support(c, actor, frame, Crew.guide(frame), 0, 0, sx, sy, ex, ey, d, feedback, mini);
      c.restore();
    } else {
      // Barrel flash follows the recoiling weapon. Free smoke and the
      // projectile both keep their release point in the room.
      let current = frame;
      if (id === 4 && d >= 0 && feedback) {
        current = frame.slice();
        [current[8], current[9]] = Crew.point(body, frame[8], frame[9]);
        [current[10], current[11]] = Crew.point(body, frame[10], frame[11]);
        current[12] = mx;
        current[13] = mh;
      }
      Cast.support(c, actor, current, Crew.guide(frame), x, y, sx, sy, ex, ey, d, feedback, mini);
    }
    projectile(c, actor, sx, sy, d / (shot.at - shot.launch), ex, ey, stage);
    if (id === 1 && stage.ordinary && feedback && p > shot.at && p < shot.at + 0.18 && !shot.absorbed)
      stage.arrow = {
        age: p - shot.at,
        angle: incoming(plan, stage, shot, ex),
        tone: Cast.talent(actor),
        x: ex - (aim.anchor ?? stage.enemy),
      };
  }
  // The opponent is drawn first. Solve the leader once so the weapon,
  // breath or paw can share the exact point the reaction will expose.
  function vanguard(plan, t, p, walking, stage) {
    const { lead: x, ground: y, feedback } = stage;
    const id = plan.actors[0],
      shot = plan.hits.find((h) => h.lane === 0 && p > h.at - 0.39 && p < h.at + 0.43);
    const reply = plan.counters.find((a) => p > a - 0.394 && p < a + 0.24);
    const counter = reply !== undefined && p >= reply ? reply : undefined;
    const defended = plan.hunt
      ? plan.hunt.responses.some((a) => a.at === reply && a.parry && !a.broken)
      : plan.guard;
    const d = shot ? p - shot.at : 2;
    const { x: ex, y: ey } = target(plan, stage, shot);
    const n = cut(id, y - ey);
    const pin = Crew.actors[id].clips.attack[n];
    const shift = Crew.timeline.attack[n];
    const pose = Scenic.swing(Crew.opening(p, d), shift, Crew.timeline.attack[n - 1]);
    const { stride, air } = Scenic.lunge(id, ex - x, y - ey, d, pin);
    const age = counter === undefined ? -1 : p - counter;
    const hurt = Crew.recoil(age, defended) * (feedback ? 1 : 0.45);
    // The rig leans back over a planted heel during windup. Sliding
    // that heel backwards a second time makes it snap when seeking.
    const hx = x + stride - hurt * clamp((Math.abs(d) - 0.051) / 0.07) * (defended ? 8 : 19);
    const step = walking ? march(id, t, stage, age, defended) : null;
    const frame = step?.frame ?? Crew.lead(id, t, pose, age, defended);
    const body = step?.body ?? Crew.balance(id, frame, { t, d, pose, hurt: age, feedback });
    let mark = null;
    if (reply !== undefined) {
      // Project the neutral first exposure. An interrupted hunt has no
      // entry in counters, even if that turn was going to be a parry.
      const [arm, high] = Crew.block(Crew.lead(id, 0, 2, 0, defended), defended);
      const entryX = stage.front + arm, entryY = y - high;
      mark = { x: entryX, y: entryY, entryX, entryY };
      if (counter !== undefined) {
        const [ix, iy] = Crew.point(body, ...Crew.block(frame, defended));
        mark.x = hx + ix;
        mark.y = y - air - iy;
      }
    }
    return {
      id, shot, counter, defended, d, ex, ey, pin, shift, stride, air, age, hx, frame, body, mark, heel: step?.heel,
    };
  }
  function duel(c, plan, p, walking, advance, actor, stage, lead) {
    const { mini, feedback, lead: x, ground: y } = stage;
    const { id, shot, counter, defended, d, ex, ey, pin, shift, stride, air, age, hx, frame, body, mark } = lead;
    if (walking) sprite(c, id, frame, x + advance, y, 0, actor, stage, body, lead.heel);
    else {
      if (counter !== undefined && !mini && feedback) {
        Scenic.shock(c, stage.route, x, y, age, defended ? 0.72 : 0.85, -1);
      }
      if (shot) landing(c, stage, id, x, y, d, ex - x - pin[8], y - ey - pin[9], pin);
      if (shot && feedback)
        streak(
          c,
          id,
          frame,
          hx,
          y - air,
          shot.finish ? "#ffeb9b" : id === 3 ? "#ffdd85" : "#e99143",
          clamp(1 - Math.abs(d) / 0.23) * Math.min(1, feedback),
          {
            gap: ex - x,
            rise: y - ey,
            stride,
            air,
            mini,
            body,
            pin,
            shift,
            double: id === 0 && actor.trait === 0,
          },
        );
      if (shot) {
        const [tip, height] = Crew.point(body, frame[8], frame[9]);
        illuminate(
          stage,
          hx + tip,
          y - air - height,
          Q.party[id].color,
          (shot.finish ? 0.61 : 0.364) * clamp(1 - Math.abs(d) / 0.161),
          148,
        );
      }
      if (counter !== undefined && defended) {
        const [ix, iy] = Crew.point(body, frame[10], frame[11]);
        illuminate(stage, hx + ix, y - air - iy, "#9de2ff", 0.53 * clamp(1 - (p - counter) / 0.151), 119);
      }
      sprite(c, id, frame, hx, y, air, actor, stage, body);
      c.save();
      c.translate(hx, y - air);
      orient(c, body);
      Cast.front(
        c,
        actor,
        frame,
        Crew.guide(frame),
        0,
        0,
        shot && Crew.actors[id].clips.attack.includes(frame) ? shot : null,
        d,
        defended && counter !== undefined ? (p - counter) / 0.24 : -1,
        feedback,
        mini,
      );
      c.restore();
    }
    if (counter !== undefined) {
      const u = age / 0.26;
      const { x: sx, y: sy } = mark;
      if (defended) {
        if (id !== 3 && feedback) pulse(c, sx, sy, "#83ebff", u, 23);
        text(c, plan.search ? "护灯" : "格挡", x - 5, y - 154 - 32 * u, 20, "#81e7ff");
      }
      if (feedback)
        glance(
          c,
          sx,
          sy,
          defended ? "#a0e1ff" : "#fe9954",
          u * 1.74,
          2.544,
          defended ? 1.26 : 1,
          stage,
          -1,
        );
    }
  }
  function adversary(c, plan, x, y, t, p, walk, age, dead, last, front, stage, mark) {
    const { route, feedback } = stage;
    const attack = plan.counters.find((a) => p > a - 0.383 && p < a + 0.426);
    const d = attack === undefined ? 1 : p - attack;
    const step = counterStep(d);
    const drake = route === 3,
      id = drake ? 0 : Crew.foe(route, plan.boss);
    const force =
      (last?.finish ? 1.34 : last?.crit ? 1.19 : last?.lane ? 0.72 : 1) *
      (plan.boss ? 0.62 : route === 1 ? 0.73 : 1);
    let recoil;
    if (drake) {
      const hurt = clamp(age / 0.225);
      const settle = 1 - clamp((age - 0.1) / 0.27);
      const heel = settle * Math.sin(clamp((age - 0.09) / 0.28) * Math.PI);
      recoil = (hurt > 0 && hurt < 1 ? Math.sin(hurt * Math.PI) * 17 * force : 0) - heel * force * 5;
    } else recoil = Crew.recoil(age, false, !!last?.finish) * 17 * force * (feedback ? 1 : 0.45);
    const advance = drake ? drakeReach : Crew.reach(id, x - front, plan.guard, plan.actors[0]);
    const rx = x - step * advance + recoil * (1 - step) + (drake ? dead * 52 : 0);
    c.save();
    c.globalAlpha = 1 - clamp((dead - 0.653) / 0.347) ** 2;
    if (drake) {
      // Hold the addressed wing through a hit-stop. Without this the next
      // wing beat can drag the head off a missile during the contact frame.
      const hold = last && feedback && age < 0.072 ? age * clamp((0.072 - age) / 0.045) : 0;
      const beat = hold ? stage.start + 8 * Scenic.tick(p - hold) : t;
      const phase = attack === undefined ? 0.05 : 0.36 + d - hold;
      fly(c, rx, y + dead * 25, beat, phase, walk, plan.boss, d, mark, stage);
    } else {
      const moving = walk && !dead ? march(id, t, stage) : null;
      const next = last && !dead ? plan.hits.find((hit) => hit.at > p) : null;
      const frame = moving?.frame ?? Crew.enemy(id, t, false, d, age, dead, next ? next.at - p : Infinity);
      const body = moving?.body ?? Crew.balance(id, frame, { t, d, hurt: age, force, feedback, dead });
      const air = dead || walk ? 0 : Scenic.spring(step, advance);
      if (!dead && !walk && attack !== undefined)
        landing(c, stage, id, x, y, d, advance, 0, Crew.strike(id));
      const tint = ["#efb453", "#ff8041", "#87d3ff"][route];
      if (feedback && attack !== undefined && !dead) {
        if (d < -0.051) {
          const [tip, high] = Crew.point(body, frame[8], frame[9]);
          light(
            c,
            rx - Crew.build[id] * tip,
            y - air - Crew.build[id] * high,
            31,
            tint,
            0.37 * clamp((d + 0.37) * 4),
          );
        } else
          streak(c, id, frame, rx, y - air, tint, 0.81 * clamp(1 - Math.abs(d) / 0.196), {
            air,
            step,
            body,
            advance,
            mini: stage.mini,
          });
      }
      if (stage.arrow && !dead && step === 0) {
        const { age, angle, tone, x: entry } = stage.arrow;
        const rest = Crew.actors[id].clips.recoil[0];
        const scale = Crew.build[id];
        const [ax, ah] = Crew.point(
          body,
          frame[6] - rest[6] - entry / scale,
          (y - stage.ey) / scale + 0.5 * (frame[7] - rest[7]),
        );
        c.save();
        c.globalAlpha *= clamp((0.18 - age) / 0.103);
        c.translate(rx - ax * scale, y - ah * scale);
        c.rotate(angle - Math.atan2(body.s, body.c) + Math.sin(age * 167) * 0.104 * clamp(1 - age / 0.08));
        arrow(c, tone, stage.mini);
        c.restore();
      }
      sprite(c, id, frame, rx, y, air, null, stage, body);
    }
    c.restore();
    return rx;
  }
  // A fragment's position is sampled from the encounter phase, not an
  // accumulating particle list. Reopening the canvas, pausing or rendering
  // the picture-in-picture cannot replay physics or advance any rewards.
  const chips = [
    ["#744322", "#e5b36a", "#fff2bd"],
    ["#913c1a", "#ff9337", "#fff2c2"],
    ["#7342b0", "#bc95ff", "#e7dcff"],
    ["#19658f", "#58c9ce", "#e7ffec"],
  ];
  function fragments(c, hit, material, x, y, ground, d, feedback, mini) {
    if (d < 0.004 || d > 0.545 || feedback <= 0) return;
    // Fibres slow sharply in air. The thicker hide pieces tumble more
    // quickly and carry farther than frayed wool.
    const soft = material === "cloth" || material === "hide" || material === "leather";
    const cloth = material === "cloth";
    const type = material === "wood" ? 0 : material === "crystal" ? 2 : material === "scale" ? 3 : 1;
    const [dark, tone, flash] = soft
      ? cloth ? ["#50314c", "#bb7e8f", "#f8d5b7"] : ["#492a1c", "#ad7642", "#f2c986"]
      : material === "bronze" ? ["#873613", "#fbc574", "#fff5ce"] : chips[type];
    const heavy = hit.crit || hit.finish || hit.shatter;
    const size = heavy ? 1.3 : 1,
      num = mini ? 4 : soft ? (heavy ? 11 : 6) : heavy ? 15 : 8;
    c.save();
    for (let j = 0; j < num; j++) {
      const hash = j * 9.373 + hit.id * 3.15 + hit.at * 6.36;
      const v = 0.5 + 0.5 * Math.sin(hash * 4.315);
      const u = d / (0.366 + 0.17 * v);
      if (u >= 1) continue;
      const h = ground - y + Math.sin(hash * 14) * 3;
      const vx = (j % 5 ? 1 : -1) * (31 + 109 * v) * size;
      const vy = -(18 + 102 * (0.5 + Math.cos(hash * 1.72) * 0.5)) * size;
      const gravity = 266;
      const bounce = (Math.sqrt(vy * vy + 4 * gravity * h) - vy) / (2 * gravity);
      const onFloor = u >= bounce,
        delta = u - bounce;
      const dy = onFloor
        ? Math.min(h, h - (vy + 2 * gravity * bounce) * 0.31 * delta + gravity * delta * delta)
        : vy * u + gravity * u * u;
      const wind = soft ? Math.exp((cloth ? -3.3 : -1.9) * u) : 1;
      const dx = vx * (onFloor ? bounce + delta * 0.61 : u) * (soft ? 0.28 + wind : 1);
      const radius = (1.18 + v * 1.93) * size;
      c.save();
      c.globalAlpha *= clamp((1 - u) * 2.19) * Math.min(1, feedback) * clamp((d - 0.004) / 0.054);
      c.translate(x + dx, y + dy);
      if (hit.shatter && (mini || j % 2 === 0)) {
        // Lamellae break away from the binding. The bright edge travels
        // with the shard and catches light once when it tumbles.
        const { poly, line } = Cast;
        const turn = hash + u * (7.2 + 3 * v);
        c.rotate(turn);
        c.scale(radius, radius);
        poly(c, "#151523", [-1.5, -2.6, 0.8, -2.3, 1.5, 1.1, 0.4, 2, -0.9, 1.4]);
        poly(c, dark, [-1.1, -2.3, 0.5, -2, 1.1, 1, -0.7, 1.1]);
        poly(c, Math.sin(turn) > 0.78 ? flash : tone, [-1.1, -2.3, 0.5, -2, 1.1, 1, 0.3, 0.2]);
        line(c, "#c49159", 0.5, -0.9, 1.1, 1.2, 0.7);
      } else if (soft) {
        const twist = Math.sin(9 * u + hash);
        c.rotate(hash + (cloth ? 4 : 8) * u + twist);
        c.scale(radius, radius * (0.21 + Math.abs(twist) * 0.78));
        c.strokeStyle = j % 3 ? tone : flash;
        c.lineWidth = cloth ? 0.52 : 0.91;
        c.beginPath();
        c.moveTo(-1.56, 0.38);
        c.quadraticCurveTo(0, twist * 2.1, 1.89, 0);
        c.stroke();
        if (cloth) Cast.line(c, tone, 0.31, -1.3, 0.38, -2.8, -twist);
        else Cast.line(c, dark, 0.61, -0.73, twist, 0.53, 0.28);
      } else if (type === 1) {
        // Tangential streaks follow the instantaneous velocity, reversing
        // on a hard bounce. Alloy sparks cool from white to rust.
        c.rotate(
          Math.atan2(
            onFloor ? -(vy + 2 * gravity * bounce) * 0.31 + 2 * gravity * delta : vy + 2 * gravity * u,
            vx,
          ),
        );
        c.globalCompositeOperation = "lighter";
        c.fillStyle = u < 0.23 ? flash : u < 0.71 ? tone : dark;
        c.beginPath();
        c.moveTo(-radius * (7 - 5 * u), 0);
        c.lineTo(0, -radius * 0.44);
        c.lineTo(2, 0);
        c.lineTo(0, radius * 0.44);
        c.fill();
      } else {
        c.rotate(hash + (9 + 4 * v) * u);
        c.scale(radius, radius);
        const len = type === 0 ? 3.22 : type === 2 ? 2.5 : 1.66;
        c.fillStyle = dark;
        c.beginPath();
        c.moveTo(-len, 0);
        c.lineTo(-0.571, -0.923);
        c.lineTo(len, 0);
        c.lineTo(0, 1);
        c.fill();
        c.fillStyle = j % 3 ? tone : flash;
        c.beginPath();
        c.moveTo(-len, 0);
        c.lineTo(0, -0.816);
        c.lineTo(len, 0);
        c.fill();
        if (type === 3) {
          c.strokeStyle = flash;
          c.lineWidth = 0.269;
          c.beginPath();
          c.arc(0, -0.288, 1.057, 0, Math.PI);
          c.stroke();
        }
      }
      c.restore();
    }
    c.restore();
  }
  function freight(c, s, route, scene, k) {
    const w = s.tideworks,
      W = FrostTideworks;
    if (w?.stage !== 3) return;
    const i = w.shift,
      shift = W.shifts[i];
    const info = (scene.freight ??= W.inspect(s, i, route));
    const count = W.ready(w),
      full = count === W.capacity(w, i),
      current = full ? shift.load : w.load[i] % shift.load;
    const predicted = full || s.paused ? current : Math.min(shift.load - current, info.pace) + current;
    const color = W.frames[i].tint,
      seal = predicted >= shift.load;
    const step = clamp((k - 0.871) / 0.129);
    c.save();
    c.translate(17, 417);
    const fade = c.createLinearGradient(0, 0, 590, 0);
    fade.addColorStop(0, "#090e19ef");
    fade.addColorStop(0.87, "#0d171fd9");
    fade.addColorStop(1, "#0d171f00");
    c.fillStyle = fade;
    c.fillRect(0, 0, 590, 47);
    // A small moving brass cart rides the projected section of the track.
    c.fillStyle = "#5c5042";
    c.fillRect(181, 20, 113, 7);
    c.fillStyle = color;
    c.fillRect(181, 20, (113 * current) / shift.load, 7);
    const x = 181 + (113 * (current + (predicted - current) * step)) / shift.load;
    c.fillStyle = "#ffdd90";
    c.fillRect(
      181 + (113 * current) / shift.load,
      20,
      (113 * (predicted - current) * step) / shift.load,
      7,
    );
    c.fillStyle = seal ? "#ffe7ae" : "#ece2cc";
    c.fillRect(x - 6, 11, 12, 9);
    c.fillStyle = "#7b5435";
    c.fillRect(x - 4, 13, 8, 5);
    for (const d of [-1, 1]) {
      c.beginPath();
      c.arc(x + 4 * d, 21, 2.6, 0, tau);
      c.fill();
    }
    text(c, "北堤 · " + shift.name + "班", 12, 31, 21, color, "left");
    text(
      c,
      full
        ? "满舱　" + count + " 单待领"
        : (s.paused ? "休整中" : seal && step > 0.19 ? "本战后到港" : "每战装载 +" + info.pace) +
            "　可领 " +
            count +
            " 单",
      314,
      31,
      20,
      full ? "#ffdf8c" : "#f0dec0",
      "left",
    );
    c.restore();
  }
  // A stopped arrow leaves its tip at the shield for one beat, turns as
  // the shaft slides free, then drops. A piercing hit must not rebound.
  function rebound(c, x, y, floor, d, theta, stage) {
    if (!stage.feedback || d <= 0 || d >= 0.27) return;
    const u = clamp((d - 0.018) / 0.252);
    c.save();
    c.globalAlpha *= clamp((1 - u) * 3.6);
    c.translate(x - 3 - u * 58, y + u * ((floor - y + 19) * u - 19));
    c.rotate(theta + (1.83 - theta) * u + 0.1 * Math.sin(u * 13));
    arrow(c, "#719456", stage.mini);
    c.restore();
  }

  // The contact clock intentionally holds a heavy blow. The bright
  // edge should finish during that pause. Sample the unheld expedition
  // time so a paused frame and a replay still show exactly the same hit.
  function impact(c, plan, p, chapter, elapsed, stage) {
    const { enemy: x, mini, route, ground, feedback } = stage;
    for (const hit of plan.hits) {
      const d = p - hit.at;
      if (d < 0 || d > 0.6) continue;
      const color = Q.party[hit.id].color,
        amount = hit.finish ? 1.55 : hit.crit ? 1.26 : 1;
      const { x: at, y, face } = target(plan, stage, hit);
      if ((!mini || hit.shatter) && !(plan.search && (hit.absorbed || hit.crit || hit.finish)))
        fragments(c, hit, Crew.material(route, plan, hit, face), at, y, ground, d, feedback, mini);
      if (hit.absorbed && !hit.amount && hit.id === 1)
        rebound(c, at, y, ground, d, incoming(plan, stage, hit, at, y), stage);
      const tint = hit.absorbed ? "#88e9ff" : color;
      const duration = feedback
        ? (hit.finish ? 0.142 : hit.crit ? 0.118 : 0.094) + (mini ? 0 : 0.029)
        : 0.037;
      const u = (elapsed - hit.at) / (plan.search ? duration * 0.77 : duration);
      if (u < 1) {
        const size = amount * (plan.search ? 0.804 : 1) * (mini ? 1.073 : 1);
        const aim = incoming(plan, stage, hit, at, y);
        glance(c, at, y, tint, u, aim, size, stage, hit.id);
      }

      // At 175px across, stack-free handoff on each beat leaves room for
      // the actual shot. It also lets both support roles show their hits.
      if (chapter || (mini && hit !== stage.last)) continue;
      const q = d / 0.6;
      c.save();
      c.globalAlpha *= clamp(1.88 - 1.95 * q);
      const lane = mini ? 0 : hit.lane;
      const lens = stage.tracking;
      const through = hit.absorbed && hit.amount;
      let anchor = x;
      let height = stage.ey;
      if (lens) {
        // Undo only the dolly. Impact text stays at its normal type size
        // and retains the direction and timing of the hit underneath.
        c.scale(1 / lens.scale, 1 / lens.scale);
        c.translate(-lens.dx, -lens.dy);
        anchor = x * lens.scale + lens.dx;
        height = Math.max(251, stage.ey * lens.scale + lens.dy);
      }
      const labelX = Math.min(
        lens ? (through ? 973 : 1082) : Infinity,
        anchor + (plan.hunt ? 220 : mini ? 140 : 142) + 23 * q + lane * 19,
      );
      const labelY = plan.hunt
        ? Math.max(175, height + 55 - 38 * q - lane * 47)
        : height - 3 - (mini ? 25 : 46) * q - lane * 55;
      if (through && !mini) text(c, "甲 −" + hit.absorbed, labelX - 47, labelY, 24, "#98eaff", "left");
      text(
        c,
        hit.absorbed && !hit.amount
          ? "甲 −" + hit.absorbed
          : (through && mini ? "破甲 −" : hit.crit ? "暴击 " : "−") + hit.amount,
        labelX + (through && !mini ? 59 : 0),
        labelY,
        (mini ? (through ? 43 : 46) : 27) * amount,
        hit.absorbed && !hit.amount ? "#98eaff" : hit.crit ? "#ffda78" : color,
        through && !mini ? "left" : "center",
      );
      c.restore();
    }
  }

  const prints = new WeakSet();
  function text(c, value, x, y, size, color, align = "center") {
    if (prints.has(c)) return;
    c.font = "700 " + size + 'px "Noto Serif CJK SC",serif';
    c.textAlign = align;
    c.fillStyle = color;
    c.strokeStyle = "#090c17";
    c.lineWidth = 3;
    c.strokeText(value, x, y);
    c.fillText(value, x, y);
  }
  // Each row-pair contains a walk, hovering idle, wind-up, follow-through,
  // two impact strengths and the fully rigged fall. The pivot doesn't drift.
  const H = FrostQuarry,
    sheetWidth = 384,
    sheetHeight = 272;
  function hide(c, i, frame, x, y, scale = 1) {
    const density = hides.naturalWidth === 3840 ? 1.25 : 1;
    const sx = (frame % 8) * sheetWidth,
      sy = (2 * i + (frame >> 3)) * sheetHeight;
    const anchor = [246, 254, 247, 252][i],
      size = scale * [0.934, 0.931, 1.117, 0.887][i];
    c.drawImage(
      hides,
      sx * density,
      sy * density,
      sheetWidth * density,
      sheetHeight * density,
      x - 192 * size,
      y - anchor * size,
      sheetWidth * size,
      sheetHeight * size,
    );
  }
  // Local marks on the near antler, plate, beak and raised claw during
  // counter/normal/heavy responses (poses 10..14). Include the leap in
  // the projection. In particular the owl lifts during its own attack.
  const quarryMarks = [
    [
      [-67, 96],
      [-77, 96],
      [-66, 96],
      [-82, 97],
      [-80, 96],
    ],
    [
      [-73, 101],
      [-73, 101],
      [-73, 101],
      [-73, 101],
      [-65, 87],
    ],
    [
      [-21, 134],
      [-22, 125],
      [-36, 126],
      [-36, 138],
      [-13, 116],
    ],
    [
      [-78, 66],
      [-78, 66],
      [-78, 66],
      [-78, 66],
      [-64, 66],
    ],
  ];
  // Paw and pincer tips in exposure 11, gun aperture and feather root
  // in exposure 8. As with quarryMarks, these are ankle-relative pixels.
  const attacks = [
    [-99, 43],
    [-77, 99],
    [-43, 142],
    [-117, 55],
  ];
  const release = 0.24;
  function volley(c, i, x, y, d, mark, stage) {
    if (!mark || d <= -release || d >= 0.063) return;
    const { mini, feedback } = stage;
    const ice = i === 2;
    const [dx, high] = attacks[i];
    // The launch is between the archer and the sage. Sample that pose
    // once in room coordinates. A later stagger mustn't tow the shot.
    const sx = x + dx, sy = y - high;
    const vx = mark.x - sx, vy = mark.y - sy;
    const q = clamp(1 + d / release);
    const tone = ice ? "#87caff" : "#ff883b";
    const { poly, line } = Cast;
    const fan = feedback && !mini;
    for (let j = fan ? 2 : 0; j >= 0; j--) {
      const side = j === 0 ? 0 : j === 1 ? -1 : 1;
      const u = q * (j ? 0.91 : 1);
      const rise = (ice ? 3 : 19) + (ice ? 31 : 14) * side;
      const px = sx + vx * u;
      const py = sy + vy * u - 4 * rise * u * (1 - u);
      const angle = Math.atan2(vy - 4 * rise * (1 - 2 * u), vx);
      const k = clamp(q * 6) * (j ? (ice ? 0.66 : 0.39) : mini ? 1.28 : 1);
      c.save();
      c.globalAlpha *= j ? clamp((1 - q) * 4.8) : clamp((0.063 - d) / 0.055);
      c.translate(px, py);
      c.rotate(angle);
      c.scale(k, k);
      if (feedback && !j) light(c, -11, 0, 22, tone, ice ? 0.29 : 0.41);
      if (fan) {
        const tail = c.createLinearGradient(-57, 0, -8, 0);
        tail.addColorStop(0, tone + "00");
        tail.addColorStop(1, tone + "b4");
        poly(c, tail, [-57, -1, -9, -5, -5, 0, -9, 4]);
      }
      if (ice) {
        poly(c, "#3b679c", [0, 0, -17, -5, -29, -3, -23, 0, -30, 3, -19, 6], "#9edfff", 0.93);
        poly(c, "#aee8ff", [0, 0, -19, 1, -27, 4, -18, 5]);
        line(c, "#eaffff", 1.26, 0, 0, -33, 0.68);
        if (!mini) {
          line(c, "#83bbf1", 1.19, -11, 0, -19, -4.5);
          line(c, "#cce6ff", 1.13, -17, 0, -25, -3.9);
        }
      } else {
        poly(c, "#ce4320", [0, 0, -5, -6, -27, -7, -17, -3, -37, 1, -11, 7, -4, 5], "#ff9e56", 1);
        poly(c, "#ffb43b", [-0.6, 0, -7, -4, -25, 1, -11, 2, -16, 4, -7, 5]);
        poly(c, "#fff2cd", [-1, 0, -7, -2, -14, 1, -6, 2]);
        if (fan) line(c, "#ffd578", 1.37, -23, 6, -36, 8);
      }
      c.restore();
    }
  }
  // Short, trailing scratches on the wolf's stroke or sea spray lifting
  // from the claw. The *animal* now reaches the shield on this frame.
  function rake(c, i, x, y, frame, d, stage) {
    if (!stage.feedback || stage.mini || d <= -0.092 || d >= 0.08) return;
    const wolf = i === 0;
    const [dx, h] = frame === 11 ? attacks[i] : wolf ? [-92, 30] : [-124, 66];
    c.save();
    c.translate(x + dx, y - h);
    c.globalCompositeOperation = "screen";
    c.globalAlpha *= 0.82 * Math.sin(Math.PI * clamp((d + 0.092) / 0.172));
    for (let j = -1; j <= 1; j++) {
      const edge = wolf ? j * 4.6 - 3 : j * 6.3;
      const rise = wolf ? -29 + j * 9 : 18 + j * 4;
      c.beginPath();
      c.moveTo(0, edge);
      c.quadraticCurveTo(19, edge + 0.77 * rise, 51 + 8 * j, rise);
      c.quadraticCurveTo(17, edge + 0.62 * rise, 0, edge);
      c.fillStyle = wolf ? "#d8ec99" : "#83e4ff";
      c.fill();
    }
    c.restore();
  }
  function quarryPose(plan, i, x, y, t, p, age, dead, last, mark = null) {
    const h = plan.hunt;
    // The longest counter settles at +0.303. Do not substitute a walk
    // cycle while a winning creature is still airborne.
    const exit = h.finish + (h.resolve === 0 ? 0.303 : 0);
    const walk = p < 0, retreat = h.win ? 0 : clamp((p - exit) / 0.6);
    const attack = h.responses.find((a) => p > a.at - 0.394 && p < a.at + 0.31);
    const d = attack ? p - attack.at : 8,
      ready = attack && !attack.broken;
    const step = d < 0 ? clamp((d + 0.166) / 0.139) : 1 - clamp((d - 0.05) / 0.253);
    const stagger = last?.shatter && age < 0.35;
    const hurt = stagger || age < 0.151;
    const reach = ready && (i === 0 || i === 3);
    const u = reach && mark ? clamp((d + 0.15) / 0.15) * clamp((0.232 - d) / 0.187) : 0;
    const push = u * u * (3 - 2 * u);
    const leap = reach ? push : ready ? (i === 2 ? 0.761 : 0.251) * step : 0;
    const hit = ready && d > -0.092 && d < 0.152;
    const frame =
      dead > 0.283
        ? 15
        : hurt && !hit
          ? last.crit || stagger || last.finish
            ? 14
            : 13
          : walk || retreat
            ? Math.floor(t * 11) % 4
            : ready
              ? d < -0.102
                ? 7 + Math.min(2, Math.floor((d + 0.394) * 10.24))
                : d < -0.03
                  ? 10
                  : d < 0.08
                    ? 11
                    : 12
              : 4 + (Math.floor(t * 6) % 3);
    const staggerX = hurt ? Math.sin(Math.PI * clamp(age / (stagger ? 0.35 : 0.151))) * (stagger ? 29 : 18) : 0;
    let ox = x + retreat * 227 + staggerX;
    let oy = y + dead * 16;
    if (push) {
      const [dx, h] = attacks[i];
      // Keep the claw on the moving guard through compression. Release
      // it before the hero raises that arm to start the next downswing.
      const start = clamp((d - 0.045) / 0.067);
      const free = start * start * (3 - 2 * start);
      const px = mark.x + free * (mark.entryX - mark.x);
      const py = mark.y + free * (mark.entryY - mark.y);
      ox += push * (px - dx - ox);
      oy += push * (py + h - oy) - (i === 0 ? 53 : 18) * push * (1 - push);
    } else if (!reach) {
      ox -= leap * 66;
      oy -= Math.sin(leap * Math.PI) * 26;
    }
    return { frame, ox, oy, ready, d, hit, leap, retreat, stagger };
  }
  function quarry(c, plan, i, x, y, mark, t, p, age, dead, last, stage) {
    const { mini, feedback } = stage;
    const spec = H.beasts[i];
    const { frame, ox, oy, ready, d, hit, leap, retreat, stagger } = quarryPose(
      plan,
      i,
      x,
      y,
      t,
      p,
      age,
      dead,
      last,
      mark,
    );
    c.save();
    c.globalAlpha = (1 - dead * dead) * (1 - retreat);
    c.fillStyle = "#0906179c";
    c.beginPath();
    c.ellipse(ox, y + 2, (i === 2 ? 80 : 125) * (1 - 0.27 * leap), 10, 0, 0, tau);
    c.fill();
    const tone = spec.hue;
    if (!mini) light(c, ox, y - 87, 175, tone, 0.118);
    const ranged = i === 2 || i === 1;
    const prep = ranged ? release : 0.095;
    if (!ranged && leap) {
      // Pivot around the striking limb, keeping the crab's rearmost
      // toes on the paving at full extension. The wolf leaves the road.
      const px = ox + attacks[i][0], py = oy - attacks[i][1];
      c.translate(px, py);
      c.rotate((i === 0 ? 0.263 : 0.176) * leap);
      c.translate(-px, -py);
    }
    hide(c, i, frame, ox, oy);
    if (ready && feedback && d < -prep) {
      const u = clamp((d + 0.394) / (0.394 - prep));
      const pin = frame >= 13 ? quarryMarks[i][frame - 10] : ranged ? attacks[i] : i ? [-104, 111] : [-88, 81];
      const mx = ox + pin[0], my = oy - pin[1];
      light(c, mx, my, 19 + u * 13, "#ff9943", 0.41 * u);
      if (!mini) {
        c.globalAlpha *= Math.sin(u * Math.PI);
        Cast.arc(c, mx, my, 37 - 25 * u, 2.19 - u, 3.62, "#ffe5a0", 1.78);
        Cast.arc(c, mx, my, 44 - 32 * u, 3.51, 4.24 + u, "#ffac59", 1.29);
      }
    }
    if (ready) {
      if (ranged) volley(c, i, x, y, d, mark, stage);
      else if (hit) rake(c, i, ox, oy, frame, d, stage);
    }
    c.restore();
    if (stagger && !mini) text(c, "破防", ox + 20, oy - 167 - clamp(age / 0.36) * 31, 26, "#ffdd8d");
  }

  function meter(c, x, y, w, h, u, tint, lag = u) {
    c.fillStyle = "#050914ea";
    c.fillRect(x - 3, y - 3, w + 6, h + 6);
    c.fillStyle = "#4e3541";
    c.fillRect(x, y, w, h);
    c.fillStyle = "#ffe3bc";
    c.fillRect(x, y, lag * w, h);
    c.fillStyle = tint;
    c.fillRect(x, y, u * w, h);
    c.fillStyle = "#ffffff5c";
    c.fillRect(x, y, u * w, 2);
  }
  function huntLedger(c, plan, i, p, last, age, mini, replay, marks) {
    const h = plan.hunt,
      spec = H.beasts[i];
    const act = h.responses.filter((a) => p >= a.at).at(-1),
      latest = act && (!last || act.at > last.at) ? act : last;
    const morale = latest?.resolve ?? h.morale,
      guard = latest?.poise ?? h.armor;
    const hp = last?.hp ?? plan.health;
    const prior = last ? (plan.hits[plan.hits.indexOf(last) - 1]?.hp ?? plan.health) : hp;
    const lag = (hp + (prior - hp) * (1 - clamp(age / 0.241))) / plan.health;
    const y = mini ? 99 : 109;
    const w = mini ? 287 : 285;
    const name = (mini ? "" : H.traits[h.trait] + " · ") + spec.name;
    text(c, name, 1163, y - 9, mini ? 35 : 25, spec.hue, "right");
    if (!mini) text(c, hp, 1163 - w, y - 9, 22, "#ffe6be", "left");
    meter(c, 1163 - w, y, w, 12, hp / plan.health, "#d4463a", lag);
    meter(c, 1163 - w, y + 18, w, 6, guard / h.armor, "#f9bb5a");
    meter(c, 37, y, mini ? 214 : 259, 12, morale / h.morale, "#58ccc8");
    text(
      c,
      "士气" + (mini ? "" : "　" + morale + " / " + h.morale),
      37,
      y - 9,
      mini ? 33 : 23,
      "#b4fbdf",
      "left",
    );
    if (!mini) {
      const next = h.responses.find((a) => p < a.at);
      const heal = latest === last && last?.id === 5 && age < 0.37 ? Scenic.morale(plan, last) : 0;
      const reply = act && p < act.at + 0.445;
      const status = heal
        ? "士气 +" + heal
        : reply
          ? act.broken
            ? "破防打断"
            : act.parry
              ? "架挡成功"
              : "士气 −" + -Scenic.morale(plan, act)
          : next && p > next.at - 0.44
            ? spec.attack + "　蓄势"
            : "";
      if (status)
        text(
          c,
          status,
          169,
          y + 51,
          25,
          heal || (reply && (act.parry || act.broken)) ? "#a5f9ef" : "#ffca88",
        );
      if (p < h.finish)
        text(
          c,
          H.titles[h.tier] + "　·　" + (p < 0 ? "遭遇" : 1 + (last?.turn ?? 0) + " / 4 回合"),
          600,
          103,
          22,
          "#f0d79f",
        );
    }
    if (p >= h.finish) {
      const label = h.win
        ? replay?.trial
          ? "试演 · 击破"
          : "悬赏达成　" + (marks ? spec.mark + " +" + marks : "仓库已满")
        : h.resolve
          ? "目标逃走"
          : "士气耗尽";
      const tint = h.win ? "#ffdd93" : "#ffc2a3";
      c.save();
      const bg = c.createLinearGradient(360, 0, 840, 0);
      bg.addColorStop(0, "#150e1100");
      bg.addColorStop(0.22, "#0d111bf2");
      bg.addColorStop(0.78, "#0d111bf2");
      bg.addColorStop(1, "#150e1100");
      c.fillStyle = bg;
      c.fillRect(360, 69, 480, 64);
      text(c, label, 600, 111, mini ? 37 : 30, tint);
      c.restore();
    }
  }
  const sentries = FrostSentries.create({ text, light, burst, slash, pulse, clamp });
  const rescue = FrostRescue.create({ text, light, burst, pulse });
  const scenes = new WeakMap();
  function paint(canvas, s, mini = false, cue = null, feedback = 1, replay = null) {
    const c = canvas.getContext("2d"),
      k = s.tick,
      l = s.laps,
      route = Frost.route(s),
      image = backgrounds[route];
    const site = s.relics?.sites[route];
    const chapter = replay?.chapter ? replay : null;
    const track = !mini && !chapter && canvas.dataset.lens === "follow";
    const trail = replay ? "" : Q.itinerary.trail(s);
    const handoff = replay ? null : Q.itinerary.handoff(s);
    const leaving = !!trail && Q.itinerary.current(s).legs[0][2] === 1;
    const trace = Tales.signal(s);
    const badge = replay && s.badge !== undefined ? s.badge : Q.badge(s);
    const command = chapter || replay?.trial ? -1 : FrostPennants.active(s);
    const key = [
      route,
      trail,
      handoff?.from,
      leaving,
      site?.running,
      site?.level,
      site?.ways,
      site?.at,
      site?.light,
      l,
      s.party,
      s.company.active,
      s.company.rank,
      s.company.trait,
      s.company.formation,
      s.company.pennants,
      s.company.banner,
      s.company.weave?.ties,
      s.company.drill,
      command,
      command >= 0 && s.pennants.cloth,
      command >= 0 && s.pennants.scraps,
      badge,
      s.company.wins[route] === Q.goals[0],
      s.quarry.tier,
      s.tideworks?.shift,
      s.tideworks?.frame,
      s.tideworks?.stage,
      s.tideworks?.built,
      trace?.wake,
      trace?.flag,
      trace?.proa,
      trace?.marks,
      trace?.route,
    ].join("/");
    let scene = scenes.get(canvas);
    if (!scene || key !== scene.key || replay !== scene.replay) {
      const plan = Tales.decorate(
        s,
        route,
        replay?.plan || FrostRelics.battle(s, route) || H.fight(s, route),
      );
      const cast = Tales.cast(s, route, plan);
      scene = {
        key,
        replay,
        plan,
        cast,
        incident: chapter ? null : FrostWayside.arrange(s, route, plan, cast),
        order: command >= 0 ? FrostPennants.encounter(s, route, plan) : null,
        lap: l,
        landings: new Map(),
        tick: k,
        signal: trail || handoff ? { Q, trail, post: handoff, route, leaving } : null,
        image: plan.elite ? Stage.sheet(route) : null,
        fleet: cast.wake && route === 3 ? (c, t, mini) => Stage.vessel(c, cast, t, mini) : null,
      };
      scenes.set(canvas, scene);
    }
    const { plan, cast, incident } = scene,
      { boss, hunt, search, elite } = plan;
    // Pausing an expedition should free the canvas budget. A freshly
    // decoded sheet, changed wallet or resized window still gets a redraw.
    if (
      s.paused &&
      !replay &&
      [image, ...troupe, hides, drakes].every((img) => img.complete && img.naturalWidth) &&
      (!elite || scene.image?.complete) &&
      (!incident || FrostRescue.ready()) &&
      (!search || sentries.assets()) &&
      !c.isContextLost?.()
    ) {
      const still = [
        k,
        mini,
        track,
        feedback,
        canvas.width,
        canvas.height,
        s.tideworks?.load,
        s.quarry.marks[route],
        s.company.loot[route],
        site?.shards,
        s.tide.glass,
      ].join("/");
      if (scene.still === still) return;
      scene.still = still;
      scene.freight = null;
    } else scene.still = null;
    if (!mini) {
      canvas.dataset.progress = String(k);
      canvas.dataset.round = String(l + 1);
      canvas.dataset.formation = plan.orders.name;
    }
    canvas.dataset.banner = String(s.company.banner);
    canvas.dataset.badge = String(s.company.banner >= 0 ? badge : 0);
    canvas.dataset.weave = String(s.company.weave?.ties[s.company.banner] ?? 0);
    canvas.dataset.captain = elite ? plan.name : "";
    canvas.dataset.incident = incident?.title || "";
    canvas.dataset.rescue = String(incident?.mode || 0);
    canvas.dataset.pennant = String(scene.order?.id ?? -1);
    canvas.dataset.interceptor = String(incident?.main.id ?? -1);
    canvas.dataset.pairs = cast.pairs.map((p) => p.name).join(" ");
    canvas.dataset.beacon = cast.call?.skill || "";
    canvas.dataset.route = String(route);
    canvas.dataset.trail = trail;
    canvas.dataset.transfer = handoff && k < 0.66 ? handoff.from + ":" + route : "";
    canvas.dataset.hunt = String(hunt?.tier || 0);
    canvas.dataset.search = String(search ? search.at + 1 : 0);
    if (!mini && !chapter) {
      // Remember the rendered frame, which can precede the settlement clock.
      // No bitmap copy, reroll or sound is needed on live frames.
      scene.subject = s;
      scene.feedback = feedback;
      scene.badge = badge;
      scene.track = track;
      scene.route = route;
    }
    tableau(canvas, s, scene, mini, cue, feedback, route, badge, track, k, false);
  }
  // A fresh canvas reuses the finished actors and their contact time. Its
  // taller field leaves both sides of the crossing in a 16:9 painting.
  paint.miniature = (canvas) => {
    const src = scenes.get(canvas);
    if (!src?.subject) return null;
    const print = document.createElement("canvas");
    print.width = 1800;
    print.height = 918;
    const scene = { ...src, landings: new Map(src.landings) };
    prints.add(print.getContext("2d"));
    tableau(print, src.subject, scene, false, null, src.feedback, src.route, src.badge, src.track, src.tick, true);
    return print;
  };
  function tableau(canvas, s, scene, mini, cue, feedback, route, badge, track, k, print) {
    const { plan, cast, incident, replay, lap: l } = scene,
      { boss, hunt, search, elite } = plan;
    const chapter = replay?.chapter ? replay : null;
    const c = canvas.getContext("2d"),
      image = backgrounds[route],
      site = s.relics?.sites[route];
    const width = 1200;
    if (!mini && canvas.width !== width * 1.5) canvas.width = width * 1.5;
    const elapsed = Scenic.beat(k);
    const p = Scenic.contact(plan, elapsed, feedback);
    const stats = search ? sentries.roll(search, plan, p) : null;
    const last = plan.hits.filter((h) => h.at <= p).at(-1);
    const age = last ? p - last.at : 1;
    const dead = last?.finish ? Crew.fallAge(age) : 0;
    const walk = elapsed < 0 || (!chapter && dead >= 1 && k >= 0.91) || stats?.retreat > 0;
    const a = clamp(k / Scenic.tick(0)),
      pan = 9 + 31 * a,
      weather = chapter ? chapter.time + route * 3.82 : ((l % 1000) + k) * 8,
      t = chapter ? 7 + chapter.time * 0.71 : ((l % 1000) + Scenic.tick(p)) * 8;
    const y = baseLine[route];
    const back = stats?.retreat || 0;
    const approach = (a - 1) * 285 - back * 131;
    const front = 540 + plan.orders.offset[0] - (hunt ? 34 : search ? 17 : 0);
    const x = front + approach;
    const gap = hunt ? 231 : search ? 224 : elite ? 212 : 246;
    const enemy = 965 - a * gap;
    const rescueFrame = incident ? FrostWayside.sample(incident, p, x, enemy, y) : null;
    const ex = enemy + (rescueFrame?.impulse ?? 0);
    // Wait for the actual landing when the killing shot comes late.
    // Otherwise the supports drift during the hold and skip the first
    // exposure of the next charge as the leader joins them.
    const depart = last?.finish ? Math.max(0.91, Scenic.tick(last.at + Crew.fallEnd)) : 1;
    const advance = chapter || stats?.stopped ? 0 : clamp((k - depart) / 0.09) * 94;
    const ey =
      y -
      (elite
        ? Stage.heart[route]
        : hunt
          ? [96, 101, 138, 76][route]
          : search
            ? boss
              ? 103
              : 78
            : route === 3
              ? 110
              : plan.actors[0] === 3
                ? 90
                : 95);
    const shake =
      !mini && last && (last.crit || last.finish) && age < 0.132 ? feedback * 3 * (1 - age / 0.132) : 0;
    const priorTick = scene.tick, prev = Scenic.beat(priorTick);
    scene.tick = k;
    scene.crossing = Scenic.nextContact(plan, elapsed);
    c.save();
    c.scale(canvas.width / width, canvas.height / (mini ? 412 : print ? 612 : 480));
    c.translate(0, mini ? -53 : print ? 115 : 0);
    c.imageSmoothingQuality = mini ? "medium" : "high";
    c.clearRect(0, 0, 1200, 480);
    c.save();
    const tracking = track && Scenic.tracking(plan, route, y, k, feedback, incident);
    const angle = tracking || (mini && !chapter && Scenic.watch(plan, route, y, k, feedback));
    if (angle) {
      c.save();
      c.translate(angle.dx, angle.dy);
      c.scale(angle.scale, angle.scale);
    }
    if (chapter) Stage.lens(c, chapter, p, feedback);
    c.translate(Math.sin(97 * age) * shake, Math.cos(age * 145) * shake * 0.76);
    if (shake) {
      const impulse = 1 + shake * (last.finish ? 0.0041 : 0.0026);
      c.translate(ex, ey);
      c.scale(impulse, impulse);
      c.translate(-ex, -ey);
    }
    if (image.naturalWidth) {
      c.imageSmoothingQuality = "low";
      if (print) {
        // Extend the skyline and ravine by bringing the distant plate
        // closer around the deck. Fighters and their shadows stay put.
        c.save();
        c.translate(600, y);
        c.scale(1.4, 1.4);
        c.translate(-600, -y);
        c.drawImage(plate(image, route, false), -pan, -6, 1250, 491);
        c.restore();
      } else c.drawImage(plate(image, route, mini), -pan, -6, 1250, 491);
      c.imageSmoothingQuality = mini ? "medium" : "high";
    }
    Scenic.horizon(c, route, weather, pan, y, mini, s.tideworks?.stage === 3, scene.fleet);
    if (!mini) Scenic.roadside(c, route, y, weather, approach + advance, feedback);
    Stage.mast(c, cast, route, y, weather, pan, mini);
    if (scene.signal) Scenic.relay(c, scene.signal, pan, y, weather, k, s.paused, mini, feedback);
    if (route === 3) foam(c, weather, pan, mini);
    Scenic.air(c, route, weather, pan, mini, feedback, y);
    if (incident) rescue.behind(c, incident, rescueFrame, y, mini, tracking, print);
    Cast.transfer(c, cast, plan, x, y, p, mini, feedback, print ? null : text);
    const banner = s.company.banner;
    if (banner >= 0 && s.company.pennants[banner]) {
      const rear = plan.actors.length - 1;
      const offset = Crew.stagger(plan.actors[rear], approach + advance, back > 0);
      Scenic.standard(
        c,
        banner,
        s.company.pennants[banner],
        x + plan.orders.offset[rear] + advance + offset,
        y - (rear === 2 ? 7 : rear === 1 ? 3 : 0),
        t,
        k,
        stats?.retreat || 0,
        mini,
        Q.fitting(s.company),
        badge,
      );
    }
    const rest = back >= 1;
    const gait = walk && !rest && !mini && feedback;
    const stage = {
      mini,
      tracking,
      feedback,
      route,
      gait,
      rest,
      back: back > 0,
      approach: approach + advance,
      closing: (a - 1) * gap,
      last,
      start: (l % 1000) * 8,
      incident,
      landings: scene.landings,
      // The first windup starts while both lines are still walking.
      // Cache against the final marks even when that frame is seen first.
      front,
      post: 965 - gap,
      enemy: ex,
      lead: x,
      ey,
      ground: y,
      deck: y - (rescueFrame?.lift ?? 0),
      ordinary: route !== 3 && !hunt && !search && !elite,
      lights: [],
    };
    if (!replay && !s.paused && cue && k >= priorTick && k - priorTick < 0.13) {
      if (search?.treasure && elapsed >= search.pitch + 0.307 && prev < search.pitch + 0.307) cue(-3);
      else if (last && last.at > prev && age < 0.2) {
        const { y: contactY, face } = target(plan, stage, last);
        const edge = face && !last.lane ? Crew.stroke(last.id, cut(last.id, y - contactY), face) : null;
        cue(last.id, last.finish, last.crit, last.absorbed, route, boss, {
          material: Crew.material(route, plan, last, face),
          ...edge,
        });
      } else if (plan.counters.some((h) => prev < h && elapsed >= h && elapsed - h < 0.2))
        cue(
          -1,
          false,
          hunt
            ? hunt.responses.some((h) => h.at > prev && h.at <= elapsed && !h.broken && h.parry)
            : plan.guard,
        );
      else if (plan.hits.some((h) => h.id === 4 && prev < h.launch && elapsed >= h.launch)) cue(-2);
    }
    if (last) {
      const flash = clamp(1 - (elapsed - last.at) / 0.16);
      const at = target(plan, stage, last);
      if (feedback && !mini) {
        const force = last.finish ? 1.31 : last.shatter || last.crit ? 1.17 : last.lane ? 0.57 : 0.91;
        Scenic.shock(c, route, at.x + 0.43 * (ex - at.x), y, elapsed - last.at, force, 1);
      }
      illuminate(
        stage,
        at.x,
        at.y,
        last.absorbed ? "#a1dceb" : Q.party[last.id].color,
        (last.finish ? 0.79 : last.crit ? 0.652 : 0.49) * flash ** 2,
        143,
      );
    }
    for (let lane = 2; lane >= 1; lane--) {
      const id = plan.actors[lane];
      if (id === undefined) continue;
      const ax = x + plan.orders.offset[lane] + advance,
        ay = y - (lane === 1 ? 3 : 7);
      support(c, cast.actors[lane], ax, ay, t + lane * 0.431, p, plan, walk, stage);
    }
    const lead = vanguard(plan, t, p, walk, stage);
    if (search && sentries.assets())
      sentries.strike(c, plan, route, ex, y, x, t, p, age, dead, last, mini, stats, feedback);
    else if (elite && scene.image.naturalWidth)
      Stage.captain(c, scene.image, plan, route, ex, y, x, t, p, last, age, dead, feedback, mini, chapter);
    else if (dead < 1) {
      if (hunt) quarry(c, plan, route, ex, y, lead.mark, t, p, age, dead, last, stage);
      else adversary(c, plan, ex, stage.deck, t, p, walk, age, dead, last, x, stage, lead.mark);
    }
    duel(c, plan, p, walk, advance, cast.actors[0], stage, lead);
    if (scene.order) FrostPennantsUI.paint(c, scene.order, stage, plan.orders.offset, p, light);
    if (incident) rescue.front(c, incident, rescueFrame, x, y, plan.orders.offset, mini, feedback);
    if (chapter) Stage.ending(c, chapter, y);
    if (search) sentries.lamp(c, plan, route, y, x, t, p, stats, mini, tracking);
    Scenic.foreground(c, route, weather, pan, mini);
    impact(c, plan, p, chapter, elapsed, stage);
    if (angle) c.restore();
    // Measurements below this point are in stage coordinates, so the
    // nameplate and the two hunt meters never drift with the background.
    const at = angle ? ex * angle.scale + angle.dx : ex;
    const floor = angle ? y * angle.scale + angle.dy : y;
    if (chapter || print) {
      c.restore();
      c.restore();
      return;
    }
    if (search) {
      if (!stats.ended || (stats.hp && !stats.retreat))
        sentries.health(c, plan, route, at, floor, stats, age, last, mini, tracking?.scale);
      if (!replay?.trial) {
        const amount = search.treasure
          ? (replay?.shards ?? Q.credit(site.shards, search.treasure))
          : (replay?.spoils ?? Q.credit(s.company.loot[route], plan.bounty));
        sentries.treasure(c, plan, route, at, floor, t, p, stats, mini, amount);
      } else if (stats.ended) {
        c.fillStyle = "#080e1aeb";
        c.fillRect(466, 78, 268, 56);
        text(c, stats.hp ? "试演 · 撤回" : "试演 · 通过本室", 600, 116, 26, "#ffe4a6");
      }
    } else if (hunt)
      huntLedger(
        c,
        plan,
        route,
        p,
        last,
        age,
        mini,
        replay,
        replay?.marks ?? Q.credit(s.quarry.marks[route], hunt.prize),
      );
    else if (!last?.finish) {
      // Keep the readout above the falling load through the whole shot.
      const position = mini
        ? 105
        : incident
          ? 95
          : elite
            ? y - Stage.heights[route]
            : route === 3
              ? boss
                ? 93
                : 113
              : y - (boss ? 221 : 183);
      const top = tracking ? Math.max(92, position * tracking.scale + tracking.dy) : position;
      const hp = plan.hits.reduce((v, h) => (h.at <= p ? v - h.amount : v), plan.health);
      const trail = Math.min(1, (hp + (last?.amount || 0) * (1 - clamp(age / 0.236))) / plan.health);
      const size = mini ? 227 : boss ? 210 : 162;
      c.fillStyle = "#0b0a0cea";
      c.fillRect(at - size / 2 - 3, top, size + 6, 14);
      c.fillStyle = "#514355";
      c.fillRect(at - size / 2, top + 3, size, 8);
      c.fillStyle = "#ffd18b";
      c.fillRect(at - size / 2, top + 3, size * trail, 8);
      c.fillStyle = boss ? "#f77832" : "#c94439";
      c.fillRect(at - size / 2, top + 3, (size * hp) / plan.health, 8);
      text(
        c,
        plan.name + (mini ? "" : "  " + hp),
        at,
        top - 9,
        mini ? 36 : 22,
        boss ? "#ffce7f" : "#fff3d2",
      );
    } else if (dead > 0) {
      const v = clamp(age / 0.76);
      light(c, at, floor - 34, 55, "#ffb240", 1 - v * 0.76);
      for (let j = 0; j < 7; j++) {
        const px = at + Math.sin(j * 32.86) * v * 89,
          py = floor - 9 - Math.abs(Math.sin(Math.PI * Math.min(1, v * (1 + 0.081 * j)))) * (47 + j * 8);
        c.fillStyle = "#ffd16d";
        c.beginPath();
        c.ellipse(px, py, 3.3 + Math.cos(j + v * 12), 5.4, j + v * 6, 0, tau);
        c.fill();
      }
      if (dead > 0.39) {
        const spoils = replay?.spoils ?? Q.credit(s.company.loot[route], plan.bounty);
        const glass = route === 3 ? (replay?.glass ?? Q.credit(s.tide.glass, boss ? 3 : 1)) : 0;
        text(
          c,
          Q.names[route] +
            (spoils ? " +" + spoils : "已满") +
            (mini
              ? ""
              : route === 3
                ? "　潮晶" + (glass ? " +" + glass : "已满")
                : boss
                  ? "　首领击破"
                  : ""),
          at + 30,
          floor - 99 - v * 31,
          mini ? 42 : 29,
          Q.colors[route],
        );
      }
    }
    c.restore();
    if (search) sentries.bar(c, s, plan, route, stats, k, mini);
    else if (!mini) {
      c.fillStyle = "#0a101bd6";
      c.fillRect(0, 0, 1200, 51);
      text(c, Frost.jobs[route].name + "　·　第 " + (l + 1) + " 战", 19, 35, 23, "#ffe9b7", "left");
      text(
        c,
        plan.orders.name + "　·　" + plan.actors.map((id) => Q.party[id].name).join("  "),
        600,
        34,
        20,
        "#ddd6bc",
      );
      text(
        c,
        s.paused
          ? "已休整"
          : hunt
            ? H.beasts[route].mark + " " + s.quarry.marks[route] + "　·　悬赏战"
            : s.quarry.tier[route]
              ? H.titles[s.quarry.tier[route]] + "　·　再战 " + (4 - (l % 5)) + " 场遇首领"
              : Q.names[route] +
                " " +
                s.company.loot[route] +
                "　·　" +
                (boss ? "首领战" : replay ? "回放" : "自动战斗"),
        1181,
        35,
        23,
        Q.colors[route],
        "right",
      );
      if (!hunt) freight(c, s, route, scene, k);
      if (incident) rescue.caption(c, incident, rescueFrame);
      c.fillStyle = "#91ecbc";
      c.fillRect(0, 472, k * width, 8);
    }
    // Award the story only after the fifth actual deposit. A trial, a
    // seek in the battle ledger or a mini view cannot announce an unlock.
    if (!mini && !replay && !s.paused && !search && s.company.wins[route] === Q.goals[0] && k < 0.61) {
      c.save();
      c.globalAlpha *= clamp((0.61 - k) * 7);
      const ribbon = c.createLinearGradient(325, 0, 875, 0);
      for (const [stop, tone] of [
        [0, "#0b121800"],
        [0.16, "#0b1218ee"],
        [0.84, "#0b1218ee"],
        [1, "#0b121800"],
      ])
        ribbon.addColorStop(stop, tone);
      c.fillStyle = ribbon;
      c.fillRect(325, 53, 550, 48);
      text(c, "见闻已解锁　·　编队与见闻 › " + Tales.books[route].title, 600, 85, 21, Q.colors[route]);
      c.restore();
    }
    if (replay?.trial) {
      c.fillStyle = "#301c13";
      c.fillRect(975, 0, 225, search ? 55 : 51);
      text(c, "战术试演", 1087, 36, 24, "#ffcf8f");
    }
    if (scene.order && !mini) FrostPennantsUI.caption(c, scene.order, p, !!hunt, text);
    c.restore();
  }
  // The miniature normally redraws less often than the world. Bring a
  // single frame forward on contact, even with a fast late-game crew.
  // This is only a read. A paused canvas and a replay never cue the game.
  paint.due = (canvas, s) => {
    const scene = scenes.get(canvas);
    return !!scene && !s.paused && !scene.replay && s.laps === scene.lap &&
      s.tick > scene.tick && s.tick >= scene.crossing;
  };
  paint.quarry = (canvas, i, n = 5) => {
    const c = canvas.getContext("2d");
    c.clearRect(0, 0, canvas.width, canvas.height);
    hide(
      c,
      i,
      n,
      canvas.width * 0.5,
      canvas.height * 0.861,
      Math.min(canvas.width / 331, canvas.height / 222),
    );
  };
  paint.member = (canvas, id, stance = 2, s = null) => {
    const c = canvas.getContext("2d");
    c.clearRect(0, 0, canvas.width, canvas.height);
    c.save();
    const frame = Crew.portrait(id, stance);
    const { scale, x, y } = Crew.fit(id, frame, canvas.width, canvas.height);
    c.translate(x, y);
    c.scale(scale, scale);
    sprite(c, id, frame, 0, 0, 0, s ? { id, rank: s.company.rank[id], trait: Q.skill(s, id) } : null);
    c.restore();
  };
  // A reduced live card instead of a second copy of a large embedded texture.
  paint.postcard = (canvas, route) => {
    const image = backgrounds[route];
    if (canvas.dataset.route === String(route) || !image.naturalWidth) return;
    canvas.getContext("2d").drawImage(image, 0, 0, canvas.width, canvas.height);
    canvas.dataset.route = String(route);
  };
  // Decode postcards immediately. On the first visit give the harbor
  // textures priority, then warm the large sheets while the town and
  // character are being built. Standalone rehearsals can start at once.
  paint.ready = (progress, harbor) => {
    const sheets = [...backgrounds, ...troupe, drakes, hides, FrostRescue.sheet];
    return Promise.all(
      sheets.map(async (image) => {
        if (harbor && !backgrounds.includes(image)) await harbor;
        await image.decode();
        progress?.(sheets.length);
      }),
    );
  };
  return paint;
})();
