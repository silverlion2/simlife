"use strict";
// A port entry is a draft over the player's own fittings. It never rolls
// or issues an item, buys upgrades, or advances an objective.
const FrostWrit=(()=>{
  const A=typeof module!=="undefined"?require("./arsenal"):FrostArsenal;
  const L=typeof module!=="undefined"?require("./likeness"):FrostLikeness;
  const Ward=typeof module!=="undefined"?require("./livery"):FrostLivery;
  const Glass=typeof module!=="undefined"?require("./prism"):FrostPrism;
  const presets=[
    ["守门人",{helm:1}],
    ["引航员",{helm:2,face:1,age:0,skin:3,nose:0,eyes:1,iris:1,brow:3,hair:5,tint:3,beard:0,scar:6}],
    ["北哨",{helm:1,face:3,age:1,skin:5,nose:2,eyes:2,iris:3,brow:4,hair:3,tint:0,beard:4,scar:2}],
    ["老炉匠",{helm:2,face:4,age:2,skin:2,nose:3,eyes:4,iris:5,brow:2,hair:2,tint:6,beard:5,scar:1}],
    ["巡林人",{helm:2,face:5,age:0,skin:1,nose:1,eyes:0,iris:4,brow:0,hair:4,tint:7,beard:0,scar:7}],
    ["游商",{helm:2,face:2,age:1,skin:7,nose:2,eyes:3,iris:6,brow:2,hair:0,tint:1,beard:2,scar:3}]
  ].map(([label,edit])=>Object.freeze({label:String(label),look:Object.freeze({...L.base,.../** @type {object} */(edit)})}));
  const weapons=[
    ["剑盾","三连斩","正面举盾挡下攻势，等对方露出空当，连出三剑。"],
    ["斧盾","暴击","劈开甲扣。暴击伤害高，等敌人露出空门时出手。"],
    ["重锤","破势","起手慢，击退强。蓄力重砸，逼敌人背靠墙壁。"],
    ["长弓","远射","边退边射。让敌人排成一列，第三箭沿直线穿透。"],
    ["星杖","雷击","星弹追踪附近的目标，第三发引爆星雷。"],
    ["战戟","控距","守住三米距离，让锋刃命中。戟尖更容易破防。"],
    ["双刃","连击","绕侧贴身，左右连斩。第三招会接连命中两次。"]
  ].map(([label,style,tip],id)=>({label,style,tip,id,name:A.weapons[id].name}));
  const ids=new WeakMap();
  const stamp=s=>JSON.stringify([s.callSign,L.key(L.read(s)),s.equip,s.kits.livery,s.prism?.mantle]);
  const free=g=>g?.town&&!g.result&&!g.practice;
  // Small names also fit the health display at 960 px. Accept unified
  // ideographs or Latin names, with internal word separators only.
  const clean=text=>typeof text==="string"&&text.length<64?text.normalize("NFC").trim().replace(/ +/g," "):null;
  function validName(name){
    if(typeof name!=="string"||!name||name.length>24||clean(name)!==name)return false;
    if(!/^[\p{L}\p{N}]+([ ·'’-][\p{L}\p{N}]+)*$/u.test(name))return false;
    return Array.from(name).reduce((n,c)=>n+(c.charCodeAt(0)<=255?1:2),0)<=12;
  }
  function label(s){return validName(s?.callSign)?s.callSign:"烬誓骑士"}
  function open(g){
    if(!free(g))return null;
    const s=g.s;
    const u={
      name:s.callSign||"",blade:A.profile(s.equip[0]).skin,
      cape:A.profile(s.equip[8]).dye,look:{...L.base,...L.read(s)},
      page:Ward.index(s),covered:!!Ward.active(s)?.parts[8]
    };
    ids.set(u,{s,h:g.h,state:stamp(s),look:L.open(g),page:u.page,mantle:s.prism?.mantle??0,custom:u.cape});
    return u;
  }
  function candidate(g,u){
    const old=ids.get(u);
    if(!old||!free(g)||g.s!==old.s||g.h!==old.h||stamp(g.s)!==old.state)return null;
    const s=g.s,gear=s.equip.slice();
    if(!Number.isInteger(u.blade)||!weapons[u.blade]||!Number.isInteger(u.cape)||!A.dyes[u.cape])return null;
    if(!L.validLook(u.look)||!L.unlocked(s,u.look.paint)||(!u.look.paint&&(u.look.ink||u.look.side)))return null;
    const weapon=A.profile(gear[0]),cloak=A.profile(gear[8]);
    if(u.page!==old.page||!Glass.wears(s.prism,old.mantle))return null;
    const style=Ward.page(s,u.page);
    if(u.page!==-1&&!Ward.validLook(s,style))return null;
    if(!!style?.parts[8]!==u.covered||u.covered&&cloak.dye!==u.cape)return null;
    gear[0]=A.styled(gear[0],u.blade,weapon.dye);
    gear[8]=A.styled(gear[8],cloak.skin,u.cape);
    return gear;
  }
  // Keep the player's unsaved cape and helmet choices behind the page.
  // Cycling back to the physical equipment restores this exact draft,
  // including a manual helmet change made after trying a saved page.
  function outfit(g,u,i){
    if(!candidate(g,u)||!Number.isInteger(i)||i< -1||i>=Ward.count)return false;
    const s=g.s,page=Ward.page(s,i);
    if(i!==-1&&!Ward.validLook(s,page))return false;
    const old=ids.get(u);
    if(!u.covered)old.custom=u.cape;
    if(old.start){
      const helm=u.look.helm;
      Object.assign(u.look,old.start);
      if(helm!==old.hat)u.look.helm=helm;
    }
    old.start=null;
    old.mantle=s.prism?.mantle??0;
    if(page?.memory){
      const {helm,paint,side,ink}=u.look;
      old.start={helm,paint,side,ink};
      old.hat=page.memory.helm;
      for(const k of Object.keys(old.start))u.look[k]=page.memory[k];
      old.mantle=page.memory.mantle;
    }
    u.covered=!!page?.parts[8];
    u.cape=u.covered?A.profile(s.equip[8]).dye:old.custom;
    u.page=old.page=i;
    return true;
  }
  function preview(g,u){
    const gear=candidate(g,u);
    if(!gear)return null;
    const style=Ward.page(g.s,u.page),old=ids.get(u);
    return {gear,stat:g.assess(gear),worn:Ward.wear(g.s,gear,style),portrait:{...u.look},
      page:u.page,mantle:old.mantle,recalled:!!old.start};
  }
  function confirm(g,u){
    const name=clean(u?.name);
    if(name===null||(name&&!validName(name)))return false;
    const gear=candidate(g,u);
    if(!gear)return false;
    const {s,look,page,mantle}=ids.get(u);
    if(!L.same(u.look,L.read(s))){
      const edit=Object.fromEntries(L.fields.map(key=>[key,u.look[key]]));
      if(!look||!L.change(look,edit)||!L.commit(g,look))return false;
    }else if(look)L.cancel(look);
    // The owner's stamp and every projected field were checked above.
    // Only activate the clothing here: the reviewed face has precedence
    // over a page that was edited manually before the final confirmation.
    if(page!==Ward.index(s))Ward.select(g,page,false);
    if(s.prism&&mantle!==s.prism.mantle)Glass.wear(g,mantle);
    ids.delete(u);
    if(name)s.callSign=name;
    else delete s.callSign;
    // This is the same refit available in town. Preserve the object
    // identities used by livery overlays, loadouts and pickup records.
    let dressed=false;
    for(const slot of [0,8])if(gear[slot]!==s.equip[slot]){
      Object.assign(s.equip[slot],gear[slot]);
      dressed=true;
    }
    if(dressed)g.home();
    return true;
  }
  function cancel(u){
    const old=ids.get(u);
    if(old?.look)L.cancel(old.look);
    return ids.delete(u);
  }
  function select(u,i){
    if(!ids.has(u)||!Number.isInteger(i)||!presets[i])return false;
    const {paint,ink,side}=u.look;
    u.look={...presets[i].look,paint,ink,side};
    return true;
  }
  return {open,cancel,select,outfit,preview,confirm,validName,label,clean,presets,weapons};
})();
if(typeof module!=="undefined")module.exports=FrostWrit;
