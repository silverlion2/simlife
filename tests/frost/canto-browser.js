"use strict";
// Exercise a complete keyboard crossing in Chromium. Fixtures end at the
// previous campaign ending. All three locks are fought in the live client.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const http = require("node:http");
const path = require("node:path");
const {chromium} = require("playwright");
const F = require("../../js/frost/model");
const C = require("../../js/frost/canto");
const P = require("./homecoming");
const root = path.resolve(__dirname,"../..");
const key = "simlife.frost.v1";
const dir = path.join(root,"artifacts/frost/canto");
const source = process.argv.includes("--source");
const cinema = process.argv.includes("--replay");
const filmFrames=process.argv.includes("--frames");
const pageFile=source?"index.html":"dist/FrostHarbor.html";

function profile(){
  const g=P.voyage(3,undefined,undefined,false,true);
  assert(g.town&&g.s.saga.ending);
  assert.equal(C.total(g.s),0);
  if(cinema) {
    assert(g.enter(C.zone));
    assert.equal(P.duel(g,false),"victory");
    g.home();
  }
  const s=F.load(JSON.stringify(g.s),g.s.time);
  // Simulate upgrading a previous save, including absent nested defaults.
  if(!cinema) {
    delete s.bookmark;
    delete s.canto;
    delete s.tideworks;
  }
  return s;
}

async function run() {
  const s=profile();
  fs.mkdirSync(dir,{recursive:true});
  assert(fs.existsSync(path.join(root,pageFile)),"build the client before this check");
  const mime={
    ".js":"text/javascript",".css":"text/css",".html":"text/html",
    ".png":"image/png",".webp":"image/webp",".mp3":"audio/mpeg"
  };
  const server=http.createServer((req,res)=>{
    const request=req.url.split("?")[0];
    if(request==="/favicon.ico")return res.writeHead(204).end();
    const entry=request==="/"?pageFile:request.slice(1);
    if(request!=="/"&&(!source||!/^\/(?:js|vendor|css|assets)\/[\w./-]+$/.test(request)))return res.writeHead(404).end();
    const file=path.join(root,entry);
    if(!file.startsWith(root+path.sep)||!mime[path.extname(file)]||!fs.existsSync(file))
      return res.writeHead(404).end();
    res.writeHead(200,{"Content-Type":mime[path.extname(file)]+"; charset=utf-8"});
    fs.createReadStream(file).pipe(res);
  });
  const browser=await chromium.launch({
    executablePath:process.env.SIMLIFE_CHROME_PATH||["/usr/bin/chromium","/usr/bin/google-chrome"].find(fs.existsSync),
    args:["--enable-unsafe-swiftshader"]
  });
  let page,section="boot";
  const errors=[];
  try {
    await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
    const origin="http://127.0.0.1:"+server.address().port+"/";
    page=await browser.newPage({viewport:filmFrames?{width:1600,height:1000}:{width:960,height:600},acceptDownloads:true});
    page.on("pageerror",e=>errors.push(e.stack||e.message));
    page.on("request",req=>{
      const url=req.url();
      if(/^https?:/.test(url)&&!(source?url.startsWith(origin):url===origin))errors.push(url.slice(0,117));
    });
    page.on("console",m=>{
      if(m.type()==="error"||m.text().includes("VALIDATE_STATUS"))errors.push(m.text().slice(0,1189));
    });
    page.setDefaultTimeout(90000);
    await page.addInitScript(({s,key,fine})=>{
      if(localStorage.getItem(key))return;
      s.time=Date.now();
      localStorage.setItem(key,JSON.stringify(s));
      localStorage.setItem("frost.quality",fine?"fine":"fast");
    },{s,key,fine:filmFrames});
    const clean=()=>assert.deepEqual(errors,[],section+" console");
    const frame=()=>page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done(true)))));
    const ready=async()=>{
      await page.waitForSelector("#loading",{state:"hidden",timeout:260000});
      await require("./arrive")(page);
      await page.waitForSelector("#transition",{state:"hidden"});
      await frame();
      clean();
    };
    const save=async()=>{
      const data=await page.evaluate(k=>localStorage.getItem(k),key);
      const state=JSON.parse(data);
      return F.load(data,state.time);
    };
    const keypress=k=>page.keyboard.press(k);
    const act=k=>page.locator('[data-act="'+k+'"]:visible').first().click();
    const picture=async name=>{
      await page.screenshot({path:path.join(dir,name+".png")});
      clean();
      console.log("Checked",name);
    };
    const visible=selector=>page.locator(selector).first().isVisible();
    await page.goto(origin);
    await ready();
    const first=await save();
    assert.equal(first.level,s.level);
    assert.deepEqual(first.equip,s.equip);
    await keypress("F1");
    await keypress("Digit5");
    if(!cinema) {
      section="binder";
      await act("leafMark");
      assert.equal((await save()).bookmark,4);
      await keypress("F1");
      await keypress("F1");
      assert(await visible('[data-act="leafRank:1"]'));
      assert(await page.locator('[data-act="leafRank:3"]').isDisabled());
      await picture("coda");
      await act("leafGo:side");
      await act("leafWhale");
      await frame();
      await picture("harness");
      await keypress("Escape");
      if(!(await visible('#veil')))await keypress("F1");
      if(!(await visible('[data-act="leafGo:primary"]')))await act("leafBack");
      await keypress("Digit5");
      await act("leafGo:primary");
      section="crossing";
      await page.waitForSelector("#place.starfall #bossMeter:visible");
      await ready();
      await keypress("Tab");
      await picture("first-lock");
      await keypress("F2");
      await frame();
      assert.equal(await page.locator("#battleCam").getAttribute("aria-pressed"),"true");
      await picture("look-up");
      await keypress("F2");
      await keypress("F1");
      await frame();
      const before=await page.locator("#health span").textContent();
      await frame();
      assert.equal(await page.locator("#health span").textContent(),before);
      await keypress("F1");
      const phases=new Set();
      await page.keyboard.down("KeyJ");
      const until=Date.now()+485000;
      let counter=0;
      try{
        for(;;){
          const state=await page.evaluate(()=>{
            const label=id=>document.querySelector(id)?.textContent||"";
            return {
              screen:!document.querySelector("#veil").hidden,
              film:!document.querySelector("#whaleFilm").hidden,
              hp:label("#health span").match(/\d+/g)?.map(Number),
              phase:label("#place b"),
              stay:label("#bossMeter span"),
              report:label("#place small")
            };
          });
          if(state.film||state.screen)break;
          assert(Date.now()<until,"the crossing stalled "+JSON.stringify(state));
          clean();
          const phase=C.names.findIndex(n=>state.phase.includes(n));
          if(phase>=0&&!phases.has(phase)){
            phases.add(phase);
            if(phase)await picture("lock-"+(phase+1));
          }
          if(counter%14===0)console.log(section,state.phase,state.stay,state.hp);
          if(state.hp?.[0]<.46*state.hp?.[1])await keypress("KeyF");
          if(counter%4===0)await keypress("KeyX");
          for(const k of ["KeyQ","KeyR","KeyE"])await keypress(k);
          counter++;
          await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>r(true))));
        }
      }finally{
        await page.keyboard.up("KeyJ");
      }
      assert.deepEqual([...phases],[0,1,2]);
      assert(await visible("#whaleFilm"),"the first clear opens the movie");
    }else {
      await act("leafGo:extra");
      await act("leafFilm");
    }
    section="release";
    await page.waitForSelector("#whaleFilm:visible");
    await frame();
    const earned=await save();
    assert.deepEqual(earned.canto.wins,[1,0,0]);
    assert.equal(earned.canto.lamp,1);
    assert(earned.canto.best[0]>0);
    await keypress("KeyP");
    await frame();
    assert.equal(await page.locator('[data-film="hold"]').getAttribute("aria-pressed"),"true");
    const lens=()=>page.locator("#whaleFilm i").evaluate(node=>node.style.transform);
    const at=await lens();
    await frame();
    assert.equal(await lens(),at);
    for(let j=0;j<11;j++)await keypress("ArrowRight");
    await frame();
    assert.notEqual(await lens(),at);
    await picture("reflection");
    const download=page.waitForEvent("download");
    await keypress("F3");
    const file=await download;
    assert.match(file.suggestedFilename(),/^霜港-鲸歌-/);
    const still=path.join(dir,"freedom.png");
    await file.saveAs(still);
    const png=fs.readFileSync(still);
    assert.equal(png.toString("ascii",1,4),"PNG");
    assert(png.length>30000,"world image has pixels");
    await keypress("KeyP");
    await page.waitForSelector("#whaleFilm",{state:"hidden",timeout:185000});
    clean();
    if(!cinema) {
      assert.match(await page.locator("#title").textContent(),/解缚/);
      assert.equal(await page.locator(".cantor-stats span").count(),4);
      await picture("victory");
      await act("leafFilm");
      await frame();
      await keypress("Escape");
      await act("leafReturn");
      await ready();
    }
    section="lamps";
    assert(await visible('[data-act="leafLamp:1"]'));
    assert(await page.locator('[data-act="leafLamp:3"]').isDisabled());
    await act("leafLamp:0");
    assert.equal((await save()).canto.lamp,0);
    await act("leafLamp:1");
    await act("leafFilm");
    await frame();
    await page.locator('[data-film="skip"]').click();
    await act("leafHarbor");
    await ready();
    const later=await save();
    assert.deepEqual(later.canto,earned.canto);
    assert.equal(later.saga.dust,earned.saga.dust);
    assert.deepEqual(later.equip,earned.equip);
    await picture("beacons");
    await page.reload();
    await ready();
    assert.deepEqual((await save()).canto,earned.canto);
    await keypress("F1");
    await keypress("Digit5");
    await act("leafRank:2");
    await picture("unlock");
    console.log("Canto PC keyboard, combat, reel and save passed",earned.canto);
  }catch(e){
    console.error(section,errors.slice(0,3));
    if(page)await page.screenshot({path:path.join(dir,"failure.png"),timeout:12000}).catch(()=>{});
    throw e;
  }finally{
    await browser.close();
    server.close();
  }
}
run().catch(e=>{console.error(e.stack);process.exitCode=1;});
