import { furnishing } from "./furnishing";
import { games, gym, retreat } from "./recreation";
import { executive, meetingSuite, welcome } from "./suites";
import { pantry, utilities } from "./amenities";
import * as THREE from "three";
import { garageBench } from "./coffee";
import type { OfficeSizeId } from "../data/officeLayouts";
import type { OfficeObjects } from "./officeObjects";

// Match the shell's joinery, metalwork and worktops. Keep the player's
// chosen trim for upholstery, edgebanding and painted cabinetry.
const joinery = {
  hacker_den: ["#ac7341","#485451","#d3aa72"],
  house: ["#93512d","#53665e","#f6e8c9"],
  small: ["#c9874d","#303c41","#e2b07b"],
  half: ["#ba8c63","#254459","#dddccd"],
  medium: ["#c58d57","#21534c","#e5dfc7"],
  large: ["#80543e","#232f49","#dbdce5"],
  building: ["#804930","#9a7337","#ece1ca"],
  campus: ["#daa86d","#275d60","#f3eade"],
};

export function installEquipment(o:OfficeObjects, area:THREE.Group, size:OfficeSizeId,
  id:string, level:number, trim:string, night:boolean, width:number) {
  const [wood,metal,stone] = joinery[size];
  const garage = size === "hacker_den";
  const garden = size === "medium" || size === "campus";
  const warm = night ? "#ffca79" : "#fff1cd";
  // Local +Z is the open side. Seats, task targets and moving props use
  // the same coordinate frame even after rotation in the floor editor.
  area.userData.upgrade=id;
  const g = o.group(area,0,0);
  g.position.y = .035 / area.scale.y;
  const box = (x:number,y:number,z:number,w:number,h:number,d:number,c:string,part="body")=>{
    const mesh = o.box(g,x,y,z,w,h,d,c);
    mesh.userData.part = part;
    return mesh;
  };
  function screen(x:number,z:number,width:number,height:number,side=false) {
    const panel = o.group(g,x,z,side ? Math.PI/2 : 0);
    panel.userData.part = "base";
    for (const sign of [-1,1])
      o.box(panel,sign*(width-.05)/2,height/2,0,.05,height,.065,metal);
    o.box(panel,0,.08,0,width,.16,.08,wood);
    o.box(panel,0,height,0,width,.06,.065,metal);
    const glass = o.box(panel,0,height/2,0,width-.07,height-.05,.026,"#acd9cd");
    glass.castShadow = false;
    glass.userData.part = "keep";
    glass.material = new THREE.MeshStandardMaterial({color:"#8ebdbc",transparent:true,opacity:.24,depthWrite:false,roughness:.18});
    o.box(panel,0,1.08,0,width,.024,.034,trim);
  }
  function ledge(x:number,y:number,z:number,w:number) {
    box(x,y,z,w,.056,.34,wood,"detail");
    box(x,y-.038,z+.1,w-.08,.022,.04,warm).material=o.glow(warm);
    for (const sign of [-1,1]) box(x+sign*(w/2-.09),y-.13,z-.14,.04,.22,.05,metal,"base");
  }
  function books(x:number,y:number,z:number,count:number) {
    for(let i=0;i<count;i++) {
      const h=.2+(i%3)*.04;
      box(x+i*.081,y+h/2,z,.075,h,.19,[trim,"#af5534",stone,metal][i%4],"detail");
    }
  }

  if (width>5) {
    // A low return on either side defines the room without closing off
    // the front aisle. Keep the centre open for the actual activity.
    const service = id==="storage_closet" || id==="it_closet" || id.startsWith("server");
    const reception = id==="reception_desk" || id==="lobby";
    const food = ["coffee_corner","full_kitchen","snack_bar"].includes(id);
    const fitness = id.includes("gym") || id==="game_corner";
    const kit=furnishing(o,g);
    const countertop=(x:number,z:number,w:number,d:number)=>{
      const butcher=food && id!=="coffee_corner";
      kit.box(x,.87,z,w,.066,d,butcher?"#c39468":stone,"detail",butcher?"wood":"stone");
    };
    if(!reception && !fitness) for(const side of [-1,1]) {
      const x = side*2.21;
      o.contact(g,x,-.82,1.78,1.45);
      box(x,.43,-.93,1.31,.84,.77,wood,"base");
      countertop(x,-.93,1.36,.82);
      for (const offset of [-.32,.32]) {
        box(x+offset,.46,-.53,.612,.72,.044,trim);
        box(x+offset,.72,-.49,.21,.028,.04,metal,"detail");
      }
      if(service) {
        // Sorting cubbies and archive drawers flank the live equipment.
        box(x,1.44,-1.23,1.34,1.08,.075,metal);
        for(let row=0;row<3;row++) {
          const y=.92+row*.35;
          box(x,y+.34,-.96,1.34,.042,.62,wood);
          for(let col=0;col<3;col++) {
            const dx=x+(col-1)*.445;
            box(dx,y+.16,-.96,.42,.28,.49,(col+row)%2?stone:trim);
            box(dx,y+.17,-.71,.16,.052,.014,metal,"detail");
          }
        }
      } else if(food) {
        // Two breakfast counters turn towards the room.
        box(side*2.58,.43,.09,.57,.84,1.37,wood,"base");
        countertop(side*2.58,.126,.64,1.29);
        kit.potted(side*2.55,.906,-.946,1.43);
        kit.ring(side*1.92,.317,.27,.181,.014,metal).rotation.x=Math.PI/2;
        for(const s of [-1,1])box(side*1.92+s*.125,.317,.27,.116,.018,.022,metal);
        o.mug(g,side*2.56,.91,.37);
        o.cylinder(g,side*1.92,.31,.27,.054,.16,.61,metal);
        o.cylinder(g,side*1.92,.66,.27,.24,.24,.105,trim);
      } else {
        screen(x,-1.34,1.34,1.83);
        books(x-.5,.91,-.91,side>0 ? 7 : 11);
        if(garden) o.plant(g,side*2.47,.42,.88);
      }
    }
    if(service) {
      // One continuous sorting bench behind the equipment, with cable
      // space beneath it and a shared header over the labelled cubbies.
      box(0,.44,-1.03,3.14,.86,.65,wood,"base");
      box(0,.87,-1.03,3.14,.066,.68,stone,"detail");
      box(0,1.45,-1.26,3.15,1.1,.084,trim);
      box(0,2.01,-1.04,5.78,.078,.59,wood,"detail");
      for(const x of [-1.18,1.18]) {
        box(x,.45,-.36,.63,.88,.64,wood);
        box(x,.89,-.36,.66,.066,.69,stone,"detail");
        for(let i=0;i<3;i++)
          box(x,.2+i*.25,-.027,.55,.22,.04,trim,"base");
        books(x-.21,.93,-.37,5);
      }
    } else if(food) {
      box(0,.43,-.93,3.15,.84,.76,wood,"base");
      countertop(0,-.85,3.06,.963);
      kit.box(0,1.086,-1.31,5.75,.39,.061,"#ead9bb","body","tile");
      kit.box(0,1.297,-1.31,5.75,.042,.095,wood,"detail","wood");
      for(const side of [-1,1])kit.box(side*2.835,1.087,-.923,.055,.389,.736,"#ead9bb","body","tile");
      for(const x of [-1.83,1.83]) o.mug(g,x,.91,-.82);
    }
    if(reception) {
      box(0,1.15,-1.39,3.02,2.3,.09,wood);
      for(let i=-9;i<=9;i++) box(i*.155,1.15,-1.32,.075,2.3,.065,trim);
      o.sign(g,o.companyName,"VISITORS",1.92,.79,0,1.58,-1.25,true,true);
    }
  }

  switch(id) {
    case "snack_bar":
    case "full_kitchen":
      pantry(o,g,area,id==="full_kitchen",level,size==="house");
      break;
    case "coffee_corner": {
      area.userData.worktop=g.position.y+.965;
      if(garage) {
        o.contact(g,0,0,2.47,1.37);
        garageBench(o,g,level,trim,night);
        break;
      }
      o.coffee(g,0,0,false,trim,stone,true);
      o.contact(g,0,0,2.4,1.26);
      box(0,.055,.35,1.66,.11,.025,metal,"base");
      box(0,.52,-.383,1.72,1.04,.074,wood,"base");
      if(size==="house"){
        box(0,.46,-.694,1.67,.91,.61,wood,"base");
        box(0,.93,-.715,1.74,.07,.627,stone,"detail");
      }
      box(0,1.16,-.433,1.72,.45,.066,stone);
      for(let i=-3;i<=3;i++) box(i*.23,1.17,-.398,.008,.41,.009,wood,"detail");
      box(0,1.38,-.41,1.76,.045,.13,wood);
      if(level>1 || size==="small") {
        for(const x of [-.8,.8]) {
          const top=level===3 ? 2.58 : 1.86;
          box(x,(.92+top)/2,-.44,.053,top-.92,.052,metal,"base");
        }
        ledge(0,1.86,-.29,1.81);
        for(let j=0;j<(level>1?5:2);j++)
          o.cylinder(g,j*.287-.6,2.01,-.29,.093,.1,.24,[stone,trim,"#ce7950"][j%3]);
        if(level===3) {
          for(const x of [-.43,.43]) box(x,2.39,-.36,.85,.48,.21,trim);
          for(const x of [-.42,.42]) box(x,2.23,-.235,.16,.025,.04,metal);
        }
      }
      break;
    }
    case "storage_closet":
    case "server_closet":
    case "server_room":
    case "it_closet":
      utilities(o,g,area,id,level);
      break;
    case "meeting_booth":
    case "conference_room":
      meetingSuite(o,g,area,id==="conference_room",level);
      break;
    case "exec_office":
      executive(o,g,level);
      break;
    case "lobby":
    case "reception_desk":
      welcome(o,g,area,id==="lobby",level,width>5);
      break;
    case "gym_corner":
    case "full_gym":
      gym(o,g,area,id==="full_gym",level,width>5);
      break;
    case "nap_corner":
    case "meditation_space":
      retreat(o,g,id==="nap_corner",level,size==="house");
      break;
    case "game_corner":
      area.userData.tableTennis=true;
      o.contact(g,0,0,2.27,1.6);
      games(o,g,area,level,width>5);
      break;
  }
}
