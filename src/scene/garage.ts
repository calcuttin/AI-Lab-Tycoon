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
const doorX = 1.36;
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
  const sky = new THREE.MeshStandardMaterial({
    color: night ? "#334674" : "#8fc9df",
    emissive: night ? "#18346a" : "#79c9f9",
    emissiveIntensity: 0.52,
  });
  const panels = Array.from({length: 4}, (_, row) => {
    const panel = o.group(door, 0, 0);
    o.box(panel, 0, 0, 0, bay, panelHeight - 0.014, 0.075, "#b7bdb4");
    for (let i = -2; i <= 2; i++) {
      const x = i * 0.96;
      o.box(panel, x, 0, 0.042, 0.85, 0.43, 0.03, row === 3 ? steel : "#88928e");
      if (row === 3) {
        o.mesh(panel, new THREE.PlaneGeometry(0.75, 0.32), sky, x, 0, 0.06);
        o.box(panel, x, 0, 0.07, 0.036, 0.33, 0.03, "#d7d7c7");
      } else {
        o.box(panel, x, 0, 0.062, 0.79, 0.37, 0.05, "#d1d2c7");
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
export function garageFloor(ctx: CanvasRenderingContext2D) {
  ctx.fillStyle = officeStyles.hacker_den.floor;
  ctx.fillRect(0, 0, 1024, 768);
  // Seeded speckle avoids a regular grid and stays put across lighting changes.
  let seed = 215;
  function noise() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  for (let i = 0; i < 24000; i++) {
    ctx.fillStyle = i % 2 ? "#56453325" : "#e6ddbc32";
    ctx.fillRect(noise() * 1024, noise() * 768, 2 + i % 3, 2);
  }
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

function shell(o: OfficeObjects, room: THREE.Group, night: boolean) {
  const theme = officeStyles.hacker_den;
  const rear = o.group(room, 0, back);
  const occlusion = o.texture(256, 192, ctx => {
    ctx.shadowColor = "rgba(18,33,28,0.7)";
    ctx.shadowBlur = 13;
    ctx.fillStyle = "#1e322b9e";
    ctx.fillRect(26, 24, 204, 144);
  });
  const shadow = o.mesh(room, new THREE.PlaneGeometry(11.6, 8.9),
    new THREE.MeshBasicMaterial({map: occlusion, transparent: true, depthWrite: false}),
    0, -0.41, 0);
  shadow.rotation.x = -Math.PI / 2;
  shadow.castShadow = false;
  o.box(rear, -2.85, 1.55, 0, 3.3, 3.1, 0.17, theme.back);
  o.box(rear, 4.16, 1.55, 0, 0.68, 3.1, 0.17, theme.back);
  o.box(rear, doorX, 2.91, 0, bay + 0.3, 0.39, 0.17, theme.back);
  const gable = new THREE.Shape();
  gable.moveTo(-half, 3.1);
  gable.lineTo(0, 4.65);
  gable.lineTo(half, 3.1);
  gable.closePath();
  o.mesh(rear, new THREE.ExtrudeGeometry(gable, { depth: 0.18, bevelEnabled: false }), o.material(theme.back), 0, 0, -0.09);
  for (const side of [-1, 1]) {
    const slope = -side * Math.atan(1.55 / half);
    o.box(rear, side * 2.33, 3.92, -0.12, 5.02, 0.16, 1.01, "#42515a").rotation.z = slope;
    o.box(rear, side * 2.33, 3.92, 0.4, 5.02, 0.19, 0.12, trim).rotation.z = slope;
  }
  o.box(rear, 0, 3.08, 0.09, 9.12, 0.18, 0.24, "#784629");
  const sign = o.texture(512, 144, ctx => {
    ctx.fillStyle = "#103d39";
    ctx.fillRect(0, 0, 512, 144);
    ctx.lineWidth = 4;
    ctx.strokeStyle = "#83b6a3";
    ctx.strokeRect(7, 7, 498, 130);
    ctx.textAlign = "center";
    ctx.font = "bold 104px sans-serif";
    ctx.fillStyle = "#fffad9";
    ctx.fillText("AI LAB", 256, 109);
  });
  o.mesh(rear, new THREE.PlaneGeometry(2.72, 0.77), new THREE.MeshStandardMaterial({map: sign}), 0, 3.61, 0.14);
  const side = o.group(room, -half, 0, Math.PI / 2);
  o.box(side, 0, 1.55, 0, -back * 2, 3.1, 0.17, theme.side);
  o.box(side, 0, 0.52, 0.09, -back * 2, 1, 0.025, "#416758");
  o.box(side, 0, 1.06, 0.1, -back * 2, 0.085, 0.035, "#b34b26");
  for (let i = -3; i <= 3; i++)
    o.box(side, i * 1.02, 1.55, 0.125, 0.11, 3.1, 0.115, "#a67349");
  o.box(side, 0, 3.12, 0, -back * 2 + 0.16, 0.17, 0.43, theme.trim);
  // A high horizontal window over the inherited couch.
  o.box(side, -1.99, 2.04, 0.23, 1.91, 1.13, 0.1, "#35443e");
  for (const x of [-2.56, -1.99, -1.42]) {
    const pane = o.box(side, x, 2.04, 0.295, 0.51, 0.92, 0.04, "#94c5ce");
    pane.material = new THREE.MeshStandardMaterial({
      color: night ? "#263957" : "#aad2d5", emissive: night ? "#162745" : "#80b1c0",
    });
  }
  o.box(side, -1.99, 1.45, 0.35, 2.08, 0.11, 0.4, trim);
  o.box(side, 0, 2.82, 0.24, 6.33, 0.055, 0.055, steel);
  o.box(side, 2.48, 2.43, 0.21, 0.55, 0.71, 0.18, "#54626a");
  o.box(side, 2.48, 2.43, 0.32, 0.41, 0.54, 0.07, "#8e9799");
  // Concrete drive, cedar fence and clipped hedges behind the opening.
  o.box(rear, doorX, -0.19, -1.87, 5.5, 0.4, 3.8, "#b7aa98");
  o.box(rear, doorX, 0.013, -1.73, 5.5, 0.01, 0.04, "#716b61");
  o.box(rear, 0, -0.25, -4.69, 8.72, 0.42, 1.87, "#565c60");
  o.box(rear, 0, -0.17, -5.68, 8.72, 0.35, 0.21, "#c7bda9");
  for (let i = 0; i < 4; i++) {
    o.box(rear, -3.34 + i * 2.24, -0.035, -4.71, 1.16, 0.01, 0.076, "#e5daac");
    const shrub = o.mesh(rear, new THREE.DodecahedronGeometry(0.64 + (i % 3) * 0.09),
      o.material(["#447051", "#648436", "#809b41"][i % 3]), -4.29 + i * 0.75, 0.42, -2.53);
    shrub.rotation.x = i;
  }
  // Border the curb with planting so the end of the road stays behind the garden.
  for (let i = 0; i < 5; i++) {
    const bush = o.mesh(rear, new THREE.DodecahedronGeometry(0.67 + 0.07 * (i % 2)),
      o.material(["#3a704b", "#638b43", "#7e9b42"][i % 3]), 4.53, 0.17, -0.96 - i * 0.94);
    bush.rotation.y = i;
    bush.scale.y = 1.25;
  }
  for (let i = 0; i < 12; i++)
    o.box(rear, -4.8 + i * 0.29, 0.5, -1.23, 0.27, 1.74, 0.13, i % 2 ? "#936544" : "#a87550");
  // The curbside mailbox marks the edge of the driveway.
  o.box(rear, -1.03, 0.47, -3.32, 0.11, 1.04, 0.11, "#a46d41");
  o.box(rear, -1.03, 1.07, -3.32, 0.4, 0.32, 0.55, "#356481");
  o.box(rear, -0.8, 1.25, -3.32, 0.045, 0.41, 0.04, "#c22f25");
  o.box(rear, -0.8, 1.41, -3.19, 0.05, 0.12, 0.28, "#c22f25");
  for (const x of [-2.45, -1.68]) {
    o.box(rear, x, 0.52, -0.53, 0.65, 1.04, 0.63, x < -2 ? "#385c42" : "#2c6b78");
    o.box(rear, x, 1.07, -0.53, 0.74, 0.09, 0.73, steel);
  }
}

export function workbench(o: OfficeObjects, room: THREE.Group, left = -2.66, depth = back + .52, rotation = 0) {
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
  o.box(bench, -0.74, 1.17, 0.07, 0.74, 0.29, 0.4, "#164e58");
  o.box(bench, -0.74, 1.34, 0.07, 0.27, 0.065, 0.08, steel);
  o.mug(bench, 0.91, 1.02, 0.08);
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
  o.box(carton, -0.17, 0.24, 0.324, 0.22, 0.12, 0.016, "#f4e4c6");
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
  o.box(table,0,.25,0,.96,.41,.54,"#815537");
  const pizza=o.group(table,-.14,0,.17);
  o.box(pizza,0,.5,0,.51,.082,.51,"#eee1b3");
  o.cylinder(pizza,0,.55,0,.185,.185,.013,"#ba3723");
  o.mug(table,.35,.46,0);
}

function garageLife(o: OfficeObjects, room: THREE.Group, data: OfficeSceneData) {
  if(!data.floorPlans?.[0]) garageSofa(o,o.group(room,-3.64,1.92,Math.PI/2));
  if (!data.launches && !data.wins && !data.rounds) {
    const board = o.group(room, -half + 0.24, -0.48, Math.PI / 2);
    o.box(board, 0, 1.86, 0, 2.66, 1.45, 0.08, steel);
    o.box(board, 0, 1.86, 0.055, 2.54, 1.34, 0.045, "#ebe7d5");
    for (let i = 0; i < 9; i++) {
      const note = o.box(board, -1 + (i % 3) * 0.31, 2.22 - Math.floor(i / 3) * 0.34, 0.09,
        0.25, 0.27, 0.015, ["#ffbd30", "#f47f68", "#51aba1"][i % 3]);
      note.rotation.z = Math.sin(i) * 0.11;
    }
    for (let i = 0; i < 4; i++)
      o.box(board, 0.19 + i * 0.264, 1.53 + i * 0.12, 0.09, 0.17, 0.24 + i * 0.24, 0.02, "#267264");
    o.box(board, 0, 1.14, 0.14, 2.66, 0.05, 0.16, steel);
  }
  const boxes = o.group(room, 1.36, 2.61, -0.14);
  boxOfParts(o, boxes, 0, 0.05, 0);
  boxOfParts(o, boxes, 0.78, 0.05, 0.04);
  boxOfParts(o, boxes, 0.7, 0.61, 0.04).rotation.y = 0.2;
  for (let i = 0; i < 3; i++) {
    const tire = o.mesh(room, new THREE.TorusGeometry(0.32, 0.115, 8, 24), o.material("#25272b"), 3.98, 0.16 + 0.22 * i, 2.33);
    tire.rotation.x = Math.PI / 2;
  }
  // Orange extension lead from the wall to the first borrowed desk.
  const cable = new THREE.CatmullRomCurve3([
    [-4.22,0.41,-1.74],[-4.08,0.091,-1.75],[-3.5,0.08,-1.98],
    [-2.4,0.08,-1.81],[-2.17,0.08,-1.05],[-1.36,0.08,-0.48],
  ].map(([x,y,z]) => new THREE.Vector3(x,y,z)));
  o.mesh(room, new THREE.TubeGeometry(cable, 32, 0.023, 6), o.material("#d25218"), 0, 0, 0);
  o.box(room, -4.24, 0.41, -1.74, 0.08, 0.23, 0.19, "#ede0be");
  // Yellow stripes mark the old parking bay.
  for (let i = 0; i < 8; i++) {
    o.box(room, 0.05 + 0.48 * i, 0.043, back + 0.43, 0.22, 0.01, 0.32, "#e1ac35").rotation.y = -0.5;
  }
  // A loaner skateboard still lives by the couch.
  const board = o.group(room, -1.19, 2.68, 0.35);
  for (const x of [-0.32, 0.32]) {
    for (const z of [-0.105, 0.105]) o.sphere(board, x, 0.112, z, 0.066, steel);
    o.box(board, x * 1.4, 0.218, 0, 0.18, 0.057, 0.28, "#dc792a").rotation.z = x;
  }
  o.box(board, 0, 0.19, 0, 0.79, 0.058, 0.28, "#cf5826");
  o.box(board, 0, 0.22, 0, 0.25, 0.01, 0.28, trim);
}

export function garageDesks(teamSize: number) {
  const count = Math.max(2, teamSize);
  return { count, columns: count <= 4 ? 2 : 3 };
}

export function deskLamp(o: OfficeObjects, desk: THREE.Group, night: boolean) {
  const lamp = o.group(desk, -0.68, -0.25);
  const yellow = "#f8ac28";
  o.cylinder(lamp, 0, 0.9, 0, 0.13, 0.15, 0.06, steel);
  o.box(lamp, -0.04, 1.13, 0, 0.036, 0.52, 0.036, steel).rotation.z = 0.18;
  o.box(lamp, 0, 1.54, 0, 0.039, 0.41, 0.039, steel).rotation.z = -0.51;
  o.cylinder(lamp, 0.13, 1.64, 0.04, 0.07, 0.164, 0.18, yellow).rotation.x = -0.5;
  o.sphere(lamp, 0.14, 1.57, 0.09, 0.066, trim).material =
    new THREE.MeshBasicMaterial({color: "#fff5ce"});
  if (night) {
    const light = new THREE.PointLight("#ffbc52", 1.9, 1.85);
    light.position.set(0.15, 1.5, 0.18);
    lamp.add(light);
  }
}

export function buildGarage(o: OfficeObjects, room: THREE.Group, data: OfficeSceneData) {
  shell(o, room, data.night);
  workbench(o, room);
  garageLife(o, room, data);
  return doorAssembly(o, room, data.night);
}
