import type { TravelSnapshot } from "../scene/routines";
import { identitySeed } from "../data/employeeIdentity";

export type OfficeCheckpoint = {
  layout:number;
  travel:TravelSnapshot;
  following:string|null;
  deskTime:number;
};

// The renderer owns the simulation. Sample it only on save or teardown, never
// on every animation frame. Each company, including a prestige run, owns one.
export function travelSession(saved?:{version:number;checkpoint:OfficeCheckpoint;checksum:number}){
  let last=saved?.version===1 && saved.checkpoint &&
    identitySeed(JSON.stringify(saved.checkpoint))===saved.checksum ? saved.checkpoint : undefined;
  let live:(()=>OfficeCheckpoint|undefined)|undefined;
  const read=()=>live?.() ?? last;
  // Keep this an action so hot-state cloning cannot strip the sampler's
  // methods and restore a plain empty object in its place.
  return Object.assign(read,{
    save(){
      const checkpoint=read();
      return checkpoint && {version:1,checkpoint,checksum:identitySeed(JSON.stringify(checkpoint))};
    },
    attach(sample:()=>OfficeCheckpoint|undefined){
      live=sample;
      return ()=>{
        if(live!==sample)return;
        last=read();
        live=undefined;
      };
    }
  });
}
