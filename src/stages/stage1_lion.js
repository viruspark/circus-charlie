import {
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
const CONFETTI_COLORS = ['#FF8DA1', '#FFE074', '#89E3C6', '#8FD0FF', '#D2B8FF', '#FFA86A'];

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
 * 1막 · 사자 불고리 묘기 v3.0
 * - 6종 실사급 일러스트 PNG 전면 적용 (심리스 미러링 배경, 달리기/점프 스프라이트,
 *   좌/우 레이어 분리 입체 불고리, 불항아리, 날개 달린 황금 별)
 * - 황금 별빛 아크 가이드, 공중 묘기(360도 2단 도약), 불고리 완벽 통과(히트스톱+줌 펀치),
 *   쇼타임 피버(5초 무지개 스포트라이트·무적 돌파·종이꽃가루 폭죽) 지원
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

    // 콤보 & 쇼타임 피버 & 연출 타이머
    this.combo = 0;
    this.comboTimer = 0;
    this.showtimeGauge = 0;
    this.showtimeActive = false;
    this.showtimeTimer = 0;
    this.hitstopTimer = 0;
    this.cameraZoom = 1;
    this.screenShake = 0;

    this.player = this._createInitialPlayer();

    this.firePots = [];
    this.rings = [];
    this.stars = [];
    this.flyingDebris = [];
    this.popups = [];
    this.afterimages = [];
    this.particles = [];
    this.ringsWaves = [];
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
      runCycle: 0,
      invulnTimer: 0,
      squashX: 1,
      squashY: 1,
      airTrickUsed: false,
      spinTimer: 0,
      spinAngle: 0,
    };
  }

  _createInitialStats() {
    return {
      ringsCleared: 0,
      perfectPasses: 0,
      smallRingsCleared: 0,
      starsCollected: 0,
      airTricksDone: 0,
      firePotsCleared: 0,
      showtimesTriggered: 0,
      obstaclesSmashed: 0,
      hitsTaken: 0,
      maxCombo: 0,
    };
  }

  _createAmbientConfetti() {
    const items = [];
    for (let i = 0; i < 24; i += 1) {
      items.push({
        x: (i * 73) % DISPLAY.WIDTH,
        y: (i * 41) % (DISPLAY.GROUND_Y - 40),
        vx: -18 - (i % 4) * 8,
        vy: 16 + (i % 3) * 9,
        size: 5 + (i % 3) * 2,
        rot: i * 0.7,
        vRot: (i % 2 === 0 ? 1 : -1) * (1.8 + (i % 3)),
        color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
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
    this.showtimeGauge = 0;
    this.showtimeActive = false;
    this.showtimeTimer = 0;
    this.hitstopTimer = 0;
    this.cameraZoom = 1;
    this.screenShake = 0;

    this.player = this._createInitialPlayer();
    this.stats = this._createInitialStats();
    this._resetEntities();
  }

  _resetEntities() {
    this.firePots = [];
    this.stars = [];

    // 10m ~ 90m 불항아리 + 점프 궤적을 안내하는 황금 별빛 아크 배치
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
        smashed: false,
      });

      // 각 불항아리 위로 점프 타이밍을 유도하는 5개의 황금 별 포물선
      this._spawnStarArc(potX, DISPLAY.GROUND_Y - 42, 165, 118, 5);
    }

    // 시작 구간(3.5m~6.5m)에도 첫 점프를 유도하는 반가운 황금 별 라인 배치
    this._spawnStarArc(5 * STAGE1.PIXELS_PER_METER, DISPLAY.GROUND_Y - 40, 150, 108, 4);

    this.rings = [];
    this.flyingDebris = [];
    this.popups = [];
    this.afterimages = [];
    this.particles = [];
    this.ringsWaves = [];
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

  /**
   * 타이틀/클리어/게임오버 중에도 살아 움직이는 파스텔 서커스 무대 연출
   */
  updateAmbient(dt, isTitle = false) {
    this.time += dt;
    this._updateAmbientConfetti(dt, false);
    this._updateParticles(dt);
    this._updatePopups(dt);
    this._updateRingWaves(dt);
    this._relaxJuice(dt);

    if (isTitle) {
      this.ambientScrollX += 115 * dt;
      this.player.runCycle += dt * 11;
      this.runDustTimer -= dt;
      if (this.runDustTimer <= 0) {
        this.runDustTimer = 0.16;
        this._emitDust(this.cameraX + 240, DISPLAY.GROUND_Y, 2);
      }
    }
  }

  update(dt, input, context) {
    this.time += dt;
    this._relaxJuice(dt);
    this._updateAmbientConfetti(dt, this.showtimeActive);
    this._updateParticles(dt);
    this._updateRingWaves(dt);
    this._updateAfterimages(dt);
    this._updateFlyingDebris(dt);
    this._updatePopups(dt);

    // 완벽 통과 0.06초 짧은 히트스톱 (파티클/줌 연출은 유지해 짜릿한 손맛 극대화)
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
        this._respawnAtCheckpoint(input, context);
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
      this.player.spinAngle = 0;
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
        this._endShowtime(context, false);
        context.addScore(SCORES.STAGE_CLEAR_FLAT, 'stage_clear');
        context.audio?.playClear();
        context.onStageClear(this.bonus);
      }
      return;
    }

    if (this.phase === 'cleared') {
      return;
    }

    // 1. 입력 타이머(점프 버퍼 100ms, 코요테 80ms)
    input.update(dt, this.player.grounded);

    // 2. 콤보 유지 타이머
    if (this.combo > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) {
        this.combo = 0;
      }
    }

    // 3. 쇼타임 피버 타이머
    if (this.showtimeActive) {
      this.showtimeTimer -= dt;
      this.showtimeGauge = Math.max(0, (this.showtimeTimer / GAMEPLAY.SHOWTIME_DURATION_SEC) * 100);
      if (this.showtimeTimer <= 0) {
        this._endShowtime(context, true);
      }
    }

    // 4. 보너스 타이머 감소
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

    // 5. 플레이어 이동 · 점프 · 공중 묘기(에어 트릭) 물리
    this._updatePlayerPhysics(dt, input, context);
    this._updateCamera();

    // 6. 100m 완주 판정
    if (this.player.worldX >= TOTAL_COURSE_PX - 22) {
      this.phase = 'clearing';
      this.phaseTimer = GAMEPLAY.CLEAR_CELEBRATION_SEC;
      this.rings = [];
      this._emitSparkles(this.player.worldX, this.player.y - 70, 20);
      this._spawnPopup(this.player.worldX, this.player.y - 125, '무대 완주!', '#FFE074', 24);
      return;
    }

    // 7. 장애물 불티 파티클, 황금 별, 입체 불고리, 불항아리 업데이트
    this._updateStars(dt, context);
    this._updateRings(dt, context);
    this._updateFirePots(context);
    this._emitObstacleEmbers(dt);
  }

  _relaxJuice(dt) {
    const squashRate = Math.min(1, dt * 13);
    this.player.squashX += (1 - this.player.squashX) * squashRate;
    this.player.squashY += (1 - this.player.squashY) * squashRate;
    this.cameraZoom += (1 - this.cameraZoom) * Math.min(1, dt * 10);
    if (this.screenShake > 0) {
      this.screenShake = Math.max(0, this.screenShake - dt * 28);
    }
  }

  _updatePlayerPhysics(dt, input, context) {
    const axis = input.getHorizontalAxis();
    const speedMult = this.showtimeActive ? PHYSICS.SHOWTIME_SPEED_MULT : 1;

    if (this.player.grounded) {
      if (axis > 0) {
        this.player.vx = PHYSICS.MOVE_FORWARD_SPEED * speedMult;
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
        targetVx = PHYSICS.AIR_FORWARD_SPEED * speedMult;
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

    // 1단 점프 (100ms 버퍼링 + 80ms 코요테 타임)
    if (input.consumeJump(this.player.grounded)) {
      this.player.vy = PHYSICS.JUMP_VELOCITY;
      this.player.grounded = false;
      this.player.airTrickUsed = false;
      this.player.spinTimer = 0;
      this.player.spinAngle = 0;
      this.player.squashX = 0.85;
      this.player.squashY = 1.18;
      this._emitDust(this.player.worldX, DISPLAY.GROUND_Y, 6);
      this._emitSparkles(this.player.worldX, DISPLAY.GROUND_Y - 18, 5);
      context.audio?.playJump();
      if (axis > 0) {
        this.player.vx = PHYSICS.AIR_FORWARD_SPEED * speedMult;
      } else if (axis < 0) {
        this.player.vx = -PHYSICS.AIR_BACKWARD_SPEED;
      }
    } else if (
      !this.player.grounded &&
      !this.player.airTrickUsed &&
      this.player.y < DISPLAY.GROUND_Y - 16 &&
      input.consumeAirTrick()
    ) {
      // 공중 묘기(에어 트릭): 1회 추가 도약 + 360도 회전 + 별빛 링 + 보너스 점수!
      this.player.airTrickUsed = true;
      this.player.vy = PHYSICS.AIR_TRICK_VELOCITY;
      this.player.spinTimer = PHYSICS.AIR_TRICK_SPIN_SEC;
      this.player.spinAngle = 0;
      this.player.squashX = 0.88;
      this.player.squashY = 1.15;
      this.stats.airTricksDone += 1;

      context.addScore(SCORES.AIR_TRICK_BONUS, 'air_trick');
      context.audio?.playAirTrick();
      this._addShowtimeGauge(GAMEPLAY.SHOWTIME_TRICK_GAIN, context);
      this._spawnRingWave(this.player.worldX, this.player.y - 54, '#FFE074', 56);
      this._emitSparkles(this.player.worldX, this.player.y - 54, 12);
      this._spawnPopup(
        this.player.worldX,
        this.player.y - 118,
        `묘기 성공! +${SCORES.AIR_TRICK_BONUS}`,
        '#FFE47A',
        19
      );
    }

    // 360도 공중 묘기 회전 보간
    if (this.player.spinTimer > 0) {
      this.player.spinTimer = Math.max(0, this.player.spinTimer - dt);
      const progress = 1 - this.player.spinTimer / PHYSICS.AIR_TRICK_SPIN_SEC;
      this.player.spinAngle = progress * Math.PI * 2;
      if (this.player.spinTimer === 0) {
        this.player.spinAngle = 0;
      }
    }

    // 위치 적분
    this.player.worldX += this.player.vx * dt;
    this.player.worldX = clamp(this.player.worldX, 0, TOTAL_COURSE_PX);

    if (!this.player.grounded) {
      this.player.vy += PHYSICS.GRAVITY * dt;
      this.player.y += this.player.vy * dt;

      // 점프 중 잔상 & 황금 스파클 트레일
      this.trailTimer -= dt;
      if (this.trailTimer <= 0) {
        this.trailTimer = this.showtimeActive || this.player.spinTimer > 0 ? 0.035 : 0.065;
        this.afterimages.push({
          worldX: this.player.worldX,
          y: this.player.y,
          facing: this.player.facing,
          spinAngle: this.player.spinAngle,
          life: 0.22,
          maxLife: 0.22,
          rainbow: this.showtimeActive,
        });
        if (this.player.vy < 40 || this.showtimeActive) {
          this._emitSparkles(this.player.worldX - 18 * this.player.facing, this.player.y - 34, 1);
        }
      }

      if (this.player.y >= DISPLAY.GROUND_Y) {
        this.player.y = DISPLAY.GROUND_Y;
        this.player.vy = 0;
        this.player.grounded = true;
        this.player.airTrickUsed = false;
        this.player.spinTimer = 0;
        this.player.spinAngle = 0;
        this.player.squashX = 1.2;
        this.player.squashY = 0.83;
        this._emitDust(this.player.worldX, DISPLAY.GROUND_Y, 8);
      }
    }

    // 달리기 리듬 & 발밑 먼지 파티클
    if (this.player.grounded && Math.abs(this.player.vx) > 10) {
      this.player.runCycle += dt * (Math.abs(this.player.vx) * 0.056);
      this.runDustTimer -= dt;
      if (this.runDustTimer <= 0) {
        this.runDustTimer = this.showtimeActive ? 0.08 : 0.14;
        this._emitDust(this.player.worldX - 24 * this.player.facing, DISPLAY.GROUND_Y, 2);
      }
      if (this.showtimeActive) {
        this.trailTimer -= dt;
        if (this.trailTimer <= 0) {
          this.trailTimer = 0.045;
          this.afterimages.push({
            worldX: this.player.worldX,
            y: this.player.y,
            facing: this.player.facing,
            spinAngle: 0,
            life: 0.2,
            maxLife: 0.2,
            rainbow: true,
          });
        }
      }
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
        this._addShowtimeGauge(GAMEPLAY.SHOWTIME_STAR_GAIN, context);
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

      // 소형 불고리 중앙 황금 별 보너스 수집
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
          this._addShowtimeGauge(GAMEPLAY.SHOWTIME_STAR_GAIN + 6, context);
          this._emitSparkles(ring.worldX, starY, 14);
          this._spawnRingWave(ring.worldX, starY, '#FFE074', 44);
          this._spawnPopup(ring.worldX, starY - 28, '황금 별! +500', '#FFE074', 19);
        }
      }

      // 위/아래 불꽃 테두리 충돌 판정
      const { topRim, bottomRim } = this._getRingRimHitboxes(ring);
      const hitRim = rectsOverlap(playerHitbox, topRim) || rectsOverlap(playerHitbox, bottomRim);

      if (hitRim) {
        if (this.showtimeActive) {
          // 쇼타임 피버 무적 돌파! 불고리를 시원하게 날려버림
          this._smashObstacle('hoop', ring.worldX, DISPLAY.GROUND_Y - ring.size * 0.5, ring.size, context);
          this.rings.splice(i, 1);
          continue;
        } else if (this.player.invulnTimer <= 0) {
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
            const pts = (ring.isSmall ? SCORES.SMALL_RING_PASS : SCORES.LARGE_RING_PASS) + SCORES.PERFECT_RING_BONUS;
            context.addScore(pts, 'perfect_ring');
            context.audio?.playPerfectPass();
            this._addShowtimeGauge(GAMEPLAY.SHOWTIME_PERFECT_GAIN, context);
            this.hitstopTimer = GAMEPLAY.PERFECT_HITSTOP_SEC;
            this.cameraZoom = 1.055;
            this._spawnRingWave(this.player.worldX, this.player.y - 54, '#FF9EC7', 64);
            this._emitSparkles(this.player.worldX, this.player.y - 54, 16);
            this._spawnPopup(this.player.worldX, this.player.y - 122, `완벽해요! +${pts}`, '#FFE074', 22);
          } else {
            const pts = ring.isSmall ? SCORES.SMALL_RING_PASS : SCORES.LARGE_RING_PASS;
            context.addScore(pts, ring.isSmall ? 'small_ring' : 'large_ring');
            this._addShowtimeGauge(GAMEPLAY.SHOWTIME_HOOP_GAIN, context);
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
      if (!pot.smashed && Math.abs(spawnX - pot.worldX) < DIFFICULTY.MIN_RING_CLEARANCE_X) {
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
      if (pot.smashed) continue;
      if (Math.abs(pot.worldX - this.player.worldX) > 150) continue;

      if (!this.player.grounded && Math.abs(this.player.worldX - pot.worldX) < 42) {
        pot.airbornePass = true;
      }

      const potHitbox = this._getFirePotHitbox(pot);
      if (rectsOverlap(playerHitbox, potHitbox)) {
        if (this.showtimeActive) {
          pot.smashed = true;
          this._smashObstacle('pot', pot.worldX, DISPLAY.GROUND_Y - 40, STAGE1.FIRE_POT_DRAW_SIZE, context);
          continue;
        } else if (this.player.invulnTimer <= 0) {
          this._triggerHit('앗 뜨거!', context);
          return;
        }
      }

      if (!pot.scored && pot.airbornePass && this.player.worldX > pot.worldX + 28) {
        pot.scored = true;
        this.stats.firePotsCleared += 1;
        context.addScore(SCORES.FIRE_POT_JUMP, 'fire_pot');
        this._addShowtimeGauge(8, context);
        this._emitSparkles(pot.worldX, DISPLAY.GROUND_Y - 66, 7);
        this._spawnPopup(pot.worldX, DISPLAY.GROUND_Y - 94, `+${SCORES.FIRE_POT_JUMP}`, '#FFF6D6', 18);
      }
    }
  }

  _smashObstacle(kind, worldX, y, size, context) {
    this.stats.obstaclesSmashed += 1;
    context.addScore(SCORES.SHOWTIME_SMASH, 'showtime_smash');
    context.audio?.playObstacleSmash();
    this.cameraZoom = 1.045;
    this.screenShake = 5;

    this.flyingDebris.push({
      kind,
      worldX,
      y,
      vx: 420,
      vy: -360,
      rot: 0,
      vRot: 11,
      size,
      life: 0.9,
      maxLife: 0.9,
    });
    this._emitSparkles(worldX, y, 16);
    this._spawnRingWave(worldX, y, '#89E3C6', 58);
    this._spawnPopup(worldX, y - 48, `시원하게 돌파! +${SCORES.SHOWTIME_SMASH}`, '#99F6E4', 20);
  }

  _addShowtimeGauge(amount, context) {
    if (this.showtimeActive) return;
    this.showtimeGauge = Math.min(GAMEPLAY.SHOWTIME_MAX_GAUGE, this.showtimeGauge + amount);
    if (this.showtimeGauge >= GAMEPLAY.SHOWTIME_MAX_GAUGE) {
      this.triggerShowtime(context);
    }
  }

  triggerShowtime(context) {
    if (this.showtimeActive) return;
    this.showtimeActive = true;
    this.showtimeTimer = GAMEPLAY.SHOWTIME_DURATION_SEC;
    this.showtimeGauge = GAMEPLAY.SHOWTIME_MAX_GAUGE;
    this.stats.showtimesTriggered += 1;
    this.cameraZoom = 1.07;
    this.screenShake = 6;

    context?.audio?.playShowtimeStart();
    context?.audio?.setFeverMode(true);
    this._spawnRingWave(this.player.worldX, this.player.y - 54, '#FFE074', 96);
    this._emitSparkles(this.player.worldX, this.player.y - 54, 22);
    this._spawnPopup(this.player.worldX, this.player.y - 134, '쇼타임 발동!', '#FFE074', 25);
  }

  _endShowtime(context, grantGraceInvuln) {
    if (!this.showtimeActive) return;
    this.showtimeActive = false;
    this.showtimeTimer = 0;
    this.showtimeGauge = 0;
    context?.audio?.setFeverMode(false);
    if (grantGraceInvuln) {
      this.player.invulnTimer = Math.max(this.player.invulnTimer, 0.9);
    }
  }

  _triggerHit(label, context) {
    this.phase = 'hit';
    this.phaseTimer = GAMEPLAY.HIT_FREEZE_SEC;
    this.player.vx = 0;
    this.player.vy = 0;
    this.player.squashX = 1.16;
    this.player.squashY = 0.86;
    this.player.spinTimer = 0;
    this.player.spinAngle = 0;
    this.combo = 0;
    this.comboTimer = 0;
    this.screenShake = 7;
    this.stats.hitsTaken += 1;

    context.audio?.playHit();
    this._emitSparkles(this.player.worldX, this.player.y - 56, 12);
    this._spawnPopup(this.player.worldX, this.player.y - 118, label, '#FF868C', 21);
  }

  _respawnAtCheckpoint(input, context) {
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
    this.player.squashX = 1;
    this.player.squashY = 1;
    this.player.airTrickUsed = false;
    this.player.spinTimer = 0;
    this.player.spinAngle = 0;

    if (this.bonus <= 0) {
      this.bonus = GAMEPLAY.INITIAL_BONUS;
      this.bonusTickAccum = 0;
    }

    this._endShowtime(context, false);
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
        color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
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
      if (pot.smashed) continue;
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
    if (this.particles.length >= 130) {
      this.particles.shift();
    }
    this.particles.push(p);
  }

  _spawnRingWave(worldX, y, color, maxRadius) {
    this.ringsWaves.push({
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
    for (let i = this.ringsWaves.length - 1; i >= 0; i -= 1) {
      const w = this.ringsWaves[i];
      w.life -= dt;
      if (w.life <= 0) {
        this.ringsWaves.splice(i, 1);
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

  _updateFlyingDebris(dt) {
    for (let i = this.flyingDebris.length - 1; i >= 0; i -= 1) {
      const d = this.flyingDebris[i];
      d.life -= dt;
      if (d.life <= 0) {
        this.flyingDebris.splice(i, 1);
        continue;
      }
      d.worldX += d.vx * dt;
      d.y += d.vy * dt;
      d.vy += 900 * dt;
      d.rot += d.vRot * dt;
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

  _updateAmbientConfetti(dt, feverBoost) {
    const mult = feverBoost ? 2.4 : 1;
    for (const c of this.confetti) {
      c.x += c.vx * dt * mult;
      c.y += c.vy * dt * mult;
      c.rot += c.vRot * dt * mult;
      if (c.x < -16) c.x = DISPLAY.WIDTH + 16;
      if (c.y > DISPLAY.GROUND_Y + 12) {
        c.y = -12;
        c.x = (c.x + 193) % DISPLAY.WIDTH;
      }
    }
  }

  // --- 히트박스 (시각적 외곽선보다 18% 안쪽 관대한 판정) ---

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
    const footRatio = assets?.obstacleHoop?.bounds?.footRatio ?? 0.966;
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
      combo: this.combo,
      showtimeGauge: Math.round(this.showtimeGauge),
      showtimeActive: this.showtimeActive,
    };
  }

  // --- v3.0 실사급 일러스트 PNG 렌더링 ---

  render(ctx, _alpha, options = {}) {
    const isTitleDemo = Boolean(options.isTitleDemo);
    const assets = getLoadedAssets();
    const activeCamX = isTitleDemo ? this.ambientScrollX : this.cameraX;

    ctx.save();

    // 카메라 줌 펀치 & 피격/돌파 미세 쉐이크
    if (this.cameraZoom !== 1 || this.screenShake > 0) {
      const shakeX = this.screenShake > 0 ? Math.sin(this.time * 75) * this.screenShake : 0;
      const shakeY = this.screenShake > 0 ? Math.cos(this.time * 68) * this.screenShake * 0.6 : 0;
      ctx.translate(DISPLAY.WIDTH * 0.5 + shakeX, DISPLAY.HEIGHT * 0.5 + shakeY);
      ctx.scale(this.cameraZoom, this.cameraZoom);
      ctx.translate(-DISPLAY.WIDTH * 0.5, -DISPLAY.HEIGHT * 0.5);
    }

    // 1. 심리스 미러링 bg_stage1.png 패럴랙스 배경 + 햇살 + 속도선
    this._renderParallaxBackground(ctx, assets, activeCamX);

    // 2. 쇼타임 무지개 스포트라이트 & 떠다니는 종이꽃가루
    if (this.showtimeActive) {
      this._renderShowtimeSpotlights(ctx);
    }
    this._renderAmbientConfetti(ctx);

    if (isTitleDemo) {
      // 타이틀 배경에서 달리는 생동감 있는 광대와 사자 데모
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

    // 7. 점프/쇼타임 잔상 & 광대+사자 스프라이트 (player_run.png / player_jump.png)
    this._renderAfterimages(ctx, assets, activeCamX);
    this._renderPlayerSprite(ctx, assets, this.player.worldX, this.player.y, false);

    // 8. 입체 불고리 앞고리 레이어 (obstacle_hoop.png 오른쪽 절반 — 사자 위로 겹침)
    for (const ring of this.rings) {
      this._renderHoopLayer(ctx, assets, ring, activeCamX, 'front');
    }

    // 9. 쇼타임 돌파 날아가는 장애물 & 파티클 & 별빛 링 파동
    this._renderFlyingDebris(ctx, assets, activeCamX);
    this._renderRingWaves(ctx, activeCamX);
    this._renderParticles(ctx, activeCamX);

    // 10. 근경 하단 10m 단위 나무·파스텔 거리 표지판 (트랙 방해 없이 깔끔히 배치)
    this._renderDistanceMarkers(ctx, activeCamX);

    // 11. 한국어 플로팅 점수/연출 팝업
    this._renderPopups(ctx, activeCamX);

    ctx.restore();

    // 12. 쇼타임 피버 화면 가장자리 무지개 빛 테두리
    if (this.showtimeActive) {
      this._renderShowtimeFrameGlow(ctx);
    }
  }

  _renderParallaxBackground(ctx, assets, camX) {
    const bg = assets?.bgStage1?.canvas;
    if (!bg) {
      const grad = ctx.createLinearGradient(0, 0, 0, DISPLAY.HEIGHT);
      grad.addColorStop(0, '#BFE7FF');
      grad.addColorStop(1, '#FFF0D6');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, DISPLAY.WIDTH, DISPLAY.HEIGHT);
      return;
    }

    const tileW = DISPLAY.WIDTH;
    const tileH = DISPLAY.HEIGHT;
    const scroll = camX * 0.44;
    const baseTile = Math.floor(scroll / tileW);
    const offsetX = -(scroll - baseTile * tileW);

    for (let i = -1; i <= 2; i += 1) {
      const tileIdx = baseTile + i;
      const drawX = Math.floor(offsetX + i * tileW);
      if (drawX + tileW < -2 || drawX > DISPLAY.WIDTH + 2) continue;

      const mirrored = Math.abs(tileIdx) % 2 === 1;
      ctx.save();
      if (mirrored) {
        ctx.translate(drawX + tileW, 0);
        ctx.scale(-1, 1);
        ctx.drawImage(bg, 0, 0, tileW + 1, tileH);
      } else {
        ctx.drawImage(bg, drawX, 0, tileW + 1, tileH);
      }
      ctx.restore();
    }

    // 원경 따뜻한 햇살 빛줄기 레이어
    ctx.save();
    const beamAlpha = this.showtimeActive ? 0.22 : 0.14;
    const swayA = Math.sin(this.time * 0.55) * 48;
    const swayB = Math.cos(this.time * 0.42) * 56;
    ctx.fillStyle = `rgba(255, 250, 224, ${beamAlpha})`;
    this._drawBeam(ctx, 210, 0, 290 + swayA, DISPLAY.GROUND_Y, 130);
    this._drawBeam(ctx, 730, 0, 640 + swayB, DISPLAY.GROUND_Y, 145);
    ctx.restore();

    // 모래 바닥 1.0x 속도선 & 트랙 리듬 마커
    const speedLineStep = 86;
    const firstLine = Math.floor(camX / speedLineStep) * speedLineStep;
    ctx.save();
    ctx.fillStyle = this.showtimeActive
      ? 'rgba(255, 248, 186, 0.48)'
      : 'rgba(180, 128, 72, 0.24)';
    for (let wx = firstLine; wx <= camX + DISPLAY.WIDTH + speedLineStep; wx += speedLineStep) {
      const sx = wx - camX;
      ctx.beginPath();
      ctx.roundRect(sx, DISPLAY.GROUND_Y - 12, this.showtimeActive ? 42 : 24, 3.5, 2);
      ctx.fill();
      ctx.beginPath();
      ctx.roundRect(sx + 38, DISPLAY.GROUND_Y + 8, this.showtimeActive ? 34 : 18, 3, 2);
      ctx.fill();
    }
    ctx.restore();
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

  _renderShowtimeSpotlights(ctx) {
    ctx.save();
    const hues = ['rgba(255, 145, 175, 0.18)', 'rgba(145, 232, 206, 0.18)', 'rgba(255, 226, 120, 0.18)'];
    for (let i = 0; i < 3; i += 1) {
      const topX = 160 + i * 320;
      const sway = Math.sin(this.time * 2.6 + i * 2.1) * 140;
      ctx.fillStyle = hues[i];
      this._drawBeam(ctx, topX, 0, topX + sway, DISPLAY.GROUND_Y + 20, 150);
    }
    ctx.restore();
  }

  _renderShowtimeFrameGlow(ctx) {
    ctx.save();
    const pulse = 0.55 + 0.35 * Math.sin(this.time * 12);
    const grad = ctx.createLinearGradient(0, 0, DISPLAY.WIDTH, DISPLAY.HEIGHT);
    grad.addColorStop(0, `rgba(255, 140, 165, ${pulse.toFixed(2)})`);
    grad.addColorStop(0.33, `rgba(255, 224, 116, ${pulse.toFixed(2)})`);
    grad.addColorStop(0.66, `rgba(137, 227, 198, ${pulse.toFixed(2)})`);
    grad.addColorStop(1, `rgba(143, 208, 255, ${pulse.toFixed(2)})`);
    ctx.strokeStyle = grad;
    ctx.lineWidth = 12;
    ctx.strokeRect(6, 6, DISPLAY.WIDTH - 12, DISPLAY.HEIGHT - 12);
    ctx.restore();
  }

  _renderAmbientConfetti(ctx) {
    ctx.save();
    for (const c of this.confetti) {
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.rotate(c.rot);
      ctx.fillStyle = c.color;
      ctx.globalAlpha = this.showtimeActive ? 0.92 : 0.55;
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

    const sprite = isAirborne ? assets?.playerJump : assets?.playerRun;
    const drawSize = STAGE1.PLAYER_DRAW_SIZE;
    const footRatio = sprite?.bounds?.footRatio ?? 0.925;

    // 바닥 접지 그림자
    const heightAbove = Math.max(0, DISPLAY.GROUND_Y - y);
    const shadowScale = clamp(1 - heightAbove / 250, 0.34, 1);
    ctx.save();
    ctx.fillStyle = 'rgba(92, 58, 40, 0.28)';
    ctx.beginPath();
    ctx.ellipse(sx, DISPLAY.GROUND_Y + 4, 44 * shadowScale, 9.5 * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();

    // 쇼타임 무적 황금 후광
    if (this.showtimeActive && !isTitleDemo) {
      const auraGrad = ctx.createRadialGradient(sx, y - 56, 10, sx, y - 56, 78);
      auraGrad.addColorStop(0, 'rgba(255, 240, 140, 0.55)');
      auraGrad.addColorStop(0.6, 'rgba(255, 168, 204, 0.25)');
      auraGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = auraGrad;
      ctx.beginPath();
      ctx.arc(sx, y - 56, 78, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // 달리기 경쾌한 바운스 + 스쿼시 앤 스트레치 + 기울기
    const runBounce = isRunning ? -Math.abs(Math.sin(this.player.runCycle)) * 7.5 : 0;
    const idleBreath = !isRunning && !isAirborne && !isHit ? Math.sin(this.time * 3.8) * 0.025 : 0;
    const runPulse = isRunning ? Math.sin(this.player.runCycle * 2) * 0.045 : 0;

    const scaleX = this.player.squashX * (1 + runPulse - idleBreath);
    const scaleY = this.player.squashY * (1 - runPulse + idleBreath);

    let tilt = 0;
    if (isAirborne) {
      tilt = clamp(this.player.vy * 0.00032, -0.22, 0.16);
    } else if (isRunning) {
      tilt = Math.cos(this.player.runCycle) * 0.055;
    } else if (isHit) {
      tilt = -0.14;
    }

    const shakeX = isHit ? Math.sin(this.time * 48) * 4 : 0;

    ctx.save();
    ctx.translate(sx + shakeX, y + runBounce);

    // 공중 묘기 360도 회전은 캐릭터 중앙 축 기준
    if (this.player.spinAngle > 0 && !isTitleDemo) {
      const pivotY = -drawSize * 0.45;
      ctx.translate(0, pivotY);
      ctx.rotate(this.player.spinAngle * this.player.facing);
      ctx.translate(0, -pivotY);
    }

    ctx.rotate(tilt * this.player.facing);
    ctx.scale(this.player.facing * scaleX, scaleY);

    if (sprite?.canvas) {
      const drawTopY = -drawSize * footRatio;
      ctx.drawImage(sprite.canvas, -drawSize * 0.5, drawTopY, drawSize, drawSize);
    }

    ctx.restore();
  }

  _renderAfterimages(ctx, assets, camX) {
    const sprite = assets?.playerJump || assets?.playerRun;
    if (!sprite?.canvas || this.afterimages.length === 0) return;

    const drawSize = STAGE1.PLAYER_DRAW_SIZE;
    const footRatio = sprite.bounds?.footRatio ?? 0.925;

    ctx.save();
    for (const img of this.afterimages) {
      const sx = img.worldX - camX;
      const ratio = img.life / img.maxLife;
      ctx.save();
      ctx.globalAlpha = ratio * (img.rainbow ? 0.34 : 0.22);
      ctx.translate(sx, img.y);
      if (img.spinAngle > 0) {
        const pivotY = -drawSize * 0.45;
        ctx.translate(0, pivotY);
        ctx.rotate(img.spinAngle * img.facing);
        ctx.translate(0, -pivotY);
      }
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
      // 바닥 그림자
      ctx.fillStyle = 'rgba(92, 58, 40, 0.24)';
      ctx.beginPath();
      ctx.ellipse(sx, DISPLAY.GROUND_Y + 4, size * 0.22, 8, 0, 0, Math.PI * 2);
      ctx.fill();

      // 따뜻한 불꽃 발광 글로우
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

      // 뒷고리 (왼쪽 절반)
      if (hoop?.backCanvas) {
        const backW = size * hoop.splitRatio;
        ctx.drawImage(hoop.backCanvas, drawLeft, topY, backW + 1, size);
      }

      // 작은 불고리 중앙 반짝이는 황금 별 보너스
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
      // 앞고리 (오른쪽 절반 — 플레이어 앞을 가로질러 진짜 통과감 완성)
      const backW = size * hoop.splitRatio;
      const frontW = size - backW;
      ctx.drawImage(hoop.frontCanvas, drawLeft + backW - 1, topY, frontW + 1, size);
    }

    ctx.restore();
  }

  _renderFirePots(ctx, assets, camX) {
    const potAsset = assets?.obstaclePot;
    const drawSize = STAGE1.FIRE_POT_DRAW_SIZE;
    const footRatio = potAsset?.bounds?.footRatio ?? 0.927;

    for (const pot of this.firePots) {
      if (pot.smashed) continue;
      const sx = pot.worldX - camX;
      if (sx < -80 || sx > DISPLAY.WIDTH + 80) continue;

      ctx.save();
      // 바닥 그림자
      ctx.fillStyle = 'rgba(92, 58, 40, 0.26)';
      ctx.beginPath();
      ctx.ellipse(sx, DISPLAY.GROUND_Y + 4, 29, 7, 0, 0, Math.PI * 2);
      ctx.fill();

      // 흔들리는 따뜻한 열기 글로우
      const glowR = 46 + Math.sin(this.time * 12 + pot.meter) * 4;
      const glow = ctx.createRadialGradient(sx, DISPLAY.GROUND_Y - 46, 6, sx, DISPLAY.GROUND_Y - 46, glowR);
      glow.addColorStop(0, 'rgba(255, 224, 120, 0.36)');
      glow.addColorStop(1, 'rgba(255, 112, 67, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(sx, DISPLAY.GROUND_Y - 46, glowR, 0, Math.PI * 2);
      ctx.fill();

      // 미세한 불꽃 흔들림 스케일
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

  _renderFlyingDebris(ctx, assets, camX) {
    if (this.flyingDebris.length === 0) return;

    for (const d of this.flyingDebris) {
      const sx = d.worldX - camX;
      const sprite = d.kind === 'hoop' ? assets?.obstacleHoop?.canvas : assets?.obstaclePot?.canvas;
      if (!sprite) continue;

      ctx.save();
      ctx.globalAlpha = clamp(d.life / d.maxLife, 0, 1);
      ctx.translate(sx, d.y);
      ctx.rotate(d.rot);
      ctx.drawImage(sprite, -d.size * 0.5, -d.size * 0.5, d.size, d.size);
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
      const y = DISPLAY.GROUND_Y + 32;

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

    // 축하 깃발 기둥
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
    if (this.ringsWaves.length === 0) return;
    ctx.save();
    for (const w of this.ringsWaves) {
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
