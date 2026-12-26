"use strict";
Art.passage=(()=>{
  const {T,pi,tau,Form,tile,lit,alloy}=Art;
  const {sin,cos,min,max}=Math;
  const W=FrostWayline;
  const vec=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
  const up=vec(0,1,0),aim=vec();
  function coat(color,opacity=.68){
    return new T.MeshBasicMaterial({color,transparent:true,opacity,depthWrite:false,side:T.DoubleSide,forceSinglePass:true});
  }
  function connect(m,a,b){
    aim.subVectors(b,a);
    m.scale.y=Math.max(.00001,aim.length());
    m.position.copy(a).lerp(b,.5);
    m.quaternion.setFromUnitVectors(up,aim.normalize());
  }
  function shaft(r,color,alpha){
    return new T.Mesh(new T.CylinderGeometry(r,r,1,8),coat(color,alpha));
  }
  function cloud(root){
    const count=35;
    const particles=new T.InstancedMesh(new T.PlaneGeometry(),new T.MeshBasicMaterial({
      map:Art.haze,transparent:true,opacity:.46,depthWrite:false,side:T.DoubleSide,forceSinglePass:true
    }),count);
    particles.instanceMatrix.setUsage(T.DynamicDrawUsage);
    particles.frustumCulled=false;
    root.add(particles);
    const dummy=new T.Object3D(),color=new T.Color(),rng=Art.random(5881);
    const trail=[];
    let prev=-1;
    const steam=vec(),lamp=vec();
    function step(view,rig,c){
      const q=c.cart,t=view.game.time;
      const now=t-prev;
      if(now>(q.speed>.25?.064:.121)||prev<0){
        prev=t;
        rig.userData.socket("stack",steam);
        trail.push({pos:steam.clone(),start:t,phase:rng()*tau,life:1.347+rng()*.718,dust:false});
        if(q.speed>1.8){
          const dir=q.angle;
          const p=W.point(q,dir,-1.113);
          const w=W.point(p,dir+pi/2,rng()>.5?-.887:.887);
          trail.push({pos:vec(w.x,.147,w.z),start:t,phase:rng()*tau,life:.57+rng()*.43,dust:true});
        }
      }
      while(trail.length>count||trail[0]&&t-trail[0].start>2.067)trail.shift();
      let n=0;
      for(const p of trail){
        const age=(t-p.start)/p.life;
        if(age>1||age<0)continue;
        dummy.position.copy(p.pos);
        dummy.position.x+=age*(p.dust?.53:1.08)+sin(7*age+p.phase)*age*.243;
        dummy.position.z+=age*.295+sin(p.phase*2+age*3.37)*age*.237;
        dummy.position.y+=(p.dust?.36:1.87)*age;
        dummy.scale.setScalar((.84+1.43*age)*Math.sqrt(1-age)*(p.dust?.86:1.23));
        dummy.quaternion.copy(view.camera.quaternion);
        dummy.updateMatrix();
        particles.setMatrixAt(n,dummy.matrix);
        color.set(p.dust?[0xd1b794,0xb65526,0xccf3ff][c.j.zone]:q.hp<q.max*.33?0x4c4650:0xb4ced3);
        color.multiplyScalar(.81-.27*age);
        particles.setColorAt(n++,color);
      }
      particles.count=n;particles.instanceMatrix.needsUpdate=true;
      if(particles.instanceColor)particles.instanceColor.needsUpdate=true;
      return rig.userData.socket("lamp",lamp);
    }
    return {step};
  }
  function footprint(span,r,alpha){
    const s=new T.Shape();
    s.moveTo(r,-span);s.lineTo(r,span);
    s.absarc(0,span,r,0,pi);
    s.lineTo(-r,-span);
    s.absarc(0,-span,r,pi,tau);
    const geo=new T.ShapeGeometry(s,19);
    geo.rotateX(-pi*.5);
    const m=new T.Mesh(geo,coat(0xeb501c,alpha));
    return m;
  }
  function hazard(zone){
    const r=[1.01,1.67,1.38][zone],span=zone===0?3.64:0;
    const root=new T.Group();
    const ground=footprint(span,r,.28);
    const outer=footprint(span,r+.056,.28);
    outer.position.y=-.007;
    outer.material.color.setHex(0xff8e2f);
    const f=new Form();
    if(zone===0){
      f.rod(tile(0,0x66442c),0,0,0,.81,6.86,.787,pi/2);
      for(const s of [-1,1]){
        f.rod(tile(0,0xc18f57),0,0,s*3.46,.71,.08,.69,pi/2);
        f.beam(0x5d4026,[0,0,.6*s],[s*.87,.412,1.146*s],.183);
        f.hoop(0xb3975a,0,0,3*s,.419,.049);
      }
    }else if(zone===1){
      f.rock(tile(4,0x882d1d),0,0,0,1.23,1.18,1.49,.19,.4,.13);
      for(let i=0;i<5;i++)f.hoop(lit(0xff7c24),0,0,0,.56,.051,i*1.3,i*1.71,-i);
      f.glow(0,0,0,0xff7b1f,2.15,.84);
    }else{
      f.sweep(Art.ice(0x8ad2f4),[[0,-.36,0,.011],[0,.46,0,.47],[0,1.77,0,.319],[0,2.09,0,.16]],6);
      f.beam(lit(0xccf7ff),[0,.51,.29],[.057,1.82,.17],.086);
    }
    const obstacle=f.bake();
    root.add(ground,outer,obstacle);
    root.visible=false;
    root.userData.pose=q=>{
      root.visible=!!q;
      if(!q)return;
      const k=W.clamp(1-q.t/q.max,0,1);
      root.position.set(q.x,.087,q.z);
      root.rotation.y=q.angle;
      ground.material.opacity=.14+.26*k;
      ground.scale.setScalar(.25+.75*k);
      obstacle.visible=k>.27;
      obstacle.position.y=.453+9.7*(1-k*k);
      obstacle.rotation.z=zone===1?k*4.54:0;
      obstacle.rotation.x=zone===0?.13*(1-k):0;
    };
    return root;
  }
  function shot(root,zone){
    const p=new Form();
    if(zone===0){
      p.rod(tile(0,0x955e32),0,-.243,0,.124,1.76,.124);
      p.tip(alloy(0xedcf92),0,.738,0,.398,.634,.398);
      for(let j=0;j<4;j++)p.box(0x9e3f20,0,-.869,0,.446,.74,.047,0,j*.785);
    }else if(zone===1){
      p.rock(0x873e22,0,0,0,.78,.741,1.01);
      for(let i=0;i<5;i++)p.hoop(lit(0xff9231),0,0,0,.387,.028,i*.7,i,0);
    }else p.sweep(Art.ice(0x9fdfff),[[0,-.84,0,.146],[0,-.43,0,.267],[0,.77,0,.011]],6);
    const model=p.bake(),streak=shaft(.063,0xff7b23,.67);
    const ray=shaft(.033,0xff7f40,.46);
    const glow=Art.halo(0xff8131,1.36,.82);
    model.add(glow);root.add(model,streak,ray);
    const a=vec(),b=vec(),prev=vec();
    function fly(c){
      const v=c.salvo;
      model.visible=streak.visible=ray.visible=!!v;
      if(!v)return;
      const q=c.cart;
      const parry=v.parried;
      const u=parry?v.t/max(.016,v.deflectedAt||v.window)*.78:1-v.t/v.max;
      a.set(v.origin.x,2.94,v.origin.z);
      b.set(q.x,1.45,q.z);
      const current=model.position;
      const arc=t=>{
        const to=a.clone().lerp(b,t);
        to.y+=sin(t*pi)*1.62;return to;
      };
      current.copy(arc(u));
      prev.copy(arc(parry?Math.min(u+.229,1):Math.max(u-.171,0)));
      connect(streak,current,prev);connect(ray,a,b);
      ray.visible=!parry;
      model.quaternion.setFromUnitVectors(up,aim.subVectors(current,prev).normalize());
      if(zone===1)model.rotateX(6.7*u);
      const col=parry?0x75e5ff:v.alert?0xffda6d:0xff7247;
      glow.material.color.setHex(col);
      streak.material.color.setHex(col);
    }
    return fly;
  }
  function spawnShell(view,p){
    const round=p.dest,fly=view.passage.rig.userData.flight(round);
    const f=new Form(),heading=vec();
    // The 16 cm casing fits inside the bronze muzzle. The glowing band
    // remains legible from overhead as the nose follows the arc.
    f.turn(lit(0xff9c26),0,0,0,[[-.16,0],[-.118,.079],[.047,.08],[.121,.049],[.168,0]],1,8);
    f.rod(lit(0xffedbd),0,-.073,0,.168,.061,.168);
    f.glow(0,-.046,0,0xff9a28,1.53,.77);
    const shell=f.bake();
    function place(t){
      fly(t,shell.position,heading);
      shell.quaternion.setFromUnitVectors(up,heading);
    }
    place(0);
    view.timed(shell,round.max,(t)=>{
      // Include the simulation substep in which the projectile spawned.
      place(max(t,1-round.t/round.max));
      shell.visible=round.t>0;
    });
  }
  function event(view,p){
    if(!view.passage)return;
    let color=0xffc84d,n=0,ring=0;
    switch(p.type){
      case "hurt": color=p.damage?0xff8533:0x80f2ff;n=17;ring=1.81;break;
      case "horn":case "camp": n=7;ring=3.26;break;
      case "bridge":color=0xffd68a;n=17;break;
      case "safe":case "service":case "crew":case "medic":
        color=0x79febb;n=14;ring=2.17;break;
      case "ratchet":color=p.perfect?0xffda70:0xaae0ec;n=19;ring=1.1;break;
      case "fire":spawnShell(view,p);n=8;break;
      case "blast":case "pierce":case "fuse":n=36;color=0xff6b14;ring=2.36;break;
      case "weather":color=[0xf6c984,0xff7413,0xb8fdff][p.id];ring=p.r;n=26;break;
      case "deflect":case "signal":case "cover":n=13;ring=2.83;color=0x8be6ff;break;
      case "chop":color=0xff9648;ring=.786;break;
    }
    if(n)view.sparks(p,color,n);
    if(ring)view.pulse(p,color,ring);
    if(p.damage||p.value)view.text.push({
      x:p.x,z:p.z,t:0,s:p.damage?"车损 "+p.damage:"修复 +"+p.value,
      side:p.damage?-1:1,title:true,c:p.damage?"#ff9b5e":"#9ef7cb"
    });
  }
  const climate=[
    [0xabc8dc,0x7f8969,0xffda9c,0x9ad4cb,0x617d79,2.58,1.56],
    [0x9b9eba,0xb3523b,0xffc087,0xff6b31,0x795451,2.32,1.71],
    [0xafcbea,0x657f9e,0xe7eafe,0x8aefff,0x627ea5,2.07,1.48]
  ];
  // Keep the shadow frustum and colour gradient centred on the moving
  // sector. Snap the directional target in light space on a fixed grid.
  function sunlight(view,c){
    const soft=view.software&&!view.chase&&!view.frozen;
    const target=soft?FrostRidgeline.frame(c):view.game.h;
    const span=soft?Math.ceil(max(target.dx+11,target.dz+7)):23;
    const key=view.sun;
    const step=soft?1:span*2/key.shadow.mapSize.x;
    const x=Math.round(target.x/step)*step,z=Math.round(target.z/step)*step;
    key.target.position.set(x,0,z);
    key.position.set(x-1.23*span,1.49*span,z+.68*span);
    view.rim.position.set(x+5.74,5.18,z-9.73);
    view.rim.target.position.set(x,0,z);
    if(view.sun.shadow.camera.right!==span){
      Object.assign(key.shadow.camera,{left:-span,right:span,top:span,bottom:-span,far:span*4.49});
      key.shadow.camera.updateProjectionMatrix();
      key.shadow.bias=-.000141;
      key.shadow.normalBias=.023;
      view.gl.shadowMap.needsUpdate=true;
    }
    if(view.software&&view.chase){
      const previous=view.passage?.shadow;
      if(!previous||Math.hypot(previous.x-x,previous.z-z)>11){
        if(view.passage)view.passage.shadow={x,z};
        view.gl.shadowMap.needsUpdate=true;
      }
    }
  }
  function create(view){
    const g=view.game,c=g.caravan;
    const root=new T.Group();
    const rig=Art.waycoach.create();
    const dust=cloud(root);
    const posts=Art.mileposts.create(root,c);
    const bolt=shot(root,g.zone);
    const hazards=Array.from({length:g.zone+1},()=>hazard(g.zone));
    const torch=new T.PointLight(0xffac42,19,5.74,1.642);
    const lit=Art.halo(0xffb341,1.71,.46);
    const spot=new T.Mesh(new T.PlaneGeometry(4.25,4.25),new T.MeshBasicMaterial({
      color:0xf88832,transparent:true,opacity:.56,depthWrite:false,blending:T.AdditiveBlending,map:Art.haze
    }));
    spot.rotation.x=-pi*.5;
    const ward=Art.mileposts.rim(1.58,0x64daff,.08);
    const shadow=Art.shadow(3.86,5.23,.86);
    root.add(rig,shadow,ward,lit,spot,...hazards);
    view.scene.add(root,torch,view.rim.target);
    const [sky,soil,key,rim,mist,level,ambient]=climate[g.zone];
    view.sky.color.set(sky);
    view.sky.groundColor.set(soil);
    view.sky.intensity=ambient;
    view.sun.color.set(key);
    view.sun.intensity=level;
    view.rim.color.set(rim);view.rim.intensity=1.71;
    view.scene.fog.color.set(mist);
    sunlight(view,c);
    function update(){
      const q=c.cart,t=g.time;
      sunlight(view,c);
      rig.position.set(q.x,.018,q.z);
      rig.rotation.y=q.angle;
      rig.userData.pose({...q,health:q.hp/q.max,levels:c.spec.levels,bay:c.spec.bay},t);
      shadow.position.set(q.x,.027,q.z);
      shadow.rotation.set(-pi/2,q.angle,0,"YXZ");
      const bulb=dust.step(view,rig,c);
      torch.position.copy(bulb);
      torch.intensity=(q.hit>0?26:16)*(1+.047*Math.sin(29*t)+.037*Math.sin(17*t));
      lit.position.copy(bulb);
      spot.position.set(bulb.x,.034,bulb.z);
      ward.visible=q.ward>0;
      if(ward.visible){
        ward.position.set(q.x,.064,q.z);
        ward.rotation.set(-pi/2,q.angle,0,"YXZ");
        ward.scale.set(1+.033*sin(t*4),1.51,1);
        ward.material.opacity=.58+.18*cos(t*3.21);
      }
      for(let i=0;i<hazards.length;i++)hazards[i].userData.pose(c.storms[i]);
      bolt(c);posts.advance(g);
      view.weather?.position.set(view.focus.x,0,view.focus.z);
    }
    return {rig,posts,update,root,torch,shadow:null};
  }
  return {create,event};
})();
