"use strict";
// Render all the short transients, including fast and returning sweeps,
// in both camera directions through the production spatial effects bus.
module.exports=async function abbeySounds() {
  const Audio=FrostAbbeyAudio;
  const center={x:1,z:1}, side={x:5.8,z:1};
  const camera=new THREE.PerspectiveCamera(57,1.6,.18,98);
  function check(b,s){ if(!b)throw Error("flail sound: "+s); }
  let renders=0,peak=0;
  const profiles=new Set();
  for (const rate of [44100,48000]) {
    for(const look of [1,-1]){
      camera.position.set(center.x,4,center.z+9*look);
      camera.lookAt(center.x,0,center.z);
      camera.updateMatrixWorld(true);
      const cues=Audio.kinds.map(event=>({event,id:0}));
      cues.push({event:"loose",id:3},{event:"snag",id:1},{event:"snag",id:2},
        {event:"wind",id:2},{event:"hit",id:1});
      for(const {event,id} of cues) {
        const a=new OfflineAudioContext(2,Math.round(rate*1.21),rate);
        const bus=a.createGain();bus.connect(a.destination);
        Audio.play(a,bus,{event,e:side,head:side,p:{id},dodged:!!id,damage:id?0:12,
          a:{kind:id,start:side,wind:.68},leg:{id,points:[side],t:1,end:1.37}},center,camera,side);
        const sample=await a.startRendering();
        const pow=[];
        for(let i=0;i<2;i++){
          let total=0,top=0;
          const data=sample.getChannelData(i);
          for(const f of data) {total+=f*f;top=Math.max(top,Math.abs(f));}
          check(top>.0009 && top<.5,event+" peak "+top);
          check(data.slice(-3000).every(f=>f===0),event+" final silence");
          peak=Math.max(peak,top);pow.push(total);
        }
        const n=look===1?1:0;
        check(pow[n]>pow[1-n]*3,event+" stereo");
        profiles.add((pow[0]+pow[1]).toFixed(4));
        renders++;
      }
      check(profiles.size>=cues.length,"indistinguishable cues");
    }
  }
  return {renders,peak};
};
