"use strict";
// Weather the actual assembled town kit in model space. One shared
// atlas, unchanged house footprints, collision meshes and draw counts.
// Working flags and players' garments have their own separate materials.
Art.patina = (() => {
  const { T, tile, lit } = Art;
  const marker = 17;
  const canvas = (tint) => ({ ...tile(1, tint), polish: marker });
  const grain = `
    varying vec4 plank;
    float dockHash(vec2 p) {
      vec3 v=fract(vec3(p.xyx)*vec3(.1031,.11369,.13787));
      v+=dot(v,v.yzx+19.19);
      return fract((v.x+v.y)*v.z);
    }
    vec2 dockMap(vec2 p) {
      return (vec2(1.,0.)+.023+abs(fract(p*.5)*2.-1.)*.954)/vec2(3.,2.);
    }
    vec2 dockCover(vec2 p) {
      // Vertical tile joints break at the next course. A subtly chipped
      // bottom edge catches the light above the broad overlap shadow.
      vec2 at=p*vec2(16.,12.);
      vec2 span=max(vec2(.004),fwidth(at));
      float nearJoint=1.-smoothstep(.34,1.42,max(span.x,span.y));
      float line=floor(at.y);
      at.x+=mod(line,2.)*.5+.076*(dockHash(vec2(line,29.))-.5);
      vec2 id=floor(at), st=fract(at);
      float heat=dockHash(id);
      float shift=(heat-.5)*.027;
      st.x+=shift*(1.-st.y);
      float cap=.075+.054*heat+.094*smoothstep(.367,.497,abs(st.x-.5));
      float foot=st.y-cap;
      float h=max(.012,span.y*.48);
      float v=max(.01,span.x*.376);
      float toe=1.-smoothstep(.001,.04+h,abs(foot-.027));
      float seam=1.-smoothstep(.012,.093+h,abs(foot+.048));
      float side=1.-smoothstep(.011,.031+v,min(st.x,1.-st.x));
      float edge=toe*.527-seam*.863-side*.481;
      float val=.823+.306*heat+.183*(1.-st.y);
      return mix(vec2(1.,0.),vec2(max(.29,val+edge),.5*edge+.052*heat),nearJoint);
    }
  `;
  const wash = `
    vec2 cell=vMapUv*vec2(3.,2.);
    vec2 sq=(fract(cell)-.012)/.976;
    vec3 p=plank.xyz;
    vec3 axis=abs(normalize(cross(dFdx(p),dFdy(p))+vec3(1.e-10)));
    vec2 wallUV=axis.y>.692 ? p.xz : vec2(axis.x>axis.z?p.z:p.x,p.y);
    vec2 atlas=dockMap(wallUV*.812+vec2(.146,.309));
    vec3 salt=texture2D(map,atlas).rgb;
    float lime=dot(salt,vec3(1.27,3.71,1.47))-.886;
    vec3 layer=texture2D(map,vMapUv).rgb;
    float lightness=dot(layer,vec3(.304,.564,.132));
    float stock=length(dFdx(p))+length(dFdy(p));
    float pick=1.-smoothstep(.031,.102,stock);
    float cold=1.-smoothstep(.103,.887,p.y+.121*lime);
    float height=lightness*.673+lime*.037;
    float finishCoast=.866-cold*.223;
    vec2 slate=dockCover(sq);
    if(plank.w>.5) {
       // Woollen awnings retain their chosen dye under the same soot.
       // A few broad gores, loosened folds and a stitched return at the hem.
       float roll=sin(sq.x*6.2831853+(.471+.127*sin(p.z*2.7))*sin(sq.y*3.14159));
       float fold=.899+.125*roll+.121*lime;
       float tide=1.-smoothstep(.0,.209,sq.y+lime*.053);
       float ends=min(sq.x,1.-sq.x);
       float welt=1.-smoothstep(.009,.027+fwidth(sq.x),ends);
       float thread=sin(593.*p.x+287.*p.y+411.*p.z)*cos(497.*p.y-541.*p.z);
       float stitch=1.-smoothstep(.0,.008+fwidth(sq.x),abs(ends-.042));
       float stitchRow=.59+.41*sin(287.*p.y+223.*p.z);
       float stain=1.-smoothstep(-.327,.139,lime-.127*roll);
       float sew=fold-.283*welt+.343*stitch*stitchRow+.118*pick*thread;
       sew=clamp(sew*(1.-.196*tide-.167*stain),.329,1.478);
       vec3 dye=diffuseColor.rgb;
       float soot=dot(dye,vec3(.237,.664,.099));
       diffuseColor.rgb=mix(dye,vec3(soot*.86,soot*.816,soot*.767),.137);
       layer=vec3(.802,.729,.666)*sew;
       height=sew*.57+.094*roll;
       finishCoast=.974;
    } else if(cell.y<1. && cell.x<1.) {
       // Slate or fired clay. Re-use the grey stone grain at true scale
       // in place of the oversized, repeated scallop in the old atlas.
       float flake=clamp(.908+lime*.322,.523,1.28);
       vec3 dye=diffuseColor.rgb;
       float soot=dot(dye,vec3(.285,.62,.095));
       diffuseColor.rgb=mix(dye,vec3(soot*.921,soot*.974,soot*1.041),.161);
       layer=vec3(.146,.153,.168)*flake*slate.x;
       height=slate.y*1.936+.069*lime;
       finishCoast=.669-.177*max(lime,.0);
    } else if(cell.y>1. && cell.x<1.) {
       // Tar settles in the split grain. Pale planed edges stay clean.
       float split=1.-smoothstep(.023,.165,lightness);
       layer*=vec3(.919,.961,1.053)*(1.-.16*split+.049*lime);
       height+=.047*(1.-split);
       finishCoast=.742;
    } else if(cell.y>1. && cell.x<2.) {
       // Limewashed infill with rain collecting at the lower beam.
       float drip=1.-smoothstep(.025,.114,sq.y);
       float stile=1.-smoothstep(.0,.063,min(sq.x,1.-sq.x));
       float shade=(.853+.074*lime)*(1.-.159*drip-.119*stile);
       layer*=vec3(.967,.993,1.037)*shade;
       height+=.069*lime;
    } else {
       float grout=1.-smoothstep(.034,.176,lightness);
       layer*=.918-.121*grout+.049*lime;
       height-=grout*.128;
    }
    layer*=mix(vec3(1.),vec3(.579,.671,.676),cold);
    diffuseColor.rgb*=max(vec3(.003),layer);
  `;
  const surface = `
    #include <normal_fragment_maps>
    // Convert height differences to metres with the view-space surface
    // gradient. Thin mouldings retain stable highlights as the lens moves.
    vec3 d1=dFdx(-vViewPosition), d2=dFdy(-vViewPosition);
    vec3 b1=cross(d2,normal), b2=cross(normal,d1);
    float area=dot(d1,b1);
    vec3 slope=sign(area)*(dFdx(height)*b1+dFdy(height)*b2);
    float rel=.0061*(.249+.751*pick);
    normal=normalize(max(1.e-7,abs(area))*normal-rel*slope);
  `;
  function town(shader) {
    shader.vertexShader =
      "varying vec4 plank; attribute float sails;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nplank=vec4(position,sails);",
      );
    shader.fragmentShader =
      grain +
      shader.fragmentShader
        .replace("#include <color_fragment>", "")
        .replace("#include <map_fragment>", "#include <color_fragment>\n" + wash)
        .replace(
          "#include <roughnessmap_fragment>",
          "#include <roughnessmap_fragment>\nroughnessFactor=clamp(finishCoast,.43,.989);",
        )
        .replace("#include <normal_fragment_maps>", surface)
        .replace(
          "#include <opaque_fragment>",
          `
       if(cell.y<1. && cell.x<1.){
         // Broad roofs collect cool open-sky light. Dark courses keep
         // their hue while their raised lower edges catch a narrow rim.
         vec3 nW=(vec4(normal,0.)*viewMatrix).xyz;
         vec3 watch=isOrthographic ? vec3(0.,0.,-1.) : -normalize(vViewPosition);
         vec3 skyDir=(vec4(reflect(watch,normal),0.)*viewMatrix).xyz;
         float kiss=smoothstep(.0,.691,skyDir.y);
         float skylight=.613+.563*abs(nW.y);
         float frost=smoothstep(.036,.174,slate.y);
         outgoingLight+=diffuseColor.rgb*vec3(.068,.115,.177)*skylight;
         outgoingLight+=vec3(.007,.013,.021)*(.062+.643*kiss*kiss+1.283*frost)*(.45+.55*slate.x)*skylight;
       }
       vec3 hot=max(outgoingLight-.466,vec3(0.));
       outgoingLight=outgoingLight-hot+hot/(1.+hot*1.457);
       #include <opaque_fragment>
      `,
        );
  }
  const fittings = Art.alloy(0).material;
  function wrought(shader) {
    // Preserve the shared world-level reflection band on the iron beneath
    // the weather. The masonry sheet supplies both salt pits and brushwork.
    fittings.onBeforeCompile(shader);
    shader.uniforms.smithScale = { value: boards.map };
    shader.vertexShader =
      "varying vec3 casting;\n" +
      shader.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\ncasting=position;");
    shader.fragmentShader =
      "varying vec3 casting; uniform sampler2D smithScale;\n" +
      shader.fragmentShader
        .replace(
          "#include <color_fragment>",
          `
      #include <color_fragment>
      vec2 castUV=vec2(casting.x-.641*casting.z,casting.y+.219*casting.z+.146*casting.x);
      vec2 pat=abs(fract(castUV*vec2(.877,.594)+vec2(.394,.103))*2.-1.)*.954+.023;
      vec3 sheath=texture2D(smithScale,(vec2(1.,0.)+pat)/vec2(3.,2.)).rgb;
      float pit=clamp(dot(sheath,vec3(1.631,3.849,1.247))-.961,-.95,.877);
      float closeup=1.-smoothstep(.026,.071,length(fwidth(casting)));
      float scarf=closeup*sin(152.*castUV.y+10.*castUV.x+3.*pit)*sin(239.*castUV.y+1.7*pit);
      float oxide=1.-smoothstep(-.303,.129,pit-.241*scarf);
      float iron=1.-smoothstep(.089,.207,diffuseColor.r);
      float foot=1.-smoothstep(.172,.629,casting.y+pit*.114);
      vec3 ore=mix(vec3(.036,.087,.079),vec3(.119,.049,.026),iron);
      float fleck=oxide*(.374+.211*foot)*(.563+.437*closeup);
      diffuseColor.rgb=mix(diffuseColor.rgb,ore,fleck);
      diffuseColor.rgb*=.916-.213*foot+.113*scarf+.141*pit;
      `,
        )
        .replace(
          "#include <normal_fragment_maps>",
          `
        #include <normal_fragment_maps>
        vec2 nick=vec2(dFdx(pit),dFdy(pit));
        normal=normalize(normal+vec3(nick,0.)*(.101+.137*closeup));
      `,
        )
        .replace(
          "#include <opaque_fragment>",
          `
        outgoingLight*=.968-.193*fleck-.159*foot;
        #include <opaque_fragment>
      `,
        );
  }
  function light(shader) {
    shader.vertexShader =
      "attribute vec2 pane; varying vec2 lead; varying vec3 room;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nlead=pane; room=position;",
      );
    shader.fragmentShader =
      "varying vec2 lead; varying vec3 room;\n" +
      shader.fragmentShader.replace(
        "#include <opaque_fragment>",
        `
       vec2 edge=min(lead,1.-lead);
       float rim=smoothstep(.002,.137,min(edge.x,edge.y));
       float lamp=.83+.17*cos(dot(room,vec3(1.76,.943,-1.983)));
       float interior=smoothstep(.0,.47,edge.x)*smoothstep(.03,.28,edge.y);
       float candle=1.-smoothstep(.025,.39,length((lead-vec2(.337,.423))*vec2(1.,.773)));
       float warm=step(outgoingLight.b,outgoingLight.r);
       float veil=.819+.181*sin(room.x*6.777-room.z*4.17+room.y*2.037);
       float grad=.34+rim*.174+interior*.353+(.068+.392*lamp)*candle;
       outgoingLight*=grad*veil;
       outgoingLight*=mix(vec3(.963,.963,.917),vec3(1.073,.856,.69),warm);
       outgoingLight+=vec3(.133,.071,.026)*interior*lamp*warm;
       #include <opaque_fragment>
      `,
      );
  }
  const boards = tile(0).material,
    bulbs = lit(0).material;
  function bake(f, house = false) {
    // The Form assembler discards UVs for untextured surfaces. Save only
    // the original local coordinates of lit panes and lanterns, before
    // packing them all into their usual one draw per house.
    const panes = house && f.parts.get(bulbs);
    const group = f.bake();
    for (const node of group.children) {
      if (!node.isMesh) continue;
      const geom = node.geometry;
      if (node.material === boards) {
        const tags = geom.userData.polish,
          n = geom.attributes.position.count;
        const ink = new Uint8Array(n);
        if (tags) for (let i = 0; i < n; i++) ink[i] = tags[i] === marker ? 1 : 0;
        geom.setAttribute("sails", new T.BufferAttribute(ink, 1));
        if (tags) delete geom.userData.polish;
        const m = boards.clone();
        m.onBeforeCompile = town;
        node.material = m;
      } else if (node.material === fittings) {
        const m = fittings.clone();
        m.onBeforeCompile = wrought;
        m.specular.setHex(0x786e67);
        // The shuttered town recognises cast fittings above 30.
        m.shininess = 32;
        node.material = m;
      } else if (panes && node.material === bulbs) {
        geom.setAttribute("pane", new T.Float32BufferAttribute(panes.uv, 2));
        const m = bulbs.clone();
        m.onBeforeCompile = light;
        node.material = m;
      }
    }
    return group;
  }
  return { canvas, bake };
})();
