import * as THREE from 'three';
import { PlayerPhysics } from './PlayerPhysics.js';
import { PlayerLookController } from './PlayerLookController.js';
import { PlayerAnimator } from './PlayerAnimator.js';

export const PLAYER_EVENTS = {
    STATE_CHANGE: 'player:state_change',
    JUMP: 'player:jump',
    LAND: 'player:land',
    CROUCH_CHANGE: 'player:crouch_change',
    FLY_CHANGE: 'player:fly_change'
};

export class PlayerControllerFlyMode {
    constructor({ camera, input, eventBus, bvh, config = {} }) {
        this.input = input;
        this.eventBus = eventBus;

        this.config = {
            walkSpeed: 3.5,
            runSpeed: 7.5,
            crouchSpeed: 1.75,
            jumpForce: 5.2,
            gravity: -14.0,
            standHeight: 1.8,
            crouchHeight: 1.15,
            standEyeY: 1.7,
            crouchEyeY: 1.05,
            radius: 0.35,
            flySpeed: 10.0,       // <-- Flight speed
            flyFastSpeed: 22.0,   // <-- Flight speed with Shift
            flyNoclip: false,     // <-- true = pass through walls
            ...config
        };

        // Ієрархія об'єкта гравця
        this.root = new THREE.Group();
        this.root.name = 'Player';

        this.body = new THREE.Group();
        this.body.name = 'Body';

        this.head = new THREE.Group();
        this.head.name = 'Head';
        this.head.position.set(0, this.config.standEyeY, 0);

        camera.position.set(0, 0, 0);
        this.head.add(camera);
        this.root.add(this.body, this.head);

        // Підсистеми
        this.physics = new PlayerPhysics(bvh, this.config);
        this.look = new PlayerLookController(this.root, this.head, this.config);
        this.animator = new PlayerAnimator(this.head, this.config);

        // Внутрішній стан
        this.state = 'Idle';
        this.isCrouching = false;
        this.grounded = false;
        this.velocityY = 0;

        // Перевикористовувані вектори
        this._forward = new THREE.Vector3();
        this._right = new THREE.Vector3();
        this._moveVec = new THREE.Vector3();
        this._vel = new THREE.Vector3();
        this._up = new THREE.Vector3(0, 1, 0);

        this.isFlying = false; // <-- 3. Стан польоту
        this._flyDir = new THREE.Vector3();
    }

    setLevel(bvh, spawnPosition, dynamicColliders = []) {
        this.physics.setBVH(bvh);
        this.physics.setDynamicColliders(dynamicColliders) // todo door
        this.velocityY = 0;
        this._vel.set(0, 0, 0);
        this.grounded = false;
        if (spawnPosition) {
            this.root.position.copy(spawnPosition);
        }
    }
    attachModel(modelScene, animations) {
        this.body.clear();
        this.body.add(modelScene);
        this.animator.bindModel(modelScene, animations);
    }

    onMouseMove(dx, dy) {
        this.look.onMouseMove(dx, dy);
    }

    update(dt) {
        const keys = this.input;
        this.look.update(dt, keys);

        // Якщо увімкнено політ — запускаємо окрему гілку і виходимо
        if (this.isFlying) {
            this._updateFlight(dt, keys);
            return;
        }

        // 1. Присідання + перевірка стелі
        const nextCrouch = Boolean(keys.crouch) || (this.isCrouching && !this.physics.canStand(this.root.position));
        if (nextCrouch !== this.isCrouching) {
            this.isCrouching = nextCrouch;
            this._emit(PLAYER_EVENTS.CROUCH_CHANGE, { isCrouching: this.isCrouching });
        }

        // 2. Горизонтальний рух
        this._forward.set(0, 0, -1).applyAxisAngle(this._up, this.root.rotation.y);
        this._right.set(1, 0, 0).applyAxisAngle(this._up, this.root.rotation.y);

        this._moveVec.set(0, 0, 0);
        if (keys.forward) this._moveVec.add(this._forward);
        if (keys.backward) this._moveVec.sub(this._forward);
        if (keys.right) this._moveVec.add(this._right);
        if (keys.left) this._moveVec.sub(this._right);

        const isRunning = Boolean(keys.shift) && !this.isCrouching;
        const targetSpeed = this.isCrouching
            ? this.config.crouchSpeed
            : (isRunning ? this.config.runSpeed : this.config.walkSpeed);

        if (this._moveVec.lengthSq() > 0) {
            this._moveVec.normalize().multiplyScalar(targetSpeed);
        }

        this._vel.lerp(this._moveVec, Math.min(1, dt * 15));
        this._moveVec.copy(this._vel).multiplyScalar(dt);

        // 3. Стрибок та гравітація
        if ((keys.jump || keys.space) && this.grounded && !this.isCrouching) {
            this.velocityY = this.config.jumpForce;
            this.grounded = false;
            this._emit(PLAYER_EVENTS.JUMP, { position: this.root.position });
        }

        this.velocityY += this.config.gravity * dt;
        this._moveVec.y = this.velocityY * dt;

        // 4. Фізика і колізії
        const wasGrounded = this.grounded;
        this.grounded = this.physics.move(this.root.position, this._moveVec, this.isCrouching);

        if (this.grounded) {
            if (!wasGrounded) this._emit(PLAYER_EVENTS.LAND, { impactVelocity: this.velocityY });
            if (this.velocityY < 0) this.velocityY = 0;
        }

        // 5. Визначення стану анімації та публікація події
        const horizSpeed = Math.hypot(this._vel.x, this._vel.z);
        const nextState = this._resolveState(horizSpeed, isRunning);

        if (nextState !== this.state) {
            const prevState = this.state;
            this.state = nextState;
            this._emit(PLAYER_EVENTS.STATE_CHANGE, { state: this.state, prevState, speed: horizSpeed });
        }

        // 6. Оновлення аніматора
        this.animator.update(dt, {
            state: this.state,
            isCrouching: this.isCrouching,
            grounded: this.grounded,
            speed: horizSpeed
        });
    }

    // 4. Публічні методи керування польотом
    setFlyMode(enabled) {
        if (this.isFlying === enabled) return;
        this.isFlying = enabled;
        this.velocityY = 0;
        this._vel.set(0, 0, 0);

        if (this.isFlying && this.isCrouching) {
            this.isCrouching = false;
            this._emit(PLAYER_EVENTS.CROUCH_CHANGE, { isCrouching: false });
        }

        this._emit(PLAYER_EVENTS.FLY_CHANGE, { isFlying: this.isFlying });
    }

    toggleFlyMode() {
        this.setFlyMode(!this.isFlying);
    }

    _resolveState(horizSpeed, isRunning) {
        if (!this.grounded) return 'Jump';
        if (this.isCrouching) return horizSpeed > 0.15 ? 'CrouchWalk' : 'Crouch';
        if (horizSpeed > 0.15) return isRunning ? 'Run' : 'Walk';
        return 'Idle';
    }

    _emit(eventName, data) {
        if (this.eventBus) {
            this.eventBus.publish(eventName, data);
        }
    }

    // 5. Логіка польоту (ізольована в окремий метод)
    _updateFlight(dt, keys) {
        // Отримуємо повний 3D-вектор погляду голови (з урахуванням нахилу вгору/вниз)
        this.head.getWorldDirection(this._flyDir).negate();
        this._right.set(1, 0, 0).applyAxisAngle(this._up, this.root.rotation.y);

        this._moveVec.set(0, 0, 0);
        if (keys.forward) this._moveVec.add(this._flyDir);
        if (keys.backward) this._moveVec.sub(this._flyDir);
        if (keys.right) this._moveVec.add(this._right);
        if (keys.left) this._moveVec.sub(this._right);

        // Вертикальний рух (Space/Jump = вгору, Crouch = вниз)
        if (keys.jump || keys.space) this._moveVec.y += 1;
        if (keys.crouch) this._moveVec.y -= 1;

        const speed = keys.shift ? this.config.flyFastSpeed : this.config.flySpeed;
        if (this._moveVec.lengthSq() > 0) {
            this._moveVec.normalize().multiplyScalar(speed);
        }

        // Плавна інерція польоту
        this._vel.lerp(this._moveVec, Math.min(1, dt * 10));
        this._moveVec.copy(this._vel).multiplyScalar(dt);

        if (this.config.flyNoclip) {
            this.root.position.add(this._moveVec);
            this.grounded = false;
        } else {
            this.grounded = this.physics.move(this.root.position, this._moveVec, false);
        }

        // Оновлення стану для аніматора (кліп 'Fly') та EventBus
        const totalSpeed = this._vel.length();
        if (this.state !== 'Fly') {
            const prevState = this.state;
            this.state = 'Fly';
            this._emit(PLAYER_EVENTS.STATE_CHANGE, { state: 'Fly', prevState, speed: totalSpeed });
        }

        this.animator.update(dt, {
            state: 'Fly',
            isCrouching: false,
            grounded: false,
            speed: 0 // Вимикаємо Head Bob у повітрі
        });
    }
}
