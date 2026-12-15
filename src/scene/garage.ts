import { residentialWall } from "./residentialWall";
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
  o.box(side, 0, 0.52, 0.09, -back * 2, 1, 0.025, "#416758");
  o.box(side, 0, 1.06, 0.1, -back * 2, 0.085, 0.035, "#b34b26");
  for (let i = -3; i <= 3; i++)
    if(i!==-2)o.box(side, i * 1.02, 1.55, 0.125, 0.11, 3.1, 0.115, "#a67349");
  o.box(side,-2.04,.72,.125,.11,1.44,.115,"#a67349");
  o.box(side,-2.04,2.86,.125,.11,.48,.115,"#a67349");
  o.box(side, 0, 3.12, 0, -back * 2 + 0.16, 0.17, 0.43, theme.trim);
  o.box(side, 0, 2.82, 0.24, 6.33, 0.055, 0.055, steel);
  o.box(side, 2.48, 2.43, 0.21, 0.55, 0.71, 0.18, "#54626a");
  o.box(side, 2.48, 2.43, 0.32, 0.41, 0.54, 0.07, "#8e9799");

}

export function workbench(o: OfficeObjects, room: THREE.Group, left = -half+1.84, depth = back + .52, rotation = 0) {
  const bench = o.group(room, left, depth, rotation);
  o.box(bench, 0, 0.96, 0, 2.63, 0.12, 0.83, "#bf8753");
  o.box(bench, 0, 1.85, -0.32, 2.6, 1.52, 0.1, "#563c2d");
  const board = o.texture(512, 288, ctx => {
    ctx.fillStyle = "#ba8454";
    ctx.fillRect(0, 0, 512, 288);
    ctx.fillStyle = "#47301e";
    for (let x = 8; x < 512; x += 16)
      for (let y = 8; y < 288; y += 16) ctx.fillRect(x, y, 4, 4);
  });
  o.mesh(bench, new THREE.PlaneGeometry(2.48, 1.42), new THREE.MeshStandardMaterial({map: board}), 0, 1.85, -0.26);
  for (let i = 0; i < 5; i++) {
    const x = -1.03 + i * 0.24;
    o.box(bench, x, 2.07, -0.21, 0.054, 0.55 - i * 0.055, 0.06, steel);
    o.box(bench, x, 1.74 + i * 0.03, -0.21, 0.11, 0.3, 0.12, i % 2 ? "#204367" : "#ae341a");
  }
  for (const radius of [0.3, 0.36, 0.42])
    o.mesh(bench, new THREE.TorusGeometry(radius, 0.042, 6, 28), o.material("#283437"), 0.65, 1.94, -0.14);
  // Rolling red tool chest and a shelf of paint tins.
  o.box(bench, -0.56, 0.51, 0, 1.38, 0.79, 0.7, "#ab2615");
  for (let i = 0; i < 4; i++) {
    o.box(bench, -0.56, 0.24 + i * 0.18, 0.36, 1.25, 0.16, 0.05, "#d23f24");
    o.box(bench, -0.56, 0.29 + i * 0.18, 0.4, 0.95, 0.027, 0.035, "#ece6d8");
  }
  for (const x of [-1, -0.12]) o.sphere(bench, x, 0.105, 0.21, 0.085, steel);
  o.box(bench, 1.17, 0.48, 0, 0.095, 0.93, 0.69, steel);
  o.box(bench, 0.65, 0.2, 0, 1.04, 0.08, 0.62, "#936744");
  for (const x of [0.41, 0.85]) {
    o.cylinder(bench, x, 0.46, 0.04, 0.18, 0.18, 0.42, x < 0.6 ? "#e1ac3e" : "#366983");
    o.cylinder(bench, x, 0.69, 0.04, 0.19, 0.19, 0.04, "#b6b9b3");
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
  o.box(corner,0,.048,center,width,.02,depth,"#286565").userData.part="base";
  for(const side of [-1,1])o.box(corner,side*(width/2-.11),.061,center,.06,.008,depth-.08,"#c3b689").userData.part="base";
  o.sofa(corner,0,0,"#a54824").userData.part="body";
  const table=o.group(corner,compact?-.52:.14,compact?.94:.98);
  table.userData.part="keep";
  const furniture=furnishing(o,table);
  furniture.soft([0,.423,0],[.96,.074,.54],"#9a6439",.021,"keep","wood");
  furniture.box(0,.164,0,.89,.039,.49,"#815537","keep","wood");
  for(const x of [-.409,.409])for(const z of [-.212,.212])
    o.cylinder(table,x,.219,z,.037,.027,.337,"#593b2b");
  furniture.book(.108,.184,0,.347,"#6b3433");
  furniture.book(.143,.238,.016,.296,"#34434b");
  const pizza=o.group(table,-.14,0,.17);
  o.box(pizza,0,.5,0,.51,.082,.51,"#eee1b3");
  // A few slices left in the open box.
  for(let i=0;i<5;i++){
    const slice=o.group(pizza,0,0,i*Math.PI/4);
    for(const [r,y,c] of [[.213,.551,"#b97032"],[.19,.562,"#edaf48"]] as const)
      o.mesh(slice,new THREE.CylinderGeometry(r,r,.013,8,1,false,.015,.742),o.material(c),0,y,0);
    for(const [x,z] of [[.037,.094],[.091,.119]])
      o.cylinder(slice,x,.571,z,.024,.024,.006,"#a33119");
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
  // Orange extension lead from the wall to the first borrowed desk.
  const cable = new THREE.CatmullRomCurve3([
    [-half+.28,0.41,-1.74],[-half+.42,0.091,-1.75],[-3.5,0.08,-1.98],
    [-2.4,0.08,-1.81],[-2.17,0.08,-1.05],[-1.36,0.08,-0.48],
  ].map(([x,y,z]) => new THREE.Vector3(x,y,z)));
  o.mesh(room, new THREE.TubeGeometry(cable, 32, 0.023, 6), o.material("#d25218"), 0, 0, 0);
  o.box(room, -half+.26, 0.41, -1.74, 0.08, 0.23, 0.19, "#ede0be");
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
  const graphite="#313234";
  o.cylinder(lamp,0,.88,0,.122,.145,.044,graphite);
  o.cylinder(lamp,0,.918,0,.041,.041,.061,steel);
  for(const z of [-.025,.025]){
    wire([[0,.932,z],[-.101,1.286,z],[-.103,1.332,z]],.012,graphite);
    wire([[-.096,1.329,z],[.044,1.55,z],[.143,1.72,z]],.012,steel);
  }
  wire([[.022,.895,0],[-.117,1.234,0],[-.117,1.33,0],[.062,1.616,0],[.134,1.73,0]],.008,"#20232a");
  for(const [x,y] of [[0,.945],[-.103,1.33],[.138,1.717]]){
    o.cylinder(lamp,x,y,0,.033,.033,.08,graphite).rotation.x=Math.PI/2;
    o.cylinder(lamp,x,y,.041,.015,.015,.015,"#b28a53").rotation.x=Math.PI/2;
  }
  const shade=o.group(lamp,.139,.055);
  shade.position.y=1.634;shade.rotation.x=-.57;
  const profile=[[.164,-.083],[.145,-.037],[.094,.052],[.053,.081],[.047,.128],[0,.128]];
  o.mesh(shade,new THREE.LatheGeometry(profile.map(([r,y])=>new THREE.Vector2(r,y)),32),
    o.material("#ba7529",.31,.46),0,0,0);
  const liner=o.material("#f5dbac",.43);
  o.mesh(shade,new THREE.LatheGeometry(profile.map(([r,y])=>new THREE.Vector2(r*.98,y)).reverse(),32),liner,0,0,0);
  furnishing(o,shade).ring(0,-.083,0,.164,.005,graphite).rotation.x=Math.PI/2;
  ring(0,.895,0,.128,.004,"#b28a53").rotation.x=Math.PI/2;
  o.sphere(shade,0,-.052,0,.059,trim).material=o.glow("#fff0c7");
  if (night) {
    const light = new THREE.PointLight("#ffbc52", 1.9, 1.85);
    light.position.set(0.15, 1.5, 0.18);
    lamp.add(light);
  }
}

export function buildGarage(o: OfficeObjects, room: THREE.Group, data: OfficeSceneData) {
  shell(o, room);
  workbench(o, room);
  garageLife(o, room, data);
  return doorAssembly(o, room, data.night);
}
