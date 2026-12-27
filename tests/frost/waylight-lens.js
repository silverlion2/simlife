"use strict";
const run = require("./hallmark-rigs");
async function inspect() {
  const T = THREE,
    K = FrostKindling,
    F = Frost,
    S = FrostStill;
  await Art.ready();
  Art.configure(true);
  const ensure = (v, tag) => {
    if (!v) throw Error(tag);
  };
  for (const id of ["stillTitle", "stillSite", "stillSolo"]) {
    const o = document.createElement("span");
    o.id = id;
    document.body.append(o);
  }
  const report = {
    pictures: 0,
    follow: 0,
    visible: 0,
    pixels: 0,
    occluded: 0,
    raw: 0,
    peak: 0,
    masked: 0,
    angle: 0,
    blocked: 0,
    rings: 0,
    precise: 0,
    tips: 0,
  };
  const camera = new T.PerspectiveCamera(49.5, 1.6, 0.093, 184);
  // Rasterise at 1/5 the smallest supported window size. The source
  // arrays are the articulated draw and the rendered lamps, not bounding
  // boxes and not a copy of the camera's own visibility heuristic.
  const w = 192,
    h = 120;
  const body = new Float32Array(w * h),
    cover = body.slice();
  const matrix = new T.Matrix4(),
    v = new T.Vector3(),
    eye = new T.Matrix4();
  let buffer = new Float32Array(3);
  function surface(mesh, depth) {
    const geom = mesh.geometry;
    const pos = geom.attributes.position,
      indices = geom.index.array;
    if (pos.count * 3 > buffer.length) buffer = new Float32Array(pos.count * 3);
    matrix.multiplyMatrices(eye, mesh.matrixWorld);
    const a = buffer;
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(matrix);
      a[i * 3] = w * (v.x + 1) * 0.5 - 0.5;
      a[i * 3 + 1] = h * (1 - v.y) * 0.5 - 0.5;
      a[i * 3 + 2] = 1 - v.z;
    }
    for (let i = 0; i < indices.length; i += 3) {
      const l = 3 * indices[i],
        m = 3 * indices[i + 1],
        r = 3 * indices[i + 2];
      if (Math.min(a[l + 2], a[m + 2], a[r + 2]) <= 0) continue;
      const x0 = a[l],
        y0 = a[l + 1];
      const start = Math.max(0, Math.ceil(Math.min(x0, a[m], a[r]))),
        end = Math.min(w - 1, Math.floor(Math.max(x0, a[m], a[r])));
      if (start > end) continue;
      const top = Math.max(0, Math.ceil(Math.min(y0, a[m + 1], a[r + 1]))),
        bottom = Math.min(h - 1, Math.floor(Math.max(y0, a[m + 1], a[r + 1])));
      if (top > bottom) continue;
      const X = a[m] - x0,
        Y = a[m + 1] - y0,
        U = a[r] - x0,
        V = a[r + 1] - y0;
      const det = X * V - Y * U;
      if (Math.abs(det) < 1e-8) continue;
      for (let y = top; y <= bottom; y++)
        for (let x = start; x <= end; x++) {
          const u = ((x - x0) * V - (y - y0) * U) / det,
            b = ((y - y0) * X - (x - x0) * Y) / det,
            t = 1 - u - b;
          if (u < 0 || b < 0 || t < 0) continue;
          const z = a[l + 2] * t + a[m + 2] * u + a[r + 2] * b;
          const j = x + y * w;
          if (z < 2 && z > depth[j]) depth[j] = z;
        }
    }
  }
  const real = Art.lighting.render;
  try {
    for (const zone of [0, 1, 2]) {
      const g = new F.World(
        F.initial(0),
        () => {},
        () => 0.27,
      );
      if (zone) g.s.wins.fill(1);
      ensure(g.enter(zone, 1, -1, true), "fresh outing");
      const scene = new T.Scene(),
        gl = { shadowMap: { needsUpdate: false }, getPixelRatio: () => 1 };
      const view = Object.assign(Object.create(FrostView.prototype), {
        game: g,
        camera,
        gl,
        scene,
        quality: "fine",
        h: 600,
        w: 960,
        t: 0,
        units: new Map(),
        items: new Map(),
        barrage: new Map(),
        fx: [],
      });
      const hero = (view.hero = view.forgeKnight(g.s.equip));
      hero.userData.pose(FrostFencing.pose(g), 0, g);
      scene.add(hero);
      const lights = (view.waylight = Art.waylight.create(view));
      const signal = lights.root.children[0];
      const [swarm, lamp, ring, progress, pin] = signal.children;
      const p = (view.frozen = { all: [g.h, ...g.enemies], index: 0, light: 1 });
      S.act(view, "reset");
      if (zone) {
        const at = g.kindling.nodes[0];
        g.h.x = at.x;
        g.h.z = at.z;
        for (let i = 0; i < 30 && g.kindling.count === 0; i++) K.tick(g, 0.05, g.h);
        ensure(g.kindling.count === 1, "failed to light " + zone);
        g.h.x = at.x + 1.394;
        g.h.z = at.z + 0.932;
        hero.userData.pose(FrostFencing.pose(g), 0.167, g);
        S.act(view, "reset");
      }
      const first = report.raw;
      const gpos = JSON.stringify([g.s, g.h]);
      const orbit = (yaw, pitch, d, roll, pan) => {
        camera.position.set(
          p.x + Math.sin(yaw) * d * Math.cos(pitch),
          p.y + Math.sin(pitch) * d,
          p.z + Math.cos(yaw) * d * Math.cos(pitch),
        );
        camera.lookAt(p.x + pan, p.y, p.z);
        camera.rotateZ(roll);
        camera.updateMatrixWorld(true);
        eye.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      };
      scene.updateMatrixWorld(true);
      function block() {
        cover.fill(0);
        let count = 0;
        for (const part of zone ? [lamp, pin] : [swarm, lamp, pin]) {
          part.traverseVisible((o) => {
            if (o.isMesh) surface(o, cover);
          });
        }
        for (let j = 0; j < cover.length; j++) if (body[j] > 0 && cover[j] > body[j]) count++;
        return count;
      }
      let total = 0;
      Art.lighting.render = () => {
        ensure(signal.visible, "lost mission");
        if (p.solo)
          ensure(!ring.visible && !pin.visible && !progress.visible, "objective label on solo portrait");
        else ensure(ring.visible, "ground objective missing");
        const hit = block();
        if (pin.visible || lamp.visible) report.visible++;
        if (!pin.visible) report.masked++;
        if (hit > report.peak) {
          report.peak = hit;
          report.angle = [
            zone,
            report.pictures,
            p.solo,
            total,
            signal.position.toArray(),
            camera.position.toArray(),
            [pin.visible, lamp.visible],
          ];
        }
        report.occluded += hit;
        report.pictures++;
      };
      // Face the first trinket from the default angle and while orbiting
      // through it at two distances. Include a tilted and panned lens.
      for (let j = -1; j < 54; j++) {
        const yaw = j < 0 ? p.yaw : (j * Math.PI) / 9;
        const pitch = j < 0 ? p.pitch : j < 18 ? 0.19 : j < 36 ? 0.286 : 0.53;
        const d = j < 18 ? p.radius : j < 36 ? 3.61 : 7.37;
        const frame = () => orbit(yaw, pitch, d, j >= 18 && j < 36 ? 0.288 : 0, j >= 18 && j < 36 ? 0.18 : 0);
        frame();
        body.fill(0);
        surface(hero.userData.hitSurface.draw, body);
        total = body.reduce((n, z) => n + (z > 0), 0);
        ensure(total > 360, "missing actor " + [total, j]);
        const steps = zone ? 4 : 48;
        for (let step = 0; step < steps; step++) {
          K.tick(g, 0.167, g.h);
          orbit(0, 0.428, 6, 0, 0);
          lights.step();
          signal.updateMatrixWorld(true);
          frame();
          const shown = signal.children.map((o) => o.visible);
          report.raw += block();
          report.pixels += total;
          p.solo = step % 3 === 0;
          S.render(view);
          ensure(
            signal.children.every((o, i) => o.visible === shown[i]),
            "photo changed live signals",
          );
          view.chase = {};
          lights.step();
          ensure(ring.visible, "follow lost objective");
          signal.updateMatrixWorld(true);
          report.follow += block();
          if (!zone) {
            const q = g.kindling.nodes[0];
            const [px, py] = view.project(q, pin.position.y);
            const [gx, gy] = view.project(q, 0.105);
            if (px > 0 && px < view.w && py > 0 && py < view.h) {
              view.combatAt = () => hero;
              const picked = Art.waylight.pick(view, q, px, py);
              if (pin.visible) {
                report.precise++;
                ensure(picked, "missed bobbing light");
                // Centre line of the top corner of the actual four-sided bezel.
                const vertex = pin.localToWorld(new T.Vector3(0, 0.267, 0)).project(camera);
                const endX = ((1 + vertex.x) * view.w) / 2,
                  endY = ((1 - vertex.y) * view.h) / 2;
                if (Math.hypot(endX - px, endY - py) > 18) {
                  ensure(Art.waylight.pick(view, q, endX, endY), "missed tip " + [px, py, endX, endY]);
                  report.tips++;
                }
              } else {
                ensure(!picked, "hidden pin stole attack");
                report.blocked++;
              }
            }
            if (!pin.visible && gx > 0 && gx < view.w && gy > 0 && gy < view.h) {
              view.combatAt = () => hero;
              ensure(!Art.waylight.pick(view, q, gx, gy), "ring stole attack");
              view.combatAt = () => null;
              ensure(Art.waylight.pick(view, q, gx, gy), "hidden pin lost ring");
              report.rings++;
            }
          }
          lights.restore();
          ensure(
            signal.children.every((o, i) => o.visible === shown[i]),
            "follow leaked mask",
          );
          view.chase = null;
        }
      }
      ensure(gpos === JSON.stringify([g.s, g.h]), "camera changed the save");
      (report.rawByZone ??= []).push(report.raw - first);
      Art.release(lights.root);
      Art.release(hero);
    }
  } finally {
    Art.lighting.render = real;
  }
  ensure(
    report.rawByZone.every((n) => n > 100),
    "insufficient near shots",
  );
  ensure(report.peak === 0 && report.follow === 0, "still or chase overlap " + JSON.stringify(report.angle));
  ensure(report.visible > report.pictures * 0.4, "hid the whole scene");
  ensure(
    report.blocked > 20 && report.rings > 10 && report.precise > 30 && report.tips > 10,
    "missing picks " + JSON.stringify(report),
  );
  return report;
}
run(inspect, "sight").catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
