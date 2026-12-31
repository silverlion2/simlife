"use strict";
// A rolled item is the authority for its own shape, finish, inscriptions
// and stones. All derived effects are rebuilt from the worn items. The same
// functions power combat, inspection, item comparison and the smith's quotes.
const FrostArsenal = (() => {
  const enemyArmor = typeof module !== "undefined" ? require("./armor") : FrostArmor;
  const fletching = typeof module !== "undefined" ? require("./fletching") : FrostFletching;
  const edging = typeof module !== "undefined" ? require("./edging") : FrostEdging;
  const lining = typeof module !== "undefined" ? require("./lining") : FrostLining;
  const spring = typeof module !== "undefined" ? require("./mainspring") : FrostMainspring;
  const saddlery = typeof module !== "undefined" ? require("./saddlery") : FrostSaddlery;
  const traction = typeof module !== "undefined" ? require("./traction") : FrostTraction;
  const conditions = typeof module !== "undefined" ? require("./conditions") : FrostConditions;
  const clamp = (n, l, h) => Math.max(l, Math.min(h, n));
  const ok = (x, max = 999999999) => Number.isInteger(x) && x >= 0 && x <= max;
  const slots = [
    "武器",
    "胸甲",
    "戒指",
    "战靴",
    "头盔",
    "肩甲",
    "护手",
    "腰带",
    "披风",
    "副手",
    "项链",
    "胫甲",
  ];
  const names = [
    ["长剑", "战斧", "重锤", "长弓", "星杖", "战戟", "双刃"],
    ["骑士胸甲", "狮纹重铠", "巡林锁甲"],
    ["嵌石戒", "三环戒", "鹰首戒"],
    ["尖头靴", "钢趾靴", "飞翼靴"],
    ["缨盔", "翼盔", "角盔"],
    ["弧肩", "狼首肩铠", "羽翼肩铠"],
    ["板甲手套", "钩刃护手", "锁链护手"],
    ["狮扣腰带", "药剂腰带", "远行腰带"],
    ["战旗披风", "双尾披风", "鸦羽披风"],
    ["鸢盾", "日轮盾", "塔盾"],
    ["北星坠", "新月坠", "十字坠"],
    ["银边胫甲", "兽牙胫甲", "飞羽胫甲"],
  ];
  // Each garment keeps its finish even while packed or moved between
  // loadouts. Saved profiles from before the atelier use the first entry.
  const finishes = [
    ["原锻", "缎磨钢面，保留浅色刻花。"],
    ["镜磨", "精磨高光，倒影随动作掠过甲片。"],
    ["锤纹", "错落的锤窝打散反光，凹处留有氧化色。"],
    ["发黑", "乌蓝保护层，凸棱和擦痕透出金属底色。"],
    ["叠锻", "交叠的明暗钢层形成起伏的水波纹。"],
  ];
  const weaves = [
    ["原织", "传统织锦，绣边带有细小金属丝。"],
    ["缎面", "细密亮缎，光带会随褶皱移动。"],
    ["粗呢", "粗纺短绒，暗部柔和，反光分散。"],
    ["烟染", "烟熏深色织物，保留绣边的金线。"],
    ["斜纹", "在底色上织入交替斜纹。"],
  ];
  const surface = (slot) => (slot === 8 ? weaves : finishes);
  const dyes = [
    ["原色", 0x687d95, 0xc7ac79, 0xadcfff, 0x921a2a],
    ["冬海", 0x245473, 0xc6e1ea, 0x73ffff, 0x0c5069],
    ["赤铜", 0x79301f, 0xffb65c, 0xff6723, 0x9e2317],
    ["曜金", 0x282632, 0xffcf72, 0xffbf54, 0x211720],
    ["白银", 0xc4c4bf, 0xede6cc, 0xfff1a0, 0xc9bda9],
    ["松影", 0x205044, 0xb7b684, 0x69ff93, 0x18543f],
    ["紫晶", 0x503768, 0xd9a8ff, 0xde70ff, 0x512568],
    ["玫瑰", 0x812b4b, 0xf8cea9, 0xff6996, 0x781833],
  ];
  const weapons = [
    { name: "长剑", damage: 1, delay: 1, force: 1, detail: "轻捷连斩，利于高频触发命中效果" },
    {
      name: "战斧",
      damage: 1.116,
      delay: 1.139,
      force: 1.13,
      detail: "斩击伤害 ×1.116，暴击伤害 +22%，间隔 ×1.139",
    },
    {
      name: "重锤",
      damage: 1.341,
      delay: 1.393,
      force: 1.62,
      detail: "斩击伤害 ×1.341，破防力 +62%，间隔 ×1.393",
    },
    {
      name: "长弓",
      damage: 1.04,
      delay: 1.13,
      force: 0.874,
      detail: "射程 12.6 米，第三箭可穿透三名敌人，身法强化箭矢。",
    },
    {
      name: "星杖",
      damage: 0.994,
      delay: 1.204,
      force: 0.931,
      detail: "追踪 10.45 米内的目标，第三发引爆星雷，受意志和雷伤加成。",
    },
    {
      name: "战戟",
      damage: 1.061,
      delay: 1.243,
      force: 1.24,
      detail: "长柄 · 锁定 4.13 米。2.81 米以外用戟尖命中，伤害再加 22%，破防力再加 50%。",
    },
    {
      name: "双刃",
      damage: 0.793,
      delay: 0.802,
      force: 0.77,
      detail: "左右交替 · 锁定 2.35 米。第三击分两次命中，身法每点提供 0.1% 额外暴击率。",
    },
  ];
  const relics = [
    "近战吸血 5%",
    "受创减伤 12%",
    "魔力回复 +4/秒",
    "疾步冷却减半",
    "战技冷却缩短 8%",
    "破防力 +22%",
    "攻速 +9%",
    "血瓶多恢复 15% 生命",
    "全抗性 +8%",
    "格挡率 +9%",
    "元素穿透 +10%",
    "护甲 +36",
  ];
  const attributes = [
    ["力量", "攻击 +1，物理伤害 +0.5%"],
    ["身法", "暴击率 +0.5%，攻速 +0.4%"],
    ["体魄", "生命 +8，护甲 +2"],
    ["意志", "法术伤害 +1%，每秒回魔 +0.2"],
  ];
  const statNames = [
    "攻击",
    "生命",
    "暴击",
    "移速",
    "护甲",
    "物理伤害",
    "攻速",
    "生命",
    "全抗性",
    "格挡",
    "法术伤害",
    "护甲",
  ];
  const scale = [1, 6, 0.45, 0.22, 1, 0.26, 0.25, 2, 0.213, 0.318, 0.36, 1.5];
  const value = (slot, n) => Math.round(scale[slot] * n * 10) / 10;
  const statText = (slot, n) =>
    statNames[slot] + " +" + value(slot, n) + ([0, 1, 4, 7, 11].includes(slot) ? "" : "%");
  // Convert to the primary stat's units before rounding. A belt and a
  // chest both grant life but one point on each is worth 2 and 6 HP.
  const sharedBonus = (g) =>
    g.bonus && statNames[g.slot] === statNames[g.attr] ? g.bonus * (scale[g.attr] / scale[g.slot]) : 0;
  // The twelve die marks on a weapon use the same alloy progression
  // in the armourer's ledger and on the actual striking face.
  const alloys = [0xd89a5e, 0xbadae8, 0xf6c457, 0xffeacc];
  // Affixes are stored as type + rank + integer percentile. Storing the roll
  // (instead of raw arithmetic results) keeps caps and previews reproducible.
  const edge = [0, 2, 5, 6, 10],
    shell = [1, 3, 4, 5, 7, 8, 9, 11],
    focus = [2, 4, 6, 7, 8, 10],
    any = slots.map((_, i) => i);
  /** @type {Array<[string,string,string,number,number[],string?]>} */
  const rows = [
    ["flat", "锐利", "攻击", 4, edge, ""],
    ["vital", "坚韧", "生命", 23, shell, ""],
    ["crit", "瞄准", "暴击率", 3, edge],
    ["fury", "嗜战", "暴击伤害", 14, edge],
    ["haste", "急袭", "攻速", 5, edge],
    ["tempo", "回响", "战技冷却缩短", 4, focus],
    ["leech", "血誓", "近战吸血", 2, edge],
    ["regen", "春泉", "每秒恢复生命", 2, shell, ""],
    ["mana", "澄澈", "每秒恢复魔力", 2, focus, ""],
    ["drain", "汲取", "普攻回魔", 2, edge, ""],
    ["force", "崩裂", "破防力", 13, edge],
    ["steel", "劈山", "物理伤害", 7, edge],
    ["fire", "余烬", "火焰伤害", 11, focus],
    ["ice", "雪脉", "寒冰伤害", 11, focus],
    ["storm", "闪弧", "雷霆伤害", 11, focus],
    ["pierce", "穿透", "元素穿透", 6, focus],
    ["armor", "磐石", "护甲", 18, shell, ""],
    ["block", "铁壁", "格挡率", 4, [1, 4, 5, 9, 11]],
    ["resFire", "避火", "火焰抗性", 13, shell],
    ["resIce", "御寒", "寒冰抗性", 13, shell],
    ["resStorm", "绝缘", "雷霆抗性", 13, shell],
    ["resist", "棱镜", "全抗性", 5, [2, 4, 8, 9, 10]],
    ["giant", "猎王", "首领与精英伤害", 8, edge],
    ["finish", "追猎", "斩杀伤害", 16, edge],
    ["luck", "寻宝", "稀有掉落加成", 12, any],
    ["wealth", "丰收", "击杀金币", 18, any],
    ["dash", "灵巧", "疾步冷却缩短", 6, [3, 7, 8, 11]],
    ["freeze", "永冬", "冻结时间", 11, focus],
    ["thorns", "荆棘", "反射近战伤害", 28, shell],
    ["combo", "碎石", "第三击伤害", 16, edge],
    ["wind", "疾风", "移速", 4, [3, 4, 7, 8, 11]],
    ["magic", "贤者", "法术伤害", 6, focus],
    ["potion", "复苏", "药剂额外恢复", 6, [1, 3, 7, 11]],
    ["expose", "摧城", "破防目标伤害", 9, any],
  ];
  const table = rows.map(([key, name, label, strength, allowed, unit = "%"], id) => ({
    key,
    name,
    label,
    strength,
    allowed,
    unit,
    id,
  }));
  /** @type {Array<[string,string,string,number,string]>} */
  const stones = [
    ["烬", "火焰伤害 +7%", "fire", 7, "#ff9954"],
    ["霜", "寒冰伤害 +7%", "ice", 7, "#82e1ff"],
    ["雷", "雷霆伤害 +7%", "storm", 7, "#ddabff"],
    ["刃", "物理伤害 +4%", "steel", 4, "#f8dda5"],
    ["铁", "护甲 +9", "armor", 9, "#c1cee4"],
    ["泉", "每秒回魔 +1", "mana", 1, "#81edc1"],
  ];
  const words = [
    { name: "燎原", code: [3, 0], bonus: { fire: 16 }, effect: "烈焰强化 16%，第三击点燃目标 3 秒" },
    { name: "寒潮", code: [5, 1], bonus: { ice: 16, freeze: 25 }, effect: "寒冰伤害 +16%，冻结时间 +25%" },
    { name: "鸣雷", code: [2, 3], bonus: { storm: 16, haste: 9 }, effect: "雷霆伤害 +16%，攻速 +9%" },
    { name: "返锋", code: [4, 3], bonus: { thorns: 55, block: 6 }, effect: "反射近战伤害 +55%，格挡率 +6%" },
    {
      name: "霜火",
      code: [1, 0, 5],
      bonus: { pierce: 13 },
      effect: "元素穿透 +13%，天陨命中冻结敌人额外增伤 45%",
    },
    {
      name: "风暴眼",
      code: [2, 5, 2],
      bonus: { tempo: 12 },
      effect: "战技冷却缩短 12%，雷链多跳 2 次，传导衰减减半",
    },
    { name: "海卫", code: [4, 5, 4], bonus: { resist: 15 }, effect: "全抗性 +15%，格挡成功恢复 5% 最大生命" },
    {
      name: "断城",
      code: [3, 4, 0],
      bonus: { force: 32, expose: 24 },
      effect: "破防力 +32%，对破防目标增伤 24%",
    },
  ];
  const sets = [
    null,
    {
      name: "棘林守誓",
      motif: "M11 28Q6 21 12 12Q17 5 25 4Q25 16 16 20L10 21M9 26L20 10M8 20L4 18M7 15L5 10M13 9L10 5M17 24L23 23M22 19L28 16",
      color: "#99df93",
      powers: [
        ["护甲 +35，反射近战伤害 +35%", { armor: 35, thorns: 35 }],
        ["生命 +90，格挡率 +10%", { vital: 90, block: 10 }],
        ["格挡时恢复 5% 最大生命，反射伤害 +80%", { thorns: 80 }],
      ],
    },
    {
      name: "赤炉誓火",
      motif: "M16 28Q1 23 9 10L12 15Q17 10 15 3Q22 8 21 16L25 12Q31 23 16 28ZM16 27Q11 25 15 20L17 16L20 22Q21 25 16 27Z",
      color: "#ff946a",
      powers: [
        ["物理伤害 +10%，火焰伤害 +18%", { steel: 10, fire: 18 }],
        ["近战吸血 +4%，第三击点燃目标 3 秒", { leech: 4 }],
        ["第三击伤害 +55%，天陨点燃目标 3 秒", { combo: 55 }],
      ],
    },
    {
      name: "霜庭残卷",
      motif: "M16 2V30M4 9L28 23M4 23L28 9M12 5L16 9L20 5M12 27L16 23L20 27M4 14L10 13L9 7M28 14L22 13L23 7M4 18L10 19L9 25M28 18L22 19L23 25",
      color: "#8ce7ff",
      powers: [
        ["寒冰伤害 +20%，雷霆伤害 +20%", { ice: 20, storm: 20 }],
        ["战技冷却缩短 12%，冻结时间 +33%", { tempo: 12, freeze: 33 }],
        ["元素穿透 +20%，对冻结目标增伤 40%", { pierce: 20 }],
      ],
    },
    {
      name: "远海之星",
      motif: "M16 2L19 12L29 16L19 19L16 30L13 19L3 16L13 12ZM6 6L12 9M26 6L20 9M6 26L12 23M26 26L20 23M16 12L19 16L16 19L13 16Z",
      color: "#d3b0ff",
      powers: [
        ["首领与精英伤害 +15%", { giant: 15 }],
        ["全抗性 +12%，破防力 +25%", { resist: 12, force: 25 }],
        ["反击期间额外增伤 45%，完美闪避恢复 10% 生命", {}],
      ],
    },
  ];

  // Per form: fixed mass, axial centre, rms radius about the grip,
  // travelling mass and the five detents (metres along local +Y).
  // Twin weights are per blade. Both bow limbs split a common weight.
  // These are game balance parameters, not measured material densities.
  const rails = [
    [1.17, 0.41, 0.73, 0.31, [0.381, 0.686, 0.956, 1.188, 1.414]],
    [1.75, 0.86, 1.067, 0.76, [-0.238, 0.341, 0.567, 0.796, 1.009]],
    [2.24, 0.93, 1.113, 1.26, [-0.238, 0.301, 0.52, 0.712, 0.865]],
    [1.076, 0, 0.512, 0.426, [0.254, 0.485, 0.664, 0.799, 0.924]],
    [1.32, 0.365, 0.769, 0.64, [-0.531, 0.242, 0.445, 0.613, 0.838]],
    [1.979, 0.715, 1.35, 0.59, [0.356, 0.686, 1.073, 1.377, 1.708]],
    [0.617, 0.313, 0.486, 0.212, [0.296, 0.457, 0.617, 0.751, 0.892]],
  ];
  const stations = ["迅捷", "轻快", "均衡", "沉稳", "重击"];
  const fittingCost = [0, 6, 2, 1, 18];
  function balance(skin, weight = /** @type {number|undefined} */ (undefined)) {
    const [body, centre, rms, slider, seats] = /** @type {[number,number,number,number,number[]]} */ (
      rails[skin]
    );
    const band = weight ?? 2,
      y = seats[band];
    // For equal applied torque the duration over a fixed sweep varies
    // with sqrt(I). The bow has no axial shift with mirrored masses.
    const pivot = 0.39;
    const fixed = body * (rms * rms + 2 * pivot * centre + pivot * pivot);
    const moment = (u) => fixed + slider * (skin === 3 ? u * u + pivot * pivot : (u + pivot) ** 2);
    const inertia = moment(y) / moment(seats[2]);
    const beat = Math.sqrt(inertia);
    // Distance from the grip to the centre of percussion. For each
    // one-handed stroke add its arm extension and the target allowance
    // used by the sweep. A pommel counterweight can shift the point out.
    let bandRange = /** @type {{low:number,high:number,pressure:number}|null} */ (null);
    if (skin <= 2) {
      const first = body * (centre + pivot) + slider * (y + pivot);
      const centreAt = moment(y) / first - pivot;
      const centreCm = Math.round((centreAt + [1.42, 1.078, 0.895][skin]) * 100);
      const halfCm = [39, 31, 26][skin];
      bandRange = {
        low: (centreCm - halfCm) / 100,
        high: (centreCm + halfCm) / 100,
        pressure: [20, 24, 28][skin],
      };
    }
    return {
      bandRange,
      fitted: weight !== undefined,
      band,
      y,
      inertia,
      beat,
      // Give light strikes a small sustained advantage and heavy ones
      // larger individual hits, strain, recoil and shield damage.
      power: beat ** 0.784,
      load: inertia ** 1.12,
    };
  }
  function leverage(bandRange, edge) {
    return bandRange && edge >= bandRange.low - 1e-7 && edge <= bandRange.high + 1e-7
      ? bandRange.pressure
      : 0;
  }
  const ordinary = (s) => s === "blade" || s === "cross" || s === "arrow" || s === "spark" || s === "splash";
  const pressure = (s) => s.weapon.force * (1 + s.m.force * 0.01) * (s.balance?.load ?? 1);

  const initial = () => ({
    version: 1,
    serial: 0,
    stones: [1, 1, 0, 1, 0, 0],
    points: [0, 0, 0, 0],
  });
  const blank = (slot) => ({
    slot,
    base: slot === 0 ? 6 : slot <= 3 ? 3 : 0,
    plus: 0,
    tier: 0,
    name: "旅者" + names[slot][0],
    bonus: 0,
    attr: slot % 4,
  });
  function profile(g) {
    return {
      level: 1,
      skin: 0,
      dye: 0,
      polish: 0,
      family: 0,
      holes: 0,
      stones: /** @type {number[]} */ ([]),
      mods: /** @type {Array<{id:number,rank:number,roll:number}>} */ ([]),
      rolls: 0,
      forged: false,
      ...g.imprint,
    };
  }
  // Each finish occupies two rows. Extra weapon forms follow the 36 standard fittings.
  const portraits = { columns: 20, rows: (dyes.length + 6) * 2 };
  /** @param {{crest:number,style:number}|null} [tide] */
  function portrait(piece, tide = null) {
    const m = piece.imprint;
    const finish = m?.dye ? 3 + m.dye : tide?.crest ? dyes.length + 3 + tide.style : piece.tier;
    const cell =
      piece.slot === 0 && m?.skin >= 3 ? slots.length * 3 + m.skin - 3 : piece.slot * 3 + (m?.skin || 0);
    return finish * portraits.columns * 2 + cell;
  }
  function valid(a, lvl) {
    return (
      a &&
      a.version === 1 &&
      ok(a.serial) &&
      Array.isArray(a.stones) &&
      a.stones.length === stones.length &&
      a.stones.every((n) => ok(n)) &&
      Array.isArray(a.points) &&
      a.points.length === attributes.length &&
      a.points.every((n) => ok(n, 198)) &&
      a.points.reduce((s, n) => s + n, 0) <= (lvl - 1) * 2
    );
  }
  function validItem(g) {
    if (!g || !ok(g.slot, slots.length - 1)) return false;
    const m = g.imprint;
    if (m === undefined) return g.slot < 4 || !g.tier;
    return (
      m !== null &&
      typeof m === "object" &&
      !Array.isArray(m) &&
      ok(m.level, 100) &&
      m.level > 0 &&
      ok(m.skin, names[g.slot].length - 1) &&
      ok(m.dye, dyes.length - 1) &&
      (m.hallmark === undefined
        ? m.huntWin === undefined
        : ok(m.hallmark, 5) && m.hallmark > 0 && g.tier >= 2 && ok(m.huntWin, 1e9) && m.huntWin >= 3) &&
      (m.polish === undefined || ok(m.polish, finishes.length - 1)) &&
      (m.head === undefined || (g.slot === 0 && m.forged === true && fletching.valid(m.head))) &&
      (m.edging === undefined || (g.slot === 9 && m.forged === true && edging.valid(m.edging))) &&
      (m.lining === undefined || (g.slot === 1 && m.forged === true && lining.valid(m.lining))) &&
      (m.spring === undefined || (g.slot === 6 && m.forged === true && spring.valid(m.spring))) &&
      (m.rivet === undefined || (g.slot === 5 && m.forged === true && m.rivet === true)) &&
      (m.sole === undefined || (g.slot === 3 && m.forged === true && traction.valid(m.sole))) &&
      (m.weight === undefined || (g.slot === 0 && m.forged === true && ok(m.weight, stations.length - 1))) &&
      ok(m.family, sets.length - 1) &&
      (!m.family || g.tier >= 2) &&
      ok(m.holes, 3) &&
      Array.isArray(m.stones) &&
      m.stones.length <= m.holes &&
      m.stones.every((n) => ok(n, stones.length - 1)) &&
      Array.isArray(m.mods) &&
      m.mods.length <= g.tier + 1 &&
      m.mods.every(
        (q) =>
          q &&
          ok(q.id, table.length - 1) &&
          table[q.id].allowed.includes(g.slot) &&
          ok(q.rank, 5) &&
          q.rank >= 1 &&
          ok(q.roll, 100),
      ) &&
      new Set(m.mods.map((q) => q.id)).size === m.mods.length &&
      ok(m.rolls, 9999) &&
      typeof m.forged === "boolean"
    );
  }
  function migrate(s) {
    if (!s || typeof s !== "object" || s.arsenal !== undefined) return;
    if (
      !Array.isArray(s.equip) ||
      s.equip.length !== 4 ||
      !Array.isArray(s.bag) ||
      s.bag.some((g) => !g || !ok(g.slot, 3))
    )
      return;
    s.arsenal = initial();
    s.equip.push(...slots.slice(4).map((_, i) => blank(i + 4)));
  }
  function generator(seed) {
    let state = Math.imul(0x92d68ca1, seed + 71) >>> 0;
    return (n) => {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
      return Math.floor((state / 4294967296) * n);
    };
  }
  function quality(mod, roll = mod.roll) {
    const weight = table[mod.id].strength;
    return Math.max(1, Math.round(weight * (0.57 + mod.rank * 0.18) * (0.76 + 0.0048 * roll)));
  }
  function describe(m) {
    const q = table[m.id];
    return q.label + " +" + quality(m) + q.unit;
  }
  const itemLevel = (zone, rank, depth, roll) =>
    clamp(Math.round(2 + 3 * zone + 2 * (rank - 1) + depth * 2 + roll), 1, 100);
  const modRank = (level, roll) => Math.min(5, 1 + Math.floor(level / 7) + roll);
  function pickMod(rand, slot, level, exclude) {
    const pool = table.filter((e) => e.allowed.includes(slot) && !exclude.some((q) => q.id === e.id));
    const kind = pool[rand(pool.length)];
    return { id: kind.id, rank: modRank(level, rand(2)), roll: rand(101) };
  }
  function decorate(g, gear, guaranteed = false, seedBonus = 0, region = g.lootZone ?? g.zone) {
    const a = g.s.arsenal;
    a.serial = (a.serial + 1) % 999999999;
    const { slot, tier } = gear;
    const rand = generator(a.serial + g.s.kills * 517 + gear.base * 177 + seedBonus * 127);
    const m = profile(gear);
    m.level = itemLevel(region, g.rank, g.leg?.depth || 0, rand(4));
    m.skin = rand(names[slot].length);
    m.family =
      tier >= 2 && (guaranteed || rand(100) < (tier === 3 ? 62 : 36))
        ? Math.min(4, 1 + region)
        : 0;
    m.dye = m.family ? [0, 5, 2, 1, 6][m.family] : tier > 0 ? rand(dyes.length) : 0;
    m.holes = tier === 0 ? 0 : Math.min(3, 1 + rand(tier));
    const count = tier + (tier >= 2 && rand(100) < 36 ? 1 : 0);
    for (let i = 0; i < count; i++) m.mods.push(pickMod(rand, slot, m.level, m.mods));
    const label = sets[m.family]?.name || gear.name.split("·")[0];
    gear.name = label + "·" + names[slot][m.skin];
    gear.imprint = m;
    return gear;
  }
  function word(m) {
    return m && m.stones.length >= 2
      ? words.findIndex((w) => w.code.length === m.stones.length && w.code.every((k, i) => k === m.stones[i]))
      : -1;
  }
  const saved = (g) =>
    !!(
      g.kit ||
      g.locked ||
      g.plus ||
      g.soul ||
      g.imprint?.hallmark ||
      g.imprint?.family ||
      g.imprint?.forged ||
      g.imprint?.stones.length
    );
  function outranks(candidate, old) {
    if (saved(old) || old.tier > candidate.tier) return false;
    if (old.tier < candidate.tier) return true;
    if (
      old.slot !== candidate.slot ||
      old.attr !== candidate.attr ||
      old.bonus > candidate.bonus ||
      old.base >= candidate.base
    )
      return false;
    if (!old.imprint) return true;
    if (old.imprint.holes > (candidate.imprint?.holes || 0)) return false;
    return old.imprint.mods.every((m) =>
      candidate.imprint?.mods.some((q) => q.id === m.id && quality(q) >= quality(m)),
    );
  }
  function free(s) {
    return Math.max(0, (s.level - 1) * 2 - s.arsenal.points.reduce((a, b) => a + b, 0));
  }
  function train(g, index) {
    if (!g.town || !ok(index, 3) || !free(g.s)) return false;
    g.s.arsenal.points[index]++;
    g.home();
    return true;
  }
  const respecFee = 35;
  function respec(g) {
    const pts = g.s.arsenal.points;
    if (!g.town || !pts.some(Boolean) || !g.spend([0, 0, 0, 0, respecFee])) return false;
    pts.fill(0);
    g.home();
    return true;
  }
  // Primary, affix, relic, mastery, set and inscription values all enter a
  // single pool before multiplicative layers and soft/hard caps are applied.
  function derive(equipment, training, base) {
    const m = Object.create(null);
    for (const q of table) m[q.key] = 0;
    const counts = [0, 0, 0, 0, 0],
      active = words.map(() => false),
      relic = slots.map(() => false);
    const add = (stats) => {
      for (const key of Object.keys(stats)) m[key] += stats[key];
    };
    for (const gear of equipment) {
      const entry = gear.imprint;
      if (gear.slot > 3) {
        const type = ["armor", "steel", "haste", "vital", "resist", "block", "magic", "armor"][gear.slot - 4];
        m[type] += value(gear.slot, gear.base + gear.plus * 3);
      }
      if (gear.tier === 3) relic[gear.slot] = true;
      if (!entry) continue;
      for (const mod of entry.mods) m[table[mod.id].key] += quality(mod);
      for (const i of entry.stones) {
        const gem = stones[i];
        m[gem[2]] += gem[3];
      }
      if (entry.family) counts[entry.family]++;
      const combo = word(entry);
      if (combo >= 0 && !active[combo]) {
        add(words[combo].bonus);
        active[combo] = true;
      }
    }
    const [str, dex, vit, int] = training;
    add({
      flat: str,
      steel: str * 0.5,
      crit: dex * 0.5,
      haste: dex * 0.4,
      vital: vit * 8,
      armor: vit * 2,
      magic: int,
      mana: int * 0.2,
    });
    if (base.provisions) add(base.provisions);
    if (base.standard) add(base.standard);
    if (base.watch) add(base.watch);
    if (base.lattice) add(base.lattice.stats);
    if (relic[0]) m.leech += 5;
    if (relic[2]) m.mana += 4;
    if (relic[4]) m.tempo += 8;
    if (relic[5]) m.force += 22;
    if (relic[6]) m.haste += 9;
    if (relic[7]) m.potion += 15;
    if (relic[8]) m.resist += 8;
    if (relic[9]) m.block += 9;
    if (relic[10]) m.pierce += 10;
    if (relic[11]) m.armor += 36;
    for (let i = 1; i < counts.length; i++) {
      const family = sets[i];
      if (family) for (let j = 0; j < 3; j++) if (counts[i] >= 2 * (j + 1)) add(family.powers[j][1]);
    }
    const weapon = weapons[equipment[0].imprint?.skin || 0];
    if (weapon === weapons[1]) m.fury += 22;
    if (weapon === weapons[3]) m.steel += dex * 0.62;
    if (weapon === weapons[4]) m.pierce += 7;
    if (weapon === weapons[6]) m.crit += dex * 0.1;
    const resistances = [0, m.resFire, m.resIce, m.resStorm].map((v, i) =>
      i ? Math.min(75, m.resist + v) : 0,
    );
    const crit = base.crit + m.crit * 0.01;
    const speed = base.speed + 6.1 * m.wind * 0.01;
    return {
      ...base,
      attack: Math.round((base.rawAttack + m.flat) * base.attackRate),
      hp: Math.floor((base.rawLife + m.vital) * base.lifeRate),
      excessCrit: (base.excessCrit ?? 0) + Math.max(0, crit - 0.8),
      excessSpeed: (base.excessSpeed ?? 0) + Math.max(0, speed - 6.1 * 1.7),
      crit: Math.min(0.8, crit),
      speed: Math.min(6.1 * 1.7, speed),
      m,
      counts,
      active,
      weapon,
      head: fletching.read(equipment[0].imprint),
      edging: equipment[9]?.imprint?.edging ?? 0,
      lining: equipment[1]?.imprint?.lining ?? 0,
      spring: equipment[6]?.imprint?.spring ?? 0,
      rivet: equipment[5]?.imprint?.rivet === true,
      sole: equipment[3]?.imprint?.sole ?? 0,
      balance: balance(equipment[0].imprint?.skin || 0, equipment[0].imprint?.weight),
      relic,
      resistances,
      critDamage: 1.85 + Math.min(2, m.fury * 0.01),
      haste: 1 + Math.min(0.85, m.haste * 0.01),
      cooldown: 1 - Math.min(0.55, m.tempo * 0.01),
      evasion: (1 - Math.min(0.45, m.dash * 0.01)) * (relic[3] ? 0.5 : 1),
      leech: Math.min(0.16, m.leech * 0.01),
      block: Math.min(0.5, m.block * 0.01),
      armor: Math.floor(m.armor),
      freeze: 1 + Math.min(0.6, m.freeze * 0.01),
      gain: 5 + m.mana,
      ignite: active[0] || counts[2] >= 4,
      blockHeal: active[6] || counts[1] >= 6,
    };
  }

  // Quote one hammer stroke on each worn item independently. Read the
  // entire build through assess(), including the ordinary cap and rounding
  // order. Never grant the preview, install it in a kit or touch the RNG.
  function forgeOutlook(g) {
    const worn = g.s.equip,
      limit = g.forgeLimit;
    const base = g.assess(worn);
    return worn.map((piece, slot) => {
      const allowed = piece.plus < limit;
      let next = base;
      if (allowed) {
        const trial = worn.slice();
        trial[slot] = { ...piece, plus: piece.plus + 1 };
        next = g.assess(trial);
      }
      return {
        ...stroke(slot, base, next, allowed),
        cost: allowed ? g.forgeCost(piece) : null,
      };
    });
  }
  // Read the first temper of a plain zero-base piece in the exact outfit
  // being inspected. It can be hypothetical before the smithy is built.
  // Never return an executable quote or mutate the equipped item.
  function firstStroke(g, piece, plan) {
    if (piece.slot < 4 || piece.base !== 0 || piece.plus !== 0 || piece.bonus) return null;
    const slot = piece.slot;
    const worn = (plan?.equip ?? g.s.equip).slice();
    const item = plan?.equip[slot] ?? piece;
    if (item.slot !== slot || item.base !== 0 || item.plus !== 0 || item.bonus) return null;
    const read = () => g.assess(worn, plan?.training, plan?.poses);
    worn[slot] = item;
    const base = read();
    worn[slot] = { ...item, plus: 1 };
    return stroke(slot, base, read(), true);
  }
  function stroke(slot, base, next, allowed) {
    const lines = [];
    const show = (label, read, unit = "", ceiling = Infinity) => {
      const a = read(base),
        b = read(next);
      lines.push({ label, from: a, to: allowed ? b : null, unit, capped: b >= ceiling - 1e-8 });
    };
    if (slot === 0) show("攻击", (s) => s.attack);
    if (slot === 1 || slot === 7) show("生命", (s) => s.hp);
    if (slot === 2) show("暴击率", (s) => s.crit * 100, "%", 80);
    if (slot === 3) show("移速", (s) => s.speed, "", 6.1 * 1.7);
    if (slot === 4 || slot === 11) show("护甲", (s) => s.armor);
    if (slot === 5) show("物理加成", (s) => s.m.steel, "%");
    if (slot === 6) show("攻速加成", (s) => (s.haste - 1) * 100, "%", 85);
    if (slot === 8) {
      const equal = (s) => s.resistances.slice(1).every((n) => n === s.resistances[1]);
      if (equal(base) && equal(next)) show("全抗性", (s) => s.resistances[1], "%", 75);
      else
        for (const i of [1, 2, 3]) show(["", "火抗", "冰抗", "雷抗"][i], (s) => s.resistances[i], "%", 75);
    }
    if (slot === 9) show("格挡率", (s) => s.block * 100, "%", 50);
    if (slot === 10) show("法术加成", (s) => s.m.magic, "%");
    // Armour is still useful in later regions after the first dungeon's
    // reduction cap. A staff still benefits from a physical riposte, even
    // though its ordinary spark does not use the physical multiplier.
    const conditional =
      slot === 5 && base.weapon === weapons[4]
        ? "星杖普攻不受益"
        : (slot === 4 || slot === 11) && allowed && mitigation(base, 0, 1, 0) === mitigation(next, 0, 1, 0)
          ? "首区一阶物理减伤已满"
          : "";
    return {
      slot,
      lines,
      conditional,
      unchanged: allowed && lines.every((q) => Math.abs(q.from - q.to) < 1e-8),
    };
  }
  // Quotes are pure and deterministic. On confirmation recompute the price
  // and proposal from the actual equipped item. Failed calls cannot consume
  // currency or duplicate gems, even if the panel shows a stale preview.
  const boreCosts = [
    [0, 4, 1, 0, 15],
    [0, 9, 2, 1, 38],
    [0, 16, 4, 2, 74],
  ];
  const stoneCost = [0, 2, 1, 0, 9];
  function quote(g, slot, act, n = 0) {
    const s = g.s,
      gear = s.equip[slot];
    if (!ok(slot, slots.length - 1) || !gear || !ok(n)) return null;
    const next = profile(gear);
    let cost = [0, 0, 0, 0, 0],
      summary = "";
    const reserve = s.arsenal.stones.slice();
    next.stones = next.stones.slice();
    next.mods = next.mods.slice();
    switch (act) {
      case "head": {
        const current = next.head ?? 0;
        if (slot !== 0 || next.skin !== 3 || !fletching.valid(n) || current === n) return null;
        if (next.head === undefined) cost = fletching.cost.slice();
        summary = fletching.styles[current].name + " → " + fletching.styles[n].name;
        next.head = n;
        next.forged = true;
        break;
      }
      case "edging": {
        const current = next.edging ?? 0;
        if (slot !== 9 || !edging.valid(n) || current === n) return null;
        if (next.edging === undefined) cost = edging.cost.slice();
        summary = edging.patterns[current].name + " → " + edging.patterns[n].name;
        next.edging = n;
        next.forged = true;
        break;
      }
      case "lining": {
        const current = next.lining ?? 0;
        if (slot !== 1 || !lining.valid(n) || current === n) return null;
        if (next.lining === undefined) cost = lining.cost.slice();
        summary = lining.patterns[current].name + " → " + lining.patterns[n].name;
        next.lining = n;
        next.forged = true;
        break;
      }
      case "spring": {
        const current = next.spring ?? 0;
        if (slot !== 6 || !spring.valid(n) || current === n) return null;
        if (next.spring === undefined) cost = spring.cost.slice();
        summary = spring.patterns[current].name + " → " + spring.patterns[n].name;
        next.spring = n;
        next.forged = true;
        break;
      }
      case "sole": {
        const current = next.sole ?? 0;
        if (slot !== 3 || !traction.valid(n) || current === n) return null;
        if (next.sole === undefined) cost = traction.cost.slice();
        summary = traction.plates[current].name + " → " + traction.plates[n].name;
        next.sole = n;
        next.forged = true;
        break;
      }
      case "weight":
        if (slot !== 0 || n >= stations.length || n === next.weight) return null;
        if (next.weight === undefined) cost = fittingCost.slice();
        summary = (next.weight === undefined ? "安装配重" : "移动配重") + " · " + stations[n];
        next.weight = n;
        next.forged = true;
        break;
      case "bore":
        if (next.holes >= 3) return null;
        cost = boreCosts[next.holes];
        next.holes++;
        next.forged = true;
        summary = "开启第 " + next.holes + " 个镶孔";
        break;
      case "setStone":
        if (!stones[n] || next.holes <= next.stones.length) return null;
        if (reserve[n]) reserve[n]--;
        else cost = stoneCost;
        next.stones.push(n);
        next.forged = true;
        summary = "嵌入「" + stones[n][0] + "」";
        break;
      case "removeStone":
        if (n >= next.stones.length || reserve[next.stones[n]] >= 999999999) return null;
        reserve[next.stones[n]]++;
        next.stones.splice(n, 1);
        summary = "取回符石，后续符石依序前移";
        break;
      case "letter": {
        const w = words[n];
        if (!w || next.holes < w.code.length || next.stones.length) return null;
        for (const stone of w.code) {
          if (reserve[stone]) reserve[stone]--;
          else cost = cost.map((v, i) => v + stoneCost[i]);
        }
        next.stones = w.code.slice();
        next.forged = true;
        summary = "按序镶嵌「" + w.name + "」";
        break;
      }
      case "refine": {
        const mod = next.mods[n];
        if (!mod || next.rolls >= 9999) return null;
        const rand = generator(
          gear.base * 1327 + slot * 17 + (next.rolls + 1) * 3217 + n * 11 + next.level * 41,
        );
        next.mods[n] = pickMod(rand, slot, next.level, next.mods);
        next.rolls++;
        next.forged = true;
        cost = [0, 6, 2, next.rolls % 3 ? 0 : 1, Math.min(98, 16 + next.rolls * 4)];
        summary = describe(mod) + "　→　" + describe(next.mods[n]);
        break;
      }
      default:
        return null;
    }
    return { cost, reserve, summary, next };
  }
  function temper(g, slot, act, n = 0) {
    if (!g.town) return false;
    const q = quote(g, slot, act, n);
    if (!q || !g.spend(q.cost)) return false;
    g.s.arsenal.stones = q.reserve;
    g.s.equip[slot].imprint = q.next;
    g.home();
    return true;
  }
  // Only appearance is copied between plans. The real item retains
  // its current rolls, upgrades and socket contents.
  function styled(item, skin, dye, polish = item.imprint?.polish ?? 0) {
    const slot = item.slot;
    const old = profile(item);
    if (old.skin === skin && old.dye === dye && old.polish === polish) return item;
    const piece = { ...item };
    if (old.skin !== skin) {
      const prefix = piece.name.split("·")[0];
      const name = names[slot][skin];
      const title = piece.name.includes("·") ? prefix : piece.name.startsWith("旅者") ? "旅者" : "古铸";
      piece.name = title.slice(0, 17 - name.length) + "·" + name;
    }
    piece.imprint = { ...old, skin, dye, polish, forged: true };
    return piece;
  }
  function refit(g, slot, skin, dye, polish = undefined) {
    if (
      !g.town ||
      !ok(slot, slots.length - 1) ||
      !ok(skin, names[slot].length - 1) ||
      !ok(dye, dyes.length - 1) ||
      (polish !== undefined && !ok(polish, finishes.length - 1))
    )
      return false;
    const item = g.s.equip[slot],
      next = styled(item, skin, dye, polish);
    if (next === item) return false;
    Object.assign(item, next);
    g.home();
    return true;
  }
  function craftCost(family) {
    if (!ok(family, 4) || !family) return null;
    return [15 + family * 3, 13 + family * 4, 3 + family, 1 + family, 45 + family * 20];
  }
  function craft(g, slot, family) {
    const cost = craftCost(family);
    if (!g.town || !cost || !ok(slot, 11) || g.s.bag.length >= 36 || !g.clears(family - 1) || !g.spend(cost))
      return false;
    const a = g.s.arsenal;
    const rand = generator(a.serial * 457 + slot * 41 + family * 31);
    const tier = rand(10) < 2 ? 3 : 2;
    const gear = {
      ...blank(slot),
      attr: rand(4),
      tier,
      bonus: (family + 1) * tier,
      base: 10 + 4 * family + g.hall * 2 + rand(4),
    };
    const m = profile(gear);
    a.serial = (a.serial + 1) % 999999999;
    m.skin = rand(names[slot].length);
    m.dye = [0, 5, 2, 1, 6][family];
    m.family = family;
    m.level = Math.min(100, 3 * family + g.s.level + rand(3));
    m.holes = tier;
    m.forged = true;
    for (let i = 0; i < tier + 1; i++) m.mods.push(pickMod(rand, slot, m.level, m.mods));
    gear.name = sets[family]?.name + "·" + names[slot][m.skin];
    g.s.bag.push({ ...gear, imprint: m });
    return true;
  }
  const schools = ["物理", "火焰", "寒冰", "雷霆"];
  function resistance(zone, foe, school) {
    if (foe.anchor) return 0;
    const base = [
      [0, -16, 6, 0],
      [8, 29, -18, 0],
      [6, 0, 31, -16],
      [7, -12, 18, 15],
      [12, 18, -8, 22],
      [16, 3, 9, -17],
      foe.armor === 0
        ? [12, -18, 4, 12]
        : foe.armor === 1
          ? [9, 24, -18, 3]
          : foe.armor === 2
            ? [15, 9, 23, -19]
            : foe.armor === 3
              ? [-10, 6, 11, 24]
              : [6, -9, 16, 5],
      [10, -12, 9, 4],
      foe.marionette ? [13, 16, -11, 3] : foe.kind===1 ? [3,-14,23,4] : [8,-5,3,9],
    ][zone];
    if (!base) return 0;
    const bonus = foe.kind === 2 ? 5 : foe.elite ? 4 : foe.kind === 1 ? (school ? 3 : -7) : 0;
    // Each lost plate opens a physical gap. Elemental attacks also
    // benefit, but to a lesser extent. The hit which tore it off has
    // already been resolved against the previous resistances.
    return base[school] + bonus - (foe.dents || 0) * (school ? 1 : 3);
  }
  function mitigation(stat, zone, rank, school) {
    const armor = stat.armor;
    const reduction = school
      ? stat.resistances[school] * 0.01
      : Math.min(0.69, armor / (armor + 192 + Math.max(0, zone) * 24 + Math.max(0, rank - 1) * 6));
    return 1 - (1 - reduction) * (stat.relic[1] ? 0.88 : 1);
  }
  const schoolBonus = ["steel", "fire", "ice", "storm"];
  // Two different sources use independent multipliers. Repeating one
  // inscription is still a single activation, as for every other word.
  function onIce(stat, source, n = 1) {
    if (stat.active[4] && source === "meteor") n *= 1.45;
    if (stat.counts[3] >= 6) n *= 1.4;
    return n;
  }
  function factor(stat, zone, e, school, source, combo = false) {
    if (source === "direct") return 1;
    const m = stat.m;
    const res = resistance(zone, e, school);
    const effective = school ? Math.max(-45, res - m.pierce) : res;
    const spell = [
      "frost",
      "meteor",
      "chain",
      "iceEcho",
      "starFire",
      "starArc",
      "afterburn",
      "discharge",
      "spark",
      "splash",
      "gravity",
      "collapse",
    ].includes(source);
    let n =
      (1 - effective * 0.01) *
      (1 + (m[schoolBonus[school]] + (spell || (source === "star" && school > 0) ? m.magic : 0)) * 0.01);
    if (source === "art" || source === "returnCut" || source === "riposte" || source === "flurry")
      n *= stat.weapon.damage;
    if (ordinary(source))
      n *=
        stat.weapon.damage *
        (stat.balance?.power ?? 1) *
        (combo || source === "cross" ? 1 + m.combo * 0.01 : 1);
    if (["salvo", "gravity", "collapse"].includes(source)) n *= stat.weapon.damage;
    if (e.kind === 2 || e.elite) n *= 1 + m.giant * 0.01;
    if (e.hp / e.max < 0.25) n *= 1 + m.finish * 0.01;
    if (e.breach > 0) n *= 1 + m.expose * 0.01;
    return conditions.ice(e) > 0 ? onIce(stat, source, n) : n;
  }
  function interval(stat, i, base) {
    if (i === 0) return (base * stat.weapon.delay * (stat.balance?.beat ?? 1)) / stat.haste;
    if (i === 4) return base * stat.evasion;
    return i < 4 ? base * stat.cooldown : base;
  }
  /** @param {{kind:number,hp:number,max:number,material?:string,armor?:number,marionette?:boolean}|null} [foe] */
  function estimate(stat, level, zone = 0, kind = 0, foe = null) {
    const e = foe || { kind, hp: 1, max: 1 },
      res = stat.crit * (stat.critDamage - 1) + 1;
    const staff = stat.weapon.name === weapons[4].name,
      bow = stat.weapon.name === weapons[3].name;
    const distribution = typeof level !== "number" && level.spread ? (staff || bow ? 0.822 : 0.9) : 1;
    const headFactor =
      bow && stat.head ? fletching.resolve(stat.head, foe?.material ?? enemyArmor.standard(zone, kind), 1).harm : 1;
    const n =
      stat.attack *
      headFactor *
      distribution *
      (typeof level === "number" ? 1 + level * 0.16 : level.multiplier) *
      factor(stat, zone, e, staff ? 3 : 0, staff ? "spark" : bow ? "arrow" : "blade");
    const step = interval(stat, 0, 0.46);
    const finisher = n * 2 * (1 + stat.m.combo * 0.01);
    return {
      min: Math.round(n * 0.92),
      max: Math.round(n * 1.08),
      ...(stat.weapon.name === weapons[5].name
        ? { tipMin: Math.round(n * 0.92 * 1.22), tipMax: Math.round(n * 1.08 * 1.22) }
        : {}),
      finisher: Math.round(finisher),
      step,
      dps: Math.round(((2 * n + finisher) * res) / (3 * step)),
    };
  }
  // Compare the completed builds, not the raw values on two items. A small
  // loss of a capped stat can have no effect while taking off one piece
  // might disable both a set bonus and an inscription.
  /** @param {Parameters<typeof estimate>[4]} [target] */
  function compare(base, next, level, toLevel = level, zone = 0, target = null) {
    const before = estimate(base, level, zone, target?.kind ?? 0, target),
      after = estimate(next, toLevel, zone, target?.kind ?? 0, target);
    const changes = /** @type {{text:string,positive:boolean}[]} */ ([]);
    const effect = (name, on, old) => {
      if (on !== old) changes.push({ text: (on ? "获得" : "失去") + name, positive: on });
    };
    const diff = (name, from, to, k = 1, unit = "", digits = 1, reverse = false) => {
      const value = Number(((to - from) * k).toFixed(digits));
      if (value)
        changes.push({
          text: name + " " + (value > 0 ? "+" : "") + value + unit,
          positive: reverse ? value < 0 : value > 0,
        });
    };
    diff("普攻秒伤", before.dps, after.dps);
    diff("生命", base.hp, next.hp);
    diff("护甲", base.armor, next.armor);
    for (let i = 1; i < sets.length; i++)
      for (const n of [2, 4, 6])
        effect(sets[i]?.name + " " + n + " 件", next.counts[i] >= n, base.counts[i] >= n);
    for (const [i, w] of words.entries()) effect("「" + w.name + "」", next.active[i], base.active[i]);
    for (const [i, label] of relics.entries()) effect("传说 · " + label, next.relic[i], base.relic[i]);
    diff("第三击", before.finisher, after.finisher);
    diff("攻击", base.attack, next.attack);
    diff("暴击", base.crit, next.crit, 100, "%");
    diff("暴伤", base.critDamage, next.critDamage, 100, "%");
    diff("出手间隔", before.step, after.step, 1, "秒", 3, true);
    diff("战技冷却", base.cooldown, next.cooldown, 100, "%", 1, true);
    diff("疾步冷却", base.evasion, next.evasion, 100, "%", 1, true);
    diff("移速", base.speed, next.speed, 1, "", 2);
    if (base.head !== next.head) {
      effect("箭镞 · " + fletching.styles[base.head].name, false, true);
      effect("箭镞 · " + fletching.styles[next.head].name, true, false);
    }
    if (base.edging !== next.edging) {
      effect("盾缘 · " + edging.patterns[base.edging ?? 0].name, false, true);
      effect("盾缘 · " + edging.patterns[next.edging ?? 0].name, true, false);
    }
    if (base.lining !== next.lining) {
      effect("护衬 · " + lining.patterns[base.lining ?? 0].name, false, true);
      effect("护衬 · " + lining.patterns[next.lining ?? 0].name, true, false);
    }
    if (base.rivet !== next.rivet) effect(saddlery.title + " · 侧向飞弹卸力", next.rivet, base.rivet);
    if (base.spring !== next.spring) {
      effect("腕簧 · " + spring.patterns[base.spring ?? 0].name, false, true);
      effect("腕簧 · " + spring.patterns[next.spring ?? 0].name, true, false);
    }
    if (base.sole !== next.sole) {
      effect("战靴 · " + traction.plates[base.sole ?? 0].name, false, true);
      effect("战靴 · " + traction.plates[next.sole ?? 0].name, true, false);
    }
    diff("冻结时间", base.freeze, next.freeze, 100, "%");
    diff("吸血", base.leech, next.leech, 100, "%");
    diff("格挡", base.block, next.block, 100, "%");
    diff("破防力", pressure(base), pressure(next), 100, "%");
    for (let i = 1; i < schools.length; i++)
      diff(schools[i] + "抗性", base.resistances[i], next.resistances[i], 1, "%");
    for (const { key, label, unit } of table) {
      if (
        [
          "force",
          "flat",
          "vital",
          "crit",
          "fury",
          "haste",
          "tempo",
          "leech",
          "armor",
          "block",
          "wind",
          "dash",
          "freeze",
        ].includes(key) ||
        key.startsWith("res")
      )
        continue;
      diff(label, base.m[key], next.m[key], 1, unit);
    }
    return changes;
  }
  return {
    slots,
    names,
    dyes,
    surface,
    weapons,
    balance,
    leverage,
    pressure,
    ordinary,
    stations,
    fletching,
    edging,
    lining,
    spring,
    saddlery,
    traction,
    fittingCost,
    relics,
    attributes,
    table,
    stones,
    words,
    sets,
    statText,
    sharedBonus,
    alloys,
    forgeOutlook,
    firstStroke,
    schools,
    compare,
    initial,
    blank,
    profile,
    portraits,
    portrait,
    valid,
    validItem,
    migrate,
    decorate,
    itemLevel,
    modRank,
    word,
    quality,
    describe,
    saved,
    outranks,
    free,
    train,
    respec,
    respecFee,
    styled,
    derive,
    quote,
    temper,
    refit,
    craftCost,
    craft,
    resistance,
    mitigation,
    factor,
    onIce,
    interval,
    estimate,
  };
})();
if (typeof module !== "undefined") module.exports = FrostArsenal;
