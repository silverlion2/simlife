"use strict";
// Each panel of the actual shipyard model is marked before Form.bake.
// Keeping the welt, seam, pennant and crest in the same wind field
// prevents loose ornaments hovering in front of a moving square sail.
Art.crosswind=(()=>{
  const {T,tau,pi,Form,tile,lit,alloy}=Art;
  const {sin,cos,min,max}=Math;
  const brass=alloy(0xffcc71),gold=alloy(0xc28135),dark=alloy(0x202636),silver=alloy(0xf5f4ec),
    steel=alloy(0x566782),coal=tile(0,0x382321),teal=alloy(0x1b635f);
  const marine=lit(0xb3fff3),ember=lit(0xff963c);
  const sides=[-1,1];
  const lamps=[0,0xffac61,0x61eeed,0xc4adff,0xffefba];
  const names=["朴素","琥珀","薄荷","幽紫","月白"];
  const thresholds=[0,7,21,42,63];
  function colors(s){
    const q=s?.pilot;
    if(!q)return {};
    const total=FrostSeaway.tally(q);
    return {proa:q.proa,lamp:thresholds.reduce((a,v,i)=>total>=v?i:a,0)};
  }
  function lantern(f,L,W,i,rank){
    const dh=rank===1?0:.273;
    const glow=lit(lamps[i]);
    for(const sign of sides){
      const x=W*.699*sign,z=-L*.956;
      f.glow(x,2.573+dh,z,lamps[i],1.242,.68);
      f.rod(gold,x,1.83+dh,z,.095,1,.095);
      f.rod(dark,x,2.293+dh,z,.366,.12,.366);
      f.rod(glow,x,2.573+dh,z,.289,.47,.289);
      for(let j=0;j<5;j++)f.beam(brass,[x+.158*sin(j*tau/5),2.338+dh,z+.158*cos(j*tau/5)],
        [x+.143*sin(j*tau/5),2.81+dh,z+.143*cos(j*tau/5)],.036);
      f.tip(gold,x,2.861+dh,z,.454,.278,.454);
      f.orb(brass,x,2.993+dh,z,.082,.168,.082);
      if(i>=3)f.hoop(brass,x,2.59+dh,z,.296,.025,0,0,0,15);
      if(i===4)f.hoop(glow,x,2.601+dh,z,.24,.017,0,.14,0,12);
    }
  }
  function figure(f,i,L){
    // A carved cutwater rests below the forestay, in front of the stem.
    const z=L+.41;
    for(const s of sides){
      f.sweep(gold,[[s*.246,1.376,L-.44,.105],[s*.192,.791,L-.168,.087],[s*.094,.578,L+.072,.093],
        [s*.069,.86,z-.05,.075],[s*.05,1.276,z+.181,.064]],6);
      for(let j=0;j<4;j++)f.beam(brass,[s*.112,1.098-j*.084,z-.15],[s*(.351+j*.154),1.21-j*.1,L-.472-j*.218],.069,.022);
    }
    f.orb(teal,0,1.127,z,.499,.624,.645);
    if(i===1){
      f.sweep(silver,[[0,.82,z-.3,.16],[0,1.17,z,.233],[0,1.46,z+.046,.131],[0,1.632,z+.096,.136]],9);
      f.orb(silver,0,1.642,z+.219,.327,.363,.501,.14);
      f.orb(silver,0,1.535,z+.421,.184,.19,.314,.481);
      f.orb(dark,0,1.477,z+.572,.137,.108,.106);
      for(const s of sides){
        f.orb(dark,s*.127,1.658,z+.328,.061,.049,.095);
        f.orb(marine,s*.151,1.672,z+.348,.021,.018,.034);
        f.rock(steel,s*.195,1.741,z+.133,.254,.113,.136,.14,0,s*.63);
        f.sweep(brass,[[s*.093,1.743,z+.116,.041],[s*.255,1.991,z+.041,.056],
          [s*.48,2.053,z-.171,.039],[s*.631,2.23,z-.491,.019],[s*.677,2.467,z-.543,.004]],7);
        for(let j=0;j<3;j++){
          const x=s*(.222+j*.152),y=1.948+.11*j,o=z+.096-.199*j;
          f.sweep(silver,[[x,y,o,.031],[x+s*.137,y+.095,o+.023,.025],
            [x+s*.162,y+.316,o-.052,.005]],6);
        }
      }
    }else if(i===2){
      f.rod(steel,0,1.348,z+.111,.481,.519,.41);
      f.hoop(gold,0,1.522,z+.245,.349,.064);
      f.rock(ember,0,1.506,z+.265,.427,.49,.362,0,.35,.31);
      f.box(dark,0,1.782,z+.17,.626,.164,.561);
      f.box(brass,0,1.873,z+.17,.714,.048,.606);
      for(const s of sides){
        f.tip(steel,s*.588,1.784,z+.166,.276,.587,.512,0,0,-s*1.49);
        for(let j=0;j<4;j++){
          const h=j*.147;
          f.rock(j%2?gold:alloy(0xcc4026),s*(.349+h),1.393+h*.9,z-.132,.146,.19,.991,.42+h,-s*.18);
        }
      }
    }else{
      f.sweep(silver,[[0,.796,z-.31,.07],[0,1.074,z-.108,.211],[0,1.318,z+.11,.248],[0,1.509,z+.319,.148],
        [0,1.591,z+.527,.026]],10);
      f.orb(marine,0,1.566,z+.127,.193,.286,.479);
      f.hoop(brass,0,1.471,z+.094,.41,.046);
      for(const s of sides){
        f.sweep(teal,[[s*.102,1.158,z+.111,.114],[s*.385,1.471,z-.054,.133],[s*.628,1.517,z-.143,.076],
          [s*.741,1.365,z-.14,.019]],8);
        f.sweep(silver,[[s*.704,1.377,z-.157,.023],[s*.535,1.391,z-.065,.064],[s*.292,1.334,z+.076,.073],
          [s*.112,1.177,z+.183,.074]],8);
        for(let j=0;j<5;j++)f.orb(j%2?gold:marine,s*(.134+.094*j),1.202+.06*j,z+.132-.03*j,.042,.059,.041);
      }
    }
  }
  const deformation=`
    attribute vec4 setSail;
    uniform vec4 airstream;
    vec3 bellying(vec3 p){
      float t=airstream.x,wind=airstream.y,speed=airstream.z,storm=airstream.w;
      float gust=.51+.22*speed+.37*storm;
      float u=setSail.x;
      if(u>0.0){
        float f=1.7*t-p.x*.69+dot(p.yz,vec2(-1.74,.86));
        float pulse=.29*speed-.176+.116*cos(wind)+gust*(.068*sin(f)+.032*cos(3.81*f+3.4*p.y));
        p.xz+=pulse*setSail.yz*u;
        p.y+=gust*u*.032*sin(f*2.7+p.x);
      } else if(u<0.0){
        float k=-u;
        float angle=wind+.117*sin(t*3.27+setSail.z)+.29*sin(k*8.72-t*8.16);
        float flap=sin(t*9.74-k*9.39);
        p.x=k*1.612*sin(angle);
        p.z=setSail.z+k*1.612*cos(angle);
        p.y+=k*(.125*flap+.174*(speed-1.));
      }
      return p;
    }
  `;
  function rig(){
    const ranges=new Map(),airstream={value:new T.Vector4(0,1,0,.4)};
    function canvas(f,type,z,y,h,angle){
      const snapshot=new Map();
      for(const [mat,b] of f.parts)snapshot.set(mat,b.p.length);
      return ()=>{
        for(const [mat,b] of f.parts){
          const start=snapshot.get(mat)||0,end=b.p.length;
          if(end===start)continue;
          if(!ranges.has(mat))ranges.set(mat,[]);
          ranges.get(mat).push({type,z,y,h,angle,start,end});
        }
      };
    }
    function hoist(ship){
      for(const mesh of ship.children){
        const original=mesh.material,list=ranges.get(original);
        if(!list?.length)continue;
        const g=mesh.geometry,verts=g.attributes.position.array;
        const data=new Float32Array(verts.length*4/3);
        for(const {type,z,y,h,angle,start,end} of list){
          for(let i=start;i<end;i+=3){
            const a=i/3*4;
            if(type==="pennant"){
              data[a]=-max(0,verts[i]/1.36);
              data[a+2]=z;
            }else{
              const k=max(0,min(1,(verts[i+1]-y)/h));
              if(type==="jib"){
                data[a]=min(1,Math.abs(verts[i])/.281)*sin(pi*(k*.84+.093));
                data[a+1]=1;
              }else{
                data[a]=sin(pi*k);
                data[a+1]=sin(angle);
                data[a+2]=cos(angle);
              }
            }
          }
        }
        g.setAttribute("setSail",new T.BufferAttribute(data,4));
        const mat=mesh.material=original.clone();
        mat.userData.sharedMap=true;
        mat.customProgramCacheKey=()=>"crosswind1"+original.customProgramCacheKey();
        mat.onBeforeCompile=(shader,renderer)=>{
          original.onBeforeCompile.call(original,shader,renderer);
          shader.uniforms.airstream=airstream;
          shader.vertexShader=deformation+shader.vertexShader.replace("#include <begin_vertex>",
            "#include <begin_vertex>\n transformed=bellying(transformed);");
        };
      }
      ranges.clear();
      ship.userData.wind=(t,relative,speed,storm)=>airstream.value.set(t,relative,min(1.7,speed/8),storm);
    }
    return {canvas,hoist};
  }
  return {colors,figure,lantern,rig,thresholds,lamps,names};
})();
