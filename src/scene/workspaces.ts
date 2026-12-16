import { desktopContacts, deskStorage, monitorBar, notebook } from "./deskHardware";
import { carpet, textured } from "./surfaceMaps";
import { hallwaySpans, widths } from "../data/floorPlan";
import { Group, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, RepeatWrapping } from "three";
import type { OfficeSizeId } from "../data/officeLayouts";
import type { OfficeObjects } from "./officeObjects";
import { furnishing, ink, ivory, chrome, walnut } from "./furnishing";

// A hand-wired prototype and a repurposed video terminal stay on the same
// tool wall when the founders take over the rest of the house.
export function electronicsBench(o:OfficeObjects,bench:Group){
  const {box,soft,wire}=furnishing(o,bench);
  soft([-.864,1.287,.004],[.687,.534,.435],walnut,.038,"keep","wood");
  soft([-.864,1.297,.221],[.637,.474,.036],"#c6b395",.016);
  soft([-.923,1.303,.244],[.451,.365,.04],ink,.019);
  const crt=new MeshBasicMaterial({map:o.texture(444,336,c=>{
    c.fillStyle="#142522";c.fillRect(0,0,444,336);
    c.fillStyle="#92d991";c.font="21px monospace";
    const lines=["SYSTEM  1.04","48K RAM     16K ROM","","MEMORY TEST    OK",
      "I/O PORT       OK","CHECKSUM       7F3A","","READY.","> _"];
    lines.forEach((line,i)=>c.fillText(line,24,45+i*29));
    c.fillStyle="#08151155";
    for(let y=0;y<336;y+=3)c.fillRect(0,y,444,1);
  })});
  o.mesh(bench,new PlaneGeometry(.402,.313),crt,-.924,1.304,.266).castShadow=false;
  for(let i=0;i<2;i++)o.cylinder(bench,-.623,1.396-i*.118,.259,.042,.045,.043,ink).rotation.x=Math.PI/2;
  for(let j=0;j<6;j++)box(-.62,1.105+j*.016,.242,.084,.008,.01,ink);
  box(-.138,1.037,.118,.577,.032,.391,"#265c42");
  const diagram=(c:CanvasRenderingContext2D,paper:boolean)=>{
    c.fillStyle=paper?"#ede6d6":"#205544";c.fillRect(0,0,768,512);
    if(paper){
      c.fillStyle="#d9d8d0";
      for(let i=0;i<768;i+=22){c.fillRect(i,0,1,512);c.fillRect(0,i,768,1);}
    }
    const ink=paper?"#45628a":"#c3a661";
    c.fillStyle=c.strokeStyle=ink;c.lineWidth=2;
    c.font="bold 25px monospace";c.fillText("BUS   /   REV. 01",34,47);
    c.strokeRect(16,16,736,480);
    for(let j=0;j<4;j++){
      const x=111+169*j;
      c.fillStyle=ink;c.strokeRect(x-61,82,122,255);
      c.font="26px monospace";c.fillText("U0"+(j+1),x-25,204);
      for(let i=0;i<6;i++){
        const y=92+46*i;
        for(const s of [-1,1]){
          c.fillRect(x+69*s-4,y-3,9,7);
          c.fillRect(x+69*s,y,16*s,2);
        }
        c.beginPath();c.moveTo(x-89+i*3,y);c.lineTo(x-89+i*3,358+i*7);
        c.lineTo(x-63+i*3,384+i*7);c.lineTo(727,384+i*7);c.stroke();
      }
    }
    for(let i=0;i<23;i++)c.fillRect(303+18*i,451,12,26);
    c.font="bold 20px monospace";c.fillText("A / D     —    I/O",35,471);
  };
  for(const paper of [false,true]){
    const face=o.mesh(bench,new PlaneGeometry(paper?.491:.574,paper?.349:.387),
      new MeshStandardMaterial({map:o.texture(768,512,c=>diagram(c,paper)),roughness:paper?.94:.46}),
      paper?.885:-.138,paper?1.0548:1.0538,paper?.079:.118);
    face.rotation.x=-Math.PI/2;face.castShadow=false;
  }
  for(let j=0;j<4;j++){
    box(-.34+j*.127,1.076,.083,.092,.044,.188,ink);
    for(let i=0;i<5;i++)box(-.34+j*.127,1.066,.011+i*.037,.11,.023,.012,chrome);
  }
  for(const s of [-1,1])wire([[-.416,1.05,.239],[-.454,1.31,.179+s*.05],[-.551,1.239,.069]],.009,s>0?"#c04422":ink);
  for(let i=0;i<4;i++)box(-.334+i*.029,1.064,.274,.017,.026,.015,ivory).material=o.glow(i===3?"#ff4526":"#83e089");
  for(const y of [1.036,1.18])o.cylinder(bench,.378,y,.13,.108,.108,.029,ink);
  for(let i=0;i<8;i++)o.cylinder(bench,.378,1.056+i*.015,.13,.085,.085,.014,"#bc6b40");
  box(.885,1.038,.079,.505,.032,.36,ivory);
  const pencil=o.group(bench,.79,.09,.4);
  for(const [z,r1,r2,length,c] of [[0,.01,.01,.244,"#cb8733"],[.135,.001,.01,.026,"#e6bc85"],
    [.148,.0004,.002,.006,ink],[-.118,.011,.011,.024,chrome],[-.137,.009,.009,.014,"#af6050"]] as const)
    o.cylinder(pencil,0,1.066,z,r1,r2,length,c).rotation.x=Math.PI/2;
}

export function dressDesk(o:OfficeObjects,g:Group,kind:string,index:number,level:number,home:boolean){
  const {box,soft,wire,book,potted}=furnishing(o,g);
  const standing=kind==="standing_desks",pod=kind==="pod_workstations",basic=kind==="basic_desks";
  const y=standing ? 1.16 : .86;
  desktopContacts(o,g,y,kind,home,basic&&home&&index===0&&level===1);
  deskStorage(o,g,y,(!standing&&!pod)||standing&&level>=3,!basic&&!pod);
  if(basic)notebook(o,g,y);
  const left=g.getObjectByName("Left display") as Group|undefined;
  const right=g.getObjectByName("Right display") as Group|undefined;
  if(left&&level>1)monitorBar(o,left,y,false);
  if(right&&level>=3&&!standing)monitorBar(o,right,y,true);
  // A focus booth uses one central display so there is room to either
  // side of the monitor for soft acoustic lining and personal effects.
  if(pod){
    const {glass,label}=furnishing(o,g);
    g.name="Focus pod";
    const oak="#b38c65",felt="#777763";
    const lining=o.sharedMaterial("acoustic lining",()=>textured(o,"linen",felt,5,6));
    soft([0,1.133,-.504],[1.819,2.266,.084],felt,.017,"body").material=lining;
    for(const s of [-1,1]){
      const x=s*.872;
      soft([x,1.137,.337],[.07,2.265,1.698],felt,.014,"body").material=lining;
      for(const z of [-.475,.327,1.166])soft([x,1.151,z],[.088,2.29,.064],oak,.006,"base","wood");
      soft([x,.093,.335],[.09,.117,1.719],ink,.007,"base");
      soft([x,2.236,.342],[.157,.107,1.748],oak,.008,"base","wood");
      box(s*.786,2.191,.313,.082,.07,1.55,ink);
      box(s*.785,2.152,.313,.058,.014,1.46,ivory).material=o.glow("#ffe7bd");
      box(s*.776,2.164,.313,.077,.007,1.48,chrome);
      // Recessed rail for the glass and a lower wall bumper.
      box(s*.83,.7,.346,.01,.037,1.58,"#4e5043");
      box(s*.832,1.947,.344,.01,.011,1.58,"#4d5041");
    }
    soft([0,2.24,1.167],[1.708,.117,.09],oak,.007,"base","wood");
    box(0,2.176,1.172,1.661,.021,.036,ink);
    box(0,.054,1.175,1.677,.029,.053,chrome);
    const pane=glass(-.58,1.119,1.173,.508,2.093,.014,.137);
    pane.name="Pod glass";
    for(const x of [-.831,-.335])box(x,1.119,1.174,.022,2.111,.034,ink);
    for(const z of [1.114,1.234]){
      for(const h of [.884,1.17])box(-.389,h,(z+1.174)/2,.019,.019,.06,ink);
      o.cylinder(g,-.389,1.027,z,.014,.014,.321,chrome);
    }
    // Acoustic baffle with a slatted ceiling return. Keep the center
    // open in cutaway view so a seated employee remains visible.
    soft([0,2.221,-.272],[1.635,.071,.382],oak,.008,"base","wood");
    box(0,2.18,-.279,.532,.014,.193,ink);
    for(let i=0;i<6;i++)box(0,2.17,-.35+i*.028,.5,.012,.011,chrome);
    box(0,1.896,-.452,1.634,.026,.019,ink);
    for(const x of [-.548,.548])box(x,1.897,-.434,.041,.037,.023,chrome);
    if(level>1){
      label(.577,2.24,1.215,.334,.067,"FOCUS   /   "+String(index+1).padStart(2,"0"),ink,"#eff9c8");
      const clip=o.group(g,0,-.18);monitorBar(o,clip,y,false);
    }
  }
  if((basic&&index%2===1)||standing||pod)potted(-.653,y,-.223,pod?.92:.77);
  if(!basic&&!standing&&!pod&&index%2===1)potted(.692,y,-.029,.59);
  if(basic||standing||pod){
    // A rolled steel pencil tin with a dark interior and different length
    // hexagonal pencils. Keep clear of both the laptop and the mouse.
    const x=.718,z=.254;
    const cup=soft([x,y+.006,z],[.095,.008,.094],ink,.004);
    cup.scale.set(.78,1,.78);
    o.cylinder(g,x,y+.066,z,.05,.047,.132,"#605144").material=o.material("#605144",.46,.46);
    o.cylinder(g,x,y+.133,z,.045,.045,.002,"#281e18");
    for(const h of [.009,.129])o.cylinder(g,x,y+h,z,.051,.051,.006,chrome);
    for(let n=0;n<5;n++){
      const stick=o.group(g,x+.013*(n-2),z+.013*Math.cos(3*n));
      stick.position.y=y+.123;stick.rotation.set(.154*Math.sin(n*1.6),0,.22-.11*n);
      const high=.064+.023*Math.sin(n*2.1);
      const col=["#be7c2e","#353938","#875340","#363431","#d8aa4c"][n];
      o.cylinder(stick,0,high-.052,0,.005,.005,.104,col);
      o.cylinder(stick,0,high+.007,0,.001,.005,.014,"#d2a574");
      o.cylinder(stick,0,high+.015,0,.0004,.0016,.004,ink);
    }
  }
  if(home){
    book(-.436,y,.247,.179,index%2?"#2e5356":"#944835");
    const pen=o.group(g,-.426,.246,-.42);
    o.cylinder(pen,0,y+.061,0,.006,.006,.151,ink).rotation.x=Math.PI/2;
    o.cylinder(pen,0,y+.061,-.076,.006,.001,.017,chrome).rotation.x=Math.PI/2;
    // A short coil with a cable tie connects the tray to the chassis.
    wire([[-.347,y-.158,-.362],[-.232,y-.297,-.368],[-.103,y-.251,-.363],
      [-.207,y-.187,-.354],[-.285,y-.213,-.357],[-.311,y-.165,-.357]],.005,ink);
  }
}

// Low, felt-lined workstations leave the chair side open to the aisle.
export function cubicle(o:OfficeObjects,desk:Group,trim:string) {
  const { box,soft }=furnishing(o,desk);
  const fabric="#87928b";
  const felt=o.sharedMaterial("panel fabric",()=>textured(o,"linen",fabric,4,3));
  soft([0,.8,-.588],[1.84,1.34,.062],fabric,.012,"detail").material=felt;
  box(0,1.439,-.556,1.765,.009,.006,"#59605a");
  box(0,.978,-.542,1.754,.033,.031,"#494e49");
  box(0,.991,-.524,1.74,.004,.004,chrome);
  box(0,1.49,-.588,1.85,.041,.074,trim,"base");
  for(const side of [-1,1]){
    const x=side*.902;
    soft([x,.765,-.051],[.046,1.26,1.086],fabric,.01,"detail").material=felt;
    box(x-side*.023,1.365,-.051,.006,.009,1.046,"#59605a");
    box(x,1.41,-.06,.059,.038,1.12,trim,"base");
    box(x,.761,.488,.059,1.34,.048,ink,"base");
    box(x,.77,-.589,.06,1.47,.06,ink,"base");
  }
  for(const i of [0,1]){
    const memo=box(-.67+i*.142,1.294-.032*i,-.554,.121,.127,.003,ivory);
    memo.rotation.z=i?.079:-.11;
    memo.material=o.sharedMaterial("cubicle memo/"+i,()=>{
      const map=o.texture(208,216,c=>{
        c.fillStyle=i?"#ede7c8":"#efca87";c.fillRect(0,0,208,216);
        c.font="italic 29px cursive";c.fillStyle="#48403f";
        c.fillText(i?"Call w/ QA":"Build review",16,72,174);
        c.fillRect(17,84,130+i*24,2);
        c.font="italic 25px cursive";
        c.fillText(i?"10 am":"check audio",17,122);
        c.fillText(i?"room 2":"bring demo",17,155);
      });
      return new MeshStandardMaterial({map,roughness:.96});
    });
    const pin=o.cylinder(desk,memo.position.x,memo.position.y+.047,-.546,.006,.005,.012,i?ink:"#913226");
    pin.rotation.x=Math.PI/2;
  }
}

// Inlaid runners follow the full-width access aisles between the desk banks
// and the meeting suites. Hall surfaces sit below the thresholds and doors.
export function hallways(o:OfficeObjects,room:Group,size:OfficeSizeId,trim:string){
  if(size==="hacker_den")return;
  const group=o.group(room,0,0);
  group.name="Circulation";
  const {box}=furnishing(o,group);
  const home=size==="house";
  function hall(x:number,z:number,width:number,length:number,across=false){
    const surface=box(x,across?.047:.042,z,across?length:width,.006,across?width:length,home?"#b18052":"#71847c","keep",home?"wood":"woven");
    surface.name="Hallway";
    if(!home){
      const tint=size==="campus"?"#64847b":size==="building"?"#5e7885":"#778b7f";
      surface.material=carpet(o,tint,across?length:width,across?width:length);
      surface.castShadow=false;
    }
    for(const side of [-1,1]){
      const shift=side*(width/2-.066);
      box(x+(across?0:shift),across?.052:.047,z+(across?shift:0),across?length:.025,.003,across?.025:length,home?trim:"#dbcda6","keep");
    }
  }
  const spans=hallwaySpans(size);
  room.userData.halls=spans;
  for(const span of spans) hall(...span);
}

// One ceiling follows the floor being viewed from inside. It never covers a
// cutaway or casts a second shadow over the existing daylight mask.
export function interiorCeiling(o:OfficeObjects,size:OfficeSizeId,night:boolean) {
  const width=widths[size],depth=width*.72;
  const ceiling=new Group();
  ceiling.name="Interior ceiling";
  const home=size==="house";
  const map=o.texture(512,512,ctx=>{
    ctx.fillStyle=home?"#eee1c8":"#8f9089";
    ctx.fillRect(0,0,512,512);
    if(home)return;
    for(let row=0;row<4;row++) for(let col=0;col<4;col++){
      ctx.fillStyle=(row+col)%3?"#dbd9cf":"#d8d6cc";
      ctx.fillRect(128*col+1,128*row+1,126,126);
      ctx.fillStyle="#e9e8dc";
      ctx.fillRect(128*col+1,128*row+1,126,2);
    }
    ctx.fillStyle="#bbbcb4";
    ctx.fillRect(10,10,108,108);
    for(let i=0;i<17;i++){
      ctx.fillStyle="#636967";
      ctx.fillRect(16,16+i*5.8,96,2);
    }
  });
  map.wrapS=map.wrapT=RepeatWrapping;
  map.repeat.set(width/3.6,depth/3.6);
  map.anisotropy=4;
  const panel=o.mesh(ceiling,new PlaneGeometry(width,depth),
    new MeshBasicMaterial({map,color:night?"#948577":"#e4e4e1"}),0,2.52,0);
  panel.rotation.x=Math.PI/2;
  panel.castShadow=panel.receiveShadow=false;
  for(const [x,z,,length,across] of hallwaySpans(size)){
    if(length<5)continue;
    const lights=Math.floor(length/3);
    for(let i=0;i<lights;i++){
      const along=length*((i+.5)/lights-.5);
      const xx=x+(across?along:0),zz=z+(across?0:along);
      const w=home?.21:across?1.21:.23,d=home?.21:across?.23:1.21;
      const rim=o.box(ceiling,xx,2.486,zz,w,.065,d,home?"#afa28c":"#6c7773");
      const light=o.box(ceiling,xx,2.45,zz,w-.052,.014,d-.052,"#ffffed");
      light.material=o.glow(home?"#ffdfab":"#fff9e5");
      rim.castShadow=light.castShadow=false;
    }
  }
  return ceiling;
}
