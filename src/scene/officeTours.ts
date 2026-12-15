import { widths } from "../data/floorPlan";
import { fifthFloor } from "../data/fifthFloor";
import type { OfficeSizeId } from "../data/officeLayouts";

type Stop = {
  title: string;
  site?: number;
  hallway?: boolean;
  look: [number, number, number];
  offset: [number, number, number];
};

export const officeTours: Record<Exclude<OfficeSizeId, "hacker_den">, Stop[]> = {
  house: [
    { title: "Garage annex", look: [-6, 1.1, -3.3], offset: [2, 3, 6] },
    { title: "Living room", look: [1, 1.1, 0], offset: [3, 4, 6] },
    { title: "Kitchen nook", look: [6.84, 1, -4.32], offset: [-4, 3, 2] },
    { title: "Main hallway", hallway: true, look: [4.44,1.32,-2], offset: [0,.38,7.88] },
  ],
  small: [
    { title: "The print shop", look: [0.7, 2.1, -6.7], offset: [2, 3, 11] },
    { title: "Vinyl corner", look: [-9.8, 1.55, 2.65], offset: [6, 2.8, 2] },
    { title: "First desks", look: [-5.41, 0.92, -3.38], offset: [4, 4, 5] },
    { title: "Main hallway", hallway: true, look: [5.11,1.32,-2.3], offset: [0,.38,9.16] },
  ],
  half: [
    { title: "West wing", look: [0, .82, 0], offset: [3, 19, 26] },
    { title: "Meeting suite", look: [2.11, 1, -.58], offset: [4, 4, 1] },
    { title: "Shared lift lobby", look: [fifthFloor.center, 1.15, -1.1], offset: [.12, 5.9, 8.35] },
    { title: "East wing", look: [fifthFloor.east, .82, 0], offset: [3, 19, 26] },
    { title: "All of floor 5", look: [fifthFloor.center, -.35, 0], offset: [3, 40, 54] },
    { title: "Main hallway", hallway: true, look: [5.11,1.32,-2.3], offset: [0,.38,9.16] },
  ],
  medium: [
    { title: "Glasshouse", look: [0, 2.8, -7.8], offset: [3, 5, 12] },
    { title: "Koi pond", look: [-1.75, 0.54, -widths.medium*.36+1.44], offset: [2, 5.5, 4] },
    { title: "Garden desks", look: [-6.65, 1, -.04], offset: [6, 4, 5] },
    { title: "Main hallway", hallway: true, look: [6.58,1.32,-2.35], offset: [0,.38,10.78] },
  ],
  large: [
    { title: "World clocks", site:7, look: [-6, 2.75, -widths.large*.36+.5], offset: [2, 2.8, 10] },
    { title: "Observation deck", site:9, look: [10.1, 1, -.4], offset: [5, 3.2, 5] },
    { title: "West studio", site:8, look: [-4, 1, -2], offset: [4, 5, 7] },
    { title: "Main hallway", hallway: true, look: [-3,1.32,.035], offset: [widths.large/2+2.45,.38,0] },
  ],
  building: [
    { title: "Tower lobby", site:1, look: [-4, 1, 2.5], offset: [5, 4, 7] },
    { title: "Private lifts", site:7, look: [0, 1.2, widths.building*.36+1.14], offset: [3, 3, 11] },
    { title: "Rooftop club", site:12, look: [10.65, 1, -.2], offset: [4, 4, 8] },
    { title: "Main hallway", hallway: true, look: [-3,1.32,.035], offset: [widths.building/2+2.45,.38,0] },
  ],
  campus: [
    { title: "Building A", site:4, look: [0, 1, 1], offset: [5, 8, 16] },
    { title: "Fountain plaza", site:5, look: [0, 1, widths.campus*.36+11.25], offset: [3, 4, 9] },
    { title: "Building C", site:11, look: [-4, 1, -2], offset: [5, 5, 8] },
    { title: "Main hallway", hallway: true, look: [-3,1.32,.035], offset: [widths.campus/2+2.45,.38,0] },
  ],
};
