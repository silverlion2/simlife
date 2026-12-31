"use strict";
// Manual setting and the running escapement share a shaft angle. Keep
// fractional turns until the teeth engage, even when the player reverses a
// gear or overshoots the twelfth mark. Neither the camera nor a photo ticks it.
const FrostDialMotion=(()=>{
  const C=typeof module!=="undefined"?require("./clockwork"):FrostClockwork;
  const ease=t=>t*t*(3-2*t);
  const mix=(from,to,w)=>to.map((x,i)=>from[i]+(x-from[i])*w);
  const next=(from,to)=>to.map((v,i)=>v+12*Math.round((from[i]-v)/12));
  const free=t=>[2+t,10+t/12];
  const coast=.172,wait=.68,join=.55;
  function set(s,d,id){
    if(!C.has(id))return;
    const c=d.signal;
    d.key=id;
    d.tray=d.keep[id]??=C.tray(s,id);
    d.model=C.models[id];
    d.known=C.read(s,id);
    d.hint=null;
    d.flash="";
    d.manual=0;
    d.elapsed=null;
    d.paused=!d.motion;
    d.goal=d.shown=d.tray.hands.slice();
    if(d.tray.solved&&d.motion)d.shown=null;
    Object.assign(c,{id,time:0,dial:0,active:d.tray.solved&&!d.paused,rate:1});
  }
  function open(s,preferred,motion=true){
    const ready=C.models.findIndex((_,i)=>C.read(s,i)&&!C.running(s,i));
    const restored=C.models.findIndex((_,i)=>C.running(s,i));
    const first=C.has(preferred)?preferred:ready>=0?ready:Math.max(0,restored);
    const d={keep:[],motion,signal:{stroke:0,repair:0}};
    set(s,d,first);
    return d;
  }
  function preview(d){
    const h=C.hint(d.tray);
    d.hint=h&&h.left?h:null;
  }
  function step(s,d,n){
    const q=d.tray;
    if(q.solved||!d.known)return false;
    let key=n;
    if(!key){
      key=C.undo(q);
      if(!key)return false;
    }else if(!C.turn(s,q,key))return false;
    const c=d.signal;
    c.dial=key;c.stroke++;
    d.hint=null;
    d.from=d.shown.slice();
    d.manual=d.motion?coast:0;
    const coupling=d.model.gears[Math.abs(key)-1];
    d.goal=d.goal.map((v,i)=>v+Math.sign(key)*coupling[i]);
    if(!d.motion)d.shown=d.goal;
    if(q.solved){
      d.flash=C.mend(s,q)?"first":"again";
      d.elapsed=d.motion?0:null;
      c.repair++;
    }
    return true;
  }
  function again(s,d){
    if(!d.known)return;
    const from=d.shown||free(d.signal.time);
    C.reset(d.tray);
    set(s,d,d.key);
    if(d.motion){
      d.from=d.shown=from;
      d.manual=coast;
      d.goal=next(from,d.goal);
    }
  }
  function pause(d){
    if(!d.tray.solved)return;
    d.paused=!d.paused;
    const c=d.signal;
    if(d.paused)c.active=false;
    else if(d.elapsed===null){
      if(d.shown){
        d.elapsed=wait;
        c.time=0;
      }else c.active=true;
    }
  }
  function tick(d,dt){
    if(!Number.isFinite(dt)||dt<=0)return false;
    const c=d.signal;
    const busy=d.manual>0;
    if(busy){
      d.manual=Math.max(0,d.manual-dt);
      d.shown=mix(d.from,d.goal,ease(1-d.manual/coast));
    }
    if(!d.tray.solved||d.paused)return busy;
    if(d.elapsed!==null){
      d.elapsed+=dt;
      if(d.elapsed<wait)return busy;
      if(d.elapsed<wait+join){
        d.shown=mix(d.goal,next(d.goal,free(0)),ease((d.elapsed-wait)/join));
        return true;
      }
      dt=d.elapsed-wait-join;
      d.shown=d.elapsed=null;
      c.active=true;
    }
    if(c.active)c.time+=dt*c.rate;
    return c.active||busy;
  }
  return {open,set,step,again,preview,pause,tick};
})();
if(typeof module!=="undefined")module.exports=FrostDialMotion;