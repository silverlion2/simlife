"use strict";
// A preview has no victims, loot or live world to update. It still uses
// the same timings, grip positions, arrow profile and stellar charge as
// a real attack. Only the presentation clock advances here.
Art.salute=(()=>{
  const {T,release}=Art, B=FrostBallistics;
  function create(host,scene,view,voice){
    const traces=[],flights=[];
    const group=new T.Group();
    scene.add(group);
    const trial={
      quality:view.quality,fitting:true,hero:null,game:null,
      timed(mesh,life,step){
        if(!view.feedback)mesh.material.opacity=.535;
        group.add(mesh);
        traces.push({mesh,step});
      }
    };
    let now=0,k=-1,cut=null,stage=0,draw=0,last=-1,beat=0,weapon=-1;
    function clearSteel(){
      for(const p of traces)release(p.mesh);
      traces.length=0;
      cut=null;
    }
    function reset(){
      clearSteel();
      for(const p of flights)release(p.mesh);
      flights.length=0;
      trial.hero=null;trial.game=null;
      if(host.dataset){
        delete host.dataset.phase;
        delete host.dataset.combo;
      }
      now=0;k=last=weapon=-1;
    }
    function ready(actor,preview,id,plan){
      reset();
      weapon=id;beat=plan.period;
      draw=B.drawTime(id,preview.stat.balance.beat);
      trial.hero=actor;
      trial.game={
        art:{cut:null,volley:B.state()},
        s:{equip:preview.gear},
        h:{x:0,z:0,dash:0,cast:0,angle:0},
        attributes:preview.stat,emit(){}
      };
      if(host.dataset)host.dataset.phase="lead";
    }
    // Birth is measured before displaying a frame. On a slow renderer
    // the first visible arrow has already travelled the missed distance.
    function launch(body){
      const g=trial.game,volley=g.art.volley;
      B.loose(g,{id:weapon,yaw:body.angle,serial:k+1,combo:k,kind:0,power:1});
      const shot=volley.flying.pop();
      const mesh=FrostFX.volley.build(shot);
      const anchor=new T.Vector3();
      group.add(mesh);
      flights.push({shot,mesh,anchor,start:k*beat+draw,newborn:true});
    }
    function prepare(body,seconds){
      if(!trial.game||seconds<0)return;
      const g=trial.game;
      now=seconds;
      if(k!==body.combo){
        clearSteel();
        k=body.combo;stage=0;
        if(host.dataset){
          host.dataset.phase="wind";
          host.dataset.combo=String(k+1);
        }
      }
      const age=seconds-k*beat;
      g.h.angle=body.angle;
      if(B.ranged(weapon)){
        if(age<draw){
          if(weapon===B.bow&&body.action){
            g.art.volley.draw={id:B.bow};
            body.action.nocked=B.nocked(g);
          }
          return;
        }
        if(last!==k){
          last=k;g.art.volley.draw=null;
          launch(body);
          voice(weapon,k);
          if(host.dataset)host.dataset.phase="release";
        }
        if(weapon===B.bow&&g.art.volley.snap){
          g.art.volley.snap.age=age-draw;
          body.bowSnap=B.recovery(g);
        }
      }else if(body.cut){
        if(!cut){
          cut=body.cut;
          g.art.cut=cut;
        }else{
          cut.age=body.cut.age;
          body.cut=cut;
        }
        cut.angle=body.angle;
      }else if(cut){
        clearSteel();g.art.cut=null;
        if(host.dataset)host.dataset.phase="rest";
      }
    }
    function show(){
      if(!trial.game)return;
      if(cut){
        if(!traces.length)FrostFX.blades.trace(trial,cut);
        const parts=cut.parts||[cut];
        while(stage<parts.length&&cut.age>=parts[stage].wind){
          voice(weapon,k,stage++);
          if(host.dataset)host.dataset.phase="release";
        }
        for(const p of traces)p.step();
      }
      for(let i=flights.length-1;i>=0;i--){
        const f=flights[i],p=f.shot,m=f.mesh;
        p.t=Math.max(0,now-f.start);
        const distance=p.t*p.speed;
        if(distance>Math.min(p.left,9.82)){
          release(m);flights.splice(i,1);
          continue;
        }
        if(f.newborn){
          f.newborn=false;
          if(p.id===B.staff)
            trial.hero.userData.hilt.userData.orbit.star.getWorldPosition(f.anchor);
        }
        p.x=distance*Math.sin(p.yaw);
        p.z=distance*Math.cos(p.yaw);
        m.position.set(p.x,0,p.z);
        m.userData.animate();
        if(p.id===B.staff){
          // Ease out of the staff's live socket as the spark flies free.
          const blend=Math.exp(-18.341*p.t);
          m.position.x+=blend*f.anchor.x;
          m.position.z+=blend*f.anchor.z;
          m.position.y+=blend*(f.anchor.y-B.height(B.staff,0));
        }else m.position.y+=.004;
      }
    }
    return {ready,reset,prepare,show,group};
  }
  return {create};
})();
