"use strict";
// Web Audio check with the renderer's camera transform. Use the uncompressed
// effects output here, so a hot transient cannot hide behind the game limiter.
module.exports=async function hear(){
  const ensure=(ok,why)=>{if(!ok)throw Error("Carriage audio: "+why)};
  const camera=new THREE.PerspectiveCamera(60,16/9,.1,100);
  const hero={x:1.2,z:7.23};
  let loudest=0,quietest=1,count=0;
  const names="whistle axle ambush ready deflect cover hurt pierce service crew medic sign reach safe camp horn rally signal ratchet bridge chain landing chop warning weather fire blast fuse".split(" ");
  const rms=new Map();
  for(const rate of [44100,48000]){
    for(const side of [-1,1]){
      camera.position.set(hero.x,8,hero.z+10*side);
      camera.lookAt(hero.x,0,hero.z);
      camera.updateMatrixWorld(true);
      for(const [id,type] of names.entries()){
        const zone=(id+(side===1?1:0)+(rate===48000?1:0))%3;
        const ac=new OfflineAudioContext(2,Math.ceil(rate*1.375),rate),out=ac.createGain();
        out.connect(ac.destination);
        const p={type,x:hero.x+5,z:hero.z,speed:4.7,bridge:side===1,meters:155,stopped:side>0?6:0,damage:49,perfect:true,tick:4};
        FrostCoachAudio.play(ac,out,p,hero,camera,zone);
        const signal=await ac.startRendering();
        let high=0,low=1;
        for(const channel of [0,1]){
          const data=signal.getChannelData(channel);
          let peak=0,power=0;
          for(const s of data){
            peak=Math.max(peak,Math.abs(s));
            power+=s*s;
          }
          ensure(peak>.002&&peak<.85,type+" peak "+peak);
          ensure(data.slice(-1024).every(s=>s===0),type+" hang");
          loudest=Math.max(loudest,peak);quietest=Math.min(quietest,peak);
          if((side===1)===(channel===1))high=power;
          else low=power;
        }
        ensure(high>low*3,type+" camera pan at "+rate);
        rms.set(type,Math.sqrt(high/signal.length));
        count++;
      }
    }
  }
  ensure(rms.get("ready")>1.7*rms.get("axle"),"wagon masking intercept");
  // Damage, debris and smart repair may share an audio tick at a stop.
  // The voice should never bypass the effects volume during menu pauses.
  for(const silent of [false,true]){
    const a=new OfflineAudioContext(2,72000,48000),out=a.createGain();
    out.gain.value=silent?0:1;
    out.connect(a.destination);
    for(const type of ["blast","hurt","service","camp","bridge"]){
      FrostCoachAudio.play(a,out,{...hero,type,damage:64,stopped:6},hero,camera,1);
    }
    const data=(await a.startRendering()).getChannelData(0);
    const peak=data.reduce((v,q)=>Math.max(v,Math.abs(q)),0);
    ensure(silent?peak===0:peak>.1&&peak<.99,"simultaneous contact "+peak);
    if(!silent)loudest=Math.max(loudest,peak);
  }
  return {count,quietest,loudest};
};
