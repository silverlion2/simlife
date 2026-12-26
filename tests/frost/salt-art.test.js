"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
const H=require("../../js/frost/leadline"),S=require("../../js/frost/seaway");
const ctx=vm.createContext({AbortController,FrostLeadline:H,FrostSeaway:S,
  document:{createElement:()=>({getContext:()=>({
    fillRect(){},strokeRect(){},fillText(){},createRadialGradient:()=>({addColorStop(){}})
  })})}});
for(const name of ["vendor/three-180.min",...[
  "daylight","art","contours","switchback","aurora","flagship","crosswind","bluewater","skerries","cutters","spindrift"
].map(n=>"js/frost/"+n)]){
  const file=path.resolve(__dirname,"../..",name+".js");
  vm.runInContext(fs.readFileSync(file,"utf8"),ctx,{filename:file});
}
const A=vm.runInContext("Art",ctx),T=A.T;
function audit(obj){
  let count=0;
  obj.traverse(o=>{
    if(!o.isMesh)return;
    const g=o.geometry,v=g.attributes.position;
    assert(v.count&&v.array.every(Number.isFinite));
    if(g.index)for(const idx of g.index.array)if(idx>=v.count)assert.fail("index outside surface");
    for(const att of Object.values(g.attributes)){
      assert.equal(att.count,v.count);
      assert(att.array.every(Number.isFinite));
    }
    count+=v.count;
  });
  return count;
}
test("sail panels carry the applique and pennants while the keel and wheel stay rigid",()=>{
  for(let craft=0;craft<=3;craft++)for(let i=0;i<=3;i++){
    const rig=A.crosswind.rig();
    const obj=A.flagship(craft,i,i%3,true,{rig,proa:i,lamp:i+1});
    let moving=0,flag=0,fixed=0,keel=Infinity,pinned=0;
    obj.traverse(m=>{
      if(!m.geometry?.attributes.setSail)return;
      const {position:v,setSail:attr}=m.geometry.attributes;
      for(let j=0;j<attr.count;j++){
        const u=attr.getX(j);
        if(u===0)fixed++;
        if(u>0){
          moving++;keel=Math.min(keel,v.getY(j));
          if(u<.0001)pinned++;
        }
        if(u<0)flag++;
      }
      const {vertexShader,fragmentShader}=T.ShaderLib.phong;
      const shader={vertexShader,fragmentShader,uniforms:{}};
      m.material.onBeforeCompile(shader,null);
      assert(shader.vertexShader.includes("bellying(transformed)"));
      obj.userData.wind(4,.228,7,.51);
      assert.equal(shader.uniforms.airstream.value.y,.228);
    });
    assert(moving>2000&&flag>=196&&fixed>48&&pinned>=4);
    assert(keel>=2.06);
    assert(audit(obj)>5000);
    A.release(obj);
  }
});
test("two sides of the flagship, lifeboats, bell and beacons retain finite surfaces",()=>{
  for(const type of ["rescue","horn","ice","bottle","repair","mine","gate","dock"]){
    const m=A.cutters.buoyant(type,{i:2});
    assert(audit(m)>140);
    for(let i=0;i<400;i++)m.userData.wave?.(i*.035);
    A.release(m);
  }
  for(const type of ["cutter","guard","escort","dread","winch"]){
    const m=type==="winch"?A.cutters.winch():A.cutters.raider(type);
    assert(audit(m)>1300);
    const c=new T.Box3().setFromObject(m);
    assert(c.max.y>=3.5&&c.min.y<0);
    A.release(m);
  }
});
test("each shoreline uses chart metres for collision and foaming surf",()=>{
  const seen=new Set();
  for(let i=0;i<7;i++){
    const c=H.chart(i,3),size=Math.max(c.x,c.z)+24;
    const d=A.bluewater.shoals(c,size);
    const sample=(x,z)=>d.image.data[Math.floor((.5+z/(2*size))*512)*512+Math.floor((.5+x/(2*size))*512)];
    for(const p of c.rocks){
      assert.equal(sample(p.x,p.z),255);
      const corners=Array.from({length:12},(_,j)=>sample(p.x+p.r*Math.cos(j*Math.PI/6),p.z+p.r*Math.sin(j*Math.PI/6)));
      assert(corners.every(v=>v>201));
      if(seen.has(p.type))continue;
      seen.add(p.type);
      const obj=A.skerries.coast(p,i,false);
      assert.equal(obj.position.x,p.x);
      assert.equal(obj.position.z,p.z);
      assert(audit(obj)>500);
      A.release(obj);
    }
    d.dispose();
  }
  assert(seen.size>=9);
});
test("swell follows all four keel samples, without turn discontinuities or detached wakes",()=>{
  const s=new T.Scene(),p={x:0,z:-7,angle:0,speed:8};
  const ribbon=A.spindrift.ribbon(s,{uniforms:{noiseMap:{value:null},clock:{value:0}}},p);
  for(let t=0;t<30;t+=.045){
    p.angle=t*.8;p.x+=.36*Math.sin(p.angle);p.z-=.36*Math.cos(p.angle);
    const {pitch,roll,y}=A.bluewater.buoy(p,t,1.66);
    assert(Math.abs(pitch)<.41&&Math.abs(roll)<.54&&Math.abs(y)<.85);
    ribbon(t,1.66);
  }
  const geo=s.children[0].geometry;
  const pos=geo.attributes.position;
  assert(geo.drawRange.count>1800);
  for(let j=0;j<pos.count;j++){
    const offset=pos.getY(j)-A.bluewater.height(pos.getX(j),pos.getZ(j),30-.045,1.66);
    assert(offset>-.015&&offset<.186);
  }
  assert(audit(s)>340);
  A.release(s);
});
