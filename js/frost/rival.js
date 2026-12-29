"use strict";
// A race is still a live hunt. The trace owns no colliders, skills,
// equipment, loot rolls or state in the campaign. Old loadouts are
// display-only. A rematch goes through the same entry checks as a new run.
const FrostRival = (() => {
  const P = typeof module !== "undefined" ? require("./pacesetter") : FrostPacesetter;
  const Tour = typeof module !== "undefined" ? require("./tour") : FrostTour;
  const J = typeof module !== "undefined" ? require("./journal") : FrostJournal;
  const Log = typeof module !== "undefined" ? require("./wake-log") : FrostWakeLog;
  function reference(s, index, compare = -1) {
    const r = s.fights[index];
    if (!r?.pace) return null;
    const usable = (x) => x?.pace && r !== x && Log.matching(r, x);
    const b = s.fights[compare];
    return usable(b) ? b : (s.fights.find(usable) ?? null);
  }
  function start(g, record) {
    if (!g.town || g.result || !record?.pace || !g.s.fights.includes(record) || !J.valid([record]))
      return false;
    const line = P.read(record);
    if (!line) return false;
    const { standard, hard, picks } = J.readHunt(record.hunt);
    const entered =
      record.mode === 14
        ? g.enterGale(
            record.tier,
            standard,
            picks.map((v) => v.id)
          )
        : g.enterMoot(record.zone, record.tier, standard, !!hard, record.pace.keep ?? -1);
    if (entered && record.tour) Tour.practice(g, record.tour[0]);
    if (entered) g.moot.rival = { record, line, hide: false };
    return entered;
  }
  function retry(g) {
    const m = g.moot;
    if (!m || !g.result || g.town) return false;
    if (m.tour && !m.tour.echo) return Tour.retry(g);
    const cape = !!g.gale;
    g.home();
    const start = cape
      ? g.enterGale(m.rank, m.standard, m.learned)
      : g.enterMoot(m.zone, m.rank, m.standard, m.hard, m.keep);
    // A retry retains the challenge even if the original was the
    // oldest of the six entries and completing the race retired it.
    if (start && m.tour?.echo) Tour.practice(g, m.tour.leg);
    if (start && m.rival) g.moot.rival = m.rival;
    return start;
  }
  function compare(old, now) {
    return old >= 0 && now >= 0 ? now - old : null;
  }
  function board(g) {
    const m = g.moot,
      r = m?.rival;
    if (!r) return null;
    const line = r.line,
      ends = P.ends(g);
    const ms = Math.round(1000 * g.time);
    const stage = g.gale ? g.gale.phase : g.wave - 1;
    const splits = line.ends.map((t, i) => compare(t, ends[i]));
    const lost = r.record.result !== 1;
    // A defeated run has no finish. Show its last instant without
    // presenting a past death as a personally unbeaten finish time.
    const target = line.ends[stage];
    return {
      ms,
      stage,
      splits,
      lost,
      ends,
      target,
      last: stage > 0 ? splits[stage - 1] : null,
      expired: ms >= line.duration,
      remaining: (target >= 0 ? target : line.duration) - ms,
      lastStage: target < 0 || stage === 2,
    };
  }
  return { reference, start, retry, board };
})();
if (typeof module !== "undefined") module.exports = FrostRival;
