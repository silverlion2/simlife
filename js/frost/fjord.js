"use strict";
// The camera moves through the harbor. The islands remain fixed against the
// quay, while the sky has no translational parallax. Everything is local.
Art.fjord = (() => {
  const { T, tau } = Art;
  const skyVertex = `
    varying vec3 dir;
    void main(){
      dir=position;
      vec4 clip=projectionMatrix*vec4(mat3(viewMatrix)*position,1.0);
      gl_Position=clip.xyww;
    }
  `;
  const skyFragment = `
    uniform sampler2D grain;
    uniform vec3 zenith,midair,horizon,light,under,fringe,sun;
    #ifdef REACH_COAST
    uniform vec3 fogColor;
    uniform vec4 front;
    #endif
    uniform float night,clock,dusk;
    varying vec3 dir;
    float cloud(vec2 p){
       vec2 d=vec2(clock*.000043,0.);
       mat2 r=mat2(1.59,1.29,-1.29,1.59);
       float f=texture2D(grain,p+d).r*.49;p=r*p;
       f+=.253*texture2D(grain,p+2.*d).r;p=r*p;
       f+=.146*texture2D(grain,p+5.*d).r;p=r*p;
       f+=.075*texture2D(grain,p+9.*d).r;p=r*p;
       return f+.036*texture2D(grain,p+12.*d).r;
    }
    float field(vec2 q){
       vec2 cell=floor(q);
       vec2 dice=texture2D(grain,(cell+.5)/256.).rg;
       float size=max(.064,1.1*length(fwidth(q)));
       float r=length(fract(q)-(.17+.66*dice));
       return smoothstep(.978,1.,dice.y)*exp(-2.*r*r/(size*size))*min(.97,.078/size)*(.7+.3*sin(9.*dice.x+clock*1.1));
    }
    #ifdef REACH_COAST
    // A fixed set of impact basins in local lunar coordinates. The
    // shading is evaluated on a curved disc; panning cannot spin or
    // advect the craters with the lower deck of clouds.
    float basin(vec2 p,vec2 centre,float r){
      float d=length(p-centre)/r;
      return -.179*(1.-smoothstep(.52,.89,d))
        +.103*(1.-smoothstep(.031,.277,abs(d-.904)));
    }
    vec3 lunar(vec3 v,float a,float radius){
      vec3 right=normalize(cross(sun,vec3(0.,1.,0.)));
      vec3 up=cross(right,sun);
      vec2 p=vec2(dot(v,right),dot(v,up))/radius;
      float z=sqrt(max(0.,1.-dot(p,p)));
      vec2 n=p/(.62+.38*z);
      vec2 dust=texture2D(grain,.0425*n+.29).rg;
      vec2 rock=texture2D(grain,.133*n+.425).rg;
      n+=.078*(dust-.5)+.027*(rock-.5);
      float maria=smoothstep(.426,.61,dust.r*.339+dust.y*.238+rock.g*.162+
        .227*texture2D(grain,.0069*n+.72).r+.034*rock.r);
      float d=dot(vec3(p,z),normalize(vec3(.385,.361,.924)));
      float phase=.274+.72*smoothstep(-.156,.244,d)+.12*d;
      float albedo=.791-.215*maria+.142*rock.x+.07*dust.x;
      albedo+=basin(n,vec2(.33,.54),.282)+basin(n,vec2(-.215,.39),.421)
             +basin(n,vec2(-.474,-.27),.243)+basin(n,vec2(.42,-.091),.194)
             +basin(n,vec2(.521,-.275),.123);
      float ray=length(n-vec2(-.081,-.737));
      float spokes=1.-smoothstep(.052,.295,ray);
      albedo+=.139*spokes+basin(n,vec2(-.081,-.737),.099);
      return vec3(.597,.79,1.)*phase*albedo+.146*light*pow(a/radius,5.);
    }
    // Two rows of auroral rays, aligned to the magnetic east. The narrow
    // vertical streaks move with the folds, but stars stay fixed behind.
    vec3 curtain(vec3 v,float y){
      if(y<.069||y>.90)return vec3(0.);
      vec2 q=v.xz/(.298+y);
      float time=clock*.039;
      float base=q.x*3.67+q.y*1.19;
      float width=.69*sin(base+time)+.32*sin(base*2.66-.783*time)
                  +.135*sin(4.1*base+.91*time);
      float s=y-.289-.112*width+.038*cos(q.y*3.4+.246*time);
      float phi=dot(v.xz,vec2(.83,-.442))+.035*width;
      vec2 fibers=texture2D(grain,vec2(phi*1.44-.0011*clock,.237+.004*s)).rg;
      float beam=texture2D(grain,vec2(phi*.169-.0007*clock,.45)).g;
      float fine=texture2D(grain,vec2(phi*.44+.0021*clock,.692+.013*s)).r;
      float streak=.15+.21*fibers.g+.42*fine+.27*fibers.r;
      float veil=smoothstep(-.035,.019,s)*exp(-max(0.,s)*(6.1+6.7*beam));
      float hem=smoothstep(-.028,.017,s)*exp(-max(0.,s)*31.);
      float second=s+.147+.044*sin(base*1.4+.18*time);
      float distant=smoothstep(-.034,.037,second)*exp(-max(0.,second)*10.);
      vec3 body=mix(vec3(.012,.249,.157),vec3(.121,.038,.282),smoothstep(.03,.19,s));
      vec3 light1=body*veil+vec3(.029,.068,.09)*distant+.37*body*hem;
      return light1*(.36+.64*beam)*streak*streak*smoothstep(.069,.214,y)*
        (1.-smoothstep(.674,.9,y));
    }
    #endif
    #ifdef CLOCK_COURT
    uniform float coverage;
    // Solar and lunar discs share the sky ray. The sun must not move
    // when the knight takes a step across the orrery. No billboards.
    vec3 corona(vec3 sky,vec3 v,float a) {
      const float radius=.053;
      vec3 right=normalize(cross(sun,vec3(0.,1.,0.)));
      vec3 above=cross(right,sun);
      vec2 p=vec2(dot(v,right),dot(v,above))/radius;
      float px=clamp(fwidth(a)/radius,.004,.148);
      if(a>.265)return sky;
      float r=length(p);
      vec2 radial=p/max(.0001,r);
      float time=clock*.012;
      vec2 shear=vec2(-radial.y,radial.x);
      vec2 spot=texture2D(grain,.053*radial+vec2(.282,-.101+time*.05)).rg;
      vec2 faint=texture2D(grain,.124*radial+.025*shear*spot.x+time*.076).rg;
      vec2 fine=texture2D(grain,.48*radial+.016*shear*faint.y+.082*radial*r-vec2(time*.13)).rg;
      float bead=spot.x*.52+faint.r*.307+fine.g*.173;
      float d=abs(r-1.);
      float ray=exp(-d*(3.86-3.3*bead));
      float veil=1.-smoothstep(2.7,4.93,r);
      float plasma=(.18+.38*coverage)*ray*(.082+.33*bead+.91*fine.r*faint.r);
      float fire=cos(3.16*radial.y+2.34*radial.x+clock*.071);
      float edge=abs(r-.989-spot.x*.044-fine.g*.02);
      float filament=exp(-edge*6.3)*pow(bead,.7)*(.63+.72*fine.g+.19*fire);
      float rim=1.-smoothstep(.008,.041+px,d);
      float disc=1.-smoothstep(1.-px,1.+px,r);
      // The delayed central shock runs the umbra back off the disk.
      // The diamond and the last visible crescent meet along its edge.
      vec2 center=vec2(-.314,.136)*(1.-coverage);
      float moon=length(p-center);
      float umbra=1.-smoothstep(.941-px,.941+px,moon);
      float cusp=length(p-vec2(.936,-.353));
      float sparkle=exp(-6.87*cusp)*(1.56-.93*coverage);
      vec3 flare=vec3(1.,.39,.092)*plasma+
                 vec3(1.31,.325,.053)*filament+
                 vec3(1.,.74,.32)*(.5*rim+2.3*disc);
      vec3 shadow=vec3(.013,.005,.023)+vec3(.062,.009,.016)*pow(min(1.,moon),7.);
      vec3 diamond=vec3(1.,.626,.232)*(sparkle+1.5*exp(-22.*cusp));
      return mix(sky,mix(sky+flare,shadow,umbra)+diamond,veil);
    }
    #endif
    void main(){
       vec3 v=normalize(dir);
       float y=max(0.,v.y),a=length(v-sun);
       float warm=exp(-2.16*a);
       vec3 color=mix(horizon,midair,smoothstep(.0,.38,y));
       color=mix(color,zenith,smoothstep(.17,.92,y));
       color+=light*(.56*warm+.284*exp(-8.*a));
       float radius=mix(.047,.057,night);
       float disk=1.-smoothstep(radius-.0012,radius+.00057,a);
       vec3 glow=light*(.24*exp(-37.*abs(a-radius))+.44*exp(-11.4*a)+.72*exp(-38.*a));
       #ifdef CLOCK_COURT
       vec2 fieldUV=v.xz/(.613+y);
       color+=vec3(.88,.78,1.)*(field(fieldUV*133.)+.79*field(fieldUV*63.))*smoothstep(.081,.383,y);
       color=mix(color,color*vec3(.414,.52,.87),.93*coverage);
       glow=vec3(0.);
       color=corona(color,v,a);
       #else
       if(night>0.){
         vec2 sky=v.xz/(.64+y);
         float stars=field(sky*160.)+.94*field(sky*67.);
         color+=vec3(.76,.88,1.)*stars*smoothstep(.075,.36,y)*night;
         #ifdef REACH_COAST
         color+=curtain(v,y)*night*(1.-disk);
         if(disk>0.){
           vec3 face=lunar(v,a,radius);
           color*=1.-.873*disk*night;
           glow=mix(glow,face,disk*night);
         }
         #else
         // A translucent curtain that follows the high latitude horizon.
         vec2 q=v.xz/(y+.25);
         float folds=sin(q.x*3.6+q.y*.47+clock*.054)+sin(q.x*6.-q.y+.02*clock)*.32;
         float s=y-.34-folds*.065+.027*cos(q.y*4.);
         float edge=smoothstep(-.05,.018,s)*exp(-max(0.,s)*11.5);
         float threads=.22+.43*cloud(vec2(v.x*.68+v.z*.19+folds*.005-clock*.0004, .46+y*.002));
         color+=mix(vec3(.012,.18,.139),vec3(.058,.043,.12),smoothstep(.04,.15,s))*edge*threads*night;
         float crater=cloud((v.xz+v.y*.57)*.3);
         glow+=vec3(.56,.74,.96)*disk*(1.22-.67*crater)*night;
         #endif
       }
       if(night<1.){
         glow+=disk*vec3(2.,1.34,.85)*(1.08-dusk*.22)*(1.-night);
       }
       #endif
       // Project the lower cloud deck onto a shallow dome. A second sample
       // toward the light exposes the silver or diffused orange border.
       vec2 p=v.xz/(.135+y)*.021+vec2(.27,.743);
       float f=cloud(p);
       float shade=cloud(p+normalize(sun.xz)*.0013+vec2(0.,.0002));
       float opacity=smoothstep(.423,.671,f)*smoothstep(.017,.157,y);
       float band=smoothstep(-.037,.13,f-shade);
       vec3 layer=mix(under,fringe,clamp(.19+band*.51+.66*(1.-opacity),.0,1.));
       layer+=light*warm*(.28+.64*band);
       #ifdef REACH_COAST
       // Separate the streaks above the weather from the slower, lower
       // cloud deck. Probe the sun-facing side and shaded underside at
       // two different depths to pick up a thin silver lining in shadow.
       vec2 flow=vec2(clock*.000094,clock*.000021);
       vec2 high=mat2(1.6,.38,-.27,.63)*v.xz/(.19+y)*.042+flow;
       vec2 comb=texture2D(grain,high*vec2(.56,1.88)).rg;
       vec2 thread=texture2D(grain,high*vec2(1.3,6.4)+comb*.01).rg;
       float tuft=smoothstep(.479,.707,dot(vec4(comb,thread),vec4(.47,.228,.127,.175)));
       float veil=tuft*smoothstep(.018,.35,y)*(.178-.117*night);
       vec3 cirrus=mix(under,fringe,.667+comb.g*.296)+.249*warm*light;
       color=mix(color,cirrus,veil);
       vec2 pole=normalize(sun.xz)*.0036;
       vec2 trace=p+vec2(clock*.000043,0.);
       vec2 inner=texture2D(grain,trace-.6*pole).rg;
       vec2 upper=texture2D(grain,trace+pole).rg;
       float dust=texture2D(grain,trace*vec2(7.19,5.1)+inner*.0067).g;
       float mantle=.117*(inner.g-.5)+.166*(inner.r-.5)+.061*(dust-.5);
       float cover=f+mantle+.045*(upper.g-.5);
       float weather=smoothstep(.019,.171,y);
       float bed=smoothstep(.343,.728,cover);
       float stack=.62*smoothstep(.418,.652,f)+.38*bed;
       float brim=clamp(.43+2.49*(f-shade)+.54*(inner.r-upper.r)
                      +.272*(dust-.52)+.173*(inner.g-upper.g),0.,1.);
       float plume=clamp(.357+brim*.67+.37*(1.-stack)-.29*bed,0.,1.);
       layer=mix(under*.841,fringe,plume);
       // The cloud rims warm up first. Leave an island of saturated colour
       // around the sunset instead of brightening the whole frame.
       float ice=pow(brim,3.)*(.137+.321*(1.-night));
       vec3 back=light*(.17+.54*brim+ice+.49*(1.-bed));
       layer+=back*warm+fringe*ice*.41;
       layer*=1.-.12*dusk*bed;
       color*=1.-dusk*.135*warm;
       // A low deck passes under cirrus. The darkest area
       // moves with the front, leaving a narrow sunlit edge upwind.
       float bank=mix(front.x,front.y,.42);
       float ridge=.51*upper.g+.34*inner.r+.15*dust;
       float shroud=smoothstep(.236,.716,ridge+bank*.33);
       vec3 bronze=mix(under*.714,fringe,.16+.176*brim);
       bronze*=mix(vec3(.89,.984,1.08),vec3(1.31,.938,.744),front.z);
       layer=mix(layer,bronze,bank*(.36+.391*shroud));
       layer+=ice*fringe*bank*.23;
       glow*=1.-bank*.81;
       opacity=weather*mix(stack,.714+.286*shroud,bank);
       color*=1.-.267*bank;
       #endif
       #ifdef CLOCK_COURT
       // Dense cloud only grazes the edge of the solar disc.
       opacity*=.107+.834*smoothstep(.047,.236,a);
       layer*=1.-.51*coverage;
       #endif
       color=mix(color+glow,layer+glow*.18,opacity*(.94-.35*night));
       #ifdef REACH_COAST
       // The geometry ends below the true horizon, especially in the air.
       // Continue the fog into the sky. Keep both slopes zero where
       // the ocean clip plane crosses the ray, even at a wide FoV.
       float shelf=max(.001,(cameraPosition.y+.4)*.00262);
       float rim=smoothstep(-shelf,.088,v.y);
       float az=atan(v.x,v.z)*.15915494;
       vec2 strand=vec2(az*8.,v.y*19.);
       vec2 threads=texture2D(grain,strand+vec2(.0009*clock,0.)).rg;
       float coastBelt=1.-smoothstep(.014,.109,abs(v.y-.007));
       float mist=rim*(1.-rim)*coastBelt;
       vec3 belt=mix(fogColor,color,.54+.079*(threads.r-.5));
       color=mix(fogColor,color,rim)+mist*(belt-fogColor)*.81;
       color+=light*mist*(.13+.066*threads.y)*(.21+warm);
       #endif
       gl_FragColor=vec4(max(color,vec3(.0)),1.);
       #include <colorspace_fragment>
    }
  `;
  // Keep striations in the islands' local frame: the sea chart moves and
  // scales the headlands as a group. Use world space only for the eye ray.
  const ridgeVertex = `
    attribute vec3 face;
    attribute vec3 fold;
    varying vec3 rock,wall,ray,escarpment;
    void main(){
      rock=face;
      escarpment=fold;
      wall=position;
      ray=(modelMatrix*vec4(position,1.)).xyz-cameraPosition;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }
  `;
  const ridgeFragment = `
    varying vec3 rock,wall,ray,escarpment;
    uniform sampler2D grain;
    uniform vec3 horizon,shade,glacier,light,sun,fogColor;
    uniform float night,dusk,clock;
    void main(){
      vec3 v=normalize(ray);
      vec3 plane=cross(dFdx(wall),dFdy(wall));
      vec3 n=plane*inversesqrt(max(1.e-16,dot(plane,plane)));
      // The large shoulder rolls continuously. Sharp crevices retain a
      // smaller proportion of their physical triangle normals.
      float shoulder=dot(escarpment,escarpment);
      if(shoulder>.001){
        vec3 rounded=escarpment*inversesqrt(shoulder);
        if(dot(rounded,n)<0.) rounded*=-1.;
        n=normalize(mix(n,rounded,.743));
      }
      float back=rock.z, high=smoothstep(.11,9.,wall.y);
      float sunward=exp(-length(sun-v)*3.6);
      // Overlapping strata run down the escarpment. Broad high shelves
      // catch the snow first, leaving narrow gullies on the exposed face.
      vec2 p=vec2(wall.x*.82+wall.z*.59+.19*wall.y,wall.y*.56-wall.x*.141+.203*wall.z);
      vec2 g=texture2D(grain,p*.0021).rg;
      vec2 h=texture2D(grain,p*.0064+g*.0063).rg;
      vec2 b=texture2D(grain,p*vec2(.018,.034)+h*.007).rg;
      // Directional veins break up the snow into runnels. A derivative
      // taper keeps the far ridges quiet on lower-resolution displays.
      vec2 fault=vec2(wall.x*.81-wall.z*.49+.16*wall.y,wall.y*.246+wall.z*.118);
      vec2 rift=texture2D(grain,fault*.0091+g*.0073).rg;
      float detail=1.-smoothstep(.11,.84,length(fwidth(fault)));
      // Glacial seams run towards the foot, broader at the buttresses.
      // Modulate the slope hint with the same noise as the snow cover.
      float flute=.47*(rift.x-.5)+.297*(h.g-.5)+.22*(g.x-.5);
      float scar=abs(.68*rift.g+.32*h.r-.5);
      float grainMask=smoothstep(.023,.245,scar);
      if(shoulder>.001)
         n=normalize(n+vec3(flute,-.21*flute+.103*(g.g-.5),-flute*.68)*(.37+.45*detail));
      float drift=g.r*.23+h.r*.24+b.r*.13+.33*rift.x+.07*grainMask;
      float ledge=.52*smoothstep(.11,.85,abs(n.y))+.29*g.g+.19*grainMask;
      float ore=h.g*.63+b.g*.37;
      float crest=smoothstep(.451,.592,rock.y+.23*(ledge-.48)+.63*(drift-.5)+.131*(ore-.5));
      crest*=.764+.236*smoothstep(.128,.62,rift.g+.29*(ore-.434));
      float carved=clamp(.34+.35*n.x+.51*dot(n,sun)+.64*n.y,0.,1.);
      float relief=smoothstep(.24,.59,back);
      float lit=mix(rock.x,carved,.795*relief);
      float grainShadow=detail*(.45*rift.g+.55*b.g-.5);
      vec3 dark=shade*(.367+.97*lit+.65*(ore-.48)+.17*grainShadow);
      vec3 snow=glacier*(.26+.74*lit+.38*(drift-.48)+.148*grainShadow);
      vec3 base=mix(dark,snow,crest);
      // A thin band of moving mist hides the hard waterline. Separate the
      // three depth bands without washing the snow into the horizon colour.
      vec2 air=texture2D(grain,wall.xz*.00146+vec2(clock*.000114,0.)).rg;
      float mist=1.-smoothstep(-.42,1.23+air.r*3.82+back*4.11,wall.y);
      float haze=.046+.29*back+.147*(1.-high)+mist*(.154+.209*air.g);
      vec3 tint=mix(fogColor,horizon,mix(.076,.54,high));
      vec3 outColor=mix(base,tint,min(.864,haze));
      outColor+=light*sunward*(.076+.157*back+.17*lit*high);
      if(rock.y<-.5)outColor=mix(outColor,vec3(.99,.47,.115),.38+dusk*.37+night*.56);
      #ifdef REACH_COAST
      // The sea plane supplies the waterline. Let the low dark toes of
      // the far ridges soften into the same bank instead of a pasted edge.
      float seaFoot=wall.y*1.21-7.35;
      float veil=(1.-smoothstep(.0,7.72+air.r*3.1,seaFoot))*(.33+.26*back);
      outColor=mix(outColor,mix(fogColor,horizon,.144),veil);
      #endif
      gl_FragColor=vec4(outColor,1.);
      #include <colorspace_fragment>
    }
  `;
  function archipelago(south) {
    const rng = Art.random(4281), scree = Art.random(207467);
    const vertices = [], traits = [], folds = [];
    const tilt = new Map();
    // Open the southern sound around the new quay. Retain the northern
    // peaks as permanent bearings when walking back across the bridge.
    const v = (a, r, h) => {
      const z = Math.cos(a) * r;
      const t = south ? Math.min(1, Math.max(0, z / 25)) : 0;
      return [Math.sin(a) * r, h, z + 72 * t * t * (3 - 2 * t)];
    };
    const face = (a, b, c, lit, snow, far) => {
      vertices.push(...a, ...b, ...c);
      for (const p of [a, b, c]) {
        traits.push(lit, snow > 0 ? snow + p[1] * 0.022 : snow, far);
        const no = tilt.get(p);
        if (no) folds.push(Math.round(127*no.x), Math.round(127*no.y), Math.round(127*no.z));
        else folds.push(0, 0, 0);
      }
    };
    const slope = (a, k) =>
      Math.sin(5 * a + 1.52 * k) +
      0.43 * Math.sin(9 * a + k * 3) +
      0.29 * Math.sin(17 * a - k) +
      0.16 * Math.sin(38 * a + k * 7.3) +
      0.093 * Math.sin(111 * a + 2 * k) +
      0.044 * Math.sin(189 * a - k);
    // Three rings of independently shaped headlands. The low, uneven coast
    // leaves a channel at the two approaches to the port.
    for (let k = 0; k < 3; k++) {
      const far = k * 0.43,
        n = 512,
        profile = [];
      for (let i = 0; i < n; i++) {
        const a = (tau * i) / n,
          r = 50 + k * 27 + Math.sin(a * 12 + 1) * 2.14;
        const rise = slope(a, k);
        const height = [1.04, 6.24, 13.8][k] + rise * [2.29, 4.82, 8.32][k] + (rng() - 0.52) * (k + 1) * 0.67;
        // Broken cornices share their shoulders with neighbouring spurs.
        // Keep the inhabited first band pinned to its old survey.
        const crux = Math.abs(Math.sin(11*a+k*.604+.264*Math.sin(23*a-k)));
        const blade = (1-crux)**3.43 + .36*(1-Math.abs(Math.cos(29*a-1.263*k)))**2.15;
        const h = Math.max(-0.84, height + k*(2.27*blade-.518));
        const points = [
          v(a, r - 7, -0.89),
          v(a + 0.039 * Math.sin(a * 8 + k), r - 4 - 0.77 * rise, h * 0.31),
          v(a + 0.019 * Math.sin(a * 8 + k), r - 2.9 + rng(), h * (0.573 + 0.176 * rng())),
          v(a, r, h),
        ];
        if (k) {
          // The shoulder and the toe are displaced radially. A very narrow
          // crest above a wide apron catches grazing light across the fjord.
          // Leave the inshore ring (and its forest) unmodified.
          const spur = Math.sin(13*a-k)+.44*Math.sin(31*a+2*k)+.21*Math.sin(62*a+4.41);
          const crag = Math.sin(18*a+k)+.48*Math.cos(41*a-1.63*k);
          const width = (k===2 ? 21 : 14.1) + 2.21*spur + .39*h;
          const wind = .015*Math.sin(11*a+k)+.0062*Math.sin(37*a-k);
          const u = .46*(scree()-.5);
          points.splice(0, 3,
            v(a+wind*2, r-width, -.97),
            v(a+wind*1.65, r-.81*width+u, h*(.114+.043*crag)),
            v(a+.59*wind, r-.53*width+.983*crag, h*(.336+.064*spur)+u),
            v(a-.36*wind, r-.319*width+1.134*spur, h*(.583-.063*crag)-u),
            v(a-.59*wind, r-.168*width-.652*spur, h*(.778+.063*crag)+u)
          );
          // A mid-slope shelf and the broken rim above the snow line.
          // Split alternating ribs to avoid a ring of identical facets.
          for (const j of [4, 3, 2]) {
            const lower=points[j], upper=points[j+1];
            const curve=Math.sin(28*a+k+j)+.526*Math.cos(49*a-j+.8*k);
            const cut=.29*Math.sin(53*a-.47*j)+.43*Math.cos(9*a+j)*curve;
            const t=.487+.141*Math.cos(23*a+j*3.93);
            const buckle=Math.min(1, Math.max(0,h/6));
            const v=lower.map((value,axis)=>value+(upper[axis]-value)*t);
            v[0]+=Math.sin(a)*cut*buckle;
            v[1]+=curve*.377*buckle;
            v[2]+=Math.cos(a)*cut*buckle;
            points.splice(j+1,0,v);
          }
        }
        profile.push({ a, r, h, points });
        if (k === 0 && h > 0.08) {
          for (let j = 0; j < 6; j++) {
            const u = a + (rng() * tau) / n,
              t = r - rng() * 1.6,
              H = 0.29 + rng() * 1.28,
              w = H * 0.0031;
            face(v(u - w, t, h * 0.8), v(u, t, h * 0.81 + H), v(u + w, t, h * 0.8), rng() * 0.31, 0, 0.01);
          }
        }
      }
      if (k) {
        // Use neighbours across both seams. Adjacent triangles share a
        // tangent at every vertex without merging the per-face mineral tint.
        const along=new T.Vector3(), up=new T.Vector3(), tmp=new T.Vector3();
        for (let i=0;i<n;i++) {
          const a=profile[(i+n-1)%n].points;
          const b=profile[i].points;
          const c=profile[(i+1)%n].points;
          for(let j=0;j<b.length;j++){
            along.fromArray(c[j]).sub(tmp.fromArray(a[j]));
            up.fromArray(b[Math.min(j+1,b.length-1)]).sub(tmp.fromArray(b[Math.max(j-1,0)]));
            const normal=new T.Vector3().crossVectors(up,along).normalize();
            if (normal.x*b[j][0]+normal.z*b[j][2]>0) normal.negate();
            tilt.set(b[j],normal);
          }
        }
      }
      for (let i = 0; i < n; i++) {
        const p = profile[i],
          q = profile[(i + 1) % n],
          angle = p.a;
        const lit = Math.min(1, Math.max(0, 0.47 - 0.53 * Math.cos(angle * 8 + 3 * k) + 0.36 * (p.h - q.h)));
        for (let j = 0; j < p.points.length - 1; j++) {
          // A single snow line per ridge. Vary the rock below it without
          // drawing hard borders along the tessellation rows.
          const grain = j < 3 ? rng : scree;
          const frost = k===2 ? .141 : .112;
          const chance = j===2 && k ? rng() : scree();
          const snow = k ? frost + chance*.034 : 0;
          const p1 = p.points[j],
            p2 = p.points[j + 1],
            q1 = q.points[j],
            q2 = q.points[j + 1];
          face(p1, q1, p2, lit * 0.84 + grain() * 0.18, snow, far);
          face(q1, q2, p2, lit * 0.8 + grain() * 0.24, snow, far);
        }
        if (k === 0 && p.h > 0.16 && (i % 31 === 7 || i % 61 === 8)) {
          const side = 0.005 + rng() * 0.007;
          for (let j = 0; j < 6; j++) {
            const u = angle + j * side,
              t = p.r - 3.5;
            const H = p.h + 1 + (j === 2 ? 1.8 : rng() * 0.535);
            const ll = v(u - side * 0.45, t, 0.1),
              lr = v(u + side * 0.45, t, 0.1),
              ul = v(u - side * 0.45, t, H),
              ur = v(u + side * 0.45, t, H);
            const b = 0.34 * rng();
            face(ll, lr, ul, b, 0, 0.16);
            face(ul, lr, ur, b, 0, 0.16);
            face(ul, ur, v(u, t, H + (j === 2 ? 1.46 : 0.55)), 0.19, 0, 0.04);
            if (j !== 3) {
              const x = side * 0.16;
              face(
                v(u - x, t - 0.14, H - 0.48),
                v(u + x, t - 0.14, H - 0.48),
                v(u, t - 0.14, H - 0.2),
                1,
                -1,
                0.14,
              );
            }
          }
        }
      }
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
    geo.setAttribute("face", new T.Float32BufferAttribute(traits, 3));
    geo.setAttribute("fold", new T.Int8BufferAttribute(folds, 3, true));
    return geo;
  }
  const sets = [
    // Dusk, clear daylight, moonlight. The port has its own ground-level mist.
    [0x18264b, 0x6c758f, 0xf9a26a, 0xffa45a, 0x494963, 0xffbaa0, 0x32354a, 0xbfa7a6, 0x60788d],
    [0x185086, 0x66a6d2, 0xe1f4ff, 0xc9e3e9, 0x5c80a1, 0xfffff2, 0x22476b, 0xeeffff, 0xc3ddec],
    [0x05091e, 0x142348, 0x62789a, 0x455796, 0x151c39, 0x304369, 0x090f22, 0x667bb3, 0x203252],
  ];
  const keys = ["zenith", "midair", "horizon", "light", "under", "fringe", "shade", "glacier", "fogColor"];
  return function fjord(tint = null, south = false, eclipse = false) {
    const ridge = new T.Group();
    const rng = Art.random(8455);
    const data = Uint8Array.from({ length: 256 * 256 * 2 }, () => Math.floor(rng() * 256));
    const tex = new T.DataTexture(data, 256, 256, T.RGFormat);
    tex.wrapS = tex.wrapT = T.RepeatWrapping;
    tex.magFilter = tex.minFilter = T.LinearFilter;
    tex.needsUpdate = true;
    const uniforms = {
      grain: { value: tex },
      sun: { value: new T.Vector3() },
      clock: { value: 0 },
      dusk: { value: 1 },
      night: { value: 0 },
      coverage: { value: 0 },
    };
    for (const name of keys) uniforms[name] = { value: new T.Color() };
    const sky = new T.ShaderMaterial({
      uniforms,
      defines: eclipse ? {CLOCK_COURT: 1} : {},
      vertexShader: skyVertex,
      fragmentShader: skyFragment,
      side: T.BackSide,
      depthWrite: false,
    });
    sky.addEventListener("dispose", () => tex.dispose());
    const sphere = new T.Mesh(new T.SphereGeometry(144, 32, 20), sky);
    sphere.frustumCulled = false;
    sphere.renderOrder = 24;
    const island = new T.ShaderMaterial({
      uniforms,
      vertexShader: ridgeVertex,
      fragmentShader: ridgeFragment,
      side: T.DoubleSide,
    });
    ridge.add(sphere, new T.Mesh(archipelago(south), island));
    let current = -1;
    ridge.userData.advance = (t, mood) => {
      uniforms.clock.value = t;
      if (mood !== current) {
        current = mood;
        uniforms.dusk.value = +(mood === 0);
        uniforms.night.value = +(mood === 2);
        uniforms.sun.value
          .fromArray(
            [
              [1, 0.154, -0.32],
              [0.6, 0.64, -0.71],
              [0.37, 0.421, -1],
            ][mood],
          )
          .normalize();
        if (eclipse) uniforms.sun.value.set(.373,.206,-1).normalize();
        keys.forEach((key, i) => uniforms[key].value.set((tint || sets[mood])[i]));
      }
    };
    ridge.userData.air = uniforms;
    ridge.userData.sun = uniforms.sun.value;
    ridge.userData.advance(0, 0);
    return ridge;
  };
})();

// Project the harbor through a camera below the water. A plane in camera
// space clips the keel. Reuse the overview's texture and restore the render
// target and shadow state before drawing the town or exporting an image.
Art.reflectChannel = (() => {
  const { T } = Art;
  const d = new T.Vector3(),
    plane = new T.Plane(),
    c = new T.Vector4(),
    q = new T.Vector4();
  const colors = [0xffb55e, 0xb7dcfc, 0x75a7f8];
  return function channel(view, photo = false, w = view.stroll) {
    const { water, gl, scene, mood } = view;
    if (!water) return;
    const { sea, reflection: r } = water,
      eye = w.camera;
    const p = eye.position;
    r.star.value.copy(w.fjord.userData.sun);
    r.shimmer.value.set(colors[mood]);
    r.lampLight.value = view.lampScale;
    r.perspectiveSea.value = 1;
    water.key = null;
    const shore = Math.max(Math.abs(p.x) - 18, Math.abs(p.z) - 20) > -7.88;
    if (!shore || eye.rotation.x > 0.607 || (!photo && (view.software || view.quality === "fast"))) return;
    const mirror = (w.mirror ??= new T.PerspectiveCamera());
    const y = sea.geometry.attributes.position.getY(0);
    eye.getWorldDirection(d);
    if (!photo && d.x * p.x + d.z * p.z < -8) return;
    mirror.position.set(p.x, 2 * y - p.y, p.z);
    mirror.lookAt(d.set(d.x, -d.y, d.z).add(mirror.position));
    mirror.updateMatrixWorld();
    mirror.projectionMatrix.copy(eye.projectionMatrix);
    plane.normal.set(0, 1, 0);
    plane.constant = -y;
    plane.applyMatrix4(mirror.matrixWorldInverse);
    c.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
    const a = mirror.projectionMatrix.elements;
    q.set((Math.sign(c.x) + a[8]) / a[0], (Math.sign(c.y) + a[9]) / a[5], -1, (1 + a[10]) / a[14]);
    const denom = c.dot(q);
    if (denom <= 0.002) return;
    c.multiplyScalar(2 / denom);
    a[2] = c.x;
    a[6] = c.y;
    a[10] = c.z + 1;
    a[14] = c.w;
    r.mirrorMatrix.value.multiplyMatrices(mirror.projectionMatrix, mirror.matrixWorldInverse);
    const width = photo ? 1536 : view.quality === "fine" ? 920 : 608;
    const height = Math.round(width / eye.aspect);
    if (!view.mirror) view.mirror = new T.WebGLRenderTarget(width, height);
    else view.mirror.setSize(width, height);
    const prev = gl.getRenderTarget(),
      { autoUpdate, needsUpdate } = gl.shadowMap;
    try {
      sea.visible = false;
      gl.shadowMap.autoUpdate = gl.shadowMap.needsUpdate = false;
      gl.setRenderTarget(view.mirror);
      gl.render(scene, mirror);
      r.reflected.value = view.mirror.texture;
      r.perspectiveSea.value = 2;
    } finally {
      gl.setRenderTarget(prev);
      gl.shadowMap.autoUpdate = autoUpdate;
      gl.shadowMap.needsUpdate = needsUpdate;
      sea.visible = true;
    }
  };
})();
