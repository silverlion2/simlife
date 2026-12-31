"use strict";
// No GPU required. Use real combat events, skinned actors, cloth, shaders'
// dynamic inputs and the same replay controls as the paired PC stage.
const run = require("./hallmark-rigs");
async function inspect() {
  await Art.ready();
  const S = FrostSparring,
    Stage = FrostSparringStage,
    F = Frost,
    A = FrostArsenal;
  const ensure = (v, msg) => {
    if (!v) throw Error(msg);
  };
  const report = { cases: 0, frames: 0, hits: 0, fx: 0, peak: 0, comparisons: 0 };
  const ok = (a) => !a || a.every(Number.isFinite);
  const audit = (clip, id) => {
    for (const { pose, wraps } of clip.rigs) {
      ensure(ok(pose) && wraps.every((p) => p.every(ok)), id + " joint or cloth");
    }
    for (const q of clip.effects.entries) {
      ensure(
        ok(q.matrix) && ok(q.copies) && ok(q.tints) && Number.isFinite(q.opacity),
        id + " debris transform"
      );
      for (const [key, a] of q.arrays) ensure(ok(a), id + " particle " + key);
      report.fx++;
    }
    report.frames++;
  };
  function compare(clip, other, id) {
    for (const [i, rig] of clip.rigs.entries()) {
      const pose = other.rigs[i].pose;
      for (let j = 0; j < pose.length; j++)
        ensure(Math.abs(pose[j] - rig.pose[j]) < 0.00001, id + " altered pose " + i + " joint " + j);
      for (const [w, p] of rig.wraps.entries())
        for (const [k, a] of p.entries()) {
          const b = other.rigs[i].wraps[w][k];
          ensure(
            a.every((x, j) => Math.abs(x - b[j]) < 0.00002),
            id + " altered cloth " + w + "/" + k
          );
        }
    }
    report.comparisons++;
  }
  const cases = [];
  for (let i = 0; i < 7; i++) cases.push([i, 0, i % 3], [i, 1, 0]);
  cases.push([0, 2, 0], [4, 2, 1], [6, 2, 2], [2, 3, 0], [4, 3, 1], [1, 3, 2]);
  for (const [arm, mode, target] of cases) {
    const s = F.initial(0);
    s.wins.fill(1);
    if (mode === 2) {
      s.equip = s.equip.map((piece, i) =>
        A.styled(
          FrostHallmark.sample({ ...piece, tier: 2, soul: i % 2 }, i % 5),
          i ? (i + arm) % 3 : arm,
          (arm + i) % 8
        )
      );
    } else s.equip = S.blade(s.equip, arm);
    const key = JSON.stringify(s);
    const id = [arm, mode, target].join("/");
    const host = { software: arm === 4, quality: arm === 2 ? "fast" : "fine", feedback: arm % 3 };
    const stage = Stage.lane(host, s, mode, target);
    for (let i = 0; i < Stage.frames; i++) stage.prepare();
    ensure(
      stage.view && !stage.ready && stage.bout.tick === 0,
      id + " startup should not solve the whole take"
    );
    ensure(stage.measure.first && stage.results.length === 9, id + " initial measurements");
    const twin =
      !arm || mode === 3 || mode === 2 || (arm === 6 && mode === 1)
        ? Stage.lane(host, s, mode, target)
        : null;
    if (twin) while (!twin.ready) twin.prepare();
    stage.light();
    let n = 0;
    for (const at of [0, 11, 6, 0, 14, 44, 24, 39, 64, 38, 92, 82, 90, 118, 1, 120, 145, 160, 144, 0]) {
      while (stage.bout.tick < at) stage.prepare();
      const stop = stage.bout.tick;
      const clip = stage.show(at, 1.6, n++ * 0.556, 1, at === 82);
      ensure(
        clip === stage.view.rewind.clips[at] && stage.bout.tick === stop,
        id + " seek moved simulation"
      );
      ensure(ok(stage.view.camera.matrixWorld.elements), id + " camera");
    }
    ensure(stage.ready && stage.bout.tick === 160, id + " playback stuck");
    const { bout: q, view: v, measure: m } = stage;
    ensure(JSON.stringify(q.tape) === JSON.stringify(m.tape), id + " changed damage");
    ensure(JSON.stringify(q.marks) === JSON.stringify(m.marks), id + " changed markers");
    ensure(JSON.stringify(q.result) === JSON.stringify(stage.results[0]), id + " changed totals");
    ensure(!q.g.pet && !v.companion, id + " included ally");
    ensure(stage.sounds.size > 0, id + " no contact audio");
    const tape = v.rewind;
    ensure(tape.clips.length === S.ticks + 1 && !tape.lead.length, id + " missing poses");
    ensure(tape.bytes <= FrostRewind.byteLimit, id + " pose budget");
    report.peak = Math.max(report.peak, tape.bytes);
    for (const [i, clip] of tape.clips.entries()) {
      ensure(Math.abs(clip.time - i / S.hz) < 1e-6, id + " time drift");
      audit(clip, id + " tick " + i);
      if (twin) compare(clip, twin.view.rewind.clips[i], id + " tick " + i);
    }
    for (const mark of q.marks) {
      const clip = stage.show(mark.tick, 1.48);
      if (clip.hit) ensure(stage.caption(mark.tick).length > 0, id + " missing caption");
      report.hits++;
    }
    ensure(JSON.stringify(s) === key, id + " modified player");
    stage.dispose();
    stage.dispose();
    twin?.dispose();
    ensure(!v.rewind && !stage.view && !stage.sounds.size, id + " unreleased film");
    report.cases++;
  }
  ensure(report.fx > 500 && report.hits > 70, "missing impact effects");
  return report;
}
if (require.main === module)
  run(inspect, "Verified paired duels and progressive replay").catch((e) => {
    console.error(e);
    process.exitCode = 1;
  });
module.exports = inspect;
