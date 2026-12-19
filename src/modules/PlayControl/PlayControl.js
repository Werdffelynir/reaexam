import * as THREE from "three";



export class PlayControl {

    constructor(player, camera, renderer, eventBus, options = {}) {

        this.player = player;
        this.camera = camera;
        this.renderer = renderer;
        this.eventBus = eventBus;
        this.enabled = options.enabled ?? true;

        this.inputs = options.inputs ?? {
            forward: false,
            backward: false,
            left: false,
            right: false,
            up: false,
            down: false,
            jump: false,
            shift: false,
            ctrl: false,
            alt: false,
            space: false,
            q: false,
            e: false,
            f: false,
            r: false,
            dig1: false,
            dig2: false,
            dig3: false,
        };

        this.currentState = null;
    }

    setEnabled(enabled) {
        this.enabled = enabled;
    }

    setState(state, data = {}) {
        if (this.currentState === state) return;

        this.currentState = state;
        this.eventBus.publish(`control:${state}`, {
            player: this.player,
            ...data,
        });
    }

    update(dt) {}

    dispose() {}
}





export class CharacterPlayControl extends PlayControl {

    static STATE_IDLE = "idle"
    static STATE_WALK = "walk"
    static STATE_RUN = "run"
    static STATE_MOVE = "move"
    static STATE_WALKBACK = "walk-back"

    constructor(player, camera, renderer, eventBus, options = {}) {
        super(player, camera, renderer, eventBus, options);

        this.moveSpeed = options.moveSpeed ?? 1;
        this.runSpeed = options.runSpeed ?? 3;
        this.backwardSpeed = options.backwardSpeed ?? 0.5;
        this.turnSpeed = options.turnSpeed ?? 0.85;

        this.direction = new THREE.Vector3();
        this.ismoved = false;
    }

    updateMovement(dt) {
        const { inputs, player } = this;

        const { forward, backward, left, right, shift, r, f } = inputs;

        // Rotation

        if (left) player.rotation.y += this.turnSpeed * dt;
        if (right) player.rotation.y -= this.turnSpeed * dt;

        // Direction

        this.direction.set(0, 0, -1)
            .applyQuaternion(player.quaternion);

        this.direction.y = 0;
        this.direction.normalize();

        // Movement

        const speed = this.moveSpeed *
            (shift && !backward ? this.runSpeed : 1);

        if (forward) {
            player.position.addScaledVector(this.direction, speed * dt);
        }

        if (backward) {
            player.position.addScaledVector(
                this.direction,
                -this.moveSpeed * this.backwardSpeed * dt
            );
        }

        if (r) player.position.y += this.moveSpeed * dt;
        if (f) player.position.y -= this.moveSpeed * dt;

        // State

        this.ismoved = forward || backward || left || right || r || f;

        if (shift && forward) {
            this.setState('run');

        } else if (backward) {
            this.setState('walk-back');

        } else if (forward) {
            this.setState('walk');

        } else if (left || right) {
            this.setState('turn');

        } else if (this.ismoved) {
            this.setState('move');

        } else {
            this.setState('idle');
        }
    }


    update(dt) {
        if (!this.enabled) return;

        this.updateMovement(dt);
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
}






export class FirstPersonPlayControl extends CharacterPlayControl {

    constructor(player, camera, renderer, eventBus, options = {}) {
        super(player, camera, renderer, eventBus, options);

        this.enabledMouse = options.enabledMouse ?? true;
        this.pointerLock = options.pointerLock ?? false;

        this.mouseSensitivity = options.mouseSensitivity ?? 0.002;
        this.pitchLimit = options.pitchLimit ?? Math.PI / 2 - 0.1;

        this.cameraOffset = options.cameraOffset ?? new THREE.Vector3(0, 0.7, -0.3);

        this.yaw = player.rotation.y;
        this.pitch = 0;
        this.ismousemove = false;

        this.camera.position.copy(this.cameraOffset);
        this.player.add(this.camera);

        this._onWheel = this.onWheel.bind(this);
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

        element.addEventListener('mousemove', this._onMouseMove);
        element.addEventListener('mouseup', this._onMouseUp);
        element.addEventListener('contextmenu', this._onContextMenu);
        element.addEventListener('click', this._onClick);
        element.addEventListener('wheel', this._onWheel);
    }

    disconnect() {
        const element = this.renderer.domElement;

        element.removeEventListener('mousemove', this._onMouseMove);
        element.removeEventListener('mouseup', this._onMouseUp);
        element.removeEventListener('contextmenu', this._onContextMenu);
        element.removeEventListener('click', this._onClick);
        element.removeEventListener('wheel', this._onWheel);
    }

    onWheel(event) {
        if (!this.enabled || !this.enabledMouse) return;

        if (event.altKey || event.shiftKey) {
            this.camera.position.z += 10 * this.mouseSensitivity * (event.deltaY > 0 ? 1 : -1);
            this.ismousemove = true;
        }
    }

    onMouseMove(event) {
        if (!this.enabled || !this.enabledMouse) return;

        // console.log("onWheel", this.mouseSensitivity * (event.deltaY > 0 ? 1 : -1))

        if (this.pointerLock || event.buttons === 2) {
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
        if (event.button === 2 || event.button === 1) {
            this.ismousemove = false;
        }
    }

    update(dt) {
        super.update(dt);
    }

    dispose() {
        this.disconnect();
        this.player.remove(this.camera);
    }
}




export class PlayControlAnimation {

    constructor(mixer, actions, eventBus, options = {}) {
        this.mixer = mixer;
        this.actions = actions;
        this.eventBus = eventBus;

        this.fadeDuration = options.fadeDuration ?? 0.1;

        this.currentAction = null;
        this.currentActionName = null;
        this.currentTimeScale = 1;

        // agree idle walk sad_pose sneak_pose headShake
        this.events = {
            'control:idle': ['idle', 1],
            'control:walk': ['walk', 0.9],
            'control:walk-back': ['walk', -0.45],
            'control:run': ['run', 1],
            'control:move': ['idle', 1],
            'control:turn': ['idle', 1],
        };

        this.handlers = [];

        for (const [event, [name, timeScale]] of Object.entries(this.events)) {
            const callback = () => this.play(name, timeScale);

            this.eventBus.subscribe(event, callback);
            this.handlers.push([event, callback]);
        }

        if (options.initial !== false) {
            this.play(options.initial ?? 'idle');
        }
    }


    play(name, timeScale = 1, duration = this.fadeDuration) {
        const action = this.actions[name];

        this.playAudio(name)

        if (!action) return;

        if (this.currentAction === action) {
            this.currentTimeScale = timeScale;
            action.setEffectiveTimeScale(timeScale);
            return;
        }

        action.reset().setEffectiveTimeScale(timeScale);

        if (this.currentAction) {
            this.currentAction.crossFadeTo(action, duration, false);
        } else {
            action.setEffectiveWeight(1);
        }

        action.play();

        this.currentAction = action;
        this.currentActionName = name;
        this.currentTimeScale = timeScale;
    }

    playAudio(name) {

    }

    playWithFadeOut(name, timeScale = 1, duration = this.fadeDuration) {
        const action = this.actions[name];

        if (!action) return;

        if (
            this.currentAction === action &&
            this.currentTimeScale === timeScale
        ) return;

        this.currentAction?.fadeOut(duration);

        this.currentAction = action;
        this.currentActionName = name;
        this.currentTimeScale = timeScale;

        action.reset()
            .setEffectiveWeight(1)
            .setEffectiveTimeScale(timeScale)
            .fadeIn(duration)
            .play();
    }

    update(dt) {
        this.mixer.update(dt);
    }

    stop() {
        this.currentAction?.fadeOut(this.fadeDuration);

        this.currentAction = null;
        this.currentActionName = null;
        this.currentTimeScale = 1;
    }

    dispose() {
        for (const [event, callback] of this.handlers) {
            this.eventBus.unsubscribe?.(event, callback);
        }

        this.stop();
    }


}
