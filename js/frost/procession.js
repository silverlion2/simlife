"use strict";
// Follow the solver's actual deliveries. Staff changes and road edits hand
// the cart to a new route. A selected household gets its own visible worker.
Art.procession = (() => {
  const { T, pi, Form, lit } = Art;
  const B = FrostBorough,
    P = Art.parcels;
  const posts = {
    2: ["water", 0x348eaa],
    3: ["food", 0x953826],
    4: ["wheat", 0x996135],
    5: ["food", 0x9a602b],
    6: ["food", 0x235174],
    7: ["water", 0xa03724],
    8: ["cloth", 0x3a885e],
    9: ["books", 0x2e5383],
    11: ["cloth", 0x643570],
    12: ["pots", 0x8f4127],
    13: ["spices", 0x9b542a],
    14: ["music", 0x992161],
    15: ["cloth", 0x265353],
  };
  // Extend the centerline towards a door. Even two houses that share
  // just one road square can exchange a delivery without leaving the lane.
  function curb(site, road) {
    const p = B.point(road);
    const i = site.taken.find((j) => B.options[j].includes(road));
    if (i === undefined) return p;
    const q = B.point(i);
    return { x: p.x + (q.x - p.x) * 0.193, z: p.z + (q.z - p.z) * 0.193 };
  }
  function route(net, v) {
    const way = v.path.map(B.point),
      source = net.by.get(v.from),
      target = net.by.get(v.to);
    if (!way.length || !source) return [];
    way.unshift(curb(source, v.path[0]));
    way.push(target ? curb(target, v.path.at(-1)) : { x: 0, z: B.shore - 9.81 });
    return way;
  }
  function transports(work, focus) {
    const list = work.walks.slice();
    for (const l of work.stages) {
      const k = l.t.k;
      if (!l.open || !l.walk.length || !posts[k] || B.services.includes(k)) continue;
      list.push({ from: l.at, to: B.gate, path: l.walk.slice().reverse(), k, cost: l.walk.length * 2 });
    }
    const score = (v) =>
      (v.to === focus ? 280 : v.from === focus ? 240 : 0) +
      (v.k === 7 ? 16 : 0) +
      Math.min(v.cost, 25) +
      ((v.from * 53 + v.to * 23) % 9);
    list.sort((a, b) => score(b) - score(a));
    const seen = new Set(),
      first = [],
      later = [];
    for (const v of list) {
      if (v.to === focus || v.from === focus || !seen.has(v.k)) first.push(v);
      else later.push(v);
      seen.add(v.k);
    }
    return first.concat(later);
  }
  function porter(net, v) {
    const [kind, coat] = posts[v.k],
      way = route(net, v);
    const seed = v.from * 7 + v.to;
    const paved = v.path.filter((i) => net.cells[i].l === 2).length / v.path.length;
    const pass = {
      kind,
      coat,
      way,
      lane: 0.491,
      speed: (1.059 + 0.079 * (seed % 4)) * (1 + 0.39 * paved),
      ward: v.k === 7 ? 0 : null,
      level: net.cells[v.from].l,
    };
    const model = Art.residents.porter(pass, seed);
    model.scale.setScalar(0.709);
    model.userData.line = v;
    model.userData.delay = 0;
    return model;
  }
  function flare() {
    const obj = new T.Group(),
      rand = Art.random(710);
    for (let i = 0; i < 3; i++) {
      const tongues = new Form();
      for (let j = 0; j < 6; j++) {
        const a = rand() * 2 * pi;
        const x = 0.609 * Math.sin(a),
          z = 0.609 * Math.cos(a);
        const r = 0.284 + rand() * 0.377;
        tongues.sweep(
          lit(j % 3 ? 0xff6b16 : 0xffce4b),
          [
            [x, 0, z, r],
            [x + 0.166, r * 1.38, z, r * 0.7],
            [x - 0.09, r * 2.012, z - 0.117, r * 0.34],
            [x + 0.125, r * (3.413 + rand()), z, 0.019],
          ],
          6,
        );
      }
      obj.add(tongues.bake());
    }
    const glow = Art.halo(0xff5a16, 6.433, 0.741);
    glow.position.y = 1.152;
    obj.add(glow);
    obj.userData.advance = (time) => {
      for (let i = 0; i < 3; i++) {
        const y = time * 5.897 + (i * pi * 2) / 3;
        const part = obj.children[i];
        part.rotation.y = 0.238 * Math.sin(y * 0.51);
        part.rotation.z = 0.139 * Math.sin(y);
        part.scale.y = 0.77 + 0.443 * Math.sin(y);
      }
      glow.material.opacity = 0.789 + 0.169 * Math.sin(time * 9);
    };
    return obj;
  }
  function flue(t, fire) {
    if (fire)
      return [
        0,
        [
          0,
          2.257 + 1.163 * B.grade(t.h),
          1.98,
          2.01,
          1.16,
          3.169,
          2.098,
          4.749,
          3.652,
          4.36,
          0,
          3.033,
          3.147,
          4.301,
          5.419,
          2.076,
        ][t.k],
        0,
      ];
    if (t.k === 1 && B.grade(t.h)) return [-0.862, 3.313 + B.grade(t.h) * 1.074, -0.503];
    if (t.k === 5) return [-1.991, 3.572, -0.53];
    if (t.k === 8) return [2.383, 4.395, -2.546];
    if (t.k === 12) return [1.691, 4.55, -0.411];
    return null;
  }
  function frame(t) {
    const p = P.center(t);
    const actor = new T.Group();
    actor.position.set(p.x, 0, p.z);
    actor.rotation.y = (t.r * pi) / 2;
    return actor;
  }
  function chimney(t, smoke, fire) {
    const obj = frame(t),
      point = new T.Vector3(...smoke);
    const plume = FrostFX.smoke(point);
    plume.scale.setScalar(fire ? 1.55 : t.k === 1 ? 0.531 : 0.864);
    obj.add(plume);
    const flame = fire ? flare() : null;
    if (flame) {
      flame.position.copy(point);
      obj.add(flame);
    }
    obj.userData.advance = (time, cam) => {
      // The billboard is already built from the camera axes.
      plume.rotation.y = -obj.rotation.y;
      plume.userData.advance(time + t.at * 0.647, cam);
      flame?.userData.advance(time + t.at);
    };
    return obj;
  }
  function newLife() {
    const root = new T.Group(),
      actors = new Map();
    root.position.y = P.worldY + 0.012;
    const u = root.userData;
    u.work = null;
    u.actors = actors;
    u.update = (net, work, focus, veil, limit = 16) => {
      u.work = work;
      const old = new Map(actors);
      const hold = (key, make) => {
        if (old.delete(key)) return;
        const obj = make();
        root.add(obj);
        actors.set(key, obj);
      };
      const occupied = new Set();
      for (const v of transports(work, focus)) {
        if (occupied.has(v.from)) continue;
        occupied.add(v.from);
        const id = [
          "w",
          v.k,
          v.from,
          v.to,
          net.cells[v.from].l,
          ...v.path.map((i) => i * 2 + net.cells[i].l - 1),
        ].join("/");
        hold(id, () => porter(net, v));
        if (occupied.size >= limit) break;
      }
      for (const l of work.stages) {
        const t = l.t,
          fire = B.danger(t);
        if (!fire && (!l.open || veil?.has(t.at))) continue;
        const source = flue(t, fire);
        if (source)
          hold(["s", t.at, t.k, t.r, ...source, Number(fire)].join("/"), () => chimney(t, source, fire));
      }
      for (const [key, obj] of old) {
        Art.release(obj);
        actors.delete(key);
      }
      if (old.size) Art.streetcraft?.prune(root);
    };
    const curbside = [];
    u.advance = (dt, time, cam, docks, visitor = null) => {
      const study = visitor && Art.streetcraft?.focus(root, visitor);
      for (const [i, hub] of docks.userData.mills) {
        const station = u.work?.by.get(i);
        if (station?.open) hub.children[0].rotation.z -= dt * (0.416 + station.t.l * 0.095);
      }
      curbside.length = 0;
      for (const person of actors.values()) {
        const d = person.userData;
        if (!d.walk) {
          d.advance(time, cam);
          continue;
        }
        d.study = person === study;
        const guest = d.study ? visitor : null;
        const p = person.position;
        const blocked = () =>
          curbside.some((q) => {
            const x = p.x - q.position.x,
              z = p.z - q.position.z;
            const a = person.rotation.y,
              b = q.rotation.y;
            const pivot = 0.5885 * person.scale.z;
            const dx = x + pivot * (Math.sin(a) - Math.sin(b)),
              dz = z + pivot * (Math.cos(a) - Math.cos(b));
            if (dx * dx + dz * dz > 3.08) return false;
            const cos = Math.cos(b),
              sin = Math.sin(b);
            return Math.abs(dx * cos - dz * sin) < 0.71 && Math.abs(dx * sin + dz * cos) < 1.552;
          });
        d.walk(time - d.delay, guest);
        if (blocked()) {
          // If a junction is occupied, yield for a step. On a new route
          // stagger the initial departure instead of spawning inside a cart.
          if (!d.dispatched) {
            for (let k = 0; k < 6 && blocked(); k++) {
              d.delay -= 1.71;
              d.walk(time - d.delay, guest);
            }
          } else {
            d.delay += dt;
            d.walk(time - d.delay, guest);
          }
        }
        d.dispatched = true;
        curbside.push(person);
      }
    };
    return root;
  }
  return { route, newLife, transports };
})();
