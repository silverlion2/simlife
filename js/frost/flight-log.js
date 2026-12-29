"use strict";
// A take consists of a short list of steering changes, not screenshots.
// Record the input at the physics tick that consumes it. Rendering a
// missed ring or resuming a rehearsal can never redeem a real letter.
const FrostFlightLog = (() => {
  const Fly = typeof module !== "undefined" ? require("./airmail") : FrostAirmail;
  const hz = Fly.hz;
  const index = (a) => ({ state: structuredClone(a), row: 0 });
  function start(a) {
    return { length: 0, rows: [], cues: [], index: [index(a)] };
  }
  function record(log, a, seconds, input) {
    if (!a || a.end || !Number.isFinite(seconds) || seconds <= 0) return;
    const t = a.frame;
    const { axis, aim, strike } = input;
    const begin = a.events.length;
    Fly.step(a, seconds, input);
    const p = log.rows[log.rows.length - 1];
    if (p && p.tick === t) {
      // No new physics boundary was crossed on a very short frame.
      p.strike ||= strike;
      p.axis = axis;
      p.aim = aim;
    } else if (
      !p ||
      strike ||
      p.axis !== axis ||
      p.aim !== aim ||
      t - log.index.at(-1).state.frame >= hz * 4
    ) {
      if (t - log.index.at(-1).state.frame >= hz * 4) {
        // Index the *next* frame below, once its events are accounted for.
        log.next = true;
      }
      log.rows.push({ tick: t, axis, aim, strike });
    }
    log.length = a.time;
    for (let i = begin; i < a.events.length; i++) {
      const e = a.events[i];
      if (["miss", "hurt", "mail", "block", "strike"].includes(e.type))
        log.cues.push({ type: e.type, time: e.time });
    }
    if (log.next && a.frame > t && !a.end) {
      const anchor = index(a);
      anchor.state.events.length = 0;
      anchor.state.carry = 0;
      anchor.row = log.rows.length - 1;
      log.index.push(anchor);
      log.next = false;
    }
  }
  /** @param {{log:object,a:NonNullable<ReturnType<typeof Fly.create>>,row:number}|null} [cache] */
  function seek(log, time = 0, cache = null) {
    const frame = Math.round(Math.min(log.length, Math.max(0, time || 0)) * hz);
    let anchor = log.index[0];
    for (const i of log.index) {
      if (i.state.frame > frame) break;
      anchor = i;
    }
    const resume =
      cache && cache.log === log && cache.a.frame >= anchor.state.frame && cache.a.frame <= frame;
    const a = resume ? cache.a : structuredClone(anchor.state);
    let n = resume ? cache.row : anchor.row;
    const rows = log.rows;
    a.events.length = 0;
    while (a.frame < frame && !a.end) {
      while (n + 1 < rows.length && rows[n + 1].tick <= a.frame) n++;
      const p = rows[n];
      const end = Math.min(frame, rows[n + 1]?.tick ?? frame);
      Fly.step(a, (end - a.frame) / hz, {
        axis: p.axis,
        aim: p.aim,
        strike: p.strike && p.tick === a.frame,
      });
    }
    return { a, row: n, log };
  }
  function jump(log, time, direction) {
    const faults = log.cues.filter((p) => p.type === "miss" || p.type === "hurt");
    const steps = (faults.length ? faults : log.cues).map((p) => Math.max(0, p.time - 1.45));
    if (!steps.length) return direction > 0 ? log.length : 0;
    return direction > 0
      ? (steps.find((t) => t > time + 0.04) ?? steps[0])
      : (steps.reverse().find((t) => t < time - 0.04) ?? steps[0]);
  }
  return { start, record, seek, jump };
})();
if (typeof module !== "undefined") module.exports = FrostFlightLog;
