import * as THREE from "three";
import { campusTrim } from "./architecture";
import { accents, officeStyles } from "../data/officeStyles";
import type { OfficeSceneData } from "./createOfficeScene";
import type { OfficeObjects } from "./officeObjects";
import { glassPane, windowWall, type Opening } from "./officeOutlook";
import { textured } from "./surfaceMaps";
import { liftX, storey } from "./transit";

const heights = { hacker_den:3.1, house:3.68, small:4, half:4, medium:3.8, large:storey-.46, building:storey-.46, campus:storey-.46 };

// Complete the missing sides of the cutaway. Keep the shell outside the editable
// footprint and separate from permanent instances so it can be hidden at runtime.
export function officeWalls(o:OfficeObjects,room:THREE.Group,data:OfficeSceneData,w:number,d:number,editing=false) {
  const {size,site}=data;
  const style=officeStyles[size], h=heights[size];
  const garage=size==="hacker_den", home=garage||size==="house";
  const wingColor=size==="campus"?campusTrim[site?.wing??0]:undefined;
  const trim=accents[data.design?.accent??"Original"]||wingColor||style.trim;
  const shell=o.group(room,0,0);
  shell.name="Full exterior walls";
  shell.visible=false;
  const front=o.group(shell,0,d/2+.075,Math.PI);
  const east=o.group(shell,w/2+.075,0,-Math.PI/2);
  const panels:THREE.Group[]=[];
  const outer=Math.max(...liftX)+1.26, inner=Math.min(...liftX.map(Math.abs))-1.26;
  const cladding=home?style.back:size==="small"?"#c17e63":wingColor||style.side;
  function bay(x:number,width:number):Opening{
    return {x,width,sill:size==="small"?.84:.72,head:h-.61,mullion:true};
  }
  function section(parent:THREE.Group,x:number,width:number,base=0,openings:Opening[]=[]){
    const height=h-base;
    if(openings.length){
      windowWall(o,parent,{x,width,height,depth:.15,color:cladding,frame:trim,brick:size==="small"},openings);
    }else{
      const body=o.box(parent,x,base+height/2,0,width,height,.15,cladding);
      body.material=textured(o,size==="small"?"brick":"plaster",cladding,width/2.8,height/2.8);
      body.userData.shellPart="walls";
    }
    if(!base){
      o.box(parent,x,.15,.088,width,.21,.048,trim);
      if(garage){
        o.box(parent,x,.52,.095,width,1,.029,"#416758");
        o.box(parent,x,1.06,.104,width,.085,.035,"#b34b26");
        for(let i=1;i<width-1;i+=1.02)
          o.box(parent,x-width/2+i,h/2,.13,.1,h,.11,"#a67349");
      }
      if(home){
        // Lap siding, corner boards and a continuous fascia on the garden side.
        for(let y=.26;y<h-.2;y+=.24)o.box(parent,x,y,-.085,width,.024,.026,"#b29a76");
        for(const sign of [-1,1])o.box(parent,x+sign*(width/2-.096),h/2,-.1,.16,h,.088,"#f6e6c8");
      }
    }
    o.box(parent,x,h-.069,0,width,.137,.35,trim);
    o.box(parent,x,h-.189,-.093,width,.048,.087,home?"#f2dfbd":"#bf9d68");
  }
  const sides=[-1,1];
  const eastBays=site?sides.map(sign=>bay(sign*d*.245,3.05)):size==="small"?[bay(2.31,2.35)]:[];
  const frontBays=site?sides.map(sign=>bay(sign*(w/2+.15+outer)/2,3.12)):size==="half"?[bay(3.46,3.28)]:[];
  if(size==="half"&&!editing){
    section(east,-.92,d-1.84+.27);
    section(east,d/2-.785,1.84,2.74);
  }else section(east,0,d+.27,0,eastBays);
  if(site && !editing){
    for(const x of liftX){
      section(front,x,2.52,2.92);
      // Close the narrow gaps between the sliding doors and the lift jambs.
      for(const sign of [-1,1])o.box(front,x+sign*1.122,1.31,.014,.25,2.62,.074,"#243142");
    }
    const span=w/2+.15-outer;
    for(const opening of frontBays)section(front,opening.x,span,0,[opening]);
    if(size==="campus"&&!site.level){
      section(front,0,inner*2,2.77);
      for(const side of [-1,1]){
        const panel=o.group(front,side*inner/2,.16);
        panel.userData.moving=true;
        panels.push(panel);
        for(const edge of [-1,1]){
          o.box(panel,edge*(inner/2-.042),1.39,0,.084,2.76,.074,"#254244",.31,.38).userData.part="keep";
          o.box(panel,-side*.54,1.24,edge*.084,.036,.65,.06,"#b28a53");
          for(const y of [.94,1.54])o.box(panel,-side*.54,y,edge*.038,.044,.038,.085,"#b28a53");
        }
        o.box(panel,0,.225,0,inner,.43,.074,"#254244",.31,.38);
        o.box(panel,0,2.695,0,inner,.15,.074,"#254244",.31,.38);
        glassPane(o,panel,new THREE.PlaneGeometry(inner-.16,2.18),0,1.53,0,"Sliding door glass");
      }
    }else section(front,0,inner*2);
  }else section(front,0,w+.3,0,frontBays);
  if(home){
    const x=garage?-.32:.17;
    // A single paneled service door under the eaves, opening onto the garden path.
    for(const side of [-1,1]){
      const door=o.group(front,x,side*.199,side===1?0:Math.PI);
      o.box(door,0,1.19,0,1.31,2.38,.085,"#f3e2bd");
      o.box(door,0,1.15,.05,1.12,2.29,.072,"#275449");
      for(const y of [.55,1.63])o.box(door,0,y,.095,.84,.87,.034,"#396553");
      o.sphere(door,side*.417,1.03,.161,.067,"#c99b58");
    }
    o.box(front,x,2.58,-.42,1.79,.111,.91,trim).rotation.x=-.13;
  }
  if(size==="house"){
    for(const sign of sides)o.box(shell,-w/2+2.75+sign*2.61,1.37,-d/2-.116,.28,2.74,.13,cladding);
  }else if(size==="campus"||size==="large"||size==="building"){
    // Only close the gap above the permanent facade to the slab upstairs.
    const base=size==="campus"?3.58:size==="large"?4.94:5.1;
    if(h>base){
      o.box(shell,0,(base+h)/2,-d/2,w+.15,h-base,.18,cladding).userData.shellPart="walls";
      o.box(shell,-w/2,(base+h)/2,0,.18,h-base,d+.15,cladding).userData.shellPart="walls";
    }
  }
  shell.traverse(node=>{node.userData.exterior=true;});
  for(const panel of panels)panel.traverse(node=>{node.userData.unbatched=true;});
  function approach(people:THREE.Group[]){
    if(!shell.visible||!panels.length)return;
    let distance=Infinity;
    for(const {position:p} of people){
      if(Math.abs(p.y-room.position.y)<1)
        distance=Math.min(distance,Math.hypot(p.x-room.position.x,p.z-room.position.z-d/2));
    }
    const slide=1-THREE.MathUtils.smoothstep(distance,.74,1.72);
    panels.forEach((panel,i)=>panel.position.x=(i?1:-1)*(inner/2+slide*1.1));
  }
  return {shell,approach,panels};
}
