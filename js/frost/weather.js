"use strict";
// The same moving pressure field drives the forecast, visibility, ripples,
// foliage, catchments and stereo patter. One continuous island clock. No
// weather rolls on load and no dependency on frame count or display mode.
const FrostWeather = (() => {
  const R = typeof module !== "undefined" ? require("./reach") : FrostReach;
  const { sin, cos, hypot, abs, max, min, PI } = Math;
  const tau = 2 * PI;
  const cycle = 1260;
  const wrap = (x) => x - Math.floor(x);
  function ease(a, b, x) {
    const t = min(1, max(0, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  }
  // The front crosses from west to east. Bound its speed away from zero
  // even while it bends north, so the innkeeper can give a precise time.
  function phase(x, z, sun) {
    return (
      3 * sun -
      0.46 -
      0.00225 * x -
      0.00067 * z +
      0.052 * sin(tau * sun + 0.016 * z) +
      0.021 * cos(0.036 * x - 0.018 * z)
    );
  }
  // Fade through the actual biome thresholds, including both turns in the
  // snowy ridge. A flying observer should never switch skies at a seam.
  function climate(x, z) {
    const snow = max(
      ease(-6.2, 6.2, -34 + 6 * sin(x * 0.08) - z) * ease(-7, 7, 16 - x),
      ease(-8, 8, -52 - x) * ease(-6.2, 6.2, -6 + 6 * sin(x * 0.17) - z)
    );
    const ash = ease(-8, 8, x - 33 - cos(z * 0.1) * 6) * ease(-7, 7, 12 + 8 * sin(x * 0.09) - z);
    return { snow, ash };
  }
  function name(w) {
    if (w.snow > 0.14) return w.snow > 0.7 ? "风雪" : "飞雪";
    if (w.ash > 0.14) return w.ash > 0.7 ? "灰烬风" : "浮灰";
    if (w.rain > 0.14) return w.rain > 0.68 ? "阵雨" : "小雨";
    if (w.mist > 0.48) return "薄雾";
    if (w.cloud > 0.56) return "多云";
    if (w.damp > 0.36) return "雨歇";
    return "晴";
  }
  function sample(x, z, sun) {
    const t = tau * sun,
      f = phase(x, z, sun) * tau,
      pressure = cos(f);
    const cloud = ease(-0.22, 0.96, pressure);
    const shower = ease(0.556, 0.951, pressure);
    const climateMix = climate(x, z);
    const wet = 1 - climateMix.snow - climateMix.ash;
    const rain = shower * wet,
      snow = shower * climateMix.snow,
      ash = shower * climateMix.ash;
    const damp = max(rain, ease(0.118, 0.853, cos(f - 0.514)) * wet);
    const drift = sin(t * 7 + 0.038 * z);
    const direction = 0.264 + 0.29 * cos(t * 4 + 0.025 * z) + 0.083 * drift;
    const gust =
      0.126 +
      0.585 * cloud +
      0.134 * (0.5 + 0.5 * sin(31 * t - 0.142 * x)) +
      0.145 * (0.5 + 0.5 * cos(88 * t + 0.117 * z));
    const windX = cos(direction) * gust,
      windZ = sin(direction) * gust;
    const bank = ease(-3, 18, R.water(x, z));
    const dawn = ease(0.717, 0.998, cos(t - 3.025));
    const mist = min(
      1,
      dawn * (1 - 0.676 * bank) * (0.62 + 0.25 * cos(f)) + 0.396 * rain + 0.577 * snow + 0.251 * ash
    );
    return { rain, snow, ash, mist, cloud, damp, gust, windX, windZ, shelter: 0 };
  }
  function shelter(g, p) {
    if (p.y > 4 || g.range?.scout === p) return 0;
    const tent = g.range?.pitch || g.s?.range?.tent;
    let cover = 0;
    if (tent) {
      const c = cos(tent.angle),
        s = sin(tent.angle),
        x = p.x - tent.x,
        z = p.z - tent.z;
      const w = abs(x * c - z * s),
        d = abs(z * c + x * s);
      cover = 1 - ease(-0.05, 0.43, max(w - 1.66, d - 1.34));
    }
    for (const site of R.sites) {
      if (site.kind !== "inn" && site.kind !== "harbor") continue;
      if (abs(site.x - p.x) > 7 || abs(site.z - p.z) > 7) continue;
      cover = max(cover, 1 - ease(0.71 * site.r, 1.07 * site.r, hypot(site.x - p.x, site.z - p.z)));
    }
    return cover;
  }
  function at(g, wearer = false) {
    if (!Number.isFinite(g.range?.sun))
      return {
        rain: 0,
        snow: 0,
        ash: 0,
        mist: 0,
        cloud: 0,
        damp: 0,
        gust: 0,
        windX: 0,
        windZ: 0,
        shelter: 0,
      };
    const p = wearer ? g.h : g.range.pitch || g.range.scout || g.h;
    const w = sample(p.x, p.z, g.range.sun);
    const gale = g.range.gust;
    if (gale && gale.mix > 0) {
      const k = gale.mix * gale.mix * (3 - 2 * gale.mix);
      for (const field of ["rain", "snow", "ash", "cloud", "mist", "damp", "gust", "windX", "windZ"])
        w[field] += (gale.front[field] - w[field]) * k;
    }
    w.shelter = shelter(g, p);
    return w;
  }
  // Surface history lives on the renderer's patch, not in the campaign.
  // Time comes from the overland simulation. A new camera, a redraw or
  // a high-resolution still sees the same deposits as the live frame.
  function deposits(d, weather, clock, sun) {
    const now = Number.isFinite(clock) ? clock : 0;
    if (!Number.isFinite(sun)) sun = 0;
    const offset = sun - d.sun - (now - d.time) / cycle;
    const jumped = !Number.isFinite(d.time) || now < d.time || abs(offset - Math.round(offset)) > 1e-5;
    const dt = now - d.time;
    if (!jumped && dt === 0) return d;
    d.time = now;
    d.sun = sun;
    const { rain, snow, ash, damp, windX, windZ, shelter: roof } = weather;
    d.cover = roof;
    const open = 1 - roof;
    // The ridges of the plates stay wet after a shower. The tent
    // stops new deposits. Rain washes off ash and thaws exposed snow.
    const approach = (old, goal, gain, loss) => {
      if (jumped) return goal;
      const v = goal + (old - goal) * Math.exp(-dt * (old < goal ? gain : loss));
      return goal === 0 && abs(v) < 0.0005 ? 0 : v;
    };
    d.water = approach(d.water, open * (0.84 * rain + 0.16 * damp), 0.92, 0.092 + 0.144 * roof);
    d.snow = approach(d.snow, open * snow, 0.382, 0.143 + 0.48 * rain + 0.098 * roof);
    d.ash = approach(d.ash, open * ash, 0.274, 0.081 + 0.57 * rain + 0.051 * roof);
    d.cross = approach(d.cross, windX, 0.777, 0.777);
    d.down = approach(d.down, windZ, 0.777, 0.777);
    return d;
  }
  // Find the next crest or clearing. This is only the daylight dial, not a
  // simulation fast-forward: waiting never advances loot, travel or combat.
  function watch(x, z, sun, showers) {
    const now = phase(x, z, sun);
    const peak = Math.ceil(now - (showers ? 0 : 0.5) + 1e-8) + (showers ? 0 : 0.5);
    let a = sun,
      b = sun + 0.44;
    for (let i = 0; i < 27; i++) {
      const m = (a + b) * 0.5;
      if (phase(x, z, m) < peak) a = m;
      else b = m;
    }
    return wrap((a + b) * 0.5);
  }
  function forecast(x, z, sun) {
    const here = sample(x, z, sun);
    // Offer the clearing as soon as the HUD actually shows any
    // precipitation, including light drizzle and mixed fronts.
    const incoming = max(here.rain, here.snow, here.ash) <= 0.14;
    const until = watch(x, z, sun, incoming);
    const next = sample(x, z, until);
    return {
      now: name(here),
      next: name(next),
      time: until,
      incoming,
      seconds: Math.ceil(wrap(until - sun) * cycle),
    };
  }
  return { at, sample, deposits, name, climate, cycle, watch, forecast };
})();
if (typeof module !== "undefined") module.exports = FrostWeather;
