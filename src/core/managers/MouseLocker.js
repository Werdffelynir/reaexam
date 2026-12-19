import {REACORE_EVENTS} from "../ReaCore.js";

/**
 * Tool need init before
 * ```
 * MouseLocker.init(this.rea, renderer.domElement)
 *
 *
 * ```
 */
export class MouseLocker {
    static rea = null;
    static _canvas = null;
    static _onClick = null;
    static _onLockChange = null;
    static _onLockError = null;

    static get isLocked() {
        return this._canvas !== null && document.pointerLockElement === this._canvas;
    }

    static init(rea, canvas) {
        this.rea = rea
        if (!canvas) return;

        if (this._canvas) this.destroy();

        this._canvas = canvas;

        this._onClick = () => {
            if (!this.isLocked) {
                this.requestLock();
            }
        };

        this._onLockChange = () => {
            if (document.pointerLockElement === this._canvas) {
                this.rea?.eventBus.publish(REACORE_EVENTS.Mouse.locked, { canvas: this._canvas });
            } else {
                this.rea?.eventBus.publish(REACORE_EVENTS.Mouse.free, { canvas: this._canvas });
            }

            this.rea?.eventBus.publish(REACORE_EVENTS.Mouse.change, { canvas: this._canvas });
        };

        this._onLockError = (err) => {
            this.rea?.eventBus.publish(REACORE_EVENTS.Mouse.lockError, { error: err });
        };

        this._canvas.addEventListener('click', this._onClick);
        document.addEventListener('pointerlockchange', this._onLockChange);
        document.addEventListener('pointerlockerror', this._onLockError);
    }

    static requestLock(canvas = this._canvas) {
        if (!canvas || document.pointerLockElement === canvas) return;

        try {
            const promise = canvas.requestPointerLock();
            // У сучасних браузерах requestPointerLock повертає Promise (може відхилитись після швидкого Esc)
            if (promise && typeof promise.catch === 'function') {
                promise.catch((err) => {
                    this.rea?.eventBus.publish(REACORE_EVENTS.Mouse.lockError, { error: err });
                });
            }
        } catch (err) {
            this.rea?.eventBus.publish(REACORE_EVENTS.Mouse.lockError, { error: err });
        }
    }

    static unlock() {
        if (!document.pointerLockElement) return;

        try {
            document.exitPointerLock();
        } catch (err) {
            // Ignore if the document has already lost focus
        }
    }

    static destroy() {
        if (this._canvas && this._onClick) {
            this._canvas.removeEventListener('click', this._onClick);
        }
        if (this._onLockChange) {
            document.removeEventListener('pointerlockchange', this._onLockChange);
        }
        if (this._onLockError) {
            document.removeEventListener('pointerlockerror', this._onLockError);
        }
        this._canvas = null;
        this._onClick = null;
        this._onLockChange = null;
        this._onLockError = null;
    }
}