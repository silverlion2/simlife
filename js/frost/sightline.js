"use strict";
// Picking exposed iron, cloth and weapons uses the whole articulated
// surface, including features omitted from the moving LOD. Compute a
// two-plane outcode at each live vertex once per ray. A triangle wholly
// to one side of either plane through that ray cannot be hit. Re-run the
// same Three.js intersection as a normal click on all remaining faces.
const FrostSightline = (() => {
  const T = THREE;
  const inv = new T.Matrix4(),
    sphere = new T.Sphere(),
    ray = new T.Ray();
  const a = new T.Vector3(),
    b = new T.Vector3(),
    c = new T.Vector3(),
    point = new T.Vector3();
  const rest = [];
  let codes = new Uint8Array(2048);
  function project(v) {
    // Both planes contain the ray. Build them against its largest
    // component to avoid a near-zero denominator at grazing angles.
    const { origin: o, direction: d } = ray;
    const ax = Math.abs(d.x),
      ay = Math.abs(d.y),
      az = Math.abs(d.z);
    const w = ax > ay ? (ax > az ? 0 : 2) : ay > az ? 1 : 2,
      u = (w + 1) % 3,
      t = (w + 2) % 3;
    const invD = 1 / d.getComponent(w);
    const x = d.getComponent(u) * invD,
      y = d.getComponent(t) * invD;
    const bx = o.getComponent(u) - x * o.getComponent(w),
      by = o.getComponent(t) - y * o.getComponent(w);
    if (codes.length * 3 < v.length) codes = new Uint8Array(Math.ceil(v.length / 3072) * 1024);
    // Keep seams and vertices on the ray in both half-spaces.
    const band = 1e-9;
    for (let j = 0, i = 0; j < v.length; j += 3, i++) {
      const h = v[j + w],
        X = v[j + u] - x * h - bx,
        Y = v[j + t] - y * h - by;
      codes[i] = (X > band) | ((X < -band) << 1) | ((Y > band) << 2) | ((Y < -band) << 3);
    }
  }
  function meshDistance(cast, s) {
    const mesh = s.draw,
      g = s.geom;
    const world = mesh.matrixWorld;
    if (!mesh.layers.test(cast.layers)) return Infinity;
    if (g.boundingSphere && !cast.ray.intersectsSphere(sphere.copy(g.boundingSphere).applyMatrix4(world)))
      return Infinity;
    ray.copy(cast.ray).applyMatrix4(inv.copy(world).invert());
    const pos = g.attributes.position.array,
      index = g.index.array;
    project(pos);
    let nearest = Infinity;
    const reverse = mesh.material.side === T.BackSide,
      cull = mesh.material.side !== T.DoubleSide;
    for (let i = 0; i < index.length; i += 3) {
      const u = index[i],
        v = index[i + 1],
        w = index[i + 2];
      if (codes[u] & codes[v] & codes[w]) continue;
      a.fromArray(pos, u * 3);
      b.fromArray(pos, v * 3);
      c.fromArray(pos, w * 3);
      if (!ray.intersectTriangle(reverse ? c : a, b, reverse ? a : c, cull, point)) continue;
      const distance = cast.ray.origin.distanceTo(point.applyMatrix4(world));
      if (distance >= cast.near && distance <= cast.far && distance < nearest) nearest = distance;
    }
    return nearest;
  }
  function distance(cast, actor) {
    const s = actor.userData?.hitSurface;
    let best = Infinity;
    rest.length = 0;
    actor.traverseVisible((o) => {
      if (!o.isMesh || !o.castShadow) return;
      // Art.contours keeps a reduced index for the GPU, but raycasts on
      // the original index with the very same live position buffer.
      const g = o === s?.draw ? s.geom : null;
      const position = g?.attributes.position;
      if (
        g?.index &&
        o.geometry.attributes.position === position &&
        position.itemSize === 3 &&
        position.array instanceof Float32Array &&
        !position.normalized &&
        !g.boundingBox &&
        !o.isSkinnedMesh &&
        !o.isInstancedMesh &&
        !g.morphAttributes.position &&
        !g.drawRange.start &&
        g.drawRange.count >= g.index.count &&
        o.material &&
        !Array.isArray(o.material)
      ) {
        best = Math.min(best, meshDistance(cast, s));
      } else rest.push(o);
    });
    if (rest.length) best = Math.min(best, cast.intersectObjects(rest, false)[0]?.distance ?? Infinity);
    rest.length = 0;
    return best;
  }

  // One picking order for motion and clicks. Looking never executes the
  // order. A click always uses a fresh ray and the latest game state.
  function pick(view, x, y) {
    const game = view.game;
    if (game.caravan) {
      const point = FrostWaybill.hit(view, x, y);
      if (point) return { kind: "caravan", point };
    }
    if (game.vigil) {
      const point = FrostNightmap.hit(view, x, y);
      if (point) return { kind: "vigil", point };
    }
    if (game.prism) {
      const point = Art.prism.pick(view, x, y);
      if (point) return { kind: "signal", point };
    }
    if (game.kindling) {
      const point = FrostKindling.aim(game.kindling);
      if (point && Art.waylight.pick(view, point, x, y)) return { kind: "signal", point };
    }
    const focus = view.combatAt(x, y, true);
    if (focus) return { kind: game.delve && focus.station != null ? "station" : "entity", point: focus };
    const p = view.point(x, y);
    // A journey beyond the gate keeps its world coordinates. Only a
    // closed battlefield clamps the cursor to a ring or a shoreline.
    if (game.range) return { kind: "ground", point: p };
    const r = Math.hypot(p.x, p.z);
    if (game.wreck) {
      const t = { x: 0, z: 0 };
      FrostWreck.move(t, p.x, p.z);
      p.x = t.x;
      p.z = t.z;
    } else if (game.siege) {
      const limit = FrostBastion.limit;
      p.x = Frost.clamp(p.x, -limit.x, limit.x);
      p.z = Frost.clamp(p.z, -limit.z, limit.z);
    } else if (game.zone === 3) {
      p.x = Frost.clamp(p.x, -Frost.shore.x, Frost.shore.x);
      p.z = Frost.clamp(p.z, -Frost.shore.z, Frost.shore.z);
    } else if (game.prism && r > 9.82) {
      p.x *= 9.82 / r;
      p.z *= 9.82 / r;
    } else if (!game.boarding && !game.caravan && !game.vigil && !game.trail && !game.delve && r > 10.4) {
      p.x *= 10.4 / r;
      p.z *= 10.4 / r;
    }
    return { kind: "ground", point: p };
  }
  function inspect(view, x, y) {
    const g = view.game;
    const { kind, point } = pick(view, x, y);
    if (kind !== "ground" && kind !== "entity") return { intent: "use" };
    if (kind === "entity" && !g.enemies.includes(point) && !g.drops.includes(point)) return { intent: "use" };
    // The same short attraction radius applies to the ground near a foe.
    const { near, loot } = g.atPoint(point, (gear) => FrostFX.allowPickup(view, gear));
    if (near) return { intent: "attack", foe: near };
    if (loot) return { intent: "claim" };
    if (point.shield && g.enemies.includes(point)) return { intent: "sealed", foe: point };
    return { intent: "move" };
  }
  function show(view, intent, foe = null) {
    view.underMouse = foe;
    const canvas = view.gl.domElement;
    if (canvas.dataset.intent === intent) return;
    if (intent) canvas.dataset.intent = intent;
    else delete canvas.dataset.intent;
  }
  function clear(view) {
    if (!view?.cursorSpot) return;
    view.cursorSpot = null;
    show(view);
  }
  function observe(view, e) {
    if (e.pointerType !== "mouse" || !view.pc?.focus || !FrostMouseWalk.available(view)) return clear(view);
    const k = view.uiScale || 1;
    const s = (view.cursorSpot ??= { at: -Infinity });
    s.manual = !!e.ctrlKey;
    s.x = e.clientX * k;
    s.y = e.clientY * k;
    s.moved = true;
  }
  function modifier(view, e) {
    const s = view?.cursorSpot;
    if (!s || e.key !== "Control" || s.manual === e.ctrlKey) return;
    s.manual = e.ctrlKey;
    s.at = -Infinity;
  }
  function update(view, now = performance.now()) {
    const s = view.cursorSpot;
    if (!s) return;
    if (!view.pc?.focus || !FrostMouseWalk.available(view)) return clear(view);
    if (view.walkPointer || s.manual) {
      s.moved = true;
      return show(view, "move");
    }
    const k = view.uiScale || 1,
      x = s.x / k,
      y = s.y / k;
    if (x < 0 || y < 0 || x >= view.w || y >= view.h) return clear(view);
    if (now - s.at < (s.moved ? 25 : 66)) return;
    const { intent, foe } = inspect(view, x, y);
    show(view, intent, foe);
    s.at = now;
    s.moved = false;
  }
  return { distance, pick, inspect, observe, modifier, update, clear };
})();
