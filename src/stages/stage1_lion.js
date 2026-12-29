import {
  DIFFICULTY,
  DISPLAY,
  GAMEPLAY,
  PALETTE,
  PHYSICS,
  SCORES,
  STAGE1,
} from '../config.js';
import { BaseStage } from './stageInterface.js';

const TOTAL_COURSE_PX = STAGE1.TOTAL_METERS * STAGE1.PIXELS_PER_METER;
const MAX_CAMERA_X = TOTAL_COURSE_PX - 620;

/**
 * Returns an AABB shrunk inward by ratio (e.g., 0.18 = 18% generous hitbox forgiveness).
 */
function shrinkRect(x, y, w, h, ratio = GAMEPLAY.HITBOX_INSET_RATIO) {
  const dx = (w * ratio) * 0.5;
  const dy = (h * ratio) * 0.5;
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
 * Stage 1: Flaming Hoop Lion Jump (0m -> 100m)
 */
export class Stage1Lion extends BaseStage {
  constructor() {
    super({
      id: STAGE1.ID,
      number: STAGE1.NUMBER,
      name: STAGE1.NAME,
    });

    this.time = 0;
    this.cameraX = 0;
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
    };

    this.firePots = [];
    this.rings = [];
    this.popups = [];

    this.ringSpawnTimer = 1.4;
    this.ringSpawnCount = 0;
    this.stats = {
      ringsCleared: 0,
      smallRingsCleared: 0,
      moneyBagsCollected: 0,
      firePotsCleared: 0,
      hitsTaken: 0,
    };

    this._stars = this._createStars();
    this._resetEntities();
  }

  _createStars() {
    const stars = [];
    const fract = (n) => n - Math.floor(n);
    for (let i = 0; i < 42; i += 1) {
      const rx = fract(Math.sin(i * 127.1 + 311.7) * 43758.5453);
      const ry = fract(Math.sin(i * 269.5 + 183.3) * 43758.5453);
      stars.push({
        x: 16 + rx * (DISPLAY.WIDTH - 32),
        y: 62 + ry * 175,
        r: (i % 4) === 0 ? 1.8 : 1.1,
        phase: i * 0.7,
      });
    }
    return stars;
  }

  init(_context) {
    this.reset(_context);
  }

  reset(_context) {
    this.time = 0;
    this.cameraX = 0;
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
    this.ringSpawnTimer = 1.4;
    this.ringSpawnCount = 0;
  }

  updateAmbient(dt) {
    this.time += dt;
    this._updatePopups(dt);
  }

  /**
   * Fixed-timestep update.
   * @param {number} dt
   * @param {import('../engine/input.js').InputManager} input
   * @param {import('./stageInterface.js').StageContext} context
   */
  update(dt, input, context) {
    this.time += dt;
    this._updatePopups(dt);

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
      // Settle smoothly onto top of the 100m podium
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

    // 1. Update input buffer & coyote timers
    input.update(dt, this.player.grounded);

    // 2. Bonus countdown timer
    this.bonusTickAccum += dt;
    while (this.bonusTickAccum >= GAMEPLAY.BONUS_TICK_INTERVAL_SEC) {
      this.bonusTickAccum -= GAMEPLAY.BONUS_TICK_INTERVAL_SEC;
      this.bonus = Math.max(0, this.bonus - GAMEPLAY.BONUS_TICK_AMOUNT);
      if (this.bonus === 0) {
        this._triggerHit('TIME UP!');
        return;
      }
    }

    if (this.player.invulnTimer > 0) {
      this.player.invulnTimer = Math.max(0, this.player.invulnTimer - dt);
    }

    // 3. Player horizontal & jump physics
    this._updatePlayerPhysics(dt, input);

    // 4. Camera follows player smoothly
    this._updateCamera();

    // 5. Check 100m stage clear condition
    if (this.player.worldX >= TOTAL_COURSE_PX - 18) {
      this.phase = 'clearing';
      this.phaseTimer = GAMEPLAY.CLEAR_CELEBRATION_SEC;
      this.rings = [];
      this._spawnPopup(this.player.worldX, this.player.y - 92, '100M CLEAR!', PALETTE.POPUP_MONEY);
      return;
    }

    // 6. Spawn & move flaming hoops
    this._updateRings(dt, context);

    // 7. Check fire pots (collision & jump-over scoring)
    this._updateFirePots(context);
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
      // Responsive mid-air tuning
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

    // Jump execution (supports 100ms jump buffer & 80ms coyote time)
    if (input.consumeJump(this.player.grounded)) {
      this.player.vy = PHYSICS.JUMP_VELOCITY;
      this.player.grounded = false;
      if (axis > 0) {
        this.player.vx = PHYSICS.AIR_FORWARD_SPEED;
      } else if (axis < 0) {
        this.player.vx = -PHYSICS.AIR_BACKWARD_SPEED;
      }
    }

    // Integrate motion
    this.player.worldX += this.player.vx * dt;
    this.player.worldX = clamp(this.player.worldX, 0, TOTAL_COURSE_PX);

    if (!this.player.grounded) {
      this.player.vy += PHYSICS.GRAVITY * dt;
      this.player.y += this.player.vy * dt;

      if (this.player.y >= DISPLAY.GROUND_Y) {
        this.player.y = DISPLAY.GROUND_Y;
        this.player.vy = 0;
        this.player.grounded = true;
      }
    }

    // Advance gallop animation when moving on ground
    if (this.player.grounded && Math.abs(this.player.vx) > 10) {
      this.player.runCycle += dt * (Math.abs(this.player.vx) * 0.065);
    } else if (!this.player.grounded) {
      this.player.runCycle += dt * 4;
    }
  }

  _updateCamera() {
    const desired = this.player.worldX - STAGE1.PLAYER_SCREEN_ANCHOR_X;
    this.cameraX = clamp(desired, 0, MAX_CAMERA_X);
  }

  _updateRings(dt, context) {
    // Stop spawning new hoops when nearing the 100m finish podium
    const remainingMeters = STAGE1.TOTAL_METERS - this.getDistanceMeters();
    if (remainingMeters > 7) {
      this.ringSpawnTimer -= dt;
      if (this.ringSpawnTimer <= 0) {
        this._spawnRing();
        const span = DIFFICULTY.RING_SPAWN_MAX_SEC - DIFFICULTY.RING_SPAWN_MIN_SEC;
        // Deterministic-feeling slight variation for arcade rhythm
        const jitter = ((this.ringSpawnCount * 37) % 100) / 100;
        this.ringSpawnTimer = DIFFICULTY.RING_SPAWN_MIN_SEC + span * jitter;
      }
    }

    const playerHitbox = this.getPlayerHitbox();

    for (let i = this.rings.length - 1; i >= 0; i -= 1) {
      const ring = this.rings[i];
      ring.worldX -= ring.speed * dt;

      // Remove once scrolled well off left side
      if (ring.worldX < this.cameraX - 120) {
        this.rings.splice(i, 1);
        continue;
      }

      // Track whether player was airborne while crossing hoop center
      if (!this.player.grounded && Math.abs(ring.worldX - this.player.worldX) < 52) {
        ring.airborneCross = true;
      }

      // Check money bag pickup inside small ring
      if (ring.hasMoneyBag && !ring.moneyBagCollected) {
        const bagRect = this._getMoneyBagHitbox(ring);
        if (rectsOverlap(playerHitbox, bagRect)) {
          ring.moneyBagCollected = true;
          this.stats.moneyBagsCollected += 1;
          context.addScore(SCORES.MONEY_BAG_COLLECT, 'money_bag');
          this._spawnPopup(
            ring.worldX,
            ring.centerY - 24,
            `+${SCORES.MONEY_BAG_COLLECT}`,
            PALETTE.POPUP_MONEY
          );
        }
      }

      // Check hazard collision with top or bottom flaming rims
      if (this.player.invulnTimer <= 0) {
        const { topRim, bottomRim } = this._getRingRimHitboxes(ring);
        if (rectsOverlap(playerHitbox, topRim) || rectsOverlap(playerHitbox, bottomRim)) {
          this._triggerHit('OOPS!');
          return;
        }
      }

      // Award points once hoop is cleanly jumped through
      if (!ring.passed && ring.worldX < this.player.worldX - 12) {
        ring.passed = true;
        if (ring.airborneCross) {
          const pts = ring.isSmall ? SCORES.SMALL_RING_PASS : SCORES.LARGE_RING_PASS;
          this.stats.ringsCleared += 1;
          if (ring.isSmall) this.stats.smallRingsCleared += 1;
          context.addScore(pts, ring.isSmall ? 'small_ring' : 'large_ring');
          this._spawnPopup(this.player.worldX, this.player.y - 84, `+${pts}`, PALETTE.POPUP_TEXT);
        }
      }
    }
  }

  _spawnRing() {
    this.ringSpawnCount += 1;
    const isSmall = this.ringSpawnCount % DIFFICULTY.SMALL_RING_EVERY_N === 0;
    let spawnX = this.cameraX + DISPLAY.WIDTH + 70;

    // Fairness guard: shift slightly if spawning right over a fire pot
    for (const pot of this.firePots) {
      if (Math.abs(spawnX - pot.worldX) < DIFFICULTY.MIN_RING_CLEARANCE_X) {
        spawnX = pot.worldX + DIFFICULTY.MIN_RING_CLEARANCE_X;
      }
    }

    // Do not spawn past the finish podium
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

      // Track airborne jump over the pot
      if (!this.player.grounded && Math.abs(this.player.worldX - pot.worldX) < 36) {
        pot.airbornePass = true;
      }

      if (this.player.invulnTimer <= 0) {
        const potHitbox = this._getFirePotHitbox(pot);
        if (rectsOverlap(playerHitbox, potHitbox)) {
          this._triggerHit('HOT!');
          return;
        }
      }

      if (!pot.scored && pot.airbornePass && this.player.worldX > pot.worldX + 26) {
        pot.scored = true;
        this.stats.firePotsCleared += 1;
        context.addScore(SCORES.FIRE_POT_JUMP, 'fire_pot');
        this._spawnPopup(pot.worldX, DISPLAY.GROUND_Y - 76, `+${SCORES.FIRE_POT_JUMP}`, PALETTE.POPUP_TEXT);
      }
    }
  }

  _triggerHit(label) {
    this.phase = 'hit';
    this.phaseTimer = GAMEPLAY.HIT_FREEZE_SEC;
    this.player.vx = 0;
    this.player.vy = 0;
    this.stats.hitsTaken += 1;
    this._spawnPopup(this.player.worldX, this.player.y - 90, label, '#ff6b7a');
  }

  _respawnAtCheckpoint(input) {
    // Respawn safely behind the current 10m checkpoint (never on top of a fire pot)
    const currentMeters = this.getDistanceMeters();
    const checkpointMeters = Math.floor(currentMeters / STAGE1.MARKER_STEP_METERS) * STAGE1.MARKER_STEP_METERS;
    const safeMeters = Math.max(0, checkpointMeters === 0 ? 0 : checkpointMeters - 2.5);

    this.player.worldX = safeMeters * STAGE1.PIXELS_PER_METER;
    this.player.y = DISPLAY.GROUND_Y;
    this.player.vx = 0;
    this.player.vy = 0;
    this.player.grounded = true;
    this.player.facing = 1;
    this.player.invulnTimer = GAMEPLAY.INVULNERABLE_SEC;

    if (this.bonus <= 0) {
      this.bonus = GAMEPLAY.INITIAL_BONUS;
      this.bonusTickAccum = 0;
    }

    // Clear rings near respawn point so player never gets spawn-trapped
    this.rings = this.rings.filter((r) => r.worldX > this.player.worldX + 420);
    this.ringSpawnTimer = Math.max(this.ringSpawnTimer, 1.5);

    input.clearJumpState();
    this.phase = 'playing';
    this._updateCamera();
  }

  _spawnPopup(worldX, y, text, color) {
    this.popups.push({
      worldX,
      y,
      text,
      color,
      life: 0.9,
      maxLife: 0.9,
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

  // --- Hitbox Helpers (18% generous inward margin) ---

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
    // Slightly generous pickup box for satisfying collection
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

  // --- Rendering (Clean Canvas 2D Shapes, 60fps Lightweight) ---

  render(ctx, _alpha) {
    ctx.save();
    this._renderNightSky(ctx);
    this._renderCircusTentAndCrowd(ctx);
    this._renderArenaFloor(ctx);
    this._renderDistanceMarkers(ctx);
    this._renderFinishPodium(ctx);
    this._renderFirePots(ctx);

    // 2.5D Hoops: back half -> player -> front half
    for (const ring of this.rings) {
      this._renderRingHalf(ctx, ring, 'back');
    }

    this._renderPlayer(ctx);

    for (const ring of this.rings) {
      this._renderRingHalf(ctx, ring, 'front');
    }

    this._renderPopups(ctx);
    ctx.restore();
  }

  _renderNightSky(ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, DISPLAY.GROUND_Y);
    grad.addColorStop(0, PALETTE.SKY_TOP);
    grad.addColorStop(0.55, PALETTE.SKY_MID);
    grad.addColorStop(1, PALETTE.SKY_BOTTOM);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, DISPLAY.WIDTH, DISPLAY.HEIGHT);

    // Subtle twinkling night stars
    for (const star of this._stars) {
      const alpha = 0.45 + 0.4 * Math.sin(this.time * 2.2 + star.phase);
      ctx.fillStyle = `rgba(255, 244, 207, ${alpha.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(star.x, star.y, star.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Soft swaying circus spotlights
    const swayA = Math.sin(this.time * 0.7) * 80;
    const swayB = Math.cos(this.time * 0.55) * 90;
    this._drawSpotlight(ctx, 210, 0, 260 + swayA, DISPLAY.GROUND_Y, 170);
    this._drawSpotlight(ctx, 750, 0, 680 + swayB, DISPLAY.GROUND_Y, 185);
  }

  _drawSpotlight(ctx, topX, topY, bottomX, bottomY, spread) {
    ctx.fillStyle = PALETTE.SPOTLIGHT;
    ctx.beginPath();
    ctx.moveTo(topX - 18, topY);
    ctx.lineTo(topX + 18, topY);
    ctx.lineTo(bottomX + spread, bottomY);
    ctx.lineTo(bottomX - spread, bottomY);
    ctx.closePath();
    ctx.fill();
  }

  _renderCircusTentAndCrowd(ctx) {
    // Parallax circus awning canopy along top
    const stripeW = 64;
    const parallaxCanopy = -(this.cameraX * 0.18) % (stripeW * 2);
    for (let x = parallaxCanopy - stripeW * 2; x < DISPLAY.WIDTH + stripeW * 2; x += stripeW) {
      const index = Math.round((x - parallaxCanopy) / stripeW);
      ctx.fillStyle = index % 2 === 0 ? PALETTE.TENT_STRIPE_RED : PALETTE.TENT_STRIPE_CREAM;
      ctx.fillRect(x, 0, stripeW, 44);

      // Scalloped drape bottom
      ctx.beginPath();
      ctx.arc(x + stripeW * 0.5, 44, stripeW * 0.5, 0, Math.PI);
      ctx.fill();
    }

    // Gold trim bar
    ctx.fillStyle = PALETTE.TENT_TRIM_GOLD;
    ctx.fillRect(0, 42, DISPLAY.WIDTH, 4);

    // Distant crowd stands (parallax 0.35x)
    const standTop = 278;
    const standBottom = 380;
    ctx.fillStyle = PALETTE.CROWD_STAND;
    ctx.fillRect(0, standTop, DISPLAY.WIDTH, standBottom - standTop);

    // Tiered seating rows + stylized spectator silhouettes
    const rowSpacing = 24;
    const seatSpacing = 28;
    const crowdOffset = -(this.cameraX * 0.35) % seatSpacing;
    for (let row = 0; row < 4; row += 1) {
      const y = standTop + 14 + row * rowSpacing;
      ctx.fillStyle = PALETTE.CROWD_ROW;
      ctx.fillRect(0, y + 6, DISPLAY.WIDTH, 4);

      for (let x = crowdOffset - seatSpacing; x < DISPLAY.WIDTH + seatSpacing; x += seatSpacing) {
        const worldSeat = Math.floor((x + this.cameraX * 0.35) / seatSpacing) + row * 17;
        const color = PALETTE.CROWD_DOTS[Math.abs(worldSeat) % PALETTE.CROWD_DOTS.length];
        const bob = this.phase === 'clearing' || this.phase === 'cleared'
          ? Math.abs(Math.sin(this.time * 9 + worldSeat)) * 5
          : Math.sin(this.time * 2 + worldSeat) * 1.2;

        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(x + (row % 2) * 10, y - bob, 5.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Wooden arena barrier wall
    ctx.fillStyle = PALETTE.RAIL_WOOD;
    ctx.fillRect(0, 380, DISPLAY.WIDTH, 52);
    ctx.fillStyle = PALETTE.RAIL_TRIM;
    ctx.fillRect(0, 380, DISPLAY.WIDTH, 6);
    ctx.fillRect(0, 426, DISPLAY.WIDTH, 4);

    // Barrier posts (parallax 1.0x with world)
    const postSpacing = 128;
    const firstPost = Math.floor(this.cameraX / postSpacing) * postSpacing;
    ctx.fillStyle = '#4e2217';
    for (let wx = firstPost; wx <= this.cameraX + DISPLAY.WIDTH + postSpacing; wx += postSpacing) {
      const sx = wx - this.cameraX;
      ctx.fillRect(sx - 4, 386, 8, 40);
    }
  }

  _renderArenaFloor(ctx) {
    const floorGrad = ctx.createLinearGradient(0, DISPLAY.GROUND_Y, 0, DISPLAY.HEIGHT);
    floorGrad.addColorStop(0, PALETTE.ARENA_SAND_TOP);
    floorGrad.addColorStop(1, PALETTE.ARENA_SAND_BOTTOM);
    ctx.fillStyle = floorGrad;
    ctx.fillRect(0, DISPLAY.GROUND_Y, DISPLAY.WIDTH, DISPLAY.HEIGHT - DISPLAY.GROUND_Y);

    // Subtle track stripe
    ctx.fillStyle = PALETTE.ARENA_LANE;
    ctx.fillRect(0, DISPLAY.GROUND_Y + 6, DISPLAY.WIDTH, 10);

    // Foreground floor planks/markers scrolling at 1x speed
    const dashStep = 64;
    const startDash = Math.floor(this.cameraX / dashStep) * dashStep;
    ctx.fillStyle = 'rgba(72, 36, 14, 0.25)';
    for (let wx = startDash; wx <= this.cameraX + DISPLAY.WIDTH + dashStep; wx += dashStep) {
      const sx = wx - this.cameraX;
      ctx.fillRect(sx, DISPLAY.GROUND_Y + 26, 26, 4);
    }
  }

  _renderDistanceMarkers(ctx) {
    ctx.font = 'bold 15px ui-monospace, Menlo, Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    for (let meter = 0; meter <= STAGE1.TOTAL_METERS; meter += STAGE1.MARKER_STEP_METERS) {
      const sx = meter * STAGE1.PIXELS_PER_METER - this.cameraX;
      if (sx < -60 || sx > DISPLAY.WIDTH + 60) continue;

      const boardW = 62;
      const boardH = 28;
      const boardY = DISPLAY.GROUND_Y + 42;

      // Sign post
      ctx.fillStyle = '#5a2d1b';
      ctx.fillRect(sx - 4, DISPLAY.GROUND_Y + 22, 8, 24);

      // Sign board
      ctx.fillStyle = PALETTE.SIGN_BOARD;
      ctx.fillRect(sx - boardW * 0.5, boardY, boardW, boardH);
      ctx.strokeStyle = meter === STAGE1.TOTAL_METERS ? '#7ee8fa' : PALETTE.SIGN_BORDER;
      ctx.lineWidth = 2;
      ctx.strokeRect(sx - boardW * 0.5, boardY, boardW, boardH);

      // Label
      ctx.fillStyle = PALETTE.SIGN_TEXT;
      ctx.fillText(`${meter}M`, sx, boardY + boardH * 0.5 + 1);
    }
  }

  _renderFinishPodium(ctx) {
    const sx = TOTAL_COURSE_PX - this.cameraX;
    if (sx < -140 || sx > DISPLAY.WIDTH + 140) return;

    const w = STAGE1.PODIUM_WIDTH;
    const h = STAGE1.PODIUM_HEIGHT;
    const x = sx - w * 0.5;
    const y = DISPLAY.GROUND_Y - h;

    // Podium base
    ctx.fillStyle = PALETTE.PODIUM_RED;
    ctx.fillRect(x, y, w, h);

    // Vertical decorative gold bands
    ctx.fillStyle = PALETTE.PODIUM_GOLD;
    ctx.fillRect(x, y, w, 8);
    ctx.fillRect(x + 8, y + 8, 8, h - 8);
    ctx.fillRect(x + w - 16, y + 8, 8, h - 8);

    // Goal text
    ctx.fillStyle = '#fff5df';
    ctx.font = 'bold 14px ui-monospace, Menlo, Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('GOAL', sx, y + h * 0.58);
  }

  _renderFirePots(ctx) {
    for (const pot of this.firePots) {
      const sx = pot.worldX - this.cameraX;
      if (sx < -60 || sx > DISPLAY.WIDTH + 60) continue;

      const baseY = DISPLAY.GROUND_Y;
      const flicker = Math.sin(this.time * 16 + pot.meter) * 4;

      // Flame layers rising from pot
      this._drawFlamePlume(ctx, sx, baseY - 26, 17, 30 + flicker);

      // Cauldron body (trapezoid)
      ctx.fillStyle = PALETTE.POT_BODY;
      ctx.beginPath();
      ctx.moveTo(sx - 19, baseY - 26);
      ctx.lineTo(sx + 19, baseY - 26);
      ctx.lineTo(sx + 14, baseY);
      ctx.lineTo(sx - 14, baseY);
      ctx.closePath();
      ctx.fill();

      // Gold rim & emblem stripe
      ctx.fillStyle = PALETTE.POT_RIM;
      ctx.fillRect(sx - 22, baseY - 30, 44, 6);
      ctx.fillRect(sx - 13, baseY - 14, 26, 4);
    }
  }

  _drawFlamePlume(ctx, cx, baseY, halfWidth, height) {
    // Outer red-orange flame
    ctx.fillStyle = PALETTE.FIRE_OUTER;
    ctx.beginPath();
    ctx.moveTo(cx - halfWidth, baseY);
    ctx.quadraticCurveTo(cx - halfWidth * 0.7, baseY - height * 0.7, cx, baseY - height);
    ctx.quadraticCurveTo(cx + halfWidth * 0.7, baseY - height * 0.7, cx + halfWidth, baseY);
    ctx.closePath();
    ctx.fill();

    // Mid amber flame
    ctx.fillStyle = PALETTE.FIRE_MID;
    ctx.beginPath();
    ctx.moveTo(cx - halfWidth * 0.65, baseY);
    ctx.quadraticCurveTo(cx - halfWidth * 0.35, baseY - height * 0.55, cx, baseY - height * 0.78);
    ctx.quadraticCurveTo(cx + halfWidth * 0.35, baseY - height * 0.55, cx + halfWidth * 0.65, baseY);
    ctx.closePath();
    ctx.fill();

    // Inner bright core
    ctx.fillStyle = PALETTE.FIRE_CORE;
    ctx.beginPath();
    ctx.moveTo(cx - halfWidth * 0.32, baseY);
    ctx.quadraticCurveTo(cx, baseY - height * 0.52, cx + halfWidth * 0.32, baseY);
    ctx.closePath();
    ctx.fill();
  }

  /**
   * Renders either the back half (PI/2 .. 3PI/2) or front half (-PI/2 .. PI/2) of a flaming hoop
   * so Charlie & the lion visibly leap THROUGH the hoop.
   */
  _renderRingHalf(ctx, ring, side) {
    const sx = ring.worldX - this.cameraX;
    if (sx < -80 || sx > DISPLAY.WIDTH + 80) return;

    const startAngle = side === 'back' ? Math.PI * 0.5 : -Math.PI * 0.5;
    const endAngle = side === 'back' ? Math.PI * 1.5 : Math.PI * 0.5;
    const pulse = Math.sin(this.time * 18 + ring.worldX * 0.04) * 1.8;

    // Hanging cable from circus ceiling (drawn on back pass)
    if (side === 'back') {
      ctx.strokeStyle = 'rgba(220, 224, 245, 0.35)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(sx, 44);
      ctx.lineTo(sx, ring.centerY - ring.radiusY);
      ctx.stroke();
    }

    // Outer fire glow band
    ctx.strokeStyle = PALETTE.FIRE_OUTER;
    ctx.lineWidth = ring.rimThickness + 3 + pulse;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.ellipse(sx, ring.centerY, ring.radiusX, ring.radiusY, 0, startAngle, endAngle);
    ctx.stroke();

    // Mid flame band
    ctx.strokeStyle = PALETTE.FIRE_MID;
    ctx.lineWidth = ring.rimThickness * 0.68;
    ctx.beginPath();
    ctx.ellipse(sx, ring.centerY, ring.radiusX, ring.radiusY, 0, startAngle, endAngle);
    ctx.stroke();

    // Inner yellow core
    ctx.strokeStyle = PALETTE.FIRE_CORE;
    ctx.lineWidth = Math.max(2.5, ring.rimThickness * 0.28);
    ctx.beginPath();
    ctx.ellipse(sx, ring.centerY, ring.radiusX, ring.radiusY, 0, startAngle, endAngle);
    ctx.stroke();

    // Money bag hanging inside center of small ring (drawn on back pass so player overlaps naturally)
    if (side === 'back' && ring.hasMoneyBag && !ring.moneyBagCollected) {
      this._renderMoneyBag(ctx, sx, ring.centerY - 4);
    }
  }

  _renderMoneyBag(ctx, cx, cy) {
    const bob = Math.sin(this.time * 6) * 2.5;
    const y = cy + bob;

    // String tie
    ctx.strokeStyle = '#e5cf99';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx, y - 22);
    ctx.lineTo(cx, y - 12);
    ctx.stroke();

    // Bag pouch
    ctx.fillStyle = PALETTE.MONEY_BAG;
    ctx.beginPath();
    ctx.arc(cx, y + 2, 13, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = PALETTE.MONEY_BAG_SHADE;
    ctx.lineWidth = 2;
    ctx.stroke();

    // Bag top gather
    ctx.fillStyle = PALETTE.MONEY_BAG;
    ctx.beginPath();
    ctx.moveTo(cx - 7, y - 13);
    ctx.lineTo(cx + 7, y - 13);
    ctx.lineTo(cx + 4, y - 6);
    ctx.lineTo(cx - 4, y - 6);
    ctx.closePath();
    ctx.fill();

    // Dollar emblem
    ctx.fillStyle = '#5a3208';
    ctx.font = 'bold 14px ui-monospace, Menlo, Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('$', cx, y + 3);
  }

  _renderPlayer(ctx) {
    // Blink during post-respawn invulnerability
    if (this.player.invulnTimer > 0 && Math.floor(this.time * 16) % 2 === 0) {
      return;
    }

    const sx = this.player.worldX - this.cameraX;
    const feetY = this.player.y;
    const isHit = this.phase === 'hit';
    const isClear = this.phase === 'clearing' || this.phase === 'cleared';
    const isAirborne = !this.player.grounded;

    // Ground shadow
    const heightAboveGround = Math.max(0, DISPLAY.GROUND_Y - feetY);
    const shadowScale = clamp(1 - heightAboveGround / 220, 0.35, 1);
    ctx.fillStyle = 'rgba(12, 8, 18, 0.36)';
    ctx.beginPath();
    ctx.ellipse(sx, DISPLAY.GROUND_Y + 3, 30 * shadowScale, 6 * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(sx, feetY);
    ctx.scale(this.player.facing, 1);

    if (isHit) {
      const shake = Math.sin(this.time * 42) * 3;
      ctx.translate(shake, -2);
    }

    // --- LION ---
    const stride = isAirborne
      ? 0.9
      : Math.abs(this.player.vx) > 10
        ? Math.sin(this.player.runCycle)
        : 0;

    // Tail
    ctx.strokeStyle = PALETTE.LION_BODY;
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-26, -24);
    ctx.quadraticCurveTo(-38, -32 - Math.sin(this.time * 8) * 4, -36, -18);
    ctx.stroke();
    ctx.fillStyle = PALETTE.LION_MANE;
    ctx.beginPath();
    ctx.arc(-36, -17, 4.5, 0, Math.PI * 2);
    ctx.fill();

    // Back legs
    this._drawLionLeg(ctx, -18, -14, -stride * 10, isAirborne ? -5 : 0, '#c67d22');
    this._drawLionLeg(ctx, 14, -14, stride * 10, isAirborne ? -6 : 0, '#c67d22');

    // Lion torso
    ctx.fillStyle = PALETTE.LION_BODY;
    ctx.beginPath();
    ctx.roundRect(-27, -34, 52, 23, 11);
    ctx.fill();

    // Belly highlight
    ctx.fillStyle = PALETTE.LION_BELLY;
    ctx.beginPath();
    ctx.ellipse(-2, -16, 17, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Front legs
    this._drawLionLeg(ctx, -12, -14, stride * 11, isAirborne ? -5 : 0, PALETTE.LION_BODY);
    this._drawLionLeg(ctx, 20, -14, -stride * 11, isAirborne ? -6 : 0, PALETTE.LION_BODY);

    // Lion mane & head
    ctx.fillStyle = PALETTE.LION_MANE;
    ctx.beginPath();
    ctx.arc(23, -31, 16, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = PALETTE.LION_MANE_LIGHT;
    ctx.beginPath();
    ctx.arc(24, -31, 12.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = PALETTE.LION_BODY;
    ctx.beginPath();
    ctx.arc(27, -31, 9.5, 0, Math.PI * 2);
    ctx.fill();

    // Lion ear & face
    ctx.fillStyle = PALETTE.LION_BODY;
    ctx.beginPath();
    ctx.arc(21, -41, 4, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#1b1414';
    ctx.beginPath();
    ctx.arc(30, -33, 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(35, -29, 2.2, 0, Math.PI * 2);
    ctx.fill();

    // --- CHARLIE (Rider) ---
    const bounce = isAirborne ? -2 : Math.abs(stride) * 2;
    ctx.translate(-3, -34 - bounce);

    // Legs straddling lion
    ctx.fillStyle = '#204991';
    ctx.fillRect(-5, -6, 10, 12);

    // Red circus tunic
    ctx.fillStyle = PALETTE.CHARLIE_SUIT;
    ctx.beginPath();
    ctx.roundRect(-9, -24, 18, 20, 5);
    ctx.fill();

    // Gold chest trim
    ctx.fillStyle = PALETTE.CHARLIE_TRIM;
    ctx.fillRect(-5, -20, 10, 3);
    ctx.fillRect(-5, -14, 10, 3);

    // Arms (raised when jumping or celebrating)
    ctx.strokeStyle = PALETTE.CHARLIE_SUIT;
    ctx.lineWidth = 4.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    if (isClear) {
      const wave = Math.sin(this.time * 14) * 4;
      ctx.moveTo(-7, -20);
      ctx.lineTo(-16, -34 + wave);
      ctx.moveTo(7, -20);
      ctx.lineTo(16, -34 - wave);
    } else if (isAirborne || isHit) {
      ctx.moveTo(-7, -20);
      ctx.lineTo(-15, -29);
      ctx.moveTo(7, -20);
      ctx.lineTo(16, -28);
    } else {
      ctx.moveTo(-7, -19);
      ctx.lineTo(-13, -10);
      ctx.moveTo(7, -19);
      ctx.lineTo(15, -12);
    }
    ctx.stroke();

    // Head
    ctx.fillStyle = PALETTE.CHARLIE_SKIN;
    ctx.beginPath();
    ctx.arc(0, -31, 9, 0, Math.PI * 2);
    ctx.fill();

    // Eye & expression
    ctx.fillStyle = '#1b1414';
    if (isHit) {
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(2, -33);
      ctx.lineTo(6, -29);
      ctx.moveTo(6, -33);
      ctx.lineTo(2, -29);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(3.5, -31.5, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }

    // Blue circus cap
    ctx.fillStyle = PALETTE.CHARLIE_CAP;
    ctx.beginPath();
    ctx.arc(0, -35, 9, Math.PI, 0);
    ctx.fill();
    ctx.fillRect(-9, -36, 20, 3.5);
    ctx.fillStyle = PALETTE.CHARLIE_TRIM;
    ctx.fillRect(-9, -38, 18, 2);

    ctx.restore();
  }

  _drawLionLeg(ctx, hipX, hipY, swingX, liftY, color) {
    ctx.strokeStyle = color;
    ctx.lineWidth = 6.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(hipX, hipY);
    ctx.lineTo(hipX + swingX, -3 + liftY);
    ctx.stroke();
  }

  _renderPopups(ctx) {
    ctx.font = 'bold 18px ui-monospace, Menlo, Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    for (const p of this.popups) {
      const sx = p.worldX - this.cameraX;
      const alpha = clamp(p.life / p.maxLife, 0, 1);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = 'rgba(10, 12, 28, 0.78)';
      ctx.fillText(p.text, sx + 1.5, p.y + 1.5);
      ctx.fillStyle = p.color;
      ctx.fillText(p.text, sx, p.y);
      ctx.restore();
    }
  }
}
