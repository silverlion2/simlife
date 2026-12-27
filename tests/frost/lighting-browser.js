"use strict";
// Compare the same color, depth and mechanical pose with both renderers.
// No changes to game scripts or saves are required to take these pictures.
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const {chromium}=require("playwright");
const P=require("./homecoming");
const root=path.resolve(__dirname,"../..");
const files=require("../../scripts/build-frost");
const out=path.join(root,"artifacts/frost/lighting");
async function bench(){
  await Art.ready();
  const A=Art.lighting;
  const T=THREE;
  const gl=new T.WebGLRenderer({alpha:true,preserveDrawingBuffer:true});
  const check=(ok,what)=>{if(!ok)throw Error(what)};
  const ctx=gl.getContext();
  const view={gl,quality:"fine",software:true};
  gl.setSize(624,351,false);
  const cam=new T.OrthographicCamera(-3.12,3.12,1.755,-1.755,.01,40);
  const eye=new T.PerspectiveCamera(38,16/9,.05,64);
  for(const c of [cam,eye]){
    c.position.set(0,2.66,4.9);
    c.lookAt(0,.48,0);
    c.updateMatrixWorld();
  }
  const scene=new T.Scene();
  scene.background=new T.Color(0x1e2640);
  function put(geo,color,x,y,z,power=1){
    const material=new T.MeshBasicMaterial({color});
    material.color.multiplyScalar(power);
    const o=new T.Mesh(geo,material);
    o.position.set(x,y,z);
    scene.add(o);
    return o;
  }
  put(new T.BoxGeometry(12,1,13),0x676767,0,-.5,-.5);
  put(new T.BoxGeometry(1.17,1.3,1),0x696969,0, .65,0);
  const bright=put(new T.TorusGeometry(.45,.048,36,96),0xff872c,1.82,1,0,2.6);
  const cold=put(new T.SphereGeometry(.21,48,32),0x4eb9ff,-1.72,.81,.5,2.61);
  const baseline={textures:0,geometries:0};
  const data=()=>{
    const bytes=new Uint8Array(ctx.drawingBufferWidth*ctx.drawingBufferHeight*4);
    ctx.readPixels(0,0,ctx.drawingBufferWidth,ctx.drawingBufferHeight,ctx.RGBA,ctx.UNSIGNED_BYTE,bytes);
    check(ctx.getError()===ctx.NO_ERROR,"invalid GL state");
    return bytes;
  };
  const photo=()=>gl.domElement.toDataURL("image/png").split(",")[1];
  const images={};
  const stats=[];
  check(A.enabled(view),"software WebGL 2 context must provide the precision path for this test");
  check(!A.enabled({...view,quality:"auto"}),"cached path bypasses lighting");
  check(!A.enabled({...view,quality:"fast",software:false}),"fast bypasses lighting");
  check(!A.enabled({...view,gl:{extensions:{has:()=>false}}}),"no floating framebuffer");
  for(const camera of [cam,eye]){
    const angle=camera===cam?"ortho":"perspective";
    gl.render(scene,camera);
    const raw=data();
    if(camera===cam)Object.assign(baseline,gl.info.memory);
    images[angle+"-before"]=photo();
    A.render(view,scene,camera);
    const edited=data();
    images[angle+"-after"]=photo();
    check(!gl.getRenderTarget(),"target not restored");
    const range=(p,r,z)=>new T.Vector3(p,r,z).project(camera);
    const sample=(buf,pos)=>{
      const x=Math.floor((pos.x+1)*312),y=Math.floor((pos.y+1)*175.5);
      const k=(y*624+x)*4;
      return Array.from(buf.slice(k,k+3));
    };
    const delta=(pos,channel=0)=>sample(edited,pos)[channel]-sample(raw,pos)[channel];
    const edge=delta(range(.628,0,.23));
    const flat=delta(range(.97,0,.32));
    const warmth=delta(range(bright.position.x+.521,1,0));
    const blue=delta(range(cold.position.x+.261,.81,.5),2);
    const vivid=sample(edited,range(-1.72,.81,.5));
    const middle=sample(edited,range(0,.71,.501));
    stats.push({angle,edge,flat,warmth,blue,vivid,middle});
    check(edge<=-3 && edge<flat-2,"contact does not darken: "+JSON.stringify(stats));
    check(flat>=-4,"occlusion bleeding: "+JSON.stringify(stats));
    check(warmth>3&&blue>3,"colored glows lost: "+JSON.stringify(stats));
    check(vivid[2]>vivid[0]+40&&middle[0]>=90&&Math.abs(middle[1]-middle[2])<=2,"lost colors");
    A.render(view,scene,camera);
    check(data().every((n,i)=>n===edited[i]),"lighting moved without a simulation step");
    A.release(view);
    check(gl.info.memory.textures===baseline.textures && gl.info.memory.geometries===baseline.geometries,
      "surface leak: "+JSON.stringify({baseline,after:gl.info.memory}));
  }
  for(const [w,h] of [[321,182],[482,271],[1,1],[128,72]]){
    gl.setSize(w,h,false);
    A.render({...view,software:false,quality:"auto"},scene,cam);
    check(data().some(n=>n>0),"empty resized view");
  }
  const target=new T.WebGLRenderTarget(311,175,{colorSpace:T.SRGBColorSpace});
  gl.setRenderTarget(target);
  A.render(view,scene,eye);
  check(gl.getRenderTarget()===target,"export target lost");
  const pixels=new Uint8Array(311*175*4);
  gl.readRenderTargetPixels(target,0,0,311,175,pixels);
  gl.setRenderTarget(null);
  check(ctx.getError()===ctx.NO_ERROR && pixels.some(n=>n>0),"invalid export");
  target.dispose();
  A.release(view);
  A.render({...view,software:false,quality:"fast"},scene,cam);
  check(gl.info.memory.textures===baseline.textures,"fast path allocated textures");
  Art.release(scene);
  gl.dispose();
  return {stats,images};
}
async function realWorld({save,zone,angle,quality}) {
  // Use the existing world camera and the same actual actors as the playable
  // stages. A second canvas is the ordinary labels layer, excluded from both.
  let seed=929;
  const game=new Frost.World(Frost.load(JSON.stringify(save),save.time),()=>{},
    ()=> (seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  if(zone>=0&&!game.enter(zone))throw Error("cannot enter "+zone);
  for(let t=0;t<68;t++)game.step(.025);
  const canvas=document.createElement("canvas");
  const view=new FrostView(game,canvas,document.createElement("canvas"));
  view.qualityMode(quality==="fine"?2:1);
  if(angle==="chase")FrostPursuit.start(view);
  view.draw(.025,true);
  if(view.song)view.song.draw(view.t);
  if(view.fire){
    // The wooded court uses seven individual iron baskets. The foundry
    // and ice court retain all twelve paired posts. Count actual sources
    // as well as instances, so a missing or duplicated fire will fail.
    const posts=view.landscape.children.find(o=>o.userData.firepots)?.userData.firepots;
    if(!posts||posts.length!==view.fire.count||new Set(posts.map(o=>o.x+"/"+o.z)).size!==posts.length||
         (zone===0 ? posts.length!==7 : zone===1||zone===2 ? posts.length!==12 : posts.length<9))
      throw Error("fire baskets "+zone+" "+posts?.length+" / "+view.fire.count);
    view.fire.userData.time.value=game.time;
  }
  const {gl,scene,camera}=view;
  view.landscape.visible=true;
  scene.background=scene.fog.color;
  const size=gl.getDrawingBufferSize(new THREE.Vector2());
  const snap=()=>canvas.toDataURL("image/png").split(",")[1];
  const state=JSON.stringify(game.s);
  const name=zone+"-"+angle;
  const images={};
  const stats={name,size:[size.x,size.y]};
  if(zone===2) {
    // WebGLRenderer allocates VBOs lazily the first time a mesh enters
    // the frustum. Upload the rest of the courtyard before measuring.
    const culled=[];
    scene.traverse(o=>{if(o.frustumCulled){culled.push(o);o.frustumCulled=false}});
    gl.render(scene,camera);
    for(const o of culled)o.frustumCulled=true;
  }
  gl.shadowMap.needsUpdate=true;
  gl.render(scene,camera);
  images[name+"-before"]=snap();
  stats.draws=gl.info.render.calls;
  stats.triangles=gl.info.render.triangles;
  stats.direct={...gl.info.memory};
  const probe=quality==="auto"?{gl,software:false,quality}:view;
  if(!Art.lighting.enabled(probe))throw Error("lighting not enabled");
  Art.lighting.render(probe,scene,camera);
  images[name+"-after"]=snap();
  stats.lit={...gl.info.memory};
  const c=gl.getContext();
  if(c.getError()!==c.NO_ERROR || images[name+"-before"]===images[name+"-after"]) throw Error("shader failed");
  if(zone===2 && view.chase) {
    // Rebuild the reflection under whip pans and reversal. No world step.
    for(const [j,dx] of [499,-602,907,-1103,811,-512].entries()){
      FrostChase.orbit(view.chase,dx,j%2?21:-19);
      view.cameraStep(.37);
      Art.lighting.render(view,scene,camera);
      if(c.getError()!==c.NO_ERROR || gl.getRenderTarget())throw Error("orbit target leak");
      if(gl.info.memory.textures!==stats.lit.textures)throw Error("pan reallocated textures");
      if(!j || j===4)images[name+"-orbit"+j]=snap();
    }
    if(images[name+"-orbit0"]===images[name+"-orbit4"])throw Error("orbit did not change");
  }
  Art.lighting.release(view);
  view.paving?.dispose();
  stats.released={...gl.info.memory};
  if(stats.released.textures!==stats.direct.textures||stats.released.geometries!==stats.direct.geometries)
    throw Error("leak "+JSON.stringify(stats));
  if(JSON.stringify(game.s)!==state)throw Error("renderer altered save");
  if(view.chase)FrostPursuit.stop(view);
  gl.dispose();
  view.studio?.dispose();
  return {images,stats};
}
async function run(){
  fs.mkdirSync(out,{recursive:true});
  const b=await chromium.launch({
    executablePath:process.env.SIMLIFE_CHROME_PATH||["/usr/bin/chromium","/usr/bin/google-chrome"].find(fs.existsSync),
    args:["--enable-unsafe-swiftshader"]
  });
  try{
    const p=await b.newPage({viewport:{width:1088,height:612}});
    const errors=[];
    p.on("pageerror",e=>errors.push(e.message));
    p.on("console",m=>{
      if(m.type()==="error"||/VALIDATE_STATUS|常规光照/.test(m.text()))
        errors.push(m.text().slice(0,1788));
    });
    const html=fs.readFileSync(path.join(root,"index.html"),"utf8").replace(/<script src="js\/frost\/play.js"><\/script>/,"");
    await p.route("**/*",route=>{
      const file=new URL(route.request().url()).pathname.slice(1);
      if(!file)return route.fulfill({contentType:"text/html",body:html});
      if(!files.includes(file))return route.abort();
      return route.fulfill({path:path.join(root,file)});
    });
    const collect=async promise=>{
      const {stats,images}=await promise.catch(e=>{throw Error(errors[0]||e.stack)});
      if(errors.length)throw Error(errors[0]);
      console.log(stats);
      for(const [key,v] of Object.entries(images))fs.writeFileSync(path.join(out,key+".png"),Buffer.from(v,"base64"));
    };
    await p.goto("http://lighting.invalid/");
    assert.deepEqual(errors,[]);
    await collect(p.evaluate(bench));
    if(!process.argv.includes("--bench")){
      const save=P.voyage(3,undefined,undefined,false,true).s;
      for (const [zone,angle,quality] of process.argv.includes("--pan") ? [[2,"chase","fine"]] : [[0,"overhead","auto"],[0,"chase","fine"],[1,"chase","fine"],[2,"chase","fine"],[7,"chase","fine"],[-1,"overhead","fine"]])
        await collect(p.evaluate(realWorld,{save,zone,angle,quality}));
    }
    console.log("PASS desktop depth contact, colored highlights, scene images and release");
  }finally{await b.close()}
}
run().catch(e=>{process.exitCode=1;console.error(e.stack)});
