// Keep a person's likeness independent of roster order, role and promotions.
export function identitySeed(id: string) {
  let seed = 0;
  for (const char of id) seed = (Math.imul(seed, 31) + char.charCodeAt(0)) >>> 0;
  return seed;
}

export function appearance(id: string) {
  const seed = identitySeed(id);
  return {
    skin: ["#f3bc87", "#ad694c", "#eaa475", "#854932", "#f4cfaa"][seed % 5],
    hair: ["#322d36", "#743e30", "#e7a33d", "#272a32"][(seed >> 4) & 3],
    shirt: ["#e58a54", "#569491", "#a490d7", "#a1ba61"][(seed >> 7) & 3],
    cut: (seed >> 10) & 3,
    glasses: (seed & 4096) !== 0,
  };
}

// Row-major, matching the two 5×5 sheets. 0 long, 1 swept, 2 curls,
// 3 close crop, 4 tied back, 5 shaved. Each tile keeps its palette in 3D.
type Look = [number, number, string, number, ("glasses" | "beard" | "both")?];
const looks: Look[] = [
  [1,0,"466c78",0],[0,1,"855235",2,"beard"],[1,0,"792f43",4,"glasses"],[3,0,"655e40",3,"beard"],[0,2,"9d4928",0],
  [2,0,"4c4c55",2,"both"],[1,1,"be791e",2],[1,0,"505538",1],[0,1,"556043",0],[0,1,"385071",2,"both"],
  [1,0,"9e4228",0],[3,0,"793849",0,"beard"],[0,3,"486781",4],[1,3,"a47641",1,"glasses"],[2,0,"dbc6ae",0],
  [0,1,"71673e",2],[1,1,"465473",0,"glasses"],[1,0,"a84328",2,"beard"],[3,0,"66633d",2],[1,0,"793142",1],
  [1,0,"335345",0],[0,3,"343c4c",1,"beard"],[1,0,"b77728",4],[3,0,"476a88",5,"both"],[0,0,"74333e",0],
  [3,3,"303953",3,"beard"],[1,0,"e8d9c5",0],[0,1,"a74830",2,"beard"],[2,0,"a783ad",4],[1,0,"364b43",1,"glasses"],
  [1,1,"ae5941",0],[0,3,"333c55",2,"both"],[3,0,"f3e7d7",0],[1,0,"60553d",2,"beard"],[0,2,"977292",4,"glasses"],
  [1,0,"265041",0],[3,0,"a4472a",3,"beard"],[0,1,"323a54",2],[0,1,"e6dacd",2,"beard"],[1,0,"794554",4],
  [2,0,"69374c",2,"both"],[1,0,"ebdac9",0],[1,0,"34374b",3],[2,1,"a44c32",2],[0,3,"655d49",1,"beard"],
  [1,0,"4f5d41",1],[0,1,"343d59",0],[3,0,"e4d4be",5,"both"],[1,0,"245755",0],[1,3,"aa5035",0],
];

export function staffAppearance(id: string, portrait?: number) {
  const look = portrait !== undefined && looks[portrait];
  if (!look) return { ...appearance(id), beard: false };
  const [tone, color, top, style, detail] = look;
  return { skin: ["#f5c6aa","#dfa077","#b67751","#874e35"][tone],
    hair: ["#282128","#613d30","#d09a61","#86817d"][color],
    shirt: "#" + top, cut: style, glasses: detail === "glasses" || detail === "both",
    beard: detail === "beard" || detail === "both" };
}

export function choosePortrait(id: string, team: { portrait?: number }[]) {
  const used = new Set(team.map(e => e.portrait));
  const start = identitySeed(id) % looks.length;
  for (let i = 0; i < looks.length; i++) {
    const index = (start + i) % looks.length;
    if (!used.has(index)) return index;
  }
  return start;
}
