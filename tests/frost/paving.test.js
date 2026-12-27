"use strict";
// Project actual world points through the mirror camera. A mirrored point
// must project to the same pixel as the ground on its unreflected sightline.
const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs"),vm=require("node:vm"),path=require("node:path");
const ctx=vm.createContext({AbortController});
function include(f){
  const filename=path.resolve(__dirname,"../..",f);
  vm.runInContext(fs.readFileSync(filename,"utf8"),ctx,{filename});
}
include("vendor/three-180.min.js");
vm.runInContext("const Art={T:THREE}",ctx);
for(const script of ["paving","antialias","lighting","braziers"])include("js/frost/"+script+".js");
const Art=vm.runInContext("Art",ctx),T=Art.T;
function scenario(){
  const ground=new T.Mesh(new T.PlaneGeometry(96,96),new T.MeshStandardMaterial());
  const input={uniforms:{},fragmentShader:"#include <opaque_fragment>"};
  const paving=Art.paving.attach(ground);
  ground.material.onBeforeCompile(input);
  const scene=new T.Scene();
  const ring=new T.Group();
  const silhouette=new T.Group();
  silhouette.visible=false;
  scene.add(ground,ring,silhouette);
  let mirror=null,target=null;
  const snap={count:0,releases:0};
  const gl={
    shadowMap:{needsUpdate:true,autoUpdate:true},
    getDrawingBufferSize:(v)=>v.set(2160,1440),
    setRenderTarget:rt=>{target=rt},
    getRenderTarget:()=>target,
    render:(pass,cam)=>{
      assert.equal(scene,pass);
      assert(!ground.visible&&!ring.visible&&!silhouette.visible);
      assert(!gl.shadowMap.autoUpdate);
      assert(target.width*target.height<1110000);
      if(!snap.count)target.addEventListener("dispose",()=>snap.releases++);
      snap.count++;
      mirror=cam;
    }
  };
  const view={scene,gl,ring,silhouette,landscape:scene,quality:"fine",t:0};
  function update(cam){
    paving.reflect(view,cam);
    assert.equal(gl.getRenderTarget(),null);
    assert(gl.shadowMap.autoUpdate&&gl.shadowMap.needsUpdate);
    assert(ground.visible&&ring.visible&&!silhouette.visible);
    return mirror;
  }
  return {view,ground,u:input.uniforms,snap,update,paving};
}
test("spinning through an entire orbit keeps the reflected point under the real source",()=>{
  const {view,update,snap,u,paving}=scenario();
  const eye=new T.PerspectiveCamera(49,1.5,.1,105);
  for(let i=0;i<108;i++){
    view.t=i/24;
    const yaw=i*2*Math.PI/36;
    eye.position.set(6.2*Math.sin(yaw),1.17+2.51*Math.floor(i/36),6.2*Math.cos(yaw));
    eye.lookAt(.11,1.16,.38);
    eye.rotateZ(Math.sin(yaw)*.16);
    const mirror=update(eye);
    assert(Math.abs(mirror.position.y+eye.position.y)<1e-10);
    const p=new T.Vector3(.073*i%1, .297+i%5*.411, -.08);
    const landing=p.clone();
    landing.y=-p.y;
    const lambda=eye.position.y/(eye.position.y+p.y);
    const sample=eye.position.clone().lerp(landing,lambda);
    assert(Math.abs(sample.y)<1e-12);
    const uv=p.clone().project(mirror);
    sample.applyMatrix4(u.reflectionProjection.value);
    assert(Math.hypot(uv.x-sample.x,uv.y-sample.y)<1e-6);
    assert.equal(u.seconds.value,view.t);
    assert.equal(u.coat.value,1);
  }
  assert.equal(snap.count,108);
  assert.equal(snap.releases,0);
  paving.dispose();
  paving.dispose();
  assert.equal(snap.releases,1);
  assert.equal(u.reflectedScene.value,null);
});
test("overhead changes, photo mode and low presets cannot keep stale reflections",()=>{
  const {view,update,snap,u,ground}=scenario();
  const eye=new T.PerspectiveCamera(52,1.5,.1,105);
  eye.position.set(0,3,5);
  for(const q of ["fine","auto","fast","fine"]) {
    view.quality=q;
    update(eye);
    assert.equal(u.coat.value,Number(q==="fine"));
  }
  assert.equal(snap.count,2);
  const ortho=new T.OrthographicCamera(-5,5,3,-3,.01,100);
  ortho.position.set(0,8,8);
  update(ortho);
  assert.equal(u.coat.value,0);
  ground.material.dispose();
  assert.equal(snap.releases,1);
  assert.equal(u.reflectedScene.value,null);
});
test("an interrupted reflection restores its parent target, hidden rings, scene and shadow update",()=>{
  const {view,ground,paving}=scenario();
  const eye=new T.PerspectiveCamera(60,1.5,.1,100);
  eye.position.set(.02,2.18,3.74);
  const art={width:3240,height:2160};
  view.gl.setRenderTarget(art);
  view.gl.render=()=>{throw Error("interruption")};
  assert.throws(()=>paving.reflect(view,eye),/interruption/);
  assert.equal(view.gl.getRenderTarget(),art);
  assert(ground.visible&&view.ring.visible&&!view.silhouette.visible);
  assert(view.gl.shadowMap.needsUpdate&&view.gl.shadowMap.autoUpdate);
  paving.dispose();
});
test("a missing extension and software auto both draw the direct scene exactly once",()=>{
  for(const [quality,software] of [["auto",true],["auto",false],["fine",false],["fast",false]]){
    let n=0;
    const a={},b={};
    const view={quality,software,gl:{extensions:{has:()=>false},render:(s,c)=>{
      assert.equal(s,a);assert.equal(c,b);n++;
    }}};
    Art.lighting.render(view,a,b);
    assert.equal(n,1);
  }
});
test("fire has the same number and position of fuel beds across lighting modes",()=>{
  const pots=[{x:1,y:1.13,z:-7.49},{x:4.77,y:1.79,z:-13.2}];
  const v=new T.Vector3();
  for(const zone of [0,1,2])for(const lite of [false,true]){
    const fire=Art.braziers(zone,pots,lite);
    assert.equal(fire.count,pots.length);
    assert(fire.material.transparent && !fire.material.depthWrite);
    for(let i=0;i<pots.length;i++){
      const p=pots[i],m=new T.Matrix4();
      fire.getMatrixAt(i,m);v.setFromMatrixPosition(m);
      assert(Math.hypot(p.x-v.x,p.y+.781-v.y,p.z-v.z)<1e-5);
    }
    assert.equal(fire.material.defines.STEPS,lite?7:14);
  }
});

test("forest rain lands on the reflecting plane and shares the clock through a camera change", () => {
  const { ground, u, paving, update } = scenario();
  const rain = paving.rain();
  const { geometry, material } = rain;
  const cells = geometry.attributes.cell;
  assert.equal(geometry.instanceCount, cells.count);
  assert(geometry.instanceCount > 550 && geometry.instanceCount < 900);
  assert.equal(geometry.index.count, 6);
  assert(material.transparent && material.forceSinglePass && !material.depthWrite);
  assert.equal(u.seconds, material.uniforms.seconds);
  assert.equal(u.precipitation, material.uniforms.precipitation);
  const shade = { uniforms: {}, fragmentShader: "#include <opaque_fragment>" };
  ground.material.onBeforeCompile(shade);
  const common = material.vertexShader.slice(0, material.vertexShader.indexOf("attribute vec3 cell;")).trim();
  assert(common.includes("vec4 dropPhase(") && shade.fragmentShader.trimStart().startsWith(common));
  const grids = new Set();
  for (let i = 0; i < cells.count; i++) {
    const x = cells.getX(i), y = cells.getY(i), band = cells.getZ(i);
    assert(Number.isInteger(x) && Number.isInteger(y) && (band === 0 || band === 1));
    grids.add([x, y, band].join());
  }
  assert.equal(grids.size, cells.count);
  // Every cell on the fighting floor receives a stroke. Test both
  // grids, including the offset in the finer one, across the meridian.
  for (let step = 0; step < 720; step++) {
    const a = step * Math.PI / 360;
    for (const r of [0, 3.12, 6.37, 8.24, 9.05, 10.27]) {
      for (const band of [0, 1]) {
        const tile = (p) => Math.floor(p * r * (band ? .994 : .72) + (band ? .87 : 0));
        assert(grids.has([tile(Math.cos(a)), tile(Math.sin(a)), band].join()));
      }
    }
  }
  for (const [feedback, quality, shown] of [
    [1, "fine", true], [0, "fine", false], [2, "fast", false], [2, "auto", true],
  ]) {
    rain.userData.advance(73.181, feedback, quality);
    assert.equal(rain.visible, shown);
    assert.equal(u.precipitation.value, Number(shown));
    assert.equal(u.seconds.value, 73.181);
  }
  const eye = new T.PerspectiveCamera(51, 1.75, .1, 125);
  eye.position.set(-4, 3, 7);
  eye.lookAt(0, 0, 0);
  update(eye);
  assert.equal(material.uniforms.seconds.value, u.seconds.value);
  material.dispose();
  geometry.dispose();
  paving.dispose();
});

test("contact samples the reflecting floor in world metres and a crowd leaves both hero ripples intact", () => {
  const { paving, u, ground } = scenario(),
    marks = u.soleWaves.value;
  assert.equal(u.wetBed.value, 0);
  assert.equal(paving.depth(0, 0), 0);
  paving.disturb(0, 0, 1, 1, true);
  assert(marks.every((a) => a.w === 0));
  const rain = paving.rain();
  assert.equal(u.wetBed.value, 1);
  let shallow = 0,
    deep = 0,
    dry = 0,
    opposite = 0;
  const ref = (x, v) => {
    const noise =
      0.5 + 0.27 * Math.sin(x * 1.24 + Math.sin(v * 2.9)) + 0.23 * Math.sin(v * 0.91 + Math.sin(x * 2.23));
    const level =
      0.42 +
      0.22 * Math.cos(2.06 * v + Math.sin(x * 3.67)) +
      0.26 * Math.cos(x * 1.27 + 1.32 * Math.cos(v * 1.28)) +
      noise * 0.091;
    return T.MathUtils.smoothstep(level, 0.457, 0.649);
  };
  for (let i = 0; i < 127; i++)
    for (let j = 0; j < 127; j++) {
      const x = (i - 63) / 6,
        z = (j - 63) / 6;
      const value = paving.depth(x, z);
      assert(Math.abs(value - ref(x, -z)) < 1e-10);
      if (Math.abs(value - ref(x, z)) > 0.55) opposite++;
      if (value === 0) dry++;
      else if (value === 1) deep++;
      else shallow++;
    }
  assert(dry > 5100 && deep > 2100 && shallow > 1900 && opposite > 2200);
  paving.disturb(0.7, -1, 18, 0.5, true);
  paving.disturb(-0.7, 1, 18.1, 2.91, true);
  for (let i = 0; i < 47; i++) paving.disturb(i, -0.7, 18.12 + i * 0.001, 1, false);
  assert.equal(marks.length, 6);
  assert.deepEqual(Array.from(marks[0].toArray()), [0.7, 1, 18, 0.5]);
  assert.deepEqual(Array.from(marks[1].toArray()), [-0.7, -1, 18.1, 1.72]);
  assert.deepEqual(Array.from(marks.slice(2), (v) => v.x).sort(), [43, 44, 45, 46]);
  const before = JSON.stringify(marks);
  for (const bad of [0, -1, NaN, Infinity]) paving.disturb(-2.7, 0.4, 18.3, bad, true);
  paving.disturb(0, NaN, 18.4, 0.3, false);
  assert.equal(JSON.stringify(marks), before);
  paving.disturb(2.15, 1, 18.3, 1, true);
  assert.equal(marks[0].x, 2.15);
  rain.material.dispose();
  rain.geometry.dispose();
  ground.material.dispose();
});
