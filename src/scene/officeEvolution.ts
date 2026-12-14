import type { UpgradeSlot } from "../data/officeLayouts";
import type { Group } from "three";
import { buildArchitecture } from "./architecture";
import type { OfficeSceneData } from "./createOfficeScene";
import type { OfficeObjects } from "./officeObjects";

export function buildOfficeDetails(assets: OfficeObjects, room: Group, width: number, depth: number, data: OfficeSceneData) {
  const { size, launches, wins, rounds } = data;
  const left = -width / 2;
  buildArchitecture(assets, room, data, width, depth);

  // Each trophy records a different achievement. Keep clear of the whiteboard.
  if (launches || wins || rounds) {
    const shelf = assets.group(room, left + (size === "hacker_den" ? 0.26 : 0.38), -0.65, Math.PI / 2);
    assets.box(shelf, 0, 1.32, 0.24, 3.2, 0.12, 0.56, "#593c36");
    assets.box(shelf, 0, 2, 0, 3.2, 1.38, 0.08, "#26344b");
    const awards = [launches, wins, rounds];
    awards.forEach((value, i) => {
      if (!value) return;
      const x = i - 1;
      const metal = ["#ed975f", "#ffcf46", "#a5eaf6"][i];
      assets.box(shelf, x, 1.48, 0.29, 0.54, 0.2, 0.4, "#141d28");
      assets.cylinder(shelf, x, 1.74, 0.29, 0.06, 0.15, 0.32, metal);
      assets.cylinder(shelf, x, 2.04, 0.29, 0.32, 0.11, 0.38, metal);
      for (const side of [-1, 1]) {
        assets.box(shelf, x + side * 0.29, 2.05, 0.29, 0.12, 0.25, 0.08, metal).rotation.z = -side * 0.52;
      }
      assets.sign(shelf, String(value), ["SHIPPED", "WINS", "DEALS"][i], 0.8, 0.4, x, 1.11, 0.05, true);
    });
  }
}

// Staging belongs to the lease. Installed equipment replaces it and supplies the bonuses.
export function stageVacantArea(assets: OfficeObjects, zone: Group, slot: UpgradeSlot, width: number, depth: number) {
  const prop = assets.group(zone, 0, 0);
  const spanX = (slot.width / 100) * (width - 1.4);
  const spanZ = (slot.height / 100) * (depth - 1.4);
  const tall = spanZ > spanX;
  if (tall) prop.rotation.y = -Math.PI / 2;
  prop.scale.setScalar(Math.min(1.35, Math.max(spanX, spanZ) / 3.5, Math.min(spanX, spanZ) / 2.15));
  const colors = { amenity: "#427879", wellness: "#709568", infrastructure: "#57718a", executive: "#9e6b52" };
  if (slot.type === "workstation") return;
  if (slot.type === "utility") {
    // Stacked moving cartons disappear when the player installs shelving.
    for (let i=0; i<3; i++) {
      const x=i===1 ? .45 : -.47;
      const y=.33+(i===2 ? .59 : 0);
      assets.box(prop,x,y,-.44,.86,.57,.76,"#b3834d");
      assets.box(prop,x,y+.29,-.44,.12,.017,.76,"#e3c092");
      assets.box(prop,x+.13,y,-.055,.31,.15,.01,"#f2e8cd");
    }
    return { x: tall ? -.42 : 0, z: tall ? 0 : .42 };
  }
  assets.box(prop, 0, 0.049, 0, 3.26, 0.017, 2.03, colors[slot.type]);
  for (const side of [-1, 1])
    assets.box(prop, 1.5 * side, 0.06, 0, 0.047, 0.009, 1.95, "#f3d398");
  if (slot.type === "amenity") {
    if (["lounge", "game_room", "recreation"].includes(slot.id)) {
      assets.sofa(prop, 0, -0.51, "#c96849");
      assets.plant(prop, 1.28, -0.56, 0.86);
    } else {
      // A small breakfast bar with wooden stools.
      assets.box(prop, 0, 0.5, -0.62, 2.7, 0.94, 0.6, "#ad7f50");
      assets.box(prop, 0, 1, -0.62, 2.95, 0.09, 0.77, "#e9d5b9");
      const fruit = ["#ee9821", "#9db445", "#da5d38"];
      assets.cylinder(prop, 0, 1.12, -0.64, 0.3, 0.17, 0.17, "#235458");
      fruit.forEach((c, i) => assets.sphere(prop, 0.14 * (i - 1), 1.24, -0.6 - (i % 2) * 0.14, 0.12, c));
      for (const x of [-0.92, 0.92]) {
        assets.cylinder(prop, x, 0.35, 0.07, 0.055, 0.14, 0.67, "#343e44");
        assets.cylinder(prop, x, 0.7, 0.07, 0.26, 0.26, 0.11, "#e59950");
        assets.mug(prop, x, 1.04, -0.54);
      }
    }
  } else if (slot.type === "executive") {
    assets.box(prop, 0, 0.51, -0.5, 2.57, 0.91, 0.77, "#653e33");
    assets.box(prop, 0, 0.99, -0.5, 2.72, 0.1, 0.87, "#ffdb97");
    for (let i = -5; i <= 5; i++)
      assets.box(prop, i * 0.23, 0.52, -0.1, 0.13, 0.78, 0.045, "#b17b4f");
    assets.sign(prop, "AI LAB", "WELCOME", 1.23, 0.61, 0, 0.53, -0.052, true);
    assets.box(prop, -0.51, 1.18, -0.59, 0.09, 0.31, 0.07, "#344852");
    assets.box(prop, -0.51, 1.48, -0.59, 0.87, 0.52, 0.065, "#344852");
    assets.sphere(prop, 0.74, 1.14, -0.47, 0.16, "#edb645");
    assets.cylinder(prop, 0.74, 1.055, -0.47, 0.21, 0.21, 0.05, "#374844");
  } else if (slot.type === "wellness") {
    for (const x of [-0.93, 0.93]) {
      assets.box(prop, x, 0.077, 0.41, 0.72, 0.038, 1.03, "#ecc990");
      assets.cylinder(prop, x, 0.19, 0.18, 0.34, 0.36, 0.21, "#e17561");
    }
    assets.box(prop, 0, 0.29, -0.56, 2.96, 0.48, 0.7, "#926949");
    for (let i = -2; i <= 2; i++) {
      assets.sphere(prop, i * 0.56, 0.8, -0.56, 0.37, i % 2 ? "#478557" : "#849f44").scale.y = i % 2 ? 1.7 : 1.2;
    }
  } else if (["server", "data_center", "main_data"].includes(slot.id)) {
    // Packed gear and an unconnected patch panel.
    assets.storage(prop, -0.72, -0.55);
    assets.box(prop, 0.69, 0.92, -0.56, 1.22, 1.72, 0.68, "#2f4558");
    for (let i = 0; i < 5; i++) {
      assets.box(prop, 0.69, 0.28 + i * 0.31, -0.21, 1.07, 0.24, 0.05, "#536177");
      for (let j = 0; j < 6; j++)
        assets.box(prop, 0.28 + j * 0.16, 0.28 + i * 0.31, -0.18, 0.096, 0.092, 0.028, "#121e30");
    }
  } else if (["board_room", "auditorium", "conf_room"].includes(slot.id)) {
    assets.box(prop, 0, 0.27, -0.71, 2.9, 0.45, 0.49, "#7f5141");
    assets.box(prop, 0, 1.26, -0.78, 2.76, 1.47, 0.14, "#17263c");
    assets.box(prop, 0, 1.26, -0.69, 2.61, 1.32, 0.03, "#244366");
    for (let i = 0; i < 8; i++)
      assets.box(prop, -1.01 + i * 0.28, 1.18 + Math.sin(i * 1.8) * 0.12 + i * 0.049, -0.65,
        0.21, 0.36 + i * 0.076, 0.03, i % 2 ? "#fdb745" : "#67d1b3");
    for (const x of [-0.96, 0.96]) {
      const seat = assets.chair(prop, x, 0.41, "#cf8568");
      seat.rotation.y = x * 0.43;
    }
  } else {
    const board = assets.group(prop, 0, -0.77);
    for (const x of [-0.91, 0.91])
      assets.box(board, x, 0.51, 0, 0.065, 1, 0.08, "#384945");
    assets.box(board, 0, 1.26, 0, 2.2, 1.12, 0.09, "#f6eedd");
    for (let i = 0; i < 4; i++)
      assets.box(board, i * 0.4 - 0.64, 1.07 + i * 0.064, 0.06, 0.22, 0.21 + i * 0.14, 0.02, "#3a8370");
    assets.plant(prop, -1.24, -0.48, 0.85);
  }
  // Raise the empty-area marker above the rug, in front of the props.
  return { x: tall ? -0.52 : 0, z: tall ? 0 : 0.52 };
}
