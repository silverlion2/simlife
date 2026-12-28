"use strict";
// Contacts are driven by the very same leg, release or stop that moves
// the physical flail. No timers outside the suspended effects context.
const FrostAbbeyAudio = (() => {
  const bus = typeof module !== "undefined" ? require("./warband-audio") : FrostWarbandAudio;
  const kinds = ["wind","lock","loose","land","turn","hit","snag","counter","step","surge"];
  function play(ctx,out,p,hero,camera,owner) {
    const {a,leg,head,event} = p;
    const origin = head || p.e || a?.start || owner;
    if(!origin || !kinds.includes(event))return;
    const voice = (spot) => bus.voice(ctx,out,spot,hero,camera);
    const {ring,breath} = voice(origin);
    // A heavy link bears against the next, with a smaller and shorter
    // high partial from its split ring. Shorter gaps signal acceleration.
    function join(v,delay,pitch,energy) {
      v.breath(2841,1122,2.73,.047,.147*energy,delay);
      v.ring(pitch,pitch*.93,.108,.035*energy,delay+.004);
      v.ring(2.31*pitch,2.27*pitch,.052,.016*energy,delay+.005);
    }
    function heel(w) {
      ring(136,43,.227,.134*w);
      breath(631,116,.64,.183,.19*w);
      breath(2773,1338,1.43,.099,.07*w,.016);
    }
    switch(event) {
      case "wind": {
        const tension = a.kind === 0 ? .44 : a.wind*.483;
        breath(180,747,.84,tension,.127);
        for(const [i,t] of [0,.32,.54,.71,.84,.95].entries())
          join({ring,breath},t*tension,664+i*56+(i%2)*123,.4+.053*i);
        break;
      }
      case "lock":
        // Separate from the throw, audible as soon as aiming stops.
        ring(1937,1738,.212,.047);
        ring(853,803,.308,.054);
        breath(2672,1267,1.22,.073,.192);
        break;
      case "loose": {
        const draw = leg.id===3 || leg.id===4;
        const span = Math.max(.124,Math.min(.25,leg.end-leg.t));
        const q = draw ? voice(leg.points[0]) : {ring,breath};
        q.breath(draw ? 1892 : 269,draw ? 261 : 1846,.947,span,.188);
        q.ring(draw ? 261 : 97,draw ? 79 : 197,span,.047,.001,true);
        join(q,.031,draw ? 833 : 1228,.94);
        join(q,.096,675,.561);
        break;
      }
      case "land":
        heel(1);
        ring(352,216,.221,.068);
        join({ring,breath},.104,528,.74);
        break;
      case "hit":
        if(p.dodged)breath(1563,218,.93,.106,.158);
        else heel(p.damage > 0 ? .77 : .43);
        break;
      case "turn":
        ring(1393,1268,.37,.039);
        breath(762,3894,2.347,.169,.21);
        join({ring,breath},.024,928,1.02);
        break;
      case "snag": {
        heel(.95);
        // Different drum masses are recognizable from either side.
        const pitch = [227,161,304][p.p.id];
        ring(pitch,pitch*.956,.599,.074,.007);
        ring(2.43*pitch,2.418*pitch,.517,.052,.009);
        ring(5.66*pitch,5.51*pitch,.282,.025,.013);
        for(const [i,t] of [.042,.113,.164,.207,.243].entries())
          join({ring,breath},t,pitch*(2.61+(i%2)*1.416),.89-.133*i);
        break;
      }
      case "counter":
        heel(.771);
        ring(526,269,.278,.051,.051);
        join({ring,breath},.078,395,.713);
        break;
      case "step":
        heel(.577);
        breath(1287,274,1.13,.266,.083,.041);
        join({ring,breath},.018,739,.39);
        break;
      case "surge":
        ring(166,61,.523,.073,.012,true);
        breath(94,898,.724,.483,.149);
        breath(976,218,.659,.615,.102,.21);
        break;
    }
  }
  return {kinds,play};
})();
if (typeof module !== "undefined") module.exports = FrostAbbeyAudio;
