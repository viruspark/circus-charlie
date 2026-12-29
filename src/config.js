import { PASTEL_PALETTE } from './assets/palette.js';

/**
 * 서커스 v3.0 코어 설정
 * 실제 일러스트 PNG 에셋 크기, 물리/공중 묘기/쇼타임 피버/판정 상수를 중앙 관리합니다.
 */

export const DISPLAY = Object.freeze({
  WIDTH: 960,
  HEIGHT: 540,
  GROUND_Y: 472, // bg_stage1.png 모래 주로 중앙 하단 라인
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
  GRAVITY: 1760,
  JUMP_VELOCITY: -680, // 경쾌하고 높은 포물선 점프
  AIR_TRICK_VELOCITY: -510, // 공중 묘기 2단 도약
  AIR_TRICK_SPIN_SEC: 0.42, // 360도 공중 묘기 회전 시간
  MOVE_FORWARD_SPEED: 235,
  MOVE_BACKWARD_SPEED: 155,
  AIR_FORWARD_SPEED: 260,
  AIR_BACKWARD_SPEED: 150,
  AIR_CONTROL_ACCEL: 1050,
  SHOWTIME_SPEED_MULT: 1.32,
});

export const GAMEPLAY = Object.freeze({
  INITIAL_LIVES: 3,
  INITIAL_BONUS: 5000,
  BONUS_TICK_INTERVAL_SEC: 0.2,
  BONUS_TICK_AMOUNT: 10,
  HITBOX_INSET_RATIO: 0.18, // 시각적 외곽선 대비 18% 관대한 판정
  HIT_FREEZE_SEC: 1.0,
  INVULNERABLE_SEC: 1.4,
  CLEAR_CELEBRATION_SEC: 1.25,
  PERFECT_HITSTOP_SEC: 0.06, // 완벽 통과 시 0.06초 히트스톱
  PERFECT_CENTER_TOLERANCE: 40, // 불고리 중앙 완벽 통과 허용 오차(px)
  COMBO_TIMEOUT_SEC: 3.2,
  SHOWTIME_MAX_GAUGE: 100,
  SHOWTIME_DURATION_SEC: 5.0,
  SHOWTIME_STAR_GAIN: 9,
  SHOWTIME_HOOP_GAIN: 14,
  SHOWTIME_PERFECT_GAIN: 24,
  SHOWTIME_TRICK_GAIN: 12,
});

export const STAGE1 = Object.freeze({
  ID: 'stage1_lion',
  NUMBER: 1,
  NAME: '1막 · 사자 불고리 묘기',
  TOTAL_METERS: 100,
  MARKER_STEP_METERS: 10,
  PIXELS_PER_METER: 68, // 100m = 6800px 코스
  PLAYER_SCREEN_ANCHOR_X: 245,
  PLAYER_DRAW_SIZE: 138,
  PLAYER_HIT_WIDTH: 76,
  PLAYER_HIT_HEIGHT: 78,
  // 불항아리 (obstacle_pot.png)
  FIRE_POT_DRAW_SIZE: 92,
  FIRE_POT_HIT_WIDTH: 46,
  FIRE_POT_HIT_HEIGHT: 56,
  // 바닥 지지형 입체 불고리 (obstacle_hoop.png)
  LARGE_HOOP_SIZE: 288,
  SMALL_HOOP_SIZE: 248,
  HOOP_HOLE_TOP_RATIO: 0.24,
  HOOP_HOLE_BOTTOM_RATIO: 0.74,
  HOOP_RIM_HIT_WIDTH: 26,
  HOOP_RIM_HIT_HEIGHT: 28,
  // 날개 달린 황금 별 (item_star.png)
  STAR_DRAW_SIZE: 46,
  STAR_PICKUP_RADIUS: 28,
  // 100m 도착 시상대
  PODIUM_WIDTH: 126,
  PODIUM_HEIGHT: 48,
});

export const DIFFICULTY = Object.freeze({
  LARGE_RING_SPEED: 148,
  SMALL_RING_SPEED: 182,
  RING_SPAWN_MIN_SEC: 2.35,
  RING_SPAWN_MAX_SEC: 3.2,
  SMALL_RING_EVERY_N: 3,
  MIN_RING_CLEARANCE_X: 140,
});

export const SCORES = Object.freeze({
  STAR_BASE: 50,
  STAR_COMBO_STEP: 10,
  AIR_TRICK_BONUS: 150,
  LARGE_RING_PASS: 100,
  SMALL_RING_PASS: 200,
  PERFECT_RING_BONUS: 300,
  FIRE_POT_JUMP: 200,
  SHOWTIME_SMASH: 250,
  STAGE_CLEAR_FLAT: 1000,
});

export const STORAGE_KEYS = Object.freeze({
  HIGH_SCORE: 'circus_v3_high_score',
});

export const PALETTE = PASTEL_PALETTE;
