"use strict";
// Inharmonic bronze, glass and taut wire. The simulation is the only
// clock for the second toll and the onset of a counter, including pauses.
const FrostNightAudio=(()=>{
  const spatial=typeof module!=="undefined"?require("./warband-audio"):FrostWarbandAudio;
  const kinds=["lampTie","lampRelease","lampStrike","lampAid","lampBell","lampToll",
    "lampWarning","lampReturn","lampBurn","veil","unveil"];
  const recently=new WeakMap();
  function play(a,bus,name,p,h,camera){
    if(!a||!bus||bus.gain?.value===0||!p||!h||!Number.isFinite(p.x+p.z)||!kinds.includes(name))return;
    if(name==="lampStrike"){
      // Six enemies can cross one thread in a single combat step.
      // Keep one contact on either side instead of a stack of identical peaks.
      const times=recently.get(a)||[-1,-1];
      const m=camera?.matrixWorld?.elements;
      const side=m?+((p.x-h.x)*m[0]+(p.z-h.z)*m[2]>0):+(p.x>h.x);
      if(a.currentTime-times[side]<.037)return;
      times[side]=a.currentTime;
      recently.set(a,times);
    }
    const {ring:r,breath:b}=spatial.voice(a,bus,p,h,camera);
    const size=[1.19,.887,.817,.761,1.043,.95][p.i]??1;
    function glass(x,t,d=0){
      r(967*x,991*x,.411,t,d);
      r(2174*x,2184*x,.173,t*.473,d+.002);
      b(3216*x,2581*x,.867,.106,t*1.34,d);
    }
    function bronze(x,g,len){
      for(const [pitch,weight,decay] of [[.51,.58,.89],[1,1,1],[1.221,.62,.826],
        [1.464,.35,.704],[2.067,.67,.429],[2.716,.48,.377],[3.739,.257,.234],[5.426,.224,.142]]){
        r(x*pitch,x*pitch*.996,len*decay,g*weight);
      }
      b(x*6.42,x*1.56,1.23,.081,g*1.87);
    }
    switch(name){
      case "lampTie":
        b(423,3245*size,1.43,.255,.13);
        r(145*size,492*size,.243,.041);
        glass(size,.041,.052);
        r(563*size,536*size,.514,.046,.014);
        break;
      case "lampRelease":
        b(1357,342,.87,.176,.101);
        r(539*size,92,.22,.043);
        break;
      case "lampStrike":
        r(421*size,98,.159,.064);
        b(4041,749,.758,.147,.162);
        glass(1.24*size,.033,.016);
        break;
      case "lampAid":
        b(1312,3154,2.282,.281,.103);
        r(706,954,.272,.04,.032);
        glass(1.744,.048,.106);
        break;
      case "lampBell":
        bronze(319,.082,1.601);
        r(92,51,.577,.071);
        b(963,134,.963,.481,.177,.043);
        break;
      case "lampToll":
        bronze(613,.066,.784);
        b(347,946,.781,.563,.202);
        break;
      case "lampWarning":
        b(267,2791,1.03,.474,.265);
        r(147,219,.435,.071,0,true);
        r(856,1807,.523,.045,.035,true);
        break;
      case "lampReturn":
        r(178,1285,.218,.089);
        b(943,4386,.872,.311,.196);
        bronze(p.cord?827:394,.034,.516);
        break;
      case "lampBurn":
        r(107,37,.473,.129);
        b(947,176,.481,.541,.31);
        b(3411,858,1.042,.388,.163,.066);
        break;
      case "veil":
        b(3233,426,1.763,.359,.232);
        r(867,239,.487,.039,.021,true);
        r(1411,437,.561,.021,.016,true);
        break;
      case "unveil":
        b(4262,2285,.542,.214,.259);
        // Tiny independent flecks of glass hit the paving behind it.
        [1.91,3.26,1.329,2.814,1.738,3.89,1.573].forEach((k,i)=>{
          const when=i*i*.00628;
          r(1161*k,1083*k,.159+.039*i,.046/(1+.29*i),when);
          b(2549*k,821*k,.81,.047,.094/(1+i*.165),when+.024);
        });
        break;
    }
  }
  return {play,kinds};
})();
if(typeof module!=="undefined")module.exports=FrostNightAudio;
