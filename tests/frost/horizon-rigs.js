"use strict";
// No drawing context; exercise generated meshes and resource lifetimes.
const desktop = require("./pc-fixture");
function district() {
  const T=THREE;
  const ensure=(ok,hint)=>{if(!ok)throw Error(hint)};
  const runs=[];
  for(const zone of [1,2,4])for(const radius of [21,34]){
    const ridge=Art.fjord();
    const air=ridge.userData.air;
    const markers=Art.citadel.create(ridge,zone,radius);
    const copy=Art.citadel.create(ridge,zone,radius);
    const g=markers.children[0].geometry;
    ensure(g.attributes.position.array.every((n,i)=>n===copy.children[0].geometry.attributes.position.array[i]),"tower positions change on orbit");
    Art.release(copy);
    const near=radius-3;
    const rays=new Set();
    const result={zone,radius,triangles:0,closest:999,draws:0,windows:0,streams:0,degenerate:0};
    const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3();
    let materials=0,geometry=0,grain=0;
    air.grain.value.addEventListener("dispose",()=>grain++);
    ridge.add(markers);
    ridge.userData.advance(4.61,1);
    markers.traverse(o=>{
      if(!o.isMesh)return;
      const geo=o.geometry;
      const {position:p,color:t}=geo.attributes;
      ensure(!o.castShadow&&!o.receiveShadow,"distant masonry should not shadow the player");
      ensure(o.material.uniforms.clock===air.clock&&o.material.uniforms.clock.value===4.61,"clocks");
      o.material.addEventListener("dispose",()=>materials++);
      geo.addEventListener("dispose",()=>geometry++);
      result.draws++;
      result.triangles+=geo.index.count/3;
      for(const batch of Object.values(geo.attributes))ensure(batch.array.every(Number.isFinite),"nonfinite vertex");
      for(let i=0;i<p.count;i++){
        const dist=Math.hypot(p.getX(i),p.getZ(i));
        result.closest=Math.min(result.closest,dist);
        ensure(dist>near,"district has entered the arena "+dist);
        ensure(p.getY(i)<41&&p.getY(i)>-12,"building height");
        if(!t)continue;
        if(p.getY(i)>5)rays.add(Math.floor((1+Math.atan2(p.getX(i),p.getZ(i))/Math.PI)*6));
        const peak=Math.max(t.getX(i),t.getY(i),t.getZ(i));
        if(peak>1.5) result.windows++;
        if(peak>5)result.streams++;
      }
      if(t)for(let i=0;i<geo.index.count;i+=3) {
        a.fromBufferAttribute(p,geo.index.getX(i));
        b.fromBufferAttribute(p,geo.index.getX(i+1));
        c.fromBufferAttribute(p,geo.index.getX(i+2));
        if(!(b.sub(a).cross(c.sub(a)).lengthSq()>1e-14))result.degenerate++;
      }
    });
    // The five towers of the clock court leave deliberate gaps for the dial.
    result.sectors = rays.size;
    ensure(rays.size>=(zone===4?8:11),"no horizon details "+rays.size);
    ensure(result.draws===(zone===1?2:1),"batch count");
    ensure(result.windows>=120&&(zone!==1||result.streams>=36),"foundry lights missing");
    ensure(!result.degenerate,"degenerate triangles "+result.degenerate);
    ensure(result.triangles<28000,"over budget "+result.triangles);
    Art.release(ridge);
    ensure(grain===1&&materials===result.draws&&geometry===result.draws,"release counts");
    runs.push(result);
  }
  return runs;
}
async function sound(save){
  const T=THREE;
  await Art.ready();
  const game=new Frost.World(Frost.load(JSON.stringify(save),save.time),()=>{},()=>.514);
  if(!game.beginBoarding())throw Error("boarding unavailable");
  const landscape=Art.prizeDeck.scene(game);
  const scene=new T.Scene();
  scene.fog=new T.Fog(0x274762,34,55);
  scene.add(landscape);
  const view={game,scene,landscape,w:1280,h:800,t:0,focus:{},frozen:true,lens3:{zoom:1},
    gl:{getPixelRatio:()=>1,shadowMap:{}},camera:new T.OrthographicCamera()};
  FrostPursuit.start(view);
  const sky=view.chase.sky;
  const sea=scene.getObjectByName("Living sea"),second=scene.getObjectByName("Outer sound");
  const shelf=scene.getObjectByName("Glacial sound");
  const ice=shelf.geometry.attributes;
  if(shelf.material.uniforms.cracks.value!==sea.material.map ||
     shelf.material.uniforms.tide!==landscape.userData.seaTime)
    throw Error("ice is out of phase with swell");
  const floes=new Set();
  const roots=new Map();
  for (let i=0;i<ice.position.count;i++) {
    const x=ice.position.getX(i), y=ice.position.getY(i), z=ice.position.getZ(i);
    if (!Number.isFinite(x+y+z) || (Math.abs(x)<7.6 && Math.abs(z)<11.8))
      throw Error("ice in the combat footprint");
    const id=ice.sheet.getX(i)+"/"+ice.sheet.getY(i);
    if(ice.sheet.getZ(i))floes.add(id);
    else roots.set(id,Math.min(roots.get(id)??100,y));
  }
  if(roots.size<200 || floes.size<67 || Math.max(...roots.values())>sea.position.y-.54)
    throw Error("unmoored glacial shelf");
  const beacons=landscape.children.filter(o=>o.name==="Gulf beacon");
  if(beacons.length!==2)throw Error("missing harbor lights");
  for (const marker of beacons) {
    const eye=marker.position.clone();
    eye.y=12;
    const ray=new T.Raycaster(eye,new T.Vector3(0,-1,0));
    const stone=ray.intersectObject(shelf,false)[0]?.point;
    if(!stone || stone.y<marker.position.y-1.97 || stone.y>marker.position.y+.01)
      throw Error("lighthouse misses the outcrop");
  }
  const triangles=shelf.geometry.index.count/3;
  if(triangles>24000)throw Error("ice budget "+triangles);
  let disposed=0;
  sea.material.map.addEventListener("dispose",()=>disposed++);
  const a=new T.Vector3(),b=new T.Vector3();
  let tested=0;
  for(const [w,h] of [[960,600],[1680,720],[2560,1440]]){
    view.w=w;view.h=h;
    for(const z of [-8.92,-3.51,3.5,8.92])for(const x of [-5,0,5]){
      game.h.x=x;game.h.z=z;
      for(let i=0;i<16;i++){
        view.t+=1/60;
        FrostChase.orbit(view.chase,57,3);
        FrostPursuit.step(view,1/60);
        scene.updateMatrixWorld();
        sea.getWorldPosition(a);second.getWorldPosition(b);
        if(b.y>=a.y-.54 || b.x!==x || b.z!==z || sky.position.y!==a.y)
          throw Error("painted sound covers wave trough "+a.y+" / "+b.y);
        tested++;
      }
    }
  }
  FrostPursuit.stop(view);
  Art.release(scene);
  if(disposed!==1)throw Error("sea noise lifetime "+disposed);
  return {tested,wave:a.y,sound:b.y,floes:floes.size,roots:roots.size,triangles};
}
if(require.main===module)desktop("horizon-rigs",async({open,context,check})=>{
  await context.route("**/play.js",r=>r.fulfill({status:200,contentType:"text/javascript",body:""}));
  const p=await open();
  console.table(await p.evaluate(district));
  const {g}=require("./seafarer").career({keys:true,step:16});
  console.log("Camera over waves",await p.evaluate(sound,g.s));
  console.log("Sun tracking the clock",await p.evaluate(court,g.s));
  check();
},{rig:true}).catch(e=>{console.error(e.stack);process.exitCode=1;});
module.exports=district;


async function court(save) {
  const T=THREE;
  const game=new Frost.World(Frost.load(JSON.stringify(save),save.time),()=>{},()=>.51);
  if(!game.enter(4))throw Error("court unavailable");
  const landscape=new T.Group(),scene=new T.Scene();
  scene.fog=new T.Fog(0x281330,34,55);
  scene.add(landscape);
  const view={game,scene,landscape,w:1280,h:800,t:0,focus:{},frozen:true,lens3:{zoom:1},
    gl:{getPixelRatio:()=>1,shadowMap:{}},camera:new T.OrthographicCamera()};
  FrostPursuit.start(view);
  let previous=0,peak=0,wind=0,release=0,night=0;
  for(let i=0;i<880;i++){
    game.step(.025);
    view.t=game.time;
    FrostPursuit.step(view,.025);
    const value=view.chase.sky.userData.air.coverage.value;
    const casting=game.enemies.some(e=>e.intent?.shape==="eclipse");
    const shock=game.danger.some(p=>p.r===3.78);
    if(!Number.isFinite(value)||value<0||value>1)throw Error("umbra out of range");
    if(casting) {
      if(value<previous)throw Error("premature release");
      wind++;
    } else if(shock) {
      if(release&&value>previous)throw Error("reversed release");
      release++;
    } else if(value!==0)throw Error("stale umbra");
    if(Math.abs(value-previous)>.05)throw Error("exposure discontinuity");
    peak=Math.max(peak,value);
    previous=value;
    if(wind&&!night)night=i;
    if(release&&!shock)break;
    if(game.result)throw Error("premature end");
  }
  if(peak<.993||wind<26||release<34||previous!==0)
    throw Error("incomplete cast "+JSON.stringify({wind,release,peak,previous}));
  FrostPursuit.stop(view);
  Art.release(scene);
  return {wind,release,peak,night};
}
