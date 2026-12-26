"use strict";
// Synthetic location sound. Filtered surf, inharmonic chain impacts and a
// continuously bending, breath-modulated whale call. No media downloads.
const FrostCantoAudio=(()=>{
  const memory=new WeakMap();
  function foam(a){
    if(memory.has(a))return memory.get(a);
    const raw=a.createBuffer(1,Math.round(a.sampleRate*2.57),a.sampleRate);
    const out=raw.getChannelData(0);
    let x=6209571;
    for(let i=0;i<out.length;i++){
      x^=x<<13;x^=x>>>17;x^=x<<5;
      out[i]=x/2147483648;
    }
    memory.set(a,raw);
    return raw;
  }
  function play(a,bus,type,p,h,camera){
    const at=a.currentTime, m=camera?.matrixWorld?.elements;
    const dx=(p?.x??h.x)-h.x,dz=(p?.z??h.z)-h.z;
    const pan=m?(dx*m[0]+dz*m[2])*.139:dx*.071;
    const target=a.createStereoPanner?a.createStereoPanner():a.createGain();
    if(target.pan)target.pan.value=Math.min(.864,Math.max(-.864,pan));
    const gain=a.createGain();
    gain.gain.value=1/(1+.0315*Math.hypot(dx,dz));
    gain.connect(target).connect(bus);
    let n=0,done=false;
    const voices=[];
    function envelope(src,filter,delay,length,attack,level,hold=.08) {
      const start=at+delay, end=start+length;
      const g=a.createGain();
      g.gain.setValueAtTime(.000001,start);
      g.gain.linearRampToValueAtTime(level,start+attack);
      g.gain.exponentialRampToValueAtTime(level*.68,start+attack+(length-attack)*hold);
      g.gain.exponentialRampToValueAtTime(.000001,end);
      filter.connect(g).connect(gain);
      n++;
      src.onended=()=>{
        if(--n===0){gain.disconnect();target.disconnect();done=true;}
      };
      voices.push(src);
      src.start(start);
      src.stop(end+.009);
    }
    function slide(param,delay,length,ramp) {
      param.setValueAtTime(ramp[0],at+delay);
      for(let i=1;i<ramp.length;i++)param.exponentialRampToValueAtTime(ramp[i],at+delay+length*i/(ramp.length-1));
    }
    function ring(freq,length,level,delay=0,attack=.003,hold=.055){
      const src=a.createOscillator();
      slide(src.frequency,delay,length,freq);
      envelope(src,src,delay,length,attack,level,hold);
    }
    function wind(from,to,q,length,level,delay=0,attack=.027,hold=.084){
      const src=a.createBufferSource(), band=a.createBiquadFilter();
      band.type="bandpass";
      band.Q.value=q;
      slide(band.frequency,delay,length,[from,to]);
      src.buffer=foam(a);
      src.loop=true;
      src.connect(band);
      envelope(src,band,delay,length,attack,level,hold);
    }
    function call(ratio,strength,delay,stretch){
      const bend=[73,78,112,128,143,141,148,159,136,107,89,86];
      const span=2.617*stretch;
      for(let i=1;i<=5;i++){
        const d=delay+i*.017, f=ratio*i*(i===3?1.009:1);
        const wave=bend.map((v,j)=>f*v*(1+Math.sin(j*1.77+i*.072)*.034));
        ring(wave,span,[0,.145,.088,.042,.021,.01][i]*strength,d,(.39+.07*i)*stretch,.603-i*.059);
        if(i<3)ring(wave.map(v=>v*1.017),span*1.023,.036*strength,d+.124,.527*stretch,.557);
      }
      wind(221,564,2.18,span,.137*strength,delay,.38,.48);
      wind(812,311,1.36,span*1.24,.066*strength,delay+.19,.67,.35);
    }
    function drop(ratio,volume,delay){
      for(const [f,amp] of [[679,.071],[1411,.045],[2749,.032],[3389,.012]]){
        const v=f*ratio;
        ring([v*1.048,v,v*.986],.21+310/f,volume*amp,delay);
      }
      wind(4660,1438,1.99,.28,.158*volume,delay,.007);
    }
    switch(type) {
      case "binding":
        drop(1.13,.97,0);drop(.887,.71,.178);drop(.732,.83,.27);
        wind(146,521,2.16,.918,.264,0,.061,.26);
        if(!p.phase)call(.863,.71,.14,.817);
        break;
      case "sever":
        wind(3681,226,1.66,.765,.226,.006,.003);
        ring([149,47,26],.546,.179);
        for(let i=0;i<7;i++)drop(.873+.327*Math.sin(3.88*i),.67-i*.046,.087+i*.112+.027*Math.sin(i));
        call(p.phase===2?1.02:.918,p.phase===2?.746:.424,.067,.674);
        break;
      case "crack":
        wind(5337,189,1.823,.41,.282,0,.005);
        ring([277,79,32],.483,.116);
        drop(1.148,.946,.028); drop(1.359,.694,.103);
        break;
      case "tuned":
        ring([318,531,647,614],.86,.08,.015,.064,.31);
        wind(257,2218,1.71,.883,.137,.019,.156,.155);
        break;
      case "cantor":
        if(p.kind===1){
          // Windlass ratchet. Its last pawl clicks before aim is fixed.
          for(let i=0;i<5;i++)drop(1+i*.085,.253,i*.188);
          wind(128,587,3.79,p.aim,.193,.006,.24,.458);
        }else if(p.kind===2){
          wind(411,3348,3.14,p.aim,.164,.009,.44,.656);
          ring([73,148,139],p.aim+.151,.069,.017,.27,.611);
        }else{
          wind(178,937,1.612,p.wind+.81,.238,.011,.572,.374);
          wind(1333,4230,1.81,p.wind+.17,.113,.107,.229,.26);
        }
        break;
      case "fixed":
        drop(p.kind===1?1.18:1.417,.931,.003);
        ring([932,722,581],.384,.047,.009);
        break;
      case "dischargeLock":
        if(p.kind===1){
          wind(339,2671,1.06,.351,.261,0,.031,.132);
          ring([338,98,42],.343,.11,.016);
          drop(.77,.563,.019);
        }else if(p.kind===2) {
          wind(8637,737,1.36,.436,.259,.003,.003);
          wind(458,74,1.27,1.413,.429,.014,.031,.218);
          ring([132,71,43],.867,.186,.011);
          ring([143,63,36],.648,.112,.093);
        }else {
          wind(523,167,1.136,p.flight+.387,.339,.007,.46,.53);
          wind(2451,618,1.33,p.flight,.135,.015,.387,.41);
        }
        break;
      case "horizon":
        call(1,.961,.109,1.542);
        wind(390,120,1.89,5.86,.279,.187,.976,.557);
        wind(1693,369,1.19,4.63,.118,.912,.828,.411);
        break;
      case "answer":
        call(1.504,.558,.186,1.056);
        call(.716,.851,1.125,1.487);
        wind(176,429,1.732,5.736,.32,.003,.461,.631);
        break;
      case "shore":
        wind(277,817,1.028,4.151,.221,.006,.728,.413);
        wind(1517,136,1.761,3.979,.126,.314,.766,.251);
        call(.91,.46,.096,.981);
        break;
    }
    return ()=>{
      if(done)return;
      const t=a.currentTime;
      gain.gain.cancelScheduledValues(t);
      gain.gain.setValueAtTime(gain.gain.value,t);
      gain.gain.linearRampToValueAtTime(0,t+.108);
      for(const src of voices)src.stop(t+.123);
    };
  }
  return {play};
})();
