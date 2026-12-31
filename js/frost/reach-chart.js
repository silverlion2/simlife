"use strict";
// Ink relief and the travelling compass share the same coast, ford widths,
// forest and road splines as the walkable landscape. North is negative Z.
const FrostReachChart = (() => {
  const R = FrostReach,
    O = FrostOutlands,
    { abs, max, min, sin, cos, PI, floor, round, hypot } = Math;
  const X = R.bounds.x,
    Z = R.bounds.z,
    k = 4,
    width = X * 2 * k,
    height = Z * 2 * k;
  const at = (p) => [(p.x + X) * k, (p.z + Z) * k];
  const toWorld = (a, b) => ({ x: (2 * a - 1) * X, z: (2 * b - 1) * Z });
  const limit = (n, a, b) => max(a, min(b, n));
  const sea = [21, 55, 62];
  const tones = [
    [76, 108, 74],
    [136, 79, 49],
    [149, 167, 164],
    [114, 125, 99],
    [138, 132, 78],
    [175, 133, 68],
  ];
  const line = (c, points, ink, size, dash = []) => {
    if (!points.length) return;
    c.strokeStyle = ink;
    c.lineWidth = size;
    c.setLineDash(dash);
    c.beginPath();
    for (const p of points) c.lineTo(...at(p));
    c.stroke();
    c.setLineDash([]);
  };
  function disk(c, x, y, r, ink, rim = "", w = 1) {
    c.fillStyle = ink;
    c.beginPath();
    c.arc(x, y, r, 0, 2 * PI);
    c.fill();
    if (rim) {
      c.strokeStyle = rim;
      c.lineWidth = w;
      c.stroke();
    }
  }
  let plate;
  function paper() {
    if (plate) return plate;
    const tile = document.createElement("canvas");
    tile.width = width;
    tile.height = height;
    const c = tile.getContext("2d", { alpha: false });
    const sheet = c.createImageData(width, height),
      data = sheet.data;
    let seed = 3999214;
    const rand = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    const cells = Float32Array.from({ length: 256 * 256 }, rand);
    function noise(x, y) {
      let i = floor(x),
        j = floor(y);
      const u = x - i,
        v = y - j;
      i &= 255;
      j &= 255;
      const b = (i + 1) & 255,
        m = ((j + 1) & 255) << 8;
      j <<= 8;
      return (
        (1 - v) * ((1 - u) * cells[j + i] + u * cells[j + b]) +
        v * ((1 - u) * cells[m + i] + u * cells[m + b])
      );
    }
    for (let j = 0; j < height; j++)
      for (let i = 0; i < width; i++) {
        const x = i / k - X,
          z = j / k - Z,
          p = (j * width + i) * 4;
        const a = noise(i * 0.018, j * 0.018) - 0.5,
          b = noise(i * 0.082, j * 0.081) - 0.5,
          n = (rand() - 0.5) * 17;
        const water = R.water(x, z) + n * 0.014;
        let fill = sea,
          mix = n * 0.5 + 14 * a;
        if (water > 0) {
          fill = tones[R.biome(x + 5 * a + b * 2, z - 5 * a - b * 2)];
          mix = n + 57 * a + 35 * b + 19 * (noise(i * 0.22, j * 0.23) - 0.5);
          if (water < 3.2) mix += 27 * (3.2 - water);
          if (water < 0.66) fill = [164, 130, 79];
        } else {
          mix += 11 * b + 4 * sin(j * 0.42 + i * 0.08 + 14 * b);
          if (water > -0.62) mix += 92;
          else if (water > -5.4) mix += 4 * (5.4 + water);
          else if (water > -14 && abs(sin(water * 1.37)) < 0.14) mix += 19;
        }
        mix -= max(0, (hypot(x / X, z / Z) - 0.86) * 38);
        data[p] = fill[0] + mix;
        data[p + 1] = fill[1] + mix;
        data[p + 2] = fill[2] + mix * 0.91;
        data[p + 3] = 255;
      }
    c.putImageData(sheet, 0, 0);
    c.lineJoin = c.lineCap = "round";
    for (let i = 0; i < 860; i++) {
      const x = rand() * 2 * X - X,
        z = rand() * 2 * Z - Z;
      if (R.water(x, z) > -1.8) continue;
      const [u, v] = at({ x, z }),
        n = 1 + rand() * 3;
      c.beginPath();
      c.moveTo(u - 3 * n, v);
      c.quadraticCurveTo(u - 1.5 * n, v - 1.1 * n, u, v);
      c.quadraticCurveTo(u + 1.5 * n, v + n, u + 4 * n, v);
      c.strokeStyle = "rgba(170,209,193," + (0.07 + rand() * 0.21) + ")";
      c.lineWidth = 0.8 + rand();
      c.stroke();
    }
    // Small hachures and lit facets along the ridgelines.
    for (const rock of [...R.rocks].sort((a, b) => a.z - b.z)) {
      const [u, v] = at(rock),
        sz = 4 + rock.r * 7,
        snow = R.biome(rock.x, rock.z) === 2;
      c.fillStyle = "#1a1b21a8";
      c.beginPath();
      c.moveTo(u - sz, v);
      c.lineTo(u, v - 1.55 * sz);
      c.lineTo(u + sz * 1.2, v);
      c.fill();
      c.fillStyle = snow ? "#faf1dbde" : "#efd5a4a9";
      c.beginPath();
      c.moveTo(u - sz, v);
      c.lineTo(u, v - 1.55 * sz);
      c.lineTo(u + 0.17 * sz, v - 0.37 * sz);
      c.lineTo(u - 0.31 * sz, v - 0.61 * sz);
      c.fill();
    }
    for (const t of [...R.trees].sort((a, b) => a.z - b.z)) {
      const [u, v] = at(t),
        h = 4 + t.r * 17;
      c.fillStyle = "#0b1b1c93";
      c.beginPath();
      c.ellipse(u + 1.5, v, h * 0.52, h * 0.17, 0, 0, PI * 2);
      c.fill();
      const q = R.biome(t.x, t.z);
      c.fillStyle = q === 1 ? "#633725" : "#172e26";
      c.beginPath();
      c.moveTo(u - h * 0.45, v);
      c.lineTo(u, v - h * 1.21);
      c.lineTo(u + h * 0.43, v);
      c.fill();
      c.fillStyle = q === 2 ? "#efe8c9ac" : q === 1 ? "#eda54588" : "#bdd1808c";
      c.beginPath();
      c.moveTo(u - h * 0.41, v - 1.4);
      c.lineTo(u, v - h * 1.23);
      c.lineTo(u, v - h * 0.45);
      c.fill();
    }
    for (const path of R.roads) line(c, path, "#3e2a1db8", 6.4);
    for (const path of R.roads) line(c, path, "#e0bd82", 3.65);
    for (const path of R.roads) line(c, path, "#84643b", 1, [2, 6]);
    for (const b of R.bridges) {
      const [x, z] = at(b),
        w = b.len * k * 0.365;
      c.fillStyle = "#281e18";
      c.fillRect(x - w, z - 7, w * 2, 14);
      c.fillStyle = "#d2a365";
      c.fillRect(x - w - 2, z - 4, w * 2 + 4, 8);
      c.fillStyle = "#67422b";
      for (let i = x - w; i < x + w; i += 4) c.fillRect(i, z - 5, 1.4, 10);
      for (const dx of [-1, 1])
        for (const dz of [-1, 1]) disk(c, x + dx * (w - 1), z + dz * 6, 2.8, "#fff4b8", "#321f13", 1.4);
    }
    plate = tile;
    return tile;
  }
  function arrow(c, angle, x, y, size) {
    c.save();
    c.translate(x, y);
    c.rotate(-angle);
    c.lineWidth = 3;
    c.strokeStyle = "#231d1b";
    c.fillStyle = "#fff2b8";
    c.lineJoin = "round";
    c.beginPath();
    c.moveTo(0, size * 1.5);
    c.lineTo(-size * 0.82, -size);
    c.lineTo(0, -size * 0.59);
    c.lineTo(size * 0.82, -size);
    c.closePath();
    c.stroke();
    c.fill();
    c.restore();
  }
  const toPin = (g, v) =>
    v?.type === "tent" ? g.s.range.tent : v?.type === "site" ? R.sites[v.id] : O.to(g, v);
  function road(g) {
    if (g.range?.skiff?.goal) return [g.h, ...g.range.skiff.path];
    if (!g.range?.active || !g.target) return [];
    return [g.h, g.target, ...g.range.path];
  }
  function compass(c) {
    c.save();
    c.translate(83, 92);
    c.fillStyle = "#d0b17b";
    c.strokeStyle = "#dbbb8588";
    c.lineWidth = 1.5;
    for (const r of [26, 32, 35]) {
      c.beginPath();
      c.arc(0, 0, r, 0, PI * 2);
      c.stroke();
    }
    for (let i = 0; i < 8; i++) {
      const size = i % 2 ? 22 : 45;
      c.fillStyle = i % 2 ? "#d4b98bb8" : "#efce94";
      c.beginPath();
      c.moveTo(0, -size);
      c.lineTo(-6, -6);
      c.lineTo(0, -2);
      c.fill();
      c.fillStyle = "#816746";
      c.beginPath();
      c.moveTo(0, -size);
      c.lineTo(6, -6);
      c.lineTo(0, -2);
      c.fill();
      c.rotate(PI / 4);
    }
    disk(c, 0, 0, 5, "#ffe2ad", "#332b21", 2);
    c.font = "bold 23px Georgia";
    c.fillStyle = "#f4d9a0";
    c.textAlign = "center";
    c.fillText("N", 0, -51);
    c.restore();
  }

  const names = [
    [-14, -4],
    [59, -32],
    [-24, -72],
    [83, 53],
    [-24, 65],
    [-52, 55],
  ];
  const { quality, marked } = O.trip;
  const calm = (g, c) => g.s.range.down[c.id] === O.full(c);
  // Work in the chart's own units. Keep the first row (the player) and
  // navigational furniture clear even on a compact display. Place the most
  // mobile badges last. Only the button can move. Its route still ends at
  // the surveyed world coordinate, marked with a small survey line.
  function labels(g, rows) {
    const points = [
      { xy: at(g.range?.scout || g.h), r: 20 },
      { xy: [83, 87], r: 44 },
      { xy: [78, height - 65], r: 30 },
      { xy: [129, height - 65], r: 30 },
    ];
    const placed = Array(rows.length);
    const queue = rows.map(({ p, small, moving }, i) => ({
      xy: at(p),
      r: small ? 19 : 26,
      moving: !!moving,
      i,
    }));
    queue.sort((a, b) => Number(a.moving) - Number(b.moving) || b.r - a.r || a.i - b.i);
    for (const {
      xy: [u, v],
      r,
      i,
    } of queue) {
      const m = r + 15;
      const a = limit(u, m, width - m),
        b = limit(v, m, height - m);
      let x = a,
        y = b;
      const safe = () =>
        x >= m &&
        y >= m &&
        x <= width - m &&
        y <= height - m &&
        points.every(({ xy: [cx, cy], r: q }) => (x - cx) ** 2 + (y - cy) ** 2 >= (r + q + 7) ** 2);
      if (!safe()) {
        const [hx, hy] = points[0].xy;
        const out = Math.atan2(b - hy, a - hx);
        search: for (let d = 4; d < width; d += 4) {
          for (let j = 0; j < 24; j++) {
            const angle = out + (PI / 12) * (j % 2 ? (j + 1) / 2 : -j / 2);
            x = a + cos(angle) * d;
            y = b + sin(angle) * d;
            if (safe()) break search;
          }
        }
      }
      points.push({ xy: [x, y], r });
      placed[i] = { x, y, u, v, r };
    }
    return placed;
  }
  function leaders(list) {
    const lines = list
      .filter(({ x, y, u, v, r }) => hypot(x - u, y - v) > r + 3)
      .map(
        ({ x, y, u, v }) =>
          `<path d="M${x} ${y}L${u} ${v}" stroke="#0b161c" stroke-width="6"/><path d="M${x} ${y}L${u} ${v}"/>`
      )
      .join("");
    return lines
      ? `<svg viewBox="0 0 ${width} ${height}" preserveAspectRatio="none" class="rw-leaders" fill="none" stroke="#f4cf90" stroke-width="2.6" aria-hidden="true">${lines}</svg>`
      : "";
  }
  function prepare(g, v) {
    const q = O.to(g, v);
    if (!q) return { path: [], length: 0 };
    const measure=points=>points.reduce((d,p,i)=>i?d+R.gap(p,points[i-1]):d,0);
    if(g.range.active===v && g.target){
      const path=road(g);
      return {path,length:measure(path)};
    }
    const trip=O.route(g,v,q,true);
    const path=[g.h,...trip.way];
    const other=trip.other?[g.h,...trip.other]:null;
    return {path,other,quiet:trip.quiet,length:measure(path),alternate:other?measure(other):0};
  }
  function search(c,g,v,small=false){
    if(v?.trace==null||R.seen(g.s,v.trace))return;
    const [x,y]=at(v);
    c.save();
    disk(c,x,y,O.radius*k,"#ffdc6636","#34220cce",small?4:6);
    c.setLineDash(small?[7,5]:[11,6]);
    c.strokeStyle="#ffd975";
    c.lineWidth=small?2.6:3.5;
    c.stroke();
    c.restore();
  }
  function inkRoads(c, g, skip, small = false) {
    c.save();
    c.lineJoin = c.lineCap = "round";
    for (const [i, l] of O.D.L.list(g.s).entries())
      if (l && i !== skip) {
        line(c, l.points, "#221d19c7", small ? 6.6 : 11);
        line(c, l.points, "#ffecc4", small ? 5.3 : 8.2);
        line(c, l.points, O.C.tones[l.dye], small ? 3 : 5.6, l.tier === 0 ? [5, 8] : []);
      }
    c.restore();
  }
  // A loaded crate rides on the map but stays below the interactive pins.
  function freight(c, g, small) {
    if (g.s.packtrain.slot < 0) return;
    const p = FrostPacktrain.pose(g);
    if (!p) return;
    const [x, y] = at(p),
      scale = small ? 0.61 : 1;
    c.save();
    c.translate(x, y);
    c.scale(scale, scale);
    disk(c, 0, 0, 14, "#1a201c", "#f3cd91", 2.3);
    c.fillStyle = p.loaded ? "#e2a762" : "#785638";
    c.strokeStyle = "#ffefbd";
    c.lineWidth = 1.8;
    c.fillRect(-8, -7, 16, 14);
    c.strokeRect(-8, -7, 16, 14);
    c.beginPath();
    c.moveTo(-8, -3);
    c.lineTo(8, -3);
    c.moveTo(-3, -7);
    c.lineTo(-3, 7);
    c.moveTo(3, -7);
    c.lineTo(3, 7);
    c.stroke();
    c.restore();
  }
  function draw(canvas, g, v, route) {
    const c = canvas.getContext("2d");
    c.save();
    c.scale(canvas.width / width, canvas.height / height);
    c.lineJoin = c.lineCap = "round";
    c.drawImage(paper(), 0, 0);
    // The mist is sampled softly at the edge of discovered ten-metre tiles.
    const fog = document.createElement("canvas");
    fog.width = 24;
    fog.height = 20;
    const f = fog.getContext("2d");
    f.fillStyle = "#08172a72";
    f.fillRect(0, 0, 24, 20);
    g.s.range.mist.forEach((bit, i) => {
      if (bit) f.clearRect(i % 24, floor(i / 24), 1, 1);
    });
    c.drawImage(fog, 0, 0, width, height);
    c.strokeStyle = "#f0cf9033";
    c.lineWidth = 1.3;
    for (let i = -4; i <= 4; i++) {
      c.beginPath();
      c.moveTo((X + 25 * i) * k, 0);
      c.lineTo((X + 25 * i) * k, height);
      c.stroke();
      if (abs(i) <= 3) {
        c.beginPath();
        c.moveTo(0, (Z + 25 * i) * k);
        c.lineTo(width, (Z + 25 * i) * k);
        c.stroke();
      }
    }
    inkRoads(c, g, route?.skip);
    search(c,g,v);
    for (const leg of route?.legs || []) {
      if (leg.v.trace !== v?.trace) search(c, g, leg.v);
    }
    compass(c);
    c.font = "600 21px 'Noto Serif CJK SC', serif";
    c.lineWidth = 4;
    c.textAlign = "center";
    c.strokeStyle = "#121a1cdb";
    c.fillStyle = "#f8ebc8eb";
    if (route?.skip == null)
      for (const [i, [x, z]] of names.entries()) {
        const [u, y] = at({ x, z }),
          t = R.regions[i].split("").join(" ");
        c.strokeText(t, u, y);
        c.fillText(t, u, y);
      }
    c.fillStyle = "#f8deb9";
    c.fillRect(53, height - 76, 25 * k, 2.5);
    for (let i = 0; i <= 2; i++) c.fillRect(53 + i * 12.5 * k, height - 82, 2.5, 14);
    c.font = "600 19px Georgia";
    c.fillText("25 m", 103, height - 45);
    if(route?.other){
      line(c,route.other,"#0d1926ba",6.3);
      line(c,route.other,"#a5daf1d4",3.4,[9,5]);
    }
    // Keep the current leg on top, including on the way back over a
    // shared bridge. An unreachable leg never gets a straight connector.
    if (route?.legs) {
      for (const leg of route.legs.slice(1)) {
        line(c, leg.path, "#102424cd", 8);
        line(c, leg.path, "#a1e2dc", 4.5, [13, 6]);
      }
    }
    const path = route?.legs?.[0].path || route?.path || road(g);
    line(c, path, "#132025cc", 9);
    line(c, path, "#ffe298", 5.5, [6, 9]);
    if (route?.skip == null) freight(c, g, false);
    if (v && !v.type) {
      const [x, y] = at(v);
      disk(c, x, y, 12, "#181b19", "#f4bd67", 3);
      disk(c, x, y, 6, "#ffdf86");
    }
    const observer = g.range?.scout || g.h;
    if (observer !== g.h) disk(c, ...at(g.h), 10, "#184341", "#fdf0b4", 3);
    const [x, y] = at(observer);
    disk(c, x, y, 18, "#193635c4", "#dbf3d1", 2);
    arrow(c, observer.angle, x, y, 11.2);
    c.restore();
  }
  function mini(canvas, g) {
    const c = canvas.getContext("2d"),
      hero = g.h;
    c.clearRect(0, 0, 320, 320);
    c.save();
    c.beginPath();
    c.arc(160, 160, 130, 0, 2 * PI);
    c.clip();
    c.fillStyle = "#143137";
    c.fillRect(0, 0, 320, 320);
    const [x, z] = at(hero),
      zoom = 1.58;
    c.translate(160, 160);
    c.scale(zoom, zoom);
    c.translate(-x, -z);
    c.drawImage(paper(), 0, 0);
    c.fillStyle = "#08131c66";
    c.fillRect(0, 0, width, height);
    inkRoads(c, g, -1, true);
    search(c,g,g.range.active||g.range.pin,true);
    const path = road(g);
    line(c, path, "#142426ee", 5);
    line(c, path, "#efcd83", 2.5, [5, 4]);
    freight(c, g, true);
    if (g.range.skiff)
      for (const p of FrostShoals.sites) {
        if (R.gap(hero, p) > 22) continue;
        const rare = FrostShoals.fishAt(g, p) === 6;
        disk(c, ...at(p), 6.8, rare ? "#ffd987" : "#aee4e8", "#0f3735", 1.9);
        disk(c, ...at(p), 2.35, "#06403f");
      }
    for (const p of R.sites)
      if (O.charted(g.s, p) && R.gap(hero, p) < 22) {
        const [u, w] = at(p);
        const lit = R.warp(p) && R.done(g.s, p.id);
        disk(
          c,
          u,
          w,
          lit ? 6.6 : 4.8,
          lit ? "#70ebbe" : p.kind === "ruin" ? "#ffad63" : "#f5d494",
          "#22211a",
          1.85
        );
        if (lit) disk(c, u, w, 2.8, "#103d37");
      }
    for (const l of FrostSpoor.lairs)
      if (FrostSpoor.marked(g.s, l.id)) disk(c, ...at(l), 8.2, "#561a3e", "#f9a9cb", 2.5);
    if (g.s.range.tent) disk(c, ...at(g.s.range.tent), 5.2, "#ffc58a", "#352c12", 1.8);
    for (const t of O.W.list(g)) disk(c, ...at(t), 5.2, "#69e0f6", "#001f35", 1.8);
    for (const f of g.enemies)
      if (f.hp > 0) disk(c, ...at(f), f.elite ? 6.2 : 4.4, f.awake ? "#ff423e" : "#df6e45", "#431d20", 1.6);
    for (const d of g.drops) disk(c, ...at(d), 2.4, "#fff", "#170d04", 1.3);
    const target = g.range.skiff?.goal || toPin(g, g.range.active || g.range.pin);
    if (target) {
      const d = max(0.01, R.gap(hero, target)),
        s = k * min(1, 18 / d);
      disk(c, x + (target.x - hero.x) * s, z + (target.z - hero.z) * s, 6.5, "#edeacf9e", "#fffac8", 2);
    }
    arrow(c, hero.angle, x, z, 8.1);
    c.restore();
  }
  return {
    draw,
    paper,
    labels,
    leaders,
    mini,
    marked,
    calm,
    prepare,
    width,
    height,
    at,
    toWorld,
    toPin,
    quality,
  };
})();
