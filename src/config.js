import { PASTEL_PALETTE } from './assets/palette.js';

/**
 * 서커스 코어 설정 — knowledge/animation_rules.md 수치 기준 반영
 * 원작 방식(좌우 이동 + 단일 점프)과 3단 패럴랙스, 2프레임 달리기,
 * 스쿼시 앤 스트레치·히트스톱·카메라 흔들림 수치를 정의합니다.
 */

export const DISPLAY = Object.freeze({
  WIDTH: 960,
  HEIGHT: 540,
  GROUND_Y: 468, // bg_ground.png 모래 트랙 중앙 발바닥 접지 라인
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
  JUMP_VELOCITY: -680, // 경쾌한 단일 점프 포물선
  MOVE_FORWARD_SPEED: 235,
  MOVE_BACKWARD_SPEED: 155,
  AIR_FORWARD_SPEED: 260,
  AIR_BACKWARD_SPEED: 150,
  AIR_CONTROL_ACCEL: 1050,
});

export const ANIMATION_RULES = Object.freeze({
  // 달리기 바운스 (2프레임 교차: 0.14s 간격, 전체 주기 0.28s)
  RUN_CYCLE_SEC: 0.28,
  RUN_FRAME_STEP_SEC: 0.14,
  RUN_BOUNCE_PX: 6,
  RUN_TILT_DEG: 2.5,

  // 점프 이륙 스트레치 (0.10s)
  TAKEOFF_SEC: 0.1,
  TAKEOFF_SCALE_X: 0.9,
  TAKEOFF_SCALE_Y: 1.14,
  TAKEOFF_TILT_DEG: -8,

  // 체공 정점 (Apex)
  APEX_VY_THRESHOLD: 130,
  APEX_SCALE_X: 1.02,
  APEX_SCALE_Y: 0.98,

  // 착지 스쿼시 (0.12s 유지 후 0.10s 탄성 복귀)
  LAND_SQUASH_SEC: 0.12,
  LAND_RECOVER_SEC: 0.1,
  LAND_SCALE_X: 1.18,
  LAND_SCALE_Y: 0.84,

  // 히트스톱 & 화면 흔들림
  PERFECT_HITSTOP_SEC: 0.06,
  PERFECT_SHAKE_PX: 3,
  PERFECT_SHAKE_SEC: 0.12,
  HIT_HITSTOP_SEC: 0.12,
  HIT_SHAKE_PX: 9,
  HIT_SHAKE_SEC: 0.24,

  // 배경 3단 패럴랙스 속도 비율
  PARALLAX_SKY: 0.15,
  PARALLAX_MID: 0.45,
  PARALLAX_GROUND: 1.0,
});

export const GAMEPLAY = Object.freeze({
  INITIAL_LIVES: 3,
  INITIAL_BONUS: 5000,
  BONUS_TICK_INTERVAL_SEC: 0.2,
  BONUS_TICK_AMOUNT: 10,
  HITBOX_INSET_RATIO: 0.18, // 외곽 대비 18% 축소 (15~20% 기준)
  HIT_FREEZE_SEC: 1.0,
  INVULNERABLE_SEC: 1.4,
  CLEAR_CELEBRATION_SEC: 1.25,
  PERFECT_CENTER_TOLERANCE: 40,
  COMBO_TIMEOUT_SEC: 3.2,
});

export const STAGE1 = Object.freeze({
  ID: 'stage1_lion',
  NUMBER: 1,
  NAME: '1막 · 사자 불고리 묘기',
  TOTAL_METERS: 100,
  MARKER_STEP_METERS: 10,
  PIXELS_PER_METER: 68,
  PLAYER_SCREEN_ANCHOR_X: 245,
  PLAYER_DRAW_SIZE: 136,
  PLAYER_HIT_WIDTH: 76,
  PLAYER_HIT_HEIGHT: 78,
  FIRE_POT_DRAW_SIZE: 90,
  FIRE_POT_HIT_WIDTH: 46,
  FIRE_POT_HIT_HEIGHT: 56,
  LARGE_HOOP_SIZE: 286,
  SMALL_HOOP_SIZE: 246,
  HOOP_HOLE_TOP_RATIO: 0.24,
  HOOP_HOLE_BOTTOM_RATIO: 0.74,
  HOOP_RIM_HIT_WIDTH: 26,
  HOOP_RIM_HIT_HEIGHT: 28,
  STAR_DRAW_SIZE: 46,
  STAR_PICKUP_RADIUS: 28,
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
  LARGE_RING_PASS: 100,
  SMALL_RING_PASS: 200,
  PERFECT_RING_BONUS: 300,
  FIRE_POT_JUMP: 200,
  STAGE_CLEAR_FLAT: 1000,
});

export const STORAGE_KEYS = Object.freeze({
  HIGH_SCORE: 'circus_v3_high_score',
});

export const PALETTE = PASTEL_PALETTE;
