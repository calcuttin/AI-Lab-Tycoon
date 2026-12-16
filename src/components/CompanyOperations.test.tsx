import { AppliedLab, BulkRollout, CompanyObjective } from './ExpansionOptions';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { useGameStore as store } from '../store/gameStore';
import { defaultFounder } from '../data/founder';
import { CashFlow, LeaseChecklist, PayrollWarning } from './CompanyOperations';
import ProductGrowth from './ProductGrowth';
import DailyReport from './DailyReport';
import { moveEstablishedCompany } from '../testing/lease';
import OfficeJourney from './OfficeJourney';

let root: Root;
let host: HTMLDivElement;
const game=store.getState;
function click(text: string) {
  const button=[...host.querySelectorAll('button')].find(b=>b.textContent?.includes(text));
  if(!button) throw Error('Missing '+text);
  act(()=>button.click());
}
beforeEach(()=>{
  localStorage.clear();
  game().initializeGame('Offsite',defaultFounder);
  host=document.createElement('div');
  document.body.append(host);
  root=createRoot(host);
  Object.defineProperty(HTMLDialogElement.prototype, 'showModal', {configurable:true,value(){ this.setAttribute('open',''); }});
  Object.defineProperty(HTMLDialogElement.prototype, 'close', {configurable:true,value(){ this.removeAttribute('open'); }});
});
afterEach(()=>{act(()=>root.unmount());host.remove();vi.restoreAllMocks();});

it('flags a risky commitment and confirms borrowing only once, including after reloading',()=>{
  store.setState({money:2500});
  act(()=>root.render(<><CashFlow contracts={vi.fn()} moved={vi.fn()} /><PayrollWarning spend={2200} salary={6000} /></>));
  expect(host.textContent).toContain('$6,200 gap');
  click('Cash flow');
  click('Borrow');
  expect(game().debt).toBe(0);
  click('Confirm loan');
  expect(game().debt).toBe(16200);
  act(()=>{game().loadGame();});
  expect(host.textContent).not.toContain('Emergency bridge');
  click('Pay down debt');
  click('Confirm payment');
  expect(game().debt).toBe(0);
});

it('repairs an older first report from the saved closing charge and shows the same net at HQ',()=>{
  const previous={date:new Date(2024,0,2).toISOString(),revenue:54_444,expenses:0,projectsCompleted:1,events:[]};
  const opening=new Date(2024,1,1);
  store.setState({currentDate:opening, money:98_762, monthlyReport:previous, lastReport:previous,
    dailyLogs:[{date:opening.toISOString(),revenue:194,expenses:14_950,projectsCompleted:0,events:[]}]});
  game().saveGame();
  expect(game().loadGame()).toBe(true);
  act(()=>root.render(<><CashFlow contracts={vi.fn()} moved={vi.fn()} /><DailyReport /></>));
  expect(host.textContent).toContain('January 2024');
  expect(host.textContent).toContain('billed on February 1');
  expect(host.textContent).toContain('$14,950');
  expect(host.textContent).toContain('$39,494');
  click('Continue');
  click('Cash flow');
  expect(host.textContent).toContain('Previous month · $39,494 net');
  expect(game().money).toBe(98_762);
});

it('shows the lease evidence and confirms destructive downsizing before moving the company',()=>{
  moveEstablishedCompany();
  const moved=vi.fn();
  act(()=>root.render(<><CashFlow contracts={vi.fn()} moved={moved} /><LeaseChecklist /></>));
  expect(host.textContent).toContain('Distinct product lines');
  click('Cash flow');
  click('Downsize office');
  expect(game().office.size).toBe('house');
  expect(host.textContent).toContain('clears floor plans');
  click('Confirm move');
  expect(moved).toHaveBeenCalledTimes(1);
  expect(game().office.size).toBe('hacker_den');
});

it('shows live garage lease goals on HQ without opening the expansion dialog',()=>{
  act(()=>root.render(<><CashFlow contracts={vi.fn()} moved={vi.fn()} />
    <OfficeJourney size="hacker_den" launches={0} deals={0} wins={0} onExplore={vi.fn()} onReplay={vi.fn()}/></>));
  expect(host.querySelector('dialog')).toBeNull();
  expect(host.querySelector('a[href="#lease-progress"]')?.textContent).toContain('1/6 goals');
  const checklist=host.querySelector('#lease-progress')!;
  expect(checklist.querySelectorAll('progress')).toHaveLength(6);
  expect(checklist.textContent).toContain('0 / 60');
  expect(checklist.textContent).toContain('$0 / $45,000');
  expect(checklist.textContent).toContain('28 of the last 30 days');
  act(()=>store.setState({daysPlayed:62,subscriptionHistory:[0,299,...Array(28).fill(300)]}));
  expect(checklist.textContent).toContain('28 / 28');
  expect(host.querySelector('.lease-link')?.textContent).toContain('3/6 goals');
});

it('guides a solo garage founder from a first launch to a second product line',()=>{
  store.setState({shippedProducts:[{id:'p',name:'Studio',type:'chatbot-basic',dailyRevenue:129,
    launchDay:1,launchCustomers:100,customers:129,unlockedAt:'2024-01-02'}]});
  act(()=>root.render(<LeaseChecklist inline />));
  expect(host.textContent).toContain('Hire a researcher in Team');
  act(()=>store.setState({founder:{...game().founder!,origin:'academic'},money:3000}));
  expect(host.textContent).toContain('Take a client contract to cover the $5,000 cost');
  act(()=>store.setState({money:30000}));
  expect(host.textContent).toContain('Start Transformer Basics in the Research lab');
  act(()=>{game().startResearch('transformer-basics');});
  expect(host.textContent).toContain('Finish Transformer Basics');
  act(()=>store.setState({unlockedProjectTypes:['chatbot-basic','voice-ai']}));
  expect(host.textContent).toContain('Launch a different product line');
  const voice = {id:'v',name:'Sundial Voice',type:'voice-ai',complexity:'medium' as const,
    progress:79,maxProgress:100,quality:3,marketAppeal:6,team:['founder','sam']};
  act(()=>store.setState({projects:[voice]}));
  expect(host.textContent).toContain('Sundial Voice is on hold at 79%');
  act(()=>store.setState({employees:[{id:'sam',name:'Sam',role:'engineer',salary:8000,morale:80,
    traits:[],skills:{research:2,development:5,creativity:4,management:2}}]}));
  expect(host.textContent).toContain('Sundial Voice is 79% complete');
  expect(host.textContent).not.toContain('Launch a different product line');
  act(()=>store.setState({shippedProducts:[{...game().shippedProducts[0],dailyRevenue:340,customers:340}]}));
  expect(host.textContent).not.toContain('Sundial Voice');
});

it('starts an accelerated market rollout and shows its remaining days',()=>{
  store.setState({daysPlayed:100,shippedProducts:[{id:'p',name:'Studio',type:'chatbot-basic',dailyRevenue:129,
    launchDay:1,launchCustomers:100,customers:129,unlockedAt:'2024-01-02'}]});
  function Shelf(){return <ProductGrowth product={store(s=>s.shippedProducts[0])}/>;}
  act(()=>root.render(<Shelf/>));
  click('Fast track');
  expect(host.textContent).toContain('30 days left');
  expect(game().money).toBe(91200);
  expect(host.querySelector('progress')).not.toBeNull();
});

it('keeps an existing rollout on its original timeline and shows what opens the next market',()=>{
  store.setState({daysPlayed:250,money:10_000_000,totalRevenueEver:7_400_000,
    shippedProducts:[{id:'p',name:'Studio',type:'chatbot-basic',dailyRevenue:145,
      launchDay:1,launchCustomers:100,unlockedAt:'2024-01-02',rollout:{level:2,day:200,duration:90}}]});
  game().saveGame();
  game().initializeGame();
  expect(game().loadGame()).toBe(true);
  act(()=>root.render(<ProductGrowth product={game().shippedProducts[0]} />));
  expect(host.textContent).toContain('National rollout in progress');
  expect(host.textContent).toContain('40 days left');
  act(()=>store.setState({daysPlayed:290}));
  expect(host.textContent).toContain('International launch');
  expect(host.textContent).toContain('Earn $100,000 more');
  expect(host.querySelector('button')).toBeNull();
  act(()=>store.setState({totalRevenueEver:7_500_000}));
  expect(host.textContent).toContain('150 days');
  expect(host.textContent).toContain('Fast track · 50 days');
});

it('guides West Wing through sales milestones without counting investment cash or changing the lease', () => {
  const contracts = vi.fn(), projects = vi.fn();
  store.setState({ office: { ...game().office, size: 'half', level: 4 }, money: 5_000_000, totalRevenueEver: 802413 });
  act(()=>root.render(<><CashFlow contracts={contracts} projects={projects} moved={vi.fn()} /><LeaseChecklist /></>));
  expect(host.textContent).toContain('Sales goal 1/5 · $1,000,000');
  expect(host.textContent).toContain('$197,587 left');
  click('Find client work');
  expect(contracts).toHaveBeenCalledOnce();
  act(()=>store.setState({ totalRevenueEver: 1_000_000 }));
  expect(host.textContent).toContain('$250,000 left to unlock National rollout');
  expect(host.textContent).toContain('$2,200,000');
  act(()=>store.setState({ totalRevenueEver: 1_250_000, daysPlayed: 180, shippedProducts: [
    { id:'one', name:'Beam', type:'chatbot-basic', customers:120, launchCustomers:100, dailyRevenue:120, launchDay:1, unlockedAt:'2024-01-02' },
  ] }));
  click('Expand Beam');
  expect(projects).toHaveBeenCalledOnce();
  act(()=>store.setState({ totalRevenueEver: 2_200_000 }));
  expect(host.textContent).not.toContain('Sales goal');
});

it('updates batch totals when a product is excluded and charges for just the selection', () => {
  store.setState({ money: 100000, daysPlayed: 200,
    shippedProducts: ['A', 'B', 'C'].map(id => ({ id, name: id, type: 'chatbot-basic', dailyRevenue: 90,
      launchDay: 1, launchCustomers: 100, unlockedAt: '2024-01-02' })) });
  act(() => root.render(<BulkRollout/>));
  expect(host.textContent).toContain('3 of 3');
  act(() => host.querySelector<HTMLInputElement>('input')!.click());
  expect(host.textContent).toContain('2 of 3');
  click('Fast track selected');
  expect(game().money).toBe(82400);
  expect(game().shippedProducts.map(p => p.rollout?.duration)).toEqual([undefined, 30, 30]);
});

it('shows objective progress and the applied lab on an upgraded company', () => {
  store.setState({ totalRevenueEver: 16000000, researchPoints: 22, founder: { ...game().founder!, origin: 'academic' },
    shippedProducts: [{ id: 'p', name: 'Sky', type: 'chatbot-basic', dailyRevenue: 100, unlockedAt: '2024-01-02' }],
    researchNodes: game().researchNodes.map(n => ({ ...n, completed: true })) });
  function Panel() {
    const state = store();
    return <><CompanyObjective state={state}/><AppliedLab lead="Mia" rate={1}/></>;
  }
  act(() => root.render(<Panel/>));
  click('Deliver 4 client contracts');
  expect(host.textContent).toContain('0 / 4');
  click('Start refinement');
  expect(host.textContent).toContain('Refining Sky');
  expect(host.textContent).toContain('36 days left');
  expect(game().researchPoints).toBe(14);
});
