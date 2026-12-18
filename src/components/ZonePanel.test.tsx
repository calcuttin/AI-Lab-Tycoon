import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { useGameStore as store } from "../store/gameStore";
import { moveEstablishedCompany } from "../testing/lease";
import { ZonePanel } from "./ZonePanel";

let host: HTMLDivElement;
let root: Root;
const game=store.getState;
beforeEach(()=>{
  localStorage.clear();
  game().initializeGame();
  store.setState({money:3_000_000});
  Object.defineProperty(HTMLDialogElement.prototype,"showModal",{configurable:true,value(){ this.setAttribute("open",""); }});
  Object.defineProperty(HTMLDialogElement.prototype,"close",{configurable:true,value(){ this.removeAttribute("open"); }});
  host=document.createElement("div");
  document.body.appendChild(host);
  root=createRoot(host);
});
afterEach(()=>{
  act(()=>root.unmount());
  host.remove();
});

function click(name:string) {
  const btn = [...host.querySelectorAll("button")].find(b=>b.textContent?.startsWith(name));
  if(!btn) throw Error("Missing "+name);
  act(()=>btn.click());
}

it("keeps early spaces hands-on, then quotes, funds and upgrades the Garden Loft server room",()=>{
  act(()=>root.render(<ZonePanel choose={vi.fn()}/>));
  expect(host.textContent).toBe("");
  act(()=>{ for(let i=0;i<4;i++) moveEstablishedCompany(); });
  const select=host.querySelector("select")!;
  expect(select.options).toHaveLength(5);
  act(()=>{
    select.value="loft-it";
    select.dispatchEvent(new Event("change",{bubbles:true}));
  });
  expect(host.textContent).toContain("Server racks");
  const before=game().money;
  click("Review upgrade");
  expect(host.textContent).toContain("Compute capacity+3");
  click("Cancel");
  expect(game().money).toBe(before);
  click("Review upgrade");
  click("Install");
  expect(game().money).toBe(before-5000);
  expect(host.textContent).toContain("Tier 1 installed");
  click("Review upgrade");
  click("Install");
  const beforeTrade=game().money;
  click("Review upgrade");
  expect(host.textContent).toContain("$2,500 trade-in credit");
  expect(host.textContent).toContain("Compute capacity+4");
  click("Cancel");
  expect(game().money).toBe(beforeTrade);
  click("Review upgrade");
  click("Trade in & upgrade");
  expect(game().money).toBe(beforeTrade-17500);
  expect(host.textContent).toContain("Tier 3 installed");
});

it("navigates to campus compute and refreshes affordability on the live quote",()=>{
  for(let i=0;i<7;i++) moveEstablishedCompany();
  const choose=vi.fn();
  act(()=>root.render(<ZonePanel choose={choose}/>));
  const select=host.querySelector("select")!;
  act(()=>{
    select.value="floor-10";
    select.dispatchEvent(new Event("change",{bubbles:true}));
  });
  expect(choose).toHaveBeenCalledWith(10);
  act(()=>root.render(<ZonePanel site={10} choose={choose}/>));
  expect(host.textContent).toContain("AI Research & Compute");
  click("Review upgrade");
  act(()=>store.setState({money:4000}));
  expect(host.textContent).toContain("$1,000 more cash needed");
  click("Install");
  expect(game().money).toBe(4000);
  expect(host.querySelector("dialog[open]")).toBeTruthy();
});
