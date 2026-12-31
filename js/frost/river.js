"use strict";
// The river and the coast use the same water level and distance field as
// the rowboat. Rays are measured relative to the water, independently of
// the moving shadow origin. The overview, pursuit and still cameras may
// all use the same target, but never reuse the previous camera's image.
Art.river = (() => {
  const { T } = Art;
  const { min, max, sqrt } = Math;

  // Intersect a small grid of eye rays with the water plane. A margin
  // larger than the grid spacing at the feathered edge catches bank slivers
  // just before they enter the shot. Distant water uses the sky colour.
  const a = new T.Vector3(),
    b = new T.Vector3();
  function inFrame(eye, y, at) {
    for (let j = 0; j < 8; j++) {
      for (let i = -3; i <= 3; i++) {
        const x = i / 3,
          v = j * (2 / 7) - 1;
        a.set(x, v, -1).unproject(eye);
        b.set(x, v, 0.5).unproject(eye).sub(a);
        if (b.y > -0.00001) continue;
        a.addScaledVector(b, (y - a.y) / b.y);
        const dx = a.x - at.x,
          dz = a.z - at.y;
        if (dx * dx + dz * dz < 27 * 27 && FrostReach.water(a.x, a.z) < 2.1) return true;
      }
    }
    return false;
  }
  // Reflect the whole camera basis including roll. Replace the near clip
  // plane by the waterline. The inverse-projection construction works for
  // both parallel rays and a perspective lens, including off-centre crops.
  const plane = new T.Plane(),
    c = new T.Vector4(),
    q = new T.Vector4();
  function project(mirror, eye, y) {
    mirror.copy(eye, false);
    mirror.position.y = 2 * y - eye.position.y;
    eye.getWorldDirection(a);
    a.y *= -1;
    mirror.up.setFromMatrixColumn(eye.matrixWorld, 1);
    mirror.up.y *= -1;
    mirror.lookAt(a.add(mirror.position));
    mirror.updateMatrixWorld();
    plane.normal.set(0, 1, 0);
    plane.constant = -y - 0.004;
    plane.applyMatrix4(mirror.matrixWorldInverse);
    c.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
    q.set(Math.sign(c.x), Math.sign(c.y), 1, 1).applyMatrix4(mirror.projectionMatrixInverse);
    const scale = c.dot(q);
    if (scale < 0.002) return false;
    c.multiplyScalar(2 / scale);
    const e = mirror.projectionMatrix.elements;
    e[2] = c.x - e[3];
    e[6] = c.y - e[7];
    e[10] = c.z - e[11];
    e[14] = c.w - e[15];
    mirror.projectionMatrixInverse.copy(mirror.projectionMatrix).invert();
    return true;
  }
  function glass(u, ocean) {
    const matrix = { value: new T.Matrix4() },
      origin = { value: new T.Vector2() },
      water = { value: null },
      wet = { value: 0 };
    let target = null,
      camera = null;
    const hidden = [];
    const hide = (o) => {
      if (!o?.visible) return;
      hidden.push(o);
      o.visible = false;
    };
    const dispose = () => {
      target?.dispose();
      target = camera = water.value = null;
      wet.value = 0;
    };
    // The material also renders on machines without a floating-point
    // colour attachment. Clear the latch after each main scene render so
    // switching to fast mode can never show an old frozen reflection.
    ocean.onAfterRender = () => {
      wet.value = 0;
    };
    function reflect(view, eye, width, height) {
      wet.value = 0;
      const { gl, scene } = view;
      if (
        !ocean.visible ||
        !view.rangeGround.visible ||
        eye.position.y < 0.18 ||
        view.quality === "fast" ||
        (view.software && view.quality !== "fine")
      )
        return;
      const y = ocean.position.y;
      const p = eye.isPerspectiveCamera ? eye.position : view.game.range?.scout || view.game.h;
      origin.value.set(p.x, p.z);
      eye.updateMatrixWorld();
      if (!inFrame(eye, y, origin.value)) return;
      if (camera?.type !== eye.type) camera = eye.clone(false);
      if (!project(camera, eye, y)) return;
      const prev = gl.getRenderTarget();
      const limit = prev ? 1152000 : view.software ? 166400 : view.quality === "fine" ? 550000 : 214000;
      const ratio = min(prev ? 0.58 : 0.48, sqrt(limit / (width * height)));
      const w = max(1, Math.ceil(width * ratio)),
        h = max(1, Math.ceil(height * ratio));
      if (!target) {
        // sRGB makes dim trunks and dark hulls survive the 8-bit round trip.
        target = new T.WebGLRenderTarget(w, h, { colorSpace: T.SRGBColorSpace });
        target.texture.name = "Wind-broken river";
        water.value = target.texture;
      } else target.setSize(w, h);
      matrix.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      const { autoUpdate, needsUpdate } = gl.shadowMap;
      try {
        hide(ocean);
        hide(u.drift);
        hide(u.showers?.mesh);
        hide(view.ring);
        hide(view.silhouette);
        hide(view.weather);
        for (const sector of u.chunks) hide(sector.low);
        gl.shadowMap.autoUpdate = gl.shadowMap.needsUpdate = false;
        gl.setRenderTarget(target);
        gl.render(scene, camera);
        wet.value = 1;
      } finally {
        gl.setRenderTarget(prev);
        gl.shadowMap.autoUpdate = autoUpdate;
        gl.shadowMap.needsUpdate = needsUpdate;
        for (const o of hidden) o.visible = true;
        hidden.length = 0;
      }
    }
    return {
      reflect,
      dispose,
      uniforms: { waterImage: water, waterProjection: matrix, waterOrigin: origin, wet },
    };
  }
  return function tide(u, terrainUV) {
    const m = new T.MeshBasicMaterial({ map: Art.maps[4] });
    m.userData.sharedMap = true;
    m.name = "Salt and burn";
    u.sea = m.color;
    m.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, u.water.uniforms);
      shader.uniforms.tracks = u.tracks;
      shader.uniforms.ebb = u.clock;
      shader.uniforms.forecast = u.showers.uniforms.squall;
      shader.uniforms.apricot = u.solar;
      shader.uniforms.bearing = u.bearing;
      shader.vertexShader =
        "varying vec2 bay;\n" +
        shader.vertexShader.replace(
          "#include <worldpos_vertex>",
          "#include <worldpos_vertex>\nbay=position.xz;"
        );
      shader.fragmentShader =
        terrainUV +
        `
        varying vec2 bay;
        uniform float ebb;
        uniform vec3 apricot, bearing;
        uniform sampler2D waterImage;
        uniform mat4 waterProjection;
        uniform vec2 waterOrigin;
        uniform float wet;
        uniform vec4 forecast;
      ` +
        shader.fragmentShader.replace(
          "#include <map_fragment>",
          `
        float depth = max(0.,(128.-255.*footprint(bay).g)*.05);
        float channel=1.-smoothstep(4.4,9.1,abs(abs(bay.x)-38.));
        vec2 slip=vec2(.17,-.18-channel*.61)*ebb;
        vec2 p=bay+slip;
        vec2 q=bay-slip*.603;
        vec2 a=mirrored(mat2(.129,-.063,.063,.129)*p);
        vec2 b=mirrored(mat2(.067,.22,-.22,.067)*q);
        vec3 sweep=texture2D(map,a*.5+.5).rgb;
        vec3 swell=texture2D(map,b*.5+.5).rgb;
        float crest=sweep.r*.53+swell.r*.47;
        float eddy=swell.g-.29+sin(q.x*1.91-p.y*.847)*.139;
        float shoal=(1.-smoothstep(.1,1.96,depth+eddy*.65));
        float breaker=abs(depth-(.28+.37*sin(ebb*1.428+bay.x*.49+bay.y*.68))+.62*eddy);
        float foam=(1.-smoothstep(.024,.123,breaker))*.78+.27*shoal;
        float grain=sin(q.y*5.12+p.x*7.231+eddy*4.67)*cos(p.y*2.87+eddy*2.973);
        float streak=sin(q.x*12.47+q.y*17.3+grain*4.83+eddy*3.6);
        foam*=.6+.407*grain+.142*streak;
        foam+=smoothstep(.42,.747,crest+.097*streak)*(.23+.57*shoal);
        // Cross-waves at three scales follow the current. Suppress high
        // frequencies before they start crawling under distant bridges.
        float span=max(length(dFdx(bay)),length(dFdy(bay)));
        float small=1.-smoothstep(.028,.154,span);
        float curl=dot(q,vec2(.492,2.781))+1.237*ebb+.64*eddy;
        float wind=dot(p,vec2(1.862,-1.162))+.762*ebb+.53*sin(curl);
        float cut=dot(q,vec2(-2.649,8.263))-1.69*ebb+.63*grain;
        float dash=dot(p,vec2(17.67,6.3))+.77*sin(cut)-2.7*ebb;
        vec2 flow=vec2(.013,.041)*cos(curl)+vec2(.035,-.026)*sin(wind);
        flow+=vec2(.045*(swell.r-.177),.042*eddy);
        flow+=small*(vec2(-.008,.023)*cos(cut)+vec2(.011,.016)*sin(dash));
        float shower=forecast.x*max(0.,1.-forecast.y-forecast.z);
        flow+=small*shower*vec2(.022*cos(cut*3.6+ebb*.64),.027*sin(dash*1.6+ebb));
        vec3 surface=vec3(bay.x,-.4,bay.y);
        vec3 ray=isOrthographic?vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2]):
           normalize(cameraPosition-surface);
        vec3 normalSea=normalize(vec3(flow.x,1.,flow.y));
        vec3 bounce=reflect(-ray,normalSea);
        float light=max(0.,dot(bounce,bearing));
        float glare=pow(light,314.)+.096*pow(light,18.);
        float rim=pow(clamp(1.-dot(normalSea,ray),0.,1.),3.51);
        vec3 deep=mix(vec3(.006,.034,.065),vec3(.018,.143,.176),shoal*.81+.072*eddy);
        vec3 broken=deep*(.78+sweep.g*.64+swell.g*.52)+sweep*.037;
        broken=mix(broken,mix(vec3(.17,.263,.29),apricot,.44),.51*rim);
        float ripple=sin(q.x*7.45+p.y*14.7+grain*1.5+streak*.49);
        float band=smoothstep(.49,1.29,ripple+.66*grain+eddy*.26);
        broken*=.893+band*.371-.068*grain;
        vec3 hue=diffuseColor.rgb;
        broken*=hue;
        if(wet>.5){
          vec4 tex=waterProjection*vec4(surface,1.);
          vec2 uv=tex.xy/tex.w*.5+.5;
          vec2 edge=.5-abs(uv-.5);
          float frame=smoothstep(.0,.046,min(edge.x,edge.y));
          vec2 slope=(mat3(viewMatrix)*vec3(flow.x,0.,flow.y)).xy;
          vec2 warped=uv+frame*vec2(.102*slope.x,.164*flow.y+.139*slope.y);
          vec2 blur=vec2(.0004,.0017+.024*abs(flow.x));
          vec3 face=.54*texture2D(waterImage,warped).rgb+
                    .23*(texture2D(waterImage,warped+blur).rgb+texture2D(waterImage,warped-blur).rgb);
          float reach=1.-smoothstep(14.8,23.,length(bay-waterOrigin));
          float silver=(.229+.599*rim)*reach*frame*(1.-.215*shoal)*(1.-.414*shower);
          // A tinted, rough return keeps the direction of the river legible
          // under a dark tree without washing out the bow and waterline.
          vec3 lustre=face*vec3(.95,.975,1.)+vec3(.005,.017,.024);
          broken=mix(broken,lustre,silver);
        }
        float shards=pow(max(0.,dot(reflect(-ray,normalize(normalSea+
          vec3(.018*streak,0.,.029*grain))),bearing)),1030.);
        broken+=apricot*(glare*(.36+.84*band)+small*.76*shards);
        float froth=clamp(foam*(.68+.41*smoothstep(.16,.73,.5+.49*sin(cut+wind))),0.,.94);
        diffuseColor.rgb=mix(broken,hue*(vec3(.454,.757,.735)+glare*.14),froth);
      `
        );
    };
    // This single draw owns the samplers shared by all terrain sectors.
    m.addEventListener("dispose", () => {
      u.water.dispose();
      u.tracks.value.dispose();
      u.meadow.map.dispose();
      u.lanes.map.value?.dispose();
    });
    const g = new T.PlaneGeometry(606, 606);
    g.rotateX(-Math.PI / 2);
    const ocean = new T.Mesh(g, m);
    ocean.name = "The open sound";
    ocean.position.y = -0.4;
    ocean.userData.solidGround = true;
    ocean.renderOrder = 3;
    u.water = glass(u, ocean);
    return ocean;
  };
})();
