"use strict";
// Practice runs on the real combat clock. Observe committed techniques,
// connected edges, projectiles and consumed layers, never a keyboard event.
// The lesson owns no actor, inventory or saved progress.
const FrostSequence = (() => {
  const A = typeof module !== "undefined" ? require("./arsenal") : FrostArsenal;
  const B = typeof module !== "undefined" ? require("./ballistics") : FrostBallistics;
  const D = typeof module !== "undefined" ? require("./fencing") : FrostFencing;
  const C = typeof module !== "undefined" ? require("./conditions") : FrostConditions;
  const T = typeof module !== "undefined" ? require("./temper") : FrostTemper;
  const W = typeof module !== "undefined" ? require("./channel") : FrostChannel;
  const R = typeof module !== "undefined" ? require("./shieldrush") : FrostShieldRush;
  const num = (n) => Number(n.toFixed(2));
  const live = (g) => g.practice?.sequence;
  const valid = (i) => Number.isInteger(i) && i >= 0 && i < 4;
  const names = ["普攻", "霜旋", "天陨", "雷链", "承伤", "引爆"];
  /** @type {Record<string, [string, number, number[]]>} */
  const script = {
    basic: ["连续三击", 0, [0, 0, 0]],
    kindle: ["借火生雷", 0, [0, 1, 3]],
    guard: ["冰铠回身", 2, [1, 4, 0]],
    frost: ["霜火齐发", 0, [1, 2, 3]],
    ember: ["热裂引雷", 0, [2, 1, 3]],
    mark: ["雷印追击", 0, [3, 0, 5]],
    storm: ["群雷传导", 1, [2, 1, 3]],
  };
  const family = (i, n) => A.sets[i]?.name + " " + n + " 件";
  function inscribed(s, id) {
    const slots = s.equip.filter((p) => A.word(p.imprint) === id);
    const where = A.slots[slots[0].slot] + (slots.length > 1 ? "等" + slots.length + "处" : "");
    return where + "·" + A.words[id].name + (slots.length > 1 ? "（仅生效一次）" : "");
  }
  // Include one useful source the player can actually find on the item.
  // Preferring a relevant roll over a higher roll of an unrelated kind is
  // intentional. Never turn a capped raw roll into a promised net gain.
  function line(s, keys) {
    for (const key of keys)
      for (const piece of s.equip) {
        const m = piece.imprint;
        if (!m) continue;
        const affix = m.mods.find((v) => A.table[v.id].key === key);
        if (affix) {
          const row = A.table[affix.id];
          return A.slots[piece.slot] + "·" + row.name + "　" + row.label + " +" + A.quality(affix) + row.unit;
        }
        const id = m.stones.find((i) => A.stones[i][2] === key);
        if (id != null) return A.slots[piece.slot] + "·" + A.stones[id][0] + "　" + A.stones[id][1];
      }
    return "";
  }
  function lesson(focus, path, a) {
    if (focus === 0) return a.ignite || path[0] === 1 ? "kindle" : "basic";
    if (focus === 1) return path[1] === 1 ? "guard" : "frost";
    if (focus === 3) return path[3] === 2 ? "mark" : "storm";
    return a.active[4] || a.counts[3] >= 6 ? "frost" : "ember";
  }

  function purpose(s, a, kind, weapon) {
    const { path } = s.discipline;
    const [str, dex, , mind] = s.arsenal.points;
    if (kind === "basic" || kind === "kindle") {
      const reach = a.balance.bandRange;
      const lever = [
        reach
          ? "在 " + reach.low + " 至 " + reach.high + " 米的发力区命中，削韧 +" + reach.pressure + "%。"
          : "力量每点加 1 基础攻击和 0.5% 物伤。",
        "战斧自带 22% 暴击伤害，身法每点加 0.5% 暴击率。",
        "重锤适合破防。等敌人踉跄，再趁破防出手。",
        "第三箭可以穿透。身法每点额外提供 0.62% 物伤。",
        "星杖普攻吃雷伤与法术加成，自带元素穿透 7%。",
        "战戟保持 2.81 至 4.41 米，用戟尖增伤 22%。",
        "双刃第三击分两刀。身法每点额外提供 0.1% 暴击率。",
      ][weapon];
      const left =
        B.ranged(weapon) && a.leech
          ? "远程普攻不触发近战吸血。"
          : path[0] === 2
            ? B.ranged(weapon)
              ? "散射同一目标只中一发，每发为原伤的 82.2%。"
              : "环刃改为周身横扫，单击伤害降低 10%。"
            : "";
      if (kind === "kindle") {
        const origins = [
          path[0] === 1 && "赤痕",
          a.active[0] && inscribed(s, 0),
          a.counts[2] >= 4 && family(2, 4),
        ].filter(Boolean);
        const extra = origins.length > 1 ? "同次点燃只刷新，不叠层。" : "第三击点燃 3 秒。";
        return [
          origins.join("、") + "　" + extra,
          "连击三次后，趁灼烧接霜旋，再用雷链导电。" + left,
          a.m.combo ? "第三击加成 +" + a.m.combo + "%" : "点燃 · " + origins[0],
        ];
      }
      if (path[0] === 3) {
        const source = a.active[7]
          ? inscribed(s, 7) + "　对破防目标 +24%"
          : line(s, ["force", "expose"]) || "断罪 · 每次触发恢复 2% 生命";
        return [source, "按住普攻，目标破防或生命低于 35% 时，断罪增伤 40%。" + left, "断罪 · 趁破防追击"];
      }
      const roll = line(s, ["combo", weapon === 4 ? "storm" : "steel", "drain", "flat"]);
      const base =
        weapon === 4 && mind
          ? "意志 " + mind + " 点"
          : (weapon === 3 || weapon === 6) && dex
            ? "身法 " + dex + " 点"
            : weapon !== 4 && str
              ? "力量 " + str + " 点"
              : R.freeHand(weapon)
                ? "可持盾"
                : "双手兵器";
      return [
        a.weapon.name + " · " + (roll || base),
        "按住普攻，连续三次命中。" + (left || lever),
        a.m.combo ? "第三击加成 +" + a.m.combo + "%" : a.weapon.name + " · 第三击双倍",
      ];
    }
    if (kind === "guard") {
      const cap = D.iceGuard(a);
      const lineFrom = a.lining
        ? "胸甲·" + A.lining.patterns[a.lining].name + "　护衬先缓冲"
        : line(s, ["vital", "armor"]) ||
          (a.counts[1] >= 4 ? family(1, 4) + "　生命 +90" : "生命上限 " + a.hp);
      return [
        lineFrom,
        "霜旋命中获得 " + cap + " 点冰甲，持续 6 秒。等来击消耗防护，再普攻还击。",
        "冰铠 · " + cap + " 点",
      ];
    }
    if (kind === "mark" || kind === "storm") {
      const extended = a.active[5];
      const label = extended
        ? inscribed(s, 5)
        : a.counts[3] >= 2
          ? family(3, 2) + "　雷伤 +20%"
          : line(s, ["storm", "pierce", "magic", "drain"]) || "意志每点法术伤害 +1%，每秒回魔 +0.2";
      if (kind === "mark")
        return [
          label,
          "雷印持续 4 秒。" + a.weapon.name + "普攻命中即可引爆，并能传给附近两名敌人。",
          "引雷 · 雷印 4 秒",
        ];
      const hops = path[3] === 3 ? 2 : extended ? 7 : 5;
      const detail =
        path[3] === 3
          ? extended
            ? "天罚优先，仍只击中两人，保留衰减减半。"
            : "天罚限两人，首个目标稍后再受一击。"
          : path[3] === 1
            ? "导流每命中一人返还 5 魔力。"
            : "雷链最多命中 " + hops + " 人，蓄满后跳跃不减伤。";
      return [label, "瞄准中间的守卫，先热裂，再用雷链导电。" + detail, "雷链 · 最多 " + hops + " 人"];
    }
    if (kind === "frost") {
      const boss = D.freezeWindow(a, true);
      const charged = D.freezeWindow(a, true, 1);
      const window = (W.forms[1]?.rest || 0) + (W.forms[2]?.full || 0);
      const bonus = Math.round((A.onIce(a, "meteor") - 1) * 100);
      const origins = [a.active[4] && inscribed(s, 4), a.counts[3] >= 6 && family(3, 6)].filter(Boolean);
      const source = bonus
        ? origins.join("、") + "　冻结时天陨 +" + bonus + "%"
        : a.active[1]
          ? inscribed(s, 1) + "　冻结时间 +25%"
          : a.counts[3] >= 4
            ? family(3, 4) + "　冻结时间 +33%"
            : line(s, ["freeze", "ice", "fire", "magic", "pierce"]) ||
              "霜旋 · 冻结普通敌人 " + num(D.freezeWindow(a, false)) + " 秒";
      // A full meteor cannot follow a tap against a boss, even with the
      // freeze cap. Leave a margin for one spell tick and player reaction.
      const timing =
        charged > window + 0.17
          ? "先蓄满霜旋冻住首领 " + num(charged) + " 秒，立刻接满蓄天陨。"
          : "轻点霜旋冻住首领 " + num(boss) + " 秒。接天陨要轻点，满蓄来不及。";
      return [source, timing + "热裂后接雷链。", bonus ? "冻结 · 天陨 +" + bonus + "%" : "冻结 · 接天陨"];
    }
    const source =
      a.counts[2] >= 2
        ? family(2, 2) + "　火伤 +18%"
        : line(s, ["fire", "magic", "storm", "ice"]) || "天陨 · 灼热 " + T.hotLife + " 秒";
    return [source, "先让天陨命中，再用霜旋触发热裂。凝露持续 4 秒，雷链增伤 20%。", "灼热 · 接霜旋"];
  }

  function plan(g, focus) {
    if (!valid(focus)) return null;
    const a = g.attributes,
      s = g.s,
      weapon = D.weapon(s);
    const kind = lesson(focus, s.discipline.path, a);
    const [title, mode, keys] = script[kind];
    const [source, tip, tag] = purpose(s, a, kind, weapon);
    const steps = keys.map((id, i) => {
      const name =
        kind === "basic"
          ? ["第一击", "第二击", "第三击"][i]
          : kind === "kindle" && !i
            ? "普攻 ×3"
            : names[id];
      return { id, name, cost: valid(id) ? g.skillCost(id) : 0 };
    });
    return {
      focus,
      weapon,
      kind,
      title,
      mode,
      source,
      tip,
      tag,
      steps,
      cost: steps.reduce((n, v) => n + v.cost, 0),
    };
  }
  function begin(g, focus, again) {
    if (g.result || !valid(focus) || (again ? !live(g) : !g.town)) return false;
    const kind = lesson(focus, g.s.discipline.path, g.attributes);
    const previous = again && live(g)?.focus === focus ? last(g) : null;
    if (!D.practice(g, 0, script[kind][1], again)) return false;
    const q = plan(g, focus);
    if (!q) return false;
    g.practice.sequence = session(g, q);
    g.practice.sequence.previous = previous;
    return true;
  }
  // Across resets retain only four numbers from the last successful
  // pass, never the skill queue or a reference to a prior target or rig.
  /** @param {NonNullable<ReturnType<typeof plan>>} q */
  function session(g, q) {
    return {
      ...q,
      stage: 0,
      error: "",
      note: "",
      total: 0,
      first: -1,
      last: -1,
      rows: q.steps.map((s) => ({
        ...s,
        damage: 0,
        crit: 0,
        hits: 0,
        linked: 0,
        charge: 0,
        burst: 0,
        breach: 0,
        chip: 0,
        gap: 0,
        leverage: 0,
        at: -1,
      })),
      equipment: g.s.equip.slice(),
      ranks: g.s.talents.slice(),
      master: g.s.discipline.master.slice(),
      sigil: g.s.sigil,
      previous: /** @type {{duration:number,total:number,crit:number,wound:number|null}|null} */ (null),
      path: g.s.discipline.path.slice(),
      range: g.attributes.balance.bandRange,
      shots: 0,
      returned: 0,
      span: 0,
    };
  }
  // Rehearsing a different skill starts a fresh pass. Only an existing
  // lesson can be changed here. Never bail out of a campaign or a trial.
  const start = (g, focus) => live(g)?.focus !== focus && begin(g, focus, !!live(g));
  const restart = (g) => begin(g, live(g)?.focus, true);
  function changed(g, q) {
    const s = g.s;
    return (
      q.weapon !== D.weapon(s) ||
      q.sigil !== s.sigil ||
      s.equip.some((piece, i) => piece !== q.equipment[i]) ||
      s.talents.some(
        (n, i) =>
          n !== q.ranks[i] || s.discipline.master[i] !== q.master[i] || s.discipline.path[i] !== q.path[i],
      )
    );
  }
  const complete = (q) => q.stage === q.rows.length;
  function previous(g) {
    const q = live(g);
    return !q?.previous || changed(g, q) ? null : q.previous;
  }
  function last(g) {
    const q = live(g);
    if (!q || changed(g, q)) return null;
    if (!complete(q)) return q.previous;
    return {
      duration: num(Math.max(0, q.last - q.first)),
      total: q.total,
      crit: q.rows.reduce((a, row) => a + row.crit, 0),
      wound: q.defense?.wound ?? null,
    };
  }
  function failed(g, q) {
    if (q.error) return q.error;
    if (complete(q)) return "";
    if (changed(g, q)) return "兵装或技能已变，重练可更新";
    if (g.practice.resets) return "已倒下，重练一轮";
    if (g.practice.downs) return "目标已倒下，重练一轮";
    return "";
  }
  function meter(g, q) {
    const e = g.enemies[0];
    if (!e || complete(q)) return null;
    const { stage, kind } = q;
    if (!stage && (kind !== "kindle" || !q.shots)) return null;
    if (kind === "guard") return stage === 1 ? ["冰铠", g.art.ice] : null;
    if (kind === "mark") return stage === 1 ? ["雷印", e.mark || 0] : null;
    if (kind === "basic" || (kind === "kindle" && !stage)) return ["连击", g.combo];
    if (stage === 2) return ["凝露", T.dew(g, e)];
    if (kind === "kindle") return ["灼烧", e.scorch ? e.scorch.t + e.scorch.left - 1 : 0];
    return kind === "frost" ? ["冻结", C.ice(e)] : ["灼热", T.hot(g, e)];
  }
  function advance(g, q) {
    q.rows[q.stage].at = g.time;
    q.stage++;
    q.last = g.time;
    q.note = "";
    const m = meter(g, q);
    q.span = m ? Math.max(0.001, m[1]) : 0;
  }
  function blocked(q, reason) {
    q.error = reason;
  }
  function commit(g, id, charge = 0) {
    const q = live(g);
    if (!q || complete(q) || !valid(id) || q.error) return;
    const problem = failed(g, q);
    if (problem) return blocked(q, problem);
    const row = q.rows[q.stage];
    if (row.id !== id) {
      if (id !== 0 && row.id !== 4) q.note = "先" + row.name + "，再接下一招";
      return;
    }
    q.pending = { stage: q.stage, id, time: g.time, charge, side: [], refund: 0 };
    q.note = "";
  }
  function add(q, row, n, crit, live, burst, contact) {
    row.damage += n;
    q.total += n;
    row.hits++;
    row.linked += Number(live);
    row.crit += Number(crit);
    row.charge = row.id > 0 && row.id < 4 ? q.pending.charge : 0;
    row.burst += burst;
    row.breach += Number(!!contact?.broken);
    row.chip += Number(contact?.part != null);
    row.gap = Math.max(row.gap, contact?.gap || 0);
    row.leverage = Math.max(row.leverage, contact?.leverage || 0);
  }
  /** @param {{broken:boolean,part:number|null,gap:number,leverage:number}} [contact] */
  function strike(g, e, source, n, crit, stroke, state, burst = 0, contact = undefined) {
    const q = live(g);
    if (!q || q.error) return;
    // A twin finisher has two physical contacts on one attack. Fold the
    // second into its own row without charging a fourth attack or extra MP.
    if (source === "cross") {
      if (q.twin && q.twin.t === g.art.cut && q.twin.e === e) {
        add(q, q.rows[q.twin.row], n, crit, false, burst, contact);
        q.rows[q.twin.row].at = q.last = g.time;
        delete q.twin;
      }
      return;
    }
    const id =
      source === "blade" || B.basic(source)
        ? 0
        : source === "frost"
          ? 1
          : source === "meteor"
            ? 2
            : source === "chain"
              ? 3
              : source === "discharge"
                ? 5
                : -1;
    if (id < 0) return;
    const group = q.kind === "storm";
    // All contacts in a cast are synchronous. For the group lesson, keep
    // counting hops in this cast only, even after the centre was struck.
    const more =
      group && q.pending?.id === id && q.pending.time === g.time && q.pending.stage === q.stage - 1;
    if (!more && complete(q)) return;
    const problem = failed(g, q);
    if (problem) return blocked(q, problem);
    const row = q.rows[more ? q.stage - 1 : q.stage];
    if (row.id !== id) return;
    if (id !== 5 && (q.pending?.id !== id || q.pending.stage !== (more ? q.stage - 1 : q.stage))) return;
    if (id === 5 ? q.rows[1].at !== g.time : id > 0 && q.pending.time !== g.time) return;
    const hero = g.h,
      primary = e === g.enemies[0];
    const wet = state?.power === 20;
    if (group) {
      // A manually targeted bolt can begin at either side. A spell that
      // misses the centre must never lend its figures to the next cast.
      const linked = id === 3 ? wet : !!state?.shock;
      if (!primary && !more) {
        q.pending.side.push({
          n,
          crit,
          linked,
          burst,
          contact: contact && {
            broken: contact.broken,
            part: contact.part,
            gap: contact.gap,
            leverage: contact.leverage,
          },
        });
        return;
      }
      for (const v of q.pending.side) add(q, row, v.n, v.crit, v.linked, v.burst, v.contact);
      q.pending.side.length = 0;
      q.returned += q.pending.refund;
      q.pending.refund = 0;
      add(q, row, n, crit, linked, burst, contact);
      if (more) return;
    } else if (!primary && q.kind !== "guard") return;
    if (q.first < 0) q.first = g.time;
    if (id === 0) {
      if (q.kind === "basic" || q.kind === "kindle") {
        // A missile remembers the stroke it belonged to at launch, even
        // if the next arrow has already left the bow.
        const pass = B.basic(source) ? stroke : hero.combo;
        if (pass !== q.shots) return blocked(q, "连击中断，按住普攻再试");
        q.shots++;
      }
      if (q.kind === "mark" && !(e.mark > 0)) return blocked(q, "雷印已散，尽快普攻");
      if (q.weapon === 6 && hero.combo === 2 && g.art.cut) q.twin = { row: q.stage, t: g.art.cut, e };
    }
    if (!group) add(q, row, n, crit, wet || !!state?.shock, burst, contact);
    if (q.kind === "kindle" && !q.stage) {
      if (q.shots < 3) {
        q.span = g.combo;
        q.pending = null;
        return;
      }
      if (!e.scorch) return blocked(q, "未点燃，确认第三击命中");
    }
    if (q.kind !== "guard" && (id === 1 || id === 2) && q.stage === 1 && !state?.shock)
      return blocked(q, "未触发热裂，两招要衔接");
    if (id === 3 && q.stage === 2 && !wet) return blocked(q, "凝露已散，提早接雷链");
    advance(g, q);
    // The skill's barrier/mark is equipped immediately after this hit.
    if (q.kind === "guard" && q.stage === 1) q.span = 6;
    if (q.kind === "mark" && q.stage === 1) q.span = 4;
  }
  function absorb(g, reduction, load, padded, frost, other, wound) {
    const q = live(g);
    if (!q || q.kind !== "guard" || q.stage !== 1 || q.error) return;
    const problem = failed(g, q);
    if (problem) return blocked(q, problem);
    if (!(g.art.ice > 0)) return blocked(q, "冰铠已化，贴近敌人再练");
    q.defense = { reduction, load, padding: load - padded, frost, other, wound };
    advance(g, q);
  }
  function refund(g, n) {
    const q = live(g);
    if (q?.kind !== "storm" || q.error || q.pending?.id !== 3 || q.pending.time !== g.time) return;
    if (q.pending.stage === q.stage) q.pending.refund += n;
    else q.returned += n;
  }

  function proof(q) {
    if (q.defense) {
      const d = q.defense;
      const prior = [d.padding && "护衬 " + d.padding, d.other && "其他盾 " + d.other].filter(Boolean);
      return [
        (d.reduction ? "减伤后 " : "来击 ") + d.load + " · 冰铠吸收 " + d.frost,
        (prior.length
          ? prior.join(" · ")
          : d.reduction
            ? "减伤 " + num(100 * d.reduction) + "%"
            : "冰铠生效") +
          " · 该击失血 " +
          d.wound,
      ];
    }
    if (q.kind === "storm") {
      const chain = q.rows[2];
      return [
        "雷链命中 " + chain.hits + " 人 · 导电 " + chain.linked,
        q.returned
          ? "导流回魔 " + num(q.returned)
          : q.path[3] === 3
            ? "天罚追击另计"
            : "热裂 " + q.rows[1].linked + " 次",
      ];
    }
    if (q.kind === "mark") return ["雷印引爆 " + q.rows[2].damage + " 伤害", "普攻命中后自动引爆"];
    if (q.kind === "basic") {
      if (q.range) {
        const count = q.rows.filter((r) => r.leverage > 0).length;
        return [q.tag, "发力区 " + count + "/3 · " + q.range.low + "–" + q.range.high + " 米"];
      }
      return [q.tag, q.weapon === 6 ? "末击命中 " + q.rows[2].hits + " 刀" : "按住可再次连击"];
    }
    return [q.tag, "热裂后导电增伤 20%"];
  }
  function prompt(q) {
    const k = q.kind;
    if (k === "basic") return ["按住普攻，连续命中", "保持距离，继续普攻", "第三击伤害翻倍"][q.stage];
    if (k === "guard") return ["靠近守卫，霜旋起甲", "让来击落在冰铠上", "接普攻还击"][q.stage];
    if (k === "mark") return ["雷链给目标上印", "印记消失前普攻命中", "等雷印引爆"][q.stage];
    if (k === "kindle" && !q.stage) return "按住普攻，点燃 " + q.shots + " / 3";
    if (!q.stage) return k === "frost" ? "霜旋冻结目标" : "天陨命中，留下灼热";
    if (q.stage === 1) return k === "frost" ? "趁冻结用天陨热裂" : "贴近后霜旋热裂";
    return "让雷链命中凝露目标";
  }
  function status(g) {
    const q = live(g);
    if (!q) return null;
    const error = failed(g, q);
    if (!error && complete(q)) return { state: "done", timer: 0, fill: 1, lines: proof(q), id: -1 };
    const clock = meter(g, q);
    if (error) return { state: "broken", timer: 0, fill: 0, lines: [error, "重新对练再试"], id: -1 };
    const row = q.rows[q.stage],
      id = row.id;
    const waiting = q.pending?.stage === q.stage;
    const expired = clock && clock[1] <= 0 && !(id === 0 && waiting && clock[0] === "连击");
    const delay = waiting && g.time - q.pending.time > (id ? 0.05 : 1.25);
    const warning = expired
      ? clock[0] + "已结束，重练一轮"
      : delay
        ? q.kind === "storm"
          ? "未击中中间守卫，重练一轮"
          : "未命中，靠近或锁定目标"
        : clock && !waiting && valid(id) && id && g.h.cd[id] >= clock[1]
          ? names[id] + "冷却赶不上，重练一轮"
          : valid(id) && !waiting && g.h.mp < row.cost
            ? "魔力不足，普攻回能"
            : !waiting && valid(id) && g.h.cd[id] > 0 && id
              ? names[id] + "冷却 " + g.h.cd[id].toFixed(1) + " 秒"
              : "";
    const timer = clock ? Math.max(0, clock[1]) : 0;
    const second =
      clock && timer > 0
        ? clock[0] + "剩 " + timer.toFixed(1) + " 秒"
        : q.kind === "guard" && q.defense
          ? "冰铠吸收 " + q.defense.frost
          : !q.stage
            ? q.previous
              ? "上次 " + q.previous.total + " 伤害 · " + q.previous.duration.toFixed(2) + " 秒"
              : q.tag
            : "已命中 " + q.total;
    return {
      state: warning || q.note ? "warn" : "playing",
      fill: clock ? Math.min(1, timer / Math.max(0.001, q.span)) : q.stage / q.rows.length,
      timer,
      lines: [warning || q.note || prompt(q), second],
      id,
      pending: !!waiting && !delay,
    };
  }
  return { plan, session, start, restart, commit, strike, absorb, refund, status, previous };
})();
if (typeof module !== "undefined") module.exports = FrostSequence;
