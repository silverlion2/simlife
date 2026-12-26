"use strict";
// Choices determine how the squad deals with an obstruction ON THE WAY to a
// normal fight. A watch order has no payout, failure, clock or input deadline.
// Resolve the intervention against one of the actual attacks, never insert a
// thirteenth hit. The exact same inputs exist in the offline battle record.
const FrostWayside = (() => {
  const Q = typeof module !== "undefined" ? require("./company") : FrostCompany;
  const roads = [
    {
      object: "滚木",
      roles: ["樵夫", "巡林人", "采药人"],
      incidents: [
        ["木排破索", "林梢升起白烟", "松坡上传来断裂声", "木排挡住了归路", "最后一辆木车下山"],
        ["火线传灯", "旧哨所亮起火把", "松脂点燃了绳结", "西风追上巡林人", "火堆旁传来应答"],
        ["雾中的路标", "药篓挂在树上", "露水打湿了木桥", "谷底有人挥手", "送药的船就要开了"],
      ],
      rush: ["劈开木道", "翻木击退", "斩断绞索", "开路下山"],
      cover: ["掩护过林", "挡下滚木", "撑住栈桥", "护送出谷"],
    },
    {
      object: "矿车",
      roles: ["矿工", "司炉工", "探井人"],
      incidents: [
        ["逆行矿车", "哨笛连响三次", "车钩在弯道脱开", "岔道上还有人", "最后一车已出井"],
        ["碎炉边上", "余火映红矿灯", "煤仓的闸门绷断", "炉灰卷进隧道", "风箱重新吐出气流"],
        ["失约的吊笼", "井底有人敲击", "断轨坠向升降架", "灯号从下方传来", "井口露出第一缕光"],
      ],
      rush: ["撞开辙口", "推车反击", "截断车索", "开道出井"],
      cover: ["掩护换轨", "拦下矿车", "架稳吊笼", "护送出井"],
    },
    {
      object: "残星",
      roles: ["抄写员", "司钟人", "观星人"],
      incidents: [
        ["遗落的星名", "纸页在逆风飞舞", "碎镜照出了暗门", "墨水流向刻度", "卷尾终于露出署名"],
        ["第十三响", "铜钟忽然倒转", "钟楼在月光下崩裂", "回声渐渐逼近", "钟声又落在整点"],
        ["逆时星轨", "日晷下藏着一封信", "南面的星轨塌落", "天阶在脚下消失", "东方亮起一颗新星"],
      ],
      rush: ["击穿星幕", "拨星反击", "碎镜折光", "劈开月门"],
      cover: ["护住残卷", "托住碎镜", "合力架桥", "引路归殿"],
    },
    {
      object: "浮桶",
      roles: ["渔人", "信使", "掌灯人"],
      incidents: [
        ["潮口求援", "落帆上绑着白布", "渔网被浪头卷起", "浮标下还有人", "回港的灯亮了"],
        ["迟到的船信", "漂流瓶撞上礁石", "潮水灌进了邮船", "信袋缠住了舵柄", "信封上的蜡印还在"],
        ["坏掉的航灯", "礁石间滞着一艘船", "逆流卷来碎甲板", "缆绳快要绷断了", "归帆终于穿过浅滩"],
      ],
      rush: ["拆开浮栏", "借潮反击", "碎浪开道", "斩断旧索"],
      cover: ["掩护转舵", "挡下浮桶", "牵舟靠岸", "护送入港"],
    },
  ];
  const tactics = [
    ["应变", "依队员、阵形及现场自行选择"],
    ["突进", "截断障碍，利用冲势击退敌人"],
    ["掩护", "稳住防线，让当地人从身后撤离"],
  ];
  const solos = [
    ["截斩", "架剑"],
    ["穿索", "引路"],
    ["裂冰", "结界"],
    ["盾冲", "盾墙"],
    ["破锁", "警戒"],
    ["震弦", "护歌"],
  ];
  const duos = [
    ["箭引风刃", "双索护林"],
    ["盾炮齐鸣", "铁壁列阵"],
    ["碎霜突刺", "凝霜护壁"],
    ["剑歌追击", "回响护阵"],
    ["冰弹震击", "霜火壁垒"],
    ["穿潮箭", "引潮之歌"],
  ];
  const menu = (s) =>
    '<div class="trail-orders" role="group" aria-label="沿途应变，改变救援方式，收益不变">' +
    '<span><span class="on-road">沿途应变</span><span class="next-road">下场应变</span><small>收益不变</small></span>' +
    tactics
      .map(
        ([name, hint], i) =>
          '<button type="button" data-act="trailOrder:' +
          i +
          '" title="' +
          hint +
          '。只在沿途遇险时使用，不影响作战时长和收益" aria-pressed="' +
          ((s.company.drill ?? 0) === i) +
          '">' +
          name +
          "</button>",
      )
      .join("") +
    "</div>";
  function change(s, n, stage) {
    if (!Number.isInteger(n) || n < 0 || n > 2 || (s.company.drill ?? 0) === n) return false;
    if (n) s.company.drill = n;
    else delete s.company.drill;
    if (stage)
      for (const button of stage.parentElement.querySelectorAll(".trail-orders button"))
        button.setAttribute("aria-pressed", String(button.dataset.act === "trailOrder:" + n));
    return true;
  }
  function arrange(s, i, plan, cast) {
    if (plan.boss || plan.hunt || plan.search || plan.elite || !plan.hits.length) return null;
    const road = roads[i],
      act = s.laps % 5;
    if (!road || act === 4) return null;
    const day = Math.floor(s.laps / 5);
    const variant = (day + i) % 3;
    const chapter = road.incidents[variant];
    const seed = (day * 41 + act * 17 + i * 31 + s.company.formation * 13) % 101;
    const mode = s.company.drill || 1 + ((seed + plan.actors[0] + (plan.guard ? 1 : 0)) % 2);
    const cover = mode === 2;
    // Use a bonded pair when both partners actually have a shot. In
    // particular the bard rests on even exchanges. Smaller companies
    // rotate the lead action among the members currently being fielded.
    const options = cast.pairs.filter((pair) => pair.turn !== 0);
    const pair =
      options.length && (act === 2 || act === 3 || seed % 3 === 1)
        ? options[(day + act) % options.length]
        : null;
    const turn = pair?.turn ?? (cover ? (act === 1 ? 1 : 2) : act === 3 ? 2 : 1);
    const available = plan.hits.filter((h) => h.turn === turn);
    const native = available.find((h) => Q.party[h.id].origin === i);
    const anchor = pair?.to ?? (act === 0 ? native : null);
    const main = anchor || available[(seed + act + (cover ? 1 : 0)) % available.length];
    if (!main) return null;
    const title = pair ? pair.name : Q.party[main.id].name;
    const skill = (pair ? duos[pair.index] : solos[main.id])[mode - 1];
    const resolution = (cover ? road.cover : road.rush)[act];
    const role = road.roles[variant];
    return {
      i,
      seed,
      variant,
      act,
      mode,
      cover,
      main,
      pair: pair || null,
      role,
      at: main.at,
      object: road.object,
      title: chapter[0],
      detail: chapter[act + 1],
      skill,
      line: title + " · " + skill + "，" + resolution,
      ending: role + (cover ? "沿后路安全撤离" : "趁敌阵后退脱险"),
      front: plan.actors[0],
      escort: 1 + (act >= 2 ? 1 : 0),
      tint: Q.party[main.id].color,
    };
  }
  // All motion uses the live hit-stop clock, including when playing
  // backwards in the dispatches. The rescue lamp never drives a deposit.
  const clamp = (v) => Math.max(0, Math.min(1, v));
  const ease = (v) => clamp(v) ** 2 * (3 - 2 * clamp(v));
  function sample(incident, p, front, enemy, y) {
    const { at, cover, seed, i, act } = incident;
    const d = p - at,
      local = d + (cover ? 0 : 0.288);
    const phase = seed * 0.411;
    const fall = clamp(1 + local / (act === 1 ? 1.34 : 1.141));
    const swing = Math.max(-1.4, Math.min(0, local + 1));
    const tx = front + (cover ? 91 : 115);
    const ty = y - (cover ? 142 : 151) - (i === 3 ? 19 : 0);
    const sx = 979 + Math.sin(phase + swing * 2.73) * 39;
    const sy = ty - (act === 1 ? 40 : 54) - Math.cos(phase + swing * 2.73) * 14;
    const arc = clamp(local / 0.288),
      bounce = clamp(d / (cover ? 1.075 : 0.84));
    const target = cover ? tx : enemy;
    const strike = cover ? ty : y - (i === 3 ? 109 : 87);
    const impulse = cover ? 0 : Math.sin(Math.PI * clamp(d / 0.671)) ** 1.4 * (act === 2 ? 56 : 41);
    let x, height, rotation;
    if (local < 0) {
      x = sx + (tx - sx) * fall;
      height = sy + (ty - sy) * fall * fall - 53 * fall * (1 - fall);
      rotation = 0.131 * Math.sin(phase + swing * 2.73) - fall * 1.231;
    } else if (d < 0) {
      x = tx + (target - tx) * arc;
      height = ty + (strike - ty) * arc - 18 * Math.sin(arc * Math.PI);
      rotation = 0.131 * Math.sin(phase) - 1.231 + 1.25 * arc;
    } else {
      x = target + (cover ? 322 : 219) * bounce;
      height = strike + (y - 26 - strike) * bounce - (cover ? 86 : 102) * 4 * bounce * (1 - bounce);
      rotation = 0.131 * Math.sin(phase) - 1.231 + (cover ? 0 : 1.25) + bounce * (cover ? 6.6 : 4.6);
    }
    return {
      d,
      local,
      fall,
      arc,
      bounce,
      x,
      y: height,
      tx,
      ty,
      sx,
      sy,
      rotation,
      glow: Math.sin(Math.PI * clamp((local + 0.33) / 0.918)),
      opacity: 1 - ease((bounce - 0.687) / 0.313),
      impulse,
      lift: impulse * 0.32,
      ward: cover ? Math.sin(Math.PI * clamp((local + 0.492) / 1.34)) : 0,
    };
  }
  // Each rescue can include a second traveller. The named lead and the
  // companion use separate strips, then the cargo rotates on the last two.
  const passengers = Object.freeze(roads.flatMap((road) => road.roles));
  function row(incident, index = 0) {
    const roles = roads[incident.i].roles;
    return passengers.indexOf(roles[(incident.variant + index) % roles.length]);
  }
  function runner(incident, frame, index) {
    const { at, cover, act, seed } = incident;
    const p = frame.d + at;
    const delay = index * 0.273;
    const stage = 1025 + index * 89 + (act === 1 ? -23 : 0);
    const arrive = ease((p + 1.26 - delay) * 0.94);
    const lead = cover ? Math.min(1.257, at + 0.23) : 0.801;
    const pass = cover ? ease((frame.d + lead + 0.357 - index * 0.149) / (lead + 1.491)) : 0;
    const send = cover ? 0 : ease((frame.d - 0.488 - delay) / 1.158);
    const x = 1274 - (1274 - stage) * arrive - pass * (stage + 64) + (1278 - stage) * send;
    const distance = 1274 - x + 2 * (1278 - stage) * send;
    const stride = Math.max(Math.sin(arrive * Math.PI), Math.sin(pass * Math.PI), Math.sin(send * Math.PI));
    return {
      x,
      phase: distance * 0.069 + seed + index * 1.379,
      stride: Math.sqrt(stride),
      shelter: cover ? frame.ward : 0,
      face: send > 0 ? 1 : -1,
      wave: cover ? 0 : Math.sin(Math.PI * clamp((frame.d + 0.19 - index * 0.12) / 1.093)),
      worry: clamp((frame.fall - 0.242) * 2.1) * (1 - clamp(frame.local * 3.42)),
    };
  }
  return { roads, menu, change, arrange, sample, runner, passengers, row };
})();
if (typeof module !== "undefined") module.exports = FrostWayside;
