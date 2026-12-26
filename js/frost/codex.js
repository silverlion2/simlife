"use strict";
// The field guide renders the same articulated meshes as a live encounter.
// Its samples are isolated from World and never grant kills or drops.
const FrostCodex = (() => {
  const I = FrostImpact,
    T = FrostTrail;
  const guards = [
    ["荆棘横斩", "赤弧浮起时绕向圆盾背面。斧刃只会劈中面前的目标。"],
    ["铸炉挥斩", "当炉栅亮起，退到赤弧外。重击累积破防值，能截断挥刀。"],
    ["霜剑突刺", "看准迎面亮起的红弧，侧移至盾侧，再回身连击。"],
  ];
  const lore = [
    [
      "林卫以枯枝代替双角。折断的角每逢新月就会再生。",
      "面具下没有喉咙。喙间的低语来自松枝里被困的风。",
      "他扼守渡口的誓言，比岸边最古老的橡树还要久。",
      "猎王曾替船队敲钟，如今只在追猎时拨动钟舌。",
    ],
    [
      "两根铜管一直通向心口的炉火。它从不知疲倦。",
      "祭师把第一团炉火藏在掌中，让飞轮永远旋转。",
      "他的盔甲由熔毁的船锚铸成，炉心至今滚烫。",
      "监工攥着陨铁钟锤。最后一条锚链仍缠在他左腕上。",
    ],
    [
      "守卫肩头的蓝冰里，还能看见王庭坍塌前的星空。",
      "法书上只有一行字。那是冰封当夜的潮汐时刻。",
      "霜王从未戴上王冠。冰晶从他的额骨中穿了出来。",
      "他以冰羽笔划掉了航海日志上所有的黎明。",
    ],
    ["潮水退去时，海堤下方的鳞片像另一片海。"],
    ["船钟最后一声余响，困在司辰者背后的金轮之间。"],
    [
      "潮水一涨，斜走的六只脚能在湿石头上刻出一道道白线。",
      "先听见壳里打雷，才看见它上岸。老炮手说，那是沉船的火药受了潮。",
      "那艘船沉了足足七十年。夜里，艉楼的灯还是会一盏一盏亮起来。",
    ],
  ];
  const boss = [
    ["棘冠震地", "遇横扫可退至斧外，或绕背后反击。每两次施法沿正面掀起四道震波。"],
    ["六柱熔火", "重锤举起时侧移，落空后趁隙反打。外围六座熔井之间可避火。"],
    ["冰环弹幕", "剑尖压低时防直刺，侧移或架反。每轮十枚霜弹，每三轮封锁内环。"],
    ["覆潮三式", "横移避开吐息，等俯冲锁定再走出红圈。迎着浪墙疾步即可穿过。"],
    ["停摆与日蚀", "生命降至 67% 和 32% 时先击碎钟摆。日蚀时进圆心，随后躲开余震。"],
  ];
  const elites = [
    "数道地裂沿施法方向依次引爆，向侧面移动。",
    "向你射出五发扇形弹幕，稍退一步再从间隙穿过。",
    "每次引爆火印都会回复 6% 生命，优先击杀。",
  ];
  const shore = [
    ["断桩钳", "看准举钳方向架挡。蓄力武技可引它离开城门，趁机让炮台追击。"],
    ["雷螺炮", "它偏爱在城墙外停下轰击。赶到紫圈里，面向炮螺完美架反，替闸门挡下炮弹。"],
    ["沉船齐射", "船炮会同时轰击多座闸门。破防可截断齐射和撞城，架反可暂时把它引向自己。"],
  ];
  const entries = [
    [
      "甲板下有段铜管一直在响。水手敲了两下，它也回了两下。第三下，锯鳍划开了舱门。",
      "它张开下颌、背鳍竖起时会沿长条扑咬。横向移动，等它扑空再回身重击。",
    ],
    [
      "潮水带走了螺壳。它在船底找到一只空药桶，上面留着一条没烧完的引线。",
      "它抬起大螯时会锁定落点。赶在引线燃尽前使它失衡，或在炮弹落地时架反。",
    ],
    [
      "腕上的铁链来自失事的鹿铃号。每收一环，旧船钟就跟着响一声。",
      "铁锚沿地面标出的直线扫出。挨中会被拖向腕根。打破韧性可以剪断这一击。",
    ],
    [
      "货船消失三个月后，海峡又传回它的礼炮声。那时炮身早已长满藤壶。",
      "螺旋腕会转动炮口，向成排的落点开火。沿垂直于炮列的方向闪避，抢火药可先削甲。",
    ],
    [
      "人们曾把退潮时的钟声当成灯塔的回音。直到有一天，所有钟楼都已停摆，深处仍有钟在响。",
      "击断双腕后，抓住心钟破防的时间进攻。疾步穿过钟波，大浪来时进入青色通道。",
    ],
  ];
  const guide = FrostTacticsUI;
  const state = () => ({ zone: 0, role: 0, elite: 1, dents: 0, port: 0, ...FrostTactics.state() });
  function details(s) {
    const zone = s.zone,
      role = s.role,
      kind =
        zone === FrostBastion.zone ? role : zone > 2 || role === 2 || role === 3 ? 2 : role === 1 ? 1 : 0;
    if (zone === FrostWreck.zone) {
      const foe = FrostWreck.profile(role, s.port);
      const region = Frost.zones[zone];
      return {
        zone,
        region,
        foe,
        name: FrostWreck.names[role],
        area: FrostConvoy.routes[s.port].name,
        technique: [role === 4 ? "回钟潮 · 浪刃横断" : FrostWreck.castNames[role], entries[role][1]],
        role,
        beast: null,
      };
    }
    const beast = role === 5 ? FrostWild.beasts[zone] : null;
    const foe = {
      zone,
      carapace: zone === FrostBastion.zone,
      kind,
      creature: beast ? zone + 1 : 0,
      vault: role === 3,
      elite: role === 4 ? s.elite : 0,
    };
    const region = Frost.zones[zone];
    const name = foe.carapace
      ? FrostBastion.units[kind]
      : beast
        ? beast.name
        : zone > 2
          ? region.boss
          : I.zones[zone][role === 4 ? 0 : role];
    const area = role >= 3 && role !== 5 ? T.regions[zone].name : region.name;
    const technique = foe.carapace
      ? shore[kind]
      : beast
        ? [beast.skill, beast.tactic]
        : role === 4
          ? [T.affixes[s.elite - 1], elites[s.elite - 1]]
          : foe.vault
            ? T.specials[zone]
            : kind === 2
              ? boss[zone]
              : kind === 1
                ? ["引导法弹", "锁定方向后蓄力约 0.4 秒。横移避开法弹，或用霜旋冻结施法者。"]
                : guards[zone];
    return { zone, region, foe, name, area, technique, role, beast };
  }
  function resistances(zone, foe, dents = 0) {
    return FrostArsenal.schools
      .map((name, i) => {
        const n = FrostArsenal.resistance(zone, { ...foe, dents }, i);
        return `<span>${name} <b class="${n > 0 ? "resistant" : n < 0 ? "vulnerable" : ""}">${n}%</b></span>`;
      })
      .join("");
  }
  function whale(g, view, { btn, title, detailTools }) {
    const region=FrostCanto.place,foe={kind:2, zone:FrostCanto.zone, whale:true};
    const nav=guide.tabs({zone:foe.zone},btn);
    const enter=g.finale||g.s.saga.ending;
    title("远征手记　·　北海来客",
      `<div class="tabs codex-zones">${nav}</div>
      <div class="display-case codex" style="--glint:${region.color}">
        <section class="showpiece">${detailTools}
          <canvas id="blueprint" width="1152" height="996" tabindex="0" aria-label="负灯巨鲸的立体模型，拖动或用方向键旋转"></canvas>
          <div class="rotate"><button data-act="spin:-1" aria-label="向左观察">↶</button><span>拖动环视　·　点按放大查看细节</span><button data-act="spin:1" aria-label="向右观察">↷</button></div>
        </section>
        <section class="entry">
          <small>极光灯台　 /　解缚 ${g.clears(foe.zone)} 次</small><h2>负灯巨鲸</h2>
          <p class="folklore">灯塔还没建起时，船队就靠它胸前的光找回家的路。老船长记得，那时鲸的身上还没有这些铜箍。</p>
          <h3>缚鳍锁　·　断翼钉　·　噤声轮</h3>
          <p>击碎灯台上的三座绞盘。避开涌潮，诱使弩箭与雷击打中金属锁，露出裂隙。</p>
          <div class="resist-strip"><small>锁甲抗性</small>${resistances(foe.zone,foe)}</div>
          <small>在码头迎接船队后，从手记的「雾尽长歌」起航。</small>
          <div class="pair">${btn("replay:0","回游")}${btn("replay:1","解缚")}${btn("leafTips","破锁诀窍","primary",!enter)}</div>
        </section>
      </div>`,true);
    view.preview(document.querySelector("#blueprint"),{foe});
  }
  function panel(g, view, s, { btn, title, detailTools }) {
    s.dents = 0;
    if (s.zone === FrostNightfall.zone && !s.page) FrostTactics.open(s, "night", 2);
    if (s.page) return guide.show(view, s, {btn, title, detailTools, resistances, injury});
    if (s.zone===FrostCanto.zone) return whale(g, view, { btn, title, detailTools });
    const { zone, region, foe, name, area, technique, role, beast } = details(s);
    const boss = foe.kind === 2;
    const atSea = zone === FrostWreck.zone;
    const types = atSea
      ? ["夜鳗", "寄居虾", "拖锚腕", "臼炮腕", "巨魇"]
      : foe.carapace
        ? FrostBastion.units
        : ["近卫", "术士", "首领", "守库人", "精英", "异兽"];
    const nav = guide.tabs(s, btn);
    const roles =
      zone > 2 && !foe.carapace && !atSea
        ? ""
        : `<div class="tabs codex-roles">${types.map((k, i) => btn("role:" + i, k, role === i ? "active" : "")).join("")}</div>`;
    const suffix = foe.elite ? " · " + T.affixes[foe.elite - 1] : "";
    const elite = atSea
      ? `<div class="tabs co-shores">${FrostConvoy.routes.map((r, i) => btn("water:" + i, r.name, s.port === i ? "active" : "")).join("")}</div>`
      : foe.elite
        ? `<div class="tabs codex-elite">${T.affixes.map((k, i) => btn("affix:" + (i + 1), k, i + 1 === s.elite ? "active" : "")).join("")}</div>`
        : "";
    const mastery = atSea
      ? boss
        ? "心钟 · 获救 " + g.clears(zone) + " 航"
        : role % 2
          ? "远程 · 抛射"
          : role === 2
            ? "铁锚 · 拖拽"
            : "近战 · 突袭"
      : beast
        ? beast.trait
        : foe.vault
          ? T.regions[zone].heirloom
          : boss
            ? g.clears(zone) + " 次征服"
            : foe.kind
              ? foe.carapace
                ? "远程 · 抛射"
                : "远程 · 直线"
              : "近战 · 扇形";
    const plot = atSea
      ? entries[role][0]
      : beast
        ? beast.lore
        : lore[zone][foe.carapace ? role : zone > 2 || role === 4 ? 0 : role];
    const defenses = resistances(zone, foe);
    title(
      "远征手记　·　敌人图鉴",
      `<div class="tabs codex-zones">${nav}</div>
     <div class="display-case codex" style="--glint:${region.color}">
       <section class="showpiece">${detailTools}<canvas id="blueprint" width="958" height="918" tabindex="0" aria-label="${name}的立体模型，拖动或用方向键旋转"></canvas>
         <div class="rotate"><button data-act="spin:-1" aria-label="向左观察">↶</button><span>拖动环视　·　点按放大查看细节</span><button data-act="spin:1" aria-label="向右观察">↷</button></div>
       </section>
       <section class="entry">${roles}${elite}
       <small>${area}　 /　${mastery}</small><h2>${name}${suffix}</h2>
       <p class="folklore">${plot}</p>
       <h3>${technique[0]}${zone < 3 && role === 2 ? btn("tactic:crown", "机关拆招", "lesson-open") : ""}</h3>
       <p>${technique[1]}</p>
       <div class="resist-strip" title="基础抗性，负值是弱点。玩家的元素穿透会进一步降低火、冰和雷抗。"><small>抗性</small>${defenses}</div>
       <div class="weakness"><b>韧性　${I.limit(foe)}</b>　 <span>破防后承伤 +23%　·　${boss ? "1.66" : "1.25"} 秒</span></div>
       <small>${foe.vault ? "连续重击，在施法期间击破韧性可以打断守库绝技。" : boss ? "首领不会被击退。抓住破防时机，配合完美闪避后的反击。" : "第三击更易破防，能令敌人短暂失衡。"} 每卸下一片甲，物抗 −3、元素抗性各 −1，最多三片。</small>
       <div class="pair">${btn("replay:0", "演示攻击") + btn("replay:1", "演示受击", "primary") + btn("replay:2", "碎甲 0/3")}</div>
       </section>
     </div>`,
      true,
    );
    view.preview(
      document.querySelector("#blueprint"),
      zone === 3 ? "dragon" : zone === 4 ? "keeper" : { foe },
    );
  }
  function injury(t, boss) {
    const base={age:t*1.39, breach:0, reaction:null};
    const v = t < 0.44 ? (t - 0.1) / 0.286 : (t - 0.47) / 0.364;
    if (v >= 0 && v <= 1) {
      const sign = t < 0.44 ? 1 : -1;
      base.reaction = {
        life: 1 - v,
        span: 1,
        hit: {
          school: 0,
          side: 0.679 * sign,
          forward: -0.79,
          yaw: sign,
          force: sign > 0 ? 0.886 : 1.512,
        },
      };
    }
    if (t >= 0.47) {
      base.breach = Math.max(0, 0.95 - t) * 2.21;
      if (!boss) base.staggered = Math.max(0, 0.51 - (t - 0.47) * 1.32);
    }
    return base;
  }
  function replay(view, s, impact) {
    if (s.page) return view.inspection?.lesson?.replay(impact);
    if(s.zone===FrostCanto.zone)
      return view.inspection?.replay(t=>({
        turning:t,bank:Math.sin(t*Math.PI*2),
        strain:impact ? Math.sin(t*Math.PI) : 0,
        release:impact ? [0,1,2].map(i=>Frost.clamp(4*t-i,0,1)) : null,
      }),3.5);
    const { zone, foe } = details(s);
    const boss = foe.kind === 2;
    if (impact === 2) {
      s.dents = (s.dents + 1) % 4;
      document.querySelector('.codex [data-act="replay:2"]').textContent =
        s.dents === 3 ? "重装 3/3" : `碎甲 ${s.dents}/3`;
      document.querySelector(".codex .resist-strip").innerHTML =
        "<small>抗性</small>" + resistances(zone, foe, s.dents);
      view.inspection?.study({
        hp: 1,
        max: 1,
        x: 0,
        z: 0,
        walk: 0,
        swing: 0,
        stun: 0,
        flash: 0,
        dash: 0,
        dents: s.dents,
        firstBreak: -1,
      });
      return;
    }
    view.inspection?.replay(
      (t) => {
        const base = {
          hp: 1,
          max: 1,
          x: 0,
          z: 0,
          walk: 0,
          swing: 0,
          dash: 0,
          flash: 0,
          stun: 0,
          dents: s.dents,
          firstBreak: -1,
        };
        if (foe.creature && !impact) return { ...base, ...FrostWild.demo(foe.creature, t / 0.966) };
        if (impact) Object.assign(base, injury(t, boss));
        else {
          if (t < 0.438) {
            const k = 1 - t / 0.438;
            if (foe.deep != null) base.cast = { id: foe.deep, t: k, max: 1, length: 4.617 };
            else if (foe.carapace) base.aim = { kind: boss ? 3 : foe.kind, t: k, max: 1 };
            else if (zone > 2) base.intent = { shape: zone === 3 ? "fan" : "hands", t: k, max: 1 };
            else if (foe.vault) {
              base.castTime = k;
              base.castLength = 1;
            } else base.wind = { t: k, max: 1 };
          } else if (foe.deep != null && t < 0.834) {
            base.swing = (0.473 * (0.834 - t)) / 0.396;
            base.fired = { id: foe.deep, length: 4.617 };
          } else if (t < 0.834) base.swing = ((boss || foe.carapace ? 0.53 : 0.32) * (0.834 - t)) / 0.396;
        }
        return base;
      },
      impact ? 1.39 : 1.58,
    );
  }
  return { state, panel, replay, focus:FrostTactics.focus, region:FrostTactics.region, command:guide.command, key:guide.key };
})();
