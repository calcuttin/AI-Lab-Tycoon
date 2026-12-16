import { identitySeed } from "./employeeIdentity";

// Art direction follows the two sheets in reading order. Width and height are
// percentages of the neutral sculpt. Other offsets are in model millimetres.
type Profile = [
  complexion: string, hair: string, style: Hair, shape: Shape,
  eyeSpacing: number, eyeWidth: number, aperture: number, outerLift: number,
  browHeight: number, browArch: number, browWeight: number,
  noseWidth: number, noseLength: number, noseDepth: number,
  lipWidth: number, fullness: number, smile: number, tilt: number,
  beard: number, ageLines: number,
];
type Hair = "waves" | "part" | "up" | "crop" | "bob" | "curls" | "coils" | "tousled" |
  "fringe" | "locs" | "loose" | "bald" | "slick" | "long" | "short" | "curlyBob";
type Shape = keyof typeof contours;
// Temple, cheekbone, jaw, chin and lower-face length.
const contours = {
  oval: [1,1,.97,.96,1], heart: [1.05,1.01,.88,.79,.95],
  round: [1.03,1.09,1.07,.98,.88], long: [.95,.94,.95,.97,1.12],
  square: [1.02,1.03,1.12,1.19,.98], angular: [.98,1.03,.91,.94,1.06],
  broad: [1.06,1.09,1.11,1.08,1.06], narrow: [.92,.95,.89,.86,1.05],
  diamond: [.94,1.06,.9,.8,.98], tapered: [1,.99,.93,.89,1.1],
};
const portraits: Profile[] = [
  ["d59470","271d1b","waves","oval", 1,104,94,2, 0,3,110, 98,1,1, 108,119,3,1, 0,1],
  ["d69a76","493024","tousled","square", -2,92,81,1, -2,1,142, 112,3,5, 103,81,2,2, 2,1],
  ["e3ab86","2a211f","up","tapered", 2,96,70,3, 1,0,85, 89,2,-2, 89,95,2,-1, 0,0],
  ["884c34","211b1c","crop","broad", 1,96,90,-1, -1,3,131, 130,-1,0, 115,126,5,-1, 3,0],
  ["f3be9a","c38950","bob","angular", 0,103,85,-2, 3,5,75, 83,4,3, 95,106,2,2, 0,2],
  ["ae704c","241c19","curls","square", 1,93,86,1, -2,1,148, 119,1,3, 95,105,1,1, 3,1],
  ["be7c56","37251d","coils","heart", 2,104,85,3, 2,5,116, 106,-3,0, 123,104,6,2, 0,0],
  ["d29971","231e1d","part","square", -1,107,64,3, -2,0,107, 95,0,-1, 101,83,1,-2, 0,0],
  ["da9672","603c2c","waves","long", 0,102,98,1, 2,4,95, 89,4,5, 112,122,3,-1, 0,2],
  ["dc9d77","814a2b","tousled","long", 2,89,83,-1, -1,2,123, 109,6,5, 91,81,1,-2, 3,1],
  ["e2a17a","241d20","fringe","diamond", 3,110,78,4, 0,1,88, 93,-3,-2, 96,111,0,2, 0,0],
  ["8d5037","251a1c","locs","oval", -1,113,87,0, -2,2,128, 129,-1,-2, 111,133,4,2, 3,0],
  ["df9b75","96877b","loose","angular", 1,97,81,2, 1,6,128, 103,3,2, 101,93,3,-2, 0,3],
  ["bd7952","564940","slick","square", -2,93,66,1, 0,0,97, 121,3,2, 102,72,1,0, 1,3],
  ["ae6742","30211e","waves","heart", 2,108,103,4, 2,5,125, 94,0,1, 98,131,2,3, 0,0],
  ["dc9b75","583726","curls","angular", 2,99,80,-2, -1,0,135, 102,6,4, 102,102,2,-2, 1,1],
  ["d09a73","533329","long","oval", 1,101,73,2, 2,2,91, 97,0,0, 104,109,3,2, 0,1],
  ["be7c59","2e231e","curls","broad", -1,92,80,0, -3,2,156, 120,2,4, 97,94,2,1, 4,2],
  ["965439","30211d","coils","round", 1,108,104,4, 4,5,108, 116,-2,0, 121,124,6,2, 0,0],
  ["d89468","211c1a","tousled","narrow", 0,111,64,2, -1,-1,117, 98,3,0, 96,100,0,-1, 0,0],
  ["d48d6a","281e1d","long","diamond", 0,101,78,4, 2,4,103, 108,2,1, 112,133,3,1, 0,1],
  ["cc8865","a59a8d","tousled","broad", 1,95,76,-2, 0,1,116, 128,4,6, 116,93,4,1, 4,3],
  ["ce8359","36251d","loose","round", 0,111,88,1, 2,6,118, 109,-2,1, 105,129,3,-3, 0,1],
  ["80442e","231e1b","bald","square", 2,91,84,1, -1,2,125, 131,1,-2, 120,139,5,0, 2,2],
  ["edb398","3b2524","bob","heart", -1,112,109,1, 1,5,139, 85,1,4, 109,118,3,-1, 0,0],
  ["854b35","7e7772","crop","long", 2,97,71,-2, -1,2,125, 134,4,1, 104,127,3,1, 3,3],
  ["e2aa8c","261d1c","long","tapered", -1,103,70,3, 1,2,80, 93,1,-2, 109,113,3,-2, 0,0],
  ["e7a987","55311d","tousled","angular", 1,100,91,1, 2,1,127, 98,2,5, 97,110,2,2, 1,0],
  ["a76547","271b1e","loose","diamond", 2,109,114,2, 2,5,143, 112,1,2, 101,123,3,3, 0,0],
  ["d79c75","252025","tousled","long", 0,101,65,2, -1,0,94, 99,5,-1, 97,76,1,1, 0,2],
  ["d49270","714530","bob","round", -1,103,89,1, 3,6,119, 96,-1,2, 107,115,4,2, 0,2],
  ["d09470","77665a","tousled","square", 1,87,85,-2, -3,1,128, 112,3,5, 100,83,1,1, 3,3],
  ["80472e","221c1b","locs","tapered", 3,107,98,3, 1,4,97, 123,0,-1, 114,143,2,-1, 0,0],
  ["c88965","211c19","tousled","narrow", -1,97,80,2, -2,2,123, 102,2,3, 100,112,3,2, 2,0],
  ["efb996","c29156","up","round", 2,94,96,0, 3,4,76, 89,-2,1, 98,93,3,1, 0,0],
  ["dfa582","362b27","waves","angular", 0,103,75,1, 2,1,91, 107,1,1, 107,120,2,2, 0,2],
  ["8f5336","251d1b","crop","diamond", 2,110,87,2, 0,3,138, 132,-2,0, 124,133,7,-2, 3,0],
  ["d69a78","4c3024","curlyBob","heart", 1,112,107,2, 1,6,114, 100,-1,3, 101,128,3,3, 0,1],
  ["d28b6a","543527","tousled","broad", 0,95,83,-1, -2,2,132, 108,1,4, 107,86,2,1, 3,2],
  ["e3a981","301f1b","up","round", 0,107,67,4, 2,2,92, 98,-3,-1, 100,115,4,2, 0,0],
  ["b07351","261e1d","curls","oval", -2,105,86,1, 0,3,141, 124,1,5, 110,108,4,1, 3,1],
  ["dba17e","37201b","waves","oval", 1,104,68,3, 2,0,85, 91,0,-1, 114,100,6,2, 0,0],
  ["bf805a","211d1b","short","square", 2,105,71,1, -3,0,122, 113,1,0, 97,112,0,1, 0,0],
  ["b6714b","704028","curlyBob","oval", 0,105,91,3, 3,6,115, 106,-1,2, 117,135,3,2, 0,1],
  ["c7835e","8c7a69","slick","angular", -2,97,82,-2, -1,2,118, 112,5,5, 106,92,2,0, 1,3],
  ["df9c74","271c1a","part","round", 0,112,71,2, 0,2,128, 106,0,0, 120,104,6,-1, 0,0],
  ["d59574","553324","long","long", 1,107,91,-2, 1,4,126, 96,4,4, 104,122,2,1, 0,2],
  ["8d523b","211c1c","bald","tapered", 1,95,88,-1, -2,3,111, 119,4,2, 106,134,1,-2, 4,1],
  ["bf7753","2e2122","bob","diamond", 1,112,97,3, 1,6,132, 100,1,2, 108,140,3,1, 0,0],
  ["d19777","948884","waves","heart", 2,106,74,3, 3,2,106, 99,2,0, 99,110,3,2, 0,3],
];

// Sweep direction, fall below the ears and width of the lower layers.
// Positive sweep tucks the left side behind the ear.
const layers: Record<number, [number,number,number]> = {
  0: [-.65,1.04,1.06], 4: [-.87,.95,1.03], 8: [-.45,1.10,1.10],
  10: [-.17,1.08,.97], 11: [1,.65,.96], 14: [-.91,.79,1.12],
  16: [-.9,1.12,1.04], 18: [0,.62,1], 20: [-1,.95,1.09], 24: [.5,1.17,1.1],
  26: [.1,.93,1.04], 30: [.2,1.04,1.17], 32: [.62,1.1,1.03],
  35: [-.75,.85,1.07], 37: [.34,.83,1.12], 41: [.05,1,1.03],
  46: [-.86,1.18,1.12], 48: [.08,1.28,1.08], 49: [-.74,.72,1.09],
};

export function portraitFeatures(id: string, tile?: number) {
  const seed = identitySeed(id + "/face");
  const fit = tile === undefined ? undefined : portraits[tile];
  // Older saves have procedural SVG portraits. Preserve their colors and
  // accessories, with stable bone structure derived from the employee ID.
  const [skin, hair, style, shape, spacing, eyes, aperture, lift, browHeight, arch, brow,
    nose, length, depth, lips, fullness, smile, tilt, beard, age] = fit ?? portraits[seed % portraits.length];
  const [temple, cheek, jaw, chin, lower] = contours[shape];
  const [sweep, fall, volume] = layers[tile ?? -1] ?? [0,1,1];
  return {
    sweep, fall, volume, mouthDrop:0, chinDrop:0, contour:[] as number[],
    eyeFit:{width:0,opening:0,lift:0,arch:[1.8,1.8],flare:[.16,.16]}, bangs: tile === 39 || tile === 22,
    skin: fit && "#"+skin, hair: fit && "#"+hair, style: fit && style,
    temple, cheek, jaw, chin, lower, spacing, eyes: eyes/100, aperture: aperture/100,
    lift, browHeight, arch, brow: brow/100, nose: nose/100, length, depth,
    lips: lips/100, fullness: fullness/100, smile, tilt, beard: fit ? beard : 0, age: fit ? age : 0,
    square: [5,9,13,23,31,40].includes(tile ?? -1),
    freckles: [4,8,24,27,34,37,38,46].includes(tile ?? -1),
  };
}

export type Features = ReturnType<typeof portraitFeatures>;
