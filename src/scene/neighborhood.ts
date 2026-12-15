import { borderPlants, parkBench } from "./landscaping";
import { fifthFloor } from "../data/fifthFloor";
import * as THREE from "three";
import { widths } from "../data/floorPlan";
import type { OfficeSizeId } from "../data/officeLayouts";
import type { OfficeObjects } from "./officeObjects";
import { hedge, pavementLight, plantTree, windowWall } from "./officeOutlook";
import { textured } from "./surfaceMaps";
import { batchOffice } from "./teamLife";

const cream="#f3e6cf", iron="#343e42", cedar="#905a39";
const setback=10, pitch=28, curb=3.4, offset=3;
const paints=[
  ["#9baea4","#444b4a","#b95535"], ["#e1ba8e","#845142","#275454"],
  ["#93a7b3","#46454a","#d0943f"], ["#eddbb4","#605648","#426856"],
  ["#c59272","#5b4641","#344856"]
];

// Local +Z faces the street on both sides of the block.
function bungalow(o:OfficeObjects,lot:THREE.Group,index:number,night:boolean){
  const [siding,roof,door]=paints[index];
  const mirror=index%2?1:-1, rise=1.39+index*.16;
  const home=o.group(lot,-mirror*1.9,0);
  home.name="Bungalow";
  function gable(parent:THREE.Group,x:number,z:number,width:number,depth:number,y:number,h:number){
    const r=width/2;
    const triangle=new THREE.Shape();
    triangle.moveTo(-r,0);triangle.lineTo(0,h);triangle.lineTo(r,0);triangle.closePath();
    o.mesh(parent,new THREE.ExtrudeGeometry(triangle,{depth,bevelEnabled:false}),o.material(siding),x,y,z-depth);
    for(const sign of [-1,1]){
      const length=Math.hypot(r,h)+.58;
      for(const fascia of [false,true]){
        const eave=o.box(parent,x+sign*r/2,y+h/2+.047,z+(fascia?.42:-depth/2),
          length,fascia?.23:.17,fascia?.11:depth+.8,fascia?cream:roof);
        eave.rotation.z=-sign*Math.atan2(h,r);
      }
    }
  }
  o.contact(home,0,-3.9,15.7,14);
  o.box(home,0,1.46,-4.5,9.4,3.1,9,siding);
  // Horizontal weatherboards, with a small attic louvre in the gable.
  if(index%2===0)for(let j=0;j<14;j++)o.box(home,0,.39+j*.19,.019,9.4,.023,.042,cream);
  for(let j=0;j<5;j++)o.box(home,0,3.79+.087*j,.066,.84-j*.095,.048,.131,cream);
  o.box(home,0,.17,-4.5,9.52,.4,9.12,"#a6947c");
  gable(home,0,0,9.4,9,3, rise);
  o.box(home,mirror*2.66,3.3,-5.3,.94,3.79,.81,"#965d43");
  o.box(home,mirror*2.66,5.21,-5.3,1.03,.15,.93,cream);
  for(const side of [-1,1]){
    o.box(home,side*4.62,1.54,.035,.16,3.08,.1,cream);
    o.box(home,side*4.75,2.94,-4.5,.18,.24,9.48,cream);
    const x=side*3;
    o.box(home,x,1.76,.063,2.19,1.62,.12,cream);
    const glass=o.box(home,x,1.76,.14,1.99,1.43,.052,"#405359",.19,.46);
    if(night&&(side<0||index%2))glass.material=o.glow("#ffd39a");
    o.box(home,x,1.76,.177,.076,1.45,.082,cream);
    o.box(home,x,.91,.11,2.35,.11,.28,cream);
    if(index%2)for(const end of [-1,1])o.box(home,x+end*1.31,1.76,.065,.38,1.62,.13,door);
    hedge(o,home,x,.81,.73);
    for(const edge of [-1,1])hedge(o,home,x+edge*.89,.65,.44);
    for(let j=0;j<4;j++)o.sphere(home,x-.52+j*.35,.53+.088*(j%2),1.32,.096,index%2?"#d97d48":"#f2c066");
  }
  const porch=index%2?4.7:3.38;
  o.box(home,0,.11,.86,porch,.33,1.81,"#baab94");
  o.box(home,0,.028,1.94,1.64,.164,.44,"#c9baa7");
  o.box(home,0,1.34,.06,1.28,2.27,.14,cream);
  o.box(home,0,1.31,.15,1.1,2.12,.084,door);
  for(const y of [.82,1.82])o.box(home,0,y,.211,.83,.81,.058,door,.47);
  o.sphere(home,.41,1.23,.27,.055,"#cb9647");
  for(const sign of [-1,1]){
    o.box(home,sign*(porch/2-.18),1.49,1.52,.18,2.64,.18,cream);
    o.box(home,sign*(porch/2-.18),.56,1.52,.34,.76,.34,"#a9937a");
  }
  o.box(home,0,2.82,.91,porch,.24,1.86,cream);
  gable(home,0,1.83,porch,1.87,2.92,.74);
  o.box(home,.86,1.97,.17,.17,.36,.28,iron);
  o.box(home,.86,1.99,.31,.13,.24,.083,cream).material=o.glow(night?"#ffcc84":cream);
  if(night)pavementLight(o,home,0,.286,1.08,2.1);
  o.box(home,0,-.05,3.56,1.34,.066,2.96,"#c3b7a0");
  const bay=mirror*5.31;
  o.contact(lot,bay,-3.82,8.1,10);
  o.box(lot,bay,1.36,-4.72,4.94,2.88,7.28,siding);
  gable(lot,bay,-1.08,4.94,7.28,2.8,.84);
  o.box(lot,bay,1.21,-1,4.22,2.48,.18,cream);
  for(let row=0;row<4;row++)o.box(lot,bay,.32+row*.58,-.88,3.96,.52,.094,"#d4c7ac");
  return bay;
}

function sedan(o:OfficeObjects,parent:THREE.Group,x:number,z:number,angle:number,paint:string,night:boolean){
  const car=o.group(parent,x,z,angle);
  const tire="#232627";
  o.contact(car,0,0,6.33,3.27);
  o.box(car,0,.57,0,4.17,.61,1.78,paint,.3,.34);
  o.box(car,-.12,.88,0,3.91,.13,1.74,paint,.27,.34);
  const top=new THREE.Shape();
  top.moveTo(-1.58,0);top.lineTo(-.91,.61);top.lineTo(.55,.61);top.lineTo(1.27,0);top.closePath();
  o.mesh(car,new THREE.ExtrudeGeometry(top,{depth:1.52,bevelSize:.055,bevelThickness:.058,bevelSegments:2}),
    o.material("#263a42",.16,.51),0,.9,-.76);
  o.box(car,-.18,1.57,0,1.53,.09,1.61,paint,.28,.34);
  for(const s of [-1,1]){
    o.box(car,-.17,1.24,s*.823,.091,.61,.049,paint);
    o.box(car,s*2.076,.38,0,.132,.14,1.75,iron);
    const lamp=o.box(car,2.09,.71,s*.54,.05,.2,.45,cream);
    if(night)lamp.material=o.glow("#fff4c9");
    o.box(car,-2.09,.71,s*.54,.05,.2,.45,"#bb3823");
    for(const end of [-1,1]){
      o.cylinder(car,end*1.32,.34,s*.84,.34,.34,.23,tire).rotation.x=Math.PI/2;
      o.cylinder(car,end*1.32,.34,s*.963,.19,.19,.03,"#adada7").rotation.x=Math.PI/2;
    }
  }
  return car;
}

// Measure both sidewalks and opposing driveways from one street centreline.
// The sectional door keeps its address when the playable area expands.
export function neighborhood(o:OfficeObjects,scene:THREE.Object3D,depth:number,bayX:number,night:boolean){
  const street=o.group(scene,bayX+offset,-depth/2-setback);
  street.name="Residential block";
  const road=o.box(street,0,-.248,0,184,.21,curb*2,"#515454");
  road.name="Residential street";
  road.material=textured(o,"concrete","#555757",54,2);
  const concrete="#c7bca7";
  for(const side of [-1,1]){
    const row=o.group(street,0,side*setback,side===1?Math.PI:0);
    o.box(row,0,-.271,-12.49,180,.42,35,"#798449").material=textured(o,"concrete",night?"#43543d":"#829650",54,12);
    for(let j=-3;j<=3;j++){
      const lot=o.group(row,j*pitch,0);
      const ours=side===1&&j===0;
      const index=(j+4+(side===1?2:0))%paints.length;
      const drive=ours?offset:bungalow(o,lot,index,night);
      const width=ours?5.34:4.32;
      const path=o.box(lot,drive,-.074,1.91,width,.17,6.24,concrete);
      path.material=textured(o,"concrete",concrete,2,2);
      if(ours)path.name="Garage driveway";
      for(const z of [1.53,3.28,4.96])o.box(lot,drive,.014,z,width,.007,.021,"#918470");
      o.box(lot,drive,.014,2.5,.018,.007,5,"#918470");
      // Keep the pavement continuous behind each dropped curb.
      for(let i=0;i<10;i++)o.box(lot,-9+i*2,-.078,5.46,1.981,.16,.92,concrete);
      for(const s of [-1,1]){
        const edge=drive+s*width/2;
        const end=s*pitch/2;
        o.box(lot,(edge+end)/2,-.078,6.26,Math.abs(end-edge),.16,.68,concrete);
        o.box(lot,(edge+end)/2,-.063,6.53,Math.abs(end-edge),.188,.14,"#e0d5bd");
      }
      const apron=o.box(lot,drive,-.13,6.26,width,.12,.7,concrete);
      apron.rotation.x=.206;
      const post=drive-Math.sign(drive)*(width/2+.38);
      o.box(lot,post,.47,4.56,.108,1.13,.108,cedar);
      o.box(lot,post,1.07,4.56,.349,.32,.58,ours?"#336081":iron);
      o.box(lot,post+.19,1.24,4.56,.04,.29,.048,"#be3429");
      o.box(lot,post+.19,1.36,4.64,.043,.093,.18,"#be3429");
      if(Math.abs(j)<=2){
        o.contact(lot,-Math.sign(drive)*7.63,2.65,5.9,4.1);
        // Mature trees at the back of the opposite lots break up the roof line.
        if(side<0){
          plantTree(o,lot,7.9,-9.75,2.27+.21*(index%3));
          plantTree(o,lot,-3.1,-12.65,2.46+.21*(index%2),index===2);
        }
        plantTree(o,lot,-Math.sign(drive)*7.63,2.65,1.54+.12*index,index===1);
        if(!ours&&index%2===0)sedan(o,lot,drive,1.72,-Math.PI/2,index===2?"#ad5432":"#c1b894",false).position.y=.012;
      }
    }
  }
  const house=bayX<0;
  const yard=o.group(street,-offset,setback);
  for(const side of [-1,1]){
    const x=side*pitch/2+offset;
    for(let j=0;j<=8;j++){
      const z=-.75+j*2;
      o.box(yard,x,.57,z,.147,1.3,.147,cedar);
      if(j<8)for(let k=0;k<9;k++)
        o.box(yard,x,.48,z+(k+.5)*2/9,.089,1.08,.208,k%3?"#a36d45":"#b98050");
    }
    o.box(yard,x,1.085,7.25,.157,.078,16.12,cedar);
    const hedgeX=x+(house?.54:-.54);
    for(let j=0;j<6;j++)hedge(o,yard,hedgeX,.51+j*1.68,.62+.06*(j%3));
    plantTree(o,yard,x+side*1.36,5.84,1.44,side===-1);
  }
  // The path wraps around the end of the house, outside the playable floor.
  const sidePath=depth/.72/2+.9-bayX;
  const turn=depth+2.65;
  o.box(yard,sidePath,-.066,(turn-5)/2,.87,.121,turn+5,concrete);
  for(let i=0;i<5;i++){
    const x=sidePath-1.43-i*1.18;
    if(x>3.48)hedge(o,yard,x,-1.12,.48+.076*(i%2));
  }
  const door=(house?-.17:.32)-bayX;
  o.box(yard,(sidePath+door-.735)/2,-.066,turn,sidePath-door+.735,.121,.87,concrete);
  for(let j=0;j<3;j++)o.box(yard,door,-.026,depth+.53+j*.74,1.47,.099,.68,concrete);
  for(let j=-5;j<=9;j++)if(Math.abs(j*1.25-door)>1.36&&Math.abs(j*1.25-sidePath)>1.09)
    hedge(o,yard,j*1.25,depth+1.62,.48+.04*(j%3));
  for(const [i,x] of [-3.46,-4.21].entries()){
    o.box(yard,x,.46,-.64,.61,1,.62,i?"#385c42":"#2c6b78");
    o.box(yard,x,1,-.64,.66,.09,.68,iron);
  }
  finishStreet(o,street,night);
  return street;
}

function finishStreet(o:OfficeObjects,street:THREE.Group,night:boolean){
  // All trees on the block are static and share their crown geometry.
  street.traverse(node=>{
    if(node instanceof THREE.Mesh && node.material.vertexColors)node.userData.unbatched=false;
  });
  batchOffice(street);
  // Batch each passing vehicle locally so only its root transform changes.
  for(const side of [-1,1]){
    const car=sedan(o,street,0,side*1.68,side===1?0:Math.PI,side===1?"#a2442f":"#406b73",night);
    car.position.y=-.143;
    batchOffice(car);
    o.animate(car,t=>{car.position.x=side*((t*(side===1?5.6:6.2)+(side===1?74:109))%164-82);});
  }
}

// Recess the displays into the store so merchandise moves past the frame
// at a different speed from the counter and back wall as the camera orbits.
function storefront(o:OfficeObjects,shop:THREE.Group,height:number,facade:string,trim:string,
  accent:string,index:number,night:boolean){
  const lit=night && index%3!==0;
  const sides=[-1,1];
  const displays=sides.map(sign=>({x:sign*3.49,width:4.18,sill:.49,head:2.78,mullion:true}));
  const entry={x:0,width:1.94,sill:.09,head:2.78,mullion:true};
  windowWall(o,shop,{height,width:13.41,depth:.21,color:facade,frame:trim},[...displays,entry]);
  o.box(shop,0,height/2-.14,-7.32,13.41,height+.28,6.16,facade);
  o.box(shop,0,-.096,-2.18,13.4,.26,4.36,"#b39778");
  o.box(shop,0,3.08,-2.16,13.35,.18,4.32,cream);
  const back=o.box(shop,0,1.54,-4.19,13.24,3.08,.14,"#665348");
  if(lit)back.material=o.glow(index%2?"#e9ac66":"#ffdc96");
  o.box(shop,0,.58,-3.24,3.8,1.09,.72,trim);
  o.box(shop,0,1.16,-3.24,4.02,.094,.84,cream);
  for(const side of sides){
    const x=side*3.49;
    o.box(shop,side*6.58,height/2-.14,-2.15,.25,height+.28,4.32,facade);
    o.box(shop,side*.122,1.16,.14,.045,.51,.06,cream);
    o.box(shop,x,.39,-.87,3.78,.74,1.12,accent);
    const shelfTop=o.box(shop,x,.78,-.87,3.81,.076,1.16,cream);
    if(lit){
      shelfTop.material=o.glow("#ffdc94");
      o.box(shop,x,2.71,-.28,4.07,.055,.095,cream).material=o.glow("#ffe8c3");
    }
    for(let shelf=0;shelf<3;shelf++){
      const y=.52+.62*shelf;
      o.box(shop,x,y,-3.84,4.16,.081,.51,cream);
      for(let i=0;i<6;i++){
        const h=.24+.062*((index+shelf+i)%4);
        o.box(shop,x-1.61+i*.64,y+.04+h/2,-3.81,.51,h,.28,paints[(index+i+shelf)%5][2]);
      }
    }
    for(let i=0;i<4;i++){
      const color=paints[(index+i)%5][2],dx=x-1.29+i*.86;
      const h=.29+.12*((index+i)%3);
      if(index%2){
        o.cylinder(shop,dx,.94,-.87,.23,.17,.25,color);
        o.sphere(shop,dx,1.12+h*.28,-.87,.22,"#58733f").scale.y=h*2.1;
      }else{
        o.box(shop,dx,.82+h/2,-.87,.61,h,.49,color);
        o.box(shop,dx,.84+h,-.87,.65,.056,.54,cream);
      }
    }
    const strip=o.box(shop,x,2.93,-1.41,3.46,.087,.27,cream);
    if(lit){
      strip.material=o.glow("#ffdda6");
      pavementLight(o,shop,x,.823,-.87,2.34);
      pavementLight(o,shop,x,.019,.97,3.32);
    }
  }
}

// A mixed-use strip sits beyond the cafe, conservatory garden, tower
// podiums or shuttle loop. Each stage has a different setback and elevation.
export function commercialBlock(o:OfficeObjects,scene:THREE.Object3D,size:OfficeSizeId,
  depth:number,groundY:number,night:boolean){
  if(size==="house"||size==="hacker_den")return;
  const distance={small:6.8,half:7.7,medium:10.4,large:16.7,building:8.8,campus:17}[size];
  const street=o.group(scene,0,-depth/2-distance);
  street.position.y=groundY+.26;
  street.name="Commercial street";
  const road=o.box(street,0,-.248,0,184,.21,curb*2,iron);
  road.material=textured(o,"concrete","#51565b",48,2);
  for(const side of [-1,1]){
    o.box(street,0,-.117,side*(curb+1.58),172,.234,3.16,"#beb6a2");
    o.box(street,0,-.028,side*(curb+.07),172,.147,.14,cream);
  }
  // Continue the pavement around the lobby and along the shared suite.
  // Keep the street furniture beyond the lift footprint and terrace.
  if(size==="building"||size==="half"){
    const width=size==="half"?fifthFloor.span:widths[size];
    const plazaCenter=size==="half"?fifthFloor.center:0;
    const start=curb+3.16, end=distance+depth+4.68;
    const plaza=o.box(street,plazaCenter,-.112,(start+end)/2,width+8.4,.224,end-start,"#b7b5a9");
    plaza.material=textured(o,"pavers","#bebaae",(width+8.4)/3.2,(end-start)/3.2);
    for(const side of [-1,1]){
      const x=plazaCenter+side*(width/2+2.86);
      for(let i=0;i<4;i++){
        const z=distance+1.07+i*4.47;
        o.box(street,x,.18,z,1.61,.36,1.61,"#928876");
        o.box(street,x,.367,z,1.47,.06,1.47,"#534436");
        borderPlants(o,street,x,.39,z,1.47,1.47);
        plantTree(o,street,x,z,1.18+.13*(i%2),i===1);
      }
      parkBench(o,street,plazaCenter+side*7.17,end-1.31);
    }
  }
  for(let i=-21;i<=21;i++)o.box(street,i*4,-.137,0,1.87,.008,.084,"#e8c577");
  for(let i=-5;i<=5;i++){
    const x=i*13.6;
    const [facade,roof,awning]=paints[(i+5)%5];
    const shop=o.group(street,x,-6.55);
    const height=4.3+((i+6)%3)*.63+(size==="large"?3:0);
    o.contact(shop,0,-2,17,10);
    storefront(o,shop,height,facade,roof,awning,i+5,night);
    o.box(shop,0,height,-5.2,13.54,.28,10.7,cream);
    o.box(shop,0,height+.16,-5.2,12.97,.11,10.02,roof);
    o.box(shop,3.1,height+.51,-5.4,2.72,.71,1.78,"#9da19a");
    for(const side of [-1,1]){
      o.cylinder(shop,3.1+side*.63,height+.9,-5.4,.48,.48,.096,iron);
      o.box(shop,side*6.28,1.77,.121,.39,3.58,.28,cream);
    }
    o.box(shop,0,3.23,.61,10.68,.19,1.46,awning).rotation.x=.26;
    o.box(shop,0,2.99,1.29,10.68,.23,.102,awning);
    if(Math.abs(i)<=3){
      plantTree(o,shop,-6.66,1.08,1.02+.059*(i%3),i===-1);
      o.box(shop,-6.66,.098,1.08,1.11,.226,1.04,roof);
      o.cylinder(shop,4.06,1.73,2.52,.052,.083,3.51,iron);
      o.box(shop,4.06,3.43,2.84,.26,.14,.79,iron);
      if(night){
        o.box(shop,4.06,3.34,3,.18,.051,.48,cream).material=o.glow("#ffdfa3");
        pavementLight(o,shop,4.06,.022,2.54,3.84);
      }
    }
  }
  finishStreet(o,street,night);
  return street;
}
