"use strict";
// A second ring beyond the playable arena. All the girders, archways,
// windows and hanging spans in a district share a single opaque draw.
// The architectural lights are recessed faces, never point light sprites.
Art.citadel = (() => {
  const {T,tau,Form} = Art;
  const {sin,cos,PI,hypot}=Math;
  const vertex=`
    varying vec3 world,stone;
    varying float lampTag;
    void main(){
      vec4 p=modelMatrix*vec4(position,1.);
      world=p.xyz;
      float high=max(color.r,max(color.g,color.b));
      lampTag=step(1.5,high)+step(5.,high);
      vec3 paint=color/(high>5.?7.:(high>1.5?2.:1.));
      float bevel=dot(normal,vec3(-.694,.514,.478));
      float lambert=.44+.31*normal.y+.263*bevel;
      stone=paint*mix(max(.094,lambert),1.,step(.5,lampTag));
      gl_Position=projectionMatrix*viewMatrix*p;
    }
  `;
  const fragment=`
    uniform vec3 fogColor,horizon,light,sun;
    uniform float clock;
    uniform sampler2D grain;
    varying vec3 world,stone;
    varying float lampTag;
    void main(){
      vec3 line=world-cameraPosition;
      float dist=length(line);
      float h=smoothstep(-1.6,10.2,world.y);
      vec2 p=vec2((world.x*.803+world.z*.51),world.y);
      vec2 t=texture2D(grain,p*.0145).rg;
      vec2 q=texture2D(grain,p*.069+t*.009).rg;
      float lamplight=step(.5,lampTag);
      vec3 facet=stone*(.69+.33*t.r+.24*q.r);
      float verge=fwidth(world.y);
      if(lampTag>1.5) {
        vec2 flow=texture2D(grain,p*vec2(.045,.004)+vec2(0.,clock*.023)).rg;
        facet=stone*vec3(1.26,1.2,1.)*(.62+1.3*flow.x+.48*flow.y);
      } else if(lampTag>.5){
        facet=stone*(.859+.23*q.g+.087*sin(.82*clock+world.x+world.z));
      } else {
        float runoff=mix(.81,1.12,t.g);
        float joint=abs(fract(world.y*1.627+q.g*.013)-.5);
        float seam=(1.-smoothstep(.021,.063,joint))*(1.-smoothstep(.036,.154,verge));
        facet*=runoff*(1.-.38*seam);
      }
      float depth=smoothstep(6.,56.,dist);
      float veil=.071+.519*depth+.23*(1.-h);
      vec3 dye=mix(fogColor,horizon,(.103+.291*h)*depth);
      vec3 result=mix(facet,dye,min(.91,veil*(1.-.35*lamplight)));
      float lightward=max(.0,dot(sun,normalize(line)));
      result+=light*pow(lightward,9.)*.112*depth;
      gl_FragColor=vec4(result,1.);
      #include <colorspace_fragment>
    }
  `;
  // Coordinates on the tangent at each tower. Positive z faces outward,
  // so the same local arch can connect to a span on either shore.
  function station(form,theta,radius){
    const c=cos(theta),s=sin(theta);
    const point=(x,y,z)=>[x*c+(radius+z)*s,y,(radius+z)*c-x*s];
    const block=(paint,x,y,z,w,h,d)=>form.box(paint,...point(x,y,z),w,h,d,0,theta);
    const quad=(paint,...corners)=>form.face(paint,corners.map(p=>point(...p)));
    const rail=(paint,a,b,w,d=w)=>form.beam(paint,point(...a),point(...b),w,d);
    function drum(paint,x,z,bottom,top,r,sides=8,q=r){
      const pt=(i,h,d)=>{
        const a=(i+.5)*tau/sides;
        return [x+d*sin(a),h,z-d*cos(a)];
      };
      for(let i=0;i<sides;i++){
        const c=Array.isArray(paint)?paint[i%paint.length]:paint;
        const a=pt(i,bottom,r),b=pt(i+1,bottom,r),u=pt(i,top,q),v=pt(i+1,top,q);
        if(q===0)quad(c,a,u,b);
        else quad(c,a,u,v,b);
      }
    }
    function light(c,x,y,z,w,h) {
      const shoulder=y+h-w*.86;
      quad(c,[x-w,y,z],[x-w,shoulder,z],[x+w,shoulder,z],[x+w,y,z]);
      quad(c,[x-w,shoulder,z],[x,y+h,z],[x+w,shoulder,z]);
    }
    return {point,block,quad,rail,drum,light};
  }
  // Endpoints share the abutments. The sag of each span follows the
  // actual chord and the hangers use the same curve as the upper cable.
  function cable(f,c,start,end,drop,w,steps=14) {
    const length=hypot(end[0]-start[0],end[2]-start[2]);
    const q=Math.min(2.1,Math.max(.5,4*drop/length));
    const sample=t=>{
      const p=start.map((n,i)=>n*(1-t)+end[i]*t);
      p[1]-=drop*(Math.cosh(q)-Math.cosh((2*t-1)*q))/(Math.cosh(q)-1);
      return p;
    };
    let last=start;
    for(let i=1;i<=steps;i++){
      const p=sample(i/steps);
      f.beam(c,last,p,w);
      last=p;
    }
    return sample;
  }
  function foundry(f,ink,radius){
    const metal=ink(0x47333a),iron=ink(0x26202d),plinth=ink(0x873e31),
      hot=ink(0xff4921,2),white=ink(0xff9027,2),flow=ink(0xff5926,7),
      brace=ink(0x9a624c),char=ink(0x170f19);
    const rand=Art.random(6410),cross=[],exhaust=[];
    function kiln(pt,x,z,top,r,j,big){
      const {point,drum,quad,block,rail}=pt;
      const base=top*.459,crown=top-.69;
      const band=(m,y,h,lo,hi=lo)=>drum(m,x,z,y,y+h,lo*r,8,r*hi);
      band([char,metal,iron],-5,5+base,1.37,1.06);
      band(brace,base-.44,.27,1.11,1.21);
      band(iron,base-.17,.36,1.19);
      band(hot,base+.19,.113,1.085);
      band(plinth,base+.303,.234,1.164,1.12);
      band([metal,iron,plinth],base+.537,crown-base-.537,1.027,.764);
      band(iron,crown,.402,.931,1.01);
      band(hot,crown+.402,.089,.961);
      band(brace,crown+.491,.199,1.017);
      for(let i=-1;i<=1;i++){
        const a=PI*i/4,c=cos(a),s=sin(a);
        const curve=(w,h,u)=>[x+r*(w*c+u*s),h,z+r*(w*s-u*c)];
        const foot=base*.376;
        rail(iron,curve(-.38,foot-.36,1.214),curve(-.334,base-.21,1.043),.27);
        const y=base-.75;
        for(let k=-1;k<=1;k++) {
          const d=k*.187;
          quad((k+j)%3===1?white:hot,
             curve(d-.052,foot,1.194),curve(d-.052,y,1.028),
             curve(d+.052,y,1.028),curve(d+.052,foot,1.194));
        }
        if(!big)continue;
        for(const t of [-.354,.354])
          rail(iron,curve(t,base+.43,1.014),curve(.716*t,crown,.727),.126);
        quad(char,curve(-.21,crown-2.21,.804),curve(-.21,crown-.14,.739),
          curve(.21,crown-.14,.739),curve(.21,crown-2.21,.804));
        for(const d of [-.093,.093])
          quad(hot,curve(d-.038,crown-1.99,.835),curve(d-.038,crown-.24,.75),
            curve(d+.038,crown-.24,.75),curve(d+.038,crown-1.99,.835));
      }
      if(big){
        // The spill channel projects out of the stack before it drops.
        const out=z-1.267*r-1.119;
        block(iron,x,1.074,out+.838,1.02,.39,1.99);
        block(flow,x,1.309,out+.741,.62,.094,1.93);
        for(const d of [-.46,.46])
          block(brace,x+d,1.314,out+.744,.169,.227,1.861);
        quad(flow,[x-.461,-4.7,out-.48],[x-.312,1.355,out-.229],
          [x+.312,1.355,out-.229],[x+.525,-4.7,out-.55]);
      }
      exhaust.push([...point(x,top-.12,z),r*(big?1.417:1.139),r*(big?6.24:4.39),rand()]);
    }
    // Trussed, counterweighted jib with a hanging tundish. The long and
    // short arms carry stays to a common mast and a rigid pivot at the base.
    function gantry(pt,x,y,z,sign){
      const p=(u,v)=>[x+u*sign,y+v,z],bar=(c,a,b,w)=>pt.rail(c,p(...a),p(...b),w);
      bar(char,[0,-y-2],[0,4.34],.38);
      bar(iron,[-2.23,.44],[6.431,1.465],.254);
      bar(metal,[-2.23,1.231],[6.431,2.011],.186);
      for(let i=0;i<12;i++){
        const u=i*.713-2.193,v=u+.713;
        bar(brace,[u,(i%2?.716:1.418)+u*.103],[v,(i%2?1.418:.716)+v*.103],.111);
      }
      bar(iron,[-2.115,1.221],[0,4.26],.086);
      bar(iron,[5.654,1.944],[0,4.26],.086);
      bar(iron,[2.13,1.613],[0,3.91],.082);
      pt.block(iron,...p(-1.71,.214),1.036,1.643,.959);
      pt.block(plinth,...p(-1.71,-.347),1.179,.241,1.04);
      const tip=x+sign*5.891;
      bar(char,[5.891,1.73],[5.891,-1.39],.082);
      for(const s of [-1,1])bar(char,[5.891,-1.36],[5.891+s*.68,-2.397],.084);
      pt.drum(iron,tip,z,y-3.54,y-2.371,.44,6,.756);
      pt.drum(white,tip,z,y-2.371,y-2.25,.696,6);
      pt.drum(brace,tip,z,y-2.25,y-2.165,.73,6);
    }
    for(let j=0;j<9;j++){
      const a=(j+rand()*.158)*tau/9+.16,depth=radius+9.7+rand()*3.4;
      const pt=station(f,a,depth),h=8.77+7.41*rand();
      kiln(pt,0,0,h,1.82+rand()*.881,j,true);
      const offset=5.48+rand()*1.981;
      if(j%3===0)gantry(pt,offset,5.68+rand()*.82,-2.1,1);
      else kiln(pt,offset,rand()*2.83-1,6.11+rand()*4.54,1.288+rand()*.53,j,false);
      cross.push(pt.point(0,h*.618,0));
    }
    for(let j=0;j<cross.length;j++){
      const start=cross[j],end=cross[(j+1)%cross.length];
      cable(f,char,start,end,2.17+rand()*1.277,.12);
      if(j%3!==2)continue;
      const raised=p=>[p[0],p[1]+1.16,p[2]];
      const wire=cable(f,metal,raised(start),raised(end),1.81,.078);
      const base=2.21;
      const foot=(p,y=base)=>[p[0],y,p[2]];
      f.beam(iron,foot(start),foot(end),.718,1.41);
      f.beam(brace,foot(start,base+.426),foot(end,base+.426),.112,1.5);
      for(let i=1;i<14;i++){
        const p=wire(i/14);
        f.beam(char,p,foot(p),.08);
        if(i%2===0)f.box(white,p[0],base+.718,p[2],.137,.391,.137);
      }
    }
    return exhaust;
  }
  // The buried palace: lean slate roofs, an octagonal bell tower and
  // flying buttresses anchored to the same ledge as each piece of glass.
  function palace(f,ink,radius,eclipse) {
    const snow=ink(eclipse?0x987784:0xbfdeff),slate=ink(eclipse?0x472440:0x24375e),
      ledge=ink(eclipse?0x965451:0x7793bc),deep=ink(eclipse?0x180d28:0x141e3c),
      pane=ink(eclipse?0xce68ff:0x65dcff,2),honey=ink(0xffc675,2),
      crest=ink(eclipse?0xd7944c:0x959db8),copper=ink(0x876456),
      masonry=ink(eclipse?0x634056:0x516589);
    const rand=Art.random(9727+(eclipse?3:0));
    const strip=[slate,masonry,deep,masonry,slate];
    function tower(pt,x,z,y,scale,reach,grand){
      const d=scale,band=(c,low,high,r,u=r)=>pt.drum(c,x,z,y+low*d,y+high*d,r*d,8,u*d);
      const roof=y+reach*d;
      band(strip,(-5-y)/d,-2.96,1.517,1.077);
      band(ledge,-3.18,-2.91,1.212);
      band(strip,-2.91,-.29,1.025,.962);
      band(crest,-.311,-.189,1.077,1.128);
      band(deep,-.189,0,1.173);
      band(snow,0,.118,1.215);
      band([slate,ledge,deep,masonry],.118,reach,1.169,0);
      if(grand){
        band(crest,reach-.227,reach+.168,.135,.044);
        pt.rail(copper,[x,roof,z],[x,roof+d*.991,z],.091);
        pt.block(honey,x,roof+d*.471,z,.101,.15*d,.1);
      }
      const glow=rand()>.72?honey:pane;
      for(const j of [-1,0,1]){
        const a=PI*j/4,u=cos(a),v=sin(a);
        const curve=(t,h,k)=>[x+d*(t*u+k*v),y+d*h,z+d*(t*v-k*u)];
        for(const edge of [-1,1]){
          const at=(a,b)=>curve(edge*a,b,1.001);
          pt.rail(deep,at(.381,-3.206),at(.372,-.21),.086*d);
          const t=edge*.131;
          const lo=-2.48-(j===0?.16:0),hi=-.782;
          const lamp=grand&&j===0?honey:glow;
          pt.quad(lamp,at(.058,lo),at(.058,hi),at(.221,hi),at(.221,lo));
          pt.quad(lamp,at(.058,hi),curve(t,hi+.165,1.001),at(.221,hi));
        }
        if(!grand)continue;
        const left=curve(-.31,-3.75,1.198), right=curve(-.31,-4.67,1.211);
        pt.rail(ledge,left,right,.113*d);
        pt.rail(snow,curve(-.443,-.13,1.111),curve(-.461,.671,1.149),.111*d);
        pt.quad(snow,curve(-.381,.129,1.092),curve(0,.845,.913),curve(.381,.129,1.092));
      }
    }
    function wing(pt,side,h){
      const x=side*4.31;
      tower(pt,x,0,h-.096,.864,3.33,false);
      for(let j=0;j<3;j++){
        const k=x+side*(j*.643+.574),y=h-3.4-.822*j;
        pt.block(masonry,k,(y-5)/2,-.166,.677,y+5,.937);
        pt.block(snow,k,y,-.166,.773,.18,1.001);
      }
      const buttress=t=>[x*(.32+.716*t),h+.323+3.184*(1-t)**2,-.101];
      for(let i=0;i<5;i++){
        pt.rail(ledge,buttress(i/5),buttress((i+1)/5),.438,.514);
        const top=buttress(i/5);top[1]+=.221;
        const end=buttress((i+1)/5);end[1]+=.221;
        pt.rail(snow,top,end,.162,.619);
      }
    }
    function palaceGate(pt,high,scale){
      const {block,light,quad}=pt,x=2.256*scale;
      block(deep,0,(high-4)/2,.96,2*x,high+6,2.916);
      for(const side of [-1,1]){
        const ix=x*side;
        tower(pt,ix,0,high+2,.79*scale,3.079,true);
        block(masonry,ix*.674,high*.5-.51,-.606,.319*scale,high+2,1.127);
        block(snow,ix*.674,high+.384,-.606,.372*scale,.308,1.176);
      }
      for(const k of [-1,0,1]){
        const y=1.68+rand()*.91;
        const u=k*scale*.71;
        light(masonry,u,y,-.591,.35*scale,high-y-.427-Math.abs(k)*.717);
        light(k===0?honey:pane,u,y+.32,-.619,.166*scale,high-y-1.21-Math.abs(k)*.732);
      }
      quad(slate,[-x,high,-.69],[0,high+3.487,-.69],[x,high,-.69]);
      for(const s of [-1,1])pt.rail(snow,[s*x,high,-.717],[0,high+3.47,-.717],.171,.369);
      light(honey,0,high+.273,-.869,.181,.991);
      tower(pt,0,1.48,high+4.72,1.349*scale,3.31,true);
    }
    function bridge(left,right){
      const dx=right[0]-left[0],dz=right[2]-left[2];
      const length=hypot(dx,dz), arch=Math.min(3.6,length*.22);
      const lanes=Math.max(1,Math.floor(length/6.122));
      const curve=(u,y,q)=>[left[0]+dx*u-q*dz/length,left[1]*(1-u)+right[1]*u+y,left[2]+dz*u+q*dx/length];
      const span=(u,v,y,q,c,r)=>f.beam(c,curve(u,y,q),curve(v,y,q),r);
      for(let j=0;j<lanes;j++){
        const at=(a,y,q)=>curve((a+j)/lanes,y,q);
        const arc=(w,offset)=>at(.5*(1-.98*cos(w*PI)),-arch+arch*.784*sin(w*PI),offset);
        for(let k=0;k<8;k++){
          const u=k/8,v=(k+1)/8;
          const a=arc(u,.53),b=arc(v,.53),c=arc(v,-.53),d=arc(u,-.53);
          f.face(masonry,[a,at(u,.07,.53),at(v,.07,.53),b]);
          f.face(slate,[d,at(u,.07,-.53),at(v,.07,-.53),c]);
          f.face(deep,[a,b,c,d]);
          f.beam(ledge,a,b,.187);
          if(!eclipse&&rand()>.31){
            const tip=a.slice();tip[1]-=.38+rand()*1.41;
            f.face(snow,[a,b.map((x,i)=>a[i]+(x-a[i])*.414),tip]);
          }
        }
        if(j>0){
          f.beam(ledge,at(0,-arch+.311,0),at(0,-11,0),.851,1.383);
          f.beam(snow,at(0,.061,0),at(0,1.451,0),.38);
          f.beam(honey,at(0,1.451,0),at(0,1.78,0),.167);
        }
      }
      span(0,1,.11,.53,snow,.171);
      span(0,1,.11,-.53,snow,.171);
    }
    const count=eclipse?5:7;
    const gaps=[];
    for(let j=0;j<count;j++){
      const a=PI+(.052+j+.08*rand())*tau/count,r=radius+10+rand()*3.1;
      const pt=station(f,a,r),high=6.123+rand()*3.486;
      if(j%2===0){
        palaceGate(pt,high,1.139+rand()*.44);
        wing(pt,-1,high-.273);
        wing(pt,1,high-1.471);
      } else {
        tower(pt,0,0,high+2.164,2.113,3.537,true);
        wing(pt,1,high-.71);
        tower(pt,-4.621,1.76,high-2.37,1.07,2.987,false);
      }
      gaps.push([pt.point(-4.415,high*.365,.613),pt.point(4.417,high*.37,.311)]);
      if(!eclipse){
        // Cut glacier fins: a broad fractured surface and a separate
        // blue core rather than uniformly spaced tapered cones.
        for(let k=0;k<9;k++){
          const w=.759+rand()*2.917,h=1.71+rand()*4.437;
          const x=-9.71+2.438*k,z=-3.94+rand()*2.215,lean=rand()*1.914-1;
          const a=[x-w*.548,-3,z],b=[x+w*.372,-3,z-.223],c=[x-w*.117,-3,z-.889];
          const u=[x+lean,h,z-.976],v=[x+lean+w*.282,h-.713,z-.521];
          pt.quad(masonry,a,u,c);pt.quad(ledge,c,u,v,b);pt.quad(snow,a,b,v,u);
        }
      }
    }
    for(let j=0;j<count;j++)if(j%3!==2)bridge(gaps[j][1],gaps[(j+1)%count][0]);
    return [];
  }
  // Funnel caps share one drifting, backlit plume pass. Expansion is in
  // metres around real chimney mouths. Clock phases are stable across F2.
  function plumes(exhaust,air){
    const origin=[],size=[],corners=[],index=[];
    for(const [x,y,z,w,h,k] of exhaust) {
      const n=origin.length/3;
      for(const [u,v] of [[-1,0],[1,0],[1,1],[-1,1]]) {
        origin.push(x,y,z);size.push(w,h,k);corners.push(u,v);
      }
      index.push(n,n+1,n+2,n,n+2,n+3);
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute("position",new T.Float32BufferAttribute(origin,3));
    geo.setAttribute("plume",new T.Float32BufferAttribute(size,3));
    geo.setAttribute("uv",new T.Float32BufferAttribute(corners,2));
    geo.setIndex(index);
    const material=new T.ShaderMaterial({
      uniforms:air,
      vertexShader:`
        attribute vec3 plume;
        varying vec3 sampleAt;
        void main(){
          vec3 p=(modelMatrix*vec4(position,1.)).xyz;
          vec3 across=normalize(cross(vec3(0.,1.,0.),cameraPosition-p));
          p+=uv.x*across*plume.x*2.+vec3(1.82,plume.y,-.63)*uv.y;
          gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
          sampleAt=vec3(uv,plume.z);
        }
      `,
      fragmentShader:`
        uniform sampler2D grain;
        uniform float clock;
        uniform vec3 fogColor;
        varying vec3 sampleAt;
        void main(){
          float v=sampleAt.y;
          vec2 u=sampleAt.xy*vec2(.02,.028)+vec2(sampleAt.z,-clock*.0046+sampleAt.z);
          vec2 billow=texture2D(grain,u).rg;
          vec2 detail=texture2D(grain,u*2.71+billow*.003).rg;
          float d=abs(sampleAt.x+(.16+.37*v)*(billow.y-.5)+.16*(detail.x-.5));
          float radius=.29+.41*v+.17*(billow.x-.5);
          float mist=(1.-smoothstep(.01,radius,d))*(1.-smoothstep(.02,.9,v));
          float glow=exp(-v*7.4)*(billow.x+.56*detail.x);
          vec3 ash=mix(vec3(.025,.013,.019),fogColor,v*.4);
          gl_FragColor=vec4(ash+glow*vec3(1.,.16,.018),mist*(.32+.33*detail.g+.36*billow.x));
          #include <colorspace_fragment>
        }
      `,
      depthWrite:false,side:T.DoubleSide,transparent:true,forceSinglePass:true,
    });
    const plume=new T.Mesh(geo,material);
    plume.name="Furnace smoke";
    plume.frustumCulled=false;
    return plume;
  }
  function create(sky,zone,radius) {
    const air=sky.userData.air;
    const mat=new T.ShaderMaterial({
      vertexShader:vertex,fragmentShader:fragment,uniforms:air,
      vertexColors:true,side:T.DoubleSide
    });
    const ink=(tint,scale=1)=>({tint,scale,material:mat});
    const f=new Form();
    const exhaust=zone===1?foundry(f,ink,radius):palace(f,ink,radius,zone===4);
    const result=f.bake();
    result.name=zone===1?"Foundry":zone===2?"Winter palace":"Clock towers";
    result.children[0].castShadow=false;
    result.children[0].receiveShadow=false;
    if(exhaust.length)result.add(plumes(exhaust,air));
    return result;
  }
  return {create,plumes};
})();
