import { act } from "react";
import { createRoot } from "react-dom/client";
import { it, expect, vi } from "vitest";
import OfficeScene from "./OfficeScene";
import { useGameStore, type Employee } from "../store/gameStore";
import type { JourneyStatus, OfficeSceneData } from "../scene/createOfficeScene";

const follow=vi.fn();
const data=vi.fn();
const interactions=vi.fn();
const inspect=vi.fn();
vi.mock("../scene/createOfficeScene",()=>({
  createOfficeScene:(_host:HTMLElement,scene:OfficeSceneData,_select:unknown,_door:unknown,
    _open:boolean,_talk:unknown,_travel:unknown,onTrips?:(trips:JourneyStatus[])=>void)=>{
    data(scene);
    interactions(_select,_talk);
    onTrips?.([
      {id:"a",shuttle:true,from:"A1",to:"B2",phase:"Waiting for shuttle",riders:["a","b"]},
      {id:"b",shuttle:true,from:"A1",to:"B2",phase:"Waiting for shuttle",riders:["a","b"]},
      {id:"c",shuttle:true,from:"A1",to:"C3",phase:"Waiting for shuttle"},
      {id:"d",shuttle:true,from:"A1",to:"C3",phase:"Waiting for shuttle"},
    ]);
    return {follow,reveal:vi.fn(),showUpgrade:inspect,setWalls:vi.fn(),viewSite:vi.fn(),dispose:vi.fn(),projects:vi.fn(),
      routine:vi.fn(),expressions:vi.fn(),setSimulation:vi.fn(),select:vi.fn()};
  }
}));

it("separates simultaneous shuttle groups by route and passenger and follows the correct rider",()=>{
  useGameStore.getState().initializeGame();
  const employees:Employee[]=["Sam Lee","Pat Chan","Kim Cole","Kim Lee"].map((name,i)=>({
    name,id:"abcd"[i],role:"engineer",salary:5100,traits:[],morale:80,
    portraitId:"staff-14",portrait:i===2?0:undefined,
    skills:{development:4,management:2,creativity:5,research:3},
  }));
  useGameStore.setState({employees,office:{...useGameStore.getState().office,size:"campus",installedUpgrades:[]}});
  const host=document.createElement("div");
  const root=createRoot(host);
  try{
    act(()=>root.render(<OfficeScene selectedSlot={null} wins={0} />));
    const buttons=Array.from(host.querySelectorAll<HTMLButtonElement>(".office-channels [aria-pressed]"));
    expect(buttons.map(b=>b.textContent)).toEqual([
      "Shuttle A1 → B2 Waiting · Sam Lee, Pat Chan",
      "Shuttle A1 → C3 Waiting · Kim Cole",
      "Shuttle A1 → C3 Waiting · Kim Lee",
    ]);
    act(()=>buttons[2].click());
    expect(follow).toHaveBeenCalledWith("d");
    expect(buttons[2].getAttribute("aria-pressed")).toBe("true");
    expect(data.mock.calls[0][0].employees.map((e:Employee)=>e.portrait)).toEqual(["staff-14","staff-14",0,"staff-14"]);
  }finally{
    act(()=>root.unmount());
  }
});

it("keeps staff and the live server aisle available while area editing is off",()=>{
  useGameStore.getState().initializeGame();
  const members={a:"it" as const};
  const office={...useGameStore.getState().office,size:"building" as const,organization:{members},floorPlans:{},
    installedUpgrades:[{slotId:"data_center",upgradeId:"server_room",level:3}]};
  useGameStore.setState({office});
  const host=document.createElement("div");
  const root=createRoot(host);
  const onSelect=vi.fn();
  const view=(architectMode:boolean,siteId=7)=><OfficeScene selectedSlot={null} wins={0}
    siteId={siteId} architectMode={architectMode} onSelect={onSelect} />;
  const aisle=()=>Array.from(host.querySelectorAll("button")).find(b=>b.textContent==="Inspect server aisle");
  try{
    act(()=>root.render(view(false)));
    expect(interactions.mock.lastCall).toEqual([undefined,expect.any(Function)]);
    expect(data.mock.lastCall?.[0].organization).toEqual({members});
    act(()=>aisle()!.click());
    expect(inspect).toHaveBeenCalledWith("data_center",true);
    const builds=data.mock.calls.length;
    act(()=>useGameStore.setState({office:{...office,organization:{members:{...members},grants:{it:500}}}}));
    expect(data.mock.calls.length).toBe(builds);
    act(()=>useGameStore.setState({office:{...office,organization:{members:{a:"research"}}}}));
    expect(data.mock.lastCall?.[0].organization.members.a).toBe("research");
    act(()=>root.render(view(true,8)));
    expect(aisle()).toBeUndefined();
    interactions.mock.lastCall?.[0]("product_area");
    expect(onSelect).toHaveBeenCalledWith("product_area");
    act(()=>root.render(<OfficeScene selectedSlot={null} wins={0} previewSize="campus" siteId={10}/>));
    expect(data.mock.lastCall?.[0].upgrades).toEqual([{slotId:"main_data",upgradeId:"server_room",level:3}]);
    expect(useGameStore.getState().office.installedUpgrades[0].slotId).toBe("data_center");
  }finally{
    act(()=>root.unmount());
  }
});
