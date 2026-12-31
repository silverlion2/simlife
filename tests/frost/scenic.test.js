"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const F = require("../../js/frost/model");
const Q = require("../../js/frost/company");
const H = require("../../js/frost/quarry");
const R = require("../../js/frost/relics");
const D = require("../../js/frost/dispatches");
const Scenic = require("../../js/frost/scenic");
const Reprise = require("../../js/frost/reprise");
test("shipping atlases contain all twelve high-detail rigs at the runtime cell sizes", () => {
  const fs = require("node:fs");
  for (const [atlas, rows, cell] of [
    ["quarry", 8, 340],
    ["sentries", 20, 320],
  ]) {
    const data = fs.readFileSync(require.resolve("../../assets/frost/" + atlas + ".png"));
    assert.equal(data.toString("ascii", 12, 16), "IHDR");
    assert.deepEqual([data.readUInt32BE(16), data.readUInt32BE(20)], [8 * 480, rows * cell]);
  }
});
function battle(i, party, formation, type, variant = 0) {
  const g = new F.World(F.initial(0));
  g.setRoute(i);
  const { s } = g;
  s.party = party;
  s.company.formation = formation;
  if (variant % 2) {
    s.company.active = [3, 4, 5];
    s.company.rank.fill(3);
    s.company.trait.fill(1);
  }
  s.laps = variant * 5;
  if (type === "captain" || type === "hunt") s.laps += 4;
  if (type === "hunt") s.quarry.tier[i] = 1 + (variant % 4);
  if (type === "search")
    Object.assign(s.relics.sites[i], {
      running: true,
      level: 1 + (variant % 3),
      at: variant % 8,
      light: variant % 5 ? 23 : 1,
    });
  const plan = R.battle(s, i) || H.fight(s, i);
  assert.equal(g.advance(Math.ceil(1000 * g.period)), 1);
  const frame = D.frame(D.read(g).latest, 0);
  assert.deepEqual(frame.plan, plan);
  return frame;
}
test("slow poses preserve every contact and recovery order, including rapid fire and interrupted counters", () => {
  for (const type of ["patrol", "captain", "hunt", "search"])
    for (let v = 0; v < 8; v++) {
      const { plan } = battle(v % 4, 4, v % 4, type, v);
      const times = [
        ...plan.hits.map((h) => h.at),
        ...plan.counters,
        ...(plan.hunt?.responses.map((h) => h.at) || []),
      ];
      for (const f of [0, 1, 2]) {
        let last = -Infinity;
        for (let j = 0; j <= 1100; j++) {
          const k = j / 1100;
          const p = Scenic.beat(k);
          const next = Scenic.contact(plan, p, f);
          assert(Math.abs(Scenic.tick(p) - k) < 1e-12);
          assert(next >= last - 1e-10);
          assert(next <= p + 1e-10);
          if (!f) assert.equal(next, p);
          last = next;
        }
        for (const at of times) {
          assert(Scenic.contact(plan, at - 1e-6, f) < at);
          assert.equal(Scenic.contact(plan, at, f), at);
          assert(Scenic.contact(plan, at + 1e-6, f) > at);
        }
        assert.equal(Scenic.contact(plan, Scenic.beat(1), f), Scenic.beat(1));
      }
    }
});
test("wake the watch on contact even when the expedition outruns the miniature redraw rate", () => {
  let tested = 0;
  for (const party of [1, 4, 8, 12]) {
    const g = new F.World(F.initial(0));
    g.advance(70001);
    const s = g.s;
    s.party = party;
    const duration = g.period * 1000;
    const plan = H.fight(s, 0);
    const events = [
      ...plan.hits.map((h) => ({ at: h.at, front: !h.lane })),
      ...plan.counters.map((at) => ({ at, front: true })),
    ].sort((a, b) => a.at - b.at);
    for (const rate of [30, 60, 90, 144]) {
      for (const interval of [62, 30]) {
        const frame = 1000 / rate;
        for (let phase = 0; phase < 20; phase++) {
          let next = 0, prior = -Infinity, crossing = Infinity, extra = 0;
          for (let ms = (frame * phase) / 20; ms < duration; ms += frame) {
            const tick = ms / duration;
            if (ms - prior <= interval) {
              if (tick < crossing) continue;
              extra++;
            }
            prior = ms;
            const p = Scenic.beat(tick);
            const shown = Scenic.contact(plan, p, 1);
            while (next < events.length && events[next].at <= p) {
              const { at, front } = events[next++];
              assert(ms - Scenic.tick(at) * duration <= frame + 1e-7);
              if (front) {
                // On either side of the first exposed clip lies an entirely
                // different blade position. Holding the following clip is too late.
                assert(shown >= at && shown - at < 0.0165);
                tested++;
              }
            }
            crossing = Scenic.nextContact(plan, p);
            assert.equal(crossing, events[next] ? Scenic.tick(events[next].at) : Infinity);
          }
          assert.equal(next, events.length);
          assert(extra <= events.length);
        }
      }
    }
  }
  assert.equal(tested, 3840);
});
test("chronological event cards count actual HP and armor, offset overkill and only announce genuine parries", () => {
  const found = new Set();
  for (let i = 0; i < 4; i++)
    for (let v = 0; v < 12; v++)
      for (const type of ["patrol", "captain", "hunt", "search"]) {
        const row = battle(i, v % 3 ? 4 : 2, v % 3 ? v % 4 : 1, type, v);
        const { plan } = row;
        const snap = JSON.stringify(row);
        const score = Reprise.score(row);
        const { events, team } = score;
        assert.equal(team.length, plan.actors.length);
        assert.equal(
          team.reduce((sum, m) => sum + m.amount, 0),
          plan.health - (plan.hunt?.hp ?? plan.search?.hp ?? 0),
        );
        assert.equal(
          team.reduce((sum, m) => sum + m.absorbed, 0),
          plan.search ? plan.search.armor - plan.search.remaining : 0,
        );
        assert.equal(
          team.reduce((sum, m) => sum + m.count, 0),
          plan.hits.length,
        );
        assert.equal(events.filter((e) => e.side === "squad").length, plan.hits.length);
        for (let j = 1; j < events.length; j++) assert(events[j].at > events[j - 1].at);
        if (plan.hunt) {
          let resolve = plan.hunt.morale;
          for (const e of events) {
            resolve += e.morale;
            assert(resolve >= 0 && resolve <= plan.hunt.morale);
            if (e.morale > 0) {
              assert(e.detail.includes("士气 +" + e.morale));
              found.add("heal");
            }
            if (!resolve) found.add("lethal");
          }
          assert.equal(resolve, plan.hunt.resolve);
        }
        for (const e of events)
          if (e.side !== "squad" && plan.hunt) {
            const a = plan.hunt.responses.find((h) => h.at === e.at);
            assert.equal(e.side === "block", a.broken || a.parry);
            if (a.parry && !a.broken) found.add("parry");
            if (a.broken) found.add("break");
          }
        if (
          plan.hunt?.hp === 0 &&
          plan.hits.at(-1).amount > plan.health - team.reduce((total, m) => m.amount + total, 0)
        )
          found.add("finish");
        if (plan.search?.armor) found.add("armor");
        const description = Reprise.reason(row, score) + " " + Reprise.counsel(row).text;
        assert(!/undefined|NaN|\[object/.test(description));
        assert.equal(JSON.stringify(row), snap);
      }
  assert.deepEqual([...found].sort(), ["armor", "break", "finish", "heal", "lethal", "parry"]);
});
test("formation advice cannot grant a rank, suggest a locked reserve, or change a saved outcome", () => {
  let changes = 0,
    turns = 0,
    guarded = 0;
  for (const route of [0, 1, 2, 3])
    for (const type of ["hunt", "search"])
      for (let v = 0; v < 12; v++) {
        const row = battle(route, 2, v % 2, type, v);
        const { plan, state } = row;
        const before = JSON.stringify(state);
        const trial = Reprise.alternative(row);
        const result = plan.hunt || plan.search;
        if (result.win) assert.equal(trial, null);
        if (!trial) continue;
        changes++;
        if (trial.win) turns++;
        assert(trial.hp < result.hp);
        assert.equal(trial.win, trial.hp === 0);
        if (type === "hunt") assert(!trial.name.includes("本段"));
        assert(!trial.name.includes("伏击阵") && !trial.name.includes("环卫阵"));
        if (v % 2 === 0) {
          guarded++;
          assert(!trial.name.includes("替下"));
        }
        assert.equal(JSON.stringify(state), before);
      }
  assert(changes > 10 && turns > 0 && guarded > 0);
});
test("clipping, stable shot timing and the last strike work at every supported squad size", () => {
  for (const party of [1, 2, 3, 4, 12])
    for (const formation of Q.orders.keys()) {
      if (Q.orders[formation].level > party) continue;
      const row = battle(1, party, formation, "patrol");
      assert.equal(Reprise.score(row).team.length, Q.line(row.state).length);
      assert(Reprise.score(row).defining.at < 4);
      if (party === 1) assert.equal(Reprise.counsel(row).go, "party");
    }
});
test("sword points, shield maces and arrows meet at a common target even in a high owl fight", () => {
  for (const id of [0, 3]) {
    for (const { offset } of Q.orders) {
      for (const [enemy, hero] of [
        [719, 540],
        [734, 506],
        [741, 523],
      ]) {
        for (const height of [75, 96, 101, 103, 110, 138]) {
          const gap = enemy - 35 - (hero + offset[0]);
          const { reach, tip, stride, air } = Scenic.lunge(id, gap, height, 0);
          assert.equal(stride + reach, gap);
          assert(air >= 0);
          assert.equal(tip + air, Math.max(height, tip));
          for (const d of [-0.39, 0.43]) {
            const pose = Scenic.lunge(id, gap, height, d);
            assert.equal(pose.stride, 0);
            assert.equal(pose.air, 0);
          }
        }
      }
    }
  }
});
test("a legal formation change in a replay exactly matches the same encounter on a fresh branch without granting the attempted items", () => {
  const g = new F.World(F.initial(0));
  assert(g.recruit());
  assert(H.sign(g, 3, 1));
  assert(R.configure(g, 3, 1, [0, 1, 0]));
  const original = JSON.stringify(g.s);
  assert.equal(g.advance(Math.ceil(g.period * 10000), true), 10);
  assert.equal(g.s.quarry.marks[3], 0);
  const actual = JSON.stringify(g.s);
  const trace = D.read(g).latest;
  const row = D.frame(trace, 9);
  assert.equal(row.plan.hunt.win, false);
  const trial = Reprise.alternative(row);
  assert.equal(trial.win, true);
  const repeat = new F.World(F.load(original, 0));
  assert.equal(repeat.advance(Math.ceil(repeat.period * 9000)), 9);
  assert(Q.choose(repeat, "formation", trial.state.company.formation));
  assert.deepEqual(trial.plan, H.fight(repeat.s, 3));
  assert.equal(trial.plan.hunt.trait, row.plan.hunt.trait);
  assert.equal(trial.state.laps, row.state.laps);
  assert.equal(JSON.stringify(g.s), actual);
  assert.deepEqual(row, D.frame(trace, 9));
  assert.equal(trial.state.quarry.marks[3], 0);
});

test("the camp shows only unlocked orders and predicts actual paid bounty wins and the current relic run", () => {
  const fs = require("node:fs"),
    vm = require("node:vm");
  const camp = vm.runInNewContext(
    fs.readFileSync(require.resolve("../../js/frost/camp"), "utf8") + "\nFrostCamp",
    {
      Frost: F,
      FrostCompany: Q,
      FrostRelics: R,
      FrostQuarry: H,
      FrostFolk: { duty: () => "" },
      document: { querySelectorAll: () => [] },
    },
  );
  const ui = camp.state();
  camp.focus(ui, "banner,3");
  assert.equal(ui.flag, 3);
  assert.equal(ui.tab, 3);
  camp.focus(ui, "member,4");
  assert.equal(ui.id, 4);
  assert.equal(ui.tab, 0);
  camp.focus(ui, "member,10");
  assert.equal(ui.id, 4);
  for (const i of Q.names.keys()) {
    for (const size of [2, 4]) {
      const g = new F.World(F.initial(0));
      g.s.party = size;
      assert(H.sign(g, i, 1));
      assert(R.configure(g, i, 1, [0, 1, 0]));
      g.advance(Math.ceil(g.period * 3000));
      const before = JSON.stringify(g.s);
      const orders = [];
      camp.focus(ui, "formation");
      camp.panel(g, ui, {
        title() {},
        btn(action, label, kind, disabled) {
          if (action.startsWith("campOrder:")) orders.push({ label, disabled });
          return "";
        },
      });
      assert.equal(orders.length, 4);
      assert.equal(JSON.stringify(g.s), before);
      for (const [formation, card] of orders.entries()) {
        assert.equal(card.disabled, size < Q.orders[formation].level);
        if (card.disabled) {
          assert(!card.label.includes("悬赏"));
          continue;
        }
        const branch = new F.World(JSON.parse(before));
        if (formation) assert(Q.choose(branch, "formation", formation));
        assert(card.label.includes(branch.period.toFixed(2) + " 秒"));
        branch.advance(branch.s.time + Math.ceil(branch.period * H.cycle * 5000), true);
        assert.equal(branch.s.quarry.attempts[i], H.cycle);
        assert(card.label.includes("悬赏 " + branch.s.quarry.wins[i] + "/" + H.cycle + " 胜"));
        for (let k = 0; k < 10; k++) {
          const search = D.frame(D.read(branch).latest, k).plan.search;
          if (!search || (search.win && search.at < 7)) continue;
          assert(card.label.includes(search.win ? "开启宝库" : "止于" + R.steps[search.at]));
          break;
        }
      }
    }
  }
});

// Capture public Canvas2D draw operations without a browser. The portable
// browser test separately checks the real pixels and desktop interaction.
function theatre() {
  const fs = require("node:fs"),
    path = require("node:path"),
    vm = require("node:vm");
  const art = [];
  function canvas(width = 1800, height = 720) {
    let alpha = 1;
    const sources = new Set();
    const stack = [],
      commands = [],
      labels = [];
    const observe = (type, args) => {
      for (const n of args)
        if (typeof n === "number" && !Number.isFinite(n)) throw Error("Invalid " + type + " coordinate");
      commands.push(type + args.join(","));
    };
    const c = {
      save() {
        stack.push(alpha);
      },
      restore() {
        if (!stack.length) throw Error("Unmatched restore");
        alpha = stack.pop();
      },
      get globalAlpha() {
        return alpha;
      },
      set globalAlpha(value) {
        assert(value >= 0 && value <= 1);
        alpha = value;
      },
      fillText(label, ...args) {
        labels.push(String(label));
        observe("caption", [label, ...args]);
      },
      drawImage(image, ...args) {
        if (image.src?.includes("/troupe")) {
          const [x, y, w, h, , , dw, dh] = args;
          assert(x >= 0 && y >= 0 && x + w <= image.naturalWidth && y + h <= image.naturalHeight);
          assert(Math.abs(dw / dh - w / h) < 1e-9);
        }
        if (image.src?.endsWith("escorts.webp")) {
          const [left, top, width, height] = args;
          assert.equal(width, 204);
          assert.equal(height, 256);
          assert.equal(left % width, 0);
          assert.equal(top % height, 0);
          assert(
            left >= 0 &&
              top >= 0 &&
              left + width <= image.naturalWidth &&
              top + height <= image.naturalHeight,
          );
        }
        if (image.src && /(?:sentries|quarry)\.png$/.test(image.src)) {
          const [left, top, width, height] = args;
          assert(left >= 0 && top >= 0);
          assert(left + width <= image.naturalWidth && top + height <= image.naturalHeight);
          assert.equal(width, image.naturalWidth / 8);
          assert.equal(height, image.naturalHeight / (image.src.endsWith("quarry.png") ? 8 : 20));
        }
        if (image.src) sources.add(image.src);
        const stamp = image.sources?.size ? [...image.sources].join(",") : image.src;
        observe(stamp || "tile" + image.width, args);
      },
    };
    for (const op of [
      "arc",
      "ellipse",
      "translate",
      "rotate",
      "scale",
      "transform",
      "moveTo",
      "lineTo",
      "roundRect",
      "fillRect",
      "strokeRect",
      "clearRect",
      "quadraticCurveTo",
      "bezierCurveTo",
    ]) {
      c[op] = (...args) => observe(op, args);
    }
    for (const op of ["clip", "stroke", "fill", "strokeText", "beginPath", "closePath"]) c[op] = () => {};
    for (const op of ["createLinearGradient", "createRadialGradient"])
      c[op] = (...args) => {
        observe(op, args);
        return {
          addColorStop(position) {
            assert(position >= 0 && position <= 1);
          },
        };
      };
    return {
      width,
      height,
      dataset: {},
      getContext: () => c,
      sources,
      inspect() {
        assert.equal(stack.length, 0);
        assert.equal(alpha, 1);
        const result = { commands: commands.join("|"), labels: labels.slice() };
        commands.length = labels.length = 0;
        return result;
      },
    };
  }
  class Image {
    set src(value) {
      this.key = value;
      if (value.includes("/troupe")) {
        [this.naturalWidth, this.naturalHeight] = require("../../js/frost/pilgrims").sheets[+value.at(-6)];
      } else if (value.endsWith("escorts.webp")) {
        this.naturalWidth = 3264;
        this.naturalHeight = 3584;
      } else this.naturalHeight = value.endsWith("quarry.png") ? 2720 : 6400;
    }
    get src() {
      return this.key;
    }
    constructor() {
      this.naturalWidth = 3840;
      this.complete = true;
    }
  }
  const context = vm.createContext({
    Frost: F,
    FrostCompany: Q,
    FrostRelics: R,
    FrostQuarry: H,
    FrostPennants: require("../../js/frost/pennants"),
    FrostCadence: require("../../js/frost/cadence"),
    FrostTideworks: require("../../js/frost/tideworks"),
    Image,
    document: {
      getElementById: () => new Image(),
      createElement: () => {
        const element = canvas();
        art.push(element);
        return element;
      },
    },
  });
  for (const name of [
    "seaway",
    "ballads",
    "pilgrims",
    "troupe",
    "story-cast",
    "ballad-art",
    "scenic",
    "sentries",
    "wayside",
    "rescue",
    "pennants-ui",
    "party",
  ]) {
    const file = path.resolve(__dirname, "../../js/frost/" + name + ".js");
    vm.runInContext(fs.readFileSync(file, "utf8"), context, { filename: file });
  }
  const paint = vm.runInContext("Expedition", context);
  return { canvas, paint, art, scenery: vm.runInContext("FrostScenic", context) };
}
test("passing artwork, weather and road reactions seek cleanly with a fixed canvas cache", () => {
  const { canvas, scenery, art } = theatre();
  const stage = canvas();
  const c = stage.getContext("2d");
  const frame = (route, time, motion) => {
    const y = [402, 356, 373, 362][route];
    scenery.roadside(c, route, y, time, -time * 7, motion);
    scenery.air(c, route, time, 29, false, motion, y);
    return stage.inspect().commands;
  };
  const first = [];
  const shots = [];
  for (let i = 0; i < 4; i++) {
    first.push(frame(i, 74.22, 1));
    assert.notEqual(frame(i, 76, 1), first[i], "weather advances");
    assert.equal(frame(i, 17, 0), frame(i, 76, 0), "reduced motion freezes the additions");
    assert.equal(frame(i, 74.22, 1), first[i], "reverse seek restores the chosen gust");
    const impact = (age) => {
      scenery.shock(c, i, 634, 372, age, 0.91, 1);
      return stage.inspect().commands;
    };
    assert.equal(impact(-0.00001), "");
    assert.equal(impact(0.48), "");
    const hit = impact(0.119);
    shots.push(hit);
    assert.ok(hit && hit !== impact(0.228));
    assert.equal(impact(0.119), hit);
  }
  assert.equal(new Set(first).size, 4, "all roads have their own setting");
  assert.equal(new Set(shots).size, 4, "leaves, embers, petals and spray");
  const warmed = art.length;
  for (let i = 0; i < 4; i++) {
    for (let tick = 0; tick < 108; tick++) frame(i, 7.18 * tick, 1);
    assert.equal(frame(i, 74.22, 1), first[i]);
  }
  assert.equal(art.length, warmed, "no new lighting or particle sheets per lap");
});

test("quarry replies fly free of the hit reaction and a broken windup releases nothing", () => {
  const crew = require("../../js/frost/troupe");
  const { canvas, paint } = theatre();
  const board = canvas(), c = board.getContext("2d");
  const move = c.translate;
  let tip, place;
  c.translate = (x, y) => {
    place = { x, y };
    move(x, y);
  };
  c.fill = () => {
    if (c.globalAlpha && (c.fillStyle === "#ce4320" || c.fillStyle === "#3b679c")) tip = place;
  };
  for (const [route, origin, floor] of [[1, 657, 356], [2, 691, 373]]) {
    const s = F.initial(0);
    s.party = 4;
    s.laps = 9;
    s.route = route;
    s.company.formation = 2;
    s.company.trait.fill(0);
    s.quarry.tier[route] = 4;
    const plan = H.fight(s, route);
    assert.deepEqual(plan.hunt.responses.map((a) => [a.parry, a.broken]), [
      [false, false],
      [true, false],
      [false, true],
    ]);
    const take = (p, feedback) => {
      s.tick = Scenic.tick(p);
      tip = null;
      paint(board, s, false, null, feedback);
      return { tip, commands: board.inspect().commands };
    };
    for (const { at, parry, broken } of plan.hunt.responses) {
      const [arm, high] = crew.block(crew.lead(0, 0, 2, 0, parry), parry);
      const end = 506 + plan.orders.offset[0] + arm;
      for (const feedback of [0, 1, 2]) {
        const first = take(at - 0.12, feedback);
        for (const d of [-0.207, -0.157, -0.103, -0.038, 0]) {
          const { tip } = take(at + d, feedback);
          if (broken) {
            assert.equal(tip, null);
            continue;
          }
          // The caster is struck at -0.157. Independent of the slow
          // motion curve, the leading tip must stay on the release path.
          const u = 1 + (Scenic.contact(plan, at + d, feedback) - at) / 0.24;
          assert.ok(tip && Math.abs(tip.x - origin - u * (end - origin)) < 1e-6);
          if (!d) assert.ok(Math.abs(tip.y - floor + high) < 1e-6);
        }
        assert.equal(take(at + 0.15, feedback).tip, null);
        assert.deepEqual(take(at - 0.12, feedback), first, "seeking back restores the attack");
      }
    }
  }
});

test("a pouncing creature releases its hold before the vanguard raises the next attack", () => {
  const { canvas, paint } = theatre();
  const surface = canvas(), c = surface.getContext("2d");
  const draw = c.drawImage;
  let foot;
  c.drawImage = (image, ...args) => {
    if (image.src?.endsWith("/quarry.png")) {
      const frame = args[0] / 480 + ((args[1] / 340) % 2) * 8;
      foot = { x: args[4], y: args[5], frame };
    }
    draw(image, ...args);
  };
  for (const route of [0, 3]) {
    const s = F.initial(0);
    s.party = 4;
    s.laps = 9;
    s.route = route;
    s.company.formation = 2;
    s.quarry.tier[route] = 4;
    const guard = H.fight(s, route).hunt.responses[1];
    assert.ok(guard.parry && !guard.broken);
    let last;
    for (let j = 114; j <= 241; j++) {
      s.tick = Scenic.tick(guard.at + j / 1000);
      foot = null;
      paint(surface, s, false, null, 0);
      surface.inspect();
      assert.ok(foot);
      if (last) assert.ok(Math.hypot(foot.x - last.x, foot.y - last.y) < 1.3, "jerk at " + j);
      last = foot;
    }
    s.company.formation = 1;
    const { hunt } = H.fight(s, route);
    assert.equal(hunt.resolve, 0);
    for (const d of [0.2, 0.38]) {
      s.tick = Scenic.tick(hunt.finish + d);
      paint(surface, s, false, null, 0);
      surface.inspect();
      assert.ok(d === 0.2 ? foot.frame === 12 : foot.frame < 4, "land before walking away");
    }
  }
});

test("ground pressure begins with the actual hit and skips the miniature and reduced views", () => {
  const { canvas, paint, scenery } = theatre();
  const surface = canvas();
  const mini = canvas(480, 165);
  const seen = [];
  const shock = scenery.shock;
  scenery.shock = (c, route, x, y, age, weight, direction) => {
    if (direction > 0) seen.push({ route, x, y, age, weight });
    shock(c, route, x, y, age, weight, direction);
  };
  for (let route = 0; route < 4; route++) {
    const replay = battle(route, 4, 0, "patrol");
    const first = replay.plan.hits[0];
    const draw = (age, feedback, tiny = false) => {
      const board = tiny ? mini : surface;
      const state = { ...replay.state, tick: Scenic.tick(first.at + age) };
      const before = JSON.stringify(state);
      seen.length = 0;
      paint(board, state, tiny, null, feedback, replay);
      assert.equal(JSON.stringify(state), before);
      return board.inspect().commands;
    };
    draw(-0.0001, 2);
    assert.equal(seen.length, 0);
    const firstFlash = draw(0.051, 2);
    assert.equal(seen.length, 1);
    const hit = seen[0];
    assert.equal(hit.route, route);
    assert.ok(Math.abs(hit.age - 0.051) < 1e-9, "the effect clock runs through hit-stop");
    assert.ok(hit.x > 450 && hit.x < 1000 && hit.y > 350 && hit.y < 405 && hit.weight > 0);
    draw(0.051, 0);
    assert.equal(seen.length, 0);
    draw(0.051, 2, true);
    assert.equal(seen.length, 0);
    assert.equal(draw(0.051, 2), firstFlash);
  }
});

test("a toe scrape stays planted between unequal steps on either foot, forward or in retreat", () => {
  const { canvas, scenery } = theatre();
  const stage = canvas();
  const c = stage.getContext("2d");
  const marks = [];
  const ellipse = c.ellipse;
  c.ellipse = (x, y, rx, ry, ...rest) => {
    if (Math.abs(ry - 1.61) < 1e-4) marks.push({ x, y });
    ellipse(x, y, rx, ry, ...rest);
  };
  for (const back of [false, true]) {
    for (const foot of [0, 1]) {
      const start = (back ? 16.4 : 30.41) + 60 * foot;
      let origin;
      for (let step = 1; step < 184; step++) {
        const distance = start + (back ? -step : step) * 0.314;
        const { index, fraction } = scenery.pace(distance);
        const pose = index + fraction;
        const phase = (back ? 10 - pose : pose) / 24;
        marks.length = 0;
        scenery.footfall(c, 0, [4, 0, 21, 0], phase, [-22, -31], 0.84, back);
        stage.inspect();
        const trail = marks.find((p) => p.y > 0 === !!foot);
        assert.ok(trail, "the same boot left a scuff");
        const world = distance + trail.x;
        origin ??= world;
        assert.ok(Math.abs(world - origin) < 1e-7, "mark followed the actor");
      }
    }
  }
});

test("an elite screening seeks every distinct ending with no live receipt, sound or replay corruption", () => {
  const B = require("../../js/frost/ballads");
  const { canvas, paint } = theatre(),
    stage = canvas();
  const s = F.initial(0);
  s.company.wins.fill(5);
  s.company.rank.fill(8);
  s.party = 4;
  s.saga.ship = 1;
  s.saga.flag = 2;
  s.pilot.wins.forEach((a) => a.fill(1));
  s.pilot.marks.forEach((a) => a.fill(7));
  const unexpected = () => assert.fail("a film seek emitted a live battle cue");
  for (let i = 0; i < 4; i++) {
    s.pilot.proa = i;
    const prior = structuredClone(s);
    const endings = new Set();
    for (let f = 0; f < 4; f++) {
      const actors = [f % 2 ? 3 : 0, f % 2 ? 4 : 1, f < 2 ? 5 : 2];
      const chapter = B.chapter(s, i, { formation: f, actors });
      const cast = B.cast(chapter.state, i, chapter.plan);
      for (const t of [0, 2.73, 4.68, 5.96, 6.17, 7.45, 9.21, 11.78, 14.62, 15.77, 17.61, 19, 21.57]) {
        B.sample(chapter, t);
        paint(stage, chapter.state, false, unexpected, f % 3, chapter);
        const frame = stage.inspect();
        assert(frame.commands.includes("ballad" + i + ".webp"));
        assert.equal(stage.dataset.captain, B.books[i].name);
        assert.equal(stage.dataset.beacon, cast.call.skill);
        assert.equal(stage.dataset.pairs, cast.pairs.map((q) => q.name).join(" "));
        assert(!frame.labels.some((x) => /已满|\+\d+|击破|自动战斗/.test(x)));
      }
      B.sample(chapter, 22);
      paint(stage, chapter.state, false, unexpected, 1, chapter);
      const final = stage.inspect();
      assert(!endings.has(final.commands));
      endings.add(final.commands);
      B.sample(chapter, 7.41);
      paint(stage, chapter.state, false, unexpected, 1, chapter);
      stage.inspect();
      B.sample(chapter, 22);
      paint(stage, chapter.state, false, unexpected, 1, chapter);
      assert.deepEqual(stage.inspect(), final);
      assert.deepEqual(s, prior);
    }
  }
});

test("the mini theatre invalidates paused pixels for a new deck light or fitted head and stays quiet on repeat", () => {
  const { canvas, paint } = theatre(),
    stage = canvas(480, 165);
  const s = F.initial(0);
  s.paused = true;
  s.laps = 4;
  s.company.wins.fill(4);
  s.party = 4;
  s.tide.sailing = true;
  s.saga.ship = 1;
  s.company.active = [3, 4, 2];
  s.company.rank.fill(8);
  s.tick = 0.54;
  for (const mutate of [
    () => {},
    () => (s.pilot.wins[0][0] = 1),
    () => (s.saga.flag = 1),
    () => (s.pilot.proa = 1),
    () => (s.pilot.marks[0][0] = 7),
    () => (s.pilot.proa = 3),
    () => s.company.trait.fill(1),
  ]) {
    mutate();
    paint(stage, s, true);
    assert(stage.inspect().commands.includes("ballad3.webp"));
    paint(stage, s, true);
    assert.equal(stage.inspect().commands, "");
  }
});

test("the actual scene graph seeks without changing a battle, replaying a cue or accumulating particle state", () => {
  const { canvas, paint, art } = theatre();
  const stage = canvas();
  const mini = canvas(480, 165);
  for (let i = 0; i < 4; i++) {
    const { state, plan } = battle(i, 4, i, i % 2 ? "hunt" : "search", i + 1);
    state.company.banner = i;
    state.company.pennants[i] = i + 1;
    const target = plan.hits[0].at;
    const first = Scenic.tick(target - 0.02);
    const second = Scenic.tick(target + 0.01);
    const sounds = [];
    const cue = (id) => sounds.push(id);
    state.tick = first;
    paint(stage, state, false, cue);
    stage.inspect();
    state.tick = second;
    const before = JSON.stringify(state);
    paint(stage, state, false, cue);
    const snap = stage.inspect();
    assert.equal(stage.dataset.banner, String(i));
    assert.equal(stage.dataset.route, String(i));
    assert.deepEqual(sounds, [plan.hits[0].id]);
    paint(mini, state, true);
    assert(mini.inspect().commands.length > 100);
    paint(stage, state, false, cue);
    assert(snap.commands === stage.inspect().commands);
    assert.equal(JSON.stringify(state), before);
    assert.equal(sounds.length, 1);
    state.tick = 0.9999;
    paint(stage, state, false, null, 2);
    stage.inspect();
    state.tick = second;
    paint(stage, state, false, cue);
    assert(stage.inspect().commands === snap.commands);
    assert.equal(sounds.length, 1);
    state.company.banner = -1;
    paint(stage, state, false, null);
    assert(stage.inspect().commands !== snap.commands);
  }
  assert(art.length < 60, "offscreen stamps are shared across the active and mini canvases");
});
test("a simulated bounty clears on screen without an award label, sound cue or extra cargo", () => {
  const { canvas, paint } = theatre();
  const g = new F.World(F.initial(0));
  g.recruit();
  H.sign(g, 3, 1);
  R.configure(g, 3, 1, [0, 1, 0]);
  g.advance(Math.ceil(g.period * 10000), true);
  const actual = D.frame(D.read(g).latest, 9);
  const trial = Reprise.alternative(actual);
  const stage = canvas();
  const before = JSON.stringify(g.s);
  const movie = { trial: true, plan: trial.plan };
  const sounds = [];
  const impact = Scenic.tick(trial.plan.hits[0].at);
  for (const tick of [impact - 0.008, impact + 0.008, 0.985])
    paint(stage, { ...trial.state, tick }, false, (id) => sounds.push(id), 1, movie);
  assert.deepEqual(sounds, []);
  const labels = stage.inspect().labels.join(" ");
  assert.match(labels, /战术试演/);
  assert.doesNotMatch(labels, /悬赏达成|螯甲 \+/);
  assert.equal(JSON.stringify(g.s), before);
});
test("live and replay reward captions cap ordinary, marine, bounty and relic pickups at the same amount", () => {
  const { canvas, paint } = theatre();
  const cap = 999999999;
  for (const [route, kind, title] of [
    [3, "captain", "潮珠"],
    [0, "hunt", "棘牙"],
    [3, "search", "流时砂"],
    [1, "hall", "焰钢"],
  ]) {
    for (const space of [0, 1]) {
      const g = new F.World(F.initial(0));
      const { s } = g;
      g.setRoute(route);
      s.party = 4;
      s.tide.glass =
        s.company.loot[route] =
        s.quarry.marks[route] =
        s.relics.sites[route].shards =
          cap - space;
      if (kind === "search" || kind === "hall") {
        const site = s.relics.sites[route];
        site.running = true;
        site.at = kind === "search" ? 7 : 0;
      } else {
        s.laps = 4;
        if (kind === "hunt") s.quarry.tier[route] = 1;
      }
      const live = canvas();
      paint(live, { ...s, tick: 0.97 });
      const labels = live.inspect().labels.join(" ");
      assert.equal(g.advance(Math.ceil(g.period * 1000), true), 1);
      const row = D.frame(D.read(g).latest, 0);
      const replay = canvas();
      paint(replay, { ...row.state, tick: 0.97 }, false, null, 1, row);
      const again = replay.inspect().labels.join(" ");
      for (const words of [labels, again]) {
        if (space) assert(words.includes(title + " +1"), words);
        else assert(words.includes("已满"), words);
        if (kind === "captain") assert(words.includes(space ? "潮晶 +1" : "潮晶已满"), words);
      }
      assert.equal(g.s.offline.spoils[route], space);
      if (kind === "hunt") assert.equal(g.s.offline.marks[route], space);
      if (kind === "search") assert.equal(g.s.offline.shards[route], space);
    }
  }
});
test("paused and reduced views keep their last pixels until a route, reward, scale or setting changes", () => {
  const { canvas, paint } = theatre();
  for (const mini of [false, true]) {
    const c = mini ? canvas(480, 165) : canvas();
    const s = F.initial(0);
    s.paused = true;
    s.tick = 0.4;
    paint(c, s, mini);
    assert(c.inspect().commands.length > 100);
    paint(c, s, mini);
    assert.equal(c.inspect().commands.length, 0);
    s.company.loot[0]++;
    paint(c, s, mini);
    assert(c.inspect().commands.length > 100);
    paint(c, s, mini, null, 2);
    assert(c.inspect().commands.length > 100);
    s.paused = false;
    paint(c, s, mini, null, 2);
    assert(c.inspect().commands.length > 100);
  }
});

test("every reversible border redraws the rested preview and miniature, without replaying an unlock", () => {
  const { canvas, paint } = theatre(),
    s = F.initial(0);
  s.company.pennants.fill(5);
  s.company.weave = { pairs: 63, ties: [0, 0, 0, 0] };
  s.paused = true;
  s.tick = 0.354;
  for (const mini of [false, true]) {
    const frame = mini ? canvas(480, 165) : canvas();
    for (let i = 0; i < 4; i++) {
      s.company.banner = i;
      s.company.weave.ties[i] = 0;
      paint(frame, s, mini);
      const plain = frame.inspect().commands;
      for (let j = 0; j < 4; j++) {
        if (i === j) continue;
        for (let n = 1; n <= 4; n++) {
          const code = Q.tie(j, n);
          s.company.weave.ties[i] = code;
          paint(frame, s, mini);
          assert.equal(frame.dataset.weave, String(code));
          assert.notEqual(frame.inspect().commands, plain);
          paint(frame, s, mini);
          assert.equal(frame.inspect().commands, "");
        }
      }
      s.company.weave.ties[i] = 0;
      paint(frame, s, mini);
      assert.equal(frame.inspect().commands, plain);
    }
  }
  s.paused = false;
  const g = new F.World(s);
  const live = canvas();
  const announced = (mini = false, replay = null) => {
    paint(live, s, mini, null, 1, replay);
    return live.inspect().labels.some((line) => line.includes("见闻已解锁"));
  };
  assert(!announced());
  assert.equal(g.advance(Math.ceil(g.period * 5000)), 5);
  assert(announced());
  assert(!announced(true));
  assert(!announced(false, D.frame(D.read(g).latest, 0)));
  assert.equal(g.advance(g.s.time + Math.ceil(g.period * 1000)), 1);
  assert(!announced());
});

test("ordinary rescue choices affect both canvases and refresh a resting shot exactly once", () => {
  const B = require("../../js/frost/ballads"),
    W = require("../../js/frost/wayside");
  const { canvas, paint } = theatre();
  const g = new F.World(F.initial(0)),
    s = g.s;
  const stage = canvas(),
    mini = canvas();
  s.laps = 17;
  s.party = 4;
  s.company.rank.fill(4);
  s.paused = true;
  const quiet = () => assert.fail("resting choices must not replay live contact sounds");
  for (let i = 0; i < 4; i++) {
    g.setRoute(i);
    for (const drill of [1, 2, 0]) {
      assert(W.change(s, drill));
      const plan = Q.encounter(s, i),
        event = W.arrange(s, i, plan, B.cast(s, i, plan));
      s.tick = Scenic.tick(event.at - 0.84);
      const before = JSON.stringify(s);
      for (const c of [stage, mini]) {
        const view = () => paint(c, s, c === mini, quiet);
        view();
        const drawn = c.inspect();
        if (i === 0)
          assert(
            drawn.commands.includes("assets/frost/path.png"),
            "walking bridge backdrop is independent from the launch panorama",
          );
        const boxes = drawn.commands.split("|").filter((op) => op.startsWith("assets/frost/escorts.webp"));
        assert.equal(boxes.length, c === mini ? 2 : 3);
        assert.equal(c.dataset.incident, event.title);
        assert.equal(c.dataset.interceptor, String(event.main.id));
        assert.equal(c.dataset.rescue, String(event.mode));
        assert.equal(
          drawn.labels.some((label) => label.includes(event.title)),
          c === stage,
        );
        view();
        assert.equal(c.inspect().commands, "");
      }
      assert.equal(JSON.stringify(s), before);
    }
  }
  s.laps = 19;
  paint(stage, s, false, quiet);
  assert.equal(stage.dataset.rescue, "0");
  assert(!stage.inspect().commands.includes("escorts.webp"));
});

test("captain signals hold their pose across late orders, seeks and both resting canvases", () => {
  const P = require("../../js/frost/pennants");
  const { canvas, paint } = theatre();
  const quiet = () => assert.fail("a resting or archived signal cannot create a contact");
  for (const mini of [false, true]) for (const id of [0, 1, 2]) {
    const s = F.initial(0), stage = canvas();
    s.laps = 4 + 5 * id;
    s.party = 4;
    s.paused = true;
    s.tick = 0.145;
    const plan = H.fight(s, 0);
    const draw = (film = null) => {
      const before = JSON.stringify(s);
      paint(stage, s, mini, quiet, id, film);
      assert.equal(JSON.stringify(s), before);
      return stage.inspect();
    };
    const old = draw();
    assert.equal(stage.dataset.pennant, "-1");
    assert(P.choose(s, id, true));
    const order = P.encounter(s, 0, plan);
    assert.notEqual(draw().commands, old.commands);
    assert.equal(stage.dataset.pennant, String(id));
    assert.equal(draw().commands, "");
    s.tick = Scenic.tick(order.at + 0.08);
    const impact = draw();
    assert(impact.commands);
    assert.equal(impact.labels.some((line) => line.startsWith(P.names[id] + " · ")), !mini);
    assert(P.choose(s, (id + 1) % 3, true));
    assert.equal(draw().commands, "", "a later order belongs to the following captain");
    s.tick = Scenic.tick(order.finish + 0.1);
    const end = draw();
    assert.equal(end.labels.some((line) => line.includes("帆布 +1")), !mini);
    s.tick = Scenic.tick(order.at + 0.08);
    assert.deepEqual(draw(), impact);
    draw({ trial: true, plan });
    assert.equal(stage.dataset.pennant, "-1");
    assert.deepEqual(draw(), impact);
  }
});

test("a barracks seal travels with the original squad to rest frames, miniatures and archived field films", () => {
  const { canvas, paint } = theatre(),
    s = F.initial(0),
    g = new F.World(s);
  s.company.banner = 0;
  s.company.pennants.fill(3);
  s.party = 4;
  const table = [0, 1, 2, 3, 2];
  s.buildings.push({ site: 9, type: 6, turn: 0, skin: 1, style: 1, level: 2, joinery: table });
  assert.equal(g.advance(Math.ceil(5000 * g.period)), 5);
  const archive = D.frame(D.read(g).latest, 0);
  assert.equal(archive.state.badge, 11);
  s.paused = true;
  const quiet = () => assert.fail("a seal change made a combat sound");
  for (const miniature of [false, true]) {
    const plate = miniature ? canvas(480, 165) : canvas();
    const drawings = new Set();
    for (const id of [0, 1, 2, 3]) {
      table[3] = id;
      const before = structuredClone(s);
      paint(plate, s, miniature, quiet);
      assert.equal(plate.dataset.badge, String(id ? id + 8 : 0));
      drawings.add(plate.inspect().commands);
      paint(plate, s, miniature, quiet);
      assert.equal(plate.inspect().commands, "");
      assert.deepEqual(s, before);
    }
    assert.equal(drawings.size, 4);
    table[3] = 1;
    paint(plate, { ...archive.state, tick: 0.121 }, miniature, quiet, 1, archive);
    assert.equal(plate.dataset.badge, "11");
  }
});

test("the watch moves in on a whole formation and keeps the deck, exit and fixed ledgers in frame", () => {
  let cases = 0;
  for (const type of ["patrol", "captain", "hunt", "search"])
    for (const [i, y] of [402, 356, 373, 362].entries())
      for (const group of [1, 4]) {
        const { plan } = battle(i, group, i % 4, type, group - 1);
        assert.equal(Scenic.watch(plan, i, y, 0.211, 0), null, "reduced motion");
        assert.equal(Scenic.watch(plan, i, y, 0, 1), null, "arrival");
        assert.equal(Scenic.watch(plan, i, y, 1, 1), null, "exit");
        const fresh = JSON.stringify(plan);
        let prev = 1;
        for (let j = 0; j <= 512; j++) {
          const k = j / 512,
            lens = Scenic.watch(plan, i, y, k, 1);
          if (i === 3 || plan.search) assert.equal(lens, null, "full-frame ledger or sail");
          const { scale, dx, dy } = lens || { scale: 1, dx: 0, dy: 0 };
          assert(Math.abs(scale - prev) < 0.019, "zoom jump " + [j, k, scale, prev]);
          prev = scale;
          assert(dx <= 0 && dx + 1200 * scale >= 1199.999);
          assert(dy <= 53 && dy + 480 * scale >= 465);
          const sole = dy + scale * y;
          assert(sole >= 356 && sole <= 415.01);
          if (k > 0.24 && k < 0.9 && i !== 3 && !plan.search) {
            assert(scale > 1.1);
            const lead = 540 + plan.orders.offset[0] - (plan.hunt ? 34 : 0);
            for (let n = 0; n < plan.actors.length; n++)
              assert(
                dx + scale * (lead + (n ? plan.orders.offset[n] : 0)) > 69,
                "left the rear caster behind",
              );
            assert(dx + scale * (plan.hunt ? 734 : 775) < 942, "right guard clipped");
          }
          cases++;
        }
        assert.equal(fresh, JSON.stringify(plan));
      }
  assert.equal(cases, 16416);
});

test("expanded tracking holds the same formation, attack timing and full stage coverage", () => {
  let sweeps = 0;
  for (const type of ["patrol", "captain", "hunt", "search"])
    for (const [route, y] of [402, 356, 373, 362].entries())
      for (const level of [1, 2, 4])
        for (const form of [0, 1, 2, 3]) {
          const { plan } = battle(route, level, form, type, form + 1);
          const before = JSON.stringify(plan);
          const lens = (k, feedback = 1) =>
            Scenic.tracking(
              plan,
              route,
              y,
              k,
              feedback,
              type === "patrol" ? { at: 1.534, cover: form % 2 === 0 } : null,
            );
          const still = lens(0, 0);
          const exit = lens(1);
          assert.equal(exit.scale, 1);
          assert.equal(lens(0).scale, 1);
          let prev = 1;
          for (let j = 0; j <= 512; j++) {
            const k = j / 512;
            const { scale, dx, dy } = lens(k);
            assert.deepEqual(lens(k, 0), still);
            assert(Math.abs(prev - scale) < 0.018, "motion step");
            prev = scale;
            assert(dx <= 1e-8 && scale * 1200 + dx >= 1199.999, "horizontal seam");
            assert(dy <= 1e-8 && scale * 480 + dy >= 479.999, "sky or floor seam");
            const floor = dy + y * scale;
            assert(floor >= 355.99 && floor < 405);
            if (k > 0.264 && k < 0.86) {
              assert(scale > 1.1);
              const lead = 540 + plan.orders.offset[0] - (plan.hunt ? 34 : plan.search ? 17 : 0);
              for (const n of plan.actors.keys())
                assert(dx + scale * (lead + (n ? plan.orders.offset[n] : 0)) > 72, "dropped the last rank");
              assert(dx + scale * (plan.hunt ? 734 : 775) < 953, "cut through the shield");
            }
            sweeps++;
          }
          assert.equal(JSON.stringify(plan), before);
        }
  assert.equal(sweeps, 98496);
});
