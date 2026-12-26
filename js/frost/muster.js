"use strict";
// The east pier. The town is a distant painted backdrop, while the
// landing, fire, snow, figures, gear and shadows are drawn in metres.
Art.muster=(()=>{
  const {T,tau,pi,Form,alloy,lit,tile,random}=Art;
  const {abs,max,min,sin,cos,sqrt}=Math;
  const brass=alloy(0xcd883b),gold=alloy(0xffcd76),wrought=alloy(0x273642),
    iron=alloy(0x40474d),bronze=alloy(0x768f8d),wood=tile(0,0x925836),keel=tile(0,0x492c2a),
    stone=tile(3,0x545f72),ice=tile(5,0xd0ecf5),hemp=0xb0875e;
  const stove={x:1.807,y:1.152,z:-1.756};
  const mix=(a,b,t)=>a+(b-a)*t;
  // Three-stroke envelopes in the camera plane at the weapon's best
  // presentation angle: yaw, left, right, height. Lead the cut smoothly
  // instead of pulling the camera back after every short blade swipe.
  // The vertex pass below covers different fittings and manual rotation.
  const arcs=[
    [-.942,3.061,1.747,5.003],
    [-1.021,3.192,1.683,4.938],
    [-.785,3.065,1.988,5.056],
    [.563,1.251,1.291,3.829],
    [.452,1.564,1.468,4.352],
    [.864,3.101,4.168,7.282],
    [-.864,2.14,1.319,3.371]
  ];
  const smooth=t=>{const p=min(1,max(0,t));return p*p*(3-2*p)};
  function rings(f,x,z){
    const y=.024;
    f.hoop(brass,x,y,z,1.231,.022,pi/2,0,0,92);
    f.hoop(iron,x,y,z,1.189,.017,pi/2,0,0,92);
    f.hoop(brass,x,y,z,.957,.009,pi/2,0,0,74);
    for(let j=0;j<32;j++){
      const a=j*tau/32,step=j%8===0?.329:j%4===0?.146:.04;
      const at=(d,ang=a)=>[x+d*sin(ang),y,z+d*cos(ang)];
      const tooth=[at(1.173,a-.036),at(1.173,a+.036),at(1.173-step)];
      f.face(j%8?brass:gold,tooth);
      if(j%4===2)f.rod(iron,...at(1.065),.045,.012,.048);
    }
  }
  function bowl(f,r){
    const {x,z}=stove;
    const plinth=(paint,list)=>f.turn(paint,x,0,z,list,1,22);
    plinth(wrought,[[-.2,.392],[.01,.41],[.086,.41],[.157,.304],[.186,.31],[.241,.236],[.359,.141],[.644,.141],[.697,.216],[.871,.287],[.96,.394],[1.129,.475],[1.143,.386],[.95,.26]]);
    for(const [h,R,w]of [[.046,.402,.042],[.191,.294,.024],[.346,.157,.046],[.593,.163,.034],
       [.718,.221,.021],[1.008,.429,.017],[1.134,.468,.039]])f.hoop(brass,x,h,z,R,w,pi/2,0,0,22);
    for(let j=0;j<10;j++){
      const a=tau*j/10,s=sin(a),c=cos(a);
      f.rod(bronze,x+.149*s,.47,z+.149*c,.034,.19,.032);
      const rib=[[.748,.23,.028],[.934,.374,.032],[1.137,.483,.031],[1.262,.488,.019],
         [1.328,.441,.013]].map(([y,R,w])=>[x+R*s,y,z+R*c,w]);
      f.sweep(j%2===0?brass:iron,rib,5);
      f.orb(gold,x+.43*s,1.332,z+.43*c,.043,.046,.043);
    }
    f.rod(lit(0xff4214),x,1.095,z,.841,.024,.836);
    for(let i=0;i<43;i++){
      const a=i*2.39,R=.365*sqrt(r());
      f.rock(i%2?lit(i%4===1?0xffab18:0xeb4622):wrought,x+sin(a)*R,1.137+r()*.042,z+cos(a)*R,
        .153,.098,.124,r(),r(),r());
    }
    f.glow(x,1.556,z,0xff5a1f,3.12,.794);
    f.glow(x,1.396,z,0xffab44,1.471,.656);
  }
  function rope(f,a,b){
    const curve=Array.from({length:19},(_,i)=>{
      const t=i/18;
      return [mix(a[0],b[0],t),mix(a[1],b[1],t)-.73*t*(1-t),mix(a[2],b[2],t),.052];
    });
    f.sweep(hemp,curve,7);
    const lay=Array.from({length:137},(_,i)=>{
      const t=i/136;
      return [mix(a[0],b[0],t),mix(a[1],b[1],t)-.73*t*(1-t)+.046*sin(162*t),
        mix(a[2],b[2],t)+.046*cos(162*t),.012];
    });
    f.sweep(0x634338,lay,4);
  }
  function stage(){
    const f=new Form(),r=random(750751);
    for(let i=-8;i<=4;i++){
      for(let j=-3;j<9;j++){
        const x=.854*(i+.5*(j%2)),z=j*.525;
        f.box(i%2?stone:tile(3,0x646677),x,-.166,z,.848,.32,.516);
      }
    }
    // Thin iron flats carry the wheel marks. The joints remain exposed.
    for(const s of [-1,1]){
      f.box(wrought,1.53*s,.001,.09,.101,.038,4.297);
      for(let j=0;j<17;j++)f.rod(bronze,1.53*s,.019,j*.24-1.922,.029,.012,.032);
    }
    rings(f,0,0);bowl(f,r);
    const legs=[-5.441,-2.908,-1.393,.813,2.712];
    const anchors=[];
    for(const x of legs){
      const z=-2.023;
      f.rod(keel,x,.188,z,.351,1.092,.349);
      f.rod(wood,x,.212,z,.342,1.071,.348);
      for(let j=0;j<8;j++){
        const a=j*tau/8;
        f.box(j%2?wood:keel,x+.168*sin(a),.383,z+.168*cos(a),.049,.544,.017,0,a);
      }
      f.rod(wrought,x,.175,z,.387,.135,.387);
      f.rod(iron,x,.711,z,.381,.072,.381);
      f.hoop(brass,x,.686,z,.186,.02,pi/2);
      f.rock(ice,x,.758,z,.402,.085,.383,0,.211);
      f.hoop(wrought,x,.438,z+.201,.143,.033,.433);
      for(let i=0;i<4;i++)f.hoop(hemp,x,.416+.063*i,z,.213,.039,pi/2,.023,.04*i,16);
      anchors.push([x,.557,z+.204]);
    }
    for(let i=1;i<anchors.length;i++)rope(f,anchors[i-1],anchors[i]);
    for(let i=0;i<196;i++){
      const x=9.613*r()-6.2,z=r()*3.476-1.808;
      if(z>-1.28&&abs(x)<1.83)continue;
      const w=.163+r()*.596;
      f.rock(i%5?ice:tile(5,0x7b9cb5),x,-.015,z,w,.055+.114*r(),.42*r()+.042,0,r()*.51,.024);
    }
    // Tightly coiled mooring line with an unfinished end.
    f.sweep(hemp,Array.from({length:164},(_,i)=>{
       const a=i*.226,u=.142+i*.00194;
       return [-1.91+u*sin(a),.056+.01*cos(3*a),-.698+u*cos(a),.027];
    }),7);
    f.sweep(hemp,[[-2.237,.041,-.35,.027],[-2.67,.04,-.586,.029],
       [-2.97,.039,-.979,.032],[-3.022,.086,-1.587,.034],[-2.902,.489,-1.94,.041]],7);
    return f.bake();
  }
  // One position buffer covers all drifting snow. Each rising spark has
  // its own initial velocity, buoyancy loss and finite flight time.
  function motes(hot,low){
    const n=(hot?63:531)/(low?3:1);
    const r=random(hot?5726:1776),seed=Array.from({length:n},()=>[r(),r(),r(),r(),r()]);
    const body=new T.BufferGeometry(),v=new T.BufferAttribute(new Float32Array(n*3),3);
    v.setUsage(T.DynamicDrawUsage);body.setAttribute("position",v);
    const paint=new T.PointsMaterial({size:hot?.022:.017,transparent:true,opacity:hot?.91:.557,
      color:hot?0xff8e23:0xb7dafa,depthWrite:false,blending:T.AdditiveBlending});
    const dots=new T.Points(body,paint);dots.frustumCulled=false;
    function tick(t){
      for(let j=0;j<n;j++){
        const [a,b,c,d,e]=seed[j];
        if(hot){
          const age=((a+t*(.592+.58*b))%1);
          const ux=.479+c*.424;
          v.setXYZ(j,stove.x+(d-.5)*.56+age*(ux-.443)+.066*sin(age*7.41+b*10),
            stove.y+.113+age*(2.481-.77*c)-age*age*.907,stove.z+(e-.5)*.51+age*(b-.5));
        }else{
          const height=1-((a+t*(.057+.09*b))%1);
          const breeze=.122*sin(2*t+c*tau);
          v.setXYZ(j,-6+10*((c+.01793*t)%1)+breeze,5.52*height-.123,
            -4.386+7.845*d+.124*cos(e*7.4+.715*t));
        }
      }
      v.needsUpdate=true;
    }
    return {dots,tick};
  }
  // Stand at ease during the portrait. Work in the chest frame so that
  // the wrist turns around its actual grip and still follows breathing.
  // A pole needs both elbows solved together. The bow lives under the
  // opposite wrist, leaving the string, nock and lower limb attached.
  const joint=new T.Quaternion(),align=new T.Quaternion(),against=new T.Quaternion();
  const aim=new T.Vector3(),want=new T.Vector3();
  function rest(arms,chest,id,blend,t){
    if(id===5){
      Art.polearms.raise(arms,chest,t,0,0,{
        tilt:-.125,yaw:-1.389,side:0,high:-.272,front:.064,blend
      });
      return;
    }
    for(let index=0;index<=(id===6?1:0);index++){
      const item=arms[index].weapon;
      const arm=id===3?arms[1]:arms[index];
      const side=index?1:-1;
      joint.copy(chest.quaternion).multiply(arm.upper.quaternion).multiply(arm.lower.quaternion);
      against.copy(joint).invert();
      aim.set(0,1,0).applyQuaternion(item.quaternion).applyQuaternion(joint);
      if(id===3||id===4)want.set(0,.082,1);
      else want.set(side*.64,-.218,.792).normalize();
      align.setFromUnitVectors(aim,want.normalize());
      joint.premultiply(align).premultiply(against).multiply(item.quaternion);
      item.quaternion.slerp(joint,blend);
    }
  }
  function dress(g,source){
    return Art.warrior(-1,-1,source.worn,true,g.s.tide,{
      ornament:g.s.prism?.mantle,
      pier:true,rest,likeness:source.portrait,regalia:g.s.bastion,talisman:FrostTalismans.outfit(g.s),
      gadget:FrostGadgets.equipped(g.s)
    });
  }
  function strokes(g,p){
    const id=FrostArsenal.profile(p.gear[0]).skin;
    const stat=p.stat;
    const trial={id,interval:FrostArsenal.interval(stat,0,Frost.skills[0].cd),wide:g.s.discipline.path[0]===2,beat:stat.balance.beat};
    let phases;
    FrostArmory.cut({inspection:{trial,replay(sample,duration){phases={sample,duration,period:trial.interval};}}});
    return phases;
  }
  // Compose around the entire visible figure, not just the combat shell.
  // Measure depth before projection so a pole pointing towards the camera
  // and the end of a windblown cape both get their actual screen margins.
  // This is paid once for a changed still, never during live combat.
  function compose(actor,camera,w,h,settings){
    const distance=[6.6,11.9,17.9][settings.lens];
    const aspect=w/h,eye=1.386;
    let left=0,right=0,low=0,high=0;
    actor.updateWorldMatrix(true,true);
    actor.traverseVisible(o=>{
      if(!o.isMesh||o.material?.visible===false)return;
      const a=o.geometry.attributes.position;
      if(!a)return;
      const m=o.matrixWorld.elements,b=a.array;
      const count=3*min(a.count,o.geometry.drawRange?.count??Infinity);
      for(let j=0;j<count;j+=3){
        const x=b[j],y=b[j+1],z=b[j+2];
        const depth=m[2]*x+m[6]*y+m[10]*z+m[14];
        const k=distance/max(.31,distance-depth);
        const u=k*(m[0]*x+m[4]*y+m[8]*z+m[12]);
        const v=k*(m[1]*x+m[5]*y+m[9]*z+m[13]-eye);
        left=min(left,u);right=max(right,u);low=min(low,v);high=max(high,v);
      }
    });
    const size=max(2.89,(high-low)/.772,(right-left)/(.914*aspect));
    const target=[.326,.5,.674][settings.side];
    const centre=min(.957-right/(size*aspect),max(.043-left/(size*aspect),target));
    const foot=min(.878,.559+.5*(high-low)/size);
    const height=foot+low/size;
    camera.position.set(0,eye,distance);
    camera.lookAt(0,eye,0);
    camera.setViewOffset(w,h,(.5-centre)*w,(.5-height)*h,w,h);
    camera.fov=360/pi*Math.atan(.5*size/distance);
    camera.updateProjectionMatrix();
  }
  // A sample can be sought backwards, rotated and exported repeatedly.
  // Never create the attack emitter, play audio or spawn a real arrow.
  function take(source,form,still,idle){
    if(still.plan){
      const plan=still.plan;
      const age=still.phase/180*3*plan.period;
      const body=plan.sample(age/plan.duration);
      if(form===FrostBallistics.bow&&body.action){
        body.action.nocked=FrostBallistics.nocked({
          art:{volley:{draw:{id:form}}},s:{equip:source.gear},attributes:source.stat
        });
      }
      return body;
    }
    const body=idle();
    if(still.pose===0)body.atEase=.91;
    if(still.pose===1)body.atEase=.53;
    return body;
  }
  function create(view,host,voice){
    let g=view.game;
    const low=view.software||view.quality==="fast";
    const scene=new T.Scene(),camera=new T.PerspectiveCamera(30.612,1,.054,40);
    const gl=view.studio??=new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:"high-performance"});
    const prior={color:gl.getClearColor(new T.Color()),alpha:gl.getClearAlpha(),
      shadows:gl.shadowMap.enabled,auto:gl.shadowMap.autoUpdate,size:gl.getSize(new T.Vector2())};
    gl.setClearColor(0,0);gl.shadowMap.enabled=!low;gl.shadowMap.autoUpdate=true;
    const sun=new T.DirectionalLight(0xffe8ce,2.16);
    sun.position.set(-4.2,6.542,4.88);
    const rim=new T.DirectionalLight(0x94d4ff,3.214);
    rim.position.set(-3.42,2.51,-5.49);
    const fire=new T.PointLight(0xff913e,21.168,6.15,1.861);
    fire.position.set(stove.x,stove.y+.533,stove.z+.192);
    const lamp=new T.PointLight(0xffcf91,6.391,5.23,1.638);
    lamp.position.set(1.881,.967,2.634);
    sun.castShadow=!low;
    sun.shadow.mapSize.set(1024,1024);
    const eye=sun.shadow.camera;
    Object.assign(eye,{near:.213,far:20,left:-3.66,right:3.66,top:3.66,bottom:-3.66});
    eye.updateProjectionMatrix();
    sun.shadow.bias=-.00047;sun.shadow.normalBias=.013;
    const dust=motes(false,low),sparks=motes(true,low),coal=Art.braziers(1,[stove],low,.6);
    const pier=stage();
    scene.add(pier,sun,rim,lamp,fire,new T.HemisphereLight(0xa6ceff,0xa1755b,1.594),coal,dust.dots,sparks.dots);
    const salute=Art.salute.create(host,scene,view,voice);
    const actorBase=new T.Group();
    actorBase.position.y=.004;
    scene.add(actorBase);
    const surface=gl.domElement;
    surface.setAttribute("aria-hidden","true");
    host.prepend(surface);
    let actor=null,remove=null,source=null,form=0,signature="";
    let attack=null,t=0,time=0,distance=0,head=false,focus=0,priorYaw=0,yaw=-.342,still=null;
    let fit=0,w=0,h=0,edge=.397,dirty=true,ready=true,relax=false;
    const idle=()=>({x:0,z:0,angle:0,walk:0,swing:0,flash:0,combo:0,stun:0,dash:0,cast:0});
    function set(p,portrait=false,subject=view.game){
      if(still)frame(null);
      if(subject!==g){signature="";g=subject;}
      source=p;
      const shape=FrostArsenal.profile(p.gear[0]).skin;
      if(form!==shape){fit=0;if(!head)yaw=angle(shape);form=shape;}
      const next=JSON.stringify([p.portrait,p.worn[0],p.worn[8]]);
      if(next!==signature){
        const model=dress(g,p);
        model.userData.pose(idle(),t);
        if(remove)remove();
        if(actor)Art.release(actor);
        actor=model;
        actorBase.add(actor);
        remove=Art.studioSurface(actor);
        signature=next;
        salute.reset();attack=null;dirty=true;
      }
      if(portrait!==head){
        head=portrait;salute.reset();attack=null;
        yaw=head?-.207:angle(form);
        if(!view.feedback||view.software)focus=Number(head);
      }
      dirty=true;
    }
    const angle=id=>[-.342,.153,.314,-.363,.056,.248,-.014][id];
    function turn(d){
      if(still)return;
      yaw=(yaw+d+tau)%tau;
      dirty=true;
    }
    function pose(tap){
      if(!ready||!source||still)return;
      if(!tap){
        salute.reset();attack=null;
        yaw=head?-.207:angle(form);
        dirty=true;
        return;
      }
      if(attack)return;
      attack=strokes(g,source);
      priorYaw=yaw;
      salute.ready(actor,source,form,attack);
      time=0;distance=0;
      dirty=true;
    }
    const detect=()=>{dirty=true;w=h=0;};

    // Rotation happens around the posed actor. A camera drag must never
    // accelerate the cloth or change the sampled pose beneath the visor.
    function frame(settings){
      if(!ready||!source)return;
      if(!settings){
        if(!still)return;
        still=null;
        actorBase.rotation.y=0;
        relax=false;distance=0;fit=0;t+=.33;
      }else{
        const plan=settings.pose===3?(still?.plan||strokes(g,source)):null;
        const reset=!still||still.pose!==settings.pose||still.phase!==settings.phase;
        const base=[angle(form),pi-.102,angle(form),arcs[form][0]][settings.pose];
        still={...settings,plan};
        if(reset){
          salute.reset();attack=null;
          const body=take(source,form,still,idle);
          // Start from the same pose even after a long idle or reverse
          // seek. A full inter-frame jump resets cloth and ornaments.
          actorBase.rotation.y=0;
          const clock=1.3+still.phase/180;
          actor.userData.pose(body,clock-.37);
          actor.userData.pose(body,clock);
        }
        actorBase.rotation.y=base+settings.yaw*pi/180;
      }
      dirty=true;
      draw(0,true);
    }
    const resizeObserver=new ResizeObserver(detect);
    resizeObserver.observe(host);
    function draw(dt,force=false){
      if(!ready||!actor)return;
      if(still&&!dirty&&!force)return;
      const reduced=!view.feedback;
      if(attack||relax||(!reduced&&!view.software)||abs(focus-Number(head))>.001){
        distance+=dt;
      }
      const pending=attack||relax||abs(focus-Number(head))>.001;
      const delay=view.software?.121:low?1/28:1/48;
      if(!force&&!dirty&&((!pending&&(reduced||view.software))||distance<delay))return;
      const elapsed=distance;
      distance=0;dirty=false;
      const W=host.clientWidth,H=host.clientHeight;
      if(!W||!H)return;
      if(W!==w||H!==h){
        w=W;h=H;
        const desk=host.parentElement?.querySelector(".entry-desk");
        edge=desk?min(.463,max(.321,desk.getBoundingClientRect().right/W+.012)):.40;
        const limit=view.software?(view.quality==="fine"?1840000:1260000):view.quality==="fast"?1370000:3710000;
        const k=min(sqrt(limit/(w*h)),max(1.154,devicePixelRatio));
        gl.setSize(Math.round(w*k),Math.round(h*k),false);
      }
      if(still){
        compose(actor,camera,w,h,still);
        illuminate(2.411);
        gl.render(scene,camera);
        return;
      }
      // Sample the articulated grip more often than a slow display.
      // A flick of the second saber can fit between two software frames.
      const spanTime=attack?min(elapsed,view.software?.153:.08):min(elapsed,.224);
      const steps=attack?max(1,Math.ceil(spanTime/.019)):1;
      let facing=yaw,stance=0;
      for(let j=1;j<=steps;j++){
        const delta=spanTime/steps;
        t+=delta;
        let body=idle(),local=-1,finish=false;
        stance=0;
        if(attack){
          time+=delta;
          const lead=reduced?0:.273,tail=lead*1.17,end=lead+attack.duration;
          local=time-lead;
          if(local>=0)body=attack.sample(min(1,local/attack.duration));
          stance=reduced?1:min(smooth(time/lead),smooth((end+tail-time)/tail));
          finish=time>=end+tail;
        }
        const goal=Number(head);
        focus+=(goal-focus)*(1-Math.exp(-17*delta));
        if(abs(focus-goal)<.003)focus=goal;
        facing=yaw;
        if(stance&&!reduced){
          const a=arcs[form][0]-priorYaw;
          facing+=Math.atan2(sin(a),cos(a))*stance;
        }
        body.atEase=smooth(focus);
        body.angle=facing;
        salute.prepare(body,local);
        actor.userData.pose(body,t);
        salute.show();
        if(finish){salute.reset();attack=null;dirty=true;}
      }
      // Keep the contact patch at a fixed height. The frame is sized
      // at the actor, taking the actual depth of the blade into account.
      // The polearm projects over three metres towards the eye.
      const aspect=w/h,home=aspect<1.5?.714:.694;
      const [,a,b,c]=arcs[form];
      const cross=max(.631,min(.778,edge+(.978-edge)*a/(a+b)));
      const centre=mix(home,reduced?home:cross,stance);
      const rise=mix(.377,form===5?.281:.335,stance);
      const far=13.452;
      const minimum=[3.562,3.619,3.612,3.237,3.772,5.465,3.186][form];
      const span=max(c,a/(aspect*(cross-edge)),b/(aspect*(.978-cross)));
      let need=mix(minimum,max(minimum,span),stance);
      const surface=actor.userData.hitSurface.geom.attributes.position.array;
      const sn=sin(facing),cs=cos(facing);
      const inv=1/far;
      // Both margins come from the cropped right half of the panorama.
      const left=centre-edge,right=.979-centre;
      for(let i=0;i<surface.length;i+=9){
        const x=cs*surface[i]+sn*surface[i+2];
        const q=1-(-sn*surface[i]+cs*surface[i+2])*inv;
        const y=surface[i+1]+actorBase.position.y;
        need=max(need,y/(rise+.434*q),abs(x)/(q*aspect*(x<0?left:right)));
      }
      if(focus)need=mix(need,minimum,smooth(focus));
      fit=fit&&!reduced?max(need,fit-min(.677,elapsed*3.46)):need;
      relax=fit>need+.018;
      const height=mix(fit,1.337,focus);
      const radius=mix(far,3.898,focus);
      const y=mix(rise*fit,1.961,focus);
      camera.position.set(0,y,radius);
      camera.lookAt(0,y,0);
      camera.setViewOffset(w,h,(.5-centre)*w,0,w,h);
      camera.fov=360/pi*Math.atan(.5*height/radius);
      camera.updateProjectionMatrix();
      illuminate(t);
      gl.render(scene,camera);
    }
    function illuminate(clock){
      coal.userData.time.value=clock;
      fire.intensity=20+2.645*sin(8.19*clock)+1.3*cos(19.13*clock);
      dust.tick(clock);sparks.tick(clock);
    }
    function close(){
      if(!ready)return;
      ready=false;
      salute.reset();
      resizeObserver.disconnect();
      surface.remove();
      remove?.();
      sun.shadow.dispose();
      Art.release(scene);
      scene.clear();
      gl.shadowMap.enabled=prior.shadows;
      gl.shadowMap.autoUpdate=prior.auto;
      gl.setClearColor(prior.color,prior.alpha);
      gl.setSize(prior.size.x,prior.size.y,false);
      gl.renderLists.dispose();
    }
    async function postcard(bg){
      if(still&&dirty)draw(0,true);
      if(!ready||!w||!h||!bg.complete||!bg.naturalWidth)throw Error("Incomplete scene");
      const node=document.createElement("canvas"),c=node.getContext("2d");
      const ratio=max(1920/w,min(1.48,3840/w,2160/h));
      const width=node.width=Math.round(w*ratio),height=node.height=Math.round(h*ratio);
      const scale=max(width/bg.naturalWidth,height/bg.naturalHeight);
      const bw=scale*bg.naturalWidth,bh=scale*bg.naturalHeight;
      c.drawImage(bg,(width-bw)*.46,(height-bh)*.26,bw,bh);
      const size=gl.getSize(new T.Vector2());
      try{
        gl.setSize(width,height,false);
        gl.render(scene,camera);
        c.drawImage(surface,0,0,width,height);
      }finally{
        gl.setSize(size.x,size.y,false);
        gl.render(scene,camera);
      }
      const edge=c.createRadialGradient(.56*width,.49*height,.29*height,.56*width,.49*height,.755*width);
      edge.addColorStop(0,"#06111a00");edge.addColorStop(1,"#0315228c");c.fillStyle=edge;
      c.fillRect(0,0,width,height);
      return new Promise((resolve,reject)=>node.toBlob(
        blob=>blob?resolve(blob):reject(Error("No picture")),"image/png"));
    }
    return {draw,set,turn,pose,frame,close,detect,postcard,actor:()=>actor,camera,traces:salute.group};
  }
  return {stage,dress,strokes,create};
})();
