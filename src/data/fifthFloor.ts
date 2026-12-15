import { widths } from "./floorPlan";

const width=widths.half;
const lobbyWidth=4.8;
export const fifthFloor={
  width,depth:width*.72,lobbyWidth,
  center:(width+lobbyWidth)/2,east:width+lobbyWidth,
  span:2*width+lobbyWidth,street:-15.6,
  doorway:width*.36-1
};

export function eastTenant(company:string){
  return company.trim().toLowerCase()==="nexus intelligence"?"Collective Labs":"Nexus Intelligence";
}
