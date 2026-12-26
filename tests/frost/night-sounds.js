"use strict";
// Verify the actual WebAudio render, before compression, in both camera
// orientations. Several enemies may hit the same lamp at exactly one time.
module.exports=async function nightSounds(){
  const A=FrostNightAudio;
  const camera=new THREE.PerspectiveCamera(64,1.6,.2,80);
  const hero={x:1,z:1.7};
  const check=(ok,why)=>{if(!ok)throw Error("Night watch sound: "+why);};
  let count=0,top=0,bottom=1;
  check(A.kinds.length===11,"missing action");
  for(const sampleRate of [44100,48000]){
    for(const side of [1,-1]){
      camera.position.set(hero.x,6.2,hero.z+11*side);
      camera.lookAt(hero.x,0,hero.z);camera.updateMatrixWorld(true);
      for(const [id,type]of A.kinds.entries()){
        const a=new OfflineAudioContext(2,Math.ceil(sampleRate*1.77),sampleRate);
        const out=a.createGain();out.connect(a.destination);
        const p={x:hero.x+5,z:hero.z,i:id%6,cord:side===1};
        A.play(a,out,type,p,hero,camera);
        const signal=await a.startRendering();
        function energy(channel){
          const data=signal.getChannelData(channel);
          let peak=0,energy=0;
          for(const f of data){
            peak=Math.max(peak,Math.abs(f));energy+=f*f;
          }
          check(peak>.001&&peak<.48,type+" peak "+peak);
          top=Math.max(top,peak);bottom=Math.min(bottom,peak);
          check(data.slice(-2048).every(q=>!q),type+" still playing");
          return energy;
        }
        const first=side===1?1:0;
        check(energy(first)>3*energy(first^1),type+" camera pan");
        count++;
      }
    }
  }
  const chord=async(stacked,mute)=>{
    const a=new OfflineAudioContext(2,84000,48000);
    const out=a.createGain();out.gain.value=mute?0:1;out.connect(a.destination);
    for(let i=0;i<(stacked?8:1);i++)A.play(a,out,"lampStrike",hero,hero,camera);
    for(const name of ["lampAid","lampBell","lampReturn","unveil"])A.play(a,out,name,hero,hero,camera);
    const data=(await a.startRendering()).getChannelData(0);
    return data.reduce((m,v)=>Math.max(m,Math.abs(v)),0);
  };
  const one=await chord(false,false),all=await chord(true,false);
  check(one>.07&&one<.874&&Math.abs(one-all)<.000001,"unbounded stacking "+one+" / "+all);
  check((await chord(true,true))===0,"muted");
  return {count,top,bottom,combined:all};
};
