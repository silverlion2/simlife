"use strict";
// The sea is a few metres below the deck. Broad, oblique combers break
// on the masonry. Small facets catch the same low light as the sky.
Art.abbeyBight = (() => {
  const { T, pi, tau, random } = Art;
  const sky = [
    [0x0b1020, 0x334d61, 0xdb9a72, 0xff894e, 0x262134, 0x6d7077, 0x131c2c, 0x8896a3, 0x53606d],
    [0x110e24, 0x702534, 0xe18047, 0xff5d24, 0x280f1d, 0x9b514c, 0x221224, 0xd8744a, 0x713e40],
    [0x070916, 0x222253, 0xb16c86, 0xff8449, 0x171329, 0x555983, 0x110e1f, 0x8689bb, 0x404261],
  ];
  const ink = [0x091822, 0x170e1a, 0x090d1a];
  const wave = [0x34616a, 0x583039, 0x374069];
  const foam = [0x94baba, 0xb58376, 0x787ca7];
  const horizon = [[0.45, 0.145, -1], [-0.387, 0.235, -1], [0.39, 0.287, -1]];
  const beam = [0xff9959, 0xff5328, 0xe38884];
  function backdrop(g) {
    const k = g.abbey.level;
    const sound = Art.fjord(sky[k], false, k === 2);
    const clock = sound.userData.advance;
    sound.userData.advance = (t) => {
      clock(t, k === 2 ? 2 : 0);
      sound.userData.sun.fromArray(horizon[k]).normalize();
      sound.userData.air.coverage.value = 0.87;
    };
    sound.userData.advance(0);
    return sound;
  }
  function tide(k) {
    const rng = random(599);
    const noise = new T.DataTexture(
      Uint8Array.from({ length: 256 * 256 * 2 }, () => Math.floor(rng() * 256)),
      256, 256, T.RGFormat,
    );
    noise.wrapS = noise.wrapT = T.RepeatWrapping;
    noise.magFilter = T.LinearFilter;
    noise.minFilter = T.LinearMipmapLinearFilter;
    noise.generateMipmaps = noise.needsUpdate = true;
    const pigment = (a) => ({ value: new T.Color(a[k]) });
    const uniforms = {
      salt: { value: noise },
      sun: { value: new T.Vector3(...horizon[k]).normalize() },
      clock: { value: 0 },
      ash: pigment(ink), sea: pigment(wave), crest: pigment(foam), glint: pigment(beam),
      mist: { value: new T.Color(sky[k][8]) },
    };
    const mat = new T.ShaderMaterial({
      uniforms,
      vertexShader: `
        uniform float clock;
        varying vec3 pier;
        void main() {
          vec3 p=position;
          p.y+=sin(dot(p.xz,vec2(.53,.718))+clock*1.7)*.149+
              cos(dot(p.xz,vec2(-.72,1.296))+clock*1.816)*.069;
          pier=(modelMatrix*vec4(p,1.)).xyz;
          gl_Position=projectionMatrix*viewMatrix*vec4(pier,1.);
        }`,
      fragmentShader: `
        varying vec3 pier;
        uniform float clock;
        uniform sampler2D salt;
        uniform vec3 sun,ash,sea,crest,glint,mist;
        void main() {
          vec2 p=pier.xz;
          vec2 r=vec2(.0073,-.001)*clock;
          vec2 a=texture2D(salt,p*.004+r*.37).rg;
          vec2 b=texture2D(salt,mat2(.016,.009,-.009,.01)*p-r*.51+.011*a).rg;
          vec2 c=texture2D(salt,p*vec2(.026,.052)+r+.013*b).rg;
          vec2 f=texture2D(salt,p*vec2(.072,.127)+.044*b-1.56*r).rg;
          float d=length(p);
          float u=d-11.679-1.18*a.x-.679*b.x;
          float phase=sin(u*3.4+clock*2.63+4.93*b.x+1.42*c.y);
          float spill=exp(-abs(u)*.807)*(.13+.46*phase+.43*b.x+.52*c.y);
          float chop=length(vec2(a-.5))*.634+b.x*.244+c.y*.23+f.r*.146;
          float lace=smoothstep(.911,1.411,spill+.568*c.x+.291*f.r);
          float cap=smoothstep(.69,.892,chop)*f.y*(.613+.39*c.x);
          vec3 n=normalize(vec3(.875*(a.x-.5)+b.x*.47+c.x*.32+f.r*.08-.439,1.,
                   .812*(a.y-.5)+b.y*.43+c.y*.42+f.g*.14-.49));
          vec3 eye=normalize(cameraPosition-pier);
          vec3 h=normalize(eye+sun);
          float spec=pow(max(0.,dot(h,n)),107.);
          float wet=.2+.79*pow(1.-abs(dot(eye,n)),3.);
          vec3 col=mix(ash,sea,smoothstep(.256,.94,chop)*(.394+wet));
          col+=crest*(.11*cap+cap*cap*.69+lace*.936+max(0.,spill)*.096);
          col+=glint*spec*(.194+wet*2.638);
          gl_FragColor=vec4(mix(col,mist,smoothstep(25.,67.,d)),1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    mat.addEventListener("dispose", () => noise.dispose());
    const mesh = new T.Mesh(new T.PlaneGeometry(144, 144, 128, 128).rotateX(-pi / 2), mat);
    mesh.name = "绞盘下的潮沫";
    mesh.position.y = [-2.781, -1.73, -2.268][k];
    mesh.userData.solidGround = true;
    return mesh;
  }
  // Wind carries spray across the lower arcade. The gap in front of
  // the dais remains completely clear, including in overhead play.
  function spray(sea, k) {
    const mat = new T.ShaderMaterial({
      uniforms: sea.material.uniforms,
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      vertexShader: `
        varying vec3 rock;
        void main(){
          rock=position;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fragmentShader: `
        varying vec3 rock;
        uniform sampler2D salt;
        uniform float clock;
        uniform vec3 mist, crest;
        // In the rounded arcade a planar projection turns vertical
        // spray into hard diagonal stripes. Crossfade smooth noise in
        // world XZ layers instead. Nearby openings share the same swell.
        float veil(vec3 v){
          vec3 p=floor(v);
          vec3 q=fract(v);
          q=q*q*(3.-2.*q);
          vec2 uv=p.xz+q.xz+vec2(71.,109.)*p.y;
          vec2 a=texture2D(salt,(uv+.5)/256.).rg;
          vec2 b=texture2D(salt,(uv+vec2(71.5,109.5))/256.).rg;
          return mix(a.r,b.r,q.y);
        }
        void main(){
          vec3 p=rock*vec3(.413,.697,.427)+vec3(clock*.179,-clock*.069,-clock*.133);
          float m=veil(p);
          float n=veil(p.zxy*2.38+vec3(1.46*m,31.5,clock*.043));
          float a=veil(p.yzx*5.32+vec3(1.38*m,81.,1.26*n));
          float base=rock.y+1.26+.744*m;
          float fog=smoothstep(.261,.784,.535*m+.332*n+.133*a);
          float air=(1.-smoothstep(.231,4.16,abs(base)))*(.057+.403*fog);
          gl_FragColor=vec4(mix(mist,crest,.68*fog),air);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    const mesh = new T.Mesh(new T.CylinderGeometry(17.87, 13.91, 11.86, 52, 1, true), mat);
    mesh.name = "回廊潮雾";
    mesh.renderOrder = 1;
    mesh.raycast = () => {};
    return mesh;
  }
  function light(view, add) {
    const k = view.game.abbey.level;
    const fill = [0xff7538, 0xff542a, 0xff8e53][k];
    view.planSignature = "abbey/" + k;
    view.scene.fog.color.setHex(sky[k][8]);
    view.scene.background.setHex(sky[k][8]);
    view.sky.color.set([0xc1d9ff, 0xecc6bf, 0xc7d2ff][k]);
    view.sky.groundColor.set([0x445260, 0x663848, 0x48365d][k]);
    view.sky.intensity = 1.091;
    view.rim.color.set([0xffaf72, 0xff7041, 0xe89382][k]);
    view.rim.intensity = [2.416, 3.181, 2.89][k];
    view.rim.position.set(k === 1 ? -5 : 5.27, 3.26, -8.1);
    view.sun.position.set(-7.28, 14.87, 5.962);
    view.sun.color.set([0xeaf5ff, 0xffe2ce, 0xd8dfff][k]);
    view.sun.intensity = 2.321;
    add(0, 3.197, -9.249, fill, 57, 8.392);
    for (const d of [-1, 1]) {
      add(8.242 * d, 2.948, -6.961, fill, 35, 7.61);
      add(9.37 * d, 1.531, 4.961, fill, 23, 6.435);
    }
  }
  return { tide, spray, backdrop, light };
})();
