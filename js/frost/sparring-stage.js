"use strict";
// Solve every pose with the production actors and contact effects. Afterwards
// the two stages are random-access films of transforms, not two running games.
const FrostSparringStage = (() => {
  const S = FrostSparring,
    R = FrostRewind,
    T = Art.T;
  const stepTime = 1 / S.hz;
  function lane(host, s, mode, target) {
    let view, review, hall;
    const stops = new Map(),
      sounds = new Map(),
      frames = [],
      results = [];
    const bout = S.start(s, s.equip, mode, target, 0, (type, p) => {
      if (!view) return;
      view.event(type, p);
      if (type === "contact" && p.point) {
        const at = bout.tick + 1;
        const old = sounds.get(at);
        if (!old || old.hit.force < p.force)
          sounds.set(at, { hit: p, facet: FrostFX.contact.measured(p.point) });
      }
    });
    if (!bout) throw Error("无法开始这场对练");
    const g = bout.g;
    function record() {
      view.draw(bout.tick ? stepTime : 0, true);
      // The tapes share a simulation clock. Play the longer of the two
      // hit stops on the presentation clock without advancing either pose.
      if (view.hold) stops.set(bout.tick, view.hold);
      view.hold = 0;
      FrostCadence.reset(view);
    }
    function compose() {
      // A two-sided filter follows knockback without a camera jolt. It uses
      // only recorded positions, so scrubbing never builds up pan or zoom.
      for (const [i, a] of frames.entries()) {
        let x = 0,
          z = 0,
          w = 0,
          d = 0;
        for (let j = Math.max(0, i - 10); j <= Math.min(S.ticks, i + 10); j++) {
          const q = frames[j],
            k = 11 - Math.abs(i - j);
          x += q.x * k;
          z += q.z * k;
          d += q.d * k;
          w += k;
        }
        a.focus = { x: x / w, z: z / w, d: Math.max(d / w, a.d * 0.94) };
      }
    }
    // Score first, then solve the visible poses only as the playhead
    // reaches them. Input is deterministic and solving a mesh never runs
    // in the player's own World. This also makes an aborted film cheap.
    let measure;
    function prepare() {
      if (!measure) {
        const q = S.start(s, s.equip, mode, target);
        do {
          const {
            h,
            enemies: [f],
          } = q.g;
          const weight = mode === 3 ? 0.58 : 0.5;
          frames.push({
            x: h.x + (f.x - h.x) * weight,
            z: h.z + (f.z - h.z) * weight,
            d: Math.hypot(h.x - f.x, h.z - f.z),
          });
        } while (S.step(q));
        compose();
        measure = { result: q.result, marks: q.marks, first: q.first, tape: q.tape };
        results.push(q.result);
        return;
      }
      if (results.length < S.bouts) {
        results.push(S.run(s, s.equip, mode, target, results.length).result);
        return;
      }
      if (!view) {
        view = FrostView.exhibition(g, host);
        record();
        return;
      }
      if (bout.result) return;
      // Restore the exact live precision (incl. Euler branches and cloth
      // velocities) before extending a take the player has scrubbed.
      if (review) {
        R.close(view, review);
        review = null;
        view.frozen = null;
      }
      if (S.step(bout)) record();
      if (view.rewind?.clips.length !== bout.tick + 1) throw Error("试锋记录不完整");
    }
    function show(tick, aspect, angle = 0, zoom = 1, high = false) {
      if (tick > bout.tick) throw Error("尚未演算这一帧");
      if (!review && tick < bout.tick) {
        review = R.open(view);
        view.frozen = { review };
        review.pinned = true;
      }
      const clip = review ? R.seek(view, review, tick) : view.rewind.clips[tick];
      const { camera: cam } = view;
      const at = frames[tick].focus;
      const bear = angle + (mode === 3 ? 1.54 : 0.295);
      const distance = mode === 3 ? (target === 2 ? 8.08 : 7.15) : 6.34;
      const range =
        (Math.max(distance, (at.d + (mode === 3 ? 3.29 : 2.25)) / (0.526 * aspect)) +
          (high ? 0 : 0.7) * Math.sin(angle) ** 2) /
        zoom;
      const lift = high ? 0.826 : 0.258;
      const flat = Math.cos(lift) * range;
      const eye = high ? 1.07 : mode === 3 ? (target === 2 ? 1.27 : 1.21) : 1.29;
      cam.aspect = aspect;
      cam.position.set(
        at.x + Math.sin(bear) * flat,
        eye + Math.sin(lift) * range,
        at.z + Math.cos(bear) * flat
      );
      cam.lookAt(at.x, eye, at.z);
      cam.updateProjectionMatrix();
      cam.updateMatrixWorld();
      hall?.step(clip.time);
      return clip;
    }
    function dispose() {
      if (!view) return;
      hall?.dispose();
      hall = null;
      R.close(view, review);
      R.forget(view);
      view.clearRacks();
      Art.release(view.ring);
      Art.release(view.scene);
      view = review = null;
      sounds.clear();
    }
    return {
      s,
      bout,
      results,
      sounds,
      stops,
      prepare,
      show,
      dispose,
      get view() {
        return view;
      },
      get frame() {
        return results.length + Number(!!view);
      },
      get measure() {
        return measure;
      },
      get ready() {
        return !!bout.result;
      },
      caption(tick) {
        const hit = view?.rewind?.clips[tick]?.hit;
        return hit ? FrostReview.caption(hit) : "";
      },
      light() {
        hall ??= FrostSparringHall.light(view.scene);
      },
    };
  }
  // Borrow the detached studio surface, including on software GL. Save its
  // state because a live outfit or forging preview may be underneath us.
  function studio(host, parent) {
    host.inspection?.detach();
    const gl = (host.studio ??= new T.WebGLRenderer({ antialias: !host.software, alpha: true }));
    const canvas = gl.domElement,
      style = canvas.style.cssText;
    const prev = {
      size: gl.getSize(new T.Vector2()),
      box: gl.getViewport(new T.Vector4()),
      clip: gl.getScissor(new T.Vector4()),
      test: gl.getScissorTest(),
      clear: gl.getClearColor(new T.Color()),
      alpha: gl.getClearAlpha(),
      auto: gl.autoClear,
      mark: canvas.getAttribute("aria-hidden"),
    };
    canvas.style.cssText = "display:block;width:100%;height:100%";
    canvas.setAttribute("aria-hidden", "true");
    parent.prepend(canvas);
    gl.autoClear = true;
    gl.setClearColor(0x06090c, 1);
    gl.setScissorTest(true);
    function render(lanes, tick, camera, still = false) {
      const rect = parent.getBoundingClientRect();
      const scale = host.quality === "fine" ? 2 : host.quality === "fast" ? 1 : 1.36;
      const cap =
        host.software && host.quality !== "fine"
          ? still
            ? host.quality === "fast"
              ? 640
              : 1024
            : 485
          : host.quality === "fast"
            ? 640
            : still
              ? 1920
              : 1350;
      const width = Math.max(
        1,
        Math.min(cap, Math.round(rect.width * 0.5 * Math.max(devicePixelRatio, scale)))
      );
      const aspect = rect.width / Math.max(1, 2 * rect.height);
      const height = Math.max(1, Math.round(width / Math.max(0.35, aspect)));
      if (canvas.width !== width * 2 || canvas.height !== height) gl.setSize(width * 2, height, false);
      for (let i = 0; i < 2; i++) {
        const side = lanes[i];
        side.show(tick, aspect, camera.angle, camera.zoom, camera.high);
        gl.setViewport(i * width, 0, width, height);
        gl.setScissor(i * width, 0, width, height);
        gl.render(side.view.scene, side.view.camera);
      }
    }
    function release() {
      canvas.remove();
      canvas.style.cssText = style;
      if (prev.mark == null) canvas.removeAttribute("aria-hidden");
      else canvas.setAttribute("aria-hidden", prev.mark);
      gl.setSize(prev.size.x, prev.size.y, false);
      gl.setViewport(prev.box);
      gl.setScissor(prev.clip);
      gl.setScissorTest(prev.test);
      gl.setClearColor(prev.clear, prev.alpha);
      gl.autoClear = prev.auto;
      gl.renderLists.dispose();
    }
    return { render, release };
  }
  return { lane, studio, frames: 1 + S.bouts };
})();
