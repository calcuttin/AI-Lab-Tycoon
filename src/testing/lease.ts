import { useGameStore } from '../store/gameStore';
import { defaultFounder } from '../data/founder';
import { founderMember } from '../data/contributors';
import { projectTypes } from '../data/projectTypes';

// Fixtures for tests of furniture, hot reload and relocation charges. Supply
// operating history while the lease is checked, then restore the scene's cast.
export function moveEstablishedCompany() {
  const { employees, shippedProducts, daysPlayed, leaseStart, totalRevenueEver, subscriptionHistory } = useGameStore.getState();
  useGameStore.setState({
    daysPlayed: leaseStart + 500,
    totalRevenueEver: 50_000_000,
    subscriptionHistory: Array(30).fill(2000),
    employees: Array.from({length:42},(_,i)=>({...founderMember(defaultFounder),id:'staff-'+i})),
    shippedProducts: projectTypes.map(t=>({ id:t.id, type:t.id, name:t.name, dailyRevenue:2000, unlockedAt:'2024-01-01' })),
  });
  useGameStore.getState().upgradeOfficeSize();
  useGameStore.setState({employees,shippedProducts,daysPlayed,leaseStart,totalRevenueEver,subscriptionHistory});
  useGameStore.getState().saveGame();
}
