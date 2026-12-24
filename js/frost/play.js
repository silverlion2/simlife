"use strict";
(async () => {
  const $ = (q) => document.querySelector(q);
  const {
    resources,
    plans,
    jobs,
    zones,
    skills,
    plots,
    tiers,
    relics,
    slots,
    gearName,
    statText,
    power,
    clamp,
  } = Frost;
  const codex = FrostCodex.state(),
    guild = FrostGuild.state(),
    wall = FrostDefense.state(),
    trade = FrostCharter.state(),
    lantern = FrostLantern.state(),
    camp = FrostCamp.state(),
    bounties = FrostBounties.state(),
    relicUI = FrostReliquary.state(),
    school = FrostSchool.state(),
    D = FrostFencing,
    channel = FrostChannel,
    street = FrostPromenade;
  const chronicle = FrostChronicle.state(),
    V = FrostVoyage,
    T = FrostTrail;
  const showcase = document.getElementById("showcaseProfile");
  const PC = FrostPC,
    pcKey = showcase ? "frost.showcase.pc.v1" : "frost.pc.v1";
  let pc = PC.fresh(),
    request = -1,
    mouse = null,
    frameCount = 0,
    frameStart = 0;
  try {
    pc = PC.read(localStorage.getItem(pcKey));
  } catch {}
  const hot = (i) => PC.hot(pc, i);
  const key = showcase ? "simlife.frost.showcase.v1" : "simlife.frost.v1";
  const vault = frostVault(Frost, key, !!showcase);
  let pending = null;
  function newCampaign(now) {
    if (!showcase) return Frost.initial(now);
    const profile = Frost.load(showcase.textContent, now);
    profile.time = now;
    return profile;
  }
  const icon = (i) =>
    `<i class="art" style="--x:${((i % 4) * 100) / 3}%;--y:${(Math.floor(i / 4) * 100) / 3}%"></i>`;
  const btn = (act, label, cls = "", disabled = false) =>
    `<button data-act="${act}" class="${cls}" ${disabled ? "disabled" : ""}>${label}</button>`;
  const resource = (i) =>
    `<svg class="resource" aria-hidden="true" viewBox="0 0 32 32"><use href="#stock${i}"/></svg>`;
  const portrait = (id, creature = false, guard = "") =>
    `<canvas data-boss="${id}"${guard ? ` data-guard="${guard}"` : ""}${creature ? ' data-creature="yes"' : ""} width="600" height="544" aria-hidden="true"></canvas>`;
  const maquette = (id, site = -1) =>
    `<canvas data-plan="${id}" data-site="${site}" width="192" height="192" aria-hidden="true"></canvas>`;
  const pay = (cost) =>
    cost
      .map((n, i) =>
        n ? `<span class="${n > s.stock[i] ? "warning" : ""}">${resources[i]} ${n}</span>` : "",
      )
      .filter(Boolean)
      .join("　");
  const value = (x) => (x > 99999 ? (x / 1e4).toFixed(1) + "万" : x);
  const row = (html, action, img = "") => `<div class="row">${img}<div>${html}</div>${action}</div>`;
  const nav = [
    ["bag", "背包", 14, "I"],
    ["book", "技能", 15, "K"],
    ["forge", "锻造", 13, "U"],
    ["build", "城建", 12, "B"],
  ];
  const el = {
    hud: $("#hud"),
    veil: $("#veil"),
    content: $("#content"),
    world: $("#world"),
    win: $("#window"),
    tip: $("#tip"),
  };
  let s,
    game,
    view,
    audio,
    music,
    toastTimer,
    corrupt = false,
    storageError = false,
    screen = "",
    site = -1,
    parcelFrom = -1,
    parcelTo = -1,
    design = {},
    rank = 1,
    tidePage = 0,
    logTab = 0,
    freshReceipt = false,
    sigilPage = 0;
  let miniTime = 0,
    waveIntro = "";
  let last = performance.now(),
    saved = 0,
    hudTime = 0,
    atlasTime = 0,
    selected = 0,
    category = -1,
    discard = -1,
    bagScroll = 0,
    tab = 0;
  const keys = new Set();
  let held = -1,
    charging = null;
  function say(text, duration = 2450) {
    $("#notice").textContent = text;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => ($("#notice").textContent = ""), duration);
  }
  function audioOn() {
    if (!window.AudioContext || (!audio && !s.sound && !s.music)) return;
    if (!audio) {
      audio = new AudioContext();
      music = FrostMusic.create(audio);
    }
    if (audio.state === "suspended" && !document.hidden) audio.resume().catch(() => {});
    music.sync(game, screen, true);
  }
  function note(freq, end, duration = 0.16, type = "sine", volume = 0.048, delay = 0) {
    if (!s.sound || !audio) return;
    const o = audio.createOscillator(),
      g = audio.createGain(),
      t = audio.currentTime + delay;
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    o.frequency.exponentialRampToValueAtTime(end, t + duration);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(volume, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    o.connect(g).connect(music.effects);
    o.start(t);
    o.stop(t + duration);
  }
  function roar(shape) {
    if (!audio || !s.sound) return;
    const len = shape === "ring" ? 1.09 : 0.91,
      t = audio.currentTime;
    const noise = audio.createBuffer(1, Math.ceil(audio.sampleRate * len), audio.sampleRate);
    const data = noise.getChannelData(0);
    let v = 0;
    for (let i = 0; i < data.length; i++) {
      v = (v + (Math.random() - 0.5) * 0.092) * 0.981;
      data[i] = v * (0.78 + 0.22 * Math.cos((i / audio.sampleRate) * 109));
    }
    const source = audio.createBufferSource(),
      band = audio.createBiquadFilter(),
      gain = audio.createGain();
    source.buffer = noise;
    source.connect(band).connect(gain).connect(music.effects);
    band.type = "lowpass";
    band.Q.value = 3.4;
    band.frequency.setValueAtTime(236, t);
    band.frequency.exponentialRampToValueAtTime(shape === "dive" ? 932 : 584, t + 0.23);
    band.frequency.exponentialRampToValueAtTime(94, t + len);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(0.77, t + 0.18);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + len);
    source.start(t);
    note(shape === "dive" ? 124 : 78, 36, len, "sawtooth", 0.066, 0.01);
  }
  function chime() {
    [392, 587, 784, 988].forEach((n, i) => note(n, n, 0.52, "sine", 0.055, 0.09 * i));
  }
  function save() {
    if (corrupt) return false;
    try {
      localStorage.setItem(key, JSON.stringify(s));
      return true;
    } catch {
      if (!storageError) say("浏览器无法存档，进度仅在本次有效");
      storageError = true;
      return false;
    }
  }
  function event(type, p) {
    view?.event(type, p);
    if (game?.wreck && s.sound) music?.sea(game, type, p);
    if (game?.delve && s.sound) music?.underground(game, type, p, view?.camera.matrixWorld.elements);
    switch (type) {
      case "inscription":
        say(p.label + "　·　已收录到旧港手记", 2568);
        break;
      case "delveKeep":
        say(FrostHollows.names[p.hollow] + "　·　" + FrostHollows.tip[p.hollow], 4320);
        break;
      case "chainPull":
        say("被钩链拉近　·　横移或迎击架挡", 1340);
        break;
      case "hollowFury":
        say(FrostHollows.names[p.hollow] + "进入狂暴　·　起手加快", 1510);
        break;
      case "hollowCheck":
        say("截住" + FrostHollows.titles[p.id], 830);
        break;
      case "hollowCrash":
        say("撞壁失衡　·　趁机反击", 921);
        break;
      case "hollowStop":
        if (p.hp > 0) say("打断" + FrostHollows.names[p.hollow], 833);
        break;
      case "haul":
        say(FrostWreck.goods[p.id] + "　·　" + FrostWreck.assistance[p.id], 1550);
        note(394 + p.id * 98, 790 + p.id * 197, 0.338, "sine", 0.064);
        break;
      case "disarm":
        say(FrostWreck.names[p.deep] + "已断　·　" + game.wreck.downs + " / 2", 1240);
        break;
      case "cutCord":
        say("打断　" + FrostWreck.castNames[p.id], 971);
        break;
      case "redBell":
        say("心钟狂暴　·　连续回钟潮");
        break;
      case "bronze":
        say("钟壳破碎　·　全力攻击！", 1620);
        break;
      case "dragged":
        say("铁锚钩锁　·　横向闪避可躲开", 1310);
        break;
      case "text":
        say(p);
        break;
      case "ore":
        note(806, 1069, 0.34, "sine", 0.043);
        note(1069, 1602, 0.28, "sine", 0.038, 0.092);
        break;
      case "awaken": {
        const i = p.id % 4;
        note([191, 114, 636, 419][i], [721, 404, 1386, 1541][i], 0.127, "triangle", 0.054);
        note([381, 278, 1213, 877][i], [158, 96, 918, 209][i], 0.354, "sine", 0.045, 0.074);
        break;
      }
      case "talisman": {
        const release = p.phase === "release";
        if (p.id === 1) {
          if (release) {
            note(129, 55, 0.288, "triangle", 0.08);
            break;
          }
          for (const [i, hz] of [292, 582, 704, 928, 1561].entries())
            note(hz, hz * 0.994, 0.86 - i * 0.121, "sine", 0.068 / (1 + i * 0.36), i * 0.003);
        } else if (p.id === 2) {
          note(release ? 723 : 514, release ? 72 : 1043, release ? 0.318 : 0.46, "triangle", 0.057);
          if (release) note(304, 36, 0.361, "sine", 0.092);
        } else if (!release) {
          const root = p.id === 3 ? 392 : 588;
          for (const [i, x] of [1, 1.498, 2.009].entries())
            note(root * x, root * (x + 0.009), 0.434, "sine", 0.048, i * 0.044);
        }
        break;
      }
      case "soulFlash":
        if (p.id === 1 || p.id === 3) note(p.id === 1 ? 146 : 345, 51, 0.224, "triangle", 0.052);
        break;
      case "pactWind":
        note([108, 247, 418, 131][p.id], [223, 501, 1398, 79][p.id], p.craft.max, "triangle", 0.049);
        break;
      case "pactStrike":
        note(
          [290, 305, 1020, 483][p.id],
          [59, 78, 713, 106][p.id],
          p.span,
          p.id === 1 ? "sawtooth" : "triangle",
          0.061,
        );
        if (p.id === 2) note(897, 1384, 0.187, "sine", 0.047, 0.054);
        break;
      case "pactGuard":
        note(351, 619, 0.271, "triangle", 0.063);
        break;
      case "pactBurn":
        note(121, 53, 0.176, "triangle", 0.084);
        break;
      case "windGate":
        if (p.kind === 2) {
          note(87, 45, p.aim.max * 0.79, "sawtooth", 0.049);
          note(225, 64, p.aim.max * 0.504, "sine", 0.077, 0.07);
        } else if (p.kind === 1) note(258, 665, 0.844, "sine", 0.044);
        break;
      case "launchGate":
        if (p.kind === 4 && p.owner.kind === 2 && p.target.id !== -1) break;
        note(
          [544, 951, 164, 649, 278][p.kind],
          [122, 483, 47, 967, 53][p.kind],
          p.kind === 0 ? 0.167 : 0.421,
          "triangle",
          p.kind > 1 ? 0.076 : 0.047,
        );
        if (p.kind === 2 || p.kind === 4) note(87, 33, 0.53, "sine", 0.081);
        break;
      case "smashGate":
        note(p.aim.kind === 2 ? 112 : 334, 44, 0.238, "triangle", 0.076);
        break;
      case "hitGate":
        note(167, 40, 0.346, "sawtooth", 0.051);
        if (!p.target.hp && !game.practice) say(FrostBastion.names[p.target.id] + "失守　·　守住余下的闸门");
        break;
      case "rallyGate":
        [222, 330, 442, 668, 1108].forEach((pitch, i) =>
          note(pitch, pitch * 0.988, 1.91 - i * 0.147, "sine", 0.118 / (1 + i * 0.45), 0.03 * i),
        );
        say("号令响起　·　修复 24%，射速翻倍 6 秒");
        break;
      case "wave":
        waveIntro = game.wreck
          ? p === 1
            ? "靠近货箱 · 击退海兽"
            : "沉钟巨魇 · 先击断双腕"
          : game.siege
            ? "第 " + p + " 波 · 守住两闸"
            : p === 3
              ? zones[game.zone].boss + " 苏醒了"
              : "第 " + p + " 波 · 清除守卫";
        note(94, 42, 0.75, "triangle", 0.14);
        break;
      case "chime":
        [196, 293.66, 394, 586].forEach((n, i) =>
          note(n, n * 0.989, 1.21, "sine", 0.079 / (1 + i * 0.26), i * 0.03),
        );
        break;
      case "barrier":
        say(p ? "钟摆结界 · 先摧毁 " + (p + 1) + " 个钟摆" : "结界已碎 · 全力攻击");
        if (p) note(71, 137, 0.59, "triangle", 0.156);
        else chime();
        break;
      case "instrument":
        note([533, 138, 826][game.zone], 78, 0.838, "triangle", 0.141);
        break;
      case "silenced":
        say("破防打断 · " + T.specials[game.zone][0]);
        break;
      case "room":
        waveIntro = p.kind === "vault" ? T.regions[game.zone].keeper + " 苏醒了" : T.kinds[p.kind][1];
        note(121, 58, 0.45, "triangle", 0.106);
        break;
      case "secured":
        say(
          p.kind === "light"
            ? "引航灯 " +
                game.trail.lamps +
                " / 2" +
                (game.trail.lamps === 2 ? " · 北面的封印已解开" : " · 继续寻找另一盏灯")
            : p.kind === "rescue"
              ? T.regions[game.zone].ally + " 加入战斗"
              : "哨塔已清理 · 通道开放",
        );
        chime();
        break;
      case "spring":
        say("饮下清泉 · 生命与魔力已满 · 药剂 +1");
        chime();
        break;
      case "cache":
        say("找到沉箱 · 收下装备和 45 枚金币");
        chime();
        break;
      case "parry":
        note(928, 1342, 0.39, "triangle", 0.073);
        break;
      case "squall":
        note(135, 102, 0.452, "sine", 0.112);
        break;
      case "signal":
        note(277, 309, 0.64, "triangle", 0.124);
        note(415, 463, 0.71, "sine", 0.085, 0.151);
        break;
      case "omen":
        roar(p.shape);
        break;
      case "ward":
        note(497, 822, 0.19, "sine", 0.025);
        break;
      case "sigil":
        note([287, 124, 931, 523][p.index], [638, 58, 1560, 814][p.index], 0.37, "triangle", 0.065);
        $("#wornSigil").animate?.(
          [
            { filter: "brightness(2.46)", transform: "scale(1.34)" },
            { filter: "brightness(1)", transform: "scale(1)" },
          ],
          527,
        );
        break;
      case "tidalCut":
        note(220, 782, 0.362, "triangle", 0.052);
        break;
      case "sheathe":
        note(218, 96, 0.142, "triangle", 0.043);
        note(1048, 463, 0.073, "sine", 0.026, 0.021);
        break;
      case "drawArms":
        view.drawArms();
        say(
          p.name + "　·　" + FrostArsenal.weapons[p.id].name + " / " + FrostArsenal.names[9][p.shield],
          1124,
        );
        note(213, 435, 0.154, "triangle", 0.041);
        note([1431, 1091, 811, 634, 1540, 1036, 1753][p.id], 201, 0.201, "sine", 0.054);
        break;
      case "guardSpent":
        say(p.hit ? "盾被撞开 · 疾步撤离" : "臂力耗尽 · 松开架挡稍作休息", 1280);
        break;
      case "shieldDrive":
        note(97, 48, 0.131, "triangle", 0.067);
        note(326, 91, 0.093, "sine", 0.032);
        break;
      case "guard":
        note(164, 361, 0.116, "triangle", 0.071);
        note(710, 478, 0.22, "sine", 0.044, 0.043);
        break;
      case "prowl": {
        const kind = p.creature - 1;
        note([126, 93, 688][kind], [197, 413, 1635][kind], p.hunt.max, "triangle", 0.037);
        if (kind === 0) note(93, 62, 0.47, "sawtooth", 0.014);
        if (kind === 1) note(232, 863, 0.933, "sine", 0.039);
        break;
      }
      case "pounce":
        music?.strike([4, 2, 3][p.creature - 1]);
        if (p.creature === 2) note(92, 33, 0.531, "triangle", 0.194);
        break;
      case "bind": {
        if (s.sound && audio) {
          const m = view?.camera.matrixWorld.elements;
          const pan = m ? (m[0] * Math.sin(p.angle) + m[2] * Math.cos(p.angle)) * 0.657 : 0;
          music.cross(p, pan);
        }
        break;
      }
      case "deflect": {
        if (s.sound && audio) {
          const m = view?.camera.matrixWorld.elements;
          const theta = p.angle + p.block.angle;
          const pan = m ? (m[0] * Math.sin(theta) + m[2] * Math.cos(theta)) * 0.684 : p.block.side * 0.62;
          music.strike(6);
          music.deflect(p.block, pan);
        }
        break;
      }
      case "nock":
        if (p.id === 3) {
          music?.strike(8);
          note(297, 686, 0.099, "triangle", 0.027);
        } else note(582, 1251, 0.147, "sine", 0.037);
        break;
      case "loose":
        music?.strike(p.id === 3 ? 9 : 10);
        if (p.id === 3) {
          const f = p.charged ? 208 : p.combo === 2 ? 247 : 326;
          for (let j = 1; j <= 4; j++)
            note(f * j, f * j * 0.841, 0.273 / j + 0.06, "triangle", 0.113 / j, 0.003 * j);
          note(116, 52, 0.124, "sine", 0.097);
        } else {
          for (const [j, hz] of [522, 782, 1048].entries())
            note(hz, hz * 0.526, 0.321, "sine", 0.077 / (1 + j), 0.014 * j);
        }
        break;
      case "vortex":
        music?.strike(11);
        note(73, 218, 1.472, "triangle", 0.15);
        note(147, 421, 1.471, "sine", 0.068);
        break;
      case "pulseStar":
        if (!p.burst) {
          note(106, 312, 0.257, "sine", 0.092);
          break;
        }
        music?.strike(2);
        note(244, 33, 0.518, "triangle", 0.192);
        break;
      case "starburst":
        music?.strike(10);
        note(1126, 148, 0.24, "sine", 0.072);
        break;
      case "readyStrike":
        if (p.wind?.lord) {
          const ring = [264, 164, 452][p.wind.id];
          note(ring, ring * 0.762, 0.229, "triangle", 0.055);
          note(ring * 1.485, ring * 1.713, 0.261, "sine", 0.024, 0.069);
        }
        break;
      case "cutAir":
        if (p.lord) note([128, 92, 186][p.id], [39, 27, 71][p.id], 0.269, "triangle", 0.142);
        note([348, 166, 672][p.id], [71, 42, 129][p.id], 0.151, "triangle", 0.041);
        break;
      case "castHigh":
      case "castLow": {
        const high = type === "castHigh";
        const root = [376, 179, 651][high ? p.zone : p.comet.zone];
        note(root * 0.73, high ? root * 2.71 : root * 1.551, high ? 0.327 : 0.159, "triangle", 0.048);
        note(root * 1.5, root * 0.513, 0.233, "sine", 0.052, 0.02);
        if (high) note(root * 1.49, root * 0.404, 0.369, "sine", 0.04, Math.max(0, p.t - 0.381));
        break;
      }
      case "counter":
        if (p.wind?.move && !p.struck && !p.blocked) {
          note([334, 168, 597][p.wind.id], 44, 0.138, "triangle", 0.036);
        }
        break;
      case "punish":
        note(159, 54, 0.151, "triangle", 0.086);
        note(737, 874, 0.156, "sine", 0.041);
        break;
      case "backswing":
        music?.strike(0);
        if (p.id === 6) {
          note(p.parts[0].hand < 0 ? 736 : 621, 137, p.wind + 0.061, "triangle", 0.062);
          if (p.parts.length > 1) note(866, 116, 0.154, "triangle", 0.081, p.parts[1].wind - p.wind);
          break;
        }
        note(
          p.id === 5 ? (p.combo === 0 ? 529 : 183) : [395, 281, 133][p.id],
          p.overhead ? 37 : 62,
          p.wind + 0.117,
          "triangle",
          p.overhead ? 0.116 : 0.067,
        );
        break;
      case "techPass":
        if (p.c.id === 6) {
          const last = p.i === p.c.parts.length - 1;
          music?.strike(0);
          note(
            (p.p.hand < 0 ? 731 : 592) + p.i * 68,
            last ? 44 : 163,
            last ? 0.233 : 0.158,
            "triangle",
            last ? 0.105 : 0.047,
          );
        } else {
          music?.strike(2);
          note(224, 41, 0.358, "triangle", 0.129);
          note(151, 55, 0.414, "sine", 0.14, 0.036);
        }
        break;
      case "halberdTip":
        if (!p.part) {
          note(1840, 1591, 0.215, "sine", 0.054);
          note(3040, 2826, 0.144, "sine", 0.034, 0.012);
        }
        break;
      case "drawSteel":
        if (FrostBallistics.ranged(p.id)) music?.strike(p.id === 3 ? 8 : 10);
        note(107, p.id === 4 ? 612 : 345, D.forms[p.id].wind * 0.741, "sine", 0.061);
        break;
      case "warArt":
        if (FrostBallistics.ranged(p.id) || FrostTechniques.uses(p.id)) break;
        music?.strike(p.id === 2 ? 2 : 0);
        note([823, 436, 165][p.id], 54, 0.291, "triangle", 0.106);
        note(114, 34, 0.479, "sine", 0.133, 0.037);
        break;
      case "reprise":
        if (p.kind === "returnCut") music?.strike(0);
        note(p.kind === "iceEcho" ? 783 : 212, 79, 0.157, "triangle", 0.033);
        break;
      case "resonate": {
        const pitch = [0, 392, 110, 247][p.id] * [0, 1, 1.5, 2][p.beat];
        note(pitch * 0.79, pitch, 0.249, p.id === 2 ? "triangle" : "sine", 0.036);
        note(pitch * 2.004, pitch * 2.991, 0.209, "sine", 0.012, 0.007);
        break;
      }
      case "cast":
        if (p.charge > 0.48) {
          note(117 + p.charge * 68, 38, 0.427, "sine", 0.064 * p.charge);
          note([0, 1480, 183, 935][p.i], 84, 0.282, "triangle", 0.051 * p.charge, 0.012);
        }
        music?.strike(p.i);
        note(
          [350, 840, 160, 510, 630, 630][p.i],
          p.i === 5 ? 840 : 49,
          0.27,
          p.i === 3 ? "sawtooth" : "triangle",
          0.08,
        );
        break;
      case "redirectArrow":
        note(1387, 553, 0.147, "triangle", 0.032);
        note(2191, 809, 0.168, "sine", 0.017, 0.031);
        break;
      case "arrowFall":
        note(p.split ? 293 : 715, p.split ? 79 : 213, 0.111, "triangle", 0.026);
        break;
      case "splinter":
        if (!p.hp) {
          note(119, 38, 0.228, "triangle", 0.073);
          note(187, 61, 0.164, "triangle", 0.051, 0.048);
          for (let i = 0; i < 3; i++)
            note(463 + i * 251, 71 + 43 * i, 0.087, "sawtooth", 0.011, 0.022 + 0.053 * i);
        }
        break;
      case "collision":
      case "obstacle":
      case "groundStrike":
      case "shieldHit":
      case "contact": {
        if (
          type === "contact" &&
          p.defender &&
          game.art.block &&
          game.art.recoil > 0 &&
          (p.source === "claw" || p.source === "missile")
        )
          break;
        if (s.sound && audio && !p.source?.endsWith("Gate")) {
          const dx = p.x - game.h.x,
            dz = p.z - game.h.z;
          const m = view?.camera.matrixWorld.elements;
          const pan = m ? (m[0] * dx + m[2] * dz) / 4.96 : dx / 5;
          const distance = Math.hypot(dx, dz);
          if (type === "groundStrike") music.ground(p, pan, distance, !!game.delve);
          else
            music.impact(
              type === "contact" || type === "shieldHit" ? p : { ...p, bump: true },
              pan,
              distance,
              FrostFX.contact.measured(p.point),
              m,
              !!game.delve,
            );
        }
        break;
      }
      case "hit":
        if (p.contact?.lethal || p.contact?.heavy) music?.strike(6);
        break;
      case "hurt":
        music?.strike(7);
        note(100, 36, 0.22, "triangle", 0.062);
        if (view.feedback)
          $("#shade").animate?.([{ boxShadow: "inset 0 0 90px 24px #c91216bc" }, { boxShadow: "none" }], 300);
        break;
      case "level":
        say("升至 " + p + " 级 · 获得技能点");
        chime();
        break;
      case "loot":
        note(730, 960);
        say("拾取　" + p.name);
        break;
      case "cityDay":
        if (p.days && view && game.town) view.refreshCity();
        break;
      case "supply":
        if (screen) wallet();
        if (screen === "civic" || screen === "camp" || screen === "trade") refreshLedger();
        if (screen === "reliquary" && !relicUI.inspect) refreshLedger();
        if (screen === "party") {
          $("#relicDoor").textContent = FrostReliquary.door(s);
          $("#campDoor").textContent = FrostCamp.call(s);
          $("#huntDoor").textContent = huntName();
        }
        if (screen === "quarry") FrostBounties.refresh(game, bounties);
        if (screen === "tide") FrostTide.refresh(game);
        if (screen === "report") FrostReports.refresh(game, logTab, resource);
        break;
      case "end":
        if (p === "victory") chime();
        else if (game.delve?.left) note(220, 440, 0.563);
        else note(180, 36, 0.96);
        save();
        break;
    }
  }
  function wallet() {
    $("#wallet").innerHTML =
      screen &&
      [
        "bag",
        "forge",
        "lot",
        "design",
        "party",
        "gates",
        "provision",
        "city",
        "tide",
        "district",
        "civic",
        "bastion",
        "ship",
        "gems",
      ].includes(screen)
        ? s.stock
            .map(
              (n, i) =>
                `<span title="${resources[i]} ${n}">${resource(i)}<span>${resources[i]}</span> <b>${value(n)}</b></span>`,
            )
            .join("")
        : "";
  }
  function title(str, html, wide = false, closable = true) {
    view.clearStudio();
    el.win.classList.toggle("wide", wide);
    $("#title").textContent = str;
    $("#close").hidden = !closable;
    el.win.dataset.page = screen;
    el.content.innerHTML = html;
    PC.labels(pc, el.content);
    for (const tile of el.content.querySelectorAll("canvas[data-boss],canvas[data-plan]"))
      view.miniature(tile);
    wallet();
  }
  function stats() {
    const a = game.attributes;
    return `<p class="center">攻击 ${a.attack}　生命 ${a.hp}　暴击 ${(a.crit * 100).toFixed(1)}%　移速 ${a.speed.toFixed(1)}</p>`;
  }
  function gear(g) {
    return `${FrostArmory.icon(g, s.tide)}<div><b class="t${g.tier}">${gearName(g)}</b><small>${tiers[g.tier]} · ${statText(g.slot, power(g))}${g.bonus ? "<br>" + statText(g.attr, g.bonus) : ""}${g.tier === 3 ? "<br>✦ " + relics[g.slot] : ""}${g.soul ? "<br>铸魂 · " + FrostSoulbook.itemTitle(g) : ""}</small></div>`;
  }
  const detailTools = `<button class="expand loupe" data-act="examine" aria-label="放大模型" title="放大模型" aria-pressed="false">
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
      <path d="M3 9V3H9M15 3H21V9M21 15V21H15M9 21H3V15"/>
    </svg>
  </button>
  <div class="studio-tools">
    <button data-act="detail:-1" aria-label="缩小模型">−</button>
    <button data-act="detail:0" aria-label="还原模型视野"><output>100%</output></button>
    <button data-act="detail:1" aria-label="放大模型细节">＋</button>
  </div>`;
  const historyUI = FrostBattles.state();
  const wardrobe = FrostArmory.state();
  const A = FrostArsenal,
    L = FrostLocker,
    K = FrostKits;
  function filterLoot(preferred = -1) {
    const ids = L.listed(s, wardrobe, category);
    selected = ids.includes(preferred) ? preferred : (ids[0] ?? -1);
    bagScroll = 0;
  }
  function bag() {
    FrostArmory.panel(game, view, wardrobe, tab, selected, category, bagScroll, {
      dispatch: act,
      title,
      btn,
      detailTools,
      pay,
    });
  }
  function forge() {
    title(
      "霜港铁匠铺",
      stats() +
        `<p class="center">强化上限 +${game.forgeLimit}　·　扩建铁匠铺可提高上限</p>` +
        btn("openBench", "镶嵌符石　·　铭文　·　重铸", "cta") +
        btn("rwWorkshop", "拓印工坊　·　定向铭刻　 F8", "ln-link") +
        '<div class="smithy">' +
        s.equip
          .map((g, i) =>
            row(
              `<b class="t${g.tier}">${gearName(g)}</b><small>${statText(i, power(g))} → ${statText(i, power(g) + 3)}</small>` +
                (g.plus < game.forgeLimit ? `<small>${pay(game.forgeCost(g))}</small>` : ""),
              btn(
                "upgradeGear:" + i,
                g.plus < game.forgeLimit ? "强化" : "已满",
                "primary",
                g.plus >= game.forgeLimit,
              ),
              FrostArmory.icon(g, s.tide),
            ),
          )
          .join("") +
        `</div><small>远征获得铁矿、符文与金币。强化 +3 起还需要 3D 首领掉落的魂核。</small>` +
        btn("build", "规划城镇", "cta"),
      true,
    );
  }
  function gates() {
    const max = 1 + Math.max(...s.wins);
    title(
      "秘境之门",
      `<div class="choice difficulty">${btn("rank:-1", "−", "", rank <= 1)} <b>难度 · 第 ${rank} 阶</b> ${btn("rank:1", "＋", "", rank >= max)}</div>
      <div class="guardians">${zones
        .slice(0, 3)
        .map((z, i) => {
          const locked = (i > 0 && !s.wins[i - 1]) || rank > 1 + s.wins[i];
          return `<section class="guardian ${locked ? "locked" : ""}" style="--aura:${z.color}">
              <div class="effigy">${portrait(i)}</div>
              <div class="lore"><h3>${z.name}</h3><b>${z.boss}</b><small>${z.note}</small>
              <small>推荐 Lv.${z.lv + rank - 1}　·　已通关 ${s.wins[i]} 次</small>
              <div class="prize">${resource(3)} 魂核 × ${(i + 1) * rank}</div></div>
              ${btn("enter:" + i, locked ? "未解锁" : "进入 3D", "primary", locked)}
            </section>`;
        })
        .join("")}</div>
      ${btn("lantern", FrostLantern.wax + " 灯下沉城　·　三层探索与装备拓印　 F8　›", "ln-link")}
      ${FrostGuild.banner(game, btn)}
      ${FrostTide.banner(game)}
      <div class="pair chart-links wall-charts">${btn("atlas", "航海图　·　九室遗迹　›")}${btn("bastion", "外闸守城　F4", "wall-link")}${btn("trade", FrostCharter.trouble(s.civic.convoy) ? "货船求援　F7" : "四海航会　F7", "co-enter")}${btn(s.saga.ending ? "voyage" : "ship", s.saga.ending ? "星潮远航　›" : "东岸船坞　›")}</div>
      <small>击败两波守卫和首领，收集装备与魂核。首次通关解锁下一座秘境和更高难度。横版小队会继续远征。</small>`,
      true,
    );
    Expedition.postcard($("#seaView"), 3);
  }
  function partyHit(id, finish, crit, absorbed = 0) {
    if (!s.sound || !audio || !music) return;
    if (id === -3) {
      for (const [i, hz] of [831, 1246, 1661].entries())
        note(hz, hz * 0.997, 0.381, "sine", 0.045, i * 0.058);
      return;
    }
    if (id === -2) {
      note(202, 42, 0.214, "triangle", 0.068);
      music.strike(2);
      return;
    }
    if (id === 5)
      for (const [i, hz] of [440, 553, 659].entries()) note(hz, hz * 0.992, 0.34, "triangle", 0.04, i * 0.04);
    const material = id === -1 || absorbed ? "plate" : ["wood", "plate", "crystal", "scale"][Frost.route(s)];
    music.impact({
      material,
      force: finish ? 1.17 : crit ? 0.669 : 0.32,
      lethal: finish,
      heavy: finish || id === 3,
      angle: id < 0 ? -0.91 : 0.78,
      school: id === 2 ? 2 : 0,
      boss: s.laps % 5 === 4,
    });
  }
  function huntName() {
    const i = Frost.route(s);
    return "悬赏与战兽" + (FrostQuarry.quote(s, i)?.can ? " ◆" : "");
  }
  function party() {
    const r = Frost.route(s),
      Q = FrostCompany,
      formation = Q.measure(s, r);
    title(
      "横版远征",
      `<div class="theater">
      <canvas id="partyStage" width="1800" height="720" aria-label="横版小队自动战斗"></canvas>
      <button class="expand" data-act="expand" aria-label="放大远征画面" aria-pressed="false" title="放大远征画面">
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
          <path d="M3 9V3H9M15 3H21V9M21 15V21H15M9 21H3V15"/>
        </svg>
      </button></div>
      <div class="tabs routes">${jobs.map((j, i) => btn("route:" + i, FrostCamp.art(i) + j.name + "<span>" + Q.names[i] + "</span>", r === i ? "active" : "")).join("")}</div>
      <div class="party-income">每 ${game.period.toFixed(2)} 秒　${game.yield.map((n, i) => (n ? `<span>${resource(i)} ${resources[i]} ${n}</span>` : "")).join("")}
      ${s.tide.sailing ? '<b class="seaInk">潮晶 +1</b>' : ""} ${Q.names[r]} +1${s.civic.open ? "　" + FrostCivic.goods[FrostCivic.routeGoods[r]] + " +1" : ""}</div>
      <div class="party-actions">
       <button data-act="camp" id="campDoor" class="primary">${FrostCamp.call(s)}</button>
       <button data-act="quarry" id="huntDoor">${huntName()}</button>
       ${btn("recruit", "小队 Lv." + s.party + (s.party < 12 ? "　训练<small>" + pay(game.recruitCost) + "</small>" : "　已满"), "", s.party >= 12)}
       <button data-act="reliquary" id="relicDoor">${FrostReliquary.door(s)}</button>
       ${btn("pauseParty", s.paused ? "继续远征" : "小队休整")}${btn("toggleMini", s.mini ? "关闭画中画" : "打开画中画")}${btn("report", freshReceipt ? "离线战报" : "远征战报", freshReceipt ? "new-receipt" : "")}
      </div>
      <div class="party-aside">${s.saga.ship ? `<small>支援 X · ${FrostChronicle.crewText(game, r, s.saga.ship)}</small>` : "<small>3D 副本中照常战斗。离线最多结算 8 小时。</small>"}<small>每 5 战　${Q.names[r]} +${formation.captain}　符文 +${1 + formation.extra}${r === 3 ? "　潮晶 +2" : ""}　·　换线会重开本场</small></div>`,
      true,
    );
    Expedition($("#partyStage"), s);
  }
  const produce = (arr) =>
    arr
      .map((n, i) => (n ? resources[i] + " " + n : ""))
      .filter(Boolean)
      .join("　");
  function city() {
    title(
      "城镇总览",
      `<p>议事厅 Lv.${game.hall}　工人 ${game.workers}/${game.population}　已建 ${s.buildings.length} / ${plots.filter((p) => p.need <= game.hall).length}</p>
      <small>每次小队胜利　${produce(game.yield)}</small>
      ${btn("civic", "城政厅 O　·　" + (s.civic.open ? "仓库、居民与贸易" : "签署开市令"), "cta primary")}
      ${btn("district", "街区规划　·　" + Frost.district(s.buildings).links.length + " 条商路", "cta")}
      ${btn("tide", "北港　·　" + (s.tide.tower ? "潮汐灯塔 Lv." + s.tide.tower : "营造潮汐灯塔"), "cta")}
      ${btn("ship", "东岸　·　" + (s.saga.ship ? V.hulls[s.saga.ship] : "建造座舰"), "cta")}
      ${s.buildings.map((b) => row(`<b>${plans[b.type].name}　Lv.${b.level}</b><small>${plans[b.type].effect}</small>`, btn("lot:" + b.site, "管理"), maquette(b.type, b.site))).join("")}
      ${btn("build", "选择地块", "cta primary")}`,
    );
  }
  function lot() {
    const b = s.buildings.find((b) => b.site === site);
    if (!b) {
      const base = guild.plans ? 8 : 1;
      title(
        "新建建筑",
        `<p>空闲工人 ${game.population - game.workers} 人 · 民居以外的建筑各需 2 人</p>
          <div class="tabs port-catalog">${["基础与防御", "民生与贸易"].map((t, i) => btn("catalog:" + i, t, i === guild.plans ? "active" : "")).join("")}</div>
          <div class="grid">${plans
            .slice(base, base + 7)
            .map((p, i) =>
              btn(
                "plan:" + (i + base),
                maquette(i + base) +
                  `<div>${p.name}<small>${p.effect}</small><small>${pay(p.cost)}</small></div>`,
                "plot-plan",
              ),
            )
            .join("")}</div>`,
        true,
      );
    } else {
      const p = plans[b.type];
      title(
        p.name + "　Lv." + b.level,
        `<div class="center"><p>${p.effect}</p><p>${b.level < 4 ? "升级需要　" + pay(game.upgradeCost(b)) : "已达最高等级"}</p></div>
        ${btn("upgradeSite", "升级建筑", "primary cta", b.level >= 4)}
        <div class="pair" style="margin-top:10px">${btn("remodel", "改造外观")}${b.type ? btn("remove", "拆除建筑") : ""}</div>
        ${btn("startMove", "搬迁或互换建筑", "cta")}
        ${btn("portFocus", "城政厅 · 查看本街", "cta")}
        ${btn("city", "查看全部建筑", "cta")}`,
      );
    }
  }
  function designPanel() {
    const p = plans[design.type],
      exists = s.buildings.some((b) => b.site === site);
    title(
      "设计" + p.name,
      `<div class="display-case design-case"><section class="showpiece">${detailTools}<canvas id="blueprint" tabindex="0" width="884" height="876" aria-label="三维建筑预览，拖动或按方向键旋转"></canvas><div class="rotate"><button data-act="spin:-1" aria-label="向左观察">↶</button><span>拖动环视</span><button data-act="spin:1" aria-label="向右观察">↷</button></div></section><div class="center"><h3>屋顶配色</h3><div class="choice">${[
        "赤陶",
        "靛蓝",
        "铜绿",
        "暮紫",
      ]
        .map(
          (n, i) =>
            `<button data-act="skin:${i}" aria-label="${n}" style="background:#${Art.roofs[i].toString(16)}" class="swatch ${design.skin === i ? "active" : ""}"></button>`,
        )
        .join("")}</div>
      <h3>立面样式</h3><div class="tabs">${["木筋山墙", "石砌尖塔", "悬旗砖楼"].map((n, i) => btn("style:" + i, n, design.style === i ? "active" : "")).join("")}</div>
      <h3>侧墙外饰</h3><div class="tabs">${["素墙", "花窗", "雨棚", "旗灯"].map((n, i) => btn("ornament:" + i, n, (design.ornament ?? 0) === i ? "active" : "")).join("")}</div>
      <h3>建筑朝向</h3><div class="choice">${btn("turn:-1", "↶ 左转")} 朝向 ${design.turn * 90}° ${btn("turn:1", "右转 ↷")}</div>
      <p>${exists ? "外观改造不消耗资源" : pay(p.cost)}</p>${btn("construct", exists ? "保存改造" : "确认建造", "cta primary")}</div></div>`,
      true,
    );
    view.preview($("#blueprint"), { level: 1, ...design, site });
  }
  function result() {
    const win = game.result === "victory",
      m = game.summary;
    const prize = FrostLoot.prize(game, { row, gear });
    if (game.delve) return FrostCanalChart.result(game, { title, btn, prize });
    const end = FrostChronicle.results(game, { btn });
    title(
      game.wreck
        ? win
          ? "商船脱险"
          : "救援受挫"
        : game.siege
          ? win
            ? "外闸守住了"
            : "守城失利"
          : win
            ? game.leg
              ? "航路打通"
              : game.trail
                ? "取回信物"
                : game.zone === 4
                  ? "长夜破晓"
                  : "秘境净化"
            : "战斗失利",
      `<div class="center outcome" style="--aura:${zones[game.zone].color}"><div class="combat-spread"><section><div class="effigy">${game.wreck ? '<div class="co-medal"></div>' : portrait(game.zone)}</div><h2>${end.name}</h2>
      <p>击杀 ${m.kills}　经验 +${m.xp}　金币 +${m.gold}　装备 +${m.gear}　魂核 +${m.core}</p>
      ${game.trail ? "" : FrostSigils.notice(game)}
      ${game.triggers ? "<small>" + Frost.sigils[s.sigil].name + "　·　本场触发 " + game.triggers + " 次</small>" : ""}
      ${prize}
      ${FrostDefense.recap(game)}
      ${m.scales ? '<b class="seaInk">龙鳞 +' + m.scales + "</b>" : ""}
      </section><section>
      ${FrostArmory.recap(game)}
      ${FrostReports.support(game)}
      ${end.summary}</section></div>${end.actions}</div>`,
      false,
      false,
    );
  }
  function saveDetails(data, label) {
    return `<section class="save-detail">
      <h3>${label}　Lv.${data.level}</h3>
      <p>港城建筑 ${data.buildings.length} 栋　·　小队 Lv.${data.party}</p>
      <small>海龙讨伐 ${data.tide.kills} 次　·　潮晶 ${data.tide.glass}　·　龙鳞 ${data.tide.scales}</small>
      <small>灯塔 Lv.${data.tide.tower}　·　潮刃 Lv.${data.tide.crest}　·　装备 ${data.bag.length + data.equip.length} 件</small>
    </section>`;
  }
  function backups() {
    let last = null;
    try {
      last = vault.prior(localStorage, Date.now());
    } catch {}
    pending = null;
    title(
      "存档管理",
      `${saveDetails(s, showcase ? "繁荣体验" : "当前角色")}
      <p>导出文件可在其他设备上恢复。${showcase ? "体验版存档只能导入体验版。" : "正式存档与繁荣体验分开保存。"}恢复时返回霜港，远征最多结算 8 小时离线收益。</p>
      <div class="pair">${btn("exportSave", "导出存档", "primary")}${btn("pickSave", "选择存档文件")}</div>
      <input type="file" accept=".json,application/json" aria-label="选择霜港存档" hidden id="restoreFile">
      <p id="fileHint" role="status"></p>
      ${last ? btn("undoSave", "查看上次替换前的存档　Lv." + last.level, "cta") : ""}
      ${btn("menu", "返回设置", "cta")}`,
    );
    const file = $("#restoreFile");
    file.onchange = async () => {
      const input = file.files[0];
      file.value = "";
      if (!input) return;
      try {
        if (input.size > vault.maxBytes) throw Error("too large");
        const text = await input.text();
        if (!file.isConnected) return;
        pending = vault.read(text, Date.now());
        show("restore");
      } catch {
        if (file.isConnected)
          $("#fileHint").textContent = "无法读取此文件。请选用同一版本类型导出的霜港存档。当前进度已保留。";
      }
    };
  }
  function restore() {
    if (!pending) return show("backups");
    title(
      "确认恢复",
      `<div class="save-pair">${saveDetails(s, "当前角色")}${saveDetails(pending, "待恢复角色")}</div>
      <p>${corrupt ? "本机无法读取的旧档会另外保留。" : "当前进度会保留一份本地备份，可在存档管理中撤回本次替换。"}恢复后回到霜港。</p>
      <div class="pair">${btn("backups", "取消")}${btn("applySave", "确认恢复", "primary")}</div>
      <p id="fileHint" role="status"></p>`,
    );
  }
  function applySave() {
    const advanced = !!showcase && screen === "elite" && game.town;
    if (!pending || (!advanced && screen !== "restore")) return;
    let chosen;
    try {
      const now = Date.now();
      if (advanced) pending.time = now;
      chosen = vault.replace(localStorage, pending, s, now, corrupt);
    } catch {
      $("#fileHint").textContent = "无法保存到本机，请检查存储权限和可用空间。当前进度已保留。";
      return;
    }
    s = chosen.data;
    freshReceipt = !!chosen.idle;
    pending = null;
    corrupt = storageError = false;
    game = new Frost.World(s, event);
    view.game = game;
    if (view.build) buildMode(false);
    changeScene();
    chime();
    if (advanced)
      return say(
        s.saga.ending ? "守港领主已就绪 · F4 守城　I 换装　P 悬赏" : "暮星骑士已就绪 · 点无尽试炼挑战海龙",
        3700,
      );
    say(chosen.idle ? "存档已恢复 · 离线远征 " + chosen.idle + " 战" : "存档已恢复");
  }
  function storePC() {
    try {
      localStorage.setItem(pcKey, JSON.stringify(pc));
    } catch {
      say("电脑设置仅在本次游戏中生效");
    }
    PC.labels(pc, el.hud);
    $("#perfReadout").hidden = !pc.meter;
    frameStart = performance.now();
    frameCount = 0;
  }
  async function toggleFullscreen() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      say("当前窗口不允许进入全屏，请使用桌面客户端");
    }
  }
  function menu() {
    title(
      showcase ? "霜港 · 繁荣体验" : "烬誓 · 霜港",
      `<p class="center">3D 世界已暂停 · 横版远征${s.paused ? "休整中" : "独立计时"}</p>
      <div class="pair pc-menu">${btn("controls", "键鼠与战场")}${btn("fullscreen", document.fullscreenElement ? "退出全屏　F11" : "全屏游戏　F11", "", !document.fullscreenEnabled)}</div>
      <div class="quality"><h3>打击反馈</h3><div class="tabs">
      ${["静稳", "标准", "强烈"].map((name, i) => btn("feedback:" + i, name, view.feedback === i ? "active" : "")).join("")}
      </div><small>调节命中瞬间的镜头震动与短暂停顿。静稳模式保留受击动作与破防提示。</small></div>
      <div class="quality"><h3>画面精度</h3><div class="tabs">
      ${["流畅", "自动", "精细"].map((q, i) => btn("quality:" + i, q, ["fast", "auto", "fine"][i] === view.quality ? "active" : "")).join("")}
      </div><small>${view.quality === "fine" ? "优先保留盔甲、瓦片和阴影细节，适合高性能设备。" : view.quality === "fast" ? "减少渲染像素，优先保证动作流畅。" : "按设备和屏幕大小设定画面精度。"}</small></div>
      <div class="music-settings">
        <small>配乐　·　${FrostMusic.titles[FrostMusic.theme(game, screen)]}</small>
        <div class="tabs">${["关闭", "轻柔", "适中", "响亮"].map((name, i) => btn("music:" + i, name, s.music === i ? "active" : "")).join("")}</div>
      </div>
      ${btn("close", "继续游戏", "primary cta")}<div class="grid">
      ${btn("sound", "音效　" + (s.sound ? "开" : "关"))}${btn("manual", "操作指南")}${btn("zoom:-1", "拉远视野")}${btn("zoom:1", "拉近视野")}${btn("save", "保存进度")}${btn("reset", showcase ? "还原体验" : "重新开始")}</div>
      ${showcase && game.town ? btn("journey", "冒险向导　·　进阶体验", "cta") : ""}
      ${btn("aid", "战斗援助　" + (s.saga.aid ? "开" : "关") + "<small>承伤 −32% · 伤害 +20% · 星潮远航除外</small>", "cta" + (s.saga.aid ? " active" : ""))}
      ${game.town ? btn("battles", "战斗记录　·　配装对比　F9", "cta") : ""}
      ${btn("backups", "存档管理　·　导出与恢复", "cta")}
      ${game.town ? btn("atlas", "航海图　·　主线与遗迹", "cta") + btn("civic", "城政厅　·　民生贸易与备战", "cta") : ""}
      <small>${showcase ? "体验版独立存档。还原后可重新游览起始的 18 栋建筑，不会改动正式角色。" : "本机自动保存城镇与角色。退出副本后，再次进入从第一波开始。旧版 SimLife 的存档独立保留。"}</small>`,
    );
  }
  function refreshLedger(reset = false) {
    const pos = reset ? 0 : el.content.scrollTop,
      scroll = reset ? 0 : el.content.querySelector("[data-scroll]")?.scrollTop || 0;
    const action = el.content.contains(document.activeElement) ? document.activeElement?.dataset.act : null;
    display();
    el.content.scrollTop = pos;
    const inner = el.content.querySelector("[data-scroll]");
    if (inner) inner.scrollTop = scroll;
    if (action)
      Array.from(el.content.querySelectorAll("button"))
        .find((b) => b.dataset.act === action && !b.disabled)
        ?.focus({ preventScroll: true });
  }
  function display() {
    switch (screen) {
      case "depths":
        FrostCanalChart.panel(game, lantern, { title, btn });
        break;
      case "provision":
        FrostCanalChart.provision(game, lantern, { title, btn, pay });
        break;
      case "lantern":
        FrostLantern.panel(game, view, lantern, { title, btn, detailTools, pay, resource });
        break;
      case "trade":
        FrostCharter.panel(game, trade, { title, btn, resource });
        break;
      case "bastion":
        FrostDefense.panel(game, view, wall, { title, btn, detailTools, pay });
        break;
      case "atlas":
      case "ship":
      case "ledger":
      case "rooms":
      case "clock":
      case "ending":
      case "credits":
      case "gems":
      case "voyage":
      case "abandon":
        FrostChronicle.panel(game, view, chronicle, screen, { title, btn, portrait, detailTools, pay });
        break;
      case "bag":
        bag();
        break;
      case "scrap":
        FrostLoot.quote(game, discard, { btn, gear, title, row, resource });
        break;
      case "sigils":
        FrostSigils.panel(game, view, sigilPage, { btn, title, detailTools, portrait });
        break;
      case "codex":
        FrostCodex.panel(game, view, codex, { title, btn, detailTools });
        break;
      case "battles":
        FrostBattles.panel(game, historyUI, { title, btn, dispatch: act });
        break;
      case "book":
        FrostSchool.book(game, school, { title, btn, icon });
        break;
      case "yard":
        FrostSchool.yard(game, school, { title, btn, portrait });
        break;
      case "unlearn":
        title(
          "重置战技",
          `<p>花费 45 金币，返还 ${D.refund(s)} 点。所有战技分支和精通将重置，装备与属性点保持不变。</p><div class="pair">${btn("book", "保留当前战技")}${btn("clearSkills", "确认洗点", "primary")}</div>`,
        );
        break;
      case "forge":
        forge();
        break;
      case "gates":
        gates();
        break;
      case "tide":
        FrostTide.panel(game, view, tidePage, rank, { btn, title, detailTools });
        break;
      case "reliquary":
        FrostReliquary.panel(game, relicUI, view, { title, btn, detailTools });
        break;
      case "quarry":
        FrostBounties.panel(game, view, bounties, { title, btn, detailTools, hot });
        break;
      case "camp":
        FrostCamp.panel(game, camp, { title, btn });
        break;
      case "party":
        party();
        break;
      case "report":
        FrostReports.panel(game, logTab, { title, btn, resource });
        break;
      case "civic":
        FrostGuild.panel(game, guild, { title, btn, pay, maquette, resource });
        break;
      case "district":
        FrostDistrict.panel(game, parcelFrom, parcelTo, { title, btn, maquette, resource });
        break;
      case "city":
        city();
        break;
      case "lot":
        lot();
        break;
      case "design":
        designPanel();
        break;
      case "result":
        result();
        break;
      case "backups":
        backups();
        break;
      case "journey":
        journey();
        break;
      case "elite":
        elite();
        break;
      case "restore":
        restore();
        break;
      case "controls":
        PC.panel(pc, request, { btn, title });
        break;
      case "menu":
        menu();
        break;
      case "leave":
        if (game.delve) {
          FrostCanalChart.leave(game, { title, btn });
          break;
        }
        if (game.practice) {
          title(
            "结束对练",
            `${FrostArmory.recap(game)}<p>军需已保留。练习不计入通关，横版远征照常结算。</p><div class="pair">${btn("close", "继续练习")}${btn("home", "结束对练", "primary")}</div>`,
          );
          break;
        }
        title(
          "离开秘境",
          `<p>已拾取的物品会保留，当前战斗进度将重置。</p><div class="pair">${btn("close", "继续战斗")}${btn("home", "返回霜港", "primary")}</div>`,
        );
        break;
      case "remove":
        title("拆除建筑", `<p>返还一半初始材料，升级投入无法返还。</p>${btn("demolish", "确认拆除", "cta")}`);
        break;
      case "reset":
        if (showcase) {
          title(
            "还原繁荣体验",
            `<p>将替换当前体验进度，恢复初次体验时的骑士与港城。正式存档不受影响。</p>${btn("erase", "确认还原体验", "cta")}`,
          );
          break;
        }
        title(
          "重新开始",
          `<p>将清空本机的霜港进度、城镇和装备。旧版存档不受影响。</p>${btn("erase", "确认清空霜港存档", "cta")}`,
        );
        break;
      case "manual":
        title(
          "操作指南",
          `<p>点击地面或用 ${[10, 11, 12, 13].map(hot).join(" / ")} 移动。右键${[D.skill(s, 0, skills[0]).name, "霜旋", "指定天陨落点", "雷链", "架挡", "蓄力"][pc.right]}。F2 切换近身视角，中键拖动环视，Tab 切换目标，F3 定格拍照，F4 打开外闸布防或在守城中鸣钟。点击敌人自动追击，按住 ${hot(0)} 连续普攻。${hot(1)} 霜旋、${hot(2)} 天陨、${hot(3)} 雷链、${hot(4)} 疾步、${hot(5)} 喝药。走近光柱拾取物品，胜利后自动收取余下掉落。</p>
        <p>点击地图或按 M 选择秘境，T 回城。I 背包、K 战技、Y 敌人图鉴、G 战印、B 建城、F6 南堤街区、F7 四海航会、F8 灯下沉城、F9 战斗记录、C 街区规划、O 城政厅、U 锻造、P 横版远征、H 潮汐灯塔、Esc 暂停。滚轮缩放。城建时按 V 进入观景，用左右方向键切换视角。点击或滚轮放大，拖动取景，按 0 复位，L 切换光照。「保存风景」可下载无界面的城市图片。</p>
        <p>在秘境中按住 ${hot(7)} 蓄力，松开或蓄满发动武技。按 ${hot(6)} 正面架挡，持盾武器可继续按住抵挡，松开恢复臂力。前 0.18 秒受击可反制并反弹飞弹。持盾贴近举盾敌人时，架挡后点按 ${hot(0)} 可改用盾击，消耗本次架挡并削减对方盾耐久。蓄力时可用疾步取消。按 K 为战技升级、选择分支或在演武场练习。</p>
        <p>在行装的配装页记录装备。出战后按 ${[15, 16, 17].map(hot).join(" / ")} 或点击兵装位，即可切换随身主手和盾牌。仓库物品需回城取出。飞箭和持续武技会先结算，疾步或架挡可中断换手。</p>
        <p>在城里按 F8 前往灯下沉城。按 M 查看地图，走近设施按 <span data-keycap="9">Z</span>。打开两座引水闸，击败北侧守关者。按 T 可在脱离战斗后撤离。升降井带回全部灯髓，街巷撤离带回一半，战败或关闭游戏会失去本层未入库的灯髓。回城后在拓印工坊改造装备。</p>
        <p>开市并将议事厅升到二级后，按 F7 签航单。沿岸航行最稳，护航需要小队沿指定路线战斗。深海遇险时可亲自登船，先抢甲板上的三只货箱，再打断双腕击碎心钟。战斗胜利拿装备，船队入港结算贸易收入。</p>
        <p>按 P 训练小队至 Lv.2，进入「悬赏与战兽」签约。每五战狩猎一只头目。集齐兽印和远征材料，在驯兽场结契。副本中战兽可自动协攻，按 ${hot(14)} 能手动出击。整套配装会记住战兽。</p>
        <p>血条下的金线显示韧性伤害。连续命中，特别是第三次重击，可以破防。破防后敌人多承受 23% 伤害。按 Y 可查看攻击与受击演示。</p>
        <p>累计击败同一首领 1、3、6 次可解锁或增强战印，回城后选择一枚佩戴。街区规划可以预览商路，免费移动或互换建筑。背包中可锁定战利品，避免被自动分解。</p>
        <p>前往月沉海峡获得潮晶。建造灯塔并通关永夜王庭后，可挑战覆潮海龙。龙鳞能强化灯塔和铭刻潮刃。</p>
        <p>按 N 查看航海图。通关秘境后可探索对应遗迹，按 M 选房间行进，点亮两盏灯后到北部封印厅取回信物。三件信物能修好领航船的船钟。</p>
        <p>议事厅升至二级可在东岸造船，战斗中按 ${hot(8)} 呼叫支援。横版远征的路线决定支援类型，胜利为座舰充能。用疾步闪过攻击可在 1.8 秒内提高 35% 伤害。</p>
        <p>在横版远征中点「编队与战旗」，可用各地材料培养队员。每五战挑战首领。小队 2 级开放射手，4 级开放后援。骑士可以携带一面永久战旗。</p>
        <p>在城政厅开市，小队每胜五场推进一天。建市集和水塔，送餐给民居。码头交货可领港印，提取金库收入后可在市集采购。军需效果持续整次冒险。</p>
        <p>小队持续带回资源。用魂核升级议事厅以扩大城界，多建民居为生产建筑提供人手。点击左侧任务领取奖励。</p>${btn("menu", "返回设置", "cta")}`,
        );
        break;
    }
  }
  function clearInput(keepSpell = false) {
    if (!keepSpell) channel.clear(game);
    if (view?.frozen) FrostStill.release(view);
    if (view?.south) FrostSouth.release(view.south);
    if (view?.stroll) street.release(view, view.stroll.drag);
    if (view?.chase) FrostPursuit.release(view);
    keys.clear();
    D.lower(game);
    mouse = null;
    request = -1;
    D.cancel(game);
    charging = null;
    held = -1;
    pan = null;
    game.direction(0, 0);
    el.tip.hidden = true;
  }
  function close() {
    clearInput();
    pending = null;
    view.clearStudio();
    el.win.classList.remove("expanded", "inspecting");
    screen = "";
    el.veil.hidden = true;
    music?.sync(game, screen);
    el.content.innerHTML = "";
    el.hud.inert = false;
    $("#buildHud").inert = false;
    $("#strollHud").inert = false;
    last = performance.now();
    save();
    hud();
  }
  const views = ["", "港城全景", "灯火长街", "东部船坞", "环岛远眺", "北港灯塔"];
  const skies = ["暮色", "晴昼", "月夜"];
  let pan = null;
  function cameraInfo() {
    const zoom = view.lens.mag;
    $("#magnification").textContent = Math.round(zoom * 100) + "%";
    $("#sky").textContent = skies[view.mood] + " ↻";
    el.world.style.cursor = view.vantage ? (zoom > 1 ? "grab" : "zoom-in") : "";
    $('#optics [data-act="lens:-1"]').disabled = zoom <= 1;
    $('#optics [data-act="lens:1"]').disabled = zoom >= 3;
  }
  function viewpoint(n) {
    pan = null;
    view.vantage = n;
    cityButton();
    if (!n && view.mood) view.cityLight(0);
    view.adjustLens(1);
    $("#sight").textContent = n ? "返回地块" : "城市观景";
    $("#plotTip").hidden = !!n;
    $("#streetPlan").hidden = !!n;
    $("#streetWalk").hidden = !!n;
    $("#southPlan").hidden = !!n;
    $("#portOffice").hidden = !!n;
    $("#landmarks").hidden = !n;
    $("#cameraTools").hidden = !n;
    $("#lookout").textContent = views[n];
    cameraInfo();
  }
  async function photograph() {
    const walking = view.stroll,
      district = view.south,
      photo = view.frozen;
    const button = district
      ? $('#southHud [data-sq="snap"]')
      : photo
        ? $("#captureStill")
        : walking
          ? $('[data-act="street:snap"]')
          : $("#photograph");
    if ((!view.vantage && !walking && !photo && !district) || !button || button.disabled) return;
    const original = button.innerHTML;
    button.disabled = true;
    button.textContent = district ? "…" : "正在渲染";
    try {
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      if (
        district
          ? view.south !== district
          : photo
            ? view.frozen !== photo
            : walking
              ? view.stroll !== walking
              : !view.vantage
      )
        return;
      const title = photo
        ? "烬誓-" + FrostStill.site(game) + "-" + FrostStill.name(game, photo.all[photo.index]) + ".png"
        : "霜港-" +
          (district ? "南堤街区" : walking ? street.streets(walking) : views[view.vantage]) +
          "-" +
          skies[view.mood] +
          ".png";
      const blob = await (district ? FrostSouth.capture(district) : view.photograph());
      const a = document.createElement("a");
      const url = URL.createObjectURL(blob);
      a.download = title;
      a.href = url;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
    } catch (err) {
      console.error(err);
      say("风景导出失败，请降低画质后重试");
    } finally {
      button.disabled = false;
      button.innerHTML = original;
    }
  }
  function southPlan(at = -1) {
    if (!game.town || screen || view.south || view.stroll || view.frozen) return;
    const original = view.build;
    buildMode(true);
    $("#buildHud").hidden = true;
    $("#plotTip").hidden = true;
    FrostSouth.start(view, {
      resource,
      note,
      say,
      chime,
      save,
      snap: photograph,
      initialLot: at,
      leave: (destination, viewingLot) => {
        if (destination === "walk") {
          buildMode(true);
          street.start(view);
          street.quay(view, viewingLot);
          last = performance.now();
          return;
        }
        buildMode(destination ? false : original);
        if (destination) show(destination);
      },
    });
    last = performance.now();
  }
  function buildMode(flag) {
    if (!game.town) return;
    if (view.stroll) street.stop(view);
    view.build = flag;
    $("#game").classList.toggle("planning", flag);
    viewpoint(0);
    el.hud.hidden = flag;
    $("#buildHud").hidden = !flag;
    view.selected = -1;
    view.cameraStep(1);
    game.target = null;
    close();
  }
  function show(name, origin = -1) {
    if (game.result && name !== "result") return;
    if (name === "codex" && game.delve) {
      name = "lantern";
      origin = 1;
    }
    if (name === "lantern") {
      if (!game.town && !game.delve) return;
      if (view.build) buildMode(false);
      FrostLantern.open(game, lantern, origin >= 0 ? origin : game.delve ? 1 : 0);
    }
    if (name === "map") name = game.town ? "gates" : game.delve ? "depths" : game.trail ? "rooms" : "leave";
    if (name === "depths" || name === "provision") {
      if (!game.delve) return;
      FrostCanalChart.open(game, lantern, origin);
    }
    if (name === "rooms" && !game.trail) return;
    if (name === "quest") {
      if (game.claim()) {
        chime();
        say("任务完成 · 技能点 +1　获得城建物资");
        save();
        hud();
        return;
      }
      name = game.task[2];
    }
    const harbor = [
      "atlas",
      "bastion",
      "trade",
      "ship",
      "council",
      "ledger",
      "ending",
      "clock",
      "voyage",
      "gems",
      "credits",
      "abandon",
    ];
    if (
      !game.town &&
      [
        "yard",
        "unlearn",
        "build",
        "forge",
        "gates",
        "tide",
        "district",
        "civic",
        "city",
        "lot",
        "design",
        ...harbor,
      ].includes(name)
    ) {
      say("请先返回霜港");
      return;
    }
    if (harbor.includes(name)) {
      if (view.build) buildMode(false);
      if (["voyage", "gems", "credits", "abandon"].includes(name) && !s.saga.ending) return;
      if (name === "ending" && !s.saga.wins) return;
      FrostChronicle.open(game, chronicle, name, origin);
      if (name === "council") {
        site = s.buildings[0].site;
        view.selected = site;
        name = "lot";
      }
    }
    if (name === "build") {
      buildMode(true);
      return;
    }
    const guide = screen === "journey";
    if (
      showcase &&
      view.build &&
      ["bag", "party", "sigils", "district"].includes(name) &&
      (guide || view.vantage)
    )
      buildMode(false);
    if (name === "civic") {
      if (view.vantage) buildMode(false);
      if (!s.civic.open && !view.stroll) Object.assign(guild, FrostGuild.state());
      if (origin >= 0) Object.assign(guild, { site: origin, tab: 0 });
      else if (!s.civic.open || plots[guild.site].need > game.hall)
        guild.site = s.buildings.find((b) => b.type === 2)?.site ?? s.buildings[0].site;
    }
    if (name === "district") {
      parcelFrom = origin;
      parcelTo = -1;
    }
    if (name === "tide") {
      if (view.build) buildMode(false);
      tidePage = !s.tide.tower ? 0 : !guide && s.tide.kills && !s.tide.crest ? 2 : 1;
      rank = 1;
    }
    if (name === "codex" && !game.town) {
      const foe = game.lock || game.nearest(game.h);
      codex.zone = game.zone;
      codex.port = game.wreck?.port ?? 0;
      codex.role = game.wreck
        ? (foe?.deep ?? 4)
        : game.siege
          ? (foe?.kind ?? 2)
          : foe?.creature
            ? 5
            : game.zone >= 3
              ? 2
              : foe?.kind === 2 && game.trail
                ? 3
                : foe?.elite
                  ? 4
                  : foe?.kind || 0;
      codex.elite = foe?.elite || 1;
    }
    if (name === "reliquary") FrostReliquary.open(s, relicUI, screen);
    if (name === "quarry") FrostBounties.open(s, bounties);
    if (name === "sigils") sigilPage = s.sigil >= 0 ? s.sigil : 0;
    if (name === "battles") {
      if (!game.town) return;
      FrostBattles.open(historyUI, game, screen === "bag" && tab === 2);
    }
    if (name === "report") {
      logTab = freshReceipt ? 1 : game.town ? 0 : 2;
      freshReceipt = false;
    }
    if (name === "gates") rank = 1;
    if (name === "trade") FrostCharter.open(game, trade, origin);
    if (name === "bastion") FrostDefense.open(game, wall, origin);
    if (
      name === "yard" &&
      ((school.zone > 0 && !s.wins[school.zone - 1]) || (school.mode === 3 && !s.wins[school.zone]))
    )
      Object.assign(school, { zone: 0, mode: 0 });
    if (name === "bag" && !(screen === "reliquary" && relicUI.from === "bag")) {
      category = -1;
      bagScroll = 0;
      selected = 0;
      tab = origin === 3 ? 3 : s.bag.length ? 1 : 0;
      Object.assign(wardrobe, FrostArmory.state());
    }
    clearInput();
    screen = name;
    el.veil.hidden = false;
    music?.sync(game, screen);
    el.hud.inert = true;
    $("#buildHud").inert = true;
    $("#strollHud").inert = true;
    display();
    el.content.scrollTop = 0;
    el.win.querySelector("button:not([hidden]):not([disabled])")?.focus({ preventScroll: true });
  }
  function changeScene() {
    if (view.stroll) street.stop(view);
    view.build = false;
    view.vantage = 0;
    el.hud.hidden = false;
    $("#buildHud").hidden = true;
    $("#game").classList.remove("planning");
    view.reset();
    close();
  }
  function examine(active) {
    if (!view.inspection) return;
    el.win.classList.toggle("inspecting", active);
    const toggle = $(".loupe");
    toggle.setAttribute("aria-pressed", String(active));
    toggle.title = active ? "返回面板" : "放大模型";
    toggle.setAttribute("aria-label", toggle.title);
    el.content.scrollTop = 0;
    view.inspection.enlarge(active);
    (active ? $(".showpiece canvas") : toggle).focus({ preventScroll: true });
  }
  function expandParty(flag) {
    el.win.classList.toggle("expanded", flag);
    const toggle = $(".expand");
    toggle.setAttribute("aria-pressed", String(flag));
    toggle.title = flag ? "还原远征画面" : "放大远征画面";
    toggle.setAttribute("aria-label", toggle.title);
    el.content.scrollTop = 0;
    toggle.focus({ preventScroll: true });
  }
  function walkAction(cmd) {
    const w = view.stroll;
    if (screen || !w) return;
    if (cmd === "leave") {
      clearInput();
      street.stop(view);
      cameraInfo();
      last = performance.now();
      return;
    }
    if (cmd === "quay") {
      clearInput();
      if (!street.quay(view)) say("先在城内按 F6 开辟南堤街区");
      return;
    }
    if (cmd === "watch") {
      clearInput();
      if (!street.watch(view)) say("开市后在城政厅设立巡务署");
      return;
    }
    if (cmd === "landmark" || cmd === "meet") {
      clearInput();
      if (cmd === "meet") street.visit(view);
      else street.lookout(view);
      return;
    }
    if (cmd === "sky") {
      view.cityLight((view.mood + 1) % 3);
      w.fresh = true;
      return;
    }
    if (cmd === "snap") {
      photograph();
      return;
    }
    if (cmd === "hide") {
      w.hidden = !w.hidden;
      return;
    }
    if (cmd !== "near") return;
    const p = w.interest;
    if (!p) {
      say("靠近后面向街坊、送货车或建筑　·　按 G 拜访下一位街坊");
      return;
    }
    if (p.quay != null) {
      clearInput();
      street.stop(view);
      return southPlan(p.quay);
    }
    if (p.gate) return show("gates");
    if (p.ship) return show("atlas");
    if (p.beacon) return show("tide");
    if (p.neighbor != null) {
      guild.tab = 4;
      guild.neighbor = p.neighbor;
      return show("civic");
    }
    if (FrostWatch.running(s)) {
      const local = s.buildings.find((b) => b.site === p.site);
      const service = p.delivery?.ward ?? (local ? Art.patrol.warning(local) : -1);
      if (service >= 0) {
        Object.assign(guild, { service, site: p.delivery?.to ?? p.site, tab: 5, chronicle: false });
        return show("civic");
      }
    }
    guild.overlay = 0;
    show("civic", p.delivery?.to ?? p.site);
  }
  function act(action) {
    const [cmd, param] = action.split(":"),
      n = Number(param);
    if (cmd === "still" && !screen && !game.town && !view.build) {
      if (!view.frozen) {
        clearInput(true);
        FrostStill.start(view);
      } else if (param === "exit" || !param) {
        FrostStill.stop(view);
        clearInput();
        last = performance.now();
        hud();
      } else if (param === "save") {
        FrostReview.pause(view);
        photograph();
      } else FrostStill.act(view, param);
      return;
    }
    if (view.frozen) return;
    const building = s.buildings.find((b) => b.site === site);
    if (screen === "bag" && tab === 1) bagScroll = $(".loot-grid")?.scrollTop || 0;
    const top = el.content.scrollTop;
    if (screen === "battles" && cmd.startsWith("battle")) {
      if (cmd === "battleBack") {
        if (!historyUI.fromBag) return close();
        screen = "bag";
        tab = 2;
        display();
        el.content.scrollTop = 0;
        el.content.querySelector('[data-act="battles"]')?.focus({ preventScroll: true });
        return;
      }
      if (cmd === "battlePick") FrostBattles.pick(historyUI, s.fights, n);
      else if (cmd === "battleCompare" && (n === -1 || (s.fights[n] && n !== historyUI.index)))
        historyUI.compare = n;
      else if (cmd === "battleMode") {
        historyUI.gear = n === 1;
        historyUI.vigil = n === 2;
      } else if (cmd === "battleSlot" && A.slots[n]) historyUI.slot = n;
      else return;
      refreshLedger(false);
      if (cmd === "battleCompare") $("#battleCompare")?.focus({ preventScroll: true });
      return;
    }
    if (screen === "bag" && tab === 0 && cmd.startsWith("loom")) {
      const button = document.activeElement?.dataset?.act;
      const result = FrostLoom.act(game, view, wardrobe, cmd, n, { say, chime });
      if (!result) return;
      if (result === "save") save();
      display();
      el.content.scrollTop = cmd === "loomOpen" || !wardrobe.loom ? 0 : top;
      const focus = !wardrobe.loom
        ? "loomOpen"
        : cmd === "loomOpen"
          ? "loomsymbol:" + wardrobe.loom.draft.symbol
          : button;
      if (focus)
        Array.from(el.content.querySelectorAll("button"))
          .find((b) => b.dataset.act === focus && !b.disabled)
          ?.focus({ preventScroll: true });
      return;
    }
    if (screen === "bag" && tab === 7 && cmd.startsWith("soul") && wardrobe.soul) {
      const button = document.activeElement?.dataset?.act;
      if (FrostSoulbook.act(game, wardrobe.soul, cmd, param, { say, chime })) {
        if (cmd === "soulOK") view.dress();
        save();
      }
      wardrobe.slot = FrostHeritage.forms[wardrobe.soul.id].slot;
      display();
      el.content.scrollTop = top;
      if (button)
        Array.from(el.content.querySelectorAll("button"))
          .find((b) => b.dataset.act === button && !b.disabled)
          ?.focus({ preventScroll: true });
      return;
    }
    if (screen === "bag" && tab === 6 && cmd.startsWith("star") && wardrobe.board) {
      const button = document.activeElement?.dataset?.act;
      if (FrostAstrolabe.act(game, wardrobe.board, cmd, param, { say, chime })) save();
      display();
      el.content.scrollTop = top;
      if (button)
        Array.from(el.content.querySelectorAll("button"))
          .find((el) => el.dataset.act === button && !el.disabled)
          ?.focus({ preventScroll: true });
      return;
    }
    if (screen === "bag" && tab === 5 && cmd.startsWith("kit")) {
      const result = L.act(game, wardrobe, cmd, param, { say, chime, view });
      if (result === "focus") return;
      if (result === "save") save();
      display();
      el.content.scrollTop = top;
      const field = $("#kitName");
      if (field && !field.disabled && (cmd === "kitEdit" || cmd === "kitPick")) {
        field.focus({ preventScroll: true });
        field.select();
      }
      return;
    }
    if (screen === "reliquary" && cmd.startsWith("dig")) {
      if (cmd === "digBack") return show(relicUI.from);
      if (cmd === "digMove") return view.inspection?.replay((sample) => ({ sample }), 1.89);
      if (FrostReliquary.act(game, relicUI, view, cmd, param, { say, chime })) {
        save();
        if (cmd === "digStart") return show("party");
      }
      refreshLedger(cmd === "digInspect");
      return;
    }
    if (screen === "quarry" && cmd.startsWith("hunt")) {
      if (FrostBounties.act(game, bounties, cmd, n, { say, chime })) {
        save();
        if (cmd === "huntSign") return show("party");
      }
      refreshLedger(cmd === "huntRoad" || cmd === "huntMode");
      return;
    }
    if (screen === "camp" && cmd.startsWith("camp") && cmd !== "camp") {
      if (FrostCamp.act(game, camp, cmd, param, { say, chime })) {
        if ((cmd === "campRaise" || (cmd === "campTrain" && param.startsWith("banner,"))) && game.town)
          view.raiseStandard();
        save();
      }
      refreshLedger(cmd === "campTab");
      return;
    }
    if (cmd === "coReport" && game.wreck && game.result) {
      const { port } = game.wreck;
      game.home();
      changeScene();
      show("trade", port);
      return;
    }
    if (cmd === "wallReport" && game.siege && game.result) {
      const rank = game.rank;
      game.home();
      changeScene();
      show("bastion", rank);
      return;
    }
    if (cmd === "rally") {
      if (!screen && FrostBastion.call(game)) hud();
      return;
    }
    if (screen === "bag" && cmd === "honors" && game.town) return show("bastion", "honors");
    if (game.delve && /^dp[A-Z]/.test(cmd)) {
      return FrostCanalChart.act(game, lantern, screen, cmd, n, {
        changeScene,
        show,
        say,
        close,
        display,
        save,
        hud,
      });
    }
    if (cmd === "rwWorkshop" || cmd === "rwFrom" || cmd === "rwWear") {
      if (!game.town) return say("回到霜港后才能拓印");
      show("lantern", 3);
      if (cmd !== "rwWorkshop") {
        FrostRubbings.open(game, lantern, cmd === "rwWear" ? 1 : 0, n);
        refreshLedger(true);
        document.querySelector(".rw-source .chosen")?.scrollIntoView({ block: "nearest" });
      }
      return;
    }
    if (screen === "lantern" && /^rw[A-Z]/.test(cmd)) {
      return FrostRubbings.act(game, lantern, cmd, n, { view, save, refreshLedger, say, chime });
    }
    if (screen === "lantern" && /^ln[A-Z]/.test(cmd)) {
      return FrostLantern.act(game, view, lantern, cmd, n, { say, chime, changeScene, refreshLedger });
    }
    if (screen === "trade" && /^co[A-Z]/.test(cmd)) {
      if (cmd === "coMarket") {
        guild.tab = 2;
        return show("civic");
      }
      if (cmd === "coRescue") {
        const id = s.civic.convoy?.legs[trade.port]?.id;
        if (game.rescue(trade.port, id, trade.rank)) {
          changeScene();
          save();
        } else {
          say("货船已离开海眼，请查看航单");
          refreshLedger(true);
        }
        return;
      }
      if (FrostCharter.act(game, trade, cmd, n, { say, chime })) {
        save();
        hud();
      }
      refreshLedger(["coTab", "coPort", "coBack", "coReview", "coOK", "coLoss", "coSell"].includes(cmd));
      return;
    }
    if (screen === "bastion" && cmd.startsWith("wall")) {
      if (cmd === "wallGo") {
        if (game.enter(FrostBastion.zone, wall.rank)) changeScene();
        return;
      }
      if (wall.rack?.drive?.(cmd, n)) return;
      if (wall.id === -2 && view.inspection) {
        if (cmd === "wallTurn") return view.inspection.turn(Math.PI);
        wall.angle = view.inspection.angle();
      }
      if (FrostDefense.act(game, wall, cmd, n, { say, chime })) {
        if (cmd === "wallWear") view.dress();
        save();
      }
      refreshLedger(["wallSlot", "wallRack", "wallWorkshop", "wallBack", "wallHonors"].includes(cmd));
      return;
    }
    if (screen === "civic" && cmd.startsWith("port") && cmd !== "portLot") {
      if (FrostGuild.act(game, guild, cmd, param, { say, chime })) {
        view.refreshCity();
        save();
      }
      refreshLedger(["portTab", "portFound", "portManage"].includes(cmd));
      return;
    }
    switch (cmd) {
      case "south":
        return southPlan();
      case "stroll":
        if (!view.build || screen || view.stroll) return;
        clearInput();
        street.start(view);
        last = performance.now();
        return;
      case "street":
        walkAction(param);
        return;
      case "close":
        if (!game.result) close();
        return;
      case "panorama":
        if (view.build) viewpoint(view.vantage ? 0 : 1);
        return;
      case "angle":
        if (view.vantage) {
          const count = views.length - (s.tide.tower ? 1 : 2);
          viewpoint(1 + ((view.vantage - 1 + n + count) % count));
        }
        return;
      case "light":
        if (view.vantage) {
          view.cityLight((view.mood + 1) % skies.length);
          cameraInfo();
        }
        return;
      case "lens":
        if (view.vantage) {
          if (n === 0) view.adjustLens(1);
          else view.zoomAt(0.25 * n);
          cameraInfo();
        }
        return;
      case "photograph":
        photograph();
        return;
      case "cancelBuild":
        buildMode(false);
        return;
      case "examine":
        examine(!el.win.classList.contains("inspecting"));
        return;
      case "species":
        if (screen !== "codex" || !zones[n]) return;
        codex.zone = n;
        if (n === FrostWreck.zone) codex.role = 4;
        else if (n > 2) codex.role = 2;
        break;
      case "role":
        if (
          screen !== "codex" ||
          !Number.isInteger(n) ||
          n < 0 ||
          n > 5 ||
          (codex.zone === FrostWreck.zone ? n > 4 : codex.zone === FrostBastion.zone ? n > 2 : codex.zone > 2)
        )
          return;
        codex.role = n;
        break;
      case "water":
        if (screen !== "codex" || codex.zone !== FrostWreck.zone || !FrostConvoy.routes[n]) return;
        codex.port = n;
        break;
      case "affix":
        if (screen !== "codex" || n < 1 || n > 3) return;
        codex.elite = n;
        break;
      case "replay":
        if (screen === "codex") FrostCodex.replay(view, codex, n);
        return;
      case "detail":
        view.inspection?.magnify(n);
        return;
      case "spin":
        view.inspection?.turn((n * Math.PI) / 4);
        return;
      case "aid":
        s.saga.aid = !s.saga.aid;
        say(s.saga.aid ? "战斗援助已开启 · 远航除外" : "已切换标准战斗");
        break;
      case "logTask":
        if (game.task[3]) {
          show("quest");
          show("atlas");
        } else show("quest");
        return;
      case "isle":
        if (Number.isInteger(n) && n >= 0 && n <= 5) show("atlas", n);
        return;
      case "chartRank":
        chronicle.rank = clamp(chronicle.rank + n, 1, 1 + game.clears(chronicle.index - 1));
        break;
      case "chartEnter":
      case "explore":
        if (cmd === "explore" ? game.explore(n, chronicle.rank) : game.enter(n, chronicle.rank))
          changeScene();
        return;
      case "travel": {
        const room = game.trail?.rooms[n];
        if (room?.known && T.travel(game, room)) close();
        return;
      }
      case "berth":
        buildMode(true);
        viewpoint(3);
        return;
      case "flag":
      case "crest":
        chronicle[cmd] = n;
        break;
      case "hull":
        chronicle.ship = n;
        break;
      case "paint":
      case "commission":
        if (!V.commission(game, chronicle.flag, chronicle.crest, cmd === "commission")) {
          say("物资或议事厅等级不足，检查船坞清单");
          return;
        }
        view.city();
        chronicle.ship = s.saga.ship;
        chime();
        say(cmd === "commission" ? V.hulls[s.saga.ship] + " 已停靠东岸" : "船帆与纹章已更新");
        break;
      case "chase":
        if (screen || game.town || game.result || view.build) return;
        if (view.chase) FrostPursuit.stop(view, true);
        else FrostPursuit.start(view, true);
        mouse = null;
        syncMovement();
        say(view.chase ? "近身视角 · 中键环视　滚轮缩放　Tab 切换目标" : "俯视战场");
        hud();
        return;
      case "cycle":
        if (screen || game.town || game.result) return;
        FrostChase.cycle(game, view.chase);
        hud();
        return;
      case "pact":
        if (screen || game.town || game.result) return;
        if (!game.pet) say("按 P 进入悬赏与战兽，在驯兽场选择一只战兽。");
        else if (game.command()) hud();
        return;
      case "signal":
        if (screen || game.town || game.result) return;
        if (game.dispatch()) hud();
        return;
      case "nextChart":
      case "continueRun":
      case "watchEnd":
        if (!game.result) return;
        game.home();
        changeScene();
        show(cmd === "nextChart" ? "atlas" : cmd === "watchEnd" ? "ending" : "voyage");
        return;
      case "ringBell":
        if (!V.homecoming(game)) return;
        view.city();
        [261.63, 329.63, 392, 523.25, 493.88, 392, 523.25].forEach((freq, i) =>
          note(freq, freq, 1.57, "sine", 0.126, 0.273 * i),
        );
        say("船队已归港　·　星尘 +4");
        break;
      case "depth":
        chronicle.depth = clamp(chronicle.depth + n, 1, Math.min(V.maximum, s.saga.best + 1));
        break;
      case "weigh":
        if (!V.start(game, chronicle.depth)) return;
        chime();
        break;
      case "leg":
        if (game.sail(n)) changeScene();
        return;
      case "boon":
        if (!V.choose(game, n)) return;
        chime();
        break;
      case "endRun":
        if (V.abandon(game)) {
          save();
          show("voyage");
        }
        return;
      case "socket":
        if (!V.socket(game, n)) {
          say("星尘或物资不足");
          return;
        }
        chime();
        say(V.gems[n].name + " 已镶嵌");
        break;
      case "feedback":
        view.feedbackMode(n);
        break;
      case "quality":
        view.qualityMode(n);
        break;
      case "upgradeGear":
        if (game.forge(n)) {
          view.dress();
          chime();
          say("装备强化成功");
        }
        break;
      case "openBench":
        show("bag", 3);
        return;
      case "outfit":
        if (screen !== "bag" || !s.equip[n]) return;
        wardrobe.slot = n;
        if (
          (n !== 0 && (wardrobe.recipe === 3 || wardrobe.recipe === 7)) ||
          (n !== 3 && wardrobe.recipe === 4) ||
          (n !== 1 && wardrobe.recipe === 5) ||
          (n !== 9 && wardrobe.recipe === 6)
        ) {
          wardrobe.recipe = 0;
          wardrobe.focus = false;
        }
        wardrobe.style = wardrobe.operation = null;
        if (tab === 1 || tab === 2) tab = 0;
        break;
      case "polish":
        if (screen !== "bag" || tab !== 0 || !A.surface(wardrobe.slot)[n]) return;
        wardrobe.style = { ...wardrobe.style, polish: n };
        break;
      case "form":
      case "finish":
        if (screen !== "bag" || tab !== 0 || !(cmd === "finish" ? A.dyes[n] : A.names[wardrobe.slot][n]))
          return;
        wardrobe.style = { ...wardrobe.style, [cmd === "form" ? "skin" : "dye"]: n };
        break;
      case "fitFocus":
        wardrobe.focus = !wardrobe.focus;
        break;
      case "testCut":
        if (screen !== "bag" || !(tab === 0 || (tab === 3 && wardrobe.recipe === 3))) return;
        if (wardrobe.focus) {
          wardrobe.focus = false;
          display();
        }
        FrostArmory.cut(view);
        return;
      case "resetFit":
        wardrobe.style = null;
        break;
      case "applyFit": {
        if (screen !== "bag" || tab !== 0 || !wardrobe.style) return;
        const i = wardrobe.slot;
        const next = { ...A.profile(s.equip[i]), ...wardrobe.style };
        if (A.refit(game, i, next.skin, next.dye, next.polish)) {
          view.dress();
          say(
            "已保存 · " +
              A.names[i][next.skin] +
              " · " +
              A.dyes[next.dye][0] +
              " · " +
              A.surface(i)[next.polish][0],
          );
        }
        wardrobe.style = null;
        break;
      }
      case "headAngle":
      case "headFace":
      case "headShot":
        if (
          screen !== "bag" ||
          tab !== 3 ||
          wardrobe.recipe !== 7 ||
          !Number.isInteger(n) ||
          n < 0 ||
          n > (cmd === "headFace" ? 4 : 2)
        )
          return;
        wardrobe[cmd] = n;
        break;
      case "headFire":
        if (screen !== "bag" || tab !== 3 || wardrobe.recipe !== 7) return;
        if (!wardrobe.focus) {
          wardrobe.focus = true;
          display();
        }
        view.inspection?.replay((u) => ({ shot: u }), 1.52);
        return;
      case "fitBow":
        if (screen !== "bag" || tab !== 3 || wardrobe.recipe !== 7 || !game.town || wardrobe.slot !== 0)
          return;
        if (!A.refit(game, 0, 3, A.profile(s.equip[0]).dye)) return;
        view.dress();
        say("已换成长弓 · 箭镞可试装");
        break;
      case "rimTest":
        if (screen !== "bag" || tab !== 3 || wardrobe.recipe !== 6 || !Number.isInteger(n) || n < 0 || n > 4)
          return;
        wardrobe.rimTest = n;
        wardrobe.rimAim = null;
        break;
      case "padTest":
        if (screen !== "bag" || tab !== 3 || wardrobe.recipe !== 5 || !A.lining.moves[n]) return;
        wardrobe.pressTest = n;
        display();
        FrostArmory.testPad(view, wardrobe);
        return;
      case "testSole": {
        if (screen !== "bag" || tab !== 3 || wardrobe.recipe !== 4 || !s.sound) return;
        const id = wardrobe.operation?.act === "sole" ? wardrobe.operation.n : A.traction.worn(game);
        const floor = ["stone", "ice", "deck", "earth"][wardrobe.floor];
        if (!floor) return;
        audioOn();
        music?.fitting(id, floor);
        if (view.feedback)
          $("#proofPrint")?.animate(
            [
              { transform: "rotate(-14deg) scale(.84)" },
              { transform: "rotate(-4deg) scale(1.07)" },
              { transform: "rotate(-12deg)" },
            ],
            { duration: 332, iterations: 2 },
          );
        return;
      }
      case "flipSole":
        if (screen !== "bag" || tab !== 3 || wardrobe.recipe !== 4 || !wardrobe.focus) return;
        wardrobe.underside = !wardrobe.underside;
        break;
      case "footing":
        if (
          screen !== "bag" ||
          tab !== 3 ||
          wardrobe.recipe !== 4 ||
          !Number.isInteger(n) ||
          !A.traction.grounds[n]
        )
          return;
        wardrobe.floor = n;
        break;
      case "recipe":
        if (screen !== "bag" || tab !== 3 || !Number.isInteger(n) || n < 0 || n > 7) return;
        if (n === 6) {
          wardrobe.slot = 9;
          wardrobe.rimAim = null;
        }
        if (n === 5) wardrobe.slot = 1;
        if (n === 3 || n === 7) wardrobe.slot = 0;
        if (n === 4) {
          wardrobe.slot = 3;
          wardrobe.underside = false;
          wardrobe.floor = A.traction.group(A.traction.paving(game, game.h.x, game.h.z));
        }
        wardrobe.focus = n >= 3;
        wardrobe.recipe = n;
        wardrobe.operation = null;
        break;
      case "family":
        if (!A.sets[n]) return;
        wardrobe.family = n;
        break;
      case "craft":
        if (screen !== "bag" || tab !== 4 || !A.craft(game, wardrobe.slot, wardrobe.family)) return;
        selected = s.bag.length - 1;
        Object.assign(wardrobe, L.state());
        category = -1;
        bagScroll = 10000;
        tab = 1;
        say("锻造完成　·　" + gearName(s.bag[selected]));
        chime();
        break;
      case "head":
        if (
          screen !== "bag" ||
          tab !== 3 ||
          wardrobe.slot !== 0 ||
          wardrobe.recipe !== 7 ||
          !A.fletching.valid(n)
        )
          return;
        wardrobe.operation = { act: "head", n };
        break;
      case "edging":
      case "lining":
      case "sole":
      case "weight":
      case "bore":
      case "setStone":
      case "removeStone":
      case "letter":
      case "refine": {
        if (
          screen !== "bag" ||
          tab !== 3 ||
          (!game.town && cmd !== "weight" && cmd !== "sole" && cmd !== "lining" && cmd !== "edging")
        )
          return;
        if (wardrobe.recipe === 7) return;
        if ((cmd === "edging") !== (wardrobe.recipe === 6)) return;
        if ((cmd === "lining") !== (wardrobe.recipe === 5)) return;
        if ((cmd === "sole") !== (wardrobe.recipe === 4)) return;
        if ((cmd === "weight") !== (wardrobe.recipe === 3)) return;
        const index = cmd === "bore" ? 0 : n;
        if (!A.quote(game, wardrobe.slot, cmd, index)) return;
        wardrobe.operation = { act: cmd, n: index };
        break;
      }
      case "clearWeight":
      case "decline":
        wardrobe.operation = null;
        break;
      case "temper": {
        const q = wardrobe.operation;
        if (screen !== "bag" || tab !== 3 || !q) return;
        if (A.temper(game, wardrobe.slot, q.act, q.n)) {
          view.dress();
          chime();
          if (q.act !== "weight") say("加工完成　·　" + gearName(s.equip[wardrobe.slot]));
        }
        wardrobe.operation = null;
        break;
      }
      case "train":
        if (screen !== "bag" || tab !== 2 || !A.train(game, n)) return;
        note(343, 721, 0.153);
        break;
      case "untrain":
        if (screen !== "bag" || tab !== 2 || !A.respec(game)) return;
        say("属性点已全数返还");
        break;
      case "tab":
        if (screen !== "bag" || !Number.isInteger(n) || n < 0 || n > 7) return;
        wardrobe.soul = null;
        wardrobe.loom = null;
        if (wardrobe.board) {
          wardrobe.board.ask = false;
          wardrobe.board.drag = null;
          if (!wardrobe.board.history.length) wardrobe.board = null;
        }
        if (tab === 1 && L.source(s, wardrobe)[selected])
          wardrobe.slot = L.source(s, wardrobe)[selected].slot;
        Object.assign(wardrobe, { stored: false, query: "", order: 0, mode: "" });
        wardrobe.style = wardrobe.operation = null;
        wardrobe.focus = false;
        if (wardrobe.recipe >= 3) wardrobe.recipe = 0;
        tab = n;
        category = -1;
        bagScroll = 0;
        selected = 0;
        break;
      case "store":
        if (screen !== "bag" || tab !== 1 || (n === 1 && !game.town)) return;
        wardrobe.stored = n === 1;
        wardrobe.query = "";
        category = -1;
        filterLoot();
        break;
      case "findLoot":
        wardrobe.query = $("#lootQuery").value.trim().slice(0, 24);
        filterLoot();
        break;
      case "clearLoot":
        wardrobe.query = "";
        category = -1;
        filterLoot();
        break;
      case "sortLoot":
        wardrobe.order = (wardrobe.order + 1) % 4;
        filterLoot();
        break;
      case "relocate": {
        if (screen !== "bag" || tab !== 1) return;
        const ids = n === -1 ? L.listed(s, wardrobe, category) : [n];
        if (!K.transfer(game, wardrobe.stored, ids)) return;
        say((wardrobe.stored ? "已取回 " : "已存入私库 ") + ids.length + " 件装备");
        filterLoot(n);
        break;
      }
      case "category":
        category = n;
        filterLoot();
        break;
      case "lockItem":
        if (game.lockItem(n, wardrobe.stored)) {
          say(L.source(s, wardrobe)[n].locked ? "已锁定 · 不会自动分解" : "已解除手动锁定");
          if (wardrobe.query) filterLoot(n);
        }
        break;
      case "select":
        selected = n;
        break;
      case "wear":
        if (screen !== "bag" || tab !== 1 || !L.source(s, wardrobe)[n]) return;
        selected = L.source(s, wardrobe)[n].slot;
        wardrobe.slot = selected;
        wardrobe.style = wardrobe.operation = null;
        if (!game.equip(n, wardrobe.stored)) return;
        tab = 0;
        view.dress();
        say("已更换装备");
        break;
      case "scrap":
        if (wardrobe.stored || !game.salvageQuote(n).targets.length) return;
        discard = n;
        show("scrap");
        return;
      case "confirmScrap":
        if (!game.salvage(discard)) return;
        say("已分解，材料已入库");
        filterLoot();
        if (selected < 0) {
          category = -1;
          wardrobe.query = "";
          filterLoot();
        }
        screen = "bag";
        break;
      case "backLoot":
        screen = "bag";
        break;
      case "skillTab":
        school.skill = n;
        break;
      case "skillPath":
        if (D.select(game, school.skill, n)) chime();
        break;
      case "clearSkills":
        if (D.reset(game)) chime();
        screen = "book";
        break;
      case "practiceZone":
        school.zone = n;
        if (school.mode === 3 && !s.wins[n]) school.mode = 0;
        break;
      case "practiceMode":
        school.mode = n;
        break;
      case "practiceRange":
        if (D.practice(game, school.zone, 5, false, true)) changeScene();
        return;
      case "practiceShoot":
        if (school.mode === 1 && D.shoot(game, school.zone)) changeScene();
        return;
      case "loanHead": {
        const r = game.practice?.shooting;
        const count = FrostFletching.styles.length;
        if (r && D.shoot(game, game.zone, (r.head + (n === 1 ? 1 : -1) + count) % count)) changeScene();
        return;
      }
      case "leadGuide": {
        const r = game.practice?.shooting;
        if (r) r.guided = !r.guided;
        return;
      }
      case "practiceRam":
        school.ram = !school.ram;
        school.cannon = false;
        break;
      case "practiceGuns":
        school.ram = false;
        school.cannon = !school.cannon;
        break;
      case "practiceProfile":
        school.profile = !school.profile;
        break;
      case "wardRead": {
        const r = game.practice?.relay;
        if (r?.answers[n] && game.practice.finished != null) {
          r.selected = n;
          hud();
        }
        return;
      }
      case "practiceRelay":
        if (school.mode === 2 && D.rotation(game, school.zone)) changeScene();
        return;
      case "practiceStart":
        if (
          school.mode === 9 && school.ram
            ? D.batter(game, school.zone)
            : school.mode === 9 && school.cannon
              ? D.artillery(game, school.zone)
              : D.practice(game, school.zone, school.mode, false, false, school.profile)
        )
          changeScene();
        return;
      case "leadTempo":
      case "duelTempo":
        if (
          game.practice?.relay ||
          game.practice?.shooting ||
          (game.practice?.mode === 4 && game.zone <= 2) ||
          [3, 6, 8, 9].includes(game.practice?.mode)
        )
          game.practice.slow = !game.practice.slow;
        return;
      case "practiceTarget":
        if (D.switchTarget(game, n)) changeScene();
        return;
      case "practiceReset":
        if (game.practice && D.practice(game, game.zone, game.practice.mode, true)) changeScene();
        return;
      case "learn":
        school.skill = n;
        if (D.advance(game, n)) chime();
        break;
      case "sigilPage":
        sigilPage = n;
        break;
      case "equipMark":
        if (game.equipSigil(n)) {
          chime();
          say(n < 0 ? "战印已卸下" : "已佩戴 · " + Frost.sigils[n].name);
        }
        break;
      case "tidePage":
        tidePage = n;
        break;
      case "logTab":
        logTab = n;
        break;
      case "sail":
        game.setRoute(3);
        s.paused = false;
        s.mini = true;
        say("小队已启航 · 胜利后自动收取潮晶");
        break;
      case "improve":
        if (!game.improveTide(param)) return;
        if (param === "tower") view.city();
        else view.dress();
        chime();
        say(param === "tower" ? "北港灯塔已点亮" : "潮刃铭刻成功");
        break;
      case "lookout":
        if (!s.tide.tower) return;
        buildMode(true);
        viewpoint(5);
        return;
      case "dye":
        if (!game.dye(n)) return;
        if (s.tide.crest) view.dress();
        if (s.tide.tower) view.city();
        say("灯火与潮刃配色 · " + Frost.styles[n]);
        break;
      case "rank":
        rank += n;
        break;
      case "enter":
        if (game.enter(n, rank)) changeScene();
        return;
      case "retry": {
        if (game.leg) return;
        const { zone, rank: level, trail, wreck } = game;
        if (wreck && game.result === "victory") return;
        game.home();
        if (wreck) game.rescue(wreck.port, wreck.id, level);
        else if (trail) game.explore(zone, level);
        else game.enter(zone, level);
        changeScene();
        return;
      }
      case "home":
        game.home();
        changeScene();
        return;
      case "route":
        if (game.setRoute(n)) {
          say("已切换远征路线");
        }
        break;
      case "expand":
        expandParty(!el.win.classList.contains("expanded"));
        return;
      case "toggleMini":
        s.mini = !s.mini;
        close();
        return;
      case "pauseParty":
        s.paused = !s.paused;
        break;
      case "recruit":
        if (game.recruit()) chime();
        break;
      case "startMove":
        show("district", site);
        return;
      case "clearParcel":
        parcelFrom = parcelTo = -1;
        break;
      case "parcel":
        if (parcelFrom < 0) {
          if (!s.buildings.some((b) => b.site === n)) return;
          parcelFrom = n;
        } else if (parcelFrom === n) parcelFrom = parcelTo = -1;
        else if (parcelTo === n) parcelTo = -1;
        else if (game.layout(parcelFrom, n)) parcelTo = n;
        break;
      case "moveParcel":
        if (!game.relocate(parcelFrom, parcelTo)) return;
        view.selected = parcelTo;
        view.city();
        parcelFrom = parcelTo = -1;
        chime();
        say("街区已调整 · 商路收益已更新");
        break;
      case "supplies":
        guild.tab = 3;
        show("civic");
        return;
      case "portFocus":
        show("civic", site);
        return;
      case "catalog":
        guild.plans = n;
        break;
      case "portLot":
      case "lot":
        guild.plans = cmd === "portLot" ? 1 : 0;
        site = n;
        view.selected = n;
        show("lot");
        return;
      case "plan":
        design = { type: n, style: 0, skin: plans[n].roof, turn: 0 };
        show("design");
        return;
      case "remodel":
        design = { ...building };
        show("design");
        return;
      case "skin":
        design.skin = n;
        break;
      case "ornament":
        design.ornament = n;
        break;
      case "style":
        design.style = n;
        break;
      case "turn":
        design.turn = (design.turn + n + 4) % 4;
        break;
      case "construct":
        if (building) Object.assign(building, design);
        else if (!game.build(site, design)) return;
        cityChange("建筑已落成");
        return;
      case "upgradeSite":
        if (game.upgrade(building)) cityChange("建筑升级成功");
        return;
      case "demolish":
        if (game.remove(building)) cityChange("已拆除并回收材料");
        return;
      case "fullscreen":
        toggleFullscreen();
        return;
      case "adjust": {
        const [name, value] = param.split(",");
        if (PC.setting(pc, name, Number(value))) storePC();
        request = -1;
        break;
      }
      case "rebind":
        request = request === n ? -1 : n;
        break;
      case "defaultKeys":
        pc.keys = PC.defaults.slice();
        request = -1;
        storePC();
        break;
      case "zoom":
        s.zoom = clamp(s.zoom + 0.1 * n, 0.7, 1.5);
        say("视野 " + Math.round(s.zoom * 100) + "%");
        break;
      case "music":
        s.music = n;
        audioOn();
        break;
      case "sound":
        s.sound = !s.sound;
        audioOn();
        if (s.sound) chime();
        break;
      case "pickSave":
        $("#restoreFile").click();
        return;
      case "exportSave":
        vault.download(s);
        return;
      case "undoSave":
        try {
          pending = vault.prior(localStorage, Date.now());
        } catch {
          pending = null;
        }
        if (pending) show("restore");
        else say("未找到可用的本地备份");
        return;
      case "harborKit": {
        if (!showcase || screen !== "elite" || !pending?.saga.ending || !game.town) return;
        const trial = new Frost.World(pending);
        const v = FrostKits.preview(trial, n);
        if (v?.cost === 0 && FrostKits.apply(trial, n)) elite();
        return;
      }
      case "harborProfile":
      case "elite": {
        if (!showcase || screen !== "journey" || !game.town) return;
        const now = Date.now();
        pending = Frost.load($(cmd === "elite" ? "#eliteProfile" : "#harborProfile").textContent, now);
        pending.time = now;
        pending.sound = s.sound;
        pending.music = s.music;
        show("elite");
        return;
      }
      case "applySave":
        applySave();
        return;
      case "save":
        say(save() ? "进度已保存在本机" : "无法保存，请检查本机存储");
        return;
      case "erase":
        corrupt = false;
        freshReceipt = false;
        s = newCampaign(Date.now());
        game = new Frost.World(s, event);
        view.game = game;
        changeScene();
        if (showcase) tour();
        return;
      default:
        show(cmd);
        return;
    }
    save();
    display();
    el.content.scrollTop = [
      "sigilPage",
      "tidePage",
      "backLoot",
      "confirmScrap",
      "tab",
      "outfit",
      "craft",
      "setStone",
      "removeStone",
      "letter",
      "refine",
      "weight",
      "sole",
      "lining",
      "edging",
      "head",
      "recipe",
      "bore",
    ].includes(cmd)
      ? 0
      : top;
    if (cmd === "parcel")
      el.content.querySelector('[data-act="parcel:' + n + '"]')?.focus({ preventScroll: true });
  }
  function cityChange(msg) {
    view.city();
    cityButton();
    close();
    chime();
    say(msg);
  }
  function hud() {
    const h = game.h,
      a = game.attributes;
    $("#lv").textContent = s.level;
    for (const [id, n, m] of [
      ["health", h.hp, a.hp],
      ["mana", Math.floor(h.mp), 100],
    ]) {
      $("#" + id + " i").style.width = (n / m) * 100 + "%";
      $("#" + id + " span").textContent = n + " / " + m;
    }
    const worn = $("#wornSigil");
    worn.hidden = s.sigil < 0;
    if (!worn.hidden) {
      const info = Frost.sigils[s.sigil];
      worn.textContent = info.name.slice(0, 2);
      worn.style.setProperty("--ink", zones[s.sigil].color);
      worn.title = info.name + " Lv." + Frost.sigilRank(game.clears(s.sigil)) + " · " + info.detail;
      if (!game.town) worn.title += "　·　本场触发 " + game.triggers + " 次";
      worn.setAttribute("aria-label", worn.title);
    }
    $("#ward").hidden = !h.ward;
    $("#ward b").textContent = h.ward;
    $("#ward").title = FrostRelics.active(s, 3)?.form
      ? "回潮漏与海峡小队共用潮汐护盾"
      : "海峡小队 · 潮汐护盾";
    $("#ward").setAttribute("aria-label", "潮汐护盾 " + h.ward);
    $("#xp i").style.width = Math.min(100, (s.xp / game.next) * 100) + "%";
    $("#objective").hidden = !game.town;
    $("#objective strong").textContent = game.task[0];
    $("#objective span").textContent = game.task[3] ? "已完成 · 点击领取奖励" : game.task[1];
    $("#objective").classList.toggle("ready", !!game.task[3]);
    const boss = game.enemies.find((e) => e.kind === 2);
    const meter = $("#bossMeter");
    meter.hidden = !boss;
    $("#place").classList.toggle("duel", !!boss);
    $("#place").classList.toggle("encounter", !game.town);
    const announcing = !game.town && game.intro > 0.02;
    let info = game.town
      ? showcase
        ? "繁荣体验"
        : "安全区"
      : announcing
        ? waveIntro
        : "第 " + game.rank + " 阶 · " + game.wave + " / 3";
    if (boss) {
      const ratio = clamp(boss.hp / boss.max, 0, 1),
        rage = game.delve ? !!boss.phase : game.wreck ? game.wreck.fury : ratio < Frost.enrageAt;
      meter.classList.toggle("rage", rage);
      meter.setAttribute("aria-valuemax", boss.max);
      meter.setAttribute("aria-valuenow", Math.max(0, boss.hp));
      meter.style.setProperty(
        "--phase",
        (game.delve?.map ? 0.496 : game.wreck ? 0.51 : Frost.enrageAt) * 100 + "%",
      );
      meter.querySelector("i").style.width = ratio * 100 + "%";
      meter.querySelector("span").textContent = boss.hp + " / " + boss.max;
      if (announcing) info = zones[game.zone].name + " · 第 " + game.rank + " 阶";
      else if (game.zone === 3) {
        const intent = boss.intent;
        const clue = { fan: "吐息 · 向两侧闪避", dive: "俯冲 · 离开红圈", ring: "浪墙 · 疾步穿越" };
        info = intent ? clue[intent.shape] : "第 " + game.rank + " 阶 · " + (rage ? "狂暴" : "海龙讨伐");
      } else if (rage) info += " · 狂暴";
    }
    let region = game.town ? "霜港城" : boss ? zones[game.zone].boss : zones[game.zone].name;
    const trail = game.trail;
    if (trail) {
      const area = T.regions[game.zone];
      region = boss ? area.keeper : area.name;
      if (!announcing) {
        const room = trail.rooms[trail.active];
        info = room
          ? boss
            ? "守护者" + (boss.hp / boss.max < Frost.enrageAt ? " · 狂暴" : "")
            : "清除" + T.kinds[room.kind][0] + "守卫 · 剩 " + game.enemies.length
          : trail.lamps === 2
            ? "前往北部封印厅"
            : "引航灯 " + trail.lamps + " / 2　·　探索 " + trail.visited + " / 9";
      }
    }
    if (trail && boss?.castTime > 0) info = T.specials[game.zone][0] + " · 破防可打断";
    FrostDefense.hud(game, $("#wallWatch"));
    if (game.wreck) {
      if (!announcing) info = FrostCharter.hint(game);
      if (boss && boss.shield) meter.querySelector("span").textContent = "钟壳护体　·　先断双腕";
    }
    if (game.siege && !announcing) {
      const wind = boss?.aim;
      info = wind
        ? ["断桩钳 · 侧闪或架挡", "雷螺炮 · 入圈格挡", "撞城 · 破防打断", "沉船齐射 · 拦截炮火"][wind.kind]
        : FrostBastion.fronts[game.rank - 1].name +
          "　·　" +
          (game.siege.broken ? "仅余两闸" : "第 " + game.wave + " / 3 波");
    }
    if (boss && game.zone === 4) {
      const clue = { hands: "时针 · 疾步穿过金光", eclipse: "日蚀 · 进入青色圆心", hour: "落钟 · 离开红圈" };
      info = boss.shield
        ? "先击碎钟摆 × " + game.enemies.filter((e) => e.anchor && e.hp > 0).length
        : clue[boss.intent?.shape] ||
          (game.danger.some((p) => p.r === 3.78) ? "余震 · 离开中心" : "日蚀钟庭 · 第 " + game.rank + " 阶");
    }
    if (game.leg && !boss && !announcing) info += " · " + V.currents[game.leg.curse].name;
    if (boss) {
      const broken = boss.breach > 0;
      meter.classList.toggle("breach", broken);
      meter.style.setProperty(
        "--strain",
        Math.min(100, (broken ? boss.breach / 1.66 : (boss.strain || 0) / FrostImpact.limit(boss)) * 100) +
          "%",
      );
      if (broken) meter.querySelector("span").textContent += "　破防 +23%";
      if (boss.star)
        meter.querySelector("span").textContent +=
          "　" +
          FrostLattice.paths[boss.star.id].name +
          "痕 " +
          Math.max(0, boss.star.until - game.time).toFixed(1) +
          "s";
    }
    const stillButton = $("#stillButton");
    if (stillButton.dataset.review !== String(!!game.practice)) {
      stillButton.dataset.review = String(!!game.practice);
      stillButton.querySelector("b").textContent = game.practice ? "回看" : "定格";
      stillButton.title = game.practice ? "回看上次交锋　F3　空格播放　方向键逐帧" : "定格拍照　F3";
    }
    if (game.practice) {
      const relay = game.practice.relay;
      const visitor = relay && FrostRelay.active(game);
      region = relay ? "三卫轮战" : "演武场";
      const title = visitor
        ? FrostImpact.zones[visitor.tutor][0]
        : relay
          ? "本轮结束"
          : game.practice.shooting
            ? "六箭走靶"
            : game.practice.range
              ? "反弹射击"
              : D.drills[game.practice.mode][0];
      info = game.practice.sluice
        ? game.practice.sluice.ram
          ? "撞城对练 · " + ["正面", "侧翼", "背水"][game.zone]
          : (game.practice.sluice.artillery ? "截弹对练" : title) +
            " · " +
            ["平架", "高架", "架反"][game.zone]
        : zones[game.zone].name + " · " + title;
    }
    const iron = boss?.wind?.lord ? boss.wind : null;
    const gap = boss?.opening > 0 && !game.siege && !game.wreck && !game.delve && game.zone < 3;
    if (iron) info = iron.move.name + " · " + iron.move.hint;
    else if (gap)
      info = (boss.turned ? "交锋 · 追斩 +82%" : "空门 · 反击 +32%") + "　" + boss.opening.toFixed(1) + "s";
    if (game.delve) ({ region, info } = FrostCanalChart.status(game, boss));
    FrostCanalChart.hud(game, $, hot);
    FrostSchool.update(game, $, hot(7), hot(0), hot(6), hot(4), view?.camera.matrixWorld.elements);
    L.rack(game, $("#fieldArms"), hot);
    PC.target(game, pc, $("#focusFoe"), view?.camera.matrixWorld.elements);
    $("#place b").textContent = region;
    $("#place small").classList.toggle(
      "alert",
      (announcing && !boss) ||
        !!iron ||
        !!boss?.order ||
        !!boss?.intent ||
        !!boss?.aim ||
        !!boss?.shield ||
        !!trail,
    );
    $("#place small").textContent = info;
    $("#return").hidden = game.town;
    $("#combatCameras").hidden = game.town;
    if (!game.town) {
      $("#battleCam").setAttribute("aria-pressed", String(!!view.chase));
      $("#battleCam b").textContent = view.chase ? "俯视" : "近身";
      $("#battleLock b").textContent = view.chase?.free
        ? "归位"
        : game.sight
          ? "切换"
          : view.chase
            ? "跟随"
            : "锁定";
    }
    $("#chart").hidden = !game.town;
    FrostCharter.post(game, $("#sailing"));
    $("#routeChart").hidden = !trail;
    $("#compass").setAttribute(
      "aria-label",
      game.town ? "城镇地图与副本" : game.delve ? "沉城舆图与寻路" : trail ? "遗迹路线与房间" : "返回霜港",
    );
    const call = $("#signal");
    call.hidden = game.town || !s.saga.ship;
    if (!call.hidden) {
      const crew = V.crew[Frost.route(s)],
        cool = game.signalCooldown;
      const total = V.reload(game),
        full = game.charge >= total;
      const ready = full && cool <= 0;
      call.classList.toggle("ready", ready);
      call.style.setProperty("--tone", crew.tone);
      call.querySelector("b").textContent = crew.name;
      call.querySelector("small").textContent = ready
        ? crew.cue
        : !full
          ? s.paused
            ? "远征休整"
            : "充能 " + game.charge + " / " + total
          : cool.toFixed(1) + " 秒";
      call.querySelector("i").style.width =
        100 * clamp((game.charge + (s.paused ? 0 : s.tick)) / total, 0, 1) + "%";
      call.disabled = !ready;
    }
    FrostBounties.hud(game, $("#pact"), hot);
    FrostSoulbook.hud(game, $("#soulTrack"));
    $("#riposte").hidden = game.riposte <= 0;
    if (game.riposte > 0)
      $("#riposte").textContent =
        (a.counts[4] >= 6 ? "反击 +80%　" : "反击 +35%　") + game.riposte.toFixed(1);
    Expedition.postcard($("#postcard"), Frost.route(s));
    $("#mini").hidden = !s.mini;
    $("#expedition").classList.toggle("preview", !!s.mini);
    $("#expedition span").textContent = s.paused ? "休整中" : "进行中";
    $("#expedition small").textContent = jobs[Frost.route(s)].name + "　·　第 " + (s.laps + 1) + " 战";
    $("#expedition i").style.width = s.tick * 100 + "%";
    for (let i = 0; i < 6; i++) {
      const b = $("#skill" + i);
      const branch = i < 4 && D.variant(s, i);
      const sk = D.skill(s, i, skills[i]);
      const name = branch ? branch[0] : sk.name;
      if (!i) {
        const id = D.weapon(s) >= 3 ? A.portrait(s.equip[0], s.tide) : -1;
        if (String(id) !== b.dataset.weapon) {
          b.dataset.weapon = String(id);
          b.querySelector("i").outerHTML = id < 0 ? icon(1) : FrostArmory.icon(s.equip[0], s.tide);
        }
      }
      b.querySelector("kbd").dataset.label = name;
      b.setAttribute("aria-label", branch ? sk.name + " · " + name : name);
      const spell = game.art.casting.pending.find((p) => p.id === i);
      b.classList.toggle("gathering", !!spell);
      const cover = spell?.ready && channel.blocked(game, spell);
      if (spell) {
        b.style.setProperty("--cast-light", cover ? "#ff775e" : "#" + spell.style.tint.toString(16));
        b.style.setProperty("--charge", Math.round(100 * channel.gather(spell)) + "%");
      }
      b.querySelector("span").textContent = spell
        ? !spell.ready
          ? "衔接"
          : cover
            ? "遮挡"
            : spell.age < 0.185
              ? "起手"
              : Math.floor(100 * channel.gather(spell)) + "%"
        : h.cd[i] > 0
          ? h.cd[i].toFixed(1)
          : "";
      b.style.filter = h.mp < game.skillCost(i) ? "saturate(.15) brightness(.65)" : "";
    }
    const boot = $("#skill4"),
      sole = FrostArmory.treadInfo(game, true);
    boot.querySelector("b").textContent = sole;
    boot.classList.toggle("braced", !!sole && A.traction.sample(game)[1] < 0);
    $("#skill5 b").textContent = h.pots;
    const badges = [s.bag.length || A.free(s), s.points, 0, 0];
    nav.forEach(([go], i) => {
      const el = $("#nav [data-go=" + go + "] em");
      el.hidden = !badges[i];
      el.textContent = badges[i];
    });
    $("#nav [data-go=forge]").hidden = $("#nav [data-go=build]").hidden = !game.town;
    FrostMap($("#map"), game);
  }
  function labels() {
    for (const [id, p, height] of [
      ["enter", Frost.portal, 4.73],
      ["smith", plots[s.buildings.find((b) => b.type === 1).site], 3.54],
    ]) {
      const e = $("#" + id),
        [x, y] = view.project(p, height);
      const inArea = game.town && x > 0 && x < innerWidth && y > 62 && y < innerHeight - 128;
      e.hidden = !inArea;
      if (inArea) {
        e.style.left = clamp(x, 66, innerWidth - 66) + "px";
        e.style.top = y + "px";
      }
    }
  }
  function initHUD() {
    $("#fieldArms").onclick = (e) => {
      if (screen || view.frozen || view.build || game.town) return;
      const button = e.target.closest("button[data-arms]");
      if (button) FrostKits.draw(game, Number(button.dataset.arms));
    };
    $("#skills").innerHTML = skills
      .map(
        (sk, i) =>
          `<button class="skill" id="skill${i}" aria-label="${sk.name}" data-skill="${i}">${icon(i + 1)}<kbd data-keycap="${i}" data-label="${sk.name}">${hot(i)}</kbd><b></b><span></span></button>`,
      )
      .join("");
    $("#nav").innerHTML = nav
      .map(
        ([go, label, i, key]) =>
          `<button class="orb" data-go="${go}" title="${label} (${key})">${icon(i)}<span>${label}</span><em hidden></em></button>`,
      )
      .join("");
    PC.labels(pc, el.hud);
    $("#skills").addEventListener("pointerover", (e) => {
      const index = Number(e.target.closest("button")?.dataset.skill),
        skill = D.skill(s, index, skills[index]),
        branch = index < 4 && D.variant(s, index);
      if (skill) {
        el.tip.hidden = false;
        el.tip.innerHTML = `<b>${skill.name}　·　${game.skillCost(index)} 魔力</b><br>${skill.desc}${channel.forms[index] ? "<br>按住蓄力，松开发动。" + channel.forms[index].detail : ""}${branch ? "<br><b>" + branch[0] + "</b>　" + branch[1] : ""}${index === 4 && A.traction.worn(game) ? "<br>" + FrostArmory.treadInfo(game) : ""}`;
      }
    });
    $("#skills").onpointerleave = () => (el.tip.hidden = true);
  }
  function cast(i, source = null, point = null) {
    if (screen || view.build || view.frozen) return;
    if (i === 0 && source !== null && D.drive(game)) return true;
    if (!game.town && channel.forms[i]) return channel.begin(game, i, source, point);
    game.use(i, i === 0 && FrostBallistics.ranged(D.weapon(s)) ? shotPoint() : point);
  }
  function escape() {
    if (game.result) return;
    if (el.win.classList.contains("expanded")) expandParty(false);
    else if (el.win.classList.contains("inspecting")) examine(false);
    else if (screen === "bag" && tab === 0 && wardrobe.loom)
      act(wardrobe.loom.remove ? "loomCancel" : "loomBack");
    else if (screen === "lantern" && lantern.tab === 3 && lantern.gear?.pending) act("rwBack");
    else if (screen === "battles") act("battleBack");
    else if (screen === "controls") show("menu");
    else if (screen === "scrap") act("backLoot");
    else if (screen === "unlearn" || screen === "yard") show("book");
    else if (screen === "elite") show("journey");
    else if (screen === "reliquary") act(relicUI.inspect ? "digInspect" : "digBack");
    else if (screen === "report" || screen === "camp" || screen === "quarry") show("party");
    else if (screen) close();
    else if (view.stroll) walkAction("leave");
    else if (view.vantage) viewpoint(0);
    else if (view.build) buildMode(false);
    else show("menu");
  }
  function shotPoint() {
    if (game.practice?.shooting) return mouse ? FrostFX.bank.leadPoint(view, mouse) : null;
    if (!game.practice?.range) return cursorPoint();
    return mouse && pc.aim ? FrostFX.bank.point(view, mouse) : FrostRicochet.board;
  }
  function drawPoint() {
    if (game.practice?.shooting) return mouse ? FrostFX.bank.leadPoint(view, mouse, true) : null;
    return cursorPoint();
  }
  function cursorPoint() {
    return mouse && pc.aim ? view.point(mouse.x, mouse.y) : null;
  }
  function syncMovement() {
    const d = FrostChase.movement(
      view.chase,
      Number(keys.has("KeyD") || keys.has("ArrowRight")) - Number(keys.has("KeyA") || keys.has("ArrowLeft")),
      Number(keys.has("KeyS") || keys.has("ArrowDown")) - Number(keys.has("KeyW") || keys.has("ArrowUp")),
    );
    game.direction(d.x, d.z);
  }
  function controls() {
    document.addEventListener("fullscreenchange", () => {
      view.resize();
      if (screen === "menu" || screen === "controls") display();
    });
    document.addEventListener("pointerdown", (e) => {
      audioOn();
      const button = e.target.closest("button");
      if (button?.dataset.steel && !screen && !view.build && e.button === 0) {
        if (button.dataset.steel === "guard") {
          if (D.guard(game, null, "bar" + e.pointerId)) button.setPointerCapture(e.pointerId);
        } else if (D.wind(game)) {
          charging = e.pointerId;
          button.setPointerCapture(e.pointerId);
        }
        return;
      }
      if (button?.dataset.skill != null && e.button === 0) {
        held = Number(button.dataset.skill);
        cast(held, "bar" + e.pointerId);
      }
    });
    document.addEventListener("click", (e) => {
      if (game.result && !screen && !view.frozen) return;
      const button = e.target.closest("button");
      if (!button) {
        if (e.target === el.veil && screen && !game.result) close();
        return;
      }
      if (button.disabled) return;
      if (button.dataset.steel) {
        if (e.detail === 0 && !view.build && !screen) {
          if (button.dataset.steel === "guard") D.guard(game);
          else if (D.wind(game)) D.release(game);
        }
        return;
      }
      if (button.dataset.skill != null) {
        if (e.detail === 0) cast(Number(button.dataset.skill), "bar");
        return;
      }
      note(410, 330, 0.067, "triangle", 0.055);
      if (button.dataset.go) show(button.dataset.go);
      else if (button.dataset.act) act(button.dataset.act);
    });
    function tap(x, y) {
      if (screen || view.vantage || game.result) return;
      if (game.practice?.shooting) {
        if (game.practice.shooting.trials.length < FrostRange.limit)
          game.use(0, FrostFX.bank.leadPoint(view, { x, y }));
        else if (game.practice.shooting.finished) say("本轮已结束，按 Z 再试六箭。");
        return;
      }
      const p = view.point(x, y);
      if (game.town) {
        if (!view.build && Frost.distance(p, Frost.portal) < 2.15) {
          show("gates");
          return;
        }
        const id = view.siteAt(x, y);
        if (id >= 0) {
          if (view.build) act("lot:" + id);
          else if (s.buildings.find((b) => b.site === id)?.type === 1) show("forge");
          else buildMode(true);
          return;
        }
        if (view.build) return;
      }
      if (!game.town) {
        const focus = view.combatAt(x, y);
        if (focus) {
          if (game.delve && focus.station != null) {
            if (!FrostDelve.walkTo(game, focus.station, focus.glyph)) say("暂时没有可行的路线");
            return;
          }
          game.click(focus);
          return;
        }
      }
      const r = Math.hypot(p.x, p.z);
      if (game.wreck) {
        const t = { x: 0, z: 0 };
        FrostWreck.move(t, p.x, p.z);
        p.x = t.x;
        p.z = t.z;
      } else if (game.siege) {
        const limit = FrostBastion.limit;
        p.x = clamp(p.x, -limit.x, limit.x);
        p.z = clamp(p.z, -limit.z, limit.z);
      } else if (game.zone === 3) {
        p.x = Frost.clamp(p.x, -Frost.shore.x, Frost.shore.x);
        p.z = Frost.clamp(p.z, -Frost.shore.z, Frost.shore.z);
      } else if (!game.town && !game.trail && !game.delve && r > 10.4) {
        p.x *= 10.4 / r;
        p.z *= 10.4 / r;
      }
      if (game.town) {
        p.x = clamp(p.x, -18, 18);
        p.z = clamp(p.z, -18, 18);
      }
      game.click(p);
    }
    el.world.oncontextmenu = (e) => e.preventDefault();
    el.world.onpointerdown = (e) => {
      if (screen) return;
      if (view.frozen) return FrostStill.press(view, e);
      if (view.south) return FrostSouth.down(view, e);
      if (view.stroll) return street.press(view, e);
      if (view.chase && FrostPursuit.press(view, e)) return;
      if (e.button === 2) {
        if (view.build) return;
        mouse = { x: e.clientX, y: e.clientY };
        if (pc.right === 4) {
          if (D.guard(game, cursorPoint(), "right" + e.pointerId)) el.world.setPointerCapture(e.pointerId);
        } else if (pc.right === 5) {
          if (D.wind(game, drawPoint())) {
            charging = e.pointerId;
            el.world.setPointerCapture(e.pointerId);
          }
        } else if (pc.right === 0) {
          held = 0;
          cast(0, "right" + e.pointerId);
        } else if (
          cast(pc.right, "right" + e.pointerId, pc.right === 2 ? view.point(e.clientX, e.clientY) : null)
        )
          el.world.setPointerCapture(e.pointerId);
        return;
      }
      if (view.vantage) {
        pan = { id: e.pointerId, x: e.clientX, y: e.clientY, startX: e.clientX, startY: e.clientY };
        el.world.setPointerCapture(e.pointerId);
        if (view.lens.mag > 1) el.world.style.cursor = "grabbing";
        return;
      }
      if (e.button === 0) tap(e.clientX, e.clientY);
    };
    el.world.onpointermove = (e) => {
      if (view.frozen) return FrostStill.drag(view, e);
      if (view.south) return FrostSouth.move(view, e);
      if (view.stroll) return street.drag(view, e);
      if (view.chase && FrostPursuit.drag(view, e)) return;
      if (!view.build && !screen) {
        mouse = { x: e.clientX, y: e.clientY };
        if (pc.right === 2 && game.art.casting.pending.length && e.buttons & 2)
          channel.pointAt(game, "right" + e.pointerId, view.point(e.clientX, e.clientY));
      }
      if (view.vantage && pan?.id === e.pointerId) {
        const mag = view.lens.mag;
        view.adjustLens(
          mag,
          (pan.x - e.clientX) / (mag * innerWidth),
          (pan.y - e.clientY) / (mag * innerHeight),
        );
        pan.x = e.clientX;
        pan.y = e.clientY;
        return;
      }
      if (view.build && !screen && !view.vantage && e.pointerType === "mouse") {
        view.selected = view.siteAt(e.clientX, e.clientY);
        el.world.style.cursor = view.selected < 0 ? "default" : "pointer";
      }
    };
    function up(e) {
      if (e.type === "pointercancel") {
        D.lower(game, "bar" + e.pointerId);
        D.lower(game, "right" + e.pointerId);
      } else D.lower(game, (e.button === 2 ? "right" : "bar") + e.pointerId);
      if (view.frozen?.drag?.id === e.pointerId) return FrostStill.release(view);
      if (view.chase?.drag?.id === e.pointerId) return FrostPursuit.release(view);
      if (view.south) return FrostSouth.up(view, e);
      if (view.stroll?.drag?.id === e.pointerId) return street.release(view, view.stroll.drag);
      if (e.type === "pointercancel") channel.clear(game);
      else channel.lift(game, (e.button === 2 ? "right" : "bar") + e.pointerId);
      if (charging === e.pointerId) {
        if (e.type === "pointerup" && !screen && !view.build) D.release(game);
        else D.cancel(game);
        charging = null;
      }
      if (pan?.id === e.pointerId) {
        if (
          e.type === "pointerup" &&
          view.lens.mag === 1 &&
          Math.hypot(e.clientX - pan.startX, e.clientY - pan.startY) < 7
        ) {
          view.zoomAt(1, e.clientX / innerWidth, e.clientY / innerHeight);
        }
        cameraInfo();
        pan = null;
        return;
      }
      held = -1;
    }
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    el.world.onwheel = (e) => {
      if (view.south) return FrostSouth.zoom(view, e);
      if (view.frozen) {
        e.preventDefault();
        FrostStill.zoom(view, Math.sign(e.deltaY));
        return;
      }
      // Shift + wheel may be reported as a horizontal wheel on PC.
      // Keep photo controls and menu scrolling independent of combat.
      const wheel = e.deltaY || e.deltaX;
      if (!screen && !e.ctrlKey && wheel && FrostBrace.adjust(game, wheel < 0)) {
        e.preventDefault();
        return;
      }
      if (view.chase && !screen) {
        e.preventDefault();
        FrostPursuit.zoom(view, Math.sign(e.deltaY));
        return;
      }
      if (view.stroll && !screen) {
        e.preventDefault();
        street.zoom(view.stroll, Math.sign(e.deltaY) * 3);
        return;
      }
      if (view.vantage && !screen) {
        view.zoomAt(-Math.sign(e.deltaY) * 0.2, e.clientX / innerWidth, e.clientY / innerHeight);
        cameraInfo();
      }
      if (!screen && !view.build) s.zoom = clamp(s.zoom - Math.sign(e.deltaY) * 0.08, 0.7, 1.5);
    };
    const movement = syncMovement;
    const walk = ["KeyA", "KeyD", "KeyS", "KeyW", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"];
    window.onkeydown = (e) => {
      if (view.south && e.code !== "F11") return FrostSouth.key(view, e);
      if (screen === "bastion" && FrostProofBench.key(e, wall.rack)) return;
      if (e.code === "F6" && !e.altKey && !e.ctrlKey && !screen && game.town && !view.stroll) {
        e.preventDefault();
        if (!e.repeat) southPlan();
        return;
      }
      if (
        e.target instanceof HTMLInputElement &&
        e.target.dataset.submit &&
        screen === "bag" &&
        e.code !== "F11"
      ) {
        if (e.isComposing || e.keyCode === 229) return;
        if (e.key === "Enter" && !e.repeat) {
          e.preventDefault();
          act(e.target.dataset.submit);
        }
        if (e.key === "Escape") {
          e.preventDefault();
          e.target.blur();
        }
        return;
      }
      if (
        screen === "bag" &&
        tab === 0 &&
        wardrobe.loom &&
        !el.win.classList.contains("inspecting") &&
        FrostLoom.key(e, act)
      )
        return;
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.repeat) {
        if (view.frozen?.review && (e.code === "ArrowLeft" || e.code === "ArrowRight")) {
          e.preventDefault();
          act("still:" + FrostStill.commands[e.code]);
          return;
        }
        if (!screen && (e.code === "Space" || (view.stroll && walk.includes(e.code)))) e.preventDefault();
        return;
      }
      audioOn();
      if (e.code === "F11") {
        e.preventDefault();
        toggleFullscreen();
        return;
      }
      if (view.frozen) {
        e.preventDefault();
        const command = FrostStill.commands[e.code];
        if (command) act("still:" + command);
        return;
      }
      if (e.code === "F9" && game.town && !view.stroll && !view.build) {
        e.preventDefault();
        if (screen === "battles") act("battleBack");
        else if (!screen || (screen === "bag" && tab === 2)) show("battles");
        return;
      }
      if (e.code === "F8" && (game.town || game.delve) && !view.stroll) {
        e.preventDefault();
        if (screen === "lantern") close();
        else if (!screen) show("lantern");
        return;
      }
      if (screen === "lantern" && lantern.tab === 0 && /^Digit[1-3]$/.test(e.code)) {
        e.preventDefault();
        return act("lnFloor:" + (Number(e.code.at(-1)) - 1));
      }
      if (e.code === "F7" && game.town && !view.stroll) {
        e.preventDefault();
        if (screen === "trade") close();
        else if (!screen) show("trade");
        return;
      }
      if (screen === "trade") {
        if (/^Digit[1-4]$/.test(e.code)) {
          e.preventDefault();
          return act("coPort:" + (Number(e.code.at(-1)) - 1));
        }
        if (e.code === "Escape" && trade.pending) {
          e.preventDefault();
          return act("coBack");
        }
      }
      if (e.code === "F4" && !view.stroll && !e.altKey) {
        e.preventDefault();
        if (screen === "bastion") close();
        else if (!screen && game.town) show("bastion");
        else if (!screen && game.siege) act("rally");
        return;
      }
      if (!screen && !view.build && !game.town && e.code === "F3") {
        e.preventDefault();
        act("still");
        return;
      }
      if (screen === "controls" && request !== -1) {
        e.preventDefault();
        if (e.code !== "Escape") {
          if (!PC.assign(pc, request, e.code)) {
            say("请使用可分配的战斗键、数字键或小键盘");
            return;
          }
          storePC();
        }
        request = -1;
        display();
        return;
      }
      const k = view.build || screen ? e.code : PC.action(pc, e.code);
      if (!screen && !view.build && (PC.allowed(PC.canonical(e.code)) || walk.includes(k)))
        e.preventDefault();
      if (screen === "bag" && tab === 7 && wardrobe.soul) {
        const u = wardrobe.soul;
        if (k === "Escape" && (u.donors || u.order || u.take)) {
          e.preventDefault();
          act("soulBack");
          return;
        }
        const row = Math.floor(u.id / 4),
          col = u.id % 4;
        const d = {
          ArrowLeft: ((col + 3) % 4) + row * 4,
          ArrowRight: ((col + 1) % 4) + row * 4,
          ArrowUp: col + 4 * ((row + 2) % 3),
          ArrowDown: col + 4 * ((row + 1) % 3),
        }[k];
        if (d !== undefined) {
          e.preventDefault();
          act("soulPick:" + d);
          el.content.querySelector('[data-act="soulPick:' + d + '"]')?.focus({ preventScroll: true });
          return;
        }
      }
      if (screen === "bag" && tab === 6 && wardrobe.board) {
        const cmd = {
          KeyR: "starTurn",
          Delete: "starOut",
          KeyZ: "starUndo",
          Escape: wardrobe.board.ask ? "starCancel" : null,
        }[k];
        if (cmd) {
          e.preventDefault();
          act(cmd);
          return;
        }
      }
      if (k === "Escape") {
        escape();
        return;
      }
      if (game.result) return;
      const go = {
        KeyY: "codex",
        KeyG: "sigils",
        KeyI: "bag",
        KeyK: "book",
        KeyP: "party",
        KeyH: "tide",
        KeyM: game.delve ? "depths" : game.trail ? "rooms" : "map",
        KeyN: "atlas",
        KeyC: "district",
        KeyO: "civic",
        KeyB: "build",
        KeyU: "forge",
        KeyT: game.town ? "gates" : "leave",
      }[k];
      if (screen) {
        if (go === screen) close();
        return;
      }
      if (view.stroll) {
        const dispatch = {
          KeyE: "near",
          KeyR: "landmark",
          KeyG: "meet",
          KeyJ: "watch",
          F6: "quay",
          KeyL: "sky",
          KeyF: "snap",
          KeyH: "hide",
          KeyB: "leave",
        };
        if (walk.includes(k) || k === "ShiftLeft" || k === "ShiftRight") {
          e.preventDefault();
          keys.add(k);
        } else if (dispatch[k]) {
          e.preventDefault();
          walkAction(dispatch[k]);
        } else if (k === "Digit0" || k === "Minus" || k === "Equal")
          street.zoom(view.stroll, k === "Digit0" ? 0 : k === "Equal" ? -4 : 4);
        else if (k === "KeyO" || k === "KeyT" || k === "KeyN") show(go);
        return;
      }
      if (view.build && k === "KeyW") {
        e.preventDefault();
        act("stroll");
        return;
      }
      if (go) {
        if (view.build) {
          if (go === "build") buildMode(false);
          else if (
            go === "tide" ||
            go === "atlas" ||
            go === "civic" ||
            (go === "district" && !view.vantage) ||
            (showcase && view.vantage && ["district", "party", "bag", "sigils"].includes(go))
          )
            show(go);
        } else show(go);
        return;
      }
      if (view.build) {
        if (k === "KeyV") act("panorama");
        else if (view.vantage && k === "KeyL") act("light");
        else if (view.vantage && k === "Equal") act("lens:1");
        else if (view.vantage && k === "Minus") act("lens:-1");
        else if (view.vantage && k === "Digit0") act("lens:0");
        if (view.vantage && (k === "ArrowRight" || k === "ArrowLeft")) {
          e.preventDefault();
          act(k === "ArrowRight" ? "angle:1" : "angle:-1");
        }
        return;
      }
      if ((k === "PageUp" || k === "PageDown") && FrostBrace.adjust(game, k === "PageUp")) {
        e.preventDefault();
        return;
      }
      if (!game.town && /^Digit[123]$/.test(k)) {
        FrostKits.draw(game, Number(k.slice(5)) - 1);
        return;
      }
      if (!game.town && (k === "F2" || k === "Tab")) {
        e.preventDefault();
        act(k === "Tab" ? "cycle" : "chase");
        return;
      }
      if (k === "KeyZ" && game.delve) {
        e.preventDefault();
        act("dpUse");
        return;
      }
      if (k === "KeyZ" && game.practice) {
        act("practiceReset");
        return;
      }
      if (k === "KeyL") {
        D.wind(game, drawPoint());
        return;
      }
      if (k === "ShiftLeft") {
        D.guard(game, cursorPoint(), "key" + e.code);
        return;
      }
      if (k === "KeyV" && !game.town) {
        e.preventDefault();
        if (!e.repeat) act("pact");
        return;
      }
      if (k === "KeyX") {
        act("signal");
        return;
      }
      const i = PC.defaults.slice(0, 6).indexOf(k);
      if (i >= 0) {
        e.preventDefault();
        cast(i, k);
      }
      keys.add(k);
      if (walk.includes(k)) movement();
    };
    window.onkeyup = (e) => {
      D.lower(game, "key" + e.code);
      if (view.south) {
        view.south.keys.delete(e.code);
        return;
      }
      if (view.frozen) return;
      if (view.stroll) {
        keys.delete(e.code);
        return;
      }
      const k = PC.action(pc, e.code);
      if (k === "KeyL" && !screen && !view.build && charging === null) D.release(game);
      channel.lift(game, k);
      keys.delete(k);
      if (walk.includes(k)) movement();
    };
    window.onblur = () => {
      clearInput();
      if (screen === "controls") display();
      if (!screen && !game.town && !game.result && !view.frozen) show("menu");
      save();
    };
    window.addEventListener("pagehide", save);
    document.addEventListener("visibilitychange", () => {
      music?.sync(game, screen);
      if (document.hidden) {
        clearInput();
        save();
      } else {
        last = performance.now();
        if (game.advance(Date.now(), true)) {
          freshReceipt = true;
          if (screen === "party") {
            const button = $('[data-act="report"]');
            button.textContent = "战报 · 离线收获";
            button.classList.add("new-receipt");
          }
          save();
        }
      }
    });
    window.onresize = () => {
      view.resize();
      if (view.frozen) view.frozen.dirty = true;
      else view.cameraStep(1);
    };
    el.world.addEventListener("webglcontextlost", (e) => {
      e.preventDefault();
      save();
      failure("画面已中断，重新载入后返回霜港。");
    });
  }
  let stopped = false;
  const transition = $("#transition");
  function combatStep(step) {
    if (keys.has("KeyJ") || held === 0) cast(0);
    const sim = step * FrostSchool.tempo(game);
    game.step(sim);
    return sim;
  }
  function practiceSample(dt) {
    view.draw(dt, true);
  }
  function frame(now) {
    if (stopped) return;
    // Some browsers deliver throttled animation frames while hidden.
    // Let visibilitychange account for the entire absence in one receipt.
    if (document.hidden) {
      requestAnimationFrame(frame);
      return;
    }
    const preparing = !screen && view.needsBackdrop;
    if (preparing && transition.hidden) {
      // Give the browser a frame to display the destination before the
      // software renderer reads back the terrain. Combat waits for the view.
      $("#destination").textContent = game.town
        ? view.vantage
          ? views[view.vantage] + " · " + skies[view.mood]
          : view.build
            ? "城建规划"
            : "霜港城"
        : game.delve
          ? FrostDelve.regions[game.zone][0]
          : game.trail
            ? T.regions[game.zone].name
            : zones[game.zone].name;
      transition.hidden = false;
      requestAnimationFrame(frame);
      return;
    }
    const dt = preparing ? 0 : clamp((now - last) / 1000, 0, 0.18);
    last = now;
    game.advance(Date.now());
    if (view.frozen) {
      FrostReview.advance(view, dt);
      FrostStill.draw(view);
      if (now - saved > 5000) {
        save();
        saved = now;
      }
      requestAnimationFrame(frame);
      return;
    }
    let actionTime = dt;
    if (!screen && !view.build) {
      if (view.chase && (game.move.x || game.move.z)) syncMovement();
      if (game.art.held && game.art.aim) game.art.aim = drawPoint();
      actionTime = FrostCadence.run(view, dt, combatStep, game.practice ? practiceSample : undefined);
      if (game.result && view.aftermath >= 1.22) show("result");
    }
    if (!screen) {
      if (view.stroll) street.step(view, dt, keys, note);
      view.draw(actionTime);
      if (pc.meter) {
        frameCount++;
        const span = now - frameStart;
        if (span >= 670) {
          const readout = $("#perfReadout");
          readout.hidden = false;
          readout.textContent =
            Math.round((frameCount * 1000) / span) + " FPS　·　" + el.world.width + " × " + el.world.height;
          frameCount = 0;
          frameStart = now;
        }
      }
      if (!view.stroll && !view.south) labels();
      if (s.mini && now - miniTime > 62 && !view.build) {
        Expedition($("#mini"), s, true);
        miniTime = now;
      }
      if (now - hudTime > 80) {
        hud();
        hudTime = now;
      }
    } else if (screen === "quarry" && bounties.tab === 0 && now - atlasTime > 30) {
      FrostBounties.frame(bounties, now, view.feedback);
      atlasTime = now;
    } else if (screen === "party" && now - atlasTime > 30) {
      Expedition($("#partyStage"), s, false, partyHit, view.feedback);
      atlasTime = now;
    }
    if (!transition.hidden) {
      transition.hidden = true;
      last = performance.now();
    }
    if (now - saved > 5000) {
      save();
      saved = now;
    }
    requestAnimationFrame(frame);
  }
  function failure(text) {
    stopped = true;
    $("#game").inert = true;
    $("#loading").hidden = false;
    $("#loading").innerHTML = `<h1>烬 誓</h1><p>霜港</p><small>${text}</small><br><button>重新载入</button>`;
    $("#loading button").onclick = () => location.reload();
  }
  // The tour uses isolated progress. Its late-game loadout is a real set of
  // earned items. Previewing the model never writes the second character.
  function cityButton() {
    const button = $("#cityStatus"),
      active = showcase && view.vantage;
    button.dataset.act = active ? "journey" : "city";
    button.textContent = active ? "开始冒险　›" : "城镇总览　Lv." + game.hall;
  }
  function journey() {
    pending = null;
    if (!showcase || !game.town) return close();
    const index = Frost.route(s);
    const hall = s.buildings[0];
    title(
      "霜港 · 冒险向导",
      `<div class="journey">
      <p class="center">骑士 Lv.${s.level}　·　港城 ${s.buildings.length} 栋　·　潮刃 Lv.${s.tide.crest}</p>
      <button data-act="tide" class="guide-dragon">
        <span><strong>海龙讨伐</strong><small>3D 手动战斗　·　龙鳞与装备</small></span>${portrait(3)}
      </button>
      <button data-act="party" class="guide-party">
        <canvas id="guideArt" width="1200" height="480" aria-hidden="true"></canvas>
        <span><strong>横版远征</strong><small>${jobs[index].name}　·　${s.paused ? "小队休整" : "自动作战"}</small></span>
      </button>
      <div class="pair">
         <button data-act="district">${maquette(0, hall.site)}<span>街区规划<small>搬迁与商路</small></span></button>
         <button data-act="bag">${icon(8)}<span>骑士行装<small>试穿与强化</small></span></button>
      </div>
      ${btn("atlas", "航海图　·　九室遗迹与船坞", "cta")}
      <div class="pair tour-start">
      ${btn("elite", "<span>暮星骑士<small>三级潮刃 · 海龙</small></span>")}
      ${btn("harborProfile", "<span>守港领主<small>三套配装 · 战兽 · 外闸</small></span>")}
      </div>
      <small class="center">体验版与正式版的存档相互独立。预览不会替换进度。</small>
    </div>`,
    );
    Expedition.postcard($("#guideArt"), index);
  }
  function harborPreview(p) {
    const id = p.quarry.active,
      partner = FrostQuarry.beasts[id];
    const choices = p.kits.plans
      .map((kit, i) => {
        const beast = kit.bond.active;
        return `<button data-act="harborKit:${i}" aria-pressed="${id === beast}" class="${id === beast ? "active" : ""}"><canvas data-bond="${beast}" width="174" height="110" aria-hidden="true"></canvas><b>${kit.name}</b><small>${FrostArsenal.weapons[kit.looks[0][0]].name}</small></button>`;
      })
      .join("");
    title(
      "守港领主　·　选一套配装",
      `<div class="display-case elite-case harbor-case">
          <section class="showpiece">${detailTools}
            <canvas id="mannequin" width="866" height="928" tabindex="0" aria-label="守港领主配装，拖动或使用方向键旋转"></canvas>
            <div class="rotate">${btn("spin:-1", "↶")}<span>${D.forms[D.weapon(p)].name}　·　${FrostArsenal.dyes[p.equip[8].imprint.dye][0]}</span>${btn("spin:1", "↷")}</div>
          </section>
          <section>
             <h2>骑士 Lv.${p.level}　·　全境守卫</h2>
             <p class="elite-line">港城 ${p.buildings.length} 栋　·　外闸六阶　·　四只战兽</p>
             <div class="tour-kits">${choices}</div>
             <p class="tour-beast"><b>${partner.name} · ${partner.ally}</b>　${partner.help}</p>
             <p>按 F4 进入外闸。按 ${hot(14)} 指挥战兽，长按 ${hot(7)} 蓄力。回城按 I 切换配装，P 查看悬赏，O 处理城务。</p>
             <hr>
             <small>确认后替换当前 Lv.${s.level} 的体验进度，可在「存档管理」撤回上次替换。正式角色不受影响。</small>
             <div class="pair">${btn("journey", "返回向导")}${btn("applySave", "使用这套配装", "primary")}</div>
             <p id="fileHint" role="status"></p>
          </section>
        </div>`,
      true,
    );
    for (const canvas of el.content.querySelectorAll("canvas[data-bond]"))
      Expedition.quarry(canvas, +canvas.dataset.bond);
    view.preview($("#mannequin"), null, p.equip, {
      ...p.tide,
      badges: p.bastion.badges,
      patina: p.bastion.patina,
    });
  }
  function elite() {
    if (!showcase || !pending || !game.town) return close();
    if (pending.saga.ending) return harborPreview(pending);
    const t = pending.tide;
    title(
      "进阶体验 · 暮星骑士",
      `<div class="display-case elite-case">
      <section class="showpiece">${detailTools}
        <canvas id="mannequin" width="866" height="928" tabindex="0" aria-label="三级潮刃预览，拖动或使用方向键旋转"></canvas>
        <div class="rotate"><button data-act="spin:-1" aria-label="向左旋转骑士">↶</button><span>拖动查看细节</span><button data-act="spin:1" aria-label="向右旋转骑士">↷</button></div>
      </section>
      <section>
        <h2>暮星　·　Lv.${pending.level}</h2>
        <p class="elite-line">潮刃 Lv.${t.crest}　·　灯塔 Lv.${t.tower}　·　海龙 ${t.kills} 胜</p>
        <p>按住 ${hot(0)} 连续普攻，第三击释放潮汐斩。「地火余烬」让天陨（${hot(2)}）再次爆发。</p>
        <p>海峡小队每胜一场，刷新 36 点秘境护盾。点「无尽试炼」或按 H 挑战海龙。</p>
        <hr>
        <small>确认后将替换当前 Lv.${s.level} 的体验进度，保留一份切换前的本地备份。可在「存档管理」撤回。正式角色不受影响。</small>
        <div class="pair">${btn("journey", "返回向导")}${btn("applySave", "确认切换", "primary")}</div>
        <p id="fileHint" role="status"></p>
      </section>
    </div>`,
      true,
    );
    view.preview($("#mannequin"), null, pending.equip, t);
  }

  function tour() {
    $('[data-act="cancelBuild"]').textContent = "回到广场";
    buildMode(true);
    viewpoint(4);
    view.cameraStep(1);
  }
  try {
    await Promise.all([Art.ready(), Expedition.ready()]);
  } catch (err) {
    console.error(err);
    failure("场景资源未能载入。请检查游戏文件是否完整。");
    return;
  }
  try {
    $("#loading small").textContent = "正在点亮港口灯火…";
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const now = Date.now();
    try {
      const raw = localStorage.getItem(key);
      s = raw ? Frost.load(raw, now) : newCampaign(now);
    } catch {
      s = newCampaign(now);
      corrupt = true;
      say("旧档读取失败，已保留原档。可在设置中重置。");
    }
    game = new Frost.World(s, event);
    const idle = game.advance(now, true);
    freshReceipt = !!idle;
    view = new FrostView(game, el.world, $("#effects"), !!showcase);
    view.footSound = (p) => {
      if (!screen && s.sound) music?.foot(p);
    };
    view.filingSound = (note) => {
      if (screen || !s.sound || !music || view.frozen) return;
      const dx = note.x - game.h.x,
        dz = note.z - game.h.z;
      const m = view.camera.matrixWorld.elements;
      music.filing(note, (m[0] * dx + m[2] * dz) / 5.22, Math.hypot(dx, dz), !!game.delve);
    };
    view.looseSound = (kind, x, z, force, size, groundAtContact) => {
      if (screen || !s.sound || !music) return;
      const dx = x - game.h.x,
        dz = z - game.h.z;
      const m = view.camera.matrixWorld.elements;
      const ground = groundAtContact || FrostFootwork.paving(game, x, z);
      if (ground)
        music.loose(
          kind,
          ground,
          force,
          size,
          (m[0] * dx + m[2] * dz) / 5.88,
          Math.hypot(dx, dz),
          !!game.delve,
        );
    };
    view.pc = pc;
    view.shotPoint = shotPoint;
    await view.primeHarbor();
    initHUD();
    controls();
    if (showcase) tour();
    hud();
    labels();
    view.draw(0);
    $("#loading").hidden = true;
    const recovery = new URLSearchParams(location.search).get("recovery") === "port";
    if (recovery && !corrupt) {
      say("画面已恢复，已回到最近存档的港城" + (idle ? " · 离线远征 " + idle + " 战" : ""), 5800);
      try {
        const url = new URL(location.href);
        url.searchParams.delete("recovery");
        history.replaceState(history.state, "", url);
      } catch {}
    } else if (idle && !corrupt) say("离线远征 " + idle + " 战 · 在横版远征查看战报", 4500);
    save();
    last = performance.now();
    requestAnimationFrame(frame);
  } catch (err) {
    console.error(err);
    failure("无法启动场景。请使用支持 WebGL 2 的浏览器并开启硬件加速。");
  }
})();
