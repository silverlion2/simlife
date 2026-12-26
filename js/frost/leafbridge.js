"use strict";
// Both leaves rotate about the iron shoes. Compute the chain endpoints
// from the rotated lugs, then pay out only the links outside the head wheel.
Art.leafbridge=(()=>{
  const {T,Form,pi,tau,tile,alloy,lit}=Art;
  const oak=tile(0,0xaf784d),timber=tile(0,0x755037);
  const basalt=tile(4,0x565566),granite=tile(2,0x918786);
  const iron=alloy(0x393940),steel=alloy(0x7e8291),brass=alloy(0xcf8a40),bronze=alloy(0x87552e);
  const span=10,breadth=7.53;
  const at=(x,y,z)=>new T.Vector3(x,y,z);
  function cog(f,x,y,z,r,paint,n=18){
    f.rod(iron,x,y,z,r*.41,r*.61,r*.41,0,0,pi/2);
    f.hoop(paint,x,y,z,r*.86,r*.086,0,pi/2);
    for(let i=0;i<n;i++){
      const a=i*tau/n;
      const shape=(d)=>[x,y+Math.cos(a)*r*d,z+Math.sin(a)*r*d];
      if(i%3===0)f.beam(paint,shape(.1),shape(.81),r*.096);
      f.beam(paint,shape(.88),shape(1.04),r*.137,r*.194);
    }
  }
  function leaf(i,zone){
    const f=new Form();
    for(let j=0;j<26;j++){
      const z=-i*(j+.5)*(span-.033)/26;
      f.box(j%7===0?timber:oak,0,-.111,z,breadth,.212,span/26-.015,(j%2?.01:-.01)*i);
      for(const x of [-3.31,-1.53,1.53,3.31])
        f.rod(iron,x,.002,z,.066,.016,.066);
    }
    for(const s of [-1,1]){
      const x=s*(breadth*.5-.172);
      f.box(iron,x,-.097,-i*5,.289,.22,9.98);
      f.box(bronze,s*.768,.003,-i*5,.139,.034,9.97);
      f.box(iron,s*2.72,-.377,-i*5,.4,.41,10.05);
      for(let j=0;j<6;j++){
        const z=-i*(.156+j*1.937);
        f.box(iron,x,.331,z,.193,1.51,.216);
        f.box(brass,x,1.047,z,.283,.13,.322);
        f.box(bronze,x,.24,z,.216,.142,.242);
        if(j%2===0)f.light(zone===2?0x75e2ed:0xffb955,x,1.182,z,.165,.137,.167);
        if(j<5){
          f.beam(bronze,[x,.246,z],[x,1,z-i*1.933],.101);
          f.beam(iron,[x,1,z],[x,.246,z-i*1.933],.082);
        }
      }
      f.box(iron,x,1.007,-5*i,.163,.136,9.944);
      f.hoop(brass,x,.856,-8.49*i,.196,.053,0,pi/2);
      for(let j=0;j<3;j++){
        f.beam(timber,[s*.196,-.342,-3.14*i*j],[s*3.12,-.317,-3.14*i*(j+1)],.261);
      }
    }
    f.rod(iron,0,-.26,0,.544,breadth+.31,.544,0,0,pi/2);
    f.box(iron,0,-.173,-i*(span-.096),breadth,.42,.141);
    const m=f.bake();
    m.position.z=i*span;
    return m;
  }
  function towers(b,zone){
    const f=new Form();
    for(const side of [-1,1]){
      f.box(granite,0,-4.03,side*10.92,breadth+1.28,7.93,1.83);
      for(const s of [-1,1]){
        const x=s*4.17,z=side*10.41;
        f.box(granite,x,-2.18,z,1.617,6.89,1.745);
        for(const h of [-1.88,-1.4,.72,1.17])f.box(basalt,x,h,z,1.72,.215,1.917);
        for(const k of [-1,1]){
          const a=z+k*1.14;
          f.beam(timber,[x,.14,a],[x,5.966,z+k*.38],.289);
          f.beam(iron,[x,.422,a+k*1.98],[x,4.191,z+k*.637],.212);
          for(const h of [2.14,4.48,5.49]){
            f.box(bronze,x,h,z+k*(1.14-.122*h),.344,.136,.354);
          }
          f.box(iron,x,.27,a+k*1.98,.586,.649,.411);
        }
        f.box(timber,x,5.963,z,.47,.22,1.697);
        f.box(iron,x,5.594,z,.96,.219,1.46);
        f.rod(brass,x,5.097,z,.23,1.446,.23,0,0,pi/2);
        f.box(iron,x,6.12,z,.92,.089,1.551);
        const roof=tile(3,zone===2?0xd6e4ec:0x953a28);
        for(const a of [-1,1])f.box(roof,x+a*.323,6.312,z,.849,.106,1.79,0,0,-a*.57);
        f.box(bronze,x,6.61,z,.133,.19,1.838);
        f.light(0xffb94a,x,1.78,z,.39,.59,.381);
        f.tip(brass,x,2.16,z,.681,.325,.665);
        f.glow(x,1.784,z+.19,0xffb655,1.36,.62);
        for(const k of [-1,1]){
          f.box(iron,x+k*.203,1.759,z,.055,.67,.466);
          f.box(iron,x,1.695,z+k*.195,.476,.048,.034);
        }
      }
    }
    const root=f.bake();root.position.set(b.x,0,b.z);
    return root;
  }
  function build(map){
    const root=towers(map.bridge,map.zone),leaves=[],ends=[];
    for(const i of [-1,1]){
      const m=leaf(i,map.zone);
      leaves.push(m);
      root.add(m);
      for(const s of [-1,1]){
        const wheel=new Form();
        cog(wheel,0,0,0,.65,brass);
        const model=wheel.bake();
        model.position.set(s*3.65,5.097,i*10.41);
        const start=at(s*3.61,.89,-i*8.49);
        root.add(model);
        ends.push({i,start,wheel:model,leaf:m,low:at(0,0,0),high:model.position,length:0});
      }
    }
    const links=new T.InstancedMesh(new T.TorusGeometry(.074,.024,5,9),new T.MeshPhongMaterial({
      color:0x928062,shininess:31,specular:0xb29a7e
    }),4*72);
    links.frustumCulled=false;
    links.instanceMatrix.setUsage(T.DynamicDrawUsage);
    links.castShadow=true;
    root.add(links);
    const up=at(0,1,0),dir=at(0,0,0),locator=new T.Object3D();
    locator.scale.set(.83,1.54,1);
    let last=-1;
    function pose(t){
      if(last===t)return;
      last=t;
      const k=t*t*(3-2*t);
      const theta=1.137*(1-k);
      leaves[0].rotation.x=-theta;
      leaves[1].rotation.x=theta;
      for(const m of leaves)m.updateMatrix();
      let next=0;
      for(const end of ends){
        end.low.copy(end.start).applyMatrix4(end.leaf.matrix);
        const len=end.length=dir.subVectors(end.high,end.low).length();
        dir.multiplyScalar(1/len);
        end.wheel.rotation.x=-end.i*len/.57;
        const count=Math.min(72,Math.ceil(len/.185));
        for(let j=0;j<count;j++){
          locator.position.copy(end.low).addScaledVector(dir,.185*j);
          locator.quaternion.setFromUnitVectors(up,dir);
          locator.rotateY(j%2?pi*.32:-pi*.18);
          locator.updateMatrix();
          links.setMatrixAt(next++,locator.matrix);
        }
      }
      links.count=next;
      links.instanceMatrix.needsUpdate=true;
    }
    pose(0);
    Object.assign(root.userData,{pose,ends,links,leaves});
    return root;
  }
  function winch(side){
    const f=new Form();
    f.turn(granite,0,-.07,0,[[0,.72],[.24,.72],[.31,.58],[.39,.58]],1,10);
    f.rod(bronze,0,.388,0,1.166,.111,1.166);
    for(const s of [-1,1]){
      f.beam(timber,[s*.435,.34,.346],[s*.435,1.21,0],.171);
      f.beam(timber,[s*.435,.34,-.346],[s*.435,1.21,0],.171);
      f.box(iron,s*.435,1.19,0,.245,.24,.297);
    }
    const wheel=new Form();
    wheel.rod(iron,0,0,0,.59,.89,.59,0,0,pi/2);
    for(let i=0;i<9;i++)wheel.hoop(0x957857,-.301+i*.076,0,0,.31,.043,0,pi/2);
    const face=-side*.656;
    cog(wheel,face,0,0,.585,brass);
    wheel.beam(oak,[face,.44,0],[face-side*.31,.44,0],.099,.099,true);
    wheel.orb(brass,face-side*.307,.44,0,.183,.162,.164);
    const model=f.bake(),part=wheel.bake();
    part.position.y=1.09;
    model.add(part);
    model.rotation.y=side*.745;
    model.userData.pose=angle=>{part.rotation.x=angle;};
    return model;
  }
  return {build,winch};
})();
