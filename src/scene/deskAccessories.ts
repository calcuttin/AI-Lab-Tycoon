import * as THREE from "three";
import { brass, chrome, furnishing, ink, ivory } from "./furnishing";
import { surfaceMaps } from "./surfaceMaps";
import type { OfficeObjects } from "./officeObjects";
import type { deskKit } from "./teamLife";
import type { Workspace } from "../data/workspace";

type Kit=ReturnType<typeof deskKit>;
type Keepsake=Kit["prop"] | Workspace["keepsake"];
type Pen=CanvasRenderingContext2D;

// A single turned profile includes the bevels, lip and recessed surfaces.
// Profile points are [radius, height] in millimetres, starting at the foot.
function turned(o:OfficeObjects,g:THREE.Group,name:string,profile:[number,number][],material:THREE.Material){
  const shape=o.geometry("desk/"+name,()=>new THREE.LatheGeometry(
    profile.map(([r,h])=>new THREE.Vector2(r*.001,h*.001)),24));
  return o.mesh(g,shape,material,0,0,0);
}

function print(o:OfficeObjects,name:string,w:number,h:number,draw:(c:Pen)=>void){
  return o.sharedMaterial("desk/"+name,()=>{
    const map=o.texture(w,h,draw);
    map.anisotropy=4;
    return new THREE.MeshStandardMaterial({map,roughness:.72});
  });
}

function matSurface(o:OfficeObjects,color:string){
  // One neutral textile and stitch pattern, dyed to suit each desk.
  return o.sharedMaterial("blotter/"+color,()=>{
    const {map}=print(o,"stitches",768,368,c=>{
      c.fillStyle="#c1bdba";c.fillRect(0,0,768,368);
      for(let i=0;i<768;i+=3){
        c.fillStyle="#29201620";c.fillRect(i,0,1,368);
        c.fillStyle="#ffffff27";c.fillRect(0,i,768,1);
      }
      c.strokeStyle="#20171655";c.lineWidth=4;c.strokeRect(9,9,750,350);
      c.fillStyle="#f5ebd9";
      for(let x=13;x<754;x+=8)for(const y of [8,358])c.fillRect(x,y,5,2);
      for(let y=13;y<354;y+=8)for(const x of [8,758])c.fillRect(x,y,2,5);
    });
    return new THREE.MeshStandardMaterial({...surfaceMaps(o,"linen",2,1),map,color,bumpScale:.00045});
  });
}

function sticky(c:Pen,i:number){
  c.fillStyle=["#f6df92","#f2ae94","#a6d9cd"][i];c.fillRect(0,0,192,192);
  const light=c.createLinearGradient(0,0,0,192);
  light.addColorStop(0,"#61411922");light.addColorStop(.24,"#61411900");
  light.addColorStop(.78,"#61411909");light.addColorStop(1,"#fffbea77");
  c.fillStyle=light;c.fillRect(0,0,192,192);
  c.rotate(-.05);c.lineWidth=3;c.strokeStyle=c.fillStyle="#27334f";
  c.font='bold 38px "Bradley Hand", "Segoe Print", cursive';
  if(i===0){
    c.fillText("Demo",32,78,116);c.fillText("2:30",44,130,94);
    c.beginPath();c.moveTo(29,145);c.lineTo(147,143);c.stroke();
  }else if(i===1){
    for(const [j,task] of ["Test","Ship"].entries()){
      c.strokeRect(21,55+j*56,20,20);c.fillText(task,54,78+j*56,99);
    }
    c.beginPath();c.moveTo(20,59);c.lineTo(33,72);c.lineTo(48,44);c.stroke();
  }else{
    c.fillText("MRR",25,55,91);
    c.beginPath();c.moveTo(27,78);c.lineTo(27,151);c.lineTo(158,151);c.stroke();
    c.beginPath();c.moveTo(32,138);c.lineTo(77,123);c.lineTo(98,126);
    c.lineTo(152,67);c.lineTo(130,71);c.moveTo(152,67);c.lineTo(149,90);c.stroke();
  }
}

function waterBottle(o:OfficeObjects,g:THREE.Group,color:string){
  g.name="Water bottle";
  turned(o,g,"flask",[[0,0],[34,0],[39,2],[41,7],[41,173],[40,178],[37,184],
    [26,195],[24,199],[24,208],[0,208]],o.material(color,.43,.16));
  const steel=o.material("#bec2bd",.28,.76);
  turned(o,g,"collar",[[24,198],[25,199],[25,206],[24,207]],steel);
  turned(o,g,"lid",[[23,206],[27,206],[28,208],[28,225],[26,228],[0,228]],o.material(ink,.5));
  // Folding bail anchored at the cap pivots.
  const loop=o.mesh(g,o.geometry("desk/bail",()=>new THREE.TorusGeometry(.029,.0026,6,22,Math.PI)),
    steel,0,.216,0);
  loop.rotation.x=.43;
  for(const s of [-1,1])o.cylinder(g,s*.028,.216,0,.005,.005,.007,chrome).rotation.z=Math.PI/2;
}

function notebook(o:OfficeObjects,g:THREE.Group,cover:string){
  const binding=o.group(g,0,0);
  binding.scale.set(1,.48,1.85);
  furnishing(o,binding).book(0,0,0,.123,cover);
  o.box(g,.04,.0263,0,.006,.001,.161,ink);
  for(const s of [-1,1])o.box(g,.04,.013,s*.08,.006,.026,.001,ink);
}

function pocketCamera(o:OfficeObjects,g:THREE.Group,color:string){
  const {soft,box}=furnishing(o,g);
  const metal=o.material("#b6b2a9",.32,.72);
  soft([0,.047,0],[.15,.094,.052],chrome,.009).material=metal;
  soft([0,.041,0],[.152,.065,.054],color,.006);
  soft([-.059,.041,.022],[.03,.069,.037],ink,.012);
  const axis=o.group(g,.006,.027);axis.position.y=.041;axis.rotation.x=Math.PI/2;
  turned(o,axis,"focus",[[37,0],[38,1],[38,9],[35,10],[35,12],[37,13],
    [37,30],[35,31],[35,38],[33,40],[26,40],[24,35],[24,30],[0,30]],o.material(ink,.38,.26));
  turned(o,axis,"lens-trim",[[35,32],[36,33],[36,35],[35,36]],metal);
  turned(o,axis,"optic",[[24,31],[22,33],[16,35],[0,36]],o.material("#163442",.09,.32));
  box(.049,.084,.026,.031,.013,.003,ink);
  box(.049,.084,.028,.025,.009,.002,"#476166");
  o.cylinder(g,-.048,.097,0,.013,.013,.009,ink);
  o.cylinder(g,-.048,.103,0,.006,.006,.004,chrome);
}

function radio(o:OfficeObjects,g:THREE.Group,color:string){
  const {soft}=furnishing(o,g);
  soft([0,.054,0],[.17,.108,.073],color,.012);
  const dial=soft([0,.055,.036],[.152,.088,.006],ivory,.003);
  dial.material=print(o,"tuner",384,224,c=>{
    c.fillStyle="#ddd1b3";c.fillRect(0,0,384,224);
    c.fillStyle="#53473d";
    for(let j=0;j<24;j++)for(let i=0;i<26;i++)c.fillRect(14+8*i+3*(j%2),16+8*j,5,5);
    c.fillStyle="#282a28";c.fillRect(237,19,132,54);c.fillStyle="#f0cd88";
    for(let j=0;j<23;j++)c.fillRect(247+5*j,26,2,j%5===0?17:9);
    c.font="bold 15px monospace";c.fillText("88   FM   108",245,62,118);
    c.fillStyle="#cf582f";c.fillRect(318,19,4,54);
  });
  for(const x of [.031,.057]){
    o.cylinder(g,x,.041,.043,.011,.011,.012,ink).rotation.x=Math.PI/2;
    o.cylinder(g,x,.041,.05,.009,.009,.003,brass).rotation.x=Math.PI/2;
  }
  const aerial=o.group(g,-.051,-.017);aerial.position.y=.107;aerial.rotation.z=.29;
  o.cylinder(aerial,0,.032,0,.002,.003,.064,chrome);
  o.cylinder(aerial,0,.086,0,.0013,.0016,.048,chrome);
  o.sphere(aerial,0,.11,0,.0035,chrome);
}

function prototype(o:OfficeObjects,g:THREE.Group,color:string){
  const {box,soft,wire}=furnishing(o,g);
  soft([0,.011,0],[.167,.022,.122],ink,.006);
  const board=box(0,.03,0,.16,.005,.114,"#336550");
  board.material=print(o,"circuit",256,192,c=>{
    c.fillStyle="#28594c";c.fillRect(0,0,256,192);c.fillStyle="#80a063";
    for(let j=0;j<17;j++){
      c.fillRect(28,17+j*10,174,2);c.fillRect(32+j*9,33,2,121);
      c.fillStyle="#e1bb72";c.fillRect(213,11+j*10,11,6);c.fillRect(16,11+j*10,7,6);
      c.fillStyle="#80a063";
    }
    c.fillStyle=ivory;c.font="bold 15px monospace";c.fillText("REV A",154,180);
  });
  for(const x of [-.072,.072])for(const z of [-.049,.049])
    o.cylinder(g,x,.028,z,.004,.004,.014,brass);
  soft([-.012,.04,0],[.063,.015,.054],ink,.003);
  for(const side of [-1,1])for(let j=0;j<7;j++)box(-.037+j*.008,.035,side*.029,.004,.005,.009,chrome);
  for(const z of [-.018,.018])o.cylinder(g,.044,.046,z,.012,.012,.027,ink);
  wire([[-.068,.033,-.027],[-.064,.071,-.028],[-.031,.069,-.043],[.044,.033,-.042]],.0028,color);
  wire([[.061,.033,0],[.064,.061,.02],[.059,.056,.043],[.008,.033,.046]],.0024,"#da9d39");
}

function snapshot(o:OfficeObjects,g:THREE.Group,color:string){
  const frame=o.group(g,0,.028);
  frame.rotation.x=-.22;frame.position.y=.002;
  const {soft}=furnishing(o,frame);
  soft([0,.068,0],[.181,.136,.018],color,.004);
  soft([0,.068,.009],[.168,.122,.003],ivory,.001);
  const photo=o.sharedMaterial("desk/snapshot",()=>{
    const map=o.texture(320,180,c=>{
      c.fillStyle="#61766b";c.fillRect(0,0,320,180);
    });
    const shot=new Image();
    shot.onload=()=>{
      map.image.getContext("2d")!.drawImage(shot,0,0,320,180);
      map.needsUpdate=true;
      o.onTextureReady?.();
    };
    map.addEventListener("dispose",()=>{shot.onload=null;});
    shot.src="/images/events/campus-launch-640.jpg";
    return new THREE.MeshStandardMaterial({map,roughness:.21});
  });
  o.mesh(frame,o.geometry("desk/print",()=>new THREE.PlaneGeometry(.152,.0855)),photo,0,.072,.0109);
  o.box(g,0,.045,-.019,.041,.095,.006,"#754a33").rotation.x=.4;
}

// Miniature cartography in longitude/latitude, with a brass meridian and
// a tilted polar axis. The founder's edition has a dark lacquered ocean.
function globe(o:OfficeObjects,g:THREE.Group,founder:boolean){
  const globe=print(o,founder?"gilt":"atlas",512,256,c=>{
    c.fillStyle=founder?"#20383e":"#336a83";c.fillRect(0,0,512,256);
    c.fillStyle=founder?"#d2a860":"#c6bd8d";
    for(const land of [
      [-169,65,-148,70,-121,69,-94,74,-62,60,-54,48,-78,36,-81,25,-94,21,-79,9,-98,16,-124,40,-134,56],
      [-80,9,-62,11,-51,3,-34,-6,-50,-26,-67,-54,-74,-51,-71,-22,-81,-5],
      [-55,60,-73,78,-25,82,-18,73,-39,62],
      [-10,37,3,49,17,56,6,59,21,70,49,68,69,73,113,76,170,67,161,48,135,51,121,31,107,17,102,2,
       92,23,79,9,69,24,56,26,45,13,33,30,19,42],
      [-16,17,-4,35,12,36,33,30,43,11,51,10,41,-3,34,-25,18,-35,10,-16,8,5,-12,6],
      [113,-22,130,-12,140,-16,144,-11,154,-28,144,-39,130,-32,115,-35],
      [96,6,116,-1,128,2,150,-7,112,-8],[136,34,142,46,145,43,140,34]
    ]){
      c.beginPath();
      for(let i=0;i<land.length;i+=2)c.lineTo((180+land[i])*512/360,(90-land[i+1])*256/180);
      c.fill();
    }
    c.fillStyle="#faf2d944";
    for(let i=0;i<24;i++){c.fillRect(i*512/24,0,1,256);c.fillRect(0,i*512/24,512,1);}
  });
  o.mesh(g,o.geometry("desk/world",()=>new THREE.SphereGeometry(.076,32,18)),globe,0,.158,0).rotation.z=.39;
  o.mesh(g,o.geometry("desk/meridian",()=>new THREE.TorusGeometry(.082,.003,6,40)),
    o.material(brass),0,.158,0);
  o.cylinder(g,0,.158,0,.003,.003,.177,brass).rotation.z=.39;
}

function award(o:OfficeObjects,g:THREE.Group,prop:Keepsake){
  const {soft,wire}=furnishing(o,g);
  soft([0,.015,0],[.142,.03,.112],ink,.005);
  soft([0,.031,0],[.131,.004,.1],brass,.002);
  const gold=o.material("#dda959",.25,.77);
  turned(o,g,"pedestal",[[42,33],[42,37],[36,39],[22,43],[12,52],[9,59],[8,73],[14,78],[0,78]],gold);
  if(prop!=="Launch trophy")return globe(o,g,prop==="Founder's globe");
  turned(o,g,"cup",[[0,76],[15,76],[17,80],[16,89],[20,99],[35,109],[51,128],[59,153],
    [62,186],[65,193],[64,196],[61,196],[58,192],[55,157],[47,132],[32,115],[14,106],[0,105]],gold);
  for(const s of [-1,1])wire([[s*.06,.18,0],[s*.09,.187,0],[s*.096,.164,0],
    [s*.077,.136,0],[s*.044,.121,0]],.004,brass).material=gold;
  const plaque=o.mesh(g,o.geometry("desk/plaque",()=>new THREE.PlaneGeometry(.091,.017)),
    print(o,"launch",256,48,c=>{
      c.fillStyle="#d3ad69";c.fillRect(0,0,256,48);
      c.fillStyle=ink;c.font="bold 26px serif";c.fillText("FIRST LAUNCH",20,34,216);
    }),0,.015,.0564);
  plaque.castShadow=false;
}

function keepsake(o:OfficeObjects,g:THREE.Group,prop:Keepsake,kit:Kit){
  const {color}=kit;
  switch(prop){
    case "Radio": return radio(o,g,color);
    case "Camera": return pocketCamera(o,g,color);
    case "Photo": return snapshot(o,g,color);
    case "Prototype": return prototype(o,g,color);
    case "Succulent":{
      turned(o,g,"saucer",[[0,0],[65,0],[72,3],[76,13],[75,15],[70,15],[65,5],[0,5]],o.material(color,.31));
      furnishing(o,g).potted(0,.005,0,.67);
      return;
    }
    case "Journal":
    case "Books":{
      notebook(o,g,color);
      if(prop==="Books"){
        const top=o.group(g,.004,-.004,.11);top.position.y=.0268;
        notebook(o,top,kit.mat);
      }else{
        const pen=o.group(g,.083,0,.12);pen.position.y=.005;pen.rotation.x=Math.PI/2;
        turned(o,pen,"pen",[[0,-69],[4,-68],[5,-42],[5,58],[0,58]],o.material(ink,.3));
        turned(o,pen,"nib",[[5,58],[4,61],[1,69],[0,70]],o.material(brass));
        o.box(pen,0,-.047,-.005,.003,.039,.002,brass);
      }
      return;
    }
    default:return award(o,g,prop);
  }
}

export function deskAccessories(o:OfficeObjects,effects:THREE.Group,y:number,kit:Kit,
  prop:Keepsake,matColor:string,bottle:boolean){
  // Match the keyboard feet. Leave the book, mug and separate mouse pad
  // on the wood, with the notes in the gap in front of the display stand.
  const pad=furnishing(o,effects).soft([-.026,y+.003,.221],[.572,.006,.274],matColor,.003);
  pad.name="Stitched desk mat";
  pad.material=matSurface(o,matColor);
  const g=o.group(effects,-.679,.301,kit.turn);
  g.position.y=y;g.name=prop;g.userData.part="keep";
  keepsake(o,g,prop,kit);
  for(let i=0;i<kit.notes;i++){
    const note=o.mesh(effects,o.geometry("desk/paper",()=>{
      const paper=new THREE.PlaneGeometry(.076,.076,6,6).rotateX(-Math.PI/2);
      const {position,uv}=paper.attributes;
      for(let j=0;j<position.count;j++){
        const curl=Math.max(0,uv.getX(j)-uv.getY(j)-.44);
        position.setY(j,.02*curl*curl);
      }
      paper.computeVertexNormals();
      return paper;
    }),print(o,"memo/"+i,192,192,c=>sticky(c,i)),-.444+i*.102,y+.0008,.018+i*.003);
    note.name="Sticky note";
    note.rotation.y=kit.turn*.55+(i-1)*.08;
    note.userData.part="keep";
  }
  if(bottle){
    const flask=o.group(effects,.706,.217,kit.turn);
    flask.position.y=y;flask.userData.part="keep";
    waterBottle(o,flask,kit.mat);
  }
}

export function founderPlate(o:OfficeObjects,effects:THREE.Group,y:number,name=""){
  const plate=o.group(effects,-.43,.42);
  plate.name="Founder nameplate";
  plate.position.y=y-.04;
  furnishing(o,plate).soft([0,0,.003],[.34,.052,.008],brass,.003).material=o.material(brass);
  const label=print(o,"founder/"+name,768,96,c=>{
    c.fillStyle="#203430";c.fillRect(0,0,768,96);
    c.fillStyle="#f7e8bd";c.font='bold 54px "DM Sans Variable", sans-serif';
    if(!name){c.textAlign="center";c.fillText("FOUNDER",384,67);return;}
    c.fillText(name,29,67,477);
    c.fillStyle="#cdb579";c.fillRect(532,21,2,54);
    c.font='bold 34px "DM Sans Variable", sans-serif';c.fillText("FOUNDER",561,61,177);
  });
  o.mesh(plate,o.geometry("desk/nameplate",()=>new THREE.PlaneGeometry(.313,.041)),label,0,0,.0075);
  for(const s of [-1,1])o.cylinder(plate,s*.163,0,.007,.0025,.0025,.002,brass).rotation.x=Math.PI/2;
}
