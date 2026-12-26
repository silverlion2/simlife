"use strict";
// Local radar is relative to the camera. Open the copper lid to see
// the entire strait, north up. Pointing uses the last drawn projection
// so a held helm cannot move a selected course by a frame.
const FrostRose=(()=>{
  const {PI,sin,cos,hypot,min,max}=Math;
  const tau=PI*2;
  const H=typeof module!=="undefined"?require("./leadline"):FrostLeadline;
  function projection(r,heading,wide){
    const {x,z}=r.map;
    const ox=wide?0:r.boat.x,oz=wide?0:r.boat.z,angle=wide?0:heading;
    const c=cos(angle),s=sin(angle);
    const extent=wide?hypot(x,z)*1.03: r.chapter===1?51:64;
    const scale=140/extent;
    function screen(p){
      const dx=p.x-ox,dz=p.z-oz;
      return {x:(c*dx+s*dz)*scale,z:(c*dz-s*dx)*scale};
    }
    function chart(x,z){
      if(!Number.isFinite(x+z)||hypot(x,z)>142)return null;
      const p={x:ox+(c*x-s*z)/scale,z:oz+(c*z+s*x)/scale};
      return Math.abs(p.x)<=r.map.x+.25&&Math.abs(p.z)<=r.map.z+.25?p:null;
    }
    return {screen,chart,ox,oz,scale,extent,angle};
  }
  function rose(canvas,r){
    const c=canvas.getContext("2d"),m=r.map,b=r.boat;
    let last=null;
    const amber="#ffc655",jade="#72ffe2",blue="#72cbe9",red="#ff8764",ivory="#fff4d3",ink="#07131a";
    const fill=color=>{c.fillStyle=color;c.fill();};
    const line=(color,w=1)=>{c.lineWidth=w;c.strokeStyle=color;c.stroke();};
    const dot=(x,z,R,color,edge=null,w=1)=>{
      c.beginPath();c.arc(x,z,R,0,tau);
      if(color)fill(color);
      if(edge)line(edge,w);
    };
    const segment=(x,z,u,v,color,w)=>{
      c.beginPath();c.moveTo(x,z);c.lineTo(u,v);line(color,w);
    };
    const diamond=(x,z,h,color)=>{
      c.beginPath();c.moveTo(x,z-h);c.lineTo(x+h*.84,z);c.lineTo(x,z+h);c.lineTo(x-h*.84,z);
      c.closePath();fill(color);line(ink,1.6);
    };
    function arrow(x,z,a,k,color){
      c.save();c.translate(x,z);c.rotate(a);c.scale(k,k);
      c.beginPath();c.moveTo(0,-11);c.lineTo(7,7);c.lineTo(0,4);c.lineTo(-7,7);
      c.closePath();fill(color);line(ink,1.74);c.restore();
    }
    function draw(yaw,goal,wide,t){
      last=projection(r,yaw,wide);
      const {scale:k,angle,screen,ox,oz}=last,F=wide?.72:1;
      if(canvas.width!==(wide?968:440))canvas.width=canvas.height=wide?968:440;
      c.setTransform(canvas.width/320,0,0,canvas.height/320,canvas.width*.5,canvas.height*.5);
      c.clearRect(-160,-160,320,320);
      dot(0,0,156,"#07151be6","#d1b682",1.579);
      dot(0,0,151,null,"#594323",1.4);
      c.save();
      c.beginPath();c.arc(0,0,141,0,tau);c.clip();
      const sky=c.createRadialGradient(0,-70,4,0,0,169);
      sky.addColorStop(0,"#23525e");sky.addColorStop(.71,"#0b2934");sky.addColorStop(1,"#03131a");
      c.fillStyle=ink;c.fillRect(-142,-142,284,284);
      c.save();
      c.rotate(-angle);
      c.scale(k,k);c.translate(-ox,-oz);
      c.beginPath();c.rect(-m.x,-m.z,2*m.x,2*m.z);fill(sky);line("#c3ab72",1.4/k);
      c.clip();
      // The grid stays with the coastline and doubles as a scale.
      c.beginPath();
      for(let x=-120;x<=120;x+=20){c.moveTo(x,-150);c.lineTo(x,150);}
      for(let z=-140;z<=140;z+=20){c.moveTo(-150,z);c.lineTo(150,z);}
      line("#e8e5d51d",1/k);
      for(const p of m.banks){
        dot(p.x,p.z,p.r,"#43bfc020","#79dcd72e",1/k);
        const a=H.bearing({x:0,z:0},{x:p.vx,z:p.vz});
        for(let i=-1;i<=1;i++){
          const x=p.x+sin(a)*i*5,z=p.z-cos(a)*i*5;
          c.beginPath();c.moveTo(x-3*cos(a),z-3*sin(a));
          c.lineTo(x+2*sin(a),z-2*cos(a));c.lineTo(x+3*cos(a),z+3*sin(a));
          line("#85e5ff84",1.29/k);
        }
      }
      const path=m.marks.slice(r.index);
      if(goal){
        c.setLineDash([4/k,4/k]);
        c.beginPath();c.moveTo(b.x,b.z);c.lineTo(goal.x,goal.z);
        if(wide)for(const p of path.slice(1))c.lineTo(p.x,p.z);
        line("#a4ffefac",1.59*F/k);
        c.setLineDash([]);
      }
      for(const p of m.rocks){
        const ice=["glacier","ice"].includes(p.type);
        dot(p.x,p.z,p.r+.84,"#84e9e552");
        c.beginPath();
        for(let j=0;j<19;j++){
          const a=tau*j/19,R=p.r*(.97+.059*sin(j*1.34+p.i)+.067*cos(j*2.55));
          c.lineTo(p.x+sin(a)*R,p.z+cos(a)*R);
        }
        c.closePath();
        fill(ice?"#698ea8":"#47564b");
        line(ice?"#a0d8ee":"#a1a07b",1.21/k);
        dot(p.x,p.z,p.r*.59,ice?"#b4e5f0":"#313d35");
        if(["town","beacon"].includes(p.type))dot(p.x,p.z,3.08*F/k,ivory,amber,1);
      }
      for(const p of m.crossings)if(!p.gone)dot(p.x,p.z,p.r,"#92c6d8",ivory,.99/k);
      for(const p of m.gates)if(!p.open)segment(-m.x,p.z,m.x,p.z,"#fa8d63",1.79/k);
      for(const p of m.mines)if(p.hp)dot(p.x,p.z,3.94*F/k,ink,red,1.91*F/k);
      const warning=p=>dot(p.x,p.z,p.r,"#fb5b303f","#ff9272",1.49/k);
      for(const p of r.storms)warning(p);
      for(const e of m.guns)if(e.aim)for(const p of e.aim.zones)warning(p);
      for(const p of r.shots)if(p.kind==="hostile")warning({x:p.end.x,z:p.end.z,r:p.r});
      if(!wide)dot(b.x,b.z,r.pulse,null,"#91e9e650",.96/k);
      c.restore();
      for(const p of m.flotsam)if(!p.taken){
        const {x,z}=screen(p);
        if(p.type==="bottle")diamond(x,z,6.77*F,amber);
        else{
          dot(x,z,6.22*F,ink);
          segment(x-4.3*F,z,x+4.3*F,z,jade,2.46*F);
          segment(x,z-4.3*F,x,z+4.3*F,jade,2.46*F);
        }
      }
      for(const e of m.guns)if(e.hp){
        const {x,z}=screen(e);
        if(e.type==="winch")diamond(x,z,7.03*F,red);
        else arrow(x,z,e.angle-angle,(e.type==="dread"?1.23:.868)*F,red);
      }
      if(r.escort){
        const p=screen(r.escort);
        arrow(p.x,p.z,r.escort.angle-angle,F,blue);
      }
      for(const p of path.slice(1)){
        const {x,z}=screen(p);
        dot(x,z,2.94*F,"#bbd9d6ac",ink,.92*F);
      }
      if(r.go){
        const {x,z}=screen(r.go),a=screen(b);
        segment(a.x,a.z,x,z,"#ffe4a093",1.4);
        dot(x,z,5.44*F,null,ivory,1.62*F);
      }
      if(goal){
        const {x,z}=screen(goal),d=hypot(x,z);
        if(d>130)arrow(x*130/d,z*130/d,Math.atan2(x,-z),1.12,jade);
        else{
          dot(x,z,(11.6+1.8*cos(3*t))*F,"#04403770",jade,2.532*F);
          if(!["lock","fight","board","escort"].includes(goal.type))diamond(x,z,7.74*F,ivory);
        }
      }
      const p=screen(b);
      arrow(p.x,p.z,b.angle-angle,F*1.23,ivory);
      c.restore();
      dot(0,0,141,null,"#d6bc82",1.1);
      for(let j=0;j<72;j++){
        const a=tau*j/72-angle,s=sin(a),d=-cos(a),l=j%3?147:143;
        segment(s*l,d*l,s*151,d*151,j?"#f3d392":"#f78957",j%3?.918:2.17);
      }
      const n=-angle;
      const x=sin(n)*143,z=-cos(n)*143;
      dot(x,z,15.73,ink,"#d6bc82",1.18);
      c.fillStyle=ivory;c.font="bold 20px Georgia";c.textAlign="center";c.textBaseline="middle";c.fillText("N",x,z+1);
    }
    function where(e){
      const d=canvas.getBoundingClientRect();
      return last?.chart((e.clientX-d.left)/d.width*320-160,(e.clientY-d.top)/d.height*320-160);
    }
    return {draw,where};
  }
  return {projection,rose};
})();
if(typeof module!=="undefined")module.exports=FrostRose;
