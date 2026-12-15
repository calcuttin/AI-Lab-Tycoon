import { glassPane } from "./officeOutlook";
import * as THREE from "three";
import type { OfficeObjects } from "./officeObjects";
import { textured } from "./surfaceMaps";

// Frame a real opening so the view, sun and shadows track the street outside.
export function residentialWall(o:OfficeObjects,wall:THREE.Group,left:number,right:number,
  height:number,color:string,frame:string,centers:number[],span:number,sill:number,head:number){
  function plaster(a:number,b:number,y:number,top:number){
    const panel=o.box(wall,(a+b)/2,(y+top)/2,0,b-a,top-y,.18,color);
    panel.material=textured(o,"plaster",color,(b-a)/2,(top-y)/2);
    panel.userData.shellPart="walls";
  }
  const y=(head+sill)/2;
  let start=left;
  for(const x of centers){
    const a=x-span/2,b=x+span/2;
    plaster(start,a,0,height);
    plaster(a,b,0,sill);
    plaster(a,b,head,height);
    glassPane(o,wall,new THREE.PlaneGeometry(span,head-sill),x,y,0,"Street glass");
    for(const edge of [a,b])o.box(wall,edge,y,0,.105,head-sill,.27,frame);
    o.box(wall,x,y,0,.052,head-sill,.094,frame);
    o.box(wall,x,head,0,span+.16,.11,.29,frame);
    o.box(wall,x,sill,.036,span+.24,.096,.42,frame);
    start=b;
  }
  plaster(start,right,0,height);
}
