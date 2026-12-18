import * as THREE from "three";
import { expect, it, vi } from "vitest";
import { departmentFor } from "../data/departments";
import { furnishedFloor } from "../data/walkGrid";
import { buildOffice } from "./createOfficeScene";
import { OfficeObjects } from "./officeObjects";

// Exercise real desk meshes, floor models and decorations without a GPU.
vi.mock("three",async importOriginal=>({
  ...await importOriginal<typeof import("three")>(),
  WebGLRenderer: class {
    domElement=document.createElement("canvas");
    setPixelRatio=vi.fn();
    shadowMap={};
    extensions={has:()=>false};
    capabilities={maxTextureSize:1024,getMaxAnisotropy:()=>1};
  },
}));

it("decorates only the correct desks when editing a single floor after a transfer",()=>{
  const size="building";
  const tenant=Array.from({length:60},(_,i)=>({id:"tenant"+i,role:"engineer" as const,working:true}))
    .find(e=>departmentFor(e,{size})==="it")!;
  const transfer={id:"transferred",role:"researcher" as const,working:true};
  const employees=[tenant,transfer];
  const reserved=furnishedFloor({size,installedUpgrades:[],
    organization:{members:{[tenant.id]:"engineering"}}},employees,8);
  reserved.find(p=>p.kind==="private")!.ownerId=tenant.id;
  const organization={members:{[transfer.id]:"it" as const}};
  const floor=furnishedFloor({size,installedUpgrades:[],organization,floorPlans:{8:reserved}},employees,7);
  expect(floor.flatMap(p=>p.occupantId?[p.occupantId]:[])).toEqual([transfer.id]);

  const texture=vi.spyOn(OfficeObjects.prototype,"texture")
    .mockImplementation(()=>new THREE.CanvasTexture(document.createElement("canvas")));
  try{
    const studio=buildOffice(document.createElement("div"),{
      size,employees,organization,floorPlans:{7:floor},upgrades:[],
      launches:0,night:false,rounds:0,wins:0,stake:100,
    },false,false,7);
    expect([...studio.seats.keys()]).toEqual([transfer.id]);
    for(const desk of floor.filter(p=>p.kind==="desk")){
      const model=studio.models.get(desk.id)!.node;
      expect(!!model.getObjectByName("Personal effects")).toBe(desk.occupantId===transfer.id);
    }
    studio.controls.dispose();
    studio.palette.dispose();
    studio.lighting.dispose();
    studio.assets.dispose(studio.scene);
  }finally{
    texture.mockRestore();
  }
});
