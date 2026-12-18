// COMPANY_SCALE=1 npm test -- scripts/companyScale.test.js
// Synthetic load test. Does not change playable headcount limits. Compares
// store, planning and jsdom storage CPU costs, not GPU frame rates or disk I/O.
import { mkdirSync, writeFileSync } from 'node:fs';
import { expect, test, vi } from 'vitest';
import { officeLayouts, officeOrder } from '../src/data/officeLayouts';
import { getFurnishingAreas } from '../src/data/officeRelocation';
import { seatPlan, departmentSite } from '../src/data/officeSites';
import { contributors } from '../src/data/contributors';
import { generateRandomEmployee } from '../src/data/recruiting';
import { defaultFounder } from '../src/data/founder';
import { inspectPlan, leasePlans } from '../src/data/walkGrid';
import { departmentFor, organizationReport } from '../src/store/organization';
import { useGameStore as store } from '../src/store/gameStore';
import { saveKey } from '../src/store/saveSlots';

const game = store.getState;
const roles = ['engineer','researcher','manager','designer','engineer','researcher'];
const id = i => 'emp-1704067200000-'+i+'-benchmark';
function fixture(layout, count) {
  localStorage.clear();
  game().initializeGame('Scale Study',defaultFounder);
  const employees=[];
  for(let i=0;i<count;i++){
    const e=generateRandomEmployee(employees,roles[i%roles.length],{experienced:true});
    // A bounded history, representative of a team that has worked together.
    const bonds = Object.fromEntries(Array.from({length: Math.min(12,count-1)},(_,j)=>[id((i+j+1)%count),20+j]));
    const memories = Array.from({length:8},(_,j)=>({day:350-j,text:'Found a rhythm working with the launch team.'}));
    employees.push({...e,id:id(i),life:{energy:90,launches:4,joined:30,bonds,memories}});
  }
  const office = {...game().office, size:layout.id,level:officeOrder.indexOf(layout.id)+1,
    rent:layout.baseRent,installedUpgrades:[]};
  const shippedProducts=Array.from({length:18},(_,i)=>({
    id:'release-'+i,name:'Release '+i,type:'model-'+i,dailyRevenue:1800,unlockedAt:'2024-03-01',
  }));
  const projects = [{
    id:'active',name:'Multilingual assistant',type:'api-platform',complexity:'complex',
    team:employees.slice(0,5).map(e=>e.id),maxProgress:220,progress:0,marketAppeal:6,quality:5,
  }];
  store.setState({
    office, employees, shippedProducts, projects, totalProjectsCompleted:18, money:50000000,
    daysPlayed:365, currentDate:new Date(2024,11,31), nextEventDay:900,
    quietReports:true, companyPhase:'empire', funding:{...game().funding,suspended:true},
  });
  if(office.level>=5) for(const row of organizationReport(game()).rows){
    if(!row.members.length)continue;
    game().manageOrganization({type:'lead',department:row.id,employeeId:row.members[0].id});
    game().manageOrganization({type:'delegate',department:row.id});
  }
}

function duration(call){
  const start = performance.now();
  call();
  return performance.now()-start;
}
function percentile(samples,p=.5){
  const sorted=[...samples].sort((a,b)=>a-b);
  return Number(sorted[Math.ceil(p*samples.length)-1].toFixed(3));
}
function sample(call,count=15){
  call();
  return percentile(Array.from({length:count},()=>duration(call)));
}

function measureLayout(){
  const s=game(), {office}=s, roster=contributors(s);
  const desks=getFurnishingAreas(office.size,office.installedUpgrades).filter(area=>area.type==='workstation');
  const seat=()=>seatPlan(roster,desks,office.assignments,office);
  const seats=seat();
  const used=seats.flat().map(person=>person.id);
  expect(new Set(used)).toHaveLength(roster.length);
  expect(used).toHaveLength(roster.length);
  const plans=leasePlans(office,roster);
  const occupied=Object.values(plans).flat().filter(p=>p.kind==='desk' && p.occupantId);
  expect(occupied.map(p=>p.occupantId).sort()).toEqual(used.sort());
  const errors=Object.entries(plans).flatMap(([floor,pieces])=>{
    const {error,id}=inspectPlan(office.size,pieces);
    return error?[{floor,id,error}]:[];
  });
  const cap = officeLayouts.find(layout=>layout.id===office.size).baseCapacity;
  if(s.employees.length<=cap) expect(errors).toEqual([]);
  let away=0;
  for(const [index,team] of seats.entries())for(const person of team){
    if(!desks[index].site || person.id==='founder') continue;
    const site=departmentSite(office.size,departmentFor(person,office));
    if(site && desks[index].site!==site) away++;
  }
  return {
    studios:desks.length, largestStudio:Math.max(...seats.map(team=>team.length)),
    overTwelve:seats.reduce((n,team)=>n+Math.max(0,team.length-12),0),
    awayFromHomeFloor:away, minDeskScale:Number(Math.min(...occupied.map(d=>d.scale)).toFixed(2)),
    planErrors:errors, seatMs:sample(seat,31), allPlansMs:sample(()=>leasePlans(office,roster),9),
  };
}
// Upper bound for long campaigns where everyone has met. Probe the jsdom
// quota in isolation, never the developer's browser or either real save slot.
function denseStorage(value){
  const snapshot=JSON.parse(value);
  for(const person of snapshot.employees){
    person.life.bonds=Object.fromEntries(snapshot.employees.filter(e=>e!==person).map(e=>[e.id,20]));
  }
  const dense=JSON.stringify(snapshot);
  let slots=0;
  localStorage.clear();
  try {
    for(const slot of ['primary','secondary']){
      localStorage.setItem(saveKey(slot),dense);
      slots++;
    }
  }catch(error){
    if(error.name!=='QuotaExceededError') throw error;
  }finally{
    localStorage.clear();
  }
  return {denseCodeUnits:dense.length,denseSlotsFitting:slots};
}

function measureStore(){
  const initial=game();
  const ticks=[];
  for(let i=0;i<35;i++){
    // Keep unrelated prompts out of the timed region. advanceDay runs the
    // normal store loop including its autosave, payroll and work simulation.
    while(game().activeStoryMilestone)game().dismissStoryMilestone();
    if(game().monthlyReport)game().dismissMonthlyReport();
    for(const e of game().employees)if(e.career?.request)game().respond(e.id,e.career.request.opened,'accept');
    if(game().isPaused)game().togglePause();
    const elapsed=duration(()=>game().advanceDay());
    expect(game().daysPlayed).toBe(initial.daysPlayed+i+1);
    if(i>=5)ticks.push(elapsed);
  }
  const before=game();
  const saveMs=sample(()=>game().saveGame());
  const value=localStorage.getItem(saveKey());
  const loadMs=sample(()=>{if(!game().loadGame())throw Error('Save failed to reload');});
  expect(game().daysPlayed).toBe(before.daysPlayed);
  expect(game().money).toBe(before.money);
  expect(game().employees.map(e=>e.id)).toEqual(initial.employees.map(e=>e.id));
  expect(organizationReport(game()).rows.map(r=>r.leader?.id))
    .toEqual(organizationReport(before).rows.map(r=>r.leader?.id));
  return { dayMs:percentile(ticks), dayP95Ms:percentile(ticks,.95), saveMs,loadMs,
    utf8Bytes:Buffer.byteLength(value,'utf8'), codeUnits:value.length, ...denseStorage(value) };
}

test.runIf(process.env.COMPANY_SCALE==='1')('profiles existing offices and large synthetic teams',()=>{
  const results=[];
  let seed=1367;
  vi.spyOn(Math,'random').mockImplementation(()=> (seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  vi.spyOn(Date,'now').mockReturnValue(1704067200000);
  try {
    for(const layout of officeLayouts){
      for(const count of layout.id==='campus' ? [layout.baseCapacity,300,500] : [layout.baseCapacity]){
        fixture(layout,count);
        const employees=game().employees;
        results.push({
          office:layout.id,count, baseCap:layout.baseCapacity,
          monthlyPayroll:employees.reduce((n,e)=>n+e.salary,0),
          uniqueNames:new Set(employees.map(e=>e.name)).size, uniquePortraits:new Set(employees.map(e=>e.portrait)).size,
          ...measureLayout(), ...measureStore(),
        });
      }
    }
    mkdirSync('output/system-review',{recursive:true});
    writeFileSync('output/system-review/company-scale.json',JSON.stringify(results,null,2)+'\n');
  }finally{
    vi.restoreAllMocks();
    localStorage.clear();
  }
},120000);
