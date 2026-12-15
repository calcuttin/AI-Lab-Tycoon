import { carpet } from "./surfaceMaps";
import { hallwaySpans, widths } from "../data/floorPlan";
import { Group, MeshBasicMaterial, PlaneGeometry, RepeatWrapping } from "three";
import type { OfficeSizeId } from "../data/officeLayouts";
import type { OfficeObjects } from "./officeObjects";
import { furnishing, ink, ivory, chrome, walnut } from "./furnishing";

// A hand-wired prototype and a repurposed video terminal stay on the same
// tool wall when the founders take over the rest of the house.
export function electronicsBench(o:OfficeObjects,bench:Group){
  const {box,soft,label,wire}=furnishing(o,bench);
  soft([-.864,1.287,.004],[.687,.534,.435],walnut,.038,"keep","wood");
  soft([-.864,1.297,.221],[.637,.474,.036],"#c6b395",.016);
  soft([-.923,1.303,.244],[.451,.365,.04],ink,.019);
  label(-.924,1.315,.266,.401,.284,"> READY_","#142d25","#acfc9f");
  for(let i=0;i<2;i++)o.cylinder(bench,-.623,1.396-i*.118,.259,.042,.045,.043,ink).rotation.x=Math.PI/2;
  for(let j=0;j<6;j++)box(-.62,1.105+j*.016,.242,.084,.008,.01,ink);
  box(-.138,1.037,.118,.577,.032,.391,"#265c42");
  for(let j=0;j<4;j++){
    box(-.34+j*.127,1.076,.083,.092,.044,.188,ink);
    for(let i=0;i<5;i++)box(-.34+j*.127,1.066,.011+i*.037,.11,.023,.012,chrome);
  }
  for(const s of [-1,1])wire([[-.416,1.05,.239],[-.454,1.31,.179+s*.05],[-.551,1.239,.069]],.009,s>0?"#c04422":ink);
  for(let i=0;i<4;i++)box(-.334+i*.029,1.064,.274,.017,.026,.015,ivory).material=o.glow(i===3?"#ff4526":"#83e089");
  for(const y of [1.036,1.18])o.cylinder(bench,.378,y,.13,.108,.108,.029,ink);
  for(let i=0;i<8;i++)o.cylinder(bench,.378,1.056+i*.015,.13,.085,.085,.014,"#bc6b40");
  box(.885,1.038,.079,.505,.032,.36,ivory);
  label(.887,1.056,.077,.445,.26,"REV 01 • I/O").rotation.x=-Math.PI/2;
  box(.726,1.066,.087,.02,.02,.272,"#dc8924").rotation.y=.4;
}

export function dressDesk(o:OfficeObjects,g:Group,kind:string,index:number,level:number,home:boolean){
  const {box,glass,wire,ring,book,potted,label}=furnishing(o,g);
  const standing=kind==="standing_desks",pod=kind==="pod_workstations",basic=kind==="basic_desks";
  const y=standing?1.16:.86;
  box(0,y-.187,-.309,1.24,.086,.13,ink,"base");
  wire([[-.495,y-.274,-.383],[-.28,y-.39,-.33],[.03,y-.163,-.34],[.331,y-.18,-.33]],.011,ink);
  if(standing){
    box(0,.052,.762,1.16,.028,.81,"#444445","detail","woven");
    for(const s of [-1,1]){
      box(s*.688,.04,0,.128,.08,.833,ink,"base");
      box(s*.688,.39,0,.109,.7,.124,ink,"base");
      box(s*.688,.893,0,.078,.397,.09,chrome);
    }
    label(.593,y-.056,.426,.237,.065,"↑  112  ↓",ink,"#aef9ea");
  }
  if(basic){
    const laptop=o.group(g,.529,-.081,-.39);
    const kit=furnishing(o,laptop);
    kit.soft([0,y+.01,0],[.418,.021,.269],chrome,.009);
    kit.soft([0,y+.022,.086],[.132,.002,.076],"#777f84",.001);
    kit.box(0,y+.022,-.03,.357,.005,.135,ink,"keep","mesh");
    kit.soft([0,y+.153,-.15],[.42,.279,.021],ink,.01).rotation.x=-.17;
    o.cylinder(laptop,0,y+.022,-.129,.012,.012,.34,ink).rotation.z=Math.PI/2;
    kit.label(0,y+.153,-.137,.383,.229,"> npm run dev","#24323f","#87c4c2").rotation.x=-.17;
    if(index%2===1)potted(-.673,y,-.225,.79);
  }else{
    for(const a of [-1,1])box(.03+a*.183,y+.272,-.314,.422,.046,.039,ink).rotation.z=a*.63;
    if(!standing){
      box(.538,.365,-.101,.298,.612,.457,ink,"base");
      box(.538,.373,.133,.261,.558,.023,"#292d2d","keep","mesh");
      for(const h of [.25,.481]){
        ring(.538,h,.151,.093,.009,"#bd8644");
        for(let j=0;j<4;j++)box(.538,h,.151,.169,.017,.01,"#596164").rotation.z=j*.785;
      }
    }
  }
  if(kind==="dev_workstations" && level>=3){
    // Clip-on camera atop the right display with a recessed glass lens.
    const cam=o.group(g,.419,-.13,-.2);
    const kit=furnishing(o,cam);
    kit.soft([0,y+.814,0],[.205,.077,.079],ink,.024);
    o.cylinder(cam,0,y+.812,.044,.026,.026,.021,"#557079").rotation.x=Math.PI/2;
    kit.ring(0,y+.812,.057,.025,.004,chrome);
    kit.box(.073,y+.813,.041,.017,.008,.006,ivory).material=o.glow("#9fefbc");
  }
  if(basic||standing) {
    o.cylinder(g,.73,y+.077,.265,.062,.054,.151,"#775037");
    o.cylinder(g,.73,y+.153,.265,.053,.053,.004,"#30261f");
    ring(.73,y+.153,.265,.058,.005,"#b28a53").rotation.x=Math.PI/2;
    for(let n=0;n<4;n++)o.cylinder(g,.7+.018*n,y+.184,.254,.008,.008,.193,n%2?ink:"#d68f29").rotation.z=.12-.1*n;
  }
  if(home){
    book(-.437,y,.19,.179,index%2?"#276060":"#a7422e");
    box(-.43,y+.062,.187,.012,.013,.177,ink).rotation.y=.5;
    if(index===0) {
      box(-.254,y-.052,.424,.204,.097,.006,"#fada75");
      label(-.254,y-.05,.429,.183,.073,"SHIP IT","#fada75");
    }
  }
  if(pod){
    box(0,1.139,-.504,1.819,2.265,.084,"#696955","body","woven");
    for(const s of [-1,1]){
      box(s*.874,1.139,.337,.063,2.265,1.687,"#7a7960","body","woven");
      box(s*.876,1.14,1.185,.079,2.28,.063,walnut,"base","wood");
      box(s*.784,2.248,.32,.215,.057,1.748,walnut,"base");
      box(s*.732,2.208,.25,.041,.023,1.33,ivory).material=o.glow("#ffe7bd");
    }
    // Leave the doorway and sliding panel clear of the chair's travel.
    glass(-.676,1.118,1.169,.334,2.18,.023);
    box(-.508,1.118,1.169,.027,2.18,.031,ink);
    box(-.559,1.034,1.201,.024,.349,.038,ink);
    box(0,2.22,1.177,1.689,.117,.085,walnut,"base");
    box(0,2.064,-.45,.686,.126,.051,ink,"keep","mesh");
    if(level>1)label(.61,2.223,1.222,.354,.093,"FOCUS",ink,"#eff9c8");
  }
}

// Low, felt-lined workstations leave the chair side open to the aisle.
export function cubicle(o:OfficeObjects,desk:Group,trim:string) {
  const { box }=furnishing(o,desk);
  const fabric="#87928b";
  box(0,.8,-.588,1.84,1.34,.062,fabric,"detail","woven");
  box(0,1.49,-.588,1.85,.041,.074,trim,"base");
  for(const side of [-1,1]){
    const x=side*.902;
    box(x,.765,-.051,.046,1.26,1.086,fabric,"detail","woven");
    box(x,1.41,-.06,.059,.038,1.12,trim,"base");
    box(x,.761,.488,.059,1.34,.048,ink,"base");
    box(x,.77,-.589,.06,1.47,.06,ink,"base");
  }
  for(const i of [0,1]) box(-.65+i*.15,1.29,-.55,.11,.124,.009,i?"#eef1d0":"#ebc47b","keep").rotation.z=i?.06:-.09;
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
