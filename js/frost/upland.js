"use strict";
// Continuous overland surface. Atlas samples stay in world space, while the
// centreline and clearings supply independent distances for ruts and growth.
Art.upland=(()=>{
  const {T}=Art;
  function coating(zone){
    const mat=Art.software?new T.MeshLambertMaterial({map:Art.maps[1]}):
      new T.MeshStandardMaterial({map:Art.maps[1],roughness:.82,metalness:.056});
    mat.userData.sharedMap=true;
    mat.defines={PASS_REGION:zone};
    mat.onBeforeCompile=shader=>{
      shader.vertexShader="attribute vec4 grade; varying vec4 vGrade;\n"+
        shader.vertexShader.replace("#include <uv_vertex>","#include <uv_vertex>\nvGrade=grade;");
      shader.fragmentShader="varying vec4 vGrade;\n"+shader.fragmentShader.replace("#include <map_fragment>",`
        vec2 world=vMapUv;
        vec2 tuv=world/5.39;
        vec2 a=abs(fract(tuv*.5)*2.-1.)*.48+.01;
        vec2 b=abs(fract(mat2(.295,.378,-.378,.295)*tuv+.118)*2.-1.)*.48+.01;
        vec3 tile=texture2D(map,a+vec2(.0,.5)).rgb;
        vec3 moss=texture2D(map,b+vec2(.5,.5)).rgb;
        float flow=sin(world.x*.974+sin(world.y*1.47))*.27+.12*sin(world.y*2.904-world.x*.702);
        float edge=vGrade.x;
        float rut=vGrade.y;
        float turn=smoothstep(-4.1,-.04,vGrade.z);
        float track=1.-smoothstep(1.6,2.83,rut+flow*.38);
        track=mix(.19,track,turn);
        float grass=smoothstep(-1.45,1.51,edge+flow*.73+(vGrade.w-.4)*.78);
        float scuff=abs(rut-.721-.028*flow-.113*(moss.r-.085));
        float wagon=(1.-smoothstep(.089,.174,scuff))*turn;
        float cut=1.-smoothstep(.018,.041,abs(scuff-.114));
        float grime=clamp(1.1*moss.r+.58*tile.r+.22,0.,1.);
        vec3 paving=tile*vec3(.879,.921,.924);
        vec3 verge=vec3(.11);
        vec3 path=vec3(.12);
        float fire=0.;
        #if PASS_REGION == 0
          verge=(moss*vec3(.71,.91,.55)+vec3(.012,.021,.009))*mix(vec3(.51,.79,.58),vec3(1.06,.91,.61),vGrade.w);
          path=mix(moss*vec3(1.23,.943,.672),paving*vec3(1.26,1.081,.834),.47);
          path+=vec3(.026,.012,.005)*grime;
          paving=mix(paving,moss*vec3(.92,1.04,.879),.58);
        #elif PASS_REGION == 1
          vec3 ash=texture2D(map,b).rgb;
          fire=max(0.,ash.r-.84*ash.g-.046)*grass;
          verge=ash*vec3(1.63,.885,.64);
          path=mix(ash*vec3(1.26,1.08,.873),paving*vec3(1.13,.722,.54),.56);
          paving=mix(paving*vec3(1.23,.82,.586),ash,.37);
        #else
          vec3 ice=texture2D(map,b+vec2(.5,.0)).rgb;
          float powder=smoothstep(.36,.88,vGrade.w+.24*flow+grime*.4);
          verge=mix(ice*vec3(.81,.94,1.12),vec3(.42,.576,.795)*(grime+.56),.35+.63*powder);
          path=mix(ice*vec3(.96,.94,1.11),tile*vec3(.882,.955,1.093),.47);
          paving=mix(paving,ice,.693);
        #endif
        float sparkle=(.02+.03*step(.76,grime))*track;
        vec3 ground=mix(paving,path,.64*track+.23*turn);
        ground=mix(ground,verge,clamp(grass+turn*(1.-track)*.68,0.,1.));
        ground*=1.-.325*wagon+.121*cut*turn;
        ground*=1.-.27*(1.-smoothstep(.08,1.72,abs(edge)));
        ground+=vec3(.73,.89,1.)*sparkle*max(0.,1.-wagon)*.75;
        diffuseColor.rgb*=ground;
      `);
      shader.fragmentShader=shader.fragmentShader.replace("#include <emissivemap_fragment>",`
        #include <emissivemap_fragment>
        totalEmissiveRadiance+=vec3(1.1,.11,.014)*fire;
      `).replace("#include <roughnessmap_fragment>",`
        #include <roughnessmap_fragment>
        roughnessFactor=clamp(roughnessFactor-.23*track-.17*wagon,.28,1.);
      `);
    };
    return mat;
  }
  function strip(field,group,material,start,end,x0,x1,step){
    const nx=Math.ceil((x1-x0)/step),nz=Math.ceil((end-start)/step);
    const cols=nx+1,rows=nz+1,count=cols*rows;
    const p=new Float32Array(count*3),n=new Float32Array(count*3);
    const g=new Float32Array(count*4),t=new Float32Array(count*2);
    const idx=new Uint16Array(6*nx*nz);
    let k=0;
    for(let j=0;j<=nz;j++){
      const z=start+(end-start)*j/nz;
      for(let i=0;i<=nx;i++){
        const x=x0+(x1-x0)*i/nx;
        const f=field.surface(x,z),at=j*cols+i;
        p[at*3]=t[at*2]=x;p[at*3+1]=f.y;p[at*3+2]=t[at*2+1]=z;
        g[at*4]=f.edge;g[at*4+1]=f.axis;g[at*4+2]=f.apron;g[at*4+3]=f.green;
        if(i&&j){
          const a=at-cols-1;
          idx[k++]=a;idx[k++]=at-1;idx[k++]=at;
          idx[k++]=a;idx[k++]=at;idx[k++]=a+1;
        }
      }
    }
    // Central differences keep the grazing light continuous at strip joins.
    const dx=(x1-x0)/nx,dz=(end-start)/nz;
    for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){
      const at=(j*cols+i)*3,x=p[at],z=p[at+2];
      const a=i?p[at-2]:field.height(x-dx,z),b=i<nx?p[at+4]:field.height(x+dx,z);
      const c=j?p[at-cols*3+1]:field.height(x,z-dz),d=j<nz?p[at+cols*3+1]:field.height(x,z+dz);
      const l=(a-b)/(2*dx),r=(c-d)/(2*dz);
      const h=1/Math.sqrt(l*l+r*r+1);
      n[at]=l*h;n[at+1]=h;n[at+2]=r*h;
    }
    const grid=new T.BufferGeometry();
    grid.setAttribute("position",new T.BufferAttribute(p,3));
    grid.setAttribute("normal",new T.BufferAttribute(n,3));
    grid.setAttribute("uv",new T.BufferAttribute(t,2));
    grid.setAttribute("grade",new T.BufferAttribute(g,4));
    grid.setIndex(new T.BufferAttribute(idx,1));
    grid.computeBoundingBox();
    const mesh=new T.Mesh(grid,material);
    mesh.receiveShadow=true;
    mesh.userData.solidGround=true;
    group.add(mesh);
  }
  // A narrow current at the bottom of the drawbridge cut. Its path follows
  // the same cross-valley meander as the height field.
  function river(map,time){
    const b=map.bridge;
    const positions=[],uv=[],index=[];
    for(let i=-96;i<=96;i+=2){
      const dz=4.8*Math.sin(i*.079)*FrostRidgeline.smooth((Math.abs(i)-4.35)/14);
      const n=positions.length/3;
      for(const s of [-1,1]){
        positions.push(b.x+i,-4.11,b.z+dz+s*10.15);
        uv.push(i,s);
      }
      if(n)index.push(n-2,n-1,n,n,n-1,n+1);
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute("position",new T.Float32BufferAttribute(positions,3));
    geo.setAttribute("uv",new T.Float32BufferAttribute(uv,2));geo.setIndex(index);
    const mat=new T.ShaderMaterial({
      uniforms:{clock:time,body:{value:new T.Color([0x1b4244,0x702215,0x1c3959][map.zone])},
        tint:{value:new T.Color([0x7fb8b9,0xff8b25,0x90d4f8][map.zone])}},
      vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`
        varying vec2 v;
        uniform vec3 body,tint;
        uniform float clock;
        void main(){
          float x=v.x*.63-clock*.84;
          float z=v.y*17.;
          float eddy=sin(x*.75+z*.34+sin(z*1.31+cos(x)*1.48))*sin(z*.91-x*1.25);
          float wave=sin(x*2.4+z*1.43+eddy*2.6+sin(x*.81+sin(z)*1.22));
          float foam=smoothstep(.766,1.24,.92*wave+eddy*.42+abs(v.y)*.19);
          float shore=smoothstep(.651,1.02,abs(v.y)+.041*wave);
          vec3 col=mix(body,tint,.145+.059*wave+.058*eddy+.57*foam+.45*shore);
          gl_FragColor=vec4(col,1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`
    });
    return new T.Mesh(geo,mat);
  }
  function scene(g){
    const map=g.caravan.map;
    const root=new T.Group(),terrain=FrostRidgeline.create(map);
    const material=coating(map.zone);
    const time={value:0};
    root.userData.seaTime=time;
    root.userData.roadSurface=terrain.ground;
    const limit=map.stations[8].z-52;
    const {left,top,width,depth,step}=FrostRidgeline.grid;
    for(let z=top;z>limit;z-=depth){
      for(let i=0;i<4;i++){
        const x=left+i*width;
        strip(terrain,root,material,z-depth,z,x,x+width,step);
      }
    }
    root.add(river(map,time));
    root.add(Art.switchback.hills(map,terrain));
    return root;
  }
  return {scene,coating,strip};
})();
