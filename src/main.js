import { DISPLAY, GAMEPLAY, SCENES } from './config.js';
import { preloadGameAssets } from './assets/imageLoader.js';
import { SoundEngine } from './engine/audio.js';
import { GameLoop } from './engine/gameLoop.js';
import { InputManager } from './engine/input.js';
import { getHighScore, updateHighScore } from './engine/storage.js';
import { assertValidStage } from './stages/stageInterface.js';
import { Stage1Lion } from './stages/stage1_lion.js';

/**
 * 서커스 v3.0 — 6종 PNG 에셋 프리로더 · Web Audio 사운드 · 씬 상태 머신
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
      combo: document.getElementById('hud-combo'),
      comboCapsule: document.getElementById('hud-combo-capsule'),
      distance: document.getElementById('hud-distance'),
      barDistance: document.getElementById('bar-distance'),
      showtimeBox: document.getElementById('showtime-gauge-box'),
      showtimeTitle: document.getElementById('hud-showtime-title'),
      showtimeValue: document.getElementById('hud-showtime-value'),
      barShowtime: document.getElementById('bar-showtime'),
      bonus: document.getElementById('hud-bonus'),
      lives: document.getElementById('hud-lives'),
      soundToggleBtn: document.getElementById('btn-sound-toggle'),
      soundIcon: document.getElementById('sound-icon'),
      soundLabel: document.getElementById('sound-label'),
      modal: document.getElementById('scene-modal'),
      modalKicker: document.getElementById('modal-kicker'),
      modalTitle: document.getElementById('modal-title'),
      modalSubtitle: document.getElementById('modal-subtitle'),
      modalLoading: document.getElementById('modal-loading'),
      loadingStatus: document.getElementById('loading-status'),
      loadingBar: document.getElementById('loading-bar'),
      modalStats: document.getElementById('modal-stats'),
      statDistance: document.getElementById('stat-distance'),
      statStageScore: document.getElementById('stat-stage-score'),
      statBonusScore: document.getElementById('stat-bonus-score'),
      statTotalScore: document.getElementById('stat-total-score'),
      statHighScore: document.getElementById('stat-high-score'),
      modalActions: document.getElementById('modal-actions'),
      primaryBtn: document.getElementById('modal-primary-btn'),
      homeBtn: document.getElementById('modal-home-btn'),
      modalHint: document.getElementById('modal-hint'),
      modalAssetLink: document.getElementById('modal-asset-link'),
    };

    this.audio = new SoundEngine();
    this.input = new InputManager({
      leftBtn: document.getElementById('btn-left'),
      rightBtn: document.getElementById('btn-right'),
      jumpBtn: document.getElementById('btn-jump'),
    });

    this.stage = new Stage1Lion();
    assertValidStage(this.stage);

    this.assetsReady = false;
    this.assets = null;
    this.scene = SCENES.TITLE;
    this.score = 0;
    this.highScore = getHighScore();
    this.lives = GAMEPLAY.INITIAL_LIVES;
    this.lastClearSummary = { stageScore: 0, bonusScore: 0, totalScore: 0 };

    this._hudCache = {
      score: '',
      highScore: '',
      combo: '',
      comboHot: false,
      distance: '',
      distancePct: -1,
      showtimePct: -1,
      showtimeActive: false,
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
    this._syncSoundButton();
    this._applyScene(SCENES.TITLE);
    this._syncHud(true);
    this._exposeDebugHandle();
    this.loop.start();

    this._bootAssets();
  }

  async _bootAssets() {
    try {
      this.assets = await preloadGameAssets(({ progress, label }) => {
        const pct = Math.round(progress * 100);
        if (this.ui.loadingStatus) {
          this.ui.loadingStatus.textContent = `${label} 불러오는 중... ${pct}%`;
        }
        if (this.ui.loadingBar) {
          this.ui.loadingBar.style.width = `${pct}%`;
        }
      });

      this.assetsReady = true;
      if (this.ui.modalLoading) this.ui.modalLoading.hidden = true;
      if (this.ui.modalActions) this.ui.modalActions.hidden = false;
      if (this.scene === SCENES.TITLE && this.ui.primaryBtn) {
        this.ui.primaryBtn.focus({ preventScroll: true });
      }
    } catch {
      if (this.ui.loadingStatus) {
        this.ui.loadingStatus.textContent = '에셋을 불러오지 못했습니다. 새로고침해 주세요.';
      }
    }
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
      get audio() {
        return self.audio;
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
        this.audio.stopBgm();
        this._applyScene(SCENES.CLEAR);
      },
      onGameOver: () => {
        this.highScore = updateHighScore(this.score);
        this.audio.stopBgm();
        this._applyScene(SCENES.GAME_OVER);
      },
    };
  }

  _bindEvents() {
    const { modal, primaryBtn, homeBtn, soundToggleBtn } = this.ui;

    if (primaryBtn) {
      primaryBtn.addEventListener('click', () => {
        if (!this.assetsReady) return;
        this.startNewRun();
      });
    }

    if (homeBtn) {
      homeBtn.addEventListener('click', () => {
        this.returnToTitle();
      });
    }

    if (soundToggleBtn) {
      soundToggleBtn.addEventListener('click', () => {
        this.audio.toggleMute();
        this._syncSoundButton();
      });
    }

    if (modal) {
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

  _syncSoundButton() {
    const muted = this.audio.isMuted();
    if (this.ui.soundToggleBtn) {
      this.ui.soundToggleBtn.classList.toggle('is-muted', muted);
      this.ui.soundToggleBtn.setAttribute('aria-pressed', String(!muted));
    }
    if (this.ui.soundIcon) {
      this.ui.soundIcon.textContent = muted ? '🔇' : '🔊';
    }
    if (this.ui.soundLabel) {
      this.ui.soundLabel.textContent = muted ? '소리 꺼짐' : '소리 켜짐';
    }
  }

  startNewRun() {
    if (!this.assetsReady) return;
    this.score = 0;
    this.lives = GAMEPLAY.INITIAL_LIVES;
    this.input.resetAll();
    this.stage.reset(this.stageContext);
    this.audio.unlock();
    this.audio.setFeverMode(false);
    this.audio.startBgm();
    this._applyScene(SCENES.PLAYING);
    this._syncHud(true);
  }

  returnToTitle() {
    this.score = 0;
    this.lives = GAMEPLAY.INITIAL_LIVES;
    this.input.resetAll();
    this.stage.reset(this.stageContext);
    this.audio.stopBgm();
    this.audio.setFeverMode(false);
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
      modalLoading,
      modalActions,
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

    if (modalLoading) modalLoading.hidden = this.assetsReady;
    if (modalActions) modalActions.hidden = !this.assetsReady;

    if (nextScene === SCENES.TITLE) {
      modalKicker.textContent = '실사급 파스텔 일러스트 에디션';
      modalTitle.textContent = '서커스';
      modalSubtitle.textContent = '1막 · 사자 불고리 묘기';
      modalStats.hidden = true;
      primaryBtn.textContent = '공연 시작';
      homeBtn.hidden = true;
      modalHint.textContent = '공중에서 점프를 한 번 더 누르면 공중 묘기가 발동해요!';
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
    if (this.assetsReady && primaryBtn) {
      primaryBtn.focus({ preventScroll: true });
    }
  }

  _update(dt) {
    if (this.scene === SCENES.PLAYING) {
      this.stage.update(dt, this.input, this.stageContext);
    } else {
      this.stage.updateAmbient(dt, this.scene === SCENES.TITLE);
      if (this.assetsReady && this.input.consumeConfirm()) {
        const active = document.activeElement;
        if (active !== this.ui.homeBtn && active !== this.ui.modalAssetLink) {
          this.startNewRun();
        }
      }
    }
    this._syncHud(false);
  }

  _render(alpha) {
    this.stage.render(this.ctx, alpha, {
      isTitleDemo: this.scene === SCENES.TITLE,
    });
  }

  _syncHud(force) {
    const stageHud = this.stage.getHudState();
    const scoreStr = this._formatScore(this.score);
    const highScoreStr = this._formatScore(this.highScore);
    const comboStr = `${stageHud.combo}연속`;
    const comboHot = stageHud.combo >= 3;
    const distanceStr = `${stageHud.distanceMeters}m / ${stageHud.totalMeters}m`;
    const distancePct = Math.round(stageHud.progressRatio * 100);
    const showtimePct = stageHud.showtimeGauge;
    const showtimeActive = stageHud.showtimeActive;
    const bonusStr = String(stageHud.bonus).padStart(4, '0');
    const livesStr = this.lives > 0 ? Array.from({ length: this.lives }, () => '♥').join(' ') : '없음';

    if (force || this._hudCache.score !== scoreStr) {
      this._hudCache.score = scoreStr;
      if (this.ui.score) this.ui.score.textContent = scoreStr;
    }
    if (force || this._hudCache.highScore !== highScoreStr) {
      this._hudCache.highScore = highScoreStr;
      if (this.ui.highScore) this.ui.highScore.textContent = highScoreStr;
    }
    if (force || this._hudCache.combo !== comboStr) {
      this._hudCache.combo = comboStr;
      if (this.ui.combo) this.ui.combo.textContent = comboStr;
    }
    if (force || this._hudCache.comboHot !== comboHot) {
      this._hudCache.comboHot = comboHot;
      if (this.ui.comboCapsule) this.ui.comboCapsule.classList.toggle('is-hot', comboHot);
    }
    if (force || this._hudCache.distance !== distanceStr) {
      this._hudCache.distance = distanceStr;
      if (this.ui.distance) this.ui.distance.textContent = distanceStr;
    }
    if (force || this._hudCache.distancePct !== distancePct) {
      this._hudCache.distancePct = distancePct;
      if (this.ui.barDistance) this.ui.barDistance.style.width = `${distancePct}%`;
    }
    if (force || this._hudCache.showtimePct !== showtimePct || this._hudCache.showtimeActive !== showtimeActive) {
      this._hudCache.showtimePct = showtimePct;
      this._hudCache.showtimeActive = showtimeActive;
      if (this.ui.barShowtime) this.ui.barShowtime.style.width = `${showtimePct}%`;
      if (this.ui.showtimeValue) {
        this.ui.showtimeValue.textContent = showtimeActive ? '발동 중!' : `${showtimePct}%`;
      }
      if (this.ui.showtimeTitle) {
        this.ui.showtimeTitle.textContent = showtimeActive ? '쇼타임!' : '쇼타임 게이지';
      }
      if (this.ui.showtimeBox) {
        this.ui.showtimeBox.classList.toggle('is-fever', showtimeActive);
      }
    }
    if (force || this._hudCache.bonus !== bonusStr) {
      this._hudCache.bonus = bonusStr;
      if (this.ui.bonus) this.ui.bonus.textContent = bonusStr;
    }
    if (force || this._hudCache.lives !== livesStr) {
      this._hudCache.lives = livesStr;
      if (this.ui.lives) this.ui.lives.textContent = livesStr;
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
        assetsReady: this.assetsReady,
        assetKeys: this.assets ? Object.keys(this.assets) : [],
        assetInfo: this.assets
          ? Object.fromEntries(
              Object.entries(this.assets).map(([k, v]) => [
                k,
                {
                  w: v.width,
                  h: v.height,
                  natural: `${v.naturalWidth}x${v.naturalHeight}`,
                  hasSplit: Boolean(v.backCanvas && v.frontCanvas),
                  footRatio: Number(v.bounds.footRatio.toFixed(3)),
                },
              ])
            )
          : {},
        scene: this.scene,
        score: this.score,
        highScore: this.highScore,
        lives: this.lives,
        muted: this.audio.isMuted(),
        fps: this.loop.getFps(),
        totalTicks: this.loop.getTotalTicks(),
        hud: this.stage.getHudState(),
        phase: this.stage.phase,
        player: { ...this.stage.player },
        rings: this.stage.rings.map((r) => ({ ...r })),
        starsRemaining: this.stage.stars.filter((s) => !s.collected).length,
        stats: { ...this.stage.stats },
        inputTiming: this.input.getTimingDebug(),
      }),
      startNewRun: () => this.startNewRun(),
      returnToTitle: () => this.returnToTitle(),
      triggerShowtime: () => this.stage.triggerShowtime(this.stageContext),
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
          size: isSmall ? 248 : 288,
          speed: isSmall ? 182 : 148,
          isSmall,
          hasCenterStar: isSmall,
          centerStarCollected: false,
          airborneCross: false,
          bestCenterOffset: 999,
          passed: false,
        });
      },
      teleportMeters: (meters) => {
        this.stage.player.worldX = meters * 68;
        this.stage.player.y = DISPLAY.GROUND_Y;
        this.stage.player.vx = 0;
        this.stage.player.vy = 0;
        this.stage.player.grounded = true;
        this.stage.player.invulnTimer = 0;
        this.stage.player.airTrickUsed = false;
        this.stage.player.spinTimer = 0;
        this.stage.player.spinAngle = 0;
        this.stage.rings = [];
        this.stage._updateCamera();
      },
    };
  }
}

new CircusApp();
