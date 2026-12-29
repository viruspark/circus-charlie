/**
 * 서커스 Web Audio API 경쾌한 서커스 BGM & 효과음 엔진
 * - 점프, 별 획득(연속 상승 음계), 불고리 완벽 통과, 피격, 완주 효과음과
 *   서커스 행진곡 BGM(소리 켜기/끄기 토글)을 제공합니다.
 */

const MUTE_STORAGE_KEY = 'circus_v3_sound_muted';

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

  startBgm() {
    if (this._bgmPlaying) return;
    this._bgmPlaying = true;
    this._bgmStep = 0;
    this._bgmTimer = window.setInterval(() => this._tickBgm(), 215);
  }

  stopBgm() {
    this._bgmPlaying = false;
    if (this._bgmTimer !== null) {
      window.clearInterval(this._bgmTimer);
      this._bgmTimer = null;
    }
  }

  _tickBgm() {
    if (!this._bgmPlaying || this._muted || !this._ctx || this._ctx.state !== 'running') {
      return;
    }

    const now = this._ctx.currentTime;
    const idx = this._bgmStep % CIRCUS_MELODY.length;
    const melodyHz = CIRCUS_MELODY[idx];
    const bassHz = CIRCUS_BASS[idx];
    const dur = 0.17;

    if (melodyHz > 0) {
      this._playTone(melodyHz, now, dur, 'triangle', 0.32, this._bgmGain);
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
