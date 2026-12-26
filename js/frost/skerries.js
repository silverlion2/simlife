"use strict";
// Breakwater scenery lies over the same circles used by the collision
// solver. Skirts stop at the soundings and grow inwards to dry rock.
Art.skerries=(()=>{
  const {T,Form,tile,lit,alloy,ice,tau,pi,random}=Art;
  const {min,max,abs,sin,cos}=Math;
  const wood=tile(0,0x72503c),timber=tile(0,0xa6744b),coal=alloy(0x2c2b37),gold=alloy(0xd38c35);
  const brick=tile(2,0x7d6656),edge=tile(4,0x736359),snow=tile(5,0xe5f3f7);
  const signs=[-1,1];
  const hues=[
    // deep water, sunlit shoals, fog, sun, sky light, rock fill, haze, waves, time of day
    [0x033257,0x00afa0,0xa4d9e0,0xffdfa3,0xddefff,0x8fa893,.0096,.83,1],
    [0x0b3846,0x40a78d,0x96b9bd,0xe5dda9,0xbdd7ec,0x687968,.0249,.68,1],
    [0x1b243e,0x5b7e85,0xc2764e,0xffac60,0xffccc0,0x91798b,.0136,1.08,0],
    [0x061631,0x228cae,0x2d6685,0x9febff,0xa2caff,0x887fa2,.0136,1.14,2],
    [0x111d33,0x23768b,0x567081,0x86d1ff,0xa9cfed,0x727999,.0166,1.66,1],
    [0x102e44,0x52a59d,0xc48e74,0xffab58,0xf4e9d4,0x948da7,.0099,.86,0],
    [0x051b30,0x13789c,0x204c69,0xaedfff,0xbad5ff,0x737192,.0134,1.29,2]
  ];
  const indigo=[0x020921,0x183353,0x497c8b,0xbbe8eb,0x0a213a,0x357b94,0x0c1835,0x7ddcd7,0x295b74];
  const tarn=[0x183044,0x375971,0x688692,0xc8e9f9,0x14243b,0xacc1ce,0x263252,0xd6eeec,0x708184];
  const copper=[0x2f2048,0xaf5551,0xdf7150,0xff9652,0x472736,0xffb16c,0x532f42,0xf4c379,0x704653];
  const pearl=[0x264665,0x6d8994,0xb9ccc5,0xffecb1,0x586674,0xe5d6b6,0x284a59,0xc3dacd,0x729e9e];
  const dusk=[0x122d57,0x778ba2,0xffac75,0xffb866,0x4a4352,0xf7c48d,0x423d50,0xfcab72,0x706778];
  const skies=[null,pearl,copper,indigo,tarn,dusk,indigo];
  function skybox(id){
    const sky=Art.fjord(skies[id]);
    const mesh=sky.children[0];
    const u=mesh.material.uniforms;
    u.eclipse={value:0};
    u.power={value:0};
    const shader=mesh.material.fragmentShader;
    mesh.material.fragmentShader="uniform float eclipse,power;\n"+shader.replace(
      "gl_FragColor=vec4(max(color,vec3(.0)),1.);",
      `float moon=length(v-(sun+vec3(.126*(1.-eclipse),.0,.0)));
        float black=1.-smoothstep(.042,.048,moon);
        float rim=exp(-218.*abs(a-.046));
        color=mix(color,vec3(.004,.011,.032),black*eclipse);
        color+=eclipse*eclipse*(rim+.19*exp(-23.*a))*vec3(1.,.698,.431);
        color+=power*vec3(.52,.77,1.);
        gl_FragColor=vec4(max(color,vec3(.0)),1.);`
    );
    // Force the old panorama behind the navigable water. Its bearings
    // still agree with the sky and its lower ridgeline reflects in the sea.
    sky.children[1].scale.set(2.69,1.758,2.69);
    return sky;
  }
  function atmosphere(scene,id){
    const sky=skybox(id),u=sky.children[0].material.uniforms;
    const [deep,shoal,fog,color,ambient,fill,haze,swell,mood]=hues[id];
    const sun=new T.DirectionalLight(color,2.36);
    const day=new T.HemisphereLight(ambient,fill,1.384);
    const rim=new T.DirectionalLight(mood===2?0xffab61:0x9ad9ff,1.29);
    const flare=new T.PointLight(0xff9a4a,13,7,1.69);
    rim.position.set(-4,2,-2);
    scene.add(day,rim,sun,flare,sky);
    scene.fog=new T.FogExp2(fog,haze);
    scene.background=scene.fog.color;
    sky.userData.advance(0,mood);
    const transition=["zenith","midair","horizon","light","under","fringe","shade","glacier","fogColor"]
      .map((key,i)=>[u[key].value,u[key].value.clone(),new T.Color(indigo[i])]);
    const fogDark=new T.Color(0x233957),light=new T.Color(0x89d4fc);
    const flash=new T.Color(0xffffff);
    const out={haze,deep,shoal,swell,sky,light:sun.color,sun:sky.userData.sun,flash:0,step};
    function step(t,x,z,veil=0,power=0){
      sky.position.set(x,0,z);
      sky.userData.advance(t,mood);
      flare.position.set(x,2.4,z+1.7);
      const sunHeight=mood===2?.246:mood===1?.314:.161;
      u.sun.value.set(id===5?-.591:.407,sunHeight,-1).normalize();
      u.power.value=power;
      if(id===0){
        u.eclipse.value=veil;
        u.night.value=veil;
        for(const [dest,from,to] of transition)dest.copy(from).lerp(to,veil);
      }
      sun.position.copy(u.sun.value).multiplyScalar(10);
      sun.position.y=5.79;
      sun.color.set(color).lerp(light,veil).lerp(flash,power*.46);
      sun.intensity=(id===4?1.32:2.29)+power*1.93-veil*.64;
      rim.intensity=(mood===2?1.42:.93)+power*.6;
      day.intensity=1.47+power*1.2;
      day.color.set(ambient).lerp(light,veil);
      scene.fog.color.set(fog).lerp(fogDark,veil).lerp(flash,power*.34);
      scene.fog.density=out.haze=haze+veil*.0061;
      out.swell=swell+veil*.37;
      out.flash=power;
      return out;
    }
    return step(0,0,0);
  }
  function icicle(f,r,x,y,z,w,h){
    const count=7,spin=tau*r(),lean=w*(r()-.5);
    const base=[],tips=[];
    for(let i=0;i<count;i++){
      const a=spin+tau*i/count,s=w*(.72+r()*.28);
      base.push([x+sin(a)*s,y-h*.19,z+cos(a)*s]);
      tips.push([x+sin(a)*s*.61+lean,y+h*(.67+.26*r()),z+cos(a)*s*.48]);
    }
    for(let i=0;i<count;i++){
      const j=(i+1)%count;
      f.face(ice(i%2?0x69b0d2:0x76eaf5),[base[i],base[j],tips[j],tips[i]],undefined,[.42,.43,.96,1]);
      f.face(snow,[tips[i],tips[j],[x+lean,y+h,z]]);
      if(r()<.6){
        const p=tips[i],q=tips[j];
        for(let k=0;k<3;k++){
          const a=k*.17;
          f.tip(ice(0xb1e9ff),p[0]+(q[0]-p[0])*a,p[1]-.307,p[2]+(q[2]-p[2])*a,.068*w,.293+r()*.93,.111*w,pi);
        }
      }
    }
  }
  function kiln(f,r,x,h,z,k){
    const band=alloy(0x7d4f3d);
    for(const s of signs){
      const cx=x+s*k*1.38,cz=z-.526*k*s;
      const height=(s===1?5.3:3.7)*k;
      f.turn(brick,cx,h,cz,[[-1.1,1.16*k],[.89*k,1.368*k],[2.19*k,1.1*k],[height,.62*k],[height+.18,.68*k]],1,10);
      for(let i=0;i<4;i++)f.hoop(band,cx,h+height*(.1+.298*i),cz,(1.429-.198*i)*k,.116,pi/2,0,0,12);
      f.rod(coal,cx,h+height+.14,cz,1.576*k,.27,1.576*k);
      f.rod(lit(0xff7b18),cx,h+height+.282,cz,1.27*k,.05,1.27*k);
      f.glow(cx,h+height+.8,cz,0xff5115,6*k,.74);
      for(let j=0;j<5;j++){
        const a=j*tau/5;
        f.box(coal,cx+sin(a)*1.16*k,h+.904*k,cz+cos(a)*1.16*k,.676,1.757*k,.523,0,a);
        f.light(0xff6c26,cx+sin(a)*1.41*k,h+.884*k,cz+cos(a)*1.41*k,.371,1.206*k,.127,0,a);
      }
    }
    for(let i=0;i<3;i++)
      f.beam(i===2?wood:gold,[x-1.7*k,h+(1.67+.56*i)*k,z+.376*k],
        [x+1.7*k,h+(1.67+.56*i)*k,z-.397*k],.172,.15,true);
  }
  function coast(p,id,low=false){
    const f=new Form(),r=random((id+11)*3763+p.i*71),R=p.r;
    const frozen=p.type==="glacier"||p.type==="ice";
    const flame=p.type==="basalt"||p.type==="kiln";
    const forest=p.type==="pine"||p.type==="beacon"||p.type==="town";
    const y=min(3.24,.24+R*.151);
    const phase=r()*tau,lash=a=>.44*sin(3*a+phase)+.29*cos(5*a+phase)+.27*sin(8*a-phase);
    const foot=tile(4,flame?0x47363b:frozen?0x355785:0x43454b);
    const cliff=frozen?ice(0x5eb4d9):tile(4,flame?0x69504c:0x736961);
    const top=frozen?snow:tile(forest?5:4,forest?0x74835f:flame?0x684e46:0x787d7b);
    const n=38;
    let prev;
    const points=Array.from({length:n},(_,i)=>tau*(i+r()*.43)/n);
    for(const [h,rad,k] of [[-1.56,1,0],[.09,.981,.042],[y*.57,.92,.097],[y,.843,.082],[y,.616,0]]){
      const band=points.map(a=>{
        const rr=R*(rad-r()*k+k*.81*lash(a));
        return [rr*sin(a),h+(r()-.5+.58*lash(a))*k*R,rr*cos(a)];
      });
      if(prev)for(let i=0;i<n;i++){
        const j=(i+1)%n;
        f.face(rad<.7?top:h<.15?foot:cliff,[prev[i],prev[j],band[j],band[i]],undefined,
          [h<.15?.41:.72,h<.15?.48:.79,.97,1]);
      }
      prev=band;
    }
    for(let i=0;i<n;i++)f.face(top,[prev[i],prev[(i+1)%n],[0,y,0]]);
    const zone=frozen?2:flame?1:0;
    for(let i=0;i<(low?17:32);i++){
      const a=r()*tau,s=r(),d=(.67+.204*s)*R;
      const w=.31+R*(.043+.17*r());
      const x=sin(a)*d,z=cos(a)*d;
      const h=y*(1.66-1.017*s)*(.53+.57*r());
      if(frozen&&i%4===0)icicle(f,r,x,-.21,z,w*.42,h*1.23);
      else Art.switchback.rock(f,r,zone,x,-.62,z,h+.77,w,true);
    }
    if(p.type==="beacon"||p.type==="town"){
      const stand=new Form();
      Art.aurora.lighthouse(stand,0,0,1.23+R*.059,true);
      const tower=stand.bake();
      tower.position.set(p.type==="town"?-.17*R:0,y-.18,0);
      f.group.add(tower);
      if(p.type==="town"){
        for(const [u,v] of [[.29,.22],[.32,-.23],[-.304,-.432],[0,.411],[-.38,.315]]){
          const x=R*u,z=R*v;
          f.box(brick,x,y-.5,z,3.34,1.287,2.69);
          Art.switchback.cottage(f,r,x,y-.803,z,0,true);
        }
        for(let i=0;i<17;i++){
          f.box(timber,R*.791,.77,(i-8)*.584,2.91,.155,.55);
          if(i%3===0)for(const s of signs)f.rod(wood,R*.791+1.299*s,.15,(i-8)*.584,.269,2.35,.269);
        }
      }
    }else if(p.type==="kiln")kiln(f,r,0,y,0,min(2.22,.15*R));
    else if(frozen){
      for(let j=0;j<12;j++){
        const a=tau*j/12,s=.16+.38*r();
        icicle(f,r,s*R*sin(a),y-1,s*R*cos(a),R*(.13+.186*r()),R*(.31+.92*r()));
      }
    }else{
      const k=p.type==="reef"?.22:p.type==="pine"?.51:1.14;
      for(let i=0;i<15;i++){
        const a=tau*i/15,d=r()*.541*R;
        const h=k*(.492+r()*.748)*R*(1.12-d/R);
        Art.switchback.rock(f,r,zone,sin(a)*d,y-.31,cos(a)*d,h,R*(.239+.29*r()),false);
      }
    }
    if(forest){
      const count=p.type==="pine"?47:15;
      for(let i=0;i<count;i++){
        const a=tau*i/count+r()*.17,d=R*(.35+r()*.332);
        const h=min(9.16,1.33+R*(.112+r()*.263)+.72*lash(a));
        const x=sin(a)*d,z=cos(a)*d;
        if(p.type==="town"&&(x>.57*R||abs(x)<.28*R))continue;
        Art.switchback.fir(f,r,x,y-.46,z,h,false,low&&i%3!==0);
        // Lower boughs keep their volume against a backlit horizon.
        if(i%3===0)for(let j=0;j<3;j++){
          const k=1-j*.194;
          f.tip(tile(5,j===2?0x33523c:0x234938),x,y+h*(.244+.154*j),z,h*.351*k,h*.48,h*.393*k,.074,a,.051);
        }
      }
    }
    const group=f.bake();
    group.position.set(p.x,0,p.z);
    group.userData.sounding=p;
    return group;
  }
  // Per-fragment sight line from the eye to the quarterdeck. Cut only
  // stone or leaves between them. Keep the waterline, the edges of the
  // island and its full reflection, even if the eye is inside a cliff.
  function overlook(group){
    const focus={value:new T.Vector3()},library=new Map();
    group.traverse(o=>{
      if(!o.isMesh||!o.material||o.material.isShaderMaterial)return;
      const base=o.material;
      if(library.has(base)){o.material=library.get(base);return;}
      const m=o.material=base.clone();
      library.set(base,m);
      m.userData.sharedMap=true;
      m.customProgramCacheKey=()=>"overlook1"+base.customProgramCacheKey();
      m.onBeforeCompile=(shader,gl)=>{
        base.onBeforeCompile.call(base,shader,gl);
        shader.uniforms.mastFocus=focus;
        shader.vertexShader="varying vec3 fromShore;\n"+shader.vertexShader.replace(
          "#include <project_vertex>",
          "#include <project_vertex>\nfromShore=(modelMatrix*vec4(transformed,1.)).xyz;"
        );
        shader.fragmentShader="varying vec3 fromShore;uniform vec3 mastFocus;\n"+shader.fragmentShader.replace(
          "#include <clipping_planes_fragment>",
          `#include <clipping_planes_fragment>
           vec3 toDeck=mastFocus-cameraPosition;
           vec3 along=fromShore-cameraPosition;
           float ratio=dot(along,toDeck)/max(.01,dot(toDeck,toDeck));
           if(cameraPosition.y>.0&&ratio<1.12&&fromShore.y>.22){
             float d=length(along-ratio*toDeck)/max(.175,ratio);
             float shade=smoothstep(3.41,6.87,d);
             shade=max(shade,smoothstep(.939,1.04,ratio));
             float a=fract(dot(floor(gl_FragCoord.xy),vec2(.7548,.5698)));
             if(a>shade)discard;
           }`
        );
      };
    });
    return b=>focus.value.set(b.x,2.71,b.z);
  }
  function land(scene,map,low){
    const group=new T.Group();
    scene.add(group);
    const sets=map.rocks.map(p=>coast(p,map.id,low));
    group.add(...sets);
    const flow=map.crossings.map((iceberg,i)=>{
      const f=new Form(),rng=random(i*733+6087);
      for(let j=0;j<9;j++){
        const a=tau*j/9,d=iceberg.r*rng()*.618;
        icicle(f,rng,d*sin(a),-.32,d*cos(a),iceberg.r*(.24+.37*rng()),iceberg.r*(.54+.76*rng()));
      }
      const m=f.bake();
      group.add(m);
      return m;
    });
    const focus=overlook(group);
    return (t,b,eye,k)=>{
      focus(b);
      for(const obj of sets){
        const p=obj.userData.sounding;
        const d=FrostLeadline.distance(p,b);
        obj.visible=d<p.r+(low?100:153);
      }
      flow.forEach((m,i)=>{
        const p=map.crossings[i];
        m.visible=!p.gone;
        m.rotation.y=i+t*.089;
        m.rotation.z=.083*sin(t*1.31+i);
        m.position.set(p.x,Art.bluewater.height(p.x,p.z,t,k),p.z);
      });
    };
  }
  return {atmosphere,skybox,icicle,coast,land,indigo,hues};
})();
