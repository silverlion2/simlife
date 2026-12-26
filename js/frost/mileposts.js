"use strict";
Art.mileposts=(()=>{
  const {T,Form,tau,pi,alloy,tile,lit}=Art;
  const oak=tile(0,0xa57551),timber=tile(0,0x5e3726);
  const black=alloy(0x413533),gold=alloy(0xd19850);
  function rim(r,color,width=.071,opacity=.91){
    const m=new T.Mesh(new T.RingGeometry(r-width,r,64),
      new T.MeshBasicMaterial({color,transparent:true,opacity,depthWrite:false,side:T.DoubleSide}));
    m.rotation.x=-pi/2;
    m.position.y=.051;
    return m;
  }
  function sign(side){
    const f=new Form();
    f.box(timber,0,1.091,0,.156,2.32,.144);
    f.box(black,0,.26,0,.244,.592,.245);
    f.box(gold,0,.51,0,.253,.089,.272);
    for(const height of [.97,1.41]){
      f.box(oak,0,height,0,1.39,.362,.21);
      for(const z of [-.108,.108]){
        f.face(oak,[[side*.662,height-.181,z],[side*1.045,height,z],[side*.662,height+.181,z]],[[0,0],[1,.5],[0,1]]);
        for(let i=-1;i<=1;i++){
          const x=.468*i;
          for(const s of [-1,1])f.beam(gold,[x-side*.094,height+s*.111,z],[x+side*.053,height,z],.048);
        }
      }
    }
    f.rod(black,0,1.881,0,.367,.179,.353);
    f.rod(lit(0xffbf60),0,2.113,0,.257,.318,.261);
    f.tip(gold,0,2.329,0,.484,.3,.48);
    f.glow(0,2.14,.11,0xffb441,1.181,.69);
    const m=f.bake();
    m.rotation.y=-side*.41;
    return m;
  }
  function crate(){
    const f=new Form();
    for(let j=0;j<7;j++)f.box(j%2?oak:timber,j*.181-.543,.431,0,.176,.835,.785);
    for(const s of [-1,1]){
      for(const y of [.115,.766])f.box(oak,0,y,s*.431,1.331,.167,.12);
      f.box(black,s*.454,.451,0,.112,.918,1.022);
      for(const a of [-1,1]){
        for(const y of [.133,.73])f.orb(gold,s*.454,y,a*.511,.071,.072,.037);
      }
      f.box(gold,s*.516,.45,0,.181,.113,.984);
    }
    f.box(0x7c1d11,0,.445,.413,.54,.351,.054);
    f.box(gold,0,.446,.441,.22,.221,.037,0,0,.785);
    f.rod(black,0,.9,0,.187,.18,.188);
    f.sweep(0x402622,[[0,.98,0,.039],[0,1.132,0,.034],[.171,1.181,.063,.029],[.263,1.136,.092,.027]]);
    const model=f.bake();
    const ember=Art.halo(0xff6719,.73,.92);
    ember.position.set(.274,1.136,.092);
    model.add(ember);
    model.userData.ember=ember;
    return model;
  }
  function mark(model,r){
    const group=new T.Group();
    const shadow=Art.shadow(r*2.35,r*1.357,.91);
    const lamp=rim(r,0xffdf95,.053);
    group.add(model,lamp,shadow);
    group.userData={lamp,model};
    return group;
  }
  function place(root,group,p,angle=0){
    group.position.set(p.x,.018,p.z);
    group.rotation.y=angle;
    root.add(group);
    group.visible=false;
    return group;
  }
  function create(root,c){
    const [origin,fork,wreck,dump,head,east,,raid]=c.map.stations;
    const hoist=Art.leafbridge.build(c.map);
    root.add(hoist);
    const at=(p,s,x,z)=>({x:p.x+x*s,z:p.z+z});
    const signs=[fork,east].map(p=>[-1,1].map(s=>place(root,mark(sign(s),.96),at(p,s,3.63,-2.69))));
    const winches=[-1,1].map(s=>place(root,mark(Art.leafbridge.winch(s),1.24),at(head,s,4.46,-4.62)));
    const freight=[-1,1].map((s,i)=>place(root,mark(crate(),1.11),
      at(dump,s,i?4.35:4.04,i?-1.52:-2.43),s*.27));
    const body=Art.neighbor([2,3,5][c.j.zone]);
    const help=at(wreck,-1,4.21,-2.35);
    const rescue=place(root,mark(body,.93),help,1.247);
    const ring=rim(1,0xd88746,.0077,.63);
    root.add(ring);
    const start=new T.Vector3(),end=new T.Vector3();
    let since=-1;
    function pulse(m,ready,time){
      m.userData.lamp.visible=ready;
      if(ready)m.userData.lamp.material.opacity=.71+.25*Math.sin(time*4.78);
    }
    function advance(g){
      const h=g.h,t=g.time;
      hoist.visible=Math.abs(c.map.bridge.z-h.z)<42;
      if(hoist.visible)hoist.userData.pose(c.bridge);
      for(let j=0;j<2;j++){
        const flags=signs[j];
        for(const m of flags){
          m.visible=FrostWayline.distance(m.position,h)<34;
          if(m.visible)pulse(m,c.mode==="fork"&&FrostCaravan.forkId(c)===j,t);
        }
      }
      for(const [i,m] of winches.entries()){
        m.visible=FrostWayline.distance(m.position,h)<34;
        if(!m.visible)continue;
        const q=c.j.stage===2?c.todo[i]:null;
        pulse(m,!!q&&!q.done&&!c.fighting,t);
        m.userData.model.userData.pose((i?1:-1)*(c.bridge*6.97+(q?.done||c.j.stage>2?1.27:q?.type==="gear"?FrostCaravan.needle(c,q)*.62:0)));
      }
      for(const [i,m] of freight.entries()){
        const q=c.j.stage===1&&c.j.choices[0]===1?c.todo[i]:null;
        m.visible=c.j.stage===1&&c.j.choices[0]===1&&!q?.broken && FrostWayline.distance(m.position,h)<33;
        if(m.visible){
          const light=m.userData.model.userData.ember;
          light.visible=!q?.done;
          light.material.opacity=.744+.205*Math.sin(t*21.37);
          pulse(m,!!q&&!q.done,t);
        }
      }
      if(c.j.help&&since<0&&rescue.visible){
        since=t;
        start.copy(rescue.position);
        end.set(c.cart.x,.054,c.cart.z);
      }
      const progress=since>=0?FrostWayline.clamp((t-since-.56)/1.61,0,1):0;
      rescue.visible=c.j.help?since>=0&&progress<1:
        c.j.stage===1&&c.j.choices[0]===0&&FrostWayline.distance(rescue.position,h)<34;
      if(rescue.visible){
        if(since>=0){
          rescue.position.lerpVectors(start,end,progress);
          rescue.rotation.y=FrostWayline.angle(start,end);
        }
        const k=since<0?1:Math.max(0,1-(t-since)*1.97);
        body.userData.stride(t,t*11,progress>0?.91:0,0,k*.71,0,k);
        pulse(rescue,since<0,t);
      }
      ring.visible=c.fighting;
      if(ring.visible){
        ring.position.set(c.site.x,.052,c.site.z);
        ring.scale.setScalar(c.site.r);
        ring.material.opacity=.47+.132*Math.sin(t*3);
      }
    }
    return {advance,signs,hoist,winches,freight,rescue,ring};
  }
  return {rim,create,crate,sign};
})();
