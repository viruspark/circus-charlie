import {
  DIFFICULTY,
  DISPLAY,
  GAMEPLAY,
  PALETTE,
  PHYSICS,
  SCORES,
  STAGE1,
} from '../config.js';
import { drawCircusBackground } from '../assets/backgroundAssets.js';
import { drawCircusDuo } from '../assets/characterAssets.js';
import {
  drawFirePot,
  drawFlamingHoopBack,
  drawFlamingHoopFront,
  ParticleSystem,
} from '../assets/obstacleAssets.js';
import { applyStorybookStroke } from '../assets/palette.js';
import { BaseStage } from './stageInterface.js';

const TOTAL_COURSE_PX = STAGE1.TOTAL_METERS * STAGE1.PIXELS_PER_METER;
const MIN_CAMERA_X = -120;
const MAX_CAMERA_X = TOTAL_COURSE_PX - 620;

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

/**
 * 1막 · 사자 불고리 묘기 (0m -> 100m)
 * 파스텔 일러스트 에셋 스튜디오 모듈을 사용하여 60fps로 렌더링합니다.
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
    this.bonus = GAMEPLAY.INITIAL_BONUS;
    this.bonusTickAccum = 0;

    this.phase = 'playing'; // 'playing' | 'hit' | 'clearing' | 'cleared'
    this.phaseTimer = 0;

    this.player = {
      worldX: 0,
      y: DISPLAY.GROUND_Y,
      vx: 0,
      vy: 0,
      grounded: true,
      facing: 1,
      runCycle: 0,
      invulnTimer: 0,
      squashX: 1,
      squashY: 1,
    };

    this.firePots = [];
    this.rings = [];
    this.popups = [];
    this.particles = new ParticleSystem(90);

    this.ringSpawnTimer = 1.4;
    this.ringSpawnCount = 0;
    this.stats = {
      ringsCleared: 0,
      smallRingsCleared: 0,
      moneyBagsCollected: 0,
      firePotsCleared: 0,
      hitsTaken: 0,
    };

    this._resetEntities();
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

    this.player = {
      worldX: 0,
      y: DISPLAY.GROUND_Y,
      vx: 0,
      vy: 0,
      grounded: true,
      facing: 1,
      runCycle: 0,
      invulnTimer: 0,
      squashX: 1,
      squashY: 1,
    };

    this.stats = {
      ringsCleared: 0,
      smallRingsCleared: 0,
      moneyBagsCollected: 0,
      firePotsCleared: 0,
      hitsTaken: 0,
    };

    this._resetEntities();
  }

  _resetEntities() {
    this.firePots = [];
    for (
      let meter = STAGE1.MARKER_STEP_METERS;
      meter < STAGE1.TOTAL_METERS;
      meter += STAGE1.MARKER_STEP_METERS
    ) {
      this.firePots.push({
        meter,
        worldX: meter * STAGE1.PIXELS_PER_METER,
        width: STAGE1.FIRE_POT_WIDTH,
        height: STAGE1.FIRE_POT_HEIGHT,
        airbornePass: false,
        scored: false,
      });
    }

    this.rings = [];
    this.popups = [];
    this.particles.clear();
    this.ringSpawnTimer = 1.4;
    this.ringSpawnCount = 0;
  }

  updateAmbient(dt) {
    this.time += dt;
    this._updatePopups(dt);
    this.particles.update(dt);
    this._relaxSquash(dt);
  }

  update(dt, input, context) {
    this.time += dt;
    this._updatePopups(dt);
    this.particles.update(dt);
    this._relaxSquash(dt);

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
      const targetX = TOTAL_COURSE_PX;
      this.player.worldX += (targetX - this.player.worldX) * Math.min(1, dt * 8);
      this.player.y += (podiumTopY - this.player.y) * Math.min(1, dt * 10);
      this.player.vx = 0;
      this.player.vy = 0;
      this.player.grounded = true;
      this._updateCamera();

      if (this.phaseTimer <= 0) {
        this.phase = 'cleared';
        context.addScore(SCORES.STAGE_CLEAR_FLAT, 'stage_clear');
        context.onStageClear(this.bonus);
      }
      return;
    }

    if (this.phase === 'cleared') {
      return;
    }

    input.update(dt, this.player.grounded);

    this.bonusTickAccum += dt;
    while (this.bonusTickAccum >= GAMEPLAY.BONUS_TICK_INTERVAL_SEC) {
      this.bonusTickAccum -= GAMEPLAY.BONUS_TICK_INTERVAL_SEC;
      this.bonus = Math.max(0, this.bonus - GAMEPLAY.BONUS_TICK_AMOUNT);
      if (this.bonus === 0) {
        this._triggerHit('시간 초과!');
        return;
      }
    }

    if (this.player.invulnTimer > 0) {
      this.player.invulnTimer = Math.max(0, this.player.invulnTimer - dt);
    }

    this._updatePlayerPhysics(dt, input);
    this._updateCamera();

    if (this.player.worldX >= TOTAL_COURSE_PX - 18) {
      this.phase = 'clearing';
      this.phaseTimer = GAMEPLAY.CLEAR_CELEBRATION_SEC;
      this.rings = [];
      this.particles.emitSparkles(this.player.worldX, this.player.y - 54, 16);
      this._spawnPopup(this.player.worldX, this.player.y - 96, '완주!', PALETTE.POPUP_BONUS_FILL);
      return;
    }

    this._updateRings(dt, context);
    this._updateFirePots(context);
  }

  _relaxSquash(dt) {
    const rate = Math.min(1, dt * 13);
    this.player.squashX += (1 - this.player.squashX) * rate;
    this.player.squashY += (1 - this.player.squashY) * rate;
  }

  _updatePlayerPhysics(dt, input) {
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

    // 점프 실행 (100ms 점프 버퍼링 + 80ms 코요테 타임)
    if (input.consumeJump(this.player.grounded)) {
      this.player.vy = PHYSICS.JUMP_VELOCITY;
      this.player.grounded = false;
      this.player.squashX = 0.87;
      this.player.squashY = 1.15;
      this.particles.emitLandingDust(this.player.worldX, DISPLAY.GROUND_Y, 5);
      if (axis > 0) {
        this.player.vx = PHYSICS.AIR_FORWARD_SPEED;
      } else if (axis < 0) {
        this.player.vx = -PHYSICS.AIR_BACKWARD_SPEED;
      }
    }

    this.player.worldX += this.player.vx * dt;
    this.player.worldX = clamp(this.player.worldX, 0, TOTAL_COURSE_PX);

    if (!this.player.grounded) {
      this.player.vy += PHYSICS.GRAVITY * dt;
      this.player.y += this.player.vy * dt;

      if (this.player.y >= DISPLAY.GROUND_Y) {
        this.player.y = DISPLAY.GROUND_Y;
        this.player.vy = 0;
        this.player.grounded = true;
        this.player.squashX = 1.15;
        this.player.squashY = 0.86;
        this.particles.emitLandingDust(this.player.worldX, DISPLAY.GROUND_Y, 7);
      }
    }

    if (this.player.grounded && Math.abs(this.player.vx) > 10) {
      this.player.runCycle += dt * (Math.abs(this.player.vx) * 0.065);
    } else if (!this.player.grounded) {
      this.player.runCycle += dt * 4;
    }
  }

  _updateCamera() {
    const desired = this.player.worldX - STAGE1.PLAYER_SCREEN_ANCHOR_X;
    this.cameraX = clamp(desired, MIN_CAMERA_X, MAX_CAMERA_X);
  }

  _updateRings(dt, context) {
    const remainingMeters = STAGE1.TOTAL_METERS - this.getDistanceMeters();
    if (remainingMeters > 7) {
      this.ringSpawnTimer -= dt;
      if (this.ringSpawnTimer <= 0) {
        this._spawnRing();
        const span = DIFFICULTY.RING_SPAWN_MAX_SEC - DIFFICULTY.RING_SPAWN_MIN_SEC;
        const jitter = ((this.ringSpawnCount * 37) % 100) / 100;
        this.ringSpawnTimer = DIFFICULTY.RING_SPAWN_MIN_SEC + span * jitter;
      }
    }

    const playerHitbox = this.getPlayerHitbox();

    for (let i = this.rings.length - 1; i >= 0; i -= 1) {
      const ring = this.rings[i];
      ring.worldX -= ring.speed * dt;

      if (ring.worldX < this.cameraX - 120) {
        this.rings.splice(i, 1);
        continue;
      }

      if (!this.player.grounded && Math.abs(ring.worldX - this.player.worldX) < 52) {
        ring.airborneCross = true;
      }

      // 작은 불고리 중앙 황금 보너스 주머니 획득
      if (ring.hasMoneyBag && !ring.moneyBagCollected) {
        const bagRect = this._getMoneyBagHitbox(ring);
        if (rectsOverlap(playerHitbox, bagRect)) {
          ring.moneyBagCollected = true;
          this.stats.moneyBagsCollected += 1;
          context.addScore(SCORES.MONEY_BAG_COLLECT, 'money_bag');
          this.particles.emitSparkles(ring.worldX, ring.centerY - 4, 12);
          this._spawnPopup(
            ring.worldX,
            ring.centerY - 26,
            `+${SCORES.MONEY_BAG_COLLECT}`,
            PALETTE.POPUP_BONUS_FILL
          );
        }
      }

      // 위/아래 불꽃 테두리 피격 판정
      if (this.player.invulnTimer <= 0) {
        const { topRim, bottomRim } = this._getRingRimHitboxes(ring);
        if (rectsOverlap(playerHitbox, topRim) || rectsOverlap(playerHitbox, bottomRim)) {
          this._triggerHit('앗 뜨거!');
          return;
        }
      }

      // 불고리 통과 성공
      if (!ring.passed && ring.worldX < this.player.worldX - 12) {
        ring.passed = true;
        if (ring.airborneCross) {
          const pts = ring.isSmall ? SCORES.SMALL_RING_PASS : SCORES.LARGE_RING_PASS;
          this.stats.ringsCleared += 1;
          if (ring.isSmall) this.stats.smallRingsCleared += 1;
          context.addScore(pts, ring.isSmall ? 'small_ring' : 'large_ring');
          this.particles.emitSparkles(this.player.worldX, this.player.y - 44, 8);
          this._spawnPopup(this.player.worldX, this.player.y - 88, `+${pts}`, PALETTE.POPUP_SCORE_FILL);
        }
      }
    }
  }

  _spawnRing() {
    this.ringSpawnCount += 1;
    const isSmall = this.ringSpawnCount % DIFFICULTY.SMALL_RING_EVERY_N === 0;
    let spawnX = this.cameraX + DISPLAY.WIDTH + 70;

    for (const pot of this.firePots) {
      if (Math.abs(spawnX - pot.worldX) < DIFFICULTY.MIN_RING_CLEARANCE_X) {
        spawnX = pot.worldX + DIFFICULTY.MIN_RING_CLEARANCE_X;
      }
    }

    if (spawnX > TOTAL_COURSE_PX - 120) return;

    this.rings.push({
      worldX: spawnX,
      centerY: isSmall ? STAGE1.SMALL_RING_CENTER_Y : STAGE1.LARGE_RING_CENTER_Y,
      radiusX: isSmall ? STAGE1.SMALL_RING_RADIUS_X : STAGE1.LARGE_RING_RADIUS_X,
      radiusY: isSmall ? STAGE1.SMALL_RING_RADIUS_Y : STAGE1.LARGE_RING_RADIUS_Y,
      rimThickness: isSmall ? STAGE1.SMALL_RING_RIM_THICKNESS : STAGE1.LARGE_RING_RIM_THICKNESS,
      speed: isSmall ? DIFFICULTY.SMALL_RING_SPEED : DIFFICULTY.LARGE_RING_SPEED,
      isSmall,
      hasMoneyBag: isSmall,
      moneyBagCollected: false,
      airborneCross: false,
      passed: false,
    });
  }

  _updateFirePots(context) {
    const playerHitbox = this.getPlayerHitbox();

    for (const pot of this.firePots) {
      if (Math.abs(pot.worldX - this.player.worldX) > 140) continue;

      if (!this.player.grounded && Math.abs(this.player.worldX - pot.worldX) < 36) {
        pot.airbornePass = true;
      }

      if (this.player.invulnTimer <= 0) {
        const potHitbox = this._getFirePotHitbox(pot);
        if (rectsOverlap(playerHitbox, potHitbox)) {
          this._triggerHit('앗 뜨거!');
          return;
        }
      }

      if (!pot.scored && pot.airbornePass && this.player.worldX > pot.worldX + 26) {
        pot.scored = true;
        this.stats.firePotsCleared += 1;
        context.addScore(SCORES.FIRE_POT_JUMP, 'fire_pot');
        this.particles.emitSparkles(pot.worldX, DISPLAY.GROUND_Y - 56, 7);
        this._spawnPopup(
          pot.worldX,
          DISPLAY.GROUND_Y - 80,
          `+${SCORES.FIRE_POT_JUMP}`,
          PALETTE.POPUP_SCORE_FILL
        );
      }
    }
  }

  _triggerHit(label) {
    this.phase = 'hit';
    this.phaseTimer = GAMEPLAY.HIT_FREEZE_SEC;
    this.player.vx = 0;
    this.player.vy = 0;
    this.player.squashX = 1.14;
    this.player.squashY = 0.88;
    this.stats.hitsTaken += 1;
    this.particles.emitSparkles(this.player.worldX, this.player.y - 46, 10);
    this._spawnPopup(this.player.worldX, this.player.y - 96, label, PALETTE.POPUP_ALERT_FILL);
  }

  _respawnAtCheckpoint(input) {
    const currentMeters = this.getDistanceMeters();
    const checkpointMeters =
      Math.floor(currentMeters / STAGE1.MARKER_STEP_METERS) * STAGE1.MARKER_STEP_METERS;
    const safeMeters = Math.max(0, checkpointMeters === 0 ? 0 : checkpointMeters - 2.5);

    this.player.worldX = safeMeters * STAGE1.PIXELS_PER_METER;
    this.player.y = DISPLAY.GROUND_Y;
    this.player.vx = 0;
    this.player.vy = 0;
    this.player.grounded = true;
    this.player.facing = 1;
    this.player.invulnTimer = GAMEPLAY.INVULNERABLE_SEC;
    this.player.squashX = 1;
    this.player.squashY = 1;

    if (this.bonus <= 0) {
      this.bonus = GAMEPLAY.INITIAL_BONUS;
      this.bonusTickAccum = 0;
    }

    this.rings = this.rings.filter((r) => r.worldX > this.player.worldX + 420);
    this.ringSpawnTimer = Math.max(this.ringSpawnTimer, 1.5);

    input.clearJumpState();
    this.phase = 'playing';
    this._updateCamera();
  }

  _spawnPopup(worldX, y, text, fillColor) {
    this.popups.push({
      worldX,
      y,
      text,
      fillColor,
      life: 0.95,
      maxLife: 0.95,
    });
  }

  _updatePopups(dt) {
    for (let i = this.popups.length - 1; i >= 0; i -= 1) {
      const p = this.popups[i];
      p.y -= 42 * dt;
      p.life -= dt;
      if (p.life <= 0) {
        this.popups.splice(i, 1);
      }
    }
  }

  // --- 히트박스 (시각적 외곽선 대비 18% 안쪽 관대한 판정) ---

  getPlayerHitbox() {
    const visualX = this.player.worldX - STAGE1.PLAYER_WIDTH * 0.5;
    const visualY = this.player.y - STAGE1.PLAYER_HEIGHT;
    return shrinkRect(visualX, visualY, STAGE1.PLAYER_WIDTH, STAGE1.PLAYER_HEIGHT);
  }

  _getFirePotHitbox(pot) {
    const visualX = pot.worldX - pot.width * 0.5;
    const visualY = DISPLAY.GROUND_Y - pot.height;
    return shrinkRect(visualX, visualY, pot.width, pot.height);
  }

  _getRingRimHitboxes(ring) {
    const rimVisualW = 24;
    const rimVisualH = ring.rimThickness * 1.4;
    const topRim = shrinkRect(
      ring.worldX - rimVisualW * 0.5,
      ring.centerY - ring.radiusY - rimVisualH * 0.5,
      rimVisualW,
      rimVisualH
    );
    const bottomRim = shrinkRect(
      ring.worldX - rimVisualW * 0.5,
      ring.centerY + ring.radiusY - rimVisualH * 0.5,
      rimVisualW,
      rimVisualH
    );
    return { topRim, bottomRim };
  }

  _getMoneyBagHitbox(ring) {
    const r = STAGE1.MONEY_BAG_RADIUS + 8;
    const bagY = ring.centerY - 4;
    return {
      x: ring.worldX - r,
      y: bagY - r,
      w: r * 2,
      h: r * 2,
    };
  }

  getDistanceMeters() {
    return clamp(this.player.worldX / STAGE1.PIXELS_PER_METER, 0, STAGE1.TOTAL_METERS);
  }

  getHudState() {
    return {
      stageNumber: this.number,
      stageName: this.name,
      distanceMeters: Math.floor(this.getDistanceMeters()),
      totalMeters: STAGE1.TOTAL_METERS,
      bonus: this.bonus,
    };
  }

  _resolvePlayerPose() {
    if (this.phase === 'hit') return 'hit';
    if (this.phase === 'clearing' || this.phase === 'cleared') return 'clear';
    if (!this.player.grounded) return this.player.vy < 0 ? 'jump' : 'fall';
    if (Math.abs(this.player.vx) > 10) return 'run';
    return 'idle';
  }

  // --- 파스텔 동화 일러스트 2D 렌더링 ---

  render(ctx, _alpha) {
    ctx.save();

    // 1. 3단 패럴랙스 파스텔 서커스 무대 배경 (천막·가랜드·관중석·펜스·표지판·도착 시상대)
    drawCircusBackground(ctx, {
      width: DISPLAY.WIDTH,
      height: DISPLAY.HEIGHT,
      groundY: DISPLAY.GROUND_Y,
      cameraX: this.cameraX,
      time: this.time,
      celebrating: this.phase === 'clearing' || this.phase === 'cleared',
      pixelsPerMeter: STAGE1.PIXELS_PER_METER,
      totalMeters: STAGE1.TOTAL_METERS,
      markerStepMeters: STAGE1.MARKER_STEP_METERS,
      podiumWidth: STAGE1.PODIUM_WIDTH,
      podiumHeight: STAGE1.PODIUM_HEIGHT,
    });

    // 2. 바닥 테라코타 파스텔 불항아리
    for (const pot of this.firePots) {
      const sx = pot.worldX - this.cameraX;
      if (sx < -60 || sx > DISPLAY.WIDTH + 60) continue;
      drawFirePot(ctx, sx, DISPLAY.GROUND_Y, this.time, pot.meter);
    }

    // 3. 입체 불고리 뒷고리 레이어 (+ 작은 고리 중앙 황금 보너스 주머니)
    for (const ring of this.rings) {
      const sx = ring.worldX - this.cameraX;
      if (sx < -80 || sx > DISPLAY.WIDTH + 80) continue;
      drawFlamingHoopBack(
        ctx,
        {
          screenX: sx,
          centerY: ring.centerY,
          radiusX: ring.radiusX,
          radiusY: ring.radiusY,
          rimThickness: ring.rimThickness,
          hasMoneyBag: ring.hasMoneyBag,
          moneyBagCollected: ring.moneyBagCollected,
          ceilingY: 42,
        },
        this.time
      );
    }

    // 4. 꼬마 광대와 사자 (다관절 리깅 캐릭터)
    drawCircusDuo(ctx, {
      x: this.player.worldX - this.cameraX,
      y: this.player.y,
      groundY: DISPLAY.GROUND_Y,
      vx: this.player.vx,
      vy: this.player.vy,
      grounded: this.player.grounded,
      facing: this.player.facing,
      runCycle: this.player.runCycle,
      time: this.time,
      pose: this._resolvePlayerPose(),
      squashX: this.player.squashX,
      squashY: this.player.squashY,
      invulnBlink: this.player.invulnTimer > 0,
    });

    // 5. 입체 불고리 앞고리 레이어 (캐릭터가 고리 사이를 통과하는 입체감)
    for (const ring of this.rings) {
      const sx = ring.worldX - this.cameraX;
      if (sx < -80 || sx > DISPLAY.WIDTH + 80) continue;
      drawFlamingHoopFront(
        ctx,
        {
          screenX: sx,
          centerY: ring.centerY,
          radiusX: ring.radiusX,
          radiusY: ring.radiusY,
          rimThickness: ring.rimThickness,
        },
        this.time
      );
    }

    // 6. 착지 먼지 & 통과 스파클 파티클
    this.particles.render(ctx, this.cameraX);

    // 7. 한국어 점수·피드백 팝업
    this._renderPopups(ctx);

    ctx.restore();
  }

  _renderPopups(ctx) {
    ctx.save();
    ctx.font = '800 18px "Apple SD Gothic Neo", "Malgun Gothic", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    for (const p of this.popups) {
      const sx = p.worldX - this.cameraX;
      const alpha = clamp(p.life / p.maxLife, 0, 1);
      ctx.save();
      ctx.globalAlpha = alpha;
      applyStorybookStroke(ctx, 4.5, PALETTE.INK);
      ctx.strokeText(p.text, sx, p.y);
      ctx.fillStyle = p.fillColor;
      ctx.fillText(p.text, sx, p.y);
      ctx.restore();
    }
    ctx.restore();
  }
}
