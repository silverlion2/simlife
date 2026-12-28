"use strict";
// Compare the actual fragment coverage on either side of a cardinal
// orbit, in particular the exact +Z camera used when F6 first opens.
const desktop = require("./pc-fixture");
async function verify() {
  await Art.ready();
  const T = THREE, n = 192;
  const gl = new T.WebGLRenderer({ alpha:true, preserveDrawingBuffer:true });
  gl.setSize(n,n,false);
  gl.setClearColor(0,0);
  const camera = new T.OrthographicCamera(-1.25,1.25,1.25,-1.25,.01,72);
  const pixels = new Uint8Array(n*n*4), ctx = gl.getContext();
  const results = [];
  const check = (ok,why) => { if (!ok) throw Error(why); };
  for (const lite of [false,true]) {
    const scene = new T.Scene(), focus = new T.Vector4(0,0,0,0);
    const m = Art.braziers(1,[{x:0,y:-.781,z:0}],lite,1,true,focus);
    scene.add(m);
    const coverage = (x,z) => {
      camera.position.set(x,3,z);
      camera.lookAt(0,0,0);
      gl.render(scene,camera);
      ctx.readPixels(0,0,n,n,ctx.RGBA,ctx.UNSIGNED_BYTE,pixels);
      let total = 0;
      for (let i = 3; i < pixels.length; i += 4) total += pixels[i];
      return total / 255;
    };
    for (const [x,z] of [[0,10],[10,0],[-10,0],[0,-10]]) {
      const solid = coverage(x,z);
      check(solid>1750, "fire disappeared looking down an axis");
      check(Math.abs(coverage(x+.001,z+.001)-solid)<.023*solid, "fire popped during orbit");
      focus.set(-.2*x,-.6,-.2*z,.895);
      const cut = coverage(x,z);
      check(cut > .06*solid && cut < .5*solid, "flame concealed a sentry");
      focus.set(.2*x,.6,.2*z,.895);
      check(Math.abs(coverage(x,z)-solid)<1, "flame behind the sentry was cut");
      focus.w = 0;
      results.push([lite,x,z,Math.round(solid),Math.round(cut)]);
    }
    Art.release(scene);
  }
  gl.dispose();
  return results;
}
desktop("watchfire-axis", async ({ context, open, check }) => {
  await context.route("**/play.js", r=>r.fulfill({status:200,contentType:"text/javascript",body:""}));
  const page = await open();
  console.log("Fire coverage",await page.evaluate(verify));
  check();
},{ source:true,width:192,height:192 }).catch(err=>{
  console.error(err);
  process.exitCode=1;
});
