"use strict";
// The captured brig. Deck, lines and gun ports share the helmsman's
// metre scale. The officer rig owns the five obstacles inside the rails.
Art.prizeDeck=(()=>{
  const {T,pi,tau,tile,lit,alloy,Form,random}=Art;
  const {min,max,sin,cos,hypot,abs}=Math;
  const signs=[-1,1],edge=FrostBoardPath.edge;
  const iron=alloy(0x334251),tarnish=alloy(0x387776),brass=alloy(0xbf8336),gold=alloy(0xfac570),
    edgeGold=alloy(0x99643a),cap=alloy(0x1d242f),oak=tile(0,0x966449),tar=tile(0,0x463524),
    indigo=tile(0,0x1f344c),lapis=tile(0,0x18376c),sunset=lit(0xffb545),shine=lit(0xffe7b0);
  const hemp=0xc39a69,cord=0x734c3b,steel=0x41495d;
  const span=7.542,length=10.794;
  function flooring(time){
    const geo=new T.PlaneGeometry(2*span,2*length);
    geo.rotateX(-pi/2);
    const m=new T.MeshPhongMaterial({map:Art.maps[13],shininess:53,specular:0xa7cfee});
    m.onBeforeCompile=s=>{
      s.uniforms.brine=time;
      s.uniforms.calk={value:Art.maps[0]};
      s.fragmentShader="uniform float brine;uniform sampler2D calk;\n"+s.fragmentShader
        .replace("#include <map_fragment>",`
        #include <map_fragment>
        vec2 p=(vMapUv-.5)*vec2(15.084,21.588);
        vec3 wood=diffuseColor.rgb;
        vec3 rag=texture2D(calk,vec2(.344,.044)+abs(fract(p*.212)-.5)*vec2(.633,.896)).rgb;
        vec3 fleck=texture2D(calk,vec2(.346,.051)+abs(fract(p*vec2(.55,.238))-.5)*vec2(.633,.884)).rgb;
        float shell=min(7.492-abs(p.x),10.738-abs(p.y));
        float damp=1.-smoothstep(.13,.237,.79*rag.g+.209*fleck.r+.037*shell);
        float lightness=dot(wood,vec3(.241,.688,.071));
        float bloom=smoothstep(.19,.45,lightness+.22*wood.g);
        float blue=smoothstep(.55,.85,wood.b/(wood.r+.021));
        float brass=bloom*min(1.,wood.r*2.263);
        float woodgrain=lightness*(.831-.36*damp)+rag.g*.047+fleck.r*.06;
        float relief=woodgrain+.19*brass+.028*blue;
        float trough=sin(p.y*.681+brine*.36+fleck.b*5.768);
        float flicker=.884+.06*sin(2.171*brine)+.05*cos(7.45*brine);
        float reflection=exp(-1.428*max(0.,7.412-abs(p.x))-1.31*abs(mod(p.y+4.173+fleck.b*.811,8.346)-4.173));
        float occlusion=mix(.548,1.,smoothstep(.12,1.083,shell));
        diffuseColor.rgb=mix(wood,vec3(lightness),.209-.185*brass)*vec3(.718,.768,.825);
        diffuseColor.rgb*=occlusion*(1.-damp*.359);
        totalEmissiveRadiance+=vec3(.126,.284,.323)*damp*(.218+.041*trough+fleck.g*.253);
        totalEmissiveRadiance+=vec3(.149,.092,.019)*brass;
        totalEmissiveRadiance+=vec3(.041,.082,.233)*blue;
        totalEmissiveRadiance+=vec3(.697,.236,.035)*flicker*reflection*(.73+.29*damp);
      `).replace("#include <normal_fragment_maps>",`
        #include <normal_fragment_maps>
        normal=normalize(normal+vec3(-dFdx(relief),-dFdy(relief),.0)*1.613);
      `).replace("#include <specularmap_fragment>",`
        #include <specularmap_fragment>
        specularStrength*=.069+.377*brass+.47*damp;
      `);
    };
    const mesh=new T.Mesh(geo,m);mesh.receiveShadow=true;
    return mesh;
  }
  function lamp(f,x,z,y=1.08){
    f.rod(iron,x,y+.093,z,.164,.398,.164);
    f.rod(brass,x,y+.21,z,.354,.09,.354);
    f.rod(sunset,x,y+.373,z,.253,.341,.253);
    for(let i=0;i<6;i++){
      const a=i*tau/6,dx=.141*sin(a),dz=.141*cos(a);
      f.box(gold,x+dx,y+.378,z+dz,.027,.39,.027,0,a);
      if(i%2===1)f.orb(shine,x+1.13*dx,y+.396,z+1.13*dz,.036,.119,.036);
    }
    f.tip(gold,x,y+.606,z,.439,.212,.439);
    f.orb(brass,x,y+.767,z,.086,.129,.086);
    f.glow(x,y+.424,z,0xff802d,2.236,.94);
    f.glow(x,y+.446,z,0xffbe43,.98,.737);
  }
  function line(f,color,p,q,sag,width,steps=12){
    const list=[];
    for(let i=0;i<=steps;i++){
      const t=i/steps;
      list.push([p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t-4*sag*t*(1-t),p[2]+(q[2]-p[2])*t,width]);
    }
    f.sweep(color,list,6);
  }
  function gallery(f){
    const outline=[
      [-7.52,-10.71],[-5.929,-11.81],[-2.091,-14.28],[0,-15.308],[2.091,-14.28],[5.929,-11.81],[7.52,-10.71],
      [7.763,-5.17],[7.846,1.94],[7.57,9.61],[7.346,10.88],[6.18,11.69],[3.19,12.24],[-3.19,12.24],
      [-6.18,11.69],[-7.346,10.88],[-7.57,9.61],[-7.846,1.94],[-7.763,-5.17]
    ];
    const layers=[[-4.71,.632,tar],[-2.374,.884,tarnish],[-2.154,.945,iron],[-1.269,1,indigo],
      [-1.16,1.03,edgeGold],[-1.028,1.03,brass],[-.383,1,lapis],[-.252,1.012,brass],[-.071,1,oak]];
    for(let i=0;i<outline.length;i++){
      const p=outline[i],q=outline[(i+1)%outline.length];
      const at=([x,z],j)=>[x*layers[j][1],layers[j][0],(1+.57*(layers[j][1]-1))*z];
      for(let j=1;j<layers.length;j++){
        f.face(layers[j][2],[at(p,j),at(q,j),at(q,j-1),at(p,j-1)],undefined,[1,.942,.519,.49]);
      }
      const p1=at(p,layers.length-1),q1=at(q,layers.length-1);
      f.face(oak,[q1,p1,[0,-.094,0]]);
      f.beam(brass,p1,q1,.096);
    }
    for(const s of signs){
      // Gun deck ports. Each cannon has its own lid, trunnion and flared muzzle.
      for(let j=0;j<7;j++){
        const z=(j-3)*2.711,x=(7.689-.194*(j-3)**2/9)*s;
        f.box(iron,x,-1.643,z,.482,1.154,1.144);
        f.box(0x12141e,x+s*.264,-1.633,z,.088,.876,.903);
        f.box(lapis,x+s*.538,-1.21,z,.16,1.024,1.197,0,0,1.146*s);
        for(let k=-1;k<=1;k+=2)
          f.box(brass,x+s*.624,-1.138,z+.437*k,.122,.975,.075,0,0,1.146*s);
        f.rod(iron,x+.551*s,-1.703,z,.446,1.03,.448,0,0,pi/2);
        f.rod(brass,x+.954*s,-1.703,z,.516,.157,.517,0,0,pi/2);
        f.rod(cap,x+1.082*s,-1.703,z,.304,.043,.304,0,0,pi/2);
        f.hoop(gold,x+1.097*s,-1.703,z,.193,.018,0,pi/2);
      }
      for(let i=0;i<9;i++){
        const x=s*(i+.5)*.653,z=11.738-.036*x*x;
        f.box(iron,x,-.76,z,.583,1.515,.823);
        f.box(sunset,x,-.883,z+.417,.371,.562,.067);
        f.box(brass,x,-.883,z+.46,.067,.594,.052);
        f.box(brass,x,-.883,z+.48,.451,.032,.063);
      }
    }
  }

  // The rail is less than a handspan inside the ship's trim; its inner
  // face coincides with the hero and anchor collision planes.
  function rail(f,s,side){
    const len=side?edge.z+.127:edge.x+.19,n=side?30:22;
    const post=(p,y,offset=.093)=>side?[s*(edge.x+offset),y,p]:[p,y,s*(edge.z+offset)];
    const bar=(paint,y,w,depth,off=.093,u=0,l=2*len+.064)=>{
      const [x,Y,z]=post(u,y,off);
      f.box(paint,x,Y,z,side?w:l,depth,side?l:w);
    };
    bar(tar,.12,.297,.293);
    bar(brass,.247,.181,.039);
    bar(indigo,.36,.126,.192);
    bar(oak,.523,.174,.071);
    bar(steel,.743,.083,.061);
    bar(oak,.967,.202,.176);
    bar(brass,1.061,.243,.028);
    bar(gold,.931,.034,.041,-.011);
    for(let i=0;i<=n;i++){
      const p=len*(i*2/n-1),[x,,z]=post(p,0);
      const large=i%3===0||i===n;
      f.box(large?iron:indigo,x,.573,z,large?.219:.109,1.209,large?.216:.112);
      f.box(brass,x,1.091,z,large?.276:.153,.093,large?.259:.16);
      const [u,,v]=post(p,.5,-.023);
      if(large){
        f.rod(brass,x,.255,z,.326,.124,.31);
        f.orb(gold,u,.591,v,.077,.114,.077);
        f.box(cap,x,1.16,z,.189,.076,.177);
      }else f.rod(edgeGold,x,.748,z,.154,.116,.156);
      if(i===n)break;
      const j=p+len/n;
      const [a,,b]=post(j,.32,.018);
      f.rod(brass,a,.339,b,.075,.119,.068);
      if(!side&&s===-1){
        const [v,h,w]=post(p,.732);
        f.beam(brass,[v,h,w],post(p+len/n,.945),.035);
      }
      if(side&&i%3===1){
        const [u,,v]=post(j,.78,.34);
        f.hoop(iron,u,.391,v,.181,.047,0,pi/2,0,10);
        f.box(brass,u,.713,v,.097,.646,.133);
      }
    }
    if(side)for(const z of [-8.297,0,8.297])lamp(f,s*(edge.x+.178),z,1.061);
  }
  function bow(f){
    f.box(oak,0,.027,-12.76,1.039,.316,4.304);
    for(const s of signs){
      for(const [u,z] of [[6.82,-10.93],[4.31,-12.514],[1.739,-14.215]]){
        line(f,hemp,[s*u,.231,z],[0,1.163,-18.17],.583,.047);
        f.rod(iron,s*u,.153,z,.307,.581,.298);
        f.hoop(gold,s*u,.317,z,.14,.025,pi/2);
      }
      for(let i=0;i<=6;i++){
        const x=.5+i*.79,z=-14.768+.615*x;
        f.box(indigo,s*x,-.021,z,.711,.14,.847,0,-s*.537);
        f.box(brass,s*x,.067,z,.066,.035,.824,0,-s*.537);
      }
      f.sweep(gold,[[s*.779,-.256,-14.338,.168],[s*.579,-.651,-15.673,.251],
        [s*.591,-.639,-16.039,.181],[s*.93,-.437,-16.279,.086]],9);
    }
    f.sweep(oak,[[0,.023,-11.142,.306],[0,.352,-14.72,.264],[0,1.651,-20.314,.141]],12);
    for(let i=0;i<9;i++){
      f.rod(i%3===0?brass:cord,0,.42+i*.149,-14.97-i*.641,.582-i*.028,.136,.575-i*.027,-1.343);
    }
    f.orb(gold,0,1.643,-20.306,.391,.371,.41);
  }
  function landing(f,g){
    // The launch alongside retains the sail, pennant and carved bow
    // equipped at the eastern yard. The raised gangway is on the rail.
    const a=g.s.saga;
    const o=Art.flagship(a.ship||1,a.flag,a.crest,true,{...Art.crosswind.colors(g.s),splitRig:true});
    o.scale.setScalar(1.51);o.rotation.y=pi;
    o.position.set(-12.72,-2.4,6.66);
    f.group.add(o);
    f.group.userData.mooredBoat=o.userData.topside;
    const end=-11.26;
    for(const s of signs){
      const z=6.69+s*.798;
      line(f,tar,[-7.41,.25,z],[end,-.9,z],.036,.082);
      line(f,hemp,[-7.41,1.04,z],[end,.027,z],.213,.047);
      for(let j=1;j<=6;j++){
        const t=j/6;
        f.rod(iron,-7.41+(end+7.41)*t,.616-1.018*t,z,.088,1.207,.085);
      }
      const [dz,dx,dy]=o.userData.stations[s>0?2:8];
      const peg=[-12.72+1.51*dx*.948,-2.4+dy*1.51,6.66-dz*1.51];
      f.rod(brass,...peg,.189,.437,.182);
      line(f,hemp,[-7.32,1.11,.331+s*8.91],peg,.877,.059,18);
      for(let j=0;j<5;j++)f.hoop(j===3?brass:hemp,-7.336,.337+.086*j,.331+s*8.91,.206,.048,pi/2);
    }
    for(let i=0;i<19;i++){
      const u=i/18,x=-7.43+(end+7.43)*u,y=.246-1.153*u;
      f.box(i%3===0?tar:oak,x,y,6.69,.196,.091,1.637,0,0,.279);
      for(const s of signs)f.orb(brass,x,y+.059,6.69+s*.69,.047,.032,.049);
    }
  }
  function frozenGulf(f,r){
    for(const s of signs){
      for(let j=0;j<4;j++){
        const x=(8.67+r()*17.41)*s,z=(j%2?1:-1)*(26.1+r()*12.41);
        const n=j%2?8:11;
        for(let i=0;i<n;i++){
          const a=tau*i/n,p=2+r()*4;
          Art.skerries.icicle(f,r,x+sin(a)*p,-3.81,z+cos(a)*p,1.11+r()*2.649,3.124+r()*7.4);
        }
        if(j===2){
          const k=new Form();
          Art.aurora.island(k,r,0,0,1.87);
          Art.aurora.lighthouse(k,0,0,1.071);
          const stand=k.bake();
          stand.position.set(x,.114,z);
          f.group.add(stand);
        }
      }
      for(let i=0;i<31;i++){
        const a=r()*tau,x=sin(a)*(14.75+r()*18),z=cos(a)*(21.62+r()*14);
        if(x<-8&&x>-17.6&&z<14&&z>-2)continue;
        const k=.33+r()*1.88;
        f.rock(Art.ice(0x85bac5),x,-2.383,z,2.19*k,.411*k,1.126*k,.068,a,.14);
        f.rock(tile(5,0xc6efe7),x,-2.261,z,2.04*k,.223*k,k,.071,a,.164);
      }
    }
  }
  function sea(f){
    Art.surfWater(f,true,true,true);
    const ocean=f.group.children[0];
    ocean.name="Living sea";
    ocean.position.y=-2.47;
    const mat=ocean.material,old=mat.onBeforeCompile;
    mat.customProgramCacheKey=()=>"prizeOcean";
    mat.onBeforeCompile=(s,g)=>{
      old.call(mat,s,g);
      s.fragmentShader=s.fragmentShader
        .replace("shore=length(pos)-9.42;",`
         vec2 rail=abs(pos)-vec2(7.04,11.38);
         shore=length(max(rail,vec2(.0)))+min(.0,max(rail.x,rail.y));
        `)
        .replace("diffuseColor.rgb=water+vec3(.98,.361,.09)*warm;",`
         float flare=exp(-1.757*abs(abs(pos.x)-8.52)-.591*abs(mod(pos.y+4.17,8.34)-4.17));
         diffuseColor.rgb=water*vec3(.816,.741,.974)+vec3(.718,.314,.124)*flare*(.711+.629*crest);
        `);
    };
  }
  function scene(g){
    const f=new Form(),r=random(92078);
    sea(f);
    f.group.add(flooring(f.group.userData.seaTime));
    gallery(f);
    for(const s of signs)for(const side of [true,false])rail(f,s,side);
    bow(f);landing(f,g);frozenGulf(f,r);
    f.group.add(Art.boarding.fittings(g));
    return f.bake();
  }
  function light(view,add){
    view.planSignature="deck/"+[view.game.s.saga.ship,view.game.s.saga.flag,view.game.s.saga.crest,
      view.game.s.pilot.proa,Art.crosswind.colors(view.game.s).lamp].join("/");
    view.scene.fog.color.setHex(0x274762);view.scene.background.setHex(0x274762);
    view.sky.color.set(0xb8ddfa);view.sky.groundColor.set(0xa06856);view.sky.intensity=1.46;
    view.rim.color.set(0x5de6ee);view.rim.intensity=2.06;view.rim.position.set(-4,4,-6);
    view.sun.position.set(-9,16,7);view.sun.color.set(0xffddbc);view.sun.intensity=2.13;
    for(const s of signs){
      for(const z of [-8.29,8.29])add(7.18*s,1.791,z,0xff832c,24.973,6.11);
      add(7.19*s,1.76,0,0xff8642,32.7,6.899);
    }
  }
  function backdrop(){
    // Set the feet of the headlands at the same sea level as the keel.
    // The last channel extends beyond the wave mesh in low, oblique views.
    const sky=Art.fjord(Art.aurora.sky);
    sky.position.y=-2.47;
    const strait=new T.Mesh(new T.PlaneGeometry(248,248),new T.MeshBasicMaterial({color:0x274762}));
    // The largest simulated trough is .54 m below the reference sea.
    strait.name="Outer sound";
    strait.position.y=-.69;strait.rotation.x=-pi/2;
    sky.add(strait);
    return sky;
  }
  return {scene,backdrop,flooring,light};
})();
