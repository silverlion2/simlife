"use strict";
// Earned cold-fire thread. Read the *posed* mantle and grip, with one
// timestamped buffer for all three strands. No particles own game state.
Art.watchtrail=(()=>{
  const {T}=Art;
  const {min,max,sin,cos}=Math;
  const count=18,cap=128,span=[.312,.29,.169],edge=[-1,-.191,.191,1];
  const V=()=>new T.Vector3();
  const clamp=x=>min(1,max(0,x));
  function create(scene){
    const geometry=new T.BufferGeometry(),index=[];
    const n=3*4*(count+1);
    const pos=new T.BufferAttribute(new Float32Array(n*3),3);
    const rgba=new T.BufferAttribute(new Float32Array(n*4),4);
    geometry.setAttribute("position",pos.setUsage(T.DynamicDrawUsage));
    geometry.setAttribute("color",rgba.setUsage(T.DynamicDrawUsage));
    for(let k=0;k<3;k++)for(let j=0;j<count;j++)for(let x=0;x<3;x++){
      const a=4*(k*(count+1)+j)+x;
      index.push(a,a+4,a+1,a+1,a+4,a+5);
    }
    geometry.setIndex(index);
    const material=new T.MeshBasicMaterial({
      side:T.DoubleSide,vertexColors:true,depthWrite:false,
      blending:T.AdditiveBlending,transparent:true,toneMapped:false
    });
    material.forceSinglePass=true;
    const mesh=new T.Mesh(geometry,material);
    mesh.name="灯迹";
    mesh.visible=false;mesh.frustumCulled=false;mesh.renderOrder=3;
    scene.add(mesh);
    const buffer=Array.from({length:cap},()=>({t:0,p:[V(),V(),V()]}));
    const points=Array.from({length:count+1},V);
    const cam=V(),view=V(),across=V(),axis=V(),right=V(),side=V(),temp=V();
    const hue=new T.Color();
    let size=0,tail=0,owner=null,last=-1;
    function hide(){
      mesh.visible=false;size=0;owner=null;last=-1;
    }
    function draw(v){
      const g=v.game,style=g.s.vigil?.style;
      const tag=v.hero?.userData;
      if(!style||v.build||!v.hero?.visible||!tag.mantle||!tag.hilt||g.result||
        v.feedback===0||v.rewind||v.song)return hide();
      const t=v.t;
      const prev=buffer[tail];
      const swap=owner!==v.hero||style!==last||t<prev.t||t-prev.t>.26;
      if(swap)size=0;
      owner=v.hero;last=style;
      if(t!==prev.t||swap){tail=(tail+1)%cap;size=min(cap,size+1);}
      const entry=buffer[tail];
      entry.t=t;
      tag.mantle.updateWorldMatrix(true,false);
      for(let i=0;i<2;i++)entry.p[i].set(i?.361:-.361,1.706,-.234).applyMatrix4(tag.mantle.matrixWorld);
      tag.hilt.getWorldPosition(entry.p[2]);
      if(size<2||entry.p[0].distanceToSquared(prev.p[0])>8.41){
        mesh.visible=false;size=1;return;
      }
      v.camera.getWorldPosition(cam);
      right.setFromMatrixColumn(v.camera.matrixWorld,0).normalize();
      hue.set(FrostNightfall.styles[style][1]);
      let visible=false;
      const calm=v.feedback===1,fast=g.h.dash>0;
      for(let k=0;k<3;k++){
        const hand=k===2,sign=k?1:-1;
        const duration=span[k]*(calm?.81:1);
        let j=0,len=0;
        for(let i=0;i<=count;i++){
          const a=i/count,time=t-duration*a;
          let older=buffer[(tail-j+cap)%cap];
          while(j+1<size&&older.t>time){
            j++;older=buffer[(tail-j+cap)%cap];
          }
          const newer=buffer[(tail-max(0,j-1)+cap)%cap];
          const f=clamp((time-older.t)/max(.00001,newer.t-older.t));
          const p=points[i].lerpVectors(older.p[k],newer.p[k],f);
          if(i)len+=min(.71,p.distanceTo(points[i-1]));
        }
        const speed=clamp((len-(hand?.217:.188))/(hand?.656:.661));
        if(speed>.008)visible=true;
        const light=speed*(calm?.643:.936)*(hand?1:.756);
        const width=(hand?.089:.067)*(fast?1.467:1);
        for(let i=0;i<=count;i++){
          const a=i/count;
          const p=points[i];
          // Embers shed their forward motion and rise after leaving the silk.
          if(!hand){
            p.y+=a*(.17*a+.081*sign*sin(t*9.74-4*a));
            p.x+=a*.133*sign*cos(11.8*t+6*a);
            p.z+=a*.131*sign*sin(7.6*t+9*a);
          }
        }
        side.copy(right);
        for(let i=0;i<=count;i++){
          const a=i/count;
          const p=points[i];
          axis.subVectors(points[min(count,i+1)],points[max(0,i-1)]);
          view.subVectors(cam,p);
          across.crossVectors(axis,view);
          if(across.lengthSq()<1e-8)across.copy(side);
          else if(across.normalize().dot(side)<0)across.negate();
          if(!i)side.copy(across);
          side.lerp(across,.796).normalize();
          const fade=(1-a)*(1-a*.863);
          const flicker=.726+.274*sin(8.3*t+14.682*a+k);
          const r=width*(.22+.78*(1-a*a))*(.782+.218*flicker);
          const glint=.082+.244*(1-a)**4;
          for(let z=0;z<4;z++){
            const u=4*(k*(count+1)+i)+z;
            temp.copy(p).addScaledVector(side,edge[z]*r);
            pos.setXYZ(u,temp.x,temp.y,temp.z);
            const alpha=z===0||z===3?0:light*fade*flicker;
            rgba.setXYZW(u,hue.r+glint,hue.g+glint,hue.b+glint,alpha);
          }
        }
      }
      mesh.visible=visible;
      if(visible)pos.needsUpdate=rgba.needsUpdate=true;
    }
    return {draw,hide,mesh};
  }
  function update(v){
    if(!v.game.s.vigil?.style){v.lampTrace?.hide();return;}
    (v.lampTrace??=create(v.scene)).draw(v);
  }
  return {create,update};
})();
