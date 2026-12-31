"use strict";
// A street visit is local camera state. The avatar, combat camera, building
// cursor and excursion timers are independent of the person walking here.
const FrostPromenade = (() => {
  const P = FrostFootways,
    T = THREE,
    C = FrostCivic,
    N = FrostNeighbors;
  function survey(view) {
    const hasQuay = !!view.stroll?.quay;
    const map = P.make(
      hasQuay ? FrostBorough.walking : null,
      view.game.s.buildings.some((b) => b.type === 6),
    );
    for (const b of view.game.s.buildings) {
      const { x, z } = Frost.plots[b.site];
      map.block(x, z, 1.78, 1.74);
    }
    const gate = Frost.portal;
    map.block(gate.x, gate.z, 1.18, 0.487);
    if (view.people?.userData.counter) map.block(C.granary.x, C.granary.z, 1.048, 0.781);
    const skip = new Set([view.water?.sea, view.gate.userData.rotor, view.people, view.machines]);
    function add(o) {
      if (skip.has(o) || o.userData?.picketDisplay) return;
      if (o.isMesh && o.material.depthWrite && !o.material.transparent && !o.material.alphaTest) {
        const g = o.geometry;
        map.mesh(g.attributes.position.array, g.index?.array, o.matrixWorld.elements);
      }
      for (const child of o.children) add(child);
    }
    if (hasQuay) {
      const quay = view.stroll.quay;
      for (const hub of quay.docks.userData.mills.values()) skip.add(hub);
      for (const l of quay.net.sites) {
        const fort = FrostBorough.curtain;
        if (l.t.k === 10 || l.t.k === 2 || l.t.k === 3 || l.t.k === fort.gate) continue;
        const p = Art.parcels.center(l.t),
          [w, h] = FrostBorough.sizeOf(l.t.k, l.t.r);
        if (l.t.k === 21) {
          // Follow the actual planters, benches and trellises, so a visitor
          // can cross adjoining plazas or pass under the arch. Open water
          // has no raised triangles. In winter the same pond is solid ice.
          if (l.t.craft?.[0] === "4" && C.season(view.game.s.civic) !== 3) map.block(p.x, p.z, 1.615);
          continue;
        }
        // Mesh edges define each buttress. Fill only the solid core, so
        // nearest() never selects a hollow tower or a wall's interior.
        if (l.t.k === fort.wall) {
          const exits = quay.net.fort.joins[l.at] || 10;
          map.block(p.x, p.z, 0.57);
          for (let i = 0; i < 4; i++) {
            if (!(exits & (1 << i))) continue;
            map.block(p.x + [0, 1.22, 0, -1.22][i], p.z + [-1.22, 0, 1.22, 0][i], 0.608);
          }
        } else map.block(p.x, p.z, w * 1.86 - 0.56, h * 1.86 - 0.56);
      }
    }
    view.landscape.updateWorldMatrix(true, true);
    add(view.landscape);
    if (view.standard?.userData.survey) view.standard.userData.survey(map);
    else if (view.standard) {
      view.standard.updateWorldMatrix(true, true);
      add(view.standard);
    }
    if (view.flagstaff) FrostFlagstaffArt.survey(view,map);
    return map.finish();
  }

  const $ = (q) => document.getElementById(q);
  const clamp = Frost.clamp,
    skies = ["暮色", "晴昼", "月夜"];
  const cabs = { water: "水桶", food: "餐食", wheat: "小麦", cloth: "布匹", goods: "货物" };
  function floor(view, x, z) {
    const ground = P.eyeFloor(view.stroll?.grid, x, z);
    // Isolated frontage previews can omit traffic and people entirely.
    if (z < -6 && z > -13) return Math.max(ground, Art.residents?.northEye?.(x, z) ?? 0);
    if (z < 17.2 || z > 20.6 || !view.game?.s?.civic?.open || view.game.hall < 4) return ground;
    return Math.max(ground, Art.traffic?.slipway?.(x, z, 0.839) ?? 0);
  }
  function aim(view, x, y, z, yaw, pitch) {
    const w = view.stroll;
    if (!w) return;
    Object.assign(w, P.nearest(w.grid, x, z), {
      yaw,
      pitch,
      bob: 0,
      pace: 0,
      interest: null,
      drag: null,
      focus: null,
      inspect: null,
      visiting: null,
      station: false,
      laurels: null,
      granary: false,
      dole: null,
      fov: 61,
      frontage: null,
    });
    w.camera.position.y = y + floor(view, w.x, w.z);
    w.fresh = true;
  }
  function quay(view, at) {
    const w = view.stroll,
      p = FrostQuayWalk.arrival(w, at);
    if (!p) return false;
    aim(view, p.x, 1.816, p.z, p.yaw, p.pitch);
    if (p.fov) w.fov = p.fov;
    w.frontage = at ?? FrostBorough.gate;
    return true;
  }
  function lookout(view, step = 1, wheelOnly = false) {
    const w = view.stroll;
    const points = P.lookouts.slice();
    const arch = view.game.s.lanes?.stamps && ["六境北门", 0, -3.31, 0, .479, 44];
    const bell = Art.carillon.lookout(view);
    if (bell) points.splice(2, 0, bell);
    const laurels = Art.laurels?.selected(view.game.s) && Art.laurels.lookout;
    if (laurels) points.splice(1, 0, laurels);
    if (view.posthouse) points.push(Art.posthouse.lookout);
    if (view.harborlife) points.push(Art.harborlife.lookout(view));
    const picket = Art.picket?.lookout(view);
    if (picket) points.push(picket);
    const wheel = Art.tidewheel?.lookout(view);
    if (wheel) points.push(wheel);
    if (arch) points.push(arch);
    w.place = wheelOnly && wheel ? points.indexOf(wheel) : (w.place + step + points.length) % points.length;
    const [, x, z, yaw, pitch] = points[w.place];
    aim(view, x, 1.816, z, yaw, pitch);
    if (points[w.place] === laurels) {
      w.fov = laurels[5];
      w.laurels = { x: w.x, z: w.z };
    }
    if (points[w.place] === bell) w.fov = bell[5];
    if (points[w.place] === wheel) w.fov = wheel[5];
    if (points[w.place] === arch) w.fov = arch[5];
    if (points[w.place] === picket) {
      w.station = true;
      w.fov = picket[5];
    }
  }
  function inspectWheel(view) {
    if (!view.stroll || !view.tidewheel) return false;
    view.stroll.hidden = false;
    // Other earned vistas may appear after the wheel.
    lookout(view, -1, true);
    return true;
  }
  function inspectPicket(view, id) {
    const w = view.stroll;
    if (!w) return false;
    Art.picket.refresh(view);
    const lens = Art.picket.lookout(view, id % 3);
    if (!lens) return false;
    w.hidden = false;
    const [, x, z, yaw, pitch] = lens;
    aim(view, x, 1.816, z, yaw, pitch);
    w.station = true;
    w.fov = lens[5];
    return true;
  }
  function visit(view) {
    const w = view.stroll;
    const people = view.people.children.filter((p) => p.userData.neighbor != null);
    const current = people.findIndex((p) => p.userData.neighbor === (w.interest?.neighbor ?? w.last));
    const next = people[(current + 1) % people.length],
      p = next.position;
    const x = p.x * 0.215,
      z = p.z + 1.941;
    w.last = next.userData.neighbor;
    const h = p.y + (next.userData.gaze ?? 1.533) * next.scale.y;
    aim(view, x, 1.816, z, 0, 0);
    // Aim from the legal point returned by nearest(). On the stairs the
    // resident and the visitor's camera can stand on different treads.
    w.yaw = Math.atan2(w.x - p.x, w.z - p.z);
    w.pitch = Math.atan2(h - w.camera.position.y - 0.375, 2.22);
    w.visiting = next;
  }
  // Branches can be walked through but the camera should avoid looking
  // through them. This mask is built only if the player visits a crew.
  function greenery(view) {
    const trees = FrostFootways.make();
    view.trees.updateWorldMatrix(true, true);
    view.trees.traverse((o) => {
      if (!o.isMesh || !o.material.alphaTest) return;
      const g = o.geometry;
      trees.mesh(g.attributes.position.array, g.index?.array, o.matrixWorld.elements);
    });
    return trees.finish();
  }
  // A crew will wait while the lord inspects its tools. Pick a clear
  // three-quarter angle, then try the side and rear on narrow lanes.
  function watch(view) {
    const w = view.stroll;
    if (!FrostWatch.running(view.game.s)) return false;
    const id = ((w.crew ?? -1) + 1) % 3;
    const person = view.people.children.find((p) => p.userData.delivery?.ward === id);
    if (!person) return false;
    w.crew = id;
    return observe(view, person);
  }
  // Keep the watch office's J cycle independent. K visits a distribution
  // counter first, then every actual supply run in production order.
  function bread(view) {
    const w = view.stroll, people = view.people;
    if (!w || !people?.userData.counter) return false;
    if (Art.breadline.changed(view.game.s, people.userData.report)) people.userData.refresh();
    const chain = Art.breadline.routes.flatMap((kind) =>
      people.children.filter((p) => p.userData.delivery?.cargo?.kind === kind));
    const stop = chain.indexOf(w.inspect);
    const cart = chain[w.granary ? 0 : stop >= 0 ? stop + 1 : chain.length];
    w.hidden = false;
    if (cart) {
      const { haul, inspection } = cart.userData;
      // Pick a loaded stretch when possible, so the itinerary can be read
      // even after a long absence. Only this actor's visual clock is cut.
      if (haul.returning || haul.depot > 0) inspection()(haul.departure - haul.tick);
      return observe(view, cart);
    }
    return counter(view, null);
  }
  function dole(view) {
    const w = view.stroll, people = view.people;
    if (!w || !people?.userData.counter || !Art.dole) return false;
    if (Art.breadline.changed(view.game.s, people.userData.report)) people.userData.refresh();
    const record = people.userData.report.closing;
    const page = w.dole == null ? 0 : w.dole + 1;
    return counter(view, page < Math.max(1, record.pages.length) ? page : null);
  }
  function counter(view, page) {
    const { x, z } = C.granary, w = view.stroll;
    const close = page != null;
    const pair = page === 3 && view.people.userData.report.closing.mate;
    const tx = x - (pair ? 0.429 : close ? 0.13 : 0), tz = z + (close ? 0.316 : 0);
    if (pair) aim(view, x + 0.943, 1.816, z + 2.947, 0, 0);
    else if (close) aim(view, x + 1.173, 1.816, z + 2.318, 0, 0);
    else aim(view, x + 0.771, 1.816, z + 3.132, 0, 0);
    w.yaw = Math.atan2(w.x - tx, w.z - tz);
    w.pitch = Math.atan2(1.23 - w.camera.position.y, Math.hypot(w.x - tx, w.z - tz));
    w.fov = close ? (pair ? 48 : 43) : 54;
    w.hidden = false;
    w.dole = page;
    w.granary = true;
    return true;
  }
  function observe(view, person) {
    const w = view.stroll;
    w.branches ??= greenery(view);
    function sight() {
      const yaw = person.rotation.y;
      person.updateWorldMatrix(true, false);
      const point = (h, y, l) => new T.Vector3(h, y, l).applyMatrix4(person.matrixWorld);
      const { x, z } = point(0, 0.339, 0.594);
      // A loaded axle tilts with the kerb. The arms and trolley share
      // that frame, but the driver keeps their upper body upright.
      const pad = person.userData.worker?.pad;
      const brow = point(0.76 * (pad?.roll || 0), person.userData.gaze ?? 1.55, 0.085 - 0.946 * (pad?.pitch || 0));
      const targets = (side) => {
        return [
          brow,
          point(0.42 * side, 1.405, 0.365),
          point(0.246 * side, 0.764, 1.254),
        ];
      };
      const left = targets(-1),
        right = targets(1);
      const offers = [];
      // Prefer the side that exposes the breast badge and the instrument.
      // Narrow lanes may need a smaller radius or a view over one shoulder.
      const radii = [2.827, 2.568, 3.165, 3.411];
      if (z > 20.27) radii.push(3.904, 4.437);
      for (const dist of radii) {
        for (const bend of [
          1.071, 0.843, 1.331, 0.674, 1.531, 1.758, 0.486, 1.95, 2.131, 0.245, 2.441, 2.77,
        ]) {
          for (const d of [-1, 1]) {
            const theta = yaw + bend * d;
            const p = new T.Vector3(x + Math.sin(theta) * dist, 1.816, z + Math.cos(theta) * dist);
            if (!P.clear(w.grid, p.x, p.z)) continue;
            p.y += floor(view, p.x, p.z);
            const line = d < 0 ? left : right;
            const score =
              Math.abs(dist - 2.827) +
              Math.abs(bend - 1.1) +
              (bend < 0.5 ? 2 : 0) +
              (bend > 1.781 ? 4 * (bend - 1.781) : 0) +
              (P.sight(w.grid, p, line[0], 0.25) ? 0 : 0.76) +
              (P.visible(w.grid, p, line[2], 0.354) ? 0 : 0.52) +
              (P.visible(w.branches, p, line[0], 0.232) &&
              P.visible(w.branches, p, line[2], 0.236) &&
              P.clear(w.branches, p.x, p.z)
                ? 0
                : 2.85);
            offers.push({ score, p, line });
          }
        }
      }
      offers.sort((a, b) => a.score - b.score);
      let lens = null,
        merit = Infinity;
      const open = offers.length ? Art.streetcraft?.glass(view, x, z, person) : null;
      for (const { score, p, line } of offers) {
        if (score >= merit) break;
        let total = score;
        if (open) {
          if (!open(p, line[0])) total += 15;
          if (total >= merit) continue;
          if (!open(p, line[1])) total += 9;
          if (total >= merit) continue;
          if (!open(p, line[2])) total += 6;
        }
        if (total < merit) {
          merit = total;
          lens = p;
        }
      }

      const steep = Math.abs(pad?.pitch || 0) > 0.137 || Math.abs(pad?.roll || 0) > 0.134;
      const base = [point(0, 0, -0.164), point(-0.451, 0, 1.295), point(0.451, 0, 1.295)];
      return { x, z, lens, brow, base, merit: merit + (open?.blocked ? 8 : 0) + (steep ? 6 : 0) };
    }
    // An exceptionally deep porch can cover a service kerb. Select one
    // clear stop before the cut, then leave both driver and lens alone
    // until the visitor chooses to leave. Never move the city's clock.
    let selected = sight(),
      offset = 0;
    if (selected.merit >= 6 && person.userData.inspection) {
      const shift = person.userData.inspection();
      const cycle = person.userData.haul.cycle;
      for (const delta of [0.926, 1.852, 3.311, cycle * 0.395, cycle * 0.636]) {
        shift(delta);
        if (person.userData.delivery.cargo?.total && person.userData.haul.load < 1) continue;
        const candidate = sight();
        if (candidate.merit < selected.merit) {
          selected = candidate;
          offset = delta;
        }
        if (selected.merit < 6) break;
      }
      shift(offset);
    }
    const { x, z } = selected;
    let lens = selected.lens;
    if (!lens) lens = P.nearest(w.grid, x * 0.837, z + 2.231);
    const distance = Math.max(0.1, Math.hypot(lens.x - x, lens.z - z));
    // The lens may be on dry stone while the crew stands higher on
    // a step or the quay. Project the helmet and both contact patches
    // onto the sight axis, leaving room for the action plate at the foot.
    const elevation = 1.816 + floor(view, lens.x, lens.z);
    const depth = (p) => ((p.x - lens.x) * (x - lens.x) + (p.z - lens.z) * (z - lens.z)) / distance;
    const top = Math.atan2(selected.brow.y + 0.234 - elevation, depth(selected.brow) - 0.109);
    const low = Math.min(...selected.base.map((p) => Math.atan2(p.y - elevation, depth(p))));
    const pitch = -0.5 * (top + low);
    aim(view, lens.x, 1.816, lens.z, Math.atan2(lens.x - x, lens.z - z), -pitch);
    const fit = (360 / Math.PI) * Math.atan(Math.tan((top - low) / 2) / 0.753);
    w.fov = clamp(fit, distance > 3.6 ? 42 : 57, 66);
    w.inspect = person;
    // Keep the plate on the driver's side. At 960x600 it would otherwise
    // conceal the lower spoke and the nearest tyre during a J inspection.
    const yaw = person.rotation.y;
    const side = (lens.x - x) * Math.cos(yaw) - (lens.z - z) * Math.sin(yaw);
    w.inspectSide = side < 0 ? "left" : "right";
    return true;
  }
  function start(view) {
    if (view.stroll || !view.build || !view.game.town) return;
    const camera = new T.PerspectiveCamera(61, view.w / view.h, 0.058, 176);
    camera.rotation.order = "YXZ";
    const connected = FrostQuayWalk.has(view);
    if (connected) camera.far = 242;
    const fjord = Art.fjord(null, connected);
    const { near, far } = view.scene.fog;
    const base = {
      near,
      far,
      mood: view.mood,
      sky: view.scene.background,
      visible: view.landscape.visible,
      pixel: view.gl.getPixelRatio(),
      vantage: view.vantage,
    };
    const w = (view.stroll = {
      camera,
      fjord,
      base,
      grid: null,
      place: 0,
      last: -1,
      hidden: false,
      focus: null,
      age: 0,
      travel: 0,
      cool: 0,
      nextBell: 6,
      nextSurf: 2.5,
      nextHammer: 1.08,
    });
    FrostQuayWalk.init(view, w);
    w.grid = survey(view);
    w.hasFlag = !!view.standard;
    w.plan = view.planSignature;
    view.vantage = 0;
    view.scene.add(fjord);
    view.scene.fog.near = 6.75;
    view.scene.fog.far = 47.5;
    view.scene.background = view.scene.fog.color;
    view.landscape.visible = true;
    view.hero.visible = view.ring.visible = view.weather.visible = false;
    if (view.backdrop) view.backdrop.hidden = true;
    view.gl.shadowMap.needsUpdate = true;
    view.ctx.clearRect(0, 0, view.w, view.h);
    if (view.software) view.gl.setPixelRatio(Math.min(base.pixel, Math.sqrt(1e6 / (view.w * view.h))));
    $("game").classList.add("street");
    $("strollAct").hidden = true;
    $("strollHud").hidden = false;
    // Keep the two native buttons stable across target changes. A keyboard
    // activation should return to the same person after the ledger or
    // conversation closes, never to the next passer-by.
    $("strollAct").onclick = (e) => {
      const person = w.interest?.neighbor, button = e.target.closest("button");
      w.returnTo = person != null && button ? { person, button } : null;
    };
    $("buildHud").hidden = true;
    $("world").style.cursor = "grab";
    lookout(view, 0);
  }
  function stop(view) {
    if(view.lodge)FrostLodgeUI.stop(view);
    const w = view.stroll;
    if (!w) return;
    const { base } = w;
    release(view, w.drag);
    w.cache?.dispose();
    FrostQuayWalk.stop(view, w);
    Art.release(w.fjord);
    view.stroll = null;
    view.scene.fog.near = base.near;
    view.scene.fog.far = base.far;
    view.scene.background = base.sky;
    view.landscape.visible = base.visible;
    view.vantage = base.vantage;
    view.cityLight(base.mood);
    if (view.water) {
      view.water.key = null;
      view.water.reflection.perspectiveSea.value = 0;
    }
    if (view.backdrop) view.backdrop.hidden = false;
    if (view.software) view.gl.setPixelRatio(base.pixel);
    for (const person of view.people.children) person.visible = true;
    $("strollAct").onclick = null;
    $("strollHud").hidden = true;
    $("buildHud").hidden = !view.build;
    $("game").classList.remove("street");
    $("world").style.cursor = "";
    view.cameraStep(1);
  }
  function rotate(w, dx, dy) {
    w.station = false;
    w.granary = false;
    w.dole = null;
    w.inspect = null;
    w.visiting = null;
    w.frontage = null;
    w.yaw = (w.yaw - dx) % (2 * Math.PI);
    w.pitch = clamp(w.pitch - dy, -1.21, 1.32);
    w.fresh = true;
  }
  function press(view, e) {
    if (e.button !== 0 && e.button !== 2) return;
    e.preventDefault();
    view.stroll.drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
    $("world").setPointerCapture(e.pointerId);
    $("world").style.cursor = "grabbing";
  }
  function drag(view, e) {
    const w = view.stroll,
      d = w.drag;
    if (e.pointerId !== d?.id) return;
    const scale = (0.00377 * w.fov) / 61;
    rotate(w, scale * (e.clientX - d.x), scale * (e.clientY - d.y));
    d.x = e.clientX;
    d.y = e.clientY;
  }
  function release(view, d) {
    if (!d || !view.stroll) return;
    const el = $("world");
    if (el.hasPointerCapture(d.id)) el.releasePointerCapture(d.id);
    view.stroll.drag = null;
    el.style.cursor = "grab";
  }
  function focus(view) {
    const w = view.stroll,
      s = view.game.s;
    if (w.inspect?.parent && w.inspect.visible) return { delivery: w.inspect.userData.delivery };
    if (w.granary && view.people.userData.counter) return { bread: true };
    if (w.visiting?.visible && w.visiting.parent === view.people)
      return { neighbor: w.visiting.userData.neighbor };
    const fx = -Math.sin(w.yaw),
      fz = -Math.cos(w.yaw);
    let best = null,
      win = Infinity;
    function trySpot(p, hit, radius, bias = 0, offset = 0.33) {
      const x = p.x - w.x,
        z = p.z - w.z,
        d = Math.hypot(x, z);
      if (d > radius || d < 0.228) return;
      const dot = (x * fx + z * fz) / d;
      if (dot < Math.cos((0.69 * w.fov) / 61 + 0.109)) return;
      const merit = d * 0.46 + (1 - dot) * 4 + bias;
      const visible = hit.picket != null || hit.bell != null ? P.sight : P.visible;
      if (merit >= win || !visible(w.grid, w, p, offset)) return;
      best = hit;
      win = merit;
    }
    for (const person of view.people.children) {
      if (!person.visible) continue;
      const { neighbor, delivery } = person.userData;
      if (neighbor != null) trySpot(person.position, { neighbor }, 3.726, -1.06);
      else if (delivery) trySpot(person.position, { delivery }, 3.3, delivery.ward != null ? -0.56 : 0.33);
      else if (person.userData.notice) trySpot(person.position, person.userData.notice, 3.85, -0.81, 0.46);
    }
    if (view.posthouse) trySpot(FrostPostroad.office.counter, { posthouse: true }, 3.72, -0.57, 0.984);
    if (view.people.userData.counter)
      trySpot(C.granary, { bread: true }, 4.61, -0.728, 1.735);
    if (view.harborlife) Art.harborlife.find(view, trySpot);
    if (view.tidewheel) Art.tidewheel.find(view, trySpot);
    Art.carillon.find(view, trySpot);
    Art.picket?.find(view, trySpot);
    FrostQuayWalk.find(w, trySpot);
    trySpot(FrostOutlands.northGate, { north: true }, 8.1, -0.46, 0.38);
    trySpot(Frost.portal, { gate: true }, 5.29, -0.2, 1.97);
    if (w.z < -16.8) trySpot({ x: 0, z: -32.281 }, { beacon: true }, 16.04, 0, 6.11);
    if (w.x > 15 && Math.abs(w.z - 0.614) < 4.23)
      trySpot({ x: 26.49, z: 0.614 }, { ship: true }, 11.86, 0, 8.2);
    for (const b of s.buildings) trySpot(Frost.plots[b.site], { site: b.site }, 7.12, 0.15, 3.87);
    return best;
  }
  const streets = (w) => {
    if (w.laurels && Math.hypot(w.laurels.x - w.x, w.laurels.z - w.z) < 1.1)
      return Art.laurels.lookout[0];
    if (w.interest?.bread) return "广场粮摊";
    if (w.interest?.bell != null) return "东港归铃";
    if (w.interest?.posthouse) return "北境驿亭";
    if (w.interest?.wheel) return "西港水轮坊";
    if (w.interest?.picket != null) return "哨兵营";
    if (w.interest?.merchant != null) return "商路信桅";
    const title = FrostQuayWalk.at(w);
    if (title) return title;
    if (Math.abs(w.x) > 17.7) return w.x > 0 ? "东港船台" : "西港堤岸";
    if (w.z < -16.62) return "灯塔栈道";
    if (w.z > 19.32) return "南湾观潮";
    if (Math.abs(w.x) > 4.35) return w.x > 0 ? "东岸工坊" : "西岸市巷";
    return w.z < -9 ? "北门拱廊" : w.z < 2.57 ? "议事广场" : "灯市长街";
  };
  function prompt(view) {
    const { stroll: w, game: g } = view,
      { s } = g,
      p = w.interest;
    if (!p) return "";
    if (p.bell != null) return Art.carillon.prompt(view, p.bell);
    let label = "",
      detail = "",
      portrait = "",
      button = "查看";
    if (p.quay != null) {
      [label, detail, button] = FrostQuayWalk.describe(w, p);
    } else if (p.neighbor != null) {
      const i = p.neighbor,
        r = N.residents[i],
        job = N.mission(s, i);
      portrait = FrostFolk.avatar(i);
      label = r.name + "　·　" + r.job;
      detail = !s.civic.open ? "初访霜港 · 开市后可接委托" : (job ? job[0] + "　" : "") + FrostFolk.hint(s, i);
      button = s.civic.open ? "看委托" : "看开市令";
    } else if (p.bread) {
      const report = view.people.userData.report;
      [label, detail, button] = w.dole == null ? Art.breadline.describe(report) : Art.dole.describe(report.closing, w.dole);
    } else if (p.delivery?.cargo?.kind) {
      [label, detail, button] = Art.breadline.ticket(p.delivery);
    } else if (p.delivery) {
      const { kind, from, to, ward } = p.delivery;
      const spec = FrostWatch.services[ward];
      label = spec
        ? spec.name + "　·　" + spec.title
        : (p.delivery.bridge ? "引桥货车" : "配送车") + "　·　" + (cabs[kind] || "物资");
      detail = spec && from === to ? "驻守 · " + C.key(from) : C.key(from) + " → " + C.key(to);
      if (spec && p.delivery.sites) detail += "　·　覆盖 " + p.delivery.sites.length + " 栋";
      button = spec ? "调度" : "查路线";
    } else if (p.picket != null) {
      [label, detail, button] = Art.picket.describe(view, p.picket);
    } else if (p.wheel) {
      [label, detail, button] = Art.tidewheel.describe(view);
    } else if (p.merchant != null) {
      [label, detail, button] = Art.harborlife.describe(view, p.merchant);
    } else if (p.posthouse) {
      label = "北境驿亭";
      detail = Art.posthouse.summary(s);
      button = "查看驿路";
    } else if (p.north) {
      label = "霜港北门";
      detail = "路印 "+FrostWaypost.count(s)+"/6　·　从北门走进旷野";
      button = "出城";
    } else if (p.gate) {
      label = "裂隙之门";
      detail = "准备武器和军需，前往 3D 秘境。";
      button = "选副本";
    } else if (p.ship) {
      label = s.saga.ship ? "远征旗舰" : "东港船坞";
      detail = "航海图 · 查看归航进度";
      button = "看海图";
    } else if (p.beacon) {
      label = "北港灯塔";
      detail = s.tide.tower ? "灯塔 Lv." + s.tide.tower + "　·　风暴海域" : "点亮灯塔，引导船队归航。";
      button = "看航路";
    } else {
      const b = s.buildings.find((b) => b.site === p.site);
      if (!b) return "";
      label = Frost.plans[b.type].name + "　Lv." + b.level;
      const id = FrostWatch.running(s) ? Art.patrol.warning(b) : -1;
      const extra = !s.civic.open
        ? "尚未开市"
        : b.type === 2
          ? C.homes[C.band(b)] + " · 安居 " + (b.standing || 0) + "/15"
          : b.type >= 8
            ? C.priority[C.status(b)]
            : s.civic.paving[b.site]
              ? "石板路"
              : "土路";
      detail =
        C.key(p.site) +
        "　·　" +
        (id < 0
          ? extra
          : FrostWatch.closed(b)
            ? FrostWatch.services[id].alarm + " · 剩余 " + (b.risk[id] - 99) + " 日"
            : FrostWatch.services[id].risk + " " + b.risk[id] + "/100");
      button = id >= 0 ? "处置" : b.type === 2 ? "查民情" : "管理";
    }
    return `${portrait}<span><strong>${label}</strong><small>${detail}</small></span><em><kbd>E</kbd> ${button}</em>`;
  }
  function map(view) {
    const w = view.stroll,
      team = view.people;
    const ctx = $("harborRose").getContext("2d");
    ctx.setTransform(2, 0, 0, 2, 0, 0);
    ctx.clearRect(0, 0, 154, 154);
    ctx.save();
    ctx.translate(77, 77);
    ctx.scale(2.23, 2.23);
    const line = (x, z, X, Z) => {
      ctx.beginPath();
      ctx.moveTo(x, z);
      ctx.lineTo(X, Z);
      ctx.stroke();
    };
    const disc = (x, z, r, color) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(x, z, r, 0, 2 * Math.PI);
      ctx.fill();
    };
    const south = w.quay && w.z > 25.4;
    if (south) {
      ctx.beginPath();
      ctx.arc(0, 0, 27.63, 0, Math.PI * 2);
      ctx.clip();
      FrostQuayWalk.map(w, ctx);
    } else {
      const island = "#6d6750";
      ctx.fillStyle = island;
      ctx.fillRect(-19.64, -21.07, 39.28, 42.14);
      ctx.fillRect(-1.89, -27.82, 3.78, 55.64);
      for (const z of P.berths) ctx.fillRect(-24, z - 0.83, 48, 1.66);
      ctx.strokeStyle = "#ac966799";
      ctx.lineWidth = 0.62;
      for (const x of [-11.4, 0, 11.4]) line(x, -20, x, 20);
      for (const z of [-9.55, -2.03, 5.39, 12.97]) line(-19, z, 19, z);
      ctx.lineWidth = 0.47;
      ctx.strokeStyle = "#d1b987a6";
      for (const b of view.game.s.buildings) {
        const { x, z } = Frost.plots[b.site];
        ctx.fillStyle = b.site === w.interest?.site ? "#ffdc8a" : b.type === 2 ? "#494437" : "#3a3228";
        ctx.fillRect(x - 2.44, z - 2.39, 4.88, 4.78);
        ctx.strokeRect(x - 2.44, z - 2.39, 4.88, 4.78);
        const id = FrostWatch.running(view.game.s) ? Art.patrol.warning(b) : -1;
        if (id >= 0) disc(x, z, FrostWatch.closed(b) ? 1.82 : 1.121, FrostWatch.services[id].tint);
      }
      if (view.posthouse) Art.posthouse.mark(ctx, FrostPostroad.office.x, FrostPostroad.office.z, 0.096);
      if (view.harborlife) Art.harborlife.mark(view, ctx);
      if (view.tidewheel) Art.tidewheel.mark(ctx, view);
      if (team.userData.counter) {
        disc(C.granary.x, C.granary.z, 1.25, "#2b2018");
        disc(C.granary.x, C.granary.z, 0.856, team.userData.report.short ? "#ed724f" : "#f6c261");
      }
      for (const p of team.children) {
        const i = p.userData.neighbor;
        const id = p.userData.delivery?.ward;
        if (id != null) {
          disc(p.position.x, p.position.z, 1.494, "#201d22");
          disc(p.position.x, p.position.z, 1.107, FrostWatch.services[id].tint);
        }
        if (i == null) continue;
        disc(p.position.x, p.position.z, 1.12, "#2d2b24");
        disc(p.position.x, p.position.z, 0.81, N.ready(view.game.s, i) ? "#ffdc76" : "#bcdfc0");
      }
      disc(Frost.portal.x, Frost.portal.z, 1.34, "#43d6ff");
      if (w.quay) {
        ctx.strokeStyle = "#997751";
        ctx.lineWidth = 3.4;
        line(0, 27, 0, 29);
      }
    }
    ctx.translate(w.x, w.z);
    ctx.rotate(-w.yaw);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, 8.5, ((-90 - w.fov * 0.71) * Math.PI) / 180, ((-90 + w.fov * 0.71) * Math.PI) / 180);
    ctx.closePath();
    ctx.fillStyle = "#ffe7a04a";
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(0, -3.62);
    ctx.lineTo(1.87, 1.57);
    ctx.lineTo(0, 0.73);
    ctx.lineTo(-1.87, 1.57);
    ctx.closePath();
    ctx.strokeStyle = "#38250c";
    ctx.lineWidth = 0.91;
    ctx.stroke();
    ctx.fillStyle = "#ffda7a";
    ctx.fill();
    ctx.restore();
    ctx.strokeStyle = "#d3b576";
    ctx.fillStyle = "#ffe8ac";
    for (let i = 0; i < 60; i++) {
      const a = (Math.PI * i) / 30,
        x = Math.sin(a),
        z = -Math.cos(a);
      const r = i % 5 === 0 ? 62 : 64.5;
      ctx.lineWidth = i % 5 === 0 ? 1.13 : 0.816;
      line(77 + r * x, 77 + r * z, 77 + 67 * x, 77 + 67 * z);
    }
    ctx.font = "bold 11px Georgia";
    ctx.textAlign = "center";
    ctx.fillText("N", 77, 10);
  }
  function display(view, dt) {
    const w = view.stroll,
      c = view.game.s.civic;
    $("strollHud").hidden = w.hidden;
    if (w.hidden) return;
    $("streetWatch").hidden = !c.watch?.active;
    $("streetBread").hidden = !view.people.userData.counter;
    $("streetQuay").hidden = !w.quay;
    const focusText = prompt(view);
    const side = w.inspect ? w.inspectSide : "";
    if (side !== w.side) {
      $("strollAct").dataset.driver = side;
      w.side = side;
    }
    if (w.focus !== focusText) {
      const near = $("strollNear"), hail = $("strollHail"), i = w.interest?.neighbor;
      const focused = document.activeElement === hail;
      near.innerHTML = focusText;
      const service = w.interest?.bread && Art.dole;
      const door=FrostLodgeUI.atDoor(w);
      hail.hidden = i == null && !service && !door;
      if(door){
        hail.dataset.act="street:house";
        hail.setAttribute("aria-keyshortcuts","U");
        hail.setAttribute("aria-label","进屋看看 (U)");
        hail.innerHTML="<kbd>U</kbd> 入室";
      }else if (service) {
        const next = service.label(view.people.userData.report.closing, w.dole);
        hail.dataset.act = "street:dole";
        hail.setAttribute("aria-keyshortcuts", "V");
        hail.setAttribute("aria-label", next);
        hail.innerHTML = "<kbd>V</kbd> " + next;
      } else if (i != null) {
        hail.innerHTML = "<kbd>Z</kbd> 交谈";
        hail.setAttribute("aria-keyshortcuts", "Z");
        hail.dataset.act = "hail:" + i;
        hail.setAttribute("aria-label", "与" + N.residents[i].name + "交谈");
      } else {
        delete hail.dataset.act;
        hail.removeAttribute("aria-label");
        if (focused && focusText) near.focus({ preventScroll: true });
      }
      $("strollAct").hidden = !focusText;
      w.focus = focusText;
    }
    if (w.returnTo && !$("strollHud").inert) {
      const { person, button } = w.returnTo;
      w.returnTo = null;
      // Escape can hide the dialogue one frame before the browser blurs
      // its answer button. Never steal focus from a visible control.
      const active = document.activeElement;
      if (w.interest?.neighbor === person && (active === document.body || active?.closest("[hidden], [inert]")))
        button.focus({ preventScroll: true });
    }
    w.redraw = (w.redraw || 0) - dt;
    if (w.redraw <= 0 || w.fresh) {
      const line = [
        streets(w),
        c.open ? C.seasons[C.season(c)] + " " + (c.day + 1) + " 日" : "霜港城",
        skies[view.mood],
        w.fov,
      ];
      const text = line.join("/");
      if (text !== w.calendar) {
        $("streetTitle").textContent = line[0];
        $("streetDay").textContent = line[1] + " · " + line[3] + "°";
        $("streetLight").textContent = line[2];
        w.calendar = text;
      }
      map(view);
      w.redraw = 0.078;
    }
    w.fresh = false;
  }
  function step(view, dt, keys, note) {
    const w = view.stroll;
    const k = (code) => +keys.has(code);
    const speed = k("ShiftLeft") || k("ShiftRight") ? 5.771 : 3.094;
    const a = k("KeyD") - k("KeyA"),
      b = k("KeyW") - k("KeyS");
    const turn = k("ArrowRight") - k("ArrowLeft"),
      tilt = k("ArrowDown") - k("ArrowUp");
    if (turn || tilt) rotate(w, turn * dt * 1.83, tilt * dt * 1.191);
    const run = Math.hypot(a, b);
    let dist = 0;
    if (run) {
      w.station = false;
      w.granary = false;
      w.dole = null;
      w.frontage = null;
      w.inspect = null;
      w.visiting = null;
      const sn = Math.sin(w.yaw),
        cs = Math.cos(w.yaw);
      dist = P.move(
        w.grid,
        w,
        ((a * cs - b * sn) * speed * dt) / run,
        ((-b * cs - a * sn) * speed * dt) / run,
      );
    }
    const step = dist > 0.0002;
    w.pace += (+step - w.pace) * Math.min(1, dt * 12);
    w.travel += dist;
    w.bob += dist * 4.087;
    if (note) {
      w.nextSurf -= dt;
      w.nextHammer -= dt;
      w.nextBell -= dt;
      const pier = Math.abs(w.x) > 17.45 || Math.abs(w.z) > 20.28;
      if (w.travel > 0.823) {
        w.travel %= 0.823;
        note(pier ? 152 : 108, pier ? 61 : 36, 0.114, "triangle", 0.073);
        note(pier ? 393 : 562, pier ? 171 : 242, 0.067, "triangle", 0.025, 0.022);
      }
      if (w.nextSurf < 0) {
        w.nextSurf = 4 + Math.random() * 4;
        if (pier) {
          const n = 893 + Math.random() * 200;
          note(n, n * 1.53, 0.21, "sine", 0.018);
          note(n * 1.51, n * 0.76, 0.592, "sine", 0.016, 0.179);
        }
      }
      if (w.nextBell < 0) {
        w.nextBell = 15.2;
        const density = 1 / (1 + 0.087 * Math.hypot(w.x, w.z + 11));
        for (const h of [0, 0.651])
          for (const q of [376, 763, 1142]) note(q, q * 0.995, 2.18, "sine", density * 0.022, h);
      }
      if (w.nextHammer < 0) {
        w.nextHammer = 2.73;
        const p = Frost.plots[view.game.s.buildings.find((b) => b.type === 1).site];
        const volume = 0.057 * clamp(1 - Math.hypot(p.x - w.x, p.z - w.z) / 9, 0, 1);
        if (volume > 0)
          for (const h of [0, 0.382]) {
            note(151, 74, 0.094, "triangle", volume, h);
            note(1477, 1341, 0.615, "sine", volume * 0.582, h);
            note(3145, 3136, 0.312, "sine", volume * 0.312, h);
          }
      }
    }
  }
  function draw(view, dt) {
    const w = view.stroll,
      t = view.t,
      cam = w.camera;
    if (FrostQuayWalk.refresh(view, w) || w.plan !== view.planSignature || w.hasFlag !== !!view.standard) {
      w.grid = survey(view);
      w.hasFlag = !!view.standard;
      w.branches = null;
      Object.assign(w, P.nearest(w.grid, w.x, w.z));
      w.plan = view.planSignature;
      w.interest = null;
      w.fresh = true;
    }
    // Constrain head movement and disable walk sway for reduced motion.
    const sway = view.feedback && w.pace > 0.0001 ? w.pace : 0;
    // The new quarter is built at a smaller scale. Match the eye height
    // of the porters as the visitor crosses the bridge, without a step.
    const stretch = clamp((w.z - 28.11) / 12.46, 0, 1);
    const eye =
      1.816 -
      0.461 * stretch * stretch * (3 - 2 * stretch) +
      floor(view, w.x, w.z) +
      sway * 0.023 * Math.cos(2 * w.bob);
    w.age += dt;
    cam.position.set(w.x, eye, w.z);
    cam.rotation.set(w.pitch, w.yaw, sway * Math.sin(w.bob) * 0.006, "YXZ");
    cam.aspect = view.w / view.h;
    cam.fov = w.fov;
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
    view.scene.background = view.scene.fog.color;
    view.landscape.visible = true;
    view.hero.visible = view.ring.visible = view.weather.visible = false;
    if (view.standard) {
      view.standard.scale.setScalar(1);
      view.standard.userData.wind?.(t);
    }
    for (const m of view.houses.children) m.visible = true;
    for (const obj of [view.gate.userData.rotor, view.people, view.machines])
      if (obj.parent !== view.scene) view.scene.add(obj);
    for (const hub of view.machines.children) Art.automata.advance(hub, t);
    for (const smoke of view.chimneys.children) smoke.userData.advance(t, cam);
    view.gate.userData.spin(t);
    Art.tributes.draw(view, t);
    if (view.beam) {
      view.beam.visible = true;
      view.beam.rotation.y = -1.19 + t * 0.397;
    }
    view.seaTime.value = t;
    if (Art.grounds?.time) Art.grounds.time.value = t;
    view.light.intensity = [2.11, 0.83, 3.08][view.mood];
    view.light.position.set(w.x, eye + 0.54, w.z);
    view.torch.intensity = (39 + 4 * Math.sin(t * 8) + 3 * Math.cos(t * 17)) * view.lampScale;
    view.gateLight.intensity = Art.obelisk.pulse(t);
    w.fjord.userData.advance(t, view.mood);
    view.posthouse?.move(t, view.lampScale);
    Art.harborlife.update(view, t);
    Art.seasonal.advance(view, t);
    Art.carillon.advance(view, t);
    if (view.tidewheel) Art.tidewheel.advance(view, t);
    w.steady = view.feedback === 0;
    view.people.userData.walk(t, w, dt);
    FrostQuayWalk.advance(view, w, dt);
    w.interest = focus(view);
    Art.reflectChannel(view);
    // Retain the static depth surface on software GL while the visitor
    // is still. Traffic, smoke and machinery keep animating in front of or
    // behind walls. Photographs always render the full scene independently.
    if (view.software && w.pace < 0.0001 && !w.drag) {
      const moving = [view.people, view.chimneys, view.machines, view.gate.userData.rotor];
      if (view.standard) moving.push(view.standard);
      if (view.flagstaff) moving.push(view.flagstaff);
      if (view.beam) moving.push(view.beam);
      if (view.posthouse) moving.push(view.posthouse.live);
      if (view.tribute) moving.push(view.tribute);
      if (view.harborlife) moving.push(view.harborlife.live);
      if (view.seasonal) moving.push(view.seasonal.live);
      if (view.carillon) moving.push(view.carillon.rack);
      if (view.tidewheel) moving.push(view.tidewheel.moving);
      if (w.quay) moving.push(w.quay.life, ...w.quay.docks.userData.mills.values());
      if (w.quay?.gateMotion) moving.push(w.quay.gateMotion);
      const frameKey = [
        w.x,
        w.z,
        w.yaw,
        w.pitch,
        w.fov,
        view.mood,
        view.w,
        view.h,
        Art.picket?.scenery(view) ?? w.plan,
        w.quay?.docks.userData.version,
        // Repaint only on a change between a moving and a still gate.
        Number(!!w.quay?.gateMotion),
      ].join("|");
      (w.cache ??= Art.survey.scenery()).draw({ view, camera: cam, moving, frameKey });
    } else Art.lighting.render(view, view.scene, cam);
    display(view, dt);
  }
  function zoom(w, amount) {
    w.fov = amount === 0 ? 61 : clamp(w.fov + amount, 29, 79);
    w.fresh = true;
  }
  return {
    survey,
    start,
    stop,
    draw,
    step,
    rotate,
    drag,
    press,
    release,
    lookout,
    inspectWheel,
    inspectPicket,
    visit,
    watch,
    bread,
    dole,
    quay,
    streets,
    zoom,
  };
})();
