import * as THREE from 'three';

export class PlayerAnimation {
    #mixer = null;
    #actions = new Map();
    #currentAction = null;
    #currentName = null;
    #stateToClip;

    constructor(rootObject, animations = [], stateToClip = {}) {
        this.#stateToClip = {
            idle: 'idle',
            walk: 'walk',
            run: 'run',
            walkBack: 'walk',
            ...stateToClip,
        };

        if (!rootObject || !animations?.length) return;

        this.#mixer = new THREE.AnimationMixer(rootObject);
        for (const clip of animations) {
            this.#actions.set(clip.name, this.#mixer.clipAction(clip));
        }
    }

    play(clipName, { duration = 0.1, timeScale = 1.0 } = {}) {
        if (!this.#mixer || this.#currentName === clipName) return;
        const nextAction = this.#actions.get(clipName);
        if (!nextAction) return;

        if (this.#currentAction) {
            this.#currentAction.fadeOut(duration);
        }

        this.#currentName = clipName;
        this.#currentAction = nextAction;
        this.#currentAction
            .reset()
            .setEffectiveTimeScale(timeScale)
            .setEffectiveWeight(1)
            .fadeIn(duration)
            .play();
    }

    syncState(state, { runScale = 1.0, walkScale = 0.9, walkBackScale = -0.45 } = {}) {
        const clipName = this.#stateToClip[state];
        if (!clipName) return;

        const scales = {
            run: runScale,
            walk: walkScale,
            walkBack: walkBackScale,
            idle: 1.0,
        };

        this.play(clipName, { timeScale: scales[state] ?? 1.0 });
    }

    update(dt) {
        this.#mixer?.update(dt);
    }
}