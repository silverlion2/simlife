"use strict";
// A real street camera must lose the old pier's beacon behind a wall.
// The aerial photograph and the dressing-room miniature keep their glow.
const desktop = require("./pc-fixture");
const assert = require("node:assert/strict");

async function inspect() {
  await Art.ready();
  const T=THREE, scene = new T.Scene();
  const gl=new T.WebGLRenderer({antialias:false,preserveDrawingBuffer:true});
  gl.setSize(160,160);
  const camera=new T.PerspectiveCamera(48,1,.058,176);
  const plan=new T.OrthographicCamera(-3,3,3,-3,.1,105);
  camera.position.z=plan.position.z=9;
  const lamp=Art.beacon({tower:2,style:0});
  lamp.position.y=-lamp.userData.focalHeight;
  const {blaze,lens}=lamp.userData.flare;
  const study=Art.beacon({tower:2,style:0},true);
  const wall = new T.Mesh(new T.PlaneGeometry(14,14),new T.MeshBasicMaterial({color:0}));
  wall.position.z=3;
  scene.add(lamp,wall);
  const ctx=gl.getContext(), pixel=new Uint8Array(4);
  const center=(cam,screen,lit,x=80)=>{
    blaze.visible=lens.visible=lit;
    wall.visible=screen;
    gl.render(scene,cam);
    ctx.readPixels(x,80,1,1,ctx.RGBA,ctx.UNSIGNED_BYTE,pixel);
    return pixel[0]+pixel[1]+pixel[2];
  };
  const metrics={
    regular:center(plan,true,true), clear:center(camera,false,true),
    hidden:center(camera,true,true), dim:center(camera,true,false),
    restored:center(plan,true,true), clearAgain:center(camera,false,true),
    noGlow:center(plan,true,false),
    // A point just beyond the window frame proves the halo survived
    // the glass. The lamp's opaque core can be bright on its own.
    rim:center(camera,false,true,106), glass:center(camera,false,false,106),
    isolated:blaze.material!==lens.material && blaze.material!==study.userData.flare.blaze.material &&
      blaze.material.depthTest && !study.userData.flare.blaze.material.depthTest,
  };
  for (const o of [wall,lamp,study]) Art.release(o);
  gl.dispose();
  return metrics;
}

desktop("beacon-occlusion",async({context,open,check})=>{
  await context.route("**/play.js",r=>r.fulfill({contentType:"text/javascript",body:""}));
  const p=await open();
  const m=await p.evaluate(inspect);
  console.log("Beacon visibility",m);
  check();
  assert(m.isolated && m.regular>m.noGlow+100);
  assert.equal(m.hidden,m.dim);
  assert(m.clear>m.hidden+100 && m.rim>m.glass+5);
  assert.equal(m.regular,m.restored);
  assert.equal(m.clear,m.clearAgain);
},{width:320,height:240,source:true}).catch(e=>{
  console.error(e);
  process.exitCode=1;
});
