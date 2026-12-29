"use strict";
// The hunting standard belongs to the town. Its two currencies and trophy
// records stay in the activities that award them. Redecorating is always free.
const FrostFlagstaff = (() => {
  const styles = {
    frame: ["鹿角", "桅索", "尖拱"],
    base: ["青岩", "船木", "白石"],
    metal: ["鎏金", "亮银", "赤铜"],
    cut: ["盾尖", "燕尾", "三锋", "方幅"],
    dye: ["孔雀青", "绯红", "海蓝", "葡紫", "墨绿", "玄黑"],
    crest: ["角鹿", "船锚", "王冠", "焰心", "霜花", "雷翼"],
  };
  const colors = [0x0b8986, 0xba3140, 0x225fb1, 0x884988, 0x307745, 0x38394c];
  const schools = [0xff753b, 0x68dafa, 0xc599ff];
  const trophies = ["棘冠鹿首", "熔心火笼", "永夜冰冠"];
  const sockets = ["正中", "左翼", "右翼"];
  const names = ["石基", "立旗", "列炬", "加冕"];
  const benefits = [
    "立旗后，挑选猎技时可以换一批。",
    "每场会猎可换一批猎技 1 次，开放正中展座。",
    "每场可换猎技 2 次，增设左翼展座，猎市可移铸。",
    "会猎可带 1 技，换两批。开放移铸与全部展座，海岬可带 3 技。",
  ];
  const cost = [
    { marks: 0, cloth: 0, stock: [0, 0, 0, 0, 0] },
    { marks: 0, cloth: 0, stock: [0, 0, 0, 0, 0] },
    { marks: 1, cloth: 1, stock: [0, 0, 0, 0, 0] },
    { marks: 6, cloth: 3, stock: [18, 10, 0, 0, 24] },
  ];
  // The offer and the inspector share these values with the charge check.
  for (const price of cost) {
    Object.freeze(price.stock);
    Object.freeze(price);
  }
  Object.freeze(cost);
  // -2 follows the collection automatically, -1 deliberately leaves a
  // pedestal bare. Reserve hand-picked trophies before filling auto slots.
  const AUTO = -2,
    EMPTY = -1;
  function initial(hidden = false) {
    return {
      level: 0,
      hidden,
      frame: 0,
      base: 0,
      metal: 0,
      cut: 0,
      dye: 0,
      crest: 0,
      exhibits: [AUTO, AUTO, AUTO],
    };
  }
  const keys = Object.keys(initial());
  const integer = (n, lo, hi) => Number.isInteger(n) && lo <= n && n <= hi;
  const won = (s, i) => integer(i, 0, 2) && s.moot?.wins?.[i] > 0;
  const copy = (f) => ({ ...f, exhibits: f.exhibits.slice() });
  const rerolls = (s) => Math.min(2, s.flagstaff.level);
  function valid(s, f = s?.flagstaff) {
    if (
      !f ||
      typeof f !== "object" ||
      Object.keys(f).length !== keys.length ||
      !integer(f.level, 0, 3) ||
      typeof f.hidden !== "boolean" ||
      (f.level && f.hidden) ||
      !Array.isArray(f.exhibits) ||
      f.exhibits.length !== 3
    )
      return false;
    for (const [key, values] of Object.entries(styles)) {
      if (!integer(f[key], 0, values.length - 1)) return false;
    }
    for (let slot = 0; slot < 3; slot++) {
      const id = f.exhibits[slot];
      if (!integer(id, AUTO, 2) || (slot >= f.level && id !== AUTO)) return false;
      if (id >= 0 && (!won(s, id) || f.exhibits.indexOf(id) !== slot)) return false;
    }
    return true;
  }
  function display(s, f = s.flagstaff) {
    const available = [0, 1, 2].filter((id) => won(s, id) && !f.exhibits.includes(id));
    return f.exhibits.slice(0, f.level).map((id) => (id === AUTO ? (available.shift() ?? EMPTY) : id));
  }
  function place(s, f, slot, id) {
    if (!integer(slot, 0, f.level - 1) || !integer(id, AUTO, 2) || (id >= 0 && !won(s, id))) return false;
    const old = f.exhibits.indexOf(id);
    if (id >= 0 && old !== -1) f.exhibits[old] = f.exhibits[slot];
    f.exhibits[slot] = id;
    return true;
  }
  // Prepare a detached draft. A new visitor goes straight to the free first
  // design without creating a paid tier or changing the save on inspection.
  function design(s) {
    const f = copy(s.flagstaff);
    f.hidden = false;
    f.level = Math.max(1, f.level);
    return f;
  }
  function affordable(s, { marks, cloth, stock }) {
    return (
      integer(s.moot?.marks, marks, 9999) &&
      integer(s.pennants?.cloth, cloth, 999) &&
      stock.every((amount, i) => Number.isSafeInteger(s.stock?.[i]) && s.stock[i] >= amount)
    );
  }
  const stamp = (f) => JSON.stringify(keys.map((key) => f[key]));
  function quote(s, f) {
    if (!valid(s) || !valid(s, f) || !f.level) return null;
    const rise = f.level - s.flagstaff.level;
    if (rise < 0 || rise > 1) return null;
    const pay = cost[rise ? f.level : 0];
    const from = stamp(s.flagstaff),
      to = stamp(f);
    return { from, to, rise, pay, changed: from !== to, enough: affordable(s, pay) };
  }
  function apply(g, f, offer) {
    if (!g?.town || g.result || g.practice || !offer) return false;
    const s = g.s,
      q = quote(s, f);
    // A re-render, repeated click, competing design or newly spent materials
    // must not apply an obsolete offer. Background cloth income is harmless.
    if (!q?.changed || !q.enough || q.from !== offer.from || q.to !== offer.to) return false;
    s.moot.marks -= q.pay.marks;
    s.pennants.cloth -= q.pay.cloth;
    q.pay.stock.forEach((n, i) => (s.stock[i] -= n));
    s.flagstaff = copy(f);
    return true;
  }
  return {
    initial,
    valid,
    design,
    copy,
    quote,
    apply,
    rerolls,
    won,
    display,
    place,
    AUTO,
    EMPTY,
    styles,
    colors,
    schools,
    trophies,
    sockets,
    names,
    benefits,
    cost,
  };
})();
if (typeof module !== "undefined") module.exports = FrostFlagstaff;
