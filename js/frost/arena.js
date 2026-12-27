"use strict";
// The mainland arena has two routes. Build one fixed bill of enemies when
// leaving port. Level, inventory and the active weapon are deliberately
// absent, so a better drop or a timely counter always improves the odds.
const FrostArena = (() => {
  const echoRank = 4;
  const boss = [9.35, 4.51, 2.87];
  const patrol = [3, 2.02, 1.3];
  const pressure = [2.96, 2.12, 1.69];
  const vigil = [2.24, 2.88, 3.31];
  const escorts = [1.31, 1.78, 1.98];

  // A crew returning from the winter court has usually changed several
  // pieces. Bringing the original forest population straight back at
  // +36% per step barely lets the first keeper finish his opening swing.
  // Start at zero on rank I. The additional pressure saturates, leaving
  // the existing linear progression in charge of the long tail.
  function profile(zone, rank, follow = false) {
    const rise = rank - 1;
    const t = rise / (rise + 4.8);
    const pack = 1 + t * patrol[zone];
    const keeper = 1 + t * boss[zone];
    const light = 1 + Math.min(3, rise) * 0.079;
    function life(base, scale, bearing, floor) {
      const regular = Math.ceil(base * (1 + zone * 0.91) * (1 + rise * 0.36) * scale);
      if (!follow) return regular;
      // Keep the original torch run on opening night. Later the longer
      // route keeps a lead over the quick fight without multiplying two
      // complete difficulty curves together.
      const boosted = (bearing * light) / scale;
      return Math.ceil(regular * Math.max(floor, boosted));
    }
    const escort = escorts[zone];
    return {
      zone,
      rank,
      follow,
      encore: rank >= echoRank,
      risk: 1 + t * pressure[zone],
      hp: [
        life(91, pack, 1.02 * escort, 1.22),
        life(62, pack, 1.02 * escort, 1.22),
        life(750, keeper, vigil[zone], 1.52),
      ],
      creature: life(91, pack, 1.66 * escort, 1.46),
      bearer: life(91, pack, 2.11 * escort, 1.96),
    };
  }
  return { profile, echoRank };
})();
if (typeof module !== "undefined") module.exports = FrostArena;
