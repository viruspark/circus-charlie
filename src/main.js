import { DISPLAY, GAMEPLAY, SCENES } from './config.js';
import { GameLoop } from './engine/gameLoop.js';
import { InputManager } from './engine/input.js';
import { getHighScore, updateHighScore } from './engine/storage.js';
import { assertValidStage } from './stages/stageInterface.js';
import { Stage1Lion } from './stages/stage1_lion.js';

/**
 * Circus Charlie: Grand Encore — Scene State Machine & Bootstrap
 * Scenes: TITLE -> PLAYING -> CLEAR | GAME_OVER -> PLAYING
 */
class CircusCharlieApp {
  constructor() {
    this.canvas = document.getElementById('game-canvas');
    if (!(this.canvas instanceof HTMLCanvasElement)) {
      throw new Error('Missing #game-canvas element.');
    }

    this.ctx = this.canvas.getContext('2d');
    if (!this.ctx) {
      throw new Error('Could not acquire 2D canvas context.');
    }

    // Lock internal logical resolution to 960x540
    this.canvas.width = DISPLAY.WIDTH;
    this.canvas.height = DISPLAY.HEIGHT;

    this.ui = {
      score: document.getElementById('hud-score'),
      highScore: document.getElementById('hud-highscore'),
      distance: document.getElementById('hud-distance'),
      bonus: document.getElementById('hud-bonus'),
      lives: document.getElementById('hud-lives'),
      fps: document.getElementById('hud-fps'),
      overlay: document.getElementById('scene-overlay'),
      overlayKicker: document.getElementById('overlay-kicker'),
      overlayTitle: document.getElementById('overlay-title'),
      overlaySubtitle: document.getElementById('overlay-subtitle'),
      overlayStats: document.getElementById('overlay-stats'),
      statStageScore: document.getElementById('stat-stage-score'),
      statBonusScore: document.getElementById('stat-bonus-score'),
      statTotalScore: document.getElementById('stat-total-score'),
      statHighScore: document.getElementById('stat-high-score'),
      actionBtn: document.getElementById('overlay-action-btn'),
      overlayHint: document.getElementById('overlay-hint'),
    };

    this.input = new InputManager({
      leftBtn: document.getElementById('btn-left'),
      rightBtn: document.getElementById('btn-right'),
      jumpBtn: document.getElementById('btn-jump'),
    });

    this.stage = new Stage1Lion();
    assertValidStage(this.stage);

    this.scene = SCENES.TITLE;
    this.score = 0;
    this.highScore = getHighScore();
    this.lives = GAMEPLAY.INITIAL_LIVES;
    this.lastClearSummary = { stageScore: 0, bonusScore: 0, totalScore: 0 };

    this._hudCache = {
      score: '',
      highScore: '',
      distance: '',
      bonus: '',
      lives: '',
      fps: '',
    };

    this.stageContext = this._createStageContext();
    this.stage.init(this.stageContext);

    this.loop = new GameLoop({
      update: (dt) => this._update(dt),
      render: (alpha) => this._render(alpha),
    });

    this._bindOverlayEvents();
    this._applyScene(SCENES.TITLE);
    this._syncHud(true);
    this._exposeDebugHandle();
    this.loop.start();
  }

  _createStageContext() {
    const self = this;
    return {
      get score() {
        return self.score;
      },
      get highScore() {
        return self.highScore;
      },
      get lives() {
        return self.lives;
      },
      addScore: (points) => {
        const delta = Math.max(0, Math.floor(points));
        this.score += delta;
        if (this.score > this.highScore) {
          this.highScore = updateHighScore(this.score);
        }
      },
      loseLife: () => {
        this.lives = Math.max(0, this.lives - 1);
        return this.lives;
      },
      onStageClear: (bonusRemaining) => {
        const stageScore = this.score;
        const bonusScore = Math.max(0, Math.floor(bonusRemaining));
        this.score += bonusScore;
        this.highScore = updateHighScore(this.score);
        this.lastClearSummary = {
          stageScore,
          bonusScore,
          totalScore: this.score,
        };
        this._applyScene(SCENES.CLEAR);
      },
      onGameOver: () => {
        this.highScore = updateHighScore(this.score);
        this._applyScene(SCENES.GAME_OVER);
      },
    };
  }

  _bindOverlayEvents() {
    if (this.ui.actionBtn) {
      this.ui.actionBtn.addEventListener('click', () => {
        this.startNewRun();
      });
    }

    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) {
        this.loop.resetTiming();
      }
    });
  }

  startNewRun() {
    this.score = 0;
    this.lives = GAMEPLAY.INITIAL_LIVES;
    this.input.resetAll();
    this.stage.reset(this.stageContext);
    this._applyScene(SCENES.PLAYING);
    this._syncHud(true);
  }

  _applyScene(nextScene) {
    this.scene = nextScene;
    const {
      overlay,
      overlayKicker,
      overlayTitle,
      overlaySubtitle,
      overlayStats,
      statStageScore,
      statBonusScore,
      statTotalScore,
      statHighScore,
      actionBtn,
      overlayHint,
    } = this.ui;

    if (!overlay) return;

    if (nextScene === SCENES.PLAYING) {
      overlay.hidden = true;
      return;
    }

    overlay.hidden = false;

    if (nextScene === SCENES.TITLE) {
      overlayKicker.textContent = 'GRAND ENCORE · PHASE 1 MVP';
      overlayTitle.textContent = 'CIRCUS CHARLIE';
      overlaySubtitle.textContent = 'STAGE 1 · FLAMING HOOP LION JUMP';
      overlayStats.hidden = true;
      actionBtn.textContent = 'START SHOW';
      overlayHint.textContent = 'MOVE: ← → / A D  ·  JUMP: SPACE / ↑ / W';
    } else if (nextScene === SCENES.CLEAR) {
      overlayKicker.textContent = '100M GOAL REACHED!';
      overlayTitle.textContent = 'STAGE 1 CLEAR';
      overlaySubtitle.textContent = 'BRAVO! THE CROWD GOES WILD!';
      overlayStats.hidden = false;
      statStageScore.textContent = this._formatScore(this.lastClearSummary.stageScore);
      statBonusScore.textContent = `+${this._formatScore(this.lastClearSummary.bonusScore)}`;
      statTotalScore.textContent = this._formatScore(this.lastClearSummary.totalScore);
      statHighScore.textContent = this._formatScore(this.highScore);
      actionBtn.textContent = 'PLAY AGAIN';
      overlayHint.textContent = 'PRESS ENTER OR SPACE TO PLAY AGAIN';
    } else if (nextScene === SCENES.GAME_OVER) {
      overlayKicker.textContent = 'THE CURTAIN FALLS';
      overlayTitle.textContent = 'GAME OVER';
      overlaySubtitle.textContent = `REACHED ${this.stage.getHudState().distanceMeters}M / 100M`;
      overlayStats.hidden = false;
      statStageScore.textContent = this._formatScore(this.score);
      statBonusScore.textContent = '000000';
      statTotalScore.textContent = this._formatScore(this.score);
      statHighScore.textContent = this._formatScore(this.highScore);
      actionBtn.textContent = 'TRY AGAIN';
      overlayHint.textContent = 'PRESS ENTER OR SPACE TO RESTART';
    }
  }

  _update(dt) {
    if (this.scene === SCENES.PLAYING) {
      this.stage.update(dt, this.input, this.stageContext);
    } else {
      this.stage.updateAmbient(dt);
      if (this.input.consumeConfirm()) {
        this.startNewRun();
      }
    }
    this._syncHud(false);
  }

  _render(alpha) {
    this.stage.render(this.ctx, alpha);
  }

  _syncHud(force) {
    const stageHud = this.stage.getHudState();
    const next = {
      score: this._formatScore(this.score),
      highScore: this._formatScore(this.highScore),
      distance: `${String(stageHud.distanceMeters).padStart(3, '0')}M / ${stageHud.totalMeters}M`,
      bonus: String(stageHud.bonus).padStart(4, '0'),
      lives: this.lives > 0 ? Array.from({ length: this.lives }, () => '♥').join(' ') : '—',
      fps: String(this.loop.getFps()),
    };

    for (const [key, value] of Object.entries(next)) {
      if (force || this._hudCache[key] !== value) {
        this._hudCache[key] = value;
        if (this.ui[key]) {
          this.ui[key].textContent = value;
        }
      }
    }
  }

  _formatScore(value) {
    return String(Math.max(0, Math.floor(value))).padStart(6, '0');
  }

  _exposeDebugHandle() {
    window.__CIRCUS_DEBUG__ = {
      getState: () => ({
        scene: this.scene,
        score: this.score,
        highScore: this.highScore,
        lives: this.lives,
        fps: this.loop.getFps(),
        totalTicks: this.loop.getTotalTicks(),
        hud: this.stage.getHudState(),
        phase: this.stage.phase,
        player: { ...this.stage.player },
        rings: this.stage.rings.map((r) => ({ ...r })),
        firePots: this.stage.firePots.map((p) => ({ ...p })),
        stats: { ...this.stage.stats },
        inputTiming: this.input.getTimingDebug(),
      }),
      startNewRun: () => this.startNewRun(),
      stepFixed: (frames = 1) => {
        for (let i = 0; i < frames; i += 1) {
          this._update(1 / 60);
        }
        this._render(1);
      },
      setVirtualInput: (action, pressed) => this.input.setVirtualInput(action, pressed),
      spawnTestRing: (isSmall = false, offsetX = 180) => {
        this.stage.rings.push({
          worldX: this.stage.player.worldX + offsetX,
          centerY: isSmall ? 286 : 278,
          radiusX: isSmall ? 19 : 22,
          radiusY: isSmall ? 84 : 102,
          rimThickness: isSmall ? 12 : 13,
          speed: isSmall ? 185 : 150,
          isSmall,
          hasMoneyBag: isSmall,
          moneyBagCollected: false,
          airborneCross: false,
          passed: false,
        });
      },
      teleportMeters: (meters) => {
        this.stage.player.worldX = meters * 64;
        this.stage.player.y = DISPLAY.GROUND_Y;
        this.stage.player.vx = 0;
        this.stage.player.vy = 0;
        this.stage.player.grounded = true;
        this.stage.player.invulnTimer = 0;
        this.stage.rings = [];
        this.stage._updateCamera();
      },
    };
  }
}

new CircusCharlieApp();
