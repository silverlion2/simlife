"use strict";
// A timed flight over the expedition. No town, inventory, random stream,
// real-time clock or renderer is consulted here. Coordinates are screen
// pixels on a 1600 by 720 stage. Positive y is down.
const FrostAirmail = (() => {
  const { max, min, abs, sin, ceil, sqrt } = Math;
  const hz = 120,
    dt = 1 / hz,
    home = 300,
    sky = 95,
    ground = 625;
  const cooldown = 1.52,
    pounce = 0.62,
    grace = 0.18;
  const warning = 0.74,
    flight = 0.76,
    muzzle = 1510;
  const clamp = (x, a, b) => max(a, min(b, x));
  const smooth = (x) => {
    const t = clamp(x, 0, 1);
    return t * t * (3 - 2 * t);
  };
  const routes = Object.freeze(
    [
      { name: "松影河谷", duration: 38, speed: 376 },
      { name: "焰铜矿桥", duration: 45, speed: 412 },
      { name: "月沉海门", duration: 52, speed: 452 },
    ].map((r) => Object.freeze(r))
  );

  // Each cue gives the second of passage at x=300 and its height.
  // The three groups of gates on each course each carry one urgent letter.
  const charts = [
    {
      // The long first climb teaches release and glide. Lone birds
      // precede the first bolt; the last letter repairs a late mistake.
      gates: [
        [2, 360],
        [3.7, 264],
        [5.1, 199],
        [6.7, 304],
        [8.1, 438],
        [9.4, 530, 1],
        [11.1, 470],
        [12.45, 403],
        [13.9, 339],
        [15.35, 199],
        [16.7, 161],
        [18.25, 251],
        [19.6, 365, 1],
        [21.1, 476],
        [22.5, 563],
        [23.9, 492],
        [25.4, 350],
        [26.7, 254],
        [28.1, 317],
        [29.45, 421],
        [30.9, 518],
        [32.4, 448, 1],
        [33.8, 304],
        [35.15, 245],
        [36.8, 360],
      ],
      crows: [
        [6.22, 285],
        [13.4, 351],
        [18, 238],
        [23.4, 495],
        [33.35, 321],
      ],
      bolts: [[27.68, 311]],
      extraCrows: [
        [10.65, 472],
        [25, 363],
        [31.5, 468],
      ],
      extraBolts: [
        [15, 224],
        [21.9, 550],
        [35.9, 335],
      ],
    },
    {
      // Climb over a bridge, drop below the next truss. The sentries
      // cover approach lanes rather than sitting inside the hoops.
      gates: [
        [1.65, 366],
        [3.16, 468],
        [4.4, 553],
        [5.66, 427],
        [6.95, 255],
        [8.28, 171],
        [9.6, 247],
        [10.86, 425, 1],
        [12.25, 522],
        [13.8, 398],
        [15, 245],
        [16.18, 169],
        [17.44, 284],
        [18.73, 438],
        [19.96, 531],
        [21.4, 488],
        [22.78, 338, 1],
        [24, 195],
        [25.42, 262],
        [26.86, 416],
        [28.12, 523],
        [29.41, 478],
        [30.78, 319],
        [32.05, 163],
        [33.45, 257],
        [34.8, 466],
        [36.1, 556, 1],
        [37.43, 476],
        [38.8, 309],
        [40.11, 186],
        [41.67, 274],
        [43.3, 366],
      ],
      crows: [
        [4.05, 536],
        [9.2, 231],
        [13.55, 416],
        [18.35, 423],
        [23.65, 221],
        [30.52, 313],
        [36, 530],
        [41.3, 259],
      ],
      bolts: [
        [6.55, 281],
        [15.88, 187],
        [20.95, 485],
        [27.8, 486],
        [32.92, 220],
        [38.54, 336],
      ],
      extraCrows: [
        [7.96, 179],
        [16.98, 246],
        [25.08, 258],
        [34.7, 435],
        [39.95, 190],
      ],
      extraBolts: [
        [5.1, 476],
        [11.93, 509],
        [21.9, 365],
        [29.2, 470],
      ],
    },
    {
      // Paired attacks turn the shortened recovery on a successful
      // pounce into a choice: counter twice or change flight level.
      gates: [
        [1.8, 359],
        [3.2, 239],
        [4.45, 158],
        [5.7, 341],
        [6.95, 537],
        [8.2, 474],
        [9.45, 297],
        [10.7, 178, 1],
        [11.95, 289],
        [13.2, 514],
        [14.45, 555],
        [15.72, 403],
        [16.94, 218],
        [18.19, 166],
        [19.46, 339],
        [20.7, 530],
        [21.96, 414],
        [23.21, 225],
        [24.48, 160],
        [25.7, 259],
        [26.95, 448, 1],
        [28.22, 556],
        [29.47, 418],
        [30.71, 228],
        [31.96, 165],
        [33.22, 348],
        [34.45, 514],
        [35.71, 455],
        [36.96, 307],
        [38.2, 181],
        [39.46, 291],
        [40.73, 483],
        [41.94, 531, 1],
        [43.2, 367],
        [44.46, 196],
        [45.71, 170],
        [46.96, 316],
        [48.2, 515],
        [49.45, 450],
        [50.7, 354],
      ],
      crows: [
        [4.1, 174],
        [8.05, 470],
        [10.4, 178],
        [14.12, 547],
        [16.59, 238],
        [20.35, 503],
        [25.46, 251],
        [29.11, 441],
        [34.12, 484],
        [37.93, 197],
        [41.66, 518],
        [44.15, 231],
        [47.92, 480],
      ],
      bolts: [
        [6.57, 514],
        [12.94, 465],
        [17.84, 165],
        [22.77, 262],
        [27.94, 540],
        [31.6, 193],
        [35.35, 482],
        [40.47, 457],
        [46.68, 301],
        [50.3, 372],
      ],
      extraCrows: [
        [5.35, 333],
        [15.4, 430],
        [26.58, 410],
        [39.13, 274],
      ],
      extraBolts: [
        [9.18, 330],
        [21.61, 452],
        [32.87, 320],
        [45.42, 181],
      ],
    },
  ];

  function emit(a, type, o = a.bird, value = 0) {
    a.events.push({
      type,
      time: a.time,
      x: o.x,
      y: o.y,
      id: o.id ?? -1,
      kind: o.kind || "",
      value,
      repair: o.repair || 0,
      combo: a.combo,
    });
  }

  // A bird commits to its target height before contact. Keep the last
  // straight section readable even if the player approaches from below.
  function place(a, o) {
    const eta = (o.eta = o.at - a.time);
    const oldY = o.y;
    o.open =
      !o.done &&
      (o.kind === "crow" ? eta >= 0.2 && eta <= 0.6 : o.kind === "bolt" && eta >= 0.12 && eta <= 0.45);
    if (o.kind === "bolt") {
      const fired = eta <= flight + 1e-9;
      if (a.hp && !o.visible && !o.fired && eta <= flight + warning + 1e-9) emit(a, "warn", o);
      if (a.hp && !o.fired && fired) emit(a, "fire", o);
      o.fired = fired;
      o.tell = clamp((flight + warning - eta) / warning, 0, 1);
      o.vx = fired ? (home - muzzle) / flight : 0;
      o.x = fired ? home - o.vx * eta : muzzle;
      o.visible = eta <= flight + warning + 1e-9 && o.x > -135 && o.done !== "block" && o.done !== "hurt";
    } else if (o.done === "strike") {
      const t = a.time - o.when;
      o.x = o.fromX + t * (157 - 354 * t);
      o.y = o.fromY + t * (1072 * t - 152);
      o.vx = 157 - 708 * t;
      o.vy = 2144 * t - 152;
      o.visible = o.y < 850 && o.x > -135;
    } else {
      const crow = o.kind === "crow";
      o.vx = -a.speed - (crow ? 132 : 0);
      o.x = home - eta * o.vx;
      o.visible = o.x >= -135 && o.x <= 1735 && o.done !== "ring" && o.done !== "mail";
      if (crow) {
        const drop = (o.target < 360 ? 1 : -1) * (113 + 19 * (o.id % 3));
        o.y = o.target + smooth((eta - 0.22) / 1.02) * (drop + 14 * sin(o.id + eta * 5.3));
        o.vy = a.time ? (o.y - oldY) * hz : 0;
        o.tell = o.done ? 0 : smooth((0.98 - eta) / 0.62);
      }
    }
  }

  function create(zone, hard = false) {
    if (!Number.isInteger(zone) || zone < 0 || zone >= charts.length || typeof hard !== "boolean")
      return null;
    const chart = charts[zone],
      { duration, speed } = routes[zone];
    const maxHp = (zone === 2 ? 4 : 5) - Number(hard);
    const objects = [];
    function add(kind, list, r) {
      for (const [at, y, mail] of list) {
        const target = hard ? 720 - y : y;
        objects.push({
          kind,
          at,
          target,
          mail: !!mail,
          r,
          id: 0,
          eta: at,
          x: muzzle,
          y: target,
          vx: 0,
          vy: 0,
          visible: false,
          fired: false,
          done: "",
          when: -1,
          fromX: 0,
          fromY: 0,
          repair: 0,
          perfect: false,
          tell: 0,
          open: false,
        });
      }
    }
    add("ring", chart.gates, 76);
    add("crow", chart.crows, 30);
    add("bolt", chart.bolts, 9);
    if (hard) {
      add("crow", chart.extraCrows, 30);
      add("bolt", chart.extraBolts, 9);
    }
    objects.sort((p, q) => p.at - q.at);
    const total = chart.gates.length,
      foes = chart.crows.length + (hard ? chart.extraCrows.length : 0);
    const threats = objects.length - total;
    const a = {
      zone,
      hard,
      duration,
      speed: speed + (hard ? 54 : 0),
      objects,
      time: 0,
      distance: 0,
      progress: 0,
      end: "",
      reason: "",
      frame: 0,
      carry: 0,
      buffer: 0,
      maxHp,
      hp: maxHp,
      hits: 0,
      events: [],
      bird: { x: home, y: 360, r: 27, vy: 0, tilt: 0, attack: -1, active: false, cool: 0, hurt: 0, inv: 0 },
      rings: 0,
      total,
      letters: 0,
      crows: 0,
      foes,
      blocks: 0,
      bolts: threats - foes,
      required: ceil(total * (hard ? 0.58 : 0.5)),
      silver: ceil(total * (hard ? 0.72 : 0.64)),
      gold: ceil(total * (hard ? 0.9 : 0.84)),
      defend: ceil(threats * (hard ? 0.6 : 0.45)),
      score: 0,
      combo: 0,
      best: 0,
      stars: 0,
    };
    objects.forEach((o, i) => {
      o.id = i;
      place(a, o);
    });
    return a;
  }

  function steer(a, axis, aim) {
    const b = a.bird;
    b.cool = max(0, b.cool - dt);
    b.hurt = max(0, b.hurt - dt);
    b.inv = max(0, b.inv - dt);
    if (b.attack >= 0) {
      b.attack += dt / pounce;
      if (b.attack >= 1) b.attack = -1;
    }
    if (a.buffer > 0 && b.attack < 0 && b.cool <= 1e-8 && b.hurt <= 0.12) {
      a.buffer = 0;
      b.cool = cooldown;
      b.attack = 0;
      emit(a, "pounce");
    }
    a.buffer = max(0, a.buffer - dt);
    const t = b.attack;
    b.active = t >= 0.09 && t < 0.68;
    // Compress, lunge, then let the field take back the reach. Recovery
    // never scrolls faster than the gates, so each crossing is unique.
    b.x = home - 7 * smooth(t / 0.1) + 74 * smooth((t - 0.1) / 0.27) - 67 * smooth((t - 0.37) / 0.63);

    // Downstrokes accelerate; releasing a key glides to a stop. A cursor
    // requests a height, never a position jump. Braking distance caps the
    // last approach to the banks with either control scheme.
    const force = 2550;
    const up = min(454, sqrt(2 * force * (b.y - sky)));
    const down = min(501, sqrt(2 * force * (ground - b.y)));
    const cursor = !axis && Number.isFinite(aim);
    const desired = cursor
      ? (clamp(aim, sky, ground) - b.y) * 7.3 - b.vy * 0.24
      : axis * (axis > 0 ? 501 : 454);
    const response = axis ? 11 : 16;
    const dv = (clamp(desired, -up, down) - b.vy) * response;
    const next = b.vy + dt * clamp(dv, -force, force) * (1 - (0.68 * b.hurt) / 0.3);
    b.y = clamp(b.y + dt * (b.vy + next) * 0.5, sky, ground);
    b.vy = b.y === sky || b.y === ground || abs(next) < 0.001 ? 0 : next;
    b.tilt += (Math.atan2(b.vy, 682) - b.tilt) * 12 * dt;
  }

  // Sweep in relative coordinates. The bolt can move fourteen pixels
  // within one fixed step and the falcon can be coming the other way.
  function sweep(x, y, X, Y, rx, ry) {
    const u = x / rx,
      v = y / ry,
      dx = (X - x) / rx,
      dy = (Y - y) / ry;
    const t = clamp(-(u * dx + v * dy) / (dx * dx + dy * dy || 1), 0, 1);
    return (u + t * dx) ** 2 + (v + t * dy) ** 2 <= 1;
  }
  function award(a, o, base) {
    a.combo++;
    a.best = max(a.best, a.combo);
    const value = base + 5 * min(a.combo - 1, 10);
    a.score += value;
    emit(a, o.done, o, value);
  }
  function settle(a, o, x, y) {
    const b = a.bird;
    const X = o.x - b.x,
      Y = o.y - b.y;
    if (o.kind === "ring") {
      if (X > 0) return;
      // Timing is the transit of the chest, not the tip of a wing.
      // A late correction can still touch the trailing cloth.
      const y0 = x > 0 ? y + ((Y - y) * x) / (x - X) : y;
      if (abs(y0) <= o.r || (X >= -42 && abs(Y) <= o.r)) {
        o.done = o.mail ? "mail" : "ring";
        o.visible = false;
        o.repair = Number(o.mail && a.hp < a.maxHp);
        o.perfect = x > 0 && abs(y0) <= 22;
        a.rings++;
        if (o.mail) a.letters++;
        a.hp += o.repair;
        award(a, o, (o.mail ? 350 : 100) + (o.perfect ? 25 : 0));
      } else if (X < -42) {
        o.done = "miss";
        a.combo = 0;
        emit(a, o.done, o);
      }
    } else if (X < 142) {
      const shot = o.kind === "bolt";
      const r = b.r + o.r;
      if (b.active && sweep(x - 19, y, X - 19, Y, 96, shot ? 78 : 93)) {
        o.done = shot ? "block" : "strike";
        if (shot) {
          a.blocks++;
          o.visible = false;
        } else a.crows++;
        b.cool = min(b.cool, max(0.38, (1 - b.attack) * pounce));
        award(a, o, shot ? 160 : 180);
      } else if (!b.inv && sweep(x, y, X, Y, r, r)) {
        o.done = "hurt";
        if (shot) o.visible = false;
        b.hurt = 0.3;
        b.inv = 1.12;
        b.vy = b.vy * 0.28 + (Y > 0 || (!Y && b.y > 360) ? -218 : 218);
        a.combo = 0;
        a.hp--;
        a.hits++;
        emit(a, o.done, o);
      } else if (X < -r - 29) o.done = "dodge";
    }
    if (o.done) {
      // A scrubbed replay can reconstruct particles at the original
      // contact point, even after the collider has left the stage.
      o.fromX = o.x;
      o.fromY = o.y;
      o.when = a.time;
      o.open = false;
      o.tell = 0;
    }
  }

  function finish(a) {
    a.reason = !a.hp ? "hurt" : a.rings < a.required ? "short" : "";
    a.end = a.reason ? "lost" : "win";
    if (!a.reason) {
      a.stars = 1;
      if (a.rings >= a.silver && a.letters >= 2) a.stars = 2;
      if (a.rings >= a.gold && a.letters === 3 && a.crows + a.blocks >= a.defend) a.stars = 3;
    }
    a.carry = a.buffer = 0;
    emit(a, a.end);
  }
  function tick(a, axis, aim) {
    a.time = ++a.frame / hz;
    a.distance = a.time * a.speed;
    a.progress = a.time / a.duration;
    const { x, y } = a.bird;
    steer(a, axis, aim);
    for (const o of a.objects) {
      const dx = o.x - x,
        dy = o.y - y;
      place(a, o);
      if (a.hp && !o.done) settle(a, o, dx, dy);
    }
    if (!a.hp || a.time >= a.duration) finish(a);
  }
  /** @param {{axis?:number, aim?:number|null, strike?:boolean}} [input] */
  function step(a, seconds, input = {}) {
    if (!a || a.end || !(seconds > 0) || !Number.isFinite(seconds)) return;
    const axis = Number.isFinite(input.axis) ? clamp(input.axis, -1, 1) : 0;
    // Preserve a key edge even on a 240 Hz frame with no whole tick.
    if (input.strike === true) a.buffer = grace;
    a.carry += min(seconds, a.duration) * hz;
    while (!a.end && a.carry >= 1 - 1e-8) {
      a.carry = max(0, a.carry - 1);
      tick(a, axis, input.aim);
    }
  }
  return { hz, routes, cooldown, create, step };
})();
if (typeof module !== "undefined") module.exports = FrostAirmail;
