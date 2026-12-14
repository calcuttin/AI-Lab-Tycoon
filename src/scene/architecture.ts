import * as THREE from "three";
import { workbench } from './garage';
import { officeStyles, floors, type OfficeDesign } from "../data/officeStyles";
import type { OfficeSizeId } from "../data/officeLayouts";
import type { OfficeSceneData } from "./createOfficeScene";
import type { OfficeObjects } from "./officeObjects";

import { widths } from "../data/floorPlan";
export const officeWidths = widths;
const ivory = "#fff1cd";
const iron = "#243841";
const brass = "#e6ac4a";
const tau = Math.PI * 2;

export function floorMap(o: OfficeObjects, tier: OfficeSizeId, surface: OfficeDesign['floor'] = 'Original') {
  const map = o.texture(512, 512, ctx => {
    const wood = surface === "Oak" || surface === "Original" && ["house","small","medium"].includes(tier);
    const unit = wood ? 32 : 128;
    ctx.fillStyle = floors[surface] || officeStyles[tier].floor;
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 512 / unit; i++) {
      const start = wood ? -(i % 3) * 75 : 0;
      const length = wood ? 256 : unit;
      for (let x = start; x < 512; x += length) {
        ctx.fillStyle = (x + i) % 3 ? "#ffffff12" : "#211c250d";
        ctx.fillRect(x, i * unit, length, unit);
        ctx.strokeStyle = tier === "large" ? "#c1bcc65a" : "#4b38272b";
        ctx.strokeRect(x, i * unit, length, unit);
      }
    }
    for (let i = 0; i < 2800; i++) {
      ctx.fillStyle = i % 2 ? "#fffbdc12" : "#12121a10";
      ctx.fillRect((i * 71) % 512, (i * 41 + Math.floor(i / 11)) % 512, wood ? 31 : 3, 1);
    }
  });
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  const repeat = (tier === 'hacker_den' ? 9 : officeWidths[tier]) / (tier === "small" ? 6 : 8);
  map.repeat.set(repeat, repeat * 0.72);
  return map;
}

function art(o: OfficeObjects, wall: THREE.Group, x: number, y: number, z: number, w: number, h: number,
  draw: (ctx: CanvasRenderingContext2D) => void, glow = 0) {
  const map = o.texture(768, 384, draw);
  const mat = new THREE.MeshStandardMaterial({ map, emissiveMap: map, emissive: "#fff8e1", emissiveIntensity: glow });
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
    ctx.font = "900 166px sans-serif";
    ctx.fillText("AI LAB", 384, 216);
    ctx.font = "bold 53px sans-serif";
    ctx.fillText(text.toUpperCase(), 384, 316);
  }, 0.58);
}

// Layered views behind the mullions. Day and night use the same skyline.
function vista(ctx: CanvasRenderingContext2D, night: boolean, pane: number, city = false) {
  const sky = ctx.createLinearGradient(0, 0, 0, 350);
  sky.addColorStop(0, night ? "#101937" : city ? "#8b83cb" : "#70bbd1");
  sky.addColorStop(0.73, night ? "#435493" : city ? "#ffb26b" : "#fff5d1");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 768, 384);
  ctx.fillStyle = night ? "#f7f6ff" : "#fff1ac";
  if (pane === (city ? 1 : 5)) {
    ctx.beginPath();
    ctx.ellipse(530, 93, (night ? 29 : 52) * (city ? 2.26 : 4.1), night ? 29 : 52, 0, 0, tau);
    ctx.fill();
  }
  if (night) for (let i = 0; i < 82; i++) ctx.fillRect(i * 59 % 768, i * 37 % 204, 3, 3);
  if (city) {
    for (let layer = 0; layer < 2; layer++) {
      for (let i = 0; i < 15; i++) {
        const x = i * 55 - layer * 25;
        const y = 53 + ((i * 119 + layer * 21 + pane * 83) % 146) + layer * 115;
        ctx.fillStyle = ["#505276", "#282f4b"][layer];
        ctx.fillRect(x, y, 48, 384 - y);
        ctx.fillRect(x + 13, y - 12, 23, 18);
        if (i % 3 === 0) ctx.fillRect(x + 23, y - 41, 3, 41);
        for (let j = 0; j < 12; j++) for (let k = 0; k < 3; k++) {
          ctx.fillStyle = (j * k + i) % 4 === 1 ? "#ffd488" : night ? "#7394c2" : "#a49db9";
          ctx.fillRect(x + 6 + k * 14, y + 7 + j * 18, 8, 9);
        }
      }
    }
  } else {
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = (night ? ["#36496f", "#2a3c51", "#152d3a"] : ["#83ad99", "#548972", "#315f55"])[i];
      ctx.beginPath(); ctx.moveTo(0, 384);
      for (let x = 0; x <= 768; x += 12) ctx.lineTo(x, 198 + i * 58 + 38 * Math.sin(i * 3 + (x + 768 * pane) / 222) + 7 * Math.cos((x + 768 * pane) / 37));
      ctx.lineTo(768, 384); ctx.fill();
    }
  }
}

function plantTree(o: OfficeObjects, parent: THREE.Group, x: number, z: number, size: number, blossom = false) {
  const tree = o.group(parent, x, z);
  tree.scale.setScalar(size);
  o.cylinder(tree, 0, 0.76, 0, 0.09, 0.16, 1.64, "#684635");
  for (let i = 0; i < 5; i++) {
    const a = i * 2.4;
    const bush = o.sphere(tree, Math.cos(a) * 0.43, 1.65 + i * 0.21, Math.sin(a) * 0.42, 0.78,
      (blossom ? ["#c86058", "#ed8e73", "#f7af89"] : ["#2f7152", "#579443", "#93b947"])[i % 3]);
    bush.scale.set(1, 0.92, 1);
  }
}

function studio(o: OfficeObjects, room: THREE.Group, data: OfficeSceneData, w: number, d: number) {
  const rear = o.group(room, 0, -d / 2);
  const side = o.group(room, -w / 2, 0, Math.PI / 2);
  for (const [wall, length] of [[rear, w], [side, d]] as const) {
    o.box(wall, 0, 2, 0, length, 4, 0.18, "#994831");
    const bricks = o.texture(512, 256, ctx => {
      ctx.fillStyle = "#d38d67"; ctx.fillRect(0, 0, 512, 256);
      for (let y = 0; y < 8; y++) for (let i = -1; i < 8; i++) {
        ctx.fillStyle = ["#a65036", "#ba6041", "#b8583a", "#ca7051"][(i * i + 3 * y + i * y + 8) % 4];
        ctx.fillRect(i * 64 + (y % 2) * 32, y * 32, 61, 29);
      }
    });
    bricks.wrapS = bricks.wrapT = THREE.RepeatWrapping;
    bricks.repeat.set(length / 5.5, 1.5);
    o.mesh(wall, new THREE.PlaneGeometry(length, 4), new THREE.MeshStandardMaterial({ map: bricks }), 0, 2, 0.1);
    o.box(wall, 0, 3.99, 0, length + 0.3, 0.23, 0.45, "#533d35");
    o.box(wall, 0, 0.24, 0.14, length, 0.44, 0.11, "#583c32");
    o.box(wall, 0, 3.65, 0.23, length, 0.09, 0.1, "#d88946", 0.38, 0.44);
  }
  for (const x of [-5, -2, 1]) {
    const window = o.group(rear, x, 0.14);
    const arch = new THREE.Shape();
    arch.moveTo(-1.17, 0); arch.lineTo(-1.17, 1.46);
    arch.absarc(0, 1.46, 1.17, Math.PI, 0, true); arch.lineTo(1.17, 0);
    const frame = o.mesh(window, new THREE.ExtrudeGeometry(arch, { depth: 0.08, bevelEnabled: false }), o.material(iron), 0, 0.79, 0);
    const glass = o.mesh(window, new THREE.ShapeGeometry(arch), new THREE.MeshStandardMaterial({
      color: data.night ? "#304270" : "#bce1e5", emissive: data.night ? "#263961" : "#738d96"
    }), 0, 0.88, 0.1);
    frame.castShadow = false;
    glass.scale.set(0.88, 0.91, 1);
    o.box(window, 0, 2.06, 0.13, 0.065, 2.4, 0.06, iron);
    for (const y of [1.5, 2.2]) o.box(window, 0, y, 0.13, 2.13, 0.062, 0.07, iron);
    for (const sign of [-1, 1])
      o.box(window, 0.36 * sign, 2.57, 0.13, 0.052, 1.04, 0.07, iron).rotation.z = -sign * 0.77;
    o.box(window, 0, 0.74, 0.2, 2.58, 0.16, 0.62, ivory);
    o.plant(window, 0.63, 0.29, 0.5);
  }
  logo(o, rear, 4.62, 2.83, 3.65, "#144d48", "Sunset Works");
  for (let i = 0; i < 13; i++) {
    const x = 2.75 + i * 0.31;
    const color = i % 2 ? "#ec5b31" : ivory;
    o.box(rear, x, 1.96, 0.67, 0.31, 0.07, 1.2, color).rotation.x = 0.28;
    o.box(rear, x, 1.71, 1.23, 0.31, 0.23, 0.05, color);
  }
  o.box(rear, 4.6, 0.5, 0.65, 3.74, 0.96, 0.92, "#24756b");
  o.box(rear, 4.6, 1, 0.7, 3.94, 0.12, 1.08, "#c9874d");
  for (let i = 0; i < 6; i++) o.cylinder(rear, 3.16 + i * 0.46, 1.21, 0.61, 0.1, 0.12, 0.32,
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
  o.box(room, 5.76, 0.49, 1.46, 0.11, 0.91, 0.51, iron);
  o.sign(room, "OPEN", "COFFEE", 1.02, 0.92, 5.76, 0.99, 1.46, true);

  o.plant(rear, 6.38, 1.6, 1.45);
}

function loft(o: OfficeObjects, room: THREE.Group, data: OfficeSceneData, w: number, d: number) {
  const rear = o.group(room, 0, -d / 2);
  const side = o.group(room, -w / 2, 0, Math.PI / 2);
  const green = "#175455";
  o.box(side, 0, 1.9, 0, d, 3.8, 0.18, green);
  o.box(side, 0, 3.85, 0, d + 0.2, 0.2, 0.34, "#dda569");
  // The ridge and eight glass bays of the conservatory.
  o.box(rear, 0, 0.35, 0, w, 0.68, 0.24, green);
  const roof = new THREE.MeshStandardMaterial({ color: "#b0fff1", transparent: true, opacity: 0.26, depthWrite: false, side: THREE.DoubleSide });
  const span = w / 8;
  for (let i = 0; i < 8; i++) {
    const x = -w / 2 + (i + 0.5) * span;
    const rise = 1.65 * (1 - Math.abs(x) / (w / 2));
    art(o, rear, x, 2.22 + rise / 2, 0, span, 3.12 + rise, ctx => vista(ctx, data.night, i), 0.25);
    const pane = o.mesh(rear, new THREE.PlaneGeometry(span, 2.18), roof, x, 3.76 + rise, 1.1);
    pane.rotation.set(-Math.PI / 2, 0, 0);
    pane.rotateY(Math.sign(x) * 0.18);
    pane.castShadow = false;
    for (const z of [0, 2.18])
      o.box(rear, x, 3.8 + rise, z, span + 0.09, 0.14, 0.14, green).rotation.z = -Math.sign(x) * 0.18;
    o.box(rear, x, 2.21, 0.1, span, 0.055, 0.13, green);
  }
  for (let i = 0; i <= 8; i++) {
    const x = -w / 2 + i * span;
    const h = 3.8 + 1.65 * (1 - Math.abs(x) / (w / 2));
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
  for (const x of [-7.61, 7.86]) {
    o.cylinder(rear, x, 0.32, 1.24, 0.84, 0.66, 0.65, ivory);
    if (x > 0) plantTree(o, rear, x, 1.24, 1.16, true);
    else o.plant(rear, x, 1.24, 1.17);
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
    const span = (length - 6) / panes;
    for (let i = 0; i < panes; i++) {
      const x = start - (i + 0.5) * span;
      art(o, wall, x, 2.42, 0, span, 4.8, ctx => vista(ctx, data.night, wall === rear ? i : 4 + i, true), 0.52);
      for (const dx of [-span / 2, 0, span / 2])
        o.box(wall, x + dx, 2.4, 0.11, 0.11, 4.8, 0.14, navy);
    }
    o.box(wall, -start + 3, 2.4, 0, 6, 4.8, 0.26, navy);
    for (let i = 0; i < 17; i++)
      o.box(wall, -start + 0.25 + i * 0.34, 2.4, 0.16, 0.045, 4.7, 0.04, brass);
    for (const y of [0.21, 4.73]) {
      o.box(wall, 0, y, 0, length + 0.2, 0.42, 0.4, navy);
      o.box(wall, 0, y, 0.21, length + 0.2, 0.08, 0.05, brass).material = o.glow("#ffa550");
    }
    o.box(wall, 0, 1.23, 0.28, length, 0.088, 0.1, brass);
  }
  logo(o, side, -d / 2 + 3, 2.33, 4.8, navy, "Skyline");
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
  const teal = ["#116965","#435889","#944b37"][data.site?.wing ?? 0];
  for (const [wall, length] of [[rear, w], [side, d]] as const) {
    o.box(wall, 0, 1.7, 0, length, 3.4, 0.19, teal);
    const panes = Math.floor(length / 2);
    for (let i = 0; i < panes; i++) {
      const x = length * ((i + 0.5) / panes - 0.5);
      o.box(wall, x, 1.83, 0.12, 1.89, 2.64, 0.07, data.night ? "#285783" : "#8fc8ca");
      o.box(wall, x, 2.34, 0.19, 1.91, 0.071, 0.08, ivory);
    }
    o.box(wall, 0, 3.43, 0, length + 0.45, 0.32, 0.72, ivory);
  }
  for (const sign of [-1, 1]) {
    if (data.site?.level) continue;
    const lane = o.group(room, sign * (w / 2 + 1.37), 0);
    o.box(lane, 0, -0.32, 0, 2.36, 0.22, d + 1.13, "#c0b99f");
    for (let j = -3; j <= 3; j++) {
      plantTree(o, lane, sign * 0.19, 2.93 * j, 1 + 0.09 * (j % 3), j === 2);
      const lamp = o.cylinder(lane, -sign * 0.77, 0.52, 2.93 * j, 0.115, 0.115, 1.48, teal);
      o.sphere(lane, lamp.position.x, 1.31, lamp.position.z, 0.19, ivory).material = o.glow("#ffe59e");
    }
  }
  for (const sign of [-1,1]) {
    o.box(room, sign*(w/2-.1), 2.54, d/2-.1, .26,5.12,.26, teal);
    o.box(room, sign*(w/2-.1), 2.54,-d/2+.1, .26,5.12,.26, teal);
    o.box(rear,sign*w*.25,4.76,0,w/2,.78,.3,teal);
    for (let i=0; i<6; i++) o.box(rear,sign*(.75+1.5*i),4.65,.16,1.28,.08,.03,ivory).material=o.glow("#ffebad");
  }
  logo(o, rear, 0, 2.27, 4.2, teal, "Building " + "ABC"[data.site?.wing ?? 0]);
  if (data.site && data.site.id !== 5) return;
  const boulevard = d / 2 + 5;
  const spread = w + 6;
  o.box(room, 0, -.13, boulevard, spread * 2 + 9, .34, 3.4, "#cbb99b");
  for (const x of [-spread, 0, spread]) {
    o.box(room, x, -.14, d / 2 + 2, 2.62, .35, 4.2, "#cfbfac");
    for (const side of [-1, 1]) {
      for (let i=0; i<3; i++) {
        const offset = x + side*(4.8+i*3.1);
        plantTree(o, room, offset, boulevard + 5.85, 1.12+i*.08, i===1);
        o.box(room, offset, .01, boulevard + 5.85, 1.6, .44, 1.42, "#be8e60");
        const lamp = o.cylinder(room, offset, 1.04, boulevard - 2.3, .07, .105, 2.26, teal);
        o.sphere(room, offset, 2.26, lamp.position.z, .21, ivory).material = o.glow("#ffdf93");
      }
      for (const leg of [-.82,.82]) o.box(room,x+side*3.2+leg,.15, boulevard+2,.1,.58,.62,iron);
      o.box(room,x+side*3.2,.49, boulevard+2,2.08,.13,.61,"#b47748");
    }
  }
  for (let i = -29; i<=29; i++) o.box(room, i*.95, .044, boulevard, .024, .01, 3.4, "#aa9273");
  const fountain = o.group(room, 0, boulevard + 6.25);
  o.cylinder(fountain, 0, 0.28, 0, 1.71, 1.84, 0.53, ivory);
  o.cylinder(fountain, 0, 0.55, 0, 1.61, 1.61, 0.075, "#259abc");
  o.cylinder(fountain, 0, 1.12, 0, 0.27, 0.54, 1.17, teal);
  for (let j = 0; j < 3; j++) {
    const ring = o.mesh(fountain, new THREE.TorusGeometry(0.85, 0.105, 6, 30), o.material(brass), 0, 2.31, 0);
    ring.rotation.y = j * Math.PI / 3;
    ring.rotation.z = 0.6;
  }
  for (let i = 0; i < 10; i++) {
    const jet = o.group(fountain, 0, 0, i * tau / 10);
    const drop = o.sphere(jet, 0, 0, 0, 0.103, "#a2efff");
    o.animate(drop, t => {
      const phase = (t * 1.08 + i * 0.17) % 1;
      drop.position.set(0, 1.45 + 2.43 * phase - 3.3 * phase * phase, 0.34 + phase * 1.18);
    });
  }
  // The shuttle rounds the grounds on a continuous racetrack.
  const road = o.group(room, 0, 0);
  const extent = spread + w / 2 + 4;
  const front = boulevard + 9.4;
  const rearZ = -d / 2 - 7.53;
  const path = new THREE.CatmullRomCurve3([
    [-extent, front - 2], [-extent + 2, front], [0, front], [extent - 2, front], [extent, front - 2],
    [extent, 0], [extent, rearZ + 2], [extent - 2, rearZ], [0, rearZ], [-extent + 2, rearZ], [-extent, rearZ + 2], [-extent, 0],
  ].map(([x, z]) => new THREE.Vector3(x, -0.27, z)), true);
  const surface = new THREE.BufferGeometry();
  const strip: number[] = [];
  const faces: number[] = [];
  for (let i = 0; i <= 144; i++) {
    const p = path.getPointAt(i / 144), v = path.getTangentAt(i / 144);
    for (const sign of [-1, 1]) strip.push(p.x + v.z * sign * 1.05, p.y, p.z - v.x * sign * 1.05);
    const k = 2 * i;
    if (i < 144) faces.push(k, k + 1, k + 2, k + 2, k + 1, k + 3);
    if (i % 3 === 0) o.box(road, p.x, p.y + 0.01, p.z, 1.05, 0.015, 0.07, ivory).rotation.y = -Math.atan2(v.z, v.x);
  }
  surface.setAttribute("position", new THREE.Float32BufferAttribute(strip, 3));
  surface.setIndex(faces); surface.computeVertexNormals();
  const asphalt = new THREE.MeshStandardMaterial({ color: "#465b63", side: THREE.DoubleSide });
  o.mesh(road, surface, asphalt, 0, 0, 0);
  const shuttle = o.group(road, 0, 0);
  shuttle.name = "Campus shuttle";
  o.box(shuttle, 0, 0.77, 0, 3.82, 1.31, 1.46, ivory);
  o.box(shuttle, 0, 0.47, 0, 3.85, 0.31, 1.5, teal);
  o.box(shuttle, 0, 1.04, 0, 3.86, 0.68, 1.51, "#164159");
  for (const x of [-1.71, -0.87, 0, 0.87, 1.71]) o.box(shuttle, x, 1.04, 0, 0.085, 0.71, 1.55, ivory);
  for (const x of [-1.27, 1.27]) for (const sign of [-1, 1]) {
    o.cylinder(shuttle, x, 0.32, sign * 0.72, 0.32, 0.32, 0.21, iron).rotation.x = Math.PI / 2;
    o.cylinder(shuttle, x, 0.32, sign * 0.84, 0.16, 0.16, 0.04, "#abbec2").rotation.x = Math.PI / 2;
    if (x > 0) o.box(shuttle, 1.94, 0.51, sign * 0.46, 0.06, 0.21, 0.27, ivory).material = o.glow("#f6da8b");
  }
  o.animate(shuttle, t => {
    const u = (0.116 + t / 35) % 1;
    shuttle.position.copy(path.getPointAt(u));
    const tangent = path.getTangentAt(u);
    shuttle.rotation.y = -Math.atan2(tangent.z, tangent.x);
  });
}

// The original bay is still part of the house. Both rooms share one walkable
// floor with a wide opening through the partition for employee routines.
function house(o: OfficeObjects, room: THREE.Group, data: OfficeSceneData, w: number, d: number) {
  const rear = o.group(room, 0, -d / 2);
  const split = -w / 2 + 5.5;
  const center = (split + w / 2) / 2;
  const width = w / 2 - split;
  const cedar = "#93512d";
  o.box(rear, center, 1.85, 0, width, 3.7, .22, "#ffc990");
  o.box(rear, split-2.75, 3.23, 0, 5.5, 1, .2, cedar);
  o.box(room, -w/2, 1.83, 0, .2, 3.66, d, "#cbb494");
  o.box(rear, 0, 3.72, 0, w+.22, .21, .65, cedar);
  o.box(rear, center, .23, .13, width, .38, .13, ivory);
  o.box(room, split-2.75, .04, 0, 5.5, .01, d, "#938c7d");
  for (let i=0; i<7; i++)
    o.box(room, split-2.75, .047, -d/2+i*d/7, 5.48, .004, .024, "#635f53");
  for (const s of [-1,1]) {
    const section=(d-2.6)/2;
    const z=s*(1.3+section/2);
    o.box(room, split, .57, z, .19, 1.13, section, "#ebbd87");
    o.box(room, split, 1.16, z, .24, .1, section+.06, cedar);
    o.box(room, split, 1.69, s*1.32, .22, 3.38, .22, ivory);
    o.plant(room, split+.59, s*1.92, .87);
    const x=center+s*2.37;
    art(o,rear,x,2,.13,2.6,2.14,ctx=>vista(ctx,data.night,s+4),.41);
    for (const dx of [-1.31,0,1.31]) o.box(rear,x+dx,2,.18,.094,2.3,.15,ivory);
    for (const y of [.88,2.31,3.12]) o.box(rear,x,y,.18,2.74,.11,.24,ivory);
    for (const end of [-1,1]) for (let j=0;j<3;j++)
      o.cylinder(rear,x+end*(1.37-j*.1),1.92,.34,.094,.135,2.52,j%2 ? "#ad4b38" : "#d47550");
    o.box(rear,x,3.25,.3,3.31,.065,.07,cedar);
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
  for(const x of [center-1.76,center+1.76]){
    o.box(rear,x,.47,.47,1.79,.87,.67,cedar);
    o.box(rear,x,.92,.47,1.85,.075,.72,ivory);
    for(let i=0;i<6;i++){
      const h=.24+.065*(i%3);
      o.box(rear,x-.64+i*.22,1+h/2,.46,.18,h,.29,["#265552","#c6663f","#e9d39f"][i%3]);
    }
  }
  o.sign(rear,"404","THE GARAGE  /  R&D",2.16,.79,split-2.75,3.27,.14,true);
  o.sign(rear,"HOME","BUILD SOMETHING",1.53,1.02,center,2.1,.18);
  for (let j=0;j<3;j++) {
    const x=center+(j-1)*.78;
    o.box(rear,x,3.57,1.59,.08,.08,3.19,cedar);
    o.cylinder(rear,x,3.13,3.08,.023,.023,.94,iron);
    o.cylinder(rear,x,2.68,3.08,.13,.37,.36,j===1 ? "#ed9e31" : "#2d6a5b");
    o.sphere(rear,x,2.53,3.08,.13,ivory).material=o.glow("#fff8c7");
  }
  // A side garden and a paved drive show through the open sectional door.
  o.box(rear,split-2.75,-.035,-2.6,5.35,.08,5.2,"#bebca7");
  for (let i=0;i<14;i++) {
    const x=-w/2+.5+i;
    o.box(rear,x,.67,-5,.92,1.34,.17,cedar);
    if(i%2===0) plantTree(o,rear,x,-5.5,1.6);
  }
  o.box(rear,0,.83,-5,w,.16,.13,cedar);
}

function lift(o: OfficeObjects, wall: THREE.Group, x: number, floor: string) {
  o.box(wall,x,1.69,.22,2.38,3.38,.38,iron);
  for(const side of [-1,1]){
    o.box(wall,x+.49*side,1.41,.43,.953,2.79,.06,"#84989c",.35,.64);
    o.box(wall,x+.94*side,1.41,.48,.055,2.77,.04,brass);
  }
  o.sign(wall,floor,"",1.25,.45,x,3.08,.45,true);
  o.box(wall,x+1.35,1.28,.27,.23,.49,.1,iron);
  for (const y of [1.18,1.36])
    o.sphere(wall,x+1.35,y,.32,.048,ivory).material=o.glow("#ffc444");
}

function westWing(o: OfficeObjects, room: THREE.Group, data: OfficeSceneData, w: number, d: number) {
  const rear=o.group(room,0,-d/2);
  const side=o.group(room,-w/2,0,Math.PI/2);
  const teal="#1a5559";
  for (const [wall, length, n] of [[rear,w,5],[side,d,3]] as const) {
    o.box(wall,0,2,0,length,4,.23,teal);
    const span=(length-5.1)/n;
    for (let i=0;i<n;i++) {
      const x=length/2-span*(i+.5);
      art(o,wall,x,2.24,.13,span-.11,2.84,ctx=>vista(ctx,data.night,i,true),.51);
      for(const y of [.76,2.95,3.7])o.box(wall,x,y,.18,span,.085,.16,ivory);
      o.box(wall,x,3.57,.23,span-.15,.23,.22,"#bbb6ab");
    }
    o.box(wall,0,4,.03,length+.19,.2,.47,iron);
    o.box(wall,0,.16,.13,length,.22,.14,ivory);
  }
  lift(o,rear,-6.44,"05");
  o.sign(rear,"WEST","FLOOR 05",1.76,.99,-4.04,2.17,.17);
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
  // The other tenant's offices sit behind ribbed privacy glass along the cut.
  const east=o.group(room,w/2+.27,0,-Math.PI/2);
  o.box(east,0,.57,0,d,1.13,.13,teal);
  for(let i=0;i<6;i++){
    const x=d*((i+.5)/6-.5);
    o.box(east,x,1.54,0,d/6-.063,.81,.09,ivory).material=new THREE.MeshStandardMaterial({
      color:"#90d9d8",transparent:true,opacity:.35,depthWrite:false});
    o.box(east,x-d/12,1.42,0,.07,1.16,.11,iron);
  }
  for(let i=0;i<3;i++)o.plant(room,-2.6+i*.98,-d/2+.54,.83);
  o.box(room,0,-1.42,0,w-.24,2.62,d-.24,iron);
  for (let i=0;i<4;i++) {
    o.box(room,0,-.4-i*.57,0,w+.09,.1,d+.05,ivory);
    for(let j=0;j<15;j++)o.box(room,j-w/2+1,-.64-i*.57,d/2,.81,.34,.05,"#427894");
  }
}

function headquarters(o: OfficeObjects, room: THREE.Group, data: OfficeSceneData, w: number, d: number) {
  const rear=o.group(room,0,-d/2);
  const side=o.group(room,-w/2,0,Math.PI/2);
  const teal="#103b3c";
  for(const [wall,length] of [[rear,w],[side,d]] as const){
    o.box(wall,0,2.55,0,length,5.1,.25,teal);
    const pane=(length-9)/5;
    for(let i=0;i<5;i++){
      const x=length/2-(i+.5)*pane;
      art(o,wall,x,2.61,.14,pane-.13,4.51,ctx=>vista(ctx,data.night,i,true),.52);
      o.box(wall,x,3.8,.21,pane,.074,.08,brass);
      o.box(wall,x,2.61,.2,.085,4.51,.08,teal);
    }
    for(const y of [.29,4.98])o.box(wall,0,y,.23,length,.21,.38,brass);
    for(let i=0;i<24;i++)o.box(wall,-length/2+.17+i*.37,2.55,.19,.08,4.73,.13,"#226257");
  }
  logo(o,rear,-w/2+4.4,2.75,5.86,teal,"AI Lab Tower");
  logo(o,side,-d/2+4,2.83,5.86,teal,"Headquarters");
  for(const x of [-1,3,7]){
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
  if (!data.launches && !data.rounds && !data.wins) {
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
  // The lip and the running strip visually separate the walking route from the desks.
  o.box(room, 0, 0.062, d / 2 - 0.44, w - 0.32, 0.017, 0.69, theme.trim);
  o.box(room, 0, 0.086, d / 2 - 0.81, w - 0.32, 0.025, 0.045, ivory);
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
