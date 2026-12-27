"use strict";
// Exercise the actual sweep and defence callbacks. The practice room
// supplies a flat floor and F3 replay without scripting a night passage.
const desktop = require("./pc-fixture");
async function inspect() {
  await Art.ready();
  const T = THREE,
    D = FrostFencing;
  const result = {
    samples: 0,
    hits: 0,
    guards: 0,
    misses: 0,
    lamps: 0,
    swaps: 0,
    arrows: 0,
    peals: 0,
    sights: 0,
    replays: 0,
    falls: 0,
    turn: 0,
    edge: 0,
    feet: 0,
  };
  let where = "";
  const check = (condition, key, m = "") => {
    if (!condition) throw Error([where, key, m].join(" "));
  };
  function bladeClearance(geometry, parts, tool, regions) {
    const ids = geometry.index.array;
    function load(part, target = false) {
      const v = new Array(part.p.length / 3);
      for (let i = 0; i < v.length; i++) v[i] = new T.Vector3().fromArray(part.p, i * 3);
      const tris = [];
      const lt = (k) => v[ids[k] - part.offset / 3];
      for (let i = part.indexStart; i < part.indexStart + part.indexCount; i += 3) {
        const a = lt(i),
          b = lt(i + 1),
          c = lt(i + 2);
        tris.push({ i, a, b, c, bounds: target ? new T.Box3().setFromPoints([a, b, c]) : null });
      }
      return { part, root: part.joint, verts: v, tris, box: new T.Box3().setFromPoints(v) };
    }
    const targets = parts.filter((p) => regions.test(p.region)).map((p) => load(p, true));
    const blades = parts.filter((p) => p.joint === tool).map((p) => load(p));
    const rel = new T.Matrix4(),
      box = new T.Box3(),
      small = new T.Box3(),
      ray = new T.Ray(),
      q = new T.Vector3();
    const crosses = (face, k) => {
      function test(a, b) {
        ray.origin.copy(a);
        ray.direction.subVectors(b, a);
        return (
          ray.intersectTriangle(k.a, k.b, k.c, false, q) &&
          q.distanceToSquared(a) < ray.direction.lengthSq() - 1e-10
        );
      }
      return test(face.a, face.b) || test(face.b, face.c) || test(face.c, face.a);
    };
    const face = new T.Triangle();
    return (receive) => {
      for (const t of targets) {
        const r = t.part.region;
        if (!t.root.visible || t.root.scale.x < 0.01) continue;
        rel.copy(t.root.matrixWorld).invert().multiply(tool.matrixWorld);
        for (const b of blades) {
          if (!box.copy(b.box).applyMatrix4(rel).intersectsBox(t.box)) continue;
          for (const tri of b.tris) {
            face.a.copy(tri.a).applyMatrix4(rel);
            face.b.copy(tri.b).applyMatrix4(rel);
            face.c.copy(tri.c).applyMatrix4(rel);
            if (
              !small
                .makeEmpty()
                .expandByPoint(face.a)
                .expandByPoint(face.b)
                .expandByPoint(face.c)
                .intersectsBox(t.box)
            )
              continue;
            const hit = t.tris.find(
              (f) => f.bounds.intersectsBox(small) && (crosses(f, face) || crosses(face, f)),
            );
            if (!hit) continue;
            receive(r, tri.i, hit.i);
          }
        }
      }
    };
  }

  const stance = new T.Vector3(),
    tip = new T.Vector3(),
    twist = new T.Quaternion();
  function play(z, name, skin, frames, angle, gap, fallAfter, kit) {
    const guard = name === "guard",
      brace = name === "brace",
      miss = ["escape", "left", "retreat"].includes(name);
    const wake = name === "ring" || name === "fatal",
      cancel = wake || name === "lamp" || name === "thrust";
    const lightAt = name === "thrust" ? 0.115 : 0.17;
    const dt = 1 / frames;
    const label = [z, name, skin, frames].join("/");
    let view,
      landed = false,
      deflected = false,
      missed = false,
      lamp = false,
      swapped = null;
    const g = new Frost.World(
      Frost.initial(1),
      (key, p) => {
        if (!view) return;
        if (key === "knell" && p.event === "lamp") lamp = true;
        if (key === "counter") {
          Art.bindSteel.finish(view, p);
          landed = true;
          missed = !p.struck && !p.blocked;
        }
        if (key === "deflect" && FrostFX.surface.parry(view, p)) deflected = true;
        if (key === "contact" && p.defender) FrostFX.surface.resolve(view, p);
      },
      () => 0.612,
    );
    g.s.wins = [2, 2, 2];
    g.s.equip[0] = FrostArsenal.styled(g.s.equip[0], skin, 1);
    if (kit?.shield != null) {
      g.s.equip[9] = FrostArsenal.styled(g.s.equip[9], kit.shield, 1, kit.tempering);
      g.s.equip[1] = FrostArsenal.styled(g.s.equip[1], kit.body, 1);
    }
    check(D.practice(g, z, 7), "missing guard court");
    g.intro = 0;
    g.time = 17 + (kit?.phase || 0);
    const u = g.enemies[0],
      h = g.h,
      x = Math.sin(angle),
      c = Math.cos(angle);
    g.enemies = [u];
    Object.assign(h, { x: x * gap, z: c * gap, angle: Math.atan2(-x, -c) });
    Object.assign(u, {
      x: 0,
      z: 0,
      angle,
      bellArmor: true,
      knell: true,
      elite: 0,
      cool: 8,
      stun: 0,
      turn: 1,
      buckler: null,
      walk: 0,
      swing: 0,
      flash: 0,
    });
    if (brace) {
      check(D.guard(g, u, "key"), "failed to raise shield");
      if (z === 1) FrostBrace.adjust(g, true);
      for (let j = 0; j < 67; j++) D.step(g, 1 / 120);
    }
    let hero = FrostView.prototype.forgeKnight.call({ game: g }, g.s.equip);
    const actor = Art.contours.actor(() => Art.warrior(0, z, [], false, null, { knell: true, vault: true }));
    const rig = actor.userData,
      { bell, head, arms } = rig.knell;
    const { geom, parts } = rig.hitSurface;
    const clear = bladeClearance(geom, parts, rig.hilt, /头部|躯干|胸甲|腰部|肩甲|大腿|小腿|袍摆|裙甲|铜铃/);
    const joints = [head, rig.hilt, bell, arms[0].fist, arms[1].fist];
    const pose = () => joints.map((j) => j.matrixWorld.clone());
    const scene = new T.Scene();
    scene.add(hero, actor);
    view = {
      game: g,
      hero,
      scene,
      units: new Map([[u, actor]]),
      quality: "fast",
      fx: [],
      items: new Map(),
      camera: new T.PerspectiveCamera(49.5, 1.6, 0.093, 183),
      light: new T.DirectionalLight(),
      gl: { shadowMap: {}, render() {} },
      ctx: { clearRect() {} },
      chase: { ...FrostChase.state(), trim: { update() {} } },
      focus: g.h,
      ring: new T.Group(),
      w: 1100,
      h: 686,
      cameraStep() {},
      timed(o, life, tick) {
        scene.add(o);
        this.fx.push({ o, life, tick, at: this.t });
      },
    };
    if (name === "peal") {
      // Follow a travelling hunter into the peal, through an arrow hit,
      // then on through the first steps after handing back the axe.
      const n = { owner: u, room: 0, state: "duel", waves: [], tolls: 0 };
      g.trail = {
        night: n,
        region: z,
        visible: 0,
        seed: 195,
        active: 0,
        rooms: [{ kind: "start", id: 0, x: 0, z: 0, links: [] }],
      };
      u.cool = 0.285;
      u.turn = 0;
      const last = new T.Quaternion();
      const limit = FrostKnell.regions[z].wind + 0.97;
      let struck = false,
        clock = 0;
      for (let i = 0; clock < limit; i++) {
        where = label + "/ring/" + i;
        rig.pose(u, g.time, g);
        scene.updateMatrixWorld(true);
        result.samples++;
        clear((region) => {
          throw Error(where + " blade crossed " + region);
        });
        rig.hilt.getWorldQuaternion(twist);
        const speed = last.angleTo(twist) / dt;
        if (i) {
          check(speed < 22.3, "peal reversed the axe", speed);
          result.turn = Math.max(result.turn, speed);
        }
        last.copy(twist);
        clock += dt;
        g.time += dt;
        u.swing -= dt;
        FrostImpact.decay(u, dt);
        FrostKnell.tick(g, null, dt, { x: h.x, z: h.z }, () => true);
        FrostKnell.ai(g, u, dt, () => {
          throw Error("unexpected melee during peal");
        });
        if (z === 2 && !struck && n.waves[0]?.age > 0.41) {
          g.hit(u, g.attributes.attack * 2.85, "volley");
          check(u.reaction?.hit.source === "volley" && u.hp > 0 && u.calling, "lost the mid-peal archer");
          struck = true;
          result.arrows++;
        }
      }
      check(u.walk > 3 && n.tolls === 1 && !u.calling, "missing stride or peal", [
        u.walk,
        n.tolls,
        u.calling,
      ]);
      result.peals++;
      Art.release(actor);
      Art.release(hero);
      return;
    }
    function framing() {
      const eye = new T.Vector3(),
        ray = new T.Raycaster();
      const [x, y, z] = Art.belfry.slit[g.zone];
      const rigged = [rig.hitSurface.draw, hero.userData.hitSurface.draw];
      rig.hitSurface.repose();
      hero.userData.hitSurface.repose();
      for (const [w, h] of [
        [960, 600],
        [1170, 1080],
        [1920, 1080],
        [2560, 1080],
      ]) {
        view.w = w;
        view.h = h;
        const cam = view.camera;
        cam.aspect = w / h;
        cam.fov = Math.max(49.5, Math.min(71, (65 * h) / w));
        cam.updateProjectionMatrix();
        const p = (view.frozen = { index: 0, all: [g.h, u], light: 1 });
        FrostStill.act(view, "subject");
        const frame = () => [p.x, p.y, p.z, p.pitch, p.yaw, p.radius].join("/");
        const restore = frame();
        for (const solo of [false, true]) {
          if (solo) FrostStill.act(view, "solo");
          const r = p.radius * Math.cos(p.pitch);
          cam.position.set(
            p.x + r * Math.sin(p.yaw),
            p.y + p.radius * Math.sin(p.pitch),
            p.z + r * Math.cos(p.yaw),
          );
          cam.lookAt(p.x, p.y, p.z);
          cam.updateMatrixWorld();
          const seen = [-x, x].some((q) => {
            eye.set(q, y, z).applyMatrix4(head.matrixWorld);
            const delta = eye.sub(cam.position);
            ray.far = delta.length() - 0.009;
            ray.set(cam.position, delta.normalize());
            return !ray.intersectObjects(solo ? [rigged[0]] : rigged, false).length;
          });
          check(seen, "visor blocked by the axe or a neighbour", [w, h, solo]);
          result.sights++;
        }
        FrostStill.act(view, "solo");
        check(frame() === restore, "lost pre-solo framing");
      }
      view.frozen = null;
    }
    const clips = [];
    function replay() {
      const live = pose(),
        clock = g.time;
      FrostStill.start(view);
      const tape = view.frozen.review;
      check(tape && clips.length > 5, "no footage");
      for (const n of [clips.length - 2, 0, 3, 2]) {
        FrostRewind.seek(view, tape, n);
        scene.updateMatrixWorld(true);
        for (const [k, j] of joints.entries()) {
          const delta = j.matrixWorld.elements.map((v, i) => Math.abs(v - clips[n][k].elements[i]));
          check(Math.max(...delta) < 1e-5, "replay drift", n + "/" + k);
        }
        result.replays++;
      }
      FrostStill.stop(view);
      check(g.time === clock && joints.every((j, k) => j.matrixWorld.equals(live[k])), "lost the live pose");
    }
    function fall() {
      const live = pose();
      u.hp = 0;
      u.reaction = {
        span: 0.21,
        life: 0.21,
        hit: {
          source: "blade",
          side: -1,
          yaw: 0.741,
          point: { push: 0.37, speed: 1.2, mass: 1, vertical: 0, across: true },
        },
      };
      g.enemies = [];
      FrostView.prototype.poseUnits.call(view);
      const drop = view.fx.filter((x) => x.o.userData.thrown);
      const falling = view.fx.find((x) => x.o === actor);
      check(drop.length === 2 && falling, "axe and bell did not release together", drop.length);
      const at = (f) => {
        falling.tick(f);
        scene.updateMatrixWorld(true);
      };
      const same = (a, b) =>
        [0, 3, 4].every(
          (k) => Math.max(...a[k].elements.map((n, j) => Math.abs(n - b[k].elements[j]))) < 1e-5,
        );
      at(0);
      check(same(live, pose()), "hands snapped at release");
      check(!rig.bind && !rig.carry, "constraint survived the fatal blow");
      at(0.071);
      const early = pose();
      at(0.071);
      check(same(early, pose()), "a frozen grip moved");
      at(0.413);
      check(!same(early, pose()), "rig remained pinned");
      for (const piece of drop) Art.release(piece.o);
      result.falls++;
    }
    // Clear the real light chamber on the chosen frame. The gameplay
    // cancellation and the exposed shell must take effect immediately.
    const night = { tolls: 0, room: 0, owner: u, state: "duel", waves: [] };
    if (cancel || name === "volley")
      g.trail = {
        night,
        region: z,
        visible: 0,
        seed: 195,
        active: 0,
        rooms: [{ kind: "light", id: 0, x: 0, z: 0, links: [] }],
      };
    const w = (u.wind = wake ? null : FrostThreat.start(g, u));
    if (wake) {
      u.cool = u.turn = 0;
      FrostKnell.ai(g, u, dt, () => {
        throw Error("unexpected melee during peal");
      });
      check(u.calling && night.waves.length, "bell was never raised");
      for (const ring of night.waves) ring.age = night.waves[0].wind - 0.53;
    }
    const previous = new T.Quaternion();
    let release = null,
      asked = false,
      checked = false,
      inspected = false;
    for (let i = 0; i < frames * 1.12; i++) {
      where = label + "#" + i;
      if (guard && u.wind && w.t < 0.198 && !asked) {
        check(D.guard(g, u), "failed timed block");
        asked = true;
      }
      view.t = g.time;
      hero.userData.pose(D.pose(g), view.t, g);
      if (u.wind) Art.bindSteel.approach(view, u, actor);
      rig.pose(u, view.t, g);
      scene.updateMatrixWorld(true);
      result.samples++;
      clear((region, first, second) => {
        throw Error([where, "blade crossed", region, first, second].join(" "));
      });
      for (const s of rig.footsteps.soles) {
        s.leg.ankle.getWorldPosition(stance);
        const slip = actor.worldToLocal(stance).distanceTo(s.target);
        result.feet = Math.max(result.feet, slip);
        check(slip < 0.005, "sliding boot", slip);
      }
      rig.hilt.getWorldQuaternion(twist);
      if (release != null && g.time > release) {
        const speed = previous.angleTo(twist) / dt;
        result.turn = Math.max(result.turn, speed);
        check(speed < 22.3, "axe returned through opposite arc", speed);
      }
      previous.copy(twist);
      // A close sidestep can put the foreshortened edge right
      // across both eye openings while the warden prepares his cut.
      if (kit?.portrait && !inspected && u.wind?.t < 0.14) {
        framing();
        inspected = true;
      }
      if (landed && !checked) {
        check(rig.bind?.solution, "no live contact");
        const offset = tip
          .copy(rig.bind.solution.edge)
          .applyMatrix4(rig.hilt.matrixWorld)
          .distanceTo(rig.bind.hit);
        result.edge = Math.max(result.edge, offset);
        check(offset < 0.001, "missed the contact facet", offset);
        check(miss === missed && deflected === (guard || brace), "wrong strike result");
        if (miss) result.misses++;
        else if (deflected) result.guards++;
        else result.hits++;
        checked = true;
      }
      if (cancel && release != null) {
        check(
          lamp &&
            night.unbound &&
            !u.bellArmor &&
            !landed &&
            !u.wind &&
            !u.calling &&
            !rig.bind &&
            night.waves.length === 0,
          "interrupted combat resumed",
        );
        checked = true;
      }
      if (fallAfter !== undefined) {
        FrostRewind.record(view);
        if (swapped) check(view.rewind.hero === hero, "old loadout retained in F3");
        if (view.rewind.clips.length > clips.length) clips.push(pose());
        if (release != null && g.time - release >= fallAfter) {
          replay();
          fall();
          break;
        }
      }
      if (release != null && g.time - release > (name === "volley" ? 0.546 : 0.362)) {
        check(!rig.bind && !rig.carry && !rig.stand, "stale wrist pose");
        break;
      }
      g.time += dt;
      D.step(g, dt);
      const along = name === "retreat" ? 4.83 : 0,
        across = name === "escape" ? 5.19 : name === "left" ? -5.19 : 0;
      h.x += dt * (along * x + across * c);
      h.z += dt * (along * c - across * x);
      if (cancel && release == null && (wake ? night.waves[0].wind - night.waves[0].age : w.t) < lightAt) {
        FrostKnell.tick(g, null, dt, h, () => true);
        check(u.breach === 1.86 && u.stun === 1.57 && lamp, "lamp feedback was deferred");
        result.lamps++;
        release = g.time;
        if (name === "lamp") {
          g.s.bag.push(FrostArsenal.styled(g.s.equip[0], (skin + 1) % 7, 1));
          check(g.equip(g.s.bag.length - 1) && g.s.equip[0].skin !== skin, "weapon change failed");
          scene.remove((swapped = hero));
          view.hero = hero = FrostView.prototype.forgeKnight.call({ game: g }, g.s.equip);
          scene.add(hero);
          clips.length = 0;
          result.swaps++;
        }
      } else if (wake && release == null) for (const ring of night.waves) ring.age += dt;
      else if (u.wind) {
        FrostThreat.advance(g, u, w, dt);
        if (!u.wind) release = g.time;
      } else {
        u.swing -= dt;
        u.angle = Math.atan2(h.x, h.z);
        u.stun = Math.max(0, u.stun - dt);
        FrostImpact.decay(u, dt);
        if (name === "volley" && g.time - release >= 0.288 && !asked) {
          // Sentry's final volley reaches the attacker while his arm is
          // still locked to the old strike. Let the full reaction play out.
          g.hit(u, g.attributes.attack * 2.85, "volley");
          check(
            u.reaction?.hit.source === "volley" && u.hp > 0 && u.swing > 0,
            "volley skipped the recovering grip",
            [u.hp, u.swing, u.reaction?.hit.source],
          );
          result.arrows++;
          asked = true;
        }
      }
    }
    check(checked, "strike did not finish");
    Art.release(actor);
    Art.release(hero);
    if (swapped) Art.release(swapped);
  }
  for (let z = 0; z < 3; z++) {
    play(z, "peal", 0, 40, 1.028, 11.62);
    play(z, "guard", 0, 60, 1.039, 1.384, 0.105);
    play(z, "brace", 0, 40, -2.988, 1.29);
    play(z, "hold", 1, 60, -1.48, 1.43);
    play(z, "escape", 2, 60, 1.039, 1.384);
    play(z, "left", 3, 60, 1.039, 1.384, 0.169);
    play(z, "retreat", 4, 40, -0.57, 1.421);
    play(z, "guard", 5, 60, 2.885, 1.17);
    play(z, "guard", 6, 60, 0.93, 1.35);
    play(z, "brace", 0, 40, 1.57, 1.101);
    play(z, "ring", 1, 60, -0.42, 1.39);
    if (z > 0) play(z, "escape", 1, 40, 1.039, 1.382, undefined, { phase: 1.483, portrait: true });
    if (z === 2) {
      // The larger shields can arrest this long bit near the hip.
      play(z, "brace", 0, 60, -2.981, 1.379, undefined, {
        shield: 1,
        body: 1,
        tempering: 3,
        phase: 2.199,
      });
      play(z, "brace", 0, 48, -0.84, 1.162, undefined, {
        shield: 2,
        body: 0,
        tempering: 1,
        phase: 0.733,
      });
      play(z, "volley", 0, 120, 1.595, 1.38);
      // Last-moment lamp clear with the thrust already extended.
      play(z, "thrust", 6, 120, 3.058, 0.96, 0.245, { phase: 5.769 });
    }
    play(z, "fatal", 6, 40, 1.57, 1.4, 0);
    play(z, "lamp", 3, 60, 1.039, 1.384, 0.119);
  }
  check(
    result.replays === 52 &&
      result.falls === 13 &&
      result.lamps === 10 &&
      result.swaps === 3 &&
      result.arrows === 2 &&
      result.peals === 3 &&
      result.sights === 16,
    "missed F3 or a disarm",
    JSON.stringify(result),
  );
  return result;
}
desktop(
  "knell-melee-rigs",
  async ({ context, open, check }) => {
    await context.route("**/play.js", (r) =>
      r.fulfill({ status: 200, contentType: "text/javascript", body: "" }),
    );
    const page = await open();
    console.log("Bell warden cuts, deflections and releases", await page.evaluate(inspect));
    check();
  },
  { rig: true, timeout: 220000 },
).catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
