"use strict";
// A spun wire between a swinging lantern and the current weapon hand.
// The authoritative sweep lives in lampline. These visual knots have
// inertia and slack, with the transverse excursion kept inside that sweep.
Art.lampcord=(()=>{
  const {T,pi,tau}=Art;
  const {exp,max,min,sqrt,abs,cos,sin}=Math;
  const count=24;
  const V=()=>new T.Vector3();
  const matrix=()=>Array.from({length:count+1},V);
  const clamp=(x,a,b)=>min(b,max(a,x));
  function string(){
    const nodes=matrix(),old=matrix(),display=matrix(),axis=V(),shift=V(),start=V(),end=V();
    const a=V(),b=V(),ground=V();
    let primed=false,buffer=0;
    const rate=1/120;
    function reset(){
      primed=false;buffer=0;
    }
    function pin(p,q){
      nodes[0].copy(p);
      nodes[count].copy(q);
    }
    function advance(length,dt,now,sign){
      const rest=(length+.039+.021*length)/count;
      const drag=exp(-dt*5.931);
      for(let i=1;i<count;i++){
        const p=nodes[i],last=old[i];
        shift.subVectors(p,last).multiplyScalar(drag).clampLength(0,.122);
        last.copy(p);p.add(shift);
        p.y-=dt*dt*8.614;
        p.x+=dt*dt*sin(now*4.713+i*.12)*1.424;
      }
      // Alternating passes prevent a stiff drift towards either hand.
      for(let k=0;k<8;k++){
        const side=(k+sign)&1;
        for(let j=0;j<count;j++){
          const i=side?count-1-j:j;
          const left=nodes[i],right=nodes[i+1];
          shift.subVectors(right,left);
          const n=shift.length();
          if(n<=1e-6)continue;
          shift.multiplyScalar((n-rest)/n*(i===0||i===count-1?.982:.494));
          if(i>0)left.add(shift);
          if(i<count-1)right.sub(shift);
        }
      }
      for(let i=1;i<count;i++){
        const p=nodes[i],t=i/count;
        const s=sin(t*pi);
        ground.lerpVectors(a,b,t);
        shift.subVectors(p,ground);
        const radius=.162*s;
        const stretch=sqrt(shift.x**2+shift.z**2);
        if(stretch>radius){
          p.x=ground.x+shift.x*radius/stretch;
          p.z=ground.z+shift.z*radius/stretch;
        }
        p.y=clamp(p.y,max(.179,ground.y-.2-.76*s),ground.y+.135+.181*s);
      }
    }
    function step(from,to,time,dt){
      let elapsed=clamp(dt||0,0,.1);
      if(!primed||dt>.193||start.distanceToSquared(from)>4||end.distanceToSquared(to)>12.25){
        primed=true;elapsed=0;buffer=0;
        const slack=min(.483,from.distanceTo(to)*.05);
        for(let i=0;i<=count;i++){
          const t=i/count,p=nodes[i];
          p.lerpVectors(from,to,t);
          p.y=max(.179,p.y-4*slack*t*(1-t));
          old[i].copy(p);
        }
      }
      buffer+=elapsed;
      const n=Math.floor(buffer/rate+1e-7);
      buffer-=n*rate;
      for(let k=0;k<n;k++){
        a.lerpVectors(start,from,(k+1)/n);b.lerpVectors(end,to,(k+1)/n);
        pin(a,b);
        advance(axis.subVectors(a,b).length(),rate,time-(n-1-k)*rate,k);
      }
      if(n||elapsed===0){start.copy(from);end.copy(to);}
      // 144/165/240 Hz renders may fall between the 120 Hz fixed steps.
      // Display the affine shift now but do not feed it into knot velocity.
      a.subVectors(from,start);
      b.subVectors(to,end);
      for(let i=1;i<count;i++){
        const s=i/count;
        display[i].copy(nodes[i]).addScaledVector(a,1-s).addScaledVector(b,s);
      }
      display[0].copy(from);
      display[count].copy(to);
      return display;
    }
    return {nodes:display,step,reset};
  }
  // Two strands of chased metal surround a translucent hot core. The
  // specular bands move along arc length, so running does not stretch them.
  function weave(){
    const physics=string();
    const sides=12,rows=count*3;
    const n=(rows+1)*(sides+1);
    const geom=new T.BufferGeometry();
    const position=new T.BufferAttribute(new Float32Array(n*3),3).setUsage(T.DynamicDrawUsage);
    const normal=new T.BufferAttribute(new Float32Array(n*3),3).setUsage(T.DynamicDrawUsage);
    const map=new T.BufferAttribute(new Float32Array(n*2),2).setUsage(T.DynamicDrawUsage);
    const parts=[];
    for(let j=0;j<rows;j++)for(let i=0;i<sides;i++){
      const a=j*(sides+1)+i,b=a+sides+1;
      parts.push(a,a+1,b,b,a+1,b+1);
    }
    geom.setAttribute("position",position);
    geom.setAttribute("normal",normal);
    geom.setAttribute("uv",map);
    geom.setIndex(parts);
    const uniforms={thread:{value:new T.Color(0xffcf6f)},clock:{value:0},heat:{value:0},opacity:{value:1}};
    const shader=new T.ShaderMaterial({
      uniforms,side:T.DoubleSide,transparent:true,depthWrite:false,
      vertexShader:`
        varying vec3 direction;
        varying vec2 v;
        void main(){
          direction=normalMatrix*normal;
          v=uv;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }
      `,
      fragmentShader:`
        varying vec3 direction;
        varying vec2 v;
        uniform vec3 thread;
        uniform float clock,heat,opacity;
        void main(){
          vec3 n=normalize(direction);
          float center=abs(n.z);
          float shine=max(.0,dot(n,vec3(-.4,.517,.754)));
          float etch=sin(12.56637*v.y-41.*v.x+clock*1.1);
          float brass=smoothstep(.36,.82,etch);
          float pulse=fract(v.x*.268-clock*.824);
          float peak=pow(max(0.,1.-abs(pulse-.732)*7.),2.);
          vec3 core=(thread*1.71+.084)*(.71+.32*center);
          vec3 gild=vec3(1.18,.712,.282)*(.5+shine*.72);
          vec3 c=mix(core,gild,brass*.76)+vec3(.931,.823,.671)*(pow(shine,13.)+.374*center);
          c+=thread*(1.3*heat+peak*2.31)+vec3(.527,.355,.18)*peak;
          gl_FragColor=vec4(c,opacity);
          #include <colorspace_fragment>
        }
      `});
    const mesh=new T.Mesh(geom,shader);
    mesh.name="braided-light";
    mesh.renderOrder=4;
    mesh.frustumCulled=false;
    const knots=Array.from({length:rows+1},V);
    const prev=V(),next=V(),x=V(),z=V(),tangent=V(),nrm=V();
    const up=new T.Vector3(0,1,0),side=new T.Vector3(0,0,1);
    function draw(from,to,time,dt,pigment,energy,opacity){
      uniforms.clock.value=time;
      uniforms.thread.value.set(pigment);
      uniforms.heat.value=energy;
      uniforms.opacity.value=opacity;
      const points=physics.step(from,to,time,dt);
      for(let j=0;j<rows;j++){
        const id=Math.floor(j/3),s=(j%3)/3;
        const a=points[id],b=points[id+1];
        prev.subVectors(b,points[max(0,id-1)]).multiplyScalar(.5);
        next.subVectors(points[min(count,id+2)],a).multiplyScalar(.5);
        const q=s*s*(3-2*s);
        knots[j].lerpVectors(a,b,q).addScaledVector(prev,s*(1-s)**2).addScaledVector(next,-s*s*(1-s));
      }
      knots[rows].copy(points[count]);
      let length=0;
      const w=.0387+energy*.0187;
      for(let j=0;j<=rows;j++){
        if(j)length+=knots[j].distanceTo(knots[j-1]);
        tangent.subVectors(knots[min(rows,j+1)],knots[max(0,j-1)]);
        if(tangent.lengthSq()<1e-8)tangent.set(0,-1,0);
        tangent.normalize();
        // Parallel transport the moving frame even through an upright
        // segment. The last few centimetres can point straight down.
        if(!j||abs(x.dot(tangent))>.9987)x.crossVectors(tangent,abs(tangent.y)>.918?side:up).normalize();
        z.crossVectors(tangent,x).normalize();
        x.crossVectors(z,tangent).normalize();
        for(let i=0;i<=sides;i++){
          const k=j*(sides+1)+i,t=i*tau/sides;
          const r=w*(1+.173*sin(2*t-length*41+time*1.1));
          nrm.copy(x).multiplyScalar(cos(t)).addScaledVector(z,sin(t));
          const p=knots[j];
          position.setXYZ(k,p.x+nrm.x*r,p.y+nrm.y*r,p.z+nrm.z*r);
          normal.setXYZ(k,nrm.x,nrm.y,nrm.z);
          map.setXY(k,length,i/sides);
        }
      }
      position.needsUpdate=normal.needsUpdate=map.needsUpdate=true;
    }
    return {mesh,draw,knots,reset:physics.reset};
  }
  return {weave,string,count};
})();
