import { Interactable } from './Interactable.js';

export class DialogInteractable extends Interactable {
    constructor(mesh, { npcName, dialogId, dialogNode = 'start' } = {}) {
        super(mesh);
        this.npcName = npcName;
        this.dialogId = dialogId;
        this.dialogNode = dialogNode;
    }

    canInteract(context) {
        return !context.dialogSystem?.isActive;
    }

    getPrompt() {
        return `Говорити: ${this.npcName}`;
    }

    interact(context) {
        context.dialogSystem?.start(this.dialogId, this.dialogNode);
    }
}



// import {Interactable} from "./Interactable.js";
//
// export class DialogInteractable extends Interactable {
//     constructor(mesh, { npcName, dialogId } = {}) {
//         super(mesh);
//         this.npcName = npcName;
//         this.dialogId = dialogId;
//     }
//
//     canInteract(context) {
//         return !context.dialogSystem?.isActive;
//     }
//
//     getPrompt() {
//         return `Говорити: ${this.npcName}`;
//     }
//
//     interact(context) {
//         context.dialogSystem?.start(this.dialogId);
//     }
// }