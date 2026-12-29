"use strict";
// Actual Web Audio rendering, without an audio device. Exercise the
// game's events, its master bus and the isolated effects before limiting.
const desktop = require("./pc-fixture");

async function exercise() {
  const A = FrostHuntAudio;
  const ok = (yes, msg) => {
    if (!yes) throw Error(msg);
  };
  const hero = { x: 0, z: 0 },
    right = { x: 5, z: 0 };
  const camera = new THREE.PerspectiveCamera(46, 1.6, 0.12, 144);
  const face = (sign) => {
    camera.position.set(0, 5, 10 * sign);
    camera.lookAt(0, 0, 0);
    camera.updateMatrixWorld(true);
  };
  const art = (name, school = 0, p = {}) => ["flagArt", { ...hero, name, school, ...p }];
  const lamp = (name, school = 0, p = {}) => ["wayfire", { ...hero, name, school, ...p }];
  const ray = (name, motion = "idle", p = {}) => ["gale", { ...hero, name, motion, phase: 0, ...p }];
  const tide = (name, p = {}) => ray(name, "tide", { phase: 1, side: 1, r: 2.35, ...p });
  const flag = (kind, struck) => ["streamer", { ...hero, kind, struck }];
  const fly = (type, id = 13) => [
    "airmail",
    { type, id, y: 360, x: ["fire", "warn"].includes(type) ? 1510 : 300 },
  ];
  const airCases = "ring mail miss pounce strike warn fire block hurt win lost"
    .split(" ")
    .map((t) => fly(t));
  const attack = (name, motion, p = {}) => {
    const move = FrostGale.moves[motion];
    const r = move[name] || 0;
    return ray(name, motion, {
      r,
      delay: name === "strike" ? r * (FrostGale.contact[motion] || 0) : 0,
      ...p,
    });
  };

  async function render(rate, list, { len = 1.8, muted = false, bus = false } = {}) {
    const ctx = new OfflineAudioContext(2, Math.ceil(rate * len), rate);
    const mix = bus ? FrostMusic.create(ctx) : null;
    const output = mix ? mix.effects : ctx.createGain();
    if (!mix) output.connect(ctx.destination);
    if (muted) output.gain.value = 0;
    const later = new Map();
    let count = 0;
    function play([type, data, listener = hero]) {
      if (type === "pause") A.hush(ctx);
      else if (type === "contact") mix.impact(data);
      else if (
        type === "airmail"
          ? A.play(ctx, output, type, data)
          : A.play(ctx, output, type, data, listener, camera)
      )
        count++;
    }
    for (const [t, event] of list) {
      if (!t) play(event);
      else {
        if (!later.has(t)) later.set(t, []);
        later.get(t).push(event);
      }
    }
    const stops = [...later].map(([t, group]) => [ctx.suspend(t), group]);
    const done = ctx.startRendering();
    for (const [stop, group] of stops) {
      await stop;
      group.forEach(play);
      await ctx.resume();
    }
    const buffer = await done;
    const channels = [buffer.getChannelData(0), buffer.getChannelData(1)];
    let peak = 0,
      at = 0,
      tail = 0,
      high = 0,
      power = 0;
    for (const data of channels) {
      for (let i = 0; i < data.length; i++) {
        const v = data[i];
        if (!Number.isFinite(v)) throw Error("non-finite sample");
        if (Math.abs(v) > peak) {
          peak = Math.abs(v);
          at = i / rate;
        }
        if (Math.abs(v) > 1e-5) tail = Math.max(tail, i / rate);
        if (i) high += (v - data[i - 1]) ** 2;
        power += v * v;
      }
      ok(
        data.subarray(-512).every((v) => !v),
        "unfinished tail " + list[0][1][1]?.name
      );
    }
    const energy = (channel, start = 0, end = len) => {
      const s = channels[channel];
      let v = 0;
      for (let i = Math.floor(start * rate); i < Math.floor(end * rate); i++) v += s[i] ** 2;
      return v;
    };
    return { count, peak, at, tail, power, brightness: high / power, energy };
  }
  const one = (evt) => render(48000, [[0, evt]]);
  const cases = [
    ...[0, 1, 2].flatMap((s) => [lamp("take", s), lamp("light", s)]),
    ...[0, 1, 2].flatMap((s) =>
      ["throw", "land", "return", s === 2 ? "wire" : "beat"].map((n) => art(n, s))
    ),
    art("lift", 1, { r: 0.42, end: { x: 4, z: 1.2 } }),
    art("stake", 1, { r: 1 }),
    ...[
      "warning vent rain arrows meteorFall meteor blast volcano flame blade firepath crown",
      "net guard heal spring ghost wing glass floe crystal falcon",
      "strike jump sickle hammer echo arc",
    ].flatMap((row, i) => row.split(" ").map((n) => art(n, i))),
    flag("race", []),
    flag("crown", [{}, {}]),
    ...["start", "change", "death", "break"].map((n) => ray(n)),
    ...["flood", "split", "wash"].map((n) => tide(n)),
    ...Object.keys(FrostGale.moves).flatMap((motion) =>
      (FrostGale.contact[motion] ? ["wind", "strike", "hit"] : ["wind", "strike"]).map((n) =>
        attack(n, motion)
      )
    ),
  ];
  const rows = [];
  for (const rate of [44100, 48000])
    for (const side of [1, -1]) {
      face(side);
      let low = 1,
        high = 0;
      for (const [type, args] of cases) {
        const x = await render(
          rate,
          [[0, [type, { ...args, ...right }]]],
          args.name === "flood" ? { len: 2.65 } : {}
        );
        const id = args.motion + "/" + (args.name || args.kind);
        ok(x.count === 1 && x.peak > 0.007 && x.peak < 0.37, id + " peak " + x.peak);
        const ear = side === 1 ? 1 : 0;
        if (type === "streamer") {
          ok(x.energy(ear, 0, 0.19) > 4 * x.energy(1 - ear, 0, 0.19), id + " wave left the ground");
          ok(x.energy(ear, 0.66) < x.energy(1 - ear, 0.66) * 1.04, id + " clasp missed the hero");
        } else ok(x.energy(ear) > 4 * x.energy(1 - ear), id + " stereo reversed");
        low = Math.min(low, x.peak);
        high = Math.max(high, x.peak);
      }
      rows.push({ rate, side, low, high, count: cases.length });
    }

  face(1);
  const taken = await one(lamp("take", 0, { x: 1.17 }));
  ok(taken.energy(1, 0, 0.022) > 1.4 * taken.energy(0, 0, 0.022), "spark missed the lamp");
  const caught = taken.energy(0, 0.17);
  ok(caught > 0.001 && taken.energy(1, 0.17) < 1.05 * caught, "wisp missed the hand");
  const lit = [];
  for (const school of [0, 1, 2]) {
    const glow = await one(lamp("light", school));
    lit.push(glow);
    ok(taken.tail < 0.31 && glow.tail > taken.tail + 0.06 && glow.tail < 0.52, "wayfire hangs in the air");
    ok(glow.power > 1.6 * taken.power, "the pickup masks the lit flag");
    // One step can sweep through the spark and touch a planted flag.
    // Duplicate callbacks must not double either cue or mute a landing.
    const hand = lamp("take", school),
      pole = lamp("light", school);
    const together = await render(
      48000,
      [hand, hand, art("land", school), pole, pole].map((e) => [0.1, e]),
      { bus: true }
    );
    ok(together.count === 3 && together.peak > 0.1 && together.peak < 0.54, "wayfire contacts");
  }
  ok(lit[0].tail > lit[1].tail && lit[1].tail > lit[2].tail, "lamp material lengths");
  ok(lit[1].brightness > 1.35 * Math.max(lit[0].brightness, lit[2].brightness), "lamp ice lost its edge");
  const snuff = await render(48000, [
    [0, lamp("take")],
    [0, lamp("light")],
    [0.061, ["pause"]],
  ]);
  ok(snuff.tail > 0.06 && snuff.tail < 0.09, "wayfire sounded after pause");
  // Real tour practice: either throw directly onto the lantern or
  // run through it and send the flame to another part of the arena.
  const beacons = [];
  for (const direct of [true, false]) {
    const cues = [];
    let frame = 0;
    const t = new Frost.World(
      Frost.initial(0),
      (type, e) => {
        if (type === "wayfire" || type === "flagArt")
          cues.push([frame / 60, [type, e, { x: t.h.x, z: t.h.z }]]);
      },
      () => 0.42
    );
    ok(t.enterMoot(0, 1, 1) && FrostTour.practice(t, 0), "wayfire practice unavailable");
    t.intro = 0;
    const w = FrostWayfire.current(t);
    if (direct) ok(FrostBattleflag.cast(t, w), "direct throw");
    else t.direction(w.x - t.h.x, w.z - t.h.z);
    for (frame = 1; frame <= 60; frame++) {
      t.step(1 / 60);
      if (!direct && frame === 19) {
        t.direction(0, 0);
        ok(FrostBattleflag.cast(t, { x: -2.5, z: -2 }), "throw after pickup");
      }
    }
    const lights = cues.filter(([, [type]]) => type === "wayfire");
    ok(lights.map(([, [, e]]) => e.name).join() === "take,light", "missing lamp contact");
    ok((lights[0][0] === lights[1][0]) === direct, "pickup follows the wrong clock");
    const audio = await render(48000, cues, { bus: true });
    ok(audio.count === cues.length && audio.peak > 0.09 && audio.peak < 0.51, "lost a tour sound");
    beacons.push(audio.peak);
  }
  const fire = await one(art("land")),
    ice = await one(art("land", 1)),
    storm = await one(art("land", 2));
  ok(fire.tail > ice.tail + 0.08, "embers should outlast the frost shards");
  ok(ice.brightness > storm.brightness && storm.brightness > fire.brightness, "distinct materials");
  ok((await one(art("wire", 2))).power < 0.12 * storm.power, "pulse masks the pole");
  ok((await one(art("land", 0, { x: 0, z: -10 }))).power < fire.power * 0.55, "distance");
  const cast = await one(art("throw", 0, { end: right }));
  const recall = await one(art("return", 0, { ...right, end: hero }));
  ok(Math.abs(cast.tail - (0.207 + 0.022 * right.x)) < 0.012, "flight timing");
  ok(cast.energy(1, 0.19, 0.29) > 3 * cast.energy(0, 0.19, 0.29), "cast stays on the hand");
  ok(recall.energy(1, 0, 0.076) > 3 * recall.energy(0, 0, 0.076), "recall starts at the player");
  ok(recall.energy(1, 0.28, 0.4) < 1.05 * recall.energy(0, 0.28, 0.4), "missed the catch");

  // The game clock, not the drawn distance or the throw formula, sets
  // the duration. Both beats and the cry cross the listener only once.
  const lift = (r) => art("lift", 1, { x: -3.8, r, end: { x: 3.8, z: 0 } });
  const stake = art("stake", 1, { x: 3.8, r: 1 });
  for (const side of [1, -1]) {
    face(side);
    const ear = side === 1 ? 1 : 0;
    for (const r of [0.337, 0.597]) {
      const x = await one(lift(r));
      ok(Math.abs(x.tail - r) < 0.012, "falcon outlasted its flight " + x.tail);
      ok(x.energy(1 - ear, 0, 0.032) > 0.008, "late lift");
      ok(x.energy(1 - ear, 0, r * 0.22) > 2.3 * x.energy(ear, 0, r * 0.22), "wrong takeoff side");
      ok(
        x.energy(ear, r * 0.63, r) > 1.7 * x.energy(1 - ear, r * 0.63, r),
        "wing beat restarted at origin"
      );
      ok(x.energy(ear, r + 0.015) === 0, "unearned landing");
    }
    const land = await one(stake);
    ok(land.energy(ear) > 4 * land.energy(1 - ear) && land.peak > 0.1, "stake missing at destination");
  }
  face(1);
  const retreat = await render(48000, [
    [0, lift(0.59)],
    [0.093, ["pause"]],
  ]);
  ok(retreat.tail > 0.091 && retreat.tail < 0.122, "pause left a cry or a second stroke");
  const spam = await render(48000, [
    [0, lift(0.35)],
    [0, lift(0.35)],
    [0.35, stake],
    [0.35, stake],
  ]);
  ok(spam.count === 2 && spam.peak < 0.31, "duplicate wing or shaft");

  for (const side of [-1, 1]) {
    const tail = await one(attack("strike", "tail", { side, z: -3 }));
    const ear = side === 1 ? 1 : 0;
    ok(Math.abs(tail.at - FrostGale.moves.tail.strike * 0.5) < 0.045, "tail crack misses the sweep");
    ok(tail.energy(1 - ear, 0.12, 0.31) > tail.energy(ear, 0.12, 0.31) * 1.8, "tail wind-up side");
    ok(tail.energy(ear, 0.57, 0.76) > tail.energy(1 - ear, 0.57, 0.76) * 1.8, "tail follow-through side");
  }
  const dive = await one(attack("strike", "ram", { x: -5, end: right }));
  ok(dive.energy(0, 0, 0.26) > 2 * dive.energy(1, 0, 0.26), "dive should approach from left");
  ok(dive.energy(1, 0.53) > 2 * dive.energy(0, 0.53), "dive misses the endpoint");
  const bolt = await one(ray("hit", "bolt", { ...right, origin: { x: -5, z: 0 }, end: right }));
  ok(bolt.energy(0, 0, 0.02) > bolt.energy(1, 0, 0.02) * 2, "bolt launched from the wrong wing");

  const flood = (side, r) => tide("flood", { x: -10 * side, end: { x: 10 * side, z: 0 }, side, r });
  const coast = (list) => render(48000, list, { len: 2.69 });
  for (const side of [-1, 1]) {
    const r = side === 1 ? 2.35 : 2.07;
    const crest = flood(side, r),
      ear = side === 1 ? 1 : 0;
    // One quarter along the sweep, far from the wall's central line.
    const x = await coast([[0, [...crest, { x: -5 * side, z: 6 }]]]);
    ok(Math.abs(x.tail - r) < 0.025, "wall outlasted its visual");
    ok(x.energy(1 - ear, 0, 0.09 * r) > 3 * x.energy(ear, 0, 0.09 * r), "wrong side of the sea");
    const near = (i) => x.energy(i, r * 0.235, r * 0.265);
    ok(Math.abs(near(0) / near(1) - 1) < 0.076, "wall missed the listener");
    ok(x.energy(ear, r * 0.76) > 4 * x.energy(1 - ear, r * 0.76), "retreating water");
  }
  const splash = tide("split", { x: -5, end: right });
  const cleft = await one(splash),
    wash = await one(tide("wash"));
  ok(cleft.energy(0, 0, 0.025) > 4 * cleft.energy(1, 0, 0.025), "spray missed the pole");
  ok(cleft.energy(1, 0.086, 0.19) > cleft.energy(0, 0.086, 0.19), "no return to the ray");
  ok(wash.tail < 0.6 && wash.tail < cleft.tail - 0.15, "knight impact indistinct");
  const wall = flood(1, 2.35);
  const water = await coast([[0, wall]]);
  const tell = await one(attack("wind", "ram"));
  ok(water.power / 2.35 < (0.31 * tell.power) / FrostGale.moves.ram.wind, "the surf masks the ram");
  const passage = await coast([
    [0, wall],
    [0, ray("change")],
    [0.3, splash],
    [0.95, tide("wash")],
  ]);
  ok(passage.count === 4 && passage.tail > 2.32, "the gap erased the rest of the wall");
  const finale = await coast([
    [0, wall],
    [0.31, ray("death")],
  ]);
  ok(finale.tail < 1.82 && finale.count === 2, "surf lingered after death");
  const stop = await coast([
    [0, wall],
    [0.1, attack("wind", "tail")],
    [1.01, attack("strike", "tail")],
    [1.38, splash],
    [1.44, ["pause"]],
  ]);
  ok(stop.count === 4 && stop.tail < 1.47 && stop.tail > 1.44, "pause during the sweep");

  // Side-stage audio is relative to screen position, never the camera
  // left behind in the 3D world. A stopped shaft should make no fly-by.
  for (const rate of [44100, 48000]) {
    const cues = {};
    for (const ev of airCases) {
      const id = ev[1].type;
      const x = (cues[id] = await render(rate, [[0, ev]]));
      ok(x.count === 1 && x.peak > 0.015 && x.peak < 0.31 && x.tail < 0.91, id + " envelope");
      if (id === "warn" || id === "fire")
        ok(x.energy(1, 0, 0.18) > 9 * x.energy(0, 0, 0.18), id + " off-screen windlass");
      else {
        const ratio = x.energy(0) / x.energy(1);
        ok(ratio > 1.5 && ratio < 2.7, id + " falcon should be a little left");
      }
    }
    ok(cues.mail.power > 1.6 * cues.ring.power && cues.mail.tail > cues.ring.tail + 0.1, "urgent clasp");
    ok(cues.block.brightness > 1.3 * cues.hurt.brightness, "splinter and unguarded hit too similar");
    ok(cues.fire.energy(0, 0.716) > 1.9 * cues.fire.energy(1, 0.716), "the shaft never passed");
    ok(cues.warn.tail < 0.36 && cues.fire.energy(0, 0.27, 0.48) === 0, "bow keeps buzzing");
  }
  const retract = await render(48000, [
    [0, fly("fire")],
    [0.156, ["pause"]],
  ]);
  ok(retract.tail > 0.15 && retract.tail < 0.182, "paused bow left a whistle");
  const parry = await render(48000, [
    [0, fly("fire")],
    [0.65, fly("block")],
  ]);
  const other = await render(48000, [
    [0, fly("fire")],
    [0.65, fly("block", 22)],
  ]);
  ok(other.energy(0, 0.72, 0.82) > 1.2 * parry.energy(0, 0.72, 0.82), "wrong arrow cut short");

  const a = FrostAirmail.create(2, true);
  while (a.time < 10) {
    const ring = a.objects.find((o) => o.visible && o.kind === "ring" && !o.done);
    const foe = a.objects.find((o) => o.visible && o.open && o.eta <= 0.36);
    FrostAirmail.step(a, 1 / 60, { aim: ring?.y, strike: !!foe && !a.bird.cool });
  }
  const flight = a.events.map((e) => [e.time, ["airmail", e]]);
  const airMix = await render(48000, flight, { len: 11.2, bus: true });
  ok(a.crows && a.blocks && airMix.count === flight.length, "first counters in the moon gate");
  ok(airMix.peak > 0.1 && airMix.peak < 0.58, "courier mix " + airMix.peak);

  const fall = attack("strike", "breach");
  ok((await one(fall)).tail < fall[1].delay + 0.004, "unspent impact");
  const contact = await render(48000, [
    [0, fall],
    [fall[1].delay, attack("hit", "breach")],
  ]);
  ok(contact.energy(0, 0.41, 0.65) > 0.1, "no ground strike");
  const broken = await render(48000, [
    [0, attack("strike", "vortex")],
    [0.21, ray("break")],
  ]);
  ok(broken.tail < 0.81, "the broken vortex kept pulling");
  const death = ray("death");
  const duplicate = await render(48000, [
    [0, death],
    [0.012, death],
  ]);
  ok(duplicate.count === 1 && duplicate.tail > 1.2, "duplicate death cut off the fall");
  const paused = await render(48000, [
    [0, ray("start")],
    [0.234, ["pause"]],
  ]);
  ok(paused.tail > 0.23 && paused.tail < 0.27, "pause must fade the active cry");
  const muted = await render(
    44100,
    [...cases, ...airCases].map((c) => [0, c]),
    { muted: true }
  );
  ok(!muted.peak && !muted.count, "muted node creation");
  const bad = [
    art("land", 9),
    art("bad"),
    lamp("take", 3),
    lamp("light", -1),
    lamp("light", 1.5),
    lamp("land"),
    ray("wind", "bad"),
    ray("start", "idle", { x: NaN }),
    fly("bad"),
    fly("toString"),
    ["airmail", { type: "ring", x: 300, y: NaN }],
    lift(NaN),
    lift(-1),
    art("lift", 1, { r: 0.41 }),
  ];
  ok(
    !(
      await render(
        44100,
        bad.map((c) => [0, c])
      )
    ).peak,
    "invalid cue"
  );
  const chain = await render(
    48000,
    Array.from({ length: 120 }, () => [0, art("jump", 2)])
  );
  ok(chain.count === 1, "one snap per lightning chain");
  const crowded = [
    art("return"),
    art("blast"),
    art("volcano"),
    art("glass", 1),
    art("sickle", 2),
    art("jump", 2),
    flag("crown", [{}, {}]),
    ray("break"),
    ["contact", { material: "plate", force: 0.76, angle: 0 }],
  ];
  const mix = await render(
    48000,
    crowded.map((c) => [0.18, c]),
    { bus: true }
  );
  ok(mix.peak > 0.12 && mix.peak < 0.88, "overlapping contacts " + mix.peak);

  // Emit the events from the real swept ram. The pole must break the
  // charge before the hero is hit, then travel home on manual recall.
  const save = Frost.initial(0);
  save.moot.wins.fill(1);
  save.moot.learned = (1 << 5) | (1 << 8);
  const events = [];
  let tick = 0;
  const g = new Frost.World(
    save,
    (type, data) => {
      if (type === "flagArt" || type === "gale")
        events.push([tick / 60, [type, data, { x: g.h.x, z: g.h.z }]]);
    },
    () => 0.42
  );
  ok(g.enterGale(1, 2, [5, 8]), "headland unavailable");
  for (tick = 1; tick <= 245; tick++) {
    g.step(1 / 60);
    if (tick === 120 || tick === 229) ok(FrostBattleflag.cast(g, { x: 0, z: 1.1 }), "flag input");
  }
  const names = events.map(([, [, p]]) => p.name);
  ok(/wind.*throw.*land.*strike.*break.*return/.test(names.join()), names.join());
  const before = JSON.stringify(events);
  const battle = await render(48000, events, { len: 5.7, bus: true });
  ok(JSON.stringify(events) === before && battle.peak > 0.09 && battle.peak < 0.74, "gameplay mix");

  // Throw, send the trained bird across the arena, then recall by hand.
  // Only the original landing should sound the elemental burst.
  const port = Frost.initial(0),
    trip = [];
  port.flagstaff.level = 1;
  port.roost.wins[0] = port.roost.stars[0] = 1;
  port.roost.score[0] = 1400;
  tick = 0;
  const relay = new Frost.World(
    port,
    (type, p) => {
      if (type === "flagArt") trip.push([tick / 60, [type, p, { x: relay.h.x, z: relay.h.z }]]);
    },
    () => 0.42
  );
  ok(relay.enterMoot(0, 1, 1), "no hunt for the falcon");
  relay.intro = 0;
  ok(FrostBattleflag.cast(relay, { x: -3.8, z: 0 }), "no standard to lift");
  for (tick = 1; tick <= 150; tick++) {
    relay.step(1 / 60);
    if (tick === 54) ok(FrostBattleflag.lift(relay, { x: 3.8, z: 0 }), "falcon missed");
    if (tick === 126) ok(FrostBattleflag.cast(relay), "no recall after relay");
  }
  const route = trip.filter(([, [, e]]) => ["throw", "land", "lift", "stake", "return"].includes(e.name));
  ok(route.map(([, [, e]]) => e.name).join() === "throw,land,lift,stake,return", "relay contacts");
  const [t, [, lead]] = route[2],
    [arrival, [, foot]] = route[3];
  ok(
    Math.abs(arrival - t - lead.r) < 1 / 60 && lead.end.x === foot.x && lead.end.z === foot.z,
    "relay timing"
  );
  const flightMix = await render(48000, trip, { len: 3.2, bus: true });
  ok(flightMix.count === trip.length && flightMix.peak > 0.1 && flightMix.peak < 0.52, "relay mix");

  // At the third headland tier, pierce the outgoing wall with a quick
  // throw, recall the flag, then let the returning crest hit the knight.
  const shore = Frost.initial(0),
    crossing = [];
  shore.moot.wins.fill(1);
  shore.moot.learned = (1 << 5) | (1 << 8);
  shore.gale.wins[0] = shore.gale.wins[1] = 1;
  const court = new Frost.World(
    shore,
    (type, p) => {
      if (type === "flagArt" || type === "gale")
        crossing.push([tick / 60, [type, p, { x: court.h.x, z: court.h.z }]]);
    },
    () => 0.42
  );
  ok(court.enterGale(3, 2, [5, 8]), "third headland tier unavailable");
  court.gale.owner.hp = court.gale.owner.max * 0.69;
  for (tick = 1; tick <= 480; tick++) {
    court.step(1 / 60);
    const wall = court.gale.tide;
    if (wall && !wall.repeat && !court.moot.casts && wall.time >= 0.36)
      ok(FrostBattleflag.cast(court), "no throw at the crest");
    if (court.gale.splits && !court.moot.recalls) ok(FrostBattleflag.cast(court), "recall after cleave");
  }
  const tides = crossing.filter(([, [, p]]) => p.motion === "tide").map(([, [, p]]) => p.name);
  ok(tides.join() === "flood,split,flood,wash", "unexpected tide events " + tides.join());
  const crossingMix = await render(48000, crossing, { len: 10.3, bus: true });
  ok(crossingMix.peak > 0.09 && crossingMix.peak < 0.74, "crest mix " + crossingMix.peak);

  // Give the idle scheduler deterministic deadlines. Native audio buffers
  // are still constructed by the browser. An idle job must make no sound.
  const native = new OfflineAudioContext(2, 48000, 48000);
  const testBus = native.createGain();
  const waiting = [];
  const realIdle = window.requestIdleCallback;
  let bytes = 0,
    clips = 0,
    flightBytes = 0;
  const idle = {
    state: "running",
    currentTime: 0,
    createBufferSource: () => native.createBufferSource(),
    createGain: () => native.createGain(),
    createStereoPanner: () => native.createStereoPanner(),
    createBuffer(channels, n, hz) {
      clips++;
      bytes += channels * n * 4;
      return native.createBuffer(channels, n, hz);
    },
  };
  try {
    window.requestIdleCallback = (fn) => waiting.push(fn);
    testBus.gain.value = 0;
    ok(!A.prepare(idle, testBus) && !A.prepare(idle, testBus, "airmail"), "preparing on mute");
    testBus.gain.value = 1;
    const warm = () => {
      while (waiting.length) {
        const old = clips;
        waiting.shift()({ timeRemaining: () => 26 });
        ok(clips - old <= 1, "more than one sound in an idle frame");
      }
    };
    ok(A.prepare(idle, testBus, "airmail") && !A.prepare(idle, testBus, "airmail"), "flight preparation");
    warm();
    flightBytes = bytes;
    ok(flightBytes > 0 && flightBytes <= 420 * 1024, "flight cache " + bytes);
    ok(!A.prepare(idle, testBus, "airmail"), "reheating the flight desk");
    for (const ev of airCases) {
      ok(A.play(idle, testBus, ...ev), "flight cue lost after pause");
      A.hush(idle);
    }
    ok(bytes === flightBytes, "flight desk omitted a cue");
    const warmed = clips;
    ok(A.prepare(idle, testBus) && !A.prepare(idle, testBus), "duplicate preparation");
    waiting.shift()({ timeRemaining: () => 0 });
    ok(clips === warmed, "busy frame must skip baking");
    warm();
    ok(!A.prepare(idle, testBus), "filled cache is being rebuilt");
    ok(clips > 10 && bytes <= 2.4 * 1024 * 1024, "cache bytes " + bytes);
    const baked = clips;
    testBus.connect(native.destination);
    // A same-frame pause must retract delayed elemental bursts too.
    // Re-arm all gates after each pause, retaining the expensive samples.
    for (const event of cases) {
      ok(A.play(idle, testBus, ...event, hero, camera), "cue lost after pause");
      A.hush(idle);
    }
    ok(clips === baked, "cue regenerated despite prewarming");
    const silent = await native.startRendering();
    for (let i = 0; i < 2; i++)
      ok(
        silent.getChannelData(i).every((v) => !v),
        "paused before contact, burst still audible"
      );
    idle.state = "suspended";
    ok(!A.play(idle, testBus, ...art("land"), hero, camera), "suspended realtime context");
    ok(!A.play(idle, testBus, ...fly("pounce")), "suspended flight");
    A.hush(idle);
  } finally {
    window.requestIdleCallback = realIdle;
  }
  return {
    rows,
    names,
    tides,
    clips,
    bytes,
    mixed: mix.peak,
    intercepted: battle.peak,
    surf: crossingMix.peak,
    flightBytes,
    courier: airMix.peak,
    flightCues: airMix.count,
    beacons,
    relay: flightMix.peak,
    relayTime: lead.r,
  };
}

desktop(
  "hunt-audio",
  async ({ context, open, check }) => {
    await context.route("**/play.js", (r) => r.fulfill({ contentType: "text/javascript", body: "" }));
    const p = await open();
    const result = await p.evaluate(exercise);
    check();
    console.log(JSON.stringify(result));
  },
  { rig: true, timeout: 120000 }
).catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
