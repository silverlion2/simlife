"use strict";
// The same stereo listener as foot combat. The distant blast and the
// near impact arrive on different frames. Pan follows the camera, not
// the heading marked on the helm. No timing is driven by sound.
const FrostSailingAudio=(()=>{
  const W=typeof module!=="undefined"?require("./warband-audio"):FrostWarbandAudio;
  const cues=["gust","broadside","aim","salvo","bell","call","pierce","hurt","sink",
    "whistle","splash","reflect","thaw","hook","ride","mine","flash","cloud","take","mark","repair","arrive","blast"];
  function group(audio,bus){
    if(!audio||!bus)return null;
    const mix=audio.createGain();
    mix.connect(bus);
    mix.gain.value=.786;
    const last=new Map();
    let off=false,foam=0;
    function play(e,b,cam){
      if(off||!cues.includes(e.kind)||!Number.isFinite(e.x+e.z))return;
      const now=audio.currentTime,tag=e.kind;
      const prior=last.get(tag);
      if(prior!=null&&now-prior<(tag==="reflect"?.105:tag==="splash"?.139:.081))return;
      last.set(tag,now);
      const {ring:r,breath:w}=W.voice(audio,mix,e,b,cam);
      const bronze=(n,t,g)=>{
        for(const [k,a,d] of [[.53,.51,.904],[1,1,1],[1.319,.59,.694],[1.837,.616,.441],
            [2.064,.421,.378],[2.791,.26,.293],[4.73,.267,.148]]){
          r(n*k,n*k*.991,t*d,g*a);
        }
        w(n*6.6,n*.83,1.331,t*.159,g*2.26);
      };
      function gun(k,g){
        w(3326*k,414*k,.776,.074,g*.313);
        w(567*k,96*k,.432,.337,g*.326);
        w(279*k,183*k,.592,.584,g*.219,.054);
        r(206*k,56*k,.126,g*.142);
        r(82*k,33*k,.369,g*.157,.016);
      }
      const surf=k=>{
        w(1541,175,.639,.328,k*.163);
        w(814,2646,1.322,.469,k*.116,.039);
        w(2457,566,.837,.61,k*.069,.192);
      };
      const timber=g=>{
        r(165,79,.114,.096*g);
        w(1084,213,.851,.177,.288*g);
        w(3182,521,1.253,.073,.31*g,.052);
      };
      switch(tag){
        case "bell":bronze(381,1.41,.076);r(143,70,.33,.094);surf(.81);break;
        case "broadside":gun(e.n>1?.69:.96,1.36);break;
        case "salvo":gun(e.n>3?.873:1.2,.763);break;
        case "pierce":timber(1.162);r(1247,667,.224,.071);break;
        case "splash":surf(.946);break;
        case "reflect":bronze(809,.53,.057);w(245,3783,1.921,.252,.151);break;
        case "hurt":timber(1.03);surf(.63);r(78,46,.341,.114);break;
        case "hook":bronze(e.n>0?187:721,.319,.104);timber(.81);break;
        case "aim":w(104,691,4.314,.81,.137);r(446,891,.583,.041,.077,true);break;
        case "blast":case "mine":gun(.873,.91);surf(.841);break;
        case "thaw":bronze(1690,.327,.038);w(3728,930,1.376,.237,.221);surf(.71);break;
        case "whistle":
          for(const t of [0,.282]){
            w(826,1645,3.46,.221,.232,t);r(971,1007,.184,.121,t,true);
          }
          break;
        case "ride":surf(.959);bronze(687,.91,.061);break;
        case "call":w(324,982,4.126,.246,.173);r(533,827,.359,.071,.05,true);break;
        case "gust":w(96,2147,.744,.472,.212);w(1126,319,.56,.846,.159,.104);break;
        case "sink":w(302,63,.561,.978,.291);timber(1.12);r(112,37,1.05,.129);surf(1.16);break;
        case "take":bronze(1213,.54,.056);break;
        case "repair":timber(.497);break;
        case "mark":bronze(739,.79,.066);break;
        case "flash":gun(.82,.733);w(135,61,.576,1.86,.199,.086);break;
        case "cloud":w(99,193,1.53,1.328,.141);break;
        case "arrive":bronze(273,1.371,.071);break;
      }
    }
    // Spray, creaking timber and the lee of the moving ship. Very quiet
    // in still water. No looping source is left connected after a pause.
    function sea(b,angle,dt,storm){
      if(off||(foam-=dt)>0)return;
      const k=Math.min(1.5,b.speed*.118);
      foam=.944-.282*k;
      const side=audio.currentTime%2>.81?1:-1;
      const lead={x:b.x+4.36*side*Math.cos(b.angle),z:b.z+4.36*side*Math.sin(b.angle)};
      const {ring:r,breath:w}=W.voice(audio,mix,lead,b,angle);
      w(267,686+k*409,.711,1.353,.018+.048*k+.016*storm);
      w(2184+k*430,373,.93,.963,.016+.039*k,.137);
      if(Math.abs(b.rudder)>.57){
        r(167+k*51,287-k*63,.208,.012,.137,true);
        w(629,386,5.981,.237,.042,.133);
      }
    }
    function stop(){
      if(off)return;
      off=true;
      mix.gain.setTargetAtTime(0,audio.currentTime,.013);
      setTimeout(()=>mix.disconnect(),145);
    }
    return {play,sea,stop};
  }
  return {group,cues};
})();
if(typeof module!=="undefined")module.exports=FrostSailingAudio;
