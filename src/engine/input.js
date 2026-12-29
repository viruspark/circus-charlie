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
 * Handles keyboard + multi-touch pointer inputs, 100ms jump buffering, and 80ms coyote time.
 */
export class InputManager {
  /**
   * @param {{ leftBtn?: HTMLElement | null, rightBtn?: HTMLElement | null, jumpBtn?: HTMLElement | null }} [touchElements]
   */
  constructor(touchElements = {}) {
    this._keyCounts = { left: new Set(), right: new Set(), jump: new Set(), confirm: new Set() };
    this._pointerCounts = { left: new Set(), right: new Set(), jump: new Set() };
    this._virtualState = { left: false, right: false, jump: false };

    this._prevJumpHeld = false;
    this._prevConfirmHeld = false;

    this._jumpBufferTimer = 0;
    this._coyoteTimer = 0;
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
        this._confirmQueued = true;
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
            // Ignore capture errors on synthetic events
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
   * Advance jump buffer and coyote timers on each fixed tick.
   * @param {number} dt
   * @param {boolean} isGrounded
   */
  update(dt, isGrounded) {
    if (isGrounded) {
      this._coyoteTimer = INPUT.COYOTE_TIME_SEC;
    } else if (this._coyoteTimer > 0) {
      this._coyoteTimer = Math.max(0, this._coyoteTimer - dt);
    }

    if (this._jumpBufferTimer > 0) {
      this._jumpBufferTimer = Math.max(0, this._jumpBufferTimer - dt);
    }

    this._prevJumpHeld = this.isJumpHeld();
    this._prevConfirmHeld = this._isConfirmHeld();
  }

  queueJumpBuffer() {
    this._jumpBufferTimer = INPUT.JUMP_BUFFER_SEC;
  }

  /**
   * Programmatic input helper (useful for accessibility/automated verification).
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

  /**
   * Returns -1 (left), 0 (neutral/both), or +1 (right).
   */
  getHorizontalAxis() {
    const left = this.isLeftHeld() ? 1 : 0;
    const right = this.isRightHeld() ? 1 : 0;
    return right - left;
  }

  /**
   * Consumes a buffered jump if grounded or within the 80ms coyote window.
   * @param {boolean} isGrounded
   * @returns {boolean}
   */
  consumeJump(isGrounded) {
    const canJump = isGrounded || this._coyoteTimer > 0;
    if (this._jumpBufferTimer > 0 && canJump) {
      this._jumpBufferTimer = 0;
      this._coyoteTimer = 0;
      return true;
    }
    return false;
  }

  /**
   * Consumes a fresh Enter/Space confirm press for menu overlays.
   * @returns {boolean}
   */
  consumeConfirm() {
    if (!this._confirmQueued) return false;
    this._confirmQueued = false;
    return true;
  }

  clearJumpState() {
    this._jumpBufferTimer = 0;
    this._coyoteTimer = 0;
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
    this._confirmQueued = false;
  }

  getTimingDebug() {
    return {
      jumpBufferMs: Math.round(this._jumpBufferTimer * 1000),
      coyoteMs: Math.round(this._coyoteTimer * 1000),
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
