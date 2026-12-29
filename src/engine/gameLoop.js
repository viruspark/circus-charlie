import { LOOP } from '../config.js';

/**
 * Fixed-timestep 60fps game loop with delta-time clamping and FPS tracking.
 */
export class GameLoop {
  /**
   * @param {{ update: (dt: number) => void, render: (alpha: number) => void }} callbacks
   */
  constructor({ update, render }) {
    this._update = update;
    this._render = render;

    this._running = false;
    this._rafId = null;
    this._lastTimestamp = 0;
    this._accumulator = 0;

    this._fps = LOOP.FIXED_FPS;
    this._fpsFrames = 0;
    this._fpsWindowStart = 0;
    this._totalTicks = 0;

    this._boundTick = this._tick.bind(this);
  }

  start() {
    if (this._running) return;
    this._running = true;
    this._lastTimestamp = performance.now();
    this._fpsWindowStart = this._lastTimestamp;
    this._fpsFrames = 0;
    this._accumulator = 0;
    this._rafId = requestAnimationFrame(this._boundTick);
  }

  stop() {
    if (!this._running) return;
    this._running = false;
    if (this._rafId !== null) {
      cancelAnimationFrame(this._rafId);
      this._rafId = null;
    }
  }

  /**
   * Resets accumulator (useful when returning from a hidden tab).
   */
  resetTiming() {
    this._lastTimestamp = performance.now();
    this._accumulator = 0;
  }

  getFps() {
    return this._fps;
  }

  getTotalTicks() {
    return this._totalTicks;
  }

  /**
   * @param {number} now
   */
  _tick(now) {
    if (!this._running) return;

    const rawDt = Math.max(0, (now - this._lastTimestamp) / 1000);
    this._lastTimestamp = now;

    // Clamp large pauses (tab switch, GC hiccup) to prevent spiral of death
    const clampedDt = Math.min(rawDt, LOOP.MAX_FRAME_DT);
    this._accumulator += clampedDt;

    let steps = 0;
    while (this._accumulator >= LOOP.FIXED_DT && steps < LOOP.MAX_STEPS_PER_FRAME) {
      this._update(LOOP.FIXED_DT);
      this._accumulator -= LOOP.FIXED_DT;
      this._totalTicks += 1;
      steps += 1;
    }

    // Discard leftover debt if hit max catch-up steps
    if (steps === LOOP.MAX_STEPS_PER_FRAME && this._accumulator > LOOP.FIXED_DT) {
      this._accumulator = 0;
    }

    const alpha = this._accumulator / LOOP.FIXED_DT;
    this._render(alpha);

    // Measure smoothed FPS every 500ms
    this._fpsFrames += 1;
    const fpsElapsed = now - this._fpsWindowStart;
    if (fpsElapsed >= 500) {
      this._fps = Math.round((this._fpsFrames * 1000) / fpsElapsed);
      this._fpsFrames = 0;
      this._fpsWindowStart = now;
    }

    this._rafId = requestAnimationFrame(this._boundTick);
  }
}
