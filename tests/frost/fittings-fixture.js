"use strict";
// Stress fixtures are confined to tests. Do not ship a prefilled armory.
const F = require("../../js/frost/model");
const A = require("../../js/frost/arsenal");
function piece(slot, family = 1, seed = 1) {
  const item = { ...A.blank(slot), tier: 2 + Number(seed % 5 === 4), base: 9 + ((seed * 7) % 19) };
  const available = A.table.filter((m) => m.allowed.includes(slot));
  const mods = Array.from({ length: item.tier + 1 }, (_, i) => ({
    id: available[(i + seed) % available.length].id,
    rank: 1 + ((seed + i) % 5),
    roll: (seed * 3 + i * 37) % 101,
  }));
  item.imprint = {
    ...A.profile(item),
    family,
    mods,
    level: Math.max(1, seed % 43),
    skin: seed % A.names[slot].length,
    holes: seed % 4,
    stones: Array.from({ length: seed % 4 }, (_, i) => (seed + i) % 6),
  };
  if (family) item.name = A.sets[family].name + "·" + A.names[slot][item.imprint.skin];
  return item;
}
function locker(mode = 0) {
  const s = F.initial(1);
  for (let i = 0; i < 108; i++) {
    const slot = mode === 2 ? 4 : i % 12;
    const family = mode === 1 ? 1 + ((i * 7 + Math.floor(i / 12)) % 4) : 1;
    const item = piece(slot, family, i + 11);
    if (i % 9 === 0) item.locked = true;
    if (i % 11 === 0) item.soul = 1;
    (i < 36 ? s.bag : s.kits.chest).push(item);
  }
  return F.load(JSON.stringify(s), s.time);
}
module.exports = { piece, locker };
