import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { useGameStore as store, type Employee } from '../store/gameStore';
import { moveEstablishedCompany } from '../testing/lease';
import { organizationReport } from '../store/organization';
import { ExecutiveOverview } from './ExecutiveOverview';

const game = store.getState;
let host: HTMLDivElement;
let root: Root;
beforeEach(()=>{
  localStorage.clear();
  game().initializeGame('Northstar');
  store.setState({money:3_000_000});
  Object.defineProperty(HTMLDialogElement.prototype,'showModal',{configurable:true,value(){ this.setAttribute('open',''); }});
  Object.defineProperty(HTMLDialogElement.prototype,'close',{configurable:true,value(){ this.removeAttribute('open'); }});
  host=document.createElement('div');
  document.body.appendChild(host);
  root=createRoot(host);
});
afterEach(()=>{
  act(()=>root.unmount());
  host.remove();
});

function click(text:string) {
  const el = Array.from(host.querySelectorAll('button')).find(b=>b.textContent?.startsWith(text));
  if (!el) throw Error('Missing '+text);
  expect(el.disabled).toBe(false);
  act(()=>el.click());
}
function select(name:string,value:string) {
  const el=host.querySelector<HTMLSelectElement>('select[aria-label="'+name+'"]')!;
  act(()=>{
    el.value=value;
    el.dispatchEvent(new Event('change',{bubbles:true}));
  });
}
function renderAt(level:number) {
  for(let i=1;i<level;i++) moveEstablishedCompany();
  const employees:Employee[]=['Jules','Kiran'].map((name,i)=>({
    name, id:String(i), role:'engineer', morale:80,salary:5000,traits:[],
    skills:{management:7,creativity:5,research:7,development:6},
  }));
  store.setState({employees, office:{...game().office,organization:{members:{0:level===4?'sales':'it',1:'engineering'}}}});
  const visit=vi.fn();
  act(()=>root.render(<ExecutiveOverview open toggle={vi.fn()} visit={visit}/>));
  return visit;
}

it('shows upcoming teams at West Wing without unlocking directors early',()=>{
  renderAt(4);
  expect(host.textContent).toContain('At Garden Loft · IT & Infrastructure, People & Culture');
  expect(host.querySelectorAll('nav button')).toHaveLength(4);
  expect(host.querySelector('select[aria-label="Director candidate"]')).toBeNull();
  click('Sales');
  expect(host.textContent).toContain('At Garden Loft you can appoint directors');
  act(()=>store.setState({money:1500, currentDate:new Date(2024,0,31)}));
  expect(host.textContent).toContain('Projected payroll gap');
});

it('connects the board to the IT floor, staffing, delegation and a saved budget',()=>{
  const visit=renderAt(7);
  click('IT & Infrastructure');
  const before=organizationReport(game()).computeCapacity;
  const balance=game().money;
  expect(host.textContent).toContain('If funded today · +2 compute units');
  click('Fund 30 days · $8,500');
  expect(game().money).toBe(balance-8500);
  expect(organizationReport(game()).computeCapacity).toBe(before+2);
  act(()=>host.querySelector<HTMLInputElement>('.org-renew input')!.click());
  select('Director candidate','0');
  click('Appoint · +10% salary');
  click('Delegate requests');
  click('Make priority');
  select('Transfer employee','1');
  click('Transfer');
  click('Visit F7');
  expect(visit).toHaveBeenCalledWith(7);
  act(()=>{ expect(game().loadGame()).toBe(true); });
  expect(game().office.organization).toMatchObject({
    directors:{it:{employeeId:'0',delegated:true}},members:{0:'it',1:'it'},renewals:['it'],priority:'it',
  });
  expect(game().employees[0].salary).toBe(5500);
  expect(game().employees[1].role).toBe('engineer');
  expect(host.textContent).toContain('Renewals · $8,500 / 30 days');
  expect(host.textContent).toContain('Executive review in 30 days');
  expect(game().money).toBe(balance-8500);
});

it('accounts for two manual budgets once, separately from month-end payroll, after reload',()=>{
  renderAt(7);
  act(()=>store.setState({currentDate:new Date(2024,0,31)}));
  const balance=game().money;
  click('Engineering');
  click('Fund 30 days');
  click('IT & Infrastructure');
  click('Fund 30 days');
  act(()=>{
    expect(game().loadGame()).toBe(true);
    store.setState({isPaused:false,activeEvent:null,activeStoryMilestone:null});
    game().advanceDay();
  });
  expect(game().monthlyReport?.departmentSpend).toBe(17000);
  expect(game().monthlyReport?.expenses).toBe(game().office.rent+10000);
  expect(game().money).toBe(balance-17000-game().office.rent-10000);
  expect(game().dailyLogs[0].departmentSpend).toBeUndefined();
});
