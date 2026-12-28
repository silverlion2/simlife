"use strict";
// The brass rim is exactly as broad as the contact cylinder. Its
// ratchet spins up when the projected flight would be stopped here.
Art.capstans = (() => {
  const { T, Form, pi, tau, lit, alloy, tile, random } = Art;
  const { min, max, sin, cos } = Math;
  const F = FrostFlail, { clamp, smooth } = F;
  const dark = alloy(0x221d26), iron = alloy(0x514752), gold = alloy(0xd4a566),
    brass = alloy(0x9f6130), old = alloy(0x684634), tin = alloy(0xb7b2ac),
    oak = tile(0,0x5d3220), ash = tile(0,0xae754d), pitch = tile(2,0x2d2631);
  const ivory = 0xffdaa1;
  function disk(f,c,y,r,w) {
    f.hoop(c,0,y,0,r,w,pi/2,0,0,32);
  }
  function fixture(post) {
    const assembly = new T.Group();
    assembly.name = post.name + "绞盘";
    assembly.position.set(post.x,0,post.z);
    const tone = lit(post.tint);
    const f = new Form(), reel = new Form(), nav = new Form();
    f.turn(pitch,0,0,0,[[-.107,.452],[.013,.704],[.064,.696],[.093,.597],[.117,.577],[.13,0]],1,20);
    disk(f,brass,.075,.628,.024);
    disk(f,iron,.118,.531,.027);
    disk(f,dark,.026,.728,.054);
    for (let j=0;j<12;j++) {
      const a=tau*j/12, x=sin(a),z=cos(a);
      f.box(iron,.572*x,.091,.572*z,.128,.081,.233,0,a);
      f.rock(j%3 ? tin : gold,x*.615,.15,z*.615,.074,.068,.074);
      f.box(dark,.372*x,.144,.372*z,.144,.067,.244,0,a);
      f.rock(brass,.29*x,.173,.29*z,.086,.05,.083);
    }
    f.turn(iron,0,0,0,[[.035,.214],[.158,.255],[.167,.215],[.18,0]],1,12);
    disk(f,tin,.157,.229,.016);
    f.rod(old,0,.176,0,.277,.02,.277);
    for (let j=0;j<7;j++) {
      const a = j*tau/7;
      f.rock(brass,.195*sin(a),.183,.195*cos(a),.086,.12,.086);
    }
    reel.turn(dark,0,0,0,[[.131,.281],[.195,.434],[.213,.54],[.327,.526],
      [.419,.336],[.751,.317],[.83,.474],[.948,.504],[1.011,.411],[1.036,0]],1,24);
    reel.turn(oak,0,0,0,[[.312,.49],[.376,.476],[.429,.341],[.767,.337],[.816,.45],[.926,.457]],1,18);
    for (const y of [.291,.871]) {
      disk(reel,brass,y,.504,.052);
      disk(reel,gold,y+.033,.513,.014);
      for (let i=0;i<18;i++) {
        const a = tau*i/18;
        reel.box(i%3?iron:brass,.531*sin(a),y,.531*cos(a),.106,.163,.184,0,a);
        reel.rock(tin,.561*sin(a),y+.078,.561*cos(a),.068,.065,.068);
      }
    }
    for (let i=0; i<6; i++) {
      const a=tau*i/6;
      reel.box(ash,.301*sin(a),.589,.301*cos(a),.322,.461,.095,0,a);
    }
    for (let j=0; j<6; j++) disk(reel,j===3 ? tone : j%2 ? brass : old,.416+j*.061,.392,.034);
    for (let i=0; i<4; i++) {
      const a=tau*i/4;
      const pt=(r,y)=>[r*sin(a),y,r*cos(a)];
      reel.box(iron,...pt(.485,.564),.129,.571,.137,0,a);
      reel.box(brass,...pt(.554,.564),.086,.502,.026,0,a);
      reel.rock(gold,...pt(.57,.591),.156,.224,.091,0,a);
      reel.rock(tone,...pt(.613,.591),.079,.139,.049,0,a);
    }
    disk(reel,tone,.945,.453,.032);
    disk(reel,gold,.988,.425,.015);
    reel.rod(brass,0,1.014,0,.79,.03,.79);
    reel.rod(dark,0,1.037,0,.71,.023,.71);
    disk(reel,tin,1.045,.306,.017);
    // The number of gems distinguishes the sites without relying on hue.
    for (let i=0; i<=post.id; ++i) {
      const u = (i-post.id*.5)*.159;
      reel.rock(gold,u,1.041,0,.172,.068,.327);
      reel.rock(tone,u,1.059,0,.106,.051,.249);
    }
    disk(nav,tone,.03,.755,.018);
    for (let i=0;i<6;i++) {
      const a=tau*i/6;
      nav.rock(tone,.804*sin(a),.031,.804*cos(a),i%2?.051:.094,.038,i%2?.104:.279,0,a);
    }
    const base=f.bake(), body=reel.bake(), crest=nav.bake();
    const shadow=Art.shadow(2.193,1.776,.836);
    const flare=Art.halo(post.tint,1.291,.278);
    flare.position.y=1.097;
    const lamp=Art.halo(0xff9633,2.736,.696);
    lamp.position.y=.823;
    assembly.add(base,body,crest,shadow,flare,lamp);
    return { assembly, body, crest, flare, lamp, post };
  }
  // The broken teeth start on the outer rim and leave the drum tangentially.
  // Sample by age, rather than stepping a second simulation on the GPU.
  function scatter(view, p, head) {
    const rng=random(27192+p.id);
    const rough = new T.MeshStandardMaterial({color:0xb07941,metalness:.512,roughness:.463});
    const teeth = new T.InstancedMesh(new T.BoxGeometry(),rough,18);
    teeth.name = "飞散的棘齿";
    teeth.frustumCulled=false;
    const angle = F.bearing(head,p);
    const parts = Array.from({length:18},(_,i)=>{
      const a=tau*i/18, speed=.56+2.88*rng();
      teeth.setColorAt(i,new T.Color([0xc3c5c4,p.tint,0xf9c277,0x754f36][i%4]));
      return {
        x:p.x+.534*sin(a),z:p.z+.534*cos(a),y:i%2?.324:.882,
        vx:speed*sin(a+.586)+1.216*sin(angle),vz:speed*cos(a+.586)+1.216*cos(angle),
        vy:1.071+rng()*3.216,spin:3+17*rng(),a,
      };
    });
    const tmp = new T.Object3D();
    function tick(u) {
      const t = 1.276*max(0,u), s = 1-smooth(clamp((u-.747)/.251));
      tmp.scale.set(s*.106,s*.161,s*.184);
      parts.forEach((o,i)=>{
        const t1=(o.vy+Math.sqrt(o.vy*o.vy+29*(o.y-.095)))/14.5;
        const t2=max(0,t-t1);
        const y=max(.095,o.y+t*(o.vy-7.25*t),.095+t2*(1.263-7.25*t2));
        const run=min(t,t1) + (1-Math.exp(-6*t2))*.059;
        tmp.position.set(o.x+o.vx*run,y,o.z+o.vz*run);
        tmp.rotation.set(o.spin*min(t,t1+.091),o.a+4*run,run*o.spin*.347);
        tmp.updateMatrix();
        teeth.setMatrixAt(i,tmp.matrix);
      });
      teeth.instanceMatrix.needsUpdate=true;
    }
    tick(0);
    view.timed(teeth,1.276,tick);
  }
  function event(view, {event,p,a,head,post,damage}) {
    const r=view.game.abbey;
    if(!r)return;
    const rich=view.feedback!==0;
    if(event==="snag"){
      view.pulse(p,p.tint,1.531);
      if(rich){
        scatter(view,p,head);
        view.sparks(p,p.tint,14);
        view.sparks(head,ivory,13);
      }
    }else if(event==="turn" || event==="counter"){
      view.pulse(head,post?.tint||0x9bffd6,.887);
      if(rich)view.sparks(head,0xffe2a9,12);
    }else if(event==="land"){
      view.pulse(head,0xff833d,a?.kind===2?1.145:.68);
      if(rich)view.sparks(head,0xff9c54,7);
    }else if(event==="hit"&&damage>0&&rich) {
      view.sparks(head,0xf1994c,9);
    }else if(event==="surge" && rich) {
      view.pulse(r.owner,0xf25528,1.778);
    }
  }
  function create(view) {
    const g=view.game, r=g.abbey, root=new T.Group();
    root.name="放舟绞盘";
    view.scene.add(root);
    const all=r.posts.map(fixture);
    for(const part of all)root.add(part.assembly);
    const draw=Art.keelmark.create(root);
    const step=()=>{
      const a=g.result || r.finished || r.failed ? null : r.action;
      const still = !view.feedback;
      const clock = still ? 0 : r.seconds;
      draw(a, still);
      for(const {post:p,body,crest,flare,lamp} of all) {
        const u=p.broken ? still ? 1 : clamp((r.seconds-p.time)/.379) : 0;
        body.visible=u<1;
        body.position.y=-1.119*smooth(u);
        const aimed=a?.stop?.post===p;
        const first=r.order[0]===p.id;
        body.rotation.y=clock*.236+(aimed?1.88*a.t:0)+u*2.119;
        crest.rotation.y=clock*(aimed ? 1.391 : .189);
        crest.visible=!p.broken || first;
        crest.scale.setScalar(first?.703:1);
        crest.position.y=first?.129:0;
        flare.visible=!p.broken || first;
        flare.position.y=first?.24:1.067;
        flare.material.opacity=(aimed?.683:first?.461:.331)+.093*sin(clock*3.629+p.id);
        lamp.visible=aimed;
        lamp.material.opacity=.41+.167*sin(clock*13.542);
      }
    };
    step();
    return { root, all, step };
  }
  return { create, event };
})();
