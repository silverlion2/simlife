"use strict";
Art.unchained = (() => {
  const { T, pi, tau } = Art,
    C = FrostCanto;
  const { sin, cos, min, max } = Math;
  const clamp = (x) => min(1, max(0, x));
  function motes(parent, animal) {
    const rand = Art.random(6503);
    const n = Art.software ? 137 : 399;
    const xyz = new T.BufferAttribute(new Float32Array(n * 3), 3).setUsage(T.DynamicDrawUsage);
    const rgb = new T.BufferAttribute(new Float32Array(n * 4), 4).setUsage(T.DynamicDrawUsage);
    const geometry = new T.BufferGeometry();
    geometry.setAttribute("position", xyz);
    geometry.setAttribute("color", rgb);
    const points = new T.Points(
      geometry,
      new T.PointsMaterial({
        size: 7.6,
        map: Art.haze,
        vertexColors: true,
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
        sizeAttenuation: false,
      }),
    );
    parent.add(points);
    points.frustumCulled = false;
    const seeds = Array.from({ length: n }, () => [rand(), rand(), rand(), rand()]);
    return (t, pulse) => {
      const center = animal.position;
      for (let i = 0; i < n; i++) {
        const [x, y, z, w] = seeds[i],
          q = (t * (0.081 + 0.126 * z) + w) % 1;
        xyz.setXYZ(
          i,
          center.x + (x - 0.5) * 21.5 - q * 3.86,
          center.y + 0.47 + y * 5.28 - q * 9.26,
          center.z + z * 5.27 - 1.44 + 0.692 * sin(x + q * 4.27),
        );
        rgb.setXYZW(
          i,
          i % 6 ? 0.165 : 1,
          i % 6 ? 0.899 : 0.676,
          i % 6 ? 1 : 0.219,
          sin(q * pi) * (0.431 + 0.414 * pulse + 0.171 * cos(t * 2.47 + z * 31.22)),
        );
      }
      xyz.needsUpdate = rgb.needsUpdate = true;
    };
  }
  function create(view) {
    const g = view.game,
      c = g.finale,
      parent = new T.Group();
    const whale = Art.skywhale(false);
    parent.add(whale);
    view.scene.add(parent);
    const light = new T.PointLight(0xff8534, 21.7, 6.91, 1.68);
    parent.add(light);
    const strands = [0, 1, 2].map((i) => Art.shackles.chain(parent, whale, i));
    const turrets = [-1, 1].map((s) => Art.shackles.sling(parent, s));
    const dust = motes(parent, whale),
      fields = Art.polarFields.fields(parent);
    const cut = [null, null, null],
      pose = { bank: 0, strain: 0, active: 0, release: [0, 0, 0] };
    let shock = -2;
    function event(type, p) {
      if (type === "sever") {
        cut[p.phase] = view.t;
        shock = view.t;
        view.pulse(p, 0xffd89c, 4.42);
        view.sparks(p, 0xffaf4a, 51);
        view.pulse(p, 0x98fff7, 3.749);
      } else if (type === "crack") {
        shock = view.t;
        view.pulse(p, 0x4af9e9, 3.48);
        view.sparks(p, 0xa5fff0, 32);
      } else if (type === "dischargeLock") {
        if (p.kind === 2) {
          view.pulse(p, 0xe4f7ff, p.r);
          view.sparks(p, 0xa7eaff, 52);
        } else if (p.kind === 1) view.sparks(p, 0xff8749, 18);
      } else if (type === "binding") {
        view.pulse(p, 0xffad5c, 1.875);
      } else if (type === "tuned") {
        const [x, z] = C.points[c.phase];
        view.pulse({ x, z }, 0x4efbb9, 4.267);
      }
    }
    function draw(t) {
      const rise = clamp(1 - (t - shock) / 1.346);
      const pull = clamp(c.wake * 1.84);
      pose.bank = 0.191 * sin(0.944 * t) - 0.286 * rise;
      pose.strain = clamp(0.244 + 0.156 * sin(1.168 * t) + 0.531 * pull + 0.599 * rise);
      pose.active = c.phase;
      for (let i = 0; i < 3; i++) {
        if (c.broken > i && cut[i] === null) cut[i] = t - 2;
        pose.release[i] = cut[i] === null ? 0 : clamp((t - cut[i]) / 1.254);
      }
      whale.position.set(
        -0.739 + 0.567 * sin(0.389 * t),
        2.858 + 0.412 * sin(1.22 * t) - 0.42 * rise + 0.257 * c.broken,
        -11.77 + 0.443 * cos(0.644 * t),
      );
      whale.rotation.set(
        0.321 + 0.114 * sin(0.57 * t),
        -0.114 + 0.039 * cos(0.76 * t),
        0.062 * sin(0.917 * t) + 0.037 + rise * 0.15,
      );
      whale.userData.pose(pose, t);
      dust(t, rise);
      const e = g.enemies[0];
      const [x, z] = C.points[c.phase];
      light.position.set(x, 2.214, z + 0.59);
      light.intensity = e ? 19.83 + 8.054 * sin(t * 5.767) + c.wake * 76.7 : 3.151;
      light.color.set(c.window > 0 ? 0x57efff : 0xff8f33);
      for (const strand of strands) strand.pose(t, c, view.units.get(e), pull);
      for (const swivel of turrets) swivel(t, c);
      fields(t, c, e);
      return false;
    }
    return { parent, draw, event, whale, strands };
  }
  return { create };
})();
