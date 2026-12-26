"use strict";
module.exports=async function(){
  const A=FrostSailingAudio;
  const c=new THREE.PerspectiveCamera(57,1.72,.1,131);
  const b={x:1,z:-2.5,speed:8.33,angle:.73,rudder:-.74};
  const ok=(pass,message)=>{if(!pass)throw Error(message)};
  let cases=0,maxPeak=0,low=1;
  const peak=s=>s.reduce((v,n)=>Math.max(v,Math.abs(n)),0);
  const energy=s=>s.reduce((v,n)=>v+n*n,0);
  for(const rate of [44100,48000])for(const side of [-1,1]){
    c.position.set(b.x,3.17,b.z+16*side);c.lookAt(b.x,0,b.z);c.updateMatrixWorld();
    const x=b.x+5,z=b.z;
    for(const kind of A.cues){
      const a=new OfflineAudioContext(2,rate*2,rate),bus=a.createGain();
      bus.connect(a.destination);
      const fx=A.group(a,bus);
      fx.play({kind,n:2,x,z},b,c);
      const s=await a.startRendering();
      const front=s.getChannelData(side===1?1:0);
      const back=s.getChannelData(side===1?0:1);
      const top=peak(front);
      ok(top>.002&&top<.49,kind+" peak "+top);
      ok(energy(front)>3*energy(back),kind+" pan");
      ok(front.subarray(-800).every(x=>x===0),kind+" overrun");
      cases++;maxPeak=Math.max(maxPeak,top);low=Math.min(low,top);
    }
  }
  async function shots(n,mute){
    const a=new OfflineAudioContext(2,96000,48000),bus=a.createGain();
    bus.connect(a.destination);bus.gain.value=mute?0:1;
    const fx=A.group(a,bus);
    fx.sea(b,c,.234,1);
    for(const kind of ["splash","reflect","salvo","hook","pierce","broadside","blast","mine","bell","flash"])
      for(let i=0;i<n;i++)fx.play({kind,n:3,x:b.x,z:b.z},b,c);
    const s=await a.startRendering();
    return peak(s.getChannelData(0));
  }
  const once=await shots(1,false),barrage=await shots(48,false);
  ok(Math.abs(once-barrage)<1e-6&&once>.065&&once<.91,"overlapping cannon fire "+once+" / "+barrage);
  ok(await shots(3,true)===0,"effect level ignored");
  return {cases,maxPeak,low,barrage};
};
