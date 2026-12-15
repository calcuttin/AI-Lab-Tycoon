import * as THREE from "three";

// Pack four normalized bytes per vertex. Faces do not cross material boundaries,
// so one skinned draw can carry different highlights for skin, metals and fabric.
const finishes:Record<string,number[]> = {
  face:[147,0,255,0], skin:[162,0,210,0], ear:[167,0,234,0],lip:[107,0,148,0],
  iris:[63,0,0,0], eye:[51,0,0,0],glint:[30,0,0,0], ivory:[122,0,0,0],
  frame:[71,144,0,0], button:[78,186,0,0],
  hair:[157,0,0,0],lock:[129,0,0,0],
  shirt:[211,0,0,190],hem:[226,0,0,218],top:[218,0,0,190],
  denim:[209,0,0,255],shoe:[134,0,0,0],sole:[186,0,0,0],
};
const other=[204,0,0,0];
export function surfaceBytes(name:string){return finishes[name]??other;}

export function employeeSurface(){
  const material=new THREE.MeshStandardMaterial({vertexColors:true});
  material.onBeforeCompile=shader=>{
    shader.vertexShader=`
      attribute vec4 tailoring;
      varying vec4 vFinish;
      varying vec3 vPattern;
    `+shader.vertexShader.replace("#include <begin_vertex>",`
      #include <begin_vertex>
      vFinish=tailoring;
      vPattern=position;
    `);
    shader.fragmentShader=`
      varying vec4 vFinish;
      varying vec3 vPattern;
    `+shader.fragmentShader.replace("#include <roughnessmap_fragment>",`
      // Anchor threads in rest space so they follow the pose. Filter out
      // fine detail as soon as the weave is smaller than a screen pixel.
      vec2 uvCloth=vec2(vPattern.x+.68*vPattern.z,vPattern.y)*315.;
      vec2 weight=1.-smoothstep(vec2(.12),vec2(.52),fwidth(uvCloth));
      vec2 threads=sin(uvCloth*6.283185)*weight;
      float cloth=vFinish.a*(threads.x+threads.y)*.048;
      diffuseColor.rgb*=1.+cloth;
      float roughnessFactor=vFinish.r+cloth;
    `).replace("#include <metalnessmap_fragment>","float metalnessFactor=vFinish.g;")
      .replace("#include <opaque_fragment>",`
        // A restrained warm wrap at grazing angles softens nose and ear shadows.
        float rim=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),2.);
        outgoingLight+=diffuseColor.rgb*vFinish.b*vec3(.13,.073,.051)*(.38+rim);
        #include <opaque_fragment>
      `);
  };
  return material;
}
