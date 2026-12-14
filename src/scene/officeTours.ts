import type { OfficeSizeId } from "../data/officeLayouts";

type Stop = {
  title: string;
  site?: number;
  look: [number, number, number];
  offset: [number, number, number];
};

export const officeTours: Record<Exclude<OfficeSizeId, "hacker_den">, Stop[]> = {
  house: [
    { title: "Garage annex", look: [-4, 1.1, -1.6], offset: [2, 3, 6] },
    { title: "Living room", look: [1, 1.1, 0], offset: [3, 4, 6] },
    { title: "Kitchen nook", look: [4, 1, -2], offset: [2, 3, 5] },
  ],
  small: [
    { title: "The print shop", look: [0.7, 2.1, -4], offset: [2, 3, 11] },
    { title: "Vinyl corner", look: [-6, 1.55, 2.65], offset: [6, 2.8, 2] },
    { title: "First desks", look: [-3, 0.92, -0.3], offset: [4, 4, 5] },
  ],
  half: [
    { title: "West wing", look: [-2, 2.1, -4.5], offset: [4, 3, 8] },
    { title: "Meeting suite", look: [1, 1, 1.4], offset: [4, 3, 5] },
    { title: "Lift lobby", look: [5.6, 1, 2.5], offset: [2, 4, 6] },
  ],
  medium: [
    { title: "Glasshouse", look: [0, 2.8, -5], offset: [3, 5, 12] },
    { title: "Koi pond", look: [-1.75, 0.54, -5], offset: [2, 5.5, 4] },
    { title: "Garden desks", look: [-5.3, 1, -1.7], offset: [6, 4, 5] },
  ],
  large: [
    { title: "World clocks", site:7, look: [-6, 2.75, -6], offset: [2, 2.8, 10] },
    { title: "Observation deck", site:9, look: [10.1, 1, -.4], offset: [5, 3.2, 5] },
    { title: "West studio", site:8, look: [-4, 1, -2], offset: [4, 5, 7] },
  ],
  building: [
    { title: "Tower lobby", site:1, look: [-4, 1, 2.5], offset: [5, 4, 7] },
    { title: "Private lifts", site:7, look: [0, 1.2, 7], offset: [3, 3, 11] },
    { title: "Rooftop club", site:12, look: [10.65, 1, -.2], offset: [4, 4, 8] },
  ],
  campus: [
    { title: "Building A", site:4, look: [0, 1, 1], offset: [5, 8, 16] },
    { title: "Fountain plaza", site:5, look: [0, 1, 17.7], offset: [3, 4, 9] },
    { title: "Building C", site:11, look: [-4, 1, -2], offset: [5, 5, 8] },
  ],
};
