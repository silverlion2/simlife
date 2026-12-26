"use strict";
// The unbroken strip shows the locked route even while the moth is
// winding up. The outer circle is exactly the unanswered blast radius.
Art.reverseFire=(()=>{
  const {T,Form,pi,lit,alloy}=Art;
  const {max,min,sin,cos,hypot}=Math;
  const gold=alloy(0xe8a95b),red=lit(0xff4d18),dark=alloy(0x502b30),hot=lit(0xffef9d);
  function wing(side){
    const f=new Form();
    const pin=(x,y,z)=>[side*x,y,z];
    const loops=[
      [[0,.023,.017],[.099,.068,.176],[.346,.122,.282],[.552,.143,.256],[.482,.112,.046],[.32,.082,-.048],[.064,.02,-.019]],
      [[0,.01,-.012],[.286,.078,-.082],[.345,.063,-.264],[.267,.042,-.361],[.238,.022,-.237],[.027,.011,-.111]]
    ];
    for(const [id,loop]of loops.entries()){
      const ring=loop.map(p=>pin(...p));
      const center=id?pin(.211,.057,-.153):pin(.297,.093,.104);
      for(let i=0;i<ring.length;i++){
        const a=ring[i],b=ring[(i+1)%ring.length];
        f.face(i%2?red:dark,[a,b,center]);
        f.face(i%2?red:dark,[b,a,center]);
        f.beam(gold,a,b,.019);
        if(i%2===0)f.beam(gold,center,b,.011);
      }
      f.rock(hot,...center,.082,.063,.139,-.13,id?.5*side:-.839*side);
    }
    return f.bake();
  }
  function moth(){
    const f=new Form();
    for(let i=0;i<6;i++){
      const r=.147-.013*i;
      f.orb(i%2?red:gold,0,.009,.123-.068*i,r,r,.103);
    }
    f.orb(hot,0,.026,.201,.184,.167,.178);
    for(const d of [-1,1]){
      f.rock(red,d*.041,.052,.244,.061,.055,.022);
      f.sweep(gold,[[0,.04,.204,.013],[d*.046,.109,.282,.011],[d*.186,.143,.339,.007]]);
    }
    f.glow(0,0,0,0xff641d,2.716,.783);
    f.glow(0,0,.08,0xffd978,1.381,.823);
    const u=f.bake(),l=wing(1),r=wing(-1);
    u.add(l,r);
    return {u,l,r};
  }
  function marks(){
    const data={travel:{value:0},phase:{value:0},span:{value:6},safe:{value:0}};
    const make=round=>{
      const m=new T.ShaderMaterial({
        defines:round?{DISC:1}:{},
        uniforms:data,transparent:true,depthWrite:false,
        vertexShader:`
          varying vec2 st;
          void main(){
            st=uv;
            gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
          }
        `,
        fragmentShader:`
          varying vec2 st;
          uniform float travel,phase,span,safe;
          void main(){
            vec3 red=vec3(.914,.047,.021);
            vec3 gold=vec3(1.3,.69,.236);
            float glow=phase;
            float alpha;
            #ifdef DISC
              vec2 q=st*2.-1.;
              float r=length(q);
              if(r>1.)discard;
              float a=atan(q.x,q.y);
              float blur=max(fwidth(r),.012);
              float rim=smoothstep(.945-blur,.96,r);
              float fill=1.-smoothstep(.015,.023+blur,abs(.25+phase*.705-r));
              float mark=step(.79,cos(8.*a))*smoothstep(.812,.889,r);
              float flash=pow(max(.0,phase-.86)*7.,2.);
              glow=.45*rim+.674*fill+.487*flash+.132*mark;
              alpha=.19+.56*rim+.57*fill+.39*mark+.13*phase+.11*flash;
            #else
              float x=abs(st.x-.5)*2.;
              float d=1.-st.y;
              float a=fract(d*span*1.03-.51*phase);
              float arrow=1.-smoothstep(.084,.089+fwidth(a),abs(a+x*.337-.739));
              float rail=smoothstep(.91,.963,x);
              glow=.721*arrow+.473*rail+.084*phase;
              alpha=(.217+.536*arrow+.611*rail+phase*.073)*smoothstep(-.06,.003,d-travel);
            #endif
            vec3 color=mix(red,gold,min(1.,glow));
            color=mix(color,vec3(.124,.87,.531),safe);
            gl_FragColor=vec4(color,min(.977,alpha));
            #include <colorspace_fragment>
          }
        `
      });
      const mesh=new T.Mesh(new T.PlaneGeometry(),m);
      mesh.rotation.order="YXZ";
      mesh.rotation.x=-pi/2;
      mesh.renderOrder=3;
      return mesh;
    };
    return {data,disk:make(true),line:make(false)};
  }
  const height=f=>1.022+1.687*(1-f)**2+.224*sin(f*pi);
  function create(){
    const node=new T.Group();
    const {data,disk,line}=marks();
    const {u,l,r}=moth();
    const trail=[];
    for(let i=0;i<6;i++){
      const o=Art.halo(i<2?0xffdf75:0xff7142,.934-i*.094,.47-i*.052);
      node.add(o);
      trail.push(o);
    }
    node.add(disk,line,u);node.visible=false;node.name="逆火";
    function update(f,t,calm){
      node.visible=!!f;
      if(!f)return;
      const travel=f.fraction,d=f.origin,p=f.land;
      const len=hypot(p.x-d.x,p.z-d.z);
      data.phase.value=min(1,f.age/(f.delay+f.duration));
      data.span.value=len;data.travel.value=travel;
      disk.position.set(p.x,.119,p.z);
      disk.scale.setScalar(f.r*2);
      line.rotation.y=f.angle;
      line.scale.set(.683,len,1);
      line.position.set((p.x+d.x)*.5,.097,(p.z+d.z)*.5);
      const det=calm?0:sin(t*27.634+.23*sin(t*15.973));
      u.scale.setScalar(min(1.19,.47+f.age*2));
      u.position.set(f.x,height(travel),f.z);
      u.rotation.y=f.angle;
      u.rotation.x=(3.374*(1-travel)-.224*pi*cos(travel*pi))/len;
      l.rotation.z=.268+det*.779;
      r.rotation.z=-l.rotation.z;
      for(let i=0;i<trail.length;i++){
        const s=travel-.033*(i+1);
        const o=trail[i];
        o.visible=!calm&&s>0;
        if(o.visible)o.position.set(d.x+(p.x-d.x)*s,height(s),d.z+(p.z-d.z)*s);
      }
    }
    return {node,update,disk,line,moth:u};
  }
  return {create,height,moth};
})();
