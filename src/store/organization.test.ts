import { describe, expect, it } from 'vitest';
import { useGameStore as store, type Employee, type Office, type ShippedProduct } from './gameStore';
import { moveEstablishedCompany } from '../testing/lease';
import { officeOrder, type OfficeSizeId } from '../data/officeLayouts';
import { advanceCare } from './employeeCare';
import { recurringIncome } from './operations';
import {
  delegateCare, departmentFor, leadershipRaise, manageOrganization, organizationReport, organizationSalesBonus,
  renewBudgets, restoreOrganization, withOrganizationBonuses, type Department, type OrgAction,
} from './organization';

const roster: Employee[] = ['Nina', 'Sam', 'Avery', 'Ali'].map((name,id) => ({
  id: String(id), name, role: id===3 ? 'intern' : 'engineer', morale:75, salary:5000,
  skills: { management: 7, development:6, creativity:4, research:5 }, traits:[],
}));
const catalog: ShippedProduct[] = Array.from({length:18},(_,i) => ({
  id:String(i), name:'Product '+i, dailyRevenue:1000, unlockedAt:'2024-01-01',
}));
const bonuses = { productivityBonus:0, researchBonus:0, moraleBonus:0, reputationBonus:0, burnoutReduction:0 };
function company(size: OfficeSizeId = 'large', department: Department = 'engineering') {
  const office: Office = {
    size, level:officeOrder.indexOf(size)+1, rent:10000, gridWidth:20, gridHeight:20, rooms:[],
    upgrades:{computers:0,serverRacks:0,coffeeMachines:0,meetingRooms:0,napPods:0},
    installedUpgrades:[],
    organization:{members:Object.fromEntries(roster.map(e=>[e.id,department]))},
  };
  return { office,employees:roster, daysPlayed:120, money:100000, debt:0, shippedProducts:catalog, companyPhase:'startup' as const };
}
type Board = ReturnType<typeof company>;
function act(s:Board, action:OrgAction) {
  const result = manageOrganization(s,action);
  expect(result).toBeDefined();
  Object.assign(s,result);
}
const team = (s: Board, id:Department) => organizationReport(s).rows.find(row=>row.id===id)!;

describe('department growth', () => {
  it('seats unknown saved roles safely and respects valid department transfers', () => {
    const { office } = company('large', 'it');
    for (const role of ['legacy-role', 'constructor', '__proto__']) {
      const person = { id: '0', role: role as Employee['role'] };
      expect(departmentFor(person, { size: office.size })).toBe('engineering');
      expect(departmentFor(person, office)).toBe('it');
    }
  });

  it('introduces operations gradually and protects legacy or unattended teams', () => {
    expect(officeOrder.map(size => organizationReport(company(size)).rows.length)).toEqual([1,2,3,4,6,9,11,12]);
    const s = company('small');
    expect(manageOrganization(s,{type:'fund',department:'engineering'})).toBeUndefined();
    expect(manageOrganization(company('half'),{type:'assign',employeeId:'0',department:'it'})).toBeUndefined();
    expect(manageOrganization(company('half'),{type:'lead',employeeId:'0',department:'engineering'})).toBeUndefined();
    const campus = company('campus');
    delete campus.office.organization;
    expect(withOrganizationBonuses(campus,bonuses)).toEqual(bonuses);
    expect(organizationSalesBonus(campus)).toBe(0);
    expect(restoreOrganization(undefined,roster,100)).toBeUndefined();
  });

  it('keeps craft skills on transfer, preserves pay and revokes delegation when a leader moves', () => {
    const s = company();
    act(s,{type:'assign',employeeId:'0',department:'it'});
    expect(s.employees[0]).toEqual(roster[0]);
    expect(departmentFor(s.employees[0],s.office)).toBe('it');
    expect(manageOrganization(s,{type:'lead',employeeId:'0',department:'engineering'})).toBeUndefined();
    expect(manageOrganization(s,{type:'lead',employeeId:'3',department:'engineering'})).toBeUndefined();
    act(s,{type:'lead',employeeId:'0',department:'it'});
    expect(s.employees[0].salary).toBe(5500);
    expect(manageOrganization(s,{type:'lead',employeeId:'0',department:'it'})).toBeUndefined();
    act(s,{type:'delegate',department:'it'});
    expect(team(s,'it').delegated).toBe(true);
    expect(team(s,'it').canPromote).toBe(false);
    s.daysPlayed+=30;
    expect(team(s,'it').canPromote).toBe(true);
    act(s,{type:'promote',department:'it'});
    expect(team(s,'it').title).toBe('Chief Information Officer');
    expect(team(s,'it').delegated).toBe(true);
    expect(s.employees[0].salary).toBe(6325);
    expect(s.employees[0].life?.memories.at(0)?.text).toContain('Chief Information Officer');
    expect(manageOrganization(s,{type:'promote',department:'it'})).toBeUndefined();
    act(s,{type:'assign',employeeId:'0',department:'research'});
    expect(team(s,'it').leader).toBeUndefined();
    expect(team(s,'it').delegated).toBe(false);
    expect(s.employees[0].salary).toBe(6325);
  });

  it('restores appointments safely and retires grants and departed leaders', () => {
    const s=company();
    act(s,{type:'lead',department:'engineering',employeeId:'0'});
    act(s,{type:'delegate',department:'engineering'});
    act(s,{type:'fund',department:'engineering'});
    const org=s.office.organization!;
    const restored=restoreOrganization(JSON.parse(JSON.stringify(org)),s.employees,s.daysPlayed);
    expect(restored).toEqual(org);
    expect(restoreOrganization(org,s.employees.slice(1),s.daysPlayed+30)).toMatchObject({directors:{}, grants:{}});
    const damaged=restoreOrganization({...org,members:{0:'finance'}, grants:{legal:Infinity},directors:{
      engineering:{employeeId:'0',since:1}, finance:{employeeId:'0',since:121},
    }},s.employees,s.daysPlayed);
    expect(damaged?.directors).toEqual({});
    expect(damaged?.grants).toEqual({});
  });
});

describe('prepaid programs', () => {
  it('charges once, expires on time and does not compound subscription income', () => {
    const s=company('half','sales');
    const initial=recurringIncome(s);
    const funding: OrgAction={type:'fund',department:'sales'};
    expect(manageOrganization({...s,money:0},funding)).toBeUndefined();
    expect(manageOrganization({...s,debt:100},funding)).toBeUndefined();
    expect(manageOrganization(s,{type:'fund',department:'engineering'})).toBeUndefined();
    const cost=team(s,'sales').budget;
    act(s,funding);
    expect(s.money).toBe(100000-cost);
    expect(manageOrganization(s,funding)).toBeUndefined();
    const income=recurringIncome(s);
    expect(income).toBeGreaterThan(initial);
    expect(recurringIncome(s)).toBe(income);
    s.daysPlayed+=29;
    expect(recurringIncome(s)).toBe(income);
    s.daysPlayed++;
    expect(recurringIncome(s)).toBe(initial);
    act(s,funding);
    expect(s.money).toBe(100000-cost*2);
  });

  it('limits priority to one active program and accounts for its partner being away', () => {
    const s=company();
    act(s,{type:'assign',employeeId:'3',department:'design'});
    act(s,{type:'prioritize',department:'engineering'});
    expect(withOrganizationBonuses(s,bonuses)).toEqual(bonuses);
    act(s,{type:'lead',department:'engineering',employeeId:'0'});
    const focused=withOrganizationBonuses(s,bonuses).productivityBonus;
    expect(focused).toBeGreaterThan(0);
    act(s,{type:'prioritize',department:'design'});
    expect(team(s,'engineering').priority).toBe(false);
    const baseline=withOrganizationBonuses(s,bonuses).productivityBonus;
    expect(baseline).toBeLessThan(focused);
    s.employees=s.employees.map(e=>e.id==='3'?{...e,career:{leaveUntil:150}}:e);
    expect(team(s,'engineering').dependency).toBe('Product & Design');
    expect(withOrganizationBonuses(s,bonuses).productivityBonus).toBeCloseTo(baseline*.6);
  });

  it('removes lab bottlenecks through IT hiring and each server tier', () => {
    const s=company('building','research');
    act(s,{type:'fund',department:'research'});
    const initial=organizationReport(s);
    expect(initial.computeUsed).toBeGreaterThan(initial.computeCapacity);
    expect(initial.bonuses.researchBonus).toBeGreaterThan(0);
    act(s,{type:'assign',employeeId:'3',department:'it'});
    const staff=organizationReport(s);
    expect(staff.bonuses.researchBonus).toBeGreaterThan(initial.bonuses.researchBonus);
    const capacity = [1,2,3,1,2,3].map((level,index)=>{
      s.office.installedUpgrades=[{slotId:'data_center',level,upgradeId:index<3?'server_closet':'server_room'}];
      return organizationReport(s).computeCapacity;
    });
    expect(capacity).toEqual([11,14,17,18,28,38]);
    expect(withOrganizationBonuses(s,bonuses).researchBonus).toBeGreaterThan(staff.bonuses.researchBonus);
    expect(team(s,'research').status).toBe('On track');
  });
});

it('delegates routine care to a present director and leaves pay, resignations and personal requests alone', () => {
  const s=company();
  act(s,{type:'lead',employeeId:'0',department:'engineering'});
  act(s,{type:'delegate',department:'engineering'});
  const employee=s.employees[1];
  const leader=s.employees[0];
  const resting={...employee,life:{energy:10,launches:0,bonds:{},memories:[]}};
  const care=advanceCare([leader,resting],[],[],120,false);
  expect(care.employees[1].career?.request?.kind).toBe('leave');
  const handled=delegateCare(s.office,care,120);
  expect(handled.employees[1].career?.leaveUntil).toBe(127);
  expect(handled.events).toEqual(['Nina approved paid leave for Sam.']);
  const absent={...care,employees:[{...leader,career:{leaveUntil:123}},care.employees[1]]};
  expect(delegateCare(s.office,absent,120)).toBe(absent);
  const own=advanceCare([{...leader,life:resting.life},employee],[],[],120,false);
  expect(delegateCare(s.office,own,120)).toBe(own);
  const pay=advanceCare([employee,leader],[],[],65,false);
  expect(pay.employees[0].career?.request?.kind).toBe('raise');
  expect(delegateCare(s.office,pay,65)).toBe(pay);
  const resignation=advanceCare([{...employee,career:{strain:100}},leader],[],[],120,false);
  expect(resignation.pause).toBe(true);
  expect(delegateCare(s.office,resignation,120)).toBe(resignation);
});

it('grants a permanent pay band once, even across replacement, transfer and reload', () => {
  const s=company();
  const appoint=(employeeId:string) => act(s,{type:'lead',department:'engineering',employeeId});
  appoint('0');
  appoint('1');
  expect(leadershipRaise(s.office,'0')).toBe(0);
  appoint('0');
  expect(s.employees[0].salary).toBe(5500);
  s.daysPlayed+=30;
  act(s,{type:'promote',department:'engineering'});
  act(s,{type:'assign',department:'it',employeeId:'0'});
  s.office.organization=restoreOrganization(s.office.organization,s.employees,s.daysPlayed);
  expect(leadershipRaise(s.office,'0',true)).toBe(0);
  act(s,{type:'lead',department:'it',employeeId:'0'});
  s.daysPlayed+=30;
  act(s,{type:'promote',department:'it'});
  expect(s.employees[0].salary).toBe(6325);
});

it('hides a closed team while downsized, restores valid appointments after moving back and retires a resigned director', () => {
  const game=store.getState;
  localStorage.clear();
  game().initializeGame('Small Batch');
  store.setState({...company('medium','it'), money:5_000_000});
  const report=()=>organizationReport(game());
  const itTeam=()=>report().rows.find(r=>r.id==='it');
  const setup: OrgAction[]=[
    {type:'lead',department:'it',employeeId:'0'},
    {type:'delegate',department:'it'},
    {type:'prioritize',department:'it'},
    {type:'fund',department:'it'},
  ];
  for (const action of setup) expect(game().manageOrganization(action)).toBe(true);
  expect(game().downsize()).toBe(true);
  expect(game().loadGame()).toBe(true);
  expect(itTeam()).toBeUndefined();
  expect(report().priority).toBeUndefined();
  expect(game().manageOrganization({type:'delegate',department:'it'})).toBe(false);
  store.setState({daysPlayed:151});
  moveEstablishedCompany();
  expect(game().loadGame()).toBe(true);
  expect(itTeam()?.leader?.id).toBe('0');
  expect(itTeam()?.delegated).toBe(true);
  expect(itTeam()?.fundedDays).toBe(0);
  const day=game().daysPlayed;
  store.setState({employees:game().employees.map(e=>e.id==='0' ? {
    ...e, career:{request:{kind:'notice',line:'Last week',opened:day,due:day+14}},
  } : e)});
  expect(itTeam()?.onDuty).toBe(false);
  expect(game().respond('0',day,'decline')).toBe(true);
  expect(itTeam()?.leader).toBeUndefined();
  expect(itTeam()?.delegated).toBe(false);
  expect(game().loadGame()).toBe(true);
  expect(game().office.organization?.directors?.it).toBeUndefined();
  expect(game().office.organization?.members['0']).toBeUndefined();
});

it('retains a transfer made while the old post is unavailable and ignores stale intern appointments', () => {
  const s=company('medium','it');
  act(s,{type:'lead',department:'it',employeeId:'0'});
  s.office={...s.office,level:4,size:'half'};
  act(s,{type:'assign',department:'design',employeeId:'0'});
  s.office={...s.office,level:5,size:'medium'};
  expect(team(s,'it').leader).toBeUndefined();
  expect(departmentFor(s.employees[0],s.office)).toBe('design');
  s.office.organization!.directors={it:{employeeId:'3',since:20,delegated:true}};
  expect(team(s,'it').leader).toBeUndefined();
  expect(team(s,'it').delegated).toBe(false);
});

describe('recurring department budgets',()=>{
  const fund: OrgAction={type:'fund',department:'engineering'};
  const toggle: OrgAction={type:'renew',department:'engineering'};
  function approved(){
    const s=company();
    act(s,fund);
    act(s,toggle);
    return s;
  }

  it('requires an active grant and preserves already paid work after cancellation',()=>{
    const s=company();
    expect(manageOrganization(s,toggle)).toBeUndefined();
    act(s,fund);
    const paid=s.money;
    act(s,toggle);
    s.daysPlayed+=9;
    act(s,toggle);
    expect(s.money).toBe(paid);
    expect(team(s,'engineering').fundedDays).toBe(21);
    s.daysPlayed+=21;
    expect(renewBudgets(s)).toBeUndefined();
    expect(team(s,'engineering').fundedDays).toBe(0);
    expect(manageOrganization(s,toggle)).toBeUndefined();
  });

  it('retains approval across reloads, billing once per paid period and never on intervening days',()=>{
    const s=approved();
    const price=team(s,'engineering').budget;
    for(let i=1;i<=61;i++){
      s.daysPlayed++;
      const renewal=renewBudgets(s);
      expect(!!renewal).toBe(i%30===0);
      if(renewal){
        s.money=renewal.money;
        s.office=renewal.office;
        expect(renewBudgets(s)).toBeUndefined();
      }
      s.office.organization=restoreOrganization(
        JSON.parse(JSON.stringify(s.office.organization)),s.employees,s.daysPlayed,
      );
      expect(s.office.organization?.renewals).toEqual(['engineering']);
      expect(team(s,'engineering').fundedDays).toBe(30-i%30);
      expect(s.money).toBe(100000-price*(1+Math.floor(i/30)));
    }
  });

  it('shares one payroll reserve across simultaneous charges and never spends outstanding credit',()=>{
    const s=approved();
    act(s,{type:'assign',employeeId:'2',department:'design'});
    act(s,{type:'fund',department:'design'});
    act(s,{type:'renew',department:'design'});
    s.daysPlayed+=30;
    const reserve=s.employees.reduce((sum,e)=>sum+e.salary,s.office.rent);
    const price=team(s,'engineering').budget;
    for (const values of [{money:reserve+price-1,debt:0},{money:100000,debt:1}]){
      const stopped=renewBudgets({...s,...values})!;
      expect(stopped.money).toBe(values.money);
      expect(stopped.office.organization?.renewals).toEqual([]);
      expect(stopped.events.filter(line=>line.includes('Payroll protected'))).toHaveLength(2);
      expect(renewBudgets({...s,office:stopped.office})).toBeUndefined();
    }
    const one=renewBudgets({...s,money:reserve+price})!;
    expect(one.money).toBe(reserve);
    expect(one.office.organization?.renewals).toHaveLength(1);
    expect(one.events.filter(line=>line.includes('renewed'))).toHaveLength(1);
    expect(one.events.filter(line=>line.includes('stopped'))).toHaveLength(1);
  });

  it('stops with no available staff and stays stopped when people return',()=>{
    const s=approved();
    s.daysPlayed+=30;
    const off=s.employees.map(e=>({...e,career:{leaveUntil:s.daysPlayed+3}}));
    for(const employees of [off,[]]){
      const stopped=renewBudgets({...s,employees})!;
      expect(stopped.money).toBe(s.money);
      expect(stopped.events[0]).toContain('No active staff');
      expect(renewBudgets({...s,office:stopped.office,daysPlayed:s.daysPlayed+3})).toBeUndefined();
    }
    const mixed=renewBudgets({...s,employees:[s.employees[0],...off.slice(1)]})!;
    expect(mixed.money).toBe(s.money-team(s,'engineering').budget);
  });

  it('requires fresh approval after either kind of move without removing the paid period',()=>{
    const game=store.getState;
    localStorage.clear();
    game().initializeGame('Moving Day');
    store.setState({...approved(), money:5_000_000});
    game().saveGame();
    expect(game().loadGame()).toBe(true);
    expect(game().office.organization?.renewals).toEqual(['engineering']);
    expect(game().downsize()).toBe(true);
    expect(game().loadGame()).toBe(true);
    expect(game().office.organization?.renewals).toBeUndefined();
    expect(game().office.organization?.grants?.engineering).toBe(150);
    expect(game().manageOrganization(toggle)).toBe(true);
    moveEstablishedCompany();
    expect(game().loadGame()).toBe(true);
    expect(game().office.organization?.renewals).toBeUndefined();
    expect(game().office.organization?.grants?.engineering).toBe(150);
  });

  it('settles payroll first when a renewal falls on the first of the month',()=>{
    const game=store.getState;
    const s=approved();
    const reserve=s.employees.reduce((sum,e)=>sum+e.salary,s.office.rent);
    const price=team(s,'engineering').budget;
    for(const extra of [-1,0]){
      localStorage.clear();
      game().initializeGame('Closing Books');
      store.setState({...s, daysPlayed:149, isPaused:false, currentDate:new Date(2024,0,31),
        money:2*reserve+price+extra, shippedProducts:[], dailyChallenge:null, weeklyChallenge:null});
      game().advanceDay();
      const renewed=extra===0;
      expect(game().daysPlayed).toBe(150);
      expect(game().debt).toBe(0);
      expect(game().money).toBe(renewed ? reserve : reserve+price-1);
      expect(game().dailyLogs.at(-1)?.events?.some(line=>line.includes(renewed?'renewed':'renewal stopped'))).toBe(true);
      expect(game().loadGame()).toBe(true);
      expect(game().office.organization?.grants?.engineering).toBe(renewed ? 180 : undefined);
    }
  });
});
