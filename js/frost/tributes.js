"use strict";
// A strand follows each side of the lane, supported by existing gas lamps.
// No props are placed on the road. Every pendant belongs to one resident.
Art.tributes=(()=>{
  const {T,Form,alloy,lit,tau,pi}=Art, {sin,cos}=Math;
  const iron=alloy(0x262737),brass=alloy(0xcd8b36),gilt=alloy(0xf8d085),aged=alloy(0x845537);
  const span=5.51;
  const height=z=>3.67+2.85*(Math.cosh(z*.118)-1);
  const place=i=>{
    const side=i%2?1:-1;
    const z=(1-Math.floor(i/2))*3.43;
    return {x:side*2.83,y:height(z),z,side};
  };
  function line(f,side){
    const x=side*2.83;
    for(const d of [-1,1]){
      const z=d*span,X=x+side*.55,Y=height(z);
      f.beam(aged,[x,1.985,z],[X,2.31,z],.058);
      f.beam(brass,[X,2.28,z],[X,Y-.283,z],.091,.091,true);
      f.beam(brass,[X,Y-.28,z],[x,Y,z],.081,.081,true);
      for(const y of [2.32,2.74,Y-.29])f.rod(gilt,X,y,z,.14,.079,.14);
      f.hoop(gilt,x,Y,z,.104,.029,0,pi/2);
      f.beam(iron,[x,Y-.09,z],[X,Y-.85,z],.048);
      f.rock(gilt,X,Y-.191,z,.142,.281,.14);
    }
    for(let j=0;j<36;j++){
      const z=span*(j/18-1),t=z+span/18;
      f.beam(iron,[x,height(z),z],[x,height(t),t],.031);
      if(j%3===1)f.orb(brass,x,height(z),z,.068,.068,.068);
    }
  }
  function plaque(group,message){
    // Typeset on the actual hanging tablet, including in photos, with a
    // separate text caption for small screens or unfamiliar characters.
    const p=document.createElement("canvas");p.width=512;p.height=144;
    const ctx=p.getContext("2d");
    ctx.fillStyle="#17191e";
    ctx.fillRect(0,0,p.width,p.height);
    for(let i=0;i<42;i++){
      ctx.fillStyle="rgba(254,228,177,"+(.025+.027*sin(i*3.768))+")";
      ctx.fillRect(0,i*3.48,p.width,2);
    }
    ctx.textBaseline="middle";ctx.textAlign="center";
    ctx.font='700 91px "Noto Serif CJK SC","Songti SC","SimSun",serif';
    ctx.fillStyle="#ffdf9c";
    [...message].forEach((ch,k)=>ctx.fillText(ch,91+k*110,76));
    ctx.strokeStyle="#d4a563";ctx.lineWidth=6;ctx.strokeRect(5,5,502,134);
    const tex=new T.CanvasTexture(p);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;
    const plate=new T.Mesh(new T.PlaneGeometry(.573,.161),new T.MeshBasicMaterial({map:tex}));
    plate.position.set(0,-1.012,.035);
    group.add(plate);
  }
  function seal(f,i,z,pigment,level){
    f.hoop(brass,0,-.516,z,.164,.028,0,0,0,24);
    f.hoop(gilt,0,-.516,z+.01,.141,.007);
    f.rod(iron,0,-.516,z-.006,.318,.036,.318,pi/2);
    const p=(x,y,h=0)=>[x*.106,-.516+.106*y,z+.022+h];
    const stroke=(x,y,u,v,r=.019,tint=gilt)=>f.beam(tint,p(x,y),p(u,v),r,r,true);
    if(i===0){
      f.hoop(gilt,...p(0,.756),.023,.01);
      f.turn(gilt,0,-.584,z+.029,[[0,.102],[.038,.062],[.091,.051],[.128,.02]],.39,10);
      f.orb(pigment,...p(0,-.71),.046,.046,.046);
    }else if(i===1||i===2){
      stroke(0,-1,.03,.77,.014);
      for(const d of [-1,1])for(let n=0;n<(i===1?3:2);n++){
        const y=n*.476-.483;
        f.rock(gilt,...p(d*.29,y+.139),i===1?.047:.064,.078,.029,0,0,-d*.79);
      }
      f.rock(i===1?gilt:pigment,...p(0,.708),.052,.085,.034);
    }else if(i===3){
      f.hoop(gilt,...p(0,.784),.022,.012);
      stroke(0,-.97,0,.66);stroke(-.48,.424,.48,.424);
      for(const d of [-1,1]){
        stroke(0,-.918,d*.676,-.48);
        stroke(d*.676,-.48,d*.81,-.174);
      }
    }else if(i===4){
      stroke(-.562,-.88,.397,.669);
      f.hoop(gilt,...p(.484,.731),.016,.008);
      f.hoop(pigment,...p(-.315,.16),.047,.008);
      stroke(.07,.422,.554,-.65,.011);
    }else{
      for(let j=0;j<4;j++){
        const a=j*pi/2;
        f.rock(j%2?gilt:pigment,...p(.5*sin(a),.5*cos(a)),.048,.114,.026,0,0,a);
      }
      f.hoop(gilt,...p(0,0),.069,.005);
    }
    for(let j=0;j<level;j++)f.rock(pigment,...p((j-(level-1)/2)*.452,-1.604),.026,.044,.027);
  }
  function pendant(i,choice,level){
    const f=new Form(),writer=FrostFireside.stories[i],pos=place(i);
    const color=writer.pigment[choice-1],glass=lit(color);
    const n=choice===1?6:8;
    const y=-.536,shade=choice===1?.244:.287;
    f.hoop(brass,0,-.041,0,.076,.019);
    f.hoop(gilt,0,-.148,0,.073,.021,0,pi*.5);
    f.turn(brass,0,-.33,0,[[0,.292],[.056,.26],[.081,.156],[.111,.069],[.174,.038]],1,n);
    f.turn(glass,0,y,0,[[-.231,.178],[-.14,shade],[.117,shade],[.218,.172]],1,n);
    f.turn(aged,0,-.881,0,[[0,.046],[.061,.123],[.094,.197],[.135,.24],[.155,.229]],1,n);
    for(const [off,r] of [[-.752,.236],[-.694,shade-.019],[-.337,.291],[-.262,.232]])
      f.hoop(gilt,0,off,0,r,.012,pi/2,0,0,n);
    f.rod(iron,0,y,0,.343,.521,.343);
    for(let k=0;k<n;k++){
      const a=tau*k/n;
      const edge=(w,h)=>[sin(a)*w,y+h,cos(a)*w];
      const shape=[edge(.222,-.215),edge(shade,-.141),edge(shade,.119),edge(.274,.204)];
      for(let j=0;j<3;j++)f.beam(brass,shape[j],shape[j+1],.026,.029);
      f.orb(gilt,...edge(.266,.225),.057,.057,.057);
      if(level>1){
        const A=tau*(k+.5)/n;
        const point=(px,py)=>[sin(A)*(.015+shade*cos(pi/n))+cos(A)*px,y+py,cos(A)*(.015+shade*cos(pi/n))-sin(A)*px];
        f.beam(gilt,point(-.077,-.119),point(0,-.049),.013);
        f.beam(gilt,point(.077,-.119),point(0,-.049),.013);
        f.rock(gilt,...point(0,.045),.042,.118,.031,0,A);
      }
    }
    seal(f,i,shade+.038,glass,level);
    for(const d of [-1,1]){
      f.beam(aged,[d*.129,-.817,0],[d*.197,-.926,0],.019);
      f.orb(gilt,d*.312,-1.012,0,.039,.075,.05);
      if(level===3){
        for(let j=0;j<4;j++)f.beam(j===3?gilt:alloy(color),[d*.259,-1.087,.01],[d*(.251+.013*j),-1.215+.039*(j%2),-.01],.014);
        f.rod(gilt,d*.254,-1.106,0,.043,.042,.043);
      }
    }
    f.box(brass,0,-1.012,0,.604,.19,.056);
    const glow=f.glow(0,y,.013,color,2.15,.43);
    const root=f.bake();
    plaque(root,writer.tones[choice-1]);
    root.position.set(pos.x,pos.y,pos.z);
    root.rotation.order="YXZ";
    root.userData={glow,i,choice,level};
    return root;
  }
  const token=s=>s.neighbors.lamps.map((v,i)=>v?s.neighbors.rank[i]*3+v:0).join(".");
  function install(view){
    const s=view.game.s, next=token(s);
    if(view.tribute?.userData.token===next)return;
    if(view.tribute){Art.release(view.tribute);view.tribute=null;}
    const chosen=s.neighbors.lamps;
    if(!chosen.some(Boolean))return;
    const f=new Form();
    for(const side of [-1,1])if(chosen.some((v,i)=>v&&place(i).side===side))line(f,side);
    const root=f.bake();
    const fixtures=new Map();
    for(const [i,choice] of chosen.entries()){
      if(!choice)continue;
      const lamp=pendant(i,choice,s.neighbors.rank[i]);
      fixtures.set(i,lamp);
      root.add(lamp);
    }
    root.userData={token:next,fixtures};
    view.tribute=root;
    view.scene.add(root);
    view.gl.shadowMap.needsUpdate=true;
    draw(view,view.t||0);
  }
  function draw(view,t){
    const page=view.tribute;
    if(!page)return;
    const human=view.game.h;
    for(const [i,lamp] of page.userData.fixtures){
      const q=lamp.position;
      // Fold a lamp out of the way of an orthographic sight line.
      const close=!view.build&&!view.parley&&Math.abs(q.x-human.x)<1.01&&Math.abs(q.z-human.z-3.11)<1.83;
      lamp.visible=!close;
      const sway=view.feedback===0?0:sin(t*2.13+i)*.026+sin(t*1.34)*.039;
      const alignment=view.parley?.exhibit===i?view.parley.turn:0;
      lamp.rotation.set(sway*.62,.086*sin(i+3*t*.13)+alignment,sway);
      lamp.userData.glow.material.opacity=(.231+.132*sin(t*1.62+i)+.07*cos(t*2.41))*view.lampScale;
    }
  }
  return {install,draw,place,token,pendant};
})();
