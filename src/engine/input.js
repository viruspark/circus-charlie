import { INPUT } from '../config.js';

const KEY_TO_ACTION = Object.freeze({
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
  Space: 'jump',
  ArrowUp: 'jump',
  KeyW: 'jump',
  Enter: 'confirm',
});

/**
 * 키보드 + 모바일 멀티터치 포인터 입력, 100ms 점프 버퍼링, 80ms 코요테 타임,
 * 그리고 공중 묘기(에어 트릭)용 2단 점프 트리거를 관리합니다.
 */
export class InputManager {
  /**
   * @param {{ leftBtn?: HTMLElement | null, rightBtn?: HTMLElement | null, jumpBtn?: HTMLElement | null }} [touchElements]
   */
  constructor(touchElements = {}) {
    this._keyCounts = { left: new Set(), right: new Set(), jump: new Set(), confirm: new Set() };
    this._pointerCounts = { left: new Set(), right: new Set(), jump: new Set() };
    this._virtualState = { left: false, right: false, jump: false };

    this._jumpBufferTimer = 0;
    this._coyoteTimer = 0;
    this._airTrickQueued = false;
    this._confirmQueued = false;

    this._touchButtons = {
      left: touchElements.leftBtn ?? null,
      right: touchElements.rightBtn ?? null,
      jump: touchElements.jumpBtn ?? null,
    };

    this._cleanups = [];
    this._bindKeyboard();
    this._bindTouchControls();
    this._bindWindowGuards();
  }

  _bindKeyboard() {
    const onKeyDown = (event) => {
      const action = KEY_TO_ACTION[event.code];
      if (!action) return;

      if (
        event.code === 'Space' ||
        event.code === 'ArrowUp' ||
        event.code === 'ArrowDown' ||
        event.code === 'ArrowLeft' ||
        event.code === 'ArrowRight'
      ) {
        event.preventDefault();
      }

      const wasJumpHeld = this.isJumpHeld();
      const wasConfirmHeld = this._isConfirmHeld();

      this._keyCounts[action].add(event.code);

      if (action === 'jump' && !wasJumpHeld) {
        this.queueJumpBuffer();
      }
      if ((action === 'confirm' || event.code === 'Space') && !wasConfirmHeld) {
        const isButtonEnter =
          event.code === 'Enter' &&
          (event.target instanceof HTMLButtonElement || event.target instanceof HTMLAnchorElement);
        if (!isButtonEnter) {
          this._confirmQueued = true;
        }
      }
    };

    const onKeyUp = (event) => {
      const action = KEY_TO_ACTION[event.code];
      if (!action) return;
      this._keyCounts[action].delete(event.code);
    };

    window.addEventListener('keydown', onKeyDown, { passive: false });
    window.addEventListener('keyup', onKeyUp);
    this._cleanups.push(() => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    });
  }

  _bindTouchControls() {
    for (const [action, button] of Object.entries(this._touchButtons)) {
      if (!button) continue;

      const onPointerDown = (event) => {
        event.preventDefault();
        if (typeof button.setPointerCapture === 'function') {
          try {
            button.setPointerCapture(event.pointerId);
          } catch {
            // 합성 포인터 이벤트 캡처 오류 무시
          }
        }
        const wasJumpHeld = this.isJumpHeld();
        this._pointerCounts[action].add(event.pointerId);
        button.classList.add('is-active');

        if (action === 'jump' && !wasJumpHeld) {
          this.queueJumpBuffer();
        }
      };

      const releasePointer = (event) => {
        this._pointerCounts[action].delete(event.pointerId);
        if (this._pointerCounts[action].size === 0) {
          button.classList.remove('is-active');
        }
      };

      const onContextMenu = (event) => event.preventDefault();

      button.addEventListener('pointerdown', onPointerDown, { passive: false });
      button.addEventListener('pointerup', releasePointer);
      button.addEventListener('pointercancel', releasePointer);
      button.addEventListener('lostpointercapture', releasePointer);
      button.addEventListener('contextmenu', onContextMenu);

      this._cleanups.push(() => {
        button.removeEventListener('pointerdown', onPointerDown);
        button.removeEventListener('pointerup', releasePointer);
        button.removeEventListener('pointercancel', releasePointer);
        button.removeEventListener('lostpointercapture', releasePointer);
        button.removeEventListener('contextmenu', onContextMenu);
      });
    }
  }

  _bindWindowGuards() {
    const clearAll = () => this.resetAll();
    const onVisibility = () => {
      if (document.hidden) clearAll();
    };

    window.addEventListener('blur', clearAll);
    document.addEventListener('visibilitychange', onVisibility);
    this._cleanups.push(() => {
      window.removeEventListener('blur', clearAll);
      document.removeEventListener('visibilitychange', onVisibility);
    });
  }

  /**
   * 고정 틱마다 점프 버퍼와 코요테 타이머를 갱신합니다.
   * @param {number} dt
   * @param {boolean} isGrounded
   */
  update(dt, isGrounded) {
    if (isGrounded) {
      this._coyoteTimer = INPUT.COYOTE_TIME_SEC;
      this._airTrickQueued = false;
    } else if (this._coyoteTimer > 0) {
      this._coyoteTimer = Math.max(0, this._coyoteTimer - dt);
    }

    if (this._jumpBufferTimer > 0) {
      this._jumpBufferTimer = Math.max(0, this._jumpBufferTimer - dt);
    }
  }

  queueJumpBuffer() {
    this._jumpBufferTimer = INPUT.JUMP_BUFFER_SEC;
    if (this._coyoteTimer <= 0) {
      this._airTrickQueued = true;
    }
  }

  /**
   * @param {'left' | 'right' | 'jump'} action
   * @param {boolean} pressed
   */
  setVirtualInput(action, pressed) {
    if (!(action in this._virtualState)) return;
    const wasJumpHeld = this.isJumpHeld();
    this._virtualState[action] = Boolean(pressed);
    if (action === 'jump' && pressed && !wasJumpHeld) {
      this.queueJumpBuffer();
    }
  }

  isLeftHeld() {
    return (
      this._keyCounts.left.size > 0 ||
      this._pointerCounts.left.size > 0 ||
      this._virtualState.left
    );
  }

  isRightHeld() {
    return (
      this._keyCounts.right.size > 0 ||
      this._pointerCounts.right.size > 0 ||
      this._virtualState.right
    );
  }

  isJumpHeld() {
    return (
      this._keyCounts.jump.size > 0 ||
      this._pointerCounts.jump.size > 0 ||
      this._virtualState.jump
    );
  }

  getHorizontalAxis() {
    const left = this.isLeftHeld() ? 1 : 0;
    const right = this.isRightHeld() ? 1 : 0;
    return right - left;
  }

  /**
   * 착지 또는 코요테 타임(80ms) 내 버퍼링된 점프를 소비합니다.
   * @param {boolean} isGrounded
   * @returns {boolean}
   */
  consumeJump(isGrounded) {
    const canJump = isGrounded || this._coyoteTimer > 0;
    if (this._jumpBufferTimer > 0 && canJump) {
      this._jumpBufferTimer = 0;
      this._coyoteTimer = 0;
      this._airTrickQueued = false;
      return true;
    }
    return false;
  }

  /**
   * 공중에서 새로 누른 점프 입력을 공중 묘기(에어 트릭)로 소비합니다.
   * @returns {boolean}
   */
  consumeAirTrick() {
    if (!this._airTrickQueued) return false;
    this._airTrickQueued = false;
    this._jumpBufferTimer = 0;
    return true;
  }

  consumeConfirm() {
    if (!this._confirmQueued) return false;
    this._confirmQueued = false;
    return true;
  }

  clearJumpState() {
    this._jumpBufferTimer = 0;
    this._coyoteTimer = 0;
    this._airTrickQueued = false;
  }

  resetAll() {
    for (const set of Object.values(this._keyCounts)) set.clear();
    for (const set of Object.values(this._pointerCounts)) set.clear();
    for (const button of Object.values(this._touchButtons)) {
      if (button) button.classList.remove('is-active');
    }
    this._virtualState.left = false;
    this._virtualState.right = false;
    this._virtualState.jump = false;
    this._jumpBufferTimer = 0;
    this._coyoteTimer = 0;
    this._airTrickQueued = false;
    this._confirmQueued = false;
  }

  getTimingDebug() {
    return {
      jumpBufferMs: Math.round(this._jumpBufferTimer * 1000),
      coyoteMs: Math.round(this._coyoteTimer * 1000),
      airTrickQueued: this._airTrickQueued,
    };
  }

  _isConfirmHeld() {
    return this._keyCounts.confirm.size > 0 || this._keyCounts.jump.has('Space');
  }

  destroy() {
    this.resetAll();
    for (const cleanup of this._cleanups) cleanup();
    this._cleanups = [];
  }
}
