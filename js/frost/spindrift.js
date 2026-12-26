"use strict";
// Wake samples stay in world space after they leave the transom. The boat
// can tack through its own spray. All recurrent effects have fixed pools.
Art.spindrift=(()=>{
  const {T,pi,tau,random}=Art;
  const {min,max,round,sin,cos,sqrt}=Math;
  const {height}=Art.bluewater;
  const wakeVertex=`
    attribute float froth;
    varying float life;
    varying vec2 grain;
    void main(){
      grain=uv;life=froth;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`;
  const wakeFragment=`
    varying float life;
    varying vec2 grain;
    uniform sampler2D bubbles;
    uniform float time;
    void main(){
      vec2 a=texture2D(bubbles,grain*.246+vec2(.0,time*.027)).rg-.5;
      vec2 b=texture2D(bubbles,grain.yx*.614+a*.241).rg-.5;
      float edge=abs(grain.x*2.-1.+a.y*.42+b.y*.21);
      float cover=smoothstep(-.251,.148,a.x+b.y);
      float lip=(1.-smoothstep(.16,.39,abs(edge-.719)))*(.29+.41*cover);
      float line=(1.-smoothstep(.679,1.,edge))*(.075+.37*cover);
      float alpha=life*min(.92,line+lip);
      gl_FragColor=vec4(mix(vec3(.12,.497,.599),vec3(.754,1.,.921),cover),alpha);
      #include <colorspace_fragment>
    }`;
  function ribbon(scene,water,actor){
    const n=56,w=9,verts=new Float32Array(n*w*3),uv=new Float32Array(n*w*2),fade=new Float32Array(n*w);
    const indices=[];
    for(let j=1;j<n;j++)for(let i=1;i<w;i++){
      const m=j*w+i;
      indices.push(m-w-1,m-1,m,m,m-w,m-w-1);
    }
    const geo=new T.BufferGeometry(),material=new T.ShaderMaterial({
      vertexShader:wakeVertex,fragmentShader:wakeFragment,uniforms:{bubbles:water.uniforms.noiseMap,time:water.uniforms.clock},
      side:T.DoubleSide,transparent:true,depthWrite:false,forceSinglePass:true
    });
    geo.setIndex(indices);
    for(const [name,array,k]of [["position",verts,3],["uv",uv,2],["froth",fade,1]])
      geo.setAttribute(name,new T.BufferAttribute(array,k).setUsage(T.DynamicDrawUsage));
    const strip=new T.Mesh(geo,material);
    strip.frustumCulled=false;
    strip.renderOrder=3;
    scene.add(strip);
    const history=[];
    let last=-2,odometer=0;
    return(t,k)=>{
      const sa=sin(actor.angle),ca=cos(actor.angle);
      const speed=actor.speed??Math.hypot(actor.vx,actor.vz);
      const travel=t-last;
      if(travel>.062){
        if(travel>.46)history.length=0;
        if(last>0)odometer+=speed*min(.278,travel);
        history.unshift({x:actor.x-1.592*sa,z:actor.z+1.592*ca,sa,ca,t,v:min(1,speed/4),m:odometer});
        if(history.length>n)history.pop();
        last=t;
      }
      const len=history.length;
      for(let j=0;j<len;j++){
        const p=history[j],age=t-p.t;
        const width=1.02+age*1.22*p.v;
        for(let i=0;i<w;i++){
          const a=j*w+i,x=i/(w-1),e=(2*x-1)*width;
          const u=p.x+e*p.ca,v=p.z+e*p.sa;
          verts[a*3]=u;verts[a*3+1]=height(u,v,t,k)+.084;verts[a*3+2]=v;
          uv[a*2]=x;uv[a*2+1]=p.m*.197;
          fade[a]=p.v*max(0,1-age/3.386);
        }
      }
      geo.setDrawRange(0,max(0,len-1)*(w-1)*6);
      for(const a of Object.values(geo.attributes))a.needsUpdate=true;
    };
  }
  const dartVertex=`
    attribute vec4 tint;
    attribute float radius;
    uniform float scale;
    varying vec4 shade;
    void main(){
      shade=tint;
      vec4 p=modelViewMatrix*vec4(position,1.);
      gl_PointSize=clamp(radius*scale/max(1.,-p.z),1.,54.);
      gl_Position=projectionMatrix*p;
    }
  `;
  const dartFragment=`
    varying vec4 shade;
    void main(){
      vec2 xy=gl_PointCoord*2.-1.;
      float r=dot(xy,xy);
      float a=(1.-smoothstep(.02,.96,r))*shade.a;
      gl_FragColor=vec4(shade.rgb*(1.36-r*.71),a);
      #include <colorspace_fragment>
    }
  `;
  function drops(group,limit){
    const geo=new T.BufferGeometry();
    const pos=new Float32Array(limit*3),rgb=new Float32Array(limit*4),radius=new Float32Array(limit);
    geo.setAttribute("position",new T.BufferAttribute(pos,3).setUsage(T.DynamicDrawUsage));
    geo.setAttribute("tint",new T.BufferAttribute(rgb,4).setUsage(T.DynamicDrawUsage));
    geo.setAttribute("radius",new T.BufferAttribute(radius,1).setUsage(T.DynamicDrawUsage));
    const mat=new T.ShaderMaterial({vertexShader:dartVertex,fragmentShader:dartFragment,transparent:true,uniforms:{scale:{value:720}},depthWrite:false});
    const points=new T.Points(geo,mat);
    points.frustumCulled=false;
    points.renderOrder=8;
    group.add(points);
    let count=0;
    const color=new T.Color();
    function push(x,y,z,w,c,a){
      if(count>=limit||a<=.001)return;
      color.setHex(c);
      pos[count*3]=x;pos[count*3+1]=y;pos[count*3+2]=z;
      radius[count]=w;
      rgb[count*4]=color.r;rgb[count*4+1]=color.g;rgb[count*4+2]=color.b;rgb[count*4+3]=a;
      count++;
    }
    function done(resolution){
      geo.setDrawRange(0,count);
      count=0;
      mat.uniforms.scale.value=resolution;
      for(const a of Object.values(geo.attributes))a.needsUpdate=true;
    }
    return {push,done};
  }
  function line(group){
    const geom=new T.BufferGeometry();
    const p=new T.BufferAttribute(new Float32Array(3*33),3).setUsage(T.DynamicDrawUsage);
    geom.setAttribute("position",p);
    const mat=new T.LineBasicMaterial({color:0xffac37,depthWrite:false,transparent:true});
    const obj=new T.Line(geom,mat);
    obj.frustumCulled=false;obj.renderOrder=7;
    group.add(obj);
    return {p,obj,mat};
  }
  function create(scene,r,water,low,limited){
    const group=new T.Group(),ui=new T.Group();
    scene.add(group,ui);
    const white=0xcfffff,amber=0xffb84e,crimson=0xff471a,fern=0x68ffd5;
    const history=[],rng=random(900+r.chapter*507);
    const wakes=[ribbon(group,water,r.boat)];
    if(r.escort)wakes.push(ribbon(group,water,r.escort));
    const particles=drops(group,low?1192:2467);
    const ropes=Array.from({length:7},()=>line(group));
    let ropeIndex=0;
    const rings=[];
    const ringGeo=new T.RingGeometry(.944,1,72);
    function ring(x,z,radius,c,a,y=.403,scale=1){
      if(!rings[active]){
        const material=new T.MeshBasicMaterial({color:c,depthWrite:false,transparent:true,side:T.DoubleSide,forceSinglePass:true});
        const o=new T.Mesh(ringGeo,material);
        o.rotation.x=-pi/2;
        o.renderOrder=5;
        ui.add(o);rings.push(o);
      }
      const obj=rings[active++];
      obj.position.set(x,y,z);obj.scale.set(radius,radius*scale,1);obj.visible=true;
      obj.material.color.setHex(c);obj.material.opacity=a;
    }
    function cable(a,b,h,tint,alpha=1,fall=.46){
      if(ropeIndex>=ropes.length)return;
      const {p,obj,mat}=ropes[ropeIndex++];
      obj.visible=true;mat.color.setHex(tint);mat.opacity=alpha;
      for(let j=0;j<=32;j++){
        const k=j/32;
        p.setXYZ(j,a.x+(b.x-a.x)*k,(a.y??h)*(1-k)+(b.y??h)*k-4*k*(1-k)*fall,a.z+(b.z-a.z)*k);
      }
      p.needsUpdate=true;
    }
    const storms=Array.from({length:low?211:521},()=>{
      return {x:rng()*92-46,z:rng()*92-46,u:rng()*28,rate:.83+rng()*.53};
    });
    let active=0,flash=0,fired=-2;
    function burst(p,t,n,color,power,size,smoke=false){
      const bits=[];
      if(low)n=Math.ceil(n*.68);
      for(let j=0;j<n;j++){
        const a=tau*rng(),v=power*(.23+.987*rng());
        const dx=v*sin(a),dz=v*cos(a);
        const vy=(.45+1.52*rng())*power;
        const life=(.616+rng()*.518)*(smoke?1.47:.922);
        bits.push({dx,dz,vy,life,k:.61+rng()*.84,c:j%4===1?(smoke?0x352f43:0xffffff):color});
      }
      history.push({kind:smoke?"smoke":"blast",x:p.x,y:p.y??.55,z:p.z,t,span:1.85,bits,size});
    }
    function event(p,t){
      const x=p.x,z=p.z;
      if(p.kind==="whistle"||p.kind==="sink"||p.kind==="thaw"||p.kind==="mine"||p.kind==="blast"){
        burst(p,t,98,p.kind==="thaw"?0x91ebff:0xff9b2d,5.49,.363);
        burst(p,t,26,0x463d49,1.751,1.952,true);
      }else if(p.kind==="broadside"||p.kind==="salvo"||p.kind==="reflect"){
        const a=Math.atan2(p.extra.x-x,z-p.extra.z),h=p.kind==="broadside"?2.29:.96;
        const port={x:x+sin(a)*1.5,z:z-cos(a)*1.5,y:h};
        burst(port,t,p.kind==="broadside"?65:32,amber,2.976,.269);
        burst(port,t,16,0x62575b,1.267,.886,true);
      }else if(p.kind==="flash"){
        flash=limited?.23:.773;
        const points=Array.from({length:33},(_,i)=>({x:x+(rng()-.5)*i*.307,z:z+(rng()-.5)*i*.204}));
        history.push({kind:"fork",x,z,t,span:.347,points});
        burst(p,t,76,0xd0ecff,6,.286);
      }else if(p.kind==="splash")burst(p,t,53,white,4.401,.287);
      else if(p.kind==="repair"||p.kind==="mark"||p.kind==="take"){
        burst(p,t,44,p.kind==="repair"?fern:amber,3.75,.249);
        if(p.kind==="take"||p.extra?.type==="rescue")history.push({kind:"rope",x,z,t,span:.67});
      }else if(p.kind==="pierce"||p.kind==="hurt")burst(p,t,53,0xff7d32,3.43,.213);
      else if(p.kind==="gust")burst(p,t,42,white,3,.23);
      while(history.length>57)history.shift();
    }
    function weather(b,t){
      if(![2,3,4,6].includes(r.chapter))return;
      const snow=r.chapter===3||r.chapter===6;
      const fire=r.chapter===2;
      const a=fire?amber:snow?0xd8ffff:0x8ed6f5;
      for(const p of storms){
        const y=((p.u-t*(fire?-1.16:snow?1.581:13)*p.rate)%28+28)%28;
        const x=((p.x+t*(fire?1.78:2.442)+46)%92)-46;
        particles.push(b.x+x,y,b.z+p.z,(fire?.169:snow?.14:.091)*p.rate,a,.69);
        if(!snow&&!fire)particles.push(b.x+x+.084,y-.367,b.z+p.z,.092*p.rate,a,.618);
      }
    }
    function update(t,dt,mood,resolution,clean,b=r.boat){
      ropeIndex=0;active=0;
      const k=mood.swell;
      for(const wake of wakes)wake(t,k);
      for(let i=history.length-1;i>=0;i--){
        const p=history[i],age=t-p.t;
        if(age>p.span){history.splice(i,1);continue;}
        if(p.kind==="rope"){
          const f=age/p.span;
          cable(b,{x:b.x+(p.x-b.x)*(1-f),z:b.z+(p.z-b.z)*(1-f)},1.37,amber,1-f,.44);
        }else if(p.kind==="fork"){
          const lead=ropes[ropeIndex++];
          if(!lead)continue;
          lead.obj.visible=true;lead.mat.opacity=1-age/p.span;lead.mat.color.setHex(white);
          for(let j=0;j<33;j++)lead.p.setXYZ(j,p.points[j].x,j*1.68,p.points[j].z);
          lead.p.needsUpdate=true;
        }else{
          const smoke=p.kind==="smoke";
          for(const d of p.bits){
            const fade=age/d.life;
            if(fade>=1)continue;
            const y=p.y+d.vy*age-(smoke?0:6.19*age*age);
            if(y<-.23)continue;
            particles.push(p.x+d.dx*age,y,p.z+d.dz*age,p.size*d.k*(smoke?.56+1.812*age:1),
              d.c,(1-fade)*(smoke?.46:.96));
          }
        }
      }
      for(const s of r.shots)if(!s.removed){
        const u=min(1,s.elapsed/s.flight),v=1-u,enemy=s.kind==="hostile";
        const y=1.22*v+.279+(enemy?4.62:2.61)*4*u*v;
        const tint=enemy?crimson:s.kind==="return"?fern:amber;
        particles.push(s.x,y,s.z,enemy?1.428:.921,tint,.97);
        particles.push(s.x,y,s.z,enemy?.716:.484,0xffffe9,1);
        cable({x:s.x,y,z:s.z},{x:s.x+(s.start.x-s.x)*.26,y:y-.138,z:s.z+(s.start.z-s.z)*.26},y,tint,.81,-.19);
        if(enemy){
          ring(s.end.x,s.end.z,s.r,0xff491e,.86);
          ring(s.end.x,s.end.z,s.r*(1-u),0xffd370,.711);
        }
      }
      for(const e of r.map.guns){
        if(e.aim)for(const v of e.aim.zones){
          ring(v.x,v.z,v.r,0xff571c,.71);
          ring(v.x,v.z,v.r*(.327+.66*e.aim.t/e.aim.span),amber,.641);
        }
        if(e.tether>0)cable(e,b,1.817,0xff8b23,.991,.29);
        if(e.shift>0){
          const radius=FrostGunnery.wave(e);
          if(radius>0){
            ring(e.x,e.z,radius,0xffc460,.78,.463);
            ring(e.x,e.z,radius+.69,0xff7436,.58,.421);
          }
        }
      }
      for(const p of r.storms){
        ring(p.x,p.z,p.r,0xfae7ff,.96);
        ring(p.x,p.z,max(.08,p.r*p.t/p.span),0xbf79ff,.96);
      }
      const m=FrostHelm.mark(r);
      if(m&&m.type!=="fight"&&m.type!=="lock"){
        const target=m.type==="board"?r.map.guns[0]:m;
        const area=m.type==="ice"||m.type==="horn"?r.pulse:m.type==="escort"?6:FrostHelm.radius(r,m);
        ring(target.x,target.z,area,0x78edd4,.598+.168*sin(t*2.136),.24);
        ring(target.x,target.z,area*.928,0xfce9b5,.24,.21);
      }
      if(r.go)ring(r.go.x,r.go.z,1.46+.31*cos(3.7*t),0xbee9ff,.667,.291);
      if(r.pulsing)ring(b.x,b.z,r.pulse*min(1,1.37-2.79*r.pulsing),0x96f8ff,.86,.38);
      if(r.shield)ring(b.x,b.z,3.78+.166*sin(4*t),0x39ffbd,.76);
      for(let i=active;i<rings.length;i++)rings[i].visible=false;
      for(let i=ropeIndex;i<ropes.length;i++)ropes[i].obj.visible=false;
      if(t-fired>.043&&b.speed>2){
        const u=sin(b.angle),v=-cos(b.angle);
        for(const sign of [-1,1]){
          const xx=b.x+u*2+sign*v*.934,zz=b.z+v*2-sign*u*.934;
          burst({x:xx,y:height(xx,zz,t,k)+.058,z:zz},t,low?3:6,white,min(1.64,b.speed*.154),.186);
        }
        fired=t;
      }
      weather(b,t);
      particles.done(resolution);
      ui.visible=!clean;
      flash=max(0,flash-dt*2.718);
      return flash;
    }
    return {group,ui,event,update,get flash(){return flash;}};
  }
  return {create,ribbon,drops};
})();
