"use strict";
(async () => {
  FrostViewport.apply();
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
    clamp,
  } = Frost;
  const codex = FrostCodex.state(),
    guild = FrostGuild.state(),
    counter = FrostFishmarketUI.state(),
    wall = FrostDefense.state(),
    trade = FrostCharter.state(),
    lantern = FrostLantern.state(),
    camp = FrostCamp.state(),
    mootPage = FrostMootUI.state(),
    windpost = FrostWindpostUI.state(),
    courierPage = FrostCourierUI.state(),
    roamPage = FrostRoamUI.state(),
    freight = FrostPacktrainUI.state(),
    racePage = FrostFootraceUI.state(),
    staff = FrostFlagstaffUI.state(),
    stitches = FrostStitchUI.state(),
    voyage = FrostTourUI.state(),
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
  const tactics = FrostAutoBattleUI.create(pcKey + ".tactics",$);
  const key = showcase ? "simlife.frost.showcase.v1" : "simlife.frost.v1";
  const vault = frostVault(Frost, key, !!showcase);
  const records = FrostRecords.create(key, vault);
  let owner, conflict = false, extraFull = false, pin = null, savedRows = [];
  let pending = null;
  let arrival = null;
  function newCampaign(now) {
    if (!showcase) {
      const fresh = Frost.initial(now);
      fresh.civic.comfort = true;
      return fresh;
    }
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
    ["glean", "拾遗", 11, "B"],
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
  const partyFrame = FrostCadence.canvasClock(60);
  const insetFrame = FrostCadence.canvasClock(30);
  let waveIntro = "";
  let last = performance.now(),
    saved = 0,
    hudTime = 0,
    atlasTime = 0,
    selected = 0,
    category = -1,
    discard = -1,
    bagScroll = 0,
    tab = 0;
  let talk;
  const keys = new Set();
  let shiftTap = null;
  const lockyard = FrostLockyard.state();
  const fieldbook = FrostFieldbook.state();
  const raidBook = FrostRaidUI.state();
  const chain = FrostAbbeyUI.state();
  const winter = FrostWinterUI.state();
  const glass = FrostPrismUI.state();
  const depot=FrostDepot.state();
  const nightdesk=FrostNightdesk.state();
  let held = null,
    charging = null,
    transfer = null;
  // A relay, shield, lantern or rival changes the height of the left
  // column. Move toasts on layout changes without measuring every frame.
  new ResizeObserver(([entry]) => {
    const h = entry.contentRect.height;
    if (h > 0) $("#notice").style.setProperty("--mh-stack", Math.ceil(h) + "px");
  }).observe($("#mootOrders"));
  function say(text, duration = 2450) {
    $("#notice").textContent = text;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => ($("#notice").textContent = ""), duration);
  }
  function sayMove(text,duration) {
    say(text,duration);
    const parts = text.split("　·　");
    if (parts.length !== 2 || !$("#game").classList.contains("observing")) return;
    const cue = document.createElement("span");
    cue.className = "watch-cue";
    cue.textContent = parts[1];
    $("#notice").replaceChildren(document.createTextNode(parts[0]), cue);
  }
  let outsideSound;
  function audioOn() {
    if (!window.AudioContext || (!audio && !s.sound && !s.music)) return;
    if (!audio) {
      audio = new AudioContext();
      music = FrostMusic.create(audio);
      outsideSound = FrostSoundscape.create(audio, music.effects);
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
    if (stopped || corrupt || conflict || !s || arrival?.fresh) return false;
    try {
      records.put(localStorage, s);
      storageError = false;
      if (!showcase) {
        const written = records.automatic(localStorage, s, Date.now());
        if (written !== null) extraFull = !written;
      }
      return true;
    } catch (err) {
      if (err instanceof FrostRecords.Conflict) {
        blockWriting(true);
        return false;
      }
      if (!storageError) say("本机无法存档，离开前请导出进度");
      storageError = true;
      return false;
    }
  }
  function blockWriting(active) {
    if (conflict) return;
    conflict = stopped = true;
    view?.sparring?.close();
    FrostGalleryUI.stop(view);
    owner?.release();
    const guard = $("#saveGuard");
    if (active) {
      clearInput();
      audio?.suspend().catch(() => {});
      $("#saveGuardTitle").textContent = "另一个窗口更改了存档";
      $("#saveGuardHint").textContent = "本窗口已暂停写入。离开前可先导出这里的进度，重新载入将采用本机最新存档。";
      const backup = $("#guardExport");
      backup.hidden = false;
      backup.onclick = () => vault.download(s);
    }
    $("#guardReload").onclick = () => location.reload();
    guard.oncancel = e => e.preventDefault();
    guard.showModal();
  }
  let stormSound;
  function event(type, p, origin = null) {
    FrostDebrief.record(game, type, p, origin);
    view?.event(type, p);
    if (game?.raid && s.sound && audio && type.startsWith("raid"))
      FrostRaidAudio.play(audio, music.effects,type,p,game.h,view?.camera);
    if (game?.wreck && s.sound) music?.sea(game, type, p);
    if (game?.delve && s.sound) music?.underground(game, type, p, view?.camera.matrixWorld.elements);
    switch (type) {
      case "skyLock":
      case "skyfall":
        if (s.sound && audio && music) {
          stormSound ??= FrostStormAudio.create(audio, music.effects);
          stormSound.play(type, p, game, view?.camera);
        }
        break;
      case "rangeRest":
        if (view) {
          view.focus = {x:game.h.x,z:game.h.z};
          view.cameraStep(1);
        }
        save();
        break;
      case "nibble":
      case "oar":
      case "castLine":
        if(s.sound)music?.river(type,p.right,p.force);
        break;
      case "fishLanded":
      case "skiff":
        if(s.sound)music?.river(type);
        save();
        break;
      case "laneArrival":
        if (p.newSeal) {
          const gifts=p.pay.map((v,i)=>v?resources[i]+" +"+v:"").filter(Boolean);
          say("收下"+FrostWaypost.seals[p.zone]+"路印"+(gifts.length?"　·　"+gifts.join("　"):"")+"　·　按 / 派驮队",4800);
        }
        if (s.sound) chime();
        save();
        break;
      case "laneLight":
        if (s.sound) music?.river("nibble",true,.45);
        break;
      case "roadLaid":
      case "kiteCatch":
        if (s.sound) chime();
        save();
        break;
      case "rangeClear":
        save();
        break;
      case "wayfire":
      case "flagArt":
      case "streamer":
      case "gale":
        if (game.moot && audio && music && s.sound)
          FrostHuntAudio.play(audio, music.effects, type, p, game.h, view?.camera);
        break;
      case "postmark":
        save();
        break;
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
      case "watchLoose":
        note(p.log ? 214 : 620, p.log ? 53 : 238, p.log ? 0.229 : 0.104, "triangle", 0.039);
        note(p.log ? 122 : 934, p.log ? 41 : 77, p.log ? 0.319 : 0.137, "sine", 0.034, 0.014);
        break;
      case "braceGate":
        note(490, 116, 0.15, "triangle", 0.061);
        note(127, 57, 0.228, "sine", 0.068, 0.013);
        break;
      case "urgeGate":
        note(307, 416, 0.224, "triangle", 0.077);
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
        waveIntro = game.raid ? ["北桥试探","重弩入巷","铁角冲车"][p-1] : game.vigil
          ? p===3 ? FrostNightfall.nights[game.vigil.chapter].boss : "守住"+game.vigil.lamps[game.vigil.wick].role+"灯"
          : game.caravan
          ? p === 3 ? FrostPostroad.districts[game.zone].chief : "截住袭击灯车的人"
          : game.wreck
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
      case "knell":
        FrostKnellUI.sound(game, p, note, say);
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
                (T.vaultOpen(game.trail)
                  ? " · 北面的封印已解开"
                  : game.trail.lamps === 2
                    ? " · 还需击败执铃人"
                    : " · 继续寻找另一盏灯")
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
        say(
          "找到沉箱 · " +
            (p.retained ? "收下装备" : "装备已分解") +
            (p.gold ? " · 金币 +" + p.gold : " · 金币已满"),
        );
        chime();
        break;
      case "gearwork":
        FrostFX.gadgets.sound(p, note);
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
      case "wheelAid":
        say(p.text, 1800);
        note(497, 822, 0.18, "sine", 0.03);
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
      case "binding":
      case "cantor":
      case "dischargeLock":
      case "fixed":
      case "crack":
      case "sever":
      case "tuned":
        if (game.finale && s.sound && audio) FrostCantoAudio.play(audio,music.effects,type,p,game.h,view?.camera);
        break;
      case "lampTie": case "lampRelease": case "lampStrike": case "lampAid":
      case "lampBell": case "lampToll": case "lampWarning": case "lampReturn":
      case "lampBurn": case "veil": case "unveil":
        if(game.vigil&&s.sound&&audio)FrostNightAudio.play(audio,music.effects,type,p,game.h,view?.camera);
        if(type==="unveil")say("镜面已碎 · 趁机攻击镜火使",1450);
        if(type==="lampReturn")say((p.cord?"绳上回火":"架挡回火")+(p.connected?" · 首领破防":" · 逆火已截住"),1240);
        break;
      case "coach":
        if (s.sound && audio && game.caravan)
          FrostCoachAudio.play(audio, music.effects, p, game.h, view?.camera, game.zone);
        break;
      case "relief":
        if (s.sound && audio && game.siege?.relief)
          FrostReliefAudio.play(audio,music.effects,p,game.h,view?.camera);
        break;
      case "tether":
        if (s.sound && audio && game.abbey)
          FrostAbbeyAudio.play(audio, music.effects, p, game.h, view?.camera, game.abbey.owner);
        break;
      case "mirror":
        if (s.sound && audio) FrostMirrorAudio.play(audio,music.effects,p,game.h,view?.camera);
        break;
      case "boarding":
        FrostFX.boarding.message(p, say, hot(6));
        if (s.sound && audio) FrostBoardingAudio.play(audio, music.effects, p, game.h, view?.camera);
        break;
      case "marionette":
        FrostFX.marionette.message(p, say, hot(6));
        if (s.sound && audio) FrostMarionetteAudio.play(audio, music.effects, p, game.h, view?.camera);
        break;
      case "roadborn":
        FrostFX.roadborn.message(p, say);
        if (s.sound && audio) FrostRoadbornAudio.play(audio, music.effects, p, game.h, view?.camera);
        break;
      case "kindle":
        note(p.again?362:486,1392,.237,"sine",.069);
        if(!p.again) note(1168,781,.312,"triangle",.025,.06);
        break;
      case "recallLight":
        note(239,706,.208,"sine",.053);
        break;
      case "lightStrike":
        note(167,53,.134,"triangle",.096);
        note(1302,468,.164,"sine",.038);
        break;
      case "regalia":
        FrostFX.regalia.message(p, sayMove);
        if (s.sound && audio) FrostRegaliaAudio.play(audio, music.effects, p, game.h, view?.camera);
        break;
      case "warband":
        FrostFX.warband.message(p, say);
        if (s.sound && audio) FrostWarbandAudio.play(audio, music.effects, p, game.h, view?.camera);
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
      case "inkWake":
        note(985, 1682, 0.091, "triangle", 0.052);
        note(2440, 2028, 0.135, "sine", 0.026, 0.013);
        break;
      case "inkStep":
        note(1004, 203, 0.061, "triangle", 0.074);
        note([364,421,658][p.id], 1330, 0.211, "sine", 0.061);
        note(3170, 2126, 0.178, "sine", 0.017, 0.036);
        break;
      case "inkCut":
        note(230, 31, 0.263, "triangle", 0.096, 0.018);
        note(1752, 632, 0.268, "sine", 0.038, 0.037);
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
          if (type === "groundStrike") {
            const film = view?.paving?.depth(p.x, p.z);
            music.ground(film ? { ...p, film } : p, pan, distance, !!game.delve);
          } else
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
        FrostInjury.signal($("#injury"), view, game, p, origin);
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
        if(p.days&&screen==="raid"&&game.town)FrostRaidUI.refresh(game,view,raidBook,{btn,detailTools,hot});
        break;
      case "supply":
        if (screen) wallet();
        if (screen === "roam" || screen === "roamTalk") FrostRoamUI.supply(game, roamPage, el.content);
        if (screen === "fishmarket") FrostFishmarketUI.supply(game,counter);
        if (screen === "flagstaff") FrostFlagstaffUI.refresh(s, staff);
        if (screen === "moot") FrostMootUI.refresh(game, mootPage);
        if (screen === "lot" || screen === "design") FrostSiteboard.supply(game);
        if (screen === "forge") FrostArmory.supply(game, el.content);
        if (screen === "bag" && tab === 5) FrostLocker.supply(game, wardrobe);
        if (screen === "bag" && tab === 1 && wardrobe.hunt) FrostHallmarkUI.supply(game, wardrobe.hunt);
        if (screen === "camp" && camp.tab === 4) FrostStorybook.arrive(s);
        else if (screen === "civic" || screen === "camp" || screen === "trade") refreshLedger();
        if (screen === "district" && FrostDistrict.active(game)) refreshLedger();
        if (screen === "winter" && !winter.study && winter.chapter<2) refreshLedger();
        if (screen === "fieldbook" && game.town && fieldbook.page < 3) refreshLedger();
        if (screen === "reliquary" && !relicUI.inspect) refreshLedger();
        if (screen === "party") {
          if ($("#partyStage").dataset.route !== String(Frost.route(s))) {
            refreshLedger();
            if (el.win.classList.contains("expanded")) expandParty(true);
          } else FrostRoadbook.arrive(s);
          FrostReports.liveGoods(s, $("#partyGoods"));
          $("#relicDoor").textContent = FrostReliquary.door(s);
          $("#campDoor").textContent = FrostCamp.call(s);
          $("#huntDoor").textContent = huntName();
        }
        if (screen === "quarry") FrostBounties.refresh(game, bounties);
        if (screen === "gadgets") FrostGadgetsUI.supply(game, gearworks);
        if (screen === "lockyard" || screen === "party") FrostLockyard.refresh(game, view, lockyard);
        if (screen === "tide") FrostTide.refresh(game);
        if (screen === "report") FrostReports.refresh(game, logTab, resource, view.feedback);
        break;
      case "end":
        if (p === "victory") chime();
        else if (game.delve?.left) note(220, 440, 0.563);
        else note(180, 36, 0.96);
        FrostSorties.finish(game, save());
        break;
    }
  }
  function wallet() {
    $("#wallet").innerHTML =
      screen &&
      [
        "bag",
        "flagstaff",
        "gadgets",
        "forge",
        "lot",
        "design",
        "party",
        "gates",
        "prism",
        "abbey",
        "winter",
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
  function gear(g) {
    return `${FrostArmory.icon(g, s.tide)}<div><b class="t${g.tier}">${gearName(g)}</b><small>${tiers[g.tier]} · ${FrostArmory.mainStats(g, "<br>")}${g.tier === 3 ? "<br>✦ " + relics[g.slot] : ""}${g.soul ? "<br>铸魂 · " + FrostSoulbook.itemTitle(g) : ""}</small></div>`;
  }
  const detailTools = `<button class="expand loupe" data-act="examine" aria-label="放大模型" title="放大模型" aria-pressed="false">
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
      <path d="M3 9V3H9M15 3H21V9M21 15V21H15M9 21H3V15"/>
    </svg>
  </button>
  <button data-act="caseLight" aria-keyshortcuts="L" aria-label="切换照明" class="case-light">
    <svg aria-hidden="true" viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.45">
      <path d="M12 1c2 6-4 6-4 10 0 3 2 4 4 4s4-1 4-4c0-2-1-4-4-10ZM4 13l4 5h8l4-5M12 18v4m-5 0h10"/>
    </svg><span aria-live="polite">原光</span><kbd>L</kbd>
  </button>
  <button data-act="casePhoto" aria-keyshortcuts="F Shift+F" class="case-photo" aria-label="保存装备原图，Shift 加 F 导出透明底" title="F 保存原图 · Shift + F 导出透明底">
    <svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.6">
      <path d="M2 7H7L9 4H15L17 7H22V20H2Z"/><circle cx="12" cy="13" r="4"/>
    </svg><span>留影</span><kbd>F</kbd>
  </button>
  <div class="studio-tools">
    <button data-act="detail:-1" aria-label="缩小模型">−</button>
    <button data-act="detail:0" aria-label="还原模型视野"><output>100%</output></button>
    <button data-act="detail:1" aria-label="放大模型细节">＋</button>
  </div>`;
  const historyUI = FrostBattles.state();
  const gleanPage = FrostGlean.state();
  let gleanPack = null;
  const gearworks = FrostGadgetsUI.state();
  const wardrobe = FrostArmory.state();
  const A = FrostArsenal,
    L = FrostLocker,
    K = FrostKits;
  function filterLoot(preferred = -1) {
    const ids = L.listed(game, wardrobe, category);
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
    title("霜港铁匠铺", FrostArmory.smithy(game, btn), true);
    FrostArmory.supply(game, el.content);
  }
  function gates(focus = "") {
    title("秘境之门", FrostCrossroads.page(game, rank, { portrait, resource, hot }), true);
    FrostCrossroads.bind(el.content, focus);
  }
  function partyHit(id, finish, crit, absorbed = 0, route = Frost.route(s), boss = s.laps % 5 === 4, touch = null) {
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
    const material = id === -1 || absorbed ? "plate" : touch?.material ?? ["wood", "plate", "crystal", "scale"][route];
    music.impact({
      material,
      force: finish ? 1.17 : crit ? 0.669 : 0.32,
      lethal: finish,
      heavy: finish || id === 3,
      angle: id < 0 ? -0.91 : 0.78,
      school: id === 2 ? 2 : 0,
      boss,
      point: touch?.point,
    }, undefined, 0, touch?.facet);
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
      <canvas id="partyStage" width="1800" height="720" data-lens="wide" aria-label="横版小队自动战斗"></canvas>
      <button class="expand" data-act="expand" aria-label="放大远征画面" aria-pressed="false" title="放大远征画面　·　F2 跟拍">
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
          <path d="M3 9V3H9M15 3H21V9M21 15V21H15M9 21H3V15"/>
        </svg>
      </button>
      <button class="party-lens" data-act="partyLens" aria-label="跟拍远征" aria-pressed="false"
        aria-keyshortcuts="F2" aria-controls="partyStage" title="F2　跟拍小队交锋">
        <span>跟拍</span><kbd>F2</kbd>
      </button>
      <button class="party-paint" data-act="paint" aria-label="绘制远征画作" aria-keyshortcuts="Shift+F"
        title="Shift + F　画下这一刻"><span>作画</span><kbd>⇧ F</kbd></button>
      <button class="party-photo" data-act="partyPhoto" aria-label="保存远征画面" aria-keyshortcuts="F"
        title="F　保存远征原图"><span>留影</span><kbd>F</kbd></button>${FrostWayside.menu(s)}</div>
      <div class="tabs routes">${jobs.map((j, i) => btn("route:" + i, FrostCamp.art(i) + j.name + "<span>" + FrostRoadbook.redirect(s, i, Q.names[i]) + "</span>", r === i ? "active" : "")).join("")}</div>
      <div class="party-income">每 ${game.period.toFixed(2)} 秒　${game.yield.map((n, i) => (n ? `<span>${resource(i)} ${resources[i]} ${n}</span>` : "")).join("")}
      ${s.tide.sailing ? '<b class="seaInk">潮晶 +1</b>' : ""} ${Q.names[r]} +1${s.civic.open ? '<span id="partyGoods"></span>' : ""}${FrostRoadbook.party(s)}</div>
      <div class="party-actions">
       <button data-act="camp" id="campDoor" class="primary">${FrostCamp.call(s)}</button>
       <button data-act="quarry" id="huntDoor">${huntName()}</button>
       ${btn("recruit", "小队 Lv." + s.party + (s.party < 12 ? "　训练<small>" + pay(game.recruitCost) + "</small>" : "　已满"), "", s.party >= 12)}
       <button data-act="reliquary" id="relicDoor">${FrostReliquary.door(s)}</button>
       ${btn("pauseParty", s.paused ? "继续远征" : "小队休整")}${btn("toggleMini", s.mini ? "关闭画中画" : "打开画中画")}${btn("report", freshReceipt ? "离线战报" : "远征战报", freshReceipt ? "new-receipt" : "")}
       ${FrostPennantsUI.door(s)}
       ${game.town ? FrostLockyard.entry(s, btn, "lock-door") : ""}
      </div>
      <div class="party-aside">${s.saga.ship ? `<small>支援 X · ${FrostChronicle.crewText(game, r, s.saga.ship)}</small>` : "<small>每 5 战遇首领，带随队令获胜得帆布。离线最多 8 小时。</small>"}<small>每 5 战　${Q.names[r]} +${formation.captain}　符文 +${1 + formation.extra}${r === 3 ? "　潮晶 +2" : ""}　·　${s.company.itinerary ? "换线停路书" : "换线会重开本场"}</small></div>`,
      true,
    );
    FrostReports.liveGoods(s, $("#partyGoods"));
    Expedition($("#partyStage"), s, false, null, view.feedback);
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
      ${FrostLockyard.entry(s, btn, "cta")}
      ${btn("tide", "北港　·　" + (s.tide.tower ? "潮汐灯塔 Lv." + s.tide.tower : "营造潮汐灯塔"), "cta")}
      ${btn("ship", "东岸　·　" + (s.saga.ship ? V.hulls[s.saga.ship] : "建造座舰"), "cta")}
      ${s.buildings.map((b) => row(`<b>${plans[b.type].name}　Lv.${b.level}</b><small>${plans[b.type].effect}</small>`, btn("lot:" + b.site, "管理"), maquette(b.type, b.site))).join("")}
      ${btn("build", "选择地块", "cta primary")}`,
    );
  }
  const buildingPrice = (cost) => FrostSiteboard.price(game, cost, resource);
  function lot() {
    const b = s.buildings.find((b) => b.site === site);
    if (!b) {
      const base = guild.plans ? 8 : 1;
      title(
        "新建建筑",
        `${FrostSiteboard.catalog(game, site, guild.plans)}
          <div class="tabs port-catalog">${["基础与防御", "民生与贸易"].map((t, i) => btn("catalog:" + i, t, i === guild.plans ? "active" : "")).join("")}</div>
          <div class="grid">${plans
            .slice(base, base + 7)
            .map((p, i) =>
              btn(
                "plan:" + (i + base),
                maquette(i + base) +
                  `<div>${p.name}<small>${p.effect}</small><small>${buildingPrice(p.cost)}</small></div>`,
                "plot-plan",
              ),
            )
            .join("")}</div>`,
        true,
      );
    } else {
      FrostSiteboard.manage(game, view, b, { title, pay: buildingPrice, close, cityChange, say });
    }
  }
  function designPanel() {
    FrostDrawing.panel(game, view, design, { title, detailTools, pay: buildingPrice, dispatch: act, close });
  }
  function roadButton(cmd,label,cls="",disabled=false) {
    const button=btn(cmd,label,cls,disabled);
    if(cmd!=="home"||!FrostRoamUI.back(game,roamPage))return button;
    return btn("rwReturn","回到旷野","rw-return")+button;
  }
  function result() {
    const spoils = FrostLoot.spoils(game, FrostSorties.current(game)?.match);
    const prize = FrostLoot.prize(game, { row, gear }, spoils);
    if (game.gale) return FrostGaleUI.result(game, {title, btn:roadButton, prize});
    if (game.moot) return FrostMootUI.result(game, {title, btn:roadButton, prize, hot});
    if (game.raid) return FrostRaidUI.result(game,{title,btn,prize});
    if (game.abbey) return FrostAbbeyUI.result(game, {title,btn,prize});
    if (game.prism) return FrostPrismUI.result(game,{title,btn,prize});
    if (game.boarding) return FrostGangway.result(game,{title,btn,prize});
    if (game.vigil) return FrostNightdesk.result(game,{title,btn,prize});
    if (game.caravan) return FrostDepot.result(game, {title,btn,prize});
    if (game.finale) return FrostLeaves.result(game, { title, btn, prize });
    if (game.delve) return FrostCanalChart.result(game, { title, btn, prize });
    FrostChronicle.report(game, { btn:roadButton, hot, portrait, prize, spoils, title, orders:FrostAutoBattleUI.receipt(game), series:FrostSortiesUI.receipt(game) });
  }
  const saveDetails = FrostArchives.details;
  const storageNotice = () => FrostArchives.warning(corrupt,storageError,extraFull);
  function copies() {
    let unavailable=false;
    pin = null;
    savedRows = [];
    try {
      pin = records.pinInfo(localStorage);
      savedRows = records.history(localStorage,Date.now());
    } catch {
      unavailable=true;
    }
    FrostArchives.history(savedRows,!!pin?.raw,unavailable||corrupt||storageError,{title,btn});
    if (unavailable) $("#fileHint").textContent = "无法读取本机备份。请返回存档管理，导出当前进度。";
  }
  function pinSave() {
    if (corrupt || showcase || !pin) return;
    if (screen === "copies" && pin.raw !== null) return show("replaceCopy");
    if (screen !== "copies" && screen !== "replaceCopy") return;
    try {
      if (!records.pin(localStorage,s,Date.now(),pin)) {
        show("copies");
        $("#fileHint").textContent="手动备份已变化，请重新核对。";
        return;
      }
      extraFull=false;
      show("copies");
      say("已保留手动备份");
    } catch (err) {
      if (err instanceof FrostRecords.Conflict) return blockWriting(true);
      $("#fileHint").textContent="手动备份未写入，请导出存档并检查本机空间。";
    }
  }
  function backups() {
    let last = null;
    try {
      last = vault.prior(localStorage, Date.now());
    } catch {}
    pending = null;
    title(
      "存档管理",
      `${storageNotice()}${saveDetails(s, showcase ? "繁荣体验" : corrupt ? "临时角色" : "当前角色")}
      <p>导出文件可在其他设备上恢复。${showcase ? "体验版存档只能导入体验版。" : "文件中包含角色、港城和远征进度。"}恢复时返回霜港，远征最多结算 8 小时离线收益。</p>
      <div class="pair">${btn("exportSave", "导出存档", "primary")}${btn("pickSave", "选择存档文件")}</div>
      <input type="file" accept=".json,application/json" aria-label="选择霜港存档" hidden id="restoreFile">
      <p id="fileHint" role="status"></p>
      ${!showcase ? btn("copies", "本机备份　·　查看与保留进度", "cta") : ""}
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
      chosen = records.replace(localStorage, pending, s, now, corrupt);
    } catch (err) {
      if (err instanceof FrostRecords.Conflict) return blockWriting(true);
      $("#fileHint").textContent = "无法保存到本机，请检查存储权限和可用空间。当前进度已保留。";
      return;
    }
    s = chosen.data;
    freshReceipt = !!chosen.idle;
    pending = null;
    corrupt = storageError = extraFull = false;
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
  function atHarbor() {
    return !showcase && game.town && !game.result && !view.parley && !view.build &&
      !view.stroll && !view.south && !piloting && !film && !conflict && !corrupt && !arrival;
  }
  function enterPier(fresh = false) {
    if (!atHarbor()) return;
    if (screen) close();
    clearInput();
    screen = "muster";
    el.hud.inert = true;
    arrival = FrostArrival.open(view, fresh, {
      vault,
      awake: audioOn,
      change() {
        if (s.sound) music?.strike(6);
      },
      sweep(id, hit, hand = 0) {
        if (!s.sound) return;
        music?.strike([0, 9, 4, 8, 10, 9, 0][id]);
        if (hit === 2 && hand && id === 6) music?.strike(8);
      },
      fullscreen: toggleFullscreen,
      store(data) {
        if (!fresh || conflict || !arrival?.fresh) return null;
        try {
          return records.replace(localStorage, data, null, Date.now());
        } catch (err) {
          if (err instanceof FrostRecords.Conflict) blockWriting(true);
          return null;
        }
      },
      done(action, chosen) {
        arrival = null;
        if (fresh) {
          FrostThreshold.show(transition, "霜港城", {s: chosen?.data || s, town: true}, {});
        }
        if (action === "restore" && chosen) {
          s = chosen.data;
          freshReceipt = !!chosen.idle;
          corrupt = storageError = extraFull = false;
          game = new Frost.World(s, event);
          view.game = game;
          changeScene();
          chime();
          say(chosen.idle ? "归港　·　离线远征 " + chosen.idle + " 战" : "存档已恢复");
          return;
        }
        // Time at the first fitting isn't expedition time. Reopening
        // the pier in town leaves the live company's clock untouched.
        if (fresh) {
          s.time = Date.now();
          records.prepare(s, s.time);
        }
        if (action === "apply") view.dress();
        close();
        if (!fresh && action === "cancel") show("menu");
        if (action === "apply" && s.sound) music?.strike(1);
      }
    });
    if (!arrival) close();
  }
  let manualKey;
  function menu() {
    const selected = el.content.contains(document.activeElement) ? document.activeElement.dataset.act : null;
    FrostInterlude.open(game,view,{btn,title,warning:storageNotice(),showcase,refit:atHarbor(),corrupt});
    if(selected){
      const still = Array.from(el.content.querySelectorAll("button")).find(b=>b.dataset.act===selected&&!b.disabled);
      (still || el.content.querySelector(".rest-resume"))?.focus({preventScroll:true});
    }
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
  function refreshChart() {
    display();
    el.content.querySelector(".mh-default:enabled")?.focus({preventScroll:true});
  }
  function display() {
    switch (screen) {
      case "tactics":
        FrostAutoBattleUI.panel(game, tactics, { title, btn });
        break;
      case "roamTent":
        FrostCampingUI.panel(game,roamPage,{title,btn});
        break;
      case "packtrain":
        FrostPacktrainUI.panel(game,freight,{title,btn});
        break;
      case "fishmarket":
        FrostFishmarketUI.panel(game,counter,{title,btn});
        break;
      case "roam":
        FrostRoamUI.atlas(game,roamPage,{title,btn,hot,refresh:refreshChart});
        break;
      case "roamTalk":
        FrostRoamUI.speak(game,roamPage,{title,btn,view,detailTools});
        break;
      case "nightdesk":
        FrostNightdesk.panel(game,nightdesk,{title,btn,hot});
        break;
      case "winter":
        FrostWinterUI.page(game, view, winter, {title, btn, detailTools, hot, art: FrostGuild.art});
        break;
      case "raid":
        FrostRaidUI.page(game,view,raidBook,{title,btn,detailTools,hot});
        break;
      case "raidField":
        FrostRaidUI.instructions(game,{title,btn,hot});
        break;
      case "abbey":
        FrostAbbeyUI.page(game, view, chain, {title, btn, detailTools, icon: FrostArmory.icon});
        break;
      case "abbeyField":
        FrostAbbeyUI.instructions(game, view, chain, {title, btn, hot, icon: FrostArmory.icon});
        break;
      case "prism":
        FrostPrismUI.page(game,view,glass,{title,btn,detailTools,preview:Art.mirrors.preview});
        break;
      case "prismField":
        FrostPrismUI.instructions(game,view,{title,btn,hot});
        break;
      case "gangway":
        FrostGangway.panel(game,{title,btn,hot,go(point){
          if(screen!=="gangway"||game.result)return;
          close();FrostBoarding.click(game,point);hud();
        }});
        break;
      case "nightmap":
        FrostNightmap.panel(game,{title,btn,hot,go(point){
          if(screen!=="nightmap"||game.result)return;
          close();FrostCurfew.click(game,point);hud();
        }});
        break;
      case "depot":
        FrostDepot.panel(game,view,depot,{title,btn,pay});
        break;
      case "roadmap":
        FrostWaybill.panel(game,{title,btn,hot});
        break;
      case "retract":
        FrostDepot.retract(game,{title,btn});
        break;
      case "gadgets":
        FrostGadgetsUI.panel(game, view, gearworks, { title, btn, hot, detailTools, resource });
        break;
      case "fieldbook":
        FrostLeaves.panel(game, fieldbook, { title, btn, hot });
        break;
      case "lamps":
        FrostLeaves.lamps(game, { title, btn });
        break;
      case "cantor":
        FrostLeaves.tips(game, { title, btn, hot });
        break;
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
      case "glean":
        FrostGleanUI.page(game,view,gleanPage,{title,btn,detailTools,armory:FrostArmory},gleanPack);
        gleanPack = null;
        break;
      case "footrace":
        FrostFootraceUI.page(game, racePage, { title, btn });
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
        FrostCamp.panel(game, camp, { title, btn, feedback: view.feedback });
        break;
      case "lockyard":
        FrostLockyard.panel(game, view, lockyard, { title, btn, resource });
        break;
      case "gale":
        FrostGaleUI.page(game, mootPage, view, {title, hot, detailTools});
        break;
      case "stitch":
        FrostStitchUI.page(game,view,stitches,{title,detailTools});
        break;
      case "windpost":
        FrostWindpostUI.page(game,windpost,{title,hot});
        break;
      case "moot":
        FrostMootUI.page(game, mootPage, {title, hot, view, detailTools});
        break;
      case "mootTour":
        FrostTourUI.page(game, voyage, view, {title, detailTools});
        break;
      case "mootField":
        if (game.gale) FrostGaleUI.field(game, {title, hot});
        else FrostMootUI.field(game, {title, hot});
        break;
      case "mootDraft":
        FrostMootUI.draft(game, mootPage, {title, hot});
        break;
      case "flagstaff":
        FrostFlagstaffUI.page(game, view, staff, {title, detailTools});
        break;
      case "courier":
        FrostCourierUI.open(courierPage,{
          g:game,view,title,hot,save,show,
          hush:()=>{if(audio)FrostHuntAudio.hush(audio);},
          sound:(event)=>{
            if(audio&&music&&s.sound)FrostHuntAudio.play(audio,music.effects,"airmail",event);
          },
          back:()=>{
            if(courierPage.from==="windpost")show("windpost","back");
            else if(courierPage.from==="pennants")show("pennants",mootPage.partyBack);
            else if(courierPage.from==="moot")show("moot",mootPage.page);
            else close();
          }
        });
        break;
      case "pennants":
        title("随队令", FrostPennantsUI.panel(game, mootPage.partyBack), true);
        FrostPennantsUI.frame(game, view.feedback, partyHit);
        break;
      case "party":
        party();
        break;
      case "report":
        FrostReports.panel(game, logTab, { title, btn, resource, feedback: view.feedback });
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
      case "copies":
        copies();
        break;
      case "replaceCopy": {
        const row = savedRows.find(item => item.index === FrostRecords.manual);
        title("更新手动备份", `<div class="save-pair">${row ? saveDetails(row.data,"原手动备份") : ""}${saveDetails(s,"当前角色")}</div>
          <p>原手动备份将被替换。最近的自动备份和本机主存档保留。</p>
          <div class="pair">${btn("copies","取消")}${btn("copyNow","确认更新","primary")}</div>
          <p id="fileHint" role="status"></p>`);
        break;
      }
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
        if (game.range) {
          title("返回霜港？",`<p>${game.range.skiff?"钓获会保留，下次从下水处出发。":"收好沿途的战利品，记下当前位置。"}回港后点「续探」或按 Shift + G 继续探索。</p>
            <div class="pair">${btn("close","继续探索")}${btn("home","返回霜港","primary")}</div>`);
          break;
        }
        if (FrostRoamUI.back(game,roamPage)) {
          const task=game.moot?"本场猎技与夺旗进度会清空。":game.gale?"本场决战会结束。":"已拾取的物品会保留，战斗进度将重置。";
          title("离开战场？",`<p>${task}可在旷野入口继续探索，或直接回港。</p>
            <div class="pair">${btn("close","继续战斗","primary")}${roadButton("home","返回霜港")}</div>`);
          break;
        }
        if (game.gale) {
          title("撤回霜港？",`<p>本次决战会结束，猎谱、猎市和风纹全部保留。</p>
            <div class="pair">${btn("close","继续决战","primary")}${btn("home","撤回霜港")}</div>`);
          break;
        }
        if (game.moot) { FrostMootUI.leave({title, btn}); break; }
        if(game.raid){ FrostRaidUI.leave(game,{title,btn}); break; }
        if (game.abbey) {
          title("离开修院？",`<p>本次断盘和伤害记录会清空。铸好的铭板保留，只有击败曳锚人才能带回战利品。</p>
            <div class="pair">${btn("close","继续战斗")}${btn("home","返回霜港","primary")}</div>`);
          break;
        }
        if(game.prism){
          title("退出镜厅？",`<p>回港后，本场引灯和伤害记录不保留。战利品只在击败背灯人后结算。</p>
            <div class="pair">${btn("close","继续战斗")}${btn("home","离开镜厅","primary")}</div>`);
          break;
        }
        if(game.boarding){ FrostGangway.leave(game,{btn,title}); break; }
        if(game.vigil){ FrostNightdesk.leave(game,{btn,title}); break; }
        if(game.caravan){ FrostDepot.leave(game,{btn,title}); break; }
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
          `<p>将从一级骑士和最初的三栋建筑重新开始。原进度会保留在存档管理中，直到下次恢复或重新开始。</p>${btn("erase", "确认重新开始", "cta")}`,
        );
        break;
      case "manual":
        manualKey = FrostHandbook.open(game,{title,btn,pc,hot});
        break;
    }
  }
  function cancelGadget() {
    FrostFX.gadgets.dismiss(view);
    return FrostGadgets.cancel(game);
  }
  function clearInput(keepSpell = false) {
    shiftTap = null;
    transfer = null;
    if(game?.range?.scout)FrostFalconry.clear(game);
    if(game?.range?.angling)FrostShoals.release(game);
    if (view) view.flagAim = null;
    if (view?.rightPointer != null) {
      const id = view.rightPointer;
      view.rightPointer = null;
      if (el.world.hasPointerCapture(id)) el.world.releasePointerCapture(id);
    }
    FrostMouseWalk.end(view);
    FrostSightline.clear(view);
    talk?.cancel();
    FrostRhythm.clear(game);
    cancelGadget();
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
    held = null;
    pan = null;
    game.direction(0, 0);
    el.tip.hidden = true;
  }
  function close() {
    const outside=screen&&FrostRoamUI.back(game,roamPage,screen);
    if (screen==="roamTent") FrostCampingUI.dispose(game,roamPage);
    if (game.moot?.draft) {
      if (screen !== "mootDraft") show("mootDraft");
      return;
    }
    if (screen === "bag" && gleanPack && gleanPack.field === game.trophies && FrostGlean.on(game)) {
      FrostLikenessUI.leave(wardrobe);
      el.win.classList.remove("expanded", "inspecting");
      pending = null;
      return show("glean", "fromBag");
    }
    gleanPack = null;
    manualKey = null;
    if (screen === "courier") FrostCourierUI.leave(courierPage);
    if (screen === "design") FrostDrawing.leave(design);
    if (screen === "tactics") FrostAutoBattleUI.returnToGate(tactics);
    if (screen === "district") FrostDistrict.start(game);
    if(view?.parley)return talk.stop();
    clearInput();
    FrostLikenessUI.leave(wardrobe);
    pending = null;
    view.clearStudio();
    el.win.classList.remove("expanded", "inspecting");
    screen = "";
    el.veil.hidden = true;
    if(outside&&game.roam())return changeScene();
    music?.sync(game, screen);
    el.content.innerHTML = "";
    el.hud.inert = false;
    $("#buildHud").inert = false;
    $("#strollHud").inert = false;
    last = performance.now();
    save();
    hud();
  }
  const views = ["", "港城全景", "灯火长街", "东部船坞", "环岛远眺", "北港灯塔", "潮轮引桥", "东港纸鸢", "六境北门"];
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
  function pierStand(on) {
    const stand = $("#kiteStand");
    stand.hidden = !on;
    if (!on) return;
    const id = s.kites.display;
    stand.querySelector("b").textContent = id < 0 ? "纸鸢已收起" : Art.kite.names[id];
    stand.querySelector("small").textContent = "找回 " + FrostKites.count(s) + "/12　·　Q E 换鸢";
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
    pierStand(n === 7);
    cameraInfo();
  }
  function savePicture(blob, title) {
    const a = document.createElement("a");
    const url = URL.createObjectURL(blob);
    a.download = title;
    a.href = url;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }
  // Canvas.toBlob snapshots the pixels immediately. Do not sample a
  // fresh battle or stop the live squad while the PNG encoder is busy.
  let savingParty = false;
  function partyPhoto() {
    const canvas = screen === "party" ? $("#partyStage") : screen === "report" ? $(".re-paint") : null;
    if (!canvas || savingParty || !canvas.dataset.round) return;
    const { route, round, progress, lens } = canvas.dataset;
    const trial = canvas.closest('.reprise[data-trial="true"]');
    const kind = trial ? "试演" : screen === "party" ? "远征" : "回放";
    const label = lens === "follow" ? "跟拍" : "全景";
    const stamp = Math.round(Number(progress) * 10000);
    const name = `烬誓-${kind}-${jobs[route].name}-第${round}战-${label}-${stamp}.png`;
    savingParty = true;
    try {
      canvas.toBlob((blob) => {
        savingParty = false;
        if (blob) savePicture(blob, name);
        else say("远征原图保存失败，请重试");
      }, "image/png");
    } catch {
      savingParty = false;
      say("远征原图保存失败，请重试");
    }
  }
  async function casePhoto(transparent = false) {
    const tool = $("#window.inspecting .case-photo");
    if (!tool || tool.disabled || !view.inspection?.plate) return;
    const side = view.inspection.fitSide;
    const name = "烬誓-" + (transparent ? "透明" : "") + "行装-" + (side ? side + "-" : "") +
      Art.dais.names[view.caseLight || 0] + ".png";
    const label = tool.querySelector("span");
    tool.disabled = true;
    try {
      const picture = view.inspection.plate(transparent);
      if (!picture) return;
      label.textContent = "绘制";
      savePicture(await picture, name);
    } catch (err) {
      console.error(err);
      say("装备原图保存失败，请重试");
    } finally {
      tool.disabled = false;
      label.textContent = "留影";
    }
  }
  function paintFromHere() {
    if (!view || view.gallery || conflict || arrival || film || piloting || view.parley) return;
    const lodge = view.lodge, photo = view.frozen;
    if (lodge?.pending || lodge?.hand) return;
    const menu = { save, copy: savePicture };
    try {
      if (lodge) {
        FrostLodgeUI.blur(view);
        if (lodge.render.mode === "table") {
          const h = lodge.render.plan.look[4];
          menu.selected = h >= 4 && h < 10 ? h - 4 : -1;
          menu.choose = (i) => FrostLodgeUI.hang(view, i);
        } else {
          menu.place = "南堤 · " + lodge.at;
          menu.subject = "炉边";
          menu.source = lodge.render.photo(true);
          if (!menu.source) return;
        }
      } else if (screen === "fishmarket") {
        const art = FrostFishmarketUI.draft(s,counter);
        if (!art) return;
        Object.assign(menu,art);
      } else if (!screen && (photo || view.stroll)) {
        if (photo) FrostReview.pause(view);
        clearInput(true);
        Object.assign(menu, photo ? FrostStill.caption(game, photo) :
          { place: street.streets(view.stroll), subject: skies[view.mood] });
        menu.source = view.photograph(true);
      } else if (screen === "party" || screen === "report") {
        const stage = screen === "party" ? $("#partyStage") : $(".re-paint");
        if (!stage?.dataset.round || !stage.width || !stage.height) return;
        // The expedition keeps resolving while the player frames this instant.
        if (screen === "report") FrostReprise.hold(stage);
        menu.source = Expedition.miniature(stage);
        if (!menu.source) return;
        menu.place = jobs[stage.dataset.route].name;
        menu.subject = stage.closest('.reprise[data-trial="true"]') ? "远征试演" :
          screen === "report" ? "远征回放" : "横版远征";
      } else if (screen !== "fieldbook" || !game.town || fieldbook.page !== 7) return;
      FrostGalleryUI.open(view, menu);
    } catch (err) {
      console.error(err);
      say("这幅风景没能绘成，请重试");
    }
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
      const caption = photo && FrostStill.caption(game, photo);
      const title = caption
        ? "烬誓-" + caption.place + "-" + caption.subject + ".png"
        : "霜港-" +
          (district ? "南堤街区" : walking ? street.streets(walking) : views[view.vantage]) +
          "-" +
          skies[view.mood] +
          ".png";
      const blob = await (district ? FrostSouth.capture(district) : view.photograph());
      savePicture(blob, title);
    } catch (err) {
      console.error(err);
      say("风景导出失败，请降低画质后重试");
    } finally {
      button.disabled = false;
      button.innerHTML = original;
    }
  }
  function southPlan(at = -1, dispatch = null, visiting = null) {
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
      resonance: () => s.sound && audio && music ? { audio, bus: music.effects } : null,
      initialLot: at,
      dispatch,
      visiting,
      leave: (destination, viewingLot) => {
        if (destination === "revisit") {
          // Use the committed street after building or discarding a draft.
          viewingLot = FrostHearthTales.door(s.civic.south?.tiles, visiting);
          if (viewingLot < 0) {
            buildMode(original);
            say("这栋民居已拆除");
            return;
          }
        }
        if (destination === "walk" || destination === "revisit") {
          buildMode(true);
          street.start(view);
          street.quay(view, viewingLot);
          last = performance.now();
          return;
        }
        buildMode(destination ? false : original);
        if (destination === "raid") return show("raid",viewingLot);
        if (destination === "posts") return show("bastion", "muster");
        if (destination === "ward") return show("district", -2);
        if (destination === "edict") {
          guild.tab = 7;
          return show("civic");
        }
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
    if(view?.parley)return;
    if (game.result && name !== "result") return;
    if (game.moot?.draft && !["mootDraft","leave"].includes(name)) return;
    if (name === "tactics" && !FrostAutoBattleUI.open(game, tactics, screen === "gates" ? origin : null)) return;
    if (name === "fishmarket" && !FrostFishmarketUI.open(game,counter)) return;
    if (name === "map" && game.range) name = "roam";
    if (screen==="roamTent" && name!=="roamTent") FrostCampingUI.dispose(game,roamPage);
    if (name==="roamTent" && !FrostCampingUI.open(game,roamPage,view)) return;
    if ((name==="roam"||name==="roamTalk") && !game.range) return;
    if(name==="packtrain"){
      if(view.south||view.build||view.stroll||view.frozen)return;
      if(!FrostPacktrain.allowed(game))return say("先脱离战斗，到岸上再调派驮队。");
      FrostPacktrainUI.open(game,freight,screen==="roam"?roamPage.lane:null);
    }
    if (name==="roam" && !(screen==="packtrain"&&freight.from&&roamPage.lane)) FrostRoamUI.open(game,roamPage);
    if (name === "map" && game.moot) name = "mootField";
    if (name === "mootField" && !game.moot) return;
    if (name === "mootDraft" && !game.moot?.draft) return;
    if (name === "stitch") {
      if (!game.town || view.south || view.build || view.stroll || view.frozen) return;
      FrostStitchUI.open(s, stitches, screen === "flagstaff" ? staff : null, screen === "mootTour");
      if (screen==="bag" && origin==="loom" && wardrobe.loom) FrostStitchUI.tapestry(s,stitches,wardrobe.loom);
    }
    if(name==="windpost"){
      if(!game.town||view.south||view.build||view.stroll||view.frozen)return;
      FrostWindpostUI.open(s,windpost,origin==="back");
    }
    if (name === "courier") {
      if (!game.town||view.south||view.build||view.stroll||view.frozen||screen==="courier") return;
      courierPage.from=screen;
      if(audio&&music&&s.sound)FrostHuntAudio.prepare(audio,music.effects,"airmail");
    }
    if (name === "pennants") mootPage.partyBack = screen==="windpost"?-2:screen === "moot" ? mootPage.page :
      screen === "courier" ? origin : origin === 5 ? 0 : -1;
    if (name === "moot" && screen === "pennants" && origin === -1) origin = mootPage.partyBack;
    if (name === "mootTour") {
      if (!game.town || view.south || view.build || view.stroll || view.frozen) return;
      if (origin !== "stitch" || voyage.book !== s.tour) FrostTourUI.open(game, voyage, origin);
      if (audio && music && s.sound) FrostHuntAudio.prepare(audio, music.effects);
    }
    if (name === "moot" || name === "gale") {
      if (!game.town || view.south || view.build || view.stroll) return;
      FrostMootUI.open(game, mootPage, origin);
      if(Number.isInteger(origin?.route)&&game.accessible(origin.route,1)){
         Object.assign(mootPage,{z:origin.route,rank:1,hard:false});
         if(!s.moot.wins.some(Boolean))mootPage.standard=1;
      }
      if (name === "gale") FrostGaleUI.init(game, mootPage);
      if (audio && music && s.sound) FrostHuntAudio.prepare(audio, music.effects);
    }
    if (name === "flagstaff") {
      if (!game.town || view.south || view.build || view.stroll) return;
      if (origin !== "stitch") {
        FrostFlagstaffUI.open(s, staff);
        staff.post = screen === "windpost";
      }
    }
    if(name==="glean"){
      if(!FrostGlean.on(game)||view.build||view.stroll||view.frozen)return;
      if (origin !== "fromBag") gleanPack = null;
      FrostGlean.open(game,gleanPage,!gleanPack);
    }
    if (name === "fieldbook") {
      if (view.build || view.stroll) return;
      FrostFieldbook.open(game, fieldbook, origin);
    }
    if (name === "lamps" && (!game.town || !s.canto.wins[0])) return;
    if (name === "cantor" && !game.finale && !(game.town && s.saga.ending)) return;
    if ((name === "codex" || name === "fieldbook") && game.raid) name = "raidField";
    if (name === "codex" && game.abbey) name = "abbeyField";
    if(name==="codex"&&game.prism) name="prismField";
    if (name === "codex" && game.delve) {
      name = "lantern";
      origin = 1;
    }
    if (name === "lantern") {
      if (!game.town && !game.delve) return;
      if (view.build) buildMode(false);
      FrostLantern.open(game, lantern, origin >= 0 ? origin : game.delve ? 1 : 0);
    }
    if (name === "map") name = game.town ? "gates" : game.raid ? "raidField" : game.abbey ? "abbeyField" : game.prism ? "prismField" : game.boarding ? "gangway" : game.vigil ? "nightmap" : game.caravan ? "roadmap" : game.delve ? "depths" : game.trail ? "rooms" : "leave";
    if(name==="nightdesk"){
      if(!game.town)return;
      if(view.stroll)street.stop(view);
      if(view.build)buildMode(false);
      FrostNightdesk.open(game,nightdesk,origin);
    }
    if (name === "winter") {
      if (!game.town || view.south) return;
      if (view.stroll) street.stop(view);
      if (view.build) buildMode(false);
      FrostWinterUI.open(s, winter, origin);
    }
    if (name === "raid") {
      if (!game.town || view.stroll || view.build || view.south) return;
      FrostRaidUI.open(s,raidBook,origin);
    }
    if (name === "raidField" && !game.raid) return;
    if (name === "abbey") {
      if (!game.town || view.stroll || view.build) return;
      FrostAbbeyUI.open(s, chain, origin);
    }
    if (name === "abbeyField" && !game.abbey) return;
    if(name==="prism"){
      if(!game.town||view.stroll||view.build)return;
      FrostPrismUI.open(s,glass,origin);
    }
    if(name==="prismField"&&!game.prism)return;
    if(name==="gangway"&&(!game.boarding||game.result))return;
    if(name==="nightmap"&&!game.vigil)return;
    if(name==="depot"){
      if(!game.town||view.build||view.stroll)return;
      FrostDepot.open(game,depot,origin);
    }
    if(name==="roadmap"&&!game.caravan)return;
    if(name==="retract"&&(!game.town||!game.s.road.journey))return;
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
      parcelFrom = origin === -2 ? -1 : origin;
      parcelTo = FrostSiteboard.destination(game, parcelFrom);
      if (origin === -3) {
        parcelFrom = parcelTo = -1;
        FrostDistrict.start(game,"civic",3,4);
      } else FrostDistrict.start(game, origin === -2 ? "civic" : "");
    }
    if (name === "lockyard") {
      if (!game.town) return say("请先返回霜港");
      if (view.vantage) buildMode(false);
      FrostLockyard.open(game, lockyard);
    }
    if (name === "tide") {
      if (view.build) buildMode(false);
      tidePage = !s.tide.tower ? 0 : !guide && s.tide.kills && !s.tide.crest ? 2 : 1;
      rank = 1;
    }
    if (name === "codex" && !game.town) FrostCodex.focus(game, codex);
    if (name === "reliquary") FrostReliquary.open(s, relicUI, screen);
    if (name === "gadgets") {
      if (!game.town || view.build || view.stroll) return;
      FrostGadgetsUI.open(game, gearworks, screen, origin);
    }
    if (name === "quarry") FrostBounties.open(s, bounties);
    if (name === "sigils") sigilPage = s.sigil >= 0 ? s.sigil : 0;
    if (name === "footrace") {
      const row = s.fights[historyUI.index];
      if (!game.town || !row?.pace) return;
      const previous = FrostRival.reference(s, historyUI.index, historyUI.compare);
      FrostFootraceUI.open(racePage, row, previous);
      if (audio && music && s.sound) FrostHuntAudio.prepare(audio, music.effects);
    }
    if (name === "battles") {
      if (!game.town) return;
      if (screen !== "footrace") FrostBattles.open(historyUI, game, screen === "bag" && tab === 2);
    }
    if (name === "report") {
      logTab = freshReceipt ? 1 : game.town ? 0 : 2;
      freshReceipt = false;
    }
    if (name === "gates")
      rank = screen === "tactics" && game.accessible(origin?.zone, origin?.rank) ? origin.rank : 1;
    if (name === "trade") FrostCharter.open(game, trade, origin);
    if (name === "bastion") FrostDefense.open(game, wall, origin);
    if (
      name === "yard" &&
      ((school.zone > 0 && !s.wins[school.zone - 1]) || (school.mode === 3 && !s.wins[school.zone]))
    )
      Object.assign(school, { zone: 0, mode: 0 });
    if (name === "bag" && screen==="stitch" && origin==="loom" && stitches.loom && stitches.loom===wardrobe.loom) {
      stitches.loom=null;
      tab=0;
    } else if (name === "bag" && !(screen === "reliquary" && relicUI.from === "bag")) {
      category = -1;
      bagScroll = 0;
      selected = 0;
      tab = origin === 3 ? 3 : s.bag.length ? 1 : 0;
      Object.assign(wardrobe, FrostArmory.state());
      if (origin?.rewardStyle !== undefined) {
        const visit = FrostLiveryUI.visit(game, origin.rewardStyle);
        if (visit) {
          tab = 0;
          wardrobe.livery = visit;
          wardrobe.slot = 8;
        }
      }
      if (origin === "mark") {
        tab = 1;
        wardrobe.hunt = FrostHallmarkUI.draft(game);
      } else if (origin?.wornGear && s.equip.includes(origin.wornGear)) {
        tab = 0;
        wardrobe.slot = origin.wornGear.slot;
      } else if (origin?.huntGear) {
        tab = 1;
        wardrobe.stored = s.kits.chest.includes(origin.huntGear);
        selected = L.source(s, wardrobe).indexOf(origin.huntGear);
      }
    }
    clearInput();
    if (!game.town && !screen) { clearTimeout(toastTimer); $("#notice").textContent=""; }
    if (game.town && roamPage.from && name!==roamPage.from.menu) roamPage.from=null;
    if (screen === "courier") FrostCourierUI.leave(courierPage);
    if (screen === "design" && name !== "design") FrostDrawing.leave(design);
    if (name !== "manual") manualKey = null;
    if (audio && game.moot && (name !== "result" || game.result !== "victory") && name !== "mootDraft") FrostHuntAudio.hush(audio);
    screen = name;
    el.veil.hidden = false;
    music?.sync(game, screen);
    el.hud.inert = true;
    $("#buildHud").inert = true;
    $("#strollHud").inert = true;
    display();
    el.content.scrollTop = 0;
    const plot = screen === "lot" && el.content.querySelector(".proof-board .proof-map button.is-on:enabled");
    const orders = screen === "tactics" && el.content.querySelector('.ab-gates [aria-pressed="true"]');
    const fromGate = screen === "gates" && origin?.hero === game.h && el.content.querySelector(".cross-orders");
    if (fromGate) fromGate.closest(".cross-board").dataset.route = String(origin.zone);
    const target = plot || orders || fromGate || el.content.querySelector(".mh-default:enabled") || (screen === "result" && el.content.querySelector(".outcome > .combat-spread")) ||
      el.content.querySelector(".rest-resume,#folio") ||
      el.content.querySelector('#gangSheet,#eveMap') ||
      el.content.querySelector('.ra-tier[aria-pressed=true],.ra-field [data-act="close"]') ||
      el.content.querySelector('.chain-tier[aria-pressed=true],.chain-field [data-act="close"]') ||
      el.content.querySelector('.prism-stair[aria-pressed=true],.prism-section [data-act="close"]') ||
      el.win.querySelector("button:not([hidden]):not([disabled])");
    target?.focus({ preventScroll: true });
    // A mouse press on the 3D map can return focus to the body at the
    // end of pointerdown. Never take it back from a new control.
    if (plot) requestAnimationFrame(() => {
      if (plot.isConnected && document.activeElement === document.body)
        plot.focus({ preventScroll: true });
    });
  }
  function changeScene() {
    tactics.director.release();
    if (game.town || game.range) roamPage.from=null;
    if (view.stroll) street.stop(view);
    view.build = false;
    view.vantage = 0;
    el.hud.hidden = false;
    $("#buildHud").hidden = true;
    $("#game").classList.remove("planning");
    if (audio) FrostHuntAudio.hush(audio);
    view.reset();
    close();
    if (view.garrison?.pending) {
      // Install the input shield on this click, before the first
      // animation frame can accept a held attack in the next room.
      el.hud.inert = true;
      transition.dataset.muster = "";
      FrostThreshold.show(transition, zones[game.zone].name, game, view);
    }
  }
  function labelLoupe(active) {
    const toggle = $(".loupe");
    toggle.setAttribute("aria-pressed", String(active));
    toggle.title = active ? "返回面板" : "放大模型";
    toggle.setAttribute("aria-label", toggle.title);
    return toggle;
  }
  function examine(active) {
    if (!view.inspection) return;
    el.win.classList.toggle("inspecting", active);
    const toggle = labelLoupe(active);
    el.content.scrollTop = 0;
    view.inspection.enlarge(active);
    (active ? $(".showpiece canvas") : toggle).focus({ preventScroll: true });
  }
  // The lens is a per-session preference. Leave the walk, battle ledger
  // and picture-in-picture on their own clocks, even while resting.
  let followParty = false;
  function frameParty(expanded) {
    const active = expanded && followParty;
    const canvas = $("#partyStage");
    const button = $(".party-lens");
    button.setAttribute("aria-pressed", String(active));
    button.title = active ? "F2　返回远征全景" : "F2　跟拍小队交锋";
    canvas.dataset.lens = active ? "follow" : "wide";
    Expedition(canvas, s, false, null, view.feedback);
  }
  function expandParty(flag) {
    el.win.classList.toggle("expanded", flag);
    const toggle = $(".expand");
    toggle.setAttribute("aria-pressed", String(flag));
    frameParty(flag);
    toggle.title = flag ? "还原远征画面" : "放大远征画面　·　F2 跟拍";
    toggle.setAttribute("aria-label", toggle.title);
    el.content.scrollTop = 0;
    toggle.focus({ preventScroll: true });
  }
  function walkAction(cmd) {
    const w = view.stroll;
    if (screen || !w || view.lodge) return;
    if(cmd==="house"){
      if(FrostLodgeUI.atDoor(w)){
        clearInput();
        FrostLodgeUI.visit(view, (at, action, visiting, option) => {
          clearInput();
          street.stop(view);
          if (action === "trace" && FrostClockwork.has(option)) {
            buildMode(false);
            if (!game.roam()) return;
            // Start at the usual trailhead or the last safe return point.
            // Unknown stones still use a search area, not their exact door.
            const p = FrostClockwork.stones[option];
            game.range.pin = FrostOutlands.trail(game, p.id);
            changeScene();
            if (game.range.pin) show("roam");
            else say("先沿大道前进，再在旅途手记中查看誓石。");
            return;
          }
          southPlan(at, null, visiting);
          const d = view.south;
          if (!d || d.selected !== at || d.net.cells[at]?.k !== 1) return;
          if (action === "advance") FrostSouth.act(d, "advance");
          if (action === "edit" || action === "clock") {
            FrostSouth.act(d, "studio");
            FrostSouth.act(d, "draft:interior");
            if (action === "clock") FrostLodgeUI.hangClock(view, option);
          }
        }, save);
      } else say("走近南堤的一户民居，面向屋门按 U");
      return;
    }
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
    if (cmd === "dole") {
      clearInput();
      if (!street.dole(view)) say("先开市签署治城令，结算一夜后可在粮摊看交班");
      return;
    }
    if (cmd === "bread") {
      clearInput();
      if (!street.bread(view)) say("开市后按 K 看粮摊与送粮车");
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
      return southPlan(p.quay, p.dispatch);
    }
    if (p.merchant != null) {
      clearInput();
      buildMode(false);
      return show("trade", p.merchant);
    }
    if (p.bread) {
      clearInput();
      guild.tab = 7;
      return show("civic");
    }
    if (p.wheel) {
      clearInput();
      guild.tab = 6;
      guild.wheel = s.civic.wheel?.active ?? 0;
      return show("civic");
    }
    if (p.posthouse) {
      clearInput();
      buildMode(false);
      return show("depot");
    }
    if (p.picket != null) {
      clearInput();
      FrostCamp.focus(camp, "member," + p.picket);
      return show("camp");
    }
    if (p.north) {
       clearInput();
       buildMode(false);
       Object.assign(game.h, FrostOutlands.northGate);
       return act("rwNorth");
    }
    if (p.gate) return show("gates");
    if (p.bell != null) return Art.carillon.pull(view, p.bell, note);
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
  // Reusing the renderer keeps the 3D film, the equipment studio and the
  // world within the same WebGL context budget. Keep the city modal alive
  // while replaying so returning never re-enters a duel or settles a win.
  let film=null;
  let piloting=null;
  function pilot(initial) {
    if (conflict || !game.town || game.result || view.parley || film || piloting || view.south) return;
    if (view.stroll) street.stop(view);
    if (view.build) buildMode(false);
    close();
    el.hud.inert = true;
    transition.hidden = true;
    $("#game").classList.add("piloting");
    piloting = FrostPilotage.create(game, view, $("#pilotDesk"), {
      save, hot, initial, logical:code=>PC.action(pc,code),
      audio:()=>s.sound && audio ? FrostSailingAudio.group(audio,music.effects) : null,
      done(where,refreshShip) {
        piloting=null;
        $("#game").classList.remove("piloting");
        el.hud.inert=false;
        clearInput();
        if (refreshShip) view.city();
        last=performance.now();
        if(where==="board" && game.beginBoarding()){
          changeScene();
          save();
          return;
        }
        view.draw(0);
        hud();
        if(where==="ship"||where==="party") show(where);
      }
    });
  }
  function projection(){
    if(film)return;
    const box=$("#whaleFilm");
    clearInput();
    const prior=document.activeElement;
    box.style.setProperty("--black","1");
    const playSound=cue=>s.sound && audio ? FrostCantoAudio.play(audio,music.effects,cue,{},game.h,view.camera) : null;
    const movie=FrostHomewater.start(view,box,playSound);
    film={movie,prior,from:screen};
    box.hidden=false;
    $("#game").classList.add("in-film");
    box.focus({preventScroll:true});
    last=performance.now();
  }
  function filmCommand(action){
    if(!film)return;
    if(action!=="skip"){
      film.movie.command(action);
      return;
    }
    const {movie,prior,from}=film;
    film=null;
    movie.stop();
    $("#whaleFilm").hidden=true;
    $("#game").classList.remove("in-film");
    clearInput();
    // Replace the last movie frame before the settlement is shown.
    view.draw(0);
    if(!from)show("result");
    else if(prior?.isConnected)prior.focus({preventScroll:true});
    last=performance.now();
  }

  function leafAction(cmd, param, n) {
    if(cmd === "leafFilm" && (screen === "lamps" || (screen === "result" && game.finale && game.result === "victory"))) return projection();
    if (cmd === "leafReturn" && screen === "result" && game.finale) {
      const won = game.result === "victory";
      game.home();
      changeScene();
      return show(won ? "lamps" : "cantor");
    }
    if (cmd === "leafOpen" && game.town) return show("fieldbook", 4);
    if (!["fieldbook", "lamps", "cantor", "codex"].includes(screen)) return;
    if (cmd === "leafBack") return show("fieldbook", 4);
    if (cmd === "leafWhale") {
      FrostCodex.region(codex, FrostCanto.zone);
      return show("codex");
    }
    if (cmd === "leafTips") return show("cantor");
    if (cmd === "leafLamp" && screen === "lamps" && FrostCanto.illuminate(game, n)) {
      view.city();
      save();
      chime();
      return refreshLedger();
    }
    if (cmd === "leafHarbor" && screen === "lamps") return close();
    if (cmd === "leafGo" && !game.town && param === "primary") return close();
    if (screen !== "fieldbook") return;
    // Enter through the same panels as M → Y or I → Y → A. Opening
    // a shortcut only makes a proposal, it never launches or equips.
    if (game.town && cmd === FrostLeaves.shortcut(fieldbook.page, s)?.action) {
      if (cmd === "leafOrders") {
        show("gates");
        return battleOrders("abDepart");
      }
      show("bag");
      if (screen === "bag") return showSparring(null, true);
      return;
    }
    if (cmd === "leafPage" && game.town && FrostFieldbook.tabs[n]) {
      fieldbook.page = n;
      refreshLedger(true);
      el.content.querySelector('[data-act="leafPage:' + n + '"]')?.focus({ preventScroll: true });
      return;
    }
    if (cmd === "leafMark" && FrostFieldbook.bookmark(game, fieldbook.page)) {
      save();
      return refreshLedger();
    }
    if (cmd === "leafRank" && FrostCanto.available(s, n)) {
      fieldbook.rank = n;
      return refreshLedger();
    }
    if (cmd !== "leafGo" || !["primary", "side", "extra"].includes(param)) return;
    const step = FrostFieldbook.sheet(game, fieldbook)[param];
    if (!step) return;
    const {action, origin} = step;
    if (action === "sail") {
      if (game.enter(FrostCanto.zone, origin)) changeScene();
      return;
    }
    if (action === "resume") return close();
    if (action === "claim") {
      show("quest");
      return refreshLedger(true);
    }
    if (action === "page") return show("fieldbook", origin);
    if (game.town && ["wild", "wildLog", "wildRoad"].includes(action)) {
      // Use the same departure as Shift+G. The map can only open after
      // entering the actual reach, with the player's safe position intact.
      close();
      act("rwRoam");
      if (!game.range || action === "wild") return;
      show("roam");
      if (screen === "roam") return act(action === "wildLog" ? "rwLog" : "rwLanes");
      return;
    }
    if (game.town && ["houseDesign", "houseTown", "housePlans", "houseInside", "houseDoor"].includes(action)) {
      close();
      southPlan(origin);
      const d = view.south;
      if (!d || action === "houseTown") return;
      if (action === "housePlans") return FrostSouth.act(d, "plans");
      if (action === "houseDoor") return FrostSouth.act(d, "walk");
      FrostSouth.act(d, "studio");
      if (action === "houseInside") FrostSouth.act(d, "draft:interior");
      return;
    }
    if (action === "workbench"){
      show("depot",origin);
      return act("postTab:1");
    }
    if (action === "hunt") return act("markHunt");
    if (action === "tips") return show("cantor");
    show(action, origin);
  }
  // Explicitly bring the right-hand selection back to its own preview.
  // No wear/refit/claim call is allowed on the return path.
  function returnTrial({s: copy, slot, preview: pick}) {
    if (screen === "roamTalk" && pick.kind === "storm") {
      const {trial, p} = roamPage.reply || {};
      if (!trial?.seal || p.id !== pick.id || trial.seal !== s.storm.offers[p.id] ||
          (pick.variant && !trial.seal.echo)) return;
      trial.variant = pick.variant;
      act("rwSpoils:" + pick.index);
      return;
    }
    if (screen !== "bag" || !game.town) return;
    if (pick.kind === "outfit" && (tab === 0 || tab === 1)) {
      const plan = FrostOutfitter.prepare(game, pick.plan);
      if (!plan) return say("行装已有变化，请重新试锋");
      act("tab:4");
      if (FrostFittingsUI.review(game, wardrobe, plan)) {
        refreshLedger(true);
        el.content.querySelector(".tf-scroll")?.focus({preventScroll:true});
      }
    } else if (pick.kind === "blade" && tab === 0 && wardrobe.slot === 0) {
      act("form:" + pick.skin);
    } else if (pick.kind === "item" && tab === 1) {
      const held = (pick.stored ? s.kits.chest : s.bag)[pick.at];
      if (!held || JSON.stringify(held) !== JSON.stringify(copy.equip[slot])) return;
      wardrobe.stored = pick.stored;
      wardrobe.query = "";
      wardrobe.grip = null;
      wardrobe.revisit = null;
      category = -1;
      filterLoot(pick.at);
      refreshLedger();
      el.content.querySelector('.loot-grid [data-act="select:' + pick.at + '"]')?.scrollIntoView({block:"nearest"});
    }
  }
  function showSparring(reward = null, automatic = false) {
    const button = el.content.querySelector('[data-act="spar"]');
    if (!button || el.win.classList.contains("inspecting")) return;
    return FrostSparringUI.open(game, view, button, ({ hit, facet }, side, camera) => {
      if (!audio || !s.sound || !music) return;
      music.impact(hit, side ? 0.35 : -0.35, 0, facet, camera.matrixWorld.elements, true);
    }, returnTrial, reward, automatic);
  }
  function takeOver() {
    if (FrostAutoBattle.stop(game)) {
      FrostSorties.close(game);
      tactics.director.release();
      FrostAutoBattleUI.hud(game, $);
    }
  }
  function nextSortie(){
    if (screen !== "result" || conflict || stopped || document.hidden || FrostSortiesUI.paused(game)) return;
    const moving = FrostSorties.depart(game,save);
    if(moving||!game.result)changeScene();
    else FrostSortiesUI.redraw(game,el.content);
  }
  function battleOrders(cmd, param) {
    const auto = FrostAutoBattle, ui = FrostAutoBattleUI;
    if (film || view.frozen || view.build) return;
    if (cmd === "abDepart") {
      if (screen !== "gates" || !game.town) return;
      const zone = Number(el.content.querySelector(".cross-board")?.dataset.route);
      return show("tactics", { zone, rank });
    }
    const gate = screen === "tactics" && tactics.offer;
    if (!gate && !auto.available(game)) return;
    const running = auto.current(game);
    if (screen === "tactics") {
      if(gate && (tactics.test || cmd==="abTry")){
        const action=FrostRehearsalUI.action(game,tactics,cmd,Number(param));
        if(action!=="launch"){
          if(action){
            display();
            el.content.querySelector('[data-act="'+action+'"]')?.focus({preventScroll:true});
          }
          return;
        }
        cmd="abApply";
      }
      if (gate && cmd === "abBack" && tactics.risk) cmd = "abEdit";
      if (gate && cmd === "abBag" && tactics.risk) {
        ui.returnToGate(tactics);
        return show("bag");
      }
      if (gate && cmd === "abBack") return show("gates", ui.returnToGate(tactics));
      if (cmd === "abBack") return close();
      if (gate && (cmd === "abApply" || (cmd === "abStow" && tactics.risk && tactics.cargo))) {
        const phase = ui.depart(game, tactics, cmd === "abStow");
        if (phase === "review") {
          display();
          el.content.querySelector('[data-act="abBag"]')?.focus({ preventScroll: true });
          return;
        }
        if (phase !== "started") {
          if (game.town) show("gates", ui.returnToGate(tactics));
          else changeScene();
          return say("出发条件已变，请重新选择。");
        }
        const saved = ui.save(tactics);
        FrostSortiesUI.apply(game, tactics);
        changeScene();
        if (!saved) say("本次使用所选战术，未能保存到电脑。");
        return;
      }
      if (cmd !== "abApply") {
        if (ui.update(game, tactics, cmd, param)) {
          display();
          const hit = cmd + (param === undefined ? "" : ":" + param);
          for (const b of el.content.querySelectorAll("button"))
            if (b.dataset.act === hit) b.focus({ preventScroll: true });
        }
        return;
      }
      const saved = ui.save(tactics);
      if (running) {
        auto.revise(game, tactics.options);
        FrostSorties.configure(game, tactics.plan);
        FrostSortiesUI.apply(game, tactics);
      }
      close();
      if (!saved) say("未能保存到电脑，这次仍会使用所选战术。");
      if (running) return;
    } else if (screen) return;
    else if (cmd === "abWatch" && running) {
      if(!tactics.director.preference(!tactics.director.enabled())) say("观战设置仅本次有效");
      return;
    }
    else if (cmd === "abPanel") return show("tactics");
    else if (cmd !== "abToggle") return;
    else if (running) {
      takeOver();
      return say("已接管战斗", 1150);
    }
    if (held || view.rightPointer != null || view.walkPointer ||
      [...keys].some(k => PC.defaults.includes(k) || k.startsWith("Arrow")) ||
      !auto.start(game, tactics.options))
      return say("先松开移动、战斗键或结束当前动作。");
    if (cmd === "abApply") {
      FrostSorties.configure(game, tactics.plan);
      FrostSortiesUI.apply(game, tactics);
    }
    FrostSightline.clear(view);
    ui.hud(game, $);
    const series=FrostSorties.current(game);
    say((series?"连战 "+series.plan.count+" 场":"本场托管")+" · 移动或攻击可接管",1450);
  }
  function act(action) {
    const [cmd, param] = action.split(":"),
      n = Number(param);
    if (view?.sparring) return;
    if(screen==="result"){
      if(cmd==="srNext")return nextSortie();
      FrostSortiesUI.stop(game,el.content);
      if(cmd==="srStop")return;
    }
    if (["abPanel", "abToggle", "abMode", "abPot", "abFlag", "abReset", "abApply", "abBack",
         "abSeries","abCount","abSlot","abQuality","abStore","abDepart","abZone","abBag","abEdit","abStow","abWatch","abWindow","abTry","abAim","abPick","abAccept"].includes(cmd))
      return battleOrders(cmd, cmd === "abMode" || cmd === "abPot" ? n : param);
    if (!screen && ["pact", "signal", "cycle", "gearworksUse"].includes(cmd)) takeOver();
    if (cmd === "spar" && (screen === "bag" || screen === "roamTalk")) return showSparring();
    if (cmd === "paint") return paintFromHere();
    if (cmd==="fishOpen" && screen==="civic" && game.town) return show("fishmarket");
    if (cmd.startsWith("fish") && screen==="fishmarket") return FrostFishmarketUI.action(game,counter,cmd,param,{
      say,chime,act,save,show,changeScene,copy:savePicture,refresh:refreshChart
    });
    if (screen === "gates" && cmd === "rwRoam" && game.town) {
      if (view.build) buildMode(false);
      else close();
    }
    if(cmd==="ptOpen"&&(!screen||screen==="roam"))return show("packtrain");
    if(screen==="packtrain"&&cmd.startsWith("pt"))return FrostPacktrainUI.action(game,freight,cmd,n,{
      show,close,save,act,chime,refresh:refreshChart
    });
    if(cmd==="rwRoam"||cmd==="rwNorth"||cmd==="rwReturn"||(game.range&&cmd.startsWith("rw")))return FrostRoamUI.action(game,roamPage,cmd,n,{
      screen,view,show,changeScene,refresh:refreshChart,say,save,close,courier:courierPage,hud,clearInput
    });
    if(screen==="glean" && FrostGlean.on(game)){
      if (cmd === "glCompare" || cmd === "glWear")
        return FrostGleanUI.compare(game, view, gleanPage, FrostArmory,
          cmd === "glCompare" ? Number(!gleanPage.before) : n);
      if (cmd === "glPack") {
        gleanPack = FrostGleanUI.pack(game, view, gleanPage);
        if (gleanPack) show("bag");
        return;
      }
      if(cmd==="glWalk"){
        const item=FrostGlean.route(game,gleanPage);
        if(!item)return display();
        close();
        FrostRhythm.clear(game);
        game.click(item);
        return;
      }
      if(cmd==="glLabel"){
        view.gleanMode=(view.gleanMode+1)%FrostGlean.labels.length;
        try{localStorage.setItem(view.gleanKey,String(view.gleanMode));}catch{}
        return display();
      }
      if(FrostGlean.change(game,gleanPage,cmd,n))return display();
    }
    if (cmd === "raceBook") {
      if (screen === "result" && game.moot && game.result && s.fights[0]?.pace) {
        game.home();
        changeScene();
        FrostBattles.open(historyUI, game, false);
      } else if (screen !== "battles") return;
      return show("footrace");
    }
    if (cmd === "raceToggle") {
      const r = game.moot?.rival;
      if (!r || game.result || view.frozen || game.moot.draft || (screen && screen !== "mootField")) return;
      r.hide = !r.hide;
      if (view.pacer) view.pacer.root.visible = false;
      if (screen === "mootField") {
        display();
        el.content.querySelector('[data-act="raceToggle"]')?.focus({ preventScroll: true });
      } else FrostMootUI.hud(game, view, $("#mootOrders"), hot);
      return;
    }
    if (screen === "footrace" && cmd.startsWith("fr")) {
      if (cmd === "frBack") {
        FrostFootraceUI.clear(racePage);
        show("battles");
        return el.content.querySelector('[data-act="raceBook"]')?.focus({preventScroll:true});
      }
      if (cmd === "frStart") {
        if (!FrostRival.start(game, racePage.record)) return say("战迹已变更，请从战斗记录重新选择。");
        FrostFootraceUI.clear(racePage);
        const m = game.moot;
        FrostMootUI.open(game, mootPage, 0);
        Object.assign(mootPage, { z:m.zone, rank:m.rank, standard:m.standard, hard:m.hard, keep:m.keep, rev:0 });
        if (game.gale) mootPage.cape = { rank:m.rank, picks:m.learned.slice(), study:false, move:0 };
        return changeScene();
      }
      return FrostFootraceUI.action(racePage, cmd, n);
    }
    if (screen === "stitch" && (cmd.startsWith("stitch") || cmd === "close")) {
      if (cmd === "close" && el.win.classList.contains("inspecting")) return examine(false);
      return FrostStitchUI.act(game, view, stitches, cmd === "close" ? "stitchBack" : cmd, n, {
        save, say, chime, show, close
      });
    }
    if(screen==="windpost"&&cmd.startsWith("wp"))
      return FrostWindpostUI.act(game,windpost,cmd,n,{show,display,save,chime,say});
    if(screen==="pennants"&&cmd==="wpBack"&&mootPage.partyBack===-2)return show("windpost","back");
    if (cmd === "moot" || cmd === "flagstaff" || cmd === "gale" || cmd === "mootTour") return show(cmd);
    if (screen === "mootTour" && cmd.startsWith("ty"))
      return FrostTourUI.act(game, voyage, cmd, n, {show, display, save, chime, say, changeScene, content: el.content});
    if (screen === "gale" && cmd.startsWith("gl"))
      return FrostGaleUI.act(game, mootPage, view, cmd, n, {show, hot, save, changeScene});
    if ((cmd==="flagCast"||cmd==="flagLift") && !screen && !view.frozen && game.moot) {
      view.flagAim=null;
      if(cmd==="flagCast")return FrostBattleflag.cast(game);
      if(FrostBattleflag.liftOpen(game)&&!FrostBattleflag.lift(game))
        say("离旗太近或即将到时。按住 C 瞄准新落点。",1440);
      return;
    }
    if (cmd.startsWith("mh") || (cmd === "retry" && game.moot))
      return FrostMootUI.action(game, mootPage, screen, cmd, n, {
        save, show, close, content: el.content, display, changeScene, chime, say
      });
    if (screen === "flagstaff" && cmd.startsWith("staff"))
      return FrostFlagstaffUI.act(game, view, staff, cmd, n, {save, say, chime, display, show, close});
    if (cmd === "courier") return show("courier");
    if (screen === "courier" && (cmd.startsWith("fly")||cmd==="close"))
      return FrostCourierUI.act(courierPage,cmd==="close"?"flyBack":cmd,n);
    if (cmd === "pennants") return show("pennants");
    if (screen === "pennants" && cmd === "pennant") {
      if (FrostPennantsUI.act(game, n)) save();
      return;
    }
    if (cmd === "partyPhoto") return partyPhoto();
    if (cmd === "muster" && screen === "menu") return enterPier();
    if(cmd==="pilot")return pilot();
    if (cmd === "winter" || cmd === "chainFresh") {
      const fromSiege = game.siege?.relief;
      const rank = fromSiege && game.rank;
      if (screen === "result" && game.result && (fromSiege || (game.zone===0 && !game.trail && !game.leg))) {
        game.home();
        changeScene();
      }
      if (cmd === "chainFresh") return show("abbey");
      return show("winter", fromSiege ? {rank,lead:fromSiege.lead} : n);
    }
    if (screen === "winter" && game.town && cmd.startsWith("winter")) {
      if (el.win.classList.contains("inspecting")) return;
      let focus = action;
      if (cmd === "winterGo") {
        if (winter.chapter===2 && winter.rank===n && game.enterWinter(n,winter.lead)) changeScene();
        return;
      }
      if (cmd === "winterOffice") {
        if (n!==2 && n!==7) return;
        guild.tab=n;
        return show("civic");
      }
      if (cmd === "winterPlan") return show("district",-2);
      if (cmd === "winterSwap" && FrostWinterUI.firstWard(s)) return show("district",-3);
      if (cmd === "winterSouth") { close(); return southPlan(); }
      if (cmd === "winterGates") return show("bastion",winter.rank);
      if (cmd === "winterDeliver") {
        if (winter.ticket && n===winter.chapter && FrostWinter.deliver(game,winter.ticket)) {
          if(save()){
            chime();
            say(n ? "工车已封好，三车随时可以出发" : "口粮已装车，去南堤点亮烽塔");
          }
          FrostWinterUI.open(s,winter,winter.rank);
        } else {
          winter.ticket=null;
          say("城簿有变，请重新核对。");
        }
        focus="winterPage:"+winter.chapter;
      } else if(cmd==="winterFlag"){
        if(!FrostWinter.hoist(game,n))return;
        Art.laurels.step(view);
        if(save()){ chime(); say(n?"城门已挂上"+FrostWinter.flag[n]:"城旗已收起"); }
      } else {
        if(!FrostWinterUI.select(game,winter,cmd,n))return;
        if(cmd==="winterQuote")focus="winterCancel";
        if(cmd==="winterCancel")focus="winterQuote:"+winter.chapter;
      }
      display();
      el.content.querySelector('[data-act="' + focus + '"]')?.focus({preventScroll:true});
      return;
    }
    if(cmd==="raidLog" && game.raid && game.result){
      const at=game.raid.at;
      game.home();
      changeScene();
      return show("raid",at);
    }
    if(cmd==="raidBack"&&game.raid&&screen==="raidField"){
      close();
      FrostRaidCombat.rally(game);
      return;
    }
    if(cmd==="raidLeave"&&game.raid&&screen==="raidField")return show("leave");
    if(game.raid&&!game.result&&!screen&&!view.frozen){
      if(cmd==="raidIntercept"){FrostRaidCombat.rally(game,true);return;}
      if(cmd==="raidTie"||cmd==="raidMend"){
        if(cmd==="raidTie")FrostRaidUI.tie(game,say);
        else FrostRaidUI.mend(game,say,save);
        hud();
        return;
      }
    }
    if(screen==="raid"&&game.town&&cmd.startsWith("raid")){
      const b=raidBook;
      if(cmd==="raidRoll"||cmd==="raidDesk"){
        b.crew=cmd==="raidRoll";
        display();
        el.content.querySelector('[data-act="'+(b.crew?"raidDesk":"raidRoll")+'"]')?.focus({preventScroll:true});
        return;
      }
      if(cmd==="raidBag")return show("bag");
      if(cmd==="raidEdict"){guild.tab=7;return show("civic");}
      if(cmd==="raidRole"&&b.crew){
        const id=Math.floor(n/3);
        if(!Number.isInteger(n)||n<0||n>=18||!FrostGatewatch.post(s,id).active)return;
        if(FrostGatewatch.equip(game,id,n%3)){
          save();chime();FrostRaidUI.refresh(game,view,b,{btn,detailTools,hot});
        }
        return;
      }
      if(cmd==="raidBuild"){
        close();southPlan(b.at);
        if(view.south)FrostSouth.act(view.south,"larder");
        return;
      }
      if(cmd==="raidEnter"){
        if(game.enterRaid(b.at,b.level,b.reward,b.order))return changeScene();
        say(FrostRaid.need(s,b.at,b.level)||"街区已变化，请重新核对");
      }else if(cmd==="raidBadge"){
        if(!FrostRaid.equip(game,FrostRaid.record(s).insignia===n?0:n))return;
        b.study=n+3;
        save();view.dress();chime();
      }else if(!FrostRaidUI.select(game,b,cmd,n))return;
      display();
      el.content.querySelector('[data-act="'+action+'"]')?.focus({preventScroll:true});
      return;
    }
    if (cmd === "chainLog" && game.abbey && game.result) {
      const choice = game.rank;
      game.home();
      changeScene();
      return show("abbey", choice);
    }
    if (cmd === "followLight" && game.siege?.relief && !game.result && !view.frozen && !screen)
      return FrostRelief.rush(game);
    if (game.abbey && !game.result && !view.frozen) {
      const r = game.abbey;
      if (cmd === "followLight" && !screen) {
        const point = FrostAbbeyUI.aim(r, FrostAbbeyUI.target(r, chain));
        if (!point) return show("abbeyField");
        FrostRhythm.clear(game);
        return game.click(point);
      }
      if (cmd === "chainAim" && screen === "abbeyField") {
        const point = Number.isInteger(n) && FrostAbbeyUI.aim(r, r.posts[n]);
        if (!point) return;
        chain.post = n;
        close();
        FrostRhythm.clear(game);
        return game.click(point);
      }
    }
    if (screen === "abbey" && game.town && cmd.startsWith("chain")) {
      if (el.win.classList.contains("inspecting")) return;
      let focus = action;
      if (cmd === "chainEnter") {
        if (n === chain.rank && game.enterAbbey(n, chain.board)) changeScene();
        return;
      }
      if (cmd === "chainPay") {
        if (!chain.stamp || n !== chain.board || !FrostAbbey.forge(game, n)) return;
        chain.stamp = false;
        if (save()) {
          chime();
          say(FrostAbbey.boards[n].name + "铭板已铸成，今后可反复使用");
        }
        focus = "chainBoard:" + n;
      } else {
        if (!FrostAbbeyUI.select(game, chain, cmd, n)) return;
        if (cmd === "chainQuote") focus = "chainCancel";
        if (cmd === "chainCancel") focus = "chainBoard:" + chain.board;
      }
      display();
      el.content.querySelector('[data-act="' + focus + '"]')?.focus({preventScroll:true});
      return;
    }
    if(cmd==="glassLog"&&game.prism&&game.result){
      const choice=game.prism.crown?4:game.rank;
      game.home();
      changeScene();
      return show("prism",choice);
    }
    if(game.prism&&!game.result&&!view.frozen){
      if(cmd==="followLight"&&!screen){
        const point=FrostPrismUI.read(game).order;
        if(!point)return show("prismField");
        FrostRhythm.clear(game);
        return game.click(point);
      }
      if(cmd==="glassAim"&&screen==="prismField"){
        const a=game.prism.stations[n];
        if(a&&!a.used){close();FrostRhythm.clear(game);game.click(a);}
        return;
      }
    }
    if(screen==="prism"&&game.town&&cmd.startsWith("glass")){
      if(el.win.classList.contains("inspecting"))return;
      if(cmd==="glassRoute"){
        s.kindling.follow=true;
        save();
        rank=1;
        show("gates");
        const i=s.kindling.best.findIndex(v=>!v);
        el.content.querySelector('[data-act="enter:'+i+'"]:enabled')?.focus();
        return;
      }
      if(cmd==="glassBook")return show("fieldbook",glass.rank===3&&s.saga.ending?4:0);
      if(cmd==="glassEnter"){
        if(n===glass.rank&&game.enterPrism(n))changeScene();
        return;
      }
      const valid=Number.isInteger(n)&&n>=1&&n<=4;
      let focus=action;
      if(cmd==="glassRank"&&valid&&n<=3)glass.look=glass.rank=n;
      else if(cmd==="glassLook"&&valid)glass.look=n;
      else if(cmd==="glassBack"){
        if(view.inspection)view.inspection.prism=false;
        glass.worn=!glass.worn;
      }
      else if(cmd==="glassWear"&&n===(s.prism.mantle===glass.look?0:glass.look)){
        if(!FrostPrism.wear(game,n))return;
        view.dress();
        save();chime();
        focus="glassWear:"+(n?0:glass.look);
      }else return;
      display();
      el.content.querySelector('[data-act="'+focus+'"]')?.focus({preventScroll:true});
      return;
    }
    if(cmd==="followLight" && !screen && !view.frozen && game.kindling && !game.result){
      const p=FrostKindling.aim(game.kindling);
      if(p){
        FrostRhythm.clear(game);
        game.click(p);
      }else show("fieldbook");
      return;
    }
    if(cmd==="kindling" && screen==="gates" && game.town && (n===0||n===1)){
      if(s.kindling.follow!==(n===0)){
        s.kindling.follow=n===0;
        save();
        gates(action);
      }
      return;
    }
    if (cmd==="deckLeave" && game.boarding && screen==="gangway") return show("leave");
    if (cmd==="deckLog" && game.boarding && game.result) {
      game.home();changeScene();return pilot(6);
    }
    if (cmd==="deckRetry" && game.boarding && game.result==="defeat") {
      game.home();
      game.beginBoarding();
      changeScene();
      return;
    }
    if (cmd === "still" && !screen && !game.town && !view.build) {
      if (!view.frozen) {
        clearInput(true);
        FrostStill.start(view);
      } else if (param === "exit" || !param) {
        FrostStill.stop(view);
        clearInput();
        last = performance.now();
        hud();
      } else if (param === "course" && !$("#recordOath").hidden) {
        if (!game.range?.spoor || view.frozen.outlook || pc.review) return;
        if (!PC.setting(pc, "review", 1)) return;
        storePC();
        FrostWitness.armed(true);
      } else if (param === "save") {
        FrostReview.pause(view);
        photograph();
      } else FrostStill.act(view, param);
      return;
    }
    if (view.frozen) return;
    if ((screen === "lot" || screen === "design") && cmd.startsWith("proof"))
      return FrostSiteboard.act(game, cmd, n);
    if (screen === "design" && FrostDrawing.handles(cmd))
      return FrostDrawing.act(game, view, design, cmd, n, { save, say, close, cityChange });
    if (cmd === "hail" && !screen) return talk.activate(n);
    if (cmd === "visitNeighbor" && (screen==="civic"||screen==="nightdesk") && FrostParley.allowed(game,n)) {
      close();
      if(view.build&&!view.stroll)buildMode(false);
      return talk.hail(n);
    }
    if (cmd === "gadgets") return show("gadgets", n);
    if (cmd === "gearworksUse") {
      FrostRhythm.clear(game);
      if (!screen && !view.build && !film && FrostGadgets.command(game)) hud();
      return;
    }
    if (screen === "gadgets" && cmd.startsWith("gearworks")) {
      if (el.win.classList.contains("inspecting")) return;
      return FrostGadgetsUI.act(game, view, gearworks, cmd, n, {
        save, say, chime, display, show,
        back() {
          if (gearworks.from === "depot") return show("depot", gearworks.id);
          if (!["book", "bag"].includes(gearworks.from)) return close();
          screen = gearworks.from;
          display();
          el.content.scrollTop = 0;
          el.content.querySelector('[data-act="gadgets"],[data-go="gadgets"]')?.focus({ preventScroll: true });
        },
      });
    }
    if (cmd.startsWith("leaf")) return leafAction(cmd, param, n);
    if(/^eve[A-Z]/.test(cmd)) return FrostNightdesk.act(game,nightdesk,cmd,n,screen,{
      show,close,changeScene,hud,say,save,chime,refresh:refreshLedger,folk(i){
        if(s.civic.open){guild.neighbor=i;guild.tab=4;}
        show("civic");
      }
    });
    if(/^post[A-Z]/.test(cmd)) return FrostDepot.act(game,view,depot,cmd,n,screen,{
      show,close,changeScene,hud,say,save,chime,refresh:refreshLedger
    });
    const building = s.buildings.find((b) => b.site === site);
    if (screen === "bag" && tab === 1) bagScroll = $(".loot-grid")?.scrollTop || 0;
    const top = el.content.scrollTop;
    if (cmd.startsWith("knell")) {
      if (screen !== "atlas" || !game.town) return;
      const z = chronicle.index - 1;
      if (cmd === "knell") {
        if (!FrostKnellUI.choose(game, chronicle, n)) return;
      } else if (!chronicle.watch || !FrostKnell.available(s, z)) return;
      else if (cmd === "knellPick" && FrostKnell.can(s, z, chronicle.rank, n)) chronicle.pick = n;
      else if (cmd === "knellBack") chronicle.watch = false;
      else if (cmd === "knellBag") return show("bag");
      else if (cmd === "knellStart") {
        if (game.explore(z, chronicle.rank, chronicle.pick)) changeScene();
        return;
      } else return;
      display();
      const focus =
        cmd === "knellBack" ? "knell:" + z : cmd === "knell" ? "knell:" + n : "knellPick:" + chronicle.pick;
      el.content.querySelector('[data-act="' + focus + '"]')?.focus({ preventScroll: true });
      return;
    }
    if (screen === "lockyard" && cmd === "lockView" && s.tideworks.stage) {
      buildMode(true);
      viewpoint(6);
      return;
    }
    if (screen === "lockyard" && cmd.startsWith("lock"))
      return FrostLockyard.act(game, view, lockyard, cmd, param, { save, say, chime, show, wallet });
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
      if (cmd === "battlePrize" && historyUI.chart && (n === 0 || n === 1)) {
        const row = s.fights[n ? historyUI.compare : historyUI.index];
        const piece = FrostWakeLog.locate(s, row, A);
        if (!piece) return;
        const worn = s.equip.includes(piece);
        show("bag", worn ? { wornGear: piece } : { huntGear: piece });
        const choice = worn ? '[data-act="outfit:' + piece.slot + '"]' : ".loot-grid .chosen";
        const selectedPiece = el.content.querySelector(choice);
        selectedPiece?.scrollIntoView({ block: "nearest" });
        selectedPiece?.focus({ preventScroll: true });
        return;
      }
      if (cmd === "battleWinter" && historyUI.convoy && game.town) {
        const r=s.fights[historyUI.index];
        if(r?.wall?.winter)return show("winter",{rank:r.tier,lead:r.wall.winter[0]});
        return;
      }
      if (cmd === "battleCart" && historyUI.convoy && FrostRelief.valid(n)) historyUI.cart=n;
      else if (cmd === "battlePick") FrostBattles.pick(historyUI, s.fights, n);
      else if (cmd === "battleCompare" && (n === -1 || (s.fights[n] && n !== historyUI.index)))
        historyUI.compare = n;
      else if (cmd === "battleMode") {
        historyUI.gear = n === 1;
        historyUI.vigil = n === 2;
        historyUI.chart = n === 3 && !!s.fights[historyUI.index]?.survey;
        historyUI.convoy = n === 4 && !!s.fights[historyUI.index]?.wall?.winter;
        historyUI.tick = -1;
      } else if (cmd === "battleSlot" && A.slots[n]) historyUI.slot = n;
      else return;
      refreshLedger(false);
      if (cmd === "battleCompare") $("#battleCompare")?.focus({ preventScroll: true });
      if (cmd === "battleCart" || cmd === "battleMode")
        el.content.querySelector('[data-act="' + action + '"]')?.focus({preventScroll:true});
      return;
    }
    if (cmd === "prizeCycle") {
      const host = el.content.querySelector(".best-drop");
      if (screen === "result" && host) FrostLoot.cycle(game, n, { host, row, gear });
      return;
    }
    if (cmd === "nextRank") {
      if (screen === "result" && FrostLoot.advance(game)) changeScene();
      return;
    }
    if (cmd === "rewardStyle") {
      if (screen !== "result" || n < 2 || n !== FrostLivery.reward(game)) return;
      game.home();
      changeScene();
      show("bag", {rewardStyle:n});
      el.content.querySelector('[data-act="dressLens:0"]')?.focus({preventScroll:true});
      return;
    }
    if (cmd === "markInspect" || cmd === "inspectPrize" || cmd === "fitPrize") {
      if (screen !== "result") return;
      const prize = FrostLoot.spoils(game).inspect;
      if (!prize || (cmd === "markInspect" && (game.hunt?.gear !== prize || !prize.imprint?.hallmark))) return;
      game.home();
      changeScene();
      show("bag", {huntGear:prize});
      el.content.querySelector('.loot-grid .chosen')?.scrollIntoView({block:"nearest"});
      if (cmd === "fitPrize") showSparring(prize);
      return;
    }
    if (cmd.startsWith("tailor") || (screen === "bag" && wardrobe.fitting && cmd === "outfit")) {
      if (screen !== "bag" || tab !== 4 || el.win.classList.contains("inspecting")) return;
      FrostFittingsUI.act(game, view, wardrobe, cmd, n, {
        display, save, say, chime, content: el.content,
        hunt(draft) {
          tab = 1;
          category = -1;
          selected = bagScroll = 0;
          wardrobe.hunt = draft;
        },
      });
      return;
    }
    if (cmd === "markHunt") {
      if (!game.town) return say("回到霜港后可签追猎令");
      if (screen !== "bag" || tab !== 1) return show("bag", "mark");
      const piece = L.source(s,wardrobe)[selected];
      wardrobe.hunt = FrostHallmarkUI.draft(game, piece?.slot ?? wardrobe.slot);
      refreshLedger(true);
      return;
    }
    if (screen === "bag" && tab === 1 && wardrobe.hunt && (cmd.startsWith("mark") || cmd === "outfit")) {
      const result = FrostHallmarkUI.act(game,wardrobe,cmd,n,{say,chime,changeScene});
      if (!result) return;
      if (result === "save") {
        save();
        wallet();
      }
      if ((result === "save" || result === "refresh") && FrostHallmarkUI.redraw(game, wardrobe.hunt, btn)) return;
      refreshLedger(result === "reset");
      return;
    }
    if (screen === "scrap" && cmd.startsWith("salvage")) {
      if (FrostSalvage.change(game, discard, cmd, n)) {
        FrostLoot.refocus(discard, cmd, el.content, refreshLedger);
      } else if (FrostSalvage.active(discard) && !FrostSalvage.quote(game, discard)) {
        say("装备已变动，请重新挑选");
        return act("backLoot");
      }
      return;
    }
    if (screen === "scrap" && ["scopeScrap","rareScrap","keepScrap","printScrap"].includes(cmd)) {
      if (FrostLoot.adjust(game,discard,cmd,n)) refreshLedger(cmd !== "keepScrap");
      return;
    }
    if (cmd.startsWith("portrait")) {
      if (screen !== "bag" || tab !== 0 || el.win.classList.contains("inspecting")) return;
      FrostLikenessUI.act(game, view, wardrobe, cmd, n, {
        display, save, say, chime, content: el.content
      });
      return;
    }
    if (screen === "bag" && (cmd.startsWith("dress") || (wardrobe.livery && cmd === "outfit"))) {
      FrostLiveryUI.act(game, view, wardrobe, tab, cmd, n, {
        display, save, say, chime, content: el.content
      });
      return;
    }
    if (screen === "bag" && tab === 0 && cmd.startsWith("loom")) {
      if (cmd==="loomNeedle" && wardrobe.loom && game.town && !game.result && !game.practice) return show("stitch","loom");
      const button = document.activeElement?.dataset?.act;
      const result = FrostLoom.act(game, view, wardrobe, cmd, n, { say, chime });
      if (!result) return;
      if (result === "save") save();
      display();
      el.content.scrollTop = cmd === "loomOpen" || !wardrobe.loom ? 0 : top;
      const focus = !wardrobe.loom
        ? "loomOpen"
        : cmd === "loomOpen"
          ? wardrobe.loom.draft.dots ? "loomNeedle" : "loomsymbol:" + wardrobe.loom.draft.symbol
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
    if (
      screen === "bag" &&
      (cmd === "kitFromLoot" || cmd === "kitToLoot" || cmd === "kitDone" ||
        (tab === 5 && cmd === "tab" && n === 1))
    ) {
      const route = L.link(game, wardrobe, view, { tab, cmd, n, selected, category, bagScroll, top });
      if (route) {
        ({ tab, selected, category, bagScroll } = route);
        display();
        el.content.scrollTop = route.top;
        if (route.message) say(route.message);
        return;
      }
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
    if (screen === "party" && cmd === "trailOrder") {
      if (FrostWayside.change(s, n, $("#partyStage"))) save();
      return;
    }
    if (screen === "civic" && cmd === "visitWheel" && game.town && !view.south && s.civic.wheel) {
      if (view.stroll) close();
      else {
        buildMode(true);
        street.start(view);
      }
      street.inspectWheel(view);
      last = performance.now();
      return;
    }
    if (screen === "camp" && cmd === "campPicket") {
      if (!game.town || view.south || !FrostCompany.line(s).includes(camp.id)) return;
      const walking = !!view.stroll;
      if (walking) close();
      else {
        buildMode(true);
        street.start(view);
      }
      if (!street.inspectPicket(view, camp.id)) {
        if (!walking) buildMode(false);
        return say("武器架前空间不足，可在营造师中调整哨兵营朝向。");
      }
      last = performance.now();
      return;
    }
    if (screen === "report" && cmd === "camp" && param) FrostCamp.focus(camp, param);
    if (screen === "party" && cmd === "camp") {
      if (param === "roadbook") FrostCamp.focus(camp, param);
      else delete camp.book;
    }
    if (screen === "camp" && cmd.startsWith("camp") && cmd !== "camp") {
      if (FrostCamp.act(game, camp, cmd, param, { say, chime })) {
        if ((cmd === "campRaise" || cmd === "campWeave" || (cmd === "campTrain" && param.startsWith("banner,"))) && game.town)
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
    if (cmd === "wallReview" && screen === "result" && game.siege && game.result) {
      const origin = FrostDefense.review(game, n);
      if (!origin) return;
      game.home();
      changeScene();
      show("bastion", origin);
      return;
    }
    if (cmd === "wallReport" && game.siege && game.result) {
      const rank = game.rank;
      game.home();
      changeScene();
      show("bastion", rank);
      return;
    }
    if (cmd === "muster" && screen === "civic" && game.town) return show("bastion", "muster");
    if (cmd === "edict" && screen === "bastion" && game.town) {
      guild.tab = 7;
      return show("civic");
    }
    if (cmd === "urgeGate") {
      if (!screen && !view.frozen && game.siege?.muster && FrostBastion.muster.urge(game, n)) hud();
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
    if (cmd === "edictDoor" && game.town && screen==="civic" && guild.tab===7 &&
        s.civic.south?.tiles.some(t=>t.at===n&&t.k===1)) {
      close();
      return southPlan(n);
    }
    if (cmd === "wardOpen" && game.town) {
      if (screen === "civic") return show("district", -2);
      if (screen === "district" && !FrostDistrict.active(game)) {
        FrostDistrict.start(game, "district", parcelFrom, parcelTo);
        refreshLedger(true);
      }
      return;
    }
    if (screen === "district" && cmd.startsWith("ward")) {
      return FrostDistrict.act(game, cmd, n, {
        redraw: () => refreshLedger(),
        back: (origin) => origin === "civic" ? show("civic") : refreshLedger(true),
        applied: (at, q) => {
          parcelFrom = parcelTo = -1;
          view.selected = at;
          if (q.opens || q.diff.built.length || q.diff.moved.length) {
            if (view.stroll) street.stop(view);
            view.city();
          } else view.refreshCity();
          if (save()) {
            chime();
            say(q.opens ? "霜港开市 · 草案已实施" : "街区已调整 · 草案已实施");
          }
          refreshLedger(true);
        },
      });
    }
    if (screen === "civic" && cmd.startsWith("port") && cmd !== "portLot") {
      if (cmd === "portRivetView" && s.equip[5]) return show("bag", { wornGear: s.equip[5] });
      if (FrostGuild.act(game, guild, cmd, param, { say, chime, view })) {
        if (cmd === "portRivetPick" || cmd === "portRivetFit") view.dress();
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
      case "airCycle":
        if (view.build && view.vantage === 7 && Math.abs(n) === 1 && s.kites.mask) {
          const list = [-1, ...FrostSoar.spots.filter(p => FrostKites.has(s, p.id)).map(p => p.id)];
          const i = (list.indexOf(s.kites.display) + n + list.length) % list.length;
          if (FrostKites.display(s, list[i])) {
            pierStand(true);
            save();
          }
        }
        return;
      case "panorama":
        if (view.build) viewpoint(view.vantage ? 0 : 1);
        return;
      case "angle":
        if (view.vantage) {
          const available = [1, 2, 3, 4];
          if (s.tide.tower) available.push(5);
          if (s.tideworks.stage) available.push(6);
          if (s.lanes.stamps) available.push(8);
          if (s.kites.mask) available.push(7);
          viewpoint(available[(available.indexOf(view.vantage) + n + available.length) % available.length]);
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
        if (!FrostCodex.region(codex, n)) return;
        break;
      case "tactic":
        if (screen !== "codex" || !FrostCodex.command(view, codex, param)) return;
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
      case "casePhoto":
        return casePhoto();
      case "caseLight":
        view.inspection?.light?.();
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
        if (cmd === "explore" ? game.explore(n, chronicle.rank) : game.enter(n, chronicle.rank,-1,n<3 && s.kindling.follow))
          changeScene();
        return;
      case "travel": {
        const room = game.trail?.rooms[n];
        const careful = el.content.querySelector(".ws-map")?.dataset.route === "quiet";
        if (room?.known && T.travel(game, room, careful)) close();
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
        FrostMouseWalk.end(view);
        FrostSightline.clear(view);
        tactics.director.manual();
        if (view.chase) FrostPursuit.stop(view, true);
        else FrostPursuit.start(view, true);
        mouse = null;
        syncMovement();
        say(view.chase ? "近身视角 · 中键环视　滚轮缩放　"+(game.range?.skiff?"Tab 归位":"Tab 切换目标") : game.range?"俯视旷野":"俯视战场");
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
          (n !== 9 && wardrobe.recipe === 6) ||
          (n !== 6 && wardrobe.recipe === 8)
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
      case "fitCompare":
      case "resumeFit": {
        if (screen !== "bag" || tab !== 0 || !wardrobe.style ||
            view.inspection?.fitDraft !== wardrobe.style) return;
        const before = wardrobe.compareFit === wardrobe.style;
        if (cmd === "resumeFit" && !before) return;
        const focusModel = document.activeElement?.id === "mannequin";
        wardrobe.compareFit = before ? null : wardrobe.style;
        refreshLedger();
        if (el.win.classList.contains("inspecting")) labelLoupe(true);
        if (focusModel) $("#mannequin")?.focus({ preventScroll: true });
        else if (cmd === "resumeFit") $('[data-act="fitCompare"]')?.focus({ preventScroll: true });
        return;
      }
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
        if (screen !== "bag" || tab !== 0 || !wardrobe.style || wardrobe.compareFit === wardrobe.style) return;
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
      case "springHold":
        if (screen !== "bag" || tab !== 3 || wardrobe.recipe !== 8 || !wardrobe.focus) return;
        wardrobe.springHold = !wardrobe.springHold;
        break;
      case "springTest":
        if (screen !== "bag" || tab !== 3 || wardrobe.recipe !== 8 || !Number.isInteger(n) || n < 0 || n > 2)
          return;
        wardrobe.springTest = n;
        display();
        FrostMainspringUI.test(view, wardrobe);
        return;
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
        if (screen !== "bag" || tab !== 3 || !Number.isInteger(n) || n < 0 || n > 8) return;
        if (n === 8) wardrobe.slot = 6;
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
      case "spring":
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
          (!game.town && !["weight", "sole", "lining", "edging", "spring"].includes(cmd))
        )
          return;
        if (wardrobe.recipe === 7) return;
        if ((cmd === "spring") !== (wardrobe.recipe === 8)) return;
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
        wardrobe.fitting = null;
        FrostLikenessUI.leave(wardrobe);
        if (wardrobe.board) {
          wardrobe.board.ask = false;
          wardrobe.board.drag = null;
          if (!wardrobe.board.history.length) wardrobe.board = null;
        }
        if (tab === 1 && L.source(s, wardrobe)[selected])
          wardrobe.slot = L.source(s, wardrobe)[selected].slot;
        Object.assign(wardrobe, { stored: false, query: "", order: 0, mode: "", hunt: null });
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
      case "sortFit":
        if (screen !== "bag" || tab !== 1 || (n !== 4 && n !== 5)) return;
        wardrobe.order = wardrobe.order === n ? 0 : n;
        filterLoot();
        break;
      case "sortLoot":
        wardrobe.order = wardrobe.order >= 4 ? 0 : (wardrobe.order + 1) % 4;
        filterLoot();
        break;
      case "relocate": {
        if (screen !== "bag" || tab !== 1) return;
        const ids = n === -1 ? L.listed(game, wardrobe, category) : [n];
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
      case "gripOn":
      case "gripOff":
      case "wearGrip": {
        if (screen !== "bag" || tab !== 1 || wardrobe.hunt) return;
        const pick = wardrobe.grip;
        if (!pick || pick.id !== n || pick.trial.at !== selected || pick.trial.stored !== wardrobe.stored)
          return;
        if (cmd === "wearGrip") {
          if (!pick.changed) return;
          if (K.equipGrip(game, pick.trial)) {
            selected = wardrobe.slot = 0;
            tab = 0;
            wardrobe.style = wardrobe.operation = null;
            wardrobe.grip = null;
            view.dress();
            say("已免费改型并穿戴 · " + gearName(s.equip[0]));
            break;
          }
        } else if (K.gripReady(game, pick.trial)) {
          pick.changed = cmd === "gripOn";
          display();
          el.content.scrollTop = top;
          el.content.querySelector('[data-act="' + action + '"]')?.focus({ preventScroll: true });
          return;
        }
        wardrobe.grip = null;
        say("装备已变动，请重新试穿");
        return display();
      }
      case "wear": {
        if (screen !== "bag" || tab !== 1 || wardrobe.grip?.changed) return;
        const item = L.source(s, wardrobe)[n];
        if (!item || !game.equip(n, wardrobe.stored)) return;
        selected = wardrobe.slot = item.slot;
        wardrobe.style = wardrobe.operation = null;
        tab = 0;
        view.dress();
        say("已更换装备");
        break;
      }
      case "scrap":
        if (screen !== "bag" || tab !== 1 || wardrobe.stored) return;
        if (n === -1) {
          discard = FrostHallmark.batch(game, L.listed(game,wardrobe,category));
          if (!discard) return;
          if (!s.bag.some(FrostHallmark.loose) && !FrostSalvage.change(game, discard, "salvageOpen", n))
            return;
        } else {
          if (!game.salvageQuote(n).targets.length) return;
          discard = n;
        }
        show("scrap");
        return;
      case "confirmScrap":
        if (screen !== "scrap") return;
        {
          const settlement = FrostLoot.confirm(game, discard, n);
          if (settlement === "capacity") {
            refreshLedger(false);
            return say("仓储余量已变化，请核对回收所得");
          }
          if (settlement === "stale") {
            say("装备已变动，请重新选择");
            return act("backLoot");
          }
          discard = -1;
          say(settlement === "limited" ? "已分解，超出仓储容量的材料未入库" : "已分解，材料已入库");
        }
        filterLoot();
        if (selected < 0) {
          category = -1;
          wardrobe.query = "";
          filterLoot();
        }
        screen = "bag";
        break;
      case "backLoot":
        discard = -1;
        screen = "bag";
        break;
      case "sequence":
        if (screen === "book" && n === school.skill && FrostSequence.start(game, n)) changeScene();
        return;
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
        if (game.practice?.sequence ? FrostSequence.restart(game) : game.practice && D.practice(game, game.zone, game.practice.mode, true)) changeScene();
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
      case "sail": {
        const stopped = FrostRoadbook.disrupts(s, 3);
        game.setRoute(3);
        s.paused = false;
        s.mini = true;
        say(stopped ? "路书已停 · 小队前往月沉海峡" : "小队已启航 · 胜利后自动收取潮晶");
        break;
      }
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
      case "gateGuide":
        if (screen === "gates") show("fieldbook", 0);
        return;
      case "rank":
        if (screen === "gates") {
          rank = clamp(rank + n, 1, 1 + Math.max(...s.wins));
          return gates(action);
        }
        rank += n;
        break;
      case "enter":
        if (game.enter(n, rank,-1,n<3 && s.kindling.follow)) changeScene();
        return;
      case "retry": {
        if(game.raid){
          if(!game.result)return;
          const {at,level,reward,order}=game.raid;
          game.home();
          const next=FrostRaid.plan(s,at,order);
          const ok=!FrostRaidUI.packed(s)&&game.enterRaid(at,level,reward,next?.order);
          changeScene();
          if(!ok)show("raid",at);
          return;
        }
        if (game.boarding) return act("deckRetry");
        if (game.siege?.relief) {
          if (!game.result) return;
          const tier=game.rank, lead=game.siege.relief.lead;
          game.home();
          game.enterWinter(tier,lead);
          changeScene();
          return;
        }
        if (game.abbey) {
          if (!game.result) return;
          const tier = game.rank, board = game.abbey.board;
          game.home();
          game.enterAbbey(tier, board);
          changeScene();
          return;
        }
        if (game.prism){
          if(!game.result)return;
          const tier=game.rank;
          game.home();game.enterPrism(tier);changeScene();return;
        }
        if (game.leg) return;
        const { zone, rank: level, trail, wreck, kindling } = game;
        if (wreck && game.result === "victory") return;
        game.home();
        if (wreck) game.rescue(wreck.port, wreck.id, level);
        else if (trail) game.explore(zone, level, trail.night?.pick ?? -1);
        else game.enter(zone, level,-1,!!kindling);
        changeScene();
        return;
      }
      case "home":
        if(game.range)FrostOutlands.leave(game);
        else game.home();
        changeScene();
        return;
      case "route": {
        const stopped = s.company.itinerary;
        if (game.setRoute(n)) say(stopped ? "手动改道 · 路书已停" : "已切换远征路线");
        break;
      }
      case "expand":
        expandParty(!el.win.classList.contains("expanded"));
        return;
      case "partyLens":
        if (!el.win.classList.contains("expanded")) {
          followParty = true;
          expandParty(true);
        } else {
          followParty = !followParty;
          frameParty(true);
        }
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
      case "remodel": {
        const next = FrostDrawing.open(game, site, cmd === "plan" ? n : undefined);
        if (!next) return;
        design = next;
        show("design");
        return;
      }
      case "upgradeSite":
        if (screen === "lot") FrostSiteboard.act(game, cmd, n);
        return;
      case "demolish":
        if (game.remove(building)) cityChange("已拆除并回收材料");
        return;
      case "fullscreen":
        toggleFullscreen();
        return;
      case "adjust": {
        const [name, value] = param.split(",");
        if (PC.setting(pc, name, Number(value))) {
          if (name === "review" && !pc.review && !game.practice) FrostRewind.forget(view);
          storePC();
        }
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
        if (!s.sound && audio) FrostHuntAudio.hush(audio);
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
      case "copyNow":
        return pinSave();
      case "inspectCopy":
        if (screen !== "copies") return;
        try {
          pending = records.choose(localStorage,savedRows.find(item=>item.index===n),Date.now());
        } catch {
          pending = null;
        }
        if (pending) return show("restore");
        show("copies");
        $("#fileHint").textContent = "这份备份已更新或不可用，请重新选择。";
        return;
      case "applySave":
        applySave();
        return;
      case "save":
        say(save() ? "进度已保存在本机" : "无法保存，请检查本机存储");
        return;
      case "erase":
        if (screen !== "reset") return;
        try {
          const stamp=Date.now();
          s=records.replace(localStorage,newCampaign(stamp),s,stamp,corrupt).data;
        } catch (err) {
          if (err instanceof FrostRecords.Conflict) return blockWriting(true);
          return say("无法保留原进度，未重新开始。请先导出存档并检查本机空间。",4700);
        }
        corrupt = storageError = extraFull = false;
        freshReceipt = false;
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
      "spring",
      "springTest",
      "springHold",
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
  // Keep the two battles moving. Opening and closing the picture here
  // never enters a modal, clears combat input or restarts a party fight.
  function watchKey(e) {
    e.preventDefault();
    const card = $("#expedition");
    if (e.isComposing || e.repeat || screen || conflict || !s || !view || game.result || film || piloting ||
      view.parley || view.frozen || view.build || view.stroll || view.south ||
      el.hud.inert || !el.veil.hidden || !card.getClientRects().length) return;
    s.mini = !s.mini;
    if (s.mini) {
      Expedition($("#mini"), s, true, null, view.feedback);
      insetFrame(performance.now(), true);
    }
    dispatchHUD();
    save();
  }
  function dispatchHUD() {
    const route = Frost.route(s), label = jobs[route].name;
    const visible = !!s.mini;
    const parcel = FrostCompany.parcel(s, route);
    const name = FrostCompany.names[route];
    const reward = parcel === null ? "休整中" : parcel ? name + " +" + parcel : name + "已满";
    const desc = label + "　·　第 " + (s.laps + 1) + " 战";
    const caption = visible ? label : "横版远征";
    const state = visible || s.paused ? reward : "进行中";
    const card = $("#expedition");
    const reading = desc + "　" + reward;
    if (card.dataset.reading !== reading || card.classList.contains("preview") !== visible) {
      card.dataset.reading = reading;
      card.classList.toggle("preview", visible);
      card.classList.toggle("courier-leader", visible && !s.paused && s.laps % 5 === 4);
      card.classList.toggle("courier-halted", s.paused || parcel === 0);
      card.querySelector("strong").textContent = caption;
      card.querySelector("span").textContent = state;
      card.querySelector("small").textContent = desc;
      card.querySelector("#mini").hidden = !visible;
      const tip = "左键调度小队　·　右键或数字 1 左侧键" + (visible ? "收起" : "打开") + "画中画";
      card.title = reading + "\n" + tip;
      card.setAttribute("aria-label", "横版远征　" + reading + "。" + tip);
    }
    card.querySelector("i").style.width = s.tick * 100 + "%";
  }
  function hud() {
    if (game.range?.scout) return;
    if (!$("#airHud").hidden) {
      $("#airHud").hidden = true;
      el.hud.classList.remove("aloft");
    }
    const h = game.h,
      a = game.attributes;
    const surname=$("#vitals strong");
    const calling=FrostWrit.label(s);
    if (surname.textContent!==calling || surname.classList.contains("has-name")!==!!s.callSign) {
      surname.textContent=surname.title=calling;
      surname.classList.toggle("has-name",!!s.callSign);
    }
    $("#lv").textContent = s.level;
    for (const [id, n, m] of [
      ["health", h.hp, a.hp],
      ["mana", Math.floor(h.mp), 100],
    ]) {
      const current = clamp(n, 0, m);
      const text = current + " / " + m, label=$("#" + id + " span");
      if(label.textContent!==text){
        const ratio = current / m;
        $("#" + id + " i").style.width = ratio * 100 + "%";
        label.textContent = text;
        const glass = $(id === "health" ? "#lifeGlass" : "#spiritGlass");
        glass.style.setProperty("--depth",(1-ratio)*100 + "%");
        glass.classList.toggle("bleeding",id==="health" && ratio <= 0.25);
        glass.querySelector("b").textContent = current;
      }
    }
    FrostVitality.meter(game, h, $("#health"));
    FrostVitality.meter(game, h, $("#lifeGlass"));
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
    $("#ribbon").hidden = !game.town;
    if (game.town) {
      $("#ribbon span").textContent = FrostFieldbook.ribbon(s);
      $("#ribbon").classList.toggle("inscribed", !!s.bookmark || FrostFieldbook.rescue(s));
    }
    $("#objective strong").textContent = game.task[0];
    $("#objective span").textContent = game.task[3] ? "已完成 · 点击领取奖励" : game.task[1];
    $("#objective").classList.toggle("ready", !!game.task[3]);
    const boss = game.enemies.find((e) => e.kind === 2);
    const meter = $("#bossMeter");
    meter.hidden = !boss;
    $("#place").classList.toggle("duel", !!boss);
    $("#place").classList.toggle("encounter", !game.town);
    $("#place").classList.toggle("starfall", !!game.finale);
    meter.classList.toggle("exposed", game.finale?.window > 0);
    const announcing = !game.town && game.intro > 0.02;
    let info = game.town
      ? showcase
        ? "繁荣体验"
        : "安全区"
      : announcing
        ? waveIntro
        : "第 " + game.rank + " 阶 · " + game.wave + " / 3";
    if (boss) {
      const remaining = clamp(boss.hp, 0, boss.max),
        ratio = remaining / boss.max,
        rage = game.gale ? game.gale.phase === 2 : game.raid ? false : game.abbey ? !!game.abbey.phase : game.prism ? false : game.boarding ? !!FrostBoarding.read(boss)?.folded : game.vigil ? !boss.marionette && ratio<.35 : game.finale || game.caravan ? false : game.delve ? !!boss.phase : game.wreck ? game.wreck.fury : ratio < Frost.enrageAt;
      meter.classList.toggle("rage", rage);
      meter.setAttribute("aria-valuemax", boss.max);
      meter.setAttribute("aria-valuenow", remaining);
      meter.style.setProperty(
        "--phase",
        (game.gale ? .36 : game.raid ? 0 : game.abbey ? .48 : game.prism ? 0 : game.boarding ? .529 : game.vigil ? boss.marionette?0:.35 : game.delve?.map ? 0.496 : game.wreck ? 0.51 : Frost.enrageAt) * 100 + "%",
      );
      meter.querySelector("i").style.width = ratio * 100 + "%";
      FrostVitality.meter(game, boss, meter);
      meter.querySelector("span").textContent = remaining + " / " + boss.max;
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
    if (trail?.night && !boss && !announcing) [region, info] = FrostKnellUI.heading(game, boss, info);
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
    if (game.finale) {
      region = FrostCanto.names[game.finale.phase] + "　" + (game.finale.phase + 1) + " / 3";
      const cue = FrostCanto.guide(game);
      const hint = $("#place small");
      const tone = announcing ? "" : cue.tone;
      if (hint.dataset.cue !== tone) hint.dataset.cue = tone;
      info = announcing ? "解开捕鲸索 · F1 破锁诀窍" : cue.text;
      if (boss && game.finale.window > 0 && !info.startsWith("裂隙"))
        meter.querySelector("span").textContent += "　裂隙 " + game.finale.window.toFixed(1) + " 秒";
    }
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
    const canReview = !!game.practice || FrostRewind.available(view);
    if (stillButton.dataset.review !== String(canReview)) {
      stillButton.dataset.review = String(canReview);
      stillButton.querySelector("b").textContent = canReview ? "回看" : "定格";
      stillButton.title = canReview ? "回看上次交锋　F3　空格播放　方向键逐帧" : "定格拍照　F3";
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
              : game.practice.sequence?.title || D.drills[game.practice.mode][0];
      info = game.practice.sluice
        ? game.practice.sluice.ram
          ? "撞城对练 · " + ["正面", "侧翼", "背水"][game.zone]
          : (game.practice.sluice.artillery ? "截弹对练" : title) +
            " · " +
            ["平架", "高架", "架反"][game.zone]
        : zones[game.zone].name + " · " + title;
    }
    const iron = boss?.wind?.lord ? boss.wind : null;
    const coronet = FrostRegalia.read(boss);
    const roadDanger = FrostRoadborn.hint(boss);
    const gap = boss?.opening > 0 && !game.siege && !game.wreck && !game.delve && game.zone < 3;
    FrostAbbeyUI.order(game, chain, view, $("#lightOrder"));
    FrostReliefUI.order(game, view, $("#lightOrder"), hot(9));
    if (!game.prism && !game.abbey && !game.siege?.relief) FrostCrossroads.lightOrder(game,view,$("#lightOrder"));
    FrostPrismUI.order(game,view,$("#lightOrder"));
    if (game.moot && (view.garrison?.pending || !transition.hidden || view.needsBackdrop)) $("#mootOrders").hidden = true;
    else FrostMootUI.hud(game, view, $("#mootOrders"), hot);
    if (game.moot && !boss) region = (game.moot.hard ? "险猎 · " : "会猎 · ") + zones[game.zone].name;
    if (iron) info = iron.move.name + " · " + iron.move.hint;
    else if (roadDanger) info = roadDanger;
    else if (FrostRegalia.active(coronet)) info = coronet.move.name + " · " + coronet.move.prompt;
    else if (gap)
      info = (boss.turned ? "交锋 · 追斩 +82%" : "空门 · 反击 +32%") + "　" + boss.opening.toFixed(1) + "s";
    if (game.delve) ({ region, info } = FrostCanalChart.status(game, boss));
    FrostCanalChart.hud(game, $, hot);
    const roadStatus=FrostWaybill.hud(game,$,hot,boss,btn);
    if(roadStatus)({region,info}=roadStatus);
    const watchStatus=FrostNightmap.hud(game,$,hot,boss);
    if(watchStatus)({region,info}=watchStatus);
    if (game.boarding) {
      region=game.boarding.retreat?"沉锚号 · 收帆": "沉锚伯 · 霍岑";
      info=announcing?"折锚，断索，归港　·　M 看甲板":FrostBoarding.hint(game);
    }
    if (game.siege?.relief) region=FrostWinter.title;
    if (game.gale) ({region,info} = FrostGaleUI.status(game));
    if (game.abbey) ({region,info} = FrostAbbeyUI.status(game));
    if(game.prism)({region,info}=FrostPrismUI.status(game));
    const raidStatus=FrostRaidUI.hud(game,$,hot);
    if(raidStatus)({region,info}=raidStatus);
    FrostSchool.update(game, $, hot(7), hot(0), hot(6), hot(4), view?.camera.matrixWorld.elements, hot);
    L.rack(game, $("#fieldArms"), hot);
    FrostGadgetsUI.hud(game, $("#gearDevice"), hot);
    const marked = PC.target(game, pc, $("#focusFoe"), view?.camera.matrixWorld.elements, view?.underMouse);
    FrostCounterplay.update(game,marked,pc.focus&&boss,$("#beat"),cursorPoint,hot);
    const wild=FrostRoamUI.hud(game,$);
    if(wild)({region,info}=wild);
    $("#place b").textContent = region;
    $("#place small").classList.toggle(
      "alert",
      (announcing && !boss) ||
        !!game.abbey?.action ||
        !!game.prism?.host ||
        !!iron ||
        FrostRegalia.active(coronet) ||
        !!roadDanger ||
        !!boss?.order ||
        !!boss?.intent ||
        !!boss?.aim ||
        !!boss?.shield ||
        !!trail,
    );
    $("#place small").textContent = info;
    $("#return").hidden = game.town;
    $("#combatCameras").hidden = game.town;
    FrostAutoBattleUI.hud(game, $);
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
    $("#mootLink").hidden = !game.town;
    $("#chart").hidden = !game.town;
    $("#helmLink").hidden = !game.town;
    FrostCharter.post(game, $("#sailing"));
    $("#routeChart").hidden = !trail;
    $("#compass").setAttribute(
      "aria-label",
      game.town ? "城镇地图与副本" : game.range ? "霜港旷野地图与寻路" : game.raid ? "常平仓街图与车道" : game.abbey ? "断盘指引与锤路" : game.prism?"镜厅战场与船灯":game.boarding?"沉锚号甲板与战术":game.vigil?"街灯地图与协作":game.caravan?"驿路地图与护送说明":game.delve ? "沉城舆图与寻路" : trail ? "遗迹路线与房间" : "返回霜港",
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
          : FrostRhythm.countdown(cool) + " 秒";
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
    dispatchHUD();
    for (let i = 0; i < 6; i++) {
      const b = $("#skill" + i);
      const branch = i < 4 && D.variant(s, i);
      const sk = D.skill(s, i, skills[i]);
      const name = branch ? branch[0] : sk.name;
      if (!i) {
        const piece = FrostLivery.project(s.equip[0],FrostLivery.active(s)?.parts[0]);
        const id = A.portrait(piece,s.tide);
        const key = [id,piece.imprint?.polish || 0,piece.imprint?.hallmark || 0].join("/");
        if (key !== b.dataset.outfit) {
          b.dataset.weapon = String(id);
          b.dataset.outfit = key;
          b.querySelector("i").outerHTML = FrostArmory.icon(piece,s.tide);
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
        : FrostRhythm.countdown(h.cd[i]);
      b.style.filter = h.mp < game.skillCost(i) ? "saturate(.15) brightness(.65)" : "";
    }
    const boot = $("#skill4"),
      sole = FrostArmory.treadInfo(game, true);
    boot.querySelector("b").textContent = sole;
    boot.classList.toggle("braced", !!sole && A.traction.sample(game)[1] < 0);
    $("#skill5 b").textContent = h.pots;
    if (game.town || game.result) FrostRhythm.clear(game);
    const badges = [s.bag.length || A.free(s), s.points, 0, 0, game.drops.length];
    nav.forEach(([go], i) => {
      const el = $("#nav [data-go=" + go + "] em");
      el.hidden = !badges[i];
      el.textContent = badges[i];
    });
    $("#nav [data-go=forge]").hidden = $("#nav [data-go=build]").hidden = !game.town;
    const chart = $("#nav [data-go=glean]");
    chart.hidden = !FrostGlean.on(game);
    if(!chart.hidden){
      const cap = "战场拾遗 (B)　·　标签 " + FrostGlean.labels[view.gleanMode];
      if(chart.title!==cap)chart.title=cap;
    }
    if(game.range)FrostRoamUI.mini($("#map"),game);
    else FrostMap($("#map"), game);
  }
  let townSigns;
  function labels() {
    Art.posthouse.label(view, $("#postSign"), hot(9));
    talk.marker(mouse,hot(9));
    FrostWindpostUI.sign(game,windpost,view,$("#windSign"));
    for (const [id, p, height] of [
      ["enter", Frost.portal, 4.73],
      ["smith", plots[s.buildings.find((b) => b.type === 1).site], 3.54],
    ]) {
      const e = $("#" + id),
        [x, y] = view.project(p, height);
      // The arch can reach the top edge on short 16:10 windows. If
      // the doorway is still on screen keep its action on the lintel.
      const top = id === "enter" ? 72 : 62;
      const active = game.town && x > 0 && x < view.w && y < view.h - 128;
      const onGate = active && id === "enter" && y <= top && view.project(p, 0)[1] > top + 36;
      const inArea = active && (y > top || onGate);
      e.hidden = !inArea;
      if (inArea) {
        e.style.left = clamp(x, 66, view.w - 66) + "px";
        e.style.top = Math.max(top, y) + "px";
      }
    }
    const north=$("#northSign");
    north.hidden=!game.town||view.build||!FrostOutlands.withinGate(game.h);
    if(!north.hidden){
      const [x,y]=view.project(FrostOutlands.northGate,2.27);
      north.style.left=clamp(x,82,view.w-82)+"px";
      north.style.top=clamp(y,83,view.h-132)+"px";
    }
    if (game.town && !view.build) {
      townSigns ??= FrostViewport.townSigns(el.hud);
      townSigns();
    }
  }
  function initHUD() {
    $("#fieldArms").onclick = (e) => {
      if (screen || view.frozen || view.build || game.town) return;
      const button = e.target.closest("button[data-arms]");
      if (button) {
        takeOver();
        cancelGadget();
        FrostRhythm.clear(game);
        FrostKits.draw(game, Number(button.dataset.arms));
      }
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
    $("#skill0").insertAdjacentHTML("beforeend",'<em id="strokes" aria-hidden="true" hidden><u></u><u></u><u></u></em>');
    PC.labels(pc, el.hud);
    $("#skills").addEventListener("pointerover", (e) => {
      const index = Number(e.target.closest("button")?.dataset.skill),
        skill = D.skill(s, index, skills[index], game.attributes),
        branch = index < 4 && D.variant(s, index);
      if (skill) {
        el.tip.hidden = false;
        const rhythm=index===0?"<br>三格表示招数。金线退完重起一套。疾步收尾也能点按，白边表示已接上。":"";
        el.tip.innerHTML = `<b>${skill.name}　·　${game.skillCost(index)} 魔力</b><br>${skill.desc}${rhythm}${channel.forms[index] ? "<br>按住蓄力，松开发动。" + channel.forms[index].detail : ""}${branch ? "<br><b>" + branch[0] + "</b>　" + branch[1] : ""}${index === 4 && A.traction.worn(game) ? "<br>" + FrostArmory.treadInfo(game) : ""}`;
      }
    });
    $("#skills").onpointerleave = () => (el.tip.hidden = true);
  }
  function cast(i, source = null, point = null, stamp = null) {
    if (screen || view.build || view.frozen || game.range?.skiff) return;
    if (i !== 0) FrostRhythm.clear(game);
    if (i === 0 && source !== null && D.drive(game)) {
      FrostRhythm.clear(game);
      return true;
    }
    if (!game.town && channel.forms[i]) return channel.begin(game, i, source, point);
    if (!i) return FrostRhythm.strike(game,
      FrostBallistics.ranged(D.weapon(s)) ? shotPoint() : point,
      source !== null, FrostCadence.since(view, last, stamp));
    game.use(i, point);
  }
  function escape() {
    if (game.result) return;
    if (el.win.classList.contains("expanded")) expandParty(false);
    else if (el.win.classList.contains("inspecting")) examine(false);
    else if (screen === "stitch") act("stitchBack");
    else if (screen === "bag" && tab === 1 && wardrobe.hunt)
      act(wardrobe.hunt.ask ? "markCancel" : "markBack");
    else if (screen === "bag" && tab === 5 && L.stepBack(wardrobe, act)) return;
    else if (screen === "bag" && tab === 4 && wardrobe.fitting) act("tailorBack");
    else if (screen === "bag" && tab === 0 && wardrobe.likeness) act("portraitBack");
    else if (screen === "bag" && tab === 0 && wardrobe.livery) act("dressBack");
    else if (screen === "bag" && tab === 0 && wardrobe.loom)
      act(wardrobe.loom.remove ? "loomCancel" : "loomBack");
    else if (screen === "lantern" && lantern.tab === 3 && lantern.gear?.pending) act("rwBack");
    else if (screen === "gadgets") act("gearworksBack");
    else if (screen === "footrace") act("frBack");
    else if (screen === "battles") act("battleBack");
    else if (screen === "lamps" || (screen === "cantor" && game.town)) show("fieldbook", 4);
    else if (screen === "copies") show("backups");
    else if (screen === "replaceCopy") show("copies");
    else if (screen === "controls" || screen === "manual") show("menu");
    else if (screen === "scrap") act(FrostSalvage.reviewing(discard) ? "salvageEdit" : "backLoot");
    else if (screen === "unlearn" || screen === "yard") show("book");
    else if (screen === "elite") show("journey");
    else if (screen === "reliquary") act(relicUI.inspect ? "digInspect" : "digBack");
    else if (screen === "camp" && view.stroll) close();
    else if ((screen==="pennants"&&mootPage.partyBack===-2)||(screen==="flagstaff"&&staff.post)) show("windpost","back");
    else if (screen === "pennants" && mootPage.partyBack >= 0) show("moot");
    else if (["report", "camp", "quarry", "pennants"].includes(screen)) show("party");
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
    // A remapped town shortcut on Shift must leave Shift+G/M/P/T available.
    // Only standalone taps wait for keyup. Guard and movement stay immediate.
    function townTap(e, run) {
      if (PC.canonical(e.code) === "ShiftLeft") shiftTap = { code: e.code, run };
      else run();
    }
    document.addEventListener("fullscreenchange", () => {
      view.resize();
      if (screen === "menu" || screen === "controls") display();
    });
    document.addEventListener("pointerdown", (e) => {
      shiftTap = null;
      transfer = null;
      if (film) return;
      audioOn();
      if (piloting) return;
      const button = e.target.closest("button");
      // Pressing Stop before the deadline must win even when the mouse
      // button is released after the last countdown frame.
      if (screen === "result" && e.button === 0 && button?.dataset.act !== "srNext" && el.content.contains(e.target)) {
        if (FrostSortiesUI.stop(game, el.content) && button?.dataset.act === "srStop") {
          e.preventDefault();
          return;
        }
      }
      if (button?.id==="boatFish" && !screen && e.button===0 && game.range?.skiff) {
        e.preventDefault();
        button.setPointerCapture(e.pointerId);
        FrostEstuary.cast(game);
        return
      }
      if (!screen && e.button === 0 && (button?.dataset.steel || button?.dataset.skill != null)) takeOver();
      if (button?.dataset.steel && !screen && !view.build && e.button === 0) {
        FrostRhythm.clear(game);
        if (button.dataset.steel === "guard") {
          if (D.guard(game, null, "bar" + e.pointerId)) button.setPointerCapture(e.pointerId);
        } else if (D.wind(game)) {
          charging = "bar" + e.pointerId;
          button.setPointerCapture(e.pointerId);
        }
        return;
      }
      if (button?.dataset.skill != null && e.button === 0) {
        const i = Number(button.dataset.skill), source = "bar" + e.pointerId;
        if (!i) held = source;
        button.setPointerCapture(e.pointerId);
        cast(i, source, null, e.timeStamp);
      }
    });
    $("#boatFish").onlostpointercapture=()=>{if(game.range?.angling)FrostShoals.release(game)};
    document.addEventListener("click", (e) => {
      if (piloting) {
        if(!conflict) piloting.click(e);
        return;
      }
      if (film) {
        const action=e.target.closest("button")?.dataset.film;
        if(action) filmCommand(action);
        return;
      }
      if (game.result && !screen && !view.frozen) return;
      if(screen==="raid"&&raidBook.crew){
        const tower=e.target.closest("[data-raid-post]");
        if(tower){
          note(410,330,.067,"triangle",.055);
          return act("raidPost:"+tower.dataset.raidPost);
        }
      }
      const button = e.target.closest("button");
      if (!button) {
        if (e.target === el.veil && screen && !game.result) {
          if (screen === "stitch") act("close");
          else close();
        }
        return;
      }
      if (button.disabled) return;
      if(button.id==="boatFish"&&e.detail!==0)return;
      if (button.id === "expedition" && e.target.closest(".picture-key")) return watchKey(e);
      if (!screen && !e.detail && (button.dataset.steel || button.dataset.skill != null)) takeOver();
      if (button.dataset.steel) {
        if (e.detail === 0 && !view.build && !screen) {
          FrostRhythm.clear(game);
          if (button.dataset.steel === "guard") D.guard(game);
          else if (D.wind(game)) D.release(game);
        }
        return;
      }
      if (button.dataset.skill != null) {
        if (e.detail === 0) cast(Number(button.dataset.skill), "bar", null, e.timeStamp);
        return;
      }
      note(410, 330, 0.067, "triangle", 0.055);
      if (button.dataset.go) show(button.dataset.go);
      else if (button.dataset.act) act(button.dataset.act);
    });
    const allowDrop = (gear) => FrostFX.allowPickup(view, gear);
    function tap(x, y) {
      if (screen || view.vantage || game.result) return;
      FrostRhythm.clear(game);
      if (game.practice?.shooting) {
        if (game.practice.shooting.trials.length < FrostRange.limit)
          game.use(0, FrostFX.bank.leadPoint(view, { x, y }));
        else if (game.practice.shooting.finished) say("本轮已结束，按 " + hot(9) + " 再试六箭。");
        return;
      }
      if (game.town) {
        const p = view.point(x, y);
        talk.cancel();
        if(!view.build&&Art.waylight.awardAt(view,x,y))return show("prism");
        if (!view.build && talk.hail(FrostFaces.hit(view,x,y)))return;
        if (!view.build && FrostFlagstaffArt.courier(view,x,y)) return show("windpost");
        if (!view.build && FrostFlagstaffArt.hit(view,x,y)) return show("flagstaff");
        if (!view.build && FrostOutlands.withinGate(game.h) && Frost.distance(p,FrostOutlands.northGate)<1.82) {
          return act("rwNorth");
        }
        if (!view.build && Frost.distance(p, Frost.portal) < 2.15) {
          show("gates");
          return;
        }
        const id = view.siteAt(x, y);
        if (id === Art.posthouse.site) return show("depot");
        if (id >= 0) {
          if (view.build) act("lot:" + id);
          else if (s.buildings.find((b) => b.site === id)?.type === 1) show("forge");
          else buildMode(true);
          return;
        }
        if (view.build) return;
        p.x = clamp(p.x, -18, 18);
        p.z = clamp(p.z, -18, 18);
        game.click(p, allowDrop);
        return;
      }
      if (game.range?.skiff) return game.click(view.point(x,y));
      const { kind, point } = FrostSightline.pick(view, x, y);
      if (game.range && kind==="ground" && FrostRoamUI.click(game,point,x,y,act)) return;
      if (kind === "caravan") {
        FrostCaravan.serve(game, point);
        return;
      }
      if (kind === "vigil") {
        FrostCurfew.click(game, point);
        return;
      }
      if (kind === "station") {
        if (!FrostDelve.walkTo(game, point.station, point.glyph)) say("暂时没有可行的路线");
        return;
      }
      game.click(point, allowDrop);
      return kind === "ground" && !!game.target && !game.lock && !game.drops.includes(game.target);
    }
    $("#expedition").addEventListener("contextmenu", watchKey);
    el.world.oncontextmenu = (e) => e.preventDefault();
    // Chromium sends pointerdown only for the first mouse button. A second
    // button changes the buttons mask on pointermove, with the same pointerId.
    function pressRight(e) {
      if (view.build || view.rightPointer != null) return;
      mouse = { x: e.clientX, y: e.clientY };
      const source = "right" + e.pointerId;
      if (pc.right !== 0) FrostRhythm.clear(game);
      if (pc.right === 4) {
        if (!D.guard(game, cursorPoint(), source)) return;
      } else if (pc.right === 5) {
        if (!D.wind(game, drawPoint())) return;
        charging = source;
      } else if (pc.right === 0) {
        held = source;
        cast(0, source, null, e.timeStamp);
      } else if (!cast(pc.right, source, pc.right === 2 ? view.point(e.clientX, e.clientY) : null)) return;
      view.rightPointer = e.pointerId;
      el.world.setPointerCapture(e.pointerId);
    }
    el.world.onpointerdown = (e) => {
      e = FrostViewport.pointer(view, e);
      if (screen) return;
      if (view.frozen) return FrostStill.press(view, e);
      if (view.south) return FrostSouth.down(view, e);
      if (view.stroll) return street.press(view, e);
      if (e.button === 2 && view.flagAim) {
        e.preventDefault();
        view.flagAim = null;
        return;
      }
      if (e.button === 2 && cancelGadget()) {
        e.preventDefault();
        hud();
        return;
      }
      if (view.chase && FrostPursuit.press(view, e)) {
        tactics.director.manual();
        return FrostSightline.clear(view);
      }
      if (e.button === 0 || e.button === 2) takeOver();
      if (game.range?.skiff && e.button===2) {
        e.preventDefault();
        if(game.range.angling)FrostShoals.cancel(game);
        else FrostEstuary.stop(game);
        return;
      }
      if (e.button === 2) return pressRight(e);
      if (view.vantage) {
        pan = { id: e.pointerId, x: e.clientX, y: e.clientY, startX: e.clientX, startY: e.clientY };
        el.world.setPointerCapture(e.pointerId);
        if (view.lens.mag > 1) el.world.style.cursor = "grabbing";
        return;
      }
      if (e.button !== 0) return;
      const steer = e.pointerType === "mouse" && FrostMouseWalk.available(view);
      FrostSightline.observe(view, e);
      const walking = walk.some((key) => keys.has(key));
      if (steer && e.ctrlKey) {
        e.preventDefault();
        if (!walking) {
          FrostRhythm.clear(game);
          FrostMouseWalk.begin(view, e, true);
        }
      } else if (tap(e.clientX, e.clientY) === true && steer && !walking) {
        FrostMouseWalk.begin(view, e);
      }
    };
    el.world.onpointerleave = () => FrostSightline.clear(view);
    el.world.onpointermove = (e) => {
      e = FrostViewport.pointer(view, e);
      if (view.frozen) return FrostStill.drag(view, e);
      if (view.south) return FrostSouth.move(view, e);
      if (view.stroll) return street.drag(view, e);
      if (view.chase && FrostPursuit.drag(view, e)) return;
      if (e.button === 2 && (e.buttons & 2) && view.walkPointer?.id === e.pointerId &&
          !screen && !game.range?.skiff && FrostMouseWalk.available(view)) pressRight(e);
      FrostMouseWalk.drag(view, e);
      if (!view.build && !screen) {
        mouse = { x: e.clientX, y: e.clientY };
        FrostSightline.observe(view, e);
        if (pc.right === 2 && game.art.casting.pending.length && e.buttons & 2)
          channel.pointAt(game, "right" + e.pointerId, view.point(e.clientX, e.clientY));
      }
      if (view.vantage && pan?.id === e.pointerId) {
        const mag = view.lens.mag;
        view.adjustLens(
          mag,
          (pan.x - e.clientX) / (mag * view.w),
          (pan.y - e.clientY) / (mag * view.h),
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
    // End only the released button. Neither a keyboard action nor the
    // other mouse button should be released by an intermediate edge.
    function lift(source, cancel = false) {
      D.lower(game, source);
      if (held === source) held = null;
      if (cancel) channel.clear(game, source);
      else channel.lift(game, source);
      if (charging !== source) return;
      if (!cancel && !screen && !view.build) D.release(game);
      else D.cancel(game);
      charging = null;
    }
    function liftRight(id, cancel = false) {
      if (view.rightPointer !== id) return;
      view.rightPointer = null;
      lift("right" + id, cancel);
    }
    // Chromium can drop capture on the *next* move after one of two
    // buttons is released. Transfer it to the still-held action until
    // the browser acknowledges its capture or reports no buttons down.
    function handingOff(e) {
      return transfer?.id === e.pointerId && transfer.node === e.target && (e.buttons & transfer.mask);
    }
    window.addEventListener("pointermove", (e) => {
      if (e.pointerType !== "mouse") return;
      const id = e.pointerId;
      if (transfer?.id === id) {
        const { node, mask } = transfer;
        if ((e.buttons & mask) && node.isConnected && !node.hasPointerCapture(id)) node.setPointerCapture(id);
        else transfer = null;
        if (!e.buttons) {
          FrostMouseWalk.end(view, e);
          liftRight(id, true);
          lift("bar" + id, true);
        }
      }
      if (e.button === 2 && !(e.buttons & 2)) {
        liftRight(id);
        const node = view.walkPointer?.id === id ? el.world : e.target.closest?.("[data-steel],[data-skill]");
        if ((e.buttons & 1) && node?.hasPointerCapture(id)) transfer = { id, node, mask: 1 };
      } else if (e.button === 0 && !(e.buttons & 1)) {
        lift("bar" + id);
        if ((e.buttons & 2) && view.rightPointer === id) transfer = { id, node: el.world, mask: 2 };
      }
    });
    function up(e) {
      e = FrostViewport.pointer(view, e);
      const cancel = e.type === "pointercancel";
      if (transfer?.id === e.pointerId) transfer = null;
      FrostMouseWalk.end(view, e);
      liftRight(e.pointerId, cancel);
      lift("bar" + e.pointerId, cancel);
      if (view.frozen?.drag?.id === e.pointerId) return FrostStill.release(view);
      if (view.chase?.drag?.id === e.pointerId) return FrostPursuit.release(view);
      if (view.south) return FrostSouth.up(view, e);
      if (view.stroll?.drag?.id === e.pointerId) return street.release(view, view.stroll.drag);
      if (cancel) FrostRhythm.clear(game);
      if (pan?.id === e.pointerId) {
        if (
          e.type === "pointerup" &&
          view.lens.mag === 1 &&
          Math.hypot(e.clientX - pan.startX, e.clientY - pan.startY) < 7
        ) {
          view.zoomAt(1, e.clientX / view.w, e.clientY / view.h);
        }
        cameraInfo();
        pan = null;
        return;
      }
    }
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    el.world.addEventListener("lostpointercapture", (e) => {
      if (el.world.hasPointerCapture(e.pointerId)) return;
      if (handingOff(e)) return;
      FrostMouseWalk.end(view, e);
      liftRight(e.pointerId, true);
    });
    el.hud.addEventListener("lostpointercapture", (e) => {
      if (handingOff(e)) return;
      if (e.target.closest?.("[data-steel],[data-skill]")) lift("bar" + e.pointerId, true);
    });
    el.content.addEventListener("wheel",()=>{
      if (screen==="result") FrostSortiesUI.stop(game,el.content);
    },{passive:true});
    el.world.onwheel = (e) => {
      e = FrostViewport.pointer(view, e);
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
        tactics.director.manual();
        FrostPursuit.zoom(view, Math.sign(e.deltaY));
        return;
      }
      if (view.stroll && !screen) {
        e.preventDefault();
        street.zoom(view.stroll, Math.sign(e.deltaY) * 3);
        return;
      }
      if (view.vantage && !screen) {
        view.zoomAt(-Math.sign(e.deltaY) * 0.2, e.clientX / view.w, e.clientY / view.h);
        cameraInfo();
      }
      if (!screen && !view.build) s.zoom = clamp(s.zoom - Math.sign(e.deltaY) * 0.08, 0.7, 1.5);
    };
    const movement = syncMovement;
    const walk = ["KeyA", "KeyD", "KeyS", "KeyW", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"];
    window.onkeydown = (e) => {
      if (view?.sparring) return;
      if (!e.repeat) shiftTap = null;
      if (view?.gallery) return;
      if (!arrival && !conflict && !film && !piloting && !view?.parley &&
          !e.ctrlKey && !e.altKey && !e.metaKey && !e.isComposing &&
          ((!e.shiftKey && e.code === "KeyP" && (view?.lodge || screen === "fishmarket" ||
            (!screen && (view?.frozen || view?.stroll)) ||
            (screen === "fieldbook" && game.town && fieldbook.page === 7))) ||
            (e.shiftKey && e.code === "KeyF" && (screen === "party" || screen === "report")))) {
        e.preventDefault();
        if (!e.repeat) paintFromHere();
        return;
      }
      if(view?.lodge&&!conflict)return FrostLodgeUI.key(view,e,true);
      if (conflict || arrival) return;
      if (game?.range && (!screen || screen === "menu" || screen === "manual") && !view.frozen &&
          !transition.hasAttribute("data-muster") && e.code === "F1" &&
          !e.altKey && !e.ctrlKey && !e.metaKey && !e.isComposing) {
        e.preventDefault();
        if (!e.repeat) {
          if (screen === "manual") close();
          else show("manual");
        }
        return;
      }
      if(!screen&&game?.range?.scout&&FrostFalconry.key(game,view,e,act,true))return;
      if(!screen&&game?.range&&!view.frozen&&!transition.hasAttribute("data-muster")&&e.code==="F6"&&!e.ctrlKey&&!e.metaKey&&!e.altKey) {
        e.preventDefault();
        if(!e.repeat)act("rwScout");
        return;
      }
      FrostSightline.modifier(view, e);
      if (transition.hasAttribute("data-muster")) {
        if (!e.ctrlKey && !e.metaKey && !e.altKey && e.code !== "F11") e.preventDefault();
        return;
      }
      if (screen === "stitch" && !el.win.classList.contains("inspecting") &&
          FrostStitchUI.key(stitches, e, act)) return;
      if (view?.inspection?.steer && el.win.classList.contains("inspecting")) {
        view.inspection.steer(e);
        if (e.defaultPrevented) return;
      }
      if (e.defaultPrevented && e.target?.id === "mannequin") return;
      if(screen==="fishmarket" && FrostFishmarketUI.key(game,counter,e,act))return;
      if(screen==="civic" && e.code==="KeyG" && !e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey && !e.isComposing) {
        e.preventDefault();
        if(!e.repeat)act("fishOpen");
        return;
      }
      if (screen === "civic" && guild.tab === 7 && !e.ctrlKey && !e.altKey && !e.metaKey &&
          !e.isComposing && !e.target?.closest?.("input,textarea,select,[contenteditable]")) {
        const move = FrostRationRoll.navigate(guild.edict, e.code);
        if (move) {
          e.preventDefault();
          act(move);
          el.content.querySelector(".rr-cell[aria-pressed=true]")?.focus({preventScroll:true});
          return;
        }
      }
      if (screen === "bag" && e.code === "KeyC" && view?.inspection?.fitDraft &&
          !e.altKey && !e.metaKey && !e.ctrlKey && !e.isComposing &&
          !e.target?.closest?.("input,textarea,select,[contenteditable]")) {
        e.preventDefault();
        if (!e.repeat) act("fitCompare");
        return;
      }
      if (screen === "glean" && e.code === "KeyC" && !e.altKey && !e.metaKey && !e.ctrlKey) {
        e.preventDefault();
        if (!e.repeat) act("glCompare");
        return;
      }
      if (e.code === "KeyF" && !e.altKey && !e.metaKey && !e.ctrlKey &&
          view?.inspection?.plate && el.win.classList.contains("inspecting")) {
        e.preventDefault();
        if (!e.repeat) casePhoto(e.shiftKey);
        return;
      }
      if (e.code === "KeyL" && !e.altKey && !e.metaKey && !e.ctrlKey &&
          view?.inspection?.light && el.win.classList.contains("inspecting")) {
        e.preventDefault();
        if (!e.repeat) view.inspection.light();
        return;
      }
      if (piloting && e.code !== "F11") {
        audioOn();
        return piloting.key(e,true);
      }
      if(film && e.code !== "F11" && !e.altKey && !e.ctrlKey && !e.metaKey) {
        if(e.code==="Tab" || (e.code==="Enter" && e.target.closest?.("button[data-film]")))return;
        e.preventDefault();
        if(!e.repeat) {
          const command=({Escape:"skip",Space:"skip",Enter:"skip",KeyP:"hold",F3:"still",ArrowLeft:"back",ArrowRight:"next"})[e.code];
          if(command)filmCommand(command);
        }
        return;
      }
      if (view.parley&&e.code!=="F11") {
        if(!e.altKey&&!e.ctrlKey&&!e.metaKey)talk.keyboard(e);
        return;
      }
      if (view.south && e.code !== "F11") return FrostSouth.key(view, e);
      if (screen === "courier" && FrostCourierUI.key(courierPage,e,PC.action(pc,e.code),true)) return;
      if(screen==="packtrain" && FrostPacktrainUI.key(game,freight,e,act))return;
      if(screen==="roamTent" && FrostCampingUI.key(game,roamPage,e,act))return;
      if ((screen === "bag" || screen === "roamTalk") && e.code === "KeyY" &&
          !e.ctrlKey && !e.metaKey && !e.altKey && !e.isComposing && !e.shiftKey &&
          !e.target.closest?.("input,textarea,select,[contenteditable]") && !el.win.classList.contains("inspecting") &&
          el.content.querySelector('[data-act="spar"]')) {
        e.preventDefault();
        if (!e.repeat) act("spar");
        return;
      }
      if(screen==="roamTalk" && !el.win.classList.contains("inspecting") && FrostStormUI.key(game,roamPage,e,act))return;
      if(screen==="roam" && FrostRoamUI.key(game,roamPage,e,act))return;
      if(!screen && !e.altKey && !e.metaKey && !e.ctrlKey && !view.frozen && !view.build && !view.stroll){
        if((e.code==="Slash"||e.code==="NumpadDivide") && !e.shiftKey && !e.isComposing && (game.town||game.range)){
          e.preventDefault();
          if(!e.repeat)act("ptOpen");
          return;
        }
        if(e.code==="KeyG" && e.shiftKey && game.town && !e.isComposing){
          e.preventDefault();
          if(!e.repeat)act("rwRoam");
          return;
        }
        if (e.code === "Enter" || e.code === "NumpadEnter") {
          if (e.isComposing || e.target.closest?.("button,a[href],input,textarea,select,[contenteditable]")) return;
          let interaction;
          if (game.town && FrostOutlands.withinGate(game.h)) interaction = "rwNorth";
          else if (game.range?.skiff && FrostFishmarket.near(game)) interaction = "rwFishMarket";
          else if (game.range && FrostOutlands.spot(game)) interaction = "rwTalk";
          else if (game.range && FrostEstuary.bank(game)) interaction = game.range.skiff ? "rwDock" : "rwLaunch";
          if (interaction) {
            e.preventDefault();
            if (!e.repeat) act(interaction);
            return;
          }
        }
      }
      if(e.code==="KeyM" && e.shiftKey && !e.altKey && !e.ctrlKey && !e.metaKey &&
          !screen && game.town && !view.frozen && !view.build && !view.stroll){
        e.preventDefault();
        if(!e.repeat)show("windpost");
        return;
      }
      if (e.code === "KeyP" && e.shiftKey && !e.ctrlKey && !e.metaKey &&
          !screen && game.town && !view.frozen && !view.build && !view.stroll) {
        e.preventDefault();
        if (!e.repeat) show("courier");
        return;
      }
      if (screen === "manual" && manualKey?.(e)) return;
      if (screen === "mootTour" && !el.win.classList.contains("inspecting") && FrostTourUI.key(game,voyage,e,act)) return;
      if (screen === "footrace" && e.code === "F9") {
        e.preventDefault();
        if (!e.repeat) act("frBack");
        return;
      }
      if (screen === "footrace" && FrostFootraceUI.key(racePage, e, act)) return;
      if (!el.win.classList.contains("inspecting") && FrostMootUI.key(mootPage, screen, e, act)) return;
      if (screen === "gale" && e.code==="Escape" && !el.win.classList.contains("inspecting") && FrostRoamUI.back(game,roamPage,screen)){
         e.preventDefault();
         if(!e.repeat)close();
         return
      }
      if (screen === "gale" && !el.win.classList.contains("inspecting") && FrostGaleUI.key(mootPage, e, act)) return;
      if (e.code === "KeyT" && e.shiftKey && !e.ctrlKey && !e.metaKey && !e.altKey &&
          !screen && game.town && !view.frozen && !view.build && !view.stroll) {
        e.preventDefault();
        if (!e.repeat) show("moot");
        return;
      }
      if (screen === "menu" && FrostInterlude.key(e,act)) return;
      if (screen === "menu" && e.code === "Slash" && !e.altKey && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        if (!e.repeat) {
          show("manual");
          $("#manualQuery")?.focus();
        }
        return;
      }
      if (screen === "bastion" && FrostProofBench.key(e, wall.rack)) return;
      if (screen === "camp" && camp.tab === 4 && FrostStorybook.key(e)) return;
      if (screen === "district" && FrostDistrict.key(game, e, act)) return;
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
        screen === "bag" && tab === 0 && wardrobe.likeness &&
        !el.win.classList.contains("inspecting") &&
        FrostLikenessUI.key(e, act)
      ) return;
      if (
        screen === "bag" &&
        tab === 0 &&
        wardrobe.livery &&
        !el.win.classList.contains("inspecting") &&
        FrostLiveryUI.key(e, act)
      ) return;
      if (
        screen === "bag" &&
        tab === 0 &&
        wardrobe.loom &&
        !el.win.classList.contains("inspecting") &&
        FrostLoom.key(e, act)
      )
        return;
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      // The last hit can arrive just before F7. Accept a stop through
      // the finishing animation, even before the receipt is mounted.
      if (game.result && (!screen || screen === "result") && !e.isComposing &&
          FrostSorties.current(game)?.phase === "wait") {
        if (e.code === "F7" || e.code === "Escape") {
          e.preventDefault();
          if (!e.repeat) {
            if (screen) FrostSortiesUI.stop(game, el.content);
            else FrostSorties.halt(game);
          }
          return;
        }
        if (screen && (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End"].includes(e.code) ||
            (e.code === "Space" && e.target?.closest?.("button")?.dataset.act !== "srNext")))
          FrostSortiesUI.stop(game, el.content);
      }
      if (screen === "result" && e.code === "KeyY" && !e.isComposing &&
          el.content.querySelector('.best-drop [data-act="fitPrize"]')) {
        e.preventDefault();
        if (!e.repeat) act("fitPrize");
        return;
      }
      if (screen === "result" && FrostChronicle.reportKey(e, el.content)) return;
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
      if (screen === "report" && e.code === "F2" && $(".re-lens")) {
        e.preventDefault();
        $(".re-lens").click();
        return;
      }
      if (e.code === "KeyF" && (screen === "party" || (screen === "report" && $(".re-paint")))) {
        e.preventDefault();
        partyPhoto();
        return;
      }
      if (screen === "party" && e.code === "F2") {
        e.preventDefault();
        act("partyLens");
        return;
      }
      if (view.frozen) {
        e.preventDefault();
        const command = FrostStill.commands[e.code];
        if (command) act("still:" + command);
        return;
      }
      if (screen === "tactics" && FrostAutoBattleUI.key(e, act, tactics, game)) return;
      if (!screen && e.code==="F10" && !e.altKey && !e.ctrlKey && !e.metaKey && !e.isComposing && FrostAutoBattle.current(game)) {
        e.preventDefault();
        if (!e.repeat) act("abWatch");
        return;
      }
      if (!screen && !view.build && !e.altKey && !e.ctrlKey && !e.metaKey && !e.isComposing &&
          (e.code === "F7" || e.code === "F8") && FrostAutoBattle.available(game)) {
        e.preventDefault();
        if (!e.repeat) act(e.code === "F7" ? "abToggle" : "abPanel");
        return;
      }
      if (!screen && e.code === "Backquote" && !e.isComposing) return watchKey(e);
      if (screen === "gates" && FrostCrossroads.key(e, el.content,
        (cmd) => townTap(e, () => act(cmd)), PC.action(pc, e.code))) return;
      if(e.code==="F10"&&game.town&&!view.build&&!view.stroll&&!e.ctrlKey&&!e.altKey){
        e.preventDefault();
        if(screen==="depot")close();
        else if(!screen)show("depot");
        return;
      }
      if (game.abbey && e.code === "F1") {
        e.preventDefault();
        if (screen === "abbeyField") close();
        else if (!screen) show("abbeyField");
        return;
      }
      if(game.raid&&e.code==="F1"){
        e.preventDefault();
        if(screen==="raidField")close();
        else if(!screen||screen==="menu")show("raidField");
        return;
      }
      if(game.prism&&e.code==="F1"){
        e.preventDefault();
        if(screen==="prismField")close();
        else if(!screen)show("prismField");
        return;
      }
      if(game.boarding&&e.code==="F1"){
        e.preventDefault();
        if(screen==="gangway")close();
        else if(!screen)show("gangway");
        return;
      }
      if(game.vigil&&e.code==="F1"){
        e.preventDefault();
        if(screen==="nightmap")close();
        else if(!screen)show("nightmap");
        return;
      }
      if(game.caravan&&e.code==="F1"){
        e.preventDefault();
        if(screen==="roadmap")close();
        else if(!screen)show("roadmap");
        return;
      }
      if (e.code === "F1") {
        e.preventDefault();
        if (screen === "fieldbook") close();
        else if (!screen && !view.build && !view.stroll && !game.result) show("fieldbook");
        return;
      }
      if (screen === "fieldbook" && game.town) {
        const quick = FrostLeaves.shortcut(fieldbook.page, s);
        if (quick && e.code === "KeyY" && !e.shiftKey && !e.altKey && !e.ctrlKey && !e.metaKey && !e.isComposing) {
          e.preventDefault();
          if (!e.repeat) act(quick.action);
          return;
        }
        if (/^(Digit|Numpad)[1-9]$/.test(e.code)) {
          e.preventDefault();
          return act("leafPage:" + (Number(e.code.slice(-1)) - 1));
        }
        if (e.code === "ArrowLeft" || e.code === "ArrowRight") {
          e.preventDefault();
          const pages = FrostFieldbook.tabs.length;
          return act("leafPage:" + ((fieldbook.page + (e.code === "ArrowLeft" ? pages - 1 : 1)) % pages));
        }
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
      if (!screen && !view.frozen && !e.altKey && game.siege?.muster && /^F[678]$/.test(e.code)) {
        e.preventDefault();
        if (!e.repeat) act("urgeGate:" + (Number(e.code.at(-1)) - 6));
        return;
      }
      if (e.code === "F4" && !view.stroll && !e.altKey) {
        e.preventDefault();
        if (screen === "bastion") close();
        else if (!screen && game.town) show("bastion");
        else if (!screen && game.siege) act("rally");
        return;
      }
      if (screen === "codex" && FrostCodex.key(view, codex, e)) return;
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
      if(!screen && game.range?.skiff && !view.frozen && !e.ctrlKey && !e.metaKey && !e.altKey){
        if(k==="Escape"&&game.range.angling){
          e.preventDefault();
          if(!e.repeat)act("rwReelIn");
          return;
        }
        if(k==="Space"){
          e.preventDefault();
          if(!e.repeat&&!FrostEstuary.cast(game)&&!game.range.angling)say("按 M 选择钓点，靠近鱼群后再抛竿。");
          return
        }
        if(k==="Tab"){
          e.preventDefault();
          if(!e.repeat&&view.chase){
            FrostChase.refocus(view.chase);
            view.chase.yaw=game.range.skiff.angle+Math.PI;
          }
          return;
        }
        if(PC.defaults.includes(k)&&!walk.includes(k)){
          e.preventDefault();
          return;
        }
      }
      if (
        screen === "bag" && tab === 4 && wardrobe.fitting &&
        !el.win.classList.contains("inspecting") &&
        FrostFittingsUI.key(e, wardrobe.fitting, act)
      ) return;
      if (screen === "gadgets" && !el.win.classList.contains("inspecting") && FrostGadgetsUI.key(e, gearworks, act)) return;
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
      if (game.result) {
        if (screen === "result" && (k === "ArrowLeft" || k === "ArrowRight") &&
            el.content.querySelector(".best-drop .drop-turn")) {
          e.preventDefault();
          act("prizeCycle:" + (k === "ArrowLeft" ? -1 : 1) * (e.shiftKey ? 5 : 1));
        }
        return;
      }
      if(screen==="glean"&&!el.win.classList.contains("inspecting")&&(k==="ArrowUp"||k==="ArrowDown")){
        e.preventDefault();
        return act("glStep:"+(k==="ArrowUp"?-1:1));
      }
      if(game.raid&&!game.result&&!screen&&!view.frozen&&(k==="KeyZ"||k==="KeyC"||k==="Home")&&!e.altKey&&!e.ctrlKey&&!e.metaKey){
        e.preventDefault();
        if(!e.repeat)act(k==="KeyZ"?"raidTie":k==="Home"?"raidIntercept":"raidMend");
        return;
      }
      if(k==="KeyC" && game.moot && !screen && !game.result && !view.frozen && !e.isComposing &&
           !e.altKey && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        if(!e.repeat&&!view.flagAim){
          if(!FrostBattleflag.trained(s))say("放飞信隼送达一次，并立起猎旗台后可移旗。",1580);
          else {
            cancelGadget();
            view.flagAim=FrostBattleflag.summon(game,e.code,e.timeStamp);
            if(!view.flagAim)say("旗立稳后可移一次，须留出飞行时间。",1320);
          }
        }
        return;
      }
      const go = {
        KeyY: game.delve ? "lantern" : "codex",
        KeyG: "sigils",
        KeyI: "bag",
        KeyK: "book",
        KeyP: "party",
        KeyH: "tide",
        KeyM: game.range ? "roam" : game.moot ? "mootField" : game.raid ? "raidField" : game.abbey ? "abbeyField" : game.prism?"prismField":game.boarding?"gangway":game.vigil?"nightmap":game.caravan?"roadmap":game.delve ? "depths" : game.trail ? "rooms" : "map",
        KeyN: "atlas",
        KeyC: "district",
        KeyO: "civic",
        KeyB: game.town?"build":"glean",
        KeyU: "forge",
        KeyT: game.town ? "gates" : "leave",
      }[k];
      if (screen) {
        if (screen === "glean" && go === "bag" && !el.win.classList.contains("inspecting"))
          return act("glPack");
        if (go === screen || (go === "glean" && screen === "bag" && gleanPack)) close();
        return;
      }
      if (view.stroll) {
        if(k==="KeyZ"&&talk.press()){e.preventDefault();return;}
        const dispatch = {
          KeyE: "near",
          KeyU: "house",
          KeyR: "landmark",
          KeyG: "meet",
          KeyJ: "watch",
          KeyK: "bread",
          KeyV: "dole",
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
        if (view.vantage === 7 && (k === "KeyQ" || k === "KeyE")) {
          e.preventDefault();
          if (!e.repeat) act(k === "KeyQ" ? "airCycle:-1" : "airCycle:1");
          return;
        }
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
      if (PC.defaults.includes(k) || walk.includes(k)) takeOver();
      if ((k === "PageUp" || k === "PageDown") && FrostBrace.adjust(game, k === "PageUp")) {
        e.preventDefault();
        return;
      }
      if (!game.town && ["Digit1", "Digit2", "Digit3", "Digit4", "KeyL", "ShiftLeft"].includes(k))
        FrostRhythm.clear(game);
      if (!game.town && k === "Digit4") {
        e.preventDefault();
        if (FrostGadgets.press(game, e.code)) hud();
        return;
      }
      if (!game.town && /^Digit[123]$/.test(k)) {
        cancelGadget();
        FrostKits.draw(game, Number(k.slice(5)) - 1);
        return;
      }
      if (!game.town && (k === "F2" || k === "Tab")) {
        e.preventDefault();
        act(k === "Tab" ? "cycle" : "chase");
        return;
      }
      if (k==="KeyZ" && game.range && !e.altKey && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        if(!e.repeat)act("rwRide");
        return;
      }
      if (k === "KeyZ" && game.moot && !e.altKey && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        if (!e.repeat && !view.frozen) {
          cancelGadget();
          if(!view.flagAim?.wing)view.flagAim = FrostBattleflag.press(game, e.code, e.timeStamp);
        }
        return;
      }
      if (k==="KeyZ" && game.siege?.relief) {
        e.preventDefault();
        if (!e.repeat && !game.result) FrostRelief.rush(game);
        return;
      }
      if(k==="KeyZ"&&game.vigil){
        e.preventDefault();
        if(!e.repeat)act("eveUse");
        return;
      }
      if (k==="KeyZ" && game.caravan){
        e.preventDefault();
        if(!e.repeat)act("postUse");
        return;
      }
      if (k === "KeyZ" && game.town && !view.build) {
        e.preventDefault();
        return townTap(e, () => FrostPostroad.office.near(game) ? show("depot") : talk.press());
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
        return game.town ? townTap(e, () => act("pilot")) : act("signal");
      }
      const i = PC.defaults.slice(0, 6).indexOf(k);
      if (i >= 0) {
        e.preventDefault();
        cast(i, k, null, e.timeStamp);
      }
      keys.add(k);
      if (walk.includes(k)) {
        FrostMouseWalk.end(view);
        movement();
      }
    };
    window.onkeyup = (e) => {
      if (view?.sparring) return;
      if (view?.gallery) return;
      if(view?.lodge&&!conflict)return FrostLodgeUI.key(view,e,false);
      if (conflict || arrival) return;
      if (shiftTap?.code === e.code) {
        const { run } = shiftTap;
        shiftTap = null;
        if (game.town && !document.hidden && !e.altKey && !e.ctrlKey && !e.metaKey && !e.isComposing) run();
        return;
      }
      if(!screen&&game?.range?.scout&&FrostFalconry.key(game,view,e,act,false))return;
      FrostSightline.modifier(view, e);
      if (screen === "courier" && FrostCourierUI.key(courierPage,e,PC.action(pc,e.code),false)) return;
      if (piloting) return piloting.key(e,false);
      if(film)return;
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
      if(k==="Space"&&game.range?.angling)FrostShoals.release(game);
      if (view.flagAim?.code === e.code) {
        const aim = view.flagAim;
        view.flagAim = null;
        if (k!==(aim.wing?"KeyC":"KeyZ") || screen || view.build || document.hidden || e.altKey || e.ctrlKey || e.metaKey) return;
        const point = mouse ? view.point(mouse.x, mouse.y) : null;
        // Use the input clock for taps. A slow rendered frame can delay keyup dispatch.
        if (FrostBattleflag.aim(game, aim, e.timeStamp, point)){
          if(aim.wing) {
            if(!FrostBattleflag.lift(game,aim.show?aim.point:null,aim.wing))
              say("离旗太近或即将到时。按住 C 瞄准新落点。",1440);
          }else FrostBattleflag.cast(game, aim.show || pc.aim ? aim.point : null);
        }
        hud();
        return;
      }
      if (game.gadget?.aim?.source === e.code) {
        if (k !== "Digit4" || screen || view.build || conflict || document.hidden || e.altKey || e.ctrlKey || e.metaKey)
          cancelGadget();
        else {
          const point = mouse ? view.point(mouse.x, mouse.y) : null;
          FrostGadgets.release(game, e.code, pc.aim ? point : null, point);
        }
        hud();
      }
      if (k === "KeyL" && !screen && !view.build && charging === null) D.release(game);
      channel.lift(game, k);
      keys.delete(k);
      if (walk.includes(k)) movement();
    };
    window.onblur = () => {
      if(view?.lodge)FrostLodgeUI.blur(view);
      if (conflict) return;
      if (screen==="courier") FrostCourierUI.blur(courierPage);
      piloting?.blur();
      clearInput();
      if (screen === "controls") display();
      FrostSortiesUI.focus(game, el.content, false);
      if (!screen && !game.town && !game.result && !view.frozen && !FrostSortiesUI.continues(game)) show("menu");
      save();
    };
    window.addEventListener("focus", () => {
      if (!conflict) FrostSortiesUI.focus(game, el.content, true);
    });
    window.addEventListener("storage", (e) => {
      if (conflict || (e.key !== key && e.key !== null)) return;
      try {
        records.verify(localStorage);
      } catch (err) {
        if (err instanceof FrostRecords.Conflict) blockWriting(true);
      }
    });
    window.addEventListener("pagehide", () => {
      cancelGadget();
      save();
      owner?.release();
    });
    // A document restored from the back-forward cache has no writer lock.
    window.addEventListener("pageshow", e => {
      if (e.persisted) {
        conflict = true;
        location.reload();
      }
    });
    document.addEventListener("visibilitychange", () => {
      if (conflict) return;
      music?.sync(game, screen);
      if (document.hidden) {
        outsideSound?.(game, view, false, true);
        view?.sparring?.halt();
        if (view?.lodge) FrostLodgeUI.hush(view);
        stormSound?.hush();
        if (audio) FrostHuntAudio.hush(audio);
        if (screen==="courier") FrostCourierUI.blur(courierPage);
        piloting?.blur();
        clearInput();
        save();
      } else {
        last = performance.now();
        if (!arrival?.fresh && game.advance(Date.now(), true)) {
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
      const previous = view.uiScale;
      view.resize();
      if (screen === "lot" || screen === "design") FrostSiteboard.resize(game);
      if (mouse && previous !== view.uiScale) {
        mouse.x *= previous / view.uiScale;
        mouse.y *= previous / view.uiScale;
      }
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
    FrostAutoBattle.step(game);
    if (keys.has("KeyJ") || held) cast(0);
    const sim = step * FrostSchool.tempo(game);
    game.step(sim);
    FrostRhythm.tick(game,step,sim);
    return sim;
  }
  function inHitStop(dt) { FrostRhythm.tick(game,dt,0); }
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
    const preparing = !film && !piloting && !screen && view.needsBackdrop;
    const quiet = !!(screen || conflict || preparing || !transition.hidden || view.frozen || film || piloting);
    outsideSound?.(game, view, quiet);
    if (!stormSound && !quiet && game?.range?.spoor?.storm && audio && music && s.sound)
      stormSound = FrostStormAudio.create(audio, music.effects);
    stormSound?.step(game, view?.camera, quiet);
    if (preparing && transition.hidden) {
      // Give the browser a frame to display the destination before the
      // software renderer reads back the terrain. Combat waits for the view.
      const destination = game.town
        ? view.vantage
          ? views[view.vantage] + " · " + skies[view.mood]
          : view.build
            ? "城建规划"
            : "霜港城"
        : game.range ? "霜港旷野"
        : game.siege?.relief ? FrostWinter.title + " · " + FrostBastion.fronts[game.rank-1].name
        : game.gale ? FrostGale.title + " · " + FrostGale.boss
        : game.abbey ? FrostAbbey.title + " · " + game.abbey.q.name
        : game.raid ? FrostRaid.title+" · "+FrostBorough.address(game.raid.at) : game.prism ? FrostPrism.title+" · "+FrostPrism.tiers[game.rank-1] : game.boarding ? "沉锚号 · 甲板" : game.vigil ? FrostNightfall.nights[game.vigil.chapter].name : game.caravan ? FrostPostroad.districts[game.zone].name : game.delve
          ? FrostDelve.regions[game.zone][0]
          : game.trail
            ? T.regions[game.zone].name
            : zones[game.zone].name;
      FrostThreshold.show(transition, destination, game, view);
      requestAnimationFrame(frame);
      return;
    }
    const mustering = transition.hasAttribute("data-muster");
    if (mustering && view.garrison?.pending) {
      const until = performance.now() + 12;
      do {
        view.garrison.prepare();
      } while (view.garrison.pending && performance.now() < until);
      FrostThreshold.assembling(transition, view.garrison);
      requestAnimationFrame(frame);
      return;
    }
    const dt = preparing || mustering ? 0 : clamp((now - last) / 1000, 0, film ? 0.486 : 0.18);
    last = now;
    if (!arrival?.fresh) {
      game.designing = !!view.lodge || FrostSouth.designing(view.south, view.build);
      game.advance(Date.now());
    }
    if (view.sparring) {
      view.sparring.frame(dt);
      if (now - saved > 5000) { save(); saved = now; }
      requestAnimationFrame(frame);
      return;
    }
    if (view.gallery || view.lodge) {
      if (!view.gallery) FrostLodgeUI.draw(view, dt, !quiet && s.sound && audio, music?.effects);
      else if (view.lodge) FrostLodgeUI.hush(view);
      if(now-saved>5000){save();saved=now;}
      requestAnimationFrame(frame);
      return;
    }
    if (arrival) {
      arrival.draw(dt);
      if (!arrival.fresh && now - saved > 5000) {
        save();
        saved = now;
      }
      requestAnimationFrame(frame);
      return;
    }
    if(piloting) {
      piloting.draw(dt);
      if(now-saved>5000){save();saved=now;}
      requestAnimationFrame(frame);
      return;
    }
    if(film) {
      if(film.movie.draw(dt)) filmCommand("skip");
      if(now-saved>5000){save();saved=now}
      requestAnimationFrame(frame);
      return;
    }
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
    if (screen==="result" && !conflict && transition.hidden &&
        FrostSortiesUI.frame(game,el.content,dt)){
      nextSortie();
      requestAnimationFrame(frame);
      return;
    }
    let actionTime = dt;
    if (!screen && !view.build) {
      if (!FrostAutoBattle.current(game) && !FrostMouseWalk.step(view, dt) && view.chase && (game.move.x || game.move.z))
        syncMovement();
      if (game.art.held && game.art.aim) game.art.aim = drawPoint();
      if (view.flagAim && !FrostBattleflag.aim(game, view.flagAim, now,
          mouse ? view.point(mouse.x, mouse.y) : null)) view.flagAim = null;
      actionTime = FrostCadence.run(view, dt, combatStep, game.practice ? practiceSample : undefined, inHitStop);
      if (game.moot?.draft) show("mootDraft");
      if (game.result && view.aftermath >= 1.22) {
        if(game.result==="victory" && game.finale?.first){
          projection();
          requestAnimationFrame(frame);
          return;
        }
        tactics.director.release();
        show("result");
      }
    }
    if(!screen&&game.town&&!view.build)talk.tick();
    if(view.parley)talk.frame(dt);
    else if (!screen) {
      if (view.stroll) street.step(view, dt, keys, note);
      if (game.gadget?.aim) FrostGadgets.guide(game, mouse ? view.point(mouse.x, mouse.y) : null);
      FrostFX.regalia.warning(view, s.sound ? audio : null, music?.effects);
      const pilot = FrostAutoBattle.current(game);
      tactics.director.frame(view, pilot, pilot && FrostSortiesUI.tag(game,FrostAutoBattle.modes[pilot.options.mode].name));
      view.draw(actionTime);
      if (game.range?.scout) FrostFalconry.render(view);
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
      FrostRhythm.paint(game,$("#strokes"));
      if (!view.stroll && !view.south) labels();
      if (s.mini && !view.build) {
        const mini = $("#mini");
        // Leave the GPU time for the dungeon. On a costly world frame
        // halve the inset paint rate, still presenting a strike at once.
        const busy = dt > 0.024 || performance.now() - now > 12;
        if (insetFrame(now, Expedition.due(mini, s), busy)) Expedition(mini, s, true, null, view.feedback);
      }
      if (now - hudTime > 80) {
        hud();
        hudTime = now;
      } else if (!game.town && !game.range?.scout && !game.practice && pc.focus) {
        // A precision guard is shorter than two general HUD intervals.
        // Read the real sweep each painted frame, including hit-stop.
        const mark=PC.marked(game,pc);
        FrostCounterplay.update(game,mark,mark?null:game.enemies.find(e=>e.kind===2),$("#beat"),cursorPoint,hot);
      }
    } else if(screen==="packtrain" && now-atlasTime>260){
      FrostPacktrainUI.tick(game,freight,{title,btn});
      atlasTime=now;
    } else if(screen==="roamTent"){
      FrostCampingUI.draw(game,roamPage,dt);
    } else if(screen==="windpost" && now-atlasTime>310){
      FrostWindpostUI.update(game);
      atlasTime=now;
    } else if (screen === "moot" && mootPage.page===2 && now-atlasTime>310) {
      FrostMootUI.refresh(game,mootPage);
      atlasTime=now;
    } else if (screen === "courier") {
      FrostCourierUI.refresh(courierPage,dt);
    } else if (screen === "footrace") {
      FrostFootraceUI.refresh(racePage, dt);
    } else if(screen==="tactics" && tactics.test) {
      if(FrostRehearsalUI.progress(game,tactics,el.content)){
        display();
        el.content.querySelector('[data-act="abAim:0"], [data-act="abBack"]')?.focus({preventScroll:true});
      }
    } else if (screen === "menu" && now - hudTime > 125) {
      FrostInterlude.frame(s);
      hudTime = now;
    } else if (screen === "camp" && camp.tab === 4) {
      FrostStorybook.frame(now, view.feedback, partyHit);
    } else if (screen === "camp" && camp.tab === 2 && camp.book && now - atlasTime > 220) {
      FrostRoadbook.frame(game, camp);
      atlasTime = now;
    } else if (screen === "quarry" && bounties.tab === 0 && now - atlasTime > 30) {
      FrostBounties.frame(bounties, now, view.feedback);
      atlasTime = now;
    } else if (screen === "pennants") {
      FrostPennantsUI.frame(game, view.feedback, partyHit);
    } else if (screen === "party") {
      const stage = $("#partyStage");
      if (partyFrame(now, Expedition.due(stage, s))) Expedition(stage, s, false, partyHit, view.feedback);
    }
    if (!transition.hidden) {
      if (mustering) {
        delete transition.dataset.muster;
        el.hud.inert = false;
      }
      transition.hidden = true;
      if (game.moot) FrostMootUI.hud(game, view, $("#mootOrders"), hot);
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
    arrival?.drop();
    arrival = null;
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
  const decode = FrostThreshold.progress($("#loading"));
  let partyReady;
  function missingArt() {
    owner?.release();
    failure("场景资源未能载入。请检查游戏文件是否完整。");
  }
  try {
    const harbor = Art.ready(decode.town);
    // Observe both rejections now. An occupied save or a failed WebGL
    // context can return before this game gets a chance to use the road.
    partyReady = Expedition.ready(decode.road, harbor).then(
      () => true,
      (err) => {
        console.error(err);
        return false;
      },
    );
    await harbor;
  } catch (err) {
    console.error(err);
    return missingArt();
  }
  try {
    let locks;
    try { locks = navigator.locks; } catch {}
    owner = await FrostRecords.claim(locks, key);
    if (!owner.allowed) {
      blockWriting(false);
      return;
    }
    // Leave the progress count visible until the last sheet is ready.
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const now = Date.now();
    const recovery = new URLSearchParams(location.search).get("recovery") === "port";
    let firstVisit = false;
    try {
      const raw = records.read(localStorage);
      firstVisit = !showcase && !recovery && raw === null;
      try {
        s = raw === null ? newCampaign(now) : Frost.load(raw, now);
      } catch {
        corrupt = true;
        s = newCampaign(now);
      }
    } catch {
      storageError = true;
      s = newCampaign(now);
    }
    records.prepare(s, now);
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
    view.bodySound = (plan, x, z) => {
      if (screen || !s.sound || !music) return;
      const dx = x - game.h.x, dz = z - game.h.z;
      const m = view.camera.matrixWorld.elements;
      music.impact({
        angle: plan.push, material: ["wood", "plate", "crystal"][plan.zone],
        force: plan.force * 0.89, bump: true, heavy: true, boss: true,
      }, (m[0] * dx + m[2] * dz) / 5.88, Math.hypot(dx, dz));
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
    // Do not bind any controls or commit this profile until all assets
    // have been verified. The town can initialize alongside the troupe.
    const [loaded] = await Promise.all([partyReady, view.primeHarbor()]);
    if (!loaded) return missingArt();
    decode.complete();
    talk=FrostConversation.create(view,{
      say,clear:clearInput,save,paid:chime,tone:()=>note(375,217,.071,"triangle",.067),
      enter(){
        screen="parley";
        el.hud.inert=$("#buildHud").inert=$("#strollHud").inert=true;
        last=performance.now();
        music?.sync(game,"");
      },
      exit(){close();},
      go(target,origin,i){
        if(view.build&&target!=="civic")buildMode(false);
        if(target==="civic"){
          guild.tab=origin;guild.neighbor=i;
          show(target);
        }else show(target,origin);
      }
    });
    initHUD();
    controls();
    if (!firstVisit && !corrupt && !storageError && view.liveArrival)
      game.advance(Date.now());
    if (showcase) tour();
    hud();
    labels();
    if (firstVisit && !corrupt && !storageError) enterPier(true);
    if (!arrival) view.draw(0);
    $("#loading").hidden = true;
    if (corrupt) {
      show("backups");
    } else if (storageError) {
      say("本机存储不可用 · 离开前请在存档管理中导出进度", 7200);
    } else if (recovery) {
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
    owner?.release();
    failure("无法启动场景。请使用支持 WebGL 2 的浏览器并开启硬件加速。");
  }
})();
