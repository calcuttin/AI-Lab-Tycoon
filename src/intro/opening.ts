// Edit points in seconds on the 24 fps Blender master.
export const openingDuration = 24;
export const chapters = [
  { name: "Earth", start: 0 },
  // Land on the locator pulse and the first clear frame after the cloud bank.
  { name: "the Bay Area", start: 3.875 },
  { name: "the freeway", start: 6.5 },
  { name: "the campus", start: 8.5 },
  { name: "the funding round", start: 11 },
  { name: "the IPO", start: 13.5 },
  { name: "the title", start: 16.5 },
  { name: "your garage", start: 20 },
];

export const foundingDuration = 8;
export const foundingChapters = [
  { name: "downtown", start: 0 },
  { name: "the neighborhood", start: 2.5 },
  { name: "the garage door", start: 5 },
  { name: "day one", start: 6.75 },
];

export function chapterProgress(index: number, time: number, list = chapters, duration = openingDuration) {
  const start = list[index].start;
  const end = list[index + 1]?.start ?? duration;
  return Math.max(0, Math.min(1, (time - start) / (end - start)));
}
