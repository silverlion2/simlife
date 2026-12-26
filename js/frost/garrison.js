"use strict";
// Assembly of a fresh suit can take several frames on a laptop. The three
// mainland waves have a known cast. Fit the later ranks behind the loading
// scene, before combat time starts. No enemies are put in the world here.
Art.garrison = (game) => {
  if (!Art.vespers.arena(game) || game.wave !== 1 || game.result) return null;
  const { zone, rank } = game;
  const jobs = [1, 2, 3].flatMap((wave) =>
    Frost.lineup(zone, rank, wave).map(({ kind, creature }) => ({ wave, kind, creature, model: null })),
  );
  let built = 0;
  return {
    get pending() {
      return built < jobs.length;
    },
    get count() {
      return built;
    },
    total: jobs.length,
    prepare() {
      if (built === jobs.length) return;
      const job = jobs[built];
      job.model = Art.contours.actor(() =>
        job.creature ? Art.creature(job.creature) : Art.warrior(job.kind, zone),
      );
      built++;
    },
    take(e) {
      if (e.elite || e.mimic || e.tutor != null || zone !== game.zone || rank !== game.rank) return null;
      const slot = jobs.find(
        (q) => q.model && q.wave === game.wave && q.kind === e.kind && q.creature === e.creature,
      );
      if (!slot) return null;
      // From here on the scene owns this one actor, including its breakable
      // plates, footprints, stuck arrows and any subsequent fall.
      const model = slot.model;
      slot.model = null;
      return model;
    },
    release() {
      for (const slot of jobs) {
        if (slot.model) Art.release(slot.model);
        slot.model = null;
      }
      built = jobs.length;
    },
  };
};
