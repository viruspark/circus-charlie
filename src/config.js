/**
 * Circus Charlie: Grand Encore — Phase 1 Configuration
 * Centralized constants for resolution, physics, difficulty, hitboxes, and color palette.
 */

export const DISPLAY = Object.freeze({
  WIDTH: 960,
  HEIGHT: 540,
  GROUND_Y: 432,
});

export const LOOP = Object.freeze({
  FIXED_FPS: 60,
  FIXED_DT: 1 / 60,
  MAX_FRAME_DT: 0.1,
  MAX_STEPS_PER_FRAME: 5,
});

export const INPUT = Object.freeze({
  JUMP_BUFFER_SEC: 0.1, // 100ms jump buffering
  COYOTE_TIME_SEC: 0.08, // 80ms coyote time
});

export const SCENES = Object.freeze({
  TITLE: 'TITLE',
  PLAYING: 'PLAYING',
  CLEAR: 'CLEAR',
  GAME_OVER: 'GAME_OVER',
});

export const PHYSICS = Object.freeze({
  GRAVITY: 1750, // px/s^2 — crisp, light parabolic arc
  JUMP_VELOCITY: -665, // px/s — ~126px peak height, ~0.76s airtime
  MOVE_FORWARD_SPEED: 220, // px/s
  MOVE_BACKWARD_SPEED: 150, // px/s
  AIR_FORWARD_SPEED: 245, // px/s — lively leap forward
  AIR_BACKWARD_SPEED: 145, // px/s
  AIR_CONTROL_ACCEL: 980, // px/s^2
});

export const GAMEPLAY = Object.freeze({
  INITIAL_LIVES: 3,
  INITIAL_BONUS: 5000,
  BONUS_TICK_INTERVAL_SEC: 0.2, // -10 pts every 0.2s (50 pts/sec)
  BONUS_TICK_AMOUNT: 10,
  HITBOX_INSET_RATIO: 0.18, // 18% inward forgiveness (within 15~20% target)
  HIT_FREEZE_SEC: 1.05,
  INVULNERABLE_SEC: 1.35,
  CLEAR_CELEBRATION_SEC: 1.1,
});

export const STAGE1 = Object.freeze({
  ID: 'stage1_lion',
  NUMBER: 1,
  NAME: 'FLAMING HOOP LION JUMP',
  TOTAL_METERS: 100,
  MARKER_STEP_METERS: 10,
  PIXELS_PER_METER: 64, // 100m = 6400px course
  PLAYER_SCREEN_ANCHOR_X: 250,
  PLAYER_WIDTH: 74,
  PLAYER_HEIGHT: 76,
  // Floor fire pots at 10m..90m checkpoints
  FIRE_POT_WIDTH: 44,
  FIRE_POT_HEIGHT: 56,
  // Flaming hoops
  LARGE_RING_RADIUS_X: 22,
  LARGE_RING_RADIUS_Y: 102,
  LARGE_RING_RIM_THICKNESS: 13,
  LARGE_RING_CENTER_Y: 278,
  SMALL_RING_RADIUS_X: 19,
  SMALL_RING_RADIUS_Y: 84,
  SMALL_RING_RIM_THICKNESS: 12,
  SMALL_RING_CENTER_Y: 286,
  MONEY_BAG_RADIUS: 15,
  // Finish podium
  PODIUM_WIDTH: 112,
  PODIUM_HEIGHT: 44,
});

export const DIFFICULTY = Object.freeze({
  LARGE_RING_SPEED: 150, // px/s leftward relative to world
  SMALL_RING_SPEED: 185, // px/s leftward relative to world
  RING_SPAWN_MIN_SEC: 2.25,
  RING_SPAWN_MAX_SEC: 3.1,
  SMALL_RING_EVERY_N: 3, // Every 3rd hoop is a small hoop carrying a money bag
  MIN_RING_CLEARANCE_X: 120, // Avoid unfair overlap right over a fire pot
});

export const SCORES = Object.freeze({
  LARGE_RING_PASS: 100,
  SMALL_RING_PASS: 200,
  MONEY_BAG_COLLECT: 500,
  FIRE_POT_JUMP: 200,
  STAGE_CLEAR_FLAT: 1000,
});

export const STORAGE_KEYS = Object.freeze({
  HIGH_SCORE: 'circus_charlie_grand_encore_high_score_v1',
});

export const PALETTE = Object.freeze({
  SKY_TOP: '#090e24',
  SKY_MID: '#141c42',
  SKY_BOTTOM: '#231c44',
  STAR: '#fff4cf',
  TENT_STRIPE_RED: '#b82538',
  TENT_STRIPE_CREAM: '#f3dfb6',
  TENT_TRIM_GOLD: '#f6c453',
  SPOTLIGHT: 'rgba(255, 232, 165, 0.08)',
  CROWD_STAND: '#171734',
  CROWD_ROW: '#22244a',
  CROWD_DOTS: ['#f2c14e', '#e85d75', '#6bc5d2', '#f7ede2', '#b388eb'],
  RAIL_WOOD: '#6e3424',
  RAIL_TRIM: '#f2b84b',
  ARENA_SAND_TOP: '#c98d4b',
  ARENA_SAND_BOTTOM: '#8d5528',
  ARENA_LANE: '#b4783a',
  SIGN_BOARD: '#1b1d36',
  SIGN_BORDER: '#f6c453',
  SIGN_TEXT: '#fff4d2',
  LION_BODY: '#e39a38',
  LION_BELLY: '#f4c77b',
  LION_MANE: '#963c18',
  LION_MANE_LIGHT: '#ba5224',
  CHARLIE_SUIT: '#d92f42',
  CHARLIE_SKIN: '#ffd5b3',
  CHARLIE_CAP: '#2b67c4',
  CHARLIE_TRIM: '#f8d264',
  POT_BODY: '#3b3c4f',
  POT_RIM: '#d99a3c',
  FIRE_OUTER: '#ff481f',
  FIRE_MID: '#ff9914',
  FIRE_CORE: '#fff3a1',
  RING_METAL: '#5e5d73',
  MONEY_BAG: '#f6c453',
  MONEY_BAG_SHADE: '#c68a1c',
  PODIUM_RED: '#c92a3e',
  PODIUM_GOLD: '#f6c453',
  POPUP_TEXT: '#fff3b0',
  POPUP_MONEY: '#7ef9ff',
});
