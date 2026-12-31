"use strict";
// Angles describe the camera's backward vector in the x,z plane, not the
// knight's heading. A free orbit and a selected opponent are independent.
const FrostChase = (() => {
  const clamp = (v, l, h) => Math.max(l, Math.min(h, v));
  const mix = (a, b, k) => a + (b - a) * k;
  const wrap = (y) => Math.atan2(Math.sin(y), Math.cos(y));
  const reach = (h, t) => Math.hypot(h.x - t.x, h.z - t.z);
  const heading = (h, t) => Math.atan2(h.x - t.x, h.z - t.z);
  const valid = (e) => e && e.hp > 0 && !e.shield;
  const prefs = () => ({ enabled: false, zoom: 1 });
  function read(raw) {
    try {
      const p = JSON.parse(raw);
      if (typeof p?.enabled === "boolean" && Number.isFinite(p.zoom) && p.zoom >= 0.62 && p.zoom <= 1.55)
        return { enabled: p.enabled, zoom: p.zoom };
    } catch {}
    return prefs();
  }
  const state = () => ({
    yaw: 0,
    spin: 0,
    pitch: 0,
    free: false,
    drag: /** @type {any} */ (null),
    follow: /** @type {any} */ (null),
    kicked: false,
    arm: 6,
    up: 4,
    lead: 1,
    offset: 0,
    shoulder: 0,
    courtWeight: 0,
    courtSide: 0,
    courtPan: 0,
    finishing: false,
    station: -1,
    hand: 1,
    aim: 1,
    scale: 1,
    azimuth: 0,
  });
  function movement(m, x, z) {
    if (!m) return { x, z };
    const a = m.azimuth,
      c = Math.cos(a),
      s = Math.sin(a);
    return { x: x * c + z * s, z: -x * s + z * c };
  }
  function orbit(m, dx, dy) {
    m.free = true;
    m.spin = 0;
    m.yaw = wrap(m.yaw - dx * 0.005);
    m.pitch = clamp(m.pitch + dy * 0.0036, -0.305, 0.663);
  }
  function refocus(m) {
    m.pitch = m.spin = 0;
    m.free = false;
  }
  // Explicit selection never issues an auto-attack. A player who changes
  // targets during an older click order also cancels that order.
  function cycle(g, m) {
    // Overhead play stores only the explicit selection on the world.
    // Never start a perspective camera just to cycle combat targets.
    m ??= state();
    const units = g.enemies.filter(valid);
    const at = m.free ? null : g.sight || g.lock || m.follow;
    refocus(m);
    if (!units.length) {
      if (!g.trail || g.h.walk) m.yaw = wrap(g.h.angle + Math.PI);
      g.sight = m.follow = null;
      return null;
    }
    if (g.lock) g.lock = g.target = null;
    const byAngle = (e) => Math.atan2(e.x - g.h.x, e.z - g.h.z);
    units.sort((a, b) => byAngle(a) - byAngle(b) || reach(g.h, a) - reach(g.h, b));
    const i = units.indexOf(at);
    const pick = i < 0 ? g.nearest(g.h) : units[(i + 1) % units.length];
    return (g.sight = m.follow = pick);
  }
  function primary(g, m) {
    const alive = (e) => valid(e) && g.enemies.includes(e);
    if (g.sight && !alive(g.sight)) g.sight = null;
    if (alive(g.lock)) return g.lock;
    if (g.sight) return g.sight;
    // A patrol beyond the road is scenery unless the player selects it
    // or it actually starts chasing. Never swing round to an idle pack.
    if (g.range) {
      // Keep the target in frame when another pack wakes at the rim.
      const guardian = g.range.spoor?.foe;
      if (guardian && g.opponent === guardian) return guardian;
      let pick = null, nearest = Infinity;
      for (const e of g.enemies) {
        if (!valid(e) || !e.awake || e.returning) continue;
        const gap=reach(g.h,e)*(m.follow===e?.81:1);
        if(gap < nearest) { pick=e;nearest=gap; }
      }
      return pick;
    }
    const closest = g.nearest(g.h);
    if (!closest) return null;
    if (alive(m.follow)) {
      const near = reach(g.h, closest),
        gap = reach(g.h, m.follow);
      if (gap <= near * 1.24 + 0.72 || (m.follow.kind === 2 && near > 3.57)) return m.follow;
    }
    return closest;
  }
  // Route indices overlap the mainland, whereas a night in the harbour
  // is beyond the mainland table. Each silhouette supplies both cameras
  // with a height, an occluding half-width and a comfortable framing.
  const road = [
    { radius: 1.548, centre: 1.747, width: 1.851, height: 3.783, pull: 1.321 },
    { radius: 1.424, centre: 1.301, width: 2.103, height: 2.981, pull: 1.257 },
    { radius: 1.568, centre: 1.501, width: 2.747, height: 3.142, pull: 1.434 },
  ];
  const watch = [
    { radius: 1.521, centre: 2.128, width: 1.134, height: 4.793, pull: 1.133 },
    { radius: 1.557, centre: 2.233, width: 1.193, height: 4.861, pull: 1.296 },
    { radius: 1.342, centre: 1.952, width: 1.691, height: 4.125, pull: 1.342 },
  ];
  const officers = [
    { radius: 1.096, centre: 1.454, width: 1.128, height: 3.051, pull: 1.091 },
    { radius: 0.853, centre: 1.057, width: 0.812, height: 2.249, pull: 0.553 },
  ];
  // Its raised mallet reaches above the crown. Use a stable
  // boom throughout the bout so the landing and the counter share a view.
  const forge = { radius: 1.863, centre: 2.537, width: 1.19, height: 5.51, pull: 1.748 };
  function framing(g, e) {
    if (e?.gale) return { radius: 1.57, centre: 1.85, width: 3.6, height: 4.5, pull: 1.43 };
    if (e?.chainbearer) return { radius: 1.326, centre: 1.602, width: 1.34, height: 3.44, pull: 1.062 };
    if (e?.lookingGlass) return { radius: 1.213, centre: 1.396, width: 1.23, height: 2.86, pull: 0.931 };
    if (e?.boarder != null) return officers[e.boarder] ?? null;
    if (e?.knell) return { radius: 1.121, centre: 1.394, width: 1.24, height: 2.941, pull: 0.994 };
    if (e?.kind !== 2) return null;
    if (e.roadborn != null || g.caravan) return road[e.roadborn ?? g.zone] ?? null;
    if (e.marionette) return watch[2];
    if (
      g.zone === 1 &&
      g.wave === 3 &&
      (g.rank >= 2 || g.kindling) &&
      !g.trail &&
      !g.delve &&
      !g.raid &&
      !g.vigil &&
      !g.boarding &&
      !g.gale &&
      !g.abbey &&
      !g.prism &&
      !g.siege &&
      !g.wreck &&
      !g.finale &&
      !g.practice &&
      !g.leg
    )
      return forge;
    return g.vigil ? (watch[g.vigil.chapter] ?? null) : null;
  }
  // At guard distance a third shoulder can sit directly in front of a
  // locked opponent, even when neither of the two fighters overlaps the
  // centre of the screen. Compare both sight lines in the horizontal
  // plane. A body between the lens and a face costs more than one behind.
  function block(r, a, d) {
    const across = clamp(1 - Math.abs(a) / (r + Math.max(0, d) * 0.074), 0, 1);
    const plane = clamp((3.61 - Math.abs(d)) / 2.01, 0, 1);
    return across * across * plane * (d > 0 ? 1.6 : 0.36);
  }
  function cover(g, h, target, yaw) {
    const s = Math.sin(yaw),
      c = Math.cos(yaw);
    const x = target.x - h.x,
      z = target.z - h.z;
    const cross = x * c - z * s,
      depth = x * s + z * c;
    let cost = 0;
    for (const e of g.enemies) {
      if (e === target || !valid(e)) continue;
      const dx = e.x - h.x,
        dz = e.z - h.z;
      if (dx * dx + dz * dz > 40) continue;
      const side = dx * c - dz * s,
        ahead = dx * s + dz * c;
      const r = e.kind === 2 ? 1.44 : e.creature ? 1.018 : 0.91;
      cost += 1.56 * block(r, side, ahead) + block(r, side - cross, ahead - depth);
    }
    return cost;
  }
  function escort(g, m, h, target, bearing, bias, dist, side = 0) {
    let packed = 0;
    for (const e of g.enemies)
      if (e !== target && valid(e)) packed += clamp((4.34 - reach(h, e)) * 0.51, 0, 1);
    const density = clamp(packed * 0.636, 0, 1) * clamp((4.81 - dist) / 1.96, 0, 1);
    if (!density) return null;
    const first = !m.kicked;
    let pick = bearing + bias * (side || 1),
      best = Infinity;
    for (const hand of [1, -1]) {
      for (const angle of [bias, 1.046, 1.267, 1.473, 0.622]) {
        const yaw = bearing + angle * hand;
        const turn = first ? 0 : Math.abs(wrap(yaw - m.yaw));
        const correction = turn * (0.524 + 0.821 * turn);
        const obstruction = cover(g, h, target, yaw) * density;
        const changeSide = hand === (side || 1) ? 0 : side ? 3.8 : 0.056;
        const penalty = (angle - bias) ** 2 * 0.412 + changeSide;
        const margin = Math.max(0, 0.836 - dist * Math.sin(angle));
        const score = obstruction + correction + penalty + margin * margin * 2;
        if (score + 1e-5 < best) {
          best = score;
          pick = yaw;
        }
      }
    }
    return { pick, density };
  }
  // The three open courts have room for a longer arc than a passageway.
  // At range look past the plume. As the fighters meet, let the sword
  // hands cross in profile. Fade the arc out under direct steering.
  function courtView(g, m, frame, dt, target, dist, zoom) {
    const aspect = frame.w / frame.h;
    const guided = target && !g.move?.x && !g.move?.z ? 1 : 0;
    const weight = m.kicked ? mix(m.courtWeight ?? 0, guided, 1 - Math.exp(-dt * 5.5)) : guided;
    m.courtWeight = weight;
    const u = clamp((10.5 - dist) / 8.5, 0, 1);
    const arc = mix(u * u * (3 - 2 * u), u, 0.28);
    const lord = target?.kind === 2;
    // Leave space above the north gate as the second company thins out.
    // The same subject occupies more horizontal space in a narrow window.
    const entrance = g.wave === 2 ? clamp((4 - g.enemies.length) * 0.4, 0, 1) * weight : 0;
    const width = clamp(1.72 / aspect - 1, 0, 0.77) * 3.3;
    // On short desktops the battle orders extend over the right shoulder.
    // Reserve that strip at the gate, easing back into profile for melee.
    const reserve = clamp((1280 - frame.w) / 320, 0, 1);
    const margin = reserve * (lord ? weight * clamp((dist - 1.5) / 2.8, 0, 1) : entrance * entrance);
    return {
      weight,
      entrance,
      margin,
      angle: lord ? 0.21 + 0.54 * arc : 0.365 + 1.3 * arc,
      pull: entrance * 1.65 * zoom + weight * (width + (lord ? 0.62 : 0.14)),
      lift: ((lord ? 0.1 : 1) * weight * (0.32 + 0.83 * arc) - 0.17 * entrance) / Math.sqrt(zoom),
      aim: 0.38 * margin + 0.54 * entrance + (lord ? 0.36 * weight : 0),
    };
  }
  // Pick a shoulder on acquisition, favouring the centre of the court.
  // Keep it through the strike and the follow-through. Small changes in
  // a stance must never send the camera around to the opposite side.
  function courtSide(m, h, bearing, bias, changed, finishing) {
    if (!finishing && (changed || !m.courtSide || m.finishing)) {
      const centre = Math.atan2(h.x, h.z);
      const cost = (angle) => Math.abs(wrap(angle - centre)) + 0.53 * Math.abs(wrap(angle - m.yaw));
      m.courtSide = cost(bearing + bias) <= cost(bearing - bias) ? 1 : -1;
    }
    m.finishing = finishing;
    return m.courtSide || 1;
  }
  /**
   * @param {{x:number,z:number,kind:number,retreat:number}|null} residual
   * @param {{w:number,h:number}|null} courtFrame
   */
  function track(g, m, dt, magnification = 1, residual = null, courtFrame = null) {
    const previous = m.follow;
    m.follow = primary(g, m);
    const target = residual || m.follow,
      h = g.h;
    const boss = target?.kind === 2;
    // A mirrored attendant can be the nearest target. Keep enough
    // headroom to read its master's hammer without changing the lock.
    const master = target?.mimic && !m.free ? g.vigil?.source : null;
    const accompany =
      master?.hp > 0 && reach(target, master) < 5.83 && reach(h, master) < 8.34
        ? framing(g, master)?.pull
        : null;
    const size =
      accompany ??
      framing(g, target)?.pull ??
      (boss
        ? target.hollow != null
          ? [1.173, 1.697, 1.931][target.hollow - 3]
          : g.zone === 3
            ? 2.53
            : g.zone === 4
              ? 1.791
              : g.siege
                ? 2.041
                : g.wreck
                  ? 3.24
                  : 1
        : target?.deep >= 2
          ? 1.416
          : 0);
    const dist = target ? reach(h, target) : 5;
    const close = clamp((7.6 - dist) / 6, 0, 1);
    const first = !m.kicked;
    const zoom = clamp(magnification, 0.62, 1.55);
    const court =
      courtFrame && !m.free && !m.drag ? courtView(g, m, courtFrame, dt, target, dist, zoom) : null;
    if (!court) m.courtWeight = m.courtSide = 0;
    const vessel=g.range?.skiff;
    if (vessel && first && !m.free) m.yaw = wrap(vessel.angle + Math.PI);
    const speed = first ? 1 : 1 - Math.exp(-dt * 6.2);
    const k = first ? 1 : 1 - Math.exp(-dt * 4.1);
    // At melee distance open the angle until both silhouettes read in
    // profile. Keep the horizontal offset on the same side across blows.
    let congestion = 0;
    if (target && !m.free && dist > 0.4) {
      const arc = g.gale && target === g.gale.owner ? 1.28
        : g.abbey && target === g.abbey.owner ? 1.162
        : g.prism && target === g.prism.owner ? 1.21
        : boss ? 0.493 : 0.772;
      let bias = 0.083 + close * arc;
      if (court) bias = mix(bias, court.angle, court.weight);
      const bearing = heading(h, target);
      const side =
        court && g.wave === 2 ? courtSide(m, h, bearing, bias, previous !== m.follow, !!residual) : 0;
      const flank =
        !boss && !g.boarding && !residual && dist < 4.81 && g.enemies.length > 1
          ? escort(g, m, h, target, bearing, bias, dist, side)
          : null;
      congestion = flank?.density || 0;
      let goalYaw = flank?.pick ?? bearing + bias * (side || 1);
      if (court?.entrance) {
        // The third wave enters at (0, -4). Move the gate into the
        // background while the last guard still has the player's lock.
        const gate = wrap(Math.atan2(h.x, h.z + 4) - goalYaw);
        goalYaw += clamp(gate, -1.47, 1.47) * court.entrance * Math.min(1, dist / 2.8) * 0.92;
      }
      const diff = wrap(goalYaw - m.yaw);
      if (first) {
        m.yaw = wrap(m.yaw + diff);
        m.spin = 0;
      } else if (dt > 0) {
        // A few degrees of leeway prevent small stance corrections from
        // constantly steering the player's movement. Filter velocity in
        // seconds, not angular displacement in frames.
        const deflection = Math.sign(diff) * Math.max(0, Math.abs(diff) - 0.124 * congestion);
        const rate = court ? 2.85 - 0.47 * congestion : 3.694 - 1.277 * congestion;
        const goal = clamp((deflection * speed) / dt, -rate, rate);
        const inertia = court ? Math.exp(-dt * 24) : Math.exp(-dt * 14) * congestion;
        const turn = clamp(mix(goal, m.spin || 0, inertia), -rate, rate);
        // Brake the arm through zero when a new attack reverses the orbit.
        m.spin = court ? clamp(turn, m.spin - dt * 28, m.spin + dt * 28) : turn;
        m.yaw = wrap(m.yaw + m.spin * dt);
      }
    } else if (!target && !m.free && !m.drag && g.range?.skiff && (g.range.skiff.goal || g.range.angling) && dt>0) {
      // Look over the bow on a route. Manual input keeps a stable heading.
      const delta = wrap(g.range.skiff.angle + Math.PI + (g.range.angling?.phase ? .47 : 0) - m.yaw);
      m.spin=mix(m.spin||0,clamp(delta*3.1,-1.94,1.94),1-Math.exp(-dt*9));
      m.yaw=wrap(m.yaw+m.spin*dt);
    } else if (!target && !m.free && !m.drag && g.range?.active && g.target && dt>0) {
      // Look a few metres through a switchback. Short graph edges and
      // temporary pivots should not jolt the camera through a right angle.
      let goal=g.target;
      for(const point of g.range.path) {
        if (reach(h,goal)>4.9)break;
        goal=point;
      }
      const delta=wrap(heading(h,goal)-m.yaw);
      const turn=clamp(delta*3.87,-2.07,2.07);
      m.spin=mix(m.spin||0,turn,1-Math.exp(-dt*10.5));
      m.yaw=wrap(m.yaw+m.spin*dt);
    } else m.spin = 0;
    const boom =
      (vessel ? 7.82 : 6.118) / zoom + size * 1.562 + (residual?.retreat || 0) * 1.09 + (court?.pull || 0);
    const rise =
      ((vessel ? 4.28 : 3.334) + 1.209 * congestion) / zoom + size * 0.612 + (court?.lift || 0);
    const turn = m.pitch;
    m.arm = mix(m.arm, Math.max(1.418, boom * Math.cos(turn) - rise * Math.sin(turn)), k);
    m.up = mix(m.up, Math.max(1.68, 1.176 + boom * Math.sin(turn) + rise * Math.cos(turn)), k);
    m.lead = mix(m.lead, (target ? clamp(0.266 * dist, 1.003, 2.97) : vessel ? 1.23 : 1.6) / Math.sqrt(zoom), k);
    let offset = (m.free ? 0.571 : target ? 0.701 + 0.225 * close : 0.476) / Math.sqrt(zoom);
    if (target) {
      const dx = target.x - h.x,
        dz = target.z - h.z;
      const across = dx * Math.cos(m.yaw) - dz * Math.sin(m.yaw);
      const depth = -(dx * Math.sin(m.yaw) + dz * Math.cos(m.yaw));
      // Both left- and right-handed orbits keep the strike between
      // the silhouettes. Do not re-centre on distant targets.
      const middle = (across * 0.51 * (m.arm + m.lead)) / Math.max(2.6, m.arm + depth * 0.5);
      const centre = residual ? 1 : clamp((5.25 - dist) / 1.71, 0, 1);
      offset = mix(offset, clamp(middle, -2.206, 2.206), centre);
      if (court) {
        // Bisect the angle at the lens. A world-space midpoint gives
        // too little room to the nearer shield at maximum zoom.
        const angle = Math.atan2(across, Math.max(1.35, m.arm + depth));
        const focus = Math.tan(angle * (boss ? 0.49 : 0.537)) * (m.arm + m.lead);
        offset = mix(offset, clamp(focus, -2.1, 2.1), court.weight);
      }
    }
    if (court?.margin) offset += 0.24 * court.margin * (m.arm + m.lead);
    // A low chest disappears behind the hero when approached head-on.
    // Slide the boom to the approaching side, retaining it across the
    // centre line. Free orbit, combat and moving away return control.
    let rest = 0;
    if (!target && !m.free && g.delve) {
      const s = Math.sin(m.yaw),
        c = Math.cos(m.yaw);
      for (const room of g.delve.map.rooms) {
        const at = room.fixture;
        if (!at) continue;
        const dx = at.x - h.x,
          dz = at.z - h.z;
        const front = -dx * s - dz * c;
        if (front <= 0 || front > 6.19) continue;
        const across = dx * c - dz * s;
        const weight =
          clamp((6.19 - front) / 2.82, 0, 1) *
          clamp(front * 1.34, 0, 1) *
          clamp((2.86 - Math.abs(across)) * 0.695, 0, 1);
        if (weight <= rest) continue;
        if (m.station !== room.id) {
          m.hand = across < -0.1 ? -1 : 1;
          m.station = room.id;
        }
        rest = weight;
      }
    }
    if (!rest) m.station = -1;
    m.shoulder = mix(m.shoulder, (rest * m.hand) / Math.sqrt(zoom), speed);
    m.up += (k * rest * 1.371) / Math.sqrt(zoom);
    if (rest) offset = mix(offset, (m.hand * 0.683) / Math.sqrt(zoom), rest);
    if (court && !first && dt > 0) {
      // The look point may reverse while the arm continues in the same
      // direction. Limit its acceleration separately, in units of boom length.
      const span = dt * (m.arm + m.lead);
      const pan = ((offset - m.offset) * (1 - Math.exp(-dt * 5.2))) / span;
      m.courtPan = clamp(clamp(pan, -0.95, 0.95), m.courtPan - dt * 13, m.courtPan + dt * 13);
      m.offset += span * m.courtPan;
    } else {
      if (!court || first) m.courtPan = 0;
      m.offset = mix(m.offset, offset, k);
    }
    const aim = (vessel ? 0.49 : 1.073) + Math.min(1.527, size * 0.473) + 0.041 * close;
    m.aim = mix(m.aim, aim + (court?.aim || 0), k);
    m.kicked = true;
    m.azimuth = wrap(m.yaw - Math.atan2(m.offset - 2.431 * m.shoulder, m.arm + m.lead));
    return m.follow;
  }
  function pose(m, center) {
    const x = center.x,
      z = center.z;
    const s = Math.sin(m.yaw),
      c = Math.cos(m.yaw);
    return {
      x: x + s * m.arm + c * 2.431 * m.shoulder,
      y: m.up,
      z: z + c * m.arm - s * 2.431 * m.shoulder,
      tx: x - s * m.lead + c * m.offset,
      ty: m.aim,
      tz: z - c * m.lead - s * m.offset,
    };
  }
  // Pick an unobstructed three-quarter view once, when changing photo
  // subjects. The player owns the camera again immediately after that.
  function portrait(g, target, yaw, radius, height, pose = (e) => e, foreground = []) {
    const origin = pose(target);
    const wolf = target === g.pet && target.id === 0;
    const candidates = [g.h, ...g.enemies, ...(g.pet ? [g.pet] : [])].filter(
      (e) => e !== target && (e === g.pet || e.hp > 0),
    );
    const focus = framing(g, target)?.width ?? (target === g.pet ? 0.44 : target.kind === 2 ? 1.1 : 0.6);
    const map = g.vigil?.map;
    const alleys = map ? (typeof module !== "undefined" ? require("./alleys") : FrostAlleys) : null;
    const bodies = candidates.map((e) => {
      const profile = framing(g, e);
      const w =
        profile?.width ??
        (e.hollow != null
          ? [0.819, 0.866, 1.132, 1.423, 2.347, 2.641][e.hollow]
          : e === g.pet
            ? 0.57
            : e.kind === 2
              ? ([1.05, 1.19, 1.19, 3.04, 1.8, 2.63, 3.56, 1.39][g.zone] ?? 1.19)
              : e.deep != null
                ? [0.789, 1.169, 1.875, 1.632][e.deep]
                : e.creature || e.carapace
                  ? 0.968
                  : 0.739);
      const h =
        profile?.height ??
        (e.hollow != null
          ? [2.693, 2.807, 1.472, 4.048, 4.412, 5.163][e.hollow] * (e.elite ? 1.166 : 1)
          : e === g.pet
            ? 1.412
            : e.kind === 2
              ? Math.max(3.44, w * 2.48)
              : 2.421);
      const point = pose(e);
      return { x: point.x - origin.x, z: point.z - origin.z, w, h };
    });
    // The six hanging beacons can be very near the lens at street
    // level. Avoid their brass housings when first choosing an angle.
    for (const lamp of g.vigil?.lamps || []) {
      if (!lamp.choice) continue;
      bodies.push({ x: lamp.x - origin.x, z: lamp.z - origin.z, w: 0.713, h: 3.567 });
    }
    if (g.boarding) {
      const deck = typeof module !== "undefined" ? require("./boarding-course") : FrostBoardPath;
      for (const p of deck.posts)
        bodies.push({ x: p.x - origin.x, z: p.z - origin.z, w: p.r + (p.i > 2 ? 0.26 : 0), h: p.height });
      for (const p of foreground) bodies.push({ x: p.x - origin.x, z: p.z - origin.z, w: p.w, h: p.h });
    }
    for (const p of g.abbey?.posts || []) {
      if (!p.broken) bodies.push({ x: p.x - origin.x, z: p.z - origin.z, w: 0.766, h: 1.54 });
    }
    for (const a of g.prism?.stations || [])
      bodies.push({ x: a.x - origin.x, z: a.z - origin.z, w: 0.399, h: 1.85 });
    const wagon = g.caravan?.cart;
    if (wagon) bodies.push({ x: wagon.x - origin.x, z: wagon.z - origin.z, w: 1.619, h: 3.023 });
    // A shallow portrait hides the far wing of the ray and the drill's
    // upper gear train. Let the camera see their working surfaces.
    const preferred = target.roadborn === 2 ? 0.489 : target.roadborn === 1 ? 0.327 : 0.205;
    let best = { yaw, pitch: preferred },
      least = Infinity;
    for (const pitch of [preferred, 0.371, 0.58, 0.789]) {
      const distance = radius * Math.cos(pitch);
      for (let n = -18; n < 18; n++) {
        const y = wrap(yaw + (n * Math.PI) / 18);
        // Keep both the hind feet and the snout readable in a leap.
        const offset = Math.abs(wrap(y - (origin.angle || 0)));
        let score = wolf
          ? Math.abs(offset - 1.31) * 3.67 + Math.abs(n) * 0.012 + (pitch - 0.205) * 3.18
          : Math.abs(n) * 0.163 + offset * 0.546 + Math.abs(pitch - preferred) * 4.93;
        if (score >= least) continue;
        const s = Math.sin(y),
          c = Math.cos(y);
        if (alleys) {
          // Prefer a clear street for the initial portrait. Free orbit
          // still allows moving through an eave with the cutaway active.
          const eye = { x: origin.x + s * distance, z: origin.z + c * distance };
          const clear = alleys.clip(map, origin, eye, 0.218);
          if (clear < 1) score += 7.4 + 2.17 * (1 - clear);
        }
        for (const b of bodies) {
          const along = s * b.x + c * b.z;
          if (along < 0.002 || along > distance + b.w) continue;
          const across = Math.abs(c * b.x - s * b.z);
          const size = focus * Math.max(0.1, 1 - along / distance);
          const horizontal = b.w + size - across;
          const vertical = b.h + size - height - Math.tan(pitch) * along;
          if (horizontal > 0 && vertical > 0) score += Math.min(1, horizontal) * Math.min(1, vertical) * 13;
        }
        if (score < least) {
          least = score;
          best = { yaw: y, pitch };
        }
      }
    }
    return best;
  }
  // Offscreen indications stay on a HUD-safe ellipse. No perspective
  // division is used here, including for targets directly behind the lens.
  function indicator(m, h, e) {
    const x = e.x - h.x,
      z = e.z - h.z;
    const s = Math.sin(m.azimuth),
      c = Math.cos(m.azimuth);
    return Math.atan2(x * c - z * s, -x * s - z * c);
  }
  return {
    prefs,
    read,
    state,
    track,
    pose,
    cycle,
    movement,
    orbit,
    refocus,
    indicator,
    wrap,
    framing,
    portrait,
  };
})();
if (typeof module !== "undefined") module.exports = FrostChase;
