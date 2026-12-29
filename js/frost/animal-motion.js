"use strict";
// Presentation-only dynamics. Build one steering controller per skeleton.
// Rates are in radians per second and all sampling times are in seconds.
Art.animalMotion = (() => {
  // Settle an offset and its rate together. The exact critically damped
  // solution gives the same response to a step at PC and capture rates.
  function spring(axis, aim, dt, frequency) {
    const x = axis.p - aim,
      c = axis.v + frequency * x;
    const attenuation = Math.exp(-dt * frequency);
    axis.p = aim + (x + dt * c) * attenuation;
    axis.v = (axis.v - dt * frequency * c) * attenuation;
  }
  // Delayed load through muscle, spring steel or the flight feathers.
  // Integrate both position and velocity analytically so the return
  // can cross neutral even when rendering every other simulation tick.
  function rebound(axis, aim, dt, rate, damping) {
    const x = axis.p - aim,
      s = Math.sin(rate * dt),
      c = Math.cos(rate * dt),
      decay = Math.exp(-damping * dt),
      b = (axis.v + damping * x) / rate;
    axis.p = aim + decay * (x * c + b * s);
    axis.v = decay * (axis.v * c - (damping * b + rate * x) * s);
  }
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  // Return a local yaw offset under an immutable combat bearing. Slow
  // tracking needs no extra lag. After a snap the damped offset brings
  // the body around the shorter arc. A caller can ease lock from zero to
  // one during wind-up to seat attack sockets on their authored lane.
  function steer(rate, direct = 4) {
    const bearing = { p: 0, v: 0 };
    const out = { angle: 0, lag: 0, pivot: 0, spin: 0, dt: 0, reset: true };
    let then = -Infinity,
      heading = 0,
      previousLock = 0;
    return (angle, t, lock = 0, reset = false) => {
      const dt = t - then;
      // A facet query may draw the same instant again. Expose zero
      // integration time but retain the sampled angular velocity.
      if (!reset && !dt && angle === heading && lock === previousLock) {
        out.dt = 0;
        out.reset = false;
        return out;
      }
      const change = wrap(angle - heading);
      then = t;
      heading = angle;
      previousLock = lock;
      out.reset = reset || dt < 0 || dt > 0.315;
      out.dt = out.reset ? 0 : dt;
      if (out.reset || lock >= 1) {
        bearing.p = bearing.v = 0;
      } else if (Math.abs(change) > dt * direct || Math.abs(bearing.p) + Math.abs(bearing.v) > 0.0001) {
        if (change) bearing.p = wrap(bearing.p - change);
        if (dt > 0) spring(bearing, 0, dt, rate);
      } else bearing.p = bearing.v = 0;
      out.lag = bearing.p * (1 - Math.max(0, Math.min(1, lock)));
      const facing = angle + out.lag;
      out.pivot = out.dt ? wrap(facing - out.angle) : 0;
      out.spin = out.dt ? out.pivot / out.dt : 0;
      out.angle = facing;
      return out;
    };
  }
  return { spring, rebound, steer, wrap };
})();
