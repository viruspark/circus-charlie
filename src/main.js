import { DISPLAY, GAMEPLAY, SCENES } from './config.js';
import { GameLoop } from './engine/gameLoop.js';
import { InputManager } from './engine/input.js';
import { getHighScore, updateHighScore } from './engine/storage.js';
import { assertValidStage } from './stages/stageInterface.js';
import { Stage1Lion } from './stages/stage1_lion.js';

/**
 * 서커스 v2.0 — 씬 상태 머신 및 최상위 모달 제어
 * 씬 흐름: TITLE -> PLAYING -> CLEAR | GAME_OVER -> PLAYING / TITLE
 */
class CircusApp {
  constructor() {
    this.canvas = document.getElementById('game-canvas');
    if (!(this.canvas instanceof HTMLCanvasElement)) {
      throw new Error('게임 캔버스(#game-canvas)를 찾을 수 없습니다.');
    }

    this.ctx = this.canvas.getContext('2d');
    if (!this.ctx) {
      throw new Error('2D 캔버스 컨텍스트를 초기화할 수 없습니다.');
    }

    this.canvas.width = DISPLAY.WIDTH;
    this.canvas.height = DISPLAY.HEIGHT;

    this.ui = {
      score: document.getElementById('hud-score'),
      highScore: document.getElementById('hud-highscore'),
      distance: document.getElementById('hud-distance'),
      bonus: document.getElementById('hud-bonus'),
      lives: document.getElementById('hud-lives'),
      modal: document.getElementById('scene-modal'),
      modalKicker: document.getElementById('modal-kicker'),
      modalTitle: document.getElementById('modal-title'),
      modalSubtitle: document.getElementById('modal-subtitle'),
      modalStats: document.getElementById('modal-stats'),
      statDistance: document.getElementById('stat-distance'),
      statStageScore: document.getElementById('stat-stage-score'),
      statBonusScore: document.getElementById('stat-bonus-score'),
      statTotalScore: document.getElementById('stat-total-score'),
      statHighScore: document.getElementById('stat-high-score'),
      primaryBtn: document.getElementById('modal-primary-btn'),
      homeBtn: document.getElementById('modal-home-btn'),
      modalHint: document.getElementById('modal-hint'),
      modalAssetLink: document.getElementById('modal-asset-link'),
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
    };

    this.stageContext = this._createStageContext();
    this.stage.init(this.stageContext);

    this.loop = new GameLoop({
      update: (dt) => this._update(dt),
      render: (alpha) => this._render(alpha),
    });

    this._bindEvents();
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

  _bindEvents() {
    const { modal, primaryBtn, homeBtn } = this.ui;

    if (primaryBtn) {
      primaryBtn.addEventListener('click', () => {
        this.startNewRun();
      });
    }

    if (homeBtn) {
      homeBtn.addEventListener('click', () => {
        this.returnToTitle();
      });
    }

    if (modal) {
      // Esc 키로 모달이 닫혀 게임이 멈춘 채 방치되지 않도록 보호
      modal.addEventListener('cancel', (event) => {
        event.preventDefault();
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

  returnToTitle() {
    this.score = 0;
    this.lives = GAMEPLAY.INITIAL_LIVES;
    this.input.resetAll();
    this.stage.reset(this.stageContext);
    this._applyScene(SCENES.TITLE);
    this._syncHud(true);
  }

  _applyScene(nextScene) {
    this.scene = nextScene;
    const {
      modal,
      modalKicker,
      modalTitle,
      modalSubtitle,
      modalStats,
      statDistance,
      statStageScore,
      statBonusScore,
      statTotalScore,
      statHighScore,
      primaryBtn,
      homeBtn,
      modalHint,
      modalAssetLink,
    } = this.ui;

    if (!(modal instanceof HTMLDialogElement)) return;

    if (nextScene === SCENES.PLAYING) {
      if (modal.open) modal.close();
      return;
    }

    const stageHud = this.stage.getHudState();

    if (nextScene === SCENES.TITLE) {
      modalKicker.textContent = '파스텔 동화 리마스터';
      modalTitle.textContent = '서커스';
      modalSubtitle.textContent = '1막 · 사자 불고리 묘기';
      modalStats.hidden = true;
      primaryBtn.textContent = '공연 시작';
      homeBtn.hidden = true;
      modalHint.textContent = '이동: ← → 방향키 · 점프: 스페이스 / ↑';
      if (modalAssetLink) modalAssetLink.hidden = false;
    } else if (nextScene === SCENES.CLEAR) {
      modalKicker.textContent = '100m 완주 성공!';
      modalTitle.textContent = '무대 완주!';
      modalSubtitle.textContent = '관객들의 뜨거운 박수갈채!';
      modalStats.hidden = false;
      statDistance.textContent = `${stageHud.totalMeters}m / ${stageHud.totalMeters}m`;
      statStageScore.textContent = this._formatNumber(this.lastClearSummary.stageScore);
      statBonusScore.textContent = `+${this._formatNumber(this.lastClearSummary.bonusScore)}`;
      statTotalScore.textContent = this._formatNumber(this.lastClearSummary.totalScore);
      statHighScore.textContent = this._formatNumber(this.highScore);
      primaryBtn.textContent = '다시 도전';
      homeBtn.hidden = false;
      modalHint.textContent = '엔터 또는 스페이스 키로 바로 다시 도전할 수 있어요';
      if (modalAssetLink) modalAssetLink.hidden = true;
    } else if (nextScene === SCENES.GAME_OVER) {
      modalKicker.textContent = '아쉬운 실수였어요';
      modalTitle.textContent = '공연 종료';
      modalSubtitle.textContent = `도달 거리 ${stageHud.distanceMeters}m / ${stageHud.totalMeters}m`;
      modalStats.hidden = false;
      statDistance.textContent = `${stageHud.distanceMeters}m / ${stageHud.totalMeters}m`;
      statStageScore.textContent = this._formatNumber(this.score);
      statBonusScore.textContent = '0';
      statTotalScore.textContent = this._formatNumber(this.score);
      statHighScore.textContent = this._formatNumber(this.highScore);
      primaryBtn.textContent = '다시 도전';
      homeBtn.hidden = false;
      modalHint.textContent = '버튼을 누르거나 스페이스 키로 즉시 재도전하세요';
      if (modalAssetLink) modalAssetLink.hidden = true;
    }

    if (!modal.open) {
      modal.showModal();
    }
    if (primaryBtn) {
      primaryBtn.focus({ preventScroll: true });
    }
  }

  _update(dt) {
    if (this.scene === SCENES.PLAYING) {
      this.stage.update(dt, this.input, this.stageContext);
    } else {
      this.stage.updateAmbient(dt);
      if (this.input.consumeConfirm()) {
        // 버튼에 포커스가 있어 기본 click이 함께 실행되는 경우를 방지
        const active = document.activeElement;
        if (active !== this.ui.homeBtn && active !== this.ui.modalAssetLink) {
          this.startNewRun();
        }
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
      distance: `${stageHud.stageNumber}막 · ${stageHud.distanceMeters}m / ${stageHud.totalMeters}m`,
      bonus: String(stageHud.bonus).padStart(4, '0'),
      lives: this.lives > 0 ? Array.from({ length: this.lives }, () => '♥').join(' ') : '없음',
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

  _formatNumber(value) {
    return Math.max(0, Math.floor(value)).toLocaleString('ko-KR');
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
      returnToTitle: () => this.returnToTitle(),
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

new CircusApp();
