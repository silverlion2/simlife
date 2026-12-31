"use strict";
// Follow the solver's actual deliveries. Staff changes and road edits hand
// the cart to a new route. A selected household gets its own visible worker.
Art.procession = (() => {
  const { T, pi, Form, lit } = Art;
  const B = FrostBorough,
    P = Art.parcels;
  // The southern open road gets more sky than the old alleys. Dyes
  // stay recognisable over the winter ground without turning neon.
  const posts = {
    2: ["water", 0x305567],
    3: ["food", 0x692f23],
    4: ["wheat", 0x725136],
    5: ["food", 0x724627],
    6: ["food", 0x25435a],
    7: ["water", 0x7b3020],
    8: ["wash", 0x365545],
    9: ["books", 0x33455b],
    11: ["cloth", 0x503451],
    12: ["pots", 0x673725],
    13: ["spices", 0x733d24],
    14: ["music", 0x5b2638],
    15: ["cloth", 0x254443],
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
  function freight(l) {
    const path = l.walk.slice().reverse();
    return { from: l.at, to: B.gate, path, k: l.t.k, cost: path.length * 2 };
  }
  // A visitor can follow a wagon to its workshop. The desk has its
  // own forecast, which changes with every edit and at midnight.
  // Resolve both endpoints again, never keep the earlier stock or road.
  function trace(work, line) {
    if (!line) return null;
    const l = work.by.get(line.from);
    if (!l?.open || l.t.k !== line.k || !l.walk.length) return null;
    if (line.to === B.gate) return posts[line.k] && !B.services.includes(line.k) ? freight(l) : null;
    return work.walks.find((v) => v.from === l.at && v.to === line.to && v.k === line.k) ?? null;
  }
  // The solver may send one workshop to several houses each night.
  // Show one of those trips per workshop. A selected service gets first
  // claim on a visible cart even on the seven-cart software map.
  function transports(work, focus, service = 0, dispatch = null) {
    const visible = work.walks.filter((v) => v.to === focus);
    const chosen =
      dispatch ?? visible.find((v) => v.k === service) ?? visible.find((v) => v.k === 3) ?? visible[0];
    const list = work.walks.slice();
    const visits = new Map();
    for (const v of list) {
      if (!visits.has(v.from)) visits.set(v.from, []);
      visits.get(v.from).push(v);
    }
    const traffic = new Uint8Array(B.size);
    for (const l of work.stages) {
      const k = l.t.k;
      if (!l.open || !l.walk.length || !posts[k] || B.services.includes(k)) continue;
      const run = freight(l);
      list.push(run);
      for (const i of run.path) traffic[i]++;
    }
    const score = (v) =>
      (v === chosen ? 280 : v.from === focus ? 240 : 0) +
      (v.k === 7 ? 16 : 0) +
      Math.min(v.cost, 25) +
      ((v.from * 53 + v.to * 23) % 9);
    list.sort((a, b) => score(b) - score(a));
    const seen = new Set(),
      first = [],
      later = [];
    for (const v of list) {
      if (v === chosen || v.from === focus || !seen.has(v.k)) first.push(v);
      else later.push(v);
      seen.add(v.k);
    }

    // Prioritise real fires and assigned meals. Among equivalent
    // deliveries spread the calls across homes and quieter streets.
    // None of this changes staffing, the ledger or the town clock.
    const homes = new Set();
    const merit = (v) => {
      const l = work.by.get(v.to);
      const emergency = v.k === 7 ? (B.danger(l.t) ? 180 : l.t.risk * 0.127) - (l.t.k === 7 ? 22 : 0) : 0;
      // A closed bath may still have an assigned well. Prefer a real
      // delivery when another stop can take the water or ration.
      const stocked = (v.k === 3 && l.meal >= 0) || (v.k === 2 && l.open);
      let pressure = 0;
      for (const i of v.path) pressure += traffic[i] * 0.72;
      const dist =
        Math.abs((v.to % B.width) - (v.from % B.width)) +
        Math.abs(Math.floor(v.to / B.width) - Math.floor(v.from / B.width));
      return (
        (v === chosen ? 1000 : 0) +
        emergency +
        (stocked ? 84 : 0) -
        pressure -
        (homes.has(v.to) ? 5 : 0) -
        (v.path.length < 3 ? 48 : 0) -
        Math.abs(v.path.length - 5) * 1.85 -
        dist * 0.28
      );
    };
    // A delivery between opposite doors on one square turns around in
    // place. Keep through traffic moving, but choose a different call for
    // a second crew that would need to turn on that same patch of street.
    const busy = new Set(),
      terminals = new Set(),
      local = new Set(),
      runs = [];
    const short = (v) => v.path.length === 1 && v.to !== B.gate;
    const available = (v) =>
      short(v)
        ? !terminals.has(v.path[0])
        : !local.has(v.path[0]) && (v.to === B.gate || !local.has(v.path.at(-1)));
    for (const v of first.concat(later)) {
      if (busy.has(v.from)) continue;
      busy.add(v.from);
      let trip = available(v) ? v : null;
      if (visits.has(v.from)) {
        let best = trip ? merit(trip) : -Infinity;
        for (const leg of visits.get(v.from)) {
          if (!available(leg)) continue;
          const rank = merit(leg);
          if (rank > best) {
            best = rank;
            trip = leg;
          }
        }
        if (!trip) continue;
        for (const i of trip.path) traffic[i]++;
        if (v.k !== 7) homes.add(trip.to);
      }
      if (!trip) continue;
      if (short(trip)) local.add(trip.path[0]);
      terminals.add(trip.path[0]);
      if (trip.to !== B.gate) terminals.add(trip.path.at(-1));
      runs.push(trip);
    }
    return runs;
  }
  // One run depicts the next settlement. A service keeps its instruments
  // both ways. A household ration, unlike an instrument, must actually
  // have been assigned to this particular destination in the forecast.
  function manifest(work, v) {
    if (v.k === 2) return work.by.get(v.to)?.open ? Art.traffic.waterLoad : 0;
    if (v.k === 3) {
      const home = work.by.get(v.to);
      if (home?.plate?.market != null) return home.plate.market;
      const meal = home?.meal;
      return meal === 1 || meal === 6 ? 1 << meal : 0;
    }
    if (B.services.includes(v.k)) return null;
    return work.by.get(v.from)?.cargo ?? 0;
  }
  // A market may cover just the first of two courses. Only this
  // destination's market portion belongs on this cart. The public
  // granary operates its own dispatch on the same night.
  function serving(work, v, cargo) {
    if (!cargo) return null;
    if (v.k === 4 || v.k === 5) {
      const q = Art.harvest?.output(work.by.get(v.from));
      return q?.amount ? { batch: q.kind, total: q.amount } : null;
    }
    if (v.k !== 3) return null;
    const meal = work.by.get(v.to)?.plate;
    if (!meal || meal.marketBread == null || meal.marketFish == null) return null;
    const bread = meal.marketBread, fish = meal.marketFish;
    return { kind: "food", bread, fish, total: bread + fish };
  }
  function porter(net, v, cargo, portion) {
    const [kind, coat] = posts[v.k],
      way = route(net, v);
    // A shipwright collects goods from the storehouse. Keep the canonical
    // workshop as the selected site, but deliver along the road inwards.
    if (v.k === 15) way.reverse();
    const seed = v.from * 7 + v.to;
    const paved = v.path.filter((i) => net.cells[i].l === 2).length / v.path.length;
    const pass = {
      kind,
      coat,
      cargo,
      portion,
      way,
      lane: 0.491,
      speed: (1.059 + 0.079 * (seed % 4)) * (1 + 0.39 * paved),
      ward: v.k === 7 ? 0 : null,
      level: net.cells[v.from].l,
    };
    return Art.residents.porter(pass, seed, 0.709);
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
  function flue(t, fire, working) {
    if (t.k === 1 && t.craft) return Art.manor.vent(t, fire);
    if (t.k === 20) return fire ? [0, 2.596 + 0.116 * t.l, 1.103] : null;
    if (t.k === 19) return fire || working ? Art.engineyard.vent(t.l) : null;
    if (fire)
      return [
        0,
        [
          0,
          2.257 + 1.163 * B.deeds.building(t),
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
    if (t.k === 1 && B.deeds.building(t)) return [-0.862, 3.313 + B.deeds.building(t) * 1.074, -0.503];
    if (t.k === 5 && working) return [-1.991, 3.572, -0.53];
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
  // The driver, drawbars and axle make a tapered capsule. The two ends
  // follow different arcs on a corner or when swinging into a doorway.
  // Keep a 3.3 s rolling prediction on each cart, reusing its samples.
  const spacing = 0.11,
    steps = 30,
    row = steps + 1;
  // The point used to decide whether to animate the driver leads the
  // drawn pose by up to one signal. Allow for a full turn of the drawbar
  // plus a stride, so a driver is already animated before entering range.
  const reach = 995,
    coast = (Math.sqrt(reach) + 2.5) ** 2;
  const flow = new Uint8Array(row * row);
  function inside(x, z, b, radius) {
    const dx = x - b.x,
      dz = z - b.z;
    const u = (dx * b.sx + dz * b.sz) * b.inv;
    const t = u < 0 ? 0 : u > 1 ? 1 : u;
    const ox = dx - b.sx * t,
      oz = dz - b.sz * t;
    const reach = radius + 0.251 + 0.127 * t;
    return ox * ox + oz * oz < reach * reach;
  }
  // The corners of the rectangular bed extend past the wheels. Use
  // its four separating axes when the two beds get close on a turn.
  function decks(a, b) {
    const dx = a.x1 - b.x1,
      dz = a.z1 - b.z1;
    if (dx * dx + dz * dz > 1) return false;
    const c = 1 + Math.abs(a.cos * b.cos + a.sin * b.sin);
    const s = Math.abs(a.cos * b.sin - a.sin * b.cos);
    const width = 0.303 * c + 0.338 * s,
      length = 0.338 * c + 0.303 * s;
    return (
      Math.abs(dx * a.cos - dz * a.sin) < width &&
      Math.abs(dx * b.cos - dz * b.sin) < width &&
      Math.abs(dx * a.sin + dz * a.cos) < length &&
      Math.abs(dx * b.sin + dz * b.cos) < length
    );
  }
  function touch(a, b) {
    if (a.convoy || b.convoy) return Art.graintrain.touch(a, b);
    const dx = a.cx - b.cx,
      dz = a.cz - b.cz;
    if (dx * dx + dz * dz > 3.61) return false;
    return (
      inside(a.x, a.z, b, 0.251) ||
      inside(a.x1, a.z1, b, 0.378) ||
      inside(b.x, b.z, a, 0.251) ||
      inside(b.x1, b.z1, a, 0.378) ||
      decks(a, b) ||
      (a.bend && decks(a.arc, b)) ||
      (b.bend && decks(a, b.arc)) ||
      (a.bend && b.bend && decks(a.arc, b.arc))
    );
  }
  // A junction is reserved for a pair of arms. Opposing vehicles can
  // pass in their own lanes. A terminal turn needs the whole intersection.
  function arm(id, other) {
    return other === id - 1 ? 1 : other === id + 1 ? 2 : other < id ? 4 : 8;
  }

  function close(p, d) {
    return d && Math.abs(p.cx - d.x) < 2.68 && Math.abs(p.cz - d.z) < 2.68;
  }
  // An outgoing workshop cart needs space to turn at its own door
  // when a patrol comes in from the opposite arm of the street.
  function priority(a, b) {
    const left = a.door,
      right = b.door;
    return (
      left &&
      right &&
      left.at === right.at &&
      left.road === right.road &&
      left.origin !== right.origin &&
      left.arm !== right.arm
    );
  }
  function mark(d, p) {
    p.door = close(p, d.startDoor) ? d.startDoor : close(p, d.endDoor) ? d.endDoor : null;
    const junction = d.junctions[p.node];
    p.kind =
      junction && Math.abs(junction.x - p.cx) <= 1.816 && Math.abs(junction.z - p.cz) <= 1.816
        ? junction.kind
        : 0;
  }
  function crossings(d, line, net, doors) {
    const path = line.path;
    d.junctions = [];
    if (path.length === 1 && line.to !== B.gate) return;
    const select = (at, road, b, origin) =>
      doors[road] ? { at, road, origin, ...B.point(road), arm: arm(road, b) } : null;
    d.startDoor = select(line.from, path[0], path[1] ?? B.gate - B.width, true);
    d.endDoor = line.to !== B.gate ? select(line.to, path.at(-1), path.at(-2), false) : null;
    for (let i = 0; i < path.length; i++) {
      const id = path[i];
      if (!doors[id] && B.options[id].filter((j) => B.curtain.road(net.cells[j])).length < 3) continue;
      const end = line.to === B.gate ? B.gate - B.width : -1;
      const b = path[i + 1] ?? end;
      const kind = i && b !== -1 ? arm(id, path[i - 1]) | arm(id, b) : 15;
      d.junctions[id] = { ...B.point(id), kind };
    }
    if (!d.queued) for (const p of d.path) mark(d, p);
  }
  function observe(d, p, time, previous) {
    d.probe(time, p);
    // The timber lip sweeps farther out between samples on a sharp
    // bend. Keep a second bed transform only for those segments.
    p.bend = !!previous && p.cos * previous.cos + p.sin * previous.sin < 0.986;
    if (p.bend) d.probe(time - spacing * 0.5, (p.arc ??= {}));
    p.at = time;
    p.sx = p.x1 - p.x;
    p.sz = p.z1 - p.z;
    p.cx = p.x + p.sx * 0.5;
    p.cz = p.z + p.sz * 0.5;
    p.inv = 1 / (p.sx * p.sx + p.sz * p.sz);
    p.node = B.coordinate(p.cx, p.cz);
    mark(d, p);
  }
  function knot(a, b) {
    return priority(a, b) || (a.kind && b.kind && a.node === b.node && (a.kind === 15 || a.kind !== b.kind));
  }
  // Opening the map or changing a service can introduce a new run in
  // mid-motion. Look on both legs, or wait off stage for the lane to clear.
  function place(d, time, ahead, fresh) {
    let best = -1,
      choice = time;
    const p = d.path[0];
    for (let i = 0; i < 33; i++) {
      const at = time + ((i * 0.381966) % 1) * d.cycle;
      observe(d, p, at);
      let score = 8;
      for (const other of ahead) {
        const q = other.path[0];
        if (
          touch(p, q) ||
          knot(p, q) ||
          (other.go && touch(p, other.path[1])) ||
          (fresh && other.moving && touch(p, other.start))
        ) {
          score = -1;
          break;
        }
        const dx = p.cx - q.cx,
          dz = p.cz - q.cz;
        score = Math.min(score, dx * dx + dz * dz);
      }
      if (score > best) {
        // A clear wheel at this instant is insufficient if the only
        // moves left to two close carts would put them nose to nose.
        if (score < 8) {
          for (let j = 1; j <= steps; j++) observe(d, d.path[j], at + j * spacing, d.path[j - 1]);
          if (ahead.some((other) => !meet(d, other))) continue;
        }
        choice = at;
        best = score;
        if (score === 8) break;
      }
    }
    if (best < 0) return false;
    d.clock = choice;
    for (let i = 0; i <= steps; i++) observe(d, d.path[i], choice + i * spacing, d.path[i - 1]);
    d.queued = false;
    return true;
  }
  // Try the next move along each path. If both would cut off the other
  // later (common at a bend), work backwards over the two local clocks.
  // flow[i,j] records a safe continuation from there to either horizon.
  // Bits 1, 2, 4 mean "a advances", "b advances", "both advance".
  function meet(a, b) {
    const p = a.path,
      q = b.path;
    const dx = p[0].cx - q[0].cx,
      dz = p[0].cz - q[0].cz;
    if (dx * dx + dz * dz > 119) return 7;
    let across = false,
      along = false;
    for (let k = 0; k <= steps; k++) {
      if (!across && touch(p[1], q[k])) across = true;
      if (!along && touch(p[k], q[1])) along = true;
      if (across && along) break;
    }
    if (!across || !along) return 4 + (touch(p[1], q[0]) ? 0 : 1) + (touch(p[0], q[1]) ? 0 : 2);
    for (let i = steps; i >= 0; i--) {
      const v = p[i];
      for (let j = steps; j >= 0; j--) {
        const at = i * row + j;
        flow[at] = touch(v, q[j])
          ? 0
          : i === steps || j === steps
            ? 1
            : flow[at + 1] | flow[at + row] | flow[at + row + 1];
      }
    }
    return flow[row] + 2 * flow[1] + 4 * flow[row + 1];
  }
  // If two routes have stopped, release a vehicle only into free space.
  // This relaxes right of way at the junction, never the physical bounds.
  function pass(a, all) {
    if (a.wait <= 4) return false;

    let count = 0;
    const end = a.path[1].node;
    for (const q of all)
      if (q.path[0].kind && q.path[0].node === end && ++count > 1 && a.wait <= 35) return false;
    for (let i = 1; i <= (a.wait > 37 ? 5 : 8); i++) {
      const step = a.path[i];
      for (const q of all) if (q !== a && touch(step, q.path[0])) return false;
      if (step.node !== end) break;
    }
    return true;
  }
  function options(a, b, all) {
    const p = a.path,
      q = b.path,
      permitted = meet(a, b);
    if (knot(p[0], q[0])) return permitted;
    let bits = permitted;
    if (knot(p[1], q[0]) && (priority(p[1], q[0]) || !(b.wait > 2 && (a.pass ??= pass(a, all))))) bits &= 6;
    if (knot(p[0], q[1]) && (priority(p[0], q[1]) || !(a.wait > 2 && (b.pass ??= pass(b, all))))) bits &= 5;
    if (knot(p[1], q[1])) bits &= 3;
    return bits || permitted;
  }
  function plan(all, pairs) {
    let count = 0;
    for (const d of all) {
      d.prior = d.moving;
      d.moving = d.go;
      if (d.go) {
        const head = d.path.shift();
        d.path[0].bend = false;
        observe(d, head, d.path[steps - 1].at + spacing, d.path[steps - 1]);
        d.path.push(head);
      }
      d.go = 1;
      d.pass = undefined;
    }
    for (let i = 0; i < all.length; i++) {
      for (let j = 0; j < i; j++) {
        const bits = options(all[i], all[j], all);
        if (bits === 7) continue;
        const pair = (pairs[count++] ??= {});
        pair.i = i;
        pair.j = j;
        pair.bits = bits;
      }
    }
    // A yielding driver's followers must also brake in this signal,
    // even when they occur earlier in the draw order. Only after these
    // stops propagate does the longest waiter win a remaining tie.
    for (let n = 0; n < all.length; n++) {
      let changed = false,
        tie = null;
      for (let k = 0; k < count; k++) {
        const pair = pairs[k],
          { i, j, bits } = pair,
          a = all[i],
          b = all[j];
        if (a.go && b.go) {
          if (bits & 4) continue;
          if (bits === 3) {
            tie ??= pair;
            continue;
          }
        }
        if (a.go && !(bits & 1)) {
          a.go = 0;
          changed = true;
        }
        if (b.go && !(bits & 2)) {
          b.go = 0;
          changed = true;
        }
      }
      if (!changed) {
        if (!tie) break;
        const a = all[tie.i],
          b = all[tie.j];
        const yielding = a.wait > b.wait ? b : a;
        yielding.go = 0;
      }
    }
    for (const d of all) d.wait = d.go ? 0 : d.wait + 1;
  }
  // Draw one signal behind the prediction. Match velocities at the ends
  // of each interval; the driver and both wheels stop on the same frame.
  function ease(d, u) {
    const v = 1 - u;
    const fraction = d.moving * (u * u * (3 - 2 * u) + d.prior * u * v * v - d.go * u * u * v);
    const rate = d.moving * (6 * u * v + d.prior * v * (1 - 3 * u) - d.go * u * (2 - 3 * u));
    d.clock = d.path[0].at - d.moving * spacing * (1 - fraction);
    return Math.max(0, Math.min(1, rate));
  }
  function newLife() {
    const root = new T.Group(),
      actors = new Map(),
      running = [],
      pending = [],
      pairs = [];
    root.position.y = P.worldY + 0.012;
    const u = root.userData;
    u.work = null;
    u.actors = actors;
    const harvest = Art.harvest?.create(root);
    let next = null,
      fresh = false;
    function admit(time, betweenSignals = false) {
      if (!pending.length) return;
      // Selecting a different service should not create an empty frame.
      // Cover the part of the preceding stride still being drawn, too.
      if (betweenSignals)
        for (const d of running) if (d.moving) observe(d, (d.start ??= {}), d.path[0].at - spacing);
      let left = 0;
      for (const person of pending) {
        const d = person.userData.transit;
        if (place(d, time, running, betweenSignals)) {
          person.visible = true;
          running.push(d);
        } else pending[left++] = person;
      }
      pending.length = left;
    }
    u.update = (net, work, focus, veil, limit = 16, service = 0, dispatch = null) => {
      u.work = work;
      u.quayStones = Art.residents?.quayStones(net);
      harvest?.update(work, focus, veil, limit <= 7);
      const old = new Map(actors);
      let changed = false;
      const keep = (key, make, replace = false) => {
        const prior = actors.get(key);
        old.delete(key);
        if (prior && !replace) return prior;
        const obj = make();
        root.add(obj);
        actors.set(key, obj);
        if (prior) {
          Art.release(prior);
          changed = true;
        }
        return obj;
      };
      running.length = pending.length = 0;
      const lines = transports(work, focus, service, dispatch).slice(0, limit);
      const convoys = Art.graintrain?.runs(net, work, focus, veil, limit) ?? [];
      // A workshop can be both a dispatch point and a patrol stop.
      // Treat that busy kerb as a junction even on a straight road.
      const doors = new Uint8Array(B.size),
        calls = new Uint8Array(B.size);
      for (const v of lines) {
        calls[v.from]++;
        if (v.to !== B.gate) calls[v.to]++;
      }
      for (const v of lines) {
        if (calls[v.from] > 1) doors[v.path[0]] = 1;
        if (calls[v.to] > 1) doors[v.path.at(-1)] = 1;
      }
      // Larder carts always pull out of the warehouse first. For
      // collections the given paid route is the loaded journey back.
      for (const q of convoys) {
        const path = q.way === "load" ? q.path.slice().reverse() : q.path;
        doors[path[0]] = 1;
        if (q.to !== B.gate) doors[path.at(-1)] = 1;
      }
      const admitRoute = (person, v, prior, replace) => {
        const d = person.userData;
        const trip = (d.transit = prior?.transit ?? {
          queued: true,
          path: Array.from({ length: row }, () => ({})),
          wait: 0,
          go: 0,
          moving: 0,
          prior: 0,
        });
        trip.probe = d.haul.probe;
        trip.cycle = d.haul.cycle;
        crossings(trip, v, net, doors);
        if (trip.queued) {
          person.visible = false;
          pending.push(person);
        } else {
          if (replace) d.walk(trip.clock);
          running.push(trip);
        }
      };
      for (const v of lines) {
        // Loading a different commodity changes the model but keeps
        // the lane, stride and current right of way. Repaving, moving
        // a door or changing the destination really does change the trip.
        const cargo = manifest(work, v);
        const id = [
          "w",
          v.k,
          v.from,
          v.to,
          net.cells[v.from].l,
          net.by.get(v.from).taken,
          net.by.get(v.to)?.taken,
          ...v.path.map((i) => i * 2 + net.cells[i].l - 1),
        ].join("/");
        const prior = old.get(id)?.userData;
        const portion = serving(work, v, cargo);
        // Bakery and harvest loads share one rigid draw per wagon.
        // Repack when the batch size changes, keeping its transit clock.
        const replace = prior && (prior.delivery.cargo !== cargo || !!prior.delivery.portion !== !!portion ||
          (portion?.batch != null && portion.total !== prior.delivery.portion.total));
        const person = keep(id, () => porter(net, v, cargo, portion), replace);
        if (prior && !replace && portion) Object.assign(prior.delivery.portion, portion);
        person.userData.line = v;
        admitRoute(person, v, prior, replace);
      }
      for (const q of convoys) {
        const prior = old.get(q.id)?.userData;
        const person = keep(q.id, () => Art.graintrain.make(net, q));
        person.userData.supply = q;
        const path = q.way === "load" ? q.path.slice().reverse() : q.path;
        admitRoute(person, { ...q, path }, prior, false);
      }
      for (const l of work.stages) {
        const t = l.t,
          fire = B.danger(t);
        if (!fire && (!l.open || veil?.has(t.at))) continue;
        const working = t.k === 5 ? !!(l.cargo & 2) : !!l.workshop;
        const source = flue(t, fire, l.team > 0 && working);
        if (source)
          keep(["s", t.at, t.k, t.r, ...source, Number(fire)].join("/"), () => chimney(t, source, fire));
      }
      for (const [key, obj] of old) {
        Art.release(obj);
        actors.delete(key);
      }
      if (changed || old.size) Art.streetcraft?.prune(root);
      fresh = pending.length > 0;
    };
    u.advance = (dt, time, cam, docks, visitor = null) => {
      const study = visitor && Art.streetcraft?.focus(root, visitor);
      const street = visitor?.quay?.life === root;
      harvest?.advance(time, cam, visitor);
      for (const [i, hub] of docks.userData.mills) {
        const station = u.work?.by.get(i);
        if (station?.open && (station.cargo & 1))
          hub.children[0].rotation.z -= dt * (0.416 + station.t.l * 0.095);
      }
      // No catch-up burst when walking back from another part of town.
      if (next === null || time - next > 2 * spacing || time < next - 2 * spacing) next = time;
      if (fresh && time < next) admit(time, true);
      fresh = false;
      while (time >= next) {
        admit(next);
        plan(running, pairs);
        next += spacing;
      }
      const fraction = Math.max(0, Math.min(1, 1 + (time - next) / spacing));
      for (const person of actors.values()) {
        const d = person.userData;
        if (!d.walk) {
          d.advance(time, cam);
          continue;
        }
        if (d.transit.queued) continue;
        d.study = person === study;
        d.haul.gestureTime = time;
        d.haul.rate = ease(d.transit, fraction);
        // Only the walking camera hides distant vehicles. Keep their
        // positions, loads and wheels current without posing every joint.
        // A just-dismissed close-up gets one last walk to restore its rig.
        if (street && !d.study && !d.approach?.root.visible) {
          const p = d.transit.path[0],
            dx = p.x - visitor.x,
            dz = p.z - visitor.z;
          if (dx * dx + dz * dz > coast) {
            d.haul.coast(d.transit.clock);
            continue;
          }
        }
        d.walk(d.transit.clock, d.study ? visitor : null);
      }
    };
    return root;
  }
  return { route, newLife, transports, reach, trace };
})();
