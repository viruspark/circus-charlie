/**
 * 서커스 v3.0 Web Audio API 경쾌한 서커스 BGM & 효과음 엔진
 * - 외부 오디오 파일 없이 부드러운 오르골·칼리오페 톤의 서커스 행진곡과 효과음을 합성합니다.
 * - 별 연속 획득 시 음계가 올라가는 콤보 사운드, 공중 묘기 차임, 완벽 통과 화음,
 *   쇼타임 피버 팡파르 및 BGM 속도 업을 지원합니다.
 */

const MUTE_STORAGE_KEY = 'circus_v3_sound_muted';

// 밝은 다장조 서커스 멜로디 (Hz)
const CIRCUS_MELODY = [
  523.25, 659.25, 783.99, 659.25, 880.0, 783.99, 659.25, 587.33,
  523.25, 587.33, 659.25, 783.99, 659.25, 587.33, 523.25, 0,
  698.46, 880.0, 1046.5, 880.0, 783.99, 659.25, 587.33, 659.25,
  783.99, 659.25, 587.33, 523.25, 587.33, 783.99, 523.25, 0,
];

const CIRCUS_BASS = [
  261.63, 392.0, 261.63, 392.0, 220.0, 329.63, 293.66, 392.0,
  261.63, 392.0, 261.63, 329.63, 293.66, 392.0, 261.63, 196.0,
  174.61, 261.63, 174.61, 261.63, 261.63, 392.0, 293.66, 392.0,
  261.63, 329.63, 293.66, 392.0, 196.0, 293.66, 261.63, 196.0,
];

// 별 연속 획득 상승 음계 (C5 -> C7 펜타토닉/메이저 조합)
const STAR_SCALE = [
  523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51, 1567.98, 1760.0,
];

export class SoundEngine {
  constructor() {
    this._ctx = null;
    this._masterGain = null;
    this._bgmGain = null;
    this._sfxGain = null;

    this._muted = this._loadMutedPref();
    this._bgmTimer = null;
    this._bgmStep = 0;
    this._bgmPlaying = false;
    this._feverMode = false;
  }

  _loadMutedPref() {
    try {
      return window.localStorage.getItem(MUTE_STORAGE_KEY) === '1';
    } catch {
      return false;
    }
  }

  _saveMutedPref(muted) {
    try {
      window.localStorage.setItem(MUTE_STORAGE_KEY, muted ? '1' : '0');
    } catch {
      // ignore storage errors
    }
  }

  /**
   * 사용자 입력 시 AudioContext를 안전하게 활성화합니다.
   */
  unlock() {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return false;

    try {
      if (!this._ctx) {
        this._ctx = new AudioCtx();
        this._masterGain = this._ctx.createGain();
        this._bgmGain = this._ctx.createGain();
        this._sfxGain = this._ctx.createGain();

        this._masterGain.gain.value = this._muted ? 0 : 0.72;
        this._bgmGain.gain.value = 0.24;
        this._sfxGain.gain.value = 0.65;

        this._bgmGain.connect(this._masterGain);
        this._sfxGain.connect(this._masterGain);
        this._masterGain.connect(this._ctx.destination);
      }

      if (this._ctx.state === 'suspended') {
        this._ctx.resume().catch(() => {});
      }
      return true;
    } catch {
      return false;
    }
  }

  isMuted() {
    return this._muted;
  }

  setMuted(muted) {
    this._muted = Boolean(muted);
    this._saveMutedPref(this._muted);
    if (this._masterGain && this._ctx) {
      this._masterGain.gain.setTargetAtTime(this._muted ? 0 : 0.72, this._ctx.currentTime, 0.02);
    }
    return this._muted;
  }

  toggleMute() {
    this.unlock();
    return this.setMuted(!this._muted);
  }

  setFeverMode(active) {
    const next = Boolean(active);
    if (this._feverMode === next) return;
    this._feverMode = next;
    if (this._bgmPlaying) {
      this._restartBgmInterval();
    }
  }

  startBgm() {
    if (this._bgmPlaying) return;
    this._bgmPlaying = true;
    this._bgmStep = 0;
    this._restartBgmInterval();
  }

  stopBgm() {
    this._bgmPlaying = false;
    if (this._bgmTimer !== null) {
      window.clearInterval(this._bgmTimer);
      this._bgmTimer = null;
    }
  }

  _restartBgmInterval() {
    if (this._bgmTimer !== null) {
      window.clearInterval(this._bgmTimer);
      this._bgmTimer = null;
    }
    const stepMs = this._feverMode ? 170 : 215;
    this._bgmTimer = window.setInterval(() => this._tickBgm(), stepMs);
  }

  _tickBgm() {
    if (!this._bgmPlaying || this._muted || !this._ctx || this._ctx.state !== 'running') {
      return;
    }

    const now = this._ctx.currentTime;
    const idx = this._bgmStep % CIRCUS_MELODY.length;
    const melodyHz = CIRCUS_MELODY[idx];
    const bassHz = CIRCUS_BASS[idx];
    const dur = this._feverMode ? 0.14 : 0.17;

    if (melodyHz > 0) {
      this._playTone(
        this._feverMode ? melodyHz * 1.122 : melodyHz,
        now,
        dur,
        'triangle',
        0.32,
        this._bgmGain
      );
      if (this._feverMode && idx % 2 === 0) {
        this._playTone(melodyHz * 1.5, now + 0.03, 0.09, 'sine', 0.16, this._bgmGain);
      }
    }

    if (bassHz > 0) {
      this._playTone(bassHz, now, dur * 0.9, 'sine', 0.25, this._bgmGain);
    }

    this._bgmStep += 1;
  }

  _playTone(freq, startTime, duration, type, peakGain, targetNode, slideToFreq = null) {
    if (!this._ctx || !targetNode || this._muted) return;
    try {
      const osc = this._ctx.createOscillator();
      const gain = this._ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, startTime);
      if (slideToFreq !== null) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(40, slideToFreq), startTime + duration);
      }

      gain.gain.setValueAtTime(0.0001, startTime);
      gain.gain.linearRampToValueAtTime(peakGain, startTime + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

      osc.connect(gain);
      gain.connect(targetNode);
      osc.start(startTime);
      osc.stop(startTime + duration + 0.02);
    } catch {
      // ignore scheduling edge cases
    }
  }

  playJump() {
    if (!this.unlock() || this._muted || !this._ctx) return;
    const now = this._ctx.currentTime;
    this._playTone(300, now, 0.14, 'triangle', 0.34, this._sfxGain, 640);
  }

  playAirTrick() {
    if (!this.unlock() || this._muted || !this._ctx) return;
    const now = this._ctx.currentTime;
    const notes = [659.25, 880.0, 1174.66, 1318.51];
    notes.forEach((hz, i) => {
      this._playTone(hz, now + i * 0.04, 0.14, 'triangle', 0.28, this._sfxGain);
    });
  }

  /**
   * 별 획득 시 콤보에 따라 음계가 상승하는 효과음
   * @param {number} comboStep
   */
  playStarPickup(comboStep = 0) {
    if (!this.unlock() || this._muted || !this._ctx) return;
    const now = this._ctx.currentTime;
    const idx = Math.min(STAR_SCALE.length - 1, Math.max(0, comboStep));
    const hz = STAR_SCALE[idx];
    this._playTone(hz, now, 0.12, 'sine', 0.34, this._sfxGain);
    this._playTone(hz * 1.5, now + 0.025, 0.11, 'triangle', 0.18, this._sfxGain);
  }

  playPerfectPass() {
    if (!this.unlock() || this._muted || !this._ctx) return;
    const now = this._ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((hz, i) => {
      this._playTone(hz, now + i * 0.032, 0.22, 'triangle', 0.26, this._sfxGain);
    });
  }

  playShowtimeStart() {
    if (!this.unlock() || this._muted || !this._ctx) return;
    const now = this._ctx.currentTime;
    const fanfare = [523.25, 659.25, 783.99, 1046.5, 1318.51];
    fanfare.forEach((hz, i) => {
      this._playTone(hz, now + i * 0.06, 0.28, 'triangle', 0.34, this._sfxGain);
      this._playTone(hz * 0.5, now + i * 0.06, 0.26, 'sine', 0.18, this._sfxGain);
    });
  }

  playObstacleSmash() {
    if (!this.unlock() || this._muted || !this._ctx) return;
    const now = this._ctx.currentTime;
    this._playTone(440, now, 0.12, 'triangle', 0.32, this._sfxGain, 980);
    this._playTone(880, now + 0.04, 0.16, 'sine', 0.24, this._sfxGain);
  }

  playHit() {
    if (!this.unlock() || this._muted || !this._ctx) return;
    const now = this._ctx.currentTime;
    this._playTone(340, now, 0.28, 'sawtooth', 0.22, this._sfxGain, 110);
  }

  playClear() {
    if (!this.unlock() || this._muted || !this._ctx) return;
    const now = this._ctx.currentTime;
    const finale = [523.25, 659.25, 783.99, 1046.5, 987.77, 1046.5];
    const offsets = [0, 0.09, 0.18, 0.28, 0.42, 0.54];
    finale.forEach((hz, i) => {
      this._playTone(hz, now + offsets[i], i === 5 ? 0.45 : 0.18, 'triangle', 0.32, this._sfxGain);
    });
  }

  destroy() {
    this.stopBgm();
    if (this._ctx) {
      this._ctx.close().catch(() => {});
      this._ctx = null;
    }
  }
}
