"use strict";
// Lamps, pendants and suspension hardware use the same six addresses as
// the alley map. Nobody can move a house by moving a view or a cursor.
Art.watchlights=(()=>{
  const {T,pi,tau,alloy,lit,Form}=Art,{min,max,sin,cos,exp}=Math;
  const D=FrostNightfall,W=FrostCurfew;
  const old=alloy(0x75452b),copper=alloy(0xd48b3e),gilt=alloy(0xf7d683),
    dark=alloy(0x2d3345),iron=alloy(0x151d2b),warm=lit(0xffad3b);
  const arc=z=>3.628+2.157*(Math.cosh(z*.0724)-1);
  const lower=3.284;
  const ink=p=>FrostFireside.stories[p.i].pigment[max(0,p.choice-1)];
  const point=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
  function stringers(){
    const f=new Form();
    const half=20.85;
    for(const side of [-1,1]){
      const x=side*3.42;
      for(const z of [-half,half]){
        const h=arc(z);
        const profile=[[0,.237],[.42,.206],[.57,.247],[.72,.154],[h-.58,.082],[h,.129],[h+.123,.037]];
        f.turn(dark,x,0,z,profile,1,8);
        for(const at of [.72,1.83,h-.247,h]){
          const r=at<1.95?.416:.286;
          f.rod(copper,x,at,z,r,.094,r);
          f.rod(gilt,x,at+.071,z,r*.96,.035,r*.96);
        }
        f.rock(gilt,x,h+.297,z,.149,.446,.149);
        f.beam(old,[x-side*1.673,.149,z],[x,h-.061,z],.041,.041,true);
        f.beam(old,[x+side*2.831,.127,z],[x,h-.061,z],.041,.041,true);
      }
      // Two wires with unequal tension, closed with forged triangular
      // hangers. Both ends are outside the playable quay.
      for(let j=0;j<54;j++){
        const a=(j/27-1)*half,b=((j+1)/27-1)*half;
        f.beam(dark,[x,arc(a),a],[x,arc(b),b],.029);
        const h=z=>arc(z)+.173*cos(pi*z/(half*2));
        f.beam(old,[x,h(a),a],[x,h(b),b],.016);
        if(j%4===0){
          f.beam(copper,[x,arc(a),a],[x,h(a),a],.023);
          f.orb(gilt,x,arc(a),a,.05,.061,.05);
        }
      }
    }
    for(let i=0;i<6;i++){
      const {x,z}=D.pos(i),h=arc(z);
      f.rod(copper,x,(h+lower)*.5,z,.048,h-lower,.048);
      for(const s of [-1,1]){
        f.beam(copper,[x,lower+.072,z],[x,arc(z+s*.37),z+s*.37],.021);
        f.orb(old,x,arc(z+s*.37),z+s*.37,.067,.073,.073);
      }
      f.turn(gilt,x,lower-.007,z,[[0,.051],[.03,.111],[.054,.106],[.102,.042]],1,8);
      f.hoop(old,x,lower-.038,z,.066,.016,0,pi/2,0,8);
    }
    const obj=f.bake();
    obj.name="霜港双缆";
    obj.traverse(o=>o.castShadow=false);
    return obj;
  }
  function slab(){
    const f=new Form(),at=(a,r,h=.027)=>[r*sin(a),h,r*cos(a)];
    const edge=(a,b,inner,outer,m)=>f.face(m,[at(a,inner),at(a,outer),at(b,outer),at(b,inner)]);
    for(let i=0;i<48;i++){
      const a=i*pi/24,b=a+pi/24;
      edge(a,b,.019,1.122,i%2?iron:dark);
      edge(a,b,1.133,1.18,copper);
      edge(a,b,1.195,1.21,gilt);
      if(i%3)edge(a,b,.887,.902,copper);
      if(i%4===0){
        const tall=i%12===0;
        const h=tall?1.529:1.339;
        const tip=at(a,h);
        f.face(tall?gilt:copper,[at(a-.106,1),at(a,.835),at(a+.106,1),tip]);
        f.beam(gilt,[0,.047,0],at(a,.782,.048),.018);
        f.rock(copper,...at(a,.673,.053),.087,.038,.228,0,a);
      }
    }
    const root=f.bake();
    root.position.set(W.bell.x,.01,W.bell.z);
    return root;
  }
  // A lost-wax bell with raised lozenges, a captive clapper and a rope
  // brake. On the last toll the projection collapses into the stone seal.
  function cloche(){
    const f=new Form(),profile=[
      [0,.523],[.043,.573],[.093,.556],[.189,.459],[.294,.406],[.535,.367],[.646,.324],
      [.728,.224],[.773,.074],[.761,.042],[.639,.238],[.573,.269],[.385,.304],[.227,.366],[.075,.482],[0,.523]
    ];
    f.turn(copper,0,0,0,profile,1,36);
    for(const [r,y,w]of [[.561,.077,.021],[.451,.207,.016],[.436,.241,.011],[.371,.532,.015],[.365,.558,.011],[.305,.656,.012]])
      f.hoop(gilt,0,y,0,r,w,pi*.5);
    for(let i=0;i<16;i++){
      const a=i*pi/8;
      const at=(da,y)=>[sin(a+da)*(.465-y*.162),y,cos(a+da)*(.465-y*.162)];
      const p=at(0,.391);
      f.face(i%2?old:dark,[at(0,.269),at(.144,.389),at(0,.504),at(-.144,.389)]);
      f.rock(i%2?gilt:warm,...p,.071,.179,.068,0,a);
      f.orb(warm,.432*sin(a),.283,.432*cos(a),.036,.037,.036);
    }
    f.hoop(old,0,.861,0,.137,.046);
    f.hoop(gilt,0,1.029,0,.091,.026,0,pi*.5);
    for(const d of [-1,1]){
      f.beam(copper,[d*.594,1.032,0],[0,1.032,0],.088);
      f.sweep(old,[[d*.049,1.038,0,.031],[d*.315,1.278,0,.047],[d*.486,1.272,0,.041],
        [d*.617,1.21,0,.031],[d*.797,1.226,0,.016]]);
      f.hoop(gilt,d*.412,1.132,0,.094,.017);
      f.rock(gilt,d*.7,1.04,0,.213,.141,.142);
      f.rod(gilt,d*.579,.837,0,.018,.318,.018);
      f.rock(warm,d*.579,.637,0,.073,.156,.073);
    }
    const bell=f.bake(),knocker=new Form();
    knocker.rod(dark,0,-.337,0,.067,.674,.067);
    knocker.orb(gilt,0,-.739,0,.226,.243,.226);
    knocker.rock(old,0,-.829,0,.119,.217,.119);
    const tongue=knocker.bake();
    tongue.position.y=.698;bell.add(tongue);
    bell.add(Art.halo(0xf5b75f,3.53,.482));
    bell.userData={tongue};
    return bell;
  }
  // Marks keep their screen-space edge even in the distant tactical view.
  // In addition to hue: open ticks mean reachable, a filled rhombus the
  // current anchor and a closed rim a lamp waiting for its wick to cool.
  function seal(at,color,radius){
    const u={tone:{value:new T.Color(color)},clock:{value:0},strength:{value:0},stock:{value:1},task:{value:0}};
    const m=new T.ShaderMaterial({
      uniforms:u,depthWrite:false,transparent:true,blending:T.AdditiveBlending,
      vertexShader:`
        varying vec2 st;
        void main(){
          st=uv*2.-1.;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }
      `,
      fragmentShader:`
        varying vec2 st;
        uniform vec3 tone;
        uniform float clock,strength,stock,task;
        float line(float d,float w,float blur){
          return 1.-smoothstep(w,w+blur,abs(d));
        }
        void main(){
          float d=length(st),a=atan(st.x,st.y);
          float blur=max(0.001,fwidth(d)*.856);
          float phase=.5+.5*sin(4.45*clock+1.07);
          float fill=pow(clamp(1.-d,0.,1.),2.);
          float rim=line(d-.547,.008,blur);
          float sweep=step(fract(a/6.283185+.5),stock);
          float inner=line(d-.387,.008,blur);
          float arc=sin(6.*a+clock*1.12);
          float marks=smoothstep(-.63,-.38,arc);
          float needle=step(.917,cos(12.*a));
          float trace=line(d-.478,.02+.025*needle,blur)*needle;
          float beam=line(d-.911,.004,blur)*task*.42;
          float seal=line(abs(sin(2.*a-.21*clock))*.441+abs(d-.56)*.783-.078,.006,blur);
          float shine=line(d-.592,.039,.217);
          float emission=rim*(.94*marks+.18)+inner*.73+trace*.77+.9*seal;
          float sprite=fill*.861+shine*(.047+.051*phase);
          float opacity=sprite+(emission+beam)*sweep;
          vec3 light=(tone+vec3(.034))*(.77+phase*.241)+vec3(.37,.264,.135)*trace;
          gl_FragColor=vec4(light,clamp(strength*opacity,0.,1.));
          #include <colorspace_fragment>
        }
      `
    });
    const disc=new T.Mesh(new T.PlaneGeometry(radius*2,radius*2),m);
    disc.rotation.x=-pi/2;
    disc.position.set(at.x,.083,at.z);
    disc.renderOrder=2;
    function draw(t,power,ready,goal){
      disc.visible=power>.006;
      u.clock.value=t;
      u.strength.value=power;
      u.stock.value=ready;u.task.value=goal?1:0;
    }
    return {disc,draw};
  }
  function beacon(p){
    const gem=p.i===6?0xffc453:ink(p);
    const marker=seal(p,gem,p.i===6?2.214:1.739);
    return {gem,marker};
  }
  // A pendant can cross the entire face of a fighter at shoulder height.
  // Clip against the cone from the eye to the fighter's upper body.
  // Only the brass housing is trimmed. Its seal and live rope remain.
  function obscures(eye,p,lamp,hero){
    const crown=!hero&&p.kind===2;
    const high=crown?3.57:2.158, low=crown?.923:.712;
    const centre=lamp.obj.position;
    const y0=centre.y-1.177,y1=centre.y+.123;
    let start=0,end=1;
    if(eye.y<y0){
      if(high<y0)return false;
      start=(y0-eye.y)/(high-eye.y);
    }else if(eye.y>y1)start=(eye.y-y1)/(eye.y-low);
    if(high<y0)end=(eye.y-y0)/(eye.y-high);
    if(end<start)return false;
    const x=eye.x-centre.x,z=eye.z-centre.z;
    const dx=p.x-eye.x,dz=p.z-eye.z;
    const housing=.461+Math.abs(lamp.obj.rotation.z)*.974+(lamp.cropped?.093:0);
    const body=crown?.783:.455;
    // Minimise squared distance less the growing cone radius squared.
    const a=dx*dx+dz*dz-body*body,b=x*dx+z*dz-body*housing;
    const k=a>0?max(start,min(end,-b/a)):(start+end)*a+2*b<0?end:start;
    return (x+k*dx)**2+(z+k*dz)**2<=(housing+k*body)**2;
  }
  function mask(view,lights=view.watches?.lights){
    if(!lights||view.frozen)return;
    const eye=view.chase&&view.camera.position;
    const {h,enemies}=view.game;
    for(const lamp of lights){
      const hidden=eye&&(obscures(eye,h,lamp,true)||enemies.some(e=>
        e.hp>0&&obscures(eye,e,lamp,false)));
      if(hidden){
        if(!lamp.cropped)lamp.shown=lamp.obj.visible;
        lamp.obj.visible=false;lamp.cropped=true;
      }else if(lamp.cropped){
        lamp.obj.visible=lamp.shown;lamp.cropped=false;
      }
    }
  }
  function make(view){
    const g=view.game,v=g.vigil;
    const anchors=new T.Group();
    anchors.name="守夜 · 霜港";
    const statics=stringers();
    const dais=slab(),voice=cloche(),center=beacon(W.bell);
    // Static engraving and the two great masts belong to the backing
    // plate. The glass, metal plaques, reflections and clapper stay live.
    view.landscape.add(statics,dais);
    anchors.add(voice,center.marker.disc);
    const lights=v.lamps.filter(p=>p.choice).map(p=>{
      const obj=Art.tributes.pendant(p.i,p.choice,g.s.neighbors.rank[p.i]);
      obj.position.set(p.x,lower,p.z);
      const {marker,gem}=beacon(p);
      const aperture=Art.halo(gem,.974,.25);
      aperture.position.y=-.518;
      obj.add(aperture);
      anchors.add(obj,marker.disc);
      return {p,marker,obj,aperture,gem,rise:0,velocity:0};
    });
    const lead=Art.lampcord.weave(),core=Art.halo(0xffcd73,.97,.577);
    anchors.add(lead.mesh,core);
    const courier=Art.reverseFire.create();
    anchors.add(courier.node);
    const body=point(),hand=point(),from=point(),to=point();
    const latched=point(),free=point();
    let token=null,brightness=0,retreat=0,toll=-1;
    let lastLigature=null;
    const awake=()=>v.phase==="gather";
    const held=()=>v.tie?.lamp;
    function event(name,p){
      if(name==="lampBell")toll=view.t;
      if(name==="lampTie"||name==="lampStrike"||name==="lampRelease"){
        const j=lights.find(q=>q.p.i===p.i);
        if(j)j.velocity+=name==="lampRelease"?-1.189:.91;
      }
      if(name==="lampStrike"||name==="lampBurn"||name==="lampReturn"||name==="unveil"||name==="lampAid"){
        const pigment=name==="lampStrike"?ink(v.lamps[p.i]):name==="lampBurn"?0xff4c22:name==="lampAid"?0x7cdbff:0x89ffe7;
        view.sparks(p,pigment,name==="lampStrike"?9:17);
        const d=Art.halo(pigment,name==="lampStrike"?1.821:2.37,.714);
        d.position.set(p.x,name==="lampBurn"?.413:1.34,p.z);
        view.timed(d,.268,a=>{d.material.opacity=(1-a)*.713;});
      }
    }
    function bell(t,calm){
      const b=W.bell;
      const elapsed=toll>=0?t-toll:14;
      voice.visible=awake()||elapsed>=0&&elapsed<.67;
      center.marker.draw(t,awake()?1:.04,1,awake());
      if(!voice.visible)return;
      const tol=awake()?0:calm?1:min(1,elapsed/.67);
      voice.position.set(b.x,1.143+(calm?0:.067*sin(t*2.548))-tol*.71,b.z);
      voice.scale.setScalar((1-tol**3)*1.149);
      voice.rotation.set(tol*.311,-.214+.211*sin(t*.63),calm?0:(.119+tol*.652)*sin(t*4.3));
      voice.userData.tongue.rotation.z=calm?0:(.193+tol*.861)*sin(t*4.37-1.74);
      voice.userData.tongue.rotation.x=.34*tol;
    }
    function light(t,dt,calm){
      const list=W.aims(v);
      const selected=held();
      for(const u of lights){
        const {p,obj,marker,aperture}=u;
        const stake=v.pair.includes(p.i)&&!v.kept.includes(p.i)&&!W.battle(v)&&!g.result;
        const free=list.includes(p);
        const active=selected===p;
        const hint=stake||active;
        const d=Math.hypot(g.h.x-p.x,g.h.z-p.z);
        const progress=active?max(0,v.tie.left/p.duration):max(0,1-p.cooldown/p.reload);
        const force=hint?1:free?.59:d<2?.32:.172;
        const flicker=calm?0:.043*sin(t*6.334+p.i)+.041*sin(t*4.216-p.i*2.713);
        marker.draw(calm?1.8:t+p.i*.134,force,progress,free&&d<3||stake);
        obj.userData.glow.material.opacity=min(.82,(.2+force*.551)*(p.cooldown>0?.53:1)+flicker);
        aperture.material.opacity=.19+force*.42;
        const step=min(.031,dt);
        u.velocity-=(u.rise*18.713+u.velocity*3.451)*step;
        u.rise+=u.velocity*step;
        const tilt=calm?0:.0265*sin(t*1.613+p.i*1.645)+u.rise;
        obj.rotation.x=.417*tilt;
        obj.rotation.y=.22*(p.i%2?1:-1)+flicker;
        obj.rotation.z=tilt;
        // Below the ring, the glass swings independently of the cable.
        if(active)from.set(0,-.567,0),obj.localToWorld(from);
      }
    }
    function handhold(){
      const h=g.h;
      body.set(h.x,1.156,h.z);
      const grip=view.hero?.userData.hilt;
      if(!grip)return hand.copy(body);
      grip.getWorldPosition(hand);
      if(!Number.isFinite(hand.x+hand.y+hand.z)||hand.distanceToSquared(body)>7.3)return hand.copy(body);
      return hand;
    }
    function cable(t,dt,calm){
      const tie=g.result?null:v.tie;
      if(tie){
        if(tie!==token){
          lead.reset();token=tie;brightness=0;
        }
        lastLigature=tie.lamp;
        latched.copy(from);free.copy(handhold());
        retreat=0;
      }else if(token)token=null;
      else if(!lastLigature){lead.mesh.visible=core.visible=false;return;}
      if(!tie){
        retreat=min(1,retreat+dt*4.946);
        if(retreat>=1){lastLigature=null;lead.mesh.visible=core.visible=false;return;}
      }
      const p=lastLigature,color=ink(p);
      brightness=calm?1:min(1,brightness+dt*8.417);
      const energy=calm?.05:min(1,(tie?.charge||0)*3+.14*(tie?.moving||0));
      const strength=calm?1:brightness*(1-retreat**2);
      to.lerpVectors(latched,free,strength);
      lead.mesh.visible=core.visible=true;
      lead.draw(latched,to,calm?0:t,dt,color,energy,strength);
      core.position.copy(to);
      core.material.color.set(color);
      core.material.opacity=strength*(.59+.259*energy);
      core.scale.setScalar(1.089+.776*energy);
    }
    function update(t,dt){
      const calm=view.feedback===0;
      light(t,dt,calm);
      mask(view,lights);
      bell(t,calm);
      cable(t,dt,calm);
      courier.update(v.embers.flare,t,calm);
    }
    view.scene.add(anchors);
    return {update,event,lights,voice,lead,courier,anchors};
  }
  return {make,mask,stringers,slab,seal,cloche,ink,lower,arc};
})();
