import * as THREE from 'three';



export class PlayerAnimator {
    constructor(head, config = {}) {
        this.head = head;
        this.standEyeY = config.standEyeY ?? 1.7;
        this.crouchEyeY = config.crouchEyeY ?? 1.05;
        this.fadeDuration = config.fadeDuration ?? 0.2;

        this.mixer = null;
        this.actions = new Map();
        this.currentState = null;
        this.bob = 0;
    }

    // Викликати, коли завантажиться 3D-модель гравця з кліпами (Idle, Walk, Run, Crouch, Jump)
    bindModel(modelRoot, animations = []) {
        this.mixer = new THREE.AnimationMixer(modelRoot);
        this.actions.clear();

        for (const clip of animations) {
            this.actions.set(clip.name, this.mixer.clipAction(clip));
        }
    }

    setState(stateName) {
        if (this.currentState === stateName) return;
        const prevAction = this.actions.get(this.currentState);
        const nextAction = this.actions.get(stateName);

        this.currentState = stateName;

        if (nextAction) {
            nextAction.reset().fadeIn(this.fadeDuration).play();
            if (prevAction) prevAction.fadeOut(this.fadeDuration);
        }
    }

    update(dt, { state, isCrouching, grounded, speed }) {
        this.setState(state);
        if (this.mixer) this.mixer.update(dt);

        // Процедурне присідання та покачування камери (Head Bob)
        const isMoving = grounded && speed > 0.2;
        this.bob = isMoving ? this.bob + dt * speed * 3 : 0;

        const baseEyeY = isCrouching ? this.crouchEyeY : this.standEyeY;
        const targetY = baseEyeY + Math.sin(this.bob) * 0.03;
        this.head.position.y = THREE.MathUtils.lerp(this.head.position.y, targetY, Math.min(1, dt * 12));
    }
}
