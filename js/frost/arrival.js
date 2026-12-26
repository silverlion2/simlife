"use strict";
// One draft, one actual campaign. All stat lines come from the selected
// weapon profile including a saved balance, discipline and masteries.
const FrostArrival=(()=>{
  const W=FrostWrit,A=FrostArsenal,L=FrostLikeness;
  const arrows=`<svg viewBox="0 0 70 22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.25">
       <path d="M12 4Q2 7 2 12q1 7 24 8m18 0q21-1 24-8-1-5-9-8M7 3l5 1-1 5m52-6-4 1 1 5"/>
       <path d="m35 3 2 6 6 2-6 2-2 6-2-6-6-2 6-2z" fill="currentColor"/></svg>`;
  const emblem=`<svg viewBox="0 0 60 87" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5">
    <path d="m30 2 7 17-7 13-7-13zM16 14l-5 18 9 26 10 14 10-14 9-26-5-18m-15 16v43M2 28l7 26 21 30 21-30 7-26"/>
    <path fill="currentColor" d="m29 7 2 24 13 5-13 4-2 21-2-21-11-4 11-5z"/></svg>`;
  const ink=value=>"#"+Number(value).toString(16).padStart(6,"0");
  const choices=(list,kind,output,disabled=false)=>list.map((v,i)=>{
    const title=Array.isArray(v)?v[0]:v.label;
    return `<button type="button" aria-label="${title}" title="${title}" data-inlet="${kind}:${i}" aria-pressed="false"${disabled?" disabled":""}>${output(v,i)}</button>`;
  }).join("");
  const mounts=["整备","背绣","持兵礼","试招定格"];
  const focal=["广角","标准","长焦"];
  const anchor=["左","中","右"];
  const reference={pose:0,phase:14,yaw:0,side:1,lens:1};
  // Camera settings live on this PC only. There is no reference to a hero,
  // save, draft or inventory here. Reject partial, stale and coercible data.
  const positions={pose:3,phase:180,yaw:359,side:2,lens:2};
  const localFrame="simlife.frost.pier.view.v1";
  function viewfinder(raw){
    try{
      const data=JSON.parse(raw);
      if(data&&!Array.isArray(data)&&Object.keys(data).length===5&&
        Object.entries(positions).every(([k,n])=>Number.isInteger(data[k])&&data[k]>=0&&data[k]<=n))return data;
    }catch{}
    return {...reference};
  }
  function plate(){
    return `<section id="pierPlate" aria-label="东码头取景" hidden>
      <header>
        <div>
          <strong>东码头</strong>
          <span id="pierStatus" role="status"></span>
        </div>
        <div>
          <button data-inlet="quiet" title="按 H 或双击画面恢复界面">隐藏界面 <kbd>H</kbd></button>
          <button data-inlet="saveFrame" id="pierCopy">留影 <kbd>F3</kbd></button>
          <button data-inlet="returnView">返回 <kbd>Esc</kbd></button>
        </div>
      </header>
      <footer>
        <nav aria-label="姿势">${mounts.map((name,i)=>
          `<button data-inlet="stance:${i}" aria-pressed="false" title="数字键 ${i+1}">${name}</button>`).join("")}
        </nav>
        <button data-inlet="turn" id="pierTurn" title="拖动骑士旋转，A、D 微调">
          ${arrows}<span></span>
        </button>
        <label id="pierSeek">
          <output for="pierMoment"></output>
          <input type="range" min="0" max="180" step="1" id="pierMoment" aria-label="试招进度" />
        </label>
        <div>
          <button data-inlet="side" id="pierSide" title="骑士在画面中的位置"></button>
          <button data-inlet="lens" id="pierLens" title="用滚轮切换焦段，保持全身入镜"></button>
          <button data-inlet="recenter">复位 <kbd>R</kbd></button>
        </div>
      </footer>
    </section>`;
  }
  // The first visit stays a choice of weapon and face. Only an existing
  // campaign with a saved outfit gets this row, on the same clothing page.
  function sheets(g,fresh){
    const pages=g.s.kits.livery?.pages;
    if(fresh||!pages?.some(Boolean))return "";
    const options=[{name:"随实装"},...pages].map((p,i)=>{
      if(!p||i&&!FrostLivery.nameOK(p.name))return "";
      const title=p.name.length>4?p.name.slice(0,2)+"…"+p.name.at(-1):p.name;
      const mark=i?`<span aria-hidden="true">${["Ⅰ","Ⅱ","Ⅲ"][i-1]}</span>`:"";
      const label=i?"第 "+i+" 页 · "+p.name+(p.memory?" · 随页换妆":" · 保留本人妆饰"):"实装外观，保留本人妆饰";
      return `<button type="button" data-inlet="outfit:${i-1}" aria-pressed="false" title="${label}" aria-label="${label}">${mark}${title}</button>`;
    });
    return `<div class="entry-outfits" role="group" aria-label="造型册，选择后预览全身">${options.join("")}</div>`;
  }
  function template(g,fresh,d){
    const weapons=choices(W.weapons,"blade",({id,name})=>{
      const piece=g.s.equip[0];
      const replica=A.styled(piece,id,A.profile(piece).dye);
      return FrostArmory.icon(replica,g.s.tide)+`<span>${name}</span>`;
    });
    const faces=choices(W.presets,"look",v=>v.label);
    const cape=choices(A.dyes,"cape",(v,i)=>`<i style="--lustre:${ink(v[2])};--cloth:${ink(v[4])}"></i>`,d.covered);
    return `<div class="entry-stage" id="eastPier"></div>
      <div class="entry-vignette"></div>
      <article class="entry-desk">
        <header>
          <div class="entry-mark">${emblem}<span>霜港</span></div>
          <h1 id="entryGame">烬誓</h1>
          <p>${fresh?"三十天前，七艘船消失在雾里。<br>今夜，霜港的守灯人回来了。":"潮汐一日两次。远行从这座码头出发。"}</p>
        </header>
        <div class="entry-fitting">
          <nav aria-label="整备">
            <button data-inlet="rack" aria-controls="entryRack" aria-pressed="true" title="按 1 至 7 选兵器，或用方向键切换">兵器</button>
            <button data-inlet="portrait" aria-controls="entryLook" aria-pressed="false" title="按 C 切换整备页">容貌与衣装</button>
            <button data-inlet="reset" title="还原此次预览">重置</button>
          </nav>
          <section id="entryRack" aria-label="选择手中兵器">
            <div class="entry-weapons" role="group" aria-label="1 到 7 切换武器">${weapons}</div>
            <div aria-live="polite" class="entry-cut">
              <h2><b id="entryWeapon"></b><small id="entryTrait"></small></h2>
              <p id="entryHint"></p>
              <div class="entry-stats" id="entryNumbers"></div>
            </div>
          </section>
          <section id="entryLoad" aria-label="确认存档" inert>
            <h2><span id="entryTraveler"></span><span id="entryRank"></span></h2>
            <time id="entryDate"></time>
            <div class="entry-record"><span id="entryProgress"></span><span id="entryHarbor"></span></div>
            <p>确认后回到这座港城，同时结算离线远征。<br>原存档文件会保留。</p>
            <button data-inlet="back">返回试装　<kbd>Esc</kbd></button>
          </section>
          <section id="entryLook" aria-label="登记守灯人" inert>
            <label for="entryName"><span>称呼</span>
              <input id="entryName" type="text" spellcheck="false" autocomplete="off" maxlength="24" placeholder="烬誓骑士" aria-describedby="entryAlert"/></label>
            <div class="entry-looks" role="group" aria-label="面貌预设">${faces}</div>
            ${sheets(g,fresh)}
            <div class="entry-cloth"><button data-inlet="helm" id="entryHelm"></button><span id="entryDye"></span></div>
            <div class="entry-swatches" role="group" aria-label="披风染色">${cape}</div>
          </section>
        </div>
        <div class="entry-actions">
          <button data-inlet="apply" id="entryDepart"><span>${fresh?"踏入霜港":"确认换装"}</span><kbd>Enter</kbd></button>
          <div role="status" id="entryAlert"></div>
        </div>
      </article>
      <div class="entry-corner">
        <button data-inlet="compose" id="entryCompose" aria-controls="pierPlate">取景 <kbd>P</kbd></button>
        <button data-inlet="snap" id="entryPhoto">留影 <kbd>F3</kbd></button>
        ${fresh?`<button data-inlet="restore">导入存档</button><input id="entryFile" type="file" accept=".json,application/json" hidden aria-label="导入霜港存档">`:`<button data-inlet="cancel">返回 <kbd>Esc</kbd></button>`}
      </div>
      <div class="entry-move">
        <button data-inlet="rotate" aria-label="旋转到下一面" title="拖动骑士旋转，滚轮拉近">${arrows} <span>拖动旋转</span></button>
        <button data-inlet="trial">试招 <kbd>空格</kbd></button>
      </div>${plate()}`;
  }
  function open(view,fresh,api){
    const g=view.game,root=document.getElementById("entryHaven");
    let d=W.open(g),visual=null,portrait=false,active=true,hold=null,tabbed=false;
    let fitting=false,recall="";
    if(!d||!root.hidden)return null;
    root.hidden=false;
    document.getElementById("game").inert=true;
    root.innerHTML=template(g,fresh,d);
    const $=q=>root.querySelector(q);
    const backdrop=document.getElementById("loadingVista").cloneNode(false);
    backdrop.id="entryVista";
    root.prepend(backdrop);
    const pier=$("#eastPier"),name=$("#entryName"),message=$("#entryAlert");
    name.value=d.name;
    let opened=false,failed=false,transfer=null,revision=0;
    const file=$("#entryFile");
    // A still is an alternate camera over this very draft. Closing it
    // returns to the same tab and never confirms a character or import.
    const plateBox=$("#pierPlate"),moment=$("#pierMoment");
    let settings=null,quiet=false,drag=0,queued=null;
    const caption=()=>settings.pose===3
      ? "左右键逐帧，拖动骑士旋转，滚轮切换镜位。"
      : "左右键选姿势，拖动骑士旋转，滚轮切换镜位。";
    function frameStatus(text=""){
      if(settings)$("#pierStatus").textContent=text||caption();
    }
    function clearFrame(){
      if(queued!==null)cancelAnimationFrame(queued);
      queued=null;
      settings=null;quiet=false;hold=null;
      delete root.dataset.framing;
      plateBox.hidden=true;
      for(const el of [$(".entry-desk"),$(".entry-corner"),$(".entry-move")])el.inert=false;
    }
    function drawFrame(){
      if(queued!==null)cancelAnimationFrame(queued);
      queued=null;
      if(!active||!settings||!visual)return;
      try{visual.frame(settings);}
      catch(error){console.warn("Pier framing unavailable",error);freeze();}
    }
    function refreshFrame(sliding=false){
      if(!settings)return;
      root.dataset.framing=quiet?"quiet":"edit";
      plateBox.hidden=quiet;
      for(const button of plateBox.querySelectorAll("[data-inlet^='stance:']"))
        button.setAttribute("aria-pressed",String(button.dataset.inlet==="stance:"+settings.pose));
      const study=settings.pose===3;
      if(document.activeElement===(study?$("#pierTurn"):moment)){
        root.focus({preventScroll:true});tabbed=false;
      }
      $("#pierTurn").hidden=study;
      $("#pierTurn span").textContent=settings.yaw?settings.yaw+"°":"旋转";
      $("#pierSeek").hidden=!study;
      moment.value=String(settings.phase);
      const phase="第"+["一","二","三"][Math.min(2,Math.floor(settings.phase/60))]+"式";
      $("#pierSeek output").textContent=phase;
      moment.setAttribute("aria-valuetext",phase+"，进度 "+Math.round(100*settings.phase/180)+"%");
      $("#pierLens").innerHTML=focal[settings.lens]+" <kbd>V</kbd>";
      $("#pierSide").innerHTML="位置 · "+anchor[settings.side]+" <kbd>Q</kbd>";
      frameStatus();
      if(sliding)queued??=requestAnimationFrame(drawFrame);
      else drawFrame();
    }
    function enterFrame(){
      if(!visual)return;
      let raw;
      try{raw=localStorage.getItem(localFrame);}catch{}
      settings=viewfinder(raw);
      hold=null;quiet=false;tabbed=false;
      root.focus({preventScroll:true});
      for(const el of [$(".entry-desk"),$(".entry-corner"),$(".entry-move")])el.inert=true;
      refreshFrame();
    }
    function leaveFrame(){
      if(!settings)return;
      try{localStorage.setItem(localFrame,JSON.stringify(settings));}catch{}
      clearFrame();
      root.focus({preventScroll:true});tabbed=false;
      try{visual.frame(null);}
      catch(error){console.warn("Pier reset unavailable",error);freeze();}
    }
    function adjustFrame(key,n){
      switch(key){
        case "returnView":
        case "compose":return leaveFrame();
        case "saveFrame":
        case "snap":return snap();
        case "quiet":
          quiet=!quiet;
          root.focus({preventScroll:true});tabbed=false;
          root.dataset.framing=quiet?"quiet":"edit";
          plateBox.hidden=quiet;
          return;
        case "stance":
          if(!Number.isInteger(n)||!mounts[n])return;
          settings.pose=n;settings.yaw=0;
          break;
        case "side":settings.side=(settings.side+1)%3;break;
        case "lens":settings.lens=(settings.lens+(n<0?2:1))%3;break;
        case "turn":settings.yaw=(settings.yaw+(Number.isFinite(n)?Math.round(n):90)+36000)%360;break;
        case "seek":
          if(settings.pose!==3||!Number.isInteger(n))return;
          settings.phase=Math.min(180,Math.max(0,n));
          break;
        case "recenter":settings={...reference};break;
        default:return;
      }
      refreshFrame(key==="turn"||key==="seek");
    }
    name.onchange=()=>correct();
    const prompt=()=>transfer?"只预览了这份存档，尚未写入本机。":recall||
      (portrait?"入港后按 I，细调眉眼、发色和装束。":"进城后仍可在背包里免费更换兵器。");
    const announce=(text="",bad=false)=>{
      message.classList.toggle("bad",bad);
      message.textContent=text||prompt();
    };
    function drop(){
      if(!active)return;
      if(settings)clearFrame();
      active=false;
      W.cancel(d);
      if(transfer)W.cancel(transfer.d);
      pier.querySelector('canvas')?.removeEventListener('webglcontextlost',freeze);
      visual?.close();
      root.onpointerdown=root.onclick=root.onkeydown=root.oninput=null;
      root.innerHTML="";root.hidden=true;
      document.getElementById("game").inert=false;
    }
    function freeze(){
      if(failed||!active)return;
      if(settings)clearFrame();
      failed=true;
      pier.querySelector('canvas')?.removeEventListener('webglcontextlost',freeze);
      if(visual)visual.close();
      visual=null;
      root.classList.add("entry-still");
      for(const q of ['[data-inlet="snap"]','[data-inlet="trial"]','[data-inlet="rotate"]','#entryCompose'])$(q).disabled=true;
      announce("暂时无法显示骑士，可以选择兵器后入港。",true);
    }
    function draw(dt){
      if(!visual||!active||document.hidden)return;
      try{visual.draw(dt);}
      catch(error){console.warn("Pier preview unavailable",error);freeze();}
    }
    function sync(reset=false){
      const target=transfer?.g||g,choice=transfer?.d||d;
      const next=W.preview(target,choice);
      if(!next){announce("当前装备已经变化，请返回后重试。",true);return;}
      root.dataset.stage=transfer?"load":portrait?"look":"rack";
      $("#entryLook").inert=!!transfer||!portrait;
      $("#entryRack").inert=!!transfer||portrait;
      $("#entryLoad").inert=!transfer;
      $(".entry-fitting nav").inert=!!transfer;
      if(fresh){
        $("#entryDepart span").textContent=transfer?"确认恢复":"踏入霜港";
        $('[data-inlet="restore"]').textContent=transfer?"更换文件":"导入存档";
      }
      if(transfer){
        const s=target.s;
        $("#entryTraveler").textContent=W.label(s);
        $("#entryRank").textContent="Lv. "+s.level;
        $("#entryDate").textContent="上次保存　"+FrostArchives.when(s.time);
        $("#entryProgress").textContent="归航　"+FrostFieldbook.progress(s)+" / 16";
        $("#entryHarbor").textContent="建筑　"+s.buildings.length+" 栋";
      }
      const w=W.weapons[d.blade],equipped=next.stat;
      $("#entryWeapon").textContent=w.name;
      $("#entryTrait").textContent=w.style+"　·　"+(FrostShieldRush.freeHand(d.blade)?"可持盾":"短架挡");
      $("#entryHint").textContent=w.tip;
      const reach=FrostBallistics.reach(d.blade)||FrostTechniques.lock(d.blade);
      const cd=A.interval(equipped,0,Frost.skills[0].cd);
      $("#entryNumbers").innerHTML=`<span>普攻间隔　<b>${cd.toFixed(2)} 秒</b></span><span>锁定距离　<b>${reach.toFixed(2)} 米</b></span>`;
      $("#entryHelm").textContent="头盔　"+L.labels.helm[d.look.helm]+"　›";
      $("#entryDye").textContent=d.covered?"披风随造型页":"披风　"+A.dyes[d.cape][0];
      recall="";
      if(!transfer&&next.recalled){
        const m=next.portrait;
        const paint=m.paint?L.labels.paint[m.paint]:"素面";
        const pin=next.mantle?FrostPrism.ornaments[next.mantle]:"无镜坠";
        recall="确认换妆　"+L.labels.helm[m.helm]+" · "+paint+" · "+pin;
      }else if(!transfer&&d.page!==FrostLivery.index(g.s))recall="只换衣装，保留本人妆饰。";
      for(const b of root.querySelectorAll(".entry-desk button[aria-pressed]")){
        const [key,value]=b.dataset.inlet.split(":"),i=Number(value);
        let on=key==="rack"?!portrait:key==="portrait"?portrait:key==="blade"?i===d.blade:key==="cape"?i===d.cape:false;
        if(key==="outfit")on=i===d.page;
        if(key==="cape"){
          b.disabled=d.covered;
          if(d.covered)on=false;
        }
        if(key==="look"){
          const face=W.presets[i].look;
          on=L.fields.every(k=>["helm","paint","ink","side"].includes(k)||d.look[k]===face[k]);
        }
        b.setAttribute("aria-pressed",String(on));
      }
      if(visual){
        try{
          visual.set(next,!transfer&&portrait&&!fitting,target);
          if(reset)visual.pose(false);
          if(!opened||view.software)visual.draw(0,true);
        }catch(err){console.warn("Pier model unavailable",err);freeze();}
      }
      if(root.contains(document.activeElement)&&document.activeElement.closest("[inert]")){
        tabbed=false;root.focus({preventScroll:true});
      }
      opened=true;if(!failed)announce();
    }
    function correct(){
      const clean=W.clean(name.value);
      if(clean!==null&&(!clean||W.validName(clean))){
        name.removeAttribute("aria-invalid");return true;
      }
      name.setAttribute("aria-invalid","true");
      announce("称呼最多 6 个汉字或 12 个英文字母，可留空。",true);
      return false;
    }
    async function snap(){
      if(queued!==null)drawFrame();
      if(!visual)return;
      const b=$("#entryPhoto");
      if(b.disabled)return;
      const notice=text=>settings?frameStatus(text):announce(text);
      b.disabled=$("#pierCopy").disabled=true;
      notice("正在留影…");
      try{
        const blob=await visual.postcard(backdrop);
        if(!active)return;
        const a=document.createElement("a"),url=URL.createObjectURL(blob);
        a.download="霜港-东码头-"+W.weapons[(transfer?.d||d).blade].name+".png";a.href=url;
        a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);
        notice("已导出没有界面的留影。");
      }catch{if(active)notice("暂时无法留影，请调整画质后重试。");}
      finally{if(active)b.disabled=$("#pierCopy").disabled=false;}
    }
    if(file)file.onchange=async()=>{
      const chosen=file.files[0],ticket=++revision;
      file.value="";
      if(!chosen)return;
      announce("正在核对存档…");
      try{
        if(chosen.size>api.vault.maxBytes)throw Error("Size");
        const text=await chosen.text();
        if(!active||ticket!==revision)return;
        const data=api.vault.read(text,Date.now());
        // No receipt, payment or timestamp change on preview. Use
        // the same fully dressed actor, including dyes and ornaments.
        const subject=new Frost.World(data);
        const copy=W.open(subject);
        if(!copy||!W.preview(subject,copy))throw Error("Campaign");
        if(transfer)W.cancel(transfer.d);
        transfer={g:subject,d:copy};
        root.focus({preventScroll:true});tabbed=false;
        sync(true);
      }catch{
        if(active&&ticket===revision)
          announce("无法读取，请选用导出的霜港角色存档。",true);
      }
    };
    function action(command){
      if(!active)return;
      api.awake();
      const [key,val]=command.split(":"),value=Number(val);
      if(settings)return adjustFrame(key,value);
      if(key==="restore"&&file){
        file.click();return;
      }
      revision++;
      if(key==="compose")return enterFrame();
      if(transfer){
        if(key==="cancel"||key==="back"){
          W.cancel(transfer.d);
          transfer=null;sync(true);return;
        }
        if(key==="apply"){
          const chosen=api.store(transfer.g.s);
          if(!chosen){
            announce("存档未写入，请检查本机空间和存储权限。",true);
            return;
          }
          drop();api.done("restore",chosen);return;
        }
        if(!["trial","rotate","snap"].includes(key))return;
      }
      if(key==="apply"||key==="cancel"){
        if(key==="apply"){
          d.name=name.value;
          if(!correct()){
            if(!portrait){portrait=true;sync();correct();}
            name.focus();return;
          }
          if(!W.confirm(g,d)){announce("装备已变化，请返回后重新选择。",true);return;}
        }
        drop();
        api.done(key);
        return;
      }
      switch(key){
        case "rack":portrait=false;break;
        case "portrait":portrait=true;fitting=false;break;
        case "look":W.select(d,value);fitting=false;break;
        case "outfit":
          if(!portrait||fresh||!W.outfit(g,d,value))return;
          fitting=true;break;
        case "blade":d.blade=value;portrait=false;break;
        case "cape":if(!d.covered)d.cape=value;break;
        case "helm":d.look.helm=(d.look.helm+1)%3;fitting=false;break;
        case "rotate":visual?.turn(piStep);return;
        case "reset":
          fitting=false;W.cancel(d);d=W.open(g);
          if(!d){drop();api.done("cancel");return;}
          name.value=d.name;name.removeAttribute("aria-invalid");break;
        case "trial":
          if(portrait&&!transfer){portrait=false;sync();}
          visual?.pose(true);
          return;
        case "snap":return snap();
        default:return;
      }
      api.change();sync(key==="reset");
    }
    const piStep=Math.PI/2;
    root.onpointerdown=()=>{tabbed=false;};
    root.onclick=e=>{
      const b=e.target.closest("[data-inlet]");
      if(!b||b.disabled)return;
      e.stopPropagation();
      if(!tabbed&&!e.detail&&e.target===b)tabbed=true;
      if(!tabbed)root.focus({preventScroll:true});
      action(b.dataset.inlet);
    };
    root.oninput=e=>{
      if(settings&&e.target===moment)return adjustFrame("seek",Number(moment.value));
      if(e.target===name){d.name=name.value;if(correct())announce();}
    };
    pier.onpointerdown=e=>{
      if(e.button!==0||!visual)return;
      e.preventDefault();api.awake();root.focus({preventScroll:true});
      hold={x:e.clientX};drag=0;pier.setPointerCapture(e.pointerId);
    };
    pier.onpointermove=e=>{
      if(!hold||!visual)return;
      const dx=e.clientX-hold.x;
      if(settings){
        drag+=dx*.694;
        const n=Math.trunc(drag);
        if(n){drag-=n;adjustFrame("turn",n);}
      }else visual.turn(dx*.012);
      hold.x=e.clientX;
    };
    pier.onlostpointercapture=pier.onpointerup=pier.onpointercancel=()=>{hold=null;};
    pier.ondblclick=e=>{
      if(settings&&e.button===0)adjustFrame("quiet");
    };
    pier.onwheel=e=>{
      e.preventDefault();
      if(settings){
        if(Math.abs(e.deltaY)>=10)adjustFrame("lens",Math.sign(e.deltaY));
        return;
      }
      if(transfer||Math.abs(e.deltaY)<10)return;
      const next=e.deltaY<0;
      if(next!==portrait||next&&fitting)action(next?"portrait":"rack");
    };
    root.onkeydown=e=>{
      if(e.altKey||e.metaKey||e.ctrlKey||e.isComposing||e.keyCode===229)return;
      if(e.code==="Tab"){
        if(settings&&quiet)adjustFrame("quiet");
        tabbed=true;
        const elements=[...root.querySelectorAll("button:enabled,input:enabled:not([hidden])")]
          .filter(b=>!b.closest("[inert]")&&b.getClientRects().length);
        const index=elements.indexOf(document.activeElement);
        if(index<0||index===(e.shiftKey?0:elements.length-1)){
          e.preventDefault();
          elements[e.shiftKey?elements.length-1:0]?.focus({preventScroll:true});
        }
        return;
      }
      if(e.target===name){
        if(e.code==="Escape"||e.code==="Enter"||e.code==="NumpadEnter"){
          e.preventDefault();root.focus({preventScroll:true});tabbed=false;
          if(e.code!=="Escape")correct();
        }
        return;
      }
      if(tabbed&&e.target.tagName==="BUTTON"&&["Enter","Space"].includes(e.code))return;
      if(settings){
        if(e.code==="F11"){e.preventDefault();api.fullscreen();return;}
        if(e.target===moment&&["Home","End","PageUp","PageDown","ArrowUp","ArrowDown"].includes(e.code))return;
        let cmd=({Escape:"compose",KeyP:"compose",F3:"snap",KeyH:"quiet",KeyV:"lens",
          KeyQ:"side",KeyR:"recenter",KeyA:"turn:-3",KeyD:"turn:3",Space:"stance:3"})[e.code];
        if(/^Digit[1-4]$/.test(e.code))cmd="stance:"+(Number(e.code.slice(-1))-1);
        if(e.code==="ArrowLeft"||e.code==="ArrowRight"){
          const step=e.code==="ArrowLeft"?-1:1;
          cmd=settings.pose===3?"seek:"+(settings.phase+step):"stance:"+((settings.pose+step+4)%4);
        }
        if(!cmd)return;
        e.preventDefault();e.stopPropagation();
        if(!e.repeat||/^(turn|seek):/.test(cmd))action(cmd);
        return;
      }
      if(e.target.closest(".entry-outfits")&&["ArrowLeft","ArrowRight","Home","End"].includes(e.code)){
        e.preventDefault();e.stopPropagation();
        const keys=[...root.querySelectorAll(".entry-outfits button")];
        const step=e.code==="ArrowRight"?1:-1;
        const index=e.code==="Home"?0:e.code==="End"?keys.length-1:(keys.indexOf(e.target)+step+keys.length)%keys.length;
        const chosen=keys[index];
        chosen.focus({preventScroll:true});
        tabbed=true;action(chosen.dataset.inlet);
        return;
      }
      const next=()=>((d.blade+(e.code==="ArrowRight"?1:6))%7);
      let cmd=({Enter:"apply",NumpadEnter:"apply",Escape:"cancel",Space:"trial",
        KeyR:"rotate",KeyC:portrait?"rack":"portrait",KeyH:"helm",KeyP:"compose",F3:"snap"})[e.code];
      if(/^Digit[1-7]$/.test(e.code))cmd="blade:"+(Number(e.code.slice(-1))-1);
      if(e.code==="ArrowLeft"||e.code==="ArrowRight")cmd="blade:"+next();
      if(e.code==="KeyA"||e.code==="KeyD"){
        e.preventDefault();visual?.turn((e.code==="KeyD"?1:-1)*.167);return;
      }
      if(e.code==="F11"){e.preventDefault();api.fullscreen();return;}
      if(!cmd)return;
      e.preventDefault();e.stopPropagation();
      if(!e.repeat){root.focus({preventScroll:true});tabbed=false;action(cmd);}
    };
    root.classList.remove("entry-still");
    try{
      visual=Art.muster.create(view,pier,api.sweep);
      pier.querySelector("canvas")?.addEventListener("webglcontextlost",freeze,{once:true});
    }catch(error){console.warn("Pier unavailable",error);freeze();}
    sync();
    root.focus({preventScroll:true});
    return {fresh,draw,drop};
  }
  return {open,template,emblem,viewfinder};
})();
