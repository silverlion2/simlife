"use strict";
// A household's comfort (h) is reversible. Paid construction (l) and
// its charter survive vacancy, changing fortunes, relocation and reskins.
// Orders store the chosen trade only, never computed bonuses or prices.
const FrostDeeds = (() => {
  const homes = ["小屋", "联排住宅", "工坊宅院", "行会府邸"];
  const standing = [0, 4, 9, 14];
  const outlets = [2, 3, 7, 8, 9, 14];
  const production = [4, 5, 6, 11, 12, 13];
  const building = (t) => (t.k === 1 ? Math.max(t.l - 1, Math.floor(t.h / 5)) : t.l - 1);
  const supported = (k) => k === 1 || outlets.includes(k) || production.includes(k);
  const hallFor = (t, level) => (t.k === 1 ? Math.max(1, level - 1) : t.k === 21 ? 1 : level);
  const roof = (t) => (t.k === 1 ? homes[t.l - 1] : "");
  const labor = (t) => (t.k === 1 && t.permit === 1 && !!t.h ? t.l - 1 : 0);
  const income = (t) => (t.k === 1 && t.permit === 2 ? 2 * (t.l - 1) : 0);
  const range = (t) => (t.permit === 1 && outlets.includes(t.k) ? 2 : 0);
  const extra = (t) => (t.permit === 1 && production.includes(t.k) ? 1 : 0);
  const relief = (t) => (t.permit === 2 && t.k !== 1 ? 1 : 0);
  function valid(t) {
    if (t.permit === undefined) return t.k !== 1 || t.l === 1;
    return t.l >= 2 && supported(t.k) && (t.permit === 1 || t.permit === 2);
  }
  function needs(t, level, hall) {
    const required = hallFor(t, level);
    if (hall < required) return "需要议事厅 " + required + " 级";
    if (t.k !== 1 || level <= t.l) return "";
    if (t.h < standing[level - 1]) return "安居需达 " + standing[level - 1] + " 点";
    if (t.risk >= 100) return "请先扑灭火情";
    return "";
  }
  function choose(t, level, permit) {
    // A family can't inherit a charter that was never issued. Older
    // workshops can pick their trade once without buying another storey.
    if (permit === undefined) return t.k === 1 && !t.permit ? "请先选工匠户或商户" : "";
    if (!valid({ ...t, l: level, permit })) return "此建筑没有该升级方向";
    if (t.permit && t.permit !== permit) return "这处建筑已经定业";
    t.permit = permit;
    return "";
  }
  function branches(t, level) {
    if (!supported(t.k)) return [];
    if (t.k === 1)
      return [
        ["工匠户", "有人居住时，增加 " + (level - 1) * 2 + " 位住户与 " + (level - 1) + " 名劳力"],
        ["商户", "水粮送达时，每夜额外缴税 " + 2 * (level - 1) + " 金币"],
      ];
    return [
      outlets.includes(t.k)
        ? ["巡街", "服务半径再增加 2 步"]
        : ["精作", t.k === 13 ? "每夜多进口 1 份香料" : "全班开工时，主产品每夜多 1 份"],
      ["轮班", "日常用工减少 1 人"],
    ];
  }
  return {
    homes,
    standing,
    outlets,
    production,
    building,
    supported,
    hallFor,
    roof,
    labor,
    income,
    range,
    extra,
    relief,
    valid,
    needs,
    choose,
    branches,
  };
})();
if (typeof module !== "undefined") module.exports = FrostDeeds;
