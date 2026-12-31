"use strict";

// Runs in the isolated Canvas rehearsal. Project the true tips through
// the camera and sample the original enemy cut-out, before any effects.
// A light painted over empty space must never count as a successful hit.
module.exports = async function contact() {
  const crew = FrostTroupe;
  function canvas(w, h) {
    const o = document.createElement("canvas");
    o.width = w;
    o.height = h;
    return o.getContext("2d", { willReadFrequently: true });
  }
  const sample = canvas(9, 9);
  const surfaces = [canvas(1800, 720), canvas(480, 165)];
  const byCrop = new Map(),
    bodies = [];
  let spark,
    projectiles = {},
    glint,
    special;
  const numbers = [];
  const shafts = {
    "#37413a": 1,
    "#406289": 2,
    "#ee8942": 4,
    "#3b679c": "feather",
    "#ce4320": "ember",
    "#dcfff9": "breath",
  };
  for (const [id, actor] of crew.actors.entries()) {
    for (const [mode, frames] of Object.entries(actor.clips)) {
      const poses = actor.guides[mode];
      if (frames.length !== poses.length) throw Error("Missing guide " + mode + " " + id);
      frames.forEach((frame, k) => {
        const deep = mode === "attack" || (mode === "recoil" && k === 0);
        const needed = id === 3 ? 10 : id < 6 ? 8 : deep ? 17 : 4;
        if (!poses[k].every(Number.isFinite) || poses[k].length !== needed)
          throw Error("Incomplete limb " + id + " " + mode + " " + k);
        byCrop.set([crew.sheet(frame), ...frame.slice(0, 4)].join("/"), { frame, id });
      });
    }
  }
  for (const c of surfaces) {
    const draw = c.drawImage.bind(c);
    // Read the tip matrix at the opaque head of each moving projectile.
    // Horns from the lute travel as arcs. Its tip is their leading edge.
    const fill = c.fill.bind(c),
      arc = c.arc.bind(c),
      paint = c.fillText.bind(c);
    let radius = 0;
    c.fill = (...args) => {
      const id = shafts[c.fillStyle];
      if (id) projectiles[id] = c.getTransform().transformPoint({ x: 0, y: 0 });
      if (c.globalAlpha > 0.05 && (c.fillStyle === "#96dbe4" || c.fillStyle === "#ddfaff"))
        glint = { at: c.getTransform(), radius };
      fill(...args);
    };
    c.arc = (x, y, r, from, to, ...args) => {
      radius = r;
      if (from === -1.133 && to === 1.133)
        projectiles[5] = c.getTransform().transformPoint({ x: x + r, y });
      arc(x, y, r, from, to, ...args);
    };
    c.fillText = (value, x, y, ...args) => {
      if (c.globalAlpha > 0.08 && /^(甲 −|−|暴击 |破甲 −)/.test(value)) {
        const box = c.measureText(value),
          matrix = c.getTransform();
        const lx = matrix.transformPoint({ x: x - box.actualBoundingBoxLeft, y });
        const rx = matrix.transformPoint({ x: x + box.actualBoundingBoxRight, y });
        numbers.push({ value, x: lx.x, y: lx.y, end: rx.x });
      }
      paint(value, x, y, ...args);
    };
    const gradient = c.createRadialGradient.bind(c);
    c.drawImage = (image, ...args) => {
      if (image.src?.match(/(?:drakes|quarry|sentries)\.png$|ballad\d\.webp$/))
        special = { image, args, world: c.getTransform() };
      const atlas = image.src?.match(/troupe(\d)\.webp$/);
      if (atlas) {
        const mark = byCrop.get([+atlas[1], ...args.slice(0, 4)].join("/"));
        bodies.push({ ...mark, image, world: c.getTransform() });
      }
      draw(image, ...args);
    };
    c.createRadialGradient = (x, y, r, u, v, size) => {
      // The last local contact glow is drawn at the origin of a rotated
      // frame. The dim version is deliberately smaller than a normal hit.
      if (!x && !y && !r && !u && !v && (size === 14 || size === 9)) spark = c.getTransform();
      return gradient(x, y, r, u, v, size);
    };
  }
  function solid(image, u, v) {
    sample.clearRect(0, 0, 9, 9);
    sample.drawImage(image, Math.round(u) - 4, Math.round(v) - 4, 9, 9, 0, 0, 9, 9);
    const data = sample.getImageData(2, 2, 5, 5).data;
    for (let i = 3; i < data.length; i += 4) if (data[i] > 126) return true;
    return false;
  }
  function opaque(actor, x, y) {
    const [sx, sy, , , left, foot] = actor.frame;
    const res = crew.actors[actor.id].scale;
    const u = Math.round(sx + left + ((x - actor.world.e) * res) / actor.world.a);
    const v = Math.round(sy + foot + ((y - actor.world.f) * res) / actor.world.d);
    return solid(actor.image, u, v);
  }
  function white(c, x, y, r) {
    const area = c.getImageData(Math.floor(x - r), Math.floor(y - r), 2 * r, 2 * r).data;
    let count = 0;
    for (let i = 0; i < area.length; i += 4)
      if (area[i] > 242 && area[i + 1] > 232 && area[i + 2] > 198) count++;
    return (count * 4) / area.length;
  }
  function position({ world }, x, h) {
    return [world.e + x * world.a, world.f - h * world.d];
  }
  // CSS gives the shortest desktop window a 175px frame with borders.
  // Read the final 173px-wide picture, not the 480px backing store.
  const watch = canvas(173, 59);
  watch.imageSmoothingQuality = "high";
  let tiny = 0,
    minSpread = 255,
    minHeight = Infinity;
  function checkedWatch(c, label) {
    watch.drawImage(c.canvas, 0, 0, 173, 59);
    for (const actor of bodies) {
      if (actor.id >= 6) continue;
      const [x, y] = position(actor, actor.frame[6], actor.frame[7]);
      const sx = Math.round((x * 173) / c.canvas.width);
      const sy = Math.round((y * 59) / c.canvas.height);
      const height = ((actor.world.f - y) * 59) / c.canvas.height;
      if (sx < 4 || sx >= 169 || sy < 4 || sy >= 55 || height < 11)
        throw Error("Cropped hero in watch " + label + " " + actor.id + " " + [sx, sy, height]);
      const pixels = watch.getImageData(sx - 3, sy - 3, 7, 7).data;
      let low = 255,
        high = 0;
      for (let n = 0; n < pixels.length; n += 4) {
        const value = pixels[n] * 0.2126 + pixels[n + 1] * 0.7152 + pixels[n + 2] * 0.0722;
        low = Math.min(low, value);
        high = Math.max(high, value);
      }
      if (high - low < 35)
        throw Error("Silhouette lost in watch " + label + " " + actor.id + " " + (high - low));
      minSpread = Math.min(minSpread, high - low);
      minHeight = Math.min(minHeight, height);
      tiny++;
    }
    if (numbers.length !== 1 || numbers[0].x < 0 || numbers[0].end > c.canvas.width)
      throw Error("Crowded watch " + label + " " + JSON.stringify(numbers));
  }
  // Land the last blow in the first rescue with an actual fast clock.
  // Sampling two independent canvases on either side of the same tick
  // must not replay an audio cue or borrow the other's start time.
  const early = new Frost.World(Frost.initial(0));
  early.advance(70001);
  const road = early.s;
  const fight = FrostQuarry.fight(road, 0);
  const strike = fight.hits.at(-1);
  if (!strike.finish || road.laps !== 7) throw Error("Unexpected eighth battle");
  const arrivals = [];
  const draw = (index, step, sounds = null) => {
    const surface = surfaces[index].canvas;
    road.tick = FrostScenic.tick(strike.at + step);
    const state = JSON.stringify(road);
    bodies.length = 0;
    spark = null;
    Expedition(surface, road, !!index, sounds);
    if (JSON.stringify(road) !== state || Expedition.due(surface, road)) throw Error("Duplicate settlement");
  };
  for (const i of [0, 1]) draw(i, -0.01);
  const due = () => surfaces.map((c) => Number(Expedition.due(c.canvas, road))).join("");
  road.tick = FrostScenic.tick(strike.at + 0.024);
  if (due() !== "11" || due() !== "11") throw Error("A contact was lost before drawing");
  road.paused = true;
  if (due() !== "00") throw Error("Expedition advancing while paused");
  road.paused = false;
  for (const i of [1, 0]) {
    const cue = i ? null : (...args) => arrivals.push(args);
    draw(i, 0.024, cue);
    if (due() !== (i ? "10" : "00")) throw Error("Shared watch cursor");
    const [foe, knight] = bodies;
    if (foe.id !== 6 || knight.id !== 0) throw Error("Missing lead actor");
    const [x, y] = position(knight, knight.frame[8], knight.frame[9]);
    if (!spark || Math.hypot(spark.e - x, spark.f - y) > 0.43 * knight.world.a || !opaque(foe, x, y))
      throw Error("Lost the touching pose in the watch");
    draw(i, 0.024, cue);
  }
  if (arrivals.length !== 1 || arrivals[0][0] !== strike.id || !arrivals[0][1])
    throw Error("Missing or duplicated finishing sound");
  const audible = arrivals[0][6];
  if (audible?.material !== "leather" || audible.point?.arm !== 0 || !audible.facet?.nx)
    throw Error("Lost the axe binding or the sword on the finishing blow");
  // Both the late joiner and an actor that enters during the windup see
  // the same first target. Its position is sampled after the approach.
  let live = null;
  for (let i = 0; i < 2; i++) {
    const board = canvas(1800, 720);
    const first = Frost.initial(0);
    if (i) {
      first.tick = FrostScenic.tick(-0.028);
      Expedition(board.canvas, first);
    }
    first.tick = FrostScenic.tick(0.343);
    Expedition(board.canvas, first);
    const pixels = new Uint32Array(board.getImageData(620, 312, 580, 344).data.buffer);
    if (live && pixels.some((value, k) => value !== live[k]))
      throw Error("The approach changed the resting contact point");
    live = pixels;
  }

  const s = Frost.initial(0);
  s.party = 4;
  s.company.rank.fill(8);
  const seen = new Set();
  let attacks = 0,
    replies = 0,
    landings = 0,
    glare = 0;
  for (let route = 0; route < 3; route++)
    for (let boss = 0; boss <= 1; boss++)
      for (let group = 0; group <= 1; group++)
        for (let order = 0; order < 4; order++) {
          s.route = route;
          s.laps = boss ? 9 : 1;
          s.company.active = group ? [3, 4, 5] : [0, 1, 2];
          s.company.formation = order;
          s.company.trait.fill(order % 2);
          const mini = (route + boss + group + order) % 2,
            feedback = (route + 2 * boss + group + order) % 3;
          const c = surfaces[mini];
          seen.add(mini + "/" + feedback);
          const plan = FrostBallads.decorate(s, route, FrostQuarry.fight(s, route));
          const times = plan.hits.filter((h) => h.turn === 0).map((h) => h.at);
          times.push(plan.counters[0]);
          for (const [n, beat] of times.entries()) {
            const label = [route, boss, group, order, beat, mini, feedback].join("/");
            s.tick = FrostScenic.tick(beat);
            bodies.length = 0;
            spark = null;
            numbers.length = 0;
            projectiles = {};
            const saved = JSON.stringify(s);
            // At the instant of landing the kick must be under the actual
            // leading support patch. The watch and still mode skip it.
            const heel = FrostScenic.heel,
              marks = [];
            FrostScenic.heel = (ctx, r, x, y, dir, age, force) => {
              if (mini || !feedback || dir * dir !== 1 || !(force > 0 && force <= 1))
                throw Error("Unexpected foot spray " + label);
              if (!age) marks.push(ctx.getTransform().transformPoint({ x, y }));
              return heel(ctx, r, x, y, dir, age, force);
            };
            try {
              Expedition(c.canvas, s, !!mini, null, feedback);
            } finally {
              FrostScenic.heel = heel;
            }
            if (saved !== JSON.stringify(s)) throw Error("Contact changed a receipt " + label);
            if (
              c.globalAlpha !== 1 ||
              c.globalCompositeOperation !== "source-over" ||
              !c.getTransform().isIdentity
            )
              throw Error("Leaked canvas state " + label);
            if (bodies.length !== 4) throw Error("Missing body " + label);
            const [, , foe, lead] = bodies;
            const scale = lead.world.a;
            if (n === 0 || n === 3)
              for (const mark of marks) {
                const body = n === 0 ? lead : foe;
                const rig = crew.actors[body.id];
                const step = rig.guides.attack[rig.clips.attack.indexOf(body.frame)];
                if (!step || step[1] > 0.35) throw Error("Kicked in air " + label);
                const [x, y] = position(body, step[0], 0.47);
                if (Math.hypot(mark.x - x, mark.y - y) > 0.51 * scale)
                  throw Error("Detached landing " + label);
                landings++;
              }
            if (n === 3) {
              const [ax, ay] = position(foe, foe.frame[8], foe.frame[9]);
              const [x, y] = position(lead, ...crew.block(lead.frame, plan.guard));
              if (Math.hypot(x - ax, y - ay) > 3.51 * scale)
                throw Error("Counter missed the guard " + label);
              replies++;
              continue;
            }
            if (!spark) throw Error("Missing impact " + label);
            const id = plan.actors[n];
            const pt = projectiles[id];
            if (n > 0 && !pt) throw Error("Missing projectile " + id + " at " + label);
            const [x, y] = n === 0 ? position(lead, lead.frame[8], lead.frame[9]) : [pt.x, pt.y];
            if (Math.hypot(x - spark.e, y - spark.f) > 0.43 * scale)
              throw Error("Light detached from steel " + label);
            if (!opaque(foe, x, y)) throw Error("Contact in clear air " + label);
            glare = Math.max(glare, white(c, x, y, Math.ceil(21 * scale)));
            if (mini) checkedWatch(c, label);
            attacks++;
          }
        }
  if (seen.size !== 6 || glare > 0.124) throw Error("Contact visibility " + seen.size + " / " + glare);
  // Both talent stones and all earned rank steps must be visible without
  // obscuring the gloved hand where it crosses the upper shield.
  const card = canvas(221, 232);
  for (let id = 0; id < 6; id++) {
    const variants = new Set();
    let wrist;
    for (let rank = 1; rank <= 9; rank++) {
      s.company.rank[id] = Math.min(rank, 8);
      s.company.trait[id] = Number(rank === 9);
      Expedition.member(card.canvas, id, 4, s);
      variants.add(card.canvas.toDataURL());
      if (id !== 3) continue;
      const frame = crew.strike(id);
      const k = crew.actors[id].clips.attack.indexOf(frame);
      const [, , , , x, y, u, v] = crew.actors[id].guides.attack[k];
      const fit = crew.fit(id, frame, card.canvas.width, card.canvas.height);
      const stamp = card
        .getImageData(
          Math.round(fit.x + (fit.scale * (x + u)) / 2) - 1,
          Math.round(fit.y - (fit.scale * (y + v)) / 2) - 1,
          3,
          3,
        )
        .data.join(",");
      if (rank === 1) wrist = stamp;
      else if (wrist !== stamp) throw Error("Plate drawn across the arm, rank " + rank);
    }
    if (variants.size !== 9) throw Error("Invisible rank or talent " + id + " " + variants.size);
  }
  // These rooms exercise the same guard at three stages. A blocked arrow
  // must bounce, while a penetrating round depletes armor and health on
  // the same beat. Check the watch as well as the large stage.
  await FrostSentries.request().decode();
  // Lose the light early in the deepest room. The slots keep facing
  // the sentry while withdrawing. The last point is deliberately held
  // across two different beats: the legs should have stopped running.
  let retreats = 0;
  for (const group of [0, 1]) {
    const crewState = Frost.initial(0);
    crewState.party = 4;
    crewState.laps = 1;
    crewState.company.active = group ? [3, 4, 5] : [0, 1, 2];
    crewState.company.rank.fill(1);
    crewState.relics = FrostRelics.initial();
    crewState.route = crewState.relics.active = 0;
    Object.assign(crewState.relics.sites[0], { running: true, level: 3, at: 7, light: 9 });
    const plan = FrostRelics.battle(crewState, 0);
    if (plan.search.win || plan.search.pitch > 3.1) throw Error("Retreat fixture survived");
    for (const c of surfaces)
      for (const feedback of [0, 1]) {
        const mini = c === surfaces[1];
        const rest = new Map();
        for (const t of [0.126, 0.207, 0.281, 0.419, 0.529, 0.666, 0.951]) {
          const p = plan.search.pitch + t;
          crewState.tick = FrostScenic.tick(p);
          bodies.length = 0;
          const save = JSON.stringify(crewState);
          Expedition(c.canvas, crewState, mini, null, feedback);
          if (JSON.stringify(crewState) !== save || bodies.length !== 3)
            throw Error("Changed search during withdrawal");
          const back = Math.min(
            1,
            (FrostScenic.contact(plan, p, feedback) - plan.search.pitch - 0.064) / 0.51,
          );
          for (const { frame, id, world } of bodies) {
            if (world.a <= 0) throw Error("Turned away from sentry");
            const clips = crew.actors[id].clips;
            if (back < 1) {
              // Read the baked distance table independently from march().
              // A guard or a recoil can carry into the first backward step.
              const times = crew.timeline.retreat;
              const index = times.reduce((a, d, i) =>
                Math.abs(131 * back - d) < Math.abs(131 * back - times[a]) ? i : a, 0);
              const hit = id === plan.actors[0] && plan.counters.includes(plan.search.pitch);
              const first = hit && (plan.guard ? clips.parry : clips.yield);
              if (frame !== (first?.[index] ?? clips.retreat[index]))
                throw Error("Wrong foot on retreat " + [id, back, index, clips.retreat.indexOf(frame)]);
            } else {
              if (!clips.idle.includes(frame)) throw Error("Running in place");
              if (rest.has(id) && Math.abs(rest.get(id) - world.e) > 0.01)
                throw Error("Drifting after retreat");
              rest.set(id, world.e);
            }
            retreats++;
          }
        }
      }
  }
  let shields = 0;
  for (const [route, room, group, rank] of [
    [0, 5, 0, 1],
    [1, 5, 1, 3],
    [2, 3, 0, 4],
    [3, 1, 1, 1],
  ]) {
    s.relics = FrostRelics.initial();
    Object.assign(s.relics.sites[route], { running: true, level: 3, at: room });
    s.route = s.relics.active = route;
    s.laps = 1;
    s.company.active = group ? [3, 4, 5] : [0, 1, 2];
    s.company.rank.fill(rank);
    s.company.trait.fill(0);
    s.company.formation = group ? 2 : 0;
    const plan = FrostRelics.battle(s, route);
    for (const c of surfaces)
      for (const feedback of [0, 1, 2]) {
        const mini = c === surfaces[1];
        const tag = [route, Number(mini), feedback].join("/");
        function render(beat) {
          s.tick = FrostScenic.tick(beat);
          const before = JSON.stringify(s);
          spark = glint = null;
          numbers.length = 0;
          projectiles = {};
          Expedition(c.canvas, s, mini, null, feedback);
          if (JSON.stringify(s) !== before || !c.getTransform().isIdentity)
            throw Error("Guard leaked state " + tag);
        }
        let left = plan.search.armor;
        render(0.2);
        if (!glint || left <= 0) throw Error("Missing shield " + tag);
        let gem = glint.radius;
        for (const hit of plan.hits) {
          if (!left) break;
          render(hit.at);
          left -= hit.absorbed;
          if (left && (!glint || glint.radius >= gem)) throw Error("Undamaged guard " + tag);
          if (left) gem = glint.radius;
          if (
            (left || feedback) &&
            (!spark ||
              !glint ||
              Math.hypot(glint.at.e - spark.e, glint.at.f - spark.f) >
                4.45 * Math.hypot(glint.at.c, glint.at.d))
          )
            throw Error("Missed guard " + tag + " " + hit.id + " " + JSON.stringify([spark, glint]));
          const label = hit.amount
            ? (mini ? "破甲 −" : hit.crit ? "暴击 " : "−") + hit.amount
            : "甲 −" + hit.absorbed;
          if (
            !numbers.some((item) => item.value === label) ||
            (!mini && !numbers.some((item) => item.value === "甲 −" + hit.absorbed))
          )
            throw Error("Armor receipt " + tag + " " + JSON.stringify(numbers));
          if (mini && numbers.length !== 1) throw Error("Crowded watch " + tag);
          for (const a of numbers) {
            if (
              a.x < 0 ||
              a.end >= c.canvas.width ||
              numbers.some((b) => b !== a && Math.abs(b.y - a.y) < 1 && a.x < b.end + 2 && a.end > b.x - 2)
            )
              throw Error("Number overlap " + tag + " " + JSON.stringify(numbers));
          }
          if (hit.id === 1 && !hit.amount) {
            const at = projectiles[1];
            render(hit.at + 0.12);
            const arrow = projectiles[1];
            if (feedback ? !at || !arrow || arrow.x >= at.x : arrow) throw Error("Arrow deflection " + tag);
          }
          if (!left) {
            render(hit.at + 0.36);
            if (glint) throw Error("Shield after guard break " + tag);
          }
          shields++;
        }
      }
  }
  // Old single-image rigs also have raising claws, sweeping antlers,
  // recoil and flight. Check their original atlas independently of the
  // generated crew contacts, including the low swings against a crab.
  await Promise.all([0, 1, 2, 3].map((i) => FrostBalladArt.sheet(i).decode()));
  const kinds = ["hunt", "captain", "sentry", "treasury", "drake"];
  let bosses = 0;
  for (const [kind, name] of kinds.entries()) {
    for (let i = name === "drake" ? 3 : 0; i < 4; i++)
      for (const squad of [0, 1]) {
        s.route = i;
        s.relics = FrostRelics.initial();
        s.quarry.tier.fill(name === "hunt" ? 1 : 0);
        s.laps = name === "captain" ? 4 : name === "drake" && !squad ? 1 : 9;
        s.company.active = squad ? [3, 4, 5] : [0, 1, 2];
        s.company.rank.fill(4);
        s.company.trait.fill(squad);
        s.company.wins.fill(name === "captain" ? 6 : 0);
        s.company.formation = (i + squad + kind) % 4;
        if (name === "sentry" || name === "treasury") {
          s.laps = 1;
          Object.assign(s.relics.sites[i], { running: true, level: 3, at: name === "treasury" ? 7 : 0 });
          s.relics.active = i;
        }
        const plan = FrostBallads.decorate(s, i, FrostRelics.battle(s, i) || FrostQuarry.fight(s, i));
        const hits = plan.hits.filter((row) => !row.turn);
        if (hits.length !== 3) throw Error("Short fixture " + name + " " + i);
        for (const hit of hits) {
          const mini = (i + kind + hit.lane + squad) % 2;
          const feedback = (i + kind + squad) % 3;
          const c = surfaces[mini];
          const label = [name, i, squad, hit.at, mini, feedback].join("/");
          s.tick = FrostScenic.tick(hit.at);
          special = spark = null;
          projectiles = {};
          numbers.length = bodies.length = 0;
          Expedition(c.canvas, s, !!mini, null, feedback);
          if (!special || !spark || bodies.length !== 3)
            throw Error("Incomplete shot " + label + " " + [!!special, !!spark, bodies.length]);
          if (mini) checkedWatch(c, label);
          const lead = bodies.at(-1),
            pt = projectiles[hit.id];
          const [x, y] = hit.lane ? [pt?.x, pt?.y] : position(lead, lead.frame[8], lead.frame[9]);
          const [sx, sy, sw, sh, dx, dy, dw, dh] = special.args;
          const point = special.world.inverse().transformPoint({ x, y });
          const u = (point.x - dx) / dw,
            v = (point.y - dy) / dh;
          if (
            u < 0 ||
            u > 1 ||
            v < 0 ||
            v > 1 ||
            !(Math.hypot(x - spark.e, y - spark.f) < 0.43 * lead.world.a) ||
            !solid(special.image, sx + u * sw, sy + v * sh)
          )
            throw Error("Off target " + label + " " + [x, y, spark.e, spark.f, u, v]);
          bosses++;
        }
      }
  }
  // Enemy responses used to be drawn at one fixed distance in front of
  // the party. Check the contact itself and the first loaded exposure,
  // for an open chest, a sword parry and a raised shield on both cameras.
  let responses = 0;
  for (const kind of [0, 1, 2, 3, 4])
    for (const stance of [0, 1, 2]) {
      const state = Frost.initial(0);
      state.route = Math.min(kind, 3);
      state.laps = kind === 2 && stance === 2 ? 29 : 9;
      state.party = 4;
      state.company.formation = stance ? 2 : 1;
      if (stance === 2) state.company.active = [3, 4, 5];
      state.company.trait.fill(0);
      if (kind < 4) state.quarry.tier.fill(4);
      const plan = FrostQuarry.fight(state, state.route);
      const at = plan.hunt
        ? plan.hunt.responses.find((a) => !a.broken && a.parry === !!stance)?.at
        : plan.counters[0];
      if (!at) throw Error("Missing counter " + kind + "/" + stance);
      for (const mini of [0, 1])
        for (const after of [0, 0.028]) {
          const tag = [kind, stance, mini, after].join("/");
          const c = surfaces[mini];
          const feedback = (kind + stance + mini) % 3;
          c.canvas.dataset.lens = "follow";
          state.tick = FrostScenic.tick(at + after);
          projectiles = {};
          special = null;
          bodies.length = 0;
          Expedition(c.canvas, state, !!mini, null, feedback);
          const hero = bodies.at(-1);
          const [arm, high] = crew.block(hero.frame, !!stance);
          const { x, y } = hero.world.transformPoint({ x: arm, y: -high });
          if (kind === 0 || kind === 3) {
            const [sx, sy, , , dx, dy, dw, dh] = special.args;
            const local = special.world.inverse().transformPoint({ x, y });
            const u = (local.x - dx) / dw, v = (local.y - dy) / dh;
            if (u < 0 || u > 1 || v < 0 || v > 1 || !solid(special.image, sx + u * 480, sy + v * 340))
              throw Error("Claw missed the leader " + tag);
          } else {
            const tip = projectiles[kind === 4 ? "breath" : kind === 2 ? "feather" : "ember"];
            if (!tip || Math.hypot(x - tip.x, y - tip.y) > 0.43 * hero.world.a)
              throw Error("Charge missed the leader " + tag);
          }
          if (white(c, x, y, Math.ceil(21 * hero.world.a)) > 0.19)
            throw Error("Counter hid the leader " + tag);
          responses++;
          delete c.canvas.dataset.lens;
        }
    }
  // Some of the possible contact poses occur only at particular ranks
  // and tempos. Probe both sides of a simultaneous blow for every guard.
  // The centre of the spark must have body pixels underneath, even when
  // a later art pass moves the bracer or exposes a new elbow gap.
  const quiet = () => {};
  const sentries = FrostSentries.create({
    light: quiet,
    text: quiet,
    burst: quiet,
    slash: quiet,
    pulse: quiet,
    clamp: (v) => Math.max(0, Math.min(1, v)),
  });
  let pins = 0;
  for (let slot = 0; slot < 8; slot++) {
    const c = surfaces[slot % 2];
    c.save();
    c.resetTransform();
    for (const [frame, offset] of [
      [11, -0.081],
      [12, -0.032],
      [13, 0.035],
      [14, 0.093],
      [16, 0.173],
      [17, 0.173],
    ]) {
      const hit = { at: 1, crit: frame === 17 };
      const plan = { boss: slot >= 4, search: { armor: 0 }, hits: [hit], counters: [1 - offset] };
      const target = sentries.project(plan, slot % 4, 252, 134, hit);
      special = null;
      sentries.strike(c, plan, slot % 4, 252, 134, 89, 0, 1, 0, 0, hit, true, { armor: 0, retreat: 0 }, 0);
      if (!special) throw Error("Sentinel never appeared");
      const [sx, sy, sw, sh, dx, dy, dw, dh] = special.args;
      const label = slot + "/" + frame;
      const actual = (sy / sh) * 8 + sx / sw;
      if (actual !== slot * 20 + frame) throw Error("Wrong sentry pose " + label + " " + actual);
      const x = Math.round(sx + ((target.x - dx) / dw) * sw);
      const y = Math.round(sy + ((target.y - dy) / dh) * sh);
      sample.clearRect(0, 0, 9, 9);
      sample.drawImage(special.image, x - 1, y - 1, 3, 3, 0, 0, 3, 3);
      const pixels = sample.getImageData(0, 0, 3, 3).data;
      for (let i = 3; i < pixels.length; i += 4)
        if (pixels[i] < 126) throw Error("Hollow contact " + label + " at " + x + "," + y);
      pins++;
    }
    c.restore();
  }
  if (pins !== 48) throw Error("Missing sentry frames");
  if (attacks !== 144 || replies !== 48 || bosses !== 102 || shields < 24 || tiny < 369)
    throw Error("Truncated contact rehearsal");
  if (landings < 12) throw Error("Missing landings " + landings);
  return { attacks, replies, responses, glare, shields, tiny, minHeight, minSpread, bosses, pins, landings, retreats };
};
