"use strict";
// Each neighbor has one personal story. Progress belongs to accepted jobs.
// Deliveries are checked against real stock at the time of handover.
const FrostNeighbors = (() => {
  /** @typedef {[string,string,string,string,number,number?]} Assignment */
  /** @type {Array<{name:string,job:string,post:string,effect:string,unit:string,boost:number,open:string,end:string,story:Assignment[]}>} */
  const residents = [
    {
      name: "洛岑",
      job: "守卫长",
      post: "整训",
      effect: "破防力",
      unit: "%",
      boost: 6,
      open: "签署开市令",
      end: "每次换岗，我都让新兵先听林子里的动静。听到了吗？现在连鸟儿都回来了。",
      story: [
        [
          "封路的荆棘",
          "西门的巡逻队走了三天，回来的只剩一盏风灯。帮我清出一条能过担架的路。",
          "在 3D 战斗中击败敌人",
          "kill",
          6,
        ],
        [
          "旧盾上的裂痕",
          "这面裂开的盾是我第一天当兵时领的。别和铁皮硬碰，连斩接重击，等它露出破绽。",
          "在正式战斗中击破敌人韧性",
          "break",
          3,
        ],
        [
          "铜铃重响",
          "暮林深处有头长角的狼，颈下系的铃铛是我儿子铸的。替我带回那串声音。",
          "在暮林遗迹或鹿影渡口击败荆角猎狼",
          "beast1",
          1,
        ],
      ],
    },
    {
      name: "阿芙",
      job: "面包师",
      post: "添炉",
      effect: "烤炉开工日产面包",
      unit: " 份",
      boost: 1,
      open: "签署开市令",
      end: "往后每一炉都多烤几块。码头上的水手再晚回家，也能吃上一口热的。",
      story: [
        [
          "一把麦种",
          "我把旧家的酵母揣在怀里，渡海时一直护着它。给我几袋麦子，咱们让它活过来。",
          "交付小麦，可在港口贸易购入",
          "goods",
          4,
          0,
        ],
        [
          "黎明前的炊烟",
          "炉火温不起来，醒好的面就白费了。建一座面包坊，叫伙计备好麦子，等咱们的小队回来。",
          "在面包坊烤出面包",
          "bake",
          6,
        ],
        [
          "挨家敲门",
          "上个冬天，一家人分半块饼。如今只要让水和饭菜都送到家门口，霜港就值得留下。",
          "累计让住户的当日需求全部满足",
          "happy",
          5,
        ],
      ],
    },
    {
      name: "云白",
      job: "草药师",
      post: "随行医护",
      effect: "战时每秒回血",
      unit: " 点",
      boost: 1,
      open: "暮林遗迹首胜",
      end: "多亏你，药圃里又长出了星叶草。我会分到每个出门的人手上。",
      story: [
        [
          "松针小径",
          "一滴树脂包得住种子，也包得住一段旧时光。小队要去松影哨道的话，请替我留心脚下。",
          "横版小队在松影哨道获胜",
          "route0",
          5,
        ],
        [
          "松脂灯",
          "把松珀磨碎，拌进香油。烟会贴着水面飘，迷路的领航员远远就能看见。",
          "交付横版远征材料松珀",
          "loot",
          6,
          0,
        ],
        [
          "雾中引路",
          "放了三盏松脂灯，只有一盏回到了河湾。请进遗迹找找落单的人。灯不能白点。",
          "在任一九室遗迹救出同伴并通关",
          "rescue",
          1,
        ],
      ],
    },
    {
      name: "珀拉",
      job: "港防官",
      post: "擂鼓",
      effect: "入场战意",
      unit: " 点",
      boost: 8,
      open: "燎骨熔炉首胜",
      end: "起锚的鼓点和冲锋的鼓点是一样的。你听到第三声，就能放心迈出那一步。",
      story: [
        [
          "补一根锚链",
          "铁索在风暴里绷断了两截，矿道的铁才经得住海水。请小队替我打通运铁的坡道。",
          "横版小队在沉铁矿道获胜",
          "route1",
          6,
        ],
        [
          "潮头一霎",
          "架盾太早，浪头就会把人掀翻。记住起手的那一瞬，等对手出招再架挡。",
          "在正式战斗中完成精准架反",
          "parry",
          2,
        ],
        [
          "炉心零件",
          "熔蛛的调压阀能装进绞盘。往里躲，别在震波上举盾。回来我请你看百吨渔船出坞。",
          "在燎骨熔炉或断链铸坊击败铜腹熔蛛",
          "beast2",
          1,
        ],
      ],
    },
    {
      name: "柏德",
      job: "裁缝",
      post: "行会管事",
      effect: "安居及以上每户日税",
      unit: " 金币",
      boost: 1,
      open: "议事厅达到 2 级",
      end: "铺子门口挂了件最小号的披风。十年以后，穿它的孩子或许也要跟你去冒险。",
      story: [
        [
          "第一件冬衣",
          "旧帆布磨得肩膀生疼。给我几匹好布，我要试着缝一件能挡风的披肩。",
          "交付布匹，可织造或购入",
          "goods",
          3,
          3,
        ],
        [
          "星光绣线",
          "这道锁边针是学来的，手艺人却没留下名字。把星语遗址里的细砂带给我，我替他绣一颗星。",
          "交付横版远征材料月砂",
          "loot",
          5,
          2,
        ],
        [
          "远帆上的新纹章",
          "把我们的第一批货送到远港吧。别忘了核一核订单，码头的船可不等人。",
          "完成任意港口订单",
          "order",
          2,
        ],
      ],
    },
    {
      name: "萨琳",
      job: "海图师",
      post: "引航",
      effect: "小队远征速度",
      unit: "%",
      boost: 5,
      open: "点亮北港灯塔",
      end: "每一道弯线都是船员回家的路。我把你的名字写在了霜港旁边。",
      story: [
        [
          "无人绘过的水域",
          "海图边缘原来有一条线，后来被墨水遮住了。派小队到海峡走几趟，帮我量量那里的潮水。",
          "横版小队在月沉海峡获胜",
          "route3",
          7,
        ],
        [
          "送信的羽毛",
          "霜冠夜枭的翎管里藏着旧王庭的急信。等它展开双翼，记得侧移。",
          "在永夜王庭或封雪书廊击败霜冠夜枭",
          "beast3",
          1,
        ],
        [
          "未归的时刻",
          "那封急信来自许多年前。钟庭里还困着一整支船队。去吧，让走失的时间赶上他们。",
          "在日蚀钟庭战胜司辰者",
          "clock",
          1,
        ],
      ],
    },
  ];
  const initial = () => ({
    version: 1,
    post: -1,
    rank: residents.map(() => 0),
    lamps: residents.map(() => 0),
    active: residents.map(() => false),
    progress: residents.map(() => 0),
  });
  const gold = [45, 85, 165],
    seals = [0, 1, 2];
  const ok = (n, max) => Number.isInteger(n) && n >= 0 && n <= max;
  const known = (s, i) => !![true, true, s.wins[0], s.wins[1], s.buildings[0].level >= 2, s.tide.tower][i];
  const list = (a, f) => Array.isArray(a) && a.length === residents.length && a.every(f);
  const mission = (s, i) => residents[i]?.story[s.neighbors.rank[i]];
  const supply = (s, job) => (job[3] === "goods" ? s.civic.goods : job[3] === "loot" ? s.company.loot : null);
  const amount = (s, i, job = mission(s, i)) =>
    job ? (supply(s, job)?.[Number(job[5])] ?? s.neighbors.progress[i]) : 0;
  const ready = (s, i) => {
    const job = mission(s, i);
    return !!(job && s.neighbors.active[i] && amount(s, i, job) >= job[4]);
  };
  function valid(s) {
    const b = s.neighbors;
    return (
      !!b &&
      b.version === 1 &&
      list(b.rank, (n) => ok(n, 3)) &&
      list(b.lamps, (n,i) => ok(n,2) && (!n || b.rank[i] > 0)) &&
      list(b.active, (n) => typeof n === "boolean") &&
      list(b.progress, (n, i) => {
        if ((b.rank[i] || b.active[i]) && (!s.civic.open || !known(s, i))) return false;
        const job = mission(s, i);
        return b.active[i] ? !!job && ok(n, supply(s, job) ? 0 : job[4]) : n === 0;
      }) &&
      (b.post === -1 || (ok(b.post, residents.length - 1) && b.rank[b.post] > 0))
    );
  }
  function accept(g, i, stage) {
    const s = g.s,
      b = s.neighbors;
    if (
      !g.town ||
      !s.civic.open ||
      !ok(i, 5) ||
      !known(s, i) ||
      b.rank[i] !== stage ||
      b.active[i] ||
      !mission(s, i)
    )
      return false;
    b.active[i] = true;
    return true;
  }
  // This can be called from bulk/offline settlement. Carry no progress from
  // the current job to a story chapter the player has not yet accepted.
  function record(s, kind, n = 1) {
    const b = s.neighbors;
    if (!b || !Number.isSafeInteger(n) || n <= 0 || kind === "goods" || kind === "loot") return;
    for (let i = 0; i < residents.length; i++) {
      if (!b.active[i]) continue;
      const job = mission(s, i);
      if (job[3] === kind) b.progress[i] = Math.min(job[4], b.progress[i] + n);
    }
  }
  function claim(g, i, stage) {
    const s = g.s,
      b = s.neighbors;
    if (
      !g.town ||
      !ok(i, 5) ||
      !ready(s, i) ||
      b.rank[i] !== stage ||
      !s.civic.open ||
      !known(s, i) ||
      s.stock[4] + gold[stage] > 999999999 ||
      s.civic.seals + seals[stage] > 999999999
    )
      return false;
    const job = mission(s, i),
      stock = supply(s, job);
    if (stock) stock[Number(job[5])] -= job[4];
    s.stock[4] += gold[stage];
    s.civic.seals += seals[stage];
    b.active[i] = false;
    b.progress[i] = 0;
    b.rank[i]++;
    if (b.post === i) g.home();
    return true;
  }
  function appoint(g, i) {
    const b = g.s.neighbors;
    if (!g.town || !g.s.civic.open || i === b.post || (i !== -1 && (!ok(i, 5) || !b.rank[i]))) return false;
    b.post = i;
    g.home();
    return true;
  }
  const rank = (s, i) => (s.neighbors?.post === i ? s.neighbors.rank[i] : 0);
  const benefit = (s, i) => rank(s, i) * residents[i].boost;
  const stats = (s) => ({ force: benefit(s, 0), regen: benefit(s, 2) });
  function effect(i, lvl) {
    const p = residents[i];
    return p.effect + " +" + p.boost * lvl + p.unit;
  }
  return {
    residents,
    initial,
    gold,
    seals,
    known,
    mission,
    supply,
    ready,
    amount,
    valid,
    accept,
    record,
    claim,
    appoint,
    rank,
    benefit,
    stats,
    effect,
  };
})();
if (typeof module !== "undefined") module.exports = FrostNeighbors;
