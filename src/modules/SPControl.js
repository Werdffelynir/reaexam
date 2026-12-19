import {ReaModule} from "rea/ReaModule.js";
import * as THREE from "three";
import {multiGLTFLoader} from "/src/utils/basic.js";
import {SoundManager3D} from "../../rea/web3d/SoundManager3D.js";


/**
 * Class Example combo use model animation and sounds
 */
export class SPControl {
    
    constructor(params = {}) {
        this.enabled = params.enabled ?? true;
        this.enabledMouse = params.enabledMouse ?? true;
        this.pointerLock = params.pointerLock ?? false;

        this.limitDistanceSq = params.limitDistanceSq ?? 100;
        this.limitRotateSq = params.limitRotateSq ?? Math.PI / 4;
        this.moveSpeed = params.moveSpeed ?? 1;
        this.turnSpeed = params.turnSpeed ?? 0.85;

        // Body size
        this.bodySize = params?.bodySize ?? new THREE.Vector3(0.3, 1.8, 0.2)
        this.cameraPosition = params?.cameraPosition ?? new THREE.Vector3(0.3, 0.6, 0.4)
        this.cameraAttach = params?.cameraAttach ?? true;

        this.renderer = params.renderer;
        this.scene = params.scene;
        this.camera = params.camera;

        /**@type {SoundMaster} soundMaster 2D Sound manager*/
        this.soundMaster = params.soundMaster;

        this.inputs = params.inputs ?? {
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

        this.actions = {};
        this.currentAction = null;
        this.currentActionName = null;

        this.mixer = null;
        this.player = null;
        this.head = null;

        this.yaw = 0;
        this.pitch = 0;

        this.ismousemove = false;
        this.ismoved = false;

        // this.loadAudio();
        this.loadSoundManager3D();
        this.loadCharacter();
        this.setupMouseControls();
    }
    
    _animationIdle = "idle_loop_fit"
    _animationWalk = "walk_loop_fit"
    _animationRun = "sprint_loop_fit"

    // Audio
    async loadSoundManager3D() {
        this.soundManager = new SoundManager3D(this.camera, this.scene)

        const soundsSrc = {
            forest_ambient: "/src/repository/audios/forest_valley/forest_ambient.mp3",
            foot_step: "/src/repository/audios/forest_valley/footsteps_stone_dirt3.ogg",
        }
        const promises = Object.entries(soundsSrc).map(async ([name, src]) => {
            const buffer = await this.soundManager.loadSound(name, src);
            return [name, buffer];
        });

        Promise.all(promises).then((sounds) => {
            const forestSound = this.soundManager.setGlobal('forest_ambient', {
                loop: true,
                volume: 0.5,
            })
            const footStepSound = this.soundManager.setGlobal('foot_step', {
                volume: 1,
                loop: false,
            });
            this.soundManager.fadeIn(footStepSound, 1, 0.8)

            this.playStep = () => {
                const pitch = 0.5 + Math.random() * 0.2;
                if (footStepSound.isPlaying) footStepSound.stop();
                footStepSound.setPlaybackRate(pitch);
                footStepSound.play();
            }

        })

        this.updateSteps = (delta) => {
            if (!this.ismoved) {
                this.stepTimer = 0;
                return;
            }
            let stepInterval = 0.725;
            if (this.isRunning) {
                stepInterval = 0.3;
            } else if (this.isWalkingBack) {
                stepInterval = 1;
            }
            this.stepTimer += delta;
            if (this.stepTimer >= stepInterval) {
                this.playStep();
                this.stepTimer = 0;
            }
        }
    }

    async loadAudio() {
        await this.soundMaster.load("steps", "/src/repository/audios/forest_valley/footsteps_stone_dirt3.ogg")

        this.playStep = () => {
            const pitch = 0.5 + Math.random() * 0.2;
            if (this.playStep.isPlaying) this.soundMaster.stop("steps");

            this.soundMaster.play("steps", {
                pitch
            });
        }

        this.updateSteps = (delta) => {
            if (!this.ismoved) {
                this.stepTimer = 0;
                return;
            }
            let stepInterval = 0.5;
            if (this.isRunning) {
                stepInterval = 0.3;
            } else if (this.isWalkingBack) {
                stepInterval = 1;
            }
            this.stepTimer += delta;
            if (this.stepTimer >= stepInterval) {
                this.playStep();
                this.stepTimer = 0;
            }
        }
    }

    // Character
    async loadCharacter() {
        // Xbot character
        const models = await multiGLTFLoader({
            character: '/src/repository/gltfs/character/character.glb',
        });

        this.player = models.character.scene;
        this.player.children[0].rotation.y = Math.PI;

        this.mixer = new THREE.AnimationMixer(this.player);

        for (const clip of models.character.animations) {
            this.actions[clip.name] = this.mixer.clipAction(clip);
        }

        this.head = new THREE.Object3D();
        this.head.position.set(0, this.bodySize.y * 0.85, 0);
        this.camera.position.copy(this.cameraPosition)

        if (this.cameraAttach) {
            this.head.add(this.camera);
        }

        this.player.add(this.head);
        this.scene.add(this.player);

        this.startAnimation(this._animationIdle);
        window.cp = this
    }

    // Animation
    // this._animationIdle this._animationWalk
    startAnimation(name, duration = 0.1, timeScale = 1) {
        if (!this.mixer || this.currentActionName === name) return;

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

    // Mouse

    setupMouseControls() {
        if (!this.enabledMouse) return;

        const element = this.renderer.domElement;

        element.addEventListener('contextmenu', event => {
            event.preventDefault();
        });

        element.addEventListener('mouseup', event => {
            if (!this.enabled) return;

            this.ismousemove = false;

            if (event.button === 2) {
                this.inputs.left = false;
                this.inputs.right = false;
            }
        });

        element.addEventListener('mousemove', event => {
            if (!this.enabled || !this.enabledMouse) return;
            if (!this.cameraAttach) return;

            if (this.pointerLock || event.buttons === 1) {
                // TODO:
                // повертати плеєра в напрямку камери, якщо кут білше 10deg

                //this.player
                //this.camera
            }

            if (this.pointerLock || event.buttons === 2) {
                this.yaw -= event.movementX * 0.002;
                this.pitch -= event.movementY * 0.002;

                const limit = Math.PI / 2 - 0.1;

                this.pitch = THREE.MathUtils.clamp(
                    this.pitch,
                    -limit,
                    limit
                );

                this.head && (this.head.rotation.y = this.yaw);
                this.camera.rotation.x = this.pitch;

                this.ismousemove = true;
            }

            if (event.buttons === 4) {
                this.camera.position.x -= event.movementX * 0.002;
                this.camera.position.y += event.movementY * 0.002;

                this.ismousemove = true;
            }
        });

        element.addEventListener('click', () => {
            if (!this.enabled || !this.pointerLock) return;

            element.requestPointerLock();
        });
    }

    // Movement

    getDirection(from, to) {
        return to.position.clone()
            .sub(from.position)
            .normalize();
    }

    update(dt) {
        this.mixer?.update(dt);
        this.updateSteps?.(dt)

        if (!this.enabled || !this.player) return;

        const { inputs, player } = this;

        const moving =
            inputs.forward ||
            inputs.backward ||
            inputs.left ||
            inputs.right ||
            inputs.r ||
            inputs.f;

        if (!moving) {
            this.ismoved = false;
            this.startAnimation(this._animationIdle);
            return;
        }

        this.ismoved = true;

        // options
        if (!this.cameraAttach) {
            this.camera.lookAt(this.player.position)
        }

        // Rotation

        if (inputs.left) {
            player.rotation.y += this.turnSpeed * dt;
        }

        if (inputs.right) {
            player.rotation.y -= this.turnSpeed * dt;
        }

        // Speed

        let speed = this.moveSpeed;

        if (inputs.shift && !inputs.backward) {
            speed *= 3;
        }

        // Direction

        const direction = new THREE.Vector3(0, 0, -1)
            .applyQuaternion(player.quaternion);

        direction.y = 0;
        direction.normalize();

        // Forward / Backward

        if (inputs.forward) {
            player.position.addScaledVector(direction, speed * dt);

            this.startAnimation(
                inputs.shift ? this._animationRun : this._animationWalk,
                0.1,
                inputs.shift ? 1 : 0.9
            );
        }

        if (inputs.backward) {
            player.position.addScaledVector(
                direction,
                -speed * 0.5 * dt
            );

            this.startAnimation(this._animationWalk, 0.1, -0.45);
        }

        // Vertical movement

        if (inputs.r) {
            player.position.y += this.moveSpeed * dt;
        }

        if (inputs.f) {
            player.position.y -= this.moveSpeed * dt;
        }

        // Turning without movement

        if (
            !inputs.forward &&
            !inputs.backward &&
            !inputs.r &&
            !inputs.f
        ) {
            this.startAnimation(this._animationIdle);
        }

    }

    _cameraDirection = new THREE.Vector3();
    _playerDirection = new THREE.Vector3();
    _minTurnCos = Math.cos(THREE.MathUtils.degToRad(10));

    toCameraDirection(event) {
        if ((!this.pointerLock && event?.buttons !== 1) || !this.player || !this.camera) return;

        this.camera.getWorldDirection(this._cameraDirection);
        this._cameraDirection.y = 0;

        if (this._cameraDirection.lengthSq() <= 0.0001) return;
        this._cameraDirection.normalize();

        this._playerDirection.set(0, 0, -1).applyQuaternion(this.player.quaternion);
        this._playerDirection.y = 0;
        this._playerDirection.normalize();

        if (this._playerDirection.dot(this._cameraDirection) < this._minTurnCos) {
            this.player.rotation.y = Math.atan2(-this._cameraDirection.x, -this._cameraDirection.z);

            if (this.head) {
                this.yaw = 0;
                this.head.rotation.y = 0;
            }
        }
    }

    // State

    get isRunning() {
        return this.enabled && this.inputs.shift && !this.inputs.backward;
    }

    get isWalking() {
        return this.enabled && !this.inputs.shift && this.inputs.forward;
    }

    get isWalkingBack() {
        return this.enabled && this.inputs.backward;
    }

    // Lights

    createFlashlight() {
        return new THREE.SpotLight(
            0xe0f06f,
            5,
            100,
            Math.PI / 4,
            0.5,
            0.85
        );
    }
}

