"use strict";
// A single instanced volume draw for the char bowls on the three courts.
// Each pixel integrates the density along the actual camera ray in metres.
// The bowl, crown and fuel bed are opaque surfaces. Embers remain live
// particles and the flame itself does not write a rectangular depth mask.
Art.braziers = (({ T }) => {
  const vertexShader = `
    uniform float scaleFire;
    varying vec3 front, centre;
    varying float localSize;
    void main(){
      front=position;
      localSize=scaleFire*instanceMatrix[0].x;
      centre=instanceMatrix[3].xyz;
      gl_Position=projectionMatrix*viewMatrix*vec4(centre+front*localSize,1.);
    }
  `;
  const fragmentShader = `
    uniform float now;
    uniform vec3 flank, core;
    #if WATCH == 1
      uniform vec4 sentry;
    #endif
    varying vec3 front, centre;
    varying float localSize;
    vec2 hash(vec2 v) {
      vec3 q=fract(vec3(v.xyx)*vec3(.1137,.1029,.1231));
      q+=dot(q,q.zyx+31.1);
      return fract((q.xx+q.yz)*q.zy);
    }
    float interpolate(vec2 p) {
      vec2 uv=floor(p),f=fract(p);
      f=f*f*(3.-2.*f);
      vec2 x=mix(hash(uv),hash(uv+vec2(1.,0.)),f.x);
      vec2 y=mix(hash(uv+vec2(0.,1.)),hash(uv+1.),f.x);
      return mix(x.x,y.x,f.y);
    }
    void main(){
      vec3 ray=isOrthographic?-vec3(viewMatrix[0].z,viewMatrix[1].z,viewMatrix[2].z)
        :normalize(centre+front*localSize-cameraPosition);
      vec3 halfBox=vec3(.788,1.014,.788);
      // An axis-parallel ray stays inside that slab. Multiplying
      // halfBox by sign(0) twice would incorrectly end the ray here.
      vec3 farPt=(halfBox-front*sign(ray))/max(abs(ray),vec3(.00001));
      float span=min(farPt.x,min(farPt.y,farPt.z));
      float seed=dot(centre.xz,vec2(.221,.613));
      float tick=now*1.91+seed*5.144;
      float len=.851+.082*sin(tick*2.341)+.067*sin(tick*5.876);
      float opacity=0.;
      vec3 energy=vec3(0.);
      for(int i=0;i<STEPS;i++) {
        vec3 p=front+ray*(span*(float(i)+.5)/float(STEPS));
        float u=(p.y+.978)/len;
        if(u<0.||u>1.945)continue;
        float y=u*.615;
        p.x-=.137*y*sin(tick*1.48-5.*u)+.165*y*y;
        p.z+=.099*y*sin(tick*1.74-6.43*u);
        float d=length(p.xz);
        if(d>.68-.28*y)continue;
        vec2 a=vec2(dot(p.xz,vec2(3.87,5.83))+seed+.316*sin(u*4.-tick),u*2.891-tick*1.566);
        vec2 b=vec2(dot(p.xz,vec2(-8.965,8.263))+seed,u*5.864-tick*3.74);
        float lobes=interpolate(a)*.71+interpolate(b)*.29;
        float plume=.328-.318*y+lobes*(.345+.177*y)-y*.142-d;
        float k=smoothstep(.013,.23,plume)*smoothstep(0.,.116,u)*(1.-smoothstep(.82,1.12,y));
        #if CRESSET == 1
          // Turbulence at the tops of the narrow tongues is visible only
          // on the near pier. Preserve the cheaper field pass for crowds.
          float curls=interpolate(a*2.633+b*1.362+vec2(-.634,tick*.316));
          float sheath=interpolate(b*1.681-vec2(tick*.216,tick*1.24));
          float fold=.123*(curls-.52)+.157*(sheath-.562);
          float tongue=plume+fold-.034-.093*y;
          k=smoothstep(.012,.128,tongue)*smoothstep(0.,.19,u)*(1.-smoothstep(.622,1.09,y));
          k*=.524+.364*sheath;
          plume+=fold;
        #endif
        float density=1.-exp(-k*span*9.637/float(STEPS));
        float temp=smoothstep(.083,.514,plume-.243*y+.146*lobes);
        vec3 c=mix(flank,core,temp);
        #if CRESSET == 1
          temp=clamp(temp+.053-.143*y,.0,.96);
          c=mix(vec3(.322,.03,.004),mix(flank,core,temp),smoothstep(-.111,.147,plume-.061*y));
          c*=1.+.171*curls-.056*sheath;
        #endif
        energy+=density*(1.-opacity)*c;
        opacity+=density*(1.-opacity);
      }
      if(opacity<.01)discard;
      float cover=1.;
      #if WATCH == 1
        if(sentry.w>0. && isOrthographic){
          vec3 gap=mat3(viewMatrix)*(centre+front*localSize-sentry.xyz);
          float h=length(gap.xy*vec2(1.42,.766));
          cover=1.-sentry.w*(1.-smoothstep(.412,.968,h))*smoothstep(.04,.64,gap.z);
        }
      #endif
      gl_FragColor=vec4(energy/opacity,.985*opacity*cover);
      #include <colorspace_fragment>
    }
  `;
  const pigments = [
    [0xc33a0d, 0xffe095],
    [0xff5216, 0xffdd83],
    [0xdb5515, 0xffebaf],
  ];
  return function flames(zone, pots, lite, scale = 1, close = false, sentry = null) {
    const time = { value: 0 };
    const [rim, spark] = pigments[zone];
    const mat = new T.ShaderMaterial({
      uniforms: {
        now: time,
        scaleFire: { value: scale },
        ...(sentry ? { sentry: { value: sentry } } : {}),
        flank: { value: new T.Color(rim).multiplyScalar(1.029) },
        core: { value: new T.Color(spark).multiplyScalar(1.521) },
      },
      vertexShader,
      fragmentShader,
      defines: { STEPS: close ? (lite ? 11 : 21) : lite ? 7 : 14, CRESSET: close ? 1 : 0, WATCH: sentry ? 1 : 0 },
      transparent: true,
      depthWrite: false,
    });
    const volume = new T.BoxGeometry(1.576, 2.028, 1.576);
    const fire = new T.InstancedMesh(volume, mat, pots.length);
    const stamp = new T.Matrix4();
    // Store the local flame envelope on the existing instance matrix.
    // Keep the lower edge just inside the basket at every size.
    pots.forEach(({ x, y, z, k = 1 }, i) => {
      stamp.makeScale(k, k, k).setPosition(x, y + 0.781 * scale * k, z);
      fire.setMatrixAt(i, stamp);
    });
    fire.userData.time = time;
    fire.renderOrder = 1;
    return fire;
  };
})(Art);
