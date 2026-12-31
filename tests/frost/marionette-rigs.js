"use strict";
// Browser CPU regression. The game, controller, articulated mesh, ray
// contacts, edge clocks, street warnings and spatial bus are all live.
module.exports = async function marionette() {
  const T = THREE,
    M = FrostMarionette;
  const camera = new T.OrthographicCamera(-12, 12, 7.5, -7.5, 0.1, 90);
  camera.position.set(0, 19, 23);
  camera.lookAt(0, 0.8, 0);
  camera.updateMatrixWorld();
  const check = (ok, why) => {
    if (!ok) throw Error(why);
  };
  const fx = [],
    notes = [],
    pc = FrostPC.fresh();
  check(FrostPC.assign(pc, 6, "Digit9"), "rebind guard");
  const view = {
    camera,
    fx,
    feedback: 2,
    quality: "fine",
    units: new Map(),
    timed(o, life, tick) {
      fx.push({ o, life, tick, age: 0 });
    },
  };
  const g = new Frost.World(
    Frost.initial(0),
    (key, p) => {
      if (key !== "marionette") return;
      FrostFX.marionette.event(view, p);
      FrostFX.marionette.message(p, (line) => notes.push(line), FrostPC.hot(pc, 6));
    },
    () => 0.5,
  );
  g.enter(0, 1);
  g.vigil = FrostCurfew.state(g.s, 2, 1);
  Object.assign(g, { zone: 8, rank: 1, intro: 0, enemies: [] });
  view.game = g;
  const actor = Art.contours.actor(() => Art.marionette.create());
  const rig = actor.userData.marionette;
  const data = actor.userData.hitSurface,
    lines = rig.sling.userData.hitSurface;
  const report = {
    frames: 0,
    guards: 0,
    cuts: 0,
    lamps: 0,
    casts: 0,
    pauses: 0,
    voices: 0,
    bones: 0,
    elbow: 0,
    error: 0,
    floor: 99,
    top: 0,
    vertices: data.geom.attributes.position.count + lines.geom.attributes.position.count,
    materials: [],
  };
  check(
    actor.userData.plates.size === 3 && rig.arms.length === 4 && rig.lamps.length === 6,
    "missing joints",
  );
  check(report.vertices < 76000, "silhouette budget");
  const film = actor.getObjectByName("瓷釉"),
    glow = actor.getObjectByName("灯晕");
  check(
    film.geometry.attributes.position === data.geom.attributes.position &&
      film.geometry.attributes.normal === data.geom.attributes.normal &&
      film.geometry.index.count > 1000,
    "unbound glaze",
  );
  check(
    glow.geometry.index.count === 36 && glow.material.depthTest && !glow.material.depthWrite,
    "cage occlusion",
  );
  function inspect(mesh) {
    for (const { itemSize, array } of Object.values(mesh.geometry.attributes)) {
      check(itemSize >= 1 && array.every(Number.isFinite), "non-finite mesh " + mesh.name);
    }
  }
  function pose(e, s, t = s.clock) {
    actor.userData.pose(e, t, g);
    actor.updateMatrixWorld(true);
    if (rig.sling.visible)
      for (const [i, lamp] of rig.lamps.entries()) {
        const l = glow.material.uniforms.bulbs.value[i],
          p = lamp.lamp.position;
        check(l.x === p.x && l.y === p.y && l.z === p.z && l.w >= 0 && l.w < 2, "cage separated from lamp");
      }
    for (const q of [data, lines]) {
      const pos = q.geom.attributes.position.array;
      for (let j = 0; j < pos.length; j += 3) {
        const y = pos[j + 1];
        check(Number.isFinite(pos[j] + y + pos[j + 2]), "invalid costume");
        report.floor = Math.min(report.floor, y);
        report.top = Math.max(report.top, y);
      }
    }
    for (const p of rig.arms) {
      const a = p.upper.position.distanceTo(p.lower.position);
      const b = p.lower.position.distanceTo(p.grip.position);
      report.bones = Math.max(report.bones, Math.abs(a - p.h), Math.abs(b - p.l));
    }
    report.frames++;
  }
  function freeze(e, s, warning) {
    const pos = [data, lines].map((v) => v.geom.attributes.position.array.slice());
    e.stun = 1;
    M.step(g, e, 1);
    pose(e, s, s.clock + 127);
    warning.age = warning.life - 0.01;
    warning.tick(0.97);
    check(warning.age === 0 && warning.o.visible, "warning expired during stun");
    e.stun = 0;
    const restore = Art.contours.photo(actor);
    data.repose();
    for (const [i, q] of [data, lines].entries()) {
      const current = q.geom.attributes.position.array;
      check(
        pos[i].every((n, k) => n === current[k]),
        "inspection moved joint " + i,
      );
    }
    restore();
    report.pauses++;
  }
  function scene(id, d, place) {
    g.result = null;
    g.vigil.strings = null;
    g.enemies = [];
    view.units.clear();
    Object.assign(g.h, { x: 0, z: -3.5 + place, hp: 421, angle: Math.PI });
    const e = M.spawn(g, 5381),
      s = M.read(e);
    view.units.set(e, actor);
    if (id === 2) e.angle = d * (Math.PI - 0.025);
    s.turns[id] = d === 1 ? 0 : 1;
    const a = M.prepare(g, s, id),
      warning = fx.at(-1);
    return { e, s, a, warning };
  }
  function finish() {
    for (const item of fx.splice(0)) Art.release(item.o);
  }
  for (const id of [0, 1, 2])
    for (const d of [-1, 1]) {
      view.feedback = d === 1 ? 0 : 2;
      const { e, s, a, warning } = scene(id, d, id === 0 ? 2.323 : 5.314);
      const group = warning.o;
      const find = (name) => group.getObjectByName(name);
      const lines = group.children.filter((o) => o.name === "实刃投影");
      check(group.visible && group.children.length > 0, "missing floor warning");
      check(lines.length === a.tracks.length, "missing live edge");
      let paused = false;
      const previous = rig.arms.map(() => new T.Vector3());
      const times = [
        ...Array.from({ length: 88 }, (_, j) => (j * (a.tell + a.span)) / 87),
        ...a.falls.map((f) => f.land),
      ].sort((a, b) => a - b);
      for (const at of times) {
        if (at > s.clock) M.step(g, e, at - s.clock);
        pose(e, s);
        warning.tick(0);
        if (!M.running(s)) continue;
        check(group.visible, "early cue removal");
        // An elbow pole aligned with a crossing grip can otherwise flip
        // through the sternum in a single visual frame.
        for (const [i, arm] of rig.arms.entries()) {
          if (at > 0) report.elbow = Math.max(report.elbow, previous[i].distanceTo(arm.lower.position));
          previous[i].copy(arm.lower.position);
        }
        if (!paused && a.prep > 0.913) {
          for (const child of group.children) inspect(child);
          freeze(e, s, warning);
          paused = true;
        }
        if (id === 1) {
          for (const f of a.falls) {
            if (Math.abs(s.clock - f.land) > 1e-6) continue;
            const pos = rig.lamps[f.slot].lamp.getWorldPosition(new T.Vector3());
            const err = Math.hypot(pos.x - f.x, pos.z - f.z);
            check(err < 1e-6 && pos.y < 0.48, "falling lamp missed its locked centre");
            report.lamps++;
          }
          check(find("引灯压轮").visible, "missing anvil");
        }
        if (id === 2) {
          check(find("可断线轴").visible === M.exposed(s), "false vulnerable signal");
          if (M.exposed(s)) {
            const arm = rig.arms.find((p) => !p.high && p.d === d);
            const pos = arm.grip.localToWorld(new T.Vector3(0, 0, 0.169));
            check(pos.distanceTo(find("可断线轴").position) < 1e-6, "reel separated from hand");
          }
        }
        if (id === 0) {
          const cue = M.parry(g, a);
          const ring = find("收环");
          check(ring.visible === find("架挡时机").visible, "unpaired guard rings");
          if (ring.visible) {
            check(
              cue.ready &&
                Math.abs(ring.position.x - g.h.x) < 1e-7 &&
                Math.abs(ring.position.z - g.h.z) < 1e-7,
              "guard cue detached from defender",
            );
            check(
              Number.isFinite(ring.scale.x) && (ring.scale.x === 1) === M.hint(g).includes("合环"),
              "late guard indicator",
            );
            report.guards++;
          }
        }
        if (s.phase !== "move") continue;
        for (const [j, t] of a.tracks.entries()) {
          if (a.at < t.first || a.at > t.last) continue;
          const line = M.segment(a, t);
          if (id === 0) {
            const arm = rig.arms.find((p) => p.high && p.d === t.side);
            const heel = arm.grip.getWorldPosition(new T.Vector3());
            const tip = arm.edge.localToWorld(new T.Vector3(0, 0, 0.869));
            report.error = Math.max(
              report.error,
              heel.distanceTo(new T.Vector3(line.x, line.y, line.z)),
              tip.distanceTo(new T.Vector3(line.xx, line.y, line.zz)),
            );
            report.cuts++;
          }
          if (!t.spent) {
            const rail = lines[j],
              end = rail.localToWorld(new T.Vector3(0, 0, 1));
            check(
              rail.visible && Math.hypot(end.x - line.xx, end.z - line.zz) < 1e-6,
              "cue extends past active tip",
            );
            report.casts++;
          }
        }
      }
      M.step(g, e, 0.034);
      warning.tick(1);
      check(paused && !group.visible, "warning survived recovery");
      finish();
    }
  check(
    report.error < 1e-6 && report.cuts >= 41 && report.guards > 8 && report.lamps >= 2 && report.casts > 35,
    "unverified strikes",
  );
  view.feedback = 2;
  // Use the desktop's actual projection and pick paths in both
  // cameras. An airborne weight is scenery for movement clicks. A
  // physical blow still has to reach the puppet or its extended arm.
  const cursor = Object.assign(Object.create(FrostView.prototype), {
    game: g,
    lootLabels: [],
    cast: new T.Raycaster(),
    units: view.units,
    w: 960,
    h: 600,
  });
  const click = (o, y = o.y) => cursor.combatAt(...cursor.project(o, y));
  report.picks = 0;
  for (const chase of [false, true]) {
    const c = (cursor.camera = chase ? new T.PerspectiveCamera(49.5, 1.6, 0.1, 123) : camera);
    cursor.chase = chase;
    if (chase) {
      c.position.set(0, 4.5, 9);
      c.lookAt(0, 1, 0);
      c.updateMatrixWorld();
    }
    const { e, s, a } = scene(1, 1, 6.411);
    M.step(g, e, a.falls[0].land);
    pose(e, s);
    const head = rig.head.getWorldPosition(new T.Vector3());
    const lamp = rig.lamps[a.falls[0].slot].lamp.getWorldPosition(new T.Vector3());
    check(click(head) === e && click(e, 1.32) === e, "face or body not selectable");
    check(click(lamp) === null && click(lamp, 0) === null, "detached lamp stole movement click");
    M.step(g, e, 1.671);
    s.turns[2] = +chase;
    const b = M.prepare(g, s, 2);
    M.step(g, e, b.tell + 0.196);
    pose(e, s);
    const l = M.segment(b, b.tracks[0]);
    const line = { x: l.x * 0.22 + l.xx * 0.78, z: l.z * 0.22 + l.zz * 0.78, y: l.y };
    check(click(line) === null && click(M.hub(b)) === e, "wrong silk or spindle pick");
    check(lines.draw.castShadow, "detached rig lost its shadow");
    report.picks += 6;
    finish();
  }
  // Simulate a slow frame spanning both lock and impact without an
  // intervening draw. Neither the first nor second cage may shatter at
  // the previous frame's hand when the brake is several metres away.
  for (const slot of [2, 3]) {
    const { e, s, a } = scene(1, 1, 4.522);
    const f = a.falls[slot - 2];
    if (slot === 3) M.step(g, e, a.falls[0].lock + 0.023);
    pose(e, s);
    Object.assign(g.h, { x: a.anvil.x, z: a.anvil.z });
    M.step(g, e, f.land - s.clock);
    check(f.link && f.spent && s.cuts === 2, "lamp missed brake");
    const chips = fx.find((p) => p.o.name === "断丝").o.children.find((o) => o.isInstancedMesh);
    const transform = new T.Matrix4();
    chips.getMatrixAt(slot - 2, transform);
    const point = new T.Vector3().setFromMatrixPosition(transform);
    check(
      point.distanceTo(new T.Vector3(f.x, rig.lamps[slot].h + 0.213, f.z)) < 1e-5,
      "lamp fragments left at the old hand",
    );
    finish();
  }
  const { e, s, a, warning } = scene(2, 1, 1.833);
  M.step(g, e, 0.617);
  pose(e, s);
  s.count = 2;
  s.cuts = 3;
  s.cutAt = [0.018, 0.054, null];
  M.contact(g, e, { source: "blade", angle: a.angle - Math.PI / 2, force: 0.849, local: 1 });
  check(s.reason === "fallen", "no cross collapse");
  for (let j = 0; j < 62; j++) {
    M.step(g, e, 0.047);
    pose(e, s);
    warning.tick(1);
    check(!warning.o.visible, "interrupted attack still lit");
    if (j === 17) {
      check(!glow.visible && rig.lamps.every((o) => o.fire.scale.x < 0.87), "a severed lamp remained lit");
      check(rig.rig.cross.position.y < 0.37, "cross suspended after last cut");
      check(
        rig.rig.arcs.every(({ wick }) => wick.scale.x > 1.08),
        "moon inlay remained attached",
      );
      check(
        rig.arms.filter((p) => p.high).every((p) => p.edge.position.z < 0.24),
        "unretracted blades",
      );
    }
  }
  for (const item of fx) {
    if (!item.o.children.some((o) => o.isInstancedMesh)) continue;
    for (const u of [0.01, 0.207, 0.512, 0.99]) {
      item.tick(u);
      for (const child of item.o.children)
        if (child.isInstancedMesh) check(child.instanceMatrix.array.every(Number.isFinite), "bad shrapnel");
    }
  }
  Object.assign(e, { dents: 1, firstBreak: 1 });
  pose(e, s);
  check(
    !actor.userData.plates.get(1).node.visible && actor.userData.plates.get(-1).node.visible,
    "wrong socket fell",
  );
  e.hp = 0;
  M.contact(g, e, { lethal: true });
  for (const fall of [0.141, 0.282, 0.391, 0.512, 0.57, 0.66]) pose({ ...e, fall }, s);
  check(report.floor > -0.047 && report.top < 4.39, "costume below street or above cross " + report.floor);
  check(report.elbow < 0.391, "unstable elbow " + report.elbow);
  check(report.bones < 0.002, "stretching limb " + report.bones);
  finish();
  // Check the actual surface resolver, including a rotated world frame.
  // The same mesh data must never attach puppet labels to a soldier.
  function touch(o, e, where, tag) {
    const data = o.userData.hitSurface;
    const part = data.parts.find(
      (p) =>
        (!where || p.joint.name === where) &&
        (tag == null || Math.round(data.geom.attributes.finish.getX(p.offset / 3) * 1000) === tag),
    );
    check(part, "missing contact " + where);
    const center = new T.Vector3();
    const index = data.geom.index.array,
      position = data.geom.attributes.position;
    for (let j = 0; j < 3; j++)
      center.add(new T.Vector3().fromBufferAttribute(position, index[part.indexStart + j]));
    o.localToWorld(center.multiplyScalar(1 / 3));
    const point = { ...center, exact: true, normal: 0, vertical: 0, arm: 4, material: "stone" };
    const p = { x: e.x, z: e.z, source: "spark", force: 0.771, point };
    const face = FrostFX.surface.resolve(view, p);
    check(face?.facet && point.material === "stone", "resolver changed combat material");
    return face;
  }
  const probe = scene(1, 1, 3.11);
  probe.e.angle = 1.941;
  probe.e.x = 1.041;
  probe.e.z = 2.91;
  probe.s.action.turn = 0;
  pose(probe.e, probe.s);
  for (const [label, tag, material] of [
    ["瓷面", -1000, "crystal"],
    ["木胎", -4000, "wood"],
    ["绶带", 0, "cloth"],
    ["剪锋", 1000, "plate"],
    ["走马盘", 1120, "bronze"],
  ]) {
    const face = touch(actor, probe.e, label, tag);
    check(
      face.material === material && face.elastic === FrostPhysics.surfaces[material][0],
      "local treatment " + label + " gave " + face.material,
    );
    report.materials.push(face.material);
  }
  const soldier = Art.warrior(0, 0, [], false, null, { elite: false, vault: false });
  const unit = { ...probe.e, kind: 0, x: -3, z: 1, marionette: false, angle: 0 };
  view.units.set(unit, soldier);
  soldier.userData.pose(unit, 0, g);
  const ordinary = touch(soldier, unit, null, null);
  check(ordinary.material === "stone" && !ordinary.coating, "leaked treatment");
  Art.release(soldier);
  finish();
  Art.release(actor);
  check(
    notes.some((v) => v.includes("三对")),
    "missing counter feedback",
  );
  check(
    notes.some((v) => v.includes("按 9")) && !notes.some((v) => v.includes("Shift")),
    "guard prompt ignored binding",
  );
  // Switching subject in F3 uses the correct regional body and name.
  // A night is zone 8. A caravan reuses 0..2 with different silhouettes.
  const labels = [];
  for (const id of [
    "stillTitle",
    "stillSite",
    "stillTone",
    "stillPlace",
    "stillSolo",
    "game",
    "world",
    "hud",
    "stillHud",
    "reviewHead",
    "reviewBar",
  ]) {
    if (document.getElementById(id)) continue;
    const action = id === "stillSolo" || id === "stillPlace";
    const label = document.createElement(action ? "button" : "span");
    if (action) label.append(document.createElement("span"));
    label.id = id;
    label.hidden = true;
    document.body.appendChild(label);
    labels.push(label);
  }
  report.cameras = 0;
  for (const road of [false, true])
    for (let chapter = 0; chapter < 3; chapter++) {
      const town = new Frost.World(
        Frost.initial(0),
        () => {},
        () => 0.5,
      );
      town.enter(0, 1);
      const boss = { x: 0, z: -3.5, hp: 100, kind: 2, angle: -1.632 };
      town.enemies = [boss];
      Object.assign(town.h, { x: 0, z: 0, angle: Math.PI });
      if (road) {
        town.caravan = {};
        town.zone = chapter;
        boss.roadborn = chapter;
      } else {
        town.vigil = FrostCurfew.state(town.s, chapter, 1);
        town.zone = 8;
        boss.name = FrostNightfall.nights[chapter].boss;
        if (chapter === 2) boss.marionette = true;
      }
      const title = road ? FrostRoadborn.names[chapter] : boss.name;
      const site = road ? FrostPostroad.districts[chapter].name : FrostNightfall.nights[chapter].name;
      const frozen = { index: 0, all: [town.h, boss] };
      FrostStill.act({ game: town, frozen }, "subject");
      check(
        document.getElementById("stillTitle").textContent === title &&
          document.getElementById("stillSite").textContent.includes(site),
        "photo label " + title,
      );
      check(
        Number.isFinite(frozen.y + frozen.radius + frozen.yaw + frozen.pitch) && frozen.radius >= 6.9,
        "photo bounds " + title,
      );
      if (!road) {
        const len = frozen.radius * Math.cos(frozen.pitch);
        const eye = { x: boss.x + Math.sin(frozen.yaw) * len, z: boss.z + Math.cos(frozen.yaw) * len };
        check(FrostAlleys.clear(town.vigil.map, boss, eye, 0.21), "street blocked " + title);
      }
      FrostStill.act({ game: town, frozen }, "subject");
      check(
        Number.isFinite(frozen.y + frozen.radius + frozen.yaw + frozen.pitch) && frozen.index === 0,
        "hero behind " + title,
      );
      const m = FrostChase.state();
      town.sight = boss;
      FrostChase.track(town, m, 0);
      check(m.follow === boss && Number.isFinite(m.up + m.arm + m.aim + m.offset), "chase bounds " + title);
      report.cameras++;
    }
  // The pendant in the foreground of a photograph may hide the entire
  // face. It is a visual cutaway only; keep seals, ties and saved lamps.
  const port = new Frost.World(Frost.initial(0));
  port.enter(0, 1);
  port.zone = 8;
  port.enemies = [];
  const v = (port.vigil = FrostCurfew.state(port.s, 2, 1));
  Object.assign(port.h, { x: 0, z: 1.7, angle: Math.PI });
  const puppet = M.spawn(port, 4000);
  const stage = new T.Scene(),
    cam = new T.PerspectiveCamera(49.5, 1.6, 0.1, 200);
  cam.position.set(0, 4, 5);
  cam.lookAt(0, 1.6, -2);
  const lights = v.lamps.map((p, i) => {
    p.choice = 1;
    const obj = new T.Group();
    obj.position.set(p.x, 3.284, p.z);
    obj.visible = i !== 5;
    stage.add(obj);
    return { p, obj };
  });
  const snapshot = JSON.stringify(v.lamps);
  // Keep the same split as the live view. F3 crops against the actual
  // enemy surface and holds the separate hero's expression.
  const portrait = Art.contours.actor(() => Art.marionette.create());
  const knight = FrostView.prototype.forgeKnight.call({ game: port }, port.s.equip);
  stage.add(portrait, knight);
  portrait.userData.pose(puppet, 0, port);
  knight.userData.pose(port.h, 0, port);
  stage.updateMatrixWorld(true);
  const rigView = {
    game: port,
    hero: knight,
    units: new Map([[puppet, portrait]]),
    w: 1100,
    h: 686,
    scene: stage,
    camera: cam,
    watches: { lights },
    chase: { ...FrostChase.state(), trim: { update() {} } },
    focus: port.h,
    ring: new T.Group(),
    quality: "fast",
    gl: { render() {} },
    ctx: { clearRect() {} },
    cameraStep() {},
  };
  for (let j = 0; j < 2; j++) {
    rigView.guardArc = new T.Group();
    rigView.guardArc.visible = !j;
    rigView.companion = { mark: new T.Group() };
    rigView.companion.mark.visible = !!j;
    FrostStill.start(rigView);
    check(document.getElementById("stillPlace").hidden, "landscape lens outside the range");
    check(document.getElementById("stillSolo").getAttribute("aria-pressed") === "false", "solo lens leaked");
    check(!rigView.guardArc.visible && !rigView.companion.mark.visible, "live markers in photo");
    FrostStill.act(rigView, "subject");
    FrostStill.draw(rigView);
    const lens = rigView.frozen,
      p = lights[2].obj.position;
    const yaw = Math.atan2(p.x - puppet.x, p.z - puppet.z);
    check(Math.abs(FrostChase.wrap(lens.yaw - yaw)) > 0.144, "camera started in front of hanging lamp");
    Object.assign(lens, { radius: 8.331, yaw, pitch: 0.154, dirty: true });
    FrostStill.draw(rigView);
    check(!lights[2].obj.visible && lights[3].obj.visible, "wrong street light cropped");
    FrostStill.stop(rigView);
    check(
      lights.every(({ obj }, i) => obj.visible === (i !== 5)),
      "light visibility leaked",
    );
    check(JSON.stringify(v.lamps) === snapshot, "photograph changed lit lamps");
    check(
      rigView.guardArc.visible === !j && rigView.companion.mark.visible === !!j,
      "photo changed the guard or companion marker",
    );
  }
  // Chase camera sees the hero's shoulder through lamp #5. Reframe in
  // F3 twice and make sure an intentional lamp hide is never undone.
  const m = rigView.chase;
  Object.assign(port.h, { x: -4.4, z: -8 });
  knight.userData.pose(port.h, 1, port);
  stage.updateMatrixWorld(true);
  m.yaw = Math.atan2(port.h.x - puppet.x, port.h.z - puppet.z) + 2.97;
  m.free = true;
  m.pitch = 0;
  FrostChase.track(port, m, 0.2, 0.62);
  const eye = FrostChase.pose(m, port.h);
  cam.position.set(eye.x, eye.y, eye.z);
  cam.lookAt(eye.tx, eye.ty, eye.tz);
  cam.updateMatrixWorld();
  Art.watchlights.mask(rigView);
  const trim = lights.find((q) => q.cropped && q.shown);
  check(trim && !trim.obj.visible && trim.p.i === 4, "hero clipped by north lamp");
  for (let j = 0; j < 2; j++) {
    FrostStill.start(rigView);
    FrostStill.act(rigView, "subject");
    const lens = rigView.frozen;
    Object.assign(lens, { radius: 6.4, yaw: 0, pitch: 0.227, dirty: true });
    FrostStill.draw(rigView);
    check(trim.obj.visible && !lights[5].obj.visible, "F2 crop leaked into photo");
    FrostStill.stop(rigView);
    check(!trim.obj.visible && trim.cropped && !lights[5].obj.visible, "did not restore chase crop");
  }
  rigView.chase = null;
  Art.watchlights.mask(rigView);
  check(
    lights.every(({ obj }, i) => obj.visible === (i !== 5)),
    "perspective crop leaked into overhead view",
  );
  check(JSON.stringify(v.lamps) === snapshot, "chase altered a lamp");
  check(portrait.visible && knight.visible, "crop leaked into a character");
  report.pendants = lights.length;
  // A crowded 960 px HUD. Both projected labels begin underneath real
  // client rectangles, one at the hotkeys and one on the focus panel.
  for (const [id, y, h] of [
    ["combatCameras", 12, 154],
    ["focusFoe", 190, 150],
  ]) {
    const panel = document.createElement("div");
    panel.id = id;
    panel.style.cssText = "position:fixed;left:636px;width:308px;top:" + y + "px;height:" + h + "px";
    document.body.appendChild(panel);
    labels.push(panel);
  }
  const N = FrostNightmap,
    keys = [];
  const area = {
    ...rigView,
    w: 960,
    h: 600,
    project(p, height) {
      if (p === v.lamps[4]) return [707, height > 3 ? 82 : height > 2 ? 149 : height > 0.2 ? 326 : 396];
      if (p === v.lamps[5]) return [812, height > 3 ? 233 : height > 2 ? 291 : height > 0.2 ? 398 : 459];
      return p === puppet ? [412, 188] : [476, 239];
    },
  };
  const draw = (text, x, y) => keys.push({ text, x, y });
  v.phase = "arrive";
  v.order = v.lamps[4];
  N.labels(area, draw);
  check(keys.length === 2, "signs lost under the HUD");
  for (const [j, q] of keys.entries()) {
    check(q.y > 356 && q.y < 512 && q.x > 665, "lettering obscured by focus card");
    check(N.hit(area, q.x - 18, q.y - 6) === v.lamps[j + 4], "displaced sign did not select lamp");
    check(!N.hit(area, q.x, j ? 233 : 82), "invisible caption intercepted a strike");
  }
  check(keys[0].text.startsWith("前往"), "missing path sign");
  check(N.hit(area, 707, 149) === v.lamps[4], "uncropped housing not selectable");
  lights[4].cropped = true;
  check(!N.hit(area, 707, 149), "invisible housing intercepted a strike");
  check(N.hit(area, 707, 396) === v.lamps[4], "lost route to pendant seal");
  // Several drops share a pile behind the action bar, one lies under
  // the focus card and another under the live seal. The whole caption
  // must still be a loot click, even at its four corners.
  const bar = document.createElement("div");
  bar.id = "gearDevice";
  bar.style.cssText = "position:fixed;left:325px;top:462px;width:310px;height:119px";
  document.body.appendChild(bar);
  labels.push(bar);
  const drops = [0, 1, 2, 3, 1, 2].map((tier, j) => ({
    gear: { tier, name: "寒星·护腕" + (j + 1) },
    location: j === 4 ? [707, 396] : j === 5 ? [718, 216] : [480, 469],
  }));
  const loot = Object.assign(Object.create(FrostView.prototype), area, {
    camera: { top: 7 },
    ctx: document.createElement("canvas").getContext("2d"),
    game: { ...port, drops },
    project: (p, y) => p.location || area.project(p, y),
  });
  N.labels(loot, () => {});
  const captions = [];
  const write = loot.ctx.fillText.bind(loot.ctx);
  loot.ctx.fillText = (text, x, y) => {
    captions.push(text);
    write(text, x, y);
  };
  loot.dropLabels();
  const pack = loot.lootLabels;
  const panels = FrostView.captionBounds();
  check(pack.length === drops.length, "lost drops under controls " + pack.length);
  check(pack[0].item === drops[3] && drops[0].gear.tier === 0, "rare drops lost priority");
  check(
    captions.length === pack.length && pack.every((tag, j) => captions[j] === tag.item.gear.name),
    "blank or mismatched drop names",
  );
  for (const tag of pack) {
    for (const x of [tag.x - tag.w, tag.x, tag.x + tag.w]) {
      for (const y of [tag.y - tag.h, tag.y, tag.y + tag.h]) {
        check(loot.combatAt(x, y) === tag.item, "overlapping drop tags");
        check(!N.hit(loot, x, y), "lamp captured a drop click");
        check(
          panels.every((r) => x < r.left || x > r.right || y < r.top || y > r.bottom),
          "drop label behind HUD",
        );
      }
    }
  }
  report.pickups = pack.length;
  bar.hidden = true;
  loot.dropLabels();
  check(loot.lootLabels[0].y === 469.5, "hidden HUD still blocking drops");
  const tracked = drops[0].gear;
  check(FrostGlean.mark(loot.game, tracked), "cannot track ground item");
  captions.length = 0;
  loot.gleanMode = 3;
  loot.dropLabels();
  check(
    captions.length === 1 && captions[0] === "✦ " + tracked.name && loot.lootLabels[0].item.gear === tracked,
    "tracked drop caption lost",
  );
  FrostGlean.mark(loot.game, tracked);
  loot.game.drops = [];
  loot.dropLabels();
  check(!loot.lootLabels.length, "phantom pickup");
  v.kept = [4];
  check(!N.hit(area, keys[0].x, keys[0].y), "cleared lamp still selectable");
  v.phase = "boss";
  v.order = null;
  const left = keys[1];
  keys.length = 0;
  N.labels(area, draw);
  check(!keys.length && !N.hit(area, left.x, left.y), "stale label swallowed a combat click");
  const mimic = { x: 1, z: -5, hp: 72, kind: 1, mimic: true, veiled: true };
  port.enemies.push(mimic);
  N.labels(
    {
      ...area,
      project: (p, height) => (p === mimic ? [496, height > 2 ? 208 : 277] : area.project(p, height)),
    },
    draw,
  );
  check(
    keys.length === 1 && keys[0].text === "替身" && keys[0].y <= 196,
    "mirror name obscured by health bar",
  );
  report.signs = 3;
  for (const el of labels) el.remove();
  Art.release(stage);
  const volumes = new Set();
  for (const [kind, id] of [
    ["tell", 0],
    ["tell", 1],
    ["tell", 2],
    ["lock", 1],
    ["link", 1],
    ["land", 1],
    ["release", 0],
    ["release", 2],
    ["second", 0],
    ["strike", 0],
    ["cut", 1],
    ["fallen", 2],
    ["break", 2],
    ["dead", 1],
    ["ground", 1],
  ]) {
    const ac = new OfflineAudioContext(2, 48000, 48000);
    const bus = ac.createGain();
    bus.connect(ac.destination);
    FrostMarionetteAudio.play(ac, bus, { kind, id, x: 3, z: 2 }, { x: 0, z: 0 }, camera);
    const wave = await ac.startRendering();
    const peak = (c) => wave.getChannelData(c).reduce((m, x) => Math.max(Math.abs(x), m), 0);
    check(peak(1) > peak(0) && peak(0) > 0.004 && peak(1) < 0.842, "bad sound " + kind);
    if (kind === "tell") volumes.add(peak(1).toFixed(4));
    report.voices++;
  }
  check(volumes.size === 3, "indistinguishable warnings");
  return report;
};
