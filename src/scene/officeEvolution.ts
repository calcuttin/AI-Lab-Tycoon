import { furnishingBay } from "../data/floorPlan";
import type { OfficeSizeId, UpgradeSlot } from "../data/officeLayouts";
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
    // Leave a reveal under the tower portrait frame, even after a launch.
    const height=size==="building"?1.04:1.38;
    assets.box(shelf, 0, 1.31+height/2, 0, 3.2, height, 0.08, "#26344b");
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

// Leave room to grow. Lease staging is small enough to read as unpacking,
// with the actual appliances, chairs and fixtures arriving on purchase.
export function stageVacantArea(o:OfficeObjects, zone:Group, slot:UpgradeSlot, size:OfficeSizeId) {
  if(slot.type==="workstation") return;
  const {spanX,spanZ,turn} = furnishingBay(size,slot);
  const w=turn && turn%2 ? spanZ : spanX, d=turn && turn%2 ? spanX : spanZ;
  const facing = o.group(zone,0,0,-(turn??0)*Math.PI/2);
  const prop=o.group(facing,-w*.15,-d*.15);
  prop.position.y=.04;
  prop.scale.setScalar(Math.min(1,w/2.2,d/1.85));
  o.contact(prop,0,0,1.45,1.12);
  if(slot.type==="utility" || slot.type==="infrastructure") {
    for(let i=0;i<(slot.type==="utility"?2:1);i++) {
      const carton=o.group(prop,0,0,i*.11);
      const y=.28+.56*i;
      o.box(carton,0,y,0,.78,.55,.61,"#b3834d");
      o.box(carton,0,y+.28,0,.1,.012,.62,"#e3c092");
      o.box(carton,.16,y,.31,.25,.13,.012,"#f2e8cd");
    }
  } else if(slot.type==="amenity") {
    // A little wheeled tea cart.
    for(const x of [-.41,.41]) for(const z of [-.21,.21]) {
      o.cylinder(prop,x,.059,z,.06,.06,.05,"#343e44").rotation.z=Math.PI/2;
      o.box(prop,x,.47,z,.035,.74,.035,"#39464b");
    }
    for(const y of [.19,.78]) o.box(prop,0,y,0,.91,.056,.51,"#b47b4b");
    o.mug(prop,-.23,.81,0);
    o.cylinder(prop,.2,.96,0,.069,.102,.3,"#83948b");
  } else o.plant(prop,0,0,.87);
}
