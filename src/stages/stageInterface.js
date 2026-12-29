/**
 * Shared Stage Contract for Circus Charlie: Grand Encore.
 * Every stage module (Stage 1 Lion, Stage 2 Tightrope, etc.) implements this interface
 * so src/main.js can orchestrate transitions without stage-specific coupling.
 */

/**
 * @typedef {Object} StageContext
 * @property {number} score
 * @property {number} highScore
 * @property {number} lives
 * @property {(points: number, reason?: string) => void} addScore
 * @property {() => number} loseLife
 * @property {(bonusRemaining: number) => void} onStageClear
 * @property {() => void} onGameOver
 */

/**
 * @typedef {Object} StageHudSnapshot
 * @property {number} stageNumber
 * @property {string} stageName
 * @property {number} distanceMeters
 * @property {number} totalMeters
 * @property {number} bonus
 */

export class BaseStage {
  /**
   * @param {{ id: string, number: number, name: string }} meta
   */
  constructor({ id, number, name }) {
    this.id = id;
    this.number = number;
    this.name = name;
  }

  /**
   * Called once when the stage is mounted or started fresh.
   * @param {StageContext} _context
   */
  init(_context) {
    throw new Error(`${this.constructor.name}.init() must be implemented`);
  }

  /**
   * Resets stage state for a fresh run.
   * @param {StageContext} _context
   */
  reset(_context) {
    throw new Error(`${this.constructor.name}.reset() must be implemented`);
  }

  /**
   * Fixed-timestep update.
   * @param {number} _dt
   * @param {import('../engine/input.js').InputManager} _input
   * @param {StageContext} _context
   */
  update(_dt, _input, _context) {
    throw new Error(`${this.constructor.name}.update() must be implemented`);
  }

  /**
   * Renders the stage onto the 960x540 Canvas 2D context.
   * @param {CanvasRenderingContext2D} _ctx
   * @param {number} _alpha
   */
  render(_ctx, _alpha) {
    throw new Error(`${this.constructor.name}.render() must be implemented`);
  }

  /**
   * Returns values displayed by the shared HUD.
   * @returns {StageHudSnapshot}
   */
  getHudState() {
    throw new Error(`${this.constructor.name}.getHudState() must be implemented`);
  }

  /**
   * Optional ambient animation update while in title/clear/gameover screens.
   * @param {number} _dt
   */
  updateAmbient(_dt) {}

  /**
   * Cleanup hook when switching stages.
   */
  destroy() {}
}

/**
 * Validates that a stage instance fulfills the stage interface contract.
 * @param {unknown} stage
 */
export function assertValidStage(stage) {
  const requiredMethods = ['init', 'reset', 'update', 'render', 'getHudState'];
  if (!stage || typeof stage !== 'object') {
    throw new TypeError('Stage must be an object implementing BaseStage.');
  }
  for (const method of requiredMethods) {
    if (typeof stage[method] !== 'function') {
      throw new TypeError(`Stage is missing required method: ${method}()`);
    }
  }
}
