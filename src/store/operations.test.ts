import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { defaultFounder } from '../data/founder';
import { founderMember } from '../data/contributors';
import { useGameStore, type Project, type ShippedProduct } from './gameStore';
import { growSubscriptions, launchProjection, productSales, rolloutTerms } from './demand';
import { leaseTerms, financeForecast, settleCash } from './operations';
import { launchIncome } from './valley';
import { TimeSystem } from '../systems/time';

const game=useGameStore.getState;
const staff={...founderMember(defaultFounder), salary:4500, id:'first'};
const release: ShippedProduct={id:'release',type:'chatbot-basic',name:'Launch',customers:100,launchCustomers:100,
  dailyRevenue:100,launchDay:1,unlockedAt:'2024-01-02'};
const project: Project={id:'p1',type:'chatbot-basic',name:'Sample',marketAppeal:3,complexity:'simple',maxProgress:30,
  progress:29,quality:3,team:['founder']};

beforeEach(()=>{
  localStorage.clear();
  game().initializeGame('Everyday',defaultFounder);
  vi.spyOn(Math,'random').mockReturnValue(.99);
});
afterEach(()=>{ vi.useRealTimers();vi.restoreAllMocks(); });

it('cannot buy an office ladder on day zero or pay for it with debt',()=>{
  useGameStore.setState({money:3_000_000});
  for(let i=0;i<7;i++)game().upgradeOfficeSize();
  expect(game().office.size).toBe('hacker_den');
  useGameStore.setState({daysPlayed:60, employees:[staff],shippedProducts:[release],subscriptionHistory:Array(28).fill(300)});
  expect(leaseTerms(game())?.eligible).toBe(false);
  useGameStore.setState({totalRevenueEver:44_999});
  expect(leaseTerms(game())?.eligible).toBe(false);
  useGameStore.setState({totalRevenueEver:45_000,debt:1});
  game().upgradeOfficeSize();
  expect(game().office.size).toBe('hacker_den');
  game().repayDebt();
  expect(leaseTerms(game())?.eligible).toBe(true);
  game().upgradeOfficeSize();
  expect(game().office.size).toBe('house');
  expect(game().leaseStart).toBe(60);
  game().upgradeOfficeSize();
  expect(game().office.size).toBe('house');
  const funds=game().money;
  const owned=game().office.installedUpgrades;
  expect(game().downsize()).toBe(true);
  expect(game().money).toBe(funds);
  expect(game().office.installedUpgrades).toEqual(owned);
  expect(game().office.rent).toBe(500);
  expect(game().downsize()).toBe(false);
});

it('keeps the two-contract garage company home until it sustains subscriptions for 28 of 30 days',()=>{
  const set=useGameStore.setState;
  set({ money:117_075, daysPlayed:26, totalRevenueEver:53_675, totalContractsCompleted:2,
    employees:[staff,{...staff,id:'second'}], shippedProducts:[{...release,dailyRevenue:192}],
    revenueHistory:[25_000,25_000], subscriptionHistory:Array(15).fill(192) });
  game().upgradeOfficeSize();
  expect(game().office.size).toBe('hacker_den');
  expect(leaseTerms(game())?.subscriptions?.actual).toBe(0);
  set({daysPlayed:59,subscriptionHistory:Array(30).fill(300)});
  expect(leaseTerms(game())?.eligible).toBe(false);
  set({daysPlayed:60,subscriptionHistory:[299,250,150,...Array(27).fill(300)]});
  expect(leaseTerms(game())?.eligible).toBe(false);
  // A single payment, even one large enough to cover the lease, is just one day.
  set({isPaused:false, shippedProducts:[{...release,dailyRevenue:5000}],quietReports:true});
  game().advanceDay();
  expect(game().subscriptionHistory).toHaveLength(30);
  expect(game().subscriptionHistory.at(-1)).toBe(5000);
  expect(leaseTerms(game())).toMatchObject({eligible:true,subscriptions:{actual:28}});
  game().saveGame();
  game().initializeGame();
  expect(game().subscriptionHistory).toEqual([]);
  expect(game().loadGame()).toBe(true);
  game().upgradeOfficeSize();
  expect(game().office.size).toBe('house');
  expect(leaseTerms(game())?.subscriptions).toBeNull();
});

it('only counts subscription receipts, excluding investor cash, contracts and launch sales',()=>{
  const job=game().contracts.find(c=>c.stream===3)!;
  useGameStore.setState({isPaused:false, quietReports:true,projects:[project],money:500_000,
    contracts:[{...job,status:'active',acceptedOnDay:0,progress:job.workRequired-.01}],
    employees:[staff],shippedProducts:[release]});
  game().advanceDay();
  expect(game().totalContractsCompleted).toBe(1);
  expect(game().totalProjectsCompleted).toBe(1);
  expect(game().revenueThisDay).toBeGreaterThan(job.reward);
  expect(game().subscriptionHistory).toEqual([100]);
  expect(leaseTerms(game())?.subscriptions?.actual).toBe(0);
});

it('keeps pre-tracking saves playable without treating past contract receipts as subscriptions',()=>{
  localStorage.setItem('aiLabTycoonSave',JSON.stringify({currentDate:'2024-05-01', money:350_000,
    reputation:40, daysPlayed:120, totalRevenueEver:250_000, revenueHistory:Array(30).fill(8_000),
    employees:[staff],shippedProducts:[release]}));
  expect(game().loadGame()).toBe(true);
  expect(game().subscriptionHistory).toEqual([]);
  expect(leaseTerms(game())?.eligible).toBe(false);
});

it('carries the unpaid part of payroll, limits emergency borrowing and services it from receipts after reload',()=>{
  useGameStore.setState({money:1000,employees:[staff],isPaused:false,quietReports:true,
    dailyChallenge:null,weeklyChallenge:null,currentDate:new Date(2024,0,31),
    dailyLogs:[{date:'2024-01-30',revenue:0,expenses:0,events:[],projectsCompleted:0}]});
  expect(financeForecast(game())).toMatchObject({days:1,shortfall:4000});
  game().advanceDay();
  expect(game()).toMatchObject({debt:4000,money:0});
  expect(game().monthlyReport).not.toBeNull();
  expect(game().employees[0].morale).toBeLessThan(95);
  game().dismissMonthlyReport();
  expect(game().takeBridge()).toBe(true);
  expect(game().takeBridge()).toBe(false);
  const balance=game().debt;
  expect(balance).toBe(20200);
  game().initializeGame();
  expect(game().loadGame()).toBe(true);
  expect(game().debt).toBe(balance);
  expect(game().takeBridge()).toBe(false);
  useGameStore.setState({shippedProducts:[release],isPaused:false,dailyChallenge:null});
  game().advanceDay();
  expect(game().debt).toBe(balance-50);
  expect(game().money).toBe(15050);
  game().repayDebt();
  expect(game()).toMatchObject({money:0,debt:5100});
  expect(settleCash(5000,5100,50_000)).toMatchObject({debt:100,money:0});
});

it('keeps expansion returns consistent through a fast rollout, a save and its final day',()=>{
  useGameStore.setState({daysPlayed:90, shippedProducts:[release]});
  expect(game().rollOutProduct(release.id)).toBe(false);
  useGameStore.setState({daysPlayed:91});
  const offer=rolloutTerms(release,91,0)!;
  expect(game().rollOutProduct(release.id,true)).toBe(true);
  expect(game().rollOutProduct(release.id,true)).toBe(false);
  expect(game().money).toBe(100000-offer.expressCost);
  game().loadGame();
  const end=growSubscriptions(game().shippedProducts,121,game().competitors)[0];
  const base=growSubscriptions([release],121,game().competitors)[0];
  expect(end.dailyRevenue-base.dailyRevenue).toBe(offer.income);
  expect(rolloutTerms(end,120,0)?.daysLeft).toBe(1);
  expect(rolloutTerms(end,121,0)?.daysLeft).toBe(0);
});

it('requires earned sales for each wider market and keeps prior subscribers through licensing',()=>{
  useGameStore.setState({daysPlayed:91, money:100_000_000, shippedProducts:[release]});
  const sales=[0,1_250_000,7_500_000,24_000_000,52_000_000];
  for(const [index,target] of sales.entries()){
    if(target){
      useGameStore.setState({totalRevenueEver:target-1});
      expect(game().rollOutProduct(release.id,true)).toBe(false);
      expect(game().rollOutProduct(release.id)).toBe(false);
    }
    useGameStore.setState({totalRevenueEver:target});
    const day=game().daysPlayed;
    const terms=rolloutTerms(game().shippedProducts[0],day,target)!;
    expect(terms).toMatchObject({ready:true, level:index+1, duration:90+index*30});
    expect(game().rollOutProduct(release.id)).toBe(true);
    const end=day+terms.duration;
    const expanded=growSubscriptions(game().shippedProducts,end,game().competitors);
    const base=growSubscriptions([release],end,game().competitors)[0];
    expect(expanded[0].dailyRevenue-base.dailyRevenue).toBe((index+1)*terms.income);
    useGameStore.setState({daysPlayed:end,shippedProducts:expanded});
  }
  expect(game().rollOutProduct(release.id)).toBe(false);
});

it('links reviews and market share to demand and dampens simultaneous duplicates, including patches',()=>{
  const normal=launchProjection(project,[],game().competitors);
  const leader=game().competitors.map(c=>({...c,marketShare:c.marketShare*.5}));
  expect(launchProjection(project,[],leader).customers).toBeGreaterThan(normal.customers);
  expect(launchProjection({...project,quality:5},[],game().competitors).customers).toBeGreaterThan(normal.customers);
  useGameStore.setState({employees:[staff],isPaused:false,projects:[project,{...project,id:'p2',team:[staff.id]}]});
  game().advanceDay();
  const [first,second]=game().shippedProducts;
  expect(first.dailyRevenue).toBeGreaterThan(second.dailyRevenue * 2);
  expect(second.launchRevenue).toBeLessThan(productSales(project,[]));
  expect(game().totalRevenueEver).toBe(first.launchRevenue!+second.launchRevenue!);
  game().respondToReviews(second.id,'patch');
  expect(launchIncome(game().shippedProducts[1])-second.dailyRevenue).toBeLessThan(40);
  expect(launchIncome({...second,demand:0})).toBe(second.dailyRevenue);
});

it('preserves partial campaign days over speed changes and respects the quick-play switch',()=>{
  vi.useFakeTimers();
  const clock=new TimeSystem();
  game().setGameSpeed(1);
  game().setDaySeconds(24);
  clock.start();
  try{
    vi.advanceTimersByTime(12000);
    expect(game().daysPlayed).toBe(0);
    clock.stop();
    vi.advanceTimersByTime(24000);
    game().setGameSpeed(4);
    clock.start();
    vi.advanceTimersByTime(3000);
    expect(game().daysPlayed).toBe(1);
    game().setDaySeconds(1);
    clock.start();
    vi.advanceTimersByTime(250);
    expect(game().daysPlayed).toBe(2);
    game().loadGame();
    expect(game().daySeconds).toBe(1);
  } finally {clock.stop();}
});
