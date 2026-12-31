"use strict";
// One instanced draw for airborne drops and the expanding rings when they
// hit the sound. Each seed has a world-space landing point. Orbiting the
// camera never drags a sheet of precipitation across the player's face.
Art.squall = (() => {
  const { T } = Art;
  const { min, max, abs, cos, sin } = Math;
  const vertex = `
  uniform vec3 wander;
  uniform vec4 squall, canopies, snowWind;
  uniform vec3 bridgeDeck;
  uniform vec4 lodge;
  uniform vec3 pitched;
  uniform float breeze;
  attribute vec4 seed;
  varying vec2 glyph;
  varying vec4 ink;
  varying float impact, flakes;

  // Bounded seed rotation. Only the landing site of the next drop
  // changes. Do not re-roll an existing arc as the observer moves.
  vec2 place(vec2 p,float cycle){
    vec2 d=fract(p*vec2(7.813,4.879)+vec2(.73781,.31937)*cycle);
    return p+(d-.5)*.224;
  }
  void main() {
    glyph=position.xy;
    float shower=squall.x;
    // Select a material once per seed. Varying the actual fall speed
    // in a border blend would rewind thousands of drops on a long trip.
    float kind=fract(428.17*seed.z+71.057*seed.w);
    flakes=step(kind,squall.y);
    float cinder=step(1.-squall.z,kind)*(1.-flakes);
    shower*=smoothstep(0.,.024,min(abs(kind-squall.y),abs(kind+squall.z-1.)));
    float drizzle=1.-flakes-cinder;
    float speed=mix(.114,.83,drizzle)*(.84+.36*seed.z);
    float time=breeze*speed+seed.w;
    float phase=fract(time);
    float stay=.19*drizzle+.03;
    float t=min(1.,phase/(1.-stay));
    float splash=max(0.,(phase-1.+stay)/stay);
    vec2 span=vec2(25.,25.);
    vec2 point=place(seed.xy,floor(time));
    vec2 toEye=(fract(point-wander.xz/span+.5)-.5)*span;
    vec2 end=wander.xz+toEye;
    float radius=length(toEye);

    // A shoreline, a bridge, an awning and a pitched canvas each
    // interrupt the fall at their own actual height.
    float y=seaHeight(end);
    vec4 track=footprint(end);
    vec2 spanFromDeck=abs(bridgeDeck.xy-end);
    bool bridge=spanFromDeck.x<bridgeDeck.z&&spanFromDeck.y<2.71;
    bool water=track.g<.499 && !bridge;
    float surface=water?-.396:y+.023;
    vec2 offset=end-canopies.xy;
    vec2 eave=abs(vec2(dot(offset,vec2(canopies.z,-canopies.w)),dot(offset,canopies.wz)));
    float roof=(eave.x<1.94&&eave.y<1.68)?mix(3.06,1.54,eave.x/1.94):0.;
    vec2 door=abs(end-lodge.xy);
    if(door.x<lodge.z&&door.y<lodge.z) roof=lodge.w;
    surface+=roof;
    // The volume extends over the falcon's head while scouting.
    float column=max(14.,wander.y+6.);
    vec2 gust=snowWind.xy;
    float seedAngle=6.2831853*seed.x;
    float dance=sin(phase*5.81+seedAngle+breeze*1.549);
    vec2 flutter=vec2(dance,cos(dance*1.4+seedAngle+time*2.718));
    float up=(1.-t)*column;
    vec2 lead=up*gust*(.19+.225*flakes+.46*cinder);
    vec2 drift=flutter*(.012+.599*flakes+.458*cinder)*sin(t*3.14159);
    vec3 p=vec3(end.x-lead.x+drift.x,surface+up,end.y-lead.y+drift.y);
    vec4 eye=viewMatrix*vec4(p,1.);
    float depth=-eye.z;
    float k=1.-smoothstep(9.6,12.43,radius);
    float d=isOrthographic?length(p-wander):depth;
    // No sharp, full-height strokes against the lens. No hard occlusion
    // over the close rig or its warning markers.
    k*=smoothstep(.97,3.72,d)*smoothstep(.72,1.4,radius);
    k*=smoothstep(0.,.025,phase);
    float size=seed.z*.61+.49;
    impact=step(1.-stay,phase);
    float hue=.28+.72*seed.w;
    float night=snowWind.w;
    vec3 wet=mix(vec3(.458,.647,.78),vec3(.144,.226,.39),night);
    vec3 cold=mix(vec3(.851,.937,1.),vec3(.582,.763,1.),night);
    vec3 ember=mix(vec3(.112,.069,.036),vec3(1.,.391,.071),smoothstep(.82,.94,seed.z));
    vec3 color=wet*drizzle+cold*flakes+ember*cinder;
    float alpha=shower*(.47+.34*seed.z+.14*flakes);
    if (impact>.5){
       // Reuse the airborne quad as the outward-moving ring. Land
       // contacts are short and faint and do not survive under a roof.
       float scale=(.024+splash*(water?.287:.082))*size;
       vec3 landing=vec3(end.x,surface,end.y);
       landing.xz+=glyph*scale;
       if(!water) landing.y+=seaHeight(landing.xz)-y;
       eye=viewMatrix*vec4(landing,1.);
       color=mix(color,pitched,.16)*(water?1.214:1.);
       alpha*=drizzle*(water?1.2:.383)*(1.-splash)*step(roof,.001);
    }else{
       vec3 fall=mat3(viewMatrix)*vec3(-gust.x*.179,1.,-gust.y*.179);
       float angle=seedAngle+time*3.1;
       vec2 aim=fall.xy*drizzle+vec2(sin(angle),cos(angle))*(1.-drizzle);
       aim=normalize(aim+vec2(.0001,.00031));
       vec2 perp=vec2(aim.y,-aim.x);
       float breadth=max(.0092,d*.000882);
       vec2 shape=mix(vec2(.037,.034),vec2(breadth,.172),drizzle);
       if(cinder>.5)shape*=vec2(.69,.94);
       vec2 tip=glyph*size*shape;
       eye.xy+=mat2(perp,aim)*tip;
       alpha*=mix(smoothstep(0.,1.2,up),smoothstep(.0,.11,up),drizzle);
       alpha*=mix(1.,.69,night*drizzle)*(.82+.18*hue);
    }
    ink=vec4(color,k*alpha);
    gl_Position=projectionMatrix*eye;
  }
 `;
  const fragment = `
   varying vec2 glyph;
   varying vec4 ink;
   varying float impact,flakes;
   void main() {
     vec2 p=glyph;
     float r=length(p);
     float a;
     if(impact>.5){
       float aa=clamp(fwidth(r)*.47,.063,.26);
       a=1.-smoothstep(.06,.089+aa,abs(r-.694));
     }else{
       float core=max(0.,1.-r*r);
       a=mix(core,core*(.857+.197*cos(6.*atan(p.y,p.x))),flakes);
     }
     gl_FragColor=vec4(ink.rgb,ink.a*a);
     #include <tonemapping_fragment>
     #include <colorspace_fragment>
   }`;
  function build(u, terrainUV) {
    const count = u.cheap ? 2264 : 6352;
    const rand = Art.random(3406245);
    const seeds = new Float32Array(count * 4);
    for (let k = 0; k < seeds.length; k++) seeds[k] = rand();
    const g = new T.InstancedBufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    g.setAttribute("seed", new T.InstancedBufferAttribute(seeds, 4));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    g.instanceCount = count;
    const uniforms = {
      tracks: u.tracks,
      landHeight: u.landHeight,
      wander: u.eye,
      breeze: u.clock,
      squall: { value: new T.Vector4() },
      snowWind: { value: new T.Vector4() },
      canopies: { value: new T.Vector4() },
      bridgeDeck: { value: new T.Vector3() },
      lodge: { value: new T.Vector4() },
      pitched: { value: new T.Color() },
    };
    const material = new T.ShaderMaterial({
      uniforms,
      vertexShader: Art.hills.terrainVertex + terrainUV + vertex,
      fragmentShader: fragment,
      side: T.DoubleSide,
      transparent: true,
      depthWrite: false,
    });
    material.forceSinglePass = true;
    const mesh = new T.Mesh(g, material);
    mesh.frustumCulled = false;
    mesh.renderOrder = 4;
    mesh.userData.ownShutter = true;
    mesh.name = "Landfall and ripples";
    mesh.raycast = () => {};
    u.showers = { mesh, uniforms, count };
    return mesh;
  }
  const dim = new T.Color(0x637993),
    cold = new T.Color(0xb7cbe0),
    ashes = new T.Color(0x9a6248);
  const depth = new T.Color(),
    reflected = new T.Color();
  function step(view, u, night) {
    const { game, scene, sun, sky, rim } = view;
    const { uniforms: m, mesh } = u.showers;
    const w = FrostWeather.at(game);
    const total = w.rain + w.snow + w.ash;
    const { x, z } = u.eye.value;
    const wind = view.feedback === 0 ? 0 : view.feedback === 1 ? 0.816 : 1;
    m.squall.value.set(total, total ? w.snow / total : 0, total ? w.ash / total : 0, w.damp);
    m.snowWind.value.set(w.windX * wind, w.windZ * wind, w.cloud, night);
    mesh.visible = wind > 0 && total > 0.008;
    const combat = !!game.range?.anger;
    m.squall.value.x *= wind * (combat ? 0.63 : 1);
    // A scout can be in a different climate from the rider. The airborne
    // camera samples its own sky, the armour stays at the launch point.
    const r = game.range;
    if (r && scene.userData) {
      const coat = r.pitch || r.scout ? FrostWeather.at(game, true) : w;
      const d = FrostWeather.deposits((u.coating ??= {}), coat, r.time, r.sun);
      // Props share the breeze at the visible sector. A scout or a tent
      // placement can cross a weather front while the player stands still.
      u.air = coat === w ? d : FrostWeather.deposits((u.remoteAir ??= {}), w, r.time, r.sun);
      const rain = (scene.userData.rain ??= new T.Vector2());
      const drift = (scene.userData.powder ??= new T.Vector4());
      rain.set(d.water, wind && view.quality !== "fast" ? d.time : 0);
      drift.set(d.snow, d.ash, d.cross, d.down);
    }
    if (mesh.visible) {
      const p = game.range.pitch || game.s?.range?.tent;
      m.canopies.value.set(p?.x ?? 500, p?.z ?? 500, cos(p?.angle || 0), sin(p?.angle || 0));
      const deck = FrostReach.bridges.find((b) => abs(x - b.x) < 24 && abs(z - b.z) < 18);
      m.bridgeDeck.value.set(deck?.x ?? 500, deck?.z ?? 500, deck ? deck.len / 2 : 0);
      const roof = FrostReach.sites.find(
        (q) => (q.kind === "inn" || q.kind === "harbor") && abs(x - q.x) < 21 && abs(z - q.z) < 21
      );
      const arch = roof?.kind === "harbor";
      m.lodge.value.set(roof?.x ?? 500, roof?.z ?? 500, arch ? 4.37 : 2.37, arch ? 4.37 : 4.82);
    }
    // Preserve silhouettes and telegraphs at the camera. Haze only
    // abridges distant scenery. Scout bearings remain readable in a gale.
    const fog = scene.fog;
    const gale = 0.676 * w.cloud + 0.324 * total;
    const tint = depth
      .copy(dim)
      .lerp(cold, w.snow * 0.82)
      .lerp(ashes, w.ash * 0.78)
      .multiplyScalar(1 - 0.684 * night);
    const grey = reflected.copy(tint).multiplyScalar(1.19);
    if (fog) {
      const weather = 0.49 * w.mist + 0.32 * gale;
      fog.color.lerp(tint, min(0.67, weather));
      if (scene.background?.isColor) scene.background.copy(fog.color);
      const traveller = game.range?.scout?.y ?? 0;
      fog.far = max(43 + traveller * 0.83, fog.far * (1 - 0.234 * weather));
      fog.near *= 1 - 0.235 * weather;
      m.pitched.value.copy(fog.color);
    }
    sun.intensity = 1.5 + (sun.intensity - 1.5) * (1 - 0.728 * gale);
    rim.intensity = 1 + (rim.intensity - 1) * (1 - 0.468 * gale);
    sky.intensity *= 1 + 0.069 * w.snow + 0.049 * gale;
    sky.color.lerp(grey, 0.26 * gale);
    u.sea.lerp(tint, 0.158 * gale);
    u.solar.value.lerp(grey, 0.443 * gale);
    const air = view.chase?.sky?.userData.air;
    if (air?.front) {
      air.front.value.set(w.cloud, total, w.ash, w.snow);
      air.fogColor.value.copy(fog.color);
      air.zenith.value.lerp(depth, 0.637 * gale);
      air.midair.value.lerp(depth, 0.704 * gale);
      air.horizon.value.lerp(grey, 0.763 * gale);
      air.light.value.copy(u.solar.value);
      air.fringe.value.lerp(grey, 0.43 * gale);
      air.under.value.lerp(depth.multiplyScalar(0.689), 0.41 * gale);
    }
  }
  return { build, step };
})();
