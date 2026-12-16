import * as THREE from "three";
import { FullScreenQuad } from "three/addons/postprocessing/Pass.js";

// One linear colour + depth capture, shared by the game and floor editor.
// No second geometry pass, so the depth includes skinned employees, animated
// furniture and instanced office geometry at the exact displayed pose.
export function officeCamera(renderer:THREE.WebGLRenderer,scene:THREE.Scene,camera:THREE.PerspectiveCamera){
  const direct=()=>renderer.render(scene,camera);
  if(!renderer.extensions.has("EXT_color_buffer_float") || renderer.capabilities.maxSamples<2)
    return {render:direct,dispose(){}};

  const depth=new THREE.DepthTexture(1,1,THREE.UnsignedIntType);
  const target=new THREE.WebGLRenderTarget(1,1,{
    type:THREE.HalfFloatType,depthTexture:depth,samples:Math.min(renderer.capabilities.maxSamples,4)
  });
  const size=new THREE.Vector2();
  const lens=new THREE.Vector2();
  const material=new THREE.ShaderMaterial({
    uniforms:{
      frame:{value:target.texture},zBuffer:{value:depth},focus:{value:0},
      resolution:{value:size},lens:{value:lens},range:{value:new THREE.Vector2(camera.near,camera.far)}
    },
    depthTest:false,depthWrite:false,
    vertexShader:`
      varying vec2 coords;
      void main(){
        coords=uv;
        gl_Position=vec4(position.xy,0.,1.);
      }`,
    fragmentShader:`
      varying vec2 coords;
      uniform sampler2D frame;
      uniform sampler2D zBuffer;
      uniform vec2 resolution;
      uniform vec2 lens;
      uniform vec2 range;
      uniform float focus;
      vec3 pointAt(vec2 uv){
        float z=texture2D(zBuffer,uv).x;
        float d=range.x*range.y/(range.y-z*(range.y-range.x));
        return vec3((uv*2.-1.)*lens,-1.)*d;
      }

      // Choose the shorter derivative on either side of a silhouette.
      vec3 axis(vec3 p,vec2 stepUV){
        vec3 a=pointAt(coords+stepUV)-p;
        vec3 b=p-pointAt(coords-stepUV);
        return abs(a.z)<abs(b.z)?a:b;
      }

      // Approximate light travelling a few millimetres through skin.
      // The employee shader tags just those surfaces in the HDR alpha
      // channel. Never borrow from an eye, hair, clothing or background.
      vec3 diffuseSkin(vec3 color,vec3 p,float metresPerPixel,float skin){
        vec3 sum=color, total=vec3(1.);
        vec2 dir=vec2(.927,.375);
        for(int i=0;i<12;i++){
          float t=(float(i)+.5)/12.;
          vec2 uv=coords+dir*(t*.0038/metresPerPixel)/resolution;
          vec4 sampleColor=texture2D(frame,uv);
          vec3 d=(pointAt(uv)-p)*1000.;
          // Red travels farther through the dermis than blue.
          vec3 profile=exp(-dot(d,d)*vec3(.21,.76,1.57));
          vec3 w=profile*clamp(sampleColor.a-1.,0.,1.);
          sum+=w*sampleColor.rgb;
          total+=w;
          dir=mat2(-.737369,.67549,-.67549,-.737369)*dir;
        }
        return mix(color,sum/total,skin*vec3(.66,.49,.42));
      }

      void main(){
        vec4 raw=texture2D(frame,coords);
        vec3 color=raw.rgb;
        vec3 p=pointAt(coords);
        vec2 pixel=1./resolution;
        // In a tight follow shot keep the whole head sharp, then
        // progressively soften distant walls and other workstations.
        // Reject nearer samples to prevent a halo behind loose hairs.
        if(focus>0. && -p.z>focus+.16){
          float radius=min(7.,resolution.y*.009)*(1.-smoothstep(1.15,2.35,focus))
            *(1.-(focus+.16)/(-p.z));
          if(radius>.48){
            vec2 dir=vec2(0.,1.);
            vec3 sum=color;
            float weight=1.;
            for(int i=0;i<12;i++){
              vec2 uv=coords+dir*pixel*radius*sqrt((float(i)+.5)/12.);
              float back=smoothstep(focus+.12,focus+.31,-pointAt(uv).z);
              sum+=texture2D(frame,uv).rgb*back;
              weight+=back;
              dir=mat2(-.737369,.67549,-.67549,-.737369)*dir;
            }
            color=sum/weight;
          }
        }
        if(p.z>-65.){
          vec3 normal=normalize(cross(axis(p,vec2(pixel.x,0.)),axis(p,vec2(0.,pixel.y))));
          // Sample a spiral with a fixed radius in metres, limiting its
          // screen footprint in close-ups and its reach across depth edges.
          float metresPerPixel=-2.*p.z*lens.y*pixel.y;
          float skin=clamp(raw.a-1.,0.,1.)*(1.-smoothstep(.00085,.002,metresPerPixel));
          if(skin>.01)color=diffuseSkin(color,p,metresPerPixel,skin);
          float radius=clamp(.46/metresPerPixel,4.,56.);
          float seed=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
          float angle=seed*6.283185;
          vec2 dir=vec2(cos(angle),sin(angle));
          float ao=0.;
          vec3 spill=vec3(0.);
          for(int i=0;i<16;i++){
            float t=(float(i)+.5)/16.;
            vec2 uv=coords+dir*pixel*(1.+radius*t*t);
            vec3 delta=pointAt(uv)-p;
            float d=length(delta);
            float slope=(dot(normal,delta)-max(.0009,metresPerPixel*.18))/max(d,.0001);
            ao+=max(0.,slope-.065)*(1.-smoothstep(.025,.53,d));
            if(i<9){
              vec3 bright=texture2D(frame,uv).rgb;
              spill+=min(max(bright-1.25,0.),3.)*(1.-t);
            }
            dir=mat2(-.737369,.67549,-.67549,-.737369)*dir;
          }
          float occlusion=min(.6,ao*.146)*(1.-smoothstep(28.,65.,-p.z));
          color*=1.-occlusion*(1.-skin*vec3(.45,.26,.18));
          color+=spill*.009;
        }
        // Soft shoulder on sunlit plaster and a slight falloff at the lens edge.
        vec2 offset=coords-.5;
        color*=1.-.39*dot(offset,offset);
        gl_FragColor=vec4(color,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const quad=new FullScreenQuad(material);
  return {
    render(subjectDistance=0){
      material.uniforms.focus.value=subjectDistance<2.35 ? subjectDistance : 0;
      renderer.getDrawingBufferSize(size);
      // Keep full pixel density on high-DPI screens without allocating a
      // second four-sample colour and depth buffer at 4K.
      if(!size.x||!size.y)return;
      const pixels=size.x*size.y;
      if(pixels>8500000)return direct();
      target.samples=pixels>3000000?0:Math.min(renderer.capabilities.maxSamples,4);
      target.setSize(size.x,size.y);
      material.uniforms.range.value.set(camera.near,camera.far);
      lens.set(1/camera.projectionMatrix.elements[0],1/camera.projectionMatrix.elements[5]);
      renderer.setRenderTarget(target);
      renderer.render(scene,camera);
      renderer.setRenderTarget(null);
      quad.render(renderer);
    },
    dispose(){
      target.dispose();
      depth.dispose();
      quad.dispose();
      material.dispose();
    }
  };
}
