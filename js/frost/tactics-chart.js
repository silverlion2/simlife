"use strict";
// Metre-space plan view. Every blade edge here comes from the collision
// module. The turquoise ring is one suggested destination, not an immunity
// zone. The falling-lantern lesson marks its real counterweight instead.
const FrostTacticsChart = (() => {
  const G = typeof module !== "undefined" ? require("./tactics") : FrostTactics;
  const K = typeof module !== "undefined" ? require("./regalia") : FrostRegalia;
  const R = typeof module !== "undefined" ? require("./roadborn") : FrostRoadborn;
  const M = typeof module !== "undefined" ? require("./marionette") : FrostMarionette;
  const T = typeof module !== "undefined" ? require("./threat") : FrostThreat;
  const S = typeof module !== "undefined" ? require("./boarding-steel") : FrostBoardSteel;
  const D = typeof module !== "undefined" ? require("./boarding-course") : FrostBoardPath;
  const { PI, min, max } = Math,
    tau = 2 * PI;
  const { along, interpolate } = S;
  const cache = new WeakMap();
  const line = (p, q, r) => ({ x: p.x, z: p.z, xx: q.x, zz: q.z, r });
  const disk = (p, r) => line(p, p, r);
  const at = (x, z) => ({ x, z });
  function plan(c) {
    const stored = cache.get(c);
    if (stored) return stored;
    const { id, a, s, origin: o } = c;
    const tracks = [];
    let target = null,
      body = () => o,
      post = null,
      lure = false;
    const track = (edge, first = 0, last = 1) => tracks.push({ edge, first, last });
    if (id === "road") {
      for (const t of a.tracks) track((u) => R.segment(t, u), t.first, t.last);
      body = (q) => R.body(a, q.at, q.prep);
      target = [
        at(2.57, 4.5),
        at(0, 3.96),
        at(-1.97, 3.37),
        at(0, -2.21),
        at(0, 1.608),
        R.world(a, -a.side * 1.89, 4.66),
      ][a.id];
    } else if (id === "loom") {
      for (const t of a.tracks) track((u) => M.segment(a, t, u), t.first, t.last);
      for (const f of a.falls) {
        const end = (f.land - c.tell) / c.span;
        track(() => disk(f, f.r), max(0, end - 0.132), max(0.092, end));
      }
      lure = a.id === 1;
      target = a.id === 0 ? at(0, 3.846) : lure ? a.anvil : along(o, a.axis, 3.73);
    } else if (id === "toll") {
      for (const [i, p] of c.g.danger.entries()) {
        track(() => disk(p, p.r), i ? 0.915 : 0, i ? 1 : 0.277);
      }
      target = at(-4.532, 3.22);
    } else if (id === "steel") {
      track((u) => {
        const t = T.blade(c.w, u);
        return line(along(o, t.a, t.heel), along(o, t.a, t.l), c.w.move.width);
      });
      target = c.w.id === 0 ? at(0, c.w.range + 0.82) : at(-1.574, 2.326);
    } else if (id === "regalia") {
      if (!s.zone) {
        track((u) => disk(K.wheel(s, u), K.rim));
        target = at(-1.462, 3.317);
      } else if (s.zone === 1) {
        for (const side of [-1, 1])
          track((u) => {
            const x = K.jaw(u) * side;
            return line(K.world(s, x, -K.half, s.center), K.world(s, x, K.half, s.center), K.jawRadius);
          });
        target = at(1.834, 0.136);
      } else {
        // Split the moving ring into its normals, omitting the broken pane.
        for (let i = 0; i < 60; i++) {
          const a = s.gap + s.arc + (i * (tau - 2 * s.arc)) / 60;
          const b = s.gap + s.arc + ((i + 1) * (tau - 2 * s.arc)) / 60;
          track((u) => line(along(o, a, K.radius(s, u)), along(o, b, K.radius(s, u)), K.frost));
        }
        target = along(o, s.gap, 4.31);
      }
    } else if (id === "echo") {
      for (const p of [o, c.other]) track((u) => disk(along(p, p.angle, 5.5 * u * c.span), 0.202));
      target = at(-1.837, 4.17);
    } else if (id === "load") {
      post = a.post;
      track((u) => disk(S.at(c.ball, c.span * u), c.ball.r));
      target = along(c.g.h, a.angle + PI / 2, 1.63);
    } else {
      track((u) => S.piston(a, a.until * u));
      if (id === "winch") body = (q) => ({ ...interpolate(o, a.end, q.at), angle: a.angle });
      if (id === "hook" || id === "winch") post = D.posts[0];
      target = id === "sweep" ? along(o, o.angle, 1.38) : at(o.x - 1.787, o.z + 1.78);
    }
    let left = o.x - 0.676,
      right = o.x + 0.676,
      top = o.z - 0.676,
      bottom = o.z + 0.676;
    function include(x, z, r) {
      left = min(left, x - r);
      right = max(right, x + r);
      top = min(top, z - r);
      bottom = max(bottom, z + r);
    }
    include(target.x, target.z, 0.463);
    if (post) include(post.x, post.z, post.r);
    if (c.other) include(c.other.x, c.other.z, 0.51);
    for (const t of tracks) {
      t.edges = [];
      const n = id === "regalia" && s.zone === 2 ? 23 : 62;
      for (let i = 0; i <= n; i++) {
        const l = t.edge(S.mix(t.first, t.last, i / n));
        include(l.x, l.z, l.r);
        include(l.xx, l.zz, l.r);
        t.edges.push(l);
      }
    }
    const shape = { tracks, target, body, post, lure, left, right, top, bottom };
    cache.set(c, shape);
    return shape;
  }
  // The chart and its input share one metre-to-pixel transform, including
  // the portrait margins. Resize never changes a recorded test position.
  function frame(c, w, h) {
    const d = plan(c);
    const unit = min((w - 34) / (d.right - d.left), (h - 32) / (d.bottom - d.top));
    const x = (w - (d.left + d.right) * unit) * 0.5,
      y = (h - (d.top + d.bottom) * unit) * 0.5;
    return {
      x,
      y,
      unit,
      point: (u, v) => at((u - x) / unit, (v - y) / unit),
      clamp: (p) =>
        at(
          max((9 - x) / unit, min((w - 9 - x) / unit, p.x)),
          max((9 - y) / unit, min((h - 9 - y) / unit, p.z)),
        ),
    };
  }
  function draw(canvas, c, time, trial = /** @type {any} */ (null)) {
    if (!canvas) return;
    const d = plan(c),
      q = G.timeline(c, time),
      ctx = canvas.getContext("2d");
    const W = canvas.width,
      H = canvas.height;
    const { x, y, unit } = frame(c, W, H);
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.translate(x, y);
    ctx.scale(unit, unit);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    function stroke(color, width) {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.stroke();
    }
    function circle(p, r, fill, color, width = 2.7) {
      ctx.beginPath();
      ctx.arc(p.x, p.z, r, 0, tau);
      ctx.fillStyle = fill;
      ctx.fill();
      if (color) stroke(color, width / unit);
    }
    // Closed sides of narrow stages are shaded outside the walking
    // surface. A marker here follows the same boundary test as the hero.
    const deck = c.g.boarding;
    if (deck || c.id === "loom") {
      const lo = deck ? -D.edge.x : M.road.west,
        hi = deck ? D.edge.x : M.road.east,
        top = deck ? -D.edge.z : M.road.north,
        bottom = deck ? D.edge.z : M.road.south;
      ctx.beginPath();
      ctx.rect(-x / unit, -y / unit, W / unit, H / unit);
      ctx.rect(lo, top, hi - lo, bottom - top);
      ctx.fillStyle = "#060b14bf";
      ctx.fill("evenodd");
      ctx.beginPath();
      ctx.rect(lo, top, hi - lo, bottom - top);
      stroke("#bfa37888", 2.1 / unit);
    }
    // Draft the envelope as a single composite. Multiple overlapping
    // passes of a rapidly spinning blade must not wash out the glyphs.
    const edge = (p) => {
      ctx.moveTo(p.x, p.z);
      ctx.lineTo(p.xx, p.zz);
    };
    ctx.beginPath();
    let weight = 0;
    for (const t of d.tracks) {
      for (const p of t.edges) edge(p);
      weight = max(weight, t.edges[0].r);
    }
    stroke(q.phase === 2 ? "#a8564544" : "#fb73654f", max(weight * 2, 5.5 / unit));
    for (const track of d.tracks) {
      const { edges, first, last } = track;
      const head = edges[0],
        tail = edges[edges.length - 1];
      if (head.x === head.xx && head.z === head.zz && head.x === tail.x && head.z === tail.z) {
        const live = q.phase === 1 && q.at >= first && q.at <= last;
        circle(head, head.r, live ? "#ff735598" : "#fb73651f", live ? "#ffe38e" : "#ff9a87", live ? 4 : 2.1);
        continue;
      }
      for (let j = 0; j < 2; j++) {
        ctx.beginPath();
        for (const p of edges) ctx.lineTo(j ? p.x : p.xx, j ? p.z : p.zz);
        stroke(q.phase === 2 ? "#df806638" : "#f5957c93", 1.78 / unit);
      }
      if (q.phase !== 1 || q.at < first || q.at > last) continue;
      const p = track.edge(q.at);
      if (p.x === p.xx && p.z === p.zz) {
        circle(p, max(4.72 / unit, p.r), "#ffe8ad", "#ff6c31", 3.17);
        continue;
      }
      ctx.beginPath();
      edge(p);
      stroke("#ff7854", max(p.r * 2, 7.6 / unit));
      stroke("#fff1c5", max(p.r * 1.148, 3.54 / unit));
    }
    if (deck)
      for (const post of D.posts) {
        circle(post, post.r, "#3c3227", post === d.post ? "#d9b370" : "#998058");
        circle(post, post.r * 0.51, "#a47a44", "#74502c", 1.62);
      }
    function pointer(p, color) {
      const r = max(8.23 / unit, min(0.447, 14 / unit));
      circle(p, r * 1.06, "#241e17", color, 2.91);
      ctx.beginPath();
      const nose = along(p, p.angle, r * 1.933);
      ctx.moveTo(nose.x, nose.z);
      for (const dir of [-1, 1]) {
        const base = along(p, p.angle + dir * 1.986, r * 0.831);
        ctx.lineTo(base.x, base.z);
      }
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
    }
    if (c.other) pointer(c.other, "#a3bbed");
    pointer(d.body(q), "#ffcf85");
    const r = max(d.lure ? d.target.r : 0.32, 8.73 / unit);
    circle(d.target, r, "#163637dd", "#76efcf", 3.15);
    if (d.lure) circle(d.target, r * 0.56, "#164244", "#73e1d0", 2.1);
    else circle(d.target, r * 0.317, "#89ffdb");
    if (trial) {
      const { p, radius, color } = trial;
      const a = 7.4 / unit;
      circle(p, max(a * 1.14, radius), "#111a25b8", color, 2.4);
      ctx.beginPath();
      if (trial.kind === "impact" || trial.kind === "blocked") {
        ctx.moveTo(p.x - a * 0.67, p.z - a * 0.67);
        ctx.lineTo(p.x + a * 0.67, p.z + a * 0.67);
        ctx.moveTo(p.x + a * 0.67, p.z - a * 0.67);
        ctx.lineTo(p.x - a * 0.67, p.z + a * 0.67);
      } else {
        ctx.moveTo(p.x - a, p.z);
        ctx.lineTo(p.x, p.z + a);
        ctx.lineTo(p.x + a, p.z);
        ctx.lineTo(p.x, p.z - a);
        ctx.closePath();
      }
      stroke("#0a0b0e", 5.2 / unit);
      stroke(color, 3.3 / unit);
    }
    ctx.restore();
  }
  return { plan, draw, frame };
})();
if (typeof module !== "undefined") module.exports = FrostTacticsChart;
