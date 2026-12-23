"use strict";
// Each guard telegraphs the projected outer edge of its own weapon, then
// leaves a short world-space trail. A missed blade does not track the player.
FrostFX.hostile = (() => {
  const { T } = Art,
    { Strokes } = FrostFX;
  const M = FrostThreat,
    P = FrostPhysics;
  const { sin, cos, max, min, asin, abs } = Math;
  const live = new WeakMap();
  function tell(view, e) {
    const w = e.wind,
      g = view.game;
    const arc = w.move.arc + asin(w.radius / 0.691);
    const s = new Strokes();
    const profile = [
      [-2.55, 0xde2612, 0.023],
      [-0.314, 0xdd170a, 0.184],
      [-0.123, 0xfe4a0e, 0.258],
      [-0.055, 0xff7931, 0.725],
      [-0.022, 0xffe5ba, 0.987],
      [0, 0xff4911, 0.537],
    ];
    const size = w.id === 0 ? 84 : 61;
    const points = [];
    function vertex(a, shift) {
      const da = w.angle + a,
        dx = sin(da),
        dz = cos(da);
      const r = M.reach(w, a);
      points.push({ dx, dz, shift, r });
      return [dx * r, 0, dz * r];
    }
    s.band(size, profile, (u, d) => vertex((u * 2 - 1) * arc, d));
    // A series of bites and a central spine distinguish sweep and thrust.
    const n = w.id === 0 ? 6 : 1;
    for (let i = -n; i <= n; i++) {
      const a = (i * w.move.arc) / n;
      const span = 0.076;
      s.triangle(vertex(a, -0.089), vertex(a - span, -0.223), vertex(a + span, -0.223), 0xffc076, 0.832);
      if (w.id !== 0) break;
    }
    if (w.id !== 0) {
      const width = w.id === 1 ? 0.068 : 0.024;
      s.band(
        12,
        [
          [-width * 3, 0xfd430e, 0],
          [-width, 0xff5912, 0.326],
          [0, 0xffdc9f, 0.92],
          [width, 0xff5912, 0.326],
          [width * 3, 0xff360d, 0],
        ],
        (u, d) => vertex(d, -0.259 - (w.range - 0.879) * (1 - u)),
      );
    }
    const mesh = s.mesh(false);
    const attr = mesh.geometry.attributes.position;
    attr.setUsage(T.DynamicDrawUsage);
    mesh.name = "Blade warning";
    mesh.frustumCulled = false;
    mesh.material.fog = false;
    let x = Infinity,
      z = Infinity;
    function tick() {
      mesh.visible = e.hp > 0 && e.wind === w;
      if (!mesh.visible) return;
      const progress = 1 - max(0, w.t / w.max);
      mesh.position.set(e.x, 0.094, e.z);
      mesh.material.opacity = 0.536 + progress * 0.464;
      if (abs(x - e.x) + abs(z - e.z) < 0.021) return;
      x = e.x;
      z = e.z;
      const walls = P.training(g) || g.delve;
      for (let i = 0; i < points.length; i++) {
        const { dx, dz, shift, r } = points[i];
        let length = r;
        if (walls) {
          const hit = P.obstacle(g, e, { x: x + dx * r, z: z + dz * r }, 0.116);
          if (hit) length = min(length, Math.hypot(hit.x - e.x, hit.z - e.z));
        }
        const pos = max(0, length + shift);
        attr.setXYZ(i, dx * pos, 0, dz * pos);
      }
      attr.needsUpdate = true;
    }
    tick();
    view.timed(mesh, w.max + 0.083, tick);
    sweep(view, e, w);
  }
  function sweep(view, e, w) {
    const s = new Strokes();
    const band = [
      [-0.452, 0xff4300, 0],
      [-0.212, 0xd02a07, 0.181],
      [-0.114, 0xff7b1d, 0.474],
      [-0.024, 0xffebbd, 0.928],
      [0.021, 0xff5d19, 0.246],
      [0.068, 0xff370a, 0],
    ];
    const n = 24;
    s.band(n, band, () => [0, 0, 0]);
    const mesh = s.mesh();
    mesh.name = "Travelling edge";
    mesh.frustumCulled = false;
    mesh.material.fog = false;
    mesh.visible = false;
    const a = mesh.geometry.attributes.position;
    const color = mesh.geometry.attributes.color;
    a.setUsage(T.DynamicDrawUsage);
    for (let i = 0; i < color.count; i++) {
      const fade = Math.floor(i / band.length) / n;
      color.setW(i, color.getW(i) * fade * fade);
    }
    const state = { stop: null, at: -1 };
    const tip = new T.Vector3();
    live.set(w, state);
    const life = w.max + 0.241;
    view.timed(mesh, life, (t) => {
      const end = state.stop;
      if (end && state.at < 0) state.at = t;
      const q = end ? end.mark.q : M.phase(w);
      const fade = end ? max(0, 1 - (life * (t - state.at)) / 0.142) : 1;
      mesh.visible = !!(fade > 0 && q > 0.003 && (end || (e.wind === w && e.hp > 0)));
      if (!mesh.visible) return;
      mesh.position.set(end?.x ?? e.x, 0, end?.z ?? e.z);
      mesh.material.opacity = fade * (view.feedback === 0 ? 0.42 : 0.936);
      let j = 0;
      const current = M.blade(w, q);
      const d = view.units.get(e)?.userData,
        lock = d?.bind;
      if (lock?.solution && (lock.wind === w || end)) {
        tip.copy(lock.solution.edge);
        d.hilt.localToWorld(tip);
        tip.sub(mesh.position);
      } else if (end) tip.set(end.mark.x, end.mark.y, end.mark.z);
      else tip.set(current.x * current.l, current.y, current.z * current.l);
      tip.x -= current.x * current.l;
      tip.y -= current.y;
      tip.z -= current.z * current.l;
      for (let k = 0; k <= n; k++) {
        const u = k / n;
        const b = M.blade(w, q - (1 - u) * min(q, w.id === 0 ? 0.549 : 0.751));
        const blend = u * u * (3 - 2 * u);
        const l = b.l;
        for (const [offset] of band) {
          const r = w.id === 2 ? l : max(0.023, l + offset);
          const d = w.id === 2 ? offset * 0.473 : 0;
          a.setXYZ(
            j++,
            b.x * r + b.z * d + tip.x * blend,
            b.y + d * 0.514 + tip.y * blend,
            b.z * r - b.x * d + tip.z * blend,
          );
        }
      }
      a.needsUpdate = true;
    });
  }
  function finish(view, p) {
    const state = live.get(p.wind);
    if (state) {
      state.stop = p;
      live.delete(p.wind);
    }
    Art.bindSteel.finish(view, p);
  }
  return { tell, finish };
})();
