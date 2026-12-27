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
  // A blank has no pose, hit reactions or scripts yet. Copy only the
  // untrimmed armour pieces. Every soldier gets a fresh skeleton and
  // separate buffers before fitting and articulation move any vertices.
  function issue(blank) {
    const joints = new Map();
    function duplicate(piece) {
      // The skirt and hem refer to actual pivots, which can't be copied
      // through Object3D's JSON userData round trip.
      let own;
      if (piece.isGroup) {
        own = new Art.T.Group();
        own.position.copy(piece.position);
        own.quaternion.copy(piece.quaternion);
        own.scale.copy(piece.scale);
      } else {
        own = piece.clone(false);
        if (piece.isMesh) own.geometry = Art.contours.blank(piece.geometry);
        if (piece.isSprite) own.material = piece.material.clone();
      }
      joints.set(piece, own);
      for (const child of piece.children) own.add(duplicate(child));
      return own;
    }
    const local = (source) => joints.get(source);
    const upper = duplicate(blank.upper);
    const { flaps, hem } = blank.upper.userData;
    upper.userData.flaps = flaps.map(local);
    if (hem) upper.userData.hem = local(hem);
    const legs = blank.legs.map(({ thigh, shin, ankle, shoe }) => ({
      thigh: duplicate(thigh),
      shin: local(shin),
      ankle: local(ankle),
      shoe: local(shoe),
    }));
    const arms = blank.arms.map(({ upper, lower, weapon, hasShield, fist }) => ({
      upper: duplicate(upper),
      lower: local(lower),
      weapon: local(weapon),
      hasShield,
      fist: local(fist),
    }));
    return { upper, legs, arms };
  }
  const stocks = new Map();
  function uniform(kind, forge) {
    const blank = stocks.get(kind) || forge();
    // The last matching soldier can take the original blank. A boss
    // appears only once, so this also avoids cloning boss equipment.
    if (!jobs.some((job, i) => i > built && !job.creature && job.kind === kind)) {
      stocks.delete(kind);
      return blank;
    }
    stocks.set(kind, blank);
    return issue(blank);
  }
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
        job.creature ? Art.creature(job.creature) : Art.warrior(job.kind, zone, [], false, null, { uniform }),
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
      stocks.clear();
      built = jobs.length;
    },
  };
};
