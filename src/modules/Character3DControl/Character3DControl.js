import * as THREE from "three";


//

/**
 *
 * ```
 * import {Character3DControl, Character3DAnimation} from "/src/modules/Character3DControl/Character3DControl.js"
 * const control = new Character3DControl(
 *     player,
 *     camera,
 *     renderer,
 *     eventBus,
 *     {
 *         moveSpeed: 1,
 *         turnSpeed: 0.85,
 *         pointerLock: false,
 *     }
 * );
 *
 * const animation = new Character3DAnimation(
 *     mixer,
 *     actions,
 *     eventBus
 * );
 *
 * // Game loop
 *
 * function update(dt) {
 *     control.update(dt);
 *     animation.update(dt);
 * }
 * ```
 *
 */
export class Character3DControl {

    constructor(player, camera, renderer, eventBus, options = {}) {

        this.player = player;
        this.camera = camera;
        this.renderer = renderer;
        this.eventBus = eventBus;

        this.enabled = options.enabled ?? true;
        this.enabledMouse = options.enabledMouse ?? true;
        this.pointerLock = options.pointerLock ?? false;

        this.moveSpeed = options.moveSpeed ?? 1;
        this.turnSpeed = options.turnSpeed ?? 0.85;

        this.cameraOffset = options.cameraOffset ?? new THREE.Vector3(0, 0.7, -0.3);
        this.mouseSensitivity = options.mouseSensitivity ?? 0.002;
        this.pitchLimit = options.pitchLimit ?? Math.PI / 2 - 0.1;

        this.inputs = options.inputs ?? {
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
        };

        this.yaw = 0;
        this.pitch = 0;
        this.ismoved = false;
        this.ismousemove = false;

        this.direction = new THREE.Vector3();
        this.camera.position.copy(this.cameraOffset);

        this.player.add(this.camera);

        this._onMouseMove = this.onMouseMove.bind(this);
        this._onMouseUp = this.onMouseUp.bind(this);
        this._onContextMenu = event => event.preventDefault();
        this._onClick = () => {
            if (this.enabled && this.enabledMouse && this.pointerLock) {
                this.renderer.domElement.requestPointerLock();
            }
        };

        this.connect();
    }

    connect() {
        if (!this.enabledMouse) return;

        const element = this.renderer.domElement;

        element.addEventListener('contextmenu', this._onContextMenu);
        element.addEventListener('mousemove', this._onMouseMove);
        element.addEventListener('mouseup', this._onMouseUp);
        element.addEventListener('click', this._onClick);
    }

    disconnect() {
        const element = this.renderer.domElement;

        element.removeEventListener('contextmenu', this._onContextMenu);
        element.removeEventListener('mousemove', this._onMouseMove);
        element.removeEventListener('mouseup', this._onMouseUp);
        element.removeEventListener('click', this._onClick);
    }

    onMouseMove(event) {
        if (!this.enabled || !this.enabledMouse) return;

        if (event.buttons === 2) {
            this.yaw -= event.movementX * this.mouseSensitivity;
            this.pitch -= event.movementY * this.mouseSensitivity;

            this.pitch = THREE.MathUtils.clamp(
                this.pitch,
                -this.pitchLimit,
                this.pitchLimit
            );

            this.player.rotation.y = this.yaw;
            this.camera.rotation.x = this.pitch;

            this.ismousemove = true;
        }

        if (event.buttons === 4) {
            this.camera.position.x -= event.movementX * this.mouseSensitivity;
            this.camera.position.y += event.movementY * this.mouseSensitivity;

            this.ismousemove = true;
        }
    }

    onMouseUp(event) {
        if (event.button === 2) {
            this.inputs.left = false;
            this.inputs.right = false;
            this.ismousemove = false;
        }
    }

    update(dt) {
        if (!this.enabled) return;

        const { inputs, player } = this;

        this.direction.set(0, 0, -1)
            .applyQuaternion(player.quaternion);

        this.direction.y = 0;
        this.direction.normalize();

        // Rotation

        if (inputs.left) {
            player.rotation.y += this.turnSpeed * dt;
        }

        if (inputs.right) {
            player.rotation.y -= this.turnSpeed * dt;
        }

        // Movement

        let speed = this.moveSpeed;

        if (inputs.shift && !inputs.backward) {
            speed *= 3;
        }

        if (inputs.forward) {
            player.position.addScaledVector(this.direction, speed * dt);
        }

        if (inputs.backward) {
            player.position.addScaledVector(this.direction, -speed * 0.5 * dt);
        }

        if (inputs.r) {
            player.position.y += this.moveSpeed * dt;
        }

        if (inputs.f) {
            player.position.y -= this.moveSpeed * dt;
        }

        // State

        const moving = inputs.forward || inputs.backward;
        const running = inputs.shift && inputs.forward;
        const turning = inputs.left || inputs.right;
        const vertical = inputs.r || inputs.f;

        this.ismoved = moving || turning || vertical;

        if (running) {
            this.eventBus.publish('control:run', { player, dt });
        } else if (inputs.backward) {
            this.eventBus.publish('control:walk-back', { player, dt });
        } else if (inputs.forward) {
            this.eventBus.publish('control:walk', { player, dt });
        } else if (this.ismoved) {
            this.eventBus.publish('control:move', { player, dt });
        } else {
            this.eventBus.publish('control:idle', { player, dt });
        }
    }

    get isRunning() {
        return this.enabled && this.inputs.shift && this.inputs.forward;
    }

    get isWalking() {
        return this.enabled && !this.inputs.shift && this.inputs.forward;
    }

    get isWalkingBack() {
        return this.enabled && this.inputs.backward;
    }

    dispose() {
        this.disconnect();
        this.player.remove(this.camera);
    }
}







export class Character3DAnimation {

    constructor(mixer, actions, eventBus, options = {}) {
        this.mixer = mixer;
        this.actions = actions;
        this.eventBus = eventBus;

        this.fadeDuration = options.fadeDuration ?? 0.1;

        this.currentAction = null;
        this.currentActionName = null;

        this.subscriptions = [
            ['control:idle', () => this.play('idle')],
            ['control:walk', () => this.play('walk', 0.9)],
            ['control:walk-back', () => this.play('walk', -0.45)],
            ['control:run', () => this.play('run')],
            ['control:move', () => this.play('idle')],
        ];

        for (const [event, callback] of this.subscriptions) {
            this.eventBus.subscribe(event, callback);
        }
    }

    play(name, timeScale = 1, duration = this.fadeDuration) {
        if (this.currentActionName === name && this.currentAction?.getEffectiveTimeScale() === timeScale) {
            return;
        }

        const action = this.actions[name];
        if (!action) return;

        this.currentAction?.fadeOut(duration);

        this.currentAction = action;
        this.currentActionName = name;

        action.reset()
            .setEffectiveWeight(1)
            .setEffectiveTimeScale(timeScale)
            .fadeIn(duration)
            .play();
    }

    update(dt) {
        this.mixer.update(dt);
    }

    dispose() {
        for (const [event, callback] of this.subscriptions) {
            this.eventBus.unsubscribe?.(event, callback);
        }

        this.currentAction?.stop();
        this.currentAction = null;
        this.currentActionName = null;
    }
}




/*


*/



