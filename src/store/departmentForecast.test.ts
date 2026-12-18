import { expect, it } from 'vitest';
import { founderMember } from '../data/contributors';
import { defaultFounder } from '../data/founder';
import { useGameStore, type GameState } from './gameStore';
import { financeForecast, leaseTerms, recurringIncome } from './operations';

function gardenLoft(renew = false, expiry = 102): GameState {
  const state = useGameStore.getState();
  const employees = ['a','b','c'].map(id => ({ ...founderMember(defaultFounder), id, salary:5000 }));
  return {
    ...state, daysPlayed:100, companyPhase:'startup', currentDate:new Date(2024, 0, 29),
    employees, money:1000, debt:0,
    office:{ ...state.office, level:5, size:'medium', rent:5000, organization:{
      members:{ a:'sales', b:'sales', c:'sales' }, grants:{ sales:expiry }, renewals:renew ? ['sales'] : [],
    } },
    shippedProducts:[{ id:'p', name:'Orbit', dailyRevenue:5000, unlockedAt:'2024-01-01' }],
  };
}

it('keeps the final paid sales receipt, then removes its uplift from cash flow and payroll coverage', () => {
  const state = gardenLoft();
  const daily = recurringIncome(state);
  expect(daily).toBeGreaterThan(5000);
  const subscriptions = daily * 2 + 5000 * 28;
  expect(financeForecast(state)).toMatchObject({
    days:3, daily, subscriptions, renewals:0, net:subscriptions - 20_000,
    shortfall:20_000 - state.money - daily * 2 - 5000,
  });
});

it('renews an affordable program once and includes both its receipts and expense in net income', () => {
  const state = { ...gardenLoft(true), money:100_000 };
  const subscriptions = recurringIncome(state) * 30;
  expect(financeForecast(state)).toMatchObject({
    subscriptions, renewals:3000, net:subscriptions - 20_000 - 3000, shortfall:0,
  });
  expect(state.office.organization?.grants?.sales).toBe(102);
  expect(state.money).toBe(100_000);
});

it('drops a renewal that would consume the payroll reserve, including on payday', () => {
  expect(financeForecast(gardenLoft(true))).toEqual(financeForecast(gardenLoft()));
  // Enough to renew before payroll, too little after rent and wages are paid.
  const state = { ...gardenLoft(true, 103), money:10_000 };
  expect(financeForecast(state)).toMatchObject({
    subscriptions:recurringIncome(state) * 3 + 5000 * 27, renewals:0, shortfall:0,
  });
});

it('protects the salary of a prospective hire when testing a renewal', () => {
  const state = { ...gardenLoft(true), money:14_000 };
  expect(financeForecast(state).renewals).toBe(3000);
  expect(financeForecast(state, 0, 2000).renewals).toBe(0);
  expect(financeForecast(state, 2000).renewals).toBe(0);
});

it('counts a renewal on the last forecast day, after the last prepaid receipt', () => {
  const state = { ...gardenLoft(true, 130), money:100_000 };
  expect(financeForecast(state)).toMatchObject({
    subscriptions:recurringIncome(state) * 30, renewals:3000,
  });
});

it('uses the post-expiry rate for a 31st day without adding it to 30-day net', () => {
  const state = gardenLoft(false, 130);
  state.currentDate = new Date(2024, 0, 1);
  state.office.rent = 150_000;
  const subscriptions = recurringIncome(state) * 30;
  expect(financeForecast(state)).toMatchObject({
    days:31, subscriptions, net:subscriptions - 165_000,
    shortfall:165_000 - state.money - subscriptions - 5000,
  });
});

it('stops renewals when staff are missing or debt remains after the due date receipt', () => {
  const state = { ...gardenLoft(true), money:100_000 };
  expect(financeForecast({ ...state, employees:[] })).toMatchObject({ renewals:0, subscriptions:150_000 });
  expect(financeForecast({ ...state, debt:10_000 })).toMatchObject({
    renewals:0, subscriptions:recurringIncome(state) * 2 + 5000 * 28,
  });
});

it('reserves the next rent using only paid sales days at the new office support level', () => {
  const state = { ...gardenLoft(true), money:100_000 };
  // Skyline unlocks Customer Success. An unstaffed partner reduces the bonus to 60%.
  const skylineDaily = Math.floor(5000 * (1 + .032 * .4 * .6));
  const reserve = 15_000 + 15_000 - 2 * skylineDaily - 5000;
  const terms = leaseTerms(state);
  expect(terms).toMatchObject({ daily:recurringIncome(state), reserve });
  expect(terms?.checks.at(-1)?.target).toBe((terms?.next.upgradeCost ?? 0) + reserve);
  expect(state.office.organization?.renewals).toEqual(['sales']);
});

it('retains the simple payroll and debt projection without departments', () => {
  const state = gardenLoft();
  state.office.organization = undefined;
  state.debt = 9000;
  expect(financeForecast(state, 500, 700)).toMatchObject({
    daily:5000, payroll:15_700, subscriptions:150_000, renewals:0, net:129_300,
    shortfall:20_700 + 500 - 1000 - 15_000 + 5000,
  });
  expect(leaseTerms(state)?.reserve).toBe(15_000);
});
