import { create } from "zustand";

// A camera preference shared between the studio, previews and live office.
// Keep it independent of the company's save and undo history.
const key="vibe-dev-tycoon.opaqueWalls";
export const useOfficeWalls=create<{opaque:boolean; toggle:()=>void}>(set=>{
  let opaque=false;
  try{opaque=localStorage.getItem(key)==="true";}catch{/* Storage can be disabled. */}
  return {opaque,toggle:()=>set(state=>{
    const next=!state.opaque;
    try{localStorage.setItem(key,String(next));}catch{/* Still work for this session. */}
    return {opaque:next};
  })};
});
