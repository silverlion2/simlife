"use strict";
// All cues are short, world-anchored effects on the same bus as armor hits.
// Only an actual simulation event plays the next phase of a long action.
// No real-time timeout can ring the intercept bell or land a shell while paused.
const FrostCoachAudio=(()=>{
  const spatial=typeof module!=="undefined"?require("./warband-audio"):FrostWarbandAudio;
  function play(a,bus,p,h,camera,zone=0){
    if(!a||!bus||bus.gain?.value===0||!h||!Number.isFinite(p.x+p.z))return;
    if(p.type==="warning"&&p.echo)return;
    const {ring:r,breath:b}=spatial.voice(a,bus,p,h,camera);
    // Partials of a struck cast-iron housing; the last two decay first.
    function iron(hz,gain,delay=0,t=.45){
      r(hz,hz*.962,t,gain,delay);
      r(hz*2.36,hz*2.30,t*.54,gain*.55,delay+.002);
      r(hz*4.11,hz*4.08,t*.24,gain*.31,delay+.005);
    }
    function thump(amount,at=0){
      r(148,39,.32,.132*amount,at);
      b(732,138,.88,.267,.245*amount,at);
    }
    switch(p.type){
      case "whistle":
        b(1807,3743,1.16,.416,.162);
        r(291,422,.45,.059,.026,true);
        r(622,871,.418,.025,.041,true);
        b(3242,351,1.12,.312,.102,.185);
        break;
      case "axle":{
        // The second axle crosses the irregularity after the front one.
        const k=Math.max(.28,Math.min(1.19,p.speed*.21));
        const d=Math.min(.41,1.78/Math.max(p.speed,.1));
        const u=.94+Math.sin(.877*p.meters)*.085;
        if(p.bridge){
          for(const offset of [0,d]){
            r(172*u,83*u,.248,.046*k,offset);
            b(834,185,1.11,.141,.12*k,offset);
            r(327*u,276*u,.144,.024*k,offset+.011);
          }
        }else{
          // Wet gravel, clinker and crusted snow have different spectra.
          const f=[1641,3076,1270][zone]*u;
          b(f,f*.28,.87,.346,.113*k);
          b(f*.74,f*.23,.71,.223,.077*k,d);
          r((95+12*Math.sin(p.meters))*u,45,.189,.031*k,d+.027);
          if(u>1.002)r(693*u,521*u,.121,.013*k,.059);
        }
        break;
      }
      case "ambush":
        // Bow snap is anchored at the hidden archer. The closing bell
        // comes from the cart and remains audible looking away in chase view.
        b(1750,243,1.18,.236,.339);
        r(271,98,.216,.098);
        b(1512,3433,5.36,.634,.39,.117);
        r(702,1456,.448,.039,.098,true);
        break;
      case "ready":
        iron(882,.114,0,.432);
        b(2882,1012,.97,.131,.168);
        break;
      case "deflect":case "cover":
        iron(446,.092,0,.557);
        b(1342,3971,1.532,.364,.264);
        r(849,2242,.294,.04,.046,true);
        if(p.type==="deflect")b(2541,419,.812,.434,.182,.104);
        break;
      case "hurt":
        if(p.stopped)iron(754,.049);
        if(p.damage){
          const k=Math.min(1,.32+p.damage/55);
          thump(k);
          iron(296,.074*k,.017);
          b(2904,1677,1.662,.154,.22*k);
        }
        break;
      case "pierce":
        b(1171,116,.9,.237,.207);
        r(251,186,.297,.056);
        r(388,219,.181,.036,.012);
        break;
      case "service":case "crew":
        iron(512,.058,0,.265);
        iron(463,.049,.14,.243);
        b(3927,844,1.47,.352,.108,.14);
        break;
      case "medic":
        b(3368,664,1.21,.261,.089);
        r(477,652,.254,.029,.081,true);
        break;
      case "sign":case "reach":
        b(1223,573,.82,.198,.112);
        r(362,278,.161,.045);
        if(p.type==="sign")r(231,123,.142,.049,.067);
        break;
      case "safe":
        b(2165,4394,2.05,.194,.116);
        iron(739,.053,.04,.528);
        break;
      case "camp":
        r(213,114,.154,.048);
        iron(284,.063,.239,.972);
        break;
      case "horn":case "rally":
        b(389,135,2.37,.593,.209);
        r(124,p.type==="horn"?91:139,.601,.082,.06,true);
        r(251,p.type==="horn"?182:277,.524,.049,.081,true);
        break;
      case "signal":
        b(1343,2399,1.53,.373,.118);
        r(644,326,.432,.047,.046,true);
        break;
      case "ratchet":
        for(const t of [0,.084,.188]){
          r(261,163,.076,.063,t);
          b(3272,618,2.14,.091,.231,t);
        }
        if(p.perfect)iron(617,.068,.231,.82);
        break;
      case "bridge":
        thump(.95);
        b(564,262,2.762,.676,.281);
        r(322,183,.736,.065,0,true);
        break;
      case "chain":
        iron(424+27*Math.sin(p.tick),.042,0,.27);
        b(1233,348,.85,.181,.227);
        r(127,56,.242,.055);
        break;
      case "landing":
        thump(1.52);
        thump(.78,.092);
        b(2991,484,1.427,.576,.291,.07);
        break;
      case "chop":
        b(2597,663,1.89,.261,.131);
        r(442,263,.199,.041);
        break;
      case "warning":
        if(!zone){
          b(1856,262,.94,.451,.15);
          r(461,214,.42,.051,0,true);
          for(const t of [.058,.108,.137])r(627,164,.09,.032,t);
        }else if(zone===1){
          b(549,2789,2.47,.575,.235);
          r(209,91,.424,.044);
        }else{
          b(2673,1022,9.58,.552,.32);
          r(1631,781,.478,.026,.062,true);
        }
        break;
      case "weather":
        if(!zone){
          thump(1.3);
          b(2224,841,.84,.537,.201,.061);
          r(249,176,.218,.071,.09);
        }else if(zone===1){
          thump(.92);
          b(3611,999,1.12,.492,.209,.043);
        }else{
          b(4582,1294,1.232,.236,.243);
          iron(1025,.048,.033,.295);
          r(167,42,.201,.083);
        }
        break;
      case "fire":
        b(3742,662,.71,.128,.294);
        r(189,44,.392,.108);
        r(97,33,.416,.078,.028);
        iron(361,.038,.046,.21);
        break;
      case "blast":case "fuse":
        thump(p.type==="blast"?1:1.41);
        b(3681,211,.959,.611,.274,.034);
        r(108,29,.524,.079,.026);
        break;
    }
  }
  return {play};
})();
if(typeof module!=="undefined")module.exports=FrostCoachAudio;
