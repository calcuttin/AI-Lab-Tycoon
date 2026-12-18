import { organizationReport, canDirect } from '../src/store/organization';
import { facilitiesFor } from '../src/data/officeSites';
import { facilityLevel, zoneOffer } from '../src/store/facilities';
import { objectiveFor } from '../src/store/strategy';
import { staffingPlan } from '../src/store/eventStaffing';
import { trialOffer } from '../src/store/researchTrials';
// Run the daily game loop with the same choices available to a player. No state
// injections, synthetic contracts or free cash. The longer sweep is opt-in.
import { expect, test, vi } from 'vitest';
import { mkdirSync, writeFileSync } from 'node:fs';
import { defaultFounder, founderChapter } from '../src/data/founder';
import { contributors, founderId } from '../src/data/contributors';
import { projectTypes } from '../src/data/projectTypes';
import { generateRandomEmployee } from '../src/data/recruiting';
import { availableToFounder, choiceIssue } from '../src/data/events';
import { useGameStore } from '../src/store/gameStore';
import { leaseTerms, financeForecast } from '../src/store/operations';
import { exitTerms, ownership } from '../src/store/investors';
import { rolloutTerms } from '../src/store/demand';
import { suggestProductName } from '../src/store/productNames';
import { minimumStaff } from '../src/store/labSchedule';

const game = useGameStore.getState;
const origins = ['maker', 'designer', 'operator', 'academic'];
const categories = ['engineer', 'researcher', 'designer', 'manager', 'engineer', 'researcher'];
const sweep = Number(process.env.CAMPAIGN_SEEDS || 0);
function begin(seed, funded, origin, cautious, name) {
  let random = seed;
  vi.spyOn(Math, 'random').mockImplementation(() => (random = (Math.imul(random,1664525)+1013904223) >>> 0) / 4294967296);
  vi.spyOn(Date, 'now').mockReturnValue(1704067200000 + seed);
  const saves = new Map();
  vi.stubGlobal('localStorage', { getItem: k=>saves.get(k) ?? null, setItem: (k,v)=>saves.set(k,String(v)), removeItem:k=>saves.delete(k) });
  game().initializeGame(name, { ...defaultFounder, origin });
  let events = 0;
  function prompts(){
    for(let i=0; i<40; i++){
      const s = game();
      if(s.activeEvent){
        const event = s.activeEvent;
        const choices = event.choices.filter(c => availableToFounder(c,s.founder.origin) && !choiceIssue(c.effects,s.money,s.researchPoints,s.employees.length) && !staffingPlan(c.effects, s).issue && !c.effects.capital);
        const pick = choices.find(c => !c.effects.fireEmployee && (c.effects.money ?? 0)>=0 && (c.effects.reputation ?? 0)>=0) ?? choices[0];
        if (!pick) throw Error('No independent choice for '+event.id);
        s.handleEventChoice(event.id,pick.id);
        events++;
      } else if(s.activeStoryMilestone) s.dismissStoryMilestone();
      else if(s.monthlyReport) s.dismissMonthlyReport();
      else if(s.funding.offer){
        if(funded && !cautious) s.counterOffer('equity');
        game().resolveOffer(funded);
      } else if(s.isPaused) s.togglePause();
      else return;
    }
    throw Error('Blocking prompt on day '+game().daysPlayed);
  }
  return { prompts, events: () => events };
}

function play(seed, funded, origin, approach, { headcount=51, prepare=true, postDays=0, manage=false } = {}) {
  const offices = {house:null,small:null,half:null,medium:null,large:null,building:null,campus:null};
  const stats = { directors:0,executives:0,grants:0,renewals:0,upgrades:0,transfers:0,delegated:0,leaseReloads:0, seed, origin, funded, approach, first:null, growth:null, scale:null, unicorn:null, ipo:null,
    auditDay:null,analystDay:null,pitchDay:null,tour:null,valuation:null,preMoney:null,float:null,retained:null,premium:null,analystWork:null,margin:null,pitchGrowth:null,
    campusOpening:null,campusLeave:0,campusLearning:0,campusCare:0, campusRaises:0, closestReviews:null, campusEvents:0, campusStories:0,
    shortfalls:0, peakDebt:0, stops90:0, care:0, skylineCare:0, towerCare:0, batches:0, objectives:0, refinements:0, pilots:0, compute:0, reloads:0, firstYearLaunches:0, cash365:0,
    lastStudy:0, lastLaunch:0, regional:null, national:null, international:null, enterprise:null, licensing:null,
    restaffed:0, houseSales:0, houseDaysPaid:0, houseSubscriptions:0, coworkingSales:0 };
  let lastReview;
  const campusStories = new Set();
  const markets=['regional','national','international','enterprise','licensing'];
  const cautious = approach === 'cautious';
  const cadence = cautious ? 5 : 2;
  const { prompts, events } = begin(seed, funded, origin, cautious, 'Road Test');
  // Once a month, an active CEO invests in capacity and delegates to internal leads.
  // Use the same cash, grants, installation and staffing actions as Headquarters.
  function boardMeeting(){
    const s=game();
    if(s.office.level<4 || s.debt || s.money<2*financeForecast(s).overhead+30000)return;
    const act=(department,type,employeeId)=>game().manageOrganization({type,department,employeeId});
    const {rows}=organizationReport(s);
    const it=rows.find(row=>row.id==='it');
    if(it && it.members.length<2){
      const engineer=rows.find(row=>row.id==='engineering');
      const staff=engineer.members.find(p=>p!==engineer.leader && canDirect(p));
      if(staff && engineer.members.length>2 && act('it','assign',staff.id))stats.transfers++;
    }
    for(const row of organizationReport(game()).rows){
      if(!row.members.length)continue;
      if(!row.leader && row.canLead){
        const best=row.members.filter(canDirect).sort((a,b)=>b.skills.management-a.skills.management)[0];
        if(act(row.id,'lead',best.id))stats.directors++;
      }
      if(row.canPromote && act(row.id,'promote'))stats.executives++;
      if(!row.delegated && (row.leader || row.canLead))act(row.id,'delegate');
      if(row.id==='sales'){
        if(row.canFund && act(row.id,'fund'))stats.grants++;
        const org=game().office.organization;
        if(org?.grants?.sales>game().daysPlayed && !org.renewals?.includes('sales'))act(row.id,'renew');
      }
      if(row.id==='sales' && !row.priority && row.staffed)act(row.id,'prioritize');
    }
    const facilities=facilitiesFor(s.office.size);
    const zone=facilities.find(f=>f.area==='compute' && zoneOffer(s.office,f).changes.length) ??
      facilities.find(f=>f.area==='product' && zoneOffer(s.office,f).changes.length);
    if(zone){
      const offer=zoneOffer(game().office,zone);
      const before=game().money;
      if(before>=offer.cost+2*financeForecast(game()).overhead && game().upgradeZone(zone.id)){
        expect(game().money).toBe(before-offer.cost);
        stats.upgrades++;
      }
    }
  }
  function hire(){
    const s=game();
    const {net,overhead} = financeForecast(s);
    const target = Math.min(headcount, [2,4,7,11,17,26,43,51][s.office.level - 1]);
    if (s.employees.length>=target || s.money < 16000 + Math.max(overhead*.5,-net*1.5)) return;
    const role = categories[s.employees.length % categories.length];
    const recruit=generateRandomEmployee(s.employees,role,{founder:s.founder,experienced:s.daysPlayed>=60||s.totalProjectsCompleted>=2||s.office.level>=3,
      source: !s.employees.length && origin!=='operator'?'network':'all'});
    s.hireCandidate(recruit);
  }
  function plan(day){
    const s=game();
    if(s.projects.length >= (cautious ? 1 : 2))return;
    const staff=contributors(s).filter(e=>!e.career?.leaveUntil&&!s.projects.some(p=>p.team.includes(e.id)));
    const reserve=Math.max(3000, -financeForecast(s).net);
    const candidates=projectTypes.filter(t=>s.unlockedProjectTypes.includes(t.id)&&t.minTeamSize<=staff.length&&
      t.baseCost+reserve<=s.money && !s.projects.some(p=>p.type===t.id));
    // Launch a second chatbot while waiting for the first study, then prioritize new lines.
    // Respond to the growth promise with one polished API release. Cautious
    // founders hold their margins without having to start a new project.
    const followUp=s.funding.brief?.pitch?.kind==='growth' && s.shippedProducts.filter(p=>p.type==='api-platform').length===1;
    const t=candidates.find(t=>!s.shippedProducts.some(p=>p.type===t.id)) ??
      (s.shippedProducts.length<2 ? candidates[0] : followUp ? candidates.find(t=>t.id==='api-platform') : null);
    if(!t)return;
    const name=suggestProductName(t.name,[...s.shippedProducts,...s.projects]);
    const polished=!cautious && day>40;
    const team=staff.sort((a,b)=>Number(a.role==='researcher')-Number(b.role==='researcher')).slice(0,Math.min(t.maxTeamSize,t.minTeamSize+(day>=40?1:0)));
    expect(s.addProject({id:'day-'+day,name,type:t.id,team:team.map(e=>e.id),progress:0,
      maxProgress:Math.round(t.baseTime*(polished?1.4:1)),quality:Math.min(10,t.baseQuality+Number(polished)),marketAppeal:t.marketAppeal,complexity:t.complexity},t.baseCost)).toBe(true);
  }
  function replaceDepartures(){
    // Reassign an available teammate through the same action as Projects.
    // A teammate on leave still holds their spot and can return as usual.
    for (const project of game().projects) {
      const missing=minimumStaff(project)-project.team.length;
      if(missing<=0) continue;
      const s=game();
      const staff=contributors(s).filter(e=>!e.career?.leaveUntil&&!s.projects.some(p=>p.team.includes(e.id)));
      if(staff.length<missing)continue;
      s.updateProject(project.id,{team:[...project.team,...staff.slice(0,missing).map(e=>e.id)]});
      stats.restaffed++;
    }
  }
  game().installUpgrade('corner_1','coffee_corner');
  game().setQuietReports(true);
  if(!funded) game().resolveOffer('suspend');
  prompts();
  for(let d=0; d<(sweep?3900:2550); d++){
    if(d%cadence===0){
      const chapter=founderChapter(game());
      if(chapter)game().decideChapter(game().founder.journal.length,chapter.choices[0].id);
      for(const person of game().employees){
        const req=person.career?.request;
        if(!req)continue;
        stats.care++;
        if(game().office.size==='large')stats.skylineCare++;
        if(game().office.size==='building')stats.towerCare++;
        if(game().office.size==='campus'){
          stats.campusCare++;
          if(req.kind==='leave')stats.campusLeave++;
          if(req.kind==='talk' || req.kind==='workshop')stats.campusLearning++;
          if(req.kind==='raise'){
            stats.campusRaises++;
            if(lastReview!==undefined)stats.closestReviews=Math.min(stats.closestReviews??Infinity,req.opened-lastReview);
            lastReview=req.opened;
          }
        }
        const response=req.kind==='raise' && cautious?'compromise':'accept';
        if(!game().respond(person.id,req.opened,response))game().respond(person.id,req.opened,'compromise');
      }
      if(game().debt && game().money>game().debt+20000)game().repayDebt();
      const lease=leaseTerms(game());
      if(lease?.eligible && game().money>=lease.next.upgradeCost+lease.reserve+15000){
        if(lease.next.id==='house'){
          stats.houseSales=game().totalRevenueEver;
          stats.houseSubscriptions=lease.daily;
          stats.houseDaysPaid=game().subscriptionHistory.filter(amount=>amount>=300).length;
        } else if(lease.next.id==='small')stats.coworkingSales=game().totalRevenueEver;
        const from = game().office;
        game().upgradeOfficeSize();
        if(game().office.size!==lease.next.id)throw Error('Lease state disagrees with preview');
        if(manage){
          const moved=game();
          moved.saveGame();
          expect(game().loadGame()).toBe(true);
          expect(organizationReport(game())).toEqual(organizationReport(moved));
          const to = game().office;
          expect(to.size).toBe(lease.next.id);
          expect(to.installedUpgrades).toEqual(moved.office.installedUpgrades);
          expect(game().money).toBe(moved.money);
          stats.leaseReloads++;
          expect(to.organization?.renewals?.length ?? 0).toBe(0);
          if(to.size==='campus'){
            const paid = facilityLevel(from.size,7,from.installedUpgrades);
            expect(paid).toBeGreaterThan(0);
            expect(facilityLevel(to.size,10,to.installedUpgrades)).toBe(paid);
          }
        }
        offices[lease.next.id]=d;
      }
      if(d>0 && d% (cautious ? 10 : 6)===0)hire();
      if(manage && d%30===0)boardMeeting();
      replaceDepartures();
      plan(d);
      const current=game();
      // Idle research staff lead the next study; reserve cash for payroll.
      const next=current.researchNodes.find(n=>n.unlocked&&!n.completed&&!n.progress&&n.cost+Math.max(7500,-financeForecast(current).net)<current.money);
      if(next && (origin!=='academic' || game().totalProjectsCompleted>0) && (!cautious || !current.researchNodes.some(n=>n.progress&&!n.completed)))current.startResearch(next.id);
      if(!current.contracts.some(c=>c.status==='active') && (d<270 || financeForecast(current).net < 0 || d%30===0)){
        for(const c of current.contracts.filter(c=>c.status==='available' && c.stream!==3).sort((a,b)=>b.reward/b.workRequired-a.reward/a.workRequired)){
          if(game().acceptContract(c.id))break;
        }
      }
      // Cautious campaigns leave optional trials alone as a pacing control.
      if(!cautious) for(const node of game().researchNodes.filter(trialOffer)){
        const kind=game().contracts.some(c=>c.status==='active')?'client':'compute';
        if(kind==='compute' && game().money < 24000+financeForecast(game()).overhead)continue;
        game().startTrial(node.id,kind);
        if(game().researchNodes.find(n=>n.id===node.id).trial?.remaining)stats[kind==='client'?'pilots':'compute']++;
      }
      if(!cautious){
        const offer=objectiveFor(game());
        if(offer && !game().strategy.active){
          const lab=[10,16,20,24,35,40].includes(offer.threshold);
          if(!game().setStrategy(offer.threshold,lab?'lab':'growth'))throw Error('Stale company objective');
        }
        if(!game().applied && game().researchPoints>=8 && game().researchNodes.every(n=>n.completed)){
          const product=game().shippedProducts.find(p=>!p.refinements) ?? game().shippedProducts[0];
          if(product)game().startRefinement(product.id);
        }
      }
      if(d%10===0){
        const {money,shippedProducts,totalRevenueEver}=game();
        const options = shippedProducts.map(p=>({p,t:rolloutTerms(p,d,totalRevenueEver)}))
          .filter(({t})=>t?.ready && money>t.cost+Math.max(30000,financeForecast(game()).overhead))
          .sort((a,b)=>b.t.income-a.t.income);
        const rollout=options[0];
        if(rollout){
          const express=funded && !cautious && money > rollout.t.expressCost + 2*financeForecast(game()).overhead;
          const group=!cautious && totalRevenueEver>=7500000 &&
            options.reduce((sum,o)=>sum+(express?o.t.expressCost:o.t.cost),0)+2*financeForecast(game()).overhead<money ? options : [rollout];
          if (!game().rollOutProducts(group.map(o=>o.p.id),express))throw Error('Market terms disagree with store');
          if(group.length>1)stats.batches++;
          for(const item of group)stats[markets[item.t.level-1]]??=d;
        }
      }
      if(sweep && offices.campus){
        const {totalRevenueEver:sales,funding}=game();
        if(prepare && !funding.roadshowEnds){
          if(sales>=52e6 && !funding.brief?.audit && game().prepareIPO(cautious?'internal':'external'))stats.auditDay=d;
          if(sales>=58e6 && !funding.brief?.analyst && game().prepareIPO(cautious?'clients':'research'))stats.analystDay=d;
          if(sales>=65e6 && !funding.brief?.pitch && game().prepareIPO(cautious?'margin':'growth'))stats.pitchDay=d;
        }else if(prepare && funding.float===undefined && funding.roadshowEnds-d<=7){
          expect(game().setFloat([10,15,20][seed%3])).toBe(true);
        }
        const terms=exitTerms(game());
        if(terms.canList){
          const prior=game();
          expect(game().takeCompanyPublic()).toBe(true);
          expect(game().loadGame()).toBe(true);
          expect(game().funding.brief).toEqual(prior.funding.brief);
          if(!funding.roadshowEnds){
            stats.tour=d;
            expect(game().funding.roadshowEnds).toBe(d+terms.tourLength);
            expect(game().takeCompanyPublic()).toBe(false);
          }else{
            expect(d).toBeGreaterThanOrEqual(funding.roadshowEnds);
            expect(game().funding.exit.value).toBe(terms.value);
            expect(game().money).toBe(prior.money+terms.cash);
            expect(game().legacyPoints).toBe(prior.legacyPoints+100);
            expect(ownership(game().funding.deals)).toBeCloseTo(terms.retained);
            expect(game().takeCompanyPublic()).toBe(false);
            expect(game().funding.deals.filter(deal=>deal.round==='ipo')).toHaveLength(1);
            Object.assign(stats,{valuation:terms.value,preMoney:terms.preMoney,float:terms.equity,
              retained:terms.retained,premium:terms.premium,analystWork:terms.progress,margin:terms.margin.toFixed(1),pitchGrowth:terms.growth});
          }
        }
      }
    }
    prompts();
    const beforeDebt=game().debt;
    const studies=game().unlockedTechnologies.length;
    const before=game();
    game().advanceDay();
    const s=game();
    if(manage)stats.renewals+=s.dailyLogs.at(-1).events.filter(line=>line.includes(' renewed · ')).length;
    if(manage)stats.delegated+=s.dailyLogs.at(-1).events.filter(line=>/approved paid leave|arranged in-house learning/.test(line)).length;
    if(s.office.size==='campus' && s.activeEvent){
      if(s.activeEvent.id==='campus-launch')stats.campusOpening=d-offices.campus;
      stats.campusEvents++;
      campusStories.add(s.activeEvent.id);
      stats.campusStories=campusStories.size;
    }
    if(s.strategy.completed!==before.strategy.completed)stats.objectives++;
    if(before.applied && !s.applied)stats.refinements++;
    if(s.daysPlayed!==d+1)throw Error('Clock stopped at '+d);
    if(s.money<0||!Number.isFinite(s.money))throw Error('Invalid funds');
    if(s.debt>beforeDebt)stats.shortfalls++;
    stats.peakDebt=Math.max(stats.peakDebt,s.debt);
    if(d<90&&(s.activeStoryMilestone||s.activeEvent||s.meetingOpen||s.monthlyReport||s.isPaused))stats.stops90++;
    if(s.unlockedProjectTypes.includes('agi') && !s.unlockedTechnologies.includes('agi-research'))throw Error('AGI bypass');
    if(s.shippedProducts.length)stats.first??=d+1;
    if(s.projectsCompletedThisDay)stats.lastLaunch=d+1;
    if(s.unlockedTechnologies.length>studies)stats.lastStudy=d+1;
    if(s.companyPhase==='growth')stats.growth??=d+1;
    if(s.companyPhase==='scale')stats.scale??=d+1;
    if(s.companyPhase==='unicorn')stats.unicorn??=d+1;
    prompts();
    if(s.projectsCompletedThisDay) for(const p of s.shippedProducts.slice(-s.projectsCompletedThisDay)){
      game().respondToReviews(p.id,cautious||game().money<20000?'community':'patch');
    }
    if(d===364){stats.firstYearLaunches=s.shippedProducts.length;stats.cash365=game().money;}
    if([49,89,364,799,1100,1499,2099].includes(d)){
      const before=game();
      before.saveGame();
      if(!game().loadGame()||game().money!==before.money||game().debt!==before.debt||game().leaseStart!==before.leaseStart||game().office.size!==before.office.size||game().daysPlayed!==d+1)throw Error('Reload lost progress');
      if(manage)expect(organizationReport(game())).toEqual(organizationReport(before));
      expect(game().applied).toEqual(before.applied);
      expect(game().strategy).toEqual(before.strategy);
      expect(game().subscriptionHistory).toEqual(before.subscriptionHistory);
      stats.reloads++;
    }
    if(game().fundingRound==='ipo'){stats.ipo=d;break;}
    if(!sweep&&offices.campus)break;
  }
  const s=game();
  if(postDays){
    const original=game().funding.exit;
    const day=game().daysPlayed;
    for(let i=0;i<postDays;i++){
      prompts();
      game().advanceDay();
      expect(game().debt).toBe(0);
    }
    game().saveGame();
    expect(game().loadGame()).toBe(true);
    expect(game().daysPlayed).toBe(day+postDays);
    expect(game().funding.exit).toEqual(original);
    expect(game().takeCompanyPublic()).toBe(false);
    expect(game().funding.deals.filter(d=>d.round==='ipo')).toHaveLength(1);
  }
  return {...stats,...offices,events:events(),days:s.daysPlayed,phase:s.companyPhase,cash:s.money,debt:s.debt,subscriptions:financeForecast(s).daily,
    monthly:financeForecast(s).overhead,employees:s.employees.length,launches:s.totalProjectsCompleted,tech:s.unlockedTechnologies.length,
    contracts:s.totalContractsCompleted,deals:s.funding.deals.filter(d=>d.round!=='ipo').length,chapters:s.founder.journal.length,revenue:s.totalRevenueEver};
}

test('a careful founder can earn every lease with or without investors',()=>{
  const rows=[];
  for(let i=0; i<(sweep||1); i++) for(const funded of [false,true]){
    try{
      const row=play(26072+i*3001,funded,origins[i%4], i%8<4 ? 'balanced' : 'cautious');
      rows.push(row);
    }finally{
      vi.restoreAllMocks();
      vi.unstubAllGlobals();
    }
  }
  if(sweep){
    mkdirSync('output/system-review',{recursive:true});
    const fields=Object.keys(rows[0]);
    writeFileSync('output/system-review/campaigns.csv',[fields,...rows.map(r=>fields.map(k=>r[k]))].map(r=>r.join(',')).join('\n')+'\n');
  }
  for(const row of rows){
    const detail=JSON.stringify(row);
    // Broad tuning guardrails, independent of the actual lease rules.
    const steps=['first','house','small','half','medium','large','building','campus'];
    let prior=0;
    for(const step of steps){
      expect(row[step], step+' · '+detail).toBeGreaterThan(prior);
      prior=row[step];
    }
    expect(row.first,detail).toBeLessThanOrEqual(12);
    expect(row.house,detail).toBeGreaterThanOrEqual(60);
    expect(row.house,detail).toBeLessThan(180);
    expect(row.houseDaysPaid,detail).toBeGreaterThanOrEqual(28);
    expect(row.campus,detail).toBeGreaterThan(1500);
    expect(row.campus,detail).toBeLessThan(2550);
    expect(row.reloads,detail).toBeGreaterThanOrEqual(6);
    expect(row.debt,detail).toBe(0);
    expect(row.shortfalls,detail).toBe(0);
    expect(row.contracts,detail).toBeGreaterThanOrEqual(5);
    expect(row.chapters,detail).toBe(6);
    expect(row.deals>0,detail).toBe(row.funded);
    expect(row.regional,detail).toBeGreaterThanOrEqual(row.first+90);
    expect(row.national,detail).toBeGreaterThan(row.regional);
    expect(row.international,detail).toBeGreaterThan(row.national);
    expect(row.enterprise,detail).toBeGreaterThan(row.building);
    expect(row.enterprise,detail).toBeLessThan(row.campus);
    if(sweep){
      if(row.approach==='balanced'){
        expect(row.batches,detail).toBeGreaterThan(0);
        expect(row.objectives,detail).toBeGreaterThan(0);
        expect(row.refinements,detail).toBeGreaterThan(0);
      }
      expect(row.licensing,detail).toBeGreaterThan(row.campus);
      expect(row.ipo,detail).toBeGreaterThan(row.licensing);
      expect(row.auditDay,detail).toBeGreaterThan(row.campus);
      expect(row.campusOpening,detail).toBeLessThan(45);
      expect(row.analystDay,detail).toBeGreaterThan(row.auditDay);
      expect(row.pitchDay,detail).toBeGreaterThan(row.analystDay);
      expect(row.tour,detail).toBeGreaterThan(row.pitchDay);
      expect(row.ipo-row.tour,detail).toBeGreaterThanOrEqual(14);
      expect(row.premium,detail).toBeGreaterThanOrEqual(2);
      expect(row.campusLearning,detail).toBeGreaterThan(0);
      expect(row.campusLeave,detail).toBeLessThan(row.campusCare*.6);
      expect(row.closestReviews,detail).toBeGreaterThanOrEqual(42);
      expect(row.campusStories,detail).toBeGreaterThanOrEqual(15);
      expect(row.reloads,detail).toBe(7);
      expect(row.tech,detail).toBe(12);
    }
  }
},sweep ? 900000 : 40000);

// Compare lean studios with and without the extra launch for the growth pitch.
// Allow minor pacing variation as individual employees differ between runs.
test.runIf(sweep > 0)('42-person teams can skip prep and keep playing after the bell',()=>{
  for(const funded of [false,true]){
    const runs=[];
    for(const prepare of [false,true]){
      try{
        const row=play(26072,funded,'designer','balanced',{headcount:42,prepare,postDays:60});
        expect(row.ipo).toBeGreaterThan(row.tour);
        expect(row.employees).toBe(42);
        expect(row.shortfalls).toBe(0);
        if(!prepare){
          expect(row.premium).toBe(0);
          expect(row.float).toBe(15);
        }
        runs.push(row);
      }finally{
        vi.restoreAllMocks();
        vi.unstubAllGlobals();
      }
    }
    expect(Math.abs(runs[1].ipo-runs[0].ipo)).toBeLessThan(30);
    expect(runs[1].preMoney).toBeGreaterThan(runs[0].preMoney);
  }
},120000);

test.runIf(sweep > 0)('active directors and upgraded floors support funded and independent IPOs',()=>{
  const rows=[];
  for(let i=0;i<Math.min(4,sweep);i++)for(const funded of [false,true]){
    try{
      const run=play(26072+i*3001,funded,origins[i],i%2===0?'balanced':'cautious',{manage:true,postDays:60});
      rows.push(run);
    }finally{
      vi.restoreAllMocks();
      vi.unstubAllGlobals();
    }
  }
  mkdirSync('output/system-review',{recursive:true});
  writeFileSync('output/system-review/managed-campaigns.json',JSON.stringify(rows,null,2));
  for(const r of rows){
    const detail=JSON.stringify(r);
    for(const k of ['directors','executives','grants','renewals','upgrades','delegated'])expect(r[k],k+' '+detail).toBeGreaterThan(0);
    expect(r.ipo,detail).toBeGreaterThan(r.campus);
    expect(r.ipo,detail).toBeLessThan(3600);
    expect(r.campus,detail).toBeGreaterThan(1450);
    expect(r.shortfalls,detail).toBe(0);
    expect(r.deals>0,detail).toBe(r.funded);
    expect(r.reloads,detail).toBe(7);
    expect(r.leaseReloads,detail).toBe(7);
  }
},180000);

// Replay the shortcut from the garage playthrough, including two $25k client
// jobs before the first payroll. Choose qualified applicants from the real pool.
function baylight(funded) {
  const {prompts}=begin(26072,funded,'maker',false,'Baylight Labs');
  function recruit(role,qualified) {
    const s=game();
    for(let i=0;i<80;i++) {
      const person=generateRandomEmployee(s.employees,role,{founder:s.founder,source:role==='researcher'?'network':'all'});
      if(qualified(person.skills) && s.hireCandidate(person))return person;
    }
    throw Error('No candidate for '+role);
  }
  function build(type,name,team,scope) {
    const t=projectTypes.find(t=>t.id===type);
    expect(game().unlockedProjectTypes).toContain(type);
    expect(game().addProject({id:type,name,type,team,progress:0,maxProgress:Math.round(t.baseTime*scope),
      quality:t.baseQuality+(scope>1?1:-1),marketAppeal:t.marketAppeal,complexity:t.complexity},t.baseCost)).toBe(true);
  }
  game().decideChapter(0,'independent');
  build('chatbot-basic','CounterTalk',[founderId],1.4);
  let researcher;
  let salesAt26;
  let voiceDay;
  for(let day=0;day<=110;day++){
    prompts();
    if(day===1){
      recruit('designer',s=>s.development>=5&&s.creativity>=3&&s.research>=2);
      game().decideChapter(1,'referrals');
      researcher=recruit('researcher',s=>s.research===5);
      game().startResearch('transformer-basics');
      game().installUpgrade('corner_1','coffee_corner');
    }
    if(day===1||day===14){
      const job=game().contracts.find(c=>c.stream===0&&c.status==='available');
      expect(job.reward).toBe(25000);
      expect(game().acceptContract(job.id)).toBe(true);
    }
    if(day===12){
      expect(game().shippedProducts[0]?.name).toBe('CounterTalk');
      game().respondToReviews(game().shippedProducts[0].id,'patch');
      game().decideChapter(2,'team');
    }
    if(game().researchPoints)game().boostResearch('transformer-basics');
    if(game().unlockedProjectTypes.includes('voice-ai')&&!game().projects.length&&game().shippedProducts.length===1)
      build('voice-ai','Baylight Voice',[founderId,researcher.id],.6);
    if(game().shippedProducts.length===2)voiceDay??=day;
    if(day===26){
      expect(game().totalContractsCompleted).toBe(2);
      salesAt26=game().totalRevenueEver;
      expect(salesAt26).toBeGreaterThanOrEqual(50000);
      expect(game().funding.deals.length).toBe(funded?1:0);
    }
    // Try signing every day, including after the day-27 payment.
    game().upgradeOfficeSize();
    if(game().office.size==='house')return {funded,salesAt26,voiceDay,move:day,paid:game().subscriptionHistory.filter(x=>x>=300).length};
    game().advanceDay();
    expect(game().daysPlayed).toBe(day+1);
    expect(game().debt).toBe(0);
  }
  throw Error('Baylight could not leave the garage');
}

test('the early two-contract route still needs a month of subscription income, even with seed funding',()=>{
  const rows=[];
  for(const funded of [false,true]){
    try{
      const run=baylight(funded);
      rows.push(run);
      expect(run.move).toBeGreaterThanOrEqual(60);
      expect(run.move).toBeGreaterThanOrEqual(run.voiceDay+28);
      expect(run.paid).toBeGreaterThanOrEqual(28);
    }finally{
      vi.restoreAllMocks();
      vi.unstubAllGlobals();
    }
  }
  if(sweep){
    mkdirSync('output/system-review',{recursive:true});
    writeFileSync('output/system-review/baylight.json',JSON.stringify(rows,null,2)+'\n');
  }
});
