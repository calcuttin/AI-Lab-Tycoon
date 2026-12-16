import { useGameStore } from '../store/gameStore';

export class TimeSystem {
  private timerId: ReturnType<typeof setInterval> | null = null;
  private elapsed = 0;
  private date?: Date;
  private indicator: HTMLProgressElement | null = null;

  setIndicator(element: HTMLProgressElement | null) {
    this.indicator = element;
    if (element) element.value = this.elapsed;
  }

  start() {
    this.stop();
    const { gameSpeed, isPaused, currentDate, daySeconds } = useGameStore.getState();
    if (this.date !== currentDate) this.elapsed = 0;
    this.date = currentDate;
    if (isPaused || !gameSpeed) return;

    // Preserve progress across speed changes, modals and pauses. Hidden tabs
    // never catch up. Only the small progress element needs a sub-day update.
    const ticks = 4 * daySeconds / gameSpeed;
    this.timerId = setInterval(() => {
      if (document.hidden || document.querySelector('dialog[open]')) return;
      const game = useGameStore.getState();
      if (game.isPaused || game.activeEvent || game.activeStoryMilestone || game.monthlyReport ||
          game.meetingOpen || game.conversationId) return;
      this.elapsed += 1 / ticks;
      if (this.elapsed >= 1 - 1e-8) {
        this.elapsed = 0;
        game.advanceDay();
        this.date = useGameStore.getState().currentDate;
      }
      if (this.indicator) this.indicator.value = this.elapsed;
    }, 250);
  }

  stop() {
    if (this.timerId === null) return;
    clearInterval(this.timerId);
    this.timerId = null;
  }
}

let timeSystemInstance: TimeSystem | null = null;

export const getTimeSystem = () => {
  if (!timeSystemInstance) timeSystemInstance = new TimeSystem();
  return timeSystemInstance;
};
