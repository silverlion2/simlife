"use strict";
// A short in-engine epilogue. No serialization or simulation is performed
// here. A replay reads the current costume, not a fixed showcase fighter.
const FrostHomewater=(()=>{
  const { T, Form, pi,tau, lit,alloy,tile,random }=Art;
  const {sin,cos,max,min}=Math;
  const clamp=x=>min(1,max(0,x)), smooth=x=>{const u=clamp(x);return u*u*(3-2*u)};
  const span=15.86;
  const sides=[-1,1];
  const brass=alloy(0xebc279), gold=alloy(0xc28c4e), iron=alloy(0x282d37),
    green=alloy(0x286a69), wood=tile(0,0x624234), stone=tile(2,0x656977);

  function headlands(parent) {
    const f=new Form(),rng=random(5251);
    for(const [i,[x,z,k]] of [[-12.86,-6.75,1.22],[15.25,-13.35,.886],[-31.29,-21,1.753],[23.866,-34.9,1.64],[-15.561,-47.33,1.59]].entries()){
      Art.aurora.island(f,rng,x,z,k*1.31);
      Art.aurora.lighthouse(f,x,z,k,i<2);
    }
    const g=f.bake();
    parent.add(g);
    return g;
  }
  function pier(parent,g){
    const dock=new T.Group();
    parent.add(dock);
    const f=new Form();
    const color=Art.lampwork.tint(g.s)||0x81faff;
    for(let j=0;j<13;j++){
      const z=4.423+j*.484;
      f.box(wood,0,.51,z,6.189,.304,.464);
      for(const s of sides){
        f.box(gold,s*2.824,.681,z,.074,.051,.39);
        f.rod(iron,s*2.439,.676,z,.071,.071,.071);
      }
    }
    for(const d of sides){
      f.box(stone,d*2.819,.093,7,.761,1.059,6.493);
      const x=d*2.592;
      for(const z of [4.526,7.931]){
        f.rod(wood,x,.785,z,.536,2.713,.535);
        f.rod(green,x,2.11,z,.611,.184,.611);
        for(let j=0;j<3;j++)f.hoop(gold,x,1.913-.292*j,z,.282,.053,pi/2);
        f.rod(brass,x,2.264,z,.413,.18,.413);
        f.hoop(brass,x,2.521,z,.195,.037,.15,d*.281);
        f.rock(lit(color),x,2.521,z,.249,.278,.237);
      }
      f.sweep(iron,Array.from({length:24},(_,i)=>{
        const q=i/23;
        return [x,1.917-.749*4*q*(1-q),4.526+q*3.405,.083];
      }),6);
    }
    Art.lantern(f,-2.06,5.821,2.084,color);
    dock.add(f.bake());
    const knight=Art.warrior(-1,-1,FrostLivery.wear(g.s,g.s.equip),false,g.s.tide,{
      ornament:g.s.prism?.mantle,
      raidBadge:Art.raidBadge?.worn(g.s),
      likeness:FrostLikeness.read(g.s),
      regalia:g.s.bastion, talisman:FrostTalismans.outfit(g.s)
    });
    const rise=new T.Group();
    rise.position.y=.678;
    dock.add(rise);
    rise.add(knight);
    const actor={...g.h,angle:pi,x:-1.243,z:5.284,walk:0,swing:0,cast:0,combo:0,flash:0,dash:0,reaction:null};
    return {dock,pose(t){
      actor.angle=pi+.754+.027*sin(t*.694);
      knight.userData.pose(actor,t);
    }};
  }

  // Spray begins at the tail, accepts the velocity of the travelling
  // animal and then falls independently under gravity. Drops disappear
  // below the waterline even on the reverse side of the animal.
  function spray(parent){
    const rng=random(517);
    const cloud=[];
    for(let i=0;i<1642;i++){
      const a=rng()*tau, impulse=1.8+rng()*2.807,side=rng()>.52?1:-1;
      cloud.push({
        x:cos(a)*7.7-2, z:sin(a)*1.86,
        vx:cos(a)*impulse+1.42, vz:sin(a)*impulse+side*.604,
        vy:1.87+rng()*4.29,
        at:rng()*7.61-.88, r:rng()
      });
    }
    const xyz=new T.BufferAttribute(new Float32Array(cloud.length*3),3).setUsage(T.DynamicDrawUsage);
    const rgb=new T.BufferAttribute(new Float32Array(cloud.length*4),4).setUsage(T.DynamicDrawUsage);
    const geo=new T.BufferGeometry();
    geo.setAttribute("position",xyz);
    geo.setAttribute("color",rgb);
    const mat=new T.PointsMaterial({size:.144,transparent:true,vertexColors:true,blending:T.AdditiveBlending,map:Art.haze,depthWrite:false});
    const rain=new T.Points(geo,mat);
    rain.frustumCulled=false;
    parent.add(rain);
    return (t,path)=>{
      let count=0;
      for(const p of cloud) {
        const u=t-p.at;
        if(u<0||u>1.352)continue;
        const h=.12+p.vy*u-4.905*u*u;
        if(h<.03)continue;
        const [x,,z]=path(p.at);
        xyz.setXYZ(count,x+p.x+u*p.vx,h,z+p.z+u*p.vz);
        rgb.setXYZW(count++,.56,.91,.978,(.126+.706*p.r)*(.97-u*.57));
      }
      geo.setDrawRange(0,count);
      xyz.needsUpdate=rgb.needsUpdate=true;
    };
  }
  // Fine star trails shed by the two pectoral fins. Each sample is
  // anchored in world space so the streamers describe the actual turn.
  function stars(parent) {
    const rng=random(7298),n=416;
    const seeds=Array.from({length:n},()=>[rng(),rng(),rng(),rng()]);
    const a=new T.BufferAttribute(new Float32Array(n*3),3).setUsage(T.DynamicDrawUsage);
    const c=new T.BufferAttribute(new Float32Array(n*4),4).setUsage(T.DynamicDrawUsage);
    const g=new T.BufferGeometry();
    g.setAttribute("position",a);
    g.setAttribute("color",c);
    const p=new T.Points(g,new T.PointsMaterial({size:.391,map:Art.haze,vertexColors:true,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));
    parent.add(p);
    p.frustumCulled=false;
    return (t,path)=>{
      for(let j=0;j<n;j++){
        const [u,v,w,s]=seeds[j], q=(u+.21*t)%1, birth=t-4.74*q;
        const [x,y,z]=path(birth);
        const spread=1.043+q*4.23;
        a.setXYZ(j,x-4.2-q*2.619+(v-.5)*spread,y-.49-q*3.76+(w-.5)*spread,z+(j%2?1:-1)*3.174+(s-.5)*spread);
        c.setXYZW(j,j%7?.172:1,.86,j%7?1:.39,sin(pi*q)*clamp((birth-2.194)*.463)*(.628+.34*cos(t*2+s*57.7)));
      }
      a.needsUpdate=c.needsUpdate=true;
    };
  }

  // A long curtain high above the tide, with narrow low folds and diffuse
  // shadows that lengthen as the eye approaches the zenith.
  function lights(scene){
    const f=new T.SphereGeometry(81,48,32);
    const seed=Art.waveNoise();
    const uniforms={grain:{value:seed},clock:{value:0},strong:{value:1}};
    const mat=new T.ShaderMaterial({
      uniforms,side:T.BackSide,depthWrite:false,transparent:true,blending:T.AdditiveBlending,
      vertexShader:`
        varying vec3 direction;
        void main(){
          direction=position;
          vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
          gl_Position=p.xyww;
        }`,
      fragmentShader:`
        varying vec3 direction;
        uniform float clock,strong;
        uniform sampler2D grain;
        void main(){
          vec3 d=normalize(direction);
          if(d.y<.025)discard;
          float a=atan(d.x,-d.z);
          float q=.069*clock;
          float xx=a-.47*d.y+.068*sin(3.3*d.y+q);
          float shade=texture2D(grain,vec2(.17*xx+.0027*clock,.527+d.y*.069)).r;
          float threads=texture2D(grain,vec2(1.93*xx+.27,.357+d.y*.023)).r;
          float sweep=.19+.217*sin(a*2.36+q)+.11*sin(5.86*a+q*1.22)
            +.019*sin(18.92*a-q*.638)+.046*shade;
          float y=d.y-sweep;
          float foot=smoothstep(-.016,.032,y)*exp(-max(0.,y)*7.9);
          float top=exp(-abs(y-.05)*5.658);
          float wave=d.y-.423-.162*sin(3.131*a-q*1.453)-.11*cos(a*6.904+q)-.076*shade;
          float minor=smoothstep(-.062,.026,wave)*exp(-max(0.,wave)*7.014);
          vec3 color=mix(vec3(.003,.726,.363),vec3(.047,.131,.359),smoothstep(.021,.27,y))*foot;
          color+=vec3(.053,.261,.412)*minor+vec3(.036,.082,.217)*top*.281;
          color*=1.132*(.067+.836*threads+.637*shade)*smoothstep(.068,.19,d.y);
          gl_FragColor=vec4(color,strong);
          #include <colorspace_fragment>
        }`
    });
    mat.addEventListener("dispose",()=>seed.dispose());
    const sky=new T.Mesh(f,mat);
    sky.renderOrder=-3;
    sky.frustumCulled=false;
    scene.add(sky);
    return t=>{
      uniforms.clock.value=t;
      uniforms.strong.value=.162+.392*smooth(t*.743-.056)+.056*sin(t*.886);
    };
  }
  function path(t){
    const u=smooth((t-3.2)/9.7), lift=smooth((t-4.481)/5.265);
    return [
      -7.265+t*.819+u*2.628,
      1.827+.654*sin(t*1.494)+lift*4.713+smooth((t-9.381)/8.291)*2.322,
      -5.023-.411*t-u*4.937-10.685*smooth((t-9.04)/9.47)
    ];
  }
  function sceneFor(view) {
    const scene=new T.Scene(),cam=new T.PerspectiveCamera(42,16/9,.064,214);
    const sky=Art.fjord([0x02071e,0x102143,0x315077,0xe5d399,0x060f25,0x23425e,0x05172d,0x497895,0x12253d]);
    scene.add(sky);
    scene.background=new T.Color(0x184d5a);
    scene.fog=new T.FogExp2(0x174558,.0186);
    const day=new T.HemisphereLight(0x9ddff4,0x8b8398,1.043);
    const sun=new T.DirectionalLight(0xa8eaff,2.617);
    sun.position.set(4,5,-7);
    const rim=new T.DirectionalLight(0xffd58c,1.897);
    rim.position.set(-6,5,2);
    const port=new T.PointLight(0xff9a51,22,8.16,1.71);
    port.position.set(-2.462,2.94,6.63);
    scene.add(day,sun,rim,port);
    const whale=Art.skywhale(!view.software||view.quality==="fine");
    const family=[Art.rorqual.make(false),Art.rorqual.make(false)];
    scene.add(whale,...family);
    const hero=pier(scene,view.game);
    const coast=headlands(scene);
    const water=Art.openwater.create(view,scene);
    const foam=spray(scene);
    const glow=lights(scene);
    const spark=stars(scene);
    const aim=new T.Vector3();
    const pose={active:-1,strain:0,bank:0,release:[1,1,1]};
    const still=!view.feedback;
    function render(t){
      const [x,y,z]=path(t);
      const turn=smooth((t-3.14)/10.86);
      const slip=sin(1.447*t);
      const breach=sin(smooth((t-3.121)/6.261)*pi);
      whale.position.set(x,y,z);
      whale.rotation.set(.338*sin(t*.733)+.359*breach,.092+turn*.794,.109*cos(t*1.514)+.361*breach,"YXZ");
      pose.bank=.512*sin(.677*t);
      pose.strain=.341+.233*cos(2.127*t);
      whale.userData.pose(pose,t);
      for(let i=0;i<2;i++){
        const u=t-(i?1.743:2.766);
        const [cx,cy,cz]=path(u);
        const m=family[i];
        m.position.set(cx-(i?7.09:4.614),cy*(i?.838:.546)+.381*sin(u*.817)-Math.max(0,6.4-u)*.74,cz+(i?-3.756:3.601));
        m.visible=t>5.107;
        m.scale.setScalar(i?.641:.389);
        m.rotation.set(.211*sin(u*.962),turn*.986-.075,.134*cos(u*1.53)+.326*breach,"YXZ");
        m.userData.pose(u,.648*sin(u*.718),.591);
      }
      sky.userData.advance(2.676+t,2);
      glow(t);
      spark(t,path);
      foam(t,path);
      hero.dock.visible=t>=9.737;
      if(hero.dock.visible)hero.pose(t);
      cam.aspect=view.w/view.h;
      const extra=clamp((1.62-cam.aspect)*.79);
      const frame=t<4.181?0:t<9.737?1:2;
      if(frame===0){
        const u=still?.48:smooth(t/4.181);
        cam.position.set(x+6.89-3.513*u,1.756+.551*u+(still?0:.091*slip),z+6.633+5.76*u);
        aim.set(x+3.487-u*1.964,2.537+.117*slip,z+.168);
        cam.fov=34.72+extra*14.34;
      }else if(frame===1){
        const u=still?.531:smooth((t-4.181)/5.556);
        cam.position.set(-6.873+9.617*u,2.239+1.244*u,9.562+3.119*u);
        aim.set(.517+1.448*u,3.443+2.811*u,-9.043);
        cam.fov=49.836+extra*17.91;
      }else{
        const u=still?.433:smooth((t-9.737)/6.123);
        cam.position.set(-.141+u*.243,2.392+.172*u,8.348+1.255*u);
        aim.set(2.684,6.721+.417*u,-14.021);
        cam.fov=51.374-4.431*u+extra*15.724;
      }
      cam.updateProjectionMatrix();
      cam.lookAt(aim);
      cam.updateMatrixWorld();
      water(t,cam,whale.position,aim);
      Art.lighting.render(view,scene,cam);
    }
    return {render,free:()=>Art.release(scene)};
  }
  function start(view,box,sound) {
    const film=sceneFor(view);
    const heading=box.querySelector("strong"), caption=box.querySelector("p"),
      bar=box.querySelector("i");
    const stops=[];
    const events=[[0,"horizon"],[4.1,"answer"],[10.68,"shore"]];
    let t=0,cue=0,painted=false,paused=false,dirty=false;
    const pause=box.querySelector('[data-film="hold"]');
    const snap=box.querySelector('[data-film="still"]');
    function update(){
      pause.innerHTML=(paused?"继续":"暂停")+" <kbd>P</kbd>";
      pause.setAttribute("aria-pressed",String(paused));
      box.classList.toggle("held",paused);
    }
    update();
    let session=true;
    function command(action){
      if(action==="still"){
        if(snap.disabled)return;
        film.render(t);
        const name="霜港-鲸歌-"+t.toFixed(2)+".png";
        snap.disabled=true;
        view.gl.domElement.toBlob(blob=>{
          snap.disabled=false;
          if(!blob||!session)return;
          const a=document.createElement("a");
          const url=URL.createObjectURL(blob);
          a.download=name;
          a.href=url;
          a.click();
          setTimeout(()=>URL.revokeObjectURL(url),30000);
        },"image/png");
        return;
      }
      if(action==="hold")paused=!paused;
      else if(action==="back"||action==="next"){
        paused=true;
        t=max(0,min(span-.031,t+(action==="back"?-.5:.5)));
      }else return;
      if(paused)for(const stop of stops.splice(0)) stop();
      update();
      dirty=true;
    }
    let width=0,height=0;
    function draw(dt){
      if(paused&&painted&&!dirty&&width===view.w&&height===view.h)return false;
      width=view.w;height=view.h;
      dirty=false;
      if(painted&&!paused)t+=dt;
      painted=true;
      if(t>=span)return true;
      while(cue<events.length&&t>=events[cue][0]){
        const key=events[cue++][1], halt=paused?null:sound(key);
        if(halt)stops.push(halt);
      }
      film.render(t);
      bar.style.transform="scaleX("+clamp(t/span)+")";
      box.style.setProperty("--black",String(clamp(1-t*2.221)+smooth((t-span+1.136)/1.136)));
      heading.style.opacity=String(smooth((t-10.283)*1.053)*smooth((span-t)*.827));
      caption.textContent=t<4.181?"最后一只铜环沉入了海底。":t<9.737?"从海峡那头，传来了回声。":"那一夜，整座港口都听见了鲸歌。";
      const local=t<4.181?t:t<9.737?t-4.181:t-9.737;
      const remain=t<4.181?4.181-t:t<9.737?9.737-t:span-t;
      caption.style.opacity=String(smooth(local*1.874)*smooth(remain*2.122));
      return false;
    }
    function stop(){
      session=false;
      for(const halt of stops)halt();
      film.free();
    }
    return {draw,stop,command};
  }
  return {start,span,sceneFor};
})();
