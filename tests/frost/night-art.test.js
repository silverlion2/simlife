"use strict";
const {test}=require("node:test"),assert=require("node:assert/strict");
const fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
const W=require("../../js/frost/curfew"),D=require("../../js/frost/nightfall");
const ctx=vm.createContext({
  AbortController,FrostCurfew:W,FrostNightfall:D,FrostFireside:require("../../js/frost/fireside"),
  document:{createElement:()=>({getContext:()=>({
    fillRect(){},strokeRect(){},fillText(){},createRadialGradient:()=>({addColorStop(){}})
  })})}
});
for(const name of [
  "vendor/three-180.min",...["daylight","art","contours","tributes","lampcord","reverse-fire","watchlights","watchtrail"].map(n=>"js/frost/"+n)
]){
  const file=path.resolve(__dirname,"../..",name+".js");
  vm.runInContext(fs.readFileSync(file,"utf8"),ctx,{filename:file});
}
const A=vm.runInContext("Art",ctx),T=A.T;
const point=(...args)=>new T.Vector3(...args);
const same=(a,b,tolerance=1e-6)=>assert(a.distanceTo(b)<tolerance,a.toArray()+" / "+b.toArray());
test("the cord keeps its ends pinned at both trip and swing speed, the fibres stay inside contact tolerance",()=>{
  for(const hz of [12,30,60,144,165,240]){
    const f=A.lampcord.weave();
    const a=point(-3.42,2.72,9.2);
    const g=f.mesh.geometry;
    const p=g.attributes.position;
    assert(g.index.count>=5000);
    for(let j=0;j<hz*3;j++){
      const t=j/hz;
      const b=point(3.42+1.266*Math.sin(4.613*t),1.15+.481*Math.sin(8.41*t),
        9.2+4.169*Math.sin(5.162*t));
      f.draw(a,b,t,1/hz,0xabb9fb,.17,.99);
      same(a,f.knots[0]);
      same(b,f.knots.at(-1));
      for(let i=0;i<f.knots.length;i++){
        const u=f.knots[i];
        const ref=point().lerpVectors(a,b,i/(f.knots.length-1));
        assert(Math.hypot(u.x-ref.x,u.z-ref.z)<.237,JSON.stringify({hz,j,i,delta:Math.hypot(u.x-ref.x,u.z-ref.z)}));
        assert(u.y>.136);
      }
      if(j%8===0){
        assert([...p.array].every(Number.isFinite));
        for(let i=0;i<p.count;i+=13){
          const n=point().fromBufferAttribute(g.attributes.normal,i);
          assert(Math.abs(n.length()-1)<1e-5);
        }
      }
    }
    for(const b of [point(-3.42,1.07,9.2),point(-3.42,2.72,9.2)]){
      f.reset();f.draw(a,b,0,1,0xffc361,.2,.81);
      assert(p.array.every(Number.isFinite));
    }
    A.release(f.mesh);
  }
});
test("the pullback, cooldown, projection and cable bind follow actual public lamp actions",()=>{
  const g=require("./nightwatch").opening();
  assert(W.start(g,0));
  const hilt=new T.Group();
  const view={game:g,scene:new T.Scene(),landscape:new T.Group(),hero:{userData:{hilt}},t:0,feedback:1};
  view.scene.add(view.landscape,hilt);
  const u=A.watchlights.make(view);
  assert.equal(u.lights.length,2);
  assert.equal(view.landscape.children.length,2);
  u.update(0,.022);
  assert(!u.voice.visible&&!u.lead.mesh.visible&&!u.courier.node.visible);
  W.click(g,W.aims(g.vigil)[0]);
  for(let i=0;i<61;i++){
    g.step(.025);view.t+=.025;
    hilt.position.set(g.h.x+.25,1.36,g.h.z);
    u.update(view.t,.025);
  }
  assert(g.vigil.tie);
  assert(u.lead.mesh.visible);
  same(hilt.position,u.lead.knots.at(-1));
  for(const {obj,p}of u.lights){
    assert.equal(obj.position.x,p.x);
    assert.equal(obj.position.z,p.z);
    assert.equal(obj.userData.choice,g.s.neighbors.lamps[p.i]);
    assert(A.watchlights.arc(p.z)>obj.position.y);
  }
  require("../../js/frost/lampline").release(g,"");
  for(let i=0;i<13;i++)u.update(view.t+=.025,.025);
  assert(!u.lead.mesh.visible);
  assert(u.lights[0].p.cooldown>0);
  g.vigil.phase="gather";
  u.update(view.t+=.03,.03);
  assert(u.voice.visible);
  u.event("lampBell",W.bell);
  g.vigil.phase="boss";
  view.feedback=0;
  for(let i=0;i<31;i++)u.update(view.t+=.027,.027);
  assert(!u.voice.visible);
  let counts=0,disposed=0;
  view.scene.traverse(o=>{
    if(!o.geometry||o.isSprite)return;
    counts++;o.geometry.addEventListener("dispose",()=>disposed++);
    const attr=o.geometry.getAttribute("position");
    assert(attr.array.every(Number.isFinite));
    if(o.geometry.index)assert(o.geometry.index.array.every(i=>i<attr.count));
  });
  assert(counts>10);
  A.release(view.scene);
  assert.equal(disposed,counts);
});
test("reverse fire ground stripe points to the real impact, including diagonal and inverted shots",()=>{
  const q=A.reverseFire.create();
  for(let side=0;side<8;side++){
    const angle=side*Math.PI*.25;
    const r=3.95+.743*side;
    const origin={x:-3.42,z:9.2},land={x:origin.x+r*Math.sin(angle),z:origin.z+r*Math.cos(angle)};
    const f={origin,land,r:2.318,fraction:.744,angle,age:1.14,duration:.964,delay:.64,
      x:origin.x+(land.x-origin.x)*.744,z:origin.z+(land.z-origin.z)*.744};
    q.update(f,4.732,false);q.node.updateMatrixWorld();
    assert(q.node.visible);
    const pointAt=(o,y)=>point(0,y,0).applyMatrix4(o.matrixWorld);
    same(pointAt(q.line,.5),point(origin.x,.097,origin.z));
    same(pointAt(q.line,-.5),point(land.x,.097,land.z));
    same(pointAt(q.disk,0),point(land.x,.119,land.z));
    assert.equal(q.disk.scale.x/2,f.r);
    assert.equal(q.moth.position.x,f.x);
    assert.equal(q.moth.position.z,f.z);
    assert(q.moth.position.y>1);
  }
  q.update(null,5.817,false);
  assert(!q.node.visible);
  A.release(q.node);
});

test("earned light follows the two shoulder pins and hilt, fades at rest and discards old frames on warp or switch",()=>{
  for(const hz of [6,12,30,60,120,240]){
    const scene=new T.Scene(),camera=new T.PerspectiveCamera();
    const mantle=new T.Group(),hilt=new T.Group(),hero=new T.Group();
    scene.add(hero,camera);hero.add(mantle,hilt);
    camera.position.set(.5,4,7.7);
    hero.userData={mantle,hilt};
    const g={s:{vigil:D.initial()},h:{dash:0}};
    const v={game:g,scene,camera,hero,t:0,feedback:2};
    const frame=()=>{v.t+=1/hz;A.watchtrail.update(v);};
    frame();assert(!v.lampTrace);
    g.s.vigil.style=1;
    for(let i=0;i<hz;i++)frame();
    const mesh=v.lampTrace.mesh;
    const {position:p,color}=mesh.geometry.attributes;
    assert(!mesh.visible);
    hilt.position.set(-.33,1.09,.46);
    for(let j=0;j<hz;j++){
      hero.position.z+=5/hz;
      frame();
      if(j>hz*.13)assert(mesh.visible);
      assert(p.array.every(Number.isFinite));
      assert(color.array.every(Number.isFinite));
      const at=i=>point().fromBufferAttribute(p,i);
      const near=i=>at(i).lerp(at(i+3),.5);
      same(near(0),mantle.localToWorld(point(-.361,1.706,-.234)));
      same(near(4*19),mantle.localToWorld(point(.361,1.706,-.234)));
      same(near(4*38),hilt.getWorldPosition(point()));
      assert(p.count===228);
    }
    for(let j=0;j<hz;j++)frame();
    assert(!mesh.visible);
    for(let j=0;j<hz;j++){
      hilt.position.set(-.92*Math.sin(j/hz*10),1.04,.75*Math.cos(j/hz*10));
      frame();
    }
    assert(mesh.visible);
    hero.position.z-=15;frame();assert(!mesh.visible);
    for(let j=0;j<hz;j++){hero.position.z+=3/hz;frame();}
    assert(mesh.visible);
    g.s.vigil.style=3;frame();assert(!mesh.visible);
    for(let j=0;j<hz;j++){hero.position.z+=3/hz;frame();}
    assert(mesh.visible);
    const expected=new T.Color(D.styles[3][1]);
    assert(Math.abs(color.getX(0)-color.getZ(0)-expected.r+expected.b)<1e-5);
    v.feedback=0;frame();assert(!mesh.visible);
    A.release(scene);
  }
});
