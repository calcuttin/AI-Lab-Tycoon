import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { generateDailyChallenge, generateWeeklyChallenge } from '../data/challenges';
import { getChallengeNotifications } from '../store/gameStore';
import { emitNotification, showNotification } from '../systems/feedback';
import NotificationToast from './NotificationToast';

it('groups fast challenge awards, keeps warnings and resets the dismissal timer on each payout', () => {
  vi.useFakeTimers();
  const host = document.createElement('div');
  const root = createRoot(host);
  try {
    act(() => root.render(<NotificationToast />));
    const [daily, weekly] = getChallengeNotifications(true, true, generateDailyChallenge(0), generateWeeklyChallenge(0));
    act(() => {
      emitNotification(daily);
      emitNotification(weekly);
      showNotification('Rent due', 'error', 6_000);
    });
    expect(host.textContent).toContain(daily.message);
    act(() => { vi.advanceTimersByTime(2_500); });
    act(() => {
      for (let i = 0; i < 8; i++) emitNotification(daily);
      emitNotification(weekly);
    });
    act(() => { vi.advanceTimersByTime(1_500); });
    expect(host.querySelectorAll('[role="status"]')).toHaveLength(2);
    expect(host.textContent).toContain('9 daily challenges · +$1,125');
    expect(host.textContent).toContain('2 weekly challenges · +$2,400');
    expect(host.querySelector('[role="alert"]')?.textContent).toBe('Rent due');
    act(() => { vi.advanceTimersByTime(1_500); });
    expect(host.textContent).not.toContain('daily');
    expect(host.textContent).toContain('weekly');
    act(() => { vi.advanceTimersByTime(1_000); });
    expect(host.childElementCount).toBe(0);
  } finally {
    act(() => root.unmount());
    vi.useRealTimers();
  }
});
