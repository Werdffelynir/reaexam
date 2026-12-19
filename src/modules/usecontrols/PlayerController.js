import * as THREE from 'three';
import { PlayerStateMachine } from './PlayerStateMachine.js';
import { CameraRig } from './CameraRig.js';
import { PlayerAnimation } from './PlayerAnimation.js';



/**
 * Простий емітер подій на базі EventTarget з методом publish(event, data).
 * Якщо у тебе вже є свій eventBus — просто передай його в опціях.
 */
export function createEventBus() {
    const target = new EventTarget();
    return {
        publish(event, data) {
            target.dispatchEvent(new CustomEvent(event, { detail: data }));
        },
        on(event, handler) {
            const listener = (e) => handler(e.detail);
            target.addEventListener(event, listener);
            return () => target.removeEventListener(event, listener);
        },
    };
}

const DEFAULT_INPUTS = Object.freeze({
    forward: false,
    backward: false,
    up: false,
    down: false,
    left: false,
    right: false,
    jump: false,
    space: false,
    shift: false,
    ctrl: false,
    alt: false,
    q: false,
    e: false,
    f: false,
    r: false,
    dig1: false,
    dig2: false,
    dig3: false,
});

const _forwardVec = new THREE.Vector3();

export class PlayerController {
    #scene;
    #renderer;
    #camera;
    #root;
    #head;
    #eventBus;
    #disposeListeners = [];

    constructor(options = {}) {
        this.enabled = options.enabled ?? true;
        this.enabledMouse = options.enabledMouse ?? true;
        this.pointerLock = options.pointerLock ?? false;

        this.moveSpeed = options.moveSpeed ?? 1;
        this.turnSpeed = options.turnSpeed ?? 0.85;
        this.runMultiplier = options.runMultiplier ?? 3;
        this.walkBackDivisor = options.walkBackDivisor ?? 2;

        this.#scene = options.scene;
        this.#renderer = options.renderer;
        this.#camera = options.camera;
        this.#eventBus = options.eventBus ?? null;

        this.inputs = { ...DEFAULT_INPUTS, ...(options.inputs ?? {}) };

        // Модель опційна: якщо modelData не передано, створюємо легкий Object3D як тіло гравця
        const modelScene = options.modelData?.scene ?? null;
        const animations = options.modelData?.animations ?? [];

        this.#root = modelScene ?? new THREE.Object3D();
        if (modelScene && options.alignModelForward !== false && modelScene.children[0]) {
            modelScene.children[0].rotation.y += Math.PI;
        }

        this.#head = new THREE.Object3D();
        this.#head.position.set(0, options.headHeight ?? 1, 0);
        this.#root.add(this.#head);
        this.#head.add(this.#camera);

        if (options.position) {
            this.#root.position.copy(options.position);
        }

        this.#scene?.add(this.#root);

        this.stateMachine = new PlayerStateMachine(
            this.#eventBus,
            this.enabled ? 'idle' : 'disabled',
            options.stateEventName ?? 'player:state'
        );

        this.cameraRig = new CameraRig(this.#camera, this.#head, options.camera);
        this.animation = modelScene
            ? new PlayerAnimation(modelScene, animations, options.animationMap)
            : null;

        this.animation?.syncState(this.stateMachine.state);
        this.#bindMouseEvents();
    }

    get object() {
        return this.#root;
    }

    get state() {
        return this.stateMachine.state;
    }

    setEnabled(value) {
        this.enabled = Boolean(value);
        if (!this.enabled) {
            this.stateMachine.transition('disabled');
        } else if (this.stateMachine.state === 'disabled') {
            this.stateMachine.transition('idle');
        }
    }

    #getFlatForward(out = _forwardVec) {
        out.set(0, 0, -1).applyQuaternion(this.#root.quaternion);
        out.y = 0;
        return out.lengthSq() > 0 ? out.normalize() : out.set(0, 0, -1);
    }

    #resolveNextState() {
        if (!this.enabled) return 'disabled';
        if (this.inputs.backward) return 'walkBack';
        if (this.inputs.forward && this.inputs.shift) return 'run';
        if (this.inputs.forward) return 'walk';
        if (this.inputs.left || this.inputs.right || this.inputs.r || this.inputs.f) {
            return 'walk';
        }
        return 'idle';
    }

    update(dt) {
        this.animation?.update(dt);

        if (!this.enabled) {
            this.cameraRig.update(dt);
            return;
        }

        if (this.inputs.left) this.#root.rotation.y += this.turnSpeed * dt;
        if (this.inputs.right) this.#root.rotation.y -= this.turnSpeed * dt;

        let speed = this.moveSpeed;
        if (this.inputs.shift && !this.inputs.backward) {
            speed *= this.runMultiplier;
        }

        const forward = this.#getFlatForward();

        if (this.inputs.forward) {
            this.#root.position.addScaledVector(forward, speed * dt);
        }
        if (this.inputs.backward) {
            const backSpeed = (this.moveSpeed / this.walkBackDivisor) * dt;
            this.#root.position.addScaledVector(forward, -backSpeed);
        }
        if (this.inputs.r) this.#root.position.y += this.moveSpeed * dt;
        if (this.inputs.f) this.#root.position.y -= this.moveSpeed * dt;

        const nextState = this.#resolveNextState();
        const changed = this.stateMachine.transition(nextState, {
            position: this.#root.position,
            rotationY: this.#root.rotation.y,
        });

        if (changed || nextState !== 'idle') {
            this.animation?.syncState(nextState);
        }

        this.cameraRig.update(dt);
    }

    #bindMouseEvents() {
        const dom = this.#renderer?.domElement;
        if (!dom || !this.enabledMouse) return;

        const onContextMenu = (e) => e.preventDefault();

        const onMouseMove = (e) => {
            if (!this.enabled || !this.enabledMouse) return;
            if (e.buttons === 2 || document.pointerLockElement === dom) {
                this.cameraRig.rotateByPointer(e.movementX, e.movementY);
            }
            if (e.buttons === 4) {
                this.cameraRig.panOffset(e.movementX, e.movementY);
            }
        };

        const onClick = () => {
            if (!this.enabled || !this.enabledMouse || !this.pointerLock) return;
            dom.requestPointerLock?.();
        };

        dom.addEventListener('contextmenu', onContextMenu);
        dom.addEventListener('mousemove', onMouseMove);
        dom.addEventListener('click', onClick);

        this.#disposeListeners.push(() => {
            dom.removeEventListener('contextmenu', onContextMenu);
            dom.removeEventListener('mousemove', onMouseMove);
            dom.removeEventListener('click', onClick);
        });
    }

    dispose() {
        for (const off of this.#disposeListeners) off();
        this.#disposeListeners = [];
        this.#scene?.remove(this.#root);
    }
}

export function createFlashlight(options = {}) {
    return new THREE.SpotLight(
        options.color ?? 0xe0f06f,
        options.intensity ?? 5,
        options.distance ?? 100,
        options.angle ?? Math.PI / 4,
        options.penumbra ?? 0.5,
        options.decay ?? 0.85
    );
}