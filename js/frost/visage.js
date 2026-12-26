"use strict";
// The close camera reveals the eyes, expressions and clothes that were a
// handful of pixels in the town. Use the same proportions, dyes and bones.
// All dimensions below the neck and above it are still in world metres.
Art.visage=(()=>{
  const {T,pi,tau,alloy,lit,complexion}=Art;
  const {sin,cos,abs,exp,sqrt,min,max,pow}=Math;
  const clamp=(x,a=0,b=1)=>min(b,max(a,x));
  const soft=x=>clamp(x)**2*(3-2*clamp(x));
  const hump=(a,b,c)=>exp(-(((a-b)/c)**2));
  const sides=[-1,1];
  const gold=alloy(0xe9b860),pearl=alloy(0xf9e3b2),brass=alloy(0xb87738);
  const tint=(color,w)=>new T.Color(color.tint??color).multiplyScalar(w).getHex();
  const blend=(a,b,r)=>new T.Color(a.tint??a).lerp(new T.Color(b.tint??b),r).getHex();
  // Width, chin breadth, cheek projection, brow, eye width, nose base,
  // length of bridge, corners of the mouth, youthful/aged.
  const heads=[
    [1.025,1.23,.0085,.0079,.0261,.0174,1.13,.0008,.817],
    [1.042,1.068,.0102,.0039,.0274,.0201,.911,.0051,.309],
    [.982,.989,.0064,.0061,.0271,.0151,.965,.0013,.093],
    [.991,1.03,.0087,.0047,.0269,.0142,1.086,-.0022,.419],
    [1.016,1.16,.0093,.0061,.0243,.0239,1.143,.0068,1],
    [.972,.955,.0091,.0039,.0287,.0171,1.034,.0018,.07],
  ];
  const ratios=[
    [-.147,.008,.009,.062],[-.144,.031,.051,.045],
    [-.139,.043,.072,.029],[-.127,.058,.084,.023],
    [-.108,.076,.091,.018],[-.084,.092,.102,.012],
    [-.048,.107,.114,.008],[-.021,.113,.118,.006],
    [.011,.111,.115,.005],[.043,.114,.119,.005],
    [.079,.116,.117,.003],[.111,.106,.108,-.004],
    [.151,.073,.084,-.018],[.161,.048,.056,-.016],[.171,.008,.011,-.011],
  ];
  // Smooth interpolation along the jaw and temples, avoiding any foldover
  // at the top of the skull. Local +Z looks along the actor's gaze.
  function profile(y,field){
    let j=1;
    while(j<ratios.length-1&&ratios[j][0]<y)j++;
    const p=ratios[Math.max(0,j-2)],a=ratios[j-1],b=ratios[j],q=ratios[Math.min(ratios.length-1,j+1)];
    const r=b[0]-a[0],t=clamp((y-a[0])/r);
    const u=(b[field]-p[field])/(b[0]-p[0]);
    const v=(q[field]-a[field])/(q[0]-a[0]);
    return a[field]+(b[field]-a[field])*soft(t)+r*t*(1-t)*((1-t)*u-t*v);
  }
  function sculpture(i){
    const [size,jaw,cheeks,brows,,nose,reach,smile,age]=heads[i];
    const eyes=[.008,.011,.009,.01,.017,.009][i];
    const center=.048*size;
    const bridge=-.037*reach;
    const width=y=>profile(y,1)*size*(1+(jaw-1)*hump(y,-.106,.041));
    function depth(x,y){
      const w=width(y),u=abs(x),front=sqrt(max(0,1-(x/w)**2));
      // Malar volume, socket, brow, nasolabial fold, bridge, nostril and tip.
      const cheekbone=cheeks*hump(u,.058,.033)*hump(y,-.025,.028);
      const ridge=brows*hump(u,.043,.036)*hump(y,eyes+.027,.0129);
      const socket=-.0097*hump(u,center,.022)*hump(y,eyes,.012);
      const bridgeHeight=.0237*reach*hump(x,0,.0121)*hump(y,-.012,.042);
      const tip=.034*reach*hump(x,0,nose*.849)*hump(y,bridge,.012);
      const wing=.0153*hump(u,.92*nose,.0075)*hump(y,bridge-.004,.0087);
      const fold=-.0042*(age+.14)*hump(u,.028-(y+.045)*.646,.0047)*hump(y,-.065,.021);
      const lip=.0061*hump(x,0,.042)*hump(y,-.077,.019);
      const philtrum=.0028*hump(u,.005,.004)*hump(y,-.061,.009);
      const chin=.008*hump(x,0,.033)*hump(y,-.116,.013);
      const swell=cheekbone+ridge+socket+bridgeHeight+tip+wing+fold+lip+philtrum+chin;
      return profile(y,3)+profile(y,2)*front+soft(front*2.2)*swell;
    }
    function skin(form,skin){
      const mesh=new T.BufferGeometry(),xyz=[],idx=[],tints=[];
      // More samples on the bridge, lips and eyelids than in the hairline.
      const n=112,m=79;
      for(let j=0;j<=m;j++){
        const y=-.147+.317*(.82*j/m+.18*(j/m)**3);
        const w=width(y),z=profile(y,3);
        for(let k=0;k<=n;k++){
          const a=k/n-.5,angle=pi*(a*.996+a**3*4.016);
          const x=w*sin(angle),u=abs(x),front=cos(angle);
          const zz=front>0?depth(x,y):z+front*profile(y,2);
          xyz.push(x,y,zz);
          if(j&&k){
            const q=j*(n+1)+k;
            idx.push(q-n-2,q-n-1,q,q-n-2,q,q-1);
          }
          const shade=soft(front*2.1);
          const eye=hump(u,center,.032)*hump(y,eyes+.002,.013)*shade;
          const fold=hump(u,.028-(y+.045)*.646,.0031)*hump(y,-.067,.026)*age*shade;
          const nostril=hump(u,.71*nose,.006)*hump(y,bridge-.009,.0049);
          const ruddiness=(.169*hump(x,0,nose*1.6)*hump(y,bridge,.018)
            +.238*hump(u,.064,.031)*hump(y,-.028,.024))*shade;
          const shadow=1-.36*eye-.26*fold-.56*nostril*shade-.21*hump(y,-.1,.007)*hump(u,0,.027)
            -.153*hump(y,.089,.026)-.157*hump(y,-.136,.026);
          const warm=.056*hump(u,.056,.036)*shade;
          tints.push(shadow*(1+.88*ruddiness+warm),shadow*(1-.763*ruddiness),shadow*(1-.64*ruddiness));
        }
      }
      mesh.setIndex(idx);
      mesh.setAttribute("position",new T.Float32BufferAttribute(xyz,3));
      mesh.computeVertexNormals();
      form.mesh(mesh,skin,0,0,0);
      const buffer=form.parts.get(skin.material).c;
      const start=buffer.length-tints.length;
      for(let k=0;k<tints.length;k++)buffer[start+k]*=tints[k];
      mesh.dispose();
    }
    return {skin,width,depth,center,eyes,bridge,age,smile,nose};
  }
  function glance(i,d,m,f,p,parts){
    const [skin,hair,,,,,iris]=p;
    const {eyes,depth,center,age}=m;
    const crease=complexion(tint(skin,.492));
    const h=eyes,half=heads[i][4],tilt=i===2?.0039:i===4?-.0032:.0016;
    const point=u=>[d*(center+half*u),h+tilt*u+.001];
    const lower=depth(d*center,h);
    const base=(u,x,y)=>.55*depth(x,y)+.45*(lower-.0097*u+.0036);
    const curve=(n,kind,offset,reach)=>{
      const line=[];
      for(let j=0;j<=n;j++){
        const u=2*j/n-1,bulge=pow(max(0,1-u*u),.777);
        const [x,k]=point(u);
        const y=k+offset+bulge*kind;
        line.push([x,y,max(base(u,x,y),depth(x,y))+reach, .00037+.00159*bulge]);
      }
      return line;
    };
    const aperture=[.0067,.0089,.0057,.0079,.0063,.0094][i];
    const eye=parts.eyes;
    // Curved eyelids share the same axis as the iris. Eye whites tuck
    // into the outer corners rather than projecting out through the face.
    const x=center*d,z=lower+.003;
    const rotation=d*.378;
    eye.orb(0xe3cdb5,x,h,z,half*2.01,1.96*aperture,.0178,0,rotation,tilt*d/half);
    eye.orb(tint(iris,.39),x-d*.0011,h+.001,z+.0071,.022,.022,.008,0,rotation);
    eye.orb(tint(iris,1.59),x-d*.0011,h+.0009,z+.0089,.0181,.0178,.0077,0,rotation);
    eye.orb(0x160e0c,x-d*.0018,h+.0019,z+.0111,.0119,.0131,.0067,0,rotation);
    eye.orb(lit(0xffecd6),x-.0061,h+.0051,z+.0156,.0047,.0041,.0036);
    eye.orb(lit(0xb4a997),x+.0029,h-.0026,z+.0142,.0019,.0018,.0019);
    eye.sweep(0x301313,curve(14,aperture,.0014,.0042),6);
    eye.sweep(crease,curve(14,-.73*aperture,-.002,.0024),6);
    f.sweep(crease,curve(14,aperture*1.29,.0078,.0017),5);
    const eyebrow=parts.brows;
    const line=[],rng=Art.random(9568+i*21+d);
    for(let k=0;k<=12;k++){
      const r=k/12;
      const arc=sin(pi*(.79*r+.14));
      const x=d*(.016+.074*r);
      const y=h+.019+(.0144-.0042*age)*arc-.002*r+.0062*sin(r*pi-.45);
      const z=depth(x,y);
      line.push([x,y,z+.0024,(.0072+.002*age)*(.31+.69*arc)*(1-.73*r)]);
      if(k&&k<10)eyebrow.sweep(tint(hair,.976+.91*rng()),[
        [x-.003*d,y-.0048,z+.0021,.00037],[x+.0011*d,y+.0016,z+.006,.00123],
        [x+.0078*d,y+.0045,z-.0002,.0002]
      ],5);
    }
    eyebrow.sweep(tint(hair,.645),line,8);
  }

  function speak(i,m,f,p,parts){
    const [skin]=p;
    const rose=blend(skin,[0x61251d,0x731d24,0x8e423c,0x8c291b,0x62291a,0x9e2721][i],.796);
    const {depth,smile,age}=m;
    const inside=[],low=[],lip=[],shadow=[],teeth=[];
    for(let j=-11;j<=11;j++){
      const u=j/11;
      const r=abs(u),x=u*(.041+.002*age),y=-.081+smile*u*u+.0011*sin(r*pi);
      const z=depth(x,y);
      const h=1-r**2;
      inside.push([x,y,z+.0043,.00034+.0021*h]);
      if(j>=-6&&j<=6)teeth.push([x,y+.0014,z+.0067,.00081*h*h+.00002]);
      low.push([x,y-.0053*h,z+.004,.0063*h+.00043]);
      lip.push([x,y+.0052*h+.0016*hump(r,.317,.15),z+.0043,.001+.0042*h]);
      shadow.push([x,y-.015*h,z,.00017+.00061*h]);
    }
    parts.mouth.sweep(0x280f10,inside,9);
    parts.mouth.sweep(0xab7460,teeth,6);
    parts.chin.sweep(complexion(tint(rose,1.32)),low,9);
    f.sweep(complexion(rose),lip,10);
    f.sweep(complexion(tint(skin,.65)),shadow,5);
  }
  function face(f,i,p,parts){
    const m=sculpture(i);
    const [skin,hair,highlight]=p;
    m.skin(f,skin);
    const dark=complexion(tint(skin,.29));
    const blush=complexion(blend(skin,0xa44734,.45));
    const {depth,nose,bridge,age,eyes}=m;
    const rng=Art.random(31176+i*7311);
    for(const d of sides){
      glance(i,d,m,f,p,parts);
      const x=d*nose*.679,y=bridge-.0092;
      f.orb(dark,x,y,depth(x,y)+.00045,nose*.533,.0041,.006,-.796,.147*d,-.082*d);
      const ear=m.width(-.024)*d;
      f.orb(skin,ear,-.019,.002,.052,.079,.047,-.234,0,-d*.31);
      f.orb(blush,ear+.008*d,-.016,.018,.023,.051,.018,-.31,0,-d*.24);
      f.orb(blush,ear+.001*d,-.052,.009,.029,.029,.033);
      // Catchlights and wear on older skin, a scattering of freckles for
      // the watch captain, the gunner and the navigator.
      for(let k=0;k<(i===3?57:18);k++){
        const x=d*(.023+.075*rng()),y=-.016-rng()*.025+.007*sin(k);
        const z=depth(x,y);
        const scale=.0004+.0027*rng();
        f.orb(complexion(tint(skin,.4+.48*rng())),x,y,z+.00072,scale,scale*.86,.0018);
      }
      if(i===4||i===0||i===3){
        for(let k=0;k<3;k++){
          const path=[];
          for(let l=0;l<10;l++){
            const t=l/9;
            const x=d*(.071+.029*t);
            const y=eyes-.0043-k*.0031+t*(.013-k*.0091)-.003*sin(pi*t);
            path.push([x,y,depth(x,y)+.00035,.00009+(.00033+.00039*age)*sin(pi*t)]);
          }
          f.sweep(complexion(tint(skin,.476)),path,4);
        }
        // Wrinkles follow the actual raised brow.
        for(let k=0;k<2;k++){
          const path=[];
          for(let l=0;l<=15;l++){
            const t=l/15,x=d*(.005+.062*t),y=.054+.008*k+.0035*sin(4*t+d);
            path.push([x,y,depth(x,y)+.0003,.00008+.00069*age*sin(pi*t)]);
          }
          f.sweep(complexion(tint(skin,.56)),path,5);
        }
      }
      if(i===1||i===3||i===5){
        const x=ear+.012*d;
        f.rock(gold,x,-.056,.024,.012,.012,.014);
        f.hoop(gold,x,-.079,.021,i===3?.014:.021,.0029,.08,d*.24,0,24);
        if(i===3)f.rock(gold,x,-.103,.019,.014,.033,.013);
        else f.orb(pearl,x,-.101,.021,.008,.01,.008);
      }
      // Fine, irregular locks at the temples break up the line of the
      // cap and soften the silhouette without transparency sorting.
      const curl=tint(blend(hair,highlight,.33),i===4?.926:.71);
      for(let k=0;k<12;k++){
        const path=[];
        const root=.064+.014*rng(),dx=.065+.042*rng(),shift=.7*rng(),z=.089+.014*rng();
        const length=(i===5?.17:.104)*(.62+.49*rng());
        for(let l=0;l<=16;l++){
          const t=l/16;
          const x0=dx+(.12-dx)*t+.006*sin(8*t+shift*pi);
          const w=.00013+.0021*(1-t**1.7);
          path.push([d*x0,root-t*length,z-.075*t+.018*sin(t*7+shift),w]);
        }
        f.sweep(k%5?hair:curl,path,5);
      }
    }
    speak(i,m,f,p,parts);
  }
  // Individually dressed necklines and fasteners. The opening at the
  // right shoulder (local +X) is reserved for the current season's pin.
  function tailoring(f,i,p){
    const [,hair,shine,coat,trim,lining]=p;
    const guard=i===0||i===3;
    const linen=[0x243e63,0xefd197,0xc6ab7d,0xd58a26,0xe2cda7,0x16383e][i];
    const border=[0xc29751,0xb96733,0xd3b059,0xffc952,0xae7e4c,0xd09844][i];
    const mid=i===1?1.294:i===4?1.284:1.258;
    for(const d of sides){
      const neck=[];
      for(let j=0;j<=20;j++){
        const t=j/20;
        const a=t*pi*.72;
        neck.push([d*.139*sin(a),mid+.096*sin(a*.81),.154*cos(a)+.012,.016+.009*sin(a+.37)]);
      }
      f.sweep(linen,neck,12);
      for(let r=0;r<3;r++)f.sweep(r===2?border:tint(linen,.619+1.12*r),neck.map(([x,y,z,w],j)=>[
        x*1.022,y+w*(.62*r-.73),z+.019-.0057*abs(r-1),.0015+.002*hump(j,4,6)
      ]),6);
    }
    if(i===1){
      // A lace-neck blouse and a heavy apron with a hand-sewn ear of wheat.
      for(let r=0;r<3;r++)for(let j=0;j<28;j++){
        const x=-.12+j*.0086;
        const y=1.212-.006*r;
        f.beam(r===1?0xaa5738:0xc19663,[x,y,.1846],[x+.0045,y+.002,.185],.0021);
      }
      for(const d of sides){
        f.sweep(0xa44927,[
          [d*.14,1.348,.078,.023],[d*.124,1.286,.157,.023],
          [d*.111,1.223,.184,.018],[d*.112,1.209,.186,.013]
        ]);
        f.rod(brass,d*.116,1.242,.192,.037,.012,.037,pi/2);
        f.rod(gold,d*.116,1.242,.199,.023,.008,.023,pi/2);
        f.rod(0x652711,d*.116,1.242,.204,.012,.005,.012,pi/2);
        for(let k=0;k<5;k++){
          const x=d*.076,y=1.119+k*.011;
          f.sweep(0xb26637,[[x,y,.19,.002],[x-.012*d,y+.012,.19,.0028],[x-.013*d,y+.014,.19,.0005]],5);
          f.sweep(0xc5843e,[[x,y+.006,.19,.002],[x+.012*d,y+.018,.19,.0028],[x+.013*d,y+.02,.19,.0005]],5);
        }
      }
      f.sweep(0xb26637,[[-.076,1.158,.191,.0008],[-.076,1.106,.191,.0015],[0,1.076,.193,.0025],[.076,1.106,.191,.0015],[.076,1.158,.191,.0008]]);
    }
    if(i===4||i===2){
      for(const d of sides){
        f.sweep(linen,[
          [d*.092,1.374,.139,.027],[d*.012,1.296,.175,.04],
          [d*.016,1.243,.182,.022],[d*.031,1.174,.194,.024],
          [d*.022,1.134,.188,.002]
        ],9);
      }
    }
    if(guard||i===5){
      for(let j=0;j<3;j++){
        const scarf=[];
        for(let k=0;k<=23;k++){
          const t=k/23;
          scarf.push([.419*(t-.5),1.311+.019*j+.089*t-.057*sin(pi*t),.009+.163*sin(pi*t)**.723,.027-.0013*j]);
        }
        f.sweep(tint(linen,.734+.25*j),scarf,12);
        f.sweep(j?border:tint(linen,.638),scarf.map(([x,y,z])=>[x,y-.022,z+.016,.0023]),7);
      }
      Art.craft.brooch(f,brass,i===5?0x76d4c7:0x327485,-.114,1.26,.177,.035);
    }
  }
  // Software WebGL: shade the portrait vertices, interpolate the local
  // grain on cloth only. The full material remains on hardware WebGL.
  function lighting(mood){
    return new T.ShaderMaterial({
      side:T.DoubleSide,vertexColors:true,
      uniforms:{
        sunlight:{value:[new T.Vector3(1.02,.83,.744),new T.Vector3(1.06,1,.94),new T.Vector3(.879,.852,1)][mood]},
        sky:{value:[new T.Vector3(.365,.311,.313),new T.Vector3(.326,.379,.453),new T.Vector3(.222,.265,.368)][mood]}
      },
      vertexShader:`
        uniform vec3 sunlight,sky;
        attribute float finish;
        attribute vec3 rest;
        varying vec3 tint;
        varying vec3 warp;
        void main(){
          vec3 n=normalize(normalMatrix*normal);
          vec3 light=normalize(vec3(-.59,.561,.64));
          float key=max(dot(n,light),0.);
          float bounce=max(dot(n,normalize(vec3(.752,.327,-.551))),0.);
          float edge=pow(1.-min(1.,abs(n.z)),3.);
          float lobe=max(0.,dot(n,normalize(light+vec3(0.,0.,1.))));
          float reflectance=pow(lobe,19.);
          vec3 fill=sky+vec3(.447,.541,.688)*bounce;
          vec3 warm=key*sunlight;
          tint=color*(fill+warm);
          if(finish>1.5)tint=color;
          else if(finish>.5){
            float glint=pow(lobe,45.);
            float band=smoothstep(.08,.143,abs(n.y-.144));
            tint=color*(fill+.94*warm+.659*reflectance+.24*(1.-band)+.164*edge)
              +.433*glint+.093*edge*vec3(.86,.89,1.);
          }else if(finish<-.5){
            vec3 soft=vec3(.759,.315,.216)*(.087+.218*edge);
            tint=color*(fill+warm*1.034+soft)+.044*reflectance+.017*edge;
          }
          warp=vec3(rest.xy+vec2(.49,-.43)*rest.z,step(-.5,finish)*step(finish,.5));
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fragmentShader:`
        varying vec3 tint;
        varying vec3 warp;
        void main(){
          float thread=sin(warp.x*928.)*sin(warp.y*1172.);
          float fold=sin(169.*warp.y+44.*warp.x+sin(73.*warp.x));
          gl_FragColor=vec4(tint*(1.+(.063*thread+.026*fold)*warp.z),1.);
          #include <colorspace_fragment>
        }`
    });
  }
  // A handful of object-space depth fields in the neutral pose. This
  // shades the gap under a brim, the folds of a collar and the underside
  // of each braid without baking light or the camera into a texture.
  function occlude(person){
    const {base,geom}=person.userData.hitSurface;
    const {position,normal,color,finish}=geom.attributes;
    const xyz=position.array,ns=normal.array;
    const size=196;
    const n=position.count;
    const sum=new Float32Array(n),mass=new Float32Array(n);
    const key=new Int32Array(n),z=new Float32Array(n);
    const depth=new Float32Array(size*size);
    const ray=[
      [-.345,.893,.28],[.382,.847,.379],[-.078,.58,.8],
      [.83,.194,.526],[-.83,.194,.526],
      [.035,.77,-.636],[-.469,.652,-.577],[.453,.731,-.503],
    ];
    for(const row of ray){
      const d=new T.Vector3(...row).normalize();
      const bx=new T.Vector3(0,1,0).cross(d).normalize(),by=new T.Vector3().crossVectors(d,bx);
      depth.fill(-100);
      for(let j=0;j<n;j++){
        key[j]=-1;
        const i=j*3,X=xyz[i],Y=xyz[i+1]-1.36,Z=xyz[i+2];
        if(Y<-.51)continue;
        const u=Math.floor(143*(X*bx.x+Y*bx.y+Z*bx.z)+98);
        const v=Math.floor(143*(X*by.x+Y*by.y+Z*by.z)+98);
        if(u<=1||u>=size-2||v<=1||v>=size-2)continue;
        const k=key[j]=u+size*v;
        const h=z[j]=X*d.x+Y*d.y+Z*d.z;
        if(depth[k]<h)depth[k]=h;
      }
      for(let j=0;j<n;j++){
        const i=j*3,k=key[j];
        if(k<0)continue;
        const incidence=d.x*ns[i]+d.y*ns[i+1]+d.z*ns[i+2];
        if(incidence<-.13)continue;
        const w=incidence+.19;
        const bias=.008+.005*(1-incidence);
        let cover=0;
        for(let ix=-1;ix<=1;ix++)for(let iy=-size;iy<=size;iy+=size){
          const delta=depth[k+ix+iy]-z[j]-bias;
          if(delta>0&&delta<.277)cover+=min(1,delta*94)*min(1,1.51-5.42*delta);
        }
        sum[j]+=cover*w;
        mass[j]+=9*w;
      }
    }
    for(let j=0;j<n;j++){
      if(finish.array[j]>1.5||mass[j]<1)continue;
      const occlusion=sum[j]/(mass[j]+2);
      const r=1-occlusion*(finish.array[j]<-.5?.504:.642);
      for(let c=0;c<3;c++){
        const k=j*3+c;
        color.array[k]=base[k]*=r;
      }
    }
    color.needsUpdate=true;
  }
  function plait(f,root,hair,shine,sign){
    const cord=new T.CatmullRomCurve3([
      new T.Vector3(...root),new T.Vector3(.157*sign,1.454,-.025),
      new T.Vector3(.188*sign,1.406,.12),new T.Vector3(.188*sign,1.323,.18),
      new T.Vector3(.162*sign,1.224,.207),new T.Vector3(.146*sign,1.116,.221),
      new T.Vector3(.124*sign,1.058,.216)
    ]);
    const frame=cord.computeFrenetFrames(78,false);
    // Three strands pass alternately above and below one another.
    const P=new T.Vector3();
    let end;
    for(let q=0;q<3;q++){
      const locks=[],strand=[],edge=[];
      for(let j=0;j<=78;j++){
        const t=j/78,r=.035*(1-.331*t);
        cord.getPointAt(t,P);
        const a=5.46*pi*t+q*tau/3;
        const x=sin(a),z=sin(2*a);
        const n=frame.normals[j],b=frame.binormals[j];
        const point=(u,v,w)=>[
          P.x+r*(u*n.x+v*b.x),
          P.y+r*(u*n.y+v*b.y),
          P.z+r*(u*n.z+v*b.z),w*r
        ];
        locks.push(point(x,.667*z,.851));
        strand.push(point(x+.524,.667*z+.638,.104));
        edge.push(point(x-.318,.667*z-.737,.069));
        if(j===78)end=P.toArray();
      }
      f.sweep(tint(hair,.761+.45*q),locks,9);
      f.sweep(blend(hair,shine,.618),strand,5);
      f.sweep(blend(hair,shine,.441),edge,5);
    }
    const [x,y,z]=end;
    f.rod(brass,x,y,z,.094,.041,.092);
    for(const d of sides)f.hoop(gold,x,y+.018*d,z,.047,.003,pi/2);
    for(let j=-2;j<=2;j++){
      f.sweep(j%2?hair:blend(hair,shine,.28),[
        [x+.011*j,y-.01,z,.014],[x+.014*j,y-.053,z+.002*j,.018],
        [x+.021*j-.013*sign,y-.101+.007*abs(j),z-.01*j,.009],
        [x+.018*j-.021*sign,y-.127+.017*abs(j),z+.004*j,.0005]
      ],6);
    }
  }
  // Radially pleated garments retain their seam as the arm rises or the
  // brim tilts. The pleats are actual surface normals on the fitted cloth.
  function fabric(f,color,rows,x,y,z,rx,rz,pattern,tip,ratio=1){
    const n=72;
    const geometry=new T.LatheGeometry(rows.map(([h,r])=>new T.Vector2(r,h)),n);
    const vertex=geometry.attributes.position;
    const shade=[];
    for(let k=0;k<vertex.count;k++){
      const j=Math.floor(k/rows.length),q=k%rows.length,u=(tau*j)/n;
      const [h,r,scale]=rows[q];
      const p=q/(rows.length-1);
      const wave=cos(pattern*u+1.84*p+.308*sin(7*u+.93*p));
      const crinkle=(.018*wave+.027*cos(pattern*.5*u-4.049*p)+.009*sin(29*u+3.48*p))*scale;
      const size=r*(1+crinkle);
      vertex.setXYZ(k,sin(u)*size+tip*p,h+.0023*wave*scale,cos(u)*size*ratio);
      shade.push(1+min(crinkle,0)*4.383+.019*wave);
    }
    geometry.computeVertexNormals();
    // Share normals across the UV seam on the front.
    const norm=geometry.attributes.normal,off=n*rows.length;
    for(let k=0;k<rows.length;k++){
      const a=new T.Vector3().fromBufferAttribute(norm,k).add(new T.Vector3().fromBufferAttribute(norm,k+off)).normalize();
      norm.setXYZ(k,a.x,a.y,a.z);norm.setXYZ(k+off,a.x,a.y,a.z);
    }
    f.mesh(geometry,color,x,y,z,1,1,1,rx,0,rz);
    const buffer=f.start(color).c;
    const at=buffer.length-shade.length*3;
    for(let j=0;j<shade.length;j++)for(let k=0;k<3;k++)buffer[at+3*j+k]*=shade[j];
    geometry.dispose();
  }
  function sleeve(f,i,d,p,base){
    const [, , ,coat,trim,lining]=p;
    fabric(f,base,[
      [-.204,.079,.11],[-.191,.085,.21],[-.171,.085,.81],
      [-.147,.098,.93],[-.112,.103,1.19],[-.066,.105,1.085],
      [-.028,.098,1.1],[0,.094,.967],[.026,.085,.64],
      [.057,.068,.53],[.071,.042,.217],[.078,.012,0],[.078,0,0]
    ],0,0,0,0,.158*d,16,-.017*d,.953);
    if(i===0||i===3)return;
    const edge=i===1?0xa84d2e:lining;
    for(const [r,h,s] of [[.084,-.18,.006],[.101,-.133,.004],[.098,-.143,.0019]]){
      f.hoop(edge,-d*h*.158,h,0,r,s,pi/2,0,0,32);
    }
    // A small stitched pattern, offset so the facing arm shows half of
    // the motif and the silhouette follows the sleeve.
    for(let j=0;j<22;j++){
      const a=tau*j/22;
      const pt=(u,y,r)=>[sin(u)*r-.158*d*y,y,cos(u)*r*.954];
      f.beam(edge,pt(a,-.152,.098),pt(a+.102,-.166,.094),.0026);
      f.beam(trim,pt(a+.102,-.166,.094),pt(a+.212,-.15,.098),.0028);
    }
  }
  function headcloth(f,i,p){
    const [,hair,shine,coat,trim,lining]=p;
    const tilt=i===5?-.139:.128;
    fabric(f,coat,[
      [-.019,.136,.1],[-.007,.146,.19],[.007,.15,.31],
      [.039,.159,.62],[.052,.163,1.164],[.068,i===4?.208:.171,.961],
      [.089,.161,1.28],[.117,.121,1.33],[.132,.072,.718],[.142,0,0]
    ],0,.085,-.018,-.17,tilt,16,-.022,1.067);
    for(let k=0;k<5;k++){
      const path=[];
      const band=k===0||k===4;
      for(let j=0;j<=44;j++){
        const u=tau*j/44,x=.158*sin(u),z=.165*cos(u);
        path.push([x,.088+k*.007+.17*z+tilt*x+.002*cos(5*u),z-.022,band?.0032:.0053]);
      }
      f.sweep(band?blend(coat,trim,.479):tint(lining,1.326-.141*k),path,8);
    }
    for(const d of sides)for(let k=0;k<7;k++){
      const strand=[];
      for(let j=0;j<=14;j++){
        const u=j/14,off=.0016*k;
        const x=d*(.122*u-.012);
        const y=.093-.049*u+.012*sin(u*5.934)-off;
        const z=.126+.009*sin(5*u+off)-.046*u*u;
        strand.push([x,y,z,.0072*(1-u*.81)+.00025]);
      }
      f.sweep(k===3?blend(hair,shine,.381):tint(hair,1.414-.077*k),strand,6);
    }
  }
  return {face,tailoring,sculpture,lighting,occlude,plait,sleeve,headcloth};
})();
