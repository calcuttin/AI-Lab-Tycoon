import { fifthFloor } from "../data/fifthFloor";
import * as THREE from "three";
import type { OfficeSizeId } from "../data/officeLayouts";
import type { OfficeObjects } from "./officeObjects";

// A small, linear HDR light probe. Luminous panes, ceiling strips, dark
// mullions and the reflected floor separate glass and metals from paint.
function reflections(renderer:THREE.WebGLRenderer, night:boolean, home:boolean) {
  const probe=new THREE.Scene();
  probe.background=new THREE.Color(night ? "#343948" : "#817970");
  const shape=new THREE.BoxGeometry();
  const sources:THREE.MeshBasicMaterial[]=[];
  function panel(x:number,y:number,z:number,w:number,h:number,d:number,color:string,energy:number){
    const material=new THREE.MeshBasicMaterial({color:new THREE.Color(color).multiplyScalar(energy)});
    sources.push(material);
    const light=new THREE.Mesh(shape,material);
    light.position.set(x,y,z);
    light.scale.set(w,h,d);
    probe.add(light);
  }
  panel(0,-2.25,0,16,.1,16,home?"#94684e":"#928b84",night?.23:.63);
  panel(0,2.7,0,16,.1,16,"#f7ebdd",night?.13:.52);
  for(const side of [-1,1]){
    for(let i=-3;i<=3;i++){
      panel(side*4,.44,i*1.14, .08,2.86,1.024,side===1?"#fff0d7":"#c1dbff",night?.43:side===1?4.8:1.72);
      panel(i*1.32,-.94,side*3.73,1.25,1.91,.3,"#20242d",.52);
    }
    panel(1.47*side,2.6,0,.37,.05,5.8,"#ffdfb8",night?5.3:2.7);
    panel(-1.63*side,.46,side*4.6,.92,3,.12,"#ffe5bf",night?1.8:2.3);
  }
  const generator=new THREE.PMREMGenerator(renderer);
  const target=generator.fromScene(probe,0,.1,32,{size:128});
  generator.dispose();
  shape.dispose();
  sources.forEach(m=>m.dispose());
  return target;
}

// A cutaway removes the roof from view but should still shade the interior.
// The shadow pass reads the alpha-tested roof. Camera and picking rays pass
// straight through. Gaps cast strips of light across *all* geometry below.
function clerestory(o:OfficeObjects, size:OfficeSizeId, width:number){
  const home=size==="house"||size==="hacker_den";
  const leafy=home||size==="medium"||size==="campus";
  const map=o.texture(1024,1024,c=>{
    c.fillStyle="#fff";
    // Match the footprint of the removed roof, leaving the garden lit.
    c.beginPath();
    c.rect(217,300,590,424);
    c.clip();
    c.fillRect(0,0,1024,1024);
    c.translate(512,512);
    c.rotate(home?-.38:size==="medium"?-.29:-.18);
    const count=home?4:6;
    const spacing=home?124:89;
    for(let i=0;i<count;i++){
      const y=(i-count/2)*spacing;
      const start=home?[-62,-177,-93,-262][i]:[-144,-228,-136,-112,-224,-139][i];
      c.clearRect(start,y,449-start,spacing-(home?8:5));
      for(let x=home?98:72;x<443;x+=home?151:154)c.fillRect(x,y,5,spacing);
    }
    if(leafy){
      let state=291;
      const rand=()=> (state=Math.imul(16807,state)>>>0)/4294967296;
      for(let n=0;n<39;n++){
        const x=rand()*670-333,y=rand()*539-277;
        if(Math.abs(x)<160 && Math.abs(y)<137)continue;
        for(let i=0;i<34;i++){
          c.beginPath();
          c.ellipse(x+rand()*78-39,y+rand()*68-34,2+rand()*5,1+rand()*2,rand()*Math.PI,0,Math.PI*2);
          c.fill();
        }
      }
    }
  });
  const mask=new THREE.Mesh(new THREE.PlaneGeometry(width*1.74,width*1.74),
    new THREE.MeshBasicMaterial({map,alphaTest:.48,colorWrite:false,depthWrite:false,side:THREE.DoubleSide}));
  mask.rotation.x=-Math.PI/2;
  mask.name="Cutaway roof shadows";
  mask.castShadow=true;
  mask.raycast=()=>{};
  return mask;
}

export function officeLighting(renderer:THREE.WebGLRenderer,scene:THREE.Scene,o:OfficeObjects,
  size:OfficeSizeId,width:number,night:boolean) {
  const garage=size==="hacker_den", home=garage||size==="house";
  const hdr=renderer.extensions.has("EXT_color_buffer_float")||renderer.extensions.has("EXT_color_buffer_half_float");
  const env=hdr ? reflections(renderer,night,home) : undefined;
  scene.environment=env?.texture??null;
  scene.environmentIntensity=night?.28:.39;
  const sky=new THREE.HemisphereLight(night?"#94b4ec":"#dfebff",home?"#af8062":"#978979",
    (night?.73:.77)+(env?0:.64));
  const sun=new THREE.DirectionalLight(night?"#94baff":home?"#ffd49d":"#ffe0b5",night?.68:4.72);
  const direction=new THREE.Vector3(garage?1.03:.89,1,home?.62:.47);
  sun.castShadow=true;
  sun.shadow.mapSize.setScalar(Math.min(2048,renderer.capabilities.maxTextureSize));
  const span=size==="half"?22:width*.69;
  Object.assign(sun.shadow.camera,{left:-span,right:span,top:span,bottom:-span,near:.25,far:width*4});
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.normalBias=garage?.009:.014;
  sun.shadow.bias=-.000055;
  sun.shadow.radius=garage?3.25:2.55;
  const roof=clerestory(o,size,width);
  const worklight=new THREE.PointLight("#ffcd91",night?(garage?18:39):garage?3.4:7.6,width*.81,2);
  const bounce=new THREE.PointLight(night?"#ffb872":"#fff0ce",night?(garage?5:22):garage?1.4:4.2,width*.53,2);
  scene.add(sky,sun,sun.target,worklight,bounce,roof);
  // Keep the west desks lit after dark, including on upper floors. Only
  // the selected storey needs a light, even in the twelve-floor tower.
  const west=night&&!garage ? new THREE.PointLight("#ffdaaa",size==="house"?11:25,width*.48,2):null;
  if(west)scene.add(west);

  function focus(origin:THREE.Vector3,overview=false) {
    sun.target.position.copy(origin);
    sun.position.copy(origin).addScaledVector(direction,width*1.37);
    roof.visible=!overview && !night;
    west?.position.set(-width*.275,3.46,-.54).add(origin);
    roof.position.copy(origin).addScaledVector(direction,5);
    worklight.position.set(garage?-.92:1,garage?3.26:3.83,garage?.47:-1.9).add(origin);
    bounce.position.set(width*.32,2.94,width*.19).add(origin);
  }
  focus(new THREE.Vector3());
  if(size==="half"){
    sun.target.position.x+=fifthFloor.center;
    sun.position.x+=fifthFloor.center;
    const otherRoof=roof.clone();
    otherRoof.position.x+=fifthFloor.east;
    scene.add(otherRoof);
  }
  // A wider directional shadow map covers both rows of houses for the
  // street view. Keep the full texel density for desks and faces indoors.
  let wide=false;
  function streetShadows(enabled:boolean){
    if(wide===enabled)return;
    wide=enabled;
    const range=wide?28:span;
    const center=new THREE.Vector3(0,0,wide?-12:0);
    sun.target.position.copy(center);
    sun.position.copy(center).addScaledVector(direction,wide?32:width*1.37);
    Object.assign(sun.shadow.camera,{left:-range,right:range,top:range,bottom:-range,far:wide?101:width*4});
    sun.shadow.camera.updateProjectionMatrix();
  }
  return {focus,streetShadows,dispose(){
    scene.environment=null;
    env?.dispose();
    sun.shadow.dispose();
  }};
}
