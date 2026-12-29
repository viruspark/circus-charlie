import {
  ANIMATION_RULES,
  DIFFICULTY,
  DISPLAY,
  GAMEPLAY,
  PALETTE,
  PHYSICS,
  SCORES,
  STAGE1,
} from '../config.js';
import { getLoadedAssets } from '../assets/imageLoader.js';
import { applyStorybookStroke } from '../assets/palette.js';
import { BaseStage } from './stageInterface.js';

const TOTAL_COURSE_PX = STAGE1.TOTAL_METERS * STAGE1.PIXELS_PER_METER;
const MIN_CAMERA_X = -120;
const MAX_CAMERA_X = TOTAL_COURSE_PX - 620;
const DEG_TO_RAD = Math.PI / 180;
const SPARKLE_COLORS = ['#FF8DA1', '#FFE074', '#89E3C6', '#8FD0FF', '#D2B8FF', '#FFA86A'];

function shrinkRect(x, y, w, h, ratio = GAMEPLAY.HITBOX_INSET_RATIO) {
  const dx = w * ratio * 0.5;
  const dy = h * ratio * 0.5;
  return {
    x: x + dx,
    y: y + dy,
    w: Math.max(1, w - dx * 2),
    h: Math.max(1, h - dy * 2),
  };
}

function rectsOverlap(a, b) {
  return (
    a.x < b.x + b.w &&
    a.x + a.w > b.x &&
    a.y < b.y + b.h &&
    a.y + a.h > b.y
  );
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

/**
 * 1막 · 사자 불고리 묘기
 * - 3단 패럴랙스 배경: 원경 bg_sky(0.15x) / 중경 bg_mid(0.45x) / 근경 bg_ground(1.0x)
 * - 2프레임 달리기 교차 (player_run.png ↔ player_run_2.png, 0.14s 간격 / 0.28s 주기)
 * - knowledge/animation_rules.md 수치 기준 적용 (바운스·이륙 스트레치·정점·착지 스쿼시·히트스톱·흔들림)
 * - 원작 방식(좌우 이동 + 단일 점프) 복원: 이단점프·피버(쇼타임) 제거
 */
export class Stage1Lion extends BaseStage {
  constructor() {
    super({
      id: STAGE1.ID,
      number: STAGE1.NUMBER,
      name: STAGE1.NAME,
    });

    this.time = 0;
    this.cameraX = MIN_CAMERA_X;
    this.ambientScrollX = 0;
    this.bonus = GAMEPLAY.INITIAL_BONUS;
    this.bonusTickAccum = 0;

    this.phase = 'playing'; // 'playing' | 'hit' | 'clearing' | 'cleared'
    this.phaseTimer = 0;

    this.combo = 0;
    this.comboTimer = 0;

    // 히트스톱 & 카메라 흔들림 & 미세 줌 펀치
    this.hitstopTimer = 0;
    this.cameraZoom = 1;
    this.shakeAmp = 0;
    this.shakeTimer = 0;
    this.shakeDuration = 0;

    this.player = this._createInitialPlayer();

    this.firePots = [];
    this.rings = [];
    this.stars = [];
    this.popups = [];
    this.afterimages = [];
    this.particles = [];
    this.ringWaves = [];
    this.confetti = this._createAmbientConfetti();

    this.ringSpawnTimer = 1.5;
    this.ringSpawnCount = 0;
    this.runDustTimer = 0;
    this.trailTimer = 0;
    this.emberTimer = 0;

    this.stats = this._createInitialStats();
    this._resetEntities();
  }

  _createInitialPlayer() {
    return {
      worldX: 0,
      y: DISPLAY.GROUND_Y,
      vx: 0,
      vy: 0,
      grounded: true,
      facing: 1,
      runTimer: 0, // 초 단위 달리기 사이클 (0.28s 주기, 0.14s 프레임 교차)
      runFrame: 0, // 0: player_run.png, 1: player_run_2.png
      invulnTimer: 0,
      takeoffTimer: 0, // 이륙 스트레치 0.10s
      landSquashTimer: 0, // 착지 스쿼시 0.12s
      landRecoverTimer: 0, // 탄성 복귀 0.10s
      scaleX: 1,
      scaleY: 1,
      tiltRad: 0,
    };
  }

  _createInitialStats() {
    return {
      ringsCleared: 0,
      perfectPasses: 0,
      smallRingsCleared: 0,
      starsCollected: 0,
      firePotsCleared: 0,
      hitsTaken: 0,
      maxCombo: 0,
    };
  }

  _createAmbientConfetti() {
    const items = [];
    for (let i = 0; i < 20; i += 1) {
      items.push({
        x: (i * 79) % DISPLAY.WIDTH,
        y: (i * 43) % (DISPLAY.GROUND_Y - 50),
        vx: -16 - (i % 4) * 7,
        vy: 14 + (i % 3) * 8,
        size: 5 + (i % 3) * 2,
        rot: i * 0.7,
        vRot: (i % 2 === 0 ? 1 : -1) * (1.6 + (i % 3)),
        color: SPARKLE_COLORS[i % SPARKLE_COLORS.length],
      });
    }
    return items;
  }

  init(_context) {
    this.reset(_context);
  }

  reset(_context) {
    this.time = 0;
    this.cameraX = MIN_CAMERA_X;
    this.bonus = GAMEPLAY.INITIAL_BONUS;
    this.bonusTickAccum = 0;
    this.phase = 'playing';
    this.phaseTimer = 0;

    this.combo = 0;
    this.comboTimer = 0;
    this.hitstopTimer = 0;
    this.cameraZoom = 1;
    this.shakeAmp = 0;
    this.shakeTimer = 0;
    this.shakeDuration = 0;

    this.player = this._createInitialPlayer();
    this.stats = this._createInitialStats();
    this._resetEntities();
  }

  _resetEntities() {
    this.firePots = [];
    this.stars = [];

    for (
      let meter = STAGE1.MARKER_STEP_METERS;
      meter < STAGE1.TOTAL_METERS;
      meter += STAGE1.MARKER_STEP_METERS
    ) {
      const potX = meter * STAGE1.PIXELS_PER_METER;
      this.firePots.push({
        meter,
        worldX: potX,
        width: STAGE1.FIRE_POT_HIT_WIDTH,
        height: STAGE1.FIRE_POT_HIT_HEIGHT,
        airbornePass: false,
        scored: false,
      });

      this._spawnStarArc(potX, DISPLAY.GROUND_Y - 42, 165, 118, 5);
    }

    this._spawnStarArc(5 * STAGE1.PIXELS_PER_METER, DISPLAY.GROUND_Y - 40, 150, 108, 4);

    this.rings = [];
    this.popups = [];
    this.afterimages = [];
    this.particles = [];
    this.ringWaves = [];
    this.ringSpawnTimer = 1.65;
    this.ringSpawnCount = 0;
    this.runDustTimer = 0;
    this.trailTimer = 0;
    this.emberTimer = 0;
  }

  _spawnStarArc(centerX, baseY, spanX, peakHeight, count) {
    for (let i = 0; i < count; i += 1) {
      const t = count === 1 ? 0.5 : i / (count - 1);
      const x = centerX + (t - 0.5) * spanX;
      const arc = 4 * t * (1 - t);
      const y = baseY - arc * peakHeight;
      this.stars.push({
        worldX: x,
        y,
        baseY: y,
        phase: i * 0.65,
        collected: false,
        collectAnim: 0,
      });
    }
  }

  updateAmbient(dt, isTitle = false) {
    this.time += dt;
    this._updateAmbientConfetti(dt);
    this._updateParticles(dt);
    this._updatePopups(dt);
    this._updateRingWaves(dt);
    this._updateCameraEffects(dt);

    if (isTitle) {
      this.ambientScrollX += 115 * dt;
      this.player.runTimer += dt;
      this.player.runFrame =
        Math.floor(this.player.runTimer / ANIMATION_RULES.RUN_FRAME_STEP_SEC) % 2;
      this.runDustTimer -= dt;
      if (this.runDustTimer <= 0) {
        this.runDustTimer = 0.16;
        this._emitDust(this.ambientScrollX + 240, DISPLAY.GROUND_Y, 2);
      }
    }
  }

  update(dt, input, context) {
    this.time += dt;
    this._updateCameraEffects(dt);
    this._updateAmbientConfetti(dt);
    this._updateParticles(dt);
    this._updateRingWaves(dt);
    this._updateAfterimages(dt);
    this._updatePopups(dt);

    // 히트스톱 (완벽 통과 0.06s, 피격 0.12s)
    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      return;
    }

    if (this.phase === 'hit') {
      this.phaseTimer -= dt;
      if (this.phaseTimer <= 0) {
        const remainingLives = context.loseLife();
        if (remainingLives <= 0) {
          context.onGameOver();
          return;
        }
        this._respawnAtCheckpoint(input);
      }
      return;
    }

    if (this.phase === 'clearing') {
      this.phaseTimer -= dt;
      const podiumTopY = DISPLAY.GROUND_Y - STAGE1.PODIUM_HEIGHT;
      this.player.worldX += (TOTAL_COURSE_PX - this.player.worldX) * Math.min(1, dt * 8);
      this.player.y += (podiumTopY - this.player.y) * Math.min(1, dt * 10);
      this.player.vx = 0;
      this.player.vy = 0;
      this.player.grounded = true;
      this.player.scaleX = 1;
      this.player.scaleY = 1;
      this.player.tiltRad = 0;
      this._updateCamera();

      if (Math.random() < 0.35) {
        this._emitSparkles(
          this.player.worldX + (Math.random() - 0.5) * 140,
          this.player.y - 60 - Math.random() * 80,
          4
        );
      }

      if (this.phaseTimer <= 0) {
        this.phase = 'cleared';
        context.addScore(SCORES.STAGE_CLEAR_FLAT, 'stage_clear');
        context.audio?.playClear();
        context.onStageClear(this.bonus);
      }
      return;
    }

    if (this.phase === 'cleared') {
      return;
    }

    // 1. 입력 타이머 (점프 버퍼 100ms, 코요테 타임 80ms)
    input.update(dt, this.player.grounded);

    // 2. 별 연속 콤보 타이머
    if (this.combo > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) {
        this.combo = 0;
      }
    }

    // 3. 보너스 타이머 감소
    this.bonusTickAccum += dt;
    while (this.bonusTickAccum >= GAMEPLAY.BONUS_TICK_INTERVAL_SEC) {
      this.bonusTickAccum -= GAMEPLAY.BONUS_TICK_INTERVAL_SEC;
      this.bonus = Math.max(0, this.bonus - GAMEPLAY.BONUS_TICK_AMOUNT);
      if (this.bonus === 0) {
        this._triggerHit('시간 초과!', context);
        return;
      }
    }

    if (this.player.invulnTimer > 0) {
      this.player.invulnTimer = Math.max(0, this.player.invulnTimer - dt);
    }

    // 4. 플레이어 이동 & 단일 점프 물리 & 탄성 애니메이션
    this._updatePlayerPhysics(dt, input, context);
    this._updatePlayerAnimation(dt);
    this._updateCamera();

    // 5. 100m 완주 판정
    if (this.player.worldX >= TOTAL_COURSE_PX - 22) {
      this.phase = 'clearing';
      this.phaseTimer = GAMEPLAY.CLEAR_CELEBRATION_SEC;
      this.rings = [];
      this._emitSparkles(this.player.worldX, this.player.y - 70, 20);
      this._spawnPopup(this.player.worldX, this.player.y - 125, '무대 완주!', '#FFE074', 24);
      return;
    }

    // 6. 황금 별, 입체 불고리, 불항아리, 불티 파티클 업데이트
    this._updateStars(dt, context);
    this._updateRings(dt, context);
    this._updateFirePots(context);
    this._emitObstacleEmbers(dt);
  }

  _triggerScreenShake(ampPx, durationSec) {
    this.shakeAmp = ampPx;
    this.shakeDuration = durationSec;
    this.shakeTimer = durationSec;
  }

  _updateCameraEffects(dt) {
    this.cameraZoom += (1 - this.cameraZoom) * Math.min(1, dt * 10);
    if (this.shakeTimer > 0) {
      this.shakeTimer = Math.max(0, this.shakeTimer - dt);
    }
  }

  _updatePlayerPhysics(dt, input, context) {
    const axis = input.getHorizontalAxis();

    if (this.player.grounded) {
      if (axis > 0) {
        this.player.vx = PHYSICS.MOVE_FORWARD_SPEED;
        this.player.facing = 1;
      } else if (axis < 0) {
        this.player.vx = -PHYSICS.MOVE_BACKWARD_SPEED;
        this.player.facing = -1;
      } else {
        this.player.vx = 0;
      }
    } else {
      let targetVx = this.player.vx;
      if (axis > 0) {
        targetVx = PHYSICS.AIR_FORWARD_SPEED;
        this.player.facing = 1;
      } else if (axis < 0) {
        targetVx = -PHYSICS.AIR_BACKWARD_SPEED;
        this.player.facing = -1;
      }
      const delta = targetVx - this.player.vx;
      const maxStep = PHYSICS.AIR_CONTROL_ACCEL * dt;
      if (Math.abs(delta) <= maxStep) {
        this.player.vx = targetVx;
      } else {
        this.player.vx += Math.sign(delta) * maxStep;
      }
    }

    // 원작과 동일한 단일 점프 (착지 전 재점프 불가, 100ms 버퍼링 + 80ms 코요테 타임)
    if (input.consumeJump(this.player.grounded)) {
      this.player.vy = PHYSICS.JUMP_VELOCITY;
      this.player.grounded = false;
      this.player.takeoffTimer = ANIMATION_RULES.TAKEOFF_SEC;
      this.player.landSquashTimer = 0;
      this.player.landRecoverTimer = 0;
      this._emitDust(this.player.worldX, DISPLAY.GROUND_Y, 6);
      this._emitSparkles(this.player.worldX, DISPLAY.GROUND_Y - 18, 5);
      context.audio?.playJump();
      if (axis > 0) {
        this.player.vx = PHYSICS.AIR_FORWARD_SPEED;
      } else if (axis < 0) {
        this.player.vx = -PHYSICS.AIR_BACKWARD_SPEED;
      }
    }

    // 위치 적분
    this.player.worldX += this.player.vx * dt;
    this.player.worldX = clamp(this.player.worldX, 0, TOTAL_COURSE_PX);

    if (!this.player.grounded) {
      this.player.vy += PHYSICS.GRAVITY * dt;
      this.player.y += this.player.vy * dt;

      // 점프 중 은은한 잔상 & 스파클 트레일
      this.trailTimer -= dt;
      if (this.trailTimer <= 0) {
        this.trailTimer = 0.068;
        this.afterimages.push({
          worldX: this.player.worldX,
          y: this.player.y,
          facing: this.player.facing,
          life: 0.2,
          maxLife: 0.2,
        });
        if (this.player.vy < 40) {
          this._emitSparkles(this.player.worldX - 18 * this.player.facing, this.player.y - 34, 1);
        }
      }

      if (this.player.y >= DISPLAY.GROUND_Y) {
        this.player.y = DISPLAY.GROUND_Y;
        this.player.vy = 0;
        this.player.grounded = true;
        this.player.takeoffTimer = 0;
        this.player.landSquashTimer = ANIMATION_RULES.LAND_SQUASH_SEC;
        this.player.landRecoverTimer = ANIMATION_RULES.LAND_RECOVER_SEC;
        this._emitDust(this.player.worldX, DISPLAY.GROUND_Y, 8);
      }
    }

    // 2프레임 달리기 교차(0.14s 간격 / 0.28s 주기) & 발밑 모래 먼지
    if (this.player.grounded && Math.abs(this.player.vx) > 10) {
      this.player.runTimer += dt;
      this.player.runFrame =
        Math.floor(this.player.runTimer / ANIMATION_RULES.RUN_FRAME_STEP_SEC) % 2;
      this.runDustTimer -= dt;
      if (this.runDustTimer <= 0) {
        this.runDustTimer = ANIMATION_RULES.RUN_FRAME_STEP_SEC;
        this._emitDust(this.player.worldX - 24 * this.player.facing, DISPLAY.GROUND_Y, 2);
      }
    } else if (this.player.grounded) {
      this.player.runFrame = 0;
    }
  }

  /**
   * knowledge/animation_rules.md 수치에 따라 scaleX, scaleY, tiltRad를 정확히 산출합니다.
   */
  _updatePlayerAnimation(dt) {
    const p = this.player;

    if (!p.grounded) {
      if (p.takeoffTimer > 0) {
        // 점프 이륙 스트레치 (0.10s: scaleX 0.90, scaleY 1.14, 기울기 -8°)
        p.takeoffTimer = Math.max(0, p.takeoffTimer - dt);
        p.scaleX = ANIMATION_RULES.TAKEOFF_SCALE_X;
        p.scaleY = ANIMATION_RULES.TAKEOFF_SCALE_Y;
        p.tiltRad = ANIMATION_RULES.TAKEOFF_TILT_DEG * DEG_TO_RAD;
      } else if (Math.abs(p.vy) <= ANIMATION_RULES.APEX_VY_THRESHOLD) {
        // 체공 정점 (Apex: scaleX 1.02, scaleY 0.98, 기울기 0°)
        p.scaleX = ANIMATION_RULES.APEX_SCALE_X;
        p.scaleY = ANIMATION_RULES.APEX_SCALE_Y;
        p.tiltRad = 0;
      } else if (p.vy < 0) {
        // 상승 구간: 이륙 스트레치에서 정점으로 자연 보간
        const t = clamp(1 - Math.abs(p.vy) / Math.abs(PHYSICS.JUMP_VELOCITY), 0, 1);
        p.scaleX = lerp(ANIMATION_RULES.TAKEOFF_SCALE_X, ANIMATION_RULES.APEX_SCALE_X, t);
        p.scaleY = lerp(ANIMATION_RULES.TAKEOFF_SCALE_Y, ANIMATION_RULES.APEX_SCALE_Y, t);
        p.tiltRad = lerp(ANIMATION_RULES.TAKEOFF_TILT_DEG, 0, t) * DEG_TO_RAD;
      } else {
        // 하강 구간: 미세한 하강 스트레치와 앞쪽 기울기
        const t = clamp(p.vy / 650, 0, 1);
        p.scaleX = lerp(ANIMATION_RULES.APEX_SCALE_X, 0.96, t);
        p.scaleY = lerp(ANIMATION_RULES.APEX_SCALE_Y, 1.05, t);
        p.tiltRad = lerp(0, 5, t) * DEG_TO_RAD;
      }
      return;
    }

    // 착지 스쿼시 (0.12s: scaleX 1.18, scaleY 0.84) → 0.10s 탄성 복귀
    if (p.landSquashTimer > 0) {
      p.landSquashTimer = Math.max(0, p.landSquashTimer - dt);
      p.scaleX = ANIMATION_RULES.LAND_SCALE_X;
      p.scaleY = ANIMATION_RULES.LAND_SCALE_Y;
      p.tiltRad = 0;
      return;
    }

    if (p.landRecoverTimer > 0) {
      p.landRecoverTimer = Math.max(0, p.landRecoverTimer - dt);
      const t = 1 - p.landRecoverTimer / ANIMATION_RULES.LAND_RECOVER_SEC;
      // 약간의 탄성 복귀 커브 (ease-out)
      const ease = 1 - (1 - t) * (1 - t);
      p.scaleX = lerp(ANIMATION_RULES.LAND_SCALE_X, 1, ease);
      p.scaleY = lerp(ANIMATION_RULES.LAND_SCALE_Y, 1, ease);
      p.tiltRad = 0;
      return;
    }

    // 지상 달리기 / 대기
    p.scaleX = 1;
    p.scaleY = 1;
    if (Math.abs(p.vx) > 10) {
      const phase = (p.runTimer / ANIMATION_RULES.RUN_CYCLE_SEC) * Math.PI * 2;
      p.tiltRad = Math.sin(phase) * ANIMATION_RULES.RUN_TILT_DEG * DEG_TO_RAD;
    } else {
      p.tiltRad = 0;
    }
  }

  _updateCamera() {
    const desired = this.player.worldX - STAGE1.PLAYER_SCREEN_ANCHOR_X;
    this.cameraX = clamp(desired, MIN_CAMERA_X, MAX_CAMERA_X);
  }

  _updateStars(dt, context) {
    const playerBox = this.getPlayerHitbox();

    for (let i = this.stars.length - 1; i >= 0; i -= 1) {
      const s = this.stars[i];
      if (s.collected) {
        s.collectAnim += dt * 4.5;
        s.y -= 75 * dt;
        if (s.collectAnim >= 1) {
          this.stars.splice(i, 1);
        }
        continue;
      }

      if (Math.abs(s.worldX - this.player.worldX) > 160) continue;

      const r = STAGE1.STAR_PICKUP_RADIUS;
      const starBox = { x: s.worldX - r, y: s.y - r, w: r * 2, h: r * 2 };
      if (rectsOverlap(playerBox, starBox)) {
        s.collected = true;
        s.collectAnim = 0;

        this.combo += 1;
        this.comboTimer = GAMEPLAY.COMBO_TIMEOUT_SEC;
        if (this.combo > this.stats.maxCombo) this.stats.maxCombo = this.combo;
        this.stats.starsCollected += 1;

        const pts = SCORES.STAR_BASE + Math.min(this.combo, 10) * SCORES.STAR_COMBO_STEP;
        context.addScore(pts, 'star');
        context.audio?.playStarPickup(this.combo - 1);
        this._emitSparkles(s.worldX, s.y, 7);
        this._spawnRingWave(s.worldX, s.y, '#FFE57F', 28);
        this._spawnPopup(
          s.worldX,
          s.y - 22,
          this.combo >= 3 ? `${this.combo}연속! +${pts}` : `+${pts}`,
          '#FFF5B2',
          16
        );
      }
    }
  }

  _updateRings(dt, context) {
    const remainingMeters = STAGE1.TOTAL_METERS - this.getDistanceMeters();
    if (remainingMeters > 8) {
      this.ringSpawnTimer -= dt;
      if (this.ringSpawnTimer <= 0) {
        this._spawnRing();
        const span = DIFFICULTY.RING_SPAWN_MAX_SEC - DIFFICULTY.RING_SPAWN_MIN_SEC;
        const jitter = ((this.ringSpawnCount * 37) % 100) / 100;
        this.ringSpawnTimer = DIFFICULTY.RING_SPAWN_MIN_SEC + span * jitter;
      }
    }

    const playerHitbox = this.getPlayerHitbox();
    const playerCenterY = playerHitbox.y + playerHitbox.h * 0.5;

    for (let i = this.rings.length - 1; i >= 0; i -= 1) {
      const ring = this.rings[i];
      ring.worldX -= ring.speed * dt;

      if (ring.worldX < this.cameraX - 180) {
        this.rings.splice(i, 1);
        continue;
      }

      if (!this.player.grounded && Math.abs(ring.worldX - this.player.worldX) < 58) {
        ring.airborneCross = true;
        const holeCenterY = this._getHoopHoleCenterY(ring);
        const offset = Math.abs(playerCenterY - holeCenterY);
        if (offset < ring.bestCenterOffset) {
          ring.bestCenterOffset = offset;
        }
      }

      // 작은 불고리 중앙 황금 별 보너스 수집
      if (ring.hasCenterStar && !ring.centerStarCollected) {
        const starY = this._getHoopHoleCenterY(ring);
        const r = STAGE1.STAR_PICKUP_RADIUS + 6;
        const starBox = { x: ring.worldX - r, y: starY - r, w: r * 2, h: r * 2 };
        if (rectsOverlap(playerHitbox, starBox)) {
          ring.centerStarCollected = true;
          this.combo += 1;
          this.comboTimer = GAMEPLAY.COMBO_TIMEOUT_SEC;
          if (this.combo > this.stats.maxCombo) this.stats.maxCombo = this.combo;
          this.stats.starsCollected += 1;

          context.addScore(500, 'ring_star');
          context.audio?.playStarPickup(this.combo);
          this._emitSparkles(ring.worldX, starY, 14);
          this._spawnRingWave(ring.worldX, starY, '#FFE074', 44);
          this._spawnPopup(ring.worldX, starY - 28, '황금 별! +500', '#FFE074', 19);
        }
      }

      // 위/아래 불꽃 테두리 피격 판정
      if (this.player.invulnTimer <= 0) {
        const { topRim, bottomRim } = this._getRingRimHitboxes(ring);
        if (rectsOverlap(playerHitbox, topRim) || rectsOverlap(playerHitbox, bottomRim)) {
          this._triggerHit('앗 뜨거!', context);
          return;
        }
      }

      // 불고리 통과 완료 판정 (일반 통과 vs 완벽 통과)
      if (!ring.passed && ring.worldX < this.player.worldX - 18) {
        ring.passed = true;
        if (ring.airborneCross) {
          this.stats.ringsCleared += 1;
          if (ring.isSmall) this.stats.smallRingsCleared += 1;

          const isPerfect = ring.bestCenterOffset <= GAMEPLAY.PERFECT_CENTER_TOLERANCE;
          if (isPerfect) {
            this.stats.perfectPasses += 1;
            const pts =
              (ring.isSmall ? SCORES.SMALL_RING_PASS : SCORES.LARGE_RING_PASS) +
              SCORES.PERFECT_RING_BONUS;
            context.addScore(pts, 'perfect_ring');
            context.audio?.playPerfectPass();
            this.hitstopTimer = ANIMATION_RULES.PERFECT_HITSTOP_SEC;
            this._triggerScreenShake(
              ANIMATION_RULES.PERFECT_SHAKE_PX,
              ANIMATION_RULES.PERFECT_SHAKE_SEC
            );
            this.cameraZoom = 1.045;
            this._spawnRingWave(this.player.worldX, this.player.y - 54, '#FF9EC7', 60);
            this._emitSparkles(this.player.worldX, this.player.y - 54, 16);
            this._spawnPopup(
              this.player.worldX,
              this.player.y - 122,
              `완벽해요! +${pts}`,
              '#FFE074',
              22
            );
          } else {
            const pts = ring.isSmall ? SCORES.SMALL_RING_PASS : SCORES.LARGE_RING_PASS;
            context.addScore(pts, ring.isSmall ? 'small_ring' : 'large_ring');
            this._emitSparkles(this.player.worldX, this.player.y - 54, 8);
            this._spawnPopup(this.player.worldX, this.player.y - 110, `+${pts}`, '#FFF6D6', 18);
          }
        }
      }
    }
  }

  _spawnRing() {
    this.ringSpawnCount += 1;
    const isSmall = this.ringSpawnCount % DIFFICULTY.SMALL_RING_EVERY_N === 0;
    let spawnX = this.cameraX + DISPLAY.WIDTH + 110;

    for (const pot of this.firePots) {
      if (Math.abs(spawnX - pot.worldX) < DIFFICULTY.MIN_RING_CLEARANCE_X) {
        spawnX = pot.worldX + DIFFICULTY.MIN_RING_CLEARANCE_X;
      }
    }

    if (spawnX > TOTAL_COURSE_PX - 180) return;

    this.rings.push({
      worldX: spawnX,
      size: isSmall ? STAGE1.SMALL_HOOP_SIZE : STAGE1.LARGE_HOOP_SIZE,
      speed: isSmall ? DIFFICULTY.SMALL_RING_SPEED : DIFFICULTY.LARGE_RING_SPEED,
      isSmall,
      hasCenterStar: isSmall,
      centerStarCollected: false,
      airborneCross: false,
      bestCenterOffset: 999,
      passed: false,
    });
  }

  _updateFirePots(context) {
    const playerHitbox = this.getPlayerHitbox();

    for (const pot of this.firePots) {
      if (Math.abs(pot.worldX - this.player.worldX) > 150) continue;

      if (!this.player.grounded && Math.abs(this.player.worldX - pot.worldX) < 42) {
        pot.airbornePass = true;
      }

      if (this.player.invulnTimer <= 0) {
        const potHitbox = this._getFirePotHitbox(pot);
        if (rectsOverlap(playerHitbox, potHitbox)) {
          this._triggerHit('앗 뜨거!', context);
          return;
        }
      }

      if (!pot.scored && pot.airbornePass && this.player.worldX > pot.worldX + 28) {
        pot.scored = true;
        this.stats.firePotsCleared += 1;
        context.addScore(SCORES.FIRE_POT_JUMP, 'fire_pot');
        this._emitSparkles(pot.worldX, DISPLAY.GROUND_Y - 66, 7);
        this._spawnPopup(pot.worldX, DISPLAY.GROUND_Y - 94, `+${SCORES.FIRE_POT_JUMP}`, '#FFF6D6', 18);
      }
    }
  }

  _triggerHit(label, context) {
    this.phase = 'hit';
    this.phaseTimer = GAMEPLAY.HIT_FREEZE_SEC;
    this.player.vx = 0;
    this.player.vy = 0;
    this.player.scaleX = ANIMATION_RULES.LAND_SCALE_X;
    this.player.scaleY = ANIMATION_RULES.LAND_SCALE_Y;
    this.player.tiltRad = -0.12;
    this.combo = 0;
    this.comboTimer = 0;
    this.hitstopTimer = ANIMATION_RULES.HIT_HITSTOP_SEC;
    this._triggerScreenShake(ANIMATION_RULES.HIT_SHAKE_PX, ANIMATION_RULES.HIT_SHAKE_SEC);
    this.stats.hitsTaken += 1;

    context.audio?.playHit();
    this._emitSparkles(this.player.worldX, this.player.y - 56, 12);
    this._spawnPopup(this.player.worldX, this.player.y - 118, label, '#FF868C', 21);
  }

  _respawnAtCheckpoint(input) {
    const currentMeters = this.getDistanceMeters();
    const checkpointMeters =
      Math.floor(currentMeters / STAGE1.MARKER_STEP_METERS) * STAGE1.MARKER_STEP_METERS;
    const safeMeters = Math.max(0, checkpointMeters === 0 ? 0 : checkpointMeters - 2.6);

    this.player.worldX = safeMeters * STAGE1.PIXELS_PER_METER;
    this.player.y = DISPLAY.GROUND_Y;
    this.player.vx = 0;
    this.player.vy = 0;
    this.player.grounded = true;
    this.player.facing = 1;
    this.player.invulnTimer = GAMEPLAY.INVULNERABLE_SEC;
    this.player.takeoffTimer = 0;
    this.player.landSquashTimer = 0;
    this.player.landRecoverTimer = 0;
    this.player.scaleX = 1;
    this.player.scaleY = 1;
    this.player.tiltRad = 0;

    if (this.bonus <= 0) {
      this.bonus = GAMEPLAY.INITIAL_BONUS;
      this.bonusTickAccum = 0;
    }

    this.rings = this.rings.filter((r) => r.worldX > this.player.worldX + 440);
    this.ringSpawnTimer = Math.max(this.ringSpawnTimer, 1.5);

    input.clearJumpState();
    this.phase = 'playing';
    this._updateCamera();
  }

  // --- 파티클 · 트레일 · 팝업 ---

  _emitDust(worldX, y, count) {
    for (let i = 0; i < count; i += 1) {
      const spread = count === 1 ? 0 : i / (count - 1) - 0.5;
      this._pushParticle({
        kind: 'dust',
        worldX: worldX + spread * 34,
        y: y - 3,
        vx: spread * 95 - 25,
        vy: -24 - (i % 3) * 14,
        radius: 6 + (i % 3) * 2.5,
        life: 0.42 + (i % 2) * 0.12,
        maxLife: 0.54,
        color: i % 2 === 0 ? '#FFF6E0' : '#F4D8AE',
      });
    }
  }

  _emitSparkles(worldX, y, count) {
    for (let i = 0; i < count; i += 1) {
      const angle = (i / Math.max(1, count)) * Math.PI * 2 + this.time;
      const speed = 62 + (i % 3) * 44;
      this._pushParticle({
        kind: 'sparkle',
        worldX,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 26,
        radius: 5 + (i % 3) * 1.8,
        life: 0.48 + (i % 3) * 0.1,
        maxLife: 0.68,
        color: SPARKLE_COLORS[i % SPARKLE_COLORS.length],
        angle: i * 0.5,
        vAngle: (i % 2 === 0 ? 1 : -1) * 6,
      });
    }
  }

  _emitObstacleEmbers(dt) {
    this.emberTimer -= dt;
    if (this.emberTimer > 0) return;
    this.emberTimer = 0.08;

    for (const ring of this.rings) {
      const sx = ring.worldX - this.cameraX;
      if (sx < -40 || sx > DISPLAY.WIDTH + 40) continue;
      const angle = Math.random() * Math.PI * 2;
      const rx = ring.size * 0.34;
      const ry = ring.size * 0.36;
      this._pushParticle({
        kind: 'ember',
        worldX: ring.worldX + Math.cos(angle) * rx,
        y: this._getHoopHoleCenterY(ring) + Math.sin(angle) * ry,
        vx: -25 + (Math.random() - 0.5) * 35,
        vy: -55 - Math.random() * 45,
        radius: 2.6 + Math.random() * 2.2,
        life: 0.42,
        maxLife: 0.42,
        color: Math.random() < 0.5 ? '#FFB74D' : '#FFF3A1',
      });
    }

    for (const pot of this.firePots) {
      const sx = pot.worldX - this.cameraX;
      if (sx < -40 || sx > DISPLAY.WIDTH + 40) continue;
      this._pushParticle({
        kind: 'ember',
        worldX: pot.worldX + (Math.random() - 0.5) * 26,
        y: DISPLAY.GROUND_Y - 52,
        vx: (Math.random() - 0.5) * 24,
        vy: -48 - Math.random() * 40,
        radius: 2.4 + Math.random() * 2,
        life: 0.45,
        maxLife: 0.45,
        color: Math.random() < 0.5 ? '#FF7048' : '#FFE074',
      });
    }
  }

  _pushParticle(p) {
    if (this.particles.length >= 120) {
      this.particles.shift();
    }
    this.particles.push(p);
  }

  _spawnRingWave(worldX, y, color, maxRadius) {
    this.ringWaves.push({
      worldX,
      y,
      color,
      radius: 12,
      maxRadius,
      life: 0.35,
      maxLife: 0.35,
    });
  }

  _spawnPopup(worldX, y, text, fillColor, fontSize = 18) {
    this.popups.push({
      worldX,
      y,
      text,
      fillColor,
      fontSize,
      life: 0.95,
      maxLife: 0.95,
    });
  }

  _updateParticles(dt) {
    for (let i = this.particles.length - 1; i >= 0; i -= 1) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      p.worldX += p.vx * dt;
      p.y += p.vy * dt;
      if (p.kind === 'dust') {
        p.vx *= 0.92;
        p.vy *= 0.92;
        p.radius += dt * 11;
      } else if (p.kind === 'sparkle') {
        p.vy += 120 * dt;
        p.angle += p.vAngle * dt;
      }
    }
  }

  _updateRingWaves(dt) {
    for (let i = this.ringWaves.length - 1; i >= 0; i -= 1) {
      const w = this.ringWaves[i];
      w.life -= dt;
      if (w.life <= 0) {
        this.ringWaves.splice(i, 1);
        continue;
      }
      const progress = 1 - w.life / w.maxLife;
      w.radius = 12 + (w.maxRadius - 12) * (1 - (1 - progress) * (1 - progress));
    }
  }

  _updateAfterimages(dt) {
    for (let i = this.afterimages.length - 1; i >= 0; i -= 1) {
      this.afterimages[i].life -= dt;
      if (this.afterimages[i].life <= 0) {
        this.afterimages.splice(i, 1);
      }
    }
  }

  _updatePopups(dt) {
    for (let i = this.popups.length - 1; i >= 0; i -= 1) {
      const p = this.popups[i];
      p.y -= 44 * dt;
      p.life -= dt;
      if (p.life <= 0) {
        this.popups.splice(i, 1);
      }
    }
  }

  _updateAmbientConfetti(dt) {
    for (const c of this.confetti) {
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.rot += c.vRot * dt;
      if (c.x < -16) c.x = DISPLAY.WIDTH + 16;
      if (c.y > DISPLAY.GROUND_Y + 12) {
        c.y = -12;
        c.x = (c.x + 193) % DISPLAY.WIDTH;
      }
    }
  }

  // --- 히트박스 (시각적 외곽선 대비 18% 축소) ---

  getPlayerHitbox() {
    const visualX = this.player.worldX - STAGE1.PLAYER_HIT_WIDTH * 0.5;
    const visualY = this.player.y - STAGE1.PLAYER_HIT_HEIGHT;
    return shrinkRect(visualX, visualY, STAGE1.PLAYER_HIT_WIDTH, STAGE1.PLAYER_HIT_HEIGHT);
  }

  _getFirePotHitbox(pot) {
    const visualX = pot.worldX - pot.width * 0.5;
    const visualY = DISPLAY.GROUND_Y - pot.height;
    return shrinkRect(visualX, visualY, pot.width, pot.height);
  }

  _getHoopTopY(ring) {
    const assets = getLoadedAssets();
    const footRatio = assets?.obstacleHoop?.bounds?.footRatio ?? 0.967;
    return DISPLAY.GROUND_Y - ring.size * footRatio;
  }

  _getHoopHoleCenterY(ring) {
    const topY = this._getHoopTopY(ring);
    const midRatio = (STAGE1.HOOP_HOLE_TOP_RATIO + STAGE1.HOOP_HOLE_BOTTOM_RATIO) * 0.5;
    return topY + ring.size * midRatio;
  }

  _getRingRimHitboxes(ring) {
    const topY = this._getHoopTopY(ring);
    const holeTopY = topY + ring.size * STAGE1.HOOP_HOLE_TOP_RATIO;
    const holeBottomY = topY + ring.size * STAGE1.HOOP_HOLE_BOTTOM_RATIO;

    const topRim = shrinkRect(
      ring.worldX - STAGE1.HOOP_RIM_HIT_WIDTH * 0.5,
      holeTopY - STAGE1.HOOP_RIM_HIT_HEIGHT,
      STAGE1.HOOP_RIM_HIT_WIDTH,
      STAGE1.HOOP_RIM_HIT_HEIGHT
    );

    const bottomRim = shrinkRect(
      ring.worldX - STAGE1.HOOP_RIM_HIT_WIDTH * 0.5,
      holeBottomY + 4,
      STAGE1.HOOP_RIM_HIT_WIDTH,
      DISPLAY.GROUND_Y - (holeBottomY + 4)
    );

    return { topRim, bottomRim };
  }

  getDistanceMeters() {
    return clamp(this.player.worldX / STAGE1.PIXELS_PER_METER, 0, STAGE1.TOTAL_METERS);
  }

  getHudState() {
    return {
      stageNumber: this.number,
      stageName: this.name,
      distanceMeters: Math.floor(this.getDistanceMeters()),
      progressRatio: clamp(this.getDistanceMeters() / STAGE1.TOTAL_METERS, 0, 1),
      totalMeters: STAGE1.TOTAL_METERS,
      bonus: this.bonus,
    };
  }

  // --- 3단 패럴랙스 + 2프레임 달리기 + 입체 불고리 렌더링 ---

  render(ctx, _alpha, options = {}) {
    const isTitleDemo = Boolean(options.isTitleDemo);
    const assets = getLoadedAssets();
    const activeCamX = isTitleDemo ? this.ambientScrollX : this.cameraX;

    ctx.save();

    // 카메라 줌 펀치 & 감쇠 화면 흔들림 (완벽 통과 3px/0.12s, 피격 9px/0.24s)
    if (this.cameraZoom !== 1 || this.shakeTimer > 0) {
      const shakeFactor = this.shakeDuration > 0 ? this.shakeTimer / this.shakeDuration : 0;
      const amp = this.shakeAmp * shakeFactor;
      const shakeX = amp > 0 ? Math.sin(this.time * 85) * amp : 0;
      const shakeY = amp > 0 ? Math.cos(this.time * 74) * amp * 0.7 : 0;
      ctx.translate(DISPLAY.WIDTH * 0.5 + shakeX, DISPLAY.HEIGHT * 0.5 + shakeY);
      ctx.scale(this.cameraZoom, this.cameraZoom);
      ctx.translate(-DISPLAY.WIDTH * 0.5, -DISPLAY.HEIGHT * 0.5);
    }

    // 1. 3단 패럴랙스 배경 스크롤: 원경(0.15x) → 중경(0.45x) → 근경(1.0x)
    this._renderParallaxLayers(ctx, assets, activeCamX);

    // 2. 떠다니는 종이꽃가루
    this._renderAmbientConfetti(ctx);

    if (isTitleDemo) {
      this._renderParticles(ctx, activeCamX);
      this._renderPlayerSprite(ctx, assets, activeCamX + 240, DISPLAY.GROUND_Y, true);
      ctx.restore();
      return;
    }

    // 3. 100m 도착 시상대
    this._renderFinishPodium(ctx, activeCamX);

    // 4. 바닥 불항아리 (obstacle_pot.png)
    this._renderFirePots(ctx, assets, activeCamX);

    // 5. 날개 달린 황금 별빛 가이드 (item_star.png)
    this._renderStars(ctx, assets, activeCamX);

    // 6. 입체 불고리 뒷고리 레이어 (obstacle_hoop.png 왼쪽 절반)
    for (const ring of this.rings) {
      this._renderHoopLayer(ctx, assets, ring, activeCamX, 'back');
    }

    // 7. 점프 잔상 & 2프레임 달리기/점프 광대+사자 스프라이트
    this._renderAfterimages(ctx, assets, activeCamX);
    this._renderPlayerSprite(ctx, assets, this.player.worldX, this.player.y, false);

    // 8. 입체 불고리 앞고리 레이어 (obstacle_hoop.png 오른쪽 절반)
    for (const ring of this.rings) {
      this._renderHoopLayer(ctx, assets, ring, activeCamX, 'front');
    }

    // 9. 파티클 & 별빛 링 파동
    this._renderRingWaves(ctx, activeCamX);
    this._renderParticles(ctx, activeCamX);

    // 10. 근경 하단 10m 단위 나무·파스텔 거리 표지판
    this._renderDistanceMarkers(ctx, activeCamX);

    // 11. 한국어 플로팅 점수/피드백 팝업
    this._renderPopups(ctx, activeCamX);

    ctx.restore();
  }

  _drawSeamlessLayer(ctx, canvasImg, scrollX, yOffset = 0) {
    if (!canvasImg) return;
    const tileW = DISPLAY.WIDTH;
    const tileH = DISPLAY.HEIGHT;
    const baseTile = Math.floor(scrollX / tileW);
    const offsetX = -(scrollX - baseTile * tileW);

    for (let i = -1; i <= 2; i += 1) {
      const tileIdx = baseTile + i;
      const drawX = Math.floor(offsetX + i * tileW);
      if (drawX + tileW < -2 || drawX > DISPLAY.WIDTH + 2) continue;

      const mirrored = Math.abs(tileIdx) % 2 === 1;
      ctx.save();
      if (mirrored) {
        ctx.translate(drawX + tileW, yOffset);
        ctx.scale(-1, 1);
        ctx.drawImage(canvasImg, 0, 0, tileW + 1, tileH);
      } else {
        ctx.drawImage(canvasImg, drawX, yOffset, tileW + 1, tileH);
      }
      ctx.restore();
    }
  }

  _renderParallaxLayers(ctx, assets, camX) {
    // 레이어 1: 원경 하늘·구름 (0.15x)
    if (assets?.bgSky?.canvas) {
      this._drawSeamlessLayer(ctx, assets.bgSky.canvas, camX * ANIMATION_RULES.PARALLAX_SKY, 0);
    } else {
      const grad = ctx.createLinearGradient(0, 0, 0, DISPLAY.HEIGHT);
      grad.addColorStop(0, '#BFE7FF');
      grad.addColorStop(1, '#FFF0D6');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, DISPLAY.WIDTH, DISPLAY.HEIGHT);
    }

    // 원경 따뜻한 햇살 빛줄기
    ctx.save();
    const swayA = Math.sin(this.time * 0.55) * 48;
    const swayB = Math.cos(this.time * 0.42) * 56;
    ctx.fillStyle = 'rgba(255, 250, 224, 0.14)';
    this._drawBeam(ctx, 210, 0, 290 + swayA, DISPLAY.GROUND_Y, 130);
    this._drawBeam(ctx, 730, 0, 640 + swayB, DISPLAY.GROUND_Y, 145);
    ctx.restore();

    // 레이어 2: 중경 서커스 천막·관중석 (0.45x, 지평선 높이에 맞춰 바닥과 자연스럽게 겹침)
    if (assets?.bgMid?.canvas) {
      this._drawSeamlessLayer(ctx, assets.bgMid.canvas, camX * ANIMATION_RULES.PARALLAX_MID, -6);
    }

    // 레이어 3: 근경 장식 펜스·모래 트랙 (1.0x, 캐릭터와 1:1 동기화)
    if (assets?.bgGround?.canvas) {
      this._drawSeamlessLayer(ctx, assets.bgGround.canvas, camX * ANIMATION_RULES.PARALLAX_GROUND, 0);
    }
  }

  _drawBeam(ctx, topX, topY, bottomX, bottomY, spread) {
    ctx.beginPath();
    ctx.moveTo(topX - 28, topY);
    ctx.lineTo(topX + 28, topY);
    ctx.lineTo(bottomX + spread, bottomY);
    ctx.lineTo(bottomX - spread, bottomY);
    ctx.closePath();
    ctx.fill();
  }

  _renderAmbientConfetti(ctx) {
    ctx.save();
    for (const c of this.confetti) {
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.rotate(c.rot);
      ctx.fillStyle = c.color;
      ctx.globalAlpha = 0.52;
      ctx.fillRect(-c.size * 0.5, -c.size * 0.3, c.size, c.size * 0.6);
      ctx.restore();
    }
    ctx.restore();
  }

  _renderPlayerSprite(ctx, assets, worldX, y, isTitleDemo) {
    if (!isTitleDemo && this.player.invulnTimer > 0 && Math.floor(this.time * 16) % 2 === 0) {
      return;
    }

    const sx = worldX - (isTitleDemo ? this.ambientScrollX : this.cameraX);
    const isAirborne = !isTitleDemo && !this.player.grounded;
    const isHit = !isTitleDemo && this.phase === 'hit';
    const isRunning = isTitleDemo || (this.player.grounded && Math.abs(this.player.vx) > 10 && !isHit);

    // 2프레임 달리기 교차 (player_run.png ↔ player_run_2.png) / 점프(player_jump.png)
    const runSprite = this.player.runFrame === 1 ? assets?.playerRun2 : assets?.playerRun1;
    const sprite = isAirborne ? assets?.playerJump : runSprite || assets?.playerRun1;
    const drawSize = STAGE1.PLAYER_DRAW_SIZE;
    const footRatio = sprite?.bounds?.footRatio ?? 0.92;

    // 바닥 접지 그림자
    const heightAbove = Math.max(0, DISPLAY.GROUND_Y - y);
    const shadowScale = clamp(1 - heightAbove / 250, 0.34, 1);
    ctx.save();
    ctx.fillStyle = 'rgba(92, 58, 40, 0.28)';
    ctx.beginPath();
    ctx.ellipse(sx, DISPLAY.GROUND_Y + 4, 44 * shadowScale, 9.5 * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 달리기 바운스: 주기 0.28s, 상하 진폭 6px
    const runPhase = (this.player.runTimer / ANIMATION_RULES.RUN_CYCLE_SEC) * Math.PI * 2;
    const runBounce = isRunning
      ? -Math.abs(Math.sin(runPhase)) * ANIMATION_RULES.RUN_BOUNCE_PX
      : 0;

    const tiltRad = isTitleDemo
      ? Math.sin(runPhase) * ANIMATION_RULES.RUN_TILT_DEG * DEG_TO_RAD
      : this.player.tiltRad;
    const scaleX = isTitleDemo ? 1 : this.player.scaleX;
    const scaleY = isTitleDemo ? 1 : this.player.scaleY;
    const shakeX = isHit ? Math.sin(this.time * 48) * 4 : 0;

    ctx.save();
    ctx.translate(sx + shakeX, y + runBounce);
    ctx.rotate(tiltRad * this.player.facing);
    ctx.scale(this.player.facing * scaleX, scaleY);

    if (sprite?.canvas) {
      const drawTopY = -drawSize * footRatio;
      ctx.drawImage(sprite.canvas, -drawSize * 0.5, drawTopY, drawSize, drawSize);
    }

    ctx.restore();
  }

  _renderAfterimages(ctx, assets, camX) {
    const sprite = assets?.playerJump || assets?.playerRun1;
    if (!sprite?.canvas || this.afterimages.length === 0) return;

    const drawSize = STAGE1.PLAYER_DRAW_SIZE;
    const footRatio = sprite.bounds?.footRatio ?? 0.92;

    ctx.save();
    for (const img of this.afterimages) {
      const sx = img.worldX - camX;
      const ratio = img.life / img.maxLife;
      ctx.save();
      ctx.globalAlpha = ratio * 0.2;
      ctx.translate(sx, img.y);
      ctx.scale(img.facing, 1);
      ctx.drawImage(sprite.canvas, -drawSize * 0.5, -drawSize * footRatio, drawSize, drawSize);
      ctx.restore();
    }
    ctx.restore();
  }

  _renderHoopLayer(ctx, assets, ring, camX, layer) {
    const sx = ring.worldX - camX;
    if (sx < -170 || sx > DISPLAY.WIDTH + 170) return;

    const hoop = assets?.obstacleHoop;
    const size = ring.size;
    const topY = this._getHoopTopY(ring);
    const drawLeft = sx - size * (hoop?.splitRatio ?? 0.525);

    ctx.save();

    if (layer === 'back') {
      ctx.fillStyle = 'rgba(92, 58, 40, 0.24)';
      ctx.beginPath();
      ctx.ellipse(sx, DISPLAY.GROUND_Y + 4, size * 0.22, 8, 0, 0, Math.PI * 2);
      ctx.fill();

      const holeY = this._getHoopHoleCenterY(ring);
      const pulse = 1 + Math.sin(this.time * 11 + ring.worldX * 0.02) * 0.06;
      const glow = ctx.createRadialGradient(sx, holeY, size * 0.22, sx, holeY, size * 0.54 * pulse);
      glow.addColorStop(0, 'rgba(255, 196, 92, 0)');
      glow.addColorStop(0.65, 'rgba(255, 138, 66, 0.22)');
      glow.addColorStop(1, 'rgba(255, 112, 67, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(sx, holeY, size * 0.54 * pulse, 0, Math.PI * 2);
      ctx.fill();

      if (hoop?.backCanvas) {
        const backW = size * hoop.splitRatio;
        ctx.drawImage(hoop.backCanvas, drawLeft, topY, backW + 1, size);
      }

      if (ring.hasCenterStar && !ring.centerStarCollected && assets?.itemStar?.canvas) {
        const starY = this._getHoopHoleCenterY(ring) + Math.sin(this.time * 5.5) * 4;
        const starSize = 54 + Math.sin(this.time * 8) * 3;
        ctx.drawImage(
          assets.itemStar.canvas,
          sx - starSize * 0.5,
          starY - starSize * 0.5,
          starSize,
          starSize
        );
      }
    } else if (hoop?.frontCanvas) {
      const backW = size * hoop.splitRatio;
      const frontW = size - backW;
      ctx.drawImage(hoop.frontCanvas, drawLeft + backW - 1, topY, frontW + 1, size);
    }

    ctx.restore();
  }

  _renderFirePots(ctx, assets, camX) {
    const potAsset = assets?.obstaclePot;
    const drawSize = STAGE1.FIRE_POT_DRAW_SIZE;
    const footRatio = potAsset?.bounds?.footRatio ?? 0.928;

    for (const pot of this.firePots) {
      const sx = pot.worldX - camX;
      if (sx < -80 || sx > DISPLAY.WIDTH + 80) continue;

      ctx.save();
      ctx.fillStyle = 'rgba(92, 58, 40, 0.26)';
      ctx.beginPath();
      ctx.ellipse(sx, DISPLAY.GROUND_Y + 4, 29, 7, 0, 0, Math.PI * 2);
      ctx.fill();

      const glowR = 46 + Math.sin(this.time * 12 + pot.meter) * 4;
      const glow = ctx.createRadialGradient(sx, DISPLAY.GROUND_Y - 46, 6, sx, DISPLAY.GROUND_Y - 46, glowR);
      glow.addColorStop(0, 'rgba(255, 224, 120, 0.36)');
      glow.addColorStop(1, 'rgba(255, 112, 67, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(sx, DISPLAY.GROUND_Y - 46, glowR, 0, Math.PI * 2);
      ctx.fill();

      const flickerScaleY = 1 + Math.sin(this.time * 15 + pot.meter) * 0.025;
      ctx.translate(sx, DISPLAY.GROUND_Y);
      ctx.scale(1, flickerScaleY);
      if (potAsset?.canvas) {
        ctx.drawImage(potAsset.canvas, -drawSize * 0.5, -drawSize * footRatio, drawSize, drawSize);
      }
      ctx.restore();
    }
  }

  _renderStars(ctx, assets, camX) {
    const starCanvas = assets?.itemStar?.canvas;
    if (!starCanvas) return;

    for (const s of this.stars) {
      const sx = s.worldX - camX;
      if (sx < -60 || sx > DISPLAY.WIDTH + 60) continue;

      const bob = s.collected ? 0 : Math.sin(this.time * 5 + s.phase) * 4.5;
      const scale = s.collected ? 1 + s.collectAnim * 0.7 : 1 + Math.sin(this.time * 6 + s.phase) * 0.05;
      const alpha = s.collected ? Math.max(0, 1 - s.collectAnim) : 1;
      const drawSize = STAGE1.STAR_DRAW_SIZE * scale;

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(sx, s.y + bob);
      ctx.rotate(Math.sin(this.time * 4 + s.phase) * 0.1);
      ctx.drawImage(starCanvas, -drawSize * 0.5, -drawSize * 0.5, drawSize, drawSize);
      ctx.restore();
    }
  }

  _renderDistanceMarkers(ctx, camX) {
    ctx.save();
    ctx.font = '800 13px "Apple SD Gothic Neo", "Malgun Gothic", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    for (let meter = 0; meter <= STAGE1.TOTAL_METERS; meter += STAGE1.MARKER_STEP_METERS) {
      const sx = meter * STAGE1.PIXELS_PER_METER - camX;
      if (sx < -60 || sx > DISPLAY.WIDTH + 60) continue;

      const isGoal = meter === STAGE1.TOTAL_METERS;
      const w = 56;
      const h = 24;
      const y = DISPLAY.GROUND_Y + 36;

      ctx.fillStyle = isGoal ? '#89E3C6' : '#FFF8EA';
      ctx.beginPath();
      ctx.roundRect(sx - w * 0.5, y, w, h, 10);
      ctx.fill();
      applyStorybookStroke(ctx, 2, PALETTE.INK);
      ctx.stroke();

      ctx.fillStyle = PALETTE.INK;
      ctx.fillText(isGoal ? '100m' : `${meter}m`, sx, y + h * 0.5 + 0.5);
    }
    ctx.restore();
  }

  _renderFinishPodium(ctx, camX) {
    const sx = TOTAL_COURSE_PX - camX;
    if (sx < -160 || sx > DISPLAY.WIDTH + 160) return;

    const w = STAGE1.PODIUM_WIDTH;
    const h = STAGE1.PODIUM_HEIGHT;
    const x = sx - w * 0.5;
    const y = DISPLAY.GROUND_Y - h;

    ctx.save();
    ctx.fillStyle = 'rgba(92, 58, 40, 0.25)';
    ctx.beginPath();
    ctx.ellipse(sx, DISPLAY.GROUND_Y + 4, w * 0.55, 8, 0, 0, Math.PI * 2);
    ctx.fill();

    for (const dir of [-1, 1]) {
      const px = sx + dir * (w * 0.44);
      applyStorybookStroke(ctx, 2.8, PALETTE.INK);
      ctx.beginPath();
      ctx.moveTo(px, y);
      ctx.lineTo(px, y - 54);
      ctx.stroke();

      const wave = Math.sin(this.time * 7 + dir) * 4;
      ctx.fillStyle = dir < 0 ? '#8EDAC2' : '#FFE074';
      ctx.beginPath();
      ctx.moveTo(px, y - 54);
      ctx.lineTo(px + dir * 28, y - 44 + wave);
      ctx.lineTo(px, y - 34);
      ctx.closePath();
      ctx.fill();
      applyStorybookStroke(ctx, 1.8, PALETTE.INK);
      ctx.stroke();
    }

    ctx.fillStyle = '#F48282';
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, [10, 10, 4, 4]);
    ctx.fill();
    ctx.fillStyle = '#FFF5E4';
    ctx.fillRect(x + 16, y + 10, 10, h - 10);
    ctx.fillRect(x + w - 26, y + 10, 10, h - 10);

    ctx.fillStyle = '#FFE296';
    ctx.beginPath();
    ctx.roundRect(x - 6, y - 4, w + 12, 14, 7);
    ctx.fill();
    applyStorybookStroke(ctx, 2.2, PALETTE.INK);
    ctx.stroke();
    ctx.beginPath();
    ctx.roundRect(x, y + 8, w, h - 8, [0, 0, 4, 4]);
    ctx.stroke();

    ctx.fillStyle = '#FFF8EA';
    ctx.beginPath();
    ctx.roundRect(sx - 28, y + 15, 56, 22, 11);
    ctx.fill();
    applyStorybookStroke(ctx, 1.8, PALETTE.INK);
    ctx.stroke();

    ctx.fillStyle = PALETTE.INK;
    ctx.font = '900 13px "Apple SD Gothic Neo", "Malgun Gothic", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('도착', sx, y + 26.5);
    ctx.restore();
  }

  _renderRingWaves(ctx, camX) {
    if (this.ringWaves.length === 0) return;
    ctx.save();
    for (const w of this.ringWaves) {
      const sx = w.worldX - camX;
      const alpha = clamp(w.life / w.maxLife, 0, 1);
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = w.color;
      ctx.lineWidth = 4 * alpha + 1.5;
      ctx.beginPath();
      ctx.arc(sx, w.y, w.radius, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  _renderParticles(ctx, camX) {
    if (this.particles.length === 0) return;
    ctx.save();
    for (const p of this.particles) {
      const sx = p.worldX - camX;
      const alpha = clamp(p.life / p.maxLife, 0, 1);
      ctx.globalAlpha = alpha;

      if (p.kind === 'dust' || p.kind === 'ember') {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(sx, p.y, p.radius, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.save();
        ctx.translate(sx, p.y);
        ctx.rotate(p.angle);
        this._drawStarShape(ctx, 0, 0, p.radius, p.color);
        ctx.restore();
      }
    }
    ctx.restore();
  }

  _drawStarShape(ctx, cx, cy, r, fill) {
    ctx.beginPath();
    for (let i = 0; i < 10; i += 1) {
      const rad = i % 2 === 0 ? r : r * 0.44;
      const a = (i * Math.PI) / 5 - Math.PI * 0.5;
      const px = cx + Math.cos(a) * rad;
      const py = cy + Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    applyStorybookStroke(ctx, 1.3, PALETTE.INK);
    ctx.stroke();
  }

  _renderPopups(ctx, camX) {
    if (this.popups.length === 0) return;
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    for (const p of this.popups) {
      const sx = p.worldX - camX;
      const alpha = clamp(p.life / p.maxLife, 0, 1);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = `900 ${p.fontSize}px "Apple SD Gothic Neo", "Malgun Gothic", system-ui, sans-serif`;
      applyStorybookStroke(ctx, 5, PALETTE.INK);
      ctx.strokeText(p.text, sx, p.y);
      ctx.fillStyle = p.fillColor;
      ctx.fillText(p.text, sx, p.y);
      ctx.restore();
    }
    ctx.restore();
  }
}
