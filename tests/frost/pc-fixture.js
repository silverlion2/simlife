"use strict";
// A private desktop browser profile and an allow-listed local origin. All
// production actions still go through the shipped keyboard and mouse paths.
const assert=require("node:assert/strict");
const fs=require("node:fs");
const http=require("node:http");
const path=require("node:path");
const {chromium}=require("playwright");
const files=require("../../scripts/build-frost");
const root=path.resolve(__dirname,"../..");
const key="simlife.frost.v1";
const mime={
  ".js":"text/javascript",".css":"text/css",".html":"text/html",
  ".png":"image/png",".webp":"image/webp",".mp3":"audio/mpeg"
};
async function desktop(name,run,opts={}) {
  const source=opts.source===true||process.argv.includes("--source");
  const separate=source||opts.rig;
  const base=opts.rig&&!source?path.join(root,"dist/frost"):root;
  const entry=separate?"index.html":"dist/FrostHarbor.html";
  const dir=path.join(root,"artifacts/frost",name);
  fs.mkdirSync(dir,{recursive:true});
  assert(fs.existsSync(path.join(base,entry)),"build the game before running the desktop checks");
  // Keep the document, stylesheet and script manifest together during a
  // long run. A live source edit must not change the software under test.
  const snapshot=new Map(separate?[entry,...files].filter(f=>/\.(js|css|html)$/.test(f)).map(f=>[f,fs.readFileSync(path.join(base,f))]):[]);
  if(separate)require("../../scripts/verify-frost-manifest")(String(snapshot.get(entry)),files,name=>String(snapshot.get(name)));
  const errors=[];
  const server=http.createServer((req,res)=>{
    const url=req.url.split("?")[0];
    if(url==="/favicon.ico")return res.writeHead(204).end();
    if(url==="/empty")return res.writeHead(200,{"content-type":"text/html;charset=utf-8"}).end("<title>Test storage</title>");
    const file=url==="/"?entry:url.slice(1);
    if(url!=="/"&&(!separate||!files.includes(file)))return res.writeHead(404).end();
    const type=mime[path.extname(file)];
    if(!type)return res.writeHead(404).end();
    res.writeHead(200,{"content-type":type+(type.startsWith("text/")?"; charset=utf-8":""),"cache-control":"no-store"});
    if(snapshot.has(file))return res.end(snapshot.get(file));
    fs.createReadStream(path.join(base,file)).on("error",()=>res.destroy()).pipe(res);
  });
  const browser=await chromium.launch({
    executablePath:process.env.SIMLIFE_CHROME_PATH||["/usr/bin/chromium","/usr/bin/google-chrome"].find(fs.existsSync),
    args:opts.rig?["--disable-gpu","--disable-software-rasterizer"]:["--enable-unsafe-swiftshader"]
  });
  let target=null;
  try{
    await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
    const origin="http://127.0.0.1:"+server.address().port+"/";
    const check=()=>assert.deepEqual(errors,[]);
    async function profile() {
      const context=await browser.newContext({
        viewport:{width:opts.width||960,height:opts.height||600},
        deviceScaleFactor:opts.deviceScaleFactor||1,acceptDownloads:true
      });
      context.on("request",req=>{
        if(/^https?:/.test(req.url())&&!req.url().startsWith(origin))errors.push("unexpected network access "+req.url().slice(0,120));
      });
      context.on("page",page=>{
        page.setDefaultTimeout(opts.timeout||90000);
        page.on("pageerror",e=>errors.push(e.stack||e.message));
        page.on("console",m=>{
          if(m.type()==="error"||/VALIDATE_STATUS/.test(m.text()))errors.push(m.text().slice(0,1520));
        });
      });
      return context;
    }
    const context=await profile();
    const open=async(ctx=context,url="")=>{
      const p=await ctx.newPage();
      target=p;
      await p.goto(origin+url);
      return p;
    };
    const shot=async(p,label)=>{
      target=p;
      await p.screenshot({path:path.join(dir,label+".png")});
      check();
      console.log("Checked",label);
    };
    const ready=async p=>{
      target=p;
      for(const selector of ["#loading","#transition"])await p.waitForSelector(selector,{state:"hidden"});
      await require("./arrive")(p);
      check();
    };
    const act=(p,command)=>p.locator('[data-act="'+command+'"]:visible').first().click();
    const saved=p=>p.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
    const file=async(p,fire,label)=>{
      const download=p.waitForEvent("download");
      await fire();
      const item=await download;
      const dest=path.join(dir,label);
      await item.saveAs(dest);
      return dest;
    };
    await run({root,dir,source,browser,context,profile,key,origin,check,open,shot,ready,act,saved,file});
    check();
  } catch(err){
    if(target&&!target.isClosed())await target.screenshot({path:path.join(dir,"failure.png"),timeout:11000}).catch(()=>{});
    if(errors.length)console.error(errors.slice(0,3));
    throw err;
  } finally {
    await browser.close();
    server.close();
  }
}
module.exports=desktop;
