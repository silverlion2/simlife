"use strict";
// Street-level inspection uses the very same lots, crews and delivery routes
// as the construction desk. The bridge joins the old town without a scene load.
const FrostQuayWalk = (() => {
  const { T } = Art,
    B = FrostBorough,
    C = FrostCivic,
    P = Art.parcels;
  const has = (view) => !!view.game.s.civic.south;
  function init(view, w) {
    if (!has(view)) return;
    const u = (w.quay = {
      life: Art.procession.newLife(),
      revision: -1,
      day: -1,
      zone: null,
      lamps: view.sun.shadow.normalBias,
      label: "",
    });
    view.scene.add(u.life);
    view.water.reflection.embankment.value = 1;
    refresh(view, w);
  }
  function stop(view, w) {
    const u = w.quay;
    if (!u) return;
    clearView(u);
    Art.graintrain?.drop?.(u);
    Art.stewards?.drop?.(u);
    Art.storehouse?.drop?.(u);
    Art.hammers?.drop(u);
    Art.release(u.life);
    Art.release(u.docks);
    view.water.reflection.embankment.value = 0;
    view.sun.target.position.set(0, 0, 0);
    view.sun.shadow.normalBias = u.lamps;
    Object.assign(view.sun.shadow.camera, { left: -19, right: 19, top: 19, bottom: -19, far: 57 });
    view.sun.shadow.camera.updateProjectionMatrix();
    view.gl.shadowMap.needsUpdate = true;
  }
  function stocked(previous, current) {
    for (let i = 0; i < current.length; i++) if (previous[i] !== current[i]) return false;
    return true;
  }
  function refresh(view, w) {
    const u = w.quay;
    if (!u) return false;
    const { s } = view.game,
      c = s.civic,
      b = c.south;
    // Signing a new draft amends the existing edict in place, without
    // a road revision or a midnight tick. Its brew and staffing change
    // what the mill and baker can use on this very shift.
    const o = c.edict;
    const route = Frost.route(s),
      rebuild = u.day !== c.day || u.revision !== b.revision || u.tiles !== b.tiles;
    if (
      !rebuild &&
      u.plan === view.planSignature &&
      u.policy?.ration === o?.ration &&
      u.policy?.menu === o?.menu &&
      u.policy?.tap === o?.tap &&
      u.policy?.quay === o?.quay &&
      u.policy?.watch === o?.watch &&
      u.policy?.joint === o?.joint &&
      u.tax === c.tax &&
      u.rules === b.rules &&
      u.festival === c.festival &&
      u.route === route &&
      u.order === s.company?.itinerary &&
      u.engine === c.engine &&
      u.tick === c.tick &&
      stocked(u.goods, c.goods)
    )
      return false;
    const version = u.docks?.userData.version;
    if (rebuild) {
      clearView(u);
      u.docks = P.assemble(b.tiles, C.season(c), u.docks, { keels: b.keels, streetCache: view.software });
      if (!version && view.feedback) u.breeze = P.breeze(u.docks);
      if (!u.docks.parent) view.landscape.add(u.docks);
      u.net = u.docks.userData.network;
    }
    // A purchase, shipment or change of route can alter tonight's loads
    // without changing the streets. Moving the camera advances neither.
    u.work = C.outlook(s, route).result?.ledger?.south ?? B.crew(u.net, C.roster(s).free);
    for (const l of u.work.stages) l.t = u.net.cells[l.at];
    u.life.userData.update(u.net, u.work, -1, null, view.software ? 7 : 17);
    u.day = c.day;
    u.policy = o && { ration: o.ration, menu: o.menu, tap: o.tap, watch: o.watch, joint: o.joint, quay: o.quay };
    u.tax = c.tax;
    u.last = b.last;
    u.plan = view.planSignature;
    u.tiles = b.tiles;
    u.festival = c.festival;
    u.order = s.company?.itinerary;
    u.engine = c.engine;
    u.tick = c.tick;
    u.goods = c.goods.slice();
    u.rules = b.rules;
    u.route = route;
    u.revision = b.revision;
    view.gl.shadowMap.needsUpdate = true;
    return version !== u.docks.userData.version;
  }
  // The view from J sometimes looks through a tree on the unbuilt
  // opposite pavement. Remove just those leaves and trunks while the
  // visitor is watching a shift. The footway map is unchanged.
  function clearView(u, frontage) {
    const t = u.net?.cells[frontage];
    const at = t?.k === 20 || t?.k === 5 || t?.k === 4 || t?.k === 1 ? t.at : null;
    if ((u.clearing?.at ?? null) === at) return false;
    let changed = !!u.clearing?.edits.length;
    if (u.clearing) {
      for (const { buffer, start, copy } of u.clearing.edits) {
        buffer.array.set(copy, start);
        buffer.needsUpdate = true;
      }
      u.clearing = null;
    }
    const blocks = u.docks.userData.blocks;
    if (at != null) {
      const edits = [];
      u.clearing = { at, edits };
      const face = [2, 1, 0, 3][t.r];
      const site = u.work.by.get(at);
      const vacant = new Set(
        site.taken.map((i) => B.around[i][face]).filter((i) => B.land(i) && !u.net.cells[i]),
      );
      if (vacant.size) {
        for (const { group } of blocks.values()) for (const mesh of group.children) {
          const { owners, tall: start } = mesh.userData;
          if (start == null) continue;
          const buffer = mesh.geometry.index;
          let copy = null;
          for (let i = start; i < buffer.count; i += 3) {
            if (!vacant.has(owners[buffer.array[i]])) continue;
            copy ??= buffer.array.slice(start);
            buffer.array.fill(0, i, i + 3);
          }
          if (!copy) continue;
          edits.push({ buffer, start, copy });
          changed = true;
          buffer.needsUpdate = true;
        }
      }
    }
    if (changed) u.docks.userData.version++;
    return changed;
  }
  function advance(view, w, dt) {
    const u = w.quay;
    if (!u) return;
    const z = w.z,
      zone = z > 41 ? 2 : z > 16 ? 1 : 0;
    if (zone !== u.zone || view.mood !== u.mood || u.sunZ !== view.sun.position.z) {
      view.cityLight(view.mood);
      const center = [0, 32.67, 64.78][zone],
        r = [19, 28, 44][zone];
      view.sun.target.position.set(0, 0, center);
      view.sun.position.multiplyScalar([1, 2, 2.96][zone]);
      view.sun.position.z += center;
      view.sun.shadow.normalBias = zone ? 0.047 : u.lamps;
      Object.assign(view.sun.shadow.camera, { left: -r, right: r, top: r, bottom: -r, far: zone ? 152 : 57 });
      view.sun.shadow.camera.updateProjectionMatrix();
      view.gl.shadowMap.needsUpdate = true;
      u.zone = zone;
      u.mood = view.mood;
      u.sunZ = view.sun.position.z;
    }
    const gaze = w.camera.getWorldDirection(new T.Vector3());
    const south = z > 10 || gaze.z > 0.174;
    u.docks.visible = south;
    u.life.visible = south;
    u.gateMotion = null;
    if (clearView(u, w.frontage)) view.gl.shadowMap.needsUpdate = true;
    if (!south) return;
    const range = Math.hypot(w.x, z - B.shore + 0.65);
    const air = w.steady ? 0 : Math.max(0, Math.min(1, (24 - range) / 6));
    if (air || u.breeze) (u.breeze ??= P.breeze(u.docks))(view.t, air);
    if (air) u.gateMotion = u.docks.userData.gateMotion;
    Art.watchfire?.step(view, u, true);
    Art.windowlight?.step(view);
    u.life.userData.advance(dt, view.t, w.camera, u.docks, w);
    Art.hammers?.step(u, dt, view);
    Art.storehouse?.step?.(u, dt, view);
    Art.stewards?.step?.(u, dt, view);
    Art.graintrain?.step?.(u, dt, view);
    for (const person of u.life.children) {
      const { line, supply } = person.userData;
      if (!line && !supply) continue;
      const pos = person.position;
      const dx = pos.x - w.x,
        dz = pos.z - w.z,
        d = dx * dx + dz * dz;
      if (supply) {
        // The driver and the donkey occupy the whole axis between the
        // rear rail and the muzzle. Keep the eye out of the harness.
        const x = Math.sin(person.rotation.y), z = Math.cos(person.rotation.y);
        const along = Math.max(-0.37, Math.min(1.57, -dx * x - dz * z));
        person.visible =
          !person.userData.transit?.queued &&
          d < Art.procession.reach &&
          (dx + along * x) ** 2 + (dz + along * z) ** 2 > 0.41;
        continue;
      }
      const px = dx + 0.777 * Math.sin(person.rotation.y),
        pz = dz + 0.777 * Math.cos(person.rotation.y);
      person.visible =
        !person.userData.transit?.queued &&
        d < Art.procession.reach &&
        d > 0.421 &&
        px * px + pz * pz > 0.371;
    }
  }
  function at(w) {
    if (!w.quay || w.z < 27.61) return "";
    if (w.z < B.shore) return "南堤长桥";
    const a = B.coordinate(w.x, w.z);
    if (!B.land(a)) return "南堤街区";
    if (a === B.gate) return "南堤桥门";
    if (w.quay.net.cells[a]?.k === B.curtain.gate) return B.address(a) + " · 南堤城门";
    return B.address(a) + " · " + (w.quay.net.cells[a]?.k === 0 ? "南堤街巷" : "南堤街区");
  }
  const plotRange = 6.535, plotMargin = 2.337;
  function find(w, trySpot) {
    const u = w.quay;
    if (!u || w.z < 31.59) return;
    // Do not steal focus from an inspected building just because a moving
    // wagon crosses the line of sight. Walking or looking away releases it.
    const prefer = (at, bias) => (w.frontage === at ? -8 : bias);
    for (const person of u.life.children) {
      if (!person.visible) continue;
      const { line, supply, delivery, haul } = person.userData;
      if (supply) {
        const hold = w.interest?.supply === supply && !w.drag && w.pace < 0.3;
        const hit = { quay: supply.at, supply, returning: haul.returning, transfer: haul.transfer };
        // Looking at either the draught animal or the cart selects the
        // same consignment. E opens the issuing house, even on its return.
        const front = {
          x: person.position.x + 1.034 * Math.sin(person.rotation.y),
          z: person.position.z + 1.034 * Math.cos(person.rotation.y),
        };
        for (const spot of [person.position, front]) trySpot(spot, hit, hold ? 3.86 : 3.48, hold ? -1.59 : -0.83);
        continue;
      }
      if (!line) continue;
      // At a busy crossing hold a readable address while the visitor
      // stands still. Walking, turning or losing sight releases it.
      const reading = w.interest?.dispatch === line && !w.drag && w.pace < 0.3;
      trySpot(
        person.position,
        {
          quay: line.from,
          dispatch: line,
          cargo: delivery.cargo,
          returning: haul.returning,
          transfer: haul.transfer,
        },
        reading ? 3.86 : 3.48,
        reading ? -1.59 : -0.83,
        0.31,
      );
    }
    for (const l of u.net.sites) {
      const p = P.center(l.t);
      if (Math.hypot(p.x - w.x, p.z - w.z) > 13) continue;
      for (const i of l.taken) trySpot(B.point(i), { quay: l.at }, plotRange, prefer(l.at, 0.14), plotMargin);
    }
    if (w.z < B.shore + 0.36) trySpot(B.point(B.gate), { quay: B.gate }, 9.851, prefer(B.gate, 0.29), 1.049);
  }
  const service = { 7: "巡防车", 8: "送洗车", 9: "讲师车", 14: "巡演车" };
  const manifests = new Map([
    [Art.traffic.waterLoad, "清水"],
    [0, ""],
  ]);
  function cargoName(mask) {
    if (!manifests.has(mask)) manifests.set(mask, B.provisions.filter((_, i) => mask & (1 << i)).join("、"));
    return manifests.get(mask);
  }
  function emptyReason(work, source, to) {
    const target = work.by.get(to);
    if (source.t.k === 2 && target && !target.open)
      return B.types[target.t.k].name + (target.need[0] || "未开工");
    if (source.t.k === 3) return target?.need.includes("口粮已预留") ? "口粮已预留" : "今夜未分口粮";
    return source.need.join(" · ") || "今夜无货";
  }
  const recipients = { load: "公库", old: "老城", watch: "闸卫", tap: "酒席", pier: "码头" };
  function consignment(p) {
    const { at, way, to, kind, amount } = p.supply;
    const back = p.returning && !p.transfer;
    const street = B.address(at), destination = recipients[way] ?? B.address(to);
    const route = !!back !== (way === "load") ? destination + " → " + street : street + " → " + destination;
    const status = p.transfer ? (p.transfer > 0 ? "装车" : "卸货") : back ? "空车回程" : "在途";
    const goods = B.larder.names[B.larder.kinds.indexOf(kind)];
    return ["常平仓驴车 · " + status, route + "　·　今夜计划 " + goods + " ×" + amount, "查仓"];
  }
  function describe(w, p) {
    const l = w.quay.work.by.get(p.quay);
    if (!l) return ["南堤桥门", "通往老城的唯一陆路。", "建设"];
    const t = l.t;
    if (p.supply) return consignment(p);
    if (p.dispatch) {
      const { from, to } = p.dispatch;
      // Both halves of a depot turn refer to the same shipment.
      const back = !!p.returning && !p.transfer;
      const workshop = B.address(from),
        store = to === B.gate ? "老城仓库" : B.address(to);
      const route = back !== (t.k === 15) ? store + " → " + workshop : workshop + " → " + store;
      if (p.cargo != null) {
        const goods = cargoName(p.cargo);
        const shipment = Art.harvest?.output(l);
        const plate = t.k === 3 && w.quay.work.by.get(to)?.plate;
        const food = plate && (plate.marketBread || plate.marketFish)
          ? [plate.marketBread && "面包 " + plate.marketBread, plate.marketFish && "鲜鱼 " + plate.marketFish]
            .filter(Boolean).join("、") + " 份" : "";
        const load = shipment?.amount ? goods + " ×" + shipment.amount : food || goods;
        const order = goods
          ? (back || p.transfer ? "今夜计划 " : "今夜预计运送 ") + load
          : emptyReason(w.quay.work, l, to);
        const journey = p.transfer
          ? p.transfer > 0
            ? "停靠取货"
            : "停靠卸货"
          : back
            ? "空车回程"
            : goods
              ? "配送车去程"
              : "空车去程";
        return [B.types[t.k].name + "　·　" + journey, route + "　·　" + order, "追踪"];
      }
      return [B.types[t.k].name + "　·　" + (service[t.k] ?? "配送车"), route, "追踪"];
    }
    if (t.k === 21) {
      const court = B.architect.families.court;
      const plan = t.craft || B.architect.empty;
      const title = B.architect.label(t) || court.designs.find((d) => d[1] === plan)?.[0] || court.name;
      if (t.l === 2) {
        const link = l.entry >= 0 ? "通桥头 · 景观范围 2 格" : "未通桥头 · 连通后提供 2 格景观";
        return ["公共庭园 · " + title + " · " + B.address(t.at), link, "管理"];
      }
      const notes = court.fields.slice(0, 3)
        .map(([, options], i) => (i && plan[i] === "0" ? "" : options[+plan[i]]))
        .filter((s) => s && s !== title);
      const n = plan.slice(3).replace(/0/g, "").length;
      if (n) notes.push("摆件 " + n + " 处");
      return [title + " · " + B.address(t.at), notes.join(" · ") || "庭院 · 可自选铺地和景物", "管理"];
    }
    const home = t.k === 1 && (t.craft || t.permit);
    const name = home ? B.architect.label(t) || B.deeds.roof(t) : B.rankName(t);
    const charter = home && t.permit ? (t.permit === 1 ? " · 工匠 " : " · 商户 ") + t.l + " 级" : "";
    const label = name + " · " + B.address(t.at) + charter;
    const issue = B.danger(t) ? "火情停用" : !l.open ? l.need.join(" · ") : "";
    if (t.k === 4 || t.k === 5) {
      const oven = t.k === 5;
      const kind = oven ? 1 : 0;
      const amount = Art.harvest?.output(l).amount || 0;
      const item = oven ? "面包" : "小麦";
      const reason = issue || l.need.join(" · ");
      const job = amount ? item + " +" + amount : reason || "未出货";
      const previous = w.quay.last;
      const history = previous?.tick
        ? "上夜全堤" + (oven ? "烤 " + previous.bread : "收 " + previous.harvest)
        : "尚未日结";
      const stock = "公库" + item + " " + (w.quay.goods?.[kind] ?? "—");
      const note = amount && reason ? reason : l.team ? "当班 " + l.team + " 人" : "";
      return [label + " · 今夜" + job, [note, stock, history].filter(Boolean).join(" · "), "管理"];
    }
    if (t.k === 20) {
      const now = w.quay.net?.cells[p.quay] ?? t;
      const L = B.larder;
      const goods = L.names.map((name, i) => name + " " + L.amount(now, i)).join("　");
      const plan = L.plans[now.plan ?? 0] + (now.plan ? " · " + L.focuses[now.dest ?? 0] : "");
      return [label + " · " + plan, goods + (issue ? "　·　" + issue : ""), "查仓"];
    }
    if (t.k === 19) {
      const order = l.workshop ? "今夜 " + l.made.join(" · ") : "暂无工单";
      return [label, issue || order + "　·　当班 " + l.team + " 人", "管理"];
    }
    if (B.curtain.fort(t)) {
      const lane = B.curtain.lane(B.xy(t.at)[0]);
      const row = w.quay.net.fort.lanes[lane];
      const duty = t.k === B.curtain.gate ? "通往桥头 · " + (t.l === 2 ? "石板路" : "泥土路") :
        B.curtain.names[lane] + "共增耐久 " + row.hp + " · 器械 +" + row.power + "%";
      return [label, issue || duty, "城防"];
    }
    let detail = issue;
    if (!issue) {
      if (t.k === 1) {
        const p = l.plate;
        if (p && (w.quay.policy?.quay || p.need !== 1 || p.bread % 1 || p.fish % 1 || (p.bread && p.fish) || p.pickup)) {
          const water = l.from[2] ? "" : " · 缺水";
          const meal = p.food ? B.supper.label(l) : !l.from[3] ? "未配送" :
            l.need.includes("口粮已预留") ? "口粮已预留" : "缺口粮";
          return [label + " · 今夜 " + p.food + "/" + p.need + " 份", meal + water, "查民情"];
        }
        detail = B.population(t) + " 人　·　安居 " + t.h + " / 19";
      } else if (B.services.includes(t.k))
        detail = "当班 " + l.team + " 人　·　服务 " + l.targets.length + " 处";
      else
        detail = t.k === 10 ? "花园 · 改善相邻住宅景观" : "当班 " + l.team + " 人　·　火险 " + t.risk + "%";
    }
    return [label, detail, t.k === 1 ? "查民情" : "管理"];
  }
  function map(w, ctx) {
    const u = w.quay;
    if (!u || w.z <= 25.4) return;
    const z = Math.max(44, Math.min(67.4, w.z));
    ctx.scale(0.651, 0.651);
    ctx.translate(0, -z);
    ctx.fillStyle = "#9d7853";
    ctx.fillRect(-1.927, 26, 3.854, B.shore - 25.934);
    const rect = (i, d, c) => {
      const p = B.point(i);
      ctx.fillStyle = c;
      ctx.fillRect(p.x - d * 0.5, p.z - d * 0.5, d, d);
    };
    for (const i of B.ground) {
      rect(i, B.cell + 0.114, "#515845");
      const t = u.net.cells[i];
      if (!t) continue;
      const selected = w.interest?.quay === t.at;
      const shade = selected
        ? "#ffe397"
        : B.danger(t)
          ? "#e56e3a"
          : t.k === 1
            ? "#65412b"
            : t.k === 10 || t.k === 21
              ? "#6f9749"
              : "#293845";
      rect(i, t.k ? 3.244 : B.cell + 0.129, t.k ? shade : t.l === 2 ? "#b2a283" : "#948068");
      if (B.curtain.fort(t)) rect(i, t.k === B.curtain.gate ? 1.598 : 2.47,
        u.net.fort.source[i] < 0 ? "#df6541" : t.k === B.curtain.tower ? "#f3c576" : "#7ed8d4");
    }
    for (const o of u.life.children) {
      const { line, supply, transit } = o.userData;
      if ((!line && !supply) || transit?.queued) continue;
      ctx.fillStyle = supply ? "#ffd274" : Art.survey.tones[line.k] || "#bceaac";
      ctx.beginPath();
      ctx.arc(o.position.x, o.position.z, 0.833, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  function arrival(w, at = B.gate) {
    const u = w.quay;
    if (!u) return null;
    const site = u.work.by.get(at);
    if (!site) {
      if (B.land(at) && at !== B.gate) return { ...B.point(at), yaw: 0, pitch: 0.087 };
      // A taller watchtower can rise above both pennants. Open the lens
      // and tilt up together, so the passing carts stay below the arch.
      // The eye remains inside the original gate's interaction range.
      const z = 33.09;
      let headroom = 0;
      for (const { t } of u.net.sites) {
        const p = P.center(t),
          depth = p.z - z;
        if (depth > 19 || Math.abs(p.x) > depth * 1.19) continue;
        const height = P.worldY + Art.survey.crown(t) - 2.19;
        headroom = Math.max(headroom, Math.atan2(height, depth) - 0.602);
      }
      const extra = Math.min(0.24, headroom);
      return {
        x: 0.04,
        z,
        yaw: Math.PI,
        pitch: 0.154 + extra * 0.636,
        fov: 61 + Math.ceil(extra * 66),
      };
    }
    const place = P.center(site.t);
    const grid = FrostFootways.fromPier(w.grid);
    if (site.t.k === 1) {
      // A carrier may come from the rear of a through lot. Approach
      // the sill from the player's chosen frontage, with the hanging
      // charter and the step in frame. Keep the selected door within
      // E range. A blocked or coastal frontage uses the old foot route.
      const yaw = site.t.r * Math.PI * 0.5;
      const cos = Math.cos(yaw), sin = Math.sin(yaw);
      const local = (x, z) => ({ x: place.x + x * cos + z * sin, z: place.z - x * sin + z * cos });
      const target = local(site.t.permit ? -0.238 : -0.106, 1.184);
      const entrance = local(-0.45, 1.674);
      for (const [x, z] of [[-1.148, 4.586], [0.813, 4.55], [-0.122, 4.274], [-0.641, 3.769], [0, 3.432]]) {
        const p = local(x, z);
        if (Math.hypot(x, z) > plotRange || !FrostFootways.clear(grid, p.x, p.z)) continue;
        if (!FrostFootways.visible(grid, p, place, plotMargin) ||
            !FrostFootways.visible(grid, p, entrance, 0.487)) continue;
        const dx = p.x - target.x, dz = p.z - target.z;
        const bottom = Math.atan2(-1.348, z - 1.64);
        const top = Math.atan2(1.364, z - 0.96);
        return {
          ...p,
          yaw: Math.atan2(dx, dz),
          pitch: (top + bottom) / 2,
          fov: Math.max(46, Math.min(75, Math.ceil((top - bottom + 0.123) * 180 / Math.PI))),
        };
      }
    }
    if (site.t.k === 21) {
      // The nearest road may lie behind a trellis. Look into the open
      // side first, with enough angle to see the planting on both sides.
      const t = site.t, yaw = t.r * Math.PI * 0.5;
      const height = Math.max(0.81, B.architect.height(t));
      const side = t.craft?.[8] === "6" ? -1 : 1;
      for (const [x, z] of [[1.083 * side, 5.024], [-1.083 * side, 5.024], [0, 4.792], [0, 3.976]]) {
        const dx = x * Math.cos(yaw) + z * Math.sin(yaw);
        const dz = z * Math.cos(yaw) - x * Math.sin(yaw);
        const p = { x: place.x + dx, z: place.z + dz };
        if (!FrostFootways.clear(grid, p.x, p.z) || !FrostFootways.visible(grid, p, place, plotMargin))
          continue;
        const d = Math.hypot(dx, dz);
        const upper = Math.atan2(height - 1.384, d - 0.487);
        const lower = Math.atan2(-1.419, d - 2.137);
        return {
          ...p, yaw: Math.atan2(dx, dz), pitch: (upper + lower) * 0.5,
          fov: Math.max(47, Math.min(75, Math.ceil((upper - lower + 0.128) * 180 / Math.PI))),
        };
      }
    }
    if ([4, 5, 19, 20].includes(site.t.k)) {
      // Face the working bay if the street is clear. Old layouts and
      // waterfront lots can have the only access on another side.
      const a = site.t.r * Math.PI * 0.5,
        cos = Math.cos(a),
        sin = Math.sin(a);
      const local = (x, z) => ({ x: place.x + x * cos + z * sin, z: place.z + z * cos - x * sin });
      const counter = site.t.k === 20;
      const field = site.t.k === 4, bakery = site.t.k === 5;
      const target = field ? local(-1.662, 1.784) : bakery ? local(.095, 1.112) :
        counter ? local(-0.263, 0.902) : local(-0.093, 2.46);
      const choices = field
        ? [[-1.004, 6.291], [-2.646, 5.954], [-.358, 5.625], [-2.359, 4.853]]
        : bakery
        ? [[1.573, 5.306], [-.442, 5.092], [1.194, 4.806], [-.142, 3.995]]
        : counter
        ? [[0.243, 5.272], [-0.564, 4.81], [1.391, 4.59], [-1.673, 4.422], [0, 3.753]]
        : [[0.79, 6.45], [-0.87, 6.11], [1.21, 5.757], [-1.66, 5.298], [0, 4.867]];
      const opening = counter || bakery ? local(0, 1.798) : local(field ? -1.74 : -0.27, 3.62);
      const span = counter ? 2.588 : bakery ? 2.164 : field ? 1.982 : 1.657;
      for (const [x, z] of choices) {
        const p = local(x, z);
        if (!FrostFootways.clear(grid, p.x, p.z) || !FrostFootways.visible(grid, p, opening)) continue;
        // A narrow gap between two neighbouring houses can frame the
        // front perfectly but still leave E with no visible address.
        if (!site.taken.some((i) => {
          const point = B.point(i);
          return Math.hypot(p.x - point.x, p.z - point.z) <= plotRange &&
            FrostFootways.visible(grid, p, point, plotMargin);
        })) continue;
        const dx = p.x - target.x,
          dz = p.z - target.z,
          distance = Math.hypot(dx, dz);
        return {
          ...p,
          yaw: Math.atan2(dx, dz),
          pitch: Math.atan2(field ? -.336 : bakery ? -.422 : counter ? -0.326 : -0.193, distance),
          fov: Math.min(66, Math.max(42, Math.ceil(360 / Math.PI * Math.atan2(span, distance)))),
        };
      }
    }
    if (B.curtain.fort(site.t)) {
      const other = B.options[at].slice().sort((a, b) => {
        const preference = (i) => B.curtain.road(u.net.cells[i]) ? 2 : u.net.cells[i] ? 0 : 1;
        return preference(b) - preference(a);
      })[0];
      const next = B.point(other);
      const eye = FrostFootways.nearest(grid,
        next.x + (next.x - place.x) * 0.416, next.z + (next.z - place.z) * 0.416);
      return { ...eye, yaw: Math.atan2(eye.x - place.x, eye.z - place.z),
        pitch: site.t.k === B.curtain.wall ? 0.078 : 0.319, fov: 78 };
    }
    const origin = site.linked ? B.point(site.entry) : place;
    const p = FrostFootways.nearest(grid, origin.x, origin.z);
    return { ...p, yaw: Math.atan2(p.x - place.x, p.z - place.z), pitch: 0.056 };
  }
  return { has, init, stop, refresh, advance, at, find, describe, map, arrival };
})();
