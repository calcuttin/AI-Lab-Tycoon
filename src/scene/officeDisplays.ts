import * as THREE from "three";
import { getStaffPortraitId } from "../data/staffPortraits";
import type { Project } from "../store/gameStore";
import type { OfficeSceneData } from "./createOfficeScene";
import type { OfficeObjects } from "./officeObjects";

export type BoardProject=Pick<Project,"id"|"name"|"progress"|"maxProgress"|"team">;
export type DisplayKind="projects"|"photos";
type Staff=OfficeSceneData["employees"];
const font='"DM Sans Variable", system-ui, sans-serif';
export function projectRows(projects:BoardProject[],people:Staff){
  return projects.map(p=>{
    const names=p.team.map(id=>people.find(e=>e.id===id)?.name?.split(" ")[0]).filter(Boolean);
    const percent=Math.max(0,Math.min(100,Math.floor(100*p.progress/Math.max(1,p.maxProgress))));
    return {name:p.name,percent,team:names.length?names.slice(0,4).join("  ·  ")+(names.length>4?"  +"+(names.length-4):""):"Unassigned"};
  });
}

type Pen=CanvasRenderingContext2D;
function label(c:Pen,text:string,x:number,y:number,max:number,size:number,color:string,weight=600){
  c.font=weight+" "+size+"px "+font;
  c.fillStyle=color;
  let value=text;
  while(value.length && c.measureText(value).width>max)value=value.slice(0,-1);
  if(value!==text)value=value.slice(0,-1)+"…";
  c.fillText(value,x,y);
}

function projectsScreen(c:Pen,rows:ReturnType<typeof projectRows>,page:number,company:string){
  c.fillStyle="#101f25";c.fillRect(0,0,1280,720);
  c.fillStyle="#20363c";c.fillRect(0,0,1280,130);
  label(c,"Project status",52,85,555,64,"#f2f6ed",680);
  label(c,company,633,80,390,38,"#c5d4cf");
  c.fillStyle="#b7ea95";c.beginPath();c.arc(1077,67,11,0,Math.PI*2);c.fill();
  label(c,"LIVE",1108,81,134,40,"#b7ea95",750);
  if(!rows.length){
    label(c,"No active projects",58,372,1135,72,"#f4f4eb");
    label(c,"New projects will appear here when work begins.",60,452,1140,41,"#b6c8c4",480);
    return;
  }
  rows.slice(page*3,page*3+3).forEach(({name,team,percent},i)=>{
    const y=211+178*i;
    label(c,name,56,y,771,55,"#f4f4eb",650);
    label(c,team,58,y+59,760,37,"#b6c8c4",500);
    const tint=["#bce997","#83d7d3","#ffbf8b"][i];
    label(c,percent+"%",883,y,296,51,tint,720);
    c.fillStyle="#38494c";c.fillRect(885,y+34,326,19);
    c.fillStyle=tint;c.fillRect(885,y+34,326*percent/100,19);
    if(i<2){c.fillStyle="#2b3d41";c.fillRect(56,y+90,1154,2);}
  });
  if(rows.length>3)label(c,(page+1)+" / "+Math.ceil(rows.length/3),1095,691,147,30,"#bdd1cf");
}

export function officeDisplays(o:OfficeObjects,data:OfficeSceneData,rooms:THREE.Group[],width:number){
  let closed=false,projectPage=0,photoPage=0,rows=projectRows([],data.employees);
  const roster=data.employees;
  const sources=new Map<string,HTMLImageElement>();
  const tower=data.size==="building";
  // A single shared canvas per channel avoids a texture per floor or employee.
  const tv=o.texture(1280,720,c=>projectsScreen(c,rows,0,o.companyName));
  const photos=tower?o.texture(1280,720,()=>{}):undefined;
  function drawProjects(){
    const pen=tv.image.getContext("2d")!;
    projectsScreen(pen,rows,projectPage,o.companyName);
    tv.needsUpdate=true;
    o.onTextureReady?.();
  }
  function drawPeople(){
    if(!photos || closed)return;
    const c=photos.image.getContext("2d")!;
    c.fillStyle="#f0e9da";c.fillRect(0,0,1280,720);
    label(c,"Our team",54,81,570,65,"#143d38",720);
    label(c,o.companyName,623,75,455,39,"#466359");
    label(c,(photoPage+1)+" / "+Math.max(1,Math.ceil(roster.length/8)),1101,76,150,33,"#466359");
    if(!roster.length)label(c,"Now hiring",54,335,1050,64,"#47625c");
    roster.slice(photoPage*8,photoPage*8+8).forEach((person,i)=>{
      const x=51+i%4*302,y=118+Math.floor(i/4)*294;
      const tile=typeof person.portrait==="number"?person.portrait:null;
      const file=tile!==null?"/team/portraits-"+(tile<25?"a":"b")+".jpg":
        "/images/staff/"+getStaffPortraitId(person.id,typeof person.portrait==="string"?person.portrait:person.portraitId)+".jpg";
      if(!sources.has(file)){
        const img=new Image();
        img.onload=drawPeople;
        sources.set(file,img);img.src=file;
      }
      const img=sources.get(file)!;
      c.fillStyle="#ffffff";c.fillRect(x,y,274,276);
      c.fillStyle="#d4dfd4";c.fillRect(x+9,y+9,256,207);
      label(c,(person.name??"").split(" ").map(p=>p[0]).join("").slice(0,2),x+79,y+133,135,70,"#496355");
      if(img.complete && img.naturalWidth){
        const size=img.naturalWidth/(tile===null?1:5);
        const sx=tile===null?0:tile%5*size,sy=tile===null?0:Math.floor(tile/5)%5*size;
        c.drawImage(img,sx,sy+size*.046,size,size*.81,x+9,y+9,256,207);
      }
      label(c,person.name??"Teammate",x+12,y+258,250,32,"#173a35",660);
    });
    photos.needsUpdate=true;
    o.onTextureReady?.();
  }
  const boards=rooms.map(room=>{
    function mount(kind:DisplayKind,map:THREE.CanvasTexture){
      const photo=kind==="photos",small=rooms.length===1;
      const w=small?2.04:3.6,h=w*9/16;
      const x=photo?-width/2+.48:width/2-.25;
      const g=o.group(room,x,small?-.29:.035,photo?Math.PI/2:-Math.PI/2);
      g.name=photo?"Team photo board":"Live project TV";
      g.position.y=small?(data.size==="hacker_den"?2.39:2.91):3.54;
      const frame=photo?"#a67e51":"#152329";
      o.box(g,0,0,-.078,w+.15,h+.15,.151,frame);
      if(!photo)for(const s of [-1,1]){
        o.box(g,s*w*.39,-g.position.y/2,-.125,.069,g.position.y,.063,frame);
        o.box(g,s*w*.39,-g.position.y+.064,-.125,.242,.081,.207,frame);
      }
      const panel=o.mesh(g,o.geometry("display-"+w,()=>new THREE.PlaneGeometry(w,h)),
        new THREE.MeshBasicMaterial({map,toneMapped:false}),0,0,.006);
      panel.castShadow=panel.receiveShadow=false;
      g.traverse(n=>{n.userData.unbatched=true;});
      return g;
    }
    return {projects:mount("projects",tv),photos:photos?mount("photos",photos):undefined};
  });
  drawPeople();
  document.fonts?.ready.then(()=>{if(!closed){drawProjects();drawPeople();}});
  o.animate(boards[0].projects,t=>{
    const page=Math.floor(t/8)%Math.max(1,Math.ceil(rows.length/3));
    const portraits=Math.floor(t/9)%Math.max(1,Math.ceil(roster.length/8));
    if(page!==projectPage){projectPage=page;drawProjects();}
    if(photoPage!==portraits){photoPage=portraits;drawPeople();}
  });
  return {boards,update(projects:BoardProject[]){
    const next=projectRows(projects,roster);
    if(JSON.stringify(next)===JSON.stringify(rows))return;
    rows=next;
    if(projectPage*3>=rows.length)projectPage=0;
    drawProjects();
  },dispose(){closed=true;for(const img of sources.values())img.onload=null;sources.clear();}};
}
