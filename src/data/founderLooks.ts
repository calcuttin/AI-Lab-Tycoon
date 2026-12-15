import { staffPortraitIds, type StaffPortraitId } from "./staffPortraits";
import type { Features } from "./portraitFeatures";

export type ModelPortrait = number | StaffPortraitId;
type Style = NonNullable<Features["style"]>;
type Accessory = "cap" | "beanie" | "scarf" | "turban" | "phones";
type Look = [face: number, style: Style, hair: string, shirt: string, neckline: "open"|"knit"|"hood",
  glasses?: boolean, beard?: number, accessory?: Accessory];

// The staff-NN photos have different subjects and ordering from the two
// employee atlases. Each entry fits a base facial sculpt to that photo.
const looks: Look[] = [
  [10,"bob","251d1b","292832","knit"], [5,"tousled","211c19","536878","open",false,2],
  [18,"coils","3d261e","b17b2a","knit"], [33,"curls","251b18","172032","knit",true,1],
  [12,"waves","bfb4aa","474831","open"], [23,"bald","211917","a3452d","knit",false,3],
  [2,"up","211918","8fb1d3","open",true], [9,"tousled","93694a","643533","open",false,3],
  [37,"curls","291e1b","222533","open",true], [24,"curlyBob","281e19","673345","knit"],
  [21,"slick","c5bfb2","161e32","open",true,3], [3,"crop","201b19","9d4530","knit"],
  [12,"bob","605653","53678f","open",true], [17,"up","251e1d","4f4b3b","open",false,3],
  [14,"long","22191b","591629","knit"], [4,"part","a25838","405f65","knit"],
  [13,"slick","534e4b","575861","open"], [32,"curls","9c918d","65796c","open",true],
  [19,"part","201919","b57b35","knit",true], [12,"waves","6f6661","b64f38","open"],
  [1,"bald","744129","34473b","knit",false,3], [14,"curlyBob","271c18","303a56","knit"],
  [44,"part","766760","654332","open",false,1], [10,"part","211b1d","bc822f","open"],
  [31,"tousled","70665f","621d2a","open"], [32,"locs","211a1d","0d6676","open"],
  [9,"short","ad5530","292731","hood"], [12,"fringe","b9b2a6","192948","open",true],
  [17,"tousled","211a19","b37527","open",false,1], [14,"curlyBob","301f1a","bb7778","knit"],
  [3,"crop","1c1a1a","153e39","open"], [4,"part","ddd7cd","143783","open"],
  [19,"tousled","221a18","f0e4d6","knit"], [18,"coils","33221c","bd5135","open"],
  [44,"slick","776e69","172746","open",true,3], [8,"long","713324","87917b","knit"],
  [13,"part","494340","5a7090","open"], [12,"bob","ada49d","983e29","open"],
  [3,"crop","201b1b","328489","knit"], [14,"up","201b1d","89392a","open"],
  [21,"slick","dbd2bd","1a243e","knit",false,1], [43,"waves","6d3921","673b45","knit"],
  [33,"part","231a18","f6f1e2","open",true], [10,"part","201b1c","424434","open"],
  [44,"part","4c433f","445f88","open",false,3], [32,"loose","211a1b","d9a04f","open",true],
  [12,"tousled","bcb6b2","243932","open",true], [19,"part","201a1a","c9594f","knit"],
  [14,"crop","2e2827","344f70","knit"], [22,"waves","241b19","39656a","open"],
  [27,"curls","301e19","232321","hood"], [32,"coils","231b1c","b55023","hood"],
  [19,"part","181719","4b3b2d","open"], [22,"loose","1f1a19","222226","knit",false,0,"phones"],
  [33,"crop","181718","343334","knit",true], [31,"slick","564333","68635e","open",false,1],
  [14,"crop","32333d","34536d","open",false,0,"scarf"], [15,"loose","211917","19312e","open",false,2],
  [0,"waves","392118","16181c","hood"], [23,"bald","231e1e","bf512e","open",true,1],
  [8,"waves","58412f","d7c1a0","hood",false,0,"beanie"], [17,"short","1b1615","172645","knit",false,4,"cap"],
  [27,"tousled","473025","b67b30","open"], [12,"part","766c62","233249","open"],
  [5,"part","1f1918","44658c","open",false,1], [32,"locs","19161a","121e36","hood"],
  [16,"waves","4c3227","99806c","open",true], [7,"crop","1b1716","222429","hood"],
  [31,"tousled","605047","29292b","knit",false,1], [14,"part","241b19","e9d9c8","open"],
  [10,"bob","192538","19191c","hood"], [12,"up","443932","92847a","open"],
  [32,"up","21191a","e0c9ae","open"], [9,"tousled","b55d2d","131f37","hood"],
  [7,"crop","221e1d","182b48","open"], [5,"curls","231b19","bb4b2b","open",false,4],
  [4,"part","82634b","58769b","open"], [17,"slick","413b39","18191e","knit",false,4],
  [6,"coils","241917","202d4d","knit"], [14,"up","211919","22232a","open"],
  [27,"short","815639","24374d","hood",false,1,"cap"], [10,"fringe","291d1a","dbc3ab","open"],
  [25,"crop","45403d","20293a","open",false,2], [19,"up","201b1b","1e304d","open"],
  [4,"part","cbc0b6","493e36","open"], [15,"curls","221a18","18181b","knit"],
  [32,"crop","211a1b","db9328","knit"], [8,"waves","a5512f","433d3e","open"],
  [7,"part","211a1a","a4afbc","open",true], [14,"long","211b19","37597d","open"],
  [5,"tousled","211b1a","182641","hood",true,1], [8,"bob","55362a","212631","open"],
  [3,"crop","1b1718","162745","open",false,2], [16,"long","5b3729","a09795","open",true],
  [31,"slick","5c412e","99452a","open",false,2], [10,"bob","211918","383530","open"],
  [24,"curlyBob","1e1819","202026","open"], [17,"crop","211b1a","767476","knit",false,3,"turban"],
  [27,"curls","4a3023","a49887","hood",false,2], [32,"loose","20191b","1b3551","open"],
];

export function founderLook(id: StaffPortraitId) {
  const index = staffPortraitIds.indexOf(id);
  const [face, style, hair, shirt, neckline, glasses = false, beard = 0, accessory] = looks[index];
  return { face, style, hair: "#" + hair, shirt: "#" + shirt, neckline, glasses, beard, accessory };
}
