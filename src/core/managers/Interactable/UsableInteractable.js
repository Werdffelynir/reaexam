import {Interactable} from "./Interactable.js";

export class UsableInteractable extends Interactable {
    constructor(mesh, { prompt = 'Використати', onUse, oneShot = false } = {}) {
        super(mesh);
        this.prompt = prompt;
        this.onUse = onUse;
        this.oneShot = oneShot;
        this.used = false;
    }

    canInteract() {
        return !(this.oneShot && this.used);
    }

    getPrompt() {
        return this.prompt;
    }

    interact(context) {
        if (!this.canInteract()) return;
        this.used = true;
        this.onUse?.(context, this.mesh);
    }
}