"use strict";
// Lighting for articulated armour. Use the lights already present in the
// room, including live strikes. Nothing here renders a second view or
// changes the fast vertex-only path.
const FrostDaylight = (() => {
  const T = THREE;
  const v = () => new T.Vector3();
  const count = 16,
    lamps = 6;
  const vectors = (n) => Array.from({ length: n }, () => new T.Vector4(0, 0, 0, 0));
  const sky = v(),
    soil = v(),
    key = v(),
    edge = v(),
    sun = v(),
    rim = v();
  const locations = vectors(lamps),
    glow = vectors(lamps);
  const object = v(),
    target = v();
  const uniforms = {
    roomQuay: { value: 0 },
    roomRain: { value: new T.Vector2() },
    roomPowder: { value: new T.Vector4(0, 0, 0, 0) },
    roomMelee: { value: v() },
    roomDuel: { value: new T.Vector4(16384, 16384, 16384, 16384) },
    roomSky: { value: sky },
    roomSoil: { value: soil },
    roomSun: { value: sun },
    roomRim: { value: rim },
    roomKey: { value: key },
    roomEdge: { value: edge },
    roomBulb: { value: locations },
    roomGlow: { value: glow },
  };
  let lastScene = null,
    lastFrame = -1,
    lastRenderer = null;
  const tint = (to, color, gain) => to.set(color.r * gain, color.g * gain, color.b * gain);
  function sample(gl, scene) {
    if (!scene) return;
    const f = gl.info.render.frame;
    if (lastScene === scene.id && lastFrame === f && lastRenderer === gl.info.render) return;
    lastScene = scene.id;
    lastFrame = f;
    lastRenderer = gl.info.render;
    uniforms.roomQuay.value = scene.userData?.quay ? 1 : 0;
    const rain = scene.userData?.rain;
    if (rain) uniforms.roomRain.value.copy(rain);
    else uniforms.roomRain.value.set(0, 0);
    const powder = scene.userData?.powder;
    if (powder) uniforms.roomPowder.value.copy(powder);
    else uniforms.roomPowder.value.set(0, 0, 0, 0);
    const duel = scene.userData?.duel;
    if (duel) uniforms.roomDuel.value.copy(duel);
    else uniforms.roomDuel.value.set(16384, 16384, 16384, 16384);
    const crowd = scene.userData?.melee;
    if (crowd) uniforms.roomMelee.value.copy(crowd);
    else uniforms.roomMelee.value.set(0, 0, 0);
    sky.set(0.27, 0.368, 0.52);
    soil.set(0.138, 0.093, 0.084);
    sun.set(-0.386, 0.792, 0.461).normalize();
    rim.set(0.073, 0.422, -0.886).normalize();
    key.set(0.63, 0.517, 0.398);
    edge.set(0.23, 0.431, 0.64);
    let index = 0,
      dir = 0;
    for (const a of scene.children) {
      if (!a.isLight || !a.visible) continue;
      const gain = Math.min(a.intensity, 5);
      if (a.isHemisphereLight) {
        tint(sky, a.color, 0.453 * gain);
        tint(soil, a.groundColor, 0.454 * gain);
      } else if (a.isDirectionalLight && dir < 2) {
        object.setFromMatrixPosition(a.matrixWorld);
        target.setFromMatrixPosition(a.target.matrixWorld);
        const d = object.sub(target);
        if (d.lengthSq() < 1e-10) continue;
        (dir ? rim : sun).copy(d).normalize();
        tint(dir ? edge : key, a.color, 0.459 * gain);
        dir++;
      } else if (a.isPointLight && index < lamps && a.intensity > 0) {
        const p = locations[index],
          c = glow[index++];
        object.setFromMatrixPosition(a.matrixWorld);
        p.set(object.x, object.y, object.z, 1 / (a.distance || 64));
        c.set(a.color.r, a.color.g, a.color.b, Math.min(112, a.intensity));
      }
    }
    while (index < lamps) glow[index++].w = 0;
  }
  // The occluders are measured in unscaled actor metres. Transform into
  // the current actor frame only after IK, weapon contact and recoil.
  function harness(chest, head, arms, legs) {
    const joints = [];
    const add = (joint, y, r, z = 0) => joints.push({ joint, y, r, z });
    add(chest, 1.461, 0.295);
    add(chest, 1.195, 0.262);
    add(chest, 1.69, 0.217);
    add(head, 0.007, 0.235, 0.036);
    for (let i = 0; i < 2; i++) {
      const a = arms[i],
        l = legs[i];
      add(a.upper, -0.028, 0.213);
      add(a.upper, -0.246, 0.134);
      add(a.lower, -0.204, 0.124);
      add(a.lower, -0.418, 0.117);
      add(l.thigh, -0.186, 0.146);
      add(l.shin, -0.104, 0.148, 0.014);
    }
    if (joints.length !== count) throw Error("armour anchor count");
    return joints;
  }
  const inverse = new T.Matrix4(),
    joint = new T.Matrix4();
  const rigs = new WeakMap(),
    shared = new WeakMap();
  function place(actor, joints, centres) {
    inverse.copy(actor.matrixWorld).invert();
    for (let i = 0; i < count; i++) {
      const a = joints[i];
      const m = joint.multiplyMatrices(inverse, a.joint.matrixWorld).elements;
      centres[i].set(
        m[12] + a.y * m[4] + a.z * m[8],
        m[13] + a.y * m[5] + a.z * m[9],
        m[14] + a.y * m[6] + a.z * m[10],
        a.r,
      );
    }
  }
  // One program shared by every knight. A small material instance lets
  // Three upload the correct moving occluders on consecutive draws.
  // Studio and software variants reuse their parent's textures.
  function dress(draw, actor, anchors, full, lit) {
    const centres = vectors(count);
    const shadow = { value: centres };
    const set = {};
    function use(gl, scene) {
      sample(gl, scene);
      place(actor, anchors, centres);
    }
    function make(source) {
      const mat =
        source === full
          ? source.clone()
          : new T.ShaderMaterial({
              vertexShader: source.vertexShader,
              fragmentShader: source.fragmentShader,
              side: source.side,
              vertexColors: true,
              uniforms: { ...source.uniforms, bodyShade: shadow },
            });
      mat.defines = { ...mat.defines, BODY_SHADE: 1 };
      mat.defaultAttributeValues = source.defaultAttributeValues;
      if (source === full) {
        mat.onBeforeCompile = (shader) => {
          full.onBeforeCompile(shader);
          shader.uniforms.bodyShade = shadow;
        };
      }
      mat.onBeforeRender = use;
      shared.set(mat, source);
      return mat;
    }
    const rig = {
      choose: (source) => {
        if (source === full) return (set.armour ??= make(source));
        if (source === lit) return (set.fallback ??= make(source));
        return source;
      },
    };
    rigs.set(draw, rig);
    draw.geometry.addEventListener("dispose", () => {
      rigs.delete(draw);
      for (const mat of Object.values(set)) mat.dispose();
    });
    draw.material = rig.choose(draw.material);
  }
  const select = (draw, mat) => rigs.get(draw)?.choose(mat) ?? mat;
  const original = (m) => shared.get(m) ?? m;
  // A cold sky catches the guards' shoulders while light from the
  // lantern at the knight's feet comes back off the inside of his cape.
  // The response fades with local crowding. A single opponent, the
  // wardrobe, the harbour and cut scenes retain their room lighting.
  function melee(scene, game) {
    const line = scene.userData.melee;
    if (!line) return;
    const h = game.h;
    let pressure = 0;
    for (const e of game.enemies) {
      if (!(e.hp > 0) || e.shield) continue;
      const x = e.x - h.x,
        z = e.z - h.z;
      pressure += Math.min(1, Math.max(0, (19.36 - x * x - z * z) / 14.52));
    }
    const p = Math.max(0, Math.min(1, (pressure - 1) * 0.806));
    line.set(h.x, h.z, p * p * (3 - 2 * p));
  }
  // Store only the two draw origins. The marks are transient, live on the
  // combat scene for one render, and never tint a photograph or a replay.
  // Full, software and fast rigs all use the same shared material programs.
  function marks(view) {
    const g = view.game;
    if (!view.pc?.focus || view.frozen || g.town || g.result || g.practice?.shooting) return null;
    const tracked = g.lock || g.sight;
    const under = view.underMouse;
    if (!tracked && !under) return null;
    const marks = view.duelLight ??= new T.Vector4();
    marks.set(16384, 16384, 16384, 16384);
    function set(enemy, slot) {
      if (!(enemy?.hp > 0) || enemy.shield || enemy.veiled || enemy.fall || !g.enemies.includes(enemy)) return;
      const actor = view.units.get(enemy);
      const draw = actor?.visible && actor.userData.hitSurface?.draw;
      if (!draw?.visible) return;
      const e = draw.matrixWorld.elements;
      marks.setComponent(slot, e[12]);
      marks.setComponent(slot + 1, e[14]);
    }
    set(tracked, 0);
    if (under !== tracked) set(under, 2);
    return marks;
  }
  const border = `
    uniform vec3 roomMelee;
    uniform vec4 roomDuel;
    float targetLight(){
      if(roomDuel.x>16000. && roomDuel.z>16000.)return 0.;
      vec2 at=modelMatrix[3].xz;
      vec2 a=at-roomDuel.xy, b=at-roomDuel.zw;
      float hint=dot(a,a)<.0004?1.:(dot(b,b)<.0004?-1.:0.);
      return hint*smoothstep(.093,1.18,position.y);
    }
    float bearer(){
      if(roomMelee.z<.0001)return 0.;
      vec2 delta=modelMatrix[3].xz-roomMelee.xy;
      float d2=dot(delta,delta);
      float accent=d2<.0064?1.:-1.+smoothstep(5.,17.,d2);
      return roomMelee.z*accent*smoothstep(.057,1.53,position.y);
    }
  `;
  const reflectors = `
    vec3 edgeWash(vec3 value,vec3 albedo,vec3 n,float layer,float mark){
      if(abs(mark)<.001 || layer>1.5)return value;
      float hard=step(.51,layer);
      float flag=step(.0,mark);
      float up=smoothstep(-.45,.69,n.y);
      float grazing=1.-min(1.,abs(n.z));
      vec3 dye=mix(vec3(.273,.745,.941),vec3(1.,.609,.222),flag);
      vec3 source=vec3(mix(-.761,.761,flag),.614,.199);
      float spark=max(.0,dot(n,source));
      float edge=grazing*grazing*(.15+.24*up);
      float shine=.209*hard*pow(spark,9.);
      vec3 sheen=(.03+.04*up+edge+shine)*dye+albedo*dye*(.166+.127*up);
      return value+abs(mark)*sheen*(.53+.47*hard);
    }
    vec3 lineLight(vec3 value,vec3 albedo,vec3 n,float layer,float weight) {
      if(abs(weight)<.001 || layer>1.5) return value;
      float leader=step(.0,weight);
      float plate=step(.51,layer);
      vec3 hot=vec3(1.,.65,.302);
      vec3 cold=vec3(.28,.591,.918);
      vec3 flare=mix(cold,hot,leader);
      float fringe=1.-min(1.,abs(n.z));
      float above=smoothstep(-.64,.52,n.y);
      float ray=max(0.,dot(n,vec3(-.62,.58,.529)));
      float high=.336+.664*above;
      float edge=fringe*fringe*high;
      float signal=mix(.55,1.,leader)*abs(weight);
      vec3 weave=albedo*(.288+.49*above)*mix(flare,vec3(1.),.551);
      vec3 bright=flare*(.027*high+.206*edge+.108*plate*pow(ray,10.));
      return value+signal*(weave+bright)*(.71+.29*plate);
    }
  `;
  // Project the disks onto the receiving hemisphere, then sum solid
  // angles in optical depth. Ignore inward-facing self intersections.
  const vertex =
    border +
    `
    varying float vBearer;
    varying float vDuel;
    varying vec3 vRoomPoint;
    varying float vContact;
    #ifdef BODY_SHADE
      uniform vec4 bodyShade[${count}];
    #endif
    void bodyLight(){
      vRoomPoint=(modelMatrix*vec4(position,1.)).xyz;
      vBearer=bearer();
      vDuel=targetLight();
      vContact=1.;
      #ifdef BODY_SHADE
        vec3 n=normal*inversesqrt(max(1.e-7,dot(normal,normal)));
        float loss=0.;
        for(int i=0;i<${count};i++){
          vec3 d=bodyShade[i].xyz-position;
          float r=bodyShade[i].w;
          float inv=inversesqrt(max(r*r,dot(d,d)));
          float cone=r*inv;
          float side=dot(n,d)*inv;
          float wrap=max(0.,side+.249*cone);
          wrap+=.362*smoothstep(.228,.828,d.y*inv)*smoothstep(-.72,.19,side);
          loss+=cone*cone*min(1.,wrap)*smoothstep(.106,.41,cone);
        }
        vContact=.182+.818*exp2(-2.512*loss);
      #endif
    }
  `;
  const lights = `
    uniform vec3 roomSky, roomSoil, roomKey, roomEdge, roomSun, roomRim;
    uniform vec4 roomBulb[${lamps}],roomGlow[${lamps}];
  `;
  // The software renderer has no Three lighting chunks. Evaluate the
  // low-frequency component once on the moving vertices. Sharp reflected
  // bulbs are still evaluated per fragment, so they sweep across a plate.
  const bounce =
    lights +
    `
    varying vec3 vSoft;
    void roomDiffuse(){
      vec3 n=mat3(modelMatrix)*normal;
      n*=inversesqrt(max(.00001,dot(n,n)));
      vec3 bounced=mix(roomSoil,roomSky,n.y*.5+.5);
      vSoft=vec3(.114,.116,.147)+.639*bounced;
      vSoft+=roomKey*max(0.,dot(n,roomSun))*.846;
      vSoft+=roomEdge*max(0.,dot(n,roomRim))*.862;
      for(int i=0;i<${lamps};i++){
        vec4 rgb=roomGlow[i];
        if(rgb.w<=0.)break;
        vec3 d=roomBulb[i].xyz-vRoomPoint;
        float d2=max(.052,dot(d,d));
        float penumbra=1.-smoothstep(.185,1.,d2*roomBulb[i].w*roomBulb[i].w);
        float beam=max(.0,dot(n,d)*inversesqrt(d2));
        vSoft+=rgb.rgb*penumbra*min(2.29,rgb.w/(1.745+2.188*d2))*beam;
      }
    }
  `;
  const fragment =
    lights +
    `
    varying vec3 vRoomPoint;
    varying float vContact;
    uniform float roomQuay;
    varying float vBearer;
    varying float vDuel;
    ${reflectors}
    // Light through the warm shop windows reaches the upward-facing cheek
    // of a blade. Blue daylight from the quay outlines the opposite edge.
    // Only the live articulated body receives this extra reflected light.
    vec3 lampWash(vec3 lit,vec3 albedo,vec3 n,float layer){
      #ifdef BODY_SHADE
        if(roomQuay>.5 && layer<1.5){
          vec3 face=normalize((vec4(n,0.)*viewMatrix).xyz);
          vec3 lamp=normalize(vec3(-.437,.283,.851));
          vec3 north=normalize(vec3(.683,.534,-.504));
          float warm=max(0.,dot(face,lamp));
          float cold=max(0.,dot(face,north));
          float high=smoothstep(.024,1.72,vRoomPoint.y);
          float access=.383+.617*vContact;
          float plate=step(.51,layer);
          vec3 amber=vec3(1.,.73,.418),moon=vec3(.427,.691,.941);
          vec3 glow=amber*(.058+.182*warm)+moon*(.054+.274*cold);
          vec3 bounce=albedo*(glow+.061*roomSky);
          float glint=pow(max(0.,dot(face,normalize(vec3(-.275,.639,.734)))),12.);
          bounce+=plate*(amber*(glint*.127+.016*warm)+moon*pow(cold,3.)*.146);
          lit+=bounce*access*(.63+.58*high);
        }
      #endif
      lit=lineLight(lit,albedo,n,layer,vBearer*(.489+.511*vContact));
      return edgeWash(lit,albedo,n,layer,vDuel*(.453+.547*vContact));
    }
    // Transform *both* the eye vector and normal out of the camera frame.
    // Turning or rolling the camera cannot turn a lantern with it.
    vec3 roomRay(vec3 n){
      vec3 eye=isOrthographic?vec3(0.,0.,1.):normalize(cameraPosition-vRoomPoint);
      vec3 vn=normalize((vec4(n,0.)*viewMatrix).xyz);
      if(isOrthographic)eye=vec3(viewMatrix[0].z,viewMatrix[1].z,viewMatrix[2].z);
      return reflect(-eye,vn);
    }
    float roomHighlight(vec3 ray,vec3 light,float rough){
      float centre=max(0.,dot(ray,light));
      float d=1.+(1.-centre)*rough;
      return centre/(d*d);
    }
    // The short water film is lit by the same sky and key as the
    // underlying surface. Droplets are fixed to the unposed sheet of metal.
    // Measure its tangent frame after animation so gravity is still vertical
    // in the world when a shield is raised or a shoulder rolls forward.
    uniform vec2 roomRain;
    vec3 beadHash(vec2 p){
      vec3 q=fract(p.xyx*vec3(.1037,.11369,.12987));
      q+=dot(q,q.yzx+31.32);
      return fract((q.xxy+q.yzz)*q.zyx);
    }
    uniform vec4 roomPowder;
    // Varied patches collect in the rest coordinates of each piece. The
    // slope is evaluated *after* posing, even on a rolling or mounted arm.
    vec3 powderFinish(vec3 rgb, vec3 n, vec2 uv, float kind, float relief){
      if(roomPowder.x+roomPowder.y<.0004)return rgb;
      float footprint=max(length(dFdx(uv)),length(dFdy(uv)));
      if(kind>1.5 || (kind<-.5 && kind> -1.5))return rgb;
      vec3 face=(vec4(n,0.)*viewMatrix).xyz;
      vec3 incoming=normalize(vec3(-.317*roomPowder.z,1.,-.317*roomPowder.w));
      float top=dot(incoming,face);
      float exposure=smoothstep(-.094,.87,top)*(.211+.789*vContact);
      if(exposure<=.001)return rgb;
      float hard=step(.5,kind);
      float hide=kind< -1.5?1.:0.;
      float age=roomPowder.x;
      vec2 q=uv*mix(17.41,24.336,hide);
      vec2 cell=floor(q), f=fract(q);
      f=f*f*(3.-2.*f);
      // Large soft islands and pinpricks have separate pixel cutoffs.
      float coarse=mix(mix(beadHash(cell).r,beadHash(cell+vec2(1.,0.)).r,f.x),
                       mix(beadHash(cell+vec2(0.,1.)).r,beadHash(cell+1.).r,f.x),f.y);
      float pocket=(coarse-.5)*(1.-smoothstep(.008,.054,footprint));
      vec3 flake=beadHash(floor(q*6.37));
      float fine=1.-smoothstep(.0018,.0087,footprint);
      float grain=(flake.y-.5)*fine;
      float amount=clamp(exposure*(.87-.147*hard+.063*hide-.17*relief)
                      +pocket*.66+grain*.41,0.,1.);
      float cap=smoothstep(.21,.69,amount)*smoothstep(.0,.204,exposure);
      vec3 sunlit=roomKey*max(0.,dot(face,roomSun))+
                  roomEdge*max(0.,dot(face,roomRim));
      vec3 light=roomSky*.67+sunlit*.51+vec3(.081);
      vec3 ash=vec3(.313,.251,.216)*light;
      vec3 result=mix(rgb,ash,roomPowder.y*(.26*exposure+.469*cap));
      float settle=clamp(age*(.203*exposure+.61*cap),0.,.86);
      vec3 frost=vec3(.737,.866,.986)*light;
      float glint=smoothstep(.869,.998,flake.z)*fine;
      vec3 spark=vec3(.394,.507,.563)*glint*(.21+.79*dot(sunlit,vec3(.333)));
      return mix(result,(frost+spark)*(1.+grain*.371),settle);
    }
    vec3 rainFinish(vec3 rgb,vec3 n,vec2 uv,float kind,float bite){
      if(roomRain.x<=.0)return rgb;
      vec2 a=dFdx(uv), b=dFdy(uv);
      vec3 dx=dFdx(vRoomPoint), dy=dFdy(vRoomPoint);
      if(kind>1.5 || (kind<-.5 && kind> -1.5))return rgb;
      vec3 facing=(vec4(n,0.)*viewMatrix).xyz;
      vec3 ray=roomRay(n);
      float plate=step(.5,kind);
      float hide=kind< -3.5?1.:0.;
      float repel=plate+hide*.64;
      float up=clamp(dot(facing,vec3(-.117,.992,.048)),0.,1.);
      float splash=1.-smoothstep(.13,.49,vRoomPoint.y);
      float reach=clamp(.336+.659*up+.521*splash-.111*bite,.12,1.);
      float water=roomRain.x*reach*(.354+.646*vContact);
      // Woven cloth absorbs the film. A hard surface carries a much
      // narrower reflection which turns with the view, including in F3.
      float sheet=smoothstep(-.13,.53,ray.y);
      float rim=1.-min(1.,abs(dot(ray,facing)));
      float band=roomHighlight(ray,roomRim,14.)+roomHighlight(ray,roomSun,24.);
      float take=mix(.374,.114,repel);
      vec3 wet=rgb*(1.-take*vec3(1.06,1.,.93));
      wet+=roomSky*(.017+.035*sheet+rim*rim*.131)*(.37+.73*repel);
      wet+=band*vec3(.114,.154,.191)*(.087+repel);
      float fade=1.-smoothstep(.0028,.0112,max(length(a),length(b)));
      if(fade*repel>.002){
        float orient=sign(a.x*b.y-a.y*b.x);
        vec3 u=(b.y*dx-a.y*dy)*orient;
        vec3 v=(a.x*dy-b.x*dx)*orient;
        u*=inversesqrt(max(1.e-17,dot(u,u)));
        v*=inversesqrt(max(1.e-17,dot(v,v)));
        vec2 flow=-vec2(u.y,v.y);
        vec2 grid=uv*23.61;
        vec3 seed=beadHash(floor(grid));
        float slide=smoothstep(.53,.94,seed.z);
        float t=fract(seed.x*4.631+roomRain.y*(.317+.253*seed.y));
        float adhere=smoothstep(.34,.93,t);
        float radius=.032+.079*seed.x;
        vec2 origin=(seed.xy-.5)*.341+slide*flow*(adhere-.5)*.329;
        vec2 d=(fract(grid)-.5-origin)/radius;
        // The bulge pulls a short teardrop behind it at release.
        float side=dot(d,flow);
        d-=flow*side*(side < 0. ? .58 : .099)*slide;
        float r2=dot(d,d);
        float alive=smoothstep(.0,.18,t)*(1.-smoothstep(.85,1.,t));
        float edge=1.-smoothstep(.32,1.37,r2);
        float weight=edge*fade*repel*(.45+.55*seed.z)*mix(1.,alive,slide);
        if(weight>.001){
          vec3 slope=facing+(u*d.x+v*d.y)*1.643;
          slope*=inversesqrt(max(1.e-9,dot(slope,slope)));
          vec3 glint=reflect(reflect(ray,facing),slope);
          vec3 dome=roomSky*max(0.,glint.y)*.75+.032;
          dome+=roomKey*roomHighlight(glint,roomSun,13.)*3.7;
          dome+=roomEdge*roomHighlight(glint,roomRim,11.)*3.4;
          wet=mix(wet,wet*.573+dome,weight);
        }
      }
      return mix(rgb,wet,water);
    }
    // Rough crystal. The reflecting facet follows worn armour. Internal
    // planes are cut in the unposed stone, so their inclusions stay put.
    vec3 jewel(vec3 base,vec3 n,vec3 at,float density){
      vec3 cut=normalize((vec4(n,0.)*viewMatrix).xyz);
      vec3 ray=roomRay(n);
      float light=max(.0,dot(cut,roomSun));
      float rim=max(0.,dot(cut,roomRim));
      float farGlow=.827+.231*cut.y+.302*light+.252*rim;
      float close=1.-smoothstep(.0054,.024,density);
      vec3 eye=vec3(viewMatrix[0].z,viewMatrix[1].z,viewMatrix[2].z);
      if(!isOrthographic)eye=normalize(cameraPosition-vRoomPoint);
      float side=clamp(abs(dot(eye,cut)),0.,1.);
      float edge=pow(1.-side,3.);
      vec3 deep=base*farGlow;
      if(close>.0) {
        // Crossed growth planes refract the light from the far side.
        vec3 q=at*vec3(12.46,8.31,13.77);
        vec3 p=fract(vec3(q.x+q.z*.57+q.y*.29,q.y-q.z*.47,q.x*.61-q.y*.78+q.z))-.5;
        float shear=dot(p,vec3(1.42,.96,.43));
        float sliver=1.-smoothstep(.014,.048+.58*density,abs(shear));
        float split=dot(p,vec3(.68,-1.41,1.1));
        float facet=smoothstep(-.079,.079,split);
        float caustic=roomHighlight(ray,normalize(vec3(.521,.281,-.792)),5.);
        float path=.041+.118*light+.182*rim+.139*facet;
        path+=.203*smoothstep(-.58,.34,shear)+.315*pow(1.-side,2.);
        vec3 vein=base*base;
        vec3 belly=mix(vein*vein,base,.147+.245*facet);
        vec3 through=refract(-eye,cut,.605);
        float fire=roomHighlight(through,-roomRim,15.)+.61*roomHighlight(through,-roomSun,9.);
        vec3 dust=abs(fract(q.yzx*4.78+shear*.214+facet*.115)-.5);
        float seed=(1.-smoothstep(.0,.023,dot(dust,dust)))*(1.-smoothstep(.002,.0075,density));
        float gleam=pow(1.-abs(clamp(split+.377,-1.,1.)),24.);
        float frost=pow(1.-abs(clamp(shear+split*.42+.311,-1.,1.)),17.);
        vec3 body=belly*path+base*(sliver*.386+caustic*.83+.069);
        body+=mix(base,roomSky,.34)*(gleam*.28+frost*.163+seed*.761+fire*.674);
        body+=vec3(.676,.892,1.)*pow(smoothstep(.615,.927,ray.y),6.)*.549;
        body+=mix(roomSoil,roomSky,.5+.5*ray.y)*(.013+.12*edge);
        deep=mix(deep,body,close);
      }
      float spark=roomHighlight(ray,roomSun,12.+close*41.);
      float glint=roomHighlight(ray,roomRim,28.+close*38.);
      return deep+roomKey*spark*(1.6+1.7*close)+roomEdge*glint*(1.25+close)+roomSky*edge*.316;
    }
    vec3 surroundings(vec3 ray,vec3 base,float kind,float coat,float grain,float mode,float fresnel){
      float slope=1.-smoothstep(.053,.31,abs(grain));
      float polish=kind>1.18&&kind<1.32?.083:kind<.86?.257:
        mode<.5?.546:mode<1.5?.931:mode<2.5?.417:mode<3.5?.491:.684;
      polish*=.859+.141*slope;
      float rough=mix(9.,58.,polish);
      // The horizon is soft on beaten bronze, tight on polished steel.
      float skyBand=smoothstep(-.409+.289*polish,.246-.154*polish,ray.y);
      float upper=smoothstep(.062,.932,ray.y);
      float point=abs(ray.y-.096+.061*ray.z);
      float mist=1./(1.+point*point*(41.+407.*polish));
      float key=roomHighlight(ray,roomSun,rough*.586);
      float rim=roomHighlight(ray,roomRim,rough*.448);
      vec3 env=mix(roomSoil*.233,roomSky*(.673-.241*upper),skyBand);
      env+=roomSky*(.863*mist);
      env+=roomKey*(1.51*key+.411*roomHighlight(ray,roomSun,3.4));
      env+=roomEdge*(1.88*rim+.563*roomHighlight(ray,roomRim,2.8));
      vec3 moving=vec3(0.);
      for(int i=0;i<${lamps};i++){
        vec4 rgb=roomGlow[i];
        if(rgb.w<=0.)break;
        vec3 d=roomBulb[i].xyz-vRoomPoint;
        float length2=max(.032,dot(d,d));
        float near=1.-smoothstep(.193,1.,length2*roomBulb[i].w*roomBulb[i].w);
        float distanceWeight=near*min(1.64,rgb.w/(2.73+length2*1.5));
        float bulb=roomHighlight(ray,d*inversesqrt(length2),rough*min(1.,length2*.143+.122));
        moving+=rgb.rgb*distanceWeight*bulb;
      }
      env+=moving*1.563;
      // Schlick-style grazing response. Preserve alloy colour except at
      // a glancing angle, where the reflected room dominates.
      vec3 metal=mix(.037+base*.782,vec3(.843),.683*fresnel);
      return env*metal*(.615+.547*polish)*clamp(1.-.193*coat,.75,1.32);
    }
  `;
  return {
    vertex,
    bounce,
    fragment,
    uniforms,
    sample,
    harness,
    dress,
    select,
    original,
    melee,
    marks,
    border,
    reflectors,
  };
})();
