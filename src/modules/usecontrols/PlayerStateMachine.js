import * as THREE from 'three';


export class PlayerStateMachine {
    #state = 'idle';
    #eventBus;
    #eventName;

    constructor(eventBus, initialState = 'idle', eventName = 'player:state') {
        this.#eventBus = eventBus;
        this.#eventName = eventName;
        this.#state = initialState;
    }

    get state() {
        return this.#state;
    }

    transition(nextState, data = null) {
        if (!nextState || nextState === this.#state) return false;
        const previous = this.#state;
        this.#state = nextState;
        this.#eventBus?.publish(this.#eventName, {
            state: nextState,
            previous,
            data,
        });
        return true;
    }
}