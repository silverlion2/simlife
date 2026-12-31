"use strict";
// The field lens keeps the true world scale. Decrease pitch by moving the
// camera on its boom, preserving vertical reach, picking and the shadow map.
// Distant ship, road and city vistas have their own compositions.
Art.vespers = (() => {
  const { PI, sin, cos, hypot } = Math;
  const length = hypot(19 - 0.77, 23);
  function lens(degrees) {
    const pitch = (degrees * PI) / 180;
    return Object.freeze({
      rise: 0.77 + sin(pitch) * length,
      run: cos(pitch) * length,
      floor: sin(pitch),
      standing: cos(pitch),
    });
  }
  const original = lens((Math.atan2(18.23, 23) * 180) / PI);
  const court = lens(31.65);
  // Give a mailed figure in a room the same stature as in a field
  // duel. Preserve the span along the paving so the next doorway and
  // its floor signals stay in view. No world axes or rigs are scaled.
  const gallery = lens(32.45);
  const galleryHeight = 14.76;
  const quay = lens(32.54),
    townHeight = 13.12;
  // The baked software panorama is an orthographic projection at this
  // exact inclination. Never mix a new camera with an older skyline.
  const profile = () => [quay.rise, quay.run, townHeight].map((n) => n.toFixed(4)).join("/");
  const arena = (g) =>
    !g.town &&
    !g.range &&
    g.zone >= 0 &&
    g.zone <= 2 &&
    !g.raid &&
    !g.gale &&
    !g.abbey &&
    !g.prism &&
    !g.practice &&
    !g.trail &&
    !g.delve &&
    !g.boarding &&
    !g.caravan &&
    !g.vigil &&
    !g.finale &&
    !g.wreck &&
    !g.siege;
  const view = (g, building = false) => {
    if (g.town) return building ? original : quay;
    if (g.trail || g.delve) return gallery;
    return g.abbey || arena(g) ? court : original;
  };
  // The same projected opening for a portcullis and the portico over
  // a street. An arch may be fifteen metres down the lane. Reveal only
  // its fragments which are closer than the knight at that pixel.
  const aperture = `
    float streetCover(vec3 p,vec2 base,float height){
      vec3 q=mat3(viewMatrix)*(p-vec3(base.x,0.,base.y));
      vec3 up=viewMatrix[1].xyz;
      float h=dot(q.xy,up.xy)/max(.01,dot(up.xy,up.xy));
      if(q.z<=up.z*h)return 0.;
      float d=length(q.xy-clamp(h,.46,height)*up.xy);
      return 1.-smoothstep(.821,1.459,d);
    }
    float streetGrain(){
      return fract(dot(gl_FragCoord.xy,vec2(.7548777,.5698403)));
    }
  `;
  // Cool skylight and the edge from the apse are separate from the light
  // washing the face of the knight. Burning baskets are local emitters.
  const vaults = [
    {
      sky: 0x9aaab8,
      soil: 0x674631,
      fill: 0.78,
      sun: 0xe8ceaa,
      power: 1.56,
      key: [-11, 12, 4],
      moon: 0xb4cdc9,
      edge: 1.71,
      rim: [3, 5, -11],
      fog: 0x253437,
      fire: 0xff933d,
      spark: 0xfdb45c,
      radius: 7.83,
      strength: 41,
    },
    {
      sky: 0xb0b3cb,
      soil: 0x73391f,
      fill: 0.678,
      sun: 0xd2dced,
      power: 1.42,
      key: [-9, 16, 6],
      moon: 0xff9555,
      edge: 2.34,
      rim: [5, 5, -9],
      fog: 0x402824,
      fire: 0xff611c,
      spark: 0xff7631,
      radius: 8.39,
      strength: 48,
    },
    {
      sky: 0xacbdd0,
      soil: 0x625d63,
      fill: 0.81,
      sun: 0xe4d4c0,
      power: 1.44,
      key: [-11, 15, 5],
      moon: 0x8ebced,
      edge: 1.92,
      rim: [2, 4, -8],
      fog: 0x2a394a,
      fire: 0xffac68,
      spark: 0xffd9a4,
      radius: 7.17,
      strength: 39,
    },
  ];
  function ignite(v) {
    const g = v.game;
    if (!arena(g)) return;
    const q = vaults[g.zone];
    v.sky.color.set(q.sky);
    v.sky.groundColor.set(q.soil);
    v.sky.intensity = q.fill;
    v.sun.color.set(q.sun);
    v.sun.intensity = q.power;
    v.sun.position.set(...q.key);
    v.rim.color.set(q.moon);
    v.rim.intensity = q.edge;
    v.rim.position.set(...q.rim);
    v.scene.fog.color.set(q.fog);
    if (v.scene.background?.isColor) v.scene.background.set(q.fog);
    for (const bulb of v.scene.children) {
      if (!bulb.isPointLight) continue;
      bulb.color.set(bulb.position.z < 0 ? q.fire : q.spark);
      bulb.distance = q.radius;
      bulb.intensity = q.strength;
      // Place the light on the inner lip of the stone plinth.
      bulb.position.x *= 1.069;
      bulb.position.z *= 1.053;
      bulb.position.y = 2.33;
    }
  }
  return {
    arena,
    view,
    ignite,
    original,
    court,
    gallery,
    galleryHeight,
    vaults,
    quay,
    townHeight,
    profile,
    aperture,
  };
})();
