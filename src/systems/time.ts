import { useGameStore } from '../store/gameStore';

export class TimeSystem {
  private timerId: ReturnType<typeof setInterval> | null = null;

  start() {
    this.stop();
    const { gameSpeed, isPaused } = useGameStore.getState();
    if (isPaused || !gameSpeed) return;

    // GameScreen restarts this timer on speed changes. Check for blocking UI
    // once per game day, without polling at the renderer's frame rate.
    this.timerId = setInterval(() => {
      if (document.hidden || document.querySelector('dialog[open]')) return;
      useGameStore.getState().advanceDay();
    }, 1000 / gameSpeed);
  }

  stop() {
    if (this.timerId === null) return;
    clearInterval(this.timerId);
    this.timerId = null;
  }
}

let timeSystemInstance: TimeSystem | null = null;

export const getTimeSystem = () => {
  if (!timeSystemInstance) {
    timeSystemInstance = new TimeSystem();
  }
  return timeSystemInstance;
};
