"use strict";
// A stable half-resolution back plate still contains live pedestrians,
// churning water and flags. Keep its collision with the depth of the real
// street. The selected portrait is rendered once at full resolution.
Art.portraitFocus=(()=>{
  const {T}=Art;
  const layer=9;
  function create(){
    const field=Art.survey.scenery();
    const buffer=new T.WebGLRenderTarget(1,1,{
      minFilter:T.LinearFilter,magFilter:T.LinearFilter,
      colorSpace:T.SRGBColorSpace,depthBuffer:true
    });
    const material=new T.ShaderMaterial({
      uniforms:{image:{value:buffer.texture},pixel:{value:new T.Vector2()}},
      vertexShader:`varying vec2 at;
        void main(){at=uv;gl_Position=vec4(position.xy,0.,1.);}`,
      fragmentShader:`varying vec2 at;
        uniform sampler2D image;uniform vec2 pixel;
        void main(){
          vec2 east=pixel*vec2(1.07,.417),north=pixel*vec2(-.417,1.07);
          vec3 c=texture2D(image,at).rgb*.32;
          c+=.17*(texture2D(image,at-east).rgb+texture2D(image,at+east).rgb);
          c+=.17*(texture2D(image,at-north).rgb+texture2D(image,at+north).rgb);
          vec3 halo=max(c-vec3(.586),vec3(0.));
          c=mix(c,vec3(dot(c,vec3(.26,.59,.15))),.143)*vec3(.76,.80,.865);
          gl_FragColor=vec4(c+halo*.263,1.);
          #include <colorspace_fragment>
        }`,
      depthWrite:false,depthTest:false
    });
    const plane=new T.Mesh(new T.PlaneGeometry(2,2),material);
    plane.frustumCulled=false;
    const plate=new T.Scene(),project=new T.Camera();
    plate.add(plane);
    const size=new T.Vector2(),pixels=new T.Vector2();
    let oldKey="",due=0;
    function draw(d){
      const {view:v,camera}=d,{scene,gl,parley:b}=v;
      const focus=b.exhibit<0?b.actor:v.tribute?.userData.fixtures.get(b.exhibit);
      if(!focus)return field.draw(d);
      gl.getDrawingBufferSize(pixels);
      const reduce=Math.min(v.quality==="fine"?.734:.538,777/pixels.y);
      size.set(Math.ceil(pixels.x*reduce),Math.ceil(pixels.y*reduce));
      const key=d.frameKey+"/"+size.x+"/"+size.y+"/"+focus.id;
      const dest=gl.getRenderTarget(),sky=scene.background,mask=camera.layers.mask;
      const clear=gl.autoClear;
      const shown=focus.visible;
      const lights=scene.children.filter(o=>o.isLight);
      try{
        if(key!==oldKey||v.t>=due||d.capture){
          focus.visible=false;
          buffer.setSize(size.x,size.y);
          gl.setRenderTarget(buffer);
          d.backSize=size;
          field.draw(d);
          gl.setRenderTarget(dest);
          focus.visible=shown;
          const radius=(b.exhibit<0?1.29:1.16)*Math.min(1.86,b.zoom);
          material.uniforms.pixel.value.set(radius/size.x,radius/size.y);
          oldKey=key;
          due=v.t+1/16;
        }
        gl.render(plate,project);
        // Keep ordinary light and shadow ownership, including any
        // materials attached independently to the active coat.
        focus.traverse(o=>o.layers.enable(layer));
        for(const lamp of lights)lamp.layers.enable(layer);
        camera.layers.set(layer);
        gl.autoClear=false;
        scene.background=null;
        gl.render(scene,camera);
      }finally{
        gl.setRenderTarget(dest);
        gl.autoClear=clear;
        camera.layers.mask=mask;
        scene.background=sky;
        focus.visible=shown;
        focus.traverse(o=>o.layers.disable(layer));
        for(const lamp of lights)lamp.layers.disable(layer);
      }
    }
    function dispose(){
      field.dispose();buffer.dispose();plane.geometry.dispose();material.dispose();plate.clear();
    }
    return {draw,dispose};
  }
  return {create};
})();
