import { campusShuttle, roadZ } from "./campusTransit";
import { borderPlants, campusWalk } from "./landscaping";
import { departmentTrim } from "./departmentFloor";
import { facilityFor } from "../data/officeSites";
import { loftPlanters } from "../data/floorPlan";
import { residentialWall } from "./residentialWall";
import { pavementLight,plantTree,glassPane,windowWall } from "./officeOutlook";
import * as THREE from "three";
import { carpet, textured, type FinishKind } from "./surfaceMaps";
import { furnishing } from "./furnishing";
import { workbench } from './garage';
import { accents, officeStyles, floors, type OfficeDesign } from "../data/officeStyles";
import type { OfficeSizeId } from "../data/officeLayouts";
import type { OfficeSceneData } from "./createOfficeScene";
import type { OfficeObjects } from "./officeObjects";

import { widths } from "../data/floorPlan";
export const officeWidths = widths;
export const campusTrim = ["#116965","#435889","#944b37"];
const ivory = "#fff1cd";
const iron = "#243841";
const brass = "#e6ac4a";
const tau = Math.PI * 2;

export function floorMaterial(o: OfficeObjects,tier:OfficeSizeId,surface:OfficeDesign["floor"]="Original"){
  const defaults:Record<OfficeSizeId,FinishKind>={
    hacker_den:"concrete",house:"boards",small:"boards",half:"carpet",
    medium:"boards",large:"carpet",building:"limestone",campus:"limestone",
  };
  const choices={Oak:"boards",Slate:"concrete",Limestone:"limestone",Carpet:"carpet"} as const;
  const kind=surface==="Original"?defaults[tier]:choices[surface];
  const width=officeWidths[tier],color=floors[surface] || officeStyles[tier].floor;
  if(kind==="carpet")return carpet(o,color,width,width*.72);
  const span=width/(kind==="boards"?6.4:4.8);
  return textured(o,kind,color,span,span*.72*(kind==="boards"?2:1));
}

function art(o: OfficeObjects, wall: THREE.Group, x: number, y: number, z: number, w: number, h: number,
  draw: (ctx: CanvasRenderingContext2D) => void, glow = 0) {
  const map = o.texture(768, 384, draw);
  const mat = new THREE.MeshStandardMaterial({ map, emissiveMap: map, emissive: "#fff8e1", emissiveIntensity: glow, roughness:glow?.18:.83 });
  const surface = o.mesh(wall, new THREE.PlaneGeometry(w, h), mat, x, y, z);
  surface.castShadow = false;
  return surface;
}

function logo(o: OfficeObjects, parent: THREE.Group, x: number, y: number, width: number, color: string, text: string) {
  o.box(parent, x, y, 0.24, width + 0.14, width * 0.44, 0.24, color);
  return art(o, parent, x, y, 0.37, width, width * 0.41, ctx => {
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, 768, 384);
    ctx.fillStyle = ivory;
    ctx.textAlign = "center";
    o.paintCompany(ctx,384,137,708,214);
    ctx.font = "bold 53px sans-serif";
    ctx.fillText(text.toUpperCase(), 384, 321, 706);
  }, 0.58);
}

function studio(o: OfficeObjects, room: THREE.Group, _data: OfficeSceneData, w: number, d: number) {
  const rear = o.group(room, 0, -d / 2);
  const side = o.group(room, -w / 2, 0, Math.PI / 2);
  const arches=[-5,-2,1].map(x=>({x,width:2.26,sill:.81,head:3.39,arch:true,mullion:true}));
  for (const [wall, length] of [[rear, w], [side, d]] as const) {
    windowWall(o,wall,{width:length,height:4,depth:.18,color:"#ce8764",frame:iron,brick:true},wall===rear?arches:[]);
    o.box(wall, 0, 3.99, 0, length + 0.3, 0.23, 0.45, "#533d35");
    o.box(wall, 0, 0.24, 0.14, length, 0.44, 0.11, "#583c32");
    o.box(wall, 0, 3.65, 0.23, length, 0.09, 0.1, "#d88946", 0.38, 0.44);
  }
  for (const {x} of arches) {
    const window = o.group(rear,x,0);
    for (const y of [1.5, 2.2]) o.box(window, 0, y, 0, 2.26, 0.062, 0.118, iron);
    for (const sign of [-1, 1])
      o.box(window, 0.39 * sign, 2.645, 0, 0.052, 1.18, 0.087, iron).rotation.z = -sign * 0.77;
    o.box(window, 0, 0.74, 0.11, 2.58, 0.16, 0.62, ivory);
    o.plant(window, 0.63, 0.29, 0.5);
  }
  logo(o, rear, 4.62, 2.83, 3.65, "#144d48", "Sunset Works");
  // Keep the awning and counter in the recess between the two glass suites.
  const counter = o.group(rear,2.95,0);
  counter.scale.set(.46,1,.93);
  for (let i = 0; i < 13; i++) {
    const x = 2.75 + i * 0.31;
    const color = i % 2 ? "#ec5b31" : ivory;
    o.box(counter, x, 1.96, 0.67, 0.31, 0.07, 1.2, color).rotation.x = 0.28;
    o.box(counter, x, 1.71, 1.23, 0.31, 0.23, 0.05, color);
  }
  o.box(counter, 4.6, 0.5, 0.65, 3.74, 0.96, 0.92, "#24756b");
  o.box(counter, 4.6, 1, 0.7, 3.94, 0.12, 1.08, "#c9874d");
  for (let i = 0; i < 6; i++) o.cylinder(counter, 3.16 + i * 0.46, 1.21, 0.61, 0.1, 0.12, 0.32,
    ["#e29a34", "#326d74", ivory][i % 3]);
  // A record console, jacket sleeves and a turntable beside the team wall.
  for (const x of [-3.86, -2.72, -1.58]) {
    o.box(side, x, 2.34, 0.18, 1.01, 1.43, 0.11, ivory);
    o.box(side, x, 2.34, 0.25, 0.9, 1.32, 0.07, x === -2.72 ? "#275b5a" : "#edab4b");
    o.cylinder(side, x, 2.4, 0.31, 0.37, 0.37, 0.04, "#262433").rotation.x = Math.PI / 2;
    o.cylinder(side, x, 2.4, 0.34, 0.14, 0.14, 0.04, "#e66338").rotation.x = Math.PI / 2;
  }
  o.box(side, -2.72, 0.56, 0.5, 3.33, 1, 0.85, "#935433");
  o.box(side, -2.72, 1.08, 0.51, 3.51, 0.1, 0.98, "#e3ab6c");
  for (let i = 0; i < 18; i++) o.box(side, -3.48 + i * 0.09, 0.59, 0.91, 0.072, 0.73 - (i % 3) * 0.06, 0.12,
    ["#ebc885", "#374451", "#db6944", "#498580"][i % 4]);
  for (const x of [-4, -1.44]) {
    o.box(side, x, 0.59, 0.91, 0.61, 0.87, 0.16, iron);
    o.cylinder(side, x, 0.49, 1, 0.23, 0.23, 0.08, "#999588").rotation.x = Math.PI / 2;
  }
  const disc = o.group(side, -2.69, 0.54);
  o.cylinder(disc, 0, 1.15, 0, 0.4, 0.4, 0.06, "#1d2535");
  o.cylinder(disc, 0.09, 1.19, 0, 0.11, 0.11, 0.02, "#ed5b29");
  o.animate(disc, t => { disc.rotation.y = -t * 3.5; });
  for (const x of [-4.9, -2.4, 0.1]) {
    o.box(rear, x, 3.83, 1.73, 0.05, 0.85, 0.05, iron);
    o.cylinder(rear, x, 3.31, 1.73, 0.13, 0.44, 0.33, "#e59a24");
    o.cylinder(rear, x, 3.14, 1.73, 0.37, 0.37, 0.045, ivory).material = o.glow("#ffdc83");
  }
  o.box(rear, -2.4, 4.19, 1.73, 6, 0.14, 0.15, iron);
  for (const x of [-5.34, 0.55]) o.box(rear, x, 4.19, 0.86, 0.14, 0.16, 1.89, iron);
  // A little sidewalk cafe just outside the shop.
  o.box(room, w / 2 + 1.28, -0.29, -0.3, 2.72, 0.31, d - 0.4, "#a49c89");
  for (let i = 0; i < 6; i++)
    o.box(room, w / 2 + 1.3, -0.1, -4.29 + i * 1.58, 2.61, 0.115, 1.53, "#dbcbaf");
  plantTree(o, room, w / 2 + 1.48, -3.68, 1.16, true);
  for (const z of [-1.55, 1.24]) {
    const patio = o.group(room, w / 2 + 1.34, z);
    o.cylinder(patio, 0, 0.35, 0, 0.067, 0.23, 0.81, iron);
    o.cylinder(patio, 0, 0.79, 0, 0.61, 0.61, 0.08, "#bd683b");
    o.mug(patio, 0.32, 0.85, 0);
    o.mug(patio, -0.32, 0.85, 0);
    for (const sign of [-1, 1]) {
      const chair = o.chair(patio, 0, 0.89 * sign, "#e4a034");
      if (sign < 0) chair.rotation.y = Math.PI;
    }
  }
  for (const x of [0.62, 1.4, 2.18]) o.plant(room, w / 2 + x, 3.53, 1.13);
  o.box(room, w / 2 + 1.42, 0.13, 3.55, 2.46, 0.35, 0.82, "#22625d");
  // A pinboard fills the space next to the café.
  o.box(room, w/2-.5, 0.49, 1.46, 0.11, 0.91, 0.51, iron);
  o.sign(room, "OPEN", "COFFEE", 1.02, 0.92, w/2-.5, 0.99, 1.46, true);

  o.plant(rear, 5.53, 1.85, 1.25);
}

function loft(o: OfficeObjects, room: THREE.Group, _data: OfficeSceneData, w: number, d: number) {
  const rear = o.group(room, 0, -d / 2);
  const side = o.group(room, -w / 2, 0, Math.PI / 2);
  const green = "#175455";
  o.box(side, 0, 1.9, 0, d, 3.8, 0.18, green);
  o.box(side, 0, 3.85, 0, d + 0.2, 0.2, 0.34, "#dda569");
  // The ridge and eight glass bays of the conservatory.
  o.box(rear, 0, 0.35, 0, w, 0.68, 0.24, green);
  const span = w / 8;
  const pitch=Math.atan(1.65/(w/2));
  const ridge=(x:number)=>3.8+1.65*(1-Math.abs(x)/(w/2));
  for (let i = 0; i < 8; i++) {
    const x = -w / 2 + (i + 0.5) * span;
    const h=ridge(x), angle=-Math.sign(x)*pitch;
    const shape=new THREE.Shape();
    shape.moveTo(-span/2,.69-h);
    shape.lineTo(span/2,.69-h);
    shape.lineTo(span/2,ridge(x+span/2)-h);
    shape.lineTo(-span/2,ridge(x-span/2)-h);
    shape.closePath();
    glassPane(o,rear,new THREE.ShapeGeometry(shape),x,h,.04);
    const length=span/Math.cos(pitch);
    const roof=glassPane(o,rear,new THREE.PlaneGeometry(length,2.18),x,h,1.09,"Conservatory roof");
    roof.rotation.set(-Math.PI/2,0,angle,"ZXY");
    for (const z of [0, 2.18])
      o.box(rear, x, h, z, length+.02,.14,.14,green).rotation.z=angle;
    o.box(rear, x, 2.21, 0.1, span, 0.055, 0.13, green);
  }
  for (let i = 0; i <= 8; i++) {
    const x = -w / 2 + i * span;
    const h = ridge(x);
    o.box(rear, x, h / 2, 0.11, 0.14, h, 0.19, green);
    o.box(rear, x, h, 1.08, 0.13, 0.14, 2.24, green);
    if (i % 2) {
      o.box(rear, x, h - 0.46, 2.16, 0.035, 0.96, 0.035, iron);
      o.cylinder(rear, x, h - 1.01, 2.16, 0.36, 0.22, 0.38, "#bd603c");
      for (let j = 0; j < 4; j++)
        o.sphere(rear, x + Math.cos(j * 2) * 0.28, h - 0.86 - j * 0.08, 2.22, 0.22, j % 2 ? "#398558" : "#88bb45").scale.y = 1 + j * 0.39;
    }
  }
  // A lush vertical nursery and a low deck over the pond.
  for (let row = 0; row < 4; row++) for (let i = 0; i < 8; i++) {
    o.sphere(side, 2.6 + i * 0.49, 0.66 + row * 0.79, 0.22, 0.44,
      ["#307342", "#84b744", "#4d9d56", "#a6be49"][(row * 3 + i * i + i * row) % 4]).scale.set(0.83, 1.21, 0.76);
  }
  logo(o, side, 4.43, 2.13, 3.46, green, "Garden Loft").position.z = 0.68;
  const pond = o.group(rear, -1.75, 1.44);
  o.cylinder(pond, 0, 0.21, 0, 2.53, 2.46, 0.4, "#a26d42").scale.z = 0.46;
  o.cylinder(pond, 0, 0.43, 0, 2.3, 2.28, 0.08, "#308688").scale.z = 0.435;
  for (let i = 0; i < 5; i++) {
    const fish = o.group(pond, 0, 0);
    o.sphere(fish, 0, 0.48, 0, 0.096, i % 2 ? "#ffe6aa" : "#ff742a").scale.set(2.15, 0.6, 1);
    o.box(fish, -0.22, 0.48, 0, 0.11, 0.023, 0.16, "#ffd162");
    o.animate(fish, t => {
      const a = i * 1.23 + t * (0.53 + i * 0.025);
      fish.position.set(1.67 * Math.sin(a), 0, 0.58 * Math.cos(a));
      fish.rotation.y = Math.atan2(0.58 * Math.sin(a), 1.67 * Math.cos(a));
    });
  }
  for (let i = 0; i < 5; i++) o.cylinder(pond, -1.5 + 0.3 * i, 0.51, 0.17 + Math.cos(i) * 0.28, 0.17, 0.17, 0.04, "#90bc56");
  for (const x of loftPlanters) {
    o.cylinder(rear, x, .26, 1.04, .51, .42, .52, ivory);
    if (x > 0) plantTree(o, rear, x, 1.04, .64, true);
    else o.plant(rear, x, 1.04, .91);
  }
  for (let i = 0; i < 5; i++) o.box(side, -5.97 + i * 0.78, 0.41, 0.63, 0.74, 0.8, 0.91, "#bb7841");
  for (const x of [-5.71, -5, -4.3, -3.6, -2.91]) o.plant(side, x, 0.58, 1.04);
  for (const x of [-6.5, 0, 6.5]) plantTree(o, rear, x, -1.7, 1.38);
  for (let i = 0; i < 8; i++) {
    plantTree(o, room, w / 2 + 1.61, -d / 2 + i * 1.62, 0.91 + 0.22 * Math.cos(i * 2), i === 2 || i === 6);
  }
  // Small eddies follow the water line.
  for (const x of [-0.76, 1.19]) {
    const ripple = o.mesh(pond, new THREE.TorusGeometry(0.2, 0.015, 4, 22), o.glow("#87d4ce"), x, 0.48, 0.13);
    ripple.rotation.x = Math.PI / 2;
    o.animate(ripple, t => { ripple.scale.setScalar(1.1 + Math.sin(t * 2 + x) * 0.45); });
  }
}

function tower(o: OfficeObjects, room: THREE.Group, data: OfficeSceneData, w: number, d: number) {
  const rear = o.group(room, 0, -d / 2);
  const side = o.group(room, -w / 2, 0, Math.PI / 2);
  const navy = "#192340";
  for (const [wall, length, panes] of [[rear, w, 4], [side, d, 2]] as const) {
    const start = length / 2;
    const pier=wall===rear?6:8.92;
    const span=(length-pier)/panes;
    const bays=Array.from({length:panes},(_,i)=>({
      x:start-(i+.5)*span,width:span-.122,sill:.42,head:4.52
    }));
    windowWall(o,wall,{width:length,height:4.94,depth:.26,color:navy,frame:navy},bays);
    for (let i = 0; i < 17; i++)
      o.box(wall, -start + 0.25 + i * 0.34, 2.4, 0.16, 0.045, 4.7, 0.04, brass);
    for (const y of [0.21, 4.73]) {
      o.box(wall, 0, y, 0, length + 0.2, 0.42, 0.4, navy);
      o.box(wall, 0, y, 0.21, length + 0.2, 0.08, 0.05, brass).material = o.glow("#ffa550");
    }
    o.box(wall, 0, 1.23, 0.28, length, 0.088, 0.1, brass);
  }
  logo(o, side, -d / 2 + 3, 2.33, 4.8, navy, data.site?.label ?? "Skyline");
  // Three time zones above a walnut credenza.
  o.box(rear, -w / 2 + 3, 0.6, 0.65, 5.4, 1.18, 1.08, "#814626");
  o.box(rear, -w / 2 + 3, 1.22, 0.65, 5.65, 0.11, 1.12, brass);
  for (let i = 0; i < 3; i++) {
    const x = -w / 2 + 1.34 + 1.65 * i;
    o.cylinder(rear, x, 3.04, 0.28, 0.71, 0.71, 0.17, brass).rotation.x = Math.PI / 2;
    o.cylinder(rear, x, 3.04, 0.39, 0.63, 0.63, 0.11, ivory).rotation.x = Math.PI / 2;
    for (let j = 0; j < 12; j++) {
      const tick = o.group(rear, x, 0.45);
      tick.position.y = 3.04;
      tick.rotation.z = j * tau / 12;
      o.box(tick, 0, 0.55, 0, 0.038, j % 3 === 0 ? 0.14 : 0.076, 0.025, navy);
    }
    for (let j = 0; j < 2; j++) {
      const hand = o.group(rear, x, 0.47);
      hand.position.y = 3.04;
      const len = j ? 0.53 : 0.35;
      o.box(hand, 0, len / 2, 0, 0.067, len, 0.05, navy);
      o.animate(hand, t => { hand.rotation.z = j ? -t / 6 : -[1, 9, 6][i] * tau / 12 - t / 72; });
    }
    o.sign(rear, ["SF", "LONDON", "TOKYO"][i], "", 1.48, 0.61, x, 1.96, 0.25, true);
  }
  if (!data.site?.level) {
    // Nearby rooftops, below the suite on either side.
    for (const sign of [-1, 1]) for (let i = 0; i < 4; i++) {
      const roof = o.group(room, sign * (w / 2 + 5.65 + i % 2 * 1.25), i * 5.7 - 14);
      roof.position.y = -3.42 - (i * 7 % 5) * 0.6;
      o.box(roof, 0, -2.6, 0, 4.12, 5.22, 4.4, "#37435c");
      o.box(roof, 0, 0, 0, 4.36, 0.18, 4.58, "#8092a8");
      o.box(roof, 0.88, 0.24, -0.48, 1.6, 0.46, 1.84, navy);
      for (const z of [-0.91, -0.09])
        o.cylinder(roof, 0.88, 0.49, z, 0.38, 0.36, 0.09, "#8494a5");
      for (let j = 0; j < 4; j++) {
        const pane = o.box(roof, -1.48 + j, -0.6, 2.22, 0.67, 0.56, 0.06, "#8593b5");
        if (data.night && (j + i) % 3 === 0) pane.material = o.glow("#ffd083");
      }
    }
    // A cutaway of the high-rise below the office, with a glass observation terrace.
    o.box(room, 0, -5.2, 0, w - 1, 6.23, d - 1, navy);
    const lit = o.material("#ffbf70");
    lit.emissive.set("#f09a48");
    for (let i = 0; i < 8; i++) {
      o.box(room, 0, -0.54 - i * 0.67, 0, w, 0.62, d, "#233554");
      o.box(room, 0, -0.83 - i * 0.67, 0, w + 0.33, 0.115, d + 0.32, brass);
      for (let j = 0; j < Math.floor(d/1.08); j++)
        o.box(room, w / 2, -0.53 - i * 0.67, -d / 2 + 0.65 + j * 1.08, 0.02, 0.43, 0.84, "#496983");
      for (let j = 0; j < Math.floor(w/1.08); j++) {
        const pane = o.box(room, -w / 2 + 0.69 + j * 1.08, -0.53 - i * 0.67, d / 2, 0.84, 0.43, 0.02, "#6898b5");
        if (i < 2 || data.night && (i + j) % 3 === 0) pane.material = lit;
      }
    }
  }
  if (data.site && data.site.id !== 9) return;
  const deck = o.group(room, w / 2 + 1.13, -0.4);
  o.box(deck, 0, -0.17, 0, 2.66, 0.37, 11.5, "#bd8d62");
  for (let i = 0; i <= 8; i++) o.box(deck, 1.22, 0.58, -5.6 + i * 1.4, 0.065, 1.21, 0.065, brass);
  o.box(deck, 1.22, 1.18, 0, 0.12, 0.12, 11.4, brass);
  o.box(deck, 1.22, 0.58, 0, 0.06, 1.08, 11.2, navy).material = new THREE.MeshStandardMaterial({ color: "#a1e4fa", transparent: true, opacity: 0.29, depthWrite: false });
  for (const z of [-4.9, 4.9]) o.plant(deck, 0, z, 1.36);
  for (const a of [0, 2.09, 4.19]) {
    const tripod = o.group(deck, 0, 0, a);
    o.box(tripod, 0, 0.8, 0.31, 0.07, 1.7, 0.07, navy).rotation.x = -0.38;
  }
  const scope = o.group(deck, 0, 0, 0.88);
  scope.position.y = 1.55;
  scope.rotation.x = -0.36;
  o.cylinder(scope, 0, 0, 0, 0.25, 0.14, 1.7, ivory).rotation.x = Math.PI / 2;
  o.cylinder(scope, 0, 0, 0.86, 0.28, 0.28, 0.19, navy).rotation.x = Math.PI / 2;
  for (const x of [-3.75, 2.1, 7.5]) {
    const chandelier = o.group(rear, x, 1.42);
    o.box(chandelier, 0, 4.88, -0.69, 0.09, 0.1, 1.6, brass);
    o.box(chandelier, 0, 4.46, 0, 0.045, 0.83, 0.045, brass);
    for (const r of [0.73, 1.1]) {
      const ring = o.mesh(chandelier, new THREE.TorusGeometry(r, 0.064, 6, 32), o.glow("#ffc461"), 0, 3.51 + r * 0.49, 0);
      ring.rotation.x = Math.PI / 2;
    }
  }
}

function campus(o: OfficeObjects, room: THREE.Group, data: OfficeSceneData, w: number, d: number) {
  const rear = o.group(room, 0, -d / 2);
  const side = o.group(room, -w / 2, 0, Math.PI / 2);
  const teal = campusTrim[data.site?.wing ?? 0];
  for (const [wall, length] of [[rear, w], [side, d]] as const) {
    const bays=[-1,1].map(sign=>({
      x:sign*length*.313,width:wall===rear?4.36:2.81,sill:.51,head:3.15
    }));
    windowWall(o,wall,{width:length,height:3.4,depth:.19,color:teal,frame:ivory},bays);
    for(const {x,width} of bays)o.box(wall,x,2.34,0,width,.071,.123,ivory);
    o.box(wall, 0, 3.43, 0, length + 0.45, 0.32, 0.72, ivory);
  }
  for (const sign of [-1, 1]) {
    if (data.site?.level) continue;
    const lane = o.group(room, sign * (w / 2 + 1.37), 0);
    o.box(lane,0,-.32,0,2.36,.22,d+1.13,"#c0b99f").material=textured(o,"pavers","#c0b99f",.75,(d+1.13)/3.2);
    o.box(lane,sign*.39,-.19,0,1.29,.065,d+.91,"#524835");
    borderPlants(o,lane,sign*.39,-.161,0,1.29,d+.91);
    for (let j = -3; j <= 3; j++) {
      plantTree(o, lane, sign * 0.19, 2.93 * j, 1 + 0.09 * (j % 3), j === 2);
      const lamp = o.cylinder(lane, -sign * 0.77, .42, 2.93 * j, .074, .103, 1.72, teal);
      if(data.night)pavementLight(o,lane,lamp.position.x,Math.abs(j)<3?-.205:-.414,lamp.position.z,2.59);
      o.sphere(lane, lamp.position.x, 1.31, lamp.position.z, 0.19, ivory).material = o.glow("#ffe59e");
    }
  }
  for (const sign of [-1,1]) {
    o.box(room, sign*(w/2-.1), 2.54, d/2-.1, .26,5.12,.26, teal);
    o.box(room, sign*(w/2-.1), 2.54,-d/2+.1, .26,5.12,.26, teal);
    o.box(rear,sign*w*.25,4.76,0,w/2,.78,.3,teal);
    for (let i=0; i<6; i++) o.box(rear,sign*(.75+1.5*i),4.65,.16,1.28,.08,.03,ivory).material=o.glow("#ffebad");
  }
  logo(o, rear, 0, 2.27, 4.2, teal, data.site?.label ?? "Building A");
  if (data.site && data.site.id !== 5) return;
  const boulevard = d / 2 + 5;
  const spread = w + 6;
  campusWalk(o,room,w,boulevard,campusTrim,data.night);
  const length=spread*2+w+7;
  const front=boulevard+roadZ;
  const back=-d/2-7.53;
  const asphalt=textured(o,"concrete","#505457",length/4,.62);
  for(const z of [front,back]){
    o.box(room,0,-.349,z,length,.158,2.33,iron).material=asphalt;
    for(const s of [-1,1])o.box(room,0,-.264,z+s*1.07,length,.011,.045,ivory);
  }
  for(const s of [-1,1]){
    const x=s*(length/2-1.165);
    o.box(room,x,-.349,(front+back)/2,2.33,.158,front-back-2.33,iron)
      .material=textured(o,"concrete","#505457",.62,(front-back)/4);
  }
  campusShuttle(o,room,spread,boulevard,data.night);
}

// The original bay is still part of the house. Both rooms share one walkable
// floor with a wide opening through the partition for employee routines.
function house(o: OfficeObjects, room: THREE.Group, data: OfficeSceneData, w: number, d: number) {
  const rear = o.group(room, 0, -d / 2);
  const split = -w / 2 + 5.5;
  const center = (split + w / 2) / 2;
  const width = w / 2 - split;
  const cedar = "#93512d";
  const windows=[center-1.73,center+1.73];
  residentialWall(o,rear,split,w/2,3.7,"#ffc990",ivory,windows,1.43,1.29,2.92);
  o.box(rear, split-2.75, 3.23, 0, 5.5, 1, .2, cedar);
  o.box(room, -w/2, 1.83, 0, .2, 3.66, d, "#cbb494");
  o.box(rear, 0, 3.72, 0, w+.22, .21, .65, cedar);
  o.box(rear, center, .23, .13, width, .38, .13, ivory);
  o.box(room, split-2.75, .04, 0, 5.5, .01, d, "#938c7d").material=textured(o,"concrete","#938c7d",1.25,2.3);
  for (let i=0; i<7; i++)
    o.box(room, split-2.75, .047, -d/2+i*d/7, 5.48, .004, .024, "#635f53");
  for (const s of [-1,1]) {
    const section=(d-2.6)/2;
    const z=s*(1.3+section/2);
    o.box(room, split, .57, z, .19, 1.13, section, "#ebbd87");
    o.box(room, split, 1.16, z, .24, .1, section+.06, cedar);
    o.box(room, split, 1.69, s*1.32, .22, 3.38, .22, ivory);
    o.plant(room, split+.59, s*1.92, .87);
    const x=windows[s===-1?0:1];
    for (const end of [-1,1]) for (let j=0;j<3;j++)
      o.cylinder(rear,x+end*(.88-j*.075),2.13,.22,.061,.086,1.88,j%2 ? "#ad4b38" : "#d47550");
    o.box(rear,x,3.09,.22,1.98,.057,.064,cedar);
  }
  // Salvage the tool wall from day one. Keep the foreground cut away so
  // the garage upgrades are visible from the default orbit.
  workbench(o, room, -w/2+.55, 2.58, Math.PI/2);
  o.box(room,split,3.22,-d/4,.24,.24,d/2+2.8,cedar);
  const rail=o.group(room,-w/2+.22,-3.22,Math.PI/2);
  o.box(rail,0,2.43,0,2.18,.12,.51,cedar);
  for(let i=0;i<5;i++){
    const x=(i-2)*.39;
    o.cylinder(rail,x,2.71,0,.153,.153,.42,["#bf5034","#327474","#e9a737"][i%3]);
    o.cylinder(rail,x,2.93,0,.16,.16,.041,ivory);
  }
  const hearth=furnishing(o,rear);
  // Low-pile weave under the shared desks leaves the annex threshold open.
  const rug=furnishing(o,room);
  rug.box(1.42,.046,0,4.27,.011,4.15,"#974b33","keep","woven");
  for(const s of [-1,1]){
    for(const [i,c] of [ivory,iron,"#de914e"].entries()){
      rug.box(1.42,.053,s*(1.99-i*.073),4.14-i*.14,.002,.04,c);
      rug.box(1.42+s*(2.05-i*.073),.053,0,.038,.002,3.94-i*.14,c);
    }
    for(let i=0;i<29;i++)rug.box(1.42+s*2.18,.046,-1.96+i*.14,.109,.006,.049,"#dabe86");
  }
  // A single cable pinned to the beam, with two slack runs over the windows.
  for(const side of [-1,1]){
    const mid=center+side*width/4;
    const path=(t:number):[number,number,number]=>[mid+t*(width-.36)/4,3.54-.406*(1-t*t),.56];
    hearth.wire([-1,-.5,0,.5,1].map(path),.012,iron);
    for(let i=0;i<7;i++){
      const [x,y,z]=path((i-3)/3.5);
      o.cylinder(rear,x,y-.038,z,.03,.03,.077,iron);
      const bulb=o.sphere(rear,x,y-.117,z,.062,ivory);
      bulb.material=o.glow(["#ffbf79","#8ed5bd","#ff9771","#ffe1a1"][i%4]);
    }
  }
  for(const x of [split+.18,center,w/2-.18])o.box(rear,x,3.54,.334,.045,.047,.46,iron);
  const fitted = data.upgrades.some(u=>u.slotId==="corner_1" && ["coffee_corner","snack_bar"].includes(u.upgradeId));
  for(const x of [center-1.76,center+1.76]){
    if (fitted && x>center) continue;
    hearth.box(x,.47,.47,1.79,.87,.67,cedar,"keep","wood");
    for(const s of [-1,1]){
      hearth.box(x+s*.44,.494,.816,.83,.744,.033,"#ac693e","keep","wood");
      hearth.box(x+s*.136,.779,.85,.13,.022,.036,iron);
    }
    o.box(rear,x,.92,.47,1.85,.075,.72,ivory);
    if(x<center){
      hearth.potted(x-.621,.958,.471,1.72);
      for(let i=0;i<3;i++){
        const carton=o.group(rear,x-.073,.493,.081*i-.15);
        const kit=furnishing(o,carton);
        const y=1+i*.081;
        kit.box(0,y,0,.521,.08,.503,i===1?"#bf572e":"#e9be87");
        kit.box(0,y+.033,0,.527,.016,.514,ivory);
        kit.label(0,y+.044,0,.41,.232,"BUILD NIGHT",ivory,"#a63318").rotation.x=-Math.PI/2;
        kit.label(0,y,.253,.28,.058,"PIZZA",ivory,"#a63318");
      }
      for(let i=0;i<3;i++){
        const dx=x+.374+i*.126,dz=.367+(i%2)*.167;
        o.cylinder(rear,dx,1.07,dz,.062,.06,.224,i===1?"#267e76":"#c34529");
        o.cylinder(rear,dx,1.185,dz,.058,.062,.013,"#c3c1ae");
        hearth.ring(dx,1.196,dz,.014,.005,iron).rotation.x=Math.PI/2;
      }
      o.mug(rear,x+.386,.958,.675);
      continue;
    }
    for(let i=0;i<6;i++){
      const h=.24+.065*(i%3);
      o.box(rear,x-.64+i*.22,1+h/2,.46,.18,h,.29,["#265552","#c6663f","#e9d39f"][i%3]);
    }
  }
  o.sign(rear,"404","THE GARAGE  /  R&D",2.16,.79,split-2.75,3.27,.14,true);
  o.sign(rear,o.companyName,"HOUSE 404",1.86,1.02,center,2.1,.18,true,true);
  for (let j=0;j<3;j++) {
    const x=center+(j-1)*.78;
    o.box(rear,x,3.57,1.59,.08,.08,3.19,cedar);
    o.cylinder(rear,x,3.13,3.08,.023,.023,.94,iron);
    o.cylinder(rear,x,2.68,3.08,.13,.37,.36,j===1 ? "#ed9e31" : "#2d6a5b");
    o.sphere(rear,x,2.53,3.08,.13,ivory).material=o.glow("#fff8c7");
  }
}

function westWing(o: OfficeObjects, room: THREE.Group, _data: OfficeSceneData, w: number, d: number) {
  const rear=o.group(room,0,-d/2);
  const side=o.group(room,-w/2,0,Math.PI/2);
  const teal="#1a5559";
  for (const [wall, length, n] of [[rear,w,3],[side,d,1]] as const) {
    const span=wall===rear?(length-5.1)/n:3.04;
    const bays=Array.from({length:n},(_,i)=>({
      x:wall===rear?length/2-span*(i+.5):length*.33,width:span-.66,sill:.82,head:3.66
    }));
    windowWall(o,wall,{width:length,height:4,depth:.23,color:teal,frame:ivory},bays);
    for(const {x,width} of bays){
      o.box(wall,x,2.95,0,width,.085,.12,ivory);
      o.box(wall,x,3.57,.19,width+.08,.23,.13,"#bbb6ab");
    }
    o.box(wall,0,4,.03,length+.19,.2,.47,iron);
    o.box(wall,0,.16,.13,length,.22,.14,ivory);
  }
  o.sign(rear,o.companyName,"WEST WING  /  05",4.26,1.45,-5.45,2.17,.17,true,true);
  for(let i=0;i<4;i++){
    const x= -1.5+i*2.65;
    o.box(rear,x,3.97,1.64,.09,.1,3.3,iron);
    o.box(rear,x,3.6,3.26,.044,.73,.044,iron);
    o.box(rear,x,3.23,3.26,2.16,.14,.34,ivory).material=o.glow("#fff1c7");
  }
  const divider = o.group(room,-w/2+.21,3.35,Math.PI/2);
  o.box(divider,0,1.31,0,3.8,2.62,.21,"#8b5436");
  for(let i=0;i<5;i++)o.box(divider,0,.15+i*.58,.23,3.83,.09,.49,"#d8b486");
  for(let j=0;j<4;j++)for(let i=0;i<14;i++){
    const h=.31+((i+j)%3)*.06;
    o.box(divider,-1.69+i*.25,.2+j*.58+h/2,.24,.21,h,.32,[teal,ivory,"#dd7631","#404663"][(i*7+j)%4]);
  }
  // Leave the front aisle open to the common lift lobby.
  const east=o.group(room,w/2+.075,-.92,-Math.PI/2);
  o.box(east,0,.57,0,d-1.84,1.13,.13,teal);
  o.box(east,0,1.14,0,d-1.84,.095,.21,iron);
  for(let i=0;i<3;i++)o.plant(room,-2.6+i*.98,-d/2+.54,.83);
}

function headquarters(o: OfficeObjects, room: THREE.Group, data: OfficeSceneData, w: number, d: number) {
  const rear=o.group(room,0,-d/2);
  const side=o.group(room,-w/2,0,Math.PI/2);
  const teal="#103b3c";
  for(const [wall,length] of [[rear,w],[side,d]] as const){
    const count=wall===rear?3:1;
    const pane=wall===rear?(length-9)/count:3.06;
    const bays=Array.from({length:count},(_,i)=>({
      x:length/2-(i+.5)*pane,width:pane-.63,sill:.39,head:4.86,mullion:true
    }));
    windowWall(o,wall,{width:length,height:5.1,depth:.25,color:teal,frame:teal},bays);
    for(const {x,width} of bays)o.box(wall,x,3.8,0,width,.074,.128,brass);
    for(const y of [.29,4.98])o.box(wall,0,y,.23,length,.21,.38,brass);
    for(let i=0;i<24;i++)o.box(wall,-length/2+.17+i*.37,2.55,.19,.08,4.73,.13,"#226257");
  }
  logo(o,rear,-w/2+4.4,2.75,5.86,teal,data.site?.label ?? "Tower");

  // Keep the first pendant clear of the tower lettering from the entry view.
  for(const x of [.85,4.1,7.35]){
    const pendant = o.group(rear,x,1.8);
    o.box(pendant,0,5.12,-.85,.085,.11,2.03,brass);
    o.box(pendant,0,4.57,0,.064,1.12,.064,brass);
    for(const radius of [.62,.97]) {
      const ring=o.mesh(pendant,new THREE.TorusGeometry(radius,.05,6,32),o.glow("#ffe5a7"),0,3.68+radius*.45,0);
      ring.rotation.x=Math.PI/2;
    }
    o.plant(rear,x,.69,1.34);
  }
  if (data.site && data.site.id !== 12) return;
  const deck=o.group(room,w/2+1.63,-.2);
  o.box(deck,0,-.14,0,3.7,.36,12.6,"#a47547");
  for(const z of [-5,0,5])o.plant(deck,0,z,1.28);
  for(const z of [-2.6,2.6]){
    o.cylinder(deck,0,.61,z,.77,.34,.12,ivory);
    o.cylinder(deck,0,.31,z,.12,.14,.61,iron);
    for(const s of [-1,1])o.chair(deck,0,z+s*1.18,teal).rotation.y=s===1?0:Math.PI;
  }
  for(let j=-6;j<=6;j++)o.box(deck,1.68,.59,j,.08,1.22,.08,brass);
  o.box(deck,1.68,1.21,0,.12,.1,12.5,brass);
}

export function buildArchitecture(o: OfficeObjects, room: THREE.Group, data: OfficeSceneData, w: number, d: number) {
  if (data.size === "hacker_den") return;
  const build = { house, small: studio, half: westWing, medium: loft, large: tower, building: headquarters, campus };
  build[data.size](o, room, data, w, d);
  const theme = officeStyles[data.size];
  const side = o.group(room, -w / 2 + 0.3, -0.65, Math.PI / 2);
  // A growing group photo occupies the trophy wall before the first launch.
  if (data.size!=="building" && !data.launches && !data.rounds && !data.wins) {
    o.box(side, 0, 1.93, 0, 3.1, 1.58, 0.07, ivory);
    art(o, side, 0, 1.93, 0.05, 2.94, 1.46, ctx => {
      ctx.fillStyle = "#233648"; ctx.fillRect(0, 0, 768, 384);
      ctx.font = "bold 66px sans-serif"; ctx.fillStyle = "#ffe5ad"; ctx.textAlign = "center";
      ctx.fillText(data.employees.length ? "TEAM PHOTO" : "NOW HIRING", 384, 91);
      data.employees.slice(0, 24).forEach((_, i) => {
        ctx.fillStyle = ["#fda567", "#bfe1a5", "#e58581", "#8ad3dc"][i % 4];
        const x = 76 + 88 * (i % 8), y = 147 + 86 * Math.floor(i / 8);
        ctx.beginPath(); ctx.arc(x, y, 22, 0, tau); ctx.fill();
        ctx.fillRect(x - 31, y + 24, 62, 26);
      });
    });
  }
  const facility=data.site && facilityFor(data.size,data.site.id);
  const accent=accents[data.design?.accent??"Original"]||(facility?departmentTrim[facility.area]:theme.trim);
  if(data.site){
    const landing=o.box(room,0,.042,d/2-.5,w-.32,.012,.97,accent);
    landing.material=carpet(o,accent,w-.32,.97);
    landing.name="Lift lobby runner";
    o.box(room,0,.049,d/2-.961,w-.32,.004,.026,ivory);
  }else{
    o.box(room,0,.062,d/2-.44,w-.32,.017,.69,theme.trim);
    o.box(room,0,.086,d/2-.81,w-.32,.025,.045,ivory);
  }
  o.box(room, 0, -0.1, d / 2 + 0.16, w + 0.3, 0.15, 0.038, theme.trim);
  o.box(room, w / 2 + 0.16, -0.1, 0, 0.038, 0.15, d + 0.31, theme.trim);
  if (data.night && !data.site) {
    for (const sign of [-1, 1]) {
      const lamp = new THREE.PointLight(data.size === "campus" ? "#89f9f1" : "#ffb660", 54, 9);
      lamp.position.set(sign * w * 0.31, 3.6, -d / 2 + 1.45);
      room.add(lamp);
    }
  }
}
