"use strict";
// Executed by the CPU rig browser. Compare actual moving geometry and
// the persistent floor preview with live caravan contacts on both sides.
module.exports = async function wardens() {
  const R = FrostRoadborn,
    C = FrostCaravan,
    T = THREE;
  const check = (ok, why) => {
    if (!ok) throw Error(why);
  };
  const camera = new T.OrthographicCamera(-12, 12, 7.5, -7.5, 0.1, 90);
  camera.position.set(0, 19, 23);
  camera.lookAt(0, 0.8, 0);
  camera.updateMatrixWorld();
  const report = {
    frames: 0,
    sounds: 0,
    edges: 0,
    motion: [0, 0, 0, 0, 0, 0],
    bound: [0, 0, 0],
    low: [9, 9, 9],
    floor: [9, 9, 9],
    paint: 0,
    steps: 0,
  };
  const point = new T.Vector3();
  const detail = Art.detail;
  for (let id = 0; id < 6; id++)
    for (const side of [1, -1]) {
      const zone = id >> 1,
        save = Frost.initial(0);
      save.wins = [3, 3, 3];
      save.road.wins = [2, 2, 2];
      save.road.tier = [2, 2, 2];
      const notes = [],
        fx = [];
      const view = {
        camera,
        feedback: side === 1 ? 0 : 2,
        quality: side === 1 ? "fast" : "fine",
        fx,
        timed(o, life, tick) {
          fx.push({ o, life, tick, age: 0 });
        },
      };
      const g = new Frost.World(
        save,
        (key, p) => {
          if (key !== "roadborn") return;
          FrostFX.roadborn.event(view, p);
          FrostFX.roadborn.message(p, (msg) => notes.push(msg));
        },
        () => 0.5,
      );
      view.game = g;
      check(C.enter(g, zone, 1), "locked route");
      const c = g.caravan,
        arena = c.arena;
      Object.assign(c.j, { stage: 5, choices: [0, 0] });
      c.site = arena;
      c.stopped = true;
      const threat = side === -1 && id % 2 === 0;
      Object.assign(c.cart, {
        x: arena.x + (threat ? 0 : 8),
        z: arena.z + (threat ? 8 : -4),
        angle: Math.PI,
      });
      Object.assign(g.h, { x: arena.x, z: arena.z + 5.1, angle: Math.PI });
      C.arrive(g);
      g.intro = 0;
      c.cart.ward = 0;
      const e = g.enemies[0],
        s = R.read(e);
      Object.assign(e, { x: arena.x, z: arena.z, angle: 0 });
      s.beat = side === 1 ? 0 : 2;
      Art.detail = view.quality;
      const actor = Art.contours.actor(() => Art.roadborn.create(zone));
      const data = actor.userData.hitSurface,
        geo = data.geom,
        attrs = geo.attributes;
      const v = attrs.position.array;
      check(actor.userData.plates.size === 3, "missing plate");
      const a = R.prepare(g, s, id);
      const warn = fx[0],
        group = warn.o;
      const find = (name) => group.getObjectByName(name);
      const tag = "move " + id + " / " + side;
      check(a.cartThreat === threat && !!find("Wagon lantern") === threat, "bad cart cue " + tag);
      check(notes[0].includes(a.move.cue), "missing cue");
      const path = find("Swept warning · " + a.move.name);
      check(path?.visible, "missing lane");
      // Sampling projected pixels catches a vertically flipped texture,
      // mirrored sweep, or a hazard drawn beyond a cart that stops it.
      const lanes = group.children.filter((o) => o.name === path.name);
      check(lanes.length === a.tracks.length, "missing strike");
      for (const [i, t] of a.tracks.entries()) {
        const o = lanes[i],
          map = o.material.map.image;
        const w = map.width,
          h = map.height;
        const pixels = map.getContext("2d").getImageData(0, 0, w, h).data;
        const size = o.geometry.parameters;
        for (let step = 0; step <= 6; step++) {
          const line = R.segment(t, t.first + ((Math.min(t.last, a.arrest) - t.first) * step) / 6);
          for (const k of [0, 0.5, 1]) {
            const x = line.x + (line.xx - line.x) * k,
              z = line.z + (line.zz - line.z) * k;
            if (Math.hypot(x - arena.x, z - arena.z) > arena.r - 0.13) continue;
            const col = Math.floor(w * (0.5 + (x - o.position.x) / size.width));
            const row = Math.floor(h * (0.5 + (z - o.position.z) / size.height));
            check(pixels[(col + w * row) * 4 + 3] > 46, "missing floor ink " + tag);
            report.paint++;
          }
        }
      }
      const plume = group.children.find((o) => o.isInstancedMesh);
      check(plume.visible === view.feedback > 0, "contrast controls");
      Object.assign(g.h, { x: arena.x - 6, z: arena.z - 3 });
      const feet = [];
      actor.traverse((o) => {
        if (["Split hoof", "Claw"].includes(o.name)) feet.push(o);
      });
      check(feet.length === [4, 6, 0][zone], "unsupported legs");
      if (zone === 2) {
        const glaze = actor.getObjectByName("Rime on wing membranes");
        check(
          glaze.geometry.attributes.position === attrs.position && glaze.geometry.index.count === 5760,
          "detached wing skin",
        );
      }
      function valid(o) {
        check(o.matrixWorld.elements.every(Number.isFinite), "invalid matrix " + o.name);
        if (o.isInstancedMesh) check(o.instanceMatrix.array.every(Number.isFinite), "invalid fragments");
      }
      function pose(unit = e, time = g.time) {
        actor.userData.pose(unit, time, g);
        actor.updateMatrixWorld(true);
        actor.traverse(valid);
        for (const f of fx) {
          f.age += 1 / 36;
          f.tick(Math.min(1, f.age / f.life));
          f.o.updateMatrixWorld(true);
          f.o.traverse(valid);
        }
        let floor = Infinity,
          r2 = 0;
        const origin = geo.boundingSphere.center;
        for (let i = 0; i < v.length; i += 3) {
          floor = Math.min(floor, v[i + 1]);
          const x = v[i] - origin.x,
            y = v[i + 1] - origin.y,
            z = v[i + 2] - origin.z;
          r2 = Math.max(r2, x * x + y * y + z * z);
        }
        check(Number.isFinite(r2), "non-finite position " + tag);
        report.bound[zone] = Math.max(report.bound[zone], Math.sqrt(r2));
        check(
          Math.sqrt(r2) <= data.draw.geometry.boundingSphere.radius,
          "pick bounds " + tag + " at " + time,
        );
        if (unit === e) {
          report.floor[zone] = Math.min(report.floor[zone], floor);
          check(floor >= -0.014, "below the floor " + tag);
          for (const foot of feet) {
            foot.getWorldPosition(point);
            report.low[zone] = Math.min(report.low[zone], point.y);
            check(point.y > 0.081 && point.y < 0.52, "unsupported foot " + tag);
            report.steps++;
          }
        }
        report.frames++;
      }
      function compare(name, track, line) {
        const mark = actor.getObjectByName(name);
        mark.getWorldPosition(point);
        // A lens is set back from the focused, damaging part of a ray.
        if (id === 4) {
          point.x += Math.sin(e.angle) * (track.heel - 0.952);
          point.z += Math.cos(e.angle) * (track.heel - 0.952);
        }
        const p = R.closest(line, point.x, point.z);
        const err = Math.hypot(p.d, point.y - line.y);
        report.motion[id] = Math.max(report.motion[id], err);
        check(
          err < track.width && err < [0.21, 0.18, 0.001, 0.001, 0.014, 0.087][id],
          "contact missed " + name + " " + err,
        );
        report.edges++;
      }
      let inspected = false;
      for (let frame = 0; frame < 160 && R.running(s); frame++) {
        g.step(1 / 36);
        if (s.phase === "tell" && frame % 5 !== 0) continue;
        pose();
        check(group.visible === !!R.active(s), "stale floor cue " + tag);
        if (id === 3 && group.visible)
          check(find("Rear valve").visible === R.vent(s), "missing furnace target");
        if (s.phase !== "move") continue;
        if (!inspected) {
          inspected = true;
          const freeze = v.slice();
          warn.age = warn.life - 0.001;
          pose(e, g.time + 29);
          check(warn.age === 0, "strike expires while frozen");
          check(
            freeze.every((n, i) => n === v[i]),
            "paused animation drift " + tag,
          );
          const restore = Art.contours.photo(actor);
          data.repose();
          check(
            freeze.every((n, i) => n === v[i]),
            "inspection pose drift " + tag,
          );
          restore();
        }
        a.tracks.forEach((t, j) => {
          if (a.at < t.first || a.at > t.last) return;
          const line = R.segment(t, a.at);
          const names = [
            ["Palm 1", "Palm -1"],
            ["Palm " + side],
            ["Drill point"],
            ["Blade point " + (j ? -side : side)],
            ["Moon lens"],
            ["Spar " + side + " 3", "Spar " + side + " 6"],
          ];
          for (const name of names[id]) compare(name, t, line);
        });
      }
      check(inspected && !group.visible, "unresolved strike " + tag);
      Object.assign(e, { dents: 1, firstBreak: side });
      pose();
      const plates = actor.userData.plates;
      check(!plates.get(side).node.visible && plates.get(-side).node.visible, "wrong plate fell");
      for (const fall of [0.14, 0.37, 0.65, 1.01]) pose({ ...e, hp: 0, fall });
      check(actor.position.y < -2, "remnant did not clear");
      Art.release(actor);
      for (const f of fx) Art.release(f.o);
    }
  Art.detail = detail;
  const voices = new Set();
  for (let id = 0; id < 6; id++)
    for (const kind of ["tell", "release"]) {
      const ac = new OfflineAudioContext(2, 48000, 48000);
      const bus = ac.createGain();
      bus.connect(ac.destination);
      FrostRoadbornAudio.play(
        ac,
        bus,
        { kind, zone: id >> 1, x: 3, z: 2, action: { id } },
        { x: 0, z: 0 },
        camera,
      );
      const buffer = await ac.startRendering();
      const peak = (i) => buffer.getChannelData(i).reduce((p, v) => Math.max(p, Math.abs(v)), 0);
      check(
        peak(1) > peak(0) && peak(0) > 0.004 && peak(1) < 0.84,
        "silent, clipped or mis-panned effect " + id,
      );
      voices.add(peak(1).toFixed(5));
      report.sounds++;
    }
  check(voices.size === 12, "repeated warning transients");
  return report;
};
