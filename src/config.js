import { PASTEL_PALETTE } from './assets/palette.js';

/**
 * 서커스 v2.0 코어 설정
 * 해상도, 물리 상수, 난이도, 점수, 히트박스 보정, 파스텔 팔레트 토큰을 관리합니다.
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
  JUMP_BUFFER_SEC: 0.1, // 100ms 점프 버퍼링
  COYOTE_TIME_SEC: 0.08, // 80ms 코요테 타임
});

export const SCENES = Object.freeze({
  TITLE: 'TITLE',
  PLAYING: 'PLAYING',
  CLEAR: 'CLEAR',
  GAME_OVER: 'GAME_OVER',
});

export const PHYSICS = Object.freeze({
  GRAVITY: 1750, // 경쾌한 포물선 중력
  JUMP_VELOCITY: -665, // 도약 속도
  MOVE_FORWARD_SPEED: 220,
  MOVE_BACKWARD_SPEED: 150,
  AIR_FORWARD_SPEED: 245,
  AIR_BACKWARD_SPEED: 145,
  AIR_CONTROL_ACCEL: 980,
});

export const GAMEPLAY = Object.freeze({
  INITIAL_LIVES: 3,
  INITIAL_BONUS: 5000,
  BONUS_TICK_INTERVAL_SEC: 0.2,
  BONUS_TICK_AMOUNT: 10,
  HITBOX_INSET_RATIO: 0.18, // 시각적 외곽선보다 18% 안쪽 관대한 판정
  HIT_FREEZE_SEC: 1.05,
  INVULNERABLE_SEC: 1.35,
  CLEAR_CELEBRATION_SEC: 1.1,
});

export const STAGE1 = Object.freeze({
  ID: 'stage1_lion',
  NUMBER: 1,
  NAME: '1막 · 사자 불고리 묘기',
  TOTAL_METERS: 100,
  MARKER_STEP_METERS: 10,
  PIXELS_PER_METER: 64,
  PLAYER_SCREEN_ANCHOR_X: 250,
  PLAYER_WIDTH: 74,
  PLAYER_HEIGHT: 76,
  FIRE_POT_WIDTH: 44,
  FIRE_POT_HEIGHT: 56,
  LARGE_RING_RADIUS_X: 22,
  LARGE_RING_RADIUS_Y: 102,
  LARGE_RING_RIM_THICKNESS: 13,
  LARGE_RING_CENTER_Y: 278,
  SMALL_RING_RADIUS_X: 19,
  SMALL_RING_RADIUS_Y: 84,
  SMALL_RING_RIM_THICKNESS: 12,
  SMALL_RING_CENTER_Y: 286,
  MONEY_BAG_RADIUS: 15,
  PODIUM_WIDTH: 116,
  PODIUM_HEIGHT: 46,
});

export const DIFFICULTY = Object.freeze({
  LARGE_RING_SPEED: 150,
  SMALL_RING_SPEED: 185,
  RING_SPAWN_MIN_SEC: 2.25,
  RING_SPAWN_MAX_SEC: 3.1,
  SMALL_RING_EVERY_N: 3,
  MIN_RING_CLEARANCE_X: 120,
});

export const SCORES = Object.freeze({
  LARGE_RING_PASS: 100,
  SMALL_RING_PASS: 200,
  MONEY_BAG_COLLECT: 500,
  FIRE_POT_JUMP: 200,
  STAGE_CLEAR_FLAT: 1000,
});

export const STORAGE_KEYS = Object.freeze({
  HIGH_SCORE: 'circus_v2_high_score',
});

export const PALETTE = PASTEL_PALETTE;
