import { residentialWall } from "./residentialWall";
import { carpet, textured } from "./surfaceMaps";
import { furnishing } from "./furnishing";
import { electronicsBench } from "./workspaces";
import * as THREE from "three";
import type { OfficeSceneData } from "./createOfficeScene";
import { OfficeObjects } from "./officeObjects";
import { officeStyles } from "../data/officeStyles";

import { widths } from "../data/floorPlan";
export const garageWidth = widths.hacker_den;
const half = garageWidth / 2;
const back = -garageWidth * 0.36;
const trim = "#f3e2bd";
const steel = "#424c51";
export const doorX = 1.36;
const bay = 4.94;
const panelHeight = 0.65;
const travel = 2.2;

// The roller hinges travel vertically, round the corner, then run along the ceiling.
function roller(distance: number) {
  const bend = 2.28;
  const radius = 0.58;
  const angle = THREE.MathUtils.clamp((distance - bend) / radius, 0, Math.PI / 2);
  return {
    y: Math.min(bend, distance) + radius * Math.sin(angle),
    z: back + 0.12 + radius * (1 - Math.cos(angle)) +
      Math.max(0, distance - bend - radius * Math.PI / 2),
  };
}

export function doorAssembly(o: OfficeObjects, room: THREE.Group, night: boolean) {
  const wall = o.group(room, doorX, back);
  const door = o.group(room, doorX, 0);
  door.name = "Sectional garage door";
  door.userData.moving = true;
  const panels = Array.from({length: 4}, (_, row) => {
    const panel = o.group(door, 0, 0);
    o.box(panel, 0, 0, 0, bay, panelHeight - 0.014, 0.075, "#b7bdb4");
    // Flexible seal overlaps the next section at the hinged edge.
    o.box(panel,0,panelHeight/2-.008,-.016,bay,.034,.029,"#555a55");
    for (let i = -2; i <= 2; i++) {
      const x = i * 0.96;
      for (const sign of [-1,1]) {
        o.box(panel, x, 0, sign*.042, .85, .43, .03, "#88928e");
        o.box(panel, x, 0, sign*.062, .79, .37, .05, "#d1d2c7");
      }
    }
    for (const x of [-2.36, -0.48, 0.48, 2.36])
      o.box(panel, x, 0.26, 0.062, 0.1, 0.12, 0.05, "#526069", 0.5, 0.45);
    if (row === 0) {
      o.box(panel, 0, -0.3, 0, bay, 0.06, 0.1, "#212935");
      o.box(panel, 0, 0.13, 0.12, 0.48, 0.07, 0.095, "#333941");
    }
    return panel;
  });
  for (const side of [-1, 1]) {
    const x = side * (bay / 2 + 0.05);
    o.box(wall, x + side * 0.08, 1.4, 0.04, 0.19, 2.8, 0.26, trim);
    const path = [0.04, 2.28, 2.5, 2.72, 2.94, 3.19, 5].map(d => {
      const {y,z} = roller(d);
      return new THREE.Vector3(x, y, z - back + 0.08);
    });
    o.mesh(wall, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(path), 28, 0.045, 6), o.material(steel), 0, 0, 0);
    o.box(wall, x, 3.03, 2.45, 0.08, 0.38, 0.08, steel);
    o.box(wall, x + side * 0.26, 2.27, 0.23, 0.23, 0.44, 0.21, steel);
    o.box(wall, x + side * 0.26, 2.28, 0.26, 0.25, 0.31, 0.24, "#ffd694").material =
      new THREE.MeshBasicMaterial({color: "#fff0af"});
  }
  o.box(wall, 0, 2.79, 0, bay + 0.55, 0.23, 0.26, trim);
  o.box(wall, 0, 3.2, 2.45, bay + 0.25, 0.085, 0.085, steel);
  o.box(wall, 0, 3.05, 2.45, 0.48, 0.21, 0.38, "#ad3b24");
  o.box(wall, 0, 2.94, 2.45, 0.4, 0.05, 0.3, "#ffdd95");
  const light = new THREE.PointLight(night ? "#a0bffc" : "#ffe9a6", 0, 7);
  light.position.set(doorX, 1.8, back - 0.2);
  room.add(light);
  function setLift(lift: number) {
    panels.forEach((panel, i) => {
      const start = 0.07 + lift * travel + i * panelHeight;
      const a = roller(start);
      const b = roller(start + panelHeight);
      panel.position.set(0, (a.y + b.y) / 2, (a.z + b.z) / 2);
      panel.rotation.x = Math.atan2(b.z - a.z, b.y - a.y);
      panel.scale.y = Math.hypot(b.z - a.z, b.y - a.y) / panelHeight;
    });
    light.intensity = lift * (night ? 6 : 18);
  }
  return { door, setLift };
}

// A large single pour, with expansion joints, old tire tracks and stains.
export function garageFloor(ctx: CanvasRenderingContext2D,aggregate:THREE.DataTexture) {
  // The aggregate is periodic, but the tire marks and joints span one pour.
  const slab=ctx.createImageData(1024,768);
  const {data,width,height}=aggregate.image;
  if(!data)return;
  for(let y=0;y<768;y++)for(let x=0;x<1024;x++){
    const k=(y*1024+x)*4;
    const grain=data[((height-1-(y%height))*width+x%width)*4]/234;
    const wear=1+.044*Math.sin(.017*x+.012*y)+.039*Math.cos(.022*y-.019*x);
    slab.data[k]=146*grain*wear;
    slab.data[k+1]=139*grain*wear;
    slab.data[k+2]=127*grain*wear;
    slab.data[k+3]=255;
  }
  ctx.putImageData(slab,0,0);
  ctx.fillStyle = "#463c3145";
  for (const x of [336, 686]) ctx.fillRect(x, 0, 2, 768);
  ctx.fillRect(0, 385, 1024, 2);
  for (const x of [553, 788]) {
    for (let i = 0; i < 180; i++) {
      ctx.fillStyle = "rgba(46,38,33," + (0.16 * (1 - i / 180)) + ")";
      ctx.fillRect(x + Math.sin(i / 40) * 12, i * 3, 23, 2);
    }
  }
  for (let i = 0; i < 21; i++) {
    ctx.fillStyle = "#4b3d2f2e";
    ctx.beginPath();
    ctx.ellipse(634 + 59 * Math.sin(i * 0.85), 510 + 59 * Math.cos(i * 0.78), 6 + i, 4 + i * 0.5, i, 0, Math.PI * 2);
    ctx.fill();
  }
  // The dark gradient grounds the walls and furniture even on low shadow settings.
  for (const [x, y] of [[0, 130], [100, 0]]) {
    const shade = ctx.createLinearGradient(0, 0, x, y);
    shade.addColorStop(0, "#241c1a8c");
    shade.addColorStop(1, "#251c1a00");
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, 1024, 768);
  }
}

// The fixed wall and the two selectable walls share the same baseboard
// and plaster. Leave a break in the framing for the high side window.
export function garageLining(o:OfficeObjects,side:THREE.Group,x:number,width:number,window=false){
  const wall=furnishing(o,side);
  const base=wall.box(x,.518,.09,width,.99,.025,"#b1a695","body");
  base.material=textured(o,"plaster","#b1a695",width*.7,1);
  base.userData.shellPart="walls";base.userData.paintable=true;
  wall.box(x,.094,.115,width,.118,.032,"#715d47","trim","wood");
  wall.box(x,1.028,.1,width,.048,.035,"#8d6f54","trim","wood");
  function stud(offset:number,y:number,h:number){
    const post=wall.soft([x+offset,y,.125],[.105,h,.111],"#a18465",.005,"trim");
    post.material=o.sharedMaterial("garage stud/"+h,()=>textured(o,"oak","#a18465",.17,h*.9));
    for(const sign of [-1,1])
      o.cylinder(side,x+offset,y+sign*(h/2-.089),.18,.009,.009,.007,steel).rotation.x=Math.PI/2;
  }
  const count=Math.floor((width/2-.36)/1.02);
  for(let i=-count;i<=count;i++){
    if(window&&i===-2){stud(-2.04,.72,1.44);stud(-2.04,2.86,.48);}
    else stud(i*1.02,1.55,3.1);
  }
}

function shell(o: OfficeObjects, room: THREE.Group) {
  const theme = officeStyles.hacker_den;
  const rear = o.group(room, 0, back);
  const occlusion = o.texture(256, 192, ctx => {
    ctx.shadowColor = "rgba(18,33,28,0.7)";
    ctx.shadowBlur = 13;
    ctx.fillStyle = "#1e322b9e";
    ctx.fillRect(26, 24, 204, 144);
  });
  const shadow = o.mesh(room, new THREE.PlaneGeometry(garageWidth+2.6, -back*2+2.4),
    new THREE.MeshBasicMaterial({map: occlusion, transparent: true, depthWrite: false}),
    0, -0.41, 0);
  shadow.rotation.x = -Math.PI / 2;
  shadow.castShadow = false;
  for(const side of [-1,1]){
    const jamb=doorX+side*bay/2;
    o.box(rear,(side*half+jamb)/2,1.55,0,half-side*jamb,3.1,.17,theme.back);
  }
  o.box(rear, doorX, 2.91, 0, bay + 0.3, 0.39, 0.17, theme.back);
  const gable = new THREE.Shape();
  gable.moveTo(-half, 3.1);
  gable.lineTo(0, 4.65);
  gable.lineTo(half, 3.1);
  gable.closePath();
  o.mesh(rear, new THREE.ExtrudeGeometry(gable, { depth: 0.18, bevelEnabled: false }), o.material(theme.back), 0, 0, -0.09);
  for (const side of [-1, 1]) {
    const slope = -side * Math.atan(1.55 / half);
    o.box(rear, side * (half/2+.08), 3.92, -0.12, Math.hypot(half,1.55)+.26, 0.16, 1.01, "#42515a").rotation.z = slope;
    o.box(rear, side * (half/2+.08), 3.92, 0.4, Math.hypot(half,1.55)+.26, 0.19, 0.12, trim).rotation.z = slope;
  }
  o.box(rear, 0, 3.08, 0.09, garageWidth+.12, 0.18, 0.24, "#784629");
  const sign = o.texture(512, 144, ctx => {
    ctx.fillStyle = "#103d39";
    ctx.fillRect(0, 0, 512, 144);
    ctx.lineWidth = 4;
    ctx.strokeStyle = "#83b6a3";
    ctx.strokeRect(7, 7, 498, 130);
    ctx.textAlign = "center";
    ctx.fillStyle = "#fffad9";
    o.paintCompany(ctx,256,74,464,110);
  });
  o.mesh(rear, new THREE.PlaneGeometry(2.72, 0.77), new THREE.MeshStandardMaterial({map: sign}), 0, 3.61, 0.14);
  const side = o.group(room, -half, 0, Math.PI / 2);
  residentialWall(o,side,back,-back,3.1,theme.side,trim,[-2.04],1.83,1.49,2.57);
  garageLining(o,side,0,-back*2,true);
  o.box(side, 0, 3.12, 0, -back * 2 + 0.16, 0.17, 0.43, theme.trim);
  o.box(side, 0, 2.82, 0.24, 6.33, 0.055, 0.055, steel);
  o.box(side, 2.48, 2.43, 0.21, 0.55, 0.71, 0.18, "#54626a");
  o.box(side, 2.48, 2.43, 0.32, 0.41, 0.54, 0.07, "#8e9799");

}

export function workbench(o: OfficeObjects, room: THREE.Group, left = -half+1.84, depth = back + .52, rotation = 0) {
  const bench = o.group(room, left, depth, rotation);
  const kit=furnishing(o,bench);
  const top=kit.soft([0,.96,0],[2.63,.12,.83],"#a17a52",.011,"body");
  o.finishWorktop(top,"#a17a52",2.63,.83);
  kit.soft([0,1.85,-.32],[2.6,1.52,.1],"#634f3e",.007,"body","wood");
  const board=o.texture(1024,576,c=>{
    c.fillStyle="#9f7756";c.fillRect(0,0,1024,576);
    for(let i=0;i<9000;i++){
      c.fillStyle=i%2?"#50351c22":"#f5dcbb1f";
      c.fillRect(512+511*Math.cos(i*924.1),288+287*Math.sin(i*16.5),i%5+1,1.25);
    }
    for(let x=8;x<1024;x+=16)for(let y=8;y<576;y+=16){
      c.fillStyle="#cea881";c.beginPath();c.arc(x,y+1,3.15,0,Math.PI*2);c.fill();
      c.fillStyle="#402e22";c.beginPath();c.arc(x,y,2.85,0,Math.PI*2);c.fill();
    }
  });
  board.anisotropy=4;
  o.mesh(bench,new THREE.PlaneGeometry(2.48,1.42),new THREE.MeshStandardMaterial({map:board,
    roughness:.92,bumpMap:board,bumpScale:.0016}),0,1.85,-.269);
  kit.soft([-.6,2.074,-.229],[1.1,.07,.097],steel,.007);
  for(let i=0;i<6;i++){
    const x=-1.041+i*.177, end=1.875+i*.014;
    const grip=i%2?"#374d56":"#90392a";
    o.cylinder(bench,x,(2.34+end)/2,-.193,.013,.012,2.34-end,steel).material=o.material("#acaba0",.33,.72);
    kit.box(x,2.351,-.193,.029,.029,.01,steel);
    o.cylinder(bench,x,end+.012,-.193,.033,.038,.052,"#2e2c2a");
    o.cylinder(bench,x,end-.126,-.193,.039,.048,.241,grip);
    for(const dy of [-.054,-.204])o.cylinder(bench,x,end+dy,-.193,.047,.048,.019,"#292d2d");
    o.cylinder(bench,x,end-.256,-.193,.049,.036,.025,"#282c2c");
  }
  for(const radius of [.27,.315,.36,.405])kit.ring(.65,1.94,-.155,radius,.024,"#272b2b");
  for(const x of [.37,.93])
    kit.wire([[x,2.139,-.264],[x,2.137,-.103],[x,2.185,-.087]],.009,steel);
  kit.wire([[.911,1.679,-.155],[1.051,1.635,-.13],[1.103,1.441,-.13]],.017,"#292d2b");
  o.cylinder(bench,1.103,1.429,-.13,.031,.031,.082,"#a26935");
  // Powder-coated rolling chest, recessed pulls and a pair of front casters.
  kit.soft([-.56,.51,0],[1.38,.79,.7],"#6e2923",.021);
  for(let i=0;i<4;i++){
    const h=.24+i*.18;
    kit.soft([-.56,h,.36],[1.25,.167,.05],"#9d3629",.008);
    kit.box(-.56,h+.038,.385,1.18,.049,.014,"#352f2c");
    kit.soft([-.56,h+.059,.397],[1.179,.013,.034],"#adb2ad",.004).material=o.material("#c0bfaf",.29,.62);
    kit.box(-1.04,h-.028,.387,.16,.039,.008,"#6e6962");
    kit.box(-1.04,h-.028,.392,.14,.027,.003,"#d6c6a2");
  }
  for(const x of [-1.101,-.021])for(const z of [-.25,.25]){
    o.cylinder(bench,x,.092,z,.056,.056,.052,steel).rotation.z=Math.PI/2;
    kit.box(x,.126,z,.066,.053,.061,"#787c7c");
  }
  o.box(bench, 1.17, 0.48, 0, 0.095, 0.93, 0.69, steel);
  o.box(bench, 0.65, 0.2, 0, 1.04, 0.08, 0.62, "#936744");
  for (const x of [0.41, 0.85]) {
    const can=o.geometry("paint tin",()=>new THREE.CylinderGeometry(.18,.18,.423,36));
    const label=o.sharedMaterial(x<.6?"satin":"primer",()=>{
      const map=o.texture(768,288,c=>{
        c.fillStyle=x<.6?"#b49256":"#415965";c.fillRect(0,0,768,288);
        c.fillStyle="#e5dfc9";c.fillRect(0,53,768,163);
        c.textAlign="center";c.fillStyle="#343537";c.font="bold 27px sans-serif";
        c.fillText(x<.6?"SATIN":"PRIMER",384,134);
        c.font="13px sans-serif";c.fillText("INTERIOR   /   1 GAL",384,161);
        for(let j=0;j<15;j++)for(const left of [54,179,505,633])
          c.fillRect(left,69+9*j,84+17*Math.sin(j*47),3);
      });
      return new THREE.MeshStandardMaterial({map,roughness:.71});
    });
    o.mesh(bench,can,label,x,.455,.04).rotation.y=Math.PI;
    const lid=o.geometry("paint tin lid",()=>new THREE.CylinderGeometry(.186,.186,.017,36));
    for(const y of [.249,.666])o.mesh(bench,lid,o.material("#8c8b83",.31,.57),x,y,.04);
    kit.wire([[x-.181,.585,.04],[x-.143,.458,.18],[x,.41,.238],
      [x+.143,.458,.18],[x+.181,.585,.04]],.004,steel);
    kit.ring(x,.677,.04,.173,.006,"#adaea1").rotation.x=Math.PI/2;
  }
  electronicsBench(o,bench);
  o.box(bench, 0, 2.68, -0.08, 2.64, 0.12, 0.49, steel);
  const strip = o.box(bench, 0, 2.62, 0.16, 2.48, 0.075, 0.07, trim);
  strip.material = new THREE.MeshBasicMaterial({ color: "#fff3cd" });
  const light = new THREE.PointLight("#ffbc76", 2.6, 2.9);
  light.position.set(0, 2.38, 0.37);
  bench.add(light);
}

function boxOfParts(o: OfficeObjects, parent: THREE.Group, x: number, y: number, z: number) {
  const carton = o.group(parent, x, z);
  carton.position.y = y;
  o.box(carton, 0, 0.28, 0, 0.72, 0.56, 0.64, "#bb864d");
  o.box(carton, 0, 0.56, 0, 0.13, 0.012, 0.65, "#e3bf83");
  o.box(carton, 0, 0.48, 0.322, 0.13, 0.16, 0.013, "#e3bf83");
  furnishing(o,carton).label(-.17,.24,.322,.26,.12,"PARTS");
  return carton;
}

export function garageSofa(o:OfficeObjects,corner:THREE.Group,compact=false) {
  const width=compact?2.25:2.54,depth=compact?1.75:1.98;
  const center=compact?.38:.42;
  const rug=furnishing(o,corner).soft([0,.048,center],[width,.02,depth],"#75695a",.009,"base");
  rug.material=carpet(o,"#837360",width,depth);
  for(const side of [-1,1])o.box(corner,side*(width/2-.11),.061,center,.06,.008,depth-.08,"#c3b689").userData.part="base";
  o.sofa(corner,0,0,"#80432f").userData.part="body";
  const table=o.group(corner,compact?-.52:.14,compact?.94:.98);
  table.userData.part="keep";
  const furniture=furnishing(o,table);
  const slab=furniture.soft([0,.423,0],[.96,.074,.54],"#986b48",.013);
  o.finishWorktop(slab,"#986b48",.96,.54);
  furniture.box(0,.164,0,.89,.039,.49,"#815537","keep","wood");
  for(const x of [-.409,.409])for(const z of [-.212,.212])
    o.cylinder(table,x,.219,z,.037,.027,.337,"#593b2b");
  furniture.book(.108,.184,0,.347,"#6b3433");
  furniture.book(.143,.238,.016,.296,"#34434b");
  const pizza=o.group(table,-.14,0,.17);
  const takeout=furnishing(o,pizza);
  takeout.soft([0,.489,0],[.502,.058,.502],"#b99967",.003);
  takeout.box(0,.523,0,.498,.011,.498,"#e4c893");
  takeout.label(0,.489,.252,.233,.035,"SLICE  /  PIZZA","#b99967","#883322");
  for(const s of [-1,1]){
    takeout.box(.247*s,.549,0,.009,.048,.501,"#caac7b");
    takeout.box(0,.549,.247*s,.488,.048,.009,"#caac7b");
  }
  // A few slices left in the open box.
  for(let i=0;i<5;i++){
    const slice=o.group(pizza,0,0,i*Math.PI/4);
    for(const [r,y,c] of [[.213,.535,"#a04d26"],[.193,.544,"#d9a655"]] as const)
      o.mesh(slice,new THREE.CylinderGeometry(r,r,.013,8,1,false,.015,.742),o.material(c),0,y,0);
    const crust=o.geometry("crust",()=>new THREE.TorusGeometry(.202,.014,7,12,.735));
    o.mesh(slice,crust,o.material("#c68346"),0,.547,0).rotation.set(Math.PI/2,0,.819);
    for(const [x,z] of [[.037,.094],[.082,.136],[.029,.158]])
      o.cylinder(slice,x,.552,z,.02,.02,.004,"#923420");
  }
  o.mug(table,.35,.46,0);
}

function garageLife(o: OfficeObjects, room: THREE.Group, data: OfficeSceneData) {
  if(!data.floorPlans?.[0]) garageSofa(o,o.group(room,-3.64,1.92,Math.PI/2));
  if (!data.launches && !data.wins && !data.rounds) {
    const board = o.group(room, -half + 0.24, -0.48, Math.PI / 2);
    o.box(board, 0, 1.86, 0, 2.66, 1.45, 0.08, steel);
    o.box(board, 0, 1.86, 0.055, 2.54, 1.34, 0.045, "#ebe7d5");
    const kit=furnishing(o,board);
    kit.label(-.719,2.461,.081,.812,.119,"WEEK 01  /  MVP","#ebe7d5",steel);
    kit.label(.597,2.461,.081,.924,.119,"ACTIVE USERS","#ebe7d5","#235948");
    for(const x of [-.483,.467])o.cylinder(board,x,1.185,.151,.018,.018,.277,x>0?"#174264":"#963733").rotation.z=Math.PI*.5;
    for (let i = 0; i < 9; i++) {
      const note = o.box(board, -1 + (i % 3) * 0.31, 2.22 - Math.floor(i / 3) * 0.34, 0.09,
        0.25, 0.27, 0.015, ["#ffbd30", "#f47f68", "#51aba1"][i % 3]);
      note.rotation.z = Math.sin(i) * 0.11;
      const writing=["Auth","Bugs","Ship","Tests","Docs","API","Signups","Calls","Pitch"];
      kit.label(note.position.x,note.position.y,.099,.203,.092,writing[i],["#ffbd30","#f47f68","#51aba1"][i%3]).rotation.z=note.rotation.z;
    }
    for (let i = 0; i < 4; i++)
      o.box(board, 0.19 + i * 0.264, 1.53 + i * 0.12, 0.09, 0.17, 0.24 + i * 0.24, 0.02, "#267264");
    o.box(board, 0, 1.14, 0.14, 2.66, 0.05, 0.16, steel);
  }
  if (!data.upgrades.some(item=>item.upgradeId==="storage_closet")) {
    const boxes = o.group(room, 3.47, 3.76, -0.14);
    boxOfParts(o, boxes, 0, 0.05, 0);
    boxOfParts(o, boxes, 0.78, 0.05, 0.04);
    boxOfParts(o, boxes, 0.7, 0.61, 0.04).rotation.y = 0.2;
  }
  for (let i = 0; i < 3; i++) {
    const tire = o.mesh(room, new THREE.TorusGeometry(0.32, 0.115, 8, 24), o.material("#25272b"), 5.49, 0.16 + 0.22 * i, 3.66);
    tire.rotation.x = Math.PI / 2;
  }
  // Surface-mounted duplex, strain relief and a heavy cord kept against
  // the perimeter. Terminate at the bench even if a player moves the desks.
  const outlet=o.group(room,-half+.104,-1.74,Math.PI/2);
  const kit=furnishing(o,outlet);
  kit.soft([0,.41,.016],[.133,.212,.035],"#968b76",.009);
  kit.soft([0,.41,.037],[.131,.21,.014],"#d3c6ac",.006);
  for(const y of [.456,.364]){
    kit.soft([0,y,.045],[.08,.066,.011],"#e0d7be",.005);
    for(const side of [-1,1])kit.box(side*.015,y+.008,.051,.006,.02,.002,"#413d32");
    o.cylinder(outlet,0,y-.015,.051,.005,.005,.003,"#413d32").rotation.x=Math.PI/2;
  }
  o.cylinder(outlet,0,.41,.046,.005,.005,.005,steel).rotation.x=Math.PI/2;
  o.cylinder(outlet,0,.364,.076,.032,.036,.056,"#883f1e").rotation.x=Math.PI/2;
  for(let i=0;i<4;i++)
    o.cylinder(outlet,0,.364,.109+i*.009,.022-.002*i,.022-.002*i,.006,"#55382c").rotation.x=Math.PI/2;
  const lead=kit.wire([[0,.364,.131],[.014,.352,.188],[.037,.243,.217],[.075,.087,.217],
    [.127,.054,.209],[.28,.05,.204],[.969,.05,.171],[1.494,.05,.23],[1.594,.061,.27],
    [1.677,.167,.284],[1.716,.54,.286],[1.716,.783,.309],[1.716,.845,.411]],.013,"#a74d24");
  lead.name="Workbench extension";
  kit.soft([1.716,.858,.562],[.107,.086,.317],"#3b4243",.011);
  for(const dx of [-.152,-.08,0,.08,.152])kit.box(1.716+dx*.25,.815,.567+dx*.72,.027,.003,.035,steel);
  // Yellow stripes mark the old parking bay.
  for (let i = 0; i < 8; i++) {
    o.box(room, 0.05 + 0.48 * i, 0.043, back + 0.43, 0.22, 0.01, 0.32, "#e1ac35").rotation.y = -0.5;
  }
  // A loaner skateboard still lives by the couch.
  const board = o.group(room, -2.43, 3.56, 0.35);
  for (const x of [-0.32, 0.32]) {
    o.cylinder(board,x,.111,0,.016,.016,.23,steel).rotation.x=Math.PI/2;
    for (const z of [-.105,.105]){
      o.cylinder(board,x,.112,z,.064,.064,.052,"#e3c898").rotation.x=Math.PI/2;
      o.cylinder(board,x,.112,z,.019,.019,.057,steel).rotation.x=Math.PI/2;
    }
    o.box(board, x * 1.4, 0.218, 0, 0.18, 0.057, 0.28, "#dc792a").rotation.z = x;
  }
  o.box(board, 0, 0.19, 0, 0.79, 0.058, 0.28, "#cf5826");
  o.box(board, 0, 0.22, 0, 0.25, 0.01, 0.28, trim);
}

export function deskLamp(o: OfficeObjects, desk: THREE.Group, night: boolean) {
  const lamp = o.group(desk, -0.68, -0.25);
  const {ring,wire}=furnishing(o,lamp);
  const graphite="#333431";
  const enamel=o.material(graphite,.28,.54);
  o.cylinder(lamp,0,.866,0,.12,.121,.012,steel);
  o.cylinder(lamp,0,.881,0,.092,.119,.027,graphite).material=enamel;
  o.cylinder(lamp,0,.91,0,.032,.034,.037,steel);
  o.cylinder(lamp,.064,.897,.035,.011,.011,.013,"#997747");
  for(const z of [-.023,.023]){
    wire([[0,.933,z],[-.072,1.197,z],[-.142,1.456,z]],.008,graphite);
    wire([[-.142,1.456,z],[-.03,1.569,z],[.079,1.674,z]],.008,graphite);
  }
  wire([[0,.893,-.029],[-.174,1.435,-.032],[-.109,1.522,-.03],[.076,1.67,-.032],[.081,1.68,0]],.005,"#202122");
  wire([[0,.881,-.102],[.012,.865,-.154],[.035,.832,-.184],[.061,.721,-.14],[.118,.697,-.104]],.004,"#26292b");
  for(const [x,y] of [[0,.932],[-.142,1.456],[.079,1.674]]){
    o.cylinder(lamp,x,y,0,.026,.026,.068,graphite).rotation.x=Math.PI/2;
    o.cylinder(lamp,x,y,.035,.014,.014,.009,"#a6875e").rotation.x=Math.PI/2;
    o.cylinder(lamp,x,y,.041,.006,.006,.004,steel).rotation.x=Math.PI/2;
  }
  const shade=o.group(lamp,.105,.044);
  shade.position.y=1.565;shade.rotation.set(-.48,0,.26);
  const profile=[[.126,-.064],[.124,-.048],[.105,-.002],[.087,.028],[.059,.047],[.042,.055],[.039,.107],[0,.107]];
  o.mesh(shade,new THREE.LatheGeometry(profile.map(([r,y])=>new THREE.Vector2(r,y)),36),enamel,0,0,0);
  const liner=o.material("#ffe4b6",.43);
  o.mesh(shade,new THREE.LatheGeometry(profile.map(([r,y])=>new THREE.Vector2(r*.977,y)).reverse(),36),liner,0,0,0);
  furnishing(o,shade).ring(0,-.064,0,.126,.003,graphite).rotation.x=Math.PI/2;
  ring(0,.87,0,.119,.002,"#ac8a58").rotation.x=Math.PI/2;
  o.cylinder(shade,0,.02,0,.033,.028,.056,"#c9bdac");
  o.sphere(shade,0,-.022,0,.041,trim).material=o.glow("#fff0c7");
  const light=new THREE.PointLight("#ffcd8a",night?1.85:.68,1.57);
  light.position.set(.116,1.451,.102);
  lamp.add(light);
}

export function buildGarage(o: OfficeObjects, room: THREE.Group, data: OfficeSceneData) {
  shell(o, room);
  workbench(o, room);
  garageLife(o, room, data);
  return doorAssembly(o, room, data.night);
}
